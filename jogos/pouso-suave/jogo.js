"use strict";

/* Pouso Suave: segure o MOTOR para frear e pouse devagar.
   Física, regras e textos vêm de dados/fases.json e dados/textos-pt-BR.json
   (kit da produtora). Tela de projeto: 1200x1920, retrato. */

const parametros = new URLSearchParams(location.search);
const modoTotem = parametros.has("totem");

// Só no totem: sem toque por este tempo, volta ao descanso.
const INATIVIDADE_MS = 45000;
const INATIVIDADE_ENCERRAMENTO_MS = 30000;
const TELAS_COM_INATIVIDADE = ["como-jogar", "abertura", "falha", "sucesso", "encerramento"];

const TEMPO = {
  quadroDaChama: 70,
  maoDoTutorial: 800,
  aberturaAutomatica: 4000,
  animacaoDoPouso: 4000,
  intervaloDaEstrela: 400,
};

// Posições na arte de 1200x1920.
const NAVE_X = 450;
const NAVE_X_TUTORIAL = 600;
const PES_DESCANSO = 910;
const PES_TUTORIAL = 760;
const ESCALA_TUTORIAL = 1.6;

const palco = document.getElementById("palco");
const nave = document.getElementById("nave");
const naveMovel = document.getElementById("nave-movel");
const navePernas = document.getElementById("nave-pernas");
const naveEscada = document.getElementById("nave-escada");
const chama = document.getElementById("chama");
const astronauta = document.getElementById("astronauta");
const astronautaFigura = document.getElementById("astronauta-figura");
const pegadas = document.getElementById("pegadas");
const poeira = document.getElementById("poeira");
const monte = document.getElementById("monte");
const fumaca = document.getElementById("fumaca");
const botaoMotor = document.getElementById("botao-motor");
const demoMotor = document.getElementById("demo-motor");
const pilula = document.getElementById("pilula");
const balaoAlerta = document.getElementById("balao-alerta");
const medidorAltura = document.getElementById("medidor-altura");
const medidorCombustivel = document.getElementById("medidor-combustivel");
const indicadorCombustivel = document.getElementById("indicador-combustivel");
const ponteiro = document.getElementById("ponteiro");

let REGRAS;
let TELA;
let FASES;
let TEXTOS;

const estado = {
  tela: "carregando",
  fase: 0,
  melhores: [0, 0, 0],
  falhasSeguidas: 0,
  reserva: false,
  // Voo
  altura: 0,
  velocidade: 0,
  combustivel: 0,
  combustivelDoTanque: 0,
  combustivelExtra: 0,
  motor: false,
  semCombustivel: false,
  chamaLigada: false,
  chamaTossindo: false,
  // Último pouso
  resultado: null,
  estrelas: 0,
  ultimoToque: performance.now(),
};

/* Utilidades */

const temporizadores = new Set();
const animacoes = new Set();

function agendar(funcao, ms) {
  const id = setTimeout(() => {
    temporizadores.delete(id);
    funcao();
  }, ms);
  temporizadores.add(id);
}

function repetir(funcao, ms) {
  const id = setInterval(funcao, ms);
  temporizadores.add(id);
}

function limparAgendados() {
  for (const id of temporizadores) {
    clearTimeout(id);
    clearInterval(id);
  }
  temporizadores.clear();
}

function animar(elemento, quadros, opcoes) {
  const animacao = elemento.animate(quadros, { fill: "forwards", ...opcoes });
  animacoes.add(animacao);
  return animacao;
}

function cancelarAnimacoes() {
  for (const animacao of animacoes) animacao.cancel();
  animacoes.clear();
}

function texto(caminho) {
  return caminho.split(".").reduce((objeto, chave) => objeto?.[chave], TEXTOS) ?? "";
}

function preencher(modelo, valores) {
  return modelo.replace(/\{(\w+)\}/g, (_, chave) => valores[chave] ?? "");
}

function caminhoDoAsset(arquivo) {
  return `assets/${arquivo}`;
}

/* Escala do palco */

function ajustarEscala() {
  const escala = Math.min(window.innerWidth / TELA.resolucao_base[0], window.innerHeight / TELA.resolucao_base[1]);
  palco.style.setProperty("--escala", escala.toFixed(4));
}

/* Cenário e nave */

function montarCenario(cenario, comChao) {
  palco.dataset.cenario = cenario;
  palco.dataset.chao = comChao ? "sim" : "nao";
  const base = cenario === "marte" ? "marte" : "lua";
  document.getElementById("ceu").src = caminhoDoAsset(`cenarios/${base}/ceu.svg`);
  document.getElementById("solo").src = caminhoDoAsset(`cenarios/${base}/solo.svg`);
  poeira.src = caminhoDoAsset(base === "marte" ? "fx/poeira-marte.svg" : "fx/poeira-lua.svg");
}

function posicionarNave(x, yPes, escala = 1) {
  nave.style.transform = `translate(${x - 120}px, ${yPes - 250}px) scale(${escala})`;
}

function yDosPes(altura) {
  return TELA.y_contato_solo - altura * TELA.pixels_por_metro;
}

function prepararNave() {
  cancelarAnimacoes();
  nave.classList.remove("afundando");
  naveEscada.style.opacity = "";
  astronauta.className = "astronauta";
  pegadas.replaceChildren();
  monte.classList.remove("visivel");
  estado.chamaLigada = false;
  estado.chamaTossindo = false;
}

function atualizarChama(agora) {
  const visivel = estado.chamaTossindo
    ? Math.floor(agora / 110) % 2 === 0
    : estado.chamaLigada;
  chama.dataset.quadro = visivel ? String(1 + (Math.floor(agora / TEMPO.quadroDaChama) % 3)) : "0";
}

/* Telas */

function mostrar(tela) {
  limparAgendados();
  estado.tela = tela;
  palco.dataset.tela = tela;
  estado.ultimoToque = performance.now();
}

function irParaDescanso() {
  estado.fase = 0;
  estado.melhores = [0, 0, 0];
  estado.falhasSeguidas = 0;
  estado.reserva = false;
  mostrar("descanso");
  montarCenario("lua", true);
  prepararNave();
  posicionarNave(NAVE_X, PES_DESCANSO);
  estado.chamaLigada = true;
}

function irParaComoJogar() {
  mostrar("como-jogar");
  montarCenario("lua", false);
  prepararNave();
  posicionarNave(NAVE_X_TUTORIAL, PES_TUTORIAL, ESCALA_TUTORIAL);
  let pressionado = false;
  const alternar = () => {
    pressionado = !pressionado;
    demoMotor.classList.toggle("pressionado", pressionado);
    estado.chamaLigada = pressionado;
  };
  demoMotor.classList.remove("pressionado");
  repetir(alternar, TEMPO.maoDoTutorial);
}

function abrirFase(indice) {
  if (indice !== estado.fase) {
    estado.falhasSeguidas = 0;
    estado.reserva = false;
  }
  estado.fase = indice;
  const fase = FASES[indice];
  mostrar("abertura");
  montarCenario(fase.cenario, true);
  prepararNave();
  posicionarNave(NAVE_X, yDosPes(fase.altura_inicial));

  document.getElementById("abertura-rotulo").textContent = preencher(texto("T2.rotulo"), { n: fase.numero });
  document.getElementById("abertura-nome").textContent = fase.nome;
  document.getElementById("abertura-fala").textContent = texto(`fases.${fase.id}.abertura`);

  agendar(iniciarVoo, TEMPO.aberturaAutomatica);
}

/* Voo */

function iniciarVoo() {
  const fase = FASES[estado.fase];
  mostrar("jogo");
  montarCenario(fase.cenario, true);
  prepararNave();
  // Sem foco num botão, a barra de espaço não "clica" nada por engano.
  document.activeElement?.blur();

  estado.combustivelExtra = estado.reserva ? fase.combustivel * REGRAS.tanque_reserva.combustivel_extra_pct : 0;
  estado.combustivelDoTanque = fase.combustivel + estado.combustivelExtra;
  estado.combustivel = estado.combustivelDoTanque;
  estado.altura = fase.altura_inicial;
  estado.velocidade = fase.velocidade_inicial;
  estado.semCombustivel = false;
  estado.motor = false;

  pilula.textContent = preencher(texto("T3.rotulo_fase"), { n: fase.numero, nome: fase.nome });
  document.getElementById("balao-alerta-texto").textContent = texto("T3.alerta_combustivel");
  botaoMotor.className = "botao-motor";
  desenharVoo();
}

function ligarMotor(ligado) {
  if (estado.tela !== "jogo") ligado = false;
  estado.motor = ligado;
  botaoMotor.classList.toggle("pressionado", ligado && !estado.semCombustivel);
}

function passoDaFisica(dt) {
  const fase = FASES[estado.fase];
  const empurrando = estado.motor && estado.combustivel > 0;
  const aceleracao = fase.gravidade - (empurrando ? fase.empuxo : 0);
  estado.velocidade += aceleracao * dt;
  estado.altura -= estado.velocidade * dt;

  if (empurrando) {
    estado.combustivel = Math.max(0, estado.combustivel - REGRAS.consumo_combustivel_por_segundo * dt);
    if (estado.combustivel === 0) acabouOCombustivel();
  }

  // Teto: a nave nunca sobe além da altura inicial.
  if (estado.altura >= fase.altura_inicial) {
    estado.altura = fase.altura_inicial;
    estado.velocidade = Math.max(estado.velocidade, 0);
  }

  estado.chamaLigada = estado.motor && estado.combustivel > 0;

  if (estado.altura <= 0) {
    estado.altura = 0;
    desenharVoo();
    pousar(estado.velocidade);
    return;
  }
  desenharVoo();
}

function desenharVoo() {
  const fase = FASES[estado.fase];
  posicionarNave(NAVE_X, yDosPes(estado.altura));

  medidorAltura.style.height = `${(336 * estado.altura) / fase.altura_inicial}px`;

  // Velocímetro em terços (verde, amarelo, vermelho) até a escala máxima: a ponta do ponteiro (58, 22) corre ao lado do trilho (y 96 a 436).
  const escala = REGRAS.velocimetro_escala_max;
  const velocidade = Math.min(Math.max(estado.velocidade, 0), escala);
  ponteiro.style.top = `${436 - (velocidade / escala) * 340 - 22}px`;

  const fracao = estado.combustivel / estado.combustivelDoTanque;
  medidorCombustivel.style.height = `${324 * fracao}px`;
  const alerta = fracao <= REGRAS.alerta_combustivel_baixo;
  indicadorCombustivel.classList.toggle("alerta", alerta);
  balaoAlerta.classList.toggle("ativo", alerta && estado.combustivel > 0);
}

// O motor "tosse": a chama pisca e apaga, sai fumaça e o botão para de responder.
function acabouOCombustivel() {
  estado.semCombustivel = true;
  botaoMotor.classList.remove("pressionado");
  botaoMotor.classList.add("sem-combustivel");
  if (!estado.motor) return;
  estado.chamaTossindo = true;
  agendar(() => {
    estado.chamaTossindo = false;
  }, 620);
  soltarFumaca(NAVE_X - 10, yDosPes(estado.altura) - 10);
}

function soltarFumaca(x, y) {
  [...fumaca.children].forEach((nuvem, indice) => {
    nuvem.style.left = `${x - 6 + indice * 18}px`;
    nuvem.style.top = `${y - 54}px`;
    animar(nuvem, [
      { opacity: 0, transform: "translate(0, 0) scale(0.6)" },
      { opacity: 0.9, transform: "translate(10px, -40px) scale(1)", offset: 0.3 },
      { opacity: 0, transform: "translate(40px, -150px) scale(1.4)" },
    ], { duration: 1500, delay: indice * 260, easing: "ease-out" });
  });
}

/* Pouso */

function pousar(velocidade) {
  const fase = FASES[estado.fase];
  ligarMotor(false);
  estado.chamaLigada = false;
  estado.chamaTossindo = false;

  let tipo;
  if (velocidade <= REGRAS.faixa_verde_max) tipo = "perfeito";
  else if (estado.combustivel <= 0) tipo = "sem_combustivel";
  else tipo = "duro";

  // Estrelas: as 3 contam só o combustível original da fase, sem o tanque reserva.
  let estrelas = 0;
  if (tipo === "perfeito") {
    estrelas = 1;
    if (velocidade <= REGRAS.pluma_max) {
      estrelas = 2;
      const restanteOriginal = estado.combustivel - estado.combustivelExtra;
      if (restanteOriginal >= REGRAS.tres_estrelas_combustivel_min * fase.combustivel) estrelas = 3;
    }
  }

  estado.resultado = { tipo, velocidade };
  estado.estrelas = estrelas;

  mostrar("pouso");
  pilula.textContent = texto(`T4.${tipo}`);
  balaoAlerta.classList.remove("ativo");

  if (tipo === "perfeito") animarPousoPerfeito();
  else if (tipo === "duro") animarPousoDuro(velocidade <= REGRAS.faixa_amarela_max ? REGRAS.quiques.amarela : REGRAS.quiques.vermelha);
  else animarPousoSemCombustivel();

  agendar(tipo === "perfeito" ? mostrarSucesso : mostrarFalha, TEMPO.animacaoDoPouso);
}

function levantarPoeira({ duracao = 2400, ficar = false } = {}) {
  const final = ficar ? 0.85 : 0;
  animar(poeira, [
    { opacity: 0, transform: "scale(0.3)" },
    { opacity: 0.95, transform: "scale(0.8)", offset: 0.3 },
    { opacity: final, transform: "scale(1)" },
  ], { duration: duracao, easing: "ease-out" });
}

function colocarAstronauta(arquivo, x, yPes) {
  astronautaFigura.src = caminhoDoAsset(`astronauta/${arquivo}`);
  astronauta.style.left = `${x - 60}px`;
  astronauta.style.top = `${yPes - 166}px`;
  astronauta.classList.add("visivel");
}

function animarPousoPerfeito() {
  const chao = TELA.y_contato_solo;
  levantarPoeira();
  animar(naveEscada, [
    { opacity: 1, transform: "translateY(-60px)" },
    { opacity: 1, transform: "translateY(0)" },
  ], { duration: 600, delay: 500, easing: "ease-out" });

  // O astronauta desce pela porta e sai andando para a direita, deixando pegadas.
  const inicio = NAVE_X + 70;
  const distancia = 190;
  agendar(() => {
    colocarAstronauta("astronauta-normal.svg", inicio, chao);
    const passos = [];
    const quantidade = 8;
    for (let i = 0; i <= quantidade; i++) {
      passos.push({
        transform: `translate(${(distancia * i) / quantidade}px, ${i % 2 ? -10 : 0}px)`,
      });
    }
    animar(astronauta, passos, { duration: 2000, easing: "linear" });
    for (let i = 0; i < 4; i++) {
      agendar(() => deixarPegada(inicio + 20 + i * 46, chao + 22 + (i % 2 ? 6 : -4)), 400 + i * 450);
    }
  }, 1100);
}

function deixarPegada(x, y) {
  const pegada = document.createElement("img");
  pegada.src = caminhoDoAsset("astronauta/pegada.svg");
  pegada.alt = "";
  pegada.style.left = `${x - 30}px`;
  pegada.style.top = `${y - 20}px`;
  pegadas.append(pegada);
  animar(pegada, [{ opacity: 0 }, { opacity: 0.9 }], { duration: 300 });
}

function animarPousoDuro(quiques) {
  const alturas = [90, 46, 22].slice(0, quiques);
  const quadros = [{ transform: "translateY(0) rotate(0deg)", offset: 0 }];
  const duracaoDoQuique = 420;
  const total = alturas.length * duracaoDoQuique + 300;
  alturas.forEach((altura, indice) => {
    const inicio = (indice * duracaoDoQuique) / total;
    const meio = (indice * duracaoDoQuique + duracaoDoQuique / 2) / total;
    const fim = ((indice + 1) * duracaoDoQuique) / total;
    quadros.push({ transform: "translateY(0) rotate(0deg)", offset: inicio, easing: "ease-out" });
    quadros.push({ transform: `translateY(${-altura}px) rotate(${indice % 2 ? 5 : -6}deg)`, offset: meio, easing: "ease-in" });
    quadros.push({ transform: "translateY(0) rotate(-3deg)", offset: fim });
  });
  quadros.push({ transform: "translateY(0) rotate(-7deg)", offset: 1 });
  animar(naveMovel, quadros, { duration: total });

  // Pernas balançando a cada batida.
  animar(navePernas, [
    { transform: "rotate(0deg)" },
    { transform: "rotate(5deg)" },
    { transform: "rotate(-4deg)" },
    { transform: "rotate(3deg)" },
    { transform: "rotate(0deg)" },
  ], { duration: duracaoDoQuique, iterations: quiques + 1 });

  levantarPoeira({ duracao: total + 900 });

  agendar(() => {
    colocarAstronauta("astronauta-tonto.svg", NAVE_X + 220, TELA.y_contato_solo);
    astronauta.classList.add("tonto");
    animar(astronauta, [
      { opacity: 0, transform: "translateX(-90px)" },
      { opacity: 1, transform: "translateX(0)" },
    ], { duration: 700, easing: "ease-out" });
  }, total + 200);
}

// Quanto a nave afunda no solo; a cabine continua para fora do monte de poeira.
const AFUNDAMENTO = 80;

function animarPousoSemCombustivel() {
  const chao = TELA.y_contato_solo;
  nave.classList.add("afundando");
  animar(naveMovel, [
    { transform: "translateY(0) rotate(0deg)" },
    { transform: `translateY(${AFUNDAMENTO}px) rotate(-2deg)` },
  ], { duration: 500, easing: "cubic-bezier(0.2, 0.8, 0.3, 1)" });
  levantarPoeira({ duracao: 1400 });
  agendar(() => monte.classList.add("visivel"), 250);
  agendar(() => soltarFumaca(NAVE_X + 20, chao - 120), 300);

  // O astronauta sai pela escotilha de cima e fica em pé sobre a cabine.
  const topoDaCabine = chao - 250 + 40 + AFUNDAMENTO + 8;
  agendar(() => {
    colocarAstronauta("astronauta-empoeirado.svg", NAVE_X, topoDaCabine);
    astronauta.classList.add("atras");
    animar(astronauta, [
      { transform: "translateY(150px)" },
      { transform: "translateY(-20px)", offset: 0.7 },
      { transform: "translateY(0)" },
    ], { duration: 900, easing: "ease-out" });
    agendar(() => astronauta.classList.remove("atras"), 650);
  }, 1300);
}

/* Resultado */

function mostrarFalha() {
  const tipo = estado.resultado.tipo;
  estado.falhasSeguidas += 1;
  let avisoDeReserva = "";
  if (!estado.reserva && estado.falhasSeguidas >= REGRAS.tanque_reserva.apos_falhas_seguidas_na_fase) {
    estado.reserva = true;
    avisoDeReserva = texto("dicas.tanque_reserva");
  }
  mostrar("falha");
  document.getElementById("falha-titulo").textContent = texto(`dicas.${tipo}.titulo`);
  document.getElementById("falha-texto").textContent = texto(`dicas.${tipo}.texto`);
  document.getElementById("falha-reserva").textContent = avisoDeReserva;
}

function mostrarSucesso() {
  const fase = FASES[estado.fase];
  const estrelas = estado.estrelas;
  estado.falhasSeguidas = 0;
  estado.melhores[estado.fase] = Math.max(estado.melhores[estado.fase], estrelas);
  mostrar("sucesso");

  const titulos = { 1: "T6.titulo_1_estrela", 2: "T6.titulo_2_estrelas", 3: "T6.titulo_3_estrelas" };
  document.getElementById("sucesso-titulo").textContent = texto(titulos[estrelas]);
  document.getElementById("sucesso-historia").textContent = texto(`fases.${fase.id}.historia`);

  const ultima = estado.fase === FASES.length - 1;
  document.getElementById("botao-proxima").textContent = texto(ultima ? "T6.cta_final" : "T6.cta_proxima");
  document.getElementById("botao-3-estrelas").hidden = estado.melhores[estado.fase] >= 3;

  const area = document.getElementById("sucesso-estrelas");
  area.replaceChildren(...[0, 1, 2].map(() => imagemDeEstrela(false)));
  for (let i = 0; i < estrelas; i++) {
    agendar(() => {
      const cheia = imagemDeEstrela(true);
      cheia.classList.add("estrela-nova");
      area.children[i].replaceWith(cheia);
    }, 300 + i * TEMPO.intervaloDaEstrela);
  }
}

function imagemDeEstrela(cheia) {
  const imagem = document.createElement("img");
  imagem.src = caminhoDoAsset(cheia ? "ui/estrela-cheia.svg" : "ui/estrela-vazia.svg");
  imagem.alt = "";
  return imagem;
}

function mostrarEncerramento() {
  mostrar("encerramento");
  montarCenario("lua", false);
  prepararNave();
  const placar = document.getElementById("placar");
  placar.replaceChildren(...FASES.map((fase, indice) => {
    const linha = document.createElement("li");
    const nome = document.createElement("span");
    nome.textContent = fase.nome;
    const estrelas = document.createElement("span");
    estrelas.className = "placar__estrelas";
    estrelas.setAttribute("aria-label", `${estado.melhores[indice]} de 3 estrelas`);
    for (let i = 0; i < 3; i++) estrelas.append(imagemDeEstrela(i < estado.melhores[indice]));
    linha.append(nome, estrelas);
    return linha;
  }));
}

/* Ações */

const ACOES = {
  "como-jogar": irParaComoJogar,
  comecar: () => abrirFase(0),
  "iniciar-voo": iniciarVoo,
  "tentar-de-novo": iniciarVoo,
  "tentar-3-estrelas": iniciarVoo,
  proxima: () => {
    if (estado.fase < FASES.length - 1) abrirFase(estado.fase + 1);
    else mostrarEncerramento();
  },
  "jogar-de-novo": () => {
    estado.melhores = [0, 0, 0];
    estado.fase = -1;
    abrirFase(0);
  },
  encerrar: irParaDescanso,
};

palco.addEventListener("click", (evento) => {
  const alvo = evento.target.closest("[data-acao]");
  if (!alvo || !palco.contains(alvo)) return;
  const acao = ACOES[alvo.dataset.acao];
  if (acao) acao();
});

// MOTOR: segurar liga, soltar desliga. A captura garante o "soltar" mesmo fora do botão.
botaoMotor.addEventListener("pointerdown", (evento) => {
  if (estado.tela !== "jogo") return;
  evento.preventDefault();
  try {
    botaoMotor.setPointerCapture(evento.pointerId);
  } catch {
    // Sem captura, o "pointerup" no próprio botão ainda desliga o motor.
  }
  ligarMotor(true);
});
for (const tipo of ["pointerup", "pointercancel", "lostpointercapture"]) {
  botaoMotor.addEventListener(tipo, () => ligarMotor(false));
}

// No computador, a barra de espaço também segura o motor.
document.addEventListener("keydown", (evento) => {
  if (evento.code !== "Space" || estado.tela !== "jogo") return;
  evento.preventDefault();
  if (!evento.repeat) ligarMotor(true);
});
document.addEventListener("keyup", (evento) => {
  if (evento.code !== "Space") return;
  if (estado.tela === "jogo" || estado.tela === "pouso") evento.preventDefault();
  ligarMotor(false);
});

// Segurar o dedo não pode abrir menu nem selecionar texto.
document.addEventListener("contextmenu", (evento) => evento.preventDefault());
document.addEventListener("gesturestart", (evento) => evento.preventDefault());

document.addEventListener("pointerdown", () => {
  estado.ultimoToque = performance.now();
}, { capture: true });

/* Inatividade (só no totem) */

function verificarInatividade() {
  if (!modoTotem || !TELAS_COM_INATIVIDADE.includes(estado.tela)) return;
  const limite = estado.tela === "encerramento" ? INATIVIDADE_ENCERRAMENTO_MS : INATIVIDADE_MS;
  if (performance.now() - estado.ultimoToque > limite) irParaDescanso();
}

/* Laço principal */

let ultimoQuadro = performance.now();

// A física anda em passos fixos de até 1/60 s, para o jogo correr em tempo real
// mesmo num aparelho que desenhe poucos quadros. Acima de 0,25 s (aba escondida),
// o tempo perdido é descartado.
const PASSO_MAXIMO = 1 / 60;

function quadro(agora) {
  let restante = Math.min((agora - ultimoQuadro) / 1000, 0.25);
  ultimoQuadro = agora;
  while (restante > 0 && estado.tela === "jogo") {
    const passo = Math.min(restante, PASSO_MAXIMO);
    passoDaFisica(passo);
    restante -= passo;
  }
  atualizarChama(agora);
  requestAnimationFrame(quadro);
}

/* Início */

function preencherTextosFixos() {
  for (const elemento of document.querySelectorAll("[data-texto]")) {
    elemento.textContent = texto(elemento.dataset.texto);
  }
  const instrucoes = document.getElementById("instrucoes");
  instrucoes.replaceChildren(...TEXTOS.T1.instrucao.flatMap((linha, indice) => (
    indice ? [document.createElement("br"), linha] : [linha]
  )));
}

async function iniciar() {
  const [fases, textos] = await Promise.all([
    fetch("dados/fases.json").then((resposta) => resposta.json()),
    fetch("dados/textos-pt-BR.json").then((resposta) => resposta.json()),
  ]);
  REGRAS = fases.regras;
  TELA = fases.tela;
  FASES = fases.fases;
  TEXTOS = textos;

  preencherTextosFixos();
  ajustarEscala();
  window.addEventListener("resize", ajustarEscala);
  await Promise.all(["700", "800"].map((peso) => document.fonts.load(`${peso} 60px Barlow`))).catch(() => {});
  irParaDescanso();
  setInterval(verificarInatividade, 1000);
  requestAnimationFrame(quadro);
}

iniciar();
