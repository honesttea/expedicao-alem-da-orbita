import { PONTOS_DO_RASTRO } from "./rastro.js";

const VERTEX_SHADER = `
attribute vec2 aPosicao;
void main() {
  gl_Position = vec4(aPosicao, 0.0, 1.0);
}
`;

// Ruído de valor com domain warping: as camadas de fbm deformam umas às outras
// e dão o aspecto de fluido. A máscara arredondada vira o "corpo" da nebulosa.
const FRAGMENT_SHADER = `
precision highp float;

uniform vec2 uResolucao;
uniform float uTempo;
uniform float uCrescimento;
uniform float uDissipacao;
uniform float uRaio;
uniform vec3 uVioleta;
uniform vec3 uMagenta;
uniform vec3 uAzul;
uniform vec3 uVerdeAgua;

// Cada ponto do rastro: xy = posição, z = força, w = raio de influência.
uniform vec4 uRastro[${PONTOS_DO_RASTRO}];
uniform float uEmpurrar;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}

float ruido(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i + vec3(0.0, 0.0, 0.0)), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x), f.y),
    f.z);
}

float fbm(vec3 p) {
  float valor = 0.0;
  float amplitude = 0.5;
  for (int oitava = 0; oitava < 4; oitava++) {
    valor += amplitude * ruido(p);
    p = p * 2.03 + vec3(1.7, 9.2, 3.1);
    amplitude *= 0.5;
  }
  return valor;
}

// Amostrar mais perto do ponto do rastro faz a névoa parecer empurrada para fora.
vec2 deformarPeloRastro(vec2 p) {
  vec2 deslocamento = vec2(0.0);
  for (int i = 0; i < ${PONTOS_DO_RASTRO}; i++) {
    vec4 ponto = uRastro[i];
    vec2 d = p - ponto.xy;
    float influencia = ponto.z * exp(-dot(d, d) / max(ponto.w * ponto.w, 0.0001));
    deslocamento += d * influencia * uEmpurrar;
  }
  return p - deslocamento;
}

void main() {
  vec2 p = (gl_FragCoord.xy - 0.5 * uResolucao) / min(uResolucao.x, uResolucao.y);
  p = deformarPeloRastro(p);
  float t = uTempo;

  vec2 q = vec2(fbm(vec3(p * 1.3, t)), fbm(vec3(p * 1.3 + vec2(5.2, 1.3), t)));
  vec2 r = vec2(
    fbm(vec3(p * 1.5 + 2.2 * q + vec2(1.7, 9.2), t * 1.4)),
    fbm(vec3(p * 1.5 + 2.2 * q + vec2(8.3, 2.8), t * 1.4))
  );
  float f = fbm(vec3(p * 1.7 + 2.4 * r, t * 0.8));

  float respiracao = 1.0 + 0.035 * sin(t * 9.0);
  float espalhamento = 1.0 + uDissipacao * 1.7;
  float raio = max(uRaio * uCrescimento * respiracao * espalhamento, 0.0001);

  float distancia = length(p) + (q.x - 0.5) * 0.4 + (r.y - 0.5) * 0.28;
  float distanciaRelativa = distancia / raio;
  float corpo = 1.0 - smoothstep(0.62, 1.05, distanciaRelativa);

  float limiar = uDissipacao * 0.8;
  float fiapos = smoothstep(limiar, limiar + 0.22, f + 0.18 * (1.0 - uDissipacao));
  float desvanecer = 1.0 - smoothstep(0.55, 1.0, uDissipacao);
  float mascara = corpo * fiapos * desvanecer;

  // Distribuição da página 8: magenta embaixo, azul no centro,
  // verde-água no alto à direita e violeta no alto à esquerda.
  vec2 deformado = p + (q - 0.5) * 0.9 + (r - 0.5) * 0.5;
  float escalaDasRegioes = max(raio, 0.25);
  float eixoPrincipal = dot(deformado, vec2(0.7071, 0.7071)) / escalaDasRegioes;
  float eixoLateral = dot(deformado, vec2(-0.7071, 0.7071)) / escalaDasRegioes;

  vec3 cor = uMagenta;
  cor = mix(cor, uVioleta, smoothstep(-0.55, 0.0, eixoPrincipal));
  cor = mix(cor, uAzul, smoothstep(-0.05, 0.25, eixoPrincipal) * (1.0 - smoothstep(0.25, 0.5, eixoPrincipal)) * 0.5);
  cor = mix(cor, uVerdeAgua, smoothstep(0.25, 0.7, eixoPrincipal));
  cor = mix(cor, uVioleta, smoothstep(0.15, 0.75, eixoLateral) * 0.65);

  float borda = smoothstep(0.1, 0.8, distanciaRelativa);
  float brilho = 0.72 + 0.4 * borda + 0.55 * (f - 0.5);
  vec3 saida = cor * brilho * mascara;

  saida += (hash(vec3(gl_FragCoord.xy, t)) - 0.5) / 255.0;
  gl_FragColor = vec4(max(saida, 0.0), 1.0);
}
`;

const CONFIG = {
  velocidade: 0.035,
  raioFinal: 0.6,
  atrasoEntradaMs: 250,
  duracaoEntradaMs: 2800,
  escalaResolucao: 0.5,
  escalaResolucaoModesta: 0.35,
  fpsMaximo: 60,
  fpsMaximoModesto: 30,
  forcaDeEmpurrar: 0.55,
};

function corHexParaVetor(hex) {
  const limpo = hex.trim().replace("#", "");
  return [0, 2, 4].map((inicio) => parseInt(limpo.slice(inicio, inicio + 2), 16) / 255);
}

function lerCorDoTema(nomeVariavel) {
  return corHexParaVetor(getComputedStyle(document.documentElement).getPropertyValue(nomeVariavel));
}

function suavizarSaida(x) {
  return 1 - Math.pow(1 - x, 3);
}

function compilarShader(gl, tipo, fonte) {
  const shader = gl.createShader(tipo);
  gl.shaderSource(shader, fonte);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(shader));
  }
  return shader;
}

function criarPrograma(gl) {
  const programa = gl.createProgram();
  gl.attachShader(programa, compilarShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER));
  gl.attachShader(programa, compilarShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER));
  gl.linkProgram(programa);
  if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(programa));
  }
  return programa;
}

export class Nebulosa {
  constructor(canvas, { reduzirMovimento, aparelhoModesto, rastro = null }) {
    this.canvas = canvas;
    this.reduzirMovimento = reduzirMovimento;
    this.rastro = rastro;
    this.ultimaAtualizacaoDoRastro = performance.now();
    this.escala = aparelhoModesto ? CONFIG.escalaResolucaoModesta : CONFIG.escalaResolucao;
    this.intervaloMinimoMs = 1000 / (aparelhoModesto ? CONFIG.fpsMaximoModesto : CONFIG.fpsMaximo);
    this.dissipacao = 0;
    this.inicio = performance.now();
    this.pausada = false;
    this.ultimoQuadro = 0;
    this.quadroAgendado = null;

    const gl = canvas.getContext("webgl", { antialias: false, alpha: false, premultipliedAlpha: false });
    if (!gl) throw new Error("WebGL indisponível");
    this.gl = gl;
    this.programa = criarPrograma(gl);
    this.prepararGeometria();
    this.uniformes = this.localizarUniformes();
    this.aplicarCores();

    this.redimensionar = this.redimensionar.bind(this);
    this.desenharQuadro = this.desenharQuadro.bind(this);
    window.addEventListener("resize", this.redimensionar);
    this.redimensionar();
  }

  prepararGeometria() {
    const { gl, programa } = this;
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const posicao = gl.getAttribLocation(programa, "aPosicao");
    gl.enableVertexAttribArray(posicao);
    gl.vertexAttribPointer(posicao, 2, gl.FLOAT, false, 0, 0);
    gl.useProgram(programa);
  }

  localizarUniformes() {
    const { gl, programa } = this;
    const nomes = [
      "uResolucao", "uTempo", "uCrescimento", "uDissipacao", "uRaio",
      "uVioleta", "uMagenta", "uAzul", "uVerdeAgua",
      "uRastro", "uEmpurrar",
    ];
    return Object.fromEntries(nomes.map((nome) => [nome, gl.getUniformLocation(programa, nome)]));
  }

  aplicarCores() {
    const { gl, uniformes } = this;
    gl.uniform3fv(uniformes.uVioleta, lerCorDoTema("--nebulosa-violeta"));
    gl.uniform3fv(uniformes.uMagenta, lerCorDoTema("--nebulosa-magenta"));
    gl.uniform3fv(uniformes.uAzul, lerCorDoTema("--nebulosa-azul"));
    gl.uniform3fv(uniformes.uVerdeAgua, lerCorDoTema("--nebulosa-verde-agua"));
    gl.uniform1f(uniformes.uEmpurrar, CONFIG.forcaDeEmpurrar);
  }

  // O raio é medido pelo lado menor da tela; em tela em pé a nebulosa
  // ficaria pequena, então cresce junto com a proporção.
  calcularRaio(largura, altura) {
    const proporcaoEmPe = altura / largura;
    if (proporcaoEmPe <= 1) return CONFIG.raioFinal;
    return CONFIG.raioFinal * Math.min(1 + (proporcaoEmPe - 1) * 0.45, 1.5);
  }

  redimensionar() {
    const largura = Math.max(1, Math.round(this.canvas.clientWidth * this.escala));
    const altura = Math.max(1, Math.round(this.canvas.clientHeight * this.escala));
    if (this.canvas.width === largura && this.canvas.height === altura) return;
    this.canvas.width = largura;
    this.canvas.height = altura;
    this.gl.viewport(0, 0, largura, altura);
    this.gl.uniform2f(this.uniformes.uResolucao, largura, altura);
    this.gl.uniform1f(this.uniformes.uRaio, this.calcularRaio(largura, altura));
    if (this.reduzirMovimento) this.desenhar(performance.now());
  }

  iniciar() {
    this.inicio = performance.now();
    if (this.reduzirMovimento) {
      this.desenhar(this.inicio);
      return;
    }
    this.agendar();
  }

  definirDissipacao(valor) {
    this.dissipacao = valor;
    if (this.reduzirMovimento) this.desenhar(performance.now());
    else this.agendar();
  }

  pausar() {
    this.pausada = true;
  }

  retomar() {
    if (!this.pausada) return;
    this.pausada = false;
    this.agendar();
  }

  agendar() {
    if (this.quadroAgendado === null && !this.pausada) {
      this.quadroAgendado = requestAnimationFrame(this.desenharQuadro);
    }
  }

  desenharQuadro(agora) {
    this.quadroAgendado = null;
    if (this.pausada) return;
    const nebulosaSumiu = this.dissipacao >= 1;
    if (!nebulosaSumiu && agora - this.ultimoQuadro >= this.intervaloMinimoMs - 1) {
      this.desenhar(agora);
      this.ultimoQuadro = agora;
    }
    if (nebulosaSumiu) {
      this.desenhar(agora);
      return;
    }
    this.agendar();
  }

  calcularCrescimento(agora) {
    if (this.reduzirMovimento) return 1;
    const decorrido = agora - this.inicio - CONFIG.atrasoEntradaMs;
    const progresso = Math.min(Math.max(decorrido / CONFIG.duracaoEntradaMs, 0), 1);
    return suavizarSaida(progresso);
  }

  desenhar(agora) {
    const { gl, uniformes } = this;
    const segundos = this.reduzirMovimento ? 12 : (agora - this.inicio) / 1000;
    gl.uniform1f(uniformes.uTempo, 3.0 + segundos * CONFIG.velocidade);
    gl.uniform1f(uniformes.uCrescimento, this.calcularCrescimento(agora));
    gl.uniform1f(uniformes.uDissipacao, this.dissipacao);
    if (this.rastro) {
      this.rastro.atualizar((agora - this.ultimaAtualizacaoDoRastro) / 1000);
      this.ultimaAtualizacaoDoRastro = agora;
      gl.uniform4fv(uniformes.uRastro, this.rastro.dados);
    }
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
