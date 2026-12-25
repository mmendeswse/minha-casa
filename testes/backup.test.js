/* Confere o .zip do backup e a migração dos dados: node testes/backup.test.js */
const assert = require("assert");
const Z = require("../js/zip.js");
const M = require("../js/migracao.js");

(async () => {
  // CRC-32 conhecido ("123456789" = cbf43926)
  assert.strictEqual(Z.crc32(new TextEncoder().encode("123456789")).toString(16), "cbf43926");
  // CRC em partes = CRC inteiro
  const grande = new Uint8Array(9e6).map((_, i) => (i * 31) & 255);
  assert.strictEqual(await Z.crcBlob(new Blob([grande])), Z.crc32(grande));

  // Ida e volta: texto, bytes e Blob, com nomes acentuados
  const foto = new Blob([new Uint8Array([255, 216, 255, 224, 1, 2, 3])], { type: "image/jpeg" });
  const partes = await Z.criar([
    { nome: "dados.json", dados: JSON.stringify({ a: "ação" }) },
    { nome: "anexos/apto-vila/negociação/foto.jpg", dados: foto, data: new Date(2026, 10, 30, 12, 0) },
    { nome: "grande.bin", dados: grande }
  ]);
  const zip = new Blob(partes);
  const lido = await Z.ler(zip);
  assert.deepStrictEqual(lido.map((e) => e.nome), ["dados.json", "anexos/apto-vila/negociação/foto.jpg", "grande.bin"]);
  assert.strictEqual(JSON.parse(await lido[0].blob.text()).a, "ação");
  assert.deepStrictEqual([...new Uint8Array(await lido[1].blob.arrayBuffer())], [255, 216, 255, 224, 1, 2, 3]);
  assert.strictEqual(lido[2].tamanho, grande.length);
  assert.strictEqual(await Z.crcBlob(lido[2].blob), lido[2].crc);
  // Arquivo que não é zip
  await assert.rejects(Z.ler(new Blob(["não é zip"])));

  // Migração v1 -> v2: nada se perde e cria meta
  const v1 = { versao: 1, perfil: { renda: "6000" }, imoveis: [{ id: "i1", nome: "Apto", pros: ["metrô"] }], checks: { i1: { d1: { s: "ok" } } } };
  const m = M.migrar(v1);
  assert.strictEqual(m.de, 1); assert.strictEqual(m.para, M.VERSAO); assert.strictEqual(m.estado.versao, M.VERSAO);
  assert.strictEqual(m.estado.perfil.renda, "6000");
  assert.deepStrictEqual(m.estado.imoveis, v1.imoveis);
  assert.deepStrictEqual(m.estado.checks, v1.checks);
  assert.ok(Array.isArray(m.estado.meta.migracoes) && m.estado.meta.migracoes.length === M.VERSAO - 1);
  assert.deepStrictEqual(m.estado.mapa, {}, "v3 cria o bloco do mapa");
  // Migração v2 -> v3: mantém tudo e cria o mapa; um mapa que já exista não é apagado
  const v2 = { versao: 2, meta: { migracoes: [{ de: 1, para: 2 }] }, perfil: { renda: "7000" }, imoveis: [{ id: "i2", nome: "Casa", lat: -23.5, lon: -46.6 }] };
  const m2 = M.migrar(v2);
  assert.strictEqual(m2.de, 2); assert.strictEqual(m2.passos, M.VERSAO - 2);
  assert.strictEqual(m2.estado.perfil.renda, "7000");
  assert.deepStrictEqual(m2.estado.imoveis, v2.imoveis);
  assert.deepStrictEqual(m2.estado.mapa, {});
  assert.strictEqual(m2.estado.meta.migracoes.length, 1 + m2.passos);
  // Migração v3 -> v4: cria o bloco da reforma e não mexe no resto; reforma existente não é apagada
  const v3 = { versao: 3, perfil: { renda: "8000" }, imoveis: [{ id: "i3", nome: "Apto" }], mapa: { raio: 3 }, vistoria: { i3: { itens: { vt1: { s: "ok" } } } } };
  const m3 = M.migrar(v3);
  assert.deepStrictEqual(m3.estado.reforma, {}); assert.deepStrictEqual(m3.estado.mapa, { raio: 3 });
  assert.deepStrictEqual(m3.estado.vistoria, v3.vistoria); assert.strictEqual(m3.estado.perfil.renda, "8000");
  assert.deepStrictEqual(M.migrar({ versao: 3, imoveis: [], reforma: { i3: { etapas: { art: { s: "feito" } } } } }).estado.reforma, { i3: { etapas: { art: { s: "feito" } } } });
  assert.deepStrictEqual(M.migrar({ versao: 2, imoveis: [], mapa: { lat: 1, raio: 5 } }).estado.mapa, { lat: 1, raio: 5 });
  // Migração v4 -> v5: cria plano, agenda, simulações e planta; o que já existia fica igual
  const v4 = { versao: 4, perfil: { renda: "9000", dinheiro: "25.000,00" }, imoveis: [{ id: "i4", nome: "Apto", historico: [{ d: "2026-12-01", t: "Visita" }] }], construtoras: [{ id: "c1", nome: "X" }], calc: { planta: { preco: "300.000,00" } }, checks: { i4: { d1: { s: "ok" } } }, docs: { i4: { a: 1 } } };
  const m4 = M.migrar(v4);
  assert.deepStrictEqual([m4.estado.plano, m4.estado.planta, m4.estado.agenda, m4.estado.simulacoes], [{}, {}, [], []]);
  ["perfil", "imoveis", "construtoras", "calc", "checks", "docs"].forEach((k) => assert.deepStrictEqual(m4.estado[k], v4[k], k + " não muda"));
  // o que já houver nos blocos novos fica
  const meio = M.migrar({ versao: 4, imoveis: [], plano: { compra: "2027-09" }, agenda: [{ id: "g1" }], simulacoes: [{ id: "s1" }], planta: { i4: { fluxo: {} } } }).estado;
  assert.deepStrictEqual([meio.plano, meio.agenda, meio.simulacoes, meio.planta], [{ compra: "2027-09" }, [{ id: "g1" }], [{ id: "s1" }], { i4: { fluxo: {} } }]);
  assert.strictEqual(v1.versao, 1, "o original não é alterado");
  // Sem versão = v1; versão atual não muda; versão futura é recusada
  assert.strictEqual(M.migrar({ imoveis: [] }).de, 1);
  assert.strictEqual(M.migrar(m.estado).passos, 0);
  assert.throws(() => M.migrar({ versao: M.VERSAO + 1, imoveis: [] }));
  console.log("Backup e migração conferem.");
})().catch((e) => { console.error(e); process.exit(1); });
