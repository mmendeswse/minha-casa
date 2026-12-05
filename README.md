# Minha Casa — Primeiro imóvel

Aplicativo web para quem vai comprar a primeira casa ou apartamento, com foco nas regras do Minha Casa, Minha Vida.

## Guias

O app segue a ordem da compra em 5 etapas: **1 💰 Planejar** (perfil, MCMV, simular, calculadoras) → **2 🔎 Pesquisar** (antes de comprar, imóveis, construtoras) → **3 ✅ Conferir** (checklist, documentos) → **4 ✍️ Fechar** (negociação, contrato, golpes e cuidados) → **5 🔑 Receber** (vistoria e garantias, 📋 resumo final). Cada guia tem um botão de próximo passo.

| Guia | O que faz |
|---|---|
| Início | Seu perfil, parcela máxima, valor aproximado do imóvel e passo a passo |
| 🔎 Antes de comprar | 28 pesquisas e regras legais para conferir antes do sinal (crédito, banco, vendedor, imóvel, leis), com progresso e itens essenciais |
| Simulador | Casa ou apartamento, novo, usado ou na planta; SAC x Price, avisos e saldo devedor |
| 🏠 Imóveis | Casas e apartamentos com fotos, vídeos, nota, status, pontos positivos e de atenção, histórico automático e comparação lado a lado (🏆 melhor em cada critério) |
| 🏢 Construtoras | Site e CNPJ, buscas prontas (Receita, Reclame Aqui, Jusbrasil, notícias...), risco calculado pelos 9 problemas que mais geram processos (atraso, vícios, recuperação judicial, distrato, cobranças indevidas, escritura e hipoteca, propaganda enganosa, financiamento, atendimento), verificações, fatos ✅/⚠️ classificados automaticamente e pedido de pesquisa para colar no Claude |
| 🧮 Calculadoras | Método do banco passo a passo (juros nominal e efetivo, TR, MIP, DFI, taxa de administração, cota, 30% da renda, CET), comparar bancos, FGTS, conversor de taxas, orçamento, planta, custos, entrada, amortização e aluguel |
| 🏛️ MCMV | Triagem, faixas, tudo que é preciso para usar o programa, passo a passo no banco, FGTS, regras e HIS/HMP |
| Checklist | Verificação do imóvel ou empreendimento, adaptada ao tipo e à situação |
| Documentos | Comprador, vendedor, imóvel, planta e assinatura |
| Contrato | Quadro-resumo, cláusulas, alertas, distrato e atraso |
| Cuidados | Golpes, erros comuns, perguntas ao corretor e links para conferir |
| 🤝 Negociação | Corretor (CRECI, contato) e linha do tempo datada de visitas, propostas e promessas, com fotos, vídeos e documentos |
| ✍️ Contrato | Envio do PDF (lido no próprio aparelho), análise automática de 20 cláusulas, obrigações suas, da construtora e do corretor com base legal, checklist e direitos |
| 🔦 Vistoria | 27 itens com fotos dos defeitos, prazos de garantia a partir das chaves, carta de pendências e obrigações da construtora |
| 📋 Resumo final | Tudo o que foi preenchido, na ordem da compra, com o painel "Pronto para assinar?", impressão em PDF, cópia em texto e dossiê para advogado ou processo |
| ⚙️ Ajustes e backup | Regras editáveis; backup completo em .zip (dados + fotos, vídeos e documentos), backup só de dados em .json, restauração e espaço usado |

## Visual

Tema claro e escuro (segue o aparelho; o botão 🌙 no topo alterna e guarda a escolha). No computador, o roteiro fica numa coluna à esquerda; no celular, as 5 etapas ficam numa barra embaixo e as seções da etapa em abas no topo. Cards de consulta (regras, fontes, obrigações) começam recolhidos.

## Privacidade

Não há servidor nem cadastro. Os dados ficam no navegador (`localStorage`); fotos, vídeos e documentos ficam no IndexedDB do aparelho e entram no backup completo (.zip), que abre em qualquer computador. **Não envie arquivos de backup, holerites ou documentos para este repositório.**

## Como usar

Abra o endereço publicado pelo GitHub Pages, ou rode localmente:

```
python3 -m http.server 8000
```

No celular, use "Adicionar à tela de início" para abrir como aplicativo. Depois do primeiro acesso funciona sem internet.

## Publicar no GitHub Pages

Settings → Pages → Source: *Deploy from a branch* → branch `main`, pasta `/ (root)` → Save.

## Testes

```
node testes/calculos.test.js
```

## Aviso

Os valores são estimativas educativas. Taxas e regras conferidas em 30/11/2026 (MCMV de abril/2026, INCC-M de outubro/2026, TR de 12 meses, juros de balcão dos bancos, teto do SFH de R$ 2,25 milhões). Elas mudam com frequência e parte veio de fontes não oficiais; seguros MIP e DFI são estimativas. Confirme no banco e, antes de assinar, consulte um profissional de sua confiança.

## Bibliotecas

`vendor/pdfjs` — [PDF.js](https://mozilla.github.io/pdf.js/) 3.11.174 (Apache-2.0), usado para ler o texto do contrato no próprio aparelho.
