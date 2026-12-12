const canvas = document.getElementById("arena-canvas");
const ctx = canvas.getContext("2d");

let estadoJogo = {
  heroiId: null,
  heroi: null,
  faseAtual: 0,
  modo: "exploracao", // 'exploracao' | 'combate' | 'mirando_especial' | 'portal'
  turno: "jogador", // 'jogador' | 'inimigo'
  inimigos: [],
  projeteis: [],
  estrelasCaindo: [],
  particulas: [],
  textosFlutuantes: [],
  falas: [],
  dominioCapilarTimer: 0,
  portal: { ativo: false, x: 875, y: 270, raio: 36, angulo: 0 },
  timeScale: 1,
  slowMoTimer: 0,
  teclas: {},
  acaoEmAndamento: false
};

// --- Tela de Seleção ---
function renderizarSelecao() {
  const grid = document.getElementById("lista-herois");
  grid.innerHTML = "";

  Object.values(PERSONAGENS).forEach((p) => {
    const card = document.createElement("div");
    card.className = "card-heroi";
    card.innerHTML = `
      <div class="card-topo">
        <canvas class="mini-retrato" width="68" height="68" data-heroi="${p.id}"></canvas>
        <div>
          <h3>${p.nome}</h3>
          <span class="tag-classe">${p.classe}</span>
        </div>
      </div>
      <ul class="lista-poderes">
        <li><strong>HP:</strong> ${p.hpMax} | <strong>Movimento (WASD):</strong> ${p.movimentoPorTurno}</li>
        <li><strong>Básico (${p.ataqueBasico.nome}):</strong> ${p.ataqueBasico.descricao}</li>
        <li><strong>Especial (${p.especial.nome}):</strong> ${p.especial.descricao}</li>
        ${p.resumoPassivas.map((pas) => `<li><strong>Passiva:</strong> ${pas}</li>`).join("")}
      </ul>
      <button class="btn-primario" onclick="iniciarJogo('${p.id}')">Jogar com ${p.nome}</button>
    `;
    grid.appendChild(card);
  });

  document.querySelectorAll(".mini-retrato").forEach((c) => {
    desenharPersonagem(c.getContext("2d"), c.dataset.heroi, 34, 42, 1, 0, false, false);
  });
}

function iniciarJogo(heroiId) {
  estadoJogo.heroiId = heroiId;
  estadoJogo.faseAtual = 0;
  document.getElementById("tela-selecao").classList.remove("ativa");
  document.getElementById("tela-jogo").classList.add("ativa");
  carregarFase(0);
}

function carregarFase(indice) {
  const base = PERSONAGENS[estadoJogo.heroiId];
  const fase = FASES[indice] || FASES[FASES.length - 1];

  estadoJogo.heroi = {
    ...base,
    x: 140,
    y: 270,
    raio: 22,
    hp: base.hpMax,
    energia: 60,
    movimentoRestante: base.movimentoPorTurno,
    reviveu: false,
    bonusDano: 1,
    auraRoxa: false,
    voando: false,
    bolaCabelo: false,
    anguloOrbe: 0,
    tempoAnim: 0
  };

  estadoJogo.inimigos = fase.inimigos.map((ini, idx) => ({
    id: idx,
    ...ini,
    hpMax: ini.hp,
    presoTurnos: 0
  }));

  estadoJogo.projeteis = [];
  estadoJogo.estrelasCaindo = [];
  estadoJogo.particulas = [];
  estadoJogo.textosFlutuantes = [];
  estadoJogo.falas = [];
  estadoJogo.dominioCapilarTimer = 0;
  estadoJogo.modo = "exploracao";
  estadoJogo.turno = "jogador";
  estadoJogo.acaoEmAndamento = false;
  estadoJogo.portal.ativo = false;
  document.getElementById("banner-instrucao").classList.add("oculto");

  document.getElementById("badge-fase").textContent = `Fase ${indice + 1}: ${fase.nome}`;
  document.getElementById("hud-nome-heroi").textContent = base.nome;
  document.getElementById("nome-basico").textContent = base.ataqueBasico.nome;
  document.getElementById("desc-basico").textContent = `Clique Mouse • +${base.ataqueBasico.ganhaEnergia} En.`;
  document.getElementById("nome-especial").textContent = base.especial.nome;
  document.getElementById("desc-especial").textContent = `Tecla E • ${base.especial.custoEnergia} En.`;

  atualizarHUD();
  registrarLog("Ande com WASD/Setas. Clique do mouse = Ataque Básico | Aperte E = Especial.");
}

// --- Controles: Teclado (WASD + E) e Mouse (Ataque Básico / Mira) ---
window.addEventListener("keydown", (e) => {
  const tecla = e.key.toLowerCase();
  estadoJogo.teclas[tecla] = true;

  if (tecla === "e" && estadoJogo.heroi && estadoJogo.heroi.hp > 0) {
    if (estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento && estadoJogo.modo !== "portal") {
      usarEspecial();
    }
  }
});

window.addEventListener("keyup", (e) => {
  estadoJogo.teclas[e.key.toLowerCase()] = false;
});

canvas.addEventListener("click", (e) => {
  const h = estadoJogo.heroi;
  if (!h || h.hp <= 0) return;

  const rect = canvas.getBoundingClientRect();
  const x = ((e.clientX - rect.left) * canvas.width) / rect.width;
  const y = ((e.clientY - rect.top) * canvas.height) / rect.height;

  // Se Kravenia ativou Especial (E) e está esperando o clique na arena
  if (estadoJogo.modo === "mirando_especial" && h.id === "kravenia") {
    executarEspecialKravenia(x, y);
    return;
  }

  // Clique do mouse lança o Ataque Básico mirando no ponto/inimigo clicado
  if (estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento && estadoJogo.modo !== "portal") {
    lancarAtaqueBasicoNoPonto(x, y);
  }
});

document.getElementById("btn-basico").addEventListener("click", () => {
  if (estadoJogo.turno !== "jogador" || estadoJogo.acaoEmAndamento || !estadoJogo.heroi) return;
  const { inimigo } = encontrarInimigoMaisProximo(estadoJogo.heroi);
  if (inimigo) lancarAtaqueBasicoNoPonto(inimigo.x, inimigo.y);
});

document.getElementById("btn-especial").addEventListener("click", () => {
  if (estadoJogo.turno !== "jogador" || estadoJogo.acaoEmAndamento || !estadoJogo.heroi) return;
  usarEspecial();
});

document.getElementById("btn-passar-turno").addEventListener("click", () => {
  if (estadoJogo.modo === "combate" && estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento) {
    iniciarTurnoInimigos();
  }
});

function alternarTema() {
  document.body.classList.toggle("tema-escuro");
  const escuro = document.body.classList.contains("tema-escuro");
  document.getElementById("btn-tema").textContent = escuro ? "Tema: Escuro" : "Tema: Claro";
}
document.getElementById("btn-tema").addEventListener("click", alternarTema);
document.getElementById("btn-tema-jogo").addEventListener("click", alternarTema);

document.getElementById("btn-voltar-menu").addEventListener("click", () => {
  document.getElementById("tela-jogo").classList.remove("ativa");
  document.getElementById("tela-selecao").classList.add("ativa");
});

document.getElementById("btn-reiniciar").addEventListener("click", () => {
  document.getElementById("modal-fim").classList.add("oculto");
  carregarFase(estadoJogo.faseAtual);
});

// --- Combate e Habilidades ---
function encontrarInimigoMaisProximo(origem) {
  let maisProximo = null;
  let menorDist = Infinity;
  for (const ini of estadoJogo.inimigos) {
    if (ini.hp <= 0) continue;
    const d = Math.hypot(ini.x - origem.x, ini.y - origem.y);
    if (d < menorDist) {
      menorDist = d;
      maisProximo = ini;
    }
  }
  return { inimigo: maisProximo, distancia: menorDist };
}

function encontrarInimigoProximoAoPonto(x, y, raioBusca = 65) {
  let escolhido = null;
  let menor = raioBusca;
  for (const ini of estadoJogo.inimigos) {
    if (ini.hp <= 0) continue;
    const d = Math.hypot(ini.x - x, ini.y - y);
    if (d <= menor) {
      menor = d;
      escolhido = ini;
    }
  }
  return escolhido;
}

function entrarEmCombate() {
  if (estadoJogo.modo !== "exploracao") return;
  estadoJogo.modo = "combate";
  estadoJogo.turno = "jogador";
  estadoJogo.heroi.movimentoRestante = estadoJogo.heroi.movimentoPorTurno;
  registrarLog("Combate por turnos! Use WASD para andar, Clique para Básico e E para Especial.");
  atualizarHUD();
}

function lancarAtaqueBasicoNoPonto(alvoX, alvoY) {
  const h = estadoJogo.heroi;
  const alvoInimigo = encontrarInimigoProximoAoPonto(alvoX, alvoY, 70) || encontrarInimigoMaisProximo(h).inimigo;
  if (!alvoInimigo) return;

  if (estadoJogo.modo === "exploracao") entrarEmCombate();

  if (h.id === "mimi") {
    const dist = Math.hypot(alvoInimigo.x - h.x, alvoInimigo.y - h.y);
    if (dist > h.ataqueBasico.alcance) {
      registrarLog("Mimi Moon precisa se aproximar mais para lançar a magia da varinha!");
      return;
    }
    estadoJogo.acaoEmAndamento = true;
    const danoFinal = Math.round(h.ataqueBasico.dano * h.bonusDano);
    dispararProjetil(h.x, h.y - 10, alvoInimigo, "#f5d0fe", "magia_fada", () => {
      gerarParticulas(alvoInimigo.x, alvoInimigo.y, "#f0abfc", 18, "estrela");
      aplicarDanoInimigo(alvoInimigo, danoFinal);
      ganharEnergia(h.ataqueBasico.ganhaEnergia);
      finalizarAcaoJogador();
    });
  } else if (h.id === "kravenia") {
    const dist = Math.hypot(alvoInimigo.x - h.x, alvoInimigo.y - h.y);
    const perto = dist <= h.ataqueBasico.alcancePerto;

    if (!perto && dist > h.ataqueBasico.alcanceLonge) {
      registrarLog("Inimigo fora do alcance dos espinhos de cabelo!");
      return;
    }

    estadoJogo.acaoEmAndamento = true;
    if (perto) {
      // Ataque básico de perto: unhas e sangue
      const danoFinal = Math.round(h.ataqueBasico.danoPerto * h.bonusDano);
      gerarParticulas(alvoInimigo.x, alvoInimigo.y, "#dc2626", 26, "sangue");
      adicionarTextoFlutuante(alvoInimigo.x, alvoInimigo.y - 26, "Garras!", "#f87171");
      registrarLog("Kravenia ataca de perto com as unhas e faz sangue jorrar!");
      aplicarDanoInimigo(alvoInimigo, danoFinal);
      ganharEnergia(h.ataqueBasico.ganhaEnergia);
      setTimeout(finalizarAcaoJogador, 380);
    } else {
      // Ataque básico de longe: espinhos de cabelo
      const danoFinal = Math.round(h.ataqueBasico.danoLonge * h.bonusDano);
      dispararProjetil(h.x, h.y - 8, alvoInimigo, "#27272a", "espinho_cabelo", () => {
        gerarParticulas(alvoInimigo.x, alvoInimigo.y, "#3f3f46", 14, "cabelo");
        aplicarDanoInimigo(alvoInimigo, danoFinal);
        ganharEnergia(h.ataqueBasico.ganhaEnergia);
        finalizarAcaoJogador();
      });
    }
  }
}

function usarEspecial() {
  const h = estadoJogo.heroi;
  if (h.energia < h.especial.custoEnergia) {
    registrarLog(`Energia insuficiente para o Especial (precisa de ${h.especial.custoEnergia}).`);
    return;
  }

  if (estadoJogo.modo === "exploracao") entrarEmCombate();

  if (h.id === "mimi") {
    h.energia -= h.especial.custoEnergia;
    estadoJogo.acaoEmAndamento = true;
    registrarLog("Mimi Moon conjura Chuva de Estrelas caindo do céu!");
    const danoFinal = Math.round(h.especial.dano * h.bonusDano);

    estadoJogo.inimigos.forEach((ini, idx) => {
      if (ini.hp <= 0) return;
      for (let k = 0; k < 3; k++) {
        setTimeout(() => {
          const offsetX = (Math.random() - 0.5) * 45;
          const offsetY = (Math.random() - 0.5) * 45;
          estadoJogo.estrelasCaindo.push({
            x: ini.x + offsetX - 80,
            y: -20 - k * 35,
            alvoX: ini.x + offsetX,
            alvoY: ini.y + offsetY,
            dano: k === 0 ? danoFinal : 0,
            alvo: ini
          });
        }, idx * 160 + k * 110);
      }
    });

    setTimeout(finalizarAcaoJogador, 950);
  } else if (h.id === "kravenia") {
    // 10% de chance de virar Domínio Capilar
    if (Math.random() < 0.1) {
      h.energia -= h.especial.custoEnergia;
      estadoJogo.acaoEmAndamento = true;
      estadoJogo.dominioCapilarTimer = 2.6;
      registrarLog("ESPECIAL SECRETO! Domínio Capilar cobre toda a arena e prende os inimigos!");
      adicionarFala(h.x, h.y - 42, "Domínio Capilar!");

      estadoJogo.inimigos.forEach((ini) => {
        if (ini.hp <= 0) return;
        ini.presoTurnos = 1;
        gerarParticulas(ini.x, ini.y, "#18181b", 26, "cabelo");
        aplicarDanoInimigo(ini, h.especial.danoDominio);
      });

      setTimeout(finalizarAcaoJogador, 1150);
    } else {
      // Voa no alto e exibe "Clique em um lugar"
      h.voando = true;
      estadoJogo.modo = "mirando_especial";
      document.getElementById("banner-instrucao").classList.remove("oculto");
      registrarLog("Kravenia voou para o alto! Clique em um lugar da arena para perfurar.");
    }
  }
  atualizarHUD();
}

function executarEspecialKravenia(alvoX, alvoY) {
  const h = estadoJogo.heroi;
  h.energia -= h.especial.custoEnergia;
  h.voando = false;
  h.bolaCabelo = true;
  estadoJogo.modo = "combate";
  estadoJogo.acaoEmAndamento = true;
  document.getElementById("banner-instrucao").classList.add("oculto");

  h.x = Math.max(40, Math.min(canvas.width - 40, alvoX));
  h.y = Math.max(40, Math.min(canvas.height - 40, alvoY));

  gerarParticulas(h.x, h.y, "#18181b", 38, "cabelo");
  registrarLog("Kravenia vira uma esfera de cabelo e perfura o local escolhido!");

  let acertou = false;
  estadoJogo.inimigos.forEach((ini) => {
    if (ini.hp <= 0) return;
    if (Math.hypot(ini.x - h.x, ini.y - h.y) <= 120) {
      acertou = true;
      aplicarDanoInimigo(ini, h.especial.dano);
    }
  });

  if (!acertou) {
    adicionarTextoFlutuante(h.x, h.y - 28, "Perfuração!", "#d4d4d8");
  }

  setTimeout(() => {
    h.bolaCabelo = false;
    finalizarAcaoJogador();
  }, 500);
}

function finalizarAcaoJogador() {
  estadoJogo.acaoEmAndamento = false;
  verificarVitoriaArena();
  if (estadoJogo.modo === "combate") {
    iniciarTurnoInimigos();
  }
  atualizarHUD();
}

function iniciarTurnoInimigos() {
  estadoJogo.turno = "inimigo";
  atualizarHUD();

  const vivos = estadoJogo.inimigos.filter((i) => i.hp > 0);
  let delay = 350;

  vivos.forEach((ini) => {
    setTimeout(() => {
      if (ini.hp <= 0 || estadoJogo.heroi.hp <= 0) return;

      if (ini.presoTurnos > 0) {
        ini.presoTurnos--;
        adicionarTextoFlutuante(ini.x, ini.y - 24, "Preso nos cabelos!", "#c084fc");
        return;
      }

      const h = estadoJogo.heroi;
      const dist = Math.hypot(h.x - ini.x, h.y - ini.y);

      if (dist > 65) {
        const passo = Math.min(105, dist - 55);
        const ang = Math.atan2(h.y - ini.y, h.x - ini.x);
        ini.x += Math.cos(ang) * passo;
        ini.y += Math.sin(ang) * passo;
      }

      if (Math.hypot(h.x - ini.x, h.y - ini.y) <= 85) {
        resolverAtaqueInimigo(ini);
      }
    }, delay);
    delay += 650;
  });

  setTimeout(() => {
    if (estadoJogo.heroi.hp > 0 && estadoJogo.modo === "combate") {
      estadoJogo.turno = "jogador";
      estadoJogo.heroi.movimentoRestante = estadoJogo.heroi.movimentoPorTurno;
      registrarLog("Seu turno! Mova-se (WASD), clique para Básico ou aperte E para Especial.");
      atualizarHUD();
    }
  }, delay + 200);
}

function resolverAtaqueInimigo(ini) {
  const h = estadoJogo.heroi;

  // Passiva Mimi Moon: 5% de chance de rebater em câmera lenta
  if (h.id === "mimi" && Math.random() < 0.05) {
    estadoJogo.timeScale = 0.22;
    estadoJogo.slowMoTimer = 1.6;
    adicionarFala(h.x, h.y - 45, "Obrigada, Hoshi!");
    registrarLog("Hoshi rebateu o ataque em câmera lenta! 'Obrigada, Hoshi!'");
    gerarParticulas(h.x, h.y, "#d8b4fe", 28, "estrela");
    aplicarDanoInimigo(ini, ini.dano);
    verificarVitoriaArena();
    return;
  }

  // Passiva Kravenia: 15% de chance de teleportar atrás, perfurar e voltar
  if (h.id === "kravenia" && Math.random() < 0.15) {
    const origX = h.x;
    const origY = h.y;
    const ang = Math.atan2(ini.y - h.y, ini.x - h.x);
    h.x = ini.x + Math.cos(ang) * 44;
    h.y = ini.y + Math.sin(ang) * 44;

    gerarParticulas(ini.x, ini.y, "#18181b", 22, "cabelo");
    adicionarTextoFlutuante(ini.x, ini.y - 28, "Perfuração das Sombras!", "#e4e4e7");
    registrarLog("Kravenia teleportou atrás do inimigo, perfurou com o cabelo e voltou!");
    aplicarDanoInimigo(ini, 30);

    setTimeout(() => {
      h.x = origX;
      h.y = origY;
    }, 340);

    verificarVitoriaArena();
    return;
  }

  h.hp = Math.max(0, h.hp - ini.dano);
  adicionarTextoFlutuante(h.x, h.y - 26, `-${ini.dano}`, "#ef4444");
  registrarLog(`${ini.nome} causou ${ini.dano} de dano!`);

  // Passiva Mimi Moon: Ressuscita 1x
  if (h.hp === 0 && h.id === "mimi" && !h.reviveu) {
    h.reviveu = true;
    h.hp = Math.round(h.hpMax * 0.65);
    h.bonusDano = 1.25;
    h.auraRoxa = true;

    const angFuga = Math.atan2(h.y - ini.y, h.x - ini.x);
    h.x = Math.max(65, Math.min(canvas.width - 65, h.x + Math.cos(angFuga) * 240));
    h.y = Math.max(65, Math.min(canvas.height - 65, h.y + Math.sin(angFuga) * 240));

    adicionarFala(h.x, h.y - 45, "Hahaha!");
    gerarParticulas(h.x, h.y, "#a855f7", 36, "estrela");
    registrarLog("Mimi Moon gritou 'Hahaha!', fugiu com Hoshi e voltou com aura roxa, orbes e +25% de dano!");
  } else if (h.hp === 0) {
    exibirModalFim("Derrota", `${h.nome} caiu na arena. Clique abaixo para tentar novamente.`);
  }

  atualizarHUD();
}

function aplicarDanoInimigo(ini, dano) {
  if (dano <= 0) return;
  ini.hp = Math.max(0, ini.hp - dano);
  adicionarTextoFlutuante(ini.x, ini.y - 24, `-${dano}`, "#facc15");
  if (ini.hp === 0) {
    gerarParticulas(ini.x, ini.y, ini.cor, 22, "normal");
  }
}

function verificarVitoriaArena() {
  const restantes = estadoJogo.inimigos.filter((i) => i.hp > 0);
  if (restantes.length === 0 && !estadoJogo.portal.ativo) {
    estadoJogo.modo = "portal";
    estadoJogo.turno = "jogador";
    estadoJogo.portal.ativo = true;
    registrarLog("Arena limpa! O portal mágico se abriu — vá até ele para avançar de fase!");
    atualizarHUD();
  }
}

// --- Desenho Customizado das Personagens ---
function desenharPersonagem(c, id, x, y, escala = 1, tempo = 0, auraRoxa = false, bolaCabelo = false) {
  c.save();
  c.translate(x, y);
  c.scale(escala, escala);

  if (auraRoxa) {
    c.beginPath();
    c.arc(0, -6, 36, 0, Math.PI * 2);
    c.fillStyle = "rgba(168, 85, 247, 0.28)";
    c.fill();
  }

  if (bolaCabelo) {
    c.beginPath();
    c.arc(0, 0, 24, 0, Math.PI * 2);
    c.fillStyle = "#18181b";
    c.fill();
    c.strokeStyle = "#71717a";
    c.lineWidth = 3;
    c.stroke();
    c.restore();
    return;
  }

  if (id === "mimi") {
    // Vassoura Hoshi na diagonal
    c.save();
    c.rotate(-0.22);
    c.strokeStyle = "#78350f";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-26, 14);
    c.lineTo(24, 6);
    c.stroke();
    // Cerdas roxas da vassoura
    c.fillStyle = "#581c87";
    c.beginPath();
    c.ellipse(-30, 15, 11, 7, -0.2, 0, Math.PI * 2);
    c.fill();
    c.restore();

    // Meias listradas roxo e branco + sapatos magenta
    c.strokeStyle = "#e9d5ff";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(-4, 10);
    c.lineTo(-6, 24);
    c.moveTo(4, 10);
    c.lineTo(7, 24);
    c.stroke();
    c.fillStyle = "#db2777";
    c.fillRect(-9, 23, 6, 4);
    c.fillRect(5, 23, 6, 4);

    // Vestido roxo
    c.fillStyle = "#7e22ce";
    c.beginPath();
    c.moveTo(-8, -4);
    c.lineTo(8, -4);
    c.lineTo(14, 13);
    c.lineTo(-14, 13);
    c.closePath();
    c.fill();

    // Cabelo escuro comprido ondulado
    c.fillStyle = "#1e1b2e";
    c.beginPath();
    c.ellipse(-6, -6, 9, 15, 0.2, 0, Math.PI * 2);
    c.fill();

    // Rosto e gatinho preto
    c.fillStyle = "#fde68a";
    c.beginPath();
    c.arc(1, -11, 6.5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#09090b";
    c.beginPath();
    c.arc(9, 4, 5.5, 0, Math.PI * 2);
    c.fill();

    // Chapéu pontudo roxo com faixa magenta
    c.fillStyle = "#581c87";
    c.beginPath();
    c.ellipse(0, -16, 18, 5, -0.08, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.moveTo(-10, -16);
    c.lineTo(2, -36);
    c.lineTo(11, -16);
    c.closePath();
    c.fill();

    c.strokeStyle = "#ec4899";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(-9, -18);
    c.lineTo(10, -18);
    c.stroke();

    // Varinha com ponta de estrela
    const brilho = Math.sin(tempo * 8) * 2;
    c.strokeStyle = "#f5d0fe";
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(11, 0);
    c.lineTo(23, -12);
    c.stroke();
    c.fillStyle = "#fef08a";
    c.beginPath();
    c.arc(24, -13, 4 + brilho * 0.4, 0, Math.PI * 2);
    c.fill();
  } else if (id === "kravenia") {
    // Longos cabelos escuros envolvendo a silhueta e o chão
    c.fillStyle = "#18181b";
    c.beginPath();
    c.ellipse(-10, 4, 12, 22, 0.35, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(10, 6, 11, 20, -0.35, 0, Math.PI * 2);
    c.fill();
    c.beginPath();
    c.ellipse(0, 22, 18, 6, 0, 0, Math.PI * 2);
    c.fill();

    // Corpo envolto em mechas
    c.fillStyle = "#27272a";
    c.beginPath();
    c.moveTo(-6, -6);
    c.lineTo(6, -6);
    c.lineTo(9, 18);
    c.lineTo(-9, 18);
    c.closePath();
    c.fill();

    // Cabeça e cabelo volumoso escuro
    c.fillStyle = "#e7e5e4";
    c.beginPath();
    c.arc(0, -12, 6.5, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#09090b";
    c.beginPath();
    c.arc(-2, -14, 8, 0, Math.PI * 2);
    c.fill();

    // Unhas longas afiadas
    c.strokeStyle = "#d4d4d8";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(7, -1);
    c.lineTo(16, -5);
    c.moveTo(7, 2);
    c.lineTo(17, 1);
    c.stroke();
  }

  c.restore();
}

// --- Loop e Renderização ---
function ganharEnergia(qtd) {
  const h = estadoJogo.heroi;
  h.energia = Math.min(h.energiaMax, h.energia + qtd);
  atualizarHUD();
}

function dispararProjetil(x, y, alvo, cor, tipo, aoChegar) {
  estadoJogo.projeteis.push({ x, y, alvo, cor, tipo, velocidade: 12, aoChegar });
}

function gerarParticulas(x, y, cor, qtd, tipo) {
  for (let i = 0; i < qtd; i++) {
    const ang = Math.random() * Math.PI * 2;
    const vel = 1.5 + Math.random() * 4.5;
    estadoJogo.particulas.push({
      x,
      y,
      vx: Math.cos(ang) * vel,
      vy: Math.sin(ang) * vel,
      vida: 1,
      cor,
      tipo
    });
  }
}

function adicionarTextoFlutuante(x, y, texto, cor) {
  estadoJogo.textosFlutuantes.push({ x, y, texto, cor, vida: 1 });
}

function adicionarFala(x, y, texto) {
  estadoJogo.falas.push({ x, y, texto, vida: 2.0 });
}

function registrarLog(msg) {
  document.getElementById("log-batalha").textContent = msg;
}

function atualizarHUD() {
  const h = estadoJogo.heroi;
  if (!h) return;

  document.getElementById("barra-hp").style.width = `${(h.hp / h.hpMax) * 100}%`;
  document.getElementById("texto-hp").textContent = `${h.hp}/${h.hpMax}`;
  document.getElementById("barra-energia").style.width = `${(h.energia / h.energiaMax) * 100}%`;
  document.getElementById("texto-energia").textContent = `${h.energia}/${h.energiaMax}`;

  const badgeEstado = document.getElementById("badge-estado");
  badgeEstado.className = "badge";
  if (estadoJogo.modo === "combate" || estadoJogo.modo === "mirando_especial") {
    badgeEstado.textContent = estadoJogo.turno === "jogador" ? "Combate: Seu Turno" : "Combate: Turno Inimigo";
    badgeEstado.classList.add("estado-combate");
  } else if (estadoJogo.modo === "portal") {
    badgeEstado.textContent = "Portal Aberto!";
    badgeEstado.classList.add("estado-portal");
  } else {
    badgeEstado.textContent = "Exploração Livre";
  }

  const podeAgir = estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento && estadoJogo.modo !== "portal";
  document.getElementById("btn-basico").disabled = !podeAgir;
  document.getElementById("btn-especial").disabled = !podeAgir || h.energia < h.especial.custoEnergia;
  document.getElementById("btn-passar-turno").disabled = !(estadoJogo.modo === "combate" && podeAgir);
}

function exibirModalFim(titulo, msg) {
  document.getElementById("modal-titulo").textContent = titulo;
  document.getElementById("modal-mensagem").textContent = msg;
  document.getElementById("modal-fim").classList.remove("oculto");
}

function atualizar(dt) {
  const h = estadoJogo.heroi;
  if (!h || h.hp <= 0) return;

  h.tempoAnim += dt * estadoJogo.timeScale;
  h.anguloOrbe += 0.06 * estadoJogo.timeScale;

  if (estadoJogo.slowMoTimer > 0) {
    estadoJogo.slowMoTimer -= dt;
    if (estadoJogo.slowMoTimer <= 0) estadoJogo.timeScale = 1;
  }

  if (estadoJogo.dominioCapilarTimer > 0) {
    estadoJogo.dominioCapilarTimer -= dt;
  }

  // Movimentação livre com WASD / Setas
  if (estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento && estadoJogo.modo !== "mirando_especial") {
    let dx = 0;
    let dy = 0;
    if (estadoJogo.teclas["w"] || estadoJogo.teclas["arrowup"]) dy -= 1;
    if (estadoJogo.teclas["s"] || estadoJogo.teclas["arrowdown"]) dy += 1;
    if (estadoJogo.teclas["a"] || estadoJogo.teclas["arrowleft"]) dx -= 1;
    if (estadoJogo.teclas["d"] || estadoJogo.teclas["arrowright"]) dx += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      moverHeroi((dx / len) * 3.8, (dy / len) * 3.8);
    }
  }

  if (estadoJogo.modo === "exploracao") {
    const { distancia } = encontrarInimigoMaisProximo(h);
    if (distancia < 230) {
      entrarEmCombate();
    }
  }

  if (estadoJogo.portal.ativo) {
    estadoJogo.portal.angulo += 0.05;
    if (Math.hypot(h.x - estadoJogo.portal.x, h.y - estadoJogo.portal.y) < estadoJogo.portal.raio + h.raio) {
      estadoJogo.faseAtual++;
      if (estadoJogo.faseAtual >= FASES.length) {
        estadoJogo.portal.ativo = false;
        exibirModalFim("Vitória Suprema!", "Você concluiu todas as fases da arena!");
        estadoJogo.faseAtual = 0;
      } else {
        carregarFase(estadoJogo.faseAtual);
      }
    }
  }

  // Estrelas caindo do céu (Especial da Mimi Moon)
  for (let i = estadoJogo.estrelasCaindo.length - 1; i >= 0; i--) {
    const st = estadoJogo.estrelasCaindo[i];
    st.x += (st.alvoX - st.x) * 0.16 * estadoJogo.timeScale;
    st.y += 11 * estadoJogo.timeScale;
    if (st.y >= st.alvoY) {
      gerarParticulas(st.alvoX, st.alvoY, "#fde047", 12, "estrela");
      if (st.dano > 0) aplicarDanoInimigo(st.alvo, st.dano);
      estadoJogo.estrelasCaindo.splice(i, 1);
    }
  }

  // Projéteis
  for (let i = estadoJogo.projeteis.length - 1; i >= 0; i--) {
    const p = estadoJogo.projeteis[i];
    const dist = Math.hypot(p.alvo.x - p.x, p.alvo.y - p.y);
    if (dist < 16) {
      p.aoChegar();
      estadoJogo.projeteis.splice(i, 1);
    } else {
      const ang = Math.atan2(p.alvo.y - p.y, p.alvo.x - p.x);
      p.x += Math.cos(ang) * p.velocidade * estadoJogo.timeScale;
      p.y += Math.sin(ang) * p.velocidade * estadoJogo.timeScale;
    }
  }

  estadoJogo.particulas.forEach((pt) => {
    pt.x += pt.vx * estadoJogo.timeScale;
    pt.y += pt.vy * estadoJogo.timeScale;
    pt.vida -= 0.025 * estadoJogo.timeScale;
  });
  estadoJogo.particulas = estadoJogo.particulas.filter((pt) => pt.vida > 0);

  estadoJogo.textosFlutuantes.forEach((t) => {
    t.y -= 0.7;
    t.vida -= 0.02;
  });
  estadoJogo.textosFlutuantes = estadoJogo.textosFlutuantes.filter((t) => t.vida > 0);

  estadoJogo.falas.forEach((f) => {
    f.vida -= 0.015;
  });
  estadoJogo.falas = estadoJogo.falas.filter((f) => f.vida > 0);
}

function moverHeroi(vx, vy) {
  const h = estadoJogo.heroi;
  const distPasso = Math.hypot(vx, vy);

  if (estadoJogo.modo === "combate") {
    if (h.movimentoRestante <= 0) return;
    h.movimentoRestante = Math.max(0, h.movimentoRestante - distPasso);
  }

  h.x = Math.max(32, Math.min(canvas.width - 32, h.x + vx));
  h.y = Math.max(32, Math.min(canvas.height - 32, h.y + vy));
}

function desenhar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Grade da arena
  ctx.strokeStyle = "rgba(124, 58, 237, 0.09)";
  ctx.lineWidth = 1;
  for (let x = 0; x < canvas.width; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, canvas.height);
    ctx.stroke();
  }
  for (let y = 0; y < canvas.height; y += 48) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  // Domínio Capilar cobrindo toda a arena
  if (estadoJogo.dominioCapilarTimer > 0) {
    ctx.fillStyle = "rgba(18, 16, 22, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#71717a";
    ctx.lineWidth = 2;
    for (let i = 0; i < 40; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 14);
      ctx.bezierCurveTo(320, i * 14 + 34, 640, i * 14 - 34, canvas.width, i * 14);
      ctx.stroke();
    }
  }

  // Portal da próxima fase
  if (estadoJogo.portal.ativo) {
    const p = estadoJogo.portal;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angulo);
    const grad = ctx.createRadialGradient(0, 0, 5, 0, 0, p.raio);
    grad.addColorStop(0, "#f3e8ff");
    grad.addColorStop(0.6, "#9333ea");
    grad.addColorStop(1, "rgba(147, 51, 234, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, p.raio, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = "#9333ea";
    ctx.font = "bold 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("PORTAL", p.x, p.y - p.raio - 8);
  }

  const h = estadoJogo.heroi;
  if (h) {
    if (estadoJogo.modo === "combate" && estadoJogo.turno === "jogador" && h.movimentoRestante > 0) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.movimentoRestante, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(59, 130, 246, 0.35)";
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Orbes orbitando após reviver (Mimi Moon)
    if (h.auraRoxa) {
      for (let i = 0; i < 3; i++) {
        const ang = h.anguloOrbe + (i * Math.PI * 2) / 3;
        const ox = h.x + Math.cos(ang) * 34;
        const oy = h.y + Math.sin(ang) * 34;
        ctx.beginPath();
        ctx.arc(ox, oy, 5.5, 0, Math.PI * 2);
        ctx.fillStyle = "#e879f9";
        ctx.fill();
      }
    }

    if (!h.voando) {
      desenharPersonagem(ctx, h.id, h.x, h.y, 1.05, h.tempoAnim, h.auraRoxa, h.bolaCabelo);
      ctx.fillStyle = estadoJogo.timeScale < 1 ? "#c084fc" : "#a1a1aa";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(h.nome, h.x, h.y - 42);
    }
  }

  // Inimigos
  estadoJogo.inimigos.forEach((ini) => {
    if (ini.hp <= 0) return;
    ctx.beginPath();
    ctx.arc(ini.x, ini.y, ini.raio, 0, Math.PI * 2);
    ctx.fillStyle = ini.cor;
    ctx.fill();

    if (ini.presoTurnos > 0) {
      ctx.strokeStyle = "#18181b";
      ctx.lineWidth = 3;
      ctx.strokeRect(ini.x - ini.raio - 4, ini.y - ini.raio - 4, (ini.raio + 4) * 2, (ini.raio + 4) * 2);
    }

    const larg = 44;
    ctx.fillStyle = "#27272a";
    ctx.fillRect(ini.x - larg / 2, ini.y - ini.raio - 14, larg, 6);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(ini.x - larg / 2, ini.y - ini.raio - 14, larg * (ini.hp / ini.hpMax), 6);
  });

  // Estrelas caindo
  estadoJogo.estrelasCaindo.forEach((st) => {
    ctx.fillStyle = "#fde047";
    ctx.beginPath();
    ctx.arc(st.x, st.y, 7, 0, Math.PI * 2);
    ctx.fill();
  });

  // Projéteis
  estadoJogo.projeteis.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.tipo === "espinho_cabelo" ? 5 : 7, 0, Math.PI * 2);
    ctx.fillStyle = p.cor;
    ctx.fill();
  });

  // Partículas (incluindo sangue da Kravenia)
  estadoJogo.particulas.forEach((pt) => {
    ctx.globalAlpha = Math.max(0, pt.vida);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.tipo === "sangue" ? 5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = pt.cor;
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  estadoJogo.textosFlutuantes.forEach((t) => {
    ctx.fillStyle = t.cor;
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(t.texto, t.x, t.y);
  });

  estadoJogo.falas.forEach((f) => {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(f.x - 72, f.y - 18, 144, 24);
    ctx.strokeStyle = "#a855f7";
    ctx.strokeRect(f.x - 72, f.y - 18, 144, 24);
    ctx.fillStyle = "#fff";
    ctx.font = "bold 12px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(f.texto, f.x, f.y - 2);
  });
}

let ultimoTempo = performance.now();
function loop(agora) {
  const dt = (agora - ultimoTempo) / 1000;
  ultimoTempo = agora;
  atualizar(dt);
  desenhar();
  requestAnimationFrame(loop);
}

renderizarSelecao();
requestAnimationFrame(loop);
