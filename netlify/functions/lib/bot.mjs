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
  resumo:   "Resumo das 8h",
  kw:       "Alertas das minhas palavras"
};
const DEF_PREFS = {resumo:true, kw:true};
export const SITE = () => (process.env.SITE_URL || "https://clicie.netlify.app/").trim();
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
export const COMMANDS = [["menu", "🌻 abrir o menu"], ["alertas", "🔔 o que você quer receber"], ["ajuda", "❓ como usar"], ["id", "🪪 seu número no Telegram"]];
export const setCommands = async owner => {
  const list = COMMANDS.map(([command, description]) => ({command, description}));
  await tg("setMyCommands", {commands:list}).catch(() => {});
  await tg("setMyShortDescription", {short_description:"🌻 Apuração em fontes abertas: analisa arquivos, extrai contatos e avisa o que importa."}).catch(() => {});
  await tg("setMyDescription", {description:"🌻 Clície\n\n📎 Veja o que um arquivo revela e limpe os dados\n📇 Extraia e-mails, telefones e links de um texto\n🔔 Receba alertas das palavras que você acompanha\n\nToque em Iniciar."}).catch(() => {});
  if (owner) await tg("setMyCommands", {commands:[...list, {command:"pessoas", description:"👥 quem usa o bot (só dono)"}], scope:{type:"chat", chat_id:owner}}).catch(() => {});
};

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
const li = x => `▫️ <a href="${h(x.link)}">${h(x.title)}</a>${x.src ? " <i>(" + h(x.src) + ")</i>" : ""}`;
export async function resumo(max = 6){
  const res = await Promise.all(ASSUNTOS.map(a => news(a.gq, 24).then(l => ({a, l})).catch(() => ({a, l:[]}))));
  const act = res.filter(r => r.l.length).sort((x, y) => y.l.length - x.l.length).slice(0, max);
  if (!act.length) return "🌻 <b>Clície</b>\nSem matérias novas nas últimas 24 h, ou as fontes não responderam agora.";
  return `📰 <b>Clície · resumo de ${hora(Date.now())}</b>\n` + act.map(r => `\n<b>${h(r.a.nome)}</b> · ${r.l.length} matéria${r.l.length === 1 ? "" : "s"} em 24 h\n` + r.l.slice(0, 2).map(li).join("\n")).join("\n")
    + `\n\n<i>ℹ️ Resumo automático a partir de manchetes. Confira as fontes.</i>`;
}
export async function manchetes(termo){
  const l = (await news(termo, 48)).slice(0, 8);
  return l.length ? `<b>${h(termo)}</b> · últimas 48 h\n` + l.map(li).join("\n") : `Nada novo sobre "${h(termo)}" nas últimas 48 h.`;
}


/* ---------------- arquivos do Telegram ---------------- */
export const MAXFILE = 20 * 1024 * 1024; /* limite do Telegram para bots baixarem arquivos */
export async function download(fileId){
  const f = await tg("getFile", {file_id:fileId}); if (!f.file_path) throw new Error("sem caminho do arquivo");
  const r = await fetch(`https://api.telegram.org/file/bot${process.env.BOT_TOKEN}/${f.file_path}`, {signal:T(25000)}); if (!r.ok) throw new Error("download " + r.status);
  const buf = new Uint8Array(await r.arrayBuffer()); if (buf.length > MAXFILE) throw new Error("arquivo grande demais"); return buf;
}
export async function sendFile(chat, name, bytes, caption, kb){
  const fd = new FormData(); fd.append("chat_id", chat); if (caption){ fd.append("caption", caption); fd.append("parse_mode", "HTML"); }
  if (kb) fd.append("reply_markup", JSON.stringify({inline_keyboard:kb}));
  fd.append("document", new Blob([bytes]), name);
  const r = await fetch(API(process.env.BOT_TOKEN) + "sendDocument", {method:"POST", body:fd, signal:T(30000)}); const j = await r.json().catch(() => ({}));
  if (!r.ok || j.ok === false) throw new Error(j.description || "sendDocument " + r.status); return j.result;
}
export async function sha256(bytes){ const {createHash} = await import("node:crypto"); return createHash("sha256").update(bytes).digest("hex"); }
export const rid = () => Math.random().toString(36).slice(2, 10);

/* ---------------- lugar e Sol ---------------- */
export async function geo(q){
  const j = await jget(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=1&language=pt&format=json`, 8000);
  const r = j.results?.[0]; if (!r) return null;
  return {name:[r.name, r.admin1 && r.admin1 !== r.name ? r.admin1 : "", r.country].filter(Boolean).join(", "), lat:r.latitude, lon:r.longitude, tz:r.timezone || "UTC"};
}
export const cityArg = a => String(a || "").replace(/[^\p{L}\p{N} ,.'\-]/gu, "").trim().slice(0, 60);
const R = Math.PI / 180, DAY = 864e5, EPS = R * 23.4397;
export function sunPos(t, lat, lon){
  const d = t / DAY - 0.5 + 2440588 - 2451545, M = R * (357.5291 + 0.98560028 * d);
  const L = M + R * (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) + R * 102.9372 + Math.PI;
  const dec = Math.asin(Math.sin(L) * Math.sin(EPS)), ra = Math.atan2(Math.sin(L) * Math.cos(EPS), Math.cos(L));
  const H = R * (280.16 + 360.9856235 * d) + R * lon - ra, phi = R * lat;
  return {az:(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / R + 180) % 360, alt:Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / R};
}
export const dir8 = az => ["norte", "nordeste", "leste", "sudeste", "sul", "sudoeste", "oeste", "noroeste"][Math.round(az / 45) % 8];

/* ---------------- ajuda ---------------- */
export const HELP = `🌻 <b>Como usar a Clície</b>

📎 <b>Analisar arquivo</b>: mande uma foto ou documento como <b>arquivo</b> (clipe, depois Arquivo). Eu mostro o que ele revela e posso devolver uma cópia limpa.

📇 <b>Extrair contatos</b>: cole um texto e eu separo e-mails, telefones, links, perfis e CNPJs.

🔔 <b>Alertas</b>: escolha palavras para acompanhar e eu aviso quando sair notícia nova. Às 8h você pode receber um resumo.

🌐 <b>Site</b>: mapa, incidentes e ferramentas completas.

/menu · /alertas · /ajuda · /id`;

/* remove o teclado fixo de versões antigas (manda e apaga uma mensagem vazia) */
export const clearKb = async chat => {
  try{ const r = await tg("sendMessage", {chat_id:chat, text:"🌻", reply_markup:{remove_keyboard:true}}); const id = r?.result?.message_id ?? r?.message_id; if (id) await tg("deleteMessage", {chat_id:chat, message_id:id}).catch(() => {}); }
  catch(e){ console.error("clearKb", e.message); }
};

/* mensagem com teclado fixo (ex.: botão "Menu" embaixo do campo de texto) */
export const sendRM = (chat, text, reply_markup) => tg("sendMessage", {chat_id:chat, text, parse_mode:"HTML", disable_web_page_preview:true, reply_markup}).catch(e => console.error("sendRM", chat, e.message));
