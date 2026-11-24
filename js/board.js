/* Quadro investigativo: mural de cortiça com fotos, matérias, vídeos, lugares, pessoas e notas,
   ligados por fios vermelhos. Editável (arrastar, escrever, ligar, apagar) e abastecido sozinho
   pelas matérias do caso. Tudo fica guardado no próprio caso, neste navegador. */
(function(){
"use strict";
const B = M.board = {};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const nz = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const host = u => { try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } };
const enc = encodeURIComponent;
const W = 1200;
const SZ = {article:[196, 176], photo:[158, 178], note:[164, 122], place:[176, 156], person:[128, 156], video:[196, 156]};
const ORDER = ["person", "place", "article", "photo", "video", "note"];
const fmt = t => { const d = new Date(t); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", {day:"2-digit", month:"2-digit"}); };
const hcode = s => { let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) | 0; return Math.abs(h); };
const rot = id => ((hcode(id) % 9) - 4) * 0.9;
const uid = () => Math.random().toString(36).slice(2, 9);
const ref = i => i.key || i.id;
const lkey = (a, b) => [a, b].sort().join("|");

if (!document.getElementById("bd-css")){
  const st = document.createElement("style"); st.id = "bd-css";
  st.textContent = `
.bd-head{display:flex;gap:10px;align-items:center;flex-wrap:wrap;justify-content:space-between}
.bd-head b{font:700 13px var(--f-mono,monospace);letter-spacing:.1em;text-transform:uppercase}
.bd-tools{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin:8px 0}
.bd-tools .sep{width:1px;height:22px;background:var(--line,#333);margin:0 4px}
.bd-tools .on{outline:2px solid #E4B03A}
.bd-frame{position:relative;border:10px solid #6b4a2b;border-radius:6px;box-shadow:inset 0 0 22px #0007,0 6px 18px #0006;overflow:hidden;background:#c9985f;
 background-image:radial-gradient(circle at 20% 30%,#d8aa72 0 2px,transparent 3px),radial-gradient(circle at 70% 60%,#b88650 0 2px,transparent 3px),radial-gradient(circle at 45% 85%,#a8763f 0 1.5px,transparent 2.5px),linear-gradient(135deg,#cfa06a,#bd8a52);background-size:23px 27px,31px 29px,19px 17px,100% 100%}
.bd-stage{position:absolute;left:0;top:0;transform-origin:0 0;touch-action:none}
.bd-svg{position:absolute;left:0;top:0;z-index:5;pointer-events:none;overflow:visible}
.bd-svg .lk{fill:none;stroke:#b3262e;stroke-width:2.4;stroke-linecap:round}
.bd-svg .lks{fill:none;stroke:#000;stroke-opacity:.25;stroke-width:3;stroke-linecap:round}
.bd-svg .lkh{fill:none;stroke:transparent;stroke-width:18;pointer-events:stroke;cursor:pointer}
.bd-svg .lk.sel{stroke:#ff3b45;stroke-width:3.4}
.bd-svg .pinh{fill:#d1242f;stroke:#7a0f16;stroke-width:1.2}
.bd-svg .pinl{fill:#fff;opacity:.55}
.bd-svg .tag rect{fill:#f6efd8;stroke:#8a7a4a}.bd-svg .tag text{font:600 11px sans-serif;fill:#222}
.bd-svg .xbtn{pointer-events:all;cursor:pointer}
.bi{position:absolute;z-index:2;cursor:grab;user-select:none;-webkit-user-select:none;touch-action:none;color:#1a1a1a;font:13px/1.3 var(--f-body,sans-serif);filter:drop-shadow(2px 4px 4px #0006)}
.bi.drag{cursor:grabbing;z-index:4;filter:drop-shadow(4px 8px 8px #0008)}
.bi.sel{outline:2px dashed #fff;outline-offset:3px}
.bi .tb{position:absolute;right:-6px;top:-26px;display:none;gap:3px;z-index:6}
.bi.sel .tb,.bi:hover .tb{display:flex}
.bi .tb button{border:0;border-radius:4px;background:#222c;color:#fff;font-size:12px;padding:2px 6px;cursor:pointer}
.bi .new{position:absolute;left:-6px;top:-8px;background:#E4B03A;color:#222;font:700 10px sans-serif;padding:1px 6px;border-radius:3px;z-index:3;transform:rotate(-8deg)}
.bi [data-f]{outline:none}.bi [contenteditable=true]{background:#fff8;border-radius:2px;cursor:text;user-select:text;-webkit-user-select:text}
.bi .go{color:#1a5fa8;font-size:11px;text-decoration:none;margin-left:4px}
.bi .bm{font-size:11px;color:#555}
.bi-article{width:196px;background:#f7f4ea;padding:8px 8px 6px;border-radius:2px}
.bi-article .im{height:96px;background:#bbb center/cover;margin-bottom:6px;filter:grayscale(.15)}
.bi-article .bt{font:600 12.5px/1.25 var(--f-body,sans-serif);display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
.bi-article .bt[contenteditable=true]{display:block;overflow:visible}
.bi-photo{width:158px;background:#fff;padding:7px 7px 9px;border-radius:2px}
.bi-photo .ph{height:128px;background:#999 center/cover}
.bi-photo .bt{display:block;margin-top:5px;font:italic 12px 'Caveat',cursive,sans-serif;text-align:center;color:#333;max-height:2.7em;overflow:hidden}
.bi-note{width:164px;min-height:100px;padding:12px 10px 10px;background:#f6e27a;border-radius:1px;transform-origin:50% 0}
.bi-note.pink{background:#f4b6c2}.bi-note.blue{background:#a9d4f0}
.bi-note .bx{font:15px/1.25 'Caveat',cursive,sans-serif;white-space:pre-wrap;min-height:60px}
.bi-note .ver{display:inline-block;font:700 10px sans-serif;border:1.5px solid #b3262e;color:#b3262e;padding:0 5px;margin-bottom:4px;text-transform:uppercase}
.bi-place{width:176px;background:#fff;padding:7px;border-radius:2px}
.bi-place .mp{position:relative;height:100px;background:#dfe6d6 no-repeat;overflow:hidden}
.bi-place .mp:after{content:"";position:absolute;left:50%;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border:3px solid #d1242f;border-radius:50%}
.bi-place .bt{display:block;margin-top:5px;font:700 12px sans-serif;text-align:center}
.bi-person{width:128px;background:#efece0;padding:8px;border-radius:2px;text-align:center}
.bi-person svg{display:block;margin:0 auto 4px;width:84px;height:84px;background:#8f8f86}
.bi-person .bt{display:block;font:600 12px/1.2 sans-serif;max-height:3.6em;overflow:hidden}
.bi-video{width:196px;background:#111;color:#fff;padding:7px;border-radius:3px}
.bi-video .im{position:relative;height:100px;background:#333 center/cover}
.bi-video .im:after{content:"▶";position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);font-size:26px;color:#fff;text-shadow:0 0 8px #000}
.bi-video .bt{display:block;margin-top:5px;font:600 12px/1.25 sans-serif;max-height:3.8em;overflow:hidden}
.bi-video .bm{color:#aaa}
.bd-frame:fullscreen{border:0;border-radius:0}
.bd-banner{margin:6px 0;padding:6px 10px;border-radius:6px;background:#E4B03A22;border:1px solid #E4B03A88;font-size:13px}
@media (max-width:640px){.bd-frame{border-width:5px}}`;
  document.head.appendChild(st);
}

/* ---------- modelo ---------- */
const init = c => { const b = c.board = c.board || {}; b.items = b.items || []; b.links = b.links || []; b.removed = b.removed || {}; b.h = b.h || 700; if (b.auto == null) b.auto = true; return b; };
const sizeOf = i => SZ[i.type] || [160, 120];
function placeFree(b, type){
  const [w, h] = SZ[type] || [160, 120], gap = 14;
  for (let tries = 0; tries < 6; tries++){
    for (let y = 18; y + h < b.h; y += 22) for (let x = 18; x + w < W - 10; x += 22){
      if (!b.items.some(o => { const [ow, oh] = sizeOf(o); return x < o.x + ow + gap && x + w + gap > o.x && y < o.y + oh + gap && y + h + gap > o.y; })) return {x, y};
    }
    b.h = Math.min(b.h + 240, 2400);
  }
  return {x:20 + Math.random() * 900, y:20 + Math.random() * (b.h - 200)};
}
function addItem(c, it){ const b = init(c); const p = (it.x == null) ? placeFree(b, it.type) : {x:it.x, y:it.y}; const o = {id:uid(), at:Date.now(), ...it, x:p.x, y:p.y}; b.items.push(o); return o; }
function addLink(b, a, z, auto){ if (!a || !z || a === z) return false; const k = lkey(ref(a), ref(z)); if (b.removed[k] || b.links.some(l => l.a === a.id && l.b === z.id || l.a === z.id && l.b === a.id)) return false; b.links.push({id:uid(), a:a.id, b:z.id, auto:!!auto}); return true; }

/* ---------- alimentação automática a partir das matérias do caso ---------- */
/* relevância: só entra no quadro o que fala do tema do caso */
const STOPW = new Set("na no em de do da dos das o a os as um uma filho filha mata capela empresas gp ao pela pelo por para com sem sobre segundo disse diz apos antes entre quando onde como mas".split(" "));
function topic(c){
  const kw = [...new Set(nz([c.title, c.incident && c.incident.name, ...(c.claims || []).map(k => k.text)].join(" ")).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !(M.GENERIC && M.GENERIC.has(w))))];
  const hit = t => { t = nz(t); return kw.filter(w => t.includes(w)).length; };
  return {kw, hit};
}
function relevant(c){ const R = M.pull.relevant(c); return {docs:R.docs.map(d => ({x:d.x, p:d.p, topical:d.topical})), T:R.T}; }
const inTopic = (docs, name) => { const n = nz(name); return n.length > 2 ? docs.filter(d => d.topical.includes(n)).length : 0; };

B.sync = async function(c, opt){
  const b = init(c); let added = 0; const fresh = !!(opt && opt.fresh);
  const have = k => b.items.some(i => i.key === k) || b.removed[k];
  const mk = (key, o) => { if (have(key)) return null; const it = addItem(c, {key, auto:true, fresh, ...o}); added++; return it; };
  const {docs, T} = relevant(c); const allowed = new Set();
  const need = docs.length >= 3 ? 2 : 1;
  const evOk = new Set(docs.map(d => d.x.url));
  const ev = docs.map(d => d.x);
  const sorted = ev.slice().sort((a, z) => (Date.parse(z.pull && z.pull.date) || z.at || 0) - (Date.parse(a.pull && a.pull.date) || a.at || 0));
  const artOf = {};
  sorted.slice(0, 24).forEach(x => { const p = x.pull && !x.pull.err ? x.pull : null; allowed.add("ev:" + x.url);
    mk("ev:" + x.url, {type:"article", title:(p && p.title) || x.label, site:(p && p.site) || ((x.note || "").match(/Matéria \(([^)]+)\)/) || [])[1] || host(x.url), date:(p && p.date) || "", img:(p && p.images && p.images[0]) || x.img || "", url:(p && p.url) || x.url});
    const cur = b.items.find(i => i.key === "ev:" + x.url); if (cur){ artOf[x.url] = cur; if (!cur.img) cur.img = (p && p.images && p.images[0]) || x.img || ""; if (p && !cur.date) cur.date = p.date || ""; } });
  let np = 0; sorted.forEach(x => { const p = x.pull; if (!p || p.err) return; (p.images || []).slice(1, 2).forEach(u => { allowed.add("img:" + u); if (np >= 3 || /logo|icon|avatar|whatsapp|\.svg|banner|favicon/i.test(u) || have("img:" + u)) return; const it = mk("img:" + u, {type:"photo", img:u, title:p.site || host(x.url), url:p.url || x.url, from:"ev:" + x.url}); if (it) np++; });
    (p.videos || []).slice(0, 1).forEach(v => { allowed.add("vid:" + v.url); if (have("vid:" + v.url)) return; mk("vid:" + v.url, {type:"video", img:v.thumb, title:p.title || "Vídeo", site:p.site || host(x.url), url:v.url, from:"ev:" + x.url}); }); });
  /* pessoas, órgãos, empresas: precisam aparecer em frases do tema em mais de uma matéria */
  const dg = M.pull.digest(c);
  const okName = n => { const w = nz(n).split(/[^a-z0-9]+/).filter(Boolean); if (w.length < 2 || STOPW.has(w[0]) || STOPW.has(w[w.length - 1])) return false; const tw = nz([c.title, c.incident && c.incident.name].join(" ")).split(/[^a-z0-9]+/).filter(x => x.length > 3); if (w.filter(x => tw.some(k => x.includes(k) || k.includes(x))).length >= Math.ceil(w.length * 0.6)) return false; return true; };
  const cand = (dg ? dg.people.map(p => p.e) : []).filter(okName).filter(n => inTopic(docs, n) >= need);
  const manual = (c.entities || []);
  cand.concat(manual).filter((v, i, a) => a.indexOf(v) === i).slice(0, 7).forEach(n => { allowed.add("ent:" + nz(n)); mk("ent:" + nz(n), {type:"person", title:n}); });
  /* lugares: só os que aparecem em frases do tema; país "Brasil" some quando há lugares mais específicos */
  try{ let pl = (await M.inv.places(c)).filter(p => inTopic(docs, p.name) >= need);
    if (pl.length > 1) pl = pl.filter(p => nz(p.name) !== "brasil");
    pl.slice(0, 4).forEach(p => { allowed.add("pl:" + p.name); mk("pl:" + p.name, {type:"place", title:p.name, lat:p.lat, lon:p.lon, kind:p.kind}); }); }catch(e){}
  (c.claims || []).forEach(cl => mk("cl:" + cl.at, {type:"note", color:"pink", title:"ALEGAÇÃO", text:cl.text, verdict:cl.verdict}));
  /* limpa o que entrou antes pelo filtro antigo e não passa no novo (itens editados ou manuais ficam) */
  const drop = b.items.filter(i => i.auto && !i.edited && /^(ev|img|vid|ent|pl):/.test(i.key || "") && !allowed.has(i.key));
  if (drop.length){ const ids = new Set(drop.map(i => i.id)); b.items = b.items.filter(i => !ids.has(i.id)); b.links = b.links.filter(l => !ids.has(l.a) && !ids.has(l.b)); }
  /* ligações: só quando a matéria fala da pessoa/lugar numa frase do tema */
  const arts = b.items.filter(i => i.type === "article" && i.key); const urlOf = i => (i.key || "").slice(3);
  const topOf = {}; docs.forEach(d => topOf[d.x.url] = d.topical);
  const deg = i => b.links.filter(l => l.a === i.id || l.b === i.id).length;
  b.items.filter(i => (i.type === "person" || i.type === "place") && i.auto).forEach(e => { const nm = nz(e.title); let n = deg(e);
    arts.forEach(a => { if (n >= 2 || deg(a) >= 2) return; const t = topOf[urlOf(a)]; if (t && nm.length > 2 && t.includes(nm) && addLink(b, a, e, true)) n++; }); });
  b.items.filter(i => i.from).forEach(i => { const a = b.items.find(x => x.key === i.from); if (a) addLink(b, a, i, true); });
  (c.claims || []).forEach(cl => { const n = b.items.find(i => i.key === "cl:" + cl.at); if (!n) return; (cl.ev || []).forEach(k => { const x = (c.evidence || [])[k]; const a = x && artOf[x.url]; if (a) addLink(b, a, n, true); }); });
  const bottom = Math.max(700, ...b.items.map(i => i.y + sizeOf(i)[1] + 24)); b.h = Math.min(Math.max(700, bottom), 2400);
  return added + drop.length;
};

/* ---------- novas matérias do incidente entram sozinhas ---------- */
B.refreshNews = async function(c, H){
  const b = init(c); let n = 0; const k0 = b.items.length;
  if (c.incident){
    const inc = M.allIncidents().find(x => x.id === c.incident.id);
    if (inc){ const arts = await M.incidentCoverage(inc, 7, true); const have = new Set((c.evidence || []).map(x => x.url)); const hk = new Set((c.evidence || []).map(x => nz(x.label).slice(0, 50)));
      const nv = arts.filter(a => a.url && !have.has(a.url) && !hk.has(nz(a.title).slice(0, 50))).slice(0, 8);
      nv.forEach(a => (c.evidence = c.evidence || []).push({kind:"link", label:a.title, url:a.url, desc:a.desc || "", img:a.img || "", note:`Nova matéria (${a.domain || "?"}) adicionada automaticamente pelo quadro em ${new Date().toLocaleDateString("pt-BR")}`, at:Date.now()})); n = nv.length; }
  } else if (H.find){ n = await H.find(c, 7); }
  b.autoAt = Date.now(); await B.sync(c, {fresh:true}); H.persist();
  if (n && H.readNew) H.readNew();
  return {n, items:b.items.length - k0};
};

/* ---------- interface ---------- */
B.mount = function(c, root, H){
  if (!root) return; const b = init(c);
  clearInterval(B._t); B._t = null;
  let connect = null, selLink = null, selItem = null, saveT = null, scale = 1;
  const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { c.updated = Date.now(); H.persist(); }, 350); };
  const byId = id => b.items.find(i => i.id === id);

  root.innerHTML = `<div class="bd-head"><b>Quadro investigativo · <span id="bd-n"></span></b><button class="btn small" type="button" id="bd-hide">${b.hidden ? "Mostrar quadro" : "Esconder quadro"}</button></div><div id="bd-body" ${b.hidden ? "hidden" : ""}>
  <div class="bd-tools"><button class="btn small" data-add="note">+ Nota</button><button class="btn small" data-add="photo">+ Foto</button><button class="btn small" data-add="place">+ Lugar</button><button class="btn small" data-add="person">+ Pessoa</button><button class="btn small" data-add="video">+ Vídeo</button><button class="btn small" data-add="article">+ Matéria</button><span class="sep"></span>
    <button class="btn small" id="bd-conn" title="Escolha dois itens para ligar com um fio">🔗 Ligar</button><button class="btn small" id="bd-org">Reorganizar</button><button class="btn small primary" id="bd-upd">Buscar novidades</button><button class="btn small" id="bd-fs">Tela cheia</button>
    <label class="note" style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="bd-auto" ${b.auto ? "checked" : ""}> atualizar sozinho${c.incident ? "" : ""}</label></div>
  <div class="note" id="bd-msg" style="min-height:1.2em"></div>
  <div class="bd-frame" id="bd-frame"><div class="bd-stage" id="bd-stage"></div></div>
  <p class="note">Arraste os itens, dê dois cliques no texto para editar e use “Ligar” para esticar um fio entre dois itens. Clique num fio para apagá-lo. Os itens novos vêm das matérias do caso; o que você mover ou editar não é desfeito.</p>
  <input type="file" id="bd-file" accept="image/*" hidden></div>`;
  const $ = s => root.querySelector(s), frame = $("#bd-frame"), stage = $("#bd-stage");
  const msg = t => { const m = $("#bd-msg"); if (m) m.textContent = t; };
  $("#bd-hide").onclick = () => { b.hidden = !b.hidden; save(); B.mount(c, root, H); };
  if (b.hidden){ $("#bd-n").textContent = `${b.items.length} itens`; return; }

  /* ---- desenho ---- */
  const pin = i => ({x:i.x + sizeOf(i)[0] / 2, y:i.y + 9});
  const curve = (p, q) => { const d = Math.hypot(q.x - p.x, q.y - p.y); const sag = 26 + d * 0.09; return {c:{x:(p.x + q.x) / 2, y:(p.y + q.y) / 2 + sag}}; };
  function svg(){
    const parts = [];
    b.links.forEach(l => { const a = byId(l.a), z = byId(l.b); if (!a || !z) return; const p = pin(a), q = pin(z), k = curve(p, q); const dd = `M${p.x},${p.y} Q${k.c.x},${k.c.y} ${q.x},${q.y}`;
      const mid = {x:.25 * p.x + .5 * k.c.x + .25 * q.x, y:.25 * p.y + .5 * k.c.y + .25 * q.y};
      parts.push(`<path class="lks" d="${dd}" transform="translate(2,3)"/><path class="lk${selLink === l.id ? " sel" : ""}" d="${dd}"/><path class="lkh" data-l="${l.id}" d="${dd}"/>`);
      if (l.label) parts.push(`<g class="tag"><rect x="${mid.x - l.label.length * 3.2 - 6}" y="${mid.y - 10}" width="${l.label.length * 6.4 + 12}" height="18" rx="2"/><text x="${mid.x}" y="${mid.y + 3}" text-anchor="middle">${esc(l.label)}</text></g>`);
      if (selLink === l.id) parts.push(`<g class="xbtn" data-x="${l.id}"><circle cx="${mid.x}" cy="${mid.y}" r="11" fill="#fff" stroke="#b3262e" stroke-width="2"/><text x="${mid.x}" y="${mid.y + 5}" text-anchor="middle" font-size="15" fill="#b3262e" font-weight="700">×</text></g>`); });
    b.items.forEach(i => { const p = pin(i); parts.push(`<circle class="pinh" cx="${p.x}" cy="${p.y}" r="6"/><circle class="pinl" cx="${p.x - 2}" cy="${p.y - 2}" r="1.8"/>`); });
    return `<svg class="bd-svg" width="${W}" height="${b.h}" viewBox="0 0 ${W} ${b.h}">${parts.join("")}</svg>`;
  }
  const verd = {confirmada:"Confirmada", parcial:"Parcial", sem_prova:"Sem prova", falsa:"Falsa", aberta:"Em análise"};
  const mapBg = i => { if (i.lat == null) return ""; const z = i.kind === "país" ? 5 : 10, n = 2 ** z, lat = i.lat * Math.PI / 180, fx = (i.lon + 180) / 360 * n, fy = (1 - Math.log(Math.tan(lat) + 1 / Math.cos(lat)) / Math.PI) / 2 * n, tx = Math.floor(fx), ty = Math.floor(fy);
    return `background-image:url(https://tile.openstreetmap.org/${z}/${tx}/${ty}.png);background-position:${Math.round(-(fx - tx) * 256 + 80)}px ${Math.round(-(fy - ty) * 256 + 50)}px`; };
  const person = `<svg viewBox="0 0 100 100"><circle cx="50" cy="36" r="18" fill="#cfcfc6"/><path d="M14 100c2-28 18-38 36-38s34 10 36 38z" fill="#cfcfc6"/></svg>`;
  function itemHtml(i){
    const [w] = sizeOf(i); const tb = `<div class="tb"><button data-a="link" title="Ligar a outro item">🔗</button><button data-a="edit" title="Editar texto">✎</button><button data-a="del" title="Remover">✕</button></div>`;
    const nw = i.fresh ? `<span class="new">NOVO</span>` : "";
    const go = i.url ? `<a class="go" href="${esc(M.safeUrl(i.url))}" target="_blank" rel="noopener">↗ abrir</a>` : "";
    let body = "";
    if (i.type === "article") body = `<div class="im" ${i.img ? `style="background-image:url('${esc(i.img)}')"` : ""}></div><span class="bt" data-f="title">${esc(i.title)}</span><div class="bm">${esc(i.site || "")}${i.date ? " · " + esc(fmt(i.date)) : ""}${go}</div>`;
    else if (i.type === "photo") body = `<div class="ph" style="background-image:url('${esc(i.img)}')"></div><span class="bt" data-f="title">${esc(i.title || "")}</span>${go ? `<div class="bm" style="text-align:center">${go}</div>` : ""}`;
    else if (i.type === "note") body = `${i.title ? `<div class="bm" data-f="title">${esc(i.title)}</div>` : ""}${i.verdict ? `<span class="ver">${esc(verd[i.verdict] || "")}</span>` : ""}<div class="bx" data-f="text">${esc(i.text || "")}</div>`;
    else if (i.type === "place") body = `<div class="mp" style="${mapBg(i)}"></div><span class="bt" data-f="title">${esc(i.title)}</span><div class="bm" style="text-align:center">${i.lat != null ? `<a class="go" href="https://www.openstreetmap.org/?mlat=${i.lat}&mlon=${i.lon}#map=9/${i.lat}/${i.lon}" target="_blank" rel="noopener">↗ mapa</a>` : ""}</div>`;
    else if (i.type === "person") body = `${person}<span class="bt" data-f="title">${esc(i.title)}</span><div class="bm"><a class="go" href="https://www.google.com/search?q=${enc('"' + i.title + '"')}" target="_blank" rel="noopener">🔎 buscar</a></div>`;
    else if (i.type === "video") body = `<div class="im" ${i.img ? `style="background-image:url('${esc(i.img)}')"` : ""}></div><span class="bt" data-f="title">${esc(i.title || "Vídeo")}</span><div class="bm">${esc(i.site || "")}${go}</div>`;
    return `<div class="bi bi-${i.type}${i.color ? " " + i.color : ""}${selItem === i.id ? " sel" : ""}" data-id="${i.id}" style="left:${i.x}px;top:${i.y}px;transform:rotate(${rot(i.id)}deg);${i.type === "note" || i.type === "article" ? "" : ""}">${nw}${tb}${body}</div>`;
  }
  function draw(){
    const sc = document.fullscreenElement === frame ? Math.min(frame.clientWidth / W, frame.clientHeight / b.h) : frame.clientWidth / W; scale = sc || 1;
    stage.style.width = W + "px"; stage.style.height = b.h + "px"; stage.style.transform = `scale(${scale})`;
    if (document.fullscreenElement !== frame) frame.style.height = Math.round(b.h * scale) + "px";
    stage.innerHTML = b.items.map(itemHtml).join("") + svg();
    $("#bd-n").textContent = `${b.items.length} itens · ${b.links.length} ligações`;
    if (!b.items.length) stage.insertAdjacentHTML("beforeend", `<div style="position:absolute;left:0;right:0;top:40%;text-align:center;color:#4a2f12;font:600 18px sans-serif">O quadro está vazio. Adicione uma nota ou leia as matérias do caso.</div>`);
  }
  const redrawSvg = () => { const old = stage.querySelector(".bd-svg"); if (old) old.outerHTML = svg(); };
  draw(); new ResizeObserver(() => { if (frame.isConnected) draw(); }).observe(frame);
  document.addEventListener("fullscreenchange", () => { if (frame.isConnected) setTimeout(draw, 60); });

  /* ---- arrastar, ligar, selecionar ---- */
  let drag = null;
  stage.addEventListener("pointerdown", e => {
    if (e.target.closest(".tb,a,[contenteditable=true]")) return;
    const lh = e.target.closest(".lkh"); if (lh){ selLink = lh.dataset.l; redrawSvg(); e.preventDefault(); return; }
    const xb = e.target.closest(".xbtn"); if (xb){ b.links = b.links.filter(l => l.id !== xb.dataset.x); const l0 = null; selLink = null; save(); draw(); return; }
    const el = e.target.closest(".bi"); if (!el){ selLink = null; selItem = null; stage.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); redrawSvg(); return; }
    const it = byId(el.dataset.id); drag = {it, el, sx:e.clientX, sy:e.clientY, ox:it.x, oy:it.y, moved:false, id:e.pointerId}; el.setPointerCapture(e.pointerId);
  });
  stage.addEventListener("pointermove", e => { if (!drag || e.pointerId !== drag.id) return; const dx = (e.clientX - drag.sx) / scale, dy = (e.clientY - drag.sy) / scale; if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true; drag.el.classList.add("drag"); const [w, h] = sizeOf(drag.it); drag.it.x = Math.max(0, Math.min(W - w, drag.ox + dx)); drag.it.y = Math.max(0, Math.min(b.h - h + 40, drag.oy + dy)); drag.el.style.left = drag.it.x + "px"; drag.el.style.top = drag.it.y + "px"; redrawSvg(); });
  stage.addEventListener("pointerup", e => { if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; d.el.classList.remove("drag");
    if (d.moved){ d.it.fresh = false; const nw = d.el.querySelector(".new"); if (nw) nw.remove(); save(); return; }
    if (connect && connect !== d.it.id){ const a = byId(connect), z = d.it; const k = lkey(ref(a), ref(z)); const ex = b.links.find(l => (l.a === a.id && l.b === z.id) || (l.a === z.id && l.b === a.id));
      if (ex){ b.links = b.links.filter(l => l !== ex); if (ex.auto) b.removed[k] = 1; msg("Ligação removida."); } else { delete b.removed[k]; b.links.push({id:uid(), a:a.id, b:z.id, auto:false}); msg("Ligado."); }
      connect = null; $("#bd-conn").classList.remove("on"); save(); draw(); return; }
    selItem = d.it.id; selLink = null; stage.querySelectorAll(".sel").forEach(x => x.classList.remove("sel")); d.el.classList.add("sel"); redrawSvg(); });
  stage.addEventListener("click", e => { const bt = e.target.closest(".tb button"); if (!bt) return; const el = bt.closest(".bi"), it = byId(el.dataset.id), a = bt.dataset.a;
    if (a === "link"){ connect = it.id; $("#bd-conn").classList.add("on"); msg("Agora clique no item de destino (clique de novo numa ligação existente para desfazê-la)."); }
    else if (a === "del"){ const removedLinks = b.links.filter(l => l.a === it.id || l.b === it.id); b.items = b.items.filter(x => x !== it); b.links = b.links.filter(l => !removedLinks.includes(l)); if (it.key) b.removed[it.key] = 1; removedLinks.forEach(l => { if (l.auto) { const o = byId(l.a === it.id ? l.b : l.a); } });
      save(); draw(); const m = $("#bd-msg"); m.innerHTML = `Item removido. <button class="btn small" id="bd-undo">Desfazer</button>`; $("#bd-undo").onclick = () => { b.items.push(it); b.links.push(...removedLinks); if (it.key) delete b.removed[it.key]; save(); draw(); msg("Restaurado."); }; }
    else if (a === "edit"){ const f = el.querySelector("[data-f]"); if (f) startEdit(f, it); } });
  function startEdit(f, it){ f.contentEditable = "true"; f.focus(); const r = document.createRange(); r.selectNodeContents(f); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    const done = () => { f.contentEditable = "false"; const v = f.innerText.trim(); it[f.dataset.f] = v; it.edited = true; save(); f.removeEventListener("blur", done); redrawSvg(); };
    f.addEventListener("blur", done); f.addEventListener("keydown", ev => { if (ev.key === "Escape" || (ev.key === "Enter" && !ev.shiftKey && it.type !== "note")){ ev.preventDefault(); f.blur(); } }); }
  stage.addEventListener("dblclick", e => { const lh = e.target.closest(".lkh"); if (lh){ const l = b.links.find(x => x.id === lh.dataset.l); const t = prompt("Texto do fio (ex.: “mesmo endereço”, “depois de”)", (l && l.label) || ""); if (t != null && l){ l.label = t.trim().slice(0, 30); save(); redrawSvg(); } return; }
    const f = e.target.closest("[data-f]"); if (f){ const it = byId(f.closest(".bi").dataset.id); startEdit(f, it); } });
  document.addEventListener("keydown", function k(e){ if (!frame.isConnected){ document.removeEventListener("keydown", k); return; } if (e.key === "Escape" && connect){ connect = null; $("#bd-conn").classList.remove("on"); msg(""); }
    if ((e.key === "Delete" || e.key === "Backspace") && selLink && !/INPUT|TEXTAREA/.test((e.target.tagName || "")) && !e.target.isContentEditable){ b.links = b.links.filter(l => l.id !== selLink); selLink = null; save(); draw(); } });

  /* ---- adicionar ---- */
  const resize = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 640 / Math.max(im.width, im.height)); const cv = document.createElement("canvas"); cv.width = im.width * k; cv.height = im.height * k; cv.getContext("2d").drawImage(im, 0, 0, cv.width, cv.height); ok(cv.toDataURL("image/jpeg", 0.75)); }; im.onerror = no; im.src = r.result; }; r.onerror = no; r.readAsDataURL(file); });
  root.querySelectorAll("[data-add]").forEach(btn => btn.onclick = async () => {
    const t = btn.dataset.add;
    try{
      if (t === "note"){ const it = addItem(c, {type:"note", text:"Escreva aqui…", color:["", "pink", "blue"][Math.floor(Math.random() * 3)]}); save(); draw(); const f = stage.querySelector(`[data-id="${it.id}"] [data-f=text]`); if (f) startEdit(f, it); }
      else if (t === "person"){ const n = prompt("Nome da pessoa, órgão ou empresa:"); if (!n) return; addItem(c, {type:"person", title:n.trim()}); save(); draw(); }
      else if (t === "place"){ const n = prompt("Nome do lugar (cidade, endereço, país):"); if (!n) return; msg("Procurando no mapa…"); const r = await M.get("https://nominatim.openstreetmap.org/search?format=json&limit=1&q=" + enc(n), {timeout:15000}); if (!r || !r[0]){ msg("Não achei esse lugar. Tente com cidade e país."); return; }
        addItem(c, {type:"place", title:n.trim(), lat:+r[0].lat, lon:+r[0].lon, kind:/country|state/.test(r[0].type + r[0].addresstype) ? "país" : "cidade"}); msg(""); save(); draw(); }
      else if (t === "photo"){ const u = prompt("Endereço (URL) da imagem. Deixe vazio para enviar um arquivo do seu aparelho:"); if (u === null) return;
        if (u.trim()){ addItem(c, {type:"photo", img:u.trim(), title:"", url:u.trim()}); save(); draw(); } else { const fi = $("#bd-file"); fi.onchange = async () => { const f = fi.files[0]; fi.value = ""; if (!f) return; try{ addItem(c, {type:"photo", img:await resize(f), title:f.name.replace(/\.[^.]+$/, "").slice(0, 40)}); save(); draw(); }catch(e){ msg("Não consegui ler essa imagem."); } }; fi.click(); } }
      else if (t === "video"){ const u = prompt("Endereço (URL) do vídeo (YouTube, Vimeo, X, TikTok…):"); if (!u) return; let title = host(u), img = ""; const yt = (u.match(/(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})/) || [])[1]; if (yt) img = `https://i.ytimg.com/vi/${yt}/hqdefault.jpg`;
        try{ const o = await M.get("https://noembed.com/embed?url=" + enc(u), {timeout:10000}); if (o && o.title) title = o.title; if (o && o.thumbnail_url && !img) img = o.thumbnail_url; }catch(e){}
        addItem(c, {type:"video", title, img, site:host(u), url:u.trim()}); save(); draw(); }
      else if (t === "article"){ const u = prompt("Endereço (URL) da matéria:"); if (!u || !/^https?:/.test(u.trim())) return; (c.evidence = c.evidence || []).push({kind:"link", label:u.trim(), url:u.trim(), note:"Adicionada pelo quadro", at:Date.now()}); await B.sync(c); save(); draw(); msg("Matéria adicionada às provas; lendo o conteúdo…"); if (H.readNew) H.readNew(); }
    }catch(e){ msg("Não consegui: " + e.message); }
  });
  $("#bd-conn").onclick = () => { if (connect){ connect = null; $("#bd-conn").classList.remove("on"); msg(""); } else if (selItem){ connect = selItem; $("#bd-conn").classList.add("on"); msg("Agora clique no item de destino."); } else msg("Clique primeiro no item de origem e depois em “Ligar” (ou use o 🔗 do próprio item)."); };
  $("#bd-org").onclick = () => { if (!confirm("Reorganizar coloca todos os itens em grade, por tipo. As ligações ficam. Continuar?")) return; let x = 20, y = 20, rowH = 0;
    b.items.slice().sort((a, z) => ORDER.indexOf(a.type) - ORDER.indexOf(z.type)).forEach(i => { const [w, h] = sizeOf(i); if (x + w > W - 20){ x = 20; y += rowH + 26; rowH = 0; } i.x = x; i.y = y; x += w + 26; rowH = Math.max(rowH, h); }); b.h = Math.max(700, y + rowH + 40); save(); draw(); };
  $("#bd-fs").onclick = () => { if (document.fullscreenElement) document.exitFullscreen(); else if (frame.requestFullscreen) frame.requestFullscreen(); else msg("Seu navegador não abre em tela cheia."); };
  $("#bd-auto").onchange = e => { b.auto = e.target.checked; save(); schedule(); };
  const runUpd = async quiet => { const u = $("#bd-upd"); if (u) u.disabled = true; if (!quiet) msg("Buscando matérias novas do incidente…"); try{ const r = await B.refreshNews(c, H); if (!root.isConnected) return; draw(); msg(r.n ? `${r.n} matéria(s) nova(s) entraram no quadro (${new Date().toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"})}).` : (quiet ? "" : "Nada de novo por enquanto.")); }catch(e){ if (!quiet) msg("Não consegui buscar agora: " + e.message); } if (u) u.disabled = false; };
  const u0 = $("#bd-upd"); if (u0) u0.onclick = () => runUpd(false);
  function schedule(){ clearInterval(B._t); B._t = null; if (b.auto) B._t = setInterval(() => { if (!document.hidden && root.isConnected) runUpd(true); }, 15 * 60e3); }
  schedule();
  /* ao abrir: monta o que falta e, se o caso vem de um incidente, busca novidades */
  B.sync(c).then(n => { if (n){ save(); if (root.isConnected) draw(); } if (b.auto && (c.incident || (c.evidence || []).length) && Date.now() - (b.autoAt || 0) > 20 * 60e3) runUpd(true); });
};
})();
