/* graficos.js — gráficos pequenos em SVG, desenhados na largura real da tela para o texto ficar sempre legível.
   Toque ou passe o mouse para ler um mês; a tabela embaixo tem os mesmos números. */
(function () {
  "use strict";
  const { esc, reais, curto } = window.UI;
  const eixo = (v) => (v >= 1e6 ? (v / 1e6).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " mi" : v >= 1000 ? Math.round(v / 1000) + " mil" : String(Math.round(v)));

  // Marcas redondas do eixo: 0 até um pouco acima do maior valor.
  function marcas(max, n = 4) {
    if (!(max > 0)) return [0, 1];
    const bruto = max / n, p = Math.pow(10, Math.floor(Math.log10(bruto))), k = bruto / p;
    const passo = (k <= 1 ? 1 : k <= 2 ? 2 : k <= 2.5 ? 2.5 : k <= 5 ? 5 : 10) * p, l = [];
    for (let v = 0; v < max + passo * 0.999; v += passo) l.push(v);
    return l;
  }
  const chave = (series, metas = []) => `<div class="gr-chave">${series.map((s) => `<span><i style="background:${s.cor}"></i>${esc(s.nome)}</span>`).join("")}${metas.map((m, k) => `<span><i class="traco${k ? " ponto" : ""}"></i>${esc(m.nome)}</span>`).join("")}</div>`;
  const tabela = (o, linhas) => `<details class="gr-tabela"><summary>Ver os números em tabela</summary><div class="tabela-scroll"><table class="t compacta"><thead><tr><th scope="col">${esc(o.eixoX || "Mês")}</th>${o.series.map((s) => `<th scope="col">${esc(s.nome)}</th>`).join("")}${o.series.length > 1 && o.soma !== false ? '<th scope="col">Total</th>' : ""}</tr></thead>
    <tbody>${linhas.map((l) => `<tr><td>${esc(l.rotulo)}</td>${l.valores.map((v) => `<td>${reais(v)}</td>`).join("")}${o.series.length > 1 && o.soma !== false ? `<td>${reais(l.valores.reduce((a, b) => a + b, 0))}</td>` : ""}</tr>`).join("")}</tbody></table></div></details>`;

  // Desenha agora e de novo sempre que a largura mudar.
  function vivo(el, desenhar) {
    let larg = 0;
    const ver = () => { const w = el.clientWidth; if (w && Math.abs(w - larg) > 2) { larg = w; desenhar(w); } };
    ver();
    if (window.ResizeObserver) { const ro = new ResizeObserver(() => { if (!el.isConnected) ro.disconnect(); else ver(); }); ro.observe(el); }
  }
  function leitura(caixa, n, xDe, texto) {
    const svg = caixa.querySelector("svg"), dica = caixa.querySelector(".gr-dica"), mira = caixa.querySelector(".mira");
    const ler = (ev) => {
      const r = svg.getBoundingClientRect(), x = ev.clientX - r.left;
      let k = 0; for (let i = 1; i < n; i++) if (Math.abs(xDe(i) - x) < Math.abs(xDe(k) - x)) k = i;
      caixa.classList.add("lendo");
      caixa.querySelectorAll(".col").forEach((c) => c.classList.toggle("on", +c.dataset.i === k));
      if (mira) { mira.setAttribute("x1", xDe(k)); mira.setAttribute("x2", xDe(k)); }
      dica.innerHTML = texto(k);
      const w = dica.offsetWidth, px = Math.max(0, Math.min(r.width - w, xDe(k) - w / 2));
      dica.style.transform = `translate(${px}px, ${-dica.offsetHeight - 4 < -60 ? -dica.offsetHeight + 26 : -dica.offsetHeight - 4}px)`;
    };
    svg.addEventListener("pointermove", ler); svg.addEventListener("pointerdown", ler);
    svg.addEventListener("pointerleave", () => caixa.classList.remove("lendo"));
  }

  /* Colunas empilhadas. o = { linhas: [{ rotulo, curto, valores: [] }], series: [{ nome, cor }], metas: [{ valor, nome }], marco: { i, nome }, altura } */
  function colunas(el, o) {
    if (!el) return;
    const n = o.linhas.length, tot = o.linhas.map((l) => l.valores.reduce((a, b) => a + Math.max(0, b), 0));
    const metas = (o.metas || []).filter((m) => m && m.valor > 0), max = Math.max(...tot, ...metas.map((m) => m.valor), 1), ms = marcas(max), topo = ms[ms.length - 1];
    vivo(el, (W) => {
      const H = o.altura || 216, m0 = 44, m = { t: o.marco ? 24 : 14, r: 4, b: 24, l: m0 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const passo = iw / n, larg = Math.max(2, Math.min(24, passo - Math.max(2, passo * 0.22))), x = (i) => m.l + passo * (i + 0.5), y = (v) => m.t + ih - (v / topo) * ih;
      const cada = Math.ceil(54 / passo);
      const cols = o.linhas.map((l, i) => {
        let base = 0; const partes = [], ult = l.valores.reduce((a, v, k) => (v > 0 ? k : a), -1);
        l.valores.forEach((v, k) => {
          if (!(v > 0)) return;
          const y1 = y(base + v), y0 = y(base) - (base > 0 ? 2 : 0), h = Math.max(1, y0 - y1), rr = k === ult ? Math.min(4, larg / 2, h) : 0, xe = x(i) - larg / 2;
          partes.push(`<path fill="${o.series[k].cor}" d="M${xe} ${y0}V${y1 + rr}Q${xe} ${y1} ${xe + rr} ${y1}H${xe + larg - rr}Q${xe + larg} ${y1} ${xe + larg} ${y1 + rr}V${y0}Z"/>`);
          base += v;
        });
        return `<g class="col" data-i="${i}">${partes.join("")}</g>`;
      }).join("");
      const linhasMeta = metas.map((m, k) => `<line class="meta${k ? " ponto" : ""}" x1="${m0}" x2="${W - 4}" y1="${y(m.valor)}" y2="${y(m.valor)}"/>`).join("");
      const marco = o.marco && o.marco.i >= 0 && o.marco.i < n ? `<line class="marco-l" x1="${x(o.marco.i)}" x2="${x(o.marco.i)}" y1="${m.t - 6}" y2="${m.t + ih}" stroke-dasharray="1 3"/><text class="marco-txt" x="${Math.max(m.l, Math.min(W - 4, x(o.marco.i)))}" y="${m.t - 11}" text-anchor="${x(o.marco.i) > W * 0.7 ? "end" : x(o.marco.i) < W * 0.3 ? "start" : "middle"}">${esc(o.marco.nome)}</text>` : "";
      el.innerHTML = `${o.series.length > 1 || metas.length ? chave(o.series, metas) : ""}<div class="gr"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.descricao || "Gráfico de colunas")}">
        ${ms.map((v) => `<line class="${v ? "grade" : "eixo"}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 7}" y="${y(v) + 4}" text-anchor="end">${eixo(v)}</text>`).join("")}
        ${marco}${cols}${linhasMeta}
        ${o.linhas.map((l, i) => (i % cada === 0 && (n - i > cada * 0.45 || i === 0) ? `<text x="${x(i)}" y="${H - 7}" text-anchor="middle">${esc(l.curto || l.rotulo)}</text>` : "")).join("")}
        <rect class="alvo-col" x="${m.l}" y="0" width="${iw}" height="${H}"/></svg><div class="gr-dica" role="status"></div></div>${o.semTabela ? "" : tabela(o, o.linhas)}`;
      leitura(el.querySelector(".gr"), n, x, (i) => { const l = o.linhas[i]; return `<b>${esc(l.rotulo)}</b>${l.valores.map((v, k) => (v > 0.5 ? `<div><span><i style="background:${o.series[k].cor}"></i>${esc(o.series[k].nome)}</span><span>${reais(v)}</span></div>` : "")).join("")}${l.valores.length > 1 ? `<div><span>Total</span><span>${reais(tot[i])}</span></div>` : ""}${l.extra ? `<div><span>${esc(l.extra)}</span></div>` : ""}`; });
    });
  }

  /* Linhas. o = { rotulos: [], curtos: [], series: [{ nome, cor, valores: [] }], marcos: [{ i, nome }], altura, eixoX } */
  function linhas(el, o) {
    if (!el) return;
    const n = o.rotulos.length, max = Math.max(...o.series.flatMap((s) => s.valores), 1), ms = marcas(max), topo = ms[ms.length - 1];
    vivo(el, (W) => {
      const H = o.altura || 230, m = { t: 22, r: 8, b: 24, l: 44 }, iw = W - m.l - m.r, ih = H - m.t - m.b;
      const x = (i) => m.l + (iw * i) / Math.max(1, n - 1), y = (v) => m.t + ih - (v / topo) * ih, cada = Math.max(1, Math.ceil(n / Math.max(2, Math.floor(iw / 58))));
      el.innerHTML = `${chave(o.series)}<div class="gr"><svg viewBox="0 0 ${W} ${H}" height="${H}" role="img" aria-label="${esc(o.descricao || "Gráfico de linhas")}">
        ${ms.map((v) => `<line class="${v ? "grade" : "eixo"}" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 7}" y="${y(v) + 4}" text-anchor="end">${eixo(v)}</text>`).join("")}
        ${(o.marcos || []).map((k) => `<line class="marco-l" x1="${x(k.i)}" x2="${x(k.i)}" y1="${m.t - 4}" y2="${m.t + ih}" stroke-dasharray="1 3"/><text class="marco-txt" x="${x(k.i)}" y="${m.t - 9}" text-anchor="${x(k.i) > W * 0.7 ? "end" : x(k.i) < W * 0.3 ? "start" : "middle"}">${esc(k.nome)}</text>`).join("")}
        ${o.series.map((s) => `<path fill="none" stroke="${s.cor}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" d="M${s.valores.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join("L")}"/>`).join("")}
        <line class="mira" y1="${m.t}" y2="${m.t + ih}"/>
        ${o.rotulos.map((r, i) => ((o.marcas ? o.marcas.includes(i) : i % cada === 0 && (n - 1 - i >= cada * 0.45 || i === 0)) ? `<text x="${x(i)}" y="${H - 7}" text-anchor="${!i ? "start" : i === n - 1 ? "end" : "middle"}">${esc((o.curtos || o.rotulos)[i])}</text>` : "")).join("")}
        <rect class="alvo-col" x="${m.l}" y="0" width="${iw}" height="${H}"/></svg><div class="gr-dica" role="status"></div></div>${o.semTabela ? "" : tabela({ ...o, soma: false }, o.rotulos.map((r, i) => ({ rotulo: r, valores: o.series.map((s) => s.valores[i]) })).filter((l, i) => n <= 40 || i % 12 === 0))}`;
      leitura(el.querySelector(".gr"), n, x, (i) => `<b>${esc(o.rotulos[i])}</b>${o.series.map((s) => `<div><span><i style="background:${s.cor}"></i>${esc(s.nome)}</span><span>${reais(s.valores[i])}</span></div>`).join("")}`);
    });
  }

  /* Régua: valor dentro de uma faixa. o = { min, max, pontos: [{ v, rot, cima, sol }], faixas: [{ de, ate, cor }] } */
  function regua(o) {
    const pos = (v) => Math.max(0, Math.min(100, ((v - o.min) / (o.max - o.min || 1)) * 100)), borda = (p) => (p < 14 ? "transform:translateX(-6px)" : p > 86 ? "transform:translateX(calc(-100% + 6px))" : "");
    return `<div class="regua"><div class="trilho">${(o.faixas || []).map((f) => `<i style="left:${pos(f.de)}%;width:${Math.max(0, pos(f.ate) - pos(f.de))}%;background:${f.cor}"></i>`).join("")}</div>
      ${o.pontos.map((p) => `<span class="ponto${p.sol ? " sol" : ""}" style="left:${pos(p.v)}%"></span><span class="rot ${p.cima ? "cima" : "baixo"}" style="left:${pos(p.v)}%;${borda(pos(p.v))}">${esc(p.rot)}</span>`).join("")}</div>`;
  }

  window.Grafico = { colunas, linhas, regua, curto };
})();
