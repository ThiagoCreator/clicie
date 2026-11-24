/* Clície · script da página ferramentas.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const {esc, $} = M;
const GROUPS = [
  ["Sites e redes", [["dominio","Domínio"],["ip","IP"],["url","Link e e-mail"]]],
  ["Arquivos e mídia", [["metadados","Metadados"],["imagem","Imagem"],["video","Vídeo"]]],
  ["Empresas e lugares", [["empresa","Empresa e banco"],["lugar","Coordenadas, endereço e CEP"]]],
  ["Segurança", [["cve","Falhas (CVE)"],["hash","Hashes e senhas"],["rede","Rede e portas"],["wifi","Wi-Fi (wardriving)"]]],
  ["Decodificar", [["decodificar","Datas, IDs e textos"]]],
  ["Buscas", [["buscas","Gerador de buscas"]]]
];
const V = GROUPS.flatMap(g => g[1].map(x => x[0]));
function route(){
  const v = V.includes(location.hash.slice(1)) ? location.hash.slice(1) : "dominio";
  V.forEach(n => $("#v-"+n).hidden = n !== v);
  const g = GROUPS.find(x => x[1].some(y => y[0] === v));
  $("#tgrp").innerHTML = GROUPS.map(x => `<a href="#${x[1][0][0]}" ${x === g ? 'aria-current="true"' : ""}>${esc(x[0])}</a>`).join("");
  $("#tsub").innerHTML = g[1].length > 1 ? g[1].map(([id, n]) => `<a href="#${id}" ${id === v ? 'aria-current="page"' : ""}>${esc(n)}</a>`).join("") : "";
  $("#tsub").hidden = g[1].length < 2;
}
addEventListener("hashchange", route); route();
const linkBtns = arr => arr.map(([n,u]) => `<a class="btn small" href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join("");
const card = (id, title) => `<div class="card" id="${id}"><h2>${title} <span class="state">consultando…</span></h2><div class="body"></div></div>`;
function fill(id, html, err){ const c = $("#"+id); if (!c) return; c.querySelector(".state").textContent = err ? err : ""; c.querySelector(".state").classList.toggle("err", !!err); c.querySelector(".body").innerHTML = html || ""; }
const kv = rows => `<dl class="kv">${rows.filter(r => r[1] != null && r[1] !== "").map(([k,v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>`;
const d10 = s => s ? new Date(s).toLocaleDateString("pt-BR") : "";

function rdapEntityName(ents, role){
  for (const e of ents || []){
    if ((e.roles||[]).includes(role)){
      const fn = (e.vcardArray?.[1] || []).find(x => x[0] === "fn");
      return fn ? fn[3] : (e.handle || "");
    }
  }
  return "";
}

/* ---------- Domínio ---------- */
$("#f-dom").addEventListener("submit", e => { e.preventDefault(); const d = $("#dom").value.trim().toLowerCase().replace(/^https?:\/\//,"").replace(/\/.*$/,"").replace(/^www\./,""); if (d) investigateDomain(d); });
async function investigateDomain(d){
  if (!/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(d)){ $("#dom-out").innerHTML = `<p class="empty">“${esc(d)}” não parece um domínio. Use algo como exemplo.com.br.</p>`; return; }
  history.replaceState(null, "", "#dominio");
  $("#dom-out").innerHTML = `<div class="grid">${card("c-rdap","Registro")}${card("c-dns","DNS")}${card("c-crt","Subdomínios por certificado")}${card("c-mail","Proteção de e-mail e DNS")}${card("c-wb","Histórico")}</div>
    <div class="card" style="margin-top:14px"><h2>Abrir em outras fontes</h2><div class="links">${linkBtns([
      ["VirusTotal",`https://www.virustotal.com/gui/domain/${d}`],["urlscan",`https://urlscan.io/search/#domain:${d}`],["SecurityTrails",`https://securitytrails.com/domain/${d}/dns`],
      ["BuiltWith",`https://builtwith.com/${d}`],["DNSDumpster","https://dnsdumpster.com/"],["Wayback",`https://web.archive.org/web/*/${d}*`],["Google: site:",`https://www.google.com/search?q=site%3A${d}`]])}</div><div id="dom-at"></div></div>`;
  M.attachUI($("#dom-at"), () => ({kind:"domínio", label:d, url:"https://"+d, note:"investigação de domínio"}));

  // RDAP
  (async () => {
    try{
      const url = d.endsWith(".br") ? `https://rdap.registro.br/domain/${d}` : `https://rdap.org/domain/${d}`;
      const r = await M.get(url);
      const ev = k => (r.events||[]).find(x => x.eventAction === k)?.eventDate;
      const created = ev("registration");
      const ageDays = created ? Math.floor((Date.now() - Date.parse(created)) / 864e5) : null;
      fill("c-rdap", kv([
        ["Domínio", esc(r.ldhName || d)],
        ["Registrante", esc(rdapEntityName(r.entities, "registrant"))],
        ["Registrador", esc(rdapEntityName(r.entities, "registrar"))],
        ["Criado em", created ? esc(d10(created)) + (ageDays != null && ageDays < 90 ? ` <span class="sev">· só ${ageDays} dias</span>` : ` · ${Math.floor(ageDays/365)} anos`) : ""],
        ["Expira em", esc(d10(ev("expiration")))],
        ["Alterado em", esc(d10(ev("last changed")))],
        ["Status", esc((r.status||[]).join(", "))],
        ["Servidores DNS", esc((r.nameservers||[]).map(n => n.ldhName).join(", "))]
      ]) + (ageDays != null && ageDays < 90 ? `<p class="note" style="margin-top:10px">Domínio recém-criado é um sinal comum em golpes e sites falsos.</p>` : ""));
    }catch(e){ fill("c-rdap", `<p class="note">Sem dados de registro. Tente no <a href="https://lookup.icann.org/pt/lookup?name=${esc(d)}" target="_blank" rel="noopener">ICANN Lookup</a>.</p>`, e.message); }
  })();

  // DNS
  (async () => {
    const types = ["A","AAAA","MX","NS","TXT","CNAME"];
    try{
      const res = await Promise.all(types.map(t => M.get(`https://dns.google/resolve?name=${encodeURIComponent(d)}&type=${t}`).catch(() => null)));
      const rows = [];
      const ips = [];
      res.forEach((r, i) => {
        const ans = (r?.Answer || []).filter(a => a.type === ({A:1,AAAA:28,MX:15,NS:2,TXT:16,CNAME:5})[types[i]]);
        if (!ans.length) return;
        const vals = ans.map(a => a.data.replace(/^"|"$/g,""));
        if (types[i] === "A" || types[i] === "AAAA") ips.push(...vals);
        rows.push([types[i], vals.map(v => (types[i]==="A"||types[i]==="AAAA") ? `<a href="#ip" data-ip="${esc(v)}">${esc(v)}</a>` : esc(v)).join("<br>")]);
      });
      fill("c-dns", rows.length ? kv(rows) + (ips.length ? `<p class="note" style="margin-top:10px">Clique num IP para investigar o servidor.</p>` : "") : `<p class="note">Nenhum registro encontrado. O domínio pode não existir.</p>`);
    }catch(e){ fill("c-dns", "", e.message); }
  })();

  // Proteção de e-mail e DNS: SPF, DMARC, CAA, DNSSEC, MTA-STS. Só registros públicos, sem tocar no servidor.
  (async () => {
    const q = (n, t) => M.get(`https://dns.google/resolve?name=${encodeURIComponent(n)}&type=${t}&do=1`).catch(() => null);
    try{
      const [txt, dm, caa, sts, any] = await Promise.all([q(d, "TXT"), q("_dmarc." + d, "TXT"), q(d, "CAA"), q("_mta-sts." + d, "TXT"), q(d, "SOA")]);
      const txts = (r, re) => (r?.Answer || []).filter(a => a.type === 16).map(a => a.data.replace(/"\s*"/g, "").replace(/^"|"$/g, "")).filter(v => re.test(v));
      const spf = txts(txt, /^v=spf1/i)[0], dmarc = txts(dm, /^v=DMARC1/i)[0], mta = txts(sts, /^v=STSv1/i)[0];
      const caas = (caa?.Answer || []).filter(a => a.type === 257).map(a => a.data);
      const ok = (b, t) => `<span style="color:${b ? "#4cc38a" : "#e9b25f"};font-weight:600">${b ? "✓" : "!"} ${t}</span>`;
      const pol = dmarc && (dmarc.match(/;\s*p=(\w+)/i) || [])[1];
      const rows = [
        ["SPF", spf ? ok(true, "presente") + `<br><small class="note">${esc(spf)}</small>` + (/[~?]all\b/.test(spf) ? `<br><small class="note">Termina em ~all ou ?all: não bloqueia de vez quem falsifica o remetente.</small>` : /\+all\b/.test(spf) ? `<br><small class="sev">+all autoriza qualquer servidor: configuração perigosa.</small>` : "") : ok(false, "ausente: qualquer um pode se passar pelo domínio no remetente")],
        ["DMARC", dmarc ? ok(pol && pol !== "none", "política " + (pol || "?")) + `<br><small class="note">${esc(dmarc)}</small>` + (pol === "none" ? `<br><small class="note">p=none só monitora; não rejeita e-mail falsificado.</small>` : "") : ok(false, "ausente")],
        ["DNSSEC", ok(!!any?.AD, any?.AD ? "respostas assinadas" : "não assinado")],
        ["CAA", caas.length ? ok(true, "restringe quem emite certificado") + `<br><small class="note">${caas.map(esc).join("<br>")}</small>` : ok(false, "ausente: qualquer autoridade pode emitir certificado")],
        ["MTA-STS", ok(!!mta, mta ? "ativo (e-mail exige TLS)" : "ausente")]
      ];
      fill("c-mail", kv(rows) + `<p class="note" style="margin-top:10px">Avaliação só pelos registros públicos de DNS. "!" é ponto de atenção, não prova de falha.</p>`);
    }catch(e){ fill("c-mail", "", e.message); }
  })();

  // crt.sh
  (async () => {
    try{
      const r = await M.get(`https://crt.sh/?q=${encodeURIComponent("%."+d)}&output=json`, {prefer:"proxy", timeout:45000});
      const names = new Set(); let first = null;
      for (const c of r){ (c.name_value||"").split("\n").forEach(n => { n = n.trim().toLowerCase().replace(/^\*\./,""); if (n.endsWith(d)) names.add(n); }); if (!first || c.not_before < first) first = c.not_before; }
      const list = [...names].sort();
      fill("c-crt", `${kv([["Certificados", r.length.toLocaleString("pt-BR")],["Nomes únicos", list.length.toLocaleString("pt-BR")],["Primeiro certificado", esc(d10(first))]])}
        <div class="subs" style="margin-top:10px">${list.slice(0,400).map(esc).join("<br>")}</div>${list.length>400?`<p class="note">Mostrando 400 de ${list.length}.</p>`:""}`);
    }catch(e){ fill("c-crt", `<p class="note">O crt.sh costuma ficar lento. Abra direto: <a href="https://crt.sh/?q=%25.${esc(d)}" target="_blank" rel="noopener">crt.sh</a>.</p>`, e.message); }
  })();

  // Wayback
  (async () => {
    try{
      const [f, l] = await Promise.all([
        M.get(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(d)}&output=json&limit=1&fl=timestamp,original`, {prefer:"proxy", timeout:30000}),
        M.get(`https://web.archive.org/cdx/search/cdx?url=${encodeURIComponent(d)}&output=json&limit=-1&fl=timestamp,original`, {prefer:"proxy", timeout:30000})
      ]);
      const ts = row => row ? row[0].replace(/(\d{4})(\d\d)(\d\d).*/, "$3/$2/$1") : null;
      const fr = f?.[1], lr = l?.[1];
      fill("c-wb", fr ? kv([
        ["Primeira captura", `<a href="https://web.archive.org/web/${esc(fr[0])}/${esc(fr[1])}" target="_blank" rel="noopener">${esc(ts(fr))}</a>`],
        ["Última captura", lr ? `<a href="https://web.archive.org/web/${esc(lr[0])}/${esc(lr[1])}" target="_blank" rel="noopener">${esc(ts(lr))}</a>` : ""]
      ]) + `<div class="links" style="margin-top:10px">${linkBtns([["Arquivar agora",`https://web.archive.org/save/https://${d}`],["archive.today",`https://archive.ph/${d}`]])}</div>`
      : `<p class="note">Nunca arquivado no Wayback.</p><div class="links">${linkBtns([["Arquivar agora",`https://web.archive.org/save/https://${d}`]])}</div>`);
    }catch(e){ fill("c-wb", `<div class="links">${linkBtns([["Ver no Wayback",`https://web.archive.org/web/*/${d}`]])}</div>`, e.message); }
  })();
}
document.addEventListener("click", e => { const a = e.target.closest("a[data-ip]"); if (!a) return; e.preventDefault(); $("#ipq").value = a.dataset.ip; location.hash = "ip"; investigateIP(a.dataset.ip); });

/* ---------- IP ---------- */
let ipmap = null;
$("#f-ip").addEventListener("submit", e => { e.preventDefault(); const ip = $("#ipq").value.trim(); if (ip) investigateIP(ip); });
async function investigateIP(ip){
  const v4 = /^(\d{1,3}\.){3}\d{1,3}$/.test(ip), v6 = /^[0-9a-f:]+$/i.test(ip) && ip.includes(":");
  if (!v4 && !v6){ $("#ip-out").innerHTML = `<p class="empty">“${esc(ip)}” não é um endereço IP válido.</p>`; return; }
  if (v4 && /^(10\.|127\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(ip)){ $("#ip-out").innerHTML = `<p class="empty">${esc(ip)} é um endereço de rede interna e não existe na internet pública.</p>`; return; }
  $("#ip-out").innerHTML = `<div class="grid">${card("c-geo","Local e operadora")}${card("c-idb","Portas e falhas conhecidas")}${card("c-net","Rede (RDAP)")}${card("c-bad","Listas de ameaça")}</div>
    <div class="card" style="margin-top:14px"><h2>Abrir em outras fontes</h2><div class="links">${linkBtns([
      ["AbuseIPDB",`https://www.abuseipdb.com/check/${ip}`],["GreyNoise",`https://viz.greynoise.io/ip/${ip}`],["VirusTotal",`https://www.virustotal.com/gui/ip-address/${ip}`],
      ["Shodan",`https://www.shodan.io/host/${ip}`],["Censys",`https://search.censys.io/hosts/${ip}`],["Talos",`https://talosintelligence.com/reputation_center/lookup?search=${ip}`],["BGP.tools",`https://bgp.tools/prefix/${ip}`]])}</div><div id="ip-at"></div></div>`;
  M.attachUI($("#ip-at"), () => ({kind:"IP", label:ip, note:"investigação de IP"}));

  (async () => {
    try{
      const r = await M.get(`https://ipwho.is/${ip}`);
      if (r.success === false) throw new Error(r.message || "sem dados");
      fill("c-geo", kv([
        ["País", esc(`${r.country||""} ${r.flag?.emoji||""}`)], ["Região/cidade", esc([r.region, r.city].filter(Boolean).join(" · "))],
        ["Organização", esc(r.connection?.org)], ["Provedor", esc(r.connection?.isp)], ["ASN", r.connection?.asn ? `<a href="https://bgp.tools/as/${esc(r.connection.asn)}" target="_blank" rel="noopener">AS${esc(r.connection.asn)}</a>` : ""],
        ["Fuso", esc(r.timezone?.id)]
      ]) + `<div id="ipmap" style="margin-top:12px"></div><p class="note" style="margin-top:6px">Localização de IP é aproximada: costuma indicar a cidade do provedor, não o endereço real.</p>`);
      if (r.latitude != null){
        if (ipmap) ipmap.remove();
        ipmap = L.map("ipmap", {zoomControl:false, attributionControl:true}).setView([r.latitude, r.longitude], 8);
        M.osmLayer().addTo(ipmap);
        L.circle([r.latitude, r.longitude], {radius:15000, color:"#7FB8F0", weight:1, fillOpacity:.15}).addTo(ipmap);
      }
    }catch(e){ fill("c-geo", "", e.message); }
  })();

  (async () => {
    try{
      const r = await M.get(`https://internetdb.shodan.io/${ip}`);
      const vulns = r.vulns || [];
      fill("c-idb", kv([
        ["Portas abertas", (r.ports||[]).map(p => `<span class="tag">${esc(p)}</span>`).join("") || "nenhuma vista"],
        ["Nomes", esc((r.hostnames||[]).join(", "))],
        ["Software", esc((r.cpes||[]).slice(0,8).join(", "))],
        ["Marcadores", esc((r.tags||[]).join(", "))],
        ["Falhas (CVE)", vulns.length ? `<span class="sev">${vulns.length}</span> · ` + vulns.slice(0,12).map(v => `<a href="https://nvd.nist.gov/vuln/detail/${esc(v)}" target="_blank" rel="noopener">${esc(v)}</a>`).join(", ") : `<span class="okc">nenhuma conhecida</span>`]
      ]));
    }catch(e){ fill("c-idb", e.code === 404 ? `<p class="note">O Shodan não tem varredura deste IP. Geralmente é um endereço residencial ou sem serviços abertos.</p>` : "", e.code === 404 ? "" : e.message); }
  })();

  (async () => {
    try{
      const r = await M.get(`https://rdap.org/ip/${ip}`);
      fill("c-net", kv([
        ["Nome da rede", esc(r.name)], ["Faixa", esc(r.startAddress && `${r.startAddress} – ${r.endAddress}`)], ["País", esc(r.country)],
        ["Dono", esc(rdapEntityName(r.entities, "registrant"))], ["Contato de abuso", esc(rdapEntityName(r.entities, "abuse"))], ["Registro", esc(r.port43 || "")]
      ]));
    }catch(e){ fill("c-net", "", e.message); }
  })();

  (async () => {
    try{
      let d = M.cache.get("feodo", 6*3600e3);
      if (!d){ d = await M.get("https://feodotracker.abuse.ch/downloads/ipblocklist.json", {prefer:"proxy"}); M.cache.set("feodo", d); }
      const hit = (Array.isArray(d) ? d : []).find(s => s.ip_address === ip);
      fill("c-bad", hit ? `<p><b class="sev">Listado como servidor de comando de botnet.</b></p>` + kv([["Malware", esc(hit.malware)],["Porta", esc(hit.port)],["Status", esc(hit.status)],["Visto desde", esc(hit.first_seen)],["Última vez online", esc(hit.last_online)]])
        : `<p><span class="okc">Não aparece</span> na lista de servidores de botnet do Feodo Tracker.</p><p class="note">Isso não garante que o IP é limpo. Confira AbuseIPDB e GreyNoise nos botões abaixo.</p>`);
    }catch(e){ fill("c-bad", "", e.message); }
  })();
}

/* ---------- Imagem ---------- */
const drop = $("#drop"), fin = $("#file");
["dragenter","dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("over"); }));
["dragleave","drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("over"); }));
drop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) analyze(f); });
fin.addEventListener("change", () => { if (fin.files[0]) analyze(fin.files[0]); });
async function sha256(f){ try{ const b = await crypto.subtle.digest("SHA-256", await f.arrayBuffer()); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2,"0")).join(""); }catch(e){ return null; } }
const fdt = d => { if (!d) return null; const x = d instanceof Date ? d : new Date(d); return isNaN(x) ? String(d) : x.toLocaleString("pt-BR"); };
async function analyze(f){
  const out = $("#img-out"); out.innerHTML = `<p class="note">Lendo ${esc(f.name)}…</p>`;
  const url = URL.createObjectURL(f);
  const hash = await sha256(f);
  let ex = null;
  try{ ex = await exifr.parse(f, {tiff:true, exif:true, gps:true, iptc:true, xmp:true}); }catch(e){}
  const gps = ex && ex.latitude != null ? {lat:ex.latitude, lng:ex.longitude} : null;
  const shot = ex && (ex.DateTimeOriginal || ex.CreateDate);
  const mod = ex && ex.ModifyDate;
  const edited = ex && ex.Software && /photoshop|lightroom|gimp|snapseed|canva|picsart|facetune|affinity/i.test(ex.Software);
  out.innerHTML = `<div class="prev"><img src="${url}" alt="Prévia de ${esc(f.name)}">${kv([
    ["Arquivo", esc(f.name)], ["Tamanho", (f.size/1024).toFixed(1)+" KB"], ["Tipo", esc(f.type||"?")],
    ["Capturada em", esc(fdt(shot))], ["Alterada em", esc(fdt(mod))],
    ["Câmera", esc(ex && [ex.Make, ex.Model].filter(Boolean).join(" "))], ["Lente", esc(ex && ex.LensModel)],
    ["Software", ex && ex.Software ? esc(ex.Software) + (edited ? ` <span class="sev">· editor de imagem</span>` : "") : ""],
    ["Dimensões", ex && ex.ExifImageWidth ? `${ex.ExifImageWidth} × ${ex.ExifImageHeight}` : ""],
    ["GPS", gps ? `${gps.lat.toFixed(6)}, ${gps.lng.toFixed(6)}` : ""],
    ["Altitude", ex && ex.GPSAltitude != null ? Math.round(ex.GPSAltitude)+" m" : ""],
    ["Autor", esc(ex && [ex.Artist, ex.Copyright, ex.Creator].filter(Boolean).join(" · "))],
    ["SHA-256", esc(hash || "indisponível")]
  ])}</div>
  ${!ex || !(shot || ex.Make || gps) ? `<p class="note" style="margin-top:10px">Sem data, câmera ou GPS. Normal em imagens repassadas por WhatsApp e redes sociais; isso não prova manipulação. Peça o arquivo original a quem fez a foto.</p>` : ""}
  <div class="links" style="margin-top:12px">${linkBtns([
    ...(gps ? [["Ver no mapa",`https://www.openstreetmap.org/?mlat=${gps.lat}&mlon=${gps.lng}#map=17/${gps.lat}/${gps.lng}`],["Street View",`https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${gps.lat},${gps.lng}`],["Sol no local",`https://www.suncalc.org/#/${gps.lat},${gps.lng},17/`]] : []),
    ...(hash ? [["Hash no VirusTotal",`https://www.virustotal.com/gui/search/${hash}`]] : [])])}</div><div id="img-at"></div>`;
  M.attachUI($("#img-at"), () => ({kind:"arquivo", label:f.name, hash, note:[shot && "capturada " + fdt(shot), gps && `GPS ${gps.lat.toFixed(5)},${gps.lng.toFixed(5)}`, ex && ex.Model].filter(Boolean).join(" · ") || "sem metadados de captura"}));
}
$("#iurl").addEventListener("input", e => {
  const u = e.target.value.trim();
  if (!/^https?:\/\/\S+\.\S+/.test(u)){ $("#iurl-links").innerHTML = `<span class="note">Cole um link para gerar as buscas.</span>`; return; }
  const q = encodeURIComponent(u);
  $("#iurl-links").innerHTML = linkBtns([["Google Lens",`https://lens.google.com/uploadbyurl?url=${q}`],["TinEye",`https://tineye.com/search?url=${q}`],["Yandex",`https://yandex.com/images/search?rpt=imageview&url=${q}`],["Bing",`https://www.bing.com/images/search?view=detailv2&iss=sbi&q=imgurl:${q}`],["FotoForensics",`https://fotoforensics.com/?url=${q}`],["Wayback",`https://web.archive.org/web/*/${u}`],["Arquivar agora",`https://web.archive.org/save/${u}`]]);
});

/* ---------- Vídeo: quadros-chave ---------- */
const vdrop = $("#vdrop"), vfile = $("#vfile");
["dragenter","dragover"].forEach(ev => vdrop.addEventListener(ev, e => { e.preventDefault(); vdrop.classList.add("over"); }));
["dragleave","drop"].forEach(ev => vdrop.addEventListener(ev, e => { e.preventDefault(); vdrop.classList.remove("over"); }));
vdrop.addEventListener("drop", e => { const f = e.dataTransfer.files[0]; if (f) frames(f); });
vfile.addEventListener("change", () => { if (vfile.files[0]) frames(vfile.files[0]); });
const fmtT = s => { s = Math.max(0, s); const m = Math.floor(s/60), r = (s%60).toFixed(1).padStart(4,"0"); return `${m}:${r}`; };
async function frames(f){
  const out = $("#vout");
  out.innerHTML = `<p class="note">Abrindo ${esc(f.name)}…</p>`;
  const url = URL.createObjectURL(f);
  const v = document.createElement("video"); v.muted = true; v.preload = "auto"; v.playsInline = true; v.src = url;
  try{ await new Promise((ok, bad) => { v.onloadedmetadata = ok; v.onerror = () => bad(new Error("formato não suportado")); setTimeout(() => bad(new Error("o vídeo demorou para abrir")), 20000); }); }
  catch(e){ out.innerHTML = `<p class="empty">Não consegui abrir este vídeo: ${esc(e.message)}. Navegadores leem bem MP4 (H.264) e WEBM; para MOV/HEVC, converta antes.</p>`; return; }
  const n = +$("#vn").value, dur = v.duration;
  const hashP = f.size <= 600*1024*1024 ? sha256(f) : Promise.resolve(null);
  out.innerHTML = `<div class="prev" style="grid-template-columns:1fr">${kv([["Arquivo", esc(f.name)], ["Tamanho", (f.size/1048576).toFixed(1) + " MB"], ["Duração", fmtT(dur)], ["Resolução", `${v.videoWidth} × ${v.videoHeight}`], ["Modificado (sistema)", esc(new Date(f.lastModified).toLocaleString("pt-BR"))], ["SHA-256", `<span id="vhash">calculando…</span>`]])}</div>
    <p class="note" id="vprog" style="margin:10px 0">Extraindo quadros…</p><div class="vgrid" id="vgrid"></div><div id="v-at"></div>`;
  hashP.then(h => { $("#vhash").textContent = h || "arquivo grande demais para calcular aqui"; out.dataset.hash = h || ""; });
  const cv = document.createElement("canvas"); const W = Math.min(960, v.videoWidth || 960); cv.width = W; cv.height = Math.round(W * (v.videoHeight || 540) / (v.videoWidth || 960));
  const ctx = cv.getContext("2d");
  for (let i = 0; i < n; i++){
    const t = Math.min(dur - 0.05, (dur * (i + 0.5)) / n);
    await new Promise(ok => { v.onseeked = ok; v.currentTime = t; setTimeout(ok, 4000); });
    ctx.drawImage(v, 0, 0, cv.width, cv.height);
    const data = cv.toDataURL("image/jpeg", .88);
    const name = f.name.replace(/\.[^.]+$/, "") + `_quadro_${String(i+1).padStart(2,"0")}_${fmtT(t).replace(/[:.]/g,"-")}.jpg`;
    $("#vgrid").insertAdjacentHTML("beforeend", `<figure class="vf"><img src="${data}" alt="Quadro em ${fmtT(t)}"><figcaption><span class="mono">${fmtT(t)}</span><a class="btn small" href="${data}" download="${esc(name)}">Baixar</a></figcaption></figure>`);
    $("#vprog").textContent = `Extraindo quadros… ${i+1} de ${n}`;
  }
  $("#vprog").innerHTML = `${n} quadros prontos. Baixe os mais nítidos e envie em <a href="https://lens.google.com/" target="_blank" rel="noopener">Google Lens</a>, <a href="https://yandex.com/images/" target="_blank" rel="noopener">Yandex</a> ou <a href="https://tineye.com/" target="_blank" rel="noopener">TinEye</a>. Placas, fachadas e o céu ajudam a confirmar local e hora.`;
  M.attachUI($("#v-at"), () => ({kind:"vídeo", label:f.name, hash:out.dataset.hash || null, note:`${fmtT(dur)} · ${v.videoWidth}×${v.videoHeight}`}));
}

/* ---------- Gerador de buscas ---------- */
const RECIPES = {
  "Planilhas do governo de Goiás": {site:"go.gov.br", type:"xlsx"},
  "Contratos em PDF": {all:"contrato extrato", type:"pdf", site:"gov.br"},
  "Diário oficial de Goiânia": {exact:"Diário Oficial do Município", site:"goiania.go.gov.br"},
  "Documentos de uma empresa": {exact:"NOME DA EMPRESA", type:"pdf"},
  "Arquivos expostos no próprio site": {site:"seudominio.com.br", all:"senha OR password OR backup", type:""}
};
$("#recipes").innerHTML = Object.keys(RECIPES).map(k => `<button type="button" class="chip">${esc(k)}</button>`).join("");
$("#recipes").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  const r = RECIPES[b.textContent];
  ["all","exact","site","type","title","not","after","before"].forEach(k => $("#b-"+k).value = r[k] || "");
  buildDork();
});
function buildDork(){
  const v = k => $("#b-"+k).value.trim();
  const parts = [];
  if (v("all")) parts.push(v("all"));
  if (v("exact")) parts.push(`"${v("exact").replace(/"/g,"")}"`);
  if (v("title")) parts.push(`intitle:${/\s/.test(v("title")) ? '"'+v("title")+'"' : v("title")}`);
  if (v("site")) parts.push(`site:${v("site")}`);
  if (v("type")) parts.push(`filetype:${v("type")}`);
  if (v("not")) parts.push(v("not").split(/\s+/).map(w => "-"+w).join(" "));
  if (/^\d{4}-\d\d-\d\d$/.test(v("after"))) parts.push(`after:${v("after")}`);
  if (/^\d{4}-\d\d-\d\d$/.test(v("before"))) parts.push(`before:${v("before")}`);
  const q = parts.join(" ");
  $("#dork").textContent = q || "Preencha um campo ou escolha uma receita.";
  const e = encodeURIComponent(q);
  $("#dork-links").innerHTML = q ? linkBtns([["Google",`https://www.google.com/search?q=${e}`],["Google Notícias",`https://news.google.com/search?q=${e}&hl=pt-BR&gl=BR&ceid=BR:pt-419`],["Bing",`https://www.bing.com/search?q=${e}`],["DuckDuckGo",`https://duckduckgo.com/?q=${e}`]]) +
    `<button class="btn small ghost" type="button" id="cp">Copiar</button>` : "";
  const cp = $("#cp"); if (cp) cp.onclick = async () => { try{ await navigator.clipboard.writeText(q); cp.textContent = "Copiado"; }catch(err){ cp.textContent = "Selecione e copie"; } };
}
document.querySelectorAll("#v-buscas input, #v-buscas select").forEach(el => el.addEventListener("input", buildDork));
buildDork();
})();
