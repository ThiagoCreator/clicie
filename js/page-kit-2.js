/* Clície · script da página kit.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
(function(){
"use strict";
const $=s=>document.querySelector(s), rad=Math.PI/180, deg=180/Math.PI, mod=(a,n)=>((a%n)+n)%n, esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const LS={get(k,d){try{const v=localStorage.getItem("kit:"+k);return v==null?d:JSON.parse(v)}catch(e){return d}},set(k,v){try{localStorage.setItem("kit:"+k,JSON.stringify(v))}catch(e){}}};

/* estado offline */
function net(){const o=navigator.onLine;$("#st-net").className="stat "+(o?"ok":"bad");$("#st-net span").textContent=o?"com internet":"sem internet";}
addEventListener("online",net);addEventListener("offline",net);net();
(async()=>{let ok=false;try{if("serviceWorker" in navigator){const r=await navigator.serviceWorker.getRegistration();ok=!!(r&&r.active);}}catch(e){}$("#st-sw").className="stat "+(ok?"ok":"bad");$("#st-sw span").textContent=ok?"guardado para uso offline":"ainda não guardado: abra uma vez com internet";})();

/* emergência */
const EM={"Brasil":["SAMU 192","Bombeiros 193","Polícia 190","Defesa Civil 199","Violência contra a mulher 180","Direitos humanos 100","Apoio emocional (CVV) 188","Intoxicação 0800 722 6001"],"Portugal":["Emergência 112","Linha Saúde 24: 808 24 24 24"],"União Europeia":["Emergência 112"],"Estados Unidos / Canadá":["Emergência 911"],"México":["Emergência 911"],"Argentina":["Emergência 911","Ambulância 107","Bombeiros 100"],"Chile":["Ambulância 131","Bombeiros 132","Carabineros 133"],"Colômbia":["Emergência 123"],"Reino Unido":["Emergência 999 ou 112"],"Israel":["Polícia 100","Ambulância (MDA) 101","Bombeiros 102"],"Ucrânia":["Emergência 112 ou 101/102/103"],"Japão":["Polícia 110","Bombeiros e ambulância 119"],"Austrália":["Emergência 000"],"Qualquer lugar (celular)":["112 costuma funcionar em redes GSM de vários países, mesmo sem chip ou sem crédito"]};
$("#em-c").innerHTML=Object.keys(EM).map(k=>`<option>${esc(k)}</option>`).join("");
const emr=()=>{$("#em-o").innerHTML="<ul style='margin:8px 0 0 18px;padding:0'>"+EM[$("#em-c").value].map(x=>"<li>"+esc(x)+"</li>").join("")+"</ul><p class='note'>Confira o número do país onde você está; podem mudar.</p>";};
$("#em-c").onchange=emr;emr();

/* parse coordenadas */
function parseOne(s){s=String(s).trim().replace(/[–−]/g,"-");let m=s.match(/(-?\d+(?:[.,]\d+)?)\s*[,;\s]\s*(-?\d+(?:[.,]\d+)?)$/);
  const dms=s.match(/(\d+(?:[.,]\d+)?)\s*[°º]\s*(?:(\d+(?:[.,]\d+)?)\s*['′]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|'')\s*)?([NSLEOW])/gi);
  if(dms&&dms.length>=2){const v=dms.slice(0,2).map(t=>{const p=t.match(/(\d+(?:[.,]\d+)?)\s*[°º]\s*(?:(\d+(?:[.,]\d+)?)\s*['′]\s*)?(?:(\d+(?:[.,]\d+)?)\s*(?:"|″|'')\s*)?([NSLEOW])/i);let x=+p[1].replace(",",".")+(+(p[2]||0))/60+(+(p[3]||0))/3600;if(/[SOW]/i.test(p[4]))x=-x;return[x,/[NS]/i.test(p[4])]});
    const lat=v.find(a=>a[1]),lon=v.find(a=>!a[1]);if(lat&&lon)return[lat[0],lon[0]];}
  if(m){const a=+m[1].replace(",","."),b=+m[2].replace(",",".");if(Math.abs(a)<=90&&Math.abs(b)<=180)return[a,b];}
  return null;}
const dmsS=(v,p,n)=>{const h=v>=0?p:n;v=Math.abs(v);const d=Math.floor(v),mm=Math.floor((v-d)*60),ss=((v-d)*60-mm)*60;return `${d}°${String(mm).padStart(2,"0")}'${ss.toFixed(1).padStart(4,"0")}"${h}`;};
function utm(lat,lon){const a=6378137,f=1/298.257223563,k0=.9996,e2=f*(2-f),ep2=e2/(1-e2);let zone=Math.floor((lon+180)/6)+1;const l0=((zone-1)*6-180+3)*rad,p=lat*rad,l=lon*rad;const N=a/Math.sqrt(1-e2*Math.sin(p)**2),T=Math.tan(p)**2,C=ep2*Math.cos(p)**2,A=Math.cos(p)*(l-l0);
  const M=a*((1-e2/4-3*e2**2/64-5*e2**3/256)*p-(3*e2/8+3*e2**2/32+45*e2**3/1024)*Math.sin(2*p)+(15*e2**2/256+45*e2**3/1024)*Math.sin(4*p)-(35*e2**3/3072)*Math.sin(6*p));
  const x=k0*N*(A+(1-T+C)*A**3/6+(5-18*T+T*T+72*C-58*ep2)*A**5/120)+500000;let y=k0*(M+N*Math.tan(p)*(A*A/2+(5-T+9*C+4*C*C)*A**4/24+(61-58*T+T*T+600*C-330*ep2)*A**6/720));if(lat<0)y+=1e7;
  const band="CDEFGHJKLMNPQRSTUVWXX"[Math.max(0,Math.min(20,Math.floor((lat+80)/8)))];return `${zone}${band} ${Math.round(x)} E ${Math.round(y)} N`;}
function coOut(ll){return ll?`Decimal: ${ll[0].toFixed(6)}, ${ll[1].toFixed(6)}<br>Graus: ${dmsS(ll[0],"N","S")} ${dmsS(ll[1],"L","O")}<br>UTM: ${utm(ll[0],ll[1])}<br>Mapa: <a href="https://www.openstreetmap.org/?mlat=${ll[0]}&mlon=${ll[1]}#map=15/${ll[0]}/${ll[1]}" target="_blank" rel="noopener">abrir (precisa de internet)</a>`:"<span class='note'>Não entendi. Exemplos: -16.686, -49.264 ou 16°41'10\"S 49°15'50\"W</span>";}
$("#co-in").oninput=()=>{const v=$("#co-in").value;$("#co-out").innerHTML=v.trim()?coOut(parseOne(v)):"";};
function gps(cb,msgEl){if(!navigator.geolocation){msgEl.textContent="Este aparelho não oferece GPS ao navegador.";return;}msgEl.textContent="Buscando GPS…";navigator.geolocation.getCurrentPosition(p=>{msgEl.textContent="";cb([p.coords.latitude,p.coords.longitude]);},e=>{msgEl.textContent="Sem GPS: "+e.message;},{enableHighAccuracy:true,timeout:20000,maximumAge:60000});}
$("#co-gps").onclick=()=>gps(ll=>{$("#co-in").value=ll[0].toFixed(6)+", "+ll[1].toFixed(6);$("#co-in").oninput();},$("#co-out"));

/* distância e rumo */
const CARD=["N","NNE","NE","ENE","L","ESE","SE","SSE","S","SSO","SO","OSO","O","ONO","NO","NNO"];
function di(){const A=parseOne($("#di-a").value),B=parseOne($("#di-b").value);if(!A||!B){$("#di-o").innerHTML=$("#di-a").value||$("#di-b").value?"<span class='note'>Preencha os dois pontos.</span>":"";return;}
  const [a,b]=A.map(x=>x*rad),[c,d]=B.map(x=>x*rad),dl=d-b,h=Math.sin((c-a)/2)**2+Math.cos(a)*Math.cos(c)*Math.sin(dl/2)**2,km=12742*Math.asin(Math.sqrt(h));
  const br=mod(Math.atan2(Math.sin(dl)*Math.cos(c),Math.cos(a)*Math.sin(c)-Math.sin(a)*Math.cos(c)*Math.cos(dl))*deg,360);
  $("#di-o").innerHTML=`Distância em linha reta: <b>${km<10?km.toFixed(2):km.toFixed(1)} km</b><br>Rumo de A para B: <b>${br.toFixed(0)}° (${CARD[Math.round(br/22.5)%16]})</b><br>A pé (5 km/h): cerca de ${Math.round(km/5*60)} min`;}
$("#di-a").oninput=di;$("#di-b").oninput=di;

/* sol e lua */
function sun(date,lat,lon,zen){const y=date.getFullYear(),mo=date.getMonth(),d=date.getDate();const jd=Date.UTC(y,mo,d,12)/86400000+2440587.5,T=(jd-2451545)/36525;
  const L0=mod(280.46646+T*(36000.76983+T*.0003032),360),M=357.52911+T*(35999.05029-.0001537*T),e=.016708634-T*(.000042037+.0000001267*T);
  const C=Math.sin(M*rad)*(1.914602-T*(.004817+.000014*T))+Math.sin(2*M*rad)*(.019993-.000101*T)+Math.sin(3*M*rad)*.000289,om=125.04-1934.136*T,lam=L0+C-.00569-.00478*Math.sin(om*rad);
  const e0=23+(26+(21.448-T*(46.815+T*(.00059-T*.001813)))/60)/60,eps=e0+.00256*Math.cos(om*rad),dec=Math.asin(Math.sin(eps*rad)*Math.sin(lam*rad)),yy=Math.tan(eps*rad/2)**2;
  const eq=4*deg*(yy*Math.sin(2*L0*rad)-2*e*Math.sin(M*rad)+4*e*yy*Math.sin(M*rad)*Math.cos(2*L0*rad)-.5*yy*yy*Math.sin(4*L0*rad)-1.25*e*e*Math.sin(2*M*rad));
  const cosH=(Math.cos(zen*rad)/(Math.cos(lat*rad)*Math.cos(dec))-Math.tan(lat*rad)*Math.tan(dec));const noon=720-4*lon-eq;if(cosH>1||cosH<-1)return{noon:new Date(Date.UTC(y,mo,d)+noon*60000),polar:cosH>1?"sol não nasce":"sol não se põe"};
  const H=Math.acos(cosH)*deg;return{rise:new Date(Date.UTC(y,mo,d)+(noon-4*H)*60000),set:new Date(Date.UTC(y,mo,d)+(noon+4*H)*60000),noon:new Date(Date.UTC(y,mo,d)+noon*60000)};}
const hm=t=>t?t.toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"}):"—";
function moon(date){const jd=date.getTime()/86400000+2440587.5,f=mod((jd-2451550.1)/29.530588853,1),il=(1-Math.cos(2*Math.PI*f))/2;
  const nm=f<.03||f>.97?"Lua nova":f<.22?"Crescente (início)":f<.28?"Quarto crescente":f<.47?"Crescente gibosa":f<.53?"Lua cheia":f<.72?"Minguante gibosa":f<.78?"Quarto minguante":"Minguante (final)";return{nm,il:Math.round(il*100),age:(f*29.53).toFixed(0)};}
function suR(){const ll=parseOne($("#su-ll").value)||[-16.686,-49.264];LS.set("sull",$("#su-ll").value);const n=new Date(),s=sun(n,ll[0],ll[1],90.833),c=sun(n,ll[0],ll[1],96),m=moon(n);
  $("#su-o").innerHTML=s.polar?`Sol: ${s.polar} hoje<br>`:`Luz útil começa: ${hm(c.rise)}<br>Nascer do sol: <b>${hm(s.rise)}</b><br>Meio-dia solar: ${hm(s.noon)}<br>Pôr do sol: <b>${hm(s.set)}</b><br>Luz útil termina: ${hm(c.set)}<br>Horas de sol: ${((s.set-s.rise)/36e5).toFixed(1)} h<br>`;
  $("#su-o").innerHTML+=`Lua: ${m.nm}, ${m.il}% iluminada`;}
$("#su-ll").value=LS.get("sull","");$("#su-ll").oninput=suR;$("#su-gps").onclick=()=>gps(ll=>{$("#su-ll").value=ll[0].toFixed(4)+", "+ll[1].toFixed(4);suR();},$("#su-o"));suR();

/* bússola */
let cpOn=false;
function cpH(h){if(h==null||isNaN(h))return;h=mod(h,360);$("#cp-ar").style.transform=`rotate(${-h}deg)`;$("#cp-t").textContent=Math.round(h)+"° "+CARD[Math.round(h/22.5)%16];}
$("#cp-go").onclick=async()=>{if(cpOn)return;try{if(typeof DeviceOrientationEvent!=="undefined"&&DeviceOrientationEvent.requestPermission){const r=await DeviceOrientationEvent.requestPermission();if(r!=="granted"){$("#cp-m").textContent="Permissão negada.";return;}}}catch(e){}
  let got=false;const on=e=>{let h=null;if(e.webkitCompassHeading!=null)h=e.webkitCompassHeading;else if(e.absolute&&e.alpha!=null)h=360-e.alpha;else if(e.alpha!=null&&e.type==="deviceorientationabsolute")h=360-e.alpha;if(h!=null){got=true;cpH(h);}};
  addEventListener("deviceorientationabsolute",on,true);addEventListener("deviceorientation",on,true);cpOn=true;$("#cp-go").textContent="Bússola ativa";setTimeout(()=>{if(!got)$("#cp-m").textContent="Este aparelho não enviou dados de bússola ao navegador. Use uma bússola física ou o sol.";},2500);};

/* morse */
const MC={A:".-",B:"-...",C:"-.-.",D:"-..",E:".",F:"..-.",G:"--.",H:"....",I:"..",J:".---",K:"-.-",L:".-..",M:"--",N:"-.",O:"---",P:".--.",Q:"--.-",R:".-.",S:"...",T:"-",U:"..-",V:"...-",W:".--",X:"-..-",Y:"-.--",Z:"--..",0:"-----",1:".----",2:"..---",3:"...--",4:"....-",5:".....",6:"-....",7:"--...",8:"---..",9:"----.",".":".-.-.-",",":"--..--","?":"..--..","/":"-..-."};
const enc=t=>t.toUpperCase().normalize("NFD").replace(/[̀-ͯ]/g,"").split(/\s+/).filter(Boolean).map(w=>[...w].map(c=>MC[c]||"").filter(Boolean).join(" ")).join("  /  ");
$("#mt-in").oninput=()=>{$("#mt-o").textContent=enc($("#mt-in").value);};
const PH="A Alfa|B Bravo|C Charlie|D Delta|E Echo|F Foxtrot|G Golf|H Hotel|I India|J Juliett|K Kilo|L Lima|M Mike|N November|O Oscar|P Papa|Q Quebec|R Romeo|S Sierra|T Tango|U Uniform|V Victor|W Whiskey|X X-ray|Y Yankee|Z Zulu".split("|");$("#ph").innerHTML=PH.map(x=>`<div><b>${x[0]}</b> ${x.slice(2)}</div>`).join("");
let mAbort=false,ac=null;
function beep(ms){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.frequency.value=700;g.gain.value=.15;o.connect(g);g.connect(ac.destination);o.start();setTimeout(()=>o.stop(),ms);}catch(e){}}
const sl=ms=>new Promise(r=>setTimeout(r,ms));
async function emit(text){const code=enc(text||"SOS"),U=220,fl=$("#flash");mAbort=false;fl.style.display="flex";fl.onclick=()=>{mAbort=true;};
  while(!mAbort){for(const ch of code){if(mAbort)break;if(ch==="."||ch==="-"){const ms=ch==="."?U:U*3;fl.style.background="#fff";beep(ms);if(navigator.vibrate)navigator.vibrate(ms);await sl(ms);fl.style.background="#000";await sl(U);}else if(ch===" "){await sl(U*2);}else if(ch==="/"){await sl(U*3);}}
    if(!mAbort)await sl(U*7);}
  fl.style.display="none";}
$("#mo-go").onclick=()=>emit($("#mo-t").value);
let trk=null;$("#mo-torch").onclick=async()=>{try{if(trk){trk.stop();trk=null;$("#mo-torch").textContent="Lanterna da câmera";return;}const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});trk=s.getVideoTracks()[0];const cap=trk.getCapabilities?trk.getCapabilities():{};if(!cap.torch){trk.stop();trk=null;$("#mo-m").textContent="Este aparelho não deixa o navegador acender a lanterna. Use a tela branca (Emitir).";return;}await trk.applyConstraints({advanced:[{torch:true}]});$("#mo-torch").textContent="Apagar lanterna";}catch(e){$("#mo-m").textContent="Não consegui acender a lanterna: "+e.message;}};

/* mochila e ficha */
const ITEMS=["Água (2 L por pessoa por dia, para 3 dias)","Comida que não estraga e abridor","Lanterna e pilhas extras (ou lanterna de manivela)","Rádio de pilha ou manivela","Kit de primeiros socorros e remédios de uso contínuo","Carregador portátil e cabos","Documentos em saco plástico e cópias digitais","Dinheiro em espécie (notas pequenas)","Apito, espelho e fita refletiva","Isqueiro e fósforos em saco impermeável","Cobertor térmico e capa de chuva","Faca multiuso","Máscara, luvas e álcool em gel","Mapa de papel da região e bússola","Cloro ou filtro de água","Lista de telefones em papel"];
const ck=LS.get("ck",{});$("#ck").innerHTML=ITEMS.map((t,i)=>`<label><input type="checkbox" data-i="${i}" ${ck[i]?"checked":""}><span>${esc(t)}</span></label>`).join("");
$("#ck").onchange=e=>{const i=e.target.dataset.i;if(i==null)return;ck[i]=e.target.checked;LS.set("ck",ck);};
$("#fi").value=LS.get("fi","");let ft;$("#fi").oninput=()=>{clearTimeout(ft);ft=setTimeout(()=>{LS.set("fi",$("#fi").value);$("#fi-m").textContent="Salvo";},400);};
$("#fi-dl").onclick=()=>{const b=new Blob([$("#fi").value],{type:"text/plain"}),a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="ficha-emergencia.txt";a.click();};
})();
