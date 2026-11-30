/* Ajustes: regras editáveis e backup. */
(function () {
  "use strict";
  const { campo, ligar, card, modal, aviso, fontes, alertas } = window.UI;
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
      <ul class="kv-lista"><li><span>📎 Anexos guardados</span><b>${anexos.length} · ${tam(pesoAnexos)}</b></li>
        ${uso && uso.quota ? `<li><span>🗄️ Espaço usado no navegador</span><b>${tam(uso.usage || 0)} de ${tam(uso.quota)}</b></li>` : ""}</ul>
      <div class="botoes pad-t"><button class="btn primario" id="expCompleto">📦 Backup completo (.zip)</button><button class="btn" id="expDados">📄 Só os dados (.json)</button></div>
      <p class="nota">O .zip leva dados, fotos, vídeos e documentos e abre em qualquer computador. O .json é pequeno, mas não leva os anexos.</p>
      <div class="botoes"><button class="btn" id="importar">♻️ Restaurar backup</button><button class="btn perigo" id="apagar">🗑️ Apagar tudo</button></div>
      <input type="file" id="arquivo" accept=".zip,application/zip,application/json,.json" hidden>
      <div id="progresso" class="nota" aria-live="polite"></div>
      <p class="nota">🔒 Tudo fica <b>somente neste navegador</b> e nada é enviado para a internet. O arquivo de backup tem seus dados pessoais e financeiros: guarde em local seguro e nunca o publique.</p>`);
    const prog = el.querySelector("#progresso"), passo = (t) => (f, n) => { prog.textContent = `${t} ${f} de ${n}…`; };
    el.querySelector("#expCompleto").onclick = async (ev) => {
      ev.target.disabled = true; prog.textContent = "⏳ Preparando o backup…";
      try { const r = await window.Backup.exportarCompleto(passo("⏳ Copiando anexos:")); window.Backup.baixar(r.blob, r.nome); aviso(`✅ Backup completo com ${r.anexos} anexo(s) (${tam(r.blob.size)})`); }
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
      const m = modal("♻️ Restaurar backup", `<p>O arquivo tem <b>${n} imóvel(is)</b>${lido.tipo === "zip" ? ` e <b>${lido.anexos.length} anexo(s)</b>` : " e <b>nenhum anexo</b> (.json)"}${lido.criado ? `, de ${quando(lido.criado)}` : ""}.</p>
        ${lido.faltando ? `<p class="nota">⚠️ ${lido.faltando} anexo(s) citados não estão no arquivo.</p>` : ""}
        <p>Os dados atuais deste aparelho${lido.tipo === "zip" ? " e os anexos" : ""} serão <b>substituídos</b>.${lido.tipo === "json" && anexos.length ? " Os anexos atuais ficam, mas podem ficar sem imóvel." : ""}</p>
        <p class="nota">Recomendado: baixe antes um backup do que está aqui agora.</p>
        <div class="botoes"><button type="button" class="btn" id="antes">📦 Baixar backup atual antes</button></div>`, {
        ok: "Substituir", perigo: true,
        aoSalvar() {
          prog.textContent = "⏳ Restaurando…";
          window.Backup.restaurar(lido, passo("⏳ Restaurando anexos:")).then((r) => {
            window.App.escolher("geral"); window.App.desenhar();
            aviso(`✅ Backup restaurado${lido.tipo === "zip" ? `: ${r.anexos} anexo(s)` : ""}${r.corrompidos ? `, ${r.corrompidos} corrompido(s)` : ""}`);
          }).catch((e) => { prog.textContent = ""; aviso("⚠️ " + (e.message || "Não foi possível restaurar")); });
        }
      });
      m.querySelector("#antes").onclick = async (ev) => {
        ev.target.disabled = true; ev.target.textContent = "⏳ Preparando…";
        try { const r = await window.Backup.exportarCompleto(); window.Backup.baixar(r.blob, r.nome); ev.target.textContent = "✅ Backup atual baixado"; }
        catch (e) { ev.target.textContent = "⚠️ Falhou: " + (e.message || ""); }
      };
    };
    el.querySelector("#apagar").onclick = () => modal("Apagar tudo", "<p>Perfil, imóveis, construtoras, fotos, vídeos, documentos, checklists e ajustes serão apagados deste aparelho. Não dá para desfazer.</p><p class=\"nota\">Faça um backup completo antes.</p>", {
      ok: "Apagar tudo", perigo: true, aoSalvar() { Loja.limpar(); window.Midia.apagarTudo().then(() => { window.App.escolher("geral"); window.App.desenhar(); aviso("Dados apagados"); }); }
    });
  }

  window.Paginas.ajustes = {
    titulo: "⚙️ Ajustes e backup",
    montar(raiz) {
      const u = Loja.e.regras, R = D.REGRAS;
      const d = (v) => String(+(v).toFixed(2)).replace(".", ",");
      const c = (id, rotulo, padrao) => campo({ id, rotulo, valor: u[id] || "", dica: padrao });
      raiz.innerHTML = `<div class="grid"><div class="c7">${card("📐 Regras usadas nas contas", `
          <div class="par">${c("limite", "Parcela máxima (% da renda)", d(R.limiteRenda * 100))}${c("cota", "Cota financiada (%)", d(R.cotaPadrao * 100))}</div>
          <div class="par">${c("incc", "INCC ao ano (%)", d(R.incc * 100))}${c("itbiPct", "ITBI (%)", d(R.itbiPct * 100))}</div>
          <div class="par">${c("tr", "TR prevista ao ano (%)", d(R.trAnual * 100))}${c("sbpe", "Juros fora do programa (%)", d(R.taxaForaDoPrograma * 100))}</div>
          ${c("itbiIsencao", "Isenção de ITBI até (R$)", window.Calc.moedaExibir(R.itbiIsencao, (x) => +x))}
          <h4>Teto do imóvel por faixa (R$)</h4>
          <div class="par">${R.faixas.map((f) => c("teto" + f.id, f.nome, d(f.teto))).join("")}</div>
          <p class="nota">Deixe em branco para usar o padrão (mostrado em cinza). Regras conferidas em ${D.DATA_REVISAO}; INCC-M dos 12 meses até outubro de 2026 (FGV); TR acumulada em 12 meses; juros fora do programa pela taxa de balcão da Caixa no SBPE; ITBI da cidade de São Paulo. Nas Faixas 1 e 2, ajuste o teto para o valor da sua cidade.</p>
          ${fontes("incc", "tr", "caixaSbpe", "sfh", "itbi", "cidades")}`, { sub: "Troque pelos valores que o banco informar" })}</div>
        <div class="c5" id="cardDados"></div></div>`;
      ligar(raiz, u);
      dadosCard(raiz.querySelector("#cardDados"));
    }
  };
})();
