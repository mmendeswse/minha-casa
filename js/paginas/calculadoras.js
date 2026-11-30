/* Calculadoras sobre o imóvel e o orçamento. */
(function () {
  "use strict";
  const { regras, num, brl, brl0, pct, prazoTxt, campo, selecao, marca, card, kv, alertas } = window.UI;
  const C = window.Calc;
  let atual = "orcamento";

  // Cada calculadora: campos [id, rótulo, padrão] e a função que devolve linhas e avisos.
  const CALCS = {
    orcamento: {
      nome: "Cabe no bolso?", sub: "Quanto sobra por mês com a casa nova",
      campos: () => [["liquida", "Renda líquida (R$)", Loja.e.perfil.liquida], ["despesas", "Despesas atuais, sem aluguel (R$)", Loja.e.perfil.despesas], ["parcela", "Parcela do financiamento (R$)"], ["construtora", "Parcela da construtora (R$)"], ["condo", "Condomínio (R$)"], ["iptu", "IPTU por ano (R$)"], ["contas", "Luz, água, gás, internet novas (R$)"], ["manut", "Manutenção e reparos (R$)"], ["reserva", "Reserva já guardada (R$)"]],
      conta(v) {
        const casa = v.parcela + v.construtora + v.condo + v.iptu / 12 + v.contas + v.manut;
        const sobra = v.liquida - v.despesas - casa;
        const gasto = v.despesas + casa;
        const av = [];
        if (!v.liquida || !v.despesas) av.push(["aviso", "Preencha renda e despesas", "Sem os dois valores a sobra não é confiável."]);
        else if (sobra < 0) av.push(["perigo", "Não cabe", "O mês fecha no negativo. Reduza o preço ou aumente a entrada."]);
        else if (sobra < v.liquida * 0.1) av.push(["aviso", "Muito apertado", "Sobra menos de 10% da renda líquida."]);
        else av.push(["sucesso", "Há folga", "Mantenha a reserva para imprevistos."]);
        const mostra = v.liquida && v.despesas;
        return { linhas: [["Custo mensal da casa nova", brl(casa)], ["Sobra por mês", mostra ? brl(sobra) : "—", mostra ? (sobra < 0 ? "down" : "up") : ""], ["Reserva sugerida (6 meses)", brl(gasto * 6)], ["Reserva cobre", gasto ? (v.reserva / gasto).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mês(es)" : "—"]], av };
      }
    },
    planta: {
      nome: "Na planta", sub: "Fluxo da construtora, saldo e correção pelo INCC",
      campos: () => [["preco", "Preço anunciado (R$)"], ["ato", "Ato / sinal (R$)"], ["qtdMensais", "Qtde. de mensais"], ["mensal", "Valor da mensal (R$)"], ["qtdAnuais", "Qtde. de intermediárias"], ["anual", "Valor da intermediária (R$)"], ["chaves", "Nas chaves (R$)"], ["qtdPos", "Qtde. pós-chaves"], ["pos", "Valor pós-chaves (R$)"], ["fgts", "FGTS (R$)"], ["subsidio", "Subsídio confirmado (R$)"], ["mesesEntrega", "Meses até a entrega"], ["incc", "INCC ao ano (%)", (regras().incc * 100).toFixed(2).replace(".", ",")]],
      conta(v) {
        const r = C.naPlanta({ ...v, incc: v.incc / 100 });
        const av = [];
        if (!v.preco) av.push(["info", "Informe o preço", "Copie os valores do folheto ou da proposta."]);
        else {
          if (v.qtdPos) av.push(["aviso", "Há parcelas depois das chaves", "Elas somam à parcela do banco e podem ter juros."]);
          if (r.saldoCorrigido > v.preco * regras().cotaPadrao) av.push(["perigo", "Saldo maior que a cota financiada", `O banco pode não cobrir. Reserve ao menos ${brl0(r.saldoCorrigido - v.preco * regras().cotaPadrao)} a mais.`]);
          av.push(["info", "Estimativa", "A correção foi aplicada ao saldo inteiro. As parcelas da construtora também costumam ser corrigidas, e podem existir juros de obra."]);
        }
        return { linhas: [["Total pago à construtora (sem correção)", brl(r.construtora)], ["Percentual do preço", v.preco ? pct(r.construtora / v.preco) : "—"], ["Saldo para o banco hoje", brl(r.saldo)], ["Correção estimada pelo INCC", brl(r.correcao)], ["Saldo estimado na entrega", brl(r.saldoCorrigido)]], av };
      }
    },
    custos: {
      nome: "Custos da compra", sub: "ITBI, cartório e outros gastos fora da entrada",
      campos: () => [["preco", "Preço do imóvel (R$)", Loja.e.sim.preco], ["itbiPct", "ITBI (%)", (regras().itbiPct * 100).toFixed(2).replace(".", ",")], ["isencaoAte", "Isenção de ITBI até (R$)", String(regras().itbiIsencao).replace(".", ",")], ["cartorio", "Cartório: registro e taxas (R$)"], ["avaliacao", "Tarifa de avaliação do banco (R$)"], ["mudanca", "Mudança, móveis e reparos (R$)"]],
      marcas: [["isento", "Tenho direito à isenção de ITBI (confira na prefeitura)"]],
      conta(v) {
        const r = C.custosCompra({ ...v, itbiPct: v.itbiPct / 100 });
        return { linhas: [["ITBI estimado", brl(r.itbi), r.itbi ? "" : "up"], ["Total de custos", brl(r.total)], ["Percentual do preço", v.preco ? pct(r.total / v.preco) : "—"]],
          av: [["info", "Confira na sua cidade", "Alíquota, base de cálculo e isenção mudam por município. O valor de isenção preenchido é o da cidade de São Paulo em 2026. Peça o orçamento ao cartório; a primeira compra pelo SFH pode ter 50% de desconto no registro."]] };
      }
    },
    juntar: {
      nome: "Juntar a entrada", sub: "Quanto tempo falta",
      campos: () => [["alvo", "Valor que preciso (R$)"], ["guardado", "Já tenho (R$)", Loja.e.perfil.dinheiro], ["porMes", "Guardo por mês (R$)", Loja.e.perfil.guarda]],
      conta(v) {
        const m = C.mesesParaJuntar(v.alvo, v.guardado, v.porMes);
        let quando = "—";
        if (v.alvo && Number.isFinite(m)) { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + m); quando = d.toLocaleDateString("pt-BR", { month: "long", year: "numeric" }); }
        return { linhas: [["Falta juntar", brl(Math.max(0, v.alvo - v.guardado))], ["Tempo", v.alvo ? (Number.isFinite(m) ? prazoTxt(m) : "informe quanto guarda") : "—"], ["Previsão", quando]],
          av: [["info", "Sem rendimento", "A conta não considera juros da aplicação nem aumento do preço do imóvel."]] };
      }
    },
    amortizar: {
      nome: "Pagar antes", sub: "Efeito de uma amortização extra todo mês",
      campos: () => [["valor", "Saldo financiado (R$)"], ["taxa", "Juros ao ano (%)"], ["prazo", "Prazo restante (meses)"], ["extra", "Extra por mês (R$)"]],
      escolhas: [["sistema", "Sistema", [["SAC", "SAC"], ["PRICE", "Price"]]]],
      conta(v, bruto) {
        const meses = Math.min(Math.round(v.prazo), 600);
        const sis = bruto.sistema || "SAC";
        const a = C.tabela(sis, v.valor, v.taxa / 100, meses, 0, 0), b = C.tabela(sis, v.valor, v.taxa / 100, meses, 0, v.extra);
        return { linhas: [["Sem extra: quitação", a.meses ? prazoTxt(a.meses) : "—"], ["Com extra: quitação", b.meses ? prazoTxt(b.meses) : "—"], ["Tempo a menos", a.meses ? prazoTxt(a.meses - b.meses) : "—", "up"], ["Juros sem extra", brl0(a.totalJuros)], ["Juros com extra", brl0(b.totalJuros)], ["Economia de juros", brl0(a.totalJuros - b.totalJuros), "up"]],
          av: [["info", "Redução de prazo", "A conta mantém a parcela e encurta o prazo. Guarde a reserva de emergência antes de amortizar."]] };
      }
    },
    aluguel: {
      nome: "m² e aluguel", sub: "Preço por metro e comparação com alugar",
      campos: () => [["preco", "Preço do imóvel (R$)"], ["area", "Área (m²)"], ["medio", "Preço médio do m² na região (R$)"], ["aluguel", "Aluguel de um imóvel parecido (R$)"], ["juros", "1º mês: juros e seguros (R$)"], ["fixos", "Condomínio de dono, IPTU e manutenção (R$)"]],
      conta(v) {
        const m2 = v.area ? v.preco / v.area : 0, dif = m2 && v.medio ? m2 / v.medio - 1 : null;
        const av = [];
        if (dif !== null && dif < -0.2) av.push(["perigo", "Muito abaixo da região", "Desconto acima de 20% sem explicação é sinal de golpe ou de problema no imóvel."]);
        if (dif !== null && dif > 0.15) av.push(["aviso", "Acima da região", "Peça justificativa e negocie."]);
        av.push(["info", "Comparar com aluguel", "Juros, seguros e custos de dono não voltam para você; a amortização vira patrimônio."]);
        return { linhas: [["Preço por m²", m2 ? brl(m2) : "—"], ["Diferença para a região", dif === null ? "—" : (dif > 0 ? "+" : "") + pct(dif)], ["Custo que não volta, como dono", brl(v.juros + v.fixos)], ["Aluguel", brl(v.aluguel)], ["Aluguel por ano sobre o preço", v.preco ? pct((v.aluguel * 12) / v.preco) : "—"]], av };
      }
    }
  };

  window.Paginas.calculadoras = {
    titulo: "Calculadoras",
    montar(raiz) {
      const desenhar = () => {
        const def = CALCS[atual];
        const guardado = (Loja.e.calc[atual] = Loja.e.calc[atual] || {});
        const campos = def.campos();
        const valor = (id, d) => (guardado[id] !== undefined ? guardado[id] : d || "");
        raiz.innerHTML = `<div class="abas" role="tablist">${Object.entries(CALCS).map(([k, c]) => `<button role="tab" aria-selected="${k === atual}" class="${k === atual ? "ativo" : ""}" data-calc="${k}">${c.nome}</button>`).join("")}</div>
          <div class="grid"><div class="c5">${card(def.nome, `<div class="campos2">${campos.map(([id, rotulo, d]) => campo({ id, rotulo, valor: valor(id, d) })).join("")}</div>
            ${(def.escolhas || []).map(([id, rotulo, opcoes]) => selecao({ id, rotulo, opcoes, valor: guardado[id] })).join("")}
            ${(def.marcas || []).map(([id, rotulo]) => marca({ id, rotulo, valor: guardado[id] })).join("")}
            <button class="btn" id="zerar">Limpar campos</button>`, { sub: def.sub })}</div><div class="c7" id="saida"></div></div>`;
        const contar = () => {
          const v = {};
          campos.forEach(([id, , d]) => { v[id] = num(valor(id, d)); });
          (def.marcas || []).forEach(([id]) => { v[id] = !!guardado[id]; });
          const r = def.conta(v, guardado);
          raiz.querySelector("#saida").innerHTML = card("Resultado", kv(r.linhas) + alertas(r.av), { pad: false });
        };
        window.UI.ligar(raiz, guardado, contar);
        raiz.querySelectorAll("[data-calc]").forEach((b) => (b.onclick = () => { atual = b.dataset.calc; desenhar(); }));
        raiz.querySelector("#zerar").onclick = () => { delete Loja.e.calc[atual]; Loja.salvar(); desenhar(); };
        contar();
      };
      desenhar();
    }
  };
})();
