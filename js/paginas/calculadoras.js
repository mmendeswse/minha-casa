/* Calculadoras: método do banco (SFH/MCMV), comparação de propostas, FGTS, taxas e orçamento. */
(function () {
  "use strict";
  const { regras, num, brl, brl0, pct, prazoTxt, esc, campo, selecao, marca, card, kv, alertas, tabela, fontes } = window.UI;
  const C = window.Calc, D = window.Dados;
  let atual = "banco";

  const p2 = (v) => pct(v, 2), p4 = (v) => pct(v, 4);
  const dec = (v, c = 2) => String(+(+v).toFixed(c)).replace(".", ",");
  const lista = (l) => `<ol class="memoria">${l.map(([t, f, r]) => `<li><b>${esc(t)}</b>${f ? `<code>${esc(f)}</code>` : ""}<span>${esc(r)}</span></li>`).join("")}</ol>`;

  // Valores automáticos do método do banco a partir do perfil e das regras.
  function autos(v, bruto) {
    const R = regras(), p = Loja.e.perfil;
    const renda = v.renda, idade = v.idade;
    const faixa = C.faixa(renda, R);
    const vazio = (k) => bruto[k] === undefined || String(bruto[k]).trim() === "";
    const taxa = vazio("taxa") ? C.taxaSugerida(renda, p.cotista, p.norte, R) : v.taxa / 100;
    const prazoIdade = C.prazoMaximo(idade, R);
    const prazo = vazio("prazo") ? prazoIdade : Math.min(Math.round(v.prazo), prazoIdade);
    const mip = vazio("mip") ? C.mipPorIdade(idade || 30, D.SEGUROS.mip) : v.mip / 100;
    const dfi = vazio("dfi") ? D.SEGUROS.dfi / 100 : v.dfi / 100;
    // Fora do programa (SBPE), a Caixa financia até 80% no SAC e 70% na Price.
    const cota = vazio("cota") ? (!faixa && renda > 0 && bruto.sistema === "PRICE" ? R.cotaPrice : R.cotaPadrao) : Math.min(1, v.cota / 100);
    const tr = vazio("tr") ? R.trAnual : v.tr / 100;
    const limite = vazio("limite") ? R.limiteRenda : v.limite / 100;
    return { R, faixa, taxa, prazo, prazoIdade, mip, dfi, cota, limite, tr, vazio };
  }

  const CALCS = {
    banco: {
      nome: "🏦 Financiamento (como o banco calcula)", curto: "🏦 Método do banco", sub: "Juros, TR, seguros MIP e DFI, taxa de administração, cota, 30% da renda e CET",
      campos: () => {
        const p = Loja.e.perfil, s = Loja.e.sim;
        return ["👤 Quem compra", ["renda", "Renda familiar bruta (R$)", p.renda], ["idade", "Idade do mais velho", p.idade],
          "🏡 Imóvel e entrada", ["preco", "Preço de compra (R$)", s.preco], ["avaliacao", "Avaliação do banco (R$)", "", "igual ao preço"],
          ["entrada", "Entrada em dinheiro (R$)", s.entrada || p.dinheiro], ["fgts", "FGTS (R$)", s.fgts || p.fgts], ["subsidio", "Subsídio / desconto (R$)", s.subsidio],
          "📐 Condições do banco", ["taxa", "Juros nominais ao ano (%)", "", "pela faixa"], ["prazo", "Prazo (meses)", "", "pela idade"],
          ["tr", "TR prevista ao ano (%)", "", dec(regras().trAnual * 100) + " (12 meses)"], ["cota", "Cota financiada (%)", "", "padrão"], ["limite", "Parcela máxima (% da renda)", "", "30"],
          "🛡️ Seguros e tarifas", ["mip", "MIP (% ao mês do saldo)", "", "pela idade"], ["dfi", "DFI (% ao mês do imóvel)", "", dec(D.SEGUROS.dfi, 4)],
          ["taxaAdm", "Taxa de administração (R$/mês)", "", "0"], ["tarifas", "Tarifas pagas no ato (R$)", "", "avaliação etc."]];
      },
      escolhas: [["sistema", "Sistema de amortização", [["SAC", "SAC (parcela cai)"], ["PRICE", "Price (parcela fixa)"]]]],
      conta(v, bruto) {
        const a = autos(v, bruto), sis = bruto.sistema || "SAC";
        const base = v.avaliacao > 0 ? Math.min(v.preco, v.avaliacao) : v.preco;
        const precisa = Math.max(0, v.preco - v.entrada - v.fgts - v.subsidio);
        const limCota = base * a.cota, parcMax = v.renda * a.limite;
        const o = { sistema: sis, anual: a.taxa, meses: a.prazo, trAnual: a.tr, mip: a.mip, dfi: a.dfi, valorImovel: base, taxaAdm: v.taxaAdm };
        const limRenda = v.renda ? C.financiavelBanco({ ...o, parcelaMax: parcMax }) : Infinity;
        const fin = Math.max(0, Math.min(precisa, limCota, limRenda));
        const t = C.tabelaBanco({ ...o, valor: fin }), semTR = C.tabelaBanco({ ...o, valor: fin, trAnual: 0 });
        const l1 = t.linhas[0] || { parcela: 0, juros: 0, amort: 0, mip: 0, dfi: 0, adm: 0 }, ult = t.linhas[t.linhas.length - 1] || l1;
        const c = C.cet(fin, v.tarifas, semTR.linhas.map((l) => l.parcela));
        const falta = Math.max(0, precisa - fin), comp = v.renda ? l1.parcela / v.renda : 0;
        const im = (m) => (m * 100).toLocaleString("pt-BR", { maximumFractionDigits: 4 }) + "%";

        const av = [];
        if (!v.preco) av.push(["info", "Informe o preço", "Os dados do seu perfil e do simulador já entram como ponto de partida."]);
        else {
          if (!v.renda) av.push(["aviso", "Informe a renda", "Sem ela não dá para checar o limite de 30%."]);
          else if (!a.faixa) av.push(["perigo", "Renda fora do programa", "Acima de R$ 13.000 o financiamento segue as regras de mercado (SBPE), com juros maiores."]);
          if (a.faixa && v.preco > a.faixa.teto) av.push(["perigo", "Preço acima do teto da faixa", `Teto da ${a.faixa.nome}: ${brl0(a.faixa.teto)}.`]);
          if (v.avaliacao > 0 && v.avaliacao < v.preco) av.push(["aviso", "Avaliação menor que o preço", `O banco calcula sobre ${brl0(v.avaliacao)}. A diferença sai do seu bolso: renegocie o preço.`]);
          if (falta > 0) av.push(["perigo", `Faltam ${brl0(falta)} de entrada`, fin === limRenda ? "O limite de 30% da renda segurou o valor. Aumente a entrada, o prazo ou some renda." : "A cota financiada segurou o valor. Aumente a entrada ou use FGTS e subsídio."]);
          if (v.renda && comp > a.limite + 0.0001) av.push(["perigo", "Parcela acima do limite", `${pct(comp)} da renda.`]);
          if (a.prazo < a.R.prazoMax) av.push(["info", "Prazo limitado pela idade", `Até ${a.prazo} meses (idade + prazo até 80 anos e 6 meses).`]);
          if (!a.tr) av.push(["info", "Sem TR", "A TR corrige o saldo todo mês. Nos últimos 12 meses ela somou cerca de 2%: com ela, parcelas e total pago sobem."]);
          if (v.preco > a.R.tetoSFH) av.push(["perigo", "Acima do teto do SFH", `Imóveis acima de ${brl0(a.R.tetoSFH)} ficam fora do SFH: não dá para usar FGTS e as condições são outras.`]);
          if (!a.faixa && v.renda && sis === "PRICE" && a.vazio("cota")) av.push(["info", "Price fora do programa", "Na Caixa, a cota cai para 70% na Price (80% no SAC)."]);
          if (sis === "PRICE") av.push(["info", "Price", "A parcela começa menor, mas você paga mais juros no total. Alguns bancos só oferecem SAC no programa."]);
        }

        const passos = [
          ["1. Faixa e juros", a.faixa ? `renda ${brl(v.renda)} → ${a.faixa.nome}` : "renda fora das faixas", `${p2(a.taxa)} ao ano (nominal)${a.vazio("taxa") ? " · automática pela faixa" : ""}`],
          ["2. Taxa mensal e efetiva", `mensal = ${p2(a.taxa)} ÷ 12 · efetiva = (1 + mensal)¹² − 1`, `${im(a.taxa / 12)} ao mês · ${p2(C.efetivaDeNominal(a.taxa))} ao ano efetiva · + TR ${p2(a.tr)} ao ano`],
          ["3. Prazo", `idade ${v.idade || "?"} anos → máx. 966 − idade × 12, limitado a 420`, `${a.prazo} meses (${prazoTxt(a.prazo)})`],
          ["4. Valor considerado", "menor entre preço e avaliação", brl(base)],
          ["5. Limite pela cota", `${brl0(base)} × ${pct(a.cota, 0)}`, brl(limCota)],
          ["6. Parcela máxima", `${brl(v.renda)} × ${pct(a.limite, 0)}`, v.renda ? brl(parcMax) : "—"],
          ["7. Limite pela renda", sis === "SAC" ? "(parcela máx. − DFI − taxa) ÷ (1/prazo + juros mensais + MIP)" : "(parcela máx. − DFI − taxa) ÷ (fator Price + MIP)", Number.isFinite(limRenda) ? brl(limRenda) : "—"],
          ["8. Quanto você precisa", `preço − entrada − FGTS − subsídio`, brl(precisa)],
          ["9. Valor financiado", "menor entre 5, 7 e 8", brl(fin)],
          ["10. 1ª parcela", `amortização ${brl(l1.amort)} + juros ${brl(l1.juros)} + MIP ${brl(l1.mip)} + DFI ${brl(l1.dfi)} + taxa ${brl(l1.adm)}`, brl(l1.parcela)],
          ["11. Comprometimento da renda", `${brl(l1.parcela)} ÷ ${brl(v.renda)}`, v.renda ? pct(comp) : "—"],
          ["12. CET", `taxa que iguala ${brl0(fin - v.tarifas)} recebidos às parcelas (com seguros e tarifas, sem TR)`, `${p2(c.anual)} ao ano`]
        ];
        const extra = fin ? card("🧩 Composição da 1ª parcela", kv([
          ["📉 Amortização (abate a dívida)", brl(l1.amort)], ["💸 Juros", brl(l1.juros)], ["🛡️ MIP (morte e invalidez)", `${brl(l1.mip)} · ${im(a.mip)} do saldo`],
          ["🏠 DFI (danos ao imóvel)", `${brl(l1.dfi)} · ${im(a.dfi)} do imóvel`], ["🏦 Taxa de administração", brl(l1.adm)], ["🧾 Total", brl(l1.parcela)]]), { pad: false })
          + `<div class="espaco"></div>` + card("📅 Ano a ano", `<details><summary>Mostrar a evolução</summary>${tabela(["Ano", "1ª parcela do ano", "Juros no ano", "Seguros e taxas", "Correção TR", "Saldo no fim"], porAno(t))}</details>`, { pad: false }) : "";
        return {
          linhas: [["Valor financiado", brl(fin)], ["Entrada necessária (com FGTS e subsídio)", brl(v.preco - fin), falta ? "down" : ""],
            ["1ª parcela", brl(l1.parcela)], ["Última parcela", brl(ult.parcela)], ["Comprometimento da renda", v.renda ? pct(comp) : "—", comp > a.limite + 0.0001 ? "down" : "up"],
            ["Juros: nominal · efetiva ao ano", `${p2(a.taxa)} · ${p2(C.efetivaDeNominal(a.taxa))}`], ["CET ao ano", p2(c.anual)],
            ["Total de juros", brl0(t.juros)], ["Total de seguros e taxas", brl0(t.seguros + t.adm)], ["Correção pela TR", brl0(t.correcao)], ["Total pago ao banco", brl0(t.pago)]],
          av, passos, extra, rodape: fontes("juros", "tr", "caixaSbpe", "mip", "sfh", "cmn3517")
        };
      }
    },
    comparar: {
      nome: "⚖️ Comparar propostas de bancos", curto: "⚖️ Comparar bancos", sub: "Quem tem o menor CET para o mesmo valor e prazo",
      campos: () => ["📋 Mesmo financiamento", ["valor", "Valor financiado (R$)"], ["prazo", "Prazo (meses)", "420"],
        ...[1, 2, 3].flatMap((k) => [`🏦 Banco ${k}`, [`nome${k}`, "Nome", "", "Banco " + k, "text"], [`taxa${k}`, "Juros nominais ao ano (%)"], [`seg${k}`, "Seguros e taxas no 1º mês (R$)"], [`tar${k}`, "Tarifas no ato (R$)"]])],
      escolhas: [["sistema", "Sistema", [["SAC", "SAC"], ["PRICE", "Price"]]]],
      conta(v, bruto) {
        const sis = bruto.sistema || "SAC", meses = Math.min(Math.round(v.prazo) || 0, 420);
        const ofs = [1, 2, 3].filter((k) => v["taxa" + k] > 0).map((k) => {
          // Seguros variam com o saldo: aproxima pela proporção do 1º mês (MIP sobre o saldo).
          const mip = v.valor ? v["seg" + k] / v.valor : 0;
          const t = C.tabelaBanco({ sistema: sis, valor: v.valor, anual: v["taxa" + k] / 100, meses, mip, dfi: 0, valorImovel: 0, taxaAdm: 0 });
          const c = C.cet(v.valor, v["tar" + k], t.linhas.map((l) => l.parcela));
          return { nome: String(bruto["nome" + k] || "Banco " + k), taxa: v["taxa" + k] / 100, p1: t.linhas.length ? t.linhas[0].parcela : 0, total: t.pago + v["tar" + k], cet: c.anual };
        });
        const melhor = ofs.length ? ofs.reduce((x, y) => (y.cet < x.cet ? y : x)) : null;
        const av = [];
        if (ofs.length < 2) av.push(["info", "Preencha ao menos 2 bancos", "Use os números da simulação oficial de cada um."]);
        else {
          const pior = ofs.reduce((x, y) => (y.total > x.total ? y : x));
          av.push(["sucesso", `${melhor.nome} tem o menor CET`, `Diferença de ${brl0(pior.total - melhor.total)} no total pago contra ${pior.nome}.`]);
          av.push(["info", "Compare pelo CET", "A menor taxa nem sempre é a mais barata: seguros e tarifas mudam o custo real. Lembre da portabilidade depois."]);
        }
        return {
          linhas: ofs.map((o) => [`${o === melhor && ofs.length > 1 ? "🏆 " : ""}${o.nome}`, `1ª ${brl(o.p1)} · CET ${p2(o.cet)} · total ${brl0(o.total)}`]),
          av,
          passos: [["Como comparamos", "mesmo valor, prazo e sistema; seguros proporcionais ao saldo", "CET = taxa que iguala o valor recebido (menos tarifas) às parcelas"]],
          extra: window.Indicadores ? window.Indicadores.tabelaBancos() : ""
        };
      }
    },
    fgts: {
      nome: "💼 Usar o FGTS no financiamento", curto: "💼 FGTS", sub: "Reduzir o prazo ou reduzir a parcela",
      campos: () => [["saldo", "Saldo devedor hoje (R$)"], ["taxa", "Juros nominais ao ano (%)"], ["prazo", "Prazo restante (meses)"], ["valor", "Valor do FGTS a usar (R$)", Loja.e.perfil.fgts], ["seg", "Seguros e taxas por mês (R$)"]],
      escolhas: [["sistema", "Sistema", [["SAC", "SAC"], ["PRICE", "Price"]]]],
      conta(v, bruto) {
        const sis = bruto.sistema || "SAC", meses = Math.min(Math.round(v.prazo), 420), i = v.taxa / 100;
        const mip = v.saldo ? v.seg / v.saldo : 0;
        const o = { sistema: sis, anual: i, mip, dfi: 0, valorImovel: 0, taxaAdm: 0 };
        const novo = Math.max(0, v.saldo - v.valor);
        const hoje = C.tabelaBanco({ ...o, valor: v.saldo, meses });
        // Reduzir parcela: mesmo prazo, saldo menor.
        const parc = C.tabelaBanco({ ...o, valor: novo, meses });
        // Reduzir prazo: mantém a 1ª parcela de hoje (amortização igual no SAC, parcela igual na Price).
        let mPrazo = 0;
        if (novo > 0 && hoje.linhas.length) {
          const alvo = hoje.linhas[0].parcela;
          mPrazo = meses;
          for (let m = 1; m <= meses; m++) {
            const t = C.tabelaBanco({ ...o, valor: novo, meses: m });
            if (t.linhas.length && t.linhas[0].parcela <= alvo + 0.01) { mPrazo = m; break; }
          }
        }
        const prz = C.tabelaBanco({ ...o, valor: novo, meses: mPrazo });
        const p1 = (t) => (t.linhas.length ? t.linhas[0].parcela : 0);
        return {
          linhas: [["Hoje: parcela · prazo", v.saldo ? `${brl(p1(hoje))} · ${prazoTxt(hoje.meses)}` : "—"],
            ["Saldo depois do FGTS", brl(novo)],
            ["🅰️ Reduzir prazo: quitação em", v.saldo ? prazoTxt(prz.meses) : "—", "up"], ["🅰️ Juros economizados", brl0(hoje.juros - prz.juros), "up"],
            ["🅱️ Reduzir parcela: nova parcela", v.saldo ? brl(p1(parc)) : "—", "up"], ["🅱️ Juros economizados", brl0(hoje.juros - parc.juros), "up"]],
          av: [["info", "Reduzir prazo economiza mais juros", "Reduzir a parcela dá folga no orçamento. Escolha conforme seu aperto mensal."],
            ...D.FGTS_USOS.map(([e, t, d]) => ["info", `${e} ${t}`, d])],
          passos: [["Prazo", "procura o menor prazo em que a 1ª parcela não passa da parcela de hoje", `${mPrazo || "—"} meses`], ["Parcela", "mesmo prazo, saldo menor", brl(p1(parc))]],
          rodape: fontes("fgts")
        };
      }
    },
    taxas: {
      nome: "📈 Conversor de taxas", curto: "📈 Taxas", sub: "Nominal, efetiva, mensal e anual",
      campos: () => [["nominal", "Taxa nominal ao ano (%)", "", "ex.: 8,16"], ["efetiva", "Taxa efetiva ao ano (%)", "", "ex.: 8,47"], ["mensal", "Taxa mensal (%)", "", "ex.: 0,68"]],
      conta(v) {
        const l = [];
        if (v.nominal) l.push(["Nominal → mensal", p4(v.nominal / 1200)], ["Nominal → efetiva ao ano", p4(C.efetivaDeNominal(v.nominal / 100))]);
        if (v.efetiva) l.push(["Efetiva → mensal", p4(C.mensalDeAnual(v.efetiva / 100))], ["Efetiva → nominal ao ano", p4(C.nominalDeEfetiva(v.efetiva / 100))]);
        if (v.mensal) l.push(["Mensal → nominal ao ano", p4(v.mensal * 12 / 100)], ["Mensal → efetiva ao ano", p4(Math.pow(1 + v.mensal / 100, 12) - 1)]);
        return { linhas: l.length ? l : [["Preencha uma taxa", "—"]],
          av: [["info", "Nominal x efetiva", "O banco divulga as duas. A nominal ÷ 12 é a taxa do mês; a efetiva mostra o custo real no ano, com juros sobre juros. O CET soma seguros e tarifas."]],
          passos: [["Mensal", "nominal ÷ 12", ""], ["Efetiva", "(1 + mensal)¹² − 1", ""], ["Da efetiva para a mensal", "(1 + efetiva)^(1/12) − 1", ""]],
          rodape: fontes("bcCalc", "cmn3517") };
      }
    },
    juros: {
      nome: "⚖️ Juros abusivos? (taxa x média do Banco Central)", curto: "⚖️ Juros abusivos", sub: "Descubra a taxa real do contrato e compare com a média do mercado no mês em que assinou",
      campos: () => ["💳 O contrato", ["valor", "Valor liberado (R$)", "", "o que caiu na conta, sem tarifas", "dica"], ["parcelas", "Número de parcelas"], ["parcela", "Valor da parcela (R$)"],
        ["informada", "Taxa escrita no contrato (% ao mês)", "", "opcional", "dica"],
        "🏦 Média do Banco Central", ["media", "Taxa média da modalidade (% ao mês)", "", "no imobiliário vem da última média; nas outras, consulte o BC", "dica"]],
      escolhas: [["modalidade", "Modalidade do contrato", [["imob", "🏠 Financiamento imobiliário (taxa de mercado)"], ["imobReg", "🏠 Financiamento imobiliário (SFH, taxas reguladas)"],
        ["pessoal", "💵 Crédito pessoal não consignado"], ["consignado", "🧾 Crédito consignado"], ["veiculo", "🚗 Financiamento de veículo"],
        ["cheque", "🏧 Cheque especial"], ["cartao", "💳 Cartão de crédito (rotativo ou parcelado)"], ["outro", "📄 Outra modalidade"]]]],
      conta(v, bruto) {
        const mod = bruto.modalidade || "imob", I = (window.Indicadores && window.Indicadores.info()) || {};
        const auto = mod === "imob" && I.mediaMercado ? { m: C.mensalDeAnual(I.mediaMercado.pct / 100), ate: I.mediaMercado.ate }
          : mod === "imobReg" && I.mediaReguladas ? { m: (I.mediaReguladas.pctMes || 0) / 100 || C.mensalDeAnual(I.mediaReguladas.pct / 100), ate: I.mediaReguladas.ate } : null;
        const manual = String(bruto.media || "").trim() !== "";
        const media = manual ? v.media / 100 : auto ? auto.m : 0;
        const r = C.jurosAbusivos({ valor: v.valor, parcelas: v.parcelas, parcela: v.parcela, media, informada: v.informada / 100 });
        const mesTxt = window.Indicadores ? window.Indicadores.mesTxt : (x) => x;
        const pm = (x) => (x * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) + "% ao mês";
        const rodape = fontes("bcTaxas", "stjTema27", "stjMedia", "dpesp139", "dpespCalc", "dpersCalc", "cmn3517");
        if (!r) return { linhas: [["Preencha valor liberado, parcelas e valor da parcela", "—"]],
          av: [["info", "Como funciona", "Com o valor que você recebeu, o número de parcelas e o valor de cada uma, a calculadora descobre a taxa real do contrato e compara com a média que o Banco Central divulga para a mesma modalidade e o mesmo mês. As Defensorias Públicas usam este método."]], rodape };
        const CL = { vantajosa: ["sucesso", "✅ Abaixo da média", "A taxa do contrato está abaixo da média do mercado para a modalidade."],
          media: ["sucesso", "🟢 Dentro da média", "Até 20% acima da média é considerado normal pelas calculadoras das Defensorias."],
          acima: ["aviso", "🟡 Acima da média: atenção", "Entre 20% e 50% acima da média. Peça ao banco a planilha de evolução e o CET, e compare com propostas de outros bancos."],
          abusiva: ["perigo", "🔴 Possível abusividade", "Mais de 50% acima da média (1,5 vez). Muitos tribunais usam esse parâmetro para rever juros. Reúna o contrato e os comprovantes e procure a Defensoria Pública, o Procon ou um advogado."] };
        const linhas = [["Taxa real do contrato", `${pm(r.mensal)} · ${pct(r.anual, 2)} ao ano`], ["Total que você vai pagar", brl(r.total)], ["Só de juros e encargos", brl(r.juros)]];
        if (media > 0) {
          linhas.push(["Média do Banco Central", `${pm(media)}${!manual && auto ? ` · ${mesTxt(auto.ate)}` : ""}`],
            ["Contrato ÷ média", dec(r.razao, 2) + " vez" + (r.razao >= 2 ? "es" : ""), r.razao > 1.5 ? "down" : r.razao <= 1.2 ? "up" : ""],
            ["Parcela se fosse na média", brl(r.parcelaMedia)], ["Você paga a mais que na média", brl(r.excesso), r.excesso > 0 ? "down" : ""]);
        }
        const av = [];
        if (media > 0) av.push(CL[r.classe]);
        else av.push(["aviso", "Falta a taxa média", "Informe a taxa média da modalidade no mês em que assinou. Ela está no site do Banco Central, em “Taxas de juros” (link nas fontes abaixo). Use a média do mês da contratação, não a de hoje."]);
        if (r.escondido) av.push(["aviso", "A parcela embute mais que os juros escritos", `O contrato diz ${pm(v.informada / 100)}, mas a parcela corresponde a ${pm(r.mensal)}. A diferença costuma ser tarifa, seguro ou IOF financiados. Confira o CET: ele deve estar no contrato (Resolução CMN 3.517/2007).`]);
        if (manual && auto) av.push(["info", "Você trocou a média automática", `A última média do BC para esta modalidade é ${pm(auto.m)} (${mesTxt(auto.ate)}). Para contratos antigos, use a do mês da assinatura.`]);
        if (mod.startsWith("imob")) av.push(["info", "Financiamento imobiliário tem correção", "Se o contrato tem TR, IPCA ou INCC, a parcela muda com o tempo. Use a parcela sem a correção (a primeira, ou a da planilha sem TR) para comparar só os juros."]);
        av.push(["info", "Não é parecer jurídico", "O STJ decide que juros acima da média, sozinhos, não provam abuso: é preciso mostrar vantagem exagerada no caso concreto (REsp 1.061.530, Tema 27). A comparação é o ponto de partida que Defensorias e advogados usam. Leve este resultado, o contrato e os comprovantes."]);
        return { linhas, av,
          passos: [["Taxa real", "acha a taxa i que faz valor liberado = Σ parcela ÷ (1 + i)^k (fluxo de caixa)", pm(r.mensal)],
            ["Ao ano", "(1 + i)¹² − 1", pct(r.anual, 2)],
            ...(media > 0 ? [["Comparação", "taxa do contrato ÷ média do Banco Central", dec(r.razao, 2)],
              ["Faixas", "até 1,2: normal · 1,2 a 1,5: atenção · acima de 1,5: possível abuso", ""],
              ["Parcela na média", "valor × média ÷ (1 − (1 + média)^−parcelas)", brl(r.parcelaMedia)],
              ["Pago a mais", "(parcela − parcela na média) × parcelas", brl(r.excesso)]] : [])],
          rodape };
      }
    },
    orcamento: {
      nome: "💳 Cabe no bolso?", curto: "💳 Orçamento", sub: "Quanto sobra por mês com a casa nova",
      campos: () => [["liquida", "Renda líquida (R$)", Loja.e.perfil.liquida], ["despesas", "Despesas atuais, sem aluguel (R$)", Loja.e.perfil.despesas], ["parcela", "Parcela do financiamento (R$)"], ["construtora", "Parcela da construtora (R$)"], ["condo", "Condomínio (R$)"], ["iptu", "IPTU por ano (R$)"], ["contas", "Luz, água, gás, internet novas (R$)"], ["manut", "Manutenção e reparos (R$)"], ["reserva", "Reserva já guardada (R$)"]],
      conta(v) {
        const casa = v.parcela + v.construtora + v.condo + v.iptu / 12 + v.contas + v.manut;
        const sobra = v.liquida - v.despesas - casa;
        const gasto = v.despesas + casa;
        const av = [];
        if (!v.liquida || !v.despesas) av.push(["aviso", "Preencha renda e despesas", "Sem os dois valores a sobra não é confiável."]);
        else if (sobra < 0) av.push(["perigo", "Não cabe", "O mês fecha no negativo. Reduza o preço ou aumente a entrada."]);
        else if (sobra < v.liquida * 0.1) av.push(["aviso", "Muito apertado", "Sobra menos de 10% da renda líquida."]);
        else av.push(["sucesso", "Há folga", "Mantenha a reserva para imprevistos."]);
        if (v.liquida && casa / v.liquida > 0.35) av.push(["aviso", "Casa pesa mais de 35% da renda líquida", "O banco olha a renda bruta; o seu mês vive da líquida."]);
        const mostra = v.liquida && v.despesas;
        return { linhas: [["Custo mensal da casa nova", brl(casa)], ["Peso na renda líquida", v.liquida ? pct(casa / v.liquida) : "—"], ["Sobra por mês", mostra ? brl(sobra) : "—", mostra ? (sobra < 0 ? "down" : "up") : ""], ["Reserva sugerida (6 meses)", brl(gasto * 6)], ["Reserva cobre", gasto ? (v.reserva / gasto).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mês(es)" : "—"]], av,
          passos: [["Custo da casa", "parcela + construtora + condomínio + IPTU ÷ 12 + contas + manutenção", brl(casa)], ["Sobra", "renda líquida − despesas − custo da casa", mostra ? brl(sobra) : "—"]] };
      }
    },
    planta: {
      nome: "🏗️ Na planta", curto: "🏗️ Na planta", sub: "Fluxo da construtora, saldo e correção pelo INCC",
      campos: () => [["preco", "Preço anunciado (R$)"], ["ato", "Ato / sinal (R$)"], ["qtdMensais", "Qtde. de mensais"], ["mensal", "Valor da mensal (R$)"], ["qtdAnuais", "Qtde. de intermediárias"], ["anual", "Valor da intermediária (R$)"], ["chaves", "Nas chaves (R$)"], ["qtdPos", "Qtde. pós-chaves"], ["pos", "Valor pós-chaves (R$)"], ["fgts", "FGTS (R$)"], ["subsidio", "Subsídio confirmado (R$)"], ["mesesEntrega", "Meses até a entrega"], ["incc", "INCC ao ano (%)", dec(regras().incc * 100)]],
      conta(v) {
        const r = C.naPlanta({ ...v, incc: v.incc / 100 });
        const av = [];
        if (!v.preco) av.push(["info", "Informe o preço", "Copie os valores do folheto ou da proposta."]);
        else {
          if (v.qtdPos) av.push(["aviso", "Há parcelas depois das chaves", "Elas somam à parcela do banco e podem ter juros."]);
          if (r.saldoCorrigido > v.preco * regras().cotaPadrao) av.push(["perigo", "Saldo maior que a cota financiada", `O banco pode não cobrir. Reserve ao menos ${brl0(r.saldoCorrigido - v.preco * regras().cotaPadrao)} a mais.`]);
          av.push(["info", "Juros de obra", "No financiamento na planta (plano associativo), durante a obra você paga só juros e encargos ao banco; a amortização começa depois. Não podem ser cobrados após o prazo de entrega com tolerância."]);
        }
        return { linhas: [["Total pago à construtora (sem correção)", brl(r.construtora)], ["Percentual do preço", v.preco ? pct(r.construtora / v.preco) : "—"], ["Saldo para o banco hoje", brl(r.saldo)], ["Correção estimada pelo INCC", brl(r.correcao)], ["Saldo estimado na entrega", brl(r.saldoCorrigido)]], av,
          passos: [["Pago à construtora", "ato + mensais + intermediárias + chaves + pós-chaves", brl(r.construtora)], ["Saldo", "preço − construtora − FGTS − subsídio", brl(r.saldo)], ["Correção", `saldo × ((1 + INCC)^(meses ÷ 12) − 1)`, brl(r.correcao)]] };
      }
    },
    custos: {
      nome: "🧾 Custos da compra", curto: "🧾 Custos", sub: "ITBI, cartório e outros gastos fora da entrada",
      campos: () => [["preco", "Preço do imóvel (R$)", Loja.e.sim.preco], ["itbiPct", "ITBI (%)", dec(regras().itbiPct * 100)], ["isencaoAte", "Isenção de ITBI até (R$)", dec(regras().itbiIsencao)], ["cartorio", "Cartório: registro e taxas (R$)"], ["avaliacao", "Tarifa de avaliação do banco (R$)"], ["mudanca", "Mudança, móveis e reparos (R$)"]],
      marcas: [["isento", "Tenho direito à isenção de ITBI (confira na prefeitura)"], ["primeiro", "Primeiro imóvel financiado pelo SFH (50% de desconto no cartório)"]],
      conta(v) {
        const cart = v.primeiro ? v.cartorio / 2 : v.cartorio;
        const r = C.custosCompra({ ...v, cartorio: cart, itbiPct: v.itbiPct / 100 });
        return { linhas: [["ITBI estimado", brl(r.itbi), r.itbi ? "" : "up"], ["Cartório" + (v.primeiro ? " com desconto" : ""), brl(cart)], ["Total de custos", brl(r.total)], ["Percentual do preço", v.preco ? pct(r.total / v.preco) : "—"]],
          av: [["info", "Confira na sua cidade", "Alíquota, base de cálculo e isenção mudam por município. O valor de isenção preenchido é o da cidade de São Paulo em 2026. O desconto de 50% vale para a primeira aquisição residencial financiada pelo SFH (Lei 6.015, art. 290)."]],
          passos: [["ITBI", "preço × alíquota (zero se isento e abaixo do limite)", brl(r.itbi)], ["Total", "ITBI + cartório + avaliação + mudança", brl(r.total)]] };
      }
    },
    juntar: {
      nome: "🐷 Juntar a entrada", curto: "🐷 Juntar entrada", sub: "Quanto tempo falta",
      campos: () => [["alvo", "Valor que preciso (R$)"], ["guardado", "Já tenho (R$)", Loja.e.perfil.dinheiro], ["porMes", "Guardo por mês (R$)", Loja.e.perfil.guarda], ["rend", "Rendimento ao ano (%)", "", "0"]],
      conta(v) {
        const falta = Math.max(0, v.alvo - v.guardado), r = C.mensalDeAnual(v.rend / 100);
        let m = 0, s = v.guardado;
        if (falta > 0) { if (v.porMes <= 0 && r <= 0) m = Infinity; else while (s < v.alvo && m < 1200) { s = s * (1 + r) + v.porMes; m++; } if (m >= 1200) m = Infinity; }
        let quando = "—";
        if (v.alvo && Number.isFinite(m)) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m); quando = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); }
        return { linhas: [["Falta juntar", brl(falta)], ["Tempo", v.alvo ? (Number.isFinite(m) ? prazoTxt(m) : "informe quanto guarda") : "—"], ["Previsão", quando]],
          av: [["info", "Preço também sobe", "A conta não considera a valorização do imóvel. Revise a meta a cada 6 meses."]],
          passos: [["Mês a mês", "saldo × (1 + rendimento mensal) + aporte", ""]] };
      }
    },
    amortizar: {
      nome: "📉 Pagar antes", curto: "📉 Amortizar", sub: "Amortização extra todo mês: reduzir prazo ou parcela",
      campos: () => [["valor", "Saldo financiado (R$)"], ["taxa", "Juros nominais ao ano (%)"], ["prazo", "Prazo restante (meses)"], ["extra", "Extra por mês (R$)"]],
      escolhas: [["sistema", "Sistema", [["SAC", "SAC"], ["PRICE", "Price"]]]],
      conta(v, bruto) {
        const meses = Math.min(Math.round(v.prazo), 600), sis = bruto.sistema || "SAC";
        const o = { sistema: sis, valor: v.valor, anual: v.taxa / 100, meses, mip: 0, dfi: 0, valorImovel: 0, taxaAdm: 0 };
        const a = C.tabelaBanco(o), b = C.tabelaBanco({ ...o, extra: v.extra, modo: "prazo" }), c = C.tabelaBanco({ ...o, extra: v.extra, modo: "parcela" });
        const p = (t, k) => (t.linhas[k] ? brl(t.linhas[k].parcela) : "—");
        return { linhas: [["Sem extra: quitação", a.meses ? prazoTxt(a.meses) : "—"], ["🅰️ Reduzir prazo: quitação", b.meses ? prazoTxt(b.meses) : "—", "up"], ["🅰️ Juros economizados", brl0(a.juros - b.juros), "up"],
          ["🅱️ Reduzir parcela: parcela no 13º mês", `${p(c, 12)} (sem extra: ${p(a, 12)})`, "up"], ["🅱️ Juros economizados", brl0(a.juros - c.juros), "up"]],
          av: [["info", "Guarde a reserva antes", "Amortizar é ótimo, mas sem reserva um imprevisto vira dívida cara. Seguros também caem com o saldo."]],
          passos: [["Reduzir prazo", "mantém a amortização (SAC) ou a parcela (Price) e encurta o prazo", ""], ["Reduzir parcela", "mantém o prazo e recalcula a parcela sobre o saldo menor", ""]] };
      }
    },
    aluguel: {
      nome: "📏 m² e aluguel", curto: "📏 m² e aluguel", sub: "Preço por metro e comparação com alugar",
      campos: () => [["preco", "Preço do imóvel (R$)"], ["area", "Área (m²)"], ["medio", "Preço médio do m² na região (R$)"], ["aluguel", "Aluguel de um imóvel parecido (R$)"], ["juros", "1º mês: juros e seguros (R$)"], ["fixos", "Condomínio de dono, IPTU e manutenção (R$)"]],
      conta(v) {
        const m2 = v.area ? v.preco / v.area : 0, dif = m2 && v.medio ? m2 / v.medio - 1 : null;
        const av = [];
        if (dif !== null && dif < -0.2) av.push(["perigo", "Muito abaixo da região", "Desconto acima de 20% sem explicação é sinal de golpe ou de problema no imóvel."]);
        if (dif !== null && dif > 0.15) av.push(["aviso", "Acima da região", "Peça justificativa e negocie."]);
        av.push(["info", "Comparar com aluguel", "Juros, seguros e custos de dono não voltam para você; a amortização vira patrimônio."]);
        return { linhas: [["Preço por m²", m2 ? brl(m2) : "—"], ["Diferença para a região", dif === null ? "—" : (dif > 0 ? "+" : "") + pct(dif)], ["Custo que não volta, como dono", brl(v.juros + v.fixos)], ["Aluguel", brl(v.aluguel)], ["Aluguel por ano sobre o preço", v.preco ? pct((v.aluguel * 12) / v.preco) : "—"]], av };
      }
    }
  };

  function porAno(t) {
    const anos = [];
    t.linhas.forEach((l, i) => {
      const a = Math.floor(i / 12);
      anos[a] = anos[a] || { juros: 0, seg: 0, cor: 0, saldo: 0, primeira: l.parcela };
      anos[a].juros += l.juros; anos[a].seg += l.mip + l.dfi + l.adm; anos[a].cor += l.correcao; anos[a].saldo = l.saldo;
    });
    return anos.map((a, i) => [i + 1 + "º", brl(a.primeira), brl0(a.juros), brl0(a.seg), brl0(a.cor), brl0(a.saldo)]);
  }

  // Resultado de uma calculadora com os valores salvos (usado no resumo final).
  function resultado(nome) {
    const def = CALCS[nome], g = Loja.e.calc[nome];
    if (!def || !g) return null;
    const reais = def.campos().filter((c) => Array.isArray(c));
    const valor = (id, d) => (g[id] !== undefined ? g[id] : d || "");
    const v = {};
    reais.forEach(([id, , d]) => { v[id] = num(valor(id, d)); });
    (def.marcas || []).forEach(([id]) => { v[id] = !!g[id]; });
    return { nome: def.curto, ...def.conta(v, { ...Object.fromEntries(reais.map(([id, , d]) => [id, valor(id, d)])), ...g }) };
  }

  window.Paginas.calculadoras = {
    titulo: "🧮 Calculadoras",
    resultado, nomes: () => Object.keys(CALCS),
    montar(raiz) {
      const desenhar = () => {
        const def = CALCS[atual];
        const guardado = (Loja.e.calc[atual] = Loja.e.calc[atual] || {});
        const campos = def.campos();
        const reais = campos.filter((c) => Array.isArray(c));
        const valor = (id, d) => (guardado[id] !== undefined ? guardado[id] : d || "");
        raiz.innerHTML = `<div class="abas abas-rolar" role="tablist">${Object.entries(CALCS).map(([k, c]) => `<button role="tab" aria-selected="${k === atual}" class="${k === atual ? "ativo" : ""}" data-calc="${k}">${c.curto}</button>`).join("")}</div>
          <div class="grid"><div class="c5">${card(def.nome, `<div class="campos2">${campos.map((c) => typeof c === "string" ? `<h4 class="span2">${esc(c)}</h4>`
              : campo({ id: c[0], rotulo: c[1], valor: valor(c[0], c[2]), dica: c[3] ? (c[4] === "text" || c[4] === "dica" ? c[3] : "automático: " + c[3]) : "", modo: c[4] === "dica" ? "decimal" : c[4] || "decimal" })).join("")}</div>
            ${(def.escolhas || []).map(([id, rotulo, opcoes]) => selecao({ id, rotulo, opcoes, valor: guardado[id] })).join("")}
            ${(def.marcas || []).map(([id, rotulo]) => marca({ id, rotulo, valor: guardado[id] })).join("")}
            <div class="botoes"><button class="btn" id="zerar">🧹 Limpar campos</button></div>
            ${reais.some((c) => c[3] && c[4] !== "text" && c[4] !== "dica") ? `<p class="nota">💡 Campos com "automático" usam o perfil e as regras do programa quando ficam vazios.</p>` : ""}`, { sub: def.sub })}</div>
            <div class="c7" id="saida"></div></div>`;
        const contar = () => {
          const v = {};
          reais.forEach(([id, , d]) => { v[id] = num(valor(id, d)); });
          (def.marcas || []).forEach(([id]) => { v[id] = !!guardado[id]; });
          const r = def.conta(v, { ...Object.fromEntries(reais.map(([id, , d]) => [id, valor(id, d)])), ...guardado });
          raiz.querySelector("#saida").innerHTML = card("📊 Resultado", kv(r.linhas) + alertas(r.av), { pad: false })
            + (r.passos ? `<div class="espaco"></div>` + card("🧾 Memória de cálculo", lista(r.passos), { sub: "Passo a passo, como o banco faz" }) : "")
            + (r.extra ? `<div class="espaco"></div>` + r.extra : "")
            + (r.rodape ? `<div class="pad2">${r.rodape}</div>` : "");
        };
        window.UI.ligar(raiz, guardado, contar);
        raiz.querySelectorAll("[data-calc]").forEach((b) => (b.onclick = () => { atual = b.dataset.calc; desenhar(); }));
        raiz.querySelector("#zerar").onclick = () => { delete Loja.e.calc[atual]; Loja.salvar(); desenhar(); };
        contar();
      };
      desenhar();
    }
  };
})();
