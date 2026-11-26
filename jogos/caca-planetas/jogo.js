"use strict";

const INATIVIDADE_SEGUNDOS = 90;
const ESTRELAS_POR_CHARADA = 3;
const SEGUNDOS_PARA_PARAR_AS_ORBITAS = 1.4;

/*
  Posições na arte de 1920x1080. O Sol fica no centro das órbitas; cada corpo tem o raio
  horizontal da sua órbita (a vertical é achatada pela perspectiva), o diâmetro na tela,
  o período da volta animada e o ângulo em que ele para durante a caça, escolhido para
  nenhum corpo encostar no outro.
*/
const CENTRO_DO_SISTEMA = { x: 680, y: 560 };
/* A órbita de Mercúrio passa por fora do disco do Sol: o raio vertical dela (205 x 0,5) é maior que o do Sol (90). */
const ACHATAMENTO_DAS_ORBITAS = 0.5;
const LAYOUT_DO_SISTEMA = {
  sol:      { raioOrbita: 0,   diametro: 180, segundosPorVolta: 0,   anguloDaCaca: 0 },
  mercurio: { raioOrbita: 205, diametro: 68,  segundosPorVolta: 100, anguloDaCaca: 0 },
  venus:    { raioOrbita: 255, diametro: 89,  segundosPorVolta: 150, anguloDaCaca: 175 },
  terra:    { raioOrbita: 305, diametro: 98,  segundosPorVolta: 200, anguloDaCaca: 60 },
  marte:    { raioOrbita: 355, diametro: 81,  segundosPorVolta: 275, anguloDaCaca: 235 },
  jupiter:  { raioOrbita: 425, diametro: 157, segundosPorVolta: 400, anguloDaCaca: 310 },
  saturno:  { raioOrbita: 495, diametro: 102, segundosPorVolta: 525, anguloDaCaca: 145 },
  urano:    { raioOrbita: 555, diametro: 98,  segundosPorVolta: 650, anguloDaCaca: 20 },
  netuno:   { raioOrbita: 605, diametro: 98,  segundosPorVolta: 750, anguloDaCaca: 265 },
  plutao:   { raioOrbita: 650, diametro: 60,  segundosPorVolta: 850, anguloDaCaca: 55 },
};
const AREA_MINIMA_DE_TOQUE = 120;
const FRACAO_NO_CARIMBO = { padrao: 0.74, saturno: 0.4, sol: 0.55 };

const parametros = new URLSearchParams(location.search);
const modoTotem = parametros.has("totem");

const porId = (id) => document.getElementById(id);

const estado = {
  tela: "inicio",
  corpos: {},
  conteudo: null,
  missao: null,
  respostasDaUltimaMissao: [],
  corpoAberto: null,
  orbitasParadas: false,
};

/* Órbitas */

const angulos = {};
let ultimoQuadroMs = performance.now();
let paradaInicioMs = null;
let angulosNaParada = {};

function radianos(graus) {
  return (graus * Math.PI) / 180;
}

function posicaoNaOrbita(id, anguloGraus) {
  const { raioOrbita } = LAYOUT_DO_SISTEMA[id];
  return {
    x: CENTRO_DO_SISTEMA.x + raioOrbita * Math.cos(radianos(anguloGraus)),
    y: CENTRO_DO_SISTEMA.y + raioOrbita * ACHATAMENTO_DAS_ORBITAS * Math.sin(radianos(anguloGraus)),
  };
}

function menorDiferencaAngular(de, para) {
  return ((((para - de) % 360) + 540) % 360) - 180;
}

function suavizar(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function atualizarOrbitas(agoraMs) {
  const segundos = (agoraMs - ultimoQuadroMs) / 1000;
  ultimoQuadroMs = agoraMs;
  const progressoParada = paradaInicioMs === null
    ? null
    : Math.min((agoraMs - paradaInicioMs) / (SEGUNDOS_PARA_PARAR_AS_ORBITAS * 1000), 1);

  for (const [id, layout] of Object.entries(LAYOUT_DO_SISTEMA)) {
    if (!layout.raioOrbita) continue;
    if (estado.orbitasParadas) {
      const inicio = angulosNaParada[id];
      angulos[id] = inicio + menorDiferencaAngular(inicio, layout.anguloDaCaca) * suavizar(progressoParada);
    } else {
      angulos[id] = (angulos[id] + (360 / layout.segundosPorVolta) * segundos) % 360;
    }
    posicionarCorpo(id, posicaoNaOrbita(id, angulos[id]));
    apontarLuzDoSol(id, angulos[id]);
  }
}

/*
  O mapa é o plano das órbitas visto de cima, inclinado: o achatamento vertical das elipses
  é o seno da elevação da câmera. Com isso dá para saber a direção real do Sol em 3D:
  quem está na frente do Sol (embaixo) recebe luz por trás e mostra o lado escuro;
  quem está atrás (em cima) mostra o lado iluminado. São as fases, como as da Lua.
*/
const SENO_DA_ELEVACAO = ACHATAMENTO_DAS_ORBITAS;
const COSSENO_DA_ELEVACAO = Math.sqrt(1 - SENO_DA_ELEVACAO * SENO_DA_ELEVACAO);

function apontarLuzDoSol(id, anguloGraus) {
  const lateral = Math.cos(radianos(anguloGraus));
  const profundidade = Math.sin(radianos(anguloGraus));
  const x = -lateral;
  const y = profundidade * SENO_DA_ELEVACAO;
  const z = -profundidade * COSSENO_DA_ELEVACAO;
  document.querySelector(`.corpo[data-corpo="${id}"] .esfera`).dataset.luz =
    `${x.toFixed(3)} ${y.toFixed(3)} ${z.toFixed(3)}`;
}

function posicionarCorpo(id, { x, y }) {
  const elemento = document.querySelector(`.corpo[data-corpo="${id}"]`);
  const tamanho = Math.max(LAYOUT_DO_SISTEMA[id].diametro, AREA_MINIMA_DE_TOQUE);
  elemento.style.transform = `translate(${(x - tamanho / 2) / 16}rem, ${(y - tamanho / 2) / 16}rem)`;
  elemento.style.zIndex = Math.round(y);
}

function pararOrbitas() {
  if (estado.orbitasParadas) return;
  estado.orbitasParadas = true;
  angulosNaParada = { ...angulos };
  paradaInicioMs = performance.now();
}

function soltarOrbitas() {
  estado.orbitasParadas = false;
  paradaInicioMs = null;
}

function montarSistema() {
  const svg = porId("orbitas");
  const corpos = porId("corpos");
  for (const [id, layout] of Object.entries(LAYOUT_DO_SISTEMA)) {
    if (layout.raioOrbita) {
      /* Duas elipses por órbita: um halo largo e suave e a linha fina por cima. Plutão, planeta-anão, fica tracejado. */
      ["orbita-halo", "orbita-linha"].forEach((classe) => {
        const elipse = document.createElementNS("http://www.w3.org/2000/svg", "ellipse");
        elipse.setAttribute("class", id === "plutao" ? `${classe} orbita-tracejada` : classe);
        elipse.setAttribute("cx", CENTRO_DO_SISTEMA.x);
        elipse.setAttribute("cy", CENTRO_DO_SISTEMA.y);
        elipse.setAttribute("rx", layout.raioOrbita);
        elipse.setAttribute("ry", layout.raioOrbita * ACHATAMENTO_DAS_ORBITAS);
        svg.append(elipse);
      });
    }

    const tamanho = Math.max(layout.diametro, AREA_MINIMA_DE_TOQUE) / 16;
    const botao = criar("button", "corpo");
    botao.type = "button";
    botao.dataset.corpo = id;
    botao.style.width = botao.style.height = `${tamanho}rem`;
    botao.setAttribute("aria-label", estado.corpos[id].nome);

    const esfera = criar("span", "esfera");
    esfera.dataset.esfera = id;
    esfera.style.width = esfera.style.height = `${layout.diametro / 16}rem`;

    botao.append(esfera, criar("span", "corpo-nome", estado.corpos[id].nome));
    corpos.append(botao);

    angulos[id] = layout.anguloDaCaca;
    if (layout.raioOrbita) posicionarCorpo(id, posicaoNaOrbita(id, angulos[id]));
    else posicionarCorpo(id, CENTRO_DO_SISTEMA);
  }
}

/* Utilitários */

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function doisDigitos(numero) {
  return String(numero).padStart(2, "0");
}

function embaralhar(lista) {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
}

function iconesDeEstrela(total, preenchidas) {
  return Array.from({ length: total }, (_, indice) => {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    if (indice >= preenchidas) svg.classList.add("vazia");
    const uso = document.createElementNS("http://www.w3.org/2000/svg", "use");
    uso.setAttribute("href", "#icone-estrela");
    svg.append(uso);
    return svg;
  });
}

function mostrarTela(nome) {
  estado.tela = nome;
  document.body.dataset.tela = nome;
  document.querySelectorAll(".tela").forEach((tela) => {
    tela.hidden = tela.id !== `tela-${nome}`;
  });
}

function marcarEsfera(elemento, id) {
  elemento.dataset.esfera = id;
}

/* Contador do dia (só no totem, guardado no próprio aparelho) */

const CHAVE_DO_CONTADOR = "caca-planetas:descobertas-do-dia";

function hoje() {
  const agora = new Date();
  return `${agora.getFullYear()}-${doisDigitos(agora.getMonth() + 1)}-${doisDigitos(agora.getDate())}`;
}

function lerContador() {
  try {
    const salvo = JSON.parse(localStorage.getItem(CHAVE_DO_CONTADOR));
    return salvo && salvo.data === hoje() ? salvo.total : 0;
  } catch {
    return 0;
  }
}

function somarAoContador() {
  if (!modoTotem) return;
  try {
    localStorage.setItem(CHAVE_DO_CONTADOR, JSON.stringify({ data: hoje(), total: lerContador() + 1 }));
  } catch {
    /* Sem armazenamento disponível, o contador só não aumenta. */
  }
}

/* Fluxo */

function quantidadeDeCharadas() {
  const respostas = new Set(estado.conteudo.charadas.map((charada) => charada.resposta));
  return Math.min(estado.conteudo.charadas_por_missao, respostas.size);
}

function voltarAoInicio() {
  porId("confirmar-reinicio").hidden = true;
  estado.missao = null;
  estado.corpoAberto = null;
  limparBrilho();
  soltarOrbitas();
  const quantidade = quantidadeDeCharadas();
  porId("inicio-meta").textContent =
    `${doisDigitos(quantidade)} charadas · até ${quantidade * ESTRELAS_POR_CHARADA} estrelas`;
  porId("contador-do-dia").hidden = !modoTotem;
  const total = lerContador();
  porId("contador-valor").textContent = `${total.toLocaleString("pt-BR")} ${total === 1 ? "descoberta" : "descobertas"}`;
  mostrarTela("inicio");
}

function abrirBriefing() {
  pararOrbitas();
  porId("briefing-quantidade").textContent = doisDigitos(quantidadeDeCharadas());
  mostrarTela("briefing");
}

function sortearCharadas() {
  const usadasAntes = new Set(estado.respostasDaUltimaMissao);
  const ordenadas = embaralhar(estado.conteudo.charadas)
    .sort((a, b) => Number(usadasAntes.has(a.resposta)) - Number(usadasAntes.has(b.resposta)));
  const escolhidas = [];
  for (const charada of ordenadas) {
    if (escolhidas.some((escolhida) => escolhida.resposta === charada.resposta)) continue;
    escolhidas.push(charada);
    if (escolhidas.length === quantidadeDeCharadas()) break;
  }
  return escolhidas;
}

function iniciarMissao() {
  pararOrbitas();
  const charadas = sortearCharadas();
  estado.respostasDaUltimaMissao = charadas.map((charada) => charada.resposta);
  estado.missao = { charadas, indice: 0, erros: 0, estrelas: 0, descobertos: [] };
  mostrarCharada();
}

function charadaAtual() {
  return estado.missao.charadas[estado.missao.indice];
}

function estrelasPossiveis() {
  return estado.missao.charadas.length * ESTRELAS_POR_CHARADA;
}

function mostrarCharada() {
  const missao = estado.missao;
  const charada = charadaAtual();
  porId("charada-numero").textContent = doisDigitos(missao.indice + 1);
  porId("charada-total").textContent = doisDigitos(missao.charadas.length);
  porId("charada-texto").textContent = charada.texto;
  porId("charada-complemento").textContent = charada.complemento || "";
  porId("charada-complemento").hidden = !charada.complemento;
  porId("charada-estrelas").textContent = `${doisDigitos(missao.estrelas)} / ${estrelasPossiveis()} estrelas`;

  const radarLigado = missao.erros >= 2;
  porId("aviso-radar").hidden = !radarLigado;
  limparBrilho();
  if (radarLigado) document.querySelector(`.corpo[data-corpo="${charada.resposta}"]`).classList.add("brilhando");

  mostrarTela("charada");
}

function limparBrilho() {
  document.querySelectorAll(".corpo.brilhando").forEach((corpo) => corpo.classList.remove("brilhando"));
}

function abrirFicha(id) {
  const corpo = estado.corpos[id];
  estado.corpoAberto = id;
  marcarEsfera(porId("ficha-esfera"), id);
  zerarGiroDaFicha();
  porId("ficha-nome").textContent = corpo.nome;
  porId("ficha-tipo").textContent = corpo.tipo;

  porId("ficha-dados").replaceChildren(...corpo.dados.map(({ rotulo, valor }) => {
    const caixa = criar("div", "caixa");
    caixa.append(criar("p", "rotulo", rotulo), criar("p", "caixa-valor", valor));
    return caixa;
  }));
  porId("ficha-curiosidades").replaceChildren(...corpo.curiosidades.map((texto) => criar("li", "", texto)));

  const temComparacoes = Boolean(corpo.mochila && corpo.salto);
  porId("ficha-comparacoes").hidden = !temComparacoes;
  if (temComparacoes) {
    porId("ficha-mochila").textContent = corpo.mochila;
    porId("ficha-salto").textContent = corpo.salto;
  }
  porId("ficha-missoes").textContent = corpo.missoes;
  animarCardsDaFicha();

  const emMissao = Boolean(estado.missao);
  porId("botao-confirmar").hidden = !emMissao;
  mostrarTela("ficha");
}

/*
  Leitura de telemetria: os dígitos de cada valor rodam e vão travando da esquerda para a
  direita até formar o valor da ficha. Letras e pontuação ficam paradas; o texto final é
  sempre exatamente o da ficha. Os atrasos acompanham a entrada escalonada do CSS.
*/
const MS_ENTRE_CARDS = 90;
const MS_ANTES_DO_PRIMEIRO_CARD = 150;
const MS_DA_LEITURA = 650;
let leiturasEmAndamento = [];

function animarCardsDaFicha() {
  leiturasEmAndamento.forEach(clearInterval);
  leiturasEmAndamento = [];
  const cards = document.querySelectorAll("#tela-ficha .caixa");
  cards.forEach((card, ordem) => {
    card.style.setProperty("--ordem", ordem);
    const atrasoDoCard = MS_ANTES_DO_PRIMEIRO_CARD + ordem * MS_ENTRE_CARDS;
    const valor = card.querySelector(".caixa-valor");
    if (valor) lerValor(valor, atrasoDoCard + 100);
    const kg = pesoDaMochila(estado.corpos[estado.corpoAberto]);
    if (!Number.isFinite(kg)) return;
    if (card.classList.contains("caixa-mochila")) moverPonteiroDaBalanca(kg, atrasoDoCard + 300);
    if (card.classList.contains("caixa-salto")) desenharSalto(kg, atrasoDoCard + 300);
  });
}

function pesoDaMochila(corpo) {
  return Number.parseFloat((corpo.mochila || "").replace(",", "."));
}

/*
  Gráfico do salto: duas barras, a da Terra (referência) e a do corpo aberto.
  A altura do salto é inversamente proporcional à gravidade, e a mochila da ficha já mede
  a gravidade (5 kg na Terra). Então a razão é 5 / peso da mochila: nenhum número novo.
  Dá 2,6 em Marte e Mercúrio e cerca de 16 em Plutão, como o texto da ficha.
  Acima do que cabe no card, a barra encosta no topo e ganha uma seta.
*/
const CHAO_DO_GRAFICO = 60;
const ALTURA_DO_SALTO_NA_TERRA = 15;
const ALTURA_MAXIMA_DO_GRAFICO = 54;

function desenharSalto(kgDaMochila, atrasoMs) {
  const razao = KG_NA_TERRA / kgDaMochila;
  const alturaReal = ALTURA_DO_SALTO_NA_TERRA * razao;
  const altura = Math.min(alturaReal, ALTURA_MAXIMA_DO_GRAFICO);
  const barra = porId("salto-barra-corpo");
  barra.setAttribute("y", CHAO_DO_GRAFICO - altura);
  barra.setAttribute("height", altura);
  porId("salto-seta").toggleAttribute("hidden", alturaReal <= ALTURA_MAXIMA_DO_GRAFICO);
  porId("salto-rotulo-corpo").textContent = estado.corpos[estado.corpoAberto].nome.toLocaleUpperCase("pt-BR");

  [porId("salto-barra-terra"), barra].forEach((elemento, posicao) => {
    elemento.classList.remove("crescendo");
    elemento.getBoundingClientRect();
    elemento.style.animationDelay = `${atrasoMs + posicao * 250}ms`;
    elemento.classList.add("crescendo");
  });
}

/*
  Balança da mochila: escala de 0 a 15 kg em meio círculo, com a marca da Terra (5 kg).
  O ponteiro começa na Terra e vai até o peso no corpo aberto, com um leve balanço no fim,
  como uma balança de verdade.
*/
const KG_NA_TERRA = 5;
const KG_MAXIMO_DA_BALANCA = 15;
const CENTRO_DA_BALANCA = { x: 60, y: 62 };
const RAIO_DA_BALANCA = 50;
let esperaDoPonteiro = null;

function anguloNaBalanca(kg) {
  return (Math.min(Math.max(kg, 0), KG_MAXIMO_DA_BALANCA) / KG_MAXIMO_DA_BALANCA) * 180 - 90;
}

function pontoNaBalanca(kg, raio) {
  const radianosDaMarca = Math.PI - (kg / KG_MAXIMO_DA_BALANCA) * Math.PI;
  return {
    x: CENTRO_DA_BALANCA.x + raio * Math.cos(radianosDaMarca),
    y: CENTRO_DA_BALANCA.y - raio * Math.sin(radianosDaMarca),
  };
}

function montarBalanca() {
  const svg = "http://www.w3.org/2000/svg";
  const marcas = porId("balanca-marcas");
  for (let kg = 0; kg <= KG_MAXIMO_DA_BALANCA; kg++) {
    const maior = kg % 5 === 0;
    const terra = kg === KG_NA_TERRA;
    const externo = pontoNaBalanca(kg, RAIO_DA_BALANCA);
    const interno = pontoNaBalanca(kg, RAIO_DA_BALANCA - (maior ? 8 : 4));
    const marca = document.createElementNS(svg, "line");
    marca.setAttribute("class", `balanca-marca${maior ? " maior" : ""}${terra ? " terra" : ""}`);
    marca.setAttribute("x1", externo.x);
    marca.setAttribute("y1", externo.y);
    marca.setAttribute("x2", interno.x);
    marca.setAttribute("y2", interno.y);
    marcas.append(marca);

    if (maior) {
      const lugar = pontoNaBalanca(kg, RAIO_DA_BALANCA - 15);
      const numero = document.createElementNS(svg, "text");
      numero.setAttribute("class", `balanca-numero${terra ? " terra" : ""}`);
      numero.setAttribute("x", lugar.x);
      numero.setAttribute("y", lugar.y + 3);
      numero.textContent = kg;
      marcas.append(numero);
    }
  }
  const lugarDaTerra = pontoNaBalanca(KG_NA_TERRA, RAIO_DA_BALANCA + 8);
  const rotuloTerra = document.createElementNS(svg, "text");
  rotuloTerra.setAttribute("class", "balanca-numero terra");
  rotuloTerra.setAttribute("x", lugarDaTerra.x - 4);
  rotuloTerra.setAttribute("y", lugarDaTerra.y);
  rotuloTerra.textContent = "TERRA";
  marcas.append(rotuloTerra);
}

function moverPonteiroDaBalanca(kg, atrasoMs) {
  const ponteiro = porId("balanca-ponteiro");
  clearTimeout(esperaDoPonteiro);
  ponteiro.style.transition = "none";
  ponteiro.style.transform = `rotate(${anguloNaBalanca(KG_NA_TERRA)}deg)`;
  esperaDoPonteiro = setTimeout(() => {
    ponteiro.style.transition = "transform 1.3s cubic-bezier(0.34, 1.4, 0.5, 1)";
    ponteiro.style.transform = `rotate(${anguloNaBalanca(kg)}deg)`;
  }, atrasoMs);
}

function lerValor(elemento, atrasoMs) {
  const final = elemento.textContent;
  if (!/\d/.test(final)) return;
  const embaralhar = (travados) => [...final].map((caractere, posicao) =>
    /\d/.test(caractere) && posicao >= travados ? String(Math.floor(Math.random() * 10)) : caractere).join("");

  elemento.textContent = embaralhar(0);
  const inicio = performance.now() + atrasoMs;
  const leitura = setInterval(() => {
    const progresso = (performance.now() - inicio) / MS_DA_LEITURA;
    if (progresso < 0) return;
    if (progresso >= 1) {
      elemento.textContent = final;
      clearInterval(leitura);
      return;
    }
    elemento.textContent = embaralhar(Math.floor(progresso * final.length));
  }, 45);
  leiturasEmAndamento.push(leitura);
}

function fecharFicha() {
  if (estado.missao) mostrarCharada();
  else voltarAoInicio();
}

function confirmarDescoberta() {
  const missao = estado.missao;
  const charada = charadaAtual();
  const escolhido = estado.corpoAberto;

  if (escolhido === charada.resposta) {
    const ganho = Math.max(1, ESTRELAS_POR_CHARADA - missao.erros);
    missao.estrelas += ganho;
    missao.descobertos.push(escolhido);
    somarAoContador();
    mostrarDescoberta(escolhido, ganho);
  } else {
    missao.erros += 1;
    mostrarErro(escolhido);
  }
}

function mostrarErro(escolhido) {
  const missao = estado.missao;
  marcarEsfera(porId("erro-esfera"), escolhido);
  porId("erro-conheceu").textContent = `Mas você acabou de conhecer ${estado.corpos[escolhido].nome}!`;
  if (missao.erros === 1) {
    porId("erro-pista-rotulo").textContent = "Pista 01";
    porId("erro-pista").textContent = charadaAtual().pista;
  } else {
    porId("erro-pista-rotulo").textContent = "Radares detectaram um sinal";
    porId("erro-pista").textContent = "Procure o corpo celeste que está brilhando.";
  }
  mostrarTela("erro");
}

function mostrarDescoberta(id, ganho) {
  const missao = estado.missao;
  const corpo = estado.corpos[id];
  marcarEsfera(porId("descoberta-esfera"), id);
  porId("descoberta-encontrou").textContent = `Você encontrou ${corpo.nome.toLocaleUpperCase("pt-BR")}!`;
  porId("descoberta-frase").textContent = charadaAtual().descoberta || corpo.curiosidades[0];
  porId("descoberta-estrelas").replaceChildren(...iconesDeEstrela(ESTRELAS_POR_CHARADA, ganho));
  porId("descoberta-ganho").textContent = `+ ${ganho} ${ganho === 1 ? "estrela" : "estrelas"} nesta charada`;

  const ultima = missao.indice === missao.charadas.length - 1;
  porId("botao-seguir").firstChild.textContent = ultima ? "Ver passaporte " : "Próxima charada ";
  mostrarTela("descoberta");
}

function seguirDepoisDaDescoberta() {
  const missao = estado.missao;
  if (missao.indice === missao.charadas.length - 1) return mostrarPassaporte();
  missao.indice += 1;
  missao.erros = 0;
  mostrarCharada();
}

function classificacaoPara(estrelas) {
  return estado.conteudo.classificacoes
    .filter((faixa) => estrelas >= faixa.estrelas_minimas)
    .sort((a, b) => b.estrelas_minimas - a.estrelas_minimas)[0].titulo;
}

function mostrarPassaporte() {
  const missao = estado.missao;
  porId("passaporte-carimbos").replaceChildren(...missao.descobertos.map((id) => {
    const carimbo = criar("div", "carimbo");
    const moldura = criar("div", "carimbo-moldura");
    const esfera = criar("canvas", "esfera");
    esfera.dataset.esfera = id;
    esfera.dataset.copiar = "";
    esfera.dataset.fracao = FRACAO_NO_CARIMBO[id] || FRACAO_NO_CARIMBO.padrao;
    moldura.append(esfera);
    carimbo.append(moldura, criar("p", "carimbo-nome", estado.corpos[id].nome));
    return carimbo;
  }));

  const possiveis = estrelasPossiveis();
  porId("passaporte-estrelas").textContent = `${missao.estrelas} / ${possiveis}`;
  porId("passaporte-icones").replaceChildren(...iconesDeEstrela(5, Math.round((missao.estrelas / possiveis) * 5)));
  porId("passaporte-classificacao").textContent = classificacaoPara(missao.estrelas);
  porId("passaporte-mensagem").textContent = estado.conteudo.mensagem_final;
  mostrarTela("passaporte");
}

function pedirReinicio() {
  if (estado.tela === "inicio") return voltarAoInicio();
  porId("confirmar-reinicio").hidden = false;
}

/* Inatividade (só no totem) */

let temporizadorInatividade = null;

function reiniciarInatividade() {
  if (!modoTotem) return;
  clearTimeout(temporizadorInatividade);
  temporizadorInatividade = setTimeout(voltarAoInicio, INATIVIDADE_SEGUNDOS * 1000);
}

/*
  Giro com o dedo na ficha: arrastar na horizontal gira o corpo no próprio eixo;
  na vertical, inclina para mostrar mais um polo ou o outro. Ao soltar, o giro segue
  por inércia e vai parando, e a inclinação volta devagar para a posição normal.
*/
const INCLINACAO_MANUAL_MAXIMA = 1.1;
const SEGUNDOS_PARA_A_INERCIA_ACABAR = 0.6;
const SEGUNDOS_PARA_A_INCLINACAO_VOLTAR = 1.2;

const giroDaFicha = { giro: 0, inclinacao: 0, velocidade: 0, arrastando: false, ultimoX: 0, ultimoY: 0, ultimoMs: 0 };

function zerarGiroDaFicha() {
  Object.assign(giroDaFicha, { giro: 0, inclinacao: 0, velocidade: 0, arrastando: false });
  porId("ficha-dica-giro").classList.remove("usada");
  aplicarGiroDaFicha();
}

function aplicarGiroDaFicha() {
  const esfera = porId("ficha-esfera");
  esfera.dataset.giro = giroDaFicha.giro.toFixed(4);
  esfera.dataset.inclinacao = giroDaFicha.inclinacao.toFixed(4);
}

function atualizarGiroDaFicha(segundos) {
  if (estado.tela !== "ficha" || giroDaFicha.arrastando) return;
  giroDaFicha.giro += giroDaFicha.velocidade * segundos;
  giroDaFicha.velocidade *= Math.exp(-segundos / SEGUNDOS_PARA_A_INERCIA_ACABAR);
  giroDaFicha.inclinacao *= Math.exp(-segundos / SEGUNDOS_PARA_A_INCLINACAO_VOLTAR);
  aplicarGiroDaFicha();
}

function ligarGiroDaFicha() {
  const area = document.querySelector("#tela-ficha .area-destaque");
  const raioDaEsfera = () => porId("ficha-esfera").getBoundingClientRect().width / 2 || 1;

  area.addEventListener("pointerdown", (evento) => {
    try {
      area.setPointerCapture(evento.pointerId);
    } catch {
      /* Sem captura (ponteiro já solto), o arraste ainda funciona enquanto o dedo estiver na área. */
    }
    Object.assign(giroDaFicha, { arrastando: true, velocidade: 0, ultimoX: evento.clientX, ultimoY: evento.clientY, ultimoMs: evento.timeStamp });
    porId("ficha-dica-giro").classList.add("usada");
  });

  area.addEventListener("pointermove", (evento) => {
    if (!giroDaFicha.arrastando) return;
    const raio = raioDaEsfera();
    const deltaGiro = (evento.clientX - giroDaFicha.ultimoX) / raio;
    const deltaInclinacao = (evento.clientY - giroDaFicha.ultimoY) / raio;
    const intervalo = Math.max((evento.timeStamp - giroDaFicha.ultimoMs) / 1000, 0.001);

    giroDaFicha.giro += deltaGiro;
    giroDaFicha.inclinacao = Math.min(Math.max(giroDaFicha.inclinacao + deltaInclinacao, -INCLINACAO_MANUAL_MAXIMA), INCLINACAO_MANUAL_MAXIMA);
    giroDaFicha.velocidade = 0.7 * giroDaFicha.velocidade + 0.3 * (deltaGiro / intervalo);
    Object.assign(giroDaFicha, { ultimoX: evento.clientX, ultimoY: evento.clientY, ultimoMs: evento.timeStamp });
    aplicarGiroDaFicha();
  });

  const soltar = (evento) => {
    giroDaFicha.arrastando = false;
    /* Parado antes de soltar: sem inércia. */
    if (evento.timeStamp - giroDaFicha.ultimoMs > 80) giroDaFicha.velocidade = 0;
  };
  area.addEventListener("pointerup", soltar);
  area.addEventListener("pointercancel", soltar);
}

/* Eventos */

const acoes = {
  "pedir-reinicio": pedirReinicio,
  "cancelar-reinicio": () => { porId("confirmar-reinicio").hidden = true; },
  "voltar-ao-inicio": voltarAoInicio,
  "abrir-briefing": abrirBriefing,
  "iniciar-missao": iniciarMissao,
  "fechar-ficha": fecharFicha,
  "confirmar-descoberta": confirmarDescoberta,
  "voltar-para-charada": mostrarCharada,
  "seguir-depois-da-descoberta": seguirDepoisDaDescoberta,
};

document.addEventListener("click", (evento) => {
  const comAcao = evento.target.closest("[data-acao]");
  if (comAcao) return acoes[comAcao.dataset.acao]();

  const corpo = evento.target.closest(".corpo");
  if (corpo && (estado.tela === "inicio" || estado.tela === "charada")) abrirFicha(corpo.dataset.corpo);
});

["pointerdown", "keydown"].forEach((tipo) => document.addEventListener(tipo, reiniciarInatividade, { passive: true }));

if (modoTotem) {
  document.addEventListener("contextmenu", (evento) => evento.preventDefault());
  document.addEventListener("gesturestart", (evento) => evento.preventDefault());
}

let quadroAnteriorMs = performance.now();

function quadro(agoraMs) {
  const segundos = Math.min((agoraMs - quadroAnteriorMs) / 1000, 0.1);
  quadroAnteriorMs = agoraMs;
  Fundo.desenhar(agoraMs);
  atualizarGiroDaFicha(segundos);
  atualizarOrbitas(agoraMs);
  Esferas.desenhar();
  requestAnimationFrame(quadro);
}

async function iniciar() {
  const [corpos, conteudo] = await Promise.all([
    fetch("dados/corpos.json").then((resposta) => resposta.json()),
    fetch("dados/charadas.json").then((resposta) => resposta.json()),
  ]);
  corpos.corpos.forEach((corpo) => { estado.corpos[corpo.id] = corpo; });
  estado.conteudo = conteudo;

  Fundo.iniciar(porId("fundo-ceu"));
  montarSistema();
  montarBalanca();
  ligarGiroDaFicha();
  Esferas.iniciar(porId("camada-esferas"), "assets/texturas");
  voltarAoInicio();
  reiniciarInatividade();
  requestAnimationFrame(quadro);
}

iniciar();
