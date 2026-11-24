/* Biblioteca do bot da Clície (Netlify Functions, Node 18+). Sem segredos no código: tudo vem de variáveis de ambiente. */
import ASSUNTOS from "./assuntos.mjs";

export {ASSUNTOS};
const UA = "Mozilla/5.0 (compatible; ClicieBot/2.0)";
export const T = ms => AbortSignal.timeout(ms);
export const h = s => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const dec = s => String(s).replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim();
export const fmtN = (n, d = 0) => Number(n).toLocaleString("pt-BR", {minimumFractionDigits:d, maximumFractionDigits:d});
const hora = (t, tz = "America/Sao_Paulo") => new Intl.DateTimeFormat("pt-BR", {timeZone:tz, day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit", hour12:false}).format(t).replace(",", "");
const hhmm = (t, tz) => new Intl.DateTimeFormat("pt-BR", {timeZone:tz, hour:"2-digit", minute:"2-digit", hour12:false}).format(t);

async function jget(url, ms = 8000){
  const r = await fetch(url, {signal:T(ms), headers:{"user-agent":UA, accept:"application/json"}});
  if (!r.ok) throw new Error("http " + r.status);
  return r.json();
}

/* ---------------- armazenamento (Netlify Blobs) ---------------- */
let _ov = null, _st = null;
export const setStore = s => { _ov = s; };
async function store(){
  if (_ov) return _ov; if (_st) return _st;
  const {getStore} = await import("@netlify/blobs");
  return (_st = getStore({name:"clicie-bot", consistency:"strong"}));
}
export async function dbGet(key, def){ try{ const v = await (await store()).get(key, {type:"json"}); return v ?? def; }catch(e){ console.error("blobs get", key, e.message); return def; } }
export async function dbSet(key, val){ try{ await (await store()).setJSON(key, val); return true; }catch(e){ console.error("blobs set", key, e.message); return false; } }

/* ---------------- pessoas e preferências ---------------- */
export const PREFS = {
  resumo:   "Resumo diário (8h)",
  mercados: "Mercados junto do resumo diário",
  quake:    "Terremotos fortes (M6+)",
  gdacs:    "Desastres graves (alertas laranja e vermelho da ONU)",
  kev:      "Novas falhas exploradas (CISA KEV)",
  kw:       "Alertas das minhas palavras"
};
const DEF_PREFS = {resumo:true, mercados:true, quake:true, gdacs:true, kev:false, kw:true};
export const OWNER = () => String(process.env.OWNER_CHAT || "").trim();
const STATIC = () => (process.env.ALLOWED_CHATS || "").split(",").map(s => s.trim()).filter(Boolean);
export const getUsers = () => dbGet("users", {});
export const saveUsers = u => dbSet("users", u);
export function isAuthorized(chat, users){ return chat === OWNER() || STATIC().includes(chat) || users[chat]?.status === "ok"; }
/* status "env" = autorizada pela configuração (dono ou ALLOWED_CHATS): vale só enquanto estiver lá */
export function ensureUser(users, chat, from = {}){
  const fixed = chat === OWNER() || STATIC().includes(chat);
  const u = users[chat] || (users[chat] = {status:fixed ? "env" : "ok", prefs:{...DEF_PREFS}, kw:[], at:Date.now()});
  u.prefs = {...DEF_PREFS, ...(u.prefs || {})}; u.kw = u.kw || [];
  if (from.first_name || from.username){ u.name = [from.first_name, from.last_name].filter(Boolean).join(" ") || u.name || ""; u.user = from.username || u.user || ""; }
  return u;
}
export function recipients(users, pref){
  const ids = new Set([OWNER(), ...STATIC(), ...Object.keys(users).filter(k => users[k].status === "ok")].filter(Boolean));
  return [...ids].filter(id => ensureUser(users, id).prefs[pref]);
}

/* ---------------- Telegram ---------------- */
const API = t => `https://api.telegram.org/bot${t}/`;
export async function tg(method, body){
  const token = process.env.BOT_TOKEN; if (!token) throw new Error("BOT_TOKEN não configurado");
  const r = await fetch(API(token) + method, {method:"POST", headers:{"content-type":"application/json"}, body:JSON.stringify(body), signal:T(9000)});
  const j = await r.json().catch(() => ({})); if (!r.ok || j.ok === false) throw new Error(j.description || ("telegram " + r.status));
  return j.result;
}
/* corta em pedaços de até 3.900 caracteres, sempre em quebra de linha, sem partir tags */
function chunks(text){
  const out = []; let cur = "";
  for (const line of String(text).split("\n")){
    if ((cur + "\n" + line).length > 3900 && cur){ out.push(cur); cur = line; } else cur = cur ? cur + "\n" + line : line;
  }
  if (cur) out.push(cur); return out;
}
export async function send(chat, text, kb){
  const parts = chunks(text);
  for (let i = 0; i < parts.length; i++)
    await tg("sendMessage", {chat_id:chat, text:parts[i], parse_mode:"HTML", disable_web_page_preview:true, ...(kb && i === parts.length - 1 ? {reply_markup:{inline_keyboard:kb}} : {})}).catch(e => console.error("send", chat, e.message));
}
export const edit = (chat, mid, text, kb) => tg("editMessageText", {chat_id:chat, message_id:mid, text, parse_mode:"HTML", disable_web_page_preview:true, ...(kb ? {reply_markup:{inline_keyboard:kb}} : {})}).catch(e => { if (!/not modified/i.test(e.message)) console.error("edit", e.message); });
export const answer = (id, text) => tg("answerCallbackQuery", {callback_query_id:id, ...(text ? {text} : {})}).catch(() => {});
export const COMMANDS = [
  ["resumo", "síntese do dia das suas frentes"], ["mercados", "dólar, euro, bolsa, petróleo, ouro"], ["manchetes", "últimas manchetes de um assunto"],
  ["terremotos", "terremotos fortes nas últimas 24 h"], ["cve", "consulta uma falha (CVE, nota, EPSS, KEV)"], ["ransomware", "últimas vítimas publicadas"],
  ["clima", "tempo agora e próximos dias de uma cidade"], ["sol", "posição e horários do Sol numa cidade"],
  ["alertas", "escolher o que receber"], ["palavras", "suas palavras de alerta"], ["ajuda", "lista de comandos"]
];
export const setCommands = () => tg("setMyCommands", {commands:COMMANDS.map(([command, description]) => ({command, description}))}).catch(() => {});

/* ---------------- notícias e resumo ---------------- */
export async function news(q, hours = 24){
  const qq = /when:/.test(q) ? q : `${q} when:${Math.max(1, Math.round(hours / 24))}d`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(qq)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
  const r = await fetch(url, {signal:T(7000), headers:{"user-agent":UA}}); if (!r.ok) throw new Error("http " + r.status);
  const xml = await r.text(), out = [], seen = new Set();
  for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/g)){
    const it = m[1], g = tag => { const x = it.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)</${tag}>`)); return x ? dec(x[1]) : ""; };
    const t = Date.parse(g("pubDate")); if (!Number.isFinite(t) || Date.now() - t > hours * 36e5) continue;
    let title = g("title"), src = g("source"); if (src && title.endsWith(" - " + src)) title = title.slice(0, -(src.length + 3));
    const k = title.toLowerCase().replace(/[^a-z0-9à-ú ]/g, "").slice(0, 60); if (seen.has(k)) continue; seen.add(k);
    out.push({title, link:g("link"), src, t});
  }
  return out.sort((a, b) => b.t - a.t);
}
const li = x => `• <a href="${h(x.link)}">${h(x.title)}</a>${x.src ? " <i>(" + h(x.src) + ")</i>" : ""}`;
export async function resumo(max = 6){
  const res = await Promise.all(ASSUNTOS.map(a => news(a.gq, 24).then(l => ({a, l})).catch(() => ({a, l:[]}))));
  const act = res.filter(r => r.l.length).sort((x, y) => y.l.length - x.l.length).slice(0, max);
  if (!act.length) return "<b>Clície</b>\nSem matérias novas nas últimas 24 h, ou as fontes não responderam agora.";
  return `<b>Clície · resumo de ${hora(Date.now())}</b>\n` + act.map(r => `\n<b>${h(r.a.nome)}</b> · ${r.l.length} matéria${r.l.length === 1 ? "" : "s"} em 24 h\n` + r.l.slice(0, 2).map(li).join("\n")).join("\n")
    + `\n\n<i>Resumo automático a partir de manchetes. Confira as fontes.</i>`;
}
export async function manchetes(termo){
  const l = (await news(termo, 48)).slice(0, 8);
  return l.length ? `<b>${h(termo)}</b> · últimas 48 h\n` + l.map(li).join("\n") : `Nada novo sobre "${h(termo)}" nas últimas 48 h.`;
}

/* ---------------- mercados ---------------- */
async function yahoo(sym){
  const j = await jget(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=1d`, 7000);
  const m = j.chart.result[0].meta; return {v:m.regularMarketPrice, pct:m.previousClose ? (m.regularMarketPrice / m.previousClose - 1) * 100 : null};
}
export async function mercados(){
  const rows = [];
  try{
    const j = await jget("https://economia.awesomeapi.com.br/json/last/USD-BRL,EUR-BRL,BTC-BRL", 7000);
    [["USDBRL", "Dólar", "R$ ", 4], ["EURBRL", "Euro", "R$ ", 4], ["BTCBRL", "Bitcoin", "R$ ", 0]].forEach(([k, n, u, d]) => { const q = j[k]; if (q) rows.push([n, u + fmtN(+q.bid, d), +q.pctChange]); });
  }catch(e){}
  await Promise.all([["^BVSP", "Ibovespa", ""], ["BZ=F", "Petróleo Brent", "US$ "], ["GC=F", "Ouro", "US$ "]].map(async ([s, n, u]) => { try{ const q = await yahoo(s); rows.push([n, u + fmtN(q.v, 2), q.pct]); }catch(e){} }));
  if (!rows.length) return "Não consegui buscar os mercados agora.";
  return "<b>Mercados</b>\n" + rows.map(([n, v, p]) => `• ${n}: <b>${h(v)}</b>${Number.isFinite(p) ? ` (${p >= 0 ? "▲" : "▼"}${fmtN(Math.abs(p), 2)}%)` : ""}`).join("\n");
}

/* ---------------- terremotos, desastres, falhas ---------------- */
export async function quakes(min = 6){
  const j = await jget("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_day.geojson", 9000);
  return (j.features || []).map(f => ({id:f.id, mag:f.properties.mag, place:f.properties.place, t:f.properties.time, url:f.properties.url, tsunami:!!f.properties.tsunami}))
    .filter(q => q.mag >= min).sort((a, b) => b.t - a.t);
}
export const quakeLine = q => `• <b>M${fmtN(q.mag, 1)}</b> ${h(q.place)} · ${hora(q.t)}${q.tsunami ? " · <b>alerta de tsunami</b>" : ""} · <a href="${h(q.url)}">USGS</a>`;
export async function terremotos(){
  const l = await quakes(5.5);
  return l.length ? "<b>Terremotos M5,5+ nas últimas 24 h</b>\n" + l.slice(0, 10).map(quakeLine).join("\n") : "Nenhum terremoto M5,5+ nas últimas 24 h (fonte: USGS).";
}
const TY = {EQ:"Terremoto", TC:"Ciclone", FL:"Enchente", VO:"Vulcão", DR:"Seca", WF:"Incêndio florestal"};
export async function gdacs(){
  const j = await jget("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?alertlevel=Orange;Red&eventlist=EQ;TC;FL;VO;DR;WF", 15000);
  return (j.features || []).map(f => f.properties || {}).filter(P => P.iscurrent === true || P.iscurrent === "true" || Date.now() - Date.parse(P.fromdate) < 3 * 864e5)
    .map(P => ({id:`${P.eventtype}${P.eventid}-${P.alertlevel}`, level:P.alertlevel, type:TY[P.eventtype] || "Desastre", country:P.country || "", sev:P.severitydata?.severitytext || "", url:P.url?.report || ""}));
}
export const gdacsLine = g => `• <b>${g.level === "Red" ? "Vermelho" : "Laranja"}</b> · ${h(g.type)}${g.country ? " · " + h(g.country) : ""}${g.sev ? "\n  " + h(g.sev) : ""}${g.url ? `\n  <a href="${h(g.url)}">Relatório GDACS</a>` : ""}`;
let _kev = null;
export async function kev(fresh = false){ /* o vigia pede a lista fresca; consultas avulsas aceitam cache de 1 h */
  if (!fresh && _kev && Date.now() - _kev.t < 3600e3) return _kev.v;
  const j = await jget("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", 20000);
  const v = (j.vulnerabilities || []).sort((a, b) => (b.dateAdded || "").localeCompare(a.dateAdded || ""));
  _kev = {t:Date.now(), v}; return v;
}
export const kevLine = k => `• <b>${h(k.cveID)}</b> · ${h(k.vendorProject)} ${h(k.product)}\n  ${h(k.vulnerabilityName)}${k.knownRansomwareCampaignUse === "Known" ? " · <b>usada por ransomware</b>" : ""}\n  <a href="https://nvd.nist.gov/vuln/detail/${h(k.cveID)}">NVD</a> · adicionada em ${h(k.dateAdded)}`;
export async function cve(raw){
  const id = String(raw || "").trim().toUpperCase();
  if (!/^CVE-\d{4}-\d{4,7}$/.test(id)) return "Use assim: /cve CVE-2024-3094";
  const [nv, ep, kv] = await Promise.all([jget(`https://services.nvd.nist.gov/rest/json/cves/2.0?cveId=${id}`, 12000).catch(() => null), jget(`https://api.first.org/data/v1/epss?cve=${id}`, 8000).catch(() => null), kev().catch(() => null)]);
  const c = nv?.vulnerabilities?.[0]?.cve;
  if (!c) return nv ? `Não encontrei ${h(id)} no NVD.` : "O NVD não respondeu agora. Tente de novo em instantes.";
  const m = c.metrics?.cvssMetricV31?.[0]?.cvssData || c.metrics?.cvssMetricV40?.[0]?.cvssData || c.metrics?.cvssMetricV30?.[0]?.cvssData || c.metrics?.cvssMetricV2?.[0]?.cvssData;
  const sev = c.metrics?.cvssMetricV31?.[0]?.cvssData?.baseSeverity || c.metrics?.cvssMetricV2?.[0]?.baseSeverity || "";
  const desc = (c.descriptions || []).find(d => d.lang === "en")?.value || "";
  const e = ep?.data?.[0], k = kv?.find(x => x.cveID === id);
  return `<b>${h(id)}</b>${m ? ` · CVSS <b>${fmtN(m.baseScore, 1)}</b> ${h(sev)}` : ""}\n${h(desc.slice(0, 600))}${desc.length > 600 ? "…" : ""}\n\n`
    + (e ? `EPSS: <b>${fmtN(+e.epss * 100, 2)}%</b> de chance de exploração em 30 dias (percentil ${fmtN(+e.percentile * 100, 0)})\n` : "")
    + (k ? `<b>Na lista CISA KEV</b>: já explorada na prática${k.knownRansomwareCampaignUse === "Known" ? ", inclusive por ransomware" : ""}\n` : "Fora da lista CISA KEV (sem exploração confirmada pela CISA)\n")
    + `Publicada em ${h((c.published || "").slice(0, 10))} · <a href="https://nvd.nist.gov/vuln/detail/${h(id)}">NVD</a>`;
}
export async function ransomware(){
  const d = await jget("https://api.ransomware.live/v2/recentvictims", 15000);
  const arr = (Array.isArray(d) ? d : (d.victims || d.data || [])).slice(0, 10);
  if (!arr.length) return "Sem vítimas recentes na fonte agora.";
  return "<b>Vítimas de ransomware publicadas há pouco</b>\n" + arr.map(v => `• <b>${h(v.victim || v.post_title || v.name || "não identificada")}</b>${v.country ? " (" + h(v.country) + ")" : ""} · grupo ${h(v.group || v.group_name || "?")}${v.activity ? " · " + h(v.activity) : ""}`).join("\n")
    + "\n\n<i>Dados publicados pelos próprios grupos criminosos, via ransomware.live. Não confirmados.</i>";
}

/* ---------------- clima e Sol ---------------- */
async function geo(q){
  const j = await jget(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=pt&format=json`, 8000);
  const r = j.results?.[0]; if (!r) return null;
  return {name:[r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : "", r.country].filter(Boolean).join(", "), lat:r.latitude, lon:r.longitude, tz:r.timezone || "UTC"};
}
const cityArg = a => String(a || "").replace(/[^\p{L}\p{N} ,.'\-]/gu, "").trim().slice(0, 60);
const WMO = {0:"céu limpo", 1:"quase limpo", 2:"parcialmente nublado", 3:"nublado", 45:"neblina", 48:"neblina com gelo", 51:"garoa fraca", 53:"garoa", 55:"garoa forte", 61:"chuva fraca", 63:"chuva", 65:"chuva forte", 71:"neve fraca", 73:"neve", 75:"neve forte", 80:"pancadas fracas", 81:"pancadas", 82:"pancadas fortes", 95:"trovoadas", 96:"trovoadas com granizo", 99:"trovoadas fortes"};
export async function clima(arg){
  const q = cityArg(arg); if (q.length < 2) return "Use assim: /clima Goiânia";
  const g = await geo(q); if (!g) return `Não achei a cidade "${h(q)}".`;
  const j = await jget(`https://api.open-meteo.com/v1/forecast?latitude=${g.lat}&longitude=${g.lon}&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&timezone=auto&forecast_days=3`, 9000);
  const c = j.current, d = j.daily, dia = i => new Intl.DateTimeFormat("pt-BR", {weekday:"short", day:"2-digit", month:"2-digit", timeZone:"UTC"}).format(new Date(d.time[i] + "T12:00:00Z"));
  return `<b>${h(g.name)}</b>\nAgora: <b>${fmtN(c.temperature_2m)} °C</b> (sensação ${fmtN(c.apparent_temperature)} °C), ${WMO[c.weather_code] || "tempo variável"}, umidade ${fmtN(c.relative_humidity_2m)}%, vento ${fmtN(c.wind_speed_10m)} km/h, chuva ${fmtN(c.precipitation, 1)} mm\n\n`
    + [0, 1, 2].map(i => `• ${dia(i)}: ${fmtN(d.temperature_2m_min[i])} a ${fmtN(d.temperature_2m_max[i])} °C, ${WMO[d.weather_code[i]] || ""}, chuva ${fmtN(d.precipitation_probability_max[i] ?? 0)}%`).join("\n") + `\n\n<i>Fonte: Open-Meteo</i>`;
}
const R = Math.PI / 180, DAY = 864e5, EPS = R * 23.4397;
export function sunPos(t, lat, lon){
  const d = t / DAY - 0.5 + 2440588 - 2451545, M = R * (357.5291 + 0.98560028 * d);
  const L = M + R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + R * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(L) * Math.sin(EPS)), ra = Math.atan2(Math.sin(L) * Math.cos(EPS), Math.cos(L));
  const H = R * (280.16 + 360.9856235 * d) + R * lon - ra, phi = R * lat;
  return {az:(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / R + 180) % 360, alt:Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / R};
}
const dir8 = az => ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"][Math.round(az / 45) % 8];
export async function sol(arg){
  const q = cityArg(arg); if (q.length < 2) return "Use assim: /sol Goiânia";
  const g = await geo(q); if (!g) return `Não achei a cidade "${h(q)}".`;
  const now = Date.now(), p = sunPos(now, g.lat, g.lon); let rise = null, set = null, up = p.alt > -0.833;
  for (let m = 2; m <= 36 * 60 && !(rise && set); m += 2){ const u = sunPos(now + m * 6e4, g.lat, g.lon).alt > -0.833; if (u !== up){ if (u) rise ??= now + m * 6e4; else set ??= now + m * 6e4; up = u; } }
  return `<b>Sol em ${h(g.name)}</b>\nAgora: ${p.alt > -0.833 ? "no céu" : "abaixo do horizonte"}, ${dir8(p.az)} (azimute ${fmtN(p.az)}°), a ${fmtN(p.alt)}° do horizonte\n`
    + `Nasce: ${rise ? hora(rise, g.tz) : "não nasce nas próximas 36 h"}\nPõe: ${set ? hora(set, g.tz) : "não se põe nas próximas 36 h"}\n<i>Horários no fuso da cidade (${h(g.tz)}).</i>`;
}

/* ---------------- ajuda ---------------- */
export const HELP = `<b>Clície</b>

<b>Consultas</b>
/resumo · síntese do dia das suas frentes
/mercados · dólar, euro, bolsa, petróleo, ouro
/manchetes <i>termo</i> · últimas manchetes de um assunto
/terremotos · terremotos fortes nas últimas 24 h
/cve <i>CVE-2024-3094</i> · nota, EPSS e se já é explorada
/ransomware · últimas vítimas publicadas
/clima <i>cidade</i> · tempo agora e próximos dias
/sol <i>cidade</i> · posição e horários do Sol

<b>Alertas</b>
/alertas · escolher o que receber
/palavras · ver e remover suas palavras de alerta
/palavra <i>termo</i> · avisar quando sair notícia com o termo

/id · seu número · /ajuda · esta lista`;
