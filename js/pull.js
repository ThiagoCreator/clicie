/* Puxa para dentro da Clície o conteúdo das matérias de um caso: texto, imagens, vídeos, datas.
   Sem servidor próprio: lê pelas páginas por serviços públicos de leitura (Jina Reader, AllOrigins, Microlink),
   sempre pelo navegador. Tudo fica guardado no próprio caso, neste navegador. */
(function(){
"use strict";
const P = M.pull = {};
const norm = s => M.norm ? M.norm(s) : String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
const clip = (s, n) => String(s || "").replace(/\s+/g, " ").trim().slice(0, n);
const abs = (u, base) => { try{ return new URL(u, base).href; }catch(e){ return ""; } };
const BAD_IMG = /(logo|icon|sprite|avatar|pixel|track|banner|\/ads?\/|1x1|favicon|spacer|blank|placeholder|loading|emoji|badge|button|share|whatsapp|facebook|twitter|\.svg(\?|$)|\.gif(\?|$)|data:)/i;
const BOILER = /(leia (mais|tamb[eé]m)|compartilh|cookies?\b|publicidade|assine\b|assinante|newsletter|todos os direitos|siga (a|o|nos)|clique (aqui|para)|veja (mais|tamb[eé]m)|receba (as|nossas)|pol[ií]tica de privacidade|termos de uso|copyright|©|advertisement|subscribe|sign up|follow us|read more|baixe o app|whatsapp|telegram|fale conosco|\bfoto:|\bimagem:|reprodu[cç][aã]o)/i;
const imgKey = u => u.replace(/[?#].*$/, "").replace(/[-_]?\d{2,4}x\d{2,4}/, "").replace(/^https?:\/\/(www\.)?/, "");
const host = u => { try{ return new URL(u).hostname.replace(/^www\./, ""); }catch(e){ return ""; } };
const ytId = u => (String(u).match(/(?:youtube\.com\/(?:embed\/|watch\?v=)|youtu\.be\/)([\w-]{11})/) || [])[1] || "";

function pickImages(list, base){
  const seen = new Set(), out = [];
  for (const raw of list){
    const u = abs(raw, base); if (!u || !/^https?:/.test(u) || BAD_IMG.test(u)) continue;
    const k = imgKey(u); if (seen.has(k)) continue; seen.add(k); out.push(u);
    if (out.length >= 12) break;
  }
  return out;
}
function cleanText(lines){
  const out = []; const seen = new Set();
  for (let l of lines){
    l = clip(l, 1200); if (l.length < 50 || l.split(" ").length < 8 || BOILER.test(l)) continue;
    const k = l.slice(0, 50); if (seen.has(k)) continue; seen.add(k); out.push(l);
  }
  return out.join("\n\n").slice(0, 9000);
}

/* ---------- leitura de HTML (AllOrigins ou página inteira) ---------- */
P.parseHtml = function(html, url){
  const doc = new DOMParser().parseFromString(html, "text/html");
  const meta = (...names) => { for (const n of names){ const e = doc.querySelector(`meta[property="${n}"],meta[name="${n}"]`); const v = e && e.getAttribute("content"); if (v && v.trim()) return v.trim(); } return ""; };
  let ld = {};
  const flat = []; const walk = o => { if (!o) return; if (Array.isArray(o)) return o.forEach(walk); if (typeof o === "object"){ flat.push(o); if (o["@graph"]) walk(o["@graph"]); } };
  doc.querySelectorAll('script[type="application/ld+json"]').forEach(s => { try{ walk(JSON.parse(s.textContent)); }catch(e){} });
  ld = flat.find(o => /(News|Blog)?Article|Report/i.test([].concat(o["@type"] || []).join(" "))) || {};
  const ldImg = [].concat(ld.image || []).map(i => typeof i === "string" ? i : (i && i.url) || "").filter(Boolean);
  const author = (() => { const a = [].concat(ld.author || []); const n = a.map(x => typeof x === "string" ? x : x && x.name).filter(Boolean).join(", "); return n || meta("author", "article:author"); })();
  doc.querySelectorAll("script,style,nav,aside,footer,form,noscript,header,iframe[src*=ads]").forEach(e => e.remove());
  const root = doc.querySelector("article") || doc.querySelector("main") || doc.querySelector('[itemprop="articleBody"]') || doc.body;
  let text = "";
  if (ld.articleBody && String(ld.articleBody).length > 400) text = cleanText(String(ld.articleBody).split(/\n+/));
  if (text.length < 300) text = cleanText([...root.querySelectorAll("p, h2, li")].map(e => e.textContent));
  const imgs = [meta("og:image", "og:image:url", "twitter:image"), ...ldImg];
  root.querySelectorAll("img").forEach(i => {
    const w = +(i.getAttribute("width") || 0); if (w && w < 200) return;
    const ss = i.getAttribute("srcset"); const best = ss ? ss.split(",").map(x => x.trim().split(/\s+/)).sort((a, b) => parseInt(b[1] || 0) - parseInt(a[1] || 0))[0][0] : "";
    imgs.push(best || i.getAttribute("data-src") || i.getAttribute("data-lazy-src") || i.getAttribute("src") || "");
  });
  const vids = [];
  doc.querySelectorAll("iframe[src],video[src],video source[src]").forEach(e => { const u = abs(e.getAttribute("src"), url); const id = ytId(u); if (id) vids.push({url:"https://www.youtube.com/watch?v=" + id, thumb:`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}); else if (/vimeo\.com|\.mp4(\?|$)/.test(u)) vids.push({url:u, thumb:""}); });
  const ogv = meta("og:video", "og:video:url"); if (ogv) vids.push({url:ogv, thumb:""});
  return {title:clip(ld.headline || meta("og:title", "twitter:title") || doc.title, 220), desc:clip(ld.description || meta("og:description", "description", "twitter:description"), 400),
    site:clip(meta("og:site_name") || host(url), 60), author:clip(author, 120), date:ld.datePublished || meta("article:published_time", "date", "pubdate") || "",
    images:pickImages(imgs.filter(Boolean), url), videos:vids.filter((v, i, a) => a.findIndex(x => x.url === v.url) === i).slice(0, 4), text};
};
/* ---------- leitura do Jina (markdown) ---------- */
P.parseJina = function(j, url){
  const d = j && j.data ? j.data : j || {}; const md = String(d.content || "");
  const imgs = [...md.matchAll(/!\[[^\]]*\]\((https?:[^)\s]+)/g)].map(m => m[1]);
  if (d.images && typeof d.images === "object") imgs.push(...Object.values(d.images).map(v => typeof v === "string" ? v : v && v.src).filter(Boolean));
  const vids = []; [...md.matchAll(/https?:\/\/(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([\w-]{11})/g)].forEach(m => { if (!vids.some(v => v.url.includes(m[1]))) vids.push({url:"https://www.youtube.com/watch?v=" + m[1], thumb:`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`}); });
  const lines = md.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1").replace(/^[#>*\-\s]+/gm, "").split(/\n+/);
  return {title:clip(d.title, 220), desc:clip(d.description, 400), site:host(url), author:"", date:d.publishedTime || "", images:pickImages(imgs, url), videos:vids.slice(0, 4), text:cleanText(lines)};
};

/* ---------- links do Google Notícias: descobrir a matéria de verdade ---------- */
P.resolve = async function(u){
  const m = String(u).match(/news\.google\.com\/(?:rss\/)?(?:articles|read)\/([^?/#]+)/); if (!m) return u;
  const id = m[1];
  try{ /* formato antigo: o endereço está dentro do código */
    const b = atob(id.replace(/-/g, "+").replace(/_/g, "/")); const i = b.indexOf("http");
    if (i > 0 && i < 8){ const hit = b.slice(i).match(/^https?:\/\/[\x21-\x7e]+/); if (hit) return hit[0]; }
  }catch(e){}
  try{ /* formato novo: pergunta ao próprio Google */
    const page = await M.get(`https://news.google.com/rss/articles/${id}`, {type:"text", prefer:"proxy", timeout:15000});
    const sg = (page.match(/data-n-a-sg="([^"]+)"/) || [])[1], ts = (page.match(/data-n-a-ts="([^"]+)"/) || [])[1];
    if (!sg || !ts) throw new Error("sem assinatura");
    const inner = JSON.stringify(["garturlreq", [["X","X",["X","X"],null,null,1,1,"US:en",null,1,null,null,null,null,null,0,1],"X","X",1,[1,1,1],1,1,null,0,0,null,0], id, +ts, sg]);
    const body = "f.req=" + encodeURIComponent(JSON.stringify([[["Fbv4je", inner, null, "generic"]]]));
    const r = await fetch("/px/gnews/_/DotsSplashUi/data/batchexecute", {method:"POST", headers:{"content-type":"application/x-www-form-urlencoded;charset=UTF-8"}, body});
    const txt = await r.text(); const j = JSON.parse(txt.split("\n\n")[1]); const url = JSON.parse(j[0][2])[1];
    if (/^https?:/.test(url)) return url;
  }catch(e){}
  return u;
};

/* ---------- puxar uma página ---------- */
const better = (a, b) => ({title:a.title || b.title, desc:a.desc || b.desc, site:a.site || b.site, author:a.author || b.author, date:a.date || b.date,
  images:a.images.length >= b.images.length ? a.images : b.images, videos:a.videos.length ? a.videos : b.videos, text:(a.text || "").length >= (b.text || "").length ? a.text : b.text});
/* página de bloqueio ou captcha em vez da matéria */
const BLOCKED = /(automated queries|unusual traffic|not a robot|captcha|enable javascript|access denied|just a moment|checking your browser|we can't process your request|cloudflare)/i;
const isGoogle = u => /(^|\.)(news\.)?google\.[a-z.]+$/.test(host(u));
const BLOCKED_TITLE = /^(just a moment|access denied|attention required|sorry\.\.\.|robot check|403|404|error|google news$)/i;
/* só conta como bloqueada quando é página do Google, título de erro, ou texto curtíssimo com aviso de bloqueio */
P.bad = p => !!p && !p.err && (isGoogle(p.url || "") || BLOCKED_TITLE.test(String(p.title || "").trim()) || ((p.len || 0) < 350 && BLOCKED.test((p.text || "") + " " + (p.title || ""))));
/* link do Google que não deu para abrir: acha o mesmo título numa fonte com endereço direto (GDELT) */
P.byTitle = async function(title, domain){
  const t = String(title || "").replace(/\s+[-–|]\s+[^-–|]{2,40}$/, "").trim(); if (t.length < 20) return null;
  const got = await M.bingNews(`"${t.replace(/"/g, "")}"`, 60);
  const w = new Set(words(t)); const sim = a => { const v = words(a.title); return v.length && v.filter(x => w.has(x)).length / Math.max(w.size, 1) >= 0.6; };
  const dm = String(domain || "").replace(/^www\./, "");
  return got.find(a => sim(a) && dm && (a.domain.includes(dm) || dm.includes(a.domain))) || got.find(sim) || null;
};
P.one = async function(url, hint){
  let real = await P.resolve(url); let got = null, errs = [];
  hint = hint || {};
  if (isGoogle(real)){ try{ const h = await P.byTitle(hint.title, hint.domain); real = h ? h.url : ""; if (h){ hint.desc = hint.desc || h.desc; hint.img = hint.img || h.img; } }catch(e){ errs.push("busca pelo título: " + e.message); }
    if (!real) throw new Error("o Google Notícias escondeu o endereço da matéria e não achei o mesmo título em outra fonte; cole o endereço direto da matéria no campo abaixo"); }
  const add = r => { got = got ? better(got, r) : r; };
  try{ add(P.parseJina(await M.get("https://r.jina.ai/" + real.replace(/^https?:\/\//, ""), {headers:{"Accept":"application/json", "X-With-Images-Summary":"true", "X-Return-Format":"markdown"}, timeout:40000}), real)); }catch(e){ errs.push("leitor 1: " + e.message); }
  if (!got || got.text.length < 300 || !got.images.length){
    try{ add(P.parseHtml(await M.get("https://api.allorigins.win/raw?url=" + encodeURIComponent(real), {type:"text", timeout:30000}), real)); }catch(e){ errs.push("leitor 2: " + e.message); }
  }
  if (!got || (!got.title && !got.images.length)){
    try{ const j = await M.get("https://api.microlink.io/?url=" + encodeURIComponent(real), {timeout:25000}); const d = j.data || {};
      add({title:clip(d.title, 220), desc:clip(d.description, 400), site:d.publisher || host(real), author:d.author || "", date:d.date || "", images:pickImages([d.image && d.image.url].filter(Boolean), real), videos:[], text:""}); }catch(e){ errs.push("leitor 3: " + e.message); }
  }
  let out = got ? {...got, url:real, at:Date.now(), len:got.text.length} : null;
  const dead = !out || (!out.title && !out.text && !out.images.length) || P.bad(out);
  if (dead){
    /* não deu para ler a página inteira: fica ao menos o resumo e a foto que a busca de notícias trouxe */
    if (hint.desc && hint.desc.length > 40) return {title:clip(hint.title, 220), desc:clip(hint.desc, 400), site:host(real), author:"", date:hint.t ? new Date(hint.t).toISOString() : "", images:hint.img ? [hint.img] : [], videos:[], text:hint.desc, url:real, at:Date.now(), len:hint.desc.length, partial:true};
    throw new Error(got && P.bad(out) ? "a página bloqueou a leitura automática" : (errs.join("; ") || "não consegui ler a página"));
  }
  if (hint.img && !out.images.length) out.images = [hint.img];
  return out;
};
/* puxa todas as provas ainda não lidas, duas por vez */
P.all = async function(c, onStep, force){
  const todo = (c.evidence || []).filter(x => x.url && /^https?:/.test(x.url) && (force || !x.pull || P.bad(x.pull) || (x.pull.err && Date.now() - x.pull.at > 10 * 60e3)));
  let done = 0, i = 0;
  const worker = async () => {
    while (i < todo.length){
      const x = todo[i++];
      try{ x.pull = await P.one(x.url, {title:x.label, domain:((x.note || "").match(/\(([\w-]+(?:\.[\w-]+)+)\)/) || [])[1], desc:x.desc, img:x.img, t:x.at}); }catch(e){ x.pull = {err:e.message, at:Date.now()}; }
      done++; onStep && onStep(done, todo.length, x);
      await new Promise(r => setTimeout(r, 2500));
    }
  };
  await worker();
  return todo.length;
};

/* ---------- resumo detalhado, montado só do que foi lido ---------- */
const STOPW = new Set("para como mais sobre apos entre contra desde pelo pela pelos pelas esta este isso essa esse seus suas dele dela eles elas uma uns umas com sem por que nao sim mas foi sao sera ser tem the and for with from that this have what will after about into over uma tambem ainda quando onde esta estao estava seu sua dos das nos nas ele ela foram havia segundo disse afirmou ontem hoje anos ano dia dias".split(" "));
const words = s => (norm(s).match(/[\p{L}\p{N}]{4,}/gu) || []).filter(w => !STOPW.has(w));
const sentences = t => String(t || "").split(/\n+/).flatMap(p => p.split(/(?<=[.!?])\s+(?=[A-ZÀ-Ú"“])/)).map(s => s.trim()).filter(s => s.length >= 40 && s.length <= 320 && !BOILER.test(s));
/* relevância: o que entra no resumo, galeria, linha do tempo, quadro e lugares precisa falar do tema do caso */
const strip = t => String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
P.topic = c => { const kw = [...new Set(strip([c.title, c.incident && c.incident.name, ...(c.claims || []).map(k => k.text)].join(" ")).split(/[^a-z0-9]+/).filter(w => w.length > 3 && !(M.GENERIC && M.GENERIC.has && M.GENERIC.has(w))))];
  const hit = t => { t = strip(t); return kw.filter(w => t.includes(w)).length; }; return {kw, hit}; };
P.relevant = c => {
  const T = P.topic(c), docs = [], out = [], seen = new Set();
  (c.evidence || []).forEach(x => { const p = x.pull; if (!x.url || (p && !p.err && P.bad(p))) return;
    const tk = strip(p && p.title || x.label).slice(0, 60); if (tk && seen.has(tk)) return; seen.add(tk);
    if (!p || p.err || !p.text || T.kw.length < 2){ docs.push({x, p:p && !p.err ? p : null, sents:[], topical:strip((p && p.title) || x.label)}); return; }
    const all = sentences(p.text), top = all.filter(s => T.hit(s) >= 1);
    const titleHit = T.hit((p.title || "") + " " + (p.desc || "")) >= 1, dense = top.length >= 4 && top.length / Math.max(all.length, 1) >= 0.2;
    if (!(titleHit || dense)){ out.push({x, p, why:"não fala do tema (página de listagem, agregador ou outro assunto)"}); return; }
    docs.push({x, p, sents:top, topical:strip(top.join(" ") + " " + (p.title || ""))}); });
  return {docs, out, T};
};
P.digest = function(c){
  const R = P.relevant(c), T = R.T;
  const docs = R.docs.filter(d => d.p && (d.p.text || d.p.title)).map(d => ({x:d.x, p:d.p, d:Date.parse(d.p.date) || d.x.at || 0, top:d.sents}));
  if (!docs.length) return null;
  const df = {}; docs.forEach(o => new Set(words(o.p.title + " " + o.p.text)).forEach(w => df[w] = (df[w] || 0) + 1));
  const pool = [];
  docs.forEach((o, di) => sentences(o.p.text).forEach((s, si) => { const ws = words(s); if (ws.length < 5 || !(T.kw.length < 2 || T.hit(s) >= 1)) return;
    const sc = ws.reduce((a, w) => a + (df[w] || 0), 0) / Math.sqrt(ws.length) + (si < 3 ? 2 : 0) + (/\d/.test(s) ? 0.8 : 0) - (si > 12 ? 1 : 0);
    pool.push({s, sc, di, si, ws:new Set(ws)}); }));
  pool.sort((a, b) => b.sc - a.sc);
  const pick = [];
  for (const q of pool){ if (pick.length >= 9) break;
    if (pick.some(p => { const inter = [...q.ws].filter(w => p.ws.has(w)).length; return inter / Math.min(q.ws.size, p.ws.size) > 0.55; })) continue; pick.push(q); }
  pick.sort((a, b) => docs[a.di].d - docs[b.di].d || a.si - b.si);
  const ent = {};
  docs.forEach((o, di) => { const seen = new Set(); ((o.top.length ? o.top.join(" ") : o.p.text).match(/[A-ZÀ-Ú][\p{L}]+(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][\p{L}]+)+/gu) || []).forEach(e => { e = e.trim(); if (seen.has(e)) return; seen.add(e); (ent[e] = ent[e] || {n:0, docs:new Set()}); ent[e].n++; ent[e].docs.add(di); }); });
  const people = Object.entries(ent).filter(([, v]) => v.docs.size >= Math.min(2, docs.length)).sort((a, b) => b[1].docs.size - a[1].docs.size || b[1].n - a[1].n).slice(0, 10).map(([e, v]) => ({e, n:v.docs.size}));
  const nums = []; const nseen = new Set();
  docs.forEach(o => (o.top.length ? o.top : []).forEach(s => { const m = s.match(/(R\$|US\$|€)\s?\d[\d.,]*\s?(bilh[\p{L}]*|bi\b|milh[\p{L}]*|mil\b|mi\b)?|\d[\d.,]*\s?(%|milh[\p{L}]*|mil\b|pessoas|mulheres|vítimas|presos|casos|brasileiras|mandados|anos)/iu); if (m && !nseen.has(m[0].toLowerCase())){ nseen.add(m[0].toLowerCase()); nums.push({n:m[0].trim(), s:clip(s, 200), site:o.p.site || host(o.p.url)}); } }));
  const quotes = [];
  docs.forEach(o => (o.top.join(" ").match(/[“"][^”"]{45,240}[”"]/g) || []).slice(0, 2).forEach(q => { if (!quotes.some(x => x.q === q)) quotes.push({q, site:o.p.site || host(o.p.url)}); }));
  const byVeh = docs.slice().sort((a, b) => a.d - b.d).map(o => ({site:o.p.site || host(o.p.url), title:o.p.title, date:o.p.date ? Date.parse(o.p.date) : null, lead:clip(sentences(o.p.text)[0] || o.p.desc, 240), url:o.p.url || o.x.url}));
  return {n:docs.length, read:(c.evidence || []).filter(x => x.url).length, happened:pick.map(p => ({s:p.s, site:docs[p.di].p.site || host(docs[p.di].p.url), url:docs[p.di].p.url || docs[p.di].x.url})), people, nums:nums.slice(0, 8), quotes:quotes.slice(0, 5), byVeh};
};
const JUNK = /logo|icon|avatar|sprite|favicon|gravatar|whatsapp|placeholder|\.svg|banner|pixel|blank|thumb-default|default-|\/ads?\//i;
P.gallery = c => { const seen = new Set(), out = []; P.relevant(c).docs.forEach(d => { const p = d.p, x = d.x; if (!p) return; let n = 0;
    (p.images || []).forEach(u => { if (n >= 3 || JUNK.test(u)) return; const k = imgKey(u); if (seen.has(k)) return; seen.add(k); n++; out.push({u, site:p.site || host(p.url || x.url), title:p.title || x.label, url:p.url || x.url}); });
    (p.videos || []).slice(0, 1).forEach(v => { const k = v.url; if (seen.has(k)) return; seen.add(k); out.push({u:v.thumb, video:v.url, site:p.site || host(p.url || x.url), title:p.title || x.label, url:p.url || x.url}); }); }); return out; };

/* ---------- resumo com IA (opcional, chave do próprio usuário), a partir dos textos lidos ---------- */
P.aiBrief = async function(c){
  const key = M.aiKey && M.aiKey(); if (!key) throw new Error("sem chave");
  const docs = (c.evidence || []).filter(x => x.pull && !x.pull.err && !P.bad(x.pull) && x.pull.text).slice(0, 14);
  if (!docs.length) throw new Error("ainda não há texto lido");
  const body = docs.map((x, i) => `### Fonte ${i + 1}: ${x.pull.site || host(x.pull.url)} · ${x.pull.date || "sem data"}\nTítulo: ${x.pull.title}\n${x.pull.text.slice(0, 2600)}`).join("\n\n");
  const prompt = `Você é um analista de fontes abertas. Escreva em português do Brasil, para um leitor leigo, um dossiê sobre "${c.title}" usando SOMENTE os textos das fontes abaixo. Não invente nada; indique entre parênteses a fonte (ex.: "Fonte 2"). Se as fontes divergirem, diga onde.
Formato exato (texto simples, sem JSON), com estes títulos em linhas começando por "## ":
## Resumo (2 a 3 parágrafos curtos: o que aconteceu, quem, onde, quando)
## Linha do tempo (itens com "- " em ordem cronológica)
## Quem são os envolvidos ("- Nome: papel")
## Números e fatos concretos ("- ")
## Onde as fontes divergem ou se contradizem ("- ", ou "Nenhuma divergência clara")
## O que ainda falta apurar ("- ")

${body}`;
  const r = await fetch("https://api.anthropic.com/v1/messages", {method:"POST", headers:{"x-api-key":key, "anthropic-version":"2023-06-01", "content-type":"application/json", "anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:"claude-haiku-5-5", max_tokens:1800, messages:[{role:"user", content:prompt}]})});
  if (r.status === 401) throw new Error("a chave da API foi recusada");
  if (!r.ok) throw new Error("a API respondeu " + r.status);
  const j = await r.json(); const txt = (j.content || []).map(x => x.text || "").join("").trim();
  if (!txt) throw new Error("resposta vazia");
  return {text:txt, at:Date.now(), n:docs.length};
};
})();
