# Minha Casa

App web estático (HTML, CSS e JS puro, sem build) para a compra do primeiro imóvel. Dados no `localStorage`; fotos e vídeos no IndexedDB (`js/midia.js`).

## Testes
- `node testes/calculos.test.js`
- `node testes/analise.test.js`
- `for f in js/*.js js/paginas/*.js sw.js; do node --check "$f"; done`
- Teste visual: `python3 -m http.server 8000` e abra no navegador (desktop e 390px).

## Fluxo de entrega (preferência do dono do repositório)
- Toda atualização vai em PR a partir de uma branch `claude/...`.
- O workflow `.github/workflows/auto-merge.yml` roda os testes e faz o merge na `main` sozinho: não peça aprovação.
- Depois do merge, continue na mesma branch a partir da `main` atualizada e abra um PR novo para a próxima mudança.
- Ao adicionar arquivos JS, inclua no `index.html` e na lista do `sw.js`, e aumente a versão do cache em `sw.js`.

## Estilo
- Textos em português do Brasil, objetivos, com emojis nos títulos.
- Regras e números do programa ficam em `js/dados.js` com fonte em `F`.
