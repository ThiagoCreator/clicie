# Clície

Painel pessoal de monitoramento com fontes abertas (OSINT). O nome vem da ninfa grega que passou os dias olhando o Sol até virar girassol: o site junta o que é público, mostra de onde veio e deixa a conclusão com quem lê.

Autor: Thiago Creator. Todos os direitos reservados (veja `LICENSE`).

## O que tem

| Página | Para que serve |
|---|---|
| Monitor (`index.html`) | Mapa-múndi (plano e globo 3D) com camadas: conflitos, notícias, câmeras, incêndios, clima, terremotos, ciber, mar, voos, internet, satélites, trânsito e rede Meshtastic |
| Síntese | Resumo do que está acontecendo, com notícias e mercados |
| Incidentes | Registro e acompanhamento de ocorrências |
| Casos | Dossiês de investigação, com exportação e impressão |
| Base | Catálogo de fontes e ferramentas de OSINT |
| Ferramentas | Utilitários: segurança (CVE, hashes, rede, Wi-Fi), limpeza de metadados, domínios e outros |
| Câmeras | Câmeras públicas abertas de várias cidades |
| Kit | Rádio LoRa/Meshtastic, monitor serial e calculadora de enlace |
| Sobre | Direitos autorais, privacidade e licenças de terceiros |

O girassol do cabeçalho acompanha a posição real do Sol no lugar escolhido (GPS ou cidade).

## Como funciona

- Site estático: HTML, CSS e JavaScript puros, sem build e sem servidor de dados.
- Tudo o que o usuário cria (casos, incidentes, configurações e chaves de API) fica no `localStorage` do próprio navegador.
- As consultas vão direto do navegador para cada fonte pública. Quando uma fonte bloqueia o navegador, passam pelo redirecionamento `/px/*` (regras em `_redirects`), restrito a uma lista de hosts.
- `sw.js` é o service worker (cache e uso offline). A cada versão nova, mude o número em `const V = "clicie-vNN"`.
- Funções do Netlify (`netlify/functions/`): bot do Telegram sempre ligado (menu por botões, análise e limpeza de metadados de arquivos, extração de contatos, alertas por palavra a cada 15 min e resumo diário às 8h), com estado no Netlify Blobs. Veja `BOT-SERVIDOR.md`.
- Cabeçalhos de segurança e CSP estrita em `netlify.toml`: sem script embutido, fontes hospedadas no próprio site.

## Rodar no computador

```
cd Clície
python -m http.server 8765
```

Abra `http://localhost:8765`. Algumas fontes só funcionam pelos redirecionamentos do Netlify, então localmente podem falhar.

## Publicar

O Netlify está ligado a este repositório. A cada `git push` na branch `main` o site é publicado sozinho (sem build; Publish directory `.`).

```
git add .
git commit -m "descrição da mudança"
git push origin main
```

Depois, confira em `/sw.js` se a versão mudou (aba anônima, por causa do cache).

## Chaves e segurança

- Nenhuma chave fica no repositório. Cada pessoa usa as suas, coladas na própria página (Anthropic, Windy, TomTom, FIRMS, Telegram).
- Segredos do bot (`BOT_TOKEN`, `WEBHOOK_SECRET`, `OWNER_CHAT`, `ALLOWED_CHATS`; `SITE_URL` é opcional) ficam só nas variáveis de ambiente do Netlify.
- Ferramentas de segurança e de rede: use apenas em redes, equipamentos e sistemas seus ou com autorização expressa.

## Licenças de terceiros

Leaflet (BSD-2-Clause), D3 e TopoJSON (ISC), satellite.js, pdf-lib, JSZip, exifr e QR Code Generator (MIT), Meshtastic JS (GPL-3.0, texto em `vendor/meshtastic-LICENSE.txt`) e as fontes Barlow e JetBrains Mono (SIL OFL 1.1). Lista completa em `sobre.html`.

As notícias, imagens, mapas e dados exibidos pertencem às fontes citadas em cada item.
