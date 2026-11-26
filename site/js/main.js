import { Nebulosa } from "./nebulosa.js";
import { CampoDeEstrelas } from "./estrelas.js";
import { Trajetoria } from "./trajetoria.js";
import { criarPainelDeAtracao } from "./painel.js";
import { ATRACOES } from "./atracoes.js";
import { RastroDoPonteiro } from "./rastro.js";

const raiz = document.documentElement;
const reduzirMovimento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const aparelhoModesto = window.matchMedia("(max-width: 760px)").matches || (navigator.hardwareConcurrency || 8) <= 4;

const abertura = document.getElementById("abertura");
const encerramento = document.getElementById("encerramento");

// Quanto a nebulosa volta a se condensar no encerramento (0 = some de vez, 1 = cheia).
const NEBULOSA_NO_ENCERRAMENTO = 0.85;
const PROGRESSO_EM_QUE_O_INGRESSO_FIXO_SOME = 0.7;
const estrelas = new CampoDeEstrelas(document.getElementById("estrelas"), { reduzirMovimento });

let nebulosa = null;
try {
  const rastro = reduzirMovimento ? null : new RastroDoPonteiro();
  nebulosa = new Nebulosa(document.getElementById("nebulosa"), { reduzirMovimento, aparelhoModesto, rastro });
} catch (erro) {
  console.warn("Nebulosa em modo estático:", erro.message);
  raiz.classList.add("sem-webgl");
}

let jogoAberto = false;

function pausarAnimacoes() {
  nebulosa?.pausar();
  estrelas.pausar();
}

function retomarAnimacoes() {
  if (jogoAberto || document.hidden) return;
  nebulosa?.retomar();
  estrelas.retomar();
}

// Com o jogo em tela cheia, a LP fica escondida atrás: parar as animações dela
// deixa a placa de vídeo livre para o jogo.
const abrirAtracao = criarPainelDeAtracao({
  aoAbrirJogo: () => {
    jogoAberto = true;
    pausarAnimacoes();
  },
  aoFecharJogo: () => {
    jogoAberto = false;
    retomarAnimacoes();
  },
});

const apresentacao = document.getElementById("apresentacao");
new IntersectionObserver(
  ([entrada], observador) => {
    if (!entrada.isIntersecting) return;
    apresentacao.classList.add("apresentacao--visivel");
    observador.disconnect();
  },
  { threshold: 0.35 },
).observe(apresentacao);

const trajetoria = new Trajetoria(document.getElementById("trajetoria"), ATRACOES, {
  aoEscolherAtracao: abrirAtracao,
});

function progressoDaAbertura() {
  const percurso = abertura.offsetHeight - window.innerHeight;
  if (percurso <= 0) return 0;
  return Math.min(Math.max(window.scrollY / percurso, 0), 1);
}

function progressoDoEncerramento() {
  const topo = encerramento.getBoundingClientRect().top;
  return Math.min(Math.max(1 - topo / window.innerHeight, 0), 1);
}

let atualizacaoAgendada = false;
function atualizarRolagem() {
  atualizacaoAgendada = false;
  const progresso = progressoDaAbertura();
  const progressoFinal = progressoDoEncerramento();
  raiz.style.setProperty("--progresso-abertura", progresso.toFixed(4));
  raiz.style.setProperty("--progresso-encerramento", progressoFinal.toFixed(4));
  raiz.classList.toggle("ingresso-fixo-oculto", progressoFinal >= PROGRESSO_EM_QUE_O_INGRESSO_FIXO_SOME);
  nebulosa?.definirDissipacao(Math.min(progresso, 1 - progressoFinal * NEBULOSA_NO_ENCERRAMENTO));
  estrelas.definirRolagem(window.scrollY);
  trajetoria.atualizar();
}

function agendarAtualizacao() {
  if (atualizacaoAgendada) return;
  atualizacaoAgendada = true;
  requestAnimationFrame(atualizarRolagem);
}

window.addEventListener("scroll", agendarAtualizacao, { passive: true });
window.addEventListener("resize", agendarAtualizacao);

document.addEventListener("visibilitychange", () => {
  if (document.hidden) pausarAnimacoes();
  else retomarAnimacoes();
});

atualizarRolagem();
nebulosa?.iniciar();
estrelas.iniciar();
requestAnimationFrame(() => raiz.classList.add("entrou"));
