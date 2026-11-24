/* Clície · script da página sintese.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const {esc, $} = M, S = M.synth, B = M.brief;
const HOUR = 36e5, DAYMS = 864e5;
let pol = {midia:{items:[], by:[]}, camara:{votos:[], agenda:[], props:[], err:null}, err:{}, done:{midia:false, camara:false}}, brief = null, mkt = null, trends = [], wiki = null, db = {c:{}}, ai = M.DEMO ? M.demoAi() : B.cached(), loading = false, aiBusy = false, aiErr = "", lastPartial = [];
if (M.DEMO) $("#syn-demo").hidden = false;
const arrow = st => st.trend === "up" ? "▲" : st.trend === "down" ? "▼" : "▬";
const when = t => t ? "há " + M.ago(t) : "sem data";
const fmtPct = p => (p >= 0 ? "▲ " : "▼ ") + Math.abs(p).toFixed(2).replace(".", ",") + "%";
const hm = t => new Date(t).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
function spark(st, color){
  const W = 90, H = 28, bw = W / 7, mx = Math.max(1, ...st.days);
  return `<svg class="spk" viewBox="0 0 ${W} ${H}" role="img" aria-label="Matérias por dia nos últimos 7 dias: ${st.days.join(", ")}">${st.days.map((v, i) => { const h = Math.max(1.5, v / mx * (H - 3)); return `<rect x="${(i * bw + 2).toFixed(1)}" y="${(H - h).toFixed(1)}" width="${(bw - 4).toFixed(1)}" height="${h.toFixed(1)}" rx="1.5" fill="${color}" opacity="${i === 6 ? 1 : .55}"/>`; }).join("")}</svg>`;
}
const frontByName = n => brief && brief.fronts.find(f => f.inc.name === n || f.inc.short === n || M.norm(f.inc.name) === M.norm(n));

/* ---------- briefing (IA ou automático) ---------- */
function renderBrief(){
  const tx = $("#cv-txt"), side = $("#cv-side");
  const keyBox = (M.aiKey() || M.DEMO) ? "" : `<div class="setup"><b>Ative o texto escrito por IA</b><p class="note" style="margin:4px 0 8px">Cole a sua chave da API da Anthropic. Ela fica só neste navegador.</p><div class="row"><input id="ai-key" type="password" placeholder="sk-ant-…" autocomplete="off" class="grow" aria-label="Chave da API da Anthropic"><button class="btn small primary" type="button" id="ai-save">Salvar e escrever</button></div></div>`;
  if (ai){
    const d = new Date(ai.at);
    tx.innerHTML = `<span class="kick">${M.DEMO ? "Exemplo" : "Escrito por IA"} · ${d.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})} de ${d.toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit"})}${aiBusy ? " · atualizando…" : ""}</span><h2 class="mh">${esc(ai.manchete)}</h2><p class="open">${esc(ai.abertura)}</p>`;
    side.innerHTML = ai.topicos.map(t => { const f = frontByName(t.frente); return `<div class="top" style="--ic:${esc(f?.inc.color || "#7FB8F0")}"><span class="fr">${esc(t.frente)}</span><b>${esc(t.titulo)}</b><p>${esc(t.texto)}</p>${t.brasil ? `<p class="br">🇧🇷 ${esc(t.brasil)}</p>` : ""}</div>`; }).join("")
      + `<p class="meta">${M.DEMO ? "Texto de exemplo." : `Redigido por IA (${esc(ai.model)}) só a partir das manchetes, cotações e tendências desta página. Confira as fontes.`}${aiErr ? ` <span style="color:var(--bad)">Falha ao atualizar: ${esc(aiErr)}</span>` : ""}</p>${keyBox}`;
  } else if (brief && brief.lines.length){
    const TAG = {foco:"Foco", acelera:"Acelera", liga:"Liga", brasil:"Brasil", brasilf:"Brasil", mercado:"Mercado", calmaria:"Calmo"};
    tx.innerHTML = `<span class="kick">Resumo automático ${aiBusy ? "· a IA está escrevendo…" : "· sem IA"}</span><h2 class="mh">${esc(brief.lines[0].text)}</h2>`;
    side.innerHTML = `<ul class="glance">${brief.lines.slice(1).map(l => `<li><span class="tag">${TAG[l.k] || "Nota"}</span>${esc(l.text)}${l.sub && l.sub.text ? ` <a href="${esc(l.sub.url || "#")}" target="_blank" rel="noopener" style="color:var(--muted)">“${esc(l.sub.text)}”</a>` : ""}</li>`).join("")}</ul>${aiErr ? `<p class="meta" style="color:var(--bad)">Falha da IA: ${esc(aiErr)}</p>` : ""}${keyBox}`;
  } else { tx.innerHTML = `<p class="note">${loading ? "Buscando as manchetes…" : "Ainda não há matérias carregadas. Tente atualizar em instantes."}</p>`; side.innerHTML = keyBox; }
  const sv = $("#ai-save"); if (sv) sv.onclick = () => { const k = $("#ai-key").value.trim(); if (!k) return; M.store.set("aiKey", k); genAi(true); };
  const rs = $("#syn-read-s");
  if (ai){ rs.hidden = false; $("#syn-read").innerHTML = `<div class="card"><h3>Economia</h3><p>${esc(ai.economia)}</p></div><div class="card"><h3>Em alta</h3><p>${esc(ai.em_alta)}</p></div>${ai.observar.length ? `<div class="card"><h3>Observar</h3><ul>${ai.observar.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}${ai.incertezas.length ? `<div class="card"><h3>Incertezas</h3><ul>${ai.incertezas.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : ""}`; } else rs.hidden = true;
  coverPhoto();
}
let coverId = "";
function coverPhoto(){
  const f = brief && brief.active[0]; if (!f || coverId === f.inc.id) return; coverId = f.inc.id;
  B.photos(f).then(list => {
    const el = $("#cv-img"), p = list[0]; if (!p || coverId !== f.inc.id) return;
    el.innerHTML = `<img src="${esc(p.img)}" alt="" referrerpolicy="no-referrer"><a class="cr" href="${esc(p.url || "#")}" target="_blank" rel="noopener">Foto: ${esc(p.src || "")}</a>`;
    const i = el.querySelector("img"); i.onerror = () => { el.innerHTML = ""; };
  }).catch(() => {});
}

/* ---------- mercados ---------- */
function renderEco(){
  const box = $("#syn-eco");
  const qs = M.MKT.map(m => mkt && mkt[m.k]).filter(q => q && q.v != null);
  if (!qs.length){ box.innerHTML = `<p class="note">Cotações indisponíveis agora.</p>`; return; }
  const rel = {}; (brief ? brief.market : []).forEach(m => rel[m.k] = m);
  box.innerHTML = qs.map(q => {
    const pts = (q.hist || []).map(p => p.v).filter(v => v != null); let sp = "";
    if (pts.length > 2){ const mn = Math.min(...pts), mx = Math.max(...pts), Wd = 140, Ht = 22; sp = `<svg viewBox="0 0 ${Wd} ${Ht}" preserveAspectRatio="none" aria-hidden="true"><polyline fill="none" stroke="${(q.pct || 0) >= 0 ? "var(--ok)" : "var(--bad)"}" stroke-width="1.6" points="${pts.map((v, i) => `${(i / (pts.length - 1) * Wd).toFixed(1)},${(Ht - 2 - (v - mn) / ((mx - mn) || 1) * (Ht - 4)).toFixed(1)}`).join(" ")}"/></svg>`; }
    const r = rel[q.k];
    return `<div class="tile"><div class="n">${esc(q.n)}</div><div class="v">${esc(M.fmtMkt(q))}</div>${q.pct != null ? `<span class="p ${q.pct >= 0 ? "up" : "dn"}">${fmtPct(q.pct)}</span>` : q.delta ? `<span class="p">${q.delta > 0 ? "+" : ""}${q.delta.toFixed(2).replace(".", ",")} p.p.</span>` : ""}${sp}${r ? `<small title="Ligado às frentes">↔ ${esc(r.fronts.slice(0, 2).map(i => i.short || i.name).join(", "))}</small>` : ""}</div>`;
  }).join("");
}

/* ---------- frentes com fotos ---------- */
function renderFronts(){
  const box = $("#syn-fronts");
  const cards = (brief ? brief.active : []).map(f => {
    const st = f.stats, c = f.inc.color || "#7FB8F0", pls = B.places(f), aiT = ai && ai.topicos.find(t => frontByName(t.frente) === f);
    return `<article class="front" style="--ic:${esc(c)}"><div class="ph" data-img="${esc(f.inc.id)}">${pls[0] ? `<span class="loc">📍 ${esc(pls[0])}</span>` : ""}</div><div class="thumbs" data-th="${esc(f.inc.id)}"></div>
      <div class="bd"><h3>${esc(f.inc.short || f.inc.name)}</h3>
      <div class="nums"><div><span class="big">${st.n24}</span> <small class="note">em 24 h</small><br><span class="tr ${st.trend}">${arrow(st)} ${esc(S.trendText(st))}</span></div>${spark(st, c)}</div>
      ${aiT ? `<p class="ai">${esc(aiT.texto)}</p>` : ""}
      ${st.stories.length ? `<ol>${st.stories.slice(0, aiT ? 1 : 2).map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.head)}</a><small>${s.outlets > 1 ? `${s.outlets} veículos` : esc(s.outletList[0] || "1 veículo")} · ${esc(when(s.t))}</small></li>`).join("")}</ol>` : ""}</div></article>`;
  });
  const fails = lastPartial.filter(p => !p.arts).map(p => `<article class="front" style="--ic:#F26B6B"><div class="bd"><h3>${esc(p.inc.name)}</h3><p class="note" style="margin:0">Não consegui buscar as manchetes desta frente agora (as fontes limitam consultas por minuto). Tente atualizar em instantes.</p></div></article>`);
  const q = brief ? brief.quiet : [];
  const qHtml = q.length ? `<div class="quietbox"><h3>Sem matérias novas em 24 h</h3><div>${q.map(f => `<span class="chipn" style="border-left:3px solid ${esc(f.inc.color || "#7FB8F0")}">${esc(f.inc.short || f.inc.name)} <small>${f.stats.n} em 7 dias${f.stats.last ? " · última " + esc(when(f.stats.last)) : ""}</small></span>`).join("")}</div></div>` : "";
  box.innerHTML = (cards.concat(fails).join("") || (loading ? `<p class="note">Carregando…</p>` : "")) + qHtml;
  (brief ? brief.active : []).forEach(f => B.photos(f).then(list => {
    const el = box.querySelector(`.ph[data-img="${CSS.escape(f.inc.id)}"]`), th = box.querySelector(`.thumbs[data-th="${CSS.escape(f.inc.id)}"]`); if (!el || !list.length) return;
    const p = list[0];
    el.insertAdjacentHTML("afterbegin", `<img src="${esc(p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer">`);
    el.insertAdjacentHTML("beforeend", `<a class="cr" href="${esc(p.url || "#")}" target="_blank" rel="noopener" title="${esc(p.label || "")}">${esc(p.src || "")}</a>`);
    const i = el.querySelector("img"); i.onerror = () => { i.remove(); el.querySelector(".cr")?.remove(); };
    th.innerHTML = list.slice(1, 4).map(x => `<a href="${esc(x.url || "#")}" target="_blank" rel="noopener" title="${esc(x.label || "")}"><img src="${esc(x.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-err="parent"></a>`).join("");
  }).catch(() => {}));
}
function renderHot(){
  const box = $("#syn-hot");
  if (!trends.length) box.innerHTML = `<p class="note">Google Trends indisponível agora.</p>`;
  else box.innerHTML = trends.slice(0, 12).map(t => { const m = brief ? B.matchTrend(t, brief.fronts) : [], n = t.news[0];
    return `<div class="hc">${t.pic ? `<img class="im" src="${esc(t.pic)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-err="self">` : `<div class="im"></div>`}<div><b>${esc(t.title)}</b><small>${esc(t.traffic || "")}</small>${n ? `<a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a>` : ""}${m.map(i => `<span class="ln" title="Aparece nas manchetes desta frente">${esc(i.short || i.name)}</span>`).join("")}</div></div>`; }).join("");
  $("#syn-wiki").innerHTML = wiki && wiki.arts.length ? `<small style="font:500 11px var(--f-mono);color:var(--muted);text-transform:uppercase;letter-spacing:.06em">Mais lidos na Wikipédia (pt) em ${esc(wiki.date || "")}</small><div style="margin-top:6px">${wiki.arts.slice(0, 10).map(a => `<a class="chipn" href="${esc(a.url)}" target="_blank" rel="noopener" title="${esc(a.desc)}">${esc(a.title)} <small>${a.views.toLocaleString("pt-BR")}</small></a>`).join("")}</div>` : "";
}
function renderLinks(){
  const sec = $("#syn-links");
  if (!brief || !brief.links.length && !brief.names.length){ sec.hidden = true; return; }
  sec.hidden = false;
  $("#syn-links-b").innerHTML = (brief.links.length ? `<div class="pairs">${brief.links.slice(0, 4).map(l => `<div class="pair"><b>${esc(l.a.short || l.a.name)} ↔ ${esc(l.b.short || l.b.name)}</b> · ${l.n} manchetes em comum<ul>${l.shared.slice(0, 2).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a></li>`).join("")}</ul></div>`).join("")}</div>` : "")
    + (brief.names.length ? `<div style="margin-top:12px">${brief.names.map(n => `<span class="chipn" title="${esc(n.fronts.join(" · "))}">${esc(n.name)} <small>${n.fronts.length} frentes</small></span>`).join("")}</div>` : "")
    + `<p class="note" style="margin-top:8px">Mais ligações na aba <a href="#cruzar:ligacoes">Cruzar dados</a>.</p>`;
}

/* ---------- fluxo ---------- */
function renderAll(partial, full){
  lastPartial = partial;
  brief = S.build(partial.filter(p => p.arts), {mkt, trends});
  renderBrief(); renderEco(); renderFronts(); renderHot(); renderLinks(); buildConn();
  if (full) maybeAi();
}
function maybeAi(){ if (!M.DEMO && M.aiKey() && brief && brief.active.length && (!ai || Date.now() - ai.at > 3 * 3600e3)) genAi(false); }
async function genAi(force){
  if (M.DEMO || aiBusy || !brief || !brief.active.length) return;
  if (!M.aiKey()){ renderBrief(); return; }
  aiBusy = true; aiErr = ""; renderBrief();
  try{ ai = await B.ai(brief, {mkt, trends, wiki, db, pol}); }
  catch(e){ aiErr = e.message; if (/chave/.test(e.message)) M.store.set("aiKey", ""); }
  aiBusy = false; renderBrief(); renderFronts();
}
async function run(force){
  if (loading) return; loading = true;
  const incs = M.synthFronts();
  $("#syn-st").textContent = "Carregando os assuntos…";
  let last = [];
  if (M.DEMO){ mkt = M.demoMarkets(); trends = M.demoTrends(); wiki = M.demoWiki(); last = M.demoLoad(incs); await M.countries().then(d => { db = d; }).catch(() => {}); }
  else {
    M.markets().then(m => { mkt = m; renderEco(); }).catch(() => {});
    M.trends.google("BR").then(t => { trends = t; renderHot(); }).catch(() => {});
    M.trends.wiki("pt").then(w => { wiki = w; renderHot(); }).catch(() => {});
    M.countries().then(d => { db = d; }).catch(() => {});
    loadPol();
    try{ last = await S.load(incs, (d, t, partial) => { last = partial; $("#syn-st").textContent = `Carregando os assuntos… ${d} de ${t}`; renderAll(partial, false); }, force); }catch(e){}
    await new Promise(r => setTimeout(r, 1500));
  }
  loading = false;
  renderAll(last, true);
  $("#syn-st").textContent = `${M.DEMO ? "Dados de exemplo · " : ""}Atualizado às ${new Date().toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})} · ${last.filter(p => p.arts).length} de ${incs.length} assuntos com dados`;
}
$("#syn-re").onclick = () => run(true);
$("#syn-ai").onclick = () => { if (M.DEMO){ $("#syn-st").textContent = "Na prévia o texto é de exemplo. No site publicado, a IA escreve com a sua chave."; return; } if (!M.aiKey()){ $("#ai-key")?.focus(); return; } genAi(true); };
$("#syn-copy").onclick = async () => {
  if (!brief) return;
  const txt = ai ? B.aiText(ai) : S.text(brief);
  try{ await navigator.clipboard.writeText(txt); $("#syn-st").textContent = "Copiado. É só colar no WhatsApp ou no Telegram."; }
  catch(e){ ($("#pane-b") || $("#syn-st").parentElement).insertAdjacentHTML("afterend", `<textarea readonly style="min-height:160px;width:100%;margin-top:10px">${esc(txt)}</textarea>`); }
};

/* ---------- Congresso e política (Câmara + falas na mídia) ---------- */
function renderPol(){
  const box = $("#syn-pol"), c = pol.camara, d = pol.done;
  const falas = pol.midia.items.filter(a => a.fala).slice(0, 6).concat(pol.midia.items.filter(a => !a.fala).slice(0, 2));
  const li = (a, sm) => `<li>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a>` : esc(a.title)}${sm ? `<small>${sm}</small>` : ""}</li>`;
  const st = (k, ok, empty) => !d[k] ? `<p class="note">Carregando…</p>` : (ok ? "" : `<p class="note">${pol.err[k] ? "Não carregou agora (" + esc(pol.err[k]) + ")." : empty}</p>`);
  const viaNote = d.camara && c.via === "notícias" && c.votos.length ? `<p class="note" style="margin-top:8px">A API oficial da Câmara não respondeu${c.err ? " (" + esc(c.err) + ")" : ""}; estas são manchetes sobre a Câmara.</p>` : "";
  box.innerHTML = `<div class="card"><h3>O que a Câmara decidiu</h3>${c.votos.length ? `<ul class="list">${c.votos.slice(0, 5).map(a => li({title:a.title.slice(0, 190), url:a.url}, `${a.aprov === 1 ? "✅ aprovada" : a.aprov === 0 ? "❌ rejeitada" : "votação"} · ${esc(M.fmtDT(a.t))}`)).join("")}</ul>` : st("camara", false, "Sem votações recentes.")}${viaNote}</div>
    <div class="card"><h3>O que vem aí na Câmara</h3>${c.agenda.length ? `<ul class="list">${c.agenda.slice(0, 5).map(a => li(a, `${esc(a.orgao || "")} · ${esc(M.fmtDT(a.t))}`)).join("")}</ul>` : st("camara", false, "Nada na agenda dos próximos 3 dias.")}${c.props.length ? `<h3 style="margin-top:12px">Projetos novos</h3><ul class="list">${c.props.slice(0, 3).map(a => li(a, esc(M.fmtDT(a.t)))).join("")}</ul>` : ""}</div>
    <div class="card"><h3>O que políticos disseram (48 h)</h3>${falas.length ? `<ul class="list">${falas.map(a => li({title:a.title, url:a.url}, `${esc(a.pol)} · ${esc(a.src)} · há ${esc(M.ago(a.t))}`)).join("")}</ul><p class="note">São manchetes: confira o que foi dito na matéria.</p>` : st("midia", false, "Nenhuma fala encontrada nas últimas 48 h.")}</div>
    ${d.camara && d.midia ? `<div style="grid-column:1/-1"><button class="btn small" type="button" id="pol-re">Tentar de novo</button></div>` : ""}`;
  const r = $("#pol-re"); if (r) r.onclick = loadPol;
}
function loadPol(){
  const tmo = (p, ms) => Promise.race([p, new Promise((_, rj) => setTimeout(() => rj(new Error("demorou demais")), ms))]);
  pol.done = {midia:false, camara:false}; pol.err = {}; renderPol();
  const fin = k => { pol.done[k] = true; renderPol(); buildConn(); };
  tmo(M.panorama.camara(), 35000).then(c => { pol.camara = c; pol.err.camara = c.err && !(c.votos.length || c.agenda.length) ? c.err : null; }).catch(e => { pol.err.camara = e.message; }).finally(() => fin("camara"));
  tmo(M.panorama.midia(), 35000).then(m => { pol.midia = m; }).catch(e => { pol.err.midia = e.message; }).finally(() => fin("midia"));
}
/* ---------- ligações entre fontes (alimenta a aba Cruzar) ---------- */
let conn = [];
function buildConn(){
  if (!brief) return;
  try{ const E = M.panorama.evidence({mkt, trends, brief, pol}); conn = M.panorama.connect(E); }catch(e){ conn = []; }
  if (M.cruzar) M.cruzar.render({brief, conn});
}
/* ---------- escolher assuntos ---------- */
function renderPick(){
  const hid = M.store.get("synHiddenTopics", []), ex = M.synthExtra();
  $("#syn-pick").innerHTML = `<p class="note" style="margin:0 0 6px">Assuntos gerais (toque para ligar ou desligar)</p>${M.TOPICS.map(t => `<button type="button" class="chip" data-t="${esc(t.id)}" aria-pressed="${!hid.includes(t.id)}">${t.emoji} ${esc(t.name)}</button>`).join(" ")}
    <p class="note" style="margin:12px 0 6px">Acompanhamentos específicos, criados em <a href="incidentes.html">Incidentes</a></p>${M.synthOptions().map(i => `<button type="button" class="chip" data-i="${esc(i.id)}" aria-pressed="${ex.includes(i.id)}">${esc(i.short || i.name)}</button>`).join(" ")}
    <div style="margin-top:12px"><button class="btn small primary" type="button" id="syn-pk-go">Aplicar e atualizar</button></div>`;
}
$("#syn-pick").addEventListener("click", e => {
  const t = e.target.closest("[data-t]"), i = e.target.closest("[data-i]");
  if (t){ const hid = M.store.get("synHiddenTopics", []), id = t.dataset.t, k = hid.indexOf(id); if (k < 0) hid.push(id); else hid.splice(k, 1); M.store.set("synHiddenTopics", hid); renderPick(); }
  else if (i){ const ex = M.synthExtra(), id = i.dataset.i, k = ex.indexOf(id); if (k < 0) ex.push(id); else ex.splice(k, 1); M.setSynthExtra(ex); renderPick(); }
  else if (e.target.id === "syn-pk-go") run(true);
});
renderPick();
if (M.DEMO){ pol.done = {midia:true, camara:true}; }
renderPol();
renderBrief();
run(false);
setInterval(() => { if (document.visibilityState === "visible" && !M.DEMO) run(false); }, 15*60e3);
})();
