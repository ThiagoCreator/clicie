/* Clície · Monitor: mapa com camadas, países pintados por alerta, painéis e rodapé de status */
(function(){
"use strict";
const {esc, $} = M;
const css = getComputedStyle(document.documentElement);
const col = n => css.getPropertyValue("--l-"+n).trim();
const ALERT = {alto:"#E5484D", elev:"#F2913D", mon:"#E8C547"};

/* ---------- estado salvo e link compartilhável ---------- */
const opts = Object.assign({news:"geral", newsQ:"", firmsKey:"", windyKey:"", tomtomKey:"", range:"24h", fireQ:"prov", fireR:"sa"}, M.store.get("layerOpts", {}));
const saved = M.store.get("layers", {});
const RANGES = {"live":1, "1h":1, "6h":6, "24h":24, "48h":48, "7d":168};
const isLive = () => opts.range === "live";
/* no modo ao vivo cada fonte é consultada no ritmo em que ela própria se atualiza */
const LIVE_EVERY = {quake:60e3, flight:30e3, news:5*60e3, mideast:5*60e3, sea:10*60e3, weather:10*60e3, disaster:10*60e3, cyber:10*60e3, outage:10*60e3};
const hashState = (() => {
  const h = decodeURIComponent(location.hash.slice(1)); const o = {};
  h.split(";").forEach(p => { if (p.startsWith("@")) o.view = p.slice(1).split(",").map(Number); else { const [k,v] = p.split("="); if (v) o[k] = v; } });
  return o;
})();
if (hashState.r && RANGES[hashState.r]) opts.range = hashState.r;
const rangeH = () => RANGES[opts.range] || 24;
const cutoff = () => Date.now() - rangeH() * 3600e3;

/* ---------- mapa ---------- */
const map = L.map("map", {preferCanvas:true, worldCopyJump:true, zoomControl:false, minZoom:2}).setView([22, 10], 2.4); window.__map = map;
L.control.zoom({position:"topright"}).addTo(map);
map.createPane("land"); map.getPane("land").style.zIndex = 150;
map.createPane("choro"); map.getPane("choro").style.zIndex = 350;
/* No zoom global o mapa fica só vetorial (mais limpo e sem baixar imagens); ruas aparecem ao aproximar */
const osm = M.osmLayer();
const syncTiles = () => { const want = map.getZoom() >= 5; if (want && !map.hasLayer(osm)) osm.addTo(map); else if (!want && map.hasLayer(osm)) map.removeLayer(osm); };
map.on("zoomend", syncTiles); syncTiles();
const canvas = L.canvas({padding:0.3, tolerance:6}); /* área de toque maior nos pontos pequenos */
/* clique num ponto não "vaza" para o mapa (senão abria o tempo do lugar em vez da câmera) */
L.CircleMarker.mergeOptions({bubblingMouseEvents:false});
let choroLayer = null, numToA2 = {}, CDB = null, landLayer = null;
const isLight = () => document.documentElement.dataset.theme === "light";
const vecStyle = () => isLight() ? {color:"#CBBB88", weight:.8, fillColor:"#FFFBEA", fillOpacity:1} : {color:"#303546", weight:.8, fillColor:"#171A23", fillOpacity:1};
const REGIONS = {
  mundo:[[22,10],2.4], americas:[[-5,-75],3], brasil:[[-14,-52],4], goiania:[[-16.68,-49.26],12],
  oriente:[[29,44],5], europa:[[49,22],4], africa:[[5,20],3.3], asia:[[25,115],3.4]
};
if (hashState.view && hashState.view.length === 3 && !hashState.view.some(isNaN)) map.setView([hashState.view[0], hashState.view[1]], hashState.view[2]);
$("#region").addEventListener("change", e => { const [c,z] = REGIONS[e.target.value]; map.flyTo(c, z, {duration:1.1}); });

Promise.all([fetch("data/world.json").then(r => r.json()), M.countries()]).then(([w, db]) => {
  CDB = db;
  for (const [a2, c] of Object.entries(db.c)) if (c.id) numToA2[c.id] = a2;
  const geo = topojson.feature(w, w.objects.countries);
  /* evita a faixa horizontal de países que cruzam o antimeridiano (Rússia, Fiji) */
  const unwrap = ring => { let off = 0, prev = ring[0][0]; return ring.map(([x, y], i) => { if (i){ const d = x - prev; if (d > 180) off -= 360; else if (d < -180) off += 360; } prev = x; return [x + off, y]; }); };
  geo.features.forEach(f => { const g = f.geometry; if (!g) return; if (g.type === "Polygon") g.coordinates = g.coordinates.map(unwrap); else if (g.type === "MultiPolygon") g.coordinates = g.coordinates.map(pl => pl.map(unwrap)); });
  landLayer = L.geoJSON(geo, {pane:"land", interactive:false, style:vecStyle()}).addTo(map); applyBase();
  choroLayer = L.geoJSON(geo, {pane:"choro", style:choroStyle,
    onEachFeature:(f, lyr) => lyr.on("click", e => openDossier(numToA2[f.id], e.latlng))}).addTo(map);
  updateAlerts();
}).catch(() => {});

/* ---------- camadas ---------- */
const L_ = {
  mideast: {name:"Oriente Médio", color:col("mideast"), every:15*60e3, on:true, info:"Ataques, mísseis, drones e operações em Israel, Gaza, Líbano, Síria, Irã, Iraque, Iêmen e Mar Vermelho, localizados pelo lugar citado."},
  news:    {name:"Notícias",      color:col("news"),    every:15*60e3, on:true},
  quake:   {name:"Terremotos",    color:col("quake"),   every:5*60e3,  on:true, info:"USGS. Até 24h: magnitude 2,5+. 48h e 7d: magnitude 4,5+."},
  disaster:{name:"Desastres",     color:col("disaster"),every:30*60e3, on:true, info:"NASA EONET e alertas laranja/vermelhos do GDACS (ONU). NASA EONET: incêndios, tempestades, vulcões, enchentes."},
  cyber:   {name:"Ransomware",    color:col("cyber"),   every:30*60e3, on:true, info:"Vítimas publicadas por grupos de ransomware, por país."},
  c2:      {name:"Servidores C2", color:col("c2"),      every:6*3600e3,on:true, info:"Servidores de comando de botnets (Feodo Tracker)."},
  cam:     {name:"Câmeras",       color:col("cam"),     every:30*60e3, on:true},
  flight:  {name:"Voos",          color:col("flight"),  every:90e3,    on:false, info:"OpenSky. Aproxime o mapa para ver a área visível; sem zoom mostra o Brasil. Pontos vermelhos: código de emergência."},
  mil:     {name:"Voos militares", color:"#E5B84D", every:60e3, on:false, info:"adsb.lol: aeronaves militares com transponder ligado, no mundo todo (feed comunitário, sem chave). Aeronaves que desligam o transponder não aparecem."},
  mesh:    {name:"Rede Meshtastic", color:"#67E08A", every:60e3, on:false, info:"Os nós LoRa que o seu rádio Meshtastic enxergou, conectado pela página Kit (USB ou Bluetooth) neste aparelho. Nada sai do seu navegador."},
  sat:     {name:"Satélites",     color:"#7FD6C2", every:20e3, on:false, info:"CelesTrak: ~150 satélites visíveis a olho nu (ISS, Tiangong, Hubble…). Posição calculada no seu navegador a partir dos elementos orbitais; atualiza a cada 20 s."},
  traffic: {name:"Trânsito (TomTom)", color:"#E8664C", every:5*60e3, on:false, info:"Fluxo de trânsito em tempo real, em cidades. Precisa da sua chave gratuita da TomTom (my.tomtom.com/keys); fica salva só neste navegador. Aproxime o mapa de uma cidade."},
  weather: {name:"Clima (INMET)", color:col("weather"), every:30*60e3, on:false, info:"Avisos oficiais do INMET: chuva, tempestade, calor, baixa umidade. Área tracejada: aviso para os próximos dias."},
  sea:     {name:"Rotas marítimas", color:col("sea"),   every:30*60e3, on:true, info:"Gargalos de navegação (Ormuz, Mar Vermelho, Suez, Malaca…) pintados pelo volume de notícias sobre navios e marinhas."},
  outage:  {name:"Apagões de internet", color:col("outage"), every:30*60e3, on:true, info:"Países com queda de conectividade detectada pelo IODA (Georgia Tech)."},
  incident:{name:"Incidentes", color:"#E5484D", every:30*60e3, on:true, info:"Ataques que você acompanha na página Incidentes, marcados nos países afetados."},
  fire:    {name:"Queimadas",     color:col("fire"),    every:10*60e3,on:false, info:"Focos de calor das últimas 24 h (kanari.io: satélites VIIRS, GOES e MTG), por padrão só os prováveis e confirmados na América do Sul, os mais intensos primeiro. Satélite não confirma incêndio."}
};
const hashLayers = hashState.l ? hashState.l.split(",") : null;
for (const k in L_){
  Object.assign(L_[k], {group:L.layerGroup(), count:null, items:[], ev:[], st:"wait", msg:"aguardando"});
  L_[k].on = hashLayers ? hashLayers.includes(k) : (k === "weather" && !saved._w2 ? false : (saved[k] ?? L_[k].on));
}

const NEWS_PRESETS = {
  geral:  ['Geral', '(war OR attack OR protest OR crisis OR guerra OR ataque OR protesto OR crise)'],
  ciber:  ['Ciber', '(cyberattack OR ransomware OR "data breach" OR ciberataque OR hacker)'],
  brasil: ['Brasil', '(governo OR polícia OR eleição OR congresso) sourcecountry:brazil'],
  clima:  ['Clima', '(flood OR wildfire OR hurricane OR drought OR enchente OR queimada OR seca)'],
  livre:  ['Livre', '']
};

function layerRow(k){
  const l = L_[k];
  let o = l.info ? `<span class="note">${esc(l.info)}</span>` : "";
  if (k === "news") o = `<div class="chips" id="o-news">${Object.entries(NEWS_PRESETS).map(([id,[lb]]) => `<button type="button" class="chip" data-p="${id}" aria-pressed="${opts.news===id}">${lb}</button>`).join("")}</div>
      <form id="o-newsf" ${opts.news==="livre"?"":"hidden"}><input id="o-newsq" type="search" placeholder='ex.: "Goiânia" OR Goiás' value="${esc(opts.newsQ)}" aria-label="Termo livre de notícias"></form>`;
  if (k === "cam") o = `<input id="o-windy" type="password" placeholder="Chave do Windy (opcional)" value="${esc(opts.windyKey||"")}" aria-label="Chave Windy"><span class="note">Com a chave grátis de <a href="https://api.windy.com/keys" target="_blank" rel="noopener">api.windy.com</a>, mostra webcams do mundo todo.</span>`;
  if (k === "traffic") o = `<input id="o-tomtom" type="password" placeholder="Chave da TomTom" value="${esc(opts.tomtomKey||"")}" aria-label="Chave TomTom" autocomplete="off"><span class="note">Chave gratuita em <a href="https://my.tomtom.com/keys" target="_blank" rel="noopener">my.tomtom.com/keys</a> (marque Traffic). Fica só no seu navegador; não envie prints com ela.</span>`;
  if (k === "fire") o = `<div class="row" style="gap:6px;flex-wrap:wrap"><select id="o-fq" aria-label="Qualidade dos focos"><option value="corr"${opts.fireQ==="corr"?" selected":""}>Só confirmados</option><option value="prov"${opts.fireQ==="prov"?" selected":""}>Prováveis e confirmados</option><option value="all"${opts.fireQ==="all"?" selected":""}>Todos (inclui possíveis)</option></select><select id="o-fr" aria-label="Região"><option value="sa"${opts.fireR==="sa"?" selected":""}>América do Sul</option><option value="br"${opts.fireR==="br"?" selected":""}>Só Brasil (caixa)</option><option value="world"${opts.fireR==="world"?" selected":""}>Mundo (2.000 principais)</option></select></div><span class="note">Satélite vê calor, não confirma incêndio: pode ser queima controlada ou indústria. Compare com o <a href="https://terrabrasilis.dpi.inpe.br/queimadas/portal/" target="_blank" rel="noopener">INPE</a>. Fonte: <a href="https://kanari.io" target="_blank" rel="noopener">kanari.io</a>.</span><input id="o-firms" type="password" placeholder="(opcional) chave NASA FIRMS" value="${esc(opts.firmsKey)}" aria-label="Chave FIRMS" style="margin-top:6px"><span class="note">Com chave FIRMS (grátis em <a href="https://firms.modaps.eosdis.nasa.gov/api/map_key/" target="_blank" rel="noopener">firms.modaps.eosdis.nasa.gov</a>) usa só VIIRS na América do Sul.</span>`;
  return `<div class="layer" data-k="${k}" style="--c:${l.color}">
    <input type="checkbox" id="t-${k}" ${l.on?"checked":""} aria-label="Mostrar ${esc(l.name)}">
    <label class="nm" for="t-${k}"><i></i>${esc(l.name)}</label>
    <span class="ct" id="c-${k}">–</span>
    <span class="st ${l.on?"wait":"off"}" id="s-${k}" title="${l.on?"aguardando":"desligada"}"></span>
    ${o ? `<details><summary>opções</summary><div class="opts">${o}</div></details>` : ""}
  </div>`;
}
$("#layers").innerHTML = Object.keys(L_).map(layerRow).join("");
function saveOpts(){ M.store.set("layerOpts", opts); }
function saveLayers(){ const s = {_w2:1}; for (const k in L_) s[k] = L_[k].on; M.store.set("layers", s); }
function renderLbOn(){ $("#lb-on").textContent = `${Object.values(L_).filter(l => l.on).length}/${Object.keys(L_).length}`; }

for (const k in L_){
  $("#t-"+k).addEventListener("change", e => {
    L_[k].on = e.target.checked; saveLayers(); renderLbOn();
    if (L_[k].on){ L_[k].group.addTo(map); load(k); } else { map.removeLayer(L_[k].group); setStatus(k, "off", "desligada"); }
    refreshAll();
  });
}
$("#o-news").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  opts.news = b.dataset.p; saveOpts();
  document.querySelectorAll("#o-news .chip").forEach(x => x.setAttribute("aria-pressed", x === b));
  $("#o-newsf").hidden = opts.news !== "livre";
  if (opts.news !== "livre" || opts.newsQ) load("news"); else $("#o-newsq").focus();
});
$("#o-newsf").addEventListener("submit", e => { e.preventDefault(); opts.newsQ = $("#o-newsq").value.trim(); saveOpts(); if (opts.newsQ) load("news"); });
$("#o-tomtom").addEventListener("change", e => { opts.tomtomKey = e.target.value.trim(); saveOpts(); if (L_.traffic.on) load("traffic"); });
$("#o-windy").addEventListener("change", e => { opts.windyKey = e.target.value.trim(); saveOpts(); if (L_.cam.on) load("cam"); renderCams(); });
$("#o-firms").addEventListener("change", e => { opts.firmsKey = e.target.value.trim(); saveOpts(); if (L_.fire.on) load("fire"); });
$("#o-fq").addEventListener("change", e => { opts.fireQ = e.target.value; saveOpts(); if (L_.fire.on) load("fire"); });
$("#o-fr").addEventListener("change", e => { opts.fireR = e.target.value; saveOpts(); if (L_.fire.on) load("fire"); });
$("#lb-q").addEventListener("input", e => {
  const q = e.target.value.trim().toLowerCase();
  document.querySelectorAll(".layer").forEach(r => r.hidden = q && !L_[r.dataset.k].name.toLowerCase().includes(q));
});
const lb = $("#layerbox");
if (matchMedia("(max-width:860px)").matches || !M.store.get("lbOpen", false)) { lb.classList.add("closed"); $("#lb-toggle").setAttribute("aria-expanded","false"); }
$("#lb-toggle").addEventListener("click", () => { const c = lb.classList.toggle("closed"); $("#lb-toggle").setAttribute("aria-expanded", String(!c)); M.store.set("lbOpen", !c); });
renderLbOn();

function setStatus(k, st, msg){
  L_[k].st = st; L_[k].msg = msg;
  const el = $("#s-"+k);
  if (el){ el.className = "st " + st; el.title = msg; el.textContent = msg; }
  const row = el && el.closest(".layer");
  if (row){ row.querySelector(".errmsg")?.remove(); if (st === "err") row.insertAdjacentHTML("beforeend", `<span class="errmsg">${esc(msg)}</span>`); }
  renderStatusbar();
}
function setCount(k, n){ L_[k].count = n; $("#c-"+k).textContent = n == null ? "–" : n.toLocaleString("pt-BR"); }

/* ---------- período ---------- */
function renderRanges(){ document.querySelectorAll(".ranges button").forEach(b => b.setAttribute("aria-pressed", b.dataset.r === opts.range)); }
document.querySelector(".ranges").addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b || b.dataset.r === opts.range) return;
  opts.range = b.dataset.r; saveOpts(); renderRanges(); applyLive();
  ["quake","disaster","cyber"].forEach((k, i) => setTimeout(() => load(k), i*200));
  load("news"); setTimeout(() => load("mideast"), 6000); setTimeout(() => load("sea"), 12000); load("outage");
});
renderRanges();
const gdeltSpan = () => ({"live":"3h","1h":"1h","6h":"6h","24h":"24h","48h":"2d","7d":"7d"})[opts.range] || "24h";

/* ---------- carregadores ---------- */
const loaders = {};
const pop = (title, meta, body) => `<div class="pop"><h4>${esc(title)}</h4>${meta?`<div class="meta">${meta}</div>`:""}${body||""}</div>`;
const bubble = n => 5 + Math.sqrt(n) * 3.2;
/* GDELT aceita poucas consultas: guarda a resposta por 5 minutos neste navegador */
async function gdelt(q){
  const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=" + encodeURIComponent(q) + `&mode=artlist&maxrecords=250&timespan=${gdeltSpan()}&sort=datedesc&format=json`;
  const hit = M.cache.get("g:" + url, isLive() ? 4*60e3 : 5*60e3); if (hit) return hit;
  const d = await M.get(url, {timeout:25000});
  const slim = {articles:(d.articles || []).map(a => ({url:a.url, title:a.title, seendate:a.seendate, domain:a.domain, sourcecountry:a.sourcecountry}))};
  M.cache.set("g:" + url, slim); return slim;
}
const gdeltTime = sd => sd ? Date.parse(sd.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, "$1-$2-$3T$4:$5:$6Z")) : Date.now();

/* países citados num título: lugares do gazetteer + nomes de países em pt/en */
let countryRx = null;
async function titleCountries(title){
  const db = await M.countries();
  if (!countryRx){
    countryRx = Object.entries(db.c).map(([a2, c]) => {
      const names = [c.n, c.en].filter(Boolean).map(n => n.replace(/\s*\(.*\)/,"").replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).filter(n => n.length > 3);
      return [a2, names.length ? new RegExp("(?<![\\p{L}])(" + names.join("|") + ")(?![\\p{L}])", "iu") : null];
    }).filter(x => x[1]);
  }
  const out = new Set();
  const g = window.geoTitle && geoTitle(title); if (g && g.cc) out.add(g.cc);
  for (const [a2, rx] of countryRx) if (rx.test(title)) out.add(a2);
  return [...out];
}

loaders.quake = async () => {
  const feed = isLive() ? "all_hour" : rangeH() <= 24 ? "2.5_day" : "4.5_week";
  const d = await M.get(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/${feed}.geojson`);
  const fs = (d.features || []).filter(f => f.properties.time >= cutoff());
  const g = L_.quake.group; g.clearLayers();
  const items = []; let top = null;
  for (const f of fs){
    const p = f.properties, [lon, lat, depth] = f.geometry.coordinates;
    const mag = p.mag ?? 0;
    const m = L.circleMarker([lat, lon], {renderer:canvas, radius:Math.max(3, mag*mag*.9), color:L_.quake.color, weight:1, fillColor:L_.quake.color, fillOpacity: mag >= 5 ? .55 : .3})
      .bindPopup(pop(`M ${mag.toFixed(1)} · ${p.place||"local desconhecido"}`, `${M.fmtDT(p.time)} · prof. ${Math.round(depth)} km${p.tsunami?' · <span class="sev">alerta de tsunami</span>':''}`, `<a href="${esc(p.url)}" target="_blank" rel="noopener">Detalhes no USGS</a>`));
    m.addTo(g);
    items.push({layer:"quake", t:p.time, title:`M ${mag.toFixed(1)} · ${p.place||""}`, meta:`profundidade ${Math.round(depth)} km`, ll:[lat,lon], marker:m, mag, tsunami:!!p.tsunami});
    if (!top || mag > top.mag) top = {mag, lat, lon};
  }
  if (top && top.mag >= 4.5) L.marker([top.lat, top.lon], {icon:L.divIcon({className:"", html:'<div class="pulse"></div>', iconSize:[14,14], iconAnchor:[7,7]}), interactive:false}).addTo(g);
  L_.quake.ev = items; L_.quake._n = items.length;
  return items;
};

loaders.disaster = async () => {
  const days = Math.max(1, Math.ceil(rangeH() / 24));
  const d = await M.get(`https://eonet.gsfc.nasa.gov/api/v3/events?status=open&days=${Math.max(days, 2)}`);
  const g = L_.disaster.group; g.clearLayers();
  const PT = {wildfires:"Incêndio",severeStorms:"Tempestade",volcanoes:"Vulcão",floods:"Enchente",seaLakeIce:"Gelo marinho",earthquakes:"Terremoto",drought:"Seca",dustHaze:"Poeira/névoa",landslides:"Deslizamento",manmade:"Causado por humanos",snow:"Neve",tempExtremes:"Temperatura extrema",waterColor:"Cor da água"};
  const items = [];
  for (const ev of d.events || []){
    const geo = (ev.geometry || []).slice(-1)[0]; if (!geo) continue;
    let c = geo.coordinates; while (Array.isArray(c[0])) c = c[0];
    const [lon, lat] = c;
    const cat = ev.categories?.[0]?.id || "";
    const catPt = PT[cat] || ev.categories?.[0]?.title || "Evento";
    const src = ev.sources?.[0]?.url;
    const t = Date.parse(geo.date);
    const m = L.circleMarker([lat, lon], {renderer:canvas, radius: cat === "wildfires" ? 4 : 7, color:L_.disaster.color, weight:1.5, fillColor:L_.disaster.color, fillOpacity:.45})
      .bindPopup(pop(ev.title, `${esc(catPt)} · ${M.fmtDT(t)}`, src ? `<a href="${esc(src)}" target="_blank" rel="noopener">Fonte do evento</a>` : ""));
    m.addTo(g);
    items.push({layer:"disaster", t, title:ev.title, meta:catPt, ll:[lat,lon], marker:m, cat});
  }
  /* GDACS (ONU/Comissão Europeia): alertas laranja e vermelhos com estimativa de impacto, sem chave */
  try{
    const gd = await M.get("https://www.gdacs.org/gdacsapi/api/events/geteventlist/SEARCH?alertlevel=Orange;Red&eventlist=EQ;TC;FL;VO;DR;WF", {timeout:20000});
    const TY = {EQ:"Terremoto", TC:"Ciclone", FL:"Enchente", VO:"Vulcão", DR:"Seca", WF:"Incêndio florestal"}, AL = {Red:"#E5484D", Orange:"#F08A4B"};
    const since = Date.now() - Math.max(days, 7) * 864e5;
    for (const f of gd.features || []){
      const P = f.properties || {}, c = f.geometry?.coordinates; if (!c) continue;
      const t = Date.parse(P.datemodified || P.fromdate) || Date.parse(P.fromdate); if (t < since && P.iscurrent !== "true" && P.iscurrent !== true) continue;
      const col = AL[P.alertlevel] || L_.disaster.color, nm = `${TY[P.eventtype] || "Desastre"}${P.country ? " · " + P.country : ""}`;
      const m = L.circleMarker([c[1], c[0]], {renderer:canvas, radius:9, color:col, weight:2.5, fillColor:col, fillOpacity:.35})
        .bindPopup(pop(nm, `Alerta ${P.alertlevel === "Red" ? "vermelho" : "laranja"} GDACS · ${esc(P.severitydata?.severitytext || "")} · desde ${M.fmtDT(Date.parse(P.fromdate))}`, P.url?.report ? `<a href="${esc(M.safeUrl(P.url.report))}" target="_blank" rel="noopener">Relatório GDACS</a>` : ""));
      m.addTo(g);
      items.push({layer:"disaster", t, title:`Alerta ${P.alertlevel === "Red" ? "vermelho" : "laranja"}: ${nm}`, meta:P.severitydata?.severitytext || "GDACS", ll:[c[1], c[0]], marker:m, cat:"gdacs", sv:P.alertlevel === "Red" ? "h" : "m"});
    }
  }catch(e){}
  L_.disaster.ev = items; L_.disaster._n = items.length;
  return items;
};

loaders.news = async () => {
  const q = opts.news === "livre" ? opts.newsQ : NEWS_PRESETS[opts.news][1];
  if (!q) throw new Error("digite um termo nas opções");
  const d = await gdelt(q);
  const db = await M.countries();
  const g = L_.news.group; g.clearLayers();
  const by = {}, ev = [], items = [];
  for (const a of d.articles || []){
    const t = gdeltTime(a.seendate);
    const ccs = await titleCountries(a.title || "");
    const place = window.geoTitle && geoTitle(a.title);
    ev.push({t, title:a.title, url:a.url, domain:a.domain, ccs});
    let key, base;
    if (place){ key = "p:" + place.name; base = {n:place.name, lat:place.ll[0], lon:place.ll[1], via:"cita"}; }
    else if (ccs.length && db.c[ccs[0]]){ key = ccs[0]; base = {...db.c[ccs[0]], via:"cita"}; }
    else { const cc = M.countryFromName(db, a.sourcecountry); if (!cc || !db.c[cc]) continue; key = "s:" + cc; base = {...db.c[cc], via:"fonte"}; }
    (by[key] = by[key] || {...base, arr:[]}).arr.push({...a, t});
  }
  for (const c of Object.values(by)){
    const arr = c.arr;
    const list = arr.slice(0, 8).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a> <span class="muted">${esc(a.domain||"")}</span></li>`).join("");
    const m = L.circleMarker([c.lat, c.lon], {renderer:canvas, radius:bubble(arr.length), color:L_.news.color, weight:1.5, fillColor:L_.news.color, fillOpacity:.22})
      .bindPopup(pop(c.n, `${arr.length} notícia${arr.length>1?"s":""} ${c.via==="cita"?"que citam o local":"de fontes do país"} · ${opts.range}`, `<ul>${list}</ul>`), {maxWidth:340});
    m.addTo(g);
    for (const a of arr.slice(0, 6)) items.push({layer:"news", t:a.t, title:a.title, meta:`${c.n} · ${a.domain||""}`, ll:[c.lat,c.lon], marker:m, href:a.url});
  }
  L_.news.ev = ev; L_.news._n = ev.length;
  return items;
};

let mideastNews = [];
loaders.mideast = async () => {
  const d = await gdelt(MIDEAST_QUERY);
  const g = L_.mideast.group; g.clearLayers();
  const by = {}, seen = new Set(), items = [], ev = [];
  mideastNews = [];
  for (const a of d.articles || []){
    const key = (a.title||"").toLowerCase().slice(0,80); if (seen.has(key)) continue; seen.add(key);
    const place = geoTitle(a.title); if (!place || ["UA","RU"].includes(place.cc) || place.name === "Crimeia") continue;
    const t = gdeltTime(a.seendate);
    (by[place.name] = by[place.name] || {place, arr:[]}).arr.push({...a, t});
    ev.push({t, title:a.title, url:a.url, cc:place.cc, place:place.name});
  }
  for (const {place, arr} of Object.values(by)){
    const list = arr.slice(0, 8).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a> <span class="muted">${esc(a.domain||"")} · ${M.ago(a.t)}</span></li>`).join("");
    const m = L.circleMarker(place.ll, {renderer:canvas, radius:bubble(arr.length), color:L_.mideast.color, weight:1.5, fillColor:L_.mideast.color, fillOpacity:.25})
      .bindPopup(pop(place.name, `${arr.length} notícia${arr.length>1?"s":""} sobre operações · ${opts.range}`, `<ul>${list}</ul>`), {maxWidth:340});
    m.addTo(g);
    for (const a of arr){ const it = {layer:"mideast", t:a.t, title:a.title, meta:`${place.name} · ${a.domain||""}`, ll:place.ll, marker:m, href:a.url, place:place.name}; mideastNews.push(it); if (items.length < 40) items.push(it); }
  }
  mideastNews.sort((a,b) => b.t - a.t);
  L_.mideast.ev = ev; L_.mideast._n = mideastNews.length;
  return items;
};

loaders.flight = async () => {
  const b = map.getBounds();
  const box = map.getZoom() >= 5 ? [b.getSouth(), b.getWest(), b.getNorth(), b.getEast()] : [-34, -74, 6, -32];
  const [lamin, lomin, lamax, lomax] = box.map(v => Math.max(-180, Math.min(180, v)).toFixed(2));
  const d = await M.get(`https://opensky-network.org/api/states/all?lamin=${lamin}&lomin=${lomin}&lamax=${lamax}&lomax=${lomax}`, {timeout:25000});
  const g = L_.flight.group; g.clearLayers();
  const items = [];
  for (const s of (d.states || []).slice(0, 6000)){
    const [icao, cs, origin, , , lon, lat, alt, ground, vel, , , , , squawk] = s;
    if (lat == null || lon == null || ground) continue;
    const emerg = ["7500","7600","7700"].includes(squawk);
    const name = (cs||"").trim() || icao;
    const m = L.circleMarker([lat, lon], {renderer:canvas, radius: emerg?6:2.2, stroke:emerg, color:col("disaster"), weight:2, fillColor: emerg?col("disaster"):L_.flight.color, fillOpacity: emerg?.9:.75})
      .bindPopup(pop(name, `${esc(origin||"")} · ${alt!=null?Math.round(alt)+" m":"altitude ?"} · ${vel!=null?Math.round(vel*3.6)+" km/h":""}${squawk?" · squawk "+esc(squawk):""}`,
        `<a href="https://globe.adsbexchange.com/?icao=${esc(icao)}" target="_blank" rel="noopener">Rastrear no ADS-B Exchange</a>`));
    m.addTo(g);
    if (emerg) items.push({layer:"flight", t:Date.now(), title:`Emergência ${squawk} · ${name}`, meta:origin, ll:[lat,lon], marker:m, emerg:true});
  }
  L_.flight.ev = items; L_.flight._n = g.getLayers().length;
  return items;
};

loaders.fire = async () => {
  if (!opts.firmsKey){
    /* sem chave: kanari.io (sem chave, atribuição obrigatória) */
    const BOX = {sa:[-82,-56,-34,13], br:[-74,-34,-34,5.5]}, box = BOX[opts.fireR];
    const d = await M.get("https://kanari.io/api/events?hours=24" + (box ? "&full=1" : ""), {timeout:45000});
    const evs = (d && d.events) || [];
    const g = L_.fire.group; g.clearLayers();
    const rank = {possible:0, probable:1, corrobore:2}, minQ = opts.fireQ === "corr" ? 2 : opts.fireQ === "prov" ? 1 : 0;
    const CF = {possible:"possível", probable:"provável", corrobore:"corroborado por testemunhas"};
    let pool = evs.filter(e => {
      const c = e.centroid; if (!c || !isFinite(c[0]) || !isFinite(c[1])) return false;
      if (box && !(c[0] >= box[0] && c[0] <= box[2] && c[1] >= box[1] && c[1] <= box[3])) return false;
      return (rank[e.confidence] ?? 0) >= minQ;
    });
    const total = pool.length; pool.sort((a, b) => (+b.maxFrp || 0) - (+a.maxFrp || 0));
    /* junta focos vizinhos (células de ~0,15°) para não virar uma mancha: fica o mais intenso e a contagem */
    const cells = new Map(); pool.forEach(e => { const k = Math.round(e.centroid[0] / 0.15) + "," + Math.round(e.centroid[1] / 0.15); const o = cells.get(k); if (o) o._n += (e.count || 1); else { e._n = e.count || 1; cells.set(k, e); } });
    pool = [...cells.values()].slice(0, 1500);
    const items = [];
    for (const e of pool){
      const c = e.centroid, ll = [c[1], c[0]], frp = +e.maxFrp || 0;
      const sens = [e.viirsCount && `VIIRS ${e.viirsCount}`, e.goesCount && `GOES ${e.goesCount}`, e.mtgCount && `MTG ${e.mtgCount}`].filter(Boolean).join(", ");
      const t = Date.parse(e.lastSeen), conf = CF[e.confidence] || esc(e.confidence || "?");
      const m = L.circleMarker(ll, {renderer:canvas, radius:Math.min(6, 1.6 + Math.sqrt(frp)/6), stroke:false, fillColor:L_.fire.color, fillOpacity:({corrobore:.9, probable:.6, possible:.35})[e.confidence] || .5})
        .bindPopup(pop("Foco de calor", `confiança: ${conf} · ${e._n || e.count || 1} detecções na área (${esc(sens)}) · intensidade máx ${Math.round(frp)} MW`, `Primeiro passe: ${esc(isFinite(Date.parse(e.firstSeen)) ? M.fmtDT(Date.parse(e.firstSeen)) : "?")} · último: ${esc(isFinite(t) ? M.fmtDT(t) : "?")}<br>O satélite detecta calor, não confirma incêndio. <a href="https://terrabrasilis.dpi.inpe.br/queimadas/portal/" target="_blank" rel="noopener">Comparar com o INPE</a> · Fonte: <a href="https://kanari.io" target="_blank" rel="noopener">kanari.io</a>`))
        .addTo(g);
      if (!isFinite(t)) continue;
      if (items.length < 80) items.push({layer:"fire", t, title:"Foco de calor", meta:`${conf} · ${Math.round(frp)} MW · kanari.io`, ll, marker:m});
    }
    L_.fire.info = `Focos de calor das últimas 24 h (kanari.io: satélites VIIRS, GOES e MTG). ${total} detecções, agrupadas em ${pool.length} áreas de ~15 km (a lista ao lado mostra as 80 mais intensas), filtradas por qualidade e região. Satélite não confirma incêndio.`;
    L_.fire._n = g.getLayers().length;
    return items;
  }
  const txt = await M.get(`https://firms.modaps.eosdis.nasa.gov/api/area/csv/${encodeURIComponent(opts.firmsKey)}/VIIRS_SNPP_NRT/-82,-56,-34,13/1`, {type:"text", timeout:30000});
  if (/invalid/i.test(txt.slice(0,200))) throw new Error("chave FIRMS inválida");
  const lines = txt.trim().split("\n"); const h = lines.shift().split(",");
  const iLat = h.indexOf("latitude"), iLon = h.indexOf("longitude"), iD = h.indexOf("acq_date"), iT = h.indexOf("acq_time"), iF = h.indexOf("frp"), iC = h.indexOf("confidence");
  const g = L_.fire.group; g.clearLayers();
  for (const ln of lines.slice(0, 12000)){
    const r = ln.split(","); const lat = +r[iLat], lon = +r[iLon]; if (isNaN(lat)) continue;
    L.circleMarker([lat, lon], {renderer:canvas, radius:2, stroke:false, fillColor:L_.fire.color, fillOpacity:.8})
      .bindPopup(pop("Foco de calor", `${esc(r[iD])} ${esc(String(r[iT]).padStart(4,"0").replace(/(\d\d)(\d\d)/,"$1:$2"))} UTC · confiança ${esc(r[iC])} · FRP ${esc(r[iF])} MW`, `<a href="https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@${lon},${lat},10z" target="_blank" rel="noopener">Ver no FIRMS</a>`))
      .addTo(g);
  }
  L_.fire._n = g.getLayers().length;
  return [];
};

let cyberData = {ransom:[], c2:[], kev:[]};
loaders.cyber = async () => {
  const d = await M.get("https://api.ransomware.live/v2/recentvictims", {timeout:25000});
  const arr = Array.isArray(d) ? d : (d.victims || d.data || []);
  const db = await M.countries();
  const g = L_.cyber.group; g.clearLayers();
  const norm = arr.map(v => ({
    name: v.victim || v.post_title || v.name || "vítima não identificada",
    group: v.group || v.group_name || "",
    t: Date.parse(String(v.discovered || v.attackdate || v.published || v.date || "").replace(" ", "T")) || Date.now(),
    cc: (v.country || "").toUpperCase(),
    sector: v.activity || v.sector || ""
  })).filter(v => v.t >= cutoff() || rangeH() >= 168);
  cyberData.ransom = norm;
  const by = {}, items = [];
  for (const v of norm) if (db.c[v.cc]) (by[v.cc] = by[v.cc] || []).push(v);
  for (const [cc, list] of Object.entries(by)){
    const c = db.c[cc];
    const groups = [...new Set(list.map(v => v.group).filter(Boolean))].slice(0,5).join(", ");
    const m = L.circleMarker([c.lat, c.lon], {renderer:canvas, radius:bubble(list.length), color:L_.cyber.color, weight:1.5, fillColor:L_.cyber.color, fillOpacity:.25})
      .bindPopup(pop(`${c.n} · ransomware`, `${list.length} vítima${list.length>1?"s":""} publicada${list.length>1?"s":""} · grupos: ${esc(groups)}`,
        `<ul>${list.slice(0,8).map(v => `<li>${esc(v.name)} <span class="muted">${esc(v.group)}${v.sector?" · "+esc(v.sector):""}</span></li>`).join("")}</ul><a href="https://www.ransomware.live/country/${esc(cc.toLowerCase())}" target="_blank" rel="noopener">Mais no ransomware.live</a>`), {maxWidth:340});
    m.addTo(g);
    for (const v of list.slice(0,4)) items.push({layer:"cyber", t:v.t, title:v.name, meta:`ransomware ${v.group} · ${c.n}`, ll:[c.lat,c.lon], marker:m, cc});
  }
  L_.cyber.ev = norm; L_.cyber._n = norm.length;
  return items;
};

loaders.c2 = async () => {
  let d = M.cache.get("feodo", 6*3600e3);
  if (!d){ d = await M.get("https://feodotracker.abuse.ch/downloads/ipblocklist.json", {prefer:"proxy"}); M.cache.set("feodo", d); }
  const db = await M.countries();
  const g = L_.c2.group; g.clearLayers();
  const arr = Array.isArray(d) ? d : [];
  cyberData.c2 = arr; L_.c2._n = arr.length;
  const by = {};
  for (const s of arr) if (db.c[s.country]) (by[s.country] = by[s.country] || []).push(s);
  for (const [cc, list] of Object.entries(by)){
    const c = db.c[cc];
    const fams = {}; list.forEach(s => fams[s.malware] = (fams[s.malware]||0)+1);
    const online = list.filter(s => s.status === "online").length;
    L.circleMarker([c.lat + 1.2, c.lon + 1.2], {renderer:canvas, radius:bubble(list.length)*.8, color:L_.c2.color, weight:2, fill:false, dashArray:"3 3"})
      .bindPopup(pop(`${c.n} · servidores de comando`, `${list.length} IPs de botnet listados · ${online} online`,
        `<ul>${Object.entries(fams).sort((a,b) => b[1]-a[1]).map(([f,n]) => `<li>${esc(f)}: ${n}</li>`).join("")}</ul><span class="note">Fonte: Feodo Tracker (abuse.ch)</span>`))
      .addTo(g);
  }
  if (!cyberData.kev.length) loadKev();
  return [];
};
async function loadKev(){
  let d = M.cache.get("kev", 6*3600e3);
  try{
    if (!d){
      const full = await M.get("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", {prefer:"proxy", timeout:30000});
      d = (full.vulnerabilities || []).sort((a,b) => (b.dateAdded||"").localeCompare(a.dateAdded||"")).slice(0, 25);
      M.cache.set("kev", d);
    }
    cyberData.kev = d;
  }catch(e){ cyberData.kevErr = e.message; }
  renderCyber(); renderTimeline();
}

/* ---------- câmeras no mapa + modo Goiânia ---------- */
const camPool = new Map();
/* câmeras abertas (milhares): pontos no canvas, criados uma vez e reaproveitados */
const openCamGroup = L.layerGroup(); let openCamBuilt = false;
function camFocus(c){ if (GL.mode === "globe") setMapMode("flat"); if (!gyn.open){ gyn.sel = c.id; openGyn(true); } selectCam(c, true); }
function buildOpenCams(list){
  if (openCamBuilt) return; openCamBuilt = true;
  list.forEach(c => { camPool.set(c.id, c);
    L.circleMarker(c.ll, {renderer:canvas, radius:4, color:"#0009", weight:1, fillColor:L_.cam.color, fillOpacity:.9})
      .bindTooltip(esc(c.name), {direction:"top", offset:[0,-4]}).on("click", () => camFocus(c)).addTo(openCamGroup); });
}
loaders.cam = async () => {
  const g = L_.cam.group; g.clearLayers(); openCamGroup.addTo(g);
  const camIcon = c => L.divIcon({className:"", html:`<div class="camdot${c.type==="windy"?" live":""}"></div>`, iconSize:[14,14], iconAnchor:[7,7]});
  const seen = new Set(); M.camMarkers = {};
  const add = c => { if (seen.has(c.id) || !c.ll || c.ll[0] == null) return; seen.add(c.id); camPool.set(c.id, c);
    const mk = L.marker(c.ll, {icon:camIcon(c), title:c.name}).addTo(g);
    mk.on("click", () => camFocus(c));
    M.camMarkers[c.id] = mk; };
  M.CAMS.forEach(add); M.myCams.all().forEach(add);
  M.openCams().then(l => { buildOpenCams(l); L_.cam._n = seen.size + openCamGroup.getLayers().length; if (L_.cam.on) setCount("cam", L_.cam._n); if (gyn.open) renderGynList(); }).catch(() => {});
  if (opts.windyKey) for (const k of ["oriente", "europa", "americas", "asia"]){ try{ if (!camCache[k]) camCache[k] = (await Promise.all(CAM_TABS[k][1].map(([la, lo, km]) => M.windyNearby(la, lo, km).catch(() => [])))).flat().slice(0, 12); camCache[k].forEach(add); }catch(e){} }
  if (opts.windyKey && map.getZoom() >= 6){
    const ctr = map.getCenter(); const km = Math.min(250, ctr.distanceTo(map.getBounds().getNorthEast()) / 1000);
    try{ (await M.windyNearby(ctr.lat, ctr.lng, km)).forEach(add); }catch(e){}
  }
  L_.cam._n = seen.size + openCamGroup.getLayers().length; const camAll = [...(M.CAMS || []), ...M.myCams.all(), ...Object.values(camCache).flat()], ids = new Set();
  return camAll.filter(c => c.ll && c.ll[0] != null && !ids.has(c.id) && ids.add(c.id)).map(c => ({layer:"cam", t:Date.now(), static:true, ll:c.ll, title:"Câmera: " + c.name, meta:(c.area || c.addr || "") + " · " + (c.source || ""), cam:c, marker:M.camMarkers[c.id]}));
};
const gyn = {open:false, sel:null, near:false};
const GYN_BOUNDS = L.latLngBounds([-16.78,-49.42],[-16.58,-49.17]);
const gynCams = () => M.CAMS.concat(M.myCams.all()).filter(c => c.type === "windy").filter(c => c.ll[0] != null && GYN_BOUNDS.contains(c.ll));
/* painel Câmeras: qualquer lugar do globo. Lista as câmeras da área visível; sem nenhuma, as mais próximas do centro. */
function panelCams(q){
  const pool = new Map(camPool); M.CAMS.concat(M.myCams.all()).forEach(c => { if (c.ll && c.ll[0] != null) pool.set(c.id, c); });
  const ctr = map.getCenter(), b = map.getBounds(), d = c => ctr.distanceTo(L.latLng(c.ll));
  let all = [...pool.values()].filter(c => c.ll && c.ll[0] != null).sort((a, z) => d(a) - d(z));
  if (q){ gyn.near = false; return all.filter(c => `${c.name} ${c.addr||""} ${c.area||""} ${c.source||""}`.toLowerCase().includes(q)).slice(0, 80); }
  const vis = all.filter(c => b.contains(c.ll)); gyn.near = !vis.length;
  return (vis.length ? vis : all).slice(0, 60);
}
function renderGynList(){
  const q = ($("#gyn-q").value || "").trim().toLowerCase();
  const list = panelCams(q);
  const note = !q && gyn.near && list.length ? `<li class="note" style="padding:10px 14px">Nenhuma câmera nesta área do mapa. Mostrando as mais próximas.</li>` : "";
  $("#gyn-list").innerHTML = note + (list.length ? list.map(c => `<li><button type="button" data-cam="${esc(c.id)}" aria-current="${gyn.sel===c.id}">
      <span class="cdot${c.type==="windy"?" live":""}"></span><span><b>${esc(c.addr || c.name)}</b><small>${esc(c.name)}${c.area ? " · " + esc(c.area) : ""} · ${esc(c.source||"")}</small></span></button></li>`).join("")
    : `<li class="note" style="padding:12px 14px">Nenhuma câmera encontrada.</li>`);
}
function selectCam(c, fly = true){
  gyn.sel = c.id; renderGynList();
  $("#gyn-view").innerHTML = c.type === "img"
    ? `${M.camImgHTML(c)}<div class="gyn-cap"><b>${esc(c.name)}</b><span>${esc(c.area||"")} · ${c.vid ? "clipe curto recente" : "foto atualizada a cada 15 s"} · ${esc(c.credit||c.source||"")}</span></div>`
    : c.type === "yt"
    ? `<div class="gyn-media"><iframe src="https://www.youtube.com/embed/${encodeURIComponent(c.yt)}?autoplay=1&mute=1" title="${esc(c.name)}" allow="autoplay; encrypted-media" allowfullscreen></iframe></div><div class="gyn-cap"><b>${esc(c.name)}</b><span>${esc(c.area||"")} · ${esc(c.source)}</span></div>`
    : c.type === "windy"
    ? `<div class="gyn-media"><iframe src="${M.windyPlayer(c.windy)}" title="${esc(c.name)}" allowfullscreen></iframe></div><div class="gyn-cap"><b>${esc(c.name)}</b><span>${esc(c.addr||"")} · ${esc(c.source)}</span></div>`
    : `<div class="gyn-media ext"><div><b>${esc(c.name)}</b><span>${esc(c.addr||"")}</span><a class="btn primary" href="${esc(c.url)}" target="_blank" rel="noopener">Abrir transmissão ao vivo</a><small>${esc(c.source)} não libera o vídeo para outros sites; ele abre numa nova aba.</small></div></div>`;
  if (fly) map.flyTo(c.ll, Math.max(map.getZoom(), 16), {duration:.8});
}
function openGyn(noFly){
  if (GL.mode === "globe") setMapMode("flat"); /* câmeras só aparecem no mapa plano */
  gyn.open = true; $("#gyn").hidden = false; $("#gyn-btn").setAttribute("aria-pressed","true");
  if (!L_.cam.on){ $("#t-cam").checked = true; $("#t-cam").dispatchEvent(new Event("change")); }
  renderGynList();
  if (!gyn.sel){ const l = panelCams(""); const first = l.find(c => c.type === "windy") || l[0]; if (first) selectCam(first, false); }
}
function closeGyn(){ gyn.open = false; $("#gyn").hidden = true; $("#gyn-btn").setAttribute("aria-pressed","false"); $("#gyn-view").innerHTML = ""; gyn.sel = null; }
$("#gyn-btn").addEventListener("click", () => { gyn.open ? closeGyn() : openGyn(); try{ renderRail(); }catch(e){} });
$("#gyn-x").addEventListener("click", closeGyn);
$("#gyn-q").addEventListener("input", renderGynList);
/* Enter na busca de câmeras: leva o mapa até as câmeras achadas; se nenhuma bate pelo nome, trata como lugar e mostra as câmeras mais próximas de lá */
$("#gyn-q").addEventListener("keydown", async e => {
  if (e.key !== "Enter") return; e.preventDefault();
  const raw = $("#gyn-q").value.trim(), q = raw.toLowerCase(); if (!q) return;
  if (GL.mode === "globe") setMapMode("flat");
  const hits = panelCams(q);
  if (hits.length){ const b = L.latLngBounds(hits.map(c => c.ll)); hits.length === 1 ? camFocus(hits[0]) : map.flyToBounds(b.pad(.15), {duration:1, maxZoom:15}); return; }
  $("#gyn-list").innerHTML = `<li class="note" style="padding:12px 14px">Procurando “${esc(raw)}” no mapa…</li>`;
  const g = await M.geocode(raw).catch(() => null);
  if (!g){ $("#gyn-list").innerHTML = `<li class="note" style="padding:12px 14px">Nenhuma câmera nem lugar com esse nome.</li>`; return; }
  $("#gyn-q").value = ""; toast(g.label);
  if (g.bounds) map.flyToBounds(g.bounds, {duration:1, maxZoom:13}); else map.flyTo(g.ll, 12, {duration:1});
});
map.on("moveend", () => { if (gyn.open && !($("#gyn-q").value || "").trim()) renderGynList(); });
$("#gyn-list").addEventListener("click", e => { const b = e.target.closest("[data-cam]"); if (!b) return; const c = panelCams(($("#gyn-q").value || "").trim().toLowerCase()).find(x => x.id === b.dataset.cam) || camPool.get(b.dataset.cam); if (c) selectCam(c); });
if (location.hash === "#cameras") setTimeout(openGyn, 400);

/* ---------- alerta por país (mapa pintado) ---------- */
let scores = {};
function computeScores(){
  const s = {};
  const add = (cc, k, n = 1) => { if (!cc) return; (s[cc] = s[cc] || {score:0, news:0, me:0, ransom:0, c2:0, out:0, heads:[]}); s[cc][k] += n; };
  if (L_.mideast.on) L_.mideast.ev.forEach(a => { add(a.cc, "me"); if (a.cc && s[a.cc].heads.length < 5) s[a.cc].heads.push(a); });
  if (L_.news.on) L_.news.ev.forEach(a => a.ccs.forEach(cc => { add(cc, "news"); if (s[cc].heads.length < 5) s[cc].heads.push(a); }));
  if (L_.cyber.on) L_.cyber.ev.forEach(v => add(v.cc, "ransom"));
  if (L_.c2.on) cyberData.c2.forEach(x => add(x.country, "c2"));
  if (L_.outage.on) outages.forEach(o => { add(o.cc, "out", o.score); });
  for (const v of Object.values(s)) v.score = v.me * 3 + v.news + v.ransom * .5 + v.c2 * .2 + (v.out ? 4 : 0);
  const max = Math.max(1, ...Object.values(s).map(v => v.score));
  for (const v of Object.values(s)) v.level = v.score >= max * .45 ? "alto" : v.score >= max * .15 ? "elev" : v.score >= 1 ? "mon" : "";
  scores = s;
}
function choroStyle(f){
  const sc = scores[numToA2[f.id]];
  const lv = sc && sc.level;
  return {color: lv ? ALERT[lv] : "transparent", weight: lv ? .8 : 0, opacity:.7,
          fillColor: lv ? ALERT[lv] : "#000", fillOpacity: lv === "alto" ? .32 : lv === "elev" ? .22 : lv === "mon" ? .1 : 0};
}
function updateAlerts(){ computeScores(); if (choroLayer) choroLayer.setStyle(choroStyle); }
const LV_TXT = {alto:"ALERTA ALTO", elev:"ELEVADO", mon:"MONITORANDO", "":"SEM ALERTA"};
async function openDossier(a2, ll){
  if (!a2) return;
  const db = await M.countries(); const c = db.c[a2]; if (!c) return;
  const s = scores[a2] || {news:0, me:0, ransom:0, c2:0, out:0, heads:[], level:""};
  L.popup({maxWidth:340}).setLatLng(ll).setContent(`<div class="pop dossier"><h4>${esc(c.n)}</h4>
    <div class="meta"><span class="lvl" style="background:${ALERT[s.level]||"var(--line2)"};color:${s.level?"#0A1016":"var(--muted)"}">${LV_TXT[s.level||""]}</span> · período ${esc(opts.range)}</div>
    <div class="grid"><span><b>${s.me}</b> menções de operações</span><span><b>${s.news}</b> notícias citam</span><span><b>${s.ransom}</b> vítimas de ransomware</span><span><b>${s.c2}</b> servidores C2</span>${s.out ? `<span style="grid-column:1/-1;color:var(--l-outage)"><b>Apagão de internet detectado</b></span>` : ""}</div>
    ${s.heads.length ? `<ul>${s.heads.map(h => `<li><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a></li>`).join("")}</ul>` : `<span class="note">Nada citando o país no período.</span>`}
    <div style="margin-top:6px"><a href="ferramentas.html#buscas">Montar busca sobre ${esc(c.n)}</a></div></div>`).openOn(map);
}

/* ---------- painéis ---------- */
const TV = [
  ["Al Jazeera","UCNye-wNBqNL5ZzHSJj3l8Bg","Catar · inglês"],
  ["DW News","UCknLrEdhRCp1aegoMqRaCZg","Alemanha · inglês"],
  ["France 24","UCQfwfsi5VrQ8yKZ-UWmAEFg","França · inglês"],
  ["Sky News","UCoMdktPbSTixAyNGwb-UYkQ","Reino Unido"],
  ["Euronews","UCSrZ3UV4jOidv8ppoVuvW9Q","Europa · inglês"],
  ["Bloomberg","UCIALMKvObZNtJ6AmdCLP7Lg","EUA · mercados"],
  ["TRT World","UC7fWeaHhqgM4Ry-RMpM2YYw","Turquia · inglês"],
  ["Intel Cams","v:q1NR5q9tZd0","Câmeras noturnas: Tel Aviv, Teerã, sul do Líbano · sem narração"]
];
let tvSel = M.store.get("tv", 0);
function renderTV(playing){
  const [n, id, d] = TV[tvSel] || TV[0];
  $("#tv-tabs").innerHTML = TV.map(([nm], i) => `<button type="button" role="tab" data-i="${i}" aria-selected="${i===tvSel}">${esc(nm)}</button>`).join("");
  $("#tv-screen").innerHTML = playing
    ? `<iframe src="https://www.youtube.com/embed/${id.startsWith("v:") ? id.slice(2) + "?" : "live_stream?channel=" + id + "&"}autoplay=1&mute=1" title="${esc(n)} ao vivo" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe>`
    : `<div class="tv-idle"><span class="k">Pronto quando você estiver</span><b>${esc(n)}</b><span class="note">${esc(d)}</span><div class="row2"><button class="btn red" type="button" id="tv-play">Reproduzir ao vivo</button><a class="btn small ghost" href="${id.startsWith("v:") ? "https://www.youtube.com/watch?v=" + id.slice(2) : "https://www.youtube.com/channel/" + id + "/live"}" target="_blank" rel="noopener">Abrir no YouTube</a></div></div>`;
  const p = $("#tv-play"); if (p) p.onclick = () => renderTV(true);
}
$("#tv-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const playing = !!$("#tv-screen iframe"); tvSel = +b.dataset.i; M.store.set("tv", tvSel); renderTV(playing); });
renderTV(false);

const CAM_TABS = {
  goiania:["Goiânia", null],
  oriente:["Oriente Médio", [[32.0,35.0,200],[25.2,55.3,200]]],
  europa:["Europa", [[48.85,2.35,250],[50.45,30.52,250]]],
  americas:["Américas", [[40.71,-74.0,200],[-23.55,-46.63,200]]],
  asia:["Ásia", [[35.68,139.7,200],[22.3,114.17,150]]]
};
let camTab = "goiania", camAll = false; const camCache = {};
async function renderCams(){
  $("#cam-tabs").innerHTML = Object.entries(CAM_TABS).map(([k,[n]]) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k===camTab}">${esc(n)}</button>`).join("");
  let list;
  if (camTab === "goiania") list = gynCams().filter(c => c.type === "windy");
  else if (!opts.windyKey){ $("#cam-grid").innerHTML = `<div class="cam-msg">Para webcams de outras regiões, cole a chave grátis do Windy nas opções da camada Câmeras (ou na página <a href="cameras.html">Câmeras</a>). Crie em <a href="https://api.windy.com/keys" target="_blank" rel="noopener">api.windy.com/keys</a>.</div>`; $("#cams-count").textContent = ""; return; }
  else {
    if (!camCache[camTab]){
      $("#cam-grid").innerHTML = `<div class="cam-msg">Buscando webcams…</div>`;
      try{ camCache[camTab] = (await Promise.all(CAM_TABS[camTab][1].map(([la,lo,km]) => M.windyNearby(la, lo, km).catch(() => [])))).flat().slice(0, 12); }
      catch(e){ camCache[camTab] = []; }
    }
    list = camCache[camTab];
  }
  $("#cams-count").textContent = list.length ? `${list.length} câmeras` : "";
  const full = list; if (!camAll) list = list.slice(0, 6);
  $("#cam-grid").innerHTML = list.length ? list.map(c => `<button type="button" class="ctile" data-id="${esc(c.id)}" title="${esc(c.name)}">
      ${c.thumb ? `<img src="${esc(c.thumb)}" alt="" loading="lazy">` : `<span class="ph">Toque para assistir</span>`}
      <span class="bdg ${c.type==="windy"?"on":""}">${c.type==="windy"?"ao vivo":"link"}</span>
      <span class="cap">${esc(c.addr || c.name)}<small>${esc(c.source||"")}</small></span></button>`).join("")
    : `<div class="cam-msg">Nenhuma webcam pública encontrada nessa região.</div>`;
  if (full.length > 6) $("#cam-grid").insertAdjacentHTML("beforeend", `<button type="button" class="cam-more" id="cam-more">${camAll ? "Mostrar menos" : `Ver todas as ${full.length}`}</button>`);
  M._camList = full;
}
$("#cam-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; camTab = b.dataset.k; camAll = false; renderCams(); });
$("#cam-grid").addEventListener("click", e => {
  if (e.target.closest("#cam-more")){ camAll = !camAll; renderCams(); return; }
  const t = e.target.closest(".ctile"); if (!t) return;
  const c = (M._camList || []).find(x => x.id === t.dataset.id); if (!c) return;
  if (c.type === "windy"){ t.querySelector("img,.ph")?.remove(); if (!t.querySelector("iframe")) t.insertAdjacentHTML("afterbegin", `<iframe src="${M.windyPlayer(c.windy)}" title="${esc(c.name)}" allowfullscreen></iframe>`); }
  else window.open(c.url, "_blank", "noopener");
});
renderCams();

/* ---------- síntese do dia (usa a cobertura dos incidentes já carregada) ---------- */
function renderSynth(){
  const box = $("#synth"); if (!box || !M.synth) return;
  const list = M.allIncidents().map(inc => { const r = M.incidentReport(inc, 7); return r ? {inc, arts:r.kept} : null; }).filter(Boolean);
  if (!list.length){ box.innerHTML = `<p class="note">Montando a síntese a partir das manchetes dos seus incidentes. Isso leva alguns minutos depois que o Monitor abre.</p>`; return; }
  const b = M.synth.build(list, {mkt});
  M._synth = b;
  const TAG = {foco:"Foco", acelera:"Acelera", liga:"Liga", brasil:"Brasil", brasilf:"Brasil", mercado:"Mercado", calmaria:"Calmo"};
  box.innerHTML = b.lines.length ? `<ul class="synth">${b.lines.slice(0, 5).map(l => `<li><span class="stag ${l.k === "foco" ? "foco" : ""}">${TAG[l.k] || "Nota"}</span><span>${esc(l.text)}${l.sub && l.sub.text ? `<br><a href="${esc(l.sub.url || "#")}" target="_blank" rel="noopener">${esc(l.sub.text)}</a>${l.sub.note ? ` <small>· ${esc(l.sub.note)}</small>` : ""}` : ""}</span></li>`).join("")}</ul>
    <p class="note" style="margin-top:8px">${list.length} de ${M.allIncidents().length} frentes carregadas · resumo automático das manchetes; confira as fontes.</p>` : `<p class="note">Sem matérias novas nas frentes que você acompanha.</p>`;
}
function renderBrief(){
  const q = L_.quake.ev, me = mideastNews, r = cyberData.ransom, dz = L_.disaster.ev;
  const parts = [];
  if (L_.mideast.on && me.length){
    const pl = {}; me.forEach(n => pl[n.place] = (pl[n.place]||0)+1);
    const top = Object.entries(pl).sort((a,b) => b[1]-a[1]).slice(0,3).map(([p,n]) => `${p} (${n})`).join(", ");
    parts.push(`<p><span class="k" style="--c:${L_.mideast.color}">Oriente Médio</span><b>${me.length}</b> notícias sobre operações militares. Mais citados: ${esc(top)}.</p>`);
  }
  if (L_.news.on && L_.news.ev.length){
    const cc = {}; L_.news.ev.forEach(a => a.ccs.forEach(c => cc[c] = (cc[c]||0)+1));
    const db = M._db || {c:{}};
    const top = Object.entries(cc).sort((a,b) => b[1]-a[1]).slice(0,3).map(([c,n]) => `${db.c[c]?.n || c} (${n})`).join(", ");
    parts.push(`<p><span class="k" style="--c:${L_.news.color}">Notícias</span><b>${L_.news.ev.length}</b> matérias no recorte "${esc(NEWS_PRESETS[opts.news][0])}".${top ? ` Países mais citados: ${esc(top)}.` : ""}</p>`);
  }
  if (L_.quake.on && q.length){
    const big = q.reduce((a,b) => b.mag > (a?.mag ?? -1) ? b : a, null);
    parts.push(`<p><span class="k" style="--c:${L_.quake.color}">Terremotos</span><b>${q.length}</b> registrados. O maior: <b>M ${big.mag.toFixed(1)}</b>, ${esc(big.title.split(" · ")[1]||"")}${big.tsunami ? ", com alerta de tsunami" : ""}.</p>`);
  }
  if (L_.disaster.on && dz.length){
    const cat = {}; dz.forEach(d => cat[d.meta] = (cat[d.meta]||0)+1);
    parts.push(`<p><span class="k" style="--c:${L_.disaster.color}">Desastres</span><b>${dz.length}</b> eventos ativos: ${esc(Object.entries(cat).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c,n]) => `${c.toLowerCase()} (${n})`).join(", "))}.</p>`);
  }
  if (L_.cyber.on && r.length){
    const g = {}; r.forEach(v => { if (v.group) g[v.group] = (g[v.group]||0)+1; });
    const tg = Object.entries(g).sort((a,b) => b[1]-a[1])[0];
    const br = r.filter(v => v.cc === "BR").length;
    parts.push(`<p><span class="k" style="--c:${L_.cyber.color}">Ciber</span><b>${r.length}</b> vítimas de ransomware publicadas${tg ? `; grupo mais ativo: <b>${esc(tg[0])}</b> (${tg[1]})` : ""}. Brasil: <b>${br}</b>.</p>`);
  }
  if (L_.weather.on && inmet.length){
    const go = inmet.filter(i => i.go);
    parts.push(`<p><span class="k" style="--c:${L_.weather.color}">Clima</span><b>${inmet.length}</b> avisos do INMET ativos no Brasil${go.length ? `; <b>${go.length}</b> incluem Goiás (${esc([...new Set(go.map(i => i.desc))].slice(0,3).join(", "))})` : "; nenhum para Goiás"}.</p>`);
  }
  if (L_.sea.on && seaStat.length){
    const hot = seaStat.filter(c => c.arr.length).sort((a,b) => b.arr.length - a.arr.length).slice(0,2);
    if (hot.length) parts.push(`<p><span class="k" style="--c:${L_.sea.color}">Rotas marítimas</span>Mais citados: ${hot.map(c => `<b>${esc(c.n)}</b> (${c.arr.length})`).join(", ")}.</p>`);
  }
  if (L_.outage.on && outages.length) parts.push(`<p><span class="k" style="--c:${L_.outage.color}">Internet</span>Apagões detectados em <b>${outages.length}</b> país${outages.length>1?"es":""}: ${esc(outages.slice(0,3).map(o => o.n).join(", "))}.</p>`);
  $("#brief").innerHTML = parts.length ? `<div class="brief">${parts.join("")}</div><p class="note" style="margin-top:10px">Contagens das fontes abertas no período de ${esc(opts.range)}. Não é análise: confira cada fonte.</p>` : `<p class="note">Aguardando as fontes…</p>`;
}

function renderTimeline(){
  const H = rangeH(), now = Date.now();
  const nb = H <= 1 ? 12 : H <= 6 ? 12 : H <= 24 ? 24 : H <= 48 ? 24 : 7;
  const span = H * 3600e3 / nb, start = now - H * 3600e3;
  const series = [["mideast", L_.mideast.ev], ["news", L_.news.ev], ["quake", L_.quake.ev], ["disaster", L_.disaster.ev], ["cyber", L_.cyber.ev]].filter(([k]) => L_[k].on);
  const bins = Array.from({length:nb}, () => ({}));
  let total = 0;
  for (const [k, arr] of series) for (const e of arr || []){ const i = Math.floor((e.t - start) / span); if (i >= 0 && i < nb){ bins[i][k] = (bins[i][k]||0)+1; total++; } }
  const half = Math.floor(nb/2);
  const sum = a => a.reduce((s,b) => s + Object.values(b).reduce((x,y) => x+y, 0), 0);
  const recent = sum(bins.slice(half)), earlier = sum(bins.slice(0, half));
  const trend = recent > earlier * 1.2 ? "Piorando" : recent < earlier * .8 ? "Melhorando" : "Estável";
  $("#tl-trend").textContent = `${trend.toLowerCase()} · ${recent} recentes vs ${earlier} antes`;
  const crit = criticalItems();
  const W = 400, Hh = 120, pad = 18, bw = (W - 8) / nb;
  const max = Math.max(1, ...bins.map(b => Object.values(b).reduce((x,y) => x+y, 0)));
  let bars = "";
  bins.forEach((b, i) => { let y = Hh - pad; for (const [k] of series){ const v = b[k] || 0; if (!v) continue; const h = v / max * (Hh - pad - 6); y -= h; bars += `<rect x="${4 + i*bw + 1}" y="${y.toFixed(1)}" width="${Math.max(1, bw-2).toFixed(1)}" height="${h.toFixed(1)}" fill="${L_[k].color}" rx="1"><title>${esc(L_[k].name)}: ${v}</title></rect>`; } });
  const lbl = i => { const d = new Date(start + i * span); return nb === 7 ? d.toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"}) : d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); };
  const ticks = [0, Math.floor(nb/2), nb-1].map(i => `<text x="${4 + i*bw + bw/2}" y="${Hh-4}" text-anchor="${i===0?"start":i===nb-1?"end":"middle"}" fill="var(--muted)" font-size="9" font-family="JetBrains Mono, monospace">${lbl(i)}</text>`).join("");
  $("#timeline").innerHTML = `<div class="tl-stats"><div><b style="color:var(--a-alto)">${crit.filter(c => c.sv === "c").length}</b><span>Críticos</span></div><div><b>${total}</b><span>Eventos · ${esc(opts.range)}</span></div><div><b class="word">${trend}</b><span>Tendência</span></div></div>
    <svg class="tl-chart" viewBox="0 0 ${W} ${Hh}" preserveAspectRatio="none" role="img" aria-label="Eventos por intervalo">
      ${[.25,.5,.75].map(f => `<line x1="0" x2="${W}" y1="${(Hh-pad) - f*(Hh-pad-6)}" y2="${(Hh-pad) - f*(Hh-pad-6)}" stroke="var(--line)" stroke-width="1"/>`).join("")}${bars}${ticks}</svg>
    <div class="tl-key">${series.map(([k]) => `<span><i style="background:${L_[k].color}"></i>${esc(L_[k].name)}</span>`).join("")}</div>
    <ul class="crit">${crit.slice(0,8).map(c => `<li><span class="sv ${c.sv}">${c.sv==="c"?"Crítico":c.sv==="h"?"Alto":"Médio"}</span>${c.href?`<a href="${esc(c.href)}" target="_blank" rel="noopener">${esc(c.title)}</a>`:esc(c.title)}<small>${esc(c.meta)} · ${M.ago(c.t)}</small></li>`).join("") || `<li class="note">Nada crítico no período.</li>`}</ul>`;
}
function criticalItems(){
  const out = [];
  L_.quake.on && L_.quake.ev.forEach(q => { if (q.mag >= 6 || q.tsunami) out.push({sv:"c", t:q.t, title:q.title, meta:"Terremoto" + (q.tsunami ? " · tsunami" : "")}); else if (q.mag >= 5) out.push({sv:"h", t:q.t, title:q.title, meta:"Terremoto"}); });
  L_.flight.on && L_.flight.ev.forEach(f => out.push({sv:"c", t:f.t, title:f.title, meta:"Voo em emergência"}));
  L_.mideast.on && mideastNews.filter(n => /missile|míssil|killed|mortos|strike|bombard|airstrike/i.test(n.title)).slice(0, 6).forEach(n => out.push({sv:"h", t:n.t, title:n.title, meta:n.place, href:n.href}));
  cyberData.kev.filter(v => v.knownRansomwareCampaignUse === "Known" && Date.now() - Date.parse(v.dateAdded) < 7*864e5).forEach(v => out.push({sv:"h", t:Date.parse(v.dateAdded), title:`${v.cveID} · ${v.vendorProject} ${v.product}`, meta:"Falha explorada por ransomware", href:`https://nvd.nist.gov/vuln/detail/${v.cveID}`}));
  L_.cyber.on && cyberData.ransom.filter(v => v.cc === "BR").slice(0,3).forEach(v => out.push({sv:"m", t:v.t, title:`${v.name} (${v.group})`, meta:"Ransomware no Brasil"}));
  L_.weather.on && inmet.forEach(i => { const sv = (SEV[i.sev]||["m"])[0]; if (sv === "c" || (i.go && sv !== "m")) out.push({sv, t:i.t, title:`${i.desc} · ${i.sev}`, meta:i.go ? "INMET · inclui Goiás" : "INMET · " + i.estados.split(",").slice(0,3).join(", ")}); else if (i.go) out.push({sv:"m", t:i.t, title:`${i.desc} · ${i.sev}`, meta:"INMET · Goiás"}); });
  L_.outage.on && outages.slice(0, 3).forEach(o => out.push({sv:"h", t:Date.now(), title:`Apagão de internet · ${o.n}`, meta:`IODA · ${o.ev} eventos`, href:`https://ioda.inetintel.cc.gatech.edu/country/${o.cc}`}));
  L_.sea.on && seaStat.filter(c => c.lv === "alto").forEach(c => out.push({sv:"h", t:c.arr[0]?.t || Date.now(), title:`${c.n}: ${c.arr.length} notícias sobre navegação`, meta:"Rotas marítimas", href:c.arr[0]?.url}));
  return out.sort((a,b) => (a.sv > b.sv ? 1 : a.sv < b.sv ? -1 : b.t - a.t)).sort((a,b) => ({c:0,h:1,m:2})[a.sv] - ({c:0,h:1,m:2})[b.sv]);
}

const THEATERS = [
  ["Oriente Médio","oriente",["IL","PS","LB","SY","IR","IQ","YE","JO","SA","AE","QA","OM","KW","BH","EG","TR","CY"]],
  ["Ucrânia e Rússia","europa",["UA","RU","BY","MD"]],
  ["Ásia-Pacífico","asia",["CN","TW","KP","KR","JP","PH","IN","PK"]],
  ["África e Sahel","africa",["SD","SS","ML","NE","BF","NG","CD","ET","SO","LY"]],
  ["América do Sul","americas",["VE","CO","AR","PE","CL","BO","EC","PY","UY"]],
  ["Brasil","brasil",["BR"]]
];
function renderTheaters(){
  const rows = THEATERS.map(([n, reg, ccs]) => {
    const t = {me:0, news:0, ransom:0, score:0}; let topC = null, topS = 0;
    ccs.forEach(cc => { const s = scores[cc]; if (!s) return; t.me += s.me; t.news += s.news; t.ransom += s.ransom; t.score += s.score; if (s.score > topS){ topS = s.score; topC = cc; } });
    return {n, reg, t, topC};
  });
  const max = Math.max(1, ...rows.map(r => r.t.score));
  const db = M._db || {c:{}};
  $("#theaters").innerHTML = rows.map(r => {
    const lv = r.t.score >= max*.6 ? ["CRÍTICO", ALERT.alto] : r.t.score >= max*.25 ? ["ELEVADO", ALERT.elev] : r.t.score >= 1 ? ["MONITORANDO", ALERT.mon] : ["CALMO", "var(--line2)"];
    return `<button type="button" class="th" data-reg="${r.reg}" style="--lv:${lv[1]}"><div class="h"><b>${esc(r.n)}</b><span class="lvl">${lv[0]}</span></div>
      <div class="m"><span><b>${r.t.me}</b> operações</span><span><b>${r.t.news}</b> notícias</span><span><b>${r.t.ransom}</b> ransomware</span>${r.topC ? `<span>foco: <b>${esc(db.c[r.topC]?.n || r.topC)}</b></span>` : ""}</div></button>`;
  }).join("");
}
$("#theaters").addEventListener("click", e => { const b = e.target.closest(".th"); if (!b) return; $("#region").value = b.dataset.reg; $("#region").dispatchEvent(new Event("change")); });

function renderMideast(){
  const places = {}; mideastNews.forEach(n => places[n.place] = (places[n.place]||0)+1);
  const top = Object.entries(places).sort((a,b) => b[1]-a[1]).slice(0,10);
  $("#me-count").textContent = mideastNews.length ? `${mideastNews.length} · ${opts.range}` : "";
  $("#mideast").innerHTML = `
    <div class="cyhead"><span class="label">Lugares mais citados</span></div>
    <div style="padding:0 12px 10px">${top.length ? top.map(([p,n]) => `<span class="tag">${esc(p)} ${n}</span>`).join("") : `<span class="note">${L_.mideast.on ? "Carregando…" : "Ligue a camada Oriente Médio."}</span>`}</div>
    <ul class="feed">${mideastNews.slice(0,20).map(it => `<li><a class="it" href="${esc(it.href)}" target="_blank" rel="noopener" style="--c:${L_.mideast.color}"><span class="bar"></span><span><span class="tt">${esc(it.title)}</span><div class="mt">${esc(it.meta)} · ${M.ago(it.t)}</div></span></a></li>`).join("")}</ul>
    <div class="cyhead"><span class="label">Fontes da região</span></div>
    <ul class="feed">${MIDEAST_LINKS.map(([n,u,d]) => `<li><a class="it" href="${esc(u)}" target="_blank" rel="noopener" style="--c:var(--line2)"><span class="bar"></span><span><span class="tt">${esc(n)}</span><div class="mt">${esc(d)}</div></span></a></li>`).join("")}</ul>`;
}

function renderCyber(){
  const r = cyberData.ransom, c2 = cyberData.c2, kev = cyberData.kev;
  const groups = {}; r.forEach(v => { if (v.group) groups[v.group] = (groups[v.group]||0)+1; });
  const topG = Object.entries(groups).sort((a,b) => b[1]-a[1]).slice(0,6);
  const fams = {}; c2.forEach(s => fams[s.malware] = (fams[s.malware]||0)+1);
  const br = r.filter(v => v.cc === "BR");
  $("#cy-count").textContent = r.length ? `${r.length} vítimas · ${c2.length} C2` : "";
  $("#cyber").innerHTML = `
    <div class="cyhead"><span class="label">Grupos de ransomware mais ativos</span></div>
    <ul class="feed">${topG.length ? topG.map(([g,n]) => `<li><a class="it" href="https://www.ransomware.live/group/${encodeURIComponent(g)}" target="_blank" rel="noopener" style="--c:${L_.cyber.color}"><span class="bar"></span><span><span class="tt">${esc(g)}</span><div class="mt">${n} vítimas no período</div></span></a></li>`).join("") : `<li class="note" style="padding:0 12px 10px">Ligue a camada Ransomware.</li>`}</ul>
    <div class="cyhead"><span class="label">Brasil · vítimas</span></div>
    <ul class="feed">${br.length ? br.slice(0,6).map(v => `<li><a class="it" href="https://www.ransomware.live/country/br" target="_blank" rel="noopener" style="--c:${L_.cyber.color}"><span class="bar"></span><span><span class="tt">${esc(v.name)}</span><div class="mt">${esc(v.group)}${v.sector?" · "+esc(v.sector):""} · ${M.ago(v.t)}</div></span></a></li>`).join("") : `<li class="note" style="padding:0 12px 10px">Nenhuma vítima brasileira no período.</li>`}</ul>
    <div class="cyhead"><span class="label">Falhas exploradas · CISA KEV</span></div>
    <ul class="feed">${kev.length ? kev.slice(0,10).map(v => `<li><a class="it" href="https://nvd.nist.gov/vuln/detail/${esc(v.cveID)}" target="_blank" rel="noopener" style="--c:${v.knownRansomwareCampaignUse==="Known"?L_.cyber.color:"var(--warn)"}"><span class="bar"></span><span><span class="tt">${esc(v.cveID)} · ${esc(v.vendorProject)} ${esc(v.product)}</span><div class="mt">${esc(v.vulnerabilityName||"")} · ${esc(v.dateAdded)}${v.knownRansomwareCampaignUse==="Known"?" · usada em ransomware":""}</div></span></a></li>`).join("") : `<li class="note" style="padding:0 12px 10px">${cyberData.kevErr ? "Não carregou: " + esc(cyberData.kevErr) : "Carregando…"}</li>`}</ul>
    <div class="cyhead"><span class="label">Apagões de internet · IODA</span></div>
    <ul class="feed">${outages.length ? outages.slice(0,6).map(o => `<li><a class="it" href="https://ioda.inetintel.cc.gatech.edu/country/${esc(o.cc)}" target="_blank" rel="noopener" style="--c:${L_.outage.color}"><span class="bar"></span><span><span class="tt">${esc(o.n)}</span><div class="mt">${o.ev} eventos · intensidade ${Math.round(o.score).toLocaleString("pt-BR")}</div></span></a></li>`).join("") : `<li class="note" style="padding:0 12px 10px">${L_.outage.on ? "Nenhum apagão detectado no período." : "Ligue a camada Apagões de internet."}</li>`}</ul>
    <div class="cyhead"><span class="label">Botnets ativas · Feodo</span></div>
    <div style="padding:0 12px 12px">${Object.keys(fams).length ? Object.entries(fams).sort((a,b) => b[1]-a[1]).map(([f,n]) => `<span class="tag">${esc(f)} ${n}</span>`).join("") : `<span class="note">Ligue a camada Servidores C2.</span>`}</div>`;
}

let feedItems = [], feedFilter = "";
function renderFeed(){
  feedItems = Object.values(L_).filter(l => l.on).flatMap(l => l.items || []).filter(it => !feedFilter || (it.title + " " + (it.meta||"")).toLowerCase().includes(feedFilter)).sort((a,b) => b.t - a.t).slice(0, 80);
  $("#feed-count").textContent = feedFilter ? `filtro: "${feedFilter}" · ${feedItems.length}` : (feedItems.length ? `${feedItems.length}` : "");
  $("#feed").innerHTML = feedItems.length ? feedItems.map((it, i) => `<li><button type="button" data-i="${i}" style="--c:${L_[it.layer].color}"><span class="bar"></span><span><span class="tt">${esc(it.title)}</span><div class="mt">${esc(L_[it.layer].name)} · ${esc(it.meta||"")} · ${M.ago(it.t)}</div></span></button></li>`).join("")
    : `<li class="note" style="padding:12px">${feedFilter ? "Nada encontrado com esse termo." : "Nenhum evento ainda."}</li>`;
}
$("#feed").addEventListener("click", e => {
  const b = e.target.closest("button[data-i]"); if (!b) return;
  const it = feedItems[+b.dataset.i];
  if (it.cam){ camFocus(it.cam); return; }
  map.flyTo(it.ll, Math.max(map.getZoom(), ["news","cyber"].includes(it.layer) ? 4 : it.layer === "mideast" ? 7 : 6), {duration:.9});
  setTimeout(() => it.marker && it.marker.openPopup(), 950);
});

/* ---------- clima: avisos do INMET ---------- */
let inmet = [];
const SEV = {"Grande Perigo":["c","#E5484D"], "Perigo":["h","#F2913D"], "Perigo Potencial":["m","#E8C547"]};
loaders.weather = async () => {
  const d = await M.get("https://apiprevmet3.inmet.gov.br/avisos/ativos", {prefer:"proxy", timeout:25000});
  const all = [...(d.hoje || []), ...(d.futuro || [])];
  const g = L_.weather.group; g.clearLayers();
  const seen = new Set(); inmet = [];
  for (const a of all){
    if (seen.has(a.id)) continue; seen.add(a.id);
    const go = /Goiás/.test(a.estados || "");
    const item = {id:a.id, t:Date.parse(String(a.inicio||"").replace(" ","T")+":00-03:00") || Date.now(), fim:a.fim, desc:a.descricao, sev:a.severidade, color:a.aviso_cor || "#E8C547",
      estados:a.estados || "", go, riscos:(a.riscos||[]).join(" "), instr:(a.instrucoes||[]).slice(0,4), inicio:a.inicio};
    inmet.push(item);
    let geo = null; try{ geo = typeof a.poligono === "string" ? JSON.parse(a.poligono) : a.poligono; }catch(e){}
    if (geo){
      const lyr = L.geoJSON(geo, {style:{color:item.color, weight:1.2, opacity:.9, fillColor:item.color, fillOpacity: item.sev === "Grande Perigo" ? .28 : .14, dashArray: item.t > Date.now() ? "4 4" : null}})
        .bindPopup(pop(`${item.desc} · ${item.sev}`, `${esc(item.inicio)} até ${esc(item.fim)} · INMET`,
          `<p style="margin:4px 0">${esc(item.riscos)}</p><p class="note" style="margin:4px 0">${esc(item.estados)}</p>${item.instr.length ? `<ul>${item.instr.map(i => `<li>${esc(i)}</li>`).join("")}</ul>` : ""}<a href="https://alertas2.inmet.gov.br/${esc(a.id_aviso||"")}" target="_blank" rel="noopener">Aviso no INMET</a>`), {maxWidth:340});
      lyr.addTo(g); item.layer = lyr;
      try{ item.ll = lyr.getBounds().getCenter(); }catch(e){}
    }
  }
  inmet.sort((a,b) => (b.go - a.go) || ({c:0,h:1,m:2}[(SEV[a.sev]||["m"])[0]] - {c:0,h:1,m:2}[(SEV[b.sev]||["m"])[0]]));
  L_.weather._n = inmet.length;
  return inmet.filter(i => i.ll).slice(0, 15).map(i => ({layer:"weather", t:i.t, title:`${i.desc} · ${i.sev}`, meta:i.go ? "Goiás e região" : i.estados.split(",").slice(0,3).join(", "), ll:[i.ll.lat, i.ll.lng], marker:i.layer}));
};
let wxFilter = "go";
function renderWeather(){
  const list = wxFilter === "go" ? inmet.filter(i => i.go) : inmet;
  $("#wx-count").textContent = inmet.length ? `${inmet.filter(i => i.go).length} em Goiás · ${inmet.length} no Brasil` : "";
  $("#weather").innerHTML = `<div class="chips" style="padding:10px 12px 6px"><button type="button" class="chip" data-wx="go" aria-pressed="${wxFilter==="go"}">Goiás</button><button type="button" class="chip" data-wx="br" aria-pressed="${wxFilter==="br"}">Brasil</button></div>
    <ul class="feed">${list.length ? list.slice(0, 25).map((i, n) => `<li><button type="button" data-wx-i="${inmet.indexOf(i)}" style="--c:${esc(i.color)}"><span class="bar"></span><span><span class="tt">${esc(i.desc)} <span class="sv ${(SEV[i.sev]||["m"])[0]}" style="margin-left:4px">${esc(i.sev)}</span></span><div class="mt">${esc(i.inicio)} → ${esc(i.fim)} · ${esc(i.estados.split(",").slice(0,4).join(", "))}${i.estados.split(",").length > 4 ? "…" : ""}</div></span></button></li>`).join("")
      : `<li class="note" style="padding:12px">${L_.weather.on ? (inmet.length ? "Nenhum aviso ativo para Goiás." : "Carregando avisos…") : "Ligue a camada Clima (INMET)."}</li>`}</ul>`;
}
$("#weather").addEventListener("click", e => {
  const c = e.target.closest("[data-wx]"); if (c){ wxFilter = c.dataset.wx; renderWeather(); return; }
  const b = e.target.closest("[data-wx-i]"); if (!b) return;
  const i = inmet[+b.dataset.wxI]; if (!i || !i.layer) return;
  map.flyToBounds(i.layer.getBounds(), {duration:.9, maxZoom:7}); setTimeout(() => i.layer.openPopup(), 950);
});

/* ---------- apagões de internet (IODA) ---------- */
let outages = [];
loaders.outage = async () => {
  const until = Math.floor(Date.now()/1000), from = until - Math.max(6, rangeH()) * 3600;
  const d = await M.get(`https://api.ioda.inetintel.cc.gatech.edu/v2/outages/summary?entityType=country&from=${from}&until=${until}`, {timeout:25000});
  const rows = d.data || d.summaries || d.result || [];
  const db = await M.countries();
  const g = L_.outage.group; g.clearLayers(); outages = [];
  for (const r of rows){
    const cc = String(r.entity?.code || r.entityCode || "").toUpperCase(); const c = db.c[cc]; if (!c) continue;
    const score = +(r.scores?.overall ?? r.score ?? 0); if (!score) continue;
    const ev = r.event_cnt ?? r.eventCnt ?? 0;
    outages.push({cc, n:c.n, score, ev, lat:c.lat, lon:c.lon});
  }
  outages.sort((a,b) => b.score - a.score);
  const max = Math.max(1, ...outages.map(o => o.score));
  const items = [];
  for (const o of outages){
    const rel = Math.log10(o.score + 1) / Math.log10(max + 1);
    const m = L.circleMarker([o.lat - 1, o.lon - 1], {renderer:canvas, radius:5 + rel * 14, color:L_.outage.color, weight:2, fillColor:L_.outage.color, fillOpacity:.12, dashArray:"1 4", lineCap:"round"})
      .bindPopup(pop(`${o.n} · apagão de internet`, `${o.ev} evento${o.ev===1?"":"s"} detectado${o.ev===1?"":"s"} · intensidade ${Math.round(o.score).toLocaleString("pt-BR")}`,
        `<p class="note" style="margin:4px 0">Queda de conectividade medida pelo IODA (rotas BGP, sondagens e tráfego).</p><a href="https://ioda.inetintel.cc.gatech.edu/country/${esc(o.cc)}" target="_blank" rel="noopener">Ver gráfico no IODA</a>`));
    m.addTo(g);
    o.marker = m;
    if (items.length < 8) items.push({layer:"outage", t:Date.now(), title:`Apagão de internet · ${o.n}`, meta:`${o.ev} eventos`, ll:[o.lat, o.lon], marker:m});
  }
  L_.outage._n = outages.length;
  return items;
};

/* ---------- rotas marítimas ---------- */
const CHOKES = [
  ["Estreito de Ormuz",[26.57,56.25],["hormuz","ormuz"]],
  ["Bab el-Mandeb",[12.58,43.33],["bab el-mandeb","bab al-mandab","mandeb"]],
  ["Mar Vermelho",[20.0,38.5],["red sea","mar vermelho","houthi","houthis"]],
  ["Canal de Suez",[30.5,32.35],["suez"]],
  ["Estreito de Malaca",[2.5,101.0],["malacca","malaca"]],
  ["Bósforo e Mar Negro",[41.12,29.07],["bosphorus","bósforo","black sea","mar negro"]],
  ["Estreito de Taiwan",[24.0,119.5],["taiwan strait","estreito de taiwan"]],
  ["Mar do Sul da China",[12.0,114.0],["south china sea","mar do sul da china"]],
  ["Canal do Panamá",[9.08,-79.68],["panama canal","canal do panamá"]],
  ["Estreito de Gibraltar",[35.95,-5.6],["gibraltar"]]
].map(([n, ll, t]) => ({n, ll, rx:new RegExp("(?<![\\p{L}])(" + t.join("|") + ")(?![\\p{L}])", "iu")}));
const SEA_QUERY = '(Hormuz OR "Red Sea" OR "Bab el-Mandeb" OR Suez OR Malacca OR Bosphorus OR "Black Sea" OR "Taiwan Strait" OR "South China Sea" OR "Panama Canal") (ship OR vessel OR tanker OR shipping OR navy OR navio OR petroleiro)';
let seaStat = [];
loaders.sea = async () => {
  const d = await gdelt(SEA_QUERY);
  const g = L_.sea.group; g.clearLayers();
  seaStat = CHOKES.map(c => ({...c, arr:[]}));
  const seen = new Set();
  for (const a of d.articles || []){
    const k = (a.title||"").toLowerCase().slice(0,80); if (seen.has(k)) continue; seen.add(k);
    const t = gdeltTime(a.seendate);
    for (const c of seaStat) if (c.rx.test(a.title || "")){ c.arr.push({...a, t}); break; }
  }
  const items = [];
  for (const c of seaStat){
    const n = c.arr.length;
    c.lv = n >= 8 ? "alto" : n >= 3 ? "elev" : n >= 1 ? "mon" : "";
    const colr = c.lv ? ALERT[c.lv] : "var(--dim)";
    c.marker = L.marker(c.ll, {icon:L.divIcon({className:"", html:`<div class="choke" style="--k:${c.lv ? ALERT[c.lv] : "#56656F"}"></div>`, iconSize:[16,16], iconAnchor:[8,8]}), title:c.n})
      .bindPopup(pop(c.n, `${n} notícia${n===1?"":"s"} sobre navegação · ${opts.range}`,
        `${n ? `<ul>${c.arr.slice(0,6).map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a> <span class="muted">${esc(a.domain||"")}</span></li>`).join("")}</ul>` : `<p class="note">Sem notícias no período.</p>`}
        <a href="https://www.marinetraffic.com/en/ais/home/centerx:${c.ll[1]}/centery:${c.ll[0]}/zoom:7" target="_blank" rel="noopener">Navios agora (MarineTraffic)</a> · <a href="https://www.ukmto.org/recent-incidents" target="_blank" rel="noopener">UKMTO</a>`), {maxWidth:340}).addTo(g);
    for (const a of c.arr.slice(0, 3)) items.push({layer:"sea", t:a.t, title:a.title, meta:`${c.n} · ${a.domain||""}`, ll:c.ll, marker:c.marker, href:a.url});
  }
  L_.sea._n = seaStat.reduce((s, c) => s + c.arr.length, 0);
  return items;
};
function renderSea(){
  const LV = {alto:"CRÍTICO", elev:"ELEVADO", mon:"MONITORANDO", "":"CALMO"};
  const list = [...seaStat].sort((a,b) => b.arr.length - a.arr.length);
  $("#sea-count").textContent = list.length ? `${list.filter(c => c.lv === "alto" || c.lv === "elev").length} em atenção` : "";
  $("#sea").innerHTML = list.length ? list.map((c, i) => `<button type="button" class="th" data-sea="${esc(c.n)}" style="--lv:${c.lv ? ALERT[c.lv] : "var(--line2)"}"><div class="h"><b>${esc(c.n)}</b><span class="lvl">${LV[c.lv||""]}</span></div>
      <div class="m"><span><b>${c.arr.length}</b> notícias</span>${c.arr[0] ? `<span style="white-space:normal">${esc(c.arr[0].title.slice(0, 90))}${c.arr[0].title.length > 90 ? "…" : ""}</span>` : ""}</div></button>`).join("")
    : `<p class="note">${L_.sea.on ? "Carregando…" : "Ligue a camada Rotas marítimas."}</p>`;
}
$("#sea").addEventListener("click", e => { const b = e.target.closest("[data-sea]"); if (!b) return; const c = seaStat.find(x => x.n === b.dataset.sea); if (!c) return; map.flyTo(c.ll, 6, {duration:.9}); setTimeout(() => c.marker.openPopup(), 950); });

/* ---------- alertas por palavra-chave ---------- */
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
let kwTerms = M.store.get("kw", []), kwHits = M.store.get("kwHits", []), kwSeen = new Set(M.store.get("kwSeen", [])), kwUnread = 0;
function kwSave(){ M.store.set("kw", kwTerms); M.store.set("kwHits", kwHits.slice(0, 60)); M.store.set("kwSeen", [...kwSeen].slice(-800)); }
async function loadKw(){
  clearTimeout(loadKw._t);
  if (kwTerms.length){
    const q = "(" + kwTerms.map(t => /\s/.test(t) ? `"${t.replace(/"/g,"")}"` : t).join(" OR ") + ")";
    try{
      const d = await gdelt(q);
      const pool = [...(d.articles || []).map(a => ({t:gdeltTime(a.seendate), title:a.title, url:a.url, domain:a.domain})),
                    ...L_.news.ev, ...(L_.mideast.ev || []), ...seaStat.flatMap(c => c.arr.map(a => ({t:a.t, title:a.title, url:a.url, domain:a.domain})))];
      const fresh = [];
      const first = !kwSeen.size;
      for (const a of pool){
        if (!a.url || kwSeen.has(a.url)) continue;
        const term = kwTerms.find(t => norm(a.title).includes(norm(t)));
        if (!term) continue;
        kwSeen.add(a.url);
        const hit = {t:a.t, title:a.title, url:a.url, domain:a.domain || "", term};
        kwHits.unshift(hit); fresh.push(hit);
      }
      kwHits.sort((a,b) => b.t - a.t); kwHits = kwHits.slice(0, 60);
      if (fresh.length && !first){
        kwUnread += fresh.length; notify(fresh); M.tg && M.tg.keywords(fresh);
      }
      kwSave();
    }catch(e){ $("#kw-msg").textContent = "Não consegui consultar agora: " + e.message; }
  }
  renderKw();
  loadKw._t = setTimeout(loadKw, 15*60e3);
}
function notify(fresh){
  document.title = `(${kwUnread}) 🌻 Clície · Monitor`;
  $("#alerts-btn").innerHTML = `<span aria-hidden="true">🔔</span> Alertas <span class="cnt">${kwUnread}</span>`;
  if (!("Notification" in window) || Notification.permission !== "granted") return;
  fresh.slice(0, 3).forEach(h => { try{ const n = new Notification(`Clície · "${h.term}"`, {body:h.title, tag:h.url}); n.onclick = () => { window.focus(); window.open(h.url, "_blank", "noopener"); }; }catch(e){} });
  if (fresh.length > 3) try{ new Notification("Clície", {body:`Mais ${fresh.length - 3} notícias com seus termos.`}); }catch(e){}
}
function renderKw(){
  const perm = !("Notification" in window) ? "unsupported" : Notification.permission;
  $("#kw-count").textContent = kwHits.length ? `${kwHits.length} encontradas` : "";
  $("#kw").innerHTML = `<form class="row" id="kw-form" style="gap:6px"><div class="field grow"><input id="kw-in" type="text" placeholder='Termo: Goiânia, "Estreito de Ormuz", ransomware Brasil' aria-label="Novo termo de alerta" maxlength="60"></div><button class="btn small primary" type="submit">Adicionar</button></form>
    <div class="chips" style="margin:8px 0">${kwTerms.map(t => `<button type="button" class="chip" data-kw-rm="${esc(t)}" title="Remover">${esc(t)} ✕</button>`).join("") || `<span class="note">Nenhum termo ainda.</span>`}</div>
    <div class="row" style="gap:8px;margin-bottom:8px;align-items:center">${perm === "granted" ? `<span class="note">Notificações ativas neste navegador.</span>` : perm === "denied" ? `<span class="note">Notificações bloqueadas no navegador. Libere nas configurações do site.</span>` : perm === "unsupported" ? `<span class="note">Este navegador não mostra notificações.</span>` : `<button class="btn small" type="button" id="kw-perm">Ativar notificações</button>`}<span class="note" id="kw-msg"></span></div>
    <ul class="crit">${kwHits.slice(0, 20).map(h => `<li><span class="sv m">${esc(h.term)}</span><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.title)}</a><small>${esc(h.domain)} · ${M.ago(h.t)}</small></li>`).join("") || `<li class="note">${kwTerms.length ? "Nada novo com esses termos ainda. A Clície verifica a cada 15 minutos enquanto estiver aberta." : "Cadastre termos e a Clície avisa quando aparecerem nas notícias."}</li>`}</ul>`;
  $("#kw-form").onsubmit = e => { e.preventDefault(); const t = $("#kw-in").value.trim(); if (!t || kwTerms.includes(t)) return; kwTerms.push(t); kwSave(); renderKw(); loadKw(); };
  const p = $("#kw-perm"); if (p) p.onclick = async () => { try{ await Notification.requestPermission(); }catch(e){} renderKw(); };
}
$("#kw").addEventListener("click", e => { const b = e.target.closest("[data-kw-rm]"); if (!b) return; kwTerms = kwTerms.filter(t => t !== b.dataset.kwRm); kwSave(); renderKw(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && kwUnread){ kwUnread = 0; document.title = "🌻 Clície · Monitor"; setTimeout(() => $("#alerts-btn").innerHTML = `<span aria-hidden="true">🔔</span> Alertas`, 8000); } });

/* ---------- incidentes acompanhados ---------- */
loaders.incident = async () => {
  const db = await M.countries();
  const g = L_.incident.group; g.clearLayers();
  const items = []; let n = 0;
  for (const inc of M.allIncidents()){
    (inc.countries || []).forEach((cc, k) => {
      const c = db.c[cc]; if (!c) return; n++;
      const m = L.marker([c.lat + .6, c.lon - .6], {icon:L.divIcon({className:"", html:`<div class="incpin" style="--ic:${esc(inc.color||"#E5484D")}">!</div>`, iconSize:[16,16], iconAnchor:[8,8]}), title:inc.name})
        .bindPopup(pop(inc.name, `${esc(inc.kind||"Incidente")} · ${esc(c.n)}`, `${inc.facts ? `<p style="margin:4px 0">${esc(inc.facts[0])}</p>` : ""}<a href="incidentes.html#${esc(inc.id)}">Abrir acompanhamento</a>`), {maxWidth:320}).addTo(g);
      if (k === 0) items.push({layer:"incident", t:Date.now() - 36e5, title:inc.name, meta:`${inc.kind||""} · ${c.n}`, ll:[c.lat, c.lon], marker:m});
    });
  }
  L_.incident._n = M.allIncidents().length;
  return items;
};
function renderIncStrip(){
  const W = M.wallets.all();
  $("#inc-strip").innerHTML = M.allIncidents().map(inc => {
    const cov = M.incidentCached(inc);
    const today = cov ? cov.filter(a => Date.now() - a.t < 864e5).length : null;
    const ws = W.filter(w => w.inc === inc.id), mv = ws.filter(w => w.moved).length;
    return `<a class="inc-card" href="incidentes.html#${esc(inc.id)}" style="--ic:${esc(inc.color||"#E5484D")}"><span>${esc(inc.kind||"Incidente")}</span><b>${esc(inc.name)}</b>
      <span>${cov ? `${cov.length} matérias em 7 dias · ${today} nas últimas 24h` : "abra o painel para carregar a cobertura"}${ws.length ? ` · ${ws.length} carteiras` : ""}${mv ? ` · <em class="mv">${mv} se mexeram</em>` : ""}</span>
      ${cov && cov[0] ? `<span style="color:var(--ink);font-family:var(--f-body);font-size:12.5px">${esc(cov[0].title)}</span>` : ""}</a>`;
  }).join("");
}

/* ---------- chuva: radar RainViewer + tempo agora (Open-Meteo) ---------- */
map.createPane("radar"); map.getPane("radar").style.zIndex = 320;
const radar = {on:false, frames:[], host:"", idx:0, layers:{}, timer:null, refresh:null};
function radarLayer(i){
  const f = radar.frames[i]; if (!f) return null;
  if (!radar.layers[f.path]) radar.layers[f.path] = L.tileLayer(`${radar.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, {pane:"radar", opacity:0, maxNativeZoom:7, maxZoom:19, attribution:'<a href="https://www.rainviewer.com/" target="_blank" rel="noopener">RainViewer</a>'}).addTo(map);
  return radar.layers[f.path];
}
/* a linha do tempo de baixo também comanda o radar de chuva: o quadro mostrado é o mais próximo do instante escolhido */
function radarFollow(){
  if (!radar.on || !radar.frames.length || typeof GL === "undefined") return;
  const past = radar.frames.filter(f => !f.nowcast); if (!past.length) return;
  const cur = GL.cur || Date.now(); let best = 0;
  for (let i = 0; i < past.length; i++) if (past[i].time * 1000 <= cur + 5 * 60e3) best = i;
  if (best !== radar.idx || !radar.layers[past[best].path] || radar.layers[past[best].path].options.opacity === 0) showFrame(best);
  const f = past[best]; if (f){ const d = new Date(f.time * 1000), before = cur < past[0].time * 1000 - 5 * 60e3;
    $("#rb-time").textContent = `radar das ${d.toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})}${before ? " (o radar só guarda cerca de 2 h)" : ""}`; }
}
function showFrame(i){
  radar.idx = i;
  radar.frames.forEach((f, j) => { const l = radar.layers[f.path]; if (l) l.setOpacity(0); });
  const l = radarLayer(i); if (l) l.setOpacity(.72);
  const nx = radarLayer(Math.min(i + 1, radar.frames.length - 1)); /* pré-carrega o próximo quadro */
  $("#rb-slider").value = i;
  const f = radar.frames[i];
  if (f){ const d = new Date(f.time * 1000); const mins = Math.round((Date.now() - d) / 60000); $("#rb-time").textContent = `${d.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})} · ${f.nowcast ? "previsão" : mins <= 10 ? "agora" : "há " + mins + " min"}`; }
}
async function loadRadar(){
  try{
    const d = await M.get("https://api.rainviewer.com/public/weather-maps.json", {timeout:15000});
    radar.host = d.host || "https://tilecache.rainviewer.com";
    const past = (d.radar?.past || []).map(f => ({...f})), now = (d.radar?.nowcast || []).map(f => ({...f, nowcast:true}));
    const newest = past.length ? past[past.length-1].path : null;
    const wasLast = radar.idx >= radar.frames.length - 1 - (radar.frames.filter(f => f.nowcast).length);
    radar.frames = past.concat(now);
    $("#rb-slider").max = Math.max(0, radar.frames.length - 1);
    const keep = new Set(radar.frames.map(f => f.path));
    Object.keys(radar.layers).forEach(p => { if (!keep.has(p)){ map.removeLayer(radar.layers[p]); delete radar.layers[p]; } });
    if (radar.on) showFrame(wasLast || !radar.timer ? Math.max(0, past.length - 1) : Math.min(radar.idx, radar.frames.length - 1)); radarFollow();
  }catch(e){ $("#rb-time").textContent = "radar indisponível agora"; }
}
async function nowAt(lat, lon){
  const d = await M.get(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&current=temperature_2m,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,wind_gusts_10m&hourly=precipitation_probability&forecast_hours=3&timezone=auto`, {timeout:12000});
  return d;
}
const WMO = {0:"céu limpo",1:"poucas nuvens",2:"parcialmente nublado",3:"nublado",45:"neblina",48:"neblina",51:"garoa fraca",53:"garoa",55:"garoa forte",61:"chuva fraca",63:"chuva",65:"chuva forte",66:"chuva congelante",67:"chuva congelante",71:"neve fraca",73:"neve",75:"neve forte",80:"pancadas fracas",81:"pancadas de chuva",82:"pancadas fortes",95:"trovoada",96:"trovoada com granizo",99:"trovoada com granizo"};
async function goianiaNow(){
  try{
    const d = await nowAt(-16.686, -49.264); const c = d.current || {};
    const prob = Math.max(...(d.hourly?.precipitation_probability || [0]));
    M._gyn = {prob, t:Date.now(), code:c.weather_code, pr:c.precipitation};
    $("#rb-now").innerHTML = `Goiânia agora: <b>${Math.round(c.temperature_2m)} °C</b> · ${esc(WMO[c.weather_code] || "")} · chuva <b>${(c.precipitation ?? 0).toLocaleString("pt-BR")} mm</b> · chance nas próximas 3h <b>${prob}%</b>`;
  }catch(e){ $("#rb-now").textContent = ""; }
}
function setRain(on){
  $("#rb-play").style.display = "none"; $("#rb-slider").style.display = "none"; radar.on = on; $("#rain-btn").setAttribute("aria-pressed", String(on)); $("#radarbar").hidden = !on; try{ renderRail(); }catch(e){}
  document.querySelector(".mapbox").classList.toggle("rain", on);
  M.store.set("rain", on);
  clearInterval(radar.refresh); clearInterval(radar.timer); radar.timer = null; $("#rb-play").setAttribute("aria-pressed","false"); $("#rb-play").textContent = "▶";
  if (on){ loadRadar().then(() => { showFrame(Math.max(0, radar.frames.filter(f => !f.nowcast).length - 1)); radarFollow(); }); goianiaNow(); radar.refresh = setInterval(() => { loadRadar(); goianiaNow(); }, 5*60e3); }
  else Object.values(radar.layers).forEach(l => l.setOpacity(0));
}
$("#rain-btn").addEventListener("click", () => setRain(!radar.on));
$("#rb-slider").addEventListener("input", e => { clearInterval(radar.timer); radar.timer = null; $("#rb-play").setAttribute("aria-pressed","false"); $("#rb-play").textContent = "▶"; showFrame(+e.target.value); });
$("#rb-play").addEventListener("click", () => {
  if (radar.timer){ clearInterval(radar.timer); radar.timer = null; $("#rb-play").setAttribute("aria-pressed","false"); $("#rb-play").textContent = "▶"; return; }
  $("#rb-play").setAttribute("aria-pressed","true"); $("#rb-play").textContent = "❚❚";
  radar.timer = setInterval(() => showFrame((radar.idx + 1) % Math.max(1, radar.frames.length)), 700);
});
map.on("click", async e => {
  if (!radar.on) return;
  const p = L.popup({maxWidth:260}).setLatLng(e.latlng).setContent(`<div class="pop">Consultando o tempo…</div>`).openOn(map);
  try{
    const d = await nowAt(e.latlng.lat, e.latlng.lng); const c = d.current || {};
    const prob = Math.max(...(d.hourly?.precipitation_probability || [0]));
    p.setContent(`<div class="pop wx-pop"><h4>Tempo agora</h4><div class="meta">${e.latlng.lat.toFixed(2)}, ${e.latlng.lng.toFixed(2)} · Open-Meteo</div>
      <div class="big">${Math.round(c.temperature_2m)} °C</div><div>${esc(WMO[c.weather_code] || "")}</div>
      <div class="note" style="margin-top:4px">Chuva agora ${(c.precipitation ?? 0).toLocaleString("pt-BR")} mm · umidade ${c.relative_humidity_2m}% · vento ${Math.round(c.wind_speed_10m)} km/h (rajadas ${Math.round(c.wind_gusts_10m)})<br>Chance de chuva nas próximas 3h: ${prob}%</div></div>`);
  }catch(err){ p.setContent(`<div class="pop">Não consegui consultar o tempo aqui.</div>`); }
});

/* ---------- Em alta ---------- */
let trends = {google:[], wiki:[], wikiEn:[], bsky:[], err:{}}, trTab = M.store.get("trTab", "google");
async function loadTrends(){
  const jobs = [["google", () => M.trends.google("BR")], ["wiki", async () => (await M.trends.wiki("pt")).arts], ["wikiEn", async () => (await M.trends.wiki("en")).arts], ["bsky", () => M.trends.bsky()]];
  await Promise.all(jobs.map(async ([k, f]) => { try{ trends[k] = await f(); trends.err[k] = null; }catch(e){ trends.err[k] = e.message; } }));
  refreshAll();
  clearTimeout(loadTrends._t); loadTrends._t = setTimeout(loadTrends, isLive() ? 5*60e3 : 15*60e3);
}
const TR_TABS = {google:"Google Brasil", wiki:"Wikipédia PT", wikiEn:"Wikipedia EN", bsky:"Bluesky"};
function renderTrends(){
  $("#tr-tabs").innerHTML = Object.entries(TR_TABS).map(([k, n]) => `<button type="button" role="tab" data-k="${k}" aria-selected="${k===trTab}">${esc(n)}</button>`).join("");
  const list = trends[trTab] || [];
  const sigQ = new Set((M._signals || []).map(s => M.norm(s.q || "")));
  $("#tr-count").textContent = list.length ? `${list.length} itens` : "";
  if (!list.length){ $("#trends").innerHTML = `<p class="note" style="padding:12px">${trends.err[trTab] ? "Não carregou: " + esc(trends.err[trTab]) : "Carregando…"}</p>`; return; }
  $("#trends").innerHTML = list.slice(0, 20).map((it, i) => {
    const cross = sigQ.has(M.norm(it.title)) ? `<span class="x">cruzado</span>` : "";
    if (trTab === "google") return `<div class="tr"><span class="n">${i+1}</span><span><a class="t" href="https://trends.google.com/trends/explore?geo=BR&q=${encodeURIComponent(it.title)}" target="_blank" rel="noopener">${esc(it.title)}</a>${cross}${it.news[0] ? `<small><a href="${esc(it.news[0].url)}" target="_blank" rel="noopener">${esc(it.news[0].title)}</a> · ${esc(it.news[0].source)}</small>` : ""}</span><span class="vol">${esc(it.traffic || "")}</span></div>`;
    if (trTab === "bsky") return `<div class="tr"><span class="n">${i+1}</span><span><a class="t" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.title)}</a>${cross}${it.desc ? `<small>${esc(it.desc)}</small>` : ""}</span><span></span></div>`;
    return `<div class="tr"><span class="n">${i+1}</span><span><a class="t" href="${esc(it.url)}" target="_blank" rel="noopener">${esc(it.title)}</a>${cross}${it.desc ? `<small>${esc(it.desc)}</small>` : ""}</span><span class="vol">${(it.views/1000).toLocaleString("pt-BR",{maximumFractionDigits:0})} mil${it.jump && it.jump >= 2 ? `<br><span style="color:var(--gold)">${it.jump.toFixed(1)}×</span>` : ""}</span></div>`;
  }).join("") + (trTab.startsWith("wiki") ? `<p class="note" style="padding:8px 12px">Artigos mais lidos ontem. “3×” = leituras em relação ao dia anterior.</p>` : "");
}
$("#tr-tabs").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; trTab = b.dataset.k; M.store.set("trTab", trTab); renderTrends(); });

/* ---------- Mercados ---------- */
let mkt = M.store.get("mktLast", null) || {};
async function loadMarkets(){
  try{ mkt = M.DEMO && M.demoMarkets ? M.demoMarkets() : await M.markets(true); $("#mkt-upd").textContent = "atualizado " + new Date().toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}); }
  catch(e){ $("#mkt-upd").textContent = "não atualizou: " + e.message; }
  refreshAll();
  clearTimeout(loadMarkets._t); loadMarkets._t = setTimeout(loadMarkets, isLive() ? 60e3 : 5*60e3);
}
function renderMktBar(){
  const bar = $("#mktbar"); if (!bar) return;
  const chips = M.MKT.map(m => { const q = mkt[m.k] || m; if (q.err || q.v == null) return ""; const pct = q.pct, cls = pct == null ? "fl" : pct > 0.05 ? "up" : pct < -0.05 ? "dn" : "fl";
    return `<span class="mb"><i>${esc(m.n)}</i><b>${M.fmtMkt(q)}</b>${pct != null ? `<em class="${cls}">${pct > 0 ? "▲" : pct < 0 ? "▼" : "•"} ${Math.abs(pct).toFixed(2)}%</em>` : ""}</span>`; }).join("");
  bar.innerHTML = chips ? `<div class="mb-track">${chips}${chips}</div>` : "";
}
function renderMarkets(){
  renderMktBar();
  $("#mkt").innerHTML = M.MKT.map(m => {
    const q = mkt[m.k] || m;
    if (q.err || q.v == null) return `<div class="mk err" title="${esc(q.err || "")}"><span>${esc(m.n)}</span><b>${q.err ? "sem dados" : "…"}</b></div>`;
    const pct = q.pct, cls = pct == null ? "fl" : pct > 0.05 ? "up" : pct < -0.05 ? "dn" : "fl";
    const chg = pct != null ? `${pct > 0 ? "▲" : pct < 0 ? "▼" : "•"} ${Math.abs(pct).toFixed(2)}%` : q.delta != null ? `${q.delta >= 0 ? "+" : ""}${q.delta.toFixed(2)} p.p.` : esc(new Date(q.t).toLocaleDateString("pt-BR",{month:"short",year:"numeric"}));
    return `<div class="mk" title="${esc(m.n)} · atualizado ${esc(M.fmtDT(q.t))}${q.via ? " · via " + q.via : ""}"><span>${esc(m.n)}</span><b>${M.fmtMkt(q)}</b><em class="${cls}">${chg}</em></div>`;
  }).join("") + `<div class="mkt-key">${M.brapiKey() ? `<span>Ibovespa pelo brapi.</span>` : `<span>Ibovespa e ações da B3 com mais precisão: cole a chave grátis do <a href="https://brapi.dev/dashboard" target="_blank" rel="noopener">brapi.dev</a></span><input id="brapi-in" type="password" placeholder="chave brapi" aria-label="Chave brapi">`}<span style="margin-left:auto">Moedas: AwesomeAPI · juros e inflação: Banco Central · demais: Yahoo Finance (atraso de até 15 min)</span></div>`;
  const bi = $("#brapi-in"); if (bi) bi.onchange = () => { M.store.set("brapiKey", bi.value.trim()); loadMarkets(); };
}

/* ---------- Sinais ---------- */
function renderSignals(){
  const ctx = {google:trends.google, wiki:trends.wiki.concat(trends.wikiEn), bsky:trends.bsky, news:L_.news.on ? L_.news.ev : [], mideast:L_.mideast.on ? mideastNews.map(n => ({title:n.title, url:n.href})) : [],
    sea:seaStat.flatMap(c => c.arr.map(a => ({title:a.title, url:a.url}))), scores, db:M._db, seaStat, mkt, incidents:M.allIncidents(),
    incCov:Object.fromEntries(M.allIncidents().map(i => [i.id, M.incidentCached(i) || []])), incNews:M.allIncidents().flatMap(i => (M.incidentCached(i) || []).map(a => ({title:a.title, url:a.url}))),
    wallets:M.wallets.all(), inmet, gyn:M._gyn, ransom:cyberData.ransom};
  let list = [];
  try{ list = M.computeSignals(ctx); }catch(e){ console.warn("sinais", e); }
  M._signals = list;
  const fresh = M.signalLog(list);
  M.tg && M.tg.signals(list);
  const log = M.store.get("sigLog", {});
  const LV = {alto:ALERT.alto, elev:ALERT.elev, mon:ALERT.mon};
  $("#signals").innerHTML = list.length ? list.slice(0, 8).map((s, i) => `<div class="sig" style="--lv:${LV[s.level]}"><span class="bar"></span><div>
      <span class="rule">${esc(s.rule)} · ${s.level === "alto" ? "forte" : s.level === "elev" ? "moderado" : "fraco"}</span>${Date.now() - (log[s.id]?.first || 0) < 30*60e3 ? ` <span class="new">NOVO</span>` : ""}
      <b>${esc(s.title)}</b><span class="why">${esc(s.why)}</span>
      <ul>${s.ev.map(e => `<li><span class="src">${esc(e.src)}</span>${e.url ? `<a href="${esc(e.url)}" ${/^(https?:)/.test(e.url) ? 'target="_blank" rel="noopener"' : ""}>${esc(e.text)}</a>` : esc(e.text)}</li>`).join("")}</ul></div>
      <div class="acts">${s.ll && s.ll[0] != null ? `<button class="btn small" type="button" data-sig-go="${i}">Ver no mapa</button>` : ""}<a class="btn small ghost" href="cruzar.html#dossie:${encodeURIComponent(s.q || "")}">Dossiê</a></div></div>`).join("")
    : `<div class="sig-empty">Nenhum sinal agora. Um sinal aparece quando pelo menos duas fontes independentes apontam para o mesmo tema, lugar ou empresa: buscas em alta, Wikipédia, imprensa, apagões, mercado, clima, ransomware e os incidentes que você acompanha.</div>`;
  if (fresh.some(s => s.level === "alto") && "Notification" in window && Notification.permission === "granted"){
    fresh.filter(s => s.level === "alto").slice(0, 2).forEach(s => { try{ new Notification("Clície · sinal forte", {body:s.title, tag:s.id}); }catch(e){} });
  }
}
$("#signals").addEventListener("click", e => { const b = e.target.closest("[data-sig-go]"); if (!b) return; const s = M._signals[+b.dataset.sigGo]; if (s?.ll) map.flyTo(s.ll, 5, {duration:1}); });

/* ---------- índice dos painéis ---------- */
function goPanel(id){
  const el = document.getElementById(id); if (!el) return;
  if (window.dockGo) window.dockGo(id);
  if (el.classList.contains("collapsed")) setCollapsed(el, false);
  const box = document.querySelector(".panels"), nav = $("#panel-nav");
  if (matchMedia("(max-width:860px)").matches) el.scrollIntoView({behavior:"smooth", block:"start"});
  else box.scrollTo({top: box.scrollTop + el.getBoundingClientRect().top - box.getBoundingClientRect().top - nav.offsetHeight - 1, behavior:"smooth"});
  el.classList.remove("flash"); void el.offsetWidth; el.classList.add("flash");
}
$("#panel-nav").addEventListener("click", e => { const a = e.target.closest("a[data-p]"); if (!a) return; e.preventDefault(); goPanel(a.dataset.p); });
$("#alerts-btn").addEventListener("click", () => goPanel("p-alerts"));

/* ---------- painéis recolhíveis (o estado fica salvo neste navegador) ---------- */
const panelsOff = new Set(M.store.get("panelsOff", []));
function setCollapsed(el, off){
  el.classList.toggle("collapsed", off);
  const b = el.querySelector(":scope > header .pcol"); if (b){ b.setAttribute("aria-expanded", String(!off)); b.setAttribute("aria-label", (off ? "Abrir " : "Recolher ") + (el.querySelector("h2")?.textContent || "painel")); b.title = off ? "Abrir" : "Recolher"; }
  off ? panelsOff.add(el.id) : panelsOff.delete(el.id);
  M.store.set("panelsOff", [...panelsOff]);
  const a = document.querySelector(`#panel-nav a[data-p="${el.id}"]`); if (a) a.classList.toggle("off", off);
  syncAll();
}
function syncAll(){
  const all = [...document.querySelectorAll(".panels > .panel")], btn = $("#pcol-all"); if (!btn) return;
  const allOff = all.every(p => p.classList.contains("collapsed"));
  btn.textContent = allOff ? "Abrir todos" : "Recolher todos"; btn.dataset.state = allOff ? "off" : "on";
}
(function initCollapse(){
  const panels = [...document.querySelectorAll(".panels > .panel")];
  panels.forEach(el => {
    const h = el.querySelector(":scope > header"); if (!h) return;
    h.insertAdjacentHTML("afterbegin", `<button type="button" class="pcol" aria-expanded="true"><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg></button>`);
    h.classList.add("clickable");
    if (panelsOff.has(el.id)) el.classList.add("collapsed");
    const b = h.querySelector(".pcol"); const off = el.classList.contains("collapsed");
    b.setAttribute("aria-expanded", String(!off)); b.setAttribute("aria-label", (off ? "Abrir " : "Recolher ") + (el.querySelector("h2")?.textContent || "painel")); b.title = off ? "Abrir" : "Recolher";
    const a = document.querySelector(`#panel-nav a[data-p="${el.id}"]`); if (a && off) a.classList.add("off");
    h.addEventListener("click", e => { if (e.target.closest("a, input, select, textarea") || (e.target.closest("button") && !e.target.closest(".pcol"))) return; setCollapsed(el, !el.classList.contains("collapsed")); });
  });
  $("#panel-nav").insertAdjacentHTML("afterbegin", `<button type="button" id="pcol-all" class="pcol-all">Recolher todos</button>`);
  $("#pcol-all").addEventListener("click", e => { const off = e.currentTarget.dataset.state !== "off"; panels.forEach(p => { p.classList.toggle("collapsed", off); const b = p.querySelector(":scope > header .pcol"); if (b){ b.setAttribute("aria-expanded", String(!off)); b.setAttribute("aria-label", (off ? "Abrir " : "Recolher ") + (p.querySelector("h2")?.textContent || "painel")); b.title = off ? "Abrir" : "Recolher"; } off ? panelsOff.add(p.id) : panelsOff.delete(p.id); const a = document.querySelector(`#panel-nav a[data-p="${p.id}"]`); if (a) a.classList.toggle("off", off); }); M.store.set("panelsOff", [...panelsOff]); syncAll(); });
  syncAll();
})();

/* ---------- Telegram ---------- */
if (M.tg){
  M.tg._el = $("#tg"); M.tg.panel($("#tg"));
  M.tg.startBot({signals:() => M._signals || [], markets:() => mkt, trends:() => trends.google});
  setInterval(() => { const a = document.activeElement; if (!$("#tg").contains(a)) M.tg.panel($("#tg")); }, 60e3);
}

/* ---------- faixa de indicadores ---------- */
function renderPulse(){
  $("#pulse").innerHTML = Object.entries(L_).filter(([,l]) => l.on).map(([k,l]) =>
    `<button type="button" data-k="${k}" style="--c:${l.color}" title="Esconder ${esc(l.name)}"><i></i>${esc(l.name)} <b>${l.count == null ? "–" : l.count.toLocaleString("pt-BR")}</b></button>`).join("");
}
$("#pulse").addEventListener("click", e => { const b = e.target.closest("button"); if (!b) return; const cb = $("#t-" + b.dataset.k); cb.checked = false; cb.dispatchEvent(new Event("change")); });

/* ---------- rodapé de status ---------- */
let lastUpd = null;
function renderStatusbar(){
  const on = Object.entries(L_).filter(([,l]) => l.on);
  const ok = on.filter(([,l]) => l.st === "ok").length;
  $("#statusbar").innerHTML = `<button type="button" class="sum diag-open" title="Ver o estado de cada fonte">Fontes: ${ok} de ${on.length} respondendo${lastUpd ? ` · atualizado ${lastUpd}` : ""} · detalhes</button>` +
    on.map(([,l]) => `<span class="s ${l.st}" title="${esc(l.msg)}"><i></i>${esc(l.name)}</span>`).join("") +
    `<span class="credits" style="margin-left:auto">Dados: USGS · NASA EONET · GDELT · ransomware.live · abuse.ch · CISA · OpenSky · Windy · OpenStreetMap</span>` +
    `<span class="cr-inline"><span class="cr-c">©&nbsp;2026</span> <b class="cr-name">Thiago Creator</b><a href="sobre.html">Sobre e licenças</a></span>`;
}

/* ---------- diagnóstico: o estado de cada fonte, visto do navegador de quem usa ---------- */
function diag(){
  let d = $("#diag"); if (!d){ d = document.createElement("dialog"); d.id = "diag"; d.className = "diag"; document.body.appendChild(d);
    d.addEventListener("click", e => { if (e.target === d || e.target.closest("[data-close]")) d.close(); const r = e.target.closest("[data-retry]"); if (r){ load(r.dataset.retry); setTimeout(diag, 2500); } }); }
  const word = {ok:"respondendo", err:"com erro", load:"carregando", off:"desligada", "":"esperando"};
  const rows = Object.entries(L_).map(([k, l]) => `<tr class="${l.on ? "" : "off"}"><td><i style="background:${l.color}"></i>${esc(l.name)}</td><td class="st-${l.on ? (l.st || "") : "off"}">${l.on ? word[l.st || ""] || esc(l.st) : "desligada"}</td><td>${l.on && l._n != null ? fmtN(l._n) : "—"}</td><td class="note">${l.on ? esc(l.msg || "") : ""}</td><td>${l.on ? `<button type="button" class="btn small" data-retry="${k}">Tentar de novo</button>` : ""}</td></tr>`).join("");
  d.innerHTML = `<header><b>Fontes de dados</b><button type="button" class="btn small" data-close>Fechar</button></header>
    <p class="note">Estado visto deste navegador. "Com erro" costuma ser a fonte fora do ar, bloqueio do navegador (CORS) ou limite de uso; o site tenta de novo sozinho no próximo ciclo.</p>
    <div style="overflow:auto"><table class="diag-t"><thead><tr><th>Camada</th><th>Estado</th><th>Itens</th><th>Detalhe</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>
    <p class="note">Câmeras por fonte: ${Object.entries(M.openCamsStatus || {}).map(([k, v]) => `${esc(k)} ${esc(String(v))}`).join(" · ") || "ainda carregando"}</p>`;
  if (!d.open) d.showModal();
}
const fmtN = n => Number(n).toLocaleString("pt-BR");
document.addEventListener("click", e => { if (e.target.closest(".diag-open")) diag(); });

/* ---------- busca e link ---------- */
function toast(msg){ const t = $("#toast"); t.textContent = msg; t.hidden = false; clearTimeout(toast._t); toast._t = setTimeout(() => t.hidden = true, 2600); }
$("#search").addEventListener("submit", async e => {
  e.preventDefault();
  const q = $("#q").value.trim(); if (!q) { feedFilter = ""; renderFeed(); return; }
  const db = await M.countries(); const ql = q.toLowerCase();
  const place = window.geoTitle && geoTitle(q);
  const hit = Object.entries(db.c).find(([a2, c]) => c.n.toLowerCase() === ql || c.en.toLowerCase() === ql) || Object.entries(db.c).find(([a2, c]) => c.n.toLowerCase().startsWith(ql));
  if (/goi[aâ]nia/i.test(q)){ $("#region").value = "goiania"; $("#region").dispatchEvent(new Event("change")); return; }
  if (place){ map.flyTo(place.ll, place.cc ? 7 : 6, {duration:1}); toast(place.name); }
  else if (hit){ map.flyTo([hit[1].lat, hit[1].lon], 5, {duration:1}); setTimeout(() => openDossier(hit[0], L.latLng(hit[1].lat, hit[1].lon)), 1100); }
  else {
    /* lugar que não está na lista interna: pergunta ao localizador mundial antes de tratar como tema */
    toast(`Procurando "${q}"…`);
    const g = await M.geocode(q).catch(() => null);
    if (g){ if (GL.mode === "globe" && g.bounds) map.flyTo(g.ll, g.kind === "country" ? 4 : g.kind === "state" ? 6 : 11, {duration:1}); else if (g.bounds) map.flyToBounds(g.bounds, {duration:1, maxZoom:14}); else map.flyTo(g.ll, 12, {duration:1}); toast(g.label); return; }
    feedFilter = ql; renderFeed(); document.getElementById("p-feed").scrollIntoView({behavior:"smooth", block:"nearest"}); toast(`Nenhum lugar com esse nome. Filtrando eventos por "${q}"`);
  }
});
$("#q").addEventListener("input", e => { if (!e.target.value){ feedFilter = ""; renderFeed(); } });
document.addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k"){ e.preventDefault(); $("#q").focus(); } });
$("#copylink").addEventListener("click", async () => {
  const c = map.getCenter();
  const h = `@${c.lat.toFixed(3)},${c.lng.toFixed(3)},${map.getZoom()};r=${opts.range};l=${Object.keys(L_).filter(k => L_[k].on).join(",")}`;
  const url = location.origin + location.pathname + "#" + h;
  try{ await navigator.clipboard.writeText(url); toast("Link copiado com a vista atual"); }catch(err){ history.replaceState(null, "", "#" + h); toast("Copie o endereço da barra do navegador"); }
});

/* ---------- relógio do mapa ---------- */
const tickUtc = () => { $("#utcnow").textContent = new Date().toUTCString().replace("GMT", "UTC").slice(0, 25) + " UTC"; };
tickUtc(); setInterval(tickUtc, 30000);

/* ---------- mapa base: satélite / escuro / vetor ---------- */
const BASE = {cur:M.store.get("baseMap", "sat"), flat:null, labels:null};
const BASE_ORDER = ["sat", "dark", "vec"];
if (!MGlobe.BASES[BASE.cur]) BASE.cur = "sat";
map.createPane("tiles"); map.getPane("tiles").style.zIndex = 100;
function applyBase(){
  const b = BASE.cur, B = MGlobe.BASES[b];
  if (BASE.flat){ map.removeLayer(BASE.flat); BASE.flat = null; } if (BASE.labels){ map.removeLayer(BASE.labels); BASE.labels = null; }
  if (b === "sat"){ BASE.flat = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", {pane:"tiles", maxZoom:18, maxNativeZoom:17, attribution:B.attr}).addTo(map);
    BASE.labels = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}", {pane:"tiles", maxZoom:18, maxNativeZoom:13, opacity:.9}).addTo(map); }
  else if (b === "dark"){ BASE.flat = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}.png", {pane:"tiles", subdomains:"abcd", maxZoom:18, attribution:B.attr}).addTo(map);
    BASE.labels = L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}.png", {pane:"tiles", subdomains:"abcd", maxZoom:18}).addTo(map); }
  if (landLayer) landLayer.setStyle(b === "vec" ? vecStyle() : {color:"rgba(255,255,255,.4)", weight:.7, fillOpacity:0});
  const dimmer = document.querySelector(".mapbox"); if (dimmer) dimmer.classList.toggle("base-img", b !== "vec");
  const btn = $("#base-btn"); if (btn) btn.textContent = "Base: " + B.name;
  const at = $("#baseattr"); if (at) at.textContent = B.attr;
  M.store.set("baseMap", b);
}
$("#base-btn").addEventListener("click", () => { BASE.cur = BASE_ORDER[(BASE_ORDER.indexOf(BASE.cur) + 1) % BASE_ORDER.length]; applyBase(); if (GL.s) GL.s.setBase(BASE.cur); });
applyBase(); window.addEventListener("themechange", applyBase);

/* ---------- globo 3D, linha do tempo e abas do painel ---------- */
const GL = {s:null, tl:null, mode:M.store.get("mapMode2", "globe"), win:0, cur:0, t0:0, t1:0, items:[], hidden:new Map(), vis:0};
const HRS = 36e5; window.__gl = GL;
const hex2rgba = (h, a) => { const n = parseInt(h.replace("#", ""), 16); return `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`; };
function glItems(){
  return Object.values(L_).filter(l => l.on).flatMap(l => (l.items || []).filter(it => it.ll && Number.isFinite(it.t)).map(it => ({t:it.t, lat:it.ll[0], lon:it.ll[1], color:l.color,
    r: it.layer === "quake" ? Math.max(3, Math.min(10, (it.mag || 3) * 1.4)) : it.layer === "disaster" ? 4.5 : it.layer === "cam" ? 4.2 : 3.6, shape:it.layer === "cam" ? "cam" : null, static:!!it.static, cam:it.cam, tag:l.name, title:it.title, meta:it.meta, href:it.href, layer:it.layer, src:it})));
}
function glEnsure(){
  if (GL.s) return GL.s;
  GL.s = MGlobe.create($("#globe"), {rot:[52, 14], spin:false, base:BASE.cur, cname:id => CDB && CDB.c[numToA2[id]] ? CDB.c[numToA2[id]].n : null, onPick:e => { if (e.cam){ openGyn(true); selectCam(e.cam, false); return; } if (e.href) window.open(e.href, "_blank", "noopener"); else toast(e.title); }});
  GL.s.kz = 2.2; GL.s.pan = [innerWidth > 860 && !document.querySelector(".dash.dr-off") ? 212 : 0, 0];
  GL.s.fill = id => { const lv = scores[numToA2[id]]?.level; return lv ? hex2rgba(ALERT[lv], lv === "alto" ? .34 : lv === "elev" ? .24 : .12) : null; };
  return GL.s;
}
function setMapMode(m){
  GL.mode = m; M.store.set("mapMode2", m);
  document.querySelectorAll("#mapmode button").forEach(b => b.setAttribute("aria-pressed", b.dataset.m === m));
  const g = m === "globe", box = document.querySelector(".mapbox");
  box.classList.toggle("globe-on", g); $("#globe").hidden = !g;
  if (g){ const s = glEnsure(); s.on = true; syncTime(); } else { map.invalidateSize(); }
}
$("#mapmode").addEventListener("click", e => { const b = e.target.closest("button[data-m]"); if (b) setMapMode(b.dataset.m); });
/* quando o globo está ligado, os atalhos que voam o mapa (região, busca, eventos) giram o globo */
const _flyTo = map.flyTo.bind(map), _flyToBounds = map.flyToBounds.bind(map);
const zk = z => Math.max(1, Math.min(6, 1 + ((z || 3) - 2.4) * .45));
map.flyTo = (ll, z, o) => { if (GL.mode === "globe" && GL.s){ const p = L.latLng(ll); GL.s.flyTo(p.lat, p.lng, zk(z)); } return _flyTo(ll, z, o); };
map.flyToBounds = (b, o) => { if (GL.mode === "globe" && GL.s){ const bb = L.latLngBounds(b), c = bb.getCenter(), span = Math.max(bb.getNorth() - bb.getSouth(), bb.getEast() - bb.getWest()); GL.s.flyTo(c.lat, c.lng, span < 1 ? 5.5 : span < 8 ? 4 : 2); } return _flyToBounds(b, o); };

function inWin(t){ const lo = GL.win ? GL.cur - GL.win * HRS : -Infinity; return t <= GL.cur && t > lo; }
function syncTime(){
  const now = Date.now(), wasEnd = !GL.cur || GL.cur >= GL.t1 - 6e4;
  GL.t1 = now; GL.t0 = now - (isLive() ? 3 : rangeH()) * HRS;
  if (wasEnd || GL.cur < GL.t0) GL.cur = GL.t1;
  GL.items = glItems();
  GL.vis = GL.items.filter(i => inWin(i.t)).length;
  if (!GL.tl) GL.tl = MGlobe.timeline($("#tl-root"), {onChange:c => { GL.cur = c; syncTime(); }});
  GL.tl.set({t0:GL.t0, t1:GL.t1, cur:GL.cur, win:GL.win * HRS, times:GL.items.map(i => i.t).filter(t => t >= GL.t0), count:() => GL.vis});
  if (GL.s){ Object.assign(GL.s, {items:GL.items, cur:GL.cur, win:GL.win * HRS, t0:GL.t0, t1:GL.t1}); }
  applyTimeToLeaflet();
  radarFollow();
}
/* no mapa plano, esconde os marcadores fora da janela de tempo (e devolve quando volta a "agora") */
function applyTimeToLeaflet(){
  const filtering = !(GL.cur >= GL.t1 - 6e4 && !GL.win), by = new Map();
  for (const l of Object.values(L_)){
    if (!l.on) continue;
    for (const it of l.items || []){
      if (!it.marker || !Number.isFinite(it.t)) continue;
      const r = by.get(it.marker) || {g:l.group, vis:false}; r.vis = r.vis || inWin(it.t); by.set(it.marker, r);
    }
  }
  for (const [m, r] of by){
    if (filtering && !r.vis){ if (r.g.hasLayer(m)){ r.g.removeLayer(m); GL.hidden.set(m, r.g); } }
    else if (GL.hidden.has(m)){ r.g.addLayer(m); GL.hidden.delete(m); }
  }
  if (!filtering) for (const [m, g] of GL.hidden){ g.addLayer(m); GL.hidden.delete(m); }
}
$("#tl-win").addEventListener("change", e => { GL.win = +e.target.value; syncTime(); });
$("#tl-now").addEventListener("click", () => { GL.cur = Date.now(); GL.tl && GL.tl.stop(); syncTime(); });
setMapMode(GL.mode);

(function initDock(){
  const GROUPS = [["resumo", "Resumo", ["p-synth", "p-sig", "p-inc", "p-brief"]], ["mercado", "Mercado e clima", ["p-mkt", "p-trend", "p-weather"]], ["eventos", "Eventos", ["p-feed", "p-timeline", "p-theaters", "p-mideast", "p-sea", "p-cyber"]], ["midia", "Mídia", ["p-tv", "p-cams"]], ["alertas", "Alertas", ["p-alerts", "p-tg"]]];
  const nav = $("#panel-nav"); let cur = M.store.get("dock", "resumo"); if (!GROUPS.some(g => g[0] === cur) || (document.documentElement.classList.contains("ro") && cur === "alertas")) cur = "resumo";
  nav.insertAdjacentHTML("afterbegin", `<div class="dock-tabs" id="dock-tabs" role="tablist">${GROUPS.map(g => `<button type="button" role="tab" data-g="${g[0]}" aria-selected="false">${g[1]}</button>`).join("")}</div>`);
  function set(g){
    cur = g; M.store.set("dock", g); const ids = GROUPS.find(x => x[0] === g)[2];
    document.querySelectorAll(".panels > .panel").forEach(el => { el.hidden = !ids.includes(el.id); });
    nav.querySelectorAll("a[data-p]").forEach(a => { a.hidden = !ids.includes(a.dataset.p); });
    nav.querySelectorAll(".dock-tabs button").forEach(b => b.setAttribute("aria-selected", b.dataset.g === g));
    document.querySelector(".panels").scrollTop = 0;
  }
  nav.insertAdjacentHTML("afterbegin", '<button type="button" class="sheet-grab" id="sheet-grab" aria-label="Abrir ou fechar painéis"><i></i></button>');
  const dash = document.querySelector(".dash"), mob = () => innerWidth <= 860;
  $("#sheet-grab").onclick = () => { dash.classList.toggle("sheet-open"); if (dash.classList.contains("sheet-open")) document.querySelector(".panels").scrollTop = 0; };
  nav.addEventListener("click", e => { const b = e.target.closest(".dock-tabs button"); if (b){ set(b.dataset.g); if (mob()) dash.classList.add("sheet-open"); } });
  window.dockGo = id => { const g = GROUPS.find(x => x[2].includes(id)); if (g && g[0] !== cur) set(g[0]); };
  set(cur);
})();

/* ---------- filtros ao lado do globo ---------- */
const RAIL = [["conflito", "Conflito", ["mideast", "incident"]], ["noticias", "Notícias", ["news"]], ["cameras", "Câmeras", ["cam"]], ["incendio", "Incêndio", ["fire", "disaster"]], ["sismo", "Terremotos", ["quake"]], ["ciber", "Ciber", ["cyber", "c2"]], ["mar", "Mar", ["sea"]], ["voos", "Voos", ["flight"]], ["net", "Internet", ["outage"]]];
RAIL.splice(4, 0, ["clima", "Clima", []]); /* Clima = radar de chuva (antes era o botão Chuva) */
const rail = document.getElementById("frail");
if (rail){
  rail.innerHTML = RAIL.map(([id, n, ks]) => `<button type="button" data-r="${id}" style="--c:${ks.length ? L_[ks[0]].color : "#3B9EDB"}" aria-pressed="false"><i></i><span>${n}</span><b id="rc-${id}"></b></button>`).join("");
  rail.addEventListener("click", e => { const b = e.target.closest("button[data-r]"); if (!b) return; if (b.dataset.r === "clima"){ setRain(!radar.on); return; }
    if (b.dataset.r === "cameras"){ /* um botão só: abre o painel com a camada ligada; com o painel aberto, fecha tudo */
      const cb = $("#t-cam"), want = !gyn.open;
      if (cb && cb.checked !== want){ cb.checked = want; cb.dispatchEvent(new Event("change")); }
      want ? openGyn() : closeGyn(); renderRail(); return; } const ks = RAIL.find(r => r[0] === b.dataset.r)[2], on = !ks.some(k => L_[k].on);
    ks.forEach(k => { const cb = $("#t-" + k); if (cb && cb.checked !== on){ cb.checked = on; cb.dispatchEvent(new Event("change")); } });
    renderRail(); });
}
function renderRail(){ if (!rail) return; RAIL.forEach(([id, , ks]) => { const b = rail.querySelector(`[data-r="${id}"]`); if (id === "clima"){ b.setAttribute("aria-pressed", String(!!radar.on)); $("#rc-clima").textContent = ""; return; } const n = ks.reduce((a, k) => a + (L_[k].on ? (L_[k]._n ?? (L_[k].items || []).length) : 0), 0); b.setAttribute("aria-pressed", ks.some(k => L_[k].on)); $("#rc-" + id).textContent = ks.some(k => L_[k].on) && n ? (n > 999 ? "999+" : n) : ""; }); }

/* ---------- modo Área: notícias e eventos da região que está na tela ---------- */
const AREA = {on:M.store.get("areaOn", true), last:null, tm:null, geo:new Map(), news:new Map(), seq:0};
const hav = (a, b, c, d) => { const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2; return 12742 * Math.asin(Math.sqrt(x)); };
function areaView(){
  if (GL.mode === "globe" && GL.s){ const S = GL.s, km = 6371 * .8 / (.92 * S.kz); return {lat:-S.rot[1], lon:((-S.rot[0] + 540) % 360) - 180, km, z:S.kz}; }
  const c = map.getCenter(), ne = map.getBounds().getNorthEast(); return {lat:c.lat, lon:c.lng, km:c.distanceTo(ne) / 1000 * .7, z:map.getZoom()};
}
const areaLevel = km => km > 1800 ? "país" : km > 300 ? "estado / região" : "município";
async function areaName(v){
  const lv = v.km > 1800 ? 3 : v.km > 300 ? 5 : 10, key = lv + ":" + v.lat.toFixed(1) + "," + v.lon.toFixed(1);
  if (AREA.geo.has(key)) return AREA.geo.get(key);
  let r = {name:`${v.lat.toFixed(1)}°, ${v.lon.toFixed(1)}°`, q:null};
  try{
    const j = await (await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=${lv}&accept-language=pt-BR&lat=${v.lat.toFixed(3)}&lon=${v.lon.toFixed(3)}`, {signal:AbortSignal.timeout(6000)})).json(), a = j.address || {};
    if (a.country){ const city = a.city || a.town || a.village || a.municipality || "", st = a.state || a.region || a.state_district || "";
      if (lv === 3) r = {name:a.country, q:a.country, cc:(a.country_code || "").toUpperCase()};
      else if (lv === 5) r = {name:st || a.country, q:`"${st || a.country}"${st && a.country !== "Brasil" ? " " + a.country : ""}`, cc:(a.country_code || "").toUpperCase(), sub:st ? a.country : ""};
      else r = {name:city || st || a.country, q:`"${city || st}"${st && city ? " " + st : ""}`, cc:(a.country_code || "").toUpperCase(), sub:[st, a.country].filter(Boolean).join(" · ")}; }
  }catch(e){}
  AREA.geo.set(key, r); return r;
}
async function areaNews(q){
  if (!q) return [];
  const h = AREA.news.get(q); if (h && Date.now() - h.t < 10 * 60e3) return h.l;
  let l = [];
  if (M.DEMO) l = [{title:"Exemplo: manchete local aparece aqui", url:"#", domain:"exemplo", t:Date.now() - 36e5}, {title:"Exemplo: outra notícia da região", url:"#", domain:"exemplo", t:Date.now() - 5 * 36e5}];
  else l = (await M.googleNews(q, 2)).sort((a, b) => b.t - a.t).slice(0, 8);
  AREA.news.set(q, {t:Date.now(), l}); return l;
}
const ago = t => { const m = Math.max(1, Math.round((Date.now() - t) / 6e4)); return m < 60 ? m + " min" : m < 1440 ? Math.round(m / 60) + " h" : Math.round(m / 1440) + " d"; };
async function areaUpdate(){
  const box = $("#area"); if (!box) return;
  const v = areaView();
  box.hidden = !AREA.on || v.km >= 2600; if (box.hidden) { AREA.last = null; return; }
  const L0 = AREA.last; if (L0 && Math.abs(Math.log(v.km / L0.km)) < .2 && hav(v.lat, v.lon, L0.lat, L0.lon) < v.km * .25) return;
  AREA.last = v; const my = ++AREA.seq;
  $("#area-lv").textContent = "Área · " + areaLevel(v.km); $("#area-sub").textContent = `raio ≈ ${Math.round(v.km).toLocaleString("pt-BR")} km`;
  const near = GL.items.filter(i => !i.static || i.cam).map(i => ({i, d:hav(v.lat, v.lon, i.lat, i.lon)})).filter(x => x.d <= v.km).sort((a, b) => b.i.t - a.i.t || a.d - b.d);
  const byLayer = {}; near.forEach(x => byLayer[x.i.tag] = (byLayer[x.i.tag] || 0) + 1);
  const ev = near.slice(0, 12).map(x => `<li><i style="background:${esc(x.i.color)}"></i>${x.i.href ? `<a href="${esc(x.i.href)}" target="_blank" rel="noopener">${esc(x.i.title)}</a>` : `<span>${esc(x.i.title)}</span>`}<small>${esc(x.i.tag)} · ${Math.round(x.d)} km</small></li>`).join("");
  const chips = Object.entries(byLayer).map(([k, n]) => `<span>${esc(k)} <b>${n}</b></span>`).join("");
  $("#area-body").innerHTML = `<div class="a-chips">${chips || '<span class="muted">nada no mapa nesta área</span>'}</div><h4>Notícias da região</h4><p class="note" id="a-news">buscando…</p><h4>No mapa</h4><ul class="a-ev">${ev || '<li class="muted">sem eventos no período escolhido</li>'}</ul>`;
  const g = await areaName(v); if (my !== AREA.seq) return;
  $("#area-nm").textContent = g.name; if (g.sub) $("#area-sub").textContent += " · " + g.sub;
  try{
    const l = await areaNews(g.q); if (my !== AREA.seq) return;
    $("#a-news").outerHTML = l.length ? `<ul class="a-news">${l.map(a => `<li><a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.title)}</a><small>${esc(a.domain || "")} · há ${ago(a.t)}</small></li>`).join("")}</ul>` : `<p class="note">Nenhuma notícia recente encontrada para ${esc(g.name)}.</p>`;
  }catch(e){ const n = $("#a-news"); if (n) n.textContent = "As fontes de notícias não responderam agora."; }
}
function areaTick(){ clearTimeout(AREA.tm); AREA.tm = setTimeout(areaUpdate, 450); }
setInterval(() => { if (!AREA.on) return; const v = areaView(), L0 = AREA.last; if (!L0 || Math.abs(Math.log(v.km / L0.km)) >= .2 || hav(v.lat, v.lon, L0.lat, L0.lon) >= v.km * .25 || $("#area").hidden !== (v.km >= 2600)) areaTick(); }, 600);
setInterval(() => { AREA.last = null; }, 10 * 60e3);
$("#area-btn").setAttribute("aria-pressed", AREA.on);
$("#area-btn").addEventListener("click", () => { AREA.on = !AREA.on; M.store.set("areaOn", AREA.on); $("#area-btn").setAttribute("aria-pressed", AREA.on); AREA.last = null; areaUpdate(); });
$("#area > header").addEventListener("click", e => { if (innerWidth <= 860 && !e.target.closest("#area-x")) $("#area").classList.toggle("open"); });
$("#area-x").addEventListener("click", () => { AREA.on = false; M.store.set("areaOn", false); $("#area-btn").setAttribute("aria-pressed", false); $("#area").hidden = true; });

/* ---------- execução ---------- */
function refreshAll(){ renderMarkets(); renderTrends(); renderSignals(); if (isLive()) renderTicker(); renderIncStrip(); renderSynth(); renderPulse(); updateAlerts(); renderBrief(); renderTimeline(); renderTheaters(); renderMideast(); renderCyber(); renderWeather(); renderSea(); renderFeed(); renderStatusbar(); renderRail(); syncTime(); }
const timers = {};
loaders.mil = async () => {
  const d = await M.get("https://api.adsb.lol/v2/mil", {timeout:25000});
  const g = L_.mil.group; g.clearLayers();
  const items = [];
  for (const a of (d.ac || []).slice(0, 3000)){
    if (a.lat == null || a.lon == null || a.alt_baro === "ground") continue;
    const name = (a.flight || "").trim() || a.r || a.hex;
    const alt = typeof a.alt_baro === "number" ? Math.round(a.alt_baro * 0.3048) + " m" : "altitude ?";
    const emerg = a.squawk && ["7500","7600","7700"].includes(a.squawk);
    L.circleMarker([a.lat, a.lon], {renderer:canvas, radius: emerg?6:3, color:"#0008", weight:1, fillColor:L_.mil.color, fillOpacity:.9})
      .bindPopup(pop(name, `${esc(a.t || "tipo ?")} · ${alt}${a.gs != null ? " · " + Math.round(a.gs * 1.852) + " km/h" : ""}${a.squawk ? " · squawk " + esc(a.squawk) : ""}`,
        `<a href="https://globe.adsbexchange.com/?icao=${esc(a.hex)}" target="_blank" rel="noopener">Rastrear no ADS-B Exchange</a>`)).addTo(g);
    if (emerg) items.push({layer:"mil", t:Date.now(), title:`Emergência ${a.squawk} · ${name}`, meta:a.t || "", ll:[a.lat, a.lon]});
  }
  L_.mil._n = g.getLayers().length;
  return items;
};

loaders.mesh = async () => {
  const g = L_.mesh.group; g.clearLayers();
  const d = M.store.get("mesh", null), list = (d && d.nodes || []).filter(n => n.lat != null && n.lon != null);
  if (!list.length) throw new Error("conecte um nó na página Kit");
  const me = list.find(n => n.me);
  list.forEach(n => {
    if (me && n !== me) L.polyline([[me.lat, me.lon], [n.lat, n.lon]], {color:L_.mesh.color, weight:1.5, opacity:.6, dashArray:"4 5", interactive:false}).addTo(g);
    const age = n.last ? Math.round((Date.now()/1000 - n.last) / 60) : null;
    L.circleMarker([n.lat, n.lon], {radius:n.me ? 8 : 6, color:"#0A1A0F", weight:2, fillColor:L_.mesh.color, fillOpacity:n.me ? 1 : .8})
      .bindTooltip(n.short || n.id, {permanent:true, direction:"right", className:"mesh-tip"})
      .bindPopup(pop(n.name || n.id, `${esc(n.id)}${n.hw ? " · " + esc(n.hw) : ""}${n.bat ? " · bateria " + n.bat + "%" : ""}${n.snr != null && !n.me ? " · " + n.snr.toFixed(1) + " dB" : ""}${age != null && !n.me ? " · visto há " + (age < 60 ? age + " min" : Math.round(age/60) + " h") : ""}`, `<a href="kit.html#radio">Abrir no Kit</a>`)).addTo(g);
  });
  L_.mesh._n = list.length; L_.mesh._b = L.latLngBounds(list.map(n => [n.lat, n.lon]));
  return [];
};
window.addEventListener("storage", e => { if (e.key === "mo:mesh" && L_.mesh.on) load("mesh"); });
if (location.hash === "#mesh") setTimeout(async () => { const cb = $("#t-mesh"); if (cb && !cb.checked){ cb.checked = true; cb.dispatchEvent(new Event("change")); } if (GL.mode === "globe") setMapMode("flat"); setTimeout(() => { if (L_.mesh._b) map.fitBounds(L_.mesh._b.pad(.5), {maxZoom:14}); }, 600); }, 500);

let satRecs = null, satTimer = null;
function satDraw(){
  const S = window.satellite, g = L_.sat.group; if (!S || !satRecs) return;
  g.clearLayers(); const now = new Date(), gm = S.gstime(now);
  for (const r of satRecs){
    try{
      const pv = S.propagate(r.rec, now); if (!pv.position) continue;
      const gd = S.eciToGeodetic(pv.position, gm);
      const lat = S.degreesLat(gd.latitude), lon = S.degreesLong(gd.longitude);
      const big = /ISS|TIANGONG|CSS|HST|ZARYA/i.test(r.name);
      L.circleMarker([lat, lon], {renderer:canvas, radius: big?5:2.4, color:"#0008", weight:1, fillColor:L_.sat.color, fillOpacity:.9})
        .bindPopup(pop(r.name, `altitude ${Math.round(gd.height)} km · lat ${lat.toFixed(1)}, lon ${lon.toFixed(1)}`, `<a href="https://celestrak.org/NORAD/elements/" target="_blank" rel="noopener">Dados: CelesTrak</a>`)).addTo(g);
    }catch(e){}
  }
  L_.sat._n = g.getLayers().length;
}
loaders.sat = async () => {
  if (!window.satellite) throw new Error("biblioteca de órbitas não carregou");
  if (!satRecs){
    const r = await fetch("https://celestrak.org/NORAD/elements/gp.php?GROUP=visual&FORMAT=tle", {cache:"no-cache"});
    if (!r.ok) throw new Error("CelesTrak " + r.status);
    const t = (await r.text()).split(/\r?\n/).map(x => x.trimEnd()).filter(Boolean), out = [];
    for (let i = 0; i + 2 < t.length; i += 3){ try{ out.push({name:t[i].trim(), rec:window.satellite.twoline2satrec(t[i+1], t[i+2])}); }catch(e){} }
    if (!out.length) throw new Error("sem dados");
    satRecs = out;
  }
  satDraw(); clearInterval(satTimer); satTimer = setInterval(() => { if (!L_.sat.on){ clearInterval(satTimer); return; } if (document.visibilityState === "visible"){ satDraw(); setCount("sat", L_.sat._n); } }, 5000);
  return [];
};

let ttLayer = null;
loaders.traffic = async () => {
  const g = L_.traffic.group;
  if (!opts.tomtomKey) { g.clearLayers(); ttLayer = null; throw new Error("cole a chave da TomTom nas opções"); }
  g.clearLayers();
  ttLayer = L.tileLayer(`https://api.tomtom.com/traffic/map/4/tile/flow/relative0/{z}/{x}/{y}.png?key=${encodeURIComponent(opts.tomtomKey)}`, {opacity:.85, maxZoom:19, maxNativeZoom:18, attribution:'Trânsito © <a href="https://www.tomtom.com/" target="_blank" rel="noopener">TomTom</a>'});
  let bad = 0; ttLayer.on("tileerror", () => { if (++bad === 3) setStatus("traffic", "err", "chave recusada ou sem acesso a Traffic"); });
  ttLayer.addTo(g); L_.traffic._n = null;
  return [];
};

async function load(k){
  const l = L_[k]; if (!l.on) return;
  clearTimeout(timers[k]);
  setStatus(k, "wait", "atualizando…");
  try{
    l.items = await loaders[k]();
    detectNew(k, l.items);
    if (k === "quake" && M.tg) l.items.forEach(q => M.tg.quake(q));
    setCount(k, k === "traffic" ? null : (l._n ?? l.group.getLayers().length));
    lastUpd = new Date().toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"});
    setStatus(k, "ok", "atualizado " + lastUpd); lastLoadAt = Date.now();
  }catch(e){ setStatus(k, "err", e.message || "erro"); }
  refreshAll();
  const wait = isLive() ? (LIVE_EVERY[k] || l.every) : l.every;
  timers[k] = setTimeout(() => { if (document.visibilityState === "visible") load(k); else timers[k] = setTimeout(() => load(k), 5000); }, wait);
}

/* ---------- ao vivo: eventos novos piscam no mapa e entram na faixa ---------- */
let lastLoadAt = 0;
const seenKeys = {}, liveFeed = [];
const flashGroup = L.layerGroup().addTo(map);
function detectNew(k, items){
  const keyOf = it => k + "|" + (it.href || it.title) + "|" + Math.round((it.t||0)/60000);
  if (!seenKeys[k]){ seenKeys[k] = new Set((items||[]).map(keyOf)); return; }
  const fresh = (items||[]).filter(it => !seenKeys[k].has(keyOf(it)));
  fresh.forEach(it => seenKeys[k].add(keyOf(it)));
  if (!fresh.length) return;
  fresh.slice(0, 12).forEach(it => {
    if (it.ll){ const r = L.marker(it.ll, {icon:L.divIcon({className:"", html:`<div class="newring" style="border-color:${L_[k].color}"></div>`, iconSize:[22,22], iconAnchor:[11,11]}), interactive:false}).addTo(flashGroup); setTimeout(() => flashGroup.removeLayer(r), 150e3); }
    liveFeed.unshift({...it, seenAt:Date.now()});
  });
  liveFeed.splice(40);
  renderTicker();
}
function renderTicker(){
  const el = $("#tk-items"); if (!el) return;
  /* enquanto não chegam eventos novos, a faixa mostra os mais recentes de todas as camadas */
  const pool = liveFeed.length ? liveFeed : Object.values(L_).filter(l => l.on).flatMap(l => l.items || []).sort((a,b) => b.t - a.t).slice(0, 12);
  const html = pool.slice(0, 20).map(it => { const i = liveFeed.indexOf(it); return `<button type="button" ${i >= 0 ? `data-tk="${i}"` : `data-tkf="${esc(it.title)}"`} style="--c:${L_[it.layer]?.color || "#fff"}"><i></i>${i >= 0 ? "<b>NOVO</b> " : ""}${esc(it.title)} <small>${esc(L_[it.layer]?.name || "")} · ${M.ago(it.t || it.seenAt)}</small></button>`; }).join("");
  el.innerHTML = html ? html + html : `<span class="tk-empty">Conectando às fontes…</span>`;
  el.classList.toggle("run", !!html);
  el.style.animationDuration = Math.max(45, pool.length * 10) + "s";
}
$("#tk-items").addEventListener("click", e => { const b = e.target.closest("[data-tk],[data-tkf]"); if (!b) return; const it = b.dataset.tk != null ? liveFeed[+b.dataset.tk] : Object.values(L_).flatMap(l => l.items || []).find(x => x.title === b.dataset.tkf); if (!it?.ll) return; map.flyTo(it.ll, Math.max(map.getZoom(), 5), {duration:.9}); setTimeout(() => it.marker && it.marker.openPopup(), 950); });
let liveClock = null;
function applyLive(boot){
  const on = isLive();
  document.querySelector(".mapbox").classList.toggle("live", on);
  $("#ticker").hidden = !on; $("#livestat").hidden = !on;
  clearInterval(liveClock);
  if (on){
    renderTicker();
    liveClock = setInterval(() => { $("#livestat").textContent = lastLoadAt ? `● atualizado há ${Math.max(0, Math.round((Date.now() - lastLoadAt)/1000))} s` : "● conectando…"; }, 1000);
    if (!boot) Object.keys(LIVE_EVERY).forEach((k, i) => { if (L_[k]?.on && !(k === "mideast" || k === "sea")) setTimeout(() => load(k), 400 + i * 250); });
    if (!boot){ setTimeout(() => load("mideast"), 6500); setTimeout(() => load("sea"), 12500); loadMarkets(); }
  }
}
let flightDeb, camDeb;
map.on("moveend", () => {
  if (L_.flight.on && map.getZoom() >= 5){ clearTimeout(flightDeb); flightDeb = setTimeout(() => load("flight"), 1200); }
  if (L_.cam.on && opts.windyKey && map.getZoom() >= 6){ clearTimeout(camDeb); camDeb = setTimeout(() => load("cam"), 1500); }
});

M.countries().then(db => { M._db = db; });
for (const k in L_){ if (L_[k].on) L_[k].group.addTo(map); else setStatus(k, "off", "desligada"); }
refreshAll();
["incident","cam","weather","quake","disaster","cyber","c2","outage","news","flight","fire"].forEach((k, i) => setTimeout(() => load(k), i * 300));
/* GDELT aceita 1 consulta a cada 5 s: espalha as consultas */
setTimeout(() => load("mideast"), 6500);
setTimeout(() => load("sea"), 12500);
setTimeout(loadKw, 18500);
/* cobertura dos incidentes acompanhados (uma consulta a cada 6 s, guardada por 10 min) */
M.allIncidents().forEach((inc, i) => setTimeout(() => M.incidentCoverage(inc).then(() => { renderIncStrip(); renderSynth(); }).catch(() => {}), 24500 + i * 6000));
setTimeout(renderSynth, 3000);
renderKw();
setTimeout(loadMarkets, 900);
setTimeout(loadTrends, 1500);
if (M.store.get("rain", false)) setRain(true);
applyLive(true);
})();

/* gaveta de painéis (esquerda) */
(function(){ const d = document.querySelector(".dash"), b = document.getElementById("dr-toggle"); if (!d || !b) return;
  const set = off => { d.classList.toggle("dr-off", off); M.store.set("drOff", off); if (window.__gl && __gl.s && innerWidth > 860 && __gl.mode === "globe") __gl.s.pan = [off ? 0 : 212, 0]; setTimeout(() => { try{ window.__map.invalidateSize(); window.dispatchEvent(new Event("resize")); }catch(e){} }, 280); };
  if (M.store.get("drOff", false)) d.classList.add("dr-off");
  b.onclick = () => set(!d.classList.contains("dr-off")); })();
/* mapa em tela cheia: recalcula o tamanho quando o contêiner muda */
(function(){ const el = document.getElementById("map"); if (!el) return; const fix = () => { try{ window.__map.invalidateSize(); }catch(e){} };
  if (window.ResizeObserver) new ResizeObserver(fix).observe(el); window.addEventListener("load", () => { fix(); setTimeout(fix, 600); }); })();

/* vista inicial: mundo centrado na área livre (fora da gaveta) */
(function(){ const m = window.__map; if (!m || /view=/.test(location.hash) || window.innerWidth <= 860) return;
  const W = innerWidth - 424, z = Math.max(2, Math.log2(W / 256) - .05);
  setTimeout(() => { m.invalidateSize(); m.setView([-14, -52], Math.max(3.4, z + .8), {animate:false}); m.panBy([-212, 0], {animate:false}); }, 60); })();

/* abre focado no Brasil */
(function(){ const r = document.getElementById("region"); if (r && !/view=/.test(location.hash)) r.value = "brasil"; })();
