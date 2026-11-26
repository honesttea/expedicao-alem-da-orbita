const raiz = document.documentElement;

function prepararDialogo(dialogo) {
  dialogo.addEventListener("click", (evento) => {
    if (evento.target === dialogo) dialogo.close();
  });
  dialogo.addEventListener("close", () => {
    if (!document.querySelector("dialog[open]")) raiz.classList.remove("com-dialogo");
  });
  dialogo.querySelector("[data-fechar]").addEventListener("click", () => dialogo.close());
}

function abrirDialogo(dialogo) {
  raiz.classList.add("com-dialogo");
  dialogo.showModal();
}

export function criarPainelDeAtracao({ aoAbrirJogo, aoFecharJogo }) {
  const painel = document.getElementById("painel");
  const telaDoJogo = document.getElementById("jogo");
  const quadroDoJogo = telaDoJogo.querySelector(".jogo__quadro");
  prepararDialogo(painel);
  prepararDialogo(telaDoJogo);

  let atracaoAberta = null;

  painel.querySelector(".painel__jogar").addEventListener("click", () => {
    painel.close();
    telaDoJogo.classList.remove("jogo--carregado");
    quadroDoJogo.title = atracaoAberta.nome;
    quadroDoJogo.src = atracaoAberta.jogo;
    aoAbrirJogo();
    abrirDialogo(telaDoJogo);
  });

  quadroDoJogo.addEventListener("load", () => {
    if (quadroDoJogo.getAttribute("src") !== "about:blank") telaDoJogo.classList.add("jogo--carregado");
  });

  // Descarregar o jogo ao fechar para parar WebGL, áudio e vídeo.
  telaDoJogo.addEventListener("close", () => {
    quadroDoJogo.src = "about:blank";
    aoFecharJogo();
  });

  return function abrirAtracao(atracao) {
    atracaoAberta = atracao;
    painel.querySelector(".painel__estacao").textContent = `${atracao.estacao} · ${atracao.nomeDaEstacao}`;
    painel.querySelector(".painel__titulo").textContent = atracao.nome;
    painel.querySelector(".painel__descricao").textContent = atracao.descricao;
    abrirDialogo(painel);
  };
}
