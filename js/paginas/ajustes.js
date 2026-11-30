/* Ajustes: regras editáveis e backup. */
(function () {
  "use strict";
  const { campo, ligar, card, modal, aviso, fontes } = window.UI;
  const D = window.Dados;

  window.Paginas.ajustes = {
    titulo: "Ajustes",
    montar(raiz) {
      const u = Loja.e.regras, R = D.REGRAS;
      const d = (v) => String(+(v).toFixed(2)).replace(".", ",");
      const c = (id, rotulo, padrao) => campo({ id, rotulo, valor: u[id] || "", dica: padrao });
      raiz.innerHTML = `<div class="grid"><div class="c7">${card("Regras usadas nas contas", `
          <div class="par">${c("limite", "Parcela máxima (% da renda)", d(R.limiteRenda * 100))}${c("cota", "Cota financiada (%)", d(R.cotaPadrao * 100))}</div>
          <div class="par">${c("incc", "INCC ao ano (%)", d(R.incc * 100))}${c("itbiPct", "ITBI (%)", d(R.itbiPct * 100))}</div>
          <div class="par">${c("tr", "TR prevista ao ano (%)", d(R.trAnual * 100))}${c("sbpe", "Juros fora do programa (%)", d(R.taxaForaDoPrograma * 100))}</div>
          ${c("itbiIsencao", "Isenção de ITBI até (R$)", d(R.itbiIsencao))}
          <h4>Teto do imóvel por faixa (R$)</h4>
          <div class="par">${R.faixas.map((f) => c("teto" + f.id, f.nome, d(f.teto))).join("")}</div>
          <p class="nota">Deixe em branco para usar o padrão (mostrado em cinza). Regras conferidas em ${D.DATA_REVISAO}; INCC-M dos 12 meses até outubro de 2026 (FGV); TR acumulada em 12 meses; juros fora do programa pela taxa de balcão da Caixa no SBPE; ITBI da cidade de São Paulo. Nas Faixas 1 e 2, ajuste o teto para o valor da sua cidade.</p>
          ${fontes("incc", "tr", "caixaSbpe", "sfh", "itbi", "cidades")}`, { sub: "Troque pelos valores que o banco informar" })}</div>
        <div class="c5">${card("Seus dados", `
          <p>Tudo fica guardado <b>somente neste navegador</b>. Nada é enviado para a internet.</p>
          <p class="nota">Limpar o navegador apaga os dados. Faça backup. 📷 Fotos e vídeos não entram no arquivo de backup: guarde os originais no celular. O arquivo contém suas informações: guarde em local seguro e nunca o publique.</p>
          <div class="botoes"><button class="btn primario" id="exportar">Baixar backup</button><button class="btn" id="importar">Restaurar backup</button><button class="btn perigo" id="apagar">Apagar tudo</button></div>
          <input type="file" id="arquivo" accept="application/json,.json" hidden>`)}</div></div>`;
      ligar(raiz, u);
      raiz.querySelector("#exportar").onclick = () => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([Loja.exportar()], { type: "application/json" }));
        a.download = "minha-casa-backup-" + new Date().toLocaleDateString("sv") + ".json";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 1000);
      };
      const arq = raiz.querySelector("#arquivo");
      raiz.querySelector("#importar").onclick = () => arq.click();
      arq.onchange = () => {
        const f = arq.files[0];
        if (!f) return;
        f.text().then((t) => {
          const dados = JSON.parse(t);
          if (!dados || dados.versao !== 1 || !Array.isArray(dados.imoveis)) throw new Error("formato");
          modal("Restaurar backup", "<p>Os dados atuais deste aparelho serão substituídos pelos do arquivo.</p>", {
            ok: "Substituir", aoSalvar() { Loja.substituir(dados); window.App.escolher("geral"); window.App.desenhar(); aviso("Backup restaurado"); }
          });
        }).catch(() => aviso("Este arquivo não é um backup do Minha Casa"));
        arq.value = "";
      };
      raiz.querySelector("#apagar").onclick = () => modal("Apagar tudo", "<p>Perfil, imóveis, construtoras, fotos, vídeos, checklists, documentos e ajustes serão apagados deste aparelho. Não dá para desfazer.</p>", {
        ok: "Apagar tudo", perigo: true, aoSalvar() { Loja.limpar(); if (window.Midia) window.Midia.apagarTudo(); window.App.escolher("geral"); window.App.desenhar(); aviso("Dados apagados"); }
      });
    }
  };
})();
