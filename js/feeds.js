/* Em alta (Google, Wikipédia, Bluesky) e Mercados (moedas, juros, bolsas, commodities) + séries históricas para o comparador */
(function(){
"use strict";
const {esc} = M;
M.norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const ymd = d => d.toISOString().slice(0,10);

/* ---------- Em alta ---------- */
M.trends = {};
M.trends.google = async function(geo = "BR"){
  const hit = M.cache.get("gt2:" + geo, 10*60e3); if (hit) return hit;
  const xml = await M.get(`https://trends.google.com/trending/rss?geo=${geo}`, {type:"text", prefer:"proxy", timeout:15000});
  const doc = new DOMParser().parseFromString(xml, "text/xml");
  const pick = (el, tag) => (el.getElementsByTagName(tag)[0]?.textContent || "").trim();
  const items = [...doc.getElementsByTagName("item")].map(it => ({
    title: pick(it, "title"),
    traffic: pick(it, "ht:approx_traffic"),
    trafficN: parseInt(pick(it, "ht:approx_traffic").replace(/\D/g, "")) || 0,
    t: Date.parse(pick(it, "pubDate")) || Date.now(),
    pic: pick(it, "ht:picture"),
    news: [...it.getElementsByTagName("ht:news_item")].map(n => ({title:pick(n, "ht:news_item_title"), url:pick(n, "ht:news_item_url"), source:pick(n, "ht:news_item_source")})).filter(n => n.title && n.title !== "null" && n.url)
  })).filter(i => i.title);
  M.cache.set("gt2:" + geo, items); return items;
};
M.trends.wiki = async function(lang = "pt"){
  const key = "wk:" + lang; const hit = M.cache.get(key, 60*60e3); if (hit) return hit;
  /* o ranking de ontem é o mais recente completo */
  for (const back of [1, 2]){
    const d = new Date(Date.now() - back*864e5);
    try{
      const j = await M.get(`https://${lang}.wikipedia.org/api/rest_v1/feed/featured/${d.getUTCFullYear()}/${String(d.getUTCMonth()+1).padStart(2,"0")}/${String(d.getUTCDate()).padStart(2,"0")}`, {timeout:15000});
      const arts = (j.mostread?.articles || []).filter(a => !/^(Especial|Special|Wikipédia|Wikipedia|Ficheiro|File|Portal):/i.test(a.title) && !/^(Página principal|Main Page)$/i.test(a.normalizedtitle || a.titles?.normalized || "")).slice(0, 30).map(a => {
        const hist = (a.view_history || []).map(v => v.views);
        const prev = hist.length > 1 ? hist[hist.length-2] : null;
        return {title:a.titles?.normalized || a.normalizedtitle || a.title, views:a.views, prev, jump: prev ? a.views / Math.max(1, prev) : null, desc:a.description || "", url:a.content_urls?.desktop?.page || `https://${lang}.wikipedia.org/wiki/${encodeURIComponent(a.title)}`};
      });
      if (arts.length){ const out = {date:ymd(d), arts}; M.cache.set(key, out); return out; }
    }catch(e){ if (back === 2) throw e; }
  }
  return {date:null, arts:[]};
};
M.trends.bsky = async function(){
  const hit = M.cache.get("bsky", 10*60e3); if (hit) return hit;
  const j = await M.get("https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrendingTopics?limit=20", {timeout:12000});
  const out = (j.topics || []).map(t => ({title:t.displayName || t.topic, desc:t.description || "", url: t.link ? "https://bsky.app" + t.link : "https://bsky.app"}));
  M.cache.set("bsky", out); return out;
};

/* ---------- Mercados ---------- */
M.MKT = [
  {k:"usd", n:"Dólar", u:"R$", d:4, src:"awesome", sym:"USD-BRL"},
  {k:"eur", n:"Euro", u:"R$", d:4, src:"awesome", sym:"EUR-BRL"},
  {k:"btc", n:"Bitcoin", u:"R$", d:0, src:"awesome", sym:"BTC-BRL"},
  {k:"ibov", n:"Ibovespa", u:"pts", d:0, src:"ibov", sym:"^BVSP"},
  {k:"oil", n:"Petróleo (WTI)", u:"US$", d:2, src:"yahoo", sym:"CL=F"},
  {k:"brent", n:"Petróleo (Brent)", u:"US$", d:2, src:"yahoo", sym:"BZ=F"},
  {k:"gold", n:"Ouro", u:"US$", d:0, src:"yahoo", sym:"GC=F"},
  {k:"spx", n:"S&P 500", u:"pts", d:0, src:"yahoo", sym:"^GSPC"},
  {k:"selic", n:"Selic (meta)", u:"%", d:2, src:"bcb", sym:"432"},
  {k:"ipca", n:"IPCA 12 meses", u:"%", d:2, src:"bcb", sym:"13522"}
];
M.brapiKey = () => M.store.get("brapiKey", "");
async function yahoo(sym, range = "5d"){
  const j = await M.get(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${range}&interval=1d`, {prefer:"proxy", timeout:15000});
  const r = j.chart?.result?.[0]; if (!r) throw new Error("sem dados");
  const closes = r.indicators?.quote?.[0]?.close || [], ts = r.timestamp || [];
  const pts = ts.map((t, i) => ({t:t*1000, v:closes[i]})).filter(p => p.v != null);
  const v = r.meta?.regularMarketPrice ?? pts[pts.length-1]?.v;
  /* "chartPreviousClose" é o fechamento de antes do período inteiro (5 dias), não o de ontem.
     A variação do dia compara com o último fechamento anterior ao pregão atual. */
  const mt = (r.meta?.regularMarketTime || 0) * 1000, day = t => new Date(t).toISOString().slice(0,10);
  const lastIsToday = pts.length && mt && day(pts[pts.length-1].t) === day(mt);
  const prevPt = lastIsToday ? pts[pts.length-2] : pts[pts.length-1];
  const prev = r.meta?.previousClose ?? prevPt?.v ?? null;
  return {v, pct: prev ? (v/prev - 1) * 100 : null, t:(r.meta?.regularMarketTime || 0)*1000 || Date.now(), hist:pts};
}
async function quote(m){
  if (m.src === "awesome"){
    const j = await M.get(`https://economia.awesomeapi.com.br/json/last/${m.sym}`, {timeout:12000});
    const q = j[m.sym.replace("-", "")]; if (!q) throw new Error("sem dados");
    return {v:+q.bid, pct:+q.pctChange, t:(+q.timestamp)*1000, hi:+q.high, lo:+q.low};
  }
  if (m.src === "ibov"){
    const key = M.brapiKey();
    if (key){
      try{ const j = await M.get(`https://brapi.dev/api/quote/%5EBVSP?token=${encodeURIComponent(key)}`, {timeout:12000}); const q = j.results?.[0]; if (q) return {v:q.regularMarketPrice, pct:q.regularMarketChangePercent, t:Date.parse(q.regularMarketTime) || Date.now(), via:"brapi"}; }catch(e){}
    }
    return {...await yahoo("^BVSP"), via:"yahoo"};
  }
  if (m.src === "yahoo") return yahoo(m.sym);
  if (m.src === "bcb"){
    const j = await M.get(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${m.sym}/dados/ultimos/2?formato=json`, {prefer:"proxy", timeout:12000});
    const last = j[j.length-1], prev = j[j.length-2];
    const [d, mo, y] = last.data.split("/");
    return {v:parseFloat(last.valor), pct:null, delta: prev ? parseFloat(last.valor) - parseFloat(prev.valor) : null, t:Date.parse(`${y}-${mo}-${d}T12:00:00-03:00`)};
  }
}
M.markets = async function(force){
  const hit = !force && M.cache.get("mkt", 60e3); if (hit) return hit;
  const out = {};
  await Promise.all(M.MKT.map(async m => { try{ out[m.k] = {...m, ...(await quote(m))}; }catch(e){ out[m.k] = {...m, err:e.message}; } }));
  M.cache.set("mkt", out); M.store.set("mktLast", out); return out;
};
M.fmtMkt = q => q.v == null ? "–" : (q.u === "R$" ? "R$ " : q.u === "US$" ? "US$ " : "") + Number(q.v).toLocaleString("pt-BR", {minimumFractionDigits:q.d, maximumFractionDigits:q.d}) + (q.u === "pts" ? "" : q.u === "%" ? "%" : "");

/* ---------- séries diárias para o comparador e o dossiê ---------- */
M.series = {};
/* volume diário de notícias no GDELT (30 dias) */
M.series.news = async function(term, days = 30){
  const key = "sn:" + term + ":" + days; const hit = M.cache.get(key, 30*60e3); if (hit) return hit;
  const j = await M.get("https://api.gdeltproject.org/api/v2/doc/doc?query=" + encodeURIComponent(term) + `&mode=timelinevolraw&timespan=${days}d&format=json`, {timeout:25000});
  const by = {};
  for (const p of j.timeline?.[0]?.data || []){ const d = p.date.slice(0,4) + "-" + p.date.slice(4,6) + "-" + p.date.slice(6,8); by[d] = (by[d]||0) + (+p.value || 0); }
  const out = Object.entries(by).sort().map(([d, v]) => ({d, v}));
  M.cache.set(key, out); return out;
};
/* acessos diários a um artigo da Wikipédia */
M.series.wiki = async function(title, lang = "pt", days = 30){
  const key = "sw:" + lang + title; const hit = M.cache.get(key, 6*3600e3); if (hit) return hit;
  const end = new Date(Date.now() - 864e5), start = new Date(Date.now() - days*864e5);
  const f = d => d.toISOString().slice(0,10).replace(/-/g, "");
  const j = await M.get(`https://wikimedia.org/api/rest_v1/metrics/pageviews/per-article/${lang}.wikipedia/all-access/user/${encodeURIComponent(title.replace(/ /g, "_"))}/daily/${f(start)}/${f(end)}`, {timeout:15000});
  const out = (j.items || []).map(i => ({d:i.timestamp.slice(0,4) + "-" + i.timestamp.slice(4,6) + "-" + i.timestamp.slice(6,8), v:i.views}));
  M.cache.set(key, out); return out;
};
/* cotação diária: moedas (AwesomeAPI) ou ativos (Yahoo) */
M.series.price = async function(sym, days = 30){
  const key = "sp:" + sym + days; const hit = M.cache.get(key, 30*60e3); if (hit) return hit;
  let out;
  if (/^[A-Z]{3}-BRL$/.test(sym)){
    const j = await M.get(`https://economia.awesomeapi.com.br/json/daily/${sym}/${days}`, {timeout:15000});
    const by = {}; (j || []).forEach(q => { const d = new Date((+q.timestamp)*1000).toISOString().slice(0,10); if (!by[d]) by[d] = +q.bid; });
    out = Object.entries(by).sort().map(([d, v]) => ({d, v}));
  } else {
    const r = await yahoo(sym, days <= 30 ? "1mo" : "3mo");
    out = r.hist.map(p => ({d:new Date(p.t).toISOString().slice(0,10), v:p.v}));
  }
  M.cache.set(key, out); return out;
};
})();
