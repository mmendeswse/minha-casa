/* Guia do primeiro imóvel: golpes, erros, perguntas e links. */
(function () {
  "use strict";
  const { esc, card, fontes, copiar } = window.UI;
  const D = window.Dados;
  const blocos = (l) => l.map(([t, d]) => `<div class="texto"><b>${esc(t)}</b><p>${esc(d)}</p></div>`).join("");

  window.Paginas.guia = {
    titulo: "Cuidados na primeira compra",
    montar(raiz) {
      raiz.innerHTML = `${window.UI.alertas([["info", "Pesquisas e regras antes de comprar", "Veja a guia Antes de comprar: o que pesquisar e as leis que protegem você."]])}<p class="mais"><a href="#pesquisa">Abrir a guia Antes de comprar →</a></p><div class="espaco"></div>${window.UI.alertas([["perigo", "Regra de ouro", "Não pague nada nem assine antes de conferir matrícula, vendedor, corretor e contrato. Se pagou a um golpista, avise o banco na hora (peça a devolução do PIX), registre boletim de ocorrência e guarde as provas."]])}
        <div class="grid"><div class="c6">${card("🛡️ Golpes e como se proteger", blocos(D.GOLPES) + `<div class="pad2">${fontes("golpes", "crecipb")}</div>`, { pad: false })}</div>
          <div class="c6">${card("❌ Erros comuns na primeira compra", blocos(D.ERROS), { pad: false })}</div></div>
        <div class="grid"><div class="c6">${card("❓ Perguntas para o corretor ou vendedor", `<ol class="lista">${D.PERGUNTAS.map((q) => `<li>${esc(q)}</li>`).join("")}</ol>`, { sub: "✍️ Peça as respostas por escrito", acoes: `<button class="btn primario pequeno" id="copiar">📋 Copiar perguntas</button>` })}</div>
          <div class="c6">${card("🔗 Onde conferir", `<ul class="lista links">${D.LINKS.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join("")}</ul><p class="nota">🔒 Desconfie de links recebidos por mensagem: digite o endereço você mesmo.</p>`)}
          <div class="espaco"></div>${card("📚 Todas as fontes", `<ul class="lista links">${Object.values(D.F).map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener noreferrer">${esc(t)}</a></li>`).join("")}</ul><p class="nota">Conferido em ${D.DATA_REVISAO}.</p>`)}</div></div>`;
      raiz.querySelector("#copiar").onclick = () => copiar("Olá! Antes de avançar, pode me responder por escrito?\n\n" + D.PERGUNTAS.map((q, i) => i + 1 + ". " + q).join("\n"));
    }
  };
})();
