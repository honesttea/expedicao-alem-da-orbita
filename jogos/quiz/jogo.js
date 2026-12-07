"use strict";

/* Contagem Regressiva: quiz do Programa Espacial Brasileiro.
   Seis rodadas, de T-6 a T-1. Cada uma tem pílula, pergunta e até duas tentativas:
   2 estrelas na primeira, 1 na segunda (depois de uma dica), 0 se errar as duas.
   Tela de projeto: 1080x1920, retrato. Textos e ajustes em conteudo.js. */

const LARGURA_DA_ARTE = 1080;
const ALTURA_DA_ARTE = 1920;
const LETRAS = ["A", "B", "C", "D"];
const FATOR_MINIMO_DO_TEXTO = 0.62;

const parametros = new URLSearchParams(location.search);
const modoTotem = parametros.has("totem");

const palco = document.getElementById("palco");
const cenaFundo = document.getElementById("cena-fundo");
const cenaImagem = document.getElementById("cena-imagem");
const cenaPendente = document.getElementById("cena-pendente");
const marcaImagem = document.getElementById("marca-imagem");
const marcaTexto = document.getElementById("marca-texto");
const etiqueta = document.getElementById("etiqueta");
const conteudo = document.getElementById("conteudo");
const acoes = document.getElementById("acoes");
const aguardando = document.getElementById("aguardando");
const aguardandoProgresso = document.getElementById("aguardando-progresso");

const estado = {
  tela: "abertura",
  rodada: 0,
  tentativa: 1,
  opcaoDescartada: null,
  ordemDasOpcoes: [],
  estrelas: [],
  ultimoToque: performance.now(),
  avisoDesde: null,
};

/* Utilidades */

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function icone(nome, classe = "") {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("class", `icone ${classe}`.trim());
  svg.setAttribute("aria-hidden", "true");
  const uso = document.createElementNS("http://www.w3.org/2000/svg", "use");
  uso.setAttribute("href", `#${nome}`);
  svg.append(uso);
  return svg;
}

function selo(nomeDoIcone, variante = "") {
  const elemento = criar("span", `selo ${variante}`.trim());
  elemento.append(icone(nomeDoIcone));
  return elemento;
}

function preencher(modelo, valores) {
  return modelo.replace(/\{(\w+)\}/g, (_, chave) => valores[chave]);
}

function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function botao(texto, classe, aoTocar) {
  const elemento = criar("button", `botao ${classe}`, texto);
  elemento.type = "button";
  elemento.addEventListener("click", aoTocar);
  return elemento;
}

function painelDeEstrelas(quantidade, legenda) {
  const painel = criar("div", "estrelas");
  const fileira = criar("span", "estrelas__fileira");
  for (let i = 0; i < CONFIGURACAO.estrelasNaPrimeira; i += 1) {
    fileira.append(icone("estrela", i < quantidade ? "estrela--cheia" : "estrela--vazia"));
  }
  painel.append(fileira, criar("span", "estrelas__legenda", legenda));
  return painel;
}

/* Arte: a que ainda não existe vira um marcador visível */

function mostrarCena(caminho) {
  cenaPendente.hidden = true;
  cenaImagem.hidden = false;
  cenaImagem.onerror = () => {
    cenaImagem.hidden = true;
    cenaPendente.textContent = `[ARTE PENDENTE] ${caminho}`;
    cenaPendente.hidden = false;
  };
  if (cenaImagem.getAttribute("src") !== caminho) cenaImagem.src = caminho;
}

function prepararArteFixa() {
  cenaFundo.src = CONFIGURACAO.arte.fundo;
  cenaFundo.onerror = () => { cenaFundo.hidden = true; };
  const fundoBorrado = document.getElementById("fundo-borrado");
  fundoBorrado.src = CONFIGURACAO.arte.fundo;
  fundoBorrado.onerror = () => { fundoBorrado.hidden = true; };

  // A logo em imagem substitui a montada em texto quando existir.
  marcaImagem.onload = () => {
    marcaImagem.hidden = false;
    marcaTexto.hidden = true;
  };
  marcaImagem.src = CONFIGURACAO.arte.logo;

  const aguardandoCena = document.getElementById("aguardando-cena");
  aguardandoCena.src = CONFIGURACAO.arte.aguardando;
  aguardandoCena.onerror = () => { aguardandoCena.hidden = true; };
  document.getElementById("aguardando-titulo").textContent = TEXTOS.aguardando.titulo;
  document.getElementById("aguardando-destaque").textContent = TEXTOS.aguardando.destaque;
  document.getElementById("aguardando-texto").textContent = TEXTOS.aguardando.texto;
  document.getElementById("aguardando-aviso").textContent = TEXTOS.aguardando.aviso;
  document.getElementById("marca-chamada").textContent = TEXTOS.abertura.chamada;
}

/* Montagem das telas */

function trocarDeTela(tela, { cena, rodada } = {}) {
  estado.tela = tela;
  palco.dataset.tela = tela;
  conteudo.replaceChildren();
  acoes.replaceChildren();
  conteudo.style.setProperty("--fator", 1);
  if (cena) mostrarCena(cena);

  etiqueta.hidden = !rodada;
  if (rodada) {
    document.getElementById("etiqueta-marco").textContent = rodada.marco;
    document.getElementById("etiqueta-tema").textContent = rodada.tema;
  }
}

// Texto longo não pode invadir os botões: reduz a letra até caber.
// Nos botões, o rótulo fica numa linha só.
function encaixarTexto() {
  encolherAteCaber(conteudo, () => conteudo.scrollHeight > conteudo.clientHeight + 1);
  for (const botaoDaTela of acoes.querySelectorAll(".botao")) {
    encolherAteCaber(botaoDaTela, () => botaoDaTela.scrollWidth > botaoDaTela.clientWidth + 1);
  }
}

function encolherAteCaber(elemento, transborda) {
  let fator = 1;
  elemento.style.setProperty("--fator", fator);
  while (transborda() && fator > FATOR_MINIMO_DO_TEXTO) {
    fator -= 0.03;
    elemento.style.setProperty("--fator", fator.toFixed(2));
  }
}

function mostrarAbertura() {
  trocarDeTela("abertura", { cena: CONFIGURACAO.arte.abertura });
  const frase = criar("p", "abertura__frase", `${TEXTOS.abertura.frase} `);
  frase.append(criar("strong", "", TEXTOS.abertura.fraseDestaque));
  conteudo.append(
    criar("span", "traco"),
    frase,
    criar("span", "traco"),
    criar("p", "abertura__apoio", TEXTOS.abertura.apoio),
  );
  const chamada = botao(TEXTOS.abertura.botao, "botao--principal", mostrarBoasVindas);
  chamada.append(icone("icone-seta", "botao__seta"));
  acoes.append(chamada);
  encaixarTexto();
}

function mostrarBoasVindas() {
  estado.rodada = 0;
  estado.estrelas = [];
  estado.ordemDasOpcoes = RODADAS.map((rodada) => embaralhar(rodada.opcoes.map((_, indice) => indice)));

  const textos = TEXTOS.boasVindas;
  trocarDeTela("boas-vindas", { cena: CONFIGURACAO.arte.boasVindas });
  const passos = criar("ul", "passos");
  const nomesDosIcones = { livro: "icone-livro", pergunta: "icone-pergunta", certo: "icone-certo" };
  for (const passo of textos.passos) {
    const item = criar("li", "passo");
    item.append(selo(nomesDosIcones[passo.icone], "selo--pequeno"), criar("span", "", passo.texto));
    passos.append(item);
  }
  conteudo.append(
    criar("h1", "titulo titulo--boas-vindas", textos.titulo),
    criar("p", "lide", textos.lide),
    criar("p", "texto", textos.texto),
    criar("p", "rotulo-inclinado", textos.comoJogar),
    passos,
    criar("p", "chamada", textos.chamada),
  );
  acoes.append(botao(textos.botao, "botao--principal", () => mostrarPilula()));
  encaixarTexto();
}

function rodadaAtual() {
  return RODADAS[estado.rodada];
}

function mostrarPilula() {
  const rodada = rodadaAtual();
  trocarDeTela("pilula", { cena: rodada.cena, rodada });
  const cabecalho = criar("div", "cabecalho");
  if (rodada.pilula.icone) {
    const nomes = { satelite: "icone-satelite", globo: "icone-globo" };
    cabecalho.append(selo(nomes[rodada.pilula.icone]));
  }
  cabecalho.append(criar("h1", "titulo", rodada.pilula.titulo));
  conteudo.append(criar("p", "rotulo", TEXTOS.rotuloPilula), cabecalho);
  for (const paragrafo of rodada.pilula.paragrafos) conteudo.append(criar("p", "texto", paragrafo));
  acoes.append(botao(TEXTOS.irParaPergunta, "botao--principal", mostrarPergunta));
  encaixarTexto();
}

function mostrarPergunta() {
  const rodada = rodadaAtual();
  const naSegundaTentativa = estado.tentativa === 2;
  trocarDeTela("pergunta", { cena: rodada.cena, rodada });
  palco.dataset.tentativa = estado.tentativa;

  const rotulo = naSegundaTentativa
    ? TEXTOS.rotuloUltimaTentativa
    : preencher(TEXTOS.rotuloPergunta, { n: estado.rodada + 1, total: RODADAS.length });
  conteudo.append(criar("p", "rotulo", rotulo));

  if (naSegundaTentativa) {
    const retorno = criar("div", "cabecalho");
    const textos = criar("div", "cabecalho__textos");
    textos.append(criar("h1", "titulo titulo--retorno", TEXTOS.erro.titulo), criar("p", "texto", TEXTOS.erro.texto));
    retorno.append(selo("icone-errado"), textos);
    const dica = criar("div", "dica");
    const textoDaDica = criar("p", "texto");
    textoDaDica.append(criar("strong", "", `${TEXTOS.erro.rotuloDica} `), rodada.dica);
    dica.append(icone("icone-lampada", "dica__icone"), textoDaDica);
    conteudo.append(retorno, dica);
  }

  const pergunta = criar("div", "cabecalho");
  if (!naSegundaTentativa) pergunta.append(selo("icone-pergunta"));
  pergunta.append(criar("h2", naSegundaTentativa ? "pergunta pergunta--menor" : "pergunta", rodada.pergunta));
  conteudo.append(pergunta);

  const opcoes = criar("div", "opcoes");
  estado.ordemDasOpcoes[estado.rodada].forEach((indiceDaOpcao, posicao) => {
    const opcao = criar("button", "opcao");
    opcao.type = "button";
    opcao.append(criar("span", "opcao__letra", LETRAS[posicao]), criar("span", "opcao__texto", rodada.opcoes[indiceDaOpcao]));
    if (indiceDaOpcao === estado.opcaoDescartada) {
      opcao.classList.add("opcao--descartada");
      opcao.disabled = true;
      opcao.append(icone("icone-errado", "opcao__marca"));
    } else {
      opcao.addEventListener("click", () => responder(indiceDaOpcao));
    }
    opcoes.append(opcao);
  });
  conteudo.append(opcoes);

  acoes.append(botao(TEXTOS.reverPilula, "botao--secundario", mostrarPilula));
  acoes.firstChild.prepend(icone("icone-livro", "botao__icone"));
  encaixarTexto();
}

function responder(indiceDaOpcao) {
  const acertou = indiceDaOpcao === 0;
  if (acertou) {
    const estrelas = estado.tentativa === 1 ? CONFIGURACAO.estrelasNaPrimeira : CONFIGURACAO.estrelasNaSegunda;
    encerrarRodada(estrelas);
    mostrarAcerto(estrelas);
  } else if (estado.tentativa === 1) {
    estado.tentativa = 2;
    estado.opcaoDescartada = indiceDaOpcao;
    mostrarPergunta();
  } else {
    encerrarRodada(0);
    mostrarErroFinal();
  }
}

function encerrarRodada(estrelas) {
  estado.estrelas[estado.rodada] = estrelas;
  estado.tentativa = 1;
  estado.opcaoDescartada = null;
}

function botaoDeAvanco(modelo) {
  const ultima = estado.rodada === RODADAS.length - 1;
  const texto = ultima ? TEXTOS.autorizar : preencher(modelo, { proximo: RODADAS[estado.rodada + 1].marco });
  return botao(texto, "botao--principal", avancar);
}

function avancar() {
  if (estado.rodada === RODADAS.length - 1) {
    mostrarFinal();
    return;
  }
  estado.rodada += 1;
  mostrarPilula();
}

function mostrarAcerto(estrelas) {
  const rodada = rodadaAtual();
  trocarDeTela("acerto", { cena: rodada.cenaResultado, rodada });
  const cabecalho = criar("div", "cabecalho");
  cabecalho.append(selo("icone-certo", "selo--verde"), criar("h1", "titulo titulo--retorno", rodada.acerto.titulo));
  conteudo.append(cabecalho);
  if (rodada.acerto.destaque) conteudo.append(criar("p", "destaque", rodada.acerto.destaque));
  conteudo.append(criar("p", "texto", rodada.acerto.texto));
  const legenda = estrelas === CONFIGURACAO.estrelasNaPrimeira ? TEXTOS.estrelas.primeira : TEXTOS.estrelas.segunda;
  conteudo.append(painelDeEstrelas(estrelas, legenda));
  acoes.append(botaoDeAvanco(TEXTOS.continuar));
  encaixarTexto();
}

function mostrarErroFinal() {
  const rodada = rodadaAtual();
  trocarDeTela("erro-final", { cena: rodada.cenaResultado, rodada });
  const cabecalho = criar("div", "cabecalho");
  cabecalho.append(selo("icone-errado"), criar("h1", "titulo titulo--retorno", TEXTOS.erroFinal.titulo));
  const resposta = criar("div", "resposta-certa");
  resposta.append(icone("icone-certo", "resposta-certa__icone"), criar("span", "", rodada.erroFinal.resposta));
  conteudo.append(cabecalho, criar("p", "texto", TEXTOS.erroFinal.respostaCerta), resposta);
  if (rodada.erroFinal.texto) conteudo.append(criar("p", "texto", rodada.erroFinal.texto));
  conteudo.append(criar("p", "texto", TEXTOS.erroFinal.fecho), painelDeEstrelas(0, TEXTOS.estrelas.nenhuma));
  acoes.append(botaoDeAvanco(TEXTOS.seguir));
  encaixarTexto();
}

function classificar(total) {
  return CONFIGURACAO.classificacao.find((faixa) => total >= faixa.minimo).nome;
}

function mostrarFinal() {
  trocarDeTela("final", { cena: CONFIGURACAO.arte.final });
  const total = estado.estrelas.reduce((soma, estrelas) => soma + estrelas, 0);
  const maximo = RODADAS.length * CONFIGURACAO.estrelasNaPrimeira;
  const titulo = criar("h1", "titulo titulo--final", TEXTOS.final.titulo);
  titulo.append(criar("strong", "", TEXTOS.final.destaque));
  const placar = criar("div", "placar");
  const seloDaEstrela = criar("span", "selo selo--estrela");
  seloDaEstrela.append(icone("estrela", "estrela--cheia"));
  placar.append(seloDaEstrela, criar("p", "texto", preencher(TEXTOS.final.placar, {
    n: total, total: maximo, classificacao: classificar(total),
  })));
  conteudo.append(titulo, placar, criar("p", "texto texto--citacao", TEXTOS.final.texto));
  acoes.append(botao(TEXTOS.final.botao, "botao--principal", mostrarAbertura));
  encaixarTexto();
}

/* Palco: a arte de 1080x1920 cabe inteira na tela, centralizada */

function ajustarEscala() {
  const escala = Math.min(window.innerWidth / LARGURA_DA_ARTE, window.innerHeight / ALTURA_DA_ARTE);
  palco.style.setProperty("--escala", escala);
}

/* Totem: inatividade e bloqueios */

function abrirAviso() {
  estado.avisoDesde = performance.now();
  aguardando.hidden = false;
}

function fecharAviso() {
  estado.avisoDesde = null;
  aguardando.hidden = true;
}

function verificarInatividade() {
  if (!modoTotem || estado.tela === "abertura") return;
  const agora = performance.now();
  if (estado.avisoDesde !== null) {
    const passado = (agora - estado.avisoDesde) / 1000;
    aguardandoProgresso.style.strokeDashoffset = Math.min(100, (passado / CONFIGURACAO.avisoSegundos) * 100);
    if (passado >= CONFIGURACAO.avisoSegundos) {
      fecharAviso();
      mostrarAbertura();
    }
    return;
  }
  const parado = (agora - estado.ultimoToque) / 1000;
  if (estado.tela === "final" && parado >= CONFIGURACAO.inatividadeFinalSegundos) {
    mostrarAbertura();
  } else if (estado.tela !== "final" && parado >= CONFIGURACAO.inatividadeSegundos) {
    aguardandoProgresso.style.strokeDashoffset = 0;
    abrirAviso();
  }
}

document.addEventListener("pointerdown", (evento) => {
  estado.ultimoToque = performance.now();
  if (estado.avisoDesde !== null) {
    evento.preventDefault();
    evento.stopPropagation();
    fecharAviso();
  }
}, { capture: true });

// Toque em qualquer lugar da abertura embarca.
palco.addEventListener("click", (evento) => {
  if (estado.tela === "abertura" && !evento.target.closest("button")) mostrarBoasVindas();
});

document.addEventListener("contextmenu", (evento) => evento.preventDefault());
document.addEventListener("gesturestart", (evento) => evento.preventDefault());

/* Início */

async function iniciar() {
  prepararArteFixa();
  ajustarEscala();
  window.addEventListener("resize", ajustarEscala);
  await Promise.all([
    document.fonts.load("italic 700 60px 'Barlow Condensed'"),
    document.fonts.load("500 40px Barlow"),
  ]).catch(() => {});
  mostrarAbertura();
  setInterval(verificarInatividade, 250);
}

iniciar();
