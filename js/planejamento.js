/* planejamento.js — contas do plano de compra: entrada, FGTS, imóvel na planta mês a mês, planta x pronto,
   ITBI de São Paulo e nota de oportunidade. Funções puras, sem acesso à tela.
   Meses no formato "AAAA-MM", dinheiro em reais, taxas em fração ao ano. */
(function (raiz) {
  "use strict";
  const C = typeof module !== "undefined" && typeof require !== "undefined" ? require("./calculos.js") : raiz.Calc;
  const n = (v) => (Number.isFinite(+v) ? +v : 0);
  const entre = (v, a, b) => Math.max(a, Math.min(b, v));

  /* ---------- meses ---------- */
  const ym = (t) => { const m = /^(\d{4})-(\d{1,2})/.exec(String(t || "")); return m && +m[2] >= 1 && +m[2] <= 12 ? +m[1] * 12 + +m[2] - 1 : null; };
  const deYm = (k) => `${Math.floor(k / 12)}-${String((k % 12) + 1).padStart(2, "0")}`;
  const somarMeses = (t, q) => { const k = ym(t); return k === null ? "" : deYm(k + Math.round(n(q))); };
  const mesesEntre = (a, b) => { const x = ym(a), y = ym(b); return x === null || y === null ? null : y - x; };
  const NOMES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const LONGOS = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
  const mesCurto = (t) => { const k = ym(t); return k === null ? "" : NOMES[k % 12] + "/" + Math.floor(k / 12); };
  const mesLongo = (t) => { const k = ym(t); return k === null ? "" : LONGOS[k % 12] + " de " + Math.floor(k / 12); };

  /* ---------- juntar dinheiro ---------- */
  // Saldo no fim de cada mês: [hoje, mês 1, ..., mês n].
  function reservaProjetada({ saldo, porMes, meses, rendAno }) {
    const r = C.mensalDeAnual(n(rendAno)), l = [n(saldo)];
    for (let m = 1; m <= meses; m++) l.push(l[m - 1] * (1 + r) + n(porMes));
    return l;
  }
  // FGTS: 3% ao ano + TR + lucro distribuído, nunca menos que a inflação (decisão do STF de 2024).
  const rendimentoFgts = (trAno, ipcaAno) => Math.max(0.03 + n(trAno), n(ipcaAno));
  // Depósito de 8% do salário todo mês e mais 8% do 13º em dezembro.
  function fgtsProjetado({ saldo, salario, meses, inicio, rendAno }) {
    const r = C.mensalDeAnual(n(rendAno)), dep = n(salario) * 0.08, k0 = ym(inicio), l = [n(saldo)];
    for (let m = 1; m <= meses; m++) l.push(l[m - 1] * (1 + r) + dep * (k0 !== null && (k0 + m) % 12 === 11 ? 2 : 1));
    return l;
  }
  // Quanto guardar por mês para chegar ao alvo no prazo.
  function porMesNecessario({ alvo, saldo, meses, rendAno }) {
    const m = Math.round(n(meses)), r = C.mensalDeAnual(n(rendAno));
    if (m <= 0) return Math.max(0, n(alvo) - n(saldo));
    const futuro = n(saldo) * Math.pow(1 + r, m), falta = n(alvo) - futuro;
    if (falta <= 0) return 0;
    return r ? (falta * r) / (Math.pow(1 + r, m) - 1) : falta / m;
  }
  // Primeiro mês em que dinheiro + FGTS alcançam o alvo (Infinity se não chega em 30 anos).
  function mesesAteAlvo({ alvo, reserva, fgts }) {
    const M = 360, a = reservaProjetada({ ...reserva, meses: M }), b = fgts ? fgtsProjetado({ ...fgts, meses: M }) : [];
    for (let m = 0; m <= M; m++) if (a[m] + (b[m] || 0) >= n(alvo) - 0.01) return m;
    return Infinity;
  }

  /* ---------- custos na cidade de São Paulo ---------- */
  /* ITBI. Isento: primeiro imóvel (ou MCMV) até o limite. Financiado pelo SFH ou MCMV: 0,5% sobre a parte financiada até
     o limite e 3% sobre o resto, para imóvel até o teto. T = Dados.SP.itbi. */
  function itbiSP({ preco, financiado, primeiro = true, sfh = true }, T) {
    preco = n(preco); financiado = Math.min(n(financiado), preco);
    if (preco <= 0) return { valor: 0, isento: false, reduzida: 0, economia: 0 };
    if (primeiro && preco <= T.isencaoAte) return { valor: 0, isento: true, reduzida: 0, economia: preco * T.aliquota };
    const reduzida = sfh && preco <= T.tetoReduzida ? Math.min(financiado, T.limiteReduzida) : 0;
    const valor = reduzida * T.reduzida + (preco - reduzida) * T.aliquota;
    return { valor, isento: false, reduzida, economia: preco * T.aliquota - valor };
  }
  // Custos para passar o imóvel para o seu nome. SP = Dados.SP.
  function custosCompraSP({ preco, financiado, primeiro = true, sfh = true, avaliacao = 0, outros = 0 }, SP) {
    const i = itbiSP({ preco, financiado, primeiro, sfh }, SP.itbi);
    const registro = n(preco) * SP.registroPct * (primeiro && sfh ? 0.5 : 1); // 50% de desconto: Lei 6.015, art. 290
    return { itbi: i, registro, avaliacao: n(avaliacao), outros: n(outros), total: i.valor + registro + n(avaliacao) + n(outros) };
  }

  /* ---------- imóvel na planta ---------- */
  // Avanço da obra (0 a 1) no mês m de um total de N: curva em S; o banco já libera a parte do terreno no começo.
  function curvaObra(m, N, terreno = 0.1) {
    if (N <= 0) return 1;
    const x = entre(m / N, 0, 1);
    return terreno + (1 - terreno) * (3 * x * x - 2 * x * x * x);
  }
  // Com medições reais ([{ m, pct 0 a 100 }]), usa o que foi medido e projeta o resto pela mesma curva.
  function avancoObra(m, N, medidas, terreno = 0.1) {
    const l = (medidas || []).filter((x) => Number.isFinite(+x.m) && Number.isFinite(+x.pct)).map((x) => ({ m: +x.m, p: entre(+x.pct / 100, 0, 1) })).sort((a, b) => a.m - b.m);
    if (!l.length) return curvaObra(m, N, terreno);
    if (m <= l[0].m) { const c = curvaObra(l[0].m, N, terreno); return c > 0 ? l[0].p * Math.min(1, curvaObra(m, N, terreno) / c) : l[0].p; }
    const ult = l[l.length - 1];
    if (m >= ult.m) {
      if (m >= N) return Math.max(ult.p, 1);
      const c0 = curvaObra(ult.m, N, terreno), f = c0 >= 1 ? 1 : (curvaObra(m, N, terreno) - c0) / (1 - c0);
      return ult.p + (1 - ult.p) * entre(f, 0, 1);
    }
    const k = l.findIndex((x) => x.m >= m), a = l[k - 1], b = l[k];
    return a.p + ((b.p - a.p) * (m - a.m)) / (b.m - a.m || 1);
  }

  /* Compra na planta mês a mês.
     o = { preco, inicio, entrega, ato, qtdMensais, mensal, qtdInter, inter, cadaInter, chaves, qtdPos, pos, fgts, subsidio,
           incc, tipo: "associativo" (assina com o banco durante a obra) | "chaves" (financia só na entrega), bancoEm (meses),
           juros, tr, mip, dfi, sistema, prazo, terreno, medidas, aluguel, ipca, posAno, depois (meses mostrados após as chaves) } */
  function fluxoPlanta(o) {
    const N = Math.max(1, mesesEntre(o.inicio, o.entrega) || n(o.mesesObra) || 1), depois = Math.max(0, Math.round(o.depois === undefined ? 12 : n(o.depois)));
    const tipo = o.tipo === "chaves" ? "chaves" : "associativo", cada = Math.max(1, Math.round(n(o.cadaInter) || 12));
    const qM = Math.round(n(o.qtdMensais)), qI = Math.round(n(o.qtdInter)), qP = Math.round(n(o.qtdPos));
    const combinado = n(o.ato) + qM * n(o.mensal) + qI * n(o.inter) + n(o.chaves) + qP * n(o.pos);
    const financiado = Math.max(0, n(o.preco) - combinado - n(o.fgts) - n(o.subsidio));
    const iM = C.mensalDeAnual(n(o.incc)), pM = C.mensalDeAnual(o.posAno === undefined ? n(o.ipca) : n(o.posAno)), tM = C.mensalDeAnual(n(o.tr));
    const fator = (m) => Math.pow(1 + iM, Math.min(m, N)) * Math.pow(1 + pM, Math.max(0, m - N));
    const financiadoEntrega = tipo === "chaves" ? financiado * fator(N) : financiado;
    const tb = C.tabelaBanco({ sistema: o.sistema === "PRICE" ? "PRICE" : "SAC", valor: financiadoEntrega, anual: n(o.juros), meses: Math.round(n(o.prazo)) || 420, trAnual: n(o.tr), mip: n(o.mip), dfi: n(o.dfi), valorImovel: n(o.preco), taxaAdm: 0 });
    const bancoEm = Math.max(0, Math.round(o.bancoEm === undefined ? 1 : n(o.bancoEm)));
    const linhas = [];
    for (let m = 0; m <= N + depois; m++) {
      let base = 0; // valor combinado, sem correção
      if (m === 0) base += n(o.ato);
      if (m >= 1 && m <= qM) base += n(o.mensal);
      if (m >= 1 && m % cada === 0 && m / cada <= qI) base += n(o.inter);
      if (m === N) base += n(o.chaves);
      if (m > N && m <= N + qP) base += n(o.pos);
      const construtora = m === 0 ? base : base * fator(m);
      const pct = m >= N ? 1 : avancoObra(m, N, o.medidas, o.terreno === undefined ? 0.1 : n(o.terreno));
      let jurosObra = 0;
      if (tipo === "associativo" && m > bancoEm && m <= N) {
        const liberado = financiado * avancoObra(m - 1, N, o.medidas, o.terreno === undefined ? 0.1 : n(o.terreno));
        jurosObra = liberado * (n(o.juros) / 12 + tM + n(o.mip));
      }
      const lb = m > N ? tb.linhas[m - N - 1] : null, banco = lb ? lb.parcela : 0;
      const aluguel = m >= 1 && m <= N ? n(o.aluguel) * Math.pow(1 + n(o.ipca), Math.floor(m / 12)) : 0;
      linhas.push({ m, mes: somarMeses(o.inicio, m), pct, base, construtora, incc: construtora - base, jurosObra, banco, aluguel, total: construtora + jurosObra + banco, saldo: m > N ? (lb ? lb.saldo : 0) : null });
    }
    const obra = linhas.filter((l) => l.m <= N), soma = (l, k) => l.reduce((s, x) => s + x[k], 0);
    const mensais = obra.filter((l) => l.m >= 1);
    const pico = mensais.reduce((a, b) => (b.total > a.total ? b : a), mensais[0]);
    const ult = obra[obra.length - 1];
    return {
      N, tipo, combinado, financiado, financiadoEntrega, linhas, tabela: tb,
      construtora: soma(linhas, "construtora"), incc: soma(linhas, "incc") + (financiadoEntrega - financiado), jurosObra: soma(obra, "jurosObra"), aluguel: soma(obra, "aluguel"),
      ateChaves: soma(obra, "total"), pico, media: mensais.length ? soma(mensais, "total") / mensais.length : 0,
      primeiraCheia: tb.linhas.length ? tb.linhas[0].parcela : 0,
      // cada mês de atraso custa o aluguel e, até o fim da tolerância, os juros de obra com tudo liberado
      mesDeAtraso: (ult ? ult.aluguel : 0) + (tipo === "associativo" ? financiado * (n(o.juros) / 12 + tM + n(o.mip)) : 0)
    };
  }

  // O seu dinheiro mês a mês: começa com o saldo, soma a sobra do salário e paga a compra.
  function caixa(linhas, { saldo, sobra, rendAno = 0, N, alivio = 0 }) {
    const r = C.mensalDeAnual(n(rendAno)), l = [];
    let s = n(saldo), menor = Infinity, falta = null;
    for (const x of linhas) {
      s = s * (s > 0 ? 1 + r : 1) + (x.m === 0 ? 0 : n(sobra) + (N !== undefined && x.m > N ? n(alivio) : 0)) - x.total;
      if (s < menor) menor = s;
      if (s < -0.5 && !falta) falta = x;
      l.push({ m: x.m, mes: x.mes, saldo: s });
    }
    return { linhas: l, menor: Number.isFinite(menor) ? menor : 0, falta };
  }

  /* Maior preço possível numa data, com o que se terá nela. Na planta, o que faltar da entrada pode sair do salário durante a obra.
     o = { finMax (o que a renda permite financiar), cota, teto, subsidio, dinheiro, fgts, reserva, custosDe(preco, fin), planta, mesesObra, sobraMes, jurosMes(fin), atoPct }
     Devolve { valor, limite: "teto" | "renda" | "entrada" }: o que impede de ir além. */
  function alcance(o) {
    const sub = n(o.subsidio), max = n(o.teto) > 0 ? n(o.teto) : 3e6;
    const cabe = (P) => {
      const fin = Math.max(0, Math.min(P * n(o.cota), n(o.finMax), P - sub)), entrada = Math.max(0, P - fin - sub);
      const livre = n(o.dinheiro) - (o.custosDe ? o.custosDe(P, fin) : 0) - n(o.reserva);
      if (livre < 0 || (o.planta && livre + n(o.fgts) < Math.min(entrada, P * n(o.atoPct)))) return false;
      const naObra = o.planta ? n(o.mesesObra) * Math.max(0, n(o.sobraMes) - (o.jurosMes ? o.jurosMes(fin) : 0)) : 0;
      return entrada <= livre + n(o.fgts) + naObra + 0.05;
    };
    if (cabe(max)) return { valor: max, limite: n(o.teto) > 0 ? "teto" : "renda" };
    let lo = 0, hi = max;
    for (let k = 0; k < 50; k++) { const m = (lo + hi) / 2; if (cabe(m)) lo = m; else hi = m; }
    return { valor: lo, limite: lo * n(o.cota) >= n(o.finMax) - 1 ? "renda" : "entrada" };
  }

  /* ---------- planta x pronto ---------- */
  // Compra de imóvel pronto no mesmo horizonte (meses). custosDe(preco, financiado) → custos de transferência.
  function fluxoPronto(p, { meses, aluguel, ipca, custosDe }) {
    const preco = n(p.preco), proprios = n(p.fgts) + n(p.subsidio);
    const financiado = Math.max(0, Math.min(preco * n(p.cota), preco - proprios, p.financiavel === undefined ? Infinity : n(p.financiavel)));
    const entrada = Math.max(0, preco - financiado - proprios), muda = Math.max(0, Math.round(p.mudaEm === undefined ? 2 : n(p.mudaEm)));
    const tb = C.tabelaBanco({ sistema: p.sistema === "PRICE" ? "PRICE" : "SAC", valor: financiado, anual: n(p.juros), meses: Math.round(n(p.prazo)) || 420, trAnual: n(p.tr), mip: n(p.mip), dfi: n(p.dfi), valorImovel: preco, taxaAdm: 0 });
    const custos = custosDe ? custosDe(preco, financiado) : 0;
    let pago = entrada + n(p.fgts) + custos, alug = 0, fixos = 0, banco = 0;
    for (let m = 1; m <= meses; m++) {
      banco += tb.linhas[m - 1] ? tb.linhas[m - 1].parcela : 0;
      if (m <= muda) alug += n(aluguel) * Math.pow(1 + n(ipca), Math.floor(m / 12));
      else fixos += n(p.condominio) + n(p.iptuAno) / 12;
    }
    pago += banco + alug + fixos;
    const divida = tb.linhas.length ? (tb.linhas[Math.min(meses, tb.linhas.length) - 1] || { saldo: 0 }).saldo : 0;
    return { financiado, entrada, custos, muda, primeira: tb.linhas.length ? tb.linhas[0].parcela : 0, banco, aluguel: alug, fixos, pago, divida, custo: pago + divida };
  }
  function custoPlanta(o, { meses, aluguel, ipca, custosDe, condominio = 0, iptuAno = 0 }) {
    const f = fluxoPlanta({ ...o, aluguel, ipca, depois: Math.max(0, meses - Math.max(1, mesesEntre(o.inicio, o.entrega) || n(o.mesesObra) || 1)) });
    const ate = f.linhas.filter((l) => l.m <= meses), custos = custosDe ? custosDe(n(o.preco), f.financiado) : 0;
    const fixos = Math.max(0, meses - f.N) * (n(condominio) + n(iptuAno) / 12);
    const compra = ate.reduce((s, l) => s + l.total, 0), alug = ate.reduce((s, l) => s + l.aluguel, 0);
    const fim = ate[ate.length - 1], divida = meses > f.N ? (fim.saldo || 0) : f.financiadoEntrega;
    // parcelas da construtora que ainda vencem depois do horizonte também são dívida
    const resto = f.linhas.filter((l) => l.m > meses).reduce((s, l) => s + l.construtora, 0);
    const pago = compra + n(o.fgts) + custos + alug + fixos;
    return { fluxo: f, custos, aluguel: alug, fixos, pago, divida: divida + resto, custo: pago + divida + resto, muda: f.N };
  }
  // Até que preço o pronto empata com a planta, para dois imóveis equivalentes.
  function precoEmpate(custoAlvo, pronto, ctx) {
    const f = (preco) => fluxoPronto({ ...pronto, preco }, ctx).custo - custoAlvo;
    let lo = 20000, hi = 3000000;
    if (f(lo) > 0) return 0;
    if (f(hi) < 0) return hi;
    for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (f(mid) > 0) hi = mid; else lo = mid; }
    return (lo + hi) / 2;
  }

  /* ---------- nota de oportunidade ---------- */
  // Interpolação por trechos: pontos [[x, nota 0 a 10], ...] em ordem crescente de x.
  function escala(x, pontos) {
    if (!Number.isFinite(x)) return null;
    if (x <= pontos[0][0]) return pontos[0][1];
    for (let i = 1; i < pontos.length; i++) {
      const [x0, y0] = pontos[i - 1], [x1, y1] = pontos[i];
      if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    }
    return pontos[pontos.length - 1][1];
  }
  const ESCALAS = {
    preco: [[-0.25, 10], [-0.1, 8.5], [0, 6], [0.1, 4], [0.25, 1], [0.4, 0]],              // diferença para o preço de referência
    bolso: [[0.5, 10], [0.7, 9], [0.85, 7.5], [1, 5], [1.15, 2], [1.3, 0]],                // custo mensal ÷ parcela máxima
    metro: [[400, 10], [800, 8.5], [1200, 7], [2000, 4.5], [3000, 2.5], [5000, 0]],         // metros até a estação
    trabalho: [[20, 10], [40, 8], [60, 5], [90, 1], [120, 0]],                             // minutos até o trabalho
    condominio: [[4, 10], [8, 7.5], [12, 5], [16, 2.5], [22, 0]]                            // R$ por m² por mês
  };
  const PESOS = { preco: 30, bolso: 25, metro: 20, trabalho: 5, condominio: 5, seguranca: 10, gosto: 5 };
  /* itens = [{ id, nota (0 a 10 ou null), texto }]. Critério sem dado sai da conta e o peso dele é repartido.
     Devolve nota de 0 a 100, a parte dos pesos que tinha dado (confiança) e o rótulo. */
  function notaOportunidade(itens, pesos = PESOS) {
    const l = itens.map((i) => ({ ...i, peso: Math.max(0, n(pesos[i.id] === undefined ? PESOS[i.id] : pesos[i.id])) })).filter((i) => i.peso > 0);
    const total = l.reduce((s, i) => s + i.peso, 0), com = l.filter((i) => i.nota !== null && i.nota !== undefined);
    const pc = com.reduce((s, i) => s + i.peso, 0);
    const nota = pc ? Math.round((com.reduce((s, i) => s + i.nota * i.peso, 0) / pc) * 10) : null;
    const confianca = total ? pc / total : 0;
    const rotulo = nota === null || confianca < 0.45 ? "Faltam dados" : nota >= 80 ? "Oportunidade rara" : nota >= 68 ? "Boa compra" : nota >= 52 ? "Na média" : "Fraca";
    return { nota, confianca, rotulo, itens: l };
  }

  /* ---------- cronograma ---------- */
  // Divide os meses até a compra entre as 4 primeiras etapas (a 5ª começa na assinatura).
  function cronograma(hoje, compra) {
    const t = mesesEntre(hoje, compra);
    if (t === null || t < 0) return [];
    const partes = [0.25, 0.4, 0.2, 0.15], l = [];
    let ac = 0;
    partes.forEach((p, i) => { const de = Math.round(ac * t); ac += p; const ate = i === 3 ? t : Math.max(de, Math.round(ac * t)); l.push({ etapa: i, de: somarMeses(hoje, de), ate: somarMeses(hoje, ate) }); });
    return l;
  }
  // Prazo-limite de entrega com a tolerância de 180 dias (Lei 13.786/2018). Recebe e devolve "AAAA-MM-DD".
  function comTolerancia(entrega, dias = 180) {
    const s = /^\d{4}-\d{2}$/.test(entrega) ? entrega + "-28" : entrega, d = new Date(s + "T12:00:00");
    if (isNaN(d)) return "";
    d.setDate(d.getDate() + dias);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  const API = { somarMeses, mesesEntre, mesCurto, mesLongo, reservaProjetada, rendimentoFgts, fgtsProjetado, porMesNecessario, mesesAteAlvo, itbiSP, custosCompraSP,
    curvaObra, avancoObra, fluxoPlanta, caixa, alcance, fluxoPronto, custoPlanta, precoEmpate, escala, ESCALAS, PESOS, notaOportunidade, cronograma, comTolerancia };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Plan = API;
})(typeof window !== "undefined" ? window : globalThis);
