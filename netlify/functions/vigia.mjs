/* Vigia: roda a cada 15 minutos e avisa só o que é NOVO (terremotos fortes, desastres graves, novas falhas
   exploradas e as palavras de cada pessoa). Guarda o que já avisou para não repetir. */
import * as B from "./lib/bot.mjs";
const {h} = B, CAP = 400;

const keep = (arr, add) => [...add, ...(arr || [])].slice(0, CAP);
async function push(users, pref, text){ for (const id of B.recipients(users, pref)) await B.send(id, text); }

export default async () => {
  const users = await B.getUsers(), seen = await B.dbGet("seen", {}), sent = {};
  const fresh = (key, items, idOf) => { /* primeira vez só "aprende" o que existe, sem mandar enxurrada */
    const first = !Array.isArray(seen[key]), old = new Set(seen[key] || []), novos = items.filter(x => !old.has(idOf(x)));
    seen[key] = keep(seen[key], novos.map(idOf)); return first ? [] : novos;
  };

  await Promise.allSettled([
    (async () => { const n = fresh("quake", await B.quakes(6), q => q.id).filter(q => Date.now() - q.t < 12 * 3600e3); if (n.length){ sent.quake = n.length; await push(users, "quake", "<b>Clície · terremoto forte</b>\n" + n.map(B.quakeLine).join("\n")); } })(),
    (async () => { const n = fresh("gdacs", await B.gdacs(), g => g.id); if (n.length){ sent.gdacs = n.length; await push(users, "gdacs", "<b>Clície · desastre grave</b>\n" + n.slice(0, 6).map(B.gdacsLine).join("\n")); } })(),
    (async () => { const n = fresh("kev", (await B.kev(true)).slice(0, 60), k => k.cveID); if (n.length){ sent.kev = n.length; await push(users, "kev", "<b>Clície · nova falha explorada (CISA KEV)</b>\n" + n.slice(0, 6).map(B.kevLine).join("\n")); } })(),
    (async () => { /* palavras de cada pessoa */
      for (const id of B.recipients(users, "kw")){
        const u = users[id]; if (!u.kw?.length) continue;
        const key = "kw:" + id, first = !Array.isArray(seen[key]), old = new Set(seen[key] || []), novos = [];
        const lists = await Promise.all(u.kw.slice(0, 8).map(term => B.news(term, 3).then(l => ({term, l})).catch(() => ({term, l:[]}))));
        for (const {term, l} of lists){
          for (const x of l){ const k = x.link.slice(-60); if (!old.has(k)){ old.add(k); novos.push({term, x, k}); } }
        }
        seen[key] = keep(seen[key], novos.map(n => n.k));
        if (!first && novos.length){ sent["kw:" + id] = novos.length; await B.send(id, "<b>Clície · alerta por palavra</b>\n" + novos.slice(0, 8).map(n => `• <b>${h(n.term)}</b>: <a href="${h(n.x.link)}">${h(n.x.title)}</a>${n.x.src ? " <i>(" + h(n.x.src) + ")</i>" : ""}`).join("\n")); }
      }
    })()
  ]);

  await B.dbSet("seen", seen);
  console.log("vigia", JSON.stringify(sent));
  return new Response(JSON.stringify(sent), {status:200});
};
export const config = {schedule:"*/15 * * * *"};
