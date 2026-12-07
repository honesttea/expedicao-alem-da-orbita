"use strict";

const config = CONFIGURACAO;
const parametros = new URLSearchParams(location.search);
const modoTotem = parametros.has("totem");

const porId = (id) => document.getElementById(id);

const elementos = {
  palco: porId("palco"),
  cena: porId("cena"),
  fundos: porId("fundos"),
  fundoBase: porId("fundo-base"),
  fundoBorrado: porId("fundo-borrado"),
  covas: porId("covas"),
  plantas: porId("plantas"),
  sementes: porId("sementes"),
  aquecedor: porId("aquecedor"),
  aquecedorFrio: porId("aquecedor-frio"),
  camadaPoeira: porId("camada-poeira"),
  hud: porId("hud"),
  hudEtapa: porId("hud-etapa"),
  hudEtapaNumero: porId("hud-etapa-numero"),
  hudPontos: porId("hud-pontos"),
  hudSol: porId("hud-sol"),
  hudSolNumero: porId("hud-sol-numero"),
  hudPeriodo: porId("hud-periodo"),
  hudRelogio: porId("hud-relogio"),
  hudBateria: porId("hud-bateria"),
  bateriaCarga: porId("bateria-carga"),
  hudColheita: porId("hud-colheita"),
  hudBatatas: porId("hud-batatas"),
  cientista: porId("cientista"),
  balao: porId("balao"),
  faixa: porId("faixa"),
  progresso: porId("progresso"),
  progressoBarra: porId("progresso-barra"),
  dicaMao: porId("dica-mao"),
  telaDescanso: porId("tela-descanso"),
  telaBriefing: porId("tela-briefing"),
  telaResultado: porId("tela-resultado"),
  confirmarReinicio: porId("confirmar-reinicio"),
};

const estado = {
  fase: "carregando",
  falas: {},
  escala: 1,
  origem: { x: 0, y: 0 },
  topoVisivel: 0,
  baseVisivel: 1920,
  etapaConcluida: false,
  jato: null,
  rega: null,
  covas: [],
  sementesPlantadas: 0,
  plantas: [],
  bateria: config.bateria.inicial,
  aquecedorLigado: false,
  solAtual: 0,
  periodo: "dia",
  relogio: 0,
  eventosDisparados: new Set(),
  // null, "vento" (a poeira passa pela janela) ou "sujeira" (os painéis esperam a limpeza).
  tempestade: null,
  tempestadeRestante: 0,
  tutorial: null,
  tutoriaisVistos: new Set(),
  dialogoAberto: false,
  batatasColhidas: 0,
};

const temporizadores = { fala: null, onda: null, faixa: null, inatividade: null };

/* Palco: a arte de 1080x1920 escalada pela largura, cortando no máximo até a altura mínima. */

function ajustarPalco() {
  const largura = window.innerWidth;
  const altura = window.innerHeight;
  const escala = Math.min(largura / 1080, altura / config.alturaMinimaVisivel);
  const x = (largura - 1080 * escala) / 2;
  const y = (altura - 1920 * escala) / 2;
  elementos.palco.style.transform = `translate(${x}px, ${y}px) scale(${escala})`;
  estado.escala = escala;
  estado.origem = { x, y };
  estado.topoVisivel = Math.max(0, -y / escala);
  estado.baseVisivel = Math.min(1920, (altura - y) / escala);
  elementos.palco.style.setProperty("--topo-visivel", `${estado.topoVisivel}px`);
  elementos.palco.style.setProperty("--base-visivel", `${estado.baseVisivel}px`);
  Particulas.redimensionar(Math.min(escala * window.devicePixelRatio, 1.5));
  for (const ferramenta of Object.values(ferramentas)) {
    if (!ferramenta.emUso) levarParaCasa(ferramenta, false);
  }
  posicionarSementesNaBandeja(false);
}

function pontoNaArte(evento) {
  return {
    x: (evento.clientX - estado.origem.x) / estado.escala,
    y: (evento.clientY - estado.origem.y) / estado.escala,
  };
}

function tornarArrastavel(elemento, { aoComecar, aoMover = () => {}, aoSoltar = () => {} }) {
  elemento.addEventListener("pointerdown", (evento) => {
    if (aoComecar(pontoNaArte(evento)) === false) return;
    evento.preventDefault();
    elemento.setPointerCapture(evento.pointerId);
    const ponteiro = evento.pointerId;
    const mover = (e) => { if (e.pointerId === ponteiro) aoMover(pontoNaArte(e)); };
    const soltar = (e) => {
      if (e.pointerId !== ponteiro) return;
      elemento.removeEventListener("pointermove", mover);
      elemento.removeEventListener("pointerup", soltar);
      elemento.removeEventListener("pointercancel", soltar);
      aoSoltar(pontoNaArte(e));
    };
    elemento.addEventListener("pointermove", mover);
    elemento.addEventListener("pointerup", soltar);
    elemento.addEventListener("pointercancel", soltar);
  });
}

function distancia(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

/* Fundos: cada variação usa a imagem própria se existir; senão, o fundo base com um véu de cor. */

const imagensDeFundo = {};

function prepararFundos() {
  elementos.fundoBase.src = config.assets.fundos.base;
  elementos.fundoBorrado.src = config.assets.fundos.base;
  for (const variacao of ["dia", "noite", "tempestade"]) {
    const caminho = config.assets.fundos[variacao];
    if (!caminho) continue;
    const imagem = document.createElement("img");
    imagem.className = "fundo";
    imagem.src = caminho;
    imagem.alt = "";
    imagem.style.opacity = "0";
    elementos.fundoBase.after(imagem);
    imagensDeFundo[variacao] = imagem;
  }
}

function mostrarCeu(variacao) {
  // Os sprites dos painéis acompanham o céu pelo CSS (escurecem à noite, somem na poeira).
  elementos.cena.dataset.ceu = variacao;
  for (const [nome, imagem] of Object.entries(imagensDeFundo)) {
    imagem.style.opacity = nome === variacao ? "1" : "0";
  }
  elementos.cena.classList.toggle("noite", variacao === "noite" && !imagensDeFundo.noite);
  elementos.cena.classList.toggle("tempestade", variacao === "tempestade" && !imagensDeFundo.tempestade);
}

/* Fala da cientista */

function preencherComDestaques(elemento, texto) {
  elemento.textContent = "";
  texto.split("**").forEach((trecho, indice) => {
    if (!trecho) return;
    if (indice % 2 === 1) {
      const destaque = document.createElement("strong");
      destaque.textContent = trecho;
      elemento.append(destaque);
    } else {
      elemento.append(trecho);
    }
  });
}

function textoDaFala(chave) {
  return estado.falas[chave] || "[CONTEÚDO PENDENTE]";
}

/* Sem duração, a fala fica até ser trocada ou encerrada. */
function falar(chave, duracaoSegundos) {
  clearTimeout(temporizadores.fala);
  clearTimeout(temporizadores.onda);
  elementos.cientista.hidden = false;
  elementos.balao.hidden = false;
  preencherComDestaques(elementos.balao, textoDaFala(chave));
  elementos.balao.style.animation = "none";
  void elementos.balao.offsetWidth;
  elementos.balao.style.animation = "";
  elementos.cientista.classList.add("falando");
  temporizadores.onda = setTimeout(() => elementos.cientista.classList.remove("falando"), 2500);
  narrar([chave]);
  // Fala curta: o balão some no tempo previsto ou, se a voz ainda estiver falando, quando ela terminar.
  if (duracaoSegundos) {
    temporizadores.fala = setTimeout(() => {
      if (narracaoTocando()) narracao.aoTerminar = () => calar();
      else calar();
    }, duracaoSegundos * 1000);
  }
}

/* Narração: um único elemento de áudio, que fica liberado para tocar depois do primeiro toque. */

const narracao = { audio: new Audio(), fila: [], aoTerminar: null };
narracao.audio.addEventListener("ended", tocarProximaNarracao);
narracao.audio.addEventListener("error", tocarProximaNarracao);

function narrar(chaves) {
  narracao.fila = [...chaves];
  narracao.aoTerminar = null;
  tocarProximaNarracao();
}

function tocarProximaNarracao() {
  const chave = narracao.fila.shift();
  if (!chave) {
    const aoTerminar = narracao.aoTerminar;
    narracao.aoTerminar = null;
    aoTerminar?.();
    return;
  }
  narracao.audio.src = `${config.assets.narracao}${chave}.mp3`;
  narracao.audio.play().catch(() => {});
}

function narracaoTocando() {
  return !narracao.audio.paused && !narracao.audio.ended;
}

function pararNarracao() {
  narracao.fila = [];
  narracao.aoTerminar = null;
  narracao.audio.pause();
}

function calar(depoisDeSegundos = 0) {
  clearTimeout(temporizadores.fala);
  temporizadores.fala = setTimeout(() => {
    elementos.balao.hidden = true;
    elementos.cientista.classList.remove("falando");
  }, depoisDeSegundos * 1000);
}

function mostrarFaixa(titulo, subtitulo) {
  clearTimeout(temporizadores.faixa);
  elementos.faixa.hidden = true;
  elementos.faixa.textContent = titulo;
  if (subtitulo) {
    const linha = document.createElement("small");
    linha.textContent = subtitulo;
    elementos.faixa.append(linha);
  }
  void elementos.faixa.offsetWidth;
  elementos.faixa.hidden = false;
  temporizadores.faixa = setTimeout(() => { elementos.faixa.hidden = true; }, config.tempo.transicaoSegundos * 1000);
}

/* Mão de dica: tocar num ponto ou arrastar de um ponto a outro. A ponta do dedo fica no topo da imagem. */
function mostrarDica(de, para) {
  const mao = elementos.dicaMao;
  mao.hidden = false;
  mao.style.left = `${de.x - 60}px`;
  mao.style.top = `${de.y}px`;
  mao.classList.toggle("tocar", !para);
  mao.classList.toggle("arrastar", Boolean(para));
  if (para) {
    mao.style.setProperty("--dx", `${para.x - de.x}px`);
    mao.style.setProperty("--dy", `${para.y - de.y}px`);
  }
}

function esconderDica() {
  elementos.dicaMao.hidden = true;
}

/* Ferramentas arrastáveis */

const ferramentas = {
  regadorDoPreparo: { elemento: porId("regador-preparo"), casa: () => ({ x: 90, y: estado.baseVisivel - 270 }) },
  saco: { elemento: porId("saco"), casa: () => ({ x: 110, y: estado.baseVisivel - 300 }) },
  regador: { elemento: porId("regador"), casa: () => ({ x: 90, y: estado.baseVisivel - 270 }) },
};

function prepararFerramentas() {
  for (const [nome, ferramenta] of Object.entries(ferramentas)) {
    Object.assign(ferramenta, config.ferramentas[nome], { posicao: { x: 0, y: 0 }, emUso: false });
    ferramenta.elemento.style.width = `${ferramenta.largura}px`;
    ferramenta.elemento.style.height = `${ferramenta.altura}px`;
    const sprite = config.assets[nome];
    if (sprite) {
      const imagem = document.createElement("img");
      imagem.src = sprite;
      imagem.alt = "";
      ferramenta.elemento.replaceChildren(imagem);
    }
  }
}

function moverFerramenta(ferramenta, posicao) {
  ferramenta.posicao = posicao;
  ferramenta.elemento.style.transform = `translate(${posicao.x}px, ${posicao.y}px)`;
}

function levarParaCasa(ferramenta, animar) {
  ferramenta.elemento.classList.toggle("voltando", animar);
  moverFerramenta(ferramenta, ferramenta.casa());
}

function pontaDaFerramenta(ferramenta) {
  return { x: ferramenta.posicao.x + ferramenta.ponta.x, y: ferramenta.posicao.y + ferramenta.ponta.y };
}

function colocarPontaSobreODedo(ferramenta, dedo) {
  ferramenta.elemento.classList.remove("voltando");
  moverFerramenta(ferramenta, {
    x: dedo.x - ferramenta.ponta.x,
    y: dedo.y - ferramenta.acimaDoDedo - ferramenta.ponta.y,
  });
}

function mostrarFerramenta(ferramenta, visivel) {
  ferramenta.elemento.hidden = !visivel;
  if (visivel) levarParaCasa(ferramenta, false);
}

/* Preparo do solo */

let camadaMolhada;
let camadaAdubo;
let camadaPoeira;

function prepararCanteiro() {
  const moldura = porId("canteiro-moldura");
  const { x: molduraX, y: molduraY, largura: molduraLargura } = config.cena.canteiro;
  moldura.src = config.assets.canteiro.seco;
  Object.assign(moldura.style, { left: `${molduraX}px`, top: `${molduraY}px`, width: `${molduraLargura}px` });
  moldura.hidden = !config.cena.desenharCanteiro;
  const terraMolhada = new Image();
  terraMolhada.src = config.assets.canteiro.molhado;
  camadaMolhada = new CamadaDePintura(porId("camada-molhada"), {
    poligono: config.cena.solo,
    revelar: { imagem: terraMolhada, x: molduraX, y: molduraY, largura: molduraLargura },
  });
  camadaAdubo = new CamadaDePintura(porId("camada-adubo"), { poligono: config.cena.solo });
  const { x, y, largura, altura } = config.cena.paineis;
  camadaPoeira = new CamadaDePintura(elementos.camadaPoeira, {
    poligono: [[x, y], [x + largura, y], [x + largura, y + altura], [x, y + altura]],
    margem: 40,
    tamanhoDaCelula: 20,
  });
}

function dedoPertoDoSolo(dedo, raio) {
  const { x, y, largura, altura } = retanguloDoPoligono(config.cena.solo);
  return dedo.x > x - raio && dedo.x < x + largura + raio && dedo.y > y - raio && dedo.y < y + altura + raio;
}

/* Perto do fim, brilhos piscam nos trechos de terra que ainda faltam. */
let segundosDesdeOUltimoAviso = 0;

function apontarTrechosQueFaltam(segundos) {
  const etapa = estado.etapaAtual;
  if (!etapa || estado.etapaConcluida || !["lavar", "adubar"].includes(estado.fase)) return;
  if (etapa.camada.cobertura() < config.preparo.coberturaParaMostrarFaltantes) return;
  segundosDesdeOUltimoAviso += segundos;
  if (segundosDesdeOUltimoAviso < 0.35) return;
  segundosDesdeOUltimoAviso = 0;
  const faltantes = etapa.camada.celulas.filter((celula) => !celula.coberta);
  for (let i = 0; i < Math.min(4, faltantes.length); i++) {
    const celula = faltantes[Math.floor(Math.random() * faltantes.length)];
    Particulas.brilhos(celula, 2);
  }
}

function atualizarProgresso(fracao) {
  elementos.progressoBarra.style.width = `${Math.min(1, fracao) * 100}%`;
}

function mostrarEtapa(numero) {
  elementos.hud.hidden = false;
  elementos.hudEtapa.hidden = false;
  elementos.hudEtapaNumero.textContent = numero;
  [...elementos.hudPontos.children].forEach((ponto, indice) => ponto.classList.toggle("feito", indice < numero));
}

function centroDoSolo() {
  const xs = config.cena.solo.map(([x]) => x);
  const ys = config.cena.solo.map(([, y]) => y);
  return { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2 };
}

function iniciarEtapaDeCobertura({ fase, etapa, fala, ferramenta, camada, meta, raio, carimbo, aoConcluir }) {
  estado.fase = fase;
  estado.etapaConcluida = false;
  mostrarEtapa(etapa);
  falar(fala);
  mostrarFerramenta(ferramenta, true);
  elementos.progresso.hidden = false;
  atualizarProgresso(0);
  const casa = pontaDaFerramenta(ferramenta);
  mostrarDica({ x: casa.x, y: casa.y + 60 }, centroDoSolo());
  estado.etapaAtual = { ferramenta, camada, meta, raio, carimbo, aoConcluir };
}

function etapaLavar() {
  iniciarEtapaDeCobertura({
    fase: "lavar",
    etapa: 1,
    fala: "lavar",
    ferramenta: ferramentas.regadorDoPreparo,
    camada: camadaMolhada,
    meta: config.preparo.coberturaParaLavar,
    raio: config.preparo.raioDaLavagem,
    carimbo: Carimbos.molhar,
    aoConcluir: etapaAdubar,
  });
}

function etapaAdubar() {
  iniciarEtapaDeCobertura({
    fase: "adubar",
    etapa: 2,
    fala: "adubar",
    ferramenta: ferramentas.saco,
    camada: camadaAdubo,
    meta: config.preparo.coberturaParaAdubar,
    raio: config.preparo.raioDoAdubo,
    carimbo: Carimbos.adubar,
    aoConcluir: etapaPlantar,
  });
}

function prepararArrasteDasEtapas() {
  for (const ferramenta of [ferramentas.regadorDoPreparo, ferramentas.saco]) {
    tornarArrastavel(ferramenta.elemento, {
      aoComecar: (dedo) => {
        const etapa = estado.etapaAtual;
        if (!etapa || etapa.ferramenta !== ferramenta || estado.etapaConcluida) return false;
        ferramenta.emUso = true;
        ferramenta.elemento.classList.add("arrastando");
        esconderDica();
        colocarPontaSobreODedo(ferramenta, dedo);
        estado.jato = { ferramenta, dedo };
      },
      aoMover: (dedo) => {
        if (!estado.jato) return;
        colocarPontaSobreODedo(ferramenta, dedo);
        estado.jato.dedo = dedo;
      },
      aoSoltar: () => {
        ferramenta.emUso = false;
        ferramenta.elemento.classList.remove("arrastando");
        estado.jato = null;
        estado.etapaAtual?.camada.terminarTraco();
        levarParaCasa(ferramenta, true);
      },
    });
  }
}

/* Roda a cada quadro enquanto o regador do preparo ou o saco estão na mão. */
function aplicarJato() {
  const jato = estado.jato;
  const etapa = estado.etapaAtual;
  if (!jato || !etapa || estado.etapaConcluida) return;
  const ponta = pontaDaFerramenta(jato.ferramenta);
  if (jato.ferramenta === ferramentas.regadorDoPreparo) Particulas.agua(ponta, jato.dedo, 9, etapa.raio);
  else Particulas.graos(ponta, 6, etapa.raio);

  // O dedo pode sair um pouco do canteiro: é o que deixa alcançar as bordas e os cantos.
  if (!dedoPertoDoSolo(jato.dedo, etapa.raio)) {
    etapa.camada.terminarTraco();
    return;
  }
  etapa.camada.tracar(jato.dedo, etapa.raio, etapa.carimbo);
  const fracao = etapa.camada.cobertura() / etapa.meta;
  atualizarProgresso(fracao);
  if (fracao >= 1) concluirEtapaDeCobertura();
}

function concluirEtapaDeCobertura() {
  const etapa = estado.etapaAtual;
  estado.etapaConcluida = true;
  estado.jato = null;
  etapa.ferramenta.emUso = false;
  etapa.ferramenta.elemento.classList.remove("arrastando");
  mostrarFerramenta(etapa.ferramenta, false);
  Particulas.brilhos(centroDoSolo(), 30);
  setTimeout(() => {
    elementos.progresso.hidden = true;
    etapa.aoConcluir();
  }, 900);
}

function criarCovas() {
  elementos.covas.replaceChildren();
  estado.covas = config.cena.plantas.map((posicao) => {
    const elemento = document.createElement("div");
    elemento.className = "cova";
    elemento.style.left = `${posicao.x}px`;
    elemento.style.top = `${posicao.y}px`;
    elemento.style.scale = String(posicao.escala);
    elementos.covas.append(elemento);
    return { posicao, elemento, ocupada: false };
  });
}

function posicaoNaBandeja(indice) {
  return { x: 140 + indice * 160, y: estado.baseVisivel - 170 };
}

function posicionarSementesNaBandeja(animar) {
  [...elementos.sementes.children].forEach((elemento, indice) => {
    if (elemento.dataset.plantada) return;
    elemento.classList.toggle("voltando", animar);
    const { x, y } = posicaoNaBandeja(indice);
    elemento.style.left = `${x}px`;
    elemento.style.top = `${y}px`;
  });
}

function criarSementes() {
  elementos.sementes.replaceChildren();
  for (let indice = 0; indice < config.cena.plantas.length; indice++) {
    const elemento = document.createElement("div");
    elemento.className = "semente";
    const imagem = document.createElement("img");
    imagem.src = config.assets.batataSemente;
    imagem.alt = "";
    elemento.append(imagem);
    elementos.sementes.append(elemento);
    tornarArrastavel(elemento, {
      aoComecar: () => {
        if (estado.fase !== "plantar" || elemento.dataset.plantada) return false;
        esconderDica();
        elemento.classList.remove("voltando");
      },
      aoMover: (dedo) => {
        elemento.style.left = `${dedo.x}px`;
        elemento.style.top = `${dedo.y}px`;
      },
      aoSoltar: (dedo) => {
        const livres = estado.covas.filter((cova) => !cova.ocupada);
        const maisPerto = livres.sort((a, b) => distancia(a.posicao, dedo) - distancia(b.posicao, dedo))[0];
        if (maisPerto && distancia(maisPerto.posicao, dedo) < 110) plantarSemente(elemento, maisPerto);
        else posicionarSementesNaBandeja(true);
      },
    });
  }
  posicionarSementesNaBandeja(false);
}

function etapaPlantar() {
  estado.fase = "plantar";
  estado.etapaAtual = null;
  mostrarEtapa(3);
  falar("plantar");
  criarCovas();
  criarSementes();
  elementos.sementes.hidden = false;
  estado.covas.forEach((cova) => cova.elemento.classList.add("esperando"));
  mostrarDica(posicaoNaBandeja(2), estado.covas[1].posicao);
}

function plantarSemente(semente, cova) {
  cova.ocupada = true;
  semente.dataset.plantada = "sim";
  semente.classList.add("voltando");
  semente.style.left = `${cova.posicao.x}px`;
  semente.style.top = `${cova.posicao.y - 20}px`;
  cova.elemento.classList.remove("esperando");
  setTimeout(() => {
    semente.hidden = true;
    cova.elemento.classList.add("coberta");
    if (config.assets.covaCoberta) {
      const imagem = document.createElement("img");
      imagem.src = config.assets.covaCoberta;
      imagem.alt = "";
      cova.elemento.classList.add("com-imagem");
      cova.elemento.append(imagem);
    }
    Particulas.graos({ x: cova.posicao.x, y: cova.posicao.y - 30 }, 10);
  }, 300);

  estado.sementesPlantadas += 1;
  if (estado.sementesPlantadas === estado.covas.length) {
    setTimeout(() => {
      Particulas.brilhos(centroDoSolo(), 30);
      iniciarSois();
    }, 1000);
  }
}

/* Plantas */

function criarPlantas() {
  elementos.plantas.replaceChildren();
  estado.plantas = config.cena.plantas.map((posicao, indice) => {
    const elemento = document.createElement("div");
    elemento.className = "planta";
    elemento.style.left = `${posicao.x}px`;
    elemento.style.top = `${posicao.y}px`;
    elemento.style.zIndex = String(Math.round(posicao.y));

    const imagem = document.createElement("img");
    imagem.className = "planta-imagem";
    imagem.alt = "";
    const gota = document.createElement("img");
    gota.className = "planta-gota";
    gota.src = config.assets.gota;
    gota.alt = "";
    gota.hidden = true;
    const batatas = document.createElement("div");
    batatas.className = "planta-batatas";
    const seta = document.createElement("span");
    seta.className = "planta-seta";
    seta.hidden = true;
    elemento.append(imagem, gota, batatas, seta);
    elementos.plantas.append(elemento);

    const planta = {
      indice, posicao, elemento, imagem, gota, batatas, seta,
      saude: 1, comSede: false, estagio: -1, arrancada: false, puxada: 0,
    };
    tornarArrastavel(elemento, {
      aoComecar: (dedo) => {
        if (estado.fase !== "colheita" || planta.arrancada) return false;
        planta.inicioDoPuxao = dedo.y;
        elemento.style.transition = "none";
      },
      aoMover: (dedo) => {
        if (planta.arrancada) return;
        const subida = Math.max(0, planta.inicioDoPuxao - dedo.y);
        planta.puxada = -subida * 0.5;
        aplicarTransformacao(planta);
        if (subida >= config.colheita.distanciaParaArrancar) arrancar(planta);
      },
      aoSoltar: () => {
        elemento.style.transition = "";
        if (planta.arrancada) return;
        planta.puxada = 0;
        aplicarTransformacao(planta);
      },
    });
    return planta;
  });
}

function aplicarTransformacao(planta) {
  const escalaDoEstagio = planta.estagio < 0 ? 0 : config.assets.escalaPorEstagio[planta.estagio];
  planta.elemento.style.transform = `translateY(${planta.puxada}px) scale(${escalaDoEstagio * planta.posicao.escala})`;
}

function mudarEstagio(planta, estagio) {
  if (planta.estagio === estagio) return;
  planta.estagio = estagio;
  planta.imagem.src = config.assets.plantas[estagio];
  aplicarTransformacao(planta);
}

function aplicarSaude(planta) {
  const doente = 1 - planta.saude;
  planta.imagem.style.filter = `sepia(${doente * 0.85}) saturate(${1 - doente * 0.4}) brightness(${1 - doente * 0.15})`;
}

function tornarSedenta(indice) {
  const planta = estado.plantas[indice];
  if (!planta || planta.comSede) return;
  planta.comSede = true;
  planta.gota.hidden = false;
  planta.elemento.classList.add("com-sede");
  if (!estado.tutoriaisVistos.has("sede")) {
    iniciarTutorial("sede", "tutorialSede");
    const regador = pontaDaFerramenta(ferramentas.regador);
    mostrarDica({ x: regador.x - 80, y: regador.y + 60 }, { x: planta.posicao.x, y: planta.posicao.y - 80 });
  }
}

function plantaSobOdedo(dedo) {
  const candidatas = estado.plantas.filter((planta) => planta.comSede);
  let melhor = null;
  for (const planta of candidatas) {
    const centro = { x: planta.posicao.x, y: planta.posicao.y - 80 * planta.posicao.escala };
    const d = distancia(centro, dedo);
    if (d < 140 && (!melhor || d < melhor.d)) melhor = { planta, d };
  }
  return melhor?.planta || null;
}

function prepararRegador() {
  const regador = ferramentas.regador;
  let alvo = null;
  const marcarAlvo = (planta) => {
    if (alvo === planta) return;
    alvo?.elemento.classList.remove("alvo");
    alvo = planta;
    alvo?.elemento.classList.add("alvo");
  };
  tornarArrastavel(regador.elemento, {
    aoComecar: (dedo) => {
      if (estado.fase !== "sol" || estado.rega || estado.dialogoAberto) return false;
      regador.emUso = true;
      regador.elemento.classList.add("arrastando");
      colocarPontaSobreODedo(regador, dedo);
    },
    aoMover: (dedo) => {
      colocarPontaSobreODedo(regador, dedo);
      marcarAlvo(plantaSobOdedo(dedo));
    },
    aoSoltar: () => {
      regador.elemento.classList.remove("arrastando");
      const planta = alvo;
      marcarAlvo(null);
      if (planta && estado.fase === "sol") {
        estado.rega = { planta, restante: 0.7 };
      } else {
        regador.emUso = false;
        levarParaCasa(regador, true);
      }
    },
  });
}

function aplicarRega(segundos) {
  const rega = estado.rega;
  if (!rega) return;
  const destino = { x: rega.planta.posicao.x, y: rega.planta.posicao.y - 10 };
  Particulas.agua(pontaDaFerramenta(ferramentas.regador), destino, 3);
  rega.restante -= segundos;
  if (rega.restante > 0) return;
  estado.rega = null;
  regar(rega.planta);
  ferramentas.regador.emUso = false;
  levarParaCasa(ferramentas.regador, true);
}

function regar(planta) {
  planta.comSede = false;
  planta.saude = Math.min(1, planta.saude + config.plantas.ganhoAoRegar);
  planta.gota.hidden = true;
  planta.elemento.classList.remove("com-sede");
  aplicarSaude(planta);
  Particulas.brilhos({ x: planta.posicao.x, y: planta.posicao.y - 100 }, 14);
  if (estado.tutorial === "sede") encerrarTutorial();
}

/* Tutoriais: na primeira vez de cada mecânica, o tempo para até o jogador agir. */

function iniciarTutorial(nome, fala) {
  estado.tutorial = nome;
  estado.tutoriaisVistos.add(nome);
  falar(fala);
}

function encerrarTutorial() {
  estado.tutorial = null;
  esconderDica();
  calar(1.5);
}

/* Aquecedor e bateria */

function prepararAquecedor() {
  elementos.aquecedorFrio.src = config.assets.floco;
  porId("aquecedor-desligado").src = config.assets.aquecedor.desligado;
  porId("aquecedor-aceso").src = config.assets.aquecedor.ligado;
  elementos.aquecedor.querySelector(".aquecedor-botao").addEventListener("click", () => {
    if (estado.fase !== "sol" || estado.periodo !== "noite") return;
    if (estado.aquecedorLigado) {
      desligarAquecedor();
      return;
    }
    if (estado.bateria <= 0) {
      falar("bateriaVazia", config.tempo.falaCurtaSegundos);
      return;
    }
    estado.aquecedorLigado = true;
    elementos.aquecedor.classList.add("ligado");
    elementos.aquecedor.classList.remove("disponivel");
    elementos.aquecedorFrio.hidden = true;
    if (estado.tutorial === "frio") encerrarTutorial();
  });
}

function desligarAquecedor() {
  estado.aquecedorLigado = false;
  elementos.aquecedor.classList.remove("ligado");
  elementos.aquecedor.classList.toggle("disponivel", estado.periodo === "noite");
}

function atualizarBateria() {
  const carga = estado.bateria;
  elementos.bateriaCarga.style.width = `${carga * 100}%`;
  elementos.bateriaCarga.classList.toggle("media", carga < 0.5 && carga >= 0.2);
  elementos.bateriaCarga.classList.toggle("baixa", carga < 0.2);
}

/* Tempestade */

const imagemDoPainelSujo = new Image();

/* Uma caixa por painel, lado a lado na região configurada. */
function caixasDosPaineis() {
  const { x, y, largura, altura, quantidade } = config.cena.paineis;
  const larguraDaCaixa = largura / quantidade;
  return Array.from({ length: quantidade }, (_, indice) => ({ x: x + indice * larguraDaCaixa, y, largura: larguraDaCaixa, altura }));
}

/* Mesmo encaixe do CSS dos painéis limpos (contain, alinhado embaixo), para o sujo cair por cima. */
function encaixarNaCaixa(imagem, caixa) {
  const escala = Math.min(caixa.largura / imagem.naturalWidth, caixa.altura / imagem.naturalHeight);
  const largura = imagem.naturalWidth * escala;
  const altura = imagem.naturalHeight * escala;
  return { x: caixa.x + (caixa.largura - largura) / 2, y: caixa.y + caixa.altura - altura, largura, altura };
}

function prepararPaineis() {
  imagemDoPainelSujo.src = config.assets.paineis.sujo;
  porId("paineis").replaceChildren(...caixasDosPaineis().map((caixa) => {
    const imagem = document.createElement("img");
    imagem.className = "painel";
    imagem.src = config.assets.paineis.limpo;
    imagem.alt = "";
    Object.assign(imagem.style, { left: `${caixa.x}px`, top: `${caixa.y}px`, width: `${caixa.largura}px`, height: `${caixa.altura}px` });
    return imagem;
  }));
}

function desenharPaineisSujos(contexto) {
  const origem = camadaPoeira.retangulo;
  for (const caixa of caixasDosPaineis()) {
    const { x, y, largura, altura } = encaixarNaCaixa(imagemDoPainelSujo, caixa);
    contexto.drawImage(imagemDoPainelSujo, x - origem.x, y - origem.y, largura, altura);
  }
}

function iniciarTempestade() {
  estado.tempestade = "vento";
  estado.tempestadeRestante = config.tempestade.duracaoSegundos;
  mostrarCeu("tempestade");
  falar("tempestade");
}

function sujarPaineis() {
  estado.tempestade = "sujeira";
  mostrarCeu("dia");
  elementos.camadaPoeira.hidden = false;
  camadaPoeira.preencher(desenharPaineisSujos);
  camadaPoeira.contarSoODesenhado();
  falar("paineisSujos");
  if (estado.tutoriaisVistos.has("tempestade")) return;
  estado.tutoriaisVistos.add("tempestade");
  const { x, y, largura, altura } = config.cena.paineis;
  mostrarDica({ x: x + 60, y: y + altura / 2 }, { x: x + largura - 60, y: y + altura / 2 });
}

function encerrarTempestade(paineisLimpos) {
  estado.tempestade = null;
  elementos.camadaPoeira.hidden = true;
  esconderDica();
  if (paineisLimpos) {
    const { x, y, largura, altura } = config.cena.paineis;
    Particulas.brilhos({ x: x + largura / 2, y: y + altura / 2 }, 24);
    falar("tempestadePassou", config.tempo.falaCurtaSegundos);
  }
}

function prepararLimpezaDosPaineis() {
  const limpar = (dedo) => {
    if (estado.tempestade !== "sujeira") return;
    camadaPoeira.tracar(dedo, config.tempestade.raioDaLimpeza, Carimbos.apagar);
    if (camadaPoeira.cobertura() >= config.tempestade.coberturaParaLimpar) {
      encerrarTempestade(true);
    }
  };
  tornarArrastavel(elementos.camadaPoeira, {
    aoComecar: (dedo) => {
      if (estado.tempestade !== "sujeira") return false;
      esconderDica();
      limpar(dedo);
    },
    aoMover: limpar,
    aoSoltar: () => camadaPoeira.terminarTraco(),
  });
}

/* Os 4 Sóis */

function iniciarSois() {
  estado.fase = "sol";
  elementos.hudEtapa.hidden = true;
  elementos.progresso.hidden = true;
  elementos.hudSol.hidden = false;
  elementos.hudBateria.hidden = false;
  elementos.sementes.hidden = true;
  elementos.covas.replaceChildren();
  elementos.aquecedor.hidden = false;
  mostrarFerramenta(ferramentas.regador, true);
  criarPlantas();
  iniciarSol(0);
}

function iniciarSol(indice) {
  const sol = config.sois[indice];
  estado.solAtual = indice;
  estado.periodo = "dia";
  estado.relogio = 0;
  estado.eventosDisparados = new Set();
  desligarAquecedor();
  elementos.aquecedorFrio.hidden = true;
  mostrarCeu("dia");
  for (const planta of estado.plantas) mudarEstagio(planta, sol.estagio);
  mostrarFaixa(`Sol ${indice + 1}`, "Dia");
  if (sol.fala) falar(sol.fala, config.tempo.falaCurtaSegundos);
  atualizarHud();
}

function iniciarNoite() {
  estado.periodo = "noite";
  estado.relogio = 0;
  if (estado.tempestade) encerrarTempestade(false);
  mostrarCeu("noite");
  elementos.aquecedor.classList.add("disponivel");
  mostrarFaixa("Noite", `Sol ${estado.solAtual + 1}`);
  atualizarHud();
  if (!estado.tutoriaisVistos.has("frio")) {
    iniciarTutorial("frio", "tutorialFrio");
    const botao = elementos.aquecedor.querySelector(".aquecedor-botao").getBoundingClientRect();
    const centro = pontoNaArte({ clientX: botao.left + botao.width / 2, clientY: botao.top + botao.height / 2 });
    mostrarDica({ x: centro.x, y: centro.y + 10 });
  }
}

function terminarNoite() {
  desligarAquecedor();
  elementos.aquecedor.classList.remove("disponivel");
  if (estado.solAtual < config.sois.length - 1) iniciarSol(estado.solAtual + 1);
  else iniciarColheita();
}

function atualizarSimulacao(segundos) {
  estado.relogio += segundos;
  const sol = config.sois[estado.solAtual];

  if (estado.periodo === "dia") {
    sol.sede.forEach((evento, indice) => {
      const chave = `sede-${indice}`;
      if (!estado.eventosDisparados.has(chave) && estado.relogio >= evento.aos) {
        estado.eventosDisparados.add(chave);
        tornarSedenta(evento.planta);
      }
    });
    if (sol.tempestadeAos !== undefined && !estado.eventosDisparados.has("tempestade") && estado.relogio >= sol.tempestadeAos) {
      estado.eventosDisparados.add("tempestade");
      iniciarTempestade();
    }
    if (estado.tempestade === "vento") {
      estado.tempestadeRestante -= segundos;
      if (estado.tempestadeRestante <= 0) sujarPaineis();
    }
    if (!estado.tempestade) {
      estado.bateria = Math.min(1, estado.bateria + config.bateria.cargaPorSegundo * segundos);
    }
  } else {
    if (estado.aquecedorLigado) {
      estado.bateria -= config.bateria.consumoDoAquecedorPorSegundo * segundos;
      if (estado.bateria <= 0) {
        estado.bateria = 0;
        desligarAquecedor();
        falar("bateriaVazia", config.tempo.falaCurtaSegundos);
      }
    }
    const comFrio = !estado.aquecedorLigado && estado.relogio >= config.tempo.folgaDoFrioSegundos;
    elementos.aquecedorFrio.hidden = !comFrio;
    if (comFrio) {
      for (const planta of estado.plantas) planta.saude -= config.plantas.perdaPorFrioPorSegundo * segundos;
    }
  }

  for (const planta of estado.plantas) {
    if (planta.comSede) planta.saude -= config.plantas.perdaPorSedePorSegundo * segundos;
    planta.saude = Math.max(0, planta.saude);
    aplicarSaude(planta);
  }

  atualizarHud();

  const duracao = estado.periodo === "dia" ? config.tempo.diaSegundos : config.tempo.noiteSegundos;
  if (estado.relogio >= duracao && !estado.tutorial) {
    if (estado.periodo === "dia") iniciarNoite();
    else terminarNoite();
  }
}

function atualizarHud() {
  elementos.hudSolNumero.textContent = estado.solAtual + 1;
  elementos.hudPeriodo.src = estado.periodo === "dia" ? config.assets.sol : config.assets.lua;
  const duracao = estado.periodo === "dia" ? config.tempo.diaSegundos : config.tempo.noiteSegundos;
  elementos.hudRelogio.style.width = `${Math.min(1, estado.relogio / duracao) * 100}%`;
  atualizarBateria();
}

/* Colheita e resultado */

function batatasDaPlanta(planta) {
  const { batatasMinimas, batatasMaximas } = config.plantas;
  return Math.round(batatasMinimas + planta.saude * (batatasMaximas - batatasMinimas));
}

function iniciarColheita() {
  estado.fase = "colheita";
  estado.periodo = "dia";
  mostrarCeu("base");
  elementos.aquecedor.hidden = true;
  mostrarFerramenta(ferramentas.regador, false);
  elementos.hudSol.hidden = true;
  elementos.hudBateria.hidden = true;
  elementos.hudColheita.hidden = false;
  elementos.hudBatatas.textContent = "0";
  mostrarFaixa("Colheita");
  falar("colheita");
  for (const planta of estado.plantas) {
    planta.comSede = false;
    planta.gota.hidden = true;
    planta.elemento.classList.remove("com-sede");
    planta.seta.hidden = false;
  }
  const primeira = estado.plantas[4].posicao;
  mostrarDica({ x: primeira.x + 70, y: primeira.y - 40 }, { x: primeira.x + 70, y: primeira.y - 260 });
}

function arrancar(planta) {
  planta.arrancada = true;
  planta.elemento.classList.add("arrancada");
  planta.seta.hidden = true;
  esconderDica();
  planta.elemento.style.transition = "";
  planta.puxada = -260;
  aplicarTransformacao(planta);

  const quantidade = batatasDaPlanta(planta);
  for (let i = 0; i < quantidade; i++) {
    const batata = document.createElement("img");
    batata.src = config.assets.batataColhida;
    batata.alt = "";
    batata.style.animationDelay = `${0.15 + i * 0.08}s`;
    planta.batatas.append(batata);
  }
  Particulas.brilhos({ x: planta.posicao.x, y: planta.posicao.y - 120 }, 20);
  setTimeout(() => planta.elemento.classList.add("colhida"), 1400);
  estado.batatasColhidas += quantidade;
  elementos.hudBatatas.textContent = estado.batatasColhidas;

  if (estado.plantas.every((outra) => outra.arrancada)) {
    calar();
    setTimeout(mostrarResultado, config.tempo.pausaAntesDoResultadoSegundos * 1000);
  }
}

function mostrarResultado() {
  if (estado.fase !== "colheita") return;
  estado.fase = "resultado";
  const total = estado.batatasColhidas;
  const chave = total >= config.resultado.otimoAPartirDe ? "resultadoOtimo"
    : total >= config.resultado.bomAPartirDe ? "resultadoBom"
      : "resultadoFraco";
  porId("resultado-titulo").textContent = textoDaFala("resultadoTitulo");
  preencherComDestaques(porId("resultado-mensagem"), textoDaFala(chave));
  porId("resultado-batatas").textContent = total;
  preencherComDestaques(porId("resultado-curiosidade"), textoDaFala("curiosidade"));
  narrar(["resultadoTitulo", chave, "curiosidade"]);
  elementos.hud.hidden = true;
  elementos.cientista.hidden = true;
  elementos.telaResultado.hidden = false;
}

/* Fluxo geral */

function limparPartida() {
  pararNarracao();
  estado.jato = null;
  estado.rega = null;
  estado.etapaAtual = null;
  estado.tutorial = null;
  estado.dialogoAberto = false;
  estado.sementesPlantadas = 0;
  estado.batatasColhidas = 0;
  estado.bateria = config.bateria.inicial;
  estado.tempestade = null;
  estado.periodo = "dia";
  estado.relogio = 0;
  camadaMolhada.limpar();
  camadaAdubo.limpar();
  camadaPoeira.limpar();
  elementos.camadaPoeira.hidden = true;
  elementos.covas.replaceChildren();
  elementos.plantas.replaceChildren();
  elementos.sementes.replaceChildren();
  estado.plantas = [];
  for (const ferramenta of Object.values(ferramentas)) {
    ferramenta.emUso = false;
    mostrarFerramenta(ferramenta, false);
  }
  desligarAquecedor();
  elementos.aquecedor.hidden = true;
  elementos.aquecedor.classList.remove("disponivel");
  elementos.progresso.hidden = true;
  elementos.hud.hidden = true;
  for (const cartao of [elementos.hudEtapa, elementos.hudSol, elementos.hudBateria, elementos.hudColheita]) cartao.hidden = true;
  elementos.faixa.hidden = true;
  elementos.telaResultado.hidden = true;
  elementos.telaBriefing.hidden = true;
  elementos.confirmarReinicio.hidden = true;
  esconderDica();
  calar();
  mostrarCeu("base");
}

function irParaDescanso() {
  limparPartida();
  estado.tutoriaisVistos.clear();
  estado.fase = "descanso";
  elementos.cientista.hidden = true;
  elementos.telaDescanso.hidden = false;
}

function irParaBriefing() {
  limparPartida();
  estado.fase = "briefing";
  elementos.telaDescanso.hidden = true;
  elementos.telaBriefing.hidden = false;
  falar("briefing");
}

function iniciarPartida() {
  limparPartida();
  elementos.telaDescanso.hidden = true;
  elementos.cientista.hidden = false;
  etapaLavar();
}

function pedirReinicio() {
  if (estado.fase === "descanso") return;
  if (estado.fase === "briefing" || estado.fase === "resultado") {
    irParaDescanso();
    return;
  }
  estado.dialogoAberto = true;
  elementos.confirmarReinicio.hidden = false;
}

const acoes = {
  comecar: iniciarPartida,
  "plantar-de-novo": iniciarPartida,
  encerrar: irParaDescanso,
  "cancelar-reinicio": () => {
    estado.dialogoAberto = false;
    elementos.confirmarReinicio.hidden = true;
  },
};

function prepararBotoes() {
  document.addEventListener("click", (evento) => {
    const botao = evento.target.closest("[data-acao]");
    if (botao) acoes[botao.dataset.acao]?.();
  });
  elementos.telaDescanso.addEventListener("click", irParaBriefing);
  porId("logo").addEventListener("click", pedirReinicio);
}

/* Inatividade e bloqueios do totem */

function reiniciarInatividade() {
  clearTimeout(temporizadores.inatividade);
  temporizadores.inatividade = setTimeout(() => {
    if (estado.fase !== "descanso") irParaDescanso();
  }, config.inatividadeSegundos * 1000);
}

function prepararModoTotem() {
  if (!modoTotem) return;
  document.addEventListener("contextmenu", (evento) => evento.preventDefault());
  document.addEventListener("gesturestart", (evento) => evento.preventDefault());
  document.addEventListener("pointerdown", reiniciarInatividade, true);
  reiniciarInatividade();
}

/* Laço principal */

let ultimoQuadroMs = performance.now();

function quadro(agoraMs) {
  const segundos = Math.min((agoraMs - ultimoQuadroMs) / 1000, 0.05);
  ultimoQuadroMs = agoraMs;
  aplicarJato();
  apontarTrechosQueFaltam(segundos);
  aplicarRega(segundos);
  const simulando = estado.fase === "sol" && !estado.tutorial && !estado.dialogoAberto;
  if (simulando) atualizarSimulacao(segundos);
  if (estado.tempestade === "vento") Particulas.poeira(config.cena.janela, 2);
  Particulas.atualizar(segundos);
  Particulas.desenhar();
  requestAnimationFrame(quadro);
}

async function carregarFalas() {
  try {
    const resposta = await fetch("dados/falas.json");
    estado.falas = await resposta.json();
  } catch {
    estado.falas = {};
  }
}

function prepararImagens() {
  porId("logo-imagem").src = config.assets.logo;
  porId("descanso-logo").src = config.assets.logo;
  porId("fundo-descanso").src = config.assets.fundos.descanso;
  porId("fundo-resultado").src = config.assets.fundos.resultado;
  porId("avatar-imagem").src = config.assets.avatar;
  porId("resultado-batata").src = config.assets.batataColhida;
  porId("hud-batata").src = config.assets.batataColhida;
  elementos.dicaMao.src = config.assets.mao;
}

async function iniciar() {
  Particulas.iniciar(porId("camada-particulas"));
  prepararImagens();
  prepararFundos();
  prepararFerramentas();
  prepararCanteiro();
  prepararPaineis();
  prepararArrasteDasEtapas();
  prepararRegador();
  prepararAquecedor();
  prepararLimpezaDosPaineis();
  prepararBotoes();
  prepararModoTotem();
  ajustarPalco();
  window.addEventListener("resize", ajustarPalco);
  await carregarFalas();
  irParaDescanso();
  requestAnimationFrame(quadro);
}

iniciar();
