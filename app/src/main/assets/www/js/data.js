/* Gambiarra Racing - catálogo de peças, regras de montagem e fases */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  // Unidades de física: metros e segundos. Cada célula da grade tem CELL metros.
  // "mass" é a massa no motor físico; na tela mostramos kg = mass * KG_PER_MASS.
  const CELL = 0.5;

  const PARTS = {
    estrutura: [
      { id: 'madeira', name: 'Tábua de Madeira', desc: 'Leve e barata. Racha fácil.', price: 0, mass: 0.12, hp: 30, prot: 0.00 },
      { id: 'ferro', name: 'Chapa de Ferro', desc: 'Lata de fogão velho. Aguenta um tranco.', price: 400, mass: 0.3, hp: 48, prot: 0.05 },
      { id: 'aco', name: 'Viga de Aço', desc: 'Soldada no capricho. Forte e não tão pesada.', price: 1600, mass: 0.38, hp: 85, prot: 0.10 },
      { id: 'blindado', name: 'Placa Blindada', desc: 'Pedaço de carro-forte. Pesadíssima.', price: 5000, mass: 0.75, hp: 160, prot: 0.18 }
    ],
    vidro: [
      { id: 'filme', name: 'Plástico Filme', desc: 'Três voltas de plástico de cozinha.', price: 0, mass: 0.04, hp: 10, prot: 0.00 },
      { id: 'box', name: 'Vidro de Box', desc: 'Canelado. Não dá pra ver nada.', price: 300, mass: 0.1, hp: 25, prot: 0.02 },
      { id: 'acrilico', name: 'Acrílico Grosso', desc: 'Vitrine de padaria reaproveitada.', price: 900, mass: 0.12, hp: 45, prot: 0.04 },
      { id: 'temperado', name: 'Vidro Temperado', desc: 'De verdade! Quase nem é gambiarra.', price: 2200, mass: 0.16, hp: 70, prot: 0.07 },
      { id: 'blindado', name: 'Vidro Blindado', desc: 'Veio junto com o carro-forte.', price: 6000, mass: 0.3, hp: 130, prot: 0.12 }
    ],
    motor: [
      { id: 'liquidificador', name: 'Motor de Liquidificador', desc: 'Bate vitamina e sobe ladeira. Às vezes.', price: 0, torque: 16, speed: 24, mass: 0.3, hp: 40, prot: 0 },
      { id: 'cortador', name: 'Motor de Cortador de Grama', desc: 'Barulhento, fedido e valente.', price: 350, torque: 22, speed: 27, mass: 0.45, hp: 60, prot: 0.02 },
      { id: 'fusca', name: 'Motor de Fusca 1300', desc: 'Refrigerado a ar e a fé.', price: 1100, torque: 34, speed: 32, mass: 0.7, hp: 90, prot: 0.03 },
      { id: 'opala', name: 'Motor de Opala 6cc', desc: 'Seis canecos de puro torque.', price: 2600, torque: 50, speed: 37, mass: 0.95, hp: 120, prot: 0.05 },
      { id: 'v8', name: 'V8 do Ferro-Velho', desc: 'Achado no fundo do desmanche. Ronca alto.', price: 5500, torque: 72, speed: 43, mass: 1.2, hp: 150, prot: 0.06 },
      { id: 'jato', name: 'Turbina de Avião', desc: 'Ninguém sabe de onde veio. Melhor não perguntar.', price: 12000, torque: 100, speed: 52, mass: 1.35, hp: 180, prot: 0.08 }
    ],
    rodas: [
      { id: 'carrinho', name: 'Roda de Carrinho de Mão', desc: 'Emprestada da obra do vizinho.', price: 0, radius: 0.28, grip: 0.8, susp: 3.4, damp: 0.5, mass: 0.1, hp: 30, prot: 0 },
      { id: 'careca', name: 'Pneu Careca', desc: 'Liso igual sabonete, mas roda.', price: 300, radius: 0.28, grip: 0.95, susp: 3.8, damp: 0.55, mass: 0.13, hp: 45, prot: 0.02 },
      { id: 'pneufusca', name: 'Pneu de Fusca', desc: 'Clássico. Calota cromada inclusa.', price: 900, radius: 0.32, grip: 1.15, susp: 4.0, damp: 0.6, mass: 0.17, hp: 70, prot: 0.03 },
      { id: 'offroad', name: 'Pneu Off-Road Remendado', desc: 'Mais remendo que borracha. Agarra tudo.', price: 2200, radius: 0.38, grip: 1.45, susp: 4.3, damp: 0.65, mass: 0.22, hp: 100, prot: 0.05 },
      { id: 'trator', name: 'Rodão de Trator', desc: 'Tirado de um trator que nem andava.', price: 5000, radius: 0.46, grip: 1.8, susp: 4.5, damp: 0.7, mass: 0.32, hp: 150, prot: 0.07 },
      { id: 'monstro', name: 'Pneu Monstro', desc: 'Passa por cima de qualquer problema.', price: 11000, radius: 0.56, grip: 2.1, susp: 4.7, damp: 0.72, mass: 0.4, hp: 210, prot: 0.09 }
    ],
    acessorios: [
      { id: 'mola', name: 'Mola de Colchão', desc: 'Dá um pulinho. Libera o botão PULAR.', price: 800, mass: 0.15, hp: 30, prot: 0, jump: 5 },
      { id: 'molao', name: 'Mola de Caminhão', desc: 'Pula alto de verdade. Botão PULAR.', price: 3500, mass: 0.3, hp: 60, prot: 0.02, jump: 8 },
      { id: 'rojao', name: 'Rojão de São João', desc: 'Empurrão curtinho. Libera o botão TURBO.', price: 1500, mass: 0.15, hp: 25, prot: 0, thrust: 9, fuel: 2.5 },
      { id: 'foguete', name: 'Foguete de Sucata', desc: 'Turbo forte e mais combustível. Botão TURBO.', price: 6000, mass: 0.4, hp: 60, prot: 0.03, thrust: 15, fuel: 4 },
      { id: 'asalona', name: 'Asa de Lona', desc: 'Plana nas quedas. Com um foguete: o carro VOA!', price: 1200, mass: 0.1, hp: 20, prot: 0, lift: 1 },
      { id: 'asaalu', name: 'Asa de Alumínio', desc: 'Sustenta mais no ar. Com foguete: voa mais longe.', price: 5000, mass: 0.18, hp: 45, prot: 0.02, lift: 1.6 }
    ],
    design: [
      { id: 'ferrugem', name: 'Ferrugem Raiz', desc: 'A cor original de fábrica: laranja-oxidado.', price: 0, prot: 0, power: 0, coins: 0, grip: 0,
        colors: ['#a0522d', '#c9733f', '#6e3519'] },
      { id: 'silvertape', name: 'Fita Silver Tape', desc: 'Conserta tudo. +8% de proteção.', price: 400, prot: 0.08, power: 0, coins: 0, grip: 0,
        colors: ['#6f8796', '#c8ccd0', '#465a66'], tape: true },
      { id: 'spray', name: 'Spray Azul Turbo', desc: 'Azul deixa mais rápido. +6% de potência.', price: 800, prot: 0, power: 0.06, coins: 0, grip: 0,
        colors: ['#2a6fd1', '#5c9bf0', '#163f80'] },
      { id: 'chamas', name: 'Adesivo de Chamas', desc: 'Chamas dão +12% de potência. Todo mundo sabe.', price: 2000, prot: 0, power: 0.12, coins: 0, grip: 0,
        colors: ['#262626', '#4a4a4a', '#0d0d0d'], flames: true },
      { id: 'camuflado', name: 'Camuflado de Lona', desc: 'Lona de caminhão. +12% de proteção.', price: 3000, prot: 0.12, power: 0, coins: 0, grip: 0.05,
        colors: ['#4b5d2e', '#6b7f3a', '#2f3a1c'], camo: true },
      { id: 'cromado', name: 'Cromado de Calota', desc: 'Brilha tanto que atrai moedas. +30% de moedas.', price: 4500, prot: 0.03, power: 0, coins: 0.3, grip: 0,
        colors: ['#aeb8c2', '#eef3f7', '#6c7a86'] },
      { id: 'arcoiris', name: 'Arco-íris da Gambiarra', desc: 'Um pouquinho de tudo: +6% em tudo.', price: 8000, prot: 0.06, power: 0.06, coins: 0.15, grip: 0.06,
        colors: ['#e74c3c', '#ff8a7a', '#9e2b20'], rainbow: true }
    ],
    garagem: [
      { id: 'g6x4', name: 'Garagem de Fundo de Quintal', desc: 'Grade de 6 x 4 para montar o carro.', price: 0, cols: 6, rows: 4 },
      { id: 'g8x5', name: 'Galpão Alugado', desc: 'Grade de 8 x 5. Cabe um carro maior.', price: 1500, cols: 8, rows: 5 },
      { id: 'g10x6', name: 'Oficina de Verdade', desc: 'Grade de 10 x 6. Monte o que quiser.', price: 6000, cols: 10, rows: 6 }
    ]
  };

  // abas da garagem
  const CATEGORIES = [
    { key: 'estrutura', label: 'Estrutura', icon: '🧱', place: true },
    { key: 'rodas', label: 'Rodas', icon: '🛞', place: true },
    { key: 'motor', label: 'Motor', icon: '⚙️', place: true },
    { key: 'vidro', label: 'Vidro', icon: '🪟', place: true },
    { key: 'acessorios', label: 'Extras', icon: '🚀', place: true },
    { key: 'design', label: 'Pintura', icon: '🎨' },
    { key: 'garagem', label: 'Garagem', icon: '🏚️' }
  ];

  // banco do piloto (peça única e obrigatória)
  const PILOTO = { id: 'piloto', name: 'Banco do Piloto', mass: 0.22, hp: 45, prot: 0 };

  // ---------- obstáculos: comportamento e em que fase aparecem pela primeira vez ----------
  const OBSTACLES = {
    caixa: { name: 'Caixote', kind: 'quebra', desc: 'Quebra fácil.', unlock: 1, w: 3 },
    pedra: { name: 'Pedra', kind: 'quebra', desc: 'Dura. Bata forte ou passe por cima.', unlock: 1, w: 3 },
    rampa: { name: 'Rampa', kind: 'ajuda', desc: 'Joga o carro pro alto.', unlock: 1, w: 1 },
    cerca: { name: 'Cerca de Madeira', kind: 'quebra', desc: 'Quebra fácil, mas segura o carro.', unlock: 2, w: 2 },
    pneus: { name: 'Pilha de Pneus', kind: 'quebra', desc: 'Quica e empurra o carro de volta.', unlock: 3, w: 2 },
    lama: { name: 'Lamaçal', kind: 'freia', desc: 'Freia o carro. Entre com velocidade!', unlock: 4, w: 2 },
    tambor: { name: 'Tambor', kind: 'quebra', desc: 'Pesado, dá pra empurrar.', unlock: 6, w: 2 },
    pregos: { name: 'Tábua de Pregos', kind: 'fere', desc: 'Fura os pneus.', unlock: 8, w: 2 },
    tora: { name: 'Tora Rolando', kind: 'rola', desc: 'Rola morro abaixo na sua direção.', unlock: 10, w: 2 },
    barril: { name: 'Barril Explosivo', kind: 'explode', desc: 'EXPLODE na batida e arremessa tudo.', unlock: 12, w: 2 },
    mola: { name: 'Trampolim', kind: 'ajuda', desc: 'Lança o carro pra cima.', unlock: 14, w: 1 },
    oleo: { name: 'Mancha de Óleo', kind: 'freia', desc: 'As rodas escorregam.', unlock: 16, w: 2 },
    barreira: { name: 'Barreira de Concreto', kind: 'quebra', desc: 'Muito dura. Melhor pular.', unlock: 19, w: 2 },
    arame: { name: 'Arame Farpado', kind: 'fere', desc: 'Arranha tudo que encosta.', unlock: 22, w: 2 },
    areia: { name: 'Areia Fofa', kind: 'freia', desc: 'Freia e as rodas patinam.', unlock: 26, w: 2 },
    tijolos: { name: 'Muro de Tijolos', kind: 'quebra', desc: 'Desmorona em pedaços pesados.', unlock: 30, w: 2 },
    botijao: { name: 'Botijão de Gás', kind: 'explode', desc: 'Explosão enorme.', unlock: 35, w: 2 },
    mina: { name: 'Mina Terrestre', kind: 'explode', desc: 'Escondida no chão. Explode quando a roda passa.', unlock: 40, w: 2 }
  };

  // ---------- regiões do mapa (cada uma com seu cenário) ----------
  const REGIONS = [
    { scene: 'campo', name: 'Estradinha de Terra', theme: { sky1: '#7ec8f0', sky2: '#d8f1ff', hill: '#9fc98a', ground: '#8b5a2b', top: '#5fa83a', rock: '#8a8278' } },
    { scene: 'ferrovelho', name: 'Morro do Ferro-Velho', theme: { sky1: '#f6b26b', sky2: '#ffe5c2', hill: '#c9a074', ground: '#7a4b25', top: '#9c7a3c', rock: '#7d7369' } },
    { scene: 'pedreira', name: 'Pedreira Abandonada', theme: { sky1: '#9fb6c9', sky2: '#e3e9ee', hill: '#a5a5a0', ground: '#6b6660', top: '#8d8a80', rock: '#5e5a55' } },
    { scene: 'lixao', name: 'Lixão Radical', theme: { sky1: '#a3b86c', sky2: '#e9f0c9', hill: '#7f8c4a', ground: '#4f4a35', top: '#6f7a3a', rock: '#5a5648' } },
    { scene: 'serra', name: 'Serra da Gambiarra', theme: { sky1: '#5d8fc9', sky2: '#cfe3f7', hill: '#4f7c5a', ground: '#4b3a2a', top: '#3f8a3c', rock: '#6d6a66' } },
    { scene: 'desmanche', name: 'Trilha do Desmanche', theme: { sky1: '#c96b5d', sky2: '#f7d6cf', hill: '#8a5a4f', ground: '#5a3626', top: '#8a5a2a', rock: '#6b5650' } },
    { scene: 'vulcao', name: 'Vulcão do Ferro-Velho', theme: { sky1: '#3b1f2b', sky2: '#a8452f', hill: '#4a2a2a', ground: '#2a1a16', top: '#7a2e12', rock: '#3d3533' } },
    { scene: 'inferno', name: 'Inferno da Gambiarra', theme: { sky1: '#14121f', sky2: '#4a2a5e', hill: '#2c2140', ground: '#1c1626', top: '#5e2a7a', rock: '#3a3348' } }
  ];
  const REGION_SIZES = [7, 7, 7, 7, 7, 7, 8, 8]; // 58 fases

  // monta a definição de cada fase: tudo fica mais difícil conforme avança
  function makeLevelDef(n) {
    const total = REGION_SIZES.reduce((a, b) => a + b, 0);
    let ri = 0, acc = 0;
    while (n > acc + REGION_SIZES[ri]) { acc += REGION_SIZES[ri]; ri++; }
    const reg = REGIONS[ri], k = n - acc;
    const t = (n - 1) / (total - 1);
    const types = {};
    for (const id in OBSTACLES) {
      const ob = OBSTACLES[id];
      if (ob.unlock > n) continue;
      // obstáculo recém-liberado aparece mais nas fases seguintes
      types[id] = ob.w * (n - ob.unlock < 3 ? 2.5 : 1);
    }
    const novos = Object.keys(OBSTACLES).filter(id => OBSTACLES[id].unlock === n);
    return {
      id: n, region: ri, scene: reg.scene, regionName: reg.name, name: reg.name + ' ' + k, theme: reg.theme,
      length: Math.round((260 + 900 * t + (n % 3) * 25) / 10) * 10,
      amp: 1.4 + 9.2 * t, bumps: Math.round(6 + 26 * t), maxSlope: 0.42 + 0.85 * t,
      every: Math.max(15, 44 - 28 * t), seed: 1000 + n * 37, diff: t,
      types, novos,
      reward: Math.round((250 + 110 * n + 2500 * t * t) / 10) * 10
    };
  }
  const LEVELS = [];
  for (let n = 1; n <= REGION_SIZES.reduce((a, b) => a + b, 0); n++) LEVELS.push(makeLevelDef(n));

  function getPart(cat, id) {
    const list = PARTS[cat];
    return list.find(p => p.id === id) || list[0];
  }

  // ---------- carro montado na grade ----------
  // Cada célula guarda null ou uma string "categoria:id" (ex.: "estrutura:ferro", "rodas:offroad", "piloto").
  function cellPart(code) {
    if (!code) return null;
    if (code === 'piloto') return { cat: 'piloto', part: PILOTO };
    const i = code.indexOf(':');
    const cat = code.slice(0, i), id = code.slice(i + 1);
    if (!PARTS[cat]) return null;
    return { cat, part: getPart(cat, id) };
  }

  function defaultCar() {
    const cols = 6, rows = 4;
    const cells = [];
    for (let r = 0; r < rows; r++) { cells.push(new Array(cols).fill(null)); }
    cells[1][2] = 'piloto';
    cells[1][4] = 'motor:liquidificador';
    for (let c = 0; c < cols; c++) cells[2][c] = 'estrutura:madeira';
    cells[3][1] = 'rodas:carrinho';   // rodas um bloco para dentro: as pontas viram para-choque
    cells[3][4] = 'rodas:carrinho';
    return { cols, rows, cells, design: 'ferrugem' };
  }

  // muda o tamanho da grade mantendo o carro encostado embaixo e centralizado
  function resizeCar(car, cols, rows) {
    const cells = [];
    for (let r = 0; r < rows; r++) cells.push(new Array(cols).fill(null));
    const dc = Math.floor((cols - car.cols) / 2), dr = rows - car.rows;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const nr = r + dr, nc = c + dc;
      if (nr >= 0 && nr < rows && nc >= 0 && nc < cols) cells[nr][nc] = car.cells[r][c];
    }
    return { cols, rows, cells, design: car.design };
  }

  // posição local (m) do centro de uma célula; y para cima, origem no centro da grade
  function cellPos(car, c, r) {
    return { x: (c - (car.cols - 1) / 2) * CELL, y: ((car.rows - 1) / 2 - r) * CELL };
  }

  // valida as regras de montagem
  function validateCar(car) {
    const erros = [], avisos = [];
    let pilotos = 0, motores = 0, rodas = 0;
    const solid = (r, c) => {
      if (r < 0 || c < 0 || r >= car.rows || c >= car.cols) return false;
      const p = cellPart(car.cells[r][c]);
      return !!p && p.cat !== 'rodas';
    };
    let pr = -1, pc = -1;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const p = cellPart(car.cells[r][c]);
      if (!p) continue;
      if (p.cat === 'piloto') { pilotos++; pr = r; pc = c; }
      if (p.cat === 'motor') motores++;
      if (p.cat === 'rodas') rodas++;
    }
    if (pilotos !== 1) erros.push(pilotos ? 'Só pode ter um banco do piloto.' : 'Coloque o banco do piloto.');
    if (!motores) erros.push('Coloque pelo menos um motor.');
    if (rodas < 2) erros.push('Coloque pelo menos duas rodas.');
    // tudo precisa estar ligado ao piloto
    if (pilotos === 1) {
      const seen = new Set([pr + ',' + pc]);
      const fila = [[pr, pc]];
      while (fila.length) {
        const [r, c] = fila.pop();
        for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nr = r + dr, nc = c + dc, k = nr + ',' + nc;
          if (!seen.has(k) && solid(nr, nc)) { seen.add(k); fila.push([nr, nc]); }
        }
      }
      let soltas = 0, rodasSoltas = 0;
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        const p = cellPart(car.cells[r][c]);
        if (!p) continue;
        if (p.cat === 'rodas') {
          const preso = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dr, dc]) => seen.has((r + dr) + ',' + (c + dc)));
          if (!preso) rodasSoltas++;
        } else if (!seen.has(r + ',' + c)) soltas++;
      }
      if (soltas) erros.push(soltas + ' peça(s) solta(s): tudo precisa estar encostado no resto do carro.');
      if (rodasSoltas) erros.push(rodasSoltas + ' roda(s) sem nada para prender.');
    }
    return { ok: !erros.length, erros, avisos, pilotos, motores, rodas };
  }

  // atributos do carro montado
  function computeStats(car) {
    const d = getPart('design', car.design);
    let mass = 0, mx = 0, my = 0, power = 0, maxSpeed = 0, hp = 0, prot = 0, nprot = 0, wheels = [], grip = 0, nMotor = 0, jump = 0, thrust = 0, fuel = 0, lift = 0;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const cp = cellPart(car.cells[r][c]);
      if (!cp) continue;
      const p = cp.part, pos = cellPos(car, c, r);
      mass += p.mass; mx += p.mass * pos.x; my += p.mass * pos.y;
      hp += p.hp; prot += p.prot || 0; nprot++;
      if (cp.cat === 'motor') { power += p.torque; maxSpeed = Math.max(maxSpeed, p.speed); nMotor++; }
      if (cp.cat === 'rodas') { wheels.push(p); grip += p.grip; }
      if (cp.cat === 'acessorios') {
        if (p.jump) jump = Math.max(jump, p.jump);
        if (p.thrust) { thrust += p.thrust; fuel += p.fuel; }
        if (p.lift) lift += p.lift;
      }
    }
    const meanR = wheels.length ? wheels.reduce((a, w) => a + w.radius, 0) / wheels.length : 0.3;
    // vários motores: soma a força, a velocidade é a do mais rápido (com um bônus pequeno)
    const speed = maxSpeed * (1 + Math.min(0.25, (nMotor - 1) * 0.08));
    return {
      design: d, mass,
      kg: Math.round(mass * GR.KG_PER_MASS),
      com: mass ? { x: mx / mass, y: my / mass } : { x: 0, y: 0 },
      power: power * (1 + d.power),
      speed,
      topSpeedKmh: Math.round(speed * meanR * 3.6),
      grip: (wheels.length ? grip / wheels.length : 0) * (1 + d.grip),
      prot: Math.min(0.6, (nprot ? prot / nprot : 0) + d.prot),
      totalHp: hp,
      coinMult: 1 + d.coins,
      powerToWeight: mass ? power / mass : 0,
      nMotor, nWheels: wheels.length,
      jump, thrust: Math.min(thrust, 24), fuel, lift: Math.min(lift, 4),
      canFly: thrust > 0 && lift > 0
    };
  }

  GR.PARTS = PARTS;
  GR.PILOTO = PILOTO;
  GR.CATEGORIES = CATEGORIES;
  GR.LEVELS = LEVELS;
  GR.REGIONS = REGIONS;
  GR.OBSTACLES = OBSTACLES;
  GR.CELL = CELL;
  GR.getPart = getPart;
  GR.cellPart = cellPart;
  GR.cellPos = cellPos;
  GR.defaultCar = defaultCar;
  GR.resizeCar = resizeCar;
  GR.validateCar = validateCar;
  GR.computeStats = computeStats;
  GR.KG_PER_MASS = 250;
})(typeof window !== 'undefined' ? window : globalThis);
