/* Na planta: quanto sai do bolso mês a mês, do ato até depois das chaves, e o acompanhamento da obra. */
(function () {
  "use strict";
  const { num, reais, curto, pct, esc, campo, selecao, card, kpi, alertas, aviso, modal, hojeISO, dataBR, tabela } = window.UI;
  const P = window.Plan, C = window.Calc;
  const CAMPOS_R = ["preco", "ato", "mensal", "inter", "chaves", "pos", "fgts", "subsidio", "aluguel"];

  const imovel = (id) => Loja.e.imoveis.find((i) => i.id === id);
  function caixaDe(id) { const t = (Loja.e.planta = Loja.e.planta || {}); const x = (t[id] = t[id] || {}); x.fluxo = x.fluxo || {}; x.medicoes = x.medicoes || []; x.pagamentos = x.pagamentos || []; return x; }
  // Valores de partida: do imóvel, do plano e do perfil. Só preenche o que está vazio.
  function partida(id) {
    const f = caixaDe(id).fluxo, im = imovel(id), pl = Loja.e.plano, p = Loja.e.perfil, hoje = hojeISO().slice(0, 7), m = (v) => (v ? C.moedaExibir(v, num) : "");
    // quem já usava a antiga calculadora "Na planta" encontra aqui os mesmos valores
    const v = Loja.e.calc.planta;
    if (id === "geral" && !Object.keys(f).length && v && num(v.preco)) {
      Object.assign(f, { meu: 1, preco: v.preco, ato: v.ato || "", qtdMensais: v.qtdMensais || "", mensal: v.mensal || "", qtdInter: v.qtdAnuais || "", inter: v.anual || "", cadaInter: "12", chaves: v.chaves || "", qtdPos: v.qtdPos || "", pos: v.pos || "", incc: v.incc || "" });
      if (v.fgts) f.fgts = v.fgts; if (v.subsidio) f.subsidio = v.subsidio;
      if (num(v.mesesEntrega)) { f.inicio = hoje; f.entrega = P.somarMeses(hoje, num(v.mesesEntrega)); }
    }
    if (!f.preco) f.preco = m(num(im && im.preco) || (im ? 0 : window.Paginas.plano.contas().preco));
    if (!f.inicio) f.inicio = pl.compra || P.somarMeses(hoje, 3);
    if (!f.entrega) f.entrega = im && im.entrega ? String(im.entrega).slice(0, 7) : P.somarMeses(f.inicio, num(pl.obra) || 30);
    if (P.mesesEntre(f.inicio, f.entrega) < 1) f.inicio = P.somarMeses(f.entrega, -1);
    if (f.fgts === undefined) f.fgts = p.fgts || ""; if (f.subsidio === undefined) f.subsidio = m(window.Paginas.perfil.subsidio()); if (f.aluguel === undefined) f.aluguel = p.aluguel || "";
    return f;
  }
  // Divisão comum da entrada: parte em mensais, parte em parcelas anuais e o resto nas chaves.
  function sugerir(id) {
    const f = caixaDe(id).fluxo, preco = num(f.preco), N = P.mesesEntre(f.inicio, f.entrega), R = window.UI.regras(), m = (v) => C.moedaExibir(Math.max(0, Math.round(v / 10) * 10), num);
    const entrada = Math.max(0, preco * (1 - R.cotaPadrao) - num(f.fgts) - num(f.subsidio)), ato = Math.min(entrada, Math.round(preco * 0.02 / 100) * 100), resto = entrada - ato, qI = Math.max(0, Math.floor((N - 1) / 12)), qM = Math.max(1, N - 1);
    const chaves = resto * 0.12, inter = qI ? resto * 0.24 : 0, mensais = resto - chaves - inter;
    Object.assign(f, { ato: m(ato), qtdMensais: String(qM), mensal: m(mensais / qM), qtdInter: String(qI), inter: m(qI ? inter / qI : 0), cadaInter: "12", chaves: m(chaves), qtdPos: "", pos: "" });
  }
  // Conta completa de um fluxo (usada também na comparação com o pronto).
  function calcular(id, extra = {}) {
    const x = caixaDe(id), f = x.fluxo, p = Loja.e.perfil, cap = window.Paginas.perfil.capacidade(), I = window.Paginas.plano.indices(), E = cap.E;
    const o = { inicio: f.inicio, entrega: f.entrega, qtdMensais: num(f.qtdMensais), qtdInter: num(f.qtdInter), cadaInter: num(f.cadaInter) || 12, qtdPos: num(f.qtdPos), tipo: f.tipo === "chaves" ? "chaves" : "associativo",
      incc: f.incc ? num(f.incc) / 100 : I.incc, juros: f.juros ? num(f.juros) / 100 : cap.taxa, tr: E.tr, mip: E.mip, dfi: E.dfi, ipca: I.ipca, prazo: cap.prazo, sistema: f.sistema === "PRICE" ? "PRICE" : "SAC", bancoEm: f.bancoEm === undefined || f.bancoEm === "" ? 1 : num(f.bancoEm) };
    CAMPOS_R.forEach((k) => { o[k] = num(f[k]); });
    o.medidas = x.medicoes.map((m) => ({ m: P.mesesEntre(f.inicio, m.mes), pct: num(m.pct) }));
    let r = P.fluxoPlanta({ ...o, ...extra });
    // sem escolha: SAC, e Price quando só ela cabe no limite da renda
    if (!f.sistema && !extra.sistema && cap.renda && r.primeiraCheia > cap.parcela) { const q = P.fluxoPlanta({ ...o, ...extra, sistema: "PRICE" }); if (q.primeiraCheia <= cap.parcela * 1.001) { o.sistema = "PRICE"; r = q; } }
    // dinheiro no dia da assinatura: o de hoje mais o que você guarda até lá, menos imposto e cartório
    const pl = window.Paginas.plano.contas(), ate = Math.max(0, P.mesesEntre(pl.hoje, f.inicio) || 0), din = P.reservaProjetada({ saldo: pl.saldo, porMes: pl.guarda, meses: ate, rendAno: pl.rend.ano })[ate];
    const custos = P.custosCompraSP({ preco: o.preco, financiado: r.financiado, primeiro: p.primeiro !== false, sfh: true, avaliacao: 1000 }, window.Dados.SP).total * (Loja.e.plano.semDoc ? 0 : 1);
    const sobra = num(p.liquida) && num(p.despesas) ? num(p.liquida) - num(p.despesas) : num(p.guarda), im = imovel(id), fixos = num(im && im.condominio) + num(im && im.iptu) / 12;
    const cx = P.caixa(r.linhas, { saldo: din - custos - pl.reserva, sobra, rendAno: pl.rend.ano, N: r.N, alivio: num(p.aluguel) - fixos });
    return { o, r, cap, cx, sobra, custos, dinheiro: din, x, I };
  }

  window.Paginas.planta = {
    titulo: "Na planta",
    caixaDe, partida, calcular, sugerir,
    montar(raiz) {
      const im0 = imovel(window.App.rota().param), candidatos = Loja.e.imoveis.filter((i) => i.situacao === "planta" && i.status !== "descartado");
      const pr = window.Passos.principal();
      let id = im0 ? im0.id : pr && pr.situacao === "planta" ? pr.id : candidatos.length ? candidatos[0].id : "geral";
      const montar = () => {
        const f = partida(id), im = imovel(id), hoje = hojeISO().slice(0, 7);
        if (!num(f.ato) && !num(f.mensal) && num(f.preco)) sugerir(id);
        const meses = (de, n) => Array.from({ length: n }, (_, k) => { const m = P.somarMeses(de, k); return [m, P.mesCurto(m)]; });
        const com = (l, v) => (v && !l.some(([x]) => x === v) ? [[v, P.mesCurto(v)], ...l] : l);
        raiz.innerHTML = `<div class="filtros larga"><label for="qual">Imóvel</label><select id="qual">${candidatos.map((i) => `<option value="${i.id}"${i.id === id ? " selected" : ""}>${esc(i.nome)}</option>`).join("")}<option value="geral"${id === "geral" ? " selected" : ""}>Simulação livre</option></select>${im ? `<a class="btn pequeno leve" href="#imoveis/${id}">Abrir ficha</a>` : ""}</div>
          <div id="topoPl"></div>
          <div class="grid resultado-antes"><div class="c5"><section class="card fixo"><header><div class="card-tit"><h2>🧾 A tabela da construtora</h2><div class="sub">Copie os valores da proposta</div></div></header><div class="body pad">
              ${campo({ id: "preco", rotulo: "Preço (R$)", valor: f.preco })}
              <div class="par">${selecao({ id: "inicio", rotulo: "Assinatura", valor: f.inicio, opcoes: com(meses(P.somarMeses(hoje, -36), 72), f.inicio) })}${selecao({ id: "entrega", rotulo: "Entrega das chaves", valor: f.entrega, opcoes: com(meses(P.somarMeses(hoje, -12), 96), f.entrega) })}</div>
              ${campo({ id: "ato", rotulo: "Ato (R$)", valor: f.ato })}
              <div class="par">${campo({ id: "qtdMensais", rotulo: "Quantas mensais", valor: f.qtdMensais, modo: "numeric" })}${campo({ id: "mensal", rotulo: "Valor de cada (R$)", valor: f.mensal })}</div>
              <div class="par">${campo({ id: "qtdInter", rotulo: "Quantas intermediárias", valor: f.qtdInter, modo: "numeric" })}${campo({ id: "inter", rotulo: "Valor de cada (R$)", valor: f.inter })}</div>
              <div class="par">${campo({ id: "chaves", rotulo: "Parcela das chaves (R$)", valor: f.chaves })}${selecao({ id: "cadaInter", rotulo: "Intermediária a cada", valor: f.cadaInter || "12", opcoes: [["6", "6 meses"], ["12", "12 meses"]] })}</div>
              <div class="par">${campo({ id: "fgts", rotulo: "FGTS usado (R$)", valor: f.fgts })}${campo({ id: "subsidio", rotulo: "Subsídio (R$)", valor: f.subsidio })}</div>
              <details><summary>Mais condições</summary>
                <div class="pad-t">${selecao({ id: "tipo", rotulo: "Financiamento do banco", valor: f.tipo || "associativo", opcoes: [["associativo", "Assino com o banco durante a obra (padrão do programa)"], ["chaves", "Só na entrega das chaves (repasse)"]] })}</div>
                ${selecao({ id: "sistema", rotulo: "Tabela do banco", valor: f.sistema || "", opcoes: [["", "A que couber na renda (SAC primeiro)"], ["SAC", "SAC: a parcela cai com o tempo"], ["PRICE", "Price: a parcela é igual"]] })}
                <div class="par">${campo({ id: "qtdPos", rotulo: "Quantas pós-chaves", valor: f.qtdPos, modo: "numeric" })}${campo({ id: "pos", rotulo: "Valor de cada (R$)", valor: f.pos })}</div>
                <div class="par">${campo({ id: "incc", rotulo: "INCC ao ano (%)", valor: f.incc, dica: (window.UI.regras().incc * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) })}${campo({ id: "juros", rotulo: "Juros do banco ao ano (%)", valor: f.juros, dica: (window.Paginas.perfil.capacidade().taxa * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 }) })}</div>
                <div class="par">${campo({ id: "aluguel", rotulo: "Aluguel enquanto espero (R$)", valor: f.aluguel })}${campo({ id: "dia", rotulo: "Dia do vencimento", valor: f.dia, modo: "numeric", dica: "10" })}</div></details>
              <div class="botoes"><button type="button" class="btn" id="sugerir">Montar uma divisão típica</button></div>
              <p class="nota">A divisão típica é só um ponto de partida: vale o que estiver na proposta.</p></div></section></div>
            <div class="c7"><section class="card fixo" id="cartaoGraf"><header><div class="card-tit"><h2>📊 Mês a mês</h2><div class="sub" id="subPl"></div></div></header><div class="body pad"><div id="grafPl"></div></div></section>
              <div class="espaco"></div><div id="cabePl"></div></div></div>
          <div class="grid"><div class="c6"><section class="card fixo"><header><div class="card-tit"><h2>🏗️ A obra</h2></div><div class="acoes"><button type="button" class="btn pequeno" id="medir">Anotar medição</button></div></header><div class="body pad" id="obra"></div></section></div>
            <div class="c6"><section class="card fixo"><header><div class="card-tit"><h2>💳 O que já paguei</h2></div><div class="acoes"><button type="button" class="btn pequeno" id="pagar">Registrar</button></div></header><div class="body" id="pagos"></div></section></div></div>
          <div id="tabelaPl"></div>
          <p class="fontes">Fontes: <a href="${window.Dados.F.jurosObra[1]}" target="_blank" rel="noopener noreferrer">${esc(window.Dados.F.jurosObra[0])}</a>, <a href="${window.Dados.F.lei13786[1]}" target="_blank" rel="noopener noreferrer">${esc(window.Dados.F.lei13786[0])}</a>, <a href="${window.Dados.F.tema996[1]}" target="_blank" rel="noopener noreferrer">${esc(window.Dados.F.tema996[0])}</a>. O ritmo da obra é uma estimativa: medições reais mudam os juros de cada mês.</p>`;

        const $ = (s) => raiz.querySelector(s);
        const atualizar = () => {
          const f2 = caixaDe(id).fluxo;
          if (!num(f2.preco)) { $("#topoPl").innerHTML = alertas([["info", "Informe o preço", "Com o preço e o mês da entrega, o app monta o fluxo."]]).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 18px"'); $("#cartaoGraf").hidden = true; $("#cabePl").innerHTML = ""; $("#tabelaPl").innerHTML = ""; obra(null); pagos(null); return; }
          const c = calcular(id), r = c.r, N = r.N;
          $("#cartaoGraf").hidden = false;
          $("#topoPl").innerHTML = `<div class="kpi-row">${kpi({ rotulo: "Do seu bolso até as chaves", valor: reais(r.ateChaves), sub: `Com ${curto(r.incc)} de INCC e ${curto(r.jurosObra)} de juros de obra` })}
            ${kpi({ rotulo: "Mês mais pesado", valor: reais(r.pico ? r.pico.total : 0), sub: r.pico ? `${P.mesLongo(r.pico.mes)}. Média de ${reais(r.media)}` : "" })}
            ${kpi({ rotulo: "Parcela depois das chaves", valor: reais(r.primeiraCheia), sub: `${reais(r.financiadoEntrega)} financiados, tabela ${c.o.sistema === "PRICE" ? "Price" : "SAC"}` })}
            ${kpi({ rotulo: "Cada mês de atraso", valor: reais(r.mesDeAtraso), sub: num(f2.aluguel) ? "Aluguel e juros de obra" : "Só juros de obra" })}</div>`;
          const fim = Math.min(r.linhas.length - 1, N + 6), linhas = r.linhas.slice(0, fim + 1).map((l) => ({ rotulo: P.mesLongo(l.mes) + (l.m === N ? " (chaves)" : ""), curto: P.mesCurto(l.mes).replace("/20", "/"), valores: [l.construtora, l.jurosObra, l.banco] }));
          window.Grafico.colunas($("#grafPl"), { linhas, series: [{ nome: "Construtora", cor: "var(--s1)" }, { nome: "Juros de obra", cor: "var(--s2)" }, { nome: "Parcela do banco", cor: "var(--s3)" }], marco: { i: N, nome: "Chaves" }, altura: 236, semTabela: true, descricao: "Pagamento por mês, da assinatura até seis meses depois das chaves" });
          $("#subPl").textContent = `${N} meses de obra, parcelas com INCC de ${pct(c.o.incc, 2)} ao ano`;

          // cabe no mês e no bolso?
          const av = [], lim = c.cap.parcela, p = Loja.e.perfil;
          const entradaMin = c.o.preco * (1 - c.cap.R.cotaPadrao) - r.combinado - c.o.fgts - c.o.subsidio;
          if (entradaMin > 1) av.push(["perigo", "A entrada combinada é pequena demais", `O banco financia até ${pct(c.cap.R.cotaPadrao, 0)}. Faltam ${reais(entradaMin)} nas parcelas da construtora, no FGTS ou no subsídio.`]);
          if (c.cap.renda && r.primeiraCheia > lim) av.push(["perigo", "A parcela do banco passa do seu limite", `${reais(r.primeiraCheia)} contra ${reais(lim)} (${pct(c.cap.R.limiteRenda, 0)} da renda). Aumente a entrada ou procure um preço menor.`]);
          if (c.sobra > 0 || num(p.liquida)) {
            if (c.cx.falta) av.push(["perigo", `Falta dinheiro em ${P.mesLongo(c.cx.falta.mes)}`, `Com a sobra de ${reais(c.sobra)} por mês e o que você terá na assinatura (${reais(c.dinheiro)}), o caixa chega a ${reais(c.cx.menor)}. Peça para diluir as parcelas maiores ou junte mais antes de assinar.`]);
            else av.push(["sucesso", "O dinheiro fecha até o fim", `Com a sobra de ${reais(c.sobra)} por mês, seu menor saldo no caminho é de ${reais(c.cx.menor)}, fora a reserva.`]);
          } else av.push(["info", "Falta saber se cabe no mês", "Preencha no perfil o que cai na conta e os gastos: o app confere mês a mês."]);
          if (num(f2.qtdPos) && num(f2.pos)) av.push(["aviso", "Parcelas depois das chaves", `Elas somam com a parcela do banco: ${reais(r.linhas[N + 1] ? r.linhas[N + 1].total : 0)} no primeiro mês em casa.`]);
          if (c.o.tipo === "chaves") av.push(["aviso", "Financiamento só nas chaves", `O saldo corrige pelo INCC até lá: de ${reais(r.financiado)} para ${reais(r.financiadoEntrega)}. E o banco analisa seu crédito de novo na entrega.`]);
          $("#cabePl").innerHTML = card("👛 Cabe no seu bolso?", alertas(av), { pad: false, classe: "fixo" });
          $("#tabelaPl").innerHTML = card("📅 Tabela completa", tabela(["Mês", "Construtora", "Juros de obra", "Banco", "Total", "Seu saldo"], r.linhas.slice(0, fim + 1).map((l, k) => [P.mesCurto(l.mes) + (l.m === N ? " (chaves)" : ""), reais(l.construtora), reais(l.jurosObra), reais(l.banco), reais(l.total), reais(c.cx.linhas[k].saldo)]), { compacta: true }), { pad: false, fechado: true }) + '<div class="espaco"></div>';
          obra(c); pagos(c);
        };

        function obra(c) {
          const x = caixaDe(id), med = x.medicoes.slice().sort((a, b) => a.mes.localeCompare(b.mes)), el = $("#obra"), ent = x.fluxo.entrega, lim = ent ? P.comTolerancia(ent) : "";
          let txt = "";
          if (med.length && c) {
            const u = med[med.length - 1], m = P.mesesEntre(x.fluxo.inicio, u.mes), esp = P.curvaObra(m, c.r.N) * 100, d = num(u.pct) - esp;
            // com o ritmo medido, quando chega a 100%? acha o ponto da curva que tem o avanço medido
            let k = 0; while (k < c.r.N && P.curvaObra(k, c.r.N) * 100 < num(u.pct)) k++;
            const atraso = m - k;
            txt = `<p class="frase">Em ${P.mesLongo(u.mes)} a obra estava em <b>${num(u.pct).toLocaleString("pt-BR")}%</b>. O esperado para entregar no prazo era perto de ${Math.round(esp)}%: ${d >= -4 ? "<b>no ritmo</b>." : `<b>atrasada uns ${Math.max(1, atraso)} ${atraso > 1 ? "meses" : "mês"}</b>. Mantido o ritmo, a entrega ficaria para ${P.mesLongo(P.somarMeses(ent, Math.max(1, atraso)))}.`}</p>`;
          } else txt = `<p class="frase">A Caixa e a construtora informam a medição todo mês. Anote aqui para ver se há atraso e acertar a conta dos juros de obra.</p>`;
          el.innerHTML = `${txt}${med.length ? `<ul class="kv-lista">${med.slice(-6).reverse().map((q) => `<li><span>${esc(P.mesLongo(q.mes))}</span><b>${num(q.pct).toLocaleString("pt-BR")}% <button type="button" class="x" style="width:26px;height:26px;margin-left:8px" data-med="${q.id}" aria-label="Apagar medição">✕</button></b></li>`).join("")}</ul>` : ""}
            ${ent ? `<p class="nota">Entrega no contrato: ${esc(P.mesLongo(ent))}. Com a tolerância de 180 dias, até ${esc(dataBR(lim))}. Depois disso, os juros de obra não podem mais ser cobrados e você pode pedir multa ou desistir com tudo de volta.</p>` : ""}`;
          el.querySelectorAll("[data-med]").forEach((b) => (b.onclick = () => { x.medicoes = x.medicoes.filter((q) => q.id !== b.dataset.med); Loja.salvar(); atualizar(); }));
        }
        function pagos(c) {
          const x = caixaDe(id), l = x.pagamentos.slice().sort((a, b) => b.data.localeCompare(a.data)), tot = l.filter((q) => q.tipo !== "juros").reduce((s, q) => s + num(q.valor), 0), jur = l.filter((q) => q.tipo === "juros").reduce((s, q) => s + num(q.valor), 0);
          $("#pagos").innerHTML = l.length ? `<div class="pad2" style="padding-top:4px"><p class="frase">À construtora: <b>${reais(tot)}</b>${c ? ` de ${reais(c.r.combinado)} combinados` : ""}.${jur ? ` Juros de obra: <b>${reais(jur)}</b>.` : ""}</p><p class="nota">Se você desistisse hoje, a lei garante de volta pelo menos ${reais(tot * 0.75)} (retenção de até 25%), ou ${reais(tot * 0.5)} se a obra tiver patrimônio de afetação, mais a correção. Juros de obra e corretagem ficam de fora.</p></div>
              <ul class="linhas">${l.slice(0, 12).map((q) => `<li><button type="button" class="linha-ir sem-ic" data-pg="${q.id}"><span><b>${esc({ ato: "Ato", mensal: "Mensal", inter: "Intermediária", chaves: "Chaves", juros: "Juros de obra", outro: "Outro" }[q.tipo] || "Pagamento")}</b><small>${esc(dataBR(q.data))}${q.n ? ". " + esc(q.n) : ""}</small></span><span class="v">${reais(num(q.valor))}</span></button></li>`).join("")}</ul>`
            : `<p class="nota pad2">Depois de assinar, registre cada parcela paga. O app soma, compara com o combinado e diz quanto volta se você precisar desistir.</p>`;
          raiz.querySelectorAll("[data-pg]").forEach((b) => (b.onclick = () => pagamento(x.pagamentos.find((q) => q.id === b.dataset.pg))));
        }
        function pagamento(q) {
          const novo = !q, x = caixaDe(id);
          modal(novo ? "Registrar pagamento" : "Corrigir pagamento", `${selecao({ id: "tipo", rotulo: "O que paguei", valor: q ? q.tipo : "mensal", opcoes: [["ato", "Ato"], ["mensal", "Mensal"], ["inter", "Intermediária"], ["chaves", "Chaves"], ["juros", "Juros de obra"], ["outro", "Outro"]] })}
            <div class="par">${campo({ id: "valor", rotulo: "Valor (R$)", valor: q ? q.valor : "" })}${campo({ id: "data", rotulo: "Dia", valor: q ? q.data : hojeISO(), tipo: "date" })}</div>${campo({ id: "n", rotulo: "Anotação", valor: q ? q.n : "", modo: "text" })}${novo ? "" : '<button type="button" class="btn perigo pequeno" id="tirar">Apagar este pagamento</button>'}`, {
            aoSalvar(m) {
              const d = {}; m.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
              if (!num(d.valor)) { aviso("Informe o valor"); return false; }
              if (!d.data) d.data = hojeISO();
              if (novo) x.pagamentos.push({ id: Loja.novoId(), ...d }); else Object.assign(q, d);
              Loja.salvar(); aviso("Pagamento registrado"); atualizar();
            }
          });
          const t = document.getElementById("tirar"); if (t) t.onclick = () => { x.pagamentos = x.pagamentos.filter((k) => k !== q); Loja.salvar(); window.UI.fechar(); atualizar(); };
        }

        $("#qual").onchange = (e) => { id = e.target.value; history.replaceState(null, "", id === "geral" ? "#planta" : "#planta/" + id); montar(); };
        $("#sugerir").onclick = () => { sugerir(id); f.meu = 1; Loja.salvar(); montar(); aviso("Divisão típica montada: ajuste com a proposta"); };
        $("#pagar").onclick = () => pagamento(null);
        $("#medir").onclick = () => modal("Medição da obra", `<div class="par">${selecao({ id: "mes", rotulo: "Mês", valor: hoje, opcoes: meses(P.somarMeses(hoje, -30), 31).reverse() })}${campo({ id: "pct", rotulo: "Obra pronta (%)", valor: "" })}</div><p class="nota">Está no app Habitação CAIXA, no boleto dos juros ou no site da construtora.</p>`, {
          aoSalvar(m) {
            const v = num(m.querySelector("#pct").value), mes = m.querySelector("#mes").value; if (!(v >= 0 && v <= 100) || m.querySelector("#pct").value === "") { aviso("Informe a porcentagem, de 0 a 100"); return false; }
            const x = caixaDe(id); x.medicoes = x.medicoes.filter((q) => q.mes !== mes); x.medicoes.push({ id: Loja.novoId(), mes, pct: v }); Loja.salvar(); aviso("Medição guardada"); atualizar();
          }
        });
        window.UI.ligar(raiz, f, (k) => {
          if (!f.meu) { f.meu = 1; Loja.salvar(); } // valores conferidos pela pessoa, não só a sugestão
          if (k === "entrega" && im) { im.entrega = f.entrega; Loja.salvar(); }
          if (k === "inicio" && P.mesesEntre(f.inicio, f.entrega) < 1) { f.entrega = P.somarMeses(f.inicio, 1); Loja.salvar(); montar(); return; }
          atualizar();
        });
        atualizar();
      };
      montar();
    }
  };
})();
