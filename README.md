# Minha Casa — Primeiro imóvel

Aplicativo web para quem vai comprar a primeira casa ou apartamento, com foco nas regras do Minha Casa, Minha Vida.

## Guias

O app segue a ordem da compra em 5 etapas: **1 💰 Planejar** (perfil, MCMV, simular, calculadoras) → **2 🔎 Pesquisar** (antes de comprar, imóveis, mapa e anúncios, construtoras) → **3 ✅ Conferir** (checklist, documentos) → **4 ✍️ Fechar** (negociação, contrato, golpes e cuidados) → **5 🔑 Receber** (vistoria e garantias, 🛠️ reforma, 📋 resumo final). Cada guia termina com o botão do próximo passo.

| Guia | O que faz |
|---|---|
| 👤 Meu perfil | Renda, idade, entrada e FGTS; parcela máxima, faixa do programa, valor aproximado do imóvel e passo a passo |
| 🔎 Antes de comprar | 28 pesquisas e regras legais para conferir antes do sinal (crédito, banco, vendedor, imóvel, leis), com progresso e itens essenciais |
| 📊 Simular | Casa ou apartamento, novo, usado ou na planta; SAC x Price, avisos e saldo devedor |
| 🏠 Imóveis | Casas e apartamentos com fotos, vídeos, nota, status, pontos positivos e de atenção, histórico automático, comparação lado a lado (🏆 melhor em cada critério) e selo "acima do bolso" |
| 🗺️ Mapa e anúncios | Busca de endereço ou toque no mapa, raio de 1 a 10 km, seus imóveis no mapa, o preço máximo que cabe no seu perfil e a busca dos portais (QuintoAndar, Lopes, Imovelweb, Nestoria, ZAP, Viva Real, OLX, Imóveis da Caixa) já aberta no bairro ou na cidade e no tipo de imóvel |
| 🏢 Construtoras | Site e CNPJ, buscas prontas (Receita, Reclame Aqui, Jusbrasil, notícias...), risco calculado pelos 9 problemas que mais geram processos, verificações, fatos ✅/⚠️ classificados automaticamente e pedido de pesquisa para colar no Claude |
| 🧮 Calculadoras | Método do banco passo a passo (juros nominal e efetivo, TR, MIP, DFI, taxa de administração, cota, 30% da renda, CET), comparar bancos (com os juros de cada banco no Banco Central), FGTS, conversor de taxas, orçamento, planta, custos, entrada, amortização e aluguel |
| 🏛️ Minha Casa, Minha Vida | Triagem, faixas, tudo que é preciso para usar o programa, passo a passo no banco, FGTS, regras e HIS/HMP |
| ✅ Checklist do imóvel | Verificação do imóvel ou empreendimento, adaptada ao tipo e à situação |
| 📂 Documentos | Comprador, vendedor, imóvel, planta e assinatura |
| 🤝 Negociação | Corretor (CRECI, contato) e linha do tempo datada de visitas, propostas e promessas, com fotos, vídeos e documentos |
| ✍️ Contrato | Envio do PDF (lido no próprio aparelho), análise automática de 20 cláusulas, obrigações suas, da construtora e do corretor com base legal, checklist e direitos |
| 🛡️ Golpes e cuidados | Golpes, erros comuns, perguntas ao corretor e links para conferir |
| 🔦 Vistoria e garantias | 27 itens com fotos dos defeitos, prazos de garantia a partir das chaves, carta de pendências e obrigações da construtora |
| 🛠️ Reforma | As 10 etapas da obra depois das chaves, na ordem (energia, ART e laudo, forro, retirada de revestimentos, impermeabilização, pisos, marmoraria, pintura, móveis planejados e decoração), com fornecedor, orçado, pago, datas, anexos, cuidados e alerta de etapa fora da ordem |
| 📋 Resumo final | Tudo o que foi preenchido, na ordem da compra, com o painel "Pronto para assinar?", impressão em PDF, cópia em texto e dossiê para advogado ou processo |
| ⚙️ Ajustes e backup | Sincronização entre aparelhos, taxas automáticas, modo simples ou completo, backup completo em .zip (dados + fotos, vídeos e documentos), backup só de dados em .json, restauração, espaço usado e regras editáveis |

## Visual

Tema "papel e planta": fundo cor de papel, azul de planta baixa e amarelo de janela acesa, títulos em serifa (Fraunces, servida pelo próprio app). O tema escuro vira uma planta azul com destaques amarelos; ele segue o aparelho e o botão 🌙 no topo alterna e guarda a escolha.

No topo ficam a trilha das 5 etapas e, logo abaixo, as seções da etapa em abas. No celular, uma doca embaixo leva para a seção anterior, para a próxima ou abre o roteiro inteiro. Cards de consulta (regras, fontes, obrigações) começam recolhidos.

## Modo simples e modo completo

O botão **Simples / Completo** no topo escolhe quanto o app mostra. O modo simples deixa só o essencial de cada etapa: esconde calculadoras, construtoras e negociação, abre as listas nos itens essenciais e tira os cards de detalhe (saldo devedor ano a ano, todas as fontes, históricos). Quem ainda não preencheu nada começa no simples; quem já usa começa no completo. A escolha vale só para aquele aparelho e não apaga nada.

## Sincronização entre aparelhos

Opcional, em ⚙️ Ajustes. Os dados vão para um **repositório privado do seu GitHub**, criptografados (AES-GCM 256) com uma chave que só os seus aparelhos têm; quem abrir o repositório vê só arquivos embaralhados. Fotos e documentos de até 20 MB também sincronizam.

1. Crie um repositório **privado** (sugestão: `minha-casa-dados`). Quem já usa a sincronização do Meu Controle pode usar o mesmo repositório: o Minha Casa grava na pasta `minha-casa/`.
2. Crie uma chave de acesso *fine-grained* em GitHub → Settings → Developer settings → Personal access tokens, só para esse repositório, com a permissão **Contents: Read and write**.
3. No app, em ⚙️ Ajustes → 🔄 Sincronização, toque em **Criar conta de sincronização** e cole a chave.
4. No outro aparelho, toque em **Entrar com código** e leia o QR code (ou cole o código, ou abra o link). O código da conta funciona como uma senha: guarde só para você.

O app junta as mudanças dos aparelhos campo a campo e sincroniza ao abrir, alguns segundos depois de cada mudança e a cada minuto e meio com a tela aberta. Ele também avisa quando a chave do GitHub está para vencer.

## Taxas automáticas

O workflow `.github/workflows/indicadores.yml` roda todo dia, busca no Banco Central (séries SGS e juros por banco) a Selic, a TR, o IPCA, o INCC-M e as taxas de financiamento imobiliário de cada banco, e grava `dados/indicadores.json` quando algo muda. O app lê esse arquivo e, se ele faltar, consulta o Banco Central direto do navegador. Sem internet, usa os valores conferidos em `js/dados.js`.

Entram nas contas a TR e o INCC-M. A Selic, o IPCA e os juros médios de cada banco aparecem para comparar: nas linhas do SFH o Banco Central soma contratos com FGTS (Minha Casa, Minha Vida e Pró-Cotista), então a média fica abaixo da taxa de balcão, e os juros fora do programa continuam vindo de `js/dados.js`. Em ⚙️ Ajustes → 📈 Taxas automáticas dá para ver a data de cada taxa e atualizar na hora. O que você ajustar à mão (nas regras ou nas calculadoras) continua valendo.

## Mapa e anúncios

O mapa usa [Leaflet](https://leafletjs.com) com o mapa e a busca de endereços do [OpenStreetMap](https://www.openstreetmap.org) (Nominatim). Os portais de imóveis não liberam os anúncios para outros apps (e a lista de imóveis da Caixa fica atrás de verificação contra robôs), então o app abre a busca de cada portal já no bairro (ZAP e Viva Real, na cidade) e no tipo de imóvel, e mostra o preço máximo para usar no filtro do portal. Achou um bom anúncio, é só guardar em 🏠 Imóveis.

## Privacidade

Não há servidor nem cadastro. Os dados ficam no navegador (`localStorage`); fotos, vídeos e documentos ficam no IndexedDB do aparelho e entram no backup completo (.zip), que abre em qualquer computador. Com a sincronização ligada, uma cópia criptografada vai para o seu repositório privado no GitHub. No mapa, só o endereço ou a região que você procura vai para o OpenStreetMap; nas taxas, o app só baixa números públicos do Banco Central. **Não envie arquivos de backup, holerites ou documentos para este repositório.**

## Como usar

Abra o endereço publicado pelo GitHub Pages, ou rode localmente:

```
python3 -m http.server 8000
```

No celular, use "Adicionar à tela de início" para abrir como aplicativo. Depois do primeiro acesso funciona sem internet (o mapa e a sincronização precisam de conexão).

## Publicar no GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → branch `main`, pasta `/ (root)` → Save.

## Testes

```
node testes/calculos.test.js
node testes/analise.test.js
node testes/backup.test.js
node testes/sync.test.js
node testes/indicadores.test.js
```

O workflow `.github/workflows/testes.yml` roda todos a cada envio para a `main`.

## Aviso

Os valores são estimativas educativas. As regras do programa foram conferidas em 30/11/2026 (MCMV de abril/2026, teto do SFH de R$ 2,25 milhões); TR e INCC-M vêm do Banco Central quando há internet; os juros de balcão fora do programa foram conferidos na mesma data. As taxas mudam com frequência, parte das regras veio de fontes não oficiais e os seguros MIP e DFI são estimativas. Confirme no banco e, antes de assinar, consulte um profissional de sua confiança.

## Bibliotecas

- `vendor/pdfjs` — [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache-2.0), lê o texto do contrato no próprio aparelho.
- `vendor/leaflet` — [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause), o mapa.
- `vendor/fontes` — [Fraunces](https://github.com/undercasetype/Fraunces) (SIL Open Font License 1.1), a fonte dos títulos.
- `vendor/qrcode` — [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT), o QR code da sincronização.
- `vendor/jsqr` — [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache-2.0), lê o QR code onde o navegador não tem leitor próprio.
