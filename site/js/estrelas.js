const CONFIG = {
  areaPorEstrela: 7000,
  maximoDeEstrelas: 380,
  fracaoDeEstrelasBrilhantes: 0.07,
  duracaoEntradaMs: 2200,
  paralaxeDaRolagem: 0.06,
  densidadeMaximaDePixels: 2,
};

const TONS = ["255, 255, 255", "222, 210, 255", "205, 255, 244"];

function criarSprite(rgb) {
  const tamanho = 64;
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = tamanho;
  const ctx = sprite.getContext("2d");
  const gradiente = ctx.createRadialGradient(tamanho / 2, tamanho / 2, 0, tamanho / 2, tamanho / 2, tamanho / 2);
  gradiente.addColorStop(0, `rgba(${rgb}, 1)`);
  gradiente.addColorStop(0.18, `rgba(${rgb}, 0.85)`);
  gradiente.addColorStop(0.45, `rgba(${rgb}, 0.18)`);
  gradiente.addColorStop(1, `rgba(${rgb}, 0)`);
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, tamanho, tamanho);
  return sprite;
}

function sortear(minimo, maximo) {
  return minimo + Math.random() * (maximo - minimo);
}

export class CampoDeEstrelas {
  constructor(canvas, { reduzirMovimento }) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.reduzirMovimento = reduzirMovimento;
    this.sprites = TONS.map(criarSprite);
    this.estrelas = [];
    this.deslocamentoDaRolagem = 0;
    this.inicio = performance.now();
    this.pausado = false;
    this.quadroAgendado = null;

    this.redimensionar = this.redimensionar.bind(this);
    this.desenharQuadro = this.desenharQuadro.bind(this);
    window.addEventListener("resize", this.redimensionar);
    this.redimensionar();
  }

  redimensionar() {
    const densidade = Math.min(window.devicePixelRatio || 1, CONFIG.densidadeMaximaDePixels);
    const largura = this.canvas.clientWidth;
    const altura = this.canvas.clientHeight;
    this.canvas.width = Math.round(largura * densidade);
    this.canvas.height = Math.round(altura * densidade);
    this.ctx.setTransform(densidade, 0, 0, densidade, 0, 0);
    // No celular a barra de endereço muda só a altura ao rolar; manter as estrelas evita que pulem.
    const mudouSoAltura = largura === this.largura && this.estrelas.length > 0;
    this.largura = largura;
    this.altura = altura;
    if (mudouSoAltura) {
      if (this.reduzirMovimento) this.desenhar(performance.now());
      return;
    }

    const quantidade = Math.min(Math.round((largura * altura) / CONFIG.areaPorEstrela), CONFIG.maximoDeEstrelas);
    this.estrelas = Array.from({ length: quantidade }, () => this.criarEstrela());
    if (this.reduzirMovimento) this.desenhar(performance.now());
  }

  criarEstrela() {
    const brilhante = Math.random() < CONFIG.fracaoDeEstrelasBrilhantes;
    return {
      x: Math.random() * this.largura,
      y: Math.random() * this.altura,
      tamanho: brilhante ? sortear(9, 15) : sortear(2.5, 5.5),
      opacidadeBase: brilhante ? sortear(0.55, 0.9) : sortear(0.25, 0.75),
      velocidadeDoBrilho: sortear(0.4, 1.8),
      fase: Math.random() * Math.PI * 2,
      profundidade: sortear(0.2, 1),
      sprite: this.sprites[Math.random() < 0.7 ? 0 : 1 + Math.floor(Math.random() * 2)],
    };
  }

  iniciar() {
    this.inicio = performance.now();
    if (this.reduzirMovimento) this.desenhar(this.inicio);
    else this.agendar();
  }

  definirRolagem(posicaoY) {
    this.deslocamentoDaRolagem = posicaoY * CONFIG.paralaxeDaRolagem;
    if (this.reduzirMovimento) this.desenhar(performance.now());
  }

  pausar() {
    this.pausado = true;
  }

  retomar() {
    if (!this.pausado) return;
    this.pausado = false;
    this.agendar();
  }

  agendar() {
    if (this.quadroAgendado === null && !this.pausado && !this.reduzirMovimento) {
      this.quadroAgendado = requestAnimationFrame(this.desenharQuadro);
    }
  }

  desenharQuadro(agora) {
    this.quadroAgendado = null;
    if (this.pausado) return;
    this.desenhar(agora);
    this.agendar();
  }

  desenhar(agora) {
    const { ctx, largura, altura } = this;
    const segundos = (agora - this.inicio) / 1000;
    const entrada = this.reduzirMovimento ? 1 : Math.min((agora - this.inicio) / CONFIG.duracaoEntradaMs, 1);

    ctx.clearRect(0, 0, largura, altura);
    for (const estrela of this.estrelas) {
      const cintilacao = this.reduzirMovimento ? 0.8 : 0.55 + 0.45 * Math.sin(segundos * estrela.velocidadeDoBrilho + estrela.fase);
      const y = (((estrela.y - this.deslocamentoDaRolagem * estrela.profundidade) % altura) + altura) % altura;
      ctx.globalAlpha = estrela.opacidadeBase * cintilacao * entrada;
      ctx.drawImage(estrela.sprite, estrela.x - estrela.tamanho / 2, y - estrela.tamanho / 2, estrela.tamanho, estrela.tamanho);
    }
    ctx.globalAlpha = 1;
  }
}
