/* Casca comum: menu enxuto (o que é raro vai em "Mais") e o botão de QR code para levar a Clície ao celular */
(function(){
"use strict";
/* ---------- modo leitura: para quem só vai ler (sem editar, sem chaves, sem alertas) ---------- */
const qs = new URLSearchParams(location.search);
try{ if (qs.get("ver") === "1") sessionStorage.setItem("clicie-ro", "1"); if (qs.get("ver") === "0") sessionStorage.removeItem("clicie-ro"); }catch(e){}
let RO = false; try{ RO = sessionStorage.getItem("clicie-ro") === "1"; }catch(e){ RO = qs.get("ver") === "1"; }
if (qs.has("ver")){ qs.delete("ver"); const q = qs.toString(); try{ history.replaceState(null, "", location.pathname + (q ? "?" + q : "") + location.hash); }catch(e){} }
if (RO && window.M && M.store){
  document.documentElement.classList.add("ro");
  /* nada que o leitor mexer é gravado, exceto preferências de visualização */
  const OK = new Set(["incTheme", "dock", "synMode", "mapMode", "synSpin", "synWin", "lbOpen", "panelsOff", "tv", "rain", "layers", "layerOpts", "cmpLast"]);
  const set = M.store.set.bind(M.store); M.store.set = (k, v) => OK.has(k) ? set(k, v) : false;
  document.addEventListener("DOMContentLoaded", () => {}, {once:true});
  const bar = document.createElement("div"); bar.className = "ro-bar";
  bar.innerHTML = 'Modo leitura: só visualização. <a href="' + location.pathname + '?ver=0">Sair do modo leitura</a>';
  const tb = document.querySelector(".topbar"); if (tb) tb.after(bar);
  if (/casos\.html$/.test(location.pathname)) window.addEventListener("load", () => { const m = document.querySelector("main"); if (m) m.innerHTML = '<h1>Casos</h1><p class="lede">Casos são anotações pessoais de quem usa a Clície e não aparecem no modo leitura. <a href="sintese.html">Ir para a Síntese</a>.</p>'; });
}
const PRIMARY = ["index.html", "sintese.html", "incidentes.html", "casos.html"];
const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nav = document.querySelector(".topbar .nav");
if (nav && !nav.querySelector('a[href="sobre.html"]')){ const a = document.createElement("a"); a.href = "sobre.html"; a.textContent = "Sobre"; if (/sobre\.html$/.test(location.pathname)) a.setAttribute("aria-current", "page"); nav.appendChild(a); }
if (nav){
  const rest = [...nav.querySelectorAll("a")].filter(a => !PRIMARY.includes(a.getAttribute("href")));
  /* no celular o menu já é uma lista vertical: todas as páginas aparecem direto, sem o submenu "Mais" (que ficava cortado) */
  if (false && rest.length){
    const d = document.createElement("details"); d.className = "more";
    d.innerHTML = `<summary${rest.some(a => a.getAttribute("aria-current") === "page") ? ' aria-current="page"' : ""}>Mais</summary><div class="more-menu"></div>`;
    rest.forEach(a => d.querySelector(".more-menu").appendChild(a));
    nav.appendChild(d);
    document.addEventListener("click", e => { if (!d.contains(e.target)) d.open = false; });
    document.addEventListener("keydown", e => { if (e.key === "Escape") d.open = false; });
  }
}
function qrSvg(text){
  if (typeof qrcode !== "function") return "";
  const q = qrcode(0, "M"); q.addData(text); q.make();
  const n = q.getModuleCount(), m = 3; let p = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) p += `M${c + m},${r + m}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + m * 2} ${n + m * 2}" role="img" aria-label="QR code para ${esc(text)}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${p}" fill="#0A1016"/></svg>`;
}
let deferred = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; });
window.addEventListener("appinstalled", () => { deferred = null; });
if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost")){ window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {})); }
const host = document.querySelector(".topbar");
if (host){
  const btn = document.createElement("button"); btn.type = "button"; btn.className = "btn small qr-btn"; btn.setAttribute("aria-haspopup", "dialog"); btn.setAttribute("aria-expanded", "false"); btn.title = "Levar para o celular (QR code)";
  btn.innerHTML = '<span aria-hidden="true">📱</span><span class="qr-lab"> Celular</span>';
  const th = document.createElement("button"); th.type = "button"; th.className = "btn small theme-btn";
  const curTheme = () => document.documentElement.dataset.theme === "light" ? "light" : "dark";
  const paintTheme = () => { const l = curTheme() === "light"; th.innerHTML = l ? '<span aria-hidden="true">🌙</span>' : '<span aria-hidden="true">☀️</span>'; th.title = l ? "Mudar para o tema escuro" : "Mudar para o tema claro (girassol)"; th.setAttribute("aria-label", th.title);
    const mt = document.querySelector('meta[name="theme-color"]'); if (mt) mt.content = l ? "#FAF5E4" : "#0B0C10"; };
  th.onclick = () => { const n = curTheme() === "light" ? "dark" : "light"; document.documentElement.dataset.theme = n; M.store.set("theme", n); paintTheme(); window.dispatchEvent(new Event("themechange")); };
  paintTheme();
  const mb = document.createElement("button"); mb.type = "button"; mb.className = "btn small menu-btn"; mb.setAttribute("aria-label", "Menu"); mb.setAttribute("aria-expanded", "false"); mb.innerHTML = '<span aria-hidden="true">☰</span>';
  mb.onclick = () => { const o = host.classList.toggle("menu-open"); host.classList.remove("search-open"); mb.setAttribute("aria-expanded", o); };
  const sf = host.querySelector("#search"), sb = document.createElement("button"); sb.type = "button"; sb.className = "btn small search-btn"; sb.setAttribute("aria-label", "Buscar"); sb.innerHTML = '<span aria-hidden="true">🔍</span>';
  sb.onclick = () => { const o = host.classList.toggle("search-open"); host.classList.remove("menu-open"); if (o){ const i = host.querySelector("#q"); i && i.focus(); } };
  host.querySelectorAll(".nav a").forEach(a => a.addEventListener("click", () => host.classList.remove("menu-open")));
  const clock = host.querySelector(".clock"), tools = host.querySelector(".tb-tools");
  if (tools){ if (sf) tools.appendChild(sb); tools.appendChild(th); tools.appendChild(btn); tools.appendChild(mb); } else { host.insertBefore(th, clock || null); host.insertBefore(btn, clock || null); host.insertBefore(mb, clock || null); }
  const pop = document.createElement("div"); pop.className = "qr-pop"; pop.hidden = true; pop.setAttribute("role", "dialog"); pop.setAttribute("aria-label", "Levar para o celular");
  document.body.appendChild(pop);
  const site = () => location.origin + location.pathname.replace(/[^/]*$/, "");
  let readOnlyLink = false;
  function render(){
    const local = location.protocol === "file:" || /^(localhost|127\.|\[)/.test(location.hostname);
    let me = ""; try{ const t = JSON.parse(localStorage.getItem("mo:tg") || "null"); me = (t && t.me) || ""; }catch(e){}
    const page = site() + (location.pathname.split("/").pop() || "");
    const url = readOnlyLink ? page + "?ver=1" : page;
    pop.innerHTML = `<h3>Levar para o celular</h3>
      ${local ? `<p class="note">Este endereço só existe no seu computador. Depois de publicar o site na Netlify, o QR code leva ao endereço público.</p>` : `<div class="qr-box"><div class="qr">${qrSvg(url)}</div><div><b>Abrir esta página</b><small>${esc(url.replace(/^https?:\/\//, ""))}</small><button type="button" class="btn small" id="qr-copy">Copiar link</button></div></div>
      <label class="qr-ro"><input type="checkbox" id="qr-ro" ${readOnlyLink ? "checked" : ""}> Link só para leitura <small>(sem editar nem mexer em chaves e alertas)</small></label>`}
      ${me ? `<div class="qr-box"><div class="qr">${qrSvg("https://t.me/" + me)}</div><div><b>Receber alertas no Telegram</b><small>t.me/${esc(me)}</small></div></div>` : `<p class="note" style="margin-top:10px">Depois de configurar o bot do Telegram no Monitor, o QR dele aparece aqui para quem quiser receber os alertas.</p>`}
      <div class="qr-app">${deferred ? `<button type="button" class="btn small primary" id="qr-install">Instalar a Clície como app</button>` : `<p class="note" style="margin:0">Para instalar como app: no Android, menu do navegador › “Instalar app”; no iPhone, Compartilhar › “Adicionar à Tela de Início”.</p>`}</div>
      <p class="note" style="margin:8px 0 0">No celular, abra a câmera e aponte para o código.</p>`;
    const ro2 = pop.querySelector("#qr-ro"); if (ro2) ro2.onchange = () => { readOnlyLink = ro2.checked; render(); };
    const ins = pop.querySelector("#qr-install"); if (ins) ins.onclick = async () => { deferred.prompt(); try{ await deferred.userChoice; }catch(e){} deferred = null; render(); };
    const c = pop.querySelector("#qr-copy"); if (c) c.onclick = async () => { try{ await navigator.clipboard.writeText(url); c.textContent = "Copiado"; }catch(e){ c.textContent = "Copie da barra de endereço"; } };
  }
  const close = () => { pop.hidden = true; btn.setAttribute("aria-expanded", "false"); };
  btn.addEventListener("click", e => { e.stopPropagation(); if (!pop.hidden){ close(); return; } render(); pop.hidden = false; btn.setAttribute("aria-expanded", "true"); });
  document.addEventListener("click", e => { if (!pop.hidden && !pop.contains(e.target) && e.target !== btn) close(); });
  document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
}

/* ---------- rodapé de direitos autorais (a página do mapa usa a barra de status) ---------- */
(function(){
  if (!document.querySelector(".statusbar") && !document.querySelector(".site-cr")){
    const f = document.createElement("footer"); f.className = "site-cr";
    f.innerHTML = '<span class="cr-c">© 2026</span> <b class="cr-name">Thiago Creator</b><span class="cr-r">Todos os direitos reservados.</span><a href="sobre.html">Sobre e licenças</a>';
    document.body.appendChild(f);
  }
})();
})();
/* girassol acompanha a posição do Sol */
if (window.M && M.loadScript) M.loadScript("js/sol.js").catch(()=>{});
