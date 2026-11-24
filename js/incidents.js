/* Incidentes acompanhados: fichas fixas (pesquisadas em 3/nov/2026) + incidentes criados pelo usuário,
   cobertura no GDELT e rastreio de carteiras em blockchains públicas */
(function(){
"use strict";
const {esc} = M;

M.INCIDENTS = [
 {id:"eua-ira", themes:["Conflitos","Diplomacia"], written:"2026-11-03", name:"EUA × Irã: possível novo ataque", short:"EUA × Irã", kind:"Geopolítica / guerra", status:"ativo",
  color:"#F26B6B", started:"2026-11-02", countries:["IR","US"], kindKey:"other",
  alertTerm:"Irã",
  query:'(Iran OR Irã) (Trump OR EUA OR strike OR strikes OR ataque OR negociações OR talks)',
  facts:[
   "2/11, à noite: os EUA lançaram “ataques defensivos limitados” contra alvos iranianos perto do Estreito de Ormuz, segundo autoridades americanas. Uma delas disse que atingiram a ilha de Qeshm, em resposta a disparos da Guarda Revolucionária contra uma aeronave dos EUA. Não houve mortes relatadas.",
   "Novos ataques seguem sobre a mesa, mas não são esperados antes das eleições legislativas de hoje (3/11). Rubio disse no sábado que Trump “não tomou uma decisão”; diplomatas e militares teriam avisado parceiros da região para se prepararem para uma possível ação depois da votação.",
   "Trump disse em 1/11 que a guerra vai acabar “de um jeito ou de outro” e ameaçou atacar um suposto sítio nuclear em Pickaxe Mountain. Em 2/11 disse que um acordo “pode acontecer”.",
   "Negociação indireta mediada pelo Catar, com Paquistão, Omã, Arábia Saudita e China envolvidos. A delegação iraniana saiu de Doha no domingo (1/11) e há um rascunho em circulação. O Irã propõe reabrir Ormuz em dois dias se os EUA suspenderem o bloqueio naval aos portos iranianos e liberarem ativos congelados; os EUA querem incluir o programa nuclear.",
   "O líder supremo Mojtaba Khamenei avisou em 1/11 que não haverá “limites geográficos” se os combates voltarem. Segundo Axios e AP, Netanyahu pressiona Trump por novos ataques depois das eleições, e Vance enviou uma carta ao chefe de segurança iraniano, Mohsen Rezaei, sobre novas conversas."
  ],
  sources:[
   ["CBS News (atualizações ao vivo)","https://www.cbsnews.com/live-updates/iran-war-us-trump-negotiations-midterms/"],
   ["PBS/AP: delegação iraniana deixa o Catar","https://www.pbs.org/newshour/world/irans-delegation-has-left-negotiations-in-qatar-after-a-tense-weekend-heres-where-things-stand"],
   ["Fox News (1/11)","https://www.foxnews.com/live-news/iran-war-news-trump-us-israel-november-1"],
   ["Fox News (2/11): ataques “defensivos”","https://www.foxnews.com/live-news/iran-war-news-trump-midterms-peace-deal-israel-november-2"]
  ],
  follow:[["Iran International (ao vivo)","https://www.iranintl.com/en/liveblog/202610312594"],["Google Notícias: Irã","https://news.google.com/search?q=Ir%C3%A3%20EUA%20when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"],["Petróleo Brent","https://finance.yahoo.com/quote/BZ%3DF/"]],
  wallets:false},
 {id:"ormuz-2026", themes:["Conflitos","Economia"], written:"2026-11-03", name:"Estreito de Ormuz: bloqueio e ataques a navios", short:"Ormuz", kind:"Geopolítica / energia e navegação", status:"ativo",
  color:"#F2B53A", started:"2026-10-01", countries:["IR","OM","QA"], kindKey:"other",
  alertTerm:"Hormuz",
  query:'(Hormuz OR Ormuz) (ataque OR navio OR tanker OR bloqueio OR attack OR vessel OR UKMTO)',
  facts:[
   "O Irã mantém o estreito bloqueado e os EUA mantêm há meses um bloqueio naval aos portos iranianos.",
   "O UKMTO registrou 30 ataques a navios comerciais em outubro, segundo a CBS; a AP diz que foi o mês com mais ataques desde março.",
   "1/11: um navio-tanque de GNL do Catar foi atacado e outro navio foi atingido por um projétil não identificado a cerca de 9 milhas náuticas de Omã. Em 2/11, a marinha iraniana disse que um petroleiro bateu numa mina; a emissora IRIB falou em 11 petroleiros incendiados em nove dias. Nada disso foi verificado de forma independente.",
   "Um cargueiro de bandeira indiana atingido ao largo de Omã matou um tripulante indiano; 13 foram resgatados (reportado em 3/11).",
   "O petróleo Brent caiu 7,4% em 2/11, para US$ 105,03, com a expectativa de um acordo.",
   "Fora do estreito: ataques dos houthis a aeroportos da Arábia Saudita mataram ao menos 20 pessoas em outubro, segundo a CBS; a embaixada dos EUA em Riad alertou americanos para cautela perto de aeroportos."
  ],
  sources:[
   ["CBS News (atualizações ao vivo)","https://www.cbsnews.com/live-updates/iran-war-us-trump-negotiations-midterms/"],
   ["PBS/AP","https://www.pbs.org/newshour/world/irans-delegation-has-left-negotiations-in-qatar-after-a-tense-weekend-heres-where-things-stand"],
   ["Fox News (1/11)","https://www.foxnews.com/live-news/iran-war-news-trump-us-israel-november-1"]
  ],
  follow:[["UKMTO (avisos de navegação)","https://www.ukmto.org/"],["Petróleo Brent","https://finance.yahoo.com/quote/BZ%3DF/"],["Google Notícias: Ormuz","https://news.google.com/search?q=Ormuz%20when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"gaza-palestina", themes:["Palestina e Oriente Médio","Conflitos"], written:"2026-11-03", name:"Gaza e Palestina: cessar-fogo sob pressão", short:"Gaza e Palestina", kind:"Palestina / conflito", status:"ativo",
  color:"#5FD3A0", started:"2025-10", countries:["PS","IL"], kindKey:"other",
  alertTerm:"Gaza",
  query:'Gaza OR Palestina OR Palestinos OR Hamas OR Cisjordânia OR "West Bank"',
  facts:[
   "1/11 (domingo): ao menos 8 palestinos foram mortos em dois ataques israelenses, segundo a Reuters: 3 na cidade de Gaza (informado por equipes médicas) e 5 policiais no oeste de Khan Younis (informado pelo Ministério do Interior, administrado pelo Hamas). O Exército israelense diz ter atingido vários militantes em Khan Younis.",
   "Israel afirma que o Hamas se rearma e faz ataques em violação ao cessar-fogo, e intensificou as ofensivas nas últimas semanas. O Hamas nega e acusa Israel de minar o acordo.",
   "O cessar-fogo de um ano, mediado pelos EUA, avançou pouco: não há acordo sobre o desarmamento do Hamas nem sobre a retirada das tropas israelenses, que controlam cerca de dois terços do território. Quase todos os mais de 2 milhões de moradores vivem no terço restante, em barracas e prédios destruídos.",
   "Desde o cessar-fogo, ao menos 1.500 palestinos foram mortos por ataques israelenses, segundo autoridades de saúde de Gaza; Israel diz que 4 soldados morreram. Autoridades palestinas falam em mais de 74 mil mortos desde o início da ofensiva, após o ataque do Hamas de 7/10/2023, que matou cerca de 1.200 pessoas.",
   "Cisjordânia: esta ficha ainda não traz um balanço atual; a busca abaixo já inclui o termo."
  ],
  sources:[
   ["Brasil 247 (Reuters): ataques em Gaza","https://www.brasil247.com/mundo/ataques-israelenses-matam-oito-palestinos-em-gaza-dizem-medicos/"],
   ["O Cafezinho: oito mortos apesar do cessar-fogo","https://www.ocafezinho.com/2026-11-01/exercito-de-israel-mata-8-palestinos-em-gaza-apesar-de-cessar-fogo-dos-eua"],
   ["SpaceMoney: fragilidade do cessar-fogo","https://www.spacemoney.com.br/economia/exterior/ataques-israelenses-gaza-quatro-mortos-cessar-fogo"]
  ],
  follow:[["OCHA: território palestino ocupado","https://www.ochaopt.org/"],["Al Jazeera: Gaza","https://www.aljazeera.com/where/palestine/"],["Google Notícias: Gaza","https://news.google.com/search?q=Gaza%20when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"israel-2026", themes:["Palestina e Oriente Médio","Política"], written:"2026-11-03", name:"Israel: eleição e pressão por novos ataques", short:"Israel", kind:"Geopolítica / política interna", status:"ativo",
  color:"#6BD0F2", started:"2026-10-27", countries:["IL"], kindKey:"other",
  alertTerm:"Netanyahu",
  query:'Netanyahu OR Knesset',
  facts:[
   "Na eleição da semana passada, o bloco de Netanyahu ficou com 53 das 120 cadeiras do Knesset, abaixo das 61 necessárias para maioria. Os partidos árabes tiveram 19. Netanyahu alegou fraude eleitoral por parte dos partidos árabes.",
   "Há receio de que ele pressione por novos ataques para se manter no poder, segundo a AP. Axios e AP relatam que Netanyahu pressiona Trump a lançar novos ataques ao Irã depois das eleições americanas; a Casa Branca não respondeu diretamente.",
   "Trump disse ter tido uma ligação “muito boa” com Netanyahu no sábado (31/10), sem dar detalhes. O gabinete de Netanyahu não comentou.",
   "A fala do líder supremo iraniano sobre “nenhum limite geográfico” vale para alvos dos EUA e de Israel."
  ],
  sources:[
   ["Fox News (1/11)","https://www.foxnews.com/live-news/iran-war-news-trump-us-israel-november-1"],
   ["PBS/AP","https://www.pbs.org/newshour/world/irans-delegation-has-left-negotiations-in-qatar-after-a-tense-weekend-heres-where-things-stand"],
   ["CBS News","https://www.cbsnews.com/live-updates/iran-war-us-trump-negotiations-midterms/"]
  ],
  follow:[["Times of Israel","https://www.timesofisrael.com/"],["Google Notícias: Netanyahu","https://news.google.com/search?q=Netanyahu%20when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"ucrania-russia", themes:["Conflitos","Diplomacia"], written:"2026-11-03", name:"Rússia × Ucrânia: negociações em Abu Dhabi", short:"Rússia × Ucrânia", kind:"Conflito / diplomacia", status:"ativo",
  color:"#F2D06B", started:"2026-11-02", countries:["UA","RU"], kindKey:"other",
  alertTerm:"Ucrânia",
  query:'(Ucrânia OR Ukraine OR Zelensky OR Kremlin) (Rússia OR Russia OR negociações OR talks OR cessar-fogo OR ceasefire OR Witkoff)',
  facts:[
   "2/11: o enviado dos EUA Steve Witkoff anunciou conversas trilaterais EUA, Rússia e Ucrânia em Abu Dhabi, nos dias 10 e 11/11. Witkoff e Jared Kushner lideram os negociadores americanos. Putin aceitou o formato depois de se reunir com Witkoff em São Petersburgo, cerca de duas semanas antes.",
   "Pauta: um possível cessar-fogo (apoiado por Washington e Kiev; a Rússia não o aceitou claramente), garantias de segurança para a Ucrânia e a “coalizão dos dispostos” europeia, apoio à reconstrução, troca de prisioneiros e retorno de crianças ucranianas levadas à Rússia.",
   "Obstáculos: analistas veem grande distância entre Moscou e Kiev. Conversas técnicas em janeiro e fevereiro avançaram em monitoramento, mas sem cessar-fogo. Rubio disse em 31/10 que não afirma que um acordo esteja próximo.",
   "Na semana passada, um cessar-fogo temporário mediado pelos EUA permitiu uma operação humanitária em Oleshky, cidade ocupada no sul.",
   "No campo: em 3/11, ataques russos feriram ao menos 62 pessoas numa unidade de saúde em Kharkiv e danificaram infraestrutura de energia; drones ucranianos atingiram uma refinaria em Yaroslavl, na Rússia."
  ],
  sources:[
   ["RFE/RL: retomada das conversas","https://www.rferl.org/a/us-russia-ukraine-peace-talks-abu-dhabi-ceasefire/33889451.html"],
   ["The National (2/11)","https://thenationalnews.com/news/us/2026/11/02/russia-ukraine-witkoff-abu-dhabi"],
   ["Al Jazeera (23/10): conversas previstas para novembro","https://www.aljazeera.com/news/2026/10/23/russia-ukraine-talks-planned-for-november-in-uae-kremlin"],
   ["Moscow Times: cessar-fogo em Oleshky","https://www.themoscowtimes.com/2026/10/24/russia-ukraine-agree-on-ceasefire-in-embattled-oleshky-plan-new-peace-talks-next-month-a94069"]
  ],
  follow:[["Kyiv Independent","https://kyivindependent.com/"],["ISW: avaliação da campanha","https://understandingwar.org/"],["Google Notícias: Ucrânia","https://news.google.com/search?q=Ucr%C3%A2nia%20Rússia%20when:2d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"brasil-eua", themes:["Brasil","Diplomacia","Economia"], written:"2026-11-03", name:"Brasil × EUA: tarifas e diplomacia", short:"Brasil × EUA", kind:"Brasil / diplomacia", status:"ativo",
  color:"#6BD08A", started:"2026-08-21", countries:["BR","US"], kindKey:"other",
  alertTerm:"Itamaraty",
  query:'(Lula OR Itamaraty OR Brasil) (tarifa OR tarifas OR Trump OR EUA OR Rubio OR USTR OR OMC)',
  facts:[
   "30/9: o chanceler Mauro Vieira e o ministro Márcio Elias Rosa (Desenvolvimento e Indústria) se reuniram com o representante de Comércio dos EUA, Jamieson Greer, em Milwaukee, à margem do G20 do Comércio. Estão em discussão tarifas de 25% e de 12,5% sobre produtos brasileiros.",
   "Washington acusa o Brasil de prejudicar o comércio americano por meio do Pix, do comércio digital, da propriedade intelectual e do acesso ao mercado de etanol, e alega “trabalho forçado” como vantagem comercial. Segundo o Itamaraty, foi criado um grupo de trabalho; não há acordo anunciado.",
   "25/9: consultas na OMC, em Genebra, terminaram sem acordo e abriram um prazo de 60 dias; depois disso o Brasil pode pedir um painel. O processo pode chegar a 2027, e o órgão de apelação da OMC está sem juízes desde 2019.",
   "O diálogo de alto nível começou após o telefonema entre Lula e Trump em 21/8.",
   "3/11 (matéria do ICL Notícias republicada pelo BNC Amazonas): o governo aposta que uma vitória democrata nas eleições de hoje limite o poder de Trump; o Planalto diz não pretender romper com Washington. Está prevista uma reunião entre Mauro Vieira e Marco Rubio em dezembro e há a possibilidade de um encontro Lula–Trump no G20, em Miami. Quase 30 deputados democratas enviaram carta a Rubio sobre o visto concedido a Flávio Bolsonaro."
  ],
  sources:[
   ["Tribuna do Sertão: reunião com o USTR (30/9)","https://www.tribunadosertao.com.br/geral/2026/09/30/988119-governo-lula-se-reune-com-administracao-trump-nos-eua-para-discutir-tarifas"],
   ["BNC Amazonas (ICL Notícias, 3/11)","https://bncamazonas.com.br/ta_na_midia/lula-aposta-em-derrota-de-trump-para-conter-ofensiva-dos-eua-no-brasil/"]
  ],
  follow:[["Itamaraty: notícias","https://www.gov.br/mre/pt-br/canais_atendimento/imprensa/notas-a-imprensa"],["USTR","https://ustr.gov/about-us/policy-offices/press-office/press-releases"],["Dólar hoje","https://economia.awesomeapi.com.br/json/last/USD-BRL"]],
  wallets:false},
 {id:"midterms-2026", themes:["Política"], written:"2026-11-03", name:"EUA: eleições legislativas (3/11) e o Irã", short:"Eleições EUA", kind:"Política / eleição", status:"ativo",
  color:"#7FB8F0", started:"2026-11-03", countries:["US"], kindKey:"other",
  alertTerm:"midterms",
  query:'midterms (Trump OR Congress OR Senate OR House OR Iran)',
  facts:[
   "Hoje, 3/11/2026, são as eleições legislativas dos EUA (midterms).",
   "Reportagens ligam a decisão sobre novos ataques ao Irã ao período depois da votação: a Fox diz que novos ataques não são esperados antes das eleições, e a AP fala em possível volta à “guerra total” depois delas.",
   "O Pentágono diz que a guerra já custou dezenas de bilhões de dólares, segundo a Fox.",
   "Esta ficha ainda não traz resultados; acompanhe a cobertura abaixo e os links de apuração."
  ],
  sources:[
   ["Fox News (1/11)","https://www.foxnews.com/live-news/iran-war-news-trump-us-israel-november-1"],
   ["PBS/AP","https://www.pbs.org/newshour/world/irans-delegation-has-left-negotiations-in-qatar-after-a-tense-weekend-heres-where-things-stand"],
   ["CBS News","https://www.cbsnews.com/live-updates/iran-war-us-trump-negotiations-midterms/"]
  ],
  follow:[["Google Notícias: midterms","https://news.google.com/search?q=midterms%20resultados%20when:1d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"ibama-garimpo", themes:["Brasil","Meio ambiente"], written:"2026-11-03", name:"Ibama × garimpo: destruição de dragas no Rio Madeira", short:"Ibama × garimpo", kind:"Meio ambiente / conflito", status:"ativo",
  color:"#8BD16B", started:"2026-10-27", countries:["BR"], kindKey:"other",
  alertTerm:"Ibama",
  query:'(Ibama OR garimpo OR garimpeiros OR dragas) (operação OR Madeira OR "terra indígena" OR PF OR destruição)',
  facts:[
   "30/10 (sexta): PF e Ibama fizeram a segunda fase da Operação Nêmesis contra a extração ilegal de ouro no Rio Madeira, acima da usina de Jirau (Rondônia). Segundo a PF, só foram atingidos pontos sem Permissão de Lavra Garimpeira e sem licenciamento ambiental, a cerca de 27 km da usina.",
   "As dragas não puderam ser removidas e foram inutilizadas. A PF diz que retirou o mercúrio metálico das embarcações antes e apreendeu armas e equipamentos de queima de amálgama. A PF não informou o número de dragas; relatos falam em 20 a 25. Segundo o deputado estadual Marcelo Cruz, uma operação anterior, em 27/10, destruiu 72 embarcações e equipamentos, incluindo 17 dragas.",
   "Reação política: o senador Marcos Rogério (PL, governador eleito de Rondônia) chamou a ação de abuso de autoridade e disse que vai cobrar explicações. O senador eleito Bruno Scheid se opõe e estima prejuízo de R$ 5 a 10 milhões. O deputado Lúcio Mosquini diz que seu projeto que proíbe a destruição de equipamentos já passou na Câmara e depende do Senado.",
   "Versões em disputa: o prefeito de Nova Mamoré, Marcélio Brasileiro, diz que muitos donos de dragas tinham licença; a reportagem do Expressão Rondônia também relata derramamento de material poluente no rio após a destruição. Esses pontos não foram confirmados pela PF nas matérias consultadas.",
   "1/11: o Ibama destruiu aviões e pistas de pouso usados pelo garimpo ilegal no Pará (o texto consultado não traz número nem local). O Ibama descreve a destruição como medida excepcional, usada quando retirar o equipamento é inviável ou arriscado."
  ],
  sources:[
   ["Rondônia Dinâmica (cobranças após a destruição)","https://www.rondoniadinamica.com/noticias/2026/11/apos-pf-e-ibama-destruirem-dragas-no-rio-madeira-autoridades-de-rondonia-cobram-explicacoes-e-regularizacao,257826.shtml"],
   ["Expressão Rondônia (Marcos Rogério)","https://expressaorondonia.com.br/marcos-rogerio-condena-ataque-aos-garimpeiros-e-cobrara-responsabilidade-do-governo-federal/"],
   ["GC Mais (Pará)","https://gcmais.com.br/noticias/2026/11/01/ibama-destroi-avioes-e-pistas-usadas-pelo-garimpo-ilegal-no-para"]
  ],
  follow:[["Ibama: notícias","https://www.gov.br/ibama/pt-br/assuntos/noticias"],["Polícia Federal","https://www.gov.br/pf/pt-br/assuntos/noticias"],["Google Notícias: Ibama garimpo","https://news.google.com/search?q=Ibama%20garimpo%20when:7d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"freezers-eu", themes:["Segurança digital"], written:"2026-11-03", name:"Freezers de supermercados na Europa", short:"Freezers na Europa", kind:"Infraestrutura / IoT", status:"ativo",
  color:"#60A5FA", started:"2026-10", countries:["FR","BE","SE","IE","EE","NL"],
  alertTerm:"freezer",
  query:'(supermarket OR supermarkets OR supermercado OR supermercados OR Delhaize OR Carrefour OR ICA) (freezer OR freezers OR refrigeration OR fridges OR refrigeração OR geladeiras OR congeladores) (hack OR hackers OR hacked OR cyberattack OR ataque)',
  facts:[
   "Primeiro ataque na França, semanas antes; o segundo começou por volta da meia-noite de domingo, 1º de novembro.",
   "Bélgica: Delhaize (Ahold Delhaize), Carrefour e Spar. Suécia: ICA e Coop. Depois houve relatos na Irlanda, Estônia e Países Baixos.",
   "Método relatado: o modo de degelo dos freezers foi acionado à distância, ignorando limites, até cerca de 50 °C.",
   "O número de lojas varia por veículo (de cerca de 700 a 2 mil). Nenhum grupo assumiu a autoria até agora.",
   "Nos EUA, o Pentágono passou a tratar falhas de freezers em bases militares, que estragaram comida, como suspeita de ciberataque; segundo a Reuters, autoridades acreditam que o Irã pode ser o responsável (29/10).",
   "Recomendação imediata das redes: tirar os controladores de refrigeração da internet aberta."
  ],
  sources:[
   ["Tom's Hardware","https://www.tomshardware.com/tech-industry/cyber-security/supermarket-freezers-across-europe-struck-in-second-crippling-cyberattack-hackers-raise-temperatures-to-50-degrees-celsius-in-belgium-and-sweden-destroying-food-stocks"],
   ["Poder360","https://www.poder360.com.br/poder-internacional/hackers-invadem-supermercados-na-europa-e-elevam-freezers-a-50c/"],
   ["CNN Brasil","https://www.cnnbrasil.com.br/economia/money/tecnologia/novo-ataque-hacker-atinge-geladeiras-de-supermercados-na-europa/"],
   ["ND+","https://ndmais.com.br/seguranca/ciberataque-a-supermercados-elevam-temperatura-de-freezers-a-50c/"],
   ["Reuters (bases dos EUA)","https://www.reuters.com/technology/pentagon-treating-military-base-freezer-malfunctions-suspected-cyberattack-2026-10-29/"]
  ],
  follow:[["Shodan: controladores expostos","https://www.shodan.io/search?query=refrigeration+controller"],["CERT-EU","https://cert.europa.eu/publications/security-advisories"],["CCB Bélgica","https://ccb.belgium.be/en/news"]],
  wallets:false},
 {id:"disney-2026", themes:["Outros"], written:"2026-11-03", name:"Disney", short:"Disney", kind:"Empresa · acompanhamento geral", status:"ativo",
  color:"#5FD3A0", started:"2026-10-20", countries:["US"], kindKey:"other",
  alertTerm:"Disney",
  query:'Disney',
  facts:[
   "Polícia: o gabinete do xerife do condado de Polk, na Flórida, anunciou na sexta-feira (30/10) uma operação contra tráfico humano e crimes sexuais contra crianças com 281 presos; 17 eram funcionários da Disney World e da Universal.",
   "As reportagens consultadas não trazem posicionamento da Disney nem da Universal sobre os funcionários presos.",
   "Empresa: a Bloomberg informou em 3/11 que a Disney planeja milhares de demissões, com meta de economizar 20% nos custos.",
   "Segurança digital: em 20/10, o grupo de extorsão WhiteArmour divulgou uma amostra de cerca de 2.800 registros de funcionários (nomes e e-mails corporativos), muitos da ABC News e da ESPN. A Disney não confirmou; o caso não está verificado."
  ],
  sources:[
   ["CTV News (operação na Flórida)","https://www.ctvnews.ca/world/article/17-disney-and-universal-employees-among-281-arrested-in-sex-trafficking-sting-sheriff-says/"],
   ["O Povo","https://www.opovo.com.br/noticias/mundo/2026/11/01/funcionarios-da-disney-e-da-universal-sao-presos-em-operacao-contra-exploracao-sexual-infantil.html"],
   ["Bloomberg (demissões)","https://www.bloomberg.com/news/articles/2026-11-03/disney-eyes-thousands-of-layoffs-with-managers-asked-to-cut-20"],
   ["Cypro (vazamento WhiteArmour)","https://cypro.co.uk/insights/cyber-bulletins/disney-data-breach-claim-staff-records-posted/"]
  ],
  follow:[["Notícias oficiais da Disney","https://thewaltdisneycompany.com/news/"],["Ação DIS","https://finance.yahoo.com/quote/DIS/"],["Google Notícias: Disney","https://news.google.com/search?q=Disney&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"binance-2026", themes:["Segurança digital","Economia"], written:"2026-11-03", name:"Ataques a exchanges de cripto", short:"Exchanges cripto", kind:"Cripto / exchanges", status:"ativo",
  color:"#C86BFA", started:"2026-10-29", countries:["KP","BR"],
  alertTerm:"Binance",
  query:'(Binance OR "Mercado Bitcoin" OR Polymarket OR Bithumb) (hack OR hacked OR heist OR stolen OR roubo OR ataque OR Lazarus OR TraderTraitor)',
  facts:[
   "Binance, 29/10/2026, cerca de 16h05 às 16h20 (Nova York): cerca de US$ 6,3 bilhões retirados da hot wallet em dez blockchains. É o maior roubo de cripto já registrado, acima do caso Bybit (US$ 1,5 bi, 2025).",
   "Binance: TRM Labs e o FBI atribuem ao TraderTraitor, ligado ao Lazarus (Coreia do Norte); o FBI publicou 628 endereços. Cerca de US$ 3 bi em stablecoins foram congelados por emissores como Tether e Circle. A Binance cobriu as perdas e retomou saques em 1º/11.",
   "Mercado Bitcoin, madrugada de 2/11: a maior parte das transferências entre 3h19 e 3h53 (Brasília), em pelo menos dez redes. A Hypernative estima perdas acima de US$ 40 milhões; outro veículo cita US$ 30,3 milhões. A exchange não confirmou valores e diz que clientes não tiveram perdas nem houve vazamento de dados.",
   "Mercado Bitcoin: depósitos e saques suspensos e cinco endereços de destino publicados (EVM, Bitcoin, Solana, Stellar e Tron). Não há atribuição nem prova pública de ligação com o caso Binance.",
   "Outros casos da mesma semana, em nível de manchete: a Polymarket pausou as negociações após cerca de US$ 2,5 milhões serem drenados por código de terceiros no site, e três financeiras sul-coreanas, entre elas a Bithumb, informaram vazamentos de dados (28/10)."
  ],
  sources:[
   ["Wikipedia: 2026 Binance hack","https://en.wikipedia.org/wiki/2026_Binance_hack"],
   ["CoinDesk (Binance e Lazarus)","https://www.coindesk.com/policy/2026/10/29/crypto-s-longtime-foe-north-korea-s-lazarus-group-likely-behind-binance-hack-blockchain-sleuths"],
   ["Hackread: 628 endereços do FBI","https://hackread.com/fbi-crypto-wallet-addresses-north-korea-binance-hack/"],
   ["InfoMoney (Mercado Bitcoin)","https://www.infomoney.com.br/onde-investir/mercado-bitcoin-sofre-ataque-hacker-dias-depois-da-binance/"],
   ["Tribuna do Sertão (estimativa Hypernative)","https://www.tribunadosertao.com.br/financas/2026/11/02/1011717-mercado-bitcoin-tem-perdas-de-us-40-milhoes-com-ataque-hacker-estima-empresa-de-seguranca"],
   ["BleepingComputer (Polymarket)","https://www.bleepingcomputer.com/news/security/polymarket-halts-trading-after-crypto-draining-script-breach-25m-traced/"],
   ["Reuters (Bithumb e outras)","https://www.reuters.com/legal/government/three-south-korean-financial-firms-including-bithumb-report-data-breaches-yonhap-2026-10-28/"]
  ],
  follow:[["Avisos do FBI (IC3)","https://www.ic3.gov/PSA"],["ZachXBT no X","https://x.com/zachxbt"],["MistTrack","https://misttrack.io/"],["Mercado Bitcoin no X (endereços)","https://x.com/MercadoBitcoin"]],
  wallets:true},
 {id:"dhs-icepick", themes:["Segurança digital","Política"], written:"2026-11-03", name:"Vazamento de dados do DHS", short:"DHS (Icepick)", kind:"Governo / vazamento", status:"ativo",
  color:"#F26B6B", started:"2026-10-28", countries:["US"],
  alertTerm:"DHS",
  query:'(DHS OR "Homeland Security" OR Icepick) (leak OR breach OR hacker OR vazamento OR hack OR DDoSecrets)',
  facts:[
   "Dados de mais de 40 mil funcionários do Departamento de Segurança Interna dos EUA (DHS) foram publicados; é cerca de um quinto da força de trabalho de 220 mil.",
   "Inclui nomes, cargos, e-mails de trabalho, celulares e locais de escritório, além de registros de login do Okta que mostram a quais sistemas cada pessoa tem acesso.",
   "Por agência: cerca de 21 mil da CBP, 10 mil do ICE e da HSI e quase mil da CISA, além de USCIS e Serviço de Proteção Federal.",
   "Quem alega: o hacker usa o nome “Department of Peace”; repassou à jornalista maia arson crimew, que enviou à DDoSecrets, onde o conjunto saiu como “Icepick”. Os registros parecem ter sido tirados por volta de meados de agosto.",
   "O DHS diz estar ciente de uma possível violação. A Okta diz não ter evidência de que seus sistemas foram comprometidos. Segundo o TechCrunch, é a segunda violação do DHS atribuída a esse hacker neste ano; não está claro se a falha foi corrigida."
  ],
  sources:[
   ["TechCrunch (28/10)","https://techcrunch.com/2026/10/28/hacker-stole-personnel-data-about-thousands-of-homeland-security-employees-including-cbp-and-ice-agents/"],
   ["This Week in Security (1/11)","https://this.weekinsecurity.com/this-week-in-security-november-1-2026-edition/"]
  ],
  follow:[["DDoSecrets","https://ddosecrets.com/"],["CISA: alertas","https://www.cisa.gov/news-events/cybersecurity-advisories"]],
  wallets:false},
 {id:"moldavia-2026", themes:["Segurança digital","Política"], written:"2026-11-03", name:"Ciberataque ao governo da Moldávia", short:"Moldávia", kind:"Governo / serviços públicos", status:"ativo",
  color:"#6BD0F2", started:"2026-10-19", countries:["MD"],
  alertTerm:"Moldova",
  query:'(Moldova OR Moldávia OR Moldavia) (cyberattack OR cyber OR ciberataque OR hackers OR "data breach")',
  facts:[
   "Tentativas de extração de dados entre 19 e 23/10. Os atacantes exploraram falhas em serviços acessíveis sem autenticação.",
   "Dados ligados a cerca de 750 mil pessoas foram expostos; a agência de governo digital (AGE) diz que o alvo era cerca de 1 milhão. Podem incluir dados pessoais, seguro saúde, benefícios, carteira de motorista, veículos e dados financeiros como IBAN e dívidas fiscais. Dados de cartão não foram afetados.",
   "82 serviços públicos digitais foram suspensos e mais de 30 sistemas, desconectados. Parte já foi restabelecida.",
   "Sem atribuição definitiva. O primeiro-ministro fala em indícios de campanha mais ampla com atores estatais estrangeiros, sem citar países; o chefe da agência de cibersegurança vê uso provável de IA para achar vulnerabilidades.",
   "A presidente Maia Sandu convocou o Conselho de Segurança Nacional (anúncio em 29/10)."
  ],
  sources:[
   ["RFE/RL","https://www.rferl.org/a/moldova-cyberattack-data-breach-750000-sandu/33886733.html"],
   ["This Week in Security (1/11)","https://this.weekinsecurity.com/this-week-in-security-november-1-2026-edition/"]
  ],
  follow:[["Agência de Governo Digital (AGE)","https://www.egov.md/"],["Notícias: Moldávia ciberataque","https://news.google.com/search?q=Moldova%20cyberattack%20when:7d&hl=pt-BR&gl=BR&ceid=BR:pt-419"]],
  wallets:false},
 {id:"infra-fisica", themes:["Segurança digital","Conflitos"], written:"2026-11-03", name:"Hackers e infraestrutura física na Europa", short:"Infraestrutura física", kind:"Infraestrutura / sabotagem", status:"ativo",
  color:"#F2D06B", started:"2026-10-27", countries:["DE","ES","BE"],
  alertTerm:"sabotage",
  query:'(Sungrow OR "solar inverters" OR sabotage OR sabotagem) (hackers OR cyberattack OR ciberataque OR hacked)',
  facts:[
   "Alemanha: segundo a Die Zeit, hackers tinham acesso ao sistema de retaguarda capaz de controlar cerca de 250 mil instalações solares da Sungrow, o que poderia permitir um desligamento simultâneo com risco para a rede elétrica.",
   "Bloomberg (27/10): hackers alinhados à Rússia teriam causado danos físicos na Espanha e em cerca de 20 outros países, muitos da OTAN, incluindo fornos de crematório e controles de temperatura de vinícolas.",
   "Bélgica: a agência de finanças e impostos tirou o portal fiscal do ar após ciberataque (28/10).",
   "Os itens acima vêm de um resumo semanal de segurança; as reportagens originais devem ser lidas antes de citar números. Os freezers de supermercados são acompanhados no incidente próprio."
  ],
  sources:[
   ["Die Zeit (Sungrow)","https://www.zeit.de/digital/2026-10/hackerangriff-solaranlagen-sicherheitsluecke-blackout-solarenergie"],
   ["Bloomberg (Rússia e sabotagem física)","https://www.bloomberg.com/news/features/2026-10-27/russia-linked-hackers-are-turning-cyberattacks-into-a-physical-threat"],
   ["Euronews (Bélgica)","https://www.euronews.com/2026/10/28/belgiums-finance-and-tax-agency-hit-by-cyberattack"],
   ["This Week in Security (1/11)","https://this.weekinsecurity.com/this-week-in-security-november-1-2026-edition/"]
  ],
  follow:[["CERT-EU","https://cert.europa.eu/publications/security-advisories"],["CISA: ICS","https://www.cisa.gov/topics/industrial-control-systems"]],
  wallets:false}
];

/* incidentes criados pelo usuário */
M.myIncidents = {
  all(){ return M.store.get("incidents", []); },
  save(l){ M.store.set("incidents", l); }
};
/* nomes e ordem escolhidos por você valem para o site todo e para o bot do Telegram */
M.allIncidents = () => {
  const names = M.store.get("incNames", {}), order = M.store.get("incOrder", []);
  const hid = M.store.get("incHidden", []);
  const list = M.INCIDENTS.concat(M.myIncidents.all()).filter(i => !hid.includes(i.id)).map(i => { const j = i.themes ? i : {...i, themes:["Outros"]}; return names[i.id] ? {...j, name:names[i.id], short:names[i.id]} : j; });
  const builtin = id => M.INCIDENTS.some(x => x.id === id);
  const pos = id => { const k = order.indexOf(id); return k < 0 ? (builtin(id) ? -1 : 1e6) : k; };
  return list.map((i, k) => [i, k]).sort((a, b) => pos(a[0].id) - pos(b[0].id) || a[1] - b[1]).map(x => x[0]);
};
M.THEMES = ["Conflitos","Diplomacia","Palestina e Oriente Médio","Brasil","Política","Economia","Meio ambiente","Segurança digital","Outros"];
M.hiddenIncidents = () => { const hid = M.store.get("incHidden", []); return M.INCIDENTS.concat(M.myIncidents.all()).filter(i => hid.includes(i.id)); };
M.hideIncident = id => { const h = M.store.get("incHidden", []); if (!h.includes(id)) h.push(id); M.store.set("incHidden", h); };
M.showIncidents = () => M.store.set("incHidden", []);
M.renameIncident = (id, name) => {
  const names = M.store.get("incNames", {}); name = String(name || "").trim();
  if (name) names[id] = name; else delete names[id];
  M.store.set("incNames", names);
};
M.moveIncident = (id, toIdx) => {
  const ids = M.allIncidents().map(i => i.id).filter(x => x !== id);
  ids.splice(Math.max(0, Math.min(ids.length, toIdx)), 0, id);
  M.store.set("incOrder", ids);
};
/* incidente criado à mão que já virou ficha pronta: troca pelo da ficha (uma vez) */
(function mergeLegacy(){
  const L = {"mercado-bitcoin":"binance-2026"};
  const tg = M.store.get("tg", null);
  if (tg && tg.subs){ let ch = false; for (const sub of Object.values(tg.subs)){ const p = sub.prefs; if (p && p.incIds && p.incIds.some(id => L[id])){ p.incIds = [...new Set(p.incIds.map(id => L[id] || id))]; ch = true; } } if (ch) M.store.set("tg", tg); }
  const w = M.store.get("wallets", []); if (w.some(x => L[x.inc])) M.store.set("wallets", w.map(x => L[x.inc] ? {...x, inc:L[x.inc]} : x));
  const nm = M.store.get("incNames", {}); if (nm["mercado-bitcoin"]){ delete nm["mercado-bitcoin"]; M.store.set("incNames", nm); }
  const od = M.store.get("incOrder", []); if (od.includes("mercado-bitcoin")) M.store.set("incOrder", od.filter(x => x !== "mercado-bitcoin"));
})();
(function migrate(){
  const n = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const mine = M.myIncidents.all();
  const map = {};
  const keep = mine.filter(i => { const b = M.INCIDENTS.find(x => n(x.short) === n(i.name)); if (b){ map[i.id] = b.id; return false; } return true; });
  if (!Object.keys(map).length) return;
  M.myIncidents.save(keep);
  const tg = M.store.get("tg", null);
  if (tg && tg.subs){ for (const s of Object.values(tg.subs)){ const p = s.prefs; if (p && p.incIds) p.incIds = p.incIds.map(id => map[id] || id); } M.store.set("tg", tg); }
  const w = M.store.get("wallets", []); if (w.length) M.store.set("wallets", w.map(x => map[x.inc] ? {...x, inc:map[x.inc]} : x));
})();

/* ---------- como cada incidente é buscado ----------
   Cada incidente tem: termos do alvo (grupos; a manchete precisa ter pelo menos um termo de CADA grupo),
   modo ("attack": também precisa falar de ataque/vazamento/roubo; "all": tudo sobre o alvo),
   busca no Google Notícias e busca no GDELT. Tudo pode ser ajustado na página Incidentes. */
const ATTACK_Q = "(hack OR hacked OR hacker OR hackers OR cyberattack OR breach OR ransomware OR leak OR ataque OR invasão OR vazamento OR ciberataque)";
const ATTACK_GQ = "(hacker OR hackers OR hack OR ataque OR vazamento OR invasão OR breach OR leak OR ransomware OR extorsão OR roubo OR heist)";
const ATTACK_RX = /hack|cyber|breach|ransomware|leak|vaza|ataque|attack|invas|ciberat|malware|phishing|ddos|extor|extortion|roub|desvi|furto|heist|stolen|exploit|lazarus|tradertraitor|north korea|coreia do norte|sanç|sanction|congela|frozen|freeze|saques? suspens|withdrawals|incidente de seguran|security incident|sabotag|50 ?°c|50 graus|whitearmour/i;
const norm = s => String(s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const STOP = new Set("milhoes milhao million millions bilhoes billion mais more about sobre after says diz dizem a o os as de da do das dos e em no na nos nas um uma para por com sem que se ao à às the of and to in on for with by at from is are was were be as an or after over into new said its it this that hack hacker hackers ataque attack cyberattack breach ransomware vazamento invasao invasão leak".split(" "));
M.coreTerms = inc => {
  const head = (inc.query || "").split("(")[0].trim() || inc.query || "";
  const raw = head.replace(/\b(OR|AND|NOT)\b/g, " ").match(/"[^"]+"|[\p{L}\p{N}][\p{L}\p{N}.-]*/gu) || [];
  return [...new Set(raw.map(t => norm(t.replace(/"/g, ""))).filter(t => t.length > 2 && !STOP.has(t)))];
};
/* padrões revisados dos incidentes prontos */
const DEFAULTS = {
  "freezers-eu":{groups:[["supermercad","supermarket","delhaize","carrefour","spar","coop","ica "],["freezer","fridge","geladeira","congelador","refrigera","frigor"]], mode:"attack",
    gq:'(supermercado OR supermercados OR supermarket OR supermarkets OR Delhaize OR Carrefour) (freezer OR freezers OR geladeiras OR refrigeração OR fridges OR frigoríficos)'},
  "disney-2026":{groups:[["disney"]], mode:"all", gq:"Disney"},
  "binance-2026":{groups:[["binance","mercado bitcoin","polymarket","bithumb"]], mode:"attack", gq:'(Binance OR "Mercado Bitcoin" OR Polymarket OR Bithumb) (hack OR hackers OR roubo OR ataque OR Lazarus OR "Coreia do Norte" OR "North Korea" OR TraderTraitor)'},
  "eua-ira":{groups:[["iran","irã","irão","tehran","teerã","teera","qeshm"],["trump","eua","estados unidos","united states","u.s.","us ","pentagon","pentágono","washington","strike","strikes","ataque","ataques","vance","rubio","negocia","talks","guerra","war","hormuz","ormuz"]], mode:"all", gq:'(Irã OR Iran) (EUA OR Trump OR ataque OR strike OR negociações OR talks)'},
  "ormuz-2026":{groups:[["hormuz","ormuz","ukmto","petroleiro","tanker","houthi","houthis","hutis"]], mode:"all", gq:'(Hormuz OR Ormuz OR UKMTO) (ataque OR navio OR tanker OR bloqueio OR attack OR vessel)'},
  "israel-2026":{groups:[["netanyahu","knesset"]], mode:"all", gq:'Netanyahu OR Knesset'},
  "midterms-2026":{groups:[["midterm","midterms","meio de mandato","eleições legislativas","eleicoes legislativas","legislativas dos eua"]], mode:"all", gq:'(midterms OR "eleições de meio de mandato" OR "eleições legislativas") (EUA OR Trump OR Congresso)'},
  "gaza-palestina":{groups:[["gaza","palest","hamas","cisjord","west bank","khan younis","rafah"]], mode:"all", gq:'Gaza OR Palestina OR Hamas OR Cisjordânia'},
  "ucrania-russia":{groups:[["ucrania","ukraine","zelensk","kiev","kyiv","kharkiv","oleshky"],["russia","russian","russo","russa","kremlin","putin","negocia","talks","cessar","ceasefire","witkoff","paz","peace","ataque","drone","guerra","war"]], mode:"all", gq:'(Ucrânia OR Ukraine OR Zelensky) (Rússia OR Russia OR negociações OR talks OR cessar-fogo OR Witkoff)'},
  "brasil-eua":{groups:[["brasil","brazil","lula","itamaraty","vieira","mauro vieira"],["tarifa","tarifas","tariff","trump","rubio","ustr","omc","wto","greer","eua","estados unidos"]], mode:"all", gq:'(Lula OR Itamaraty OR Brasil) (tarifas OR Trump OR EUA OR Rubio OR OMC)'},
  "ibama-garimpo":{groups:[["ibama","garimp","draga","dragas"]], mode:"all", gq:'(Ibama OR garimpo OR garimpeiros OR dragas) (operação OR Madeira OR "terra indígena" OR PF OR destruição)'},
  "dhs-icepick":{groups:[["dhs","homeland security","icepick"]], mode:"attack", gq:'(DHS OR "Homeland Security" OR Icepick) (leak OR breach OR hacker OR vazamento OR DDoSecrets)'},
  "moldavia-2026":{groups:[["moldova","moldávia","moldavia"]], mode:"attack", gq:'(Moldova OR Moldávia) (cyberattack OR ciberataque OR hackers OR "data breach")'},
  "infra-fisica":{groups:[["sungrow","solar","sabotage","sabotagem","crematori","winery","vinícola","physical damage","danos físicos","tax agency","finance and tax"]], mode:"attack", gq:'(Sungrow OR "solar systems" OR sabotage OR sabotagem) (hackers OR cyberattack OR ciberataque)'}
};
/* só é tratado como ataque quando você escolhe isso; o padrão é acompanhar tudo sobre o alvo */
const isCyber = inc => inc.kindKey === "cyber";
M.searchCfg = function(inc){
  const ov = (M.store.get("incCfg", {}))[inc.id] || null;
  const def = DEFAULTS[inc.id];
  let groups, mode, gq, dq;
  if (def){ groups = def.groups; mode = def.mode; gq = def.gq; dq = inc.query; }
  else {
    const t = M.coreTerms(inc); groups = [t.length ? t : [norm(inc.name)]];
    mode = isCyber(inc) ? "attack" : "all";
    const head = (inc.query || "").split("(")[0].trim() || inc.query || inc.name;
    gq = mode === "attack" ? `${head} ${ATTACK_GQ}` : head;
    dq = mode === "attack" ? `${inc.query} ${ATTACK_Q}` : inc.query;
  }
  if (inc.cfg){ groups = inc.cfg.groups; mode = inc.cfg.mode || "all"; gq = inc.cfg.gq; dq = inc.cfg.dq; }
  if (ov){
    if (ov.groups && ov.groups.length) groups = ov.groups;
    if (ov.mode) mode = ov.mode;
    if (ov.gq) gq = ov.gq;
    if (ov.dq) dq = ov.dq;
  }
  return {groups, mode, gq, dq, custom:!!ov};
};
M.saveSearchCfg = (id, cfg) => { const all = M.store.get("incCfg", {}); if (cfg) all[id] = cfg; else delete all[id]; M.store.set("incCfg", all); };
M.incidentQuery = inc => M.searchCfg(inc).dq;
/* separa o que fica e o que sai, com o motivo */
M.judge = (inc, arts) => {
  const c = M.searchCfg(inc); const kept = [], dropped = [];
  for (const a of arts){
    const t = " " + norm(a.title) + " ";
    const miss = c.groups.find(g => !g.some(x => t.includes(norm(x))));
    if (miss){ dropped.push({...a, why:`não cita ${miss.slice(0, 3).join(" / ")}`}); continue; }
    if (c.mode === "attack" && !ATTACK_RX.test(t)){ dropped.push({...a, why:"cita o alvo, mas não fala de ataque, vazamento ou roubo"}); continue; }
    kept.push(a);
  }
  return {kept, dropped};
};
M.relevant = (inc, arts) => M.judge(inc, arts).kept;

/* Google Notícias (RSS público): muitos veículos, quase em tempo real */
M.googleNews = async function(q, days = 7){
  const out = []; let ok = 0, err = null;
  for (const [hl, gl, ceid] of [["pt-BR","BR","BR:pt-419"], ["en-US","US","US:en"]]){
    try{
      const xml = await M.get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + " when:" + days + "d")}&hl=${hl}&gl=${gl}&ceid=${ceid}`, {type:"text", prefer:"proxy", timeout:15000});
      const doc = new DOMParser().parseFromString(xml, "text/xml");
      if (!doc.getElementsByTagName("channel").length) throw new Error("resposta inesperada");
      ok++;
      for (const it of doc.getElementsByTagName("item")){
        const g = t => (it.getElementsByTagName(t)[0]?.textContent || "").trim();
        const src = it.getElementsByTagName("source")[0];
        const srcName = (src?.textContent || "").trim();
        const srcUrl = src?.getAttribute("url") || "";
        let title = g("title"); if (srcName && title.endsWith(" - " + srcName)) title = title.slice(0, -(srcName.length + 3));
        out.push({url:g("link"), title, domain:(srcUrl.replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "") || srcName), lang: hl.startsWith("pt") ? "Portuguese" : "English", src: gl === "BR" ? "Brazil" : "", t:Date.parse(g("pubDate")) || Date.now(), via:"Google Notícias"});
      }
    }catch(e){ err = e.message; }
  }
  if (!ok) throw new Error(err || "não respondeu");
  return out;
};
/* Bing Notícias (RSS): entrega o endereço direto da matéria, o resumo e a foto */
M.bingNews = async function(q, days = 7){
  const out = []; let ok = 0, err = null;
  for (const [lang, cc] of [["pt-BR","BR"], ["en-US","US"]]){
    try{
      const xml = await M.get(`https://www.bing.com/news/search?q=${encodeURIComponent(q)}&format=rss&setlang=${lang}&cc=${cc}`, {type:"text", prefer:"proxy", timeout:15000});
      const doc = new DOMParser().parseFromString(xml, "text/xml");
      if (!doc.getElementsByTagName("channel").length) throw new Error("resposta inesperada");
      ok++;
      for (const it of doc.getElementsByTagName("item")){
        const g = t => (it.getElementsByTagName(t)[0]?.textContent || "").trim();
        const link = g("link"); let url = link; try{ const u = new URL(link).searchParams.get("url"); if (u) url = u; }catch(e){}
        let dom = ""; try{ dom = new URL(url).hostname.replace(/^www\./, ""); }catch(e){}
        const im = g("News:Image");
        out.push({url, title:g("title"), domain:dom || g("News:Source"), lang: lang.startsWith("pt") ? "Portuguese" : "English", src: cc === "BR" ? "Brazil" : "", t:Date.parse(g("pubDate")) || Date.now(), via:"Bing Notícias", desc:g("description"), img: im ? im.replace(/^http:/, "https:") + "&w=640&h=360&c=14" : ""});
      }
    }catch(e){ err = e.message; }
  }
  if (!ok) throw new Error(err || "não respondeu");
  return out.filter(a => Date.now() - a.t <= days * 864e5 + 36e5);
};
const ckey = (inc, days) => { const c = M.searchCfg(inc); return "inc3:" + inc.id + ":" + days + ":" + JSON.stringify([c.groups, c.mode, c.gq, c.dq]); };
M.incidentReport = (inc, days = 7) => M.cache.get(ckey(inc, days), 6*3600e3);
M.incidentCoverage = async function(inc, days = 7, force){
  const key = ckey(inc, days);
  const hit = !force && M.cache.get(key, 10*60e3); if (hit) return hit.kept;
  const c = M.searchCfg(inc);
  const url = "https://api.gdeltproject.org/api/v2/doc/doc?query=" + encodeURIComponent(c.dq) + `&mode=artlist&maxrecords=250&timespan=${days}d&sort=datedesc&format=json`;
  const stat = {google:{n:0, err:null}, gdelt:{n:0, err:null}, bing:{n:0, err:null}};
  const [gd, gn, bn] = await Promise.all([
    M.get(url, {timeout:25000}).then(d => (d.articles || []).map(a => ({url:a.url, title:a.title, domain:a.domain, lang:a.language, src:a.sourcecountry, via:"GDELT", img:a.socialimage || "",
      t: a.seendate ? Date.parse(a.seendate.replace(/(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z/, "$1-$2-$3T$4:$5:$6Z")) : Date.now()}))).catch(e => { stat.gdelt.err = e.message; return []; }),
    M.googleNews(c.gq, days).catch(e => { stat.google.err = e.message; return []; }),
    M.bingNews(c.gq, days).catch(e => { stat.bing.err = e.message; return []; })
  ]);
  stat.google.n = gn.length; stat.gdelt.n = gd.length; stat.bing.n = bn.length;
  if (stat.gdelt.err && stat.google.err && stat.bing.err) throw new Error("as fontes de notícias não responderam");
  const recent = [...bn, ...gn, ...gd].filter(a => Date.now() - a.t <= days * 864e5 + 36e5);
  const seen = new Set();
  const uniq = recent.filter(a => { const k = norm(a.title).replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 60); if (seen.has(k)) return false; seen.add(k); return true; });
  const {kept, dropped} = M.judge(inc, uniq);
  kept.sort((a,b) => b.t - a.t);
  M.cache.set(key, {kept, dropped:dropped.slice(0, 80), stat, at:Date.now(), days});
  return kept;
};
M.incidentCached = inc => M.incidentReport(inc, 7)?.kept || null;

/* ---------- afrouxar a busca sozinho quando ela está estreita demais ---------- */
M.GENERIC = new Set("combate grupo suspeito suspeita suspeitos enviar sobre contra apos operacao investigacao policia federal nova novo diz afirma anuncia aponta revela mostra caso casos pessoas brasil brasileiro governo sofre sistemas fora".split(" "));
/* Termos-âncora: os 2 mais específicos (nomes próprios, palavras raras) nunca saem da busca.
   Só se afrouxa tirando palavras genéricas, senão qualquer notícia com "Israel" e "pessoas" entra. */
M.tuneOrder = (groups, text) => {
  const caps = new Set((String(text || "").match(/(?<!^)\b[A-ZÀ-Ú][\p{L}]{2,}/gu) || []).map(norm));
  const sc = g => g[0].length + (caps.has(g[0]) ? 6 : 0) - (M.GENERIC.has(g[0]) ? 8 : 0);
  const idx = groups.map((g, i) => i).sort((a, b) => sc(groups[b]) - sc(groups[a]));
  return idx.slice(2).reverse();           /* do mais dispensável para o menos */
};
M.autoTune = async function(inc, arts, onStep){
  const orig = JSON.parse(JSON.stringify(M.searchCfg(inc)));
  const simple = c => c.mode === "all" && c.groups.length > 2 && c.groups.every(g => g.length === 1);
  if (!simple(orig)) return {arts, tuned:null};
  const text = (inc.source && inc.source.input) || inc.name;
  let cur = arts, groups = orig.groups.map(g => [...g]); const removed = [];
  for (let step = 0; step < 2 && cur.length < 6 && groups.length > 2; step++){
    const k = M.tuneOrder(groups, text)[0]; if (k == null) break;
    const gone = groups[k][0], next = groups.filter((_, j) => j !== k), q = next.map(g => g[0]).join(" ");
    onStep && onStep(step + 1, gone);
    const prevCfg = inc.cfg; inc.cfg = {groups:next, mode:"all", gq:q, dq:q};
    let got; try{ got = await M.incidentCoverage(inc, 7, true); }catch(e){ inc.cfg = prevCfg; break; }
    if (got.length <= cur.length){ inc.cfg = prevCfg; break; }
    groups = next; cur = got; removed.push(gone);
  }
  return {arts:cur, tuned: removed.length ? {v2:true, removed, orig:{groups:orig.groups, mode:orig.mode, gq:orig.gq, dq:orig.dq}} : null};
};
/* conserta incidentes ajustados pela regra antiga (que podia tirar a palavra mais importante) */
(function migrateTuned(){
  try{
    const all = M.myIncidents.all(); let ch = false;
    all.forEach(i => { if (!i.tuned || i.tuned.v2 || !i.tuned.orig) return;
      const o = i.tuned.orig, n = Math.min((i.tuned.removed || []).length, Math.max(o.groups.length - 2, 0)); let groups = o.groups.map(g => [...g]);
      const drop = M.tuneOrder(groups, (i.source && i.source.input) || i.name).slice(0, n); groups = groups.filter((_, j) => !drop.includes(j));
      const q = groups.map(g => g[0]).join(" "); i.cfg = {groups, mode:"all", gq:q, dq:q};
      i.tuned = {v2:true, removed:drop.map(j => o.groups[j][0]), orig:o}; ch = true; });
    if (ch) M.myIncidents.save(all);
  }catch(e){}
})();

/* ---------- aprofundar: termos parecidos e lacunas ---------- */
const GAPS = [
  {k:"invest", t:"andamento da investigação ou da Justiça (inquérito, denúncia, prisão, decisão)", q:"investigação OR inquérito OR polícia OR denúncia OR justiça", rx:/(investig|inquerito|policia|ministerio publico|denunc|prisao|preso|operacao|justica|tribunal|stf|juiz|decisao|liminar)/},
  {k:"resposta", t:"resposta dos envolvidos (nota, defesa, posicionamento oficial)", q:"nota OR defesa OR nega OR afirma OR comunicado", rx:/(\bnota\b|defesa|\bnega|afirma|responde|manifest|comunicado|esclarece|pronunci)/},
  {k:"impacto", t:"impacto e consequências (afetados, prejuízo, vítimas, danos)", q:"impacto OR prejuízo OR afetados OR vítimas OR danos", rx:/(impact|prejuiz|afetad|consequen|suspens|interromp|fora do ar|vitima|morto|ferid|dano)/},
  {k:"causa", t:"causa ou motivo (por que aconteceu, origem)", q:'motivo OR causa OR "por que" OR origem', rx:/(por que|motivo|causa|origem|hipotese|razao|suspeita de)/},
  {k:"numeros", t:"números e valores (quantos, quanto, total)", q:"total OR milhões OR valor OR quantos", rx:/(r\$|us\$|\d+\s?(mil|milhoes|%|pessoas|vitimas|mortos|feridos|presos|casos|brasileiras|brasileiros))/},
  {k:"reacao", t:"reação de autoridades e da sociedade (governo, parlamentares, entidades)", q:"reação OR crítica OR governo OR ministro OR deputados", rx:/(reag|repudi|critic|protest|oposicao|governo|ministro|senado|camara|deputad|entidade)/}
];
const sleep = ms => new Promise(r => setTimeout(r, ms));
const tkey = t => norm(t).replace(/[^\p{L}\p{N} ]/gu, "").slice(0, 60);
const deepAll = () => M.store.get("deep", {});
M.deepGet = id => deepAll()[id] || null;
/* o que o "Aprofundar" achou entra na cobertura do incidente (sinopse, mapa, contagens) */
M.withDeep = (inc, arts) => {
  const d = M.deepGet(inc.id); if (!d || !(d.related || []).length) return arts;
  const have = new Set(arts.map(a => a.url)), hk = new Set(arts.map(a => tkey(a.title)));
  const extra = d.related.filter(a => !have.has(a.url) && !hk.has(tkey(a.title))).map(a => ({...a, via:"Aprofundar"}));
  return arts.concat(extra).sort((a, b) => b.t - a.t);
};
M.deepDive = async function(inc, arts, onStep){
  const cfg = M.searchCfg(inc);
  const coreTok = [...new Set(cfg.groups.map(g => norm(g[0] || "")).filter(Boolean))];
  const base = coreTok.join(" "), base2 = coreTok.slice(0, 2).join(" ");
  const coreSet = new Set(coreTok.flatMap(t => t.split(" ")));
  /* termos parecidos: palavras e nomes que se repetem nas manchetes e ainda não estão na busca */
  const freq = {};
  arts.forEach(a => new Set(norm(a.title).match(/[\p{L}\p{N}]{4,}/gu) || []).forEach(w => { if (!STOP.has(w) && !coreSet.has(w)) freq[w] = (freq[w] || 0) + 1; }));
  const minN = arts.length < 4 ? 1 : 2;
  const terms = Object.entries(freq).filter(([, n]) => n >= minN).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
  const ent = {};
  arts.forEach(a => (a.title.match(/[A-ZÀ-Ú][\p{L}]+(?:\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú][\p{L}]+)+/gu) || []).forEach(e => { const k = e.trim(); if (!coreSet.has(norm(k)) && norm(k).split(" ").some(w => !coreSet.has(w))) ent[k] = (ent[k] || 0) + 1; }));
  const entities = Object.entries(ent).filter(([, n]) => n >= minN).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([e]) => e);
  /* o que as manchetes atuais cobrem */
  const heads = arts.map(a => " " + norm(a.title) + " ");
  const absent = GAPS.filter(g => !heads.some(h => g.rx.test(h)));
  /* consultas: busca mais larga, uma por lacuna e uma por nome */
  const qs = [{q:base2 || base, why:"busca mais larga (menos termos)"}];
  absent.slice(0, 3).forEach(g => qs.push({q:`${base2 || base} (${g.q})`, why:g.t.split(" (")[0], fam:g.k}));
  if (entities[0]) qs.push({q:`"${entities[0]}" ${coreTok[0] || ""}`.trim(), why:"nome que se repete: " + entities[0]});
  const have = new Set(arts.map(a => a.url)), haveT = new Set(arts.map(a => tkey(a.title)));
  const need = Math.max(1, Math.ceil(coreTok.length / 2));
  const related = []; let err = null, okq = 0;
  for (let n = 0; n < qs.length; n++){
    const Q = qs[n]; onStep && onStep(n + 1, qs.length, Q.why);
    try{
      const [g1, b1] = await Promise.all([M.googleNews(Q.q, 14).catch(() => null), M.bingNews(Q.q, 14).catch(() => null)]); if (!g1 && !b1) throw new Error("as fontes não responderam"); okq++;
      const got = (b1 || []).concat(g1 || []);
      for (const a of got){
        if (have.has(a.url) || haveT.has(tkey(a.title))) continue;
        const t = " " + norm(a.title) + " ";
        const hits = coreTok.filter(c => c.split(" ").every(w => t.includes(w))).length;
        if (hits < need) continue;
        have.add(a.url); haveT.add(tkey(a.title));
        related.push({url:a.url, title:a.title, domain:a.domain, t:a.t, lang:a.lang, desc:a.desc || "", img:a.img || "", fam:Q.fam || (n === 0 ? "wide" : "ent"), why:Q.why});
      }
    }catch(e){ err = e.message; }
    if (n < qs.length - 1) await sleep(900);
  }
  if (!okq) throw new Error(err || "não respondeu");
  related.sort((a, b) => b.t - a.t);
  /* lacunas: o que as manchetes (as atuais e as novas) ainda não mostram */
  const all = arts.concat(related), allH = all.map(a => " " + norm(a.title) + " ");
  const gaps = GAPS.filter(g => !allH.some(h => g.rx.test(h))).map(g => g.t);
  const doms = new Set(all.map(a => a.domain));
  const struct = [];
  if (doms.size < 3) struct.push(`Poucos veículos (${doms.size}): falta confirmação independente em outras redações.`);
  if (!all.some(a => /(gov\.br|jus\.br|leg\.br|mp\.br|\.gov\b|\.mil\b)/.test(a.domain || ""))) struct.push("Nenhuma fonte oficial (governo, polícia, Justiça) entre as manchetes: procure o comunicado original.");
  if (all.length && all.every(a => /portug/i.test(a.lang || ""))) struct.push("Só imprensa em português: não apareceu cobertura internacional.");
  const newest = Math.max(0, ...all.map(a => a.t));
  if (newest && Date.now() - newest > 48 * 36e5) struct.push("A matéria mais recente tem mais de 2 dias: pode não haver novidade ou a busca está estreita.");
  const out = {at:Date.now(), terms, entities, related:related.slice(0, 30), gaps, struct, queries:qs.map(q => q.q), n:arts.length};
  const m = deepAll(); m[inc.id] = out; M.store.set("deep", m);
  return out;
};

/* ---------- sinopse automática, montada só a partir das manchetes ---------- */
M.autoSynopsis = function(inc, arts, db, span = "7 dias"){
  if (!arts.length) return null;
  const sorted = [...arts].sort((a,b) => a.t - b.t);
  const first = sorted[0], last = sorted[sorted.length - 1];
  const doms = new Set(arts.map(a => a.domain));
  /* dia de pico */
  const byDay = {}; arts.forEach(a => { const d = new Date(a.t).toLocaleDateString("pt-BR",{day:"2-digit",month:"2-digit"}); byDay[d] = (byDay[d]||0)+1; });
  const peak = Object.entries(byDay).sort((a,b) => b[1]-a[1])[0];
  /* palavras que mais se repetem */
  const core = new Set(M.coreTerms(inc));
  const freq = {};
  arts.forEach(a => new Set(norm(a.title).match(/[\p{L}\p{N}]{4,}/gu) || []).forEach(w => { if (!STOP.has(w) && !core.has(w)) freq[w] = (freq[w]||0)+1; }));
  const topWords = Object.entries(freq).filter(([,n]) => n >= 2).sort((a,b) => b[1]-a[1]).slice(0, 8).map(([w]) => w);
  /* lugares e países citados */
  const places = {};
  arts.forEach(a => { const g = window.geoTitle && geoTitle(a.title); if (g) places[g.name] = (places[g.name]||0)+1;
    if (db) for (const [cc, c] of Object.entries(db.c)) { if (c.n.length > 3 && norm(a.title).includes(norm(c.n))) places[c.n] = (places[c.n]||0)+1; else if (c.en.length > 3 && norm(a.title).includes(norm(c.en))) places[c.n] = (places[c.n]||0)+1; } });
  const topPlaces = Object.entries(places).sort((a,b) => b[1]-a[1]).slice(0, 6).map(([p]) => p);
  /* números citados: dinheiro, percentuais, quantidades */
  const nums = new Map();
  arts.forEach(a => (a.title.match(/(US\$|R\$|\$|€|£)\s?\d[\d.,]*\s?(bi|bilh\w*|mi|milh\w*|mil|billion|million|bn|m|k)?|\d[\d.,]*\s?(%|°C|TB|GB|mil(hões)?|million|billion|lojas|stores|clientes|customers|users|usuários|contas|accounts|records|registros|pessoas|people)/gi) || []).forEach(n => { const k = n.trim(); if (!nums.has(k)) nums.set(k, a); }));
  /* manchetes mais representativas: compartilham mais palavras com as outras, de veículos diferentes */
  const score = a => [...new Set(norm(a.title).match(/[\p{L}\p{N}]{4,}/gu) || [])].reduce((s, w) => s + (freq[w] || 0), 0);
  const picks = []; const usedDom = new Set();
  [...arts].sort((a,b) => score(b) - score(a) + (/portug/i.test(b.lang||"") ? 2 : 0) - (/portug/i.test(a.lang||"") ? 2 : 0)).forEach(a => { if (picks.length < 4 && !usedDom.has(a.domain)){ picks.push(a); usedDom.add(a.domain); } });
  const fmt = t => new Date(t).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"});
  const facts = [
    `${arts.length} matérias relevantes em ${doms.size} veículos nos últimos ${span}. Primeira: ${fmt(first.t)} (${first.domain}); mais recente: ${fmt(last.t)} (${last.domain}).${peak ? ` Pico em ${peak[0]}, com ${peak[1]}.` : ""}`
  ];
  if (topPlaces.length) facts.push(`Lugares e países citados nas manchetes: ${topPlaces.join(", ")}.`);
  if (nums.size) facts.push(`Números que aparecem nas manchetes: ${[...nums.keys()].slice(0, 6).join(" · ")}. Confira cada um na matéria original.`);
  if (topWords.length) facts.push(`Termos que mais se repetem: ${topWords.join(", ")}.`);
  return {facts, heads:picks, auto:true};
};

/* ---------- sinopse com IA (opcional, com a chave do próprio usuário) ---------- */
M.aiKey = () => M.store.get("aiKey", "");
M.aiSynopsis = async function(inc, arts){
  const key = M.aiKey(); if (!key) throw new Error("sem chave");
  const heads = arts.slice(0, 80).map(a => `- [${new Date(a.t).toISOString().slice(0,16).replace("T"," ")} UTC] ${a.title} (${a.domain})`).join("\n");
  const prompt = `Você é um analista de fontes abertas. Com base SOMENTE nas manchetes abaixo, escreva uma ficha em português do Brasil sobre o incidente "${inc.name}".
Responda apenas com JSON válido, sem texto fora dele, neste formato:
{"tipo":"rótulo curto, ex.: Cripto / exchange","fatos":["4 a 6 frases curtas, cada uma um fato, com datas, lugares, números e quem foi afetado quando as manchetes disserem"],"incertezas":["1 a 3 pontos ainda não confirmados ou em que as manchetes divergem"],"paises":["siglas ISO de 2 letras dos países afetados"]}
Regras: não invente nada que não esteja nas manchetes; quando houver números diferentes, diga que variam por veículo; se as manchetes misturarem assuntos sem relação, ignore as fora do tema e diga isso nas incertezas.

Manchetes:
${heads}`;
  const r = await fetch("https://api.anthropic.com/v1/messages", {method:"POST", headers:{"x-api-key":key, "anthropic-version":"2023-06-01", "content-type":"application/json", "anthropic-dangerous-direct-browser-access":"true"},
    body:JSON.stringify({model:"claude-haiku-5-5", max_tokens:900, messages:[{role:"user", content:prompt}]})});
  if (r.status === 401) throw new Error("a chave da API foi recusada");
  if (!r.ok) throw new Error("a API respondeu " + r.status);
  const j = await r.json();
  const txt = (j.content || []).map(c => c.text || "").join("");
  const m = txt.match(/\{[\s\S]*\}/); if (!m) throw new Error("resposta inesperada");
  const o = JSON.parse(m[0]);
  return {facts:(o.fatos || []).slice(0, 7), doubts:(o.incertezas || []).slice(0, 3), kind:o.tipo, countries:(o.paises || []).filter(c => /^[A-Z]{2}$/.test(c)), at:Date.now(), ai:true};
};

/* ---------- carteiras ---------- */
M.wallets = {
  all(){ return M.store.get("wallets", []); },
  save(l){ M.store.set("wallets", l); }
};
M.detectChain = a => {
  a = a.trim();
  if (/^0x[0-9a-fA-F]{40}$/.test(a)) return "eth";
  if (/^(bc1[0-9a-z]{25,62}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/.test(a)) return "btc";
  if (/^T[1-9A-HJ-NP-Za-km-z]{33}$/.test(a)) return "trx";
  if (/^G[A-Z2-7]{55}$/.test(a)) return "xlm";
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(a)) return "sol";
  return null;
};
M.CHAINS = {
  btc:{n:"Bitcoin", sym:"BTC", cg:"bitcoin", explorer:a => `https://mempool.space/address/${a}`},
  eth:{n:"Ethereum", sym:"ETH", cg:"ethereum", explorer:a => `https://etherscan.io/address/${a}`},
  polygon:{n:"Polygon", sym:"POL", cg:"polygon-ecosystem-token", explorer:a => `https://polygonscan.com/address/${a}`},
  arbitrum:{n:"Arbitrum", sym:"ETH", cg:"ethereum", explorer:a => `https://arbiscan.io/address/${a}`},
  bsc:{n:"BNB Chain", sym:"BNB", cg:"binancecoin", explorer:a => `https://bscscan.com/address/${a}`},
  trx:{n:"Tron", sym:"TRX", cg:"tron", explorer:a => `https://tronscan.org/#/address/${a}`},
  sol:{n:"Solana", sym:"SOL", cg:"solana", explorer:a => `https://solscan.io/account/${a}`},
  xlm:{n:"Stellar", sym:"XLM", cg:"stellar", explorer:a => `https://stellar.expert/explorer/public/account/${a}`}
};
const BLOCKSCOUT = {eth:"https://eth.blockscout.com", polygon:"https://polygon.blockscout.com", arbitrum:"https://arbitrum.blockscout.com"};
const EVM_RPC = {bsc:"https://bsc-dataseed.bnbchain.org"};

async function rpc(url, method, params){
  const body = JSON.stringify({jsonrpc:"2.0", id:1, method, params});
  const tryOne = async u => { const r = await fetch(u, {method:"POST", headers:{"Content-Type":"application/json"}, body}); if (!r.ok) throw new Error("a rede respondeu " + r.status); const j = await r.json(); if (j.error) throw new Error(j.error.message || "erro"); return j.result; };
  try{ return await tryOne(url); }
  catch(e){ const px = M.proxyFor ? M.proxyFor(url) : null; if (px && location.protocol.startsWith("http")) return tryOne(px); throw e; }
}

/* Consulta uma carteira: saldo nativo, nº de transações e última atividade */
M.checkWallet = async function(w){
  const a = w.addr;
  if (w.chain === "btc"){
    const [info, txs] = await Promise.all([M.get(`https://blockstream.info/api/address/${a}`), M.get(`https://blockstream.info/api/address/${a}/txs`)]);
    const cs = info.chain_stats || {}, ms = info.mempool_stats || {};
    const bal = ((cs.funded_txo_sum||0) - (cs.spent_txo_sum||0) + (ms.funded_txo_sum||0) - (ms.spent_txo_sum||0)) / 1e8;
    const last = (txs || [])[0];
    return {bal, txs:(cs.tx_count||0) + (ms.tx_count||0), last: last ? (last.status?.block_time ? last.status.block_time*1000 : Date.now()) : null, pending: (ms.tx_count||0) > 0};
  }
  if (BLOCKSCOUT[w.chain]){
    const base = BLOCKSCOUT[w.chain];
    const [info, cnt, tx] = await Promise.all([M.get(`${base}/api/v2/addresses/${a}`), M.get(`${base}/api/v2/addresses/${a}/counters`).catch(() => ({})), M.get(`${base}/api/v2/addresses/${a}/transactions`).catch(() => ({items:[]}))]);
    return {bal: Number(info.coin_balance || 0) / 1e18, txs: +(cnt.transactions_count || 0) + +(cnt.token_transfers_count || 0), last: tx.items?.[0]?.timestamp ? Date.parse(tx.items[0].timestamp) : null, tokens: info.has_token_transfers};
  }
  if (EVM_RPC[w.chain]){
    const [bal, n] = await Promise.all([rpc(EVM_RPC[w.chain], "eth_getBalance", [a, "latest"]), rpc(EVM_RPC[w.chain], "eth_getTransactionCount", [a, "latest"])]);
    return {bal: parseInt(bal, 16) / 1e18, txs: parseInt(n, 16), last:null, note:"saídas apenas"};
  }
  if (w.chain === "trx"){
    const [acc, tx] = await Promise.all([M.get(`https://api.trongrid.io/v1/accounts/${a}`), M.get(`https://api.trongrid.io/v1/accounts/${a}/transactions?limit=1`).catch(() => ({data:[]}))]);
    const d = (acc.data || [])[0] || {};
    const trc20 = (d.trc20 || []).length;
    return {bal:(d.balance || 0) / 1e6, txs:null, last: tx.data?.[0]?.block_timestamp || null, tokens: trc20 > 0};
  }
  if (w.chain === "sol"){
    const url = "https://api.mainnet-beta.solana.com";
    const [bal, sigs] = await Promise.all([rpc(url, "getBalance", [a]), rpc(url, "getSignaturesForAddress", [a, {limit:10}])]);
    return {bal:(bal?.value || 0) / 1e9, txs:null, last: sigs?.[0]?.blockTime ? sigs[0].blockTime*1000 : null, sig: sigs?.[0]?.signature};
  }
  if (w.chain === "xlm"){
    const acc = await M.get(`https://horizon.stellar.org/accounts/${a}`);
    const native = (acc.balances || []).find(b => b.asset_type === "native");
    return {bal:+(native?.balance || 0), txs:null, last: acc.last_modified_time ? Date.parse(acc.last_modified_time) : null, tokens:(acc.balances || []).length > 1};
  }
  throw new Error("rede não suportada");
};

M.prices = async function(){
  const hit = M.cache.get("prices", 10*60e3); if (hit) return hit;
  const ids = [...new Set(Object.values(M.CHAINS).map(c => c.cg))].join(",");
  const d = await M.get(`https://api.coingecko.com/api/v3/simple/price?ids=${ids}&vs_currencies=usd`);
  M.cache.set("prices", d); return d;
};
})();
