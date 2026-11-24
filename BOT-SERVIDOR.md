# Bot da Clície no servidor (opcional)

O bot do navegador só responde com o Monitor aberto. Esta versão roda no Netlify e responde sempre,
e ainda manda o resumo todo dia às 8h (Brasília).

**Limite importante:** arrastar o zip no Netlify NÃO ativa funções. É preciso publicar por Git (GitHub) ou pela CLI do Netlify.
O site continua funcionando igual pelo zip; só o bot de servidor exige isso.

## Passo a passo
1. Crie um repositório privado no GitHub e envie o conteúdo da pasta do site (a pasta `netlify/functions` junto).
2. No Netlify: Add new site > Import from Git > escolha o repositório. Sem build command; publish directory `.`
3. Site configuration > Environment variables, crie:
   - `BOT_TOKEN`: o token do seu bot (do @BotFather). Só aqui, nunca no código nem no chat.
   - `WEBHOOK_SECRET`: uma senha qualquer longa (letras e números).
   - `ALLOWED_CHATS`: IDs de chat autorizados, separados por vírgula (começa vazio).
4. Faça um novo deploy. Depois abra no SEU navegador (troque os trechos):
   `https://api.telegram.org/bot<TOKEN>/setWebhook?url=https://SEU-SITE.netlify.app/.netlify/functions/telegram&secret_token=<WEBHOOK_SECRET>`
5. Mande `/id` ao bot: ele responde seu número. Coloque em `ALLOWED_CHATS` (a outra pessoa também, se quiser) e faça novo deploy.
6. Comandos: `/resumo`, `/mercados`, `/manchetes termo`, `/id`, `/ajuda`.
7. Desligue o bot do navegador (aba Monitor) para não conflitar: com webhook ativo, o getUpdates deixa de funcionar.

Para voltar ao bot do navegador: abra `https://api.telegram.org/bot<TOKEN>/deleteWebhook`.

Os assuntos do resumo estão em `netlify/functions/assuntos.json` (edite à vontade).
Fonte: manchetes do Google Notícias; mercados via AwesomeAPI e Yahoo Finance. É resumo automático: confira as fontes.
