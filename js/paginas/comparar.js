/* Planta x pronto: a mesma pessoa, o mesmo prazo, tudo o que sai do bolso nos dois caminhos. */
(function () {
  "use strict";
  const { num, reais, curto, pct, esc, campo, selecao, card, alertas, tabela } = window.UI;
  const P = window.Plan, C = window.Calc;

  window.Paginas.comparar = {
    titulo: "Planta ou pronto?",
    montar(raiz) {
      const g = (Loja.e.calc.plantaPronto = Loja.e.calc.plantaPronto || {}), vivos = Loja.e.imoveis.filter((i) => i.status !== "descartado");
      const plantas = vivos.filter((i) => i.situacao === "planta"), prontos = vivos.filter((i) => i.situacao !== "planta"), vindo = vivos.find((i) => i.id === window.App.escolhido());
      if (!g.a || (g.a !== "geral" && !plantas.some((i) => i.id === g.a))) g.a = vindo && vindo.situacao === "planta" ? vindo.id : plantas.length ? plantas[0].id : "geral";
      if (!g.b || (g.b !== "livre" && !prontos.some((i) => i.id === g.b))) g.b = vindo && vindo.situacao !== "planta" ? vindo.id : prontos.length ? prontos[0].id : "livre";
      raiz.innerHTML = `<div id="ver"></div><div class="grid"><div class="c5"><section class="card fixo"><header><div class="card-tit"><h2>⚖️ O que comparar</h2></div></header><div class="body pad">
          ${selecao({ id: "a", rotulo: "Na planta", valor: g.a, opcoes: [...plantas.map((i) => [i.id, i.nome]), ["geral", "Simulação livre"]] })}
          <p class="nota" style="margin-top:-6px"><a href="#planta" id="irPl">Ajustar a tabela da construtora</a></p>
          ${selecao({ id: "b", rotulo: "Pronto", valor: g.b, opcoes: [...prontos.map((i) => [i.id, i.nome]), ["livre", "Um imóvel qualquer"]] })}
          <div id="livre"><div class="par">${campo({ id: "preco", rotulo: "Preço do pronto (R$)", valor: g.preco })}${campo({ id: "condominio", rotulo: "Condomínio/mês (R$)", valor: g.condominio })}</div></div>
          <div class="par">${campo({ id: "obraNova", rotulo: "Reforma no pronto (R$)", valor: g.obraNova, ajuda: "Zero se for morar assim" })}${campo({ id: "condPlanta", rotulo: "Condomínio do novo (R$)", valor: g.condPlanta, ajuda: "Previsão da construtora" })}</div>
          ${selecao({ id: "anos", rotulo: "Olhar até", valor: g.anos || "10", opcoes: [["5", "5 anos"], ["10", "10 anos"], ["15", "15 anos"], ["20", "20 anos"]] })}</div></section></div>
          <div class="c7"><section class="card fixo"><header><div class="card-tit"><h2>📈 Quanto já saiu do bolso</h2><div class="sub">Somado mês a mês, com aluguel, imposto e condomínio</div></div></header><div class="body pad"><div id="linhasC"></div></div></section><div class="espaco"></div><div id="tab"></div></div></div>`;
      const $ = (s) => raiz.querySelector(s);
      const atualizar = () => {
        $("#livre").hidden = g.b !== "livre"; $("#irPl").href = g.a === "geral" ? "#planta" : "#planta/" + g.a;
        window.Paginas.planta.partida(g.a);
        const f = window.Paginas.planta.caixaDe(g.a).fluxo, limpa = (h) => { $("#ver").innerHTML = h; $("#linhasC").innerHTML = ""; $("#tab").innerHTML = ""; };
        if (!num(f.preco)) { limpa(alertas([["info", "Comece pelo preço na planta", "Informe o preço em \"Na planta\" ou guarde um apartamento na planta em Imóveis."]]).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 18px"')); return; }
        if (!num(f.ato) && !num(f.mensal)) window.Paginas.planta.sugerir(g.a);
        // mesma tabela nos dois lados: se com SAC a parcela passar do limite da renda, os dois vão de Price
        const cap = window.Paginas.perfil.capacidade(), prP = prontos.find((i) => i.id === g.b), alvoFin = Math.max(num(f.preco), prP ? num(prP.preco) : num(g.preco)) * cap.R.cotaPadrao, sistema = cap.renda && alvoFin > cap.sac.fin ? "PRICE" : "SAC", finMax = sistema === "PRICE" ? cap.price.fin : cap.sac.fin;
        const c = window.Paginas.planta.calcular(g.a, { sistema }), p = Loja.e.perfil, meses = num(g.anos || 10) * 12, aluguel = num(f.aluguel) || num(p.aluguel), im = plantas.find((i) => i.id === g.a), pr = prontos.find((i) => i.id === g.b);
        const custosDe = (preco, fin) => P.custosCompraSP({ preco, financiado: fin, primeiro: p.primeiro !== false, sfh: true, avaliacao: 1000 }, window.Dados.SP).total;
        const ctx = { meses, aluguel, ipca: c.I.ipca, custosDe }, condA = num(g.condPlanta) || num(im && im.condominio), iptuA = num(im && im.iptu);
        c.o.sistema = sistema;
        const A = P.custoPlanta(c.o, { ...ctx, condominio: condA, iptuAno: iptuA });
        const precoB = pr ? num(pr.preco) : num(g.preco) || num(f.preco), condB = pr ? num(pr.condominio) : num(g.condominio) || condA, reforma = num(g.obraNova);
        const base = { fgts: c.o.fgts, subsidio: c.o.subsidio, cota: cap.R.cotaPadrao, financiavel: finMax || undefined, juros: cap.taxa, tr: cap.E.tr, mip: cap.E.mip, dfi: cap.E.dfi, prazo: cap.prazo, sistema, condominio: condB, iptuAno: pr ? num(pr.iptu) : 0, mudaEm: 2 };
        const B = P.fluxoPronto({ ...base, preco: precoB }, ctx); B.pago += reforma; B.custo += reforma;
        const empate = P.precoEmpate(A.custo - reforma, { ...base, financiavel: undefined }, ctx);
        // o mesmo tamanho? com as duas áreas, o empate vira preço por m²
        const aA = num(im && im.area), aB = num(pr && pr.area), empateAj = aA && aB ? empate * (aB / aA) : empate, dif = precoB / empateAj - 1;
        const ganha = Math.abs(dif) < 0.02 ? "empate" : dif < 0 ? "pronto" : "planta";
        if (num(f.preco) && (pr || num(g.preco)) && !Loja.e.plano.comparou) { Loja.e.plano.comparou = window.UI.hojeISO(); Loja.salvar(); }
        const falta = Math.max(0, B.entrada + B.custos + reforma + c.o.fgts - (num(p.dinheiro) + num(p.fgts)));
        $("#ver").innerHTML = `<section class="card fixo" style="margin-bottom:18px"><div class="body pad" style="padding-top:18px"><p class="frase" style="font-size:18px">Um pronto ${aA && aB ? `de ${aB} m²` : "parecido"} compensa até <b>${reais(Math.round(empateAj / 1000) * 1000)}</b>. ${ganha === "empate" ? `A ${reais(precoB)}, os dois custam quase o mesmo.` : ganha === "pronto" ? `O que você olha custa ${reais(precoB)}: <b>o pronto sai na frente</b>.` : `O que você olha custa ${reais(precoB)}: <b>a planta sai na frente</b>.`}</p>
          ${window.Grafico.regua({ min: Math.min(empateAj, precoB, c.o.preco) * 0.92, max: Math.max(empateAj, precoB, c.o.preco) * 1.08, faixas: [{ de: 0, ate: empateAj, cor: "color-mix(in srgb, var(--up) 45%, var(--painel-3))" }], pontos: [{ v: empateAj, rot: `Empate: ${curto(empateAj)}` }, { v: precoB, rot: `Pronto: ${curto(precoB)}`, cima: true, sol: true }] })}
          <p class="nota">Conta em ${meses / 12} anos: o que você paga mais o que ainda deve. ${aluguel ? `Inclui ${reais(A.aluguel)} de aluguel enquanto a obra não acaba.` : "Você não paga aluguel, então esperar custa menos."} ${sistema === "PRICE" ? "Tabela Price nos dois, porque com SAC a parcela passaria do seu limite. " : ""}Não entram a valorização nem o risco de atraso, que pesa contra a planta.</p></div></section>`;
        const ac = (fn) => { const l = []; let s = 0; for (let m = 0; m <= meses; m++) { s += fn(m); if (m % 6 === 0) l.push(s); } return l; };
        const la = A.fluxo.linhas, tb = C.tabelaBanco({ sistema, valor: B.financiado, anual: base.juros, meses: base.prazo, trAnual: base.tr, mip: base.mip, dfi: base.dfi, valorImovel: precoB, taxaAdm: 0 }).linhas, al = (m) => aluguel * Math.pow(1 + c.I.ipca, Math.floor(m / 12));
        const sA = ac((m) => (la[m] ? la[m].total + la[m].aluguel : 0) + (m === 0 ? A.custos + c.o.fgts : 0) + (m > A.fluxo.N ? condA + iptuA / 12 : 0)), sB = ac((m) => (m === 0 ? B.entrada + c.o.fgts + B.custos + reforma : (tb[m - 1] ? tb[m - 1].parcela : 0) + (m <= 2 ? al(m) : condB + base.iptuAno / 12)));
        const rot = sA.map((_, k) => (k % 2 ? `${(k / 2).toLocaleString("pt-BR")} anos` : k ? `${k / 2} ano${k > 2 ? "s" : ""}` : "Assinatura"));
        window.Grafico.linhas($("#linhasC"), { rotulos: rot, curtos: rot.map((t, k) => (!k ? "Hoje" : k === rot.length - 1 ? t : t.replace(/ anos?$/, ""))), marcas: rot.map((_, k) => k).filter((k) => k % (meses / 12 <= 5 ? 2 : meses / 12 <= 10 ? 4 : 8) === 0), series: [{ nome: "Na planta", cor: "var(--s1)", valores: sA }, { nome: "Pronto", cor: "var(--s2)", valores: sB }], marcos: [{ i: Math.min(sA.length - 1, Math.round(A.fluxo.N / 6)), nome: "Chaves da planta" }], semTabela: true, descricao: "Total desembolsado ao longo dos anos nos dois caminhos" });
        $("#tab").innerHTML = card("📋 Lado a lado", tabela(["", "Na planta", "Pronto"], [
          ["Preço", reais(c.o.preco), reais(precoB)], ["Muda em", `${A.muda} meses`, "Cerca de 2 meses"], ["Na assinatura", reais(c.o.ato + A.custos), reais(B.entrada + B.custos + reforma)],
          ["Por mês antes de mudar", reais(A.fluxo.media + aluguel), reais(aluguel)], ["1ª parcela do banco", reais(A.fluxo.primeiraCheia), reais(B.primeira)], ["Aluguel até mudar", reais(A.aluguel), reais(B.aluguel)],
          [`Pago em ${meses / 12} anos`, reais(A.pago), reais(B.pago)], ["Dívida que resta", reais(A.divida), reais(B.divida)], ["Custo total", reais(A.custo), reais(B.custo)], ...(aA && aB ? [["Custo por m²", reais(A.custo / aA), reais(B.custo / aB)]] : [])], { compacta: true })
          + (falta > 1 ? alertas([["aviso", `Para o pronto faltam ${reais(falta)} hoje`, "No pronto a entrada, o imposto e o cartório saem de uma vez. Na planta, a entrada é parcelada."]]) : ""), { pad: false, classe: "fixo" });
      };
      window.UI.ligar(raiz, g, atualizar);
      atualizar();
    }
  };
})();
