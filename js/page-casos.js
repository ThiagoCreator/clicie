/* Clície · script da página casos.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const {esc, $} = M;
const STATUS = [["aberto","Aberto"],["apuracao","Em apuração"],["verificado","Verificado"],["falso","Falso/enganoso"],["arquivado","Arquivado"]];
const stl = k => (STATUS.find(s => s[0] === k) || STATUS[0])[1];
let cases = M.cases.all(), cur = cases[0]?.id || null;
{ const h = location.hash.slice(1); if (h && cases.some(c => c.id === h)) cur = h; }
function persist(){ if (!M.cases.save(cases)) $("#io-msg").textContent = "O navegador não deixou salvar. Verifique se não está em janela anônima."; }

function renderList(){
  cases.sort((a,b) => (b.updated||0) - (a.updated||0));
  $("#count").textContent = cases.length ? `${cases.length} caso${cases.length>1?"s":""}` : "Casos";
  $("#items").innerHTML = cases.length ? cases.map(c => `<button type="button" class="item" data-id="${esc(c.id)}" aria-current="${c.id===cur}"><span class="t">${esc(c.title||"Sem título")}</span><span class="m"><span class="pill st-${esc(c.status)}">${esc(stl(c.status))}</span><span class="label">${esc(c.code)}</span><span class="label">${(c.evidence||[]).length} provas</span></span></button>`).join("")
    : `<p class="empty" style="margin:14px">Nenhum caso ainda.</p>`;
}
$("#items").addEventListener("click", e => { const b = e.target.closest(".item"); if (!b) return; cur = b.dataset.id; renderList(); renderSheet(); });

const autoDone = new Set(); let pulling = null; let tabSel = "quadro";
const fmtD = t => t ? new Date(t).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", year:"2-digit", hour:"2-digit", minute:"2-digit"}) : "";
/* busca matérias pelo tema do próprio caso (sem precisar de incidente) */
async function findNews(c, days){
  const title = (c.title || "").trim(); if (!title) throw new Error("escreva primeiro a pergunta do caso");
  const nzt = t => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const terms = [...new Set(nzt(title).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !M.GENERIC.has(w)))].slice(0, 4);
  let arts = [];
  try{ if (terms.length){ const inc = {id:"case-" + c.id, name:title, short:title.slice(0, 40), kind:"Acompanhamento geral", kindKey:"other", query:title, cfg:{groups:terms.map(t => [t]), mode:"all", gq:title, dq:title}}; arts = await M.incidentCoverage(inc, days || 30, true); } }catch(e){}
  if (arts.length < 3){ try{ const b = await M.bingNews(title, days || 30); const seen = new Set(arts.map(a => a.url)); b.forEach(a => { if (!seen.has(a.url)) arts.push(a); }); }catch(e){} }
  const have = new Set((c.evidence || []).map(x => x.url));
  const nova = arts.filter(a => a.url && !have.has(a.url)).slice(0, 12);
  nova.forEach(a => (c.evidence = c.evidence || []).push({kind:"link", label:a.title, url:a.url, desc:a.desc || "", img:a.img || "", note:`Matéria (${a.domain || "?"}) encontrada pela busca do caso em ${new Date().toLocaleDateString("pt-BR")}`, at:Date.now()}));
  c.lastFind = Date.now(); c.updated = Date.now(); persist();
  return nova.length;
}
async function runPull(c, force){
  if (pulling) return; pulling = c.id; const msg = () => $("#pull-msg"), btn = () => $("#pull-go");
  if (btn()) btn().disabled = true; if (msg()) msg().textContent = "Lendo as matérias…";
  try{
    if (!(c.evidence || []).some(x => x.url)){ if (msg()) msg().textContent = "Procurando matérias sobre o tema…"; const f = await findNews(c, 30); if (!f){ if (msg()) msg().textContent = "Não achei matérias agora (as fontes de busca podem estar limitando). Tente de novo em instantes ou cole links nas provas."; pulling = null; if (btn()) btn().disabled = false; return; } if (cur === c.id) renderSheet(); }
    const n = await M.pull.all(c, (d, t) => { if (cur === c.id && msg()) msg().textContent = `Lendo as matérias: ${d} de ${t}…`; if (cur === c.id) renderPulled(c); }, force);
    await M.inv.seal(c); c.updated = Date.now(); persist(); if (cur === c.id){ renderSheet(); const m = msg(); if (m) m.textContent = n ? "" : "Todas as matérias já estavam lidas."; }
  }catch(e){ if (msg()) msg().textContent = "Não consegui ler agora: " + e.message; }
  pulling = null; if (btn()) btn().disabled = false;
}
const md = t => String(t || "").split("\n").map(l => l.trim()).filter(Boolean).map(l => /^##\s/.test(l) ? `<h3>${esc(l.replace(/^##\s*/, ""))}</h3>` : /^[-•]\s/.test(l) ? `<li>${esc(l.replace(/^[-•]\s*/, ""))}</li>` : `<p>${esc(l)}</p>`).join("").replace(/(<li>.*?<\/li>)+/g, m => `<ul>${m}</ul>`);
function renderPulled(c){
  const dg = M.pull.digest(c), gal = M.pull.gallery(c), R = M.pull.relevant(c), ev = R.docs.map(d => d.x).filter(x => x.pull && !x.pull.err && !M.pull.bad(x.pull));
  const link = (s, u) => u ? `<a href="${esc(M.safeUrl(u))}" target="_blank" rel="noopener">${esc(s)}</a>` : esc(s);
  let h = "";
  if (c.aiBrief) h += `<span class="label">Dossiê com IA · ${esc(fmtD(c.aiBrief.at))} · a partir de ${c.aiBrief.n} fonte(s)</span><div style="margin-top:6px">${md(c.aiBrief.text)}</div><p class="note">Escrito por IA só com o texto das matérias lidas; confira nas fontes.</p>`;
  if (dg){
    h += `<span class="label" style="display:block;margin-top:12px">Resumo detalhado · montado automaticamente de ${dg.n} de ${dg.read} matéria(s) lida(s)</span>`;
    h += `<h3>O que as matérias dizem</h3><ul>${dg.happened.map(x => `<li>${esc(x.s)} <span class="src">${link(x.site, x.url)}</span></li>`).join("")}</ul>`;
    if (dg.people.length) h += `<h3>Nomes e órgãos que aparecem em mais de uma fonte</h3><p>${dg.people.map(p => `<span class="tag">${esc(p.e)} · ${p.n}</span>`).join(" ")}</p>`;
    if (dg.nums.length) h += `<h3>Números citados</h3><ul>${dg.nums.map(n => `<li><b>${esc(n.n)}</b>: ${esc(n.s)} <span class="src">${esc(n.site)}</span></li>`).join("")}</ul>`;
    if (dg.quotes.length) h += `<h3>Declarações</h3><ul>${dg.quotes.map(q => `<li>${esc(q.q)} <span class="src">${esc(q.site)}</span></li>`).join("")}</ul>`;
    h += `<h3>Como cada veículo conta (em ordem)</h3><ul>${dg.byVeh.map(v => `<li><b>${esc(v.site)}</b>${v.date ? ` <span class="src">${esc(fmtD(v.date))}</span>` : ""}: ${esc(v.lead)} ${link("abrir", v.url)}</li>`).join("")}</ul>`;
    const d = c.incident && M.deepGet && M.deepGet(c.incident.id);
    if (d && ((d.struct || []).length || (d.gaps || []).length)) h += `<h3>Lacunas</h3><ul>${(d.struct || []).concat((d.gaps || []).map(g => "Nenhuma manchete falou sobre " + g + ".")).map(g => `<li>${esc(g)}</li>`).join("")}</ul>`;
    h += `<p class="note" style="margin-top:8px">Resumo feito por regras (frases mais repetidas entre as fontes), sem revisão humana. Para um texto corrido, use “Resumo com IA”.</p>`;
  } else h += `<p class="note">${ev.length ? "" : "Ainda não há matéria lida neste caso. Clique em “Investigar” no topo (ou espere: ele começa sozinho)."}</p>`;
  $("#dig").innerHTML = h;
  $("#gal").innerHTML = gal.length ? `<span class="label">Galeria · ${gal.length} imagem(ns) e vídeo(s) das matérias</span><div class="gal" style="margin-top:6px">${gal.map((g, i) => `<figure data-g="${i}" title="${esc(g.title)}">${g.u ? `<img src="${esc(g.u)}" loading="lazy" referrerpolicy="no-referrer" alt="" data-err="figure">` : `<div style="height:112px"></div>`}${g.video ? `<span class="play">▶</span>` : ""}<figcaption>${esc(g.site)}</figcaption></figure>`).join("")}</div><p class="note" style="margin-top:4px">As imagens continuam hospedadas nos sites de origem e podem sumir de lá; use “Arquivar” nas provas para guardar uma cópia. Clique para ampliar.</p>` : "";
  $("#gal").querySelectorAll("[data-g]").forEach(f => f.onclick = () => { const g = gal[+f.dataset.g]; if (g.video){ window.open(g.video, "_blank", "noopener"); return; }
    const lb = document.createElement("div"); lb.className = "lb"; lb.innerHTML = `<div><img src="${esc(g.u)}" referrerpolicy="no-referrer" alt=""><p>${esc(g.title)} · <a href="${esc(M.safeUrl(g.url))}" target="_blank" rel="noopener" style="color:#9ef">${esc(g.site)}</a></p><p style="font-size:12px">Descobrir a origem desta imagem: ${M.inv.imgLinks(g.u).map(([l, u]) => `<a href="${esc(M.safeUrl(u))}" target="_blank" rel="noopener" style="color:#9ef;margin-right:8px">${esc(l)}</a>`).join("")}</p></div>`; lb.querySelectorAll("a").forEach(a => a.onclick = e => e.stopPropagation()); lb.onclick = () => lb.remove(); document.body.appendChild(lb); });
  const offN = R.out.length ? `<details style="margin-top:10px"><summary class="note" style="cursor:pointer">${R.out.length} matéria(s) lida(s) foram deixadas de fora por não tratarem do tema</summary><ul class="note">${R.out.map(o => `<li>${link(o.p.title || o.x.label, o.x.url)} <span class="src">${esc(o.p.site || "")}</span>: ${esc(o.why)}</li>`).join("")}</ul><p class="note">Elas continuam nas Provas, mas não entram no resumo, na galeria, na linha do tempo nem no quadro.</p></details>` : "";
  $("#rep").innerHTML = offN + (ev.length ? `<span class="label">Reportagens lidas aqui dentro (${ev.length})</span><div class="rep" style="margin-top:6px">${ev.sort((a, b) => (Date.parse(b.pull.date) || b.at) - (Date.parse(a.pull.date) || a.at)).map(x => { const p = x.pull; return `<div class="rcard">${p.images[0] ? `<img src="${esc(p.images[0])}" loading="lazy" referrerpolicy="no-referrer" alt="" data-err="self">` : `<div></div>`}<div><h4>${esc(p.title || x.label)}</h4><div class="meta">${esc(p.site || "")}${p.author ? " · " + esc(p.author) : ""}${p.date ? " · " + esc(fmtD(Date.parse(p.date))) : ""} · <a href="${esc(p.url || x.url)}" target="_blank" rel="noopener">abrir original</a></div>${p.text ? `<details><summary style="cursor:pointer;margin-top:6px">Ler o texto aqui (${Math.round(p.len / 100) / 10} mil caracteres)</summary><div class="tx">${esc(p.text)}</div></details>` : `<p class="note">${esc(p.desc || "Só consegui o título e a imagem desta página.")}</p>`}</div></div>`; }).join("")}</div>`  : "");
}
function renderSheet(){
  const c = cases.find(x => x.id === cur);
  if (!c){ $("#sheet").innerHTML = `<p class="empty">Crie um caso para guardar a pergunta que você está apurando, suas notas e as provas. Provas também podem ser registradas direto das Ferramentas (domínio, IP, imagem).</p>`; return; }
  if (c.incident && !M.allIncidents().some(x => x.id === c.incident.id)){ delete c.incident; persist(); }
  const ev = c.evidence || [];
  $("#sheet").innerHTML = `
    <div class="row" style="justify-content:space-between;align-items:center"><span class="label">${esc(c.code)} · aberto em ${esc(new Date(c.created).toLocaleDateString("pt-BR"))}${c.incident ? ` · do incidente <a href="incidentes.html#${esc(c.incident.id)}">${esc(c.incident.name)}</a>` : ""}</span>
      <select id="st" style="width:auto">${STATUS.map(([k,l]) => `<option value="${k}"${c.status===k?" selected":""}>${l}</option>`).join("")}</select></div>
    <div class="field"><label class="label" for="ti">Pergunta ou alegação a apurar</label><input id="ti" class="title" type="text" value="${esc(c.title)}" placeholder="O que exatamente precisa ser confirmado?"></div>
    <div class="field" id="pullbar"><div id="cstat" class="note" style="margin-bottom:8px"></div><div class="row" style="gap:8px;align-items:center;flex-wrap:wrap"><button class="btn primary" type="button" id="go-all" title="Busca matérias sobre o tema, lê cada uma e monta o quadro e o resumo">▶ Investigar</button><button class="btn small" type="button" id="pull-go" title="Lê de novo todas as matérias já guardadas (útil se alguma falhou). Não procura matérias novas.">Reler as matérias</button><button class="btn small" type="button" id="pull-ai">Resumo com IA</button>${c.incident ? `<a class="btn small primary" href="incidentes.html#${esc(c.incident.id)}" title="Este caso já é acompanhado em Incidentes">✓ Em Incidentes: abrir</a>` : `<button class="btn small" type="button" id="to-inc" title="Cria um incidente com o tema deste caso: a Clície passa a acompanhar as notícias novas e avisar no Telegram">Acompanhar em Incidentes</button>`}<span class="note" id="pull-msg"></span></div></div>
    <div class="tabs" id="tabs"></div>
    <div class="pane" data-pane="quadro"><div class="field" id="board"></div></div>
    <div class="pane" data-pane="resumo"><div class="field dig" id="dig"></div></div>
    <div class="pane" data-pane="invest"><div class="field" id="inv"></div></div>
    <div class="pane" data-pane="midia"><div class="field" id="gal"></div><div class="field" id="rep"></div></div>
    <div class="pane" data-pane="provas"><div class="field"><label class="label" for="no">Notas</label><textarea id="no" placeholder="Linha do tempo, fontes consultadas, o que ainda falta…">${esc(c.notes||"")}</textarea></div></div>
    <div class="field"><span class="label">Provas (${ev.length})</span>
      ${c.incident ? `<div class="row" style="gap:8px;margin:4px 0 8px;align-items:center"><a class="btn small" href="incidentes.html#${esc(c.incident.id)}">Ver incidente “${esc(c.incident.name)}”</a><button class="btn small primary" type="button" id="upd-inc">Buscar novas matérias</button><span class="note" id="upd-msg"></span></div>` : ""}
      ${ev.length ? ev.map((x,i) => `<div class="ev"><span class="exh">PROVA ${String(i+1).padStart(2,"0")}</span><div class="b">${x.url?`<a href="${esc(M.safeUrl(x.url))}" target="_blank" rel="noopener">${esc(x.label)}</a>`:`<b>${esc(x.label)}</b>`} <span class="pill" style="color:var(--muted);margin-left:4px">${esc(x.kind||"link")}</span><div class="note">${esc(x.note||"")} · ${esc(M.fmtDT(x.at))}${x.url ? (x.pull ? (x.pull.err || M.pull.bad(x.pull) ? ` · <span style="color:var(--bad)">não consegui ler: ${esc((x.pull.err || `página bloqueada (título “${x.pull.title || "?"}”, ${x.pull.len || 0} caracteres)`).slice(0, 160))}</span>` : ` · lida (${x.pull.images.length} imagem(ns), ${Math.round((x.pull.len||0)/100)/10} mil caracteres)`) : " · ainda não lida") : ""}</div>${x.hash?`<div class="mono note">sha256 ${esc(x.hash)}</div>`:""}${x.archive?`<div class="note">Arquivo: <a href="${esc(M.safeUrl(x.archive))}" target="_blank" rel="noopener">${esc(x.archive)}</a></div>`:""}${x.url && x.pull && x.pull.err && /Google/i.test(x.pull.err) ? `<form class="row" data-fix="${i}" style="gap:6px;margin-top:6px"><input class="grow" type="url" placeholder="Cole aqui o endereço direto da matéria" required aria-label="Endereço direto"><button class="btn small primary" type="submit">Ler</button></form>` : ""}</div>${x.url?`<button class="btn small" type="button" data-ar="${i}">Arquivar</button>`:""}<button class="btn small danger" type="button" data-rm="${i}">Remover</button></div>`).join("") : `<p class="note">Nenhuma prova ainda.</p>`}
      <form class="row" id="evf"><div class="field grow"><label class="label" for="evu">Link</label><input id="evu" type="url" placeholder="https://…" required></div><div class="field grow"><label class="label" for="evn">O que mostra</label><input id="evn" type="text" placeholder="post original, 14h32"></div><button class="btn" type="submit">Adicionar</button></form>
    </div>
    </div>
    <div class="row" style="justify-content:space-between"><span class="note" id="msg"></span><span class="row"><button class="btn small primary" type="button" id="pdf1">Exportar PDF</button><button class="btn small" type="button" id="exp1">Exportar arquivo</button><button class="btn small danger" type="button" id="del">Excluir caso</button></span></div>`;
  const save = () => { c.title = $("#ti").value.trim(); c.notes = $("#no").value; c.status = $("#st").value; c.updated = Date.now(); persist(); renderList(); $("#msg").textContent = "Salvo às " + new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); };
  let deb; ["ti","no"].forEach(id => $("#"+id).addEventListener("input", () => { clearTimeout(deb); deb = setTimeout(save, 600); }));
  $("#st").addEventListener("change", save);
  const ub = $("#upd-inc"); if (ub) ub.onclick = async () => {
    const inc = M.allIncidents().find(x => x.id === c.incident.id), msg = $("#upd-msg");
    if (!inc){ msg.textContent = "O incidente não existe mais."; return; }
    ub.disabled = true; msg.textContent = "Buscando…";
    try{
      const arts = await M.incidentCoverage(inc, 7, true), have = new Set(ev.map(x => x.url));
      const novas = arts.filter(a => a.url && !have.has(a.url)).slice(0, 10);
      novas.forEach(a => ev.push({kind:"link", label:a.title, url:a.url, desc:a.desc || "", img:a.img || "", note:`Nova matéria (${a.domain || "?"}) encontrada em ${new Date().toLocaleDateString("pt-BR")}`, at:Date.now()}));
      c.evidence = ev; c.lastFind = Date.now(); c.updated = Date.now(); persist(); renderList(); renderSheet();
      const m2 = $("#upd-msg"); if (m2) m2.textContent = novas.length ? `${novas.length} matéria(s) nova(s) adicionada(s) como prova.` : "Nenhuma matéria nova.";
    }catch(er){ msg.textContent = "Não consegui buscar: " + er.message; ub.disabled = false; }
  };
  $("#evf").onsubmit = e => { e.preventDefault(); clearTimeout(deb); save(); c.evidence = ev.concat([{kind:"link", label:$("#evu").value.trim(), url:$("#evu").value.trim(), note:$("#evn").value.trim(), at:Date.now()}]); c.updated = Date.now(); persist(); renderList(); renderSheet(); };
  $("#sheet").querySelectorAll("[data-ar]").forEach(b => b.onclick = async () => {
    const x = ev[+b.dataset.ar]; b.disabled = true; b.textContent = "…";
    window.open("https://web.archive.org/save/" + x.url, "_blank", "noopener");
    try {
      await new Promise(r => setTimeout(r, 8000));
      const d = await M.get("https://archive.org/wayback/available?url=" + encodeURIComponent(x.url), {timeout:20000});
      const sn = d && d.archived_snapshots && d.archived_snapshots.closest;
      if (sn && sn.url){ x.archive = sn.url.replace(/^http:/,"https:"); c.updated = Date.now(); persist(); renderSheet(); return; }
    } catch(e){}
    b.disabled = false; b.textContent = "Arquivar"; $("#msg").textContent = "Pedido enviado ao Wayback; clique de novo em alguns minutos para registrar o link.";
  });
  $("#sheet").querySelectorAll("[data-fix]").forEach(f => f.onsubmit = e => { e.preventDefault(); const x = ev[+f.dataset.fix]; const u = f.querySelector("input").value.trim(); if (!/^https?:/.test(u)) return; x.url = u; x.label = x.label || u; delete x.pull; c.updated = Date.now(); persist(); runPull(c, false); });
  $("#sheet").querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { ev.splice(+b.dataset.rm, 1); c.evidence = ev; c.updated = Date.now(); persist(); renderList(); renderSheet(); });
  const nz = t => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const ti = $("#to-inc"); if (ti) ti.onclick = () => {
    const title = ($("#ti").value.trim() || c.title || "").replace(/^Apurar:\s*/i, "");
    const STOPC = new Set("para como mais sobre apos entre contra desde pelo pela esta este isso essa esse uma com sem que nao sim mas foi sao ser tem de da do das dos em no na nos nas por".split(" "));
    const caps = new Set((title.match(/(?<!^)\b[A-ZÀ-Ú][\p{L}]{2,}/gu) || []).map(w => nz(w)));
    const tk = [...new Set(nz(title).replace(/[^\p{L}\p{N} ]/gu, " ").split(/\s+/).filter(w => w.length > 3 && !STOPC.has(w)))];
    const sc = w => w.length + (caps.has(w) ? 6 : 0) - (M.GENERIC.has(w) ? 5 : 0);
    const pick = tk.length <= 3 ? tk : tk.slice().sort((a, b) => sc(b) - sc(a)).slice(0, 3);
    if (!pick.length){ $("#pull-msg").textContent = "O título do caso está curto demais para virar busca. Escreva um título com o assunto."; return; }
    const q = pick.join(" ");
    const inc = {id:"my-" + Math.random().toString(36).slice(2, 8), name:title.slice(0, 70) || "Novo incidente", short:title.slice(0, 40), kind:"Acompanhamento geral", kindKey:"other", status:"ativo", color:"#5FD3A0", countries:[], query:q, cfg:{groups:pick.map(t => [t]), mode:"all", gq:q, dq:q}, caseId:c.id, autotune:true, source:{input:title.slice(0, 500)}};
    M.myIncidents.save(M.myIncidents.all().concat([inc]));
    c.incident = {id:inc.id, name:inc.name}; c.updated = Date.now(); persist();
    location.href = "incidentes.html#" + inc.id;
  };
  M.board.mount(c, $("#board"), {persist, readNew:() => runPull(c, false), find:findNews});
  renderPulled(c); M.inv.mount(c, $("#inv"), {persist, redraw:() => { renderSheet(); }});

  /* abas, estado do caso e botão único "Investigar" */
  const doneN = ev.filter(x => x.pull && !x.pull.err && !M.pull.bad(x.pull)).length, urlN = ev.filter(x => x.url).length;
  const newN = ev.filter(x => x.url && x.at > (c.seenAt || c.created) && /encontrada|Nova matéria/.test(x.note || "")).length;
  const ago = t => { const m = Math.round((Date.now() - t) / 60000); return m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} d`; };
  $("#cstat").innerHTML = urlN ? `<b>${urlN}</b> matéria(s) guardada(s) · <b>${doneN}</b> lida(s) aqui dentro${urlN > doneN ? ` · <b>${urlN - doneN}</b> ainda não lida(s)` : ""} · ${c.lastFind ? "última busca " + ago(c.lastFind) : "nunca buscou matérias"}${newN ? ` · <span class="bdg" style="background:#E4B03A;color:#222;padding:0 6px;border-radius:9px">${newN} nova(s)</span>` : ""}` : "Ainda sem matérias. Escreva a pergunta acima e clique em <b>Investigar</b>.";
  const TABS = [["quadro", "Quadro"], ["resumo", "Resumo"], ["invest", "Investigar"], ["midia", `Galeria e reportagens`], ["provas", `Notas e provas`]];
  if (!TABS.some(t => t[0] === tabSel)) tabSel = "quadro";
  const showTab = k => { tabSel = k; $("#sheet").querySelectorAll(".pane").forEach(p => p.hidden = p.dataset.pane !== k); $("#tabs").querySelectorAll("button").forEach(b => b.classList.toggle("on", b.dataset.t === k)); if (k === "provas" && newN){ c.seenAt = Date.now(); persist(); const bd = $("#tabs .bdg"); if (bd) bd.remove(); } window.dispatchEvent(new Event("resize")); };
  $("#tabs").innerHTML = TABS.map(([k, l]) => `<button type="button" data-t="${k}">${l}${k === "provas" ? ` (${ev.length})${newN ? `<span class="bdg">${newN} nova(s)</span>` : ""}` : ""}${k === "midia" ? ` (${doneN})` : ""}</button>`).join("");
  $("#tabs").querySelectorAll("button").forEach(b => b.onclick = () => showTab(b.dataset.t)); showTab(tabSel);
  $("#go-all").onclick = async () => { const b = $("#go-all"), m = $("#pull-msg"); b.disabled = true; try{ m.textContent = "Procurando matérias…"; await findNews(c, 30); if (cur === c.id){ renderList(); renderSheet(); } }catch(e){ if ($("#pull-msg")) $("#pull-msg").textContent = "Busca: " + e.message; } if (cur === c.id && (c.evidence || []).some(x => x.url)) await runPull(c, false); const b2 = $("#go-all"); if (b2) b2.disabled = false; };
  $("#pull-go").onclick = () => runPull(c, true);
  $("#pull-ai").onclick = async () => { const m = $("#pull-msg"); if (!(M.aiKey && M.aiKey())){ m.textContent = "Para o resumo com IA, salve sua chave da Anthropic em Incidentes (botão Sinopse com IA)."; return; }
    m.textContent = "Escrevendo o dossiê com IA…"; try{ c.aiBrief = await M.pull.aiBrief(c); c.updated = Date.now(); persist(); renderPulled(c); m.textContent = ""; }catch(e){ m.textContent = "Não consegui: " + e.message; } };
  if (!autoDone.has(c.id) && ev.some(x => x.url && (!x.pull || M.pull.bad(x.pull)))){ autoDone.add(c.id); runPull(c, false); }
  let armed = false;
  $("#del").onclick = () => {
    if (!armed){ armed = true; $("#del").textContent = "Confirmar exclusão"; setTimeout(() => { armed = false; const b = $("#del"); if (b) b.textContent = "Excluir caso"; }, 4000); return; }
    cases = cases.filter(x => x.id !== c.id); cur = cases[0]?.id || null; persist(); renderList(); renderSheet();
  };
  $("#exp1").onclick = () => { clearTimeout(deb); save(); download([c], `${c.code}.json`); };
  $("#pdf1").onclick = () => { clearTimeout(deb); save(); printCase(c); };
}
$("#new").onclick = () => {
  const c = {id: Math.random().toString(36).slice(2,10), code: M.cases.code(), title:"", notes:"", status:"aberto", evidence:[], created:Date.now(), updated:Date.now()};
  cases.unshift(c); cur = c.id; persist(); renderList(); renderSheet(); $("#ti").focus();
};
/* Relatório do caso para imprimir ou salvar em PDF */
function printCase(c){
  const w = window.open("", "_blank");
  if (!w){ $("#msg").textContent = "O navegador bloqueou a nova janela. Libere pop-ups para este site e tente de novo."; return; }
  const ev = c.evidence || [];
  const now = new Date().toLocaleString("pt-BR");
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(c.code)} · ${esc(c.title || "Caso")}</title>
  <style>
    @page{size:A4;margin:16mm 14mm}
    body{font:11pt/1.5 Georgia,"Times New Roman",serif;color:#111;margin:0}
    @media screen{body{max-width:820px;margin:28px auto;padding:0 20px}}
    header{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:2px solid #111;padding-bottom:8px;margin-bottom:16px}
    .brand{font:700 13pt Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase}
    .meta{font:9pt "Courier New",monospace;color:#444;text-align:right}
    h1{font:700 18pt/1.2 Arial,sans-serif;margin:0 0 6px}
    .status{display:inline-block;font:700 8.5pt Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;border:1.5px solid #111;padding:2px 6px;margin-bottom:14px}
    h2{font:700 10pt Arial,sans-serif;letter-spacing:.12em;text-transform:uppercase;margin:20px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}
    .notes{white-space:pre-wrap}
    table{width:100%;border-collapse:collapse;font-size:9.5pt}
    th{text-align:left;font:700 8pt Arial,sans-serif;text-transform:uppercase;letter-spacing:.06em;border-bottom:1.5px solid #111;padding:5px 4px}
    td{border-bottom:1px solid #ccc;padding:6px 4px;vertical-align:top;word-break:break-word}
    .hash{font:8pt "Courier New",monospace;color:#333}
    footer{margin-top:24px;font:8.5pt Arial,sans-serif;color:#555;border-top:1px solid #999;padding-top:6px}
  </style></head><body>
  <header><span class="brand">🌻 Clície · Caderno de casos</span><span class="meta">${esc(c.code)}<br>aberto em ${esc(new Date(c.created).toLocaleDateString("pt-BR"))}<br>gerado em ${esc(now)}</span></header>
  <h1>${esc(c.title || "Sem título")}</h1>
  <span class="status">${esc(stl(c.status))}</span>
  <h2>Notas da apuração</h2>
  <div class="notes">${esc(c.notes || "Sem notas.")}</div>
  ${(() => { const dg = M.pull.digest(c); return (c.aiBrief ? `<h2>Dossiê (IA, a partir das matérias lidas)</h2><div class="notes">${esc(c.aiBrief.text)}</div>` : "") + (dg ? `<h2>Resumo detalhado das matérias (${dg.n} lidas)</h2><ul>${dg.happened.map(x => `<li>${esc(x.s)} (${esc(x.site)})</li>`).join("")}</ul>${dg.nums.length ? `<p><b>Números citados:</b> ${dg.nums.map(n => esc(n.n)).join(" · ")}</p>` : ""}` : ""); })()}
    ${(c.claims || []).length ? `<h2>Alegações e vereditos</h2><table><thead><tr><th>Alegação</th><th style="width:20%">Veredito</th><th style="width:22%">Provas</th></tr></thead><tbody>${c.claims.map(cl => `<tr><td>${esc(cl.text)}${cl.note ? `<br><i>${esc(cl.note)}</i>` : ""}</td><td>${esc(({aberta:"Em análise", confirmada:"Confirmada", parcial:"Parcialmente verdadeira", sem_prova:"Sem prova", falsa:"Falsa ou enganosa"})[cl.verdict] || "")}<br>checklist ${(cl.sift || []).filter(Boolean).length}/5</td><td>${(cl.ev || []).map(i => "P" + String(i + 1).padStart(2, "0")).join(", ") || "—"}</td></tr>`).join("")}</tbody></table>` : ""}
  <h2>Provas (${ev.length})</h2>
  ${ev.length ? `<table><thead><tr><th style="width:9%">Nº</th><th style="width:12%">Tipo</th><th>Descrição e fonte</th><th style="width:17%">Registrada</th></tr></thead><tbody>
    ${ev.map((x,i) => `<tr><td>PROVA ${String(i+1).padStart(2,"0")}</td><td>${esc(x.kind||"link")}</td><td><b>${esc(x.label)}</b>${x.url && x.url !== x.label ? `<br>${esc(x.url)}` : ""}${x.note ? `<br>${esc(x.note)}` : ""}${x.hash ? `<br><span class="hash">SHA-256 ${esc(x.hash)}</span>` : ""}${x.pull && x.pull.hash ? `<br><span class="hash">SHA-256 do texto lido ${esc(x.pull.hash)}</span>` : ""}${x.archive ? `<br>Arquivo: ${esc(x.archive)}` : ""}</td><td>${esc(new Date(x.at).toLocaleString("pt-BR"))}</td></tr>`).join("")}
  </tbody></table>` : `<p>Nenhuma prova registrada.</p>`}
  <footer>Relatório gerado pela Clície a partir de fontes abertas. Os hashes SHA-256 permitem conferir se um arquivo é idêntico ao registrado.</footer>
  </body></html>`);
  w.document.close();
  setTimeout(() => { try{ w.focus(); w.print(); }catch(e){} }, 600); /* sem script dentro da janela: a política de segurança bloquearia */
}
function download(data, name){
  const blob = new Blob([JSON.stringify({app:"mesa-osint", v:1, cases:data}, null, 2)], {type:"application/json"});
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
}
$("#export").onclick = () => cases.length ? download(cases, `clicie-casos-${new Date().toISOString().slice(0,10)}.json`) : ($("#io-msg").textContent = "Nada para exportar ainda.");
$("#imp").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  try{
    const j = JSON.parse(await f.text());
    const inc = (j.cases || []).filter(c => c && typeof c === "object" && c.id && c.code).map(c => Object.assign(c, {id:String(c.id).replace(/[^\w-]/g, "").slice(0, 60), code:String(c.code).slice(0, 40)})).filter(c => c.id);
    let added = 0;
    for (const c of inc){ const i = cases.findIndex(x => x.id === c.id); if (i >= 0) cases[i] = c; else { cases.push(c); added++; } }
    persist(); renderList(); renderSheet();
    $("#io-msg").textContent = `${inc.length} caso(s) importado(s), ${added} novo(s).`;
  }catch(err){ $("#io-msg").textContent = "Arquivo inválido. Use um .json exportado pela Clície."; }
  e.target.value = "";
});
renderList(); renderSheet();
})();
