/* Webhook do bot da Clície: o Telegram chama esta função a cada mensagem ou toque em botão.
   Só responde a quem está autorizado (dono, ALLOWED_CHATS ou aprovado pelo dono). */
import * as B from "./lib/bot.mjs";
const {h} = B;

const ok = () => new Response("ok", {status:200});
const clean = s => String(s || "").replace(/[^\p{L}\p{N} '".\-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 60);

const prefsKb = p => [...Object.entries(B.PREFS).map(([k, t]) => [{text:`${p[k] ? "●" : "○"}  ${t}`, callback_data:"p:" + k}]), [{text:"Fechar", callback_data:"x"}]];
const PREFS_TXT = "<b>O que você quer receber?</b>\nToque para ligar (●) ou desligar (○).";
const kwKb = u => [...u.kw.map((k, i) => [{text:`Remover: ${k}`, callback_data:"k:" + i}]), [{text:"Fechar", callback_data:"x"}]];
const kwTxt = u => u.kw.length ? "<b>Suas palavras de alerta</b>\nVocê recebe aviso quando sair notícia nova com algum destes termos:\n" + u.kw.map(k => "• " + h(k)).join("\n") + "\n\nPara adicionar: /palavra <i>termo</i>" : "Você ainda não tem palavras de alerta.\nPara adicionar: /palavra <i>Ormuz</i>";
const peopleKb = users => Object.entries(users).filter(([id, u]) => id !== B.OWNER() && u.status !== "env").map(([id, u]) => [{text:`${u.status === "pendente" ? "Recusar" : "Remover"}: ${u.name || id}`, callback_data:"d:" + id}]);
const peopleTxt = users => {
  const l = Object.entries(users).filter(([id]) => id !== B.OWNER());
  return l.length ? "<b>Pessoas</b>\n" + l.map(([id, u]) => `• ${h(u.name || "sem nome")}${u.user ? " @" + h(u.user) : ""} · <code>${h(id)}</code> · ${u.status === "pendente" ? "aguardando" : "autorizada"}`).join("\n") : "Ninguém além de você.\nQuem mandar /start ao bot aparece aqui para você aprovar.";
};

async function command(chat, cmd, arg, users, from){
  const owner = chat === B.OWNER(), u = B.ensureUser(users, chat, from), say = (t, kb) => B.send(chat, t, kb);
  switch (cmd){
    case "/start": case "/ajuda": case "/help":
      if (owner) B.setCommands();
      return say((cmd === "/start" ? "Clície ativa. " : "") + B.HELP + (owner ? "\n\n<b>Dono</b>: /pessoas" : ""));
    case "/resumo": case "/sintese": return say(await B.resumo());
    case "/mercados": case "/dolar": return say(await B.mercados());
    case "/manchetes": return say(arg ? await B.manchetes(clean(arg)) : "Use assim: /manchetes Irã");
    case "/terremotos": return say(await B.terremotos());
    case "/cve": return say(await B.cve(arg));
    case "/ransomware": return say(await B.ransomware());
    case "/clima": return say(await B.clima(arg));
    case "/sol": return say(await B.sol(arg));
    case "/alertas": case "/opcoes": case "/menu": return say(PREFS_TXT, prefsKb(u.prefs));
    case "/palavras": return say(kwTxt(u), kwKb(u));
    case "/palavra": {
      const k = clean(arg); if (k.length < 2) return say("Use assim: /palavra Ormuz");
      if (u.kw.some(x => x.toLowerCase() === k.toLowerCase())) return say(`"${h(k)}" já está na lista.`);
      if (u.kw.length >= 8) return say("O limite é de 8 palavras. Remova alguma em /palavras.");
      u.kw.push(k); await B.saveUsers(users); return say(`Pronto. Vou avisar quando sair notícia nova com "${h(k)}". Para ver a lista: /palavras`);
    }
    case "/pessoas": if (!owner) return say("Só o dono pode ver e aprovar pessoas."); return say(peopleTxt(users), peopleKb(users));
    case "/parar": if (owner) return say("Você é o dono: para desligar alertas use /alertas."); delete users[chat]; await B.saveUsers(users); return say("Você não recebe mais nada. Para voltar: /start.");
    default: return say(B.HELP);
  }
}

async function onMessage(m){
  if (!m.chat || m.chat.type !== "private") return;
  const chat = String(m.chat.id), text = String(m.text || "").trim(); if (!text.startsWith("/")) return;
  const cmd = text.split(/[\s@]/)[0].toLowerCase(), arg = text.replace(/^\S+\s*/, "").trim().slice(0, 200);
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
    return B.send(B.OWNER(), `<b>${h(nome)}</b>${m.from?.username ? " (@" + h(m.from.username) + ")" : ""} pediu acesso ao bot.\nID <code>${h(chat)}</code>`, [[{text:"Aprovar", callback_data:"a:" + chat}, {text:"Recusar", callback_data:"r:" + chat}]]);
  }
  if (!users[chat]){ B.ensureUser(users, chat, m.from); await B.saveUsers(users); } /* primeira vez de quem vem da configuração */
  try{ await command(chat, cmd, arg, users, m.from); }
  catch(e){ console.error("cmd", cmd, e.message); await say("Não consegui buscar agora. Tente de novo em instantes."); }
}

async function onCallback(q){
  const chat = String(q.message?.chat?.id || ""), mid = q.message?.message_id, d = String(q.data || "");
  const users = await B.getUsers(), owner = chat === B.OWNER();
  if (!B.isAuthorized(chat, users)) return B.answer(q.id, "Sem acesso.");
  const had = !!users[chat], u = B.ensureUser(users, chat, q.from); if (!had) await B.saveUsers(users);
  if (d === "x"){ await B.tg("deleteMessage", {chat_id:chat, message_id:mid}).catch(() => {}); return B.answer(q.id); }
  if (d.startsWith("p:")){ const k = d.slice(2); if (k in B.PREFS){ u.prefs[k] = !u.prefs[k]; await B.saveUsers(users); await B.edit(chat, mid, PREFS_TXT, prefsKb(u.prefs)); } return B.answer(q.id); }
  if (d.startsWith("k:")){ const i = +d.slice(2); if (u.kw[i] != null){ u.kw.splice(i, 1); await B.saveUsers(users); await B.edit(chat, mid, kwTxt(u), kwKb(u)); } return B.answer(q.id, "Removida"); }
  if (/^[ard]:/.test(d)){
    if (!owner) return B.answer(q.id, "Só o dono.");
    const id = d.slice(2), t = users[id]; if (!t || id === B.OWNER()) return B.answer(q.id, "Pedido não existe mais.");
    if (d[0] === "a"){ t.status = "ok"; t.prefs = {...t.prefs}; B.ensureUser(users, id); await B.saveUsers(users); await B.send(id, "Acesso aprovado.\n\n" + B.HELP); await B.edit(chat, mid, `<b>${h(t.name || id)}</b> aprovada.`); return B.answer(q.id, "Aprovada"); }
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
