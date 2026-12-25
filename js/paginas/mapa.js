/* Mapa e anúncios: escolha a região, veja os seus imóveis nela e abra a busca dos portais já filtrada.
   Os portais (ZAP, Viva Real, OLX, QuintoAndar...) não têm acesso aberto aos anúncios, então o app
   não traz a lista para dentro: ele monta a busca pronta para a região, o tipo e os quartos escolhidos.
   Mapa: Leaflet + OpenStreetMap; endereços: Nominatim (OpenStreetMap), no máximo 1 consulta por segundo. */
(function () {
  "use strict";
  const { esc, card, num, brl0, reais, curto, aviso, selecao } = window.UI;
  const { buscar: buscarEndereco, inverso, regiaoDe, temCoord, metros } = window.Geo;
  const SAO_PAULO = [-23.5505, -46.6333];
  let mapa = null;            // instância do Leaflet (uma por vez)

  /* ---------- Leaflet sob demanda ---------- */
  let leafletP = null;
  function carregarLeaflet() {
    if (window.L) return Promise.resolve(window.L);
    if (!leafletP) leafletP = new Promise((ok, erro) => {
      const css = document.createElement("link"); css.rel = "stylesheet"; css.href = "vendor/leaflet/leaflet.css"; document.head.appendChild(css);
      const s = document.createElement("script"); s.src = "vendor/leaflet/leaflet.js";
      s.onload = () => ok(window.L); s.onerror = () => { leafletP = null; erro(new Error("O mapa não carregou. Confira a internet.")); };
      document.head.appendChild(s);
    });
    return leafletP;
  }

  /* ---------- buscas prontas nos portais ---------- */
  const slug = (t) => String(t || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  function portais(rg, f) {
    const { bairro, cidade, uf } = rg, b = slug(bairro), c = slug(cidade), u = uf.toLowerCase();
    const casa = f.tipo === "casa", q = f.quartos ? +f.quartos : 0;
    const termo = `${casa ? "casa" : "apartamento"} à venda ${[bairro, cidade, uf].filter(Boolean).join(" ")}`;
    const l = [];
    if (b && c && u) l.push(["QuintoAndar", "Bairro, tipo e quartos", `https://www.quintoandar.com.br/comprar/imovel/${b}-${c}-${u}-brasil/${q ? q + "-quartos" : casa ? "casa" : "apartamento"}`]);
    if (b && c && u) l.push(["Lopes", "Bairro e tipo", `https://www.lopes.com.br/busca/venda/br/${u}/${c}/${b}/tipo/${casa ? "casa" : "apartamento"}`]);
    if (b && c) l.push(["Imovelweb", "Bairro e tipo", `https://www.imovelweb.com.br/${casa ? "casas" : "apartamentos"}-venda-${b}-${c}.html`]);
    if (b) l.push(["Nestoria", "Reúne anúncios de vários sites", `https://www.nestoria.com.br/${b}/${casa ? "casas" : "apartamentos"}/venda`]);
    if (c && u) l.push(["ZAP Imóveis", "Cidade: escolha o bairro lá", `https://www.zapimoveis.com.br/venda/${casa ? "casas" : "apartamentos"}/${u}+${c}/`]);
    if (c && u) l.push(["Viva Real", "Cidade: escolha o bairro lá", `https://www.vivareal.com.br/venda/${u}/${c}/${casa ? "casa_residencial" : "apartamento_residencial"}/`]);
    if (u) l.push(["OLX", "Busca por texto no estado", `https://www.olx.com.br/imoveis/venda/estado-${u}?q=${encodeURIComponent([bairro, casa ? "casa" : "apartamento"].filter(Boolean).join(" "))}`]);
    l.push(["Imóveis da Caixa", "Retomados, com desconto: venda direta e leilão", "https://venda-imoveis.caixa.gov.br/sistema/busca-imovel.asp?sltTipoBusca=imoveis"]);
    l.push(["Google", "Busca geral na região", `https://www.google.com/search?q=${encodeURIComponent(termo + (q ? ` ${q} quartos` : ""))}`]);
    return l;
  }

  const km = (a, b) => metros(a, b) / 1000;

  window.Paginas.mapa = {
    titulo: "Mapa e anúncios",
    montar(raiz) {
      const M = (Loja.e.mapa = Loja.e.mapa || {});
      if (!M.raio) M.raio = 2;
      raiz.innerHTML = `<div class="grid"><div class="c8">${card("🗺️ Escolha a região", `
          <form class="busca-mapa" id="formBusca" role="search"><input id="q" type="search" placeholder="Endereço, bairro ou cidade" autocomplete="off" enterkeyhint="search" aria-label="Endereço, bairro ou cidade"><button class="btn primario" type="submit">Buscar</button></form>
          <ul class="resultados-busca" id="resBusca" hidden></ul>
          <div class="mapa-caixa" id="mapa"><div class="empty">Carregando o mapa…</div></div>
          <div class="camadas" role="group" aria-label="O que mostrar no mapa">${[["planta", "Compras na planta pelo programa"], ["metro", "Metrô e trem"]].map(([k, t]) => `<label class="chk-linha"><input type="checkbox" data-camada="${k}"${M["ver_" + k] === false ? "" : " checked"}> <span>${t}</span></label>`).join("")}</div>
          <div class="gr-chave" style="margin:10px 0 0" id="legMapa"></div>
          <div class="raios"><span>Raio:</span>${[1, 2, 5, 10].map((k) => `<button type="button" data-raio="${k}" class="${+M.raio === k ? "ativo" : ""}">${k} km</button>`).join("")}<button type="button" class="btn pequeno" id="aqui" style="margin-left:auto">Onde estou</button></div>
          <p class="atrib-mapa">Mapa e endereços: © colaboradores do OpenStreetMap. A região que você procura vai para o OpenStreetMap; os seus dados não saem do aparelho.</p>`, { sub: "Busque um endereço ou toque no mapa" })}</div>
        <div class="c4" id="painel"></div></div>`;

      const painel = raiz.querySelector("#painel");
      let alvo = null, circulo = null, meus = null;

      function desenharPainel() {
        if (!Number.isFinite(+M.lat)) {
          painel.innerHTML = card("📍 Nenhuma região ainda", `<p class="frase">Busque um endereço, toque no mapa ou use <b>Onde estou</b>. Aqui aparecem os seus imóveis da região e as buscas prontas nos portais.</p>`, { classe: "fixo" });
          return;
        }
        const rg = M.regiao || { rotulo: "Região escolhida", bairro: "", cidade: "", uf: "" };
        const cap = window.Paginas.perfil.capacidade();
        const teto = window.Paginas.plano.contas().maximo;
        const perto = Loja.e.imoveis.filter((im) => temCoord(im) && km([+M.lat, +M.lon], [+im.lat, +im.lon]) <= +M.raio);
        const semCoord = Loja.e.imoveis.filter((im) => !temCoord(im) && (im.endereco || "").trim().length > 5);
        painel.innerHTML = card(`🏘️ ${esc(rg.rotulo)}`, `
            <div class="par">${selecao({ id: "fTipo", rotulo: "Tipo", valor: M.tipo || "apto", opcoes: [["apto", "Apartamento"], ["casa", "Casa"]] })}${selecao({ id: "fQuartos", rotulo: "Quartos", valor: M.quartos || "", opcoes: [["", "Qualquer"], ["1", "1 ou mais"], ["2", "2 ou mais"], ["3", "3 ou mais"]] })}</div>
            <p class="nota" style="margin-top:0">${cap.renda ? `Pelo seu perfil, procure imóveis de até <b>${reais(teto || cap.sac.fin)}</b>. Use esse valor como preço máximo no portal.` : `Preencha a renda em <a href="#perfil">Meu perfil</a> para saber o preço máximo que cabe no bolso.`}</p>
            <h3 class="h4">Procurar à venda nesta região</h3>
            <ul class="portais">${portais(rg, { tipo: M.tipo, quartos: M.quartos }).map(([n, d, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗<small>${esc(d)}</small></a></li>`).join("")}</ul>
            <p class="nota">Os portais não liberam os anúncios para outros apps. A busca abre no site deles, já filtrada; achou um bom? Guarde aqui.</p>
            <div class="botoes"><a class="btn primario" href="#receber">Colar um anúncio</a><button type="button" class="btn" id="guardar">Guardar neste ponto</button></div>`, { sub: `Raio de ${M.raio} km` })
          + `<div id="aquiSp"></div><div class="espaco"></div>` + card("🏠 Seus imóveis aqui", (perto.length ? `<ul class="kv-lista" style="margin-top:0">${perto.map((im) => `<li><span><a href="#imoveis/${im.id}">${esc(im.nome)}</a><small class="dim" style="display:block">${[((d) => (d < 40 ? "No ponto marcado" : "A " + window.Geo.distanciaTxt(d)))(metros([+M.lat, +M.lon], [+im.lat, +im.lon])), esc(im.endereco || "")].filter(Boolean).join(", ")}</small></span><b>${num(im.preco) ? brl0(num(im.preco)) : "—"}</b></li>`).join("")}</ul>`
            : `<p style="margin-top:0" class="dim">Nenhum imóvel seu dentro de ${M.raio} km.</p>`)
            + (semCoord.length ? `<p class="nota">${semCoord.length === 1 ? "1 imóvel com endereço ainda não aparece" : semCoord.length + " imóveis com endereço ainda não aparecem"} no mapa.</p><div class="botoes"><button type="button" class="btn pequeno" id="localizar">Localizar no mapa</button></div>` : ""), { sub: "Pinos amarelos no mapa" });

        painel.querySelector("#fTipo").onchange = (e) => { M.tipo = e.target.value; Loja.salvar(); desenharPainel(); };
        painel.querySelector("#fQuartos").onchange = (e) => { M.quartos = e.target.value; Loja.salvar(); desenharPainel(); };
        painel.querySelector("#guardar").onclick = () => guardarAnuncio(rg);
        const loc = painel.querySelector("#localizar");
        if (loc) loc.onclick = () => localizarMeus(loc);
        precosDaqui(teto);
      }

      // Quanto se pagou na planta dentro do raio e a estação mais perto (só na cidade de São Paulo).
      async function precosDaqui(teto) {
        const el = painel.querySelector("#aquiSp"), p = [+M.lat, +M.lon]; if (!el || !window.SP) return;
        try {
          const [P, E, m] = await Promise.all([window.SP.planta(), window.SP.estacoes(), window.SP.metroPerto(p[0], p[1])]);
          const longe = P.lista.filter((i) => i.lat !== null && i.n12 > 0).map((i) => [i, metros(p, [i.lat, i.lon])]);
          if (!el.isConnected || !longe.some(([, d]) => d < 6000)) return; // fora da capital não há o que comparar
          const l = longe.filter(([, d]) => d <= +M.raio * 1000).map(([i]) => i).sort((a, b) => b.n12 - a.n12), n = l.reduce((t, i) => t + i.n12, 0), v = l.map((i) => i.v), cabem = teto ? l.filter((i) => i.v <= teto).length : 0;
          const est = m && m.aberta && m.aberta.m < 5000 ? `<p class="nota linha-metro">${m.aberta.e.linhas.slice(0, 3).map((x) => window.Paginas.precos.bola(x, E.linhas)).join("")}Estação mais perto: ${esc(m.aberta.e.nome)}, a ${window.Geo.distanciaTxt(m.aberta.m)}.</p>` : "";
          el.innerHTML = `<div class="espaco"></div>` + card("🏗️ Na planta por aqui", (l.length
            ? `<p class="frase" style="margin-top:0">Em 12 meses, ${window.UI.qtd(n, "compra", "compras")} pelo programa em ${window.UI.qtd(l.length, "endereço", "endereços")}, ${l.length > 1 && curto(Math.min(...v)) !== curto(Math.max(...v)) ? `de <b>${curto(Math.min(...v))}</b> a <b>${curto(Math.max(...v))}</b>` : `por cerca de <b>${curto(v[0])}</b>`}.${teto ? ` ${cabem ? `${cabem === l.length ? (l.length > 1 ? "Todos ficam" : "Fica") : cabem === 1 ? "Um fica" : cabem + " ficam"} dentro do que você alcança.` : "Nenhum fica dentro do que você alcança hoje."}` : ""}</p>
              <ul class="kv-lista">${l.slice(0, 4).map((i) => `<li><span>${esc(i.endereco)}<small class="dim" style="display:block">${window.UI.qtd(i.n12, "compra", "compras")}</small></span><b>${reais(i.v)}</b></li>`).join("")}</ul>`
            : `<p class="dim" style="margin-top:0">Nenhuma compra na planta pelo programa a até ${M.raio} km. Aumente o raio.</p>`) + est + `<p class="nota"><a href="#precos">Ver todos os preços pagos</a></p>`, { sub: "Compras registradas na prefeitura" });
        } catch (e) { /* sem os dados, a tela segue sem este cartão */ }
      }

      // Guarda um imóvel já com a posição escolhida no mapa.
      function guardarAnuncio(rg) {
        window.Paginas.imoveis.formulario({ tipo: M.tipo === "casa" ? "casa" : "apto", quartos: M.quartos || "", bairro: rg.bairro || "", endereco: "", lat: +(+M.lat).toFixed(6), lon: +(+M.lon).toFixed(6) }, () => { aviso("Imóvel guardado"); if (raiz.isConnected) { desenharPainel(); marcarMeus(); } });
      }

      // Procura a posição dos imóveis pelo endereço (1 por segundo, para respeitar o OpenStreetMap).
      async function localizarMeus(botao) {
        const lista = Loja.e.imoveis.filter((im) => !temCoord(im) && (im.endereco || "").trim().length > 5);
        botao.disabled = true;
        let achou = 0;
        for (let i = 0; i < lista.length; i++) {
          botao.textContent = `Localizando ${i + 1} de ${lista.length}…`;
          if (await window.Paginas.imoveis.localizar(lista[i])) achou++;
        }
        aviso(achou ? (achou === 1 ? "1 imóvel no mapa" : `${achou} imóveis no mapa`) : "Não achei esses endereços. Confira se têm rua, número e cidade.");
        if (raiz.isConnected) { desenharPainel(); marcarMeus(); }
      }

      function marcarMeus() {
        if (!mapa || !window.L) return;
        if (meus) meus.remove();
        meus = window.L.layerGroup(Loja.e.imoveis.filter(temCoord).map((im) =>
          window.L.marker([+im.lat, +im.lon], { icon: window.L.divIcon({ className: "", html: '<div class="mapa-pino meu"></div>', iconSize: [28, 28], iconAnchor: [14, 28] }), title: im.nome })
            .bindPopup(`<b>${esc(im.nome)}</b><br>${num(im.preco) ? brl0(num(im.preco)) : "Sem preço"}<br><a href="#imoveis/${im.id}">Abrir ficha</a>`))).addTo(mapa);
      }
      // Camadas de São Paulo: compras na planta pelo programa (amarelo = cabe no bolso) e estações.
      const camadas = {};
      async function marcarCamadas() {
        if (!mapa || !window.L) return;
        const L = window.L, max = window.Paginas.plano.contas().maximo;
        const por = async (k, montar) => {
          if (camadas[k]) { camadas[k].remove(); camadas[k] = null; }
          if (M["ver_" + k] === false) return;
          try { const c = await montar(); if (mapa && c) camadas[k] = c.addTo(mapa); } catch (e) { /* sem os dados, o mapa segue sem a camada */ }
        };
        const tela = L.canvas({ padding: 0.4 });
        await por("metro", async () => {
          const E = await window.SP.estacoes();
          return L.layerGroup(E.lista.map((e) => { const x = E.linhas[e.linhas[0]] || ["", "#5B6A82"]; return L.circleMarker([e.lat, e.lon], { renderer: tela, radius: 5, weight: 2.5, color: x[1], fillColor: e.obra ? x[1] : "#fff", fillOpacity: e.obra ? 0.25 : 1, dashArray: e.obra ? "2 3" : null }).bindPopup(`<b>${esc(e.nome)}</b><br>${e.linhas.map((l) => `Linha ${esc(l)} ${esc((E.linhas[l] || [""])[0])}`).join("<br>")}${e.obra ? `<br>Em obra${e.abre ? ", prevista para " + esc(e.abre) : ""}` : ""}`); }));
        });
        await por("planta", async () => {
          const P = await window.SP.planta();
          return L.layerGroup(P.lista.filter((i) => i.lat !== null && i.n12 > 0).map((i) => L.circleMarker([i.lat, i.lon], { renderer: tela, radius: Math.min(9, 4 + Math.sqrt(i.n12) / 6), weight: 1, color: "#13213B", fillColor: max && i.v <= max ? "#F5B83D" : "#5B93EA", fillOpacity: 0.9 })
            .bindPopup(() => { const d = document.createElement("div"); d.innerHTML = `<b>${esc(i.endereco)}</b><br>${esc(i.bairro || i.distrito)}<br><b>${reais(i.v)}</b> em ${window.UI.qtd(i.n12, "compra", "compras")} na planta em 12 meses<br>Metade de ${curto(i.q1)} a ${curto(i.q3)}<br><a href="#" data-g="1">Guardar em Meus imóveis</a>`; d.querySelector("[data-g]").onclick = (ev) => { ev.preventDefault(); mapa.closePopup(); window.Paginas.imoveis.formulario({ nome: `Apto ${i.rua.replace(/^\S+ /, "")}${i.num ? ", " + i.num : ""}`, situacao: "planta", vendedor: "pj", endereco: i.endereco, bairro: i.bairro || i.distrito, preco: window.Calc.moedaExibir(i.v, num), lat: i.lat, lon: i.lon }, (im) => { location.hash = "#imoveis/" + im.id; }); }; return d; })));
        });
        const leg = raiz.querySelector("#legMapa");
        if (leg) leg.innerHTML = M.ver_planta === false ? "" : `${max ? `<span><i style="background:#F5B83D;border-radius:50%"></i>Preço típico de até ${curto(max)}, o que você alcança</span><span><i style="background:#5B93EA;border-radius:50%"></i>Acima disso</span>` : '<span><i style="background:#5B93EA;border-radius:50%"></i>Quanto maior, mais compras em 12 meses</span>'}`;
      }
      raiz.querySelectorAll("[data-camada]").forEach((c) => c.addEventListener("change", () => { M["ver_" + c.dataset.camada] = c.checked; Loja.salvar(); marcarCamadas(); }));
      function marcarAlvo() {
        if (!mapa || !window.L || !Number.isFinite(+M.lat)) return;
        const L = window.L, p = [+M.lat, +M.lon];
        if (alvo) alvo.setLatLng(p); else alvo = L.marker(p, { icon: L.divIcon({ className: "", html: '<div class="mapa-pino alvo"></div>', iconSize: [28, 28], iconAnchor: [14, 28] }), keyboard: false }).addTo(mapa);
        const cor = getComputedStyle(document.documentElement).getPropertyValue("--cy").trim() || "#1D4B8F";
        if (circulo) { circulo.setLatLng(p); circulo.setRadius(+M.raio * 1000); circulo.setStyle({ color: cor, fillColor: cor }); }
        else circulo = L.circle(p, { radius: +M.raio * 1000, color: cor, weight: 2, fillColor: cor, fillOpacity: 0.08 }).addTo(mapa);
      }
      // Escolhe um ponto: guarda, descobre o bairro e redesenha.
      async function escolher(lat, lon, regiao, zoom) {
        M.lat = +lat.toFixed(6); M.lon = +lon.toFixed(6);
        if (zoom) M.zoom = zoom;
        if (regiao) M.regiao = regiao;
        marcarAlvo();
        if (mapa && circulo && zoom !== 12) mapa.fitBounds(circulo.getBounds(), { padding: [14, 14] }); // mostra o raio inteiro
        else if (mapa) mapa.setView([M.lat, M.lon], zoom || 14);
        if (!regiao) {
          M.regiao = { rotulo: "Procurando o bairro…", bairro: "", cidade: "", uf: "" };
          desenharPainel();
          try { M.regiao = regiaoDe(await inverso(M.lat, M.lon)); } catch (e) { M.regiao = { rotulo: "Região escolhida", bairro: "", cidade: "", uf: "" }; aviso("⚠️ " + e.message); }
        }
        Loja.salvar();
        if (raiz.isConnected) desenharPainel();
      }

      // Busca de endereço
      const res = raiz.querySelector("#resBusca");
      raiz.querySelector("#formBusca").onsubmit = async (e) => {
        e.preventDefault();
        const q = raiz.querySelector("#q").value.trim();
        if (q.length < 3) { aviso("Digite um endereço, bairro ou cidade"); return; }
        res.hidden = false; res.innerHTML = `<li><button type="button" disabled>Procurando…</button></li>`;
        try {
          const l = await buscarEndereco(q);
          res.innerHTML = l.length ? l.map((r, i) => `<li><button type="button" data-i="${i}">${esc(r.display_name)}</button></li>`).join("") : `<li><button type="button" disabled>Nada encontrado. Tente com o nome da cidade.</button></li>`;
          const usar = (r) => { res.hidden = true; escolher(+r.lat, +r.lon, regiaoDe(r), r.addresstype === "city" || r.addresstype === "town" ? 12 : 15); };
          res.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => usar(l[+b.dataset.i])));
          if (l.length === 1) usar(l[0]); // só um resultado: vai direto
        } catch (er) { res.innerHTML = `<li><button type="button" disabled>${esc(er.message)}</button></li>`; }
      };
      raiz.querySelectorAll("[data-raio]").forEach((b) => (b.onclick = () => {
        M.raio = +b.dataset.raio; Loja.salvar();
        raiz.querySelectorAll("[data-raio]").forEach((x) => x.classList.toggle("ativo", x === b));
        marcarAlvo(); desenharPainel();
        if (mapa && circulo) mapa.fitBounds(circulo.getBounds(), { padding: [20, 20] });
      }));
      raiz.querySelector("#aqui").onclick = () => {
        if (!navigator.geolocation) { aviso("Este navegador não informa a localização"); return; }
        navigator.geolocation.getCurrentPosition((p) => escolher(p.coords.latitude, p.coords.longitude, null, 15),
          () => aviso("Sem permissão para a localização: busque o endereço"), { enableHighAccuracy: false, timeout: 15000, maximumAge: 300000 });
      };

      desenharPainel();
      carregarLeaflet().then((L) => {
        const el = raiz.querySelector("#mapa");
        if (!el || !el.isConnected) return;
        if (mapa) { mapa.remove(); mapa = null; }
        el.innerHTML = "";
        const temAlvo = Number.isFinite(+M.lat), centro = temAlvo ? [+M.lat, +M.lon] : SAO_PAULO;
        mapa = L.map(el, { zoomControl: false, scrollWheelZoom: true, tap: true }).setView(centro, temAlvo ? (M.zoom || 14) : 11);
        L.control.zoom({ zoomInTitle: "Aproximar", zoomOutTitle: "Afastar" }).addTo(mapa);
        mapa.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>', referrerPolicy: "strict-origin-when-cross-origin" }).addTo(mapa);
        mapa.on("click", (e) => escolher(e.latlng.lat, e.latlng.lng, null));
        mapa.on("zoomend", () => { M.zoom = mapa.getZoom(); });
        marcarAlvo(); marcarMeus(); marcarCamadas();
        setTimeout(() => mapa && mapa.invalidateSize(), 60);
      }).catch((e) => { const el = raiz.querySelector("#mapa"); if (el) el.innerHTML = `<div class="empty">${esc(e.message)}<br>As buscas prontas ao lado continuam funcionando.</div>`; });
    }
  };
  // Ao sair da página, o mapa é desfeito (não fica nada escutando a janela).
  window.addEventListener("hashchange", () => { if (mapa && !/^#mapa\b/.test(location.hash)) { mapa.remove(); mapa = null; } });
  // Troca de tema: o círculo acompanha a cor de destaque.
  document.addEventListener("tema", () => { if (mapa && /^#mapa\b/.test(location.hash)) window.App.desenhar(true); });
})();
