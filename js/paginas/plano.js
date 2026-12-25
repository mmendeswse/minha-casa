/* Plano: quando comprar, quanto juntar e se dá tempo. */
(function () {
  "use strict";
  const { num, reais, curto, pct, esc, campo, selecao, card, kv, alertas, modal, aviso, hojeISO, dataBR, vibrar } = window.UI;
  const P = window.Plan, SP = () => window.Dados.SP;
  const CAMINHOS = [["planta", "Na planta"], ["pronto", "Pronto"]];

  // Rendimento líquido do dinheiro guardado: o informado ou 80% da Selic (CDB ou Tesouro Selic depois do imposto).
  function rendimento() {
    const v = Loja.e.plano.rend, S = (window.Indicadores && window.Indicadores.info()) || {};
    const selic = S.selic && num(S.selic.pct) ? num(S.selic.pct) / 100 : 0.1375;
    return { ano: v !== "" && v !== undefined && v !== null ? num(v) / 100 : selic * 0.8, selic, proprio: v !== "" && v !== undefined && v !== null };
  }
  function indices() {
    const S = (window.Indicadores && window.Indicadores.info()) || {}, R = window.UI.regras(), i = S.ipca12m && num(S.ipca12m.pct);
    return { tr: R.trAnual, ipca: i ? i / 100 : 0.0482, incc: R.incc };
  }
  // Tudo do plano numa conta só (usado também pelo Início e pelos passos).
  function contas() {
    const e = Loja.e, p = e.perfil, pl = e.plano, cap = window.Paginas.perfil.capacidade(), hoje = hojeISO().slice(0, 7), I = indices(), R = cap.R, primeiro = p.primeiro !== false;
    const caminho = pl.caminho === "pronto" ? "pronto" : "planta", meses = pl.compra ? Math.max(0, P.mesesEntre(hoje, pl.compra) || 0) : null;
    const tarifas = pl.tarifas === undefined || pl.tarifas === "" ? 1000 : num(pl.tarifas), mudanca = num(pl.mudanca), reserva = num(pl.reserva), obra = Math.max(1, num(pl.obra) || 30);
    const custosDe = (preco, fin) => { const c = P.custosCompraSP({ preco, financiado: fin, primeiro, sfh: true, avaliacao: tarifas }, SP()); return pl.semDoc ? { ...c, itbi: { ...c.itbi, valor: 0 }, registro: 0, total: c.avaliacao } : c; };

    // quanto haverá no dia da compra
    const rend = rendimento(), rf = P.rendimentoFgts(I.tr, I.ipca), saldo = num(p.dinheiro), guarda = num(p.guarda), fgts = num(p.fgts), salario = num(p.salario);
    const h = Math.max(12, (meses || 0) + 4), din = P.reservaProjetada({ saldo, porMes: guarda, meses: h, rendAno: rend.ano }), fg = P.fgtsProjetado({ saldo: fgts, salario, meses: h, inicio: hoje, rendAno: rf });
    const k = meses === null ? 0 : meses, noDia = { dinheiro: din[k], fgts: fg[k], total: din[k] + fg[k] };
    // o que sobra por mês depois de assinar: o que cai na conta menos os gastos; sem isso, o que a pessoa já guarda
    const sobra = num(p.liquida) && num(p.despesas) ? Math.max(0, num(p.liquida) - num(p.despesas)) : guarda;
    const jurosMes = (fin) => fin * (cap.taxa / 12 + I.tr / 12 + cap.E.mip) * 0.55; // média durante a obra: o banco libera aos poucos

    const finMax = Math.max(cap.sac.fin, cap.price.fin), ateOnde = P.alcance({ finMax, cota: R.cotaPadrao, teto: cap.faixa && cap.faixa.teto, subsidio: cap.subsidio, dinheiro: noDia.dinheiro - mudanca, fgts: noDia.fgts, reserva, custosDe: (a, b) => custosDe(a, b).total, planta: caminho === "planta", mesesObra: obra, sobraMes: sobra, jurosMes, atoPct: 0.02 });
    const maximo = cap.renda ? Math.floor(ateOnde.valor / 1000) * 1000 : 0, preco = num(pl.preco) || maximo;
    const financiado = Math.max(0, Math.min(preco * R.cotaPadrao, finMax || Infinity, Math.max(0, preco - cap.subsidio))), price = financiado > cap.sac.fin + 1;
    const custos = custosDe(preco, financiado), entrada = Math.max(0, preco - financiado - cap.subsidio), ato = num(pl.ato) || Math.round((preco * 0.02) / 500) * 500;
    const completo = entrada + custos.total + mudanca + reserva, minimo = caminho === "planta" ? Math.min(completo, ato + custos.total + reserva) : completo;
    // o FGTS paga a entrada, mas não o imposto, o cartório, a mudança nem a reserva
    const semFgts = custos.total + reserva + (caminho === "planta" ? 0 : mudanca), falta = (alvo) => Math.max(0, alvo - noDia.total, semFgts - noDia.dinheiro), faltaMin = falta(minimo), faltaTudo = falta(completo), alvo = minimo;
    const porMes = meses ? Math.max(P.porMesNecessario({ alvo: alvo - fg[k], saldo, meses, rendAno: rend.ano }), P.porMesNecessario({ alvo: semFgts, saldo, meses, rendAno: rend.ano })) : null;
    const ate = P.mesesAteAlvo({ alvo, reserva: { saldo, porMes: guarda, rendAno: rend.ano }, fgts: { saldo: fgts, salario, inicio: hoje, rendAno: rf } });
    // na planta: o que faltar da entrada no dia vira parcela durante a obra, junto com os juros de obra
    const livre = Math.max(0, noDia.dinheiro - custos.total - reserva), resto = Math.max(0, entrada - noDia.fgts - livre), parcelaObra = resto / obra, jurosObra = jurosMes(financiado);
    return { e, pl, cap, hoje, meses, preco, maximo, limite: ateOnde.limite, caminho, financiado, price, entrada, custos, mudanca, reserva, ato, obra, completo, minimo, alvo, rend, rf, saldo, guarda, fgts, salario, din, fg, h, noDia, faltaMin, faltaTudo, porMes, ate, resto, parcelaObra, jurosObra, sobra, I };
  }

  // O que dizer em uma ou duas frases.
  function veredito(c) {
    if (!c.cap.renda) return { tom: "info", t: "Comece pela renda", d: "Com ela o app sabe o preço que cabe, a entrada e a parcela." };
    if (c.meses === null) return { tom: "info", t: "Escolha o mês da compra", d: "O app diz quanto guardar por mês até lá e o que fazer em cada fase." };
    const quando = P.mesLongo(c.pl.compra), tem = `Em ${quando} você teria ${reais(c.noDia.total)}: ${reais(c.noDia.dinheiro)} guardados e ${reais(c.noDia.fgts)} de FGTS.`, teto = c.cap.faixa ? c.cap.faixa.teto : 0;
    if (teto && c.preco > teto + 1) return { tom: "aviso", t: `${reais(c.preco)} passa do teto da ${c.cap.faixa.nome}`, d: `O limite é ${reais(teto)}. Acima dele, o juro é o de mercado e o subsídio some.` };
    if (c.caminho === "planta") {
      if (c.faltaMin > 1) return { tom: "aviso", t: `Faltam ${reais(c.faltaMin)} para assinar`, d: `${tem} Para assinar você precisa de ${reais(c.minimo)}, com ato, imposto e cartório.` };
      const mes = c.parcelaObra + c.jurosObra;
      if (c.resto <= 1) return { tom: "sucesso", t: "Dá para assinar no prazo", d: `${tem} A entrada inteira já estaria coberta. Durante a obra, só os juros: perto de ${reais(c.jurosObra)} por mês.` };
      const conta = `O que falta da entrada (${reais(c.resto)}) fica em ${c.obra} parcelas de ${reais(c.parcelaObra)}, mais uns ${reais(c.jurosObra)} de juros de obra.`;
      if (c.sobra && mes > c.sobra * 1.02) return { tom: "aviso", t: "Assina, mas a obra não cabe no mês", d: `${tem} ${conta} São ${reais(mes)} por mês e a sua sobra é de ${reais(c.sobra)}. Um preço de até ${reais(c.maximo)} caberia.`, preco: c.maximo };
      return { tom: "sucesso", t: "Dá para assinar no prazo", d: `${tem} ${conta} Cabe na sua sobra de ${reais(c.sobra)}.` };
    }
    if (c.faltaTudo <= 1) return { tom: "sucesso", t: "A entrada fecha no prazo", d: `${tem} A compra pede ${reais(c.completo)}, com imposto e cartório.` };
    return { tom: "aviso", t: `Faltam ${reais(c.faltaTudo)}`, d: `${tem} A compra pede ${reais(c.completo)}, com imposto e cartório.${c.maximo < c.preco ? ` Com o que você terá, o preço vai até ${reais(c.maximo)}.` : ""}`, preco: c.maximo < c.preco ? c.maximo : 0 };
  }
  // Por que o preço não vai além.
  const LIMITE = { teto: "É o teto da sua faixa no programa.", renda: "O que limita é a renda: ela define a parcela e o financiamento.", entrada: "O que limita é a entrada: cada R$ 1.000 a mais sobem o preço em cerca de R$ 5.000." };

  /* ---------- depósitos ---------- */
  // Guardar soma no dinheiro do perfil; tirar, diminui. O histórico fica no plano.
  function registrar(depois, a) {
    const novo = !a;
    const jan = modal(novo ? "Registrar o que guardei" : "Corrigir registro", `
      <div class="campo"><span class="so-leitor" id="rt">Tipo</span><div class="escolha" role="group" aria-labelledby="rt"><button type="button" data-t="mais" aria-pressed="${!a || num(a.valor) >= 0}">Guardei</button><button type="button" data-t="menos" aria-pressed="${!!a && num(a.valor) < 0}">Tirei</button></div></div>
      <div class="par">${campo({ id: "valor", rotulo: "Valor (R$)", valor: a ? Math.abs(num(a.valor)) : "" })}${campo({ id: "data", rotulo: "Dia", valor: a ? a.data : hojeISO(), tipo: "date" })}</div>
      ${novo && num(Loja.e.perfil.guarda) ? `<p style="margin:-4px 0 14px"><button type="button" class="btn pequeno" data-meta>Usar a meta do mês: ${reais(num(Loja.e.perfil.guarda))}</button></p>` : ""}
      ${campo({ id: "n", rotulo: "Anotação", valor: a ? a.n : "", modo: "text", dica: "ex.: 13º, freela, férias" })}
      <p class="nota">Atualiza o "Dinheiro para a compra" do seu perfil, hoje em ${reais(num(Loja.e.perfil.dinheiro))}.</p>`, {
      aoSalvar(m) {
        const v = num(m.querySelector("#valor").value) * (m.querySelector('[data-t="menos"]').getAttribute("aria-pressed") === "true" ? -1 : 1);
        if (!v) { aviso("Informe o valor"); return false; }
        const pl = Loja.e.plano, p = Loja.e.perfil, antes = a ? num(a.valor) : 0; pl.aportes = pl.aportes || [];
        const d = { data: m.querySelector("#data").value || hojeISO(), valor: v, n: m.querySelector("#n").value.trim() };
        if (novo) pl.aportes.push({ id: Loja.novoId(), ...d }); else Object.assign(a, d);
        p.dinheiro = window.Calc.moedaExibir(Math.max(0, num(p.dinheiro) + v - antes), num);
        Loja.salvar(); vibrar(); aviso(v > 0 ? `${reais(v)} a mais na sua entrada` : "Registro guardado"); depois();
      }
    });
    jan.querySelectorAll("[data-t]").forEach((b) => (b.onclick = () => b.parentElement.querySelectorAll("button").forEach((x) => x.setAttribute("aria-pressed", String(x === b)))));
    const meta = jan.querySelector("[data-meta]"); if (meta) meta.onclick = () => { jan.querySelector("#valor").value = window.Calc.moedaExibir(num(Loja.e.perfil.guarda), num); };
  }

  // Gráfico: dinheiro e FGTS mês a mês contra o que a compra pede.
  function grafico(el, c, semTabela) {
    if (!el || !c.cap.renda) return;
    const n = c.meses === null ? 12 : Math.max(6, Math.min(48, c.meses + 2)), linhas = [];
    for (let m = 0; m <= n; m++) { const mes = P.somarMeses(c.hoje, m); linhas.push({ rotulo: m ? P.mesLongo(mes) : "Hoje", curto: P.mesCurto(mes).replace("/20", "/"), valores: [c.din[m] || 0, c.fg[m] || 0] }); }
    window.Grafico.colunas(el, { linhas, series: [{ nome: "Guardado", cor: "var(--s1)" }, { nome: "FGTS", cor: "var(--s2)" }], metas: c.caminho === "planta" ? [{ valor: c.minimo, nome: `Para assinar: ${curto(c.minimo)}` }, ...(c.completo > c.minimo * 1.03 ? [{ valor: c.completo, nome: `Entrada toda: ${curto(c.completo)}` }] : [])] : [{ valor: c.completo, nome: `Entrada e custos: ${curto(c.completo)}` }],
      marco: c.meses === null ? null : { i: c.meses, nome: "Compra" }, descricao: "Dinheiro guardado e FGTS por mês até a compra", semTabela });
  }

  window.Paginas.plano = {
    titulo: "Meta e entrada",
    contas, veredito, registrar, grafico, rendimento, indices, LIMITE,
    montar(raiz) {
      const pl = Loja.e.plano, p = Loja.e.perfil, hoje = hojeISO().slice(0, 7);
      const meses = [["", "Escolha o mês"], ...Array.from({ length: 48 }, (_, k) => { const m = P.somarMeses(hoje, k + 1); return [m, P.mesLongo(m)]; })];
      if (pl.compra && !meses.some(([m]) => m === pl.compra)) meses.splice(1, 0, [pl.compra, P.mesLongo(pl.compra)]);
      raiz.innerHTML = `<div id="veredito"></div>
        <div class="grid"><div class="c5">
          <section class="card fixo"><header><div class="card-tit"><h2>🎯 A compra</h2></div></header><div class="body pad">
            ${selecao({ id: "compra", rotulo: "Quando quero assinar", valor: pl.compra || "", opcoes: meses })}
            <div class="campo"><label id="rotCam">Que imóvel procuro primeiro</label><div class="escolha" role="group" aria-labelledby="rotCam">${CAMINHOS.map(([v, t]) => `<button type="button" data-cam="${v}" aria-pressed="${(pl.caminho || "planta") === v}">${t}</button>`).join("")}</div></div>
            ${campo({ id: "preco", rotulo: "Preço que procuro (R$)", valor: pl.preco })}
            <div id="dicaPreco"></div>
            <details><summary>Mais detalhes da conta</summary>
              <div class="par pad-t">${campo({ id: "reserva", rotulo: "Reserva que não vou usar (R$)", valor: pl.reserva })}${campo({ id: "mudanca", rotulo: "Mudança e móveis (R$)", valor: pl.mudanca })}</div>
              <div class="par">${campo({ id: "ato", rotulo: "Ato na planta (R$)", valor: pl.ato, ajuda: "Vazio: 2% do preço" })}${campo({ id: "obra", rotulo: "Meses de obra", valor: pl.obra, modo: "numeric", dica: "30" })}</div>
              <div class="par">${campo({ id: "tarifas", rotulo: "Avaliação e taxas do banco (R$)", valor: pl.tarifas, dica: "1.000,00" })}${campo({ id: "rend", rotulo: "Rendimento ao ano (%)", valor: pl.rend, dica: (rendimento().selic * 80).toLocaleString("pt-BR", { maximumFractionDigits: 1 }), ajuda: "Vazio: 80% da Selic" })}</div>
              <label class="chk-linha"><input type="checkbox" data-k="semDoc"${pl.semDoc ? " checked" : ""}> <span>A construtora vai pagar ITBI e registro</span></label></details></div></section>
          </div>
          <div class="c7"><section class="card fixo"><header><div class="card-tit"><h2>📈 Até lá, mês a mês</h2><div class="sub" id="subGraf"></div></div></header><div class="body pad"><div id="graf"></div></div></section></div></div>
        <div class="grid"><div class="c6"><section class="card fixo"><header><div class="card-tit"><h2>🧾 Para onde vai o dinheiro</h2></div></header><div class="body" id="destino"></div></section></div>
          <div class="c6"><section class="card fixo"><header><div class="card-tit"><h2>🐷 Depósitos</h2><div class="sub" id="subDep"></div></div><div class="acoes"><button type="button" class="btn pequeno" id="depositar">Registrar</button></div></header><div class="body" id="depositos"></div></section></div></div>
        <section class="card fixo"><header><div class="card-tit"><h2>🗓️ O que fazer em cada fase</h2></div></header><div class="body" id="fases"></div></section>`;

      const atualizar = () => {
        const c = contas(), v = veredito(c), $ = (s) => raiz.querySelector(s);
        const acoes = [];
        if (!c.cap.renda) acoes.push(`<a class="btn primario" href="#perfil">Preencher meu perfil</a>`);
        else if (v.preco) acoes.push(`<button type="button" class="btn primario" data-preco="${v.preco}">Procurar até ${reais(v.preco)}</button>`);
        if (c.cap.renda && c.meses !== null && (c.caminho === "planta" ? c.faltaMin : c.faltaTudo) > 1) {
          if (c.porMes && c.porMes > c.guarda) acoes.push(`<button type="button" class="btn${v.preco ? "" : " primario"}" data-guardar="${Math.ceil(c.porMes / 10) * 10}">Guardar ${reais(Math.ceil(c.porMes / 10) * 10)} por mês</button>`);
          if (Number.isFinite(c.ate) && c.ate > c.meses) acoes.push(`<button type="button" class="btn" data-mudar="${P.somarMeses(c.hoje, c.ate)}">Mudar para ${P.mesLongo(P.somarMeses(c.hoje, c.ate))}</button>`);
        }
        if (c.meses !== null && c.meses === 0) acoes.push(`<a class="btn primario" href="#simulacoes">Refazer a simulação oficial</a>`);
        $("#veredito").innerHTML = `<div class="alerta-card ${v.tom}" style="margin-bottom:18px"><div class="ic">${{ sucesso: "✅", aviso: "⚠️", info: "💡" }[v.tom]}</div><div><b>${esc(v.t)}</b><p>${esc(v.d)}</p>${acoes.length ? `<div class="botoes pad-t">${acoes.join("")}</div>` : ""}</div></div>`;
        const g = $("[data-guardar]"); if (g) g.onclick = () => { p.guarda = window.Calc.moedaExibir(+g.dataset.guardar, num); Loja.salvar(); aviso("Meta de " + reais(+g.dataset.guardar) + " por mês"); atualizar(); };
        const vp = $("[data-preco]"); if (vp) vp.onclick = () => { pl.preco = window.Calc.moedaExibir(+vp.dataset.preco, num); $("#preco").value = pl.preco; Loja.salvar(); aviso("Preço do plano atualizado"); atualizar(); };
        const m = $("[data-mudar]"); if (m) m.onclick = () => { pl.compra = m.dataset.mudar; Loja.salvar(); const s = $("#compra"); if (![...s.options].some((o) => o.value === pl.compra)) s.add(new Option(P.mesLongo(pl.compra), pl.compra)); s.value = pl.compra; atualizar(); };

        $("#dicaPreco").innerHTML = !c.cap.renda ? "" : `<p class="nota" style="margin-top:-4px">Você alcança até <b>${reais(c.maximo)}</b> ${c.meses ? "nessa data" : "hoje"}${c.caminho === "planta" ? `, pagando parte da entrada em ${c.obra} meses de obra` : ""}. ${LIMITE[c.limite]}${num(pl.preco) ? "" : " Sem preço, o plano usa esse valor."}</p>`;

        $("#subGraf").textContent = c.guarda ? `Guardando ${reais(c.guarda)} por mês, com rendimento de ${pct(c.rend.ano, 1)} ao ano${c.salario ? "" : ". Informe o salário no perfil para o FGTS crescer na conta"}` : "Informe no perfil quanto você guarda por mês";
        if (c.cap.renda) grafico($("#graf"), c); else $("#graf").innerHTML = `<p class="frase">Preencha o perfil para ver a projeção.</p>`;

        const itbi = c.custos.itbi;
        $("#destino").innerHTML = !c.preco ? `<div class="empty">Informe a renda ou um preço.</div>` : kv([
          ["Preço do imóvel", reais(c.preco)], [`Financiado pelo banco${c.price ? " (tabela Price)" : ""}`, "−" + reais(c.financiado)], ...(c.cap.subsidio ? [["Subsídio", "−" + reais(c.cap.subsidio)]] : []), ["Entrada (dinheiro e FGTS)", reais(c.entrada)],
          ["ITBI", itbi.isento ? "Isento" : reais(itbi.valor)], ["Registro em cartório", reais(c.custos.registro)], ["Avaliação e taxas do banco", reais(c.custos.avaliacao)],
          ...(c.mudanca ? [["Mudança e móveis", reais(c.mudanca)]] : []), ...(c.reserva ? [["Reserva que não vou usar", reais(c.reserva)]] : []), ["Total do seu bolso", reais(c.completo)], ...(c.caminho === "planta" ? [["Para assinar (ato, imposto e cartório)", reais(c.minimo)]] : [])])
          + `<p class="nota pad2">${itbi.isento ? "Primeiro imóvel até " + reais(SP().itbi.isencaoAte) + " não paga ITBI em São Paulo." : itbi.reduzida ? `O ITBI já conta 0,5% sobre ${reais(itbi.reduzida)} financiados e 3% sobre o resto: ${reais(itbi.economia)} a menos.` : "ITBI de 3% sobre o preço."} Registro com 50% de desconto do primeiro imóvel. O FGTS paga a entrada, não o imposto nem o cartório.</p>`;

        const ap = (pl.aportes || []).slice().sort((a, b) => String(b.data).localeCompare(String(a.data))), noMes = ap.filter((a) => String(a.data).slice(0, 7) === c.hoje).reduce((s, a) => s + num(a.valor), 0);
        $("#subDep").textContent = c.guarda ? `Neste mês: ${reais(noMes)} de ${reais(c.guarda)}` : "Cada registro soma no seu perfil";
        $("#depositos").innerHTML = ap.length ? `<ul class="linhas">${ap.slice(0, 8).map((a) => `<li><button type="button" class="linha-ir sem-ic" data-ap="${a.id}"><span><b>${esc(a.n || (num(a.valor) < 0 ? "Retirada" : "Depósito"))}</b><small>${esc(dataBR(a.data))}</small></span><span class="v">${reais(num(a.valor))}</span></button></li>`).join("")}</ul>`
          : `<p class="nota pad2">Anote cada valor guardado. O gráfico e a previsão se ajustam na hora.</p>`;
        raiz.querySelectorAll("[data-ap]").forEach((b) => (b.onclick = () => {
          const a = (pl.aportes || []).find((x) => x.id === b.dataset.ap); if (!a) return;
          const f = window.App.abrirFolha(`<h3>${reais(num(a.valor))}</h3><p>${esc(dataBR(a.data))}${a.n ? ". " + esc(a.n) : ""}</p><div class="botoes cheios pad-t"><button class="btn primario" data-o="e">Corrigir</button><button class="btn perigo" data-o="x">Apagar e desfazer no saldo</button></div>`, "Depósito");
          f.querySelector('[data-o="e"]').onclick = () => { window.App.fecharFolha(); registrar(atualizar, a); };
          f.querySelector('[data-o="x"]').onclick = () => { window.App.fecharFolha(); pl.aportes = pl.aportes.filter((x) => x !== a); p.dinheiro = window.Calc.moedaExibir(Math.max(0, num(p.dinheiro) - num(a.valor)), num); Loja.salvar(); atualizar(); aviso("Registro apagado"); };
        }));

        const cr = pl.compra ? P.cronograma(c.hoje, pl.compra) : [], est = window.Passos.estado();
        $("#fases").innerHTML = cr.length ? `<ul class="linhas">${cr.map((f) => { const a = est.andares[f.etapa], agora = f.de <= c.hoje && (c.hoje < f.ate || f.de === f.ate); return `<li><a class="linha-ir" href="#roteiro/${f.etapa + 1}"><span class="jan-btn${a.pronto ? " acesa" : a.feitos ? " meia" : ""}" aria-hidden="true"></span><span><b>${esc(a.nome)}${agora ? ' <span class="selo-tag selo-pendente">agora</span>' : ""}</b><small>${f.de === f.ate ? esc(P.mesCurto(f.de)) : `${esc(P.mesCurto(f.de))} a ${esc(P.mesCurto(f.ate))}`}. ${esc(a.frase)}</small></span><span class="v">${a.feitos}/${a.passos.length}</span></a></li>`; }).join("")}</ul>`
          : `<p class="nota pad2">Escolha o mês da compra para dividir o caminho em fases.</p>`;
      };
      raiz.querySelectorAll("[data-cam]").forEach((b) => (b.onclick = () => { pl.caminho = b.dataset.cam; Loja.salvar(); raiz.querySelectorAll("[data-cam]").forEach((x) => x.setAttribute("aria-pressed", String(x === b))); atualizar(); }));
      raiz.querySelector("#depositar").onclick = () => registrar(atualizar);
      window.UI.ligar(raiz, pl, atualizar);
      atualizar();
      if (window.App.rota().param === "deposito") { history.replaceState(null, "", "#plano"); registrar(atualizar); }
    }
  };
})();
