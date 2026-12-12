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
  particulas: [],
  textosFlutuantes: [],
  falas: [],
  dominioCapilarTimer: 0,
  portal: { ativo: false, x: 870, y: 270, raio: 34, angulo: 0 },
  timeScale: 1,
  slowMoTimer: 0,
  teclas: {},
  destinoClique: null,
  acaoEmAndamento: false
};

// --- Inicialização da Tela de Seleção ---
function renderizarSelecao() {
  const grid = document.getElementById("lista-herois");
  grid.innerHTML = "";

  Object.values(PERSONAGENS).forEach((p) => {
    const card = document.createElement("div");
    card.className = "card-heroi";
    card.innerHTML = `
      <div class="card-topo">
        <div class="avatar-preview" style="background:${p.corPrincipal}">${p.nome[0]}</div>
        <div>
          <h3>${p.nome}</h3>
          <span class="tag-classe">${p.classe}</span>
        </div>
      </div>
      <ul class="lista-poderes">
        <li><strong>HP:</strong> ${p.hpMax} | <strong>Movimento:</strong> ${p.movimentoPorTurno}</li>
        <li><strong>Básico (${p.ataqueBasico.nome}):</strong> ${p.ataqueBasico.descricao}</li>
        <li><strong>Especial (${p.especial.nome}):</strong> ${p.especial.descricao}</li>
        ${p.resumoPassivas.map((pas) => `<li><strong>Passiva:</strong> ${pas}</li>`).join("")}
      </ul>
      <button class="btn-primario" onclick="iniciarJogo('${p.id}')">Jogar com ${p.nome}</button>
    `;
    grid.appendChild(card);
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
    x: 130,
    y: 270,
    raio: 20,
    hp: base.hpMax,
    energia: 40,
    movimentoRestante: base.movimentoPorTurno,
    reviveu: false,
    bonusDano: 1,
    auraRoxa: false,
    voando: false,
    anguloOrbe: 0
  };

  estadoJogo.inimigos = fase.inimigos.map((ini, idx) => ({
    id: idx,
    ...ini,
    hpMax: ini.hp,
    presoTurnos: 0
  }));

  estadoJogo.projeteis = [];
  estadoJogo.particulas = [];
  estadoJogo.textosFlutuantes = [];
  estadoJogo.falas = [];
  estadoJogo.dominioCapilarTimer = 0;
  estadoJogo.modo = "exploracao";
  estadoJogo.turno = "jogador";
  estadoJogo.destinoClique = null;
  estadoJogo.acaoEmAndamento = false;
  estadoJogo.portal.ativo = false;

  document.getElementById("badge-fase").textContent = `Fase ${indice + 1}: ${fase.nome}`;
  document.getElementById("hud-nome-heroi").textContent = base.nome;
  document.getElementById("nome-basico").textContent = base.ataqueBasico.nome;
  document.getElementById("desc-basico").textContent = base.ataqueBasico.descricao;
  document.getElementById("nome-especial").textContent = base.especial.nome;
  document.getElementById("desc-especial").textContent = `${base.especial.custoEnergia} Energia`;

  atualizarHUD();
  registrarLog("Exploração livre: ande com WASD/Setas ou clique no chão. Aproxime-se dos inimigos para iniciar o combate!");
}

// --- Controles e Eventos ---
window.addEventListener("keydown", (e) => {
  estadoJogo.teclas[e.key.toLowerCase()] = true;
});
window.addEventListener("keyup", (e) => {
  estadoJogo.teclas[e.key.toLowerCase()] = false;
});

canvas.addEventListener("click", (e) => {
  const rect = canvas.getBoundingClientRect();
  const scaleX = canvas.width / rect.width;
  const scaleY = canvas.height / rect.height;
  const x = (e.clientX - rect.left) * scaleX;
  const y = (e.clientY - rect.top) * scaleY;

  if (estadoJogo.modo === "mirando_especial" && estadoJogo.heroi.id === "kravenia") {
    executarEspecialKravenia(x, y);
    return;
  }

  if (estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento) {
    estadoJogo.destinoClique = { x, y };
  }
});

document.getElementById("btn-basico").addEventListener("click", () => {
  if (estadoJogo.turno !== "jogador" || estadoJogo.acaoEmAndamento) return;
  usarAtaqueBasico();
});

document.getElementById("btn-especial").addEventListener("click", () => {
  if (estadoJogo.turno !== "jogador" || estadoJogo.acaoEmAndamento) return;
  usarEspecial();
});

document.getElementById("btn-passar-turno").addEventListener("click", () => {
  if (estadoJogo.modo === "combate" && estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento) {
    iniciarTurnoInimigos();
  }
});

// Alternância de tema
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

// --- Lógica de Combate e Habilidades ---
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

function entrarEmCombate() {
  if (estadoJogo.modo !== "exploracao") return;
  estadoJogo.modo = "combate";
  estadoJogo.turno = "jogador";
  estadoJogo.heroi.movimentoRestante = estadoJogo.heroi.movimentoPorTurno;
  estadoJogo.destinoClique = null;
  registrarLog("Combate iniciado! Seu turno: posicione-se dentro do círculo azul e ataque.");
  atualizarHUD();
}

function usarAtaqueBasico() {
  const h = estadoJogo.heroi;
  const { inimigo, distancia } = encontrarInimigoMaisProximo(h);
  if (!inimigo) return;

  if (estadoJogo.modo === "exploracao") entrarEmCombate();

  if (h.id === "mimi") {
    if (distancia > h.ataqueBasico.alcance) {
      registrarLog("Alvo muito longe para a varinha! Aproxime-se um pouco.");
      return;
    }
    estadoJogo.acaoEmAndamento = true;
    const danoFinal = Math.round(h.ataqueBasico.dano * h.bonusDano);
    dispararProjetil(h.x, h.y, inimigo, "#f0abfc", "estrela", () => {
      aplicarDanoInimigo(inimigo, danoFinal);
      ganharEnergia(h.ataqueBasico.ganhaEnergia);
      finalizarAcaoJogador();
    });
  } else if (h.id === "kravenia") {
    const perto = distancia <= h.ataqueBasico.alcancePerto;
    if (!perto && distancia > h.ataqueBasico.alcanceLonge) {
      registrarLog("Inimigo fora de alcance! Chegue mais perto.");
      return;
    }
    estadoJogo.acaoEmAndamento = true;
    if (perto) {
      // Ataque de perto: garras com sangue
      const danoFinal = Math.round(h.ataqueBasico.danoPerto * h.bonusDano);
      gerarParticulas(inimigo.x, inimigo.y, "#dc2626", 22, "sangue");
      registrarLog("Kravenia rasga o inimigo de perto com suas unhas!");
      aplicarDanoInimigo(inimigo, danoFinal);
      ganharEnergia(h.ataqueBasico.ganhaEnergia);
      setTimeout(finalizarAcaoJogador, 350);
    } else {
      // Ataque de longe: espinhos de cabelo
      const danoFinal = Math.round(h.ataqueBasico.danoLonge * h.bonusDano);
      dispararProjetil(h.x, h.y, inimigo, "#27272a", "espinho", () => {
        aplicarDanoInimigo(inimigo, danoFinal);
        ganharEnergia(h.ataqueBasico.ganhaEnergia);
        finalizarAcaoJogador();
      });
    }
  }
}

function usarEspecial() {
  const h = estadoJogo.heroi;
  if (h.energia < h.especial.custoEnergia) return;
  if (estadoJogo.modo === "exploracao") entrarEmCombate();

  if (h.id === "mimi") {
    h.energia -= h.especial.custoEnergia;
    estadoJogo.acaoEmAndamento = true;
    registrarLog("Mimi Moon invoca uma Chuva de Estrelas!");
    const danoFinal = Math.round(h.especial.dano * h.bonusDano);

    estadoJogo.inimigos.forEach((ini, i) => {
      if (ini.hp <= 0) return;
      setTimeout(() => {
        gerarParticulas(ini.x, ini.y, "#fde047", 24, "estrela");
        aplicarDanoInimigo(ini, danoFinal);
      }, i * 180);
    });

    setTimeout(finalizarAcaoJogador, 750);
  } else if (h.id === "kravenia") {
    // 10% de chance de virar Domínio Capilar
    if (Math.random() < 0.1) {
      h.energia -= h.especial.custoEnergia;
      estadoJogo.acaoEmAndamento = true;
      estadoJogo.dominioCapilarTimer = 2.4;
      registrarLog("ESPECIAL SECRETO! Kravenia ativa o DOMÍNIO CAPILAR em toda a arena!");
      adicionarFala(h.x, h.y - 32, "Domínio Capilar!");

      estadoJogo.inimigos.forEach((ini) => {
        if (ini.hp <= 0) return;
        ini.presoTurnos = 1;
        gerarParticulas(ini.x, ini.y, "#18181b", 26, "cabelo");
        aplicarDanoInimigo(ini, h.especial.danoDominio);
      });

      setTimeout(finalizarAcaoJogador, 1100);
    } else {
      // Especial normal: voa alto e pede clique na arena
      h.voando = true;
      estadoJogo.modo = "mirando_especial";
      document.getElementById("banner-instrucao").classList.remove("oculto");
      registrarLog("Kravenia subiu aos céus! Clique em qualquer lugar da arena para perfurar.");
    }
  }
  atualizarHUD();
}

function executarEspecialKravenia(alvoX, alvoY) {
  const h = estadoJogo.heroi;
  h.energia -= h.especial.custoEnergia;
  h.voando = false;
  estadoJogo.modo = "combate";
  estadoJogo.acaoEmAndamento = true;
  document.getElementById("banner-instrucao").classList.add("oculto");

  h.x = Math.max(40, Math.min(canvas.width - 40, alvoX));
  h.y = Math.max(40, Math.min(canvas.height - 40, alvoY));

  gerarParticulas(h.x, h.y, "#18181b", 35, "cabelo");
  registrarLog("Kravenia mergulha em esfera de cabelo perfurando o solo!");

  let acertou = false;
  estadoJogo.inimigos.forEach((ini) => {
    if (ini.hp <= 0) return;
    if (Math.hypot(ini.x - h.x, ini.y - h.y) <= 115) {
      acertou = true;
      aplicarDanoInimigo(ini, h.especial.dano);
    }
  });

  if (!acertou) {
    adicionarTextoFlutuante(h.x, h.y - 25, "Perfuração no solo!", "#a1a1aa");
  }

  setTimeout(finalizarAcaoJogador, 550);
}

function finalizarAcaoJogador() {
  estadoJogo.acaoEmAndamento = false;
  verificarVitoriaArena();
  if (estadoJogo.modo === "combate") {
    iniciarTurnoInimigos();
  }
}

function iniciarTurnoInimigos() {
  estadoJogo.turno = "inimigo";
  estadoJogo.destinoClique = null;
  atualizarHUD();

  const vivos = estadoJogo.inimigos.filter((i) => i.hp > 0);
  let delay = 350;

  vivos.forEach((ini) => {
    setTimeout(() => {
      if (ini.hp <= 0 || estadoJogo.heroi.hp <= 0) return;

      if (ini.presoTurnos > 0) {
        ini.presoTurnos--;
        adicionarTextoFlutuante(ini.x, ini.y - 22, "Preso nos cabelos!", "#a855f7");
        return;
      }

      const h = estadoJogo.heroi;
      const dist = Math.hypot(h.x - ini.x, h.y - ini.y);

      // Inimigo avança em direção ao herói
      if (dist > 65) {
        const passo = Math.min(110, dist - 55);
        const ang = Math.atan2(h.y - ini.y, h.x - ini.x);
        ini.x += Math.cos(ang) * passo;
        ini.y += Math.sin(ang) * passo;
      }

      // Se estiver perto após mover, ataca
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
      registrarLog("Seu turno! Mova-se ou use uma habilidade.");
      atualizarHUD();
    }
  }, delay + 200);
}

function resolverAtaqueInimigo(ini) {
  const h = estadoJogo.heroi;

  // Passiva Mimi Moon: 5% de chance da vassoura Hoshi rebater em câmera lenta
  if (h.id === "mimi" && Math.random() < 0.05) {
    estadoJogo.timeScale = 0.25;
    estadoJogo.slowMoTimer = 1.4;
    adicionarFala(h.x, h.y - 35, "Obrigada, Hoshi!");
    registrarLog("Hoshi rebateu o ataque em câmera lenta!");
    gerarParticulas(h.x, h.y, "#c084fc", 25, "estrela");
    aplicarDanoInimigo(ini, ini.dano);
    verificarVitoriaArena();
    return;
  }

  // Passiva Kravenia: 15% de chance de teleportar atrás do inimigo, perfurar e voltar
  if (h.id === "kravenia" && Math.random() < 0.15) {
    const origX = h.x;
    const origY = h.y;
    const ang = Math.atan2(ini.y - h.y, ini.x - h.x);
    h.x = ini.x + Math.cos(ang) * 42;
    h.y = ini.y + Math.sin(ang) * 42;

    gerarParticulas(ini.x, ini.y, "#18181b", 20, "cabelo");
    adicionarTextoFlutuante(ini.x, ini.y - 25, "Contra-ataque!", "#e4e4e7");
    registrarLog("Kravenia teleportou atrás do inimigo e o perfurou!");
    aplicarDanoInimigo(ini, 28);

    setTimeout(() => {
      h.x = origX;
      h.y = origY;
    }, 320);

    verificarVitoriaArena();
    return;
  }

  // Dano normal recebido
  h.hp = Math.max(0, h.hp - ini.dano);
  adicionarTextoFlutuante(h.x, h.y - 22, `-${ini.dano}`, "#ef4444");
  registrarLog(`${ini.nome} causou ${ini.dano} de dano!`);

  // Passiva Mimi Moon: Reviver 1x
  if (h.hp === 0 && h.id === "mimi" && !h.reviveu) {
    h.reviveu = true;
    h.hp = Math.round(h.hpMax * 0.65);
    h.bonusDano = 1.25;
    h.auraRoxa = true;

    // Foge na vassoura para longe do inimigo
    const angFuga = Math.atan2(h.y - ini.y, h.x - ini.x);
    h.x = Math.max(60, Math.min(canvas.width - 60, h.x + Math.cos(angFuga) * 240));
    h.y = Math.max(60, Math.min(canvas.height - 60, h.y + Math.sin(angFuga) * 240));

    adicionarFala(h.x, h.y - 38, "Hahaha!");
    gerarParticulas(h.x, h.y, "#9333ea", 35, "estrela");
    registrarLog("Mimi Moon reviveu com aura roxa, orbes de energia e +25% de dano!");
  } else if (h.hp === 0) {
    exibirModalFim("Derrota", `${h.nome} caiu na arena. Clique abaixo para tentar novamente.`);
  }

  atualizarHUD();
}

function aplicarDanoInimigo(ini, dano) {
  ini.hp = Math.max(0, ini.hp - dano);
  adicionarTextoFlutuante(ini.x, ini.y - 20, `-${dano}`, "#facc15");
  if (ini.hp === 0) {
    gerarParticulas(ini.x, ini.y, ini.cor, 20, "normal");
  }
}

function verificarVitoriaArena() {
  const restantes = estadoJogo.inimigos.filter((i) => i.hp > 0);
  if (restantes.length === 0 && !estadoJogo.portal.ativo) {
    estadoJogo.modo = "portal";
    estadoJogo.turno = "jogador";
    estadoJogo.portal.ativo = true;
    registrarLog("Todos os inimigos foram derrotados! Um portal mágico se abriu à direita — caminhe até ele!");
    atualizarHUD();
  }
}

// --- Auxiliares Visuais e Loop ---
function ganharEnergia(qtd) {
  const h = estadoJogo.heroi;
  h.energia = Math.min(h.energiaMax, h.energia + qtd);
  atualizarHUD();
}

function dispararProjetil(x, y, alvo, cor, tipo, aoChegar) {
  estadoJogo.projeteis.push({ x, y, alvo, cor, tipo, velocidade: 11, aoChegar });
}

function gerarParticulas(x, y, cor, qtd, tipo) {
  for (let i = 0; i < qtd; i++) {
    const ang = Math.random() * Math.PI * 2;
    const vel = 1.5 + Math.random() * 4;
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
  estadoJogo.falas.push({ x, y, texto, vida: 1.8 });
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

// --- Atualização Física e Renderização ---
function atualizar(dt) {
  const h = estadoJogo.heroi;
  if (!h || h.hp <= 0) return;

  if (estadoJogo.slowMoTimer > 0) {
    estadoJogo.slowMoTimer -= dt;
    if (estadoJogo.slowMoTimer <= 0) estadoJogo.timeScale = 1;
  }

  if (estadoJogo.dominioCapilarTimer > 0) {
    estadoJogo.dominioCapilarTimer -= dt;
  }

  h.anguloOrbe += 0.05 * estadoJogo.timeScale;

  // Movimentação do Jogador
  if (estadoJogo.turno === "jogador" && !estadoJogo.acaoEmAndamento && estadoJogo.modo !== "mirando_especial") {
    let dx = 0;
    let dy = 0;
    if (estadoJogo.teclas["w"] || estadoJogo.teclas["arrowup"]) dy -= 1;
    if (estadoJogo.teclas["s"] || estadoJogo.teclas["arrowdown"]) dy += 1;
    if (estadoJogo.teclas["a"] || estadoJogo.teclas["arrowleft"]) dx -= 1;
    if (estadoJogo.teclas["d"] || estadoJogo.teclas["arrowright"]) dx += 1;

    if (dx !== 0 || dy !== 0) {
      estadoJogo.destinoClique = null;
      const len = Math.hypot(dx, dy);
      moverHeroi((dx / len) * 3.4, (dy / len) * 3.4);
    } else if (estadoJogo.destinoClique) {
      const dist = Math.hypot(estadoJogo.destinoClique.x - h.x, estadoJogo.destinoClique.y - h.y);
      if (dist > 4) {
        const ang = Math.atan2(estadoJogo.destinoClique.y - h.y, estadoJogo.destinoClique.x - h.x);
        moverHeroi(Math.cos(ang) * 3.4, Math.sin(ang) * 3.4);
      } else {
        estadoJogo.destinoClique = null;
      }
    }
  }

  // Checar aproximação com inimigos na exploração
  if (estadoJogo.modo === "exploracao") {
    const { distancia } = encontrarInimigoMaisProximo(h);
    if (distancia < 230) {
      entrarEmCombate();
    }
  }

  // Checar entrada no portal
  if (estadoJogo.portal.ativo) {
    estadoJogo.portal.angulo += 0.05;
    if (Math.hypot(h.x - estadoJogo.portal.x, h.y - estadoJogo.portal.y) < estadoJogo.portal.raio + h.raio) {
      estadoJogo.faseAtual++;
      if (estadoJogo.faseAtual >= FASES.length) {
        estadoJogo.portal.ativo = false;
        exibirModalFim("Vitória Suprema!", "Você conquistou todas as fases da arena!");
        estadoJogo.faseAtual = 0;
      } else {
        carregarFase(estadoJogo.faseAtual);
      }
    }
  }

  // Atualizar projéteis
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

  // Atualizar partículas e textos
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
    if (h.movimentoRestante <= 0) {
      estadoJogo.destinoClique = null;
      return;
    }
    h.movimentoRestante = Math.max(0, h.movimentoRestante - distPasso);
  }

  h.x = Math.max(28, Math.min(canvas.width - 28, h.x + vx));
  h.y = Math.max(28, Math.min(canvas.height - 28, h.y + vy));
}

function desenhar() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  // Grade sutil do chão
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

  // Efeito visual do Domínio Capilar no chão inteiro
  if (estadoJogo.dominioCapilarTimer > 0) {
    ctx.fillStyle = "rgba(18, 16, 22, 0.72)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "#52525b";
    ctx.lineWidth = 2;
    for (let i = 0; i < 38; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 15);
      ctx.bezierCurveTo(320, i * 15 + 30, 640, i * 15 - 30, canvas.width, i * 15);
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
    // Indicador de alcance de movimento no turno
    if (estadoJogo.modo === "combate" && estadoJogo.turno === "jogador" && h.movimentoRestante > 0) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.movimentoRestante, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(59, 130, 246, 0.45)";
      ctx.setLineDash([6, 6]);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Aura roxa e orbes da Mimi Moon após reviver
    if (h.auraRoxa) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.raio + 14, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(168, 85, 247, 0.25)";
      ctx.fill();

      for (let i = 0; i < 3; i++) {
        const ang = h.anguloOrbe + (i * Math.PI * 2) / 3;
        const ox = h.x + Math.cos(ang) * 32;
        const oy = h.y + Math.sin(ang) * 32;
        ctx.beginPath();
        ctx.arc(ox, oy, 5, 0, Math.PI * 2);
        ctx.fillStyle = "#e879f9";
        ctx.fill();
      }
    }

    // Corpo do Herói (se não estiver voando alto no especial da Kravenia)
    if (!h.voando) {
      ctx.beginPath();
      ctx.arc(h.x, h.y, h.raio, 0, Math.PI * 2);
      ctx.fillStyle = h.corPrincipal;
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = h.corSecundaria;
      ctx.stroke();

      ctx.fillStyle = "#fff";
      ctx.font = "bold 12px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(h.nome, h.x, h.y - h.raio - 8);
    }
  }

  // Inimigos
  estadoJogo.inimigos.forEach((ini) => {
    if (ini.hp <= 0) return;
    ctx.beginPath();
    ctx.arc(ini.x, ini.y, ini.raio, 0, Math.PI * 2);
    ctx.fillStyle = ini.cor;
    ctx.fill();

    // Barra de vida do inimigo
    const larg = 44;
    ctx.fillStyle = "#27272a";
    ctx.fillRect(ini.x - larg / 2, ini.y - ini.raio - 14, larg, 6);
    ctx.fillStyle = "#ef4444";
    ctx.fillRect(ini.x - larg / 2, ini.y - ini.raio - 14, larg * (ini.hp / ini.hpMax), 6);
  });

  // Projéteis
  estadoJogo.projeteis.forEach((p) => {
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.tipo === "estrela" ? 7 : 5, 0, Math.PI * 2);
    ctx.fillStyle = p.cor;
    ctx.fill();
  });

  // Partículas
  estadoJogo.particulas.forEach((pt) => {
    ctx.globalAlpha = Math.max(0, pt.vida);
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.tipo === "sangue" ? 4.5 : 3.5, 0, Math.PI * 2);
    ctx.fillStyle = pt.cor;
    ctx.fill();
    ctx.globalAlpha = 1;
  });

  // Textos de dano
  estadoJogo.textosFlutuantes.forEach((t) => {
    ctx.fillStyle = t.cor;
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(t.texto, t.x, t.y);
  });

  // Balões de fala (Mimi / Kravenia)
  estadoJogo.falas.forEach((f) => {
    ctx.fillStyle = "#18181b";
    ctx.fillRect(f.x - 65, f.y - 18, 130, 24);
    ctx.strokeStyle = "#a855f7";
    ctx.strokeRect(f.x - 65, f.y - 18, 130, 24);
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
