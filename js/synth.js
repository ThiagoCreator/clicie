/* Síntese: transforma as manchetes de cada incidente em resumo, ligações entre frentes e contexto de mercado.
   É extrativo: conta, agrupa e cita manchetes reais. Não inventa fatos nem tira conclusões sozinho. */
(function(){
"use strict";
const N = M.norm;
const DAY = 864e5;
const STOP = new Set(("a o os as de da do das dos e em no na nos nas um uma uns umas para por com sem que se ao aos à às pelo pela pelos pelas como mais entre sobre após apos "+
  "diz dizem disse afirma quer pode podem vai vão foi são ser tem têm tinha tras the of and to in on for with by at from is are was were be as an or after over into new says said its it this that has have will not but").split(" "));
const words = s => (N(s).match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !STOP.has(w));
const tkey = t => N(t).replace(/[^\p{L}\p{N} ]/gu, "").replace(/\s+/g, " ").trim().slice(0, 70);
const jac = (a, b) => { let i = 0; for (const x of a) if (b.has(x)) i++; return i / ((a.size + b.size - i) || 1); };
const isBR = a => /\.br$/i.test(a.domain || "") || (/portug/i.test(a.lang || "") && !/\.pt$/i.test(a.domain || ""));
const fin = arts => (arts || []).filter(a => a && Number.isFinite(a.t) && a.title);
const S = M.synth = {};

/* ---------- agrupar manchetes sobre a mesma história ---------- */
S.clusters = function(arts){
  const items = fin(arts).map(a => ({a, w:new Set(words(a.title))})).filter(x => x.w.size >= 3).sort((x, y) => y.a.t - x.a.t);
  const cl = [];
  for (const it of items){
    let best = null, bs = 0;
    for (const c of cl){ const s = jac(it.w, c.seed); if (s > bs){ bs = s; best = c; } }
    if (best && bs >= 0.45) best.items.push(it); else cl.push({seed:it.w, items:[it]});
  }
  const now = Date.now();
  return cl.map(c => {
    const as = c.items.map(x => x.a);
    /* título mais representativo: o que mais se parece com os outros do grupo */
    let rep = as[0];
    if (c.items.length > 2 && c.items.length <= 14){
      let bestS = -1; for (const x of c.items){ const sc = c.items.reduce((s, y) => s + (x === y ? 0 : jac(x.w, y.w)), 0); if (sc > bestS){ bestS = sc; rep = x.a; } }
    }
    const outlets = new Set(as.map(a => a.domain).filter(Boolean));
    const t = Math.max(...as.map(a => a.t)), first = Math.min(...as.map(a => a.t));
    return {head:rep.title, url:rep.url, n:as.length, outlets:outlets.size, outletList:[...outlets].slice(0, 6), t, first, arts:as,
      score: outlets.size * 2 + as.length + (now - t < DAY ? 3 : 0)};
  }).sort((a, b) => b.score - a.score);
};

/* ---------- números de uma frente ---------- */
S.stats = function(inc, arts0, now = Date.now()){
  const arts = fin(arts0);
  const a24 = arts.filter(a => now - a.t < DAY && now - a.t > -36e5);
  const p24 = arts.filter(a => now - a.t >= DAY && now - a.t < 2 * DAY);
  const days = Array(7).fill(0);
  arts.forEach(a => { const k = Math.floor((now - a.t) / DAY); if (k >= 0 && k < 7) days[6 - k]++; });
  const dom = {}; a24.forEach(a => { if (a.domain) dom[a.domain] = (dom[a.domain] || 0) + 1; });
  const topOutlets = Object.entries(dom).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([d, n]) => ({d, n}));
  const recent = arts.filter(a => now - a.t < 2 * DAY);
  const stories = S.clusters(recent.length >= 4 ? recent : arts).slice(0, 3);
  const ratio = p24.length ? a24.length / p24.length : (a24.length ? Infinity : 0);
  const trend = a24.length >= 3 && ratio >= 1.4 ? "up" : (p24.length >= 3 && ratio <= 0.6 ? "down" : "flat");
  const br = arts.length ? arts.filter(isBR).length / arts.length : 0;
  const brMention = a24.filter(a => /\b(brasil|brasileir[oa]s?|lula|itamaraty)\b/.test(N(a.title)));
  const last = arts.length ? Math.max(...arts.map(a => a.t)) : 0;
  const heat = a24.length + (stories[0]?.outlets || 0) * 2 + (trend === "up" ? 6 : 0);
  return {inc, n:arts.length, n24:a24.length, p24:p24.length, days, topOutlets, stories, trend, ratio, brShare:br, brMention, last, heat, outlets24:Object.keys(dom).length};
};
S.trendText = st => st.trend === "up" ? (isFinite(st.ratio) && st.p24 ? `subindo (${st.n24} contra ${st.p24} no dia anterior)` : `subindo (${st.n24} hoje, quase nada antes)`)
  : st.trend === "down" ? `caindo (${st.n24} contra ${st.p24} no dia anterior)` : (st.p24 ? `estável (${st.n24} contra ${st.p24})` : `${st.n24} nas últimas 24 h`);

/* ---------- ligações: manchetes que aparecem em mais de uma frente ---------- */
S.links = function(list, now = Date.now()){
  const by = new Map();
  for (const {inc, arts} of list) for (const a of fin(arts)){
    if (now - a.t > 3 * DAY) continue;
    const k = tkey(a.title); if (k.length < 20) continue;
    if (!by.has(k)) by.set(k, {incs:new Map(), art:a});
    by.get(k).incs.set(inc.id, inc);
  }
  const pairs = {};
  for (const [, v] of by){
    const ids = [...v.incs.keys()].sort();
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++){
      const pk = ids[i] + "|" + ids[j];
      (pairs[pk] = pairs[pk] || {a:v.incs.get(ids[i]), b:v.incs.get(ids[j]), shared:[]}).shared.push(v.art);
    }
  }
  return Object.values(pairs).map(p => ({...p, n:p.shared.length, shared:p.shared.sort((x, y) => y.t - x.t)})).filter(p => p.n >= 2).sort((x, y) => y.n - x.n);
};

/* ---------- nomes próprios que atravessam várias frentes ---------- */
const CAPSTOP = new Set("Após Como Mais Entre Sobre Para Pela Pelo Nesta Neste Esta Este Segundo Depois Antes Hoje Ontem Mesmo Quando Onde Veja Saiba Entenda Primeira Primeiro Novo Nova Entre Durante Contra Diz Dizem Governo Ministro Presidente Polícia Exército The After How Why What Who New Report Reports Says Amid Over Into Live Video Watch Photos".split(" "));
S.names = function(list, now = Date.now()){
  const map = new Map();
  for (const {inc, arts} of list) for (const a of fin(arts)){
    if (now - a.t > 2 * DAY) continue;
    const toks = (a.title.match(/[\p{Lu}][\p{L}]{3,}/gu) || []);
    const first = (a.title.match(/^[\p{L}]+/u) || [""])[0];
    for (const t of new Set(toks)){
      if (CAPSTOP.has(t) || (t === first && toks.indexOf(t) === 0 && !/^[\p{Lu}]{2,}/u.test(t))) continue;
      const e = map.get(t) || {name:t, incs:new Map(), n:0}; e.n++; e.incs.set(inc.id, inc.short || inc.name); map.set(t, e);
    }
  }
  return [...map.values()].filter(e => e.incs.size >= 2 && e.n >= 4).sort((a, b) => b.incs.size - a.incs.size || b.n - a.n).slice(0, 10).map(e => ({name:e.name, n:e.n, fronts:[...e.incs.values()]}));
};

/* ---------- contexto de mercado: só mostra o ativo quando há uma frente ligada a ele ---------- */
const MK = [
  {k:"brent", tp:["mundo","economia"], n:"Petróleo (Brent)", re:/irã|ira\b|iran|ormuz|hormuz|golfo|petr[oó]leo|opep/i, why:"petróleo costuma reagir a risco no Golfo e em Ormuz"},
  {k:"gold", tp:["mundo"], n:"Ouro", re:/guerra|conflito|iran|irã|ucr[âa]nia|russia|rússia|gaza|israel|ataque/i, why:"ouro é buscado como refúgio em momentos de crise"},
  {k:"usd", tp:["economia","politica","mundo"], n:"Dólar", re:/brasil|lula|itamaraty|tarifa|ibama|brazil/i, why:"o dólar reage a comércio exterior e política do Brasil"},
  {k:"ibov", tp:["economia","politica","congresso"], n:"Ibovespa", re:/brasil|lula|tarifa|brazil/i, why:"a bolsa brasileira acompanha tarifas e política econômica"},
  {k:"spx", tp:["mundo"], n:"S&P 500", re:/eleiç|elei[cç]|midterm|trump|tarifa|fed\b/i, why:"a bolsa americana reage a eleição e a tarifas"}
];
S.market = function(fronts, mkt){
  if (!mkt) return [];
  const out = [];
  for (const m of MK){
    const q = mkt[m.k]; if (!q || q.v == null) continue;
    const rel = fronts.filter(f => f.stats.n24 > 0 && (f.inc.topic ? m.tp.includes(f.inc.id.slice(2)) : m.re.test(f.inc.name + " " + (f.inc.query || "") + " " + (f.inc.short || ""))));
    if (!rel.length) continue;
    const pct = q.pct;
    out.push({k:m.k, n:m.n, q, pct, why:m.why, fronts:rel.map(f => f.inc), big: pct != null && Math.abs(pct) >= (m.k === "brent" || m.k === "gold" ? 1.5 : 1)});
  }
  return out;
};
/* atalho para o comparador: série de notícias da frente × ativo */
S.cmpPreset = function(inc, sym){
  const cfg = M.searchCfg(inc);
  return ["news", cfg.gq.length < 90 ? cfg.gq : (inc.short || inc.name), "price", sym];
};
const SYM = {brent:"BZ=F", gold:"GC=F", usd:"USD-BRL", ibov:"^BVSP", spx:"^GSPC"};
S.sym = k => SYM[k];

/* ---------- a síntese em si ---------- */
S.build = function(list, ctx = {}){
  const now = Date.now();
  const fronts = list.filter(x => x.arts).map(x => ({inc:x.inc, arts:x.arts, stats:S.stats(x.inc, x.arts, now)}));
  const active = fronts.filter(f => f.stats.n24 > 0).sort((a, b) => b.stats.heat - a.stats.heat);
  const quiet = fronts.filter(f => f.stats.n24 === 0);
  const links = S.links(fronts.map(f => ({inc:f.inc, arts:f.arts})), now);
  const names = S.names(fronts.map(f => ({inc:f.inc, arts:f.arts})), now);
  const market = S.market(active, ctx.mkt);
  const lines = [];
  const top = active[0];
  if (top){
    const st = top.stats, s0 = st.stories[0];
    lines.push({k:"foco", text:`${top.inc.short || top.inc.name} é o assunto mais movimentado: ${S.trendText(st)}, em ${st.outlets24} veículos.`, inc:top.inc,
      sub: s0 ? {text:s0.head, url:s0.url, note: s0.outlets > 1 ? `visto em ${s0.outlets} veículos` : (s0.outletList[0] || "")} : null});
  }
  const acc = active.filter(f => f.stats.trend === "up" && f !== top && f.stats.n24 >= 5).sort((a, b) => b.stats.n24 - a.stats.n24)[0];
  if (acc) lines.push({k:"acelera", text:`${acc.inc.short || acc.inc.name} está acelerando: ${S.trendText(acc.stats)}.`, inc:acc.inc,
    sub: acc.stats.stories[0] ? {text:acc.stats.stories[0].head, url:acc.stats.stories[0].url, note:`${acc.stats.stories[0].outlets} veículo(s)`} : null});
  if (links[0]) lines.push({k:"liga", text:`${links[0].a.short || links[0].a.name} e ${links[0].b.short || links[0].b.name} se misturam: ${links[0].n} manchetes em comum nos últimos 3 dias.`, sub:{text:links[0].shared[0].title, url:links[0].shared[0].url, note:links[0].shared[0].domain}});
  const brz = active.filter(f => !(f.inc.themes || []).includes("Brasil") && f.stats.brMention.length >= 2).sort((a, b) => b.stats.brMention.length - a.stats.brMention.length)[0];
  if (brz) lines.push({k:"brasil", text:`Brasil na pauta de “${brz.inc.short || brz.inc.name}”: ${brz.stats.brMention.length} manchetes de 24 h citam Brasil, Lula ou Itamaraty.`, sub:{text:brz.stats.brMention[0].title, url:brz.stats.brMention[0].url, note:brz.stats.brMention[0].domain}});
  const brf = active.filter(f => (f.inc.themes || []).includes("Brasil")).sort((a, b) => b.stats.heat - a.stats.heat)[0];
  if (brf && brf !== top) lines.push({k:"brasilf", text:`Em destaque no Brasil: ${brf.inc.short || brf.inc.name}, ${S.trendText(brf.stats)}.`, inc:brf.inc, sub: brf.stats.stories[0] ? {text:brf.stats.stories[0].head, url:brf.stats.stories[0].url, note:`${brf.stats.stories[0].outlets} veículo(s)`} : null});
  const mk = market.find(m => m.big) || market[0];
  if (mk && mk.pct != null) lines.push({k:"mercado", text:`${mk.n} ${mk.pct >= 0 ? "sobe" : "cai"} ${Math.abs(mk.pct).toFixed(2).replace(".", ",")}% hoje (${M.fmtMkt(mk.q)}) e notícias em movimento em ${mk.fronts.slice(0, 2).map(i => i.short || i.name).join(" e ")}. Coincidência, não prova de causa.`});
  if (quiet.length) lines.push({k:"calmaria", text:`Sem matérias novas em 24 h: ${quiet.slice(0, 4).map(f => f.inc.short || f.inc.name).join(", ")}${quiet.length > 4 ? " e outras" : ""}.`});
  return {at:now, fronts:active.concat(quiet), active, quiet, links, names, market, lines, trendsBR:ctx.trends || []};
};

/* texto simples para colar no WhatsApp ou Telegram */
S.text = function(b){
  const d = new Date(b.at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
  const out = [`🌻 Clície · síntese de ${d}`, ""];
  b.lines.forEach(l => { out.push("• " + l.text); if (l.sub && l.sub.text) out.push("   “" + l.sub.text + "” " + (l.sub.url ? l.sub.url : "")); });
  const top = b.active.slice(0, 5);
  if (top.length){ out.push("", "Assuntos mais movimentados (24 h):"); top.forEach(f => out.push(`– ${f.inc.short || f.inc.name}: ${f.stats.n24} matérias`)); }
  out.push("", "Resumo automático a partir de manchetes. Confira as fontes.");
  return out.join("\n");
};

/* ---------- carregar a cobertura de todas as frentes, aos poucos ---------- */
S.load = async function(incs, onStep, force){
  const out = [];
  const queue = incs.slice();
  let done = 0;
  const one = async inc => {
    let rep = M.incidentReport(inc, 7);
    const stale = !rep || Date.now() - rep.at > 30 * 60e3;
    if (stale || force){ try{ await M.incidentCoverage(inc, 7, true); rep = M.incidentReport(inc, 7); }catch(e){ /* fica com o cache antigo, se houver */ } }
    out.push({inc, arts: rep ? rep.kept : null, stat: rep ? rep.stat : null, at: rep ? rep.at : 0, failed: !rep});
    done++; if (onStep) onStep(done, incs.length, out.slice());
  };
  const worker = async () => { while (queue.length){ const inc = queue.shift(); await one(inc); await new Promise(r => setTimeout(r, 400)); } };
  await Promise.all([worker(), worker()]);
  return incs.map(i => out.find(o => o.inc.id === i.id)).filter(Boolean);
};

/* ---------- síntese escrita por IA (opcional, com a chave do próprio usuário) ---------- */
S.ai = async function(b){
  const key = M.aiKey(); if (!key) throw new Error("sem chave");
  const blocks = b.active.slice(0, 8).map(f => {
    const st = f.stats;
    return `## ${f.inc.name} (${st.n24} matérias em 24 h; dia anterior: ${st.p24})\n` + st.stories.map(s => `- ${s.head} [${s.outlets} veículo(s)]`).join("\n");
  }).join("\n\n");
  const links = b.links.slice(0, 3).map(l => `- ${l.a.name} e ${l.b.name} dividem ${l.n} manchetes`).join("\n");
  const prompt = `Você é editor de uma mesa de fontes abertas para um leitor brasileiro interessado em conflitos, diplomacia, Palestina e política externa do Brasil. Com base SOMENTE nas manchetes abaixo, escreva a síntese do dia em português do Brasil.
Formato: 1 parágrafo de abertura (2 a 3 frases) com o que mais importa hoje; depois de 3 a 5 tópicos curtos começando por "- ", cada um com um fato, o porquê de importar e, quando couber, a ligação com o Brasil. Termine com uma linha "O que observar:" com 1 a 2 pontos.
Regras: não invente nada que não esteja nas manchetes; se houver incerteza ou números divergentes, diga; sem adjetivos de opinião; no máximo 220 palavras.

${blocks}

Ligações entre frentes:
${links || "(nenhuma)"}`;
  const r = await fetch("https://api.anthropic.com/v1/messages", {method:"POST", headers:{"x-api-key":key, "anthropic-version":"2023-06-01", "content-type":"application/json", "anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:"claude-haiku-5-5", max_tokens:800, messages:[{role:"user", content:prompt}]})});
  if (r.status === 401) throw new Error("a chave da API foi recusada");
  if (!r.ok) throw new Error("a API respondeu " + r.status);
  const j = await r.json();
  const txt = (j.content || []).map(c => c.text || "").join("").trim();
  if (!txt) throw new Error("resposta vazia");
  return {text:txt, at:Date.now()};
};
})();
