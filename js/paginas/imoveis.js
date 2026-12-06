/* Imóveis: cadastro, ficha com fotos e vídeos, prós e contras, histórico e comparação. */
(function () {
  "use strict";
  const { regras, encargos, num, brl, brl0, pct, esc, campo, selecao, card, kpi, kv, alertas, modal, aviso } = window.UI;
  const C = window.Calc;
  const TIPO = { apto: "🏢 Apartamento", casa: "🏡 Casa" };
  const SIT = { novo: "Novo, pronto", usado: "Usado", planta: "Na planta" };
  const STATUS = {
    analise: ["🔍", "Em análise"], visita: ["📅", "Visita marcada"], favorito: ["⭐", "Favorito"],
    proposta: ["📨", "Proposta feita"], comprado: ["🔑", "Comprado"], descartado: ["❌", "Descartado"]
  };
  const CAMPOS = { preco: "Preço", avaliacao: "Avaliação do banco", condominio: "Condomínio", iptu: "IPTU", area: "Área", endereco: "Endereço" };

  let aberto = null;          // id do imóvel com a ficha aberta
  let verDescartados = false;
  let urls = [];              // object URLs para liberar ao redesenhar

  const statusTxt = (im) => { const s = STATUS[im.status] || STATUS.analise; return s[0] + " " + s[1]; };
  const estrelas = (n) => "★".repeat(n || 0) + "☆".repeat(5 - (n || 0));
  const dataTxt = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  const horaTxt = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
  const urlSegura = (u) => { try { const x = new URL(/^https?:\/\//i.test(u) ? u : "https://" + u); return /^https?:$/.test(x.protocol) ? x.href : ""; } catch (e) { return ""; } };
  const construtora = (im) => Loja.e.construtoras.find((c) => c.id === im.construtoraId);

  function registrar(im, texto, tipo = "auto") {
    (im.historico = im.historico || []).push({ d: new Date().toISOString(), t: texto, tipo });
  }

  function numeros(im) {
    const R = regras(), p = Loja.e.perfil, s = Loja.e.sim;
    const preco = num(im.preco), area = num(im.area);
    const fin = Math.max(0, Math.min(preco * R.cotaPadrao, preco - num(p.dinheiro) - num(p.fgts)));
    const taxa = num(s.taxa) > 0 ? num(s.taxa) / 100 : C.taxaSugerida(num(p.renda), p.cotista, p.norte, R);
    const E = encargos(num(p.idade));
    const t1 = fin ? C.tabelaBanco({ sistema: "SAC", valor: fin, anual: taxa, meses: C.prazoMaximo(num(p.idade), R), trAnual: E.tr, mip: E.mip, dfi: E.dfi, valorImovel: num(im.avaliacao) || preco, taxaAdm: E.taxaAdm }) : null;
    const parcela = t1 && t1.linhas.length ? t1.linhas[0].parcela : 0;
    const mensal = parcela + num(im.condominio) + num(im.iptu) / 12;
    return { preco, area, m2: area ? preco / area : 0, fin, parcela, mensal };
  }

  function formulario(im, aoFim) {
    const novo = !im;
    const d = im ? { ...im } : { tipo: "apto", situacao: "novo", vendedor: "pj", status: "analise" };
    const c = (id, rotulo, extra = {}) => campo({ id, rotulo, valor: d[id] ?? "", ...extra });
    const ops = [["", "— não informada —"], ...Loja.e.construtoras.map((x) => [x.id, x.nome])];
    const m = modal(novo ? "🏠 Novo imóvel" : "✏️ Editar imóvel", `
      ${c("nome", "Apelido do imóvel", { modo: "text", dica: "ex.: Apto Vila Nova, 2 quartos" })}
      <div class="par">${selecao({ id: "tipo", rotulo: "Tipo", valor: d.tipo, opcoes: Object.entries(TIPO) })}${selecao({ id: "situacao", rotulo: "Situação", valor: d.situacao, opcoes: Object.entries(SIT) })}</div>
      <div class="par">${selecao({ id: "status", rotulo: "Status", valor: d.status || "analise", opcoes: Object.entries(STATUS).map(([k, [e, t]]) => [k, e + " " + t]) })}
        ${selecao({ id: "estrelas", rotulo: "Minha nota", valor: d.estrelas || "", opcoes: [["", "Sem nota"], ...[5, 4, 3, 2, 1].map((n) => [n, estrelas(n)])] })}</div>
      <div class="par">${selecao({ id: "vendedor", rotulo: "Quem vende", valor: d.vendedor, opcoes: [["pj", "Construtora ou empresa"], ["pf", "Pessoa física"]] })}
        ${selecao({ id: "construtoraId", rotulo: "Construtora", valor: d.construtoraId || "", opcoes: ops })}</div>
      ${c("endereco", "Endereço", { modo: "text" })}
      <div class="par">${c("preco", "Preço (R$)")}${c("avaliacao", "Avaliação do banco (R$)")}</div>
      <div class="par3">${c("area", "Área (m²)")}${c("quartos", "Quartos", { modo: "numeric" })}${c("vagas", "Vagas", { modo: "numeric" })}</div>
      <div class="par">${c("condominio", "Condomínio/mês (R$)")}${c("iptu", "IPTU por ano (R$)")}</div>
      <div class="par">${c("matricula", "Matrícula e cartório", { modo: "text" })}${c("contato", "Corretor e CRECI", { modo: "text" })}</div>
      <div class="par">${c("anuncio", "Link do anúncio", { modo: "url", dica: "https://..." })}${c("videoLink", "Link de vídeo (YouTube, Drive...)", { modo: "url", dica: "https://..." })}</div>
      <div class="campo"><label for="nota">Anotações</label><textarea id="nota" data-k="nota">${esc(d.nota)}</textarea></div>
      ${Loja.e.construtoras.length ? "" : `<p class="nota">💡 Cadastre a construtora na guia Construtoras para investigar o histórico dela.</p>`}`, {
      aoSalvar(el) {
        el.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        d.estrelas = num(d.estrelas) || 0;
        if (!d.nome) { aviso("Dê um apelido ao imóvel"); el.querySelector("#nome").focus(); return false; }
        if (novo) {
          d.id = Loja.novoId(); d.criado = new Date().toISOString(); d.pros = []; d.contras = []; d.historico = [];
          registrar(d, "🆕 Imóvel cadastrado" + (d.preco ? " por " + brl0(num(d.preco)) : ""));
          Loja.e.imoveis.push(d);
        } else {
          Object.entries(CAMPOS).forEach(([k, nome]) => {
            if ((im[k] || "") !== (d[k] || "")) registrar(im, `✏️ ${nome}: ${fmtCampo(k, im[k])} → ${fmtCampo(k, d[k])}`);
          });
          if ((im.status || "analise") !== d.status) registrar(im, `🔄 Status: ${statusTxt(im)} → ${statusTxt(d)}`);
          if ((im.estrelas || 0) !== d.estrelas) registrar(im, `⭐ Nota: ${estrelas(d.estrelas)}`);
          const { historico, pros, contras, criado } = im;
          Object.assign(im, d, { historico, pros, contras, criado });
        }
        Loja.salvar(); aoFim();
      }
    });
    m.classList.add("largo");
  }
  // Cabe no bolso? Custo mensal (1ª parcela + condomínio + IPTU/12) contra a parcela máxima do perfil.
  function bolso(n) {
    const cap = window.Paginas.inicio.capacidade();
    if (!cap.renda || !n.preco || !n.mensal) return "";
    const r = n.mensal / cap.parcela;
    const [cls, txt] = r <= 0.85 ? ["cabe", "✓ Cabe no bolso"] : r <= 1 ? ["justo", "No limite do bolso"] : ["nao", "Acima do bolso"];
    return `<span class="selo-bolso ${cls}" title="Parcela máxima pelo perfil: ${brl(cap.parcela)}">${txt} · ${brl0(n.mensal)}/mês</span>`;
  }
  const fmtCampo = (k, v) => (!v ? "vazio" : ["preco", "avaliacao", "condominio", "iptu"].includes(k) ? brl0(num(v)) : k === "area" ? v + " m²" : v);

  /* ---------- lista e comparação ---------- */
  function lista(raiz, redesenhar) {
    const todos = Loja.e.imoveis;
    const ativos = todos.filter((im) => verDescartados || im.status !== "descartado");
    const descartados = todos.length - todos.filter((im) => im.status !== "descartado").length;
    const cartoes = ativos.map((im) => {
      const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id), ct = construtora(im);
      const ctAlerta = ct ? (ct.fatos || []).filter((f) => f.tipo === "neg").length : 0;
      return `<div class="c4"><article class="cartao-item ${im.status === "descartado" ? "descartado" : ""} ${im.status === "favorito" ? "favorito" : ""}">
        <button class="capa" data-ac="abrir" data-id="${im.id}" data-capa="${im.id}" aria-label="Abrir ficha de ${esc(im.nome)}"><span>${im.tipo === "casa" ? "🏡" : "🏢"}</span></button>
        <div class="linha1"><div><div class="nome">${esc(im.nome)}</div><div class="tipo">${esc(TIPO[im.tipo] || "Imóvel")} · ${esc(SIT[im.situacao] || "")}</div></div>
          <span class="selo-tag selo-cat">${esc(statusTxt(im))}</span></div>
        <div class="saldo">${n.preco ? brl0(n.preco) : "Sem preço"}</div>${bolso(n)}
        ${im.estrelas ? `<div class="estrelas" aria-label="Nota ${im.estrelas} de 5">${estrelas(im.estrelas)}</div>` : ""}
        <div class="rodape">📍 ${esc(im.endereco || "Endereço não informado")}</div>
        <div class="mini">${[n.m2 ? brl0(n.m2) + "/m²" : "", n.area ? "📐 " + im.area + " m²" : "", im.quartos ? "🛏️ " + im.quartos : "", im.vagas ? "🚗 " + im.vagas : "",
          (im.pros || []).length ? "✅ " + im.pros.length : "", (im.contras || []).length ? "⚠️ " + im.contras.length : ""].filter(Boolean).map((t) => `<span class="selo-tag selo-cat">${esc(t)}</span>`).join("")}
          ${ck.problemas ? `<span class="selo-tag selo-atrasado">🚩 ${ck.problemas} problema(s)</span>` : ""}
          ${ctAlerta ? `<span class="selo-tag selo-atrasado">🏢 ${ctAlerta} alerta(s) da construtora</span>` : ""}</div>
        <div class="progresso fina"><i style="width:${ck.total ? (ck.ok / ck.total) * 100 : 0}%"></i></div>
        <div class="progresso-legenda"><span>Checklist</span><span>${ck.ok} de ${ck.total}</span></div>
        <div class="botoes"><button class="btn pequeno primario" data-ac="abrir" data-id="${im.id}">📂 Abrir ficha</button>
          <button class="btn pequeno" data-ac="checar" data-id="${im.id}">✅ Checklist</button>
          <button class="btn pequeno" data-ac="simular" data-id="${im.id}">🧮 Simular</button></div></article></div>`;
    }).join("");

    raiz.innerHTML = `<div class="barra"><p>Cadastre cada casa ou apartamento que visitar: fotos, vídeos, prós, contras e histórico ficam salvos neste aparelho.</p>
        <div class="botoes">${descartados ? `<button class="btn" id="verDesc">${verDescartados ? "🙈 Ocultar" : "👁️ Mostrar"} descartados (${descartados})</button>` : ""}<button class="btn primario" id="novo">➕ Novo imóvel</button></div></div>
      ${ativos.length ? `<div class="grid">${cartoes}</div>` : card("🏠 Nenhum imóvel aqui", `<div class="empty">Toque em <b>➕ Novo imóvel</b> para começar a comparar.</div>`)}
      ${ativos.length > 1 ? comparacao(ativos) : ""}
      ${historicoGeral(todos)}`;
    raiz.querySelector("#novo").onclick = () => formulario(null, redesenhar);
    const vd = raiz.querySelector("#verDesc");
    if (vd) vd.onclick = () => { verDescartados = !verDescartados; redesenhar(); };
    acoesComuns(raiz, redesenhar);
    // capas: primeira foto de cada imóvel
    ativos.forEach((im) => window.Midia.listar(im.id, "").then((l) => {
      const f = l.find((x) => x.tipo === "foto"), el = raiz.querySelector(`[data-capa="${im.id}"]`);
      if (!f || !el) return;
      const u = URL.createObjectURL(f.blob); urls.push(u);
      el.style.backgroundImage = `url("${u}")`; el.classList.add("com-foto");
      const qtd = l.length; el.insertAdjacentHTML("beforeend", `<em>📷 ${qtd}</em>`);
    }));
  }

  function comparacao(l) {
    const dados = l.map((im) => ({ im, n: numeros(im), ck: window.Paginas.checklist.resumo(im.id), ct: construtora(im) }));
    const melhor = (f, menor = true) => {
      const v = dados.map(f).filter((x) => x > 0);
      return v.length > 1 ? (menor ? Math.min(...v) : Math.max(...v)) : null;
    };
    const mPreco = melhor((x) => x.n.preco), mM2 = melhor((x) => x.n.m2), mMensal = melhor((x) => x.n.mensal),
      mArea = melhor((x) => x.n.area, false), mNota = melhor((x) => x.im.estrelas, false),
      mCk = melhor((x) => (x.ck.total ? x.ck.ok / x.ck.total : 0), false);
    const top = (v, m, txt) => (m !== null && v === m ? "🏆 " : "") + txt;
    const linhas = [
      ["Status", (x) => statusTxt(x.im)],
      ["Nota", (x) => top(x.im.estrelas, mNota, x.im.estrelas ? estrelas(x.im.estrelas) : "—")],
      ["Preço", (x) => top(x.n.preco, mPreco, x.n.preco ? brl0(x.n.preco) : "—")],
      ["Área", (x) => top(x.n.area, mArea, x.n.area ? x.im.area + " m²" : "—")],
      ["R$/m²", (x) => top(x.n.m2, mM2, x.n.m2 ? brl0(x.n.m2) : "—")],
      ["Quartos · vagas", (x) => `${x.im.quartos || "—"} · ${x.im.vagas || "—"}`],
      ["Valor a financiar", (x) => brl0(x.n.fin)],
      ["1ª parcela (SAC)", (x) => brl(x.n.parcela)],
      ["Custo mensal", (x) => top(x.n.mensal, mMensal, brl(x.n.mensal))],
      ["Checklist", (x) => top(x.ck.total ? x.ck.ok / x.ck.total : 0, mCk, pct(x.ck.total ? x.ck.ok / x.ck.total : 0, 0)) + (x.ck.problemas ? ` · 🚩 ${x.ck.problemas}` : "")],
      ["✅ Pontos positivos", (x) => (x.im.pros || []).join(" · ") || "—"],
      ["⚠️ Pontos de atenção", (x) => (x.im.contras || []).join(" · ") || "—"],
      ["🏢 Construtora", (x) => x.ct ? `${x.ct.nome} (✅ ${(x.ct.fatos || []).filter((f) => f.tipo === "pos").length} · ⚠️ ${(x.ct.fatos || []).filter((f) => f.tipo === "neg").length})` : "—"]
    ];
    return card("⚖️ Comparação lado a lado", `<div class="tabela-scroll"><table class="comparar"><thead><tr><th></th>${dados.map((x) => `<th>${esc(x.im.nome)}</th>`).join("")}</tr></thead><tbody>
      ${linhas.map(([rot, f]) => `<tr><th scope="row">${esc(rot)}</th>${dados.map((x) => `<td>${esc(f(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
      { sub: "🏆 = melhor em cada critério. Custo mensal = parcela + condomínio + IPTU/12, com a entrada e o FGTS do seu perfil", pad: false });
  }

  function historicoGeral(l) {
    const ev = l.flatMap((im) => (im.historico || []).map((h) => ({ ...h, nome: im.nome }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 25);
    if (!ev.length) return "";
    return `<div class="espaco"></div>` + card("📜 Histórico de todos os imóveis", `<ol class="linha-tempo">${ev.map((h) =>
      `<li class="${h.tipo === "manual" ? "manual" : ""}"><time>${esc(horaTxt(h.d))}</time><b>${esc(h.nome)}</b><span>${esc(h.t)}</span></li>`).join("")}</ol>`, { sub: "Últimos 25 registros" });
  }

  /* ---------- ficha do imóvel ---------- */
  function ficha(raiz, im, redesenhar) {
    const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id), ct = construtora(im);
    const anuncio = urlSegura(im.anuncio || ""), video = urlSegura(im.videoLink || "");
    const listaPC = (k, vazio) => (im[k] || []).length
      ? (im[k]).map((t, i) => `<li><span>${esc(t)}</span><button class="x" data-rm="${k}" data-i="${i}" aria-label="Remover">✕</button></li>`).join("")
      : `<li class="vazio">${vazio}</li>`;
    const hist = (im.historico || []).slice().reverse();
    raiz.innerHTML = `<div class="barra"><button class="btn" id="voltar">← Voltar aos imóveis</button>
        <div class="botoes"><button class="btn" data-ac="editar" data-id="${im.id}">✏️ Editar</button><button class="btn" data-ac="checar" data-id="${im.id}">✅ Checklist</button>
          <button class="btn" data-ac="simular" data-id="${im.id}">🧮 Simular</button><button class="btn perigo" data-ac="excluir" data-id="${im.id}">🗑️ Excluir</button></div></div>
      <div class="ficha-topo"><div><h2>${im.tipo === "casa" ? "🏡" : "🏢"} ${esc(im.nome)}</h2>
        <p class="dim">${esc(SIT[im.situacao] || "")} · 📍 ${esc(im.endereco || "endereço não informado")}${im.criado ? " · cadastrado em " + esc(dataTxt(im.criado)) : ""}</p></div>
        <div class="ficha-selos"><span class="selo-tag selo-cat">${esc(statusTxt(im))}</span>${im.estrelas ? `<span class="estrelas">${estrelas(im.estrelas)}</span>` : ""}</div></div>
      <div class="kpi-row">
        ${kpi({ rotulo: "💰 Preço", valor: n.preco ? brl0(n.preco) : "—", sub: n.m2 ? brl0(n.m2) + " por m²" : "Informe a área" })}
        ${kpi({ rotulo: "📅 Custo mensal", valor: brl(n.mensal), sub: "Parcela SAC + condomínio + IPTU" })}
        ${kpi({ rotulo: "✅ Checklist", valor: `${ck.ok} de ${ck.total}`, sub: ck.problemas ? "🚩 " + ck.problemas + " problema(s)" : "Nenhum problema", fracao: ck.total ? ck.ok / ck.total : 0, cor: ck.problemas ? "var(--down)" : "var(--up)" })}
      </div>
      <div class="grid"><div class="c8">${card("📷 Fotos e vídeos", `<div class="galeria" id="galeria"><div class="empty">Carregando…</div></div>
          <div class="botoes pad-t"><label class="btn primario">📷 Adicionar fotos<input type="file" accept="image/*" multiple hidden data-up></label>
            <label class="btn">🎬 Adicionar vídeo<input type="file" accept="video/*" hidden data-up></label>
            ${video ? `<a class="btn" href="${esc(video)}" target="_blank" rel="noopener noreferrer">▶️ Abrir vídeo do link</a>` : ""}
            ${anuncio ? `<a class="btn" href="${esc(anuncio)}" target="_blank" rel="noopener noreferrer">🔗 Ver anúncio</a>` : ""}</div>
          <p class="nota">Ficam salvos só neste aparelho e não entram no backup. Fotos são reduzidas automaticamente; vídeos até 300 MB.</p>`)}</div>
        <div class="c4">${card("📋 Dados", kv([
          ["Tipo", TIPO[im.tipo] || "—"], ["Área", im.area ? im.area + " m²" : "—"], ["Quartos · vagas", `${im.quartos || "—"} · ${im.vagas || "—"}`],
          ["Avaliação do banco", im.avaliacao ? brl0(num(im.avaliacao)) : "—"], ["Condomínio", im.condominio ? brl(num(im.condominio)) : "—"],
          ["IPTU/ano", im.iptu ? brl(num(im.iptu)) : "—"], ["Valor a financiar", brl0(n.fin)], ["1ª parcela SAC", brl(n.parcela)],
          ["Matrícula", im.matricula || "—"], ["Corretor", im.contato || "—"]]) + (im.nota ? `<p class="nota">📝 ${esc(im.nota)}</p>` : ""))}
          <div class="espaco"></div>
          ${card("🏢 Construtora", ct ? `<b>${esc(ct.nome)}</b>${construtoraResumo(ct)}<p class="mais"><a href="#construtoras" data-ct="${ct.id}">Ver investigação completa →</a></p>`
            : `<div class="empty">Nenhuma construtora ligada.<br><a href="#construtoras">Cadastre e investigue →</a></div>`)}</div></div>
      <div class="grid"><div class="c6">${card("✅ Pontos positivos", `<ul class="pc pos">${listaPC("pros", "Ex.: perto do metrô, sol da manhã, condomínio barato")}</ul>
          <form class="add-linha" data-add="pros"><input placeholder="Adicionar ponto positivo" aria-label="Novo ponto positivo" maxlength="200"><button class="btn primario">➕</button></form>`, { sub: `${(im.pros || []).length} anotado(s)` })}</div>
        <div class="c6">${card("⚠️ Pontos de atenção", `<ul class="pc neg">${listaPC("contras", "Ex.: rua barulhenta, sem elevador, infiltração no banheiro")}</ul>
          <form class="add-linha" data-add="contras"><input placeholder="Adicionar ponto de atenção" aria-label="Novo ponto de atenção" maxlength="200"><button class="btn primario">➕</button></form>`, { sub: `${(im.contras || []).length} anotado(s)` })}</div></div>
      ${card("📜 Histórico deste imóvel", `<form class="add-linha" data-hist><input placeholder="Registrar visita, conversa, proposta, preço negociado…" aria-label="Novo registro" maxlength="300"><button class="btn primario">📝 Registrar</button></form>
        <ol class="linha-tempo">${hist.length ? hist.map((h) => `<li class="${h.tipo === "manual" ? "manual" : ""}"><time>${esc(horaTxt(h.d))}</time><span>${esc(h.t)}</span></li>`).join("") : `<li class="vazio">Nada registrado ainda.</li>`}</ol>`,
        { sub: "Mudanças de preço e status entram sozinhas" })}`;

    raiz.querySelector("#voltar").onclick = () => { aberto = null; redesenhar(); };
    acoesComuns(raiz, redesenhar);
    const ctLink = raiz.querySelector("[data-ct]");
    if (ctLink) ctLink.onclick = () => window.Paginas.construtoras.abrir(ctLink.dataset.ct);
    raiz.querySelectorAll("[data-add]").forEach((f) => f.addEventListener("submit", (e) => {
      e.preventDefault();
      const v = f.querySelector("input").value.trim(); if (!v) return;
      const k = f.dataset.add; (im[k] = im[k] || []).push(v);
      registrar(im, (k === "pros" ? "✅ Ponto positivo: " : "⚠️ Ponto de atenção: ") + v);
      Loja.salvar(); redesenhar();
      const novo = raiz.querySelector(`[data-add="${k}"] input`); if (novo) novo.focus();
    }));
    raiz.querySelectorAll("[data-rm]").forEach((b) => (b.onclick = () => { im[b.dataset.rm].splice(+b.dataset.i, 1); Loja.salvar(); redesenhar(); }));
    raiz.querySelector("[data-hist]").addEventListener("submit", (e) => {
      e.preventDefault();
      const v = e.target.querySelector("input").value.trim(); if (!v) return;
      registrar(im, "📝 " + v, "manual"); Loja.salvar(); redesenhar();
    });
    raiz.querySelectorAll("[data-up]").forEach((inp) => inp.addEventListener("change", async () => {
      const arqs = [...inp.files]; inp.value = "";
      if (!arqs.length) return;
      aviso(`⏳ Salvando ${arqs.length} arquivo(s)…`);
      let ok = 0, fotos = 0, videos = 0;
      for (const a of arqs) {
        try { const m = await window.Midia.adicionar(im.id, a); ok++; m.tipo === "video" ? videos++ : fotos++; }
        catch (err) { aviso("⚠️ " + (err && err.message && err.message.length < 90 ? err.message : "Não foi possível salvar: espaço do navegador cheio?")); }
      }
      if (ok) {
        registrar(im, `📷 Adicionado(s): ${[fotos ? fotos + " foto(s)" : "", videos ? videos + " vídeo(s)" : ""].filter(Boolean).join(" e ")}`);
        Loja.salvar(); aviso(`✅ ${ok} arquivo(s) salvo(s)`); redesenhar();
      }
    }));
    galeria(raiz, im, redesenhar);
  }

  function galeria(raiz, im, redesenhar) {
    window.Midia.listar(im.id, "").then((l) => {
      const g = raiz.querySelector("#galeria"); if (!g) return;
      if (!l.length) { g.innerHTML = `<div class="empty">📷 Nenhuma foto ou vídeo ainda.<br>Fotografe fachada, cômodos, defeitos e a vista da janela.</div>`; return; }
      g.innerHTML = l.map((m) => {
        const u = URL.createObjectURL(m.blob); urls.push(u);
        return `<figure class="midia"><button class="ver" data-ver="${m.id}" aria-label="Ampliar">${m.tipo === "video" ? `<video src="${u}" preload="metadata" muted playsinline></video><span class="play">▶️</span>` : `<img src="${u}" alt="Foto de ${esc(im.nome)}" loading="lazy">`}</button>
          <button class="x" data-del="${m.id}" aria-label="Apagar">✕</button></figure>`;
      }).join("");
      g.querySelectorAll("[data-ver]").forEach((b) => (b.onclick = () => {
        const m = l.find((x) => x.id === b.dataset.ver), u = URL.createObjectURL(m.blob); urls.push(u);
        const el = modal(m.tipo === "video" ? "🎬 Vídeo" : "📷 Foto", m.tipo === "video" ? `<video class="midia-grande" src="${u}" controls playsinline autoplay></video>` : `<img class="midia-grande" src="${u}" alt="Foto de ${esc(im.nome)}">`
          + `<p class="nota">${esc(horaTxt(m.data))}</p>`, { ok: "Fechar", soFechar: true });
        el.classList.add("largo");
      }));
      g.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => modal("Apagar arquivo", "<p>Apagar esta foto ou vídeo do aparelho? Não dá para desfazer.</p>", {
        ok: "Apagar", perigo: true, aoSalvar() { window.Midia.apagar(b.dataset.del).then(() => { registrar(im, "🗑️ Foto ou vídeo apagado"); Loja.salvar(); redesenhar(); }); }
      })));
    });
  }

  function construtoraResumo(ct) {
    const f = ct.fatos || [], pos = f.filter((x) => x.tipo === "pos").length, neg = f.filter((x) => x.tipo === "neg").length;
    return `<div class="mini pad-t"><span class="selo-tag selo-ok">✅ ${pos} positivo(s)</span><span class="selo-tag selo-atrasado">⚠️ ${neg} preocupação(ões)</span></div>`;
  }

  function acoesComuns(raiz, redesenhar) {
    raiz.querySelectorAll("[data-ac]").forEach((b) => b.addEventListener("click", () => {
      const im = Loja.e.imoveis.find((i) => i.id === b.dataset.id);
      if (!im) return;
      const ac = b.dataset.ac;
      if (ac === "abrir") { aberto = im.id; redesenhar(); window.scrollTo(0, 0); }
      if (ac === "editar") formulario(im, redesenhar);
      if (ac === "checar") { window.App.escolher(im.id); location.hash = "#checklist"; }
      if (ac === "simular") {
        Object.assign(Loja.e.sim, { tipo: im.tipo, situacao: im.situacao, preco: im.preco || "", entrada: Loja.e.perfil.dinheiro, fgts: Loja.e.perfil.fgts });
        Loja.salvar(); location.hash = "#simulador";
      }
      if (ac === "excluir") modal("Excluir imóvel", `<p>Excluir <b>${esc(im.nome)}</b>, com fotos, vídeos, histórico, checklist, documentos e contrato? Não dá para desfazer.</p><p class="nota">💡 Para manter no histórico, mude o status para ❌ Descartado.</p>`, {
        ok: "Excluir", perigo: true,
        aoSalvar() {
          Loja.e.imoveis = Loja.e.imoveis.filter((i) => i.id !== im.id);
          delete Loja.e.checks[im.id]; delete Loja.e.docs[im.id]; delete Loja.e.contrato[im.id];
          window.Midia.apagarDoImovel(im.id).catch(() => {});
          aberto = null; window.App.escolher("geral"); Loja.salvar(); redesenhar();
        }
      });
    }));
  }

  window.Paginas.imoveis = {
    titulo: "🏠 Imóveis",
    numeros, TIPO, SIT, urlSegura,
    abrir(id) { aberto = id; },
    montar(raiz) {
      // Vindo do mapa: abre direto a ficha do imóvel escolhido.
      try { const id = sessionStorage.getItem("mc-abrir-imovel"); if (id) { aberto = id; sessionStorage.removeItem("mc-abrir-imovel"); } } catch (e) { /* ignora */ }
      const desenhar = () => {
        urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
        const y = window.scrollY;
        const im = aberto && Loja.e.imoveis.find((i) => i.id === aberto);
        if (im) ficha(raiz, im, desenhar); else { aberto = null; lista(raiz, desenhar); }
        window.scrollTo(0, y);
      };
      desenhar();
    }
  };
})();
