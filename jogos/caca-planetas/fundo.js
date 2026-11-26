"use strict";

/*
  Céu do Caça-planetas, em camadas de canvas empilhadas (de trás para a frente):
  1. Nebulosa em movimento lento: duas versões da mesma nebulosa, com formas um pouco
     diferentes, que derivam em sentidos opostos e se misturam devagar. O efeito é de gás
     se deslocando e mudando de forma. Calculadas uma vez, em resolução baixa.
  2. Vinheta (bordas escuras), estrelas paradas e a faixa da Via Láctea, desenhadas uma vez.
  3. Estrelas que cintilam, redesenhadas a cada quadro (o canvas #fundo-ceu).

  Só a camada 3 é redesenhada. A deriva e a mistura das nebulosas são transform e opacity
  em CSS, que a placa de vídeo compõe sem redesenhar: redesenhar o céu inteiro a cada
  quadro derrubava o jogo para menos de 20 fps em telas Retina (26/11/2026).
*/

const Fundo = (() => {
  const ESTRELAS_POR_TELA_CHEIA = 520;
  const FRACAO_CINTILANTE = 0.22;
  const ESTRELAS_NA_FAIXA = 900;
  const SEMENTE = 20261210;

  /* Sobra de nebulosa em volta da tela (fração da largura), para ela poder derivar sem mostrar borda. */
  const MARGEM_DA_NEBULOSA = 0.07;
  const SEGUNDOS_DA_DERIVA_HORIZONTAL = 150;
  const SEGUNDOS_DA_DERIVA_VERTICAL = 210;
  const SEGUNDOS_DA_TRANSFORMACAO = 50;

  let canvas = null;
  let contexto = null;
  let nebulosaA = null;
  let nebulosaB = null;
  let camadaParada = null;
  let margem = 0;
  let cintilantes = [];
  let proporcao = 1;

  /* Gerador com semente: o céu fica igual a cada carregamento. */
  function gerador(semente) {
    let estadoInterno = semente >>> 0;
    return () => {
      estadoInterno = (estadoInterno + 0x6d2b79f5) >>> 0;
      let t = estadoInterno;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function corDeEstrela(aleatorio) {
    const sorteio = aleatorio();
    if (sorteio < 0.12) return [255, 214, 170];
    if (sorteio < 0.3) return [190, 215, 255];
    return [240, 244, 255];
  }

  /* Ruído de valor com interpolação suave, somado em oitavas (fbm). */
  function ruido(x, y) {
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const xf = x - xi;
    const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = valorDaGrade(xi, yi);
    const b = valorDaGrade(xi + 1, yi);
    const c = valorDaGrade(xi, yi + 1);
    const d = valorDaGrade(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }

  function valorDaGrade(x, y) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + SEMENTE;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  function fbm(x, y) {
    let soma = 0;
    let amplitude = 0.5;
    for (let oitava = 0; oitava < 5; oitava++) {
      soma += amplitude * ruido(x, y);
      x = x * 2.03 + 17.1;
      y = y * 2.03 + 9.7;
      amplitude *= 0.5;
    }
    return soma / 0.96875;
  }

  function suave(borda0, borda1, valor) {
    const t = Math.min(Math.max((valor - borda0) / (borda1 - borda0), 0), 1);
    return t * t * (3 - 2 * t);
  }

  function misturar(cor1, cor2, t) {
    return [cor1[0] + (cor2[0] - cor1[0]) * t, cor1[1] + (cor2[1] - cor1[1]) * t, cor1[2] + (cor2[2] - cor1[2]) * t];
  }

  /*
    Nebulosa: o ruído é "dobrado" sobre ele mesmo (domain warping) para formar nuvens com fios.
    As cores seguem o gradiente da identidade (violeta, magenta e verde-água) sobre azul profundo.
    É calculada em resolução baixa e ampliada com suavização, o que já dá o aspecto de gás.
  */
  const AZUL = [38, 78, 190];
  const VIOLETA = [112, 58, 196];
  const MAGENTA = [176, 52, 150];
  const VERDE_AGUA = [28, 150, 165];
  const REDUCAO_DA_NEBULOSA = 5;

  /* dobra: desloca o "dobramento" do ruído; valores próximos dão nuvens parecidas, com formas um pouco diferentes. */
  function gerarNebulosa(largura, altura, dobra) {
    const larguraPequena = Math.ceil(largura / REDUCAO_DA_NEBULOSA);
    const alturaPequena = Math.ceil(altura / REDUCAO_DA_NEBULOSA);
    const pequeno = document.createElement("canvas");
    pequeno.width = larguraPequena;
    pequeno.height = alturaPequena;
    const contextoPequeno = pequeno.getContext("2d");
    const imagem = contextoPequeno.createImageData(larguraPequena, alturaPequena);
    const escalaDoRuido = 2.4 / alturaPequena;

    for (let y = 0; y < alturaPequena; y++) {
      for (let x = 0; x < larguraPequena; x++) {
        const nx = x * escalaDoRuido;
        const ny = y * escalaDoRuido;
        const desvioX = fbm(nx + 1.7, ny + 9.2);
        const desvioY = fbm(nx + 8.3, ny + 2.8);
        const densidade = fbm(nx + 2.2 * desvioX + dobra, ny + 2.2 * desvioY - dobra * 0.6);
        const tom = fbm(nx * 0.55 + 4.1, ny * 0.55 + 7.3);
        const poeira = suave(0.56, 0.78, fbm(nx * 1.7 + 3.3, ny * 1.7 + 5.9));

        let cor = misturar(AZUL, VIOLETA, suave(0.35, 0.6, tom));
        cor = misturar(cor, MAGENTA, suave(0.58, 0.8, tom));
        cor = misturar(VERDE_AGUA, cor, suave(0.22, 0.42, tom));

        const nuvem = Math.pow(suave(0.38, 0.82, densidade), 1.3);
        const fio = Math.pow(1 - Math.abs(2 * densidade - 1), 8) * 0.35;
        const intensidade = (nuvem * 0.62 + fio) * (1 - 0.55 * poeira);

        const i = (y * larguraPequena + x) * 4;
        imagem.data[i] = 4 + cor[0] * intensidade;
        imagem.data[i + 1] = 8 + cor[1] * intensidade;
        imagem.data[i + 2] = 22 + cor[2] * intensidade;
        imagem.data[i + 3] = 255;
      }
    }
    contextoPequeno.putImageData(imagem, 0, 0);
    return pequeno;
  }

  /* Bordas mais escuras, para o olhar ficar no centro. */
  function gerarVinheta(largura, altura) {
    const camada = document.createElement("canvas");
    camada.width = largura;
    camada.height = altura;
    const alvo = camada.getContext("2d");
    const gradiente = alvo.createRadialGradient(largura * 0.45, altura * 0.5, altura * 0.3, largura * 0.45, altura * 0.5, largura * 0.75);
    gradiente.addColorStop(0, "rgba(2, 5, 14, 0)");
    gradiente.addColorStop(1, "rgba(2, 5, 14, 0.7)");
    alvo.fillStyle = gradiente;
    alvo.fillRect(0, 0, largura, altura);
    return camada;
  }

  function desenharFaixa(alvo, largura, altura, aleatorio) {
    /* Faixa diagonal suave, do canto inferior esquerdo ao superior direito. */
    for (let i = 0; i < ESTRELAS_NA_FAIXA; i++) {
      const aoLongo = aleatorio();
      const espalhamento = (aleatorio() + aleatorio() + aleatorio() - 1.5) * 0.16;
      const x = (aoLongo + espalhamento * 0.35) * largura;
      const y = (1 - aoLongo * 0.85 + espalhamento) * altura - altura * 0.05;
      const raio = (0.25 + aleatorio() * 0.5) * proporcao;
      alvo.fillStyle = `rgba(200, 215, 255, ${0.12 + aleatorio() * 0.25})`;
      alvo.beginPath();
      alvo.arc(x, y, raio, 0, Math.PI * 2);
      alvo.fill();
    }
  }

  function desenharEstrela(alvo, estrela, brilho) {
    const [r, g, b] = estrela.cor;
    if (estrela.grande) {
      const halo = alvo.createRadialGradient(estrela.x, estrela.y, 0, estrela.x, estrela.y, estrela.raio * 4);
      halo.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${brilho * 0.35})`);
      halo.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      alvo.fillStyle = halo;
      alvo.fillRect(estrela.x - estrela.raio * 4, estrela.y - estrela.raio * 4, estrela.raio * 8, estrela.raio * 8);
    }
    alvo.fillStyle = `rgba(${r}, ${g}, ${b}, ${brilho})`;
    alvo.beginPath();
    alvo.arc(estrela.x, estrela.y, estrela.raio, 0, Math.PI * 2);
    alvo.fill();

    if (estrela.cruz && brilho > 0.55) {
      const tamanho = estrela.raio * 7 * brilho;
      const gradienteH = alvo.createLinearGradient(estrela.x - tamanho, 0, estrela.x + tamanho, 0);
      gradienteH.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      gradienteH.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${brilho * 0.8})`);
      gradienteH.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      alvo.fillStyle = gradienteH;
      alvo.fillRect(estrela.x - tamanho, estrela.y - 0.5 * proporcao, tamanho * 2, proporcao);
      const gradienteV = alvo.createLinearGradient(0, estrela.y - tamanho, 0, estrela.y + tamanho);
      gradienteV.addColorStop(0, `rgba(${r}, ${g}, ${b}, 0)`);
      gradienteV.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, ${brilho * 0.8})`);
      gradienteV.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
      alvo.fillStyle = gradienteV;
      alvo.fillRect(estrela.x - 0.5 * proporcao, estrela.y - tamanho, proporcao, tamanho * 2);
    }
  }

  function montar() {
    proporcao = Math.min(window.devicePixelRatio || 1, 1.5);
    const largura = Math.round(window.innerWidth * proporcao);
    const altura = Math.round(window.innerHeight * proporcao);
    /* Janela ainda sem tamanho (aba aberta em segundo plano): o céu é montado no próximo resize. */
    if (!largura || !altura) return;
    canvas.width = largura;
    canvas.height = altura;

    margem = Math.round(largura * MARGEM_DA_NEBULOSA);
    nebulosaA = trocarCamada(nebulosaA, gerarNebulosa(largura + margem * 2, altura + margem * 2, 0), "fundo-nebulosa");
    nebulosaB = trocarCamada(nebulosaB, gerarNebulosa(largura + margem * 2, altura + margem * 2, 0.45), "fundo-nebulosa");
    for (const nebulosa of [nebulosaA, nebulosaB]) {
      nebulosa.style.width = `${(largura + margem * 2) / proporcao}px`;
      nebulosa.style.height = `${(altura + margem * 2) / proporcao}px`;
    }

    const parada = gerarVinheta(largura, altura).getContext("2d");
    camadaParada = trocarCamada(camadaParada, parada.canvas, "fundo");
    const aleatorio = gerador(SEMENTE);

    desenharFaixa(parada, largura, altura, aleatorio);

    const quantidade = Math.round(ESTRELAS_POR_TELA_CHEIA * (window.innerWidth * window.innerHeight) / (1920 * 1080));
    /* Tamanho das estrelas acompanha a escala da tela, como o resto da arte (1920x1080 = 1). */
    const escala = Math.max(0.75, Math.min(window.innerWidth / 1920, window.innerHeight / 1080));
    cintilantes = [];
    for (let i = 0; i < quantidade; i++) {
      const grande = aleatorio() < 0.08;
      const estrela = {
        grande,
        x: aleatorio() * largura,
        y: aleatorio() * altura,
        raio: (grande ? 1.5 + aleatorio() * 1 : 0.55 + aleatorio() * 0.8) * proporcao * escala,
        cor: corDeEstrela(aleatorio),
        brilhoBase: grande ? 0.75 + aleatorio() * 0.25 : 0.3 + aleatorio() * 0.5,
        velocidade: 0.6 + aleatorio() * 2.2,
        fase: aleatorio() * Math.PI * 2,
        cruz: false,
      };
      if (aleatorio() < FRACAO_CINTILANTE || grande) {
        estrela.cruz = grande && aleatorio() < 0.5;
        cintilantes.push(estrela);
      } else {
        desenharEstrela(parada, estrela, estrela.brilhoBase);
      }
    }
  }

  /* Põe a camada nova no lugar da anterior (ou antes do canvas das cintilantes, na primeira vez). */
  function trocarCamada(anterior, nova, classe) {
    nova.className = classe;
    nova.setAttribute("aria-hidden", "true");
    if (anterior) anterior.replaceWith(nova);
    else canvas.before(nova);
    return nova;
  }

  function iniciar(elementoCanvas) {
    canvas = elementoCanvas;
    contexto = canvas.getContext("2d");
    montar();
    let espera = null;
    window.addEventListener("resize", () => {
      clearTimeout(espera);
      espera = setTimeout(montar, 150);
    });
  }

  function moverNebulosa(segundos) {
    const derivaX = margem * 0.9 * Math.sin((segundos / SEGUNDOS_DA_DERIVA_HORIZONTAL) * Math.PI * 2);
    const derivaY = margem * 0.9 * Math.sin((segundos / SEGUNDOS_DA_DERIVA_VERTICAL) * Math.PI * 2 + 1);
    const mistura = 0.5 - 0.5 * Math.cos((segundos / SEGUNDOS_DA_TRANSFORMACAO) * Math.PI * 2);
    const posicao = (deslocamento) => ((-margem + deslocamento) / proporcao).toFixed(2);

    nebulosaA.style.transform = `translate3d(${posicao(derivaX)}px, ${posicao(derivaY)}px, 0)`;
    nebulosaB.style.transform = `translate3d(${posicao(-derivaX * 0.8)}px, ${posicao(-derivaY * 0.8)}px, 0)`;
    nebulosaB.style.opacity = mistura.toFixed(3);
  }

  function desenhar(agoraMs) {
    if (!contexto || !nebulosaA) return;
    const segundos = agoraMs / 1000;
    moverNebulosa(segundos);
    contexto.clearRect(0, 0, canvas.width, canvas.height);
    for (const estrela of cintilantes) {
      const oscilacao = 0.5 + 0.5 * Math.sin(segundos * estrela.velocidade + estrela.fase);
      const brilho = estrela.brilhoBase * (0.25 + 0.75 * oscilacao * oscilacao);
      desenharEstrela(contexto, estrela, brilho);
    }
  }

  return { iniciar, desenhar };
})();
