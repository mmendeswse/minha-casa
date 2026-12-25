/* Imóveis: cadastro, ficha com fotos e vídeos, prós e contras, histórico e comparação. */
(function () {
  "use strict";
  const { regras, encargos, num, brl, brl0, reais, curto, pct, esc, campo, selecao, card, kpi, kv, alertas, modal, aviso, dataBR } = window.UI;
  const C = window.Calc;
  const TIPO = { apto: "🏢 Apartamento", casa: "🏡 Casa" };
  const SIT = { novo: "Novo, pronto", usado: "Usado", planta: "Na planta" };
  const STATUS = {
    analise: ["🔍", "Em análise"], visita: ["📅", "Visita marcada"], favorito: ["⭐", "Favorito"],
    proposta: ["📨", "Proposta feita"], comprado: ["🔑", "Comprado"], descartado: ["❌", "Descartado"]
  };
  const CAMPOS = { preco: "Preço", avaliacao: "Avaliação do banco", condominio: "Condomínio", iptu: "IPTU", area: "Área", endereco: "Endereço", entrega: "Entrega" };

  let verDescartados = false;
  let ordem = "nota";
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
    const R = regras(), p = Loja.e.perfil, s = Loja.e.sim, sub = window.Paginas.perfil.capacidade().subsidio;
    const preco = num(im.preco), area = num(im.area), fx = im.situacao === "planta" ? ((Loja.e.planta || {})[im.id] || {}).fluxo : null;
    // na planta com o fluxo montado, o financiado é o que sobra do preço depois do combinado com a construtora
    const combinado = fx && fx.meu && num(fx.preco) ? num(fx.ato) + num(fx.qtdMensais) * num(fx.mensal) + num(fx.qtdInter) * num(fx.inter) + num(fx.chaves) + num(fx.qtdPos) * num(fx.pos) : 0;
    const fin = combinado ? Math.max(0, preco - combinado - num(fx.fgts) - num(fx.subsidio)) : Math.max(0, Math.min(preco * R.cotaPadrao, preco - num(p.dinheiro) - num(p.fgts) - sub));
    const taxa = num(s.taxa) > 0 ? num(s.taxa) / 100 : C.taxaSugerida(num(p.renda), p.cotista, p.norte, R);
    const E = encargos(num(p.idade)), cap = window.Paginas.perfil.capacidade();
    const tab = (sistema) => { const t = fin ? C.tabelaBanco({ sistema, valor: fin, anual: taxa, meses: C.prazoMaximo(num(p.idade), R), trAnual: E.tr, mip: E.mip, dfi: E.dfi, valorImovel: num(im.avaliacao) || preco, taxaAdm: E.taxaAdm }) : null; return t && t.linhas.length ? t.linhas[0].parcela : 0; };
    // SAC é o padrão; se a parcela passar do limite do banco e a Price couber, a conta usa a Price
    let sistema = "SAC", parcela = tab("SAC");
    if (cap.renda && parcela > cap.parcela) { const pr = tab("PRICE"); if (pr <= cap.parcela * 1.001) { sistema = "PRICE"; parcela = pr; } }
    const mensal = parcela + num(im.condominio) + num(im.iptu) / 12;
    return { preco, area, m2: area ? preco / area : 0, fin, parcela, mensal, combinado, sistema, tabela: sistema === "PRICE" ? "Price" : "SAC", passa: cap.renda > 0 && parcela > cap.parcela * 1.001 };
  }

  function formulario(im, aoFim) {
    const novo = !im || !im.id; // sem id: rascunho vindo de um anúncio ou da lista de preços
    const d = { tipo: "apto", situacao: novo && (Loja.e.plano.caminho || "planta") === "planta" ? "planta" : "novo", vendedor: "pj", status: "analise", ...(im || {}) };
    const c = (id, rotulo, extra = {}) => campo({ id, rotulo, valor: d[id] ?? "", ...extra });
    const ops = [["", "— não informada —"], ...Loja.e.construtoras.map((x) => [x.id, x.nome])];
    const meses = [["", "Não sei"], ...Array.from({ length: 72 }, (_, k) => { const x = window.Plan.somarMeses(window.UI.hojeISO().slice(0, 7), k - 6); return [x, window.Plan.mesLongo(x)]; })];
    if (d.entrega && !meses.some(([x]) => x === String(d.entrega).slice(0, 7))) meses.push([d.entrega, window.Plan.mesLongo(d.entrega) || d.entrega]);
    const m = modal(novo ? "Novo imóvel" : "Editar imóvel", `
      ${novo && d.achou ? `<p class="nota" style="margin-top:0">Confira o que o app leu no anúncio e complete o que faltar.</p>` : ""}
      ${c("nome", "Apelido", { modo: "text", dica: "ex.: Apto Vila Prudente, 2 quartos" })}
      <div class="par">${selecao({ id: "situacao", rotulo: "Situação", valor: d.situacao, opcoes: Object.entries(SIT) })}${c("preco", "Preço (R$)")}</div>
      ${c("endereco", "Endereço com número", { modo: "text", dica: "ex.: Rua do Oratório, 1500", ajuda: "Com rua e número, o app compara com as compras registradas ali." })}
      <div class="par">${c("bairro", "Bairro", { modo: "text" })}${c("cep", "CEP", { modo: "numeric", dica: "00000-000" })}</div>
      <div class="par3">${c("area", "Área útil (m²)")}${c("quartos", "Quartos", { modo: "numeric" })}${c("vagas", "Vagas", { modo: "numeric" })}</div>
      <div class="par">${c("condominio", "Condomínio/mês (R$)")}${c("iptu", "IPTU por ano (R$)")}</div>
      <div id="soPlanta">${selecao({ id: "entrega", rotulo: "Entrega prevista", valor: String(d.entrega || "").slice(0, 7), opcoes: meses })}</div>
      <details${novo ? "" : " open"}><summary>Mais dados</summary>
        <div class="par pad-t">${selecao({ id: "tipo", rotulo: "Tipo", valor: d.tipo, opcoes: Object.entries(TIPO) })}${selecao({ id: "status", rotulo: "Status", valor: d.status || "analise", opcoes: Object.entries(STATUS).map(([k, [e, t]]) => [k, e + " " + t]) })}</div>
        <div class="par">${selecao({ id: "vendedor", rotulo: "Quem vende", valor: d.vendedor, opcoes: [["pj", "Construtora ou empresa"], ["pf", "Pessoa física"]] })}${selecao({ id: "construtoraId", rotulo: "Construtora", valor: d.construtoraId || "", opcoes: ops })}</div>
        <div class="par">${selecao({ id: "estrelas", rotulo: "O quanto gostei", valor: d.estrelas || "", opcoes: [["", "Sem nota"], ...[5, 4, 3, 2, 1].map((n) => [n, estrelas(n)])] })}${c("trabalhoMin", "Minutos até o trabalho", { modo: "numeric" })}</div>
        <div class="par">${c("avaliacao", "Avaliação do banco (R$)")}${c("areaIptu", "Área construída do IPTU (m²)", { ajuda: "Está no carnê. Compara melhor com vendas do prédio." })}</div>
        <div class="par">${c("matricula", "Matrícula e cartório", { modo: "text" })}${c("contato", "Corretor e CRECI", { modo: "text" })}</div>
        <div class="par">${c("anuncio", "Link do anúncio", { modo: "url", dica: "https://..." })}${c("videoLink", "Link de vídeo", { modo: "url", dica: "https://..." })}</div></details>
      <div class="campo"><label for="nota">Anotações</label><textarea id="nota" data-k="nota">${esc(d.nota)}</textarea></div>`, {
      ok: novo ? "Guardar imóvel" : "Salvar",
      aoSalvar(el) {
        el.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        d.estrelas = num(d.estrelas) || 0;
        if (!d.nome) d.nome = [d.quartos ? `Apto ${d.quartos} quarto${num(d.quartos) > 1 ? "s" : ""}` : "", d.bairro || (d.endereco || "").split(",")[0]].filter(Boolean).join(", ");
        if (!d.nome) { aviso("Dê um apelido ao imóvel"); el.querySelector("#nome").focus(); return false; }
        const mudouLugar = novo ? !window.Geo.temCoord(d) : (im.endereco || "") !== d.endereco || (im.cep || "") !== d.cep;
        if (mudouLugar) { d.lat = ""; d.lon = ""; }
        delete d.achou; delete d.fonte; delete d.portal; delete d.mcmv; delete d.construtoraNome; delete d.suites; delete d.banheiros;
        if (novo) {
          d.id = Loja.novoId(); d.criado = new Date().toISOString(); d.pros = []; d.contras = []; d.historico = [];
          registrar(d, "🆕 Imóvel cadastrado" + (d.preco ? " por " + brl0(num(d.preco)) : ""));
          Loja.e.imoveis.push(d);
        } else {
          Object.entries(CAMPOS).forEach(([k, nome]) => {
            if ((im[k] || "") !== (d[k] || "")) registrar(im, `✏️ ${nome}: de ${fmtCampo(k, im[k])} para ${fmtCampo(k, d[k])}`);
          });
          if ((im.status || "analise") !== d.status) registrar(im, `🔄 Status: de ${statusTxt(im)} para ${statusTxt(d)}`);
          if ((im.estrelas || 0) !== d.estrelas) registrar(im, `⭐ Nota: ${estrelas(d.estrelas)}`);
          const { historico, pros, contras, criado } = im;
          Object.assign(im, d, { historico, pros, contras, criado });
        }
        Loja.salvar(); aoFim(novo ? d : im, novo);
        if (mudouLugar && d.endereco) localizar(novo ? d : im).then((ok) => { if (ok) window.App.atualizarSeLivre(); });
      }
    });
    m.classList.add("largo");
    const sit = m.querySelector("#situacao"), pl = m.querySelector("#soPlanta"), ver = () => { pl.hidden = sit.value === "usado"; };
    sit.addEventListener("change", () => { ver(); m.querySelector("#vendedor").value = sit.value === "usado" ? "pf" : "pj"; }); ver();
  }
  // Põe o imóvel no mapa: primeiro pelos endereços já conhecidos, depois pelo OpenStreetMap.
  async function localizar(im) {
    try {
      const e = window.Geo.endereco(im.endereco), P = await window.SP.planta().catch(() => null);
      const x = P && e.nucleo && e.num ? P.lista.find((i) => i.nucleo === e.nucleo && i.num === e.num && i.lat !== null) : null;
      const g = x ? { lat: x.lat, lon: x.lon } : await window.Geo.localizar(im);
      if (!g) return false;
      im.lat = g.lat; im.lon = g.lon; if (!im.cep && x) im.cep = x.cep.replace(/(\d{5})(\d{3})/, "$1-$2");
      if (!im.bairro) im.bairro = x ? x.bairro || x.distrito : (g.regiao || {}).bairro || "";
      Loja.salvar(); return true;
    } catch (er) { return false; }
  }
  // Cabe no bolso? O banco olha a parcela (até 30% da renda); o seu mês sente também condomínio e IPTU.
  function bolso(n) {
    const cap = window.Paginas.perfil.capacidade();
    if (!cap.renda || !n.preco || !n.mensal) return "";
    const r = n.mensal / cap.parcela, [cls, txt] = n.passa ? ["nao", "Parcela acima do limite"] : r <= 0.9 ? ["cabe", "Cabe no bolso"] : r <= 1.12 ? ["justo", "No limite do bolso"] : ["nao", "Pesa no bolso"];
    return `<span class="selo-bolso ${cls}">${txt}: ${reais(n.mensal)}/mês</span>`;
  }
  const fmtCampo = (k, v) => (!v ? "vazio" : ["preco", "avaliacao", "condominio", "iptu"].includes(k) ? brl0(num(v)) : k === "area" ? v + " m²" : v);

  /* ---------- lista e comparação ---------- */
  const lugar = (im) => im.bairro || (im.endereco || "").split(/,| - /)[0] || "Endereço não informado";
  const situacao = (im) => (im.situacao === "planta" && im.entrega ? `Na planta, entrega em ${window.Plan.mesCurto(im.entrega)}` : SIT[im.situacao] || "");

  function lista(raiz, redesenhar) {
    const todos = Loja.e.imoveis, ativos = todos.filter((im) => verDescartados || im.status !== "descartado"), descartados = todos.filter((im) => im.status === "descartado").length;
    const cartoes = ativos.map((im) => {
      const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id), ct = construtora(im), alertasCt = ct ? (ct.fatos || []).filter((f) => f.tipo === "neg").length : 0;
      const dados = [n.area ? im.area + " m²" : "", im.quartos ? im.quartos + (num(im.quartos) > 1 ? " quartos" : " quarto") : "", num(im.vagas) ? im.vagas + (num(im.vagas) > 1 ? " vagas" : " vaga") : "", n.m2 ? reais(n.m2) + "/m²" : ""].filter(Boolean).join(", ");
      return `<div class="c4" data-cartao="${im.id}"><article class="cartao-item ${im.status === "descartado" ? "descartado" : ""} ${im.status === "favorito" ? "favorito" : ""}">
        <a class="capa sem-foto" href="#imoveis/${im.id}" data-capa="${im.id}" aria-label="Abrir ficha de ${esc(im.nome)}">${window.Icone(im.tipo === "casa" ? "casa" : "predio")}</a>
        <div><div class="nome"><a href="#imoveis/${im.id}">${esc(im.nome)}</a></div><div class="tipo">${esc(lugar(im))}. ${esc(situacao(im))}</div></div>
        <div class="saldo">${n.preco ? reais(n.preco) : "Sem preço"}</div>
        ${dados ? `<div class="rodape">${esc(dados)}</div>` : ""}
        <div data-op="${im.id}"><span class="nota-op"><span class="n">…</span><span class="t">Calculando a nota</span></span></div>
        <div class="mini">${im.status && im.status !== "analise" ? `<span class="selo-tag selo-cat">${esc(statusTxt(im))}</span>` : ""}${bolso(n)}${ck.problemas ? `<span class="selo-tag selo-atrasado">${ck.problemas} problema${ck.problemas > 1 ? "s" : ""} no checklist</span>` : ""}${alertasCt ? `<span class="selo-tag selo-atrasado">Construtora com ${alertasCt} alerta${alertasCt > 1 ? "s" : ""}</span>` : ""}</div></article></div>`;
    }).join("");

    raiz.innerHTML = `<div class="barra"><div class="botoes"><a class="btn primario" href="#receber">${window.Icone("colar")}Colar anúncio</a><button type="button" class="btn" id="novo">${window.Icone("mais")}Cadastrar</button></div>
        ${ativos.length > 1 ? `<div class="filtros" style="margin:0"><label for="ordem">Ordenar</label><select id="ordem">${[["nota", "Melhor nota"], ["preco", "Menor preço"], ["mensal", "Menor custo por mês"], ["m2", "Menor preço por m²"], ["novo", "Mais recente"]].map(([v, t]) => `<option value="${v}"${v === ordem ? " selected" : ""}>${t}</option>`).join("")}</select></div>` : ""}</div>
      ${ativos.length ? `<div class="grid" id="cartoes">${cartoes}</div>` : `<div class="boas-vindas">${window.Icone("predio", "bv-ic")}<div><b>${todos.length ? "Todos estão descartados" : "Guarde o primeiro imóvel"}</b><p>${todos.length ? "Mostre os descartados ou guarde outro." : "No ZAP, no QuintoAndar ou no WhatsApp, copie o anúncio e cole aqui. O app lê os dados, compara com o que se paga na região e dá uma nota."}</p></div><div class="botoes"><a class="btn primario" href="#receber">Colar anúncio</a><a class="btn" href="#precos">Procurar pelos preços pagos</a></div></div>`}
      ${descartados ? `<p><button type="button" class="btn pequeno leve" id="verDesc">${verDescartados ? "Esconder" : "Mostrar"} ${descartados} descartado${descartados > 1 ? "s" : ""}</button></p>` : ""}
      ${ativos.length > 1 ? comparacao(ativos) : ""}
      ${historicoGeral(todos)}`;
    raiz.querySelector("#novo").onclick = () => formulario(null, (im) => { location.hash = "#imoveis/" + im.id; });
    const vd = raiz.querySelector("#verDesc"); if (vd) vd.onclick = () => { verDescartados = !verDescartados; redesenhar(); };
    // Ordem dos cartões: a nota chega depois, então a grade se reorganiza quando estiver pronta.
    const notas = {};
    const ordenar = () => {
      const g = raiz.querySelector("#cartoes"); if (!g) return;
      const v = { nota: (im) => -(notas[im.id] === undefined ? -1 : notas[im.id]), preco: (im) => num(im.preco) || Infinity, mensal: (im) => numeros(im).mensal || Infinity, m2: (im) => numeros(im).m2 || Infinity, novo: (im) => -Date.parse(im.criado || 0) }[ordem];
      ativos.slice().sort((x, y) => v(x) - v(y)).forEach((im) => { const c = g.querySelector(`[data-cartao="${im.id}"]`); if (c) g.appendChild(c); });
    };
    const so = raiz.querySelector("#ordem"); if (so) so.onchange = () => { ordem = so.value; ordenar(); };
    window.Oportunidade.preencher(raiz.querySelector("#cartoes") || raiz, (l) => {
      l.forEach(({ im, r }) => { if (r.rotulo !== "Faltam dados") notas[im.id] = r.nota; });
      ordenar();
      raiz.querySelectorAll("[data-nota-de]").forEach((td) => { const x = l.find((k) => k.im.id === td.dataset.notaDe); if (x) td.textContent = notas[x.im.id] === undefined ? "Faltam dados" : `${x.r.nota}, ${x.r.rotulo.toLowerCase()}`; });
      raiz.querySelectorAll("[data-metro-de]").forEach((td) => { const x = l.find((k) => k.im.id === td.dataset.metroDe), m = x && x.r.metro && x.r.metro.aberta; if (m && m.m < 40000) td.textContent = `${window.Geo.distanciaTxt(m.m)}, ${m.e.nome}`; });
    });
    ordenar();
    acoesComuns(raiz, redesenhar);
    // capas: primeira foto de cada imóvel
    ativos.forEach((im) => window.Midia.listar(im.id, "").then((l) => {
      const f = l.find((x) => x.tipo === "foto"), el = raiz.querySelector(`[data-capa="${im.id}"]`);
      if (!f || !el) return;
      const u = URL.createObjectURL(f.blob); urls.push(u);
      el.style.backgroundImage = `url("${u}")`; el.classList.remove("sem-foto"); el.classList.add("com-foto");
      if (l.length > 1) el.insertAdjacentHTML("beforeend", `<em>${l.length} fotos</em>`);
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
      ["Nota de oportunidade", (x) => "…", "nota-de"],
      ["Status", (x) => statusTxt(x.im)],
      ["O quanto gostei", (x) => top(x.im.estrelas, mNota, x.im.estrelas ? estrelas(x.im.estrelas) : "—")],
      ["Preço", (x) => top(x.n.preco, mPreco, x.n.preco ? reais(x.n.preco) : "—")],
      ["Área", (x) => top(x.n.area, mArea, x.n.area ? x.im.area + " m²" : "—")],
      ["R$/m²", (x) => top(x.n.m2, mM2, x.n.m2 ? reais(x.n.m2) : "—")],
      ["Metrô ou trem", () => "—", "metro-de"],
      ["Quartos", (x) => esc(x.im.quartos || "—")], ["Vagas", (x) => esc(x.im.vagas || "—")],
      ["Valor a financiar", (x) => reais(x.n.fin)],
      ["1ª parcela", (x) => `${reais(x.n.parcela)} (${x.n.tabela})`],
      ["Custo mensal", (x) => top(x.n.mensal, mMensal, reais(x.n.mensal))],
      ["Checklist", (x) => top(x.ck.total ? x.ck.ok / x.ck.total : 0, mCk, pct(x.ck.total ? x.ck.ok / x.ck.total : 0, 0)) + (x.ck.problemas ? `, 🚩 ${x.ck.problemas}` : "")],
      ["✅ Pontos positivos", (x) => (x.im.pros || []).join("; ") || "—"],
      ["⚠️ Pontos de atenção", (x) => (x.im.contras || []).join("; ") || "—"],
      ["🏢 Construtora", (x) => x.ct ? `${x.ct.nome} (✅ ${(x.ct.fatos || []).filter((f) => f.tipo === "pos").length}, ⚠️ ${(x.ct.fatos || []).filter((f) => f.tipo === "neg").length})` : "—"]
    ];
    return card("⚖️ Lado a lado", `<div class="tabela-scroll"><table class="comparar"><thead><tr><th scope="col"><span class="so-leitor">Critério</span></th>${dados.map((x) => `<th>${esc(x.im.nome)}</th>`).join("")}</tr></thead><tbody>
      ${linhas.map(([rot, f, at]) => `<tr><th scope="row">${esc(rot)}</th>${dados.map((x) => `<td${at ? ` data-${at}="${x.im.id}"` : ""}>${esc(f(x))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`,
      { sub: "🏆 marca o melhor de cada linha. O custo mensal soma parcela, condomínio e IPTU", pad: false });
  }

  function historicoGeral(l) {
    const ev = l.flatMap((im) => (im.historico || []).map((h) => ({ ...h, nome: im.nome }))).sort((a, b) => b.d.localeCompare(a.d)).slice(0, 25);
    if (!ev.length) return "";
    return `<div class="espaco"></div>` + card("📜 Histórico de todos os imóveis", `<ol class="linha-tempo">${ev.map((h) =>
      `<li class="${h.tipo === "manual" ? "manual" : ""}"><time>${esc(horaTxt(h.d))}</time><b>${esc(h.nome)}</b><span>${esc(h.t)}</span></li>`).join("")}</ol>`, { sub: "Últimos 25 registros" });
  }

  /* ---------- ficha do imóvel ---------- */
  function ficha(raiz, im, redesenhar) {
    const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id), ct = construtora(im), planta = im.situacao === "planta", cap = window.Paginas.perfil.capacidade();
    const anuncio = urlSegura(im.anuncio || ""), video = urlSegura(im.videoLink || "");
    const listaPC = (k, vazio) => (im[k] || []).length
      ? (im[k]).map((t, i) => `<li><span>${esc(t)}</span><button class="x" data-rm="${k}" data-i="${i}" aria-label="Remover">✕</button></li>`).join("")
      : `<li class="vazio">${vazio}</li>`;
    const hist = (im.historico || []).slice().reverse();
    const maps = im.endereco ? "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent([im.endereco, im.bairro, /s[ãa]o paulo/i.test(im.endereco) ? "" : "São Paulo - SP"].filter(Boolean).join(", ")) : "";
    raiz.innerHTML = `<div class="barra"><a class="btn pequeno leve" href="#imoveis" style="margin-left:-10px">${window.Icone("voltar")}Meus imóveis</a>
        <div class="botoes"><button type="button" class="btn pequeno" data-ac="editar" data-id="${im.id}">Editar</button><button type="button" class="btn pequeno perigo" data-ac="excluir" data-id="${im.id}">Excluir</button></div></div>
      <div class="ficha-topo"><div><h1>${esc(im.nome)}</h1>
        <p class="dim">${esc([im.endereco || lugar(im), situacao(im)].filter(Boolean).join(". "))}</p></div>
        <div class="filtros" style="margin:0"><label for="stt" class="so-leitor">Status</label><select id="stt">${Object.entries(STATUS).map(([k, [e, t]]) => `<option value="${k}"${(im.status || "analise") === k ? " selected" : ""}>${e} ${t}</option>`).join("")}</select></div></div>
      <div class="grid"><div class="c7"><section class="card fixo"><div class="body"><div class="pad2" style="padding-top:18px;padding-bottom:14px" id="notaTopo"><span class="nota-op"><span class="n">…</span><span class="t">Calculando a nota</span></span></div><div id="criterios"></div></div></section></div>
        <div class="c5"><div class="kpi-row" style="grid-template-columns:1fr 1fr">
          ${kpi({ rotulo: "Preço", valor: n.preco ? reais(n.preco) : "—", sub: n.m2 ? reais(n.m2) + " por m²" : "Informe a área" })}
          ${kpi({ rotulo: "Por mês", valor: n.mensal ? reais(n.mensal) : "—", sub: `Parcela ${n.tabela}, condomínio e IPTU` })}
          ${kpi({ rotulo: "Entrada", valor: n.preco ? reais(Math.max(0, n.preco - n.fin)) : "—", sub: "Dinheiro, FGTS e subsídio" })}
          ${kpi({ rotulo: "Checklist", valor: `${ck.ok} de ${ck.total}`, sub: ck.problemas ? ck.problemas + " com problema" : "Nenhum problema" })}</div>
          ${n.preco && n.passa ? alertas([["aviso", "O banco pode não aprovar", `A parcela de ${reais(n.parcela)} passa do limite de ${reais(cap.parcela)}, que é ${pct(cap.R.limiteRenda, 0)} da sua renda. Com mais entrada ela cai.`]]).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 18px"') : ""}
          <section class="card fixo"><div class="body"><ul class="linhas">
            ${[planta ? ["#planta/" + im.id, "guindaste", "Pagamento até as chaves", n.combinado ? "Mês a mês, com INCC e juros de obra" : "Monte com a tabela da construtora"] : null,
              ["simular", "contas", "Simular o financiamento", "Parcelas, juros e dinheiro na compra"], ["#comparar", "balanca", planta ? "Comparar com um pronto" : "Comparar com um na planta", "Até que preço compensa"],
              ["checar", "ok", "Checklist do imóvel", `${ck.total - ck.ok} itens para conferir`], ["visita", "calendario", "Marcar visita", "Vai para a agenda com o endereço"],
              anuncio ? [anuncio, "colar", "Ver o anúncio", ""] : null, video ? [video, "seta", "Ver o vídeo", ""] : null, maps ? [maps, "pino", "Abrir no Google Maps", "Rota, rua e vizinhança"] : null].filter(Boolean).map(([h, ic, t, d]) =>
              /^#|^http/.test(h) ? `<li><a class="linha-ir" href="${esc(h)}"${/^http/.test(h) ? ' target="_blank" rel="noopener noreferrer"' : ""}><span class="lead-ic">${window.Icone(ic)}</span><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ""}</span>${window.Icone("seta", "p")}</a></li>`
                : `<li><button type="button" class="linha-ir" data-ac="${h}" data-id="${im.id}"><span class="lead-ic">${window.Icone(ic)}</span><span><b>${esc(t)}</b>${d ? `<small>${esc(d)}</small>` : ""}</span>${window.Icone("seta", "p")}</button></li>`).join("")}</ul></div></section></div></div>
      <div class="grid"><div class="c8">${card("📷 Fotos e vídeos", `<div class="galeria" id="galeria"><div class="empty">Carregando…</div></div>
          <div class="botoes pad-t"><label class="btn primario">Adicionar fotos<input type="file" accept="image/*" multiple hidden data-up></label>
            <label class="btn">Adicionar vídeo<input type="file" accept="video/*" hidden data-up></label></div>
          <p class="nota">Ficam neste aparelho, entram no backup .zip e vão para a sua nuvem se a sincronização estiver ligada. Vídeos até 300 MB.</p>`)}</div>
        <div class="c4">${card("📋 Dados", kv([
          ["Tipo", (TIPO[im.tipo] || "—").replace(/^\S+\s/, "")], ["Área útil", im.area ? im.area + " m²" : "—"], ["Quartos e vagas", `${im.quartos || "—"} e ${im.vagas || "0"}`],
          ["Avaliação do banco", im.avaliacao ? brl0(num(im.avaliacao)) : "—"], ["Condomínio", im.condominio ? brl(num(im.condominio)) : "—"],
          ["IPTU por ano", im.iptu ? brl(num(im.iptu)) : "—"], ["Valor a financiar", brl0(n.fin)], [`1ª parcela (${n.tabela})`, brl(n.parcela)],
          ["Matrícula", im.matricula || "—"], ["Corretor", im.contato || "—"]]) + (im.nota ? `<p class="nota">${esc(im.nota)}</p>` : ""))}
          <div class="espaco"></div>
          ${card("🏢 Construtora", ct ? `<b>${esc(ct.nome)}</b>${construtoraResumo(ct)}<p class="mais" style="padding:10px 0 0"><a href="#construtoras" data-ct="${ct.id}">Ver a investigação</a></p>`
            : `<p class="nota" style="margin-top:0">Nenhuma ligada a este imóvel. <a href="#construtoras">Cadastrar e investigar</a></p>`)}</div></div>
      <div class="grid"><div class="c6">${card("✅ Pontos positivos", `<ul class="pc pos">${listaPC("pros", "Ex.: perto do metrô, sol da manhã, condomínio barato")}</ul>
          <form class="add-linha" data-add="pros"><input placeholder="Adicionar ponto positivo" aria-label="Novo ponto positivo" maxlength="200"><button class="btn" aria-label="Adicionar">${window.Icone("mais")}</button></form>`)}</div>
        <div class="c6">${card("⚠️ Pontos de atenção", `<ul class="pc neg">${listaPC("contras", "Ex.: rua barulhenta, sem elevador, infiltração no banheiro")}</ul>
          <form class="add-linha" data-add="contras"><input placeholder="Adicionar ponto de atenção" aria-label="Novo ponto de atenção" maxlength="200"><button class="btn" aria-label="Adicionar">${window.Icone("mais")}</button></form>`)}</div></div>
      ${card("📜 Histórico deste imóvel", `<form class="add-linha" data-hist><input placeholder="Registrar visita, conversa, proposta, preço negociado…" aria-label="Novo registro" maxlength="300"><button class="btn">Registrar</button></form>
        <ol class="linha-tempo">${hist.length ? hist.map((h) => `<li class="${h.tipo === "manual" ? "manual" : ""}"><time>${esc(horaTxt(h.d))}</time><span>${esc(h.t)}</span></li>`).join("") : `<li class="vazio">Nada registrado ainda.</li>`}</ol>`,
        { sub: "Mudanças de preço e status entram sozinhas" })}`;

    window.Oportunidade.avaliar(im).then((r) => {
      const t = raiz.querySelector("#notaTopo"), k = raiz.querySelector("#criterios"); if (!t || !k) return;
      const ref = r.ref && r.ref.item, semMapa = im.endereco && !window.Geo.temCoord(im);
      t.innerHTML = window.Oportunidade.selo(r)
        + (semMapa ? `<div class="botoes" style="margin-top:10px"><button type="button" class="btn pequeno" id="acharMapa">${window.Icone("pino")}Localizar no mapa</button></div>` : "");
      k.innerHTML = window.Oportunidade.detalhe(r) + (ref ? `<div class="pad2 pad-t"><h2 class="h4" style="margin-top:0">Quem comprou neste endereço</h2>${window.Grafico.regua({ min: Math.min(ref.q1, n.preco || ref.v) * 0.94, max: Math.max(ref.q3, n.preco || ref.v) * 1.06, faixas: [{ de: ref.q1, ate: ref.q3, cor: "var(--s1)" }], pontos: [{ v: ref.v, rot: `No meio: ${curto(ref.v)}` }, ...(n.preco ? [{ v: n.preco, rot: `Este: ${curto(n.preco)}`, cima: true, sol: true }] : [])] })}<p class="nota">Metade das compras ficou entre ${reais(ref.q1)} e ${reais(ref.q3)}, com o tamanho de cada unidade. Última em ${window.Plan.mesCurto(ref.ult)}.</p></div>` : "")
        + `<p class="mais" style="padding-top:12px"><a href="#precos">Ver preços pagos na região</a></p>`;
      const b = raiz.querySelector("#acharMapa");
      if (b) b.onclick = () => { b.disabled = true; b.textContent = "Procurando…"; localizar(im).then((ok) => { if (ok) redesenhar(); else { b.disabled = false; b.textContent = "Não achei. Confira o endereço"; } }); };
    });
    raiz.querySelector("#stt").onchange = (e) => { registrar(im, `🔄 Status: de ${statusTxt(im)} para ${statusTxt({ status: e.target.value })}`); im.status = e.target.value; Loja.salvar(); aviso("Status atualizado"); redesenhar(); };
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
      aviso(`⏳ Salvando ${window.UI.qtd(arqs.length, "arquivo", "arquivos")}…`);
      let ok = 0, fotos = 0, videos = 0;
      for (const a of arqs) {
        try { const m = await window.Midia.adicionar(im.id, a); ok++; m.tipo === "video" ? videos++ : fotos++; }
        catch (err) { aviso("⚠️ " + (err && err.message && err.message.length < 90 ? err.message : "Não foi possível salvar: espaço do navegador cheio?")); }
      }
      if (ok) {
        registrar(im, `📷 ${[fotos ? window.UI.qtd(fotos, "foto", "fotos") : "", videos ? window.UI.qtd(videos, "vídeo", "vídeos") : ""].filter(Boolean).join(" e ")} na galeria`);
        Loja.salvar(); aviso(`✅ ${window.UI.qtd(ok, "arquivo salvo", "arquivos salvos")}`); redesenhar();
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
    return `<div class="mini pad-t"><span class="selo-tag selo-ok">${window.UI.qtd(pos, "ponto positivo", "pontos positivos")}</span><span class="selo-tag selo-atrasado">${window.UI.qtd(neg, "sinal de alerta", "sinais de alerta")}</span></div>`;
  }

  function acoesComuns(raiz, redesenhar) {
    raiz.querySelectorAll("[data-ac]").forEach((b) => b.addEventListener("click", () => {
      const im = Loja.e.imoveis.find((i) => i.id === b.dataset.id);
      if (!im) return;
      const ac = b.dataset.ac;
      if (ac === "visita") window.Agenda.editar(null, redesenhar, { tipo: "visita", imovel: im.id, titulo: "Visita: " + im.nome, local: im.endereco || "" });
      if (ac === "editar") formulario(im, redesenhar);
      if (ac === "checar") { window.App.escolher(im.id); location.hash = "#checklist"; }
      if (ac === "simular") {
        Object.assign(Loja.e.sim, { tipo: im.tipo, situacao: im.situacao, preco: im.preco || "", entrada: Loja.e.perfil.dinheiro, fgts: Loja.e.perfil.fgts });
        Loja.salvar(); location.hash = "#simulador";
      }
      if (ac === "excluir") modal("Excluir imóvel", `<p>Excluir <b>${esc(im.nome)}</b>, com fotos, vídeos, histórico, checklist, documentos e contrato? Não dá para desfazer.</p><p class="nota">💡 Para manter no histórico, mude o status para Descartado.</p>`, {
        ok: "Excluir", perigo: true,
        aoSalvar() {
          Loja.e.imoveis = Loja.e.imoveis.filter((i) => i.id !== im.id);
          delete Loja.e.checks[im.id]; delete Loja.e.docs[im.id]; delete Loja.e.contrato[im.id];
          window.Midia.apagarDoImovel(im.id).catch(() => {});
          delete Loja.e.contratoDoc[im.id]; delete Loja.e.vistoria[im.id]; delete Loja.e.planta[im.id];
          window.App.escolher("geral"); Loja.salvar(); aviso("Imóvel excluído"); location.hash = "#imoveis";
        }
      });
    }));
  }

  window.Paginas.imoveis = {
    titulo: () => { const im = Loja.e.imoveis.find((i) => i.id === window.App.rota().param); return im ? im.nome : "Meus imóveis"; },
    numeros, TIPO, SIT, STATUS, urlSegura, formulario, localizar, registrar,
    abrir(id) { location.hash = "#imoveis/" + id; },
    montar(raiz) {
      // Vindo do mapa: abre direto a ficha do imóvel escolhido.
      try { const id = sessionStorage.getItem("mc-abrir-imovel"); if (id) { sessionStorage.removeItem("mc-abrir-imovel"); if (Loja.e.imoveis.some((i) => i.id === id)) history.replaceState(null, "", "#imoveis/" + id); } } catch (e) { /* ignora */ }
      const desenhar = () => {
        urls.forEach((u) => URL.revokeObjectURL(u)); urls = [];
        const y = window.scrollY, id = window.App.rota().param, im = id && Loja.e.imoveis.find((i) => i.id === id);
        document.querySelector(".cabeca").hidden = !!im;
        if (im) { window.App.escolher(im.id); ficha(raiz, im, desenhar); } else lista(raiz, desenhar);
        window.scrollTo(0, y);
      };
      desenhar();
    }
  };
})();
