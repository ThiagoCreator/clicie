/* Clície · script da página amostra-quadro.html (separado do HTML para a política de segurança não precisar de unsafe-inline) */
/* Cria um caso de exemplo (substitui nada: só adiciona) e abre a aba Casos */
const now=Date.now(),H=3600e3;
const p=(t,x,i,img)=>({title:t,text:x,site:["g1.globo.com","folha.uol.com.br","cnnbrasil.com.br","reuters.com"][i%4],url:"https://exemplo.com/"+i,images:[img],date:new Date(now-i*H*5).toISOString(),at:now,len:x.length});
const tx=" O delegado Carlos Mendes disse em Brasília que a Polícia Federal prendeu 12 pessoas ligadas ao tráfico de drogas entre Israel e o Brasil. O Ministério da Justiça acompanha o caso em Tel Aviv.";
const off=" O presidente Luiz Inácio Lula da Silva falou sobre economia em Recife e no Brasil. Capela Sistina Estudos abriu. Na Câmara houve debate.";
const c={id:"demo1",code:"C-DEMO",title:"Rota de tráfico Brasil–Israel (exemplo)",notes:"",status:"apuracao",created:now,
evidence:[0,1,2,3,4].map(i=>({kind:"link",label:"Matéria "+(i+1),url:"https://exemplo.com/"+i,pull:p("Operação mira rota de tráfico entre Brasil e Israel — parte "+(i+1),"Tráfico Israel Brasil."+tx.repeat(5)+(i==0?off:""),i,"https://picsum.photos/seed/c"+i+"/400/260")})),
evidence_extra:0,claims:[{text:"Carlos Mendes comandou a operação",at:7,verdict:"parcial",ev:[0,1]}]};
const k="mo:cases",l=JSON.parse(localStorage.getItem(k)||"[]").filter(x=>x.id!=="demo1");l.unshift(c);localStorage.setItem(k,JSON.stringify(l));
location.href="casos.html";
