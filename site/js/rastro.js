export const PONTOS_DO_RASTRO = 12;

const CONFIG = {
  rigidezDaMola: 70,
  amortecimento: 0.85,
  forcaDaCabeca: 0.55,
  raioDaCabeca: 0.16,
  tempoParaAtivarSegundos: 0.35,
  distanciaEntreMarcas: 0.025,
  raioInicialDaMarca: 0.13,
  crescimentoDoRaioPorSegundo: 0.09,
  meiaVidaDaMarcaSegundos: 0.6,
  velocidadeParaForcaMaxima: 2.5,
  forcaMinimaDaMarca: 0.15,
};

// Posições em unidades da nebulosa: centro da tela em (0, 0), lado menor = 1, y para cima.
function paraCoordenadasDaNebulosa(clienteX, clienteY) {
  const largura = window.innerWidth;
  const altura = window.innerHeight;
  const ladoMenor = Math.min(largura, altura);
  return { x: (clienteX - largura / 2) / ladoMenor, y: (altura / 2 - clienteY) / ladoMenor };
}

export class RastroDoPonteiro {
  constructor() {
    this.alvo = { x: 0, y: 0 };
    this.posicao = { x: 0, y: 0 };
    this.velocidade = { x: 0, y: 0 };
    this.ativo = false;
    this.intensidade = 0;
    this.marcas = [];
    this.ultimaMarca = null;
    this.dados = new Float32Array(PONTOS_DO_RASTRO * 4);
    this.ouvirPonteiro();
  }

  ouvirPonteiro() {
    const mover = (clienteX, clienteY) => {
      this.alvo = paraCoordenadasDaNebulosa(clienteX, clienteY);
      if (this.intensidade < 0.01) {
        this.posicao = { ...this.alvo };
        this.velocidade = { x: 0, y: 0 };
        this.ultimaMarca = { ...this.alvo };
      }
      this.ativo = true;
    };
    const soltar = () => {
      this.ativo = false;
    };

    // O toque usa touchmove, que continua chegando durante a rolagem da página.
    window.addEventListener("pointermove", (evento) => {
      if (evento.pointerType !== "touch") mover(evento.clientX, evento.clientY);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", soltar);
    window.addEventListener("blur", soltar);
    window.addEventListener("touchstart", (evento) => mover(evento.touches[0].clientX, evento.touches[0].clientY), { passive: true });
    window.addEventListener("touchmove", (evento) => mover(evento.touches[0].clientX, evento.touches[0].clientY), { passive: true });
    window.addEventListener("touchend", soltar, { passive: true });
    window.addEventListener("touchcancel", soltar, { passive: true });
  }

  atualizar(segundos) {
    const dt = Math.min(segundos, 0.05);
    this.moverPelaMola(dt);

    const alvoDaIntensidade = this.ativo ? 1 : 0;
    this.intensidade += (alvoDaIntensidade - this.intensidade) * Math.min(dt / CONFIG.tempoParaAtivarSegundos, 1);

    this.deixarMarcaSeMoveu();
    this.envelhecerMarcas(dt);
    this.preencherDados();
  }

  moverPelaMola(dt) {
    const rigidez = CONFIG.rigidezDaMola;
    const atrito = 2 * Math.sqrt(rigidez) * CONFIG.amortecimento;
    for (const eixo of ["x", "y"]) {
      const aceleracao = (this.alvo[eixo] - this.posicao[eixo]) * rigidez - this.velocidade[eixo] * atrito;
      this.velocidade[eixo] += aceleracao * dt;
      this.posicao[eixo] += this.velocidade[eixo] * dt;
    }
  }

  deixarMarcaSeMoveu() {
    if (!this.ultimaMarca || this.intensidade < 0.05) return;
    const distancia = Math.hypot(this.posicao.x - this.ultimaMarca.x, this.posicao.y - this.ultimaMarca.y);
    if (distancia < CONFIG.distanciaEntreMarcas) return;

    const rapidez = Math.hypot(this.velocidade.x, this.velocidade.y);
    const forca = Math.max(Math.min(rapidez / CONFIG.velocidadeParaForcaMaxima, 1), CONFIG.forcaMinimaDaMarca);
    this.marcas.unshift({ x: this.posicao.x, y: this.posicao.y, forca: forca * this.intensidade, raio: CONFIG.raioInicialDaMarca });
    this.marcas.length = Math.min(this.marcas.length, PONTOS_DO_RASTRO - 1);
    this.ultimaMarca = { ...this.posicao };
  }

  envelhecerMarcas(dt) {
    const decaimento = Math.pow(0.5, dt / CONFIG.meiaVidaDaMarcaSegundos);
    for (const marca of this.marcas) {
      marca.forca *= decaimento;
      marca.raio += CONFIG.crescimentoDoRaioPorSegundo * dt;
    }
    this.marcas = this.marcas.filter((marca) => marca.forca > 0.005);
  }

  preencherDados() {
    this.dados.fill(0);
    this.dados.set([this.posicao.x, this.posicao.y, CONFIG.forcaDaCabeca * this.intensidade, CONFIG.raioDaCabeca], 0);
    this.marcas.forEach((marca, indice) => {
      this.dados.set([marca.x, marca.y, marca.forca, marca.raio], (indice + 1) * 4);
    });
  }
}
