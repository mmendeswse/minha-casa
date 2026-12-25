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
// Cláusula por cláusula
const rr = A.relatorio(ruim), cl = (n) => rr.cls.find((c) => c.n === n);
assert.strictEqual(rr.cls.length, rr.clausulas.length);
assert.strictEqual(cl(9).categoria, "abusiva", "renúncia e critério exclusivo");
assert.ok(cl(5).temas.some((t) => t.id === "distrato"), "cláusula quarta (trecho 5) trata de distrato");
assert.ok(cl(5).percentuais.includes("40%"));
assert.ok(cl(8).temas.some((t) => t.id === "mora") || cl(8).temas.some((t) => t.id === "preco"));
assert.strictEqual(cl(8).categoria, "abusiva", "multa de 10% passa do limite de 2% do CDC");
assert.deepStrictEqual([4, 5, 6, 7].map((n) => cl(n).categoria), ["abusiva", "abusiva", "abusiva", "abusiva"], "tolerância, distrato, condomínio e SATI fora do que a lei ou o STJ aceitam");
assert.strictEqual(A.analisarClausula({ n: 1, titulo: "x", texto: "CLÁUSULA 2ª. Se o comprador atrasar, pagará multa de 2% e juros de 1% ao mês." }).categoria, "atencao", "multa só contra o comprador, dentro do limite");
// a entrega escrita de outros jeitos
for (const f of ["A entrega ocorrerá em 30/06/2029.", "A unidade será entregue até junho de 2029.", "Previsão de entrega: dezembro de 2028.", "O prazo para conclusão é de 36 meses."]) assert.strictEqual(A.analisar("CLÁUSULA 1ª. " + f).itens.find((x) => x.id === "prazo").status, "ok", f);
assert.strictEqual(A.analisar("A incorporadora fará a entrega do memorial.").itens.find((x) => x.id === "prazo").status, "ausente");
// dias úteis contam mais que 180 dias corridos
assert.strictEqual(A.analisar("tolerância de 180 (cento e oitenta) dias úteis").itens.find((x) => x.id === "tolerancia").status, "alerta");
assert.strictEqual(A.analisar("tolerância de 90 dias úteis").itens.find((x) => x.id === "tolerancia").status, "ok");
assert.deepStrictEqual(["", "Conforme o quadro-resumo."].map((x) => A.analisar(x).itens.find((i) => i.id === "quadroResumo").status), ["aviso", "ok"]);
assert.ok(rr.advogado.length >= 1 && rr.perguntas.length >= 3 && rr.contagem.abusiva >= 1);
const rb = A.relatorio(bom);
assert.strictEqual(rb.contagem.abusiva, 0);
assert.ok(rb.cls.some((c) => c.categoria === "favoravel"), "devolução integral é favorável");
// Prazo curto e ambiguidade
const amb = A.analisarClausula({ n: 1, titulo: "x", texto: "CLÁUSULA 1ª. A entrega está prevista para aproximadamente dezembro. O comprador deverá purgar a mora em 2 (dois) dias, sob pena de rescisão." });
assert.ok(amb.prazosCurtos.includes("2 dias")); assert.strictEqual(amb.categoria, "atencao");
// Dados pessoais escondidos antes de copiar
const m = A.mascarar("João, CPF 123.456.789-09, RG nº 12.345.678-9, tel. (11) 98765-4321, joao@mail.com, agência 1234 conta 56789-0. Construtora CNPJ 12.345.678/0001-90.");
assert.ok(!/123\.456|98765|joao@|56789/.test(m), m);
assert.ok(m.includes("[CPF]") && m.includes("[RG]") && m.includes("[TELEFONE]") && m.includes("[E-MAIL]") && m.includes("[DADOS BANCÁRIOS]"), m);
assert.ok(m.includes("12.345.678/0001-90"), "CNPJ da empresa continua");
console.log("Análise do contrato confere.");
