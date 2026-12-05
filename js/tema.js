/* tema.js — aplica o tema claro ou escuro antes de desenhar a página (evita o piscar).
   Sem escolha guardada, segue o tema do aparelho. */
(function () {
  "use strict";
  var t = null;
  try { t = localStorage.getItem("mc-tema"); } catch (e) { /* sem armazenamento */ }
  if (t !== "claro" && t !== "escuro") {
    t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
  }
  document.documentElement.setAttribute("data-tema", t);
})();
