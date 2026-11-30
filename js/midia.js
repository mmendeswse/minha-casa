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

  async function adicionar(imovel, arquivo) {
    const video = arquivo.type.startsWith("video/");
    if (!video && !arquivo.type.startsWith("image/")) throw new Error("Envie apenas fotos ou vídeos");
    if (video && arquivo.size > LIMITE_VIDEO) throw new Error("Vídeo acima de 300 MB: grave mais curto ou use um link");
    const blob = video ? arquivo : await comprimir(arquivo);
    const item = { id: "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), imovel, tipo: video ? "video" : "foto", nome: arquivo.name || "", data: new Date().toISOString(), blob };
    await tx("readwrite", (s) => s.put(item));
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
    return item;
  }
  const listar = (imovel) => tx("readonly", (s) => s.index("imovel").getAll(imovel)).then((l) => (l || []).sort((a, b) => a.data.localeCompare(b.data))).catch(() => []);
  const apagar = (id) => tx("readwrite", (s) => s.delete(id));
  const apagarDoImovel = (imovel) => listar(imovel).then((l) => Promise.all(l.map((m) => apagar(m.id))));
  const apagarTudo = () => tx("readwrite", (s) => s.clear()).catch(() => {});

  window.Midia = { adicionar, listar, apagar, apagarDoImovel, apagarTudo };
})();
