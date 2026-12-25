# Minha Casa

App para comprar o primeiro imóvel, do primeiro cálculo às chaves, com foco no Minha Casa, Minha Vida e na cidade de São Paulo. Instala no celular e no computador pelo navegador, abre sem internet e não tem cadastro.

**Abrir:** https://mmendeswse.github.io/minha-casa/

## Instalar

- **Android:** abra o endereço no Chrome e toque em *Instalar* no Início do app (ou no menu do Chrome, *Instalar app*).
- **iPhone:** abra no Safari, toque em *Compartilhar* e em *Adicionar à Tela de Início*.
- **Computador:** no Chrome ou no Edge, clique no ícone de instalar no fim da barra de endereço.

Instalado no Android, o Minha Casa aparece na lista do **Compartilhar**: no ZAP, no QuintoAndar ou no WhatsApp, compartilhe o anúncio com ele e o cadastro abre preenchido. Segurar o ícone mostra os atalhos: colar anúncio, registrar depósito, marcar visita e preços pagos.

Quando há versão nova, o app avisa e atualiza com um toque. Em Ajustes dá para ligar os avisos de prazos: no Android, o app instalado confere uma ou duas vezes por dia, mesmo fechado; no iPhone e no computador, só ao abrir.

## O que tem em cada área

| Área | O que faz |
|---|---|
| 🏠 Início | O prédio do roteiro (cada janela acesa é um passo feito), o próximo passo, a entrada, os melhores imóveis e a agenda |
| 🏢 Imóveis | **Meus imóveis**, com nota de oportunidade de 0 a 100 e comparação lado a lado. **Colar anúncio**: lê preço, área, quartos, condomínio e endereço do texto. **Preços pagos**: quanto as pessoas pagaram de verdade em São Paulo, na planta (por endereço e bairro) e em prédios prontos (por CEP). **Mapa e anúncios**: metrô, compras pelo programa e a busca dos portais já no bairro. **Construtoras**: investigação e risco |
| 🎯 Plano | **Meta e entrada**: mês da compra, quanto juntar, FGTS previsto, ITBI e cartório de São Paulo, gráfico até lá e depósitos. **Agenda**: visitas, parcelas e prazos, com envio para o Google Agenda ou arquivo .ics. **Meu perfil**: renda, gastos, FGTS e o preço que você alcança |
| 🧮 Contas | **Simulador** SAC x Price. **Na planta**: ato, mensais com INCC, intermediárias, chaves e juros de obra, mês a mês, se cabe no bolso, medições da obra e o que já foi pago. **Planta x pronto**: até que preço um pronto compensa a espera. **Simulações do banco**: o que digitar no site da Caixa e a conferência com o app. **Minha Casa, Minha Vida**: triagem e faixas de 2027. **Calculadoras** avulsas |
| 🪜 Roteiro | **O prédio**: 5 andares (planejar, pesquisar, conferir, fechar, receber) com 6 passos cada; muitos acendem sozinhos com o que você preencheu. Antes do sinal, checklist, documentos, negociação, contrato (lê o PDF no aparelho), golpes, vistoria, reforma, resumo final e **glossário** |
| ⚙️ Ajustes | Sincronização, backup, instalação e avisos, tema, modo simples ou completo, pesos da nota e taxas usadas nas contas |

A busca (lupa no topo ou Ctrl K) acha telas, imóveis, itens e palavras do glossário. O "?" ao lado de um termo explica o que ele quer dizer.

## Como as contas funcionam

- **Quanto você alcança:** o menor entre o que a parcela de 30% da renda financia, a entrada possível (dinheiro, FGTS e, na planta, o que dá para pagar durante a obra) e o teto da faixa. Tenta SAC primeiro; se só couber na Price, diz isso.
- **Nota de oportunidade:** preço contra a região, peso no bolso, metrô, condomínio, distância do trabalho, checklist e quanto você gostou. Você muda os pesos em Ajustes. Com poucos dados, a nota não sai ou aparece como "Promissor".
- **Regras de 2027:** Resolução CCFGTS 1.171 (vale a partir de 4 de janeiro de 2027), ITBI da cidade de São Paulo e desconto de cartório do primeiro imóvel. Tudo em `js/dados.js`, com a fonte de cada número.

São estimativas: não substituem a simulação do banco, a proposta da construtora nem um advogado.

## Dados de São Paulo

`dados/sp` guarda só números já somados por endereço, prédio ou CEP, sempre com 3 compras ou mais, sem nome de ninguém:

- guias de ITBI pagas e GeoSampa, da Prefeitura de São Paulo;
- índice FipeZap, da Fipe;
- estações de metrô e trem do OpenStreetMap (© colaboradores do OpenStreetMap, licença ODbL).

O workflow `.github/workflows/dados-sp.yml` procura guias novas toda segunda-feira. Se a Prefeitura recusar o acesso ou os números não passarem no teste, o app segue com os dados que já tem.

## Taxas automáticas

`.github/workflows/indicadores.yml` busca todo dia no Banco Central a Selic, a TR, o IPCA, o INCC-M e os juros imobiliários de cada banco e grava `dados/indicadores.json` quando algo muda. Se o arquivo faltar, o app consulta o Banco Central direto; sem internet, usa os valores de `js/dados.js`. Entram nas contas a TR e o INCC-M; o resto aparece para comparar. O que você ajustar à mão continua valendo.

## Sincronização entre aparelhos

Opcional, em Ajustes. Os dados vão para um **repositório privado do seu GitHub**, criptografados (AES-GCM 256) com uma chave que só os seus aparelhos têm. Fotos e documentos de até 20 MB também sincronizam.

1. Crie um repositório **privado** (sugestão: `minha-casa-dados`). Quem já usa a sincronização do Meu Controle pode usar o mesmo: o Minha Casa grava na pasta `minha-casa/`.
2. Crie uma chave *fine-grained* em GitHub, Settings, Developer settings, Personal access tokens, só para esse repositório, com a permissão **Contents: Read and write**.
3. No app, em Ajustes, toque em **Criar conta de sincronização** e cole a chave.
4. No outro aparelho, toque em **Entrar com código** e leia o QR code (ou cole o código). O código funciona como uma senha: guarde só para você.

O app junta as mudanças campo a campo, ao abrir, segundos depois de cada mudança e a cada minuto e meio com a tela aberta. Ele avisa quando a chave está para vencer.

## Privacidade

Não há servidor nem cadastro. Os dados ficam no navegador (`localStorage`); fotos, vídeos e documentos ficam no IndexedDB do aparelho e entram no backup completo (.zip). Com a sincronização ligada, uma cópia criptografada vai para o seu repositório privado. No mapa e no botão Localizar, só o endereço procurado vai para o OpenStreetMap. O texto do anúncio e o contrato são lidos no próprio aparelho. **Não envie arquivos de backup, holerites ou documentos para este repositório.**

## Rodar e testar

```
python3 -m http.server 8000
for t in testes/*.test.js; do node "$t"; done
```

O workflow `.github/workflows/testes.yml` roda os testes a cada envio para a `main`. Para publicar: Settings, Pages, *Deploy from a branch*, `main`, `/ (root)`.

## Bibliotecas

- `vendor/pdfjs`: [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache-2.0), lê o texto do contrato.
- `vendor/leaflet`: [Leaflet](https://leafletjs.com) 1.9.4 (BSD-2-Clause), o mapa.
- `vendor/fontes`: [Archivo](https://github.com/Omnibus-Type/Archivo) (SIL Open Font License 1.1), a letra do app.
- `vendor/qrcode`: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) 2.0.4 (MIT), o QR code da sincronização.
- `vendor/jsqr`: [jsQR](https://github.com/cozmo/jsQR) 1.4.0 (Apache-2.0), lê o QR code onde o navegador não tem leitor próprio.
