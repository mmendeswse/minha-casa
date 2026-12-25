/* Ajustes: sincronização, taxas automáticas, modo, regras editáveis e backup. */
(function () {
  "use strict";
  const { campo, ligar, card, modal, aviso, fontes, alertas, esc } = window.UI;
  const D = window.Dados;

  const tam = (b) => (b >= 1073741824 ? (b / 1073741824).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " GB" : b >= 1048576 ? (b / 1048576).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + " MB" : (b ? Math.max(1, Math.round(b / 1024)) : 0) + " KB");
  const quando = (iso) => new Date(iso).toLocaleString("pt-BR", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

  // Cartão de backup: situação, espaço usado, exportar, restaurar e apagar.
  async function dadosCard(el) {
    const ult = (Loja.e.meta || {}).ultimoBackup, anexos = await window.Midia.listarTodos(), uso = await window.Midia.uso();
    const pesoAnexos = anexos.reduce((s, m) => s + (m.blob ? m.blob.size : 0), 0);
    const dias = ult ? Math.floor((Date.now() - new Date(ult.em)) / 864e5) : null;
    const situacao = !ult ? ["perigo", "Nenhum backup feito ainda", "Se o navegador for limpo, tudo se perde, inclusive as provas."]
      : ult.tipo !== "completo" && anexos.length ? ["aviso", `Último backup sem os anexos (${quando(ult.em)})`, "Fotos, vídeos e documentos ainda não estão protegidos."]
        : dias > 30 ? ["aviso", `Último backup há ${dias} dias`, "Faça um novo para guardar o que mudou."]
          : ["sucesso", `Backup completo em ${quando(ult.em)}`, "Guarde o arquivo fora deste aparelho (nuvem, pen drive ou e-mail para você)."];
    el.innerHTML = card("💾 Backup e restauração", `${alertas([situacao])}
      <ul class="kv-lista"><li><span>📎 Anexos guardados</span><b>${anexos.length ? `${anexos.length}, ${tam(pesoAnexos)}` : "Nenhum"}</b></li>
        ${uso && uso.quota ? `<li><span>🗄️ Espaço usado no navegador</span><b>${tam(uso.usage || 0)} de ${tam(uso.quota)}</b></li>` : ""}</ul>
      <div class="botoes pad-t"><button class="btn primario" id="expCompleto">Backup completo (.zip)</button><button class="btn" id="expDados">Só os dados (.json)</button></div>
      <p class="nota">O .zip leva dados, fotos, vídeos e documentos e abre em qualquer computador. O .json é pequeno, mas não leva os anexos.</p>
      <div class="botoes"><button class="btn" id="importar">Restaurar backup</button><button class="btn perigo" id="apagar">Apagar tudo</button></div>
      <input type="file" id="arquivo" accept=".zip,application/zip,application/json,.json" hidden>
      <div id="progresso" class="nota" aria-live="polite"></div>
      <p class="nota">🔒 Sem a sincronização ligada, tudo fica <b>somente neste navegador</b>. O arquivo de backup tem seus dados pessoais e financeiros: guarde em local seguro e nunca o publique.</p>`);
    const prog = el.querySelector("#progresso"), passo = (t) => (f, n) => { prog.textContent = `${t} ${f} de ${n}…`; };
    el.querySelector("#expCompleto").onclick = async (ev) => {
      ev.target.disabled = true; prog.textContent = "⏳ Preparando o backup…";
      try { const r = await window.Backup.exportarCompleto(passo("⏳ Copiando anexos:")); window.Backup.baixar(r.blob, r.nome); aviso(`✅ Backup completo com ${window.UI.qtd(r.anexos, "anexo", "anexos")} (${tam(r.blob.size)})`); }
      catch (e) { aviso("⚠️ " + (e.message || "Não foi possível criar o backup")); }
      dadosCard(el);
    };
    el.querySelector("#expDados").onclick = () => { const r = window.Backup.exportarDados(); window.Backup.baixar(r.blob, r.nome); aviso("✅ Dados exportados (sem anexos)"); dadosCard(el); };
    const arq = el.querySelector("#arquivo");
    el.querySelector("#importar").onclick = () => arq.click();
    arq.onchange = async () => {
      const f = arq.files[0]; arq.value = ""; if (!f) return;
      prog.textContent = "⏳ Lendo o arquivo…";
      let lido;
      try { lido = await window.Backup.ler(f); } catch (e) { prog.textContent = ""; aviso("⚠️ " + (e.message || "Este arquivo não é um backup do Minha Casa")); return; }
      prog.textContent = "";
      const d = lido.dados, n = (d.imoveis || []).length;
      const m = modal("♻️ Restaurar backup", `<p>O arquivo tem <b>${window.UI.qtd(n, "imóvel", "imóveis")}</b>${lido.tipo === "zip" ? ` e <b>${window.UI.qtd(lido.anexos.length, "anexo", "anexos")}</b>` : " e <b>nenhum anexo</b> (.json)"}${lido.criado ? `, de ${quando(lido.criado)}` : ""}.</p>
        ${lido.faltando ? `<p class="nota">⚠️ ${window.UI.qtd(lido.faltando, "anexo", "anexos")} citados não estão no arquivo.</p>` : ""}
        <p>Os dados atuais deste aparelho${lido.tipo === "zip" ? " e os anexos" : ""} serão <b>substituídos</b>.${lido.tipo === "json" && anexos.length ? " Os anexos atuais ficam, mas podem ficar sem imóvel." : ""}</p>
        <p class="nota">Recomendado: baixe antes um backup do que está aqui agora.</p>
        <div class="botoes"><button type="button" class="btn" id="antes">Baixar backup atual antes</button></div>`, {
        ok: "Substituir", perigo: true,
        aoSalvar() {
          prog.textContent = "⏳ Restaurando…";
          window.Backup.restaurar(lido, passo("⏳ Restaurando anexos:")).then((r) => {
            window.App.escolher("geral"); window.App.desenhar();
            aviso(`✅ Backup restaurado${lido.tipo === "zip" ? `: ${window.UI.qtd(r.anexos, "anexo", "anexos")}` : ""}${r.corrompidos ? `, ${window.UI.qtd(r.corrompidos, "corrompido", "corrompidos")}` : ""}`);
          }).catch((e) => { prog.textContent = ""; aviso("⚠️ " + (e.message || "Não foi possível restaurar")); });
        }
      });
      m.querySelector("#antes").onclick = async (ev) => {
        ev.target.disabled = true; ev.target.textContent = "⏳ Preparando…";
        try { const r = await window.Backup.exportarCompleto(); window.Backup.baixar(r.blob, r.nome); ev.target.textContent = "✅ Backup atual baixado"; }
        catch (e) { ev.target.textContent = "⚠️ Falhou: " + (e.message || ""); }
      };
    };
    const sincroniza = window.Sync && window.Sync.conectado();
    el.querySelector("#apagar").onclick = () => modal("Apagar tudo", `<p>Perfil, imóveis, construtoras, fotos, vídeos, documentos, checklists e ajustes serão apagados deste aparelho. Não dá para desfazer.</p>
      ${sincroniza ? "<p><b>Este aparelho sai da sincronização antes</b>: os dados continuam na sua conta e nos outros aparelhos.</p>" : ""}<p class="nota">Faça um backup completo antes.</p>`, {
      ok: "Apagar tudo", perigo: true,
      aoSalvar() {
        (sincroniza ? window.Sync.desconectar() : Promise.resolve()).then(() => { Loja.limpar(); return window.Midia.apagarTudo(); })
          .then(() => { window.App.escolher("geral"); window.App.desenhar(); aviso("Dados apagados"); });
      }
    });
  }

  // Taxas que vêm sozinhas do Banco Central e as que a pessoa definiu por cima.
  function taxasCard() {
    const I = window.Indicadores, i = I ? I.info() : null, u = Loja.e.regras, R = D.REGRAS, { pctTxt, mesTxt } = I || {};
    const meu = (k) => u[k] !== undefined && u[k] !== "";
    const linha = (rot, v, quando, usada, k) => `<li><span>${rot}${usada ? ' <span class="selo-tag selo-ok">nas contas</span>' : ""}${meu(k) ? ` <span class="selo-tag selo-pendente">você usa ${esc(u[k])}%</span>` : ""}<small class="dim" style="display:block">${quando}</small></span><b>${v}</b></li>`;
    let corpo;
    if (!i) corpo = `<p style="margin-top:0">Ainda não consegui buscar as taxas. Sem internet, o app usa os valores conferidos em ${D.DATA_REVISAO}.</p>`;
    else corpo = `<ul class="kv-lista" style="margin-top:0">
        ${i.selic ? linha("Selic (meta do Copom)", pctTxt(i.selic.pct) + " ao ano", (i.selic.data > window.UI.hojeISO() ? "vale até " : "em ") + new Date(i.selic.data + "T12:00").toLocaleDateString("pt-BR"), false) : ""}
        ${i.trAnual ? linha("TR acumulada em 12 meses", pctTxt(i.trAnual.pct), "até " + mesTxt(i.trAnual.ate), true, "tr") : ""}
        ${i.incc12m ? linha("INCC-M em 12 meses (obra)", pctTxt(i.incc12m.pct), "até " + mesTxt(i.incc12m.ate), true, "incc") : ""}
        ${i.ipca12m ? linha("IPCA em 12 meses", pctTxt(i.ipca12m.pct), "até " + mesTxt(i.ipca12m.ate), false) : ""}
        ${linha("Juros fora do programa (balcão)", pctTxt(R.taxaForaDoPrograma * 100) + " ao ano + TR", "taxa de balcão conferida em " + D.DATA_REVISAO, true, "sbpe")}
        ${(i.mediaSfhTr || i.jurosForaDoPrograma) ? linha("Média cobrada no SFH com TR", pctTxt((i.mediaSfhTr || i.jurosForaDoPrograma).pct) + " ao ano", esc((i.mediaSfhTr || i.jurosForaDoPrograma).origem) + ", inclui contratos com FGTS, " + mesTxt((i.mediaSfhTr || i.jurosForaDoPrograma).ate), false) : ""}
        ${i.mediaMercado ? linha("Média do mercado (pessoa física)", pctTxt(i.mediaMercado.pct) + " ao ano", "taxas de mercado, " + mesTxt(i.mediaMercado.ate), false) : ""}
      </ul>
      <p class="nota">Atualizadas todo dia pelo GitHub Actions a partir do Banco Central${i.atualizadoEm ? ` (última mudança em ${new Date(i.atualizadoEm).toLocaleDateString("pt-BR")})` : ""}${i.consultaDireta ? "; conferidas direto no Banco Central em " + new Date(i.consultaDireta).toLocaleDateString("pt-BR") : ""}. O que você preencher em "Trocar uma regra" vale por cima.</p>`;
    const dias = Math.floor((Date.now() - new Date(D.DATA_REVISAO.split("/").reverse().join("-") + "T12:00")) / 864e5);
    const velho = dias > 150 ? alertas([["aviso", `As regras do Minha Casa, Minha Vida foram conferidas há ${dias} dias`, `Faixas, tetos e juros do programa mudam por portaria e não vêm do Banco Central. Confira no banco antes de decidir (última conferência: ${D.DATA_REVISAO}).`]]).replace('class="alertas-lista"', 'class="alertas-lista" style="padding:0 0 10px"') : "";
    return card("📈 Taxas automáticas", velho + corpo + `<div class="botoes"><button type="button" class="btn" id="atualizarTaxas">Atualizar agora</button></div>`, { sub: "Banco Central: Selic, TR, IPCA, INCC-M e juros dos bancos" });
  }

  // Aparência: tema e quanto mostrar.
  function aparencia() {
    let t = "aparelho"; try { t = localStorage.getItem("mc-tema") || "aparelho"; } catch (e) { /* sem armazenamento */ }
    const modo = window.App.modo, op = (grupo, v, rot, on) => `<button type="button" role="radio" data-${grupo}="${v}" aria-checked="${on}">${rot}</button>`;
    return card("🎨 Aparência", `<h3 class="h4" id="rtTema" style="margin-top:0">Tema</h3><div class="escolha" role="radiogroup" aria-labelledby="rtTema">${[["claro", "Claro"], ["escuro", "Escuro"], ["aparelho", "Do aparelho"]].map(([v, r]) => op("tema-op", v, r, t === v)).join("")}</div>
      <h3 class="h4" id="rtModo">Quanto mostrar</h3><div class="escolha" role="radiogroup" aria-labelledby="rtModo">${op("modo", "simples", "Simples", modo === "simples")}${op("modo", "completo", "Completo", modo === "completo")}</div>
      <p class="nota">O simples esconde calculadoras, negociação, reforma e os detalhes técnicos. Vale só para este aparelho.</p>`, { classe: "fixo" });
  }
  // Pesos da nota de oportunidade.
  function pesos() {
    const O = window.Oportunidade, p = O.pesos(), tot = Object.values(p).reduce((a, b) => a + b, 0) || 1;
    return card("🎯 O que pesa na nota de oportunidade", `<p class="nota" style="margin-top:0">Aumente o que importa mais para você. Zero tira o critério da conta.</p>
      ${Object.entries(O.NOMES).map(([k, n]) => `<div class="campo" style="margin-bottom:10px"><label for="w_${k}" style="display:flex;justify-content:space-between;margin:0">${esc(n)}<b data-pct="${k}">${Math.round((p[k] / tot) * 100)}%</b></label><input type="range" id="w_${k}" data-w="${k}" min="0" max="40" step="5" value="${p[k]}" style="width:100%;min-height:36px;padding:0;accent-color:var(--cy)"></div>`).join("")}
      <div class="botoes"><button type="button" class="btn pequeno" id="pesosPadrao">Voltar ao padrão</button></div>`, { fechado: true });
  }

  window.Paginas.ajustes = {
    titulo: "Ajustes",
    montar(raiz) {
      const u = Loja.e.regras, R = D.REGRAS;
      const d = (v) => String(+(v).toFixed(2)).replace(".", ",");
      const c = (id, rotulo, padrao) => campo({ id, rotulo, valor: u[id] || "", dica: padrao });
      raiz.innerHTML = `<div class="grid"><div class="c7"><div id="cardSync">${window.Sync ? window.Sync.cartao() : ""}</div><div class="espaco"></div><div id="cardDados"></div></div>
        <div class="c5"><div id="cardPwa">${window.PWA ? window.PWA.cartao() : ""}</div><div class="espaco"></div><div id="cardAparencia">${aparencia()}</div><div class="espaco"></div><div id="cardPesos">${pesos()}</div></div></div>
        <h2 class="secao">Taxas e regras das contas</h2>
        <div class="grid"><div class="c6"><div id="cardTaxas">${taxasCard()}</div></div><div class="c6">${card("📐 Trocar uma regra", `
          <div class="par">${c("limite", "Parcela máxima (% da renda)", d(R.limiteRenda * 100))}${c("cota", "Cota financiada (%)", d(R.cotaPadrao * 100))}</div>
          <div class="par">${c("incc", "INCC ao ano (%)", d(R.incc * 100))}${c("tr", "TR prevista ao ano (%)", d(R.trAnual * 100))}</div>
          ${c("sbpe", "Juros fora do programa (%)", d(R.taxaForaDoPrograma * 100))}
          <h3 class="h4">Teto do imóvel por faixa (R$)</h3>
          <div class="par">${R.faixas.map((f) => c("teto" + f.id, f.nome, d(f.teto))).join("")}</div>
          <p class="nota">Em branco, vale o padrão mostrado em cinza. TR, INCC e juros fora do programa vêm sozinhos do Banco Central. Faixas e tetos conferidos em ${D.DATA_REVISAO}, com a regra que vale a partir de 4 de janeiro de 2027.</p>
          ${fontes("res1171", "incc", "tr", "caixaSbpe", "sfh", "cidades")}`, { sub: "Só se o banco informar outro valor", fechado: true })}</div></div>`;
      ligar(raiz, u);
      dadosCard(raiz.querySelector("#cardDados"));
      const ligarPwa = () => { if (window.PWA) window.PWA.ligarCartao(raiz.querySelector("#cardPwa"), () => { raiz.querySelector("#cardPwa").innerHTML = window.PWA.cartao(); ligarPwa(); }); };
      ligarPwa();
      raiz.querySelectorAll("[data-tema-op]").forEach((b) => (b.onclick = () => { window.App.trocarTema(b.dataset.temaOp); raiz.querySelectorAll("[data-tema-op]").forEach((x) => x.setAttribute("aria-checked", String(x === b))); }));
      const ligarPesos = () => {
        const el = raiz.querySelector("#cardPesos"), pl = Loja.e.plano;
        el.querySelectorAll("[data-w]").forEach((i) => i.addEventListener("input", () => {
          pl.pesos = { ...(pl.pesos || {}), [i.dataset.w]: +i.value }; Loja.salvar();
          const p = window.Oportunidade.pesos(), tot = Object.values(p).reduce((a, b) => a + b, 0) || 1;
          el.querySelectorAll("[data-pct]").forEach((b) => { b.textContent = Math.round((p[b.dataset.pct] / tot) * 100) + "%"; });
        }));
        el.querySelector("#pesosPadrao").onclick = () => { pl.pesos = {}; Loja.salvar(); el.innerHTML = pesos(); el.querySelector(".card").classList.remove("fechado"); ligarPesos(); aviso("Pesos no padrão"); };
      };
      ligarPesos();
      const ligarTaxas = () => {
        const b = raiz.querySelector("#atualizarTaxas");
        if (!b) return;
        b.onclick = () => {
          b.disabled = true; b.textContent = "Consultando o Banco Central…";
          window.Indicadores.carregar(true).then(() => { raiz.querySelector("#cardTaxas").innerHTML = taxasCard(); ligarTaxas(); aviso("Taxas conferidas"); });
        };
      };
      ligarTaxas();
    }
  };
})();
