/* Início: perfil, quanto cabe no bolso e andamento. */
(function () {
  "use strict";
  const { regras, encargos, num, brl, brl0, pct, campo, marca, ligar, card, kpi, alertas, tabela, esc } = window.UI;
  const D = window.Dados, C = window.Calc;

  // Contas a partir do perfil (usadas também por outras guias).
  function capacidade() {
    const p = Loja.e.perfil, R = regras();
    const renda = num(p.renda), idade = num(p.idade);
    const faixa = C.faixa(renda, R);
    const parcela = renda * R.limiteRenda;
    const taxa = C.taxaSugerida(renda, p.cotista, p.norte, R);
    const prazo = C.prazoMaximo(idade, R);
    const seguro = num(Loja.e.sim.seguro), E = encargos(idade);
    const por = (sistema) => {
      // DFI incide sobre o imóvel: aproximado pelo valor financiado ÷ cota.
      const fin = C.financiavelBanco({ sistema, parcelaMax: parcela, anual: taxa, meses: prazo, trAnual: E.tr, mip: E.mip + E.dfi / R.cotaPadrao, dfi: 0, valorImovel: 0, taxaAdm: E.taxaAdm });
      const imovel = C.imovelMaximo({ financiavelRenda: fin, dinheiro: num(p.dinheiro) + num(p.fgts), subsidio: 0, cota: R.cotaPadrao, teto: faixa && faixa.teto });
      return { sistema, fin, imovel };
    };
    return { renda, idade, faixa, parcela, taxa, prazo, seguro, E, sac: por("SAC"), price: por("PRICE"), R };
  }

  window.Paginas.inicio = {
    titulo: "Início",
    montar(raiz) {
      const p = Loja.e.perfil;
      raiz.innerHTML = `<div id="topo"></div>
        <div class="grid">
          <div class="c4">${card("👤 Meu perfil", `
            ${campo({ id: "renda", rotulo: "Renda familiar bruta por mês (R$)", valor: p.renda, ajuda: "Some quem vai assinar. Confirme com o banco quais verbas contam." })}
            <div class="par">${campo({ id: "liquida", rotulo: "Renda líquida (R$)", valor: p.liquida })}${campo({ id: "despesas", rotulo: "Despesas por mês (R$)", valor: p.despesas })}</div>
            <div class="par">${campo({ id: "idade", rotulo: "Idade de quem assina", valor: p.idade, modo: "numeric", ajuda: "Use a do mais velho" })}${campo({ id: "guarda", rotulo: "Guardo por mês (R$)", valor: p.guarda })}</div>
            <div class="par">${campo({ id: "dinheiro", rotulo: "Dinheiro para entrada (R$)", valor: p.dinheiro })}${campo({ id: "fgts", rotulo: "Saldo de FGTS (R$)", valor: p.fgts })}</div>
            ${marca({ id: "cotista", rotulo: "Sou cotista do FGTS (3 anos ou mais no regime)", valor: p.cotista })}
            ${marca({ id: "norte", rotulo: "O imóvel fica no Norte ou Nordeste", valor: p.norte })}
            <p class="nota">Os dados ficam somente neste aparelho.</p>`, { sub: "Preencha para o app calcular" })}</div>
          <div class="c8" id="quanto"></div>
        </div>
        <div class="grid"><div class="c7">${card("🗺️ Passo a passo da primeira compra", `<ol class="passos">${D.ETAPAS.map(([t, d]) => `<li><b>${esc(t.replace(/^\d+\. /, ""))}</b><span>${esc(d)}</span></li>`).join("")}</ol>`, { sub: "Siga na ordem" })}</div>
          <div class="c5" id="atencao"></div></div>`;

      const atualizar = () => {
        const c = capacidade();
        const ck = window.Paginas.checklist.resumo();
        const dc = window.Paginas.documentos.resumo();
        const maxImovel = Math.max(c.sac.imovel, c.price.imovel);
        raiz.querySelector("#topo").innerHTML = `<div class="kpi-row">
          ${kpi({ rotulo: "💳 Parcela máxima", valor: c.renda ? brl(c.parcela) : "—", sub: pct(c.R.limiteRenda, 0) + " da renda bruta", fracao: c.renda ? c.R.limiteRenda : 0 })}
          ${kpi({ rotulo: "🏛️ Faixa do programa", valor: c.renda ? (c.faixa ? c.faixa.nome : "Fora do programa") : "—", sub: c.faixa ? "Imóvel até " + brl0(c.faixa.teto) : "Informe a renda", fracao: c.renda ? c.renda / 13000 : 0, centro: c.faixa ? c.faixa.id : "—" })}
          ${kpi({ rotulo: "🏦 Financiamento (SAC)", valor: c.renda ? brl0(c.sac.fin) : "—", sub: c.renda ? `${pct(c.taxa, 2)} ao ano · ${c.prazo} meses` : "Estimativa", fracao: c.price.fin ? c.sac.fin / c.price.fin : 0, centro: "SAC", cor: "var(--vi)" })}
          ${kpi({ rotulo: "✅ Checklist do imóvel", valor: `${ck.ok} de ${ck.total}`, sub: ck.problemas ? ck.problemas + " com problema" : ck.nome, fracao: ck.total ? ck.ok / ck.total : 0, cor: ck.problemas ? "var(--down)" : "var(--up)" })}
          ${kpi({ rotulo: "📂 Documentos", valor: `${dc.ok} de ${dc.total}`, sub: dc.nome, fracao: dc.total ? dc.ok / dc.total : 0, cor: "var(--acc)" })}
        </div>`;

        let corpo;
        if (!c.renda) corpo = `<div class="empty">Informe sua renda ao lado para ver quanto você pode financiar<br>e o valor aproximado do imóvel.</div>`;
        else {
          const proprios = num(Loja.e.perfil.dinheiro) + num(Loja.e.perfil.fgts);
          const linha = (x) => {
            // com entrada informada, as parcelas são as do imóvel possível; sem ela, as do máximo pela renda
            const fin = x.imovel ? Math.max(0, x.imovel - proprios) : x.fin;
            const tb = C.tabelaBanco({ sistema: x.sistema, valor: fin, anual: c.taxa, meses: c.prazo, trAnual: c.E.tr, mip: c.E.mip, dfi: c.E.dfi, valorImovel: x.imovel || fin / c.R.cotaPadrao, taxaAdm: c.E.taxaAdm });
            const t = { ...tb, totalPago: tb.pago };
            const n = t.linhas.length;
            return [x.sistema === "SAC" ? "SAC (parcela cai)" : "Price (parcela fixa)", brl0(x.fin), x.imovel ? brl0(x.imovel) : "Informe a entrada", brl0(fin), brl(n ? t.linhas[0].parcela : 0), brl(n ? t.linhas[n - 1].parcela : 0), brl0(t.totalPago)];
          };
          corpo = tabela(["Sistema", "Renda permite financiar", "Imóvel até", "Valor financiado", "1ª parcela", "Última", "Total pago"], [linha(c.sac), linha(c.price)])
            + `<p class="nota pad2">"Imóvel até" considera a parcela de ${brl(c.parcela)}, a entrada com FGTS, a cota de ${pct(c.R.cotaPadrao, 0)} e o teto da faixa. Parcelas e total são os do valor financiado.</p>`;
          const avisos = [];
          if (!c.seguro) avisos.push(["info", "Seguros e TR estimados", `MIP de ${pct(c.E.mip, 4)} ao mês pela idade, DFI de ${pct(c.E.dfi, 4)} e TR de ${pct(c.E.tr, 2)} ao ano. Informe o valor do banco no Simulador para trocar.`]);
          if (c.prazo < c.R.prazoMax) avisos.push(["info", "Prazo limitado pela idade", `Idade mais prazo não passam de 80 anos e 6 meses: até ${c.prazo} meses.`]);
          if (!c.idade) avisos.push(["info", "Informe a idade", "Sem ela, o prazo usado é o máximo do programa."]);
          if (num(p.liquida) && num(p.despesas)) {
            const sobra = num(p.liquida) - num(p.despesas) - c.parcela;
            avisos.push(sobra < 0 ? ["perigo", "A parcela máxima não cabe", `Faltariam ${brl(-sobra)} por mês. O banco pode aprovar mais do que o seu orçamento aguenta.`]
              : ["sucesso", "Sobra depois da parcela máxima", `${brl(sobra)} por mês, antes de condomínio, IPTU e contas novas da casa.`]);
          } else avisos.push(["aviso", "Preencha as despesas", "Só assim dá para saber se a parcela cabe de verdade no seu mês."]);
          corpo += alertas(avisos);
        }
        raiz.querySelector("#quanto").innerHTML = card("💰 Quanto posso comprar", corpo, { sub: "Estimativa: quem define o valor é a análise do banco", pad: false });

        const lista = window.Paginas.checklist.pendenciasCriticas();
        const pq = window.Paginas.pesquisa.resumo();
        const ub = (Loja.e.meta || {}).ultimoBackup, diasB = ub ? Math.floor((Date.now() - new Date(ub.em)) / 864e5) : null;
        const lembrete = Loja.e.imoveis.length && (!ub || diasB > 30)
          ? alertas([["aviso", ub ? `💾 Último backup há ${diasB} dias` : "💾 Você ainda não fez backup", "Se o navegador for limpo, dados, fotos e documentos se perdem."]]) + `<p class="mais"><a href="#ajustes">Fazer backup completo →</a></p>` : "";
        const pesq = pq.faltam.length
          ? alertas([["aviso", `${pq.faltam.length} pesquisas essenciais pendentes`, "Crédito, matrícula, vendedor e custos: confira antes de dar sinal."]]) + `<p class="mais"><a href="#pesquisa">Abrir Antes de comprar →</a></p>`
          : "";
        raiz.querySelector("#atencao").innerHTML = card("🚨 Atenção antes de assinar", lembrete + pesq + (lista.length
          ? alertas(lista.slice(0, 6).map((x) => [x.problema ? "perigo" : "aviso", x.texto, x.problema ? "Marcado com problema em " + x.nome : "Item essencial ainda pendente em " + x.nome]))
            + `<p class="mais"><a href="#checklist">Abrir o checklist (${lista.length} itens essenciais)</a></p>`
          : alertas([["sucesso", "Nenhum item essencial pendente", "Mesmo assim, leia o contrato com calma antes de assinar."]])), { sub: "Itens essenciais", pad: false });
      };
      ligar(raiz, p, atualizar);
      atualizar();
    },
    capacidade
  };
})();
