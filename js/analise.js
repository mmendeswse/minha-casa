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
    const re = /(prazo (de|para) (a )?(entrega|conclus[ãa]o)|data (prevista )?(de|para) (a )?(entrega|conclus[ãa]o)|previs[ãa]o de entrega|entrega (ocorrer[áa]|ser[áa]|se dar[áa]|est[áa] prevista)|entrega (da unidade|do im[óo]vel|do empreendimento)[^.]{0,60}(at[ée]|em) \d|(ser[áa] entregue|entregar[áa]? (a unidade|o im[óo]vel))[^.]{0,60}(at[ée]|em) |conclus[ãa]o das obras|entrega das chaves)/i;
    if (!re.test(t)) return { status: "ausente", resumo: "Não encontrei a data de entrega. Exija data certa por escrito (Lei 4.591/1964 e Lei 13.786/2018)." };
    const j = janela(t, re, 400).split(/\n|CL[ÁA]USULA|\.\s/i)[0]; // só a frase do prazo
    const data = (j.match(/\d{1,2}\/\d{1,2}\/\d{2,4}|(janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4}|\d{1,3} ?\(?[a-z\s-]*\)? meses/i) || [])[0];
    if (/financiamento|repasse|assinatura do contrato com (o )?(banco|agente)/i.test(j)) return { status: "alerta", resumo: "O prazo parece ligado ao financiamento ou a outro evento. O STJ (Tema 996) conta o prazo pelo contrato com a construtora: peça data fixa.", trecho: trecho(t, re) };
    return { status: "ok", resumo: data ? `Prazo encontrado: ${data}.` : "Cláusula de prazo encontrada: confira se há data certa.", trecho: trecho(t, re) };
  });

  add("tolerancia", "⏳", "Tolerância de atraso", "construtora", 1, (t) => {
    const re = /toler[âa]ncia|prorroga[çc][ãa]o (do prazo|de at[ée])/i;
    if (!re.test(t)) return { status: "aviso", resumo: "Não encontrei prazo de tolerância. Se existir, pode ser de no máximo 180 dias e precisa estar destacado." };
    const m = janela(t, re, 300).match(/(\d{2,3})\s*(?:\([^)]{0,40}\))?\s*dias(\s+[úu]teis)?/i) || [], d = m[1];
    if (d && m[2] && +d > 120) return { status: "alerta", resumo: `Tolerância de ${d} dias úteis: a lei aceita no máximo 180 dias corridos (Lei 4.591/1964, art. 43-A), e isso passa.`, trecho: trecho(t, re) };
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

  add("quadroResumo", "🗂️", "Quadro-resumo", "construtora", 0, (t) => {
    const re = /quadro[- ]?resumo/i;
    return re.test(t) ? { status: "ok", resumo: "Quadro-resumo citado. Confira nele: preço total, corretagem, índices, prazo, multa do distrato e registro da incorporação.", trecho: trecho(t, re) }
      : { status: "aviso", resumo: "Não encontrei o quadro-resumo. Na planta ele é obrigatório, no começo do contrato (Lei 4.591/1964, art. 35-A); se faltar algo e a construtora não corrigir em 30 dias, você pode rescindir por justa causa." };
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


  /* ---------- Cláusula por cláusula ---------- */
  const L = {
    lei4591: "https://www.planalto.gov.br/ccivil_03/leis/l4591.htm",
    cdc: "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm",
    cc: "https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm",
    lei9514: "https://www.planalto.gov.br/ccivil_03/leis/l9514.htm",
    lgpd: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm",
    stj: "https://processo.stj.jus.br/repetitivos/temas_repetitivos/"
  };
  /* Assuntos que uma cláusula pode tratar: [id, emoji, nome, como reconhecer, o que significa para você, o que a lei diz, link, pergunta para fazer] */
  const TEMAS = [
    ["partes", "👥", "Partes", /\b(promitente|outorgante|outorgad[oa]|vendedor[a]?|comprador[a]?|adquirente|incorporadora)\b[^.]{0,80}(inscrit|cpf|cnpj|qualifica)/i,
      "Quem vende e quem compra. Os dados precisam bater com a matrícula e com os documentos.", "Quem vende precisa ser o dono que está na matrícula; se for casado, o cônjuge também assina (Código Civil, art. 1.647).", L.cc, "O vendedor é o mesmo que consta na matrícula?"],
    ["imovel", "🏠", "Imóvel", /\b(unidade|apartamento|im[óo]vel|lote|matr[íi]cula|fra[çc][ãa]o ideal|vaga)\b/i,
      "Descrição do imóvel: unidade, área, vaga e matrícula. Tem de ser igual à matrícula e ao memorial.", "A descrição deve coincidir com o registro; diferença de área dá direito a abatimento (Código Civil, art. 500).", L.cc, "Área, vaga e número da unidade batem com a matrícula e o memorial?"],
    ["preco", "💰", "Preço e pagamento", /\b(pre[çc]o|valor total|sinal|entrada|parcela|presta[çc][ãa]o|pagamento|intermedi[áa]ria)\b/i,
      "Quanto você paga, quando e como. Confira cada valor, data e o total.", "Na compra na planta, preço, entrada e parcelas precisam estar no quadro-resumo (Lei 4.591/1964, art. 35-A).", L.lei4591, "A soma das parcelas dá o preço total combinado?"],
    ["financiamento", "🏦", "Financiamento", /\b(financiamento|agente financeiro|cr[ée]dito imobili[áa]rio|repasse|FGTS)\b/i,
      "Como o saldo será financiado e o que acontece se o banco não aprovar.", "Se a compra depende do crédito, o ideal é uma condição suspensiva: sem aprovação, o contrato não produz efeitos (Código Civil, art. 125).", L.cc, "Se o banco negar, recebo tudo de volta sem multa?"],
    ["indice", "📈", "Correção das parcelas", /\b(INCC|IPCA|IGP-?M|INPC|corre[çc][ãa]o monet[áa]ria|reajust)/i,
      "Qual índice atualiza as parcelas e até quando. Pode aumentar bastante o valor.", "O índice e o período de cada um devem estar escritos e no quadro-resumo (Lei 4.591/1964, art. 35-A).", L.lei4591, "Qual índice vale antes e depois das chaves?"],
    ["mora", "⏱️", "Atraso nos seus pagamentos", /\b(mora|inadimpl|atraso no pagamento|impontualidade|juros morat[óo]rios|multa morat[óo]ria)\b/i,
      "O que você paga se atrasar uma parcela: multa, juros e correção.", "A multa de mora em contratos de consumo com parcelamento é limitada a 2% (CDC, art. 52, § 1º).", L.cdc, "Qual a multa e os juros se eu atrasar uma parcela?"],
    ["prazo", "📅", "Prazo de entrega", /\b(prazo (de|para) (a )?entrega|entrega das chaves|conclus[ãa]o da obra|data prevista|previs[ãa]o de entrega|entrega ser[áa]|entrega ocorrer[áa]|ser[áa] entregue)(?![\wÀ-ú])/i,
      "Quando você recebe o imóvel.", "A data deve estar no contrato; a tolerância de atraso é de no máximo 180 dias (Lei 4.591/1964, art. 43-A).", L.lei4591, "Qual a data certa de entrega e a tolerância?"],
    ["atraso", "⏰", "Atraso da construtora", /\b(toler[âa]ncia|atraso (na|da) (entrega|obra)|lucros cessantes|caso fortuito|for[çc]a maior)\b/i,
      "O que acontece se a obra atrasar e o que a construtora paga a você.", "Passada a tolerância, você pode rescindir com devolução integral e multa, ou manter o contrato com indenização de 1% ao mês (Lei 4.591/1964, art. 43-A).", L.lei4591, "Qual a multa se a obra atrasar além da tolerância?"],
    ["distrato", "↩️", "Distrato e rescisão", /\b(distrato|rescis[ãa]o|resolu[çc][ãa]o|desist[êe]ncia|resili[çc][ãa]o)\b/i,
      "Como desfazer o negócio, quanto fica retido e quando você recebe de volta.", "Se você desistir: retenção de até 25% do que pagou (até 50% com patrimônio de afetação), mais a corretagem; devolução nos prazos da lei (Lei 4.591/1964, art. 67-A).", L.lei4591, "Se eu desistir, quanto perco e quando recebo o resto?"],
    ["arrependimento", "🔙", "Arrependimento", /\b(arrependimento|direito de arrepender)\b/i,
      "Prazo para desistir sem multa logo depois de assinar.", "Compra em estande ou fora da sede: 7 dias para desistir com devolução de tudo, inclusive corretagem (Lei 4.591/1964, art. 67-A, § 10).", L.lei4591, "Tenho os 7 dias para desistir?"],
    ["corretagem", "🤝", "Corretagem", /\b(corretagem|comiss[ãa]o|intermedia[çc][ãa]o|assessoria t[ée]cnic)/i,
      "Quem paga a comissão do corretor e quanto.", "Pode ser cobrada do comprador se informada antes e destacada do preço; taxa de assessoria (SATI) é abusiva (STJ, Tema 938).", L.stj, "A comissão está incluída no preço ou é à parte? Quem recebe?"],
    ["tributos", "🧾", "Impostos, condomínio e despesas", /\b(ITBI|IPTU|condom[íi]nio|taxas condominiais|emolumentos|despesas (de|com) (escritura|registro|cart[óo]rio))\b/i,
      "Quem paga ITBI, cartório, IPTU e condomínio e a partir de quando.", "Escritura e registro ficam com o comprador, salvo acordo (Código Civil, art. 490). Condomínio começa com a posse do imóvel (STJ, Tema 886).", L.cc, "Quem paga o condomínio e o IPTU até eu receber as chaves?"],
    ["registro", "🖋️", "Escritura, registro e documentação", /\b(escritura|registro|averba[çc][ãa]o|habite-?se|individualiza[çc][ãa]o|documenta[çc][ãa]o)\b/i,
      "Quando e como o imóvel passa para o seu nome.", "Só é dono quem registra no cartório (Código Civil, art. 1.245).", L.cc, "Em quanto tempo e por conta de quem sai a escritura?"],
    ["garantia", "🔧", "Garantias e defeitos", /\b(garantia|v[íi]cios?|defeitos?|assist[êe]ncia t[ée]cnica|manual do propriet[áa]rio|solidez)\b/i,
      "O que a construtora conserta e por quanto tempo.", "Defeito aparente: 90 dias; oculto: 90 dias após descobrir (CDC, art. 26). Solidez e segurança: 5 anos (Código Civil, art. 618).", L.cdc, "Quais os prazos de garantia de cada parte do imóvel?"],
    ["entrega", "🔑", "Vistoria e entrega das chaves", /\b(vistoria|entrega das chaves|imiss[ãa]o na posse|termo de recebimento|posse)\b/i,
      "Como é a vistoria e quando você recebe as chaves.", "Receba só com as pendências anotadas no termo; defeito aparente pode ser reclamado em 90 dias (CDC, art. 26).", L.cdc, "Posso vistoriar com engenheiro e anotar ressalvas no termo?"],
    ["garantiaBanco", "🔓", "Hipoteca e alienação fiduciária", /\b(hipoteca|aliena[çc][ãa]o fiduci[áa]ria|garantia real|cess[ãa]o fiduci[áa]ria)\b/i,
      "O imóvel fica como garantia de uma dívida (sua ou da construtora).", "A hipoteca da construtora com o banco não vale contra o comprador no SFH (STJ, Súmula 308). Na alienação fiduciária, atrasos podem levar à retomada sem processo (Lei 9.514/1997).", L.lei9514, "Como e quando a garantia sobre a minha unidade é liberada?"],
    ["alteracoes", "📐", "Mudanças no projeto", /\b(alterar|modificar|substituir|altera[çc][õo]es)\b[^.]{0,80}\b(projeto|materiais|especifica|acabamento|memorial|planta)/i,
      "Se a construtora pode trocar materiais ou mudar o projeto.", "A incorporadora não pode alterar o projeto da sua unidade e das áreas comuns sem autorização (Lei 4.591/1964, art. 43, IV). A oferta obriga (CDC, arts. 30 e 35).", L.lei4591, "Quais trocas podem ser feitas e com aviso a mim?"],
    ["cessao", "🔄", "Cessão e transferência", /\b(cess[ãa]o|ceder|transferir (os )?direitos|repasse a terceiros)\b/i,
      "Se você pode passar o contrato para outra pessoa e quanto custa.", "Confira se exige concordância da construtora e se há taxa de cessão; taxa desproporcional pode ser questionada (CDC, art. 51).", L.cdc, "Posso vender meus direitos antes das chaves? Há taxa?"],
    ["dados", "🔐", "Seus dados pessoais", /\b(dados pessoais|LGPD|tratamento de dados|compartilh)/i,
      "Como a empresa usa e compartilha seus dados.", "O uso dos dados precisa ter finalidade informada e base legal (Lei 13.709/2018, LGPD).", L.lgpd, "Com quem meus dados serão compartilhados?"],
    ["foro", "🏛️", "Foro", /\bforo\b/i,
      "Cidade onde um processo seria julgado.", "Como consumidor, você pode processar na sua cidade, mesmo com outro foro no contrato (CDC, art. 101, I).", L.cdc, ""]
  ];

  // Sinais dentro de uma cláusula. [id, rótulo, peso, como reconhecer]
  const SINAIS = [
    ["abusiva", "Possivelmente abusiva", /perda (total|integral)|perder[áa] (a totalidade|todos? os valores|as quantias)|ren[úu]ncia|renuncia|abre m[ãa]o|isenta(-se)? de (toda e )?qualquer responsabilidade|n[ãa]o caber[áa] (ao|à) (comprador|adquirente|promitente compradora?)[^.]{0,40}(indeniza|direito|devolu)|a (seu )?(exclusivo )?crit[ée]rio (exclusivo )?da (vendedora|incorporadora|construtora|promitente vendedora)|unilateralmente|independentemente de (aviso|notifica)/i],
    ["ambigua", "Ambígua", /\b(aproximadamente|previs[ãa]o|previst[oa] para|eventualmente|oportunamente|a ser (definid|estabelecid|informad)|poder[áa] ser prorrogad|em momento oportuno|conforme disponibilidade|salvo motivo|a crit[ée]rio)\b/i],
    ["favoravel", "Favorável a você", /\b(devolu[çc][ãa]o integral|restitui[çc][ãa]o integral|sem (qualquer )?[ôo]nus para o (comprador|adquirente)|em dobro|1% \(um por cento\) ao m[êe]s|1% ao m[êe]s|direito de arrependimento|indeniza[çc][ãa]o ao (comprador|adquirente)|ser[áa] restitu[íi]d)/i]
  ];

  // Prazos curtos para o comprador agir (notificação, purgar mora, pagar) e percentuais citados.
  function prazosCurtos(t) {
    const r = [];
    const re = /(\d{1,2})\s*(?:\([^)]{0,25}\))?\s*(dias?|horas?)\b/gi;
    let m;
    while ((m = re.exec(t))) {
      const n = +m[1], ctx = t.slice(Math.max(0, m.index - 120), m.index + 60);
      if ((/hora/i.test(m[2]) || n <= 5) && /(notifica|purga|pagar|pagamento|comparecer|manifest|apresentar|assinar|sob pena|prazo)/i.test(ctx)) r.push(`${n} ${m[2].toLowerCase()}`);
    }
    return [...new Set(r)];
  }
  const percentuais = (t) => [...new Set((t.match(/\d{1,3}(?:[,.]\d+)?\s*%/g) || []).map((x) => x.replace(/\s/g, "")))];

  // Multa só para um lado: a cláusula fala de multa contra o comprador e não menciona penalidade à vendedora.
  const desequilibrio = (t) => /multa|penalidade|cl[áa]usula penal/i.test(t) && /(comprador|adquirente|promitente comprador)/i.test(t) && !/(vendedora|incorporadora|construtora|promitente vendedora)[^.]{0,80}(pagar[áa]|incorrer[áa]|multa|indeniz)/i.test(t);

  // Alertas que passam de um limite da lei ou de decisão do STJ: a cláusula é tratada como possivelmente abusiva.
  const FORA_DA_LEI = ["abusivas", "prazo", "tolerancia", "distrato", "devolucao", "corretagem", "condominio", "garantia", "multaComprador"];
  function analisarClausula(c) {
    const temas = TEMAS.filter((x) => x[3].test(c.texto)).map(([id, ic, nome, , significa, lei, link, pergunta]) => ({ id, ic, nome, significa, lei, link, pergunta }));
    const sinais = SINAIS.filter(([, , re]) => re.test(c.texto)).map(([id, rotulo]) => id);
    const curtos = prazosCurtos(c.texto), pcts = percentuais(c.texto), deseq = desequilibrio(c.texto);
    const mMulta = c.texto.match(/(atraso|mora|inadimpl|impontualidade)[^.]{0,160}multa[^.%]{0,60}?(\d{1,2}(?:[,.]\d+)?)\s*%/i);
    const multaAlta = mMulta && num(mMulta[2]) > 2;
    // As verificações gerais rodadas só sobre esta cláusula: um alerta com trecho é um problema dela.
    const alertasGerais = V.map((v) => ({ v, r: v.fn(limpar(c.texto)) })).filter(({ r }) => r.status === "alerta" && r.trecho);
    const motivos = alertasGerais.map(({ v, r }) => `${v.ic} ${v.titulo}: ${r.resumo}`);
    if (multaAlta && !alertasGerais.some(({ v }) => v.id === "multaComprador")) motivos.push(`Multa de ${mMulta[2]}% por atraso de parcela: o CDC limita a multa de mora a 2% (art. 52, § 1º).`);
    if (sinais.includes("abusiva")) motivos.push("Tem expressão típica de cláusula abusiva (perda total, renúncia, decisão unilateral ou isenção de responsabilidade). O CDC considera essas cláusulas nulas (arts. 51 e 53).");
    if (deseq) motivos.push("Prevê multa ou penalidade para você, sem a equivalente para a vendedora.");
    if (curtos.length) motivos.push(`Prazo curto para você agir: ${curtos.join(", ")}.`);
    if (sinais.includes("ambigua")) motivos.push("Usa termos vagos (\"aproximadamente\", \"previsão\", \"a critério\", \"poderá ser prorrogado\"): peça que vire data, valor ou regra objetiva.");
    if (sinais.includes("favoravel")) motivos.push("Traz proteção para você (devolução integral, indenização, arrependimento).");
    const categoria = sinais.includes("abusiva") || multaAlta || alertasGerais.some(({ v }) => FORA_DA_LEI.includes(v.id)) ? "abusiva" : deseq || curtos.length || alertasGerais.length ? "atencao" : sinais.includes("ambigua") ? "ambigua" : sinais.includes("favoravel") ? "favoravel" : "neutra";
    return { ...c, temas, categoria, motivos, percentuais: pcts, prazosCurtos: curtos };
  }

  // Relatório completo: cláusulas classificadas, pontos ausentes, o que negociar e o que levar ao advogado.
  function relatorio(texto) {
    const geral = analisar(texto);
    const cls = geral.clausulas.map(analisarClausula);
    const por = (k) => cls.filter((c) => c.categoria === k);
    const ausentes = geral.itens.filter((x) => x.status === "ausente" || (x.status === "alerta" && !x.trecho));
    const negociar = geral.itens.filter((x) => x.status === "alerta" || x.status === "aviso");
    const advogado = [...por("abusiva").map((c) => `Cláusula ${c.n} (${c.titulo.slice(0, 60)}): possível abuso`), ...geral.itens.filter((x) => x.status === "alerta").map((x) => `${x.titulo}: ${x.resumo}`)];
    const perguntas = [...new Set(cls.flatMap((c) => (c.categoria === "neutra" ? [] : c.temas.map((t) => t.pergunta))).concat(ausentes.map((x) => `O contrato não trata de: ${x.titulo.toLowerCase()}. Como fica?`)).filter(Boolean))];
    const temasAusentes = TEMAS.filter(([id]) => ["prazo", "atraso", "distrato", "preco", "tributos", "registro", "garantia"].includes(id) && !cls.some((c) => c.temas.some((t) => t.id === id))).map(([, ic, nome]) => `${ic} ${nome}`);
    return { ...geral, cls, contagem: { abusiva: por("abusiva").length, atencao: por("atencao").length, ambigua: por("ambigua").length, favoravel: por("favoravel").length, neutra: por("neutra").length }, ausentes, negociar, advogado, perguntas, temasAusentes };
  }

  // Esconde dados pessoais antes de copiar o texto para fora do app (CPF, RG, telefone, e-mail, dados bancários).
  function mascarar(texto) {
    return String(texto || "")
      .replace(/\b\d{3}\.?\d{3}\.?\d{3}-?\d{2}\b/g, "[CPF]")
      .replace(/\b(RG|R\.G\.|C[ée]dula de identidade)([^\d]{0,25})[\dXx.\-\/]{5,}/gi, "$1$2[RG]")
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, "[E-MAIL]")
      .replace(/(\(?\b\d{2}\)?\s?)?\b9?\d{4}-\d{4}\b/g, "[TELEFONE]")
      .replace(/\b(ag[êe]ncia|conta(?: corrente)?|c\/c|pix)\b([^\d]{0,20})[\d.\-xX]{3,}/gi, "$1$2[DADOS BANCÁRIOS]");
  }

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

  const API = { limpar, clausulas, analisar, analisarClausula, relatorio, mascarar, OBRIGACOES, VERIFICACOES: V, TEMAS };
  if (typeof module !== "undefined") module.exports = API;
  raiz.Analise = API;
})(typeof window !== "undefined" ? window : globalThis);
