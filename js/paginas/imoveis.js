/* Imóveis: cadastro e comparação das opções. */
(function () {
  "use strict";
  const { regras, num, brl, brl0, pct, esc, campo, selecao, card, tabela, modal, aviso } = window.UI;
  const C = window.Calc;
  const TIPO = { apto: "Apartamento", casa: "Casa" };
  const SIT = { novo: "Novo, pronto", usado: "Usado", planta: "Na planta" };

  function numeros(im) {
    const R = regras(), p = Loja.e.perfil, s = Loja.e.sim;
    const preco = num(im.preco), area = num(im.area);
    const fin = Math.max(0, Math.min(preco * R.cotaPadrao, preco - num(p.dinheiro) - num(p.fgts)));
    const taxa = num(s.taxa) > 0 ? num(s.taxa) / 100 : C.taxaSugerida(num(p.renda), p.cotista, p.norte, R);
    const parcela = fin ? C.primeiraSAC(fin, taxa, C.prazoMaximo(num(p.idade), R), num(s.seguro)) : 0;
    const mensal = parcela + num(im.condominio) + num(im.iptu) / 12;
    return { preco, area, m2: area ? preco / area : 0, fin, parcela, mensal };
  }

  function formulario(im, aoFim) {
    const novo = !im;
    const d = im ? { ...im } : { tipo: "apto", situacao: "novo", vendedor: "pj" };
    const c = (id, rotulo, extra = {}) => campo({ id, rotulo, valor: d[id] ?? "", ...extra });
    const m = modal(novo ? "Novo imóvel" : "Editar imóvel", `
      ${c("nome", "Apelido do imóvel", { modo: "text", dica: "ex.: Casa da rua das Flores" })}
      <div class="par">${selecao({ id: "tipo", rotulo: "Tipo", valor: d.tipo, opcoes: Object.entries(TIPO) })}${selecao({ id: "situacao", rotulo: "Situação", valor: d.situacao, opcoes: Object.entries(SIT) })}</div>
      ${selecao({ id: "vendedor", rotulo: "Quem vende", valor: d.vendedor, opcoes: [["pj", "Construtora ou empresa"], ["pf", "Pessoa física"]] })}
      ${c("endereco", "Endereço", { modo: "text" })}
      <div class="par">${c("preco", "Preço (R$)")}${c("avaliacao", "Avaliação do banco (R$)")}</div>
      <div class="par3">${c("area", "Área (m²)")}${c("quartos", "Quartos", { modo: "numeric" })}${c("vagas", "Vagas", { modo: "numeric" })}</div>
      <div class="par">${c("condominio", "Condomínio/mês (R$)")}${c("iptu", "IPTU por ano (R$)")}</div>
      <div class="par">${c("matricula", "Matrícula e cartório", { modo: "text" })}${c("contato", "Corretor e CRECI", { modo: "text" })}</div>
      <div class="campo"><label for="nota">Anotações</label><textarea id="nota" data-k="nota">${esc(d.nota)}</textarea></div>`, {
      aoSalvar(el) {
        el.querySelectorAll("[data-k]").forEach((i) => { d[i.dataset.k] = i.value.trim(); });
        if (!d.nome) { aviso("Dê um apelido ao imóvel"); el.querySelector("#nome").focus(); return false; }
        if (novo) { d.id = Loja.novoId(); Loja.e.imoveis.push(d); }
        else Object.assign(im, d);
        Loja.salvar(); aoFim();
      }
    });
    m.classList.add("largo");
  }

  window.Paginas.imoveis = {
    titulo: "Imóveis",
    numeros, TIPO, SIT,
    montar(raiz) {
      const desenhar = () => {
        const lista = Loja.e.imoveis;
        const cartoes = lista.map((im) => {
          const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id);
          return `<div class="c4"><article class="cartao-item">
            <div class="linha1"><div><div class="nome">${esc(im.nome)}</div><div class="tipo">${esc(TIPO[im.tipo] || "Imóvel")} · ${esc(SIT[im.situacao] || "")}</div></div>
              ${ck.problemas ? `<span class="selo-tag selo-atrasado">${ck.problemas} problema(s)</span>` : ""}</div>
            <div class="saldo">${n.preco ? brl0(n.preco) : "Sem preço"}</div>
            <div class="rodape">${esc(im.endereco || "Endereço não informado")}</div>
            <div class="mini">${[n.m2 ? brl0(n.m2) + "/m²" : "", n.area ? im.area + " m²" : "", im.quartos ? im.quartos + " quarto(s)" : "", im.vagas ? im.vagas + " vaga(s)" : ""].filter(Boolean).map((t) => `<span class="selo-tag selo-cat">${esc(t)}</span>`).join("")}</div>
            <div class="progresso fina"><i style="width:${ck.total ? (ck.ok / ck.total) * 100 : 0}%"></i></div>
            <div class="progresso-legenda"><span>Checklist</span><span>${ck.ok} de ${ck.total}</span></div>
            <div class="botoes"><button class="btn pequeno primario" data-ac="checar" data-id="${im.id}">Checklist</button>
              <button class="btn pequeno" data-ac="simular" data-id="${im.id}">Simular</button>
              <button class="btn pequeno" data-ac="editar" data-id="${im.id}">Editar</button>
              <button class="btn pequeno perigo" data-ac="excluir" data-id="${im.id}">Excluir</button></div></article></div>`;
        }).join("");
        const comp = lista.length > 1 ? card("Comparação", tabela(["Imóvel", "Preço", "R$/m²", "Financiar", "1ª parcela SAC", "Custo mensal", "Checklist", "Problemas"],
          lista.map((im) => {
            const n = numeros(im), ck = window.Paginas.checklist.resumo(im.id);
            return [im.nome, brl0(n.preco), n.m2 ? brl0(n.m2) : "—", brl0(n.fin), brl(n.parcela), brl(n.mensal), pct(ck.total ? ck.ok / ck.total : 0, 0), String(ck.problemas)];
          })), { sub: "Usa a entrada e o FGTS do seu perfil, até a cota financiada. Custo mensal = parcela + condomínio + IPTU/12", pad: false }) : "";
        raiz.innerHTML = `<div class="barra"><p>Cadastre cada casa ou apartamento que visitar. Cada um tem checklist, documentos e contrato próprios.</p><button class="btn primario" id="novo">+ Novo imóvel</button></div>
          ${lista.length ? `<div class="grid">${cartoes}</div>${comp}` : card("Nenhum imóvel cadastrado", `<div class="empty">Toque em <b>Novo imóvel</b> para começar a comparar.</div>`)}`;
        raiz.querySelector("#novo").onclick = () => formulario(null, desenhar);
        raiz.querySelectorAll("[data-ac]").forEach((b) => b.addEventListener("click", () => {
          const im = Loja.e.imoveis.find((i) => i.id === b.dataset.id);
          if (!im) return;
          if (b.dataset.ac === "editar") formulario(im, desenhar);
          if (b.dataset.ac === "checar") { window.App.escolher(im.id); location.hash = "#checklist"; }
          if (b.dataset.ac === "simular") {
            Object.assign(Loja.e.sim, { tipo: im.tipo, situacao: im.situacao, preco: im.preco || "", entrada: Loja.e.perfil.dinheiro, fgts: Loja.e.perfil.fgts });
            Loja.salvar(); location.hash = "#simulador";
          }
          if (b.dataset.ac === "excluir") modal("Excluir imóvel", `<p>Excluir <b>${esc(im.nome)}</b>, com o checklist, os documentos e o contrato dele? Não dá para desfazer.</p>`, {
            ok: "Excluir", perigo: true,
            aoSalvar() {
              Loja.e.imoveis = Loja.e.imoveis.filter((i) => i.id !== im.id);
              delete Loja.e.checks[im.id]; delete Loja.e.docs[im.id]; delete Loja.e.contrato[im.id];
              window.App.escolher("geral"); Loja.salvar(); desenhar();
            }
          });
        }));
      };
      desenhar();
    }
  };
})();
