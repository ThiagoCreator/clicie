/* Assuntos amplos e em linguagem simples, usados pela Síntese. Os incidentes específicos continuam em Incidentes
   e podem ser ligados à Síntese com um clique ("Acompanhando também"). */
(function(){
const T = (id, name, color, emoji, terms, gq, extra = {}) => ({
  id:"t-" + id, topic:true, emoji, name, short:name, kind:"Assunto", kindKey:"other", status:"ativo", color, themes:[extra.theme || "Outros"], countries:extra.countries || ["BR"],
  query:extra.dq || `(${terms.slice(0, 6).join(" OR ")}) sourcelang:portuguese`,
  cfg:{groups:[terms], mode:"all", gq, dq:extra.dq || `(${terms.slice(0, 6).join(" OR ")}) sourcelang:portuguese`},
  explain:extra.explain || ""
});
M.TOPICS = [
  T("economia", "Economia e bolso", "#F2B53A", "💰", ["dólar","dolar","selic","inflação","inflacao","ipca","juros","pib","desemprego","emprego","salário","salario","imposto","gasolina","combustível","combustivel","preço","preco","petrobras","banco central","copom","ibovespa","bolsa","câmbio","cambio"],
    '(dólar OR Selic OR inflação OR IPCA OR juros OR PIB OR desemprego OR gasolina OR Petrobras OR "Banco Central" OR Ibovespa) Brasil', {theme:"Economia", explain:"O que mexe no seu dinheiro: preços, juros, dólar, emprego e imposto."}),
  T("politica", "Governo e política", "#7FB8F0", "🏛️", ["lula","planalto","ministro","ministra","stf","supremo","eleição","eleicao","partido","bolsonaro","tarcísio","tarcisio","haddad","moraes","governo federal","pt ","pl ","centrão","centrao"],
    '(Lula OR Planalto OR STF OR Supremo OR Bolsonaro OR "governo federal" OR ministro OR eleições) Brasil política', {theme:"Política", explain:"O que o governo, o Supremo e os partidos estão fazendo e dizendo."}),
  T("congresso", "Congresso e leis", "#B49AF0", "📜", ["câmara","camara","senado","deputado","deputados","senador","senadores","projeto de lei","pec","votação","votacao","plenário","plenario","medida provisória","medida provisoria","relator","motta","alcolumbre","reforma"],
    '("Câmara dos Deputados" OR Senado OR "projeto de lei" OR PEC OR "medida provisória" OR Motta OR Alcolumbre) votação', {theme:"Política", explain:"Leis e votações em Brasília que podem mudar a sua vida."}),
  T("seguranca", "Segurança e crime", "#F26B6B", "🚨", ["polícia","policia","pf ","operação","operacao","preso","presos","facção","faccao","tráfico","trafico","homicídio","homicidio","assalto","golpe","crime","violência","violencia","pcc","comando vermelho"],
    '(Polícia Federal OR operação OR facção OR tráfico OR homicídio OR golpe OR preso) Brasil', {theme:"Brasil", explain:"Operações policiais, crimes e golpes que estão nas notícias."}),
  T("saude", "Saúde", "#5FD3A0", "🩺", ["saúde","saude","sus","vacina","vacinação","vacinacao","dengue","anvisa","hospital","doença","doenca","gripe","covid","câncer","cancer","epidemia","surto","remédio","remedio","medicamento"],
    '(saúde OR SUS OR vacina OR dengue OR Anvisa OR hospital OR gripe OR surto) Brasil', {theme:"Brasil", explain:"Vacinas, doenças, SUS e remédios."}),
  T("tecnologia", "Tecnologia e IA", "#5EDCCB", "🤖", ["inteligência artificial","inteligencia artificial"," ia ","chatgpt","openai","anthropic","google","apple","meta ","big tech","pix","hacker","ciberataque","vazamento","celular","internet","tecnologia","golpe digital","starlink"],
    '("inteligência artificial" OR ChatGPT OR OpenAI OR "big tech" OR Pix OR hacker OR ciberataque OR vazamento OR Starlink) tecnologia', {theme:"Segurança digital", explain:"IA, celulares, internet, Pix e ataques de hackers."}),
  T("clima", "Clima e meio ambiente", "#8BD17C", "🌦️", ["clima","chuva","chuvas","seca","enchente","calor","onda de calor","tempestade","queimada","queimadas","incêndio","incendio","desmatamento","amazônia","amazonia","ibama","inmet","temporal","el niño","la niña"],
    '(chuva OR seca OR enchente OR "onda de calor" OR queimadas OR desmatamento OR Ibama OR Inmet OR temporal) Brasil', {theme:"Meio ambiente", explain:"Tempo, chuva, seca, queimadas e desmatamento."}),
  T("mundo", "Mundo: guerras e diplomacia", "#E58A5B", "🌍", ["guerra","ataque","míssil","missil","otan","onu","trump","putin","zelensky","ucrânia","ucrania","gaza","israel","irã","ira ","china","eua","estados unidos","tarifa","cessar-fogo","diplomacia","sanções","sancoes"],
    '(guerra OR Trump OR Ucrânia OR Gaza OR Israel OR Irã OR China OR OTAN OR ONU OR tarifas OR "cessar-fogo") mundo', {theme:"Conflitos", countries:[], explain:"Guerras, tarifas e decisões de outros países que chegam até aqui."}),
  T("goias", "Goiás e Goiânia", "#FFC83D", "📍", ["goiás","goias","goiânia","goiania","goiano","goianos","aparecida de goiânia","caiado","mendanha","anápolis","anapolis","alego"],
    '(Goiás OR Goiânia OR goiano OR Caiado OR Mendanha OR "Aparecida de Goiânia" OR Anápolis)', {theme:"Brasil", explain:"O que acontece perto de você."}),
  T("esportes", "Esportes", "#4FA3F7", "⚽", ["futebol","seleção","selecao","brasileirão","brasileirao","libertadores","copa","flamengo","palmeiras","corinthians","goiás ec","vila nova","atlético-go","atletico-go","olimpíadas","olimpiadas","fórmula 1","formula 1","vôlei","volei","jogo","campeonato"],
    '(futebol OR Seleção OR Brasileirão OR Libertadores OR Flamengo OR Palmeiras OR "Fórmula 1" OR Olimpíadas)', {theme:"Outros", explain:"Futebol e outros esportes."}),
  T("cultura", "Cultura e entretenimento", "#F28BC0", "🎬", ["filme","série","serie","show","festival","cinema","netflix","música","musica","cantor","cantora","novela","artista","museu","teatro","bienal","oscar","grammy","streaming"],
    '(filme OR série OR Netflix OR show OR festival OR cinema OR novela OR música OR Oscar) Brasil', {theme:"Outros", explain:"Filmes, séries, música e eventos."})
];
/* assuntos da Síntese = amplos + incidentes criados por você + incidentes prontos que você ligou */
M.synthExtra = () => M.store.get("synExtra", []);
M.setSynthExtra = l => M.store.set("synExtra", l);
M.synthFronts = () => {
  const extra = M.synthExtra(), hid = M.store.get("synHiddenTopics", []);
  const names = M.store.get("incNames", {});
  const all = M.allIncidents();
  const mine = M.myIncidents.all().map(i => i.id);
  const sel = all.filter(i => mine.includes(i.id) || extra.includes(i.id));
  return M.TOPICS.filter(t => !hid.includes(t.id)).concat(sel);
};
M.synthOptions = () => M.allIncidents().filter(i => !M.myIncidents.all().some(m => m.id === i.id));
})();
