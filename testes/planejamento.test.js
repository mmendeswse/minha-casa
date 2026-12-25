/* Confere as contas do plano (entrada, FGTS, planta, planta x pronto, ITBI e nota): node testes/planejamento.test.js */
const assert = require("assert");
const P = require("../js/planejamento.js");
const C = require("../js/calculos.js");
global.window = {}; require("../js/dados.js");
const SP = global.window.Dados.SP, R = global.window.Dados.REGRAS;
const perto = (a, b, folga = 1, m = "") => assert.ok(Math.abs(a - b) <= folga, `${a} difere de ${b} ${m}`);

// meses
assert.strictEqual(P.somarMeses("2026-12", 1), "2027-01");
assert.strictEqual(P.somarMeses("2027-03-15", -4), "2026-11");
assert.strictEqual(P.mesesEntre("2026-12", "2027-08"), 8);
assert.strictEqual(P.mesesEntre("", "2027-08"), null);
assert.strictEqual(P.mesCurto("2027-08"), "ago/2027");
assert.strictEqual(P.mesLongo("2027-03"), "março de 2027");

// juntar dinheiro
assert.deepStrictEqual(P.reservaProjetada({ saldo: 1000, porMes: 100, meses: 3, rendAno: 0 }), [1000, 1100, 1200, 1300]);
perto(P.reservaProjetada({ saldo: 1000, porMes: 0, meses: 12, rendAno: 0.12 })[12], 1120, 0.01, "rendimento efetivo no ano");
{
  // ida e volta: guardando o valor calculado, chega exatamente ao alvo
  const o = { alvo: 50000, saldo: 12000, meses: 14, rendAno: 0.11 }, v = P.porMesNecessario(o);
  perto(P.reservaProjetada({ saldo: 12000, porMes: v, meses: 14, rendAno: 0.11 })[14], 50000, 0.01);
  assert.strictEqual(P.porMesNecessario({ alvo: 5000, saldo: 6000, meses: 10, rendAno: 0 }), 0);
  assert.strictEqual(P.porMesNecessario({ alvo: 5000, saldo: 1000, meses: 0 }), 4000);
  perto(P.porMesNecessario({ alvo: 5000, saldo: 1000, meses: 8, rendAno: 0 }), 500, 1e-9);
}
{
  // FGTS: 8% ao mês e o 13º em dezembro (nov → dez → jan)
  const f = P.fgtsProjetado({ saldo: 1000, salario: 5000, meses: 3, inicio: "2026-10", rendAno: 0 });
  assert.deepStrictEqual(f, [1000, 1400, 2200, 2600]);
  perto(P.rendimentoFgts(0.0195, 0.0482), 0.0495, 1e-9); // 3% + TR passa da inflação
  perto(P.rendimentoFgts(0.01, 0.06), 0.06, 1e-9);       // piso na inflação
}
assert.strictEqual(P.mesesAteAlvo({ alvo: 2000, reserva: { saldo: 1000, porMes: 100, rendAno: 0 } }), 10);
assert.strictEqual(P.mesesAteAlvo({ alvo: 2000, reserva: { saldo: 1000, porMes: 0, rendAno: 0 } }), Infinity);
assert.strictEqual(P.mesesAteAlvo({ alvo: 2000, reserva: { saldo: 1000, porMes: 100, rendAno: 0 }, fgts: { saldo: 500, salario: 0, inicio: "2026-12", rendAno: 0 } }), 5);

// ITBI de São Paulo (regras de 2026)
{
  const a = P.itbiSP({ preco: 240000, financiado: 190000 }, SP.itbi);
  assert.ok(a.isento); assert.strictEqual(a.valor, 0);
  const b = P.itbiSP({ preco: 290000, financiado: 232000 }, SP.itbi);
  perto(b.valor, 120968 * 0.005 + (290000 - 120968) * 0.03, 0.01); // R$ 5.675,80 em vez de R$ 8.700
  perto(b.economia, 120968 * 0.025, 0.01);
  const c = P.itbiSP({ preco: 290000, financiado: 60000 }, SP.itbi);
  perto(c.valor, 60000 * 0.005 + 230000 * 0.03, 0.01, "só a parte financiada tem alíquota reduzida");
  perto(P.itbiSP({ preco: 800000, financiado: 500000 }, SP.itbi).valor, 24000, 0.01, "acima do teto não há redução");
  perto(P.itbiSP({ preco: 240000, financiado: 0, primeiro: false, sfh: false }, SP.itbi).valor, 7200, 0.01);
  assert.strictEqual(P.itbiSP({ preco: 0 }, SP.itbi).valor, 0);
  const k = P.custosCompraSP({ preco: 300000, financiado: 240000 }, SP);
  perto(k.registro, 2250, 0.01); perto(k.total, k.itbi.valor + 2250, 0.01);
}

// obra: curva cresce, começa no terreno e termina em 100%
{
  let ant = 0;
  for (let m = 0; m <= 30; m++) { const p = P.curvaObra(m, 30); assert.ok(p >= ant); ant = p; }
  perto(P.curvaObra(0, 30), 0.1, 1e-9); perto(P.curvaObra(30, 30), 1, 1e-9);
  const med = [{ m: 6, pct: 20 }, { m: 12, pct: 30 }];
  perto(P.avancoObra(6, 30, med), 0.2, 1e-9); perto(P.avancoObra(9, 30, med), 0.25, 1e-9); perto(P.avancoObra(12, 30, med), 0.3, 1e-9);
  assert.ok(P.avancoObra(20, 30, med) > 0.3 && P.avancoObra(20, 30, med) < 1); perto(P.avancoObra(30, 30, med), 1, 1e-9);
}

// planta: crédito associativo (padrão do MCMV)
const base = { preco: 280000, inicio: "2027-08", entrega: "2030-02", ato: 5000, qtdMensais: 30, mensal: 600, qtdInter: 2, inter: 4000, cadaInter: 12, chaves: 3000, fgts: 18000, subsidio: 0,
  incc: 0, juros: 0.07, tr: 0, mip: 0, dfi: 0, prazo: 420, sistema: "SAC", tipo: "associativo", aluguel: 0, ipca: 0 };
{
  const f = P.fluxoPlanta(base);
  assert.strictEqual(f.N, 30);
  perto(f.combinado, 5000 + 18000 + 8000 + 3000, 1e-6); perto(f.financiado, 280000 - 34000 - 18000, 1e-6);
  perto(f.construtora, 34000, 1e-6, "sem INCC, paga o combinado"); perto(f.incc, 0, 1e-6);
  assert.strictEqual(f.linhas[0].total, 5000); assert.strictEqual(f.linhas[12].base, 4600); assert.strictEqual(f.linhas[30].base, 3600);
  // juros de obra crescem e nunca passam dos juros sobre tudo liberado
  const jo = f.linhas.filter((l) => l.jurosObra > 0).map((l) => l.jurosObra);
  assert.ok(jo.every((v, k) => k === 0 || v >= jo[k - 1] - 1e-9)); assert.ok(jo[jo.length - 1] <= f.financiado * 0.07 / 12 + 1e-6);
  assert.strictEqual(f.linhas[1].jurosObra, 0, "começa depois de assinar com o banco");
  // depois das chaves entra a parcela cheia do banco
  const t = C.tabelaBanco({ sistema: "SAC", valor: f.financiado, anual: 0.07, meses: 420, trAnual: 0, mip: 0, dfi: 0, valorImovel: 280000, taxaAdm: 0 });
  perto(f.linhas[31].banco, t.linhas[0].parcela, 1e-6); perto(f.primeiraCheia, t.linhas[0].parcela, 1e-6);
  perto(f.ateChaves, f.linhas.filter((l) => l.m <= 30).reduce((s, l) => s + l.total, 0), 1e-6);
  assert.strictEqual(f.pico.m, 24, "o mês mais pesado é o da 2ª intermediária");

  // com INCC, a construtora fica mais cara; o financiamento assinado não muda
  const g = P.fluxoPlanta({ ...base, incc: 0.0677 });
  assert.ok(g.construtora > 34000); perto(g.financiadoEntrega, g.financiado, 1e-6);
  perto(g.linhas[12].construtora, 4600 * 1.0677, 0.01, "12 meses de INCC");
  assert.strictEqual(g.linhas[0].construtora, 5000, "o ato não é corrigido");
  // financiando só nas chaves, o INCC corrige também o saldo e não há juros de obra
  const h = P.fluxoPlanta({ ...base, incc: 0.0677, tipo: "chaves" });
  assert.strictEqual(h.jurosObra, 0); perto(h.financiadoEntrega, h.financiado * Math.pow(1.0677, 2.5), 0.5);
  assert.ok(h.primeiraCheia > g.primeiraCheia);
  // aluguel enquanto espera e custo de cada mês de atraso
  const a = P.fluxoPlanta({ ...base, aluguel: 1000 }); perto(a.aluguel, 30000, 1e-6);
  perto(a.mesDeAtraso, 1000 + a.financiado * 0.07 / 12, 1e-6);
  // o fluxo antigo da calculadora continua batendo com o combinado
  const v = C.naPlanta({ preco: 280000, ato: 5000, qtdMensais: 30, mensal: 600, qtdAnuais: 2, anual: 4000, chaves: 3000, fgts: 18000, incc: 0, mesesEntrega: 30 });
  perto(v.construtora, f.combinado, 1e-6); perto(v.saldo, f.financiado, 1e-6);
}
{
  // dinheiro mês a mês: aponta o primeiro mês em que falta
  const f = P.fluxoPlanta(base);
  const ok = P.caixa(f.linhas, { saldo: 20000, sobra: 2500, N: f.N }); assert.strictEqual(ok.falta, null); assert.ok(ok.menor >= 0);
  const ruim = P.caixa(f.linhas, { saldo: 5000, sobra: 500, N: f.N }); assert.ok(ruim.falta && ruim.falta.m >= 1); assert.ok(ruim.menor < 0);
}

// maior preço possível
{
  const b = { finMax: 200000, cota: 0.8, teto: 400000, subsidio: 0, dinheiro: 30000, fgts: 20000, reserva: 0, custosDe: () => 0 };
  perto(P.alcance(b).valor, 250000, 1, "20% de entrada com R$ 50 mil"); assert.strictEqual(P.alcance(b).limite, "renda", "aos 250 mil a renda também chegou ao limite");
  assert.strictEqual(P.alcance({ ...b, finMax: 300000 }).limite, "entrada");
  perto(P.alcance({ ...b, finMax: 100000 }).valor, 150000, 1, "a renda limita: financiado + dinheiro");
  assert.deepStrictEqual(P.alcance({ ...b, finMax: 1e6, dinheiro: 1e6 }), { valor: 400000, limite: "teto" });
  // na planta, a sobra do mês entra na conta (menos os juros de obra)
  perto(P.alcance({ ...b, finMax: 1e6, planta: true, mesesObra: 30, sobraMes: 1000, jurosMes: () => 400, atoPct: 0.03 }).valor, (50000 + 18000) / 0.2, 1);
  assert.ok(P.alcance({ ...b, dinheiro: 5000, custosDe: () => 6000 }).valor < 1, "sem dinheiro para imposto e cartório não compra");
  perto(P.alcance({ ...b, finMax: 1e6, subsidio: 20000 }).valor, 350000, 1, "o subsídio soma na entrada");
}

// planta x pronto
{
  const custosDe = (preco, fin) => P.custosCompraSP({ preco, financiado: fin }, SP).total;
  const ctx = { meses: 120, aluguel: 1500, ipca: 0.045, custosDe };
  const planta = P.custoPlanta({ ...base, incc: 0.0677, tr: 0.0195, mip: 0.00037, dfi: 0.000075 }, { ...ctx, condominio: 350, iptuAno: 0 });
  const pronto = { fgts: 18000, subsidio: 0, cota: 0.8, juros: 0.07, tr: 0.0195, mip: 0.00037, dfi: 0.000075, prazo: 420, sistema: "SAC", condominio: 500, iptuAno: 0, mudaEm: 2 };
  const x = P.precoEmpate(planta.custo, pronto, ctx);
  perto(P.fluxoPronto({ ...pronto, preco: x }, ctx).custo, planta.custo, 5, "no preço de empate os custos são iguais");
  assert.ok(x > 200000 && x < 420000, "empate plausível: " + x);
  // sem aluguel, esperar a obra custa menos e o empate cai
  const semAlug = { ...ctx, aluguel: 0 };
  const pl2 = P.custoPlanta({ ...base, incc: 0.0677, tr: 0.0195, mip: 0.00037, dfi: 0.000075 }, { ...semAlug, condominio: 350 });
  assert.ok(P.precoEmpate(pl2.custo, pronto, semAlug) < x);
  // custo cresce com o preço
  assert.ok(P.fluxoPronto({ ...pronto, preco: 300000 }, ctx).custo > P.fluxoPronto({ ...pronto, preco: 280000 }, ctx).custo);
}

// nota de oportunidade
{
  const E = P.ESCALAS;
  assert.strictEqual(P.escala(-0.5, E.preco), 10); assert.strictEqual(P.escala(0, E.preco), 6); assert.strictEqual(P.escala(1, E.preco), 0);
  perto(P.escala(0.05, E.preco), 5, 1e-9); assert.strictEqual(P.escala(NaN, E.preco), null);
  for (const k of Object.keys(E)) for (let i = 1; i < E[k].length; i++) assert.ok(E[k][i][0] > E[k][i - 1][0] && E[k][i][1] <= E[k][i - 1][1], "escala " + k + " fora de ordem");
  const tudo10 = Object.keys(P.PESOS).map((id) => ({ id, nota: 10 }));
  assert.deepStrictEqual([P.notaOportunidade(tudo10).nota, P.notaOportunidade(tudo10).confianca, P.notaOportunidade(tudo10).rotulo], [100, 1, "Oportunidade rara"]);
  const parcial = P.notaOportunidade([{ id: "preco", nota: 8 }, { id: "bolso", nota: 6 }, { id: "metro", nota: null }, { id: "gosto", nota: null }]);
  assert.strictEqual(parcial.nota, Math.round((8 * 30 + 6 * 25) / 55 * 10)); perto(parcial.confianca, 55 / 80, 1e-9);
  assert.strictEqual(P.notaOportunidade([{ id: "gosto", nota: 10 }, { id: "preco", nota: null }]).rotulo, "Faltam dados");
  assert.strictEqual(P.notaOportunidade([]).nota, null);
  // peso zero tira o critério
  assert.strictEqual(P.notaOportunidade([{ id: "preco", nota: 0 }, { id: "bolso", nota: 10 }], { ...P.PESOS, preco: 0 }).nota, 100);
}

// cronograma e tolerância
{
  const c = P.cronograma("2026-12", "2027-08");
  assert.strictEqual(c.length, 4); assert.strictEqual(c[0].de, "2026-12"); assert.strictEqual(c[3].ate, "2027-08");
  c.forEach((x, i) => { assert.ok(P.mesesEntre(x.de, x.ate) >= 0); if (i) assert.strictEqual(x.de, c[i - 1].ate); });
  assert.deepStrictEqual(P.cronograma("2027-08", "2026-12"), []);
  assert.strictEqual(P.comTolerancia("2030-02-28"), "2030-08-27");
  assert.strictEqual(P.comTolerancia("x"), "");
}
assert.strictEqual(R.vigencia, "2027-01-04");
console.log("O plano confere.");
