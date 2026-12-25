/* Vistoria de entrega: itens com fotos, prazos de garantia, lista de pendências e obrigações da construtora. */
(function () {
  "use strict";
  const { esc, card, kpi, campo, ligar, alertas, copiar } = window.UI;
  const D = window.Dados;
  let filtro = null; // sem escolha: no modo simples começa nos essenciais
  const filtroAtual = () => filtro || (window.App && window.App.modo === "simples" ? "essenciais" : "todos");

  const dataTxt = (d) => (d ? d.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "—");
  const somar = (iso, dias, anos = 0) => { const d = new Date(iso + "T12:00:00"); d.setFullYear(d.getFullYear() + anos); d.setDate(d.getDate() + dias); return d; };
  const faltam = (d) => Math.ceil((d - new Date()) / 864e5);

  const doImovel = (id) => {
    const v = (Loja.e.vistoria[id] = Loja.e.vistoria[id] || {});
    v.itens = v.itens || {};
    return v;
  };

  function pendencias(id) {
    const v = doImovel(id);
    return D.VISTORIA.flatMap(([e, g, l]) => l.filter(([k]) => (v.itens[k] || {}).s === "defeito").map(([k, t]) => ({ k, grupo: `${e} ${g}`, item: t, nota: (v.itens[k] || {}).n || "" })));
  }

  // Pronto para receber as chaves? Lê o que foi marcado e diz o que fazer no termo.
  function veredito(id) {
    const v = doImovel(id), it = (k) => (v.itens[k] || {}).s, p = pendencias(id);
    const ess = D.VISTORIA.flatMap(([, , l]) => l).filter(([, , , e]) => e), pend = ess.filter(([k]) => !it(k));
    const r = [];
    if (it("vpo") === "defeito") r.push(["perigo", "Recuse por escrito", "O prédio não está pronto para morar. Entregue a recusa com os motivos e guarde o protocolo."]);
    if (it("ven") !== "ok") r.push(["aviso", "Elétrica e hidráulica sem teste", "Sem energia e água ligadas, escreva no termo que esses itens não puderam ser testados e marque nova vistoria."]);
    if (p.length) r.push(["aviso", `Receba só com ressalvas: ${window.UI.qtd(p.length, "defeito", "defeitos")}`, "Todos no termo, com foto e prazo de reparo; depois, confira na revistoria."]);
    if (pend.length) r.push(["info", `Faltam ${window.UI.qtd(pend.length, "item essencial", "itens essenciais")}`, pend.slice(0, 4).map(([, t]) => t).join("; ") + (pend.length > 4 ? "…" : "")]);
    if (!r.length) r.push(["sucesso", "Pode dar o OK", "Nenhum defeito anotado nos itens vistos. Guarde o termo assinado e o manual do proprietário."]);
    return r;
  }

  function prazos(v) {
    if (!v.entrega) return [];
    return [
      ["🔍 Defeitos aparentes", somar(v.entrega, 90), "90 dias após a entrega (CDC, art. 26)"],
      ["🕳️ Defeitos ocultos", null, "90 dias depois de descobrir o defeito (CDC, art. 26, § 3º)"],
      ["🏗️ Solidez e segurança", somar(v.entrega, 0, 5), "5 anos após a entrega (Código Civil, art. 618). Ao notar o problema, notifique logo: o mesmo artigo fala em 180 dias"]
    ];
  }

  function textoPendencias(im, v, p) {
    const c = Loja.e.construtoras.find((x) => x.id === im.construtoraId);
    return [`À ${c ? c.nome : "construtora"}`, "", `Assunto: pendências da vistoria do imóvel ${im.nome}${im.endereco ? ", " + im.endereco : ""}`, "",
      `Na vistoria realizada em ${v.data ? new Date(v.data + "T12:00:00").toLocaleDateString("pt-BR") : "___/___/____"}${v.quem ? ", acompanhada por " + v.quem : ""}, foram encontrados os seguintes defeitos:`, "",
      ...p.map((x, i) => `${i + 1}. ${x.grupo.replace(/^\S+\s/, "")}: ${x.item}${x.nota ? ": " + x.nota : ""}`), "",
      ...(((v.itens.ven || {}).s !== "ok") ? ["Registro que as instalações elétricas e hidráulicas não puderam ser testadas por falta de energia ou água no dia da vistoria.", ""] : []),
      "Solicito o reparo em até 30 dias, com agendamento prévio, nos termos do Código de Defesa do Consumidor (arts. 18 e 26) e do Código Civil (art. 618). Fotos e vídeos estão guardados e podem ser enviados.",
      "Peço confirmação de recebimento com número de protocolo.", "", "Atenciosamente,", ""].join("\n");
  }

  window.Paginas.vistoria = {
    titulo: "🔦 Vistoria e garantias",
    pendencias, prazos, doImovel, veredito,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), im = Loja.e.imoveis.find((i) => i.id === id);
        if (!im) {
          raiz.innerHTML = `${window.App.seletor("Escolha o imóvel da vistoria.")}${card("🏠 Escolha um imóvel", `<div class="empty">A vistoria é guardada por imóvel.<br>Escolha acima ou <a href="#imoveis">cadastre um imóvel</a>.</div>`)}`;
          window.App.ligarSeletor(raiz, desenhar); return;
        }
        const v = doImovel(id), p = pendencias(id), pz = prazos(v);
        const todos = D.VISTORIA.flatMap(([, , l]) => l), feitos = todos.filter(([k]) => (v.itens[k] || {}).s).length;
        const grupos = D.VISTORIA.map(([e, g, l], gi) => {
          const vis = l.filter(([k, , , crit]) => { const s = (v.itens[k] || {}).s; return filtroAtual() === "defeitos" ? s === "defeito" : filtroAtual() === "pendentes" ? !s : filtroAtual() === "essenciais" ? crit : true; });
          if (!vis.length) return "";
          return card(`${gi + 1}. ${e} ${esc(g)}`, vis.map(([k, t, como, crit]) => { const m = v.itens[k] || {}; return `<div class="item ${m.s === "defeito" ? "problema" : m.s || ""}">
              <div class="item-txt"><b>${esc(t)}</b>${crit ? ' <span class="selo-tag selo-pendente">⭐ essencial</span>' : ""}<span>${esc(como)}</span></div>
              <div class="estados" role="group" aria-label="${esc(t)}">${[["ok", "✅ OK"], ["defeito", "🚩 Defeito"], ["na", "➖ Não se aplica"]].map(([s, txt]) => `<button type="button" data-it="${k}" data-v="${s}" class="${m.s === s ? "ativo " + (s === "defeito" ? "problema" : s) : ""}" aria-pressed="${m.s === s}">${txt}</button>`).join("")}</div>
              <input class="nota-item" data-nota="${k}" value="${esc(m.n)}" placeholder="O que viu: cômodo, tamanho, desde quando" aria-label="Anotação: ${esc(t)}">
              ${m.s === "defeito" ? `<div class="vist-anexos" data-anexos="${k}"></div>` : ""}</div>`; }).join(""), { pad: false, sub: `${l.filter(([k]) => (v.itens[k] || {}).s).length} de ${l.length} vistos` });
        }).filter(Boolean).join('<div class="espaco"></div>');

        raiz.innerHTML = `${window.App.seletor("A vistoria e os prazos ficam salvos por imóvel.")}
          <div class="kpi-row">
            ${kpi({ rotulo: "🔦 Itens vistoriados", valor: `${feitos} de ${todos.length}`, fracao: feitos / todos.length, cor: "var(--up)" })}
            ${kpi({ rotulo: "🚩 Defeitos", valor: String(p.length), sub: p.length ? "Não assine o termo sem anotar" : "Nenhum anotado", fracao: todos.length ? p.length / todos.length : 0, cor: "var(--down)" })}
            ${kpi({ rotulo: "⏳ Prazo para defeitos aparentes", valor: pz.length ? (faltam(pz[0][1]) > 0 ? faltam(pz[0][1]) + " dias" : "encerrado") : "—", sub: pz.length ? "até " + dataTxt(pz[0][1]) : "Informe a data das chaves" })}
          </div>
          ${alertas(veredito(id))}<div class="espaco"></div>
          <div class="grid"><div class="c5">${card("📅 Datas da entrega", `
              <div class="par">${campo({ id: "data", rotulo: "Data da vistoria", valor: v.data, tipo: "date", modo: "text" })}${campo({ id: "entrega", rotulo: "Entrega das chaves", valor: v.entrega, tipo: "date", modo: "text" })}</div>
              ${campo({ id: "quem", rotulo: "Quem acompanhou (engenheiro, arquiteto)", valor: v.quem, modo: "text" })}
              ${pz.length ? `<ul class="prazos">${pz.map(([t, d, base]) => `<li><b>${t}</b><span>${d ? `até ${dataTxt(d)}, ${faltam(d) > 0 ? faltam(d) + " dias restantes" : "prazo encerrado"}` : "conta a partir da descoberta"}</span><small>${esc(base)}</small></li>`).join("")}</ul>` : `<p class="nota">Informe a data das chaves para ver os prazos de garantia.</p>`}
              <p class="nota">📎 Termo de vistoria, manual do proprietário e laudo:</p><div id="anexosVist"></div>`, { sub: "Salvo automaticamente" })}
              <div class="espaco"></div>
              ${card("📋 Como receber as chaves", D.VISTORIA_REGRAS.map(([t, d]) => `<div class="texto"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("") + `<div class="pad2">${window.UI.fontes("vistoriaRessalva", "vistoriaCreci", "entregaLegitima", "nbr14037")}</div>`, { pad: false })}
              <div class="espaco"></div>
              ${card("🧰 Leve no dia da vistoria", `<ul class="lista">${D.VISTORIA_LEVAR.map((t) => `<li>${esc(t)}</li>`).join("")}</ul><p class="nota">Siga os grupos na ordem: energia e documentos primeiro, depois do teto ao piso, e por fim acabamentos e áreas comuns.</p>`)}
              ${(() => { const rf = window.Paginas.reforma && window.Paginas.reforma.resumo(id); return rf && rf.iniciada ? `<div class="espaco"></div>${card("📝 Suas anotações de reforma", `<p class="nota">Você registrou ${window.UI.qtd(rf.feitas, "etapa", "etapas")} e ${window.UI.brl(rf.orcado)} orçados em Reforma. Elas continuam guardadas.</p><div class="botoes"><a class="btn" href="#reforma">Abrir anotações</a></div>`)}` : ""; })()}
              <div class="espaco"></div>
              ${card("🚩 Pendências para a construtora", p.length ? alertas(p.map((x) => ["perigo", `${x.grupo}: ${x.item}`, x.nota || "Sem anotação: descreva o defeito"])) + `<div class="botoes pad2"><button class="btn primario" id="copiarPend">Copiar carta de pendências</button></div>`
                : `<div class="empty">Nenhum defeito marcado.</div>`, { pad: false, sub: "Envie por escrito e guarde o protocolo" })}
              <div class="espaco"></div>
              ${card("🏗️ Obrigações da construtora", `<ul class="lista">${window.Analise.OBRIGACOES.construtora.map(([t, base]) => `<li>${esc(t)} <span class="dim">(${esc(base)})</span></li>`).join("")}</ul>
                <p class="nota">Se ela não reparar: registre no Procon e no Consumidor.gov, envie notificação extrajudicial e procure o Juizado Especial (até 40 salários mínimos) ou um advogado. No MCMV, a Caixa pode responder junto.</p>`)}</div>
            <div class="c7"><div class="barra"><div class="abas">${[["todos", "📚 Todos"], ["essenciais", "⭐ Essenciais"], ["pendentes", "⏳ Pendentes"], ["defeitos", "🚩 Defeitos"]].map(([f, t]) => `<button data-filtro="${f}" class="${filtroAtual() === f ? "ativo" : ""}" aria-pressed="${filtroAtual() === f}">${t}</button>`).join("")}</div>
              <button class="btn" id="imprimir">Imprimir</button></div>
              ${grupos || card("Nada neste filtro", `<div class="empty">Escolha outro filtro.</div>`)}</div></div>`;

        window.App.ligarSeletor(raiz, desenhar);
        ligar(raiz.querySelector(".c5 .card"), v, (k) => { if (k === "entrega") desenhar(); });
        window.Midia.painel(raiz.querySelector("#anexosVist"), id, "vistoria", { rotulo: "Anexar" });
        raiz.querySelectorAll("[data-anexos]").forEach((el) => window.Midia.painel(el, id, "vist:" + el.dataset.anexos, { rotulo: "Foto ou vídeo do defeito", aceitar: "image/*,video/*" }));
        raiz.querySelectorAll("[data-filtro]").forEach((b) => (b.onclick = () => { filtro = b.dataset.filtro; desenhar(); }));
        raiz.querySelectorAll("[data-it]").forEach((b) => (b.onclick = () => {
          const k = b.dataset.it, m = (v.itens[k] = v.itens[k] || {});
          m.s = m.s === b.dataset.v ? "" : b.dataset.v; Loja.salvar();
          const y = window.scrollY; desenhar(); window.scrollTo(0, y);
          const n = raiz.querySelector(`[data-it="${k}"][data-v="${b.dataset.v}"]`); if (n) n.focus({ preventScroll: true });
        }));
        raiz.querySelectorAll("[data-nota]").forEach((i) => i.addEventListener("input", () => { (v.itens[i.dataset.nota] = v.itens[i.dataset.nota] || {}).n = i.value; Loja.salvar(); }));
        const cp = raiz.querySelector("#copiarPend"); if (cp) cp.onclick = () => copiar(textoPendencias(im, v, p));
        raiz.querySelector("#imprimir").onclick = () => window.print();
      };
      desenhar();
    }
  };
})();
