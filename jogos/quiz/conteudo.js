"use strict";

/* Contagem Regressiva: textos e ajustes.
   Os textos foram transcritos das telas do designer (pasta "Quiz Contagem Regressiva", 06/12/2026).
   Em cada rodada, a opção certa é sempre a primeira da lista; o jogo embaralha na hora de mostrar. */

const CONFIGURACAO = {
  // Só no totem (?totem): sem toque por este tempo, aparece o aviso "Aguardando você".
  inatividadeSegundos: 45,
  // Tempo do aviso antes de voltar à abertura.
  avisoSegundos: 15,
  // Na tela final, volta à abertura mais cedo.
  inatividadeFinalSegundos: 30,

  estrelasNaPrimeira: 2,
  estrelasNaSegunda: 1,

  // [CONTEÚDO PENDENTE] As telas não dizem as faixas. Proposta do agente, a validar.
  classificacao: [
    { minimo: 12, nome: "Órbita perfeita" },
    { minimo: 7, nome: "Órbita estável" },
    { minimo: 0, nome: "Órbita alcançada" },
  ],

  // Arte separada no Gemini (ver referencia/prompts-gemini.md). Arquivo que ainda não existe
  // aparece como marcador [ARTE PENDENTE] no lugar da ilustração.
  arte: {
    fundo: "assets/fundo-espaco.jpg",
    logo: "assets/logo-contagem-regressiva.png",
    abertura: "assets/cenas/abertura.jpg",
    boasVindas: "assets/cenas/boas-vindas.jpg",
    final: "assets/cenas/final.jpg",
    aguardando: "assets/cenas/aguardando.jpg",
  },
};

const TEXTOS = {
  abertura: {
    chamada: "Expedição a Marte",
    frase: "A contagem regressiva só começa",
    fraseDestaque: "com você.",
    apoio: "Toque para embarcar.",
    botao: "Toque para embarcar",
  },
  boasVindas: {
    titulo: "Bem-vindo(a)!",
    lide: "Prepare-se para uma viagem pela história espacial do Brasil.",
    texto: "Neste jogo, você vai conhecer marcos, conquistas e curiosidades do Programa Espacial Brasileiro e testar seus conhecimentos em um quiz.",
    comoJogar: "Como jogar:",
    passos: [
      { icone: "livro", texto: "Leia a pílula de conhecimento." },
      { icone: "pergunta", texto: "Responda à pergunta com uma das opções." },
      { icone: "certo", texto: "Acerte e avance na contagem regressiva rumo ao espaço!" },
    ],
    chamada: "Vamos lá?",
    botao: "Iniciar contagem: T-6",
  },
  rotuloPilula: "Pílula de conhecimento",
  rotuloPergunta: "Pergunta {n} de {total}",
  rotuloUltimaTentativa: "Última tentativa",
  irParaPergunta: "Entendi! Ir para a pergunta",
  reverPilula: "Rever pílula",
  continuar: "Continuar a contagem: {proximo}",
  seguir: "Seguir em frente: {proximo}",
  autorizar: "Autorizar lançamento!",
  erro: {
    titulo: "Quase lá, tripulante!",
    texto: "Até os melhores engenheiros recalculam a rota.",
    rotuloDica: "Dica:",
  },
  erroFinal: {
    titulo: "Essa foi difícil, mas a missão continua!",
    respostaCerta: "A resposta certa é:",
    fecho: "Errar faz parte da ciência: o programa espacial brasileiro também aprendeu com cada tentativa.",
  },
  estrelas: {
    primeira: "2 estrelas na 1ª tentativa",
    segunda: "1 estrela na 2ª tentativa",
    nenhuma: "0 estrelas",
  },
  final: {
    titulo: "Lançamento autorizado!",
    destaque: "Missão cumprida.",
    placar: "Você conquistou {n} de {total} estrelas: {classificacao}.",
    texto: "O Brasil já tem bases, satélites e um astronauta. O próximo capítulo dessa história pode ter o seu nome.",
    botao: "Nova missão",
  },
  aguardando: {
    titulo: "Aguardando",
    destaque: "você, tripulante!",
    texto: "Toque na tela para continuar a missão.",
    aviso: "Em alguns segundos, o jogo será reiniciado.",
  },
};

// Cenas comuns até o artista mandar a arte separada de cada rodada (João, 07/12/2026): a base de
// lançamento em T-6 e T-5, a Terra vista da órbita de T-4 a T-1. Os nomes definitivos seguem o
// padrão assets/cenas/t6-pilula.jpg e assets/cenas/t6-resultado.jpg.
const CENA_BASE_DE_LANCAMENTO = "assets/cenas/boas-vindas.jpg";
const CENA_TERRA_EM_ORBITA = "assets/cenas/aguardando.jpg";

const RODADAS = [
  {
    marco: "T-6",
    tema: "Barreira do Inferno",
    cena: CENA_BASE_DE_LANCAMENTO,
    cenaResultado: CENA_BASE_DE_LANCAMENTO,
    pilula: {
      titulo: "O berço dos foguetes brasileiros",
      paragrafos: [
        "Tudo começou no litoral de Natal, no Rio Grande do Norte. Em 1965 nasceu o Centro de Lançamento da Barreira do Inferno, a primeira base de lançamento de foguetes do Brasil.",
        "Em 15 de dezembro daquele ano, o primeiro foguete subiu dali para estudar a alta atmosfera.",
        "Depois, foi de lá que voaram os foguetes brasileiros da família Sonda.",
      ],
    },
    pergunta: "Em que cidade fica a primeira base de lançamento de foguetes do Brasil?",
    opcoes: ["Natal (RN)", "São Paulo (SP)", "Brasília (DF)"],
    dica: "a base fica no litoral do Nordeste, de frente para o oceano Atlântico.",
    acerto: {
      titulo: "Isso, tripulante!",
      texto: "A Barreira do Inferno, em Natal, é o berço do Programa Espacial Brasileiro. Ela começou a operar em 1965, só oito anos depois do lançamento do Sputnik, o primeiro satélite da história.",
    },
    erroFinal: {
      resposta: "Natal (RN)",
      texto: "Foi lá, na Barreira do Inferno, que o Brasil lançou seus primeiros foguetes, em 1965.",
    },
  },
  {
    marco: "T-5",
    tema: "Alcântara e a Linha do Equador",
    cena: CENA_BASE_DE_LANCAMENTO,
    cenaResultado: CENA_BASE_DE_LANCAMENTO,
    pilula: {
      titulo: "O empurrão que vem da Terra",
      paragrafos: [
        "Em 1983, o Brasil criou o Centro de Lançamento de Alcântara, no Maranhão, a pouco mais de 2 graus ao sul da Linha do Equador.",
        "Perto do Equador, a superfície da Terra gira mais rápido: cerca de 1.670 km/h. Esse giro dá um empurrão extra ao foguete na hora da decolagem. Resultado: ele gasta menos combustível e pode levar mais carga.",
      ],
    },
    pergunta: "Por que Alcântara é um dos melhores lugares do mundo para lançar foguetes?",
    opcoes: [
      "Porque fica muito perto da Linha do Equador",
      "Porque é o ponto mais alto do Brasil",
      "Porque nunca chove na região",
    ],
    dica: "pense no giro da Terra. Onde ele é mais rápido?",
    acerto: {
      titulo: "Isso, tripulante!",
      texto: "Alcântara é estratégica porque fica muito perto da Linha do Equador. Ali, a rotação da Terra dá um empurrão extra ao foguete, reduz o consumo de combustível e permite levar mais carga ao espaço.",
    },
    erroFinal: {
      resposta: "Porque fica muito perto da Linha do Equador.",
      texto: "Lá, a rotação da Terra dá um impulso extra ao foguete, o que reduz o consumo de combustível e permite levar mais carga ao espaço.",
    },
  },
  {
    marco: "T-4",
    tema: "SCD-1, o primeiro satélite brasileiro",
    cena: CENA_TERRA_EM_ORBITA,
    cenaResultado: CENA_TERRA_EM_ORBITA,
    pilula: {
      titulo: "Um satélite que lê a chuva e os rios",
      icone: "satelite",
      paragrafos: [
        "Em 9 de fevereiro de 1993, o Brasil ganhou seu primeiro satélite: o SCD-1, projetado e construído pelo INPE. Ele subiu num foguete que foi lançado debaixo da asa de um avião!",
        "Lá de cima, o SCD-1 recebe informações de estações automáticas espalhadas pelo país, sobre chuva, nível dos rios e clima, e repassa tudo para os cientistas aqui na Terra.",
      ],
    },
    pergunta: "Qual é o trabalho do SCD-1 lá no espaço?",
    opcoes: [
      "Recolher dados sobre chuva, rios e clima.",
      "Transmitir canais de televisão.",
      "Fotografar outras galáxias.",
    ],
    dica: "o nome SCD quer dizer Satélite de Coleta de Dados. Que dados ele coleta?",
    acerto: {
      titulo: "Acertou!",
      texto: "E tem mais: o SCD-1 foi projetado para durar só um ano, mas passou dos 30 anos funcionando e chegou a ser reconhecido como o satélite em operação mais antigo do mundo. Engenharia brasileira de respeito!",
    },
    erroFinal: {
      resposta: "Recolher dados sobre chuva, rios e clima.",
      texto: "Essas informações ajudam na previsão do tempo e no cuidado com os rios do Brasil.",
    },
  },
  {
    marco: "T-3",
    tema: "CBERS, a parceria com a China",
    cena: CENA_TERRA_EM_ORBITA,
    cenaResultado: CENA_TERRA_EM_ORBITA,
    pilula: {
      titulo: "Dois países, um olhar sobre a Terra",
      icone: "globo",
      paragrafos: [
        "Em 1988, Brasil e China assinaram um acordo para construir juntos satélites que fotografam a Terra: a família CBERS. O primeiro foi lançado em 1999. As imagens ajudam a acompanhar florestas, plantações, rios e cidades. Desde 2004, o Brasil distribui essas imagens de graça pela internet para quem quiser usar.",
      ],
    },
    pergunta: "Com qual país o Brasil constrói os satélites da família CBERS?",
    opcoes: ["China", "Japão", "França"],
    dica: "é um país asiático com um dos maiores programas espaciais do planeta.",
    acerto: {
      titulo: "Muito bem!",
      texto: "O CBERS é um dos maiores exemplos de cooperação espacial entre países do Sul do mundo. E, ao liberar as imagens de graça, o Brasil se tornou o maior distribuidor de imagens de satélite do mundo naquela época.",
    },
    erroFinal: {
      resposta: "China",
      texto: "Brasil e China constroem juntos os satélites CBERS desde o acordo de 1988.",
    },
  },
  {
    marco: "T-2",
    tema: "Marcos Pontes e a Missão Centenário",
    cena: CENA_TERRA_EM_ORBITA,
    cenaResultado: CENA_TERRA_EM_ORBITA,
    pilula: {
      titulo: "Um brasileiro em órbita",
      paragrafos: [
        "Em 29 de março de 2006, Marcos Pontes, piloto da Força Aérea Brasileira nascido em Bauru (SP), decolou numa nave russa Soyuz rumo à Estação Espacial Internacional.",
        "Ele foi o primeiro brasileiro a ir ao espaço. A viagem recebeu o nome de Missão Centenário, em homenagem aos 100 anos do voo do 14-Bis, o avião de Santos-Dumont, em 1906.",
      ],
    },
    pergunta: "Por que a viagem de Marcos Pontes se chamou Missão Centenário?",
    opcoes: [
      "Em homenagem aos 100 anos do voo do 14-Bis",
      "Porque ele passou 100 dias no espaço",
      "Porque foi a 100ª missão à estação espacial",
    ],
    dica: "a missão homenageia um inventor brasileiro famoso pela aviação.",
    acerto: {
      titulo: "Exato!",
      destaque: "De Santos-Dumont ao espaço em 100 anos.",
      texto: "Na missão, que durou cerca de 10 dias, Marcos Pontes deu 155 voltas ao redor da Terra e realizou 8 experimentos científicos.",
    },
    erroFinal: {
      resposta: "Em homenagem aos 100 anos do voo do 14-Bis, de Santos-Dumont, realizado em 1906.",
      texto: "",
    },
  },
  {
    marco: "T-1",
    tema: "Amazonia-1, o satélite 100% brasileiro",
    cena: CENA_TERRA_EM_ORBITA,
    cenaResultado: CENA_TERRA_EM_ORBITA,
    pilula: {
      titulo: "Feito no Brasil, do começo ao fim",
      paragrafos: [
        "Em 28 de fevereiro de 2021, um foguete da Índia levou ao espaço o Amazonia-1. Depois de 12 anos de trabalho, ele se tornou o primeiro satélite de observação da Terra totalmente projetado, montado, testado e operado pelo Brasil.",
        "Sua missão é gerar imagens para monitorar os recursos naturais do país, especialmente a Floresta Amazônica.",
      ],
    },
    pergunta: "O que torna o Amazonia-1 um marco histórico?",
    opcoes: [
      "É o primeiro satélite de observação da Terra feito do começo ao fim pelo Brasil",
      "Foi o primeiro satélite lançado de Alcântara",
      "Foi o primeiro satélite a pousar na Lua",
    ],
    dica: "releia o começo da pílula. O que o Brasil fez sozinho pela primeira vez?",
    acerto: {
      titulo: "É isso!",
      destaque: "O Amazonia-1 mostrou que o Brasil domina todas as etapas de criação de um satélite.",
      texto: "Ele foi lançado da Índia porque o Brasil ainda não tem um foguete grande o suficiente para levá-lo. Esse é o próximo grande desafio!",
    },
    erroFinal: {
      resposta: "É o primeiro satélite de observação da Terra feito do começo ao fim pelo Brasil.",
      texto: "Ele foi lançado em 2021, a bordo de um foguete indiano.",
    },
  },
];
