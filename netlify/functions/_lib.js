/* Funções compartilhadas do bot da Clície no servidor (Node 18+, sem dependências) */
const ASSUNTOS = require("./assuntos.json");
const T = ms => AbortSignal.timeout(ms);
const h = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = s => s.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();

async function send(token, chat, text){
  const r = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify({chat_id:chat, text:text.slice(0, 4000), parse_mode:"HTML", disable_web_page_preview:true}), signal:T(8000)});
  return r.ok;
}
/* manchetes do Google Notícias (RSS), das últimas `hours` horas */
async function news(q, hours = 24){
  const qq = /when:/.test(q) ? q : `${q} when:${Math.max(1, Math.round(hours / 24))}d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(qq)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const xml = await (await fetch(url, {signal:T(7000), headers:{"user-agent":"Mozilla/5.0 (compatible; ClicieBot/1.0)"}})).text();
  const out = [], seen = new Set();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){
    const it = m[1], g = tag => { const x = it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return x ? dec(x[1]) : ""; };
    const t = Date.parse(g("pubDate")); if (!Number.isFinite(t) || Date.now() - t > hours * 36e5) continue;
    let title = g("title"), src = g("source"); if (src && title.endsWith(" - " + src)) title = title.slice(0, -(src.length + 3));
    const k = title.toLowerCase().replace(/[^a-z0-9à-ú ]/g, "").slice(0, 60); if (seen.has(k)) continue; seen.add(k);
    out.push({title, link:g("link"), src, t});
  }
  return out.sort((a, b) => b.t - a.t);
}
async function resumo(max = 6){
  const res = await Promise.all(ASSUNTOS.map(a => news(a.gq, 24).then(l => ({a, l})).catch(() => ({a, l:[]}))));
  const act = res.filter(r => r.l.length).sort((x, y) => y.l.length - x.l.length).slice(0, max);
  const d = new Date(Date.now() - 3 * 36e5), hh = d.toISOString().slice(8, 10) + "/" + d.toISOString().slice(5, 7) + " " + d.toISOString().slice(11, 16);
  if (!act.length) return "🌻 <b>Clície</b>\nSem matérias novas nas últimas 24 h, ou as fontes não responderam agora.";
  return `🌻 <b>Clície · resumo de ${hh}</b>\n` + act.map(r => `\n<b>${h(r.a.nome)}</b> · ${r.l.length} matéria${r.l.length === 1 ? "" : "s"} em 24 h\n` + r.l.slice(0, 2).map(x => `• <a href="${h(x.link)}">${h(x.title)}</a>${x.src ? " <i>(" + h(x.src) + ")</i>" : ""}`).join("\n")).join("\n")
    + `\n\n<i>Resumo automático a partir de manchetes. Confira as fontes.</i>`;
}
async function yahoo(sym){
  const j = await (await fetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, {signal:T(7000)})).json();
  const m = j.chart.result[0].meta; return {v:m.regularMarketPrice, pct:m.previousClose ? (m.regularMarketPrice / m.previousClose - 1) * 100 : null};
}
async function mercados(){
  const rows = [];
  try{
    const j = await (await fetch("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL", {signal:T(7000)})).json();
    [["USDBRL", "Dólar", "R$ ", 4], ["EURBRL", "Euro", "R$ ", 4], ["BTCBRL", "Bitcoin", "R$ ", 0]].forEach(([k, n, u, d]) => { const q = j[k]; if (q) rows.push([n, u + (+q.bid).toLocaleString("pt-BR", {minimumFractionDigits:d, maximumFractionDigits:d}), +q.pctChange]); });
  }catch(e){}
  await Promise.all([["^BVSP", "Ibovespa", ""], ["BZ=F", "Petróleo Brent", "US$ "], ["GC=F", "Ouro", "US$ "]].map(async ([s, n, u]) => { try{ const q = await yahoo(s); rows.push([n, u + q.v.toLocaleString("pt-BR", {maximumFractionDigits:2}), q.pct]); }catch(e){} }));
  if (!rows.length) return "Não consegui buscar os mercados agora.";
  return "📈 <b>Mercados</b>\n" + rows.map(([n, v, p]) => `• ${n}: <b>${h(v)}</b>${p != null ? ` (${p >= 0 ? "▲" : "▼"}${Math.abs(p).toFixed(2).replace(".", ",")}%)` : ""}`).join("\n");
}
const allowed = () => (process.env.ALLOWED_CHATS || "").split(",").map(s => s.trim()).filter(Boolean);
module.exports = {ASSUNTOS, send, news, resumo, mercados, allowed, h};
