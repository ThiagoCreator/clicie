/* Envia o resumo e os mercados todo dia, 8h de Brasília (agendado em netlify.toml), para os chats autorizados. */
const L = require("./_lib");
exports.handler = async () => {
  const token = process.env.BOT_TOKEN, chats = L.allowed(); if (!token || !chats.length) return {statusCode:200, body:"sem destino"};
  const [r, m] = await Promise.all([L.resumo().catch(() => ""), L.mercados().catch(() => "")]);
  for (const c of chats){ if (r) await L.send(token, c, r).catch(() => {}); if (m) await L.send(token, c, m).catch(() => {}); }
  return {statusCode:200, body:"enviado a " + chats.length};
};
