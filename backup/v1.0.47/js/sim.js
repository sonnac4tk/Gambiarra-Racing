/* Gambiarra Racing - simulação física do carro, dano e regras da corrida */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const pl = G.planck;
  const Vec2 = pl.Vec2;

  // =====================================================================
  //  PARÂMETROS FÍSICOS — todos os números da física ficam aqui
  // =====================================================================
  const KG = GR.KG_PER_MASS || 250;   // 1 unidade de massa do jogo = 250 kg
  const PHYS = {
    // --- suspensão (mola + amortecedor em cada roda) ---
    // Cada roda tem uma mola de rigidez fixa: carro mais pesado afunda mais e pode bater no batente.
    realSuspension: true,   // false = suspensão antiga (frequência fixa)
    suspRefLoadKg: 150,     // carga por roda em que a mola trabalha na frequência "de fábrica" da roda
    suspBodyFreq: 0.5,      // fração da frequência da peça usada como frequência da carroceria
    suspMaxHz: 14,          // limite de rigidez da mola no simulador (estabilidade)
    suspDamp: 0.3,          // amortecimento (x o da peça), relativo à carga de referência
    suspMaxDampRatio: 1.0,  // limite do amortecimento da roda (acima disso a roda não acompanha o chão)
    suspTravelUp: 0.20,     // curso de compressão (m) até o batente
    suspTravelDown: 0.12,   // curso de extensão (m) até o batente
    bumpStopK: 30,          // rigidez do batente de borracha (x rigidez da mola)
    bumpStopDamp: 0.6,      // amortecimento do batente
    // --- motor: torque conforme o giro (fração do giro máximo da peça) ---
    torqueCurve: [[0, 0.7], [0.3, 0.9], [0.6, 1.0], [0.85, 0.97], [1.0, 0.9], [1.12, 0.0]],
    // câmbio automático: [até que fração da velocidade máxima, multiplicação de torque]
    // (o motor sobe o giro em cada marcha e troca: é isso que deixa o carro forte na saída)
    gears: [[0.28, 1.3], [0.52, 1.15], [0.76, 1.05], [1.0, 1.0]],
    gearRpmLow: 0.5,        // giro do motor logo depois de trocar de marcha
    engineBrake: 0.06,      // freio-motor ao soltar o acelerador (fração do torque)
    overRevBrake: 0.3,      // segura o carro acima do giro máximo (descidas)
    // --- piso: aderência (multiplica o atrito do pneu) e resistência ao rolamento ---
    surfaces: {
      asfalto: { grip: 1.15, roll: 0.008 },
      terra: { grip: 1.0, roll: 0.012 },
      lama: { grip: 0.7, roll: 0.04 }
    },
    // --- ar ---
    airDensity: 1.2,        // kg/m³ (a Lua não tem ar; Marte quase nada)
    dragCd: 0.8,            // coeficiente de arrasto de uma gambiarra quadrada
    trackWidth: 1.4         // largura assumida do carro (m) para a área frontal
  };
  // --- gambiarras: peças improvisadas vibram, soltam faísca, afrouxam e caem ---
  const GAMB = {
    // quanto cada tipo de peça é improvisado (0 = bem preso, 1 = pura gambiarra)
    styles: {
      wood: 0.7, foam: 0.9, cardboard: 1, bamboo: 0.8, metal: 0.35, brick: 0.6, mesh: 0.6, tank: 0.5, mattress: 0.9,
      pipe: 0.75, appliance: 0.85, concrete: 0.4, plate: 0.3, tires: 0.7, brace: 0.4, rubber: 0.5, armor: 0.15, carbon: 0.1,
      glass: 0.5,
      blender: 0.95, hamster: 1, pedal: 0.9, mower: 0.75, steam: 0.7, outboard: 0.6, moto: 0.5, boxer: 0.4, radial: 0.35,
      inline6: 0.3, diesel: 0.3, v8: 0.25, electric: 0.3, jet: 0.3,
      mola: 0.7, rojao: 0.9, foguete: 0.6, asa: 0.75, tanque: 0.6, lastro: 0.3, giro: 0.4, ima: 0.5, compressor: 0.5, airbag: 0.4
    },
    wheel: 0.75,           // rodas (o eixo improvisado)
    priceTight: 20000,     // peça cara é mais bem presa: até 60% menos gambiarra
    metal: ['metal', 'tank', 'pipe', 'appliance', 'plate', 'brace', 'armor', 'mesh', 'blender', 'mower', 'boxer', 'inline6', 'v8',
      'jet', 'electric', 'moto', 'outboard', 'diesel', 'radial', 'steam', 'foguete', 'tanque', 'lastro', 'giro', 'ima', 'compressor'],
    impactThr: 1.8,        // velocidade de impacto (dv) a partir da qual a peça afrouxa
    impactLoosen: 0.045,   // quanto afrouxa por unidade de dv acima do limite
    shakeThr: 4.5,         // pancada forte: todas as peças do carro afrouxam um pouco
    shakeLoosen: 0.012,
    vibLoosen: 0.005,      // afrouxa por segundo com o motor no giro máximo (peça 100% gambiarra)
    fallImpact: 3.2,       // pancada que derruba uma peça totalmente frouxa (meio frouxa precisa de 1,5x)
    fallMinLoose: 0.5,     // peça com menos que isso de folga nunca cai
    vibMaxLoose: 0.6,      // só a vibração afrouxa até aqui; daí pra frente só pancada
    looseWarn: 0.75,       // a partir daqui aparece "FROUXO!"
    sparkSpeed: 3,         // m/s raspando para soltar faísca (peças de metal)
    sparkEvery: 0.07       // intervalo mínimo entre faíscas de uma mesma peça (s)
  };
  function gambOf(cat, part) {
    if (cat === 'piloto') return 0; // o banco do piloto é aparafusado de verdade
    const base = cat === 'rodas' ? GAMB.wheel : (GAMB.styles[part.style] !== undefined ? GAMB.styles[part.style] : 0.5);
    return base * (1 - 0.6 * Math.min(1, (part.price || 0) / GAMB.priceTight));
  }

  // densidade do ar por cenário
  const AIR = { lua: 0, marte: 0.02 };

  // Ajustes de jogo (dano, voo, ajudas)
  const TUNE = {
    gravity: -10,
    torqueScale: 0.22,      // torque somado dos motores -> torque físico total (dividido entre as rodas)
    brakeFactor: 1.6,
    reverseFactor: 0.55,
    airTorque: 2.2,         // controle no ar (por massa)
    dmgK: { estrutura: 9, motor: 11, rodas: 4.5, vidro: 12, piloto: 10, acessorios: 10 },
    dmgThr: { estrutura: 3.0, motor: 3.0, rodas: 7.5, vidro: 2.4, piloto: 2.6, acessorios: 2.8 },
    nailDamage: 14,
    smashK: 9,             // impulso -> dano no obstáculo
    smashMin: 4,
    flipTime: 3,
    maxFly: 4,             // segundos máximos de voo seguido
    wheelieAngle: 0.7,
    wheelieAssist: 4,
    speedRef: 8,           // velocidade de impacto (m/s) em que o dano é 1x
    speedMax: 4            // multiplicador máximo de dano por velocidade
  };
  // quanto mais rápido a batida, maior o dano (cresce com o quadrado da velocidade, como a energia)
  function speedMult(v) { return Math.min(TUNE.speedMax, 0.5 + 0.5 * (v / TUNE.speedRef) * (v / TUNE.speedRef)); }
  const LABEL = { estrutura: 'Estrutura', motor: 'Motor', rodas: 'Roda', vidro: 'Vidro', piloto: 'Piloto', acessorios: 'Acessório' };

  // resistência de cada obstáculo (quebrável batendo com o carro)
  function obstacleHp(o) {
    switch (o.type) {
      case 'pedra': return 18 + o.size * 45;
      case 'barreira': return 30 + o.h * 60;
      case 'caixa': return 8;
      case 'pneus': return 18;
      case 'tambor': return 14;
      case 'tora': return 20 + o.r * 60;
      case 'cerca': return 7;
      case 'tijolos': return 9;
      case 'barril': return 5;
      case 'botijao': return 4;
      case 'canhao': return 30;
      default: return Infinity;
    }
  }

  // largura/altura aproximadas de um obstáculo (para desenhar os destroços)
  function obstacleSize(fix) {
    const sh = fix.getShape();
    if (sh.getType() === 'circle') { const r = sh.getRadius(); return { w: r * 2, h: r * 2 }; }
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    const vs = sh.m_vertices || [];
    for (const v of vs) { x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
    return vs.length ? { w: x1 - x0, h: y1 - y0 } : { w: 1, h: 1 };
  }

  class Race {
    constructor(levelDef, car) {
      this.level = GR.makeLevel(levelDef);
      this.car = car;
      this.stats = GR.computeStats(car);
      this.grav = levelDef.gravity || TUNE.gravity;
      this.world = new pl.World({ gravity: Vec2(0, this.grav) });
      this.t = 0;
      this.input = { gas: false, brake: false, jump: false, turbo: false };
      this.jumpCd = 0; this.turboOn = false; this.flying = false;
      this.events = [];
      this.state = 'running'; // running | won | lost
      this.reason = '';
      this.coins = 0;
      this.coinIdx = 0;
      this.maxX = 0;
      this.flipT = 0;
      this.airT = 0;
      this.dynamicObs = [];
      this.staticObs = [];
      this.debris = [];       // pedaços que se soltaram do carro
      this.zones = [];        // lama, óleo, areia, pregos, arame, mina, trampolim
      this.explosions = [];   // explosões agendadas (para reação em cadeia)
      this.airObs = [];       // balões, urubus, drones
      this.wires = [];        // fios de alta tensão
      this.zapT = 0;          // tempo restante do choque (sem turbo/voo)
      this.cannons = [];      // canhões de rojão
      this._airHits = [];
      this._buildGround();
      this._buildObstacles();
      this._buildAir();
      this._buildCar();
      this._hookContacts();
    }

    _buildGround() {
      const lv = this.level;
      const ground = this.world.createBody({ type: 'static' });
      const verts = lv.pts.map(p => Vec2(p.x, p.y));
      ground.createFixture(pl.Chain(verts, false), { friction: 0.9, userData: { kind: 'ground' } });
      // paredes invisíveis nas pontas
      const p0 = lv.pts[0], pn = lv.pts[lv.pts.length - 1];
      ground.createFixture(pl.Edge(Vec2(p0.x, p0.y), Vec2(p0.x, p0.y + 40)), { userData: { kind: 'ground' } });
      ground.createFixture(pl.Edge(Vec2(pn.x, pn.y), Vec2(pn.x, pn.y + 40)), { userData: { kind: 'ground' } });
      // túneis: teto de pedra e as paredes da montanha
      for (const tn of lv.tunnels || []) {
        const v = [Vec2(tn.x0, tn.top)].concat(tn.pts.map(p => Vec2(p.x, p.y)));
        const lp = tn.pts[tn.pts.length - 1];
        v.push(Vec2(lp.x, tn.top));
        ground.createFixture(pl.Chain(v, false), { friction: 0.6, userData: { kind: 'ground', type: 'teto' } });
      }
      // a muralha da última fase
      if (lv.wall) {
        const W = lv.wall, gy = Math.min(lv.heightAt(W.x - W.w / 2), lv.heightAt(W.x + W.w / 2)) - 1;
        ground.createFixture(pl.Box(W.w / 2, W.h / 2, Vec2(W.x, gy + W.h / 2), 0), { friction: 0.5, userData: { kind: 'ground', type: 'muralha' } });
      }
      this.ground = ground;
    }

    _buildObstacles() {
      const lv = this.level, w = this.world;
      for (const o of lv.obstacles) {
        const gy = lv.heightAt(o.x);
        const ang = Math.atan(o.slope);
        const ud = { kind: 'obstacle', type: o.type, o, hp: obstacleHp(o) * (o.hpMult || 1) };
        ud.maxHp = ud.hp;
        switch (o.type) {
          case 'pedra': {
            const rng = GR.mulberry32(o.seed + 3);
            const n = 7, pts = [];
            for (let i = 0; i < n; i++) {
              const a = (i / n) * Math.PI * 2 + rng() * 0.4;
              const rr = o.size * (0.75 + rng() * 0.35);
              pts.push(Vec2(Math.cos(a) * rr * 1.15, Math.sin(a) * rr * 0.8));
            }
            const b = w.createBody({ type: 'static', position: Vec2(o.x, gy + o.size * 0.3) });
            b.createFixture(pl.Polygon(pts), { friction: 0.8, userData: ud });
            o.verts = pts.map(p => [p.x, p.y]);
            this.staticObs.push({ body: b, o });
            break;
          }
          case 'caixa': {
            for (let i = 0; i < o.count; i++) {
              const s = o.size;
              const b = w.createBody({ type: 'dynamic', position: Vec2(o.x + (i % 2) * 0.1, gy + s / 2 + 0.02 + i * s), angle: ang * 0.5 });
              b.createFixture(pl.Box(s / 2, s / 2), { density: 0.35, friction: 0.6, userData: Object.assign({}, ud) });
              this.dynamicObs.push({ body: b, type: 'caixa', w: s, h: s });
            }
            break;
          }
          case 'pneus': {
            for (let i = 0; i < o.count; i++) {
              const b = w.createBody({ type: 'dynamic', position: Vec2(o.x, gy + 0.18 + i * 0.34), angle: ang * 0.4 });
              b.createFixture(pl.Box(0.38, 0.16), { density: 0.7, friction: 1.0, restitution: 0.35, userData: Object.assign({}, ud) });
              this.dynamicObs.push({ body: b, type: 'pneu', w: 0.76, h: 0.32 });
            }
            break;
          }
          case 'tora': {
            const b = w.createBody({ type: 'dynamic', position: Vec2(o.x, gy + o.r + 0.02), angularDamping: 3, linearDamping: 0.3 });
            b.createFixture(pl.Circle(o.r), { density: 1.4, friction: 1.0, userData: ud });
            this.dynamicObs.push({ body: b, type: 'tora', r: o.r });
            break;
          }
          case 'tambor': {
            for (let i = 0; i < o.count; i++) {
              const b = w.createBody({ type: 'dynamic', position: Vec2(o.x + i * 0.75, lv.heightAt(o.x + i * 0.75) + 0.44) });
              b.createFixture(pl.Box(0.3, 0.42), { density: 0.8, friction: 0.7, userData: Object.assign({}, ud) });
              this.dynamicObs.push({ body: b, type: 'tambor', w: 0.6, h: 0.84 });
            }
            break;
          }
          case 'barreira': {
            const hw = o.w / 2, th = o.h;
            const pts = [Vec2(-hw, 0), Vec2(hw, 0), Vec2(hw * 0.45, th), Vec2(-hw * 0.45, th)];
            const b = w.createBody({ type: 'static', position: Vec2(o.x, gy - 0.05), angle: ang });
            b.createFixture(pl.Polygon(pts), { friction: 0.7, userData: ud });
            o.verts = pts.map(p => [p.x, p.y]);
            this.staticObs.push({ body: b, o });
            break;
          }
          case 'rampa': {
            const hl = o.len / 2;
            const pts = [Vec2(-hl, 0), Vec2(hl, 0), Vec2(hl, o.h), Vec2(hl - 0.25, o.h)];
            const b = w.createBody({ type: 'static', position: Vec2(o.x, gy - 0.08), angle: ang });
            b.createFixture(pl.Polygon(pts), { friction: 0.9, userData: ud });
            o.verts = pts.map(p => [p.x, p.y]);
            this.staticObs.push({ body: b, o });
            break;
          }
          case 'pregos': case 'lama': case 'oleo': case 'areia': case 'arame': case 'mina': case 'mola': {
            const len = o.len || o.w || 0.8;
            this.zones.push({ o, type: o.type, x0: o.x - len / 2, x1: o.x + len / 2, inside: new Set(), cd: 0, tick: 0, dead: false });
            break;
          }
          case 'cerca': {
            for (let i = 0; i < o.n; i++) {
              const px = o.x + i * 0.28;
              const b = w.createBody({ type: 'static', position: Vec2(px, lv.heightAt(px) - 0.05) });
              b.createFixture(pl.Box(0.05, o.h / 2, Vec2(0, o.h / 2), 0), { friction: 0.6, userData: Object.assign({}, ud) });
              this.staticObs.push({ body: b, o });
            }
            break;
          }
          case 'tijolos': {
            for (let r = 0; r < o.rows; r++) for (let c = 0; c < o.cols; c++) {
              const px = o.x + c * 0.52 + (r % 2) * 0.12;
              const b = w.createBody({ type: 'dynamic', position: Vec2(px, gy + 0.16 + r * 0.31) });
              b.createFixture(pl.Box(0.25, 0.15), { density: 1.3, friction: 0.8, userData: Object.assign({}, ud) });
              this.dynamicObs.push({ body: b, type: 'tijolo', w: 0.5, h: 0.3 });
            }
            break;
          }
          case 'barril': {
            for (let i = 0; i < o.count; i++) {
              const px = o.x + i * 0.7;
              const b = w.createBody({ type: 'dynamic', position: Vec2(px, lv.heightAt(px) + 0.44) });
              b.createFixture(pl.Box(0.3, 0.42), { density: 0.7, friction: 0.7, userData: Object.assign({}, ud, { explosive: true }) });
              this.dynamicObs.push({ body: b, type: 'barril', w: 0.6, h: 0.84 });
            }
            break;
          }
          case 'canhao': {
            const b = w.createBody({ type: 'static', position: Vec2(o.x, gy - 0.05) });
            const cud = Object.assign({}, ud, { aim: Math.PI * 0.75 });
            b.createFixture(pl.Box(0.5, 0.4, Vec2(0, 0.4), 0), { friction: 0.7, userData: cud });
            this.staticObs.push({ body: b, o });
            this.cannons.push({ body: b, o, ud: cud, cd: 1 });
            break;
          }
          case 'botijao': {
            const b = w.createBody({ type: 'dynamic', position: Vec2(o.x, gy + 0.36) });
            b.createFixture(pl.Box(0.22, 0.34), { density: 0.9, friction: 0.7, userData: Object.assign({}, ud, { explosive: true }) });
            this.dynamicObs.push({ body: b, type: 'botijao', w: 0.44, h: 0.68 });
            break;
          }
        }
      }
    }

    // ---------- obstáculos aéreos ----------
    _buildAir() {
      const w = this.world;
      for (const o of this.level.air || []) {
        const add = (type, x, y, shape, extra) => {
          const b = w.createBody({ type: 'kinematic', position: Vec2(x, y) });
          const a = Object.assign({ body: b, type, o, y0: y, ph: Math.random() * 6.28, dead: false }, extra || {});
          b.createFixture(shape, { isSensor: true, userData: { kind: 'air', type, ref: a } });
          this.airObs.push(a);
          return a;
        };
        switch (o.type) {
          case 'balao':
            for (let i = 0; i < o.count; i++) add('balao', o.x + i * 0.85, o.y + (i % 2) * 0.7, pl.Circle(0.4), { cor: i % 4 });
            break;
          case 'urubu':
            for (let i = 0; i < o.count; i++) add('urubu', o.x + i * 1.4, o.y + ((i % 3) - 1) * 0.8, pl.Circle(0.34));
            break;
          case 'drone':
            add('drone', o.x, o.y + o.range / 2, pl.Box(0.55, 0.2));
            break;
          case 'viga': {
            const b = w.createBody({ type: 'static', position: Vec2(o.x, o.y + 0.2) });
            b.createFixture(pl.Box(o.len / 2, 0.2), { friction: 0.6, userData: { kind: 'obstacle', type: 'viga', o, hp: Infinity } });
            this.staticObs.push({ body: b, o });
            break;
          }
          case 'fio':
            this.wires.push({ o, cd: 0 });
            break;
        }
      }
    }

    wireY(o, x) { const u = (x - o.x0) / o.len; return o.yA + (o.yB - o.yA) * u - o.sag * 4 * u * (1 - u); }

    // movimento dos aéreos e choque dos fios (antes do passo da física)
    _air(dt) {
      const ch = this.chassis, cp = ch.getPosition(), t = this.t;
      this.zapT = Math.max(0, this.zapT - dt);
      for (const a of this.airObs) {
        if (a.dead) continue;
        const b = a.body, o = a.o;
        if (a.type === 'balao') b.setLinearVelocity(Vec2(0, Math.cos(t * 1.3 + a.ph) * 0.35));
        else if (a.type === 'urubu') {
          if (!a.go && cp.x > o.x - 30) a.go = true;
          b.setLinearVelocity(a.go ? Vec2(-o.speed, Math.cos(t * 3 + a.ph) * 1.1) : Vec2(0, Math.cos(t * 2 + a.ph) * 0.3));
          if (b.getPosition().x < cp.x - 45) { a.dead = true; this.world.destroyBody(b); }
        } else if (a.type === 'drone') {
          b.setLinearVelocity(Vec2(Math.cos(t * 0.7 + o.ph) * 0.6, o.range * 0.5 * o.speed * Math.cos(t * o.speed + o.ph)));
        } else if (a.type === 'missil') {
          a.life -= dt;
          const q = b.getPosition(), c = this.level.ceilAt(q.x);
          if (a.life <= 0 || q.y < this.level.heightAt(q.x) + 0.1 || (c !== null && q.y > c)) this._airHits.push({ a, blk: null });
        }
        if (a.type === 'urubu' && !a.dead) { const q = b.getPosition(), c = this.level.ceilAt(q.x); if (c !== null && q.y > c - 0.3) { a.dead = true; this.world.destroyBody(b); } }
      }
      // canhões de rojão: atiram em quem está alto (pulando ou voando)
      const alt = cp.y - this.level.heightAt(cp.x);
      for (const cn of this.cannons) {
        if (cn.ud.hp <= 0) continue;
        cn.cd = Math.max(0, cn.cd - dt);
        const bp = cn.body.getPosition(), mx = bp.x, my = bp.y + 1.0;
        const dx = cp.x - mx, dy = cp.y - my, d = Math.hypot(dx, dy);
        if (d > 3) cn.ud.aim = Math.atan2(dy, dx);
        if (cn.cd > 0 || this.state !== 'running' || alt < 2.6 || d > cn.o.range || d < 3) continue;
        const cv = ch.getLinearVelocity(), lead = (d / cn.o.speed) * 0.6;
        const tx = cp.x + cv.x * lead - mx, ty = cp.y + cv.y * lead - my, n = Math.hypot(tx, ty) || 1;
        const b = this.world.createBody({ type: 'kinematic', position: Vec2(mx + tx / n * 0.7, my + ty / n * 0.7) });
        b.setLinearVelocity(Vec2(tx / n * cn.o.speed, ty / n * cn.o.speed));
        const a = { body: b, type: 'missil', o: cn.o, life: 4, dead: false, ang: Math.atan2(ty, tx) };
        b.createFixture(pl.Circle(0.22), { isSensor: true, userData: { kind: 'air', type: 'missil', ref: a } });
        this.airObs.push(a);
        cn.ud.aim = a.ang;
        cn.cd = cn.o.reload;
        this.events.push({ type: 'fire', x: mx, y: my });
      }
      // rajadas de vento: empurram pra baixo e pra trás quem está no ar
      this.windOn = false;
      if (this.airT > 0.15) for (const wd of this.level.winds || []) {
        if (cp.x < wd.x0 || cp.x > wd.x1) continue;
        this.windOn = true;
        ch.applyForceToCenter(Vec2(-wd.back * this.totalMass, this.grav * wd.down * this.totalMass), true);
      }
      this.airObs = this.airObs.filter(a => !a.dead);
      // fios: qualquer peça do carro que encostar leva choque
      for (const wr of this.wires) {
        wr.cd = Math.max(0, wr.cd - dt);
        const o = wr.o;
        if (wr.cd > 0 || cp.x < o.x0 - 8 || cp.x > o.x1 + 8 || this.state !== 'running') continue;
        let alvo = null;
        for (const blk of this.blocks.concat(this.wheels)) {
          if (!blk.alive || !blk.attached) continue;
          const p = blk.cat === 'rodas' ? blk.body.getPosition() : ch.getWorldPoint(Vec2(blk.x, blk.y));
          if (p.x < o.x0 || p.x > o.x1) continue;
          const r = blk.cat === 'rodas' ? blk.radius : GR.CELL / 2;
          if (Math.abs(p.y - this.wireY(o, p.x)) < r + 0.06) { alvo = { blk, p }; break; }
        }
        if (!alvo) continue;
        wr.cd = 0.6;
        this.zapT = 1.4;
        this.events.push({ type: 'zap', x: alvo.p.x, y: this.wireY(o, alvo.p.x) });
        this.damage(alvo.blk, o.dmg, alvo.p.x, alvo.p.y, 'fio');
        const v = ch.getLinearVelocity();
        ch.setLinearVelocity(Vec2(v.x * 0.6, v.y * 0.6));
      }
    }

    // o carro encostou num balão, urubu ou drone (depois do passo da física)
    _processAir() {
      const hits = this._airHits; this._airHits = [];
      const ch = this.chassis;
      for (const { a, blk } of hits) {
        if (a.dead) continue;
        a.dead = true;
        const p = a.body.getPosition(), px = p.x, py = p.y;
        const av = a.body.getLinearVelocity(), cv = ch.getLinearVelocity();
        this.world.destroyBody(a.body);
        if (a.type === 'balao') { this.events.push({ type: 'pop', x: px, y: py, cor: a.cor }); this.explode(px, py, a.o.power, a.o.radius); }
        else if (a.type === 'drone' || a.type === 'missil') this.explode(px, py, a.o.power, a.o.radius);
        else if (a.type === 'urubu') {
          const rel = Math.hypot(cv.x - av.x, cv.y - av.y);
          const m = speedMult(rel);
          this.events.push({ type: 'feathers', x: px, y: py });
          if (blk && blk.alive && blk.attached) this.damage(blk, (5 + 9 * (a.o.t || 0)) * m, px, py, 'urubu');
          ch.setLinearVelocity(Vec2(cv.x * 0.85, cv.y));
        }
      }
      this.airObs = this.airObs.filter(a => !a.dead);
    }

    _buildCar() {
      const car = this.car, w = this.world, d = this.stats.design, CELL = GR.CELL;
      this.blocks = [];
      this.wheels = [];
      // altura inicial: a parte mais baixa do carro fica um pouco acima do chão
      let minY = 0, halfW = 0;
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        const cp = GR.cellPart(car.cells[r][c]);
        if (!cp) continue;
        const pos = GR.cellPos(car, c, r);
        const low = cp.cat === 'rodas' ? pos.y - cp.part.radius : pos.y - CELL / 2;
        minY = Math.min(minY, low);
        halfW = Math.max(halfW, Math.abs(pos.x) + CELL / 2);
      }
      this.halfW = halfW;
      const startY = this.level.heightAt(0) - minY + 0.35;
      const chassis = w.createBody({ type: 'dynamic', position: Vec2(0, startY), angularDamping: 0.15 });
      this.chassis = chassis;
      const hs = CELL / 2 * 0.98;
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        const cp = GR.cellPart(car.cells[r][c]);
        if (!cp || cp.cat === 'rodas') continue;
        const pos = GR.cellPos(car, c, r);
        const blk = { c, r, cat: cp.cat, part: cp.part, code: car.cells[r][c], x: pos.x, y: pos.y,
          hp: cp.part.hp, maxHp: cp.part.hp, alive: true, attached: true,
          prot: Math.min(0.6, (cp.part.prot || 0) + d.prot),
          gamb: gambOf(cp.cat, cp.part), loose: 0, metal: GAMB.metal.indexOf(cp.part.style) >= 0 || cp.cat === 'motor', sparkT: 0 };
        blk.fixture = chassis.createFixture(pl.Box(hs, hs, Vec2(pos.x, pos.y), 0), {
          density: cp.part.mass / (CELL * CELL), friction: 0.5, filterGroupIndex: -1, userData: { kind: 'car', block: blk }
        });
        this.blocks.push(blk);
      }
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        const cp = GR.cellPart(car.cells[r][c]);
        if (!cp || cp.cat !== 'rodas') continue;
        const p = cp.part, pos = GR.cellPos(car, c, r);
        const wpos = Vec2(pos.x, startY + pos.y);
        const body = w.createBody({ type: 'dynamic', position: wpos, angularDamping: 0.4 });
        const wh = { c, r, cat: 'rodas', part: p, x: pos.x, y: pos.y, radius: p.radius, body,
          hp: p.hp, maxHp: p.hp, alive: true, attached: true, touching: false,
          prot: Math.min(0.6, (p.prot || 0) + d.prot), grip: p.grip * (1 + d.grip),
          gamb: gambOf('rodas', p), loose: 0 };
        wh.fixture = body.createFixture(pl.Circle(p.radius), {
          density: p.mass / (Math.PI * p.radius * p.radius), friction: wh.grip, restitution: 0.05,
          filterGroupIndex: -1, userData: { kind: 'car', block: wh }
        });
        wh.joint = w.createJoint(pl.WheelJoint({
          motorSpeed: 0, maxMotorTorque: 0, enableMotor: true, frequencyHz: p.susp, dampingRatio: p.damp
        }, chassis, body, wpos, Vec2(0, 1)));
        this.wheels.push(wh);
      }
      this._recount();
      // área frontal (para o arrasto): altura ocupada pelas peças x largura assumida
      let y0 = 1e9, y1 = -1e9;
      for (const b of this.blocks) { y0 = Math.min(y0, b.y - CELL / 2); y1 = Math.max(y1, b.y + CELL / 2); }
      for (const wh of this.wheels) { y0 = Math.min(y0, wh.y - wh.radius); y1 = Math.max(y1, wh.y + wh.radius); }
      this.frontArea = Math.max(0.3, (y1 - y0) * PHYS.trackWidth);
      const scene = this.level.def.scene;
      this.airRho = AIR[scene] !== undefined ? AIR[scene] : PHYS.airDensity;
    }

    // Mola e amortecedor de cada roda: rigidez fixa (N/m) vinda da peça, então a
    // carga real (peso e posição das peças) decide quanto o carro afunda.
    _setupSuspension() {
      const mc = this.chassis.getMass();
      const n = Math.max(1, this.liveWheels.length);
      // carga por roda pelo centro de gravidade (regra da alavanca entre as rodas)
      const com = this.chassis.getLocalCenter();
      const xs = this.liveWheels.map(w => w.x);
      const xmin = Math.min(...xs), xmax = Math.max(...xs), span = xmax - xmin;
      const total = this.totalMass;
      for (const wh of this.liveWheels) {
        const p = wh.part, mw = wh.body.getMass();
        let share = 1 / n;
        if (n >= 2 && span > 0.1) {
          // distribui entre os eixos da frente e de trás conforme a distância ao centro de gravidade
          const t = Math.max(0, Math.min(1, (com.x - xmin) / span));
          const nearFront = (wh.x - xmin) / span;
          share = (nearFront * t + (1 - nearFront) * (1 - t)) / (n / 2);
          share = Math.max(0.15 / n, share);
        }
        const loadKg = Math.max(10, total * KG * share);
        const fBody = p.susp * PHYS.suspBodyFreq;
        const refM = PHYS.suspRefLoadKg / KG;
        const k = refM * Math.pow(2 * Math.PI * fBody, 2);              // rigidez (unidades do jogo)
        const c = 2 * p.damp * PHYS.suspDamp * Math.sqrt(k * refM);      // amortecimento
        const mEff = 1 / (1 / mc + 1 / mw);
        let hz = Math.sqrt(k / mEff) / (2 * Math.PI);
        hz = Math.min(PHYS.suspMaxHz, hz);
        const kk = mEff * Math.pow(2 * Math.PI * hz, 2);
        wh.suspK = kk; wh.suspC = c; wh.loadKg = loadKg;
        wh.joint.setSpringFrequencyHz(hz);
        wh.joint.setSpringDampingRatio(Math.min(PHYS.suspMaxDampRatio, c / (2 * Math.sqrt(kk * mEff))));
      }
    }

    // batentes: a suspensão não passa do curso; quando chega no fim, a borracha segura
    _bumpStops() {
      const ch = this.chassis;
      for (const wh of this.liveWheels) {
        const j = wh.joint;
        const t = j.getJointTranslation();
        wh.suspT = t;
        let over = 0;
        if (t > PHYS.suspTravelUp) over = t - PHYS.suspTravelUp;
        else if (t < -PHYS.suspTravelDown) over = t + PHYS.suspTravelDown;
        wh.bottomed = over > 0.005;
        if (!over) continue;
        const axis = ch.getWorldVector(Vec2(0, 1));
        const wp = wh.body.getPosition();
        const vRel = Vec2.sub(wh.body.getLinearVelocity(), ch.getLinearVelocityFromWorldPoint(wp));
        const vAx = vRel.x * axis.x + vRel.y * axis.y;
        // rigidez limitada pelo passo da simulação (60 por segundo) para não tremer
        const mEff = 1 / (1 / ch.getMass() + 1 / wh.body.getMass()), dt = 1 / 60;
        const k = Math.min((wh.suspK || 1) * PHYS.bumpStopK, 0.5 * mEff / (dt * dt));
        const c = Math.min(PHYS.bumpStopDamp * 2 * Math.sqrt(k * mEff), 0.8 * mEff / dt);
        const f = -(k * over) - c * vAx * (Math.sign(vAx) === Math.sign(over) ? 1 : 0.2);
        const F = Vec2(axis.x * f, axis.y * f);
        wh.body.applyForce(F, wp, true);
        ch.applyForce(Vec2(-F.x, -F.y), wp, true);
      }
    }

    // velocidade das rodas -> marcha, giro do motor e multiplicação de torque
    static gearbox(frac) {
      const G = PHYS.gears;
      let i = 0;
      while (i < G.length - 1 && frac > G[i][0]) i++;
      const lo = i ? G[i - 1][0] : 0, hi = G[i][0];
      const u = Math.max(0, (frac - lo) / (hi - lo));
      const rpm = i === 0 ? Math.max(0.15, u) : PHYS.gearRpmLow + (1 - PHYS.gearRpmLow) * u;
      return { gear: i + 1, rpm, mult: G[i][1] * Race.torqueAt(frac > 1 ? frac : rpm) };
    }

    // giro do motor (0..1+ do giro máximo) -> fração do torque
    static torqueAt(frac) {
      const c = PHYS.torqueCurve;
      if (frac <= c[0][0]) return c[0][1];
      for (let i = 1; i < c.length; i++) {
        if (frac <= c[i][0]) { const a = c[i - 1], b = c[i]; return a[1] + (b[1] - a[1]) * (frac - a[0]) / (b[0] - a[0]); }
      }
      return 0;
    }

    // piso embaixo de um ponto
    surfaceAt(x) {
      for (const z of this.zones) if (z.type === 'lama' && !z.dead && x >= z.x0 && x <= z.x1) return 'lama';
      return this.level.surfaceAt ? this.level.surfaceAt(x) : 'terra';
    }

    // massa total presa ao carro e peças que ainda funcionam
    _recount() {
      this.totalMass = this.chassis.getMass();
      for (const wh of this.wheels) if (wh.attached) this.totalMass += wh.body.getMass();
      this.engines = this.blocks.filter(b => b.alive && b.attached && b.cat === 'motor');
      this.pilot = this.blocks.find(b => b.cat === 'piloto');
      this.liveWheels = this.wheels.filter(w => w.alive && w.attached);
      if (this.liveWheels.length && this.chassis && PHYS.realSuspension) this._setupSuspension();
      // acessórios que continuam presos e inteiros
      const ab = { jump: 0, thrust: 0, fuel: 0, lift: 0, fuelExtra: 0, stab: 0, magnet: 0, boost: 0, airbag: 0 };
      for (const b of this.blocks) {
        if (!b.alive || !b.attached || b.cat !== 'acessorios') continue;
        const p = b.part;
        if (p.jump) ab.jump = Math.max(ab.jump, p.jump);
        if (p.thrust) { ab.thrust += p.thrust; ab.fuel += p.fuel; }
        if (p.lift) ab.lift += p.lift;
        if (p.fuelExtra) ab.fuelExtra += p.fuelExtra;
        if (p.stab) ab.stab += p.stab;
        if (p.magnet) ab.magnet = Math.max(ab.magnet, p.magnet);
        if (p.boost) ab.boost += p.boost;
        if (p.airbag) ab.airbag = Math.max(ab.airbag, p.airbag);
      }
      ab.thrust = Math.min(ab.thrust, 24); ab.lift = Math.min(ab.lift, 4);
      if (ab.thrust) ab.fuel += ab.fuelExtra; else ab.fuel = 0;
      ab.stab = Math.min(ab.stab, 1.5); ab.boost = Math.min(ab.boost, 0.4);
      ab.canFly = ab.thrust > 0 && ab.lift > 0;
      this.abil = ab;
      if (this.fuel === undefined) this.fuel = ab.fuel;
      this.fuel = Math.min(this.fuel, ab.fuel);
    }

    // integridade geral (0..1) para o painel
    get integrity() {
      let hp = 0, max = 0;
      for (const b of this.blocks) { max += b.maxHp; if (b.alive && b.attached) hp += b.hp; }
      for (const w of this.wheels) { max += w.maxHp; if (w.alive && w.attached) hp += w.hp; }
      return max ? hp / max : 0;
    }

    _hookContacts() {
      const self = this;
      this._hits = new Map();
      this._obsHits = new Map();
      this._approach = new Map();
      // antes de resolver a batida: guarda a velocidade com que as peças se aproximam
      this.world.on('pre-solve', function (contact) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        if ((ua.kind === 'car') === (ub.kind === 'car')) return;
        const wm = contact.getWorldManifold(null);
        if (!wm || !wm.points || !wm.points[0]) return;
        const p = wm.points[0], n = wm.normal;
        const va = fa.getBody().getLinearVelocityFromWorldPoint(p), vb = fb.getBody().getLinearVelocityFromWorldPoint(p);
        const vn = (va.x - vb.x) * n.x + (va.y - vb.y) * n.y;
        if (vn > (self._approach.get(contact) || 0)) self._approach.set(contact, vn);
      });
      this.world.on('post-solve', function (contact, impulse) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        let car, other, carFix;
        if (ua.kind === 'car' && ub.kind !== 'car') { car = ua; other = ub; carFix = fa; }
        else if (ub.kind === 'car' && ua.kind !== 'car') { car = ub; other = ua; carFix = fb; }
        else return;
        const blk = car.block;
        if (!blk || !blk.alive || !blk.attached) return;
        const ni = impulse.normalImpulses;
        let imp = 0;
        for (let i = 0; i < ni.length; i++) imp = Math.max(imp, ni[i]);
        const vImp = self._approach.get(contact) || 0;
        const mult = speedMult(vImp);
        if (other.kind === 'obstacle' && other.hp < Infinity) {
          const od = imp * TUNE.smashK * mult;
          const ob = self._obsHits.get(other);
          if (!ob || od > ob.d) self._obsHits.set(other, { d: od, fix: carFix === fa ? fb : fa });
        }
        if (other.kind === 'debris') return;
        // faísca: peça de metal (não a roda) raspando no chão ou num obstáculo
        if (blk.cat !== 'rodas' && blk.metal && self.t - blk.sparkT > GAMB.sparkEvery) {
          const wm0 = contact.getWorldManifold(null);
          const p0 = wm0 && wm0.points && wm0.points[0];
          if (p0) {
            const vb = carFix.getBody().getLinearVelocityFromWorldPoint(p0);
            if (Math.hypot(vb.x, vb.y) > GAMB.sparkSpeed) { blk.sparkT = self.t; self.events.push({ type: 'spark', x: p0.x, y: p0.y, n: 4 }); }
          }
        }
        const mass = blk.cat === 'rodas' ? blk.body.getMass() * 3 : self.totalMass;
        const dv = imp / mass;
        const prev = self._hits.get(blk);
        if (!prev || dv > prev.dv) {
          const wm = contact.getWorldManifold(null);
          const p = wm && wm.points && wm.points[0] ? wm.points[0] : carFix.getBody().getPosition();
          self._hits.set(blk, { dv, mult, v: vImp, x: p.x, y: p.y, other: other.type || other.kind });
        }
      });
      this.world.on('begin-contact', function (contact) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        const nails = ua.type === 'pregos' ? ua : ub.type === 'pregos' ? ub : null;
        const car = ua.kind === 'car' ? ua : ub.kind === 'car' ? ub : null;
        const air = ua.kind === 'air' ? ua : ub.kind === 'air' ? ub : null;
        if (air && car && car.block && car.block.attached) self._airHits.push({ a: air.ref, blk: car.block });
      });
    }

    setInput(gas, brake, jump, turbo) {
      this.input.gas = gas; this.input.brake = brake; this.input.jump = !!jump; this.input.turbo = !!turbo;
    }

    // ---------- gambiarras: afrouxar, vibrar e cair ----------
    _gambiarras(dt, gas) {
      if (this.state !== 'running') return;
      let dvMax = 0;
      for (const [blk, h] of this._hits) {
        if (!blk.alive || !blk.attached || !blk.gamb) continue;
        const dv = h.dv * (h.mult || 1);
        if (blk.cat !== 'rodas') dvMax = Math.max(dvMax, dv);
        // pancada afrouxa a peça que bateu (rodas aguentam mais)
        const thr = blk.cat === 'rodas' ? GAMB.impactThr * 2.5 : GAMB.impactThr;
        if (dv > thr) this._loosen(blk, (dv - thr) * GAMB.impactLoosen * blk.gamb);
        // peça já frouxa + pancada forte = cai
        if (blk.loose >= GAMB.fallMinLoose && dv > GAMB.fallImpact * (2 - blk.loose) * (blk.cat === 'rodas' ? 1.4 : 1)) this._dropPart(blk);
      }
      const all = this._allParts || (this._allParts = this.blocks.concat(this.wheels));
      // pancada forte sacode o carro inteiro
      if (dvMax > GAMB.shakeThr) {
        for (const b of all) {
          if (!b.alive || !b.attached || !b.gamb) continue;
          this._loosen(b, (dvMax - GAMB.shakeThr) * GAMB.shakeLoosen * b.gamb);
          if (b.loose >= GAMB.fallMinLoose && dvMax > GAMB.fallImpact * 1.3 * (2 - b.loose) && b.cat !== 'rodas') this._dropPart(b);
        }
      }
      // vibração do motor: quanto mais giro, mais tudo chacoalha
      const rpm = gas ? Math.min(1.2, this.engineRpm || 0) : 0.15;
      const vibr = this.engines.length ? rpm : 0;
      for (const b of all) {
        if (!b.alive || !b.attached || !b.gamb) { b.vib = 0; continue; }
        if (gas && b.loose < GAMB.vibMaxLoose) this._loosen(b, GAMB.vibLoosen * b.gamb * vibr * vibr * dt);
        // amplitude do tremor para o desenho (0..1)
        b.vib = Math.min(1, b.gamb * 0.25 + b.loose * 0.8) * (0.3 + 0.7 * vibr);
        // peça de metal frouxa batendo: faísca de vez em quando
        if (b.metal && b.loose > 0.5 && gas && Math.random() < b.loose * vibr * dt * 3) {
          const wp = this.chassis.getWorldPoint(Vec2(b.x, b.y - GR.CELL / 2));
          this.events.push({ type: 'spark', x: wp.x, y: wp.y, n: 2 });
        }
      }
    }

    _loosen(b, amount) {
      if (amount <= 0) return;
      const antes = b.loose;
      b.loose = Math.min(1, b.loose + amount);
      if (antes < GAMB.looseWarn && b.loose >= GAMB.looseWarn) {
        const wp = b.cat === 'rodas' ? b.body.getPosition() : this.chassis.getWorldPoint(Vec2(b.x, b.y));
        this.events.push({ type: 'loose', part: b.cat, label: LABEL[b.cat], x: wp.x, y: wp.y });
      }
    }

    // a peça frouxa cai inteira (não quebra): vira pedaço solto na pista
    _dropPart(b) {
      if (!b.alive || !b.attached || b.cat === 'piloto') return;
      // o último motor e as duas últimas rodas ficam: cair não pode acabar a corrida sozinho
      if (b.cat === 'motor' && this.engines.length <= 1) return;
      if (b.cat === 'rodas' && this.liveWheels.length <= 2) return;
      if (b.cat !== 'rodas') {
        // só cai peça da ponta (presa por no máximo 2 vizinhas); as do meio ficam travadas
        const viz = this.blocks.filter(o => o !== b && o.alive && o.attached && Math.abs(o.c - b.c) + Math.abs(o.r - b.r) === 1).length;
        if (viz > 2) return;
      }
      const ch = this.chassis;
      const wp = b.cat === 'rodas' ? b.body.getPosition() : ch.getWorldPoint(Vec2(b.x, b.y));
      this.events.push({ type: 'fell', part: b.cat, label: LABEL[b.cat], x: wp.x, y: wp.y });
      if (b.cat === 'rodas') {
        if (b.joint) { this.world.destroyJoint(b.joint); b.joint = null; }
        b.attached = false;
        b.fixture.setUserData({ kind: 'debris' });
        const v = b.body.getLinearVelocity();
        b.body.setLinearVelocity(Vec2(v.x * 0.8, v.y + 2));
      } else {
        const body = this.world.createBody({ type: 'dynamic', position: ch.getPosition(), angle: ch.getAngle(),
          linearVelocity: ch.getLinearVelocity(), angularVelocity: ch.getAngularVelocity() + (Math.random() - 0.5) * 6 });
        ch.destroyFixture(b.fixture);
        const hs = GR.CELL / 2 * 0.98;
        b.fixture = body.createFixture(pl.Box(hs, hs, Vec2(b.x, b.y), 0), {
          density: b.part.mass / (GR.CELL * GR.CELL), friction: 0.5, userData: { kind: 'debris' }
        });
        b.attached = false;
        body.applyLinearImpulse(Vec2(-0.5 * body.getMass(), 2 * body.getMass()), body.getWorldPoint(Vec2(b.x, b.y)), true);
        this.debris.push({ body, blocks: [b] });
        this._detachLoose();
      }
      this._recount();
      this._checkAlive();
    }

    // ---------- explosões ----------
    explode(x, y, power, radius) {
      this.events.push({ type: 'explode', x, y, radius });
      const empurra = (body) => {
        const p = body.getPosition();
        const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
        if (d > radius) return;
        const f = (1 - d / radius) * power * body.getMass();
        const n = Math.max(0.3, d);
        body.applyLinearImpulse(Vec2(dx / n * f * 0.8, (dy / n + 0.8) * f * 0.8), p, true);
      };
      empurra(this.chassis);
      for (const wh of this.wheels) empurra(wh.body);
      for (const d of this.debris) empurra(d.body);
      for (const d of this.dynamicObs) empurra(d.body);
      // dano nos blocos do carro perto da explosão
      for (const b of this.blocks.concat(this.wheels)) {
        if (!b.alive || !b.attached) continue;
        const wp = b.cat === 'rodas' ? b.body.getPosition() : this.chassis.getWorldPoint(Vec2(b.x, b.y));
        const d = Math.hypot(wp.x - x, wp.y - y);
        if (d < radius) this.damage(b, power * 2.4 * (1 - d / radius), wp.x, wp.y, 'explosão');
      }
      // balões e drones por perto também estouram
      for (const a of this.airObs) {
        if (a.dead || a.type === 'urubu') continue;
        const p = a.body.getPosition();
        if (Math.hypot(p.x - x, p.y - y) < radius * 0.8) this._airHits.push({ a, blk: null });
      }
      // reação em cadeia: outros explosivos por perto
      for (const d of this.dynamicObs) {
        const ud = d.body.getFixtureList().getUserData();
        if (!ud.explosive || ud.hp <= 0) continue;
        const p = d.body.getPosition();
        if (Math.hypot(p.x - x, p.y - y) < radius * 0.8) { ud.hp = 0; this.explosions.push({ body: d.body, ud, delay: 0.15 }); }
      }
    }

    _detonate(body, ud) {
      const p = body.getPosition();
      const o = ud.o || {};
      this.world.destroyBody(body);
      this.dynamicObs = this.dynamicObs.filter(d => d.body !== body);
      this.explode(p.x, p.y, o.power || 10, o.radius || 3);
    }

    // ---------- zonas no chão ----------
    _zones(dt) {
      const lv = this.level, ch = this.chassis;
      for (const wh of this.liveWheels) {
        wh.surface = this.surfaceAt(wh.body.getPosition().x);
        wh.zoneGrip = PHYS.surfaces[wh.surface].grip;
      }
      for (const z of this.zones) {
        if (z.dead) continue;
        z.cd = Math.max(0, z.cd - dt);
        let any = false;
        for (const wh of this.liveWheels) {
          const p = wh.body.getPosition();
          const dentro = p.x >= z.x0 && p.x <= z.x1 && p.y - wh.radius < lv.heightAt(p.x) + 0.4;
          if (!dentro) { z.inside.delete(wh); continue; }
          any = true;
          const entrou = !z.inside.has(wh);
          z.inside.add(wh);
          switch (z.type) {
            case 'oleo': wh.zoneGrip = Math.min(wh.zoneGrip, 0.18); break;
            case 'areia': wh.zoneGrip = Math.min(wh.zoneGrip, 0.6); break;
            case 'pregos': if (entrou) this.damage(wh, TUNE.nailDamage * (1 + (z.o.t || 0)), p.x, p.y, 'pregos'); break;
            case 'arame':
              z.tick -= dt;
              if (z.tick <= 0) { this.damage(wh, 4 + 5 * (z.o.t || 0), p.x, p.y, 'arame'); }
              break;
            case 'mina':
              if (!z.dead) { z.dead = true; this.explode(z.o.x, lv.heightAt(z.o.x) + 0.1, z.o.power, z.o.radius); }
              break;
            case 'mola':
              if (entrou && z.cd <= 0) {
                z.cd = 1;
                const up = z.o.power;
                for (const b of [ch].concat(this.liveWheels.map(w => w.body))) { const v = b.getLinearVelocity(); b.setLinearVelocity(Vec2(v.x, Math.max(v.y, up))); }
                this.events.push({ type: 'bounce', x: z.o.x, y: lv.heightAt(z.o.x) });
              }
              break;
          }
        }
        if (z.type === 'arame' && z.tick <= 0) z.tick = 0.35;
        if (any && (z.type === 'lama' || z.type === 'areia')) {
          const v = ch.getLinearVelocity();
          ch.applyForceToCenter(Vec2(-v.x * z.o.drag * this.totalMass, 0), true);
        }
      }
      // aderência: dano da roda x zona
      for (const wh of this.liveWheels) {
        const f = (0.35 + 0.65 * (wh.hp / wh.maxHp)) * wh.zoneGrip;
        if (Math.abs((wh.curGrip || 0) - f) > 0.01) {
          wh.curGrip = f;
          wh.fixture.setFriction(wh.grip * f);
          for (let ce = wh.body.getContactList(); ce; ce = ce.next) ce.contact.resetFriction();
        }
      }
    }

    // ---------- acessórios: pulo, turbo e voo ----------
    _accessories(dt, onGround) {
      const ab = this.abil, ch = this.chassis, M = this.totalMass;
      const running = this.state === 'running';
      this.jumpCd = Math.max(0, this.jumpCd - dt);
      if (running && ab.jump && this.input.jump && !this._jumpHeld && this.jumpCd <= 0 && onGround) {
        for (const b of [ch].concat(this.liveWheels.map(w => w.body))) { const v = b.getLinearVelocity(); b.setLinearVelocity(Vec2(v.x, Math.max(v.y, 0) + ab.jump)); }
        this.jumpCd = 1.2;
        this.events.push({ type: 'jump' });
      }
      this._jumpHeld = this.input.jump;
      this.turboOn = false; this.flying = false;
      // o voo dura no máximo TUNE.maxFly segundos; só volta a valer depois de pousar
      if (onGround) { if (this.flyT > 0) this.flyLanded = (this.flyLanded || 0) + dt; if (this.flyLanded > 0.5) { this.flyT = 0; this.flyLanded = 0; } }
      else this.flyLanded = 0;
      if (running && ab.thrust && this.input.turbo && this.fuel > 0 && this.zapT <= 0) {
        const a = ch.getAngle();
        ch.applyForceToCenter(Vec2(Math.cos(a) * ab.thrust * M, Math.sin(a) * ab.thrust * M), true);
        this.fuel = Math.max(0, this.fuel - dt);
        this.turboOn = true;
        if (ab.canFly && (this.flyT || 0) < TUNE.maxFly) {
          this.flyT = (this.flyT || 0) + dt;
          // asas + foguete: sustenta o carro no ar e segura o bico levemente pra cima
          this.flying = true;
          ch.applyForceToCenter(Vec2(0, -this.grav * M * Math.min(1.06, 0.5 + ab.lift * 0.2)), true);
          const ang = Math.atan2(Math.sin(a), Math.cos(a));
          ch.applyTorque((0.12 - ang) * 8 * M - ch.getAngularVelocity() * 2 * M, true);
        }
      } else if (ab.thrust && onGround) {
        this.fuel = Math.min(ab.fuel, this.fuel + dt * 0.12); // recarrega devagar, só com as rodas no chão
      }
      // só asas: plana quando está caindo
      if (ab.lift && !this.turboOn && this.airT > 0.2) {
        const v = ch.getLinearVelocity();
        if (v.y < 0) ch.applyForceToCenter(Vec2(0, Math.min(-v.y * 2.2, 8) * M * Math.min(1, ab.lift * 0.6)), true);
      }
    }

    // dano num bloco (ou roda) do carro
    damage(blk, amount, x, y, cause, fast) {
      if (this.state !== 'running' || !blk.alive || !blk.attached) return;
      let dmg = amount * (1 - blk.prot);
      if (blk.cat === 'piloto' && this.abil && this.abil.airbag) dmg *= 1 - this.abil.airbag;
      if (dmg < 0.5) return;
      blk.hp = Math.max(0, blk.hp - dmg);
      this.events.push({ type: 'hit', part: blk.cat, label: LABEL[blk.cat], dmg: Math.round(dmg), x, y, cause, fast: !!fast });
      if (blk.cat === 'rodas') blk.curGrip = -1; // recalcula a aderência no próximo passo
      if (blk.hp <= 0) this._breakBlock(blk, x, y);
    }

    _applyWheelGrip(wh) {
      const f = 0.35 + 0.65 * (wh.hp / wh.maxHp);
      wh.fixture.setFriction(wh.grip * f);
      for (let ce = wh.body.getContactList(); ce; ce = ce.next) ce.contact.resetFriction();
    }

    // um bloco quebrou: some do carro; o que ficar solto se desprende
    _breakBlock(blk, x, y) {
      blk.alive = false;
      const wp = blk.cat === 'rodas' ? blk.body.getPosition() : this.chassis.getWorldPoint(Vec2(blk.x, blk.y));
      this.events.push({ type: 'broken', part: blk.cat, label: LABEL[blk.cat], code: blk.code || ('rodas:' + blk.part.id), x: wp.x, y: wp.y });
      if (blk.cat === 'rodas') {
        // roda estourada: solta do eixo e sai rolando
        if (blk.joint) { this.world.destroyJoint(blk.joint); blk.joint = null; }
        blk.attached = false;
        blk.fixture.setUserData({ kind: 'debris' });
      } else {
        this.chassis.destroyFixture(blk.fixture);
        blk.fixture = null;
        this._detachLoose();
      }
      this._recount();
      this._checkAlive();
    }

    // separa as partes que perderam a ligação com o banco do piloto
    _detachLoose() {
      const pilot = this.blocks.find(b => b.cat === 'piloto' && b.alive);
      const key = (c, r) => c + ',' + r;
      const live = new Map();
      for (const b of this.blocks) if (b.alive && b.attached) live.set(key(b.c, b.r), b);
      const ligado = new Set();
      if (pilot) {
        const fila = [pilot];
        ligado.add(key(pilot.c, pilot.r));
        while (fila.length) {
          const b = fila.pop();
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const k = key(b.c + dc, b.r + dr);
            if (live.has(k) && !ligado.has(k)) { ligado.add(k); fila.push(live.get(k)); }
          }
        }
      }
      const soltos = [...live.values()].filter(b => !ligado.has(key(b.c, b.r)));
      if (soltos.length) {
        // cria um corpo novo com os blocos soltos, na mesma posição e velocidade
        const ch = this.chassis;
        const body = this.world.createBody({ type: 'dynamic', position: ch.getPosition(), angle: ch.getAngle(),
          linearVelocity: ch.getLinearVelocity(), angularVelocity: ch.getAngularVelocity() });
        const hs = GR.CELL / 2 * 0.98;
        for (const b of soltos) {
          ch.destroyFixture(b.fixture);
          b.fixture = body.createFixture(pl.Box(hs, hs, Vec2(b.x, b.y), 0), {
            density: b.part.mass / (GR.CELL * GR.CELL), friction: 0.5, userData: { kind: 'debris' }
          });
          b.attached = false;
        }
        this.debris.push({ body, blocks: soltos });
        this.events.push({ type: 'detach', n: soltos.length });
      }
      // rodas que ficaram sem nada para prender
      for (const wh of this.wheels) {
        if (!wh.attached) continue;
        const preso = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dc, dr]) => ligado.has(key(wh.c + dc, wh.r + dr)));
        if (!preso) {
          if (wh.joint) { this.world.destroyJoint(wh.joint); wh.joint = null; }
          wh.attached = false;
          wh.fixture.setUserData({ kind: 'debris' });
        }
      }
    }

    _checkAlive() {
      if (this.state !== 'running') return;
      if (!this.pilot || !this.pilot.alive) this._end('lost', 'O banco do piloto foi arrancado! Ainda bem que tinha cinto.');
      else if (!this.engines.length) this._end('lost', 'Todos os motores quebraram! Fumaça pra todo lado.');
      else if (!this.liveWheels.length) this._end('lost', 'Ficou sem rodas! Agora é empurrando.');
    }

    _end(state, reason) {
      if (this.state !== 'running') return;
      this.state = state;
      this.reason = reason;
      this.events.push({ type: state });
    }

    get progress() { return Math.max(0, Math.min(1, this.maxX / this.level.finishX)); }
    get speed() { return this.chassis.getLinearVelocity().x; }

    step(dt) {
      if (this.state === 'lost') { this.world.step(dt, 8, 3); return; }
      this.t += dt;
      const s = this.stats, ch = this.chassis;
      // força dos motores que sobraram (motor danificado perde força)
      let power = 0, maxW = 0;
      for (const e of this.engines) {
        power += e.part.torque * (0.4 + 0.6 * e.hp / e.maxHp);
        maxW = Math.max(maxW, e.part.speed);
      }
      maxW *= 1 + Math.min(0.25, (this.engines.length - 1) * 0.08);
      const nW = Math.max(1, this.liveWheels.length);
      const torque = power * (1 + s.design.power + (this.abil ? this.abil.boost : 0)) * TUNE.torqueScale / nW;
      const vx = ch.getLinearVelocity().x;

      // contato das rodas com o chão
      let onGround = 0;
      for (const wh of this.liveWheels) {
        wh.touching = false;
        for (let ce = wh.body.getContactList(); ce; ce = ce.next) {
          const c = ce.contact;
          if (c.isTouching() && !c.getFixtureA().isSensor() && !c.getFixtureB().isSensor()) { wh.touching = true; break; }
        }
        if (wh.touching) onGround++;
      }
      this.airT = onGround ? 0 : this.airT + dt;

      const running = this.state === 'running';
      const gas = running && this.input.gas, brake = running && this.input.brake;
      // giro: média da rotação das rodas em relação ao giro máximo do motor
      let wsum = 0;
      for (const wh of this.liveWheels) wsum += Math.abs(wh.body.getAngularVelocity() - ch.getAngularVelocity());
      const frac = maxW > 0 ? wsum / this.liveWheels.length / maxW : 0;
      this.rpmFrac = this.rpmFrac === undefined ? frac : this.rpmFrac + (frac - this.rpmFrac) * Math.min(1, dt * 12);
      const gb = Race.gearbox(frac);
      const curve = gb.mult;
      this.gear = gb.gear; this.engineRpm = gb.rpm; // para o som e o painel
      for (const wh of this.liveWheels) {
        const j = wh.joint;
        if (gas) { j.setMotorSpeed(-maxW); j.setMaxMotorTorque(torque * (frac > 1 ? Math.max(curve, PHYS.overRevBrake) : curve)); }
        else if (brake) {
          if (vx > 0.6) { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * TUNE.brakeFactor); }
          else { j.setMotorSpeed(maxW * TUNE.reverseFactor); j.setMaxMotorTorque(torque * 0.8); }
        } else { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * PHYS.engineBrake); }
      }
      // resistência ao rolamento (depende do piso) e arrasto do ar (cresce com o quadrado da velocidade)
      const v = ch.getLinearVelocity();
      const M = this.totalMass;
      if (onGround) {
        let roll = 0;
        for (const wh of this.liveWheels) if (wh.touching) roll += PHYS.surfaces[wh.surface || 'terra'].roll;
        roll /= Math.max(1, onGround);
        const fr = roll * M * -this.grav * Math.tanh(v.x / 0.6);
        ch.applyForceToCenter(Vec2(-fr, 0), true);
      }
      const sp = Math.hypot(v.x, v.y);
      if (sp > 0.5 && this.airRho > 0) {
        const fd = 0.5 * this.airRho * PHYS.dragCd * this.frontArea * sp * sp / KG; // N -> unidades do jogo
        ch.applyForceToCenter(Vec2(-v.x / sp * fd, -v.y / sp * fd), true);
      }
      this._bumpStops();
      // ajuda leve contra empinar demais (o peso das peças continua mandando)
      const ang = Math.atan2(Math.sin(ch.getAngle()), Math.cos(ch.getAngle()));
      if (onGround && Math.abs(ang) > TUNE.wheelieAngle) {
        const ex = Math.abs(ang) - TUNE.wheelieAngle;
        ch.applyTorque(-Math.sign(ang) * ex * TUNE.wheelieAssist * this.totalMass, true);
      }
      // giroscópio: puxa o carro de volta para ficar de pé
      if (this.abil && this.abil.stab && Math.abs(ang) > 0.2) {
        ch.applyTorque((-ang * 6 - ch.getAngularVelocity() * 1.2) * this.abil.stab * this.totalMass, true);
      }
      // controle no ar: acelerar empina, freio abaixa o bico
      if (this.airT > 0.12 && (gas || brake) && !this.flying) {
        ch.applyTorque((gas ? 1 : -1) * TUNE.airTorque * this.totalMass, true);
      }
      this._zones(dt);
      this._air(dt);
      this._accessories(dt, onGround);

      this._hits = new Map();
      this._obsHits = new Map();
      this._approach = new Map();
      this._pendingNails = null;
      this.world.step(dt, 8, 3);

      // dano por impacto em cada bloco
      for (const [blk, h] of this._hits) {
        const thr = TUNE.dmgThr[blk.cat];
        if (h.dv <= thr) continue;
        let eff = h.dv;
        if (blk.lastHit && this.t - blk.lastHit.t < 0.25) {
          if (h.dv <= blk.lastHit.dv) continue;
          eff = h.dv - blk.lastHit.dv + thr;
        }
        blk.lastHit = { t: this.t, dv: h.dv };
        this.damage(blk, (eff - thr) * TUNE.dmgK[blk.cat] * h.mult, h.x, h.y, h.other, h.mult >= 1.8);
      }
      this._gambiarras(dt, gas);
      this._processAir();
      // obstáculos levando pancada
      for (const [ud, h] of this._obsHits) {
        if (h.d < TUNE.smashMin || ud.hp <= 0) continue;
        ud.hp -= h.d;
        const b = h.fix.getBody();
        const p = b.getPosition();
        if (ud.hp <= 0 && ud.explosive) { this.explosions.push({ body: b, ud, delay: 0 }); continue; }
        if (ud.hp <= 0) {
          this.events.push({ type: 'smash', obstacle: ud.type, x: p.x, y: p.y + 0.3, size: obstacleSize(h.fix) });
          this.world.destroyBody(b);
          this.dynamicObs = this.dynamicObs.filter(d => d.body !== b);
          this.staticObs = this.staticObs.filter(d => d.body !== b);
        } else this.events.push({ type: 'crack', obstacle: ud.type, x: p.x, y: p.y });
      }
      for (let i = this.explosions.length - 1; i >= 0; i--) {
        const e = this.explosions[i];
        e.delay -= dt;
        if (e.delay > 0) continue;
        this.explosions.splice(i, 1);
        if (this.dynamicObs.some(d => d.body === e.body)) this._detonate(e.body, e.ud);
      }
      if (this._pendingNails) {
        for (const wh of this._pendingNails) { const p = wh.body.getPosition(); this.damage(wh, TUNE.nailDamage, p.x, p.y, 'pregos'); }
      }

      // capotou?
      const up = Math.cos(ch.getAngle());
      if (up < -0.1 && Math.abs(vx) < 2 && this.state === 'running') {
        this.flipT += dt;
        if (this.flipT > TUNE.flipTime) this._end('lost', 'Capotou! Ficou de rodas pro ar.');
      } else this.flipT = Math.max(0, this.flipT - dt * 2);

      // progresso, moedas e chegada
      const pos = ch.getPosition();
      if (pos.x > this.maxX) this.maxX = pos.x;
      const coins = this.level.coins;
      while (this.coinIdx < coins.length && coins[this.coinIdx].x < pos.x - 7) this.coinIdx++;
      for (let i = this.coinIdx; i < coins.length && coins[i].x < pos.x + 6; i++) {
        const c = coins[i];
        if (c.taken) continue;
        const dx = c.x - pos.x, dy = c.y - pos.y;
        const ima = this.abil ? this.abil.magnet : 0;
        if (Math.abs(dx) < this.halfW + 0.4 + ima && Math.abs(dy) < 1.6 + ima) {
          c.taken = true;
          this.coins += 1;
          this.events.push({ type: 'coin', x: c.x, y: c.y });
        }
      }
      if (this.state === 'running' && pos.x >= this.level.finishX) this._end('won', 'Chegou! A gambiarra venceu!');
      if (pos.y < this.level.minY - 30) this._end('lost', 'Caiu no abismo!');
    }

    // moedas ganhas nesta corrida (com bônus do design)
    earnedCoins() { return Math.round(this.coins * 10 * this.stats.coinMult); }
  }

  GR.Race = Race;
  GR.TUNE = TUNE;
  GR.PHYS = PHYS;
  GR.GAMB = GAMB;
  GR.gambOf = gambOf;

  // Estimativa para a garagem: quanto peso vai em cada eixo e quanto a suspensão afunda parada.
  GR.suspensionEstimate = function (car, st) {
    const ws = [];
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const cp = GR.cellPart(car.cells[r][c]);
      if (cp && cp.cat === 'rodas') ws.push({ x: GR.cellPos(car, c, r).x, p: cp.part });
    }
    if (!ws.length || !st.mass) return null;
    const xmin = Math.min(...ws.map(w => w.x)), xmax = Math.max(...ws.map(w => w.x)), span = xmax - xmin;
    const t = span > 0.1 ? Math.max(0, Math.min(1, (st.com.x - xmin) / span)) : 0.5;
    const n = ws.length, refM = PHYS.suspRefLoadKg / KG;
    let sag = 0;
    for (const w of ws) {
      const near = span > 0.1 ? (w.x - xmin) / span : 0.5;
      const share = n >= 2 && span > 0.1 ? (near * t + (1 - near) * (1 - t)) / (n / 2) : 1 / n;
      const k = refM * Math.pow(2 * Math.PI * w.p.susp * PHYS.suspBodyFreq, 2);
      sag = Math.max(sag, st.mass * share * -TUNE.gravity / k);
    }
    return { front: Math.round(t * 100), rear: Math.round((1 - t) * 100), sagCm: Math.round(Math.min(sag, PHYS.suspTravelUp) * 100), bottom: sag > PHYS.suspTravelUp };
  };
})(typeof window !== 'undefined' ? window : globalThis);
