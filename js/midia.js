/* midia.js — fotos e vídeos dos imóveis, guardados no próprio aparelho (IndexedDB). */
(function () {
  "use strict";
  const BANCO = "minha-casa-midia", LOJA = "midia";
  const LIMITE_VIDEO = 300 * 1024 * 1024; // 300 MB
  let conexao = null;

  function abrir() {
    if (conexao) return conexao;
    conexao = new Promise((ok, falha) => {
      if (!("indexedDB" in window)) return falha(new Error("sem IndexedDB"));
      const r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = () => {
        const s = r.result.createObjectStore(LOJA, { keyPath: "id" });
        s.createIndex("imovel", "imovel");
      };
      r.onsuccess = () => ok(r.result);
      r.onerror = () => falha(r.error);
    });
    conexao.catch(() => { conexao = null; });
    return conexao;
  }
  function tx(modo, fn) {
    return abrir().then((db) => new Promise((ok, falha) => {
      const t = db.transaction(LOJA, modo), s = t.objectStore(LOJA);
      const res = fn(s);
      t.oncomplete = () => ok(res && "result" in res ? res.result : undefined);
      t.onerror = () => falha(t.error);
      t.onabort = () => falha(t.error || new Error("cancelado"));
    }));
  }

  // Reduz a foto para no máximo 1600 px e JPEG 82%: ocupa uma fração do original.
  async function comprimir(arquivo) {
    try {
      const bmp = await createImageBitmap(arquivo);
      const esc = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
      const c = document.createElement("canvas");
      c.width = Math.round(bmp.width * esc); c.height = Math.round(bmp.height * esc);
      c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close && bmp.close();
      const blob = await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.82));
      return blob && blob.size < arquivo.size ? blob : arquivo;
    } catch (e) { return arquivo; }
  }

  const DOCS = /^(application\/pdf|text\/plain|application\/msword|application\/vnd\.openxmlformats-officedocument|application\/vnd\.oasis\.opendocument)/;
  const LIMITE_DOC = 50 * 1024 * 1024;

  // ref: onde o arquivo foi anexado ("" = galeria do imóvel, "neg:<id>", "vist:<item>", "contrato").
  async function adicionar(imovel, arquivo, ref = "") {
    const video = arquivo.type.startsWith("video/"), foto = arquivo.type.startsWith("image/");
    const doc = !video && !foto && (DOCS.test(arquivo.type) || /\.(pdf|txt|docx?|odt)$/i.test(arquivo.name || ""));
    if (!video && !foto && !doc) throw new Error("Envie fotos, vídeos, PDF ou documentos de texto");
    if (doc && arquivo.size > LIMITE_DOC) throw new Error("Documento acima de 50 MB");
    if (video && arquivo.size > LIMITE_VIDEO) throw new Error("Vídeo acima de 300 MB: grave mais curto ou use um link");
    const blob = foto ? await comprimir(arquivo) : arquivo;
    const item = { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), imovel, ref, tipo: video ? "video" : foto ? "foto" : "doc", nome: arquivo.name || "", data: new Date().toISOString(), blob };
    await tx("readwrite", (s) => s.put(item));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    document.dispatchEvent(new Event("dados-salvos"));
    return item;
  }
  // ref omitido = todos os arquivos do imóvel; ref "" = só a galeria; prefixo terminado em ":" = todos daquele tipo.
  const listar = (imovel, ref) => tx("readonly", (s) => s.index("imovel").getAll(imovel))
    .then((l) => (l || []).filter((m) => ref === undefined || (ref.endsWith(":") ? (m.ref || "").startsWith(ref) : (m.ref || "") === ref))
      .sort((a, b) => a.data.localeCompare(b.data))).catch(() => []);
  // Apagados ficam anotados (id → data) para a sincronização apagar nos outros aparelhos também.
  const CHAVE_APAGADOS = "mc-midia-apagada";
  function apagados() { try { return JSON.parse(localStorage.getItem(CHAVE_APAGADOS)) || {}; } catch (e) { return {}; } }
  function anotarApagados(lista) { try { localStorage.setItem(CHAVE_APAGADOS, JSON.stringify(lista)); } catch (e) { /* sem espaço */ } }
  const apagarSemAnotar = (id) => tx("readwrite", (s) => s.delete(id));
  const apagar = (id) => apagarSemAnotar(id).then(() => { const a = apagados(); a[id] = new Date().toISOString(); anotarApagados(a); document.dispatchEvent(new Event("dados-salvos")); });
  const apagarDoImovel = (imovel) => listar(imovel).then((l) => Promise.all(l.map((m) => apagar(m.id))));
  const apagarTudo = () => tx("readwrite", (s) => s.clear()).catch(() => {});
  const listarTodos = () => tx("readonly", (s) => s.getAll()).then((l) => l || []).catch(() => []);
  // Devolve um item exatamente como veio do backup (mesmo id, imóvel, referência e data).
  const restaurar = (item) => tx("readwrite", (s) => s.put(item));
  // Espaço usado e disponível no navegador (quando o navegador informa).
  const uso = () => (navigator.storage && navigator.storage.estimate ? navigator.storage.estimate().catch(() => null) : Promise.resolve(null));

  /* Painel de anexos reutilizável: miniaturas, envio e visualização.
     el: elemento vazio; opts: { aceitar, rotulo, aoMudar(qtd, tipos) } */
  const urls = new Set();
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  function painel(el, imovel, ref, opts = {}) {
    const aceitar = opts.aceitar || "image/*,video/*,application/pdf,.pdf,.doc,.docx,.odt,.txt";
    const desenhar = () => listar(imovel, ref).then((l) => {
      if (!el.isConnected) return;
      el.innerHTML = `<div class="anexos">${l.map((m) => {
        let u = ""; if (m.tipo !== "doc") { u = URL.createObjectURL(m.blob); urls.add(u); }
        const miolo = m.tipo === "foto" ? `<img src="${u}" alt="" loading="lazy">` : m.tipo === "video" ? `<video src="${u}" preload="metadata" muted playsinline></video><span class="play">▶️</span>` : `<span class="doc-ic">📄</span><span class="doc-nome">${esc(m.nome || "documento")}</span>`;
        return `<figure class="anexo ${m.tipo}"><button type="button" class="ver" data-ver="${m.id}" title="${esc(m.nome)}">${miolo}</button><button type="button" class="x" data-del="${m.id}" aria-label="Apagar">✕</button></figure>`;
      }).join("")}
        <label class="anexo add" title="${esc(opts.rotulo || "Anexar")}"><span>➕</span><small>${esc(opts.rotulo || "Anexar")}</small><input type="file" accept="${aceitar}" multiple hidden></label></div>`;
      el.querySelector("input").addEventListener("change", async (e) => {
        const arqs = [...e.target.files]; e.target.value = "";
        for (const a of arqs) { try { await adicionar(imovel, a, ref); } catch (err) { window.UI.aviso("⚠️ " + (err.message || "Não foi possível salvar")); } }
        await desenhar(); if (opts.aoMudar) opts.aoMudar(arqs.length);
      });
      el.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => {
        const m = l.find((x) => x.id === b.dataset.ver), u = URL.createObjectURL(m.blob); urls.add(u);
        if (m.tipo === "doc") { const a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; if (!/pdf|text/.test(m.blob.type)) a.download = m.nome || "documento"; document.body.appendChild(a); a.click(); a.remove(); return; }
        const md = window.UI.modal(m.tipo === "video" ? "🎬 Vídeo" : "📷 Foto", (m.tipo === "video" ? `<video class="midia-grande" src="${u}" controls playsinline autoplay></video>` : `<img class="midia-grande" src="${u}" alt="">`)
          + `<p class="nota">${esc(m.nome)} · ${new Date(m.data).toLocaleString("pt-BR")}</p>`, { ok: "Fechar", soFechar: true });
        md.classList.add("largo");
      }));
      el.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => window.UI.modal("Apagar anexo", "<p>Apagar este arquivo do aparelho? Não dá para desfazer.</p>", {
        ok: "Apagar", perigo: true, aoSalvar() { apagar(b.dataset.del).then(desenhar).then(() => opts.aoMudar && opts.aoMudar(-1)); }
      })));
    });
    desenhar();
  }
  // Libera memória das miniaturas ao trocar de guia.
  window.addEventListener("hashchange", () => { urls.forEach((u) => URL.revokeObjectURL(u)); urls.clear(); });

  window.Midia = { adicionar, listar, listarTodos, restaurar, uso, apagar, apagarSemAnotar, apagados, anotarApagados, apagarDoImovel, apagarTudo, painel };
})();
