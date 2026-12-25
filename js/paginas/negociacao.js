/* Negociação: dados do corretor e histórico datado de visitas, propostas e promessas, com fotos, vídeos e documentos. */
(function () {
  "use strict";
  const { num, brl, esc, card, kpi, campo, ligar, alertas, aviso, modal, copiar } = window.UI;
  const D = window.Dados;
  const hoje = () => new Date().toLocaleDateString("sv");
  const dataTxt = (d) => (d ? new Date(d + "T12:00:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" }) : "");

  const doImovel = (id) => {
    const n = (Loja.e.negociacoes[id] = Loja.e.negociacoes[id] || {});
    n.corretor = n.corretor || {}; n.eventos = n.eventos || [];
    return n;
  };

  function texto(im, n) {
    const c = n.corretor, T = D.TIPOS_NEGOCIACAO;
    const l = [`HISTÓRICO DA NEGOCIAÇÃO: ${im.nome}`, `Endereço: ${im.endereco || "não informado"}`, "",
      `Corretor: ${c.nome || "—"}, CRECI ${c.creci || "—"}`, `Imobiliária: ${c.imobiliaria || "—"}, CRECI ${c.creciJ || "—"}`, `Contato: ${[c.telefone, c.email].filter(Boolean).join(", ") || "—"}`, ""];
    n.eventos.slice().sort((a, b) => a.data.localeCompare(b.data)).forEach((e) => {
      l.push(`${dataTxt(e.data)}, ${(T[e.tipo] || T.outro)[1]}: ${e.titulo}${num(e.valor) ? " (" + brl(num(e.valor)) + ")" : ""}${e.anexos ? ` [${window.UI.qtd(e.anexos, "anexo", "anexos")}]` : ""}`);
      if (e.texto) l.push("   " + e.texto);
    });
    return l.join("\n");
  }

  window.Paginas.negociacao = {
    titulo: "🤝 Negociação",
    texto, doImovel, dataTxt,
    montar(raiz) {
      const desenhar = () => {
        const id = window.App.escolhido(), im = Loja.e.imoveis.find((i) => i.id === id);
        if (!im) {
          raiz.innerHTML = `${window.App.seletor("Escolha o imóvel da negociação.")}${card("🏠 Escolha um imóvel", `<div class="empty">A negociação é guardada por imóvel.<br>Escolha acima ou <a href="#imoveis">cadastre um imóvel</a>.</div>`)}`;
          window.App.ligarSeletor(raiz, desenhar); return;
        }
        const n = doImovel(id), c = n.corretor, T = D.TIPOS_NEGOCIACAO;
        const ev = n.eventos.slice().sort((a, b) => b.data.localeCompare(a.data) || (b.criado || "").localeCompare(a.criado || ""));
        const promessas = n.eventos.filter((e) => e.tipo === "promessa").length;
        const ultima = ev[0];
        raiz.innerHTML = `${window.App.seletor("Tudo fica salvo por imóvel, com data.")}
          <div class="kpi-row">
            ${kpi({ rotulo: "📅 Registros", valor: String(n.eventos.length), sub: ultima ? "Último: " + dataTxt(ultima.data) : "Nenhum ainda" })}
            ${kpi({ rotulo: "🗣️ Promessas anotadas", valor: String(promessas), sub: promessas ? "Leve todas para o contrato" : "Anote tudo que for prometido" })}
            ${kpi({ rotulo: "👤 Corretor", valor: c.nome || "—", sub: c.creci ? "CRECI " + c.creci : "Informe o CRECI" })}
          </div>
          ${promessas ? alertas([["aviso", "Promessas só valem se estiverem no contrato", "Peça que cada promessa entre na minuta ou em anexo assinado. A oferta obriga quem vende (CDC, art. 30)."]]) + `<div class="espaco"></div>` : ""}
          <div class="grid"><div class="c5">${card("👤 Corretor e imobiliária", `
              ${campo({ id: "nome", rotulo: "Nome do corretor", valor: c.nome, modo: "text" })}
              <div class="par">${campo({ id: "creci", rotulo: "CRECI do corretor", valor: c.creci, modo: "text" })}${campo({ id: "telefone", rotulo: "Telefone", valor: c.telefone, modo: "tel" })}</div>
              <div class="par">${campo({ id: "imobiliaria", rotulo: "Imobiliária", valor: c.imobiliaria, modo: "text" })}${campo({ id: "creciJ", rotulo: "CRECI da imobiliária", valor: c.creciJ, modo: "text" })}</div>
              ${campo({ id: "email", rotulo: "E-mail", valor: c.email, modo: "email" })}
              <div class="campo"><label for="obsC">Observações</label><textarea id="obsC" data-k="obs">${esc(c.obs)}</textarea></div>
              <p class="nota">📎 Cartão, prints de conversas e documentos do corretor:</p><div id="anexosCorretor"></div>
              <p class="nota">🔎 Confira o CRECI no conselho do seu estado (ex.: <a href="https://www.crecisp.gov.br/" target="_blank" rel="noopener noreferrer">Creci-SP</a>).</p>`, { sub: "Salvo automaticamente" })}
              <div class="espaco"></div>
              ${card("📜 Obrigações do corretor", `<ul class="lista">${window.Analise.OBRIGACOES.corretor.map(([t, base]) => `<li>${esc(t)} <span class="dim">(${esc(base)})</span></li>`).join("")}</ul>`)}</div>
            <div class="c7">${card("➕ Registrar na negociação", `<form id="novoEv">
                <div class="par">${campo({ id: "evData", rotulo: "Data", valor: hoje(), tipo: "date", modo: "text" })}
                  <div class="campo"><label for="evTipo">Tipo</label><select id="evTipo">${Object.entries(T).map(([k, [e, t]]) => `<option value="${k}">${e} ${t}</option>`).join("")}</select></div></div>
                <div class="par">${campo({ id: "evTitulo", rotulo: "Resumo", valor: "", modo: "text", dica: "ex.: Proposta de R$ 270 mil à vista" })}${campo({ id: "evValor", rotulo: "Valor envolvido (R$)", valor: "" })}</div>
                <div class="campo"><label for="evTexto">Detalhes</label><textarea id="evTexto" placeholder="O que foi dito, quem estava, prazos combinados"></textarea></div>
                <button class="btn primario">Registrar</button> <span class="dim">Depois, anexe fotos, vídeos e documentos no registro.</span></form>`)}
              <div class="espaco"></div>
              ${card("📜 Linha do tempo", ev.length ? `<ol class="linha-tempo neg">${ev.map((e) => { const [ic, nm] = T[e.tipo] || T.outro; return `<li class="${e.tipo === "promessa" || e.tipo === "problema" ? "manual" : ""}">
                  <time>${esc(dataTxt(e.data))} ${ic} ${esc(nm)}</time><b>${esc(e.titulo || nm)}</b>${num(e.valor) ? ` <span class="selo-tag selo-cat">${brl(num(e.valor))}</span>` : ""}
                  ${e.texto ? `<p>${esc(e.texto)}</p>` : ""}<div data-anexos="${e.id}"></div>
                  <button class="btn pequeno perigo" data-del="${e.id}">Apagar registro</button></li>`; }).join("")}</ol>` : `<div class="empty">Nada registrado. Anote cada visita, proposta e promessa com a data.</div>`,
                { sub: "Do mais recente para o mais antigo", acoes: ev.length ? `<button class="btn pequeno" id="copiarNeg">Copiar histórico</button>` : "" })}</div></div>`;

        window.App.ligarSeletor(raiz, desenhar);
        ligar(raiz.querySelector(".c5 .card"), c);
        window.Midia.painel(raiz.querySelector("#anexosCorretor"), id, "corretor", { rotulo: "Anexar" });
        ev.forEach((e) => window.Midia.painel(raiz.querySelector(`[data-anexos="${e.id}"]`), id, "neg:" + e.id, {
          rotulo: "Foto, vídeo ou documento",
          aoMudar(d) { e.anexos = Math.max(0, (e.anexos || 0) + d); Loja.salvar(); }
        }));
        raiz.querySelector("#novoEv").addEventListener("submit", (x) => {
          x.preventDefault();
          const q = (s) => raiz.querySelector(s).value.trim();
          const titulo = q("#evTitulo"), textoEv = q("#evTexto");
          if (!titulo && !textoEv) { aviso("Escreva um resumo ou detalhes"); return; }
          n.eventos.push({ id: Loja.novoId(), data: q("#evData") || hoje(), tipo: q("#evTipo"), titulo, valor: q("#evValor"), texto: textoEv, criado: new Date().toISOString() });
          Loja.salvar(); aviso("✅ Registrado: agora anexe fotos ou documentos se quiser"); desenhar();
        });
        raiz.querySelectorAll("[data-del]").forEach((b) => (b.onclick = () => modal("Apagar registro", "<p>Apagar este registro e os anexos dele? Não dá para desfazer.</p>", {
          ok: "Apagar", perigo: true, aoSalvar() {
            n.eventos = n.eventos.filter((e) => e.id !== b.dataset.del);
            window.Midia.listar(id, "neg:" + b.dataset.del).then((l) => Promise.all(l.map((m) => window.Midia.apagar(m.id))));
            Loja.salvar(); desenhar();
          }
        })));
        const cp = raiz.querySelector("#copiarNeg");
        if (cp) cp.onclick = () => copiar(texto(im, n));
      };
      desenhar();
    }
  };
})();
