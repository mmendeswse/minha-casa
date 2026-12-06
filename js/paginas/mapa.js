/* Mapa e anúncios: escolha a região, veja os seus imóveis nela e abra a busca dos portais já filtrada.
   Os portais (ZAP, Viva Real, OLX, QuintoAndar...) não têm acesso aberto aos anúncios, então o app
   não traz a lista para dentro: ele monta a busca pronta para a região, o tipo e os quartos escolhidos.
   Mapa: Leaflet + OpenStreetMap; endereços: Nominatim (OpenStreetMap), no máximo 1 consulta por segundo. */
(function () {
  "use strict";
  const { esc, card, num, brl0, aviso, modal, campo, selecao } = window.UI;
  const NOMINATIM = "https://nominatim.openstreetmap.org";
  const BRASIL = [-14.24, -51.93];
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

  /* ---------- endereços (Nominatim): 1 pedido por segundo, só ao buscar ---------- */
  let fila = Promise.resolve(), ultima = 0;
  function nominatim(caminho) {
    const vez = fila.then(async () => {
      const espera = Math.max(0, ultima + 1100 - Date.now());
      if (espera) await new Promise((ok) => setTimeout(ok, espera));
      ultima = Date.now();
      const r = await fetch(NOMINATIM + caminho, { referrerPolicy: "strict-origin-when-cross-origin", headers: { "Accept-Language": "pt-BR" } });
      if (!r.ok) throw new Error(`A busca de endereços não respondeu (${r.status}). Tente de novo em instantes.`);
      return r.json();
    });
    fila = vez.catch(() => {});
    return vez;
  }
  const buscarEndereco = (q) => nominatim(`/search?format=jsonv2&addressdetails=1&limit=6&countrycodes=br&q=${encodeURIComponent(q)}`);
  const inverso = (lat, lon) => nominatim(`/reverse?format=jsonv2&addressdetails=1&zoom=16&lat=${lat.toFixed(6)}&lon=${lon.toFixed(6)}`);
  // Endereço do Nominatim → { bairro, cidade, uf, rotulo }
  function regiaoDe(r) {
    const a = (r && r.address) || {};
    const bairro = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.district || "";
    const cidade = a.city || a.town || a.village || a.municipality || a.county || "";
    const uf = ((a["ISO3166-2-lvl4"] || "").split("-")[1] || "").toUpperCase();
    const rotulo = [bairro, cidade].filter(Boolean).join(", ") + (uf ? " - " + uf : "") || (r && r.display_name) || "Região escolhida";
    return { bairro, cidade, uf, rotulo };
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

  /* ---------- distância (km) ---------- */
  function km(a, b) {
    const R = 6371, rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b[0] - a[0]), dLon = rad(b[1] - a[1]);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  const temCoord = (im) => Number.isFinite(+im.lat) && Number.isFinite(+im.lon) && im.lat !== "" && im.lon !== "";

  window.Paginas.mapa = {
    titulo: "🗺️ Mapa e anúncios",
    montar(raiz) {
      const M = (Loja.e.mapa = Loja.e.mapa || {});
      if (!M.raio) M.raio = 2;
      raiz.innerHTML = `<div class="grid"><div class="c8">${card("🗺️ Escolha a região", `
          <form class="busca-mapa" id="formBusca" role="search"><input id="q" type="search" placeholder="Endereço, bairro ou cidade" autocomplete="off" enterkeyhint="search" aria-label="Endereço, bairro ou cidade"><button class="btn primario" type="submit">Buscar</button></form>
          <ul class="resultados-busca" id="resBusca" hidden></ul>
          <div class="mapa-caixa" id="mapa"><div class="empty">Carregando o mapa…</div></div>
          <div class="raios"><span>Raio:</span>${[1, 2, 5, 10].map((k) => `<button type="button" data-raio="${k}" class="${+M.raio === k ? "ativo" : ""}">${k} km</button>`).join("")}<button type="button" class="btn pequeno" id="aqui" style="margin-left:auto">📍 Onde estou</button></div>
          <p class="atrib-mapa">Mapa e endereços: © colaboradores do OpenStreetMap. A região que você procura vai para o OpenStreetMap; os seus dados não saem do aparelho.</p>`, { sub: "Busque um endereço ou toque no mapa" })}</div>
        <div class="c4" id="painel"></div></div>`;

      const painel = raiz.querySelector("#painel");
      let alvo = null, circulo = null, meus = null;

      function desenharPainel() {
        if (!Number.isFinite(+M.lat)) {
          painel.innerHTML = card("📍 Nenhuma região ainda", `<div class="empty" style="padding:18px 6px">Busque um endereço, toque no mapa ou use <b>📍 Onde estou</b>. Aqui aparecem os seus imóveis da região e as buscas prontas nos portais.</div>`);
          return;
        }
        const rg = M.regiao || { rotulo: "Região escolhida", bairro: "", cidade: "", uf: "" };
        const cap = window.Paginas.inicio.capacidade();
        const teto = Math.max(cap.sac.imovel || 0, cap.price.imovel || 0);
        const perto = Loja.e.imoveis.filter((im) => temCoord(im) && km([+M.lat, +M.lon], [+im.lat, +im.lon]) <= +M.raio);
        const semCoord = Loja.e.imoveis.filter((im) => !temCoord(im) && (im.endereco || "").trim().length > 5);
        painel.innerHTML = card(`🏘️ ${esc(rg.rotulo)}`, `
            <div class="par">${selecao({ id: "fTipo", rotulo: "Tipo", valor: M.tipo || "apto", opcoes: [["apto", "Apartamento"], ["casa", "Casa"]] })}${selecao({ id: "fQuartos", rotulo: "Quartos", valor: M.quartos || "", opcoes: [["", "Qualquer"], ["1", "1 ou mais"], ["2", "2 ou mais"], ["3", "3 ou mais"]] })}</div>
            <p class="nota" style="margin-top:0">${cap.renda ? `Pelo seu perfil, procure imóveis de até <b>${brl0(teto || cap.sac.fin)}</b>. Use esse valor como preço máximo no portal.` : `Preencha a renda em <a href="#inicio">Meu perfil</a> para saber o preço máximo que cabe no bolso.`}</p>
            <h4>Procurar à venda nesta região</h4>
            <ul class="portais">${portais(rg, { tipo: M.tipo, quartos: M.quartos }).map(([n, d, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(n)} ↗<small>${esc(d)}</small></a></li>`).join("")}</ul>
            <p class="nota">Os portais não liberam os anúncios para outros apps. A busca abre no site deles, já filtrada; achou um bom? Guarde aqui.</p>
            <div class="botoes"><button type="button" class="btn primario" id="guardar">➕ Guardar um anúncio</button></div>`, { sub: `Raio de ${M.raio} km` })
          + `<div class="espaco"></div>` + card("🏠 Seus imóveis aqui", (perto.length ? `<ul class="kv-lista" style="margin-top:0">${perto.map((im) => `<li><span><a href="#imoveis" data-abrir="${im.id}">${esc(im.nome)}</a><small class="dim" style="display:block">${[km([+M.lat, +M.lon], [+im.lat, +im.lon]).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " km", esc(im.endereco || "")].filter(Boolean).join(" · ")}</small></span><b>${num(im.preco) ? brl0(num(im.preco)) : "—"}</b></li>`).join("")}</ul>`
            : `<p style="margin-top:0" class="dim">Nenhum imóvel seu dentro de ${M.raio} km.</p>`)
            + (semCoord.length ? `<p class="nota">${semCoord.length} imóvel(is) com endereço ainda não aparecem no mapa.</p><div class="botoes"><button type="button" class="btn pequeno" id="localizar">📍 Localizar no mapa</button></div>` : ""), { sub: "Amarelos no mapa" });

        painel.querySelector("#fTipo").onchange = (e) => { M.tipo = e.target.value; Loja.salvar(); desenharPainel(); };
        painel.querySelector("#fQuartos").onchange = (e) => { M.quartos = e.target.value; Loja.salvar(); desenharPainel(); };
        painel.querySelector("#guardar").onclick = () => guardarAnuncio(rg);
        painel.querySelectorAll("[data-abrir]").forEach((a) => (a.onclick = () => { try { sessionStorage.setItem("mc-abrir-imovel", a.dataset.abrir); } catch (e) { /* ignora */ } }));
        const loc = painel.querySelector("#localizar");
        if (loc) loc.onclick = () => localizarMeus(loc);
      }

      // Guarda um anúncio achado no portal como imóvel (com a posição da região).
      function guardarAnuncio(rg) {
        const m = modal("➕ Guardar um anúncio", `${campo({ id: "gLink", rotulo: "Link do anúncio", modo: "url", dica: "https://...", valor: "" })}
          ${campo({ id: "gNome", rotulo: "Apelido do imóvel", modo: "text", dica: "ex.: Apto 2 quartos perto do metrô", valor: "" })}
          <div class="par">${campo({ id: "gPreco", rotulo: "Preço (R$)", valor: "" })}${campo({ id: "gQuartos", rotulo: "Quartos", modo: "numeric", valor: "" })}</div>
          ${campo({ id: "gEnd", rotulo: "Endereço", modo: "text", valor: rg.rotulo })}
          <p class="nota">O imóvel entra em Pesquisar → Imóveis, marcado no ponto que você escolheu no mapa. Depois dá para completar fotos, condomínio e o resto.</p>`, {
          ok: "Guardar",
          aoSalvar(el) {
            const v = (id) => el.querySelector("#" + id).value.trim();
            if (!v("gNome")) { aviso("Dê um apelido ao imóvel"); el.querySelector("#gNome").focus(); return false; }
            const im = { id: Loja.novoId(), nome: v("gNome"), tipo: M.tipo === "casa" ? "casa" : "apto", situacao: "usado", vendedor: "pf", status: "analise", estrelas: 0,
              anuncio: v("gLink"), preco: v("gPreco"), quartos: v("gQuartos"), endereco: v("gEnd"), lat: +(+M.lat).toFixed(6), lon: +(+M.lon).toFixed(6),
              criado: new Date().toISOString(), pros: [], contras: [], historico: [{ d: new Date().toISOString(), t: "🗺️ Guardado pelo mapa" + (v("gPreco") ? " por " + brl0(num(v("gPreco"))) : ""), tipo: "auto" }] };
            Loja.e.imoveis.push(im); Loja.salvar();
            aviso("✅ Imóvel guardado"); desenharPainel(); marcarMeus();
          }
        });
        m.classList.add("largo");
      }

      // Procura a posição dos imóveis pelo endereço (1 por segundo, para respeitar o OpenStreetMap).
      async function localizarMeus(botao) {
        const lista = Loja.e.imoveis.filter((im) => !temCoord(im) && (im.endereco || "").trim().length > 5);
        botao.disabled = true;
        let achou = 0;
        for (let i = 0; i < lista.length; i++) {
          botao.textContent = `⏳ Localizando ${i + 1} de ${lista.length}…`;
          try {
            const r = await buscarEndereco(lista[i].endereco);
            if (r && r[0]) { lista[i].lat = +(+r[0].lat).toFixed(6); lista[i].lon = +(+r[0].lon).toFixed(6); achou++; Loja.salvar(); }
          } catch (e) { aviso("⚠️ " + e.message); break; }
        }
        aviso(achou ? `📍 ${achou} imóvel(is) no mapa` : "Não achei esses endereços. Confira se têm rua, número e cidade.");
        if (raiz.isConnected) { desenharPainel(); marcarMeus(); }
      }

      function marcarMeus() {
        if (!mapa || !window.L) return;
        if (meus) meus.remove();
        meus = window.L.layerGroup(Loja.e.imoveis.filter(temCoord).map((im) =>
          window.L.marker([+im.lat, +im.lon], { icon: window.L.divIcon({ className: "", html: '<div class="mapa-pino meu"></div>', iconSize: [28, 28], iconAnchor: [14, 28] }), title: im.nome })
            .bindPopup(`<b>${esc(im.nome)}</b><br>${num(im.preco) ? brl0(num(im.preco)) : "Sem preço"}<br><a href="#imoveis" data-abrir-pop="${im.id}">Abrir ficha</a>`))).addTo(mapa);
      }
      function marcarAlvo() {
        if (!mapa || !window.L || !Number.isFinite(+M.lat)) return;
        const L = window.L, p = [+M.lat, +M.lon];
        if (alvo) alvo.setLatLng(p); else alvo = L.marker(p, { icon: L.divIcon({ className: "", html: '<div class="mapa-pino alvo"></div>', iconSize: [28, 28], iconAnchor: [14, 28] }), keyboard: false }).addTo(mapa);
        const cor = getComputedStyle(document.documentElement).getPropertyValue("--cy").trim() || "#1F4E8C";
        if (circulo) { circulo.setLatLng(p); circulo.setRadius(+M.raio * 1000); circulo.setStyle({ color: cor, fillColor: cor }); }
        else circulo = L.circle(p, { radius: +M.raio * 1000, color: cor, weight: 2, fillColor: cor, fillOpacity: 0.08 }).addTo(mapa);
      }
      // Escolhe um ponto: guarda, descobre o bairro e redesenha.
      async function escolher(lat, lon, regiao, zoom) {
        M.lat = +lat.toFixed(6); M.lon = +lon.toFixed(6);
        if (zoom) M.zoom = zoom;
        if (regiao) M.regiao = regiao;
        marcarAlvo();
        if (mapa) mapa.setView([M.lat, M.lon], Math.max(mapa.getZoom(), zoom || 14));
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
        res.hidden = false; res.innerHTML = `<li><button type="button" disabled>⏳ Procurando…</button></li>`;
        try {
          const l = await buscarEndereco(q);
          res.innerHTML = l.length ? l.map((r, i) => `<li><button type="button" data-i="${i}">${esc(r.display_name)}</button></li>`).join("") : `<li><button type="button" disabled>Nada encontrado. Tente com o nome da cidade.</button></li>`;
          res.querySelectorAll("[data-i]").forEach((b) => (b.onclick = () => {
            const r = l[+b.dataset.i]; res.hidden = true;
            escolher(+r.lat, +r.lon, regiaoDe(r), r.addresstype === "city" || r.addresstype === "town" ? 12 : 15);
          }));
        } catch (er) { res.innerHTML = `<li><button type="button" disabled>⚠️ ${esc(er.message)}</button></li>`; }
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
        const centro = Number.isFinite(+M.lat) ? [+M.lat, +M.lon] : BRASIL;
        mapa = L.map(el, { zoomControl: true, scrollWheelZoom: true, tap: true }).setView(centro, Number.isFinite(+M.lat) ? (M.zoom || 14) : 4);
        mapa.attributionControl.setPrefix('<a href="https://leafletjs.com" target="_blank" rel="noopener noreferrer">Leaflet</a>');
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 19, attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a>', referrerPolicy: "strict-origin-when-cross-origin" }).addTo(mapa);
        mapa.on("click", (e) => escolher(e.latlng.lat, e.latlng.lng, null));
        mapa.on("zoomend", () => { M.zoom = mapa.getZoom(); });
        mapa.on("popupopen", (e) => {
          const a = e.popup.getElement().querySelector("[data-abrir-pop]");
          if (a) a.onclick = () => { try { sessionStorage.setItem("mc-abrir-imovel", a.dataset.abrirPop); } catch (er) { /* ignora */ } };
        });
        marcarAlvo(); marcarMeus();
        setTimeout(() => mapa && mapa.invalidateSize(), 60);
      }).catch((e) => { const el = raiz.querySelector("#mapa"); if (el) el.innerHTML = `<div class="empty">⚠️ ${esc(e.message)}<br>As buscas prontas ao lado continuam funcionando.</div>`; });
    }
  };
  // Ao sair da página, o mapa é desfeito (não fica nada escutando a janela).
  window.addEventListener("hashchange", () => { if (mapa && location.hash !== "#mapa") { mapa.remove(); mapa = null; } });
  // Troca de tema: o círculo acompanha a cor de destaque.
  document.addEventListener("tema", () => { if (mapa && location.hash === "#mapa") window.App.desenhar(true); });
})();
