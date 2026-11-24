/* Envia o resumo e os mercados todo dia às 8h de Brasília (11h UTC) a quem ligou essas opções em /alertas. */
import * as B from "./lib/bot.mjs";

export default async () => {
  const users = await B.getUsers(), rs = B.recipients(users, "resumo"), ms = new Set(B.recipients(users, "mercados"));
  if (!process.env.BOT_TOKEN || !(rs.length || ms.size)) return new Response("sem destino", {status:200});
  const [r, m] = await Promise.all([rs.length ? B.resumo().catch(() => "") : "", ms.size ? B.mercados().catch(() => "") : ""]);
  for (const id of rs) if (r) await B.send(id, r);
  for (const id of ms) if (m) await B.send(id, m);
  return new Response("enviado", {status:200});
};
export const config = {schedule:"0 11 * * *"};
