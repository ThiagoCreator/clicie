/* Globo 3D / mapa plano em canvas (d3) e linha do tempo estilo Windy, compartilhados pelo Monitor e pelas fichas */
(function(){
"use strict";
const HOUR = 36e5, G = window.MGlobe = {};
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const fmt = t => new Date(t).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"});
G.fmt = fmt;
G.loadWorld = function(){
  if (!G._p) G._p = fetch("data/world.json").then(r => r.json()).then(w => { const fc = topojson.feature(w, w.objects.countries); G.world = {fc, feats:fc.features, mesh:topojson.mesh(w, w.objects.countries, (a, b) => a !== b)}; return G.world; });
  return G._p;
};

/* ---------- mapa base em imagem (satélite / escuro), reprojetado no globo ---------- */
G.BASES = {
  sat:{name:"Satélite", max:12, dim:.3, attr:"Imagens © Esri, Maxar, Earthstar Geographics", url:(z, x, y) => `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`},
  dark:{name:"Escuro", max:12, dim:.05, attr:"© OpenStreetMap · © CARTO", url:(z, x, y) => `https://${"abcd"[(x + y) % 4]}.basemaps.cartocdn.com/dark_nolabels/${z}/${x}/${y}.png`},
  vec:{name:"Vetor", max:0, dim:0, attr:""}
};
G.ver = 0;
const TILES = {m:new Map(), q:0};
function tileGet(base, z, x, y, load){
  const k = base + "/" + z + "/" + x + "/" + y; let t = TILES.m.get(k);
  if (t){ t.u = performance.now(); return t.st === 1 ? t.d : null; }
  if (!load || TILES.q >= 10) return null;
  TILES.q++; t = {st:0, u:performance.now(), d:null}; TILES.m.set(k, t);
  const im = new Image(); im.crossOrigin = "anonymous";
  im.onload = () => { try{ const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d", {willReadFrequently:true}); g.drawImage(im, 0, 0, 256, 256); t.d = g.getImageData(0, 0, 256, 256); t.st = 1; }catch(e){ t.st = 2; } TILES.q--; G.ver++; tilePrune(); };
  im.onerror = () => { t.st = 2; TILES.q--; G.ver++; };
  im.src = G.BASES[base].url(z, x, y); return null;
}
function tilePrune(){ if (TILES.m.size < 220) return; const a = [...TILES.m.entries()].filter(([, t]) => t.st !== 0).sort((p, q) => p[1].u - q[1].u); for (let i = 0; i < a.length - 150; i++) TILES.m.delete(a[i][0]); }
G.loadPlaces = function(){ if (!G._pp) G._pp = fetch("data/places.json").then(r => r.json()).then(a => (G.places = a)).catch(() => (G.places = [])); return G._pp; };

const PAL = {
  dark:{sea:"#0F1118", land:"#1C1F2A", line:"#303546", halo:"rgba(94,220,203,.22)", cn:"rgba(255,255,255,.62)", ct:"rgba(240,238,230,.92)", lh:"rgba(8,10,14,.78)", dot:"rgba(255,255,255,.85)", grat:"rgba(160,190,220,.07)", rim:"rgba(127,184,240,.45)", acc:"#5EDCCB"},
  light:{sea:"#CBD3D7", land:"#F0EEE9", line:"#B4B0A4", halo:"rgba(12,116,104,.20)", cn:"rgba(28,27,23,.72)", ct:"#1C1B17", lh:"rgba(239,237,232,.92)", dot:"#1C1B17", grat:"rgba(60,70,80,.12)", rim:"rgba(12,116,104,.5)", acc:"#0C7468"}
};
const IMGL = PAL.dark;
G.pal = () => PAL[document.documentElement.dataset.theme === "light" ? "light" : "dark"];
const sphere = {type:"Sphere"};
let grat = null;

/* ---------- o mapa ---------- */
G.create = function(cv, o){
  o = o || {};
  if (!grat) grat = d3.geoGraticule10();
  const cx = cv.getContext("2d"), host = cv.parentElement;
  const tip = document.createElement("div"); tip.className = "gtip"; host.appendChild(tip);
  const S = {mode:o.mode || "globe", spin:o.spin !== false, kz:1, rot:o.rot || [-40, -22], pan:[0, 0], items:[], cur:Infinity, win:0, fill:null, onPick:o.onPick || null, selected:null, hover:null, drag:null, fly:null, hit:[], W:0, H:0, dpr:1, world:G.world, pulse:3 * HOUR, on:true, base:o.base || "sat", cname:o.cname || null, lastMove:0, sig:"", rcv:document.createElement("canvas"), rx:0, ry:0, rw:0, rh:0, rstep:2};
  G.loadPlaces();
  function size(){ const r = cv.getBoundingClientRect(); S.dpr = Math.min(2, window.devicePixelRatio || 1); S.W = Math.max(120, r.width); S.H = Math.max(120, r.height); cv.width = S.W * S.dpr; cv.height = S.H * S.dpr; cx.setTransform(S.dpr, 0, 0, S.dpr, 0, 0); }
  function projection(){
    const {W, H} = S;
    if (S.mode === "globe") return d3.geoOrthographic().scale(Math.min(W, H) / 2 * .92 * S.kz).translate([W / 2 + S.pan[0], H / 2 + S.pan[1]]).rotate([S.rot[0], S.rot[1]]).clipAngle(90);
    const p = d3.geoNaturalEarth1().rotate([S.rot[0], 0]).fitSize([W * .98, H * .98], sphere);
    return p.scale(p.scale() * S.kz).translate([W / 2 + S.pan[0], H / 2 + S.pan[1]]);
  }
  S.visible = function(){ const lo = S.win ? S.cur - S.win : -Infinity; return S.items.filter(e => e.static || (e.t <= S.cur && e.t > lo)); };

  function renderRaster(p, step){
    const R = p.scale(), tr = p.translate(), B = G.BASES[S.base];
    const x0 = Math.max(0, Math.floor(tr[0] - R)), y0 = Math.max(0, Math.floor(tr[1] - R)), x1 = Math.min(S.W, Math.ceil(tr[0] + R)), y1 = Math.min(S.H, Math.ceil(tr[1] + R));
    const w = Math.ceil((x1 - x0) / step), h = Math.ceil((y1 - y0) / step); if (w < 2 || h < 2) return false;
    const tz = Math.max(1, Math.min(B.max, Math.ceil(Math.log2(2 * Math.PI * R / 256 / step))));
    /* pede os tiles que faltam: primeiro uma camada grossa (sempre há algo na tela), depois a fina */
    for (const z of [Math.min(tz, 3), Math.max(1, tz - 2), tz]){
      const n = 2 ** z;
      for (let y = y0; y <= y1; y += 56) for (let x = x0; x <= x1; x += 56){
        const dx = x - tr[0], dy = y - tr[1]; if (dx * dx + dy * dy > R * R) continue;
        const ll = p.invert([x, y]); if (!ll || Math.abs(ll[1]) > 85) continue;
        tileGet(S.base, z, Math.floor((ll[0] + 180) / 360 * n) % n, Math.floor((1 - Math.asinh(Math.tan(ll[1] * Math.PI / 180)) / Math.PI) / 2 * n), true);
      }
    }
    S.rcv.width = w; S.rcv.height = h; const rc = S.rcv.getContext("2d"), img = rc.createImageData(w, h), d = img.data, R2 = R * R, loc = new Map();
    const look = (z, tx, ty) => { const k = (z * 65536 + tx) * 65536 + ty; let v = loc.get(k); if (v === undefined){ v = tileGet(S.base, z, tx, ty, false); loc.set(k, v); } return v; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++){
      const x = x0 + i * step + step / 2, y = y0 + j * step + step / 2, dx = x - tr[0], dy = y - tr[1]; if (dx * dx + dy * dy > R2) continue;
      const ll = p.invert([x, y]); if (!ll || Math.abs(ll[1]) > 85.05) continue;
      const mx = ((ll[0] + 180) / 360 % 1 + 1) % 1, my = (1 - Math.asinh(Math.tan(ll[1] * Math.PI / 180)) / Math.PI) / 2;
      for (let z = tz; z >= Math.max(1, tz - 5); z--){
        const n = 2 ** z, fx = mx * n, fy = my * n, tx = Math.floor(fx), ty = Math.floor(fy), t = look(z, tx, ty);
        if (t){ const o = ((Math.floor((fy - ty) * 256)) * 256 + Math.floor((fx - tx) * 256)) * 4, q = (j * w + i) * 4; d[q] = t.data[o]; d[q + 1] = t.data[o + 1]; d[q + 2] = t.data[o + 2]; d[q + 3] = 255; break; }
      }
    }
    rc.putImageData(img, 0, 0); S.rx = x0; S.ry = y0; S.rw = w * step; S.rh = h * step; return true;
  }
  function draw(now){
    const {W, H} = S; if (!W || !S.on) return;
    const PL = G.pal();
    const p = projection(), path = d3.geoPath(p, cx);
    cx.clearRect(0, 0, W, H);
    if (S.mode === "flat"){ cx.fillStyle = "#0B0C10"; cx.fillRect(0, 0, W, H); }
    const R0 = p.scale ? p.scale() : 0, tr0 = p.translate ? p.translate() : [W / 2, H / 2], img = S.mode === "globe" && S.base !== "vec" && G.BASES[S.base];
    if (S.mode === "globe"){ const gr = cx.createRadialGradient(tr0[0], tr0[1], R0 * .98, tr0[0], tr0[1], R0 * 1.14); gr.addColorStop(0, PL.halo); gr.addColorStop(1, PL.halo.replace(/[\d.]+\)$/, "0)")); cx.fillStyle = gr; cx.beginPath(); cx.arc(tr0[0], tr0[1], R0 * 1.14, 0, 6.2832); cx.fill(); }
    cx.beginPath(); path(sphere); cx.fillStyle = PL.sea; cx.fill();
    const w = G.world;
    if (img){
      const moving = S.drag || S.fly || now - S.lastMove < 220, step = moving ? 4 : 2, sig = [S.rot[0].toFixed(2), S.rot[1].toFixed(2), S.kz.toFixed(3), S.pan[0], W, H, S.base, G.ver, step].join();
      if (sig !== S.sig){ if (renderRaster(p, step)) S.sig = sig; }
      if (S.rw){ cx.save(); cx.beginPath(); path(sphere); cx.clip(); cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = "high"; cx.drawImage(S.rcv, S.rx, S.ry, S.rw, S.rh);
        if (img.dim){ cx.fillStyle = `rgba(8,10,14,${img.dim})`; cx.fillRect(0, 0, W, H); }
        const lg = cx.createRadialGradient(tr0[0], tr0[1], R0 * .62, tr0[0], tr0[1], R0); lg.addColorStop(0, "rgba(0,0,0,0)"); lg.addColorStop(1, "rgba(0,0,0,.55)"); cx.fillStyle = lg; cx.fillRect(0, 0, W, H); cx.restore(); }
      if (w){ cx.beginPath(); path(w.mesh); cx.strokeStyle = "rgba(255,255,255,.30)"; cx.lineWidth = .7; cx.stroke(); }
      if (w && S.fill) for (const ft of w.feats){ const c = S.fill(String(ft.id)); if (!c) continue; cx.beginPath(); path(ft); cx.fillStyle = c; cx.fill(); }
    } else {
    cx.beginPath(); path(grat); cx.strokeStyle = PL.grat; cx.lineWidth = .6; cx.stroke();
    if (w){
      cx.beginPath(); path(w.fc); cx.fillStyle = PL.land; cx.fill();
      cx.beginPath(); path(w.mesh); cx.strokeStyle = PL.line; cx.lineWidth = .6; cx.stroke();
      if (S.fill) for (const ft of w.feats){ const c = S.fill(String(ft.id)); if (!c) continue; cx.beginPath(); path(ft); cx.fillStyle = c; cx.fill(); }
    }
    }
    cx.beginPath(); path(sphere); cx.strokeStyle = PL.rim; cx.lineWidth = 1.4; cx.stroke();

    if (S.mode === "globe" && w){
      const LB = img ? IMGL : PL, center = [-S.rot[0], -S.rot[1]], boxes = [], hit = (b) => boxes.some(o => b[0] < o[0] + o[2] && b[0] + b[2] > o[0] && b[1] < o[1] + o[3] && b[1] + b[3] > o[1]);
      cx.textBaseline = "middle"; cx.lineJoin = "round"; cx.textAlign = "left";
      if (S.kz < 7){ cx.font = "600 10px Barlow,system-ui,sans-serif"; if ("letterSpacing" in cx) cx.letterSpacing = "1.6px";
        for (const ft of w.feats){ if (!ft._c){ ft._c = d3.geoCentroid(ft); ft._a = d3.geoArea(ft); } if (ft._a * R0 * R0 < 2800 || d3.geoDistance(center, ft._c) > Math.PI / 2 - .2) continue;
          const q = p(ft._c); if (!q) continue; const nm = ((S.cname && S.cname(String(ft.id))) || ft.properties.name || "").toUpperCase(), wd = cx.measureText(nm).width, b = [q[0] - wd / 2, q[1] - 7, wd, 14]; if (hit(b)) continue; boxes.push(b);
          cx.lineWidth = 3; cx.strokeStyle = LB.lh; cx.strokeText(nm, b[0], q[1]); cx.fillStyle = LB.cn; cx.fillText(nm, b[0], q[1]); }
        if ("letterSpacing" in cx) cx.letterSpacing = "0px"; }
      if (G.places && G.places.length){ const minPop = S.kz < 1.8 ? 5e6 : S.kz < 3 ? 2e6 : S.kz < 5 ? 9e5 : S.kz < 9 ? 5e5 : 0; cx.font = "500 11px Barlow,system-ui,sans-serif"; let n = 0;
        for (const pl of G.places){ if (pl[3] < minPop) break; if (d3.geoDistance(center, [pl[1], pl[2]]) > Math.PI / 2 - .04) continue; const q = p([pl[1], pl[2]]); if (!q || q[0] < 0 || q[0] > W || q[1] < 0 || q[1] > H) continue;
          const wd = cx.measureText(pl[0]).width, b = [q[0] + 5, q[1] - 7, wd, 14]; if (hit(b)) continue; boxes.push(b);
          cx.beginPath(); cx.arc(q[0], q[1], 2, 0, 6.2832); cx.fillStyle = LB.dot; cx.fill();
          cx.lineWidth = 3; cx.strokeStyle = LB.lh; cx.strokeText(pl[0], b[0], q[1]); cx.fillStyle = LB.ct; cx.fillText(pl[0], b[0], q[1]); if (++n > 160) break; } }
    }
    S.hit = [];
    const vis = S.visible(), center = S.mode === "globe" ? [-S.rot[0], -S.rot[1]] : null, win = S.win || Math.max(HOUR, (S.t1 || Date.now()) - (S.t0 || 0));
    for (const e of vis){
      if (center && d3.geoDistance(center, [e.lon, e.lat]) > Math.PI / 2 - .02) continue;
      const q = p([e.lon, e.lat]); if (!q || q[0] < -10 || q[0] > W + 10 || q[1] < -10 || q[1] > H + 10) continue;
      const age = Math.min(1, Math.max(0, (S.cur - e.t) / win)), c = e.color || "#5EDCCB", r = (e.r || 3.6) * Math.min(1.7, .85 + S.kz * .22), soft = e.soft ? .55 : 1;
      if (e.shape === "cam"){ const k = r * 1.5; cx.globalAlpha = 1; cx.shadowColor = c; cx.shadowBlur = 10; cx.fillStyle = c; cx.fillRect(q[0] - k, q[1] - k, k * 2, k * 2); cx.shadowBlur = 0; cx.lineWidth = 1.5; cx.strokeStyle = "#0B0C10"; cx.strokeRect(q[0] - k, q[1] - k, k * 2, k * 2); cx.fillStyle = "#0B0C10"; cx.fillRect(q[0] - k * .35, q[1] - k * .35, k * .7, k * .7); S.hit.push({e, x:q[0], y:q[1]}); continue; }
      cx.globalAlpha = (.3 + .7 * (1 - age)) * soft;
      cx.beginPath(); cx.arc(q[0], q[1], r, 0, 6.2832); cx.fillStyle = c; cx.fill();
      cx.lineWidth = 1; cx.strokeStyle = "rgba(255,255,255,.55)"; cx.stroke();
      if (S.cur - e.t < S.pulse && e.t <= S.cur){ const ph = ((now || 0) / 1400 + (e.t % 7)) % 1; cx.globalAlpha = (1 - ph) * .5; cx.beginPath(); cx.arc(q[0], q[1], r + ph * 13, 0, 6.2832); cx.strokeStyle = c; cx.lineWidth = 1.3; cx.stroke(); }
      cx.globalAlpha = 1; S.hit.push({e, x:q[0], y:q[1]});
    }
    if (S.selected){ const q = p([S.selected.lon, S.selected.lat]); if (q){ cx.beginPath(); cx.arc(q[0], q[1], 11, 0, 6.2832); cx.strokeStyle = "#FFC83D"; cx.lineWidth = 2; cx.stroke(); } }
  }
  function frame(now){
    if (S.fly){ const k = Math.min(1, (now - S.fly.t0) / 700), e = 1 - Math.pow(1 - k, 3); S.rot = [S.fly.a[0] + (S.fly.b[0] - S.fly.a[0]) * e, S.fly.a[1] + (S.fly.b[1] - S.fly.a[1]) * e]; S.kz += ((S.fly.k || S.kz) - S.kz) * .12; if (k >= 1) S.fly = null; }
    else if (S.mode === "globe" && S.spin && !S.drag && !S.hover && !S.selected) S.rot[0] += .04;
    if (!document.hidden && S.on && cv.offsetParent !== null) draw(now);
    requestAnimationFrame(frame);
  }
  S.flyTo = function(lat, lon, k){
    const a0 = ((S.rot[0] % 360) + 540) % 360 - 180; let b0 = -lon; if (b0 - a0 > 180) b0 -= 360; if (b0 - a0 < -180) b0 += 360;
    S.fly = {t0:performance.now(), a:[a0, S.rot[1]], b:[b0, S.mode === "globe" ? -lat : S.rot[1]], k:k || Math.max(S.kz, 1.5)};
  };
  S.setBase = b => { S.base = b; S.sig = ""; S.rw = 0; };
  S.setMode = m => { S.mode = m; S.pan = [0, 0]; S.kz = 1; };
  S.reset = () => { S.kz = 1; S.pan = [0, 0]; S.selected = null; S.rot = o.rot ? o.rot.slice() : [-40, -22]; };
  const ptrs = new Map(); let pinch0 = 0;
  cv.addEventListener("pointerdown", e => { if (e.pointerType === "touch") S.hover = null; cv.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 2){ const [a, b] = [...ptrs.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } S.drag = {x:e.clientX, y:e.clientY, moved:0}; cv.classList.add("dr"); S.fly = null; });
  cv.addEventListener("pointermove", e => {
    if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, [e.clientX, e.clientY]);
    if (ptrs.size >= 2){ const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0 > 0){ S.kz = Math.max(.7, Math.min(30, S.kz * d / pinch0)); S.lastMove = performance.now(); } pinch0 = d; if (S.drag) S.drag.moved += 10; return; }
    const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top;
    if (S.drag){ const dx = e.clientX - S.drag.x, dy = e.clientY - S.drag.y; S.drag.x = e.clientX; S.drag.y = e.clientY; S.drag.moved += Math.abs(dx) + Math.abs(dy);
      if (S.mode === "globe"){ S.rot[0] += dx * .4 / S.kz; S.rot[1] = Math.max(-85, Math.min(85, S.rot[1] - dy * .4 / S.kz)); } else { S.pan[0] += dx; S.pan[1] += dy; } return; }
    let best = null, bd = 12; for (const h of S.hit){ const d = Math.hypot(h.x - mx, h.y - my); if (d < bd){ bd = d; best = h; } }
    S.hover = best ? best.e : null;
    if (best){ tip.style.display = "block"; tip.style.left = Math.max(4, Math.min(r.width - 290, mx + 14)) + "px"; tip.style.top = Math.max(4, my - 10) + "px";
      tip.innerHTML = `<b style="color:${esc(best.e.color || "#5EDCCB")}">${esc(best.e.tag || "")}</b>${best.e.tag ? "<br>" : ""}${esc(best.e.title)}<small>${esc(best.e.meta || "")} · ${esc(fmt(best.e.t))}</small>`; }
    else tip.style.display = "none";
  });
  cv.addEventListener("pointerup", e => { ptrs.delete(e.pointerId); pinch0 = 0; const was = S.drag; S.drag = null; cv.classList.remove("dr"); if (was && was.moved < 5 && e.pointerType === "touch"){ const r = cv.getBoundingClientRect(), mx = e.clientX - r.left, my = e.clientY - r.top; let best = null, bd = 26; for (const h of S.hit){ const d = Math.hypot(h.x - mx, h.y - my); if (d < bd){ bd = d; best = h; } } S.hover = best ? best.e : null; }
    if (was && was.moved < 5 && S.hover){ S.selected = S.hover; if (S.onPick) S.onPick(S.hover); } else if (was && was.moved < 5) S.selected = null; });
  cv.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); pinch0 = 0; S.drag = null; });
  cv.addEventListener("pointerleave", () => { S.hover = null; tip.style.display = "none"; });
  cv.addEventListener("wheel", e => { e.preventDefault(); S.lastMove = performance.now(); S.kz = Math.max(.7, Math.min(30, S.kz * Math.exp(-e.deltaY * .0016))); }, {passive:false});
  new ResizeObserver(size).observe(cv);
  size(); requestAnimationFrame(frame);
  G.loadWorld().then(w => { S.world = w; if (o.onWorld) o.onWorld(w); }).catch(() => {});
  return S;
};

/* ---------- linha do tempo estilo Windy ---------- */
G.timeline = function(root, o){
  o = o || {};
  root.classList.add("tl");
  root.innerHTML = `<button class="play" type="button" aria-pressed="false" aria-label="Reproduzir a linha do tempo">▶</button>
    <div class="trk"><svg viewBox="0 0 200 34" preserveAspectRatio="none" aria-hidden="true"></svg><input type="range" aria-label="Momento no tempo"><div class="days"></div></div>
    <div class="now"></div>`;
  const play = root.querySelector(".play"), svg = root.querySelector("svg"), rg = root.querySelector("input"), dEl = root.querySelector(".days"), nEl = root.querySelector(".now");
  const T = {t0:0, t1:0, cur:0, win:0, times:[], playing:false, timer:null, onChange:o.onChange || null, count:() => 0};
  T.render = function(){
    if (!T.t0) return;
    const span0 = T.t1 - T.t0, step = Math.max(60e3, Math.round(span0 / 168 / 60e3) * 60e3);
    rg.min = T.t0; rg.max = T.t1; rg.step = step; rg.value = T.cur;
    const NB = 28, bw = 200 / NB, sp = span0 / NB, cnt = Array(NB).fill(0);
    T.times.forEach(t => { const k = Math.min(NB - 1, Math.floor((t - T.t0) / sp)); if (k >= 0) cnt[k]++; });
    const mx = Math.max(1, ...cnt), lo = T.win ? T.cur - T.win : T.t0;
    svg.innerHTML = cnt.map((v, i) => { const t = T.t0 + (i + .5) * sp, on = t <= T.cur && t > lo, h = Math.max(1.5, v / mx * 30); return `<rect x="${(i * bw + .6).toFixed(1)}" y="${(34 - h).toFixed(1)}" width="${(bw - 1.2).toFixed(1)}" height="${h.toFixed(1)}" rx="1" fill="${on ? "#FFC83D" : "#5EDCCB"}" opacity="${on ? .95 : .35}"/>`; }).join("");
    const long = span0 > 36 * HOUR, n = 4;
    dEl.innerHTML = Array.from({length:n + 1}, (_, i) => { const t = T.t0 + i * span0 / n; return `<span>${long ? new Date(t).toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit"}) : new Date(t).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})}</span>`; }).join("");
    const atEnd = T.cur >= T.t1 - step;
    nEl.innerHTML = `${esc(fmt(T.cur))}<small>${T.count()} na janela${atEnd ? " · agora" : ""}</small>`;
  };
  T.set = function(p){ Object.assign(T, p); T.render(); };
  T.stop = function(){ T.playing = false; clearInterval(T.timer); play.setAttribute("aria-pressed", "false"); play.textContent = "▶"; };
  rg.addEventListener("input", () => { T.cur = +rg.value; T.stop(); T.render(); if (T.onChange) T.onChange(T.cur); });
  play.onclick = () => {
    if (T.playing){ T.stop(); return; }
    T.playing = true; play.setAttribute("aria-pressed", "true"); play.textContent = "❚❚";
    const adv = (T.t1 - T.t0) / 70;
    if (T.cur >= T.t1 - adv) T.cur = T.t0 + Math.max(adv * 8, T.win || 0);
    T.timer = setInterval(() => { T.cur += adv; if (T.cur >= T.t1){ T.cur = T.t1; T.stop(); } T.render(); if (T.onChange) T.onChange(T.cur); }, 200);
  };
  T.now = () => { T.cur = T.t1; T.render(); if (T.onChange) T.onChange(T.cur); };
  return T;
};
})();
