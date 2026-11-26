/* Gambiarra Racing - simulação física do carro, dano e regras da corrida */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const pl = G.planck;
  const Vec2 = pl.Vec2;

  // Ajustes gerais de física
  const TUNE = {
    gravity: -10,
    torqueScale: 0.11,      // torque do catálogo -> torque físico por roda
    brakeFactor: 1.6,
    reverseFactor: 0.55,
    airTorque: 2.2,         // controle no ar (por massa)
    dmgK: { chassi: 9, motor: 11, rodas: 4.5, vidros: 12 },
    dmgThr: { chassi: 3.2, motor: 3.0, rodas: 7.5, vidros: 2.4 },
    nailDamage: 14,
    smashK: 9,             // impulso -> dano no obstáculo
    smashMin: 4,
    flipTime: 3,
    comAboveAxle: 0.2,
    wheelieAngle: 0.55,
    wheelieAssist: 9
  };

  // Geometria do carro (em metros, y para cima). Usada pela física e pelo desenho.
  function carGeometry(stats) {
    const c = stats.chassi, r = stats.rodas, m = stats.motor;
    const hl = c.len / 2, h = c.h;
    const tierM = GR.PARTS.motor.indexOf(m);
    const mw = 0.42 + tierM * 0.05, mh = 0.24 + tierM * 0.03;
    if (c.sprite) return spriteGeometry(stats, mw, mh);
    const cabH = c.cabin;
    let cabin;
    switch (c.style) {
      case 'kombi': cabin = [[-hl * 0.85, h / 2], [hl * 0.2, h / 2], [hl * 0.12, h / 2 + cabH], [-hl * 0.8, h / 2 + cabH]]; break;
      case 'beetle': cabin = [[-hl * 0.55, h / 2], [hl * 0.25, h / 2], [hl * 0.0, h / 2 + cabH], [-hl * 0.35, h / 2 + cabH]]; break;
      case 'rolima': cabin = [[-hl * 0.6, h / 2], [hl * 0.05, h / 2], [-hl * 0.1, h / 2 + cabH], [-hl * 0.5, h / 2 + cabH]]; break;
      default: cabin = [[-hl * 0.6, h / 2], [hl * 0.2, h / 2], [hl * 0.05, h / 2 + cabH], [-hl * 0.5, h / 2 + cabH]];
    }
    const motorPos = { x: hl - mw / 2 - 0.08, y: h / 2 + mh / 2 };
    const wx = hl - Math.max(0.28, r.radius * 0.55);
    const wy = -h / 2 - 0.12;
    return { hl, h, cabin, motor: { x: motorPos.x, y: motorPos.y, w: mw, h: mh }, wheels: [{ x: -wx, y: wy }, { x: wx, y: wy }], r: r.radius };
  }

  // Geometria a partir da imagem do chassi (posições medidas em frações da imagem).
  function spriteGeometry(stats, mw, mh) {
    const c = stats.chassi, sp = c.sprite;
    const Wm = c.len * 1.12, Hm = Wm / sp.ar;
    const yc = (sp.band[0] + sp.band[1]) / 2;           // centro da faixa da carroceria
    const X = (fx) => (fx - 0.5) * Wm;
    const Y = (fy) => (yc - fy) * Hm;
    const hl = c.len / 2;
    const h = (sp.band[1] - sp.band[0]) * Hm;
    const top = Y(sp.cab[2]);
    const x0 = X(sp.cab[0]), x1 = X(sp.cab[1]);
    const inset = Math.min(0.15, (x1 - x0) * 0.12);
    const cabin = [[x0, h / 2], [x1, h / 2], [x1 - inset, Math.max(h / 2 + 0.15, top)], [x0 + inset, Math.max(h / 2 + 0.15, top)]];
    const hood = { x: X(sp.hood[0]), y: Y(sp.hood[1]) };
    let mx = hood.x;
    if (mx + mw / 2 > Wm / 2) mx = Wm / 2 - mw / 2;      // não deixa o motor sair da frente
    return {
      hl, h, cabin, r: stats.rodas.radius,
      motor: { x: mx, y: hood.y + mh / 2, w: mw, h: mh },
      wheels: sp.wheels.map(w => ({ x: X(w[0]), y: Y(w[1]) })),
      sprite: { x: -Wm / 2, top: Y(0), w: Wm, h: Hm, windows: sp.windows, paint: sp.paint }
    };
  }

  // resistência de cada obstáculo (quebrável batendo com o carro)
  function obstacleHp(o) {
    switch (o.type) {
      case 'pedra': return 25 + o.size * 55;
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

  function polyArea(pts) {
    let a = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], q = pts[(i + 1) % pts.length];
      a += p[0] * q[1] - q[0] * p[1];
    }
    return Math.abs(a) / 2;
  }

  class Race {
    constructor(levelDef, build) {
      this.level = GR.makeLevel(levelDef);
      this.stats = GR.computeStats(build);
      this.geo = carGeometry(this.stats);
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
      this.hp = Object.assign({}, this.stats.hp);
      this.maxHp = Object.assign({}, this.stats.hp);
      this.lastHit = {};
      this.dynamicObs = [];
      this.staticObs = [];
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
      const s = this.stats, g = this.geo, w = this.world;
      const startY = this.level.heightAt(0) + g.r + 0.9;
      const chassis = w.createBody({ type: 'dynamic', position: Vec2(0, startY), angularDamping: 0.15 });
      const baseArea = g.hl * 2 * g.h;
      chassis.createFixture(pl.Box(g.hl, g.h / 2), {
        density: s.chassi.mass / baseArea, friction: 0.5, filterGroupIndex: -1, userData: { kind: 'car', part: 'chassi' }
      });
      const cabArea = polyArea(g.cabin);
      chassis.createFixture(pl.Polygon(g.cabin.map(p => Vec2(p[0], p[1]))), {
        density: Math.max(0.02, s.vidros.mass) / cabArea, friction: 0.4, filterGroupIndex: -1, userData: { kind: 'car', part: 'vidros' }
      });
      const mg = g.motor;
      chassis.createFixture(pl.Box(mg.w / 2, mg.h / 2, Vec2(mg.x, mg.y), 0), {
        density: s.motor.mass / (mg.w * mg.h), friction: 0.4, filterGroupIndex: -1, userData: { kind: 'car', part: 'motor' }
      });
      // centro de gravidade baixo (perto dos eixos) para o carro não capotar à toa
      const md = { mass: 0, center: Vec2(0, 0), I: 0 };
      chassis.getMassData(md);
      const axleY = Math.max(g.wheels[0].y, g.wheels[1].y);
      const cy = Math.min(md.center.y, axleY + TUNE.comAboveAxle);
      if (cy < md.center.y) {
        const Icom = md.I - md.mass * Vec2.dot(md.center, md.center);
        md.center = Vec2(md.center.x, cy);
        md.I = Icom + md.mass * Vec2.dot(md.center, md.center);
        chassis.setMassData(md);
      }
      this.chassis = chassis;

      this.wheels = [];
      this.joints = [];
      const wheelArea = Math.PI * g.r * g.r;
      for (const wp of g.wheels) {
        const pos = Vec2(wp.x, startY + wp.y);
        const wb = w.createBody({ type: 'dynamic', position: pos, angularDamping: 0.4 });
        const fx = wb.createFixture(pl.Circle(g.r), {
          density: s.rodas.mass / wheelArea, friction: s.grip, restitution: 0.05, filterGroupIndex: -1, userData: { kind: 'car', part: 'rodas' }
        });
        const j = w.createJoint(pl.WheelJoint({
          motorSpeed: 0, maxMotorTorque: 0, enableMotor: true,
          frequencyHz: s.rodas.susp, dampingRatio: s.rodas.damp
        }, chassis, wb, pos, Vec2(0, 1)));
        this.wheels.push({ body: wb, fixture: fx, touching: false });
        this.joints.push(j);
      }
      this.totalMass = chassis.getMass() + this.wheels.reduce((a, wh) => a + wh.body.getMass(), 0);
    }

    _hookContacts() {
      const self = this;
      this._hits = {};
      this._obsHits = new Map();
      this.world.on('post-solve', function (contact, impulse) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        let car, other, carFix;
        if (ua.kind === 'car' && ub.kind !== 'car') { car = ua; other = ub; carFix = fa; }
        else if (ub.kind === 'car' && ua.kind !== 'car') { car = ub; other = ua; carFix = fb; }
        else return;
        const ni = impulse.normalImpulses;
        let imp = 0;
        for (let i = 0; i < ni.length; i++) imp = Math.max(imp, ni[i]);
        const body = carFix.getBody();
        if (other.kind === 'obstacle' && other.hp < Infinity) {
          const od = imp * TUNE.smashK;
          const ob = self._obsHits.get(other);
          if (!ob || od > ob.d) self._obsHits.set(other, { d: od, fix: carFix === fa ? fb : fa });
        }
        // usa a massa total do carro para a carroceria e a massa da roda para as rodas
        const mass = car.part === 'rodas' ? body.getMass() * 3 : self.totalMass;
        const dv = imp / mass;
        const prev = self._hits[car.part];
        if (!prev || dv > prev.dv) {
          const wm = contact.getWorldManifold(null);
          const p = wm && wm.points && wm.points[0] ? wm.points[0] : body.getPosition();
          self._hits[car.part] = { dv, x: p.x, y: p.y, other: other.type || other.kind };
        }
      });
      this.world.on('begin-contact', function (contact) {
        const fa = contact.getFixtureA(), fb = contact.getFixtureB();
        const ua = fa.getUserData() || {}, ub = fb.getUserData() || {};
        const nails = ua.type === 'pregos' ? ua : ub.type === 'pregos' ? ub : null;
        const car = ua.kind === 'car' ? ua : ub.kind === 'car' ? ub : null;
        if (nails && car && car.part === 'rodas') {
          const b = (ua.kind === 'car' ? fa : fb).getBody().getPosition();
          self._pendingNails = (self._pendingNails || []).concat([{ x: b.x, y: b.y }]);
        }
      });
    }

    setInput(gas, brake) { this.input.gas = gas; this.input.brake = brake; }

    damage(part, amount, x, y, cause) {
      if (this.state !== 'running') return;
      let p = part;
      if (p === 'vidros' && this.hp.vidros <= 0) { p = 'chassi'; amount *= 1.3; }
      const dmg = amount * (1 - this.stats.prot);
      if (dmg < 0.5) return;
      const before = this.hp[p];
      this.hp[p] = Math.max(0, this.hp[p] - dmg);
      this.events.push({ type: 'hit', part: p, dmg: Math.round(dmg), x, y, cause });
      if (before > 0 && this.hp[p] <= 0) this.events.push({ type: 'broken', part: p, x, y });
      if (p === 'rodas') this._applyWheelGrip();
      if (this.hp.chassi <= 0) this._end('lost', 'Chassi destruído! O carro virou sucata.');
      else if (this.hp.motor <= 0) this._end('lost', 'O motor fundiu! Fumaça pra todo lado.');
    }

    _applyWheelGrip() {
      const f = 0.3 + 0.7 * (this.hp.rodas / this.maxHp.rodas);
      for (const wh of this.wheels) {
        wh.fixture.setFriction(this.stats.grip * f);
        for (let ce = wh.body.getContactList(); ce; ce = ce.next) ce.contact.resetFriction();
      }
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
      const motorFrac = 0.4 + 0.6 * (this.hp.motor / this.maxHp.motor);
      const torque = s.power * TUNE.torqueScale * motorFrac;
      const maxW = s.motor.speed;
      const vx = ch.getLinearVelocity().x;

      // contato das rodas com o chão
      let onGround = 0;
      for (const wh of this.wheels) {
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
      for (const j of this.joints) {
        if (gas) { j.setMotorSpeed(-maxW); j.setMaxMotorTorque(torque); }
        else if (brake) {
          if (vx > 0.6) { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * TUNE.brakeFactor); }
          else { j.setMotorSpeed(maxW * TUNE.reverseFactor); j.setMaxMotorTorque(torque * 0.8); }
        } else { j.setMotorSpeed(0); j.setMaxMotorTorque(torque * 0.04); }
      }
      // ajuda anti-empinada: segura um pouco o bico quando está no chão
      const ang = Math.atan2(Math.sin(ch.getAngle()), Math.cos(ch.getAngle()));
      if (onGround && Math.abs(ang) > TUNE.wheelieAngle) {
        const ex = Math.abs(ang) - TUNE.wheelieAngle;
        ch.applyTorque(-Math.sign(ang) * ex * TUNE.wheelieAssist * this.totalMass, true);
      }
      // controle no ar: acelerar empina, freio abaixa o bico
      if (this.airT > 0.12 && (gas || brake)) {
        ch.applyTorque((gas ? 1 : -1) * TUNE.airTorque * this.totalMass, true);
      }

      this._hits = {};
      this._obsHits = new Map();
      this._pendingNails = null;
      this.world.step(dt, 8, 3);

      // dano por impacto
      for (const part in this._hits) {
        const h = this._hits[part];
        const thr = TUNE.dmgThr[part];
        if (h.dv <= thr) continue;
        const last = this.lastHit[part];
        let eff = h.dv;
        if (last && this.t - last.t < 0.25) {
          if (h.dv <= last.dv) continue;
          eff = h.dv - last.dv + thr;
        }
        this.lastHit[part] = { t: this.t, dv: h.dv };
        this.damage(part, (eff - thr) * TUNE.dmgK[part], h.x, h.y, h.other);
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
        for (const n of this._pendingNails) this.damage('rodas', TUNE.nailDamage, n.x, n.y, 'pregos');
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
        if (Math.abs(dx) < this.geo.hl + 0.5 && Math.abs(dy) < 1.4) {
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
  GR.carGeometry = carGeometry;
  GR.TUNE = TUNE;
})(typeof window !== 'undefined' ? window : globalThis);
