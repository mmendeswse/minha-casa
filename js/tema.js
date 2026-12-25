/* tema.js — primeiro código a rodar: aplica o tema claro ou escuro antes de desenhar a página (evita o piscar).
   Sem escolha guardada, segue o tema do aparelho. */
(function () {
  "use strict";
  var t = null;
  try { t = localStorage.getItem("mc-tema"); } catch (e) { /* sem armazenamento */ }
  if (t !== "claro" && t !== "escuro") {
    t = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches ? "escuro" : "claro";
  }
  document.documentElement.setAttribute("data-tema", t);
  // Página da versão antiga (o navegador a reaproveita por alguns minutos) com o código novo: carrega de novo, uma vez só.
  if (!document.documentElement.hasAttribute("data-app")) {
    var ja = "1";
    try { ja = sessionStorage.getItem("mc-pagina-velha"); sessionStorage.setItem("mc-pagina-velha", "1"); } catch (e) { /* sem armazenamento: segue */ }
    if (!ja) location.reload();
  }
})();
