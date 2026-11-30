/* Confere as contas: node testes/calculos.test.js */
const assert = require("assert");
const C = require("../js/calculos.js");
global.window = {}; require("../js/dados.js");
const R = global.window.Dados.REGRAS;
const perto = (a, b, folga = 1) => assert.ok(Math.abs(a - b) <= folga, `${a} difere de ${b}`);

// faixas e juros
assert.strictEqual(C.faixa(3200, R).id, "1");
assert.strictEqual(C.faixa(3200.01, R).id, "2");
assert.strictEqual(C.faixa(9600, R).id, "3");
assert.strictEqual(C.faixa(13000, R).id, "4");
assert.strictEqual(C.faixa(13000.01, R), null);
assert.strictEqual(C.faixa(0, R), null);
perto(C.taxaSugerida(6000, false, false, R), 0.0816, 1e-9);
perto(C.taxaSugerida(6000, true, false, R), 0.0766, 1e-9);
perto(C.taxaSugerida(2000, true, true, R), 0.04, 1e-9);
perto(C.taxaSugerida(4500, false, false, R), 0.07, 1e-9);

// prazo pela idade
assert.strictEqual(C.prazoMaximo(30, R), 420);
assert.strictEqual(C.prazoMaximo(60, R), 246);
assert.strictEqual(C.prazoMaximo(90, R), 0);

// financiamento: ida e volta
for (const sis of ["SAC", "PRICE"]) {
  const v = C.financiavel(sis, 1500, 0.0816, 420, 100);
  const t = C.tabela(sis, v, 0.0816, 420, 100, 0);
  perto(t.linhas[0].parcela, 1500, 0.01);
  perto(t.linhas[t.linhas.length - 1].saldo, 0, 0.01);
  assert.strictEqual(t.meses, 420);
  perto(t.totalPago, v + t.totalJuros + 100 * 420, 0.5);
  const e = C.tabela(sis, v, 0.0816, 420, 100, 300);
  assert.ok(e.meses < 420 && e.totalJuros < t.totalJuros);
}
perto(C.financiavel("SAC", 1500, 0, 100, 0), 150000);
perto(C.financiavel("PRICE", 1500, 0, 100, 0), 150000);
assert.strictEqual(C.financiavel("SAC", 50, 0.08, 420, 100), 0);
// juros totais do SAC pela fórmula fechada
perto(C.tabela("SAC", 200000, 0.12, 240, 0, 0).totalJuros, 200000 * 0.01 * 241 / 2);

// imóvel máximo: limitado pela entrada ou pela renda
perto(C.imovelMaximo({ financiavelRenda: 200000, dinheiro: 20000, cota: 0.8 }), 100000);
perto(C.imovelMaximo({ financiavelRenda: 200000, dinheiro: 80000, cota: 0.8 }), 280000);
perto(C.imovelMaximo({ financiavelRenda: 500000, dinheiro: 200000, cota: 0.8, teto: 400000 }), 400000);
assert.strictEqual(C.imovelMaximo({ financiavelRenda: 200000, dinheiro: 0, cota: 0.8 }), 0);

// na planta
const p = C.naPlanta({ preco: 300000, ato: 1000, qtdMensais: 30, mensal: 500, qtdAnuais: 2, anual: 4000, qtdPos: 10, pos: 600, incc: 0.06, mesesEntrega: 12 });
perto(p.construtora, 30000); perto(p.saldo, 270000); perto(p.correcao, 16200);

// custos e tempo
perto(C.custosCompra({ preco: 200000, itbiPct: 0.03, isencaoAte: 245527.77, isento: false }).itbi, 6000);
perto(C.custosCompra({ preco: 200000, itbiPct: 0.03, isencaoAte: 245527.77, isento: true }).itbi, 0);
assert.strictEqual(C.mesesParaJuntar(10000, 1000, 2000), 5);
assert.strictEqual(C.mesesParaJuntar(10000, 12000, 0), 0);
assert.strictEqual(C.mesesParaJuntar(10000, 0, 0), Infinity);

// filtro do checklist
assert.ok(C.aplica("", "casa", "planta"));
assert.ok(C.aplica("usado novo", "casa", "novo"));
assert.ok(!C.aplica("usado novo", "casa", "planta"));
assert.ok(C.aplica("apto&usado novo", "apto", "usado"));
assert.ok(!C.aplica("apto&usado novo", "casa", "usado"));
console.log("Todas as contas conferem.");
