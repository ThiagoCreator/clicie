/* Ferramentas de investigação dentro de cada caso: busca reversa, arquivo com hash, edições,
   entidades e CNPJ, alegações com checklist, linha do tempo e lugares, redes/Telegram, relatório em HTML.
   Tudo roda no navegador; o que não dá para fazer sem servidor vira link já preenchido. */
(function(){
"use strict";
const I = M.inv = {};
const enc = encodeURIComponent;
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nz = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const host = u => { try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const fmtD = t => t ? new Date(t).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", year:"2-digit", hour:"2-digit", minute:"2-digit"}) : "";
const fmtDay = t => new Date(t).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit", year:"numeric"});

/* ---------- 1. busca reversa de imagem ---------- */
I.imgLinks = u => [["Google Lens", `https://lens.google.com/uploadbyurl?url=${enc(u)}`], ["TinEye", `https://tineye.com/search?url=${enc(u)}`], ["Yandex", `https://yandex.com/images/search?rpt=imageview&url=${enc(u)}`],
  ["Bing", `https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${enc(u)}`], ["Ver a imagem original", u]];

/* ---------- 2. custódia: hash do texto lido e arquivo ---------- */
I.sha = async t => { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); };
I.seal = async c => { let n = 0; for (const x of c.evidence || []){ if (x.pull && !x.pull.err && x.pull.text && !x.pull.hash){ x.pull.hash = await I.sha(x.pull.text); x.pull.sealedAt = Date.now(); n++; } } return n; };
I.archiveAll = async function(c, onStep){
  const list = (c.evidence || []).filter(x => x.url && /^https?:/.test(x.url) && !x.archive); let ok = 0, i = 0;
  /* 1) dispara o pedido de arquivo ao Wayback (sem ler a resposta: o navegador não deixa) */
  for (const x of list){ i++; onStep && onStep(i, list.length, x, "pedindo");
    try{ await fetch("https://web.archive.org/save/" + x.url, {mode:"no-cors", cache:"no-store"}); }catch(e){}
    await sleep(2500); }
  /* 2) espera o Wayback processar e confere quais ficaram guardadas */
  if (list.length){ onStep && onStep(0, list.length, null, "esperando"); await sleep(Math.min(25000, 8000 + list.length * 1500)); }
  i = 0;
  for (const x of list){ i++; onStep && onStep(i, list.length, x, "conferindo");
    try{ const d = await M.get("https://archive.org/wayback/available?url=" + enc(x.url), {timeout:20000}); const sn = d && d.archived_snapshots && d.archived_snapshots.closest;
      if (sn && sn.url){ x.archive = sn.url.replace(/^http:/, "https:"); x.archivedAt = Date.now(); ok++; } }catch(e){}
    await sleep(800); }
  return {total:list.length, ok};
};

/* ---------- 3. matéria editada ---------- */
const sents = t => String(t || "").split(/\n+/).flatMap(p => p.split(/(?<=[.!?])\s+/)).map(s => s.trim()).filter(s => s.length > 25);
I.diff = (a, b) => { const A = new Set(sents(a).map(nz)), B = new Set(sents(b).map(nz)); return {removed:sents(a).filter(s => !B.has(nz(s))).slice(0, 12), added:sents(b).filter(s => !A.has(nz(s))).slice(0, 12)}; };
I.recheck = async function(c, onStep){
  const list = (c.evidence || []).filter(x => x.pull && !x.pull.err && x.pull.text && x.url); let changed = 0, i = 0;
  for (const x of list){
    i++; onStep && onStep(i, list.length, x);
    try{
      const n = await M.pull.one(x.url, {title:x.label}); n.hash = await I.sha(n.text); n.sealedAt = Date.now();
      if (!x.pull.hash) x.pull.hash = await I.sha(x.pull.text);
      if (n.hash !== x.pull.hash){ const d = I.diff(x.pull.text, n.text); if (d.added.length || d.removed.length){ (x.edits = x.edits || []).push({at:Date.now(), added:d.added, removed:d.removed, from:x.pull.hash, to:n.hash}); changed++; } x.pull = n; }
      x.checkedAt = Date.now();
    }catch(e){ x.checkErr = e.message; }
    await sleep(2500);
  }
  c.lastCheck = Date.now(); return {total:list.length, changed};
};

/* ---------- 4. entidades e empresas ---------- */
I.entityLinks = n => { const q = enc('"' + n + '"'); return [["Google", `https://www.google.com/search?q=${q}`], ["Notícias", `https://news.google.com/search?q=${q}`], ["Diários oficiais", `https://queridodiario.ok.org.br/pesquisa?term=${enc(n)}`],
  ["Processos (Jusbrasil)", `https://www.jusbrasil.com.br/busca?q=${enc(n)}`], ["Escavador", `https://www.escavador.com/busca?q=${enc(n)}`], ["Portal da Transparência", `https://portaldatransparencia.gov.br/busca?termo=${enc(n)}`],
  ["Empresas (CNPJ.biz)", `https://cnpj.biz/procura/${enc(n)}`], ["LinkedIn", `https://www.google.com/search?q=${enc('site:linkedin.com ' + '"' + n + '"')}`], ["Instagram", `https://www.google.com/search?q=${enc('site:instagram.com ' + '"' + n + '"')}`],
  ["X/Twitter", `https://x.com/search?q=${q}`], ["Wikipedia", `https://pt.wikipedia.org/w/index.php?search=${enc(n)}`]]; };
I.manualEntities = c => c.entities || [];
I.cnpjs = c => { const txt = [c.notes || "", ...(c.evidence || []).map(x => (x.pull && x.pull.text) || "" + " " + (x.note || ""))].join(" "); return [...new Set((txt.match(/\b\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}\b/g) || []).map(s => s.replace(/\D/g, "")).filter(d => d.length === 14))].slice(0, 8); };
I.cnpj = async n => { const k = "cnpj:" + n; const h = M.cache.get(k, 7 * 864e5); if (h) return h; const d = await M.get("https://brasilapi.com.br/api/cnpj/v1/" + n, {timeout:20000}); M.cache.set(k, d); return d; };
const mask = n => n.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5");

/* ---------- 6. linha do tempo e lugares ---------- */
const MES = {janeiro:1, fevereiro:2, marco:3, abril:4, maio:5, junho:6, julho:7, agosto:8, setembro:9, outubro:10, novembro:11, dezembro:12};
I.timeline = c => {
  const ev = []; const add = (t, kind, text, url) => { if (t && !isNaN(t)) ev.push({t, kind, text, url}); };
  add(c.created, "caso", "Caso aberto na Clície");
  const relSet = new Set(M.pull.relevant(c).docs.map(d => d.x.url)); const T = M.pull.topic(c);
  (c.evidence || []).forEach((x, i) => { const p = x.pull; if (p && !p.err && !relSet.has(x.url)) { (x.edits || []).forEach(e => add(e.at, "edição", `Matéria editada depois de lida (${host(x.url)}): +${e.added.length} / −${e.removed.length} frases`, x.url)); return; } if (p && !p.err){ const t = Date.parse(p.date); if (t) add(t, "publicação", `${p.site || host(p.url || x.url)}: ${p.title || x.label}`, p.url || x.url); }
    (x.edits || []).forEach(e => add(e.at, "edição", `Matéria editada depois de lida (${host(x.url)}): +${e.added.length} / −${e.removed.length} frases`, x.url));
    if (x.archivedAt) add(x.archivedAt, "arquivo", `Arquivada no Wayback (${host(x.url)})`, x.archive);
    if (p && p.text){ const seen = new Set(); const now = Date.now();
      sents(p.text).filter(s => (T.kw.length < 2 || T.hit(s) >= 1) && !/\*\*|Publicado em|Atualizado em|Leia (também|mais)/i.test(s)).forEach(s => { let m; const re1 = /\b(\d{1,2})\/(\d{1,2})\/(20\d\d)\b/g; while ((m = re1.exec(s))){ const t = Date.UTC(+m[3], +m[2] - 1, +m[1], 12); const k = t + s.slice(0, 20); if (!seen.has(k) && t <= now + 30 * 864e5){ seen.add(k); add(t, "data citada", s.slice(0, 200), p.url || x.url); } }
        const re2 = /\b(\d{1,2}) de ([a-zç]+)(?: de (20\d\d))?/gi; while ((m = re2.exec(nz(s)))){ const mo = MES[m[2]]; if (!mo) continue; const y = m[3] ? +m[3] : new Date(Date.parse(p.date) || now).getFullYear(); const t = Date.UTC(y, mo - 1, +m[1], 12); const k = t + s.slice(0, 20); if (!seen.has(k) && t <= now + 30 * 864e5 && t > now - 3650 * 864e5){ seen.add(k); add(t, "data citada", s.slice(0, 200), p.url || x.url); } } }); } });
  const m = new Map();
  ev.forEach(e => { const k = e.kind + "|" + Math.round(e.t / 864e5) + "|" + nz(e.text).slice(0, 50); const o = m.get(k); if (o) o.n++; else m.set(k, {...e, n:1}); });
  return [...m.values()].map(e => e.n > 1 ? {...e, text:e.text + ` (${e.n} fontes)`} : e).sort((a, b) => a.t - b.t);
};
const CAP = [["Rio Branco","AC",-9.97,-67.81],["Maceió","AL",-9.67,-35.74],["Macapá","AP",0.03,-51.07],["Manaus","AM",-3.12,-60.02],["Salvador","BA",-12.97,-38.5],["Fortaleza","CE",-3.73,-38.52],["Brasília","DF",-15.78,-47.93],["Vitória","ES",-20.32,-40.34],["Goiânia","GO",-16.68,-49.25],["São Luís","MA",-2.53,-44.3],["Cuiabá","MT",-15.6,-56.1],["Campo Grande","MS",-20.45,-54.62],["Belo Horizonte","MG",-19.92,-43.94],["Belém","PA",-1.46,-48.5],["João Pessoa","PB",-7.12,-34.86],["Curitiba","PR",-25.43,-49.27],["Recife","PE",-8.05,-34.88],["Teresina","PI",-5.09,-42.8],["Rio de Janeiro","RJ",-22.91,-43.17],["Natal","RN",-5.79,-35.21],["Porto Alegre","RS",-30.03,-51.23],["Porto Velho","RO",-8.76,-63.9],["Boa Vista","RR",2.82,-60.67],["Florianópolis","SC",-27.59,-48.55],["São Paulo","SP",-23.55,-46.63],["Aracaju","SE",-10.91,-37.07],["Palmas","TO",-10.18,-48.33],["Guarulhos","SP",-23.46,-46.53],["Campinas","SP",-22.9,-47.06],["Santos","SP",-23.96,-46.33],["Foz do Iguaçu","PR",-25.55,-54.59],["Tel Aviv","IL",32.09,34.78],["Jerusalém","IL",31.77,35.22],["Haifa","IL",32.79,34.99]];
I.places = async c => {
  const txt = nz([c.title, c.notes, ...M.pull.relevant(c).docs.map(d => d.sents.length ? d.sents.join(" ") : d.topical)].join(" "));
  const out = {};
  const count = (name, lat, lon, kind) => { const re = new RegExp("(^|[^a-z])" + nz(name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "([^a-z]|$)", "g"); const n = (txt.match(re) || []).length; if (n) out[name] = {name, n, lat, lon, kind}; };
  CAP.forEach(([n, uf, la, lo]) => count(n, la, lo, "cidade"));
  try{ const db = await M.countries(); Object.values(db.c).forEach(k => { if (k.n && k.n.length > 3 && k.lat != null) count(k.n, k.lat, k.lon, "país"); }); }catch(e){}
  return Object.values(out).sort((a, b) => b.n - a.n).slice(0, 10);
};

/* ---------- 8. redes e canais públicos ---------- */
I.socialLinks = q => { const e = enc(q); return [["X/Twitter", `https://x.com/search?q=${e}&f=live`], ["Instagram (via Google)", `https://www.google.com/search?q=${enc('site:instagram.com ' + q)}`], ["Facebook (via Google)", `https://www.google.com/search?q=${enc('site:facebook.com ' + q)}`],
  ["TikTok", `https://www.tiktok.com/search?q=${e}`], ["YouTube", `https://www.youtube.com/results?search_query=${e}&sp=CAI%253D`], ["Reddit", `https://www.reddit.com/search/?q=${e}&sort=new`], ["Telegram (TGStat)", `https://tgstat.com/pt/search?q=${e}`],
  ["Bluesky", `https://bsky.app/search?q=${e}`], ["Threads (via Google)", `https://www.google.com/search?q=${enc('site:threads.net ' + q)}`], ["Kwai (via Google)", `https://www.google.com/search?q=${enc('site:kwai.com ' + q)}`]]; };
I.tgChannel = async function(ch, terms){
  ch = String(ch || "").replace(/^https?:\/\/t\.me\/(s\/)?/, "").replace(/^@/, "").replace(/[/?#].*$/, ""); if (!/^[\w]{4,}$/.test(ch)) throw new Error("nome de canal inválido");
  const html = await M.get("https://t.me/s/" + ch, {type:"text", prefer:"proxy", timeout:25000});
  const doc = new DOMParser().parseFromString(html, "text/html"); const out = [];
  doc.querySelectorAll(".tgme_widget_message").forEach(m => { const tx = (m.querySelector(".tgme_widget_message_text") || {}).textContent || ""; const a = m.querySelector(".tgme_widget_message_date"); const t = a && a.querySelector("time"); const ph = m.querySelector(".tgme_widget_message_photo_wrap"); const im = ph && (ph.getAttribute("style") || "").match(/url\('([^']+)'\)/);
    out.push({text:tx.trim(), url:a ? a.href : "https://t.me/" + ch, t:t ? Date.parse(t.getAttribute("datetime")) : 0, img:im ? im[1] : "", ch}); });
  const T = (terms || []).map(nz).filter(Boolean);
  return out.filter(p => p.text && (!T.length || T.some(w => nz(p.text).includes(w)))).sort((a, b) => b.t - a.t);
};
I.bsky = async function(q){ const d = await M.get("https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?limit=25&sort=latest&q=" + enc(q), {timeout:20000});
  return (d.posts || []).map(p => ({text:(p.record && p.record.text) || "", url:`https://bsky.app/profile/${p.author.handle}/post/${String(p.uri).split("/").pop()}`, t:Date.parse(p.record && p.record.createdAt) || 0, who:"@" + p.author.handle})); };

/* ---------- interface do caso ---------- */
const VERD = [["aberta", "Em análise"], ["confirmada", "Confirmada"], ["parcial", "Parcialmente verdadeira"], ["sem_prova", "Sem prova"], ["falsa", "Falsa ou enganosa"]];
const SIFT = ["Parei e identifiquei a alegação exata", "Sei quem publicou e por quê", "Achei cobertura independente (2+ veículos)", "Rastreei até o documento, foto ou vídeo original", "Datas, lugares e números conferem entre as fontes"];
const menu = (n, links) => `<details class="en"><summary>${esc(n)}</summary><div class="enl">${links.map(([l, u]) => `<a href="${esc(M.safeUrl(u))}" target="_blank" rel="noopener">${esc(l)}</a>`).join("")}</div></details>`;

I.mount = async function(c, root, H){
  if (!root) return;
  const ev = c.evidence || []; const dg = M.pull.digest(c);
  const people = (dg ? dg.people.map(p => p.e) : []).concat(I.manualEntities(c)).filter((v, i, a) => a.indexOf(v) === i);
  const tl = I.timeline(c), cn = I.cnpjs(c);
  const q = (c.incident && c.incident.name) || (c.title || "").replace(/^Apurar:\s*/i, "");
  const edited = ev.filter(x => (x.edits || []).length);
  let h = `<div class="invbar row" style="gap:8px;flex-wrap:wrap;align-items:center">
    <button class="btn small" type="button" id="iv-arch" title="Pede ao Wayback para guardar todas as provas e registra o hash do texto lido">Arquivar tudo + hash</button>
    <button class="btn small" type="button" id="iv-edit" title="Lê de novo as matérias e mostra o que mudou desde a última leitura">Verificar edições</button>
    <button class="btn small" type="button" id="iv-html" title="Baixa uma página única com resumo, galeria, linha do tempo, alegações e provas">Exportar relatório (HTML)</button>
    <span class="note" id="iv-msg">${I._msg && I._msg.id === c.id ? esc(I._msg.t) : c.lastCheck ? "Última verificação de edições: " + esc(fmtD(c.lastCheck)) + "." : ""}</span></div>`;
  if (edited.length) h += `<div class="card" style="margin-top:8px;border-color:var(--warn)"><b>⚠ ${edited.length} matéria(s) mudaram depois de lidas</b>${edited.map(x => `<details style="margin-top:6px"><summary>${esc(host(x.url))}: ${esc((x.pull && x.pull.title) || x.label)} · ${(x.edits || []).length} edição(ões)</summary>${x.edits.map(e => `<p class="note">${esc(fmtD(e.at))}</p>${e.removed.length ? `<p style="margin:2px 0"><b>Saiu:</b></p><ul>${e.removed.map(s => `<li style="color:var(--bad)">${esc(s)}</li>`).join("")}</ul>` : ""}${e.added.length ? `<p style="margin:2px 0"><b>Entrou:</b></p><ul>${e.added.map(s => `<li style="color:var(--ok)">${esc(s)}</li>`).join("")}</ul>` : ""}`).join("")}</details>`).join("")}</div>`;
  /* linha do tempo */
  h += `<details class="isec" open><summary>Linha do tempo · ${tl.length} marcos</summary>${tl.length ? `<ul class="tl">${tl.map(e => `<li class="tk-${e.kind.replace(/\s/g,"")}"><span class="tlk">${esc(fmtDay(e.t))} · ${esc(e.kind)}</span> ${e.url ? `<a href="${esc(M.safeUrl(e.url))}" target="_blank" rel="noopener">${esc(e.text)}</a>` : esc(e.text)}</li>`).join("")}</ul><p class="note">Reúne datas de publicação, datas citadas dentro das matérias, edições e arquivos. Datas citadas no texto são pistas: confira cada uma na matéria.</p>` : `<p class="note">Leia as matérias para montar a linha do tempo.</p>`}</details>`;
  /* entidades */
  h += `<details class="isec" open><summary>Pessoas, órgãos e empresas · ${people.length}</summary>
    <p class="note">Toque em um nome para abrir as buscas já preenchidas (diários oficiais, processos, empresas, redes).</p><div class="chipsx">${people.map(p => menu(p, I.entityLinks(p))).join("") || `<span class="note">Nada ainda: leia as matérias ou adicione abaixo.</span>`}</div>
    <form class="row" id="iv-ent" style="gap:6px;margin-top:8px"><input id="iv-ent-in" class="grow" placeholder="Adicionar pessoa, empresa, telefone ou perfil" aria-label="Adicionar entidade"><button class="btn small" type="submit">Adicionar</button></form>
    ${(c.entities || []).length ? `<p class="note">Adicionados por você: ${c.entities.map((e, i) => `${esc(e)} <button type="button" class="btn small" data-ent-rm="${i}" style="padding:0 6px">×</button>`).join(" · ")}</p>` : ""}
    <div id="iv-cnpj">${cn.length ? `<p class="note">CNPJs citados nas matérias ou notas: ${cn.map(mask).join(", ")}. Consultando…</p>` : `<p class="note">Se um CNPJ aparecer em uma matéria ou nas suas notas, a Clície consulta a empresa e mostra sócios e situação.</p>`}</div>
    <form class="row" id="iv-cnpj-f" style="gap:6px;margin-top:6px"><input id="iv-cnpj-in" class="grow" placeholder="Consultar um CNPJ" inputmode="numeric" aria-label="CNPJ"><button class="btn small" type="submit">Consultar</button></form></details>`;
  /* alegações */
  const claims = c.claims || [];
  h += `<details class="isec" open><summary>Alegações a verificar · ${claims.length}</summary>
    <p class="note">Separe o que está sendo afirmado, ligue as provas a cada alegação e dê um veredito. O checklist segue o método SIFT (parar, investigar a fonte, achar cobertura melhor, rastrear ao original).</p>
    ${claims.map((cl, k) => { const doms = new Set((cl.ev || []).map(i => ev[i] && host(ev[i].url)).filter(Boolean));
      return `<div class="claim" data-k="${k}"><div class="row" style="gap:8px;align-items:center"><input class="grow cl-t" value="${esc(cl.text)}" aria-label="Alegação"><select class="cl-v" style="width:auto">${VERD.map(([v, l]) => `<option value="${v}"${cl.verdict === v ? " selected" : ""}>${l}</option>`).join("")}</select><button type="button" class="btn small danger" data-cl-rm="${k}">×</button></div>
      <div class="note" style="margin:6px 0 2px">Provas ligadas (${(cl.ev || []).length}) · veículos diferentes: ${doms.size}${doms.size < 2 && (cl.ev || []).length ? " (falta cobertura independente)" : ""}</div>
      <div class="chipsx">${ev.map((x, i) => `<label class="ck"><input type="checkbox" class="cl-e" value="${i}"${(cl.ev || []).includes(i) ? " checked" : ""}> P${String(i + 1).padStart(2, "0")} ${esc(host(x.url) || x.kind || "")}</label>`).join("") || `<span class="note">Sem provas ainda.</span>`}</div>
      <div class="sift">${SIFT.map((s, j) => `<label class="ck"><input type="checkbox" class="cl-s" value="${j}"${(cl.sift || [])[j] ? " checked" : ""}> ${esc(s)}</label>`).join("")}</div>
      <textarea class="cl-n" placeholder="Raciocínio, o que falta, quem consultar…" style="min-height:54px">${esc(cl.note || "")}</textarea></div>`; }).join("")}
    <form class="row" id="iv-cl-f" style="gap:6px"><input id="iv-cl-in" class="grow" placeholder="Nova alegação (ex.: “A PF prendeu 3 suspeitos em Goiás”)" aria-label="Nova alegação"><button class="btn small primary" type="submit">Adicionar alegação</button></form></details>`;
  /* lugares */
  h += `<details class="isec"><summary>Lugares citados</summary><div id="iv-places"><p class="note">Procurando lugares nos textos…</p></div></details>`;
  /* redes */
  const terms = (c.watch && c.watch.terms) || q;
  h += `<details class="isec"><summary>Redes e canais públicos</summary>
    <p class="note">Redes grandes bloqueiam leitura automática, então estes são atalhos já preenchidos para buscar o assunto. Canais públicos do Telegram a Clície lê aqui dentro.</p>
    <div class="row" style="gap:6px;margin:6px 0"><input id="iv-sq" class="grow" value="${esc(terms)}" aria-label="Termo de busca nas redes"></div>
    <div class="chipsx" id="iv-sl">${I.socialLinks(terms).map(([l, u]) => `<a class="btn small" href="${esc(M.safeUrl(u))}" target="_blank" rel="noopener">${esc(l)}</a>`).join("")}</div>
    <div class="row" style="gap:6px;margin-top:10px"><input id="iv-tg" class="grow" value="${esc(((c.watch && c.watch.tg) || []).join(", "))}" placeholder="Canais públicos do Telegram, separados por vírgula (ex.: g1, policiafederal)" aria-label="Canais do Telegram"><button class="btn small" type="button" id="iv-tg-go">Ler canais</button></div>
    <div id="iv-soc" style="margin-top:8px"></div></details>`;
  root.innerHTML = h;
  const $ = s => root.querySelector(s), msg = t => { I._msg = {id:c.id, t}; const m = $("#iv-msg"); if (m) m.textContent = t; };
  const save = () => { c.updated = Date.now(); H.persist(); };
  /* barra */
  $("#iv-arch").onclick = async e => { e.target.disabled = true; try{ const n = await I.seal(c); msg(`Hash registrado em ${n} texto(s). Pedindo arquivo ao Wayback…`);
      const r = await I.archiveAll(c, (d, t, x, fase) => msg(fase === "esperando" ? `Pedidos enviados (${t}). Esperando o Wayback processar…` : `${fase === "pedindo" ? "Pedindo arquivo" : "Conferindo"} ${d} de ${t}…`)); save(); msg(`${r.ok} de ${r.total} arquivada(s) no Wayback. As demais podem demorar: tente de novo em alguns minutos.`); H.redraw(); }catch(er){ msg("Não consegui: " + er.message); } e.target.disabled = false; };
  $("#iv-edit").onclick = async e => { e.target.disabled = true; try{ const r = await I.recheck(c, (d, t) => msg(`Relendo ${d} de ${t}…`)); save(); msg(r.total ? `${r.changed} matéria(s) mudaram.` : "Nenhuma matéria lida para comparar ainda."); H.redraw(); }catch(er){ msg("Não consegui: " + er.message); } e.target.disabled = false; };
  $("#iv-html").onclick = async () => { await I.seal(c); save(); const html = await I.exportHtml(c); const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([html], {type:"text/html"})); a.download = `${c.code}-relatorio.html`; document.body.appendChild(a); a.click(); a.remove(); msg("Relatório baixado."); };
  /* entidades */
  $("#iv-ent").onsubmit = e => { e.preventDefault(); const v = $("#iv-ent-in").value.trim(); if (!v) return; c.entities = (c.entities || []).concat([v]); save(); H.redraw(); };
  root.querySelectorAll("[data-ent-rm]").forEach(b => b.onclick = () => { c.entities.splice(+b.dataset.entRm, 1); save(); H.redraw(); });
  const showCnpj = async n => { const box = $("#iv-cnpj"); try{ const d = await I.cnpj(n);
      box.insertAdjacentHTML("beforeend", `<div class="card" style="margin-top:8px"><b>${esc(d.razao_social || "")}</b> <span class="note">${esc(mask(n))}</span><div class="note">${esc(d.nome_fantasia || "")} · ${esc(d.descricao_situacao_cadastral || "")}${d.data_inicio_atividade ? " · aberta em " + esc(d.data_inicio_atividade) : ""} · ${esc(d.municipio || "")}/${esc(d.uf || "")}</div><div class="note">${esc(d.cnae_fiscal_descricao || "")}${d.capital_social ? " · capital R$ " + esc(Number(d.capital_social).toLocaleString("pt-BR")) : ""}</div>
      ${(d.qsa || []).length ? `<ul class="facts" style="margin:6px 0 0;padding-left:18px">${d.qsa.map(s => `<li>${menu(s.nome_socio, I.entityLinks(s.nome_socio))} <span class="note">${esc(s.qualificacao_socio || "")}</span></li>`).join("")}</ul>` : ""}</div>`); }catch(er){ box.insertAdjacentHTML("beforeend", `<p class="note">CNPJ ${esc(mask(n))}: ${esc(er.message)}.</p>`); } };
  if (cn.length){ $("#iv-cnpj").innerHTML = ""; cn.slice(0, 5).forEach(showCnpj); }
  $("#iv-cnpj-f").onsubmit = e => { e.preventDefault(); const d = $("#iv-cnpj-in").value.replace(/\D/g, ""); if (d.length !== 14){ $("#iv-cnpj").insertAdjacentHTML("beforeend", `<p class="note">Um CNPJ tem 14 números.</p>`); return; } showCnpj(d); };
  /* alegações */
  $("#iv-cl-f").onsubmit = e => { e.preventDefault(); const v = $("#iv-cl-in").value.trim(); if (!v) return; c.claims = (c.claims || []).concat([{text:v, verdict:"aberta", ev:[], sift:[], note:"", at:Date.now()}]); save(); H.redraw(); };
  root.querySelectorAll(".claim").forEach(box => { const cl = claims[+box.dataset.k]; let deb;
    const upd = () => { cl.text = box.querySelector(".cl-t").value; cl.verdict = box.querySelector(".cl-v").value; cl.note = box.querySelector(".cl-n").value; cl.ev = [...box.querySelectorAll(".cl-e:checked")].map(x => +x.value); cl.sift = [...box.querySelectorAll(".cl-s")].map(x => x.checked); clearTimeout(deb); deb = setTimeout(save, 400); };
    box.addEventListener("input", upd); box.addEventListener("change", e => { upd(); if (e.target.classList.contains("cl-e")) H.redraw(); }); });
  root.querySelectorAll("[data-cl-rm]").forEach(b => b.onclick = () => { c.claims.splice(+b.dataset.clRm, 1); save(); H.redraw(); });
  /* lugares */
  I.places(c).then(pl => { const box = $("#iv-places"); if (!box) return;
    if (!pl.length){ box.innerHTML = `<p class="note">Nenhum lugar conhecido apareceu nos textos lidos.</p>`; return; }
    const top = pl[0], d = 3;
    box.innerHTML = `<div class="chipsx">${pl.map(p => `<a class="tag" href="https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=8/${p.lat}/${p.lon}" target="_blank" rel="noopener">${esc(p.name)} · ${p.n}</a>`).join("")}</div>
      <iframe title="Mapa de ${esc(top.name)}" loading="lazy" style="width:100%;height:260px;border:1px solid var(--line);border-radius:6px;margin-top:8px" src="https://www.openstreetmap.org/export/embed.html?bbox=${top.lon - d},${top.lat - d / 1.5},${top.lon + d},${top.lat + d / 1.5}&layer=mapnik&marker=${top.lat},${top.lon}"></iframe>
      <p class="note"><a href="index.html#@${top.lat},${top.lon},6">Abrir ${esc(top.name)} no mapa do Monitor</a>. Lugares reconhecidos: capitais brasileiras, algumas cidades e países citados.</p>`; });
  /* redes */
  $("#iv-sq").addEventListener("input", () => { $("#iv-sl").innerHTML = I.socialLinks($("#iv-sq").value).map(([l, u]) => `<a class="btn small" href="${esc(M.safeUrl(u))}" target="_blank" rel="noopener">${esc(l)}</a>`).join(""); });
  const showPosts = (posts, label) => { const box = $("#iv-soc"); box.innerHTML = posts.length ? `<span class="label">${esc(label)} · ${posts.length}</span>${posts.slice(0, 20).map((p, i) => `<div class="ev" style="margin-top:6px"><span class="exh">${esc(p.ch || p.who || "post")}</span><div class="b">${esc(p.text.slice(0, 400))}<div class="note">${esc(fmtD(p.t))} · <a href="${esc(M.safeUrl(p.url))}" target="_blank" rel="noopener">abrir post</a></div></div><button type="button" class="btn small" data-pp="${i}">Guardar como prova</button></div>`).join("")}` : `<p class="note">Nada encontrado com esses termos.</p>`;
    box.querySelectorAll("[data-pp]").forEach(b => b.onclick = () => { const p = posts[+b.dataset.pp]; c.evidence = (c.evidence || []).concat([{kind:"link", label:p.text.slice(0, 90), url:p.url, note:`Post público (${label}) guardado em ${new Date().toLocaleDateString("pt-BR")}`, at:Date.now(), pull:{title:p.text.slice(0, 120), text:p.text, site:p.ch || p.who || "rede social", url:p.url, date:p.t ? new Date(p.t).toISOString() : "", images:p.img ? [p.img] : [], videos:[], len:p.text.length, at:Date.now()}}]); save(); H.redraw(); }); };
  $("#iv-tg-go").onclick = async () => { const chans = $("#iv-tg").value.split(/[,\s]+/).filter(Boolean); c.watch = Object.assign(c.watch || {}, {tg:chans, terms:$("#iv-sq").value}); save(); const box = $("#iv-soc"); box.innerHTML = `<p class="note">Lendo ${chans.length} canal(is)…</p>`; let all = [], errs = [];
    for (const ch of chans){ try{ all = all.concat(await I.tgChannel(ch, $("#iv-sq").value.split(/\s+/).filter(w => w.length > 3))); }catch(e){ errs.push(ch + ": " + e.message); } await sleep(600); }
    showPosts(all.sort((a, b) => b.t - a.t), "Telegram"); if (errs.length) box.insertAdjacentHTML("beforeend", `<p class="note">Não consegui ler: ${esc(errs.join("; "))}. Só canais públicos com pré-visualização web funcionam.</p>`); };
};

/* ---------- 7. relatório em uma página ---------- */
I.exportHtml = async function(c){
  const dg = M.pull.digest(c), gal = M.pull.gallery(c), tl = I.timeline(c), pl = await I.places(c), ev = c.evidence || [];
  const cn = I.cnpjs(c); const cnd = []; for (const n of cn.slice(0, 5)){ const h = M.cache.get("cnpj:" + n, 30 * 864e5); if (h) cnd.push(h); }
  const css = `body{font:16px/1.6 Georgia,serif;max-width:820px;margin:30px auto;padding:0 18px;color:#111}h1{font:700 26px Arial,sans-serif}h2{font:700 13px Arial,sans-serif;letter-spacing:.1em;text-transform:uppercase;border-bottom:1px solid #999;padding-bottom:3px;margin-top:28px}.n{color:#555;font:13px Arial,sans-serif}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:8px}.g img{width:100%;height:120px;object-fit:cover}code{font:11px monospace;word-break:break-all}.v{display:inline-block;border:1.5px solid #111;padding:1px 6px;font:700 11px Arial,sans-serif;text-transform:uppercase}li{margin:4px 0}details{margin:6px 0}`;
  const L = (s, u) => u ? `<a href="${esc(M.safeUrl(u))}">${esc(s)}</a>` : esc(s);
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(c.code)} · ${esc(c.title)}</title><style>${css}</style></head><body>
<p class="n">Clície · relatório gerado em ${esc(fmtD(Date.now()))} · ${esc(c.code)} · status: ${esc(c.status)}</p><h1>${esc(c.title)}</h1>
${c.notes ? `<h2>Notas</h2><p style="white-space:pre-wrap">${esc(c.notes)}</p>` : ""}
${c.aiBrief ? `<h2>Dossiê (escrito por IA com o texto das matérias lidas)</h2><div style="white-space:pre-wrap">${esc(c.aiBrief.text)}</div>` : ""}
${dg ? `<h2>Resumo das matérias (${dg.n} lidas)</h2><ul>${dg.happened.map(x => `<li>${esc(x.s)} <span class="n">(${L(x.site, x.url)})</span></li>`).join("")}</ul>${dg.nums.length ? `<p><b>Números citados:</b> ${dg.nums.map(n => esc(n.n)).join(" · ")}</p>` : ""}${dg.quotes.length ? `<h2>Declarações</h2><ul>${dg.quotes.map(q => `<li>${esc(q.q)} <span class="n">(${esc(q.site)})</span></li>`).join("")}</ul>` : ""}` : ""}
${(c.claims || []).length ? `<h2>Alegações e vereditos</h2>${c.claims.map(cl => `<p><span class="v">${esc((VERD.find(v => v[0] === cl.verdict) || VERD[0])[1])}</span> <b>${esc(cl.text)}</b><br><span class="n">Provas: ${(cl.ev || []).map(i => "P" + String(i + 1).padStart(2, "0")).join(", ") || "nenhuma"} · checklist ${(cl.sift || []).filter(Boolean).length}/5</span>${cl.note ? `<br>${esc(cl.note)}` : ""}</p>`).join("")}` : ""}
${tl.length ? `<h2>Linha do tempo</h2><ul>${tl.map(e => `<li><span class="n">${esc(fmtDay(e.t))} · ${esc(e.kind)}</span> ${L(e.text, e.url)}</li>`).join("")}</ul>` : ""}
${pl.length ? `<h2>Lugares citados</h2><p>${pl.map(p => `${esc(p.name)} (${p.n})`).join(" · ")}</p>` : ""}
${cnd.length ? `<h2>Empresas</h2>${cnd.map(d => `<p><b>${esc(d.razao_social)}</b> · ${esc(d.descricao_situacao_cadastral || "")} · ${esc(d.municipio || "")}/${esc(d.uf || "")}<br><span class="n">Sócios: ${(d.qsa || []).map(s => esc(s.nome_socio)).join(", ") || "não informado"}</span></p>`).join("")}` : ""}
${gal.length ? `<h2>Imagens das matérias</h2><div class="g">${gal.slice(0, 24).filter(g => g.u).map(g => `<a href="${esc(M.safeUrl(g.url))}"><img src="${esc(g.u)}" referrerpolicy="no-referrer" alt="${esc(g.site)}"></a>`).join("")}</div><p class="n">As imagens continuam nos sites de origem.</p>` : ""}
<h2>Reportagens lidas</h2>${ev.filter(x => x.pull && !x.pull.err && x.pull.text).map(x => `<details><summary>${esc(x.pull.site || host(x.url))}: ${esc(x.pull.title || x.label)}</summary><p class="n">${esc(x.pull.date || "")} · ${L("original", x.url)}</p><div style="white-space:pre-wrap">${esc(x.pull.text)}</div></details>`).join("") || "<p class='n'>Nenhuma.</p>"}
<h2>Provas e cadeia de custódia</h2><ol>${ev.map(x => `<li><b>${esc(x.label)}</b><br>${x.url ? L(x.url, x.url) : ""}<br><span class="n">Registrada em ${esc(fmtD(x.at))}${x.archive ? " · arquivo: " : ""}</span>${x.archive ? L(x.archive, x.archive) : ""}${x.pull && x.pull.hash ? `<br><span class="n">SHA-256 do texto lido (${esc(fmtD(x.pull.sealedAt))}):</span> <code>${esc(x.pull.hash)}</code>` : ""}${x.hash ? `<br><span class="n">SHA-256 do arquivo:</span> <code>${esc(x.hash)}</code>` : ""}${(x.edits || []).length ? `<br><span class="n">⚠ ${x.edits.length} edição(ões) detectada(s) depois da leitura</span>` : ""}</li>`).join("")}</ol>
<p class="n">Relatório gerado pela Clície a partir de fontes abertas. Resumos automáticos não têm revisão humana: confira nas fontes.</p></body></html>`;
};
})();
