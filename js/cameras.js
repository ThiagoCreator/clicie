/* Câmeras públicas: lista fixa + busca no Windy (chave grátis) + câmeras salvas pelo usuário */
(function(){
"use strict";
const {esc} = M;

/* tipo "windy": player incorporável oficial. tipo "link": a transmissão abre no site de origem
   (as fontes não oferecem player para incorporar ou proíbem retransmissão). */
/* Só câmeras que tocam dentro da Clície (player oficial liberado para outros sites).
   Mais Goiás Play, CXTV e Clima Ao Vivo não liberam; as webcams do Windy de Av. 85,
   Aeroporto e vista geral de Goiânia estão com player restrito pelo dono. */
M.CAMS = [
 {id:"windy-1632771444", name:"Mirante do Morro do Mendanha", area:"Goiânia · Região Noroeste", addr:"Morro do Mendanha, Região Noroeste", ll:[-16.624,-49.352], approx:true,
  type:"windy", windy:"1632771444", source:"Windy · Dia Online"},
 {id:"yt-q1NR5q9tZd0", name:"Intel Cams · câmeras noturnas", area:"Tel Aviv · Teerã · sul do Líbano", addr:"Transmissão com várias câmeras", ll:[32.08,34.78], approx:true,
  type:"yt", yt:"q1NR5q9tZd0", url:"https://www.youtube.com/watch?v=q1NR5q9tZd0", source:"YouTube ao vivo"}
];

M.windyPlayer = id => `https://webcams.windy.com/webcams/public/embed/player/${encodeURIComponent(id)}/day`;

/* Câmeras do usuário */
M.myCams = {
  all(){ return M.store.get("mycams", []).filter(c => c.type === "windy"); },
  add(c){ const l = M.myCams.all(); l.push(c); M.store.set("mycams", l); },
  remove(id){ M.store.set("mycams", M.myCams.all().filter(c => c.id !== id)); }
};

/* Busca no Windy perto de um ponto (raio em km, máx. 250) */
M.windyNearby = async function(lat, lon, km){
  const key = M.store.get("layerOpts", {}).windyKey;
  if (!key) { const e = new Error("informe a chave grátis do Windy"); e.code = "nokey"; throw e; }
  const url = `https://api.windy.com/webcams/api/v3/webcams?nearby=${lat.toFixed(3)},${lon.toFixed(3)},${Math.min(250, Math.max(5, Math.round(km)))}&limit=50&include=location,images,player`;
  const d = await M.get(url, {headers:{"x-windy-api-key": key}});
  return (d.webcams || []).filter(w => !w.player || w.player.day || w.player.live || w.player.month).map(w => ({
    id: "windy-" + w.webcamId, name: w.title || ("Webcam " + w.webcamId),
    area: [w.location?.city, w.location?.region, w.location?.country].filter(Boolean).join(" · "),
    ll: [w.location?.latitude, w.location?.longitude], type: "windy", windy: String(w.webcamId),
    thumb: w.images?.current?.preview || w.images?.current?.thumbnail || "", source: "Windy",
    status: w.status
  })).filter(c => c.ll[0] != null);
};

/* Conteúdo do popup / cartão de uma câmera */

/* Câmeras abertas (fontes sem chave, as mesmas que o God's Eye View usa): TfL (Londres), Austin (TX), Caltrans (Califórnia),
   Fintraffic/Digitraffic (Finlândia) e Transport Department (Hong Kong). Imagens estáticas. Cada fonte falha sozinha;
   M.get tenta direto e, se o navegador bloquear, pelo proxy do site (_redirects). Cache só em memória (são milhares). */
M.openCamsStatus = {};
let openMem = null, openAt = 0, openBusy = null;
M.openCams = function(){
  if (openMem && Date.now() - openAt < 30*60e3) return Promise.resolve(openMem);
  if (openBusy) return openBusy;
  const num = v => { const n = parseFloat(v); return isFinite(n) ? n : null; };
  const J = (u, o) => M.get(u, Object.assign({timeout:25000}, o || {}));
  const jobs = {
    londres: async () => (await J("https://api.tfl.gov.uk/Place/Type/JamCam")).map(p => {
      const g = k => (p.additionalProperties || []).find(a => a.key === k)?.value;
      const img = g("imageUrl"); if (!img || g("available") === "false") return null;
      const vid = g("videoUrl");
      return {id:"tfl-" + p.id, type:"img", imgs:[img], vid:/^https:\/\//.test(vid || "") ? vid : null, name:p.commonName, area:"Londres, Reino Unido", ll:[num(p.lat), num(p.lon)], source:"TfL Open Data", credit:"Powered by TfL Open Data. Contains OS data © Crown copyright"};
    }),
    austin: async () => (await J("https://data.austintexas.gov/resource/b4k4-adkb.json?$limit=2000&camera_status=TURNED_ON")).map(r => {
      const c = r.location?.coordinates, img = r.screenshot_address; if (!c || !img) return null;
      return {id:"atx-" + (r.camera_id || r.id), type:"img", imgs:[img], name:(r.location_name || "Câmera").trim(), area:"Austin, Texas, EUA", ll:[num(c[1]), num(c[0])], source:"City of Austin Open Data", credit:"Dados: City of Austin Open Data"};
    }),
    california: async () => (await Promise.all(["03","04","07","11"].map(d => J(`https://cwwp2.dot.ca.gov/data/d${+d}/cctv/cctvStatusD${d}.json`).catch(() => ({data:[]}))))).flatMap(j => j.data || []).map(x => {
      const c = x.cctv || {}, lo = c.location || {}, img = c.imageData?.static?.currentImageURL; if (!img || c.inService === "false") return null;
      return {id:"cal-" + lo.district + "-" + c.index, type:"img", imgs:[img], name:lo.locationName || "Câmera", area:"Califórnia, EUA", ll:[num(lo.latitude), num(lo.longitude)], source:"Caltrans", credit:"Dados: Caltrans"};
    }),
    finlandia: async () => ((await J("https://tie.digitraffic.fi/api/weathercam/v1/stations")).features || []).map(f => {
      const pr = f.properties || {}, co = f.geometry?.coordinates || [];
      if (pr.collectionStatus && pr.collectionStatus !== "GATHERING") return null;
      const imgs = (pr.presets || []).filter(x => x.inCollection !== false).map(x => `https://weathercam.digitraffic.fi/${encodeURIComponent(x.id)}.jpg`);
      if (!imgs.length) return null;
      return {id:"fi-" + pr.id, type:"img", imgs, name:String(pr.name || pr.id).replace(/_/g, " "), area:"Finlândia", ll:[num(co[1]), num(co[0])], source:"Fintraffic / Digitraffic", credit:"Fonte: Fintraffic / digitraffic.fi, CC BY 4.0"};
    }),
    hongkong: async () => {
      const x = new DOMParser().parseFromString(await J("https://static.data.gov.hk/td/traffic-snapshot-images/code/Traffic_Camera_Locations_En.xml", {type:"text"}), "text/xml");
      return [...x.getElementsByTagName("image")].map(n => {
        const t = k => n.getElementsByTagName(k)[0]?.textContent?.trim() || "";
        const img = t("url"); if (!/^https:\/\//.test(img)) return null;
        return {id:"hk-" + t("key"), type:"img", imgs:[img], name:t("description").replace(/\s*\[[^\]]*\]$/, ""), area:`${t("district")}, Hong Kong`, ll:[num(t("latitude")), num(t("longitude"))], source:"Transport Department (HK)", credit:"Fonte: Transport Department, DATA.GOV.HK"};
      });
    }
  };
  openBusy = (async () => {
    const out = [];
    await Promise.all(Object.entries(jobs).map(async ([k, f]) => {
      try{ const l = (await f()).filter(c => c && c.ll[0] != null && c.ll[1] != null && /^https:\/\//.test(c.imgs[0])); out.push(...l); M.openCamsStatus[k] = l.length; }
      catch(e){ M.openCamsStatus[k] = "erro: " + (e.message || e); }
    }));
    if (out.length){ openMem = out; openAt = Date.now(); }
    openBusy = null; return out;
  })();
  return openBusy;
};
/* imagem estática com troca de vista (Finlândia tem várias por estação) */
M.camImgHTML = function(c){
  const imgs = c.imgs || [c.img], t = Math.floor(Date.now()/10000);
  const media = c.vid
    ? `<video src="${M.esc(c.vid)}" poster="${M.esc(imgs[0])}" autoplay muted loop playsinline controls preload="auto"></video>`
    : `<img src="${M.esc(imgs[0])}?t=${t}" data-live="${M.esc(imgs[0])}" alt="${M.esc(c.name)}" referrerpolicy="no-referrer">`;
  return `<div class="gyn-media camimg${c.vid ? " camvid" : ""}">${media}<span class="camimg-err">Imagem indisponível agora</span><span class="camimg-live">${c.vid ? "clipe recente" : "atualiza a cada 15 s"}</span>${!c.vid && imgs.length > 1 ? `<div class="camimg-views">${imgs.map((u, i) => `<button type="button" data-view="${M.esc(u)}" aria-pressed="${i === 0}">Vista ${i + 1}</button>`).join("")}</div>` : ""}</div>`;
};
/* "quase ao vivo": as fontes só publicam fotos; recarrega a foto visível a cada 15 s, trocando só quando a nova já baixou */
setInterval(() => {
  if (document.visibilityState !== "visible") return;
  document.querySelectorAll(".camimg:not(.broken) img[data-live]").forEach(img => {
    if (!img.isConnected || !img.offsetParent) return;
    const u = img.dataset.live + "?t=" + Date.now(), pre = new Image(); pre.referrerPolicy = "no-referrer";
    pre.onload = () => { if (img.isConnected && img.dataset.live && u.startsWith(img.dataset.live)) img.src = u; }; pre.src = u;
  });
}, 15000);
document.addEventListener("error", e => { const t = e.target; if (t && t.tagName === "IMG" && t.closest && t.closest(".camimg")) t.closest(".camimg").classList.add("broken"); }, true);
document.addEventListener("click", e => {
  const b = e.target.closest(".camimg-views [data-view]"); if (!b) return;
  const box = b.closest(".camimg"), img = box.querySelector("img");
  box.classList.remove("broken"); img.dataset.live = b.dataset.view; img.src = b.dataset.view + "?t=" + Date.now();
  box.querySelectorAll("[data-view]").forEach(x => x.setAttribute("aria-pressed", String(x === b)));
});
M.camHTML = function(c, size){
  const w = size === "big" ? "100%" : "300px", h = size === "big" ? "100%" : "170px";
  const head = `<h4>${esc(c.name)}</h4><div class="meta">${esc(c.area||"")}${c.approx ? " · posição aproximada" : ""} · ${esc(c.source||"")}</div>`;
  if (c.type === "img") return `<div class="pop">${head}${M.camImgHTML(c)}<p class="note" style="margin:4px 0 0">Imagem estática. ${esc(c.credit||"")}</p></div>`;
  if (c.type === "yt") return `<div class="pop">${head}<iframe src="https://www.youtube.com/embed/${encodeURIComponent(c.yt)}?autoplay=1&mute=1" title="${esc(c.name)}" style="width:${w};height:${h};min-height:170px;border:0;border-radius:4px;background:#000" allow="autoplay; encrypted-media" allowfullscreen loading="lazy"></iframe></div>`;
  if (c.type === "windy") return `<div class="pop">${head}<iframe src="${M.windyPlayer(c.windy)}" title="${esc(c.name)}" style="width:${w};height:${h};min-height:170px;border:0;border-radius:4px;background:#000" loading="lazy" allowfullscreen></iframe><div style="margin-top:6px"><a href="https://www.windy.com/webcams/${esc(c.windy)}" target="_blank" rel="noopener">Abrir no Windy</a></div></div>`;
  return `<div class="pop">${head}${c.thumb ? `<img src="${esc(c.thumb)}" alt="" style="width:100%;border-radius:4px;margin:4px 0">` : ""}<a class="btn small primary" style="margin-top:6px" href="${esc(c.url)}" target="_blank" rel="noopener">Abrir transmissão ao vivo</a><p class="note" style="margin:8px 0 0">A fonte não permite incorporar o vídeo; ele abre no site original.</p></div>`;
};
})();
