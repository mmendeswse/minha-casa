/* agenda.js — compromissos da compra: os que você cria e os que o app calcula (parcelas da planta, entrega, garantias,
   depósito do mês e mudanças de regra). Exporta para o Google Agenda e para qualquer calendário (.ics). */
(function () {
  "use strict";
  const { num, esc, reais, hojeISO, dataBR, diasAte } = window.UI;
  const TIPOS = { visita: ["🏠", "Visita"], pagar: ["💸", "Pagamento"], prazo: ["⏳", "Prazo"], banco: ["🏦", "Banco"], papel: ["📄", "Documento"], obra: ["🏗️", "Obra"], outro: ["📌", "Outro"] };
  const pad = (n) => String(n).padStart(2, "0");
  const dia = (ym, d) => { const [a, m] = ym.split("-").map(Number), ult = new Date(a, m, 0).getDate(); return `${ym}-${pad(Math.min(d, ult))}`; };
  const nomeIm = (id) => (Loja.e.imoveis.find((i) => i.id === id) || {}).nome || "";

  // Compromissos calculados. O id é sempre o mesmo para o mesmo fato: marcar como feito vale nos outros aparelhos.
  function automaticos() {
    const e = Loja.e, l = [], hoje = hojeISO(), mes = hoje.slice(0, 7), P = window.Plan;
    const por = (id, data, tipo, titulo, det, extra = {}) => { if (data) l.push({ id: "a-" + id, auto: true, data, tipo, titulo, det, ...extra }); };
    // regras novas do programa com data marcada
    const vig = window.Dados.REGRAS.vigencia;
    if (vig && diasAte(vig) > -8 && diasAte(vig) < 200) por("regra-" + vig.replace(/-/g, ""), vig, "banco", "Regras novas do Minha Casa, Minha Vida", "Teto maior e juros menores começam a valer", { pg: "mcmv" });
    // depósito do mês
    if (num(e.perfil.guarda) > 0 && e.plano.compra) {
      const fez = (e.plano.aportes || []).some((a) => String(a.data).slice(0, 7) === mes && num(a.valor) > 0);
      if (!fez) por("dep-" + mes, dia(mes, 5) < hoje ? hoje : dia(mes, 5), "pagar", "Guardar o dinheiro do mês", `Meta: ${reais(num(e.perfil.guarda))}`, { pg: "plano" });
    }
    if (e.plano.compra) por("compra-" + e.plano.compra, dia(e.plano.compra, 1), "prazo", "Mês marcado para a compra", "Confira se a entrada fechou", { pg: "plano" });
    // compras na planta: ato, parcelas maiores, chaves e tolerância
    e.imoveis.forEach((im) => {
      if (im.status === "descartado") return;
      const f = ((e.planta || {})[im.id] || {}).fluxo, firme = ["proposta", "comprado"].includes(im.status);
      if (f && f.meu && firme && f.inicio && f.entrega) {
        const d = num(f.dia) || 10, N = P.mesesEntre(f.inicio, f.entrega), cada = num(f.cadaInter) || 12;
        if (num(f.ato)) por(`ato-${im.id}`, dia(f.inicio, d), "pagar", `Ato: ${im.nome}`, reais(num(f.ato)), { imovel: im.id, pg: "planta/" + im.id });
        for (let k = 1; k <= num(f.qtdInter); k++) por(`int-${im.id}-${k}`, dia(P.somarMeses(f.inicio, k * cada), d), "pagar", `${k}ª intermediária: ${im.nome}`, `${reais(num(f.inter))} mais INCC`, { imovel: im.id, pg: "planta/" + im.id });
        if (num(f.chaves) && N > 0) por(`cha-${im.id}`, dia(f.entrega, d), "pagar", `Parcela das chaves: ${im.nome}`, `${reais(num(f.chaves))} mais INCC`, { imovel: im.id, pg: "planta/" + im.id });
      }
      const ent = im.entrega || (f && f.entrega);
      if (ent && im.situacao === "planta") {
        por(`ent-${im.id}`, dia(ent, 28), "obra", `Entrega prevista: ${im.nome}`, "Data do contrato, sem a tolerância", { imovel: im.id, pg: "planta/" + im.id });
        if (firme) por(`tol-${im.id}`, P.comTolerancia(ent), "prazo", `Fim da tolerância: ${im.nome}`, "Passou daqui, você pode cobrar multa ou desistir com tudo de volta", { imovel: im.id, pg: "planta/" + im.id });
      }
      const v = (e.vistoria || {})[im.id];
      if (v && v.entrega && window.Paginas.vistoria) window.Paginas.vistoria.prazos(v).forEach(([t, d], i) => { if (d) por(`gar-${im.id}-${i}`, d.toLocaleDateString("sv"), "prazo", `${window.App ? window.App.semEmoji(t) : t}: ${im.nome}`, "Último dia para reclamar", { imovel: im.id, pg: "vistoria" }); });
    });
    // simulação oficial com mais de 60 dias
    const ult = (e.simulacoes || []).map((s) => s.data).filter(Boolean).sort().pop();
    if (ult && diasAte(ult) < -60) por("sim-" + ult.slice(0, 10), hoje, "banco", "Refazer a simulação da Caixa", `A última é de ${dataBR(ult.slice(0, 10))}`, { pg: "simulacoes" });
    return l;
  }
  // Tudo junto, em ordem de data. O que foi marcado ou apagado num item automático fica guardado pelo id.
  function itens() {
    const meus = Loja.e.agenda.filter((a) => !a.auto), marcas = new Map(Loja.e.agenda.filter((a) => a.auto).map((a) => [a.id, a]));
    const autos = automaticos().map((a) => ({ ...a, feito: !!(marcas.get(a.id) || {}).feito, oculto: !!(marcas.get(a.id) || {}).oculto })).filter((a) => !a.oculto);
    return [...meus, ...autos].filter((a) => a.data).sort((a, b) => (a.data + (a.hora || "99")).localeCompare(b.data + (b.hora || "99")));
  }
  const pendentes = () => itens().filter((a) => !a.feito && a.data <= hojeISO());
  const proximos = (n = 3) => itens().filter((a) => !a.feito).slice(0, n);
  function marcar(id, campo, v) {
    let a = Loja.e.agenda.find((x) => x.id === id);
    if (!a) { a = { id, auto: 1 }; Loja.e.agenda.push(a); }
    a[campo] = v; Loja.salvar();
  }
  const quando = (a) => { const d = diasAte(a.data); return (d === 0 ? "Hoje" : d === 1 ? "Amanhã" : d === -1 ? "Ontem" : d < 0 ? `Atrasado ${-d} dias` : d < 30 ? `Em ${d} dias` : dataBR(a.data, { month: "long", year: "numeric" })) + (a.hora ? `, ${a.hora}` : ""); };

  function linha(a) {
    const d = new Date(a.data + "T12:00:00"), f = diasAte(a.data), t = TIPOS[a.tipo] || TIPOS.outro;
    return `<div class="evento${a.feito ? " feito" : f < 0 ? " atrasado" : f <= 7 ? " perto" : ""}"><div class="dia"><b>${d.getDate()}</b><span>${d.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")}</span></div>
      <div class="txt"><b>${esc(a.titulo)}</b><small>${esc([quando(a), a.det || (a.imovel && !a.auto ? nomeIm(a.imovel) : t[1]), a.auto ? "" : a.local].filter(Boolean).join(". "))}</small></div>
      <button type="button" class="icone-btn" data-evento="${esc(a.id)}" aria-label="Opções: ${esc(a.titulo)}">${window.Icone("seta", "p")}</button></div>`;
  }

  /* ---------- calendário ---------- */
  const compacto = (iso) => iso.replace(/-/g, "");
  function linkGoogle(a) {
    const fim = new Date(a.data + "T" + (a.hora || "12:00") + ":00"); fim.setHours(fim.getHours() + 1);
    const dt = a.hora ? `${compacto(a.data)}T${a.hora.replace(":", "")}00/${compacto(fim.toLocaleDateString("sv"))}T${pad(fim.getHours())}${pad(fim.getMinutes())}00` : `${compacto(a.data)}/${compacto(new Date(new Date(a.data + "T12:00:00").getTime() + 864e5).toLocaleDateString("sv"))}`;
    const q = new URLSearchParams({ action: "TEMPLATE", text: a.titulo, dates: dt, details: [a.det, a.n, "Criado no Minha Casa"].filter(Boolean).join("\n"), location: a.local || "", ctz: "America/Sao_Paulo" });
    return "https://calendar.google.com/calendar/render?" + q.toString();
  }
  function ics(l) {
    const t = (s) => String(s || "").replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
    const agora = new Date().toISOString().replace(/[-:]|\.\d+/g, "");
    const ev = l.map((a) => {
      const seg = compacto(new Date(new Date(a.data + "T12:00:00").getTime() + 864e5).toLocaleDateString("sv"));
      return ["BEGIN:VEVENT", `UID:${a.id}@minha-casa`, `DTSTAMP:${agora}`, a.hora ? `DTSTART:${compacto(a.data)}T${a.hora.replace(":", "")}00` : `DTSTART;VALUE=DATE:${compacto(a.data)}`, a.hora ? "DURATION:PT1H" : `DTEND;VALUE=DATE:${seg}`,
        `SUMMARY:${t(a.titulo)}`, a.det || a.n ? `DESCRIPTION:${t([a.det, a.n].filter(Boolean).join("\n"))}` : "", a.local ? `LOCATION:${t(a.local)}` : "", "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t(a.titulo)}`, `TRIGGER:${a.hora ? "-PT2H" : "-PT15H"}`, "END:VALARM", "END:VEVENT"].filter(Boolean).join("\r\n");
    });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Minha Casa//pt-BR", "CALSCALE:GREGORIAN", "X-WR-CALNAME:Minha Casa", ...ev, "END:VCALENDAR", ""].join("\r\n");
  }
  function baixar(nome, texto, tipo) {
    const u = URL.createObjectURL(new Blob([texto], { type: tipo })), a = document.createElement("a");
    a.href = u; a.download = nome; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  }

  /* ---------- formulário e opções ---------- */
  function editar(a, depois, inicial = {}) {
    const novo = !a, d = a ? { ...a } : { data: hojeISO(), hora: "", tipo: "visita", imovel: "", titulo: "", local: "", n: "", ...inicial };
    const { modal, campo, selecao, aviso } = window.UI;
    modal(novo ? "Novo compromisso" : "Editar compromisso", `
      ${campo({ id: "titulo", rotulo: "O que é", valor: d.titulo, modo: "text", dica: "ex.: Visita ao decorado" })}
      <div class="par">${campo({ id: "data", rotulo: "Dia", valor: d.data, tipo: "date" })}${campo({ id: "hora", rotulo: "Hora (se tiver)", valor: d.hora, tipo: "time" })}</div>
      <div class="par">${selecao({ id: "tipo", rotulo: "Tipo", valor: d.tipo, opcoes: Object.entries(TIPOS).map(([k, [e, t]]) => [k, `${e} ${t}`]) })}${selecao({ id: "imovel", rotulo: "Imóvel", valor: d.imovel || "", opcoes: [["", "Nenhum"], ...Loja.e.imoveis.map((i) => [i.id, i.nome])] })}</div>
      ${campo({ id: "local", rotulo: "Endereço", valor: d.local, modo: "text" })}
      <div class="campo"><label for="n">Anotação</label><textarea id="n" data-k="n">${esc(d.n)}</textarea></div>`, {
      aoSalvar(m) {
        m.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!/^\d{4}-\d{2}-\d{2}$/.test(d.data)) { aviso("Escolha o dia"); return false; }
        const im = Loja.e.imoveis.find((i) => i.id === d.imovel);
        if (!d.titulo) d.titulo = (TIPOS[d.tipo] || TIPOS.outro)[1] + (im ? ": " + im.nome : "");
        if (!d.local && im && d.tipo === "visita") d.local = im.endereco || "";
        if (novo) { d.id = Loja.novoId(); d.criado = new Date().toISOString(); Loja.e.agenda.push(d); if (im && d.tipo === "visita" && (!im.status || im.status === "analise")) im.status = "visita"; } else Object.assign(a, d);
        Loja.salvar(); aviso(novo ? "Compromisso guardado" : "Compromisso atualizado"); if (depois) depois();
      }
    });
  }
  function opcoes(id, depois) {
    const a = itens().find((x) => x.id === id); if (!a) return;
    const f = window.App.abrirFolha(`<h3>${esc(a.titulo)}</h3><p>${esc([dataBR(a.data, { weekday: "long", day: "numeric", month: "long", year: "numeric" }), a.hora, a.det, a.local, a.n].filter(Boolean).join(". "))}</p>
      <div class="botoes cheios pad-t"><button type="button" class="btn primario" data-o="feito">${window.Icone("ok")}${a.feito ? "Marcar como pendente" : "Marcar como feito"}</button>
        ${a.pg ? `<a class="btn" href="#${esc(a.pg)}">Abrir no app</a>` : ""}
        <a class="btn" href="${esc(linkGoogle(a))}" target="_blank" rel="noopener noreferrer">Pôr no Google Agenda</a>
        ${a.auto ? "" : '<button type="button" class="btn" data-o="editar">Editar</button>'}
        <button type="button" class="btn perigo" data-o="apagar">${a.auto ? "Não mostrar mais" : "Apagar"}</button></div>`, a.titulo);
    f.querySelectorAll("[data-o]").forEach((b) => (b.onclick = () => {
      const o = b.dataset.o; window.App.fecharFolha();
      if (o === "feito") { marcar(a.id, "feito", !a.feito); if (!a.feito) window.UI.vibrar(); window.UI.aviso(a.feito ? "Voltou para a lista" : "Feito", ["Desfazer", () => { marcar(a.id, "feito", !!a.feito); depois(); }]); }
      if (o === "editar") { editar(Loja.e.agenda.find((x) => x.id === a.id), depois); return; }
      if (o === "apagar") {
        if (a.auto) marcar(a.id, "oculto", true); else { Loja.e.agenda = Loja.e.agenda.filter((x) => x.id !== a.id); Loja.salvar(); }
        window.UI.aviso("Tirado da agenda", ["Desfazer", () => { if (a.auto) marcar(a.id, "oculto", false); else { Loja.e.agenda.push(a); Loja.salvar(); } depois(); }]);
      }
      depois();
    }));
  }
  const ligar = (raiz, depois) => raiz.querySelectorAll("[data-evento]").forEach((b) => (b.onclick = () => opcoes(b.dataset.evento, depois)));

  window.Agenda = { TIPOS, itens, automaticos, pendentes, proximos, linha, ligar, editar, ics, linkGoogle, baixar, quando };
})();
