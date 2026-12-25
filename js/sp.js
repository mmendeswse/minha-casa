/* sp.js — o que se paga de verdade em São Paulo. Lê dados/sp (gerado por scripts/precos-sp.py e scripts/estacoes-sp.mjs)
   só quando alguém pergunta, e guarda na memória. Tudo aqui é número público e agregado: nada sai do aparelho. */
(function (raiz) {
  "use strict";
  const G = typeof module !== "undefined" && typeof require !== "undefined" ? require("./geo.js") : raiz.Geo;
  const memo = {};
  let buscarArquivo = (nome) => fetch("dados/sp/" + nome).then((r) => { if (!r.ok) throw new Error("Sem dados para esta região."); return r.json(); });
  const ler = (nome) => memo[nome] || (memo[nome] = buscarArquivo(nome).catch((e) => { delete memo[nome]; throw e; }));

  const resumo = () => ler("resumo.json");
  // Compras na planta pelo Minha Casa, Minha Vida, uma linha por endereço.
  const planta = () => ler("planta.json").then((d) => {
    if (!d.lista) d.lista = d.itens.map(([sql, rua, num, bairro, dist, cep, lat, lon, n12, n, v, q1, q3, pf, pri, ult]) =>
      ({ id: sql, rua, num, bairro: /\d/.test(bairro) ? "" : bairro, distrito: d.nomes[dist] || "", cep, lat, lon, n12, n, v, q1, q3, pf, pri, ult, endereco: rua + (num ? ", " + num : ""), nucleo: G.nucleo(rua) }));
    return d;
  });
  const estacoes = () => ler("estacoes.json").then((d) => {
    if (!d.lista) d.lista = d.estacoes.map(([nome, lat, lon, linhas, obra, abre]) => ({ nome, lat, lon, linhas: String(linhas).split(","), obra: !!obra, abre: abre || "" }));
    return d;
  });
  const cep3 = (c) => ler(`precos/${c}.json`);

  // Estação aberta mais perto e, se for mais perto ainda, a que está em obra.
  async function metroPerto(lat, lon) {
    const d = await estacoes();
    let aberta = null, obra = null;
    for (const e of d.lista) {
      const m = G.metros([lat, lon], [e.lat, e.lon]);
      if (e.obra) { if (!obra || m < obra.m) obra = { e, m }; } else if (!aberta || m < aberta.m) aberta = { e, m };
    }
    return { aberta, obra: obra && (!aberta || obra.m < aberta.m) && obra.m < 3000 ? obra : null, linhas: d.linhas };
  }

  // O endereço fica na capital? CEPs de 01000 a 05999 e de 08000 a 08499.
  function naCapital(im) {
    const c = G.digitos(im.cep);
    if (c.length >= 5) { const k = +c.slice(0, 5); return (k >= 1000 && k <= 5999) || (k >= 8000 && k <= 8499); }
    if (G.temCoord(im)) return +im.lat > -24.02 && +im.lat < -23.35 && +im.lon > -46.83 && +im.lon < -46.36;
    return !/guarulhos|osasco|santo andr[ée]|bernardo|diadema|mau[áa]|tabo[ãa]o|barueri|campinas|santos|sorocaba|jundia[ií]|cotia|suzano|mogi|rio de janeiro|\b(RJ|MG|PR|SC|RS|BA|GO|DF|ES|PE|CE)\b/i.test(im.endereco || "");
  }

  // Preço do m² anunciado esperado na região: FipeZap da cidade ajustado pela diferença entre a região e a cidade nas vendas registradas.
  function anuncioEsperado(R, m2Regiao, quartos) {
    const f = R.fipezap; if (!f || !m2Regiao || !R.prontos || !R.prontos.m2) return null;
    const q = +quartos, base = q === 1 ? f.d1 : q === 2 ? f.d2 : q === 3 ? f.d3 : q >= 4 ? f.d4 : f.total;
    return base ? Math.round(base * (m2Regiao / R.prontos.m2)) : null;
  }

  /* Preço de referência para um imóvel. Procura do mais parecido para o mais geral:
     mesmo endereço, m² da região, CEP, distrito. Devolve null se não houver com o que comparar. */
  async function referencia(im, num = (x) => parseFloat(x) || 0) {
    const preco = num(im.preco), area = num(im.area), aIptu = num(im.areaIptu);
    if (!naCapital(im)) return null;
    const end = G.endereco(im.endereco), cep = G.digitos(im.cep), daObra = im.situacao !== "usado";
    const [R, P] = await Promise.all([resumo(), planta()]);
    const mesmo = P.lista.filter((i) => end.nucleo && i.nucleo === end.nucleo && end.num && i.num === end.num);
    const r = { achados: [], R, P };
    const usar = (o) => { r.achados.push(o); if (!r.ref && o.ref) Object.assign(r, o); };

    if (daObra && mesmo.length) {
      const i = mesmo[0];
      usar({ nivel: "endereco", ref: i.v, q: [i.q1, i.q3], n: i.n12 || i.n, confianca: "alta", item: i, texto: `${i.n12 || i.n} compras na planta neste endereço, em geral por` });
    }
    // Prédio e CEP nas vendas de apartamentos prontos
    let C = null, c5 = null;
    // sem CEP, usa o do mesmo endereço ou o começo de CEP mais comum no bairro
    const c = cep.length === 8 ? cep : mesmo[0] ? mesmo[0].cep : cepDoBairro(im, P);
    if (c) { try { C = await cep3(c.slice(0, 3)); c5 = c.length >= 5 ? C.cep5[c.slice(0, 5)] || null : null; } catch (e) { C = null; } }
    if (C && end.nucleo && end.num) {
      const p = C.pred.find((x) => x[1] === end.num && G.nucleo(x[0]) === end.nucleo);
      if (p && !daObra) {
        const ref = aIptu ? Math.round(p[5] * aIptu) : p[4];
        usar({ nivel: "predio", ref, n: p[3], m2: p[5], areaTipica: p[6], ultimo: p[7], porArea: !!aIptu, confianca: p[3] >= 5 ? "alta" : "média", texto: aIptu ? `${p[3]} vendas neste prédio; para ${aIptu} m² de área do IPTU, dá` : `${p[3]} vendas neste prédio, em geral por` });
      }
    }
    const m2Regiao = c5 ? c5[4] : c && R.cep3[c.slice(0, 3)] ? R.cep3[c.slice(0, 3)][4] : null;
    const esperado = anuncioEsperado(R, m2Regiao, num(im.quartos));
    if (esperado && area) usar({ nivel: "regiao", ref: Math.round(esperado * area), m2Anuncio: esperado, n: c5 ? c5[0] : R.cep3[c.slice(0, 3)][0], confianca: "estimativa", texto: `Pelo m² anunciado na região (cerca de R$ ${esperado.toLocaleString("pt-BR")}), um imóvel deste tamanho sai por` });
    if (c5 && !daObra) usar({ nivel: "cep", ref: c5[1], q: [c5[2], c5[3]], n: c5[0], m2: c5[4], areaTipica: c5[5], confianca: "baixa", texto: `${c5[0]} vendas no CEP ${c.slice(0, 5)} em 12 meses, em geral por` });
    // Na planta sem endereço conhecido: preço típico do distrito
    const dist = await distritoDe(im, P);
    if (dist) { const d = P.distritos.find((x) => x[0] === dist); if (d) { r.distrito = d; if (daObra) usar({ nivel: "distrito", ref: d[2], q: [d[3], d[4]], n: d[1], confianca: "baixa", texto: `${d[1]} compras na planta pelo programa em ${d[0]} em 12 meses, em geral por` }); } }
    if (!r.ref) return r.distrito ? r : null;
    r.difere = preco ? preco / r.ref - 1 : null;
    return r;
  }

  // Três primeiros números do CEP de um bairro, pelos endereços conhecidos nele.
  function cepDoBairro(im, P) {
    const b = G.semAcento(im.bairro || "").trim(); if (!b) return "";
    const cont = {};
    P.lista.forEach((i) => { if (i.cep !== "00000000" && (G.semAcento(i.bairro) === b || G.semAcento(i.distrito) === b)) cont[i.cep.slice(0, 3)] = (cont[i.cep.slice(0, 3)] || 0) + 1; });
    return Object.keys(cont).sort((x, y) => cont[y] - cont[x])[0] || "";
  }

  // Distrito de um imóvel: pelo endereço conhecido na planta mais perto (até 1,5 km) ou pelo nome do bairro.
  async function distritoDe(im, P) {
    P = P || (await planta());
    if (G.temCoord(im)) {
      let melhor = null;
      for (const i of P.lista) { if (i.lat === null || !i.distrito) continue; const m = G.metros([+im.lat, +im.lon], [i.lat, i.lon]); if (!melhor || m < melhor.m) melhor = { m, i }; }
      if (melhor && melhor.m < 1500) return melhor.i.distrito;
    }
    const t = ` ${G.semAcento(`${im.bairro || ""} ${im.endereco || ""}`).replace(/[^A-Z0-9]+/g, " ")} `;
    return P.nomes.find((n) => t.includes(` ${G.semAcento(n)} `)) || "";
  }

  const API = { resumo, planta, estacoes, cep3, metroPerto, naCapital, referencia, distritoDe, anuncioEsperado, _fonte(f) { buscarArquivo = f; Object.keys(memo).forEach((k) => delete memo[k]); } };
  if (typeof module !== "undefined") module.exports = API;
  raiz.SP = API;
})(typeof window !== "undefined" ? window : globalThis);
