/* Base de fontes. Folhas: {n:nome, u:url, d:descrição, r:1 se exige cadastro, l:página interna} */
window.TREE = {n:"🌻 Clície", c:[
 {n:"Ferramentas da Clície", c:[
  {n:"Investigar domínio", l:"ferramentas.html#dominio", d:"RDAP, DNS, certificados e arquivo"},
  {n:"Investigar IP", l:"ferramentas.html#ip", d:"Local, rede, portas abertas, botnets"},
  {n:"Analisar imagem", l:"ferramentas.html#imagem", d:"EXIF, GPS e hash SHA-256 local"},
  {n:"Quadros de vídeo", l:"ferramentas.html#video", d:"Extrai quadros para busca reversa e calcula o hash"},
  {n:"Câmeras ao vivo", l:"cameras.html", d:"Webcams com player liberado"},
  {n:"Comparar séries", l:"sintese.html#cruzar:comparar", d:"Notícias, Wikipédia e mercado: correlação e defasagem"},
  {n:"Dossiê de organização", l:"sintese.html#cruzar:dossie", d:"Imprensa, atenção, ciber, bolsa, CNPJ e Diário Oficial"},
  {n:"Gerador de buscas", l:"ferramentas.html#buscas", d:"Operadores do Google montados"},
  {n:"Caderno de casos", l:"casos.html", d:"Notas e provas numeradas"},
  {n:"Remover metadados", l:"ferramentas.html#metadados", d:"Limpa EXIF, GPS, autor e datas de fotos, PDF e documentos"},
  {n:"Kit de sobrevivência offline", l:"kit.html", d:"Primeiros socorros, bússola, coordenadas, sol e lua, SOS"},
  {n:"Rádio LoRa e ESP32", l:"kit.html#radio", d:"Meshtastic por USB/Bluetooth, monitor serial, calculadora LoRa"},
  {n:"Falhas (CVE)", l:"ferramentas.html#cve", d:"Gravidade, chance de exploração (EPSS) e exploração ativa (KEV)"},
  {n:"Hashes e senhas", l:"ferramentas.html#hash", d:"Calcular, identificar, gerar senha e checar vazamento"},
  {n:"Rede e portas", l:"ferramentas.html#rede", d:"Sub-redes IPv4 e portas comuns"},
  {n:"Wi-Fi (wardriving)", l:"ferramentas.html#wifi", d:"Mapa de redes a partir de CSV WiGLE (ESP32 Marauder)"}
 ]},
 {n:"Estudo de segurança (só com autorização)", c:[
  {n:"Cursos", c:[
   {n:"Hackers do Bem", u:"https://hackersdobem.org.br/", d:"Programa nacional gratuito (MCTI/RNP)"},
   {n:"PortSwigger Web Security Academy", u:"https://portswigger.net/web-security", d:"Falhas web com laboratórios, grátis", r:1},
   {n:"Cisco Networking Academy", u:"https://www.netacad.com/", d:"Redes e cibersegurança introdutória", r:1}]},
  {n:"Laboratórios legais", c:[
   {n:"TryHackMe", u:"https://tryhackme.com/", d:"Salas guiadas para iniciantes", r:1},
   {n:"Hack The Box", u:"https://www.hackthebox.com/", d:"Máquinas para invadir legalmente", r:1},
   {n:"OverTheWire", u:"https://overthewire.org/wargames/", d:"Linux e terminal em formato de jogo"},
   {n:"picoCTF", u:"https://picoctf.org/", d:"Desafios CTF para começar", r:1},
   {n:"VulnHub", u:"https://www.vulnhub.com/", d:"Máquinas vulneráveis para rodar em casa"}]},
  {n:"Referência", c:[
   {n:"OWASP Top 10", u:"https://owasp.org/www-project-top-ten/", d:"Falhas web mais comuns"},
   {n:"MITRE ATT&CK", u:"https://attack.mitre.org/", d:"Táticas e técnicas de ataque catalogadas"},
   {n:"HackTricks", u:"https://book.hacktricks.wiki/", d:"Manual prático de pentest"},
   {n:"GTFOBins", u:"https://gtfobins.github.io/", d:"Binários Unix úteis em escalada de privilégio"},
   {n:"CyberChef", u:"https://gchq.github.io/CyberChef/", d:"Codificar, decodificar e analisar dados"},
   {n:"CERT.br", u:"https://www.cert.br/", d:"Incidentes e cartilhas no Brasil"}]},
  {n:"ESP32 e rádio", c:[
   {n:"Meshtastic (documentação)", u:"https://meshtastic.org/docs/"},
   {n:"Gravador web do Meshtastic", u:"https://flasher.meshtastic.org/"},
   {n:"esptool-js", u:"https://espressif.github.io/esptool-js/", d:"Grava .bin no ESP32 pelo navegador"},
   {n:"ESP32 Marauder", u:"https://github.com/justcallmekoko/ESP32Marauder", d:"Firmware de auditoria Wi-Fi/Bluetooth; use só em redes suas"},
   {n:"WiGLE", u:"https://wigle.net/", d:"Base mundial de redes mapeadas", r:1}]}
 ]},
 {n:"Ameaças cibernéticas", c:[
  {n:"Mapas de ataque ao vivo", c:[
   {n:"Check Point ThreatMap", u:"https://threatmap.checkpoint.com/"},
   {n:"Kaspersky Cybermap", u:"https://cybermap.kaspersky.com/"},
   {n:"Radware Live Threat Map", u:"https://livethreatmap.radware.com/"},
   {n:"Fortinet Threat Map", u:"https://threatmap.fortiguard.com/"}]},
  {n:"Ransomware", c:[
   {n:"ransomware.live", u:"https://www.ransomware.live/", d:"Vítimas publicadas por grupos"},
   {n:"ID Ransomware", u:"https://id-ransomware.malwarehunterteam.com/", d:"Identifica a família pela nota"},
   {n:"No More Ransom", u:"https://www.nomoreransom.org/pt/index.html", d:"Descriptografadores gratuitos"}]},
  {n:"Reputação de IP e domínio", c:[
   {n:"AbuseIPDB", u:"https://www.abuseipdb.com/"},
   {n:"GreyNoise", u:"https://viz.greynoise.io/", d:"Separa ruído de ataque direcionado"},
   {n:"AlienVault OTX", u:"https://otx.alienvault.com/", r:1},
   {n:"Talos Intelligence", u:"https://talosintelligence.com/reputation_center"},
   {n:"Spamhaus", u:"https://check.spamhaus.org/"}]},
  {n:"Malware e arquivos", c:[
   {n:"VirusTotal", u:"https://www.virustotal.com/"},
   {n:"MalwareBazaar", u:"https://bazaar.abuse.ch/browse/"},
   {n:"URLhaus", u:"https://urlhaus.abuse.ch/browse/", d:"URLs que distribuem malware"},
   {n:"ThreatFox", u:"https://threatfox.abuse.ch/browse/", d:"Indicadores de comprometimento"},
   {n:"Feodo Tracker", u:"https://feodotracker.abuse.ch/browse/", d:"Servidores de botnet"},
   {n:"Hybrid Analysis", u:"https://www.hybrid-analysis.com/", d:"Sandbox pública"},
   {n:"ANY.RUN", u:"https://app.any.run/", r:1}]},
  {n:"Vulnerabilidades", c:[
   {n:"CISA KEV", u:"https://www.cisa.gov/known-exploited-vulnerabilities-catalog", d:"Falhas exploradas na prática"},
   {n:"NVD", u:"https://nvd.nist.gov/vuln/search"},
   {n:"Exploit-DB", u:"https://www.exploit-db.com/"},
   {n:"CERT.br", u:"https://www.cert.br/", d:"Centro de resposta brasileiro"},
   {n:"CTIR Gov", u:"https://www.gov.br/ctir/pt-br", d:"Alertas para o governo federal"}]},
  {n:"Vazamentos (verifique seu próprio email)", c:[
   {n:"Have I Been Pwned", u:"https://haveibeenpwned.com/"},
   {n:"Firefox Monitor", u:"https://monitor.mozilla.org/"}]},
  {n:"Notícias de segurança", c:[
   {n:"BleepingComputer", u:"https://www.bleepingcomputer.com/"},
   {n:"The Record", u:"https://therecord.media/"},
   {n:"CISO Advisor (BR)", u:"https://www.cisoadvisor.com.br/"}]}
 ]},
 {n:"Domínios e infraestrutura", c:[
  {n:"WHOIS e registro", c:[
   {n:"Registro.br", u:"https://registro.br/tecnologia/ferramentas/whois/", d:"Domínios .br"},
   {n:"ICANN Lookup", u:"https://lookup.icann.org/"},
   {n:"who.is", u:"https://who.is/"}]},
  {n:"DNS e subdomínios", c:[
   {n:"crt.sh", u:"https://crt.sh/", d:"Certificados emitidos"},
   {n:"DNSDumpster", u:"https://dnsdumpster.com/"},
   {n:"SecurityTrails", u:"https://securitytrails.com/", r:1},
   {n:"ViewDNS", u:"https://viewdns.info/"}]},
  {n:"Varredura e serviços expostos", c:[
   {n:"Shodan", u:"https://www.shodan.io/", r:1},
   {n:"Censys", u:"https://search.censys.io/", r:1},
   {n:"urlscan.io", u:"https://urlscan.io/"},
   {n:"BuiltWith", u:"https://builtwith.com/"},
   {n:"Wappalyzer", u:"https://www.wappalyzer.com/"}]},
  {n:"Rede e roteamento", c:[
   {n:"BGP.tools", u:"https://bgp.tools/"},
   {n:"Hurricane Electric BGP", u:"https://bgp.he.net/"},
   {n:"RIPEstat", u:"https://stat.ripe.net/"},
   {n:"Cloudflare Radar", u:"https://radar.cloudflare.com/", d:"Quedas e tráfego por país"},
   {n:"IODA", u:"https://ioda.inetintel.cc.gatech.edu/", d:"Apagões de internet"}]}
 ]},
 {n:"Imagens e vídeo", c:[
  {n:"Busca reversa", c:[
   {n:"Google Lens", u:"https://lens.google.com/"},
   {n:"TinEye", u:"https://tineye.com/"},
   {n:"Yandex Imagens", u:"https://yandex.com/images/"},
   {n:"Bing Visual", u:"https://www.bing.com/visualsearch"}]},
  {n:"Forense de imagem", c:[
   {n:"FotoForensics", u:"https://fotoforensics.com/"},
   {n:"Forensically", u:"https://29a.ch/photo-forensics/"},
   {n:"Jimpl (EXIF)", u:"https://jimpl.com/"}]},
  {n:"Vídeo", c:[
   {n:"InVID-WeVerify", u:"https://weverify.eu/verification-plugin/", d:"Plugin de verificação"},
   {n:"YouTube DataViewer", u:"https://citizenevidence.amnestyusa.org/", d:"Data exata de upload"},
   {n:"Watch Frame by Frame", u:"http://www.watchframebyframe.com/"}]},
  {n:"Detecção de IA", c:[
   {n:"Hive Moderation", u:"https://hivemoderation.com/ai-generated-content-detection"},
   {n:"Content Credentials", u:"https://contentcredentials.org/verify", d:"Lê selo C2PA"}]}
 ]},
 {n:"Geolocalização e tempo", c:[
  {n:"Mapas e satélite", c:[
   {n:"Google Earth Web", u:"https://earth.google.com/web/"},
   {n:"Sentinel EO Browser", u:"https://apps.sentinel-hub.com/eo-browser/"},
   {n:"NASA Worldview", u:"https://worldview.earthdata.nasa.gov/"},
   {n:"Mapillary", u:"https://www.mapillary.com/app"},
   {n:"Overpass Turbo", u:"https://overpass-turbo.eu/"},
   {n:"Wikimapia", u:"https://wikimapia.org/"}]},
  {n:"Sol, sombra e clima", c:[
   {n:"SunCalc", u:"https://www.suncalc.org/"},
   {n:"Weather Underground (histórico)", u:"https://www.wunderground.com/history"},
   {n:"INMET", u:"https://portal.inmet.gov.br/", d:"Estações meteorológicas BR"}]},
  {n:"Queimadas", c:[
   {n:"INPE BDQueimadas", u:"https://terrabrasilis.dpi.inpe.br/queimadas/bdqueimadas/"},
   {n:"NASA FIRMS", u:"https://firms.modaps.eosdis.nasa.gov/map/"}]}
 ]},
 {n:"Oriente Médio", c:[
  {n:"Mapas e incidentes", c:[
   {n:"Liveuamap Oriente Médio", u:"https://mideast.liveuamap.com/"},
   {n:"ACLED Oriente Médio", u:"https://acleddata.com/middle-east/", d:"Dados de conflitos por região"},
   {n:"Airwars", u:"https://airwars.org/", d:"Danos a civis em ataques aéreos"}]},
  {n:"Análise diária", c:[
   {n:"ISW / Critical Threats", u:"https://www.criticalthreats.org/analysis", d:"Atualizações sobre Irã e aliados"},
   {n:"Crisis Group", u:"https://www.crisisgroup.org/middle-east-north-africa"},
   {n:"Al Jazeera ao vivo", u:"https://www.aljazeera.com/news/liveblog/"}]},
  {n:"Humanitário", c:[
   {n:"OCHA Territórios Palestinos", u:"https://www.ochaopt.org/"},
   {n:"ReliefWeb Oriente Médio", u:"https://reliefweb.int/updates?search=middle%20east"},
   {n:"UNRWA", u:"https://www.unrwa.org/"}]},
  {n:"Mar, ar e satélite", c:[
   {n:"UKMTO (incidentes com navios)", u:"https://www.ukmto.org/recent-incidents"},
   {n:"MarineTraffic · Mar Vermelho", u:"https://www.marinetraffic.com/en/ais/home/centerx:40/centery:18/zoom:5"},
   {n:"ADS-B Exchange · região", u:"https://globe.adsbexchange.com/?lat=30&lon=42&zoom=5", d:"Inclui aeronaves militares"},
   {n:"Sentinel EO Browser · Gaza", u:"https://apps.sentinel-hub.com/eo-browser/?lat=31.4&lng=34.4&zoom=11"},
   {n:"NASA FIRMS · região", u:"https://firms.modaps.eosdis.nasa.gov/map/#d:24hrs;@42,30,5z", d:"Focos de calor, úteis após ataques"}]},
  {n:"Internet e comunicações", c:[
   {n:"Cloudflare Radar", u:"https://radar.cloudflare.com/outage-center", d:"Apagões por país"},
   {n:"NetBlocks", u:"https://netblocks.org/"}]}
 ]},
 {n:"Transportes", c:[
  {n:"Aviões", c:[
   {n:"ADS-B Exchange", u:"https://globe.adsbexchange.com/", d:"Sem filtro de aeronaves"},
   {n:"Flightradar24", u:"https://www.flightradar24.com/"},
   {n:"OpenSky", u:"https://opensky-network.org/"},
   {n:"RAB (ANAC)", u:"https://sistemas.anac.gov.br/aeronaves/cons_rab.asp", d:"Dono de aeronave BR por prefixo"}]},
  {n:"Navios", c:[
   {n:"MarineTraffic", u:"https://www.marinetraffic.com/"},
   {n:"VesselFinder", u:"https://www.vesselfinder.com/"},
   {n:"Global Fishing Watch", u:"https://globalfishingwatch.org/map/"}]},
  {n:"Satélites", c:[
   {n:"Heavens-Above", u:"https://www.heavens-above.com/"},
   {n:"CelesTrak", u:"https://celestrak.org/"}]},
  {n:"Globo 3D com dados ao vivo", c:[
   {n:"God's Eye View (rodar no seu computador)", u:"https://github.com/bilawalsidhu/gods-eye-view", d:"Globo 3D com aviões, navios, satélites, terremotos, incêndios e câmeras. Precisa de servidor Node.js próprio: npm ci e npm run dev, ou docker compose up. Não roda dentro do Clície."}]}
 ]},
 {n:"Empresas e dinheiro público (BR)", c:[
  {n:"Empresas", c:[
   {n:"Consulta CNPJ (Receita)", u:"https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp"},
   {n:"Junta Comercial de Goiás", u:"https://www.juceg.go.gov.br/"},
   {n:"OpenCorporates", u:"https://opencorporates.com/", d:"Empresas no mundo"},
   {n:"CVM", u:"https://www.gov.br/cvm/pt-br", d:"Companhias abertas"}]},
  {n:"Gastos e contratos", c:[
   {n:"Portal da Transparência", u:"https://portaldatransparencia.gov.br/"},
   {n:"Compras.gov.br", u:"https://www.gov.br/compras/pt-br"},
   {n:"PNCP", u:"https://pncp.gov.br/app/", d:"Licitações de todo o país"},
   {n:"Transparência Goiás", u:"https://www.transparencia.go.gov.br/"},
   {n:"TCM-GO", u:"https://www.tcmgo.tc.br/"},
   {n:"TCE-GO", u:"https://portal.tce.go.gov.br/"}]},
  {n:"Diários oficiais", c:[
   {n:"Querido Diário", u:"https://queridodiario.ok.org.br/", d:"Diários municipais"},
   {n:"DOU", u:"https://www.in.gov.br/consulta"},
   {n:"Diário Oficial GO", u:"https://diariooficial.abc.go.gov.br/"}]},
  {n:"Política e Justiça", c:[
   {n:"TSE DivulgaCand", u:"https://divulgacandcontas.tse.jus.br/"},
   {n:"Câmara dos Deputados", u:"https://www.camara.leg.br/"},
   {n:"Senado", u:"https://www25.senado.leg.br/"},
   {n:"JusBrasil", u:"https://www.jusbrasil.com.br/"},
   {n:"CNJ DataJud", u:"https://www.cnj.jus.br/sistemas/datajud/"}]},
  {n:"Dados abertos", c:[
   {n:"dados.gov.br", u:"https://dados.gov.br/"},
   {n:"IBGE Cidades", u:"https://cidades.ibge.gov.br/"},
   {n:"Base dos Dados", u:"https://basedosdados.org/"}]}
 ]},
 {n:"Notícias e conflito", c:[
  {n:"Monitoramento global", c:[
   {n:"GDELT", u:"https://www.gdeltproject.org/"},
   {n:"Liveuamap", u:"https://liveuamap.com/"},
   {n:"ACLED", u:"https://acleddata.com/", d:"Dados de conflitos", r:1},
   {n:"ReliefWeb", u:"https://reliefweb.int/", d:"Crises humanitárias"},
   {n:"GDACS", u:"https://www.gdacs.org/", d:"Alertas de desastres"}]},
  {n:"Checagem", c:[
   {n:"Google Fact Check Explorer", u:"https://toolbox.google.com/factcheck/explorer"},
   {n:"Lupa", u:"https://lupa.uol.com.br/"},
   {n:"Aos Fatos", u:"https://www.aosfatos.org/"},
   {n:"Comprova", u:"https://projetocomprova.com.br/"}]},
  {n:"Redes sociais (conteúdo público)", c:[
   {n:"Busca avançada do X", u:"https://x.com/search-advanced"},
   {n:"Meta Ad Library", u:"https://www.facebook.com/ads/library/", d:"Anúncios políticos"},
   {n:"Google Ads Transparency", u:"https://adstransparency.google.com/"},
   {n:"Telegram (tgstat)", u:"https://tgstat.com/"}]}
 ]},
 {n:"Arquivo e preservação", c:[
  {n:"Wayback Machine", u:"https://web.archive.org/"},
  {n:"archive.today", u:"https://archive.ph/"},
  {n:"Arquivo.pt", u:"https://arquivo.pt/", d:"Arquivo da web em português"},
  {n:"Hunchly", u:"https://www.hunch.ly/", r:1, d:"Registra a navegação da apuração"}
 ]},
 {n:"Método e segurança", c:[
  {n:"Verification Handbook", u:"https://datajournalism.com/read/handbook/verification-3"},
  {n:"Bellingcat Toolkit", u:"https://bellingcat.gitbook.io/toolkit"},
  {n:"Berkeley Protocol", u:"https://www.ohchr.org/en/publications/policy-and-methodological-publications/berkeley-protocol-digital-open-source", d:"Padrão para provas digitais"},
  {n:"Security Self-Defense (EFF)", u:"https://ssd.eff.org/pt-br", d:"Proteja-se enquanto apura"}
 ]}
]};
