/* Ferramentas extras: metadados de qualquer arquivo, link e e-mail, empresa, lugar/coordenadas e decodificador.
   Tudo roda no navegador; só CNPJ, CEP, DDD, banco, endereço e DNS consultam fontes públicas. */
(function(){
"use strict";
const {esc, $} = M;
const linkBtns = arr => arr.map(([n,u]) => `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("");
const kv = rows => `<dl class="kv">${rows.filter(r => r[1] != null && r[1] !== "").map(([k,v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const sec = (t, rows, note) => { const k = kv(rows); return k.includes("<dt>") ? `<div class="card" style="margin-top:12px"><h2>${esc(t)}</h2>${k}${note ? `<p class="note" style="margin:8px 0 0">${note}</p>` : ""}</div>` : ""; };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join("");
const fdt = d => { if (d == null || d === "") return ""; const x = d instanceof Date ? d : new Date(d); return isNaN(x) ? String(d) : x.toLocaleString("pt-BR"); };
const dec = (b, enc = "latin1") => new TextDecoder(enc).decode(b);

/* =========================================================== METADADOS */
const MAXN = 300 * 1048576;
function magic(u){
  const s = (a, b) => String.fromCharCode(...u.slice(a, b));
  if (s(0,4) === "%PDF") return "PDF";
  if (u[0] === 0xFF && u[1] === 0xD8) return "JPEG";
  if (s(1,4) === "PNG") return "PNG";
  if (s(0,3) === "GIF") return "GIF";
  if (s(0,4) === "RIFF" && s(8,12) === "WEBP") return "WebP";
  if (s(0,4) === "RIFF" && s(8,12) === "WAVE") return "WAV";
  if (u[0] === 0x50 && u[1] === 0x4B) return "ZIP (inclui Word, Excel, PowerPoint, ODF)";
  if (s(0,3) === "ID3" || (u[0] === 0xFF && (u[1] & 0xE0) === 0xE0)) return "MP3";
  if (s(4,8) === "ftyp") return "MP4/MOV/M4A/HEIC";
  if (u[0] === 0xD0 && u[1] === 0xCF && u[2] === 0x11) return "Office antigo (OLE: .doc, .xls, .ppt)";
  if (s(0,4) === "OggS") return "Ogg";
  if (s(0,4) === "fLaC") return "FLAC";
  if (s(0,2) === "MZ") return "Executável Windows";
  if (s(1,4) === "ELF") return "Executável Linux";
  if (s(0,2) === "BM") return "BMP";
  if (u[0] === 0x49 && u[1] === 0x49 || u[0] === 0x4D && u[1] === 0x4D) return "TIFF";
  const t = s(0, 5).trim(); if (t.startsWith("<?xml") || t.startsWith("<")) return "XML/HTML";
  return "";
}
function pdfDate(s){ const m = /^D:(\d{4})(\d\d)?(\d\d)?(\d\d)?(\d\d)?(\d\d)?/.exec(s || ""); return m ? `${m[3] || "01"}/${m[2] || "01"}/${m[1]} ${m[4] || "00"}:${m[5] || "00"}:${m[6] || "00"}` : s; }
function pdfStr(raw){
  if (raw.startsWith("\xFE\xFF")){ let o = ""; for (let i = 2; i + 1 < raw.length; i += 2) o += String.fromCharCode(raw.charCodeAt(i) << 8 | raw.charCodeAt(i + 1)); return o; }
  return raw.replace(/\\([()\\])/g, "$1").replace(/\\n/g, " ");
}
function pdfInfo(txt){
  const o = {};
  for (const k of ["Title","Author","Subject","Keywords","Creator","Producer","CreationDate","ModDate"]){
    let m = new RegExp("/" + k + "\\s*\\(((?:\\\\.|[^\\\\)])*)\\)").exec(txt);
    if (m) o[k] = pdfStr(m[1]);
    else if ((m = new RegExp("/" + k + "\\s*<([0-9A-Fa-f]+)>").exec(txt))){ let r = ""; for (let i = 0; i < m[1].length; i += 2) r += String.fromCharCode(parseInt(m[1].substr(i, 2), 16)); o[k] = pdfStr(r); }
  }
  const x = t => { const m = new RegExp("<" + t + "[^>]*>([\\s\\S]*?)</" + t + ">").exec(txt); return m ? m[1].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() : ""; };
  o.xmpCreator = x("dc:creator"); o.xmpTool = x("xmp:CreatorTool"); o.xmpProducer = x("pdf:Producer"); o.xmpCreate = x("xmp:CreateDate"); o.xmpModify = x("xmp:ModifyDate"); o.xmpDoc = x("xmpMM:DocumentID");
  o.pages = (txt.match(/\/Type\s*\/Page[^s]/g) || []).length;
  o.enc = /\/Encrypt\b/.test(txt); o.js = /\/JavaScript|\/JS\b/.test(txt); o.launch = /\/Launch\b/.test(txt); o.embedded = (txt.match(/\/EmbeddedFile\b/g) || []).length;
  o.versions = (txt.match(/%%EOF/g) || []).length;
  return o;
}
async function inflate(u){ const s = new Blob([u]).stream().pipeThrough(new DecompressionStream("deflate-raw")); return await new Response(s).text(); }
async function unzip(buf, want){
  const dv = new DataView(buf); let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 66000); i--) if (dv.getUint32(i, true) === 0x06054b50){ e = i; break; }
  if (e < 0) return {names:[]};
  const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true); const out = {names:[]};
  for (let i = 0; i < n; i++){
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const meth = dv.getUint16(p + 10, true), csz = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), el = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), lo = dv.getUint32(p + 42, true);
    const name = dec(new Uint8Array(buf, p + 46, nl), "utf-8"); out.names.push(name);
    if (want.includes(name)){
      try{ const ln = dv.getUint16(lo + 26, true), le = dv.getUint16(lo + 28, true), data = new Uint8Array(buf, lo + 30 + ln + le, csz); out[name] = meth === 0 ? dec(data, "utf-8") : await inflate(data); }catch(err){}
    }
    p += 46 + nl + el + cl;
  }
  return out;
}
const xv = (doc, n) => { const e = doc.getElementsByTagNameNS("*", n)[0]; return e ? e.textContent.trim() : ""; };
function mp4Info(buf){
  const dv = new DataView(buf), o = {}; let p = 0;
  const walk = (start, end, depth) => {
    let q = start;
    while (q + 8 <= end){
      let size = dv.getUint32(q), type = dec(new Uint8Array(buf, q + 4, 4)), hl = 8;
      if (size === 1){ size = Number(dv.getBigUint64(q + 8)); hl = 16; } else if (size === 0) size = end - q;
      if (size < 8) break;
      if (type === "moov" || type === "udta" || type === "trak" || type === "mdia") walk(q + hl, Math.min(end, q + size), depth + 1);
      if (type === "mvhd" && !o.created){
        const v = dv.getUint8(q + hl), off = q + hl + 4, T = v === 1 ? Number(dv.getBigUint64(off)) : dv.getUint32(off), M2 = v === 1 ? Number(dv.getBigUint64(off + 8)) : dv.getUint32(off + 4);
        const ts = v === 1 ? dv.getUint32(off + 16) : dv.getUint32(off + 8), du = v === 1 ? Number(dv.getBigUint64(off + 20)) : dv.getUint32(off + 12);
        const base = Date.UTC(1904, 0, 1); o.created = T ? new Date(base + T * 1000) : null; o.modified = M2 ? new Date(base + M2 * 1000) : null; o.dur = ts ? du / ts : null;
      }
      q += size;
    }
  };
  try{ walk(0, buf.byteLength, 0); }catch(e){}
  return o;
}
function id3(buf){
  const u = new Uint8Array(buf); if (dec(u.slice(0, 3)) !== "ID3") return null;
  const ver = u[3], size = (u[6] << 21) | (u[7] << 14) | (u[8] << 7) | u[9], names = {TIT2:"Título", TPE1:"Artista", TALB:"Álbum", TDRC:"Ano", TYER:"Ano", TENC:"Codificado por", TSSE:"Software", TCOP:"Copyright", TPUB:"Editora", TPE2:"Artista do álbum", TCOM:"Compositor"};
  const o = {}; let p = 10; const end = Math.min(10 + size, u.length);
  while (p + 10 < end){
    const id = dec(u.slice(p, p + 4)); if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const sz = ver === 4 ? (u[p+4] << 21) | (u[p+5] << 14) | (u[p+6] << 7) | u[p+7] : (u[p+4] << 24 | u[p+5] << 16 | u[p+6] << 8 | u[p+7]);
    const body = u.slice(p + 10, p + 10 + sz);
    if (names[id] && body.length){ const e = body[0], b = body.slice(1); o[names[id]] = (e === 1 || e === 2 ? dec(b, e === 2 ? "utf-16be" : "utf-16le") : e === 3 ? dec(b, "utf-8") : dec(b)).replace(/\0/g, "").replace(/^\uFEFF/, ""); }
    p += 10 + sz; if (sz <= 0) break;
  }
  return o;
}
function traces(txts){
  const out = {email:new Set(), url:new Set(), win:new Set(), nix:new Set(), ip:new Set()};
  for (const t of txts){
    (t.match(/[A-Za-z0-9._%+-]{2,}@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g) || []).forEach(x => out.email.add(x));
    (t.match(/https?:\/\/[^\s"'<>\\)\]\x00-\x1f]{6,120}/g) || []).forEach(x => out.url.add(x));
    (t.match(/[A-Za-z]:\\(?:Users|Documents and Settings)\\[^\\\s"'<>|\x00-\x1f]{2,}/g) || []).forEach(x => out.win.add(x));
    (t.match(/\/(?:Users|home)\/[A-Za-z0-9._-]{2,}/g) || []).forEach(x => out.nix.add(x));
    (t.match(/\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g) || []).forEach(x => { if (!/^(0\.|127\.|255\.)/.test(x) && x.split(".").some(n => +n > 9)) out.ip.add(x); });
  }
  return out;
}
async function inspect(f){
  const out = $("#md-out"); out.innerHTML = `<p class="note">Lendo ${esc(f.name)}…</p>`;
  if (f.size > MAXN){ out.innerHTML = `<p class="empty">Arquivo grande demais para ler no navegador (${(f.size/1048576).toFixed(0)} MB; limite de 300 MB).</p>`; return; }
  const buf = await f.arrayBuffer(), u = new Uint8Array(buf);
  let sha256 = "", sha1 = ""; try{ sha256 = hex(await crypto.subtle.digest("SHA-256", buf)); sha1 = hex(await crypto.subtle.digest("SHA-1", buf)); }catch(e){}
  const kind = magic(u), ext = (f.name.split(".").pop() || "").toLowerCase();
  const isImg = /JPEG|PNG|WebP|TIFF|GIF/.test(kind) || /heic|heif|avif/.test(ext);
  const isPdf = kind === "PDF", isZip = kind.startsWith("ZIP"), isMp4 = kind.startsWith("MP4"), isMp3 = kind === "MP3";
  const mism = (isPdf && ext !== "pdf") || (/JPEG/.test(kind) && !/jpe?g/.test(ext)) || (/PNG/.test(kind) && ext !== "png") || (isZip && /^(pdf|jpe?g|png|gif|mp4|mp3|txt)$/.test(ext));
  let html = sec("Arquivo", [
    ["Nome", esc(f.name)], ["Tamanho", f.size.toLocaleString("pt-BR") + " bytes"], ["Tipo declarado", esc(f.type || "(vazio)")],
    ["Formato real (pelo conteúdo)", esc(kind || "não reconhecido") + (mism ? ` <span class="sev">· não bate com a extensão “.${esc(ext)}”</span>` : "")],
    ["Última modificação (no seu computador)", esc(fdt(f.lastModified))], ["SHA-256", `<span class="mono">${esc(sha256)}</span>`], ["SHA-1", `<span class="mono">${esc(sha1)}</span>`]
  ]);
  const notes = []; let traceTxt = [];
  const head = dec(u.slice(0, Math.min(u.length, 6e6))), tail = u.length > 6e6 ? dec(u.slice(-2e6)) : "";
  traceTxt = [head + "\n" + tail];
  let gps = null;
  if (isImg){
    let ex = null; try{ ex = await exifr.parse(f, {tiff:true, exif:true, gps:true, iptc:true, xmp:true}); }catch(e){}
    if (ex){
      gps = ex.latitude != null ? {lat:ex.latitude, lng:ex.longitude} : null;
      const edited = ex.Software && /photoshop|lightroom|gimp|snapseed|canva|picsart|facetune|affinity/i.test(ex.Software);
      html += sec("Foto (EXIF)", [["Capturada em", esc(fdt(ex.DateTimeOriginal || ex.CreateDate))], ["Alterada em", esc(fdt(ex.ModifyDate))], ["Fuso", esc(ex.OffsetTimeOriginal)],
        ["Câmera", esc([ex.Make, ex.Model].filter(Boolean).join(" "))], ["Lente", esc(ex.LensModel)], ["Software", ex.Software ? esc(ex.Software) + (edited ? ` <span class="sev">· editor de imagem</span>` : "") : ""],
        ["Dimensões", ex.ExifImageWidth ? `${ex.ExifImageWidth} × ${ex.ExifImageHeight}` : ""], ["GPS", gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)}` : ""], ["Altitude", ex.GPSAltitude != null ? Math.round(ex.GPSAltitude) + " m" : ""],
        ["Autor / direitos", esc([ex.Artist, ex.Copyright, ex.Creator].filter(Boolean).join(" · "))], ["Descrição", esc(ex.ImageDescription || ex.description || "")], ["Número de série do corpo", esc(ex.BodySerialNumber || ex.SerialNumber || "")]]);
    } else notes.push("A imagem não traz EXIF. É normal em arquivos repassados por WhatsApp e redes sociais; isso não prova manipulação.");
  }
  if (isPdf){
    const o = pdfInfo(head + tail);
    html += sec("PDF", [["Título", esc(o.Title)], ["Autor", esc(o.Author || o.xmpCreator)], ["Assunto", esc(o.Subject)], ["Palavras-chave", esc(o.Keywords)], ["Criado com", esc(o.Creator || o.xmpTool)], ["Gerado por", esc(o.Producer || o.xmpProducer)],
      ["Criado em", esc(pdfDate(o.CreationDate) || o.xmpCreate)], ["Alterado em", esc(pdfDate(o.ModDate) || o.xmpModify)], ["ID do documento", esc(o.xmpDoc)], ["Páginas (estimativa)", o.pages || ""],
      ["Versões salvas (%%EOF)", o.versions > 1 ? `${o.versions} <span class="sev">· foi editado e salvo mais de uma vez</span>` : o.versions],
      ["Alertas", [o.enc && "criptografado", o.js && "contém JavaScript", o.launch && "tem ação de executar programa", o.embedded && `${o.embedded} arquivo(s) embutido(s)`].filter(Boolean).join(" · ")]],
      "Se o PDF guarda os metadados em fluxos compactados, alguns campos podem não aparecer.");
  }
  if (isZip){
    const want = ["docProps/core.xml","docProps/app.xml","meta.xml","docProps/custom.xml","word/document.xml","word/comments.xml","xl/sharedStrings.xml","ppt/commentAuthors.xml"];
    const z = await unzip(buf, want), P = s => s ? new DOMParser().parseFromString(s, "text/xml") : null;
    const core = P(z["docProps/core.xml"]), app = P(z["docProps/app.xml"]), odf = P(z["meta.xml"]);
    if (core || app) html += sec("Documento Office", [["Título", esc(core && xv(core, "title"))], ["Assunto", esc(core && xv(core, "subject"))], ["Autor", esc(core && xv(core, "creator"))], ["Última alteração por", esc(core && xv(core, "lastModifiedBy"))],
      ["Criado em", esc(core && fdt(xv(core, "created")))], ["Alterado em", esc(core && fdt(xv(core, "modified")))], ["Última impressão", esc(core && fdt(xv(core, "lastPrinted")))], ["Revisão", esc(core && xv(core, "revision"))], ["Palavras-chave", esc(core && xv(core, "keywords"))], ["Comentários", esc(core && xv(core, "description"))],
      ["Programa", esc(app && [xv(app, "Application"), xv(app, "AppVersion")].filter(Boolean).join(" "))], ["Empresa", esc(app && xv(app, "Company"))], ["Gerente", esc(app && xv(app, "Manager"))], ["Tempo de edição (min)", esc(app && xv(app, "TotalTime"))], ["Modelo", esc(app && xv(app, "Template"))], ["Páginas / palavras", esc(app && [xv(app, "Pages"), xv(app, "Words")].filter(Boolean).join(" / "))]]);
    if (odf) html += sec("Documento OpenDocument", [["Título", esc(xv(odf, "title"))], ["Criado por", esc(xv(odf, "initial-creator"))], ["Alterado por", esc(xv(odf, "creator"))], ["Criado em", esc(fdt(xv(odf, "creation-date")))], ["Alterado em", esc(fdt(xv(odf, "date")))], ["Programa", esc(xv(odf, "generator"))], ["Ciclos de edição", esc(xv(odf, "editing-cycles"))]]);
    const body = ["word/document.xml","word/comments.xml","xl/sharedStrings.xml","ppt/commentAuthors.xml"].map(n => z[n] || "").join("\n");
    if (body){
      traceTxt.push(body.replace(/<[^>]+>/g, " "));
      const au = [...new Set([...body.matchAll(/(?:w:author|name)="([^"]{2,60})"/g)].map(m => m[1]))].slice(0, 12);
      if (au.length) html += sec("Autores de alterações e comentários", [["Nomes encontrados", esc(au.join(" · "))]], "Quem aparece nas alterações rastreadas e nos comentários do documento.");
    }
    const inner = z.names.filter(n => /media\/|embeddings\/|thumbnail|vbaProject|externalLinks|customXml|macros/i.test(n));
    if (inner.length) html += `<div class="card" style="margin-top:12px"><h2>Dentro do arquivo</h2><p class="note" style="margin:0 0 6px">Imagens e objetos embutidos (arraste uma imagem para a aba Imagem para ver o EXIF dela). Macros (vbaProject) merecem cuidado.</p><div class="subs">${inner.slice(0, 80).map(n => esc(n)).join("<br>")}</div></div>`;
    if (!core && !app && !odf) notes.push(`Arquivo ZIP comum com ${z.names.length} item(ns).`);
  }
  if (isMp4){
    const o = mp4Info(buf), gm = /\xA9xyz[\s\S]{0,8}?([+-]\d+\.\d+)([+-]\d+\.\d+)/.exec(head + tail);
    if (gm) gps = {lat:+gm[1], lng:+gm[2]};
    const hints = [...new Set((head + tail).match(/Lavf[\d.]+|HandBrake[\w .]*|iPhone[\w ]{0,14}|Android[\w .]{0,14}|GoPro[\w ]{0,10}|DJI[\w ]{0,10}|Adobe Premiere[\w .]*|Final Cut[\w .]*|CapCut|FFmpeg[\w .]*/g) || [])].slice(0, 8);
    html += sec("Vídeo / áudio (MP4, MOV, M4A)", [["Criado em (relógio do aparelho, UTC)", esc(fdt(o.created))], ["Alterado em", esc(fdt(o.modified))], ["Duração", o.dur ? o.dur.toFixed(1) + " s" : ""], ["GPS", gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)}` : ""], ["Pistas de aparelho ou programa", esc(hints.join(" · "))]],
      "Datas de 1904 ou ausentes indicam que o arquivo foi reprocessado. Redes sociais costumam apagar esses dados.");
  }
  if (isMp3){ const t = id3(buf); if (t && Object.keys(t).length) html += sec("Áudio (ID3)", Object.entries(t).map(([k, v]) => [k, esc(v)])); }
  /* rastros no conteúdo */
  const utf16 = u.length < 8e6 ? dec(u.slice(0, Math.min(u.length - (u.length % 2), 4e6)), "utf-16le") : "";
  const T = traces([head + "\n" + tail, utf16, ...traceTxt.slice(1)]);
  const tl = (s, n) => [...s].slice(0, n).map(esc).join("<br>");
  const tr = [["E-mails", tl(T.email, 12)], ["Endereços web", tl(T.url, 12)], ["Caminhos do Windows (revelam nome de usuário)", tl(T.win, 8)], ["Caminhos Mac/Linux", tl(T.nix, 8)], ["Endereços IP", tl(T.ip, 8)]];
  html += sec("Rastros encontrados no conteúdo", tr, "Texto solto dentro do arquivo: caminhos como C:\\Users\\Nome mostram quem criou ou onde foi salvo.");
  html += `${notes.length ? `<p class="note" style="margin-top:10px">${notes.map(esc).join(" ")}</p>` : ""}<div class="links" style="margin-top:12px">${linkBtns([...(gps ? [["Ver no mapa", `https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lng}#map=17/${gps.lat}/${gps.lng}`]] : []), ...(sha256 ? [["Hash no VirusTotal", `https://www.virustotal.com/gui/file/${sha256}`]] : [])])}</div><div id="md-at"></div>
    <p class="note" style="margin-top:10px">Metadados podem ser apagados ou forjados: ausência não prova nada e presença não prova autoria. O arquivo não sai do seu navegador.</p>`;
  out.innerHTML = html;
  M.attachUI($("#md-at"), () => ({kind:"arquivo", label:f.name, hash:sha256, note:[kind, gps && `GPS ${gps.lat.toFixed(5)},${gps.lng.toFixed(5)}`].filter(Boolean).join(" · ")}));
}
(function(){
  const d = $("#mddrop"), i = $("#mdfile");
  ["dragenter","dragover"].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.add("over"); }));
  ["dragleave","drop"].forEach(ev => d.addEventListener(ev, e => { e.preventDefault(); d.classList.remove("over"); }));
  d.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) inspect(f).catch(er => { $("#md-out").innerHTML = `<p class="empty">Não consegui ler: ${esc(er.message)}</p>`; }); });
  i.addEventListener("change", () => { if (i.files[0]) inspect(i.files[0]).catch(er => { $("#md-out").innerHTML = `<p class="empty">Não consegui ler: ${esc(er.message)}</p>`; }); });
})();

/* =========================================================== LINK E E-MAIL */
const TRACK = /^(utm_[a-z]+|fbclid|gclid|dclid|msclkid|igshid|igsh|mc_cid|mc_eid|_hsenc|_hsmi|ref|ref_src|ref_url|si|feature|s_cid|yclid|twclid|ttclid|wbraid|gbraid|spm|share|ved|ei)$/i;
const SHORT = /^(bit\.ly|t\.co|tinyurl\.com|cutt\.ly|goo\.gl|is\.gd|ow\.ly|buff\.ly|lnkd\.in|rebrand\.ly|shorturl\.at|t\.ly|rb\.gy|tiny\.cc|bl\.ink|wa\.me|youtu\.be|fb\.me|amzn\.to|l\.instagram\.com|l\.facebook\.com)$/i;
function goDomain(h){ location.hash = "#dominio"; $("#dom").value = h; $("#f-dom").requestSubmit(); }
async function doh(name, type){ try{ const j = await M.get(`https://dns.google/resolve?name=${encodeURIComponent(name)}&type=${type}`, {timeout:12000}); return (j.Answer || []).map(a => a.data); }catch(e){ return null; } }
async function linkMail(q){
  const out = $("#lk-out"); q = q.trim(); if (!q) return;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)){
    const [local, dom] = q.split("@"); out.innerHTML = `<p class="note">Consultando o DNS de ${esc(dom)}…</p>`;
    const [mx, txt, dm] = await Promise.all([doh(dom, "MX"), doh(dom, "TXT"), doh("_dmarc." + dom, "TXT")]);
    const spf = (txt || []).filter(t => /v=spf1/i.test(t)), dmarc = (dm || []).filter(t => /v=DMARC1/i.test(t));
    const mxs = (mx || []).map(x => x.replace(/^\d+\s+/, "").replace(/\.$/, ""));
    const prov = mxs.some(m => /google|gmail/i.test(m)) ? "Google Workspace / Gmail" : mxs.some(m => /outlook|protection\.outlook|hotmail/i.test(m)) ? "Microsoft 365 / Outlook" : mxs.some(m => /zoho/i.test(m)) ? "Zoho" : mxs.some(m => /proton/i.test(m)) ? "Proton" : mxs.some(m => /yahoo/i.test(m)) ? "Yahoo" : mxs.some(m => /locaweb|umbler|hostgator|kinghost|uol/i.test(m)) ? "hospedagem brasileira" : "";
    const free = /^(gmail|hotmail|outlook|yahoo|live|icloud|proton|protonmail|bol|uol|terra|ig)\./i.test(dom);
    out.innerHTML = sec("E-mail", [["Endereço", esc(q)], ["Usuário", esc(local)], ["Domínio", esc(dom)], ["Tipo", free ? "serviço gratuito (qualquer pessoa pode criar)" : "domínio próprio (empresa, órgão ou pessoa)"],
      ["Recebe e-mail (MX)", mx == null ? "não consegui consultar" : mxs.length ? esc(mxs.join(", ")) : `<span class="sev">sem servidor de e-mail configurado</span>`], ["Provedor provável", esc(prov)], ["SPF", spf.length ? esc(spf[0].slice(0, 160)) : (txt == null ? "" : "não encontrado")], ["DMARC", dmarc.length ? esc(dmarc[0].slice(0, 160)) : (dm == null ? "" : "não encontrado")]],
      "Isto mostra a estrutura do domínio, não se a caixa existe nem quem é o dono. Sem SPF e DMARC, o domínio é mais fácil de falsificar.")
      + `<div class="links" style="margin-top:12px"><button class="btn small primary" type="button" id="lk-dom">Investigar o domínio ${esc(dom)}</button></div>`;
    $("#lk-dom").onclick = () => goDomain(dom); return;
  }
  let u; try{ u = new URL(/^[a-z]+:\/\//i.test(q) ? q : "https://" + q); }catch(e){ out.innerHTML = `<p class="empty">Não entendi “${esc(q)}”. Cole um link (https://…) ou um e-mail.</p>`; return; }
  const host = u.hostname, params = [...u.searchParams.entries()];
  const clean = new URL(u); [...clean.searchParams.keys()].forEach(k => { if (TRACK.test(k)) clean.searchParams.delete(k); });
  const inner = params.filter(([k, v]) => /^https?:\/\//i.test(v)).map(([k, v]) => v);
  const idn = host.split(".").some(l => l.startsWith("xn--")), nonAscii = /[^\x00-\x7f]/.test(host);
  const flags = [SHORT.test(host) && "encurtador ou redirecionador: o destino real está escondido", idn && "domínio com caracteres especiais (punycode): pode imitar outro site", nonAscii && "tem letras fora do alfabeto comum", /@/.test(u.username + u.password) || u.username ? "tem usuário antes do domínio (truque comum de golpe)" : "", /^\d+\.\d+\.\d+\.\d+$/.test(host) && "usa número de IP em vez de nome", u.protocol === "http:" && "sem HTTPS", inner.length && "carrega outro link dentro dos parâmetros"].filter(Boolean);
  const enc = encodeURIComponent(u.href);
  out.innerHTML = sec("Link", [["Endereço completo", `<span class="mono">${esc(u.href)}</span>`], ["Protocolo", esc(u.protocol.replace(":", ""))], ["Domínio", esc(host)], ["Caminho", esc(decodeURIComponent(u.pathname))], ["Âncora", esc(u.hash)], ["Pontos de atenção", flags.length ? `<span class="sev">${flags.map(esc).join("<br>")}</span>` : "nenhum sinal óbvio"]])
    + (params.length ? `<div class="card" style="margin-top:12px"><h2>Parâmetros (${params.length})</h2>${kv(params.map(([k, v]) => [k, esc(v) + (TRACK.test(k) ? ` <span class="note">· rastreamento</span>` : "")]))}${clean.href !== u.href ? `<p class="note" style="margin:8px 0 4px">Link sem rastreadores:</p><div class="dork">${esc(clean.href)}</div>` : ""}</div>` : "")
    + (inner.length ? `<div class="card" style="margin-top:12px"><h2>Destino escondido nos parâmetros</h2>${inner.map(x => `<div class="dork" style="margin-bottom:6px">${esc(x)}</div>`).join("")}</div>` : "")
    + `<div class="links" style="margin-top:12px"><button class="btn small primary" type="button" id="lk-dom">Investigar o domínio ${esc(host)}</button>${linkBtns([["Wayback", `https://web.archive.org/web/*/${u.href}`], ["urlscan", `https://urlscan.io/search/#${encodeURIComponent('page.url:"' + u.href + '"')}`], ["VirusTotal", `https://www.virustotal.com/gui/search/${enc}`], ["Google: link", `https://www.google.com/search?q=${encodeURIComponent('"' + u.href + '"')}`]])}</div>
    <p class="note" style="margin-top:10px">A Clície não abre o link nem segue redirecionamentos: isso protege você. Para ver o destino de um encurtador com segurança, use o urlscan.</p>`;
  $("#lk-dom").onclick = () => goDomain(host);
}
$("#f-lk").addEventListener("submit", e => { e.preventDefault(); linkMail($("#lk").value); });

/* =========================================================== EMPRESA */
const onlyD = s => String(s || "").replace(/\D/g, "");
const money = v => v == null || v === "" ? "" : "R$ " + Number(v).toLocaleString("pt-BR", {minimumFractionDigits:2});
$("#f-cnpj").addEventListener("submit", async e => {
  e.preventDefault(); const c = onlyD($("#cnpj").value), out = $("#cnpj-out");
  if (c.length !== 14){ out.innerHTML = `<p class="empty">O CNPJ tem 14 números.</p>`; return; }
  out.innerHTML = `<p class="note">Consultando…</p>`;
  try{
    const j = await M.get(`https://brasilapi.com.br/api/cnpj/v1/${c}`, {timeout:20000});
    const ad = [j.descricao_tipo_de_logradouro, j.logradouro, j.numero, j.complemento, j.bairro, `${j.municipio}/${j.uf}`, j.cep].filter(Boolean).join(", ");
    out.innerHTML = sec("Empresa", [["Razão social", esc(j.razao_social)], ["Nome fantasia", esc(j.nome_fantasia)], ["Situação", esc(j.descricao_situacao_cadastral) + (j.data_situacao_cadastral ? " desde " + esc(j.data_situacao_cadastral) : "")], ["Abertura", esc(j.data_inicio_atividade)], ["Natureza jurídica", esc(j.natureza_juridica)], ["Porte", esc(j.porte || j.descricao_porte)], ["Capital social", esc(money(j.capital_social))],
      ["Atividade principal", esc(j.cnae_fiscal_descricao)], ["Endereço", esc(ad)], ["Telefone", esc(j.ddd_telefone_1)], ["E-mail", esc(j.email)], ["Opção pelo Simples", j.opcao_pelo_simples == null ? "" : j.opcao_pelo_simples ? "sim" : "não"], ["MEI", j.opcao_pelo_mei == null ? "" : j.opcao_pelo_mei ? "sim" : "não"]])
      + `<div class="links" style="margin-top:12px">${linkBtns([["Portal da Transparência", `https://portaldatransparencia.gov.br/pessoa-juridica/${c}`], ["Sanções (CEIS/CNEP)", `https://portaldatransparencia.gov.br/sancoes/consulta?cadastro=1&cpfCnpj=${c}`], ["Receita Federal", "https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp"], ["Diário Oficial (Querido Diário)", `https://queridodiario.ok.org.br/pesquisa?termo=${c}`], ["Google", `https://www.google.com/search?q=${encodeURIComponent('"' + c.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") + '"')}`]])}</div><div id="cnpj-at"></div>
      <p class="note" style="margin-top:10px">Dados públicos de empresas. Se for MEI, o CNPJ pode ser de uma pessoa física: use com cuidado e não para perseguir ninguém.</p>`;
    M.attachUI($("#cnpj-at"), () => ({kind:"empresa", label:`${j.razao_social} (${c})`, url:`https://portaldatransparencia.gov.br/pessoa-juridica/${c}`, note:`${j.descricao_situacao_cadastral || ""} · ${j.municipio}/${j.uf}`}));
  }catch(er){ out.innerHTML = `<p class="empty">Não consegui consultar (${esc(er.message)}). Confira o número ou tente de novo.</p>`; }
});
$("#f-bank").addEventListener("submit", async e => {
  e.preventDefault(); const c = onlyD($("#bank").value), out = $("#bank-out"); if (!c) return; out.innerHTML = `<p class="note">Consultando…</p>`;
  try{ const j = await M.get(`https://brasilapi.com.br/api/banks/v1/${+c}`, {timeout:15000}); out.innerHTML = kv([["Banco", esc(j.fullName || j.name)], ["Código", esc(j.code)], ["ISPB", esc(j.ispb)]]); }
  catch(er){ out.innerHTML = `<p class="empty">Código não encontrado.</p>`; }
});

/* =========================================================== LUGAR */
const mapLinks = (la, lo) => linkBtns([["OpenStreetMap", `https://www.openstreetmap.org/?mlat=${la}&mlon=${lo}#map=17/${la}/${lo}`], ["Google Maps", `https://www.google.com/maps?q=${la},${lo}`], ["Street View", `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${la},${lo}`], ["Google Earth", `https://earth.google.com/web/@${la},${lo},0a,1500d,35y,0h,0t,0r`], ["Imagem de satélite (EO Browser)", `https://apps.sentinel-hub.com/eo-browser/?zoom=14&lat=${la}&lng=${lo}`], ["Mapillary", `https://www.mapillary.com/app/?lat=${la}&lng=${lo}&z=17`], ["Sol e sombras", `https://www.suncalc.org/#/${la},${lo},17/`]]);
$("#f-cep").addEventListener("submit", async e => {
  e.preventDefault(); const c = onlyD($("#cep").value), out = $("#cep-out");
  if (c.length !== 8){ out.innerHTML = `<p class="empty">O CEP tem 8 números.</p>`; return; }
  out.innerHTML = `<p class="note">Consultando…</p>`;
  try{
    const j = await M.get(`https://brasilapi.com.br/api/cep/v2/${c}`, {timeout:20000}), co = j.location && j.location.coordinates;
    const la = co && co.latitude, lo = co && co.longitude;
    out.innerHTML = kv([["CEP", esc(j.cep)], ["Rua", esc(j.street)], ["Bairro", esc(j.neighborhood)], ["Cidade", esc(j.city + "/" + j.state)], ["Coordenadas", la ? `${(+la).toFixed(6)}, ${(+lo).toFixed(6)}` : "não informadas"]]) + (la ? `<div class="links" style="margin-top:10px">${mapLinks(la, lo)}</div>` : `<p class="note">Sem coordenadas para este CEP. Use a busca por endereço abaixo.</p>`);
  }catch(er){ out.innerHTML = `<p class="empty">CEP não encontrado.</p>`; }
});
$("#f-end").addEventListener("submit", async e => {
  e.preventDefault(); const q = $("#end").value.trim(), out = $("#end-out"); if (!q) return; out.innerHTML = `<p class="note">Buscando…</p>`;
  try{
    const j = await M.get(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&addressdetails=0&q=${encodeURIComponent(q)}`, {timeout:20000});
    out.innerHTML = j.length ? j.map(r => `<div class="card" style="margin-bottom:8px"><b>${esc(r.display_name)}</b><br><span class="note">${(+r.lat).toFixed(6)}, ${(+r.lon).toFixed(6)} · ${esc(r.type || "")}</span><div class="links" style="margin-top:8px">${mapLinks(r.lat, r.lon)}</div></div>`).join("") : `<p class="empty">Nada encontrado.</p>`;
  }catch(er){ out.innerHTML = `<p class="empty">A busca não respondeu (${esc(er.message)}).</p>`; }
});
function parseCoord(s){
  s = s.trim().replace(/[,;]/g, " ").replace(/\s+/g, " ");
  let m = /^(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)$/.exec(s); if (m) return [+m[1], +m[2]];
  const re = /(\d+(?:\.\d+)?)\s*[°º ]\s*(?:(\d+(?:\.\d+)?)\s*['′ ]\s*)?(?:(\d+(?:\.\d+)?)\s*(?:"|″|'')?\s*)?([NSLEOW])/gi, r = [];
  let x; while ((x = re.exec(s))){ let v = +x[1] + (x[2] ? +x[2] / 60 : 0) + (x[3] ? +x[3] / 3600 : 0); if (/[SOW]/i.test(x[4])) v = -v; r.push([v, x[4].toUpperCase()]); }
  if (r.length === 2) return /[NS]/.test(r[0][1]) ? [r[0][0], r[1][0]] : [r[1][0], r[0][0]];
  return null;
}
const dms = (v, p, n) => { const a = Math.abs(v), d = Math.floor(a), mi = Math.floor((a - d) * 60), se = ((a - d) * 60 - mi) * 60; return `${d}°${String(mi).padStart(2, "0")}'${se.toFixed(2).padStart(5, "0")}" ${v >= 0 ? p : n}`; };
$("#f-co").addEventListener("submit", e => {
  e.preventDefault(); const c = parseCoord($("#co").value), out = $("#co-out");
  if (!c || Math.abs(c[0]) > 90 || Math.abs(c[1]) > 180){ out.innerHTML = `<p class="empty">Não entendi. Exemplos: -16.6869, -49.2648 ou 16°41'12"S 49°15'53"W.</p>`; return; }
  const [la, lo] = c;
  out.innerHTML = kv([["Decimal", `${la.toFixed(6)}, ${lo.toFixed(6)}`], ["Graus, minutos, segundos", `${dms(la, "N", "S")}  ${dms(lo, "L", "O")}`]]) + `<div class="links" style="margin-top:10px">${mapLinks(la, lo)}</div>`;
});
$("#f-ddd").addEventListener("submit", async e => {
  e.preventDefault(); const c = onlyD($("#ddd").value), out = $("#ddd-out"); if (c.length !== 2) { out.innerHTML = `<p class="empty">O DDD tem 2 números.</p>`; return; } out.innerHTML = `<p class="note">Consultando…</p>`;
  try{ const j = await M.get(`https://brasilapi.com.br/api/ddd/v1/${c}`, {timeout:15000}); out.innerHTML = kv([["Estado", esc(j.state)], ["Cidades (" + j.cities.length + ")", esc(j.cities.slice(0, 14).join(", ") + (j.cities.length > 14 ? "…" : ""))]]); }
  catch(er){ out.innerHTML = `<p class="empty">DDD não encontrado.</p>`; }
});

/* =========================================================== DECODIFICAR */
const D1 = {tw:1288834974657n, dc:1420070400000n, ig:1314220021721n};
const plaus = ms => ms > Date.UTC(2000, 0, 1) && ms < Date.now() + 864e5;
const showT = ms => { const d = new Date(Number(ms)); return d.toLocaleString("pt-BR", {timeZone:"America/Sao_Paulo"}) + " (Brasília) · " + d.toISOString().replace("T", " ").slice(0, 19) + " UTC"; };
function decodeAny(raw){
  const s = raw.trim(), rows = [];
  if (!s) return rows;
  if (/^\d{9,20}$/.test(s)){
    const n = BigInt(s), L = s.length, c = [];
    if (L === 10) c.push(["Unix (segundos)", Number(n) * 1000]);
    if (L === 13) c.push(["Unix (milissegundos)", Number(n)]);
    if (L === 16) c.push(["Unix (microssegundos)", Number(n / 1000n)]);
    if (L === 17) c.push(["Chrome/WebKit (µs desde 1601)", Number(n / 1000n) - 11644473600000]);
    if (L === 18) c.push(["Windows FILETIME (100 ns desde 1601)", Number(n / 10000n) - 11644473600000]);
    if (L >= 17 && L <= 19){
      c.push(["ID do X/Twitter (snowflake)", Number((n >> 22n) + D1.tw)], ["ID do Discord (snowflake)", Number((n >> 22n) + D1.dc)], ["ID do Instagram (aproximado)", Number((n >> 23n) + D1.ig)]);
    }
    if (L === 15 || L === 16 || L === 17) c.push(["ID do Facebook / Instagram (aprox., primeiros dígitos ≈ não é data)", null]);
    c.filter(x => x[1] != null && plaus(x[1])).forEach(([k, ms]) => rows.push([k, esc(showT(ms))]));
    if (!rows.length) rows.push(["Data", "nenhum formato conhecido dá uma data plausível (entre 2000 e hoje) para este número"]);
    rows.push(["Em outras bases", `hex ${esc(n.toString(16))} · binário ${esc(n.toString(2).slice(0, 64))}${n.toString(2).length > 64 ? "…" : ""}`]);
    return rows;
  }
  const mu = /^([0-9a-f]{8})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{4})-([0-9a-f]{12})$/i.exec(s);
  if (mu){
    const ver = parseInt(mu[3][0], 16); rows.push(["UUID versão", ver]);
    if (ver === 1){ const t = (BigInt("0x" + mu[3].slice(1) + mu[2] + mu[1]) - 122192928000000000n) / 10000n; rows.push(["Data do UUID v1", esc(showT(Number(t)))], ["Identificador do aparelho (nó)", esc(mu[5])]); }
    if (ver === 7){ rows.push(["Data do UUID v7", esc(showT(parseInt(mu[1] + mu[2], 16)))]); }
    return rows;
  }
  if (/^\d{4}-\d\d-\d\d/.test(s) && !isNaN(Date.parse(s))){ const d = new Date(s); rows.push(["Unix (segundos)", Math.floor(d / 1000)], ["Unix (milissegundos)", d.getTime()], ["UTC", esc(d.toISOString())]); return rows; }
  /* texto: tenta as codificações comuns */
  const printable = t => t && t.length >= 2 && /^[\x09\x0a\x0d\x20-\x7e\u00a0-\u024f]+$/.test(t);
  const tryB = (k, f) => { try{ const t = f(); if (printable(t) && t !== s) rows.push([k, `<span class="mono">${esc(t.slice(0, 600))}</span>`]); }catch(e){} };
  const b64 = s.replace(/-/g, "+").replace(/_/g, "/").replace(/\s/g, "");
  if (/^[A-Za-z0-9+/]+={0,2}$/.test(b64) && b64.length >= 8) tryB("Base64", () => decodeURIComponent(escape(atob(b64 + "=".repeat((4 - b64.length % 4) % 4)))));
  if (/%[0-9a-f]{2}/i.test(s)) tryB("URL (porcentagem)", () => decodeURIComponent(s));
  if (/^(?:[0-9a-f]{2}[\s:]?){3,}$/i.test(s)) tryB("Hexadecimal", () => s.replace(/[\s:]/g, "").match(/../g).map(h => String.fromCharCode(parseInt(h, 16))).join(""));
  if (/^[01\s]{16,}$/.test(s)) tryB("Binário", () => s.replace(/\s/g, "").match(/.{8}/g).map(b => String.fromCharCode(parseInt(b, 2))).join(""));
  if (/&(#\d+|#x[0-9a-f]+|[a-z]+);/i.test(s)) tryB("Entidades HTML", () => { const x = document.createElement("textarea"); x.innerHTML = s; return x.value; });
  if (/[a-z]/i.test(s)) tryB("ROT13", () => s.replace(/[a-z]/gi, c => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26)));
  if (/^eyJ[\w-]+\.eyJ[\w-]+\.[\w-]*$/.test(s)){ try{ const p = x => JSON.parse(decodeURIComponent(escape(atob(x.replace(/-/g, "+").replace(/_/g, "/"))))); const h = p(s.split(".")[0]), b = p(s.split(".")[1]); rows.push(["Token JWT (cabeçalho)", `<span class="mono">${esc(JSON.stringify(h))}</span>`], ["Token JWT (conteúdo)", `<span class="mono">${esc(JSON.stringify(b))}</span>`]); ["iat","exp","nbf"].forEach(k => { if (b[k]) rows.push([k === "iat" ? "Emitido em" : k === "exp" ? "Expira em" : "Válido a partir de", esc(showT(b[k] * 1000))]); }); }catch(e){} }
  rows.push(["Tamanho", `${s.length} caracteres`]);
  return rows;
}
$("#f-dc").addEventListener("submit", e => {
  e.preventDefault(); const rows = decodeAny($("#dc").value);
  $("#dc-out").innerHTML = rows.length ? kv(rows) + `<p class="note" style="margin-top:8px">Cada linha é uma possibilidade: confirme qual faz sentido pelo contexto de onde o dado veio.</p>` : "";
});
})();
