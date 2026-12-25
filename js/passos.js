/* passos.js — a compra como um prédio de cinco andares, com seis janelas em cada um.
   Cada janela é um passo. Quase todas acendem sozinhas com o que você preenche no app; as outras você marca. */
(function () {
  "use strict";
  const { num, esc, hojeISO } = window.UI;
  const P = () => window.Paginas;

  // Imóvel que puxa os passos: comprado, proposta, favorito, o escolhido nas listas ou o único cadastrado.
  function principal() {
    const l = Loja.e.imoveis.filter((i) => i.status !== "descartado");
    const por = (s) => l.find((i) => i.status === s);
    const esc = window.App && window.App.escolhido ? window.App.escolhido() : "geral";
    return por("comprado") || por("proposta") || por("favorito") || l.find((i) => i.id === esc) || (l.length === 1 ? l[0] : null);
  }
  const naPlanta = (im) => (im ? im.situacao === "planta" : (Loja.e.plano.caminho || "planta") !== "pronto");

  const ANDARES = [
    { nome: "Planejar", frase: "Quanto posso, quando e como", passos: [
      { id: "perfil", t: "Preencher renda, idade e gastos do mês", d: "É a base de todas as contas.", pg: "perfil", auto: (c) => !!(num(c.p.renda) && num(c.p.idade) && num(c.p.liquida) && num(c.p.despesas)) },
      { id: "meta", t: "Marcar o mês da compra e o preço que procuro", d: "O app calcula quanto guardar por mês até lá.", pg: "plano", auto: (c) => !!(c.e.plano.compra && num(c.e.plano.preco)) },
      { id: "nome", t: "Conferir meu nome e minhas dívidas", d: "Registrato, Serasa e SPC são de graça.", pg: "pesquisa", auto: (c) => !!(c.e.pesquisa.p1 && c.e.pesquisa.p2) },
      { id: "fgts", t: "Conferir o saldo e o tempo de FGTS", d: "Três anos de carteira baixam o juro. Está no app FGTS.", pg: "perfil", auto: (c) => String(c.p.fgts || "").trim() !== "" },
      { id: "mcmv", t: "Responder a triagem do Minha Casa, Minha Vida", d: "Sete perguntas mostram se algo impede.", pg: "mcmv", auto: (c) => { const t = P().mcmv.triagem(); return !!num(c.p.renda) && t.faltam === 0 && !t.impede; } },
      { id: "oficial", t: "Fazer a simulação oficial da Caixa e guardar aqui", d: "O app diz o que digitar no site.", pg: "simulacoes", auto: (c) => c.e.simulacoes.length > 0 }
    ] },
    { nome: "Pesquisar", frase: "Onde, por quanto e de quem", passos: [
      { id: "regiao", t: "Ver os preços pagos na região", d: "Compras registradas na prefeitura, por endereço.", pg: "precos", auto: (c) => !!(c.e.mapa && c.e.mapa.regiao) },
      { id: "candidatos", t: "Guardar pelo menos 3 imóveis", d: "Comparar é o que mostra o que é caro.", pg: "imoveis", auto: (c) => c.vivos.length >= 3, parte: (c) => [Math.min(3, c.vivos.length), 3] },
      { id: "visitas", t: "Visitar em dia e horário diferentes", d: "De manhã, à noite e no fim de semana.", pg: "agenda", auto: (c) => !!c.e.pesquisa.p21 || c.e.agenda.some((a) => a.tipo === "visita" && a.feito) },
      { id: "vendedor", t: (c) => (c.planta ? "Investigar a construtora" : "Conferir quem está vendendo"), d: (c) => (c.planta ? "Atrasos, processos e obras entregues." : "O nome da matrícula precisa ser o do vendedor."), pg: (c) => (c.planta ? "construtoras" : "pesquisa"), auto: (c) => (c.planta ? !!c.e.pesquisa.p17 || c.e.construtoras.some((x) => (x.fatos || []).length >= 3) : !!c.e.pesquisa.p13) },
      { id: "comparar", t: "Comparar planta e pronto com números", d: "Até que preço um pronto compensa.", pg: "comparar", auto: (c) => !!c.e.plano.comparou },
      { id: "credito", t: "Ter o crédito aprovado antes do sinal", d: "Sem ele, você pode perder o que pagou.", pg: "simulacoes", auto: (c) => !!c.e.pesquisa.p10 }
    ] },
    { nome: "Conferir", frase: "Papel, prédio e dinheiro sem surpresa", passos: [
      { id: "pesquisas", t: "Fazer as pesquisas essenciais", d: "O que conferir antes de pagar qualquer valor.", pg: "pesquisa", auto: () => P().pesquisa.resumo().faltam.length === 0, parte: () => { const r = P().pesquisa.resumo(); return [r.essenciais - r.faltam.length, r.essenciais]; } },
      { id: "checklist", t: "Zerar as pendências do checklist do imóvel", d: "Itens essenciais do imóvel escolhido.", pg: "checklist", auto: (c) => !!c.im && P().checklist.pendenciasCriticas(c.im.id).length === 0 },
      { id: "meusdocs", t: "Reunir os meus documentos", d: "O banco pede todos de uma vez.", pg: "documentos", auto: (c) => { const m = c.e.docs.pessoal || {}, g = window.Dados.DOCUMENTOS.find((x) => x[1] === "comprador"); return g[2].every(([k]) => ["ok", "na"].includes((m[k] || {}).s)); }, parte: (c) => { const m = c.e.docs.pessoal || {}, g = window.Dados.DOCUMENTOS.find((x) => x[1] === "comprador"); return [g[2].filter(([k]) => ["ok", "na"].includes((m[k] || {}).s)).length, g[2].length]; } },
      { id: "papelada", t: (c) => (c.planta ? "Pedir o registro de incorporação e a matrícula do terreno" : "Pedir a matrícula e as certidões do vendedor"), d: (c) => (c.planta ? "Sem o registro, a venda na planta é irregular." : "Certidão de até 30 dias."), pg: "documentos", auto: (c) => { const r = c.im && P().documentos.resumo(c.im.id); return !!r && r.total > 0 && r.ok === r.total; } },
      { id: "fluxo", t: (c) => (c.planta ? "Montar o fluxo de pagamento até as chaves" : "Somar imposto, cartório e mudança"), d: (c) => (c.planta ? "Mês a mês, com INCC e juros de obra." : "Costuma passar de 4% do preço."), pg: (c) => (c.planta ? "planta" : "plano"), auto: (c) => { const k = c.im ? c.im.id : "geral", f = ((c.e.planta || {})[k] || {}).fluxo; return c.planta && !!f && !!f.meu && num(f.preco) > 0; } },
      { id: "reserva", t: "Manter uma reserva fora da entrada", d: "De 3 a 6 meses dos seus gastos.", pg: "plano", auto: (c) => !!c.e.pesquisa.p4 }
    ] },
    { nome: "Fechar", frase: "Proposta, contrato e banco", passos: [
      { id: "proposta", t: "Fazer a proposta por escrito", d: "Com preço, prazo e o que acontece se o crédito for negado.", pg: "negociacao", auto: (c) => c.vivos.some((i) => i.status === "proposta" || i.status === "comprado") },
      { id: "ler", t: "Enviar o contrato para o app ler", d: "Ele aponta o que é abusivo e o que falta.", pg: "contrato", auto: (c) => !!(c.im && c.e.contratoDoc[c.im.id]) },
      { id: "clausulas", t: "Conferir as cláusulas uma a uma", d: "Multa, atraso, correção e devolução.", pg: "contrato", auto: (c) => { const m = c.im && c.e.contrato[c.im.id]; if (!m) return false; const l = window.Dados.CONTRATO.flatMap((g) => g[2] || []); return l.length > 0 && l.every(([k]) => m[k]); } },
      { id: "advogado", t: "Mostrar o contrato a um advogado", d: "A Defensoria Pública atende de graça quem tem renda baixa.", pg: "contrato" },
      { id: "assinar", t: "Assinar com o banco", d: "Confira nome, valor, juros e prazo antes.", pg: "contrato", auto: (c) => c.vivos.some((i) => i.status === "comprado") },
      { id: "registro", t: "Registrar o contrato no cartório", d: "Só depois do registro o imóvel é seu. Peça o desconto do primeiro imóvel.", pg: "pesquisa", auto: (c) => !!c.e.pesquisa.p24 }
    ] },
    { nome: "Receber", frase: "Obra, vistoria e mudança", passos: [
      { id: "obra", t: (c) => (c.planta ? "Acompanhar a obra e os juros todo mês" : "Combinar por escrito a data da entrega"), d: (c) => (c.planta ? "Anote a medição e veja se há atraso." : "Com multa se o vendedor não sair."), pg: (c) => (c.planta ? "planta" : "negociacao"), auto: (c) => c.planta && !!c.im && (((c.e.planta || {})[c.im.id] || {}).medicoes || []).length > 0 },
      { id: "vistoria", t: "Fazer a vistoria com a lista", d: "Leve tomada de teste, nível e balde.", pg: "vistoria", auto: (c) => { const v = c.im && c.e.vistoria[c.im.id], it = v && v.itens; return !!it && Object.values(it).filter((x) => x && x.s).length >= 20; } },
      { id: "chaves", t: "Receber as chaves com as ressalvas escritas", d: "O que não for anotado fica mais difícil de cobrar.", pg: "vistoria", auto: (c) => { const v = c.im && c.e.vistoria[c.im.id]; return !!(v && v.entrega); } },
      { id: "garantias", t: "Guardar o manual e os prazos de garantia", d: "O app calcula as datas a partir da entrega.", pg: "vistoria" },
      { id: "contas", t: "Passar luz, água, gás e condomínio para o meu nome", d: "Leve o termo de entrega.", pg: "reforma" },
      { id: "mudanca", t: "Mudar, com a obra na ordem certa", d: "Do forro ao piso, sem refazer nada.", pg: "reforma" }
    ] }
  ];

  const val = (v, c) => (typeof v === "function" ? v(c) : v);
  function contexto() {
    const e = Loja.e, im = principal();
    return { e, p: e.perfil, im, planta: naPlanta(im), vivos: e.imoveis.filter((i) => i.status !== "descartado") };
  }
  // Situação de tudo: andares com passos prontos, andar atual e totais.
  function estado() {
    const c = contexto(), marcas = Loja.e.plano.passos || {};
    const andares = ANDARES.map((a, n) => {
      const passos = a.passos.map((s) => {
        let auto = false, parte = null;
        try { auto = s.auto ? !!s.auto(c) : false; } catch (e) { auto = false; }
        const manual = !!(marcas[s.id] && marcas[s.id].s);
        if (!auto && !manual && s.parte) { try { parte = s.parte(c); } catch (e) { parte = null; } }
        return { id: s.id, andar: n, titulo: val(s.t, c), detalhe: val(s.d, c), pg: val(s.pg, c), auto, manual, feito: auto || manual, parte: parte && parte[0] > 0 ? parte : null };
      });
      const feitos = passos.filter((x) => x.feito).length;
      return { n, nome: a.nome, frase: a.frase, passos, feitos, pronto: feitos === passos.length };
    });
    const todos = andares.flatMap((a) => a.passos), feitos = todos.filter((x) => x.feito).length;
    const at = andares.findIndex((a) => !a.pronto);
    return { andares, atual: at < 0 ? andares.length - 1 : at, feitos, total: todos.length, completo: at < 0, im: c.im, planta: c.planta };
  }
  // Os próximos passos, na ordem da compra.
  const proximos = (k = 3, e = estado()) => e.andares.flatMap((a) => a.passos).filter((x) => !x.feito).slice(0, k);
  function marcar(id, sim) {
    const m = (Loja.e.plano.passos = Loja.e.plano.passos || {});
    m[id] = sim ? { s: 1, em: hojeISO() } : { s: 0, em: hojeISO() };
    Loja.salvar();
  }

  /* ---------- desenho ---------- */
  const janelaSvg = (x, y, w, h, classe) => `<g class="jan ${classe}"><rect class="jan-v" x="${x}" y="${y}" width="${w}" height="${h}" rx="1.5"/><path class="jan-c" d="M${x + w / 2} ${y}v${h}M${x} ${y + h * 0.42}h${w}"/></g>`;
  let vistos = null; // passos que já estavam acesos: só o que é novo brilha
  function novas(e) {
    const agora = new Set(e.andares.flatMap((a) => a.passos).filter((x) => x.feito).map((x) => x.id));
    let r = new Set();
    if (vistos === null) { try { vistos = new Set(JSON.parse(localStorage.getItem("mc-janelas") || "null") || agora); } catch (er) { vistos = new Set(agora); } }
    r = new Set([...agora].filter((x) => !vistos.has(x)));
    vistos = agora;
    try { localStorage.setItem("mc-janelas", JSON.stringify([...agora])); } catch (er) { /* sem armazenamento */ }
    return r;
  }
  // Elevação do prédio: o andar de cima é o último. cota = texto do tempo que falta.
  function predio(e, cota) {
    const nova = novas(e), x0 = 96, larg = 246, hA = 41, topo = 30, n = e.andares.length, base = topo + hA * n;
    const andar = (a) => {
      const y = base - hA * (a.n + 1), cls = a.pronto ? "pronto" : a.n === e.atual ? "agora" : "futuro";
      const passo = (larg - 20) / a.passos.length;
      return `<a class="p-andar ${cls}" href="#roteiro/${a.n + 1}" aria-label="Andar ${a.n + 1}, ${esc(a.nome)}: ${a.feitos} de ${a.passos.length} passos feitos">
        <rect x="0" y="${y}" width="${x0 + larg}" height="${hA}" fill="transparent"/>
        <rect class="p-laje" x="${x0}" y="${y}" width="${larg}" height="${hA}"/>
        <text class="p-nome" x="${x0 - 26}" y="${y + hA / 2 + 4.5}" text-anchor="end">${esc(a.nome)}</text><path class="p-fino" d="M${x0 - 20} ${y + hA / 2}h16"/>
        ${a.passos.map((s, i) => janelaSvg(+(x0 + 10 + passo * i + (passo - 25) / 2).toFixed(1), y + 7.5, 25, 26, s.feito ? "acesa" + (nova.has(s.id) ? " nova" : "") : s.parte ? "meia" : a.n > e.atual ? "futura" : "")).join("")}</a>`;
    };
    const yA = base - hA * (e.atual + 0) - 2, xc = x0 + larg + 18;
    return `<svg class="predio" viewBox="0 0 ${xc + 16} ${base + 20}" role="group" aria-label="Andamento da compra: andar ${e.atual + 1} de ${n}, ${e.feitos} de ${e.total} passos">
      <path class="p-fino" d="M${x0 - 6} ${topo}h${larg + 12}M${x0 + 24} ${topo}v-15h44v15M${x0 + 24} ${topo - 10}h44"/>
      ${e.andares.slice().reverse().map(andar).join("")}
      <path class="p-parede" d="M${x0} ${topo}v${hA * n}M${x0 + larg} ${topo}v${hA * n}"/>
      <path class="p-solo" d="M0 ${base}h${xc + 16}"/>
      <path class="p-fino" d="${Array.from({ length: 24 }, (_, i) => `M${8 + i * 16} ${base}l-7 9`).join("")}"/>
      ${cota ? `<path class="p-cota" d="M${xc} ${topo}V${yA}M${xc - 4} ${topo + 4}l8 -8M${xc - 4} ${yA + 4}l8 -8"/><text class="p-cota-txt" transform="translate(${xc + 14} ${(topo + yA) / 2}) rotate(-90)" text-anchor="middle">${esc(cota)}</text>` : ""}</svg>`;
  }
  // Linha de passo com a janela de marcar. Passo automático abre a tela em vez de marcar.
  function linha(s, { ir = true } = {}) {
    const sub = s.feito ? (s.auto ? "Feito" : "Marcado por você") : s.parte ? `${s.parte[0]} de ${s.parte[1]}. ${s.detalhe}` : s.detalhe;
    return `<li class="passo-l${s.feito ? " feito" : ""}"><button type="button" class="jan-btn${s.parte ? " meia" : ""}" data-passo="${s.id}" aria-pressed="${s.feito}" aria-label="${s.feito ? "Feito" : "Marcar como feito"}: ${esc(s.titulo)}"></button>
      <div class="txt"><a href="#${s.pg}"><b>${esc(s.titulo)}</b></a><small>${esc(sub)}</small></div>${ir ? `<a class="ir" href="#${s.pg}" aria-label="Abrir: ${esc(s.titulo)}" tabindex="-1">${window.Icone("seta", "p")}</a>` : ""}</li>`;
  }
  // Liga os botões-janela dentro de um bloco.
  function ligar(raiz, depois) {
    raiz.querySelectorAll("[data-passo]").forEach((b) => (b.onclick = () => {
      const id = b.dataset.passo, s = estado().andares.flatMap((a) => a.passos).find((x) => x.id === id);
      if (!s) return;
      if (s.auto) { window.UI.aviso("Este passo acende sozinho com o que você preencheu."); return; }
      const sim = !s.manual;
      marcar(id, sim);
      if (sim) { b.classList.add("acendendo"); window.UI.vibrar(); }
      b.setAttribute("aria-pressed", String(sim));
      setTimeout(() => { depois(); window.UI.aviso(sim ? "Passo concluído" : "Passo reaberto", ["Desfazer", () => { marcar(id, !sim); depois(); }]); }, sim ? 420 : 0);
    }));
  }

  window.Passos = { ANDARES, estado, proximos, marcar, predio, linha, ligar, principal, naPlanta };
})();
