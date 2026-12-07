/* Confere as contas dos indicadores do Banco Central (sem rede). node testes/indicadores.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

(async () => {
  const I = await import("../scripts/atualizar-indicadores.mjs");
  const quase = (a, b, tol = 1e-3) => assert.ok(Math.abs(a - b) < tol, `${a} ≠ ${b}`);

  assert.strictEqual(I.dataISO("01/10/2026"), "2026-10-01");
  // (1,001616 × 1,001196 × 1,001705 − 1) × 100
  quase(I.acumular(["0.1616", "0.1196", "0.1705"]), 0.4524, 1e-3);
  const meses = Array.from({ length: 12 }, (_, i) => ({ data: `01/${String(i + 1).padStart(2, "0")}/2026`, valor: "0.5" }));
  const a12 = I.acumulado12(meses);
  quase(a12.pct, (Math.pow(1.005, 12) - 1) * 100, 1e-3);
  assert.strictEqual(a12.ate, "2026-12"); assert.strictEqual(a12.meses, 12);
  assert.throws(() => I.acumulado12(meses.slice(0, 11)), /12 meses/);
  // histórico mensal das médias por modalidade: mês sem dado vira null, ordem garantida
  assert.deepStrictEqual(I.historico([{ data: "01/03/2024", valor: "60.5" }, { data: "01/01/2024", valor: "50" }, { data: "01/04/2024", valor: "x" }]), { inicio: "2024-01", anual: [50, null, 60.5] });
  assert.throws(() => I.historico([]), /vazia/);
  assert.deepStrictEqual(Object.values(I.SERIES_CREDITO).map((x) => x[0]).slice(0, 8), [20741, 20742, 20744, 20745, 20746, 20749, 22022, 22023]);
  assert.deepStrictEqual(I.ultimo([{ data: "01/10/2026", valor: "4.63" }]), { pct: 4.63, ate: "2026-10" });
  // Selic: a série traz dias futuros; vale o de hoje
  const selic = [{ data: "04/11/2026", valor: "14.00" }, { data: "05/12/2026", valor: "13.75" }, { data: "09/12/2026", valor: "13.50" }];
  assert.deepStrictEqual(I.selicHoje(selic, "2026-12-05"), { pct: 13.75, data: "2026-12-05" });

  // Bancos: fica só o mês mais novo, em ordem de posição
  const linhas = [
    { anoMes: "2026-09", Posicao: 1, InstituicaoFinanceira: "BCO VELHO S.A.", TaxaJurosAoAno: 9, TaxaJurosAoMes: 0.7, cnpj8: "1" },
    { anoMes: "2026-10", Posicao: 2, InstituicaoFinanceira: "BCO SANTANDER (BRASIL) S.A.", TaxaJurosAoAno: 14.98, TaxaJurosAoMes: 1.17, cnpj8: "90400888" },
    { anoMes: "2026-10", Posicao: 1, InstituicaoFinanceira: "CAIXA ECONOMICA FEDERAL", TaxaJurosAoAno: 10.94, TaxaJurosAoMes: 0.87, cnpj8: "00360305" }
  ];
  const b = I.bancosDoMes(linhas);
  assert.strictEqual(b.mes, "2026-10");
  assert.deepStrictEqual(b.lista.map((x) => x.banco), ["Caixa Economica Federal", "Banco Santander"]);
  assert.strictEqual(I.bancosDoMes([]), null);
  // Linha com taxa zero (banco sem contratos no mês) fica de fora
  assert.strictEqual(I.bancosDoMes([{ anoMes: "2026-10", Posicao: 1, InstituicaoFinanceira: "BCO RODOBENS S.A.", TaxaJurosAoAno: 0, TaxaJurosAoMes: 0, cnpj8: "9" }]), null);
  // Nomes: siglas de estado e de banco em maiúsculas
  assert.strictEqual(I.nomeBanco("BCO DO EST. DO PA S.A."), "Banco do Est. do PA");
  assert.strictEqual(I.nomeBanco("BCO DO ESTADO DO RS S.A."), "Banco do Estado do RS");
  assert.strictEqual(I.nomeBanco("APE POUPEX"), "APE Poupex");
  // Média do SFH com TR (referência): a Caixa; sem ela, a mediana
  assert.deepStrictEqual(I.mediaSfhTr({ "reguladas-tr": b }).pct, 10.94);
  const semCaixa = { mes: "2026-10", lista: [{ cnpj8: "1", ano: 11 }, { cnpj8: "2", ano: 12 }, { cnpj8: "3", ano: 13 }] };
  assert.strictEqual(I.mediaSfhTr({ "reguladas-tr": semCaixa }).pct, 12);
  assert.strictEqual(I.mediaSfhTr({ "reguladas-tr": { mes: "x", lista: [{ cnpj8: "00360305", ano: 45 }] } }), null, "valor absurdo é ignorado");

  // No app: o arquivo guardado muda as regras das contas; valor estranho volta ao padrão
  const guardado = { "mc-indicadores": JSON.stringify({ trAnual: { pct: 1.9706, ate: "2026-12" }, incc12m: { pct: 6.1, ate: "2026-11" }, mediaSfhTr: { pct: 7.87 }, jurosForaDoPrograma: { pct: 7.87 } }) };
  const ctx = { console, Promise, JSON, Math, Date, Number, Object, String, setTimeout: () => 0, fetch: () => new Promise(() => {}), CustomEvent: function () {},
    localStorage: { getItem: (k) => guardado[k] || null, setItem() {} }, navigator: { onLine: false },
    document: { readyState: "complete", addEventListener() {}, dispatchEvent() {} } };
  ctx.window = ctx;
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/dados.js"), "utf8"), ctx);
  const padraoJuros = ctx.Dados.REGRAS.taxaForaDoPrograma;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/indicadores.js"), "utf8"), ctx);
  quase(ctx.Dados.REGRAS.trAnual, 0.019706, 1e-9);
  quase(ctx.Dados.REGRAS.incc, 0.061, 1e-9);
  assert.strictEqual(ctx.Dados.REGRAS.taxaForaDoPrograma, padraoJuros, "a média dos bancos (com FGTS) não troca os juros de balcão");
  // Pedidos ao Olinda: espaço vira %20 (o Olinda lê "+" ao pé da letra) e o mês de corte vem certo
  assert.strictEqual(I.mesesAtras(4, new Date("2026-12-06T03:00:00Z")), "2026-08");
  assert.strictEqual(I.mesesAtras(12, new Date("2026-01-31T12:00:00Z")), "2025-01");
  const pedidos = I.pedidosOlinda("Financiamento imobiliário com taxas reguladas - Prefixado", "2026-08");
  assert.strictEqual(pedidos.length, 3);
  for (const u of pedidos) {
    assert.ok(!u.includes("+"), "não pode ter + na URL: " + u);
    assert.ok(u.startsWith("https://olinda.bcb.gov.br/olinda/servico/taxaJuros/versao/v2/odata/TaxasJurosMensalPorMes?$format=json&$top="), u);
    assert.ok(u.includes("$filter=Modalidade%20eq%20'Financiamento%20imobili%C3%A1rio%20com%20taxas%20reguladas%20-%20Prefixado'"), u);
  }
  assert.ok(pedidos[0].endsWith("%20and%20anoMes%20ge%20'2026-08'"), pedidos[0]);
  assert.ok(pedidos[1].endsWith("$orderby=anoMes%20desc"), pedidos[1]);

  console.log("Indicadores conferem.");
})().catch((e) => { console.error(e); process.exit(1); });
