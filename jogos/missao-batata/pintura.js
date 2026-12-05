"use strict";

function pontoDentroDoPoligono(x, y, poligono) {
  let dentro = false;
  for (let i = 0, j = poligono.length - 1; i < poligono.length; j = i++) {
    const [xi, yi] = poligono[i];
    const [xj, yj] = poligono[j];
    const cruza = (yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi;
    if (cruza) dentro = !dentro;
  }
  return dentro;
}

function retanguloDoPoligono(poligono) {
  const xs = poligono.map(([x]) => x);
  const ys = poligono.map(([, y]) => y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, largura: Math.max(...xs) - x, altura: Math.max(...ys) - y };
}

/*
  Canvas sobre uma região da cena em que o jogador "pinta" com o dedo (molhar a terra,
  espalhar adubo, tirar a poeira dos painéis). A região é dividida em células para medir
  quanto já foi coberto; só contam as células cujo centro está dentro do polígono.

  Com "revelar" ({ imagem, x, y, largura }, em coordenadas da arte), o traço não pinta cor:
  vira uma máscara que mostra a imagem por baixo (a terra molhada sobre a seca).
*/
class CamadaDePintura {
  constructor(canvas, { poligono, margem = 0, tamanhoDaCelula = 30, revelar = null }) {
    this.canvas = canvas;
    this.contexto = canvas.getContext("2d");
    this.poligono = poligono;
    this.revelar = revelar;
    const area = retanguloDoPoligono(poligono);
    this.retangulo = {
      x: area.x - margem,
      y: area.y - margem,
      largura: area.largura + margem * 2,
      altura: area.altura + margem * 2,
    };
    Object.assign(canvas.style, {
      left: `${this.retangulo.x}px`,
      top: `${this.retangulo.y}px`,
      width: `${this.retangulo.largura}px`,
      height: `${this.retangulo.altura}px`,
    });
    canvas.width = this.retangulo.largura;
    canvas.height = this.retangulo.altura;
    if (revelar) {
      this.mascara = document.createElement("canvas");
      this.mascara.width = canvas.width;
      this.mascara.height = canvas.height;
      this.contextoDaMascara = this.mascara.getContext("2d");
    }

    this.celulas = [];
    for (let y = area.y + tamanhoDaCelula / 2; y < area.y + area.altura; y += tamanhoDaCelula) {
      for (let x = area.x + tamanhoDaCelula / 2; x < area.x + area.largura; x += tamanhoDaCelula) {
        if (pontoDentroDoPoligono(x, y, poligono)) this.celulas.push({ x, y, coberta: false });
      }
    }
    this.ultimoPonto = null;
  }

  limpar() {
    this.contexto.clearRect(0, 0, this.canvas.width, this.canvas.height);
    this.contextoDaMascara?.clearRect(0, 0, this.mascara.width, this.mascara.height);
    for (const celula of this.celulas) celula.coberta = false;
    this.ultimoPonto = null;
  }

  preencher(desenhar) {
    this.limpar();
    this.recortarNoPoligono(() => desenhar(this.contexto, this.canvas.width, this.canvas.height));
  }

  /* Passa a contar só as células em que o desenho atual tem pixel visível (ex.: os painéis, sem os vãos entre eles). */
  contarSoODesenhado() {
    const { data, width } = this.contexto.getImageData(0, 0, this.canvas.width, this.canvas.height);
    this.celulas = this.celulas.filter((celula) => {
      const x = Math.round(celula.x - this.retangulo.x);
      const y = Math.round(celula.y - this.retangulo.y);
      return data[(y * width + x) * 4 + 3] > 0;
    });
  }

  recortarNoPoligono(desenhar, contexto = this.contexto) {
    contexto.save();
    contexto.beginPath();
    this.poligono.forEach(([x, y], indice) => {
      const local = [x - this.retangulo.x, y - this.retangulo.y];
      if (indice === 0) contexto.moveTo(...local);
      else contexto.lineTo(...local);
    });
    contexto.closePath();
    contexto.clip();
    desenhar();
    contexto.restore();
  }

  terminarTraco() {
    this.ultimoPonto = null;
  }

  /* Liga o ponto anterior ao atual com carimbos próximos, para o traço não sair pontilhado. */
  tracar(ponto, raio, desenharCarimbo) {
    const anterior = this.ultimoPonto || ponto;
    const distancia = Math.hypot(ponto.x - anterior.x, ponto.y - anterior.y);
    const passos = Math.max(1, Math.ceil(distancia / (raio * 0.4)));
    const contexto = this.revelar ? this.contextoDaMascara : this.contexto;
    this.recortarNoPoligono(() => {
      for (let passo = 1; passo <= passos; passo++) {
        const x = anterior.x + ((ponto.x - anterior.x) * passo) / passos;
        const y = anterior.y + ((ponto.y - anterior.y) * passo) / passos;
        desenharCarimbo(contexto, x - this.retangulo.x, y - this.retangulo.y, raio);
        this.marcarCelulas(x, y, raio);
      }
    }, contexto);
    if (this.revelar) this.mostrarImagemNaMascara();
    this.ultimoPonto = ponto;
  }

  mostrarImagemNaMascara() {
    const { imagem, x, y, largura } = this.revelar;
    if (!imagem.complete || !imagem.naturalWidth) return;
    const altura = (imagem.naturalHeight * largura) / imagem.naturalWidth;
    const contexto = this.contexto;
    contexto.clearRect(0, 0, this.canvas.width, this.canvas.height);
    contexto.drawImage(imagem, x - this.retangulo.x, y - this.retangulo.y, largura, altura);
    contexto.globalCompositeOperation = "destination-in";
    contexto.drawImage(this.mascara, 0, 0);
    contexto.globalCompositeOperation = "source-over";
  }

  marcarCelulas(x, y, raio) {
    for (const celula of this.celulas) {
      if (!celula.coberta && Math.hypot(celula.x - x, celula.y - y) <= raio) celula.coberta = true;
    }
  }

  cobertura() {
    if (!this.celulas.length) return 1;
    return this.celulas.filter((celula) => celula.coberta).length / this.celulas.length;
  }
}

// Só tons escuros: grãos claros sobre a terra vermelha ficavam feios (João, 04/12/2026).
const CORES_DO_ADUBO = ["#1f0f06", "#2e1709", "#3b200e", "#4a2810"];

const Carimbos = {
  /*
    Opaco no miolo e suave na borda: usado como máscara da terra molhada, passar de novo no
    mesmo lugar não muda nada, e a borda do trecho molhado fica esfumada. A cor não aparece.
  */
  molhar(contexto, x, y, raio) {
    const gradiente = contexto.createRadialGradient(x, y, 0, x, y, raio);
    gradiente.addColorStop(0, "rgba(40, 8, 2, 1)");
    gradiente.addColorStop(0.75, "rgba(40, 8, 2, 1)");
    gradiente.addColorStop(1, "rgba(40, 8, 2, 0)");
    contexto.fillStyle = gradiente;
    contexto.beginPath();
    contexto.arc(x, y, raio, 0, Math.PI * 2);
    contexto.fill();
  },

  /* Grãos espalhados por todo o círculo (raiz quadrada: distribuição uniforme na área). */
  adubar(contexto, x, y, raio) {
    for (let i = 0; i < 18; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const distancia = Math.sqrt(Math.random()) * raio * 0.95;
      contexto.fillStyle = CORES_DO_ADUBO[i % CORES_DO_ADUBO.length];
      contexto.beginPath();
      contexto.arc(x + Math.cos(angulo) * distancia, y + Math.sin(angulo) * distancia, 2.5 + Math.random() * 3.5, 0, Math.PI * 2);
      contexto.fill();
    }
  },

  apagar(contexto, x, y, raio) {
    contexto.save();
    contexto.globalCompositeOperation = "destination-out";
    const gradiente = contexto.createRadialGradient(x, y, raio * 0.3, x, y, raio);
    gradiente.addColorStop(0, "rgba(0, 0, 0, 1)");
    gradiente.addColorStop(1, "rgba(0, 0, 0, 0)");
    contexto.fillStyle = gradiente;
    contexto.beginPath();
    contexto.arc(x, y, raio, 0, Math.PI * 2);
    contexto.fill();
    contexto.restore();
  },
};
