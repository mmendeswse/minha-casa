/* backup.js — backup completo (dados + fotos, vídeos e documentos) num .zip e restauração em qualquer aparelho. */
(function () {
  "use strict";
  const FORMATO = "minha-casa-backup";
  const EXT = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/heic": "heic", "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm", "application/pdf": "pdf", "text/plain": "txt" };
  const limpo = (t, max = 40) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^\w.-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, max) || "sem-nome";
  const pasta = (ref) => !ref ? "fotos-e-videos" : ref === "corretor" ? "corretor" : ref === "contrato" ? "contrato" : ref === "vistoria" ? "vistoria" : ref.startsWith("neg:") ? "negociacao" : ref.startsWith("vist:") ? "vistoria-defeitos" : ref.startsWith("ref:") ? "reforma" : limpo(ref);

  const LEIA_ME = `BACKUP DO APP MINHA CASA
========================

Este arquivo guarda tudo o que estava no app:
- dados.json: perfil, imóveis, construtoras, negociações, contratos, vistorias e ajustes;
- anexos/: fotos, vídeos e documentos, separados por imóvel e por onde foram anexados.

Para restaurar: abra o app, vá em Ajustes > Restaurar backup e escolha este .zip.
Não descompacte e compacte de novo: o app só lê o .zip original.

Este arquivo contém dados pessoais e financeiros. Guarde em local seguro e não publique.`;

  // Monta o .zip. progresso(feitos, total) é chamado a cada anexo.
  async function exportarCompleto(progresso = () => {}) {
    const itens = await window.Midia.listarTodos();
    const nomes = Object.fromEntries(Loja.e.imoveis.map((i) => [i.id, limpo(i.nome)]));
    Loja.marcarBackup("completo");
    const manifesto = { formato: FORMATO, versaoDados: Loja.e.versao, criado: new Date().toISOString(), dados: Loja.e, anexos: [] };
    const arquivos = [];
    for (let k = 0; k < itens.length; k++) {
      const m = itens[k], ext = EXT[m.blob.type] || (/\.(\w{2,5})$/.exec(m.nome || "") || [])[1] || "bin";
      const base = m.nome ? limpo(m.nome.replace(/\.\w{2,5}$/, "")) : m.tipo;
      const caminho = `anexos/${nomes[m.imovel] || "sem-imovel"}/${pasta(m.ref)}/${m.data.slice(0, 10)}-${m.id}-${base}.${ext}`;
      const crc = await window.Zip.crcBlob(m.blob);
      arquivos.push({ nome: caminho, dados: m.blob, crc, data: new Date(m.data) });
      manifesto.anexos.push({ id: m.id, imovel: m.imovel, ref: m.ref || "", tipo: m.tipo, nome: m.nome || "", data: m.data, mime: m.blob.type, arquivo: caminho, tamanho: m.blob.size, crc });
      progresso(k + 1, itens.length);
    }
    arquivos.unshift({ nome: "LEIA-ME.txt", dados: LEIA_ME }, { nome: "dados.json", dados: JSON.stringify(manifesto, null, 2) });
    const blob = new Blob(await window.Zip.criar(arquivos), { type: "application/zip" });
    return { blob, nome: `minha-casa-backup-completo-${new Date().toLocaleDateString("sv")}.zip`, anexos: itens.length };
  }

  function exportarDados() {
    Loja.marcarBackup("dados");
    return { blob: new Blob([Loja.exportar()], { type: "application/json" }), nome: `minha-casa-dados-${new Date().toLocaleDateString("sv")}.json` };
  }

  const valido = (d) => d && typeof d === "object" && !Array.isArray(d) && Array.isArray(d.imoveis);

  // Lê um .zip completo ou um .json (backup novo ou antigo). Não altera nada.
  async function ler(arquivo) {
    const cab = new Uint8Array(await arquivo.slice(0, 2).arrayBuffer());
    if (cab[0] === 0x50 && cab[1] === 0x4b) {
      const entradas = await window.Zip.ler(arquivo), mapa = Object.fromEntries(entradas.map((e) => [e.nome, e]));
      if (!mapa["dados.json"]) throw new Error("Este .zip não é um backup do Minha Casa");
      const man = JSON.parse(await mapa["dados.json"].blob.text());
      if (man.formato !== FORMATO || !valido(man.dados)) throw new Error("Este .zip não é um backup do Minha Casa");
      const anexos = (man.anexos || []).map((a) => ({ a, entrada: mapa[a.arquivo] }));
      return { tipo: "zip", dados: man.dados, criado: man.criado, anexos, faltando: anexos.filter((x) => !x.entrada).length };
    }
    const j = JSON.parse(await arquivo.text());
    const dados = j && j.formato === FORMATO ? j.dados : j;
    if (!valido(dados)) throw new Error("Este arquivo não é um backup do Minha Casa");
    return { tipo: "json", dados, criado: j.criado || null, anexos: [], faltando: 0 };
  }

  // Substitui os dados (e, no .zip, os anexos). Guarda uma cópia dos dados atuais antes.
  async function restaurar(lido, progresso = () => {}) {
    try { localStorage.setItem("minha-casa-v1-antes-da-restauracao", Loja.exportar()); } catch (e) { /* sem espaço */ }
    Loja.substituir(lido.dados); // lança erro se for de versão mais nova
    let ok = 0, corrompidos = 0;
    if (lido.tipo === "zip") {
      await window.Midia.apagarTudo();
      for (let k = 0; k < lido.anexos.length; k++) {
        const { a, entrada } = lido.anexos[k];
        if (entrada) {
          if (a.crc !== undefined && (await window.Zip.crcBlob(entrada.blob)) !== a.crc) corrompidos++;
          else {
            await window.Midia.restaurar({ id: a.id, imovel: a.imovel, ref: a.ref, tipo: a.tipo, nome: a.nome, data: a.data, blob: new Blob([entrada.blob], { type: a.mime || "" }) });
            ok++;
          }
        }
        progresso(k + 1, lido.anexos.length);
      }
    }
    return { anexos: ok, corrompidos, faltando: lido.faltando };
  }

  function baixar(blob, nome) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = nome;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  window.Backup = { exportarCompleto, exportarDados, ler, restaurar, baixar };
})();
