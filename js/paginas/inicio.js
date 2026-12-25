/* Início: onde você está na compra, o que fazer agora e se o dinheiro acompanha. */
(function () {
  "use strict";
  const { num, reais, curto, pct, esc, card, alertas, aviso, hojeISO, dataBR, diasAte } = window.UI;
  const P = window.Plan;
  const CASA = '<svg class="bv-ic" viewBox="0 0 512 512" aria-hidden="true"><rect x="8" y="8" width="496" height="496" rx="120" fill="#FBFCFE" stroke="#1D4B8F" stroke-width="16"/><path d="M112 256 256 132l144 124M150 236v140a24 24 0 0 0 24 24h164a24 24 0 0 0 24-24V236" fill="none" stroke="#1D4B8F" stroke-width="40" stroke-linecap="round" stroke-linejoin="round"/><rect x="208" y="262" width="96" height="96" rx="14" fill="#F5B83D"/><path d="M256 262v96M208 310h96" stroke="#1D4B8F" stroke-width="12"/></svg>';

  function quadro(e, c) {
    const comMes = c.meses !== null, faltam = !comMes ? "" : c.meses === 0 ? "É agora" : `Faltam ${c.meses} ${c.meses === 1 ? "mês" : "meses"}`;
    const a = e.andares[e.atual], comprado = Loja.e.imoveis.find((i) => i.status === "comprado");
    const titulo = e.completo ? "A casa é sua" : comprado ? "Rumo às chaves" : comMes ? `Comprar em ${P.mesLongo(c.pl.compra)}` : c.cap.renda ? "Quando você quer comprar?" : "Do primeiro cálculo às chaves";
    const sub = e.completo ? "Todas as janelas estão acesas. Guarde os prazos de garantia." : comMes || comprado ? `Você está no <b>${e.atual + 1}º andar, ${esc(a.nome)}</b>. ${a.passos.length - a.feitos === 1 ? "Falta 1 passo" : `Faltam ${a.passos.length - a.feitos} passos`} para subir.` : c.cap.renda ? "Com o mês marcado, o app diz quanto guardar e o que fazer em cada fase." : "Cada janela acesa é um passo feito. Comece pela sua renda.";
    const botao = !c.cap.renda ? `<a class="btn primario" href="#perfil">Preencher meu perfil</a>${window.Sync ? '<button type="button" class="btn" id="jaUso">Já uso em outro aparelho</button>' : ""}` : !comMes && !comprado ? `<a class="btn primario" href="#plano">Marcar o mês da compra</a>` : "";
    return `<section class="planta-hero" aria-label="Andamento da compra"><div class="ph-txt"><div class="ph-cab"><h1>${titulo}</h1><p>${sub}</p>${botao ? `<div class="botoes">${botao}</div>` : ""}</div>
        <dl class="carimbo ph-pe"><div><dt>Andar</dt><dd>${e.atual + 1} de ${e.andares.length}</dd></div><div><dt>Passos</dt><dd>${e.feitos} de ${e.total}</dd></div><div><dt>Imóvel até</dt><dd>${c.cap.renda && c.maximo ? curto(c.maximo) : "–"}</dd></div></dl></div>
      <div class="ph-pred">${window.Passos.predio(e, faltam)}</div></section>`;
  }

  function agora(e) {
    const l = window.Passos.proximos(3, e); if (!l.length) return "";
    const [a, ...resto] = l, auto = window.Passos.ANDARES.flatMap((x) => x.passos).find((x) => x.id === a.id).auto;
    return `<div class="secao-linha"><h2 class="secao">Próximos passos</h2><a href="#roteiro">Ver o roteiro</a></div>
      <section class="card fixo"><div class="agora" style="border:0">${`<button type="button" class="jan-btn${a.parte ? " meia" : ""}" data-passo="${a.id}" aria-pressed="false" aria-label="Marcar como feito: ${esc(a.titulo)}"></button>`}
        <div><b>${esc(a.titulo)}</b><p>${a.parte ? `${a.parte[0]} de ${a.parte[1]} feitos. ` : ""}${esc(a.detalhe)}</p></div><a class="btn primario" href="#${a.pg}">${auto ? "Fazer agora" : "Abrir"}</a></div>
        <ul class="passo-lista">${resto.map((s) => window.Passos.linha(s)).join("")}</ul></section>`;
  }

  function entrada(c) {
    if (!c.cap.renda || !c.preco) return "";
    const v = window.Paginas.plano.veredito(c), tem = c.saldo + c.fgts, base = Math.max(c.completo, tem, 1), f = (x) => Math.max(0, Math.min(100, (x / base) * 100)), planta = c.caminho === "planta" && c.minimo < c.completo * 0.97;
    const mes = hojeISO().slice(0, 7), noMes = (c.pl.aportes || []).filter((a) => String(a.data).slice(0, 7) === mes).reduce((s, a) => s + num(a.valor), 0);
    return card("🐷 Entrada", `<div class="meta-num"><b>${reais(tem)}</b><span>de ${reais(c.completo)} com imposto e cartório</span></div>
        <div class="meta-barra" role="img" aria-label="${pct(tem / Math.max(c.completo, 1), 0)} do necessário"><i style="width:${f(c.saldo)}%;background:var(--s1)"></i><i style="width:${f(c.fgts)}%;background:var(--s2)"></i>${planta ? `<span class="tique" style="left:${f(c.minimo)}%"></span>` : ""}</div>
        <div class="gr-chave"><span><i style="background:var(--s1)"></i>Guardado: ${curto(c.saldo)}</span><span><i style="background:var(--s2)"></i>FGTS: ${curto(c.fgts)}</span>${planta ? `<span><i style="background:var(--texto);width:3px;border-radius:1px"></i>Dá para assinar: ${curto(c.minimo)}</span>` : ""}</div>
        <p class="frase pad-t"><b>${esc(v.t)}.</b> ${esc(v.d)}</p>
        <div class="botoes pad-t"><button type="button" class="btn primario" id="depositar">Registrar depósito</button><a class="btn" href="#plano">Ver o plano</a></div>
        ${c.guarda ? `<p class="nota">Neste mês: ${reais(noMes)} de ${reais(c.guarda)}.</p>` : ""}`, { classe: "fixo" });
  }

  function bolso(c) {
    if (!c.cap.renda) return "";
    const p = Loja.e.perfil, folga = num(p.liquida) && num(p.despesas) ? num(p.liquida) - num(p.despesas) + num(p.aluguel) : null;
    const l = [["#perfil", "Parcela de até", reais(c.cap.parcela), folga !== null && folga < c.cap.parcela ? `Seu mês comporta ${reais(Math.max(0, folga))}` : `${pct(c.cap.R.limiteRenda, 0)} da renda bruta`], ["#mcmv", c.cap.faixa ? c.cap.faixa.nome : "Fora do programa", pct(c.cap.taxa, 2), c.cap.faixa ? `Imóvel até ${reais(c.cap.faixa.teto)}` : "Juros de mercado"], ["#plano", "Imóvel de até", c.maximo ? reais(c.maximo) : "–", c.meses ? `Em ${P.mesCurto(c.pl.compra)}, ${c.caminho === "planta" ? "na planta" : "pronto"}` : `Hoje, ${c.caminho === "planta" ? "na planta" : "pronto"}`]];
    return card("💰 Quanto cabe", `<ul class="linhas">${l.map(([h, t, v, s]) => `<li><a class="linha-ir sem-ic" href="${h}"><span><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="v">${esc(v)}</span></a></li>`).join("")}</ul>`, { classe: "fixo", pad: false });
  }

  function prazos() {
    const l = window.Agenda.proximos(3);
    return card("🗓️ Agenda", (l.length ? l.map(window.Agenda.linha).join("") : `<p class="nota pad2">Nada marcado. Anote visitas, a ida ao banco e os prazos do contrato.</p>`)
      + `<div class="pad2"><div class="botoes"><button type="button" class="btn pequeno" id="marcarAg">Marcar compromisso</button><a class="btn pequeno leve" href="#agenda">Ver agenda</a></div></div>`, { classe: "fixo", pad: false });
  }

  function mercado() {
    const novas = window.Dados.NOVIDADES_REGRAS || [], S = (window.Indicadores && window.Indicadores.info()) || {}, F = window.Dados.F;
    const ind = [["Selic", S.selic && S.selic.pct], ["INCC em 12 meses", S.incc12m && S.incc12m.pct], ["TR em 12 meses", S.trAnual && S.trAnual.pct]].filter(([, v]) => Number.isFinite(+v));
    return card("📰 O que mudou nas regras", novas.map(([d, , t, txt, f]) => `<div class="texto"><b>${esc(t)}</b><p>${esc(txt)} ${F[f] ? `<a href="${F[f][1]}" target="_blank" rel="noopener noreferrer">Fonte</a>, ` : ""}${esc(dataBR(d))}.</p></div>`).join("")
      + (ind.length ? `<div class="pad2 pad-t"><div class="mini">${ind.map(([t, v]) => `<span class="selo-tag selo-cat">${esc(t)}: ${(+v).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%</span>`).join("")}</div></div>` : ""), { classe: "fixo", pad: false });
  }

  window.Paginas.inicio = {
    titulo: "Início",
    capacidade: window.Paginas.perfil.capacidade,
    montar(raiz) {
      const desenhar = () => {
        const e = window.Passos.estado(), c = window.Paginas.plano.contas(), vivos = Loja.e.imoveis.filter((i) => i.status !== "descartado");
        const ub = (Loja.e.meta || {}).ultimoBackup, dias = ub ? -diasAte(ub.em.slice(0, 10)) : null, sinc = window.Sync && window.Sync.conectado();
        const lembrete = !sinc && (vivos.length || (c.pl.aportes || []).length) && (!ub || dias > 30)
          ? alertas([["aviso", ub ? `Último backup há ${dias} dias` : "Seus dados só existem neste aparelho", "Ligue a sincronização ou guarde um backup: se o navegador for limpo, tudo se perde."]]).replace("</p>", ' <a href="#ajustes">Resolver em Ajustes</a></p>').replace('class="alertas-lista"', 'class="alertas-lista" style="padding:14px 0 0"') : "";
        raiz.innerHTML = `${quadro(e, c)}${lembrete}<div id="instalar"></div>${agora(e)}
          ${c.cap.renda ? `<h2 class="secao">O dinheiro</h2><div class="grid"><div class="c7">${entrada(c)}</div><div class="c5">${bolso(c)}</div></div>` : ""}
          ${vivos.length ? `<div class="secao-linha"><h2 class="secao">Melhores imóveis</h2><a href="#imoveis">Ver ${vivos.length > 1 ? `os ${vivos.length}` : "ficha"}</a></div><section class="card fixo"><div class="body"><ul class="linhas" id="melhores"></ul></div></section>`
            : c.cap.renda ? `<h2 class="secao">Imóveis</h2><section class="card fixo"><div class="body pad" style="padding-top:18px"><p class="frase">Achou um apartamento? Cole o anúncio: o app lê preço, tamanho e endereço, compara com o que se paga na região e dá uma nota.</p><div class="botoes"><a class="btn primario" href="#receber">${window.Icone("colar")}Colar anúncio</a><a class="btn" href="#precos">Ver preços pagos na cidade</a></div></div></section>` : ""}
          <div class="grid" style="margin-top:26px"><div class="c6">${prazos()}</div><div class="c6">${mercado()}</div></div>`;

        window.Passos.ligar(raiz, desenhar);
        window.Agenda.ligar(raiz, desenhar);
        const q = (s) => raiz.querySelector(s);
        if (q("#jaUso")) q("#jaUso").onclick = () => window.Sync.abrirEntrar();
        if (q("#depositar")) q("#depositar").onclick = () => window.Paginas.plano.registrar(desenhar);
        q("#marcarAg").onclick = () => window.Agenda.editar(null, desenhar);
        if (window.PWA) window.PWA.convite(q("#instalar"));

        const ul = q("#melhores");
        if (ul) Promise.all(vivos.map((im) => window.Oportunidade.avaliar(im).then((r) => ({ im, r }), () => ({ im, r: null })))).then((l) => {
          if (!ul.isConnected) return;
          const val = (x) => (x.r && x.r.rotulo !== "Faltam dados" ? x.r.nota : -1);
          ul.innerHTML = l.sort((a, b) => val(b) - val(a)).slice(0, 3).map(({ im, r }) => `<li><a class="linha-ir" href="#imoveis/${im.id}"><span class="nota-op ${r ? r.classe : ""}"><span class="n">${r && val({ r }) >= 0 ? r.nota : "?"}</span></span><span><b>${esc(im.nome)}</b><small>${esc(r && r.rotulo !== "Faltam dados" ? `${r.rotulo}. ${r.resumo}` : "Faltam dados para a nota")}</small></span><span class="v">${num(im.preco) ? curto(num(im.preco)) : ""}</span></a></li>`).join("");
        });
      };
      desenhar();
    }
  };
})();
