/* Documentos para a proposta e o contrato. */
(function () {
  "use strict";
  const { esc, card, kpi, marca } = window.UI;
  const D = window.Dados;
  const PESSOAIS = ["comprador", "fgts"]; // valem para qualquer imóvel

  const perfilDe = (id) => Loja.e.imoveis.find((i) => i.id === id) || { nome: "Geral", situacao: Loja.e.sim.situacao, vendedor: Loja.e.sim.situacao === "usado" ? "pf" : "pj" };

  function grupos(id) {
    const im = perfilDe(id), usaFgts = !!Loja.e.perfil.usaFgts;
    return D.DOCUMENTOS.filter(([, quando]) => {
      if (quando === "fgts") return usaFgts;
      if (quando === "vendedorPF") return im.vendedor === "pf";
      if (quando === "vendedorPJ") return im.vendedor !== "pf";
      if (quando === "imovel") return im.situacao !== "planta";
      if (quando === "planta") return im.situacao === "planta";
      return true;
    });
  }
  const caixa = (id, quando) => {
    const k = PESSOAIS.includes(quando) ? "pessoal" : id;
    return (Loja.e.docs[k] = Loja.e.docs[k] || {});
  };
  function resumo(id = window.App.escolhido()) {
    let ok = 0, total = 0;
    grupos(id).forEach(([, quando, lista]) => {
      const m = Loja.e.docs[PESSOAIS.includes(quando) ? "pessoal" : id] || {};
      lista.forEach(([k]) => { const s = (m[k] || {}).s; if (s === "na") return; total++; if (s === "ok") ok++; });
    });
    return { ok, total, nome: perfilDe(id).nome };
  }

  window.Paginas.documentos = {
    titulo: "Documentos",
    resumo,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), r = resumo(id);
        const blocos = grupos(id).map(([nome, quando, lista]) => {
          const m = caixa(id, quando);
          const feitos = lista.filter(([k]) => ["ok", "na"].includes((m[k] || {}).s)).length;
          return `<div class="c6">${card(esc(nome), lista.map(([k, texto]) => {
            const d = m[k] || {};
            return `<div class="item ${d.s || ""}"><div class="item-txt"><b>${esc(texto)}</b></div>
              <div class="estados" role="group" aria-label="${esc(texto)}">${[["ok", "✅ Tenho"], ["falta", "⏳ Pedido"], ["na", "➖ Não se aplica"]].map(([v, t]) => `<button type="button" data-g="${quando}" data-doc="${k}" data-v="${v}" class="${d.s === v ? "ativo " + v : ""}" aria-pressed="${d.s === v}">${t}</button>`).join("")}</div>
              <input class="nota-item" data-g="${quando}" data-nota="${k}" value="${esc(d.n)}" placeholder="Anotação: validade, com quem pedir" aria-label="Anotação: ${esc(texto)}"></div>`;
          }).join(""), { sub: `${feitos} de ${lista.length}${PESSOAIS.includes(quando) ? " · vale para todos os imóveis" : ""}`, pad: false })}</div>`;
        }).join("");
        raiz.innerHTML = `${window.App.seletor("A lista muda se o imóvel é pronto ou na planta, e conforme quem vende.")}
          <div class="kpi-row">${kpi({ rotulo: "📂 Documentos reunidos", valor: `${r.ok} de ${r.total}`, sub: r.nome, fracao: r.total ? r.ok / r.total : 0, cor: "var(--up)" })}</div>
          <div class="barra"><div id="opFgts">${marca({ id: "usaFgts", rotulo: "Vou usar FGTS", valor: Loja.e.perfil.usaFgts })}</div>
            <div class="botoes"><button class="btn" id="copiarFalta">📋 Copiar o que falta</button><button class="btn" id="imprimir">🖨️ Imprimir ou salvar PDF</button></div></div>
          <div class="grid">${blocos}</div>
          <p class="nota">Cada banco pode pedir outros documentos e certidões. Confirme a lista e a validade antes de emitir.</p>${window.UI.fontes("caixaFaq")}`;
        window.App.ligarSeletor(raiz, desenhar);
        window.UI.ligar(raiz.querySelector("#opFgts"), Loja.e.perfil, desenhar);
        const redesenhar = () => { const y = window.scrollY; desenhar(); window.scrollTo(0, y); };
        raiz.querySelectorAll("[data-doc]").forEach((b) => (b.onclick = () => {
          const m = caixa(id, b.dataset.g), k = b.dataset.doc, d = (m[k] = m[k] || {});
          d.s = d.s === b.dataset.v ? "" : b.dataset.v; Loja.salvar(); redesenhar();
          const n = raiz.querySelector(`[data-g="${b.dataset.g}"][data-doc="${k}"][data-v="${b.dataset.v}"]`);
          if (n) n.focus({ preventScroll: true });
        }));
        raiz.querySelectorAll("[data-nota]").forEach((i) => i.addEventListener("input", () => {
          const m = caixa(id, i.dataset.g); (m[i.dataset.nota] = m[i.dataset.nota] || {}).n = i.value; Loja.salvar();
        }));
        raiz.querySelector("#imprimir").onclick = () => window.print();
        raiz.querySelector("#copiarFalta").onclick = () => {
          const txt = grupos(id).map(([nome, quando, lista]) => {
            const m = caixa(id, quando);
            const f = lista.filter(([k]) => !["ok", "na"].includes((m[k] || {}).s));
            return f.length ? nome + ":\n" + f.map(([, t]) => "- " + t).join("\n") : "";
          }).filter(Boolean).join("\n\n");
          window.UI.copiar(txt ? "Documentos que ainda faltam:\n\n" + txt : "Nenhum documento pendente.");
        };
      };
      desenhar();
    }
  };
})();
