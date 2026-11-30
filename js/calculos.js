/* calculos.js — contas do app. Funções puras, sem acesso à tela. */
(function (raiz) {
  "use strict";
  const n = (v) => (Number.isFinite(+v) ? +v : 0);

  // Faixas do Minha Casa, Minha Vida (urbano), pela renda familiar bruta mensal.
  function faixa(renda, regras) {
    renda = n(renda);
    if (renda <= 0) return null;
    return regras.faixas.find((f) => renda <= f.rendaMax) || null;
  }

  // Taxa anual sugerida (fração); o usuário pode trocar pela da simulação do banco.
  function taxaSugerida(renda, cotista, norte, regras) {
    renda = n(renda);
    const l = renda > 0 ? regras.taxas.find((t) => renda <= t[0]) : null;
    if (!l) return regras.taxaForaDoPrograma;
    return l[(norte ? 1 : 3) + (cotista ? 0 : 1)] / 100;
  }

  // O filtro do checklist: espaço = "ou" dentro do grupo; "&" = os dois grupos.
  function aplica(filtro, tipo, situacao) {
    if (!filtro) return true;
    return filtro.split("&").every((g) => g.split(" ").some((t) => t === tipo || t === situacao));
  }

  // Idade + prazo não podem passar de 80 anos e 6 meses (966 meses).
  function prazoMaximo(idadeAnos, regras) {
    if (!idadeAnos) return regras.prazoMax;
    const meses = Math.floor(regras.idadeMaisPrazoMeses - n(idadeAnos) * 12);
    return Math.max(0, Math.min(regras.prazoMax, meses));
  }

  const taxaMensal = (anual) => n(anual) / 12; // taxa nominal anual

  function primeiraSAC(valor, anual, meses, seguro) {
    if (meses <= 0) return 0;
    return valor / meses + valor * taxaMensal(anual) + n(seguro);
  }
  function parcelaPrice(valor, anual, meses, seguro) {
    if (meses <= 0) return 0;
    const i = taxaMensal(anual);
    const base = i === 0 ? valor / meses : (valor * i) / (1 - Math.pow(1 + i, -meses));
    return base + n(seguro);
  }

  // Maior valor financiável para uma parcela máxima (a primeira, no SAC).
  function financiavel(sistema, parcelaMax, anual, meses, seguro) {
    const sobra = n(parcelaMax) - n(seguro);
    if (sobra <= 0 || meses <= 0) return 0;
    const i = taxaMensal(anual);
    if (sistema === "SAC") return sobra / (1 / meses + i);
    return i === 0 ? sobra * meses : (sobra * (1 - Math.pow(1 + i, -meses))) / i;
  }

  // Tabela de amortização mês a mês. extra = amortização extra mensal (reduz o prazo).
  function tabela(sistema, valor, anual, meses, seguro, extra) {
    const linhas = [];
    let saldo = n(valor);
    const i = taxaMensal(anual);
    if (saldo <= 0 || meses <= 0) return { linhas, totalPago: 0, totalJuros: 0, meses: 0 };
    const amortSAC = saldo / meses;
    const pmt = parcelaPrice(saldo, anual, meses, 0);
    let totalPago = 0, totalJuros = 0;
    for (let m = 1; m <= meses && saldo > 0.005; m++) {
      const juros = saldo * i;
      let amort = sistema === "SAC" ? amortSAC : pmt - juros;
      amort = Math.min(amort, saldo);
      const ex = Math.min(n(extra), saldo - amort);
      const parcela = amort + juros + n(seguro);
      saldo -= amort + ex;
      totalPago += parcela + ex;
      totalJuros += juros;
      linhas.push({ mes: m, parcela, juros, amort, extra: ex, saldo: Math.max(0, saldo) });
    }
    return { linhas, totalPago, totalJuros, meses: linhas.length };
  }

  // Maior imóvel possível: limitado pela renda, pela cota financiada e pelo dinheiro de entrada.
  function imovelMaximo({ financiavelRenda, dinheiro, subsidio, cota, teto }) {
    const proprios = n(dinheiro) + n(subsidio);
    if (proprios <= 0) return 0;
    let v = n(financiavelRenda) + proprios;
    if (cota < 1) v = Math.min(v, proprios / (1 - cota));
    if (teto) v = Math.min(v, teto);
    return Math.max(0, v);
  }

  // Compra na planta: o que vai para a construtora e o que sobra para o banco.
  function naPlanta(p) {
    const construtora = n(p.ato) + n(p.qtdMensais) * n(p.mensal) + n(p.qtdAnuais) * n(p.anual) +
      n(p.chaves) + n(p.qtdPos) * n(p.pos);
    const saldo = Math.max(0, n(p.preco) - construtora - n(p.fgts) - n(p.subsidio));
    const correcao = saldo * (Math.pow(1 + n(p.incc), n(p.mesesEntrega) / 12) - 1);
    return { construtora, saldo, correcao, saldoCorrigido: saldo + correcao,
      diferenca: n(p.preco) - construtora };
  }

  function custosCompra({ preco, itbiPct, isencaoAte, isento, cartorio, avaliacao, mudanca }) {
    const itbi = isento && isencaoAte && n(preco) <= isencaoAte ? 0 : n(preco) * n(itbiPct);
    return { itbi, total: itbi + n(cartorio) + n(avaliacao) + n(mudanca) };
  }

  const mesesParaJuntar = (alvo, guardado, porMes) => {
    const falta = n(alvo) - n(guardado);
    if (falta <= 0) return 0;
    return n(porMes) > 0 ? Math.ceil(falta / n(porMes)) : Infinity;
  };

  const API = { faixa, taxaSugerida, aplica, prazoMaximo, primeiraSAC, parcelaPrice, financiavel, tabela,
    imovelMaximo, naPlanta, custosCompra, mesesParaJuntar };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Calc = API;
})(typeof window !== "undefined" ? window : globalThis);
