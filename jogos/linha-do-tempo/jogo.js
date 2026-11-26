"use strict";

const INATIVIDADE_SEGUNDOS = 90;
const TOTAL_DE_CAPSULAS = 3;

const parametros = new URLSearchParams(location.search);
const capsulaFixa = validarCapsula(Number(parametros.get("capsula")));
const modoTotem = parametros.has("totem");

const estado = {
  dados: null,
  indiceMarco: null,
  comAudio: true,
  indiceImagem: 0,
};

const dadosPorCapsula = {};
const porId = (id) => document.getElementById(id);
const audio = porId("audio");
const video = porId("video");
const trilho = porId("timeline-trilho");

function validarCapsula(numero) {
  return Number.isInteger(numero) && numero >= 1 && numero <= TOTAL_DE_CAPSULAS ? numero : null;
}

function carregarCapsula(numero) {
  if (!dadosPorCapsula[numero]) {
    dadosPorCapsula[numero] = fetch(`dados/capsula-${numero}.json`).then((resposta) => {
      if (!resposta.ok) throw new Error(`dados da cápsula ${numero}: ${resposta.status}`);
      return resposta.json();
    });
  }
  return dadosPorCapsula[numero];
}

function criar(tag, classe, texto) {
  const elemento = document.createElement(tag);
  if (classe) elemento.className = classe;
  if (texto !== undefined) elemento.textContent = texto;
  return elemento;
}

function preencherTitulo(elemento, titulo, destaque) {
  elemento.replaceChildren(document.createTextNode(`${titulo} `), criar("span", "destaque", destaque));
}

function formatarTempo(segundos) {
  if (!Number.isFinite(segundos)) return "--:--";
  const total = Math.floor(segundos);
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

function trocarIcone(botao, icone) {
  botao.querySelector("use").setAttribute("href", `#icone-${icone}`);
}

function mostrarTela(nome) {
  document.querySelectorAll(".tela").forEach((tela) => {
    tela.hidden = tela.id !== `tela-${nome}`;
  });
}

/* Fluxo */

function irParaFones() {
  mostrarTela("fones");
}

function continuar(comAudio) {
  estado.comAudio = comAudio;
  if (capsulaFixa) abrirCapsula(capsulaFixa);
  else abrirEscolha();
}

async function abrirEscolha() {
  mostrarTela("escolha");
  const lista = porId("escolha-lista");
  if (lista.childElementCount) return;
  for (let numero = 1; numero <= TOTAL_DE_CAPSULAS; numero++) {
    const cartao = criar("button", "cartao-capsula");
    cartao.type = "button";
    cartao.dataset.capsula = numero;
    cartao.append(criar("span", "selo selo-pequeno", `Cápsula ${numero}`));
    lista.append(cartao);
    try {
      const dados = await carregarCapsula(numero);
      cartao.append(criar("strong", "", `${dados.titulo} ${dados.titulo_destaque}`));
      cartao.append(criar("span", "", `${dados.marcos.length} acontecimentos`));
    } catch (erro) {
      console.error(erro);
    }
  }
}

async function abrirCapsula(numero) {
  try {
    estado.dados = await carregarCapsula(numero);
  } catch (erro) {
    console.error(erro);
    return;
  }
  montarTimeline();
  mostrarTela("timeline");
  trilho.scrollLeft = 0;
  atualizarSetas();
}

function voltarAoDescanso() {
  fecharMidia();
  fecharPopup();
  estado.comAudio = true;
  mostrarTela("descanso");
}

/* Timeline */

function montarTimeline() {
  const dados = estado.dados;
  porId("timeline-selo").textContent = `Cápsula ${dados.capsula}`;
  preencherTitulo(porId("timeline-titulo"), dados.titulo, dados.titulo_destaque);
  document.querySelector(".botao-trocar-capsula").hidden = Boolean(capsulaFixa);

  const todosTemAudio = dados.marcos.every((marco) => marco.audio);
  porId("timeline-nota").hidden = !(todosTemAudio && estado.comAudio);

  const lista = porId("timeline-marcos");
  lista.replaceChildren(...dados.marcos.map((marco, indice) => {
    const item = criar("li");
    const botao = criar("button", marco.ano.includes("-") ? "marco marco-periodo" : "marco");
    botao.type = "button";
    botao.dataset.indice = indice;
    botao.append(criar("span", "marco-ano", marco.ano), criar("span", "marco-titulo", marco.titulo_card));
    item.append(botao, criar("span", "ponto"));
    return item;
  }));
}

function rolarTimeline(direcao) {
  trilho.scrollBy({ left: direcao * trilho.clientWidth * 0.8 });
}

function atualizarSetas() {
  const [anterior, proximo] = document.querySelectorAll(".timeline > .botao-navegar");
  const fim = trilho.scrollWidth - trilho.clientWidth - 2;
  anterior.disabled = trilho.scrollLeft <= 2;
  proximo.disabled = trilho.scrollLeft >= fim;
}

/* Pop-up do marco */

function marcoAtual() {
  return estado.dados.marcos[estado.indiceMarco];
}

function montarTabela(tabela) {
  const elemento = criar("table", "tabela-missoes");
  const cabecalho = criar("tr");
  tabela.colunas.forEach((coluna) => cabecalho.append(criar("th", "", coluna)));
  elemento.append(criar("thead"), criar("tbody"));
  elemento.tHead.append(cabecalho);
  tabela.linhas.forEach((linha) => {
    const tr = criar("tr");
    linha.forEach((celula) => tr.append(criar("td", "", celula)));
    elemento.tBodies[0].append(tr);
  });
  return elemento;
}

function abrirPopup(indice) {
  estado.indiceMarco = indice;
  const marco = marcoAtual();

  porId("popup-selo").textContent = `Cápsula ${estado.dados.capsula}`;
  porId("popup-ano").textContent = marco.ano;
  porId("popup-titulo").textContent = marco.titulo;

  const texto = porId("popup-texto");
  texto.replaceChildren(criar("p", "", marco.texto));
  if (marco.tabela) texto.append(montarTabela(marco.tabela));
  texto.scrollTop = 0;

  const temAudio = Boolean(marco.audio) && estado.comAudio;
  const temImagem = marco.imagens.length > 0;
  const temVideo = Boolean(marco.video);
  porId("botao-audio").hidden = !temAudio;
  porId("botao-imagem").hidden = !temImagem;
  porId("botao-video").hidden = !temVideo;
  porId("popup-midias").hidden = !(temAudio || temImagem || temVideo);

  document.querySelectorAll("#timeline-marcos li").forEach((item, posicao) => {
    item.classList.toggle("selecionado", posicao === indice);
    item.firstChild.classList.toggle("selecionado", posicao === indice);
  });
  porId("popup").hidden = false;
}

function fecharPopup() {
  porId("popup").hidden = true;
  estado.indiceMarco = null;
  document.querySelectorAll("#timeline-marcos .selecionado").forEach((elemento) => elemento.classList.remove("selecionado"));
}

/* Mídias */

function rotuloDaMidia(tipo) {
  return `${tipo} · Cápsula ${estado.dados.capsula} · ${marcoAtual().ano}`;
}

function abrirAudio() {
  const marco = marcoAtual();
  porId("audio-rotulo").textContent = `Narração · ${marco.ano}`;
  porId("audio-titulo").textContent = marco.titulo;
  porId("audio-tempo").textContent = "00:00";
  porId("audio-duracao").textContent = formatarTempo(marco.audio.duracao_segundos);
  porId("audio-situacao").textContent = "Toque para ouvir.";
  document.querySelector("#player-audio .botao-tocar").disabled = false;
  atualizarProgresso("audio-progresso", 0);
  audio.src = marco.audio.arquivo;
  porId("player-audio").hidden = false;
  audio.play().catch(() => {});
}

function abrirImagem() {
  const marco = marcoAtual();
  estado.indiceImagem = 0;
  porId("imagem-rotulo").textContent = rotuloDaMidia("Imagens");
  porId("imagem-titulo").textContent = marco.titulo;
  porId("imagem-legenda-titulo").textContent = `${marco.ano}, ${marco.titulo}`;
  const variasImagens = marco.imagens.length > 1;
  document.querySelector(".botao-imagem-anterior").hidden = !variasImagens;
  document.querySelector(".botao-imagem-proxima").hidden = !variasImagens;
  mostrarImagem();
  porId("visualizador-imagem").hidden = false;
}

function mostrarImagem() {
  const imagens = marcoAtual().imagens;
  const imagem = imagens[estado.indiceImagem];
  const elemento = porId("imagem-atual");
  elemento.src = imagem.arquivo;
  elemento.alt = imagem.legenda || "";
  porId("imagem-legenda").textContent = imagem.legenda || "";
  porId("imagem-contador").textContent =
    `${String(estado.indiceImagem + 1).padStart(2, "0")} / ${String(imagens.length).padStart(2, "0")}`;
}

function trocarImagem(passo) {
  const total = marcoAtual().imagens.length;
  estado.indiceImagem = (estado.indiceImagem + passo + total) % total;
  mostrarImagem();
}

function abrirVideo() {
  const marco = marcoAtual();
  porId("video-rotulo").textContent = rotuloDaMidia("Vídeo");
  porId("video-titulo").textContent = marco.titulo;
  porId("video-legenda").textContent = marco.video.legenda || "";
  porId("video-tempo").textContent = "00:00";
  porId("video-duracao").textContent = "--:--";
  porId("video-indisponivel").hidden = true;
  document.querySelector("#player-video .botao-tocar").disabled = false;
  atualizarProgresso("video-progresso", 0);
  video.muted = !estado.comAudio;
  video.src = marco.video.arquivo;
  porId("player-video").hidden = false;
  video.play().catch(() => {});
}

function fecharMidia() {
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
  video.pause();
  video.removeAttribute("src");
  video.load();
  ["player-audio", "visualizador-imagem", "player-video"].forEach((id) => {
    const sobreposicao = porId(id);
    sobreposicao.hidden = true;
    sobreposicao.classList.remove("ampliada");
  });
}

function alternarAmpliacao(botao) {
  botao.closest(".sobreposicao").classList.toggle("ampliada");
}

function alternarReproducao(midia) {
  if (midia.paused) midia.play().catch(() => {});
  else midia.pause();
}

function atualizarProgresso(idProgresso, fracao) {
  const percentual = `${Math.min(Math.max(fracao, 0), 1) * 100}%`;
  const progresso = porId(idProgresso);
  progresso.querySelector(".progresso-feito").style.width = percentual;
  progresso.querySelector(".progresso-pino").style.left = percentual;
}

function ligarPlayer(midia, prefixo, aoMudarSituacao) {
  const botao = document.querySelector(`#player-${prefixo} .botao-tocar`);
  const progresso = porId(`${prefixo}-progresso`);

  midia.addEventListener("play", () => { trocarIcone(botao, "pause"); botao.setAttribute("aria-label", "Pausar"); aoMudarSituacao("tocando"); });
  midia.addEventListener("pause", () => { trocarIcone(botao, "play"); botao.setAttribute("aria-label", "Tocar"); aoMudarSituacao("pausado"); });
  midia.addEventListener("ended", () => aoMudarSituacao("fim"));
  midia.addEventListener("loadedmetadata", () => {
    porId(`${prefixo}-duracao`).textContent = formatarTempo(midia.duration);
  });
  midia.addEventListener("timeupdate", () => {
    porId(`${prefixo}-tempo`).textContent = formatarTempo(midia.currentTime);
    atualizarProgresso(`${prefixo}-progresso`, midia.duration ? midia.currentTime / midia.duration : 0);
  });
  midia.addEventListener("error", () => {
    if (!midia.getAttribute("src")) return;
    botao.disabled = true;
    aoMudarSituacao("erro");
  });

  const buscar = (evento) => {
    if (!midia.duration) return;
    const area = progresso.getBoundingClientRect();
    midia.currentTime = ((evento.clientX - area.left) / area.width) * midia.duration;
  };
  progresso.addEventListener("pointerdown", (evento) => {
    progresso.setPointerCapture(evento.pointerId);
    buscar(evento);
  });
  progresso.addEventListener("pointermove", (evento) => {
    if (progresso.hasPointerCapture(evento.pointerId)) buscar(evento);
  });
}

ligarPlayer(audio, "audio", (situacao) => {
  const textos = {
    tocando: "Reprodução em andamento.",
    pausado: "Pausado.",
    fim: "Narração concluída.",
    erro: "Narração indisponível no momento.",
  };
  porId("audio-situacao").textContent = textos[situacao];
});

ligarPlayer(video, "video", (situacao) => {
  if (situacao === "erro") porId("video-indisponivel").hidden = false;
});

/* Inatividade (só no totem) */

let temporizadorInatividade = null;

function algumaMidiaTocando() {
  return !audio.paused || !video.paused;
}

function reiniciarInatividade() {
  if (!modoTotem) return;
  clearTimeout(temporizadorInatividade);
  temporizadorInatividade = setTimeout(() => {
    if (algumaMidiaTocando()) reiniciarInatividade();
    else voltarAoDescanso();
  }, INATIVIDADE_SEGUNDOS * 1000);
}

/* Eventos */

const acoes = {
  "explorar": irParaFones,
  "continuar": () => continuar(true),
  "continuar-sem-audio": () => continuar(false),
  "trocar-capsula": abrirEscolha,
  "rolar-anterior": () => rolarTimeline(-1),
  "rolar-proximo": () => rolarTimeline(1),
  "fechar-popup": fecharPopup,
  "abrir-audio": abrirAudio,
  "abrir-imagem": abrirImagem,
  "abrir-video": abrirVideo,
  "fechar-midia": fecharMidia,
  "alternar-audio": () => alternarReproducao(audio),
  "alternar-video": () => alternarReproducao(video),
  "imagem-anterior": () => trocarImagem(-1),
  "imagem-proxima": () => trocarImagem(1),
  "ampliar": alternarAmpliacao,
};

document.addEventListener("click", (evento) => {
  const comAcao = evento.target.closest("[data-acao]");
  if (comAcao) return acoes[comAcao.dataset.acao](comAcao);

  const marco = evento.target.closest(".marco");
  if (marco) return abrirPopup(Number(marco.dataset.indice));

  const cartao = evento.target.closest(".cartao-capsula");
  if (cartao) return abrirCapsula(Number(cartao.dataset.capsula));

  if (evento.target.closest("#tela-descanso")) return irParaFones();

  if (evento.target.id === "popup") return fecharPopup();
});

document.addEventListener("keydown", (evento) => {
  if (evento.key !== "Escape") return;
  if (!porId("player-audio").hidden || !porId("visualizador-imagem").hidden || !porId("player-video").hidden) fecharMidia();
  else if (!porId("popup").hidden) fecharPopup();
});

trilho.addEventListener("scroll", atualizarSetas, { passive: true });
trilho.addEventListener("wheel", (evento) => {
  if (Math.abs(evento.deltaY) <= Math.abs(evento.deltaX)) return;
  evento.preventDefault();
  trilho.scrollBy({ left: evento.deltaY, behavior: "auto" });
}, { passive: false });
window.addEventListener("resize", atualizarSetas);

["pointerdown", "keydown", "wheel"].forEach((tipo) => document.addEventListener(tipo, reiniciarInatividade, { passive: true }));

if (modoTotem) {
  document.addEventListener("contextmenu", (evento) => evento.preventDefault());
  document.addEventListener("gesturestart", (evento) => evento.preventDefault());
}

mostrarTela("descanso");
reiniciarInatividade();
