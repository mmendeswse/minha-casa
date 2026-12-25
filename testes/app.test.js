/* Confere se o app instalado está completo: node testes/app.test.js
   (arquivos no service worker, versões iguais, ligações entre telas, manifesto e textos de ajuda) */
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const raiz = path.join(__dirname, "..");
const ler = (f) => fs.readFileSync(path.join(raiz, f), "utf8");
const existe = (f) => fs.existsSync(path.join(raiz, f));

const index = ler("index.html"), sw = ler("sw.js");
const scripts = [...index.matchAll(/<script src="([^"]+)"/g)].map((m) => m[1]);
const lista = [...sw.match(/const ARQUIVOS = \[([\s\S]*?)\];/)[1].matchAll(/"\.\/([^"]*)"/g)].map((m) => m[1]);

// tudo o que a página usa está guardado para abrir sem internet, e tudo o que está na lista existe
scripts.forEach((s) => { assert.ok(existe(s), "não existe: " + s); assert.ok(lista.includes(s), "falta no sw.js: " + s); });
[...index.matchAll(/<link [^>]*href="([^"]+)"/g)].map((m) => m[1]).filter((h) => !/^https?:/.test(h)).forEach((h) => { assert.ok(existe(h), "não existe: " + h); assert.ok(lista.includes(h), "falta no sw.js: " + h); });
lista.filter(Boolean).forEach((f) => assert.ok(existe(f), "está no sw.js e não existe: " + f));
assert.strictEqual(new Set(lista).size, lista.length, "arquivo repetido no sw.js");
["js", "js/paginas"].forEach((p) => fs.readdirSync(path.join(raiz, p)).filter((f) => f.endsWith(".js")).forEach((f) => assert.ok(scripts.includes(p + "/" + f), "não está no index.html: " + p + "/" + f)));
[...ler("css/style.css").matchAll(/url\(["']?\.\.\/([^"')]+)/g)].forEach((m) => assert.ok(existe(m[1]) && lista.includes(m[1]), "arquivo do CSS fora do sw.js: " + m[1]));
// o app precisa vir por último: ele desenha a primeira tela
assert.strictEqual(scripts[scripts.length - 1], "js/app.js");

// a versão mostrada em Ajustes é a do cache
const v = sw.match(/const CACHE = "minha-casa-v(\d+)"/)[1];
assert.strictEqual(ler("js/pwa.js").match(/VERSAO_APP = "(\d+)"/)[1], v, "VERSAO_APP (js/pwa.js) e CACHE (sw.js) precisam ser iguais");

// manifesto: ícones, atalhos e telas existem
const man = JSON.parse(ler("manifest.json"));
[...man.icons, ...(man.screenshots || []), ...man.shortcuts.flatMap((a) => a.icons || [])].forEach((i) => assert.ok(existe(i.src), "não existe: " + i.src));
(man.screenshots || []).concat(man.icons).filter((i) => i.type === "image/png").forEach((i) => {
  const b = fs.readFileSync(path.join(raiz, i.src)); // largura e altura ficam nos bytes 16 a 23 do PNG
  if (/^\d+x\d+$/.test(i.sizes)) assert.strictEqual(`${b.readUInt32BE(16)}x${b.readUInt32BE(20)}`, i.sizes, "tamanho errado em " + i.src);
});
assert.ok(sw.includes('endsWith("/receber")') && /receber$/.test(man.share_target.action), "o Compartilhar aponta para onde o service worker escuta");

// toda ligação #pagina leva a uma tela que existe
const codigo = scripts.map((s) => [s, ler(s)]), telas = new Set(codigo.flatMap(([, t]) => [...t.matchAll(/window\.Paginas\.(\w+) = /g)].map((m) => m[1])));
assert.ok(telas.size >= 25, "telas encontradas: " + telas.size);
codigo.concat([["index.html", index], ["manifest.json", ler("manifest.json")]]).forEach(([f, t]) => {
  [...t.matchAll(/(?:href="|index\.html|hash = "|replace\(")#([a-z]+)/g)].map((m) => m[1]).filter((p) => !["principal", "sync"].includes(p)).forEach((p) => assert.ok(telas.has(p), `${f} aponta para #${p}, que não existe`));
});
// páginas das áreas existem
const app = ler("js/app.js"), areas = app.slice(app.indexOf("const AREAS"), app.indexOf("const LEADS"));
[...areas.matchAll(/\["([a-z]+)", "[^"]+", [01]/g)].forEach((m) => assert.ok(telas.has(m[1]), "área sem tela: " + m[1]));

// fontes citadas nas telas existem em dados.js
global.window = global;
require("../js/dados.js");
const F = global.Dados.F;
codigo.forEach(([f, t]) => [...t.matchAll(/fontes\(((?:"\w+"(?:, )?)+)\)/g)].forEach((m) => m[1].match(/\w+/g).forEach((k) => assert.ok(F[k], `${f} cita a fonte ${k}, que não está em dados.js`))));
Object.entries(F).forEach(([k, x]) => assert.ok(x[0] && /^https:\/\//.test(x[1]), "fonte incompleta: " + k));

// glossário: ids sem repetição e textos completos
require("../js/glossario.js");
const G = global.Glossario, termos = G.TERMOS || G.lista || [];
assert.ok(termos.length >= 60, "termos do glossário: " + termos.length);
assert.strictEqual(new Set(termos.map((x) => x.id)).size, termos.length, "termo repetido");
console.log(`O app está completo (versão ${v}, ${telas.size} telas, ${termos.length} termos).`);
