"use strict";

/*
  Desenha os corpos celestes como esferas que giram, a partir de mapas equiretangulares.
  Um canvas WebGL2 cobre o palco, entre o mapa do sistema e os painéis, sem receber toques.
  Cada elemento com data-esfera="<id>" marca onde desenhar: o renderizador lê a posição e o
  tamanho dele a cada quadro. Um <canvas data-esfera data-copiar> fica por cima de um painel
  (os carimbos do passaporte): a esfera é desenhada por baixo e copiada para dentro dele.
*/

const Esferas = (() => {
  const VISUAL = {
    sol:      { textura: "sol",      emissivo: true,  escalaQuadro: 1.75, inclinacao: 0,     vista: 0.1,  segundosPorVolta: 160 },
    mercurio: { textura: "mercurio", inclinacao: 0.03,  vista: 0.2,  segundosPorVolta: 90 },
    venus:    { textura: "venus",    inclinacao: 0.05,  vista: 0.2,  segundosPorVolta: -120 },
    terra:    { textura: "terra",    inclinacao: 0.41,  vista: 0.25, segundosPorVolta: 60 },
    marte:    { textura: "marte",    inclinacao: 0.44,  vista: 0.25, segundosPorVolta: 70 },
    jupiter:  { textura: "jupiter",  inclinacao: 0.05,  vista: 0.15, segundosPorVolta: 45 },
    saturno:  { textura: "saturno",  inclinacao: 0.47,  vista: 0.42, segundosPorVolta: 50, anel: true, escalaQuadro: 2.35 },
    urano:    { textura: "urano",    inclinacao: 1.71,  vista: 0.2,  segundosPorVolta: 55 },
    netuno:   { textura: "netuno",   inclinacao: 0.49,  vista: 0.2,  segundosPorVolta: 55 },
    plutao:   { textura: "plutao",   inclinacao: 0.1,   vista: 0.55, segundosPorVolta: 100, longitudeInicial: Math.PI },
  };

  const SOMBREADOR_VERTICE = `#version 300 es
    in vec2 a_canto;
    uniform vec2 u_centro;
    uniform float u_metadeQuadro;
    uniform vec2 u_resolucao;
    uniform float u_escalaQuadro;
    out vec2 v_ponto;
    void main() {
      /* No sombreador o eixo y aponta para cima (norte); na tela, o pixel cresce para baixo. */
      v_ponto = vec2(a_canto.x, -a_canto.y) * u_escalaQuadro;
      vec2 pixel = u_centro + a_canto * u_metadeQuadro;
      vec2 clip = pixel / u_resolucao * 2.0 - 1.0;
      gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
    }`;

  const SOMBREADOR_FRAGMENTO = `#version 300 es
    precision highp float;
    in vec2 v_ponto;
    uniform sampler2D u_textura;
    uniform sampler2D u_anel;
    uniform float u_rotacao;
    uniform float u_inclinacao;
    uniform float u_vista;
    uniform vec3 u_luz;
    uniform float u_emissivo;
    uniform float u_temAnel;
    uniform float u_raioPixels;
    uniform float u_opacidade;
    uniform float u_brilho;
    out vec4 cor;

    const vec3 DOURADO = vec3(0.965, 0.78, 0.42);
    const float LUZ_AMBIENTE = 0.32;
    const float ALCANCE_DO_BRILHO = 1.5;

    const float PI = 3.14159265;
    const float RAIO_INTERNO_ANEL = 1.24;
    const float RAIO_EXTERNO_ANEL = 2.27;

    mat3 girarX(float a) { float c = cos(a), s = sin(a); return mat3(1.0, 0.0, 0.0, 0.0, c, s, 0.0, -s, c); }
    mat3 girarZ(float a) { float c = cos(a), s = sin(a); return mat3(c, s, 0.0, -s, c, 0.0, 0.0, 0.0, 1.0); }

    void main() {
      vec2 p = v_ponto;
      float distancia = length(p);
      float suavizacao = 1.5 / u_raioPixels;
      mat3 corpoParaTela = girarZ(u_inclinacao) * girarX(u_vista);
      mat3 telaParaCorpo = transpose(corpoParaTela);

      vec4 esfera = vec4(0.0);
      float profundidadeEsfera = -10.0;

      if (distancia < 1.0 + suavizacao) {
        float z = sqrt(max(0.0, 1.0 - distancia * distancia));
        vec3 normalTela = vec3(p, z);
        vec3 normal = telaParaCorpo * normalTela;
        /* Rotação de oeste para leste: na face visível, o relevo anda da esquerda para a direita. */
        float longitude = atan(normal.x, normal.z) - u_rotacao;
        float latitude = asin(clamp(normal.y, -1.0, 1.0));
        /* Escolhe entre duas parametrizações da longitude para não aparecer a costura do mapa. */
        float u1 = fract(longitude / (2.0 * PI));
        float u2 = fract(longitude / (2.0 * PI) + 0.5) - 0.5;
        float u = fwidth(u1) < fwidth(u2) - 0.0001 ? u1 : u2;
        vec3 base = texture(u_textura, vec2(u, 0.5 - latitude / PI)).rgb;

        vec3 corEsfera;
        if (u_emissivo > 0.5) {
          corEsfera = base * (0.55 + 0.65 * pow(z, 0.45));
        } else {
          float difusa = max(dot(normalTela, u_luz), 0.0);
          /* Luz ambiente alta de propósito: o lado escuro continua legível sobre o fundo. */
          corEsfera = base * (LUZ_AMBIENTE + (1.0 - LUZ_AMBIENTE * 0.4) * difusa);
          corEsfera += vec3(0.35, 0.55, 0.85) * pow(1.0 - z, 3.0) * 0.3 * difusa;
        }
        corEsfera += DOURADO * pow(1.0 - z, 2.5) * u_brilho * 0.7;
        float alfa = 1.0 - smoothstep(1.0 - suavizacao, 1.0 + suavizacao, distancia);
        esfera = vec4(corEsfera * alfa, alfa);
        profundidadeEsfera = z;
      }

      vec4 resultado = esfera;

      /* Radar: brilho dourado que contorna a silhueta e respira (a intensidade vem do JS). */
      if (u_brilho > 0.0 && distancia > 0.98) {
        float intensidade = pow(1.0 - smoothstep(0.98, ALCANCE_DO_BRILHO, distancia), 2.0) * u_brilho * 0.9;
        resultado = resultado + vec4(DOURADO * intensidade, intensidade) * (1.0 - resultado.a);
      }

      if (u_emissivo > 0.5 && distancia > 0.98) {
        float brilho = pow(1.0 - smoothstep(0.98, 1.75, distancia), 2.2) * 0.55;
        vec4 halo = vec4(vec3(1.0, 0.55, 0.15) * brilho, brilho);
        resultado = resultado + halo * (1.0 - resultado.a);
      }

      if (u_temAnel > 0.5) {
        vec3 normalPlano = corpoParaTela * vec3(0.0, 1.0, 0.0);
        if (abs(normalPlano.z) > 0.001) {
          float zAnel = -(p.x * normalPlano.x + p.y * normalPlano.y) / normalPlano.z;
          float raio = length(vec3(p, zAnel));
          if (raio > RAIO_INTERNO_ANEL && raio < RAIO_EXTERNO_ANEL) {
            vec4 anel = texture(u_anel, vec2((raio - RAIO_INTERNO_ANEL) / (RAIO_EXTERNO_ANEL - RAIO_INTERNO_ANEL), 0.5));
            vec4 anelPre = vec4(anel.rgb * anel.a * 0.95, anel.a);
            if (zAnel > profundidadeEsfera) resultado = anelPre + resultado * (1.0 - anelPre.a);
            else resultado = resultado + anelPre * (1.0 - resultado.a);
          }
        }
      }

      cor = resultado * u_opacidade;
    }`;

  let gl = null;
  let canvas = null;
  let programa = null;
  let local = {};
  let texturaAnel = null;
  let anisotropico = null;
  const texturas = {};
  const rotacaoInicial = {};
  let inicioMs = performance.now();

  function compilar(tipo, codigo) {
    const sombreador = gl.createShader(tipo);
    gl.shaderSource(sombreador, codigo);
    gl.compileShader(sombreador);
    if (!gl.getShaderParameter(sombreador, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(sombreador));
    return sombreador;
  }

  function carregarTextura(caminho, repetir) {
    const textura = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, textura);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([20, 30, 50, 255]));
    const imagem = new Image();
    imagem.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, textura);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, imagem);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      /* Perto da borda a textura fica oblíqua; o filtro anisotrópico mantém o detalhe ali. */
      if (anisotropico) {
        const maximo = gl.getParameter(anisotropico.MAX_TEXTURE_MAX_ANISOTROPY_EXT);
        gl.texParameterf(gl.TEXTURE_2D, anisotropico.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, maximo));
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repetir ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    imagem.src = caminho;
    return textura;
  }

  function iniciar(elementoCanvas, pastaTexturas) {
    canvas = elementoCanvas;
    gl = canvas.getContext("webgl2", { premultipliedAlpha: true, antialias: false });
    if (!gl) return false;
    anisotropico = gl.getExtension("EXT_texture_filter_anisotropic");

    programa = gl.createProgram();
    gl.attachShader(programa, compilar(gl.VERTEX_SHADER, SOMBREADOR_VERTICE));
    gl.attachShader(programa, compilar(gl.FRAGMENT_SHADER, SOMBREADOR_FRAGMENTO));
    gl.linkProgram(programa);
    if (!gl.getProgramParameter(programa, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(programa));
    gl.useProgram(programa);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const atributo = gl.getAttribLocation(programa, "a_canto");
    gl.enableVertexAttribArray(atributo);
    gl.vertexAttribPointer(atributo, 2, gl.FLOAT, false, 0, 0);

    ["u_centro", "u_metadeQuadro", "u_resolucao", "u_escalaQuadro", "u_textura", "u_anel", "u_rotacao",
      "u_inclinacao", "u_vista", "u_luz", "u_emissivo", "u_temAnel", "u_raioPixels", "u_opacidade", "u_brilho"]
      .forEach((nome) => { local[nome] = gl.getUniformLocation(programa, nome); });

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    Object.entries(VISUAL).forEach(([id, visual]) => {
      texturas[id] = carregarTextura(`${pastaTexturas}/${visual.textura}.webp`, true);
      rotacaoInicial[id] = visual.longitudeInicial ?? Math.random() * Math.PI * 2;
    });
    texturaAnel = carregarTextura(`${pastaTexturas}/saturno-anel.webp`, false);
    return true;
  }

  const SEGUNDOS_POR_RESPIRACAO = 2.2;

  function intensidadeDaRespiracao(segundos) {
    const fase = 0.5 - 0.5 * Math.cos((segundos / SEGUNDOS_POR_RESPIRACAO) * Math.PI * 2);
    return 0.35 + 0.65 * fase;
  }

  function ajustarTamanho() {
    const proporcao = Math.min(window.devicePixelRatio || 1, 2);
    const largura = Math.round(canvas.clientWidth * proporcao);
    const altura = Math.round(canvas.clientHeight * proporcao);
    if (canvas.width !== largura || canvas.height !== altura) {
      canvas.width = largura;
      canvas.height = altura;
    }
    gl.viewport(0, 0, largura, altura);
    return proporcao;
  }

  function opacidadeVisivel(elemento) {
    let opacidade = 1;
    for (let atual = elemento; atual && atual !== document.body; atual = atual.parentElement) {
      opacidade *= Number(getComputedStyle(atual).opacity);
      if (opacidade === 0) break;
    }
    return opacidade;
  }

  /*
    A direção da luz vem de data-luz="x y z" (em coordenadas de tela: x à direita, y para cima,
    z para fora da tela), que o mapa do sistema calcula a partir da posição de cada corpo.
    Sem o atributo, a luz vem de cima, à esquerda e de frente.
  */
  const LUZ_PADRAO = [-0.45, 0.35, 0.82];

  function desenhar() {
    if (!gl) return;
    const proporcao = ajustarTamanho();
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(local.u_resolucao, canvas.width, canvas.height);
    gl.uniform1i(local.u_textura, 0);
    gl.uniform1i(local.u_anel, 1);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texturaAnel);

    const segundos = (performance.now() - inicioMs) / 1000;
    const origem = canvas.getBoundingClientRect();

    const alvos = [...document.querySelectorAll("[data-esfera]")]
      .map((elemento) => ({ elemento, area: elemento.getBoundingClientRect() }))
      .filter(({ area }) => area.width > 0)
      /* Profundidade pela altura do centro: no mapa inclinado, quem está mais acima está mais longe. */
      .sort((a, b) => (a.area.top + a.area.height / 2) - (b.area.top + b.area.height / 2));

    for (const { elemento, area } of alvos) {
      const id = elemento.dataset.esfera;
      const visual = VISUAL[id];
      if (!visual) continue;
      const opacidade = opacidadeVisivel(elemento);
      if (opacidade < 0.01) continue;

      const centroX = (area.left - origem.left + area.width / 2) * proporcao;
      const centroY = (area.top - origem.top + area.height / 2) * proporcao;
      const raio = (area.width / 2) * proporcao * (Number(elemento.dataset.fracao) || 1);
      const brilho = elemento.closest(".brilhando") ? intensidadeDaRespiracao(segundos) : 0;
      const escalaQuadro = Math.max(visual.escalaQuadro || 1.02, brilho > 0 ? 1.52 : 0);

      const luz = elemento.dataset.luz ? elemento.dataset.luz.split(" ").map(Number) : LUZ_PADRAO;
      const tamanhoLuz = Math.hypot(...luz) || 1;

      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, texturas[id]);
      gl.uniform2f(local.u_centro, centroX, centroY);
      gl.uniform1f(local.u_metadeQuadro, raio * escalaQuadro);
      gl.uniform1f(local.u_escalaQuadro, escalaQuadro);
      /* data-giro e data-inclinacao: ajustes vindos do arraste do dedo, em radianos. */
      const giroManual = Number(elemento.dataset.giro) || 0;
      const inclinacaoManual = Number(elemento.dataset.inclinacao) || 0;
      gl.uniform1f(local.u_rotacao, rotacaoInicial[id] + (segundos / visual.segundosPorVolta) * Math.PI * 2 + giroManual);
      gl.uniform1f(local.u_inclinacao, visual.inclinacao);
      gl.uniform1f(local.u_vista, visual.vista + inclinacaoManual);
      gl.uniform3f(local.u_luz, luz[0] / tamanhoLuz, luz[1] / tamanhoLuz, luz[2] / tamanhoLuz);
      gl.uniform1f(local.u_emissivo, visual.emissivo ? 1 : 0);
      gl.uniform1f(local.u_temAnel, visual.anel ? 1 : 0);
      gl.uniform1f(local.u_raioPixels, Math.max(raio, 1));
      gl.uniform1f(local.u_opacidade, elemento.dataset.copiar !== undefined ? 1 : opacidade);
      gl.uniform1f(local.u_brilho, brilho);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    for (const { elemento, area } of alvos) {
      if (elemento.dataset.copiar !== undefined) copiarPara(elemento, area, origem, proporcao);
    }
  }

  function copiarPara(destino, area, origem, proporcao) {
    const tamanho = Math.round(area.width * proporcao);
    if (destino.width !== tamanho) destino.width = destino.height = tamanho;
    const contexto = destino.getContext("2d");
    contexto.clearRect(0, 0, tamanho, tamanho);
    contexto.drawImage(
      canvas,
      (area.left - origem.left) * proporcao,
      (area.top - origem.top) * proporcao,
      tamanho, tamanho, 0, 0, tamanho, tamanho,
    );
  }

  return { iniciar, desenhar };
})();
