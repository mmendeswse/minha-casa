/* Confere a sincronização sem rede: código da conta, criptografia e junção de três vias. node testes/sync.test.js */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

// Navegador de mentira: só o que o sync.js usa ao carregar.
const armazenado = {};
const ctx = {
  console, crypto: globalThis.crypto, TextEncoder, TextDecoder, Blob, Response, CompressionStream, DecompressionStream,
  btoa, atob, escape, unescape, encodeURIComponent, decodeURIComponent, setTimeout, clearTimeout, Promise, Uint8Array, JSON, Math, Date, Map, Set, Object, Array, String, Number, Error,
  setInterval: () => 0,
  navigator: { onLine: true, userAgent: "Node" },
  location: { href: "https://exemplo.github.io/minha-casa/index.html#inicio", hash: "#inicio" },
  localStorage: { getItem: (k) => (k in armazenado ? armazenado[k] : null), setItem: (k, v) => { armazenado[k] = String(v); }, removeItem: (k) => { delete armazenado[k]; } },
  document: { addEventListener() {}, getElementById: () => null, activeElement: null },
  addEventListener() {},
  UI: { esc: (v) => String(v ?? ""), card: () => "", alertas: () => "", modal: () => ({}), aviso() {}, fechar() {}, copiar() {} },
  Migracao: { VERSAO: 3 }
};
ctx.window = ctx; ctx.globalThis = ctx;
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, "../js/sync.js"), "utf8"), ctx);
const T = ctx.Sync._t;

(async () => {
  // Código da conta: ida e volta; texto qualquer não é código
  const conta = { o: "maria", r: "minha-casa-dados", t: "github_pat_ABC_123", k: "a".repeat(43), c: "conta1" };
  const cod = T.codigoDe(conta);
  assert.ok(cod.startsWith("MCASA1."));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T.lerCodigo("  " + cod + "\n"))), conta);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T.lerCodigo("https://x/#sync=" + cod))), conta, "lê o código dentro do link");
  assert.strictEqual(T.lerCodigo("MC1.abc"), null, "código do Meu Controle não serve aqui");
  assert.strictEqual(T.lerCodigo("nada"), null);

  // Criptografia: ida e volta; chave errada falha
  const chave = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const outra = Buffer.from(crypto.getRandomValues(new Uint8Array(32))).toString("base64url");
  const dados = { perfil: { renda: "6.500,00" }, imoveis: [{ id: "i1", nome: "Apto Vila Mariana ção" }] };
  const env = await T.cifrar(dados, chave);
  assert.strictEqual(env.app, "minha-casa");
  assert.ok(!JSON.stringify(env).includes("Vila"), "nada legível no arquivo");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(await T.decifrar(env, chave))), dados);
  await assert.rejects(T.decifrar(env, outra), (e) => e.tipo === "chave");
  const bytes = new Uint8Array([1, 2, 3, 250, 0, 9]);
  const cif = await T.cifrarBytes(bytes, chave);
  assert.strictEqual(cif.length, 12 + bytes.length + 16, "IV + conteúdo + etiqueta");
  assert.deepStrictEqual([...(await T.decifrarBytes(cif, chave))], [...bytes]);
  await assert.rejects(T.decifrarBytes(cif, outra), (e) => e.tipo === "chave");

  // Junção de três vias
  const j = (b, l, r) => JSON.parse(JSON.stringify(T.juntar(b, l, r)));
  const base = { perfil: { renda: "5000", idade: "30" }, imoveis: [{ id: "a", nome: "A", preco: "100" }, { id: "b", nome: "B" }] };
  const clone = (x) => JSON.parse(JSON.stringify(x));
  // só a nuvem mudou
  let l = clone(base), r = clone(base); r.perfil.renda = "6000";
  assert.strictEqual(j(base, l, r).perfil.renda, "6000");
  // cada lado mudou um campo diferente: ficam os dois
  l = clone(base); r = clone(base); l.perfil.idade = "31"; r.perfil.renda = "6000";
  assert.deepStrictEqual(j(base, l, r).perfil, { renda: "6000", idade: "31" });
  // o mesmo campo nos dois: vale o deste aparelho
  l = clone(base); r = clone(base); l.perfil.renda = "7000"; r.perfil.renda = "6000";
  assert.strictEqual(j(base, l, r).perfil.renda, "7000");
  // imóveis novos dos dois lados: ficam todos, sem repetir
  l = clone(base); r = clone(base); l.imoveis.push({ id: "c", nome: "C" }); r.imoveis.push({ id: "d", nome: "D" });
  assert.deepStrictEqual(j(base, l, r).imoveis.map((x) => x.id), ["a", "b", "c", "d"]);
  // apagado lá e intocado aqui: some
  l = clone(base); r = clone(base); r.imoveis = r.imoveis.filter((x) => x.id !== "b");
  assert.deepStrictEqual(j(base, l, r).imoveis.map((x) => x.id), ["a"]);
  // apagado aqui e editado lá: a edição não se perde
  l = clone(base); r = clone(base); l.imoveis = l.imoveis.filter((x) => x.id !== "a"); r.imoveis[0].preco = "120";
  assert.deepStrictEqual(j(base, l, r).imoveis.find((x) => x.id === "a").preco, "120");
  // primeira junção (sem base): campo vazio aqui não apaga o preenchido lá
  assert.strictEqual(j(undefined, { perfil: { renda: "", idade: "30" } }, { perfil: { renda: "6000", idade: "" } }).perfil.renda, "6000");
  assert.strictEqual(j(undefined, { perfil: { renda: "", idade: "30" } }, { perfil: { renda: "6000", idade: "" } }).perfil.idade, "30");
  // versão 5: depósitos, agenda, simulações e acompanhamento da obra dos dois aparelhos se juntam
  const jd = (b, l, r) => JSON.parse(JSON.stringify(T.juntarDados(b, l, r)));
  const v5 = { perfil: { dinheiro: "10.000,00", guarda: "1.000,00" }, plano: { compra: "2027-09", aportes: [{ id: "d1", data: "2026-12-05", valor: 1000 }], passos: {}, pesos: {} },
    agenda: [{ id: "g1", data: "2027-01-09", titulo: "Visita" }], simulacoes: [], planta: { i1: { fluxo: { preco: "290.000,00" }, medicoes: [{ id: "m1", mes: "2027-10", pct: "8" }], pagamentos: [] } } };
  l = clone(v5); r = clone(v5);
  l.plano.aportes.push({ id: "d2", data: "2026-12-20", valor: 500 }); l.perfil.dinheiro = "10.500,00"; l.agenda[0].feito = "2027-01-09"; l.planta.i1.medicoes.push({ id: "m2", mes: "2027-11", pct: "11" });
  r.plano.aportes.push({ id: "d3", data: "2026-12-21", valor: 300.5 }); r.perfil.dinheiro = "10.300,50"; r.agenda.push({ id: "g2", data: "2027-02-01", titulo: "Banco" }); r.simulacoes.push({ id: "s1", banco: "Caixa" });
  r.planta.i1.pagamentos.push({ id: "p1", valor: "900,00" }); r.plano.passos.nome = { s: 1, em: "2026-12-21" };
  let v = jd(v5, l, r);
  assert.deepStrictEqual(v.plano.aportes.map((x) => x.id), ["d1", "d2", "d3"]);
  assert.strictEqual(v.perfil.dinheiro, "10.800,50", "os dois depósitos entram no dinheiro do perfil");
  assert.deepStrictEqual(v.agenda.map((x) => x.id), ["g1", "g2"]); assert.strictEqual(v.agenda[0].feito, "2027-01-09");
  assert.deepStrictEqual([v.simulacoes.length, v.planta.i1.medicoes.length, v.planta.i1.pagamentos.length, v.plano.passos.nome.s], [1, 2, 1, 1]);
  // só o outro aparelho registrou: vale o valor dele, sem somar de novo
  l = clone(v5); r = clone(v5); r.plano.aportes.push({ id: "d3", data: "2026-12-21", valor: 300 }); r.perfil.dinheiro = "10.300,00";
  v = jd(v5, l, r); assert.strictEqual(v.perfil.dinheiro, "10.300,00"); assert.strictEqual(v.plano.aportes.length, 2);
  // e de novo, já com a base igual: nada muda
  assert.strictEqual(jd(v, clone(v), clone(v)).perfil.dinheiro, "10.300,00");
  // sem base (primeira junção) o dinheiro não é somado
  assert.strictEqual(jd(undefined, l, r).perfil.dinheiro, "10.000,00");
  // dados da versão 4 na nuvem não apagam os blocos novos daqui
  v = jd({ versao: 4, perfil: { renda: "5000" } }, { versao: 5, perfil: { renda: "5000" }, plano: { compra: "2027-09" }, agenda: [] }, { versao: 4, perfil: { renda: "5200" } });
  assert.deepStrictEqual([v.versao, v.perfil.renda, v.plano.compra], [5, "5200", "2027-09"]);

  // o que é só deste aparelho não vai para a nuvem
  assert.deepStrictEqual(JSON.parse(JSON.stringify(T.paraNuvem({ meta: { ultimoBackup: { em: "x" }, criado: "y" }, perfil: {} }))), { meta: { criado: "y" }, perfil: {} });
  console.log("Sincronização confere.");
})().catch((e) => { console.error(e); process.exit(1); });
