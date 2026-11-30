/* analise.js — lê o texto do contrato, encontra as cláusulas que importam e monta as obrigações de cada parte.
   Funções puras (testáveis no Node). É uma leitura automática por palavras: não substitui a leitura de um advogado. */
(function (raiz) {
  "use strict";

  const limpar = (t) => String(t || "").replace(/\r/g, "").replace(/[ \t ]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();

  // Trecho legível ao redor da primeira ocorrência.
  function trecho(texto, re, raio = 220) {
    const m = re.exec(texto);
    if (!m) return "";
    const ini = Math.max(0, m.index - raio), fim = Math.min(texto.length, m.index + m[0].length + raio);
    return (ini > 0 ? "…" : "") + texto.slice(ini, fim).replace(/\s+/g, " ").trim() + (fim < texto.length ? "…" : "");
  }
  // Janela de texto depois da ocorrência, para extrair números.
  function janela(texto, re, tam = 400) {
    const m = re.exec(texto);
    return m ? texto.slice(m.index, m.index + tam) : "";
  }
  const num = (s) => parseFloat(String(s).replace(/\./g, "").replace(",", "."));

  // Divide em cláusulas ("CLÁUSULA 5ª", "Cláusula Quinta" ou itens numerados).
  function clausulas(texto) {
    const t = limpar(texto);
    let partes = t.split(/(?=\bCL[ÁA]USULA\s+(?:\d+|[A-ZÇÉÍÓÚÂÊÔÃÕ]+)[ªº°.]?)/i).filter((p) => p.trim().length > 20);
    if (partes.length < 3) partes = t.split(/\n(?=\s*\d{1,2}(?:\.\d{1,2})*\s*[.)\-–]\s+\S)/).filter((p) => p.trim().length > 20);
    return partes.map((p, i) => ({ n: i + 1, titulo: p.trim().split("\n")[0].slice(0, 90), texto: p.trim() }));
  }

  /* Verificações. Cada uma: [id, emoji, título, de quem é a obrigação, essencial, função(texto) -> {status, resumo, trecho}]
     status: ok (encontrado e dentro da lei), aviso (confira), alerta (provável problema ou abuso), ausente (não encontrado). */
  const V = [];
  const add = (id, ic, titulo, quem, essencial, fn) => V.push({ id, ic, titulo, quem, essencial, fn });

  add("prazo", "📅", "Prazo de entrega", "construtora", 1, (t) => {
    const re = /(prazo (de|para) (a )?entrega|data (prevista )?(de|para) (a )?(entrega|conclus[ãa]o)|conclus[ãa]o das obras|entrega das chaves)/i;
    if (!re.test(t)) return { status: "ausente", resumo: "Não encontrei a data de entrega. Exija data certa por escrito (Lei 4.591/1964 e Lei 13.786/2018)." };
    const j = janela(t, re, 400).split(/\n|CL[ÁA]USULA|\.\s/i)[0]; // só a frase do prazo
    const data = (j.match(/\d{1,2}\/\d{1,2}\/\d{2,4}|(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}|\d{1,3} ?\(?[a-z\s-]*\)? meses/i) || [])[0];
    if (/financiamento|repasse|assinatura do contrato com (o )?(banco|agente)/i.test(j)) return { status: "alerta", resumo: "O prazo parece ligado ao financiamento ou a outro evento. O STJ (Tema 996) conta o prazo pelo contrato com a construtora: peça data fixa.", trecho: trecho(t, re) };
    return { status: "ok", resumo: data ? `Prazo encontrado: ${data}.` : "Cláusula de prazo encontrada: confira se há data certa.", trecho: trecho(t, re) };
  });

  add("tolerancia", "⏳", "Tolerância de atraso", "construtora", 1, (t) => {
    const re = /toler[âa]ncia|prorroga[çc][ãa]o (do prazo|de at[ée])/i;
    if (!re.test(t)) return { status: "aviso", resumo: "Não encontrei prazo de tolerância. Se existir, pode ser de no máximo 180 dias e precisa estar destacado." };
    const d = (janela(t, re, 300).match(/(\d{2,3})\s*(?:\([^)]{0,40}\))?\s*dias/i) || [])[1];
    if (d && +d > 180) return { status: "alerta", resumo: `Tolerância de ${d} dias: acima dos 180 dias permitidos (Lei 4.591/1964, art. 43-A).`, trecho: trecho(t, re) };
    return { status: "ok", resumo: d ? `Tolerância de ${d} dias (limite legal: 180).` : "Cláusula de tolerância encontrada: confirme que não passa de 180 dias.", trecho: trecho(t, re) };
  });

  add("multaAtraso", "💰", "Multa ou indenização por atraso da construtora", "construtora", 1, (t) => {
    const re = /(atraso|mora)[^.]{0,120}(entrega|obra|conclus)[^.]{0,250}(multa|indeniza|aluguel|lucros cessantes|penalidade)|(multa|indeniza[çc][ãa]o)[^.]{0,200}(atraso|mora)[^.]{0,80}(entrega|obra)/i;
    if (!re.test(t)) return { status: "alerta", resumo: "Não encontrei penalidade para atraso da construtora. A lei garante 1% ao mês sobre o valor pago após a tolerância (Lei 4.591/1964, art. 43-A) e, no MCMV, aluguel presumido (STJ, Tema 996)." };
    return { status: "ok", resumo: "Há penalidade para atraso da construtora. Compare com a multa cobrada de você: devem ser equivalentes.", trecho: trecho(t, re) };
  });

  add("distrato", "↩️", "Distrato: quanto fica retido", "ambos", 1, (t) => {
    const re = /(distrato|rescis[ãa]o|resolu[çc][ãa]o do contrato|desist[êe]ncia)[^]{0,600}?(\d{1,2}(?:[,.]\d+)?)\s*%/i;
    const m = t.match(re);
    if (!m) return /distrato|rescis[ãa]o|desist[êe]ncia/i.test(t)
      ? { status: "aviso", resumo: "Há regra de rescisão, mas não achei o percentual de retenção. Ele precisa estar no quadro-resumo.", trecho: trecho(t, /distrato|rescis[ãa]o|desist[êe]ncia/i) }
      : { status: "ausente", resumo: "Não encontrei regra de distrato. A Lei 13.786/2018 exige retenção e prazos de devolução destacados." };
    const p = num(m[2]), afet = /patrim[ôo]nio de afeta[çc][ãa]o/i.test(t);
    if (p > 50 || (p > 25 && !afet)) return { status: "alerta", resumo: `Retenção de ${p}%: acima do limite de ${afet ? "50% (com patrimônio de afetação)" : "25% (sem patrimônio de afetação)"} da Lei 13.786/2018.`, trecho: trecho(t, re) };
    return { status: "ok", resumo: `Retenção de ${p}% (limite: ${afet ? "50% com" : "25% sem"} patrimônio de afetação), além da corretagem.`, trecho: trecho(t, re) };
  });

  add("devolucao", "💸", "Devolução de valores", "construtora", 0, (t) => {
    const re = /(devolu[çc][ãa]o|restitui[çc][ãa]o|reembolso)[^.]{0,200}(valores|quantias|pagas|parcelas)/i;
    if (!re.test(t)) return { status: "aviso", resumo: "Não encontrei como e quando você recebe o dinheiro de volta." };
    if (/(devolu|restitu)[^.]{0,150}(parcelad|em \d+ (parcelas|vezes|presta))/i.test(t)) return { status: "alerta", resumo: "Devolução parcelada: a Lei 13.786/2018 prevê pagamento em parcela única nos prazos legais.", trecho: trecho(t, re) };
    return { status: "ok", resumo: "Regra de devolução encontrada. Confira o prazo: 30 dias após o habite-se (com afetação) ou 180 dias do distrato.", trecho: trecho(t, re) };
  });

  add("arrependimento", "🔙", "Arrependimento em 7 dias", "construtora", 0, (t) => {
    const re = /arrependimento|(7|sete)\s*\(?(sete)?\)?\s*dias/i;
    return re.test(t) ? { status: "ok", resumo: "Direito de arrependimento encontrado (compra em estande ou fora da sede).", trecho: trecho(t, re) }
      : { status: "aviso", resumo: "Não encontrei o direito de arrependimento de 7 dias. Ele vale para compras em estande ou fora da sede (Lei 13.786/2018)." };
  });

  add("corretagem", "🤝", "Corretagem", "corretor", 1, (t) => {
    const sati = /\bSATI\b|assessoria t[ée]cnico[- ]imobili[áa]ria|taxa de assessoria/i;
    if (sati.test(t)) return { status: "alerta", resumo: "Cobrança de assessoria (SATI) encontrada: o STJ considera abusiva (Tema 938).", trecho: trecho(t, sati) };
    const re = /corretagem|comiss[ãa]o (de|do|da)/i;
    if (!re.test(t)) return { status: "aviso", resumo: "Não encontrei a corretagem. Se você pagar, ela precisa estar destacada no preço e no quadro-resumo (STJ, Tema 938)." };
    return { status: "ok", resumo: "Corretagem mencionada: confira valor, quem recebe e se está dentro do preço total informado.", trecho: trecho(t, re) };
  });

  add("indice", "📈", "Correção das parcelas", "comprador", 1, (t) => {
    const ind = [...new Set((t.match(/\bINCC(-M|-DI)?\b|\bIPCA(-E)?\b|\bIGP-?M\b|\bTR\b|\bINPC\b/gi) || []).map((x) => x.toUpperCase()))];
    if (!ind.length) return { status: "aviso", resumo: "Não encontrei o índice de correção. Ele precisa estar escrito, com o período de cada um." };
    const pos = /(ap[óo]s|depois d[aeo]s?)\s*(as? |os? )?(entrega|habite|chaves|expedi)[^.]{0,120}(INCC)/i;
    if (pos.test(t)) return { status: "alerta", resumo: "INCC depois das chaves: o INCC mede custo de obra e costuma valer só durante a construção.", trecho: trecho(t, pos) };
    return { status: "ok", resumo: `Índices citados: ${ind.join(", ")}. ${ind.includes("IGP-M") ? "O IGP-M oscila muito." : ""}`.trim(), trecho: trecho(t, /\bINCC|\bIPCA|\bIGP-?M|corre[çc][ãa]o monet/i) };
  });

  add("jurosObra", "🏗️", "Juros de obra (taxa de evolução)", "comprador", 0, (t) => {
    const re = /juros de obra|taxa de evolu[çc][ãa]o|fase de (obra|constru[çc][ãa]o)|encargos? (da|na) fase de obra/i;
    return re.test(t) ? { status: "aviso", resumo: "Há cobrança na fase de obra. Depois do prazo de entrega com tolerância, ela é ilícita (STJ, Tema 996).", trecho: trecho(t, re) }
      : { status: "ok", resumo: "Não encontrei juros de obra neste texto (eles costumam estar no contrato com o banco)." };
  });

  add("condominio", "🏢", "Condomínio e IPTU antes das chaves", "construtora", 1, (t) => {
    const re = /(condom[íi]nio|IPTU|taxas condominiais)[^.]{0,250}(habite-?se|instala[çc][ãa]o do condom[íi]nio|individualiza|antes da (entrega|imiss[ãa]o)|independentemente da entrega)/i;
    if (re.test(t)) return { status: "alerta", resumo: "Cobrança de condomínio ou IPTU ligada ao habite-se ou à instalação do condomínio. A obrigação começa com a posse, ao receber as chaves (STJ, Tema 886).", trecho: trecho(t, re) };
    return /condom[íi]nio|IPTU/i.test(t) ? { status: "ok", resumo: "Condomínio e IPTU mencionados sem cobrança antes das chaves.", trecho: trecho(t, /condom[íi]nio|IPTU/i) }
      : { status: "aviso", resumo: "Não encontrei quem paga condomínio e IPTU até a entrega." };
  });

  add("afetacao", "🛡️", "Patrimônio de afetação", "construtora", 0, (t) => {
    const re = /patrim[ôo]nio de afeta[çc][ãa]o/i;
    return re.test(t) ? { status: "ok", resumo: "Patrimônio de afetação citado: protege sua obra se a empresa quebrar (Lei 10.931/2004). Confira na matrícula.", trecho: trecho(t, re) }
      : { status: "aviso", resumo: "Não encontrei patrimônio de afetação. Sem ele, em caso de falência você vira credor comum." };
  });

  add("incorporacao", "📜", "Registro de incorporação e matrícula", "construtora", 1, (t) => {
    const re = /registro (da|de) incorpora[çc][ãa]o|memorial de incorpora[çc][ãa]o|matr[íi]cula (n[ºo°.]|sob o n)|R-?\d+\/\d+/i;
    return re.test(t) ? { status: "ok", resumo: "Matrícula ou registro de incorporação citado. Confira o número no cartório.", trecho: trecho(t, re) }
      : { status: "alerta", resumo: "Não encontrei número de matrícula nem registro de incorporação. Sem ele a venda na planta é irregular (Lei 4.591/1964, art. 32)." };
  });

  add("financiamento", "🏦", "E se o banco negar o crédito", "ambos", 1, (t) => {
    const re = /(financiamento|cr[ée]dito)[^.]{0,250}(n[ãa]o (seja |for )?(aprovad|concedid|liberad)|negad|indeferid|recusad|reprova)/i;
    return re.test(t) ? { status: "ok", resumo: "Há regra para crédito negado: confira se você recebe tudo de volta sem multa.", trecho: trecho(t, re) }
      : { status: "alerta", resumo: "Não encontrei o que acontece se o banco negar ou liberar menos. Exija cláusula com devolução integral." };
  });

  add("garantia", "🔧", "Garantia e vícios de construção", "construtora", 1, (t) => {
    const ren = /(ren[úu]ncia|renuncia|abre m[ãa]o)[^.]{0,150}(v[íi]cio|defeito|garantia|reclama)/i;
    if (ren.test(t)) return { status: "alerta", resumo: "Renúncia a reclamar de defeitos: é nula (CDC, arts. 25 e 51).", trecho: trecho(t, ren) };
    const re = /garantia|v[íi]cios?|defeitos? (de|na) constru|assist[êe]ncia t[ée]cnica|manual do propriet[áa]rio/i;
    return re.test(t) ? { status: "ok", resumo: "Garantias citadas. Pela lei: solidez e segurança por 5 anos (Código Civil, art. 618) e vícios em 90 dias (CDC, art. 26).", trecho: trecho(t, re) }
      : { status: "aviso", resumo: "Não encontrei garantias. Elas valem mesmo sem cláusula (Código Civil, art. 618; CDC, art. 26)." };
  });

  add("abusivas", "🚫", "Cláusulas possivelmente abusivas", "construtora", 1, (t) => {
    const re = /perda (total|integral)|perder[áa] (a totalidade|todos? os valores|as quantias)|isenta(-se)? de (toda e )?qualquer responsabilidade|n[ãa]o caber[áa] (ao comprador|ao adquirente) qualquer (indeniza|direito)|a (exclusivo )?crit[ée]rio (exclusivo )?da (vendedora|incorporadora|construtora|promitente vendedora)/i;
    return re.test(t) ? { status: "alerta", resumo: "Encontrei cláusula que pode ser abusiva (perda total, isenção de responsabilidade ou decisão unilateral). O CDC (arts. 51 e 53) considera nulas.", trecho: trecho(t, re) }
      : { status: "ok", resumo: "Não encontrei as expressões mais comuns de cláusulas abusivas." };
  });

  add("multaComprador", "⚖️", "Multa por atraso nas suas parcelas", "comprador", 0, (t) => {
    const re = /(atraso|inadimpl[êe]ncia|impontualidade)[^.]{0,200}multa[^.]{0,60}?(\d{1,2}(?:[,.]\d+)?)\s*%|multa (morat[óo]ria )?de (\d{1,2}(?:[,.]\d+)?)\s*%/i;
    const m = t.match(re);
    if (!m) return { status: "aviso", resumo: "Não encontrei a multa por atraso de parcelas." };
    const p = num(m[2] || m[4]);
    return p > 2 ? { status: "alerta", resumo: `Multa de ${p}% por atraso: o CDC limita a multa de mora a 2% (art. 52, § 1º).`, trecho: trecho(t, re) }
      : { status: "ok", resumo: `Multa de ${p}% por atraso de parcela (limite: 2%).`, trecho: trecho(t, re) };
  });

  add("garantiaBanco", "🔓", "Hipoteca ou garantia da obra", "construtora", 0, (t) => {
    const re = /hipoteca|aliena[çc][ãa]o fiduci[áa]ria/i;
    if (!re.test(t)) return { status: "ok", resumo: "Não encontrei hipoteca ou alienação fiduciária neste texto." };
    return /libera[çc][ãa]o|baixa|cancelamento/i.test(janela(t, re, 600)) ? { status: "ok", resumo: "Garantia citada com regra de liberação. Exija o termo de baixa ao quitar (STJ, Súmula 308).", trecho: trecho(t, re) }
      : { status: "aviso", resumo: "Há hipoteca ou alienação fiduciária sem regra clara de liberação da sua unidade.", trecho: trecho(t, re) };
  });

  add("alteracoes", "📐", "Mudanças no projeto e nos materiais", "construtora", 0, (t) => {
    const re = /(alterar|modificar|substituir)[^.]{0,120}(projeto|materiais|especifica[çc][õo]es|acabamentos?|memorial)/i;
    return re.test(t) ? { status: "aviso", resumo: "A construtora pode mudar projeto ou materiais: exija que seja por similar ou superior e com aviso a você (CDC, arts. 30 e 35).", trecho: trecho(t, re) }
      : { status: "ok", resumo: "Não encontrei permissão para mudar projeto ou materiais." };
  });

  add("foro", "🏛️", "Foro (onde processar)", "ambos", 0, (t) => {
    const re = /\bforo\b[^.]{0,200}/i;
    const m = t.match(/foro (da )?(comarca )?(de |da )?([A-ZÁÉÍÓÚÂÊÔÃÕÇ][\wÀ-ú\s\/-]{2,40})/);
    return re.test(t) ? { status: "ok", resumo: `Foro${m ? ": " + m[4].trim() : " citado"}. Como consumidor, você pode processar na sua cidade (CDC, art. 101).`, trecho: trecho(t, re) }
      : { status: "ok", resumo: "Foro não citado. Você pode processar na sua cidade (CDC, art. 101)." };
  });

  function analisar(texto) {
    const t = limpar(texto);
    const r = V.map((v) => ({ ...v, ...v.fn(t) }));
    const conta = (s) => r.filter((x) => x.status === s).length;
    return { itens: r, alertas: conta("alerta"), avisos: conta("aviso") + conta("ausente"), oks: conta("ok"), clausulas: clausulas(t), tamanho: t.length };
  }

  /* Obrigações de cada parte: [texto, base legal, verificação relacionada] */
  const OBRIGACOES = {
    comprador: [
      ["Pagar o preço, a entrada e as parcelas nas datas, com a correção combinada", "Código Civil, arts. 389 e 394", "indice"],
      ["Pagar ITBI, escritura e registro (salvo acordo diferente)", "Código Civil, art. 490", ""],
      ["Pagar condomínio e IPTU a partir da posse (entrega das chaves)", "STJ, Tema 886", "condominio"],
      ["Entregar documentos e manter o crédito para o financiamento", "Contrato e regras do banco", "financiamento"],
      ["Vistoriar e receber as chaves; anotar defeitos por escrito", "CDC, art. 26", "garantia"],
      ["Reclamar de defeito aparente em 90 dias e de oculto em 90 dias após descobrir", "CDC, art. 26", "garantia"],
      ["Usar o imóvel conforme o manual do proprietário e fazer as manutenções", "ABNT NBR 5674 e NBR 14037", ""],
      ["MCMV: morar no imóvel e não alugar ou vender fora das regras do programa", "Lei 14.620/2023", ""]
    ],
    construtora: [
      ["Entregar o imóvel na data, com tolerância de no máximo 180 dias", "Lei 4.591/1964, art. 43-A; Lei 13.786/2018", "prazo"],
      ["Pagar multa ou indenização se atrasar além da tolerância", "Lei 4.591/1964, art. 43-A; STJ, Tema 996", "multaAtraso"],
      ["Informar por escrito o andamento da obra pelo menos a cada 6 meses", "Lei 4.591/1964, art. 43, I", ""],
      ["Ter registro de incorporação antes de vender na planta", "Lei 4.591/1964, art. 32", "incorporacao"],
      ["Entregar conforme o memorial, o projeto e o que foi anunciado", "CDC, arts. 30 e 35; Lei 4.591/1964, art. 43", "alteracoes"],
      ["Apresentar quadro-resumo com preço, corretagem, índices e regras de distrato", "Lei 13.786/2018 (art. 35-A da Lei 4.591)", "distrato"],
      ["Pagar condomínio e IPTU até entregar as chaves", "STJ, Tema 886", "condominio"],
      ["Obter habite-se, individualizar a matrícula e liberar a hipoteca da sua unidade", "STJ, Súmula 308; Lei 4.591/1964", "garantiaBanco"],
      ["Garantir solidez e segurança por 5 anos e reparar vícios", "Código Civil, art. 618; CDC, arts. 12, 18 e 26", "garantia"],
      ["Entregar manual do proprietário com prazos de garantia", "ABNT NBR 14037 e NBR 17170", "garantia"],
      ["Devolver valores no distrato dentro dos limites e prazos da lei", "Lei 13.786/2018", "devolucao"],
      ["Não cobrar juros de obra após o prazo de entrega com tolerância", "STJ, Tema 996", "jurosObra"]
    ],
    corretor: [
      ["Ter registro ativo no CRECI (pessoa e imobiliária)", "Lei 6.530/1978", ""],
      ["Agir com diligência e prudência e informar riscos, andamento e mudanças de valores", "Código Civil, art. 723", ""],
      ["Responder por perdas e danos se não informar riscos que conhecia ou deveria conhecer", "Código Civil, art. 723, parágrafo único", ""],
      ["Receber comissão só pelo resultado útil e com valor destacado no preço", "Código Civil, art. 725; STJ, Tema 938", "corretagem"],
      ["Não cobrar taxa de assessoria (SATI)", "STJ, Tema 938", "corretagem"],
      ["Cumprir o Código de Ética Profissional do corretor", "Resolução COFECI 326/1992", ""]
    ]
  };

  const API = { limpar, clausulas, analisar, OBRIGACOES, VERIFICACOES: V };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Analise = API;
})(typeof window !== "undefined" ? window : globalThis);
