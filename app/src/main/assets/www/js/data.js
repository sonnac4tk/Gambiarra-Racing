/* Gambiarra Racing - catálogo de peças e fases */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  // Unidades de física: metros, segundos. "mass" é a massa no motor físico;
  // na tela mostramos kg = mass * 250.
  const PARTS = {
    motor: [
      { id: 'liquidificador', name: 'Motor de Liquidificador', desc: 'Bate vitamina e sobe ladeira. Às vezes.',
        price: 0, torque: 14, speed: 22, mass: 0.35, hp: 50, prot: 0.00, style: 'blender', color: '#d9d9d9' },
      { id: 'cortador', name: 'Motor de Cortador de Grama', desc: 'Barulhento, fedido e valente.',
        price: 350, torque: 22, speed: 27, mass: 0.5, hp: 75, prot: 0.02, style: 'mower', color: '#c0392b' },
      { id: 'fusca', name: 'Motor de Fusca 1300', desc: 'Refrigerado a ar e a fé.',
        price: 1100, torque: 34, speed: 32, mass: 0.8, hp: 110, prot: 0.03, style: 'boxer', color: '#8e9aa6' },
      { id: 'opala', name: 'Motor de Opala 6cc', desc: 'Seis canecos de puro torque.',
        price: 2600, torque: 50, speed: 37, mass: 1.1, hp: 150, prot: 0.05, style: 'inline6', color: '#2e6da4' },
      { id: 'v8', name: 'V8 do Ferro-Velho', desc: 'Achado no fundo do desmanche. Ronca alto.',
        price: 5500, torque: 72, speed: 43, mass: 1.4, hp: 190, prot: 0.06, style: 'v8', color: '#b7b7b7' },
      { id: 'jato', name: 'Turbina de Avião Gambiarrada', desc: 'Ninguém sabe de onde veio. Melhor não perguntar.',
        price: 12000, torque: 100, speed: 52, mass: 1.6, hp: 230, prot: 0.08, style: 'jet', color: '#f39c12' }
    ],
    rodas: [
      { id: 'carrinho', name: 'Roda de Carrinho de Mão', desc: 'Emprestada da obra do vizinho.',
        price: 0, radius: 0.32, grip: 0.7, susp: 3.2, damp: 0.5, mass: 0.12, hp: 40, prot: 0.00, style: 'wheelbarrow' },
      { id: 'careca', name: 'Pneu Careca', desc: 'Liso igual sabonete, mas roda.',
        price: 300, radius: 0.37, grip: 0.9, susp: 3.6, damp: 0.55, mass: 0.16, hp: 60, prot: 0.02, style: 'bald' },
      { id: 'pneufusca', name: 'Pneu de Fusca com Calota', desc: 'Clássico. Calota cromada inclusa.',
        price: 900, radius: 0.42, grip: 1.1, susp: 4.0, damp: 0.6, mass: 0.2, hp: 90, prot: 0.03, style: 'beetle' },
      { id: 'offroad', name: 'Pneu Off-Road Remendado', desc: 'Mais remendo que borracha. Agarra tudo.',
        price: 2200, radius: 0.5, grip: 1.45, susp: 4.4, damp: 0.65, mass: 0.27, hp: 130, prot: 0.05, style: 'offroad' },
      { id: 'trator', name: 'Rodão de Trator', desc: 'Tirado de um trator que nem andava mais.',
        price: 5000, radius: 0.6, grip: 1.8, susp: 4.6, damp: 0.7, mass: 0.38, hp: 190, prot: 0.07, style: 'tractor' },
      { id: 'monstro', name: 'Pneu Monstro', desc: 'Passa por cima de qualquer problema.',
        price: 11000, radius: 0.7, grip: 2.1, susp: 4.8, damp: 0.72, mass: 0.45, hp: 260, prot: 0.09, style: 'monster' }
    ],
    chassi: [
      { id: 'rolima', name: 'Carrinho de Rolimã', desc: 'Tábua, prego e coragem.',
        price: 0, len: 2.4, h: 0.28, mass: 0.6, hp: 70, prot: 0.00, style: 'rolima', cabin: 0.55,
        sprite: { ar: 2.906, wheels: [[0.12, 0.95], [0.86, 0.95]], band: [0.76, 0.93], cab: [0.08, 0.4, 0.25], hood: [0.58, 0.8], windows: false, paint: 0.55 } },
      { id: 'fuscacarcaca', name: 'Carcaça de Fusca', desc: 'Lataria redondinha, ferrugem quadrada.',
        price: 500, len: 2.8, h: 0.42, mass: 1.0, hp: 120, prot: 0.04, style: 'beetle', cabin: 0.6,
        sprite: { ar: 2.731, wheels: [[0.19, 0.86], [0.86, 0.86]], band: [0.45, 0.85], cab: [0.3, 0.66, 0.08], hood: [0.86, 0.47], windows: true, paint: 1 } },
      { id: 'kombi', name: 'Chassi de Kombi', desc: 'Cabe a família, o cachorro e o sofá.',
        price: 1400, len: 3.0, h: 0.5, mass: 1.3, hp: 170, prot: 0.06, style: 'kombi', cabin: 0.65,
        sprite: { ar: 2.447, wheels: [[0.19, 0.9], [0.82, 0.9]], band: [0.42, 0.88], cab: [0.18, 0.95, 0.1], hood: [0.3, 0.02], windows: true, paint: 1 } },
      { id: 'jipe', name: 'Chassi de Jipe Militar', desc: 'Sobra de exército. Aguenta pancada.',
        price: 3200, len: 3.0, h: 0.45, mass: 1.4, hp: 240, prot: 0.09, style: 'jeep', cabin: 0.6,
        sprite: { ar: 2.165, wheels: [[0.2, 0.9], [0.84, 0.9]], band: [0.46, 0.76], cab: [0.28, 0.55, 0.18], hood: [0.82, 0.42], windows: false, paint: 1 } },
      { id: 'gaiola', name: 'Gaiola Tubular', desc: 'Leve, rígida e soldada no quintal.',
        price: 6000, len: 3.1, h: 0.4, mass: 1.1, hp: 290, prot: 0.11, style: 'cage', cabin: 0.65,
        sprite: { ar: 2.72, wheels: [[0.13, 0.82], [0.85, 0.82]], band: [0.55, 0.9], cab: [0.45, 0.72, 0.1], hood: [0.74, 0.62], windows: false, paint: 0.7 } },
      { id: 'blindado', name: 'Chassi de Carro-Forte', desc: 'Pesado como um cofre. Porque é um.',
        price: 13000, len: 3.3, h: 0.55, mass: 2.2, hp: 430, prot: 0.15, style: 'armored', cabin: 0.65,
        sprite: { ar: 2.528, wheels: [[0.21, 0.9], [0.74, 0.9]], band: [0.32, 0.86], cab: [0.3, 0.75, 0.12], hood: [0.88, 0.47], windows: true, paint: 1 } }
    ],
    vidros: [
      { id: 'nenhum', name: 'Sem Vidro', desc: 'Ventinho na cara. E pedra também.',
        price: 0, mass: 0.0, hp: 25, prot: 0.00, style: 'none', tint: 'rgba(0,0,0,0)' },
      { id: 'filme', name: 'Plástico Filme', desc: 'Três voltas de plástico de cozinha.',
        price: 200, mass: 0.05, hp: 45, prot: 0.01, style: 'film', tint: 'rgba(220,240,255,0.35)' },
      { id: 'box', name: 'Vidro de Box de Banheiro', desc: 'Canelado. Não dá pra ver nada, mas protege.',
        price: 750, mass: 0.12, hp: 80, prot: 0.03, style: 'frosted', tint: 'rgba(200,225,235,0.65)' },
      { id: 'acrilico', name: 'Acrílico Grosso', desc: 'Arranca de vitrine de padaria.',
        price: 1800, mass: 0.15, hp: 120, prot: 0.05, style: 'acrylic', tint: 'rgba(160,220,255,0.45)' },
      { id: 'temperado', name: 'Vidro Temperado', desc: 'De verdade! Quase nem parece gambiarra.',
        price: 4000, mass: 0.2, hp: 170, prot: 0.07, style: 'tempered', tint: 'rgba(90,170,220,0.5)' },
      { id: 'blindado', name: 'Vidro Blindado', desc: 'Veio junto com o carro-forte.',
        price: 9000, mass: 0.35, hp: 280, prot: 0.11, style: 'armored', tint: 'rgba(60,90,110,0.6)' }
    ],
    design: [
      { id: 'ferrugem', name: 'Ferrugem Raiz', desc: 'A cor original de fábrica: laranja-oxidado.',
        price: 0, prot: 0, power: 0, coins: 0, grip: 0, pattern: 'rust', body: '#a0522d', accent: '#6e3519' },
      { id: 'silvertape', name: 'Fita Silver Tape', desc: 'Conserta tudo. +8% de proteção.',
        price: 400, prot: 0.08, power: 0, coins: 0, grip: 0, pattern: 'tape', body: '#5d7a8c', accent: '#c8ccd0' },
      { id: 'spray', name: 'Spray Azul Turbo', desc: 'Azul deixa mais rápido. Ciência! +6% de potência.',
        price: 800, prot: 0, power: 0.06, coins: 0, grip: 0, pattern: 'solid', body: '#1f6fd1', accent: '#0e3d7a' },
      { id: 'chamas', name: 'Adesivo de Chamas', desc: 'Todo mundo sabe: chamas dão +12% de potência.',
        price: 2000, prot: 0, power: 0.12, coins: 0, grip: 0, pattern: 'flames', body: '#1b1b1b', accent: '#ff7a00' },
      { id: 'camuflado', name: 'Camuflado de Lona', desc: 'Lona de caminhão por cima. +12% de proteção.',
        price: 3000, prot: 0.12, power: 0, coins: 0, grip: 0.05, pattern: 'camo', body: '#4b5d2e', accent: '#2f3a1c' },
      { id: 'cromado', name: 'Cromado de Calota', desc: 'Brilha tanto que atrai moedas. +30% de moedas.',
        price: 4500, prot: 0.03, power: 0, coins: 0.3, grip: 0, pattern: 'chrome', body: '#c9d1d9', accent: '#7f8c99' },
      { id: 'arcoiris', name: 'Arco-íris da Gambiarra', desc: 'Um pouquinho de tudo: +6% em tudo.',
        price: 8000, prot: 0.06, power: 0.06, coins: 0.15, grip: 0.06, pattern: 'rainbow', body: '#e74c3c', accent: '#8e44ad' }
    ]
  };

  const CATEGORIES = [
    { key: 'motor', label: 'Motor', icon: '⚙️' },
    { key: 'rodas', label: 'Rodas', icon: '🛞' },
    { key: 'chassi', label: 'Chassi', icon: '🚙' },
    { key: 'vidros', label: 'Vidros', icon: '🪟' },
    { key: 'design', label: 'Design', icon: '🎨' }
  ];

  const LEVELS = [
    { id: 1, name: 'Estradinha de Terra', length: 280, amp: 1.6, bumps: 6, maxSlope: 0.45, every: 46, seed: 101,
      types: { caixa: 3, pedra: 2, pneus: 2, rampa: 1 }, reward: 300,
      theme: { sky1: '#7ec8f0', sky2: '#d8f1ff', hill: '#9fc98a', ground: '#8b5a2b', top: '#5fa83a', rock: '#8a8278' } },
    { id: 2, name: 'Morro do Ferro-Velho', length: 380, amp: 3.0, bumps: 9, maxSlope: 0.6, every: 40, seed: 202,
      types: { caixa: 2, pedra: 3, pneus: 2, tora: 2, rampa: 1 }, reward: 600,
      theme: { sky1: '#f6b26b', sky2: '#ffe5c2', hill: '#c9a074', ground: '#7a4b25', top: '#9c7a3c', rock: '#7d7369' } },
    { id: 3, name: 'Pedreira Abandonada', length: 480, amp: 4.2, bumps: 12, maxSlope: 0.75, every: 36, seed: 303,
      types: { pedra: 4, tora: 2, barreira: 2, pregos: 2, caixa: 1, rampa: 1 }, reward: 1000,
      theme: { sky1: '#9fb6c9', sky2: '#e3e9ee', hill: '#a5a5a0', ground: '#6b6660', top: '#8d8a80', rock: '#5e5a55' } },
    { id: 4, name: 'Lixão Radical', length: 580, amp: 5.2, bumps: 15, maxSlope: 0.85, every: 32, seed: 404,
      types: { caixa: 2, pedra: 2, pneus: 3, tora: 2, tambor: 3, pregos: 2, barreira: 1, rampa: 1 }, reward: 1600,
      theme: { sky1: '#a3b86c', sky2: '#e9f0c9', hill: '#7f8c4a', ground: '#4f4a35', top: '#6f7a3a', rock: '#5a5648' } },
    { id: 5, name: 'Serra da Gambiarra', length: 680, amp: 6.8, bumps: 18, maxSlope: 0.95, every: 29, seed: 505,
      types: { pedra: 3, tora: 3, barreira: 2, pregos: 2, tambor: 2, rampa: 1 }, reward: 2400,
      theme: { sky1: '#5d8fc9', sky2: '#cfe3f7', hill: '#4f7c5a', ground: '#4b3a2a', top: '#3f8a3c', rock: '#6d6a66' } },
    { id: 6, name: 'Trilha do Desmanche', length: 780, amp: 7.8, bumps: 22, maxSlope: 1.05, every: 26, seed: 606,
      types: { pedra: 3, tora: 2, barreira: 3, pregos: 3, tambor: 2, pneus: 2, caixa: 1, rampa: 1 }, reward: 3500,
      theme: { sky1: '#c96b5d', sky2: '#f7d6cf', hill: '#8a5a4f', ground: '#5a3626', top: '#8a5a2a', rock: '#6b5650' } },
    { id: 7, name: 'Vulcão do Ferro-Velho', length: 880, amp: 9.0, bumps: 26, maxSlope: 1.15, every: 23, seed: 707,
      types: { pedra: 4, barreira: 3, pregos: 3, tambor: 3, tora: 2, rampa: 1 }, reward: 5000,
      theme: { sky1: '#3b1f2b', sky2: '#a8452f', hill: '#4a2a2a', ground: '#2a1a16', top: '#7a2e12', rock: '#3d3533' } },
    { id: 8, name: 'Inferno da Gambiarra', length: 1000, amp: 10.5, bumps: 30, maxSlope: 1.25, every: 20, seed: 808,
      types: { pedra: 4, barreira: 4, pregos: 3, tambor: 3, tora: 3, pneus: 2, caixa: 1, rampa: 1 }, reward: 8000,
      theme: { sky1: '#14121f', sky2: '#4a2a5e', hill: '#2c2140', ground: '#1c1626', top: '#5e2a7a', rock: '#3a3348' } }
  ];

  function getPart(cat, id) {
    const list = PARTS[cat];
    return list.find(p => p.id === id) || list[0];
  }

  // Calcula atributos finais do carro montado.
  function computeStats(build) {
    const m = getPart('motor', build.motor);
    const r = getPart('rodas', build.rodas);
    const c = getPart('chassi', build.chassi);
    const v = getPart('vidros', build.vidros);
    const d = getPart('design', build.design);
    const mass = m.mass + c.mass + v.mass + r.mass * 2;
    const prot = Math.min(0.7, m.prot + r.prot + c.prot + v.prot + d.prot);
    const power = m.torque * (1 + d.power);
    const grip = r.grip * (1 + d.grip);
    return {
      motor: m, rodas: r, chassi: c, vidros: v, design: d,
      mass, prot, power, grip,
      topSpeedKmh: Math.round(m.speed * r.radius * 3.6),
      kg: Math.round(mass * 250),
      coinMult: 1 + d.coins,
      hp: { chassi: c.hp, motor: m.hp, rodas: r.hp, vidros: v.hp },
      totalHp: c.hp + m.hp + r.hp + v.hp
    };
  }

  GR.PARTS = PARTS;
  GR.CATEGORIES = CATEGORIES;
  GR.LEVELS = LEVELS;
  GR.getPart = getPart;
  GR.computeStats = computeStats;
  GR.KG_PER_MASS = 250;
})(typeof window !== 'undefined' ? window : globalThis);
