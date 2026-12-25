/* pwa.js — o que faz o site virar app: instalar, atualizar, receber o "Compartilhar" de outros apps e lembrar dos prazos.
   Os lembretes ficam no aparelho: não há servidor nem cadastro. */
(function () {
  "use strict";
  const { esc, aviso, card } = window.UI;
  const VERSAO_APP = "25"; // a mesma do CACHE no sw.js
  const ua = navigator.userAgent, ios = /iPad|iPhone|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const instalado = () => (window.matchMedia && (window.matchMedia("(display-mode: standalone)").matches || window.matchMedia("(display-mode: minimal-ui)").matches)) || navigator.standalone === true;
  let pedido = null, registro = null;

  /* ---------- gaveta compartilhada com o service worker ---------- */
  let dbP = null;
  const abrirDB = () => dbP || (dbP = new Promise((ok, erro) => {
    const r = indexedDB.open("minha-casa-app", 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains("kv")) r.result.createObjectStore("kv"); };
    r.onsuccess = () => ok(r.result); r.onerror = () => { dbP = null; erro(r.error); };
  }));
  const gravar = (k, v) => abrirDB().then((db) => new Promise((ok, erro) => { const t = db.transaction("kv", "readwrite"); if (v === undefined) t.objectStore("kv").delete(k); else t.objectStore("kv").put(v, k); t.oncomplete = ok; t.onerror = () => erro(t.error); }));
  const ler = (k) => abrirDB().then((db) => new Promise((ok, erro) => { const r = db.transaction("kv").objectStore("kv").get(k); r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); }));

  // O que chegou pelo "Compartilhar" (vale por 1 hora).
  const recebido = () => ler("recebido").then((x) => (x && Date.now() - x.em < 36e5 ? x : null)).catch(() => null);
  const limparRecebido = () => gravar("recebido", undefined).catch(() => {});

  /* ---------- instalar ---------- */
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); pedido = e; document.dispatchEvent(new Event("pode-instalar")); });
  window.addEventListener("appinstalled", () => { pedido = null; aviso("Minha Casa instalado. Procure o ícone na tela inicial.", null, 6000); document.dispatchEvent(new Event("pode-instalar")); });
  const passosInstalar = () => (ios ? [["Abra no Safari", "O Chrome do iPhone também serve."], ["Toque em Compartilhar", "O quadrado com a seta para cima."], ["Escolha Adicionar à Tela de Início", "E confirme em Adicionar."]]
    : /Android/.test(ua) ? [["Abra o menu do Chrome", "Os três pontos no canto de cima."], ["Toque em Instalar app", "Em alguns aparelhos aparece Adicionar à tela inicial."], ["Confirme em Instalar", "O ícone vai para a tela inicial."]]
      : [["Procure o ícone de instalar", "No Chrome e no Edge, fica no fim da barra de endereço."], ["Clique em Instalar", "O app abre numa janela só dele."]]);
  function instalar() {
    if (pedido) { const p = pedido; p.prompt(); p.userChoice.then((r) => { if (r.outcome === "accepted") pedido = null; }).catch(() => {}); return; }
    window.App.abrirFolha(`<h3>Instalar o Minha Casa</h3><ol class="passos">${passosInstalar().map(([t, d]) => `<li><b>${t}</b><span>${d}</span></li>`).join("")}</ol><div class="botoes pad-t"><button type="button" class="btn primario" data-fechar-folha>Entendi</button></div>`, "Instalar");
  }
  // Convite no Início: aparece até instalar ou dispensar.
  function convite(el) {
    if (!el) return;
    let fora = false; try { fora = +localStorage.getItem("mc-instalar-depois") > Date.now(); } catch (e) { /* sem armazenamento */ }
    const pode = pedido || ios || /Android/.test(ua);
    if (instalado() || fora || !pode) { el.innerHTML = ""; return; }
    el.innerHTML = `<div class="agora" style="margin-top:14px"><svg class="bv-ic" style="width:40px;height:40px" viewBox="0 0 512 512" aria-hidden="true"><rect x="8" y="8" width="496" height="496" rx="120" fill="#FBFCFE" stroke="#1D4B8F" stroke-width="16"/><path d="M112 256 256 132l144 124M150 236v140a24 24 0 0 0 24 24h164a24 24 0 0 0 24-24V236" fill="none" stroke="#1D4B8F" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><rect x="208" y="262" width="96" height="96" rx="14" fill="#F5B83D"/></svg>
      <div><b style="font-size:17px">Instale na tela inicial</b><p>Abre em tela cheia, funciona sem internet e recebe anúncios pelo Compartilhar.</p></div><div class="botoes"><button type="button" class="btn primario pequeno" id="pwaSim" style="margin:0">Instalar</button><button type="button" class="btn pequeno leve" id="pwaNao" style="margin:0">Depois</button></div></div>`;
    el.querySelector("#pwaSim").onclick = instalar;
    el.querySelector("#pwaNao").onclick = () => { try { localStorage.setItem("mc-instalar-depois", String(Date.now() + 21 * 864e5)); } catch (e) { /* sem armazenamento */ } el.innerHTML = ""; };
  }
  document.addEventListener("pode-instalar", () => { const el = document.getElementById("instalar"); if (el) convite(el); });

  /* ---------- lembretes ---------- */
  const avisos = { quer: () => { try { return localStorage.getItem("mc-avisos") === "1"; } catch (e) { return false; } }, pode: () => "Notification" in window && Notification.permission === "granted" && !!registro };
  // Deixa os próximos prazos onde o service worker consegue ler com o app fechado.
  function guardarLembretes() {
    if (!window.Agenda) return Promise.resolve();
    const l = window.Agenda.itens().filter((a) => !a.feito && window.UI.diasAte(a.data) <= 60 && window.UI.diasAte(a.data) >= -3).slice(0, 60).map((a) => ({ id: a.id, data: a.data, hora: a.hora || "", titulo: a.titulo, det: a.det || "", pg: a.pg || "agenda" }));
    const n = window.Agenda.pendentes().length;
    try { if (navigator.setAppBadge) { if (n && instalado()) navigator.setAppBadge(n); else navigator.clearAppBadge(); } } catch (e) { /* sem contador no ícone */ }
    return gravar("lembretes", { quer: avisos.quer(), itens: l }).catch(() => {});
  }
  async function ligarAvisos() {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) throw new Error(ios && !instalado() ? "No iPhone, instale o app primeiro: os avisos só funcionam pelo ícone." : "Este navegador não mostra avisos.");
    const p = await Notification.requestPermission();
    if (p !== "granted") throw new Error("Os avisos estão bloqueados. Libere nas configurações do navegador para este site.");
    try { localStorage.setItem("mc-avisos", "1"); } catch (e) { /* sem armazenamento */ }
    await guardarLembretes();
    const r = await navigator.serviceWorker.ready; let fundo = false;
    try { const s = await navigator.permissions.query({ name: "periodic-background-sync" }); if (s.state === "granted" && r.periodicSync) { await r.periodicSync.register("lembretes", { minInterval: 12 * 36e5 }); fundo = true; } } catch (e) { /* sem tarefa em segundo plano */ }
    r.active && r.active.postMessage({ tipo: "lembrar" });
    return fundo;
  }
  async function desligarAvisos() {
    try { localStorage.setItem("mc-avisos", "0"); } catch (e) { /* sem armazenamento */ }
    await guardarLembretes();
    try { const r = await navigator.serviceWorker.ready; if (r.periodicSync) await r.periodicSync.unregister("lembretes"); } catch (e) { /* nada registrado */ }
  }
  let espera = null;
  document.addEventListener("dados-salvos", () => { clearTimeout(espera); espera = setTimeout(guardarLembretes, 1500); });

  /* ---------- service worker e versão nova ---------- */
  let pediuTroca = false;
  function oferecer(w) { setTimeout(() => { if (w.state === "installed") aviso("Há uma versão nova do app", ["Atualizar", () => { pediuTroca = true; w.postMessage({ tipo: "ativar" }); }], 60000); }, 800); }
  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.addEventListener("controllerchange", () => { if (pediuTroca) { pediuTroca = false; location.reload(); } });
    navigator.serviceWorker.register("sw.js").then((r) => {
      registro = r;
      // sem controlador, é a primeira instalação: não há versão velha para trocar
      const ver = (w) => { if (w && navigator.serviceWorker.controller) { if (w.state === "installed") oferecer(w); else w.addEventListener("statechange", () => { if (w.state === "installed") oferecer(w); }); } };
      ver(r.waiting || r.installing); r.addEventListener("updatefound", () => ver(r.installing));
      document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") r.update().catch(() => {}); });
      guardarLembretes().then(() => { if (avisos.quer() && avisos.pode() && r.active) r.active.postMessage({ tipo: "lembrar" }); });
    }).catch(() => { /* sem modo offline */ });
  }
  // Pede ao navegador para não apagar os dados quando faltar espaço.
  if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then((ja) => { if (!ja && (instalado() || Loja.e.imoveis.length)) navigator.storage.persist().catch(() => {}); }).catch(() => {});

  // Cartão dos Ajustes.
  function cartao() {
    return card("📲 App e avisos", `<ul class="kv-lista" style="margin-top:0"><li><span>Instalado neste aparelho</span><b>${instalado() ? "Sim" : "Ainda não"}</b></li><li><span>Avisos de prazos</span><b>${avisos.quer() && "Notification" in window && Notification.permission === "granted" ? "Ligados" : "Desligados"}</b></li><li><span>Versão do app</span><b>${VERSAO_APP}</b></li></ul>
      <div class="botoes pad-t">${instalado() ? "" : '<button type="button" class="btn primario" data-pwa="instalar">Instalar o app</button>'}<button type="button" class="btn" data-pwa="avisos">${avisos.quer() ? "Desligar avisos" : "Ligar avisos"}</button><button type="button" class="btn leve" data-pwa="atualizar">Procurar versão nova</button></div>
      <p class="nota">Os avisos saem do próprio aparelho, sem servidor. No Android, o app instalado confere os prazos uma ou duas vezes por dia; no iPhone e no computador, só quando você abre. Para não perder uma data, mande também para o Google Agenda.</p>`, { classe: "fixo" });
  }
  function ligarCartao(raiz, depois) {
    raiz.querySelectorAll("[data-pwa]").forEach((b) => (b.onclick = async () => {
      if (b.dataset.pwa === "instalar") instalar();
      if (b.dataset.pwa === "avisos") {
        try { if (avisos.quer()) { await desligarAvisos(); aviso("Avisos desligados"); } else { const f = await ligarAvisos(); aviso(f ? "Avisos ligados, mesmo com o app fechado" : "Avisos ligados: aparecem quando você abrir o app", null, 5000); } } catch (e) { aviso(e.message, null, 6000); }
        depois();
      }
      if (b.dataset.pwa === "atualizar") { if (!registro) { aviso("Este navegador não guarda o app"); return; } b.disabled = true; registro.update().then(() => setTimeout(() => { b.disabled = false; if (registro.waiting) oferecer(registro.waiting); else aviso(registro.installing ? "Baixando a versão nova…" : "Você já está na versão mais nova"); }, 1200), () => { b.disabled = false; aviso("Sem internet para conferir"); }); }
    }));
  }

  window.PWA = { instalado, instalar, convite, recebido, limparRecebido, gravar, ler, cartao, ligarCartao, guardarLembretes, VERSAO_APP };
})();
