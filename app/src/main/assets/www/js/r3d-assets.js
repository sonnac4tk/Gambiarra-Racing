/* Gambiarra Racing - peças, obstáculos e cenário em 3D (texturas geradas por código, sem imagens externas) */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const THREE = G.THREE;
  if (!THREE) return;
  const R3 = (GR.R3D = GR.R3D || {});

  // ---------------- utilitários ----------------
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  const fract = (x) => x - Math.floor(x);
  const hash1 = (n) => fract(Math.sin(n * 127.1 + 311.7) * 43758.5453);
  const hash2 = (x, y) => fract(Math.sin(x * 127.1 + y * 311.7) * 43758.5453);
  function noise1(x) { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return lerp(hash1(i), hash1(i + 1), u) * 2 - 1; }
  function noise2(x, y) {
    const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
    return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) * 2 - 1;
  }
  function fbm2(x, y, o) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < (o || 4); i++) { s += a * noise2(x * f, y * f); f *= 2.03; a *= 0.5; } return s; }
  function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
  const srgb = (hex) => new THREE.Color(hex).convertSRGBToLinear();
  // cor CSS ('#abc', '#aabbcc', 'rgba(r,g,b,a)') -> [r, g, b, a] linear
  const colCache = new Map();
  function parseCol(s) {
    let v = colCache.get(s);
    if (v) return v;
    let r = 1, g = 1, b = 1, a = 1;
    if (s[0] === '#') { const c = new THREE.Color(s).convertSRGBToLinear(); r = c.r; g = c.g; b = c.b; }
    else {
      const m = s.match(/[\d.]+/g) || [255, 255, 255];
      const c = new THREE.Color(m[0] / 255, m[1] / 255, m[2] / 255).convertSRGBToLinear();
      r = c.r; g = c.g; b = c.b; a = m[3] !== undefined ? +m[3] : 1;
    }
    v = [r, g, b, a]; colCache.set(s, v);
    return v;
  }
  function mixHex(a, b, t) { const A = new THREE.Color(a), B = new THREE.Color(b); return '#' + A.lerp(B, t).getHexString(); }
  function shadeHex(hex, k) { const c = new THREE.Color(hex); return '#' + (k > 0 ? c.lerp(new THREE.Color(1, 1, 1), k) : c.multiplyScalar(1 + k)).getHexString(); }

  Object.assign(R3, { clamp, lerp, smooth, fract, hash1, hash2, noise1, noise2, fbm2, rng, srgb, parseCol, mixHex, shadeHex });

  // ---------------- texturas por código ----------------
  let MAX_ANISO = 4;
  R3.setAniso = (a) => { MAX_ANISO = a; };
  function mkCanvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function tex(c, color, rx, ry) {
    const t = new THREE.CanvasTexture(c);
    if (color) t.encoding = THREE.sRGBEncoding;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    t.anisotropy = MAX_ANISO;
    return t;
  }
  function normalCanvas(hgt, w, h, strength, wrap) {
    const c = mkCanvas(w, h), x = c.getContext('2d'), img = x.createImageData(w, h), D = img.data;
    const at = (i, j) => { if (wrap) { i = (i + w) % w; j = (j + h) % h; } else { i = clamp(i, 0, w - 1); j = clamp(j, 0, h - 1); } return hgt[j * w + i]; };
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const dx = (at(i + 1, j) - at(i - 1, j)) * strength, dy = (at(i, j + 1) - at(i, j - 1)) * strength;
      const l = Math.hypot(dx, dy, 1), k = (j * w + i) * 4;
      D[k] = (-dx / l * 0.5 + 0.5) * 255; D[k + 1] = (dy / l * 0.5 + 0.5) * 255; D[k + 2] = (1 / l * 0.5 + 0.5) * 255; D[k + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    return c;
  }
  // gera cor + altura pixel a pixel
  function pixTex(W, H, fn, nStrength, opts) {
    opts = opts || {};
    const c = mkCanvas(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), D = img.data, hgt = new Float32Array(W * H);
    const out = [0, 0, 0, 255, 0];
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      out[3] = 255; out[4] = 0;
      fn(i / W, j / H, out, i, j);
      const k = (j * W + i) * 4;
      D[k] = clamp(out[0], 0, 255); D[k + 1] = clamp(out[1], 0, 255); D[k + 2] = clamp(out[2], 0, 255); D[k + 3] = out[3];
      hgt[j * W + i] = out[4];
    }
    x.putImageData(img, 0, 0);
    const r = { map: tex(c, true), canvas: c };
    if (nStrength) r.normal = tex(normalCanvas(hgt, W, H, nStrength, opts.wrap !== false));
    return r;
  }

  const T = {}; // texturas compartilhadas (criadas uma vez)
  const TX = {
    wood() { // tábua neutra clara (a cor vem do material)
      return pixTex(256, 64, (u, v, o) => {
        const n = noise2(u * 5, v * 14), g = fract(v * 5 + n * 1.4 + noise2(u * 40, v * 2) * 0.12);
        const grain = Math.pow(Math.abs(g - 0.5) * 2, 3), w = noise2(u * 30, v * 40) * 0.5 + 0.5;
        const knot = Math.max(0, 1 - Math.hypot((fract(u * 1.7 + 0.3) - 0.5) * 6, (v - 0.5) * 3.5)) * (hash1(Math.floor(u * 1.7)) > 0.5 ? 1 : 0);
        const s = 225 * (1 - grain * 0.3 - w * 0.1 - knot * 0.4);
        o[0] = s; o[1] = s * 0.96; o[2] = s * 0.9; o[4] = 1 - grain * 0.6 + w * 0.2 - knot;
      }, 2.5);
    },
    bark() {
      return pixTex(128, 256, (u, v, o) => {
        const plates = Math.abs(fract(u * 7 + noise2(u * 6, v * 24) * 0.35) - 0.5) * 2, ring = Math.abs(fract(v * 18 + noise2(u * 14, v * 4) * 0.4) - 0.5) * 2;
        const crack = Math.min(plates, ring), n = noise2(u * 50, v * 80);
        const s = 150 + n * 22 + (crack < 0.15 ? -70 : 0);
        o[0] = s; o[1] = s * 0.86; o[2] = s * 0.74; o[4] = crack < 0.15 ? 0 : 1 - crack * 0.2 + n * 0.1;
      }, 3);
    },
    metal() { // amassados, riscos e parafusos discretos (normal) para chapas pintadas
      return pixTex(256, 256, (u, v, o) => {
        const d = fbm2(u * 6, v * 6, 3) * 0.6, sc = Math.abs(noise2(u * 3 + v * 90, v * 2)) < 0.02 ? -0.4 : 0;
        const edge = Math.min(u, v, 1 - u, 1 - v), bolt = [0.1, 0.9].some(a => [0.1, 0.9].some(b => Math.hypot(u - a, v - b) < 0.035));
        o[0] = o[1] = o[2] = 255; o[4] = d + sc + (bolt ? 0.8 : 0) - (edge < 0.025 ? 0.6 : 0);
      }, 2.4);
    },
    brick() {
      return pixTex(256, 256, (u, v, o) => {
        const row = Math.floor(v * 4), bu = fract(u * 2 + (row % 2) * 0.5), bv = fract(v * 4);
        const mortar = bu < 0.04 || bv < 0.08;
        const id = Math.floor(u * 2 + (row % 2) * 0.5) * 13 + row * 7, t = 0.85 + hash1(id) * 0.3, n = noise2(u * 60, v * 60) * 0.08;
        if (mortar) { o[0] = 190; o[1] = 182; o[2] = 168; o[4] = 0; }
        else { o[0] = 230 * (t + n); o[1] = 230 * (t + n); o[2] = 230 * (t + n); o[4] = 1 + n; }
      }, 3);
    },
    concrete() {
      return pixTex(256, 256, (u, v, o) => {
        const n = fbm2(u * 8, v * 8, 4), p = hash2(Math.floor(u * 90), Math.floor(v * 90)) > 0.94 ? -30 : 0;
        const s = 175 + n * 30 + p; o[0] = s; o[1] = s * 0.98; o[2] = s * 0.93; o[4] = n * 0.5 + (p ? -0.5 : 0);
      }, 2);
    },
    cardboard() {
      return pixTex(256, 256, (u, v, o) => {
        const cor = Math.sin(u * 120) * 0.5 + 0.5, n = noise2(u * 40, v * 40);
        const tape = Math.abs(v - 0.5) < 0.07;
        let s = 205 + n * 12 - cor * 8;
        if (tape) { o[0] = 210; o[1] = 196; o[2] = 160; o[4] = 0.4; return; }
        o[0] = s; o[1] = s * 0.8; o[2] = s * 0.58; o[4] = cor * 0.3;
      }, 2);
    },
    foam() {
      return pixTex(128, 128, (u, v, o) => {
        const c = noise2(u * 40, v * 40) * 0.5 + noise2(u * 90, v * 90) * 0.5; o[0] = o[1] = o[2] = 240 + c * 10; o[4] = c;
      }, 3);
    },
    mattress() {
      return pixTex(256, 256, (u, v, o) => {
        const a = fract(u * 4 + v * 4), b = fract(u * 4 - v * 4), seam = Math.min(Math.abs(a - 0.5), Math.abs(b - 0.5));
        const btn = Math.hypot(fract(u * 4) - 0.5, fract(v * 4) - 0.5) < 0.06;
        const s = 238 - (seam < 0.03 ? 40 : 0) - (btn ? 60 : 0); o[0] = s; o[1] = s * 0.96; o[2] = s * 0.86; o[4] = seam * 2 - (btn ? 0.5 : 0);
      }, 2.5);
    },
    carbon() {
      return pixTex(128, 128, (u, v, o) => {
        const cx = Math.floor(u * 16), cy = Math.floor(v * 16), dir = (cx + cy) % 2, f = dir ? fract(u * 16) : fract(v * 16);
        const s = 40 + Math.sin(f * Math.PI) * 50; o[0] = s; o[1] = s; o[2] = s * 1.1; o[4] = Math.sin(f * Math.PI) * 0.5;
      }, 2);
    },
    plate() { // chapa xadrez (normal)
      return pixTex(128, 128, (u, v, o) => {
        const a = fract(u * 8), b = fract(v * 8), g = (Math.floor(u * 8) + Math.floor(v * 8)) % 2;
        const d = g ? Math.abs((a - 0.5) + (b - 0.5)) : Math.abs((a - 0.5) - (b - 0.5));
        const rib = d < 0.09 && Math.abs(a - 0.5) < 0.35 && Math.abs(b - 0.5) < 0.35;
        o[0] = o[1] = o[2] = 255; o[4] = rib ? 1 : 0;
      }, 4);
    },
    grate() { // grade vazada (alfa)
      const c = mkCanvas(128, 128), x = c.getContext('2d');
      x.fillStyle = '#ffffff';
      for (let i = 0; i < 128; i += 21) { x.fillRect(i, 0, 5, 128); x.fillRect(0, i, 128, 5); }
      x.fillRect(0, 0, 128, 7); x.fillRect(0, 121, 128, 7); x.fillRect(0, 0, 7, 128); x.fillRect(121, 0, 7, 128);
      return { map: tex(c, true) };
    },
    net() { // tela de galinheiro (alfa, hexágonos)
      const c = mkCanvas(128, 128), x = c.getContext('2d');
      x.strokeStyle = '#ffffff'; x.lineWidth = 2;
      for (let j = -1; j < 9; j++) for (let i = -1; i < 9; i++) {
        const cx = i * 16 + (j % 2) * 8, cy = j * 14;
        x.beginPath(); for (let k = 0; k <= 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; x.lineTo(cx + Math.cos(a) * 9, cy + Math.sin(a) * 9); } x.stroke();
      }
      x.lineWidth = 6; x.strokeRect(0, 0, 128, 128);
      return { map: tex(c, true) };
    },
    ribs() { // plástico com nervuras (caixa d'água)
      return pixTex(128, 128, (u, v, o) => { const r = Math.sin(v * Math.PI * 10); o[0] = o[1] = o[2] = 240; o[4] = r * 0.5; }, 3);
    },
    rubber() {
      return pixTex(128, 128, (u, v, o) => { const g = fract(v * 6) < 0.15; const n = noise2(u * 50, v * 50); const s = 60 + n * 8 - (g ? 20 : 0); o[0] = o[1] = o[2] = s; o[4] = g ? 0 : 1; }, 3);
    },
    rock() {
      return pixTex(256, 256, (u, v, o) => {
        const n = fbm2(u * 6, v * 6, 5), c = Math.abs(noise2(u * 14, v * 14)) < 0.05 ? -0.5 : 0;
        const s = 200 + n * 50 + c * 80; o[0] = s; o[1] = s; o[2] = s; o[4] = n + c;
      }, 4);
    },
    soft() {
      const c = mkCanvas(64, 64), x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 64, 64);
      return new THREE.CanvasTexture(c);
    },
    chunk() { // pedacinho (lasca) para estilhaços: quadrado de borda dura
      const c = mkCanvas(32, 32), x = c.getContext('2d');
      x.fillStyle = '#fff'; x.beginPath(); x.moveTo(4, 8); x.lineTo(26, 3); x.lineTo(29, 24); x.lineTo(9, 29); x.closePath(); x.fill();
      return new THREE.CanvasTexture(c);
    },
    cloud(seed) {
      const W = 256, H = 128, c = mkCanvas(W, H), x = c.getContext('2d'), img = x.createImageData(W, H), D = img.data;
      for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
        const u = i / W - 0.5, v = j / H - 0.55, fall = 1 - Math.min(1, Math.hypot(u * 2.1, v * 3.2));
        const n = fbm2(i / 30 + seed, j / 30, 5) * 0.5 + 0.5;
        const a = clamp((n * 1.3 - 0.55 + fall * 0.9 - 0.45) * 2.2, 0, 1) * smooth(0, 0.25, fall);
        const sh = lerp(1, 0.72, smooth(-0.2, 0.3, v));
        const k = (j * W + i) * 4; D[k] = 255 * sh; D[k + 1] = 255 * sh; D[k + 2] = 255 * sh; D[k + 3] = a * 255;
      }
      x.putImageData(img, 0, 0);
      const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding;
      return t;
    },
    tire(style) { // 0 liso, 1 faixa branca, 2 cravos
      return pixTex(256, 64, (u, v, o) => {
        const tread = v > 0.28 && v < 0.72;
        let groove = false;
        if (tread) {
          if (style === 2) { const bx = fract(u * 24 + (v > 0.5 ? 0.5 : 0)); groove = bx < 0.45 || Math.abs(v - 0.5) < 0.04; }
          else { const bx = fract(u * 40 + (v > 0.5 ? 0.5 : 0)); groove = bx < 0.25 || Math.abs(v - 0.5) < 0.025; }
        }
        let s = tread ? (groove ? 20 : 40) : 34;
        if (!tread && style === 1 && ((v > 0.1 && v < 0.19) || (v > 0.81 && v < 0.9))) s = 200;
        s += noise2(u * 200, v * 50) * 4;
        o[0] = s; o[1] = s; o[2] = s * 0.97; o[4] = groove ? 0 : style === 2 && tread ? 1.6 : 1;
      }, 4);
    },
    hazard() { // barril explosivo: vermelho com faixa e símbolo
      const c = mkCanvas(256, 128), x = c.getContext('2d');
      x.fillStyle = '#c0281a'; x.fillRect(0, 0, 256, 128);
      x.fillStyle = '#e8c020'; x.fillRect(0, 46, 256, 36);
      for (let i = -2; i < 20; i++) { x.fillStyle = '#1c1712'; x.beginPath(); x.moveTo(i * 16, 82); x.lineTo(i * 16 + 8, 82); x.lineTo(i * 16 + 22, 46); x.lineTo(i * 16 + 14, 46); x.fill(); }
      for (const cx of [64, 192]) {
        x.fillStyle = '#ffffff'; x.beginPath(); x.moveTo(cx, 6); x.lineTo(cx + 22, 42); x.lineTo(cx - 22, 42); x.fill();
        x.fillStyle = '#1c1712'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.fillText('!', cx, 38);
      }
      x.fillStyle = 'rgba(0,0,0,0.25)'; for (const y of [18, 108]) x.fillRect(0, y, 256, 5);
      return { map: tex(c, true) };
    },
    barrier() { // barreira de concreto com faixas vermelhas e brancas
      return pixTex(256, 128, (u, v, o) => {
        const n = fbm2(u * 10, v * 6, 3);
        let r = 190 + n * 25, g = 186 + n * 25, b = 178 + n * 22;
        if (v < 0.4) { const st = fract(u * 4 + v * 1.2) < 0.5; if (st) { r = 200; g = 40; b = 30; } else { r = 235; g = 232; b = 226; } r += n * 15; g += n * 10; b += n * 10; }
        o[0] = r; o[1] = g; o[2] = b; o[4] = n;
      }, 2);
    },
    asphalt() {
      return pixTex(512, 128, (u, v, o) => {
        const X = u * 16, Z = v * 4 - 2, n = fbm2(X * 1.5, Z * 1.5, 4), f = noise2(X * 50, Z * 50);
        let s = 70 + n * 14 + f * 10;
        const crack = Math.abs(noise2(X * 0.9 + 3, Z * 2.2)) < 0.025 ? -25 : 0;
        const patch = fbm2(X * 0.3 + 9, Z * 0.6, 2) > 0.28 ? -14 : 0;
        s += crack + patch;
        let r = s, g = s, b = s * 1.04;
        if (Math.abs(Z) < 0.07 && fract(X / 4) < 0.5) { r = 210 + n * 20; g = 170 + n * 15; b = 60; } // faixa amarela tracejada
        const edge = Math.abs(Math.abs(Z) - 1.85) < 0.06; if (edge) { r = g = b = 190 + n * 20; }
        o[0] = r; o[1] = g; o[2] = b; o[4] = n * 0.3 + f * 0.05 + crack * 0.01;
      }, 3);
    }
  };
  function getT(key, ...args) { const k = args.length ? key + '|' + args.join(',') : key; if (!T[k]) T[k] = TX[key](...args); return T[k]; }
  R3.getT = getT;
  R3.tex = tex; R3.mkCanvas = mkCanvas; R3.normalCanvas = normalCanvas; R3.pixTex = pixTex;

  // estrada de terra com as cores da região (16 m x 4 m por ladrilho)
  const sceneTex = new Map();
  R3.roadTex = function (scene, th, kind) {
    const key = 'road|' + scene;
    if (sceneTex.has(key)) return sceneTex.get(key);
    const base = new THREE.Color(th.ground), top = new THREE.Color(th.top);
    const gr = base.clone().lerp(new THREE.Color('#b08a62'), kind === 'grass' || kind === 'dirt' ? 0.35 : 0.15);
    const R = gr.r * 255, Gc = gr.g * 255, B = gr.b * 255;
    const t = pixTex(512, 128, (u, v, o) => {
      const X = u * 16, Z = v * 4 - 2, az = Math.abs(Z);
      const rut = Math.exp(-(((az - 0.62) / 0.17) ** 2));
      const n = fbm2(X * 2.2, Z * 2.2, 5), nf = noise2(X * 22, Z * 22) * 0.5 + noise2(X * 60, Z * 60) * 0.5;
      let r = R * (1 + n * 0.2) + nf * 12, g = Gc * (1 + n * 0.2) + nf * 9, b = B * (1 + n * 0.2) + nf * 7;
      const tread = rut > 0.4 ? (Math.sin(X * 48 + Math.sin(Z * 9) * 0.8) > 0.55 ? -0.08 : 0) : 0;
      r *= 1 - rut * 0.2 + tread; g *= 1 - rut * 0.22 + tread; b *= 1 - rut * 0.22 + tread;
      const loose = smooth(0.3, 0.05, az) * (0.5 + 0.5 * fbm2(X * 1.3 + 4, Z * 3, 3));
      r = lerp(r, r * 1.15, loose * 0.6); g = lerp(g, g * 1.15, loose * 0.6); b = lerp(b, b * 1.12, loose * 0.6);
      const edge = smooth(1.55, 2.0, az);
      if (kind === 'grass') {
        const gn = fbm2(X * 3, Z * 3 + 20, 3), gg = clamp(edge + (loose > 0.45 && gn > 0.2 ? 0.6 : 0), 0, 1);
        r = lerp(r, top.r * 230 + gn * 30, gg); g = lerp(g, top.g * 230 + gn * 25, gg); b = lerp(b, top.b * 230, gg);
      }
      let hh = -rut * 0.6 + n * 0.25 + nf * 0.08 + tread;
      const pc = hash2(Math.floor(X * 9), Math.floor(Z * 9));
      if (pc > 0.93 && rut < 0.5) {
        const px = fract(X * 9) - 0.5, pz = fract(Z * 9) - 0.5, d = px * px + pz * pz;
        if (d < 0.09) { const s = 1 - d / 0.09, tone = 0.7 + hash2(Math.floor(X * 9) + 3, 1) * 0.5; r = lerp(r, R * tone * 1.3, 0.8); g = lerp(g, Gc * tone * 1.3, 0.8); b = lerp(b, B * tone * 1.3, 0.8); hh += s * 0.5; }
      }
      o[0] = r; o[1] = g; o[2] = b; o[4] = hh;
    }, 5);
    sceneTex.set(key, t);
    return t;
  };
  // chão fora da pista, conforme o tipo de região
  R3.groundTex = function (scene, th, kind) {
    const key = 'gnd|' + scene;
    if (sceneTex.has(key)) return sceneTex.get(key);
    const W = 256, c = mkCanvas(W, W), x = c.getContext('2d'), R = rng(scene.length * 31 + 7);
    const top = new THREE.Color(th.top), gnd = new THREE.Color(th.ground);
    const base = kind === 'grass' ? top.clone().lerp(new THREE.Color('#8a8048'), 0.25) : kind === 'snow' || kind === 'ice' ? top.clone()
      : kind === 'ash' ? new THREE.Color(th.rock || '#3d3533').lerp(gnd, 0.3).lerp(top, 0.18) : top.clone().lerp(gnd, 0.35);
    x.fillStyle = '#' + base.getHexString(); x.fillRect(0, 0, W, W);
    const hexOf = (col, k) => '#' + col.clone().multiplyScalar(k).getHexString();
    if (kind === 'grass') {
      const strokes = (n, len, wid, ks) => {
        for (let i = 0; i < n; i++) {
          const px = R() * W, py = R() * W, a = -Math.PI / 2 + (R() - 0.5) * 1.6, l = len * (0.5 + R());
          x.strokeStyle = hexOf(base, ks[Math.floor(R() * ks.length)]); x.lineWidth = wid * (0.6 + R() * 0.8);
          x.beginPath();
          for (const dx of [0, W, -W]) for (const dy of [0, W, -W]) { x.moveTo(px + dx, py + dy); x.lineTo(px + dx + Math.cos(a) * l, py + dy + Math.sin(a) * l); }
          x.stroke();
        }
      };
      strokes(1400, 8, 1.6, [0.7, 0.8, 0.65]);
      strokes(2000, 6, 1.1, [1.05, 1.15, 0.95, 1.2]);
      strokes(600, 4, 0.8, [1.35, 1.45]);
    } else {
      for (let i = 0; i < 2400; i++) {
        const k = kind === 'snow' || kind === 'ice' ? 0.9 + R() * 0.15 : 0.7 + R() * 0.6;
        x.fillStyle = hexOf(base, k); const s = 1 + R() * (kind === 'rock' || kind === 'lunar' ? 4 : 2.5);
        x.fillRect(R() * W, R() * W, s, s * (0.6 + R() * 0.6));
      }
      if (kind === 'dry' || kind === 'redrock') { // rachaduras
        x.strokeStyle = hexOf(base, 0.55); x.lineWidth = 1.2;
        for (let i = 0; i < 26; i++) { let px = R() * W, py = R() * W; x.beginPath(); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += (R() - 0.5) * 40; py += (R() - 0.5) * 40; x.lineTo(px, py); } x.stroke(); }
      }
      if (kind === 'lunar') for (let i = 0; i < 40; i++) { x.strokeStyle = hexOf(base, 0.7); x.lineWidth = 2; x.beginPath(); x.arc(R() * W, R() * W, 3 + R() * 14, 0, 7); x.stroke(); }
    }
    const d = x.getImageData(0, 0, W, W).data, hgt = new Float32Array(W * W);
    for (let i = 0; i < W * W; i++) hgt[i] = (d[i * 4] + d[i * 4 + 1]) / 510;
    const t = { map: tex(c, true), normal: tex(normalCanvas(hgt, W, W, kind === 'grass' ? 1 : 2, true)) };
    sceneTex.set(key, t);
    return t;
  };
  // tufo de capim (alfa)
  R3.bladeTex = function (seed, col, dry) {
    const key = 'blade|' + seed + col;
    if (sceneTex.has(key)) return sceneTex.get(key);
    const W = 128, H = 128, c = mkCanvas(W, H), x = c.getContext('2d'), R = rng(seed), base = new THREE.Color(col);
    const hx = (k, add) => { const cc = base.clone().multiplyScalar(k); cc.lerp(new THREE.Color('#d8c890'), add || 0); return 'rgb(' + [cc.r, cc.g, cc.b].map(v => Math.round(clamp(v, 0, 1) * 255)).join(',') + ')'; };
    for (let i = 0; i < 40; i++) {
      const bx = 10 + R() * 108, lean = (R() - 0.5) * 45, hgt = 60 + R() * 65, w = 1.5 + R() * 2, tone = 0.8 + R() * 0.4;
      const grd = x.createLinearGradient(0, H, 0, H - hgt);
      grd.addColorStop(0, hx(0.7 * tone)); grd.addColorStop(0.5, hx(1.0 * tone, dry * 0.3)); grd.addColorStop(1, hx(1.25 * tone, dry * 0.6));
      x.fillStyle = grd;
      x.beginPath(); x.moveTo(bx - w, H);
      x.quadraticCurveTo(bx - w * 0.5 + lean * 0.3, H - hgt * 0.6, bx + lean, H - hgt);
      x.quadraticCurveTo(bx + w * 0.5 + lean * 0.3, H - hgt * 0.6, bx + w, H);
      x.fill();
    }
    const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    sceneTex.set(key, t);
    return t;
  };
  // placa com texto (largada, chegada, túnel, fim)
  R3.signTex = function (text, bg, fg, checker) {
    const key = 'sign|' + text + bg + fg + checker;
    if (sceneTex.has(key)) return sceneTex.get(key);
    const c = mkCanvas(512, 128), x = c.getContext('2d');
    if (checker) { for (let i = 0; i < 32; i++) for (let j = 0; j < 8; j++) { x.fillStyle = (i + j) % 2 ? '#111' : '#f2f2f2'; x.fillRect(i * 16, j * 16, 16, 16); } x.fillStyle = 'rgba(0,0,0,0.72)'; x.fillRect(70, 22, 372, 84); }
    else { x.fillStyle = bg; x.fillRect(0, 0, 512, 128); x.fillStyle = 'rgba(255,255,255,0.18)'; x.fillRect(0, 0, 512, 10); x.fillStyle = 'rgba(0,0,0,0.25)'; x.fillRect(0, 118, 512, 10); }
    x.fillStyle = fg; x.font = 'bold 72px Pixelify, Arial Black, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText(text, 256, 68);
    const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    sceneTex.set(key, t);
    return t;
  };

  // pintura do carro: padrão espalhado pela lateral inteira (u = comprimento, v = altura)
  const designTexCache = new Map();
  R3.designTex = function (d) {
    if (designTexCache.has(d.id)) return designTexCache.get(d.id);
    const W = 512, H = 256, c = mkCanvas(W, H), x = c.getContext('2d'), R = rng(d.id.length * 977 + 3);
    const [A, B, D] = d.colors;
    x.fillStyle = A; x.fillRect(0, 0, W, H);
    switch (d.pattern) {
      case 'rust':
        for (let i = 0; i < 260; i++) { x.fillStyle = [D, '#8a4420', '#5a2a12', B][i % 4]; x.globalAlpha = 0.25 + R() * 0.5; x.beginPath(); x.ellipse(R() * W, R() * H, 4 + R() * 26, 3 + R() * 14, R() * 3, 0, 7); x.fill(); }
        break;
      case 'tape':
        for (let i = 0; i < 18; i++) { x.save(); x.translate(R() * W, R() * H); x.rotate((R() - 0.5) * 1.2); const g = x.createLinearGradient(0, -12, 0, 12); g.addColorStop(0, '#9fa3a8'); g.addColorStop(0.5, '#d4d7da'); g.addColorStop(1, '#8e9297'); x.fillStyle = d.id === 'tapepreta' ? '#1a1a1a' : g; x.fillRect(-70, -12, 140, 24); x.restore(); }
        break;
      case 'stripes':
        x.fillStyle = B; x.fillRect(0, H * 0.38, W, H * 0.09); x.fillRect(0, H * 0.53, W, H * 0.09);
        if (d.id === 'neon') { x.shadowColor = B; x.shadowBlur = 20; x.fillRect(0, H * 0.38, W, H * 0.09); }
        break;
      case 'dots':
        for (let j = 0; j < 6; j++) for (let i = 0; i < 12; i++) { x.fillStyle = B; x.beginPath(); x.arc(i * 44 + (j % 2) * 22 + 10, j * 44 + 20, d.id === 'galaxia' ? 1 + R() * 3 : 11, 0, 7); x.fill(); }
        break;
      case 'checker':
        for (let j = 0; j < 8; j++) for (let i = 0; i < 16; i++) if ((i + j) % 2) { x.fillStyle = B; x.fillRect(i * 32, j * 32, 32, 32); }
        break;
      case 'zebra':
        x.fillStyle = B;
        for (let i = 0; i < 14; i++) { const x0 = i * 40 + R() * 10; x.beginPath(); x.moveTo(x0, 0); for (let y = 0; y <= H; y += 16) x.lineTo(x0 + Math.sin(y * 0.04 + i) * 14, y); for (let y = H; y >= 0; y -= 16) x.lineTo(x0 + 14 + Math.sin(y * 0.05 + i) * 10, y); x.fill(); }
        break;
      case 'flames': {
        const fc = d.flameCols || ['#ffe066', '#ff8a00', '#d62c1a'];
        for (let k = 2; k >= 0; k--) {
          x.fillStyle = fc[k];
          for (let i = 0; i < 7; i++) {
            const y0 = H * (0.25 + i * 0.09), len = W * (0.35 + R() * 0.35) * (1 - k * 0.18);
            x.beginPath(); x.moveTo(W, y0 - 18 + k * 5); x.quadraticCurveTo(W - len * 0.5, y0 - 30, W - len, y0 + (R() - 0.5) * 20); x.quadraticCurveTo(W - len * 0.5, y0 + 26, W, y0 + 18 - k * 5); x.fill();
          }
        }
        break;
      }
      case 'onca':
        for (let i = 0; i < 70; i++) { const px = R() * W, py = R() * H, s = 7 + R() * 9; x.strokeStyle = D; x.lineWidth = 4; x.beginPath(); x.arc(px, py, s, R() * 2, R() * 2 + 4.5); x.stroke(); x.fillStyle = mixHex(A, D, 0.35); x.beginPath(); x.arc(px, py, s * 0.5, 0, 7); x.fill(); }
        break;
      case 'camo': {
        const cc = d.camoCols || [D, B, mixHex(A, D, 0.5)];
        for (let i = 0; i < 90; i++) { x.fillStyle = cc[i % cc.length]; x.beginPath(); const px = R() * W, py = R() * H; for (let k = 0; k < 7; k++) { const a = k / 7 * 6.28, rr = 14 + R() * 22; x.lineTo(px + Math.cos(a) * rr * 1.4, py + Math.sin(a) * rr); } x.fill(); }
        break;
      }
      case 'chrome': {
        const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, B); g.addColorStop(0.45, A); g.addColorStop(0.55, D); g.addColorStop(1, A);
        x.fillStyle = g; x.fillRect(0, 0, W, H);
        break;
      }
      case 'rainbow': {
        const cols = d.id === 'arcoirisneon' ? ['#ff4a9a', '#ffcd38', '#3aff6a', '#41a6f6', '#b04aff'] : ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad'];
        cols.forEach((cl, i) => { x.fillStyle = cl; x.fillRect(0, i * H / cols.length, W, H / cols.length + 1); });
        break;
      }
      default: { // sólida: leve desbotado em cima e sujeira embaixo
        const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0.12)'); g.addColorStop(0.6, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(60,40,20,0.25)');
        x.fillStyle = g; x.fillRect(0, 0, W, H);
      }
    }
    x.globalAlpha = 1;
    // desgaste: arranhões e pontinhos de ferrugem em qualquer pintura
    for (let i = 0; i < 160; i++) { x.fillStyle = i % 3 ? 'rgba(90,50,30,0.35)' : 'rgba(255,255,255,0.18)'; x.fillRect(R() * W, R() * H, 1 + R() * 3, 1 + R() * 2); }
    const t = tex(c, true); t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    designTexCache.set(d.id, t);
    return t;
  };

  // ---------------- geometrias ----------------
  // junta geometrias (posição, normal, uv); aceita com e sem índice
  function mergeGeos(list) {
    let n = 0, idx = 0;
    for (const g of list) { n += g.attributes.position.count; idx += g.index ? g.index.count : g.attributes.position.count; }
    const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), ind = new Uint32Array(idx);
    let o = 0, io = 0;
    for (const g of list) {
      pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
      if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
      if (g.index) { for (let i = 0; i < g.index.count; i++) ind[io++] = g.index.array[i] + o; } else { for (let i = 0; i < g.attributes.position.count; i++) ind[io++] = i + o; }
      o += g.attributes.position.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    out.setIndex(new THREE.BufferAttribute(ind, 1));
    return out;
  }
  const _m4 = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3();
  // cópia transformada: posição, rotação (rad) e escala
  function xf(g, px, py, pz, rx, ry, rz, sx, sy, sz) {
    const c = g.clone();
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
    _m4.compose(_v.set(px || 0, py || 0, pz || 0), _q, _s.set(sx || 1, sy === undefined ? sx || 1 : sy, sz === undefined ? sx || 1 : sz));
    c.applyMatrix4(_m4);
    return c;
  }
  // caixa com cantos arredondados (bisel)
  const rbCache = new Map();
  function roundBox(w, h, d, r, seg) {
    const key = [w, h, d, r].join(',');
    if (rbCache.has(key)) return rbCache.get(key);
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
    const s = new THREE.Shape(), x0 = -w / 2 + r, y0 = -h / 2 + r, x1 = w / 2 - r, y1 = h / 2 - r;
    s.moveTo(x0, -h / 2); s.lineTo(x1, -h / 2); s.absarc(x1, y0, r, -Math.PI / 2, 0); s.lineTo(w / 2, y1); s.absarc(x1, y1, r, 0, Math.PI / 2);
    s.lineTo(x0, h / 2); s.absarc(x0, y1, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, y0); s.absarc(x0, y0, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: d - r * 2, bevelEnabled: true, bevelThickness: r, bevelSize: 0, bevelSegments: seg || 2, curveSegments: seg || 2 });
    g.translate(0, 0, -(d - r * 2) / 2);
    // uv das laterais (frente/trás do bloco) na escala do bloco
    const p = g.attributes.position, uv = g.attributes.uv, nm = g.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const ax = Math.abs(nm.getX(i)), ay = Math.abs(nm.getY(i)), az = Math.abs(nm.getZ(i));
      if (az >= ax && az >= ay) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
      else if (ay >= ax) uv.setXY(i, p.getX(i) / w + 0.5, p.getZ(i) / d + 0.5);
      else uv.setXY(i, p.getZ(i) / d + 0.5, p.getY(i) / h + 0.5);
    }
    rbCache.set(key, g);
    return g;
  }
  R3.mergeGeos = mergeGeos; R3.xf = xf; R3.roundBox = roundBox;

  // pneu: perfil girado (laterais abauladas) + aro
  const tireGeoCache = new Map();
  function tireGeo(R, w, rimFrac) {
    const key = [R, w, rimFrac].join(',');
    if (tireGeoCache.has(key)) return tireGeoCache.get(key);
    const prof = [], rIn = R * clamp(rimFrac, 0.3, 0.92);
    for (let i = 0; i <= 12; i++) {
      const a = i / 12 * Math.PI, ry = Math.sin(a), rz = Math.cos(a);
      prof.push(new THREE.Vector2(rIn + (R - rIn) * (0.5 + 0.5 * ry), rz * w / 2 * (0.88 + 0.12 * ry)));
    }
    const g = new THREE.LatheGeometry(prof, 28); g.rotateX(Math.PI / 2);
    tireGeoCache.set(key, g);
    return g;
  }

  // ---------------- materiais ----------------
  const MAT = new Map();
  function mat(key, fn) { let m = MAT.get(key); if (!m) { m = fn(); MAT.set(key, m); } return m; }
  const std = (o) => new THREE.MeshStandardMaterial(Object.assign({ roughness: 0.8, metalness: 0 }, o));
  R3.mat = mat; R3.std = std;
  R3.M = {
    dark: () => mat('dark', () => std({ color: srgb(0x1a1a1c), roughness: 0.7 })),
    steel: () => mat('steel', () => std({ color: srgb(0x9aa3ab), roughness: 0.35, metalness: 0.9 })),
    chrome: () => mat('chrome', () => std({ color: srgb(0xe6ecf0), roughness: 0.12, metalness: 1 })),
    rust: () => mat('rust', () => std({ color: srgb(0x7a3a1c), roughness: 0.95, metalness: 0.2, normalMap: getT('rock').normal })),
    rubber: () => mat('rubber', () => std({ color: srgb(0x1c1c1c), roughness: 0.9 })),
    wood: (hex) => mat('wood|' + hex, () => std({ color: srgb(hex), map: getT('wood').map, normalMap: getT('wood').normal, roughness: 0.85 })),
    plain: (hex, r, m) => mat('plain|' + hex + '|' + r + '|' + m, () => std({ color: srgb(hex), roughness: r === undefined ? 0.7 : r, metalness: m || 0 })),
    glow: (hex) => mat('glow|' + hex, () => new THREE.MeshBasicMaterial({ color: srgb(hex), toneMapped: false })),
    skin: () => mat('skin', () => std({ color: srgb(0xc68a5e), roughness: 0.6 }))
  };
  const M = R3.M;

  // ---------------- peças do carro ----------------
  const CELL = 0.5, S = CELL * 0.98; // célula e tamanho visível da peça
  const DEPTH = 1.1;                  // largura do carro (eixo z)
  R3.DEPTH = DEPTH;

  // cada modelo: lista de [geometria, material]; o renderizador junta por material
  function partModel(cat, part, design) {
    const L = [];
    const add = (g, m) => { L.push([g, m]); return g; };
    if (cat === 'piloto') {
      // banco + piloto de capacete com volante
      add(xf(roundBox(0.44, 0.08, 0.62, 0.03), 0, -0.19, 0), M.plain('#2a2a2e', 0.8));
      add(xf(roundBox(0.08, 0.42, 0.6, 0.03), -0.2, 0.02, 0, 0, 0, 0.12), M.plain('#2a2a2e', 0.8));
      add(xf(new THREE.CylinderGeometry(0.11, 0.13, 0.3, 10), -0.04, -0.02, 0, 0, 0, -0.2), M.plain('#2c5aa0', 0.75));      // tronco
      add(xf(new THREE.SphereGeometry(0.1, 14, 10), 0.0, 0.2, 0), M.plain('#f2c12e', 0.35, 0.1));                         // capacete
      add(xf(new THREE.BoxGeometry(0.05, 0.05, 0.16), 0.08, 0.2, 0), M.plain('#1c2430', 0.15, 0.4));                        // viseira
      add(xf(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), 0.08, 0.0, 0.12, 0, 0, -1.2), M.plain('#2c5aa0', 0.75));   // braços
      add(xf(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 6), 0.08, 0.0, -0.12, 0, 0, -1.2), M.plain('#2c5aa0', 0.75));
      add(xf(new THREE.TorusGeometry(0.09, 0.016, 6, 16), 0.2, 0.02, 0, 0, Math.PI / 2, 0.45), M.dark());                   // volante
      add(xf(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 6), 0.1, -0.13, 0.08, 0, 0, Math.PI / 2), M.plain('#22324a')); // pernas
      add(xf(new THREE.CylinderGeometry(0.045, 0.045, 0.26, 6), 0.1, -0.13, -0.08, 0, 0, Math.PI / 2), M.plain('#22324a'));
      add(xf(roundBox(S, 0.05, DEPTH, 0.02), 0, -S / 2 + 0.025, 0), M.plain('#3a3a3e', 0.6, 0.5)); // assoalho
      return L;
    }
    if (cat === 'vidro') {
      const frame = part.f || '#7a6a5a';
      for (const [px, py, w, h] of [[0, S / 2 - 0.02, S, 0.04], [0, -S / 2 + 0.02, S, 0.04], [S / 2 - 0.02, 0, 0.04, S], [-S / 2 + 0.02, 0, 0.04, S]])
        add(xf(new THREE.BoxGeometry(w, h, DEPTH), px, py, 0), M.plain(frame, 0.5, 0.4));
      const pane = mat('glass|' + part.id, () => {
        const g = parseCol(part.g), net = part.net;
        const m = std({ color: new THREE.Color(g[0], g[1], g[2]), roughness: part.ridges ? 0.35 : 0.04, metalness: 0, transparent: true,
          opacity: net ? 1 : clamp(g[3] * 0.85, 0.12, 0.85), envMapIntensity: 1.6, depthWrite: false });
        if (net) { m.map = getT(part.id === 'tela' ? 'net' : 'grate').map; m.alphaTest = 0.5; m.transparent = false; m.depthWrite = true; m.color = srgb(part.f); m.side = THREE.DoubleSide; m.metalness = 0.6; m.roughness = 0.4; }
        return m;
      });
      add(new THREE.BoxGeometry(S - 0.06, S - 0.06, DEPTH - 0.02), pane);
      if (part.net && part.id === 'aramado') add(new THREE.BoxGeometry(S - 0.07, S - 0.07, DEPTH - 0.04), mat('glass|janela2', () => std({ color: srgb(0xc8dce6), roughness: 0.05, transparent: true, opacity: 0.35, depthWrite: false })));
      return L;
    }
    if (cat === 'motor') return engineModel(part, add);
    if (cat === 'acessorios') return accessoryModel(part, add);
    // estrutura
    const st = part.style, pal = part.pal;
    switch (st) {
      case 'wood': {
        const m = M.wood(pal ? pal[0] : '#a8703a');
        for (let i = 0; i < 3; i++) add(xf(roundBox(S, S / 3 - 0.012, DEPTH, 0.012), 0, -S / 3 + i * S / 3, 0, 0, 0, (hash1(i + part.id.length) - 0.5) * 0.02), m);
        for (const zz of [DEPTH / 2 - 0.02, -DEPTH / 2 + 0.02]) for (const xx of [-S * 0.32, S * 0.32]) add(xf(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 6), xx, 0.02, zz, Math.PI / 2), M.steel()); // pregos
        return L;
      }
      case 'bamboo': {
        const m = mat('bamboo', () => std({ color: srgb(0x9ab84a), roughness: 0.5 }));
        for (let i = 0; i < 4; i++) add(xf(new THREE.CylinderGeometry(S / 8.4, S / 8.4, DEPTH, 8), 0, -S / 2 + S / 8 + i * S / 4, 0, Math.PI / 2), m);
        for (const zz of [-0.35, 0.35]) add(xf(new THREE.TorusGeometry(S / 2.3, 0.01, 4, 12), 0, 0, zz), mat('rope', () => std({ color: srgb(0xb89a68), roughness: 1 })));
        return L;
      }
      case 'foam': add(roundBox(S, S, DEPTH, 0.04), mat('foam', () => std({ color: srgb(0xf2f2ee), map: getT('foam').map, normalMap: getT('foam').normal, roughness: 1 }))); return L;
      case 'cardboard': add(roundBox(S, S, DEPTH, 0.015), mat('card', () => std({ color: srgb(0xffffff), map: getT('cardboard').map, normalMap: getT('cardboard').normal, roughness: 0.95 }))); return L;
      case 'brick': add(roundBox(S, S, DEPTH, 0.01), mat('brick|' + part.id, () => std({ color: srgb(pal[0]), map: getT('brick').map, normalMap: getT('brick').normal, roughness: 0.95 }))); return L;
      case 'concrete': add(roundBox(S, S, DEPTH, 0.015), mat('conc', () => std({ color: srgb(0xc4c0b8), map: getT('concrete').map, normalMap: getT('concrete').normal, roughness: 0.95 }))); return L;
      case 'mesh': {
        const m = mat('grate', () => std({ color: srgb(0x6a7078), map: getT('grate').map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.8 }));
        add(new THREE.BoxGeometry(S, S, DEPTH), m);
        return L;
      }
      case 'tank': add(roundBox(S, S, DEPTH, 0.06), mat('tank', () => std({ color: srgb(pal[0]), normalMap: getT('ribs').normal, roughness: 0.4 }))); return L;
      case 'mattress': add(roundBox(S, S, DEPTH, 0.08, 3), mat('matt', () => std({ color: srgb(0xe8e0c8), map: getT('mattress').map, normalMap: getT('mattress').normal, roughness: 0.95 }))); return L;
      case 'pipe': {
        const m = mat('pvc', () => std({ color: srgb(0xe8e8e8), roughness: 0.35 }));
        for (const yy of [-S / 4, S / 4]) add(xf(new THREE.CylinderGeometry(S / 4.2, S / 4.2, DEPTH, 14), 0, yy, 0, Math.PI / 2), m);
        for (const zz of [DEPTH / 2 - 0.03, -DEPTH / 2 + 0.03]) add(xf(new THREE.CylinderGeometry(S / 3.6, S / 3.6, 0.06, 14), 0, S / 4, zz, Math.PI / 2), m);
        return L;
      }
      case 'appliance': {
        add(roundBox(S, S, DEPTH, 0.05, 3), mat('enamel|' + pal[0], () => std({ color: srgb(pal[0]), roughness: 0.25, normalMap: getT('metal').normal, normalScale: new THREE.Vector2(0.4, 0.4) })));
        if (part.id === 'fogao') for (const xx of [-0.12, 0.12]) add(xf(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 10), xx, 0.15, DEPTH / 2, Math.PI / 2), M.dark());
        else add(xf(new THREE.BoxGeometry(0.03, 0.3, 0.03), S / 2 - 0.06, 0, DEPTH / 2 + 0.01), M.chrome());
        return L;
      }
      case 'tires': {
        const g = tireGeo(S / 2, S / 2.2, 0.55), m = mat('tireStack', () => std({ color: srgb(0x2a2a2a), map: getT('tire', 0).map, normalMap: getT('tire', 0).normal, roughness: 0.9 }));
        for (const zz of [-0.28, 0.28]) add(xf(g, 0, 0, zz, 0, 0, 0, 1, 1, 1.9), m);
        return L;
      }
      case 'rubber': add(roundBox(S, S, DEPTH, 0.04), mat('rubberBlk', () => std({ color: srgb(0x3a3a3a), map: getT('rubber').map, normalMap: getT('rubber').normal, roughness: 0.95 }))); return L;
      case 'carbon': add(roundBox(S, S, DEPTH, 0.03), mat('carbon|' + part.id, () => std({ color: srgb(part.id === 'nave' ? 0xd9dee2 : 0xffffff), map: part.id === 'nave' ? null : getT('carbon').map, normalMap: getT('carbon').normal, roughness: 0.22, metalness: part.id === 'nave' ? 0.7 : 0.2 }))); return L;
      default: { // metal pintável: metal, plate, brace, armor
        const paint = paintMat(design, part);
        if (st === 'brace') { // viga I
          add(new THREE.BoxGeometry(S, 0.06, DEPTH), paint, true); add(xf(new THREE.BoxGeometry(S, 0.06, DEPTH), 0, S / 2 - 0.03, 0), paint); add(xf(new THREE.BoxGeometry(S, 0.06, DEPTH), 0, -S / 2 + 0.03, 0), paint);
          add(xf(new THREE.BoxGeometry(S, S, 0.06), 0, 0, DEPTH / 2 - 0.03), paint); add(xf(new THREE.BoxGeometry(S, S, 0.06), 0, 0, -DEPTH / 2 + 0.03), paint);
          return L;
        }
        add(roundBox(S, S, DEPTH, st === 'armor' ? 0.035 : 0.02), paint);
        if (st === 'armor') for (const xx of [-0.18, 0.18]) for (const yy of [-0.18, 0.18]) for (const zz of [DEPTH / 2, -DEPTH / 2])
          add(xf(new THREE.SphereGeometry(0.018, 6, 4), xx, yy, zz), M.steel());
        return L;
      }
    }
  }
  // material da pintura (metal): textura do padrão + normal de amassados
  function paintMat(design, part) {
    const key = 'paint|' + design.id + '|' + part.style + '|' + (part.tint || '');
    return mat(key, () => {
      const chrome = design.pattern === 'chrome', matte = design.id === 'preto' || design.pattern === 'camo';
      let col = new THREE.Color(1, 1, 1);
      if (part.tint) col = new THREE.Color(1, 1, 1).lerp(new THREE.Color(part.tint), 0.35);
      if (part.style === 'armor') col.lerp(new THREE.Color('#5a6066'), 0.5);
      if (part.style === 'brace') col.lerp(new THREE.Color('#9aa6b0'), 0.25);
      const m = std({ color: col, map: R3.designTex(design), normalMap: part.style === 'plate' ? getT('plate').normal : getT('metal').normal,
        normalScale: new THREE.Vector2(0.6, 0.6), roughness: chrome ? 0.12 : matte ? 0.8 : 0.42, metalness: chrome ? 1 : 0.35 });
      m.userData.carUV = true; // u e v seguem a posição da peça no carro
      return m;
    });
  }

  // motores: um modelo por estilo, na cor da peça
  function engineModel(part, add) {
    const c = part.color || '#888888', body = M.plain(c, 0.45, 0.5), dk = M.dark(), st = M.steel();
    const W = DEPTH * 0.8;
    switch (part.style) {
      case 'blender': // base de liquidificador com copo
        add(xf(roundBox(0.4, 0.22, 0.4, 0.05), 0, -0.13, 0), body);
        add(xf(new THREE.CylinderGeometry(0.12, 0.09, 0.24, 12), 0, 0.1, 0), mat('jar', () => std({ color: srgb(0xd8f0ff), transparent: true, opacity: 0.45, roughness: 0.05, depthWrite: false })));
        add(xf(new THREE.CylinderGeometry(0.13, 0.13, 0.03, 12), 0, 0.23, 0), dk);
        break;
      case 'hamster': {
        add(xf(new THREE.TorusGeometry(0.2, 0.025, 6, 20), 0, 0, 0), st);
        for (let i = 0; i < 8; i++) add(xf(new THREE.CylinderGeometry(0.008, 0.008, 0.2, 4), Math.cos(i * 0.785) * 0.2, Math.sin(i * 0.785) * 0.2, 0, Math.PI / 2), st);
        add(xf(new THREE.SphereGeometry(0.08, 10, 8), 0, -0.1, 0, 0, 0, 0, 1.4, 0.9, 0.9), M.plain('#c8955a', 0.9));
        add(xf(new THREE.BoxGeometry(0.44, 0.05, W), 0, -0.22, 0), M.wood('#a8703a'));
        break;
      }
      case 'pedal':
        add(xf(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 20), 0, 0, 0.12, Math.PI / 2), st);
        add(xf(new THREE.BoxGeometry(0.26, 0.03, 0.03), 0, 0, 0.16, 0, 0, 0.7), dk);
        add(xf(new THREE.BoxGeometry(0.1, 0.03, 0.08), 0.1, 0.09, 0.2), dk);
        add(xf(new THREE.BoxGeometry(0.44, 0.04, W), 0, -0.22, 0), M.plain('#8a95a0', 0.5, 0.6));
        break;
      case 'electric': // motor elétrico com aletas
        add(xf(new THREE.CylinderGeometry(0.17, 0.17, W * 0.7, 18), 0, 0, 0, Math.PI / 2), body);
        for (let i = -3; i <= 3; i++) add(xf(new THREE.CylinderGeometry(0.19, 0.19, 0.015, 18), 0, 0, i * 0.08, Math.PI / 2), body);
        add(xf(new THREE.CylinderGeometry(0.05, 0.05, W, 8), 0, 0, 0, Math.PI / 2), st);
        add(xf(new THREE.BoxGeometry(0.36, 0.06, W * 0.6), 0, -0.2, 0), dk);
        break;
      case 'mower': case 'moto': case 'outboard': { // monocilíndrico com aletas
        add(xf(roundBox(0.36, 0.2, W * 0.6, 0.04), 0, -0.13, 0), body);
        for (let i = 0; i < 5; i++) add(xf(new THREE.BoxGeometry(0.22 - i * 0.02, 0.022, 0.26), 0.02, 0.0 + i * 0.045, 0), M.plain('#8a9096', 0.5, 0.7));
        add(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), 0.02, 0.25, 0), dk); // vela
        add(xf(new THREE.CylinderGeometry(0.08, 0.08, 0.05, 14), -0.12, -0.1, W * 0.32, Math.PI / 2), part.style === 'mower' ? M.plain('#1a1a1a') : st);
        break;
      }
      case 'boxer': // dois cabeçotes deitados (fusca/kombi)
        add(xf(roundBox(0.32, 0.26, W * 0.55, 0.04), 0, -0.08, 0), body);
        for (const zz of [W * 0.38, -W * 0.38]) { add(xf(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 12), 0, -0.06, zz, Math.PI / 2), M.plain('#7a7f86', 0.5, 0.6)); for (let i = 0; i < 4; i++) add(xf(new THREE.CylinderGeometry(0.12, 0.12, 0.012, 12), 0, -0.06, zz + (i - 1.5) * 0.035 * Math.sign(zz), Math.PI / 2), M.plain('#7a7f86', 0.5, 0.6)); }
        add(xf(new THREE.CylinderGeometry(0.07, 0.09, 0.12, 12), 0, 0.15, 0), dk);
        break;
      case 'radial': {
        add(xf(new THREE.CylinderGeometry(0.1, 0.1, 0.25, 14), 0, 0, 0, Math.PI / 2), body);
        for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; add(xf(new THREE.CylinderGeometry(0.045, 0.05, 0.16, 8), Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.04, 0, 0, a - Math.PI / 2), M.plain('#9aa3ab', 0.4, 0.8)); }
        add(xf(new THREE.ConeGeometry(0.06, 0.12, 10), 0, 0, 0.2, Math.PI / 2), st);
        break;
      }
      case 'steam':
        add(xf(new THREE.CylinderGeometry(0.17, 0.17, W * 0.8, 16), 0, -0.05, 0, Math.PI / 2), M.plain('#2a2a2a', 0.6, 0.5));
        for (const zz of [W * 0.4, -W * 0.4, 0]) add(xf(new THREE.CylinderGeometry(0.18, 0.18, 0.025, 16), 0, -0.05, zz, Math.PI / 2), M.plain(c, 0.3, 0.9));
        add(xf(new THREE.CylinderGeometry(0.05, 0.07, 0.22, 10), 0.08, 0.2, 0), M.plain('#1a1a1a'));
        break;
      case 'jet': {
        add(xf(new THREE.CylinderGeometry(0.2, 0.17, 0.48, 18, 1, true), 0, 0, 0, 0, 0, Math.PI / 2), mat('jetSkin|' + c, () => std({ color: srgb(c), roughness: 0.3, metalness: 0.8, side: THREE.DoubleSide })));
        add(xf(new THREE.CylinderGeometry(0.17, 0.17, 0.02, 18), 0.22, 0, 0, 0, 0, Math.PI / 2), dk);
        for (let i = 0; i < 10; i++) add(xf(new THREE.BoxGeometry(0.01, 0.16, 0.035), 0.21, 0, 0, i * 0.314), st);
        add(xf(new THREE.ConeGeometry(0.06, 0.1, 10), 0.2, 0, 0, 0, 0, -Math.PI / 2), st);
        add(xf(new THREE.CylinderGeometry(0.13, 0.11, 0.06, 16), -0.26, 0, 0, 0, 0, Math.PI / 2), M.plain('#3a3a3a', 0.4, 0.8));
        break;
      }
      default: { // inline6, diesel, v8 (bloco, cabeçote, filtro de ar)
        const big = part.style === 'diesel';
        add(xf(roundBox(0.44, 0.3, W * 0.7, 0.03), 0, -0.08, 0), body);
        if (part.style === 'v8') {
          for (const zz of [0.14, -0.14]) add(xf(roundBox(0.42, 0.08, 0.16, 0.02), 0, 0.1, zz, zz > 0 ? -0.5 : 0.5), M.plain('#c0c6cc', 0.3, 0.9));
          if (part.id === 'v8blower') { add(xf(roundBox(0.24, 0.14, 0.26, 0.03), 0, 0.2, 0), M.chrome()); add(xf(new THREE.BoxGeometry(0.2, 0.06, 0.14), 0, 0.3, 0), M.dark()); }
          else add(xf(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 18), 0, 0.2, 0), M.chrome());
        } else {
          add(xf(roundBox(0.42, 0.07, 0.3, 0.02), 0, 0.1, 0), M.plain(big ? '#3a3a3a' : '#c0392b', 0.4, 0.5));
          add(xf(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16), 0.06, 0.17, 0), M.chrome());
        }
        add(xf(new THREE.CylinderGeometry(0.06, 0.06, 0.04, 14), 0.23, -0.08, W * 0.25, 0, 0, Math.PI / 2), dk); // polia
        if (big) add(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.35, 8), -0.18, 0.2, -W * 0.3), M.plain('#2a2a2a', 0.5, 0.6)); // chaminé do diesel
        break;
      }
    }
    return L_of(add);
  }
  // pequena gambiarra para devolver a lista que o add está enchendo
  function L_of(add) { return add.__list; }

  function accessoryModel(part, add) {
    const c = part.pal || '#888888', W = DEPTH * 0.8;
    switch (part.style) {
      case 'mola': {
        const pts = []; for (let i = 0; i <= 80; i++) { const a = i / 80 * Math.PI * 2 * 5; pts.push(new THREE.Vector3(Math.cos(a) * 0.13, -0.2 + i / 80 * 0.38, Math.sin(a) * 0.13)); }
        const cur = new THREE.CatmullRomCurve3(pts);
        for (const zz of [0.28, -0.28]) add(xf(new THREE.TubeGeometry(cur, 120, 0.018, 5), 0, 0, zz), M.plain(c, 0.35, 0.85));
        add(xf(new THREE.BoxGeometry(0.4, 0.04, W), 0, -0.22, 0), M.dark());
        break;
      }
      case 'rojao': case 'foguete': {
        const big = part.style === 'foguete', r = big ? 0.11 : 0.07;
        for (const zz of big ? [0] : [0.2, -0.2]) {
          add(xf(new THREE.CylinderGeometry(r, r, 0.34, 14), 0.02, 0, zz, 0, 0, Math.PI / 2), M.plain(c, 0.4, big ? 0.7 : 0.1));
          add(xf(new THREE.ConeGeometry(r, 0.14, 14), 0.26, 0, zz, 0, 0, -Math.PI / 2), M.plain(big ? '#d62c1a' : '#f2f2f2', 0.4));
          add(xf(new THREE.CylinderGeometry(r * 0.7, r * 0.9, 0.06, 12), -0.18, 0, zz, 0, 0, Math.PI / 2), M.dark());
          if (big) for (let i = 0; i < 3; i++) add(xf(new THREE.BoxGeometry(0.1, 0.01, 0.12), -0.12, Math.cos(i * 2.1) * 0.12, zz + Math.sin(i * 2.1) * 0.12, i * 2.1), M.plain('#d62c1a', 0.5));
        }
        add(xf(new THREE.BoxGeometry(0.4, 0.03, W), 0, -0.2, 0), M.steel());
        break;
      }
      case 'asa': { // asa saindo pros dois lados
        const span = DEPTH + 1.3;
        add(xf(roundBox(0.46, 0.035, span, 0.015), 0, 0.05, 0, 0, 0, 0.06), M.plain(c, 0.55, part.id === 'asaalu' ? 0.8 : 0.1));
        add(xf(new THREE.BoxGeometry(0.04, 0.2, 0.04), 0, -0.07, 0), M.dark());
        break;
      }
      case 'tanque':
        add(xf(roundBox(0.34, 0.4, W * 0.7, 0.05), 0, -0.03, 0), M.plain(c, 0.45, 0.1));
        add(xf(new THREE.CylinderGeometry(0.03, 0.03, 0.06, 8), 0.1, 0.2, 0), M.dark());
        add(xf(new THREE.BoxGeometry(0.2, 0.03, 0.08), -0.04, 0.19, 0), M.plain(c, 0.45));
        break;
      case 'lastro':
        add(xf(roundBox(0.42, 0.26, W * 0.8, 0.04), 0, -0.1, 0), M.plain(c, 0.6, 0.6));
        if (part.id === 'bigorna') add(xf(new THREE.ConeGeometry(0.08, 0.2, 4), 0.25, 0.08, 0, 0, 0, -Math.PI / 2), M.plain(c, 0.6, 0.6));
        break;
      case 'giro':
        for (let i = 0; i < 3; i++) add(xf(new THREE.TorusGeometry(0.17, 0.012, 6, 24), 0, 0, 0, i * 1.05, i * 0.7, 0), M.plain(c, 0.3, 0.9));
        add(new THREE.SphereGeometry(0.06, 10, 8), M.chrome());
        break;
      case 'ima': {
        const g = new THREE.TorusGeometry(0.13, 0.05, 8, 16, Math.PI);
        add(xf(g, 0, 0.02, 0, 0, 0, Math.PI), M.plain(c, 0.4, 0.3));
        for (const xx of [-0.13, 0.13]) add(xf(new THREE.BoxGeometry(0.1, 0.08, 0.1), xx, 0.06, 0), M.plain('#d9dee2', 0.3, 0.9));
        break;
      }
      case 'compressor':
        add(xf(new THREE.TorusGeometry(0.11, 0.06, 8, 18), 0, 0, 0), M.plain(c, 0.35, 0.85));
        add(xf(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 10), 0, 0, 0.1, Math.PI / 2), M.steel());
        break;
      case 'airbag':
        add(xf(new THREE.SphereGeometry(0.2, 14, 10), 0, 0, 0, 0, 0, 0, 1.1, 0.9, 2.2), M.plain(c, 0.7));
        break;
      default:
        add(roundBox(0.4, 0.4, W * 0.7, 0.04), M.plain(c, 0.5));
    }
    return L_of(add);
  }

  // embrulha partModel para que engineModel/accessoryModel devolvam a mesma lista
  const _partModel = partModel;
  R3.partModel = function (cat, part, design) {
    if (cat === 'motor' || cat === 'acessorios') {
      const L = [];
      const add = (g, m) => { L.push([g, m]); return g; };
      add.__list = L;
      return cat === 'motor' ? engineModel(part, add) : accessoryModel(part, add);
    }
    return _partModel(cat, part, design);
  };

  // roda: pneu (dos dois lados do carro) com aro, raios, calota ou cravos
  R3.wheelModel = function (part) {
    const R = part.radius, lk = part.look || {}, w = clamp(R * 0.62, 0.09, 0.34);
    const L = [];
    const style = lk.knobs ? 2 : lk.white ? 1 : 0;
    const tm = mat('tire|' + part.id, () => {
      const t = getT('tire', style), m = std({ color: srgb(lk.tire || '#222222').multiplyScalar(4.5), map: t.map, normalMap: t.normal, roughness: 0.9, side: THREE.DoubleSide });
      if (part.id === 'pilates') { m.map = null; m.normalMap = null; m.color = srgb(lk.tire); m.roughness = 0.4; }
      if (part.id === 'carretel' || part.id === 'carroca') { m.map = getT('wood').map; m.color = srgb(lk.tire).multiplyScalar(1.4); }
      return m;
    });
    const rimMat = M.plain(lk.rim || '#999999', 0.35, part.id === 'carretel' || part.id === 'carroca' ? 0 : 0.8);
    const rimR = R * clamp(lk.rimR || 0.55, 0.3, 0.9);
    if (part.id === 'pilates') { L.push([new THREE.SphereGeometry(R, 20, 14), tm]); return { list: L, w: R * 2 }; }
    L.push([tireGeo(R, w, lk.rimR || 0.55), tm]);
    if (lk.spokes) {
      L.push([xf(new THREE.TorusGeometry(rimR * 0.97, R * 0.04, 6, 24), 0, 0, 0), rimMat]);
      for (let i = 0; i < lk.spokes; i++) L.push([xf(new THREE.CylinderGeometry(R * 0.018, R * 0.018, rimR * 1.9, 4), 0, 0, 0, 0, 0, i / lk.spokes * Math.PI), rimMat]);
      L.push([xf(new THREE.CylinderGeometry(R * 0.12, R * 0.12, w * 0.6, 10), 0, 0, 0, Math.PI / 2), M.plain(lk.hub || '#666666', 0.4, 0.6)]);
    } else {
      L.push([xf(new THREE.CylinderGeometry(rimR, rimR, w * 0.6, 20), 0, 0, 0, Math.PI / 2), rimMat]);
      if (lk.cap) for (const s of [1, -1]) L.push([xf(new THREE.SphereGeometry(rimR * 0.85, 18, 6, 0, Math.PI * 2, 0, 0.6), 0, 0, s * (w * 0.3 - rimR * 0.85 * Math.cos(0.6)), s * Math.PI / 2), M.chrome()]);
      if (lk.holes) for (let k = 0; k < 4; k++) for (const s of [1, -1]) L.push([xf(new THREE.CylinderGeometry(rimR * 0.15, rimR * 0.15, 0.01, 8), Math.cos(k * 1.571 + 0.78) * rimR * 0.58, Math.sin(k * 1.571 + 0.78) * rimR * 0.58, s * w * 0.305, Math.PI / 2), M.dark()]);
      if (lk.chevron) for (let k = 0; k < 6; k++) for (const s of [1, -1]) L.push([xf(new THREE.BoxGeometry(rimR * 0.5, 0.02, 0.012), Math.cos(k * 1.047) * rimR * 0.5, Math.sin(k * 1.047) * rimR * 0.5, s * w * 0.31, 0, 0, k * 1.047), M.plain('#2a2a2a', 0.6, 0.4)]);
      L.push([xf(new THREE.CylinderGeometry(rimR * 0.2, rimR * 0.2, w * 0.66, 10), 0, 0, 0, Math.PI / 2), M.plain(lk.hub || '#777777', 0.4, 0.7)]);
    }
    if (lk.knobs) { // cravos de verdade em volta da banda
      const n = lk.knobs * 2, kg = new THREE.BoxGeometry(R * 0.16, R * 0.1, w * 0.4);
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; for (const zz of [w * 0.22, -w * 0.22]) L.push([xf(kg, Math.cos(a) * R * 0.99, Math.sin(a) * R * 0.99, zz + (i % 2 ? 0.02 : -0.02), 0, 0, a), tm]); }
    }
    return { list: L, w };
  };

  // ---------------- obstáculos ----------------
  // polígono da física -> sólido extrudado no eixo z
  function extrudePoly(verts, depth, bevel) {
    const s = new THREE.Shape();
    verts.forEach((p, i) => (i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1])));
    s.closePath();
    const b = bevel || 0;
    const g = new THREE.ExtrudeGeometry(s, { depth: depth - b * 2, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b * 0.6, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -(depth - b * 2) / 2);
    return g;
  }
  R3.extrudePoly = extrudePoly;
  // pedra: polígono extrudado e amassado com ruído (o contorno lateral continua o da física)
  R3.rockGeo = function (verts, depth, seed) {
    const g = extrudePoly(verts, depth, 0.12);
    const ng = g.toNonIndexed ? g : g;
    const p = ng.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), zz = z / (depth / 2);
      const k = 1 - 0.35 * zz * zz; // afina nas pontas (frente e fundo)
      p.setXYZ(i, x * (0.85 + 0.15 * k) + noise2(y * 3 + seed, z * 3) * 0.05, y * (0.7 + 0.3 * k) + noise2(x * 3, z * 3 + seed) * 0.05 - (1 - k) * 0.05, z * (0.9 + noise2(x * 2 + seed, y * 2) * 0.1));
    }
    ng.computeVertexNormals();
    return ng;
  };

  R3.helpers = { tireGeo };
})(typeof window !== 'undefined' ? window : globalThis);
