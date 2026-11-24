/* Clície · script da página incidentes.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const {esc, $} = M;
let sel = location.hash.slice(1) || (M.allIncidents()[0] || {}).id || "";
const cov = {};

let themeF = M.store.get("incTheme", "all");
function renderThemes(){
  const all = M.allIncidents(), cnt = {};
  all.forEach(i => (i.themes || ["Outros"]).forEach(t => cnt[t] = (cnt[t] || 0) + 1));
  const ts = M.THEMES.filter(t => cnt[t]);
  if (themeF !== "all" && !cnt[themeF]) themeF = "all";
  $("#th-f").innerHTML = [["all", "Todas (" + all.length + ")"], ...ts.map(t => [t, `${t} (${cnt[t]})`])].map(([k, l]) => `<button type="button" class="chip" data-th="${esc(k)}" aria-pressed="${themeF === k}">${esc(l)}</button>`).join("");
}
$("#th-f").addEventListener("click", e => { const b = e.target.closest("[data-th]"); if (!b) return; themeF = b.dataset.th; M.store.set("incTheme", themeF); renderThemes(); renderCards(); });
function renderCards(){
  renderThemes();
  const list = M.allIncidents().filter(i => themeF === "all" || (i.themes || ["Outros"]).includes(themeF));
  $("#incs").innerHTML = list.map(i => {
    const c = cov[i.id] || M.incidentCached(i);
    const st = c && M.synth ? M.synth.stats(i, c) : null;
    return `<button type="button" class="inc" draggable="true" data-id="${esc(i.id)}" aria-current="${i.id===sel}" style="--ic:${esc(i.color||"#7FB8F0")}">
      <span class="k">${esc(i.kind || "Incidente")}</span><b>${esc(i.name)}</b>
      <span class="n">${st ? `<strong>${st.n24}</strong> em 24 h <span style="color:${st.trend === "up" ? "var(--bad)" : st.trend === "down" ? "var(--ok)" : "inherit"}">${st.trend === "up" ? "▲" : st.trend === "down" ? "▼" : "▬"}</span> · ${c.length} em 7 dias` : `<strong>${c ? c.length : "–"}</strong> matérias em 7 dias`}${i.wallets ? ` · ${M.wallets.all().filter(w => w.inc === i.id).length} carteiras` : ""}</span></button>`;
  }).join("") + `<button type="button" class="inc add" id="add-inc">+ Acompanhar novo incidente</button>` + (M.hiddenIncidents().length ? `<button type="button" class="inc add" id="show-hid">Mostrar ocultos (${M.hiddenIncidents().length})</button>` : "");
}
$("#incs").addEventListener("click", e => {
  if (e.target.closest("#show-hid")){ M.showIncidents(); renderCards(); renderDetail(); return; }
  if (e.target.closest("#add-inc")){ $("#smart").scrollIntoView({behavior:"smooth", block:"center"}); $("#sm-in").focus(); return; }
  const b = e.target.closest(".inc[data-id]"); if (!b) return;
  sel = b.dataset.id; history.replaceState(null, "", "#" + sel); renderCards(); renderDetail();
});

/* arrastar os quadros para reordenar */
let dragId = null;
$("#incs").addEventListener("dragstart", e => { const b = e.target.closest(".inc[data-id]"); if (!b) return; dragId = b.dataset.id; e.dataTransfer.effectAllowed = "move"; try{ e.dataTransfer.setData("text/plain", dragId); }catch(_){} b.classList.add("dragging"); });
$("#incs").addEventListener("dragend", () => { dragId = null; document.querySelectorAll(".inc.dragging,.inc.over").forEach(x => x.classList.remove("dragging","over")); });
$("#incs").addEventListener("dragover", e => { const b = e.target.closest(".inc[data-id]"); if (!b || !dragId) return; e.preventDefault(); document.querySelectorAll(".inc.over").forEach(x => x.classList.remove("over")); if (b.dataset.id !== dragId) b.classList.add("over"); });
$("#incs").addEventListener("drop", e => {
  const b = e.target.closest(".inc[data-id]"); if (!b || !dragId) return; e.preventDefault();
  const idx = M.allIncidents().findIndex(x => x.id === b.dataset.id);
  if (b.dataset.id !== dragId){ M.moveIncident(dragId, idx); renderCards(); }
  dragId = null;
});

function dayBins(arts){
  const days = []; const d0 = new Date(); d0.setHours(0,0,0,0);
  for (let i = 6; i >= 0; i--){ const d = new Date(d0); d.setDate(d.getDate() - i); days.push({d, n:0}); }
  arts.forEach(a => { const d = new Date(a.t); d.setHours(0,0,0,0); const b = days.find(x => x.d.getTime() === d.getTime()); if (b) b.n++; });
  return days;
}
function chart(days, color){
  const W = 420, H = 130, pad = 20, bw = (W - 10) / days.length, max = Math.max(1, ...days.map(d => d.n));
  return `<svg class="cov" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Matérias por dia">
    ${[.5,1].map(f => `<line x1="0" x2="${W}" y1="${(H-pad) - f*(H-pad-12)}" y2="${(H-pad) - f*(H-pad-12)}" stroke="var(--line)"/>`).join("")}
    ${days.map((d,i) => { const h = d.n / max * (H - pad - 12); return `<rect x="${5 + i*bw + 3}" y="${(H-pad-h).toFixed(1)}" width="${(bw-6).toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${color}" opacity="${i===days.length-1?1:.75}"><title>${d.n} matérias</title></rect>
      ${d.n ? `<text x="${5 + i*bw + bw/2}" y="${(H-pad-h-4).toFixed(1)}" text-anchor="middle" font-size="10" fill="var(--ink)" font-family="JetBrains Mono, monospace">${d.n}</text>` : ""}
      <text x="${5 + i*bw + bw/2}" y="${H-5}" text-anchor="middle" font-size="9.5" fill="var(--muted)" font-family="JetBrains Mono, monospace">${d.d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"})}</text>`; }).join("")}
  </svg>`;
}

let langFilter = "all";
async function renderDetail(){
  const i = M.allIncidents().find(x => x.id === sel) || M.allIncidents()[0]; if (!i){ $("#detail").innerHTML = ""; return; }
  const color = i.color || "#7FB8F0";
  const db = await M.countries();
  const kw = M.store.get("kw", []);
  const term = i.alertTerm || i.name;
  $("#detail").innerHTML = `<div class="detail">
    <div class="card">
      <div class="row" style="justify-content:space-between;gap:8px;align-items:flex-start;flex-wrap:nowrap"><h2 id="inc-title" style="margin:0;flex:1;min-width:0">${esc(i.name)}</h2><span class="row" style="gap:6px;flex-wrap:nowrap;flex:none"><button class="btn small" type="button" id="mv-l" title="Mover para antes" aria-label="Mover para antes">◀</button><button class="btn small" type="button" id="mv-r" title="Mover para depois" aria-label="Mover para depois">▶</button><button class="btn small" type="button" id="rn-inc">Renomear</button></span></div>
      <form class="row" id="rn-form" hidden style="gap:8px;margin:8px 0"><input id="rn-in" value="${esc(i.name)}" maxlength="80" aria-label="Novo nome" style="flex:1"><button class="btn small primary" type="submit">Salvar</button><button class="btn small" type="button" id="rn-x">Cancelar</button></form>
      <div style="height:10px"></div>
      <div class="row" style="gap:6px;margin-bottom:12px"><span class="pill st">${esc(i.status || "ativo")}</span><span class="pill" style="color:var(--muted)">${esc(i.kind || "Incidente")}</span>${(i.countries||[]).map(c => `<span class="tag">${esc(db.c[c]?.n || c)}</span>`).join("")}</div>
            ${i.facts ? `<span class="label">O que se sabe${i.written ? ` · ficha escrita em ${esc(new Date(i.written + "T12:00:00").toLocaleDateString("pt-BR"))}, não se atualiza sozinha` : ""}</span><ul class="facts" style="margin-top:8px">${i.facts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : `<div id="syn"><p class="note">Pesquisando notícias e montando a sinopse…</p></div>`}
      ${!i.facts ? `<div id="syn-src"></div>` : ""}
      ${i.sources ? `<div class="srcs"><span class="label" style="margin-top:12px">Fontes da ficha${i.written ? " (" + esc(new Date(i.written + "T12:00:00").toLocaleDateString("pt-BR")) + ")" : ""}</span>${i.sources.map(([n,u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}</div>` : ""}
      ${i.follow ? `<div class="sec"><span class="label">Acompanhar direto</span><div class="links" style="margin-top:6px">${i.follow.map(([n,u]) => `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}</div></div>` : ""}
      <div class="sec row" style="gap:8px">
        ${kw.includes(term) ? `<span class="note">Alerta ativo para “${esc(term)}” no Monitor.</span>` : `<button class="btn small primary" type="button" id="mk-alert">Criar alerta “${esc(term)}”</button>`}
        <button class="btn small" type="button" id="mk-case" title="Abre uma ficha em Casos com as principais matérias como prova">Abrir apuração</button>
        ${(i.countries||[]).length ? `<a class="btn small" href="index.html#@${db.c[i.countries[0]]?.lat ?? 20},${db.c[i.countries[0]]?.lon ?? 0},${i.countries.length > 1 ? 4 : 5};r=7d">Ver no mapa</a>` : ""}
        <button class="btn small danger" type="button" id="rm-inc">${M.INCIDENTS.some(x => x.id === i.id) ? "Ocultar este incidente" : "Parar de acompanhar"}</button>
      </div>
    </div>
    <div class="card">
      <h2>Cobertura · 7 dias</h2>
      <div id="cov-body"><p class="note">Buscando matérias…</p></div>
    </div>
  </div>
  <div class="card" id="deep"></div>
  <div class="card" id="how"></div>
  ${i.wallets ? walletSection(i) : ""}`;
  renderHow(i);
  $("#rn-inc").onclick = () => { $("#rn-form").hidden = false; $("#rn-in").focus(); $("#rn-in").select(); };
  $("#rn-x").onclick = () => { $("#rn-form").hidden = true; };
  $("#rn-form").onsubmit = e => { e.preventDefault(); const v = $("#rn-in").value.trim(); if (!v) return; M.renameIncident(i.id, v === (M.INCIDENTS.concat(M.myIncidents.all()).find(x => x.id === i.id) || {}).name ? "" : v); renderCards(); renderDetail(); };
  const mv = d => { const k = M.allIncidents().findIndex(x => x.id === i.id); M.moveIncident(i.id, k + d); renderCards(); };
  $("#mv-l").onclick = () => mv(-1); $("#mv-r").onclick = () => mv(1);
  const mc = $("#mk-case"); if (mc) mc.onclick = () => openCase(i);
  const ma = $("#mk-alert"); if (ma) ma.onclick = () => { const k = M.store.get("kw", []); if (!k.includes(term)) k.push(term); M.store.set("kw", k); renderDetail(); };
  const rm = $("#rm-inc"); if (rm) rm.onclick = () => { if (M.INCIDENTS.some(x => x.id === i.id)) M.hideIncident(i.id); else M.myIncidents.save(M.myIncidents.all().filter(x => x.id !== i.id)); sel = (M.allIncidents()[0] || {}).id || ""; renderCards(); renderDetail(); };
  if (i.wallets) bindWallets(i);
  $("#detail .detail").insertAdjacentHTML("afterbegin", `<div class="card" id="geo-card"><h2>Onde e quando</h2><p class="note">Buscando as matérias…</p></div>`);
  try{
    const arts = cov[i.id] = M.withDeep(i, await M.incidentCoverage(i));
    renderCards();
    renderGeo(i, arts, db);
    if (!i.facts) renderSynopsis(i, arts, db);
    const days = dayBins(arts);
    const langs = {}; arts.forEach(a => langs[a.lang || "?"] = (langs[a.lang || "?"]||0)+1);
    const doms = new Set(arts.map(a => a.domain)).size;
    const ccs = {}; arts.forEach(a => { const c = M.countryFromName(db, a.src); if (c) ccs[c] = (ccs[c]||0)+1; });
    const topCc = Object.entries(ccs).sort((a,b) => b[1]-a[1]).slice(0,6);
    const today = days[6].n, yest = days[5].n;
    const trend = today > yest ? "subindo" : today < yest ? "caindo" : "estável";
    const filt = arts.filter(a => langFilter === "all" || (langFilter === "pt" ? /portug/i.test(a.lang||"") : /english/i.test(a.lang||"")));
    $("#cov-body").innerHTML = (i.tuned ? `<div class="note" id="tune" style="margin:0 0 10px;padding:8px 10px;border:1px solid var(--line,#333);border-radius:8px">Busca afrouxada automaticamente: tirei ${i.tuned.removed.map(w => `“${esc(w)}”`).join(" e ")} porque quase nada aparecia. <button class="btn small" type="button" id="tune-undo">Voltar à busca original</button></div>` : "") + `<div class="statrow"><div><b>${arts.length}</b><span>Matérias</span></div><div><b>${doms}</b><span>Veículos</span></div><div><b>${today}</b><span>Hoje</span></div><div><b style="font-size:14px;padding-top:4px">${trend}</b><span>vs ontem (${yest})</span></div></div>
      ${chart(days, color)}
      ${topCc.length ? `<p class="note" style="margin:6px 0">Veículos de: ${topCc.map(([c,n]) => `${esc(db.c[c]?.n || c)} (${n})`).join(", ")}.</p>` : ""}
      <div class="chips" style="margin-top:8px">${[["all","Todas"],["pt","Português"],["en","Inglês"]].map(([k,l]) => `<button type="button" class="chip" data-lang="${k}" aria-pressed="${langFilter===k}">${l}</button>`).join("")}</div>
      <ul class="heads">${filt.slice(0, 40).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(a.domain||"")} · ${esc(M.fmtDT(a.t))} · ${M.ago(a.t) === "agora" ? "agora" : "há " + esc(M.ago(a.t))}${a.via ? " · " + esc(a.via) : ""}</small></li>`).join("") || `<li class="note">Nenhuma matéria nesse idioma.</li>`}</ul>
      <p class="note" style="margin-top:8px">Fontes: Google Notícias (Brasil e EUA) e GDELT. Atualiza a cada 10 minutos.</p>`;
    $("#cov-body").querySelectorAll("[data-lang]").forEach(b => b.onclick = () => { langFilter = b.dataset.lang; renderDetail(); });
    const tu = $("#tune-undo"); if (tu) tu.onclick = () => { updInc(i.id, {cfg:i.tuned.orig, tuned:null}); renderCards(); renderDetail(); };
    if (i.autotune){ updInc(i.id, {autotune:false}); i.autotune = false;
      if (arts.length < 6){ M.autoTune(i, M.incidentCached(i) || [], null).then(r => { if (r.tuned){ updInc(i.id, {cfg:i.cfg, tuned:r.tuned}); renderCards(); renderDetail(); } }).catch(() => {}); } }
    renderHow(i);
    renderDeep(i, arts);
    if (!i.facts && !M.deepGet(i.id)) runDeep(i, M.incidentCached(i) || arts);
  }catch(e){ renderHow(i, e.message); if (!i.facts && $("#syn")) $("#syn").innerHTML = `<p class="note">Sem cobertura carregada ainda, então não há sinopse. Tente de novo em instantes.</p>`; $("#cov-body").innerHTML = `<p class="empty">Não consegui buscar a cobertura agora (${esc(e.message)}). A fonte de notícias aceita poucas consultas por minuto; tente de novo em instantes.</p>`; }
}

/* ---------- aprofundar: busca por termos parecidos e lacunas ---------- */
let deepBusy = null;
function renderDeep(i, arts, prog){
  const box = $("#deep"); if (!box) return;
  const d = M.deepGet(i.id);
  const btn = `<button class="btn small ${d ? "" : "primary"}" type="button" id="dp-run" ${deepBusy ? "disabled" : ""}>${d ? "Aprofundar de novo" : "Aprofundar busca"}</button>`;
  let h = `<h2>Aprofundar · termos parecidos e lacunas</h2>`;
  if (deepBusy) h += `<p class="note">${prog ? `Busca ${prog[0]} de ${prog[1]}: ${esc(prog[2])}…` : "Buscando…"}</p>`;
  else if (!d) h += `<p class="note">Procura matérias com termos parecidos, nomes que se repetem e assuntos que as manchetes ainda não cobrem. Só olha manchetes, não lê as matérias inteiras.</p><div class="row" style="margin-top:8px">${btn}</div>`;
  else {
    const rel = d.related || [];
    h += `<p class="note">Feito em ${esc(M.fmtDT(d.at))}, a partir de ${d.n} matérias do incidente. Consultas: ${d.queries.map(q => `<code>${esc(q)}</code>`).join(" · ")}</p>`;
    if ((d.terms || []).length || (d.entities || []).length) h += `<span class="label" style="display:block;margin-top:10px">Termos e nomes parecidos nas manchetes</span><div class="chips" style="margin-top:6px">${(d.entities || []).concat(d.terms || []).map(t => `<span class="tag">${esc(t)}</span>`).join("")}</div>`;
    h += `<span class="label" style="display:block;margin-top:12px">Lacunas: o que as manchetes ainda não mostram</span>`;
    const gl = (d.struct || []).concat((d.gaps || []).map(g => "Não apareceu nada sobre " + g + "."));
    h += gl.length ? `<ul class="facts" style="margin-top:6px">${gl.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : `<p class="note">Nenhuma lacuna óbvia nas manchetes. Isso não garante que o caso está completo.</p>`;
    h += `<span class="label" style="display:block;margin-top:12px">Matérias a mais encontradas (${rel.length})</span>`;
    h += rel.length ? `<ul class="heads">${rel.slice(0, 20).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(a.domain || "")} · ${esc(M.fmtDT(a.t))} · achada em: ${esc(a.why)}</small></li>`).join("")}</ul>` : `<p class="note">Nada além do que já estava no incidente.</p>`;
    h += `<div class="row" style="gap:8px;margin-top:10px;align-items:center">${btn}${rel.length ? `<button class="btn small primary" type="button" id="dp-case">Levar essas matérias para a apuração</button>` : ""}<span class="note" id="dp-msg"></span></div>`;
  }
  box.innerHTML = h;
  const r = $("#dp-run"); if (r) r.onclick = () => runDeep(i, M.incidentCached(i) || arts || []);
  const c = $("#dp-case"); if (c) c.onclick = () => {
    const rel = (M.deepGet(i.id) || {}).related || [];
    let cs = i.caseId && M.cases.all().find(x => x.id === i.caseId);
    if (!cs){ cs = makeCase(i); if (!cs){ alert("Não consegui salvar a apuração (armazenamento cheio?)."); return; } updInc(i.id, {caseId:cs.id}); i.caseId = cs.id; }
    const all = M.cases.all(), t = all.find(x => x.id === cs.id), have = new Set((t.evidence || []).map(e => e.url));
    const nv = rel.filter(a => !have.has(a.url));
    nv.forEach(a => t.evidence.push({kind:"link", label:a.title, url:a.url, desc:a.desc || "", img:a.img || "", note:`Achada ao aprofundar a busca (${a.domain || "?"}): ${a.why}`, at:Date.now()}));
    t.updated = Date.now(); M.cases.save(all);
    $("#dp-msg").innerHTML = nv.length ? `${nv.length} matéria(s) adicionada(s). <a href="casos.html#${esc(t.id)}">Abrir apuração</a>` : "Todas já estavam na apuração.";
  };
}
async function runDeep(i, arts){
  if (deepBusy) return; deepBusy = i.id; renderDeep(i, arts);
  try{ await M.deepDive(i, arts, (n, t, w) => { if (sel === i.id) renderDeep(i, arts, [n, t, w]); }); }
  catch(e){ deepBusy = null; const b = $("#deep"); if (b) { renderDeep(i, arts); b.insertAdjacentHTML("beforeend", `<p class="note" style="color:var(--danger,#e66)">Não consegui aprofundar agora (${esc(e.message)}). A fonte aceita poucas consultas por minuto; tente de novo em instantes.</p>`); } return; }
  deepBusy = null; if (sel === i.id) renderDetail();
}

/* ---------- transparência: como a Clície busca e filtra cada incidente ---------- */
function renderHow(i, err){
  const box = $("#how"); if (!box) return;
  const c = M.searchCfg(i), rep = M.incidentReport(i, 7);
  const st = rep?.stat, src = (n, s) => !s ? `<span class="note">ainda não consultado</span>` : s.err ? `<span style="color:var(--red,#E86A6A)">falhou: ${esc(s.err)}</span>` : `<b>${s.n}</b> matérias encontradas`;
  const gnUrl = "https://news.google.com/search?q=" + encodeURIComponent(c.gq + " when:7d") + "&hl=pt-BR&gl=BR&ceid=BR:pt-419";
  const dropped = rep?.dropped || [];
  box.innerHTML = `<h2>Como a Clície busca este incidente ${c.custom ? `<span class="pill" style="font-size:11px">ajustado por você</span>` : ""}</h2>
    <p class="note">Aqui está tudo o que entra na conta: onde busco, o que pergunto a cada fonte e por que cada manchete ficou ou saiu. Se algo estiver faltando, ajuste abaixo.</p>
    <table class="how-t"><tbody>
      <tr><th>Google Notícias</th><td>${src("google", st?.google)}<br><code>${esc(c.gq)}</code> · <a href="${esc(gnUrl)}" target="_blank" rel="noopener">abrir essa busca</a></td></tr>
      <tr><th>GDELT</th><td>${src("gdelt", st?.gdelt)}<br><code>${esc(c.dq)}</code></td></tr>
      <tr><th>Filtro</th><td>A manchete precisa citar ${c.groups.map(g => `<b>${g.map(esc).join(" ou ")}</b>`).join(" e também ")}${c.mode === "attack" ? ", e falar de ataque, vazamento ou roubo" : ". Tudo sobre o alvo entra, de qualquer assunto"}.</td></tr>
      <tr><th>Resultado</th><td>${rep ? `<b>${rep.kept.length}</b> mantidas · <b>${dropped.length}</b> descartadas · consultado ${M.ago(rep.at) === "agora" ? "agora" : "há " + M.ago(rep.at)}` : err ? `falhou: ${esc(err)}` : "buscando…"}</td></tr>
    </tbody></table>
    ${dropped.length ? `<details style="margin-top:10px"><summary>Ver as ${dropped.length} manchetes descartadas e o motivo</summary><ul class="heads">${dropped.slice(0, 60).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(a.why)} · ${esc(a.domain || "")} · ${esc(a.via || "")}</small></li>`).join("")}</ul></details>` : ""}
    <details style="margin-top:10px" ${c.custom ? "open" : ""}><summary>Ajustar a busca</summary>
      <div class="field" style="margin-top:8px"><label class="label" for="h-mode">O que acompanhar</label>
        <select id="h-mode"><option value="all" ${c.mode === "all" ? "selected" : ""}>Tudo sobre o alvo</option><option value="attack" ${c.mode === "attack" ? "selected" : ""}>Só ataques, vazamentos e roubos</option></select></div>
      <div class="field"><label class="label" for="h-groups">Termos do alvo</label>
        <input id="h-groups" value="${esc(c.groups.map(g => g.join(", ")).join(" + "))}"><p class="note">Vírgula separa sinônimos (basta um). Use + para exigir outro grupo também. Ex.: <code>supermercado, carrefour + freezer, geladeira</code></p></div>
      <div class="field"><label class="label" for="h-gq">Busca no Google Notícias</label><input id="h-gq" value="${esc(c.gq)}"></div>
      <div class="field"><label class="label" for="h-dq">Busca no GDELT</label><input id="h-dq" value="${esc(c.dq)}"></div>
      <div class="row" style="gap:8px"><button class="btn small primary" type="button" id="h-save">Salvar e buscar de novo</button>${c.custom ? `<button class="btn small" type="button" id="h-reset">Restaurar padrão</button>` : ""}<button class="btn small" type="button" id="h-again">Só buscar de novo</button></div>
      <p class="note" id="h-msg"></p>
    </details>`;
  const refetch = async () => { $("#h-msg") && ($("#h-msg").textContent = "Buscando…"); try{ await M.incidentCoverage(i, 7, true); }catch(e){} renderDetail(); };
  $("#h-save").onclick = () => {
    const groups = $("#h-groups").value.split("+").map(g => g.split(",").map(x => x.trim()).filter(Boolean)).filter(g => g.length);
    const gq = $("#h-gq").value.trim(), dq = $("#h-dq").value.trim();
    if (!groups.length || !gq || !dq){ $("#h-msg").textContent = "Preencha os termos e as duas buscas."; return; }
    M.saveSearchCfg(i.id, {groups, mode:$("#h-mode").value, gq, dq}); refetch();
  };
  const r = $("#h-reset"); if (r) r.onclick = () => { M.saveSearchCfg(i.id, null); refetch(); };
  $("#h-again").onclick = refetch;
}

/* ---------- globo da frente: onde as matérias apontam e quando saíram ---------- */
let geoS = null, geoT = null;
function renderGeo(i, arts, db){
  const host = $("#geo-card"); if (!host) return;
  const now = Date.now(), color = i.color || "#7FB8F0", items = [];
  const hash = s => { let h = 2166136261; for (let k = 0; k < s.length; k++){ h ^= s.charCodeAt(k); h = Math.imul(h, 16777619); } return h >>> 0; };
  arts.forEach(a => {
    if (!Number.isFinite(a.t) || now - a.t > 7 * 864e5) return;
    const g = window.geoTitle ? window.geoTitle(a.title) : null; let ll, label, precise = false;
    if (g){ ll = g.ll; label = g.name; precise = true; } else { const c = db.c[(i.countries || [])[0]]; if (!c) return; ll = [c.lat, c.lon]; label = c.n; }
    const j = hash((a.url || "") + a.title), sp = precise ? .9 : 3;
    items.push({t:a.t, lat:ll[0] + ((j % 100) / 100 - .5) * sp, lon:ll[1] + (((j >> 7) % 100) / 100 - .5) * sp, color, r:precise ? 4.4 : 3.4, soft:!precise, tag:esc(label) + (precise ? "" : " (centro do país)"), title:a.title, meta:a.domain || "", href:a.url});
  });
  if (!items.length){ host.innerHTML = `<h2>Onde e quando</h2><p class="note">Sem matérias para mostrar no mapa.</p>`; return; }
  host.innerHTML = `<h2>Onde e quando <span class="note" style="font-weight:400;text-transform:none;letter-spacing:0">· cada ponto é uma matéria, no lugar citado no título</span></h2><div class="glwrap2"><canvas class="gcv" id="gcv" role="img" aria-label="Globo com as matérias desta frente"></canvas></div><div class="tlbar"><div id="gtl"></div><div class="tlopts"><span class="lab">Janela</span><select id="gwin" aria-label="Janela de tempo"><option value="0">Acumulado</option><option value="6">6 h</option><option value="24">24 h</option><option value="72">3 dias</option></select><button class="btn small" type="button" id="gnow">Agora</button></div></div>`;
  const t1 = Math.ceil(now / 36e5) * 36e5, t0 = t1 - 7 * 864e5;
  geoS = MGlobe.create($("#gcv"), {onPick:e => { if (e.href) window.open(e.href, "_blank", "noopener"); }});
  geoS.fill = id => { const cc = (i.countries || []).find(c => String(db.c[c]?.id) === id); return cc ? color + "33" : null; };
  const last = items.reduce((a, b) => a.t > b.t ? a : b); geoS.rot = [-last.lon, -last.lat];
  geoS.items = items; geoS.t0 = t0; geoS.t1 = t1; geoS.cur = t1; geoS.win = 0;
  let win = 0, cur = t1;
  const upd = () => { geoS.cur = cur; geoS.win = win * 36e5; geoT.set({cur, win:win * 36e5, count:() => items.filter(e => e.t <= cur && (!win || e.t > cur - win * 36e5)).length}); };
  geoT = MGlobe.timeline($("#gtl"), {onChange:c => { cur = c; upd(); }});
  geoT.set({t0, t1, cur, win:0, times:items.map(e => e.t), count:() => items.length});
  $("#gwin").onchange = e => { win = +e.target.value; upd(); };
  $("#gnow").onclick = () => { cur = t1; geoT.stop(); upd(); };
}

/* ---------- síntese automática da frente ---------- */
function renderSynBox(i, arts){
  const box = $("#syn-box"); if (!box || !M.synth) return;
  const st = M.synth.stats(i, arts);
  if (!arts.length){ box.innerHTML = ""; return; }
  box.innerHTML = `<div class="synbox"><span class="label">Síntese automática · atualiza com as manchetes</span>
    <p style="margin:6px 0 8px;font-size:14.5px;line-height:1.45"><b>${st.n24}</b> matéria${st.n24 === 1 ? "" : "s"} nas últimas 24 h${st.outlets24 ? `, em ${st.outlets24} veículo${st.outlets24 === 1 ? "" : "s"}` : ""}: ${esc(M.synth.trendText(st))}.${st.brShare ? ` ${Math.round(st.brShare * 100)}% da cobertura vem de veículos brasileiros.` : ""}${st.brMention.length ? ` ${st.brMention.length} manchete${st.brMention.length === 1 ? "" : "s"} de hoje cita${st.brMention.length === 1 ? "" : "m"} o Brasil.` : ""}</p>
    ${st.stories.length ? `<ol class="stories">${st.stories.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.head)}</a><small>${s.outlets > 1 ? `${s.outlets} veículos` : esc(s.outletList[0] || "1 veículo")} · ${esc(M.fmtDT(s.t))}${s.n > 1 ? ` · ${s.n} manchetes parecidas` : ""}</small></li>`).join("")}</ol>` : ""}</div>`;
}
/* ---------- abrir uma apuração em Casos a partir da frente ---------- */
function makeCase(i, extra){
  const arts = cov[i.id] || M.incidentCached(i) || [];
  const st = M.synth.stats(i, arts);
  const ev = (extra || []).map(u => ({kind:"link", label:u, url:u, note:"Link que você colou ao criar o incidente", at:Date.now()}))
    .concat(st.stories.map(s => { const a0 = arts.find(a => a.url === s.url) || {}; return {kind:"link", label:s.head, url:s.url, desc:a0.desc || "", img:a0.img || "", note:`História principal na síntese: ${s.outlets > 1 ? s.outlets + " veículos" : (s.outletList[0] || "1 veículo")} (${a0.domain || s.outletList[0] || "?"})`, at:Date.now()}; }));
  const c = {id:Math.random().toString(36).slice(2,10), code:M.cases.code(), title:"Apurar: " + i.name, notes:`Aberto a partir do incidente “${i.name}” em ${new Date().toLocaleString("pt-BR")}.\nO que preciso confirmar:\n- `, status:"aberto", evidence:ev, incident:{id:i.id, name:i.name}, created:Date.now(), updated:Date.now()};
  if (!M.cases.save([c].concat(M.cases.all()))) return null;
  return c;
}
function openCase(i){
  let id = i.caseId && M.cases.all().some(c => c.id === i.caseId) ? i.caseId : null;
  if (!id){ const c = makeCase(i); if (!c){ alert("O navegador não deixou salvar o caso. Verifique se não está em janela anônima."); return; } id = c.id; updInc(i.id, {caseId:id}); }
  location.href = "casos.html#" + id;
}

/* ---------- seguir o dinheiro ---------- */
function walletSection(i){
  const where = i.id === "binance-2026" ? `O FBI publicou 628 endereços ligados ao roubo da Binance (<a href="https://hackread.com/fbi-crypto-wallet-addresses-north-korea-binance-hack/" target="_blank" rel="noopener">Hackread</a>) e o Mercado Bitcoin publicou cinco endereços de destino (EVM, Bitcoin, Solana, Stellar e Tron) no <a href="https://x.com/MercadoBitcoin" target="_blank" rel="noopener">perfil oficial no X</a>. Use o rótulo para separar um caso do outro.`
    : `Cole endereços ligados ao caso, publicados por autoridades, pela vítima ou por analistas de blockchain.`;
  return `<div class="card sec">
    <h2>Seguir o dinheiro</h2>
    <p class="note" style="margin:0 0 10px">${where} Blockchains são públicas: a Clície consulta exploradores abertos e marca quando uma carteira se mexe desde a última verificação.</p>
    <div class="row">
      <div class="field grow"><label class="label" for="w-in">Endereços (um por linha)</label><textarea id="w-in" placeholder="bc1q…&#10;0x…&#10;T…"></textarea></div>
      <div class="field" style="flex:0 1 180px"><label class="label" for="w-evm">Rede dos 0x…</label><select id="w-evm"><option value="eth">Ethereum</option><option value="polygon">Polygon</option><option value="arbitrum">Arbitrum</option><option value="bsc">BNB Chain</option></select>
        <label class="label" for="w-lbl" style="margin-top:8px">Rótulo</label><input id="w-lbl" type="text" placeholder="destino 1, FBI…" maxlength="40"></div>
    </div>
    <div class="row" style="margin-top:10px;align-items:center"><button class="btn primary" type="button" id="w-add">Adicionar e verificar</button><button class="btn" type="button" id="w-check">Verificar agora</button><span class="note" id="w-msg"></span></div>
    <div class="scroll-x" style="margin-top:12px"><table class="t wtable"><thead><tr><th>Rede</th><th>Endereço</th><th>Rótulo</th><th>Saldo</th><th>Última atividade</th><th>Situação</th><th></th></tr></thead><tbody id="w-body"></tbody></table></div>
    <p class="note" style="margin-top:8px">Saldo mostra a moeda principal da rede; tokens (como USDT) aparecem no explorador. Valores em dólar pela CoinGecko. A Clície verifica sozinha a cada 10 minutos enquanto esta página estiver aberta.</p>
  </div>`;
}
let prices = {};
function renderWallets(i){
  const list = M.wallets.all().filter(w => w.inc === i.id);
  const body = $("#w-body"); if (!body) return;
  body.innerHTML = list.length ? list.map(w => {
    const ch = M.CHAINS[w.chain]; const st = w.state || {};
    const usd = st.bal != null && prices[ch.cg]?.usd ? ` <span class="muted">≈ US$ ${(st.bal * prices[ch.cg].usd).toLocaleString("pt-BR",{maximumFractionDigits:0})}</span>` : "";
    const sit = w.err ? `<span class="sev">${esc(w.err)}</span>` : w.moved ? `<span class="moved">MOVEU ${esc(M.ago(w.movedAt))}</span>` : st.bal == null ? `<span class="muted">aguardando</span>` : `<span class="okc">parada</span>`;
    return `<tr><td>${esc(ch.n)}</td><td class="addr">${esc(w.addr)}</td><td>${esc(w.label||"")}</td>
      <td class="mono">${st.bal == null ? "–" : st.bal.toLocaleString("pt-BR",{maximumFractionDigits:4}) + " " + ch.sym}${usd}${st.tokens ? `<br><span class="muted">+ tokens</span>` : ""}</td>
      <td class="mono">${st.last ? esc(M.fmtDT(st.last)) : "–"}${st.txs != null ? `<br><span class="muted">${st.txs.toLocaleString("pt-BR")} transações</span>` : ""}</td>
      <td>${sit}</td><td><a class="btn small" href="${esc(ch.explorer(w.addr))}" target="_blank" rel="noopener">Explorador</a> <button class="btn small danger" type="button" data-wrm="${esc(w.addr)}">Remover</button></td></tr>`;
  }).join("") : `<tr><td colspan="7" class="note">Nenhuma carteira ainda.</td></tr>`;
}
async function checkAll(i, quiet){
  const all = M.wallets.all(); const mine = all.filter(w => w.inc === i.id);
  if (!mine.length) return;
  if (!quiet) $("#w-msg").textContent = "Verificando…";
  try{ prices = await M.prices(); }catch(e){}
  const moved = [];
  for (const w of mine){
    try{
      const s = await M.checkWallet(w); w.err = null;
      const prev = w.state;
      if (prev && (prev.last !== s.last || prev.txs !== s.txs || Math.abs((prev.bal||0) - (s.bal||0)) > 1e-9)){ w.moved = true; w.movedAt = Date.now(); moved.push(w); }
      w.state = s; w.checked = Date.now();
    }catch(e){ w.err = e.message; }
    M.wallets.save(all); renderWallets(i);
  }
  $("#w-msg").textContent = `Verificado às ${new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}${moved.length ? ` · ${moved.length} carteira(s) se mexeram` : ""}.`;
  if (moved.length && M.tg) M.tg.wallets(i, moved);
  if (moved.length && "Notification" in window && Notification.permission === "granted"){
    try{ new Notification(`Clície · ${i.short || i.name}`, {body:`${moved.length} carteira(s) monitorada(s) se mexeram.`}); }catch(e){}
  }
}
function bindWallets(i){
  renderWallets(i);
  $("#w-add").onclick = () => {
    const lines = $("#w-in").value.split(/[\s,;]+/).map(s => s.trim()).filter(Boolean);
    const all = M.wallets.all(); let added = 0, bad = [];
    for (const a of lines){
      let ch = M.detectChain(a); if (!ch){ bad.push(a); continue; }
      if (ch === "eth") ch = $("#w-evm").value;
      if (all.some(w => w.addr === a && w.inc === i.id)) continue;
      all.push({inc:i.id, addr:a, chain:ch, label:$("#w-lbl").value.trim(), added:Date.now()}); added++;
    }
    M.wallets.save(all); $("#w-in").value = "";
    $("#w-msg").textContent = `${added} adicionada(s).${bad.length ? ` Não reconheci: ${bad.slice(0,3).join(", ")}${bad.length > 3 ? "…" : ""}` : ""}`;
    renderWallets(i); renderCards(); checkAll(i);
  };
  $("#w-check").onclick = () => { M.wallets.save(M.wallets.all().map(w => w.inc === i.id ? {...w, moved:false} : w)); checkAll(i); };
  $("#w-body").addEventListener("click", e => { const b = e.target.closest("[data-wrm]"); if (!b) return; M.wallets.save(M.wallets.all().filter(w => !(w.inc === i.id && w.addr === b.dataset.wrm))); renderWallets(i); renderCards(); });
  checkAll(i, true);
}
setInterval(() => { const i = M.allIncidents().find(x => x.id === sel); if (i && i.wallets && document.visibilityState === "visible") checkAll(i, true); }, 10*60e3);


/* ---------- sinopse dos incidentes criados por você ---------- */
function updInc(id, patch){ const l = M.myIncidents.all(); const k = l.findIndex(x => x.id === id); if (k < 0) return null; Object.assign(l[k], patch); M.myIncidents.save(l); return l[k]; }
function renderSynopsis(i, arts, db, span){
  const box = $("#syn"); if (!box) return;
  if (!arts.length && !span){
    box.innerHTML = `<p class="note">Nada nos últimos 7 dias. Procurando nos últimos 30…</p>`;
    M.incidentCoverage(i, 30).then(a => renderSynopsis(i, a, db, "30 dias")).catch(() => renderSynopsis(i, [], db, "30 dias"));
    return;
  }
  const auto = M.autoSynopsis(i, arts, db, span || "7 dias");
  const ai = i.ai;
  const hasKey = !!M.aiKey();
  if (!arts.length){
    box.innerHTML = `<p class="note">Nenhuma matéria relevante nos últimos 30 dias com esses termos${(i.kindKey ?? "cyber") === "cyber" ? " e palavras de ataque" : ""}. Se o caso for anterior ou com outro nome, ajuste os termos; se não for um ataque, crie de novo com o tipo "Outro assunto".</p>`;
    return;
  }
  const list = ai ? ai.facts : auto.facts;
  box.innerHTML = `<span class="label">${ai ? `O que se sabe · sinopse com IA (${esc(M.fmtDT(ai.at))})` : "O que se sabe · sinopse automática das manchetes"}</span>
    <ul class="facts" style="margin-top:8px">${list.map(f => `<li>${esc(f)}</li>`).join("")}</ul>
    ${ai && ai.doubts?.length ? `<span class="label" style="display:block;margin-top:12px">Ainda não confirmado</span><ul class="facts" style="margin-top:6px;color:var(--muted)">${ai.doubts.map(f => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
    <div class="row" style="gap:8px;margin-top:12px;align-items:center">
      ${hasKey ? `<button class="btn small primary" type="button" id="ai-run">${ai ? "Reescrever com IA" : "Escrever sinopse com IA"}</button>` : `<button class="btn small" type="button" id="ai-setup">Sinopse com IA</button>`}
      <span class="note" id="ai-msg">${ai ? "" : "Montada das manchetes, sem revisão humana."}</span>
    </div>
    <div id="ai-cfg" hidden class="card" style="margin-top:10px;background:var(--bg)">
      <label class="label" for="ai-key">Chave da API da Anthropic</label>
      <div class="row" style="gap:6px;margin-top:4px"><input id="ai-key" type="password" placeholder="sk-ant-…" autocomplete="off" class="grow"><button class="btn small primary" type="button" id="ai-save">Salvar</button></div>
      <p class="note" style="margin-top:6px">Com uma chave da API (criada em <a href="https://console.anthropic.com/" target="_blank" rel="noopener">console.anthropic.com</a>, cobrada por uso, centavos por sinopse), a Clície escreve fichas como as dos incidentes fixos, sempre a partir das manchetes. A chave fica só neste navegador; quem abrir o site em outro computador não a vê.</p>
    </div>`;
  $("#syn-src").innerHTML = `<div class="srcs"><span class="label" style="margin-top:12px">Manchetes que resumem o caso</span>${auto.heads.map(a => `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><span class="note" style="margin:-2px 0 4px">${esc(a.domain)} · ${esc(M.fmtDT(a.t))}</span>`).join("")}</div>`;
  const setup = $("#ai-setup"); if (setup) setup.onclick = () => { $("#ai-cfg").hidden = false; $("#ai-key").focus(); };
  const save = $("#ai-save"); if (save) save.onclick = () => { const k = $("#ai-key").value.trim(); if (!k) return; M.store.set("aiKey", k); runAI(i, arts, db); };
  const run = $("#ai-run"); if (run) run.onclick = () => runAI(i, arts, db);
  if (i.fresh){ updInc(i.id, {fresh:false}); i.fresh = false; if (hasKey) runAI(i, arts, db); }
}
async function runAI(i, arts, db){
  const msg = $("#ai-msg"); if (msg) msg.textContent = "Escrevendo a sinopse…";
  try{
    const ai = await M.aiSynopsis(i, arts);
    const patch = {ai};
    if (ai.kind) patch.kind = ai.kind;
    if (!(i.countries || []).length && ai.countries.length) patch.countries = ai.countries;
    Object.assign(i, updInc(i.id, patch) || patch);
    renderDetail();
  }catch(e){ if (msg) msg.textContent = "Não consegui escrever com IA: " + e.message + "."; }
}
/* ---------- criar incidente a partir de termos ou links ---------- */
const SM_STOP = new Set("para como mais sobre apos entre contra desde pelo pela pelos pelas esta este isso essa esse seus suas dele dela eles elas uma uns umas com sem por que nao sim mas foi sao sera ser tem the and for with from that this have what will after about into over html ghtml shtml amp".split(" "));
const smPhrase = t => M.norm(t).replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\s+/g, " ").trim();
const smTokens = t => [...new Set(smPhrase(t).split(" ").filter(w => w.length > 2 && !SM_STOP.has(w) && !/^\d+$/.test(w)))];
const smPick = (t, n) => {
  const k = smTokens(t).filter(w => w.length > 3); if (k.length <= n) return k;
  /* nomes próprios valem mais; palavras genéricas de manchete valem menos */
  const caps = new Set((String(t).match(/(?<!^)(?<![.!?]\s)\b[A-ZÀ-Ú][\p{L}]{2,}/gu) || []).map(w => M.norm(w)));
  const sc = w => w.length + (caps.has(w) ? 6 : 0) - (M.GENERIC.has(w) ? 5 : 0);
  return k.sort((a, b) => sc(b) - sc(a)).slice(0, n);
};
function slugText(u){
  try{
    const x = new URL(u), seg = decodeURIComponent(x.pathname).split("/").filter(Boolean);
    const best = seg.sort((a, b) => b.length - a.length)[0] || "";
    const t = best.replace(/\.(html?|php|aspx?|ghtml|shtml)$/i, "").replace(/[-_+]/g, " ").replace(/\b\d{3,}\b/g, " ").replace(/\b[a-f0-9]{8,}\b/gi, " ").replace(/\s+/g, " ").trim();
    if (t.split(" ").length >= 3) return t;
    const q = x.searchParams.get("q") || x.searchParams.get("query") || x.searchParams.get("s") || x.searchParams.get("search");
    return q || t;
  }catch(e){ return ""; }
}
async function seedFromUrl(u){
  let host = ""; try{ host = new URL(u).hostname.replace(/^www\./, ""); }catch(e){}
  let txt = slugText(u);
  if (txt.split(" ").length < 3 && /youtube|youtu\.be|vimeo|twitter|x\.com|tiktok|soundcloud/.test(host)){
    try{ const j = await M.get("https://noembed.com/embed?url=" + encodeURIComponent(u), {timeout:9000}); if (j && j.title) txt = j.title; }catch(e){}
  }
  return {txt, host, url:u};
}
const smQ = a => a.includes(" ") ? `"${a}"` : a;
async function smartBuild(raw){
  const lines = raw.split(/\n+/).map(s => s.trim()).filter(Boolean).slice(0, 8), urls = [], seeds = [];
  for (const ln of lines){
    if (/^https?:\/\/\S+$/i.test(ln)){ const u = await seedFromUrl(ln); urls.push(u); if (u.txt) seeds.push({text:u.txt, url:true}); }
    else seeds.push({text:ln.replace(/^["“]|["”]$/g, ""), url:false, quoted:/^["“].+["”]$/.test(ln)});
  }
  if (!seeds.length) return null;
  let groups, gq, name;
  if (seeds.length === 1){
    const s0 = seeds[0], tk = smTokens(s0.text);
    if (s0.quoted){ groups = [[smPhrase(s0.text)]]; gq = `"${s0.text}"`; }
    else if (!s0.url && tk.length && tk.length <= 4){ groups = tk.map(t => [t]); gq = tk.join(" "); }
    else { const k = smPick(s0.text, 3); groups = k.map(t => [t]); gq = k.join(" "); }
    name = s0.url ? "" : s0.text;
  } else {
    const alts = [...new Set(seeds.map(s => { const w = smTokens(s.text); return s.quoted || (!s.url && w.length === 1) ? smPhrase(s.text) : (!s.url && w.length <= 3 ? w.join(" ") : smPick(s.text, 1)[0]); }).filter(Boolean))];
    groups = [alts]; gq = alts.map(smQ).join(" OR ");
    name = seeds.filter(s => !s.url).slice(0, 2).map(s => s.text).join(" · ");
  }
  if (!groups.length || !groups[0].length) return null;
  return {groups, gq, dq: groups.length === 1 && groups[0].length > 1 ? `(${gq})` : gq, name, urls, seeds};
}
const SM_PAL = ["#5FD3A0","#F2B53A","#7FB8F0","#C86BFA","#F26B6B","#6BD0F2","#8BD16B"];
const cleanTitle = t => String(t || "").replace(/\s+[-–|]\s+[^-–|]{2,40}$/, "").trim();
function smFinish(inc, urls){
  const c = makeCase(inc, urls.map(u => u.url)); if (c) inc.caseId = c.id;
  M.myIncidents.save(M.myIncidents.all().concat([inc]));
  $("#sm-in").value = ""; $("#sm-out").innerHTML = ""; $("#sm-st").textContent = `Incidente “${inc.name}” criado${c ? " e ficha de apuração aberta em Casos" : ""}.`;
  sel = inc.id; history.replaceState(null, "", "#" + sel); renderCards(); renderDetail();
  const d = $("#detail"); if (d && d.scrollIntoView) d.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block:"start"});
  if (M.aiKey && M.aiKey()) setTimeout(() => { const b = $("#ai-run"); if (b) b.click(); }, 1500);
}
$("#smart").addEventListener("submit", async e => {
  e.preventDefault(); const raw = $("#sm-in").value.trim(), go = $("#sm-go"), st = $("#sm-st"), out = $("#sm-out");
  if (!raw){ st.textContent = "Escreva um termo ou cole um link."; return; }
  go.disabled = true; out.innerHTML = ""; st.textContent = "Lendo os termos e links…";
  try{
    const b = await smartBuild(raw);
    if (!b){ st.textContent = "Não consegui tirar palavras de busca disso. Tente escrever o nome do assunto."; go.disabled = false; return; }
    const inc = {id:"my-" + Math.random().toString(36).slice(2,8), name:b.name || "Novo incidente", short:b.name || "Novo incidente", kind:"Acompanhamento geral", kindKey:"other", status:"ativo", color:SM_PAL[Math.floor(Math.random()*SM_PAL.length)], countries:[], query:b.gq, cfg:{groups:b.groups, mode:"all", gq:b.gq, dq:b.dq}, source:{input:raw.slice(0, 500)}};
    st.textContent = "Buscando na imprensa (últimos 7 dias)…";
    let arts = await M.incidentCoverage(inc, 7, true);
    if (arts.length < 6){
      st.textContent = "Poucos resultados: afrouxando a busca sozinho…";
      const r = await M.autoTune(inc, arts, (n, w) => { st.textContent = `Poucos resultados: tirando “${w}” da busca e tentando de novo…`; });
      arts = r.arts; if (r.tuned) inc.tuned = r.tuned;
    }
    cov[inc.id] = arts;
    if (!b.name){
      const first = b.urls[0], host = first && first.host, pick = arts.find(a => host && (a.domain || "").replace(/^www\./, "") === host) || arts[0];
      inc.name = inc.short = cleanTitle(pick && pick.title).slice(0, 70) || b.seeds[0].text.slice(0, 70);
    }
    if (!arts.length){
      st.textContent = "";
      out.innerHTML = `<div class="card" style="margin-top:10px;background:var(--bg)"><p style="margin:0 0 8px"><b>Nenhuma matéria nos últimos 7 dias</b> para a busca <span class="mono">${esc(b.gq)}</span>.</p><p class="note" style="margin:0 0 8px">Tente menos palavras, outro nome do assunto, ou crie assim mesmo e ajuste depois.</p><button class="btn small primary" type="button" id="sm-force">Criar mesmo assim</button></div>`;
      $("#sm-force").onclick = () => smFinish(inc, b.urls); go.disabled = false; return;
    }
    smFinish(inc, b.urls);
  }catch(er){ st.textContent = "Não consegui buscar agora: " + er.message; }
  go.disabled = false;
});
/* ---------- novo incidente (formulário avançado, antigo) ---------- */
$("#ni-cancel").onclick = () => $("#new-inc").hidden = true;
$("#new-inc").addEventListener("submit", e => {
  e.preventDefault();
  const name = $("#ni-name").value.trim(), q = $("#ni-q").value.trim();
  const ccs = $("#ni-cc").value.toUpperCase().split(/[\s,;]+/).filter(c => /^[A-Z]{2}$/.test(c));
  const kindKey = $("#ni-k").value;
  const inc = {id:"my-" + Math.random().toString(36).slice(2,8), name, short:name, kind: kindKey === "cyber" ? "Ataques e vazamentos" : "Acompanhamento geral", kindKey, status:"ativo", color:"#5FD3A0", countries:ccs, query:q, alertTerm:(q.match(/"[^"]+"/)?.[0] || q.split(/\s+OR\s+|\s+/)[0]).replace(/["()]/g,""), wallets:$("#ni-w").checked, fresh:true};
  M.myIncidents.save(M.myIncidents.all().concat([inc]));
  e.target.reset(); e.target.hidden = true; sel = inc.id; history.replaceState(null, "", "#" + sel); renderCards(); renderDetail();
});

/* ---------- Em alta: sugestões automáticas de incidente ---------- */
const GOOD = /ibama|garimp|guerra|ataque|iran|israel|\beua\b|trump|greve|protest|vazament|hacker|eleic|incendio|desastre|explos|terremoto|mortos?|crise|sancao|petroleo|tarifa|golpe|operacao|\bpf\b|stf|congresso|ministr|president|governo|invas|missil|bomba|tiroteio|enchente|seca|desmat|amazon|indigen|strike|war|attack|ceasefire|sanction|election|hostage|tariff/;
const BAD = /futebol|jogo|\bgol\b|brasileirao|campeonato|bbb|novela|show|ingresso|resultado|loteria|mega-sena|horoscopo|previsao do tempo|filme|serie|cantor|cantora|ator|atriz|copa|libertadores|flamengo|corinthians|palmeiras|nba|nfl|ufc|olimpi|score|vs\.?|temporada|episodio/;
const HOT = {list:[], i:0, paused:false, state:"load", seen:new Set(), msg:""};
const sugOff = () => M.store.get("sugOff", []);
const followed = term => { const t = M.norm(term); return M.allIncidents().concat(M.hiddenIncidents()).some(i => { const h = M.norm([i.name, i.short, i.query, i.alertTerm].join(" ")); const a = M.norm(i.alertTerm || ""); return h.includes(t) || (a.length >= 4 && t.includes(a)); }); };
async function loadHot(){
  const geos = [["BR","Brasil"],["US","EUA"]];
  const res = await Promise.all(geos.map(([g, n]) => M.trends.google(g).then(a => a.map(x => ({...x, geo:n}))).catch(() => null)));
  if (res.every(r => r === null)) throw new Error("o Google Trends não respondeu");
  const off = sugOff();
  const items = res.flat().filter(Boolean).map(x => {
    const txt = M.norm(x.title + " " + x.news.map(n => n.title).join(" "));
    const good = GOOD.test(txt), bad = BAD.test(txt);
    return {...x, key:M.norm(x.title), score: Math.log10((x.trafficN || 0) + 10) + (good ? 1.6 : 0) - (bad ? 2.6 : 0) + (x.geo === "Brasil" ? .3 : 0), good, bad};
  }).filter(x => !(x.bad && !x.good) && !(!x.good && (x.trafficN || 0) < 100000) && !off.includes(x.key) && !followed(x.title));
  const seen = new Set(); const out = [];
  for (const x of items.sort((a, b) => b.score - a.score)){ if (seen.has(x.key)) continue; seen.add(x.key); out.push(x); }
  return out.slice(0, 8);
}
async function refreshHot(first){
  try{
    const prevKeys = new Set(HOT.list.map(x => x.key)), cur = HOT.list[HOT.i]?.key;
    const list = await loadHot();
    const fresh = list.findIndex(x => !prevKeys.has(x.key));
    HOT.list = list; HOT.state = list.length ? "ok" : "empty";
    if (first || !list.some(x => x.key === cur)) HOT.i = 0;
    else if (!first && fresh >= 0 && !HOT.paused){ HOT.i = fresh; list[fresh].isNew = true; }
    else HOT.i = Math.max(0, list.findIndex(x => x.key === cur));
  }catch(e){ HOT.state = "err"; HOT.msg = e.message; }
  renderHot();
}
function renderHot(){
  const box = $("#hot"); if (!box) return;
  if (HOT.state === "load") return;
  if (HOT.state !== "ok"){ box.innerHTML = `<div><span class="hot-k"><i></i>EM ALTA</span><p class="hot-m" style="margin-top:8px">${HOT.state === "err" ? `Não consegui buscar o que está em alta agora (${esc(HOT.msg)}).` : "Nada novo em alta fora do que você já acompanha ou dispensou."}</p></div><div class="hot-r"><button class="btn small" type="button" id="hot-re">Tentar de novo</button>${sugOff().length ? `<button class="btn small ghost" type="button" id="hot-reset">Voltar a mostrar os dispensados</button>` : ""}</div>`;
    $("#hot-re").onclick = () => { HOT.state = "load"; refreshHot(true); };
    const rs = $("#hot-reset"); if (rs) rs.onclick = () => { M.store.set("sugOff", []); HOT.state = "load"; refreshHot(true); };
    return;
  }
  const x = HOT.list[HOT.i % HOT.list.length];
  const trf = x.trafficN ? `mais de ${x.trafficN >= 1e6 ? (x.trafficN/1e6).toLocaleString("pt-BR") + " mi" : x.trafficN >= 1e3 ? Math.round(x.trafficN/1e3).toLocaleString("pt-BR") + " mil" : x.trafficN} buscas` : "em alta nas buscas";
  box.innerHTML = `<div><span class="hot-k"><i></i>EM ALTA · SUGESTÃO${x.isNew ? `<span class="hot-new">NOVO</span>` : ""}</span>
      <h3>${esc(x.title)}</h3>
      <p class="hot-m">${trf} · Google Trends ${esc(x.geo)} · há ${esc(M.ago(x.t))}${HOT.msg && HOT.state === "ok" ? " · " + esc(HOT.msg) : ""}</p>
      ${x.news.length ? `<ul class="hot-n">${x.news.slice(0, 2).map(n => `<li><a href="${esc(n.url)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="note">· ${esc(n.source || "")}</span></li>`).join("")}</ul>` : ""}</div>
    <div class="hot-r"><button class="btn primary" type="button" id="hot-add">Acompanhar como incidente</button><button class="btn" type="button" id="hot-prev" aria-label="Sugestão anterior">‹</button><span class="hot-c" aria-live="off">${(HOT.i % HOT.list.length) + 1} / ${HOT.list.length}</span><button class="btn" type="button" id="hot-next" aria-label="Próxima sugestão">›</button><button class="btn ghost small" type="button" id="hot-no">Não me mostre</button></div>`;
  HOT.msg = "";
  $("#hot-next").onclick = () => { HOT.i = (HOT.i + 1) % HOT.list.length; renderHot(); };
  $("#hot-prev").onclick = () => { HOT.i = (HOT.i - 1 + HOT.list.length) % HOT.list.length; renderHot(); };
  $("#hot-no").onclick = () => { const off = sugOff(); off.push(x.key); M.store.set("sugOff", off); HOT.list.splice(HOT.i % HOT.list.length, 1); if (!HOT.list.length) HOT.state = "empty"; renderHot(); };
  $("#hot-add").onclick = () => addFromHot(x);
}
function addFromHot(x){
  const name = x.title.charAt(0).toUpperCase() + x.title.slice(1);
  let terms = M.coreTerms({query:x.title}); if (!terms.length) terms = [M.norm(x.title)];
  const groups = terms.slice(0, 3).map(t => [t]);
  const pal = ["#5FD3A0","#F2B53A","#7FB8F0","#C86BFA","#F26B6B","#6BD0F2","#8BD16B"];
  const inc = {id:"my-" + Math.random().toString(36).slice(2,8), name, short:name, kind:"Em alta · acompanhamento geral", kindKey:"other", status:"ativo", color:pal[Math.floor(Math.random()*pal.length)], countries: x.geo === "Brasil" ? ["BR"] : x.geo === "EUA" ? ["US"] : [], query:x.title, alertTerm:x.title, wallets:false, fresh:true, cfg:{groups, mode:"all", gq:x.title, dq:x.title}};
  M.myIncidents.save(M.myIncidents.all().concat([inc]));
  HOT.list.splice(HOT.i % HOT.list.length, 1); if (!HOT.list.length) HOT.state = "empty"; HOT.msg = "“" + name + "” virou incidente";
  sel = inc.id; history.replaceState(null, "", "#" + sel); renderCards(); renderDetail(); renderHot();
  const d = $("#detail"); if (d && d.scrollIntoView) d.scrollIntoView({behavior: matchMedia("(prefers-reduced-motion:reduce)").matches ? "auto" : "smooth", block:"start"});
}
$("#hot").addEventListener("mouseenter", () => HOT.paused = true);
$("#hot").addEventListener("mouseleave", () => HOT.paused = false);
$("#hot").addEventListener("focusin", () => HOT.paused = true);
$("#hot").addEventListener("focusout", () => HOT.paused = false);
setInterval(() => { if (HOT.state === "ok" && HOT.list.length > 1 && !HOT.paused && document.visibilityState === "visible" && !matchMedia("(prefers-reduced-motion:reduce)").matches){ HOT.i = (HOT.i + 1) % HOT.list.length; renderHot(); } }, 20000);
setInterval(() => { if (document.visibilityState === "visible") refreshHot(false); }, 10*60e3);
refreshHot(true);

renderCards(); renderDetail();
})();
