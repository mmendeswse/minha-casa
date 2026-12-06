/* Antes de comprar: pesquisas e regras para conferir antes de dar sinal ou assinar. */
(function () {
  "use strict";
  const { esc, card, kpi, alertas, fontes } = window.UI;
  const D = window.Dados;
  let filtro = null; // sem escolha: no modo simples começa nos essenciais
  const filtroAtual = () => filtro || (window.App && window.App.modo === "simples" ? "essenciais" : "todos");

  const todos = () => D.PESQUISA.flatMap(([, , l]) => l);
  function resumo() {
    const m = Loja.e.pesquisa, l = todos();
    const ok = l.filter(([k]) => m[k]).length;
    const essenciais = l.filter((x) => x[4]);
    const faltam = essenciais.filter(([k]) => !m[k]);
    return { ok, total: l.length, essenciais: essenciais.length, faltam };
  }

  window.Paginas.pesquisa = {
    titulo: "🔎 Antes de comprar",
    resumo,
    montar(raiz) {
      const m = Loja.e.pesquisa;
      const desenhar = () => {
        const r = resumo();
        const grupos = D.PESQUISA.map(([emoji, nome, lista]) => {
          const vis = lista.filter(([k, , , , ess]) => filtroAtual() === "essenciais" ? ess : filtroAtual() === "pendentes" ? !m[k] : true);
          if (!vis.length) return "";
          const feitos = lista.filter(([k]) => m[k]).length;
          return `<div class="c6">${card(`${emoji} ${esc(nome)}`, vis.map(([k, ic, titulo, porque, ess]) =>
            `<label class="pesq ${m[k] ? "ok" : ""}"><input type="checkbox" data-p="${k}"${m[k] ? " checked" : ""}>
              <span class="pesq-ic" aria-hidden="true">${ic}</span>
              <span class="pesq-txt"><b>${esc(titulo)}</b>${ess ? ' <span class="selo-tag selo-pendente">⭐ essencial</span>' : ""}<span>${esc(porque)}</span></span></label>`).join(""),
            { sub: `${feitos === lista.length ? "✅" : "⏳"} ${feitos} de ${lista.length} feitos`, pad: false })}</div>`;
        }).filter(Boolean);

        const veredito = !r.faltam.length
          ? ["sucesso", "Pesquisas essenciais concluídas", "Agora confira o checklist do imóvel, os documentos e leia o contrato com calma."]
          : r.faltam.length <= 3
            ? ["aviso", `Quase lá: faltam ${r.faltam.length} itens essenciais`, r.faltam.map((x) => x[2]).join(" · ")]
            : ["perigo", `Ainda não dê sinal: faltam ${r.faltam.length} itens essenciais`, "Comece por crédito aprovado, matrícula atualizada e vendedor conferido."];

        raiz.innerHTML = `${alertas([["perigo", "Regra de ouro", "Nada de PIX, sinal ou assinatura antes de conferir crédito, matrícula, vendedor e contrato. Documento primeiro, dinheiro depois."]])}
          <div class="espaco"></div>
          <div class="kpi-row">
            ${kpi({ rotulo: "📋 Pesquisas feitas", valor: `${r.ok} de ${r.total}`, sub: "Marque conforme for concluindo", fracao: r.total ? r.ok / r.total : 0, cor: "var(--up)" })}
            ${kpi({ rotulo: "⭐ Essenciais", valor: `${r.essenciais - r.faltam.length} de ${r.essenciais}`, sub: r.faltam.length ? "Não pague sinal com pendência" : "Tudo certo", fracao: r.essenciais ? (r.essenciais - r.faltam.length) / r.essenciais : 0, cor: r.faltam.length ? "var(--acc)" : "var(--up)" })}
          </div>
          ${alertas([veredito])}
          <div class="barra"><div class="abas">${[["todos", "📚 Todos"], ["essenciais", "⭐ Essenciais"], ["pendentes", "⏳ Pendentes"]].map(([v, t]) => `<button data-filtro="${v}" class="${filtroAtual() === v ? "ativo" : ""}" aria-pressed="${filtroAtual() === v}">${t}</button>`).join("")}</div>
            <button class="btn" id="imprimir">🖨️ Imprimir ou salvar PDF</button></div>
          ${grupos.length ? `<div class="grid">${grupos.join("")}</div>` : card("🎉 Nada pendente neste filtro", `<div class="empty">Escolha outro filtro.</div>`)}
          ${card("🔗 Próximos passos no app", `<div class="atalhos">
              <a href="#mcmv">🏛️ Ver se me encaixo no MCMV</a><a href="#simulador">🧮 Simular parcelas</a>
              <a href="#checklist">✅ Checklist do imóvel</a><a href="#documentos">📂 Separar documentos</a>
              <a href="#contrato">✍️ Conferir contrato</a><a href="#guia">🛡️ Golpes e cuidados</a></div>`)}
          <div class="pad2">${fontes("registrato", "lei9514", "lei13097", "lei6015", "cc", "cdc")}<p class="nota">Resumo informativo, conferido em ${D.DATA_REVISAO}. Regras têm exceções: confirme no banco, no cartório e com um advogado de sua confiança.</p></div>`;

        raiz.querySelectorAll("[data-filtro]").forEach((b) => (b.onclick = () => { filtro = b.dataset.filtro; desenhar(); }));
        raiz.querySelectorAll("[data-p]").forEach((i) => i.addEventListener("change", () => {
          m[i.dataset.p] = i.checked; Loja.salvar();
          const y = window.scrollY; desenhar(); window.scrollTo(0, y);
          const n = raiz.querySelector(`[data-p="${i.dataset.p}"]`);
          if (n) n.focus({ preventScroll: true });
        }));
        raiz.querySelector("#imprimir").onclick = () => window.print();
      };
      desenhar();
    }
  };
})();
