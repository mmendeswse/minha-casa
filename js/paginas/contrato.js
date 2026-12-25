/* Contrato: envio da minuta, análise automática das cláusulas, obrigações de cada parte, checklist e direitos. */
(function () {
  "use strict";
  const { esc, card, kpi, alertas, fontes, aviso, modal, copiar } = window.UI;
  const D = window.Dados, A = () => window.Analise;
  let aba = "analise";
  const ABAS = [["analise", "📤 1. Enviar e analisar"], ["relatorio", "🧭 2. Orientação"], ["clausulas", "📑 3. Cláusula por cláusula"], ["obrigacoes", "⚖️ 4. Obrigações"], ["checklist", "✅ 5. Checklist"], ["direitos", "📚 6. Direitos"]];
  const CAT = { abusiva: ["perigo", "🚨", "Possivelmente abusiva"], atencao: ["aviso", "⚠️", "Atenção"], ambigua: ["aviso", "❔", "Ambígua"], favoravel: ["sucesso", "✅", "Favorável a você"], neutra: ["info", "▫️", "Sem alerta"] };
  let filtroC = "todas";
  const ORDEM = { alerta: 0, ausente: 1, aviso: 2, ok: 3 };
  const SELO = { alerta: ["perigo", "🚨"], ausente: ["aviso", "❓"], aviso: ["aviso", "⚠️"], ok: ["sucesso", "✅"] };
  const QUEM = { comprador: "🙋 Você", construtora: "🏗️ Construtora", corretor: "🤝 Corretor", ambos: "👥 As duas partes" };

  // Carrega o leitor de PDF só quando precisa (fica no próprio app, sem enviar o arquivo a ninguém).
  let pdfPronto = null;
  function carregarPdf() {
    if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
    if (pdfPronto) return pdfPronto;
    pdfPronto = new Promise((ok, falha) => {
      const s = document.createElement("script"); s.src = "vendor/pdfjs/pdf.min.js";
      s.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = "vendor/pdfjs/pdf.worker.min.js"; ok(window.pdfjsLib); };
      s.onerror = () => { pdfPronto = null; falha(new Error("Não foi possível carregar o leitor de PDF")); };
      document.head.appendChild(s);
    });
    return pdfPronto;
  }
  async function textoDoArquivo(arq) {
    if (/pdf$/i.test(arq.type) || /\.pdf$/i.test(arq.name)) {
      const lib = await carregarPdf();
      const doc = await lib.getDocument({ data: new Uint8Array(await arq.arrayBuffer()) }).promise;
      let t = "";
      for (let i = 1; i <= doc.numPages; i++) {
        const c = await (await doc.getPage(i)).getTextContent();
        t += c.items.map((x) => x.str + (x.hasEOL ? "\n" : " ")).join("") + "\n\n";
      }
      return t;
    }
    if (/^text\//.test(arq.type) || /\.txt$/i.test(arq.name)) return arq.text();
    throw new Error("Para Word, salve como PDF ou cole o texto abaixo");
  }

  const doc = (id) => (Loja.e.contratoDoc[id] = Loja.e.contratoDoc[id] || {});
  const relatorioDe = (id) => { const d = Loja.e.contratoDoc[id]; return d && d.texto ? A().relatorio(d.texto) : null; };

  // Texto do relatório para copiar (mandar ao advogado, ao corretor ou guardar).
  function textoRelatorio(im, rr) {
    const L = [`ANÁLISE DO CONTRATO${im ? ": " + im.nome : ""}`, `Leitura automática do app Minha Casa em ${new Date().toLocaleDateString("pt-BR")}. Não é parecer jurídico.`, "",
      `Cláusulas lidas: ${rr.cls.length}; possivelmente abusivas: ${rr.contagem.abusiva}; atenção: ${rr.contagem.atencao}; ambíguas: ${rr.contagem.ambigua}; favoráveis: ${rr.contagem.favoravel}`];
    const sec = (t, l) => { if (l.length) L.push("", t.toUpperCase(), ...l.map((x) => "- " + x)); };
    const lc = (k) => rr.cls.filter((c) => c.categoria === k).map((c) => `Cláusula ${c.n} (${c.titulo.slice(0, 70)}): ${c.motivos.join(" ")}`);
    sec("Possivelmente abusivas", lc("abusiva")); sec("Pontos de atenção", lc("atencao")); sec("Ambíguas", lc("ambigua")); sec("Favoráveis", lc("favoravel"));
    sec("O que o contrato não define", rr.ausentes.map((x) => `${x.titulo}: ${x.resumo}`).concat(rr.temasAusentes.map((t) => `Nenhuma cláusula sobre ${t.replace(/^\S+\s/, "").toLowerCase()}`)));
    sec("Para negociar", rr.negociar.map((x) => `${x.titulo}: ${x.resumo}`));
    sec("Para o advogado", rr.advogado);
    sec("Perguntas para fazer antes de assinar", rr.perguntas);
    return L.join("\n");
  }
  // Pedido de análise completa para colar no Claude, com dados pessoais escondidos.
  function pedidoClaude(im, rr, texto) {
    const sit = im ? ({ planta: "na planta", usado: "usado", novo: "novo, pronto" }[im.situacao] || "") : "";
    return `Sou comprador de um imóvel${sit ? " " + sit : ""} no Brasil e vou assinar o contrato abaixo. Analise-o cláusula por cláusula, à luz do Código de Defesa do Consumidor, do Código Civil, da Lei 4.591/1964 (com as mudanças da Lei 13.786/2018), da Lei 9.514/1997 e da jurisprudência do STJ.

Para cada cláusula, diga:
1. O que ela significa, em linguagem simples.
2. Se é favorável, desfavorável, ambígua ou possivelmente abusiva, e por quê, citando a lei.
3. O que eu deveria pedir para mudar.

Depois, liste: minhas obrigações, as da vendedora e as do corretor; todos os prazos e multas; o que falta no contrato; perguntas para fazer antes de assinar; e o que levar a um advogado. Avise quando algo depender de regra estadual ou municipal e não invente leis ou prazos.

Dados pessoais foram trocados por marcadores como [CPF].

Pontos já levantados pela leitura automática: ${rr.advogado.concat(rr.negociar.map((x) => x.titulo + ": " + x.resumo)).slice(0, 12).join(" | ") || "nenhum"}

--- CONTRATO ---
${A().mascarar(texto)}`;
  }

  const analiseDe = (id) => { const d = Loja.e.contratoDoc[id]; return d && d.texto ? A().analisar(d.texto) : null; };

  function obrigacoesHtml(r) {
    const porId = r ? Object.fromEntries(r.itens.map((x) => [x.id, x])) : {};
    const bloco = (quem, titulo) => card(titulo, A().OBRIGACOES[quem].map(([t, base, vid]) => {
      const v = porId[vid];
      return `<div class="obrig ${v ? v.status : ""}"><b>${esc(t)}</b><small>⚖️ ${esc(base)}</small>
        ${v ? `<details><summary>${SELO[v.status][1]} No seu contrato: ${esc(v.resumo)}</summary>${v.trecho ? `<blockquote>${esc(v.trecho)}</blockquote>` : ""}</details>` : ""}</div>`;
    }).join(""), { pad: false });
    return `${r ? "" : alertas([["info", "Envie o contrato na aba 1", "As obrigações abaixo valem pela lei. Com o contrato enviado, mostro o trecho de cada uma no seu documento."]]) + '<div class="espaco"></div>'}
      <div class="grid"><div class="c4">${bloco("comprador", "🙋 Suas obrigações")}</div><div class="c4">${bloco("construtora", "🏗️ Obrigações da construtora ou vendedor")}</div><div class="c4">${bloco("corretor", "🤝 Obrigações do corretor")}</div></div>
      <p class="nota">Se precisar processar: guarde contrato, anexos, comprovantes, conversas e o histórico da negociação. O Resumo final gera um dossiê com tudo.</p>`;
  }

  window.Paginas.contrato = {
    titulo: "✍️ Contrato",
    analiseDe, relatorioDe,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), im = Loja.e.imoveis.find((i) => i.id === id);
        const d = Loja.e.contratoDoc[id] || {}, r = analiseDe(id);
        const conteudo = {
          analise: () => {
            if (!im) return card("🏠 Escolha um imóvel", `<div class="empty">O contrato é guardado por imóvel. Escolha acima ou <a href="#imoveis">cadastre um imóvel</a>.</div>`);
            const itens = r ? r.itens.slice().sort((a, b) => ORDEM[a.status] - ORDEM[b.status] || b.essencial - a.essencial) : [];
            return `<div class="grid"><div class="c5">${card("📤 Contrato ou minuta", `
                <p class="nota">Envie o PDF (ou .txt). O texto é lido aqui no aparelho e nada é enviado para a internet.</p>
                <div class="botoes"><label class="btn primario">Escolher arquivo<input type="file" id="arqContrato" accept="application/pdf,.pdf,text/plain,.txt" hidden></label></div>
                ${d.nome ? `<p class="nota">📎 ${esc(d.nome)}, ${d.em ? new Date(d.em).toLocaleString("pt-BR") : ""}, ${(d.texto || "").length.toLocaleString("pt-BR")} caracteres</p>` : ""}
                <div class="campo pad-t"><label for="txtContrato">Texto do contrato</label><textarea id="txtContrato" rows="8" placeholder="Se o PDF for imagem escaneada, cole aqui o texto (copie do PDF ou digite as cláusulas principais).">${esc(d.texto || "")}</textarea></div>
                <div class="botoes"><button class="btn primario" id="analisar">Analisar cláusulas</button>${d.texto ? `<button class="btn perigo" id="limparTxt">Limpar</button>` : ""}</div>
                <p class="nota">📎 Contrato assinado, aditivos, quadro-resumo e anexos:</p><div id="anexosContrato"></div>`)}</div>
              <div class="c7">${r ? `<div class="kpi-row">${kpi({ rotulo: "🚨 Alertas", valor: String(r.alertas), sub: "Prováveis problemas ou abusos" })}${kpi({ rotulo: "⚠️ Conferir", valor: String(r.avisos), sub: "Ausentes ou incompletos" })}${kpi({ rotulo: "✅ Em ordem", valor: String(r.oks), sub: `${r.clausulas.length} cláusulas lidas` })}</div>
                ${card("🔍 Análise das cláusulas", itens.map((x) => `<div class="analise ${x.status}"><div class="analise-topo"><span>${SELO[x.status][1]}</span><b>${x.ic} ${esc(x.titulo)}</b><span class="selo-tag selo-cat">${QUEM[x.quem]}</span></div>
                  <p>${esc(x.resumo)}</p>${x.trecho ? `<details><summary>Ver o trecho do contrato</summary><blockquote>${esc(x.trecho)}</blockquote></details>` : ""}</div>`).join(""), { pad: false, sub: "Leitura automática por palavras: confirme com um advogado" })}
                <div class="espaco"></div>${card("📑 Cláusulas encontradas", `<details><summary>Mostrar ${r.clausulas.length} cláusulas</summary><ol class="lista">${r.clausulas.map((c) => `<li>${esc(c.titulo)}</li>`).join("")}</ol></details>`, { pad: false })}`
                : card("🔍 Análise das cláusulas", `<div class="empty">Envie o contrato ou cole o texto e toque em <b>Analisar</b>.<br>Confiro ${A().VERIFICACOES.length} pontos: prazo, tolerância, multa por atraso, distrato, corretagem, índices, condomínio antes das chaves, cláusulas abusivas e mais.</div>`)}</div></div>`;
          },
          relatorio: () => {
            const rr = relatorioDe(id);
            if (!rr) return card("🧭 Orientação", `<div class="empty">Envie o contrato na aba 1 para receber a orientação completa.</div>`);
            const c = rr.contagem, graves = c.abusiva + r.alertas;
            const ver = graves ? ["perigo", `Não assine ainda: ${window.UI.qtd(graves, "ponto grave", "pontos graves")}`, "Peça a correção por escrito e leve as cláusulas marcadas a um advogado."]
              : c.atencao + c.ambigua + r.avisos ? ["aviso", "Assine só depois de esclarecer os pontos abaixo", "Peça por escrito o que falta e transforme termos vagos em datas e valores."]
                : ["sucesso", "Nenhum alerta na leitura automática", "Mesmo assim, um advogado de sua confiança deve ler a minuta antes da assinatura."];
            const lista = (l, vazio) => l.length ? `<ul class="lista">${l.map((x) => `<li>${x}</li>`).join("")}</ul>` : `<p class="nota">${vazio}</p>`;
            const doCat = (k) => rr.cls.filter((x) => x.categoria === k).map((x) => `<a href="#" data-ir-cl="${x.n}"><b>Cláusula ${x.n}</b></a> ${esc(x.titulo.slice(0, 70))}<br><span class="dim">${esc(x.motivos.join(" "))}</span>`);
            const prazos = rr.cls.filter((x) => x.prazosCurtos.length).map((x) => `Cláusula ${x.n}: ${esc(x.prazosCurtos.join(", "))}`);
            return `${alertas([ver])}<div class="espaco"></div>
              <div class="kpi-row">${kpi({ rotulo: "🚨 Possivelmente abusivas", valor: String(c.abusiva) })}${kpi({ rotulo: "⚠️ Atenção", valor: String(c.atencao) })}${kpi({ rotulo: "❔ Ambíguas", valor: String(c.ambigua) })}${kpi({ rotulo: "✅ Favoráveis", valor: String(c.favoravel), sub: `${rr.cls.length} cláusulas lidas` })}</div>
              <div class="grid"><div class="c6">${card("🚨 Possivelmente abusivas", lista(doCat("abusiva"), "Nenhuma encontrada: nem palavras típicas, nem valores acima do limite da lei."))}
                <div class="espaco"></div>${card("⚠️ Desfavoráveis ou de atenção", lista(doCat("atencao"), "Nenhuma."))}
                <div class="espaco"></div>${card("❔ Ambíguas", lista(doCat("ambigua"), "Nenhuma."))}
                <div class="espaco"></div>${card("✅ Favoráveis a você", lista(doCat("favoravel"), "Nenhuma identificada."))}</div>
              <div class="c6">${card("❓ O que o contrato não define", lista(rr.ausentes.map((x) => `<b>${x.ic} ${esc(x.titulo)}</b>: ${esc(x.resumo)}`).concat(rr.temasAusentes.map((t) => `Nenhuma cláusula sobre <b>${esc(t)}</b>`)), "Todos os pontos principais aparecem no texto."))}
                <div class="espaco"></div>${card("⏳ Prazos perigosos", lista(prazos, "Nenhum prazo curto para você agir."))}
                <div class="espaco"></div>${card("🤝 Pontos para negociar", lista(rr.negociar.map((x) => `<b>${x.ic} ${esc(x.titulo)}</b>: ${esc(x.resumo)}`), "Nada a negociar pela leitura automática."))}
                <div class="espaco"></div>${card("⚖️ Leve ao advogado", lista(rr.advogado.map(esc), "Nenhum ponto grave encontrado; ainda assim vale a revisão."))}
                <div class="espaco"></div>${card("💬 Perguntas para fazer antes de assinar", lista(rr.perguntas.map(esc), "Sem perguntas geradas."))}</div></div>
              ${card("🤖 Quer uma análise ainda mais completa?", `<p>A leitura do app procura palavras e regras conhecidas. Para uma explicação de cada cláusula em linguagem simples, copie o contrato com um pedido pronto e cole numa conversa com o Claude.</p>
                <p class="nota">🔒 Antes de copiar, o app esconde CPF, RG, telefone, e-mail e dados bancários. Nomes e endereços continuam: revise antes de colar. Nada é enviado sem você colar.</p>
                <div class="botoes"><button class="btn primario" id="pedidoClaude">Copiar pedido de análise</button><button class="btn" id="copiarRel">Copiar relatório</button></div>`)}
              <p class="nota">⚖️ Orientação automática e informativa, não é parecer jurídico. Regras nacionais citadas: CDC, Código Civil, Leis 4.591/1964, 13.786/2018 e 9.514/1997 e STJ. ITBI, cartório e regras do condomínio variam por cidade e estado.</p>`;
          },
          clausulas: () => {
            const rr = relatorioDe(id);
            if (!rr) return card("📑 Cláusula por cláusula", `<div class="empty">Envie o contrato na aba 1.</div>`);
            const vis = rr.cls.filter((x) => filtroC === "todas" || x.categoria === filtroC);
            return `<div class="barra"><div class="abas">${[["todas", `📚 Todas (${rr.cls.length})`], ...Object.entries(CAT).filter(([k]) => k !== "neutra").map(([k, [, ic, t]]) => [k, `${ic} ${t} (${rr.contagem[k]})`])].map(([k, t]) => `<button data-fc="${k}" class="${filtroC === k ? "ativo" : ""}" aria-pressed="${filtroC === k}">${t}</button>`).join("")}</div></div>
              ${vis.length ? vis.map((x) => { const [cl, ic, nome] = CAT[x.categoria]; return `<article class="clausula ${x.categoria}" id="cl-${x.n}">
                <div class="clausula-topo"><b>${x.n}. ${esc(x.titulo.slice(0, 110))}</b><span class="selo-tag ${cl === "perigo" ? "selo-atrasado" : cl === "aviso" ? "selo-pendente" : cl === "sucesso" ? "selo-ok" : "selo-cat"}">${ic} ${nome}</span></div>
                ${x.temas.length ? `<div class="mini">${x.temas.map((t) => `<span class="selo-tag selo-cat">${t.ic} ${esc(t.nome)}</span>`).join("")}</div>` : ""}
                ${x.motivos.length ? `<ul class="lista">${x.motivos.map((m) => `<li>${esc(m)}</li>`).join("")}</ul>` : ""}
                ${x.temas.length ? `<details><summary>💡 O que significa e o que diz a lei</summary>${x.temas.map((t) => `<p><b>${t.ic} ${esc(t.nome)}:</b> ${esc(t.significa)}<br>⚖️ ${esc(t.lei)} <a href="${esc(t.link)}" target="_blank" rel="noopener noreferrer">ver a lei</a>${t.pergunta ? `<br>💬 Pergunte: ${esc(t.pergunta)}` : ""}</p>`).join("")}</details>` : ""}
                <details><summary>📄 Texto da cláusula</summary><blockquote>${esc(x.texto)}</blockquote></details></article>`; }).join("") : card("Nada neste filtro", `<div class="empty">Escolha outro filtro.</div>`)}`;
          },
          obrigacoes: () => obrigacoesHtml(r),
          checklist: () => {
            const m = (Loja.e.contrato[id] = Loja.e.contrato[id] || {});
            return `<div class="grid">${D.CONTRATO.map(([nome, explica, lista]) => `<div class="c6">${card(esc(nome), `<p class="nota pad2">${esc(explica)}</p>` + lista.map(([k, t]) =>
              `<label class="item linha ${m[k] ? "ok" : ""}"><input type="checkbox" data-c="${k}"${m[k] ? " checked" : ""}><span>${esc(t)}</span></label>`).join(""),
              { sub: `<span data-cont="${lista[0][0]}">${lista.filter(([k]) => m[k]).length}</span> de ${lista.length} conferidos ✅`, pad: false })}</div>`).join("")}</div>
              ${card("🛑 Não assine se houver", alertas(D.ALERTAS_CONTRATO.map((t) => ["perigo", t, "✏️ Peça a correção por escrito antes de assinar."])), { pad: false })}`;
          },
          direitos: () => card("⚖️ Seus direitos e prazos", D.LEIS_UTEIS.map(([t, dd]) => `<div class="texto"><b>${esc(t)}</b><p>${esc(dd)}</p></div>`).join("") + `<div class="pad2">${fontes("lei13786", "tema996", "tema886", "sumula308")}<p class="nota">Resumo informativo: as regras têm exceções. Um advogado de sua confiança deve ler a minuta.</p></div>`, { pad: false })
        };
        raiz.innerHTML = `${window.App.seletor("O contrato, a análise e o checklist ficam salvos por imóvel.")}
          <div class="abas abas-rolar" role="tablist">${ABAS.map(([k, t]) => `<button role="tab" data-aba="${k}" class="${aba === k ? "ativo" : ""}" aria-selected="${aba === k}">${t}</button>`).join("")}</div>
          ${conteudo[aba]()}
          <div class="barra pad-t"><span></span><button class="btn" id="imprimir">Imprimir ou salvar PDF</button></div>`;

        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => { aba = b.dataset.aba; desenhar(); }));
        raiz.querySelectorAll("[data-fc]").forEach((b) => (b.onclick = () => { filtroC = b.dataset.fc; desenhar(); }));
        raiz.querySelectorAll("[data-ir-cl]").forEach((a) => (a.onclick = (ev) => {
          ev.preventDefault(); aba = "clausulas"; filtroC = "todas"; desenhar();
          const el = raiz.querySelector("#cl-" + a.dataset.irCl); if (el) { el.scrollIntoView({ block: "start" }); el.classList.add("destaque"); }
        }));
        if (raiz.querySelector("#copiarRel")) raiz.querySelector("#copiarRel").onclick = () => copiar(textoRelatorio(im, relatorioDe(id)));
        if (raiz.querySelector("#pedidoClaude")) raiz.querySelector("#pedidoClaude").onclick = () => modal("🤖 Copiar pedido de análise", `<p>O app vai copiar o texto do contrato com um pedido de análise, para você colar numa conversa com o Claude.</p>
          <ul class="lista"><li>CPF, RG, telefone, e-mail e dados bancários são trocados por marcadores.</li><li>Nomes e endereços continuam no texto: revise antes de colar.</li><li>Nada sai do aparelho até você colar.</li></ul>`, {
          ok: "Copiar", aoSalvar() { copiar(pedidoClaude(im, relatorioDe(id), (Loja.e.contratoDoc[id] || {}).texto || "")); }
        });
        raiz.querySelector("#imprimir").onclick = () => window.print();
        const q = (s) => raiz.querySelector(s);
        if (q("#anexosContrato")) window.Midia.painel(q("#anexosContrato"), id, "contrato", { rotulo: "Anexar" });
        if (q("#arqContrato")) q("#arqContrato").addEventListener("change", async (e) => {
          const arq = e.target.files[0]; e.target.value = ""; if (!arq) return;
          aviso("⏳ Lendo o contrato…");
          try {
            const t = await textoDoArquivo(arq);
            window.Midia.adicionar(id, arq, "contrato").catch(() => {});
            const dd = doc(id); dd.nome = arq.name; dd.em = new Date().toISOString(); dd.texto = A().limpar(t).slice(0, 400000);
            Loja.salvar();
            aviso(dd.texto.length < 300 ? "⚠️ Pouco texto encontrado: o PDF pode ser imagem. Cole o texto." : "✅ Contrato lido e analisado: veja a orientação");
            if (dd.texto.length >= 300) aba = "relatorio";
            desenhar();
          } catch (err) { aviso("⚠️ " + (err.message || "Não foi possível ler o arquivo")); }
        });
        if (q("#analisar")) q("#analisar").onclick = () => {
          const t = q("#txtContrato").value.trim();
          if (t.length < 50) { aviso("Cole o texto do contrato (pelo menos algumas cláusulas)"); return; }
          const dd = doc(id); dd.texto = A().limpar(t).slice(0, 400000); dd.em = new Date().toISOString(); if (!dd.nome) dd.nome = "Texto colado";
          aba = "relatorio"; Loja.salvar(); desenhar();
        };
        if (q("#limparTxt")) q("#limparTxt").onclick = () => { delete Loja.e.contratoDoc[id]; Loja.salvar(); desenhar(); };
        const m = Loja.e.contrato[id];
        raiz.querySelectorAll("[data-c]").forEach((i) => i.addEventListener("change", () => {
          m[i.dataset.c] = i.checked; Loja.salvar();
          i.closest(".item").classList.toggle("ok", i.checked);
          D.CONTRATO.forEach(([, , lista]) => { const el = raiz.querySelector(`[data-cont="${lista[0][0]}"]`); if (el) el.textContent = lista.filter(([k]) => m[k]).length; });
        }));
      };
      desenhar();
    }
  };
})();
