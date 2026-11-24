/* Extrai de um texto colado: e-mails, telefones, links, domínios, perfis (@), CNPJs, IPs e carteiras cripto.
   Só olha o texto que você mandou; não consulta nada na internet. */

const uniq = (a, max = 30) => [...new Set(a)].slice(0, max);

function cnpjValido(d){
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const calc = n => { let s = 0, p = n - 7; for (let i = 0; i < n; i++){ s += +d[i] * p--; if (p < 2) p = 9; } const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return calc(12) === +d[12] && calc(13) === +d[13];
}
const fmtCnpj = d => `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12)}`;

function fmtTel(d){
  let n = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d, pre = d.startsWith("55") && d.length >= 12 ? "+55 " : "";
  if (n.length === 11) return `${pre}(${n.slice(0, 2)}) ${n.slice(2, 7)}-${n.slice(7)}`;
  if (n.length === 10) return `${pre}(${n.slice(0, 2)}) ${n.slice(2, 6)}-${n.slice(6)}`;
  return d;
}

export function extrair(texto){
  let t = String(texto || "").slice(0, 60000);
  const out = {emails:[], links:[], dominios:[], perfis:[], cnpjs:[], telefones:[], ips:[], carteiras:[]};

  out.emails = uniq([...t.matchAll(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/g)].map(m => m[0].replace(/[.,;:]+$/, "").toLowerCase()));
  out.links = uniq([...t.matchAll(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi)].map(m => m[0].replace(/[.,;:!?]+$/, "")));
  const hosts = [];
  out.links.forEach(l => { try{ hosts.push(new URL(/^www\./i.test(l) ? "http://" + l : l).hostname.replace(/^www\./, "").toLowerCase()); }catch(e){} });
  out.emails.forEach(e => hosts.push(e.split("@")[1]));
  out.dominios = uniq(hosts);

  /* o restante da busca ignora e-mails e links já achados, para não confundir números e @ de dentro deles */
  let r = t.replace(/[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(?:\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}/g, " ").replace(/\b(?:https?:\/\/|www\.)[^\s<>"')\]]+/gi, " ");

  out.perfis = uniq([...r.matchAll(/(?<![\w.@])@([A-Za-z0-9_.]{3,30})\b/g)].map(m => "@" + m[1].replace(/\.+$/, "")));

  const cn = [...r.matchAll(/(?<!\d)\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?!\d)/g)].map(m => m[0].replace(/\D/g, "")).filter(cnpjValido);
  out.cnpjs = uniq(cn.map(fmtCnpj));
  const cnSet = new Set(cn);
  r = r.replace(/(?<!\d)\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}(?!\d)/g, m => cnSet.has(m.replace(/\D/g, "")) ? " " : m);

  const IP = /(?<![\d.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?!\d)(?!\.\d)/g;
  out.ips = uniq([...r.matchAll(IP)].map(m => m[0]));
  r = r.replace(IP, " ");

  const CART = [/\b0x[a-fA-F0-9]{40}\b/g, /\bbc1[a-z0-9]{25,60}\b/g];
  out.carteiras = uniq(CART.flatMap(re => [...r.matchAll(re)].map(m => m[0])));
  CART.forEach(re => { r = r.replace(re, " "); });

  const tel = [];
  for (const m of r.matchAll(/(?<![\d])(?:\+?\s?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?\d{4}[\s.-]?\d{4}(?![\d])/g)){
    const d = m[0].replace(/\D/g, ""), n = d.startsWith("55") && d.length >= 12 ? d.slice(2) : d;
    if (n.length !== 10 && n.length !== 11) continue;
    const ddd = +n.slice(0, 2); if (ddd < 11 || ddd > 99) continue;
    if (n.length === 11 && n[2] !== "9") continue;
    if (n.length === 10 && !/[2-5]/.test(n[2])) continue;
    tel.push(fmtTel(d));
  }
  for (const m of r.matchAll(/\+(?!55)\d{1,3}[\s.-]?\(?\d{1,4}\)?(?:[\s.-]?\d{2,5}){2,4}/g)){
    const d = m[0].replace(/\D/g, ""); if (d.length >= 9 && d.length <= 15) tel.push("+" + d);
  }
  out.telefones = uniq(tel);
  return out;
}

export const ROT = {telefones:"Telefones", emails:"E-mails", perfis:"Perfis (@)", links:"Links", dominios:"Domínios", cnpjs:"CNPJs", ips:"Endereços IP", carteiras:"Carteiras cripto"};
/* domínios vêm dos e-mails e links, então não contam como item à parte */
export const total = o => Object.keys(ROT).filter(k => k !== "dominios").reduce((n, k) => n + (o[k]?.length || 0), 0);

/* texto simples para devolver como arquivo .txt */
export function comoTxt(o){
  return Object.entries(ROT).filter(([k]) => o[k]?.length).map(([k, t]) => `${t} (${o[k].length})\n` + o[k].map(x => "  " + x).join("\n")).join("\n\n") + "\n";
}
