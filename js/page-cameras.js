/* Clície · script da página cameras.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const {esc, $} = M;
function card(c, opts = {}){
  const live = c.type === "windy";
  const media = live
    ? (opts.autoplay ? `<iframe src="${M.windyPlayer(c.windy)}" title="${esc(c.name)}" loading="lazy" allowfullscreen></iframe>`
                     : `${c.thumb ? `<img src="${esc(c.thumb)}" alt="">` : `<span class="ph">Toque em Ver para carregar</span>`}`)
    : `<span class="ph">Transmissão no site de origem<br>${esc(c.source||"")}</span>`;
  return `<article class="cam" data-id="${esc(c.id)}">
    <div class="media">${media}<span class="badge ${live?"on":""}">${live?"Player ao vivo":"Link externo"}</span></div>
    <div class="info"><div><b>${esc(c.name)}</b><span>${esc(c.area||"")} · ${esc(c.source||"")}</span></div></div>
    <div class="acts">${live ? `${opts.autoplay?"":`<button class="btn small primary" type="button" data-play="${esc(c.windy)}">Ver</button>`}<a class="btn small" href="https://www.windy.com/webcams/${esc(c.windy)}" target="_blank" rel="noopener">Windy</a>`
       : `<a class="btn small primary" href="${esc(c.url)}" target="_blank" rel="noopener">Abrir ao vivo</a>`}
      ${opts.removable ? `<button class="btn small danger" type="button" data-rm="${esc(c.id)}">Remover</button>` : ""}</div>
  </article>`;
}
document.addEventListener("click", e => {
  const p = e.target.closest("[data-play]");
  if (p){ const m = p.closest(".cam").querySelector(".media"); m.querySelector("img,.ph")?.remove(); m.insertAdjacentHTML("afterbegin", `<iframe src="${M.windyPlayer(p.dataset.play)}" title="Webcam" allowfullscreen></iframe>`); p.remove(); return; }
  const r = e.target.closest("[data-rm]");
  if (r){ M.myCams.remove(r.dataset.rm); renderMine(); }
});

$("#w-fixed").innerHTML = M.CAMS.map(c => card(c, {autoplay: c.type === "windy"})).join("");

const opts = M.store.get("layerOpts", {});
$("#wkey").value = opts.windyKey || "";
$("#wkey").addEventListener("change", e => { const o = M.store.get("layerOpts", {}); o.windyKey = e.target.value.trim(); M.store.set("layerOpts", o); $("#s-msg").textContent = o.windyKey ? "Chave salva." : "Chave removida."; });

$("#f-search").addEventListener("submit", async e => {
  e.preventDefault();
  const [lat, lon, km] = $("#place").value.split(",").map(Number);
  $("#s-msg").textContent = "Buscando…"; $("#w-search").innerHTML = "";
  try{
    const list = await M.windyNearby(lat, lon, km);
    $("#s-msg").textContent = list.length ? `${list.length} webcam${list.length>1?"s":""} encontrada${list.length>1?"s":""}. Toque em Ver para carregar o player.` : "Nenhuma webcam pública nessa região.";
    $("#w-search").innerHTML = list.map(c => card(c)).join("");
  }catch(err){
    $("#s-msg").textContent = err.code === "nokey" ? "Cole sua chave do Windy no quadro ao lado para buscar." : (err.code === 401 || err.code === 403 ? "O Windy recusou a chave. Confira se copiou inteira." : "Não foi possível buscar: " + err.message);
  }
});

function renderMine(){
  const l = M.myCams.all();
  $("#w-mine").innerHTML = l.length ? l.map(c => card(c, {removable:true})).join("") : `<p class="empty">Nenhuma câmera sua ainda.</p>`;
}
$("#f-add").addEventListener("submit", e => {
  e.preventDefault();
  const url = $("#a-url").value.trim(), name = $("#a-name").value.trim();
  const m = /windy\.com\/(?:[a-z-]+\/)?webcams\/(?:[^\d]*)(\d{6,})/i.exec(url) || /embed\/player\/(\d{6,})/.exec(url);
  const ll = $("#a-ll").value.split(",").map(s => parseFloat(s));
  if (!m){ $("#a-msg").textContent = "Esse link não tem player liberado. Use um link de câmera do Windy (windy.com/webcams/…)."; return; }
  const c = {id:"my-" + Math.random().toString(36).slice(2,8), name, area:"Minha câmera", source:"Windy",
    ll: ll.length === 2 && !ll.some(isNaN) ? ll : [null,null], type:"windy", windy:m[1], url};
  M.myCams.add(c);
  $("#a-msg").textContent = "Adicionada com player ao vivo." + (c.ll[0] == null ? " Informe lat, lon para ela aparecer no mapa." : "") + " Se o player mostrar \"não disponível\", o dono restringiu a câmera.";
  e.target.reset(); renderMine();
});
renderMine();
})();
