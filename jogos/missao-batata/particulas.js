"use strict";

const GRAVIDADE = 2600;
const LIMITE_DE_PARTICULAS = 700;

/* Partículas leves num único canvas do tamanho do palco: água, adubo, poeira e brilhos. */
const Particulas = {
  canvas: null,
  contexto: null,
  lista: [],

  iniciar(canvas) {
    this.canvas = canvas;
    this.contexto = canvas.getContext("2d");
  },

  redimensionar(fatorDeResolucao) {
    this.canvas.width = Math.round(1080 * fatorDeResolucao);
    this.canvas.height = Math.round(1920 * fatorDeResolucao);
    this.contexto.setTransform(fatorDeResolucao, 0, 0, fatorDeResolucao, 0, 0);
  },

  adicionar(particula) {
    if (this.lista.length >= LIMITE_DE_PARTICULAS) this.lista.shift();
    this.lista.push({ idade: 0, ...particula });
  },

  /* Lança gotas que caem em arco da origem até algum ponto dentro do círculo de abertura. */
  agua(origem, destino, quantidade, abertura = 25) {
    const duracaoDoVoo = 0.3;
    for (let i = 0; i < quantidade; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const distancia = Math.sqrt(Math.random()) * abertura;
      const alvoX = destino.x + Math.cos(angulo) * distancia;
      const alvoY = destino.y + Math.sin(angulo) * distancia;
      this.adicionar({
        tipo: "agua",
        x: origem.x + (Math.random() - 0.5) * 8,
        y: origem.y,
        vx: (alvoX - origem.x) / duracaoDoVoo,
        vy: (alvoY - origem.y - 0.5 * GRAVIDADE * duracaoDoVoo * duracaoDoVoo) / duracaoDoVoo,
        vida: duracaoDoVoo,
        gravidade: GRAVIDADE,
      });
    }
  },

  /* Grãos que saem da boca do saco e se abrem até a largura da abertura ao cair. */
  graos(origem, quantidade, abertura = 30) {
    for (let i = 0; i < quantidade; i++) {
      this.adicionar({
        tipo: "grao",
        x: origem.x + (Math.random() - 0.5) * 40,
        y: origem.y,
        vx: (Math.random() - 0.5) * abertura * 4,
        vy: 100 + Math.random() * 150,
        // Tempo de cair cerca de 120 px (a boca do saco fica acima do dedo): o grão some ao tocar a terra.
        vida: 0.27,
        gravidade: GRAVIDADE,
        cor: CORES_DO_ADUBO[i % CORES_DO_ADUBO.length],
        raio: 3 + Math.random() * 3,
      });
    }
  },

  poeira(regiao, quantidade) {
    for (let i = 0; i < quantidade; i++) {
      this.adicionar({
        tipo: "poeira",
        x: regiao.x - 40 + Math.random() * 80,
        y: regiao.y + Math.random() * regiao.altura,
        vx: 500 + Math.random() * 400,
        vy: (Math.random() - 0.5) * 60,
        vida: (regiao.largura + 80) / 700,
        gravidade: 0,
        raio: 2 + Math.random() * 5,
      });
    }
  },

  brilhos(centro, quantidade) {
    for (let i = 0; i < quantidade; i++) {
      const angulo = Math.random() * Math.PI * 2;
      const velocidade = 150 + Math.random() * 250;
      this.adicionar({
        tipo: "brilho",
        x: centro.x,
        y: centro.y,
        vx: Math.cos(angulo) * velocidade,
        vy: Math.sin(angulo) * velocidade,
        vida: 0.7,
        gravidade: 200,
        raio: 6 + Math.random() * 6,
      });
    }
  },

  atualizar(segundos) {
    for (const particula of this.lista) {
      particula.idade += segundos;
      particula.vy += particula.gravidade * segundos;
      particula.x += particula.vx * segundos;
      particula.y += particula.vy * segundos;
    }
    this.lista = this.lista.filter((particula) => particula.idade < particula.vida);
  },

  desenhar() {
    const contexto = this.contexto;
    contexto.clearRect(0, 0, 1080, 1920);
    for (const particula of this.lista) {
      const restante = 1 - particula.idade / particula.vida;
      if (particula.tipo === "agua") {
        contexto.strokeStyle = `rgba(150, 210, 255, ${0.85 * restante + 0.15})`;
        contexto.lineWidth = 6;
        contexto.beginPath();
        contexto.moveTo(particula.x, particula.y);
        contexto.lineTo(particula.x - particula.vx * 0.02, particula.y - particula.vy * 0.02);
        contexto.stroke();
      } else if (particula.tipo === "grao") {
        contexto.fillStyle = particula.cor;
        contexto.beginPath();
        contexto.arc(particula.x, particula.y, particula.raio, 0, Math.PI * 2);
        contexto.fill();
      } else if (particula.tipo === "poeira") {
        contexto.fillStyle = `rgba(230, 140, 80, ${0.55 * restante})`;
        contexto.beginPath();
        contexto.arc(particula.x, particula.y, particula.raio, 0, Math.PI * 2);
        contexto.fill();
      } else if (particula.tipo === "brilho") {
        desenharEstrela(contexto, particula.x, particula.y, particula.raio * restante, `rgba(255, 220, 120, ${restante})`);
      }
    }
  },
};

function desenharEstrela(contexto, x, y, raio, cor) {
  contexto.fillStyle = cor;
  contexto.beginPath();
  contexto.moveTo(x, y - raio);
  contexto.quadraticCurveTo(x, y, x + raio, y);
  contexto.quadraticCurveTo(x, y, x, y + raio);
  contexto.quadraticCurveTo(x, y, x - raio, y);
  contexto.quadraticCurveTo(x, y, x, y - raio);
  contexto.fill();
}
