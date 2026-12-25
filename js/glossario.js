/* glossario.js — as palavras da compra explicadas em português simples.
   Cada termo: [id, nome, categoria, explicação, na prática, expressão que reconhece o termo nos rótulos do app].
   Sem expressão, o termo aparece só no glossário e na busca. */
(function () {
  "use strict";
  const CATEGORIAS = [["credito", "🏦 Financiamento"], ["mcmv", "🏛️ Minha Casa, Minha Vida e FGTS"], ["planta", "🏗️ Na planta"], ["custos", "🧾 Custos da compra"], ["papel", "📜 Documentos e cartório"], ["imovel", "🏢 Imóvel e condomínio"], ["direito", "⚖️ Contrato e direitos"]];
  const T = [
    // Financiamento
    ["entrada", "Entrada", "credito", "A parte do preço que você paga com dinheiro próprio e FGTS. O banco financia o resto.", "No Minha Casa, Minha Vida o banco costuma financiar até 80% do valor. Na planta, a construtora parcela a entrada até as chaves."],
    ["cota", "Cota de financiamento", "credito", "A porcentagem máxima do valor do imóvel que o banco empresta.", "Vale sobre o menor valor entre o preço e a avaliação do banco. Se a avaliação vier baixa, sua entrada aumenta.", /cota financiada|cota m[aá]xima|^cota\b/i],
    ["avaliacao", "Avaliação do banco", "credito", "Laudo de um engenheiro do banco que diz quanto o imóvel vale como garantia.", "É paga à parte e tem validade. O banco usa o menor valor entre ela e o preço do contrato.", /avalia[cç][aã]o do banco/i],
    ["sac", "Tabela SAC", "credito", "Sistema em que você paga a mesma parte da dívida todo mês. A parcela começa maior e cai com o tempo.", "Paga menos juros no total que a Price. É a mais usada em financiamento longo.", /\bSAC\b/],
    ["price", "Tabela Price", "credito", "Sistema de parcela igual do começo ao fim, sem contar a correção pela TR.", "Começa mais baixa que a SAC, mas a dívida cai devagar e o total de juros é maior.", /\bPrice\b/],
    ["amortizacao", "Amortização", "credito", "A parte da parcela que diminui a dívida. O resto é juros, seguros e taxa.", "Quando sobrar dinheiro, amortizar reduzindo o prazo economiza mais juros do que reduzir a parcela.", /amortiza/i],
    ["saldo", "Saldo devedor", "credito", "Quanto você ainda deve ao banco hoje, sem os juros futuros.", "Ele é corrigido pela TR todo mês. Para quitar antes, você paga o saldo, não a soma das parcelas.", /saldo devedor/i],
    ["cet", "CET (custo efetivo total)", "credito", "O custo do financiamento com tudo dentro: juros, seguros, taxas e tarifas.", "É o número certo para comparar bancos. Dois bancos com o mesmo juro podem ter CET diferente.", /\bCET\b/],
    ["tr", "TR (taxa referencial)", "credito", "Índice pequeno que corrige o saldo devedor e o FGTS todo mês.", "O juro anunciado é \"mais TR\". O app soma a TR prevista em todas as contas.", /\bTR\b/],
    ["selic", "Selic", "credito", "A taxa básica de juros da economia, decidida pelo Banco Central.", "Afeta quanto seu dinheiro rende e o juro dos bancos fora do programa. Os juros do Minha Casa, Minha Vida não seguem a Selic.", /^selic/i],
    ["mip", "Seguro MIP", "credito", "Seguro obrigatório que quita a dívida se quem assinou morrer ou ficar inválido.", "O preço sobe com a idade. Você pode contratar em outra seguradora se for mais barato.", /\bMIP\b/],
    ["dfi", "Seguro DFI", "credito", "Seguro obrigatório contra danos físicos no imóvel, como incêndio e desabamento.", "Protege a construção, não os móveis nem o que há dentro.", /\bDFI\b/],
    ["comprometimento", "Comprometimento de renda", "credito", "Quanto da sua renda bruta vai para a parcela. O limite usual é 30%.", "Outras dívidas em aberto diminuem esse espaço. O Registrato mostra tudo o que está no seu nome.", /comprometimento/i],
    ["carta", "Crédito aprovado (carta de crédito)", "credito", "Aprovação do banco para o valor que você pode financiar, com prazo de validade.", "Tenha antes de pagar sinal: sem ela, você corre o risco de comprar e não conseguir financiar."],
    ["alienacao", "Alienação fiduciária", "credito", "O imóvel fica no nome do banco como garantia até você terminar de pagar.", "Você mora e usa normalmente. Com atraso, o banco pode retomar o imóvel pelo cartório, sem processo.", /aliena[cç][aã]o fiduci/i],
    ["portabilidade", "Portabilidade", "credito", "Levar o financiamento para outro banco que cobre menos.", "Vale a pena quando a taxa nova é menor e as tarifas da troca se pagam em poucos meses.", /portabilidade/i],
    ["sfh", "SFH (Sistema Financeiro da Habitação)", "credito", "Regras de financiamento com juro limitado, para imóvel de moradia dentro de um teto de preço.", "É nele que dá para usar o FGTS.", /\bSFH\b/],
    ["score", "Score e nome limpo", "credito", "Nota que mostra ao banco a chance de você pagar em dia.", "Consulte de graça na Serasa e no SPC. Dívida antiga paga pode levar dias para sair do sistema.", /\bscore\b/i],
    ["registrato", "Registrato", "credito", "Relatório gratuito do Banco Central com todas as suas contas, empréstimos e dívidas em bancos.", "Mostra o que o banco vai ver. Confira antes de pedir o financiamento.", /registrato/i],
    // MCMV e FGTS
    ["mcmvp", "Minha Casa, Minha Vida", "mcmv", "Programa federal que financia a casa própria com juro menor e, nas rendas mais baixas, dá um desconto no preço.", "Não tem inscrição paga nem fila comprada. Você escolhe o imóvel e procura a Caixa ou o Banco do Brasil."],
    ["faixa", "Faixa do programa", "mcmv", "Grupo de renda que define o juro, o desconto e o preço máximo do imóvel.", "Conta a renda bruta de quem assina. Poucos reais a mais podem mudar de faixa.", /faixa do programa|^faixa$/i],
    ["subsidio", "Subsídio (desconto)", "mcmv", "Parte do preço que o governo paga por você. Não precisa devolver.", "Vai até R$ 55 mil nas Faixas 1 e 2. Quanto menor a renda, maior o desconto. Quem compra sozinho e sem dependentes costuma receber menos.", /subs[ií]dio/i],
    ["teto", "Teto do imóvel", "mcmv", "O preço máximo que o imóvel pode ter para entrar na faixa.", "Na capital paulista: R$ 290 mil nas Faixas 1 e 2, R$ 400 mil na 3 e R$ 600 mil na 4 (regra de 2027).", /teto da faixa|teto do im[oó]vel/i],
    ["cotista", "Cotista do FGTS", "mcmv", "Quem soma pelo menos 3 anos de carteira assinada, seguidos ou não.", "Cotista paga juro meio ponto menor. O app do FGTS mostra o tempo de cada emprego.", /cotista/i],
    ["fgts", "FGTS", "mcmv", "Reserva que a empresa deposita todo mês no seu nome: 8% do salário.", "Dá para usar na entrada, para abater a dívida a cada 2 anos ou para pagar parte das parcelas.", /^saldo de FGTS|^FGTS$|FGTS usado/i],
    ["fgtsfuturo", "FGTS Futuro", "mcmv", "Usar os próximos depósitos do FGTS para ajudar a pagar a parcela e aumentar o que você pode financiar.", "O risco: se perder o emprego, a parte coberta pelo FGTS passa a ser sua. Pergunte na Caixa se vale para a sua faixa."],
    ["casapaulista", "Casa Paulista (carta de crédito)", "mcmv", "Ajuda do governo do estado de São Paulo para a entrada, que soma com o Minha Casa, Minha Vida.", "Na capital chega a R$ 16 mil, para renda de até 3 salários mínimos e só em prédios credenciados. Pergunte no estande.", /casa paulista/i],
    ["his", "HIS e HMP", "mcmv", "Apartamentos que a prefeitura de São Paulo reserva para quem tem renda até um limite.", "Antes de comprar um, confira se sua renda se encaixa: a venda fora da regra dá multa e problema na escritura.", /\bHIS\b|\bHMP\b/],
    ["composicao", "Composição de renda", "mcmv", "Somar a renda de duas ou mais pessoas para financiar mais.", "Todos que somam renda assinam o contrato e viram donos e devedores."],
    ["dependente", "Dependente", "mcmv", "Pessoa que depende de você: filho, cônjuge ou outro reconhecido.", "Na simulação da Caixa, ter dependente aumenta o subsídio."],
    // Na planta
    ["naplanta", "Na planta", "planta", "Comprar um apartamento que ainda não foi construído ou está em obra.", "Costuma custar menos e a entrada é parcelada, mas você espera a obra, paga juros de obra e corre o risco de atraso."],
    ["associativo", "Crédito associativo", "planta", "Financiamento assinado com o banco ainda durante a obra. É o padrão do Minha Casa, Minha Vida na planta.", "O banco paga a construtora aos poucos. Você paga juros de obra até as chaves e o valor financiado não corrige pelo INCC.", /associativo/i],
    ["jurosobra", "Juros de obra", "planta", "Juros sobre o que o banco já liberou para a construtora durante a obra. Também chamados de taxa de evolução de obra.", "Começam baixos e crescem com a obra. Não abatem a sua dívida. Se a entrega atrasar além da tolerância, a cobrança é indevida.", /juros de obra|evolu[cç][aã]o de obra/i],
    ["incc", "INCC", "planta", "Índice que mede o custo da construção. Corrige as parcelas da construtora durante a obra.", "Com 6% ao ano, uma parcela de R$ 1.000 vira cerca de R$ 1.120 em dois anos.", /\bINCC\b/],
    ["ato", "Ato (sinal)", "planta", "O primeiro pagamento, no dia em que você assina com a construtora.", "Só pague depois de ler o contrato e com o crédito aprovado. Peça recibo em nome da construtora.", /^ato\b|ato \(|sinal ou ato/i],
    ["mensais", "Mensais", "planta", "Parcelas da entrada pagas à construtora todo mês até as chaves.", "Sobem com o INCC e se somam aos juros de obra: confira se os dois juntos cabem no mês.", /^mensais|parcelas mensais/i],
    ["intermediarias", "Intermediárias (balões)", "planta", "Parcelas maiores, em geral uma ou duas por ano, combinadas com o 13º ou as férias.", "São a causa mais comum de aperto. Marque cada uma na agenda.", /intermedi[aá]ria|bal[aã]o|bal[oõ]es/i],
    ["parcelachaves", "Parcela das chaves", "planta", "Valor maior cobrado na entrega do apartamento.", "Some a ela o dinheiro de piso, móveis e mudança, que caem no mesmo mês.", /parcela das chaves|^nas chaves|chaves \(R/i],
    ["poschaves", "Pós-chaves (pró-soluto)", "planta", "Parte da entrada que a construtora parcela para depois da entrega.", "Pesa junto com a parcela cheia do banco e costuma ter correção e juros próprios.", /p[oó]s-chaves|pr[oó]-soluto/i],
    ["repasse", "Repasse", "planta", "Momento em que o banco assume a sua dívida e paga a construtora.", "Quando o financiamento só sai nas chaves, seu crédito é analisado de novo: mantenha renda e nome em ordem até lá.", /repasse/i],
    ["tolerancia", "Prazo de tolerância", "planta", "Atraso de até 180 dias que a construtora pode ter sem pagar multa, se estiver no contrato.", "Passou disso, você pode desistir com tudo de volta ou receber 1% do valor pago por mês de atraso.", /toler[aâ]ncia/i],
    ["incorporacao", "Registro de incorporação", "planta", "Documento no cartório que autoriza a construtora a vender unidades na planta.", "Sem ele a venda é irregular. Peça o número e confira no cartório de imóveis.", /incorpora[cç][aã]o/i],
    ["memorial", "Memorial descritivo", "planta", "Lista do que será entregue: pisos, louças, metais, portas e acabamentos.", "Guarde uma cópia. É com ele que você cobra o que faltar na vistoria.", /memorial/i],
    ["afetacao", "Patrimônio de afetação", "planta", "Separa o dinheiro daquela obra das outras contas da construtora.", "Se a empresa quebrar, o dinheiro do prédio não paga outras dívidas. Prefira obras com ele.", /afeta[cç][aã]o/i],
    ["distrato", "Distrato", "planta", "Desistir da compra na planta. A construtora devolve parte do que você pagou.", "Pela lei, pode reter até 25% do valor pago, ou até 50% se houver patrimônio de afetação.", /distrato/i],
    ["habitese", "Habite-se", "planta", "Certificado da prefeitura que autoriza morar no prédio.", "Sem ele não há individualização da matrícula nem financiamento liberado.", /habite-se/i],
    ["instalacao", "Assembleia de instalação", "planta", "Primeira reunião do condomínio, que elege o síndico e aprova a taxa.", "A partir das chaves, o condomínio é seu. Antes disso, é da construtora."],
    // Custos
    ["itbi", "ITBI", "custos", "Imposto da prefeitura para passar o imóvel para o seu nome.", "Em São Paulo é 3%. No financiamento pelo programa, parte do valor paga 0,5%, e o primeiro imóvel barato pode ser isento.", /\bITBI\b/],
    ["registro", "Registro do imóvel", "custos", "Anotação no cartório que torna você dono de verdade.", "No primeiro imóvel financiado pelo SFH, você tem 50% de desconto. Peça pelo artigo 290 da Lei de Registros Públicos.", /^registro|cart[oó]rio \(|registro em cart/i],
    ["escritura", "Escritura", "custos", "Contrato feito em cartório de notas. No financiamento, o contrato do banco já vale como escritura.", "Por isso, quem financia não paga escritura, só o registro.", /escritura/i],
    ["corretagem", "Corretagem", "custos", "Comissão de quem intermediou a venda, em geral de 5% a 6%.", "Na planta, ela só pode ser cobrada de você se o contrato mostrar o valor separado do preço.", /corretagem/i],
    ["laudemio", "Laudêmio", "custos", "Taxa paga à União ou a outro dono do terreno em imóveis de marinha ou de aforamento.", "Comum no litoral e raro na capital. A matrícula mostra.", /laud[eê]mio/i],
    ["reserva", "Reserva de emergência", "custos", "Dinheiro para imprevistos, guardado fora da entrada.", "O ideal são de 3 a 6 meses dos seus gastos. Com financiamento, ela evita atraso e perda do imóvel.", /reserva de emerg|reserva que/i],
    // Documentos
    ["matricula", "Matrícula", "papel", "O histórico do imóvel no cartório: donos, dívidas, penhoras e tamanho.", "Peça uma certidão de até 30 dias. Quem vende precisa ser o dono que aparece nela.", /matr[ií]cula/i],
    ["onus", "Certidão de ônus", "papel", "Mostra se há dívida, penhora ou hipoteca presa ao imóvel.", "A certidão de inteiro teor da matrícula já costuma trazer tudo isso.", /[oô]nus/i],
    ["certidoes", "Certidões negativas", "papel", "Provas de que o vendedor não tem dívidas ou processos que possam tomar o imóvel.", "Peça as da Justiça, da Receita, da prefeitura e do trabalho.", /certid[oõ]es/i],
    ["averbacao", "Averbação", "papel", "Anotação de uma mudança na matrícula, como construção, casamento ou quitação.", "Área construída sem averbação complica o financiamento.", /averba/i],
    ["iptudef", "IPTU", "papel", "Imposto anual da prefeitura sobre o imóvel.", "Dívida de IPTU acompanha o imóvel, não o dono antigo. Peça a certidão negativa.", /\bIPTU\b/],
    ["espelho", "Espelho do IPTU", "papel", "Dados do imóvel na prefeitura: área construída, padrão e ano.", "Mostra se a área do anúncio bate com a oficial.", /espelho/i],
    // Imóvel
    ["areautil", "Área útil ou privativa", "imovel", "O espaço só seu, dentro do apartamento.", "Compare preços por ela. Área total soma garagem e áreas comuns.", /[aá]rea [uú]til|[aá]rea privativa/i],
    ["condominio", "Condomínio", "imovel", "Rateio mensal dos gastos do prédio: portaria, limpeza, água e elevador.", "Na planta o valor é só uma previsão. Prédio com muito lazer e poucos moradores sai caro.", /^condom[ií]nio/i],
    ["fundoreserva", "Fundo de reserva", "imovel", "Poupança do condomínio para emergências e obras.", "Prédio usado sem fundo pode cobrar taxa extra logo depois que você comprar.", /fundo de reserva/i],
    ["fipezap", "FipeZap", "imovel", "Índice que acompanha o preço pedido nos anúncios, por cidade.", "Preço pedido não é preço pago: o app mostra também o que foi declarado no ITBI.", /fipezap/i],
    ["m2", "Preço por m²", "imovel", "Preço dividido pela área. Permite comparar imóveis de tamanhos diferentes.", "Apartamento pequeno tem m² mais caro. Compare com outros do mesmo tamanho.", /por m²|R\$\/m²/i],
    ["vistoria", "Vistoria de entrega", "imovel", "Conferência do imóvel antes de aceitar as chaves.", "Teste tudo e escreva cada defeito no termo. O app tem a lista completa em Roteiro.", /vistoria/i],
    ["garantia", "Garantia da construtora", "imovel", "Prazo em que a construtora conserta defeitos: 5 anos para estrutura e prazos menores para acabamentos.", "Reclame por escrito assim que notar. Guarde o manual do proprietário.", /garantia/i],
    ["liquidez", "Liquidez", "imovel", "Facilidade de vender ou alugar o imóvel depois.", "Perto do metrô e com preço de entrada baixo, a procura costuma ser maior.", /liquidez/i],
    // Contrato
    ["arrependimento", "Direito de arrependimento", "direito", "Quem compra no estande ou fora da sede da construtora pode desistir em 7 dias, com tudo de volta.", "Vale inclusive para a corretagem. Mande carta registrada dentro do prazo.", /arrependimento/i],
    ["promessa", "Compromisso de compra e venda", "direito", "Contrato em que você promete comprar e o outro lado promete vender, com preço e prazos.", "Registre no cartório: protege você contra venda dupla.", /compromisso de compra|promessa de compra/i],
    ["quadroresumo", "Quadro-resumo", "direito", "Folha obrigatória no contrato da planta com preço, corretagem, juros, prazo e multas.", "Se faltar, a construtora tem 30 dias para corrigir. Depois, você pode rescindir.", /quadro-resumo/i],
    ["arras", "Arras", "direito", "O nome jurídico do sinal pago para garantir o negócio.", "Se você desistir sem motivo, perde. Se o vendedor desistir, devolve em dobro.", /\barras\b/i],
    ["vicio", "Vício oculto", "direito", "Defeito que não dava para ver na compra e aparece depois.", "O prazo para reclamar começa quando você descobre.", /v[ií]cio oculto/i],
    ["cdc", "Código de Defesa do Consumidor", "direito", "Lei que protege você na compra de construtora ou imobiliária.", "Cláusula abusiva pode ser anulada, mesmo assinada."],
    ["vendacasada", "Venda casada", "direito", "Obrigar você a contratar seguro, conta ou título para liberar o financiamento.", "É proibido. O banco pode dar desconto no juro, mas não pode exigir.", /venda casada/i]
  ].map(([id, nome, cat, oque, pratica, re]) => ({ id, nome, cat, oque, pratica, re }));

  const memoria = new Map();
  // Termo que explica um rótulo do app ("" se não houver).
  function achar(rotulo) {
    const t = String(rotulo || "");
    if (memoria.has(t)) return memoria.get(t);
    const r = T.find((x) => x.re && x.re.test(t)) || null;
    memoria.set(t, r);
    return r;
  }
  const porId = (id) => T.find((x) => x.id === id) || null;

  window.Glossario = { TERMOS: T, CATEGORIAS, achar, porId };
})();
