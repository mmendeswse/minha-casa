/* Checklist de verificação do imóvel ou empreendimento. */
(function () {
  "use strict";
  const { esc, card, kpi, aviso } = window.UI;
  const D = window.Dados, C = window.Calc;
  let filtro = null; // sem escolha: no modo simples começa nos essenciais
  const filtroAtual = () => filtro || (window.App && window.App.modo === "simples" ? "essenciais" : "todos");

  const imovel = (id) => Loja.e.imoveis.find((i) => i.id === id);
  // Sem imóvel escolhido, usa o tipo e a situação do simulador.
  const perfilDe = (id) => imovel(id) || { id: "geral", nome: "Geral", tipo: Loja.e.sim.tipo, situacao: Loja.e.sim.situacao };

  function itens(id) {
    const im = perfilDe(id);
    return D.CHECKLIST.map(([etapa, lista]) => [etapa, lista.filter((x) => C.aplica(x[3], im.tipo, im.situacao))]).filter((g) => g[1].length);
  }
  function resumo(id = window.App.escolhido()) {
    const marcas = Loja.e.checks[id] || {};
    let ok = 0, total = 0, problemas = 0;
    itens(id).forEach(([, l]) => l.forEach(([k]) => {
      const s = (marcas[k] || {}).s;
      if (s === "na") return;
      total++; if (s === "ok") ok++; if (s === "problema") problemas++;
    }));
    return { ok, total, problemas, nome: perfilDe(id).nome };
  }
  function pendenciasCriticas(id = window.App.escolhido()) {
    const marcas = Loja.e.checks[id] || {}, nome = perfilDe(id).nome, r = [];
    itens(id).forEach(([, l]) => l.forEach(([k, texto, , , critico]) => {
      const s = (marcas[k] || {}).s;
      if (s === "problema") r.push({ texto, nome, problema: true });
      else if (critico && s !== "ok" && s !== "na") r.push({ texto, nome, problema: false });
    }));
    return r.sort((a, b) => b.problema - a.problema);
  }

  window.Paginas.checklist = {
    titulo: "Checklist do imóvel",
    itens, resumo, pendenciasCriticas,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), im = perfilDe(id);
        const marcas = (Loja.e.checks[id] = Loja.e.checks[id] || {});
        const grupos = itens(id).map(([etapa, lista]) => {
          const vis = lista.filter(([k, , , , crit]) => {
            const s = (marcas[k] || {}).s;
            if (filtroAtual() === "pendentes") return !s;
            if (filtroAtual() === "problemas") return s === "problema";
            if (filtroAtual() === "essenciais") return crit;
            return true;
          });
          if (!vis.length) return "";
          const feitos = lista.filter(([k]) => ["ok", "na"].includes((marcas[k] || {}).s)).length;
          return card(esc(etapa), vis.map(([k, texto, como, , crit]) => {
            const m = marcas[k] || {};
            return `<div class="item ${m.s || ""}"><div class="item-txt"><b>${esc(texto)}</b>${crit ? ' <span class="selo-tag selo-pendente">⭐ essencial</span>' : ""}<span>${esc(como)}</span></div>
              <div class="estados" role="group" aria-label="Situação: ${esc(texto)}">${[["ok", "✅ OK"], ["problema", "🚩 Problema"], ["na", "➖ Não se aplica"]].map(([v, t]) => `<button type="button" data-item="${k}" data-v="${v}" class="${m.s === v ? "ativo " + v : ""}" aria-pressed="${m.s === v}">${t}</button>`).join("")}</div>
              <input class="nota-item" data-nota="${k}" value="${esc(m.n)}" placeholder="Anotação: o que viu, quem respondeu, data" aria-label="Anotação: ${esc(texto)}"></div>`;
          }).join(""), { sub: `${feitos} de ${lista.length} resolvidos`, pad: false });
        }).join('<div class="espaco"></div>');
        const r = resumo(id);
        raiz.innerHTML = `${window.App.seletor("O checklist muda conforme o tipo e a situação do imóvel.")}
          ${id === "geral" ? `<p class="nota">Modo geral: usando <b>${im.tipo === "casa" ? "casa" : "apartamento"}</b>, <b>${{ novo: "novo", usado: "usado", planta: "na planta" }[im.situacao]}</b> (escolha no Simulador ou cadastre o imóvel).</p>` : ""}
          <div class="kpi-row">${kpi({ rotulo: "✅ Conferidos", valor: `${r.ok} de ${r.total}`, sub: r.nome, fracao: r.total ? r.ok / r.total : 0, cor: "var(--up)" })}
            ${kpi({ rotulo: "🚩 Problemas", valor: String(r.problemas), sub: r.problemas ? "Resolva antes de pagar" : "Nenhum marcado", fracao: r.total ? r.problemas / r.total : 0, cor: "var(--down)" })}
            ${kpi({ rotulo: "⭐ Essenciais pendentes", valor: String(pendenciasCriticas(id).filter((x) => !x.problema).length), sub: "Não assine com pendência" })}</div>
          <div class="barra"><div class="abas">${[["todos", "📚 Todos"], ["essenciais", "⭐ Essenciais"], ["pendentes", "⏳ Pendentes"], ["problemas", "🚩 Problemas"]].map(([v, t]) => `<button data-filtro="${v}" class="${filtroAtual() === v ? "ativo" : ""}" aria-pressed="${filtroAtual() === v}">${t}</button>`).join("")}</div>
            <button class="btn" id="imprimir">🖨️ Imprimir ou salvar PDF</button></div>
          ${grupos || card("Nada neste filtro", `<div class="empty">Escolha outro filtro.</div>`)}`;
        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelectorAll("[data-filtro]").forEach((b) => (b.onclick = () => { filtro = b.dataset.filtro; desenhar(); }));
        raiz.querySelectorAll("[data-item]").forEach((b) => (b.onclick = () => {
          const k = b.dataset.item, m = (marcas[k] = marcas[k] || {});
          m.s = m.s === b.dataset.v ? "" : b.dataset.v;
          Loja.salvar();
          const y = window.scrollY; desenhar(); window.scrollTo(0, y);
          const novo = raiz.querySelector(`[data-item="${k}"][data-v="${b.dataset.v}"]`);
          if (novo) novo.focus({ preventScroll: true });
          if (m.s === "problema") aviso("Anote o problema e só avance com solução por escrito");
        }));
        raiz.querySelectorAll("[data-nota]").forEach((i) => i.addEventListener("input", () => {
          (marcas[i.dataset.nota] = marcas[i.dataset.nota] || {}).n = i.value; Loja.salvar();
        }));
        raiz.querySelector("#imprimir").onclick = () => window.print();
      };
      desenhar();
    }
  };
})();
