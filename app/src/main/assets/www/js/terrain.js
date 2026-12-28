/* Gambiarra Racing - geração das pistas (subidas, descidas e obstáculos) */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function smooth(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }

  function pickWeighted(rng, weights) {
    const keys = Object.keys(weights);
    let total = 0;
    for (const k of keys) total += weights[k];
    let r = rng() * total;
    for (const k of keys) { r -= weights[k]; if (r <= 0) return k; }
    return keys[keys.length - 1];
  }

  const STEP = 1.5;
  const START_X = -30;

  function makeLevel(def) {
    const rng = mulberry32(def.seed * 7919 + 17);
    const L = def.length;
    const endX = L + 80;

    const waves = [];
    const amps = [1, 0.55, 0.25, 0.1];
    const freqs = [0.016, 0.04, 0.095, 0.22];
    for (let i = 0; i < amps.length; i++) {
      waves.push({ a: def.amp * amps[i], f: freqs[i] * (0.8 + 0.4 * rng()), p: rng() * Math.PI * 2 });
    }
    // lombadas e buracos
    const bumps = [];
    for (let i = 0; i < def.bumps; i++) {
      const c = 45 + rng() * (L - 70);
      const big = rng() < 0.5;
      bumps.push({
        c,
        a: (rng() < 0.55 ? 1 : -1) * (big ? 1.2 + rng() * def.amp * 0.25 : 0.4 + rng() * 0.6),
        w: big ? 3 + rng() * 4 : 1.2 + rng() * 1.5
      });
    }
    const climb = (rng() - 0.3) * def.amp * 0.012; // inclinação geral leve

    function raw(x) {
      let y = 0;
      for (const w of waves) y += w.a * Math.sin(x * w.f + w.p);
      for (const b of bumps) {
        const d = (x - b.c) / b.w;
        if (d > -3 && d < 3) y += b.a * Math.exp(-d * d);
      }
      return y + climb * x;
    }

    const pts = [];
    const flatEnd = L - 6;
    const base0 = raw(20);
    let prev = null;
    const maxDy = STEP * def.maxSlope;
    for (let x = START_X; x <= endX + 0.001; x += STEP) {
      let y;
      if (x <= 12) y = 0;
      else {
        const env = smooth((x - 12) / 50);
        const xe = Math.min(x, flatEnd);
        y = (raw(xe) - base0) * env;
      }
      if (prev !== null) {
        const dy = y - prev;
        if (dy > maxDy) y = prev + maxDy;
        else if (dy < -maxDy) y = prev - maxDy;
      }
      if (x >= flatEnd && prev !== null) y = prev; // plataforma de chegada
      pts.push({ x, y });
      prev = y;
    }

    function heightAt(x) {
      const i = Math.floor((x - START_X) / STEP);
      if (i < 0) return pts[0].y;
      if (i >= pts.length - 1) return pts[pts.length - 1].y;
      const a = pts[i], b = pts[i + 1];
      const t = (x - a.x) / (b.x - a.x);
      return a.y + (b.y - a.y) * t;
    }
    function slopeAt(x) { return (heightAt(x + 0.6) - heightAt(x - 0.6)) / 1.2; }

    // túneis: montanha alta demais para voar por cima, com teto de pedra
    const X = def.extra || 0;
    const tunnels = [];
    for (let i = 0; i < (def.tunnels || 0); i++) {
      const seg = (L - 120) / def.tunnels;
      const len = 22 + rng() * 18 + X * 45;
      const c = 70 + seg * i + seg * (0.3 + rng() * 0.4);
      const x0 = Math.max(55, c - len / 2), x1 = Math.min(L - 35, c + len / 2);
      if (x1 - x0 < 15) continue;
      const pts2 = [];
      for (let xx = x0; xx <= x1 + 0.001; xx += STEP) {
        let m = -1e9; for (let k = -2.5; k <= 2.5; k += 0.5) m = Math.max(m, heightAt(xx + k));
        pts2.push({ x: xx, y: m + 5.6 });
      }
      const top = Math.max(...pts2.map(p => p.y)) + 70;
      tunnels.push({ x0, x1, pts: pts2, top });
    }
    const inTunnel = (xx, pad) => tunnels.some(tn => xx > tn.x0 - (pad || 0) && xx < tn.x1 + (pad || 0));
    function ceilAt(xx) {
      for (const tn of tunnels) {
        if (xx < tn.x0 || xx > tn.x1) continue;
        const i = Math.min(tn.pts.length - 2, Math.max(0, Math.floor((xx - tn.x0) / STEP)));
        const a = tn.pts[i], b = tn.pts[i + 1];
        return a.y + (b.y - a.y) * Math.max(0, Math.min(1, (xx - a.x) / (b.x - a.x)));
      }
      return null;
    }
    // rajadas de vento (só pegam quem está no ar)
    const winds = [];
    for (let i = 0; i < (def.winds || 0); i++) {
      for (let tent = 0; tent < 6; tent++) {
        const len = 14 + rng() * 16 + X * 14;
        const x0 = 60 + rng() * (L - 120);
        if (inTunnel(x0, len) || winds.some(w => x0 < w.x1 + 10 && x0 + len > w.x0 - 10)) continue;
        winds.push({ x0, x1: x0 + len, down: 0.6 + 0.5 * rng() + 0.8 * X, back: 2 + 3 * X });
        break;
      }
    }
    // a última fase: uma muralha que ninguém passa
    const wall = def.wall ? { x: Math.round(L * 0.82), w: 4, h: 600 } : null;

    // obstáculos (ficam maiores, mais fortes e mais frequentes conforme a fase)
    const T = def.diff || 0; // 0..1
    const obstacles = [];
    let x = 38 + rng() * 10;
    while (x < L - 22) {
      const type = pickWeighted(rng, def.types);
      const o = { type, x, slope: slopeAt(x), hpMult: 1 + T * 1.6 + X * 1.5, t: T };
      switch (type) {
        case 'pedra': o.size = 0.45 + rng() * 0.35 + T * 0.5; o.seed = Math.floor(rng() * 1e6); break;
        case 'caixa': o.count = 1 + Math.floor(rng() * (1 + T * 3)); o.size = 0.8; break;
        case 'pneus': o.count = 2 + Math.floor(rng() * (1 + T * 2)); break;
        case 'tora': o.r = 0.32 + rng() * 0.15 + T * 0.2; break;
        case 'barreira': o.h = 0.55 + rng() * 0.25 + T * 0.4; o.w = 1.1; break;
        case 'pregos': o.len = 2.5 + rng() * 2 + T * 2; break;
        case 'tambor': o.count = 1 + Math.floor(rng() * (1 + T * 2)); break;
        case 'rampa': o.len = 3; o.h = 0.9 + rng() * 0.5; break;
        case 'cerca': o.n = 3 + Math.floor(T * 3); o.h = 0.9 + T * 0.4; break;
        case 'lama': o.len = 4 + rng() * 4 + T * 4; o.drag = 1.6 + T * 1.6; break;
        case 'oleo': o.len = 3 + rng() * 3 + T * 2; break;
        case 'areia': o.len = 5 + rng() * 5 + T * 4; o.drag = 1.0 + T; break;
        case 'mola': o.w = 1.2; o.power = 8 + T * 3; break;
        case 'arame': o.len = 2 + rng() * 2; o.h = 0.55; break;
        case 'barril': o.count = 1 + (rng() < T ? 1 : 0); o.power = 9 + T * 5; o.radius = 3; break;
        case 'tijolos': o.cols = 2; o.rows = 3 + Math.floor(T * 4); break;
        case 'botijao': o.power = 15 + T * 6; o.radius = 4.5; break;
        case 'mina': o.power = 12 + T * 6 + X * 4; o.radius = 3.5; break;
        case 'canhao': o.reload = Math.max(1.1, 3 - 1.6 * X); o.speed = 11 + 7 * X; o.power = 7 + 5 * X; o.radius = 2.6; o.range = 26; break;
      }
      // dentro de túnel nada de lançar o carro pro teto
      if (inTunnel(x, 3) && ['rampa', 'mola', 'canhao'].indexOf(o.type) >= 0) { o.type = 'pedra'; o.size = 0.55; o.seed = 11; }
      if (wall && Math.abs(x - wall.x) < 6) { x += 8; continue; }
      // obstáculos fixos em subidas muito íngremes ficam injustos: troca por pedra
      if (Math.abs(o.slope) > 0.7 && ['barreira', 'rampa', 'mola', 'tijolos', 'cerca'].indexOf(type) >= 0) { o.type = 'pedra'; o.size = 0.5; o.seed = 7; }
      obstacles.push(o);
      x += def.every * (0.7 + rng() * 0.6) + (o.len || 0) * 0.5;
    }

    // obstáculos aéreos (fases mais avançadas): sempre acima da altura de um carro no chão
    const air = [];
    const topo = (a, b) => { let m = -1e9; for (let xx = a; xx <= b; xx += 0.5) m = Math.max(m, heightAt(xx)); return m; };
    const CLEAR = 4.4; // folga mínima acima do chão
    if (def.airTypes && Object.keys(def.airTypes).length) {
      let ax = 55 + rng() * 25;
      while (ax < L - 30) {
        if (inTunnel(ax, 20)) { ax += 6; continue; }
        const type = pickWeighted(rng, def.airTypes);
        const o = { type, x: ax, t: T };
        switch (type) {
          case 'balao': o.count = 2 + Math.floor(rng() * (1 + T * 3)); o.y = topo(ax - 2, ax + 2 + o.count) + CLEAR + rng() * 3.5; o.power = 5 + T * 4; o.radius = 2.4; break;
          case 'urubu': o.count = 2 + Math.floor(rng() * 2 + T * 3); o.y = topo(ax - 25, ax + 3) + CLEAR + 0.4 + rng() * 3.5; o.speed = 3 + T * 3; break;
          case 'viga': o.len = 2.4 + rng() * 1.6 + T; o.y = topo(ax - o.len, ax + o.len) + CLEAR + rng() * 2.5; break;
          case 'drone': o.range = 2.5 + rng() * 2.5; o.y = topo(ax - 2, ax + 2) + CLEAR + 0.3; o.speed = 1.2 + T * 1.2; o.power = 10 + T * 6; o.radius = 3; o.ph = rng() * 6.28; break;
          case 'fio': {
            o.len = 9 + rng() * 8; o.x0 = ax - o.len / 2; o.x1 = ax + o.len / 2;
            o.yA = heightAt(o.x0) + 5 + rng() * 2.5; o.yB = heightAt(o.x1) + 5 + rng() * 2.5; o.sag = 0.7;
            // garante a folga ao longo de todo o fio
            let falta = 0;
            for (let xx = o.x0; xx <= o.x1; xx += 0.5) {
              const u = (xx - o.x0) / o.len;
              falta = Math.max(falta, heightAt(xx) + CLEAR - (o.yA + (o.yB - o.yA) * u - o.sag * 4 * u * (1 - u)));
            }
            o.yA += falta; o.yB += falta; o.dmg = 10 + T * 14;
            break;
          }
        }
        air.push(o);
        ax += def.airEvery * (0.7 + rng() * 0.6) + (o.len || 0) * 0.5;
      }
    }

    // moedas em fileiras
    const coins = [];
    let cx = 20;
    while (cx < L - 10) {
      const n = 3 + Math.floor(rng() * 4);
      const lift = 0.9 + rng() * 0.8;
      for (let i = 0; i < n; i++) {
        const px = cx + i * 1.3;
        coins.push({ x: px, y: heightAt(px) + lift, taken: false });
      }
      cx += 18 + rng() * 22;
    }

    // piso: trechos de asfalto (estrada velha) no meio da terra. Usa outro sorteio
    // para não mudar o lugar dos obstáculos das fases.
    const roads = [];
    const ASFALTO_TODO = { cidade: 1 }, SEM_ASFALTO = { lua: 1, marte: 1, abismo: 1, pantanal: 1, floresta: 1 };
    if (ASFALTO_TODO[def.scene]) roads.push({ x0: START_X, x1: endX });
    else if (!SEM_ASFALTO[def.scene]) {
      const rr = mulberry32(def.seed * 131 + 7);
      const n = 2 + Math.floor(rr() * 3) + ({ favela: 3, usina: 3, ferrovelho: 1, desmanche: 1 }[def.scene] || 0);
      for (let i = 0; i < n; i++) {
        const len = 25 + rr() * 60, x0 = (i === 0 ? -20 : 30 + rr() * (L - 60));
        if (!roads.some(r => x0 < r.x1 + 15 && x0 + len > r.x0 - 15)) roads.push({ x0, x1: Math.min(endX, x0 + len) });
      }
    }
    function surfaceAt(xx) { for (const r of roads) if (xx >= r.x0 && xx <= r.x1) return 'asfalto'; return 'terra'; }

    return {
      def, pts, heightAt, roads, surfaceAt, slopeAt, obstacles, air, coins, tunnels, ceilAt, winds, wall,
      startX: 0, finishX: L, endX,
      minY: Math.min(...pts.map(p => p.y)),
      maxY: Math.max(...pts.map(p => p.y))
    };
  }

  GR.makeLevel = makeLevel;
  GR.mulberry32 = mulberry32;
})(typeof window !== 'undefined' ? window : globalThis);
