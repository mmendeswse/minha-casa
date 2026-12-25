/* app.js — a casca do app: cinco áreas, seções de cada uma, tema, janelas de baixo e navegação. */
(function () {
  "use strict";
  const { esc } = window.UI;
  const $ = (id) => document.getElementById(id);
  const conteudo = $("conteudo"), areas = $("areas"), barra = $("barraApp"), subnav = $("subnav"), proximo = $("proximo"), folha = $("folha");

  /* Áreas do app. Cada seção: [página, rótulo, aparece no modo simples?, andar do roteiro] */
  const AREAS = [
    ["inicio", "Início", "casa", [["inicio", "Início", 1]]],
    ["imoveis", "Imóveis", "predio", [["imoveis", "Meus imóveis", 1], ["precos", "Preços pagos", 1], ["mapa", "Mapa e anúncios", 1], ["construtoras", "Construtoras", 1]]],
    ["plano", "Plano", "plano", [["plano", "Meta e entrada", 1], ["agenda", "Agenda", 1], ["perfil", "Meu perfil", 1]]],
    ["contas", "Contas", "contas", [["contas", "Por onde começar", 1], ["simulador", "Simulador", 1], ["planta", "Na planta", 1], ["comparar", "Planta x pronto", 1], ["simulacoes", "Simulações do banco", 1], ["mcmv", "Minha Casa, Minha Vida", 1], ["calculadoras", "Calculadoras", 0]]],
    ["roteiro", "Roteiro", "roteiro", [["roteiro", "O prédio", 1], ["pesquisa", "Antes do sinal", 1, 3], ["checklist", "Checklist", 1, 3], ["documentos", "Documentos", 1, 3], ["negociacao", "Negociação", 0, 4], ["contrato", "Contrato", 1, 4], ["guia", "Golpes e cuidados", 1, 4], ["vistoria", "Vistoria", 1, 5], ["reforma", "Reforma", 0, 5], ["resumo", "Resumo", 1], ["glossario", "Glossário", 1]]]
  ];
  // Uma frase por seção: o que fazer aqui.
  const LEADS = {
    precos: "O que as pessoas pagaram de verdade em São Paulo, pelas compras registradas na prefeitura.",
    imoveis: "Guarde cada imóvel que achar. A nota de oportunidade mostra quais valem a visita.",
    mapa: "Metrô, compras pelo programa e a busca dos portais já filtrada no bairro.",
    construtoras: "Investigue a construtora antes de comprar na planta: processos, reclamações e sinais de risco.",
    plano: "Quando comprar, quanto juntar e se dá tempo.",
    agenda: "Visitas, parcelas e prazos num lugar só. Dá para mandar para o Google Agenda.",
    perfil: "Sua renda e o que você já tem. É daqui que saem todas as contas.",
    contas: "Escolha pela pergunta que você quer responder.",
    simulador: "Parcelas, juros e o dinheiro necessário para um imóvel específico.",
    planta: "Quanto sai do seu bolso, mês a mês, do ato até depois das chaves.",
    comparar: "Esperar a obra ou comprar pronto? A conta inclui aluguel, juros de obra e correção.",
    simulacoes: "O que digitar no simulador da Caixa e onde guardar o resultado, para comparar bancos.",
    mcmv: "Se você pode usar o programa, em que faixa entra e o que o banco vai pedir.",
    calculadoras: "As contas do banco passo a passo, propostas lado a lado, FGTS, custos da compra e amortização.",
    roteiro: "Cinco andares, da organização às chaves. Cada janela acesa é um passo feito.",
    pesquisa: "O que conferir antes de pagar qualquer valor: crédito, vendedor, imóvel e as leis que protegem você.",
    checklist: "Confira o imóvel item por item. A lista muda conforme o tipo e a situação dele.",
    documentos: "Os seus, os do vendedor e os do imóvel, com o que ainda falta.",
    negociacao: "Registre visitas, propostas e promessas com data, e os dados do corretor.",
    contrato: "Envie o PDF: o app lê cláusula por cláusula, compara com a lei e aponta o que negociar.",
    guia: "Golpes comuns, erros de quem compra pela primeira vez e perguntas para fazer ao corretor.",
    vistoria: "Teste tudo antes de aceitar as chaves, fotografe os defeitos e assine só com ressalvas.",
    reforma: "A obra depois das chaves na ordem certa, para não refazer nada.",
    resumo: "Tudo o que você preencheu, na ordem da compra, e se já dá para assinar.",
    glossario: "As palavras do banco, do cartório e da construtora em português simples.",
    ajustes: "Aparelhos, backup, avisos, aparência e as taxas usadas nas contas."
  };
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
    if (b.dataset.modo !== modo) { definirModo(b.dataset.modo); window.UI.aviso(simples() ? "Modo simples: só o essencial" : "Modo completo: tudo à mostra"); }
  });

  // Imóvel das listas (checklist, documentos, contrato...): o escolhido nesta visita ou o mais adiantado na compra.
  let selecionado = null;
  try { selecionado = sessionStorage.getItem("mc-imovel"); } catch (e) { /* sem armazenamento */ }

  // Endereço da tela: #pagina ou #pagina/parametro
  function rota() {
    const [nome, ...resto] = location.hash.slice(1).split("/");
    const pg = Object.prototype.hasOwnProperty.call(window.Paginas, nome) ? nome : "inicio";
    let param = "";
    try { param = decodeURIComponent(resto.join("/")); } catch (e) { param = ""; }
    return { pg, param: pg === nome ? param : "" };
  }

  window.App = {
    AREAS, LEADS, rota, semEmoji,
    escolhido() {
      const l = Loja.e.imoveis;
      if (selecionado === "geral" || l.some((i) => i.id === selecionado)) return selecionado;
      const p = ["comprado", "proposta", "favorito"].map((st) => l.find((i) => i.status === st)).find(Boolean);
      return p ? p.id : "geral";
    },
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
    definirModo, desenhar, abrirFolha, fecharFolha, aplicarTema, trocarTema,
    ir(h) { if (location.hash === h) desenhar(); else location.hash = h; },
    // Redesenha só se a pessoa não estiver digitando (dados que chegaram de outro aparelho ou taxas novas).
    atualizarSeLivre() {
      const a = document.activeElement;
      if (a && conteudo.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) return false;
      if ($("modal").classList.contains("on") || folha.classList.contains("on")) return false;
      desenhar(true);
      return true;
    }
  };

  /* ---------- desenho da tela ---------- */
  const rolagens = {}; // onde a pessoa estava em cada tela, para o botão voltar
  const indice = () => (window.navigation && window.navigation.currentEntry ? window.navigation.currentEntry.index : -1);
  let indiceAnterior = indice(), chaveAnterior = location.hash;

  function desenhar(manterRolagem) {
    // Link de acesso da sincronização: #sync=<código>
    if (/^#sync=/.test(location.hash)) {
      const cod = decodeURIComponent(location.hash.slice(6));
      history.replaceState(null, "", "#ajustes");
      setTimeout(() => window.Sync && window.Sync.abrirComCodigo(cod), 50);
    }
    const { pg } = rota(), pag = window.Paginas[pg];
    window.UI.fechar(); fecharFolha(); if (window.Busca) window.Busca.fechar();
    const iArea = AREAS.findIndex((a) => a[3].some(([p]) => p === pg)), area = AREAS[iArea] || null, sec = area ? area[3].find(([p]) => p === pg) : null;

    const avisos = window.Agenda ? window.Agenda.pendentes().length : 0;
    const link = ([id, nome, ico], n) => `<a href="#${id}"${n === iArea ? ' class="ativo" aria-current="page"' : ""}><span class="vidro">${window.Icone(ico)}${id === "plano" && avisos ? `<span class="aviso-n" aria-label="${avisos} para hoje ou atrasados">${avisos}</span>` : ""}</span>${esc(nome)}</a>`;
    areas.innerHTML = AREAS.map(link).join(""); barra.innerHTML = areas.innerHTML;

    const itens = area ? area[3].filter((s) => visivel(s) || s[0] === pg) : [];
    subnav.innerHTML = itens.length > 1 ? itens.map((s, i) => {
      const [p, t, , andar] = s, novoAndar = andar && (!i || itens[i - 1][3] !== andar), sep = i && area[0] === "roteiro" && p === "resumo" ? '<span class="sep" aria-hidden="true"></span>' : "";
      return `${sep}<a href="#${p}"${p === pg ? ' class="ativo" aria-current="page"' : ""}>${novoAndar ? `<span class="andar" title="${andar}º andar do roteiro">${andar}</span>` : ""}${esc(t)}</a>`;
    }).join("") : "";
    subnav.setAttribute("aria-label", area ? "Seções de " + area[1] : "Seções");
    const ativo = subnav.querySelector(".ativo");
    if (ativo) subnav.scrollLeft = Math.max(0, ativo.offsetLeft - subnav.offsetLeft - (subnav.clientWidth - ativo.offsetWidth) / 2);
    $("lnkAjustes").classList.toggle("ativo", pg === "ajustes");

    const titulo = semEmoji(typeof pag.titulo === "function" ? pag.titulo() : pag.titulo);
    $("tituloSecao").textContent = pg === "inicio" ? "" : titulo;
    $("tituloTopo").textContent = pg === "inicio" ? "Minha Casa" : area && area[3][0][0] !== pg && sec ? sec[1] : area ? area[1] : titulo;
    document.querySelector(".marca").setAttribute("aria-label", `Minha Casa${pg === "inicio" ? "" : ", " + $("tituloTopo").textContent}. Ir para o início`);
    $("leadSecao").textContent = LEADS[pg] || "";
    document.title = (pg === "inicio" ? "" : titulo + " | ") + "Minha Casa";
    $("faixaModo").innerHTML = sec && !visivel(sec) ? `<div class="faixa-modo"><span>Esta seção faz parte do <b>modo completo</b>.</span><button type="button" class="btn pequeno" data-modo="completo">Mostrar tudo</button></div>` : "";

    // No roteiro, as telas seguem uma ordem: anterior e próxima no fim da página.
    const ordem = area && area[0] === "roteiro" ? area[3].filter((s) => visivel(s) && s[3]) : [], k = ordem.findIndex(([p]) => p === pg);
    const ant = k > 0 ? ordem[k - 1] : null, prox = k >= 0 ? ordem[k + 1] || ["resumo", "Resumo"] : null;
    proximo.innerHTML = k < 0 ? "" : `<div class="proximo">${ant ? `<a class="btn" href="#${ant[0]}">${window.Icone("voltar")}${esc(ant[1])}</a>` : `<a class="btn" href="#roteiro">${window.Icone("voltar")}O prédio</a>`}<a class="btn primario" href="#${prox[0]}">${esc(prox[1])}${window.Icone("seta")}</a></div>`;

    document.querySelector(".cabeca").hidden = false;
    const y = window.scrollY, novo = document.createElement("div"); // área nova: não sobram eventos da tela anterior
    conteudo.replaceChildren(novo);
    pag.montar(novo);
    setTimeout(() => tabelasLargas(novo), 400);
    if (manterRolagem === true) window.scrollTo(0, y);
    else window.scrollTo(0, typeof manterRolagem === "number" ? manterRolagem : 0);
  }

  // Tabela mais larga que a tela: quem usa teclado precisa conseguir rolar.
  function tabelasLargas(raiz) {
    raiz.querySelectorAll(".tabela-scroll").forEach((t) => { if (t.scrollWidth > t.clientWidth + 1) { t.tabIndex = 0; t.setAttribute("role", "region"); t.setAttribute("aria-label", "Tabela larga: role para o lado"); } });
  }

  function mudou() {
    const i = indice(), voltou = i >= 0 && i < indiceAnterior;
    rolagens[chaveAnterior] = ultimaRolagem;
    const alvo = voltou ? rolagens[location.hash] || 0 : 0;
    indiceAnterior = i; chaveAnterior = location.hash;
    const calmo = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (document.startViewTransition && !calmo && document.visibilityState === "visible" && window.innerWidth <= 860) document.startViewTransition(() => desenhar(alvo));
    else desenhar(alvo);
  }
  let ultimaRolagem = 0;
  window.addEventListener("scroll", () => { if (location.hash === chaveAnterior) ultimaRolagem = window.scrollY; }, { passive: true });
  if ("scrollRestoration" in history) history.scrollRestoration = "manual";
  // Tocar na área em que você já está volta ao começo dela.
  const reTocar = (e) => { const a = e.target.closest("a[href]"); if (a && a.getAttribute("href") === (location.hash || "#inicio")) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); } };
  barra.addEventListener("click", reTocar); areas.addEventListener("click", reTocar);

  /* ---------- folha de baixo: explicações rápidas ---------- */
  let focoAntes = null;
  function abrirFolha(html, rotulo = "Detalhes") {
    folha.innerHTML = `<div class="alca"></div>${html}`;
    folha.setAttribute("aria-label", rotulo);
    window.UI.calar();
    if (!folha.classList.contains("on")) focoAntes = document.activeElement;
    folha.classList.add("on"); folha.scrollTop = 0;
    $("scrim").classList.add("on"); $("scrim").onclick = fecharFolha;
    document.body.classList.add("com-janela");
    window.UI.vigiar(fecharFolha);
    folha.focus({ preventScroll: true });
    return folha;
  }
  function fecharFolha() {
    if (!folha.classList.contains("on")) return;
    folha.classList.remove("on");
    window.UI.soltar();
    if (!$("modal").classList.contains("on")) { $("scrim").classList.remove("on"); document.body.classList.remove("com-janela"); }
    if (focoAntes && focoAntes.isConnected) focoAntes.focus({ preventScroll: true });
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fecharFolha(); });
  folha.addEventListener("click", (e) => { if (e.target.closest("a[href], [data-fechar-folha]")) fecharFolha(); });
  // Arrastar a folha para baixo fecha.
  let y0 = null;
  folha.addEventListener("touchstart", (e) => { y0 = folha.scrollTop <= 0 ? e.touches[0].clientY : null; }, { passive: true });
  folha.addEventListener("touchmove", (e) => { if (y0 !== null && e.touches[0].clientY - y0 > 70) { y0 = null; fecharFolha(); } }, { passive: true });
  // "?" ao lado de uma palavra difícil: abre a explicação sem sair da tela.
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-termo]");
    if (!b || !window.Glossario) return;
    e.preventDefault(); e.stopPropagation();
    const t = window.Glossario.porId(b.dataset.termo);
    if (t && $("modal").classList.contains("on")) window.UI.aviso(`${t.nome}: ${t.oque}`, null, 9000);
    else if (t) abrirFolha(`<h3>${esc(t.nome)}</h3><p>${esc(t.oque)}</p>${t.pratica ? `<p><b>Na prática:</b> ${esc(t.pratica)}</p>` : ""}<div class="botoes pad-t"><button type="button" class="btn primario" data-fechar-folha>Entendi</button><a class="btn leve" href="#glossario">Ver todas as palavras</a></div>`, t.nome);
  }, true);

  /* ---------- tema claro ou escuro: o botão alterna e guarda; sem escolha, segue o aparelho ---------- */
  const raizHtml = document.documentElement, midiaEscura = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
  const COR = { claro: "#F3F5F8", escuro: "#0A1628" };
  function aplicarTema(t) {
    raizHtml.setAttribute("data-tema", t);
    document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", COR[t] || COR.claro));
    document.dispatchEvent(new CustomEvent("tema", { detail: t }));
  }
  // "claro", "escuro" ou "aparelho"
  function trocarTema(t) {
    try { if (t === "aparelho") localStorage.removeItem("mc-tema"); else localStorage.setItem("mc-tema", t); } catch (e) { /* sem armazenamento */ }
    aplicarTema(t === "aparelho" ? (midiaEscura && midiaEscura.matches ? "escuro" : "claro") : t);
  }
  $("btnTema").addEventListener("click", () => trocarTema(raizHtml.getAttribute("data-tema") === "escuro" ? "claro" : "escuro"));
  if (midiaEscura && midiaEscura.addEventListener) midiaEscura.addEventListener("change", (e) => {
    let escolhido = null;
    try { escolhido = localStorage.getItem("mc-tema"); } catch (er) { /* sem armazenamento */ }
    if (!escolhido) aplicarTema(e.matches ? "escuro" : "claro");
  });
  aplicarTema(raizHtml.getAttribute("data-tema") === "escuro" ? "escuro" : "claro");

  /* ---------- cards recolhíveis: a escolha fica guardada por página e título ---------- */
  const CHAVE_REC = "mc-recolhidos";
  let recolhidos = {};
  try { recolhidos = JSON.parse(localStorage.getItem(CHAVE_REC)) || {}; } catch (e) { recolhidos = {}; }
  const idCard = (c) => "#" + rota().pg + "|" + ((c.querySelector(":scope > header h2") || {}).textContent || "").trim();
  function aplicar(c) {
    const v = recolhidos[idCard(c)];
    const f = !c.classList.contains("fixo") && (v === undefined ? c.hasAttribute("data-fechado") : !!v);
    c.classList.toggle("fechado", f);
    const b = c.querySelector(":scope > header > .recolher");
    if (b) b.setAttribute("aria-expanded", String(!f));
  }
  conteudo.addEventListener("click", (e) => {
    const h = e.target.closest(".card > header");
    if (!h || h.parentElement.classList.contains("fixo") || (e.target.closest("a, input, select, textarea, label, button") && !e.target.closest(".recolher"))) return;
    const c = h.parentElement, k = idCard(c);
    recolhidos[k] = c.classList.contains("fechado") ? 0 : 1;
    try { localStorage.setItem(CHAVE_REC, JSON.stringify(recolhidos)); } catch (er) { /* sem armazenamento */ }
    aplicar(c);
  });
  // As telas redesenham partes sozinhas: reaplica o estado aos cards novos.
  new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => {
    if (n.nodeType !== 1) return;
    if (n.matches(".card")) aplicar(n);
    n.querySelectorAll(".card").forEach(aplicar);
  }))).observe(conteudo, { childList: true, subtree: true });

  // Taxas novas do Banco Central: redesenha a tela (se a pessoa não estiver digitando).
  document.addEventListener("indicadores", () => window.App.atualizarSeLivre());

  $("pular").addEventListener("click", (e) => { e.preventDefault(); $("principal").focus(); });
  $("btnBusca").addEventListener("click", () => window.Busca && window.Busca.abrir());
  window.addEventListener("hashchange", mudou);
  definirModo(modo, false);
  desenhar();
})();
