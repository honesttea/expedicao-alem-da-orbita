// A ponta da linha fica abaixo do pé da tela: na tela ela aparece sempre inteira,
// sem uma ponta solta no meio do caminho, e só termina no encerramento.
const ALTURA_DA_TELA_EM_QUE_A_LINHA_AVANCA = 1.1;
const ALTURA_DA_TELA_EM_QUE_OS_PONTOS_ACENDEM = 0.8;
const OPACIDADE_FINAL_DA_LINHA = 0.75;
const PROGRESSO_EM_QUE_A_LINHA_FICA_NITIDA = 0.15;
const AMOSTRAS_DO_CAMINHO = 240;

function limitar(valor, minimo, maximo) {
  return Math.min(Math.max(valor, minimo), maximo);
}

function suavizar(valor) {
  return valor * valor * (3 - 2 * valor);
}

// Curva em S que desce a seção: começa no centro do topo, passa pelos dois
// lados e termina no centro do pé, como uma órbita sendo percorrida.
function descreverCaminho(largura, altura) {
  const x = (fracao) => (largura * fracao).toFixed(1);
  const y = (fracao) => (altura * fracao).toFixed(1);
  return [
    `M ${x(0.5)} ${y(0)}`,
    `C ${x(0.5)} ${y(0.2)}, ${x(0.18)} ${y(0.22)}, ${x(0.22)} ${y(0.42)}`,
    `S ${x(0.82)} ${y(0.58)}, ${x(0.78)} ${y(0.78)}`,
    `S ${x(0.5)} ${y(0.92)}, ${x(0.5)} ${y(1)}`,
  ].join(" ");
}

export class Trajetoria {
  constructor(secao, atracoes, { aoEscolherAtracao }) {
    this.secao = secao;
    this.svg = secao.querySelector(".trajetoria__linha");
    this.caminho = this.svg.querySelector(".trajetoria__caminho");
    this.camadaDosPontos = secao.querySelector(".trajetoria__pontos");
    // A seção cresce com o número de pontos (CSS), para cada um ter o seu trecho de tela.
    secao.style.setProperty("--quantidade-de-pontos", atracoes.length);
    this.pontos = atracoes.map((atracao, indice) => ({
      botao: this.criarBotao(atracao, aoEscolherAtracao),
      fracaoDaAltura: (indice + 1) / (atracoes.length + 1),
    }));

    this.redimensionar = this.redimensionar.bind(this);
    window.addEventListener("resize", this.redimensionar);
    this.redimensionar();
  }

  criarBotao(atracao, aoEscolherAtracao) {
    const botao = document.createElement("button");
    botao.type = "button";
    botao.className = "ponto";
    botao.innerHTML = '<span class="ponto__astro" aria-hidden="true"></span><span class="ponto__nome"></span>';
    botao.querySelector(".ponto__nome").textContent = atracao.nome;
    botao.addEventListener("click", () => aoEscolherAtracao(atracao));
    this.camadaDosPontos.append(botao);
    return botao;
  }

  redimensionar() {
    const largura = this.secao.clientWidth;
    const altura = this.secao.clientHeight;
    this.svg.setAttribute("viewBox", `0 0 ${largura} ${altura}`);
    this.caminho.setAttribute("d", descreverCaminho(largura, altura));
    this.comprimento = this.caminho.getTotalLength();
    this.caminho.style.strokeDasharray = `${this.comprimento}`;
    this.amostras = Array.from({ length: AMOSTRAS_DO_CAMINHO + 1 }, (_, indice) => {
      const comprimento = (this.comprimento * indice) / AMOSTRAS_DO_CAMINHO;
      return { comprimento, altura: this.caminho.getPointAtLength(comprimento).y };
    });

    // Pontos com o mesmo espaço vertical entre si: pelo comprimento da linha, os que caem no trecho
    // em que o S atravessa a tela ficavam quase na mesma altura.
    for (const ponto of this.pontos) {
      const posicao = this.caminho.getPointAtLength(this.comprimentoAteAAltura(altura * ponto.fracaoDaAltura));
      ponto.alturaNaSecao = posicao.y;
      ponto.botao.style.left = `${posicao.x}px`;
      ponto.botao.style.top = `${posicao.y}px`;
      ponto.botao.classList.toggle("ponto--nome-a-esquerda", posicao.x > largura * 0.6);
    }
    this.atualizar();
  }

  // Comprimento da linha até o ponto em que ela cruza a altura pedida. A curva em S
  // tem trechos quase horizontais, então a proporção da altura não serve.
  comprimentoAteAAltura(altura) {
    const amostra = this.amostras.find((candidata) => candidata.altura >= altura);
    return amostra ? amostra.comprimento : this.comprimento;
  }

  atualizar() {
    const retangulo = this.secao.getBoundingClientRect();
    const linhaDeAvanco = window.innerHeight * ALTURA_DA_TELA_EM_QUE_A_LINHA_AVANCA;
    const progresso = limitar((linhaDeAvanco - retangulo.top) / retangulo.height, 0, 1);
    const comprimentoDesenhado = progresso > 0 ? this.comprimentoAteAAltura(linhaDeAvanco - retangulo.top) : 0;
    this.caminho.style.strokeDashoffset = `${this.comprimento - comprimentoDesenhado}`;
    const nitidez = suavizar(limitar(progresso / PROGRESSO_EM_QUE_A_LINHA_FICA_NITIDA, 0, 1));
    this.caminho.style.opacity = `${OPACIDADE_FINAL_DA_LINHA * nitidez}`;
    for (const ponto of this.pontos) {
      const alturaNaTela = retangulo.top + ponto.alturaNaSecao;
      ponto.botao.classList.toggle("ponto--visivel", alturaNaTela <= window.innerHeight * ALTURA_DA_TELA_EM_QUE_OS_PONTOS_ACENDEM);
    }
  }
}
