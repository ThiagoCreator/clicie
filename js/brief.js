/* Briefing: imagens, lugares e redação por IA para a página Síntese */
(function(){
"use strict";
const {esc} = M, S = M.synth;
const B = M.brief = {};
const WIKI = {
  "eua-ira":["en","Iran–United States relations"], "ormuz-2026":["en","Strait of Hormuz"], "gaza-palestina":["en","Gaza war"],
  "israel-2026":["en","Jerusalem"], "ucrania-russia":["en","Russo-Ukrainian War"], "brasil-eua":["en","Brazil–United States relations"],
  "midterms-2026":["en","2026 United States elections"], "ibama-garimpo":["en","Ibama"], "disney-2026":["en","The Walt Disney Company"],
  "binance-2026":["en","Binance"], "dhs-icepick":["en","United States Department of Homeland Security"], "moldavia-2026":["en","Moldova"]
};
/* imagem e resumo da Wikipédia para a frente (cache de 7 dias) */
B.image = async function(inc){
  const key = "wimg:" + inc.id + ":" + (inc.short || inc.name); const hit = M.cache.get(key, 7*864e5); if (hit) return hit.none ? null : hit;
  const sum = async (lang, title) => { const j = await M.get(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, "_"))}`, {timeout:12000}); return j && j.thumbnail ? {img:j.thumbnail.source, title:j.title, url:j.content_urls?.desktop?.page || "", lang} : null; };
  let out = null;
  try{
    const w = WIKI[inc.id]; if (w) out = await sum(w[0], w[1]);
    if (!out){
      const q = (inc.short || inc.name).replace(/[×:]/g, " ");
      const j = await M.get(`https://en.wikipedia.org/w/api.php?action=query&list=search&srlimit=3&format=json&origin=*&srsearch=${encodeURIComponent(q)}`, {timeout:12000});
      for (const r of j.query?.search || []){ out = await sum("en", r.title).catch(() => null); if (out) break; }
    }
  }catch(e){ return null; }
  M.cache.set(key, out || {none:true}); return out;
};
/* pontos no mapa: lugar citado na manchete principal, senão o centro dos países da frente */
B.points = function(f, db){
  const pts = [], seen = new Set();
  for (const s of (f.stats.stories || []).slice(0, 3)){
    const g = window.geoTitle ? window.geoTitle(s.head) : null;
    if (g && !seen.has(g.name)){ seen.add(g.name); pts.push({ll:g.ll, label:g.name, precise:true}); }
  }
  if (!pts.length) for (const cc of f.inc.countries || []){ const c = db.c[cc]; if (c && !seen.has(cc)){ seen.add(cc); pts.push({ll:[c.lat, c.lon], label:c.n}); } }
  return pts.slice(0, 3);
};
/* lugares citados nas principais manchetes (para buscar foto) */
B.places = function(f){
  const out = [], seen = new Set();
  for (const s of (f.stats.stories || []).slice(0, 4)){ const g = window.geoTitle ? window.geoTitle(s.head) : null; if (g && !seen.has(g.name)){ seen.add(g.name); out.push(g.name); } }
  return out;
};
B.placeImage = async function(name){
  const key = "wplace:" + name; const hit = M.cache.get(key, 14*864e5); if (hit) return hit.none ? null : hit;
  let out = null;
  try{ const j = await M.get(`https://pt.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name.replace(/ /g, "_"))}`, {timeout:12000}); if (j && j.thumbnail) out = {img:j.thumbnail.source, title:j.title, url:j.content_urls?.desktop?.page || ""}; }catch(e){}
  M.cache.set(key, out || {none:true}); return out;
};
/* fotos de uma frente: imagens das matérias (GDELT), depois Wikipédia (frente e lugares) */
const PH = new Map();
B.photos = async function(f){
  const c = PH.get(f.inc.id); if (c) return c;
  const list = [], seen = new Set(), add = (img, label, url, src) => { if (img && /^https?:/.test(img) && !seen.has(img)){ seen.add(img); list.push({img, label, url, src}); } };
  (f.arts || []).slice().sort((a, b) => b.t - a.t).forEach(a => add(a.img, a.title, a.url, a.domain));
  const w = await B.image(f.inc).catch(() => null); if (w) add(w.img, w.title, w.url, "Wikipédia");
  for (const pl of B.places(f).slice(0, 2)){ const im = await B.placeImage(pl).catch(() => null); if (im) add(im.img, im.title, im.url, "Wikipédia"); }
  PH.set(f.inc.id, list); return list;
};
const nm = (db, cc) => db.c[cc]?.n || cc;
/* relaciona itens do "em alta" com as frentes */
B.matchTrend = function(t, fronts){
  const k = M.norm(t.title); if (k.length < 4) return [];
  return fronts.filter(f => (f.arts || []).some(a => M.norm(a.title).includes(k))).map(f => f.inc);
};
B.cached = () => M.store.get("briefAi", null);
const MODELS = ["claude-sonnet-5-5", "claude-haiku-5-5"];
B.ai = async function(b, ctx){
  const key = M.aiKey(); if (!key) throw new Error("sem chave");
  const db = ctx.db || {c:{}};
  const fr = b.active.slice(0, 9).map(f => {
    const st = f.stats;
    return `## ${f.inc.name} [temas: ${(f.inc.themes || []).join(", ")}; lugares: ${(f.inc.countries || []).map(c => nm(db, c)).join(", ") || "n/d"}]\n${st.n24} matérias em 24 h (dia anterior: ${st.p24}); ${st.outlets24} veículos; ${Math.round(st.brShare * 100)}% de veículos brasileiros\n` +
      st.stories.map(s => `- ${s.head} [${s.outlets} veículo(s)]`).join("\n");
  }).join("\n\n");
  const quiet = b.quiet.map(f => f.inc.short || f.inc.name).join(", ") || "nenhuma";
  const links = b.links.slice(0, 4).map(l => `- ${l.a.name} e ${l.b.name}: ${l.n} manchetes em comum`).join("\n") || "(nenhuma)";
  const names = b.names.slice(0, 8).map(n => `${n.name} (${n.fronts.join(" / ")})`).join("; ") || "(nenhum)";
  const mk = Object.values(ctx.mkt || {}).filter(q => q && q.v != null).map(q => `- ${q.n}: ${M.fmtMkt(q)}${q.pct != null ? ` (${q.pct >= 0 ? "+" : ""}${q.pct.toFixed(2)}% no dia)` : q.delta != null ? ` (${q.delta >= 0 ? "+" : ""}${q.delta.toFixed(2)} p.p.)` : ""}`).join("\n") || "(indisponível)";
  const mrel = b.market.map(m => `- ${m.n} ligado a: ${m.fronts.map(i => i.short || i.name).join(", ")}`).join("\n") || "(nenhuma ligação detectada)";
  const tr = (ctx.trends || []).slice(0, 14).map(t => { const m = B.matchTrend(t, b.fronts).map(i => i.short || i.name); return `- ${t.title}${t.traffic ? " (" + t.traffic + ")" : ""}${t.news[0] ? ": " + t.news[0].title : ""}${m.length ? "  [aparece nas manchetes de: " + m.join(", ") + "]" : ""}`; }).join("\n") || "(indisponível)";
  const wk = (ctx.wiki?.arts || []).slice(0, 12).map(a => `- ${a.title}${a.desc ? " (" + a.desc + ")" : ""}`).join("\n") || "(indisponível)";
  const prompt = `Você é o editor-chefe de uma mesa de fontes abertas (OSINT) para um leitor brasileiro comum, SEM conhecimento técnico, que quer entender o dia: economia e custo de vida, governo e Congresso, segurança, saúde, tecnologia, clima, Goiás, esportes, cultura e o que acontece no mundo. Escreva em linguagem simples, como se explicasse a um amigo: frases curtas, sem jargão, e explique em poucas palavras qualquer sigla ou termo técnico (Selic, PEC, Copom etc.). Hoje é ${new Date().toLocaleDateString("pt-BR", {weekday:"long", day:"numeric", month:"long", year:"numeric"})}.
Escreva o briefing do dia CRUZANDO as fontes abaixo: notícias por assunto, mercados, ações do Congresso e falas de políticos, assuntos em alta no Google Brasil e na Wikipédia, e as ligações entre frentes. Seja concreto: diga o que aconteceu, onde, quem, o que mudou desde ontem, e o que isso significa para o Brasil e para a economia. Use números só quando constarem nos dados.
Responda APENAS com JSON válido, sem texto fora dele, neste formato:
{"manchete":"frase de até 14 palavras com o fato mais importante do dia",
"abertura":"2 a 4 frases: o quadro geral e como as frentes se conectam",
"topicos":[{"frente":"nome EXATO de uma frente da lista","titulo":"até 8 palavras","texto":"2 a 3 frases com fatos e contexto","brasil":"1 frase sobre o efeito ou a ligação com o Brasil, ou vazio"}],
"economia":"3 a 4 frases ligando o movimento de mercados (cite os números) às frentes, sem afirmar causa quando for só coincidência",
"em_alta":"2 a 3 frases cruzando o que está em alta com as frentes: o que o público procura e o que isso indica",
"observar":["2 a 4 pontos curtos do que acompanhar nas próximas horas"],
"incertezas":["0 a 3 pontos em que as fontes divergem ou faltam dados"]}
Regras: baseie-se SOMENTE nos dados abaixo; não invente fatos, números, nomes ou datas; sem adjetivos de opinião; no máximo 6 tópicos, só das frentes ativas; português do Brasil.

# FRENTES ATIVAS
${fr}

# FRENTES SEM NOVIDADE EM 24 H
${quiet}

# LIGAÇÕES ENTRE FRENTES
${links}
Nomes que aparecem em várias frentes: ${names}

# MERCADOS
${mk}
Ligações mercado × frente detectadas:
${mrel}

# CONGRESSO E POLÍTICA
${(() => { const p = ctx.pol; if (!p) return "(indisponível)"; const v = p.camara.votos.slice(0, 6).map(a => `- Votação${a.aprov === 1 ? " (aprovada)" : a.aprov === 0 ? " (rejeitada)" : ""}: ${a.title.slice(0, 160)}`); const g = p.camara.agenda.slice(0, 5).map(a => `- Na agenda: ${a.title.slice(0, 140)}`); const f = p.midia.items.filter(a => a.fala).slice(0, 8).map(a => `- Fala (${a.pol}): ${a.title}`); return v.concat(g, f).join("\n") || "(nada encontrado)"; })()}

# EM ALTA NO GOOGLE (BRASIL)
${tr}

# MAIS LIDOS NA WIKIPÉDIA (PT)
${wk}`;
  let lastErr;
  for (const model of MODELS){
    const r = await fetch("https://api.anthropic.com/v1/messages", {method:"POST", headers:{"x-api-key":key, "anthropic-version":"2023-06-01", "content-type":"application/json", "anthropic-dangerous-direct-browser-access":"true"},
      body:JSON.stringify({model, max_tokens:2400, messages:[{role:"user", content:prompt}]})});
    if (r.status === 401) throw new Error("a chave da API foi recusada");
    if (!r.ok){ lastErr = new Error("a API respondeu " + r.status); if (r.status === 404 || r.status === 400) continue; throw lastErr; }
    const j = await r.json();
    const txt = (j.content || []).map(c => c.text || "").join("");
    const m = txt.match(/\{[\s\S]*\}/); if (!m){ lastErr = new Error("resposta inesperada"); continue; }
    let o; try{ o = JSON.parse(m[0]); }catch(e){ lastErr = new Error("resposta fora do formato"); continue; }
    const out = {at:Date.now(), model, manchete:String(o.manchete || ""), abertura:String(o.abertura || ""), topicos:(o.topicos || []).slice(0, 6).map(t => ({frente:String(t.frente || ""), titulo:String(t.titulo || ""), texto:String(t.texto || ""), brasil:String(t.brasil || "")})), economia:String(o.economia || ""), em_alta:String(o.em_alta || ""), observar:(o.observar || []).slice(0, 4).map(String), incertezas:(o.incertezas || []).slice(0, 3).map(String)};
    M.store.set("briefAi", out); return out;
  }
  throw lastErr || new Error("falhou");
};
/* texto para colar no WhatsApp/Telegram */
B.aiText = function(o){
  const out = [`🌻 Clície · ${o.manchete}`, "", o.abertura, ""];
  o.topicos.forEach(t => { out.push(`• ${t.titulo}: ${t.texto}${t.brasil ? " 🇧🇷 " + t.brasil : ""}`); });
  if (o.economia) out.push("", "📈 " + o.economia);
  if (o.em_alta) out.push("", "🔥 " + o.em_alta);
  if (o.observar.length) out.push("", "👀 Observar: " + o.observar.join("; "));
  out.push("", `Escrito por IA em ${new Date(o.at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"})} a partir de manchetes. Confira as fontes.`);
  return out.join("\n");
};
})();
