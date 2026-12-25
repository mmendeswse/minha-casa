# Minha Casa

App web estático (HTML, CSS e JS puro, sem build), instalável pelo navegador, para a compra do primeiro imóvel. Dados no `localStorage`; fotos, vídeos e documentos no IndexedDB (`js/midia.js`).

## Como o app se organiza
- 5 áreas na barra (`AREAS` em `js/app.js`): Início, Imóveis, Plano, Contas, Roteiro. Ajustes e busca ficam no topo. Cada tela é um arquivo em `js/paginas/` que registra `window.Paginas.<nome>`; o endereço é `#nome` ou `#nome/parametro`.
- Contas puras, sem tela, com teste: `calculos.js` (financiamento), `planejamento.js` (plano, planta, nota), `anuncio.js` (lê anúncio), `geo.js` e `sp.js` (endereços e preços de São Paulo).
- `js/passos.js` é o roteiro (5 andares × 6 passos), `js/oportunidade.js` a nota, `js/agenda.js` os compromissos, `js/glossario.js` as palavras com "?", `js/graficos.js` os gráficos.
- O preço que a pessoa alcança sai de um lugar só: `Paginas.plano.contas().maximo`. Não refaça essa conta em outra tela.

## Dados e backup
- O formato dos dados tem versão (`js/migracao.js`, `VERSAO`, hoje 5). Mudou a estrutura? Suba a versão e escreva a migração em `MIGRACOES`: ela só acrescenta ou reorganiza, nunca apaga o que o usuário preencheu. Teste em `testes/backup.test.js`.
- Antes de migrar, `base.js` guarda a cópia antiga em `minha-casa-v1-antes-da-v<N>`.
- Backup completo em `.zip` (`js/zip.js` + `js/backup.js`): `dados.json` + `anexos/`. Restaurar aceita o `.zip` e os `.json` antigos.
- Sincronização (`js/sync.js`): repositório privado do GitHub do usuário, tudo criptografado, junção campo a campo; listas se juntam pelo `id`, então todo registro novo precisa de um. Mudou a estrutura dos dados? Confira a junção em `testes/sync.test.js`.
- `dados/indicadores.json` é gerado todo dia pelo workflow `.github/workflows/indicadores.yml` (`scripts/atualizar-indicadores.mjs`, dados do Banco Central). Não edite à mão.
- `dados/sp/` é gerado toda segunda pelo workflow `.github/workflows/dados-sp.yml` (`scripts/precos-sp.py` e `scripts/estacoes-sp.mjs`). Não edite à mão. Se a Prefeitura recusar o acesso, respeite: ficam os dados que já existem.
- Este repositório é público: nada de dados pessoais do usuário aqui, nem em exemplo ou imagem.

## App instalado
- `sw.js` abre o app do cache e baixa a versão nova por trás; a pessoa atualiza por um aviso. Mudou qualquer arquivo do app? Aumente `CACHE` em `sw.js` **e** `VERSAO_APP` em `js/pwa.js` (o mesmo número), senão ninguém recebe a mudança.
- Ao adicionar arquivos JS, inclua no `index.html` (com `js/app.js` sempre por último) e na lista do `sw.js`. `testes/app.test.js` confere isso, as ligações entre telas e as fontes citadas.
- O "Compartilhar" do Android chega por POST em `./receber`, que só existe no service worker, e abre `#receber`.

## Testes
- `for t in testes/*.test.js; do node "$t"; done`
- `for f in js/*.js js/paginas/*.js sw.js scripts/*.mjs; do node --check "$f"; done`
- Teste visual: `python3 -m http.server 8000` e abra no navegador (desktop e 390px, claro e escuro, sem dados e com dados).

## Fluxo de entrega (preferência do dono do repositório)
- Envie as mudanças **direto para a `main`**, sem abrir PR (autorizado pelo dono do repositório).
- Antes de enviar, rode os testes acima e teste no navegador o que mudou.
- O workflow `.github/workflows/testes.yml` roda os testes a cada envio para a `main`.

## Estilo
- Textos em português do Brasil, objetivos, com emojis nos títulos.
- Regras e números do programa ficam em `js/dados.js` com fonte em `F`.
- Visual "planta e janela": papel frio, painel de planta baixa, letra Archivo (larga nos títulos) e amarelo só para janela acesa, passo feito e área atual. Cores, espaços e tamanhos saem das variáveis no topo de `css/style.css`. Não deve parecer o app Meu Controle.
