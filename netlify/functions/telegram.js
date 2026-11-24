/* Webhook do bot: o Telegram chama esta função a cada mensagem. Só responde a chats autorizados. */
const L = require("./_lib");
const HELP = "🌻 <b>Clície</b>\n\n/resumo · síntese do dia das suas frentes\n/mercados · dólar, euro, bolsa, petróleo, ouro\n/manchetes <i>termo</i> · últimas manchetes sobre um assunto\n/id · mostra o ID deste chat\n/ajuda · esta lista";
exports.handler = async event => {
  if (event.httpMethod !== "POST") return {statusCode:200, body:"Clície bot"};
  const sec = process.env.WEBHOOK_SECRET;
  if (!sec || (event.headers["x-telegram-bot-api-secret-token"] || "") !== sec) return {statusCode:401, body:"não autorizado"}; /* sem WEBHOOK_SECRET configurado, recusa tudo */
  const token = process.env.BOT_TOKEN; if (!token) return {statusCode:500, body:"BOT_TOKEN não configurado"};
  let up; try{ up = JSON.parse(event.body || "{}"); }catch(e){ return {statusCode:400, body:"json"}; }
  const m = up.message; if (!m || !m.chat) return {statusCode:200, body:"ok"};
  const chat = String(m.chat.id), text = (m.text || "").trim(), cmd = text.split(/[\s@]/)[0].toLowerCase(), arg = text.replace(/^\S+\s*/, "").trim();
  const say = t => L.send(token, chat, t).catch(() => {});
  if (cmd === "/id" || cmd === "/start"){ await say(`Seu ID neste chat: <code>${L.h(chat)}</code>\n${L.allowed().includes(chat) ? "Este chat está autorizado.\n\n" + HELP : "Para autorizar, o dono coloca esse número em ALLOWED_CHATS no Netlify."}`); return {statusCode:200, body:"ok"}; }
  if (!L.allowed().includes(chat)){ await say("Acesso restrito. Mande /id e passe o número ao dono da Clície."); return {statusCode:200, body:"ok"}; }
  try{
    if (cmd === "/resumo" || cmd === "/sintese") await say(await L.resumo());
    else if (cmd === "/mercados" || cmd === "/dolar") await say(await L.mercados());
    else if (cmd === "/manchetes"){
      if (!arg) await say("Use assim: /manchetes Irã");
      else { const l = (await L.news(arg, 48)).slice(0, 8); await say(l.length ? `📰 <b>${L.h(arg)}</b> · últimas 48 h\n` + l.map(x => `• <a href="${L.h(x.link)}">${L.h(x.title)}</a>${x.src ? " <i>(" + L.h(x.src) + ")</i>" : ""}`).join("\n") : "Nenhuma manchete encontrada."); }
    } else await say(HELP);
  }catch(e){ await say("Não consegui buscar agora. Tente de novo em instantes."); }
  return {statusCode:200, body:"ok"};
};
