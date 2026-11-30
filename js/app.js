/* app.js — navegação entre as guias. */
(function () {
  "use strict";
  const { esc } = window.UI;
  const conteudo = document.getElementById("conteudo");
  const nav = document.getElementById("navPrincipal");
  let selecionado = "geral";
  try { selecionado = sessionStorage.getItem("mc-imovel") || "geral"; } catch (e) { /* sem armazenamento */ }

  window.App = {
    escolhido() { return Loja.e.imoveis.some((i) => i.id === selecionado) ? selecionado : "geral"; },
    escolher(id) { selecionado = id; try { sessionStorage.setItem("mc-imovel", id); } catch (e) { /* ignora */ } },
    seletor(ajuda) {
      const atual = this.escolhido();
      return `<div class="filtros"><label for="selImovel">Imóvel</label><select id="selImovel">
        <option value="geral">Geral (sem imóvel específico)</option>
        ${Loja.e.imoveis.map((i) => `<option value="${i.id}"${i.id === atual ? " selected" : ""}>${esc(i.nome)}</option>`).join("")}</select>
        <span class="dim">${esc(ajuda)}</span></div>`;
    },
    ligarSeletor(raiz, depois) {
      raiz.querySelector("#selImovel").addEventListener("change", (e) => { this.escolher(e.target.value); depois(); });
    },
    desenhar
  };

  function desenhar() {
    const nome = location.hash.slice(1);
    const chave = Object.prototype.hasOwnProperty.call(window.Paginas, nome) ? nome : "inicio";
    const pag = window.Paginas[chave];
    window.UI.fechar();
    nav.querySelectorAll("a").forEach((a) => {
      const on = a.getAttribute("href") === "#" + chave;
      a.classList.toggle("ativo", on);
      if (on) { a.setAttribute("aria-current", "page"); nav.scrollLeft = a.offsetLeft - nav.offsetLeft - (nav.clientWidth - a.offsetWidth) / 2; }
      else a.removeAttribute("aria-current");
    });
    document.title = pag.titulo + " · Minha Casa";
    document.getElementById("tituloSecao").textContent = pag.titulo;
    const area = document.createElement("div"); // área nova: não sobram eventos da guia anterior
    conteudo.replaceChildren(area);
    pag.montar(area);
    window.scrollTo(0, 0);
  }

  window.addEventListener("hashchange", desenhar);
  const hoje = document.getElementById("dataTopbar");
  hoje.textContent = new Date().toLocaleDateString("pt-BR", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
  desenhar();

  if ("serviceWorker" in navigator && /^https?:$/.test(location.protocol)) {
    navigator.serviceWorker.register("sw.js").catch(() => { /* sem modo offline */ });
  }
})();
