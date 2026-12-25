/* Meu perfil: renda, gastos e o que já está guardado. É a fonte de todas as contas. */
(function () {
  "use strict";
  const { regras, encargos, num, brl, brl0, reais, pct, campo, marca, ligar, card, kpi, alertas, tabela, esc } = window.UI;
  const C = window.Calc;

  // Subsídio previsto: o que você informou ou o da última simulação oficial guardada.
  function subsidio() {
    const p = Loja.e.perfil; if (num(p.subsidio) > 0) return num(p.subsidio);
    const l = (Loja.e.simulacoes || []).filter((s) => num(s.subsidio) > 0).sort((a, b) => String(b.data || "").localeCompare(String(a.data || "")));
    return l.length ? num(l[0].subsidio) : 0;
  }
  // Quanto o perfil permite comprar (usado por quase todas as telas).
  function capacidade() {
    const p = Loja.e.perfil, R = regras();
    const renda = num(p.renda), idade = num(p.idade), faixa = C.faixa(renda, R), parcela = renda * R.limiteRenda;
    const taxa = C.taxaSugerida(renda, p.cotista, p.norte, R), prazo = C.prazoMaximo(idade, R), seguro = num(Loja.e.sim.seguro), E = encargos(idade), sub = faixa ? subsidio() : 0;
    const por = (sistema) => {
      // DFI incide sobre o imóvel: aproximado pelo valor financiado ÷ cota.
      const fin = C.financiavelBanco({ sistema, parcelaMax: parcela, anual: taxa, meses: prazo, trAnual: E.tr, mip: E.mip + E.dfi / R.cotaPadrao, dfi: 0, valorImovel: 0, taxaAdm: E.taxaAdm });
      const imovel = C.imovelMaximo({ financiavelRenda: fin, dinheiro: num(p.dinheiro) + num(p.fgts), subsidio: sub, cota: R.cotaPadrao, teto: faixa && faixa.teto });
      return { sistema, fin, imovel };
    };
    return { renda, idade, faixa, parcela, taxa, prazo, seguro, E, subsidio: sub, sac: por("SAC"), price: por("PRICE"), R };
  }

  window.Paginas.perfil = {
    titulo: "Meu perfil",
    capacidade, subsidio,
    montar(raiz) {
      const p = Loja.e.perfil;
      raiz.innerHTML = `<div class="grid">
          <div class="c6">${card("💼 Renda e gastos", `
            ${campo({ id: "renda", rotulo: "Renda bruta por mês (R$)", valor: p.renda, ajuda: "Antes dos descontos. É ela que define a faixa e o limite da parcela." })}
            <div class="par">${campo({ id: "liquida", rotulo: "Quanto cai na conta (R$)", valor: p.liquida })}${campo({ id: "despesas", rotulo: "Gastos do mês (R$)", valor: p.despesas, ajuda: "Sem o que você guarda" })}</div>
            <div class="par">${campo({ id: "aluguel", rotulo: "Aluguel que pago hoje (R$)", valor: p.aluguel, ajuda: "Deixe zero se não paga" })}${campo({ id: "idade", rotulo: "Idade", valor: p.idade, modo: "numeric", ajuda: "Muda o prazo e o seguro" })}</div>`, { sub: "Só de quem vai assinar" })}
            <div class="espaco"></div>
            ${card("🐷 O que já tenho", `
            <div class="par">${campo({ id: "dinheiro", rotulo: "Dinheiro para a compra (R$)", valor: p.dinheiro })}${campo({ id: "guarda", rotulo: "Guardo por mês (R$)", valor: p.guarda })}</div>
            <div class="par">${campo({ id: "fgts", rotulo: "Saldo de FGTS (R$)", valor: p.fgts })}${campo({ id: "salario", rotulo: "Salário na carteira (R$)", valor: p.salario, ajuda: "Para prever o FGTS dos próximos meses" })}</div>
            ${campo({ id: "subsidio", rotulo: "Subsídio da simulação oficial (R$)", valor: p.subsidio || "", ajuda: "Só se a Caixa já mostrou um valor. Vale para as Faixas 1 e 2." })}`)}</div>
          <div class="c6"><div id="quanto"></div>${card("🙋 Sobre você", `
            ${marca({ id: "cotista", rotulo: "Tenho 3 anos ou mais de carteira assinada, somando tudo (cotista do FGTS)", valor: p.cotista })}
            ${marca({ id: "primeiro", rotulo: "É o meu primeiro imóvel", valor: p.primeiro !== false })}
            ${marca({ id: "dependente", rotulo: "Tenho dependente (filho, cônjuge ou outro)", valor: p.dependente })}
            ${marca({ id: "norte", rotulo: "O imóvel fica no Norte ou no Nordeste", valor: p.norte })}
            <p class="nota">Quem compra sozinho e sem dependente costuma receber subsídio menor. Na simulação da Caixa, essa resposta muda o valor.</p>`)}</div>
        </div>`;

      const atualizar = () => {
        const c = capacidade(), el = raiz.querySelector("#quanto");
        if (!c.renda) { el.innerHTML = card("💰 Quanto posso comprar", `<p class="frase">Preencha a renda bruta para ver a parcela, a faixa do programa e o preço de imóvel que cabe.</p>`) + '<div class="espaco"></div>'; return; }
        const max = Math.max(c.sac.imovel, c.price.imovel), proprios = num(p.dinheiro) + num(p.fgts) + c.subsidio;
        const linha = (x) => {
          // com entrada informada, as parcelas são as do imóvel possível; sem ela, as do máximo pela renda
          const fin = x.imovel ? Math.max(0, x.imovel - proprios) : x.fin;
          const t = C.tabelaBanco({ sistema: x.sistema, valor: fin, anual: c.taxa, meses: c.prazo, trAnual: c.E.tr, mip: c.E.mip, dfi: c.E.dfi, valorImovel: x.imovel || fin / c.R.cotaPadrao, taxaAdm: c.E.taxaAdm }), n = t.linhas.length;
          return [brl0(x.fin), x.imovel ? brl0(x.imovel) : "Informe a entrada", brl0(fin), brl(n ? t.linhas[0].parcela : 0), brl(n ? t.linhas[n - 1].parcela : 0), brl0(t.pago)];
        };
        const a = linha(c.sac), b = linha(c.price), avisos = [];
        if (num(p.liquida) && num(p.despesas)) {
          const sobra = num(p.liquida) - num(p.despesas) + num(p.aluguel) - c.parcela;
          avisos.push(sobra < 0 ? ["perigo", "A parcela máxima não cabe no seu mês", `Faltariam ${reais(-sobra)}. O banco pode aprovar mais do que o seu orçamento aguenta: procure uma parcela de até ${reais(Math.max(0, num(p.liquida) - num(p.despesas) + num(p.aluguel)))}.`]
            : ["sucesso", "A parcela máxima cabe", `Sobrariam ${reais(sobra)} por mês, já sem o aluguel de hoje, antes de condomínio e IPTU.`]);
        } else avisos.push(["aviso", "Falta o que cai na conta e os gastos", "Só com eles dá para saber se a parcela cabe de verdade no seu mês."]);
        if (c.prazo < c.R.prazoMax) avisos.push(["info", "Prazo menor pela idade", `Idade mais prazo não passam de 80 anos e 6 meses: até ${c.prazo} meses.`]);
        const k = window.Paginas.plano.contas(), planta = k.caminho === "planta", quando = k.meses ? `Em ${window.Plan.mesLongo(k.pl.compra)}` : "Hoje";
        el.innerHTML = card("💰 Quanto posso comprar", `
          <p class="frase" style="font-size:17px">${k.maximo ? `${quando}, ${planta ? "na planta" : "num pronto"}, você alcança um imóvel de até <b>${reais(k.maximo)}</b>.` : `O banco pode financiar até <b>${reais(Math.max(c.sac.fin, c.price.fin))}</b>. Informe o que já tem guardado para ver o preço do imóvel.`}</p>
          <p class="frase pad-t">A parcela vai até <b>${reais(c.parcela)}</b>${c.faixa ? ` e você está na <b>${esc(c.faixa.nome)}</b>, com juros de ${pct(c.taxa, 2)} ao ano` : ", fora do Minha Casa, Minha Vida"}. ${k.maximo ? esc(window.Paginas.plano.LIMITE[k.limite]) : ""}</p>
          ${max && (planta || k.meses) ? `<p class="nota">Um pronto hoje, só com a entrada que você já tem: até ${reais(max)}.</p>` : ""}
          <div class="botoes pad-t"><a class="btn primario" href="#plano">${k.meses ? "Ver o plano" : "Montar o plano até a compra"}</a></div>`, { classe: "fixo" })
          + '<div class="espaco"></div>' + alertas(avisos).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 18px"')
          + card("🔎 SAC e Price lado a lado", tabela(["", "SAC (parcela cai)", "Price (parcela fixa)"], ["Renda permite financiar", "Imóvel até", "Valor financiado", "1ª parcela", "Última parcela", "Total pago"].map((r, i) => [r, a[i], b[i]]))
            + `<p class="nota pad2">Juros de ${pct(c.taxa, 2)} ao ano mais TR, cota de ${pct(c.R.cotaPadrao, 0)}, prazo de ${c.prazo} meses${c.subsidio ? `, subsídio de ${reais(c.subsidio)}` : ""}${c.faixa ? ` e teto de ${reais(c.faixa.teto)} da faixa` : ""}. ${c.seguro ? "" : "Seguros estimados pela idade."} Quem define o valor é a análise do banco.</p>`, { pad: false, fechado: true }) + '<div class="espaco"></div>';
      };
      ligar(raiz, p, atualizar);
      atualizar();
    }
  };
})();
