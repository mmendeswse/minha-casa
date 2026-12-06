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
          <div class="c5">${card("👤 Meu perfil", `
            ${campo({ id: "renda", rotulo: "Renda familiar bruta por mês (R$)", valor: p.renda, ajuda: "Some quem vai assinar. Confirme com o banco quais verbas contam." })}
            <div class="par">${campo({ id: "liquida", rotulo: "Renda líquida (R$)", valor: p.liquida })}${campo({ id: "despesas", rotulo: "Despesas por mês (R$)", valor: p.despesas })}</div>
            <div class="par">${campo({ id: "idade", rotulo: "Idade de quem assina", valor: p.idade, modo: "numeric", ajuda: "Use a do mais velho" })}${campo({ id: "guarda", rotulo: "Guardo por mês (R$)", valor: p.guarda })}</div>
            <div class="par">${campo({ id: "dinheiro", rotulo: "Dinheiro para entrada (R$)", valor: p.dinheiro })}${campo({ id: "fgts", rotulo: "Saldo de FGTS (R$)", valor: p.fgts })}</div>
            ${marca({ id: "cotista", rotulo: "Sou cotista do FGTS (3 anos ou mais no regime)", valor: p.cotista })}
            ${marca({ id: "norte", rotulo: "O imóvel fica no Norte ou Nordeste", valor: p.norte })}`, { sub: "Preencha para o app calcular" })}</div>
          <div class="c7"><div id="quanto"></div><div class="espaco"></div><div id="atencao"></div></div>
        </div>
        ${card("🗺️ Passo a passo da primeira compra", `<ol class="passos">${D.ETAPAS.map(([t, d]) => `<li><b>${esc(t.replace(/^\d+\. /, ""))}</b><span>${esc(d)}</span></li>`).join("")}</ol>`, { sub: "9 etapas, da organização às chaves", fechado: true })}`;

      const atualizar = () => {
        const c = capacidade();
        const ck = window.Paginas.checklist.resumo();
        const dc = window.Paginas.documentos.resumo();
        const maxImovel = Math.max(c.sac.imovel, c.price.imovel);
        const feitos = ck.ok + dc.ok, totalItens = ck.total + dc.total;
        raiz.querySelector("#topo").innerHTML = !c.renda
          ? `<div class="boas-vindas"><svg class="bv-ic" viewBox="0 0 512 512" aria-hidden="true"><rect x="8" y="8" width="496" height="496" rx="120" fill="#F3EEE4" stroke="#1F4E8C" stroke-width="16"/><path d="M112 256 256 132l144 124M150 236v140a24 24 0 0 0 24 24h164a24 24 0 0 0 24-24V236" fill="none" stroke="#1F4E8C" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><rect x="208" y="262" width="96" height="96" rx="14" fill="#F2B33D"/><path d="M256 262v96M208 310h96" stroke="#1F4E8C" stroke-width="12"/></svg>
              <div><b>Vamos começar pela sua renda</b><p>Com ela, o app calcula a parcela que cabe no bolso, a faixa do Minha Casa, Minha Vida e o valor aproximado do imóvel. Depois é seguir o roteiro, uma etapa por vez.</p></div>
              <div class="botoes"><button type="button" class="btn primario" id="irRenda">Preencher meu perfil</button>${window.Sync ? '<button type="button" class="btn" id="jaUso">Já uso em outro aparelho</button>' : ""}</div></div>`
          : `<div class="kpi-row">
          ${kpi({ rotulo: "Parcela máxima", valor: brl(c.parcela), sub: pct(c.R.limiteRenda, 0) + " da renda bruta" })}
          ${kpi({ rotulo: "Faixa do programa", valor: c.faixa ? c.faixa.nome : "Fora do programa", sub: c.faixa ? "Imóvel até " + brl0(c.faixa.teto) : "Juros de mercado" })}
          ${kpi({ rotulo: "Imóvel de até", valor: maxImovel ? brl0(maxImovel) : brl0(c.sac.fin), sub: maxImovel ? "Com sua entrada e FGTS" : "Financiamento possível (SAC)" })}
          ${kpi({ rotulo: "Andamento", valor: `${feitos} de ${totalItens}`, sub: ck.problemas ? `${ck.problemas} com problema no checklist` : "Checklist e documentos", fracao: totalItens ? feitos / totalItens : 0, cor: ck.problemas ? "var(--down)" : "var(--up)" })}
        </div>`;

        let corpo = "";
        if (c.renda) {
          const proprios = num(Loja.e.perfil.dinheiro) + num(Loja.e.perfil.fgts);
          const linha = (x) => {
            // com entrada informada, as parcelas são as do imóvel possível; sem ela, as do máximo pela renda
            const fin = x.imovel ? Math.max(0, x.imovel - proprios) : x.fin;
            const tb = C.tabelaBanco({ sistema: x.sistema, valor: fin, anual: c.taxa, meses: c.prazo, trAnual: c.E.tr, mip: c.E.mip, dfi: c.E.dfi, valorImovel: x.imovel || fin / c.R.cotaPadrao, taxaAdm: c.E.taxaAdm });
            const t = { ...tb, totalPago: tb.pago };
            const n = t.linhas.length;
            return [brl0(x.fin), x.imovel ? brl0(x.imovel) : "Informe a entrada", brl0(fin), brl(n ? t.linhas[0].parcela : 0), brl(n ? t.linhas[n - 1].parcela : 0), brl0(t.totalPago)];
          };
          // Métricas nas linhas e sistemas nas colunas: cabe bem em qualquer largura.
          const a = linha(c.sac), b = linha(c.price);
          corpo = tabela(["", "SAC (parcela cai)", "Price (parcela fixa)"], ["Renda permite financiar", "Imóvel até", "Valor financiado", "1ª parcela", "Última parcela", "Total pago"].map((r, i) => [r, a[i], b[i]]))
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
        const irRenda = raiz.querySelector("#irRenda");
        if (irRenda) irRenda.onclick = () => { const r = raiz.querySelector("#renda"); r.scrollIntoView({ block: "center", behavior: "smooth" }); r.focus({ preventScroll: true }); };
        const jaUso = raiz.querySelector("#jaUso");
        if (jaUso) jaUso.onclick = () => window.Sync.abrirEntrar();
        raiz.querySelector("#quanto").innerHTML = !c.renda ? "" : card("💰 Quanto posso comprar", corpo, { sub: "Estimativa: quem define o valor é a análise do banco", pad: false });

        const lista = window.Paginas.checklist.pendenciasCriticas();
        const pq = window.Paginas.pesquisa.resumo();
        const ub = (Loja.e.meta || {}).ultimoBackup, diasB = ub ? Math.floor((Date.now() - new Date(ub.em)) / 864e5) : null;
        const lembrete = Loja.e.imoveis.length && (!ub || diasB > 30)
          ? alertas([["aviso", ub ? `💾 Último backup há ${diasB} dias` : "💾 Você ainda não fez backup", "Se o navegador for limpo, dados, fotos e documentos se perdem."]]) + `<p class="mais"><a href="#ajustes">Fazer backup completo →</a></p>` : "";
        const pesq = pq.faltam.length
          ? alertas([["aviso", `${pq.faltam.length} pesquisas essenciais pendentes`, "Crédito, matrícula, vendedor e custos: confira antes de dar sinal."]]) + `<p class="mais"><a href="#pesquisa">Abrir Antes de comprar →</a></p>`
          : "";
        raiz.querySelector("#atencao").innerHTML = card("🚨 Atenção antes de assinar", lembrete + pesq + (lista.length
          ? alertas(lista.slice(0, 3).map((x) => [x.problema ? "perigo" : "aviso", x.texto, x.problema ? "Marcado com problema em " + x.nome : "Item essencial ainda pendente em " + x.nome]))
            + `<p class="mais"><a href="#checklist">Ver os ${lista.length} itens essenciais →</a></p>`
          : alertas([["sucesso", "Nenhum item essencial pendente", "Mesmo assim, leia o contrato com calma antes de assinar."]])), { sub: "Itens essenciais", pad: false });
      };
      ligar(raiz, p, atualizar);
      atualizar();
    },
    capacidade
  };
})();
