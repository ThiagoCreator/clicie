/* Limpador de metadados: remove EXIF/XMP/IPTC e afins de fotos, PDF e documentos do Office/LibreOffice,
   tudo dentro do navegador (o arquivo nunca sai do aparelho). */
(function(){
"use strict";
const C = window.MetaClean = {};
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const u8 = b => b instanceof Uint8Array ? b : new Uint8Array(b);
const cat = parts => { const n = parts.reduce((a, p) => a + p.length, 0), o = new Uint8Array(n); let i = 0; parts.forEach(p => { o.set(p, i); i += p.length; }); return o; };
const ascii = (b, s, e) => { let t = ""; for (let i = s; i < e && i < b.length; i++) t += String.fromCharCode(b[i]); return t; };
const sizeF = n => n > 1048576 ? (n / 1048576).toFixed(2) + " MB" : Math.max(1, Math.round(n / 1024)) + " KB";

/* ---------- EXIF (só leitura, para mostrar o que existe) ---------- */
function readExif(b, t0){ /* t0 = início do TIFF */
  const out = {}; if (t0 + 8 > b.length) return out;
  const le = b[t0] === 0x49, dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const g16 = o => dv.getUint16(o, le), g32 = o => dv.getUint32(o, le);
  const T = {0x010F:"Fabricante", 0x0110:"Modelo", 0x0131:"Programa", 0x0132:"Data de edição", 0x013B:"Autor", 0x8298:"Direitos autorais", 0x010E:"Descrição", 0x9003:"Data da foto", 0xA430:"Dono da câmera", 0xA431:"Nº de série do corpo", 0xA434:"Lente", 0xA435:"Nº de série da lente", 0x9286:"Comentário do usuário", 0xC62F:"Nº de série da câmera"};
  const str = (o, n) => ascii(b, o, o + n).replace(/\0.*$/, "").trim();
  function ifd(off, kind, depth){ if (depth > 3 || off < 8 || t0 + off + 2 > b.length) return; const n = g16(t0 + off);
    for (let i = 0; i < n && i < 200; i++){ const e = t0 + off + 2 + i * 12; if (e + 12 > b.length) break; const tag = g16(e), type = g16(e + 2), cnt = g32(e + 4), vo = (type === 2 && cnt <= 4) ? e + 8 : t0 + g32(e + 8);
      if (kind === "gps"){ if (tag === 2 || tag === 4){ const v = []; for (let k = 0; k < 3; k++){ const a = vo + k * 8; if (a + 8 > b.length) return; v.push(g32(a) / (g32(a + 4) || 1)); } out["_" + tag] = v[0] + v[1] / 60 + v[2] / 3600; } else if (tag === 1 || tag === 3) out["_" + tag] = String.fromCharCode(b[e + 8]); continue; }
      if (tag === 0x8769){ ifd(g32(e + 8), "exif", depth + 1); continue; } if (tag === 0x8825){ ifd(g32(e + 8), "gps", depth + 1); continue; }
      if (tag === 0x0112){ out.Orientation = g16(e + 8); continue; }
      if (T[tag] && type === 2 && vo + cnt <= b.length){ const v = str(vo, cnt); if (v) out[T[tag]] = v; } }
  }
  try{ ifd(le ? dv.getUint32(t0 + 4, true) : dv.getUint32(t0 + 4, false), "ifd0", 0); }catch(e){}
  if (out._2 != null && out._4 != null){ const la = out._2 * (out._1 === "S" ? -1 : 1), lo = out._4 * (out._3 === "W" ? -1 : 1); out.GPS = la.toFixed(6) + ", " + lo.toFixed(6); }
  delete out._1; delete out._2; delete out._3; delete out._4; return out;
}

/* ---------- JPEG ---------- */
function jpegParse(b){
  if (b[0] !== 0xFF || b[1] !== 0xD8) throw new Error("não é um JPEG válido");
  const segs = []; let i = 2;
  while (i < b.length){
    if (b[i] !== 0xFF){ i++; continue; }
    let m = b[i + 1]; if (m === 0xFF){ i++; continue; }
    if (m === 0xD9){ segs.push({m, s:i, e:i + 2}); break; }
    if (m === 0xDA){ segs.push({m, s:i, e:b.length, scan:true}); break; }
    if ((m >= 0xD0 && m <= 0xD7) || m === 0x01 || m === 0xD8){ segs.push({m, s:i, e:i + 2}); i += 2; continue; }
    const len = (b[i + 2] << 8) | b[i + 3]; segs.push({m, s:i, e:i + 2 + len, d:i + 4}); i += 2 + len;
  }
  return segs;
}
function jpegFound(b){
  const found = []; let orient = 1;
  for (const g of jpegParse(b)){ if (g.scan) break; const id = ascii(b, g.d, g.d + 30);
    if (g.m === 0xE1 && id.startsWith("Exif\0\0")){ const x = readExif(b, g.d + 6); for (const k in x){ if (k === "Orientation"){ orient = x[k]; continue; } found.push({k, v:x[k], sens:k === "GPS" || /série|Dono|Autor/.test(k)}); } if (Object.keys(x).some(k => k !== "Orientation")) found.push({k:"Bloco EXIF", v:sizeF(g.e - g.s)}); }
    else if (g.m === 0xE1 && id.startsWith("http://ns.adobe.com/xap")) found.push({k:"XMP (Adobe)", v:sizeF(g.e - g.s) + ": pode ter autor, histórico de edição e programa"});
    else if (g.m === 0xED) found.push({k:"IPTC/Photoshop", v:sizeF(g.e - g.s) + ": legendas, créditos, palavras-chave"});
    else if (g.m === 0xFE) found.push({k:"Comentário", v:ascii(b, g.d, Math.min(g.e, g.d + 120)).trim()});
    else if (g.m === 0xE2 && id.startsWith("MPF")) found.push({k:"Imagem múltipla (MPF)", v:"fotos extras embutidas"});
    else if (g.m >= 0xE3 && g.m <= 0xEF && g.m !== 0xEE) found.push({k:"Bloco de aplicativo", v:"APP" + (g.m - 0xE0) + ", " + sizeF(g.e - g.s)}); }
  return {found, orient};
}
function jpegClean(b, noOrient){
  const segs = jpegParse(b), out = [new Uint8Array([0xFF, 0xD8])]; let orient = 1;
  for (const g of segs){ if (g.scan){ out.push(b.subarray(g.s)); break; } const id = ascii(b, g.d || 0, (g.d || 0) + 30);
    if (g.m === 0xE1 && id.startsWith("Exif\0\0")){ try{ orient = readExif(b, g.d + 6).Orientation || 1; }catch(e){} continue; }
    const keep = g.m === 0xE0 || g.m === 0xEE || (g.m === 0xE2 && id.startsWith("ICC_PROFILE")) || !(g.m === 0xE1 || g.m === 0xFE || (g.m >= 0xE2 && g.m <= 0xEF) || (g.m >= 0xE0 && g.m <= 0xEF));
    if (keep){ out.push(b.subarray(g.s, g.e)); } }
  if (!noOrient && orient > 1 && orient <= 8){ /* mantém só a rotação, para a foto não ficar de lado */
    const tiff = new Uint8Array([0x4D,0x4D,0,0x2A,0,0,0,8, 0,1, 0x01,0x12, 0,3, 0,0,0,1, 0,orient,0,0, 0,0,0,0]), body = cat([new TextEncoder().encode("Exif\0\0"), tiff]), len = body.length + 2;
    const seg = cat([new Uint8Array([0xFF, 0xE1, len >> 8, len & 255]), body]); out.splice(1, 0, seg); }
  return cat(out);
}

/* ---------- PNG ---------- */
const PNG_KEEP = new Set(["IHDR","PLTE","IDAT","IEND","tRNS","gAMA","cHRM","sRGB","iCCP","sBIT","bKGD","pHYs","acTL","fcTL","fdAT","cICP","mDCV","cLLI"]);
function pngChunks(b){ const sig = [137,80,78,71,13,10,26,10]; if (!sig.every((v, i) => b[i] === v)) throw new Error("não é um PNG válido");
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), cs = []; let i = 8;
  while (i + 12 <= b.length){ const len = dv.getUint32(i), type = ascii(b, i + 4, i + 8); cs.push({type, s:i, e:i + 12 + len, d:i + 8, len}); i += 12 + len; if (type === "IEND") break; } return cs; }
function pngFound(b){ const found = [];
  for (const c of pngChunks(b)){ if (PNG_KEEP.has(c.type)) continue;
    if (c.type === "tEXt"){ const t = ascii(b, c.d, c.d + c.len), z = t.indexOf("\0"); found.push({k:"Texto: " + t.slice(0, z), v:t.slice(z + 1, z + 120)}); }
    else if (c.type === "iTXt" || c.type === "zTXt"){ const t = ascii(b, c.d, c.d + Math.min(c.len, 40)), z = t.indexOf("\0"); found.push({k:(c.type === "iTXt" ? "Texto/XMP: " : "Texto: ") + t.slice(0, z), v:sizeF(c.len)}); }
    else if (c.type === "eXIf") found.push({k:"EXIF", v:sizeF(c.len), sens:true});
    else if (c.type === "tIME") found.push({k:"Data de modificação", v:(b[c.d] << 8 | b[c.d + 1]) + "-" + String(b[c.d + 2]).padStart(2, "0") + "-" + String(b[c.d + 3]).padStart(2, "0")});
    else found.push({k:"Bloco " + c.type, v:sizeF(c.len)}); }
  return {found}; }
function pngClean(b){ return cat([b.subarray(0, 8), ...pngChunks(b).filter(c => PNG_KEEP.has(c.type)).map(c => b.subarray(c.s, c.e))]); }

/* ---------- WebP ---------- */
function webpChunks(b){ if (ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 12) !== "WEBP") throw new Error("não é um WebP válido");
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength), cs = []; let i = 12;
  while (i + 8 <= b.length){ const len = dv.getUint32(i + 4, true), type = ascii(b, i, i + 4), pad = len & 1; cs.push({type, s:i, e:Math.min(b.length, i + 8 + len + pad), len}); i += 8 + len + pad; } return cs; }
function webpFound(b){ const found = []; for (const c of webpChunks(b)){ if (c.type === "EXIF") found.push({k:"EXIF", v:sizeF(c.len), sens:true}); if (c.type === "XMP ") found.push({k:"XMP", v:sizeF(c.len)}); } return {found}; }
function webpClean(b){ const cs = webpChunks(b).filter(c => c.type !== "EXIF" && c.type !== "XMP ").map(c => { let d = b.slice(c.s, c.e); if (c.type === "VP8X") d[8] &= ~(0x08 | 0x04); return d; });
  const body = cat(cs), out = new Uint8Array(12 + body.length), dv = new DataView(out.buffer); out.set(new TextEncoder().encode("RIFF"), 0); dv.setUint32(4, 4 + body.length, true); out.set(new TextEncoder().encode("WEBP"), 8); out.set(body, 12); return out; }

/* ---------- GIF (comentários e XMP) ---------- */
function gifWalk(b, cb){ if (ascii(b, 0, 3) !== "GIF") throw new Error("não é um GIF válido"); const packed = b[10]; let i = 13; if (packed & 0x80) i += 3 * (1 << ((packed & 7) + 1)); const parts = [b.subarray(0, i)], found = [];
  const skipSub = j => { while (j < b.length && b[j] !== 0) j += b[j] + 1; return j + 1; };
  while (i < b.length){ const t = b[i];
    if (t === 0x3B){ parts.push(b.subarray(i, i + 1)); break; }
    if (t === 0x21){ const label = b[i + 1]; const j = skipSub(i + 2);
      if (label === 0xFE){ found.push({k:"Comentário", v:ascii(b, i + 3, i + 3 + Math.min(b[i + 2], 80))}); }
      else if (label === 0xFF){ const app = ascii(b, i + 3, i + 3 + 11); if (!/^NETSCAPE|^ANIMEXTS/.test(app)){ found.push({k:"Extensão de aplicativo", v:app.trim()}); } else parts.push(b.subarray(i, j)); }
      else parts.push(b.subarray(i, j)); i = j; continue; }
    if (t === 0x2C){ let j = i + 10; if (b[i + 9] & 0x80) j += 3 * (1 << ((b[i + 9] & 7) + 1)); j++; j = skipSub(j); parts.push(b.subarray(i, j)); i = j; continue; }
    i++; }
  return {found, parts}; }

/* ---------- PDF ---------- */
async function pdfLib(){ if (!window.PDFLib) await M.loadScript("vendor/pdf-lib.min.js").catch(() => {}); if (!window.PDFLib) throw new Error("biblioteca de PDF não carregou (abra o site com internet uma vez)"); return window.PDFLib; }
async function pdfFound(b){
  const {PDFDocument, PDFName, PDFString, PDFHexString} = await pdfLib(); const found = [];
  const doc = await PDFDocument.load(b, {updateMetadata:false, ignoreEncryption:false});
  const info = doc.context.lookup(doc.context.trailerInfo.Info);
  if (info && info.entries) for (const [k, v] of info.entries()){ let t = ""; try{ t = v.decodeText ? v.decodeText() : String(v); }catch(e){ t = String(v); } if (String(t).trim()) found.push({k:"Info: " + String(k).replace(/^\//, ""), v:String(t).slice(0, 120), sens:/Author|Creator|Producer|Title/.test(String(k))}); }
  if (doc.catalog.has(PDFName.of("Metadata"))) found.push({k:"XMP", v:"metadados em XML (autor, programa, histórico)"});
  let xm = 0, imgm = 0; for (const [, o] of doc.context.enumerateIndirectObjects()){ const d = o && (o.dict || (o.get ? o : null)); if (!d || !d.has) continue; if (d.has(PDFName.of("Metadata")) && o !== doc.catalog) xm++; if (o.getContents && /DCT/.test(String(d.get(PDFName.of("Filter")) || ""))){ try{ const bb = o.getContents(); if (jpegFound(bb).found.length) imgm++; }catch(e){} } }
  if (xm) found.push({k:"XMP em páginas/imagens", v:xm + " bloco(s)"}); if (imgm) found.push({k:"Metadados dentro de imagens JPEG do PDF", v:imgm + " imagem(ns)"});
  let ann = 0; doc.getPages().forEach(p => { const a = p.node.Annots && p.node.Annots(); if (a) ann += a.size(); }); if (ann) found.push({k:"Anotações/comentários", v:ann + " (podem ter nome do autor: este limpador não remove)"});
  if (doc.catalog.has(PDFName.of("Names"))) found.push({k:"Nomes/anexos", v:"pode haver arquivos anexados"});
  return {found};
}
async function pdfClean(b){
  const L = await pdfLib(), {PDFDocument, PDFName, PDFDict, PDFRawStream, PDFNumber, PDFArray} = L;
  const doc = await PDFDocument.load(b, {updateMetadata:false});
  const ctx = doc.context, info = ctx.lookup(ctx.trailerInfo.Info);
  if (info && info.entries){ for (const [k] of [...info.entries()]) info.delete(k); }
  const MD = PDFName.of("Metadata"), PI = PDFName.of("PieceInfo"), FL = PDFName.of("Filter");
  const isDct = f => { if (!f) return false; if (f instanceof PDFArray) return f.asArray().some(isDct); return f.toString() === "/DCTDecode" || f.toString() === "/DCT"; };
  for (const [ref, obj] of [...ctx.enumerateIndirectObjects()]){
    const dict = obj instanceof PDFDict ? obj : (obj && obj.dict instanceof PDFDict ? obj.dict : null); if (!dict) continue;
    if (dict.has(MD)) dict.delete(MD);   /* XMP no catálogo, nas páginas e dentro de imagens */
    if (dict.has(PI)) dict.delete(PI);   /* dados privados do programa que gerou */
    if (obj instanceof PDFRawStream && isDct(dict.get(FL))){  /* JPEG embutido: tira EXIF/XMP de dentro da imagem */
      try{ const bytes = obj.getContents(), clean = jpegClean(bytes, true); if (clean.length < bytes.length){ dict.set(PDFName.of("Length"), PDFNumber.of(clean.length)); ctx.assign(ref, PDFRawStream.of(dict, clean)); } }catch(e){} }
  }
  /* os fluxos de XMP soltos continuariam gravados no arquivo mesmo sem referência: apaga de vez */
  const TY = PDFName.of("Type");
  for (const [ref, obj] of [...ctx.enumerateIndirectObjects()]){ const d = obj && obj.dict; if (d && d.has && d.get(TY) && String(d.get(TY)) === "/Metadata") ctx.delete(ref); }
  return await doc.save({useObjectStreams:false});
}

/* ---------- Office e OpenDocument (zip) ---------- */
const OFFICE = /\.(docx|xlsx|pptx|dotx|xltx|potx|docm|xlsm|pptm)$/i, ODF = /\.(odt|ods|odp|odg)$/i;
async function zipLib(){ if (!window.JSZip) await M.loadScript("vendor/jszip.min.js").catch(() => {}); if (!window.JSZip) throw new Error("biblioteca de zip não carregou"); return window.JSZip; }
const tagText = (xml, tag) => { const m = xml.match(new RegExp("<" + tag + "[^>]*>([^<]*)</" + tag + ">", "i")); return m ? m[1].trim() : ""; };
async function zipFound(b, name){
  const JSZip = await zipLib(); const z = await JSZip.loadAsync(b), found = [];
  if (OFFICE.test(name)){
    const core = z.file("docProps/core.xml") ? await z.file("docProps/core.xml").async("string") : "", app = z.file("docProps/app.xml") ? await z.file("docProps/app.xml").async("string") : "";
    [["dc:creator","Autor"],["cp:lastModifiedBy","Última modificação por"],["dc:title","Título"],["dc:subject","Assunto"],["cp:keywords","Palavras-chave"],["dc:description","Descrição"],["dcterms:created","Criado em"],["dcterms:modified","Modificado em"]].forEach(([t, k]) => { const v = tagText(core, t); if (v) found.push({k, v, sens:/Autor|Última/.test(k)}); });
    [["Application","Programa"],["Company","Empresa"],["Manager","Gerente"]].forEach(([t, k]) => { const v = tagText(app, t); if (v) found.push({k, v, sens:/Empresa|Gerente/.test(k)}); });
    if (z.file("docProps/custom.xml")) found.push({k:"Propriedades personalizadas", v:"docProps/custom.xml"});
    if (z.file("docProps/thumbnail.jpeg") || z.file("docProps/thumbnail.png")) found.push({k:"Miniatura", v:"prévia da primeira página (este limpador não remove)"});
    let rev = 0; for (const f of Object.keys(z.files).filter(n => /^(word|xl|ppt)\/.*\.xml$/.test(n))){ const x = await z.file(f).async("string"); rev += (x.match(/w:author="[^"]+"/g) || []).length; } if (rev) found.push({k:"Autores de revisões e comentários", v:rev + " marcas"});
  } else {
    const meta = z.file("meta.xml") ? await z.file("meta.xml").async("string") : "";
    [["meta:initial-creator","Criado por"],["dc:creator","Última modificação por"],["meta:creation-date","Criado em"],["dc:date","Modificado em"],["meta:generator","Programa"],["dc:title","Título"],["dc:subject","Assunto"],["meta:keyword","Palavras-chave"]].forEach(([t, k]) => { const v = tagText(meta, t); if (v) found.push({k, v, sens:/Criado por|Última/.test(k)}); });
    if (z.file("Thumbnails/thumbnail.png")) found.push({k:"Miniatura", v:"prévia (será removida)"});
  }
  return {found};
}
async function zipClean(b, name){
  const JSZip = await zipLib(); const z = await JSZip.loadAsync(b);
  if (OFFICE.test(name)){
    const NS = 'xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"';
    if (z.file("docProps/core.xml")) z.file("docProps/core.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><cp:coreProperties ${NS}></cp:coreProperties>`);
    if (z.file("docProps/app.xml")) z.file("docProps/app.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"></Properties>`);
    if (z.file("docProps/custom.xml")) z.file("docProps/custom.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/custom-properties"></Properties>`);
    for (const f of Object.keys(z.files).filter(n => /^(word|xl|ppt)\/.*\.xml$/.test(n))){ let x = await z.file(f).async("string"); const y = x.replace(/ w:author="[^"]*"/g, ' w:author="Autor"').replace(/ w:initials="[^"]*"/g, ""); if (y !== x) z.file(f, y); }
    return await z.generateAsync({type:"uint8array", compression:"DEFLATE"});
  }
  const mt = z.file("mimetype") ? await z.file("mimetype").async("string") : "";
  if (z.file("meta.xml")) z.file("meta.xml", `<?xml version="1.0" encoding="UTF-8"?><office:document-meta xmlns:office="urn:oasis:names:tc:opendocument:xmlns:office:1.0" xmlns:meta="urn:oasis:names:tc:opendocument:xmlns:meta:1.0" office:version="1.2"><office:meta/></office:document-meta>`);
  Object.keys(z.files).filter(n => n.startsWith("Thumbnails/") && !z.files[n].dir).forEach(n => z.remove(n));
  const out = new JSZip(); if (mt) out.file("mimetype", mt, {compression:"STORE"});
  for (const n of Object.keys(z.files)){ if (n === "mimetype" || z.files[n].dir) continue; out.file(n, await z.file(n).async("uint8array")); }
  return await out.generateAsync({type:"uint8array", compression:"DEFLATE"});
}

/* ---------- outros formatos de imagem: redesenha (perde EXIF, mas recomprime) ---------- */
async function canvasClean(file, mime){
  const bmp = await createImageBitmap(file), cv = document.createElement("canvas"); cv.width = bmp.width; cv.height = bmp.height; cv.getContext("2d").drawImage(bmp, 0, 0);
  const blob = await new Promise(r => cv.toBlob(r, mime, .95)); if (!blob) throw new Error("o navegador não conseguiu reexportar esta imagem"); return u8(await blob.arrayBuffer());
}

/* ---------- API ---------- */
function kind(file){ const n = file.name.toLowerCase(), t = file.type;
  if (/\.jpe?g$/.test(n) || t === "image/jpeg") return "jpeg"; if (/\.png$/.test(n) || t === "image/png") return "png"; if (/\.webp$/.test(n) || t === "image/webp") return "webp"; if (/\.gif$/.test(n) || t === "image/gif") return "gif";
  if (/\.pdf$/.test(n) || t === "application/pdf") return "pdf"; if (OFFICE.test(n) || ODF.test(n)) return "zip"; if (/\.(avif|bmp)$/.test(n) || /^image\/(avif|bmp)$/.test(t)) return "canvas";
  if (/^(video|audio)\//.test(t) || /\.(mp4|mov|m4a|mp3|wav|mkv|avi|webm|flac|ogg)$/.test(n)) return "media"; return "other"; }
C.kind = kind;
C.analyze = async file => { const k = kind(file), b = u8(await file.arrayBuffer());
  if (k === "jpeg") return {kind:k, ...jpegFound(b)}; if (k === "png") return {kind:k, ...pngFound(b)}; if (k === "webp") return {kind:k, ...webpFound(b)}; if (k === "gif") return {kind:k, found:gifWalk(b).found};
  if (k === "pdf") return {kind:k, ...(await pdfFound(b))}; if (k === "zip") return {kind:k, ...(await zipFound(b, file.name))}; return {kind:k, found:[]}; };
C.clean = async file => { const k = kind(file); const b = k === "canvas" || k === "media" || k === "other" ? null : u8(await file.arrayBuffer()); let out, mime = file.type || "application/octet-stream", name = file.name;
  if (k === "jpeg") out = jpegClean(b); else if (k === "png") out = pngClean(b); else if (k === "webp") out = webpClean(b); else if (k === "gif") out = cat(gifWalk(b).parts);
  else if (k === "pdf") out = await pdfClean(b); else if (k === "zip") out = await zipClean(b, file.name);
  else if (k === "canvas"){ out = await canvasClean(file, "image/png"); mime = "image/png"; name = name.replace(/\.[^.]+$/, "") + ".png"; }
  else throw new Error(k === "media" ? "vídeo e áudio: este limpador não consegue limpar com segurança no navegador. Use o ffmpeg: ffmpeg -i entrada -map_metadata -1 -c copy saida" : "formato não suportado");
  const base = name.replace(/(\.[^.]+)$/, ""), ext = (name.match(/(\.[^.]+)$/) || [""])[1];
  return {blob:new Blob([out], {type:mime}), name:base + "-limpo" + ext, size:out.length}; };

/* ---------- interface: usa a mesma entrada da leitura de metadados ---------- */
function mount(){
  const sec = document.getElementById("v-metadados"), out = document.getElementById("md-out"), drop = document.getElementById("mddrop"), inp = document.getElementById("mdfile");
  if (!sec || !out || document.getElementById("mc-bar")) return;
  const lede = sec.querySelector("p.note"); if (lede) lede.innerHTML = "Fotos, PDF, Word, Excel, PowerPoint, vídeo e áudio: mostra quem criou, quando, com qual programa, onde (GPS), se foi editado e que rastros ficaram dentro do arquivo, e calcula o hash (a “impressão digital”) para registrar como prova. Para fotos, PDF e documentos, também <b>remove os metadados</b> e entrega uma cópia limpa. O arquivo é processado no seu aparelho e não é enviado a ninguém.";
  const bar = document.createElement("div"); bar.className = "card"; bar.id = "mc-bar"; bar.hidden = true; bar.style.marginTop = "14px"; sec.insertBefore(bar, out);
  let cur = null, url = null;
  const render = html => { bar.innerHTML = html; bar.hidden = !html; };
  async function onFile(f){
    cur = f; if (url){ URL.revokeObjectURL(url); url = null; } const k = kind(f);
    if (k === "media") return render(`<h2>Remover metadados</h2><p class="note">Vídeo e áudio: não dá para limpar com segurança no navegador. No computador: <code>ffmpeg -i entrada -map_metadata -1 -c copy saida</code></p>`);
    if (k === "other") return render(`<h2>Remover metadados</h2><p class="note">Este formato não é suportado pelo limpador. Aceita JPEG, PNG, WebP, GIF, AVIF, BMP, PDF, Word, Excel, PowerPoint e LibreOffice.</p>`);
    render(`<h2>Remover metadados</h2><p class="note">Lendo…</p>`);
    let a; try{ a = await C.analyze(f); }catch(e){ return render(`<h2>Remover metadados</h2><p class="note" style="color:#e9695f">Não consegui ler este arquivo para limpar: ${esc(e.message)}</p>`); }
    if (cur !== f) return;
    const sens = a.found.filter(x => x.sens);
    render(`<h2>Remover metadados</h2><p class="note" style="margin:0 0 10px">${a.found.length ? `Encontrei <b>${a.found.length}</b> tipo(s) de metadado${sens.length ? `, incluindo <b style="color:#e9695f">${esc(sens.map(x => x.k).join(", "))}</b>` : ""}.` : "Não encontrei metadados conhecidos, mas ainda dá para gerar a cópia limpa."} O original não muda; você baixa uma cópia.</p>
      <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><button class="btn primary" id="mc-go" type="button">Remover metadados</button><span class="note" id="mc-msg"></span></div>
      <p class="note" style="margin-top:10px">Limites: em PDF, anotações e anexos não são tocados; em Word, Excel e PowerPoint, a miniatura e o texto escrito no documento ficam; num JPEG, só a informação de rotação é mantida. Vídeo e áudio não são suportados.</p>`);
    bar.querySelector("#mc-go").onclick = async e => { const btn = e.currentTarget, msg = bar.querySelector("#mc-msg"); btn.disabled = true; msg.textContent = "Limpando…";
      try{ const o = await C.clean(f); url = URL.createObjectURL(o.blob); let after = null; try{ after = (await C.analyze(new File([o.blob], o.name, {type:o.blob.type}))).found; }catch(e){}
        const left = new Set((after || []).map(x => x.k)), gone = a.found.filter(x => !left.has(x.k)), kept = after || [];
        const li = (x, c) => `<li style="${c}">${esc(x.k)}${x.v ? `: <span style="opacity:.85">${esc(String(x.v).slice(0, 110))}</span>` : ""}</li>`;
        bar.innerHTML = `<h2>Remover metadados</h2>
          <p style="margin:0 0 10px;font-weight:600;color:${after && !kept.length ? "#4cc38a" : "#E4B03A"}">${after ? (kept.length ? "Limpeza feita, mas sobrou algo (veja abaixo)." : "Limpeza concluída: nada restou.") : "Limpeza feita (não consegui conferir o resultado)."}</p>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px;font-size:13px">
            <div><div class="note" style="margin-bottom:4px">Removido (${gone.length})</div>${gone.length ? `<ul style="margin:0 0 0 18px;padding:0">${gone.map(x => li(x, x.sens ? "color:#e9695f;font-weight:600;text-decoration:line-through" : "text-decoration:line-through;opacity:.8")).join("")}</ul>` : `<span class="note">Nada conhecido para remover.</span>`}</div>
            <div><div class="note" style="margin-bottom:4px">Ainda no arquivo (${kept.length})</div>${kept.length ? `<ul style="margin:0 0 0 18px;padding:0">${kept.map(x => li(x, "color:#E4B03A")).join("")}</ul>` : `<span class="note">Nada encontrado.</span>`}</div></div>
          <p class="note" style="margin:10px 0">${esc(f.name)}: ${sizeF(f.size)} → ${esc(o.name)}: ${sizeF(o.size)}</p>
          <div class="row" style="gap:10px;align-items:center;flex-wrap:wrap"><a class="btn primary" id="mc-dl" href="${url}" download="${esc(o.name)}">Baixar ${esc(o.name)}</a><button class="btn small" id="mc-again" type="button">Voltar</button></div>
          <p class="note" style="margin-top:10px">O original não foi alterado. Em PDF, anotações e anexos não são tocados; em Word, Excel e PowerPoint, a miniatura e o texto do documento ficam.</p>`;
        bar.querySelector("#mc-again").onclick = () => onFile(f);
      }catch(er){ msg.style.color = "#e9695f"; msg.textContent = er.message; btn.disabled = false; } };
  }
  if (drop) drop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) onFile(f); });
  if (inp) inp.addEventListener("change", () => { if (inp.files[0]) onFile(inp.files[0]); });
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount); else mount();
})();
