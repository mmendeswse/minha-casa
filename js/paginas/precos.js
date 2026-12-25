/* Preços pagos em São Paulo: compras registradas na prefeitura, na planta pelo programa e em prédios prontos. */
(function () {
  "use strict";
  const { num, reais, curto, pct, esc, card, kpi, aviso } = window.UI;
  const F = { aba: "planta", dist: "", ate: "", metro: "", ordem: "n12", q: "", mostrar: 20 };
  const G = () => window.Geo;

  const mapaDe = (i) => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(i.lat !== null && i.lat !== undefined ? `${i.lat},${i.lon}` : `${i.endereco}, São Paulo - SP`);
  const buscaDe = (i) => "https://www.google.com/search?q=" + encodeURIComponent(`lançamento apartamento "${i.rua.replace(/^(Rua|Avenida|Alameda|Travessa|Praça|Estrada|Largo) /, "")}" ${i.num} ${i.bairro || i.distrito} São Paulo Minha Casa Minha Vida`);
  // número da linha em branco ou azul-escuro, o que der mais contraste com a cor dela
  const corClara = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2] > 0.21; };
  const bola = (l, linhas) => { const x = linhas[l]; return x ? `<span class="bola${corClara(x[1]) ? " clara" : ""}" style="background:${esc(x[1])}" title="Linha ${esc(l)} ${esc(x[0])}">${esc(l)}</span>` : ""; };

  window.Paginas.precos = {
    titulo: "Preços pagos em São Paulo",
    bola,
    montar(raiz) {
      const plano = window.Paginas.plano.contas(), cap = plano.cap, max = plano.maximo;
      raiz.innerHTML = `<div class="empty">Carregando as compras registradas…</div>`;
      Promise.all([window.SP.resumo(), window.SP.planta(), window.SP.estacoes()]).then(([R, P, E]) => {
        if (!raiz.isConnected) return;
        // metrô de cada endereço (uma vez só)
        if (!P.comMetro) { P.lista.forEach((i) => { if (i.lat === null) return; let m = null; E.lista.forEach((e) => { if (e.obra) return; const d = G().metros([i.lat, i.lon], [e.lat, e.lon]); if (!m || d < m.m) m = { e, m: d }; }); i.metro = m; }); P.comMetro = true; }
        const fz = R.fipezap, per = `${window.Plan.mesCurto(R.de)} a ${window.Plan.mesCurto(R.ate)}`;
        raiz.innerHTML = `<div class="kpi-row">
            ${kpi({ rotulo: "Na planta, pelo programa", valor: reais(P.cidade.v), sub: `Metade pagou de ${curto(P.cidade.q[0])} a ${curto(P.cidade.q[1])}` })}
            ${kpi({ rotulo: "Apartamento pronto", valor: reais(R.prontos.v), sub: `Metade pagou de ${curto(R.prontos.q[0])} a ${curto(R.prontos.q[1])}` })}
            ${fz ? kpi({ rotulo: "Anúncios na cidade", valor: reais(fz.total) + "/m²", sub: `FipeZap de ${window.Plan.mesCurto(fz.mes)}, ${pct(fz.var12, 1)} em 12 meses` }) : ""}</div>
          <div class="abas" role="tablist">${[["planta", "Na planta, por endereço"], ["regiao", "Por bairro"], ["pronto", "Prédio ou CEP"]].map(([v, t]) => `<button type="button" role="tab" data-aba="${v}" class="${F.aba === v ? "ativo" : ""}" aria-selected="${F.aba === v}">${t}</button>`).join("")}</div>
          <div class="espaco"></div><div id="corpo"></div>
          <p class="fontes">Fontes: <a href="${window.Dados.F.itbiDados[1]}" target="_blank" rel="noopener noreferrer">guias de ITBI pagas, Prefeitura de São Paulo</a> (${per}), <a href="${window.Dados.F.fipezap[1]}" target="_blank" rel="noopener noreferrer">FipeZap</a> e <a href="${window.Dados.F.osm[1]}" target="_blank" rel="noopener noreferrer">© colaboradores do OpenStreetMap</a>. O valor é o declarado na compra e pode incluir vaga. Só aparecem lugares com 3 compras ou mais.</p>`;
        const corpo = raiz.querySelector("#corpo");

        /* ---------- na planta ---------- */
        const filtrados = () => P.lista.filter((i) => (!F.dist || i.distrito === F.dist) && (!num(F.ate) || i.v <= num(F.ate)) && (!F.metro || (i.metro && i.metro.m <= +F.metro)) && (F.ordem !== "n12" || i.n12 > 0))
          .sort((a, b) => (F.ordem === "v" ? a.v - b.v : F.ordem === "metro" ? (a.metro ? a.metro.m : 1e9) - (b.metro ? b.metro.m : 1e9) : F.ordem === "ult" ? b.ult.localeCompare(a.ult) || b.n12 - a.n12 : b.n12 - a.n12));
        const item = (i) => `<div class="lugar"><div class="onde"><b>${esc(i.endereco)}</b><span>${esc([i.bairro, i.distrito].filter((x, k, l) => x && l.indexOf(x) === k).join(", "))}</span>${i.metro ? `<span class="linha-metro">${i.metro.e.linhas.slice(0, 3).map((l) => bola(l, E.linhas)).join("")}${G().distanciaTxt(i.metro.m)} de ${esc(i.metro.e.nome)}</span>` : ""}</div>
            <div class="quanto"><b>${reais(i.v)}</b><small>${curto(i.q1)} a ${curto(i.q3)}</small><small>${window.UI.qtd(i.n12 || i.n, "compra", "compras")}${i.n12 ? " em 12 meses" : ""}</small></div>
            <div class="botoes"><button type="button" class="btn pequeno" data-guardar="${i.id}">Guardar</button><a class="btn pequeno leve" href="${esc(buscaDe(i))}" target="_blank" rel="noopener noreferrer">Achar o prédio</a><a class="btn pequeno leve" href="${esc(mapaDe(i))}" target="_blank" rel="noopener noreferrer">Mapa</a></div></div>`;
        const abaPlanta = () => {
          corpo.innerHTML = `<p class="frase" style="margin-bottom:14px">São ${P.cidade.enderecos} endereços onde alguém comprou na planta pelo Minha Casa, Minha Vida desde ${window.Plan.mesCurto(P.desde)}. Pode haver unidades à venda: confira com a construtora.</p>
            <div class="grid" style="margin-bottom:0"><div class="c4">${window.UI.selecao({ id: "fDist", rotulo: "Distrito", valor: F.dist, opcoes: [["", "Todos"], ...P.nomes.slice().sort((a, b) => a.localeCompare(b, "pt-BR")).map((n) => [n, n])] })}</div>
              <div class="c4">${window.UI.selecao({ id: "fAte", rotulo: "Preço típico até", valor: F.ate, opcoes: [["", "Qualquer"], ...(max && max > 150000 ? [[Math.round(max / 1000) * 1000, `${curto(max)} (o que você alcança)`]] : []), ...[250000, 275000, 290000, 325000, 350000, 400000, 600000].map((v) => [v, curto(v)])] })}</div>
              <div class="c4">${window.UI.selecao({ id: "fMetro", rotulo: "Metrô ou trem a até", valor: F.metro, opcoes: [["", "Qualquer distância"], [600, "600 m (8 min a pé)"], [1000, "1 km (13 min a pé)"], [2000, "2 km"]] })}</div></div>
            <div class="barra" style="margin:0 0 12px"><p id="qtd" aria-live="polite"></p><div class="filtros" style="margin:0"><label for="fOrd">Ordenar</label><select id="fOrd">${[["n12", "Mais compras"], ["v", "Menor preço"], ["metro", "Mais perto do metrô"], ["ult", "Vendas mais recentes"]].map(([v, t]) => `<option value="${v}"${F.ordem === v ? " selected" : ""}>${t}</option>`).join("")}</select></div></div>
            <section class="card fixo"><div class="body" id="lst"></div></section><div class="botoes pad-t" id="mais"></div>`;
          const listar = () => {
            const l = filtrados(), ult = l.slice(0, F.mostrar);
            corpo.querySelector("#qtd").textContent = l.length ? `${l.length} endereço${l.length > 1 ? "s" : ""}` : "";
            corpo.querySelector("#lst").innerHTML = ult.length ? ult.map(item).join("") : `<div class="empty">Nenhum endereço com esses filtros. Aumente o preço ou a distância do metrô.</div>`;
            corpo.querySelector("#mais").innerHTML = (l.length > F.mostrar ? `<button type="button" class="btn" id="maisB">Mostrar mais ${Math.min(20, l.length - F.mostrar)}</button>` : "") + `<a class="btn leve" href="#mapa">Ver no mapa</a>`;
            const m = corpo.querySelector("#maisB"); if (m) m.onclick = () => { F.mostrar += 20; listar(); };
            corpo.querySelectorAll("[data-guardar]").forEach((b) => (b.onclick = () => guardar(P.lista.find((x) => x.id === b.dataset.guardar))));
          };
          [["#fDist", "dist"], ["#fAte", "ate"], ["#fMetro", "metro"], ["#fOrd", "ordem"]].forEach(([s, k]) => corpo.querySelector(s).addEventListener("change", (e) => { F[k] = e.target.value; F.mostrar = 20; listar(); }));
          listar();
        };
        const guardar = (i) => window.Paginas.imoveis.formulario({ nome: `Apto ${i.rua.replace(/^(Rua|Avenida|Alameda|Travessa|Praça|Estrada|Largo) /, "")}${i.num ? ", " + i.num : ""}`, situacao: "planta", vendedor: "pj", endereco: i.endereco, bairro: i.bairro || i.distrito, cep: i.cep && i.cep !== "00000000" ? i.cep.replace(/(\d{5})(\d{3})/, "$1-$2") : "", preco: window.Calc.moedaExibir(i.v, num), lat: i.lat === null ? "" : i.lat, lon: i.lon === null ? "" : i.lon,
          nota: `Preço típico de ${(i.n12 || i.n).toLocaleString("pt-BR")} compras registradas no endereço. Confirme o preço, a área e a entrega com a construtora.` }, (im) => { location.hash = "#imoveis/" + im.id; });

        /* ---------- por bairro ---------- */
        const abaRegiao = () => {
          const lim = max || (cap.faixa ? cap.faixa.teto : 0);
          corpo.innerHTML = `<p class="frase" style="margin-bottom:14px">Preço típico na planta pelo programa em cada distrito, do mais barato ao mais caro.${lim ? ` Os destacados cabem no que você alcança (${curto(lim)}).` : ""}</p>
            <section class="card fixo"><div class="body"><div class="tabela-scroll"><table class="t compacta"><thead><tr><th scope="col">Distrito</th><th scope="col">Preço típico</th><th scope="col">Compras</th></tr></thead><tbody>
            ${P.distritos.slice().sort((a, b) => a[2] - b[2]).map((d) => `<tr class="${lim && d[2] <= lim ? "destaque" : ""}"><td><button type="button" class="btn-link" data-dist="${esc(d[0])}" style="font-weight:620;text-decoration:underline;text-underline-offset:3px;text-align:left">${esc(d[0])}</button></td><td>${reais(d[2])}</td><td>${d[1].toLocaleString("pt-BR")}</td></tr>`).join("")}</tbody></table></div></div></section>`;
          corpo.querySelectorAll("[data-dist]").forEach((b) => (b.onclick = () => { F.dist = b.dataset.dist; F.aba = "planta"; F.mostrar = 20; trocar(); }));
        };

        /* ---------- prédio ou CEP ---------- */
        const abaPronto = () => {
          corpo.innerHTML = `<p class="frase" style="margin-bottom:14px">Digite o CEP de um apartamento pronto para ver por quanto venderam no prédio, na rua e na região.</p>
            <form class="busca-mapa" id="fcep"><input id="q" inputmode="text" placeholder="CEP e, se quiser, o número. Ex.: 03102-001, 250" value="${esc(F.q)}" aria-label="CEP e número"><button class="btn primario">Buscar</button></form><div id="res"></div>`;
          const res = corpo.querySelector("#res");
          const buscar = async () => {
            const q = corpo.querySelector("#q").value.trim(); F.q = q;
            const m = q.match(/(\d{5})-?(\d{3})?(?:\D+(\d{1,5}))?/); if (!m) { res.innerHTML = q ? `<p class="nota">Comece pelos 5 primeiros números do CEP.</p>` : ""; return; }
            const [, c5, fim, n] = m; let d;
            res.innerHTML = `<p class="nota">Procurando…</p>`;
            try { d = await window.SP.cep3(c5.slice(0, 3)); } catch (e) { res.innerHTML = `<p class="nota">Não há vendas registradas nesse CEP. Os dados são só da capital.</p>`; return; }
            const reg = d.cep5[c5], nucleos = fim ? new Set(d.pred.filter((p) => p[2] === c5 + fim).map((p) => G().nucleo(p[0]))) : null;
            let pr = d.pred.filter((p) => (fim ? p[2] === c5 + fim || nucleos.has(G().nucleo(p[0])) : p[2].startsWith(c5)));
            if (n) pr.sort((a, b) => Math.abs(+a[1] - +n) - Math.abs(+b[1] - +n)); else pr.sort((a, b) => b[3] - a[3]);
            const nome = (t) => t.toLowerCase().replace(/(^|[\s.])\p{L}/gu, (x) => x.toUpperCase()).replace(/^R /, "Rua ").replace(/^Av /, "Avenida ").replace(/^Al /, "Alameda ").replace(/^Tv /, "Travessa ").replace(/^Pc /, "Praça ").replace(/ (De|Da|Do|Das|Dos|E) /g, (x) => x.toLowerCase());
            res.innerHTML = (reg ? `<div class="kpi-row">${kpi({ rotulo: `CEP ${c5}`, valor: reais(reg[1]), sub: `${reg[0]} vendas em 12 meses` })}${kpi({ rotulo: "Metade pagou", valor: `${curto(reg[2])} a ${curto(reg[3])}`, sub: "Sem os extremos" })}${kpi({ rotulo: "Por m² do IPTU", valor: reais(reg[4]), sub: `Área típica de ${reg[5]} m², com parte comum` })}</div>` : `<p class="nota">Menos de 5 vendas no CEP ${esc(c5)} em 12 meses.</p>`)
              + (pr.length ? `<section class="card fixo"><header><div class="card-tit"><h2>Prédios${n ? " perto do número " + esc(n) : " com mais vendas"}</h2></div></header><div class="body">${pr.slice(0, 25).map((p) => `<div class="lugar"><div class="onde"><b>${esc(nome(p[0]))}, ${esc(p[1])}</b><span>CEP ${esc(p[2].replace(/(\d{5})(\d{3})/, "$1-$2"))}, ${p[3]} vendas, última em ${window.Plan.mesCurto(p[7])}</span></div><div class="quanto"><b>${reais(p[4])}</b><small>${reais(p[5])}/m² do IPTU</small></div></div>`).join("")}</div></section>` : "")
              + `<p class="nota pad-t">A área do IPTU soma parte das áreas comuns, então o m² daqui é menor que o do anúncio. Compare prédio com prédio.</p>`;
          };
          corpo.querySelector("#fcep").addEventListener("submit", (e) => { e.preventDefault(); buscar(); });
          if (F.q) buscar();
        };
        const trocar = () => { raiz.querySelectorAll("[data-aba]").forEach((b) => { const on = b.dataset.aba === F.aba; b.classList.toggle("ativo", on); b.setAttribute("aria-selected", String(on)); }); ({ planta: abaPlanta, regiao: abaRegiao, pronto: abaPronto })[F.aba](); };
        raiz.querySelectorAll("[data-aba]").forEach((b) => (b.onclick = () => { F.aba = b.dataset.aba; trocar(); }));
        trocar();
      }).catch(() => { if (raiz.isConnected) raiz.innerHTML = card("📡 Sem os preços agora", `<p class="frase">Não consegui carregar os dados. Conecte à internet uma vez: depois eles ficam guardados no aparelho.</p><div class="botoes"><button type="button" class="btn primario">Tentar de novo</button></div>`, { classe: "fixo" }), raiz.querySelector(".btn").onclick = () => window.App.desenhar(); });
    }
  };
})();
