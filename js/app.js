/* app.js — navegação entre as guias. */
(function () {
  "use strict";
  const { esc } = window.UI;
  const conteudo = document.getElementById("conteudo");
  const nav = document.getElementById("navPrincipal");
  const subnav = document.getElementById("subnav");
  const proximo = document.getElementById("proximo");
  // Etapas da compra, em ordem. Cada uma reúne poucas guias.
  const ETAPAS = [
    ["planejar", "💰 Planejar", [["inicio", "👤 Meu perfil"], ["mcmv", "🏛️ Minha Casa, Minha Vida"], ["simulador", "📊 Simular"], ["calculadoras", "🧮 Calculadoras"]]],
    ["pesquisar", "🔎 Pesquisar", [["pesquisa", "🔎 Antes de comprar"], ["imoveis", "🏠 Imóveis"], ["construtoras", "🏢 Construtoras"]]],
    ["conferir", "✅ Conferir", [["checklist", "✅ Checklist do imóvel"], ["documentos", "📂 Documentos"]]],
    ["fechar", "✍️ Fechar", [["negociacao", "🤝 Negociação"], ["contrato", "✍️ Contrato"], ["guia", "🛡️ Golpes e cuidados"]]],
    ["receber", "🔑 Receber", [["vistoria", "🔦 Vistoria e garantias"], ["resumo", "📋 Resumo final"]]],
    ["ajustes", "⚙️ Ajustes", [["ajustes", "⚙️ Ajustes e backup"]]]
  ];
  const ordem = ETAPAS.filter((e) => e[0] !== "ajustes").flatMap(([id, nome, l]) => l.map(([pg, t]) => ({ pg, t, etapa: id, nomeEtapa: nome })));
  let selecionado = "geral";
  try { selecionado = sessionStorage.getItem("mc-imovel") || "geral"; } catch (e) { /* sem armazenamento */ }

  window.App = {
    escolhido() { return Loja.e.imoveis.some((i) => i.id === selecionado) ? selecionado : "geral"; },
    escolher(id) { selecionado = id; try { sessionStorage.setItem("mc-imovel", id); } catch (e) { /* ignora */ } },
    seletor(ajuda) {
      const atual = this.escolhido();
      return `<div class="filtros"><label for="selImovel">Imóvel</label><select id="selImovel">
        <option value="geral">Geral (sem imóvel específico)</option>
        ${Loja.e.imoveis.map((i) => `<option value="${i.id}"${i.id === atual ? " selected" : ""}>${esc(i.nome)}</option>`).join("")}</select>
        <span class="dim">${esc(ajuda)}</span></div>`;
    },
    ligarSeletor(raiz, depois) {
      raiz.querySelector("#selImovel").addEventListener("change", (e) => { this.escolher(e.target.value); depois(); });
    },
    desenhar
  };

  function desenhar() {
    const nome = location.hash.slice(1);
    const chave = Object.prototype.hasOwnProperty.call(window.Paginas, nome) ? nome : "inicio";
    const pag = window.Paginas[chave];
    window.UI.fechar();
    const etapa = ETAPAS.find((e) => e[2].some(([pg]) => pg === chave)) || ETAPAS[0];
    subnav.innerHTML = etapa[2].length > 1 ? etapa[2].map(([pg, t]) => `<a href="#${pg}"${pg === chave ? ' class="ativo" aria-current="page"' : ""}>${esc(t)}</a>`).join("") : "";
    const pos = ordem.findIndex((x) => x.pg === chave), prox = ordem[pos + 1], ant = ordem[pos - 1];
    proximo.innerHTML = pos < 0 ? "" : `<div class="proximo">${ant ? `<a class="btn" href="#${ant.pg}">← ${esc(ant.t)}</a>` : "<span></span>"}
      ${prox ? `<a class="btn primario" href="#${prox.pg}">Próximo passo: ${esc(prox.t)} →</a>` : `<span class="dim">🎉 Fim do roteiro. Volte às guias sempre que algo mudar: o resumo se atualiza sozinho.</span>`}</div>`;
    nav.querySelectorAll("a").forEach((a) => {
      const on = a.dataset.etapa === etapa[0];
      a.classList.toggle("ativo", on);
      if (on) { a.setAttribute("aria-current", "step"); nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2; }
      else a.removeAttribute("aria-current");
    });
    document.title = pag.titulo + " · Minha Casa";
    document.getElementById("tituloSecao").textContent = pag.titulo;
    const area = document.createElement("div"); // área nova: não sobram eventos da guia anterior
    conteudo.replaceChildren(area);
    pag.montar(area);
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", desenhar);
  const hoje = document.getElementById("dataTopbar");
  hoje.textContent = new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  desenhar();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* sem modo offline */ });
  }
})();
