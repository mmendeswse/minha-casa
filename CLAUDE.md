# Minha Casa

App web estático (HTML, CSS e JS puro, sem build) para a compra do primeiro imóvel. Dados no `localStorage`; fotos, vídeos e documentos no IndexedDB (`js/midia.js`).

## Dados e backup
- O formato dos dados tem versão (`js/migracao.js`, `VERSAO`). Mudou a estrutura? Suba a versão e escreva a migração em `MIGRACOES`: ela só acrescenta ou reorganiza, nunca apaga o que o usuário preencheu. Teste em `testes/backup.test.js`.
- Antes de migrar, `base.js` guarda a cópia antiga em `minha-casa-v1-antes-da-v<N>`.
- Backup completo em `.zip` (`js/zip.js` + `js/backup.js`): `dados.json` + `anexos/`. Restaurar aceita o `.zip` e os `.json` antigos.
- Sincronização (`js/sync.js`): repositório privado do GitHub do usuário, tudo criptografado, junção campo a campo. Mudou a estrutura dos dados? Confira a junção em `testes/sync.test.js`.
- `dados/indicadores.json` é gerado todo dia pelo workflow `.github/workflows/indicadores.yml` (`scripts/atualizar-indicadores.mjs`, dados do Banco Central). Não edite à mão.

## Testes
- `node testes/calculos.test.js`
- `node testes/analise.test.js`
- `node testes/backup.test.js`
- `node testes/sync.test.js`
- `node testes/indicadores.test.js`
- `for f in js/*.js js/paginas/*.js sw.js scripts/*.mjs; do node --check "$f"; done`
- Teste visual: `python3 -m http.server 8000` e abra no navegador (desktop e 390px).

## Fluxo de entrega (preferência do dono do repositório)
- Envie as mudanças **direto para a `main`**, sem abrir PR (autorizado pelo dono do repositório).
- Antes de enviar, rode os testes acima e teste no navegador o que mudou.
- O workflow `.github/workflows/testes.yml` roda os testes a cada envio para a `main`.
- Ao adicionar arquivos JS, inclua no `index.html` e na lista do `sw.js`, e aumente a versão do cache em `sw.js`.

## Estilo
- Textos em português do Brasil, objetivos, com emojis nos títulos.
- Regras e números do programa ficam em `js/dados.js` com fonte em `F`.
