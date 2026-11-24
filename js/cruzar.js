(function(){
"use strict";
const {esc, $} = M;

const SUB = ["ligacoes","comparar","dossie","sinais"];
function route(){
  const h = decodeURIComponent(location.hash.slice(1)), p = h.split(":");
  let main = "hoje", sub = "ligacoes", arg = "";
  if (p[0] === "cruzar"){ main = "cruzar"; if (SUB.includes(p[1])) sub = p[1]; arg = p.slice(2).join(":"); }
  else if (SUB.includes(p[0]) || p[0] === "conexoes"){ main = "cruzar"; sub = p[0] === "conexoes" ? "ligacoes" : p[0]; arg = p.slice(1).join(":"); }
  $("#v-hoje").hidden = main !== "hoje"; $("#v-cruzar").hidden = main !== "cruzar";
  document.querySelectorAll("#mtabs a").forEach(a => a.dataset.m === main ? a.setAttribute("aria-current","page") : a.removeAttribute("aria-current"));
  SUB.forEach(n => { $("#v-"+n).hidden = n !== sub; });
  document.querySelectorAll("#stabs a").forEach(a => a.dataset.v === sub ? a.setAttribute("aria-current","true") : a.removeAttribute("aria-current"));
  if (sub === "dossie" && arg && arg !== $("#d-q").value){ $("#d-q").value = arg; dossier(); }
  if (main === "cruzar") window.scrollTo({top:0});
}
addEventListener("hashchange", route);
/* ---------- Sinais ---------- */
const LVC = {alto:"#E5484D", elev:"#F2913D", mon:"#E8C547"};
let sigF = "all";
function renderSigs(){
  const log = M.signalPrune(), now = new Set(M.store.get("sigNow", []));
  const rules = [...new Set(Object.values(log).map(s => s.rule))];
  $("#sig-f").innerHTML = [["all","Todos"],["now","Ativos agora"], ...rules.map(r => [r, r])].map(([k,l]) => `<button type="button" class="chip" data-f="${esc(k)}" aria-pressed="${sigF===k}">${esc(l)}</button>`).join("");
  const items = Object.entries(log).filter(([id, s]) => sigF === "all" || (sigF === "now" ? now.has(id) : s.rule === sigF)).sort((a,b) => b[1].last - a[1].last);
  $("#sig-list").innerHTML = items.length ? items.map(([id, s]) => `<div class="sig" style="--lv:${LVC[s.level]}"><span class="bar"></span><div>
    <span class="rule">${esc(s.rule)} · ${s.level === "alto" ? "forte" : s.level === "elev" ? "moderado" : "fraco"}${now.has(id) ? " · ativo agora" : " · não se repetiu desde a última verificação"}</span><b>${esc(s.title)}</b><span class="note">${esc(s.why || "")}</span>
    <ul>${(s.ev||[]).map(e => `<li><span class="src">${esc(e.src)}</span>${e.url ? `<a href="${esc(e.url)}" ${/^https?:/.test(e.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(e.text)}</a>` : esc(e.text)}</li>`).join("")}</ul>
    <div class="meta">detectado ${esc(M.fmtDT(s.first))} · visto por último ${esc(M.fmtDT(s.last))} · <a href="#cruzar:dossie:${encodeURIComponent(s.q || "")}">abrir dossiê</a></div></div></div>`).join("")
    : `<p class="empty">Nenhum sinal registrado ainda. Abra o <a href="index.html">Monitor</a> e deixe-o carregar as fontes: os sinais aparecem quando duas ou mais fontes independentes concordam.</p>`;
}
$("#sig-f").addEventListener("click", e => { const b = e.target.closest("[data-f]"); if (!b) return; sigF = b.dataset.f; renderSigs(); });

/* ---------- Comparar ---------- */
const TYPES = {
  news:["Notícias sobre um termo (GDELT)", "Termo ou expressão, ex.: Hormuz, \"Mercado Bitcoin\"", "Matérias por dia em todo o mundo."],
  wiki:["Leituras de um artigo da Wikipédia PT", "Título exato do artigo, ex.: Dólar dos Estados Unidos", "Proxy de interesse do público."],
  wikien:["Leituras de um artigo da Wikipedia EN", "Exact article title, ex.: Strait of Hormuz", "Proxy de interesse global."],
  price:["Cotação ou índice", "USD-BRL, EUR-BRL, BTC-BRL, ^BVSP, BZ=F (Brent), CL=F, GC=F (ouro), ^GSPC, PETR4.SA…", "Fechamento diário."]
};
["a","b"].forEach(s => { $("#"+s+"-type").innerHTML = Object.entries(TYPES).map(([k,[n]]) => `<option value="${k}">${esc(n)}</option>`).join(""); });
function hint(s){ const t = TYPES[$("#"+s+"-type").value]; $("#"+s+"-q").placeholder = t[1]; $("#"+s+"-hint").textContent = t[2]; }
["a","b"].forEach(s => { $("#"+s+"-type").onchange = () => hint(s); hint(s); });
const PRESETS = [
  ["Dólar × notícias de economia", "news", 'Brasil (economia OR dólar OR juros OR inflação)', "price", "USD-BRL"],
  ["Juros (Selic) × Ibovespa", "news", "Selic OR Copom", "price", "^BVSP"],
  ["Petrobras × ação PETR4", "news", "Petrobras", "price", "PETR4.SA"],
  ["Petróleo × notícias de guerra", "news", "guerra OR Irã OR Ormuz", "price", "BZ=F"],
  ["Tarifas de Trump × dólar", "news", "Brazil tariffs Trump", "price", "USD-BRL"],
  ["Bitcoin × notícias de cripto", "news", "Bitcoin", "price", "BTC-BRL"],
  ["Dengue: notícias × buscas na Wikipédia", "news", "dengue", "wiki", "Dengue"],
  ["Ouro × notícias de incerteza", "news", "guerra OR crise OR tarifas", "price", "GC=F"]
];
$("#presets").innerHTML = PRESETS.map((p, i) => `<button type="button" class="chip" data-p="${i}">${esc(p[0])}</button>`).join("");
$("#presets").addEventListener("click", e => { const b = e.target.closest("[data-p]"); if (!b) return; const [, at, aq, bt, bq] = PRESETS[+b.dataset.p]; $("#a-type").value = at; $("#a-q").value = aq; $("#b-type").value = bt; $("#b-q").value = bq; hint("a"); hint("b"); compare(); });

async function getSeries(type, q){
  if (type === "news") return M.series.news(q, 30);
  if (type === "wiki") return M.series.wiki(q, "pt", 30);
  if (type === "wikien") return M.series.wiki(q, "en", 30);
  return M.series.price(q.trim().toUpperCase().replace(/^([A-Z]{3})BRL$/, "$1-BRL"), 30);
}
function pearson(x, y){
  const n = x.length; if (n < 5) return null;
  const mx = x.reduce((a,b) => a+b, 0)/n, my = y.reduce((a,b) => a+b, 0)/n;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < n; i++){ sxy += (x[i]-mx)*(y[i]-my); sx += (x[i]-mx)**2; sy += (y[i]-my)**2; }
  return sx && sy ? sxy / Math.sqrt(sx*sy) : null;
}
const diff = a => a.slice(1).map((v, i) => v - a[i]);
async function compare(){
  const at = $("#a-type").value, aq = $("#a-q").value.trim(), bt = $("#b-type").value, bq = $("#b-q").value.trim();
  if (!aq || !bq){ $("#cmp-msg").textContent = "Preencha as duas séries."; return; }
  $("#cmp-msg").textContent = "Buscando séries…"; $("#cmp-out").innerHTML = "";
  let A, B;
  try{ A = await getSeries(at, aq); }catch(e){ $("#cmp-msg").textContent = "Série A não carregou: " + e.message; return; }
  if (at === "news" && bt === "news") await new Promise(r => setTimeout(r, 5500)); /* limite do GDELT */
  try{ B = await getSeries(bt, bq); }catch(e){ $("#cmp-msg").textContent = "Série B não carregou: " + e.message; return; }
  const mb = Object.fromEntries(B.map(p => [p.d, p.v]));
  /* preços não têm fim de semana: alinha pelas datas em comum */
  const common = A.filter(p => mb[p.d] != null).map(p => ({d:p.d, a:p.v, b:mb[p.d]}));
  if (common.length < 8){ $("#cmp-msg").textContent = `Só ${common.length} dias em comum; é pouco para comparar. Tente outro termo ou ativo.`; return; }
  $("#cmp-msg").textContent = "";
  const xa = common.map(p => p.a), xb = common.map(p => p.b);
  const priceB = bt === "price", priceA = at === "price";
  /* para preço usa a variação diária; para contagem, o nível */
  const sa = priceA ? diff(xa) : xa.slice(1), sb = priceB ? diff(xb) : xb.slice(1);
  const r0 = pearson(sa, sb);
  let best = {lag:0, r:r0};
  for (let L = 1; L <= 5; L++){
    const rA = pearson(sa.slice(0, -L), sb.slice(L)); /* A antecede B */
    const rB = pearson(sa.slice(L), sb.slice(0, -L)); /* B antecede A */
    if (rA != null && Math.abs(rA) > Math.abs(best.r ?? 0) + .05) best = {lag:L, r:rA};
    if (rB != null && Math.abs(rB) > Math.abs(best.r ?? 0) + .05) best = {lag:-L, r:rB};
  }
  const force = r => { const a = Math.abs(r ?? 0); return a >= .7 ? "forte" : a >= .4 ? "moderada" : a >= .2 ? "fraca" : "praticamente nenhuma"; };
  const dir = r => (r ?? 0) >= 0 ? "andam juntas" : "andam em sentidos opostos";
  const nameA = aq, nameB = bq;
  const W = 760, H = 260, pl = 46, pr = 46, pt = 14, pb = 28;
  const scale = arr => { const mn = Math.min(...arr), mx = Math.max(...arr); return v => pt + (H - pt - pb) * (1 - (v - mn) / ((mx - mn) || 1)); };
  const ya = scale(xa), yb = scale(xb), xs = i => pl + i * (W - pl - pr) / (common.length - 1);
  const path = (arr, y) => arr.map((v, i) => `${i ? "L" : "M"}${xs(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const fmt = v => Math.abs(v) >= 1000 ? Math.round(v).toLocaleString("pt-BR") : v.toLocaleString("pt-BR", {maximumFractionDigits: v < 10 ? 3 : 1});
  const ticks = [0, Math.floor(common.length/2), common.length-1];
  const svg = `<svg class="cmpchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Séries A e B">
    ${[0,.5,1].map(f => `<line x1="${pl}" x2="${W-pr}" y1="${pt + (H-pt-pb)*f}" y2="${pt + (H-pt-pb)*f}" stroke="var(--line)"/>`).join("")}
    <path d="${path(xa, ya)}" fill="none" stroke="#7FB8F0" stroke-width="2"/>
    <path d="${path(xb, yb)}" fill="none" stroke="#F2B53A" stroke-width="2"/>
    <text x="4" y="${pt+8}" fill="#7FB8F0" font-size="10" font-family="JetBrains Mono, monospace">${fmt(Math.max(...xa))}</text>
    <text x="4" y="${H-pb}" fill="#7FB8F0" font-size="10" font-family="JetBrains Mono, monospace">${fmt(Math.min(...xa))}</text>
    <text x="${W-4}" y="${pt+8}" text-anchor="end" fill="#F2B53A" font-size="10" font-family="JetBrains Mono, monospace">${fmt(Math.max(...xb))}</text>
    <text x="${W-4}" y="${H-pb}" text-anchor="end" fill="#F2B53A" font-size="10" font-family="JetBrains Mono, monospace">${fmt(Math.min(...xb))}</text>
    ${ticks.map(i => `<text x="${xs(i)}" y="${H-8}" text-anchor="${i===0?"start":i===common.length-1?"end":"middle"}" fill="var(--muted)" font-size="10" font-family="JetBrains Mono, monospace">${common[i].d.slice(8,10)}/${common[i].d.slice(5,7)}</text>`).join("")}
  </svg>`;
  const lagTxt = best.lag === 0 ? "A relação é mais forte no mesmo dia." : best.lag > 0 ? `A relação fica mais forte quando A vem ${best.lag} dia(s) antes de B: A pode antecipar B.` : `A relação fica mais forte quando B vem ${-best.lag} dia(s) antes de A: B pode antecipar A.`;
  $("#cmp-out").innerHTML = `<div class="result">
    <div class="card"><div class="row" style="gap:16px;margin-bottom:6px"><span class="label" style="color:#7FB8F0">A · ${esc(nameA)}</span><span class="label" style="color:#F2B53A">B · ${esc(nameB)}</span></div>${svg}
      <p class="note" style="margin:6px 0 0">Cada linha tem a própria escala (A à esquerda, B à direita). ${common.length} dias em comum.</p></div>
    <div class="card"><span class="label">Correlação${priceA || priceB ? " (variações diárias)" : ""}</span>
      <div class="big" style="margin:6px 0">${r0 == null ? "–" : r0.toFixed(2)}</div>
      <p class="verdict">Relação <b>${force(r0)}</b>${Math.abs(r0 ?? 0) >= .2 ? `: as séries ${dir(r0)}` : ""}.</p>
      ${best.lag !== 0 ? `<p class="verdict">Com defasagem: <b>${best.r.toFixed(2)}</b>. ${esc(lagTxt)}</p>` : `<p class="verdict">${esc(lagTxt)}</p>`}
      <p class="note">Escala de −1 a 1. Acima de 0,4 vale investigar; abaixo de 0,2 é ruído. Coincidência no tempo não prova que uma coisa causou a outra.</p>
      <button class="btn small" type="button" id="cmp-case">Registrar no caso</button> <span class="note" id="cmp-cm"></span></div></div>`;
  $("#cmp-case").onclick = () => {
    const l = M.cases.all(); if (!l.length){ $("#cmp-cm").textContent = "Crie um caso em Casos primeiro."; return; }
    const n = M.cases.addEvidence(l[0].id, {kind:"cruzamento", label:`${nameA} × ${nameB}`, note:`correlação ${r0?.toFixed(2)} em ${common.length} dias; ${lagTxt}`});
    $("#cmp-cm").textContent = n ? `Registrado em ${l[0].code}.` : "Não salvou.";
  };
}
$("#go").onclick = compare;

/* ---------- Dossiê ---------- */
const dcard = (id, t) => `<div class="card" id="${id}"><h2>${t} <span class="state">carregando…</span></h2><div class="body"></div></div>`;
const dfill = (id, html, st) => { const c = $("#"+id); if (!c) return; c.querySelector(".state").textContent = st || ""; c.querySelector(".body").innerHTML = html; };
const spark = (pts, color) => { if (!pts.length) return ""; const W = 300, H = 70, mx = Math.max(...pts.map(p => p.v)), mn = Math.min(...pts.map(p => p.v)); const d = pts.map((p, i) => `${i ? "L" : "M"}${(i*(W-4)/Math.max(1, pts.length-1) + 2).toFixed(1)},${(H - 4 - (H-8)*(p.v-mn)/((mx-mn)||1)).toFixed(1)}`).join(""); return `<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Série 30 dias"><path d="${d}" fill="none" stroke="${color}" stroke-width="2"/></svg>`; };
let dRun = 0;
async function dossier(){
  const q = $("#d-q").value.trim(); if (!q) return;
  const run = ++dRun;
  history.replaceState(null, "", "#cruzar:dossie:" + encodeURIComponent(q));
  const cnpj = $("#d-cnpj").value.replace(/\D/g, ""), tk = $("#d-tk").value.trim().toUpperCase();
  $("#d-out").innerHTML = `<div class="dgrid">${dcard("d-wiki","Quem é")}${dcard("d-news","Na imprensa · 30 dias")}${dcard("d-att","Atenção do público")}${dcard("d-cyber","Ciber")}${tk ? dcard("d-stock","Bolsa") : ""}${cnpj.length === 14 ? dcard("d-cnpj","Cadastro (CNPJ)") : ""}${dcard("d-qd","Diário Oficial de Goiânia")}${dcard("d-inc","Na Clície")}</div>`;
  const nq = /\s/.test(q) && !/["()]/.test(q) ? `"${q}"` : q;

  /* Wikipédia */
  (async () => {
    for (const lang of ["pt","en"]){
      try{
        const j = await M.get(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(q.replace(/ /g,"_"))}`);
        if (j.type === "disambiguation" || !j.extract) continue;
        const views = await M.series.wiki(j.titles?.canonical || q, lang, 30).catch(() => []);
        const last7 = views.slice(-7).reduce((a,b) => a + b.v, 0), prev7 = views.slice(-14,-7).reduce((a,b) => a + b.v, 0);
        dfill("d-wiki", `<div class="wsum">${j.thumbnail ? `<img src="${esc(j.thumbnail.source)}" alt="">` : ""}<div><b>${esc(j.title)}</b><p style="margin:4px 0;font-size:13.5px">${esc(j.extract.slice(0, 420))}${j.extract.length > 420 ? "…" : ""}</p><a href="${esc(j.content_urls?.desktop?.page)}" target="_blank" rel="noopener">Wikipédia (${lang})</a></div></div>
          ${views.length ? `<span class="label" style="display:block;margin-top:10px">Leituras por dia</span>${spark(views, "#E879F9")}<p class="note">Últimos 7 dias: ${last7.toLocaleString("pt-BR")} leituras${prev7 ? ` (${last7 >= prev7 ? "+" : ""}${Math.round((last7/prev7 - 1)*100)}% vs semana anterior)` : ""}.</p>` : ""}`);
        return;
      }catch(e){}
    }
    dfill("d-wiki", `<p class="note">Sem artigo com esse nome exato na Wikipédia.</p>`);
  })();

  /* Imprensa: linha do tempo + manchetes */
  (async () => {
    try{
      const tl = await M.series.news(nq, 30);
      await new Promise(r => setTimeout(r, 5500));
      if (run !== dRun) return;
      const arts = await M.incidentCoverage({id:"dos:" + q, query:nq, facts:true});
      const total = tl.reduce((a,b) => a + b.v, 0);
      const avg = total / Math.max(1, tl.length), last = tl[tl.length-1]?.v || 0;
      const peak = tl.reduce((m, p) => p.v > (m?.v ?? -1) ? p : m, null);
      dfill("d-news", `${spark(tl, "#4CC6E3")}<p class="note">${total.toLocaleString("pt-BR")} matérias em 30 dias · média ${avg.toFixed(0)}/dia · pico ${peak ? `${peak.d.slice(8,10)}/${peak.d.slice(5,7)} (${peak.v})` : "–"}${last > avg*2 && last > 5 ? ` · <b style="color:var(--gold)">hoje acima de 2× a média</b>` : ""}.</p>
        <ul class="list">${arts.slice(0, 8).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(a.domain)} · ${esc(M.fmtDT(a.t))}</small></li>`).join("") || `<li class="note">Sem matérias na última semana.</li>`}</ul>`);
    }catch(e){ dfill("d-news", "", "não carregou: " + e.message); }
  })();

  /* Atenção: Google em alta, Wikipédia mais lida, Bluesky */
  (async () => {
    const N = M.norm(q); const rows = [];
    const g = await M.trends.google("BR").catch(() => []); const gh = g.filter(t => M.norm(t.title).includes(N) || N.includes(M.norm(t.title)));
    gh.forEach(t => rows.push(`<li><span class="tag">Google</span> “${esc(t.title)}” em alta no Brasil · ${esc(t.traffic)}</li>`));
    for (const lang of ["pt","en"]){ const w = await M.trends.wiki(lang).catch(() => ({arts:[]})); w.arts.filter(a => M.norm(a.title).includes(N)).forEach(a => rows.push(`<li><span class="tag">Wikipédia ${lang}</span> ${esc(a.title)} entre os mais lidos · ${a.views.toLocaleString("pt-BR")}</li>`)); }
    const b = await M.trends.bsky().catch(() => []); b.filter(t => M.norm(t.title).includes(N)).forEach(t => rows.push(`<li><span class="tag">Bluesky</span> ${esc(t.title)}</li>`));
    dfill("d-att", rows.length ? `<ul class="list">${rows.join("")}</ul>` : `<p class="note">Não aparece entre os assuntos em alta agora (Google Brasil, Wikipédia e Bluesky).</p>`);
  })();

  /* Ciber */
  (async () => {
    const out = [];
    try{
      const v = await M.get(`https://api.ransomware.live/v2/searchvictims/${encodeURIComponent(q)}`, {timeout:20000});
      (Array.isArray(v) ? v : []).slice(0, 8).forEach(x => out.push(`<li><b>${esc(x.victim || x.post_title || "")}</b><small>grupo ${esc(x.group || x.group_name || "?")} · ${esc(String(x.discovered || x.attackdate || "").slice(0,10))} · ${esc(x.country || "")}</small></li>`));
    }catch(e){
      const r = await M.get("https://api.ransomware.live/v2/recentvictims").catch(() => []);
      (Array.isArray(r) ? r : []).filter(x => M.norm(x.victim || x.post_title).includes(M.norm(q))).slice(0, 8).forEach(x => out.push(`<li><b>${esc(x.victim || x.post_title)}</b><small>grupo ${esc(x.group)} · ${esc(String(x.discovered || "").slice(0,10))}</small></li>`));
    }
    const kw = M.store.get("kwHits", []).filter(h => M.norm(h.title).includes(M.norm(q))).slice(0, 4);
    dfill("d-cyber", `${out.length ? `<span class="label">Listada por grupos de ransomware</span><ul class="list">${out.join("")}</ul>` : `<p class="note">Não aparece nas vítimas publicadas por grupos de ransomware (ransomware.live).</p>`}
      ${kw.length ? `<span class="label" style="display:block;margin-top:8px">Nos seus alertas</span><ul class="list">${kw.map(h => `<li><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a></li>`).join("")}</ul>` : ""}`);
  })();

  /* Bolsa */
  if (tk) (async () => {
    const sym = /\.|=|\^/.test(tk) ? tk : (/\d$/.test(tk) ? tk + ".SA" : tk);
    try{
      const s = await M.series.price(sym, 30);
      const f = s[0]?.v, l = s[s.length-1]?.v;
      dfill("d-stock", `${spark(s, "#5FD3A0")}<p class="note">${esc(sym)}: ${l?.toLocaleString("pt-BR",{maximumFractionDigits:2})} · ${f ? `${l >= f ? "+" : ""}${((l/f - 1)*100).toFixed(1)}% em 30 dias` : ""}. Use <a href="#comparar">Comparar séries</a> para cruzar com as notícias.</p>`);
    }catch(e){ dfill("d-stock", "", "não carregou: " + e.message); }
  })();

  /* CNPJ: só dados da empresa (sem quadro de sócios) */
  if (cnpj.length === 14) (async () => {
    try{
      const c = await M.get(`https://brasilapi.com.br/api/cnpj/v1/${cnpj}`);
      dfill("d-cnpj", `<dl class="kv"><dt>Razão social</dt><dd>${esc(c.razao_social)}</dd><dt>Nome fantasia</dt><dd>${esc(c.nome_fantasia || "–")}</dd><dt>Situação</dt><dd>${esc(c.descricao_situacao_cadastral)}</dd><dt>Atividade</dt><dd>${esc(c.cnae_fiscal_descricao)}</dd><dt>Cidade</dt><dd>${esc(c.municipio)}/${esc(c.uf)}</dd><dt>Abertura</dt><dd>${esc(c.data_inicio_atividade)}</dd><dt>Porte</dt><dd>${esc(c.porte || "–")}</dd></dl>
        <div class="links" style="margin-top:8px"><a class="btn small" href="https://portaldatransparencia.gov.br/pessoa-juridica/${cnpj}" target="_blank" rel="noopener">Contratos federais</a><a class="btn small" href="https://pncp.gov.br/app/contratos?q=${cnpj}" target="_blank" rel="noopener">PNCP</a></div>`);
    }catch(e){ dfill("d-cnpj", "", "não carregou: " + e.message); }
  })();

  /* Diário Oficial de Goiânia (Querido Diário) */
  (async () => {
    try{
      const j = await M.get(`https://queridodiario.ok.org.br/api/gazettes?querystring=${encodeURIComponent(nq)}&territory_ids=5208707&size=8&sort_by=descending_date&excerpt_size=220&number_of_excerpts=1`, {timeout:20000});
      const g = j.gazettes || [];
      dfill("d-qd", g.length ? `<p class="note">${(j.total_gazettes || g.length).toLocaleString("pt-BR")} edições citam o termo.</p><ul class="list">${g.map(x => `<li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.date)} · ${esc(x.territory_name)}</a><small>${esc((x.excerpts || [])[0] || "").slice(0, 220)}</small></li>`).join("")}</ul>` : `<p class="note">Nenhuma menção no Diário Oficial de Goiânia.</p>`);
    }catch(e){ dfill("d-qd", `<a class="btn small" href="https://queridodiario.ok.org.br/pesquisa?termo=${encodeURIComponent(q)}" target="_blank" rel="noopener">Buscar no Querido Diário</a>`, "busca direta indisponível"); }
  })();

  /* Na Clície: incidentes, casos e sinais */
  (() => {
    const N = M.norm(q);
    const inc = M.allIncidents().filter(i => M.norm(i.name + " " + i.query).includes(N));
    const cases = M.cases.all().filter(c => M.norm(c.title + " " + c.notes).includes(N));
    const sig = Object.values(M.store.get("sigLog", {})).filter(s => M.norm(s.title + " " + (s.q||"")).includes(N));
    dfill("d-inc", `<ul class="list">${inc.map(i => `<li><a href="incidentes.html#${esc(i.id)}">Incidente: ${esc(i.name)}</a></li>`).join("")}${cases.map(c => `<li><a href="casos.html">Caso ${esc(c.code)}: ${esc(c.title)}</a></li>`).join("")}${sig.map(s => `<li>Sinal: ${esc(s.title)}<small>${esc(M.fmtDT(s.last))}</small></li>`).join("")}</ul>
      ${!inc.length ? `<button class="btn small primary" type="button" id="d-follow">Acompanhar como incidente</button>` : ""}${!inc.length && !cases.length && !sig.length ? `<p class="note">Nada ligado a esse nome na Clície ainda.</p>` : ""}`);
    const f = $("#d-follow"); if (f) f.onclick = () => {
      const i = {id:"my-" + Math.random().toString(36).slice(2,8), name:q, short:q, kind:"Acompanhamento geral", kindKey:"other", status:"ativo", color:"#5FD3A0", countries:[], query:nq, alertTerm:q, wallets:false, fresh:true};
      M.myIncidents.save(M.myIncidents.all().concat([i])); location.href = "incidentes.html#" + i.id;
    };
  })();
}
$("#d-form").addEventListener("submit", e => { e.preventDefault(); dossier(); });


/* ---------- Ligações (alimentadas pela Síntese) ---------- */
const S = M.synth, SRC = {economia:"mercado", "mídia":"políticos na mídia", "câmara":"Câmara", trends:"em alta no Google", "notícias":"notícias"};
M.cruzar = {};
M.cruzar.render = function(ctx){
  const b = ctx.brief, conn = ctx.conn || [];
  $("#cx-conn").innerHTML = conn.length ? conn.slice(0, 8).map(g => `<div class="pn-cx"><span class="w">${esc(g.words.join(" · "))}</span> ${g.srcs.map(s => `<span class="s">${esc(SRC[s] || s)}</span>`).join("")}<ul>${g.docs.slice(0, 5).map(d => `<li>${d.url ? `<a href="${esc(d.url)}" target="_blank" rel="noopener">${esc(d.title.slice(0, 160))}</a>` : esc(d.title.slice(0, 160))} <span class="stag">${esc(SRC[d.src] || d.src)}</span></li>`).join("")}</ul></div>`).join("")
    : `<p class="empty">Nada aparece em mais de um lugar por enquanto. Volte depois que a Síntese terminar de carregar.</p>`;
  if (!b){ return; }
  $("#cx-pairs").innerHTML = b.links.length ? b.links.slice(0, 6).map(l => `<div class="sig" style="--lv:#7FB8F0"><span class="bar"></span><div><span class="rule">${l.n} manchetes em comum</span><b>${esc(l.a.short || l.a.name)} ↔ ${esc(l.b.short || l.b.name)}</b>
      <ul>${l.shared.slice(0, 3).map(a => `<li><span class="src">${esc(a.domain || "")}</span><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a></li>`).join("")}</ul></div></div>`).join("")
    : `<p class="empty">Nenhuma manchete junta dois assuntos agora.</p>`;
  $("#cx-names").innerHTML = b.names.length ? b.names.map(n => `<span class="chip" style="cursor:default" title="${esc(n.fronts.join(" · "))}">${esc(n.name)} · ${n.fronts.length} assuntos</span>`).join(" ") : `<p class="empty">Ainda não há nomes repetidos em vários assuntos.</p>`;
  $("#cx-mk").innerHTML = b.market.length ? b.market.map(m => `<div style="border-top:1px solid var(--line);padding:10px 0"><b>${esc(m.n)}</b> <span class="note">${esc(M.fmtMkt(m.q))}${m.pct != null ? ` · ${m.pct >= 0 ? "+" : ""}${m.pct.toFixed(2).replace(".", ",")}% hoje` : ""}</span><br><span class="note">${esc(m.why)}.</span>
      <div class="presets" style="margin:8px 0 0">${m.fronts.map(i => `<button type="button" class="chip" data-cx="${esc(i.id)}|${esc(m.k)}">${esc(i.short || i.name)} × ${esc(m.n)}</button>`).join("")}</div></div>`).join("") + `<p class="note" style="margin-top:8px">Coincidência não é prova de causa.</p>` : `<p class="empty">Nenhum assunto com notícias hoje está ligado a um ativo de mercado agora.</p>`;
};
$("#cx-mk").addEventListener("click", e => {
  const bt = e.target.closest("[data-cx]"); if (!bt) return;
  const [id, k] = bt.dataset.cx.split("|"); const inc = M.synthFronts().concat(M.allIncidents()).find(x => x.id === id); if (!inc) return;
  const [at, aq, bt2, bq] = S.cmpPreset(inc, S.sym(k));
  $("#a-type").value = at; $("#a-q").value = aq; $("#b-type").value = bt2; $("#b-q").value = bq; hint("a"); hint("b");
  location.hash = "cruzar:comparar"; compare();
});

renderSigs(); route();
})();
