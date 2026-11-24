/* Vigia: roda a cada 15 minutos e avisa só o que é NOVO nas palavras de cada pessoa.
   Guarda o que já avisou para não repetir. A primeira rodada só "aprende" o que já existe. */
import * as B from "./lib/bot.mjs";
const {h} = B, CAP = 400;

const keep = (arr, add) => [...add, ...(arr || [])].slice(0, CAP);

export default async () => {
  const users = await B.getUsers(), seen = await B.dbGet("seen", {}), sent = {};
  for (const id of B.recipients(users, "kw")){
    const u = users[id]; if (!u.kw?.length) continue;
    const key = "kw:" + id, first = !Array.isArray(seen[key]), old = new Set(seen[key] || []), novos = [];
    const lists = await Promise.all(u.kw.slice(0, 8).map(term => B.news(term, 3).then(l => ({term, l})).catch(() => ({term, l:[]}))));
    for (const {term, l} of lists){
      for (const x of l){ const k = x.link.slice(-60); if (!old.has(k)){ old.add(k); novos.push({term, x, k}); } }
    }
    seen[key] = keep(seen[key], novos.map(n => n.k));
    if (!first && novos.length){ sent["kw:" + id] = novos.length; await B.send(id, "🚨 <b>Clície · alerta por palavra</b>\n" + novos.slice(0, 8).map(n => `🔹 <b>${h(n.term)}</b>: <a href="${h(n.x.link)}">${h(n.x.title)}</a>${n.x.src ? " <i>(" + h(n.x.src) + ")</i>" : ""}`).join("\n"), [[{text:"🌻 Menu", callback_data:"m"}]]); }
  }
  await B.dbSet("seen", seen);
  console.log("vigia", JSON.stringify(sent));
  return new Response(JSON.stringify(sent), {status:200});
};
export const config = {schedule:"*/15 * * * *"};
