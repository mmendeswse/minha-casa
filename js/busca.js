/* busca.js — procura em tudo: telas, imóveis, passos, palavras, regras e listas do app. */
(function () {
  "use strict";
  const { esc, reais, num } = window.UI;
  const el = document.getElementById("busca");
  const plano = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  // Palavras que as pessoas usam para cada tela.
  const APELIDOS = { perfil: "renda salario idade fgts quanto posso comprar bolso", plano: "meta entrada juntar dinheiro guardar deposito 2027 data", agenda: "visita prazo compromisso calendario lembrete", simulador: "parcela financiamento sac price juros", planta: "obra incc chaves construtora fluxo mensais intermediarias juros de obra medicao", comparar: "pronto usado vale a pena empate", simulacoes: "caixa banco oficial simulador", mcmv: "programa faixa subsidio teto regras", calculadoras: "itbi cartorio amortizar cet aluguel", precos: "valor regiao bairro m2 metro quadrado itbi", mapa: "metro estacao zap quintoandar anuncio regiao", imoveis: "apartamento casa cadastrar", receber: "anuncio colar compartilhar link", construtoras: "processo reclamacao mrv cury tenda", pesquisa: "antes do sinal matricula", checklist: "conferir vistoria imovel", documentos: "papel certidao", negociacao: "proposta corretor", contrato: "clausula pdf distrato multa", guia: "golpe perguntas corretor", vistoria: "defeito chaves garantia", reforma: "obra piso pintura", resumo: "dossie imprimir", glossario: "palavra significado", ajustes: "backup sincronizar tema aviso notificacao instalar taxa" };

  function indice() {
    const D = window.Dados, A = window.App, l = [];
    const por = (grupo, titulo, sub, href, extra = "") => l.push({ grupo, titulo, sub, href, chave: plano(titulo + " " + sub + " " + extra) });
    A.AREAS.forEach(([, area, , secs]) => secs.forEach(([pg, t]) => por("Telas", pg === "inicio" ? "Início" : t, pg === "inicio" ? "Andamento e próximos passos" : A.LEADS[pg] || "", "#" + pg, area + " " + (APELIDOS[pg] || ""))));
    por("Telas", "Colar anúncio", "Cadastrar um imóvel a partir do texto do anúncio", "#receber", APELIDOS.receber); por("Telas", "Ajustes", A.LEADS.ajustes, "#ajustes", APELIDOS.ajustes);
    Loja.e.imoveis.forEach((i) => por("Meus imóveis", i.nome, [i.bairro || i.endereco, num(i.preco) ? reais(num(i.preco)) : ""].filter(Boolean).join(", "), "#imoveis/" + i.id, (i.nota || "") + " " + (i.endereco || "")));
    window.Passos.estado().andares.forEach((a) => a.passos.forEach((s) => por("Passos", s.titulo, `${a.n + 1}º andar, ${a.nome}`, "#" + s.pg, s.detalhe)));
    window.Glossario.TERMOS.forEach((t) => por("Palavras", t.nome, t.oque, "termo:" + t.id, t.pratica));
    Loja.e.construtoras.forEach((c) => por("Construtoras", c.nome, `${(c.fatos || []).length} registros`, "#construtoras"));
    window.Agenda.itens().filter((a) => !a.feito).forEach((a) => por("Agenda", a.titulo, window.Agenda.quando(a), "#agenda", a.n));
    (D.PESQUISA || []).forEach(([, , g]) => g.forEach(([, , t, d]) => por("Antes do sinal", t, String(d).slice(0, 110), "#pesquisa", d)));
    (D.CHECKLIST || []).forEach(([, g]) => g.forEach(([, t, d]) => por("Checklist", t, String(d || "").slice(0, 110), "#checklist", d)));
    (D.MCMV_REQUISITOS || []).forEach(([, , g]) => g.forEach(([, t, d]) => por("Minha Casa, Minha Vida", t, String(d).slice(0, 110), "#mcmv", d)));
    (D.GOLPES || []).forEach((g) => { const [t, d] = Array.isArray(g) ? [g[g.length > 2 ? 1 : 0], g[g.length > 2 ? 2 : 1]] : [g, ""]; por("Golpes e cuidados", A.semEmoji(t), String(d || "").slice(0, 110), "#guia", d); });
    return l;
  }

  let dados = null, foco = null;
  function procurar(q) {
    const t = plano(q).split(/\s+/).filter(Boolean), caixa = el.querySelector("#bres");
    if (!t.length) {
      caixa.innerHTML = `<h4>Ir para</h4><ul class="linhas">${[["#receber", "Colar anúncio", "colar"], ["#plano/deposito", "Registrar depósito", "cofre"], ["#agenda/nova", "Marcar compromisso", "calendario"], ["#precos", "Preços pagos em São Paulo", "predio"], ["#planta", "Pagamento até as chaves", "guindaste"], ["#glossario", "Glossário", "livro"]].map(([h, n, ic]) => `<li><a class="linha-ir" href="${h}"><span class="lead-ic">${window.Icone(ic)}</span><span><b>${n}</b></span>${window.Icone("seta", "p")}</a></li>`).join("")}</ul>`;
      return;
    }
    const r = dados.map((x) => { if (!t.every((p) => x.chave.includes(p))) return null; const n = plano(x.titulo); return { ...x, peso: (n.startsWith(t[0]) ? 0 : n.includes(t[0]) ? 1 : 2) + (x.grupo === "Telas" || x.grupo === "Meus imóveis" ? 0 : x.grupo === "Palavras" ? 0.4 : 0.8) }; }).filter(Boolean).sort((a, b) => a.peso - b.peso).slice(0, 40);
    const grupos = [...new Set(r.map((x) => x.grupo))];
    caixa.innerHTML = grupos.length ? grupos.map((g) => `<h4>${esc(g)}</h4><ul class="linhas">${r.filter((x) => x.grupo === g).slice(0, 7).map((x) => (x.href.startsWith("termo:") ? `<li><button type="button" class="linha-ir sem-ic" data-abre-termo="${x.href.slice(6)}"><span><b>${esc(x.titulo)}</b><small>${esc(x.sub)}</small></span>${window.Icone("seta", "p")}</button></li>` : `<li><a class="linha-ir sem-ic" href="${esc(x.href)}"><span><b>${esc(x.titulo)}</b><small>${esc(x.sub)}</small></span>${window.Icone("seta", "p")}</a></li>`)).join("")}</ul>`).join("")
      : `<div class="empty">Nada com "${esc(q)}". Tente uma palavra só, como <b>parcela</b> ou <b>matrícula</b>.</div>`;
  }
  function abrir() {
    dados = indice(); foco = document.activeElement;
    el.innerHTML = `<div class="dentro"><div class="busca-cab"><div class="busca-campo">${window.Icone("busca")}<input type="search" id="bq" placeholder="O que você procura?" aria-label="Buscar no app" autocomplete="off" enterkeyhint="search"></div><button type="button" class="icone-btn" id="bx" aria-label="Fechar busca">${window.Icone("fechar")}</button></div><div id="bres" aria-live="polite"></div></div>`;
    el.classList.add("on"); document.body.classList.add("com-janela"); window.UI.vigiar(fechar);
    const q = el.querySelector("#bq"); q.focus(); procurar("");
    q.addEventListener("input", () => procurar(q.value));
    el.querySelector("#bx").onclick = fechar;
  }
  function fechar() {
    if (!el.classList.contains("on")) return;
    el.classList.remove("on"); el.innerHTML = ""; document.body.classList.remove("com-janela"); window.UI.soltar(); dados = null;
    if (foco && foco.isConnected) foco.focus({ preventScroll: true });
  }
  el.addEventListener("click", (e) => {
    const t = e.target.closest("[data-abre-termo]");
    if (t) { const id = t.dataset.abreTermo; fechar(); location.hash = "#glossario/" + id; return; }
    const a = e.target.closest("a[href]"); if (a) { const h = a.getAttribute("href"); e.preventDefault(); fechar(); window.App.ir(h); }
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") fechar();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (el.classList.contains("on")) fechar(); else abrir(); }
  });
  window.Busca = { abrir, fechar };
})();
