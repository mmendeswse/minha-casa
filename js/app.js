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
    const pos = ordem.findIndex((x) => x.pg === chave), prox = ordem[pos + 1], ant = ordem[pos - 1];
    // Sub-abas da etapa numa linha, com setas para a seção anterior e a próxima (atravessa etapas).
    subnav.innerHTML = pos < 0 && etapa[2].length < 2 ? "" : `${ant ? `<a class="seta" href="#${ant.pg}" title="Anterior: ${esc(ant.t)}" aria-label="Anterior: ${esc(ant.t)}">‹</a>` : '<span class="seta vazia"></span>'}
      <div class="chips">${etapa[2].map(([pg, t]) => `<a href="#${pg}"${pg === chave ? ' class="ativo" aria-current="page"' : ""}>${esc(t)}</a>`).join("")}</div>
      ${prox ? `<a class="seta" href="#${prox.pg}" title="Próximo: ${esc(prox.t)}" aria-label="Próximo: ${esc(prox.t)}">›</a>` : '<span class="seta vazia"></span>'}`;
    const ativoSub = subnav.querySelector(".chips .ativo");
    if (ativoSub) ativoSub.scrollIntoView({ block: "nearest", inline: "center" });
    document.getElementById("tituloSecao").classList.toggle("so-leitor", etapa[2].length > 1);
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

  /* Cards recolhíveis: toque no título fecha ou abre; a escolha fica guardada por página e título. */
  const CHAVE_REC = "mc-recolhidos";
  let recolhidos = {};
  try { recolhidos = JSON.parse(localStorage.getItem(CHAVE_REC)) || {}; } catch (e) { recolhidos = {}; }
  const idCard = (c) => (location.hash || "#inicio") + "|" + ((c.querySelector(":scope > header h2") || {}).textContent || "").trim();
  function aplicar(c) {
    const f = !!recolhidos[idCard(c)];
    c.classList.toggle("fechado", f);
    const b = c.querySelector(":scope > header > .recolher");
    if (b) b.setAttribute("aria-expanded", String(!f));
  }
  conteudo.addEventListener("click", (e) => {
    const h = e.target.closest(".card > header");
    if (!h || (e.target.closest("a, input, select, textarea, label, button") && !e.target.closest(".recolher"))) return;
    const c = h.parentElement, k = idCard(c);
    if (recolhidos[k]) delete recolhidos[k]; else recolhidos[k] = 1;
    try { localStorage.setItem(CHAVE_REC, JSON.stringify(recolhidos)); } catch (er) { /* sem armazenamento */ }
    aplicar(c);
  });
  // As guias redesenham partes da tela sozinhas: reaplica o estado aos cards novos.
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches(".card")) aplicar(n);
    n.querySelectorAll(".card").forEach(aplicar);
  }))).observe(conteudo, { childList: true, subtree: true });

  window.addEventListener("hashchange", desenhar);
  const hoje = document.getElementById("dataTopbar");
  hoje.textContent = new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  desenhar();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* sem modo offline */ });
  }
})();
