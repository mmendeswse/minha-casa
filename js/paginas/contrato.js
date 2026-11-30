/* Contrato e negociação. */
(function () {
  "use strict";
  const { esc, card, alertas, fontes } = window.UI;
  const D = window.Dados;

  window.Paginas.contrato = {
    titulo: "Contrato e negociação",
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido();
        const m = (Loja.e.contrato[id] = Loja.e.contrato[id] || {});
        const blocos = D.CONTRATO.map(([nome, explica, lista]) => `<div class="c6">${card(esc(nome), `<p class="nota pad2">${esc(explica)}</p>` + lista.map(([k, t]) =>
          `<label class="item linha ${m[k] ? "ok" : ""}"><input type="checkbox" data-c="${k}"${m[k] ? " checked" : ""}><span>${esc(t)}</span></label>`).join(""),
          { sub: `<span data-cont="${lista[0][0]}">${lista.filter(([k]) => m[k]).length}</span> de ${lista.length} conferidos ✅`, pad: false })}</div>`).join("");
        raiz.innerHTML = `${window.App.seletor("Marque o que você já encontrou escrito na minuta.")}
          <div class="grid">${blocos}</div>
          <div class="grid"><div class="c5">${card("🛑 Não assine se houver", alertas(D.ALERTAS_CONTRATO.map((t) => ["perigo", t, "✏️ Peça a correção por escrito antes de assinar."])), { pad: false })}</div>
            <div class="c7">${card("⚖️ Seus direitos e prazos", D.LEIS_UTEIS.map(([t, d]) => `<div class="texto"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("") + `<div class="pad2">${fontes("lei13786")}<p class="nota">Resumo informativo: as regras têm exceções. Um advogado de sua confiança deve ler a minuta.</p></div>`, { pad: false })}</div></div>
          <div class="barra"><span></span><button class="btn" id="imprimir">🖨️ Imprimir ou salvar PDF</button></div>`;
        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelectorAll("[data-c]").forEach((i) => i.addEventListener("change", () => {
          m[i.dataset.c] = i.checked; Loja.salvar();
          i.closest(".item").classList.toggle("ok", i.checked);
          D.CONTRATO.forEach(([, , lista]) => { raiz.querySelector(`[data-cont="${lista[0][0]}"]`).textContent = lista.filter(([k]) => m[k]).length; });
        }));
        raiz.querySelector("#imprimir").onclick = () => window.print();
      };
      desenhar();
    }
  };
})();
