/* Resumo final: tudo o que foi preenchido nas guias, na ordem da compra, e se está pronto para assinar. */
(function () {
  "use strict";
  const UI = window.UI;
  const { num, brl, brl0, pct, prazoTxt, esc, card, kpi, kv, alertas, copiar } = window.UI;
  const D = window.Dados;
  const P = () => window.Paginas;
  const ORDEM_STATUS = ["comprado", "proposta", "favorito", "visita", "analise"];
  const STATUS_TXT = { analise: "🔍 Em análise", visita: "📅 Visita marcada", favorito: "⭐ Favorito", proposta: "📨 Proposta feita", comprado: "🔑 Comprado" };

  // Sem imóvel escolhido, usa o mais avançado (comprado > proposta > favorito...).
  function imovelPrincipal() {
    const id = window.App.escolhido();
    if (id !== "geral") return Loja.e.imoveis.find((i) => i.id === id);
    const l = Loja.e.imoveis.filter((i) => i.status !== "descartado");
    return l.sort((a, b) => ORDEM_STATUS.indexOf(a.status || "analise") - ORDEM_STATUS.indexOf(b.status || "analise"))[0] || null;
  }

  function dados() {
    const p = Loja.e.perfil, cap = P().perfil.capacidade(), tri = P().mcmv.triagem(), sim = P().simulador.calcular();
    const pesq = P().pesquisa.resumo(), im = imovelPrincipal(), id = im ? im.id : "geral";
    const ck = P().checklist.resumo(id), pend = P().checklist.pendenciasCriticas(id), docs = P().documentos.resumo(id);
    const ct = im && Loja.e.construtoras.find((c) => c.id === im.construtoraId);
    const ctAval = ct ? P().construtoras.avaliar(ct) : null;
    const cm = Loja.e.contrato[id] || {};
    const itensContrato = D.CONTRATO.filter(([nome]) => !/planta/i.test(nome) || (im ? im.situacao : Loja.e.sim.situacao) === "planta").flatMap(([, , l]) => l);
    const contrato = { ok: itensContrato.filter(([k]) => cm[k]).length, total: itensContrato.length };
    const banco = P().calculadoras.resultado("banco");
    const n = im ? P().imoveis.numeros(im) : null;
    const esc1 = sim[sim.s.sistema] || sim.SAC;
    const sobra = num(p.liquida) && num(p.despesas) ? num(p.liquida) - num(p.despesas) + num(p.aluguel) - (n ? n.mensal : esc1.primeira || cap.parcela) : null;
    const plano = P().plano.contas(), fluxo = im && im.situacao === "planta" && (((Loja.e.planta || {})[id] || {}).fluxo || {}).meu ? P().planta.calcular(id).r : null;
    return { plano, fluxo, p, cap, tri, sim, esc1, pesq, im, id, ck, pend, docs, ct, ctAval, contrato, banco, n, sobra };
  }

  // Portões para assinar: [situação, título, detalhe, guia]
  function portoes(d) {
    const g = [];
    const ok = (c, t, det, pg, falha = "aviso") => g.push([c ? "sucesso" : falha, t, det, pg]);
    const v = P().plano.veredito(d.plano);
    ok(d.plano.meses !== null && v.tom === "sucesso", "🎯 Plano da entrada", d.plano.meses === null ? "Marque o mês da compra." : `${v.t}.`, "plano");
    ok(d.cap.renda && d.cap.idade, "👤 Perfil completo", d.cap.renda ? `Renda ${brl(d.cap.renda)}, idade ${d.cap.idade || "não informada"}` : "Informe renda e idade.", "perfil");
    if (d.sobra === null) g.push(["aviso", "💳 Orçamento", "Preencha renda líquida e despesas no perfil para saber se cabe.", "perfil"]);
    else ok(d.sobra >= 0, "💳 Cabe no orçamento", d.sobra >= 0 ? `Sobram ${brl(d.sobra)} por mês depois da casa.` : `Faltam ${brl(-d.sobra)} por mês.`, "perfil", "perigo");
    if (d.tri.impede) g.push(["perigo", "🏛️ Minha Casa, Minha Vida", `${window.UI.qtd(d.tri.impede, "impedimento", "impedimentos")} na triagem.`, "mcmv"]);
    else ok(!d.tri.faltam && d.tri.faixa, "🏛️ Minha Casa, Minha Vida", d.tri.faltam ? `Faltam ${window.UI.qtd(d.tri.faltam, "resposta", "respostas")} na triagem.` : d.tri.faixa ? `${d.tri.faixa.nome}, sem impedimentos.` : "Informe a renda.", "mcmv");
    ok(!d.pesq.faltam.length, "🔎 Pesquisas essenciais", d.pesq.faltam.length ? `Faltam ${d.pesq.faltam.length}: ${d.pesq.faltam.slice(0, 3).map((x) => x[2]).join("; ")}${d.pesq.faltam.length > 3 ? "…" : ""}` : "Todas feitas.", "pesquisa");
    ok(d.im, "🏠 Imóvel escolhido", d.im ? `${d.im.nome} (${P().imoveis.SIT[d.im.situacao] || ""})` : "Cadastre e escolha um imóvel.", "imoveis");
    if (d.ck.problemas) g.push(["perigo", "✅ Checklist do imóvel", `${window.UI.qtd(d.ck.problemas, "problema marcado", "problemas marcados")}. Resolva por escrito antes de pagar.`, "checklist"]);
    else ok(!d.pend.length && d.ck.total, "✅ Checklist do imóvel", d.pend.length ? `${window.UI.qtd(d.pend.length, "item essencial pendente", "itens essenciais pendentes")}.` : `${d.ck.ok} de ${d.ck.total} conferidos.`, "checklist");
    ok(d.docs.total && d.docs.ok === d.docs.total, "📂 Documentos", `${d.docs.ok} de ${d.docs.total} reunidos.`, "documentos");
    if (d.im && d.im.vendedor === "pj") {
      if (!d.ct) g.push(["aviso", "🏢 Construtora", "Ligue a construtora ao imóvel e investigue o histórico.", "construtoras"]);
      else { const r = d.ctAval.risco.nivel; g.push([r[0] === "info" ? "aviso" : r[0], "🏢 Construtora: " + d.ct.nome, r[1].replace(/^\S+\s/, "") + `, ✅ ${d.ctAval.pos}, ⚠️ ${d.ctAval.neg}`, "construtoras"]); }
    }
    const an = P().contrato.analiseDe(d.id);
    if (d.im) g.push(an ? [an.alertas ? "perigo" : an.avisos ? "aviso" : "sucesso", "📤 Análise do contrato", `${window.UI.qtd(an.alertas, "alerta", "alertas")} e ${window.UI.qtd(an.avisos, "ponto", "pontos")} a conferir na leitura automática.`, "contrato"] : ["aviso", "📤 Análise do contrato", "Envie a minuta em Contrato para conferir as cláusulas.", "contrato"]);
    const vi = d.im && Loja.e.vistoria[d.id];
    if (d.im && (d.im.status === "comprado" || (vi && (vi.entrega || Object.keys(vi.itens || {}).length)))) {
      const [sit, tit, det] = P().vistoria.veredito(d.id)[0];
      g.push([sit === "info" ? "aviso" : sit, "🔦 Vistoria: " + tit, det, "vistoria"]);
    }
    const rf = d.im && P().reforma.resumo(d.id);
    if (rf && rf.iniciada) g.push([rf.foraDeOrdem.length || rf.acimaDoOrcado ? "aviso" : rf.feitas === rf.total ? "sucesso" : "aviso", "🛠️ Reforma",
      `${rf.feitas} de ${rf.total} etapas feitas, pago ${UI.brl(rf.pago)} de ${UI.brl(rf.orcado)}${rf.foraDeOrdem.length ? ", etapa fora da ordem" : ""}${rf.acimaDoOrcado ? ", acima do orçado" : ""}`, "reforma"]);
    const ub = (Loja.e.meta || {}).ultimoBackup;
    g.push(ub && ub.tipo === "completo" ? ["sucesso", "💾 Backup das provas", `Backup completo em ${new Date(ub.em).toLocaleDateString("pt-BR")}. Guarde o arquivo fora do aparelho.`, "ajustes"]
      : ["aviso", "💾 Backup das provas", ub ? "O último backup não levou fotos, vídeos e documentos." : "Nenhum backup feito: se o navegador for limpo, as provas se perdem.", "ajustes"]);
    ok(d.contrato.ok === d.contrato.total, "✍️ Contrato conferido", `${d.contrato.ok} de ${d.contrato.total} cláusulas encontradas na minuta.`, "contrato");
    return g;
  }

  function texto(d, g) {
    const l = ["RESUMO DA COMPRA", new Date().toLocaleDateString("pt-BR"), ""];
    l.push("PRONTO PARA ASSINAR?", ...g.map(([s, t, det]) => `${{ sucesso: "[OK]", aviso: "[!]", perigo: "[X]" }[s]} ${t.replace(/^\S+\s/, "")}: ${det}`), "");
    l.push("1. PLANEJAR", `Renda bruta: ${brl(d.cap.renda)}, ${d.cap.faixa ? d.cap.faixa.nome : "fora do programa"}`, `Parcela máxima: ${brl(d.cap.parcela)}, prazo ${d.cap.prazo} meses, juros ${pct(d.cap.taxa, 2)} ao ano`);
    if (d.sim.preco) l.push(`Simulação: imóvel ${brl0(d.sim.preco)}, financiar ${brl0(d.sim.precisa)}, 1ª parcela ${brl(d.esc1.primeira)} (${d.sim.s.sistema})`);
    l.push("", "2. PESQUISAR", `Pesquisas: ${d.pesq.ok} de ${d.pesq.total} (essenciais pendentes: ${d.pesq.faltam.length})`);
    if (d.im) {
      l.push(`Imóvel: ${d.im.nome}, ${d.n.preco ? brl0(d.n.preco) : "sem preço"}, custo mensal ${brl(d.n.mensal)}`);
      if ((d.im.pros || []).length) l.push("Pontos positivos: " + d.im.pros.join("; "));
      if ((d.im.contras || []).length) l.push("Pontos de atenção: " + d.im.contras.join("; "));
    }
    if (d.ct) l.push(`Construtora: ${d.ct.nome}, ${d.ctAval.risco.nivel[1].replace(/^\S+\s/, "")}`);
    l.push("", "3. CONFERIR", `Checklist: ${d.ck.ok} de ${d.ck.total}, problemas ${d.ck.problemas}`, `Documentos: ${d.docs.ok} de ${d.docs.total}`);
    l.push("", "4. FECHAR", `Contrato: ${d.contrato.ok} de ${d.contrato.total} cláusulas conferidas`);
    return l.join("\n");
  }

  // Dossiê para advogado, Defensoria, Procon ou Juizado: tudo o que foi registrado sobre o imóvel, em ordem.
  async function dossie(d) {
    const im = d.im, id = d.id;
    if (!im) return "Escolha um imóvel para gerar o dossiê.";
    const anexos = await window.Midia.listar(id);
    const n = Loja.e.negociacoes[id], r = P().contrato.analiseDe(id), v = Loja.e.vistoria[id] || {};
    const pend = P().vistoria.pendencias(id), pz = P().vistoria.prazos(v);
    const dt = (x) => new Date(x).toLocaleDateString("pt-BR");
    const REF = (ref) => !ref ? "Fotos do imóvel" : ref === "corretor" ? "Corretor" : ref === "contrato" ? "Contrato" : ref === "vistoria" ? "Vistoria" : ref.startsWith("neg:") ? "Negociação" : ref.startsWith("vist:") ? "Defeito da vistoria" : ref.startsWith("ref:") ? "Reforma" : ref;
    const L = [];
    const sec = (t) => L.push("", "════════ " + t + " ════════");
    L.push("DOSSIÊ DA COMPRA DO IMÓVEL", `Gerado em ${new Date().toLocaleString("pt-BR")} pelo app Minha Casa`, "Documento informativo para advogado, Defensoria Pública, Procon ou Juizado Especial.");
    sec("1. IMÓVEL");
    L.push(`Nome: ${im.nome}`, `Endereço: ${im.endereco || "—"}`, `Situação: ${P().imoveis.SIT[im.situacao] || "—"}, Status: ${STATUS_TXT[im.status || "analise"] || "—"}`,
      `Preço: ${d.n.preco ? brl0(d.n.preco) : "—"}, Avaliação do banco: ${im.avaliacao ? brl0(num(im.avaliacao)) : "—"}`, `Matrícula e cartório: ${im.matricula || "—"}`);
    sec("2. PARTES");
    if (d.ct) L.push(`Construtora/vendedora: ${d.ct.nome}${d.ct.cnpj ? ", CNPJ " + d.ct.cnpj : ""}${d.ct.site ? ", " + d.ct.site : ""}`);
    else L.push("Construtora/vendedora: não cadastrada");
    const c = (n && n.corretor) || {};
    L.push(`Corretor: ${c.nome || "—"}, CRECI ${c.creci || "—"}, ${[c.telefone, c.email].filter(Boolean).join(", ") || "sem contato"}`, `Imobiliária: ${c.imobiliaria || "—"}, CRECI ${c.creciJ || "—"}`);
    sec("3. HISTÓRICO DA NEGOCIAÇÃO");
    if (n && (n.eventos || []).length) L.push(...P().negociacao.texto(im, n).split("\n").slice(7)); else L.push("Nenhum registro.");
    if ((im.historico || []).length) { L.push("", "Alterações registradas no app:"); im.historico.forEach((h) => L.push(`${dt(h.d)}: ${h.t}`)); }
    sec("4. CONTRATO");
    const cd = Loja.e.contratoDoc[id];
    if (!r) L.push("Contrato não enviado ao app.");
    else {
      L.push(`Arquivo: ${cd.nome || "—"}, lido em ${cd.em ? dt(cd.em) : "—"}, ${r.clausulas.length} cláusulas`, `Resultado da leitura automática: ${window.UI.qtd(r.alertas, "alerta", "alertas")}, ${window.UI.qtd(r.avisos, "ponto", "pontos")} a conferir.`);
      r.itens.filter((x) => x.status !== "ok").forEach((x) => { L.push("", `[${x.status === "alerta" ? "ALERTA" : "CONFERIR"}] ${x.titulo}: ${x.resumo}`); if (x.trecho) L.push(`   Trecho: "${x.trecho}"`); });
    }
    sec("5. OBRIGAÇÕES E BASE LEGAL");
    const porId = r ? Object.fromEntries(r.itens.map((x) => [x.id, x])) : {};
    [["construtora", "Construtora/vendedora"], ["corretor", "Corretor"], ["comprador", "Comprador"]].forEach(([k, t]) => {
      L.push("", t + ":");
      window.Analise.OBRIGACOES[k].forEach(([o, base, vid]) => L.push(`- ${o} (${base})${porId[vid] && porId[vid].status !== "ok" ? ". No contrato: " + porId[vid].resumo : ""}`));
    });
    sec("6. VISTORIA E PRAZOS");
    L.push(`Vistoria: ${v.data ? dt(v.data + "T12:00") : "—"}, Chaves: ${v.entrega ? dt(v.entrega + "T12:00") : "—"}, Acompanhou: ${v.quem || "—"}`);
    pz.forEach(([t, dd, base]) => L.push(`${t.replace(/^\S+\s/, "")}: ${dd ? "até " + dd.toLocaleDateString("pt-BR") : "conta da descoberta"} (${base})`));
    if (pend.length) { L.push("", "Defeitos encontrados:"); pend.forEach((x, i) => L.push(`${i + 1}. ${x.grupo.replace(/^\S+\s/, "")}: ${x.item}${x.nota ? ": " + x.nota : ""}`)); }
    const rfd = P().reforma.resumo(id);
    if (rfd && rfd.iniciada) {
      L.push("", "Reforma depois das chaves:");
      rfd.lista.filter((e) => e.s || e.fornecedor || num(e.orcado) || num(e.pago)).forEach((e) => L.push(`- ${e.titulo}: ${window.Dados.REFORMA_STATUS[e.s || ""][1]}${e.fornecedor ? ", " + e.fornecedor : ""}${num(e.orcado) ? ", orçado " + UI.brl(num(e.orcado)) : ""}${num(e.pago) ? ", pago " + UI.brl(num(e.pago)) : ""}${e.inicio ? ", de " + dt(e.inicio + "T12:00") : ""}${e.fim ? " até " + dt(e.fim + "T12:00") : ""}`));
      L.push(`Orçado: ${UI.brl(rfd.orcado)}, Pago: ${UI.brl(rfd.pago)}`);
    }
    sec("7. HISTÓRICO DA CONSTRUTORA");
    if (d.ct) {
      L.push(`Risco calculado no app: ${d.ctAval.risco.nivel[1].replace(/^\S+\s/, "")} (${d.ctAval.risco.pontos} pontos)`);
      (d.ct.fatos || []).forEach((f) => L.push(`${f.tipo === "neg" ? "[PREOCUPAÇÃO]" : f.tipo === "pos" ? "[POSITIVO]" : "[INFO]"} ${f.texto}${f.fonte ? ". Fonte: " + f.fonte : ""}${f.d ? " (" + dt(f.d) + ")" : ""}`));
    } else L.push("Construtora não cadastrada.");
    sec("8. CHECKLIST DO IMÓVEL");
    L.push(`${d.ck.ok} de ${d.ck.total} itens conferidos, ${window.UI.qtd(d.ck.problemas, "problema", "problemas")}`);
    d.pend.filter((x) => x.problema).forEach((x) => L.push(`- Problema: ${x.texto}`));
    sec("9. PROVAS GUARDADAS NO APARELHO");
    if (anexos.length) anexos.forEach((a) => L.push(`- ${dt(a.data)}, ${REF(a.ref)}, ${a.tipo === "foto" ? "foto" : a.tipo === "video" ? "vídeo" : "documento"}${a.nome ? ", " + a.nome : ""}`));
    else L.push("Nenhum arquivo anexado.");
    L.push("", "Os arquivos ficam no aparelho: exporte-os junto com este dossiê. Este resumo não substitui orientação jurídica.");
    return L.join("\n");
  }

  const linha = (pg, txt) => `<a class="btn pequeno" href="#${pg}">${txt}</a>`;

  window.Paginas.resumo = {
    titulo: "📋 Resumo final",
    montar(raiz) {
      const desenhar = () => {
        const d = dados(), g = portoes(d);
        const okN = g.filter((x) => x[0] === "sucesso").length, ruins = g.filter((x) => x[0] === "perigo").length;
        const veredito = ruins ? ["perigo", `Ainda não assine: ${window.UI.qtd(ruins, "ponto crítico", "pontos críticos")}`, "Resolva os itens em vermelho e peça por escrito o que faltar."]
          : okN === g.length ? ["sucesso", "Tudo conferido", "Leia a minuta em casa, com calma, e de preferência com um advogado. Depois, assine e registre no cartório."]
            : ["aviso", `${okN >= g.length * 0.6 ? "Quase lá" : "Ainda não dá para assinar"}: ${window.UI.qtd(g.length - okN, "ponto", "pontos")} para concluir`, "Complete os itens em amarelo antes de pagar sinal ou assinar."];
        const outros = Loja.e.imoveis.filter((i) => i.status !== "descartado");
        const tb = d.banco && num((Loja.e.calc.banco || {}).preco) ? d.banco : null;

        raiz.innerHTML = `${window.App.seletor("Escolha o imóvel do resumo. Sem escolha, uso o mais avançado (comprado, proposta ou favorito).")}
          <div class="kpi-row">
            ${kpi({ rotulo: "🏁 Pronto para assinar", valor: `${okN} de ${g.length}`, sub: ruins ? `🚨 ${window.UI.qtd(ruins, "crítico", "críticos")}` : okN === g.length ? "Tudo certo" : "Faltam itens", fracao: okN / g.length, cor: ruins ? "var(--down)" : okN === g.length ? "var(--up)" : "var(--acc)" })}
            ${kpi({ rotulo: "🏠 Imóvel", valor: d.im ? d.im.nome : "—", sub: d.n && d.n.preco ? `${brl0(d.n.preco)}, ${brl(d.n.mensal)}/mês` : "Nenhum escolhido" })}
            ${kpi({ rotulo: "💳 Parcela máxima", valor: d.cap.renda ? brl(d.cap.parcela) : "—", sub: d.cap.faixa ? d.cap.faixa.nome : "Informe a renda" })}
          </div>
          ${alertas([veredito])}<div class="espaco"></div>
          ${card("🏁 Pronto para assinar?", `<div class="portoes">${g.map(([s, t, det, pg]) => `<a class="portao ${s}" href="#${pg}"><span class="portao-ic">${{ sucesso: "✅", aviso: "⚠️", perigo: "🚨" }[s]}</span><span><b>${esc(t)}</b><small>${esc(det)}</small></span><span class="portao-ir">›</span></a>`).join("")}</div>`, { sub: "Toque num item para abrir", pad: false })}
          <div class="espaco"></div>
          <div class="grid">
            <div class="c6">${card("1️⃣ 💰 Planejar", kv([
                ["Renda bruta e líquida", `${d.cap.renda ? brl(d.cap.renda) : "—"} e ${num(d.p.liquida) ? brl(num(d.p.liquida)) : "—"}`],
                ["Faixa do programa", d.cap.faixa ? d.cap.faixa.nome : d.cap.renda ? "Fora do programa" : "—"],
                ["Parcela máxima (30%)", d.cap.renda ? brl(d.cap.parcela) : "—"],
                ["Compra marcada", d.plano.pl.compra ? window.Plan.mesLongo(d.plano.pl.compra) : "—"], ["Você alcança até", d.plano.maximo ? brl0(d.plano.maximo) : "—"],
                ["Entrada + FGTS", brl(num(d.p.dinheiro) + num(d.p.fgts))],
                ["Prazo e juros", `${prazoTxt(d.cap.prazo)}, ${pct(d.cap.taxa, 2)} ao ano`],
                ["Imóvel até (SAC)", d.cap.sac.imovel ? brl0(d.cap.sac.imovel) : "—"],
                ["Triagem MCMV", d.tri.impede ? `🚨 ${window.UI.qtd(d.tri.impede, "impedimento", "impedimentos")}` : d.tri.faltam ? `⏳ faltam ${d.tri.faltam} de ${d.tri.total}` : "✅ sem impedimentos"],
                ...(d.sim.preco ? [["Simulação: preço e financiado", `${brl0(d.sim.preco)} e ${brl0(d.sim.precisa)}`], [`1ª parcela (${d.sim.s.sistema === "PRICE" ? "Price" : "SAC"})`, brl(d.esc1.primeira)], ["Total pago", brl0(d.esc1.t.totalPago)]] : []),
                ...(tb ? tb.linhas.filter(([t]) => /financiado|1ª parcela|CET|Total pago/.test(t)).map(([t, v]) => ["🏦 " + t, v]) : [])
              ]) + `<div class="botoes pad2">${linha("plano", "🎯 Plano")}${linha("perfil", "👤 Perfil")}${linha("mcmv", "🏛️ MCMV")}${linha("simulador", "📊 Simular")}${linha("calculadoras", "🧮 Calculadoras")}</div>`, { pad: false })}</div>
            <div class="c6">${card("2️⃣ 🔎 Pesquisar", kv([
                ["Pesquisas antes de comprar", `${d.pesq.ok} de ${d.pesq.total}, ⭐ ${d.pesq.essenciais - d.pesq.faltam.length} de ${d.pesq.essenciais}`],
                ["Imóveis em análise", String(outros.length)],
                ...(d.im ? [["Status e nota", `${STATUS_TXT[d.im.status || "analise"] || ""}, ${d.im.estrelas ? "★".repeat(d.im.estrelas) : "sem nota"}`], ["Preço e área", `${d.n.preco ? brl0(d.n.preco) : "—"}, ${d.n.area ? d.im.area + " m²" : "—"}`], ["Custo mensal", brl(d.n.mensal)]] : []),
                ...(d.fluxo ? [["Até as chaves", brl0(d.fluxo.ateChaves)], ["Mês mais pesado", d.fluxo.pico ? `${brl0(d.fluxo.pico.total)} em ${window.Plan.mesCurto(d.fluxo.pico.mes)}` : "—"]] : []),
                ...(d.ct ? [["Construtora", d.ct.nome], ["Risco", d.ctAval.risco.nivel[1]]] : [])
              ]) + (d.im && ((d.im.pros || []).length || (d.im.contras || []).length) ? `<div class="pad2"><ul class="pc pos">${(d.im.pros || []).map((t) => `<li><span>✅ ${esc(t)}</span></li>`).join("")}</ul><ul class="pc neg">${(d.im.contras || []).map((t) => `<li><span>⚠️ ${esc(t)}</span></li>`).join("")}</ul></div>` : "")
                + `<div class="botoes pad2">${linha("pesquisa", "🔎 Antes do sinal")}${linha("imoveis", "🏠 Imóveis")}${linha("construtoras", "🏢 Construtoras")}</div>`, { pad: false })}</div>
          </div>
          <div class="grid">
            <div class="c6">${card("3️⃣ ✅ Conferir", kv([
                ["Checklist do imóvel", `${d.ck.ok} de ${d.ck.total}`],
                ["Problemas marcados", String(d.ck.problemas), d.ck.problemas ? "down" : ""],
                ["Essenciais pendentes", String(d.pend.filter((x) => !x.problema).length)],
                ["Documentos reunidos", `${d.docs.ok} de ${d.docs.total}`]
              ]) + (d.pend.length ? alertas(d.pend.slice(0, 5).map((x) => [x.problema ? "perigo" : "aviso", x.texto, x.problema ? "Marcado com problema" : "Essencial pendente"])) : "")
                + `<div class="botoes pad2">${linha("checklist", "✅ Checklist")}${linha("documentos", "📂 Documentos")}</div>`, { pad: false })}</div>
            <div class="c6">${card("4️⃣ ✍️ Fechar", kv([
                ["Cláusulas conferidas na minuta", `${d.contrato.ok} de ${d.contrato.total}`],
                ["Situação", d.im ? (P().imoveis.SIT[d.im.situacao] || "") : "—"]
              ]) + alertas([["info", "Antes de assinar", "Leia a minuta em casa, confira CET, seguros e prazo, e nunca pague a terceiros. Depois de assinar, pague o ITBI e registre no cartório."]])
                + `<div class="botoes pad2">${linha("contrato", "✍️ Contrato")}${linha("guia", "🛡️ Golpes e cuidados")}</div>`, { pad: false })}</div>
          </div>
          ${outros.length > 1 ? card("🏠 Todos os imóveis", `<div class="tabela-scroll"><table class="comparar"><thead><tr><th>Imóvel</th><th>Status</th><th>Preço</th><th>Custo mensal</th><th>Checklist</th><th>Prós</th><th>Contras</th></tr></thead><tbody>${outros.map((i) => {
              const n = P().imoveis.numeros(i), c = P().checklist.resumo(i.id);
              return `<tr${d.im && i.id === d.im.id ? ' class="destaque"' : ""}><th scope="row">${esc(i.nome)}</th><td>${esc(STATUS_TXT[i.status || "analise"] || "")}</td><td>${n.preco ? brl0(n.preco) : "—"}</td><td>${brl(n.mensal)}</td><td>${c.ok}/${c.total}${c.problemas ? ", 🚩" + c.problemas : ""}</td><td>${(i.pros || []).length}</td><td>${(i.contras || []).length}</td></tr>`;
            }).join("")}</tbody></table></div>`, { pad: false }) + `<div class="espaco"></div>` : ""}
          <div class="barra"><span class="dim">Resumo gerado em ${new Date().toLocaleDateString("pt-BR")} com os dados deste aparelho.</span>
            <div class="botoes"><button class="btn" id="verDossie">Dossiê para advogado ou processo</button><button class="btn" id="copiarResumo">Copiar resumo</button><button class="btn primario" id="imprimir">Imprimir ou salvar PDF</button></div></div>`;
        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelector("#imprimir").onclick = () => window.print();
        raiz.querySelector("#copiarResumo").onclick = () => copiar(texto(d, g));
        raiz.querySelector("#verDossie").onclick = async () => {
          const txt = await dossie(d);
          let box = raiz.querySelector("#dossie");
          if (!box) { box = document.createElement("div"); box.id = "dossie"; raiz.appendChild(box); }
          box.innerHTML = `<div class="espaco"></div>${card("📁 Dossiê para advogado ou processo", `<pre class="dossie">${esc(txt)}</pre>
            <div class="botoes pad2"><button class="btn primario" id="copiarDossie">Copiar dossiê</button><button class="btn" id="imprimirDossie">Imprimir ou salvar PDF</button></div>`, { sub: "Negociação, contrato, obrigações, vistoria, construtora e lista de provas", pad: false })}`;
          box.querySelector("#copiarDossie").onclick = () => copiar(txt);
          box.querySelector("#imprimirDossie").onclick = () => { document.body.classList.add("so-dossie"); window.print(); setTimeout(() => document.body.classList.remove("so-dossie"), 500); };
          box.scrollIntoView({ behavior: "smooth" });
        };
      };
      desenhar();
    }
  };
})();
