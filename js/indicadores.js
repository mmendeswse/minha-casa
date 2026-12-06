/* indicadores.js — taxas que se atualizam sozinhas.
   1) dados/indicadores.json: gravado todo dia pelo GitHub Actions com números do Banco Central
      (Selic, TR, IPCA, INCC-M e juros médios de cada banco no financiamento imobiliário);
   2) se o arquivo estiver velho e houver internet, o próprio app consulta o Banco Central (Selic, TR, IPCA e INCC-M).
   Entram nas contas só a TR e o INCC-M. Os juros médios dos bancos são referência: nas linhas do SFH
   entram contratos com FGTS, e a média fica abaixo da taxa de balcão usada fora do programa.
   O que a pessoa digitar em Ajustes continua valendo por cima de tudo. */
(function () {
  "use strict";
  const D = window.Dados, R = D.REGRAS;
  const CHAVE = "mc-indicadores";
  const PADRAO = { trAnual: R.trAnual, incc: R.incc, taxaForaDoPrograma: R.taxaForaDoPrograma };
  const SGS = (serie, n) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${serie}/dados/ultimos/${n}?formato=json`;
  let info = null;

  const ok = (o, min, max) => o && Number.isFinite(+o.pct) && +o.pct >= min && +o.pct <= max;
  // Aplica os números que passarem na conferência; o resto fica no padrão do app.
  function aplicar(j) {
    if (!j || typeof j !== "object") return;
    info = j;
    R.trAnual = ok(j.trAnual, -1, 15) ? j.trAnual.pct / 100 : PADRAO.trAnual;
    R.incc = ok(j.incc12m, -5, 30) ? j.incc12m.pct / 100 : PADRAO.incc;
  }
  try { aplicar(JSON.parse(localStorage.getItem(CHAVE))); } catch (e) { /* sem cache */ }

  function guardar(j) {
    const antes = JSON.stringify(info);
    aplicar(j);
    try { localStorage.setItem(CHAVE, JSON.stringify(j)); } catch (e) { /* sem espaço */ }
    if (antes !== JSON.stringify(info)) document.dispatchEvent(new CustomEvent("indicadores"));
  }

  // Mês mais recente entre as referências (ex.: "2026-11")
  const referencia = (j) => [j && j.trAnual && j.trAnual.ate, j && j.incc12m && j.incc12m.ate, j && j.selic && j.selic.data && j.selic.data.slice(0, 7)].filter(Boolean).sort().pop() || "";
  const mesesDesde = (ym) => { if (!ym) return 99; const [a, m] = ym.split("-").map(Number), h = new Date(); return (h.getFullYear() - a) * 12 + (h.getMonth() + 1 - m); };

  /* Consulta direta ao Banco Central (a API do SGS aceita chamadas do navegador). */
  const acumular = (l) => Math.round((l.reduce((p, x) => p * (1 + parseFloat(x.valor) / 100), 1) - 1) * 1e6) / 1e4;
  const iso = (d) => { const [dd, mm, aa] = d.split("/"); return `${aa}-${mm}-${dd}`; };
  const pegar = (u) => fetch(u, { cache: "no-store", referrerPolicy: "no-referrer" }).then((r) => { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); });
  async function consultarBC() {
    const [selic, tr, ipca, incc] = await Promise.all([pegar(SGS(432, 10)), pegar(SGS(7811, 12)), pegar(SGS(13522, 1)), pegar(SGS(7456, 12))]);
    const hoje = new Date().toISOString().slice(0, 10);
    const s = selic.filter((x) => iso(x.data) <= hoje).pop() || selic[selic.length - 1];
    const j = Object.assign({}, info || {}, {
      selic: { pct: parseFloat(s.valor), data: iso(s.data) },
      trAnual: tr.length >= 12 ? { pct: acumular(tr), ate: iso(tr[tr.length - 1].data).slice(0, 7), meses: tr.length } : (info || {}).trAnual,
      ipca12m: { pct: parseFloat(ipca[ipca.length - 1].valor), ate: iso(ipca[ipca.length - 1].data).slice(0, 7) },
      incc12m: incc.length >= 12 ? { pct: acumular(incc), ate: iso(incc[incc.length - 1].data).slice(0, 7), meses: incc.length } : (info || {}).incc12m,
      consultaDireta: new Date().toISOString()
    });
    guardar(j);
    return j;
  }

  let carregando = null;
  // forcar: consulta o Banco Central mesmo com o arquivo em dia (botão "Atualizar agora").
  function carregar(forcar) {
    if (carregando && !forcar) return carregando;
    carregando = fetch("dados/indicadores.json", { cache: "no-cache" })
      .then((r) => (r.ok ? r.json() : null)).catch(() => null)
      .then((j) => {
        // O arquivo do repositório só vence a consulta direta quando é mais novo que ela.
        if (j && !(info && info.consultaDireta && referencia(info) > referencia(j))) guardar(j);
        const velho = mesesDesde(referencia(info)) > 1 || !info;
        if ((forcar || velho) && navigator.onLine !== false) return consultarBC().catch(() => null);
        return null;
      })
      .then(() => info)
      .finally(() => { carregando = null; });
    return carregando;
  }

  const mesTxt = (ym) => { if (!ym) return ""; const [a, m] = ym.split("-"); return ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][+m - 1] + "/" + a; };
  const pctTxt = (v, casas = 2) => (Number.isFinite(+v) ? (+v).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas }) : "—") + "%";

  // Tabela de referência: juros médios de cada banco no financiamento imobiliário (último mês informado).
  const TIPOS = [["reguladas-tr", "No SFH: juros + TR"], ["mercado-tr", "Fora do SFH: juros + TR"], ["reguladas-pre", "No SFH: prefixado"], ["mercado-ipca", "Fora do SFH: IPCA + juros"]];
  function tabelaBancos(max = 10) {
    const b = info && info.bancos;
    const blocos = b ? TIPOS.filter(([k]) => b[k] && b[k].lista && b[k].lista.length).map(([k, nome]) => Object.assign({ k, nome }, b[k])) : [];
    if (!blocos.length) return "";
    const { card, tabela, esc } = window.UI;
    return card("🏦 Juros médios por banco", blocos.map((x, i) => `<details${i ? "" : " open"}><summary>${esc(x.nome)} · ${mesTxt(x.mes)}</summary>${tabela(["Banco", "Ao ano", "Ao mês"], x.lista.slice(0, max).map((l) => [l.banco, pctTxt(l.ano), pctTxt(l.mes)]), { compacta: true })}</details>`).join("")
      + `<p class="nota pad2">Média dos contratos de cada banco no mês, informada ao Banco Central. No SFH entram também contratos com FGTS (Minha Casa, Minha Vida e Pró-Cotista), então a média fica abaixo da taxa de balcão. É só referência: a sua proposta depende de renda, relacionamento, seguro e prazo.</p>`,
    { pad: false, sub: "Banco Central · atualizado sozinho todo dia" });
  }
  window.Indicadores = { info: () => info, carregar, PADRAO, mesTxt, pctTxt, referencia, tabelaBancos };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => carregar()); else setTimeout(() => carregar(), 0);
})();
