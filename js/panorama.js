/* Cruzar · Panorama: coleta economia, política na mídia, Câmara e trends; triagem por conexões; resumo por IA (chave do próprio usuário) */
(function(){
"use strict";
const P = M.panorama = {};
const {esc} = M;
const POL = ["Lula","Hugo Motta","Davi Alcolumbre","Fernando Haddad","Alexandre de Moraes","Tarcísio de Freitas","Jair Bolsonaro","Ronaldo Caiado","Gleisi Hoffmann","Flávio Dino"];
const FALA = /\b(diz|disse|afirma|afirmou|critica|criticou|defende|defendeu|declara|declarou|promete|prometeu|ataca|atacou|cobra|cobrou|nega|negou|admite|revela|pede|pediu|propõe|propôs|anuncia|anunciou|rebate|rebateu|alerta|alertou)\b/i;
P.politicos = () => { const l = M.store.get("polList", null); return Array.isArray(l) && l.length ? l : POL; };
const STOP = new Set(("sobre entre depois antes contra ainda também apenas desde durante grande grandes novo nova novos novas primeiro segunda terceiro sendo estão esta este esse essa isso isto seus suas mais menos muito muita quando onde como porque pelo pela pelos pelas até para com sem uma uns umas dos das nos nas que não mas por foi são ser tem têm será fazer feito pode podem deve devem brasil brasileiro brasileira governo presidente ministro ministra federal nacional público pública câmara senado país mundo anos ano dias dia hoje ontem agora semana mês meses veja confira saiba entenda após diz disse afirma afirmou critica defende declara vai vão vem anuncia projeto proposta lei votação aprova aprovou plenário deputados deputado senador senadores partido eleição eleições eleitoral caso casos mil milhões bilhões reais real taxa preço preços alta queda sobe cai fecha abre fechamento mercado mercados notícias notícia matéria urgente vídeo fotos foto live ao vivo").split(" ").map(M.norm));
const tok = s => [...new Set(M.norm(s).replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(w => w.length >= 5 && !STOP.has(w) && !/^\d+$/.test(w)))];

/* ---------- coleta ---------- */
async function gnews(q, days){
  const xml = await M.get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:" + days + "d")}&hl=pt-BR&gl=BR&ceid=BR:pt-419`, {type:"text", prefer:"proxy", timeout:15000});
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const out = [];
  for (const it of doc.getElementsByTagName("item")){
    const g = t => (it.getElementsByTagName(t)[0]?.textContent || "").trim();
    const srcName = g("source"); let title = g("title"); if (srcName && title.endsWith(" - " + srcName)) title = title.slice(0, -(srcName.length + 3));
    out.push({title, url:g("link"), src:srcName, t:Date.parse(g("pubDate")) || 0});
  }
  return out;
}
async function midia(){
  const res = await Promise.all(P.politicos().map(async n => {
    try{ const l = await gnews(`"${n}" (diz OR afirma OR critica OR defende OR declara OR anuncia OR rebate)`, 2); return {n, l}; }catch(e){ return {n, l:[], err:e.message}; }
  }));
  const seen = new Set(), out = [];
  for (const r of res) for (const a of r.l.slice(0, 12)){
    const k = M.norm(a.title).slice(0, 50); if (seen.has(k)) continue; seen.add(k);
    out.push({...a, pol:r.n, fala:FALA.test(a.title)});
  }
  return {items:out.sort((a, b) => b.t - a.t), by:res.map(r => ({n:r.n, c:r.l.length, err:r.err}))};
}
const iso = d => new Date(d.getTime() - 3*36e5).toISOString().slice(0, 10);
async function camara(){
  const base = "https://dadosabertos.camara.leg.br/api/v2/", now = new Date();
  const H = {headers:{"Accept":"application/json"}, timeout:20000};
  const [v, e, p] = await Promise.allSettled([
    M.get(base + "votacoes?ordem=DESC&ordenarPor=dataHoraRegistro&itens=25", H),
    M.get(base + `eventos?dataInicio=${iso(now)}&dataFim=${iso(new Date(now.getTime() + 3*864e5))}&ordem=ASC&ordenarPor=dataHoraInicio&itens=40`, H),
    M.get(base + `proposicoes?siglaTipo=PEC,PL,MPV&dataApresentacaoInicio=${iso(new Date(now.getTime() - 4*864e5))}&ordem=DESC&ordenarPor=id&itens=25`, H)
  ]);
  const ok = r => r.status === "fulfilled" ? (r.value.dados || []) : [];
  const out = {
    votos: ok(v).map(x => ({title:x.descricao || "Votação", t:Date.parse(x.dataHoraRegistro || x.data) || 0, aprov:x.aprovacao, orgao:x.siglaOrgao, url:"https://www.camara.leg.br/busca-portal?contextoBusca=BuscaVotacoes&q=" + encodeURIComponent((x.descricao || "").slice(0, 80))})),
    agenda: ok(e).filter(x => !/^cancelad/i.test(x.situacao || "")).map(x => ({title:`${x.descricaoTipo || "Evento"}: ${(x.descricao || "").slice(0, 160)}`, t:Date.parse(x.dataHoraInicio) || 0, orgao:(x.orgaos || []).map(o => o.sigla).join(", "), url:x.urlRegistro || ("https://www.camara.leg.br/evento-legislativo/" + x.id)})),
    props: ok(p).map(x => ({title:`${x.siglaTipo} ${x.numero}/${x.ano}: ${x.ementa || ""}`.slice(0, 260), t:Date.parse(x.dataApresentacao || "") || 0, url:"https://www.camara.leg.br/propostas-legislativas/" + x.id})),
    err:null, via:"api"
  };
  const reasons = [v, e, p].filter(r => r.status === "rejected").map(r => r.reason?.message).filter(Boolean);
  if (!out.votos.length && !out.agenda.length && !out.props.length){
    /* a API não respondeu: usa manchetes sobre a Câmara, para não ficar vazio */
    out.err = reasons[0] || "a API da Câmara não respondeu"; out.via = "notícias";
    try{
      const [d, f] = await Promise.all([
        gnews('"Câmara dos Deputados" (aprova OR aprovou OR rejeita OR rejeitou OR plenário)', 2),
        gnews('Câmara dos Deputados (pauta OR "vai votar" OR "próxima semana" OR comissão)', 2)
      ]);
      out.votos = d.slice(0, 8).map(x => ({title:x.title, t:x.t, aprov:null, orgao:x.src, url:x.url}));
      out.agenda = f.slice(0, 6).map(x => ({title:x.title, t:x.t, orgao:x.src, url:x.url}));
    }catch(er){}
  }
  return out;
}
async function trends(){
  const xml = await M.get("https://trends.google.com/trending/rss?geo=BR", {type:"text", prefer:"proxy", timeout:15000});
  const doc = new DOMParser().parseFromString(xml, "text/xml"), out = [];
  for (const it of doc.getElementsByTagName("item")){
    const g = t => (it.getElementsByTagName(t)[0]?.textContent || "").trim();
    const news = [...it.getElementsByTagName("ht:news_item")].slice(0, 2).map(n => ({title:(n.getElementsByTagName("ht:news_item_title")[0]?.textContent || "").trim(), url:(n.getElementsByTagName("ht:news_item_url")[0]?.textContent || "").trim(), src:(n.getElementsByTagName("ht:news_item_source")[0]?.textContent || "").trim()}));
    out.push({title:g("title"), traffic:g("ht:approx_traffic"), t:Date.parse(g("pubDate")) || 0, news});
  }
  if (!out.length) throw new Error("sem tendências na resposta");
  return out;
}
async function econ(){
  const m = await M.markets();
  return Object.values(m).filter(x => x.v != null).map(x => ({k:x.k, n:x.n, v:M.fmtMkt(x), pct:x.pct, delta:x.delta}));
}
const ECON_TERMS = {usd:"dólar câmbio moeda", eur:"euro câmbio", btc:"bitcoin cripto", ibov:"ibovespa bolsa", oil:"petróleo petrobras combustíveis gasolina", brent:"petróleo brent petrobras combustíveis", gold:"ouro", spx:"wall street bolsa", selic:"selic juros copom", ipca:"inflação ipca preços"};

/* política: falas na mídia + Câmara (a economia, as notícias e os trends vêm da própria Síntese) */
P.midia = midia; P.camara = camara;
P.political = async function(){
  const [m, c] = await Promise.allSettled([midia(), camara()]);
  return {midia:m.status === "fulfilled" ? m.value : {items:[], by:[]}, camara:c.status === "fulfilled" ? c.value : {votos:[], agenda:[], props:[], err:c.reason?.message},
    err:{midia:m.reason?.message || null, camara:c.status === "rejected" ? c.reason?.message : c.value.err}};
};

/* ---------- evidências numeradas: tudo que a Síntese tem, de todas as fontes ---------- */
P.evidence = function(ctx){
  const E = [], add = (src, title, o = {}) => E.push({id:"E" + (E.length + 1), src, title, ...o});
  Object.values(ctx.mkt || {}).filter(q => q && q.v != null).forEach(q => { const mov = q.pct != null ? Math.abs(q.pct) : 0; add("economia", `${q.n}: ${M.fmtMkt(q)}${q.pct != null ? ` (${q.pct >= 0 ? "+" : ""}${q.pct.toFixed(2)}% no dia)` : ""}`, {kw:ECON_TERMS[q.k] || "", w:mov >= 1 ? 1.6 : 1, big:mov >= 1}); });
  const pol = ctx.pol || {midia:{items:[]}, camara:{votos:[], agenda:[], props:[]}};
  pol.midia.items.slice(0, 40).forEach(a => add("mídia", M.norm(a.title).includes(M.norm(a.pol.split(" ").pop())) ? a.title : `${a.pol}: ${a.title}`, {url:a.url, t:a.t, meta:a.src, w:a.fala ? 1.4 : 1, kw:a.pol}));
  pol.camara.votos.slice(0, 12).forEach(a => add("câmara", `Votação${a.aprov === 1 ? " (aprovada)" : a.aprov === 0 ? " (rejeitada)" : ""}: ${a.title}`, {url:a.url, t:a.t, meta:a.orgao}));
  pol.camara.agenda.slice(0, 15).forEach(a => add("câmara", `Agenda: ${a.title}`, {url:a.url, t:a.t, meta:a.orgao}));
  pol.camara.props.slice(0, 12).forEach(a => add("câmara", `Proposição: ${a.title}`, {url:a.url, t:a.t}));
  (ctx.trends || []).slice(0, 20).forEach(a => add("trends", `Em alta no Google (${a.traffic || "?"} buscas): ${a.title}${a.news && a.news[0] ? " — " + a.news[0].title : ""}`, {url:a.news && a.news[0]?.url, t:a.t, w:1.3, kw:a.title}));
  ((ctx.brief && ctx.brief.active) || []).forEach(f => f.stats.stories.slice(0, 4).forEach(s => add("notícias", s.head, {url:s.url, meta:f.inc.short || f.inc.name, w:1 + Math.min(1, (s.outlets || 1) / 5)})));
  return E;
};

/* ---------- ligações: palavras que aparecem em 2+ fontes ---------- */
P.connect = function(E){
  const idx = new Map();
  E.forEach(d => tok(d.title + " " + (d.kw || "")).forEach(w => { if (!idx.has(w)) idx.set(w, []); idx.get(w).push(d); }));
  const N = E.length, cl = new Map();
  for (const [w, docs] of idx){
    const srcs = new Set(docs.map(d => d.src)); if (srcs.size < 2 || docs.length > Math.max(8, N * .25)) continue;
    const key = docs.map(d => d.id).sort().join(",");
    if (!cl.has(key)) cl.set(key, {docs, words:[]}); cl.get(key).words.push(w);
  }
  const out = [...cl.values()].map(c => {
    const srcs = [...new Set(c.docs.map(d => d.src))];
    return {words:c.words.sort((a, b) => b.length - a.length).slice(0, 3), docs:c.docs, srcs, score:srcs.length * 3 + c.docs.reduce((s, d) => s + (d.w || 1), 0) + (c.docs.some(d => d.big) ? 2 : 0)};
  }).sort((a, b) => b.score - a.score);
  const kept = [];
  for (const g of out){
    const ids = new Set(g.docs.map(d => d.id));
    if (kept.some(k => { const kid = new Set(k.docs.map(d => d.id)); let n = 0; ids.forEach(i => kid.has(i) && n++); return n / ids.size >= .6; })) continue;
    kept.push(g); if (kept.length >= 10) break;
  }
  return kept;
};
})();
