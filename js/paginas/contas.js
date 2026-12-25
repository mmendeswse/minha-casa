/* Contas: as ferramentas de cálculo pela pergunta que cada uma responde. */
(function () {
  "use strict";
  const { esc, reais, curto, num } = window.UI;

  window.Paginas.contas = {
    titulo: "Contas",
    montar(raiz) {
      const c = window.Paginas.plano.contas(), sims = Loja.e.simulacoes.length, planta = Loja.e.imoveis.filter((i) => i.situacao === "planta" && i.status !== "descartado").length;
      const perguntas = [
        ["perfil", "cofre", "Quanto posso comprar?", "Preço, parcela e faixa do programa pela sua renda", c.cap.renda && c.maximo ? curto(c.maximo) : ""],
        ["plano", "plano", "Quanto preciso juntar, e até quando?", "Entrada, imposto e cartório contra o que você guarda", c.cap.renda && c.alvo ? curto(c.alvo) : ""],
        ["simulador", "contas", "Quanto fica a parcela deste imóvel?", "SAC e Price, com seguros, TR e saldo devedor", ""],
        ["planta", "guindaste", "Quanto pago até as chaves?", "Mensais, intermediárias, INCC e juros de obra, mês a mês", planta ? `${planta} na planta` : ""],
        ["comparar", "balanca", "Planta ou pronto?", "Até que preço um pronto compensa a espera", ""],
        ["simulacoes", "colar", "O que a Caixa respondeu?", "O que digitar no simulador oficial e onde guardar", sims ? `${sims} guardada${sims > 1 ? "s" : ""}` : ""],
        ["mcmv", "casa", "Tenho direito ao programa?", "Triagem, faixas, juros e tetos de 2027", ""]
      ];
      const calc = [["banco", "Método do banco, passo a passo"], ["comparar", "Propostas de bancos lado a lado"], ["orcamento", "Cabe no meu mês?"], ["custos", "ITBI, cartório e outros custos"], ["amortizar", "Pagar antes: prazo ou parcela"], ["aluguel", "Comprar ou seguir no aluguel?"], ["juros", "Os juros estão abusivos?"]];
      raiz.innerHTML = `<section class="card fixo"><div class="body"><ul class="linhas">${perguntas.map(([h, ic, t, d, v]) => `<li><a class="linha-ir" href="#${h}"><span class="lead-ic">${window.Icone(ic)}</span><span><b>${esc(t)}</b><small>${esc(d)}</small></span>${v ? `<span class="v">${esc(v)}</span>` : window.Icone("seta", "p")}</a></li>`).join("")}</ul></div></section>
        <h2 class="secao">Calculadoras avulsas</h2><div class="atalhos">${calc.map(([k, t]) => `<a href="#calculadoras/${k}">${esc(t)}</a>`).join("")}</div>`;
    }
  };
})();
