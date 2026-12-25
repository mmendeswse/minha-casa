/* Glossário: todas as palavras, com busca. */
(function () {
  "use strict";
  const { esc } = window.UI;
  const plano = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

  window.Paginas.glossario = {
    titulo: "Glossário",
    montar(raiz) {
      const G = window.Glossario;
      raiz.innerHTML = `<div class="busca-campo">${window.Icone("busca")}<input type="search" id="gq" placeholder="Ex.: INCC, matrícula, juros de obra" aria-label="Procurar palavra" autocomplete="off" enterkeyhint="search"></div><div id="gl"></div>`;
      const q = raiz.querySelector("#gq"), el = raiz.querySelector("#gl"), alvo = window.App.rota().param;
      const desenhar = () => {
        const b = plano(q.value.trim());
        el.innerHTML = G.CATEGORIAS.map(([id, nome]) => {
          const l = G.TERMOS.filter((t) => t.cat === id && (!b || plano(t.nome + " " + t.oque + " " + t.pratica).includes(b))).sort((x, y) => x.nome.localeCompare(y.nome, "pt-BR"));
          return l.length ? `<section class="card" style="margin-bottom:14px"${b || (alvo && l.some((t) => t.id === alvo)) ? "" : " data-fechado"}><header><div class="card-tit"><h2>${esc(nome)}</h2></div><span class="dim">${l.length}</span><button type="button" class="recolher" aria-expanded="true" aria-label="Recolher ou abrir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></header>
            <div class="body">${l.map((t) => `<div class="termo" id="t-${t.id}"><b>${esc(t.nome)}</b><p>${esc(t.oque)}</p>${t.pratica ? `<p>${esc(t.pratica)}</p>` : ""}</div>`).join("")}</div></section>` : "";
        }).join("") || `<div class="empty">Não achei "${esc(q.value)}". Tente outra palavra.</div>`;
        if (b) el.querySelectorAll(".card").forEach((c) => setTimeout(() => c.classList.remove("fechado"), 0));
      };
      q.addEventListener("input", desenhar);
      desenhar();
      if (alvo) setTimeout(() => { const t = document.getElementById("t-" + alvo); if (t) { t.closest(".card").classList.remove("fechado"); t.scrollIntoView({ block: "center" }); } }, 40);
    }
  };
})();
