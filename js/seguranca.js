/* Clície · Ferramentas · Segurança
   Consulta de falhas (NVD + EPSS + KEV), hashes, senhas, sub-redes, portas e visualizador de wardriving (CSV WiGLE).
   Tudo passivo: nada aqui toca o alvo. Cálculos e arquivos ficam no navegador. */
(function(){
"use strict";
const $ = s => document.querySelector(s), esc = M.esc;
const fmtN = n => Number(n).toLocaleString("pt-BR");

/* ================= CVE ================= */
const SEV = {CRITICAL:["crítica","#e9695f"], HIGH:["alta","#f08a4b"], MEDIUM:["média","#e9b25f"], LOW:["baixa","#7FB8F0"], NONE:["nenhuma","#888"]};
let kevSet = null;
async function kev(){
  if (kevSet) return kevSet;
  const hit = M.cache.get("kev-ids", 12*3600e3); if (hit){ kevSet = new Map(hit); return kevSet; }
  try{
    const j = await M.get("https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json", {prefer:"proxy", timeout:30000});
    const arr = (j.vulnerabilities || []).map(v => [v.cveID, {added:v.dateAdded, ransom:v.knownRansomwareCampaignUse === "Known", due:v.dueDate, action:v.requiredAction}]);
    M.cache.set("kev-ids", arr); kevSet = new Map(arr);
  }catch(e){ kevSet = new Map(); }
  return kevSet;
}
function score(m){
  const pick = m?.cvssMetricV40?.[0] || m?.cvssMetricV31?.[0] || m?.cvssMetricV30?.[0] || m?.cvssMetricV2?.[0];
  if (!pick) return null;
  const d = pick.cvssData || {};
  return {v:d.version, s:d.baseScore, sev:(d.baseSeverity || pick.baseSeverity || "").toUpperCase(), vec:d.vectorString};
}
$("#f-cve").addEventListener("submit", async e => {
  e.preventDefault();
  const q = $("#cveq").value.trim(); if (!q) return;
  const out = $("#cve-out");
  const id = (q.match(/CVE-\d{4}-\d{4,}/i) || [])[0];
  out.innerHTML = `<p class="note">Consultando a base do NIST (NVD)…</p>`;
  try{
    const base = "https://services.nvd.nist.gov/rest/json/cves/2.0";
    let list, total;
    if (id){ const j = await M.get(`${base}?cveId=${encodeURIComponent(id.toUpperCase())}`, {timeout:30000}); list = j.vulnerabilities || []; total = list.length; }
    else {
      /* a NVD devolve da mais antiga para a mais nova: pede a contagem e depois a última página */
      const kw = encodeURIComponent(q.replace(/\s+/g, " "));
      const h = await M.get(`${base}?keywordSearch=${kw}&resultsPerPage=1`, {timeout:30000}); total = h.totalResults || 0;
      if (!total){ out.innerHTML = `<p class="empty">Nenhuma falha encontrada para “${esc(q)}”. Tente o nome do fabricante e do produto em inglês (ex.: "apache struts").</p>`; return; }
      const start = Math.max(0, total - 25);
      const j = await M.get(`${base}?keywordSearch=${kw}&resultsPerPage=25&startIndex=${start}`, {timeout:30000});
      list = (j.vulnerabilities || []).reverse();
    }
    if (!list.length){ out.innerHTML = `<p class="empty">Nenhuma falha encontrada.</p>`; return; }
    const ids = list.map(v => v.cve.id);
    const [K, ep] = await Promise.all([kev(), M.get(`https://api.first.org/data/v1/epss?cve=${ids.join(",")}`, {timeout:20000}).catch(() => null)]);
    const E = new Map((ep?.data || []).map(x => [x.cve, x]));
    out.innerHTML = (total > list.length ? `<p class="note">${fmtN(total)} falhas encontradas; mostrando as ${list.length} mais recentes. Refine com versão ou modelo.</p>` : "") + list.map(({cve}) => {
      const sc = score(cve.metrics), sv = SEV[sc?.sev] || ["sem nota", "#888"];
      const desc = (cve.descriptions || []).find(d => d.lang === "en")?.value || "";
      const k = K.get(cve.id), ex = E.get(cve.id);
      const cwe = [...new Set((cve.weaknesses || []).flatMap(w => w.description.map(d => d.value)).filter(x => /^CWE-\d+/.test(x)))];
      const refs = (cve.references || []).slice(0, 6);
      return `<div class="cve"><h3><a href="https://nvd.nist.gov/vuln/detail/${esc(cve.id)}" target="_blank" rel="noopener">${esc(cve.id)}</a>
        <span class="pill" style="color:${sv[1]}">${sc ? esc(String(sc.s)) + " " + sv[0] : sv[0]}</span>
        ${k ? `<span class="pill" style="color:#e9695f">explorada de verdade (KEV)${k.ransom ? " · usada por ransomware" : ""}</span>` : ""}
        ${ex ? `<span class="pill" style="color:${+ex.epss > .1 ? "#f08a4b" : "#7FB8F0"}" title="Chance estimada de exploração nos próximos 30 dias">EPSS ${(+ex.epss * 100).toFixed(ex.epss < .01 ? 2 : 1)}%</span>` : ""}</h3>
        <p style="margin:0 0 6px">${esc(desc)}</p>
        <p class="note" style="margin:0">Publicada em ${esc((cve.published || "").slice(0, 10))}${cwe.length ? " · " + cwe.map(c => `<a href="https://cwe.mitre.org/data/definitions/${esc(c.slice(4))}.html" target="_blank" rel="noopener">${esc(c)}</a>`).join(", ") : ""}${sc?.vec ? ` · <span title="Vetor CVSS ${esc(sc.v || "")}">${esc(sc.vec)}</span>` : ""}</p>
        ${k ? `<p class="note" style="margin:6px 0 0">CISA: incluída em ${esc(k.added)}. Ação pedida: ${esc(k.action || "")}</p>` : ""}
        ${refs.length ? `<details style="margin-top:6px"><summary class="note">Referências (${(cve.references || []).length})</summary><ul style="margin:4px 0 0 18px;padding:0">${refs.map(r => `<li><a href="${esc(M.safeUrl(r.url))}" target="_blank" rel="noopener">${esc(r.url.replace(/^https?:\/\//, "").slice(0, 90))}</a>${(r.tags || []).length ? ` <small class="note">${esc(r.tags.join(", "))}</small>` : ""}</li>`).join("")}</ul></details>` : ""}
      </div>`;
    }).join("") + `<p class="note">Fontes: NVD (NIST), EPSS (FIRST) e catálogo KEV (CISA). A NVD limita consultas sem chave a algumas por minuto.</p>`;
  }catch(err){
    out.innerHTML = `<p class="empty">Não consegui consultar a NVD agora (${esc(err.message || err)}). Ela limita consultas seguidas: espere 30 segundos e tente de novo, ou busque direto em <a href="https://nvd.nist.gov/vuln/search" target="_blank" rel="noopener">nvd.nist.gov</a>.</p>`;
  }
});

/* ================= Hashes ================= */
/* MD5 (RFC 1321), só para comparar com hashes antigos; não use para segurança */
function md5(bytes){
  const K = new Uint32Array(64), S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
  for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296);
  const n = bytes.length, len = ((n + 8) >>> 6 << 6) + 64, m = new Uint8Array(len); m.set(bytes); m[n] = 0x80;
  const bits = n * 8; const dv = new DataView(m.buffer);
  dv.setUint32(len - 8, bits >>> 0, true); dv.setUint32(len - 4, Math.floor(bits / 4294967296), true);
  let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
  for (let off = 0; off < len; off += 64){
    let A = a0, B = b0, C = c0, D = d0;
    for (let i = 0; i < 64; i++){
      let F, g;
      if (i < 16){ F = (B & C) | (~B & D); g = i; }
      else if (i < 32){ F = (D & B) | (~D & C); g = (5*i + 1) % 16; }
      else if (i < 48){ F = B ^ C ^ D; g = (3*i + 5) % 16; }
      else { F = C ^ (B | ~D); g = (7*i) % 16; }
      F = (F + A + K[i] + dv.getUint32(off + g*4, true)) >>> 0;
      A = D; D = C; C = B; B = (B + ((F << S[i]) | (F >>> (32 - S[i])))) >>> 0;
    }
    a0 = (a0 + A) >>> 0; b0 = (b0 + B) >>> 0; c0 = (c0 + C) >>> 0; d0 = (d0 + D) >>> 0;
  }
  const o = new DataView(new ArrayBuffer(16)); [a0, b0, c0, d0].forEach((v, i) => o.setUint32(i*4, v, true));
  return [...new Uint8Array(o.buffer)].map(b => b.toString(16).padStart(2, "0")).join("");
}
M.md5 = md5;
const hexOf = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
async function hashAll(bytes){
  const r = [["MD5", bytes.length <= 64e6 ? md5(bytes) : "arquivo grande demais para MD5 aqui"]];
  for (const a of ["SHA-1", "SHA-256", "SHA-384", "SHA-512"]) r.push([a, hexOf(await crypto.subtle.digest(a, bytes))]);
  return r;
}
function showHashes(rows, note){
  $("#hs-out").innerHTML = rows.map(([k, v]) => `<div class="hrow"><b>${esc(k)}</b><span>${esc(v)}</span><button type="button" class="btn small" data-copy="${esc(v)}">Copiar</button></div>`).join("") + (note ? `<p class="note">${note}</p>` : "");
}
let hsT = null;
$("#hs-in").addEventListener("input", () => { clearTimeout(hsT); hsT = setTimeout(async () => { const t = $("#hs-in").value; $("#hs-fn").textContent = ""; if (!t){ $("#hs-out").innerHTML = ""; return; } showHashes(await hashAll(new TextEncoder().encode(t)), "Texto em UTF-8, sem quebra de linha no fim."); }, 150); });
$("#hs-file").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 500e6){ $("#hs-out").innerHTML = `<p class="note">Arquivo acima de 500 MB: use o comando do sistema (certutil -hashfile ou sha256sum).</p>`; return; }
  $("#hs-fn").textContent = `${f.name} · ${fmtN(f.size)} bytes · calculando…`;
  showHashes(await hashAll(new Uint8Array(await f.arrayBuffer())), "Compare com o hash publicado pelo fabricante para saber se o arquivo é o original.");
  $("#hs-fn").textContent = `${f.name} · ${fmtN(f.size)} bytes`;
});
document.addEventListener("click", async e => { const b = e.target.closest("[data-copy]"); if (!b) return; try{ await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copiado"; setTimeout(() => b.textContent = "Copiar", 1200); }catch(err){} });

const HID = [
  [/^\$2[abxy]?\$\d\d\$[./A-Za-z0-9]{53}$/, "bcrypt", "Feito para senhas; lento de propósito. Bom."],
  [/^\$argon2(id|i|d)\$/, "Argon2", "Padrão moderno para senhas. Ótimo."],
  [/^\$scrypt\$|^\$7\$/, "scrypt", "Feito para senhas. Bom."],
  [/^\$6\$/, "SHA-512 crypt (Linux /etc/shadow)", "Com salt e várias rodadas. Aceitável."],
  [/^\$5\$/, "SHA-256 crypt (Linux)", "Com salt e rodadas. Aceitável."],
  [/^\$1\$/, "MD5 crypt", "Antigo e fraco."],
  [/^\$apr1\$/, "MD5 Apache (htpasswd)", "Antigo e fraco."],
  [/^pbkdf2_sha256\$/, "PBKDF2-SHA256 (Django)", "Bom, se tiver muitas iterações."],
  [/^\{SSHA\}/, "SSHA (LDAP)", "SHA-1 com salt. Fraco."],
  [/^[a-f0-9]{32}$/i, "MD5, NTLM ou MD4", "Mesmo formato: MD5 (arquivos, sites antigos) e NTLM (senhas do Windows). Ambos fracos para senha."],
  [/^[a-f0-9]{40}$/i, "SHA-1 (ou RIPEMD-160)", "Fraco para senhas e já quebrado para assinatura."],
  [/^[a-f0-9]{56}$/i, "SHA-224 ou SHA3-224", ""],
  [/^[a-f0-9]{64}$/i, "SHA-256 (ou SHA3-256, BLAKE2s)", "Bom para arquivos; para senhas só com salt e esticamento (PBKDF2, bcrypt)."],
  [/^[a-f0-9]{96}$/i, "SHA-384", ""],
  [/^[a-f0-9]{128}$/i, "SHA-512 (ou SHA3-512, Whirlpool)", ""],
  [/^[a-f0-9]{8}$/i, "CRC32 ou Adler-32", "Só detecta erro de transmissão; não é segurança."],
  [/^[a-f0-9]{16}$/i, "MySQL antigo (pré-4.1) ou meio MD5", "Muito fraco."],
  [/^\*[A-F0-9]{40}$/, "MySQL 4.1+ (SHA-1 duplo)", "Fraco."],
  [/^[A-Za-z0-9+/]{27}=$/, "SHA-1 em Base64", ""],
  [/^[A-Za-z0-9+/]{43}=$/, "SHA-256 em Base64", ""]
];
$("#hi-in").addEventListener("input", () => {
  const v = $("#hi-in").value.trim(); if (!v){ $("#hi-out").innerHTML = ""; return; }
  const m = HID.filter(([re]) => re.test(v));
  $("#hi-out").innerHTML = m.length ? m.map(([, n, d]) => `<p style="margin:0 0 6px"><b>${esc(n)}</b>${d ? `<br><span class="note">${esc(d)}</span>` : ""}</p>`).join("") + `<p class="note">${v.length} caracteres. A identificação é pelo formato; dois algoritmos podem gerar o mesmo formato.</p>` : `<p class="note">Formato não reconhecido (${v.length} caracteres). Pode ser Base64, um token ou ter espaços/quebras sobrando.</p>`;
});

/* ================= Senhas ================= */
const WORDS = "abacate,abelha,agulha,alface,algodao,amora,anzol,arara,areia,arvore,azeite,bacia,balde,banana,barco,batata,bigode,bolacha,bolota,borracha,brisa,cabide,cacau,cadeado,caderno,cajado,caju,camelo,caneca,canoa,capivara,caracol,carimbo,castelo,cavalo,cebola,cenoura,cereja,chave,chinelo,chuva,cimento,cipreste,cobre,coelho,colmeia,cometa,coruja,cravo,cristal,diamante,elefante,escada,esponja,estrela,faisca,farol,feijao,ferradura,figo,floresta,formiga,fumaca,funil,gaivota,galho,garrafa,girafa,girassol,goiaba,granito,gaveta,ilha,janela,jarra,jabuti,jasmim,lagarto,lanterna,lapis,laranja,leque,limao,lontra,lua,madeira,mamao,mandioca,manga,martelo,melancia,mel,mochila,moeda,montanha,morango,mosaico,navio,neblina,ninho,nuvem,oceano,onda,orvalho,ovelha,palmeira,panela,papagaio,pedra,peixe,pena,pepino,pera,pipoca,pirata,planeta,polvo,ponte,quiabo,raposa,rede,relogio,remo,rio,rocha,sabao,sapato,semente,serra,sino,sorvete,tambor,tatu,telhado,tesoura,tigela,tijolo,tomate,tucano,uva,vela,vulcao,xicara,zebra".split(",");
const rnd = n => { const a = new Uint32Array(1), lim = Math.floor(4294967296 / n) * n; do crypto.getRandomValues(a); while (a[0] >= lim); return a[0] % n; };
$("#pw-go").onclick = () => {
  const L = Math.max(8, Math.min(128, +$("#pw-len").value || 20));
  if ($("#pw-words").checked){ const n = Math.max(4, Math.round(L / 5)); $("#pw-out").value = Array.from({length:n}, () => WORDS[rnd(WORDS.length)]).join("-") + "-" + rnd(100); }
  else { const set = "abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789" + ($("#pw-sym").checked ? "!@#$%&*?-_=+." : ""); $("#pw-out").value = Array.from({length:L}, () => set[rnd(set.length)]).join(""); }
  $("#pw-out").select();
};
$("#pt-show").onchange = e => $("#pt-in").type = e.target.checked ? "text" : "password";
function strength(p){
  let pool = 0; if (/[a-z]/.test(p)) pool += 26; if (/[A-Z]/.test(p)) pool += 26; if (/\d/.test(p)) pool += 10; if (/[^a-zA-Z0-9]/.test(p)) pool += 33;
  let bits = p.length * Math.log2(pool || 1);
  const bad = [];
  if (/^(.)\1+$/.test(p)) { bits = 4; bad.push("um caractere repetido"); }
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|qwer|asdf|zxcv)/i.test(p)){ bits -= 15; bad.push("sequência de teclado ou números"); }
  if (/(senha|password|admin|brasil|qwerty|123456|iloveyou|amor|deus)/i.test(p)){ bits -= 25; bad.push("palavra muito usada em senhas"); }
  if (/(19|20)\d\d/.test(p)){ bits -= 8; bad.push("parece um ano"); }
  bits = Math.max(0, bits);
  const sec = Math.pow(2, bits) / 2 / 1e10; /* 10 bilhões de tentativas por segundo, ataque offline a hash rápido */
  const t = sec < 1 ? "na hora" : sec < 3600 ? Math.round(sec/60) + " minutos" : sec < 86400*365 ? Math.round(sec/86400) + " dias" : sec < 1e3*86400*365 ? Math.round(sec/86400/365) + " anos" : "mais de mil anos";
  return {bits, t, bad};
}
$("#pt-in").addEventListener("input", () => {
  const p = $("#pt-in").value; if (!p){ $("#pt-out").innerHTML = ""; return; }
  const s = strength(p), c = s.bits < 40 ? "#e9695f" : s.bits < 65 ? "#e9b25f" : "#4cc38a";
  $("#pt-out").innerHTML = `<p style="margin:8px 0 0"><span class="pill" style="color:${c}">${Math.round(s.bits)} bits</span> Quebra estimada num ataque offline: <b>${esc(s.t)}</b>.</p>${s.bad.length ? `<p class="note" style="margin:4px 0 0">Atenção: ${esc(s.bad.join("; "))}.</p>` : ""}`;
});
$("#pt-go").onclick = async () => {
  const p = $("#pt-in").value; if (!p) return;
  const h = hexOf(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(p))).toUpperCase(), pre = h.slice(0, 5), suf = h.slice(5);
  const box = document.createElement("p"); box.className = "note"; box.textContent = "Consultando…"; $("#pt-out").appendChild(box);
  try{
    const t = await M.get(`https://api.pwnedpasswords.com/range/${pre}`, {type:"text", timeout:20000});
    const line = t.split(/\r?\n/).find(l => l.split(":")[0] === suf), n = line ? +line.split(":")[1] : 0;
    box.innerHTML = n ? `<b style="color:#e9695f">Essa senha já apareceu ${fmtN(n)} vezes em vazamentos.</b> Não use em lugar nenhum.` : `<b style="color:#4cc38a">Não aparece nos vazamentos conhecidos.</b> Isso não garante que seja forte.`;
  }catch(e){ box.textContent = "Não consegui consultar agora: " + (e.message || e); }
};

/* ================= Sub-rede ================= */
const ip2n = s => { const p = s.split(".").map(Number); if (p.length !== 4 || p.some(x => !Number.isInteger(x) || x < 0 || x > 255)) return null; return ((p[0] << 24) >>> 0) + (p[1] << 16) + (p[2] << 8) + p[3]; };
const n2ip = n => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
const mask = pfx => pfx === 0 ? 0 : (0xFFFFFFFF << (32 - pfx)) >>> 0;
function ipKind(n){
  const a = n >>> 24, b = (n >>> 16) & 255;
  if (a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)) return "privada (RFC 1918)";
  if (a === 127) return "loopback"; if (a === 169 && b === 254) return "link-local (sem DHCP)";
  if (a === 100 && b >= 64 && b <= 127) return "CGNAT da operadora"; if (a >= 224 && a <= 239) return "multicast"; if (a >= 240) return "reservada";
  return "pública";
}
function subnet(){
  const v = $("#sn").value.trim(); let ip, pfx;
  const m1 = v.match(/^([\d.]+)\s*\/\s*(\d{1,2})$/), m2 = v.match(/^([\d.]+)\s+([\d.]+)$/);
  if (m1){ ip = ip2n(m1[1]); pfx = +m1[2]; }
  else if (m2){ ip = ip2n(m2[1]); const mk = ip2n(m2[2]); if (mk != null){ const bin = mk.toString(2).padStart(32, "0"); pfx = /^1*0*$/.test(bin) ? bin.indexOf("0") < 0 ? 32 : bin.indexOf("0") : null; } }
  else { ip = ip2n(v); pfx = 24; }
  if (ip == null || pfx == null || pfx > 32){ $("#sn-out").innerHTML = `<p class="note">Use o formato 192.168.0.10/24 ou 192.168.0.10 255.255.255.0.</p>`; return; }
  const mk = mask(pfx), net = (ip & mk) >>> 0, bc = (net | (~mk >>> 0)) >>> 0, total = Math.pow(2, 32 - pfx);
  const hosts = pfx >= 31 ? total : total - 2, first = pfx >= 31 ? net : net + 1, last = pfx >= 31 ? bc : bc - 1;
  const rows = [["Rede", n2ip(net) + "/" + pfx], ["Máscara", n2ip(mk)], ["Curinga (ACL)", n2ip(~mk >>> 0)], ["Broadcast", pfx >= 31 ? "—" : n2ip(bc)],
    ["Primeiro e último host", n2ip(first) + " a " + n2ip(last)], ["Hosts utilizáveis", fmtN(hosts)], ["Tipo", ipKind(ip)],
    ["Máscara em binário", mk.toString(2).padStart(32, "0").replace(/(.{8})(?!$)/g, "$1.")]];
  let html = `<dl class="kv">${rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd style="font-family:var(--f-mono)">${esc(v)}</dd>`).join("")}</dl>`;
  const sp = +$("#sn-split").value;
  if (sp && sp > pfx && sp <= 32){
    const n = Math.pow(2, sp - pfx), size = Math.pow(2, 32 - sp), show = Math.min(n, 64);
    html += `<p class="note" style="margin:10px 0 4px">${fmtN(n)} sub-redes /${sp}, com ${fmtN(sp >= 31 ? size : size - 2)} hosts cada${n > show ? ` (mostrando ${show})` : ""}:</p><div style="max-height:220px;overflow:auto;font:12.5px var(--f-mono)">${Array.from({length:show}, (_, i) => { const s = net + i*size; return `${n2ip(s)}/${sp}  →  ${n2ip(s + (sp >= 31 ? 0 : 1))} a ${n2ip(s + size - (sp >= 31 ? 1 : 2))}`; }).join("<br>")}</div>`;
  }
  $("#sn-out").innerHTML = html;
}
$("#f-sn").addEventListener("submit", e => { e.preventDefault(); subnet(); });
$("#sn-split").addEventListener("input", subnet);

const PORTS = [[20,"FTP (dados)","Transferência de arquivos sem criptografia"],[21,"FTP","Login em texto puro; prefira SFTP"],[22,"SSH","Acesso remoto seguro; alvo constante de força bruta"],[23,"Telnet","Acesso remoto sem criptografia; não deveria estar exposto"],[25,"SMTP","Envio de e-mail entre servidores"],[53,"DNS","Resolução de nomes; aberto para fora pode ser usado em ataques de amplificação"],[67,"DHCP","Distribui IPs na rede local"],[69,"TFTP","Transferência sem senha; usado por roteadores e telefones IP"],[80,"HTTP","Web sem criptografia"],[110,"POP3","Leitura de e-mail sem criptografia"],[123,"NTP","Hora; servidores mal configurados amplificam ataques"],[135,"MS RPC","Windows; não deve ficar exposto à internet"],[137,"NetBIOS","Compartilhamento Windows antigo"],[139,"NetBIOS/SMB","Compartilhamento Windows antigo"],[143,"IMAP","E-mail sem criptografia"],[161,"SNMP","Gerência de equipamentos; comunidade 'public' é falha clássica"],[389,"LDAP","Diretório (Active Directory)"],[443,"HTTPS","Web com TLS"],[445,"SMB","Compartilhamento Windows; vetor do WannaCry quando exposto"],[465,"SMTPS","Envio de e-mail com TLS"],[500,"IKE","VPN IPsec"],[514,"Syslog","Logs sem autenticação"],[587,"SMTP (envio)","Envio autenticado de e-mail"],[636,"LDAPS","LDAP com TLS"],[853,"DNS sobre TLS","DNS cifrado"],[993,"IMAPS","E-mail com TLS"],[995,"POP3S","E-mail com TLS"],[1080,"SOCKS","Proxy"],[1194,"OpenVPN","VPN"],[1433,"MS SQL Server","Banco de dados; não deve ficar exposto"],[1521,"Oracle DB","Banco de dados"],[1883,"MQTT","Mensagens IoT sem TLS (comum em ESP32)"],[1900,"SSDP/UPnP","Descoberta de aparelhos; não deve ficar exposto"],[2049,"NFS","Arquivos em rede (Linux)"],[2375,"Docker API","Sem TLS dá controle total do servidor"],[3000,"Dev (Node, Grafana)","Painéis e servidores de desenvolvimento"],[3306,"MySQL/MariaDB","Banco de dados; não deve ficar exposto"],[3389,"RDP","Área de trabalho remota do Windows; muito atacada"],[5060,"SIP","Telefonia IP"],[5353,"mDNS","Descoberta na rede local (Bonjour)"],[5432,"PostgreSQL","Banco de dados"],[5900,"VNC","Tela remota; muitas vezes sem senha"],[6379,"Redis","Banco em memória; sem senha por padrão em versões antigas"],[8080,"HTTP alternativo","Proxies e painéis"],[8443,"HTTPS alternativo","Painéis de administração"],[8883,"MQTT com TLS","IoT"],[9100,"Impressora (JetDirect)","Impressão direta"],[9200,"Elasticsearch","Banco de busca; vazamentos frequentes quando exposto"],[11211,"Memcached","Cache; usado em ataques de amplificação"],[27017,"MongoDB","Banco de dados; vazamentos frequentes quando exposto"],[51820,"WireGuard","VPN"]];
function ports(){
  const q = ($("#pr-q").value || "").trim().toLowerCase();
  const l = PORTS.filter(([p, n, d]) => !q || String(p) === q || `${p} ${n} ${d}`.toLowerCase().includes(q));
  $("#pr-out").innerHTML = l.length ? `<table class="tbl" style="width:100%;font-size:13px">${l.map(([p, n, d]) => `<tr><td style="font-family:var(--f-mono);width:60px">${p}</td><td><b>${esc(n)}</b><br><span class="note">${esc(d)}</span></td></tr>`).join("")}</table>` : `<p class="note">Nenhuma porta na lista.</p>`;
}
$("#pr-q").addEventListener("input", ports);

/* ================= Wardriving (CSV WiGLE) ================= */
const SECS = [["open","Aberta","#e9695f"],["wep","WEP","#f08a4b"],["wpa","WPA","#e9b25f"],["wpa2","WPA2","#4cc38a"],["wpa3","WPA3","#3B9EDB"]];
const secOf = a => { a = String(a || "").toUpperCase(); return /WPA3|SAE|OWE/.test(a) ? "wpa3" : /WPA2|RSN/.test(a) ? "wpa2" : /WPA/.test(a) ? "wpa" : /WEP/.test(a) ? "wep" : "open"; };
function csvRows(t){
  const out = []; let row = [], cur = "", q = false;
  for (let i = 0; i < t.length; i++){ const c = t[i];
    if (q){ if (c === '"'){ if (t[i+1] === '"'){ cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === ","){ row.push(cur); cur = ""; } else if (c === "\n" || c === "\r"){ if (c === "\r" && t[i+1] === "\n") i++; row.push(cur); out.push(row); row = []; cur = ""; } else cur += c; }
  if (cur || row.length){ row.push(cur); out.push(row); }
  return out;
}
const wf = {nets:[], on:new Set(SECS.map(s => s[0])), map:null, layer:null};
$("#wf-file").addEventListener("change", async e => {
  const f = e.target.files[0]; if (!f) return;
  if (f.size > 80e6){ $("#wf-sum").textContent = "Arquivo grande demais (máx. 80 MB)."; return; }
  let rows = csvRows(await f.text()).filter(r => r.length > 1);
  if (rows[0] && /^WigleWifi/i.test(rows[0][0])) rows.shift();
  const H = (rows.shift() || []).map(h => h.trim().toLowerCase());
  const col = n => H.findIndex(h => n.includes(h));
  const ci = {mac:col(["mac","bssid"]), ssid:col(["ssid"]), auth:col(["authmode","encryption","capabilities"]), ch:col(["channel"]), rssi:col(["rssi"]), lat:col(["currentlatitude","latitude","lat"]), lon:col(["currentlongitude","longitude","lon"]), type:col(["type"]), seen:col(["firstseen"])};
  if (ci.mac < 0 || ci.lat < 0 || ci.lon < 0){ $("#wf-sum").textContent = "Não reconheci o formato. O arquivo precisa ter as colunas MAC, CurrentLatitude e CurrentLongitude (formato WiGLE)."; return; }
  const by = new Map(); let other = 0;
  for (const r of rows){
    const type = ci.type >= 0 ? (r[ci.type] || "").toUpperCase() : "WIFI";
    if (type && type !== "WIFI"){ other++; continue; }
    const lat = parseFloat(r[ci.lat]), lon = parseFloat(r[ci.lon]), mac = (r[ci.mac] || "").toLowerCase();
    if (!mac || !isFinite(lat) || !isFinite(lon) || (lat === 0 && lon === 0)) continue;
    const rssi = parseInt(r[ci.rssi]) || -100, prev = by.get(mac);
    if (!prev || rssi > prev.rssi) by.set(mac, {mac, ssid:r[ci.ssid] || "", auth:r[ci.auth] || "", sec:secOf(r[ci.auth]), ch:r[ci.ch] || "", rssi, lat, lon, seen:ci.seen >= 0 ? r[ci.seen] : ""});
  }
  wf.nets = [...by.values()];
  const cnt = k => wf.nets.filter(n => n.sec === k).length;
  $("#wf-sum").textContent = `${fmtN(wf.nets.length)} redes Wi-Fi únicas em ${f.name}${other ? ` · ${fmtN(other)} registros de Bluetooth/celular ignorados` : ""}.`;
  $("#wf-filt").innerHTML = SECS.map(([k, n, c]) => `<button type="button" class="wf-chip" data-sec="${k}" aria-pressed="${wf.on.has(k)}"><i style="background:${c}"></i>${n} · ${fmtN(cnt(k))}</button>`).join("");
  drawWifi();
});
$("#wf-filt").addEventListener("click", e => { const b = e.target.closest("[data-sec]"); if (!b) return; const k = b.dataset.sec; wf.on.has(k) ? wf.on.delete(k) : wf.on.add(k); b.setAttribute("aria-pressed", wf.on.has(k)); drawWifi(); });
function drawWifi(){
  const box = $("#wf-map"); box.style.display = "block";
  if (!wf.map){
    wf.map = L.map(box, {preferCanvas:true, worldCopyJump:true});
    L.tileLayer("https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}.png", {subdomains:"abcd", maxZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> © <a href="https://carto.com/" target="_blank" rel="noopener">CARTO</a>'}).addTo(wf.map);
  }
  wf.layer?.remove(); wf.layer = L.layerGroup().addTo(wf.map);
  const col = Object.fromEntries(SECS.map(s => [s[0], s[2]])), name = Object.fromEntries(SECS.map(s => [s[0], s[1]]));
  const vis = wf.nets.filter(n => wf.on.has(n.sec));
  vis.forEach(n => L.circleMarker([n.lat, n.lon], {radius:4, weight:1, color:"#0008", fillColor:col[n.sec], fillOpacity:.85})
    .bindPopup(`<b>${esc(n.ssid || "(rede oculta)")}</b><br><span style="font-family:monospace">${esc(n.mac)}</span><br>${esc(name[n.sec])} · canal ${esc(n.ch)} · ${n.rssi} dBm<br><small>${esc(n.auth)}</small>`).addTo(wf.layer));
  if (vis.length) wf.map.fitBounds(L.latLngBounds(vis.map(n => [n.lat, n.lon])).pad(.1), {maxZoom:17});
  setTimeout(() => wf.map.invalidateSize(), 50);
  const weak = wf.nets.filter(n => n.sec === "open" || n.sec === "wep").sort((a, b) => b.rssi - a.rssi).slice(0, 60);
  const chans = {}; wf.nets.forEach(n => { if (n.ch) chans[n.ch] = (chans[n.ch] || 0) + 1; });
  const topCh = Object.entries(chans).sort((a, b) => b[1] - a[1]).slice(0, 8);
  $("#wf-out").innerHTML = `<div class="grid"><div class="card"><h2>Redes abertas ou com WEP</h2>${weak.length ? `<table class="tbl" style="width:100%;font-size:13px"><tr><th>Rede</th><th>Segurança</th><th>Sinal</th></tr>${weak.map(n => `<tr><td>${esc(n.ssid || "(oculta)")}<br><small class="note" style="font-family:var(--f-mono)">${esc(n.mac)}</small></td><td>${esc(name[n.sec])}</td><td>${n.rssi} dBm</td></tr>`).join("")}</table>` : `<p class="note">Nenhuma.</p>`}<p class="note">Aberta sem portal ou com WEP: qualquer pessoa por perto lê o tráfego. Se for sua, mude para WPA2 ou WPA3.</p></div>
    <div class="card"><h2>Canais mais cheios</h2>${topCh.map(([c, n]) => `<div class="hrow" style="grid-template-columns:70px 1fr 60px"><b>canal ${esc(c)}</b><span style="background:var(--gold);height:8px;border-radius:4px;width:${Math.round(n / topCh[0][1] * 100)}%"></span><span>${fmtN(n)}</span></div>`).join("")}<p class="note">Para o seu roteador em 2,4 GHz, escolha entre 1, 6 e 11 o menos ocupado.</p></div></div>`;
}

/* rota: desenha quando a aba é aberta */
function onRoute(){ const h = location.hash.slice(1); if (h === "rede"){ if (!$("#sn-out").innerHTML) subnet(); if (!$("#pr-out").innerHTML) ports(); } if (h === "wifi" && wf.map) setTimeout(() => wf.map.invalidateSize(), 50); }
window.addEventListener("hashchange", onRoute); onRoute();
})();
