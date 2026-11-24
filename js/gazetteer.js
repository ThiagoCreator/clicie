/* Gazetteer do Oriente Médio: localiza a notícia pelo lugar citado no título (pt e en).
   Lugares específicos vêm antes dos países, para o mais preciso ganhar. */
(function(){
"use strict";
const G = [
 // lugares
 ["Rafah",[31.29,34.25],["rafah"],"PS"],
 ["Khan Younis",[31.34,34.30],["khan younis","khan yunis","khan younes"],"PS"],
 ["Cidade de Gaza",[31.52,34.45],["gaza city","cidade de gaza"],"PS"],
 ["Jenin",[32.46,35.30],["jenin"],"PS"],
 ["Nablus",[32.22,35.26],["nablus"],"PS"],
 ["Cisjordânia",[31.95,35.25],["west bank","cisjordânia","cisjordania"],"PS"],
 ["Jerusalém",[31.78,35.22],["jerusalem","jerusalém"],""],
 ["Tel Aviv",[32.08,34.78],["tel aviv"],"IL"],
 ["Haifa",[32.79,34.99],["haifa"],"IL"],
 ["Colinas de Golã",[33.0,35.75],["golan","golã"],""],
 ["Beirute",[33.89,35.50],["beirut","beirute"],"LB"],
 ["Sul do Líbano",[33.27,35.40],["southern lebanon","south lebanon","sul do líbano"],"LB"],
 ["Damasco",[33.51,36.29],["damascus","damasco"],"SY"],
 ["Alepo",[36.20,37.16],["aleppo","alepo"],"SY"],
 ["Idlib",[35.93,36.63],["idlib"],"SY"],
 ["Teerã",[35.69,51.39],["tehran","teerã","teera"],"IR"],
 ["Isfahan",[32.65,51.67],["isfahan"],"IR"],
 ["Natanz",[33.72,51.73],["natanz"],"IR"],
 ["Fordow",[34.88,50.99],["fordow","fordo"],"IR"],
 ["Estreito de Ormuz",[26.57,56.25],["hormuz","ormuz"],""],
 ["Bagdá",[33.31,44.36],["baghdad","bagdá","bagda"],"IQ"],
 ["Erbil",[36.19,44.01],["erbil","irbil"],"IQ"],
 ["Mossul",[36.34,43.13],["mosul","mossul"],"IQ"],
 ["Sanaã",[15.37,44.19],["sanaa","sana'a","sanaã"],"YE"],
 ["Hodeida",[14.80,42.95],["hodeidah","hudaydah","hodeida"],"YE"],
 ["Áden",[12.79,45.03],["aden","áden"],"YE"],
 ["Bab el-Mandeb",[12.58,43.33],["bab el-mandeb","bab al-mandab"],""],
 ["Mar Vermelho",[20.0,38.5],["red sea","mar vermelho"],""],
 ["Golfo de Áden",[12.5,48.0],["gulf of aden","golfo de áden"],""],
 ["Canal de Suez",[30.5,32.35],["suez"],"EG"],
 ["Sinai",[29.5,33.8],["sinai"],"EG"],
 ["Doha",[25.29,51.53],["doha"],"QA"],
 ["Riad",[24.71,46.68],["riyadh","riad"],"SA"],
 ["Dubai",[25.2,55.27],["dubai","abu dhabi"],"AE"],
 ["Amã",[31.95,35.93],["amman","amã"],"JO"],
 ["Cairo",[30.04,31.24],["cairo"],"EG"],
 ["Ancara",[39.93,32.86],["ankara","ancara"],"TR"],
 // países e atores
 ["Gaza",[31.42,34.37],["gaza","hamas"],"PS"],
 ["Líbano",[33.85,35.86],["lebanon","líbano","libano","hezbollah","hezbolá","hizbollah"],"LB"],
 ["Síria",[35.0,38.5],["syria","síria","siria","syrian","sírio"],"SY"],
 ["Iêmen",[15.6,48.0],["yemen","iêmen","iemen","houthi","houthis","hutis","huthis"],"YE"],
 ["Iraque",[33.2,43.7],["iraq","iraque","iraqi","iraquiano"],"IQ"],
 ["Irã",[32.4,53.7],["iran","irã","iranian","iraniano","irgc"],"IR"],
 ["Israel",[31.05,34.85],["israel","israeli","israelense","idf","netanyahu"],"IL"],
 ["Jordânia",[31.2,36.5],["jordânia","jordanian"],"JO"],
 ["Egito",[26.8,30.8],["egypt","egito","egyptian","egípcio"],"EG"],
 ["Arábia Saudita",[23.9,45.1],["saudi","saudita"],"SA"],
 ["Catar",[25.35,51.18],["qatar","catar"],"QA"],
 ["Emirados Árabes",[24.0,54.0],["emirates","emirados","uae"],"AE"],
 ["Omã",[21.5,57.0],["oman","omã"],"OM"],
 ["Kuwait",[29.3,47.6],["kuwait"],"KW"],
 ["Bahrein",[26.07,50.55],["bahrain","bahrein","barein"],"BH"],
 ["Turquia",[39.0,35.2],["turkey","türkiye","turquia","erdogan"],"TR"],
 ["Chipre",[35.1,33.4],["cyprus","chipre"],"CY"],
 // Ucrânia e Rússia
 ["Kiev",[50.45,30.52],["kyiv","kiev"],"UA"],
 ["Kharkiv",[49.99,36.23],["kharkiv","kharkov","carcóvia"],"UA"],
 ["Odessa",[46.48,30.72],["odesa","odessa"],"UA"],
 ["Donetsk",[48.0,37.8],["donetsk","donbas","donbass"],"UA"],
 ["Zaporíjia",[47.84,35.14],["zaporizhzhia","zaporíjia","zaporozhye"],"UA"],
 ["Crimeia",[45.0,34.1],["crimea","crimeia"],""],
 ["Kursk",[51.73,36.19],["kursk"],"RU"],
 ["Moscou",[55.75,37.62],["moscow","moscou","kremlin"],"RU"],
 ["Ucrânia",[49.0,31.4],["ukraine","ucrânia","ucrania","ukrainian","ucraniano","zelensky"],"UA"],
 ["Rússia",[56.0,40.0],["russia","rússia","russian","russo","putin"],"RU"]
];
const RX = G.map(([name, ll, terms, cc]) => [name, ll, cc, new RegExp("(?<![\\p{L}])(" + terms.map(t => t.trim().replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|") + ")(?![\\p{L}])", "iu")]);
/* Devolve {name, ll, cc} do lugar mais específico citado, ou null */
window.geoTitle = function(title){
  if (!title) return null;
  for (const [name, ll, cc, rx] of RX) if (rx.test(title)) return {name, ll, cc};
  return null;
};
window.MIDEAST_QUERY = '(Israel OR Gaza OR Lebanon OR Hezbollah OR Iran OR Syria OR Yemen OR Houthi OR Iraq OR "Red Sea" OR Líbano OR Irã OR Síria OR Iêmen) (strike OR attack OR missile OR drone OR military OR troops OR ataque OR míssil OR bombardeio OR operação)';
window.MIDEAST_LINKS = [
 ["Liveuamap Oriente Médio","https://mideast.liveuamap.com/","Mapa de incidentes atualizado por relatos"],
 ["ISW / Critical Threats","https://www.criticalthreats.org/analysis","Atualizações diárias sobre Irã, Israel e aliados"],
 ["ACLED Oriente Médio","https://acleddata.com/middle-east/","Dados e análises de conflitos"],
 ["OCHA Territórios Palestinos","https://www.ochaopt.org/","Impacto humanitário em Gaza e Cisjordânia"],
 ["Airwars","https://airwars.org/","Monitor de danos a civis em ataques aéreos"],
 ["UKMTO","https://www.ukmto.org/recent-incidents","Incidentes com navios no Mar Vermelho e Golfo"],
 ["ADS-B Exchange · região","https://globe.adsbexchange.com/?lat=30&lon=42&zoom=5","Voos sobre a região, inclusive militares sem filtro"],
 ["Cloudflare Radar","https://radar.cloudflare.com/outage-center","Apagões de internet por país"],
 ["Sentinel EO Browser","https://apps.sentinel-hub.com/eo-browser/?lat=31.4&lng=34.4&zoom=11","Imagens de satélite recentes de Gaza"]
];
})();
