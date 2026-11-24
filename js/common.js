/* Utilidades compartilhadas: busca com proxy de reserva, cache, relógio, escape */
(function(){
"use strict";
const M = window.M = {};
M.esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
M.$ = s => document.querySelector(s);
/* Links vêm de feeds, matérias e casos importados: só deixa passar http(s), mailto, tel e caminhos do próprio site. */
M.safeUrl = u => { const s = String(u ?? "").trim(); return /^(https?:|mailto:|tel:|#|\.?\/|[\w-]+\.html)/i.test(s) && !/^\s*(javascript|data|vbscript):/i.test(s) ? s : "#"; };
/* Imagens que falham somem sozinhas (substitui onerror="..." dentro do HTML, que a política de segurança bloqueia) */
document.addEventListener("error", e => { const t = e.target, k = t && t.dataset && t.dataset.err; if (!k) return;
  if (k === "self") t.remove(); else if (k === "parent") t.parentNode && t.parentNode.remove(); else { const c = t.closest(k); if (c) c.remove(); } }, true);
/* Rede de segurança: mesmo que um link perigoso escape para a página, o clique é bloqueado. */
document.addEventListener("click", e => {
  const a = e.target.closest && e.target.closest("a[href]"); if (!a) return;
  const h = (a.getAttribute("href") || "").replace(/[\u0000-\u0020]/g, "");
  if (/^(javascript|vbscript|data):/i.test(h) && !/^data:(image|application\/(pdf|octet-stream|zip|json)|text\/(plain|csv))/i.test(h)){ e.preventDefault(); e.stopImmediatePropagation(); }
}, true);

/* Tabela de proxies definidos em _redirects */
const PX = {
  "https://earthquake.usgs.gov/":"/px/usgs/",
  "https://kanari.io/":"/px/kanari/",
  "https://archive.org/":"/px/archive/",
  "https://eonet.gsfc.nasa.gov/":"/px/eonet/",
  "https://api.gdeltproject.org/":"/px/gdelt/",
  "https://opensky-network.org/":"/px/opensky/",
  "https://firms.modaps.eosdis.nasa.gov/":"/px/firms/",
  "https://api.ransomware.live/":"/px/ransom/",
  "https://feodotracker.abuse.ch/":"/px/feodo/",
  "https://www.cisa.gov/":"/px/cisa/",
  "https://rdap.org/":"/px/rdap/",
  "https://rdap.registro.br/":"/px/rdapbr/",
  "https://crt.sh/":"/px/crtsh/",
  "https://internetdb.shodan.io/":"/px/idb/",
  "https://ipwho.is/":"/px/ipwho/",
  "https://web.archive.org/":"/px/wayback/",
  "https://api.windy.com/":"/px/windy/",
  "https://apiprevmet3.inmet.gov.br/":"/px/inmet/",
  "https://api.ioda.inetintel.cc.gatech.edu/":"/px/ioda/",
  "https://blockstream.info/":"/px/blockstream/",
  "https://eth.blockscout.com/":"/px/bs-eth/",
  "https://polygon.blockscout.com/":"/px/bs-polygon/",
  "https://arbitrum.blockscout.com/":"/px/bs-arb/",
  "https://bsc-dataseed.bnbchain.org/":"/px/bsc/",
  "https://bsc-dataseed.bnbchain.org":"/px/bsc/",
  "https://api.trongrid.io/":"/px/trongrid/",
  "https://api.mainnet-beta.solana.com":"/px/solana/",
  "https://horizon.stellar.org/":"/px/horizon/",
  "https://api.coingecko.com/":"/px/coingecko/",
  "https://api.rainviewer.com/":"/px/rainviewer/",
  "https://api.open-meteo.com/":"/px/openmeteo/",
  "https://trends.google.com/":"/px/gtrends/",
  "https://pt.wikipedia.org/":"/px/wikipt/",
  "https://en.wikipedia.org/":"/px/wikien/",
  "https://wikimedia.org/":"/px/wikimedia/",
  "https://public.api.bsky.app/":"/px/bsky/",
  "https://economia.awesomeapi.com.br/":"/px/awesome/",
  "https://query1.finance.yahoo.com/":"/px/yahoo/",
  "https://brapi.dev/":"/px/brapi/",
  "https://api.bcb.gov.br/":"/px/bcb/",
  "https://brasilapi.com.br/":"/px/brasilapi/",
  "https://queridodiario.ok.org.br/":"/px/qd/",
  "https://www.ransomware.live/":"/px/rlive/",
  "https://api.telegram.org/":"/px/telegram/",
  "https://news.google.com/":"/px/gnews/",
  "https://r.jina.ai/":"/px/jina/",
  "https://www.bing.com/":"/px/bing/",
  "https://t.me/":"/px/tme/",
  "https://dadosabertos.camara.leg.br/":"/px/camara/",
  "https://api.tfl.gov.uk/":"/px/tfl/",
  "https://data.austintexas.gov/":"/px/austin/",
  "https://cwwp2.dot.ca.gov/":"/px/caltrans/",
  "https://tie.digitraffic.fi/":"/px/digitraffic/",
  "https://static.data.gov.hk/":"/px/hkdata/",
  "https://services.nvd.nist.gov/":"/px/nvd/",
  "https://api.first.org/":"/px/epss/",
  "https://api.pwnedpasswords.com/":"/px/hibp/",
  "https://photon.komoot.io/":"/px/photon/",
  "https://www.gdacs.org/":"/px/gdacs/"
};
function proxied(url){
  for (const k in PX) if (url.startsWith(k)) return PX[k] + url.slice(k.length);
  return null;
}
const isHttp = location.protocol.startsWith("http");
M.proxyFor = proxied;

async function fetchT(url, ms, extra){
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try { return await fetch(url, {signal: ctl.signal, headers: Object.assign({"Accept":"application/json, text/csv, */*"}, extra || {})}); }
  finally { clearTimeout(t); }
}

/* Tenta direto; se o navegador bloquear (CORS/rede) ou der erro, tenta pelo proxy do site.
   opts.prefer = "proxy" inverte a ordem para fontes que sabidamente bloqueiam. */
M.get = async function(url, opts = {}){
  const type = opts.type || "json";
  const ms = opts.timeout || 20000;
  const px = isHttp ? proxied(url) : null;
  const order = opts.prefer === "proxy" && px ? [px, url] : (px ? [url, px] : [url]);
  let lastErr;
  for (const u of order){
    try{
      const r = await fetchT(u, ms, opts.headers);
      if (r.status === 429) { lastErr = new Error("limite de consultas da fonte atingido"); lastErr.code = 429; continue; }
      if (!r.ok) { lastErr = new Error(r.status === 404 ? "sem resultado nesta fonte" : "a fonte respondeu " + r.status); lastErr.code = r.status; continue; }
      if (type === "text") return await r.text();
      const txt = await r.text();
      try { return JSON.parse(txt); } catch(e){ lastErr = new Error("resposta inesperada da fonte"); continue; }
    }catch(e){ lastErr = e.name === "AbortError" ? new Error("a fonte demorou demais") : new Error("sem conexão com a fonte"); }
  }
  throw lastErr || new Error("falhou");
};

/* Localiza qualquer lugar do mundo (Photon/OpenStreetMap, sem chave). Só aceita o resultado se o nome bater com o que foi digitado,
   para "petróleo" não virar um bairro chamado Petróleo. Devolve {name, label, ll:[lat,lon], bounds:[[s,w],[n,e]]|null, kind}. */
M.geocode = async function(q){
  const fold = x => String(x || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const fq = fold(q); if (fq.length < 2) return null;
  const j = await M.get(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`, {timeout:12000});
  const rank = {country:0, state:1, city:2, county:3, district:4, town:4, village:5, locality:5, street:6};
  const fs = (j.features || []).filter(f => { const n = fold(f.properties?.name); return n && (n === fq || n.startsWith(fq) || fq.startsWith(n)); })
    .sort((a, b) => (fold(b.properties.name) === fq) - (fold(a.properties.name) === fq) || (rank[a.properties.type] ?? 9) - (rank[b.properties.type] ?? 9));
  const f = fs[0]; if (!f) return null;
  const P = f.properties, c = f.geometry.coordinates, e = P.extent;
  return {name:P.name, kind:P.type, label:[P.name, P.state && P.state !== P.name ? P.state : "", P.country && P.country !== P.name ? P.country : ""].filter(Boolean).join(", "),
    ll:[c[1], c[0]], bounds:Array.isArray(e) && e.length === 4 ? [[e[3], e[0]], [e[1], e[2]]] : null};
};

/* Carrega uma biblioteca só quando ela é usada (pdf-lib e JSZip pesam ~600 KB) */
const _scr = {};
M.loadScript = src => _scr[src] || (_scr[src] = new Promise((ok, no) => { const s = document.createElement("script"); s.src = src; s.onload = ok; s.onerror = () => { delete _scr[src]; no(new Error("não carregou " + src)); }; document.head.appendChild(s); }));

/* Cache local com validade, para não martelar as fontes */
/* Quando o armazenamento enche, apaga primeiro o cache (que se refaz sozinho), dos maiores para os menores,
   para nunca perder casos, incidentes e configurações. */
function purgeCache(need){
  const l = [];
  for (let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if (!k || !k.startsWith("mo:")) continue;
    const v = localStorage.getItem(k) || ""; if (!v.startsWith('{"t":')) continue;
    try{ const o = JSON.parse(v); if (o && Object.keys(o).length === 2 && "t" in o && "d" in o) l.push([k, v.length]); }catch(e){} }
  l.sort((a, b) => b[1] - a[1]); let freed = 0;
  for (const [k, n] of l){ localStorage.removeItem(k); freed += n; if (freed > need) break; }
  return freed;
}
function put(k, s){
  try{ localStorage.setItem(k, s); return true; }
  catch(e){ if (purgeCache(s.length * 2 + 200000)){ try{ localStorage.setItem(k, s); return true; }catch(e2){} } return false; }
}
M.cache = {
  get(k, maxAgeMs){ try{ const v = JSON.parse(localStorage.getItem("mo:"+k)); if (v && Date.now()-v.t < maxAgeMs) return v.d; }catch(e){} return null; },
  set(k, d){ const s = JSON.stringify({t:Date.now(), d}); if (s.length > 1500000) return; try{ localStorage.setItem("mo:"+k, s); }catch(e){} }
};
M.store = {
  get(k, def){ try{ const v = localStorage.getItem("mo:"+k); return v == null ? def : JSON.parse(v); }catch(e){ return def; } },
  set(k, v){ const ok = put("mo:"+k, JSON.stringify(v)); if (!ok && !M.store._warned){ M.store._warned = true; try{ alert("O armazenamento do navegador está cheio e esta alteração não foi salva. Exporte seus casos (página Casos) e apague fotos grandes dos quadros."); }catch(e){} } return ok; }
};

M.ago = function(ts){
  const s = Math.max(0, (Date.now() - ts) / 1000);
  if (s < 60) return "agora";
  if (s < 3600) return Math.floor(s/60) + " min";
  if (s < 86400) return Math.floor(s/3600) + " h";
  return Math.floor(s/86400) + " d";
};
M.fmtDT = ts => new Date(ts).toLocaleString("pt-BR", {day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});

/* Relógio duplo: UTC e Brasília */
function tick(){
  const el = document.getElementById("clock"); if (!el) return;
  const d = new Date();
  const utc = d.toISOString().slice(11,16);
  const br = d.toLocaleTimeString("pt-BR",{timeZone:"America/Sao_Paulo",hour:"2-digit",minute:"2-digit"});
  el.innerHTML = `UTC <b>${utc}</b> · BRT <b>${br}</b>`;
}
document.addEventListener("DOMContentLoaded", () => { tick(); setInterval(tick, 15000); });

/* Casos guardados no navegador */
M.cases = {
  all(){ return M.store.get("cases", []); },
  save(list){ return M.store.set("cases", list); },
  addEvidence(id, item){
    const list = M.cases.all(); const c = list.find(x => x.id === id); if (!c) return null;
    c.evidence = c.evidence || []; c.evidence.push({...item, at: Date.now()}); c.updated = Date.now();
    return M.cases.save(list) ? c.evidence.length : null;
  },
  code(){ const d=new Date(),p=n=>String(n).padStart(2,"0"); return `C-${String(d.getFullYear()).slice(2)}${p(d.getMonth()+1)}${p(d.getDate())}-${Math.random().toString(36).slice(2,5).toUpperCase()}`; },
  options(){ const l = M.cases.all(); return l.length ? l.map(c => `<option value="${M.esc(c.id)}">${M.esc(c.code)} · ${M.esc(c.title||"Sem título")}</option>`).join("") : `<option value="">Nenhum caso ainda</option>`; }
};
/* Bloco "registrar no caso" reutilizável */
M.attachUI = function(container, getItem){
  const id = "at" + Math.random().toString(36).slice(2,7);
  container.insertAdjacentHTML("beforeend", `<div class="row" style="margin-top:12px"><div class="field grow"><label class="label" for="${id}">Registrar como prova no caso</label><select id="${id}">${M.cases.options()}</select></div><button class="btn" type="button" id="${id}b">Registrar</button><a class="btn ghost" href="casos.html">Novo caso</a></div><p class="note" id="${id}m"></p>`);
  document.getElementById(id+"b").onclick = () => {
    const sel = document.getElementById(id).value, msg = document.getElementById(id+"m");
    if (!sel){ msg.textContent = "Crie um caso na página Casos primeiro."; return; }
    const n = M.cases.addEvidence(sel, getItem());
    msg.textContent = n ? `Registrado como PROVA ${String(n).padStart(2,"0")}.` : "Não salvou. O navegador pode estar bloqueando o armazenamento.";
  };
};

/* Camada de ruas do OpenStreetMap, sem chave. Fica escura via CSS (.osm-dark). */
M.osmLayer = function(){
  return L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom:19, className:"osm-dark",
    attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
  });
};

/* Países: centroides e nomes */
let countriesP = null;
M.countries = function(){
  if (!countriesP) countriesP = fetch("data/countries.json").then(r => r.json()).catch(() => ({c:{},alias:{}}));
  return countriesP;
};
M.countryFromName = function(db, name){
  if (!name) return null;
  const k = String(name).trim();
  if (k.length === 2 && db.c[k.toUpperCase()]) return k.toUpperCase();
  return db.alias[k.toLowerCase()] || null;
};
})();
