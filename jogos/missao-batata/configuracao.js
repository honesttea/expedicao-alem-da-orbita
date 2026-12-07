"use strict";

/*
  Tudo que se ajusta depois do teste no tablet fica aqui: tempos, balanço do jogo,
  posições na arte de 1080x1920 e os arquivos de cada asset. Quando um asset definitivo
  chegar, basta trocar o caminho (ou tirar o null) e ajustar a posição.
*/
const CONFIGURACAO = {
  inatividadeSegundos: 60,

  // O palco é escalado pela largura, mas nunca mostra menos que esta altura da arte.
  alturaMinimaVisivel: 1600,

  tempo: {
    diaSegundos: 16,
    noiteSegundos: 10,
    transicaoSegundos: 1.6,
    // Tempo entre o anoitecer e o frio começar a prejudicar as plantas.
    folgaDoFrioSegundos: 2.5,
    falaCurtaSegundos: 4.5,
    pausaAntesDoResultadoSegundos: 1.8,
  },

  plantas: {
    perdaPorSedePorSegundo: 0.06,
    perdaPorFrioPorSegundo: 0.05,
    ganhoAoRegar: 0.1,
    batatasMinimas: 1,
    batatasMaximas: 5,
  },

  bateria: {
    inicial: 0.5,
    cargaPorSegundo: 0.04,
    consumoDoAquecedorPorSegundo: 0.06,
  },

  preparo: {
    // O canteiro inteiro precisa ficar molhado e adubado: a meta é 100% da área.
    coberturaParaLavar: 1,
    coberturaParaAdubar: 1,
    raioDaLavagem: 95,
    raioDoAdubo: 95,
    // A partir desta cobertura, brilhos apontam os trechos que ainda faltam.
    coberturaParaMostrarFaltantes: 0.75,
  },

  tempestade: {
    // A poeira passa pela janela por este tempo e deixa os painéis sujos para o jogador limpar.
    duracaoSegundos: 3.5,
    coberturaParaLimpar: 0.85,
    raioDaLimpeza: 40,
  },

  colheita: {
    distanciaParaArrancar: 130,
  },

  // Faixas do resultado, em batatas colhidas (máximo: 6 plantas x batatasMaximas).
  resultado: {
    otimoAPartirDe: 24,
    bomAPartirDe: 15,
  },

  /*
    Um item por Sol. "sede": planta (0 a 2 na fileira de trás, 3 a 5 na da frente) e o
    segundo do dia em que ela fica com sede. "estagio": 0 broto, 1 média, 2 com flores.
  */
  /*
    A poeira cobre os painéis todo dia a partir do Sol 2 (João, 04/12/2026). Nos Sóis 2 e 4
    ela vem depois da fala de abertura, para as duas falas não se atropelarem.
  */
  sois: [
    { estagio: 0, fala: "inicioDosSois", sede: [{ planta: 4, aos: 4 }, { planta: 0, aos: 9 }, { planta: 2, aos: 12 }] },
    {
      estagio: 1, fala: "comVoce", tempestadeAos: 5,
      sede: [{ planta: 1, aos: 1.5 }, { planta: 3, aos: 4 }, { planta: 5, aos: 8 }, { planta: 0, aos: 11 }, { planta: 2, aos: 13 }],
    },
    {
      estagio: 1, tempestadeAos: 1,
      sede: [{ planta: 0, aos: 3 }, { planta: 4, aos: 6 }, { planta: 2, aos: 9 }, { planta: 1, aos: 12 }],
    },
    {
      estagio: 2, fala: "flores", tempestadeAos: 6,
      sede: [{ planta: 5, aos: 2 }, { planta: 3, aos: 5 }, { planta: 1, aos: 8 }, { planta: 4, aos: 11 }, { planta: 0, aos: 13 }],
    },
  ],

  cena: {
    /*
      Enquanto o fundo da estufa não chega com o canteiro, o jogo põe o canteiro por cima
      (sprite da produtora refeito em alta no Nano Banana). A terra seca é a do sprite; ao lavar,
      o regador revela a versão molhada, como nos painéis sujos (João, 05/12/2026).
    */
    desenharCanteiro: true,
    canteiro: { x: 40, y: 1090, largura: 1000 },
    // Contorno do solo do sprite, convertido para a arte pela posição e largura do canteiro.
    // Fica um pouco para dentro da terra, para o adubo não passar por cima do metal.
    solo: [
      [245, 1150], [845, 1150], [935, 1202], [945, 1340], [936, 1362], [896, 1370],
      [204, 1370], [140, 1362], [132, 1340], [150, 1202],
    ],
    // Ponto da base do caule de cada planta e a escala da fileira (a de trás é menor).
    plantas: [
      { x: 330, y: 1222, escala: 0.82 },
      { x: 540, y: 1222, escala: 0.82 },
      { x: 750, y: 1222, escala: 0.82 },
      { x: 270, y: 1322, escala: 1 },
      { x: 540, y: 1322, escala: 1 },
      { x: 810, y: 1322, escala: 1 },
    ],
    // Sprites dos painéis solares lado a lado, por cima dos painéis do fundo (terminam na moldura da janela, em 1000).
    paineis: { x: 655, y: 896, largura: 425, altura: 104, quantidade: 3 },
    // Faixa da janela onde a poeira da tempestade passa.
    janela: { x: 0, y: 560, largura: 1080, altura: 460 },
  },

  /*
    Tamanho de cada ferramenta na tela, o ponto de onde sai a água ou o adubo (dentro da
    imagem) e quanto esse ponto fica acima do dedo, para o dedo não cobrir o jato.
    Ao trocar o marcador pelo sprite definitivo, conferir a ponta.
  */
  ferramentas: {
    // A lavagem do solo usa o mesmo regador da rega, num elemento próprio (João, 05/12/2026).
    regadorDoPreparo: { largura: 260, altura: 181, ponta: { x: 250, y: 54 }, acimaDoDedo: 110 },
    saco: { largura: 240, altura: 248, ponta: { x: 205, y: 150 }, acimaDoDedo: 120 },
    regador: { largura: 260, altura: 181, ponta: { x: 250, y: 54 }, acimaDoDedo: 130 },
  },

  assets: {
    fundos: {
      descanso: "assets/fundo-descanso.jpg",
      // Gerados pelo João no Nano Banana a partir do fundo-final.jpg (05/12/2026). O base (fim de tarde)
      // aparece no preparo e na colheita; a tela final continua com a caixa de batatas do fundo-final.
      base: "assets/fundo-base.jpg",
      resultado: "assets/fundo-final.jpg",
      // null: o jogo simula com um véu de cor por cima do fundo base.
      dia: "assets/fundo-dia.jpg",
      noite: "assets/fundo-noite.jpg",
      tempestade: "assets/fundo-tempestade.jpg",
    },
    logo: "assets/logo-missao-batata.png",
    // Narração da Cientista: <pasta><chave da fala>.mp3, gerada por ferramentas/narracao. Sem o arquivo, a fala fica só no balão.
    narracao: "assets/narracao/",
    // Sprites recortados da folha de assets da produtora (05/12/2026), em assets/sprites.
    avatar: "assets/sprites/cientista.png",
    // O saco já vem inclinado, com a boca para a direita, para despejar o adubo.
    saco: "assets/sprites/saco-adubo-despejando.png",
    regadorDoPreparo: "assets/sprites/regador.png",
    regador: "assets/sprites/regador.png",
    covaCoberta: "assets/sprites/cova-coberta.png",
    batataSemente: "assets/sprites/batata-semente.png",
    batataColhida: "assets/sprites/batata.png",
    plantas: ["assets/sprites/planta-broto.png", "assets/sprites/planta-media.png", "assets/sprites/planta-flores-roxas.png"],
    // Cada sprite preenche a caixa da planta; a escala é que deixa o broto menor que a planta adulta.
    escalaPorEstagio: [0.55, 0.9, 1.05],
    // assets/hd: sprites da folha refeitos em alta resolução no Nano Banana (Antigravity, 05/12/2026).
    canteiro: {
      seco: "assets/hd/canteiro-vazio.png",
      // Feito a partir do seco por ferramentas/molhar_terra.py, alinhado pixel a pixel.
      molhado: "assets/hd/canteiro-molhado.png",
    },
    paineis: {
      limpo: "assets/sprites/painel-limpo.png",
      sujo: "assets/sprites/painel-sujo.png",
    },
    aquecedor: {
      desligado: "assets/sprites/aquecedor-desligado.png",
      ligado: "assets/sprites/aquecedor-ligado.png",
    },
    gota: "assets/emoji/gota.png",
    floco: "assets/emoji/floco-de-neve.png",
    sol: "assets/emoji/sol.png",
    lua: "assets/emoji/lua.png",
    mao: "assets/emoji/mao-apontando.png",
  },
};
