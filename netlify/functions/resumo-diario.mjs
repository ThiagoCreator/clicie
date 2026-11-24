/* Envia o resumo às 8h de Brasília (11h UTC) a quem deixou "Resumo das 8h" ligado em Alertas. */
import * as B from "./lib/bot.mjs";

export default async () => {
  const users = await B.getUsers(), rs = B.recipients(users, "resumo");
  if (!process.env.BOT_TOKEN || !rs.length) return new Response("sem destino", {status:200});
  const r = await B.resumo().catch(() => "");
  for (const id of rs) if (r) await B.send(id, r, [[{text:"Menu", callback_data:"m"}]]);
  return new Response("enviado", {status:200});
};
export const config = {schedule:"0 11 * * *"};
