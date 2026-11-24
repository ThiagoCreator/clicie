/* Webhook do bot da Clície: o Telegram chama esta função a cada mensagem, arquivo ou toque em botão.
   Só responde a quem está autorizado (dono, ALLOWED_CHATS ou aprovado pelo dono). */
import * as B from "./lib/bot.mjs";
import * as MC from "./lib/metaclean.mjs";
import * as A from "./lib/arquivos.mjs";
import {extrair, ROT, total, comoTxt} from "./lib/contatos.mjs";
const {h} = B;

const ok = () => new Response("ok", {status:200});
const clean = s => String(s || "").replace(/[^\p{L}\p{N} '".\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);
const BACK = [{text:"⬅️ Menu", callback_data:"m"}];
const EMO = {telefones:"📞", emails:"📧", perfis:"👤", links:"🔗", dominios:"🌐", cnpjs:"🏢", ips:"🌍", carteiras:"💰"};
const pend = users => Object.values(users).filter(x => x.status === "pendente").length;

/* ---------- telas ---------- */
const MENU_TXT = u => `🌻 <b>Clície</b>
Sua mesa de apuração no Telegram.

🔔 <b>Alertas</b>: ${u.kw.length} palavra${u.kw.length === 1 ? "" : "s"} · avisos ${u.prefs.kw ? "ligados" : "desligados"} · resumo das 8h ${u.prefs.resumo ? "ligado" : "desligado"}

Toque em uma opção:`;
function menuKb(users, chat, u){
  const rows = [
    [{text:"🔔  Meus alertas", callback_data:"al"}],
    [{text:"📎  Analisar arquivo", callback_data:"ar"}, {text:"📇  Extrair contatos", callback_data:"tx"}],
    [{text:"🌐  Abrir o site", url:B.SITE()}, {text:"❓  Ajuda", callback_data:"aj"}]
  ];
  if (chat === B.OWNER()){ const p = pend(users); rows.push([{text:`👥  Pessoas${p ? " · " + p + " pedido" + (p > 1 ? "s" : "") : ""}`, callback_data:"pe"}]); }
  return rows;
}
const AL_TXT = "🔔 <b>Meus alertas</b>\nVocê só recebe aviso do que escolher aqui. Os avisos chegam a cada 15 minutos, no máximo.\n\n● ligado   ○ desligado";
const alKb = u => [
  [{text:`🔎  Palavras-chave (${u.kw.length})`, callback_data:"kw"}],
  [{text:`${u.prefs.kw ? "●" : "○"}  Avisos das minhas palavras`, callback_data:"p:kw"}],
  [{text:`${u.prefs.resumo ? "●" : "○"}  Resumo das 8h`, callback_data:"p:resumo"}],
  BACK
];
const kwKb = u => [...u.kw.map((k, i) => [{text:`🗑  Remover: ${k}`, callback_data:"k:" + i}]), [{text:"➕  Nova palavra", callback_data:"nk"}], [{text:"⬅️ Alertas", callback_data:"al"}]];
const kwTxt = u => u.kw.length
  ? "🔎 <b>Suas palavras</b>\nVocê recebe aviso quando sair notícia nova com algum destes termos:\n" + u.kw.map(k => "🔹 " + h(k)).join("\n") + "\n\nToque em uma para remover."
  : "🔎 <b>Suas palavras</b>\nVocê ainda não tem nenhuma. Toque em <b>➕ Nova palavra</b> e digite um nome ou assunto, como Ormuz.";
const AR_TXT = `📎 <b>Analisar arquivo</b>

Toque no clipe, escolha <b>Arquivo</b> (não Foto) e envie. Eu mostro o que ele guarda: autor, programa, data e local. Depois posso devolver uma cópia limpa.

✅ JPEG, PNG, WebP, GIF, PDF, Word, Excel, PowerPoint e OpenDocument, até 20 MB.
⚠️ Como <b>Foto</b>, o Telegram apaga os dados antes de eu ver.

Não precisa tocar em nada antes: é só mandar.`;
const TX_TXT = `📇 <b>Extrair contatos</b>

Cole ou encaminhe qualquer texto aqui. Eu separo:
📧 e-mails · 📞 telefones · 🔗 links · 👤 perfis (@) · 🏢 CNPJs · 🌍 IPs · 💰 carteiras cripto

Eu só leio o texto que você mandou, não consulto nada. No fim, você baixa a lista em .txt.`;
const peopleKb = users => [...Object.entries(users).filter(([id, u]) => id !== B.OWNER() && u.status !== "env").map(([id, u]) => [{text:`${u.status === "pendente" ? "🚫 Recusar" : "🗑 Remover"}: ${u.name || id}`, callback_data:"d:" + id}]), BACK];
const peopleTxt = users => {
  const l = Object.entries(users).filter(([id]) => id !== B.OWNER());
  return l.length ? "👥 <b>Pessoas</b>\n" + l.map(([id, u]) => `${u.status === "pendente" ? "⏳" : "✅"} ${h(u.name || "sem nome")}${u.user ? " @" + h(u.user) : ""} · <code>${h(id)}</code> · ${u.status === "pendente" ? "aguardando" : "autorizada"}`).join("\n") : "👥 <b>Pessoas</b>\nNinguém além de você.\nQuem mandar /start ao bot aparece aqui para você aprovar.";
};

/* edita a mensagem do botão; se ela não for de texto (ex.: arquivo devolvido), manda uma nova */
const screen = (q, chat, text, kb) => q.message?.text != null ? B.edit(chat, q.message.message_id, text, kb) : B.send(chat, text, kb);

/* ---------- palavras ---------- */
async function addKw(users, u, chat, termo){
  const k = clean(termo); if (k.length < 2) return B.send(chat, "✏️ Digite pelo menos 2 letras.", [BACK]);
  if (u.kw.some(x => x.toLowerCase() === k.toLowerCase())) return B.send(chat, `"${h(k)}" já está na lista.`, [[{text:"🔎 Minhas palavras", callback_data:"kw"}]]);
  if (u.kw.length >= 8) return B.send(chat, "O limite é de 8 palavras. Remova alguma primeiro.", [[{text:"🔎 Minhas palavras", callback_data:"kw"}]]);
  u.kw.push(k); await B.saveUsers(users);
  return B.send(chat, `✅ Pronto. Vou avisar quando sair notícia nova com "<b>${h(k)}</b>".`, [[{text:"🔎 Minhas palavras", callback_data:"kw"}, ...BACK]]);
}

/* ---------- texto colado: contatos ---------- */
async function onTexto(chat, raw){
  const o = extrair(raw), n = total(o);
  if (!n) return B.send(chat, "🤷 Não achei e-mail, telefone, link, perfil, CNPJ, IP ou carteira cripto nesse texto.", [BACK]);
  const id = B.rid(); await B.dbSet("t:" + id, {chat, txt:comoTxt(o), at:Date.now()});
  const t = `🔍 <b>Achei ${n} ${n === 1 ? "item" : "itens"}</b>\n` + Object.entries(ROT).filter(([k]) => o[k].length).map(([k, r]) => `\n${EMO[k] || "▫️"} <b>${r}</b> (${o[k].length})\n` + o[k].map(x => `▫️ <code>${h(x)}</code>`).join("\n")).join("\n")
    + "\n\n<i>Só leio o texto que você mandou, não consulto nada. Toque num item para copiar.</i>";
  return B.send(chat, t, [[{text:"💾  Baixar lista (.txt)", callback_data:"T:" + id}], BACK]);
}

/* ---------- arquivos ---------- */
const PHOTO_MSG = "📷 Você mandou como <b>Foto</b>, e o Telegram já apagou os dados da imagem antes de chegar aqui.\n\nPara eu analisar, reenvie como arquivo: toque no clipe, escolha <b>Arquivo</b> e selecione a foto.";
async function onFile(chat, m){
  const d = m.document, name = d.file_name || "arquivo", type = d.mime_type || "", size = d.file_size || 0, k = MC.kind(name, type), say = (t, kb) => B.send(chat, t, kb || [BACK]);
  if (size > B.MAXFILE) return say(`Esse arquivo tem ${A.tam(size)}. O Telegram só deixa bots baixarem até 20 MB.`);
  if (k === "media") return say("Áudio e vídeo: ainda não analiso.");
  if (k === "imagem") return say("Esse formato de imagem (HEIC, AVIF, BMP, TIFF) eu ainda não leio. Converta para JPEG ou PNG e reenvie como arquivo.");
  if (k === "other") return say("Não sei ler esse tipo de arquivo. Aceito JPEG, PNG, WebP, GIF, PDF, Word, Excel, PowerPoint e OpenDocument.");
  await B.tg("sendChatAction", {chat_id:chat, action:"typing"}).catch(() => {});
  let bytes, an;
  try{ bytes = await B.download(d.file_id); an = await MC.analyze(name, type, bytes); }
  catch(e){ console.error("analisar", e.message); return say("Não consegui ler esse arquivo. Ele pode estar protegido por senha, corrompido ou grande demais."); }
  const rep = A.relatorio({name, size:bytes.length, kind:k, found:an.found, hash:await B.sha256(bytes)}), id = B.rid();
  await B.dbSet("f:" + id, {chat, file_id:d.file_id, name, type, gps:rep.gps, dt:rep.dt, at:Date.now()});
  const kb = [];
  if (rep.limpavel) kb.push([{text:"🧼  Limpar e devolver", callback_data:"L:" + id}]);
  if (rep.gps) kb.push([{text:"📍  Abrir o local no mapa", url:`https://www.openstreetmap.org/?mlat=${rep.gps.lat}&mlon=${rep.gps.lon}#map=16/${rep.gps.lat}/${rep.gps.lon}`}]);
  if (rep.gps && rep.dt) kb.push([{text:"☀️  Conferir o sol", callback_data:"S:" + id}]);
  kb.push(BACK);
  return B.send(chat, rep.text, kb);
}
async function pegaArquivo(id, chat){ const f = await B.dbGet("f:" + id, null); return f && f.chat === chat && Date.now() - f.at < 24 * 3600e3 ? f : null; }
async function limpar(chat, id){
  const f = await pegaArquivo(id, chat); if (!f) return "Esse arquivo expirou. Envie de novo.";
  try{
    const bytes = await B.download(f.file_id), out = await MC.clean(f.name, f.type, bytes), after = await MC.analyze(out.name, f.type, out.bytes).catch(() => null);
    const resta = after ? after.found.length : null;
    await B.sendFile(chat, out.name, out.bytes, `Cópia limpa de <b>${h(f.name)}</b>.\nSHA-256: <code>${h(await B.sha256(out.bytes))}</code>\n` + (resta === 0 ? "Conferi a cópia: não achei mais metadados nos campos que eu leio." : resta ? `Atenção: ainda restam ${resta} item(ns) que eu não consigo remover:\n` + after.found.slice(0, 5).map(x => "• " + h(x.k) + ": " + h(String(x.v).slice(0, 80))).join("\n") : ""), [BACK]);
    return null;
  }catch(e){ console.error("limpar", e.message); return "Não consegui limpar esse arquivo: " + h(e.message); }
}

/* ---------- comandos ---------- */
async function command(chat, cmd, arg, users, from){
  const owner = chat === B.OWNER(), u = B.ensureUser(users, chat, from), say = (t, kb) => B.send(chat, t, kb);
  switch (cmd){
    case "/start":
      await B.setCommands(owner ? chat : "");
      await B.clearKb(chat);
      return say(MENU_TXT(u), menuKb(users, chat, u));
    case "/menu": return say(MENU_TXT(u), menuKb(users, chat, u));
    case "/ajuda": case "/help": return say(B.HELP, [BACK]);
    case "/alertas": case "/opcoes": return say(AL_TXT, alKb(u));
    case "/palavras": return say(kwTxt(u), kwKb(u));
    case "/palavra": return addKw(users, u, chat, arg);
    case "/pessoas": if (!owner) return say("Só o dono pode ver e aprovar pessoas."); return say(peopleTxt(users), peopleKb(users));
    case "/parar": if (owner) return say("Você é o dono: para desligar os avisos use /alertas."); delete users[chat]; await B.saveUsers(users); return say("Você não recebe mais nada. Para voltar: /start.");
    default: return say(MENU_TXT(u), menuKb(users, chat, u));
  }
}

async function onMessage(m){
  if (!m.chat || m.chat.type !== "private") return;
  const chat = String(m.chat.id), raw = String(m.text || "").trim(), isCmd = raw.startsWith("/");
  const cmd = isCmd ? raw.split(/[\s@]/)[0].toLowerCase() : "", arg = isCmd ? raw.replace(/^\S+\s*/, "").trim().slice(0, 200) : "";
  const users = await B.getUsers(), say = t => B.send(chat, t);
  if (cmd === "/id") return say(`Seu ID neste chat: <code>${h(chat)}</code>`);
  if (!B.isAuthorized(chat, users)){
    if (cmd !== "/start") return say("Acesso restrito. Mande /start para pedir acesso.");
    if (!B.OWNER()) return say(`Este bot ainda não tem dono configurado.\nSeu ID: <code>${h(chat)}</code>\nQuem administra o bot deve colocá-lo em OWNER_CHAT.`);
    if (users[chat]?.status === "pendente") return say("Seu pedido já foi enviado e aguarda aprovação.");
    if (Object.values(users).filter(x => x.status === "pendente").length >= 15) return say("Há pedidos demais aguardando. Tente mais tarde.");
    const nome = [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || "sem nome";
    users[chat] = {status:"pendente", name:nome, user:m.from?.username || "", prefs:{}, kw:[], at:Date.now()}; await B.saveUsers(users);
    await say("Pedido enviado. Você recebe um aviso quando o dono aprovar.");
    return B.send(B.OWNER(), `🔔 <b>${h(nome)}</b>${m.from?.username ? " (@" + h(m.from.username) + ")" : ""} pediu acesso ao bot.\nID <code>${h(chat)}</code>`, [[{text:"✅ Aprovar", callback_data:"a:" + chat}, {text:"🚫 Recusar", callback_data:"r:" + chat}]]);
  }
  if (!users[chat]){ B.ensureUser(users, chat, m.from); await B.saveUsers(users); } /* primeira vez de quem vem da configuração */
  const u = users[chat];
  try{
    if (m.document) return await onFile(chat, m);
    if (m.photo) return await B.send(chat, PHOTO_MSG, [BACK]);
    if (m.voice || m.audio || m.video || m.video_note || m.animation) return await B.send(chat, "Áudio e vídeo: ainda não analiso.", [BACK]);
    if (isCmd) return await command(chat, cmd, arg, users, m.from);
    if (!raw) return;
    if (u.wait && Date.now() - u.wait.at < 10 * 60e3 && u.wait.t === "kw"){ delete u.wait; await B.saveUsers(users); return await addKw(users, u, chat, raw); }
    if (u.wait){ delete u.wait; await B.saveUsers(users); }
    if (raw.toLowerCase() === "menu") return await B.send(chat, MENU_TXT(u), menuKb(users, chat, u));
    if (raw.length >= 8) return await onTexto(chat, raw);
    return await B.send(chat, MENU_TXT(u), menuKb(users, chat, u));
  }catch(e){ console.error("msg", e.message); await say("Não consegui fazer isso agora. Tente de novo em instantes."); }
}

async function onCallback(q){
  const chat = String(q.message?.chat?.id || ""), mid = q.message?.message_id, d = String(q.data || "");
  const users = await B.getUsers(), owner = chat === B.OWNER();
  if (!B.isAuthorized(chat, users)) return B.answer(q.id, "Sem acesso.");
  const had = !!users[chat], u = B.ensureUser(users, chat, q.from); if (!had) await B.saveUsers(users);
  const scr = (t, kb) => screen(q, chat, t, kb);
  if (d === "x"){ await B.tg("deleteMessage", {chat_id:chat, message_id:mid}).catch(() => {}); return B.answer(q.id); }
  if (d === "m"){ await scr(MENU_TXT(u), menuKb(users, chat, u)); return B.answer(q.id); }
  if (d === "al"){ await scr(AL_TXT, alKb(u)); return B.answer(q.id); }
  if (d === "kw"){ await scr(kwTxt(u), kwKb(u)); return B.answer(q.id); }
  if (d === "ar"){ await scr(AR_TXT, [BACK]); return B.answer(q.id); }
  if (d === "tx"){ await scr(TX_TXT, [BACK]); return B.answer(q.id); }
  if (d === "aj"){ await scr(B.HELP, [BACK]); return B.answer(q.id); }
  if (d === "pe"){ if (!owner) return B.answer(q.id, "Só o dono."); await scr(peopleTxt(users), peopleKb(users)); return B.answer(q.id); }
  if (d === "nk"){ u.wait = {t:"kw", at:Date.now()}; await B.saveUsers(users); await B.send(chat, "Digite a palavra ou o nome que você quer acompanhar. Exemplo: Ormuz"); return B.answer(q.id); }
  if (d.startsWith("p:")){ const k = d.slice(2); if (k in B.PREFS){ u.prefs[k] = !u.prefs[k]; await B.saveUsers(users); await B.edit(chat, mid, AL_TXT, alKb(u)); } return B.answer(q.id); }
  if (d.startsWith("k:")){ const i = +d.slice(2); if (u.kw[i] != null){ u.kw.splice(i, 1); await B.saveUsers(users); await B.edit(chat, mid, kwTxt(u), kwKb(u)); } return B.answer(q.id, "Removida"); }
  if (d.startsWith("T:")){
    const t = await B.dbGet("t:" + d.slice(2), null); if (!t || t.chat !== chat) return B.answer(q.id, "A lista expirou. Cole o texto de novo.");
    await B.sendFile(chat, "contatos.txt", new TextEncoder().encode(t.txt), "Lista extraída do seu texto.", [BACK]).catch(e => console.error("txt", e.message)); return B.answer(q.id);
  }
  if (d.startsWith("L:")){ await B.answer(q.id, "Limpando..."); const err = await limpar(chat, d.slice(2)); if (err) await B.send(chat, err, [BACK]); return; }
  if (d.startsWith("S:")){
    const f = await pegaArquivo(d.slice(2), chat); if (!f || !f.gps || !f.dt) return B.answer(q.id, "Esse arquivo expirou. Envie de novo.");
    await B.send(chat, A.solNaFoto(f.gps, f.dt), [BACK]); return B.answer(q.id);
  }
  if (/^[ard]:/.test(d)){
    if (!owner) return B.answer(q.id, "Só o dono.");
    const id = d.slice(2), t = users[id]; if (!t || id === B.OWNER()) return B.answer(q.id, "Pedido não existe mais.");
    if (d[0] === "a"){ t.status = "ok"; t.prefs = {...t.prefs}; B.ensureUser(users, id); await B.saveUsers(users); await B.send(id, "✅ Acesso aprovado. Toque abaixo ou mande /start.", [[{text:"🌻 Abrir o menu", callback_data:"m"}]]); await B.edit(chat, mid, `✅ <b>${h(t.name || id)}</b> aprovada.`); return B.answer(q.id, "Aprovada"); }
    const pendente = t.status === "pendente"; delete users[id]; await B.saveUsers(users);
    await B.send(id, pendente ? "Seu pedido não foi aprovado." : "Seu acesso foi removido.");
    if (d[0] === "d") await B.edit(chat, mid, peopleTxt(users), peopleKb(users)); else await B.edit(chat, mid, `Pedido de <b>${h(t.name || id)}</b> recusado.`);
    return B.answer(q.id, "Feito");
  }
  return B.answer(q.id);
}

export default async req => {
  if (req.method !== "POST") return new Response("Clície bot", {status:200});
  const sec = process.env.WEBHOOK_SECRET;
  if (!sec || req.headers.get("x-telegram-bot-api-secret-token") !== sec) return new Response("não autorizado", {status:401}); /* sem WEBHOOK_SECRET, recusa tudo */
  if (!process.env.BOT_TOKEN) return new Response("BOT_TOKEN não configurado", {status:500});
  let up; try{ up = await req.json(); }catch(e){ return new Response("json", {status:400}); }
  try{ if (up.message) await onMessage(up.message); else if (up.callback_query) await onCallback(up.callback_query); }
  catch(e){ console.error("webhook", e.message); }
  return ok();
};
