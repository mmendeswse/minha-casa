/* anuncio.js — lê o texto ou o link de um anúncio (ZAP, Viva Real, QuintoAndar, OLX, WhatsApp...) e tira os dados do imóvel.
   Tudo acontece no aparelho: os portais não liberam os anúncios, então só dá para usar o texto que chegou. Função pura. */
(function (raiz) {
  "use strict";
  const semAcento = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // "R$ 1.234,56", "350 mil", "1,2 milhão" → número
  function valor(txt, sufixo) {
    let s = String(txt || "").replace(/[^\d.,]/g, "").replace(/[.,]+$/, "");
    if (!s) return 0;
    if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const v = parseFloat(s), m = semAcento(sufixo).toLowerCase();
    return Number.isFinite(v) ? v * (/^milh/.test(m) || /^mi$/.test(m) ? 1e6 : /^mil$|^k$/.test(m) ? 1e3 : 1) : 0;
  }
  const NUM = "(\\d{1,3}(?:\\.\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)\\s*(mil(?:h[õo]es|h[ãa]o)?\\b|mi\\b|k\\b)?";
  const PORTAIS = { "zapimoveis.com.br": "ZAP Imóveis", "vivareal.com.br": "Viva Real", "quintoandar.com.br": "QuintoAndar", "olx.com.br": "OLX", "imovelweb.com.br": "Imovelweb", "chavesnamao.com.br": "Chaves na Mão",
    "lopes.com.br": "Lopes", "loft.com.br": "Loft", "mercadolivre.com.br": "Mercado Livre", "facebook.com": "Facebook", "instagram.com": "Instagram", "mrv.com.br": "MRV", "tenda.com": "Tenda", "cury.net": "Cury", "vivazvendas.com.br": "Vivaz", "planoeplano.com.br": "Plano&Plano", "direcional.com.br": "Direcional", "caixa.gov.br": "Caixa" };
  const MESES = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12 };
  const EXTENSO = { um: 1, uma: 1, dois: 2, duas: 2, tres: 3, quatro: 4 };

  function linkDe(t) { const m = String(t || "").match(/https?:\/\/[^\s<>"')\]]+/i); return m ? m[0].replace(/[.,;!?]+$/, "") : ""; }
  function portalDe(u) {
    try { const h = new URL(u).hostname.replace(/^www\.|^m\./, ""); const k = Object.keys(PORTAIS).find((x) => h === x || h.endsWith("." + x)); return k ? PORTAIS[k] : h; } catch (e) { return ""; }
  }
  // O endereço do anúncio costuma descrever o imóvel: ".../venda-apartamento-2-quartos-vila-mariana-sao-paulo-sp-52m2-id-1/"
  function textoDoLink(u) {
    try { const x = new URL(u); return decodeURIComponent(x.pathname).replace(/[-_/+]+/g, " ").replace(/\s+/g, " ").trim(); } catch (e) { return ""; }
  }

  // bairros: nomes conhecidos (para achar o bairro no meio do texto)
  function ler(entrada, bairros = []) {
    const texto = String(entrada || "").replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").trim(), r = { fonte: texto };
    if (!texto) return r;
    const link = linkDe(texto), doLink = textoDoLink(link);
    if (link) { r.anuncio = link; r.portal = portalDe(link); }
    const corpo = texto.replace(/https?:\/\/\S+/g, " "), t = corpo + "\n" + doLink, s = semAcento(t).toLowerCase();
    const acha = (re, em = s) => { const m = em.match(re); return m || null; };
    const numero = (m) => (m ? (EXTENSO[m[1]] || +m[1]) : 0);

    // condomínio e IPTU primeiro, para não confundir com o preço
    const cond = acha(new RegExp("cond(?:ominio|\\.)?[^\\d\\n]{0,22}?(?:r\\$)?\\s*" + NUM, "i")); if (cond) { const v = valor(cond[1], cond[2]); if (v >= 30 && v <= 9000) r.condominio = v; }
    const iptu = acha(new RegExp("iptu[^\\d\\n]{0,22}?(?:r\\$)?\\s*" + NUM + "([^\\n]{0,14})", "i"));
    if (iptu) { const v = valor(iptu[1], iptu[2]); if (v >= 5 && v <= 60000) { const mensal = /mes|mensal/.test(iptu[3] || "") || (v < 400 && !/ano|anual/.test(iptu[3] || "")); r.iptu = mensal ? v * 12 : v; } }
    // preço: o maior valor em reais que não seja condomínio, IPTU, aluguel, entrada, parcela, renda ou subsídio
    const valores = []; let m;
    const re = new RegExp("(r\\$\\s*)?" + NUM, "gi");
    while ((m = re.exec(s))) {
      const antes = s.slice(Math.max(0, m.index - 34), m.index), depois = s.slice(re.lastIndex, re.lastIndex + 14);
      const v = valor(m[2], m[3]);
      if (!m[1] && !m[3] && !/(valor|preco|venda|por|partir de)\W*(de)?\W*$/.test(antes)) continue;
      if (/^\s*(m2|m²|metros|quartos?|dorm|vagas?|suites?|banh|%|km|min|anos?|meses|x\b)/.test(depois)) continue;
      if (/(condominio|cond\.?|iptu|aluguel|locacao|entrada|sinal|ato|parcelas?|mensais|renda|subsidio|desconto|fgts|taxa)[^.;\n]{0,24}$/.test(antes)) continue;
      if (v >= 60000 && v <= 20000000) valores.push(v);
    }
    if (valores.length) r.preco = Math.max(...valores);

    // área: prefere a útil ou privativa
    const areas = []; const reA = /(\d{2,4}(?:[.,]\d{1,2})?)\s*(?:m2|m²|mts?2|metros)/g;
    while ((m = reA.exec(s))) {
      const v = valor(m[1]), antes = s.slice(Math.max(0, m.index - 24), m.index), depois = s.slice(reA.lastIndex, reA.lastIndex + 26);
      if (v < 12 || v > 900 || /(terreno|lazer|area comum|total)\W*(de)?\W*$/.test(antes) || /^\W*(de\s+)?(terreno|lazer|area comum|total)\b(?!\W*\d)/.test(depois)) continue;
      areas.push([v, /util|privativ|construid/.test(antes + depois.slice(0, 16))]);
    }
    if (areas.length) r.area = (areas.find((a) => a[1]) || areas[0])[0];

    const q = acha(/\b(\d|um|dois|tres|quatro)\s*(?:\(\w+\)\s*)?(?:quartos?|dormitorios?|dorms?\b|dts\b|qtos?\b)/); if (q) r.quartos = numero(q); else if (/\b(studio|kitnet|quitinete|conjugado)\b/.test(s)) r.quartos = 1;
    const su = acha(/\b(\d|uma|duas|tres)\s*suites?\b/); if (su) r.suites = numero(su);
    const ba = acha(/\b(\d|um|dois|tres)\s*(?:banheiros?|wc\b|banhos?\b)/); if (ba) r.banheiros = numero(ba);
    const va = acha(/\b(\d|uma|duas|tres)\s*vagas?\b/); if (va) r.vagas = numero(va); else if (/sem vaga/.test(s)) r.vagas = 0; else if (/\b(com|1) garagem\b|\bcom vaga\b/.test(s)) r.vagas = 1;
    const an = acha(/\b(\d{1,2})\s*[ºo°a]?\s*andar\b/); if (an) r.andar = +an[1];
    const cep = acha(/\b(\d{5})-?(\d{3})\b(?!\d)/, corpo); if (cep && /^0[1-8]|^[1-9]/.test(cep[1])) r.cep = cep[1] + "-" + cep[2];

    // endereço com tipo de rua
    const en = corpo.match(/\b((?:Rua|R\.|Avenida|Av\.?|Alameda|Al\.|Travessa|Tv\.|Estrada|Estr\.|Pra[çc]a|Largo|Rodovia)\s+(?:d[aeo]s?\s+)?[A-ZÀ-Ú0-9][^,\n|;•()]{2,58}?)(?:\s*,\s*(?:n[º°o.]*\s*)?(\d{1,5}))?(?=\s*(?:[,\n|;•(–-]|\.\s|\.?$|$))/m);
    if (en) r.endereco = en[1].trim().replace(/\s+-.*$/, "") + (en[2] ? ", " + en[2] : "");
    // bairro: o nome conhecido mais longo que aparece no texto
    const plano = " " + s.replace(/[^a-z0-9]+/g, " ") + " ";
    const b = bairros.filter((x) => x && x.length > 3).map((x) => [x, semAcento(x).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()]).filter(([, k]) => plano.includes(" " + k + " ")).sort((x, y) => y[1].length - x[1].length)[0];
    if (b) r.bairro = b[0];

    r.tipo = /\b(casa|sobrado|village)\b/.test(s) && !/\b(apartamento|apto|ap\b|studio|cobertura|flat)/.test(s) ? "casa" : "apto";
    r.situacao = /na planta|lancamento|em obras|em construcao|entrega prevista|previsao de entrega|futuro lancamento|breve lancamento/.test(s) ? "planta"
      : /nunca habitado|primeira locacao|novo,? pronto|pronto novo|recem entregue|apartamento novo|direto com a construtora|imovel novo/.test(s) ? "novo" : "usado";
    const e = acha(/(?:entrega|chaves|conclusao)[^\d\n]{0,26}?(?:(\d{1,2})[/-]|(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*[\s./de-]*)?(20[2-4]\d)\b/);
    if (e && (r.situacao === "planta" || +e[3] >= new Date().getFullYear())) { const mm = e[1] ? +e[1] : MESES[e[2]] || 12; if (mm >= 1 && mm <= 12) { r.entrega = `${e[3]}-${String(mm).padStart(2, "0")}`; if (r.entrega > new Date().toISOString().slice(0, 7)) r.situacao = "planta"; } }
    if (/minha casa,? minha vida|\bmcmv\b/.test(s)) r.mcmv = true;
    const cv = corpo.match(/\b((?:MRV|Tenda|Cury|Vivaz|Plano\s?&\s?Plano|Direcional|Riva|Metrocasa|Econ|Magik|Emccamp|HM Engenharia|Cyrela|Living|Vibra|Kallas|Mitre|Trisul|Benx|Viva Benx|Lavvi|Eztec|Even|Tegra|Gafisa))\b/i); if (cv) r.construtoraNome = cv[1];

    // apelido sugerido
    const partes = [r.tipo === "casa" ? "Casa" : /studio/.test(s) ? "Studio" : "Apto", r.quartos && !/studio/.test(s) ? `${r.quartos} quarto${r.quartos > 1 ? "s" : ""}` : "", r.area ? `${String(r.area).replace(".", ",")} m²` : ""].filter(Boolean).join(" ");
    r.nome = [partes, r.bairro || (r.endereco || "").split(",")[0]].filter(Boolean).join(", ");
    r.achou = ["preco", "area", "quartos", "vagas", "condominio", "iptu", "endereco", "bairro", "entrega"].filter((k) => r[k] !== undefined && r[k] !== "").length;
    return r;
  }

  const API = { ler, valor, linkDe, portalDe };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Anuncio = API;
})(typeof window !== "undefined" ? window : globalThis);
