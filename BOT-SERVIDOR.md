# Bot da Clície no Telegram (servidor)

Um bot só, sempre ligado, que roda nas funções do Netlify. Ele responde a comandos e avisa sozinho quando acontece algo novo, com o site fechado e o computador desligado.

Só funciona com o site publicado **por Git (GitHub)**, como está agora. Arrastar pasta no Netlify não ativa funções.

## O que ele faz

Tudo por **botões**: o botão **Menu** (fixo embaixo do campo de texto) abre as opções, e quem não conhece comandos não precisa de nenhum.

**Analisar** (basta mandar, sem tocar em nada antes):
- **Arquivo** (JPEG, PNG, WebP, GIF, PDF, Word, Excel, PowerPoint, OpenDocument, até 20 MB): mostra o que ele revela (autor, programa, datas, GPS), o código SHA-256, e oferece **limpar e devolver** uma cópia sem metadados, **abrir o local no mapa** e **conferir o sol** (onde o Sol estava na data e no lugar que a foto diz). A foto precisa ir como **Arquivo**: como Foto, o Telegram apaga os dados antes.
- **Texto** colado ou encaminhado: separa e-mails, telefones, links, domínios, perfis (@), CNPJs válidos, IPs e carteiras cripto, e entrega a lista em `.txt`.

**Alertas** (botão Alertas, ou `/alertas`; verificação a cada 15 minutos, só avisa o que é novo):
- suas palavras (até 8; matérias novas do Google Notícias)
- resumo das 8h de Brasília

**Pessoas** (só o dono): quem mandar `/start` ao bot fica aguardando, e você recebe um aviso com botões Aprovar e Recusar. O botão Pessoas (ou `/pessoas`) lista e remove. Cada pessoa escolhe os próprios alertas.

**Abrir o site**: botão que leva à Clície (endereço em `SITE_URL`, opcional; padrão `https://clicie.netlify.app/`). Atenção: se o link abrir dentro do navegador interno do Telegram, os dados do seu navegador normal (casos, chaves) não aparecem lá. Use "abrir no navegador" no menu do link.

Comandos que existem: `/menu`, `/alertas`, `/ajuda`, `/id`, `/palavra termo`, `/palavras`, `/pessoas` (dono).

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
- Telas, botões e textos: `netlify/functions/telegram.mjs`
- Leitura e limpeza de arquivos: `netlify/functions/lib/metaclean.mjs` (mesma lógica do limpador do site) e `lib/arquivos.mjs`
- Extração de contatos: `netlify/functions/lib/contatos.mjs`
- Base (Telegram, armazenamento, notícias): `netlify/functions/lib/bot.mjs`
- Alertas automáticos (palavras): `netlify/functions/vigia.mjs`
- Resumo das 8h: `netlify/functions/resumo-diario.mjs` (o horário está dentro do arquivo, em `schedule`, em UTC: 11h UTC = 8h de Brasília)

Fonte dos alertas: Google Notícias. Tudo é resumo automático: confira as fontes. O arquivo que você manda é baixado só para ser analisado; o bot guarda o nome, o tipo e o código do arquivo (não o conteúdo) por 24 horas, para o botão de limpar funcionar.
