const PERSONAGENS = {
  mimi: {
    id: "mimi",
    nome: "Mimi Moon",
    classe: "Magos",
    corPrincipal: "#6b21a8",
    corSecundaria: "#e879f9",
    hpMax: 115,
    energiaMax: 100,
    movimentoPorTurno: 190,
    ataqueBasico: {
      nome: "Varinha Estelar",
      dano: 24,
      alcance: 320,
      ganhaEnergia: 30,
      descricao: "Clique do mouse: magia cintilante estilo fada madrinha (+30 Energia)"
    },
    especial: {
      nome: "Chuva de Estrelas",
      dano: 50,
      custoEnergia: 60,
      descricao: "Tecla E: estrelas caem do céu sobre os inimigos (60 Energia)"
    },
    resumoPassivas: [
      "Retorno da Lua Roxa: ao morrer, diz 'Hahaha!', foge na vassoura Hoshi, ganha +25% de dano, aura roxa e orbes.",
      "Reflexo da Hoshi: 5% de chance de rebater um ataque em câmera lenta dizendo 'Obrigada, Hoshi'."
    ]
  },

  kravenia: {
    id: "kravenia",
    nome: "Kravenia",
    classe: "Assassina Capilar",
    corPrincipal: "#18181b",
    corSecundaria: "#a8a29e",
    hpMax: 130,
    energiaMax: 100,
    movimentoPorTurno: 220,
    ataqueBasico: {
      nome: "Espinhos / Garras",
      danoLonge: 22,
      danoPerto: 35,
      alcancePerto: 85,
      alcanceLonge: 300,
      ganhaEnergia: 30,
      descricao: "Clique do mouse: longe lança espinhos de cabelo; perto rasga com unhas e sangue"
    },
    especial: {
      nome: "Meteoro de Mechas",
      dano: 54,
      danoDominio: 88,
      custoEnergia: 60,
      descricao: "Tecla E: voa alto, pede 'Clique em um lugar' e perfura (10% chance: Domínio Capilar)"
    },
    resumoPassivas: [
      "Contra-Ataque das Sombras: 15% de chance ao ser atacada de teleportar atrás do inimigo, perfurar com o cabelo e voltar.",
      "Domínio Capilar: 10% de chance ao apertar E de cobrir toda a arena de cabelo, prendendo e ferindo todos."
    ]
  }
};

const FASES = [
  {
    numero: 1,
    nome: "Clareira das Runas",
    inimigos: [
      { nome: "Goblin Saqueador", x: 670, y: 170, hp: 70, dano: 14, cor: "#15803d", raio: 20 },
      { nome: "Goblin Arqueiro", x: 740, y: 370, hp: 60, dano: 12, cor: "#166534", raio: 19 }
    ]
  },
  {
    numero: 2,
    nome: "Ruínas de Obsidiana",
    inimigos: [
      { nome: "Cavaleiro Caído", x: 660, y: 150, hp: 100, dano: 20, cor: "#475569", raio: 22 },
      { nome: "Espectro Sombrio", x: 760, y: 270, hp: 80, dano: 18, cor: "#4c1d95", raio: 20 },
      { nome: "Cavaleiro Caído", x: 660, y: 400, hp: 100, dano: 20, cor: "#475569", raio: 22 }
    ]
  },
  {
    numero: 3,
    nome: "Trono do Abismo (Chefe)",
    inimigos: [
      { nome: "Guardião Abissal", x: 730, y: 270, hp: 200, dano: 26, cor: "#991b1b", raio: 28 },
      { nome: "Acólito Negro", x: 640, y: 140, hp: 75, dano: 16, cor: "#3f3f46", raio: 19 },
      { nome: "Acólito Negro", x: 640, y: 400, hp: 75, dano: 16, cor: "#3f3f46", raio: 19 }
    ]
  }
];
