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
// regras de 2027 (Resolução CCFGTS 1.171): juros menores até R$ 7.600 e até R$ 11.600
perto(C.taxaSugerida(6000, false, false, R), 0.075, 1e-9);
perto(C.taxaSugerida(6000, true, false, R), 0.07, 1e-9);
perto(C.taxaSugerida(7600, true, false, R), 0.07, 1e-9);
perto(C.taxaSugerida(7600.01, true, false, R), 0.0766, 1e-9);
perto(C.taxaSugerida(8000, false, false, R), 0.0816, 1e-9);
perto(C.taxaSugerida(11600, true, false, R), 0.09, 1e-9);
perto(C.taxaSugerida(11600.01, true, false, R), 0.10, 1e-9);
assert.strictEqual(C.faixa(3000, R).teto, 290000);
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

// método do banco
perto(C.efetivaDeNominal(0.12), 0.126825, 1e-6);
perto(C.nominalDeEfetiva(C.efetivaDeNominal(0.0816)), 0.0816, 1e-9);
perto(C.mipPorIdade(29, global.window.Dados.SEGUROS.mip), 0.000293, 1e-12);
perto(C.mipPorIdade(99, global.window.Dados.SEGUROS.mip), 0.005, 1e-12);
perto(R.trAnual, 0.02, 1e-12); perto(R.incc, 0.0675, 1e-12); perto(R.taxaForaDoPrograma, 0.1119, 1e-12);
perto(C.taxaSugerida(14000, true, false, R), 0.1119, 1e-12);
{
  const o = { sistema: "SAC", valor: 200000, anual: 0.08, meses: 360, trAnual: 0, mip: 0.0002, dfi: 0.00008, valorImovel: 250000, taxaAdm: 25 };
  const t = C.tabelaBanco(o);
  perto(t.linhas[0].parcela, 200000 / 360 + 200000 * 0.08 / 12 + 40 + 20 + 25, 0.01);
  perto(t.linhas[t.linhas.length - 1].saldo, 0, 0.01);
  for (const sis of ["SAC", "PRICE"]) {
    const f = C.financiavelBanco({ ...o, sistema: sis, parcelaMax: 2500 });
    perto(C.tabelaBanco({ ...o, sistema: sis, valor: f }).linhas[0].parcela, 2500, 0.01);
    for (const modo of ["prazo", "parcela"]) {
      const tr = C.tabelaBanco({ ...o, sistema: sis, trAnual: 0.02, modo });
      assert.strictEqual(tr.meses, 360); perto(tr.linhas[tr.linhas.length - 1].saldo, 0, 0.01);
      const ftr = C.financiavelBanco({ ...o, sistema: sis, parcelaMax: 2500, trAnual: 0.02 });
      perto(C.tabelaBanco({ ...o, sistema: sis, valor: ftr, trAnual: 0.02, modo }).linhas[0].parcela, 2500, 0.01);
    }
  }
  // sem tarifas e sem seguros, o CET é a taxa efetiva
  const s = C.tabelaBanco({ ...o, mip: 0, dfi: 0, taxaAdm: 0 });
  perto(C.cet(200000, 0, s.linhas.map((l) => l.parcela)).anual, C.efetivaDeNominal(0.08), 1e-6);
  assert.ok(C.cet(200000, 3000, t.linhas.map((l) => l.parcela)).anual > C.efetivaDeNominal(0.08));
  // amortização extra reduzindo prazo encurta; reduzindo parcela mantém o prazo
  assert.ok(C.tabelaBanco({ ...o, extra: 500, modo: "prazo" }).meses < 360);
  assert.strictEqual(C.tabelaBanco({ ...o, extra: 500, modo: "parcela" }).meses <= 360, true);
  // com TR: no SAC o saldo só cai; na Price pode subir no início, mas a parcela é recalculada e quita no prazo
  for (const modo of ["prazo", "parcela"]) {
    const sac = C.tabelaBanco({ ...o, trAnual: 0.03, modo });
    assert.ok(sac.linhas.every((l, k) => k === 0 || l.saldo <= sac.linhas[k - 1].saldo + 1e-6), "SAC " + modo);
    const pr = C.tabelaBanco({ ...o, sistema: "PRICE", trAnual: 0.03, modo });
    assert.strictEqual(pr.meses, 360); perto(pr.linhas[359].saldo, 0, 0.01);
    assert.ok(pr.linhas[1].parcela >= pr.linhas[0].parcela, "Price com TR: parcela acompanha a correção");
  }
}

// máscara de moeda
for (const [ent, sai] of [["6000000", "6.000.000"], ["6.000.0001", "60.000.001"], ["1234,5", "1.234,5"], ["1234,567", "1.234,56"], [",5", "0,5"], ["00012", "12"], ["R$ 280.000,00", "280.000,00"], ["abc", ""], ["1,2,3", "1,23"], ["", ""]])
  assert.strictEqual(C.moedaDigitando(ent), sai, ent);
const lerBR = (v) => { let s = String(v).replace(/[^\d,.-]/g, ""); if (s.includes(",")) s = s.replace(/\./g, "").replace(",", "."); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ""); return parseFloat(s) || 0; };
assert.strictEqual(C.moedaExibir("280000", lerBR), "280.000,00");
assert.strictEqual(C.moedaExibir("1234.56", lerBR), "1.234,56");
assert.strictEqual(C.moedaExibir("6.000.000", lerBR), "6.000.000,00");
assert.strictEqual(C.moedaExibir("1234,5", lerBR), "1.234,50");
assert.strictEqual(C.moedaExibir("0", lerBR), "0,00");
assert.strictEqual(C.moedaExibir("", lerBR), "");
// o formato digitado é lido de volta pelo mesmo valor
assert.strictEqual(lerBR(C.moedaDigitando("6000000,5")), 6000000.5);
// reforma: totais, próxima etapa e ordem
{
  const ler = (v) => parseFloat(String(v || "0").replace(/\./g, "").replace(",", ".")) || 0;
  const r = C.reformaResumo([
    { id: "art", depende: [], s: "feito", orcado: "1.500,00", pago: "1.500,00" },
    { id: "retirada", depende: ["art"], s: "na", orcado: "3.000,00" },
    { id: "imper", depende: ["retirada"], s: "feito", orcado: "2.000,00", pago: "2.200,00" },
    { id: "teto", depende: ["art"], s: "", orcado: "4.000,00" },
    { id: "pisos", depende: ["teto", "imper"], s: "andamento", orcado: "10.000,00", pago: "5.000,00" }
  ], ler);
  assert.strictEqual(r.total, 4); assert.strictEqual(r.feitas, 2);
  assert.strictEqual(r.orcado, 17500); assert.strictEqual(r.pago, 8700); assert.strictEqual(r.aPagar, 8800);
  assert.strictEqual(r.proxima.id, "teto");
  assert.deepStrictEqual(r.foraDeOrdem, [{ id: "pisos", antes: ["teto"] }], "piso começou antes do forro; etapa dispensada não conta");
  assert.strictEqual(C.reformaResumo([{ id: "a", s: "feito", orcado: "100", pago: "150" }], ler).acimaDoOrcado, true);
}
// juros abusivos: taxa implícita, comparação com a média do BC e quanto se paga a mais
{
  const pmt = (v, i, k) => v * i / (1 - Math.pow(1 + i, -k));
  const r = C.jurosAbusivos({ valor: 10000, parcelas: 24, parcela: pmt(10000, 0.04, 24), media: 0.02 });
  assert.ok(Math.abs(r.mensal - 0.04) < 1e-6, "taxa implícita de 4% ao mês");
  assert.ok(Math.abs(r.anual - (Math.pow(1.04, 12) - 1)) < 1e-6);
  assert.ok(Math.abs(r.razao - 2) < 1e-4); assert.strictEqual(r.classe, "abusiva");
  assert.ok(Math.abs(r.parcelaMedia - pmt(10000, 0.02, 24)) < 1e-6);
  assert.ok(Math.abs(r.excesso - (pmt(10000, 0.04, 24) - pmt(10000, 0.02, 24)) * 24) < 1e-4);
  const faixa = (i) => C.jurosAbusivos({ valor: 5000, parcelas: 12, parcela: pmt(5000, i, 12), media: 0.02 }).classe;
  assert.strictEqual(faixa(0.018), "vantajosa"); assert.strictEqual(faixa(0.023), "media");
  assert.strictEqual(faixa(0.029), "acima"); assert.strictEqual(faixa(0.031), "abusiva");
  // contrato diz 2% ao mês, mas a parcela embute 2,5%: custo escondido (tarifas, seguros)
  const e = C.jurosAbusivos({ valor: 5000, parcelas: 12, parcela: pmt(5000, 0.025, 12), informada: 0.02 });
  assert.ok(Math.abs(e.escondido - 0.005) < 1e-6); assert.strictEqual(e.razao, null);
  assert.strictEqual(C.jurosAbusivos({ valor: 5000, parcelas: 12, parcela: pmt(5000, 0.02, 12), informada: 0.02 }).escondido, null);
  assert.strictEqual(C.jurosAbusivos({ valor: 0, parcelas: 12, parcela: 100 }), null);
  assert.strictEqual(C.jurosAbusivos({ valor: 1200, parcelas: 12, parcela: 100 }).mensal, 0, "sem juros");
  // IOF e TAC financiados: a taxa dos juros é sobre o valor financiado; o CET, sobre o que foi liberado
  const t = C.jurosAbusivos({ valor: 9500, iof: 300, tac: 200, parcelas: 24, parcela: pmt(10000, 0.03, 24), media: 0.03 });
  assert.strictEqual(t.financiado, 10000); assert.ok(Math.abs(t.mensal - 0.03) < 1e-6); assert.ok(t.cetMensal > 0.034);
  assert.strictEqual(t.classe, "vantajosa"); assert.ok(t.excesso < 1e-6);
  // 1ª parcela no ato: é pagamento à vista
  const pAnt = pmt(10000, 0.02, 12) / 1.02;
  const v0 = C.jurosAbusivos({ valor: 10000, parcelas: 12, parcela: pAnt, primeiraNoAto: true, media: 0.02 });
  assert.ok(Math.abs(v0.mensal - 0.02) < 1e-6); assert.ok(Math.abs(v0.parcelaMedia - pAnt) < 1e-6);
}
// mês de referência e média do mês
assert.strictEqual(C.mesRef("3/2024"), "2024-03"); assert.strictEqual(C.mesRef("2024-11"), "2024-11"); assert.strictEqual(C.mesRef("13/2024"), null); assert.strictEqual(C.mesRef(""), null);
{
  const s = { inicio: "2024-01", anual: [50, null, 60, 70] };
  assert.deepStrictEqual(C.mediaDoMes(s, "2024-03"), { anual: 60, mes: "2024-03", aproximado: false });
  assert.deepStrictEqual(C.mediaDoMes(s, "2024-02"), { anual: 50, mes: "2024-01", aproximado: true });
  assert.deepStrictEqual(C.mediaDoMes(s, "2025-06"), { anual: 70, mes: "2024-04", aproximado: true });
  assert.deepStrictEqual(C.mediaDoMes(s), { anual: 70, mes: "2024-04", aproximado: false });
  assert.strictEqual(C.mediaDoMes(s, "2023-12"), null);
}
console.log("Todas as contas conferem.");
