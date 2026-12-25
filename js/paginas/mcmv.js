/* Minha Casa, Minha Vida: teste de enquadramento e regras. */
(function () {
  "use strict";
  const { regras, num, brl0, esc, campo, ligar, card, alertas, tabela, fontes } = window.UI;
  const D = window.Dados, C = window.Calc;

  // [id, pergunta, resposta que impede, motivo, é só do FGTS]
  const PERGUNTAS = [
    ["proprio", "Você (ou quem vai assinar) é dono ou comprador de imóvel residencial regular, em qualquer lugar do país?", "sim", "Ter imóvel residencial impede. Há exceções legais, como fração de herança de até 40%."],
    ["financ", "Tem financiamento habitacional ativo com FGTS ou pelo Sistema Financeiro da Habitação?", "sim", "Financiamento ativo impede."],
    ["beneficio", "Recebeu nos últimos 10 anos benefício habitacional federal parecido ou desconto do FGTS para moradia?", "sim", "Benefício anterior impede, salvo exceções previstas em lei."],
    ["morar", "O imóvel será para você morar?", "nao", "O programa é para moradia própria; alugar ou revender fora das regras pode levar à retomada."],
    ["urbano", "É um imóvel residencial urbano (ou construção em terreno próprio, nas regras do banco)?", "nao", "O imóvel precisa atender às exigências do programa."],
    ["nome", "Seu nome está sem restrição de crédito (CPF)?", "nao", "Restrição no CPF costuma barrar o financiamento nas Faixas 2 a 4."],
    ["fgts3", "Quer usar FGTS: tem 3 anos ou mais no regime do FGTS e nenhum outro imóvel residencial na cidade ou região onde mora ou trabalha?", "nao", "Sem isso não dá para usar o FGTS na compra. Você ainda pode financiar sem ele.", true]
  ];

  // Triagem a partir do que está salvo (usada também no resumo final).
  function triagem() {
    const m = Loja.e.mcmv, p = Loja.e.perfil, R = regras();
    const renda = num(p.renda), preco = num(m.preco), f = C.faixa(renda, R);
    const av = [];
    let impede = 0;
    if (!renda) av.push(["info", "Informe a renda", "Ela define a faixa."]);
    else if (!f) { impede++; av.push(["perigo", "Renda acima do limite", "O programa vai até R$ 13.000 de renda familiar mensal."]); }
    else av.push(["sucesso", f.nome, `Juros: ${f.juros}. Subsídio: ${f.subsidio.toLowerCase()}.`]);
    if (f && preco) {
      if (preco > f.teto) { impede++; av.push(["perigo", "Imóvel acima do teto", `Limite da faixa: ${brl0(f.teto)}.`]); }
      else if (["1", "2"].includes(f.id) && preco > 225000) av.push(["aviso", "Confira o teto da cidade", "Em 2027, nas Faixas 1 e 2, o limite vai de R$ 225 mil a R$ 290 mil. Na capital paulista, R$ 290 mil."]);
    }
    let faltam = 0;
    PERGUNTAS.forEach(([id, , bloqueia, motivo, soFgts]) => {
      if (!m[id]) { faltam++; return; }
      if (m[id] !== bloqueia) return;
      if (soFgts || id === "nome") av.push(["aviso", soFgts ? "Sem uso do FGTS" : "Restrição no CPF", motivo]);
      else { impede++; av.push(["perigo", "Impedimento", motivo]); }
    });
    if (faltam) av.unshift(["info", `Faltam ${window.UI.qtd(faltam, "resposta", "respostas")}`, "Responda tudo para fechar a triagem."]);
    else if (!impede && f) av.unshift(["sucesso", "Nenhum impedimento nas respostas", "Leve os documentos ao banco para a análise oficial."]);
    else if (impede) av.unshift(["perigo", "Há impedimento", "Veja os motivos abaixo e confirme se alguma exceção se aplica."]);
    return { av, impede, faltam, faixa: f, total: PERGUNTAS.length };
  }

  window.Paginas.mcmv = {
    triagem,
    titulo: "Minha Casa, Minha Vida",
    montar(raiz) {
      const m = Loja.e.mcmv, p = Loja.e.perfil, R = regras();
      raiz.innerHTML = `<div class="grid"><div class="c7">${card("🏛️ Posso participar?", `
          <div class="par">${campo({ id: "renda", rotulo: "Renda familiar bruta (R$)", valor: p.renda })}${campo({ id: "preco", rotulo: "Preço do imóvel desejado (R$)", valor: m.preco || "" })}</div>
          ${PERGUNTAS.map(([id, q]) => `<fieldset class="pergunta"><legend>${esc(q)}</legend><div class="abas">${[["sim", "Sim"], ["nao", "Não"]].map(([v, t]) => `<button type="button" data-q="${id}" data-v="${v}" class="${m[id] === v ? "ativo" : ""}" aria-pressed="${m[id] === v}">${t}</button>`).join("")}</div></fieldset>`).join("")}`, { sub: "Triagem inicial; quem decide é o agente financeiro" })}</div>
          <div class="c5" id="resultado"></div></div>
        ${card("💵 Faixas de renda em 2027 (área urbana)", tabela(["Faixa", "Renda familiar mensal", "Juros", "Subsídio", "Valor do imóvel"],
          R.faixas.map((f) => [f.nome, f.renda, f.juros, f.subsidio, f.teto !== D.REGRAS.faixas.find((x) => x.id === f.id).teto ? "Até " + brl0(f.teto) + " (ajustado por você)" : f.tetoTxt])) + fontes("res1171", "res1171res", "tetos2027", "portaria", "cidades"), { sub: `Tetos e juros da Resolução CCFGTS 1.171, ${window.UI.hojeISO() < "2027-01-04" ? "que vale a partir de" : "em vigor desde"} 4 de janeiro de 2027`, pad: false })}
        <div class="espaco"></div>
        <h2 class="secao so-completo">📋 Tudo que você precisa para usar o programa</h2>
        <div class="grid so-completo">${D.MCMV_REQUISITOS.map(([e, nome, l]) => `<div class="c6">${card(`${e} ${esc(nome)}`, l.map(([ic, t, d]) => `<div class="req"><span class="pesq-ic" aria-hidden="true">${ic}</span><div><b>${esc(t)}</b><span>${esc(d)}</span></div></div>`).join(""), { pad: false, fechado: true })}</div>`).join("")}</div>
        <div class="grid"><div class="c7">${card("🗺️ Passo a passo no banco", `<ol class="passos">${D.MCMV_PASSOS.map(([e, t, d]) => `<li><b>${e} ${esc(t)}</b><span>${esc(d)}</span></li>`).join("")}</ol>`, { sub: "Da simulação às chaves" })}</div>
          <div class="c5">${card("🧮 Faça as contas como o banco", `<p>A calculadora <b>🏦 Método do banco</b> mostra passo a passo: faixa e juros, prazo pela idade, menor valor entre preço e avaliação, cota, limite de 30% da renda com seguros MIP e DFI, correção pela TR e CET.</p>
            <div class="botoes"><a class="btn primario" href="#calculadoras">Abrir a calculadora</a><a class="btn" href="#documentos">Ver documentos</a></div>`)}
            <div class="espaco"></div>${card("💼 FGTS na casa própria", D.FGTS_USOS.map(([ic, t, d]) => `<div class="req"><span class="pesq-ic" aria-hidden="true">${ic}</span><div><b>${esc(t)}</b><span>${esc(d)}</span></div></div>`).join(""), { pad: false })}</div></div>
        <div class="grid"><div class="c6">${card("📌 Regras que você precisa saber", `<ul class="lista">
            <li>Prazo de até 420 meses; idade mais prazo não passam de 80 anos e 6 meses.</li>
            <li>A parcela costuma ser limitada a 30% da renda bruta.</li>
            <li>Imóvel novo ou na planta: financiamento de até 80% do valor. Usado: mesma cota nas Faixas 1 a 3 pela norma de 2026; na Faixa 4, até 60% no Sul e Sudeste. Confirme na simulação.</li>
            <li>O banco usa o menor valor entre o preço do contrato e a avaliação.</li>
            <li>Não entram na renda: auxílio-doença, auxílio-acidente, seguro-desemprego, BPC e Bolsa Família, entre benefícios temporários, indenizatórios e assistenciais.</li>
            <li>O subsídio é concedido uma única vez, nas faixas de menor renda.</li>
            <li>Há prioridade de contrato e registro no nome da mulher, sem valer para financiamento com FGTS.</li>
            <li>Na linha subsidiada (Faixa 1), a inscrição é no cadastro habitacional da prefeitura ou do estado. Na financiada, você escolhe o imóvel e procura o banco.</li>
            <li>Não há taxa de inscrição. Quem cobrar para “furar a fila” está aplicando golpe.</li>
            <li>Quem mora com os pais: confirme no banco se a renda considerada é a de quem assina ou a de todos da casa.</li></ul>
            ${fontes("lei14620", "faq", "caixaFaq", "usado2026")}`)}</div>
          <div class="c6">${card("🏙️ Unidades HIS e HMP (cidade de São Paulo)", tabela(["Categoria", "Renda familiar até", "Preço até"], D.HIS) + `<div class="pad2"><ul class="lista">
            <li>São categorias municipais, diferentes das faixas do programa federal.</li>
            <li>Há controle de renda na compra e restrições de revenda e aluguel por anos, inclusive para temporada.</li>
            <li>Peça a categoria da unidade por escrito e confira na matrícula.</li>
            <li>Nunca ajuste ou invente comprovante de renda para se encaixar.</li></ul>${fontes("his")}</div>`, { pad: false })}</div></div>`;

      const avaliar = () => { raiz.querySelector("#resultado").innerHTML = card("📊 Resultado da triagem", alertas(triagem().av), { pad: false }); };
      ligar(raiz, m, avaliar);
      // a renda pertence ao perfil
      const r = raiz.querySelector('[data-k="renda"]');
      r.addEventListener("input", () => { p.renda = r.value; delete m.renda; Loja.salvar(); avaliar(); });
      raiz.querySelectorAll("[data-q]").forEach((b) => (b.onclick = () => {
        m[b.dataset.q] = b.dataset.v; Loja.salvar();
        b.parentElement.querySelectorAll("button").forEach((o) => { o.classList.toggle("ativo", o === b); o.setAttribute("aria-pressed", o === b); });
        avaliar();
      }));
      avaliar();
    }
  };
})();
