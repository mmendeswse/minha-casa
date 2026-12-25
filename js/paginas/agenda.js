/* Agenda da compra. */
(function () {
  "use strict";
  const { card, esc, hojeISO, diasAte } = window.UI;
  let verFeitos = false;

  window.Paginas.agenda = {
    titulo: "Agenda",
    montar(raiz) {
      const desenhar = () => {
        const A = window.Agenda, l = A.itens(), abertos = l.filter((a) => !a.feito), feitos = l.filter((a) => a.feito).reverse();
        const grupos = [["Atrasados", (a) => a.data < hojeISO()], ["Hoje e nesta semana", (a) => diasAte(a.data) >= 0 && diasAte(a.data) <= 7], ["Neste mês e no próximo", (a) => diasAte(a.data) > 7 && diasAte(a.data) <= 60], ["Mais para a frente", (a) => diasAte(a.data) > 60]];
        raiz.innerHTML = `<div class="botoes" style="margin-bottom:18px"><button type="button" class="btn primario" id="novo">${window.Icone("mais")}Novo compromisso</button>
            ${abertos.length ? `<button type="button" class="btn" id="ics">${window.Icone("calendario")}Levar tudo para o calendário</button>` : ""}</div>
          ${grupos.map(([t, f]) => { const g = abertos.filter(f); return g.length ? `<h2 class="secao">${esc(t)}</h2><section class="card fixo"><div class="body">${g.map(A.linha).join("")}</div></section>` : ""; }).join("")
            || card("📅 Nada marcado", `<p class="frase">Marque a primeira visita ou a ida ao banco. Quando você cadastrar um apartamento na planta, as parcelas e a entrega entram aqui sozinhas.</p>`)}
          ${feitos.length ? `<div class="botoes pad-t"><button type="button" class="btn leve" id="feitos">${verFeitos ? "Esconder" : "Ver"} ${feitos.length} já feito${feitos.length > 1 ? "s" : ""}</button></div>${verFeitos ? `<section class="card fixo pad-t"><div class="body">${feitos.slice(0, 40).map(A.linha).join("")}</div></section>` : ""}` : ""}
          <p class="nota pad-t">Parcelas, entrega, garantias e o depósito do mês entram sozinhos a partir do que você preencheu. ${window.PWA && window.PWA.instalado() ? "Os avisos no celular ligam em Ajustes." : "Para receber aviso no celular, instale o app em Ajustes ou leve os compromissos para o seu calendário."}</p>`;
        raiz.querySelector("#novo").onclick = () => A.editar(null, desenhar);
        const b = raiz.querySelector("#ics");
        if (b) b.onclick = () => { A.baixar("minha-casa-agenda.ics", A.ics(abertos), "text/calendar;charset=utf-8"); window.UI.aviso("Abra o arquivo baixado para juntar ao seu calendário", null, 6000); };
        const f = raiz.querySelector("#feitos"); if (f) f.onclick = () => { verFeitos = !verFeitos; desenhar(); };
        A.ligar(raiz, desenhar);
      };
      desenhar();
      if (window.App.rota().param === "nova") { history.replaceState(null, "", "#agenda"); window.Agenda.editar(null, desenhar); }
    }
  };
})();
