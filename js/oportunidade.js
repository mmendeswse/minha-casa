/* oportunidade.js — nota de 0 a 100 de cada imóvel: preço contra o que se paga na região, bolso, metrô, condomínio,
   segurança da compra e gosto. Critério sem dado não derruba a nota: sai da conta e o app diz o que falta. */
(function () {
  "use strict";
  const { num, reais, pct, esc } = window.UI;
  const NOMES = { preco: "Preço contra a região", bolso: "Cabe no seu bolso", metro: "Metrô ou trem", trabalho: "Tempo até o trabalho", condominio: "Condomínio", seguranca: "Segurança da compra", gosto: "O quanto você gostou" };
  const FALTA = { preco: "Informe preço, endereço com número ou CEP, e a área.", bolso: "Preencha preço e a sua renda no perfil.", metro: "Informe o endereço e toque em Localizar.", trabalho: "Informe os minutos até o trabalho.", condominio: "Informe condomínio e área.", seguranca: "Comece o checklist ou a investigação da construtora.", gosto: "Dê estrelas depois da visita." };
  const pesos = () => { const u = (Loja.e.plano && Loja.e.plano.pesos) || {}, r = { ...window.Plan.PESOS }; Object.keys(r).forEach((k) => { if (u[k] !== undefined && u[k] !== "") r[k] = num(u[k]); }); return r; };
  const E = () => window.Plan.ESCALAS;
  const memo = new Map();

  function seguranca(im) {
    const ck = window.Paginas.checklist.resumo(im.id), pend = window.Paginas.checklist.pendenciasCriticas(im.id), ct = Loja.e.construtoras.find((c) => c.id === im.construtoraId);
    const vistos = ck.ok + ck.problemas, neg = ct ? (ct.fatos || []).filter((f) => f.tipo === "neg").length : 0, pos = ct ? (ct.fatos || []).filter((f) => f.tipo === "pos").length : 0;
    if (vistos < 4 && !neg && !pos) return { nota: null };
    const partes = [];
    if (vistos >= 4) partes.push(Math.max(0, 10 * (ck.ok / Math.max(1, ck.ok + ck.problemas)) - ck.problemas * 1.5 - Math.min(3, pend.filter((p) => p.problema).length)));
    if (neg || pos) partes.push(Math.max(0, Math.min(10, 7 + pos - neg * 2)));
    const nota = partes.reduce((a, b) => a + b, 0) / partes.length;
    return { nota, texto: [vistos >= 4 ? `${ck.ok} itens certos e ${ck.problemas} com problema no checklist` : "", ct ? `${ct.nome}: ${neg} sinal${neg === 1 ? "" : "is"} de alerta` : ""].filter(Boolean).join(". ") + "." };
  }

  async function calcular(im) {
    const itens = [], n = window.Paginas.imoveis.numeros(im), cap = window.Paginas.perfil.capacidade();
    let ref = null, metro = null;
    try { ref = await window.SP.referencia(im, num); } catch (e) { ref = null; }
    if (ref && ref.ref && n.preco) {
      const d = ref.difere, aprox = Math.abs(d) < 0.02;
      itens.push({ id: "preco", nota: window.Plan.escala(d, E().preco), texto: `${ref.texto} ${reais(ref.ref)}. Este está ${aprox ? "no mesmo nível" : `${pct(Math.abs(d), 0)} ${d < 0 ? "mais barato" : "mais caro"}`}.`, aproximado: ref.confianca === "estimativa" || ref.confianca === "baixa" });
    } else itens.push({ id: "preco", nota: null });
    if (cap.renda && n.preco && n.mensal) { const r = n.mensal / cap.parcela; itens.push({ id: "bolso", nota: window.Plan.escala(r, E().bolso), texto: `Cerca de ${reais(n.mensal)} por mês com condomínio e IPTU, ${pct(n.mensal / cap.renda, 0)} da sua renda bruta. ${n.passa ? `Só a parcela já passa dos ${pct(cap.R.limiteRenda, 0)} que o banco aceita.` : `A parcela (tabela ${n.tabela}) fica dentro dos ${pct(cap.R.limiteRenda, 0)} do banco.`}` }); }
    else itens.push({ id: "bolso", nota: null });
    if (window.Geo.temCoord(im)) {
      try { metro = await window.SP.metroPerto(+im.lat, +im.lon); } catch (e) { metro = null; }
    }
    if (metro && metro.aberta && metro.aberta.m < 40000) {
      const a = metro.aberta, o = metro.obra, ab = window.Plan.escala(a.m, E().metro), ob = o ? 0.8 * window.Plan.escala(o.m, E().metro) : 0;
      const min = Math.max(1, Math.round((a.m * 1.25) / 80));
      itens.push({ id: "metro", nota: Math.max(ab, ob), texto: `${window.Geo.distanciaTxt(a.m)} da estação ${a.e.nome}${a.m < 2500 ? `, cerca de ${min} min a pé` : ""}.${o ? ` Em obra: ${o.e.nome}, a ${window.Geo.distanciaTxt(o.m)}${o.e.abre ? `, prevista para ${o.e.abre}` : ""}.` : ""}` });
    } else itens.push({ id: "metro", nota: null });
    const tr = num(im.trabalhoMin); itens.push(tr ? { id: "trabalho", nota: window.Plan.escala(tr, E().trabalho), texto: `${tr} minutos por viagem.` } : { id: "trabalho", nota: null });
    const cd = num(im.condominio); itens.push(cd && n.area ? { id: "condominio", nota: window.Plan.escala(cd / n.area, E().condominio), texto: `${reais(cd)} por mês, ${reais(cd / n.area)} por m².` } : { id: "condominio", nota: null });
    itens.push({ id: "seguranca", ...seguranca(im) });
    itens.push(im.estrelas ? { id: "gosto", nota: im.estrelas * 2, texto: `Você deu ${im.estrelas} de 5 estrelas.` } : { id: "gosto", nota: null });
    const r = window.Plan.notaOportunidade(itens, pesos());
    r.itens.forEach((i) => { i.nome = NOMES[i.id]; i.falta = FALTA[i.id]; });
    // com metade dos critérios ou preço só aproximado, a nota alta é promessa, não certeza
    const pr = r.itens.find((i) => i.id === "preco");
    if (r.rotulo === "Oportunidade rara" && (r.confianca < 0.75 || !pr || pr.nota === null || pr.aproximado)) { r.rotulo = "Promissor"; r.promessa = true; }
    r.ref = ref; r.metro = metro;
    r.classe = r.rotulo === "Faltam dados" ? "" : r.promessa ? "boa" : r.nota >= 80 ? "rara" : r.nota >= 68 ? "boa" : r.nota >= 52 ? "media" : "fraca";
    r.resumo = resumir(r) + (r.promessa ? ". Complete os dados para confirmar" : "");
    return r;
  }
  // Uma frase: o que puxa a nota para cima e para baixo.
  function resumir(r) {
    const T = { preco: ["preço bom para a região", "preço acima da região"], bolso: ["cabe com folga", "pesa no bolso"], metro: ["perto do metrô", "longe do metrô"], trabalho: ["perto do trabalho", "longe do trabalho"], condominio: ["condomínio barato", "condomínio caro"], seguranca: ["compra segura até aqui", "sinais de risco"], gosto: ["você gostou", "você não gostou"] };
    const com = r.itens.filter((i) => i.nota !== null), bom = com.filter((i) => i.nota >= 7).sort((a, b) => b.nota * b.peso - a.nota * a.peso).slice(0, 2).map((i) => T[i.id][0]), ruim = com.filter((i) => i.nota < 4.5).sort((a, b) => (4.5 - b.nota) * b.peso - (4.5 - a.nota) * a.peso).slice(0, 2).map((i) => T[i.id][1]);
    const t = [bom.join(" e "), ruim.join(" e ")].filter(Boolean).join("; ");
    return t ? t[0].toUpperCase() + t.slice(1) : "";
  }

  function avaliar(im) {
    const e = Loja.e, k = JSON.stringify([im, e.perfil, e.sim.taxa, e.sim.seguro, e.regras, e.plano.pesos, e.checks[im.id], e.construtoras.find((c) => c.id === im.construtoraId), ((e.planta || {})[im.id] || {}).fluxo]);
    const m = memo.get(im.id);
    if (m && m.k === k) return m.r;
    const r = calcular(im);
    memo.set(im.id, { k, r });
    r.catch(() => memo.delete(im.id));
    return r;
  }

  const selo = (r) => (!r || r.nota === null || r.rotulo === "Faltam dados"
    ? `<span class="nota-op"><span class="n">?</span><span class="t">Faltam dados<small>${esc((r && r.itens.find((i) => i.nota === null && i.peso >= 20) || { falta: "Preencha preço e endereço." }).falta)}</small></span></span>`
    : `<span class="nota-op ${r.classe}"><span class="n">${r.nota}</span><span class="t">${esc(r.rotulo)}<small>${esc(r.resumo || "Nota de 0 a 100")}</small></span></span>`);
  // Preenche os lugares marcados com data-op="<id do imóvel>".
  function preencher(raiz, depois) {
    const l = [...raiz.querySelectorAll("[data-op]")];
    return Promise.all(l.map((el) => {
      const im = Loja.e.imoveis.find((i) => i.id === el.dataset.op);
      return im ? avaliar(im).then((r) => { if (el.isConnected) el.innerHTML = selo(r); return { im, r }; }, () => null) : null;
    })).then((rs) => { if (depois) depois(rs.filter(Boolean)); });
  }
  const detalhe = (r) => {
    const l = r.itens.slice().sort((a, b) => b.peso - a.peso), sem = l.filter((i) => i.nota === null);
    return l.filter((i) => i.nota !== null).map((i) => `<div class="criterio"><b>${esc(i.nome)}</b><span class="nt">${i.nota.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}</span>
      <div class="fina"><i style="width:${i.nota * 10}%"></i></div><p>${esc(i.texto)}${i.aproximado ? " Referência aproximada." : ""}</p></div>`).join("")
      + (sem.length ? `<div class="criterio"><b>Para a nota ficar mais certa</b><p>${sem.map((i) => esc(i.falta)).join(" ")}</p></div>` : "");
  };

  window.Oportunidade = { avaliar, selo, preencher, detalhe, NOMES, pesos };
})();
