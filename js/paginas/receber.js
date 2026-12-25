/* Colar anúncio: lê o texto copiado ou compartilhado de outro app e abre o cadastro já preenchido.
   O "Compartilhar" do celular entrega o texto e as fotos ao service worker, que guarda na gaveta "minha-casa-app". */
(function () {
  "use strict";
  const { esc, card, aviso, reais, num } = window.UI;

  const nomesBairros = () => window.SP.planta().then((d) => [...new Set([...d.nomes, ...d.lista.map((i) => i.bairro)])].filter(Boolean), () => []);
  const EXEMPLO = "Apartamento com 2 quartos, 42 m², Vila Prudente. R$ 289.000, condomínio R$ 380. Rua do Oratório, 1500";

  function resumo(r) {
    const l = [["Preço", r.preco && reais(r.preco)], ["Área", r.area && r.area + " m²"], ["Quartos", r.quartos], ["Vagas", r.vagas !== undefined ? String(r.vagas) : ""], ["Condomínio", r.condominio && reais(r.condominio)], ["IPTU por ano", r.iptu && reais(r.iptu)], ["Endereço", r.endereco], ["Bairro", r.bairro], ["Entrega", r.entrega && window.Plan.mesCurto(r.entrega)], ["Situação", window.Paginas.imoveis.SIT[r.situacao]], ["De onde veio", r.portal]];
    return l.filter(([, v]) => v);
  }
  // Rascunho do cadastro a partir do que foi lido.
  function rascunho(r) {
    const m = (v) => (v ? window.Calc.moedaExibir(v, num) : ""), ct = r.construtoraNome && Loja.e.construtoras.find((c) => c.nome.toLowerCase().includes(r.construtoraNome.toLowerCase()));
    return { nome: r.nome || "", tipo: r.tipo || "apto", situacao: r.situacao || "usado", vendedor: r.situacao === "usado" ? "pf" : "pj", preco: m(r.preco), area: r.area ? String(r.area).replace(".", ",") : "", quartos: r.quartos || "", vagas: r.vagas === undefined ? "" : String(r.vagas),
      condominio: m(r.condominio), iptu: m(r.iptu), endereco: r.endereco || "", bairro: r.bairro || "", cep: r.cep || "", anuncio: r.anuncio || "", entrega: r.entrega || "", construtoraId: ct ? ct.id : "", achou: r.achou || 1,
      nota: r.construtoraNome && !ct ? "Construtora: " + r.construtoraNome : "" };
  }

  window.Paginas.receber = {
    titulo: "Colar anúncio",
    rascunho,
    montar(raiz) {
      let fotos = [];
      raiz.innerHTML = `<p style="margin:0 0 14px"><a class="btn pequeno leve" href="#imoveis" style="margin-left:-10px">${window.Icone("voltar")}Meus imóveis</a></p>
        <div class="grid"><div class="c7"><section class="card fixo"><div class="body pad" style="padding-top:18px">
          <div class="campo"><label for="txt">Texto ou link do anúncio</label><textarea id="txt" rows="7" placeholder="${esc(EXEMPLO)}"></textarea></div>
          <div class="botoes">${navigator.clipboard && navigator.clipboard.readText ? `<button type="button" class="btn" id="colar">${window.Icone("colar")}Colar</button>` : ""}<button type="button" class="btn primario" id="ler">Ler anúncio</button></div>
          <div id="fotos" class="pad-t"></div></div></section></div>
          <div class="c5" id="lido">${card("📲 Do celular, direto para cá", `<ol class="passos"><li><b>Instale o Minha Casa</b><span>Em Ajustes, no Android.</span></li><li><b>No ZAP, no QuintoAndar ou no WhatsApp, toque em Compartilhar</b><span>E escolha Minha Casa na lista de apps.</span></li><li><b>O cadastro abre preenchido</b><span>Confira e guarde.</span></li></ol>
            <p class="nota">Os sites não deixam o app abrir a página deles. Quando o link vier sem os dados, copie também o texto do anúncio.</p>`, { classe: "fixo" })}</div></div>`;
      const txt = raiz.querySelector("#txt"), lido = raiz.querySelector("#lido");
      const ler = async () => {
        const t = txt.value.trim(); if (!t) { txt.focus(); aviso("Cole o texto ou o link do anúncio"); return; }
        const r = window.Anuncio.ler(t, await nomesBairros()), l = resumo(r);
        if (!raiz.isConnected && !lido.isConnected) return;
        lido.innerHTML = card(r.achou >= 2 ? "✅ Li isto no anúncio" : "🤏 Consegui ler pouco", window.UI.kv(l.map(([a, b]) => [a, String(b)])) + `<div class="pad2 pad-t"><div class="botoes"><button type="button" class="btn primario" id="guardar">Conferir e guardar</button></div>${r.achou < 2 ? '<p class="nota">O link não traz os dados. Copie o texto do anúncio (preço, área e endereço) e leia de novo, ou preencha no cadastro.</p>' : ""}</div>`, { classe: "fixo", pad: false });
        lido.querySelector("#guardar").onclick = () => window.Paginas.imoveis.formulario(rascunho(r), async (im) => {
          for (const f of fotos) { try { await window.Midia.adicionar(im.id, f); } catch (e) { aviso("Uma foto não pôde ser guardada"); } }
          if (window.PWA) window.PWA.limparRecebido();
          location.replace("#imoveis/" + im.id);
        });
        if (window.innerWidth <= 860) lido.scrollIntoView({ behavior: "smooth", block: "nearest" });
      };
      raiz.querySelector("#ler").onclick = ler;
      const b = raiz.querySelector("#colar");
      if (b) b.onclick = () => navigator.clipboard.readText().then((t) => { txt.value = t; ler(); }, () => { txt.focus(); aviso("Toque e segure no campo para colar"); });
      txt.addEventListener("paste", () => setTimeout(ler, 30));
      // Veio do "Compartilhar" de outro app?
      if (window.PWA) window.PWA.recebido().then((x) => {
        if (!x || !txt.isConnected) return;
        txt.value = [x.titulo, x.texto, x.link].filter(Boolean).filter((v, i, l) => l.findIndex((k) => k.includes(v)) === i).join("\n");
        fotos = (x.arquivos || []).filter((f) => /^(image|video)\//.test(f.type));
        if (fotos.length) raiz.querySelector("#fotos").innerHTML = `<p class="nota">${fotos.length} foto${fotos.length > 1 ? "s" : ""} do compartilhamento ${fotos.length > 1 ? "vão" : "vai"} junto com o imóvel.</p>`;
        if (txt.value.trim()) ler();
        else if (fotos.length) { lido.innerHTML = card("📷 Fotos recebidas", `<p class="frase">Guardar num imóvel novo ou num que já existe?</p><div class="botoes pad-t"><button type="button" class="btn primario" id="novoF">Imóvel novo</button></div><ul class="linhas pad-t">${Loja.e.imoveis.map((i) => `<li><button type="button" class="linha-ir sem-ic" data-em="${i.id}"><span><b>${esc(i.nome)}</b></span>${window.Icone("seta", "p")}</button></li>`).join("")}</ul>`, { classe: "fixo" });
          const guardar = async (im) => { for (const f of fotos) { try { await window.Midia.adicionar(im.id, f); } catch (e) { /* segue com as outras */ } } window.PWA.limparRecebido(); location.replace("#imoveis/" + im.id); };
          lido.querySelector("#novoF").onclick = () => window.Paginas.imoveis.formulario({ achou: 0 }, guardar);
          lido.querySelectorAll("[data-em]").forEach((el) => (el.onclick = () => guardar(Loja.e.imoveis.find((i) => i.id === el.dataset.em)))); }
      });
    }
  };
})();
