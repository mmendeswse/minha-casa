/* Construtoras: site, CNPJ, investigação guiada e fatos encontrados (positivos e preocupações). */
(function () {
  "use strict";
  const { esc, card, kpi, alertas, modal, aviso, copiar, campo } = window.UI;
  const D = window.Dados;
  const TIPOS = { pos: ["✅", "Ponto positivo"], neg: ["⚠️", "Preocupação"], info: ["ℹ️", "Informação"] };
  let aberta = null;

  const enc = encodeURIComponent;
  const digitos = (v) => String(v || "").replace(/\D/g, "");
  const urlSegura = (u) => window.Paginas.imoveis.urlSegura(u);
  const dominio = (u) => { try { return new URL(urlSegura(u)).hostname.replace(/^www\./, ""); } catch (e) { return ""; } };
  const dataTxt = (iso) => new Date(iso).toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" });
  const cnpjTxt = (v) => { const d = digitos(v); return d.length === 14 ? d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, "$1.$2.$3/$4-$5") : v || ""; };

  function links(ct) {
    const nome = ct.nome, q = `"${nome}"`, dom = dominio(ct.site), cnpj = digitos(ct.cnpj);
    const g = (t) => "https://www.google.com/search?q=" + enc(t);
    const l = [
      ["🌐", "Site da construtora", urlSegura(ct.site), "Tem CNPJ, endereço e obras entregues?"],
      ["📣", "Reclame Aqui", "https://www.reclameaqui.com.br/busca/?q=" + enc(nome), "Nota, índice de solução e problemas repetidos"],
      ["🏛️", "Consumidor.gov.br", "https://www.consumidor.gov.br/", "Busque a empresa e veja o índice de solução"],
      ["⚖️", "Processos (Jusbrasil)", "https://www.jusbrasil.com.br/busca?q=" + enc(cnpj ? cnpjTxt(cnpj) : nome), "Atraso de obra, vício construtivo, distrato"],
      ["🆘", "Recuperação judicial ou falência", g(`${q} "recuperação judicial" OR falência`), "O maior risco de obra parada"],
      ["📰", "Notícias", "https://news.google.com/search?q=" + enc(nome + " construtora") + "&hl=pt-BR&gl=BR&ceid=BR:pt-419", "Atraso, obra parada, interdição, Procon"],
      ["🔎", "Reclamações na web", g(`${q} construtora atraso OR reclamação OR infiltração OR processo`), "Fóruns, grupos e matérias"],
      ["🏘️", "Obras e avaliações no Google Maps", "https://www.google.com/maps/search/" + enc(nome + " construtora"), "Notas e comentários de moradores"],
      ["🏅", "Certificação PBQP-H", g(`${q} PBQP-H`), "Exigido em obras do programa habitacional"]
    ];
    if (cnpj.length === 14) l.splice(1, 0, ["🪪", "CNPJ na Receita Federal", "https://solucoes.receita.fazenda.gov.br/servicos/cnpjreva/cnpjreva_solicitacao.asp?cnpj=" + cnpj, "Situação, data de abertura e endereço"]);
    else l.splice(1, 0, ["🪪", "Descobrir o CNPJ", g(`${q} CNPJ`), "Informe o CNPJ para mais buscas"]);
    if (dom) l.push(["🕰️", "Idade do domínio do site", dom.endsWith(".br") ? "https://registro.br/tecnologia/ferramentas/whois/?search=" + enc(dom) : "https://lookup.icann.org/pt/lookup?name=" + enc(dom), "Site criado há poucos meses é alerta"]);
    return l.filter((x) => x[2]);
  }

  function pedidoPesquisa(ct) {
    return `Pesquise o histórico da construtora "${ct.nome}"${ct.site ? `, site ${ct.site}` : ""}${ct.cnpj ? `, CNPJ ${cnpjTxt(ct.cnpj)}` : ""}${ct.cidade ? `, que atua em ${ct.cidade}` : ""}. Vou comprar um imóvel dela e quero saber o que deve me preocupar e quais são os pontos positivos.

Verifique:
- Situação do CNPJ e tempo de mercado
- Processos por atraso de obra, defeitos de construção ou distrato
- Recuperação judicial ou falência
- Reclamações no Reclame Aqui e no Consumidor.gov.br (nota e índice de solução)
- Notícias de obras atrasadas, paradas ou interditadas
- Obras entregues e avaliação de moradores
- Certificações (PBQP-H) e se as obras são financiadas pela Caixa ou outro banco

Responda com um fato por linha, começando com ✅ (ponto positivo), ⚠️ (preocupação) ou ℹ️ (informação), e termine cada linha com " | fonte: URL". Inclua só fatos com fonte e a data quando houver.`;
  }

  // Lê linhas "✅ texto | fonte: url" (também aceita POSITIVO:, PREOCUPAÇÃO:, ATENÇÃO:, INFO:).
  function lerFatos(txt) {
    return String(txt).split(/\r?\n/).map((l) => l.trim().replace(/^[-*•\d.)\s]+(?=\S)/, "")).filter(Boolean).map((l) => {
      let tipo = null;
      if (/^(✅|👍|🟢|positivo\b)/i.test(l)) tipo = "pos";
      else if (/^(⚠️?|❌|🚩|🔴|👎|preocupa|aten[cç][aã]o|negativo\b)/i.test(l)) tipo = "neg";
      else if (/^(ℹ️?|💡|info)/i.test(l)) tipo = "info";
      if (!tipo) return null;
      let texto = l.replace(/^(✅|👍|🟢|⚠️?|❌|🚩|🔴|👎|ℹ️?|💡)\s*/u, "").replace(/^(positivo|preocupa[cç][aã]o|aten[cç][aã]o|negativo|informa[cç][aã]o|info)\s*[:\-–]\s*/i, "");
      let fonte = "";
      const m = texto.match(/\s*\|?\s*(?:fonte|source)\s*:\s*(\S+)\s*$/i) || texto.match(/\s*\|\s*(https?:\/\/\S+)\s*$/i);
      if (m) { fonte = urlSegura(m[1].replace(/[)\].,]+$/, "")); texto = texto.slice(0, m.index).trim(); }
      return texto ? { tipo, texto: texto.slice(0, 400), fonte } : null;
    }).filter(Boolean);
  }

  function avaliar(ct) {
    const f = ct.fatos || [], r = ct.roteiro || {};
    const pos = f.filter((x) => x.tipo === "pos").length + D.CONSTRUTORA_ROTEIRO.filter(([k]) => r[k] === "ok").length;
    const neg = f.filter((x) => x.tipo === "neg").length + D.CONSTRUTORA_ROTEIRO.filter(([k]) => r[k] === "neg").length;
    const essPend = D.CONSTRUTORA_ROTEIRO.filter(([k, , , , e]) => e && !r[k]);
    const feitos = D.CONSTRUTORA_ROTEIRO.filter(([k]) => r[k]).length;
    let v;
    if (neg >= 3 || (neg && neg >= pos)) v = ["perigo", "Muitos sinais de alerta", "Só avance se cada preocupação tiver explicação por escrito. Considere outra construtora."];
    else if (essPend.length) v = ["aviso", `Investigação incompleta: faltam ${essPend.length} itens essenciais`, essPend.map((x) => x[2]).join(" · ")];
    else if (neg) v = ["aviso", "Bom histórico, com pontos a esclarecer", "Peça explicação sobre as preocupações antes de assinar."];
    else v = ["sucesso", "Nenhum sinal de alerta encontrado", "Continue conferindo a matrícula, o registro de incorporação e o contrato."];
    return { pos, neg, essPend, feitos, v };
  }

  function formulario(ct, aoFim) {
    const novo = !ct, d = ct ? { ...ct } : {};
    const c = (id, rotulo, extra = {}) => campo({ id, rotulo, valor: d[id] ?? "", modo: "text", ...extra });
    modal(novo ? "🏢 Nova construtora" : "✏️ Editar construtora", `
      ${c("nome", "Nome da construtora", { dica: "Como aparece no anúncio ou no contrato" })}
      ${c("site", "Site", { modo: "url", dica: "https://www.construtora.com.br" })}
      <div class="par">${c("cnpj", "CNPJ", { modo: "numeric", dica: "00.000.000/0000-00" })}${c("cidade", "Cidade onde atua")}</div>
      <div class="campo"><label for="obs">Observações</label><textarea id="obs" data-k="obs">${esc(d.obs)}</textarea></div>`, {
      aoSalvar(el) {
        el.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!d.nome) { aviso("Informe o nome da construtora"); el.querySelector("#nome").focus(); return false; }
        if (d.site && !urlSegura(d.site)) { aviso("Site inválido"); return false; }
        if (novo) { d.id = Loja.novoId(); d.criado = new Date().toISOString(); d.fatos = []; d.roteiro = {}; Loja.e.construtoras.push(d); aberta = d.id; }
        else Object.assign(ct, d);
        Loja.salvar(); aoFim();
      }
    });
  }

  function lista(raiz, redesenhar) {
    const l = Loja.e.construtoras;
    raiz.innerHTML = `<div class="barra"><p>Cadastre o site e o CNPJ da construtora para investigar o histórico e anotar o que encontrar.</p><button class="btn primario" id="nova">➕ Nova construtora</button></div>
      ${l.length ? `<div class="grid">${l.map((ct) => {
        const a = avaliar(ct), im = Loja.e.imoveis.filter((i) => i.construtoraId === ct.id);
        return `<div class="c4"><article class="cartao-item ${a.v[0]}">
          <div class="linha1"><div><div class="nome">🏢 ${esc(ct.nome)}</div><div class="tipo">${esc(dominio(ct.site) || "sem site")}${ct.cnpj ? " · " + esc(cnpjTxt(ct.cnpj)) : ""}</div></div></div>
          <div class="mini"><span class="selo-tag selo-ok">✅ ${a.pos}</span><span class="selo-tag selo-atrasado">⚠️ ${a.neg}</span><span class="selo-tag selo-cat">🔍 ${a.feitos} de ${D.CONSTRUTORA_ROTEIRO.length} verificados</span></div>
          ${alertas([a.v])}
          <div class="rodape">🏠 ${im.length ? im.map((i) => esc(i.nome)).join(", ") : "Nenhum imóvel ligado"}</div>
          <div class="botoes"><button class="btn pequeno primario" data-abrir="${ct.id}">🔍 Investigar</button></div></article></div>`;
      }).join("")}</div>` : card("🏢 Nenhuma construtora cadastrada", `<div class="empty">Toque em <b>➕ Nova construtora</b> e informe o site.<br>O app monta as buscas e um roteiro do que verificar.</div>`)}
      ${card("🧭 O que investigar em qualquer construtora", `<ol class="lista">${D.CONSTRUTORA_ROTEIRO.map(([, e, t, d]) => `<li><b>${e} ${esc(t)}</b> — ${esc(d)}</li>`).join("")}</ol>`)}`;
    raiz.querySelector("#nova").onclick = () => formulario(null, redesenhar);
    raiz.querySelectorAll("[data-abrir]").forEach((b) => (b.onclick = () => { aberta = b.dataset.abrir; redesenhar(); window.scrollTo(0, 0); }));
  }

  function detalhe(raiz, ct, redesenhar) {
    const a = avaliar(ct), f = ct.fatos || [], r = (ct.roteiro = ct.roteiro || {});
    const im = Loja.e.imoveis.filter((i) => i.construtoraId === ct.id);
    const coluna = (tipo) => {
      const l = f.map((x, i) => ({ ...x, i })).filter((x) => x.tipo === tipo).sort((x, y) => (y.d || "").localeCompare(x.d || ""));
      return l.length ? `<ul class="fatos">${l.map((x) => `<li><div><span>${esc(x.texto)}</span>
          <small>${x.d ? esc(dataTxt(x.d)) : ""}${x.fonte ? ` · <a href="${esc(x.fonte)}" target="_blank" rel="noopener noreferrer">fonte ↗</a>` : " · sem fonte"}</small></div>
          <button class="x" data-rmf="${x.i}" aria-label="Remover">✕</button></li>`).join("")}</ul>` : `<div class="empty">Nada anotado.</div>`;
    };
    const preocupa = [
      ...f.filter((x) => x.tipo === "neg").map((x) => ["perigo", x.texto, x.fonte ? "Fato anotado com fonte" : "Fato anotado sem fonte: confirme"]),
      ...D.CONSTRUTORA_ROTEIRO.filter(([k]) => r[k] === "neg").map(([, e, t, d]) => ["perigo", `${e} ${t}`, d]),
      ...a.essPend.map(([, e, t, d]) => ["aviso", `${e} ${t} (não verificado)`, d])
    ];
    raiz.innerHTML = `<div class="barra"><button class="btn" id="voltar">← Voltar às construtoras</button>
        <div class="botoes"><button class="btn" id="editar">✏️ Editar</button><button class="btn perigo" id="excluir">🗑️ Excluir</button></div></div>
      <div class="ficha-topo"><div><h2>🏢 ${esc(ct.nome)}</h2>
        <p class="dim">${ct.site ? `<a href="${esc(urlSegura(ct.site))}" target="_blank" rel="noopener noreferrer">🌐 ${esc(dominio(ct.site))}</a>` : "Sem site"}${ct.cnpj ? " · 🪪 " + esc(cnpjTxt(ct.cnpj)) : ""}${ct.cidade ? " · 📍 " + esc(ct.cidade) : ""}</p>
        ${im.length ? `<p class="dim">🏠 Imóveis: ${im.map((i) => esc(i.nome)).join(", ")}</p>` : ""}${ct.obs ? `<p class="nota">📝 ${esc(ct.obs)}</p>` : ""}</div></div>
      <div class="kpi-row">
        ${kpi({ rotulo: "✅ Pontos positivos", valor: String(a.pos), sub: "Fatos e itens verificados como OK" })}
        ${kpi({ rotulo: "⚠️ Preocupações", valor: String(a.neg), sub: a.neg ? "Peça explicação por escrito" : "Nenhuma anotada" })}
        ${kpi({ rotulo: "🔍 Roteiro verificado", valor: `${a.feitos} de ${D.CONSTRUTORA_ROTEIRO.length}`, sub: a.essPend.length ? a.essPend.length + " essenciais pendentes" : "Essenciais conferidos", fracao: a.feitos / D.CONSTRUTORA_ROTEIRO.length, cor: "var(--up)" })}
      </div>
      ${alertas([a.v])}<div class="espaco"></div>
      <div class="grid"><div class="c7">${card("🔍 Investigar agora", `<div class="atalhos">${links(ct).map(([e, t, u, d]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer"><b>${e} ${esc(t)}</b><span>${esc(d)}</span></a>`).join("")}</div>
          <p class="nota">Abra cada busca, leia com calma e anote abaixo o que encontrar, com o link da fonte.</p>`, { sub: "Buscas montadas com o nome, o site e o CNPJ" })}</div>
        <div class="c5">${card("🤖 Pesquisa com o Claude", `<p class="nota">1️⃣ Copie o pedido e cole numa conversa com o Claude (ou outro assistente com busca na web).<br>2️⃣ Cole a resposta aqui: cada linha com ✅, ⚠️ ou ℹ️ vira um fato.</p>
          <div class="botoes"><button class="btn primario" id="copiarPedido">📋 Copiar pedido de pesquisa</button></div>
          <div class="campo pad-t"><label for="colar">Resposta da pesquisa</label><textarea id="colar" rows="5" placeholder="✅ Fundada em 1998, CNPJ ativo | fonte: https://...&#10;⚠️ 12 processos por atraso em 2025 | fonte: https://..."></textarea></div>
          <button class="btn" id="importar">📥 Adicionar fatos</button>`)}</div></div>
      <div class="grid"><div class="c6">${card("✅ Pontos positivos", coluna("pos"), { pad: false })}</div><div class="c6">${card("⚠️ Preocupações", coluna("neg"), { pad: false })}</div></div>
      ${f.some((x) => x.tipo === "info") ? card("ℹ️ Informações", coluna("info"), { pad: false }) + `<div class="espaco"></div>` : ""}
      ${card("➕ Anotar fato encontrado", `<form id="novoFato" class="fato-form">
          <select id="fTipo" aria-label="Tipo">${Object.entries(TIPOS).map(([k, [e, t]]) => `<option value="${k}">${e} ${t}</option>`).join("")}</select>
          <input id="fTexto" placeholder="O que você encontrou? Ex.: obra do Residencial X entregue com 8 meses de atraso" maxlength="400" aria-label="Fato">
          <input id="fFonte" placeholder="Link da fonte (opcional)" inputmode="url" aria-label="Fonte">
          <button class="btn primario">Adicionar</button></form>`)}
      <div class="espaco"></div>
      <div class="grid"><div class="c7">${card("🧭 Roteiro de verificação", D.CONSTRUTORA_ROTEIRO.map(([k, e, t, d, ess]) => `<div class="item ${r[k] === "ok" ? "ok" : r[k] === "neg" ? "problema" : r[k] === "na" ? "na" : ""}">
          <div class="item-txt"><b>${e} ${esc(t)}</b>${ess ? ' <span class="selo-tag selo-pendente">⭐ essencial</span>' : ""}<span>${esc(d)}</span></div>
          <div class="estados" role="group" aria-label="${esc(t)}">${[["ok", "✅ Tudo certo"], ["neg", "⚠️ Preocupa"], ["na", "➖ Não se aplica"]].map(([v, txt]) => `<button type="button" data-r="${k}" data-v="${v}" class="${r[k] === v ? "ativo " + (v === "neg" ? "problema" : v) : ""}" aria-pressed="${r[k] === v}">${txt}</button>`).join("")}</div></div>`).join(""), { pad: false, sub: "Marque o resultado de cada verificação" })}</div>
        <div class="c5">${card("🚨 O que deve me preocupar", preocupa.length ? alertas(preocupa) : alertas([["sucesso", "Nada preocupante anotado", "Siga o roteiro e anote o que encontrar."]]), { pad: false })}
          <div class="espaco"></div>${card("👍 Por que confiar", a.pos ? `<ul class="pc pos">${[...f.filter((x) => x.tipo === "pos").map((x) => x.texto), ...D.CONSTRUTORA_ROTEIRO.filter(([k]) => r[k] === "ok").map(([, e, t]) => `${e} ${t}`)].map((t) => `<li><span>${esc(t)}</span></li>`).join("")}</ul>` : `<div class="empty">Nenhum ponto positivo anotado ainda.</div>`)}</div></div>`;

    raiz.querySelector("#voltar").onclick = () => { aberta = null; redesenhar(); };
    raiz.querySelector("#editar").onclick = () => formulario(ct, redesenhar);
    raiz.querySelector("#excluir").onclick = () => modal("Excluir construtora", `<p>Excluir <b>${esc(ct.nome)}</b> e todos os fatos anotados? Os imóveis continuam cadastrados.</p>`, {
      ok: "Excluir", perigo: true, aoSalvar() {
        Loja.e.construtoras = Loja.e.construtoras.filter((x) => x.id !== ct.id);
        Loja.e.imoveis.forEach((i) => { if (i.construtoraId === ct.id) i.construtoraId = ""; });
        aberta = null; Loja.salvar(); redesenhar();
      }
    });
    raiz.querySelector("#copiarPedido").onclick = () => copiar(pedidoPesquisa(ct));
    raiz.querySelector("#importar").onclick = () => {
      const novos = lerFatos(raiz.querySelector("#colar").value);
      if (!novos.length) { aviso("Nenhuma linha começando com ✅, ⚠️ ou ℹ️"); return; }
      const agora = new Date().toISOString();
      ct.fatos = [...f, ...novos.map((x) => ({ ...x, d: agora }))]; Loja.salvar();
      aviso(`✅ ${novos.length} fato(s) adicionado(s)`); redesenhar();
    };
    raiz.querySelector("#novoFato").addEventListener("submit", (e) => {
      e.preventDefault();
      const texto = raiz.querySelector("#fTexto").value.trim(), fonteBruta = raiz.querySelector("#fFonte").value.trim();
      if (!texto) { aviso("Descreva o fato"); return; }
      const fonte = fonteBruta ? urlSegura(fonteBruta) : "";
      if (fonteBruta && !fonte) { aviso("Link da fonte inválido"); return; }
      (ct.fatos = f).push({ tipo: raiz.querySelector("#fTipo").value, texto, fonte, d: new Date().toISOString() });
      Loja.salvar(); redesenhar();
    });
    raiz.querySelectorAll("[data-rmf]").forEach((b) => (b.onclick = () => { f.splice(+b.dataset.rmf, 1); ct.fatos = f; Loja.salvar(); redesenhar(); }));
    raiz.querySelectorAll("[data-r]").forEach((b) => (b.onclick = () => {
      const k = b.dataset.r; r[k] = r[k] === b.dataset.v ? "" : b.dataset.v; Loja.salvar(); redesenhar();
      const n = raiz.querySelector(`[data-r="${k}"][data-v="${b.dataset.v}"]`); if (n) n.focus({ preventScroll: true });
    }));
  }

  window.Paginas.construtoras = {
    titulo: "🏢 Construtoras",
    lerFatos, avaliar,
    abrir(id) { aberta = id; },
    montar(raiz) {
      const desenhar = () => {
        const y = window.scrollY;
        const ct = aberta && Loja.e.construtoras.find((c) => c.id === aberta);
        if (ct) detalhe(raiz, ct, desenhar); else { aberta = null; lista(raiz, desenhar); }
        window.scrollTo(0, y);
      };
      desenhar();
    }
  };
})();
