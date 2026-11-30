/* dados.js — regras, checklists e textos. Conferido em 29/11/2026. Regras mudam: confirme no banco. */
(function () {
  "use strict";
  const DATA_REVISAO = "29/11/2026";

  const REGRAS = {
    faixas: [
      { id: "1", nome: "Faixa 1", rendaMax: 3200, teto: 275000, juros: "4% a 5,25% ao ano", subsidio: "Sim, até R$ 55 mil, conforme renda e cidade", tetoTxt: "R$ 210 mil a R$ 275 mil, conforme a cidade", renda: "até R$ 3.200" },
      { id: "2", nome: "Faixa 2", rendaMax: 5000, teto: 275000, juros: "4,75% a 7% ao ano", subsidio: "Sim, parcial, conforme renda e cidade", tetoTxt: "R$ 210 mil a R$ 275 mil, conforme a cidade", renda: "R$ 3.200,01 a R$ 5.000" },
      { id: "3", nome: "Faixa 3", rendaMax: 9600, teto: 400000, juros: "7,66% (cotista do FGTS) ou 8,16%", subsidio: "Não", tetoTxt: "R$ 400 mil", renda: "R$ 5.000,01 a R$ 9.600" },
      { id: "4", nome: "Classe Média", rendaMax: 13000, teto: 600000, juros: "cerca de 10% ao ano", subsidio: "Não", tetoTxt: "R$ 600 mil", renda: "R$ 9.600,01 a R$ 13.000" }
    ],
    // [renda até, N/NE cotista, N/NE não cotista, demais cotista, demais não cotista] em % ao ano
    taxas: [
      [2160, 4.00, 4.50, 4.25, 4.75], [2850, 4.25, 4.75, 4.50, 5.00], [3200, 4.50, 5.00, 4.75, 5.25],
      [3500, 4.75, 5.25, 5.00, 5.50], [4000, 5.50, 6.00, 5.50, 6.00], [5000, 6.50, 7.00, 6.50, 7.00],
      [9600, 7.66, 8.16, 7.66, 8.16], [13000, 10.00, 10.00, 10.00, 10.00]
    ],
    taxaForaDoPrograma: 0.12,
    prazoMax: 420,
    idadeMaisPrazoMeses: 966,
    limiteRenda: 0.30,
    cotaPadrao: 0.80,
    itbiPct: 0.03,
    itbiIsencao: 245527.77,
    incc: 0.0677
  };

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
    juros: ["MaisHM: juros por faixa em 2026 (site privado)", "https://maishm.com.br/blog/juros-minha-casa-minha-vida/"],
    usado: ["ImobiBrasil: imóvel usado no programa (blog privado)", "https://www.imobibrasil.com.br/blog/minha-casa-minha-vida-imovel-usado-regras/"],
    itbi: ["Prefeitura de São Paulo: ITBI", "https://prefeitura.sp.gov.br/fazenda/w/servicos/itbi/2517"],
    his: ["HIS e HMP em São Paulo (site privado)", "https://www.financiecerto.com.br/aprenda/his-hmp-o-que-sao-quem-pode-comprar"],
    golpes: ["Castan: sinais de golpe imobiliário (blog privado)", "https://castan.com.br/blog/quero-vender-2/golpes-imobiliarios/"],
    crecipb: ["Creci-PB: golpes recorrentes", "https://creci-pb.gov.br/creci-pb-alerta-para-golpes-recorrentes-no-mercado-imobiliario-paraibano/"]
  };

  const LINKS = [
    ["Caixa: habitação e simulador", "https://www.caixa.gov.br/voce/habitacao/"],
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
    ["Meu bolso", [
      ["b1", "Simulação feita por você no banco", "Valor aprovado, prazo, juros, CET, primeira e última parcela", "", 1],
      ["b2", "Parcela cabe no orçamento", "Banco, condomínio, IPTU, contas da casa e manutenção", "", 1],
      ["b3", "Reserva de emergência separada", "Sugestão: 6 meses de despesas, fora a entrada", ""],
      ["b4", "Custos de compra reservados", "ITBI, cartório, avaliação, mudança, móveis e reparos", ""],
      ["b5", "Plano para perda de renda", "Leia a cobertura do seguro e tenha reserva", ""]
    ]],
    ["Vendedor, corretor e empresa", [
      ["v1", "CRECI do corretor e da imobiliária ativo", "Consulte no Creci do estado", "", 1],
      ["v2", "Vendedor é o dono que está na matrícula", "Compare nome e CPF ou CNPJ; procuração exige confirmação no cartório", "", 1],
      ["v3", "Certidões do vendedor", "Cível, fiscal, trabalhista e protestos", "usado", 1],
      ["v4", "Construtora pesquisada", "CNPJ, processos, reclamações e obras já entregues", "novo planta"],
      ["v5", "Pagamentos em nome correto", "Titular da conta igual ao dono ou ao CNPJ do contrato", "", 1]
    ]],
    ["Documentação do imóvel", [
      ["d1", "Matrícula atualizada (inteiro teor)", "Cartório de Registro de Imóveis ou RI Digital", "", 1],
      ["d2", "Sem hipoteca, penhora, usufruto ou outro ônus", "Certidão de ônus reais e ações", "", 1],
      ["d3", "Construção averbada e igual à matrícula", "Área construída, cômodos e ampliações regularizados", "usado novo", 1],
      ["d4", "Habite-se ou regularidade na prefeitura", "Peça o documento; obra irregular pode travar o financiamento", "usado novo", 1],
      ["d5", "IPTU sem dívidas", "Certidão negativa na prefeitura; dívida acompanha o imóvel", "usado"],
      ["d6", "Condomínio sem dívidas", "Declaração do síndico; dívida acompanha o apartamento", "apto&usado novo", 1],
      ["d7", "Contas de água e luz em dia", "Peça os comprovantes recentes", "usado"],
      ["d8", "Terreno regular e urbano", "Sem invasão, área de risco ou loteamento irregular", "casa", 1]
    ]],
    ["Empreendimento e obra", [
      ["e1", "Registro de incorporação na matrícula", "O número e o cartório devem aparecer no anúncio e no contrato", "planta", 1],
      ["e2", "Patrimônio de afetação", "Confira a averbação; ele altera as regras do distrato", "planta"],
      ["e3", "Hipoteca da obra e regra de liberação", "Peça por escrito como sua unidade será liberada", "planta", 1],
      ["e4", "Alvará e projeto aprovados", "Compare com o que está sendo vendido", "planta", 1],
      ["e5", "Memorial descritivo", "Materiais, pisos, pontos de instalação e itens entregues", "planta novo", 1],
      ["e6", "Andamento da obra", "Visite o local e compare com o cronograma", "planta"],
      ["e7", "Data de entrega e tolerância", "Data certa e até 180 dias destacados no contrato", "planta", 1],
      ["e8", "Categoria HIS ou HMP (São Paulo)", "Peça por escrito; há limite de renda, preço, revenda e aluguel", "planta novo"]
    ]],
    ["Casa: estrutura e terreno", [
      ["c1", "Telhado, calhas e forro", "Goteiras, manchas, madeira com cupim", "casa", 1],
      ["c2", "Rachaduras e recalque", "Fissuras inclinadas, piso afundado, portas travando", "casa", 1],
      ["c3", "Umidade e infiltração", "Rodapés, paredes de divisa, cheiro de mofo", "casa", 1],
      ["c4", "Esgoto, fossa e drenagem", "Ligação na rede, caixas de inspeção e histórico de alagamento", "casa", 1],
      ["c5", "Muros, divisas e vizinhos", "Medidas do terreno e construções sobre a divisa", "casa"],
      ["c6", "Risco da região", "Enchente, deslizamento e área de proteção; consulte a Defesa Civil", "casa", 1]
    ]],
    ["Apartamento e condomínio", [
      ["a1", "Unidade, andar e final no contrato", "Torre, número e posição", "apto", 1],
      ["a2", "Condomínio: valor e obras previstas", "Peça boletos, atas e convenção", "apto", 1],
      ["a3", "Vaga de garagem", "Existe, está na matrícula e quanto custa", "apto"],
      ["a4", "Elevadores, áreas comuns e fachada", "Conservação, vistoria e fundo de reserva", "apto&usado novo"],
      ["a5", "Varanda ou terraço", "Existe na sua unidade, é coberto e está no preço", "apto"]
    ]],
    ["Vistoria e localização", [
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
    ["Comprador", "comprador", [
      ["c1", "Documento oficial com foto"], ["c2", "CPF regular"], ["c3", "Comprovante de renda atualizado"],
      ["c4", "Comprovante de residência recente"], ["c5", "Comprovante de estado civil"],
      ["c6", "Declaração do Imposto de Renda e recibo, ou comprovação de isenção"], ["c7", "Extratos bancários, se o banco pedir"],
      ["c8", "Documentos de quem vai somar renda ou do cônjuge"]
    ]],
    ["Se usar FGTS", "fgts", [["f1", "Carteira de trabalho"], ["f2", "Extrato do FGTS"], ["f3", "Declaração do Imposto de Renda e recibo"]]],
    ["Vendedor pessoa física", "vendedorPF", [
      ["s1", "Documento com foto e CPF"], ["s2", "Comprovante de residência"], ["s3", "Estado civil e pacto antenupcial, se houver"],
      ["s4", "Certidões cíveis, fiscais, trabalhistas e de protesto"], ["s5", "Procuração pública atualizada, se alguém assinar por ele"]
    ]],
    ["Construtora ou vendedor empresa", "vendedorPJ", [
      ["j1", "Cartão CNPJ e contrato social"], ["j2", "Certidão da Junta Comercial e poderes de quem assina"],
      ["j3", "Certidões negativas (federal, estadual, municipal, trabalhista, FGTS)"], ["j4", "Certidões de processos"]
    ]],
    ["Imóvel", "imovel", [
      ["i1", "Certidão de inteiro teor da matrícula"], ["i2", "Certidão de ônus reais, se necessário"], ["i3", "IPTU e certidão negativa de débitos"],
      ["i4", "Habite-se ou regularidade da construção"], ["i5", "Declaração de quitação do condomínio"]
    ]],
    ["Imóvel na planta", "planta", [
      ["p0", "Matrícula atualizada do terreno"], ["p1", "Memorial de incorporação registrado"], ["p2", "Alvarás de aprovação e execução"], ["p3", "Memorial descritivo"],
      ["p4", "Planta da unidade e do andar, com o norte"], ["p5", "Comprovação de patrimônio de afetação"], ["p6", "Tabela de preços e fluxo de pagamento assinados"]
    ]],
    ["Assinatura e depois", "assinatura", [
      ["x1", "Minuta do contrato lida antes de assinar"], ["x2", "Contrato assinado com todos os anexos"], ["x3", "Guia e comprovante do ITBI"],
      ["x4", "Matrícula registrada em seu nome"], ["x5", "Boletos e comprovantes de pagamento"], ["x6", "Termo de vistoria e entrega das chaves"], ["x7", "Manual do proprietário e garantias"]
    ]]
  ];

  const CONTRATO = [
    ["Quadro-resumo (imóvel na planta)", "Obrigatório no início do contrato. Se faltar item, há 30 dias para corrigir; sem correção, o comprador pode rescindir.", [
      ["q1", "Preço total do imóvel"], ["q2", "Entrada: valor, forma de pagamento e percentual"], ["q3", "Corretagem: valor, condições e quem recebe"],
      ["q4", "Parcelas com valores e vencimentos"], ["q5", "Índices de correção e período de cada um"], ["q6", "Distrato: penalidades e prazos de devolução em negrito, com sua assinatura específica"],
      ["q7", "Juros, período de incidência e sistema de amortização"], ["q8", "Direito de arrependimento de 7 dias (venda em estande ou fora da sede)"],
      ["q9", "Prazo para quitar depois do habite-se"], ["q10", "Ônus sobre o imóvel, como a garantia do financiamento da obra"],
      ["q11", "Registro da incorporação, matrícula e cartório"], ["q12", "Data final do habite-se e efeitos do atraso"]
    ]],
    ["Cláusulas em qualquer compra", "Peça tudo por escrito antes de pagar.", [
      ["k1", "Identificação completa de comprador e vendedor"], ["k2", "Descrição do imóvel igual à matrícula"], ["k3", "Preço, sinal, FGTS, financiamento e datas"],
      ["k4", "O que acontece se o banco negar ou liberar menos"], ["k5", "Natureza do sinal e regra de devolução"], ["k6", "Prazo e condições para entregar as chaves"],
      ["k7", "Quem paga dívidas anteriores, ITBI, cartório e corretagem"], ["k8", "Multas iguais para os dois lados"], ["k9", "Lista de móveis e itens que ficam no imóvel"],
      ["k10", "Estado de conservação e defeitos já conhecidos"], ["k11", "Promessas do corretor ou vendedor incluídas em anexo"]
    ]]
  ];

  const ALERTAS_CONTRATO = [
    "Cláusula que manda você perder tudo o que pagou",
    "Espaços em branco, páginas sem rubrica ou anexos que não foram entregues",
    "Prazo de entrega vago ou ligado apenas à liberação do financiamento",
    "Taxas de assessoria não explicadas ou venda casada",
    "Corretagem fora do quadro-resumo ou paga a pessoa não identificada",
    "Renúncia ao direito de arrependimento ou a reclamar de defeitos",
    "Pressa para assinar sem tempo de ler em casa"
  ];

  const LEIS_UTEIS = [
    ["Atraso na obra", "A tolerância é de até 180 dias, se destacada. Depois disso você pode cancelar e receber o que pagou mais a multa, em até 60 dias, ou manter o contrato e receber 1% do valor pago por mês de atraso."],
    ["Distrato por sua iniciativa", "Pode haver retenção da corretagem e de até 25% do que foi pago; com patrimônio de afetação, até 50%. Se a unidade já esteve à sua disposição, também podem ser descontados impostos, condomínio, fruição de 0,5% sobre o valor atualizado do contrato (proporcional ao período) e encargos previstos."],
    ["Devolução no distrato", "Com patrimônio de afetação, até 30 dias após o habite-se. Sem ele, após 180 dias do distrato. Se a unidade for revendida antes, até 30 dias da revenda."],
    ["Arrependimento", "Compra em estande ou fora da sede: 7 dias, com carta registrada com aviso de recebimento. Devolve tudo, inclusive a corretagem."],
    ["Juros de obra (programa habitacional)", "Pelo Tema 996 do STJ, não podem ser cobrados depois do prazo de entrega, já contada a tolerância. No atraso, a correção do saldo troca o INCC pelo IPCA e há indenização pelo valor de um aluguel."],
    ["Registro", "A propriedade só passa para o seu nome com o registro na matrícula. Contrato guardado na gaveta não basta."],
    ["Sinal", "O contrato deve dizer o que acontece com o sinal se uma das partes desistir. Não pague sem documento assinado."]
  ];

  const ETAPAS = [
    ["1. Organize as finanças", "Quite dívidas caras, junte a entrada e descubra quanto cabe por mês."],
    ["2. Simule no banco", "Faça a análise de crédito antes de se apaixonar por um imóvel."],
    ["3. Escolha e compare", "Visite várias opções, em horários diferentes, e cadastre cada uma na guia Imóveis."],
    ["4. Investigue", "Matrícula, certidões, vendedor, construtora e vistoria."],
    ["5. Negocie por escrito", "Preço, prazos, o que fica no imóvel e o que acontece se o crédito for negado."],
    ["6. Proposta e avaliação", "Envie os documentos. O banco avalia o imóvel e usa o menor valor entre preço e avaliação."],
    ["7. Leia o contrato em casa", "Com calma e, se puder, com advogado escolhido por você."],
    ["8. Assine e registre", "Pague ITBI e cartório e registre na matrícula."],
    ["9. Receba as chaves", "Vistorie, anote defeitos por escrito e guarde manual e garantias."]
  ];

  const ERROS = [
    ["Olhar só o valor da parcela", "Some juros, seguros, INCC, condomínio, IPTU e custos de cartório."],
    ["Usar toda a economia na entrada", "Sem reserva, um imprevisto vira dívida."],
    ["Pagar sinal antes de conferir documentos", "Documentos vêm antes do dinheiro."],
    ["Confiar em promessa verbal", "O que não está no contrato é difícil de cobrar."],
    ["Informar renda que não é real", "Pode anular o benefício e trazer problemas legais."],
    ["Comprar na planta sem plano para o saldo", "O saldo é corrigido durante a obra e o banco pode liberar menos."],
    ["Achar que pode alugar ou revender quando quiser", "Programas habitacionais e unidades HIS/HMP têm restrições."],
    ["Dispensar a vistoria", "Defeito de estrutura, telhado ou infiltração custa caro."]
  ];

  const GOLPES = [
    ["Preço muito abaixo do mercado", "Compare com anúncios parecidos da região. Desconto sem explicação é alerta."],
    ["Falso corretor", "Confira o CRECI no conselho do estado. Golpistas também usam números de corretores verdadeiros: ligue para a imobiliária por um número que você mesmo procurou."],
    ["Sinal antes do contrato", "Taxa de reserva, de análise ou depósito urgente antes de assinar."],
    ["PIX para terceiro", "O titular deve ser o dono da matrícula ou o CNPJ do contrato."],
    ["Boleto adulterado", "Confira o beneficiário na tela do banco e confirme por telefone conhecido."],
    ["Procuração falsa ou revogada", "Exija procuração pública recente e confirme no cartório que a emitiu."],
    ["Venda do mesmo imóvel a várias pessoas", "Tire matrícula atualizada e registre seu contrato."],
    ["Visita que nunca acontece", "Dono viajando, chave com terceiro ou só vídeo. Não pague sem entrar no imóvel."],
    ["Documentos que \"chegam depois\"", "Matrícula velha, IPTU em outro nome ou construção sem regularização."],
    ["Pressa artificial", "\"Última unidade\" ou \"a tabela muda hoje\". Espere pelo menos um dia."]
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

  window.Dados = { DATA_REVISAO, REGRAS, HIS, F, LINKS, CHECKLIST, DOCUMENTOS, CONTRATO, ALERTAS_CONTRATO, LEIS_UTEIS, ETAPAS, ERROS, GOLPES, PERGUNTAS };
})();
