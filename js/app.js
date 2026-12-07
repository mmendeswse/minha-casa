/* app.js — roteiro da compra: trilha das etapas, seções, modo simples/completo, tema e navegação. */
(function () {
  "use strict";
  const { esc } = window.UI;
  const $ = (id) => document.getElementById(id);
  const conteudo = $("conteudo"), trilha = $("trilha"), subnav = $("subnav"), proximo = $("proximo"), doca = $("doca"), folha = $("folha");

  // Etapas da compra, em ordem. Cada seção: [página, rótulo, aparece no modo simples?]
  const ETAPAS = [
    ["planejar", "💰 Planejar", [["inicio", "👤 Meu perfil", 1], ["mcmv", "🏛️ Minha Casa, Minha Vida", 1], ["simulador", "📊 Simular", 1], ["calculadoras", "🧮 Calculadoras", 0]]],
    ["pesquisar", "🔎 Pesquisar", [["pesquisa", "🔎 Antes de comprar", 1], ["imoveis", "🏠 Imóveis", 1], ["mapa", "🗺️ Mapa e anúncios", 1], ["construtoras", "🏢 Construtoras", 0]]],
    ["conferir", "✅ Conferir", [["checklist", "✅ Checklist do imóvel", 1], ["documentos", "📂 Documentos", 1]]],
    ["fechar", "✍️ Fechar", [["negociacao", "🤝 Negociação", 0], ["contrato", "✍️ Contrato", 1], ["guia", "🛡️ Golpes e cuidados", 1]]],
    ["receber", "🔑 Receber", [["vistoria", "🔦 Vistoria e garantias", 1], ["resumo", "📋 Resumo final", 1]]]
  ];
  // Uma frase por seção: o que fazer aqui.
  const LEADS = {
    inicio: "Preencha sua renda e veja quanto cabe no bolso, a faixa do programa e o valor aproximado do imóvel.",
    mcmv: "Descubra se você pode usar o programa, em que faixa entra e o que o banco vai pedir.",
    simulador: "Simule o imóvel que você tem em vista: parcelas, juros, saldo devedor e o dinheiro necessário na compra.",
    calculadoras: "As contas do banco passo a passo, propostas lado a lado, FGTS, custos da compra e amortização.",
    pesquisa: "O que conferir antes de dar qualquer sinal: crédito, banco, vendedor, imóvel e as leis que protegem você.",
    imoveis: "Guarde cada imóvel que visitar, com fotos, nota, prós e contras, e compare lado a lado.",
    mapa: "Escolha a região no mapa, veja seus imóveis e abra a busca dos portais já filtrada naquele bairro.",
    construtoras: "Investigue a construtora antes de comprar na planta: processos, reclamações e sinais de risco.",
    checklist: "Confira o imóvel item por item. A lista muda conforme o tipo e a situação dele.",
    documentos: "Reúna os documentos do comprador, do vendedor e do imóvel e acompanhe o que falta.",
    negociacao: "Registre visitas, propostas e promessas com data, e os dados do corretor.",
    contrato: "Envie o contrato em PDF: o app lê cláusula por cláusula, compara com a lei, aponta o que é abusivo ou vago e orienta o que negociar e levar ao advogado.",
    guia: "Golpes comuns, erros de quem compra pela primeira vez e perguntas para fazer ao corretor.",
    vistoria: "Antes de aceitar as chaves: energia e documentos primeiro, depois do teto ao piso, bancadas, pintura, móveis e acabamentos. Fotografe cada defeito e assine o termo só com ressalvas.",
    reforma: "Organize a obra depois das chaves na ordem certa: energia, documentação, forro, revestimentos, impermeabilização, pisos, pedras, pintura, móveis e decoração.",
    resumo: "Tudo o que você preencheu, na ordem da compra, com o painel \"pronto para assinar?\".",
    ajustes: "Sincronização entre aparelhos, taxas usadas nas contas, backup e restauração."
  };
  const partes = (t) => { const i = t.indexOf(" "); return i > 0 ? [t.slice(0, i), t.slice(i + 1)] : ["", t]; };
  const semEmoji = (t) => String(t).replace(/^[^\p{L}\p{N}]+/u, "");

  /* ---------- modo simples / completo (por aparelho) ---------- */
  const CHAVE_MODO = "mc-modo";
  function modoInicial() {
    try { const m = localStorage.getItem(CHAVE_MODO); if (m === "simples" || m === "completo") return m; } catch (e) { /* sem armazenamento */ }
    const e = Loja.e, usou = e.imoveis.length || e.construtoras.length || Object.keys(e.negociacoes || {}).length || Object.keys(e.calc || {}).length;
    return usou ? "completo" : "simples";
  }
  let modo = modoInicial();
  const simples = () => modo === "simples";
  const visivel = (s) => !simples() || !!s[2];
  const ordem = () => ETAPAS.flatMap(([id, nome, l]) => l.filter(visivel).map(([pg, t]) => ({ pg, t, etapa: id, nomeEtapa: nome })));
  function definirModo(m, redesenhar = true) {
    modo = m === "completo" ? "completo" : "simples";
    try { localStorage.setItem(CHAVE_MODO, modo); } catch (e) { /* sem armazenamento */ }
    document.body.classList.toggle("modo-simples", simples());
    document.querySelectorAll("[data-modo]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.modo === modo)));
    if (redesenhar) desenhar(true);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-modo]");
    if (!b) return;
    if (b.dataset.modo !== modo) { definirModo(b.dataset.modo); window.UI.aviso(simples() ? "Modo simples: só o essencial" : "Modo completo: todas as seções"); }
  });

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
    get modo() { return modo; },
    definirModo,
    desenhar,
    // Redesenha só se a pessoa não estiver digitando (dados que chegaram de outro aparelho ou taxas novas).
    atualizarSeLivre() {
      const a = document.activeElement;
      if (a && conteudo.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
      if (document.getElementById("modal").classList.contains("on")) return false;
      desenhar(true);
      return true;
    }
  };

  const seta = (dir) => `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="${dir < 0 ? "M15 5l-7 7 7 7" : "M9 5l7 7-7 7"}"/></svg>`;

  function desenhar(manterRolagem) {
    let nome = location.hash.slice(1);
    // Link de acesso da sincronização: #sync=<código>
    if (/^sync=/.test(nome)) {
      const cod = decodeURIComponent(nome.slice(5));
      history.replaceState(null, "", "#ajustes");
      nome = "ajustes";
      setTimeout(() => window.Sync && window.Sync.abrirComCodigo(cod), 50);
    }
    const chave = Object.prototype.hasOwnProperty.call(window.Paginas, nome) ? nome : "inicio";
    const pag = window.Paginas[chave];
    window.UI.fechar();
    fecharFolha();
    const lista = ordem();
    const iEtapa = ETAPAS.findIndex((e) => e[2].some(([pg]) => pg === chave));
    const etapa = ETAPAS[iEtapa] || null;
    const pos = lista.findIndex((x) => x.pg === chave), prox = pos >= 0 ? lista[pos + 1] : null, ant = pos > 0 ? lista[pos - 1] : null;
    const oculta = etapa && simples() && !etapa[2].find(([pg]) => pg === chave)[2];

    // Trilha das etapas
    trilha.innerHTML = ETAPAS.map(([id, nomeE, l], n) => {
      const pg = (l.find(visivel) || l[0])[0];
      const cls = n === iEtapa ? "ativo" : n < iEtapa ? "feito" : "";
      return `<a href="#${pg}" class="${cls}"${n === iEtapa ? ' aria-current="step"' : ""} title="Etapa ${n + 1}: ${esc(semEmoji(nomeE))}"><span class="marco">${n + 1}</span><span class="rot">${esc(semEmoji(nomeE))}</span></a>`;
    }).join("");
    // Seções da etapa
    subnav.innerHTML = etapa ? etapa[2].filter((s) => visivel(s) || s[0] === chave).map(([pg, t]) => `<a href="#${pg}"${pg === chave ? ' class="ativo" aria-current="page"' : ""}><span aria-hidden="true">${partes(t)[0]}</span>${esc(partes(t)[1])}</a>`).join("") : "";
    const ativoSub = subnav.querySelector(".ativo");
    if (ativoSub) ativoSub.scrollIntoView({ block: "nearest", inline: "center" });
    $("lnkAjustes").classList.toggle("ativo", chave === "ajustes");

    // Cabeçalho da página
    $("sobretitulo").textContent = etapa ? `Etapa ${iEtapa + 1} de ${ETAPAS.length} · ${semEmoji(etapa[1])}` : "Configurações";
    $("tituloSecao").textContent = semEmoji(pag.titulo);
    $("leadSecao").textContent = LEADS[chave] || "";
    $("faixaModo").innerHTML = oculta ? `<div class="faixa-modo"><span>Esta seção faz parte do <b>modo completo</b>. No modo simples ela fica fora do roteiro.</span><button type="button" class="btn pequeno" data-modo="completo">Mostrar tudo</button></div>` : "";
    document.title = semEmoji(pag.titulo) + " · Minha Casa";

    // Anterior / próximo: no computador, ao fim da página; no celular, na doca.
    proximo.innerHTML = pos < 0 ? "" : `<div class="proximo">${ant ? `<a class="btn" href="#${ant.pg}">← ${esc(partes(ant.t)[1])}</a>` : "<span></span>"}
      ${prox ? `<a class="btn primario" href="#${prox.pg}">Próximo: ${esc(partes(prox.t)[1])} →</a>` : `<span class="dim">🎉 Fim do roteiro. Volte quando algo mudar: o resumo se atualiza sozinho.</span>`}</div>`;
    const rotDoca = etapa ? `${iEtapa + 1}/${ETAPAS.length} · ${partes((etapa[2].find(([pg]) => pg === chave) || ["", ""])[1])[1]}` : "Roteiro";
    doca.innerHTML = `${ant ? `<a class="seta" href="#${ant.pg}" aria-label="Anterior: ${esc(partes(ant.t)[1])}">${seta(-1)}</a>` : '<span class="seta vazia"></span>'}
      <button type="button" class="roteiro-btn" id="abrirRoteiro" aria-haspopup="dialog"><svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h16M4 12h16M4 18h10"/></svg><span>${esc(rotDoca)}</span></button>
      ${prox ? `<a class="seta" href="#${prox.pg}" aria-label="Próximo: ${esc(partes(prox.t)[1])}">${seta(1)}</a>` : '<span class="seta vazia"></span>'}`;
    $("abrirRoteiro").onclick = abrirFolha;

    const rolagem = window.scrollY;
    const area = document.createElement("div"); // área nova: não sobram eventos da guia anterior
    conteudo.replaceChildren(area);
    pag.montar(area);
    window.scrollTo(0, manterRolagem === true ? rolagem : 0);
  }

  /* ---------- folha do roteiro (celular) ---------- */
  let focoAntesFolha = null;
  function abrirFolha() {
    const atual = location.hash.slice(1) || "inicio";
    const escondidas = ETAPAS.reduce((s, e) => s + e[2].filter((x) => !visivel(x)).length, 0);
    folha.innerHTML = `<div class="alca"></div><h3 id="folhaTit">Roteiro da compra</h3>
      <div class="modo" role="radiogroup" aria-label="Quanto mostrar"><button type="button" role="radio" data-modo="simples" aria-checked="${simples()}">Simples</button><button type="button" role="radio" data-modo="completo" aria-checked="${!simples()}">Completo</button></div>
      ${ETAPAS.map(([id, nomeE, l], n) => `<div class="fo-etapa${l.some(([pg]) => pg === atual) ? " ativa" : ""}"><div class="fo-tit"><span class="marco">${n + 1}</span>${esc(semEmoji(nomeE))}</div>
        <div class="fo-links">${l.filter(visivel).map(([pg, t]) => `<a href="#${pg}"${pg === atual ? ' class="ativo"' : ""}>${esc(t)}</a>`).join("")}</div></div>`).join("")}
      ${simples() && escondidas ? `<p class="nota">No modo completo aparecem mais ${escondidas} seções: calculadoras, construtoras e negociação.</p>` : ""}
      <div class="fo-extra"><a class="btn pequeno" href="#ajustes">⚙️ Ajustes e backup</a><button type="button" class="btn pequeno" id="foFechar">Fechar</button></div>`;
    focoAntesFolha = document.activeElement;
    folha.classList.add("on");
    document.getElementById("scrim").classList.add("on");
    document.getElementById("scrim").onclick = fecharFolha;
    folha.querySelector("#foFechar").onclick = fecharFolha;
    const alvo = folha.querySelector(".fo-links a.ativo") || folha.querySelector("a,button");
    if (alvo) alvo.focus();
  }
  function fecharFolha() {
    if (!folha.classList.contains("on")) return;
    folha.classList.remove("on");
    if (!document.getElementById("modal").classList.contains("on")) document.getElementById("scrim").classList.remove("on");
    if (focoAntesFolha && focoAntesFolha.isConnected) focoAntesFolha.focus();
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFolha(); });
  folha.addEventListener("click", (e) => { if (e.target.closest("a[href]")) fecharFolha(); });

  /* ---------- tema claro ou escuro: o botão alterna e guarda; sem escolha, segue o aparelho ---------- */
  const raizHtml = document.documentElement;
  const midiaEscura = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  function aplicarTema(t) {
    raizHtml.setAttribute("data-tema", t);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", t === "escuro" ? "#0C1A2C" : "#F3EEE4"));
    document.dispatchEvent(new CustomEvent("tema", { detail: t }));
  }
  $("btnTema").addEventListener("click", () => {
    const t = raizHtml.getAttribute("data-tema") === "escuro" ? "claro" : "escuro";
    try { localStorage.setItem("mc-tema", t); } catch (e) { /* sem armazenamento */ }
    aplicarTema(t);
  });
  if (midiaEscura && midiaEscura.addEventListener) midiaEscura.addEventListener("change", (e) => {
    let escolhido = null;
    try { escolhido = localStorage.getItem("mc-tema"); } catch (er) { /* sem armazenamento */ }
    if (!escolhido) aplicarTema(e.matches ? "escuro" : "claro");
  });

  /* ---------- cards recolhíveis: a escolha fica guardada por página e título ---------- */
  const CHAVE_REC = "mc-recolhidos";
  let recolhidos = {};
  try { recolhidos = JSON.parse(localStorage.getItem(CHAVE_REC)) || {}; } catch (e) { recolhidos = {}; }
  const idCard = (c) => (location.hash || "#inicio") + "|" + ((c.querySelector(":scope > header h2") || {}).textContent || "").trim();
  function aplicar(c) {
    const v = recolhidos[idCard(c)];
    const f = v === undefined ? c.hasAttribute("data-fechado") : !!v;
    c.classList.toggle("fechado", f);
    const b = c.querySelector(":scope > header > .recolher");
    if (b) b.setAttribute("aria-expanded", String(!f));
  }
  conteudo.addEventListener("click", (e) => {
    const h = e.target.closest(".card > header");
    if (!h || (e.target.closest("a, input, select, textarea, label, button") && !e.target.closest(".recolher"))) return;
    const c = h.parentElement, k = idCard(c);
    recolhidos[k] = c.classList.contains("fechado") ? 0 : 1;
    try { localStorage.setItem(CHAVE_REC, JSON.stringify(recolhidos)); } catch (er) { /* sem armazenamento */ }
    aplicar(c);
  });
  // As guias redesenham partes da tela sozinhas: reaplica o estado aos cards novos.
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches(".card")) aplicar(n);
    n.querySelectorAll(".card").forEach(aplicar);
  }))).observe(conteudo, { childList: true, subtree: true });

  // Taxas novas do Banco Central: redesenha a tela (se a pessoa não estiver digitando).
  document.addEventListener("indicadores", () => window.App.atualizarSeLivre());

  $("pular").addEventListener("click", (e) => { e.preventDefault(); $("principal").focus(); });
  window.addEventListener("hashchange", () => desenhar());
  definirModo(modo, false);
  desenhar();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* sem modo offline */ });
  }
})();
