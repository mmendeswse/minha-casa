/* Simulações do banco: o que digitar no simulador da Caixa e onde guardar o que ele respondeu. */
(function () {
  "use strict";
  const { num, reais, pct, esc, campo, selecao, card, kv, alertas, modal, aviso, hojeISO, dataBR, diasAte, copiar } = window.UI;
  const SITE = "https://www.caixa.gov.br/voce/habitacao/financiamento-de-imoveis/Paginas/default.aspx";

  function editar(s, depois) {
    const novo = !s, c = window.Paginas.plano.contas(), d = s ? { ...s } : { data: hojeISO(), banco: "Caixa", imovel: "", preco: c.preco ? window.Calc.moedaExibir(c.preco, num) : "", sistema: "SAC", prazo: "420" };
    const k = (id, rotulo, o = {}) => campo({ id, rotulo, valor: d[id] ?? "", ...o });
    const m = modal(novo ? "Guardar simulação" : "Editar simulação", `
      <div class="par">${k("banco", "Banco", { modo: "text" })}${k("data", "Dia", { tipo: "date" })}</div>
      ${selecao({ id: "imovel", rotulo: "Imóvel", valor: d.imovel || "", opcoes: [["", "Sem imóvel definido"], ...Loja.e.imoveis.map((i) => [i.id, i.nome])] })}
      <div class="par">${k("preco", "Preço do imóvel (R$)")}${k("financiado", "Valor financiado (R$)")}</div>
      <div class="par">${k("entrada", "Entrada (R$)")}${k("subsidio", "Subsídio ou desconto (R$)")}</div>
      <div class="par">${k("taxa", "Juros ao ano (%)", { dica: "nominal" })}${k("cet", "CET ao ano (%)")}</div>
      <div class="par3">${selecao({ id: "sistema", rotulo: "Tabela", valor: d.sistema || "SAC", opcoes: [["SAC", "SAC"], ["PRICE", "Price"]] })}${k("prazo", "Meses", { modo: "numeric" })}${k("parcela1", "1ª parcela (R$)")}</div>
      <div class="campo"><label for="n">Anotação</label><textarea id="n" data-k="n" placeholder="Linha de crédito, condições, nome do atendente">${esc(d.n)}</textarea></div>${novo ? "" : '<button type="button" class="btn perigo pequeno" id="tirar">Apagar esta simulação</button>'}`, {
      aoSalvar(el) {
        el.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!num(d.financiado) && !num(d.parcela1)) { aviso("Informe ao menos o valor financiado ou a 1ª parcela"); return false; }
        if (novo) { d.id = Loja.novoId(); Loja.e.simulacoes.push(d); } else Object.assign(s, d);
        Loja.salvar(); aviso("Simulação guardada"); depois();
      }
    });
    m.classList.add("largo");
    const t = m.querySelector("#tirar"); if (t) t.onclick = () => { Loja.e.simulacoes = Loja.e.simulacoes.filter((x) => x !== s); Loja.salvar(); window.UI.fechar(); aviso("Simulação apagada", ["Desfazer", () => { Loja.e.simulacoes.push(s); Loja.salvar(); depois(); }]); depois(); };
  }

  window.Paginas.simulacoes = {
    titulo: "Simulações do banco",
    editar,
    montar(raiz) {
      const desenhar = () => {
        const p = Loja.e.perfil, c = window.Paginas.plano.contas(), im = window.Passos.principal(), planta = window.Passos.naPlanta(im), preco = num(im && im.preco) || c.preco;
        const cola = [["Tipo de financiamento", "Residencial"], ["Categoria do imóvel", planta ? "Aquisição de imóvel na planta" : im && im.situacao === "usado" ? "Aquisição de imóvel usado" : "Aquisição de imóvel novo"], ["Valor aproximado do imóvel", preco ? reais(preco) : "Defina no plano"], ["Cidade do imóvel", "São Paulo, SP"],
          ["Renda bruta familiar", num(p.renda) ? reais(num(p.renda)) : "Preencha no perfil"], ["3 anos de FGTS, somando empregos", p.cotista ? "Sim" : "Não"], ["Mais de um comprador ou dependente", p.dependente ? "Sim" : "Não"], ["Já teve subsídio do FGTS", "Não, se for seu primeiro imóvel"], ["Tabela", "Simule com SAC e com Price"]];
        const l = Loja.e.simulacoes.slice().sort((a, b) => String(b.data).localeCompare(String(a.data))), cets = l.map((s) => num(s.cet)).filter(Boolean), menor = cets.length > 1 ? Math.min(...cets) : null;
        raiz.innerHTML = `<div class="grid"><div class="c5">${card("📝 O que digitar", kv(cola) + `<div class="pad2 pad-t"><div class="botoes"><a class="btn primario" href="${SITE}" target="_blank" rel="noopener noreferrer">Abrir o site da Caixa</a><button type="button" class="btn" id="copiar">Copiar a lista</button></div>
              <p class="nota">No site, toque em "Simule agora". O app Habitação CAIXA faz a mesma simulação. É de graça e não compromete você com nada.</p></div>`, { classe: "fixo", pad: false })}</div>
          <div class="c7"><section class="card fixo"><header><div class="card-tit"><h2>🗂️ O que os bancos responderam</h2></div><div class="acoes"><button type="button" class="btn pequeno" id="nova">Guardar simulação</button></div></header><div class="body">
            ${l.length ? `<ul class="linhas">${l.map((s) => { const i = Loja.e.imoveis.find((x) => x.id === s.imovel), velha = s.data && diasAte(s.data) < -60; return `<li><button type="button" class="linha-ir sem-ic" data-s="${s.id}"><span><b>${esc(s.banco || "Banco")}${menor && num(s.cet) === menor ? ' <span class="selo-tag selo-ok">menor CET</span>' : ""}${velha ? ' <span class="selo-tag selo-pendente">refazer</span>' : ""}</b>
                <small>${esc([s.data ? dataBR(s.data) : "", i ? i.nome : "", num(s.financiado) ? `${reais(num(s.financiado))} em ${s.prazo || "?"} meses` : "", num(s.taxa) ? `${s.taxa}% ao ano` : "", num(s.cet) ? `CET ${s.cet}%` : "", num(s.subsidio) ? `subsídio de ${reais(num(s.subsidio))}` : ""].filter(Boolean).join(", "))}</small></span><span class="v">${num(s.parcela1) ? reais(num(s.parcela1)) : ""}<small>${esc(s.sistema === "PRICE" ? "Price" : "SAC")}</small></span></button></li>`; }).join("")}</ul>` : `<p class="nota pad2">Guarde aqui o resultado: o subsídio entra nas contas do app e você compara o CET entre bancos.</p>`}</div></section>
            <div id="confere"></div></div></div>`;
        // confere a conta do app com a do banco
        const u = l.find((s) => num(s.financiado) && num(s.parcela1) && num(s.taxa));
        if (u) {
          const t = window.Calc.tabelaBanco({ sistema: u.sistema === "PRICE" ? "PRICE" : "SAC", valor: num(u.financiado), anual: num(u.taxa) / 100, meses: num(u.prazo) || 420, trAnual: 0, mip: c.cap.E.mip, dfi: c.cap.E.dfi, valorImovel: num(u.preco) || num(u.financiado) / 0.8, taxaAdm: c.cap.E.taxaAdm }), nosso = t.linhas.length ? t.linhas[0].parcela : 0, d = nosso / num(u.parcela1) - 1;
          raiz.querySelector("#confere").innerHTML = '<div class="espaco"></div>' + card("🔍 O app acerta?", `<p class="frase">Com os mesmos dados, o app chega a <b>${reais(nosso)}</b> de 1ª parcela; ${esc(u.banco || "o banco")} informou <b>${reais(num(u.parcela1))}</b>. ${Math.abs(d) < 0.03 ? "As contas batem." : `Diferença de ${pct(Math.abs(d), 0)}: em geral é o seguro, que cada banco cobra de um jeito. Informe "seguros e taxas por mês" no Simulador para acertar.`}</p>`, { classe: "fixo" });
        }
        raiz.querySelector("#nova").onclick = () => editar(null, desenhar);
        raiz.querySelector("#copiar").onclick = () => copiar(cola.map(([a, b]) => `${a}: ${b}`).join("\n"));
        raiz.querySelectorAll("[data-s]").forEach((b) => (b.onclick = () => editar(Loja.e.simulacoes.find((x) => x.id === b.dataset.s), desenhar)));
      };
      desenhar();
    }
  };
})();
