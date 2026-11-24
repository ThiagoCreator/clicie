/* Modo demonstração: dados de exemplo para ver a página Síntese sem internet e sem publicar.
   Ativa com ?demo na URL ou ao abrir o arquivo direto do computador (file://). */
(function(){
"use strict";
M.DEMO = /[?&]demo\b/.test(location.search) || location.protocol === "file:";
if (!M.DEMO) return;
const H = 36e5, now = Date.now();
const D = {
 "eua-ira":[[1,"EUA lançam ataques defensivos limitados contra o Irã perto de Ormuz","g1.globo.com"],[2,"Irã diz que bola está com os EUA e fala em diplomacia honesta","bbc.com"],[3,"Trump diz que acordo com o Irã pode acontecer","reuters.com"],[5,"Teerã convoca embaixador após ataque no Golfo","aljazeera.com"],[7,"Teerã nega ter atacado navio e acusa Washington de provocação","folha.uol.com.br"],[9,"Casa Branca avalia nova rodada de sanções ao Irã","reuters.com"],[14,"Irã reforça defesa aérea em Isfahan","apnews.com"],[20,"Conselho de Segurança da ONU discute tensão no Golfo","un.org"],[30,"EUA enviam segundo grupo de porta-aviões ao Golfo","reuters.com"],[40,"Irã ameaça fechar o Estreito de Ormuz","bbc.com"],[55,"Trump fala em linha vermelha sobre programa nuclear iraniano","nytimes.com"],[75,"Negociadores iranianos viajam a Omã","aljazeera.com"],[100,"EUA e Irã trocam mensagens por mediadores","reuters.com"],[130,"Irã realiza exercício naval no Golfo","apnews.com"]],
 "ormuz-2026":[[2,"Petroleiro atingido perto de Omã deixa um morto","apnews.com"],[4,"Seguradoras elevam prêmios para navios no Estreito de Ormuz","reuters.com"],[6,"Irã propõe reabrir Ormuz em dois dias","aljazeera.com"],[10,"Brent oscila com tensão em Ormuz","valor.globo.com"],[18,"Marinha dos EUA escolta comboio em Ormuz","reuters.com"],[28,"Tráfego em Ormuz cai pela metade, diz consultoria","bloomberg.com"],[45,"Navio com bandeira panamenha é desviado perto de Ormuz","apnews.com"],[70,"Ormuz: o que está em jogo para o petróleo","bbc.com"],[110,"Omã oferece mediação sobre Ormuz","aljazeera.com"]],
 "gaza-palestina":[[2,"Lula critica ataques em Gaza e cobra cessar-fogo","poder360.com.br"],[3,"Israel e Hamas trocam acusações sobre violação do cessar-fogo em Gaza","g1.globo.com"],[8,"Ajuda humanitária entra em Rafah após acordo","aljazeera.com"],[12,"ONU alerta para fome em Khan Younis","un.org"],[22,"Ataque em Rafah deixa feridos, dizem autoridades de saúde","reuters.com"],[35,"Egito sedia nova rodada de negociações sobre Gaza","apnews.com"],[60,"Brasil recebe palestinos feridos para tratamento","folha.uol.com.br"],[90,"Cisjordânia: operação do exército em Jenin","aljazeera.com"],[120,"Relator da ONU pede investigação em Gaza","un.org"]],
 "israel-2026":[[6,"Netanyahu convoca gabinete após ataque do Irã","reuters.com"],[16,"Pesquisa mostra disputa apertada nas eleições em Israel","haaretz.com"],[40,"Beirute: Israel intensifica ataques no sul do Líbano","aljazeera.com"],[80,"Tel Aviv tem protesto por reféns","apnews.com"]],
 "ucrania-russia":[[3,"Zelensky diz que negociações em Abu Dhabi avançam","reuters.com"],[5,"Rússia lança drones contra Kiev durante a noite","apnews.com"],[11,"Moscou rejeita proposta europeia de cessar-fogo","bbc.com"],[26,"Putin fala em condições para acordo de paz","folha.uol.com.br"],[50,"Ucrânia atinge refinaria na Rússia","reuters.com"],[85,"EUA pressionam Kiev e Moscou por trégua","nytimes.com"]],
 "brasil-eua":[[4,"Governo Lula aposta em derrota de Trump nas eleições dos EUA","icl.com.br"],[10,"Brasil pede contenção no conflito entre EUA e Irã, diz Itamaraty","poder360.com.br"],[19,"Tarifas dos EUA sobre o aço brasileiro entram em debate","valor.globo.com"],[44,"Itamaraty negocia cota de exportação com Washington","folha.uol.com.br"],[72,"Dólar reage a tensão entre Brasil e EUA","infomoney.com.br"]],
 "midterms-2026":[[1,"Eleições legislativas nos EUA: urnas fecham na costa leste","apnews.com"],[5,"Republicanos e democratas disputam o Senado","reuters.com"],[15,"Política externa pesa no voto, diz pesquisa","nytimes.com"],[30,"Trump faz apelo final por voto republicano","bbc.com"]],
 "ibama-garimpo":[[7,"Ibama destrói dragas de garimpo no Rio Madeira","g1.globo.com"],[25,"Garimpeiros protestam em Porto Velho contra operação","folha.uol.com.br"],[50,"Operação no Amazonas mira garimpo ilegal","bncamazonas.com.br"]]
};
/* respostas prontas para o Monitor funcionar sem internet na prévia */
(function(){
  const og = M.get, pad = n => String(n).padStart(2, "0");
  const sd = t => { const d = new Date(t); return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`; };
  const Q = [[35.7,51.4,5.2,1,"Irã"],[31.4,34.4,4.1,5,"Israel"],[-16.7,-49.3,3.3,10,"Brasil"],[38,142,6.1,20,"Japão"],[-33,-70,4.8,2,"Chile"],[36.8,28.9,4.4,7,"Turquia"],[-8.2,115,4.9,13,"Indonésia"],[61.2,-150,3.8,17,"Alasca"],[19.4,-99,4.2,3,"México"],[28.2,84.7,4.6,22,"Nepal"],[-4.5,-76,5.1,9,"Peru"],[40.8,14.1,3.2,15,"Itália"]];
  M.get = function(url, o){
    url = String(url);
    if (url.includes("earthquake.usgs.gov")) return Promise.resolve({features:Q.map(([la, lo, m, h, pl]) => ({properties:{mag:m, place:pl, time:now - h * H, url:"#", tsunami:0}, geometry:{coordinates:[lo, la, 10]}}))});
    if (url.includes("api.gdeltproject.org")){
      const arts = []; Object.values(D).forEach(list => list.forEach(([h, title, domain]) => arts.push({url:"#d", title, seendate:sd(now - h * H), domain, sourcecountry:/\.br$/.test(domain) ? "Brazil" : "United States", language:"English"})));
      return Promise.resolve({articles:arts});
    }
    return og.call(M, url, o);
  };
  document.addEventListener("DOMContentLoaded", () => { if (document.body.classList.contains("monitor-page")) document.body.insertAdjacentHTML("beforeend", `<div style="position:fixed;right:14px;bottom:44px;z-index:9999;background:rgba(255,200,61,.95);color:#0B0C10;font:600 11px var(--f-mono,monospace);padding:4px 9px;border-radius:4px;pointer-events:none">PRÉVIA · dados de exemplo</div>`); });
})();
M.demoLoad = incs => incs.map(inc => {
  const arts = (D[inc.id] || []).map(([h, title, domain], i) => ({title, url:"#demo-" + inc.id + "-" + i, t:now - h * H, domain, lang: /\.br$/.test(domain) ? "Portuguese" : "English"}));
  return {inc, arts, stat:null, at:now, failed:false};
});
const mk = (k, n, u, d, v, pct, base) => { const hist = Array.from({length:6}, (_, i) => ({t:now - (6 - i) * 864e5, v: base * (1 + (Math.sin(i * 1.7) * 0.012) + (i - 5) * (pct < 0 ? 0.003 : -0.003))})); return {k, n, u, d, v, pct, hist, t:now}; };
M.demoMarkets = () => ({
  usd:mk("usd","Dólar","R$",4,5.4366,-0.06,5.43), eur:mk("eur","Euro","R$",4,6.1,0.3,6.05), btc:mk("btc","Bitcoin","R$",0,422000,-0.6,420000),
  ibov:mk("ibov","Ibovespa","pts",0,128400,0.4,127900), oil:mk("oil","Petróleo (WTI)","US$",2,81.2,2.1,79.5), brent:mk("brent","Petróleo (Brent)","US$",2,85.4,2.6,83),
  gold:mk("gold","Ouro","US$",0,2890,1.1,2860), spx:mk("spx","S&P 500","pts",0,6120,-0.3,6130),
  selic:{k:"selic",n:"Selic (meta)",u:"%",d:2,v:14.75,pct:null,delta:0,t:now}, ipca:{k:"ipca",n:"IPCA 12 meses",u:"%",d:2,v:4.6,pct:null,delta:0.05,t:now}
});
M.demoTrends = () => [
 {title:"Irã", traffic:"500+", t:now, pic:"", news:[{title:"EUA e Irã: o que se sabe sobre os ataques no Golfo", url:"#", source:"G1"}]},
 {title:"Eleições nos EUA", traffic:"200+", t:now, pic:"", news:[{title:"Urnas fecham: como acompanhar a apuração", url:"#", source:"UOL"}]},
 {title:"Petrobras", traffic:"100+", t:now, pic:"", news:[{title:"Petrobras sobe com petróleo em alta", url:"#", source:"Valor"}]},
 {title:"Dólar hoje", traffic:"100+", t:now, pic:"", news:[{title:"Dólar fecha em queda com cena externa", url:"#", source:"InfoMoney"}]}
];
M.demoWiki = () => ({date:"2026-11-03", arts:[{title:"Eleições legislativas nos Estados Unidos em 2026", views:182000, desc:"", url:"#"},{title:"Irã", views:96000, desc:"país", url:"#"},{title:"Estreito de Ormuz", views:41000, desc:"", url:"#"}]});
M.demoAi = () => ({at:now, model:"exemplo (sem IA)", manchete:"EUA e Irã trocam sinais de diplomacia após ataques limitados perto de Ormuz",
 abertura:"Exemplo de como o briefing aparece. Com a sua chave, a IA escreve este texto a partir das manchetes reais, do mercado e do que está em alta, cruzando as frentes. Aqui, as frentes EUA × Irã e Ormuz concentram o dia, e o petróleo sobe junto.",
 topicos:[{frente:"EUA × Irã: possível novo ataque", titulo:"Ataque limitado e diplomacia ao mesmo tempo", texto:"Washington fez ataques defensivos perto de Ormuz enquanto Trump diz que um acordo pode acontecer; Teerã fala em diplomacia, mas convocou embaixador.", brasil:"O Itamaraty pede contenção e o governo acompanha o efeito no petróleo."},
  {frente:"Ormuz: bloqueio e ataques a navios", titulo:"Seguro e tráfego sob pressão", texto:"Seguradoras elevam prêmios e o tráfego no estreito teria caído pela metade, segundo consultoria.", brasil:""},
  {frente:"Gaza e Palestina: cessar-fogo sob pressão", titulo:"Ajuda entra, acusações continuam", texto:"A ajuda humanitária voltou a entrar por Rafah, mas Israel e Hamas trocam acusações de violação.", brasil:"Lula cobra cessar-fogo; o Brasil recebe feridos para tratamento."}],
 economia:"Brent sobe 2,6% e o ouro 1,1%, coerente com o risco no Golfo, mas coincidência não prova causa. O dólar quase não se move (-0,06%) e o Ibovespa sobe 0,4%.",
 em_alta:"Irã e eleições nos EUA lideram as buscas no Brasil, o que mostra o público ligando as duas pautas.",
 observar:["Resposta de Teerã aos ataques", "Apuração das eleições nos EUA", "Abertura de Ormuz em dois dias"], incertezas:["Números sobre o tráfego em Ormuz vêm de uma só consultoria."]});
})();
