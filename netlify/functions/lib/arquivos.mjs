/* Texto dos relatórios de arquivo e a conferência do Sol numa foto. */
import {h, fmtN, sunPos, dir8} from "./bot.mjs";

const TIPO = {jpeg:"foto JPEG", png:"imagem PNG", webp:"imagem WebP", gif:"imagem GIF", pdf:"PDF", zip:"documento (Word, Excel, PowerPoint ou OpenDocument)"};
export const tipoDe = k => TIPO[k] || "arquivo";
export const tam = n => n > 1048576 ? fmtN(n / 1048576, 1) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

/* "2026:03:14 15:42:07" ou "2026-03-14T15:42:07" -> {y,mo,d,hh,mm} */
export function lerData(s){
  const m = String(s || "").match(/(\d{4})[:\-](\d{2})[:\-](\d{2})[ T](\d{2}):(\d{2})/); if (!m) return null;
  const [y, mo, d, hh, mm] = m.slice(1).map(Number); return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? {y, mo, d, hh, mm} : null;
}
export function lerGps(s){
  const m = String(s || "").match(/(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/); if (!m) return null;
  const lat = +m[1], lon = +m[2]; return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon) ? {lat, lon} : null;
}

/* resumo do que foi achado, em linguagem simples */
export function relatorio({name, size, kind, found, hash}){
  const gps = lerGps(found.find(f => f.k === "GPS")?.v), dt = lerData((found.find(f => f.k === "Data da foto") || found.find(f => f.k === "Data de edição"))?.v);
  const sens = found.filter(f => f.sens);
  let t = `📄 <b>${h(name)}</b>\n${tipoDe(kind)} · ${tam(size)}\n🔐 SHA-256: <code>${h(hash)}</code>\n\n`;
  if (!found.length) t += "Não achei metadados nos campos que eu leio. O arquivo parece limpo, mas isso não prova que não há nada escondido.";
  else {
    t += "🗂 <b>O que o arquivo guarda</b>\n" + found.slice(0, 24).map(f => `▫️ ${h(f.k)}: ${h(String(f.v).slice(0, 110))}`).join("\n");
    if (found.length > 24) t += `\n… e mais ${found.length - 24}.`;
    const av = [];
    if (gps) av.push("mostra <b>onde foi feito</b> (GPS)");
    if (sens.some(f => /Autor|Dono|Última|série|Criado por|Empresa|Gerente|Author|Creator/.test(f.k))) av.push("traz <b>nomes de pessoas ou da empresa</b>");
    if (found.some(f => /Programa|Producer|Application/.test(f.k))) av.push("mostra <b>o programa usado</b>");
    t += av.length ? "\n\n⚠️ <b>Atenção:</b> este arquivo " + av.join(", ") + "." : "";
  }
  return {text:t, gps, dt, limpavel:["jpeg", "png", "webp", "gif", "pdf", "zip"].includes(kind)};
}

/* onde o Sol estava na hora e no lugar que a foto diz */
export function solNaFoto(gps, dt){
  const off = gps.lat > -34 && gps.lat < 6 && gps.lon > -74 && gps.lon < -34 ? -3 : Math.max(-12, Math.min(14, Math.round(gps.lon / 15)));
  const at = Date.UTC(dt.y, dt.mo - 1, dt.d, dt.hh, dt.mm) - off * 3600e3, p = sunPos(at, gps.lat, gps.lon);
  const ini = Date.UTC(dt.y, dt.mo - 1, dt.d) - off * 3600e3; let rise = null, set = null, up = sunPos(ini, gps.lat, gps.lon).alt > -0.833;
  for (let m = 2; m <= 1440 && !(rise && set); m += 2){ const u = sunPos(ini + m * 6e4, gps.lat, gps.lon).alt > -0.833; if (u !== up){ if (u) rise ??= ini + m * 6e4; else set ??= ini + m * 6e4; up = u; } }
  const hhmm = ms => { const d = new Date(ms + off * 3600e3); return String(d.getUTCHours()).padStart(2, "0") + ":" + String(d.getUTCMinutes()).padStart(2, "0"); };
  const fuso = `UTC${off >= 0 ? "+" : "-"}${Math.abs(off)}`;
  let t = `☀️ <b>Conferir o sol</b>\n📍 Lugar: ${fmtN(gps.lat, 4)}, ${fmtN(gps.lon, 4)}\nMomento: ${String(dt.d).padStart(2, "0")}/${String(dt.mo).padStart(2, "0")}/${dt.y} às ${String(dt.hh).padStart(2, "0")}:${String(dt.mm).padStart(2, "0")} (${fuso})\n\n`;
  if (p.alt <= -0.833) t += "O Sol estava <b>abaixo do horizonte</b>: era noite nesse lugar e nessa hora. Se a foto mostra luz do dia ao ar livre, ela não foi tirada nesse momento.\n";
  else {
    const sh = p.alt < 3 ? "muito longa" : "cerca de " + fmtN(1 / Math.tan(p.alt * Math.PI / 180), 1) + " m para cada 1 m de altura";
    t += `Altura do Sol: <b>${fmtN(p.alt)}°</b>, vindo do ${dir8(p.az)} (azimute ${fmtN(p.az)}°).\nAs sombras apontam para o ${dir8((p.az + 180) % 360)}; o tamanho delas é ${sh}.\n`;
  }
  t += `\nNesse dia: nasce ${rise ? hhmm(rise) : "—"}, põe ${set ? hhmm(set) : "—"} (${fuso}).\n`;
  t += `\n<i>A foto não registra o fuso horário, então estimei ${fuso} pelo lugar. Se a data do aparelho estava errada, ou a foto foi editada, o resultado não vale. Use como pista, não como prova.</i>`;
  return t;
}
