/* Bot de Telegram da Clície (versão no navegador: envia e responde enquanto o Monitor está aberto).
   Várias pessoas: cada uma toca em Iniciar, o dono aprova, e cada uma escolhe no próprio bot o que receber. */
(function(){
"use strict";
const PREF_DEF = {sigAlto:true, sigElev:false, kw:true, wallets:true, quake:true, inc:true, incAll:true, incIds:[]};
const PREF_TXT = {sigAlto:"Sinais fortes", sigElev:"Sinais moderados", kw:"Alertas por palavra", inc:"Notícias dos incidentes", wallets:"Carteiras que se mexeram", quake:"Terremotos 6+"};
const DEF = {token:"", chat:"", on:false, subs:{}, offset:0, me:""};
const tg = M.tg = {};
const h = s => String(s ?? "").replace(/[&<>"]/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
tg.h = h;
const siteUrl = p => /^https?:/.test(p || "") ? p : (location.origin + location.pathname.replace(/[^/]*$/, "") + (p || ""));

/* configuração: o dono (chat) sempre é um inscrito aprovado */
tg.cfg = () => {
  const raw = M.store.get("tg", {});
  const c = Object.assign({}, DEF, raw);
  c.token = String(c.token || "").replace(/\s+/g, "");
  c.subs = Object.assign({}, c.subs || {});
  if (c.chat && !c.subs[c.chat]){
    /* migra as opções antigas do painel para o dono */
    const p = {}; Object.keys(PREF_DEF).forEach(k => p[k] = raw[k] ?? PREF_DEF[k]);
    c.subs[c.chat] = {name:"você (dono)", status:"ok", owner:true, prefs:p, since:Date.now()};
  }
  for (const s of Object.values(c.subs)) s.prefs = Object.assign({}, PREF_DEF, s.prefs || {});
  return c;
};
tg.save = c => M.store.set("tg", c);
tg.ready = () => { const c = tg.cfg(); return c.on && c.token && c.chat; };
const subsOk = c => Object.entries(c.subs).filter(([, s]) => s.status === "ok");

async function call(method, body, cfg, signal){
  const c = cfg || tg.cfg();
  const url = `https://api.telegram.org/bot${c.token}/${method}`;
  const opt = {method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body || {}), signal};
  let r;
  try{ r = await fetch(url, opt); }
  catch(e){ if (e.name === "AbortError") throw e; const px = M.proxyFor && M.proxyFor(url); if (!px || !location.protocol.startsWith("http")) throw new Error("sem conexão com o Telegram"); r = await fetch(px, opt); }
  const j = await r.json().catch(() => ({}));
  if (!j.ok){
    if (r.status === 401 || r.status === 404) throw new Error("token do bot inválido");
    if (r.status === 400 && /chat not found/i.test(j.description || "")) throw new Error("chat não encontrado: mande /start para o bot primeiro");
    if (r.status === 403) throw new Error("o bot foi bloqueado ou removido do grupo");
    if (r.status === 409) throw new Error("outra aba já está atendendo o bot");
    throw new Error(j.description || ("o Telegram respondeu " + r.status));
  }
  return j.result;
}
tg.call = call;

/* fila de envio: ~1 mensagem por segundo */
const queue = []; let busy = false;
async function pump(){
  if (busy) return; busy = true;
  while (queue.length){
    const {method, body, cfg} = queue.shift();
    try{ await call(method, body, cfg); M.store.set("tgLastOk", Date.now()); }
    catch(e){
      M.store.set("tgLastErr", {t:Date.now(), msg:e.message});
      if (/bloqueado/.test(e.message) && body.chat_id){ const c = tg.cfg(); const s = c.subs[body.chat_id]; if (s && !s.owner){ s.status = "parou"; tg.save(c); } }
    }
    await new Promise(r => setTimeout(r, 1100));
  }
  busy = false;
}
const sendTo = (chat, text, extra) => { const c = tg.cfg(); if (!c.token || !chat) return; queue.push({method:"sendMessage", body:Object.assign({chat_id:chat, text:text.slice(0, 4000), parse_mode:"HTML", disable_web_page_preview:true}, extra || {}), cfg:c}); pump(); };
tg.send = text => sendTo(tg.cfg().chat, text);
/* manda para todos os inscritos aprovados que querem este tipo de alerta */
function broadcast(pref, text, incId){
  const c = tg.cfg(); if (!c.on || !c.token) return 0;
  let n = 0;
  for (const [id, s] of subsOk(c)){
    const p = s.prefs; if (!p[pref]) continue;
    if (incId && !(p.incAll || (p.incIds || []).includes(incId))) continue;
    sendTo(id, text); n++;
  }
  return n;
}

/* não repete o mesmo alerta, nem com a Clície aberta em mais de uma aba */
function claim(key){
  const sent = M.store.get("tgSent", {});
  if (sent[key]) return false;
  sent[key] = Date.now();
  M.store.set("tgSent", Object.fromEntries(Object.entries(sent).sort((a,b) => b[1] - a[1]).slice(0, 600)));
  return true;
}

/* ---------- alertas ---------- */
const LV = {alto:"🔴 Sinal forte", elev:"🟠 Sinal moderado", mon:"🟡 Sinal fraco"};
const sigText = s => `🌻 <b>Clície · ${LV[s.level]}</b>\n<b>${h(s.title)}</b>\n${h(s.rule)}: ${h(s.why)}\n\n` + s.ev.slice(0, 5).map(e => `• <i>${h(e.src)}</i>: ${e.url ? `<a href="${h(siteUrl(e.url))}">${h(e.text)}</a>` : h(e.text)}`).join("\n");
tg.signals = list => {
  if (!tg.ready()) return;
  for (const s of list){
    const pref = s.level === "alto" ? "sigAlto" : s.level === "elev" ? "sigElev" : null; if (!pref) continue;
    if (!claim("sig:" + s.id + ":" + s.level)) continue;
    broadcast(pref, sigText(s) + `\n\n<a href="${h(siteUrl("sintese.html#cruzar:sinais"))}">Ver na Clície</a>`);
  }
};
tg.keywords = hits => {
  if (!tg.ready()) return;
  const fresh = hits.filter(x => claim("kw:" + x.url)); if (!fresh.length) return;
  broadcast("kw", `🌻 <b>Clície · alerta por palavra</b>\n` + fresh.slice(0, 8).map(x => `• <b>${h(x.term)}</b>: <a href="${h(x.url)}">${h(x.title)}</a> <i>(${h(x.domain || "")})</i>`).join("\n") + (fresh.length > 8 ? `\n… e mais ${fresh.length - 8}` : ""));
};
tg.wallets = (inc, moved) => {
  if (!tg.ready()) return;
  const fresh = moved.filter(w => claim("w:" + w.addr + ":" + (w.movedAt || 0))); if (!fresh.length) return;
  broadcast("wallets", `🌻 <b>Clície · dinheiro em movimento</b>\n<b>${h(inc.name)}</b>: ${fresh.length} carteira(s) vigiada(s) se mexeram.\n` + fresh.slice(0, 6).map(w => `• ${h(M.CHAINS[w.chain]?.n || w.chain)} <code>${h(w.addr.slice(0, 10))}…${h(w.addr.slice(-6))}</code>${w.label ? " · " + h(w.label) : ""}: <a href="${h(M.CHAINS[w.chain]?.explorer(w.addr) || "")}">explorador</a>`).join("\n") + `\n\n<a href="${h(siteUrl("incidentes.html#" + inc.id))}">Abrir o incidente</a>`, inc.id);
};
tg.quake = q => {
  if (!tg.ready() || !(q.mag >= 6)) return;
  if (!claim("q:" + q.title + ":" + Math.round(q.t / 60000))) return;
  broadcast("quake", `🌻 <b>Clície · terremoto forte</b>\n<b>${h(q.title)}</b>${q.tsunami ? "\n⚠️ Alerta de tsunami" : ""}\n${h(q.meta || "")} · ${h(new Date(q.t).toLocaleString("pt-BR"))}`);
};
/* matérias novas sobre incidentes acompanhados */
tg.incidentNews = (inc, arts) => {
  const key = "tgIncSeen:" + inc.id;
  const seen = new Set(M.store.get(key, []));
  const first = !seen.size;
  const fresh = arts.filter(a => a.url && !seen.has(a.url));
  arts.forEach(a => seen.add(a.url));
  M.store.set(key, [...seen].slice(-500));
  if (first || !fresh.length || !tg.ready()) return; /* na primeira leitura só memoriza o que já existia */
  broadcast("inc", `🌻 <b>Clície · novidade em incidente</b>\n<b>${h(inc.name)}</b>: ${fresh.length} matéria(s) nova(s)\n` + fresh.slice(0, 5).map(a => `• <a href="${h(a.url)}">${h(a.title)}</a> <i>(${h(a.domain || "")})</i>`).join("\n") + (fresh.length > 5 ? `\n… e mais ${fresh.length - 5}` : "") + `\n\n<a href="${h(siteUrl("incidentes.html#" + inc.id))}">Abrir o incidente</a>`, inc.id);
};

/* ---------- respostas a comandos e botões ---------- */
let ctx = {};
const kb = rows => ({reply_markup:{inline_keyboard:rows}});
function menuKb(p){
  return kb([
    ...Object.entries(PREF_TXT).map(([k, t]) => [{text:`${p[k] ? "✅" : "⬜"} ${t}`, callback_data:"p:" + k}]),
    [{text:"📂 Escolher incidentes", callback_data:"il"}],
    [{text:"🔕 Parar de receber", callback_data:"stop"}]
  ]);
}
function incKb(p){
  const list = M.allIncidents();
  return kb([
    [{text:`${p.incAll ? "✅" : "⬜"} Todos os incidentes (inclusive novos)`, callback_data:"ia"}],
    ...list.map(i => [{text:`${p.incAll || (p.incIds||[]).includes(i.id) ? "✅" : "⬜"} ${i.short || i.name}`.slice(0, 40), callback_data:"f:" + i.id.slice(0, 50)}, {text:"📄 Resumo", callback_data:"r:" + i.id.slice(0, 50)}]),
    [{text:"⬅️ Voltar às opções", callback_data:"m"}]
  ]);
}
async function incSummary(i){
  let cov = M.incidentCached(i);
  if (!cov){ try{ cov = await M.incidentCoverage(i); }catch(e){ cov = []; } }
  let span = "7 dias";
  if (!cov.length && !i.facts){ try{ cov = await M.incidentCoverage(i, 30); span = "30 dias"; }catch(e){} }
  const day = cov.filter(a => Date.now() - a.t < 864e5).length;
  let facts = i.facts || i.ai?.facts;
  if (!facts && cov.length && M.autoSynopsis) facts = M.autoSynopsis(i, cov, M._db)?.facts;
  const ws = M.wallets.all().filter(w => w.inc === i.id), mv = ws.filter(w => w.moved).length;
  return `📄 <b>${h(i.name)}</b>\n<i>${h(i.kind || "Incidente")}</i>\n\n` +
    (facts?.length ? facts.slice(0, 5).map(f => `• ${h(f)}`).join("\n") + "\n\n" : "Ainda não há matérias sobre um ataque com esse nome nos últimos 30 dias. Confira os termos do incidente na Clície.\n\n") +
    `📰 ${cov.length} matérias em ${span} · ${day} nas últimas 24h` + (ws.length ? `\n💸 ${ws.length} carteiras vigiadas${mv ? ` · ${mv} se mexeram` : ""}` : "") +
    (cov.slice(0, 3).length ? `\n\n<b>Últimas:</b>\n` + cov.slice(0, 3).map(a => `• <a href="${h(a.url)}">${h(a.title)}</a>`).join("\n") : "") +
    `\n\n<a href="${h(siteUrl("incidentes.html#" + i.id))}">Abrir na Clície</a>`;
}
const HELP = `🌻 <b>Clície Alertas</b>\n\n/opcoes · escolher o que receber\n/incidentes · seguir incidentes e ver resumos\n/sinais · sinais ativos agora\n/resumo · síntese do dia das suas frentes\n/mercados · dólar, bolsa, petróleo…\n/emalta · o que está em alta no Google\n/parar · deixar de receber\n/ajuda · esta lista`;

async function onMessage(m){
  const c = tg.cfg();
  const chat = String(m.chat.id);
  const who = m.chat.title || [m.from?.first_name, m.from?.last_name].filter(Boolean).join(" ") || m.from?.username || chat;
  const cmd = (m.text || "").trim().split(/\s+/)[0].replace(/@.*$/, "").toLowerCase();
  if (!cmd.startsWith("/")) return;
  let s = c.subs[chat];
  if (cmd === "/start" || cmd === "/entrar"){
    if (!c.chat){ c.chat = chat; tg.save(c); return sendTo(chat, `🌻 Você agora é o dono deste bot.\n\n${HELP}`); }
    if (s?.status === "ok") return sendTo(chat, `Você já está recebendo os alertas.\n\n${HELP}`);
    c.subs[chat] = {name:who, user:m.from?.username || "", status:"pendente", prefs:Object.assign({}, PREF_DEF), since:Date.now()}; tg.save(c);
    sendTo(chat, "🌻 Pedido enviado. Você começa a receber os alertas da Clície assim que o dono aprovar.");
    sendTo(c.chat, `👤 <b>${h(who)}</b>${m.from?.username ? " (@" + h(m.from.username) + ")" : ""} quer receber os alertas da Clície.`, kb([[{text:"✅ Aprovar", callback_data:"a:" + chat}, {text:"✖️ Recusar", callback_data:"x:" + chat}]]));
    return;
  }
  if (!s || s.status !== "ok") return sendTo(chat, s?.status === "pendente" ? "Seu pedido ainda está aguardando aprovação." : "Mande /start para pedir acesso aos alertas.");
  if (cmd === "/opcoes" || cmd === "/config" || cmd === "/menu") return sendTo(chat, "⚙️ <b>O que você quer receber?</b>\nToque para ligar ou desligar.", menuKb(s.prefs));
  if (cmd === "/incidentes") return sendTo(chat, "📂 <b>Incidentes</b>\nEscolha os que quer acompanhar ou peça o resumo.", incKb(s.prefs));
  if (cmd === "/sinais"){
    const list = (ctx.signals?.() || []).slice(0, 5);
    return sendTo(chat, list.length ? list.map(sigText).join("\n\n— — —\n\n") : "Nenhum sinal ativo agora. Um sinal aparece quando duas ou mais fontes concordam.");
  }
  if (cmd === "/resumo" || cmd === "/sintese"){
    const ai = M.brief && M.brief.cached();
    if (ai && Date.now() - ai.at < 8 * 3600e3) return sendTo(chat, h(M.brief.aiText(ai)) + `\n\n<a href="${h(siteUrl("sintese.html"))}">Abrir a síntese completa</a>`);
    if (!M.synth) return sendTo(chat, "A síntese não está disponível agora.");
    const list = M.allIncidents().map(inc => { const r = M.incidentReport(inc, 7); return r ? {inc, arts:r.kept} : null; }).filter(Boolean);
    if (!list.length) return sendTo(chat, "Ainda estou juntando as manchetes. Abra o Monitor por alguns minutos e tente de novo.");
    const b = M.synth.build(list, {mkt:ctx.markets?.() || {}});
    return sendTo(chat, "🌻 <b>Síntese da Clície</b>\n\n" + h(M.synth.text(b)) + `\n\n<a href="${h(siteUrl("sintese.html"))}">Abrir a síntese completa</a>`);
  }
  if (cmd === "/mercados" || cmd === "/dolar"){
    const mk = ctx.markets?.() || {};
    const line = k => { const q = mk[k]; if (!q || q.v == null) return null; return `• ${h(q.n)}: <b>${h(M.fmtMkt(q))}</b>${q.pct != null ? ` (${q.pct > 0 ? "▲" : q.pct < 0 ? "▼" : ""}${Math.abs(q.pct).toFixed(2)}%)` : ""}`; };
    return sendTo(chat, `📈 <b>Mercados</b>\n` + ["usd","eur","btc","ibov","brent","oil","gold","spx","selic","ipca"].map(line).filter(Boolean).join("\n"));
  }
  if (cmd === "/emalta"){
    const g = (ctx.trends?.() || []).slice(0, 10);
    return sendTo(chat, g.length ? `🔥 <b>Em alta no Google Brasil</b>\n` + g.map((t, i) => `${i+1}. ${h(t.title)} <i>${h(t.traffic || "")}</i>`).join("\n") : "Ainda carregando o que está em alta. Tente em instantes.");
  }
  if (cmd === "/parar"){ if (s.owner) return sendTo(chat, "Você é o dono: para desligar, desmarque “Enviar alertas” no painel da Clície."); s.status = "parou"; tg.save(c); return sendTo(chat, "🔕 Pronto, você não recebe mais alertas. Mande /start para voltar."); }
  return sendTo(chat, HELP);
}
async function onCallback(q){
  const c = tg.cfg();
  const chat = String(q.message?.chat?.id || q.from.id);
  const s = c.subs[chat];
  const d = q.data || "";
  const answer = text => call("answerCallbackQuery", {callback_query_id:q.id, text:text || ""}).catch(() => {});
  const edit = (text, markup) => call("editMessageText", Object.assign({chat_id:chat, message_id:q.message.message_id, text, parse_mode:"HTML", disable_web_page_preview:true}, markup || {})).catch(() => {});
  if (d.startsWith("a:") || d.startsWith("x:")){
    if (chat !== c.chat) return answer("Só o dono aprova.");
    const id = d.slice(2), t = c.subs[id]; if (!t) return answer("Pedido não encontrado.");
    if (d[0] === "a"){ t.status = "ok"; tg.save(c); sendTo(id, `✅ Acesso aprovado. Você vai receber os alertas da Clície.\n\n${HELP}`, menuKb(t.prefs)); edit(`✅ <b>${h(t.name)}</b> aprovado.`); return answer("Aprovado"); }
    delete c.subs[id]; tg.save(c); sendTo(id, "Seu pedido não foi aprovado."); edit(`✖️ <b>${h(t.name)}</b> recusado.`); return answer("Recusado");
  }
  if (!s || s.status !== "ok") return answer("Mande /start primeiro.");
  const p = s.prefs;
  if (d.startsWith("p:")){ const k = d.slice(2); if (k in PREF_TXT){ p[k] = !p[k]; tg.save(c); } edit("⚙️ <b>O que você quer receber?</b>\nToque para ligar ou desligar.", menuKb(p)); return answer(`${PREF_TXT[k]}: ${p[k] ? "ligado" : "desligado"}`); }
  if (d === "m"){ edit("⚙️ <b>O que você quer receber?</b>\nToque para ligar ou desligar.", menuKb(p)); return answer(); }
  if (d === "il"){ edit("📂 <b>Incidentes</b>\nEscolha os que quer acompanhar ou peça o resumo.", incKb(p)); return answer(); }
  if (d === "ia"){ p.incAll = !p.incAll; if (p.incAll) p.inc = true; tg.save(c); edit("📂 <b>Incidentes</b>\nEscolha os que quer acompanhar ou peça o resumo.", incKb(p)); return answer(p.incAll ? "Seguindo todos" : "Escolha um por um"); }
  if (d.startsWith("f:")){
    const id = M.allIncidents().find(i => i.id.slice(0, 50) === d.slice(2))?.id; if (!id) return answer("Incidente não encontrado.");
    if (p.incAll){ p.incAll = false; p.incIds = M.allIncidents().map(i => i.id); }
    p.incIds = p.incIds.includes(id) ? p.incIds.filter(x => x !== id) : p.incIds.concat([id]); p.inc = true; tg.save(c);
    edit("📂 <b>Incidentes</b>\nEscolha os que quer acompanhar ou peça o resumo.", incKb(p)); return answer(p.incIds.includes(id) ? "Seguindo" : "Deixou de seguir");
  }
  if (d.startsWith("r:")){ const i = M.allIncidents().find(x => x.id.slice(0, 50) === d.slice(2)); if (!i) return answer("Incidente não encontrado."); answer("Montando o resumo…"); sendTo(chat, await incSummary(i)); return; }
  if (d === "stop"){ if (s.owner) return answer("Você é o dono: desligue no painel da Clície."); s.status = "parou"; tg.save(c); edit("🔕 Você não recebe mais alertas. Mande /start para voltar."); return answer("Parou"); }
  answer();
}

/* ---------- escuta do bot: só uma aba atende de cada vez ---------- */
const TAB = Math.random().toString(36).slice(2);
let polling = false, ctl = null;
function leader(){
  const l = M.store.get("tgLead", null);
  if (!l || l.id === TAB || Date.now() - l.t > 45e3){ M.store.set("tgLead", {id:TAB, t:Date.now()}); return true; }
  return false;
}
async function poll(){
  if (polling) return; polling = true;
  while (true){
    const c = tg.cfg();
    if (!c.on || !c.token || !c.chat){ await new Promise(r => setTimeout(r, 15000)); continue; }
    if (!leader()){ await new Promise(r => setTimeout(r, 20000)); continue; }
    try{
      ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
      const ups = await call("getUpdates", {offset:c.offset || 0, timeout:20, allowed_updates:["message","callback_query"]}, c, ctl.signal);
      clearTimeout(tm);
      for (const u of ups || []){
        const cc = tg.cfg(); cc.offset = u.update_id + 1; tg.save(cc);
        try{ if (u.message) await onMessage(u.message); else if (u.callback_query) await onCallback(u.callback_query); }catch(e){ console.warn("bot", e); }
      }
      M.store.set("tgLead", {id:TAB, t:Date.now()}); M.store.set("tgPollOk", Date.now());
    }catch(e){ if (e.name !== "AbortError"){ M.store.set("tgPollErr", {t:Date.now(), msg:e.message}); await new Promise(r => setTimeout(r, 15000)); } }
  }
}
/* chamado pela home: liga os comandos e a vigilância dos incidentes */
tg.startBot = function(fns){
  ctx = fns || {};
  poll();
  /* matérias novas dos incidentes: uma consulta a cada 7 s, ciclo a cada 15 min */
  const cycle = async () => {
    const c = tg.cfg();
    if (tg.ready() && subsOk(c).some(([, s]) => s.prefs.inc)){
      for (const inc of M.allIncidents()){
        try{ tg.incidentNews(inc, await M.incidentCoverage(inc)); }catch(e){}
        await new Promise(r => setTimeout(r, 7000));
      }
    }
    setTimeout(cycle, 15*60e3);
  };
  setTimeout(cycle, 40000);
  /* registra os comandos no menu do Telegram */
  const c = tg.cfg();
  if (c.token && !M.store.get("tgCmds2")) call("setMyCommands", {commands:[{command:"opcoes", description:"Escolher o que receber"},{command:"incidentes", description:"Seguir incidentes e ver resumos"},{command:"resumo", description:"Síntese do dia"},{command:"sinais", description:"Sinais ativos agora"},{command:"mercados", description:"Dólar, bolsa, petróleo"},{command:"emalta", description:"Em alta no Google Brasil"},{command:"parar", description:"Deixar de receber"},{command:"ajuda", description:"Lista de comandos"}]}).then(() => M.store.set("tgCmds2", 1)).catch(() => {});
};

/* ---------- painel na home ---------- */
tg.panel = function(el){
  const c = tg.cfg(); const err = M.store.get("tgLastErr", null), ok = M.store.get("tgLastOk", 0);
  const own = c.subs[c.chat]?.prefs || PREF_DEF;
  const people = Object.entries(c.subs).filter(([id]) => id !== c.chat);
  const link = c.me ? `https://t.me/${c.me}` : "";
  el.innerHTML = `
    <ol class="tg-steps">
      <li>No Telegram, abra <a href="https://t.me/BotFather" target="_blank" rel="noopener">@BotFather</a>, mande <code>/newbot</code> e escolha um nome. Ele responde com o <b>token</b>.</li>
      <li>Cole o token aqui e mande <code>/start</code> para o seu bot.</li>
      <li>Clique em <b>Enviar teste</b> e marque <b>Enviar alertas</b>.</li>
    </ol>
    <div class="row" style="gap:6px"><div class="field grow"><label class="label" for="tg-token">Token do bot</label><input id="tg-token" type="password" autocomplete="off" placeholder="123456:ABC…" value="${M.esc(c.token)}"></div>
      <div class="field" style="flex:0 1 150px"><label class="label" for="tg-chat">Seu chat</label><input id="tg-chat" type="text" placeholder="preenchido sozinho" value="${M.esc(c.chat)}"></div></div>
    <div class="row" style="gap:6px;margin-top:8px"><button class="btn small" type="button" id="tg-find">Descobrir chat</button><button class="btn small" type="button" id="tg-test">Enviar teste</button>
      <label class="tg-on"><input type="checkbox" id="tg-on" ${c.on ? "checked" : ""}> Enviar alertas</label></div>
    <span class="label" style="display:block;margin-top:12px">O que você recebe</span>
    <div class="tg-opts">${Object.entries(PREF_TXT).map(([k, t]) => `<label><input type="checkbox" data-o="${k}" ${own[k] ? "checked" : ""}> ${t}</label>`).join("")}</div>
    <span class="label" style="display:block;margin-top:12px">Outras pessoas</span>
    <p class="note" style="margin:4px 0 6px">Mande ${link ? `o link <a href="${M.esc(link)}" target="_blank" rel="noopener">${M.esc(link.replace("https://", ""))}</a>` : "o link do seu bot (t.me/nome_do_bot)"} para quem você quiser. A pessoa toca em Iniciar, você aprova no Telegram e ela escolhe no próprio bot o que receber, com /opcoes e /incidentes.</p>
    <ul class="tg-people">${people.length ? people.map(([id, s]) => `<li><span><b>${M.esc(s.name)}</b>${s.user ? ` <span class="muted">@${M.esc(s.user)}</span>` : ""}<small>${s.status === "ok" ? "recebendo" : s.status === "pendente" ? "aguardando aprovação" : "parou de receber"} · ${Object.entries(PREF_TXT).filter(([k]) => s.prefs[k]).length} tipos de alerta</small></span>
      <span>${s.status === "pendente" ? `<button class="btn small primary" type="button" data-ap="${M.esc(id)}">Aprovar</button> ` : ""}<button class="btn small danger" type="button" data-rm="${M.esc(id)}">Remover</button></span></li>`).join("") : `<li class="note">Ninguém além de você ainda.</li>`}</ul>
    <p class="note" id="tg-msg">${err && err.t > ok ? `Último erro: ${M.esc(err.msg)}.` : ok ? `Último envio: ${M.esc(M.fmtDT(ok))}.` : ""}</p>
    <p class="note">O bot envia e responde enquanto o Monitor estiver aberto em algum navegador. O token fica só neste navegador.</p>`;
  const msg = t => el.querySelector("#tg-msg").textContent = t;
  const cleanToken = v => String(v || "").replace(/\s+/g, "").replace(/^(token|api|bot)[:=]?/i, "");
  const cur = () => { const n = tg.cfg(); const inp = el.querySelector("#tg-token"); n.token = cleanToken(inp.value); if (inp.value !== n.token) inp.value = n.token; n.chat = el.querySelector("#tg-chat").value.trim(); return n; };
  el.querySelector("#tg-token").onchange = () => { const n = cur(); M.store.set("tgCmds2", 0); tg.save(n); };
  el.querySelector("#tg-chat").onchange = () => tg.save(cur());
  el.querySelector("#tg-on").onchange = async e => {
    const n = cur(); n.on = e.target.checked; tg.save(n);
    if (!n.on){ msg("Alertas desligados."); return; }
    if (!n.token){ msg("Cole o token do bot para ligar os alertas."); return; }
    if (!n.chat && !(await discover(n))) return;
    msg("Alertas ligados. O bot já responde a /opcoes e /incidentes."); tg.startBot(ctx);
  };
  el.querySelectorAll("[data-o]").forEach(i => i.onchange = () => { const n = cur(); if (n.subs[n.chat]){ n.subs[n.chat].prefs[i.dataset.o] = i.checked; tg.save(n); } });
  el.querySelectorAll("[data-ap]").forEach(b => b.onclick = () => { const n = tg.cfg(); const s = n.subs[b.dataset.ap]; if (!s) return; s.status = "ok"; tg.save(n); sendTo(b.dataset.ap, `✅ Acesso aprovado. Você vai receber os alertas da Clície.\n\n${HELP}`, menuKb(s.prefs)); tg.panel(el); });
  el.querySelectorAll("[data-rm]").forEach(b => b.onclick = () => { const n = tg.cfg(); delete n.subs[b.dataset.rm]; tg.save(n); tg.panel(el); });
  async function discover(n){
    if (!n.token){ msg("Cole o token primeiro."); return false; }
    if (!/^\d{5,}:[\w-]{20,}$/.test(n.token)){ msg("O token parece incompleto. Ele tem números, dois-pontos e um código de 35 caracteres, como 123456789:AAH…. Copie de novo a mensagem do BotFather."); return false; }
    msg("Procurando a conversa com o bot…");
    try{
      const me = await call("getMe", {}, n); n.me = me.username;
      const up = await call("getUpdates", {limit:50, timeout:0}, n);
      const chats = []; const seen = new Set();
      up.slice().reverse().forEach(u => { const ch = (u.message || u.channel_post || u.my_chat_member || u.edited_message)?.chat; if (ch && !seen.has(ch.id)){ seen.add(ch.id); chats.push(ch); } });
      if (!chats.length){ tg.save(n); msg(`O bot @${me.username} existe, mas ainda não recebeu mensagem. Abra t.me/${me.username} no Telegram, toque em Iniciar (ou mande /start) e clique aqui de novo.`); return false; }
      const ch = chats[0]; n.chat = String(ch.id); tg.save(n); el.querySelector("#tg-chat").value = n.chat;
      msg(`Pronto: @${me.username} vai falar com ${ch.title || [ch.first_name, ch.last_name].filter(Boolean).join(" ") || ch.username || ch.id}.`);
      return true;
    }catch(e){ msg("Não deu: " + e.message + "."); return false; }
  }
  el.querySelector("#tg-find").onclick = () => discover(cur());
  el.querySelector("#tg-test").onclick = async () => {
    const n = cur();
    if (!n.token){ msg("Cole o token do bot primeiro."); return; }
    if (!n.chat && !(await discover(n))) return;
    const f = tg.cfg();
    if (!f.me){ try{ f.me = (await call("getMe", {}, f)).username; tg.save(f); }catch(e){} }
    try{ await call("sendMessage", {chat_id:f.chat, parse_mode:"HTML", text:`🌻 <b>Clície conectada</b>\nVocê vai receber aqui os alertas escolhidos.\n\n${HELP}`}, f); msg("Mensagem de teste enviada."); M.store.set("tgLastOk", Date.now()); tg.panel(el); }
    catch(e){ msg("Não deu: " + e.message + "."); }
  };
};
/* atualiza a lista de pessoas quando alguém pede acesso */
addEventListener("storage", e => { if (e.key === "mo:tg" && tg._el) tg.panel(tg._el); });
})();
