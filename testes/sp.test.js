/* Confere os preços e estações de São Paulo com os arquivos reais de dados/sp: node testes/sp.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const SP = require("../js/sp.js");
const G = require("../js/geo.js");
const pasta = path.join(__dirname, "..", "dados", "sp");
SP._fonte((nome) => new Promise((ok, erro) => fs.readFile(path.join(pasta, nome), "utf8", (e, t) => (e ? erro(e) : ok(JSON.parse(t))))));
const num = (v) => (typeof v === "number" ? v : parseFloat(String(v || "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0);
const perto = (a, b, folga, m = "") => assert.ok(Math.abs(a - b) <= folga, `${a} difere de ${b} ${m}`);

(async () => {
  // endereços escritos de jeitos diferentes viram a mesma chave
  assert.strictEqual(G.nucleo("R CEL DIOGO"), G.nucleo("Rua Coronel Diogo"));
  assert.deepStrictEqual([G.endereco("R. Dr. Zuquim 720").num, G.endereco("Av. Santo Amaro, 5860 - Santo Amaro").num, G.endereco("Avenida Paulista").num], ["720", "5860", ""]);
  perto(G.metros([-23.5505, -46.6333], [-23.5614, -46.6559]), 2603, 5);

  const R = await SP.resumo(), P = await SP.planta(), E = await SP.estacoes();
  // o arquivo faz sentido
  assert.ok(R.planta.n > 5000 && R.planta.v > 150000 && R.planta.v < 600000, "mediana na planta fora do esperado");
  assert.ok(R.prontos.n > 20000 && R.prontos.m2 > 2000 && R.prontos.m2 < 15000);
  assert.ok(P.lista.length > 200 && P.lista.every((i) => i.n >= 5 && i.q1 <= i.v && i.v <= i.q3), "faixas fora de ordem");
  assert.ok(P.lista.filter((i) => i.lat !== null).length / P.lista.length > 0.8, "poucos endereços no mapa");
  assert.ok(P.lista.every((i) => i.lat === null || (i.lat > -24.05 && i.lat < -23.3 && i.lon > -46.9 && i.lon < -46.3)), "endereço fora da cidade");
  assert.ok(P.distritos.length > 30 && P.distritos.every((d) => P.nomes.includes(d[0])));
  assert.ok(E.lista.length > 150 && E.lista.every((e) => e.linhas.every((l) => E.linhas[l])), "estação sem linha conhecida");

  // metrô mais perto
  const m = await SP.metroPerto(-23.5561, -46.6625); // avenida Paulista com a Consolação
  assert.ok(m.aberta.m < 700, "a Paulista tem metrô perto: " + m.aberta.e.nome + " " + m.aberta.m);

  // mesmo endereço na planta: compara com quem comprou ali
  const i = P.lista.find((x) => x.num && x.n12 >= 20 && x.nucleo);
  const a = await SP.referencia({ situacao: "planta", preco: i.v * 0.9, endereco: i.endereco, quartos: "2" }, num);
  assert.strictEqual(a.nivel, "endereco"); assert.strictEqual(a.ref, i.v); perto(a.difere, -0.1, 1e-6); assert.strictEqual(a.confianca, "alta");
  // prédio pronto conhecido
  const c3 = fs.readdirSync(path.join(pasta, "precos"))[5].replace(".json", ""), d = await SP.cep3(c3), p = d.pred.find((x) => x[3] >= 6);
  const b = await SP.referencia({ situacao: "usado", preco: p[4], endereco: `${p[0]}, ${p[1]}`, cep: p[2] }, num);
  assert.strictEqual(b.nivel, "predio"); perto(b.difere, 0, 1e-9);
  const bi = await SP.referencia({ situacao: "usado", preco: p[5] * 50, endereco: `${p[0]}, ${p[1]}`, cep: p[2], areaIptu: "50" }, num);
  perto(bi.ref, p[5] * 50, 1, "com a área do IPTU, compara por m²");
  // só o bairro e a área: estimativa pelo m² anunciado na região
  const e = await SP.referencia({ situacao: "usado", preco: 350000, bairro: "Tatuapé", area: "45", quartos: "2" }, num);
  assert.ok(e && e.nivel === "regiao" && e.ref > 200000 && e.ref < 1200000, JSON.stringify(e && [e.nivel, e.ref]));
  // na planta sem endereço conhecido: preço típico do distrito
  const f = await SP.referencia({ situacao: "planta", preco: 300000, bairro: "Itaquera" }, num);
  assert.ok(f && f.nivel === "distrito" && f.distrito[0] === "Itaquera");
  // fora da capital não inventa comparação
  assert.strictEqual(await SP.referencia({ situacao: "usado", preco: 300000, endereco: "Rua X, 10, Guarulhos - SP" }, num), null);
  assert.strictEqual(await SP.referencia({ situacao: "usado", preco: 300000, endereco: "Rua X, 10", cep: "07010-000" }, num), null);
  console.log("Preços e estações de São Paulo conferem.");
})().catch((e) => { console.error(e); process.exit(1); });
