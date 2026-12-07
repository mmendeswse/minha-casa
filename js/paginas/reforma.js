/* Reforma depois das chaves: as etapas na ordem certa, com fornecedor, orçamento, pagamentos, datas e anexos. */
(function () {
  "use strict";
  const { esc, num, brl, card, kpi, campo, alertas, aviso, modal, copiar } = window.UI;
  const D = window.Dados, C = window.Calc;
  const S = D.REFORMA_STATUS;
  const escolhaDet = {}; // blocos de detalhes que você abriu (true) ou fechou (false), por etapa
  const dataTxt = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR") : "");

  const doImovel = (id) => {
    const r = (Loja.e.reforma[id] = Loja.e.reforma[id] || {});
    r.etapas = r.etapas || {}; r.extras = r.extras || [];
    return r;
  };
  // Lista única: as 10 etapas fixas + as extras que você criou (no fim, ou depois da etapa escolhida).
  function etapas(r) {
    const fixas = D.REFORMA.map(([id, ic, titulo, porque, cuidados, guardar, depende]) => ({ id, ic, titulo, porque, cuidados, guardar, depende, fixa: true, ...(r.etapas[id] || {}) }));
    const extras = r.extras.map((x) => ({ ic: "🧰", porque: "Etapa que você acrescentou.", cuidados: [], guardar: "Orçamento, contrato e fotos", depende: [], ...x, fixa: false }));
    return fixas.concat(extras);
  }
  function resumo(id) {
    const im = Loja.e.imoveis.find((i) => i.id === id);
    if (!im || !Loja.e.reforma[id]) return null;
    const l = etapas(doImovel(id));
    return { lista: l, ...C.reformaResumo(l, num), iniciada: l.some((e) => e.s || num(e.orcado) || num(e.pago)) };
  }
  function texto(im, l, r) {
    const linhas = [`REFORMA — ${im.nome}`, ""];
    l.forEach((e, i) => {
      const [ic, st] = S[e.s || ""];
      linhas.push(`${i + 1}. ${e.titulo} — ${ic} ${st}${e.fornecedor ? " · " + e.fornecedor : ""}${num(e.orcado) ? " · orçado " + brl(num(e.orcado)) : ""}${num(e.pago) ? " · pago " + brl(num(e.pago)) : ""}${e.inicio ? " · de " + dataTxt(e.inicio) : ""}${e.fim ? " até " + dataTxt(e.fim) : ""}`);
      if (e.n) linhas.push("   " + e.n);
    });
    linhas.push("", `Orçado: ${brl(r.orcado)} · Pago: ${brl(r.pago)} · A pagar: ${brl(r.aPagar)}`);
    return linhas.join("\n");
  }

  window.Paginas.reforma = {
    titulo: "🛠️ Reforma",
    resumo, doImovel,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), im = Loja.e.imoveis.find((i) => i.id === id);
        if (!im) {
          raiz.innerHTML = `${window.App.seletor("Escolha o imóvel da reforma.")}${card("🏠 Escolha um imóvel", `<div class="empty">A reforma é guardada por imóvel.<br>Escolha acima ou <a href="#imoveis">cadastre um imóvel</a>.</div>`)}`;
          window.App.ligarSeletor(raiz, desenhar); return;
        }
        const ref = doImovel(id), l = etapas(ref), r = C.reformaResumo(l, num);
        const nome = Object.fromEntries(l.map((e) => [e.id, e.titulo]));
        const fora = Object.fromEntries(r.foraDeOrdem.map((x) => [x.id, x.antes]));
        const avisos = [];
        if (r.foraDeOrdem.length) avisos.push(["aviso", "Etapa começada fora da ordem", r.foraDeOrdem.map((x) => `${nome[x.id]} antes de ${x.antes.map((a) => nome[a]).join(" e ")}`).join(" · ") + ". Pode exigir refazer serviço."]);
        if (r.acimaDoOrcado) avisos.push(["perigo", "Pagamentos acima do orçado", `Você já pagou ${brl(r.pago - r.orcado)} a mais do que o orçamento somado.`]);
        if ((ref.etapas.art || {}).s !== "feito" && l.some((e) => ["retirada", "teto", "imper", "pisos"].includes(e.id) && (e.s === "andamento" || e.s === "feito")))
          avisos.push(["perigo", "Obra sem plano de reforma aprovado", "Em prédio, a reforma precisa de plano com responsável técnico entregue ao condomínio antes de começar (ABNT NBR 16280)."]);

        const cartao = (e, i) => {
          const [ic, st] = S[e.s || ""], k = e.id;
          return card(`${i + 1}. ${e.ic} ${esc(e.titulo)}`, `
            <div class="estados" role="group" aria-label="Situação: ${esc(e.titulo)}">${Object.entries(S).map(([v, [ic2, t]]) => `<button type="button" data-st="${k}" data-v="${v}" class="${(e.s || "") === v ? "ativo " + (v === "feito" ? "ok" : v === "na" ? "na" : v === "andamento" ? "falta" : "") : ""}" aria-pressed="${(e.s || "") === v}">${ic2} ${t}</button>`).join("")}</div>
            ${fora[k] ? alertas([["aviso", "Fora da ordem", `Normalmente vem depois de: ${fora[k].map((a) => nome[a]).join(", ")}.`]]) : ""}
            <p class="nota">🧭 ${esc(e.porque)}</p>
            <details class="rf-det" data-det="${k}"${(escolhaDet[k] !== undefined ? escolhaDet[k] : e.s === "andamento" || (r.proxima && r.proxima.id === k)) ? " open" : ""}><summary>💰 Fornecedor, valores, datas e anexos</summary>
            <div class="par">${campo({ id: `rf-${k}-fornecedor`, rotulo: "Fornecedor ou profissional", valor: e.fornecedor || "", modo: "text" })}${campo({ id: `rf-${k}-contato`, rotulo: "Contato", valor: e.contato || "", modo: "text" })}</div>
            <div class="par">${campo({ id: `rf-${k}-orcado`, rotulo: "Orçado (R$)", valor: e.orcado || "" })}${campo({ id: `rf-${k}-pago`, rotulo: "Já pago (R$)", valor: e.pago || "" })}</div>
            <div class="par">${campo({ id: `rf-${k}-inicio`, rotulo: "Início", valor: e.inicio || "", tipo: "date", modo: "text" })}${campo({ id: `rf-${k}-fim`, rotulo: "Fim", valor: e.fim || "", tipo: "date", modo: "text" })}</div>
            <div class="campo"><label for="rf-${k}-n">Anotações</label><textarea id="rf-${k}-n" data-k="rf-${k}-n" rows="2" placeholder="Combinado, garantia do serviço, pendências">${esc(e.n || "")}</textarea></div>
            <p class="nota">📎 Guarde: ${esc(e.guardar)}</p><div data-anexos="${k}"></div></details>
            ${e.cuidados.length ? `<details><summary>⚠️ Cuidados nesta etapa</summary><ul class="lista">${e.cuidados.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></details>` : ""}
            ${e.fixa ? "" : `<div class="botoes pad-t"><button class="btn pequeno perigo" data-del="${k}">🗑️ Remover etapa</button></div>`}`,
            { sub: `${ic} ${st}${num(e.orcado) ? " · orçado " + brl(num(e.orcado)) : ""}${num(e.pago) ? " · pago " + brl(num(e.pago)) : ""}`, classe: `etapa-reforma st-${e.s || "afazer"}` });
        };

        const kpis = (x) => `<div class="kpi-row" id="kpisReforma">
            ${kpi({ rotulo: "🛠️ Etapas feitas", valor: `${x.feitas} de ${x.total}`, sub: x.proxima ? "Próxima: " + x.proxima.titulo : "Reforma concluída", fracao: x.total ? x.feitas / x.total : 0, cor: "var(--up)" })}
            ${kpi({ rotulo: "💰 Orçado", valor: brl(x.orcado), sub: "Soma das etapas que vai fazer" })}
            ${kpi({ rotulo: "💸 Pago", valor: brl(x.pago), sub: x.orcado ? `A pagar: ${brl(x.aPagar)}` : "Informe os orçamentos", fracao: x.orcado ? Math.min(1, x.pago / x.orcado) : 0, cor: x.acimaDoOrcado ? "var(--down)" : "var(--acc)" })}
          </div>`;
        raiz.innerHTML = `${window.App.seletor("A reforma fica salva por imóvel.")}
          ${kpis(r)}
          ${avisos.length ? alertas(avisos) : alertas([["info", "Antes de quebrar qualquer coisa", "Faça a vistoria de entrega, fotografe tudo e confira no manual do proprietário o que pode fazer você perder a garantia da construtora."]])}
          <div class="barra pad-t"><span class="dim">Ordem recomendada: cada etapa prepara a seguinte. Toque no título para recolher as que já terminou.</span>
            <div class="botoes"><button class="btn" id="novaEtapa">➕ Etapa extra</button><button class="btn" id="copiarRef">📋 Copiar cronograma</button></div></div>
          ${l.map(cartao).join('<div class="espaco"></div>')}
          <div class="espaco"></div>
          ${card("📌 Dicas para qualquer etapa", `<ul class="lista">
            <li>Orçamento e contrato por escrito, com prazo, valor, forma de pagamento e garantia do serviço.</li>
            <li>Pague por etapa entregue; não pague tudo adiantado.</li>
            <li>Peça nota fiscal: defeito em serviço pode ser reclamado em até 90 dias (CDC, art. 26).</li>
            <li>Siga os horários e as regras de obra do regimento interno do condomínio.</li></ul>`)}`;

        window.App.ligarSeletor(raiz, desenhar);
        raiz.querySelectorAll("[data-det]").forEach((d) => d.addEventListener("toggle", () => { escolhaDet[d.dataset.det] = d.open; }));
        // Campos: data-k = "rf-<etapa>-<campo>"
        raiz.querySelectorAll('[data-k^="rf-"]').forEach((el) => el.addEventListener("input", () => {
          const [, k, campoNome] = el.dataset.k.match(/^rf-([\w]+)-(\w+)$/) || [];
          if (!k) return;
          const extra = ref.extras.find((x) => x.id === k), alvo = extra || (ref.etapas[k] = ref.etapas[k] || {});
          alvo[campoNome] = el.value; Loja.salvar();
        }));
        // Valores: atualiza só os totais e o subtítulo da etapa, sem redesenhar (o foco continua no campo).
        raiz.querySelectorAll('[data-k^="rf-"][data-k$="-orcado"], [data-k^="rf-"][data-k$="-pago"]').forEach((el) => el.addEventListener("input", () => {
          const l2 = etapas(ref), r2 = C.reformaResumo(l2, num), k = el.dataset.k.split("-")[1], e = l2.find((x) => x.id === k);
          const box = raiz.querySelector("#kpisReforma"); if (box) box.outerHTML = kpis(r2);
          const sub = el.closest(".card").querySelector(":scope > header .sub"), [ic, st] = S[e.s || ""];
          if (sub) sub.textContent = `${ic} ${st}${num(e.orcado) ? " · orçado " + brl(num(e.orcado)) : ""}${num(e.pago) ? " · pago " + brl(num(e.pago)) : ""}`;
        }));
        raiz.querySelectorAll("[data-st]").forEach((b) => (b.onclick = () => {
          const k = b.dataset.st, extra = ref.extras.find((x) => x.id === k), alvo = extra || (ref.etapas[k] = ref.etapas[k] || {});
          alvo.s = alvo.s === b.dataset.v ? "" : b.dataset.v;
          if (alvo.s === "andamento" && !alvo.inicio) alvo.inicio = new Date().toLocaleDateString("sv");
          if (alvo.s === "feito" && !alvo.fim) alvo.fim = new Date().toLocaleDateString("sv");
          Loja.salvar(); const y = window.scrollY; desenhar(); window.scrollTo(0, y);
        }));
        l.forEach((e) => { const el = raiz.querySelector(`[data-anexos="${e.id}"]`); if (el) window.Midia.painel(el, id, "ref:" + e.id, { rotulo: "Orçamento, contrato, ART ou foto" }); });
        raiz.querySelector("#copiarRef").onclick = () => copiar(texto(im, l, r));
        raiz.querySelector("#novaEtapa").onclick = () => modal("➕ Etapa extra", campo({ id: "nomeExtra", rotulo: "Nome da etapa", valor: "", modo: "text", dica: "ex.: Infraestrutura de ar-condicionado" }), {
          ok: "Adicionar", aoSalvar(m) {
            const t = m.querySelector("#nomeExtra").value.trim();
            if (!t) { aviso("Dê um nome à etapa"); return false; }
            ref.extras.push({ id: Loja.novoId(), titulo: t.slice(0, 80), s: "" }); Loja.salvar(); desenhar();
          }
        });
        raiz.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => modal("Remover etapa", "<p>Remover esta etapa e os anexos dela?</p>", {
          ok: "Remover", perigo: true, aoSalvar() {
            ref.extras = ref.extras.filter((x) => x.id !== b.dataset.del);
            window.Midia.listar(id, "ref:" + b.dataset.del).then((ls) => Promise.all(ls.map((x) => window.Midia.apagar(x.id))));
            Loja.salvar(); desenhar();
          }
        })));
      };
      desenhar();
    }
  };
})();
