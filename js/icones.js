/* icones.js — ícones de linha do app, desenhados na mesma grade de 24. Uso: Icone("casa"). */
(function () {
  "use strict";
  const T = {
    casa: '<path d="M4 11.2 12 4.5l8 6.7"/><path d="M6.2 9.8V19a.9.9 0 0 0 .9.9h9.8a.9.9 0 0 0 .9-.9V9.8"/><path d="M9.7 13h4.6v4.1H9.7zM12 13v4.1M9.7 15h4.6"/>',
    predio: '<path d="M5.5 20V5.2a.9.9 0 0 1 .9-.9h7.2a.9.9 0 0 1 .9.9V20"/><path d="M14.5 10h3.1a.9.9 0 0 1 .9.9V20M3.5 20h17"/><path d="M8.3 8h1M11.2 8h1M8.3 11.4h1M11.2 11.4h1M8.3 14.8h1M11.2 14.8h1"/>',
    plano: '<path d="M6 20.5V4"/><path d="M6 5c4-2.2 7 2 12-.3v8.4c-5 2.3-8-1.9-12 .3"/>',
    contas: '<rect x="5" y="3.6" width="14" height="16.8" rx="2"/><path d="M8 7.2h8v2.6H8z"/><path d="M8.4 13.2h.01M12 13.2h.01M15.6 13.2h.01M8.4 16.8h.01M12 16.8h.01M15.6 16.8h.01"/>',
    roteiro: '<path d="M4.5 19.5h4v-4h4v-4h4v-4h3.5"/><path d="M4.5 13l5-5 2 2 5-5.4"/>',
    busca: '<circle cx="10.8" cy="10.8" r="6"/><path d="m15.4 15.4 4.4 4.4"/>',
    ajustes: '<path d="M4 7h9M17 7h3M4 12h3M11 12h9M4 17h11M19 17h1"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="17" r="2"/>',
    calendario: '<rect x="4" y="5.4" width="16" height="14.6" rx="2"/><path d="M4 9.8h16M8.2 3.6v3.6M15.8 3.6v3.6"/>',
    mais: '<path d="M12 5.5v13M5.5 12h13"/>',
    seta: '<path d="m9 5.5 6.5 6.5L9 18.5"/>', voltar: '<path d="M15 5.5 8.5 12l6.5 6.5"/>', abaixo: '<path d="m6 9 6 6 6-6"/>',
    ok: '<path d="m5 12.6 4.6 4.6L19 7.4"/>',
    fechar: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    pino: '<path d="M12 20.6c4-4.3 6.2-7.6 6.2-10.4a6.2 6.2 0 1 0-12.4 0c0 2.8 2.2 6.1 6.2 10.4z"/><circle cx="12" cy="10.2" r="2.2"/>',
    metro: '<rect x="6" y="4" width="12" height="12.6" rx="3"/><path d="M6 11.2h12M12 4v7.2M8.6 20l1.6-3.4M15.4 20l-1.6-3.4M9 14h.01M15 14h.01"/>',
    colar: '<rect x="6" y="5.2" width="12" height="15" rx="2"/><path d="M9.2 5.2V4.4a.9.9 0 0 1 .9-.9h3.8a.9.9 0 0 1 .9.9v.8M9 10.4h6M9 13.6h6M9 16.8h3.6"/>',
    baixar: '<path d="M12 4v10.4M7.6 10.4 12 14.8l4.4-4.4M5 19.6h14"/>',
    compartilhar: '<path d="M12 15V4M8 7.8 12 3.8l4 4M6 11.6H5.4a.9.9 0 0 0-.9.9v6.6a.9.9 0 0 0 .9.9h13.2a.9.9 0 0 0 .9-.9v-6.6a.9.9 0 0 0-.9-.9H18"/>',
    sino: '<path d="M6.4 16.4V11a5.6 5.6 0 0 1 11.2 0v5.4l1.4 1.8H5zM10 20.6h4"/>',
    nuvem: '<path d="M7 18.5h10.2a4.3 4.3 0 0 0 .6-8.56A6 6 0 0 0 6.2 9.3 4.6 4.6 0 0 0 7 18.5z"/><path d="M9.5 13.5l2 2 3.5-3.6"/>',
    lua: '<path d="M20 14.6A8 8 0 1 1 9.4 4a6.4 6.4 0 0 0 10.6 10.6z"/>', sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    cofre: '<rect x="4" y="5" width="16" height="13" rx="2"/><circle cx="12" cy="11.5" r="3.2"/><path d="M12 8.3v1.4M12 13.3v1.4M8.8 11.5h1.4M13.8 11.5h1.4M7 18v2M17 18v2"/>',
    guindaste: '<path d="M8 20.5V4M8 4l11 3.4M8 7.6h10.6M4.4 7.6H8M4.4 7.6v3M16 7.6v4.6M14.6 12.2h2.8v2.6h-2.8zM5.4 20.5h5.2"/>',
    livro: '<path d="M12 6.4C10 5 7.4 4.6 4.6 4.8v13c2.8-.2 5.4.2 7.4 1.6 2-1.4 4.6-1.8 7.4-1.6v-13c-2.8-.2-5.4.2-7.4 1.6zM12 6.4v13"/>',
    balanca: '<path d="M12 4.4v15.2M8 19.6h8M5 7.4h14M5 7.4 2.8 13a2.6 2.6 0 0 0 4.4 0zM19 7.4 16.8 13a2.6 2.6 0 0 0 4.4 0z"/>'
  };
  window.Icone = (nome, classe = "") => `<svg class="ico${classe ? " " + classe : ""}" viewBox="0 0 24 24" aria-hidden="true">${T[nome] || ""}</svg>`;
})();
