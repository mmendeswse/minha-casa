/* Contrato: envio da minuta, análise automática das cláusulas, obrigações de cada parte, checklist e direitos. */
(function () {
  "use strict";
  const { esc, card, kpi, alertas, fontes, aviso } = window.UI;
  const D = window.Dados, A = () => window.Analise;
  let aba = "analise";
  const ABAS = [["analise", "📤 1. Enviar e analisar"], ["obrigacoes", "⚖️ 2. Obrigações"], ["checklist", "✅ 3. Checklist"], ["direitos", "📚 4. Direitos"]];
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
    analiseDe,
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
                <div class="botoes"><label class="btn primario">📄 Escolher arquivo<input type="file" id="arqContrato" accept="application/pdf,.pdf,text/plain,.txt" hidden></label></div>
                ${d.nome ? `<p class="nota">📎 ${esc(d.nome)} · ${d.em ? new Date(d.em).toLocaleString("pt-BR") : ""} · ${(d.texto || "").length.toLocaleString("pt-BR")} caracteres</p>` : ""}
                <div class="campo pad-t"><label for="txtContrato">Texto do contrato</label><textarea id="txtContrato" rows="8" placeholder="Se o PDF for imagem escaneada, cole aqui o texto (copie do PDF ou digite as cláusulas principais).">${esc(d.texto || "")}</textarea></div>
                <div class="botoes"><button class="btn primario" id="analisar">🔍 Analisar cláusulas</button>${d.texto ? `<button class="btn perigo" id="limparTxt">🧹 Limpar</button>` : ""}</div>
                <p class="nota">📎 Contrato assinado, aditivos, quadro-resumo e anexos:</p><div id="anexosContrato"></div>`)}</div>
              <div class="c7">${r ? `<div class="kpi-row">${kpi({ rotulo: "🚨 Alertas", valor: String(r.alertas), sub: "Prováveis problemas ou abusos" })}${kpi({ rotulo: "⚠️ Conferir", valor: String(r.avisos), sub: "Ausentes ou incompletos" })}${kpi({ rotulo: "✅ Em ordem", valor: String(r.oks), sub: `${r.clausulas.length} cláusulas lidas` })}</div>
                ${card("🔍 Análise das cláusulas", itens.map((x) => `<div class="analise ${x.status}"><div class="analise-topo"><span>${SELO[x.status][1]}</span><b>${x.ic} ${esc(x.titulo)}</b><span class="selo-tag selo-cat">${QUEM[x.quem]}</span></div>
                  <p>${esc(x.resumo)}</p>${x.trecho ? `<details><summary>Ver o trecho do contrato</summary><blockquote>${esc(x.trecho)}</blockquote></details>` : ""}</div>`).join(""), { pad: false, sub: "Leitura automática por palavras: confirme com um advogado" })}
                <div class="espaco"></div>${card("📑 Cláusulas encontradas", `<details><summary>Mostrar ${r.clausulas.length} cláusulas</summary><ol class="lista">${r.clausulas.map((c) => `<li>${esc(c.titulo)}</li>`).join("")}</ol></details>`, { pad: false })}`
                : card("🔍 Análise das cláusulas", `<div class="empty">Envie o contrato ou cole o texto e toque em <b>Analisar</b>.<br>Confiro ${A().VERIFICACOES.length} pontos: prazo, tolerância, multa por atraso, distrato, corretagem, índices, condomínio antes das chaves, cláusulas abusivas e mais.</div>`)}</div></div>`;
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
          <div class="barra pad-t"><span></span><button class="btn" id="imprimir">🖨️ Imprimir ou salvar PDF</button></div>`;

        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => { aba = b.dataset.aba; desenhar(); }));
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
            aviso(dd.texto.length < 300 ? "⚠️ Pouco texto encontrado: o PDF pode ser imagem. Cole o texto." : "✅ Contrato lido e analisado");
            desenhar();
          } catch (err) { aviso("⚠️ " + (err.message || "Não foi possível ler o arquivo")); }
        });
        if (q("#analisar")) q("#analisar").onclick = () => {
          const t = q("#txtContrato").value.trim();
          if (t.length < 50) { aviso("Cole o texto do contrato (pelo menos algumas cláusulas)"); return; }
          const dd = doc(id); dd.texto = A().limpar(t).slice(0, 400000); dd.em = new Date().toISOString(); if (!dd.nome) dd.nome = "Texto colado";
          Loja.salvar(); desenhar();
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
