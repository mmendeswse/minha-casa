/* Confere a leitura automática do contrato: node testes/analise.test.js */
const assert = require("assert");
const A = require("../js/analise.js");
const ruim = `INSTRUMENTO PARTICULAR DE PROMESSA DE COMPRA E VENDA
CLÁUSULA PRIMEIRA - DO OBJETO. Unidade 101 do Residencial Sol, matrícula nº 12.345 do 2º Cartório de Registro de Imóveis.
CLÁUSULA SEGUNDA - DO PREÇO. Preço total de R$ 280.000,00, corrigido pelo INCC até a entrega e após as chaves pelo INCC e IGP-M.
CLÁUSULA TERCEIRA - DO PRAZO. O prazo de entrega será de 36 meses contados da assinatura do contrato de financiamento com o banco, com tolerância de 240 (duzentos e quarenta) dias.
CLÁUSULA QUARTA - DA RESCISÃO. Em caso de distrato por iniciativa do comprador, a vendedora reterá 40% dos valores pagos, e a devolução será feita em 12 parcelas mensais.
CLÁUSULA QUINTA - DO CONDOMÍNIO. As taxas condominiais e o IPTU serão devidos pelo comprador a partir da expedição do habite-se.
CLÁUSULA SEXTA - DA ASSESSORIA. O comprador pagará taxa de assessoria técnico-imobiliária.
CLÁUSULA SÉTIMA - DO ATRASO. Em caso de atraso no pagamento das parcelas, incidirá multa de 10% sobre o valor devido.
CLÁUSULA OITAVA. O comprador renuncia ao direito de reclamar de vícios aparentes após a entrega. A vendedora poderá alterar os materiais a critério exclusivo da incorporadora.
CLÁUSULA NONA - DO FORO. Fica eleito o foro da Comarca de São Paulo.`;
const r = A.analisar(ruim), s = (id) => r.itens.find((x) => x.id === id).status;
assert.ok(r.clausulas.length >= 9, "divide em cláusulas: " + r.clausulas.length);
for (const id of ["prazo", "tolerancia", "multaAtraso", "distrato", "devolucao", "corretagem", "indice", "condominio", "financiamento", "garantia", "abusivas", "multaComprador"]) assert.strictEqual(s(id), "alerta", id);
assert.strictEqual(s("incorporacao"), "ok");
const bom = `CLÁUSULA 1ª. Matrícula nº 5.555. Registro de incorporação R-3/5555. Patrimônio de afetação averbado.
CLÁUSULA 2ª. Data prevista para entrega: 30/06/2028, com tolerância de 180 (cento e oitenta) dias.
CLÁUSULA 3ª. Em caso de atraso na entrega além da tolerância, a vendedora pagará multa de 1% ao mês sobre o valor pago.
CLÁUSULA 4ª. No distrato, a vendedora reterá 25% dos valores pagos e a corretagem.
CLÁUSULA 5ª. Se o financiamento não for aprovado, os valores serão devolvidos integralmente.
CLÁUSULA 6ª. Atraso nas parcelas: multa de 2% e juros de 1% ao mês.`;
const b = A.analisar(bom), sb = (id) => b.itens.find((x) => x.id === id).status;
for (const id of ["prazo", "tolerancia", "multaAtraso", "distrato", "financiamento", "afetacao", "incorporacao", "multaComprador"]) assert.strictEqual(sb(id), "ok", id);
assert.ok(b.alertas === 0, "contrato bom sem alertas: " + b.itens.filter((x) => x.status === "alerta").map((x) => x.id));
console.log("Análise do contrato confere.");
