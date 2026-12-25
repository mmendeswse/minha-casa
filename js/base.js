/* base.js — armazenamento local, formatação e peças de tela. */
(function () {
  "use strict";
  const CHAVE = "minha-casa-v1"; // nome da gaveta no navegador (não muda com a versão dos dados)
  const D = window.Dados, M = window.Migracao;

  const padrao = () => ({
    versao: M.VERSAO,
    meta: {},
    perfil: { renda: "", liquida: "", despesas: "", idade: "", dinheiro: "", fgts: "", guarda: "", cotista: false, norte: false, salario: "", aluguel: "", primeiro: true },
    sim: { tipo: "apto", situacao: "novo", preco: "", entrada: "", fgts: "", subsidio: "", taxa: "", prazo: "", seguro: "", extra: "", sistema: "SAC" },
    imoveis: [],
    construtoras: [],
    checks: {},
    pesquisa: {},
    docs: {},
    contrato: {},
    negociacoes: {},
    vistoria: {},
    contratoDoc: {},
    mcmv: {},
    calc: {},
    regras: {},
    mapa: {},
    reforma: {},
    plano: { compra: "", caminho: "planta", preco: "", reserva: "", rend: "", mudanca: "", aportes: [], passos: {}, pesos: {} },
    agenda: [],
    simulacoes: [],
    planta: {}
  });
  const LISTAS = ["imoveis", "construtoras", "agenda", "simulacoes"]; // listas de registros com id

  const objeto = (v) => v && typeof v === "object" && !Array.isArray(v);

  // Aceita só o formato esperado (também vale para backup importado).
  function normalizar(bruto) {
    const base = padrao();
    if (!objeto(bruto)) return base;
    for (const k of Object.keys(base)) {
      if (k === "versao") continue;
      if (LISTAS.includes(k)) {
        if (Array.isArray(bruto[k])) base[k] = bruto[k].filter(objeto)
          .map((i) => ({ ...i, id: /^[\w-]{1,40}$/.test(i.id) ? i.id : novoId() }));
      } else if (objeto(bruto[k])) base[k] = { ...base[k], ...bruto[k] };
    }
    return base;
  }

  function novoId() { return "i" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  // Carrega e, se os dados forem de versão antiga, guarda uma cópia intacta antes de migrar.
  let estado, migrou = false;
  try {
    const texto = localStorage.getItem(CHAVE), bruto = JSON.parse(texto);
    const m = M.migrar(bruto);
    if (m.passos > 0 && bruto) {
      try { localStorage.setItem(`${CHAVE}-antes-da-v${m.para}`, texto); } catch (e) { /* sem espaço: a migração só acrescenta campos */ }
      migrou = true;
    }
    estado = normalizar(m.estado);
  } catch (e) { estado = padrao(); }

  let avisouFalha = false;
  function salvar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); }
    catch (e) { if (!avisouFalha) { avisouFalha = true; aviso("Este navegador não está guardando os dados. Faça um backup em Ajustes."); } }
    // Avisa quem acompanha as mudanças (a sincronização entre aparelhos).
    try { document.dispatchEvent(new Event("dados-salvos")); } catch (e) { /* fora do navegador */ }
  }

  if (migrou) setTimeout(salvar, 0);

  const Loja = {
    get e() { return estado; },
    salvar,
    novoId,
    // Lança erro se o arquivo for de uma versão mais nova do app.
    substituir(bruto) { estado = normalizar(M.migrar(bruto).estado); salvar(); },
    marcarBackup(tipo) { estado.meta.ultimoBackup = { em: new Date().toISOString(), tipo }; salvar(); },
    limpar() { estado = padrao(); try { localStorage.removeItem(CHAVE); } catch (e) { /* sem armazenamento */ } },
    exportar() { return JSON.stringify(estado, null, 2); }
  };

  // Regras em vigor: padrão + o que o usuário ajustou.
  function regras() {
    const r = { ...D.REGRAS };
    const u = estado.regras;
    const pct = (k, nome) => { const v = num(u[k]); if (u[k] !== undefined && u[k] !== "" && v >= 0) r[nome] = v / 100; };
    pct("itbiPct", "itbiPct"); pct("incc", "incc"); pct("cota", "cotaPadrao"); pct("limite", "limiteRenda"); pct("tr", "trAnual"); pct("sbpe", "taxaForaDoPrograma");
    if (num(u.itbiIsencao) > 0) r.itbiIsencao = num(u.itbiIsencao);
    r.cotaPadrao = Math.min(r.cotaPadrao, 1);
    r.faixas = D.REGRAS.faixas.map((f) => (num(u["teto" + f.id]) > 0 ? { ...f, teto: num(u["teto" + f.id]) } : f));
    return r;
  }

  // Encargos usados em todas as contas: TR e seguros MIP/DFI estimados pela idade.
  // Se o usuário informou "seguros e taxas/mês" no simulador, esse valor substitui MIP e DFI.
  function encargos(idade) {
    const r = regras(), manual = num(estado.sim.seguro);
    const mipTab = D.SEGUROS.mip, l = mipTab.find((t) => num(idade || 30) <= t[0]) || mipTab[mipTab.length - 1];
    return manual > 0
      ? { tr: r.trAnual, mip: 0, dfi: 0, taxaAdm: manual, manual: true }
      : { tr: r.trAnual, mip: l[1] / 100, dfi: D.SEGUROS.dfi / 100, taxaAdm: D.SEGUROS.taxaAdm, manual: false };
  }

  /* ---------- números ---------- */
  // Lê "1.234,56", "1234.56", "R$ 350.000" ou número.
  function num(v) {
    if (typeof v === "number") return Number.isFinite(v) ? v : 0;
    let s = String(v ?? "").replace(/[^\d,.-]/g, "");
    if (!s) return 0;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const x = parseFloat(s);
    return Number.isFinite(x) ? x : 0;
  }
  const fmtBRL = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
  const fmtInt = fmtBRL; // todos os valores em reais com centavos
  const brl = (v) => fmtBRL.format(Number.isFinite(v) ? v : 0);
  const brl0 = (v) => fmtInt.format(Number.isFinite(v) ? v : 0);
  const pct = (v, casas = 1) => (Number.isFinite(v) ? (v * 100).toLocaleString("pt-BR", { maximumFractionDigits: casas }) : "0") + "%";
  const prazoTxt = (m) => {
    if (!Number.isFinite(m)) return "—";
    const a = Math.floor(m / 12), r = m % 12;
    return [a ? a + (a > 1 ? " anos" : " ano") : "", r ? r + (r > 1 ? " meses" : " mês") : ""].filter(Boolean).join(" e ") || "0 mês";
  };

  /* ---------- HTML ---------- */
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  // Rótulo com um "?" quando há explicação do termo no glossário (js/glossario.js).
  function comAjuda(texto, esconder = false) {
    const t = window.Glossario && !esconder ? window.Glossario.achar(texto) : null;
    return esc(texto) + (t ? `<button type="button" class="ajuda-termo" data-termo="${t.id}" aria-label="O que é ${esc(t.nome)}?" title="O que é ${esc(t.nome)}?">?</button>` : "");
  }
  // Campo de texto. Rótulo com "(R$)" (ou moeda: true) vira campo de moeda: R$ à esquerda e pontos de milhar ao digitar.
  function campo({ id, rotulo, valor, ajuda, dica, modo = "decimal", tipo = "text", moeda }) {
    const ehMoeda = moeda !== undefined ? moeda : /\(R\$[^)]*\)/.test(rotulo || "");
    const v = ehMoeda ? window.Calc.moedaExibir(valor, num) : valor;
    const input = `<input id="${id}" data-k="${id}" type="${tipo}" inputmode="${modo}" autocomplete="off" value="${esc(v)}" placeholder="${esc(dica || (ehMoeda ? "0,00" : ""))}"${ehMoeda ? ' class="moeda"' : ""}>`;
    return `<div class="campo"><label for="${id}">${comAjuda(rotulo)}</label>
      ${ehMoeda ? `<div class="moeda-caixa"><span aria-hidden="true">R$</span>${input}</div>` : input}
      ${ajuda ? `<div class="ajuda">${esc(ajuda)}</div>` : ""}</div>`;
  }

  // Máscara de moeda: roda antes dos outros ouvintes (fase de captura), então o valor salvo já sai formatado.
  document.addEventListener("input", (e) => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("moeda")) return;
    const antes = el.value, pos = el.selectionStart ?? antes.length;
    const sig = antes.slice(0, pos).replace(/[^\d,]/g, "").length; // dígitos e vírgula antes do cursor
    const novo = window.Calc.moedaDigitando(antes);
    if (novo === antes) return;
    el.value = novo;
    let k = 0, p = 0;
    while (p < novo.length && k < sig) { if (/[\d,]/.test(novo[p])) k++; p++; }
    try { el.setSelectionRange(p, p); } catch (er) { /* campo sem seleção */ }
  }, true);
  // Ao entrar no campo, tira o ",00" para continuar digitando; ao sair, completa os centavos.
  document.addEventListener("focus", (e) => {
    const el = e.target;
    if (el.classList && el.classList.contains("moeda") && /,00$/.test(el.value)) el.value = el.value.slice(0, -3);
  }, true);
  document.addEventListener("blur", (e) => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("moeda") || !el.value.trim()) return;
    const v = window.Calc.moedaExibir(el.value, num);
    if (v !== el.value) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }
  }, true);
  // Colar "R$ 280.000,00", "280000.50" ou "280 mil reais": converte para o formato brasileiro.
  document.addEventListener("paste", (e) => {
    const el = e.target;
    if (!el.classList || !el.classList.contains("moeda")) return;
    const t = (e.clipboardData || window.clipboardData).getData("text");
    e.preventDefault();
    el.value = window.Calc.moedaExibir(t, num);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, true);
  function selecao({ id, rotulo, valor, opcoes }) {
    return `<div class="campo"><label for="${id}">${esc(rotulo)}</label><select id="${id}" data-k="${id}">
      ${opcoes.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(valor) ? " selected" : ""}>${esc(t)}</option>`).join("")}</select></div>`;
  }
  function marca({ id, rotulo, valor }) {
    return `<label class="chk-linha"><input type="checkbox" data-k="${id}"${valor ? " checked" : ""}> <span>${esc(rotulo)}</span></label>`;
  }
  // Liga os campos de um formulário a um objeto do estado.
  function ligar(raiz, alvo, depois) {
    raiz.querySelectorAll("[data-k]").forEach((el) => {
      const ev = el.tagName === "SELECT" || el.type === "checkbox" ? "change" : "input";
      el.addEventListener(ev, () => {
        alvo[el.dataset.k] = el.type === "checkbox" ? el.checked : el.value;
        salvar();
        if (depois) depois(el.dataset.k);
      });
    });
  }

  // Cards de consulta (regras, fontes, obrigações) começam recolhidos para a tela ficar leve.
  const RECOLHIDOS = new Set(["💼 FGTS na casa própria", "📌 Regras que você precisa saber", "🏙️ Unidades HIS e HMP (cidade de São Paulo)",
    "📚 Todas as fontes", "📜 Obrigações do corretor", "🏗️ Obrigações da construtora", "📅 Ano a ano"]);
  // fechado: true → o card começa recolhido (o usuário pode abrir; a escolha fica guardada).
  // Cards de detalhe que o modo simples esconde (continuam no modo completo).
  const SO_COMPLETO = new Set(["📉 Saldo devedor", "📅 Ano a ano", "🧮 Faça as contas como o banco", "💼 FGTS na casa própria", "📌 Regras que você precisa saber",
    "🏙️ Unidades HIS e HMP (cidade de São Paulo)", "📚 Todas as fontes", "🏗️ Obrigações da construtora", "📜 Histórico de todos os imóveis", "📜 Histórico deste imóvel"]);
  // completo: true → o card só aparece no modo completo.
  function card(titulo, corpo, { sub = "", acoes = "", pad = true, classe = "", fechado = RECOLHIDOS.has(titulo), completo = SO_COMPLETO.has(titulo) } = {}) {
    return `<section class="card ${classe}${completo ? " so-completo" : ""}"${fechado ? " data-fechado" : ""}><header><div class="card-tit"><h2>${titulo}</h2>${sub ? `<div class="sub">${sub}</div>` : ""}</div>
      ${acoes ? `<div class="acoes">${acoes}</div>` : ""}<button type="button" class="recolher" aria-expanded="true" aria-label="Recolher ou abrir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></header><div class="body${pad ? " pad" : ""}">${corpo}</div></section>`;
  }
  // Indicador: rótulo, valor, legenda e, se houver fração, uma barra fina de progresso.
  function kpi({ rotulo, valor, sub = "", fracao = null, cor = "var(--cy)" }) {
    const f = fracao === null ? null : Math.max(0, Math.min(1, fracao || 0));
    const barra = f === null ? "" : `<div class="kpi-barra" aria-hidden="true"><i style="width:${(f * 100).toFixed(1)}%;background:${cor}"></i></div>`;
    return `<div class="kpi"><div class="kpi-rotulo">${esc(String(rotulo).replace(/^[^\p{L}\p{N}]+/u, ""))}</div><div class="kpi-valor">${esc(valor)}</div>${sub ? `<div class="kpi-sub">${esc(sub)}</div>` : ""}${barra}</div>`;
  }
  const alerta = (tipo, titulo, texto) => `<div class="alerta-card ${tipo}"><div class="ic">${{ perigo: "🚨", aviso: "⚠️", sucesso: "✅", info: "💡" }[tipo]}</div><div><b>${esc(titulo)}</b><p>${esc(texto)}</p></div></div>`;
  const alertas = (lista) => (lista.length ? `<div class="alertas-lista">${lista.map((a) => alerta(...a)).join("")}</div>` : "");
  const kv = (linhas) => linhas.map(([a, b, c]) => `<div class="kv"><span>${comAjuda(a)}</span><b class="${c || ""}">${esc(b)}</b></div>`).join("");
  // compacta: tabela curta (poucas colunas) que continua tabela no celular, sem virar cartões.
  function tabela(cabecalho, linhas, { compacta = false } = {}) {
    return `<div class="tabela-scroll"><table class="t${compacta ? " compacta" : ""}"><thead><tr>${cabecalho.map((h) => `<th scope="col">${esc(h) || '<span class="so-leitor">Item</span>'}</th>`).join("")}</tr></thead><tbody>
      ${linhas.map((l) => `<tr>${l.map((c, i) => `<td data-th="${esc(cabecalho[i])}">${i ? esc(c) : comAjuda(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
  }
  const fontes = (...chaves) => `<p class="fontes">Fontes: ${chaves.map((k) => `<a href="${D.F[k][1]}" target="_blank" rel="noopener noreferrer">${esc(D.F[k][0])}</a>`).join("; ")}</p>`;

  /* ---------- janela e avisos ---------- */
  let focoAnterior = null, vigia = null;
  // No Android, o botão voltar fecha a janela aberta (CloseWatcher) em vez de sair da tela.
  function vigiar(fn) {
    soltar();
    if (!("CloseWatcher" in window)) return;
    try { vigia = new window.CloseWatcher(); vigia.onclose = () => { vigia = null; fn(); }; } catch (e) { vigia = null; }
  }
  function soltar() { if (vigia) { const v = vigia; vigia = null; v.onclose = null; v.destroy(); } }
  function modal(titulo, corpo, { ok = "Salvar", aoSalvar, perigo = false, soFechar = false } = {}) {
    const m = document.getElementById("modal"), s = document.getElementById("scrim");
    focoAnterior = document.activeElement; calar();
    m.innerHTML = `<h3 id="modalTitulo">${esc(titulo)}</h3><div>${corpo}</div><div class="modal-acoes">
      <button type="button" class="btn" data-fechar${soFechar ? " hidden" : ""}>Cancelar</button>
      <button type="button" class="btn ${perigo ? "perigo" : "primario"} salvar" data-ok>${esc(ok)}</button></div>`;
    m.className = "modal on"; s.classList.add("on"); m.scrollTop = 0;
    document.body.classList.add("com-janela");
    vigiar(fechar);
    m.querySelector("[data-fechar]").onclick = fechar;
    s.onclick = fechar;
    m.querySelector("[data-ok]").onclick = () => { if (!aoSalvar || aoSalvar(m) !== false) fechar(); };
    // No celular, abrir a janela não deve abrir o teclado sozinho.
    const toque = window.matchMedia && window.matchMedia("(hover: none)").matches;
    const primeiro = m.querySelector(toque ? "[data-ok]" : "input,select,textarea,[data-fechar]:not([hidden]),[data-ok]");
    if (primeiro) primeiro.focus({ preventScroll: true });
    return m;
  }
  function fechar() {
    const m = document.getElementById("modal"), aberta = m.classList.contains("on");
    m.classList.remove("on");
    document.getElementById("scrim").classList.remove("on");
    document.body.classList.remove("com-janela");
    if (aberta) soltar();
    if (focoAnterior && focoAnterior.isConnected) focoAnterior.focus();
    if (aberta) document.dispatchEvent(new Event("modal-fechado"));
  }
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") fechar(); });

  let relogio;
  // acao: [rótulo, função] mostra um botão no aviso (desfazer, atualizar...).
  function aviso(texto, acao, tempo) {
    const t = document.getElementById("toast");
    t.textContent = texto;
    if (acao) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = acao[0];
      b.onclick = () => { t.classList.remove("on"); acao[1](); };
      t.appendChild(b);
    }
    t.classList.toggle("com-acao", !!acao);
    t.classList.add("on");
    clearTimeout(relogio); relogio = setTimeout(() => t.classList.remove("on"), tempo || (acao ? 8000 : 3200));
  }
  // Uma janela que abre cobre o aviso anterior.
  const calar = () => document.getElementById("toast").classList.remove("on");
  // Toque curto ao concluir algo (celulares que vibram).
  const vibrar = (ms = 12) => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* sem vibração */ } };
  function copiar(texto) {
    const falhou = () => modal("Copie o texto", `<div class="campo"><textarea rows="10" readonly>${esc(texto)}</textarea></div>`, { ok: "Pronto" });
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(texto).then(() => aviso("Texto copiado"), falhou);
    else falhou();
  }

  // Valores grandes sem centavos, para textos e gráficos: "R$ 290.000" e "R$ 290 mil".
  const inteiro = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
  const reais = (v) => inteiro.format(Number.isFinite(v) ? Math.round(v) : 0).replace("-R$", "−R$");
  const curto = (v) => { const a = Math.abs(v), s = v < 0 ? "−" : ""; return a >= 1e6 ? `${s}R$ ${(a / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 2 })} mi` : a >= 10000 ? `${s}R$ ${Math.round(a / 1000)} mil` : a >= 1000 ? `${s}R$ ${(a / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} mil` : reais(v); };
  const qtd = (n, um, varios) => `${typeof n === "number" ? n.toLocaleString("pt-BR") : n} ${n === 1 ? um : varios}`; // "1 anexo", "1.202 compras"
  const hojeISO = () => new Date().toLocaleDateString("sv");
  const dataBR = (iso, op) => { const d = new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso); return isNaN(d) ? "" : d.toLocaleDateString("pt-BR", op || { day: "2-digit", month: "short", year: "numeric" }).replace(/\./g, ""); };
  const diasAte = (iso) => Math.round((new Date(iso + "T12:00:00") - new Date(hojeISO() + "T12:00:00")) / 864e5);

  window.Loja = Loja;
  window.UI = { regras, encargos, num, brl, brl0, reais, curto, qtd, pct, prazoTxt, esc, comAjuda, campo, selecao, marca, ligar, card, kpi, alerta, alertas, kv, tabela, fontes, modal, fechar, vigiar, soltar, aviso, calar, vibrar, copiar, hojeISO, dataBR, diasAte };
  window.Paginas = {};
})();
