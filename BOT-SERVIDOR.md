# Bot da Clície no Telegram (servidor)

Um bot só, sempre ligado, que roda nas funções do Netlify. Ele responde a comandos e avisa sozinho quando acontece algo novo, com o site fechado e o computador desligado.

Só funciona com o site publicado **por Git (GitHub)**, como está agora. Arrastar pasta no Netlify não ativa funções.

## O que ele faz

**Consultas** (você manda o comando):
`/resumo` síntese do dia · `/mercados` dólar, euro, bolsa, petróleo, ouro · `/manchetes termo` · `/terremotos` M5,5+ nas últimas 24 h · `/cve CVE-2024-3094` nota CVSS, chance de exploração (EPSS) e se está na lista CISA KEV · `/ransomware` últimas vítimas publicadas · `/clima cidade` · `/sol cidade`

**Alertas automáticos** (você liga e desliga em `/alertas`; verificação a cada 15 minutos, só avisa o que é novo):
terremotos M6+ (USGS) · desastres graves, alertas laranja e vermelho da ONU (GDACS) · novas falhas exploradas (CISA KEV) · suas palavras (`/palavra Ormuz`, até 8; veja e remova em `/palavras`) · resumo e mercados todo dia às 8h de Brasília

**Pessoas** (só o dono): quem mandar `/start` ao bot fica aguardando, e você recebe um aviso com botões Aprovar e Recusar. `/pessoas` lista e remove. Cada pessoa escolhe os próprios alertas.

## Configuração, passo a passo

1. No Telegram, fale com o **@BotFather**, mande `/newbot` e guarde o **token**. Nunca cole o token em chat, e-mail ou no código.
2. No Netlify: Project configuration → Environment variables, crie:
   - `BOT_TOKEN`: o token do passo 1.
   - `WEBHOOK_SECRET`: uma senha longa qualquer (letras e números, sem espaço).
   - `OWNER_CHAT`: o seu número no Telegram. Se ainda não sabe, deixe para o passo 5.
   - `ALLOWED_CHATS` (opcional): números de pessoas autorizadas direto pela configuração, separados por vírgula. Quem entra por aprovação não precisa estar aqui.
3. Deploys → Trigger deploy → **Deploy project without cache**, para as variáveis valerem.
4. Avise o Telegram do endereço do bot. Abra no **seu navegador**, trocando `<TOKEN>` e `<WEBHOOK_SECRET>`:
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://clicie.netlify.app/.netlify/functions/telegram&secret_token=<WEBHOOK_SECRET>`
   Deve responder `"ok":true`.
5. Abra o seu bot no Telegram e mande `/id`: ele responde seu número. Coloque em `OWNER_CHAT` e faça outro deploy (passo 3).
6. Mande `/start`. O menu de comandos do Telegram (a barra `/`) é preenchido sozinho.

Para conferir: abra `https://clicie.netlify.app/.netlify/functions/telegram` no navegador. Deve aparecer "Clície bot".

## Se algo não funcionar

- **Não responde:** confira em Netlify → Logs → Functions → `telegram`. Erro 401 = o `secret_token` do passo 4 é diferente do `WEBHOOK_SECRET`. Erro "BOT_TOKEN não configurado" = faltou variável ou deploy.
- **Aprovações somem:** os dados (pessoas, o que já foi avisado) ficam no Netlify Blobs. Se o log mostrar erro de "blobs", abra um deploy novo e me avise.
- **Alertas não chegam:** o vigia roda a cada 15 min (Logs → Functions → `vigia`). Na primeira rodada ele só "aprende" o que já existe, sem avisar. O dono precisa ter mandado `/start` ao bot ao menos uma vez.
- **Voltar atrás:** `https://api.telegram.org/bot<TOKEN>/deleteWebhook`.

## Onde editar

- Assuntos do resumo diário: `netlify/functions/lib/assuntos.mjs`
- Comandos e textos: `netlify/functions/telegram.mjs` e `netlify/functions/lib/bot.mjs`
- Alertas automáticos: `netlify/functions/vigia.mjs`
- Resumo das 8h: `netlify/functions/resumo-diario.mjs` (o horário está dentro do arquivo, em `schedule`, em UTC: 11h UTC = 8h de Brasília)

Fontes: Google Notícias, USGS, GDACS, CISA, NVD, FIRST (EPSS), ransomware.live, Open-Meteo, AwesomeAPI, Yahoo Finance. Tudo é resumo automático: confira as fontes. Dados de ransomware.live vêm dos próprios grupos criminosos e não são confirmados.
