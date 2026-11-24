/* Clície: abre rápido e continua mostrando a última versão sem internet. Dados ao vivo nunca ficam em cache aqui. */
const V = "clicie-v54";
const CORE = ["./", "index.html", "sintese.html", "incidentes.html", "casos.html", "base.html", "ferramentas.html", "cameras.html", "kit.html", "vendor/jszip.min.js", "vendor/satellite.min.js", "vendor/pdf-lib.min.js", "vendor/leaflet.js", "vendor/leaflet.css", "vendor/d3.min.js", "vendor/topojson-client.min.js", "vendor/qrcode.js", "vendor/exifr.js", "js/metaclean.js", "js/mesh.js", "vendor/meshtastic.min.js", "js/seguranca.js", "js/map.js", "js/cameras.js", "js/globe.js", "js/gazetteer.js", "js/incidents.js", "js/feeds.js", "js/synth.js", "js/brief.js", "js/demo.js", "js/signals.js", "js/telegram.js", "js/ferr-extra.js", "data/world.json", "data/countries.json", "css/skin.css", "js/common.js", "js/shell.js",
  "css/app.css", "css/monitor.css", "css/globe.css", "manifest.webmanifest", "icons/icon-192.png", "sobre.html", "js/sol.js", "css/fonts.css", "js/theme-boot.js", "js/page-amostra-quadro.js", "js/page-base.js", "js/page-cameras.js", "js/page-casos.js", "js/page-cruzar.js", "js/page-ferramentas.js", "js/page-sobre.js", "js/page-incidentes.js", "js/page-kit-2.js", "js/page-kit.js", "js/page-sintese.js", "fonts/barlow-condensed-latin-600-normal.woff2", "fonts/barlow-condensed-latin-700-normal.woff2", "fonts/barlow-latin-400-normal.woff2", "fonts/barlow-latin-500-normal.woff2", "fonts/barlow-latin-600-normal.woff2", "fonts/jetbrains-mono-latin-400-normal.woff2", "fonts/jetbrains-mono-latin-500-normal.woff2"];
self.addEventListener("install", e => { e.waitUntil(caches.open(V).then(c => Promise.all(CORE.map(u => c.add(u).catch(() => {})))).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (r, res) => { if (res && res.ok && res.type === "basic"){ const cp = res.clone(); caches.open(V).then(c => c.put(r, cp)); } return res; };
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin || u.pathname.startsWith("/px/") || u.pathname.startsWith("/.netlify/")) return;
  /* páginas e código: sempre a versão nova da rede; o cache só serve sem internet */
  if (r.mode === "navigate" || /\.(js|css|html|webmanifest)$/.test(u.pathname)){
    e.respondWith(fetch(r).then(res => keep(r, res)).catch(() => caches.match(r, {ignoreSearch:true}).then(m => m || (r.mode === "navigate" ? caches.match("index.html") : Response.error()))));
    return;
  }
  /* dados estáticos e imagens do próprio site: cache primeiro, atualizando por trás */
  e.respondWith(caches.match(r).then(m => { const net = fetch(r).then(res => keep(r, res)).catch(() => m || Response.error()); return m || net; }));
});
