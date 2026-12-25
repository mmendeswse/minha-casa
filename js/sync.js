/* sync.js — sincronização entre aparelhos por um repositório PRIVADO do GitHub
   (mesmo esquema do Meu Controle; dá até para usar o mesmo repositório).

   - Os dados ficam em  minha-casa/<conta>.json  e os anexos em  minha-casa/<conta>-anexos/<id>.bin,
     tudo CRIPTOGRAFADO (AES-GCM 256) com a chave que só os seus aparelhos têm. Quem abre o repositório
     só vê texto embaralhado.
   - O "código da conta" leva o repositório, a chave de acesso do GitHub (token só daquele repositório)
     e a chave da criptografia. Funciona como uma senha: quem tem o código lê e altera.
   - Mudanças feitas em dois aparelhos são juntadas registro a registro (base de três vias guardada
     no IndexedDB); se o mesmo campo mudou nos dois, vale o do aparelho que está sincronizando.
   - Cada envio é um commit: o histórico do GitHub guarda todas as versões.
   - Fica fora: a data do último backup (é de cada aparelho) e anexos acima de 20 MB. */
(function (global) {
  "use strict";
  const UI = global.UI, esc = UI.esc;
  const CHAVE = "mc-sync";
  const API = "https://api.github.com";
  const PREFIXO = "MCASA1.";
  const BANCO = "minha-casa-sync";
  const PASTA = "minha-casa";
  const VISTO_A_CADA = 6 * 3600e3;          // atualiza "visto por último" sem gerar commit a cada minuto
  const LIMITE_ANEXO = 20 * 1024 * 1024;     // anexos maiores ficam só no aparelho (vão no backup .zip)
  const ANEXOS_POR_RODADA = 6;
  const APAGADOS_POR = 180 * 864e5;          // por quanto tempo um anexo apagado continua sendo apagado nos outros

  /* ---------------- estado deste aparelho ---------------- */
  function ler() { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch (e) { return {}; } }
  function gravar(s) { try { localStorage.setItem(CHAVE, JSON.stringify(s)); } catch (e) { /* sem espaço */ } }
  function conectado() { const s = ler(); return !!(s.t && s.k && s.c && s.o && s.r); }

  let bancoP = null;
  function banco() {
    if (bancoP) return bancoP;
    bancoP = new Promise((ok, erro) => {
      if (!global.indexedDB) { erro(new Error("sem IndexedDB")); return; }
      const r = indexedDB.open(BANCO, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("base");
      r.onsuccess = () => { const db = r.result; db.onclose = () => { bancoP = null; }; db.onversionchange = () => { db.close(); bancoP = null; }; ok(db); };
      r.onerror = () => { bancoP = null; erro(r.error); };
    });
    return bancoP;
  }
  function lerBase() {
    return banco().then((db) => new Promise((ok) => {
      const r = db.transaction("base").objectStore("base").get("base");
      r.onsuccess = () => ok(r.result || null); r.onerror = () => ok(null);
    })).catch(() => null);
  }
  function gravarBase(b) {
    return banco().then((db) => new Promise((ok) => {
      const t = db.transaction("base", "readwrite");
      if (b) t.objectStore("base").put(b, "base"); else t.objectStore("base").delete("base");
      t.oncomplete = t.onerror = () => ok();
    })).catch(() => {});
  }

  /* ---------------- código da conta ---------------- */
  const b64url = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  const deB64url = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4))));
  function codigoDe(s) { return PREFIXO + b64url(JSON.stringify({ o: s.o, r: s.r, t: s.t, k: s.k, c: s.c })); }
  function lerCodigo(txt) {
    const m = String(txt || "").replace(/\s+/g, "").match(/MCASA1\.[A-Za-z0-9_-]+/);
    if (!m) return null;
    try {
      const j = JSON.parse(deB64url(m[0].slice(PREFIXO.length)));
      return j && j.o && j.r && j.t && j.k && j.c ? j : null;
    } catch (e) { return null; }
  }
  const linkDe = (s) => location.href.split("#")[0].split("?")[0] + "#sync=" + codigoDe(s);

  /* ---------------- criptografia (AES-GCM 256) + compactação ---------------- */
  function bytesB64(bytes) { let s = ""; const T = 0x8000; for (let i = 0; i < bytes.length; i += T) s += String.fromCharCode.apply(null, bytes.subarray(i, i + T)); return btoa(s); }
  function b64Bytes(b) { const s = atob(b); const a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); return a; }
  function novaChave() { const a = new Uint8Array(32); crypto.getRandomValues(a); return bytesB64(a).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); }
  const chaves = new Map();
  function importar(k) {
    if (!chaves.has(k)) chaves.set(k, crypto.subtle.importKey("raw", b64Bytes(k.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((k.length + 3) % 4)), "AES-GCM", false, ["encrypt", "decrypt"]));
    return chaves.get(k);
  }
  function passar(bytes, stream) { return new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer().then((b) => new Uint8Array(b)); }
  const temGzip = () => typeof global.CompressionStream === "function" && typeof global.DecompressionStream === "function";
  function cifrar(obj, k) {
    const json = new TextEncoder().encode(JSON.stringify(obj));
    const z = temGzip();
    const iv = new Uint8Array(12); crypto.getRandomValues(iv);
    return (z ? passar(json, new CompressionStream("gzip")) : Promise.resolve(json))
      .then((dados) => importar(k).then((ch) => crypto.subtle.encrypt({ name: "AES-GCM", iv }, ch, dados)))
      .then((c) => ({ app: "minha-casa", v: 1, z, iv: bytesB64(iv), c: bytesB64(new Uint8Array(c)) }));
  }
  function decifrar(env, k) {
    if (!env || env.app !== "minha-casa" || !env.c) return Promise.reject(Object.assign(new Error("arquivo inválido"), { tipo: "chave" }));
    return importar(k).then((ch) => crypto.subtle.decrypt({ name: "AES-GCM", iv: b64Bytes(env.iv) }, ch, b64Bytes(env.c)))
      .catch(() => { throw Object.assign(new Error("chave"), { tipo: "chave" }); })
      .then((b) => (env.z ? passar(new Uint8Array(b), new DecompressionStream("gzip")) : new Uint8Array(b)))
      .then((b) => JSON.parse(new TextDecoder().decode(b)));
  }
  // Anexos: 12 bytes do IV + conteúdo cifrado.
  function cifrarBytes(bytes, k) {
    const iv = new Uint8Array(12); crypto.getRandomValues(iv);
    return importar(k).then((ch) => crypto.subtle.encrypt({ name: "AES-GCM", iv }, ch, bytes)).then((c) => {
      const out = new Uint8Array(12 + c.byteLength); out.set(iv, 0); out.set(new Uint8Array(c), 12); return out;
    });
  }
  function decifrarBytes(bytes, k) {
    return importar(k).then((ch) => crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes.subarray(0, 12) }, ch, bytes.subarray(12)))
      .then((b) => new Uint8Array(b)).catch(() => { throw Object.assign(new Error("chave"), { tipo: "chave" }); });
  }

  /* ---------------- GitHub ---------------- */
  function erroGH(status, j) {
    const msg = status === 401 ? "A chave do GitHub venceu ou foi apagada. Atualize a chave em Ajustes, no cartão de sincronização."
      : status === 403 ? ((j && /rate limit/i.test(j.message || "")) ? "O GitHub pediu uma pausa (muitos pedidos). Tento de novo daqui a pouco." : "A chave do GitHub não tem permissão para gravar neste repositório (precisa de Contents: Read and write).")
        : status === 404 ? "Não encontrei o repositório. Confira o nome e se a chave tem acesso a ele."
          : "O GitHub respondeu com erro " + status + ".";
    return Object.assign(new Error(msg), { status, tipo: status === 401 ? "token" : "gh" });
  }
  function gh(s, metodo, caminho, corpo, accept) {
    return fetch(API + caminho, {
      method: metodo, cache: "no-store", referrerPolicy: "no-referrer",
      headers: Object.assign({ Authorization: "Bearer " + s.t, Accept: accept || "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" }, corpo ? { "Content-Type": "application/json" } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then((r) => {
      const exp = r.headers.get("github-authentication-token-expiration");
      if (exp) { const st2 = ler(); if (st2.t === s.t && st2.expira !== exp) { st2.expira = exp; gravar(st2); } }
      const bruto = accept && accept.indexOf("raw") !== -1;
      return (bruto && r.ok ? r.arrayBuffer().then((b) => new Uint8Array(b)) : r.json().catch(() => null)).then((j) => ({ status: r.status, j }));
    }).catch((e) => { throw Object.assign(new Error(navigator.onLine ? "Não consegui falar com o GitHub." : "Sem internet: sincronizo quando a conexão voltar."), { tipo: "rede", causa: e }); });
  }
  const base64Utf8 = (txt) => bytesB64(new TextEncoder().encode(txt));
  const repoDe = (s) => `/repos/${encodeURIComponent(s.o)}/${encodeURIComponent(s.r)}/contents/${PASTA}`;
  const caminhoDados = (s) => `${repoDe(s)}/${encodeURIComponent(s.c)}.json`;
  const caminhoAnexo = (s, id) => `${repoDe(s)}/${encodeURIComponent(s.c)}-anexos/${encodeURIComponent(id)}.bin`;
  function lerArquivo(s) {
    return gh(s, "GET", caminhoDados(s) + "?t=" + Date.now()).then(({ status, j }) => {
      if (status === 404) return null;
      if (status !== 200 || !j) throw erroGH(status, j);
      if (j.content && j.encoding === "base64") return { sha: j.sha, env: JSON.parse(new TextDecoder().decode(b64Bytes(j.content.replace(/\s/g, "")))) };
      // arquivo grande (> 1 MB): o conteúdo vem à parte
      return gh(s, "GET", caminhoDados(s) + "?t=" + Date.now(), null, "application/vnd.github.raw+json").then((r) => {
        if (r.status !== 200) throw erroGH(r.status, null);
        return { sha: j.sha, env: JSON.parse(new TextDecoder().decode(r.j)) };
      });
    });
  }
  function gravarArquivo(s, env, sha, msg) {
    return gh(s, "PUT", caminhoDados(s), Object.assign({ message: msg, content: base64Utf8(JSON.stringify(env)) }, sha ? { sha } : {})).then(({ status, j }) => {
      if (status === 200 || status === 201) return j.content.sha;
      if (status === 409 || status === 422) throw Object.assign(new Error("conflito"), { tipo: "conflito" });
      throw erroGH(status, j);
    });
  }
  function apagarArquivo(s, sha) {
    return gh(s, "DELETE", caminhoDados(s), { message: "Minha Casa: conta encerrada (código trocado)", sha }).then(({ status, j }) => {
      if (status !== 200 && status !== 404) throw erroGH(status, j);
    });
  }
  function enviarAnexo(s, id, bytes) {
    return gh(s, "PUT", caminhoAnexo(s, id), { message: "Minha Casa: anexo", content: bytesB64(bytes) }).then(({ status, j }) => {
      if (status === 200 || status === 201) return j.content.sha;
      // já existe (outro envio que não chegou a entrar no índice): fica o que está lá
      if (status === 422) return gh(s, "GET", caminhoAnexo(s, id)).then((r) => { if (r.status === 200 && r.j && r.j.sha) return r.j.sha; throw erroGH(r.status, r.j); });
      throw erroGH(status, j);
    });
  }
  function baixarAnexo(s, id) {
    return gh(s, "GET", caminhoAnexo(s, id) + "?t=" + Date.now(), null, "application/vnd.github.raw+json").then(({ status, j }) => {
      if (status !== 200) throw Object.assign(erroGH(status, null), { status });
      return j;
    });
  }
  function apagarAnexo(s, id, sha) {
    return gh(s, "DELETE", caminhoAnexo(s, id), { message: "Minha Casa: anexo apagado", sha }).then(({ status, j }) => {
      if (status !== 200 && status !== 404 && status !== 409 && status !== 422) throw erroGH(status, j);
    });
  }
  // Confere a chave e o repositório; devolve { o, r, privado }.
  function conferirAcesso(token, repo) {
    const s = { t: token };
    const limpo = String(repo || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/, "").replace(/\/+$/, "");
    const resolverDono = limpo.indexOf("/") !== -1 ? Promise.resolve(limpo.split("/")[0]) : gh(s, "GET", "/user").then(({ status, j }) => {
      if (status !== 200 || !j || !j.login) throw erroGH(status === 200 ? 404 : status, j);
      return j.login;
    });
    const nome = limpo.split("/").pop();
    return resolverDono.then((o) => gh(s, "GET", `/repos/${encodeURIComponent(o)}/${encodeURIComponent(nome)}`).then(({ status, j }) => {
      if (status !== 200) throw erroGH(status, j);
      if (j.permissions && j.permissions.push === false) throw erroGH(403, j);
      return { o: j.owner.login, r: j.name, privado: !!j.private };
    })).catch((e) => {
      if (e.status === 401) throw new Error("O GitHub não aceitou essa chave. Confira se copiou inteira e se ela não foi apagada.");
      throw e;
    });
  }

  /* ---------------- junção (três vias: base × este aparelho × nuvem) ---------------- */
  function estavel(v) {
    if (v === undefined) return "u";
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(estavel).join(",") + "]";
    return "{" + Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => JSON.stringify(k) + ":" + estavel(v[k])).join(",") + "}";
  }
  const igual = (a, b) => a === b || estavel(a) === estavel(b);
  const ehObj = (v) => v && typeof v === "object" && !Array.isArray(v);
  const listaComId = (v) => Array.isArray(v) && v.every((x) => x && typeof x === "object" && x.id != null);
  function juntarLista(b, l, r) {
    const mapa = (lista) => { const m = new Map(); (lista || []).forEach((x) => m.set(String(x.id), x)); return m; };
    const mb = mapa(b), ml = mapa(l), mr = mapa(r);
    const ordem = (l || []).map((x) => String(x.id)).concat((r || []).map((x) => String(x.id)).filter((id) => !ml.has(id)));
    const vistos = new Set(), saida = [];
    ordem.forEach((id) => {
      if (vistos.has(id)) return; vistos.add(id);
      const x = juntar(mb.get(id), ml.get(id), mr.get(id));
      if (x !== undefined) saida.push(x);
    });
    return saida;
  }
  function juntar(b, l, r) {
    if (igual(l, r)) return l;
    if (igual(l, b)) return r;          // só a nuvem mudou (ou apagou)
    if (igual(r, b)) return l;          // só este aparelho mudou (ou apagou)
    // os dois mudaram
    if (l === undefined) return r;      // apagado aqui, editado lá: não perde a edição
    if (r === undefined) return l;
    if (ehObj(l) && ehObj(r)) {
      const o = {};
      new Set(Object.keys(l).concat(Object.keys(r))).forEach((k) => { const v = juntar(ehObj(b) ? b[k] : undefined, l[k], r[k]); if (v !== undefined) o[k] = v; });
      return o;
    }
    if (Array.isArray(l) && Array.isArray(r) && listaComId(l) && listaComId(r)) return juntarLista(listaComId(b) ? b : [], l, r);
    // Sem base comum (primeira junção): um campo vazio não apaga o que o outro lado preencheu.
    if (b === undefined && vazio(l) && !vazio(r)) return r;
    return l; // mesmo campo mudou nos dois: vale o deste aparelho
  }
  function vazio(v) { return v === undefined || v === null || v === "" || v === false || (Array.isArray(v) && !v.length) || (ehObj(v) && !Object.keys(v).length); }

  // Junção dos dados inteiros. Depósitos registrados em dois aparelhos ficam os dois na lista,
  // então o dinheiro do perfil também precisa somar os dois (e não ficar só com o deste aparelho).
  const emNumero = (v) => (typeof v === "number" ? v : parseFloat(String(v || "").replace(/[^\d,.-]/g, "").replace(/\.(?=\d{3}(\D|$))/g, "").replace(",", ".")) || 0);
  function juntarDados(b, l, r) {
    const o = juntar(b, l, r), din = (d) => (d && d.perfil ? d.perfil.dinheiro : undefined), ap = (d) => (d && d.plano && Array.isArray(d.plano.aportes) ? d.plano.aportes : []);
    if (ehObj(b) && ehObj(o) && o.perfil && !igual(din(l), din(b)) && !igual(din(r), din(b))) {
      const tenho = new Set(ap(b).concat(ap(l)).map((x) => String(x.id))), novos = ap(r).filter((x) => !tenho.has(String(x.id)));
      if (novos.length) o.perfil.dinheiro = Math.max(0, emNumero(din(l)) + novos.reduce((t, x) => t + emNumero(x.valor), 0)).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    }
    return o;
  }

  // O que vai para a nuvem (sem o que é só deste aparelho).
  function paraNuvem(d) {
    const c = JSON.parse(JSON.stringify(d));
    if (c.meta) delete c.meta.ultimoBackup;
    return c;
  }
  let aplicando = false;
  function aplicar(dados) {
    const atual = global.Loja.e;
    const novo = JSON.parse(JSON.stringify(dados));
    novo.meta = Object.assign({}, novo.meta);
    if (atual.meta && atual.meta.ultimoBackup) novo.meta.ultimoBackup = atual.meta.ultimoBackup;
    aplicando = true;
    try { global.Loja.substituir(novo); } finally { aplicando = false; }
    if (global.App) global.App.desenhar(true);
  }
  const ocupado = () => {
    const a = document.activeElement, c = document.getElementById("conteudo");
    return ["modal", "folha", "busca"].some((id) => { const el = document.getElementById(id); return el && el.classList.contains("on"); }) || (a && c && c.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName));
  };

  /* ---------------- aparelho ---------------- */
  function idAparelho() { const s = ler(); if (!s.disp) { s.disp = "a" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); gravar(s); } return s.disp; }
  function nomePadrao() {
    const ua = navigator.userAgent;
    const so = /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? "iPad" : /iPhone/.test(ua) ? "iPhone" : /Android/.test(ua) ? (/Mobile/.test(ua) ? "Celular Android" : "Tablet Android") : /Windows/.test(ua) ? "PC Windows" : /Mac/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Computador Linux" : "Aparelho";
    const nav = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox\//.test(ua) ? "Firefox" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "";
    return so + (nav && !/iPhone|iPad/.test(so) ? ", " + nav : "");
  }
  const registro = (s) => ({ nome: s.nome || nomePadrao(), visto: new Date().toISOString() });

  /* ---------------- anexos ---------------- */
  function podarApagados(a) { const lim = Date.now() - APAGADOS_POR; Object.keys(a).forEach((id) => { if (Date.parse(a[id]) < lim) delete a[id]; }); return a; }
  async function sincronizarAnexos(s, idx, apagados, rel) {
    const M = global.Midia;
    if (!M) return false;
    let mudou = false;
    // 1) apagados em algum aparelho: some da nuvem e daqui
    for (const id of Object.keys(apagados)) {
      if (!idx[id]) continue;
      try { if (idx[id].sha) await apagarAnexo(s, id, idx[id].sha); } catch (e) { if (e.tipo === "rede") throw e; }
      delete idx[id]; mudou = true;
    }
    const locais = await M.listarTodos();
    const aqui = new Set();
    for (const m of locais) {
      if (apagados[m.id]) { await M.apagarSemAnotar(m.id); rel.apagadosAqui++; continue; }
      aqui.add(m.id);
    }
    // 2) envia os que só existem aqui
    let feitos = 0;
    for (const m of locais) {
      if (!aqui.has(m.id) || idx[m.id]) continue;
      if (!m.blob || m.blob.size > LIMITE_ANEXO) { rel.grandes++; continue; }
      if (feitos >= ANEXOS_POR_RODADA) { rel.faltam++; continue; }
      const bytes = new Uint8Array(await m.blob.arrayBuffer());
      const sha = await enviarAnexo(s, m.id, await cifrarBytes(bytes, s.k));
      idx[m.id] = { imovel: m.imovel, ref: m.ref || "", tipo: m.tipo, nome: m.nome || "", data: m.data, mime: m.blob.type || "", tam: m.blob.size, sha };
      feitos++; rel.enviados++; mudou = true;
    }
    // 3) baixa os que só existem na nuvem
    let baixados = 0;
    for (const id of Object.keys(idx)) {
      if (aqui.has(id) || apagados[id]) continue;
      if (baixados >= ANEXOS_POR_RODADA) { rel.faltam++; continue; }
      const x = idx[id];
      try {
        const bytes = await decifrarBytes(await baixarAnexo(s, id), s.k);
        await M.restaurar({ id, imovel: x.imovel, ref: x.ref || "", tipo: x.tipo, nome: x.nome || "", data: x.data, blob: new Blob([bytes], { type: x.mime || "" }) });
        baixados++; rel.baixados++;
      } catch (e) {
        if (e.tipo === "rede") throw e;
        if (e.status === 404) { delete idx[id]; mudou = true; } else rel.falhas++;
      }
    }
    return mudou;
  }

  /* ---------------- ciclo de sincronização ---------------- */
  const st = { rodando: false, denovo: false, timer: null, estado: "parado", msg: "", aparelhos: null, anexos: null };
  function avisar() { atualizarSelo(); atualizarCartao(); }
  function agendar(ms) {
    if (!conectado()) return;
    clearTimeout(st.timer);
    st.timer = setTimeout(() => sincronizar(), ms == null ? 3000 : ms);
  }

  // opc.agora: roda mesmo com formulário aberto; opc.forcarEnvio: grava mesmo sem mudanças; opc.criar: primeira gravação
  function sincronizar(opc) {
    opc = opc || {};
    if (!conectado()) return Promise.resolve();
    if (st.rodando) { st.denovo = true; return Promise.resolve(); }
    // não troca os dados por baixo de quem está digitando: tenta daqui a pouco
    if (!opc.agora && ocupado()) { agendar(5000); return Promise.resolve(); }
    st.rodando = true; st.estado = "sincronizando"; avisar();
    let s = ler();
    const rel = { enviados: 0, baixados: 0, grandes: 0, faltam: 0, falhas: 0, apagadosAqui: 0 };
    const fim = (estado, msg) => {
      st.rodando = false; st.estado = estado; st.msg = msg || "";
      s = ler(); s.erro = estado === "erro" ? msg : null; if (estado === "ok") { s.ultimo = new Date().toISOString(); s.anexos = rel; } gravar(s);
      st.anexos = rel;
      avisar();
      if (rel.baixados || rel.apagadosAqui) { if (global.App) global.App.atualizarSeLivre(); }
      if (st.denovo || rel.faltam) { st.denovo = false; agendar(1500); }
    };
    return Promise.all([lerBase(), lerArquivo(s)]).then(([base, remoto]) => {
      if (!remoto) {
        // o arquivo sumiu depois de já ter sincronizado: o código foi trocado ou a conta encerrada
        if (base && !opc.criar) throw Object.assign(new Error("Esta conta não existe mais (o código foi trocado em outro aparelho). Entre com o código novo."), { tipo: "sumiu" });
        return { base, remoto: null, nuvem: null };
      }
      return decifrar(remoto.env, s.k).then((nuvem) => ({ base, remoto, nuvem }));
    }).then(async ({ base, remoto, nuvem }) => {
      const eu = idAparelho();
      const aparelhos = Object.assign({}, nuvem && nuvem.aparelhos);
      // este aparelho foi removido em outro
      if (aparelhos[eu] && aparelhos[eu].removido) { desconectado(aparelhos[eu].apagar); throw Object.assign(new Error("removido"), { tipo: "removido" }); }
      // chave do GitHub renovada em outro aparelho
      if (nuvem && nuvem.acesso && nuvem.acesso.t && nuvem.acesso.t !== s.t) { s.t = nuvem.acesso.t; delete s.expira; gravar(s); }
      if (nuvem && nuvem.dados && +nuvem.dados.versao > global.Migracao.VERSAO) throw Object.assign(new Error("Outro aparelho está com uma versão mais nova do app. Recarregue esta página para atualizar."), { tipo: "versao" });
      let local = paraNuvem(global.Loja.e);
      let junto;
      if (!nuvem) junto = local;
      else if (base && remoto && base.sha === remoto.sha) junto = local; // a nuvem não mudou desde a última vez
      else junto = juntarDados(base ? base.dados : undefined, local, paraNuvem(nuvem.dados));
      if (!igual(junto, local)) {
        if (!opc.agora && ocupado()) throw Object.assign(new Error("adiado"), { tipo: "adiado" });
        aplicar(junto);
        junto = local = paraNuvem(global.Loja.e); // como ficou guardado (já normalizado)
      }
      // anexos
      const idx = Object.assign({}, nuvem && nuvem.midia);
      const apagados = podarApagados(Object.assign({}, nuvem && nuvem.midiaApagada, global.Midia ? global.Midia.apagados() : {}));
      const mudouAnexos = await sincronizarAnexos(s, idx, apagados, rel);
      const mudouApagados = !igual(apagados, nuvem && nuvem.midiaApagada ? podarApagados(Object.assign({}, nuvem.midiaApagada)) : {});
      const meu = aparelhos[eu];
      const vencido = !meu || !meu.visto || Date.now() - new Date(meu.visto).getTime() > VISTO_A_CADA || meu.nome !== (s.nome || nomePadrao());
      const mudou = !nuvem || !igual(junto, nuvem.dados) || mudouAnexos || mudouApagados;
      if (!mudou && !vencido && !opc.forcarEnvio) {
        st.aparelhos = aparelhos;
        return gravarBase({ sha: remoto.sha, dados: junto });
      }
      aparelhos[eu] = Object.assign({}, meu, registro(s));
      // aparelhos removidos há mais de 60 dias saem da lista
      Object.keys(aparelhos).forEach((id) => { const x = aparelhos[id]; if (x && x.removido && x.removidoEm && Date.now() - Date.parse(x.removidoEm) > 60 * 864e5) delete aparelhos[id]; });
      const pacote = { dados: junto, aparelhos, acesso: { t: s.t }, midia: idx, midiaApagada: apagados, salvoEm: new Date().toISOString(), por: eu };
      const env = await cifrar(pacote, s.k);
      const sha = await gravarArquivo(s, env, remoto && remoto.sha, `Minha Casa: sincroniza (${(s.nome || nomePadrao()).slice(0, 40)})`);
      st.aparelhos = aparelhos;
      return gravarBase({ sha, dados: junto });
    }).then(() => fim("ok")).catch((e) => {
      if (e.tipo === "conflito") { st.denovo = true; fim("ok"); return; } // outro aparelho gravou no meio: junta de novo
      if (e.tipo === "adiado") { st.rodando = false; st.estado = "ok"; avisar(); agendar(5000); return; }
      if (e.tipo === "removido") return;
      fim(e.tipo === "rede" ? "offline" : "erro", e.tipo === "chave" ? "O código desta conta mudou em outro aparelho. Entre com o código novo." : e.message);
    });
  }

  // Altera a lista de aparelhos direto na nuvem (remover, desconectar).
  function alterarNuvem(fn, tentativa) {
    const s = ler();
    return lerArquivo(s).then((remoto) => {
      if (!remoto) throw new Error("A conta não foi encontrada.");
      return decifrar(remoto.env, s.k).then((nuvem) => {
        fn(nuvem);
        return cifrar(nuvem, s.k).then((env) => gravarArquivo(s, env, remoto.sha, "Minha Casa: aparelhos")).then(() => { st.aparelhos = nuvem.aparelhos; });
      });
    }).catch((e) => { if (e.tipo === "conflito" && (tentativa || 0) < 3) return alterarNuvem(fn, (tentativa || 0) + 1); throw e; });
  }
  function limparLocal() {
    const s = ler();
    gravar({ disp: s.disp, nome: s.nome });
    st.aparelhos = null; st.estado = "parado"; st.anexos = null;
    avisar();
    return gravarBase(null);
  }
  function desconectado(apagar) {
    limparLocal().then(() => {
      if (apagar) {
        global.Loja.limpar();
        (global.Midia ? global.Midia.apagarTudo() : Promise.resolve()).then(() => setTimeout(() => location.reload(), 600));
        return;
      }
      if (global.App) global.App.desenhar(true);
      UI.aviso("Este aparelho foi desconectado da sincronização em outro aparelho.");
    });
  }
  // Sai da sincronização sem mexer nos outros aparelhos (antes de "Apagar tudo", por exemplo).
  function desconectar() {
    if (!conectado()) return Promise.resolve();
    const eu = idAparelho();
    return alterarNuvem((n) => { if (n.aparelhos) delete n.aparelhos[eu]; }).catch(() => {}).then(() => limparLocal());
  }

  /* ---------------- criar conta / entrar / trocar ---------------- */
  const novoIdConta = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  function criarConta(token, repo, nome) {
    return conferirAcesso(token.trim(), (repo || "minha-casa-dados").trim()).then((acc) => {
      const s = ler();
      Object.assign(s, { o: acc.o, r: acc.r, t: token.trim(), k: novaChave(), c: novoIdConta(), nome: nome || s.nome || nomePadrao(), erro: null, ultimo: null });
      gravar(s);
      return gravarBase(null).then(() => sincronizar({ agora: true, criar: true, forcarEnvio: true })).then(() => {
        if (st.estado !== "ok") { const msg = st.msg; limparLocal(); throw new Error(msg || "Não consegui criar a conta."); }
        return acc;
      });
    });
  }
  const temDados = () => { const e = global.Loja.e; return !!(e.imoveis.length || e.construtoras.length || e.perfil.renda || Object.keys(e.checks).length || Object.keys(e.pesquisa).length); };
  // modo: "juntar" (une os dados deste aparelho com os da conta) ou "conta" (fica só com os da conta)
  function entrar(codigo, modo, nome) {
    const c = lerCodigo(codigo);
    if (!c) return Promise.reject(new Error("Código inválido. Confira se copiou inteiro (começa com MCASA1.)."));
    return lerArquivo(c).then((remoto) => {
      if (!remoto) throw new Error("Não encontrei esta conta. O código pode ter sido trocado.");
      return decifrar(remoto.env, c.k).catch(() => { throw new Error("Este código não abre a conta (foi trocado?)."); }).then((nuvem) => {
        const s = ler();
        Object.assign(s, { o: c.o, r: c.r, t: c.t, k: c.k, c: c.c, nome: nome || s.nome || nomePadrao(), erro: null, ultimo: null });
        gravar(s);
        if (modo === "conta" || !temDados()) { aplicar(nuvem.dados); return gravarBase({ sha: remoto.sha, dados: paraNuvem(global.Loja.e) }); }
        return gravarBase(null); // sem base: junta tudo (nada se perde)
      });
    }).then(() => sincronizar({ agora: true, forcarEnvio: true })).then(() => {
      if (st.estado === "erro") throw new Error(st.msg);
    });
  }
  // Gera chave e arquivo novos: os outros aparelhos (inclusive um perdido) deixam de acessar.
  function trocarCodigo(tokenNovo) {
    const antigo = Object.assign({}, ler());
    let nuvemAtual = null, shaAntigo = null;
    return lerArquivo(antigo).then((remoto) => {
      if (!remoto) return null;
      shaAntigo = remoto.sha;
      return decifrar(remoto.env, antigo.k).then((n) => { nuvemAtual = n; });
    }).then(() => (tokenNovo ? conferirAcesso(tokenNovo.trim(), antigo.o + "/" + antigo.r) : null)).then(() => {
      const novo = Object.assign({}, antigo, { k: novaChave(), c: novoIdConta(), t: tokenNovo ? tokenNovo.trim() : antigo.t });
      const eu = idAparelho();
      const pacote = { dados: paraNuvem(global.Loja.e), aparelhos: { [eu]: registro(novo) }, acesso: { t: novo.t }, midia: {}, midiaApagada: {}, salvoEm: new Date().toISOString(), por: eu };
      if (nuvemAtual) pacote.dados = juntar(undefined, pacote.dados, paraNuvem(nuvemAtual.dados));
      return cifrar(pacote, novo.k).then((env) => gravarArquivo(novo, env, null, "Minha Casa: novo código")).then((sha) => {
        gravar(Object.assign(ler(), novo, { erro: null }));
        return gravarBase({ sha, dados: pacote.dados });
      }).then(() => (shaAntigo ? apagarArquivo(antigo, shaAntigo).catch(() => {}) : null))
        .then(() => { st.aparelhos = pacote.aparelhos; st.estado = "ok"; avisar(); agendar(800); });
    });
  }
  // Renova a chave do GitHub (antes de vencer): os outros aparelhos recebem sozinhos.
  function atualizarToken(token) {
    const s = ler();
    return conferirAcesso(token.trim(), s.o + "/" + s.r).then(() => {
      s.t = token.trim(); delete s.expira; s.erro = null; gravar(s);
      return sincronizar({ agora: true, forcarEnvio: true });
    });
  }

  /* ---------------- QR code (gerar e ler) ---------------- */
  const scripts = {};
  function carregarScript(src) {
    if (!scripts[src]) scripts[src] = new Promise((ok, erro) => { const t = document.createElement("script"); t.src = src; t.onload = ok; t.onerror = () => { delete scripts[src]; erro(new Error("não carregou")); }; document.head.appendChild(t); });
    return scripts[src];
  }
  function qrSVG(texto) {
    return carregarScript("vendor/qrcode/qrcode.min.js").then(() => {
      const q = global.qrcode(0, "L"); q.addData(texto); q.make();
      return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true });
    });
  }
  let leitor = null;
  function pararLeitor() { if (leitor) { leitor.parar = true; if (leitor.stream) leitor.stream.getTracks().forEach((t) => t.stop()); leitor = null; } }
  function lerQR(video, aoLer) {
    pararLeitor();
    const l = leitor = { parar: false, stream: null };
    return navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false }).then((stream) => {
      l.stream = stream; video.srcObject = stream; video.setAttribute("playsinline", ""); video.muted = true;
      return video.play();
    }).then(() => {
      const nativo = "BarcodeDetector" in global;
      const det = nativo ? new global.BarcodeDetector({ formats: ["qr_code"] }) : null;
      return (nativo ? Promise.resolve() : carregarScript("vendor/jsqr/jsQR.min.js")).then(() => {
        const cv = document.createElement("canvas"), g = cv.getContext("2d", { willReadFrequently: true });
        const passo = () => {
          if (l.parar) return;
          if (video.readyState < 2) { setTimeout(passo, 200); return; }
          const tentar = det ? det.detect(video).then((r) => r[0] && r[0].rawValue) : Promise.resolve().then(() => {
            const w = Math.min(640, video.videoWidth), h = Math.round(video.videoHeight * w / video.videoWidth);
            cv.width = w; cv.height = h; g.drawImage(video, 0, 0, w, h);
            const r = global.jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: "dontInvert" });
            return r && r.data;
          });
          tentar.then((txt) => { if (l.parar) return; if (txt && lerCodigo(txt)) { pararLeitor(); aoLer(txt); } else setTimeout(passo, 250); }).catch(() => setTimeout(passo, 400));
        };
        passo();
      });
    });
  }

  /* ---------------- telas ---------------- */
  function quando(iso) {
    if (!iso) return "nunca";
    const d = new Date(iso), seg = (Date.now() - d.getTime()) / 1000;
    if (seg < 60) return "agora há pouco";
    if (seg < 3600) return `há ${Math.round(seg / 60)} min`;
    if (seg < 86400 && d.getDate() === new Date().getDate()) return "hoje às " + d.toTimeString().slice(0, 5);
    if (seg < 2 * 86400) return "ontem às " + d.toTimeString().slice(0, 5);
    return d.toLocaleDateString("pt-BR") + " às " + d.toTimeString().slice(0, 5);
  }
  function diasParaVencer(s) {
    if (!s.expira) return null;
    const t = Date.parse(String(s.expira).replace(" UTC", "Z").replace(" ", "T"));
    return isNaN(t) ? null : Math.floor((t - Date.now()) / 864e5);
  }
  function statusHTML(s) {
    const venc = diasParaVencer(s), a = s.anexos || {};
    const l = [];
    if (st.estado === "sincronizando") l.push(["info", "🔄 Sincronizando…", "Juntando os dados deste aparelho com os da conta."]);
    else if (st.estado === "erro" || s.erro) l.push(["perigo", "Não sincronizou", st.msg || s.erro]);
    else if (st.estado === "offline") l.push(["aviso", "Sem internet", "As alterações ficam guardadas e sobem quando a conexão voltar."]);
    else l.push(["sucesso", "Sincronizado", `Última vez: ${quando(s.ultimo)}. Repositório ${s.o}/${s.r}`]);
    if (a.grandes) l.push(["info", `${window.UI.qtd(a.grandes, "anexo", "anexos")} acima de 20 MB ficam só neste aparelho`, "Vídeos longos não cabem no envio pelo GitHub. Eles continuam no backup completo (.zip)."]);
    if (venc != null && venc <= 30) l.push(["aviso", `A chave do GitHub ${venc < 0 ? "venceu" : venc === 0 ? "vence hoje" : `vence em ${venc} ${venc === 1 ? "dia" : "dias"}`}`, "Crie uma chave nova no GitHub e toque em \"Atualizar chave do GitHub\". Os outros aparelhos recebem sozinhos."]);
    return UI.alertas(l).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 10px"');
  }
  function aparelhosHTML() {
    const lista = st.aparelhos ? Object.keys(st.aparelhos).map((id) => Object.assign({ id }, st.aparelhos[id])).filter((x) => !x.removido) : null;
    if (!lista) return `<p class="nota">Carregando a lista de aparelhos…</p>`;
    const eu = idAparelho();
    lista.sort((a, b) => (a.id === eu ? -1 : b.id === eu ? 1 : (b.visto || "").localeCompare(a.visto || "")));
    return `<ul class="aparelhos">${lista.map((x) => `<li><span>${/iPhone|Celular|Android/.test(x.nome) ? "📱" : /iPad|Tablet/.test(x.nome) ? "📲" : "💻"} <b>${esc(x.nome || "Aparelho")}</b>${x.id === eu ? " <span class=\"selo-tag selo-ok\">este aparelho</span>" : ""}<small>visto ${quando(x.visto)}</small></span>
      ${x.id === eu ? `<button type="button" class="btn pequeno" data-sync="renomear">Renomear</button>` : `<button type="button" class="btn pequeno perigo" data-sync="remover" data-id="${esc(x.id)}">Remover</button>`}</li>`).join("")}</ul>`;
  }
  function cartao() {
    const s = ler(), on = conectado();
    const corpo = on ? `${statusHTML(s)}
        <h3 class="h4">Aparelhos conectados</h3>${aparelhosHTML()}
        <div class="botoes pad-t"><button type="button" class="btn primario" data-sync="agora">Sincronizar agora</button><button type="button" class="btn" data-sync="codigo">Adicionar aparelho</button>
          <a class="btn" href="https://github.com/${esc(s.o)}/${esc(s.r)}/commits" target="_blank" rel="noopener noreferrer">Histórico no GitHub</a></div>
        <details class="pad-t"><summary style="padding-left:0">Mais opções</summary>
          <div class="botoes"><button type="button" class="btn pequeno" data-sync="token">Atualizar chave do GitHub</button><button type="button" class="btn pequeno" data-sync="trocar">Trocar código (aparelho perdido)</button><button type="button" class="btn pequeno perigo" data-sync="sair">Desconectar este aparelho</button></div>
        </details>`
      : `<p style="margin-top:0">Use o app no celular e no computador com os mesmos dados. Tudo vai para um <b>repositório privado do seu GitHub</b>, criptografado com um código que só os seus aparelhos têm. Cada sincronização fica no histórico, como um backup.</p>
        <div class="botoes"><button type="button" class="btn primario" data-sync="criar">Criar conta de sincronização</button><button type="button" class="btn" data-sync="entrar">Entrar com código</button></div>
        <p class="nota">Já usa a sincronização do Meu Controle? Dá para usar o mesmo repositório privado e a mesma chave: os arquivos do Minha Casa ficam na pasta <code>minha-casa/</code>.</p>`;
    return UI.card("🔄 Sincronização entre aparelhos", corpo + `<p class="nota">🔐 O código da conta funciona como uma senha: guarde só para você. Fotos e documentos de até 20 MB também sincronizam.</p>`,
      { sub: on ? "Celular, tablet e computador com os mesmos dados" : "Desligada: os dados ficam só neste aparelho" });
  }
  function atualizarCartao() {
    const el = document.getElementById("cardSync");
    if (!el || document.getElementById("modal").classList.contains("on")) return;
    el.innerHTML = cartao();
  }
  function atualizarSelo() {
    const b = document.getElementById("btnSync"), p = document.getElementById("syncPonto");
    if (!b || !p) return;
    b.hidden = !conectado();
    const s = ler();
    p.className = "sync-ponto " + (st.estado === "sincronizando" ? "indo" : st.estado === "erro" || s.erro ? "erro" : st.estado === "offline" ? "offline" : "ok");
    b.title = st.estado === "sincronizando" ? "Sincronizando…" : st.estado === "erro" || s.erro ? "Não sincronizou: toque para ver" : st.estado === "offline" ? "Sem internet" : `Sincronizado ${quando(s.ultimo)}`;
  }

  const ERRO = `<p class="nota down" role="alert" data-erro></p>`;
  // Janela com um botão principal que roda uma promessa; erros aparecem na própria janela.
  function janela(titulo, corpo, rotulo, acao, opts = {}) {
    const m = UI.modal(titulo, corpo + ERRO, { ok: rotulo, perigo: opts.perigo, aoSalvar: () => {
      const b = m.querySelector("[data-ok]"), err = m.querySelector("[data-erro]");
      if (b.disabled) return false;
      b.disabled = true; err.textContent = ""; const txt = b.textContent; b.textContent = opts.ocupado || "Aguarde…";
      Promise.resolve().then(() => acao(m)).then((fechar) => { if (fechar !== false) UI.fechar(); else { b.disabled = false; b.textContent = txt; } })
        .catch((e) => { b.disabled = false; b.textContent = txt; err.textContent = e.message || String(e); });
      return false;
    } });
    if (opts.largo) m.classList.add("largo");
    return m;
  }

  const INSTRUCOES = `<ol class="passo-sync">
    <li>No GitHub, crie um repositório <b>privado</b> chamado <code>minha-casa-dados</code>: <a href="https://github.com/new?name=minha-casa-dados&visibility=private" target="_blank" rel="noopener noreferrer">abrir</a>. (Ou use o mesmo do Meu Controle.)</li>
    <li>Crie uma chave de acesso (<em>fine-grained token</em>): <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">abrir</a>. Dê um nome, escolha a maior validade, em <b>Repository access</b> marque <b>Only select repositories</b> e escolha o repositório, e em <b>Permissions → Contents</b> escolha <b>Read and write</b>. Clique em <b>Generate token</b>.</li>
    <li>Copie a chave (começa com <code>github_pat_</code>) e cole aqui. Ela fica só nos seus aparelhos.</li></ol>`;
  function abrirCriar() {
    janela("Criar conta de sincronização", `${INSTRUCOES}
      <div class="campo"><label for="sy_token">Chave do GitHub</label><input id="sy_token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></div>
      <div class="par"><div class="campo"><label for="sy_repo">Repositório</label><input id="sy_repo" value="minha-casa-dados" autocomplete="off" spellcheck="false"></div>
        <div class="campo"><label for="sy_nome">Nome deste aparelho</label><input id="sy_nome" value="${esc(ler().nome || nomePadrao())}" maxlength="40"></div></div>`,
    "Criar conta", (m) => {
      const token = m.querySelector("#sy_token").value.trim();
      if (!/^(github_pat_|ghp_)[A-Za-z0-9_]+$/.test(token)) throw new Error("Cole a chave inteira: ela começa com github_pat_.");
      return criarConta(token, m.querySelector("#sy_repo").value, m.querySelector("#sy_nome").value.trim()).then((acc) => {
        UI.fechar();
        setTimeout(() => mostrarCodigo(true, acc.privado ? "" : "⚠️ O repositório é PÚBLICO. Os dados estão criptografados, mas o ideal é deixá-lo privado (Settings → Change visibility)."), 50);
        return false;
      });
    }, { largo: true, ocupado: "Conferindo…" });
  }
  function mostrarCodigo(recemCriado, aviso) {
    const s = ler(), codigo = codigoDe(s), link = linkDe(s);
    const m = UI.modal(recemCriado ? "Conta criada 🎉" : "Adicionar um aparelho", `${aviso ? `<p class="nota">${esc(aviso)}</p>` : ""}
      <p style="margin-top:0">No outro aparelho, aponte a câmera para o QR code. Se o app estiver instalado, abra o Minha Casa → <b>Ajustes → Sincronização → Entrar com código</b> e leia o QR code por lá (ou cole o código).</p>
      <div class="qr" id="syQR"><p class="nota">Gerando o QR code…</p></div>
      <div class="campo"><label for="sy_cod">Código da conta</label><textarea id="sy_cod" class="sync-codigo" rows="3" readonly spellcheck="false">${esc(codigo)}</textarea></div>
      <div class="botoes"><button type="button" class="btn pequeno primario" id="sy_copiar">Copiar código</button>${navigator.share ? `<button type="button" class="btn pequeno" id="sy_comp">Enviar para mim</button>` : ""}</div>
      <p class="nota">🔐 Quem tiver este código vê e altera os seus dados. Mande só para você mesmo e apague a mensagem depois.</p>`, { ok: "Pronto", soFechar: true });
    m.classList.add("largo");
    qrSVG(link).then((svg) => { const q = m.querySelector("#syQR"); if (q) q.innerHTML = svg; }).catch(() => { const q = m.querySelector("#syQR"); if (q) q.innerHTML = `<p class="nota">Não consegui gerar o QR code: use o código abaixo.</p>`; });
    m.querySelector("#sy_copiar").onclick = () => UI.copiar(codigo);
    const comp = m.querySelector("#sy_comp");
    if (comp) comp.onclick = () => navigator.share({ title: "Código do Minha Casa", text: "Código da minha conta do Minha Casa (não compartilhe):\n" + codigo }).catch(() => {});
  }
  function abrirEntrar(codigoInicial) {
    if (conectado()) { UI.aviso("Este aparelho já sincroniza com uma conta."); return; }
    const dados = temDados();
    const m = janela("Entrar com código", `<p style="margin-top:0">No aparelho que já sincroniza: <b>Ajustes → Sincronização → Adicionar aparelho</b>. Leia o QR code ou cole o código.</p>
      <div id="syCam" hidden><video muted playsinline style="width:100%;max-height:260px;border-radius:10px;background:#000"></video></div>
      <div class="botoes" style="margin-bottom:12px"><button type="button" class="btn" id="sy_ler">Ler QR code</button></div>
      <div class="campo"><label for="sy_cod">Código da conta</label><textarea id="sy_cod" class="sync-codigo" rows="3" spellcheck="false" autocomplete="off" placeholder="MCASA1.…">${esc(codigoInicial || "")}</textarea></div>
      <div class="campo"><label for="sy_nome">Nome deste aparelho</label><input id="sy_nome" value="${esc(ler().nome || nomePadrao())}" maxlength="40"></div>
      ${dados ? `<h3 class="h4">Este aparelho já tem dados</h3>
        <label class="chk-linha"><input type="radio" name="sy_modo" value="juntar" checked> <span><b>Juntar</b>: ficam os dados deste aparelho e os da conta.</span></label>
        <label class="chk-linha"><input type="radio" name="sy_modo" value="conta"> <span><b>Usar só os da conta</b>: os dados deste aparelho são substituídos. Faça um backup antes.</span></label>` : ""}`,
    "Entrar", (mm) => {
      const cod = mm.querySelector("#sy_cod").value;
      if (!lerCodigo(cod)) throw new Error("Código inválido. Confira se copiou inteiro (começa com MCASA1.).");
      const modoEl = mm.querySelector("input[name=sy_modo]:checked");
      pararLeitor();
      return entrar(cod, modoEl ? modoEl.value : "juntar", mm.querySelector("#sy_nome").value.trim()).then(() => {
        if (global.App) global.App.desenhar(true);
        UI.aviso("Pronto! Este aparelho agora sincroniza com a sua conta.");
      }).catch((e) => { limparSeFalhou(); throw e; });
    }, { largo: true, ocupado: "Entrando…" });
    const cam = m.querySelector("#syCam"), err = m.querySelector("[data-erro]");
    m.querySelector("#sy_ler").onclick = () => {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { err.textContent = "Este navegador não deixa usar a câmera aqui. Cole o código."; return; }
      cam.hidden = false; err.textContent = "";
      lerQR(cam.querySelector("video"), (txt) => { cam.hidden = true; m.querySelector("#sy_cod").value = codigoDe(lerCodigo(txt)); UI.aviso("QR code lido"); })
        .catch(() => { cam.hidden = true; err.textContent = "Não consegui abrir a câmera. Libere o acesso à câmera ou cole o código."; });
    };
    // Fechar a janela desliga a câmera.
    document.addEventListener("modal-fechado", pararLeitor, { once: true });
  }
  function limparSeFalhou() { const s = ler(); if (s.t && !s.ultimo) limparLocal(); }
  // Veio pelo link do QR code (#sync=…): abre "Entrar com código" já preenchido.
  function abrirComCodigo(cod) {
    if (conectado()) { UI.aviso("Este aparelho já sincroniza com uma conta."); return; }
    if (!lerCodigo(cod)) { UI.aviso("⚠️ Link de sincronização inválido"); return; }
    abrirEntrar(codigoDe(lerCodigo(cod)));
  }

  const ACOES = {
    criar: abrirCriar,
    entrar: () => abrirEntrar(),
    agora: () => sincronizar({ agora: true, forcarEnvio: true }).then(() => { if (st.estado === "ok") UI.aviso("✅ Sincronizado"); }),
    codigo: () => mostrarCodigo(false),
    renomear: () => janela("Nome deste aparelho", `<div class="campo"><label for="sy_nome">Nome</label><input id="sy_nome" value="${esc(ler().nome || nomePadrao())}" maxlength="40"></div>`, "Salvar", (m) => {
      const s = ler(); s.nome = m.querySelector("#sy_nome").value.trim() || nomePadrao(); gravar(s);
      return sincronizar({ agora: true, forcarEnvio: true });
    }),
    remover: (el) => {
      const id = el.dataset.id, ap = (st.aparelhos || {})[id] || {};
      janela(`Remover "${ap.nome || "aparelho"}"`, `<p>O aparelho deixa de sincronizar na próxima vez que abrir o app.</p>
        <label class="chk-linha"><input type="checkbox" id="sy_apagar"> <span><b>Apagar os dados dele também.</b> Use se o aparelho foi perdido ou roubado.</span></label>
        <p class="nota">Se ele foi roubado, use também <b>Trocar código</b> em "Mais opções": aí ele perde o acesso mesmo que nunca mais abra o app.</p>`, "Remover", (m) => {
        const apagar = m.querySelector("#sy_apagar").checked;
        return alterarNuvem((n) => { n.aparelhos = n.aparelhos || {}; n.aparelhos[id] = Object.assign({}, n.aparelhos[id], { removido: true, apagar, removidoEm: new Date().toISOString() }); })
          .then(() => { atualizarCartao(); UI.aviso("Aparelho removido"); });
      }, { perigo: true });
    },
    sair: () => janela("Desconectar este aparelho", `<p>Os dados continuam neste aparelho, mas param de sincronizar. Os outros aparelhos não são afetados.</p>`, "Desconectar", () =>
      desconectar().then(() => { if (global.App) global.App.desenhar(true); UI.aviso("Este aparelho não sincroniza mais"); }), { perigo: true }),
    token: () => janela("Atualizar chave do GitHub", `<p style="margin-top:0">Crie uma chave nova (<a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener noreferrer">abrir</a>) com acesso ao repositório <code>${esc(ler().r)}</code> e <b>Contents: Read and write</b>. Os outros aparelhos recebem a chave nova sozinhos na próxima sincronização, desde que a antiga ainda não tenha vencido.</p>
      <div class="campo"><label for="sy_token">Chave nova</label><input id="sy_token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_…"></div>`, "Atualizar", (m) => {
      const t = m.querySelector("#sy_token").value.trim();
      if (!/^(github_pat_|ghp_)/.test(t)) throw new Error("Cole a chave inteira: ela começa com github_pat_.");
      return atualizarToken(t).then(() => { if (st.estado === "erro") throw new Error(st.msg); UI.aviso("Chave atualizada"); });
    }, { largo: true }),
    trocar: () => janela("Trocar código", `<p>Cria um código novo e encerra o antigo. <b>Todos os outros aparelhos</b> param de sincronizar e precisam ler o código novo. Use quando um aparelho for perdido ou roubado.</p>
      <p class="nota">Para garantir, apague também a chave antiga no GitHub (<a href="https://github.com/settings/personal-access-tokens" target="_blank" rel="noopener noreferrer">abrir</a>), crie outra e cole abaixo. Os anexos serão enviados de novo, já com o código novo.</p>
      <div class="campo"><label for="sy_token">Chave nova do GitHub (recomendado)</label><input id="sy_token" type="password" autocomplete="off" spellcheck="false" placeholder="github_pat_… (opcional)"></div>`, "Trocar código", (m) => {
      const t = m.querySelector("#sy_token").value.trim();
      return trocarCodigo(t || null).then(() => { UI.fechar(); setTimeout(() => mostrarCodigo(true, "Código novo criado. Leia este QR code em cada aparelho que deve continuar sincronizando."), 50); return false; });
    }, { largo: true, perigo: true })
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-sync]");
    if (b && ACOES[b.dataset.sync]) { e.preventDefault(); ACOES[b.dataset.sync](b); }
    if (e.target.closest("#btnSync")) { location.hash = "#ajustes"; setTimeout(() => { const c = document.getElementById("cardSync"); if (c) c.scrollIntoView({ behavior: "smooth", block: "start" }); }, 80); }
  });

  /* ---------------- quando sincronizar ---------------- */
  document.addEventListener("dados-salvos", () => { if (!aplicando && conectado()) agendar(4000); });
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible" || !conectado()) return;
    const s = ler();
    if (!s.ultimo || Date.now() - new Date(s.ultimo).getTime() > 30000) agendar(600);
  });
  global.addEventListener("online", () => agendar(800));
  setInterval(() => { if (document.visibilityState === "visible" && conectado()) sincronizar(); }, 90000);
  document.addEventListener("DOMContentLoaded", () => { atualizarSelo(); if (conectado()) agendar(1200); });

  global.Sync = { conectado, sincronizar, cartao, atualizarCartao, abrirEntrar, abrirComCodigo, desconectar, estado: st, ler,
    // para os testes
    _t: { juntar, juntarDados, codigoDe, lerCodigo, cifrar, decifrar, cifrarBytes, decifrarBytes, paraNuvem, igual } };
})(window);
