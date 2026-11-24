/* O bot do Telegram agora roda no servidor (netlify/functions), sempre ligado.
   Este arquivo só mantém a interface antiga sem efeito e mostra o painel de orientação. */
(() => {
const tg = M.tg = {};
const none = () => {};
Object.assign(tg, {h:M.esc, cfg:() => ({}), save:none, ready:() => false, call:none, send:none, signals:none, keywords:none, wallets:none, quake:none, incidentNews:none, startBot:none});

tg.panel = function(el){
  if (!el) return;
  const old = M.store.get("tg", null), temToken = !!(old && old.token);
  el.innerHTML = `
    <p class="note" style="margin:0 0 8px">O bot agora roda no servidor, sempre ligado, mesmo com o site fechado. No Telegram, abra o seu bot e use:</p>
    <ul class="list" style="margin:0 0 8px">
      <li><code>/start</code> · entrar (o dono aprova novas pessoas)</li>
      <li><code>/alertas</code> · escolher o que receber: terremotos, desastres, falhas exploradas, palavras</li>
      <li><code>/ajuda</code> · lista completa de comandos</li>
    </ul>
    <p class="note">Configuração e variáveis do servidor: <a href="BOT-SERVIDOR.md" target="_blank" rel="noopener">guia do bot</a>.</p>
    <p class="note">Mudou: alertas de incidentes seguidos e de carteiras vigiadas dependiam deste navegador e não existem mais no bot do servidor.</p>
    ${temToken ? `<div class="row" style="gap:8px;align-items:center;margin-top:8px"><button class="btn small danger" type="button" id="tg-old">Apagar o token antigo deste navegador</button><span class="note" style="margin:0">Há um token do bot antigo guardado aqui. O servidor tem o seu próprio, então este não é mais necessário.</span></div>` : ""}`;
  const b = el.querySelector("#tg-old");
  if (b) b.onclick = () => { try{ localStorage.removeItem("mo:tg"); }catch(e){} tg.panel(el); };
};
/* se havia envio ligado no navegador, desliga: dois bots no mesmo token entram em conflito */
try{ const o = M.store.get("tg", null); if (o && o.on){ o.on = false; localStorage.setItem("mo:tg", JSON.stringify(o)); } }catch(e){}
})();
