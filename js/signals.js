/* Detector de sinais: só dispara quando duas ou mais fontes independentes apontam para a mesma coisa.
   Cada sinal traz as evidências e os links, para conferir na origem. */
(function(){
"use strict";
const N = M.norm;
const STOP = new Set("a o os as de da do das dos e em no na nos nas um uma para por com que se ao the of and to in on for with by at from is are was be as an or".split(" "));
const words = s => (N(s).match(/[\p{L}\p{N}]{3,}/gu) || []).filter(w => !STOP.has(w));
/* um termo "bate" num texto se todas as suas palavras significativas aparecem nele */
const hits = (term, text) => { const w = words(term); if (!w.length) return false; const t = N(text); return w.every(x => t.includes(x)); };

M.computeSignals = function(c){
  const out = [];
  const add = s => out.push({t:Date.now(), ...s});
  const allNews = [...(c.news || []), ...(c.mideast || []), ...(c.sea || []), ...(c.incNews || [])];

  /* 1. Assunto explodindo: busca no Google em alta + Wikipédia + Bluesky + imprensa */
  for (const g of (c.google || []).slice(0, 25)){
    const ev = [{src:"Google em alta", text:`${g.title} · ${g.traffic || "em alta"} buscas`, url:`https://trends.google.com/trends/explore?geo=BR&q=${encodeURIComponent(g.title)}`}];
    const wk = (c.wiki || []).find(a => hits(g.title, a.title) || hits(a.title, g.title));
    if (wk) ev.push({src:"Wikipédia", text:`${wk.title}: ${wk.views.toLocaleString("pt-BR")} leituras ontem${wk.jump && wk.jump > 1.5 ? ` (${wk.jump.toFixed(1)}× o dia anterior)` : ""}`, url:wk.url});
    const bs = (c.bsky || []).find(b => hits(g.title, b.title) || hits(b.title, g.title));
    if (bs) ev.push({src:"Bluesky", text:bs.title, url:bs.url});
    const nw = allNews.filter(a => hits(g.title, a.title));
    if (nw.length >= 2) ev.push({src:"Imprensa", text:`${nw.length} matérias no monitor citam o tema`, url:nw[0].url || nw[0].href});
    const inc = (c.incidents || []).find(i => M.coreTerms(i).some(t => t.length > 3 && N(g.title).includes(t)) || hits(g.title, i.name));
    if (inc) ev.push({src:"Incidente acompanhado", text:inc.name, url:`incidentes.html#${inc.id}`});
    const n = ev.length;
    if (n >= 2 || (inc && g.trafficN >= 200)) add({id:"trend:" + N(g.title), rule:"Assunto explodindo", level: n >= 3 || (inc && n >= 2) ? "alto" : "elev",
      title: inc ? `“${g.title}” em alta nas buscas: ligado a ${inc.name}` : `“${g.title}” está em alta em ${n} fontes`,
      why:"O mesmo tema aparece ao mesmo tempo em fontes independentes de atenção pública.", ev, q:g.title});
  }

  /* 2. Evento militar ou crise provável: apagão de internet + notícias de ataque no mesmo país */
  for (const [cc, s] of Object.entries(c.scores || {})){
    if (!s.out || (s.me + s.news) < 2) continue;
    const name = c.db?.c[cc]?.n || cc;
    const ev = [{src:"IODA", text:`Queda de conectividade detectada em ${name}`, url:`https://ioda.inetintel.cc.gatech.edu/country/${cc}`}];
    if (s.me) ev.push({src:"Operações (Oriente Médio)", text:`${s.me} notícias de ataques e operações`, url:s.heads?.[0]?.url});
    if (s.news) ev.push({src:"Imprensa", text:`${s.news} notícias citam o país`, url:s.heads?.[0]?.url});
    s.heads?.slice(0, 2).forEach(h => ev.push({src:"Manchete", text:h.title, url:h.url}));
    add({id:"crisis:" + cc, rule:"Crise provável", level: s.me >= 2 ? "alto" : "elev", title:`${name}: apagão de internet junto com notícias de ataque`, why:"Cortes de internet costumam acompanhar operações militares, bombardeios ou bloqueios do governo.", ev, ll:[c.db?.c[cc]?.lat, c.db?.c[cc]?.lon], q:name});
  }

  /* 3. Risco no abastecimento: gargalo marítimo em atenção + petróleo subindo */
  const oil = c.mkt?.brent?.pct ?? c.mkt?.oil?.pct;
  for (const ch of (c.seaStat || []).filter(x => x.lv === "alto" || x.lv === "elev")){
    if (oil == null || oil < 1) continue;
    add({id:"supply:" + ch.n, rule:"Risco no abastecimento", level: ch.lv === "alto" && oil >= 2 ? "alto" : "elev", title:`${ch.n} em atenção e petróleo +${oil.toFixed(1)}%`,
      why:"Notícias sobre navegação num gargalo coincidem com alta do petróleo no dia.",
      ev:[{src:"Rotas marítimas", text:`${ch.arr.length} notícias sobre navios e marinhas`, url:ch.arr[0]?.url}, {src:"Mercado", text:`Petróleo ${oil >= 0 ? "+" : ""}${oil.toFixed(2)}% no dia`, url:"https://finance.yahoo.com/quote/BZ=F"}], ll:ch.ll, q:ch.n});
  }

  /* 4. Cripto: queda forte do bitcoin + incidente cripto ativo, ou carteira vigiada se mexendo */
  const btc = c.mkt?.btc?.pct;
  for (const i of (c.incidents || []).filter(x => x.wallets)){
    const moved = (c.wallets || []).filter(w => w.inc === i.id && w.moved);
    const today = (c.incCov?.[i.id] || []).filter(a => Date.now() - a.t < 864e5).length;
    const ev = [];
    if (moved.length) ev.push({src:"Blockchain", text:`${moved.length} carteira(s) vigiada(s) se mexeram`, url:`incidentes.html#${i.id}`});
    if (btc != null && btc <= -3) ev.push({src:"Mercado", text:`Bitcoin ${btc.toFixed(1)}% em 24h`, url:"https://www.coingecko.com/pt/moedas/bitcoin"});
    if (today) ev.push({src:"Imprensa", text:`${today} matérias sobre o caso nas últimas 24h`, url:`incidentes.html#${i.id}`});
    if (ev.length >= 2) add({id:"crypto:" + i.id, rule:"Movimento em caso cripto", level: moved.length ? "alto" : "elev", title:`${i.name}: ${moved.length ? "dinheiro em movimento" : "mercado reage"}`, why:"Movimentação nas carteiras ou queda do bitcoin junto com cobertura do caso.", ev, q:i.name});
  }

  /* 5. Dólar disparando + notícias de Brasil */
  const usd = c.mkt?.usd;
  if (usd?.pct != null && Math.abs(usd.pct) >= 1){
    const br = (c.news || []).filter(a => (a.ccs || []).includes("BR")).slice(0, 3);
    add({id:"usd", rule:"Câmbio", level: Math.abs(usd.pct) >= 2 ? "alto" : "elev", title:`Dólar ${usd.pct > 0 ? "sobe" : "cai"} ${Math.abs(usd.pct).toFixed(2)}% hoje (R$ ${usd.v.toFixed(2)})`,
      why:"Variação acima de 1% no dia é incomum e costuma ter um gatilho noticioso.",
      ev:[{src:"Mercado", text:`USD/BRL ${M.fmtMkt(usd)} · máx. ${usd.hi?.toFixed(3) || "–"} · mín. ${usd.lo?.toFixed(3) || "–"}`, url:"https://economia.awesomeapi.com.br/"}, ...br.map(a => ({src:"Imprensa", text:a.title, url:a.url}))], q:"dólar"});
  }

  /* 6. Chuva forte em Goiânia: aviso do INMET + previsão no ponto */
  const go = (c.inmet || []).filter(i => i.go && /chuva|tempestade/i.test(i.desc || ""));
  if (go.length && (c.gyn?.prob ?? 0) >= 60){
    add({id:"rain:gyn", rule:"Clima em Goiânia", level: go.some(i => /grande perigo|^perigo$/i.test(i.sev)) ? "alto" : "elev", title:`Chuva forte provável em Goiânia nas próximas horas`,
      why:"Aviso oficial ativo para Goiás e alta chance de chuva no ponto, pelo modelo de previsão.",
      ev:[...go.slice(0,2).map(i => ({src:"INMET", text:`${i.desc} · ${i.sev} até ${i.fim}`, url:"https://alertas2.inmet.gov.br/"})), {src:"Open-Meteo", text:`Chance de chuva nas próximas 3h: ${c.gyn.prob}%`, url:"https://open-meteo.com/"}, {src:"Câmera", text:"Morro do Mendanha ao vivo", url:"index.html#cameras"}], ll:[-16.686,-49.264], q:"Goiânia chuva"});
  }

  /* 7. Empresa brasileira listada por grupo de ransomware */
  for (const v of (c.ransom || []).filter(x => x.cc === "BR").slice(0, 5)){
    const nw = allNews.filter(a => hits(v.name, a.title));
    add({id:"rw:" + N(v.name), rule:"Ransomware no Brasil", level: nw.length ? "alto" : "mon", title:`${v.name} listada pelo grupo ${v.group || "desconhecido"}`,
      why: nw.length ? "A vítima publicada pelo grupo também aparece na imprensa." : "Vítima publicada no site do grupo; ainda sem confirmação na imprensa.",
      ev:[{src:"ransomware.live", text:`${v.group}${v.sector ? " · " + v.sector : ""}`, url:"https://www.ransomware.live/country/br"}, ...nw.slice(0,2).map(a => ({src:"Imprensa", text:a.title, url:a.url || a.href})), {src:"Dossiê", text:"Abrir dossiê da empresa", url:`cruzar.html#dossie:${encodeURIComponent(v.name)}`}], q:v.name});
  }

  /* 8. Frentes que você acompanha: aceleração, ligações, Brasil na pauta e petróleo */
  if (M.synth && c.incidents && c.incCov){
    const fronts = c.incidents.map(i => ({inc:i, arts:c.incCov[i.id] || []})).filter(f => f.arts.length);
    const sts = fronts.map(f => ({...f, st:M.synth.stats(f.inc, f.arts)}));
    const nm = i => i.short || i.name;
    for (const f of sts){
      const st = f.st, s0 = st.stories[0];
      if (st.n24 >= 8 && st.trend === "up"){
        add({id:"accel:" + f.inc.id, rule:"Frente acelerando", level: st.n24 >= 15 && st.ratio >= 2 ? "alto" : "elev", title:`${nm(f.inc)}: cobertura ${M.synth.trendText(st)}`,
          why:"O número de matérias nas últimas 24 h passou bem do dia anterior. Isso costuma indicar um fato novo.",
          ev:[{src:"Imprensa", text:`${st.n24} matérias em ${st.outlets24} veículos nas últimas 24 h`, url:`incidentes.html#${f.inc.id}`}, ...(s0 ? [{src:"História principal", text:s0.head, url:s0.url}] : [])], q:nm(f.inc)});
      }
      if (!(f.inc.themes || []).includes("Brasil") && st.brMention.length >= 3){
        add({id:"brpauta:" + f.inc.id, rule:"Brasil na pauta", level:"mon", title:`Brasil aparece na cobertura de “${nm(f.inc)}”`,
          why:"Manchetes das últimas 24 h citam Brasil, Lula ou o Itamaraty dentro de um assunto internacional.",
          ev:st.brMention.slice(0, 3).map(a => ({src:"Imprensa", text:a.title, url:a.url})), q:nm(f.inc)});
      }
    }
    for (const l of M.synth.links(fronts).filter(x => x.n >= 3).slice(0, 3)){
      add({id:"link:" + l.a.id + "|" + l.b.id, rule:"Frentes ligadas", level: l.n >= 5 ? "alto" : "elev", title:`${nm(l.a)} e ${nm(l.b)} se misturam na imprensa`,
        why:"As mesmas manchetes aparecem nas duas frentes, o que indica que os assuntos estão encadeados.",
        ev:[{src:"Incidente", text:l.a.name, url:`incidentes.html#${l.a.id}`}, {src:"Incidente", text:l.b.name, url:`incidentes.html#${l.b.id}`}, ...l.shared.slice(0, 2).map(a => ({src:"Manchete em comum", text:a.title, url:a.url}))], q:nm(l.a)});
    }
    const oilP = c.mkt?.brent?.pct;
    const gulf = sts.filter(f => /ir[aã]|iran|ormuz|hormuz/i.test(f.inc.name + " " + (f.inc.query || "")) && f.st.n24 >= 5);
    if (oilP != null && Math.abs(oilP) >= 2 && gulf.length){
      add({id:"oilgulf", rule:"Petróleo e frentes do Golfo", level: Math.abs(oilP) >= 4 ? "alto" : "elev", title:`Petróleo ${oilP > 0 ? "+" : ""}${oilP.toFixed(1).replace(".", ",")}% com ${gulf.map(f => nm(f.inc)).join(" e ")} em alta na imprensa`,
        why:"O Brent se move forte no mesmo dia em que as frentes do Golfo concentram notícias. Pode ser coincidência: confira a causa nas manchetes.",
        ev:[{src:"Mercado", text:`Brent ${oilP >= 0 ? "+" : ""}${oilP.toFixed(2)}% no dia`, url:"https://finance.yahoo.com/quote/BZ=F"}, ...gulf.map(f => ({src:"Imprensa", text:`${nm(f.inc)}: ${f.st.n24} matérias em 24 h`, url:`incidentes.html#${f.inc.id}`}))], q:"petróleo"});
    }
  }

  const rank = {alto:0, elev:1, mon:2};
  return out.sort((a,b) => rank[a.level] - rank[b.level] || b.ev.length - a.ev.length);
};

/* histórico: quando cada sinal apareceu pela primeira vez */
M.signalPrune = function(){
  let log = M.store.get("sigLog", {});
  if (M.store.get("sigLogV", 1) < 2){ log = {}; M.store.set("sigLogV", 2); }   /* versão nova das regras: recomeça o histórico */
  const cut = Date.now() - 72 * 36e5;
  for (const k of Object.keys(log)) if (!(log[k].last >= cut)) delete log[k];
  M.store.set("sigLog", log);
  return log;
};
M.signalLog = function(list){
  const log = M.signalPrune();
  const fresh = [];
  for (const s of list){
    if (!log[s.id]){ log[s.id] = {first:Date.now()}; fresh.push(s); }
    Object.assign(log[s.id], {last:Date.now(), title:s.title, level:s.level, rule:s.rule, ev:s.ev, why:s.why, q:s.q});
  }
  const keep = Object.entries(log).sort((a,b) => b[1].last - a[1].last).slice(0, 80);
  M.store.set("sigLog", Object.fromEntries(keep));
  M.store.set("sigNow", list.map(s => s.id));
  return fresh;
};
})();
