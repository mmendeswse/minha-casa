/* dados.js — regras, checklists e textos. Conferido em 24/12/2026. Regras mudam: confirme no banco. */
(function () {
  "use strict";
  const DATA_REVISAO = "24/12/2026";

  /* Faixas, tetos e juros de 2027: Resolução CCFGTS 1.171/2026 (Diário Oficial de 24/12/2026), vigência a partir de 04/01/2027.
     Mudou: teto das Faixas 1 e 2 (São Paulo: de R$ 275 mil para R$ 290 mil), juros da Faixa 3 até R$ 7.600 de renda
     (de 7,66% para 7% com FGTS; de 8,16% para 7,5% sem) e da Faixa 4 até R$ 11.600 (de 10% para 9%). */
  const REGRAS = {
    vigencia: "2027-01-04",
    faixas: [
      { id: "1", nome: "Faixa 1", rendaMax: 3200, teto: 290000, juros: "4% a 5,25% ao ano", subsidio: "Sim, até R$ 55 mil, conforme renda e cidade", tetoTxt: "R$ 225 mil a R$ 290 mil, conforme a cidade", renda: "até R$ 3.200" },
      { id: "2", nome: "Faixa 2", rendaMax: 5000, teto: 290000, juros: "4,75% a 7% ao ano", subsidio: "Sim, parcial, conforme renda e cidade", tetoTxt: "R$ 225 mil a R$ 290 mil, conforme a cidade", renda: "R$ 3.200,01 a R$ 5.000" },
      { id: "3", nome: "Faixa 3", rendaMax: 9600, teto: 400000, juros: "7% a 8,16% ao ano, conforme renda e FGTS", subsidio: "Não", tetoTxt: "R$ 400 mil", renda: "R$ 5.000,01 a R$ 9.600" },
      { id: "4", nome: "Faixa 4 (classe média)", rendaMax: 13000, teto: 600000, juros: "9% a 10% ao ano, conforme a renda", subsidio: "Não", tetoTxt: "R$ 600 mil", renda: "R$ 9.600,01 a R$ 13.000" }
    ],
    // [renda até, N/NE cotista, N/NE não cotista, demais cotista, demais não cotista] em % ao ano
    taxas: [
      [2160, 4.00, 4.50, 4.25, 4.75], [2850, 4.25, 4.75, 4.50, 5.00], [3200, 4.50, 5.00, 4.75, 5.25],
      [3500, 4.75, 5.25, 5.00, 5.50], [4000, 5.50, 6.00, 5.50, 6.00], [5000, 6.50, 7.00, 6.50, 7.00],
      [7600, 7.00, 7.50, 7.00, 7.50], [9600, 7.66, 8.16, 7.66, 8.16], [11600, 9.00, 9.00, 9.00, 9.00], [13000, 10.00, 10.00, 10.00, 10.00]
    ],
    taxaForaDoPrograma: 0.1119, // SBPE: Caixa a partir de ~10,92% a 11,19% a.a. + TR; outros bancos ~11,2% a 12,6% (nov/2026)
    trAnual: 0.02,              // TR acumulada em 12 meses até out/2026: ~2,0%
    cotaPrice: 0.70,            // SBPE na Caixa: até 80% no SAC e 70% na Price
    tetoSFH: 2250000,           // teto do SFH e do uso do FGTS desde out/2025
    prazoMax: 420,
    idadeMaisPrazoMeses: 966,
    limiteRenda: 0.30,
    cotaPadrao: 0.80,
    itbiPct: 0.03,
    itbiIsencao: 245527.77,
    incc: 0.0675 // INCC-M, 12 meses até out/2026 (FGV)
  };

  /* Cidade de São Paulo. ITBI: valores de 2026, reajustados pela Prefeitura todo mês de janeiro. */
  const SP = {
    itbi: { ano: 2026, aliquota: 0.03, reduzida: 0.005, limiteReduzida: 120968, tetoReduzida: 725808, isencaoAte: 245527.77 },
    salarioMinimo: 1621, // 2026
    casaPaulista: { rendaMaxSM: 3, valorCapital: 16000, minimo: 10000 },
    registroPct: 0.015   // estimativa: registro da compra e da garantia, sem o desconto de 50% do primeiro imóvel
  };

  // O que mudou nas regras: aparece no Início e no Minha Casa, Minha Vida.
  const NOVIDADES_REGRAS = [
    ["2026-12-24", "🏛️", "Minha Casa, Minha Vida mais barato em 2027", "A partir de 4 de janeiro, o teto das Faixas 1 e 2 em São Paulo vai a R$ 290 mil, e os juros caem para renda de R$ 5.000 a R$ 7.600 (7% com FGTS) e de R$ 9.600 a R$ 11.600 (9%). As contas do app já usam essas regras.", "res1171"],
    ["2026-12-24", "🧾", "Reforma tributária não cria imposto para quem compra", "Em 2027 a CBS começa a ser cobrada da construtora, não de você. Na planta, confira se o contrato prevê repassar mudança de imposto no preço.", "reforma2027"]
  ];

  const HIS = [
    ["HIS-1", "R$ 4.863", "R$ 276.102,20"],
    ["HIS-2", "R$ 9.726", "R$ 383.636,74"],
    ["HMP", "R$ 16.210", "R$ 537.672,71"]
  ];

  const F = {
    lei14620: ["Lei 14.620/2023 (Minha Casa, Minha Vida)", "https://www.planalto.gov.br/ccivil_03/_ato2023-2026/2023/lei/L14620.htm"],
    lei13786: ["Lei 13.786/2018 (distrato, prazo e quadro-resumo)", "https://planalto.gov.br/ccivil_03/_Ato2015-2018/2018/Lei/L13786.htm"],
    cidades: ["Ministério das Cidades: sobre o programa", "https://www.gov.br/cidades/pt-br/acesso-a-informacao/acoes-e-programas/habitacao/programa-minha-casa-minha-vida/sobre-o-minha-casa-minha-vida-1"],
    faq: ["Ministério das Cidades: perguntas frequentes", "https://www.gov.br/cidades/pt-br/composicao/ouvidoria/perguntas-frequentes/perguntas-frequentes"],
    portaria: ["Governo Federal: limites de renda (Portaria MCID 333)", "https://www.gov.br/secom/pt-br/acompanhe-a-secom/noticias/2026/04/nova-portaria-atualiza-limites-de-renda-bruta-familiar-admitidos-para-familias-atendidas-pelo-minha-casa-minha-vida"],
    caixaFaq: ["Caixa: documentos e etapas do financiamento", "https://www.caixa.gov.br/voce/habitacao/perguntas-frequentes-novos-financiamentos/Paginas/default.aspx"],
    res1171: ["Resolução CCFGTS 1.171/2026: regras de 2027 (Diário Oficial)", "https://www.in.gov.br/web/dou/-/resolucao-ccfgts-n-1.171-de-17-de-dezembro-de-2026-752649448"],
    res1171res: ["Atlas Público: resumo da Resolução CCFGTS 1.171", "https://atlaspublico.com.br/noticias/conselho-curador-do-fgts-muda-juros-e-limites-em-114949"],
    tetos2027: ["Portas: tetos por tamanho de cidade em 2027", "https://portas.com.br/noticias/minha-casa-minha-vida-novos-juros-tetos/"],
    reforma2027: ["Barbieri Advogados: reforma tributária e imóveis", "https://www.barbieriadvogados.com/reforma-tributaria-imoveis/"],
    itbiAliquota: ["Prefeitura de São Paulo: alíquotas do ITBI", "https://prefeitura.sp.gov.br/fazenda/w/servicos/itbi/2513"],
    itbiDados: ["Prefeitura de São Paulo: guias de ITBI pagas (dados abertos)", "https://prefeitura.sp.gov.br/web/fazenda/w/acesso_a_informacao/31501"],
    fipezap: ["FipeZap: preço médio dos anúncios", "https://www.fipe.org.br/pt-br/indices/fipezap/"],
    osm: ["OpenStreetMap: estações e endereços", "https://www.openstreetmap.org/copyright"],
    casaPaulista: ["Casa Paulista: Carta de Crédito Imobiliário (Correio da Manhã)", "https://www.correiodamanha.com.br/nacional/sao-paulo/estado-de-sao-paulo/2026/11/338841-feirao-casa-paulista-rs-23-milhoes-sao-liberados-para-compra-do-primeiro-imovel.html"],
    usado2026: ["ImobiBrasil: cota do imóvel usado em 2026 (blog privado)", "https://www.imobibrasil.com.br/blog/minha-casa-minha-vida-imovel-usado-regras/"],
    solteiro: ["Notícias Concursos: dependente aumenta o subsídio", "https://noticiasconcursos.com.br/veja-como-simular-valores-do-minha-casa-minha-vida-sem-sair-de-casa/"],
    jurosObra: ["Serasa: juros de obra", "https://www.serasa.com.br/credito/blog/juros-obra/"],
    juros: ["MaisHM: juros por faixa em 2026 (site privado)", "https://maishm.com.br/blog/juros-minha-casa-minha-vida/"],
    usado: ["ImobiBrasil: imóvel usado no programa (blog privado)", "https://www.imobibrasil.com.br/blog/minha-casa-minha-vida-imovel-usado-regras/"],
    itbi: ["Prefeitura de São Paulo: ITBI", "https://prefeitura.sp.gov.br/fazenda/w/servicos/itbi/2517"],
    his: ["HIS e HMP em São Paulo (site privado)", "https://www.financiecerto.com.br/aprenda/his-hmp-o-que-sao-quem-pode-comprar"],
    tema996: ["STJ, Tema 996: atraso no Minha Casa, Minha Vida (AASP)", "https://www.aasp.org.br/?p=40871"],
    sumula308: ["STJ, Súmula 308: hipoteca da construtora", "https://scon.stj.jus.br/SCON/sumstj/toc.jsp?sumula=308.num."],
    tema886: ["Condomínio começa com a posse (TJDFT, jurisprudência em temas)", "https://www.tjdft.jus.br/consultas/jurisprudencia/jurisprudencia-em-temas/jurisprudencia-em-detalhes/compra-e-venda-de-imovel-em-construcao/responsabilidade-pelo-pagamento-das-taxas-condominiais-e-impostos-relativos-a-imovel-novo-entrega-das-chaves"],
    mcmvVicios: ["CBIC: processos por vícios no MCMV", "https://cbic.org.br/?p=66014"],
    procon: ["Band: Procon-SP e atrasos de imóveis em 2025", "https://www.band.com.br/economia/atrasos-novos-imoveis-em-sp"],
    idec: ["Idec: problemas mais frequentes na compra na planta", "https://idec.org.br/consultas/dicas-e-direitos/planeja-comprar-imovel-na-planta"],
    recJud: ["InfoMoney: construção e recuperações judiciais", "https://www.infomoney.com.br/?p=2947183"],
    vistoriaCreci: ["Creci-ES: dicas para a vistoria na entrega das chaves", "https://crecies.gov.br/nove-dicas-para-a-vistoria-na-hora-da-entrega-das-chaves"],
    vistoriaRessalva: ["Itatiaia: o que verificar antes de receber as chaves", "https://www.itatiaia.com.br/economia/negocios/o-que-verificar-na-vistoria-antes-de-receber-as-chaves-do-apartamento/"],
    entregaLegitima: ["Migalhas: quando a entrega do imóvel é considerada feita", "https://www.migalhas.com.br/depeso/441671/comprou-um-imovel-saiba-quando-a-entrega-e-considerada-feita"],
    nbr14037: ["CREA-RS: manual do proprietário (ABNT NBR 14037)", "https://www.crea-rs.org.br/site/documentos/APRESENTACAO-GABRIEL_V06.pdf"],
    golpes: ["Castan: sinais de golpe imobiliário (blog privado)", "https://castan.com.br/blog/quero-vender-2/golpes-imobiliarios/"],
    bcTaxas: ["Banco Central: taxas de juros médias por modalidade e por banco", "https://www.bcb.gov.br/estatisticas/reporttxjuros"],
    stjTema27: ["STJ, REsp 1.061.530 (Tema 27): revisão de juros só com abuso demonstrado", "https://processo.stj.jus.br/repetitivos/temas_repetitivos/pesquisa.jsp?novaConsulta=true&tipo_pesquisa=T&cod_tema_inicial=27&cod_tema_final=27"],
    stjMedia: ["STJ (3ª Turma, 2023): juros acima da média, por si só, não são abusivos", "https://www.stj.jus.br/sites/portalp/Paginas/Comunicacao/Noticias/2023/24032023-Para-Terceira-Turma--contrato-de-mutuo-com-juros-acima-de-niveis-predefinidos--por-si-so--nao-e-abusivo.aspx"],
    sumula565: ["STJ, Súmula 565: TAC e TEC só em contratos anteriores a 30/04/2008", "https://scon.stj.jus.br/SCON/sumstj/toc.jsp?sumula=565.num."],
    dpesp139: ["Defensoria Pública de SP, Tese 139: a taxa média do BC como parâmetro", "https://defensoria.sp.def.br/documents/20122/4965780/TS_139_CVL_11oENC_2021.pdf/1bf69e5e-d0b7-c9a2-1344-4db43e0aebcd?version=1.0&t=1700851646893null"],
    dpespCalc: ["Defensoria Pública de SP: calculadora de juros", "https://online.defensoria.sp.def.br/calculadora/"],
    dpersCalc: ["Defensoria Pública do RS: calculadora de juros abusivos", "https://calculadorajuros.defensoria.rs.def.br/"],
    cmn3517: ["Banco Central: Resolução CMN 3.517/2007 (CET)", "https://www.bcb.gov.br/estabilidadefinanceira/buscanormas"],
    bcCalc: ["Banco Central: Calculadora do Cidadão (TR e juros)", "https://www3.bcb.gov.br/CALCIDADAO/"],
    fgts: ["FGTS: uso na moradia própria", "https://www.fgts.gov.br/"],
    incc: ["Brasil61: INCC-M de outubro de 2026 (FGV)", "https://brasil61.com/n/custo-da-construcao-sobe-0-35-em-outubro-aponta-fgv-bras2617395"],
    tr: ["Valor Final: TR acumulada em 12 meses", "https://valorfinal.com.br/tr-hoje"],
    sbpe: ["Larya: taxas dos bancos em 2026 (site privado)", "https://larya.com.br/blog/qual-banco-tem-a-menor-taxa-para-financiamento-imobiliario-em-2026/"],
    caixaSbpe: ["Plaza: taxas e cota da Caixa (site privado)", "https://plazaimoveis.com.br/artigo/8200/taxas-de-juros-do-financiamento-imobiliario-da-caixa-hoje"],
    sfh: ["Agência Brasil: teto do SFH e do MCMV", "https://agenciabrasil.ebc.com.br/economia/noticia/2025-11/conselho-do-fgts-eleva-teto-de-imoveis-do-minha-casa-minha-vida"],
    mcmv2026: ["Mix Vale: faixas e tetos do MCMV em 2026", "https://www.mixvale.com.br/2026/11/20/minha-casa-minha-vida-2026-faixas-de-renda-e-tetos-de-imovel"],
    mip: ["Viva: seguro habitacional e idade", "https://viva.com.br/dinheiro/seguro-habitacional-entenda-o-impacto-da-idade-no-valor-final.html"],
    registrato: ["Banco Central: Registrato", "https://www.bcb.gov.br/meubc/registrato"],
    lei9514: ["Lei 9.514/1997 (alienação fiduciária)", "https://www.planalto.gov.br/ccivil_03/leis/l9514.htm"],
    lei6015: ["Lei 6.015/1973, art. 290 (desconto no cartório)", "https://www.planalto.gov.br/ccivil_03/leis/l6015compilada.htm"],
    lei13097: ["Lei 13.097/2015 (concentração na matrícula)", "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13097.htm"],
    cc: ["Código Civil (arts. 618, 1.245 e 1.647)", "https://www.planalto.gov.br/ccivil_03/leis/2002/l10406compilada.htm"],
    cdc: ["Código de Defesa do Consumidor (art. 26)", "https://www.planalto.gov.br/ccivil_03/leis/l8078compilado.htm"],
    crecipb: ["Creci-PB: golpes recorrentes", "https://creci-pb.gov.br/creci-pb-alerta-para-golpes-recorrentes-no-mercado-imobiliario-paraibano/"]
  };

  const LINKS = [
    ["Caixa: habitação e simulador", "https://www.caixa.gov.br/voce/habitacao/"],
    ["FGTS: extrato e regras", "https://www.fgts.gov.br/"],
    ["Prefeitura de São Paulo: ITBI e certidões", "https://prefeitura.sp.gov.br/web/fazenda"],
    ["Creci-SP: conferir corretor e imobiliária", "https://www.crecisp.gov.br/"],
    ["RI Digital: matrícula do imóvel", "https://ridigital.org.br/"],
    ["Registrato (Banco Central): suas dívidas", "https://www.bcb.gov.br/meubc/registrato"],
    ["Tribunal de Justiça de SP: processos", "https://www.tjsp.jus.br/"],
    ["Consumidor.gov.br: reclamações", "https://www.consumidor.gov.br/"],
    ["Reclame Aqui", "https://www.reclameaqui.com.br/"]
  ];

  // Checklist do imóvel. Filtro: palavras separadas por espaço = "ou"; "&" exige os dois grupos; vazio = todos.
  // Cada item: [id, texto, como verificar, tipos, crítico]
  const CHECKLIST = [
    ["💰 Meu bolso", [
      ["b1", "Simulação feita por você no banco", "Valor aprovado, prazo, juros, CET, primeira e última parcela", "", 1],
      ["b2", "Parcela cabe no orçamento", "Banco, condomínio, IPTU, contas da casa e manutenção", "", 1],
      ["b3", "Reserva de emergência separada", "Sugestão: 6 meses de despesas, fora a entrada", ""],
      ["b4", "Custos de compra reservados", "ITBI, cartório, avaliação, mudança, móveis e reparos", ""],
      ["b5", "Plano para perda de renda", "Leia a cobertura do seguro e tenha reserva", ""]
    ]],
    ["🤝 Vendedor, corretor e empresa", [
      ["v1", "CRECI do corretor e da imobiliária ativo", "Consulte no Creci do estado", "", 1],
      ["v2", "Vendedor é o dono que está na matrícula", "Compare nome e CPF ou CNPJ; procuração exige confirmação no cartório", "", 1],
      ["v3", "Certidões do vendedor", "Cível, fiscal, trabalhista e protestos", "usado", 1],
      ["v4", "Construtora pesquisada", "CNPJ, processos, reclamações e obras já entregues", "novo planta"],
      ["v5", "Pagamentos em nome correto", "Titular da conta igual ao dono ou ao CNPJ do contrato", "", 1]
    ]],
    ["📜 Documentação do imóvel", [
      ["d1", "Matrícula atualizada (inteiro teor)", "Cartório de Registro de Imóveis ou RI Digital", "", 1],
      ["d2", "Sem hipoteca, penhora, usufruto ou outro ônus", "Certidão de ônus reais e ações", "", 1],
      ["d3", "Construção averbada e igual à matrícula", "Área construída, cômodos e ampliações regularizados", "usado novo", 1],
      ["d4", "Habite-se ou regularidade na prefeitura", "Peça o documento; obra irregular pode travar o financiamento", "usado novo", 1],
      ["d5", "IPTU sem dívidas", "Certidão negativa na prefeitura; dívida acompanha o imóvel", "usado"],
      ["d6", "Condomínio sem dívidas", "Declaração do síndico; dívida acompanha o apartamento", "apto&usado novo", 1],
      ["d7", "Contas de água e luz em dia", "Peça os comprovantes recentes", "usado"],
      ["d8", "Terreno regular e urbano", "Sem invasão, área de risco ou loteamento irregular", "casa", 1]
    ]],
    ["🏗️ Empreendimento e obra", [
      ["e1", "Registro de incorporação na matrícula", "O número e o cartório devem aparecer no anúncio e no contrato", "planta", 1],
      ["e2", "Patrimônio de afetação", "Confira a averbação; ele altera as regras do distrato", "planta"],
      ["e3", "Hipoteca da obra e regra de liberação", "Peça por escrito como sua unidade será liberada", "planta", 1],
      ["e4", "Alvará e projeto aprovados", "Compare com o que está sendo vendido", "planta", 1],
      ["e5", "Memorial descritivo", "Materiais, pisos, pontos de instalação e itens entregues", "planta novo", 1],
      ["e6", "Andamento da obra", "Visite o local e compare com o cronograma", "planta"],
      ["e7", "Data de entrega e tolerância", "Data certa e até 180 dias destacados no contrato", "planta", 1],
      ["e8", "Categoria HIS ou HMP (São Paulo)", "Peça por escrito; há limite de renda, preço, revenda e aluguel", "planta novo"]
    ]],
    ["🏡 Casa: estrutura e terreno", [
      ["c1", "Telhado, calhas e forro", "Goteiras, manchas, madeira com cupim", "casa", 1],
      ["c2", "Rachaduras e recalque", "Fissuras inclinadas, piso afundado, portas travando", "casa", 1],
      ["c3", "Umidade e infiltração", "Rodapés, paredes de divisa, cheiro de mofo", "casa", 1],
      ["c4", "Esgoto, fossa e drenagem", "Ligação na rede, caixas de inspeção e histórico de alagamento", "casa", 1],
      ["c5", "Muros, divisas e vizinhos", "Medidas do terreno e construções sobre a divisa", "casa"],
      ["c6", "Risco da região", "Enchente, deslizamento e área de proteção; consulte a Defesa Civil", "casa", 1]
    ]],
    ["🏢 Apartamento e condomínio", [
      ["a1", "Unidade, andar e final no contrato", "Torre, número e posição", "apto", 1],
      ["a2", "Condomínio: valor e obras previstas", "Peça boletos, atas e convenção", "apto", 1],
      ["a3", "Vaga de garagem", "Existe, está na matrícula e quanto custa", "apto"],
      ["a4", "Elevadores, áreas comuns e fachada", "Conservação, vistoria e fundo de reserva", "apto&usado novo"],
      ["a5", "Varanda ou terraço", "Existe na sua unidade, é coberto e está no preço", "apto"]
    ]],
    ["🔦 Vistoria e localização", [
      ["l1", "Elétrica", "Quadro, disjuntores, tomadas, chuveiro e aterramento", "usado novo", 1],
      ["l2", "Hidráulica", "Torneiras, descargas, ralos, pressão e registro", "usado novo", 1],
      ["l3", "Metragem e planta", "Meça os cômodos e teste se os móveis cabem", ""],
      ["l4", "Sol e ventilação", "Janelas em todos os ambientes e posição solar", ""],
      ["l5", "Barulho e segurança", "Visite de manhã, à tarde e à noite", ""],
      ["l6", "Transporte e serviços", "Tempo até o trabalho, mercado, saúde e escola", ""],
      ["l7", "Vistoria com profissional", "Engenheiro ou arquiteto: antes de assinar (pronto) ou na entrega das chaves (planta)", "", 1]
    ]]
  ];

  // Documentos. quando: comprador, fgts, casado, vendedorPF, vendedorPJ, imovel, planta, assinatura
  const DOCUMENTOS = [
    ["🙋 Comprador", "comprador", [
      ["c1", "Documento oficial com foto"], ["c2", "CPF regular"], ["c3", "Comprovante de renda atualizado"],
      ["c4", "Comprovante de residência recente"], ["c5", "Comprovante de estado civil"],
      ["c6", "Declaração do Imposto de Renda e recibo, ou comprovação de isenção"], ["c7", "Extratos bancários, se o banco pedir"],
      ["c8", "Documentos de quem vai somar renda ou do cônjuge"]
    ]],
    ["💼 Se usar FGTS", "fgts", [["f1", "Carteira de trabalho"], ["f2", "Extrato do FGTS"], ["f3", "Declaração do Imposto de Renda e recibo"]]],
    ["👤 Vendedor pessoa física", "vendedorPF", [
      ["s1", "Documento com foto e CPF"], ["s2", "Comprovante de residência"], ["s3", "Estado civil e pacto antenupcial, se houver"],
      ["s4", "Certidões cíveis, fiscais, trabalhistas e de protesto"], ["s5", "Procuração pública atualizada, se alguém assinar por ele"]
    ]],
    ["🏢 Construtora ou vendedor empresa", "vendedorPJ", [
      ["j1", "Cartão CNPJ e contrato social"], ["j2", "Certidão da Junta Comercial e poderes de quem assina"],
      ["j3", "Certidões negativas (federal, estadual, municipal, trabalhista, FGTS)"], ["j4", "Certidões de processos"]
    ]],
    ["🏠 Imóvel", "imovel", [
      ["i1", "Certidão de inteiro teor da matrícula"], ["i2", "Certidão de ônus reais, se necessário"], ["i3", "IPTU e certidão negativa de débitos"],
      ["i4", "Habite-se ou regularidade da construção"], ["i5", "Declaração de quitação do condomínio"]
    ]],
    ["📐 Imóvel na planta", "planta", [
      ["p0", "Matrícula atualizada do terreno"], ["p1", "Memorial de incorporação registrado"], ["p2", "Alvarás de aprovação e execução"], ["p3", "Memorial descritivo"],
      ["p4", "Planta da unidade e do andar, com o norte"], ["p5", "Comprovação de patrimônio de afetação"], ["p6", "Tabela de preços e fluxo de pagamento assinados"]
    ]],
    ["✍️ Assinatura e depois", "assinatura", [
      ["x1", "Minuta do contrato lida antes de assinar"], ["x2", "Contrato assinado com todos os anexos"], ["x3", "Guia e comprovante do ITBI"],
      ["x4", "Matrícula registrada em seu nome"], ["x5", "Boletos e comprovantes de pagamento"], ["x6", "Termo de vistoria e entrega das chaves"], ["x7", "Manual do proprietário e garantias"]
    ]]
  ];

  const CONTRATO = [
    ["📋 Quadro-resumo (imóvel na planta)", "Obrigatório no início do contrato. Se faltar item, há 30 dias para corrigir; sem correção, o comprador pode rescindir.", [
      ["q1", "Preço total do imóvel"], ["q2", "Entrada: valor, forma de pagamento e percentual"], ["q3", "Corretagem: valor, condições e quem recebe"],
      ["q4", "Parcelas com valores e vencimentos"], ["q5", "Índices de correção e período de cada um"], ["q6", "Distrato: penalidades e prazos de devolução em negrito, com sua assinatura específica"],
      ["q7", "Juros, período de incidência e sistema de amortização"], ["q8", "Direito de arrependimento de 7 dias (venda em estande ou fora da sede)"],
      ["q9", "Prazo para quitar depois do habite-se"], ["q10", "Ônus sobre o imóvel, como a garantia do financiamento da obra"],
      ["q11", "Registro da incorporação, matrícula e cartório"], ["q12", "Data final do habite-se e efeitos do atraso"]
    ]],
    ["📑 Cláusulas em qualquer compra", "Peça tudo por escrito antes de pagar.", [
      ["k1", "Identificação completa de comprador e vendedor"], ["k2", "Descrição do imóvel igual à matrícula"], ["k3", "Preço, sinal, FGTS, financiamento e datas"],
      ["k4", "O que acontece se o banco negar ou liberar menos"], ["k5", "Natureza do sinal e regra de devolução"], ["k6", "Prazo e condições para entregar as chaves"],
      ["k7", "Quem paga dívidas anteriores, ITBI, cartório e corretagem"], ["k8", "Multas iguais para os dois lados"], ["k9", "Lista de móveis e itens que ficam no imóvel"],
      ["k10", "Estado de conservação e defeitos já conhecidos"], ["k11", "Promessas do corretor ou vendedor incluídas em anexo"]
    ]]
  ];

  const ALERTAS_CONTRATO = [
    "Condomínio, IPTU ou juros de obra cobrados antes da entrega das chaves ou depois do prazo",
    "Sem patrimônio de afetação ou sem regra para liberar a hipoteca da sua unidade",
    "Cláusula que manda você perder tudo o que pagou",
    "Espaços em branco, páginas sem rubrica ou anexos que não foram entregues",
    "Prazo de entrega vago ou ligado apenas à liberação do financiamento",
    "Taxas de assessoria não explicadas ou venda casada",
    "Corretagem fora do quadro-resumo ou paga a pessoa não identificada",
    "Renúncia ao direito de arrependimento ou a reclamar de defeitos",
    "Pressa para assinar sem tempo de ler em casa"
  ];

  const LEIS_UTEIS = [
    ["⏰ Atraso na obra", "A tolerância é de até 180 dias, se destacada. Depois disso você pode cancelar e receber o que pagou mais a multa, em até 60 dias, ou manter o contrato e receber 1% do valor pago por mês de atraso."],
    ["↩️ Distrato por sua iniciativa", "Pode haver retenção da corretagem e de até 25% do que foi pago; com patrimônio de afetação, até 50%. Se a unidade já esteve à sua disposição, também podem ser descontados impostos, condomínio, fruição de 0,5% sobre o valor atualizado do contrato (proporcional ao período) e encargos previstos."],
    ["💸 Devolução no distrato", "Com patrimônio de afetação, até 30 dias após o habite-se. Sem ele, após 180 dias do distrato. Se a unidade for revendida antes, até 30 dias da revenda."],
    ["🔙 Arrependimento (7 dias)", "Compra em estande ou fora da sede: 7 dias, com carta registrada com aviso de recebimento. Devolve tudo, inclusive a corretagem."],
    ["🏗️ Juros de obra (programa habitacional)", "Pelo Tema 996 do STJ, o prazo conta do contrato com a construtora e não podem ser cobrados juros de obra depois do prazo de entrega, já contada a tolerância de 180 dias. No atraso, o prejuízo é presumido: indenização no valor de um aluguel por mês até a entrega."],
    ["🏢 Condomínio e IPTU antes das chaves", "A obrigação de pagar condomínio começa quando você recebe a posse do imóvel (STJ, Tema 886). Antes disso, a construtora paga. Recusar as chaves sem motivo não livra você."],
    ["🔓 Hipoteca da construtora", "A hipoteca que a construtora fez com o banco não vale contra você em contrato do SFH (STJ, Súmula 308). Exija o termo de liberação ao quitar."],
    ["🖋️ Registro", "A propriedade só passa para o seu nome com o registro na matrícula. Contrato guardado na gaveta não basta."],
    ["🪙 Sinal", "O contrato deve dizer o que acontece com o sinal se uma das partes desistir. Não pague sem documento assinado."]
  ];


  // Pesquisas antes de comprar. Cada item: [id, emoji, o que fazer, por quê / como, essencial]
  const PESQUISA = [
    ["💰", "Seu dinheiro e seu crédito", [
      ["p1", "📊", "Consulte suas dívidas no Registrato", "Gratuito, no site do Banco Central. Mostra empréstimos, cartões e chaves PIX no seu CPF: o banco vê o mesmo.", 1],
      ["p2", "🧾", "Nome limpo e score conferidos", "Restrição no CPF costuma barrar o crédito. Negocie dívidas antes de pedir o financiamento.", 1],
      ["p3", "🧮", "Comprometimento real da renda", "Parcela + condomínio + IPTU + contas novas. Tente ficar abaixo de 30% da renda líquida, não só da bruta.", 1],
      ["p4", "🛟", "Reserva de emergência fora da entrada", "Sugestão: 6 meses de despesas. Sem reserva, um imprevisto vira atraso e juros de mora.", 0],
      ["p5", "🏷️", "Custos extras somados (cerca de 4% a 6% do preço)", "ITBI, escritura, registro, avaliação do banco, mudança, móveis e pequenos reparos.", 1]
    ]],
    ["🏦", "Banco e financiamento", [
      ["p6", "⚖️", "Simulação em pelo menos 3 bancos", "Compare pelo CET (Custo Efetivo Total), não só pela taxa de juros. Peça a simulação por escrito.", 1],
      ["p7", "🛡️", "Seguros MIP e DFI: compare e escolha", "São obrigatórios, mas você pode escolher a seguradora (Súmula 473 do STJ). Exigir a do banco é venda casada.", 1],
      ["p8", "📉", "SAC x Price decidido com números", "SAC começa mais caro e paga menos juros no total. Price tem parcela fixa e custa mais no fim.", 0],
      ["p9", "🔁", "Saiba que existe portabilidade", "Depois de assinar você pode levar a dívida para outro banco com juros menores. O banco não cobra tarifa; pode haver custo de cartório.", 0],
      ["p10", "⏳", "Crédito aprovado ANTES do sinal", "Peça a carta de crédito ou aprovação. Se pagar sinal antes, o contrato deve prever devolução se o banco negar.", 1],
      ["p11", "🏠", "Entenda a alienação fiduciária", "O imóvel fica em garantia do banco até quitar. Com atraso e notificação sem pagamento em 15 dias, o banco pode ficar com o imóvel e levá-lo a leilão sem ação judicial (Lei 9.514/1997).", 1]
    ]],
    ["📜", "Documentos e vendedor", [
      ["p12", "📄", "Matrícula atualizada (até 30 dias)", "Mostra dono, área, dívidas e ônus. Pela Lei 13.097/2015 o que vale contra você precisa estar na matrícula: leia tudo.", 1],
      ["p13", "👤", "Vendedor = dono da matrícula", "Confira nome e CPF/CNPJ. Se o vendedor for casado, o cônjuge também assina (art. 1.647 do Código Civil).", 1],
      ["p14", "🔍", "Certidões do vendedor (cível, trabalhista, protesto, federal)", "Dívidas e processos podem levar à anulação da venda por fraude contra credores.", 1],
      ["p15", "⚰️", "Imóvel de herança (inventário) ou divórcio", "Sem inventário ou partilha concluídos não há como registrar. Exija formal de partilha ou alvará judicial.", 1],
      ["p16", "🔨", "Imóvel de leilão ou ocupado", "Pode ter morador, dívidas de IPTU e condomínio e processo para desocupar. Leia o edital inteiro antes de dar lance.", 0],
      ["p17", "🏢", "Construtora pesquisada a fundo", "CNPJ, processos no Tribunal de Justiça, Reclame Aqui, Consumidor.gov e visita a obras já entregues.", 1]
    ]],
    ["🏗️", "Imóvel e região", [
      ["p18", "🏷️", "Preço comparado com a região", "Veja 5 a 10 anúncios parecidos e o valor venal no IPTU. O banco só financia sobre o menor valor entre preço e avaliação.", 1],
      ["p19", "🗺️", "Zoneamento e planos da prefeitura", "Obras, viadutos, prédios previstos ou área de proteção podem mudar o bairro. Consulte o mapa da prefeitura.", 0],
      ["p20", "🌧️", "Risco de enchente e deslizamento", "Pergunte a vizinhos, veja notícias e consulte a Defesa Civil. Visite em dia de chuva se puder.", 1],
      ["p21", "🕐", "Visitas em horários diferentes", "Manhã, noite e fim de semana: barulho, trânsito, iluminação e segurança mudam muito.", 0],
      ["p22", "👷", "Vistoria com engenheiro ou arquiteto", "Custa pouco perto de um problema de estrutura, telhado ou infiltração. Peça laudo por escrito.", 1],
      ["p23", "🧾", "Condomínio: atas, boletos e obras previstas", "Ata de assembleia mostra brigas, inadimplência e taxas extras que vêm por aí.", 0]
    ]],
    ["⚖️", "Regras legais que protegem você", [
      ["p24", "✍️", "Contrato registrado no cartório", "Só é dono quem registra (art. 1.245 do Código Civil). Contrato de gaveta não protege.", 1],
      ["p25", "💸", "ITBI calculado sobre o valor da compra", "Pelo STJ (Tema 1.113), vale o valor declarado da compra; a prefeitura não pode impor um valor de referência maior sem processo.", 0],
      ["p26", "🎟️", "Desconto de cartório no 1º imóvel", "Financiamento pelo SFH na primeira aquisição tem 50% de desconto em escritura e registro (Lei 6.015/1973, art. 290). Peça.", 0],
      ["p27", "🔧", "Garantias contra defeitos", "Defeito aparente: 90 dias para reclamar; oculto: 90 dias depois de descoberto (CDC, art. 26). Solidez e segurança: a construtora responde por 5 anos (Código Civil, art. 618).", 0],
      ["p28", "🚫", "Corretagem só com contrato claro", "Pode ser cobrada do comprador se estiver destacada antes da compra (STJ, Tema 938). Taxa SATI de assessoria é abusiva.", 0]
    ]]
  ];


  // Roteiro para investigar a construtora. Cada item: [id, emoji, o que verificar, como / por quê, essencial]
  const CONSTRUTORA_ROTEIRO = [
    ["r1", "🪪", "CNPJ ativo e tempo de mercado", "Consulte o CNPJ na Receita: situação ativa, data de abertura e endereço real. Empresa nova com obra grande pede mais cuidado.", 1],
    ["r5", "🏘️", "Obras entregues e moradores", "Visite um prédio já entregue e converse com moradores e síndico: prazo, acabamento e assistência técnica.", 1],
    ["r7", "📜", "Registro de incorporação e patrimônio de afetação", "Confira na matrícula do terreno. Patrimônio de afetação separa o dinheiro da sua obra das dívidas da empresa.", 1],
    ["r8", "🏦", "Obra financiada por banco", "Se a Caixa ou outro banco financia a obra (plano associativo), ela passou por análise técnica e de risco: ponto positivo.", 0],
    ["r9", "🏅", "Certificações (PBQP-H, ISO 9001)", "O PBQP-H é exigido para obras do programa habitacional. Peça o certificado e confira a validade.", 0],
    ["r10", "🌐", "Site, domínio e redes sociais", "Domínio com poucos meses, sem CNPJ e endereço no site ou só WhatsApp são sinais de alerta.", 0],
    ["r11", "👷", "Engenheiro responsável (CREA) e alvará", "O nome do responsável técnico e o número do alvará devem estar na placa da obra.", 0]
  ];


  // Seguros e taxas no método do banco. Valores de referência (estimativa): troque pelos da sua simulação.
  // MIP: % ao mês sobre o saldo devedor, pela idade do mais velho. DFI: % ao mês sobre o valor do imóvel.
  const SEGUROS = {
    // Até 30 anos: tabela publicada de seguradora do mercado (0,0229% e 0,0293%); faixas seguintes estimadas pela mesma curva.
    mip: [[25, 0.0229], [30, 0.0293], [35, 0.037], [40, 0.050], [45, 0.070], [50, 0.100], [55, 0.150], [60, 0.230], [65, 0.350], [80, 0.500]],
    dfi: 0.0075,
    taxaAdm: 0
  };

  // Tudo que é preciso para usar o Minha Casa, Minha Vida. [emoji, título, detalhe]
  const MCMV_REQUISITOS = [
    ["👤", "Quem pode", [
      ["🎂", "Maior de 18 anos ou emancipado", "Brasileiro ou estrangeiro com residência permanente."],
      ["💵", "Renda familiar bruta até R$ 13.000", "Soma de quem vai morar e compor renda. A faixa define juros, subsídio e teto do imóvel."],
      ["🙋", "Quem compra sozinho também pode", "Solteiro e sem dependentes participa normalmente, mas o subsídio das Faixas 1 e 2 costuma ser menor. No simulador da Caixa, responda \"não\" para \"mais de um comprador ou dependente\" para ver o valor certo."],
      ["🏠", "Não ter imóvel residencial", "Nem como dono, promitente comprador ou cessionário, em qualquer lugar do país (há exceções, como fração de herança)."],
      ["🏦", "Não ter financiamento habitacional ativo", "Nem pelo SFH nem com FGTS, em nenhuma cidade."],
      ["🎁", "Não ter recebido benefício habitacional federal", "Subsídio ou desconto anterior impede, salvo exceções da lei."],
      ["🪪", "CPF regular e sem restrição", "Restrição no nome costuma barrar a análise de crédito nas linhas financiadas."]
    ]],
    ["🏡", "O imóvel", [
      ["📏", "Preço dentro do teto da faixa", "O banco considera o menor valor entre preço de compra e avaliação."],
      ["🏙️", "Residencial urbano e para morar", "Rural tem linha própria. Alugar ou revender fora das regras pode levar à retomada."],
      ["📜", "Documentação regular", "Matrícula atualizada, habite-se ou construção averbada, sem ônus impeditivos."],
      ["👷", "Aprovado na vistoria de engenharia do banco", "O engenheiro avalia valor, estado e se a construção está regular."],
      ["🏗️", "Na planta: obra aprovada pelo banco", "Empreendimento com registro de incorporação e enquadrado no programa. Você assina com o banco durante a obra e paga juros de obra até as chaves."],
      ["🔁", "Usado também entra", "Nas Faixas 1 a 3 vale a cota comum do programa, segundo a norma de 2026; na Faixa 4, até 60% no Sul e Sudeste. Algumas fontes ainda citam limite menor: confirme na simulação do banco."]
    ]],
    ["💰", "Dinheiro e cálculo", [
      ["🧮", "Parcela de até 30% da renda bruta", "A 1ª parcela, já com seguros MIP, DFI e taxas, precisa caber nesse limite."],
      ["📐", "Cota de financiamento", "O banco financia uma parte (em geral até 80%). Fora do programa, na Caixa: até 80% no SAC e 70% na Price. O resto vem de entrada, FGTS e subsídio."],
      ["⏳", "Prazo de até 420 meses", "Idade do mais velho + prazo não podem passar de 80 anos e 6 meses."],
      ["🛡️", "Seguros obrigatórios MIP e DFI", "MIP cobre morte e invalidez (sobre o saldo); DFI cobre danos ao imóvel (sobre o valor do imóvel)."],
      ["🧾", "Custos fora do financiamento", "ITBI, registro e avaliação. Peça a redução de emolumentos do primeiro imóvel e as isenções do programa."],
      ["🎟️", "Casa Paulista (Estado de São Paulo)", "Carta de crédito de até R$ 16 mil na capital, sem devolver, para renda de até 3 salários mínimos em empreendimentos credenciados. Soma com o subsídio federal e o FGTS. Pergunte à construtora se a obra participa."]
    ]],
    ["📑", "Como entrar", [
      ["📋", "Faixa 1 subsidiada: cadastro na prefeitura", "Inscrição no CadÚnico e no cadastro habitacional; a prefeitura indica as famílias."],
      ["🏦", "Linhas financiadas: direto no banco", "Simule na Caixa ou em banco habilitado, envie documentos e faça a análise de crédito."],
      ["📄", "Comprovação de renda", "Formal: holerites. Informal: extratos, declaração de imposto de renda ou DECORE feita por contador."],
      ["💼", "Para usar o FGTS", "3 anos de trabalho com FGTS (somando empregos) e não ter imóvel na cidade onde mora ou trabalha."],
      ["🚫", "Não pague para se inscrever", "A inscrição é gratuita. Cobrança para \"furar a fila\" é golpe."]
    ]]
  ];

  const MCMV_PASSOS = [
    ["🧮", "Simule", "No site da Caixa ou do banco, com renda bruta, idade e valor do imóvel."],
    ["📂", "Separe documentos", "Seus, de quem compõe renda e, depois, do imóvel e do vendedor."],
    ["✅", "Aprove o crédito", "O banco informa valor máximo, prazo, taxa e subsídio. A aprovação tem validade: confirme o prazo."],
    ["🏡", "Escolha o imóvel", "Dentro do teto da faixa e do valor aprovado."],
    ["👷", "Avaliação de engenharia", "Vistoria do banco. Cobra-se uma tarifa (pode ser incorporada ou paga à parte)."],
    ["⚖️", "Análise jurídica", "Documentos do imóvel e do vendedor."],
    ["✍️", "Assinatura do contrato", "Leia a minuta antes: taxa, CET, seguros, prazo e sistema."],
    ["🏛️", "ITBI e registro", "Pague o ITBI e registre o contrato no cartório."],
    ["💸", "Liberação ao vendedor", "Depois do registro o banco paga o vendedor ou a construtora."],
    ["🔑", "Chaves", "Vistorie e anote defeitos por escrito."]
  ];

  // Usos do FGTS na moradia própria.
  const FGTS_USOS = [
    ["🏠", "Entrada ou parte do preço", "Na compra do imóvel residencial urbano, junto com o financiamento."],
    ["📉", "Amortizar ou quitar o saldo", "A cada 2 anos. Você escolhe reduzir o prazo ou a parcela."],
    ["🧾", "Pagar parte das prestações", "Até 80% do valor de 12 prestações seguidas."],
    ["⚠️", "Condições", "3 anos de trabalho com FGTS, não ter imóvel na cidade de residência ou trabalho, não ter financiamento ativo no SFH em qualquer lugar do país e imóvel de até R$ 2,25 milhões (teto do SFH)."]
  ];


  /* Problemas mais comuns em processos e reclamações contra construtoras (pesquisa de 30/11/2026).
     [id, emoji, nome, peso 1-3, por que acontece, sinais antes de comprar, como se proteger, o que a lei diz, termos de busca, palavras para classificar fatos] */
  const PROBLEMAS = [
    ["atraso", "⏰", "Atraso na entrega", 3,
      "É o principal motivo de processos. Vem de caixa apertado, vendas abaixo do previsto, obra começada antes de vender o suficiente e falta de mão de obra.",
      "Obras anteriores entregues depois do prazo; cronograma que não bate com a obra; prazo ligado à \"liberação do financiamento\".",
      "Visite a obra e compare com o cronograma. Exija data certa no contrato e tolerância de no máximo 180 dias.",
      "Passados 180 dias de tolerância: rescisão com devolução integral e multa, ou indenização de 1% ao mês (Lei 13.786/2018). No MCMV, o prejuízo é presumido e cabe indenização no valor de um aluguel (STJ, Tema 996).",
      "atraso na entrega", ["atraso", "atrasad", "não entreg", "nao entreg", "prazo de entrega", "lucros cessantes"]],
    ["vicios", "🧱", "Defeitos de construção (vícios)", 3,
      "Material de baixa qualidade, pressa para entregar, mão de obra sem treino e pouca fiscalização. No MCMV Faixa 1 já passam de 80 mil ações.",
      "Moradores de prédios entregues reclamando de infiltração, rachaduras, mofo, telhado ou elétrica; assistência técnica que não responde.",
      "Converse com moradores de obras entregues. Faça vistoria com engenheiro na entrega e registre tudo por escrito, com fotos.",
      "Defeito aparente: 90 dias para reclamar; oculto: 90 dias após descobrir (CDC, art. 26). Solidez e segurança: 5 anos (Código Civil, art. 618). No MCMV, Caixa e construtora podem responder juntas.",
      "vício construtivo infiltração", ["vício", "vicio", "infiltra", "rachadura", "fissura", "mofo", "goteira", "defeito", "vazamento", "desabamento"]],
    ["falencia", "🆘", "Recuperação judicial ou falência", 3,
      "Dívidas altas, juros caros e vendas fracas. A construção concentra boa parte das recuperações judiciais. Se a obra para, o dinheiro pago vira crédito no processo.",
      "Notícias de demissões, obras paradas, atraso em pagar fornecedores, protestos e muitas ações trabalhistas.",
      "Exija patrimônio de afetação averbado na matrícula: separa o dinheiro da sua obra das dívidas da empresa e permite que os compradores assumam a obra.",
      "Com patrimônio de afetação, a obra não entra na massa falida (Lei 10.931/2004). Sem ele, você vira credor e espera na fila.",
      "recuperação judicial", ["recuperação judicial", "recuperacao judicial", "falência", "falencia", "obra parada", "paralisad", "abandonad"]],
    ["distrato", "↩️", "Distrato e devolução de valores", 2,
      "O comprador desiste (renda caiu, crédito negado) ou a construtora atrasa, e as partes brigam sobre quanto devolver e quando.",
      "Muitas reclamações de \"não devolvem o dinheiro\"; contrato sem quadro-resumo; retenções acima do que a lei permite.",
      "Leia o quadro-resumo: retenção, prazo de devolução e corretagem. Só pague sinal com o crédito aprovado.",
      "Retenção de até 25% (até 50% com patrimônio de afetação) mais corretagem; devolução nos prazos da Lei 13.786/2018. Por culpa da construtora, devolução integral.",
      "distrato devolução", ["distrato", "devolução", "devolucao", "rescisão", "rescisao", "reembolso", "restituição"]],
    ["cobranca", "💸", "Cobranças indevidas", 2,
      "INCC cobrado depois do prazo, juros de obra após a entrega prevista, condomínio e IPTU antes das chaves, taxa SATI e corretagem escondida.",
      "Boletos com taxas sem explicação; \"taxa de assessoria\"; correção que continua mesmo com a obra atrasada.",
      "Peça a planilha de cada cobrança. Compare com o contrato e guarde os comprovantes.",
      "Juros de obra após o prazo com tolerância são ilícitos (STJ, Tema 996). Condomínio começa com a posse do imóvel (STJ, Tema 886). Taxa SATI é abusiva (STJ, Tema 938).",
      "cobrança indevida INCC", ["incc", "juros de obra", "taxa de evolução", "sati", "cobrança indevida", "cobranca indevida", "condomínio antes", "iptu antes"]],
    ["documentos", "📜", "Escritura, hipoteca e documentos", 3,
      "Construtora dá o terreno ou as unidades em garantia ao banco e não libera; atrasa habite-se, matrícula individual ou escritura.",
      "Hipoteca ou alienação fiduciária na matrícula sem regra de liberação; habite-se demorando; compradores sem escritura anos depois.",
      "Peça a matrícula e a regra de liberação por escrito. Só quite com o termo de liberação da garantia.",
      "A hipoteca entre construtora e banco não vale contra o comprador (STJ, Súmula 308, nos contratos do SFH). Sem registro, você não é dono.",
      "escritura hipoteca habite-se", ["escritura", "hipoteca", "habite-se", "habite se", "matrícula", "matricula", "averbação", "registro"]],
    ["oferta", "📣", "Propaganda enganosa e mudança no projeto", 2,
      "O corretor promete o que não está no contrato: lazer, varanda, vaga, metragem, acabamento. Ou o projeto muda durante a obra.",
      "Folheto com \"imagens ilustrativas\"; promessas só verbais; memorial descritivo vago ou que a empresa não entrega.",
      "Guarde folhetos, anúncios e conversas. Anexe tudo ao contrato e exija memorial descritivo e planta assinados.",
      "A oferta e a publicidade obrigam a empresa (CDC, arts. 30 e 35). Área menor que a contratada dá direito a abatimento.",
      "propaganda enganosa metragem", ["propaganda", "enganosa", "metragem", "área menor", "area menor", "lazer", "memorial", "prometid", "projeto alterado"]],
    ["atendimento", "📞", "Atendimento e assistência técnica", 1,
      "Pós-venda pequeno para o volume de entregas; reclamações sem resposta e reparos que nunca acontecem.",
      "Nota baixa e índice de solução baixo no Reclame Aqui; muitas reclamações sem resposta.",
      "Registre tudo por escrito (e-mail, protocolo). Sem resposta: Procon, Consumidor.gov e notificação extrajudicial.",
      "A construtora deve garantir reparos dentro dos prazos legais e responder pelo que vendeu (CDC).",
      "reclamação assistência técnica", ["atendimento", "não responde", "nao responde", "assistência", "assistencia", "descaso", "sem retorno", "ignora"]],
    ["financiamento", "🏦", "Financiamento prometido e não concretizado", 2,
      "A construtora garante que o banco vai aprovar, mas a análise falha ou demora e o comprador fica preso ao contrato.",
      "\"Aprovação garantida\"; pressão para assinar antes da análise de crédito; atraso na formalização com o banco.",
      "Só assine com o crédito aprovado ou com cláusula que devolve tudo se o banco negar.",
      "Promessa de financiamento integra a oferta (CDC). Se o banco nega sem culpa sua, peça a devolução prevista no contrato.",
      "financiamento negado construtora", ["financiamento", "crédito negado", "credito negado", "aprovação", "aprovacao", "repasse", "associativo"]]
  ];
  const NIVEIS_PROBLEMA = { "": ["🔍", "Não pesquisei", 0], nada: ["✅", "Nada encontrado", 0], poucos: ["⚠️", "Poucos casos", 1], muitos: ["🚨", "Muitos casos", 2] };


  // Vistoria de entrega das chaves. [emoji, grupo, [[id, item, como verificar, crítico]]]
  // Vistoria de entrega (antes de aceitar as chaves), na ordem do roteiro: preparar, documentar e conferir de cima a baixo.
  // Os códigos dos itens antigos foram mantidos para não perder o que já foi marcado. [emoji, grupo, [[id, item, como verificar, essencial]]]
  const VISTORIA = [
    ["⚡", "Energia, água e gás para testar", [
      ["ven", "Energia e água ligadas no dia da vistoria", "Peça à construtora. Sem elas, elétrica e hidráulica não podem ser testadas: registre isso no termo e marque nova vistoria.", 1],
      ["ve2", "Quadro de disjuntores", "Circuitos identificados, DR (dispositivo diferencial) e aterramento.", 1],
      ["ve1", "Todas as tomadas e interruptores", "Teste com carregador de celular ou testador de tomada. Confira se a voltagem (127 V ou 220 V) está identificada.", 1],
      ["ve3", "Pontos de luz, interfone, campainha e antena", "Funcionam e estão onde a planta mostra.", 0],
      ["vh1", "Torneiras, chuveiro e descargas", "Abra tudo ao mesmo tempo: pressão, água quente e fria, vazamentos e descarga que não fica correndo.", 1],
      ["vh3", "Registros e medidores", "Feche cada registro; com tudo fechado o hidrômetro deve parar. Anote e fotografe a leitura dos medidores de água, luz e gás.", 1],
      ["vgs", "Ponto de gás e ventilação", "Registro, ponto do fogão ou aquecedor e ventilação permanente onde houver gás.", 0]
    ]],
    ["📄", "Documentação, ART e laudo técnico", [
      ["vmd", "Memorial descritivo, planta e contrato em mãos", "A vistoria compara o imóvel com o que foi vendido; sem eles você aceita o que estiver lá.", 1],
      ["vlt", "Laudo de vistoria do seu engenheiro ou arquiteto, com ART ou RRT", "Um profissional enxerga o que o leigo não vê, e o laudo assinado tem peso para cobrar a construtora.", 1],
      ["vd1", "Manual do proprietário", "A construtora deve entregar, com uso, manutenção e prazos de garantia (ABNT NBR 14037 e NBR 17170).", 1],
      ["vd2", "Habite-se e matrícula individual", "Peça cópia; sem eles não há escritura nem registro em seu nome.", 1],
      ["vab", "Documentos do prédio", "Auto de vistoria do Corpo de Bombeiros, alvarás, projetos e manual das áreas comuns (normalmente entregues ao síndico).", 0],
      ["vd4", "Notas e garantias de equipamentos", "Aquecedor, elevador, portões, bombas e outros.", 0],
      ["vd3", "Termo de vistoria com as pendências", "Assine só com cada defeito anotado (local, foto e descrição) e prazo para corrigir. Nunca assine \"sem ressalvas\" havendo defeito.", 1]
    ]],
    ["🏗️", "Teto e forro (rebaixamento)", [
      ["vtf1", "Forro de gesso: trincas e manchas", "Trincas nas juntas e nos cantos, manchas de umidade e emendas aparentes. Use lanterna.", 1],
      ["vtf2", "Nível, altura e acabamento", "Forro alinhado, pé-direito conforme o projeto, sancas e tabicas bem acabadas.", 0],
      ["vtf3", "Alçapões de acesso", "Onde há registros, ar-condicionado ou caixas de passagem acima do forro.", 0]
    ]],
    ["🧱", "Paredes e revestimentos", [
      ["vt1", "Rachaduras e fissuras", "Paredes, tetos, vigas e encontros com janelas. Fissura inclinada ou que atravessa a parede é grave.", 1],
      ["vrv", "Azulejos e revestimentos de parede", "Peças ocas (bata de leve), trincadas, lascadas, desalinhadas ou de tonalidade diferente; rejunte completo. Trocar revestimento depois pode tirar a garantia daquele item.", 1],
      ["vt2", "Prumo e esquadro", "Paredes retas e cantos a 90°: use trena e um nível.", 0],
      ["vt3", "Reboco e massa", "Bata de leve: som oco indica reboco solto.", 0]
    ]],
    ["💧", "Impermeabilização e áreas molhadas", [
      ["vu2", "Teste com água no box, na sacada e na área de serviço", "Jogue água ou deixe uma lâmina d'água: deve escoar sem empoçar nem passar para o cômodo ao lado. Peça o laudo do teste de estanqueidade da construtora.", 1],
      ["vcm", "Caimento para o ralo", "Uma bolinha de gude solta no piso deve rolar até o ralo.", 1],
      ["vh2", "Ralos e esgoto", "Escoamento, cheiro e caixa sifonada.", 1],
      ["vu1", "Manchas, mofo ou bolhas na pintura", "Rodapés, cantos de teto, paredes externas e atrás de armários.", 1],
      ["vu3", "Laje e cobertura (último andar ou casa)", "Manchas no teto, calhas e rufos.", 1]
    ]],
    ["🧩", "Pisos", [
      ["vp1", "Peças ocas, trincadas ou desniveladas", "Bata com o cabo da chave ou uma moeda: som oco indica peça solta.", 1],
      ["vp2", "Rejunte e alinhamento", "Rejunte completo e uniforme, peças alinhadas e sem dentes entre elas.", 0],
      ["vrd", "Rodapés e transições entre ambientes", "Rodapés fixos e sem trincas; desníveis só onde o projeto prevê.", 0]
    ]],
    ["🪨", "Bancadas, soleiras e peitoris (marmoraria)", [
      ["vmb1", "Bancadas de pedra", "Trincas, manchas, emendas, nível e fixação firme.", 1],
      ["vmb2", "Cubas e tanque", "Vedação com silicone, escoamento e furos de torneira no lugar certo.", 1],
      ["vmb3", "Peitoris das janelas", "Inclinados para fora e com pingadeira, para a chuva não escorrer pela parede.", 0],
      ["vmb4", "Soleiras", "Sem trincas, bem fixadas e segurando a água entre box ou sacada e o ambiente.", 0]
    ]],
    ["🎨", "Pintura", [
      ["va1", "Pintura de paredes e tetos", "Manchas, falhas, respingos e emendas. Passe a lanterna rente à parede: a luz mostra ondulações.", 0]
    ]],
    ["🪵", "Portas, janelas e móveis entregues", [
      ["vj1", "Portas e janelas abrem e fecham sem esforço", "Trilhos, fechaduras e dobradiças; todas as chaves entregues.", 0],
      ["vj2", "Vedação e vidros", "Borrachas, silicone, vidros sem trinca. Feche tudo e apague a luz: pontos de claridade indicam vedação falha.", 1],
      ["vmv", "Armários ou móveis entregues pela construtora", "Portas alinhadas, dobradiças e corrediças funcionando, acabamento e medidas do memorial.", 0],
      ["vpp", "Pontos para os futuros móveis planejados", "Tomadas, água e gás onde o projeto mostra, para os móveis caberem como planejado.", 0]
    ]],
    ["🛋️", "Acabamentos, decoração e o prometido", [
      ["va2", "Louças e metais", "Vasos, cubas, torneiras e chuveiros: trincas, riscos, fixação e silicone.", 0],
      ["vm2", "Itens do memorial descritivo", "Marcas, materiais e acabamentos iguais ao memorial e ao anúncio.", 1],
      ["vdec", "Itens do apartamento decorado", "Móveis, luminárias e acabamentos do decorado só valem se estiverem no memorial ou no contrato.", 0],
      ["vm1", "Metragem e planta", "Meça os cômodos e compare com a planta do contrato.", 1],
      ["vm3", "Vaga, depósito e varanda", "Existem, estão demarcados e são os do contrato.", 1]
    ]],
    ["🛗", "Áreas comuns e prédio", [
      ["vpo", "Prédio pronto para morar", "Portaria, garagem, elevadores e acessos funcionando. Prédio ainda em obra não é entrega completa: você pode recusar por escrito.", 1],
      ["vc1", "Lazer e equipamentos prometidos", "Piscina, salão, academia, playground: entregues e funcionando.", 1],
      ["vc2", "Elevadores, portaria e acessibilidade", "Funcionam, com rampas e corrimãos.", 0]
    ]]
  ];
  // O que levar e como receber as chaves.
  const VISTORIA_LEVAR = ["📄 Memorial descritivo, planta e contrato", "🔌 Carregador de celular ou testador de tomada", "🔦 Lanterna", "📏 Trena e nível", "🔵 Bolinha de gude e balde", "🟨 Fita crepe para marcar defeitos", "📱 Celular para fotos e vídeos", "👷 Seu engenheiro ou arquiteto, se puder"];
  const VISTORIA_REGRAS = [
    ["Assine só com ressalvas", "Cada defeito vai no termo com local, foto, descrição e prazo de reparo. Assinar \"sem ressalvas\" dificulta cobrar defeito aparente depois."],
    ["Peça nova vistoria", "A construtora corrige e marca uma revistoria; confira cada pendência antes de dar o OK final."],
    ["Defeito grave ou prédio inacabado", "Se o imóvel não está em condições de uso ou o prédio ainda está em obra, recuse por escrito, com os motivos, e guarde o protocolo."],
    ["Energia desligada", "Se a elétrica e a hidráulica não puderam ser testadas, escreva isso no termo para não perder o direito de reclamar."],
    ["Prazos depois das chaves", "Defeito aparente: 90 dias para reclamar; oculto: 90 dias depois de descobrir (CDC, art. 26). Solidez e segurança: 5 anos (Código Civil, art. 618)."]
  ];

  const TIPOS_NEGOCIACAO = {
    visita: ["🏠", "Visita"], ligacao: ["📞", "Ligação"], mensagem: ["💬", "Mensagem ou e-mail"], reuniao: ["🤝", "Reunião"],
    proposta: ["📨", "Proposta minha"], contraproposta: ["🔁", "Contraproposta"], promessa: ["🗣️", "Promessa do corretor ou vendedor"],
    documento: ["📄", "Documento recebido"], pagamento: ["💸", "Pagamento"], problema: ["⚠️", "Problema"], outro: ["📝", "Outro"]
  };


  /* Reforma depois das chaves, na ordem em que deve acontecer.
     [id, emoji, etapa, por que nesta ordem, cuidados, o que guardar, depende de (ids que devem vir antes)] */
  const REFORMA = [
    ["energia", "⚡", "Ligação de energia (e água e gás)",
      "A obra precisa de luz desde o primeiro dia, e o pedido à distribuidora leva alguns dias. Peça assim que receber as chaves.",
      ["Peça a ligação no seu nome, com a matrícula ou o contrato em mãos.", "Confira se o padrão de entrada (monofásico, bifásico ou trifásico) aguenta chuveiro, forno e ar-condicionado.", "Anote a leitura dos medidores de luz, água e gás no dia da entrega."],
      "Protocolo do pedido, primeira conta, foto dos medidores", []],
    ["art", "📄", "Documentação: ART e laudo técnico",
      "Antes de qualquer quebra. Em prédio, a reforma precisa de um plano assinado por profissional e entregue ao condomínio antes de começar (ABNT NBR 16280).",
      ["Engenheiro emite ART (CREA); arquiteto emite RRT (CAU).", "Nunca remova parede, pilar ou viga sem laudo de engenheiro.", "Leia o regimento interno: horários de obra, elevador de carga, caçamba e cadastro de prestadores.", "Fotografe tudo antes de começar: mostra o estado entregue pela construtora."],
      "ART ou RRT, plano de reforma protocolado no condomínio, autorização do síndico", []],
    ["teto", "🏗️", "Rebaixamento do teto (gesso ou drywall)",
      "Antes dos pisos, para não sujar nem danificar o piso novo. E só depois de passar toda a infraestrutura que fica escondida acima dele.",
      ["Antes de fechar o forro: pontos de luz, tubulação e dreno do ar-condicionado, som e rede.", "Deixe alçapão para manutenção perto de registros e do ar-condicionado.", "Confirme a altura final do pé-direito com o projeto."],
      "Projeto de iluminação e de ar-condicionado, orçamento e contrato do gesseiro", ["art"]],
    ["retirada", "🔨", "Retirada dos revestimentos existentes",
      "Só depois do plano de reforma aprovado, e antes da impermeabilização e dos pisos novos.",
      ["Quebrar piso ou revestimento entregue pode fazer você perder a garantia da construtora daquele item: confira o manual do proprietário.", "Respeite o horário de barulho do condomínio e avise os vizinhos.", "Entulho só em caçamba autorizada; proteja elevador e áreas comuns."],
      "Fotos antes e depois, autorização da caçamba", ["art"]],
    ["imper", "💧", "Impermeabilização",
      "Depois da retirada e antes do piso: é o que impede a água do box, da cozinha, da área de serviço e da sacada de chegar ao vizinho de baixo.",
      ["Áreas molhadas: box, banheiro, cozinha, área de serviço e sacada.", "Antes do piso, faça o teste de estanqueidade: lâmina d'água sobre a impermeabilização, que costuma ficar 72 horas.", "Suba a manta pelas paredes do box e nos ralos."],
      "Termo de garantia do aplicador, fotos do teste de estanqueidade", ["retirada"]],
    ["pisos", "🧩", "Aplicação de pisos e revestimentos",
      "Depois do forro e da impermeabilização, e antes da marmoraria, que é medida sobre o piso pronto.",
      ["Costuma-se comprar cerca de 10% a mais, do mesmo lote, para perdas e reposição futura.", "Confira o caimento para os ralos nas áreas molhadas.", "Bata nas peças: som oco indica peça solta."],
      "Notas fiscais e lote dos pisos, sobras guardadas", ["teto", "imper"]],
    ["marmoraria", "🪨", "Marmoraria",
      "A medição só é feita com pisos e revestimentos prontos. Bancadas, soleiras e peitoris vêm antes dos móveis, que se apoiam neles.",
      ["Escolha cuba, torneira e cooktop antes da medição: os furos dependem deles.", "Confira o nível e o caimento das bancadas molhadas."],
      "Projeto das bancadas, especificação da pedra, contrato", ["pisos"]],
    ["pintura", "🎨", "Pintura",
      "Depois da obra que suja (gesso, pisos, pedra) e antes dos móveis planejados.",
      ["Proteja pisos e bancadas antes de pintar.", "Deixe a última demão ou o retoque fino para depois da instalação dos móveis."],
      "Cores e códigos das tintas, para retoques", ["teto", "pisos", "marmoraria"]],
    ["moveis", "🪵", "Instalação dos móveis planejados",
      "Com paredes pintadas e bancadas instaladas, para a medição final no local ser exata.",
      ["Confira o projeto com os pontos de tomada, água e gás.", "Contrato com prazo, multa por atraso, garantia e pagamento ligado às entregas.", "Não pague tudo adiantado."],
      "Projeto assinado, contrato, termo de garantia", ["pintura", "marmoraria"]],
    ["decoracao", "🛋️", "Decoração",
      "Por último, para nada novo sujar ou quebrar durante a obra.",
      ["Cortinas, iluminação, eletrodomésticos e itens soltos.", "Guarde notas fiscais e garantias dos produtos."],
      "Notas fiscais e garantias", ["moveis"]]
  ];
  const REFORMA_STATUS = { "": ["⏳", "A fazer"], andamento: ["🚧", "Em andamento"], feito: ["✅", "Feito"], na: ["➖", "Não vou fazer"] };

  const ETAPAS = [
    ["1. 💳 Organize as finanças", "Quite dívidas caras, junte a entrada e descubra quanto cabe por mês."],
    ["2. 🏦 Simule em 3 bancos", "Compare o CET e aprove o crédito antes de se apaixonar por um imóvel."],
    ["3. 🔎 Escolha e compare", "Visite várias opções, em horários diferentes, e guarde cada uma em Imóveis."],
    ["4. 🕵️ Investigue", "Matrícula, certidões, vendedor, construtora e vistoria."],
    ["5. 🤝 Negocie por escrito", "Preço, prazos, o que fica no imóvel e o que acontece se o crédito for negado."],
    ["6. 📨 Proposta e avaliação", "Envie os documentos. O banco avalia o imóvel e usa o menor valor entre preço e avaliação."],
    ["7. 📖 Leia o contrato em casa", "Com calma e, se puder, com advogado escolhido por você."],
    ["8. ✍️ Assine e registre", "Pague ITBI e cartório e registre na matrícula."],
    ["9. 🔑 Receba as chaves", "Vistorie, anote defeitos por escrito e guarde manual e garantias."]
  ];

  const ERROS = [
    ["👀 Olhar só a parcela", "Some juros, seguros, INCC, condomínio, IPTU e custos de cartório."],
    ["🪫 Usar toda a economia na entrada", "Sem reserva, um imprevisto vira dívida."],
    ["💸 Pagar sinal antes dos documentos", "Documentos vêm antes do dinheiro."],
    ["🗣️ Confiar em promessa verbal", "O que não está no contrato é difícil de cobrar."],
    ["🚫 Informar renda que não é real", "Pode anular o benefício e trazer problemas legais."],
    ["📐 Planta sem plano para o saldo", "O saldo é corrigido durante a obra e o banco pode liberar menos."],
    ["🔒 Achar que pode alugar ou revender", "Programas habitacionais e unidades HIS/HMP têm restrições."],
    ["🔦 Dispensar a vistoria", "Defeito de estrutura, telhado ou infiltração custa caro."]
  ];

  const GOLPES = [
    ["🏷️ Preço muito abaixo do mercado", "Compare com anúncios parecidos da região. Desconto sem explicação é alerta."],
    ["🎭 Falso corretor", "Confira o CRECI no conselho do estado. Golpistas também usam números de corretores verdadeiros: ligue para a imobiliária por um número que você mesmo procurou."],
    ["💰 Sinal antes do contrato", "Taxa de reserva, de análise ou depósito urgente antes de assinar."],
    ["📲 PIX para terceiro", "O titular deve ser o dono da matrícula ou o CNPJ do contrato."],
    ["🧾 Boleto adulterado", "Confira o beneficiário na tela do banco e confirme por telefone conhecido."],
    ["📝 Procuração falsa ou revogada", "Exija procuração pública recente e confirme no cartório que a emitiu."],
    ["👥 Mesmo imóvel vendido a vários", "Tire matrícula atualizada e registre seu contrato."],
    ["🚪 Visita que nunca acontece", "Dono viajando, chave com terceiro ou só vídeo. Não pague sem entrar no imóvel."],
    ["📂 Documentos que \"chegam depois\"", "Matrícula velha, IPTU em outro nome ou construção sem regularização."],
    ["⏱️ Pressa artificial", "\"Última unidade\" ou \"a tabela muda hoje\". Espere pelo menos um dia."]
  ];

  const PERGUNTAS = [
    "Qual é o preço total desta unidade, por escrito, e até quando vale?",
    "Qual é o número da matrícula e em qual cartório?",
    "Quem é o vendedor que consta na matrícula?",
    "Quais taxas além do preço? Quem recebe a corretagem?",
    "O imóvel está apto ao Minha Casa, Minha Vida e à minha faixa?",
    "Quais índices corrigem as parcelas antes e depois das chaves?",
    "O que acontece, e quanto perco, se o banco negar o crédito?",
    "Existe dívida, ônus ou processo sobre o imóvel?",
    "Quanto é o condomínio e o IPTU?",
    "Quando recebo as chaves? Há inquilino ou morador?",
    "Posso levar a minuta para ler em casa antes de pagar qualquer valor?"
  ];

  window.Dados = { DATA_REVISAO, REGRAS, HIS, F, LINKS, SP, NOVIDADES_REGRAS, CHECKLIST, DOCUMENTOS, CONTRATO, ALERTAS_CONTRATO, LEIS_UTEIS, PESQUISA, CONSTRUTORA_ROTEIRO, PROBLEMAS, NIVEIS_PROBLEMA, SEGUROS, MCMV_REQUISITOS, MCMV_PASSOS, FGTS_USOS, VISTORIA, VISTORIA_LEVAR, VISTORIA_REGRAS, TIPOS_NEGOCIACAO, REFORMA, REFORMA_STATUS, ETAPAS, ERROS, GOLPES, PERGUNTAS };
})();
