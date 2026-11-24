/* Clície · Kit · Rádio LoRa e ESP32
   - Meshtastic: conecta um nó (Heltec V3 etc.) por USB (Web Serial) ou Bluetooth (Web Bluetooth), lista os nós da rede,
     troca mensagens no canal principal e publica as posições para a camada "Rede Meshtastic" do Monitor (mesmo aparelho).
   - Monitor serial: texto puro de qualquer placa (ESP32, Arduino), com envio de comandos, reinício e log.
   - Calculadora LoRa: tempo no ar, sensibilidade, alcance teórico e horizonte de rádio. Tudo funciona sem internet. */
(function(){
"use strict";
const $ = s => document.querySelector(s), esc = M.esc;
const hasSerial = "serial" in navigator, hasBT = "bluetooth" in navigator;
const KEY = "mesh";

/* ---------- Meshtastic ---------- */
const st = {dev:null, tr:null, me:null, nodes:new Map(), msgs:[], status:"desconectado"};
const hex = n => "!" + (n >>> 0).toString(16).padStart(8, "0");
const ago = t => { if (!t) return "—"; const s = Math.max(0, Math.round(Date.now()/1000 - t)); return s < 60 ? s + " s" : s < 3600 ? Math.round(s/60) + " min" : s < 86400 ? Math.round(s/3600) + " h" : Math.round(s/86400) + " d"; };
const dist = (a, b) => { if (a?.lat == null || b?.lat == null) return null; const R = 6371, r = Math.PI/180, dl = (b.lat-a.lat)*r, dn = (b.lon-a.lon)*r; const x = Math.sin(dl/2)**2 + Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin(dn/2)**2; return 2*R*Math.asin(Math.sqrt(x)); };
const km = d => d == null ? "—" : d < 1 ? Math.round(d*1000) + " m" : d.toFixed(d < 10 ? 2 : 1) + " km";

function node(num){ let n = st.nodes.get(num); if (!n){ n = {num, id:hex(num)}; st.nodes.set(num, n); } return n; }
function setPos(n, p){
  if (!p) return; const lat = p.latitudeI ? p.latitudeI / 1e7 : null, lon = p.longitudeI ? p.longitudeI / 1e7 : null;
  if (lat == null || lon == null || (lat === 0 && lon === 0)) return;
  n.lat = lat; n.lon = lon; if (p.altitude) n.alt = p.altitude; n.posAt = Math.round(Date.now()/1000);
}
function setUser(n, u){ if (!u) return; n.name = u.longName || n.name; n.short = u.shortName || n.short;
  try{ const hw = Meshtastic.Protobuf.Mesh.HardwareModel[u.hwModel]; if (hw && hw !== "UNSET") n.hw = hw; }catch(e){} }
function setMetrics(n, m){ if (!m) return; if (m.batteryLevel != null && m.batteryLevel > 0) n.bat = m.batteryLevel; if (m.voltage) n.volt = +m.voltage.toFixed(2); if (m.channelUtilization != null) n.chUtil = +m.channelUtilization.toFixed(1); }

let saveT = null;
function publish(){ /* o Monitor lê isto (aba aberta no mesmo aparelho atualiza sozinha) */
  clearTimeout(saveT); saveT = setTimeout(() => {
    const nodes = [...st.nodes.values()].map(n => ({num:n.num, id:n.id, name:n.name, short:n.short, hw:n.hw, lat:n.lat, lon:n.lon, alt:n.alt, bat:n.bat, snr:n.snr, hops:n.hops, last:n.last, me:n.num === st.me}));
    M.store.set(KEY, {at:Date.now(), me:st.me, nodes});
  }, 400);
}

function render(){
  const me = st.nodes.get(st.me);
  $("#mx-st").innerHTML = `<span class="stat ${st.dev ? "ok" : ""}"><i></i><span>${esc(st.status)}</span></span>` + (me ? ` <span class="note">Seu nó: <b>${esc(me.name || me.id)}</b> (${esc(me.id)})${me.bat ? " · bateria " + me.bat + "%" : ""}</span>` : "");
  $("#mx-dis").hidden = !st.dev; $("#mx-usb").hidden = $("#mx-bt").hidden = !!st.dev;
  const list = [...st.nodes.values()].sort((a, b) => (b.num === st.me) - (a.num === st.me) || (b.last || 0) - (a.last || 0));
  $("#mx-nodes").innerHTML = list.length ? `<table class="tbl"><thead><tr><th>Nó</th><th>Visto</th><th>Sinal</th><th>Bateria</th><th>Distância</th><th>Posição</th></tr></thead><tbody>${list.map(n => {
      const d = n.num === st.me ? null : dist(me, n);
      return `<tr><td><b>${esc(n.short || "")}</b> ${esc(n.name || n.id)}${n.num === st.me ? ' <span class="note">(você)</span>' : ""}<br><small class="note">${esc(n.id)}${n.hw ? " · " + esc(n.hw) : ""}${n.hops != null && n.num !== st.me ? " · " + n.hops + (n.hops === 1 ? " salto" : " saltos") : ""}</small></td>
        <td>${n.num === st.me ? "agora" : ago(n.last)}</td><td>${n.snr != null && n.num !== st.me ? n.snr.toFixed(1) + " dB" : "—"}</td><td>${n.bat ? n.bat + "%" : "—"}</td><td>${km(d)}</td>
        <td>${n.lat != null ? `<a href="https://www.openstreetmap.org/?mlat=${n.lat}&mlon=${n.lon}#map=15/${n.lat}/${n.lon}" target="_blank" rel="noopener">${n.lat.toFixed(5)}, ${n.lon.toFixed(5)}</a>${n.alt ? `<br><small class="note">${n.alt} m</small>` : ""}` : '<span class="note">sem GPS</span>'}</td></tr>`; }).join("")}</tbody></table>
      <p class="note">As posições aparecem no <a href="index.html#mesh">Monitor</a>, na camada "Rede Meshtastic" (só neste aparelho).</p>`
    : `<p class="note">${st.dev ? "Esperando a lista de nós…" : "Conecte um nó para ver a rede."}</p>`;
  $("#mx-log").innerHTML = st.msgs.slice(-80).map(m => `<div class="mx-m${m.mine ? " mine" : ""}"><small>${esc(new Date(m.t).toLocaleTimeString("pt-BR", {hour:"2-digit", minute:"2-digit"}))} · ${esc(m.who)}</small>${esc(m.text)}</div>`).join("") || '<p class="note">Mensagens do canal principal aparecem aqui.</p>';
  const lg = $("#mx-log"); lg.scrollTop = lg.scrollHeight;
  $("#mx-send").disabled = !st.dev;
}

function who(num){ const n = st.nodes.get(num); return n ? (n.name || n.short || n.id) : hex(num); }

async function connect(kind){
  if (kind === "usb" && !hasSerial) return say("Este navegador não fala com a porta USB. Use Chrome ou Edge no computador.");
  if (kind === "bt" && !hasBT) return say("Este navegador não tem Bluetooth web. Use Chrome ou Edge (computador ou Android).");
  try{
    st.status = "carregando biblioteca…"; render();
    await M.loadScript("vendor/meshtastic.min.js");
    const {MeshDevice, TransportWebSerial, TransportWebBluetooth, Types} = window.Meshtastic;
    st.status = kind === "usb" ? "escolha a porta da placa…" : "escolha o aparelho Bluetooth…"; render();
    const tr = kind === "usb" ? await TransportWebSerial.create(115200) : await TransportWebBluetooth.create();
    const dev = new MeshDevice(tr);
    try{ dev.log.settings.minLevel = 5; }catch(e){}
    st.dev = dev; st.tr = tr; st.nodes.clear(); st.me = null;
    const E = dev.events;
    E.onDeviceStatus.subscribe(s => { const name = Types.DeviceStatusEnum[s] || s;
      st.status = ({DeviceConnecting:"conectando…", DeviceConnected:"conectado, lendo configuração…", DeviceConfiguring:"lendo configuração…", DeviceConfigured:"conectado", DeviceDisconnected:"desconectado", DeviceReconnecting:"reconectando…", DeviceRestarting:"reiniciando…"})[name] || String(name).replace(/^Device/, "").toLowerCase();
      if (name === "DeviceDisconnected"){ st.dev = null; }
      render(); });
    E.onMyNodeInfo.subscribe(i => { st.me = i.myNodeNum; node(st.me); render(); publish(); });
    E.onNodeInfoPacket.subscribe(i => { const n = node(i.num); setUser(n, i.user); setPos(n, i.position); setMetrics(n, i.deviceMetrics);
      if (i.snr) n.snr = i.snr; if (i.lastHeard) n.last = i.lastHeard; if (i.hopsAway != null) n.hops = i.hopsAway; render(); publish(); });
    E.onUserPacket.subscribe(p => { setUser(node(p.from), p.data); node(p.from).last = Math.round(Date.now()/1000); render(); publish(); });
    E.onPositionPacket.subscribe(p => { const n = node(p.from); setPos(n, p.data); n.last = Math.round(Date.now()/1000); render(); publish(); });
    E.onTelemetryPacket.subscribe(p => { const v = p.data?.variant; if (v?.case === "deviceMetrics"){ setMetrics(node(p.from), v.value); render(); publish(); } });
    E.onMeshPacket.subscribe(p => { if (p.from && p.from !== st.me){ const n = node(p.from); n.last = Math.round(Date.now()/1000); if (p.rxSnr) n.snr = p.rxSnr; } });
    E.onMessagePacket.subscribe(m => { if (m.from === st.me) return; st.msgs.push({t:m.rxTime ? +m.rxTime : Date.now(), who:who(m.from), text:String(m.data), mine:false}); render(); });
    render();
    await dev.configure();
  }catch(e){
    st.dev = null; st.status = "desconectado";
    render(); if (e && e.name !== "NotFoundError") say("Não conectou: " + (e.message || e) + ". Confira o cabo (precisa ser de dados), se outra aba ou o app oficial não está usando a placa, e tente de novo.");
  }
}
async function disconnect(){ try{ await st.dev?.disconnect(); }catch(e){} try{ await st.tr?.disconnect(); }catch(e){} st.dev = null; st.status = "desconectado"; render(); }
async function send(){
  const t = $("#mx-in").value.trim(); if (!t || !st.dev) return;
  if (new TextEncoder().encode(t).length > 200) return say("Mensagem longa demais: o limite é cerca de 200 caracteres.");
  $("#mx-in").value = "";
  const m = {t:Date.now(), who:"você · enviando…", text:t, mine:true}; st.msgs.push(m); render();
  try{ await st.dev.sendText(t, "broadcast", true, 0); m.who = "você · entregue à rede"; }
  catch(e){ m.who = "você · sem confirmação"; }
  render();
}
function say(t){ $("#mx-msg").textContent = t; $("#mx-msg").hidden = !t; }

/* ---------- Monitor serial ---------- */
const sr = {port:null, reader:null, lines:[], keep:true};
async function srOpen(){
  if (!hasSerial) return srSay("Este navegador não fala com a porta USB. Use Chrome ou Edge no computador.");
  if (st.dev) return srSay("Desconecte o Meshtastic primeiro: a porta só atende um de cada vez.");
  try{
    sr.port = await navigator.serial.requestPort();
    await sr.port.open({baudRate:+$("#sr-baud").value});
    srSay(""); srState(); sr.keep = true; srRead();
  }catch(e){ if (e.name !== "NotFoundError") srSay("Não abriu a porta: " + e.message + ". Feche o Arduino IDE, o app do Meshtastic ou outra aba que esteja usando a placa."); sr.port = null; srState(); }
}
async function srRead(){
  const dec = new TextDecoder(); let buf = "";
  while (sr.port && sr.port.readable && sr.keep){
    sr.reader = sr.port.readable.getReader();
    try{
      for (;;){ const {value, done} = await sr.reader.read(); if (done) break;
        buf += dec.decode(value, {stream:true}); const parts = buf.split(/\r?\n/); buf = parts.pop();
        if (parts.length) srAdd(parts); if (buf.length > 2000){ srAdd([buf]); buf = ""; } }
    }catch(e){ srAdd(["[erro de leitura: " + e.message + "]"]); }
    finally{ try{ sr.reader.releaseLock(); }catch(e){} }
  }
}
function srAdd(arr){
  const ts = $("#sr-ts").checked ? new Date().toLocaleTimeString("pt-BR") + "  " : "";
  arr.forEach(l => sr.lines.push(ts + l)); if (sr.lines.length > 3000) sr.lines.splice(0, sr.lines.length - 3000);
  const o = $("#sr-out"), atEnd = o.scrollTop + o.clientHeight >= o.scrollHeight - 30;
  o.textContent = sr.lines.join("\n"); if (atEnd) o.scrollTop = o.scrollHeight;
}
async function srClose(){ sr.keep = false; try{ await sr.reader?.cancel(); }catch(e){} try{ await sr.port?.close(); }catch(e){} sr.port = null; srState(); }
async function srSend(){
  const v = $("#sr-in").value; if (!sr.port?.writable) return;
  const end = {crlf:"\r\n", lf:"\n", none:""}[$("#sr-end").value];
  const w = sr.port.writable.getWriter(); try{ await w.write(new TextEncoder().encode(v + end)); srAdd(["> " + v]); $("#sr-in").value = ""; } finally{ w.releaseLock(); }
}
async function srReset(){ /* pulso no EN do ESP32 pelas linhas DTR/RTS, como o botão RST */
  if (!sr.port) return;
  try{ await sr.port.setSignals({dataTerminalReady:false, requestToSend:true}); await new Promise(r => setTimeout(r, 120)); await sr.port.setSignals({dataTerminalReady:false, requestToSend:false}); srAdd(["[placa reiniciada]"]); }
  catch(e){ srSay("Esta placa não aceita reinício pelo cabo. Use o botão RST."); }
}
function srState(){ const on = !!sr.port; $("#sr-open").hidden = on; $("#sr-close").hidden = !on; $("#sr-reset").disabled = $("#sr-send").disabled = !on; $("#sr-baud").disabled = on; }
function srSay(t){ $("#sr-msg").textContent = t; $("#sr-msg").hidden = !t; }
function srSave(){ const b = new Blob([sr.lines.join("\n")], {type:"text/plain"}), a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = "serial-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".txt"; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

/* ---------- Calculadora LoRa ---------- */
const PRESETS = {LONG_FAST:[11,250,5], LONG_MODERATE:[11,125,8], LONG_SLOW:[12,125,8], MEDIUM_FAST:[9,250,5], MEDIUM_SLOW:[10,250,5], SHORT_FAST:[7,250,5], SHORT_SLOW:[8,250,5], SHORT_TURBO:[7,500,5]};
const SNRLIM = {7:-7.5, 8:-10, 9:-12.5, 10:-15, 11:-17.5, 12:-20};
function calc(){
  const v = id => parseFloat($(id).value);
  const pre = $("#lc-pre").value; if (pre !== "custom"){ const [sf, bw, cr] = PRESETS[pre]; $("#lc-sf").value = sf; $("#lc-bw").value = bw; $("#lc-cr").value = cr; }
  ["#lc-sf","#lc-bw","#lc-cr"].forEach(i => $(i).disabled = pre !== "custom");
  const sf = v("#lc-sf"), bw = v("#lc-bw") * 1e3, cr = v("#lc-cr") - 4, pl = v("#lc-pl"), f = v("#lc-f"), pt = v("#lc-pt"), g = v("#lc-g") * 2, loss = v("#lc-l"), h1 = v("#lc-h1"), h2 = v("#lc-h2");
  const ts = Math.pow(2, sf) / bw, de = ts > 0.016 ? 1 : 0, npre = 16;
  const nPay = 8 + Math.max(Math.ceil((8*pl - 4*sf + 28 + 16) / (4*(sf - 2*de))) * (cr + 4), 0);
  const toa = (npre + 4.25) * ts + nPay * ts;
  const sens = -174 + 10*Math.log10(bw) + 6 + SNRLIM[sf];
  const budget = pt + g - loss - sens;
  const dFree = Math.pow(10, (budget - 32.44 - 20*Math.log10(f)) / 20);         /* km, espaço livre */
  /* km, modelo Okumura-Hata urbano (cidade média): grosseiro, mas na ordem de grandeza certa para antenas baixas */
  const hb = Math.max(1, Math.max(h1, h2)), hm = Math.max(1, Math.min(h1, h2)), lf = Math.log10(f);
  const ahm = (1.1*lf - 0.7)*hm - (1.56*lf - 0.8);
  const dUrban = Math.pow(10, (budget - (69.55 + 26.16*lf - 13.82*Math.log10(hb) - ahm)) / (44.9 - 6.55*Math.log10(hb)));
  const horiz = 4.12 * (Math.sqrt(h1) + Math.sqrt(h2));                          /* km, horizonte de rádio com refração */
  const fres = 8.656 * Math.sqrt(Math.min(dFree, horiz) / (f / 1000));           /* m, 1ª zona de Fresnel no meio */
  const fmt = x => x >= 100 ? Math.round(x) + " km" : x >= 1 ? x.toFixed(1) + " km" : Math.round(x*1000) + " m";
  $("#lc-out").innerHTML = `<table class="tbl">
    <tr><td>Tempo no ar por mensagem</td><td><b>${(toa*1000).toFixed(0)} ms</b></td></tr>
    <tr><td>Taxa de dados</td><td>${(sf * (bw) / Math.pow(2, sf) * (4/(cr+4)) / 1000).toFixed(2)} kbps</td></tr>
    <tr><td>Sensibilidade do receptor</td><td>${sens.toFixed(1)} dBm</td></tr>
    <tr><td>Orçamento do enlace</td><td>${budget.toFixed(1)} dB</td></tr>
    <tr><td>Alcance em visada limpa (teórico)</td><td><b>${fmt(Math.min(dFree, horiz))}</b>${dFree > horiz ? ` <small class="note">limitado pelo horizonte (${fmt(horiz)})</small>` : ""}</td></tr>
    <tr><td>Em cidade, com prédios e árvores (estimativa)</td><td>${fmt(Math.min(dUrban, horiz))}</td></tr>
    <tr><td>Horizonte de rádio com essas alturas</td><td>${fmt(horiz)}</td></tr>
    <tr><td>Folga livre necessária no meio do caminho</td><td>${fres.toFixed(1)} m de raio (zona de Fresnel)</td></tr>
  </table><p class="note">Na prática, a altura da antena pesa mais que a potência: subir de 2 m para 10 m costuma valer mais que qualquer ajuste de rádio. A regra de ocupação do canal limita mensagens longas e frequentes.</p>`;
}

/* ---------- montagem ---------- */
$("#mx-usb").onclick = () => connect("usb");
$("#mx-bt").onclick = () => connect("bt");
$("#mx-dis").onclick = disconnect;
$("#mx-form").onsubmit = e => { e.preventDefault(); send(); };
$("#mx-clear").onclick = () => { if (confirm("Apagar as posições salvas da rede neste aparelho?")){ M.store.set(KEY, null); st.nodes.clear(); render(); } };
$("#sr-open").onclick = srOpen; $("#sr-close").onclick = srClose; $("#sr-reset").onclick = srReset; $("#sr-save").onclick = srSave;
$("#sr-clr").onclick = () => { sr.lines = []; $("#sr-out").textContent = ""; };
$("#sr-form").onsubmit = e => { e.preventDefault(); srSend(); };
document.querySelectorAll("#lc input, #lc select").forEach(x => x.addEventListener("input", calc));
if (!hasSerial && !hasBT) say("Este navegador não conecta em placas. Use Chrome ou Edge no computador (USB ou Bluetooth) ou Chrome no Android (Bluetooth).");
/* restaura a última rede vista, para consulta offline */
const saved = M.store.get(KEY, null);
if (saved && saved.nodes){ st.me = saved.me; saved.nodes.forEach(n => st.nodes.set(n.num, Object.assign({}, n))); st.status = "desconectado · última rede vista " + new Date(saved.at).toLocaleString("pt-BR", {day:"2-digit", month:"2-digit", hour:"2-digit", minute:"2-digit"}); }
render(); srState(); calc();
window.addEventListener("beforeunload", () => { if (st.dev) disconnect(); if (sr.port) srClose(); });
})();
