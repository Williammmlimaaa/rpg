const PERSONAGENS = {
  mimi: {
    id: "mimi",
    nome: "Mimi Moon",
    classe: "Magos",
    corPrincipal: "#7e22ce",
    corSecundaria: "#e879f9",
    hpMax: 110,
    energiaMax: 100,
    movimentoPorTurno: 190,
    ataqueBasico: {
      nome: "Varinha Estelar",
      dano: 22,
      alcance: 270,
      ganhaEnergia: 30,
      descricao: "Magia cintilante à distância (+30 Energia)"
    },
    especial: {
      nome: "Chuva de Estrelas",
      dano: 48,
      alcance: 340,
      custoEnergia: 60,
      descricao: "Estrelas caem do céu em área (60 Energia)"
    },
    resumoPassivas: [
      "Retorno da Lua Roxa: revive 1x dizendo 'Hahaha!', foge na vassoura Hoshi, ganha +25% de dano, aura roxa e orbes.",
      "Reflexo da Hoshi: 5% de chance de rebater ataques em câmera lenta e dizer 'Obrigada, Hoshi'."
    ]
  },

  kravenia: {
    id: "kravenia",
    nome: "Kravenia",
    classe: "Assassina Capilar",
    corPrincipal: "#1f1b24",
    corSecundaria: "#78716c",
    hpMax: 125,
    energiaMax: 100,
    movimentoPorTurno: 220,
    ataqueBasico: {
      nome: "Espinhos / Garras",
      danoLonge: 20,
      danoPerto: 32,
      alcancePerto: 75,
      alcanceLonge: 250,
      ganhaEnergia: 30,
      descricao: "Longe: espinhos de cabelo | Perto: garras com sangramento"
    },
    especial: {
      nome: "Meteoro de Mechas",
      dano: 52,
      danoDominio: 85,
      custoEnergia: 60,
      descricao: "Voa e perfura o ponto clicado (10% chance: Domínio Capilar)"
    },
    resumoPassivas: [
      "Contra-Ataque das Sombras: 15% de chance ao ser atacada de teleportar atrás do inimigo, perfurá-lo e voltar.",
      "Domínio Capilar: 10% de chance no Especial de cobrir toda a arena com cabelos, prendendo e ferindo todos."
    ]
  }
};

const FASES = [
  {
    numero: 1,
    nome: "Clareira das Runas",
    inimigos: [
      { nome: "Goblin Saqueador", x: 680, y: 170, hp: 65, dano: 14, cor: "#15803d", raio: 18 },
      { nome: "Goblin Arqueiro", x: 740, y: 370, hp: 55, dano: 12, cor: "#166534", raio: 17 }
    ]
  },
  {
    numero: 2,
    nome: "Ruínas de Obsidiana",
    inimigos: [
      { nome: "Cavaleiro Caído", x: 660, y: 150, hp: 95, dano: 20, cor: "#475569", raio: 21 },
      { nome: "Espectro Sombrio", x: 760, y: 270, hp: 75, dano: 18, cor: "#4c1d95", raio: 18 },
      { nome: "Cavaleiro Caído", x: 660, y: 400, hp: 95, dano: 20, cor: "#475569", raio: 21 }
    ]
  },
  {
    numero: 3,
    nome: "Trono do Abismo (Chefe)",
    inimigos: [
      { nome: "Guardião Abissal", x: 730, y: 270, hp: 190, dano: 26, cor: "#991b1b", raio: 28 },
      { nome: "Acólito Negro", x: 640, y: 140, hp: 70, dano: 16, cor: "#3f3f46", raio: 17 },
      { nome: "Acólito Negro", x: 640, y: 400, hp: 70, dano: 16, cor: "#3f3f46", raio: 17 }
    ]
  }
];
