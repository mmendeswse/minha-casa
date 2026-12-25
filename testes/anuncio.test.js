/* Confere a leitura de anúncios colados ou compartilhados: node testes/anuncio.test.js */
const assert = require("assert");
const A = require("../js/anuncio.js");
const BAIRROS = ["Vila Mariana", "Mariana", "Barra Funda", "Saúde", "Butantã", "Jardim São Paulo", "Itaquera", "Vila Prudente", "Santo Amaro", "Tatuapé"];
const tem = (r, o, m) => { for (const k of Object.keys(o)) assert.deepStrictEqual(r[k], o[k], `${m}: ${k} = ${JSON.stringify(r[k])}, esperado ${JSON.stringify(o[k])}`); };

// valores
for (const [t, s, v] of [["350.000", "", 350000], ["350", "mil", 350000], ["1,2", "milhão", 1200000], ["1.234,56", "", 1234.56], ["289.900,00", "", 289900], ["420", "", 420]]) assert.strictEqual(A.valor(t, s), v, t + s);

// texto do ZAP copiado
tem(A.ler(`Apartamento com 2 Quartos à venda, 45m² - Vila Mariana
R$ 389.000
Condomínio R$ 520 • IPTU R$ 95/mês
2 quartos • 1 banheiro • 1 vaga
Rua Domingos de Morais, 1200 - Vila Mariana, São Paulo - SP
https://www.zapimoveis.com.br/imovel/venda-apartamento-2-quartos-vila-mariana-zona-sul-sao-paulo-sp-45m2-id-2659473/`, BAIRROS),
{ preco: 389000, area: 45, quartos: 2, banheiros: 1, vagas: 1, condominio: 520, iptu: 1140, endereco: "Rua Domingos de Morais, 1200", bairro: "Vila Mariana", portal: "ZAP Imóveis", situacao: "usado", tipo: "apto", nome: "Apto 2 quartos 45 m², Vila Mariana" }, "ZAP");

// só o link (compartilhado pelo app do portal): o próprio endereço descreve o imóvel
tem(A.ler("Olha esse imóvel que encontrei https://www.vivareal.com.br/imovel/apartamento-3-quartos-barra-funda-zona-oeste-sao-paulo-com-garagem-68m2-venda-RS620000-id-2701/", BAIRROS),
  { area: 68, quartos: 3, bairro: "Barra Funda", portal: "Viva Real", vagas: 1 }, "link do Viva Real");

// mensagem de corretor, na planta
tem(A.ler(`🏢 LANÇAMENTO Minha Casa Minha Vida!
Studios e aptos de 1 e 2 dorms, 34 m² privativos
A partir de R$ 264 mil, entrada em até 60x, ato de R$ 1.000
Renda a partir de R$ 3.500 | subsídio de até R$ 55 mil
Av. Santo Amaro, 5860 - Santo Amaro
Entrega: dezembro/2029
Construtora Cury`, BAIRROS),
{ preco: 264000, area: 34, quartos: 2, situacao: "planta", entrega: "2029-12", mcmv: true, construtoraNome: "Cury", bairro: "Santo Amaro", endereco: "Av. Santo Amaro, 5860" }, "corretor");

// rua com preposição, seguida do bairro e da cidade
tem(A.ler("2 quartos, 42 m² úteis\nR$ 289.000\nRua do Oratório, 1500 - Vila Prudente, São Paulo - SP", BAIRROS), { endereco: "Rua do Oratório, 1500", bairro: "Vila Prudente", preco: 289000, area: 42 }, "rua com preposição");
tem(A.ler("Apto na Avenida das Nações Unidas, 12901, 60m2, R$ 700 mil"), { endereco: "Avenida das Nações Unidas, 12901" }, "avenida das");

// valores por extenso e condomínio antes do preço
tem(A.ler("Vendo apto no Tatuapé, condomínio 480 reais, iptu isento, 52 metros, dois quartos, uma vaga, 3º andar. Valor: 430 mil. CEP 03310-000", BAIRROS),
  { preco: 430000, condominio: 480, area: 52, quartos: 2, vagas: 1, andar: 3, cep: "03310-000", bairro: "Tatuapé" }, "texto livre");

// não confunde parcela, renda e entrada com o preço
const r = A.ler("Parcelas de R$ 1.200, renda de R$ 90.000 ao ano, entrada de R$ 80.000", BAIRROS);
assert.strictEqual(r.preco, undefined, "sem preço do imóvel");
// "Vila Mariana" vence "Mariana"
assert.strictEqual(A.ler("apto na vila mariana", BAIRROS).bairro, "Vila Mariana");
// casa e vazio
assert.strictEqual(A.ler("Casa térrea 3 quartos 120m² terreno 250m² R$ 600.000").tipo, "casa");
assert.strictEqual(A.ler("Casa térrea 3 quartos 120m² terreno 250m² R$ 600.000").area, 120);
assert.deepStrictEqual(A.ler(""), { fonte: "" });
assert.strictEqual(A.linkDe("veja (https://x.com/a)."), "https://x.com/a");
console.log("A leitura de anúncios confere.");
