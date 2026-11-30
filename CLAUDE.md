# Minha Casa

App web estático (HTML, CSS e JS puro, sem build) para a compra do primeiro imóvel. Dados no `localStorage`; fotos e vídeos no IndexedDB (`js/midia.js`).

## Testes
- `node testes/calculos.test.js`
- `node testes/analise.test.js`
- `for f in js/*.js js/paginas/*.js sw.js; do node --check "$f"; done`
- Teste visual: `python3 -m http.server 8000` e abra no navegador (desktop e 390px).

## Fluxo de entrega (preferência do dono do repositório)
- Envie as mudanças **direto para a `main`**, sem abrir PR (autorizado pelo dono do repositório).
- Antes de enviar, rode os testes acima e teste no navegador o que mudou.
- O workflow `.github/workflows/testes.yml` roda os testes a cada envio para a `main`.
- Ao adicionar arquivos JS, inclua no `index.html` e na lista do `sw.js`, e aumente a versão do cache em `sw.js`.

## Estilo
- Textos em português do Brasil, objetivos, com emojis nos títulos.
- Regras e números do programa ficam em `js/dados.js` com fonte em `F`.
