/* Gambiarra Racing - simulação física do carro, dano e regras da corrida */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const pl = G.planck;
  const Vec2 = pl.Vec2;

  // Ajustes gerais de física
  const TUNE = {
    gravity: -10,
    torqueScale: 0.22,      // torque somado dos motores -> torque físico total (dividido entre as rodas)
    brakeFactor: 1.6,
    reverseFactor: 0.55,
    airTorque: 2.2,         // controle no ar (por massa)
    dmgK: { estrutura: 9, motor: 11, rodas: 4.5, vidro: 12, piloto: 10 },
    dmgThr: { estrutura: 3.0, motor: 3.0, rodas: 7.5, vidro: 2.4, piloto: 2.6 },
    nailDamage: 14,
    smashK: 9,             // impulso -> dano no obstáculo
    smashMin: 4,
    flipTime: 3,
    wheelieAngle: 0.7,
    wheelieAssist: 4
  };
  const LABEL = { estrutura: 'Estrutura', motor: 'Motor', rodas: 'Roda', vidro: 'Vidro', piloto: 'Piloto' };

  // resistência de cada obstáculo (quebrável batendo com o carro)
  function obstacleHp(o) {
    switch (o.type) {
      case 'pedra': return 18 + o.size * 45;
      case 'barreira': return 30 + o.h * 60;
      case 'caixa': return 8;
      case 'pneus': return 18;
      case 'tambor': return 14;
      case 'tora': return 20 + o.r * 60;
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
      this.world = new pl.World({ gravity: Vec2(0, TUNE.gravity) });
      this.t = 0;
      this.input = { gas: false, brake: false };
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
      this._buildGround();
      this._buildObstacles();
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
          case 'pregos': {
            const b = w.createBody({ type: 'static', position: Vec2(o.x, gy + 0.05), angle: ang });
            b.createFixture(pl.Box(o.len / 2, 0.12), { isSensor: true, userData: ud });
            this.staticObs.push({ body: b, o });
            break;
          }
        }
      }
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
          prot: Math.min(0.6, (cp.part.prot || 0) + d.prot) };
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
          prot: Math.min(0.6, (p.prot || 0) + d.prot), grip: p.grip * (1 + d.grip) };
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
    }

    // massa total presa ao carro e peças que ainda funcionam
    _recount() {
      this.totalMass = this.chassis.getMass();
      for (const wh of this.wheels) if (wh.attached) this.totalMass += wh.body.getMass();
      this.engines = this.blocks.filter(b => b.alive && b.attached && b.cat === 'motor');
      this.pilot = this.blocks.find(b => b.cat === 'piloto');
      this.liveWheels = this.wheels.filter(w => w.alive && w.attached);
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
        if (other.kind === 'obstacle' && other.hp < Infinity) {
          const od = imp * TUNE.smashK;
          const ob = self._obsHits.get(other);
          if (!ob || od > ob.d) self._obsHits.set(other, { d: od, fix: carFix === fa ? fb : fa });
        }
        if (other.kind === 'debris') return;
        const mass = blk.cat === 'rodas' ? blk.body.getMass() * 3 : self.totalMass;
        const dv = imp / mass;
        const prev = self._hits.get(blk);
        if (!prev || dv > prev.dv) {
          const wm = contact.getWorldManifold(null);
          const p = wm && wm.points && wm.points[0] ? wm.points[0] : carFix.getBody().getPosition();
          self._hits.set(blk, { dv, x: p.x, y: p.y, other: other.type || other.kind });
        }
      });
      this.world.on('begin-contact', function (contact) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        const nails = ua.type === 'pregos' ? ua : ub.type === 'pregos' ? ub : null;
        const car = ua.kind === 'car' ? ua : ub.kind === 'car' ? ub : null;
        if (nails && car && car.block && car.block.cat === 'rodas') {
          self._pendingNails = (self._pendingNails || []).concat([car.block]);
        }
      });
    }

    setInput(gas, brake) { this.input.gas = gas; this.input.brake = brake; }

    // dano num bloco (ou roda) do carro
    damage(blk, amount, x, y, cause) {
      if (this.state !== 'running' || !blk.alive || !blk.attached) return;
      const dmg = amount * (1 - blk.prot);
      if (dmg < 0.5) return;
      blk.hp = Math.max(0, blk.hp - dmg);
      this.events.push({ type: 'hit', part: blk.cat, label: LABEL[blk.cat], dmg: Math.round(dmg), x, y, cause });
      if (blk.cat === 'rodas') this._applyWheelGrip(blk);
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
      const torque = power * (1 + s.design.power) * TUNE.torqueScale / nW;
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
      for (const wh of this.liveWheels) {
        const j = wh.joint;
        if (gas) { j.setMotorSpeed(-maxW); j.setMaxMotorTorque(torque); }
        else if (brake) {
          if (vx > 0.6) { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * TUNE.brakeFactor); }
          else { j.setMotorSpeed(maxW * TUNE.reverseFactor); j.setMaxMotorTorque(torque * 0.8); }
        } else { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * 0.04); }
      }
      // ajuda leve contra empinar demais (o peso das peças continua mandando)
      const ang = Math.atan2(Math.sin(ch.getAngle()), Math.cos(ch.getAngle()));
      if (onGround && Math.abs(ang) > TUNE.wheelieAngle) {
        const ex = Math.abs(ang) - TUNE.wheelieAngle;
        ch.applyTorque(-Math.sign(ang) * ex * TUNE.wheelieAssist * this.totalMass, true);
      }
      // controle no ar: acelerar empina, freio abaixa o bico
      if (this.airT > 0.12 && (gas || brake)) {
        ch.applyTorque((gas ? 1 : -1) * TUNE.airTorque * this.totalMass, true);
      }

      this._hits = new Map();
      this._obsHits = new Map();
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
        this.damage(blk, (eff - thr) * TUNE.dmgK[blk.cat], h.x, h.y, h.other);
      }
      // obstáculos levando pancada
      for (const [ud, h] of this._obsHits) {
        if (h.d < TUNE.smashMin || ud.hp <= 0) continue;
        ud.hp -= h.d;
        const b = h.fix.getBody();
        const p = b.getPosition();
        if (ud.hp <= 0) {
          this.events.push({ type: 'smash', obstacle: ud.type, x: p.x, y: p.y + 0.3, size: obstacleSize(h.fix) });
          this.world.destroyBody(b);
          this.dynamicObs = this.dynamicObs.filter(d => d.body !== b);
          this.staticObs = this.staticObs.filter(d => d.body !== b);
        } else this.events.push({ type: 'crack', obstacle: ud.type, x: p.x, y: p.y });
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
      while (this.coinIdx < coins.length && coins[this.coinIdx].x < pos.x - 4) this.coinIdx++;
      for (let i = this.coinIdx; i < coins.length && coins[i].x < pos.x + 3; i++) {
        const c = coins[i];
        if (c.taken) continue;
        const dx = c.x - pos.x, dy = c.y - pos.y;
        if (Math.abs(dx) < this.halfW + 0.4 && Math.abs(dy) < 1.6) {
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
})(typeof window !== 'undefined' ? window : globalThis);
