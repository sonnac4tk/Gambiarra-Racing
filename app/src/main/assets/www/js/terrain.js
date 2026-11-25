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

    // obstáculos
    const lvlFactor = (def.id - 1) / 7; // 0..1
    const obstacles = [];
    let x = 38 + rng() * 10;
    while (x < L - 22) {
      const type = pickWeighted(rng, def.types);
      const o = { type, x, slope: slopeAt(x), hpMult: 1 + lvlFactor * 1.3 };
      switch (type) {
        case 'pedra': o.size = 0.45 + rng() * 0.35 + lvlFactor * 0.45; o.seed = Math.floor(rng() * 1e6); break;
        case 'caixa': o.count = 1 + Math.floor(rng() * (1 + lvlFactor * 3)); o.size = 0.8; break;
        case 'pneus': o.count = 2 + Math.floor(rng() * (1 + lvlFactor * 2)); break;
        case 'tora': o.r = 0.32 + rng() * 0.15 + lvlFactor * 0.15; break;
        case 'barreira': o.h = 0.55 + rng() * 0.25 + lvlFactor * 0.35; o.w = 1.1; break;
        case 'pregos': o.len = 2.5 + rng() * 2; break;
        case 'tambor': o.count = 1 + Math.floor(rng() * (1 + lvlFactor * 2)); break;
        case 'rampa': o.len = 3; o.h = 0.9 + rng() * 0.5; break;
      }
      // obstáculos fixos em rampas muito íngremes ficam injustos: ajusta
      if (Math.abs(o.slope) > 0.7 && (type === 'barreira' || type === 'rampa')) o.type = 'pedra', o.size = 0.5, o.seed = 7;
      obstacles.push(o);
      x += def.every * (0.7 + rng() * 0.6);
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

    return {
      def, pts, heightAt, slopeAt, obstacles, coins,
      startX: 0, finishX: L, endX,
      minY: Math.min(...pts.map(p => p.y)),
      maxY: Math.max(...pts.map(p => p.y))
    };
  }

  GR.makeLevel = makeLevel;
  GR.mulberry32 = mulberry32;
})(typeof window !== 'undefined' ? window : globalThis);
