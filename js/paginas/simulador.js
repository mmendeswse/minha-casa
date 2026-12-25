/* Simulador de compra: casa ou apartamento, SAC x Price. */
(function () {
  "use strict";
  const { regras, encargos, num, brl, brl0, pct, prazoTxt, campo, selecao, ligar, card, kpi, alertas, tabela, kv } = window.UI;
  const C = window.Calc;

  function calcular() {
    const s = Loja.e.sim, p = Loja.e.perfil, R = regras();
    const renda = num(p.renda), preco = num(s.preco);
    const faixa = C.faixa(renda, R);
    const taxa = num(s.taxa) > 0 ? num(s.taxa) / 100 : C.taxaSugerida(renda, p.cotista, p.norte, R);
    const prazoIdade = C.prazoMaximo(num(p.idade), R);
    const prazo = num(s.prazo) > 0 ? Math.min(Math.round(num(s.prazo)), prazoIdade) : prazoIdade;
    const seguro = num(s.seguro), extra = num(s.extra), E = encargos(num(p.idade));
    const entrada = num(s.entrada), fgts = num(s.fgts), subsidio = num(s.subsidio);
    const precisa = Math.max(0, preco - entrada - fgts - subsidio);
    const parcelaMax = renda * R.limiteRenda;
    const ver = (sistema) => {
      const o = { sistema, anual: taxa, meses: prazo, trAnual: E.tr, mip: E.mip, dfi: E.dfi, valorImovel: preco, taxaAdm: E.taxaAdm };
      const limiteRenda = renda ? C.financiavelBanco({ ...o, parcelaMax }) : 0;
      const tetoCota = preco * R.cotaPadrao;
      const limite = renda ? Math.min(limiteRenda, tetoCota) : tetoCota;
      const tb = C.tabelaBanco({ ...o, valor: precisa, extra, modo: "prazo" });
      const t = { ...tb, totalPago: tb.pago, totalJuros: tb.juros };
      return {
        sistema, limiteRenda, limite, t,
        primeira: t.linhas.length ? t.linhas[0].parcela : 0,
        ultima: t.linhas.length ? t.linhas[t.linhas.length - 1].parcela : 0,
        entradaNecessaria: Math.max(0, preco - subsidio - limite),
        imovelMax: C.imovelMaximo({ financiavelRenda: limiteRenda, dinheiro: entrada + fgts, subsidio, cota: R.cotaPadrao, teto: faixa && faixa.teto })
      };
    };
    return { s, p, R, E, renda, preco, faixa, taxa, prazo, prazoIdade, seguro, extra, entrada, fgts, subsidio, precisa, parcelaMax, SAC: ver("SAC"), PRICE: ver("PRICE") };
  }

  function grafico(a, b) {
    const n = Math.max(a.t.linhas.length, b.t.linhas.length);
    const topo = Math.max(0, ...a.t.linhas.map((l) => l.saldo), ...b.t.linhas.map((l) => l.saldo));
    if (!n || !topo) return "";
    const W = 640, H = 220, x0 = 52, y0 = 10, w = W - x0 - 10, h = H - y0 - 26;
    const linha = (t) => t.linhas.filter((l, i) => i % 6 === 0 || i === t.linhas.length - 1)
      .map((l) => `${(x0 + (l.mes / n) * w).toFixed(1)},${(y0 + h - (l.saldo / topo) * h).toFixed(1)}`).join(" ");
    const grade = [0, .25, .5, .75, 1].map((f) => `<line x1="${x0}" x2="${x0 + w}" y1="${y0 + h - f * h}" y2="${y0 + h - f * h}" class="g"/><text x="${x0 - 6}" y="${y0 + h - f * h + 3}" text-anchor="end">${Math.round(topo * f / 1000)} mil</text>`).join("");
    const anos = [0, .25, .5, .75, 1].map((f) => `<text x="${x0 + f * w}" y="${H - 6}" text-anchor="middle">${Math.round(n * f / 12)} a</text>`).join("");
    return `<svg class="grafico" viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo devedor ao longo do tempo, SAC e Price">${grade}${anos}
      <polyline points="${linha(a.t)}" style="stroke:var(--cy)"/><polyline points="${linha(b.t)}" style="stroke:var(--vi)"/></svg>
      <div class="chave"><span><i style="background:var(--cy)"></i>Saldo no SAC</span><span><i style="background:var(--vi)"></i>Saldo na Price</span></div>`;
  }

  function porAno(t) {
    const anos = [];
    t.linhas.forEach((l, i) => {
      const a = Math.floor(i / 12);
      anos[a] = anos[a] || { pago: 0, juros: 0, saldo: 0, primeira: l.parcela };
      anos[a].pago += l.parcela + l.extra; anos[a].juros += l.juros; anos[a].saldo = l.saldo;
    });
    return anos.map((a, i) => [i + 1 + "º", brl(a.primeira), brl0(a.pago), brl0(a.juros), brl0(a.saldo)]);
  }

  window.Paginas.simulador = {
    titulo: "Simulador",
    calcular,
    montar(raiz) {
      const s = Loja.e.sim, p = Loja.e.perfil;
      raiz.innerHTML = `<div class="grid"><div class="c4">
        ${card("🏠 Imóvel", `
          <div class="par">${selecao({ id: "tipo", rotulo: "Tipo", valor: s.tipo, opcoes: [["apto", "Apartamento"], ["casa", "Casa"]] })}
          ${selecao({ id: "situacao", rotulo: "Situação", valor: s.situacao, opcoes: [["novo", "Novo, pronto"], ["usado", "Usado"], ["planta", "Na planta"]] })}</div>
          ${campo({ id: "preco", rotulo: "Preço do imóvel (R$)", valor: s.preco, dica: "ex.: 250.000" })}
          <div class="par">${campo({ id: "entrada", rotulo: "Entrada em dinheiro (R$)", valor: s.entrada })}${campo({ id: "fgts", rotulo: "FGTS usado (R$)", valor: s.fgts })}</div>
          ${campo({ id: "subsidio", rotulo: "Subsídio confirmado (R$)", valor: s.subsidio, ajuda: "Só Faixas 1 e 2. Use o valor da simulação do banco." })}
          <h3 class="h4">Financiamento</h3>
          <div class="par">${campo({ id: "taxa", rotulo: "Juros ao ano (%)", valor: s.taxa, dica: "automático" })}${campo({ id: "prazo", rotulo: "Prazo (meses)", valor: s.prazo, dica: "máximo", modo: "numeric" })}</div>
          <div class="par">${campo({ id: "seguro", rotulo: "Seguros e taxas/mês (R$)", valor: s.seguro, dica: "estimado pela idade" })}${campo({ id: "extra", rotulo: "Amortização extra/mês (R$)", valor: s.extra })}</div>
          ${selecao({ id: "sistema", rotulo: "Detalhar o sistema", valor: s.sistema, opcoes: [["SAC", "SAC (parcela cai)"], ["PRICE", "Price (parcela fixa)"]] })}`, { sub: "Preencha com a proposta que recebeu" })}
        <div class="espaco"></div>
        ${card("🙋 Comprador", `<div class="par">${campo({ id: "renda", rotulo: "Renda familiar bruta (R$)", valor: p.renda })}${campo({ id: "idade", rotulo: "Idade", valor: p.idade, modo: "numeric" })}</div>`, { sub: "O mesmo do seu perfil" })}
        </div><div class="c8" id="res"></div></div>`;

      const atualizar = () => {
        const x = calcular(), alvo = raiz.querySelector("#res");
        const esc1 = x[x.s.sistema] || x.SAC;
        if (!x.preco) {
          alvo.innerHTML = card("Resultado", `<div class="empty">Digite o preço do imóvel para simular.${x.renda && x.SAC.imovelMax ? `<br><br>Com a entrada informada, ele pode custar até cerca de<br><b>${brl0(x.SAC.imovelMax)} no SAC e ${brl0(x.PRICE.imovelMax)} na Price</b>.` : x.renda ? "<br><br>Com a entrada também, o app mostra até que preço você alcança." : ""}${num(p.dinheiro) + num(p.fgts) > 0 && window.Paginas.plano.contas().preco ? `<div class="botoes" style="justify-content:center;margin-top:16px"><button type="button" class="btn" id="doPlano">Usar os números do meu plano</button></div>` : ""}</div>`);
          const b = alvo.querySelector("#doPlano");
          if (b) b.onclick = () => {
            const pl = window.Paginas.plano.contas(), m = (v) => window.Calc.moedaExibir(v || 0, num);
            const fg = Math.min(Math.round(pl.noDia.fgts), pl.entrada); // o mesmo financiamento do plano, com o FGTS previsto para o dia
            Object.assign(s, { preco: m(pl.preco), entrada: m(Math.round(pl.entrada - fg)), fgts: m(fg), subsidio: pl.cap.subsidio ? m(pl.cap.subsidio) : "", sistema: pl.price ? "PRICE" : "SAC", situacao: pl.caminho === "planta" ? "planta" : s.situacao });
            Loja.salvar(); window.App.desenhar();
          };
          return;
        }
        const av = [];
        const comp = x.renda ? esc1.primeira / x.renda : 0;
        if (!x.renda) av.push(["aviso", "Informe a renda", "Sem ela não dá para conferir faixa, juros e limite da parcela."]);
        else if (!x.faixa) av.push(["aviso", "Renda acima do programa", `A renda passa de R$ 13.000. Foi usada uma taxa de ${pct(x.taxa, 2)}; ajuste conforme o banco.`]);
        if (x.faixa && x.preco > x.faixa.teto) av.push(["perigo", "Preço acima do teto", `Para a ${x.faixa.nome}, o limite é ${brl0(x.faixa.teto)} (varia por cidade nas Faixas 1 e 2).`]);
        if (x.subsidio && x.faixa && !["1", "2"].includes(x.faixa.id)) av.push(["perigo", "Sem subsídio nesta faixa", "O subsídio vale só para as Faixas 1 e 2. Retire o valor."]);
        if (x.precisa > x.preco * x.R.cotaPadrao + 0.5) av.push(["perigo", "Entrada pequena", `O banco costuma financiar até ${pct(x.R.cotaPadrao, 0)}. Faltam ${brl(x.precisa - x.preco * x.R.cotaPadrao)}.`]);
        if (x.renda && comp > x.R.limiteRenda + 0.0001) av.push(["perigo", "Parcela acima do limite", `A 1ª parcela usa ${pct(comp)} da renda. Para caber, a entrada total (dinheiro + FGTS) precisa ser de cerca de ${brl0(esc1.entradaNecessaria)}.`]);
        if (x.prazo <= 0) av.push(["perigo", "Sem prazo disponível", "Pela idade informada não há prazo de financiamento."]);
        else if (num(x.s.prazo) > x.prazoIdade) av.push(["aviso", "Prazo reduzido", `O máximo para os dados informados é ${x.prazoIdade} meses.`]);
        if (x.s.situacao === "usado") av.push(["aviso", "Imóvel usado", "Nas Faixas 1 a 3 vale a cota comum do programa, segundo a norma de 2026; na Faixa 4, até 60% no Sul e Sudeste. Confirme na simulação do banco e, se for diferente, troque a cota em Ajustes."]);
        if (x.s.situacao === "planta") av.push(["aviso", "Compra na planta", "O saldo é corrigido pelo INCC durante a obra. Use a calculadora Na planta."]);
        if (!x.seguro) av.push(["info", "Seguros estimados", `Sem valor informado, usei MIP de ${pct(x.E.mip, 4)} do saldo (pela idade) e DFI de ${pct(x.E.dfi, 4)} do imóvel ao mês, mais TR de ${pct(x.E.tr, 2)} ao ano. Troque pelos valores da simulação do banco.`]);
        if (x.PRICE.t.linhas.some((l) => l.saldo > x.precisa + 1)) av.push(["aviso", "Price com TR: saldo sobe no começo", "No início a correção pela TR é maior que a amortização da Price, e a dívida cresce por alguns anos antes de cair. No SAC isso não acontece."]);
        else av.push(["info", "TR incluída", `O saldo é corrigido pela TR de ${pct(x.E.tr, 2)} ao ano (ajuste em Ajustes).`]);
        if (x.preco > x.R.tetoSFH) av.push(["perigo", "Acima do teto do SFH", `Acima de ${brl0(x.R.tetoSFH)} não dá para usar FGTS e as condições são de mercado.`]);
        if (!av.some((a) => a[0] === "perigo") && x.renda) av.push(["sucesso", "Dentro dos limites informados", "Ainda depende da análise de crédito e da avaliação do imóvel."]);

        const col = (v) => [brl0(v.limiteRenda), brl(v.primeira), brl(v.ultima), brl0(v.t.totalJuros), brl0(v.t.totalPago), prazoTxt(v.t.meses), brl0(v.entradaNecessaria)];
        const rot = ["Renda permite financiar", "1ª parcela", "Última parcela", "Total de juros", "Total pago ao banco", "Quitação em", "Entrada necessária"];
        const a = col(x.SAC), b = col(x.PRICE);
        if (!x.renda) a[0] = b[0] = "—";

        alvo.innerHTML = `<div class="kpi-row">
          ${kpi({ rotulo: "Valor a financiar", valor: brl0(x.precisa), sub: pct(x.precisa / x.preco, 0) + " do preço", fracao: x.precisa / x.preco, cor: x.precisa > x.preco * x.R.cotaPadrao + .5 ? "var(--down)" : "var(--cy)" })}
          ${kpi({ rotulo: "1ª parcela " + (x.s.sistema === "PRICE" ? "Price" : "SAC"), valor: brl(esc1.primeira), sub: x.renda ? pct(comp) + " da renda" : "informe a renda", fracao: x.renda ? comp : 0, cor: comp > x.R.limiteRenda + .0001 ? "var(--down)" : "var(--up)" })}
          ${kpi({ rotulo: "Faixa", valor: x.faixa ? x.faixa.nome : "—", sub: `${pct(x.taxa, 2)} ao ano, ${x.prazo} meses` })}
        </div>
        ${card("🚨 Atenção", alertas(av), { pad: false })}<div class="espaco"></div>
        ${card("⚖️ SAC x Price", tabela(["Item", "SAC", "Price"], rot.map((r, i) => [r, a[i], b[i]])), { sub: `Com TR de ${pct(x.E.tr, 2)} ao ano e seguros ${x.E.manual ? "informados" : "estimados"}`, pad: false })}<div class="espaco"></div>
        ${card("📉 Saldo devedor", grafico(x.SAC, x.PRICE) || `<div class="empty">Nada a financiar.</div>`)}<div class="espaco"></div>
        ${card("📅 Ano a ano", `<details><summary>Mostrar a tabela (${x.s.sistema === "PRICE" ? "Price" : "SAC"})</summary>${tabela(["Ano", "1ª parcela do ano", "Pago no ano", "Juros no ano", "Saldo no fim"], porAno(esc1.t))}</details>`, { pad: false })}<div class="espaco"></div>
        ${card("💵 Dinheiro na compra", kv([["Entrada + FGTS informados", brl(x.entrada + x.fgts)], ["Entrada necessária no " + (x.s.sistema === "PRICE" ? "Price" : "SAC"), brl(esc1.entradaNecessaria)],
          ["Diferença", brl(x.entrada + x.fgts - esc1.entradaNecessaria), x.entrada + x.fgts >= esc1.entradaNecessaria - .5 ? "up" : "down"], ["ITBI e cartório", "à parte: veja Calculadoras"]]), { pad: false })}`;
      };
      raiz.querySelectorAll("[data-k]").forEach((el) => {
        const alvo = ["renda", "idade"].includes(el.dataset.k) ? p : s;
        el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => { alvo[el.dataset.k] = el.value; Loja.salvar(); atualizar(); });
      });
      atualizar();
    }
  };
})();
