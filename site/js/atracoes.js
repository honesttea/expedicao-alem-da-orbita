// Cada atração vira um ponto na trajetória, na ordem desta lista: pela estação e, dentro dela,
// pela ordem das placas em Braille do evento.
export const ATRACOES = [
  {
    id: "linha-do-tempo",
    nome: "A História da Exploração Espacial",
    estacao: "Estação 1",
    nomeDaEstacao: "Bases da Conquista & Ascensão",
    descricao:
      "Percorra os marcos da corrida espacial, do fim da Segunda Guerra Mundial ao telescópio Hubble. São três cápsulas, a Guerra Fria, o programa soviético e o programa americano, e cada marco se abre com texto, narração do Comandante, imagens e vídeos.",
    jogo: "../jogos/linha-do-tempo/",
  },
  {
    id: "quiz",
    nome: "Contagem Regressiva",
    estacao: "Estação 1",
    nomeDaEstacao: "Bases da Conquista & Ascensão",
    descricao:
      "Faça a contagem regressiva de T-6 a T-1 por seis marcos do Programa Espacial Brasileiro, da Barreira do Inferno ao Amazonia-1. Em cada etapa, leia a pílula de conhecimento e responda à pergunta: acertar na primeira tentativa vale duas estrelas, e na segunda, depois de uma dica, vale uma.",
    jogo: "../jogos/quiz/",
  },
  {
    id: "caca-planetas",
    nome: "Caça-planetas",
    estacao: "Estação 1",
    nomeDaEstacao: "Bases da Conquista & Ascensão",
    descricao:
      "Explore o Sistema Solar numa mesa interativa: gire os planetas, veja quanto pesaria a sua mochila e até onde chegaria o seu salto em cada um. Depois, resolva cinco charadas encontrando o corpo celeste certo e ganhe estrelas e carimbos no seu passaporte.",
    jogo: "../jogos/caca-planetas/",
  },
  {
    id: "missao-batata",
    nome: "Missão Batata",
    estacao: "Estação 3",
    nomeDaEstacao: "Nova Casa em Marte & Laboratório",
    descricao:
      "Ajude a cientista da base a cultivar batatas numa estufa em Marte. Molhe e adube o solo, plante as batatas e cuide delas por quatro Sóis: regue as plantas com sede, ligue o aquecedor nas noites frias e limpe os painéis solares depois das tempestades de poeira. Quanto melhor o cuidado, maior a colheita.",
    jogo: "../jogos/missao-batata/",
  },
  {
    id: "pouso-suave",
    nome: "Pouso Suave",
    estacao: "Estação 3",
    nomeDaEstacao: "Nova Casa em Marte & Laboratório",
    descricao:
      "Assuma os controles e pouse uma nave segurando o motor para frear. São três fases: um treino na Lua, um pouso em Marte, onde a gravidade é mais forte, e o Desafio Armstrong, com o combustível quase no fim, como no primeiro pouso da história.",
    jogo: "../jogos/pouso-suave/",
  },
];
