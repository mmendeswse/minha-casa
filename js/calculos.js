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


  /* ---------- método dos bancos (SFH / MCMV) ---------- */
  // Juros: o banco informa a taxa nominal anual; a mensal é nominal/12 e a efetiva anual é (1 + mensal)^12 - 1.
  const efetivaDeNominal = (nom) => Math.pow(1 + n(nom) / 12, 12) - 1;
  const nominalDeEfetiva = (ef) => 12 * (Math.pow(1 + n(ef), 1 / 12) - 1);
  const mensalDeAnual = (ef) => Math.pow(1 + n(ef), 1 / 12) - 1; // TR e índices: taxa efetiva

  // MIP pela idade (fração mensal sobre o saldo). tabela: [[idadeAte, %], ...]
  function mipPorIdade(idade, tabelaMip) {
    const l = tabelaMip.find((t) => n(idade) <= t[0]) || tabelaMip[tabelaMip.length - 1];
    return l[1] / 100;
  }

  // Encargos fixos de seguro e administração no mês (sem juros e amortização).
  const encargos = (saldo, o) => ({ mip: saldo * n(o.mip), dfi: n(o.valorImovel) * n(o.dfi), adm: n(o.taxaAdm) });

  /* Tabela no método do banco.
     o = { sistema, valor, anual (nominal), meses, trAnual, mip, dfi, valorImovel, taxaAdm, extra, modo: "prazo" | "parcela" }
     A cada mês: saldo corrigido pela TR -> juros = saldo x taxa mensal -> amortização (SAC: saldo/prazo restante;
     Price: parcela recalculada) -> seguros sobre o saldo (MIP) e o valor do imóvel (DFI) + taxa de administração. */
  function tabelaBanco(o) {
    const linhas = [], i = taxaMensal(o.anual), tr = mensalDeAnual(o.trAnual), meses = Math.round(n(o.meses));
    let saldo = n(o.valor), fator = 1;
    const tot = { pago: 0, juros: 0, seguros: 0, adm: 0, correcao: 0 };
    if (saldo <= 0 || meses <= 0) return { linhas, ...tot, meses: 0 };
    const amort0 = saldo / meses, pmt0 = parcelaPrice(saldo, o.anual, meses, 0);
    for (let m = 1; m <= meses && saldo > 0.005; m++) {
      const cor = saldo * tr; saldo += cor; fator *= 1 + tr;
      const rest = meses - m + 1, juros = saldo * i;
      // Recalculado sobre o saldo corrigido e o prazo restante (como o banco faz com a TR).
      let amort = o.sistema === "SAC" ? saldo / rest : parcelaPrice(saldo, o.anual, rest, 0) - juros;
      // "Reduzir prazo": mantém a amortização (SAC) ou a parcela (Price) original corrigida, nunca abaixo da recalculada.
      if (o.modo === "prazo") amort = Math.max(amort, o.sistema === "SAC" ? amort0 * fator : pmt0 * fator - juros);
      amort = Math.max(0, Math.min(amort, saldo));
      const e = encargos(saldo, o);
      const ex = Math.min(n(o.extra), saldo - amort);
      const parcela = amort + juros + e.mip + e.dfi + e.adm;
      saldo -= amort + ex;
      tot.pago += parcela + ex; tot.juros += juros; tot.seguros += e.mip + e.dfi; tot.adm += e.adm; tot.correcao += cor;
      linhas.push({ mes: m, parcela, juros, amort, mip: e.mip, dfi: e.dfi, adm: e.adm, extra: ex, correcao: cor, saldo: Math.max(0, saldo) });
    }
    return { linhas, ...tot, meses: linhas.length };
  }

  // Maior financiamento cuja 1ª parcela (com seguros e taxa) cabe no limite.
  function financiavelBanco({ sistema, parcelaMax, anual, meses, mip, dfi, valorImovel, taxaAdm, trAnual }) {
    const sobra = n(parcelaMax) - n(dfi) * n(valorImovel) - n(taxaAdm);
    if (sobra <= 0 || meses <= 0) return 0;
    const i = taxaMensal(anual);
    const k = sistema === "SAC" ? 1 / meses + i : (i === 0 ? 1 / meses : i / (1 - Math.pow(1 + i, -meses)));
    return sobra / ((k + n(mip)) * (1 + mensalDeAnual(trAnual))); // a TR corrige o saldo antes da 1ª parcela
  }

  // Taxa interna de retorno mensal (bisseção): valor recebido hoje x fluxo de pagamentos.
  function tirMensal(recebido, pagamentos) {
    if (n(recebido) <= 0 || !pagamentos.length) return 0;
    const vp = (r) => pagamentos.reduce((s, p, k) => s + p / Math.pow(1 + r, k + 1), 0) - recebido;
    let lo = -0.99, hi = 1;
    if (vp(lo) * vp(hi) > 0) return 0;
    for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; if (vp(mid) > 0) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  // CET: custo efetivo total ao ano (Resolução CMN 3.517/2007), sem TR, com tarifas pagas no ato.
  function cet(valorFinanciado, tarifasNoAto, parcelas) {
    const r = tirMensal(n(valorFinanciado) - n(tarifasNoAto), parcelas);
    return { mensal: r, anual: Math.pow(1 + r, 12) - 1 };
  }

  /* ---------- juros abusivos ---------- */
  // Mesmo método das calculadoras das Defensorias: taxa do contrato x taxa média do Banco Central da modalidade no mês da assinatura.
  // valor: valor liberado (principal); iof e tac: financiados junto (valor financiado = valor + iof + tac);
  // parcelas e parcela: quantidade e valor fixo; media: média ao mês (fração, ex.: 0.02); informada: taxa ao mês escrita no contrato;
  // primeiraNoAto: 1ª parcela paga na assinatura (é pagamento à vista, sem juros).
  // Faixas: até 20% acima da média, de 20% a 50% e acima de 50% (1,5 vez).
  function jurosAbusivos({ valor, iof, tac, parcelas, parcela, media, informada, primeiraNoAto }) {
    valor = n(valor); iof = n(iof); tac = n(tac); parcelas = Math.round(n(parcelas)); parcela = n(parcela); media = n(media); informada = n(informada);
    if (valor <= 0 || parcelas <= 0 || parcela <= 0 || (primeiraNoAto && parcelas < 2)) return null;
    const financiado = valor + iof + tac, ato = primeiraNoAto ? parcela : 0, k = parcelas - (primeiraNoAto ? 1 : 0);
    const total = parcela * parcelas;
    const taxa = (base) => (total > base ? tirMensal(base - ato, Array(k).fill(parcela)) : 0);
    const mensal = taxa(financiado), cetMensal = taxa(valor);
    const anual = Math.pow(1 + mensal, 12) - 1;
    const r = { financiado, mensal, anual, cetMensal, cetAnual: Math.pow(1 + cetMensal, 12) - 1, total, juros: total - financiado, custos: iof + tac,
      razao: null, classe: "", parcelaMedia: null, totalMedia: null, excesso: null, escondido: null };
    if (informada > 0 && mensal - informada > 0.0005) r.escondido = mensal - informada; // custo além dos juros informados
    if (media > 0) {
      r.razao = mensal / media;
      r.classe = r.razao <= 1 ? "vantajosa" : r.razao <= 1.2 ? "media" : r.razao <= 1.5 ? "acima" : "abusiva";
      r.parcelaMedia = financiado * media / (1 - Math.pow(1 + media, -parcelas)) / (primeiraNoAto ? 1 + media : 1);
      r.totalMedia = r.parcelaMedia * parcelas;
      r.excesso = Math.max(0, total - r.totalMedia);
    }
    return r;
  }
  // "10/2024", "10-2024" ou "2024-10" → "2024-10"
  function mesRef(t) {
    const s = String(t || "").trim();
    let m = s.match(/^(\d{1,2})[/-](\d{4})$/), a, mm;
    if (m) { mm = +m[1]; a = +m[2]; } else if ((m = s.match(/^(\d{4})-(\d{1,2})$/))) { a = +m[1]; mm = +m[2]; } else return null;
    return mm >= 1 && mm <= 12 && a >= 1990 && a <= 2100 ? `${a}-${String(mm).padStart(2, "0")}` : null;
  }
  // Média da série (% ao ano) no mês pedido: { anual, mes, aproximado }. Sem dado no mês, usa o mês mais próximo antes (ou o último).
  function mediaDoMes(serie, ym) {
    if (!serie || !Array.isArray(serie.anual) || !serie.inicio) return null;
    const idx = (x) => { const [a, m] = x.split("-").map(Number); return a * 12 + m - 1; };
    const i0 = idx(serie.inicio), ult = serie.anual.length - 1;
    const de = (i) => `${Math.floor((i0 + i) / 12)}-${String(((i0 + i) % 12) + 1).padStart(2, "0")}`;
    let i = ym ? idx(ym) - i0 : ult;
    if (i < 0) return null;
    const pedido = i;
    if (i > ult) i = ult;
    while (i >= 0 && !(serie.anual[i] > 0)) i--;
    return i < 0 ? null : { anual: serie.anual[i], mes: de(i), aproximado: !!ym && i !== pedido };
  }

  /* ---------- moeda ---------- */
  // Enquanto digita: pontos de milhar automáticos, vírgula para centavos (até 2). "6000000" → "6.000.000".
  function moedaDigitando(v) {
    const s = String(v ?? "").replace(/[^\d,]/g, "");
    const i = s.indexOf(",");
    let int = (i < 0 ? s : s.slice(0, i)).replace(/^0+(?=\d)/, "");
    const dec = i < 0 ? null : s.slice(i + 1).replace(/,/g, "").slice(0, 2);
    int = int.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
    return dec === null ? int : (int || "0") + "," + dec;
  }
  // Valor salvo (ou colado) no formato brasileiro, sempre com centavos: 1234.5 → "1.234,50"; "R$ 280.000" → "280.000,00".
  function moedaExibir(v, ler) {
    if (v === undefined || v === null || String(v).trim() === "") return "";
    const x = ler(v);
    return Number.isFinite(x) ? x.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : "";
  }

  /* ---------- reforma ---------- */
  // etapas: [{ id, depende: [ids], s: ""|"andamento"|"feito"|"na", orcado, pago }]; ler converte "1.234,56" em número.
  // Devolve totais, próxima etapa e as etapas começadas antes de uma etapa de que dependem.
  function reformaResumo(etapas, ler) {
    const por = Object.fromEntries(etapas.map((e) => [e.id, e]));
    const conta = etapas.filter((e) => e.s !== "na");
    const feitas = conta.filter((e) => e.s === "feito").length;
    const orcado = etapas.reduce((t, e) => t + (e.s === "na" ? 0 : ler(e.orcado)), 0);
    const pago = etapas.reduce((t, e) => t + ler(e.pago), 0);
    const proxima = conta.find((e) => e.s !== "feito") || null;
    const foraDeOrdem = etapas.filter((e) => e.s === "andamento" || e.s === "feito").map((e) => ({
      id: e.id, antes: (e.depende || []).filter((d) => por[d] && por[d].s !== "feito" && por[d].s !== "na")
    })).filter((x) => x.antes.length);
    return { total: conta.length, feitas, orcado, pago, aPagar: Math.max(0, orcado - pago), acimaDoOrcado: pago > orcado && orcado > 0, proxima, foraDeOrdem };
  }

  const API = { jurosAbusivos, mesRef, mediaDoMes, reformaResumo, moedaDigitando, moedaExibir, faixa, taxaSugerida, aplica, prazoMaximo, primeiraSAC, parcelaPrice, financiavel, tabela,
    imovelMaximo, naPlanta, custosCompra, mesesParaJuntar,
    efetivaDeNominal, nominalDeEfetiva, mensalDeAnual, mipPorIdade, tabelaBanco, financiavelBanco, tirMensal, cet };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Calc = API;
})(typeof window !== "undefined" ? window : globalThis);
