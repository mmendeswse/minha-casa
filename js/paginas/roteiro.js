/* Roteiro: o prédio inteiro, andar por andar. */
(function () {
  "use strict";
  const { esc, card } = window.UI;
  const P = window.Plan;

  window.Paginas.roteiro = {
    titulo: "Roteiro da compra",
    montar(raiz) {
      let aberto = parseInt(window.App.rota().param, 10) - 1; // andar escolhido no desenho
      const desenhar = (rolar) => {
        const e = window.Passos.estado(), c = window.Paginas.plano.contas();
        const atual = aberto >= 0 && aberto < e.andares.length ? aberto : e.atual;
        const fases = c.pl.compra ? P.cronograma(c.hoje, c.pl.compra) : [];
        const andar = (a) => {
          const f = fases.find((x) => x.etapa === a.n), quando = f && !a.pronto ? (f.de === f.ate ? P.mesCurto(f.de) : `${P.mesCurto(f.de)} a ${P.mesCurto(f.ate)}`) : "";
          return `<section class="card" id="andar${a.n + 1}"${a.n === atual ? "" : " data-fechado"}><header><span class="jan-btn${a.pronto ? " acesa" : a.feitos ? " meia" : ""}" aria-hidden="true"></span><div class="card-tit"><h2>${a.n + 1}º andar: ${esc(a.nome)}</h2><div class="sub" style="display:block">${a.feitos} de ${a.passos.length} passos${quando ? ", " + esc(quando) : ""}</div></div>
            <button type="button" class="recolher" aria-expanded="true" aria-label="Recolher ou abrir"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg></button></header>
            <div class="body"><ul class="passo-lista">${a.passos.map((s) => window.Passos.linha(s)).join("")}</ul></div></section>`;
        };
        raiz.innerHTML = `<div class="grid"><div class="c5"><section class="planta-hero" style="display:block;padding:22px 18px 18px">${window.Passos.predio(e, c.meses === null ? "" : c.meses ? `Faltam ${c.meses} ${c.meses === 1 ? "mês" : "meses"}` : "É agora")}
              <p style="margin-top:14px">${e.im ? `Os passos seguem <b>${esc(e.im.nome)}</b>, ${e.planta ? "na planta" : "pronto"}.` : `Os passos seguem uma compra <b>${e.planta ? "na planta" : "de imóvel pronto"}</b>. Mude em Plano.`}</p></section></div>
          <div class="c7" style="display:grid;gap:14px">${e.andares.map(andar).join("")}</div></div>
          ${card("🗺️ Como é a compra, do começo ao fim", `<ol class="passos">${window.Dados.ETAPAS.map(([t, d]) => `<li><b>${esc(t.replace(/^\d+\. /, ""))}</b><span>${esc(d)}</span></li>`).join("")}</ol>`, { sub: "9 etapas, da organização às chaves", fechado: true })}`;
        window.Passos.ligar(raiz, () => desenhar());
        raiz.querySelectorAll(".predio .p-andar").forEach((a) => a.addEventListener("click", (ev) => {
          ev.preventDefault();
          const n = parseInt(a.getAttribute("href").split("/")[1], 10), s = raiz.querySelector("#andar" + n);
          raiz.querySelectorAll('section[id^="andar"]').forEach((x) => x.classList.toggle("fechado", x !== s));
          s.scrollIntoView({ behavior: "smooth", block: "start" });
        }));
        if (rolar) { const s = raiz.querySelector("#andar" + (atual + 1)); s.classList.remove("fechado"); setTimeout(() => s.scrollIntoView({ block: "start" }), 30); }
      };
      desenhar(aberto >= 0);
    }
  };
})();
