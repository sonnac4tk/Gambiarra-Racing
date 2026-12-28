/* Gambiarra Racing - pixel art feita no código (peças, obstáculos, moedas e cenários)
 * Tudo é desenhado pixel a pixel em canvases pequenos e depois ampliado sem suavização. */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  const PPM = 24;                 // pixels por metro na tela de baixa resolução
  const CPX = 12;                 // pixels de uma célula da grade (0,5 m)

  // ---------- utilidades de cor ----------
  function hex(c) { const n = parseInt(c.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgb(a) { return 'rgb(' + (a[0] | 0) + ',' + (a[1] | 0) + ',' + (a[2] | 0) + ')'; }
  function mix(c1, c2, t) { const a = hex(c1), b = hex(c2); return '#' + [0, 1, 2].map(i => Math.round(a[i] + (b[i] - a[i]) * t).toString(16).padStart(2, '0')).join(''); }
  function shade(c, t) { return t >= 0 ? mix(c, '#ffffff', t) : mix(c, '#000000', -t); }
  function rng(seed) { return GR.mulberry32 ? GR.mulberry32(seed) : Math.random; }

  function canvas(w, h) {
    const cv = (typeof document !== 'undefined') ? document.createElement('canvas') : null;
    cv.width = w; cv.height = h;
    const x = cv.getContext('2d');
    x.imageSmoothingEnabled = false;
    return { cv, x, px(xx, yy, c) { x.fillStyle = c; x.fillRect(xx, yy, 1, 1); }, rect(xx, yy, ww, hh, c) { x.fillStyle = c; x.fillRect(xx, yy, ww, hh); } };
  }

  const CACHE = new Map();
  function cached(key, fn) { let v = CACHE.get(key); if (!v) { v = fn(); CACHE.set(key, v); } return v; }

  const K = '#1c1712';   // contorno escuro

  // ---------- blocos da carroceria (12x12) ----------
  // cores de metal pintável: vêm da pintura, puxadas para a cor do material
  function metalColors(design, part) {
    let [base, light, dark] = design.colors;
    if (part.tint) { base = mix(base, part.tint, 0.35); light = mix(light, part.tint, 0.35); dark = mix(dark, part.tint, 0.35); }
    if (part.style === 'armor') return [mix(base, '#3a3f44', 0.55), mix(light, '#5d646b', 0.55), mix(dark, '#16191c', 0.5)];
    if (part.style === 'brace') return [mix(base, '#7d8a96', 0.25), mix(light, '#c5ced6', 0.25), mix(dark, '#3a434b', 0.25)];
    return [base, light, dark];
  }

  // detalhes da pintura por cima do metal
  function paintDecal(g, d, c, r, x0, y0) {
    const R = rng((c + 3) * 73 + (r + 5) * 197);
    const [A, B, D] = d.colors;
    switch (d.pattern) {
      case 'rust':
        for (let i = 0; i < 3; i++) g.rect(x0 + 2 + Math.floor(R() * 7), y0 + 2 + Math.floor(R() * 7), 2, 1, '#6e3519');
        break;
      case 'flames': {
        const cols = d.flameCols || ['#ffd200', '#ff8a00', '#e23b00'];
        for (let i = 0; i < 4; i++) {
          const fx = x0 + 2 + Math.floor(R() * 7), fy = y0 + 4 + Math.floor(R() * 5);
          g.rect(fx, fy, 3, 1, cols[i % 3]); g.rect(fx + 1, fy - 1, 2, 1, cols[(i + 1) % 3]); g.px(fx + 3, fy - 2, cols[0]);
        }
        break;
      }
      case 'camo': {
        const cols = d.camoCols || ['#2f3a1c', '#8a7a4a', '#6b7f3a'];
        for (let i = 0; i < 4; i++) g.rect(x0 + 1 + Math.floor(R() * 8), y0 + 1 + Math.floor(R() * 8), 2 + Math.floor(R() * 2), 2, cols[i % cols.length]);
        break;
      }
      case 'tape':
        if ((c + r) % 2 === 0) for (let i = 0; i < 10; i++) { g.px(x0 + 1 + i, y0 + 1 + i, B); if (i < 9) g.px(x0 + 2 + i, y0 + 1 + i, shade(B, 0.2)); }
        break;
      case 'rainbow': {
        const arco = d.id === 'arcoirisneon' ? ['#ff4a9a', '#ffcd38', '#3aff6a', '#41a6f6', '#b04aff'] : ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad'];
        const col = arco[(r + c) % arco.length];
        g.rect(x0 + 1, y0 + 1, 10, 10, col); g.rect(x0 + 1, y0 + 1, 10, 1, shade(col, 0.35));
        break;
      }
      case 'stripes': g.rect(x0 + 1, y0 + 4, 10, 1, B); g.rect(x0 + 1, y0 + 7, 10, 1, B); break;
      case 'dots': for (let i = 0; i < 3; i++) { const x = x0 + 2 + Math.floor(R() * 7), y = y0 + 2 + Math.floor(R() * 7); g.rect(x, y, 2, 2, B); } break;
      case 'checker': for (let yy = 0; yy < 3; yy++) for (let xx = 0; xx < 3; xx++) if ((xx + yy + c + r) % 2) g.rect(x0 + 1 + xx * 3 + (xx === 2 ? 1 : 0), y0 + 1 + yy * 3 + (yy === 2 ? 1 : 0), 3, 3, B); break;
      case 'zebra': for (let i = 0; i < 3; i++) { const o = (i * 4 + c * 2) % 10; for (let k = 0; k < 10; k++) { const x = x0 + 1 + ((o + k) % 10), y = y0 + 1 + k; g.px(x, y, B); } } break;
      case 'onca': for (let i = 0; i < 3; i++) { const x = x0 + 2 + Math.floor(R() * 6), y = y0 + 2 + Math.floor(R() * 6); g.rect(x, y, 3, 2, D); g.px(x + 1, y, A); } break;
      case 'chrome': g.rect(x0 + 2, y0 + 3, 7, 1, B); g.rect(x0 + 3, y0 + 4, 3, 1, '#ffffff'); break;
    }
  }

  function frame(g, x0, y0, A, B, a) {
    g.rect(x0, y0, 12, 12, K);
    g.rect(x0 + 1, y0 + 1, 10, 10, A);
    g.rect(x0 + 1, y0 + 1, 10, 1, B); g.rect(x0 + 1, y0 + 1, 1, 10, B);
    g.rect(x0 + 1, y0 + 10, 10, 1, a); g.rect(x0 + 10, y0 + 1, 1, 10, a);
  }

  function drawStructure(g, part, design, c, r, x0, y0) {
    const pal = part.pal || ['#888', '#aaa', '#555'];
    const [A, B, a] = pal;
    const P = (x, y, col) => g.px(x0 + x, y0 + y, col), Rc = (x, y, w, h, col) => g.rect(x0 + x, y0 + y, w, h, col);
    switch (part.style) {
      case 'wood':
        Rc(0, 0, 12, 12, K);
        for (let row = 0; row < 3; row++) { const yy = 1 + row * 4 - (row === 2 ? 1 : 0); Rc(1, yy, 10, 3, A); Rc(1, yy, 10, 1, B); Rc(1, yy + 2, 10, 1, a); }
        P(2, 2, '#4a4a4a'); P(9, 2, '#4a4a4a'); P(2, 9, '#4a4a4a'); P(9, 9, '#4a4a4a'); P(5, 6, a); P(6, 6, a);
        return;
      case 'foam':
        frame(g, x0, y0, A, B, a);
        for (let i = 0; i < 6; i++) P(2 + (i * 3) % 8, 2 + Math.floor(i * 1.6) % 8, a);
        return;
      case 'cardboard':
        frame(g, x0, y0, A, B, a);
        for (let x = 2; x < 10; x += 2) Rc(x, 2, 1, 8, a);
        Rc(1, 5, 10, 2, '#c8ccd0');
        return;
      case 'bamboo':
        Rc(0, 0, 12, 12, K);
        for (let i = 0; i < 3; i++) { Rc(1 + i * 4, 1, 3, 10, A); Rc(1 + i * 4, 1, 1, 10, B); Rc(1 + i * 4, 4 + (i % 2) * 2, 3, 1, a); Rc(1 + i * 4, 8 - (i % 2), 3, 1, a); }
        return;
      case 'brick':
        Rc(0, 0, 12, 12, '#d8cfc0');
        for (let row = 0; row < 4; row++) {
          const y = row * 3, off = (row % 2) * 3;
          for (let x = -off; x < 12; x += 6) { const x0b = Math.max(0, x), x1b = Math.min(12, x + 5); if (x1b > x0b) { Rc(x0b, y, x1b - x0b, 2, A); Rc(x0b, y, x1b - x0b, 1, B); } }
        }
        Rc(0, 0, 12, 1, K); Rc(0, 11, 12, 1, K); Rc(0, 0, 1, 12, K); Rc(11, 0, 1, 12, K);
        return;
      case 'mesh':
        for (let i = 0; i < 12; i += 3) { Rc(i, 0, 1, 12, A); Rc(0, i, 12, 1, A); }
        Rc(0, 0, 12, 1, K); Rc(0, 11, 12, 1, K); Rc(0, 0, 1, 12, K); Rc(11, 0, 1, 12, K);
        return;
      case 'tank':
        frame(g, x0, y0, A, B, a);
        Rc(1, 3, 10, 1, a); Rc(1, 7, 10, 1, a);
        return;
      case 'mattress':
        frame(g, x0, y0, A, B, a);
        for (let k = 0; k < 4; k++) { P(3 + (k % 2) * 5, 3 + Math.floor(k / 2) * 5, a); P(4 + (k % 2) * 5, 4 + Math.floor(k / 2) * 5, '#c04a6a'); }
        return;
      case 'pipe':
        Rc(0, 0, 12, 12, K);
        for (let i = 0; i < 2; i++) { Rc(1, 1 + i * 5, 10, 4, A); Rc(1, 1 + i * 5, 10, 1, B); Rc(1, 4 + i * 5, 10, 1, a); }
        Rc(1, 10, 10, 1, '#5a5a5a');
        return;
      case 'appliance':
        frame(g, x0, y0, A, B, a);
        if (part.id === 'fogao') { for (const [x, y] of [[3, 3], [7, 3], [3, 7], [7, 7]]) { Rc(x, y, 2, 2, '#2a2a2a'); } }
        else { Rc(9, 3, 1, 6, '#8a95a0'); P(3, 3, '#d62c1a'); P(4, 4, '#ffcd38'); }
        return;
      case 'concrete':
        frame(g, x0, y0, A, B, a);
        for (let i = 0; i < 8; i++) P(2 + (i * 5) % 8, 2 + (i * 3) % 8, i % 2 ? a : B);
        return;
      case 'tires':
        Rc(0, 0, 12, 12, K);
        for (let i = 0; i < 3; i++) { Rc(1, 1 + i * 4 - (i === 2 ? 1 : 0), 10, 3, A); Rc(2, 2 + i * 4 - (i === 2 ? 1 : 0), 8, 1, '#0c0c0c'); Rc(1, 1 + i * 4 - (i === 2 ? 1 : 0), 10, 1, B); }
        return;
      case 'rubber':
        frame(g, x0, y0, A, B, a);
        for (let x = 2; x < 10; x += 3) Rc(x, 2, 1, 8, '#101010');
        return;
      case 'carbon':
        frame(g, x0, y0, A, B, a);
        for (let y = 1; y < 11; y++) for (let x = 1; x < 11; x++) if (((x >> 1) + (y >> 1)) % 2) P(x, y, a);
        Rc(2, 2, 7, 1, B);
        if (part.id === 'nave') { P(5, 6, '#41a6f6'); P(6, 6, '#73eff7'); }
        return;
    }
    // metais pintáveis: metal, plate (chapa xadrez), brace (viga), armor (blindagem)
    const [MA, MB, Ma] = metalColors(design, part);
    frame(g, x0, y0, MA, MB, Ma);
    paintDecal(g, design, c, r, x0, y0);
    const rivet = shade(MB, 0.3);
    if (part.style === 'metal') {
      for (const [xx, yy] of [[2, 2], [9, 2], [2, 9], [9, 9]]) P(xx, yy, rivet);
    } else if (part.style === 'plate') {
      for (let y = 2; y < 10; y += 3) for (let x = 2 + (y % 2); x < 10; x += 3) { P(x, y, MB); P(x + 1, y + 1, Ma); }
    } else if (part.style === 'brace') {
      for (let i = 2; i < 10; i++) { P(i, i, Ma); P(11 - i, i, Ma); }
      P(2, 2, rivet); P(9, 9, rivet);
      if (part.id === 'trilho' || part.id === 'vigah') { Rc(1, 5, 10, 2, Ma); }
    } else if (part.style === 'armor') {
      Rc(1, 5, 10, 1, Ma); Rc(1, 6, 10, 1, MB);
      for (const [xx, yy] of [[2, 2], [5, 2], [9, 2], [2, 8], [5, 8], [9, 8]]) P(xx, yy, rivet);
      if (part.id === 'cofre') { Rc(4, 3, 4, 4, Ma); P(5, 4, '#ffcd38'); P(6, 5, '#ffcd38'); }
      if (part.id === 'casco' || part.id === 'tanque') for (let x = 2; x < 10; x += 2) P(x, 9, rivet);
    }
  }

  function drawGlass(g, p, x0, y0) {
    g.rect(x0, y0, 12, 12, K);
    g.rect(x0 + 1, y0 + 1, 10, 10, p.f || '#888');
    const m = p.thick ? 3 : 2;
    g.x.clearRect(x0 + m, y0 + m, 12 - 2 * m, 12 - 2 * m);
    g.rect(x0 + m, y0 + m, 12 - 2 * m, 12 - 2 * m, p.g || 'rgba(200,230,255,0.5)');
    if (p.ridges) for (let xx = x0 + m; xx < x0 + 12 - m; xx += 2) g.rect(xx, y0 + m, 1, 12 - 2 * m, 'rgba(255,255,255,0.35)');
    if (p.net) for (let i = m; i < 12 - m; i += 2) { g.rect(x0 + i, y0 + m, 1, 12 - 2 * m, 'rgba(140,150,160,0.8)'); g.rect(x0 + m, y0 + i, 12 - 2 * m, 1, 'rgba(140,150,160,0.8)'); }
    for (let i = 0; i < 4; i++) g.px(x0 + 8 - i - (m - 2), y0 + m + i, p.s || '#fff');
  }

  function drawPilot(g, x0, y0) {
    g.rect(x0 + 1, y0 + 9, 10, 3, K); g.rect(x0 + 2, y0 + 10, 8, 1, '#8c1d1d');
    g.rect(x0 + 1, y0 + 3, 3, 7, K); g.rect(x0 + 2, y0 + 4, 1, 6, '#8c1d1d');
    g.rect(x0 + 4, y0 + 6, 5, 4, '#2c5aa0'); g.rect(x0 + 4, y0 + 6, 5, 1, '#3d73c4');
    g.rect(x0 + 8, y0 + 7, 2, 1, '#2c5aa0'); g.px(x0 + 10, y0 + 7, '#e0a87a');
    g.rect(x0 + 10, y0 + 5, 1, 4, '#3a3a3a');
    g.rect(x0 + 4, y0 + 1, 5, 5, K);
    g.rect(x0 + 5, y0 + 2, 3, 3, '#e0a87a');
    g.rect(x0 + 4, y0 + 1, 5, 2, '#f2c12e'); g.rect(x0 + 5, y0 + 1, 3, 1, '#ffe27a');
    g.rect(x0 + 7, y0 + 3, 2, 1, '#22333b'); g.px(x0 + 8, y0 + 3, '#9fe3ff');
  }

  function drawEngine(g, part, x0, y0) {
    const R = (x, y, w, h, c) => g.rect(x0 + x, y0 + y, w, h, c);
    const C = part.color || '#888', CL = shade(C, 0.3), CD = shade(C, -0.35);
    switch (part.style) {
      case 'blender':
        R(3, 0, 6, 7, K); R(4, 1, 4, 5, part.id === 'espremedor' ? '#ffd08a' : '#cfe8f5'); R(7, 1, 1, 5, '#9cc8e0'); R(5, 3, 2, 1, '#8a8f94');
        R(2, 7, 8, 4, K); R(3, 8, 6, 2, C); R(5, 9, 1, 1, '#e74c3c'); R(1, 11, 10, 1, K);
        break;
      case 'mower':
        R(2, 2, 8, 5, K); R(3, 3, 6, 3, C); R(3, 3, 6, 1, CL);
        R(1, 7, 10, 4, K); R(2, 8, 8, 2, '#7f8c8d'); R(5, 8, 1, 2, '#2b2b2b'); R(9, 1, 1, 3, '#3a3a3a');
        R(0, 11, 12, 1, '#5a5a5a');
        break;
      case 'boxer':
        R(1, 2, 10, 9, K); R(2, 3, 8, 7, C); R(2, 3, 8, 1, CL);
        for (let i = 3; i < 10; i += 2) R(i, 5, 1, 4, CD);
        R(4, 0, 4, 2, K); R(5, 1, 2, 1, '#4a4a4a');
        break;
      case 'inline6':
        R(0, 3, 12, 8, K); R(1, 4, 10, 6, C); R(1, 4, 10, 1, CL);
        for (let i = 1; i < 11; i += 2) R(i, 2, 1, 2, '#d9d9d9');
        R(4, 0, 4, 2, K); R(5, 0, 2, 1, '#5a5a5a'); R(2, 8, 8, 1, CD);
        break;
      case 'v8':
        R(0, 4, 12, 8, K); R(1, 5, 10, 6, '#b7b7b7'); R(1, 5, 10, 1, '#f2f2f2'); R(1, 9, 10, 1, '#7d8790');
        R(3, 1, 6, 4, K); R(4, 2, 4, 2, C === '#b7b7b7' ? '#d62c1a' : C); R(5, 0, 2, 1, '#8a8a8a');
        R(0, 7, 1, 3, '#9aa'); R(11, 7, 1, 3, '#9aa');
        if (part.id === 'v8blower') { R(1, 1, 3, 3, K); R(2, 2, 1, 1, C); R(8, 1, 3, 3, K); R(9, 2, 1, 1, C); }
        break;
      case 'jet':
        R(0, 3, 12, 7, K); R(1, 4, 10, 5, '#9aa3ab'); R(1, 4, 10, 1, '#dfe5ea'); R(1, 8, 10, 1, '#5d666e');
        R(10, 3, 2, 7, '#3a3a3a'); R(10, 5, 1, 3, '#c0c6cc');
        R(0, 4, 1, 5, C); R(3, 10, 6, 2, '#5a5a5a'); R(4, 5, 3, 1, C);
        break;
      case 'electric':
        R(1, 2, 10, 9, K); R(2, 3, 8, 7, C); R(2, 3, 8, 1, CL); R(2, 9, 8, 1, CD);
        R(5, 4, 2, 2, '#ffcd38'); R(4, 6, 2, 1, '#ffcd38'); R(6, 6, 1, 2, '#ffcd38');
        R(0, 5, 1, 3, '#c87a3a'); R(11, 5, 1, 3, '#c87a3a');
        break;
      case 'moto':
        R(2, 1, 7, 8, K); R(3, 2, 5, 6, C);
        for (let y = 2; y < 8; y += 2) R(2, y, 7, 1, '#8a95a0');
        R(1, 8, 10, 3, K); R(2, 9, 8, 1, '#5a5a5a'); R(9, 4, 3, 1, '#9aa');
        break;
      case 'outboard':
        R(3, 0, 6, 6, K); R(4, 1, 4, 4, C); R(4, 1, 4, 1, CL);
        R(5, 6, 2, 4, '#3a3a3a'); R(2, 10, 8, 2, K); R(3, 10, 2, 1, '#c9a227'); R(7, 10, 2, 1, '#c9a227');
        break;
      case 'diesel':
        R(0, 3, 11, 9, K); R(1, 4, 9, 7, C); R(1, 4, 9, 1, CL); R(1, 9, 9, 1, CD);
        for (let i = 2; i < 9; i += 2) R(i, 6, 1, 2, CD);
        R(9, 0, 3, 5, K); R(10, 0, 1, 4, '#3a3a3a');
        break;
      case 'radial':
        for (let k = 0; k < 9; k++) { const an = k / 9 * Math.PI * 2; R(Math.round(5 + Math.cos(an) * 4), Math.round(5 + Math.sin(an) * 4), 2, 2, k % 2 ? C : CD); }
        R(4, 4, 4, 4, K); R(5, 5, 2, 2, '#c0392b');
        break;
      case 'steam':
        R(1, 3, 10, 8, K); R(2, 4, 8, 6, C); R(2, 4, 8, 1, CL); R(2, 7, 8, 1, CD);
        R(7, 0, 3, 4, K); R(8, 0, 1, 3, '#3a3a3a'); R(3, 6, 2, 2, '#ff6a00'); R(1, 11, 10, 1, '#5a3a1a');
        break;
      case 'hamster':
        for (let k = 0; k < 16; k++) { const an = k / 16 * Math.PI * 2; g.px(x0 + Math.round(6 + Math.cos(an) * 5), y0 + Math.round(6 + Math.sin(an) * 5), '#9aa3ab'); }
        R(4, 6, 4, 3, C); R(7, 6, 1, 1, '#ff9ab0'); R(5, 5, 2, 1, C); R(6, 9, 1, 1, K); R(4, 9, 1, 1, K);
        R(5, 11, 2, 1, K);
        break;
      case 'pedal':
        R(4, 4, 4, 4, K); R(5, 5, 2, 2, C);
        R(2, 2, 2, 3, '#3a3a3a'); R(8, 7, 2, 3, '#3a3a3a'); R(0, 1, 4, 1, '#2a2a2a'); R(8, 10, 4, 1, '#2a2a2a');
        for (let x = 0; x < 12; x += 2) R(x, 6, 1, 1, '#5a5a5a');
        break;
      default:
        R(1, 2, 10, 9, K); R(2, 3, 8, 7, C);
    }
  }

  function drawAccessory(g, part, x0, y0) {
    const R = (x, y, w, h, c) => g.rect(x0 + x, y0 + y, w, h, c);
    const C = part.pal || '#9aa3ab', CL = shade(C, 0.35), CD = shade(C, -0.35);
    switch (part.style) {
      case 'mola':
        R(1, 0, 10, 2, K); R(2, 0, 8, 1, '#5a5a5a');
        for (let i = 0; i < 4; i++) { R(2, 2 + i * 2, 8, 1, K); R(3, 2 + i * 2, 6, 1, i % 2 ? C : CL); R(i % 2 ? 2 : 9, 3 + i * 2, 1, 1, C); }
        R(1, 10, 10, 2, K); R(2, 10, 8, 1, '#5a5a5a');
        break;
      case 'rojao':
        R(1, 4, 10, 5, K); R(2, 5, 8, 3, C); R(4, 5, 1, 3, '#f1c40f'); R(7, 5, 1, 3, '#f1c40f');
        R(0, 5, 2, 3, '#5a5a5a'); R(10, 5, 2, 3, '#e8d39a'); R(11, 3, 1, 2, '#3a3a3a');
        break;
      case 'foguete':
        R(1, 3, 9, 6, K); R(2, 4, 7, 4, C); R(2, 4, 7, 1, CL); R(9, 4, 2, 4, K); R(9, 5, 2, 2, '#d62c1a');
        R(0, 4, 2, 4, '#3a3a3a'); R(2, 1, 3, 3, K); R(3, 2, 2, 1, '#b13e53'); R(2, 8, 3, 3, K); R(3, 9, 2, 1, '#b13e53');
        R(5, 5, 2, 2, '#3b5dc9');
        break;
      case 'asa':
        for (let i = 0; i < 6; i++) R(1 + i, 5 - Math.floor(i / 2), Math.max(1, 11 - i), 1, C);
        R(0, 6, 12, 3, K); R(1, 6, 10, 2, C); R(1, 7, 10, 1, CD);
        R(1, 3, 6, 3, C); R(0, 3, 1, 3, K); R(1, 2, 6, 1, K);
        R(1, 9, 10, 1, '#7a5230');
        break;
      case 'tanque':
        R(2, 1, 8, 11, K); R(3, 2, 6, 9, C); R(3, 2, 6, 1, CL); R(3, 6, 6, 1, CD);
        R(4, 0, 3, 2, K); R(5, 0, 1, 1, '#c9a227');
        break;
      case 'lastro':
        if (part.id === 'bigorna') { R(0, 2, 12, 4, K); R(1, 3, 10, 2, C); R(4, 6, 4, 3, K); R(2, 9, 8, 3, K); R(3, 10, 6, 1, C); R(0, 2, 3, 1, CL); }
        else { R(1, 3, 10, 8, K); R(2, 4, 8, 6, C); R(2, 4, 8, 1, CL); R(4, 6, 1, 2, '#ffffff'); R(5, 6, 1, 1, '#ffffff'); R(7, 6, 1, 2, '#ffffff'); R(8, 7, 1, 1, '#ffffff'); }
        break;
      case 'giro':
        for (let k = 0; k < 20; k++) { const an = k / 20 * Math.PI * 2; g.px(x0 + Math.round(6 + Math.cos(an) * 5), y0 + Math.round(6 + Math.sin(an) * 5), C); }
        R(5, 1, 2, 10, CD); R(1, 5, 10, 2, CL); R(5, 5, 2, 2, K);
        break;
      case 'ima':
        R(1, 1, 4, 10, K); R(7, 1, 4, 10, K); R(1, 8, 10, 3, K);
        R(2, 2, 2, 7, C); R(8, 2, 2, 7, C); R(2, 9, 8, 1, C);
        R(2, 1, 2, 2, '#d9dee2'); R(8, 1, 2, 2, '#d9dee2');
        break;
      case 'compressor':
        for (let k = 0; k < 14; k++) { const an = k / 14 * Math.PI * 2; R(Math.round(5 + Math.cos(an) * 4), Math.round(6 + Math.sin(an) * 4), 2, 2, k % 2 ? C : CD); }
        R(4, 5, 3, 3, K); R(5, 6, 1, 1, CL); R(9, 1, 3, 3, K); R(10, 2, 1, 1, '#5a5a5a');
        break;
      case 'airbag':
        R(2, 2, 8, 9, K); R(1, 4, 10, 5, K); R(3, 3, 6, 7, C); R(2, 5, 8, 3, C); R(3, 3, 3, 1, CL); R(4, 6, 4, 1, CD);
        break;
    }
  }

  // rachaduras conforme o dano (estágio 1 ou 2)
  function drawCracks(g, stage, x0, y0, seed) {
    const R = rng(seed);
    const n = stage === 1 ? 1 : 3;
    for (let k = 0; k < n; k++) {
      let x = 3 + Math.floor(R() * 6), y = 2 + Math.floor(R() * 3);
      for (let i = 0; i < 6; i++) {
        g.px(x0 + x, y0 + y, 'rgba(15,10,5,0.85)');
        x += Math.floor(R() * 3) - 1; y += 1;
        if (x < 1 || x > 10 || y > 10) break;
      }
    }
    if (stage === 2) { g.rect(x0 + 1, y0 + 1, 10, 10, 'rgba(20,10,0,0.25)'); }
  }

  // sprite de uma peça da grade (não-roda)
  function blockSprite(code, design, c, r, stage) {
    return cached(['b', code, design.id, c, r, stage].join('|'), () => {
      const g = canvas(CPX, CPX);
      const cp = GR.cellPart(code);
      if (!cp) return g.cv;
      if (cp.cat === 'estrutura') drawStructure(g, cp.part, design, c, r, 0, 0);
      else if (cp.cat === 'vidro') drawGlass(g, cp.part, 0, 0);
      else if (cp.cat === 'motor') drawEngine(g, cp.part, 0, 0);
      else if (cp.cat === 'piloto') drawPilot(g, 0, 0);
      else if (cp.cat === 'acessorios') drawAccessory(g, cp.part, 0, 0);
      if (stage) drawCracks(g, stage, 0, 0, c * 31 + r * 17 + 5);
      return g.cv;
    });
  }

  // ---------- rodas (geradas pixel a pixel a partir da aparência de cada pneu) ----------
  function wheelSprite(id, radiusM, stage) {
    return cached(['w', id, radiusM, stage].join('|'), () => {
      const part = GR.PARTS.rodas.find(p => p.id === id) || GR.PARTS.rodas[0];
      const w = part.look || {};
      const R = Math.max(3, Math.round(radiusM * PPM));
      const size = R * 2 + 2;
      const g = canvas(size, size);
      const cx = size / 2, cy = size / 2;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
        const a = Math.atan2(dy, dx);
        let rr = R;
        if (w.knobs) { const k = (a / (Math.PI * 2) * w.knobs + 10) % 1; if (k >= 0.45) rr = R - 1; }
        if (d > rr) continue;
        let col = w.tire || '#222';
        if (d > rr - 1) col = K;
        else if (d > R * 0.88 && d < R * 0.95) col = shade(col, 0.12);
        if (w.white && d > R * 0.68 && d <= R * 0.8) col = '#f2f2f2';
        const rimR = w.rimR || 0.55, rim = w.rim || '#888';
        if (d <= R * rimR) {
          col = rim;
          if (d > R * rimR - 1) col = shade(rim, -0.35);
          if (w.cap && d < R * rimR * 0.8) col = dx + dy < 0 ? '#ffffff' : shade(rim, -0.15);
          if (w.holes && d > R * rimR * 0.45 && d < R * rimR * 0.75) { const k = (a / (Math.PI * 2) * 5 + 10) % 1; if (k < 0.35) col = shade(rim, -0.45); }
          if (w.spokes && d < R * rimR - 1) {
            const k = (a / (Math.PI * 2) * w.spokes + 10.06) % 1;
            col = (k < 0.12 || k > 0.94) ? (w.hub === '#7a4a22' ? '#a8703a' : '#b8bec4') : '#2a1f1c';
          }
          if (d < Math.max(1.2, R * 0.16)) col = w.hub || '#3a3a3a';
        }
        if (w.chevron && d > R * 0.6 && d < R - 1) { const k = (a / (Math.PI * 2) * 12 + 10) % 1; if (k < 0.2) col = '#333'; }
        g.px(x, y, col);
      }
      if (stage) {
        const Rn = rng(R * 13 + stage);
        for (let i = 0; i < stage * 2; i++) { const a = Rn() * Math.PI * 2; g.rect(Math.round(cx + Math.cos(a) * R * 0.78) - 1, Math.round(cy + Math.sin(a) * R * 0.78) - 1, 2, 2, '#6b6b6b'); }
      }
      return g.cv;
    });
  }

  // ---------- moeda (8 quadros girando) ----------
  function coinFrame(i) {
    return cached('coin|' + i, () => {
      const size = 12, g = canvas(size, size);
      const sx = Math.max(0.12, Math.abs(Math.cos(i / 8 * Math.PI)));
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const dx = (x + 0.5 - 6) / (5.5 * sx), dy = (y + 0.5 - 6) / 5.5, d = dx * dx + dy * dy;
        if (d > 1) continue;
        let col = '#f5b700';
        if (d > 0.62) col = '#b07d00';
        if (d < 0.35 && sx > 0.4) col = '#ffd84d';
        if (dx < -0.25 && dy < -0.2 && d < 0.6) col = '#fff0a6';
        g.px(x, y, col);
      }
      if (sx > 0.5) { g.px(5, 4, '#b07d00'); g.px(6, 5, '#b07d00'); g.px(5, 6, '#b07d00'); g.px(6, 7, '#b07d00'); }
      return g.cv;
    });
  }

  // ---------- obstáculos ----------
  // rasteriza um polígono (coordenadas locais em metros, y para cima) com uma função de cor
  function rasterPoly(verts, colorAt, key) {
    return cached(key, () => {
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      for (const v of verts) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
      const W = Math.ceil((x1 - x0) * PPM) + 2, H = Math.ceil((y1 - y0) * PPM) + 2;
      const inside = (px, py) => {
        const x = x0 + (px + 0.5 - 1) / PPM, y = y1 - (py + 0.5 - 1) / PPM;
        let c = false;
        for (let i = 0, j = verts.length - 1; i < verts.length; j = i++) {
          const a = verts[i], b = verts[j];
          if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
        }
        return c;
      };
      const g = canvas(W, H);
      const ins = [];
      for (let y = 0; y < H; y++) { ins.push([]); for (let x = 0; x < W; x++) ins[y].push(inside(x, y)); }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (!ins[y][x]) continue;
        const edge = !(ins[y - 1] && ins[y - 1][x]) || !(ins[y + 1] && ins[y + 1][x]) || !ins[y][x - 1] || !ins[y][x + 1];
        g.px(x, y, edge ? K : colorAt(x / W, y / H, x, y));
      }
      return { cv: g.cv, x0, y0, x1, y1 };
    });
  }

  function rockSprite(o, theme, stage) {
    const base = theme.rock || '#8a8278';
    const R = rng(o.seed || 7);
    const spots = []; for (let i = 0; i < 6; i++) spots.push([R(), R()]);
    const sp = rasterPoly(o.verts, (u, v, x, y) => {
      let c = v < 0.3 ? shade(base, 0.25) : v > 0.75 ? shade(base, -0.25) : base;
      if (u + v < 0.55) c = shade(base, 0.35);
      for (const s of spots) if (Math.abs(s[0] - u) < 0.06 && Math.abs(s[1] - v) < 0.05) c = shade(base, -0.15);
      if (v < 0.22 && ((x * 7 + y * 3) % 5 === 0)) c = '#5f8a3a';
      return c;
    }, 'rock|' + o.seed + '|' + o.size);
    return stage ? crackCopy(sp, stage, o.seed || 7) : sp;
  }

  function crackCopy(sp, stage, seed) {
    return cached('crk|' + seed + '|' + stage + '|' + sp.cv.width, () => {
      const g = canvas(sp.cv.width, sp.cv.height);
      g.x.drawImage(sp.cv, 0, 0);
      g.x.globalCompositeOperation = 'source-atop';
      const R = rng(seed * 3 + stage);
      for (let k = 0; k < stage * 2; k++) {
        let x = Math.floor(R() * g.cv.width), y = Math.floor(R() * 3);
        for (let i = 0; i < g.cv.height; i++) { g.px(x, y, 'rgba(10,8,6,0.9)'); x += Math.floor(R() * 3) - 1; y++; }
      }
      return { cv: g.cv, x0: sp.x0, y0: sp.y0, x1: sp.x1, y1: sp.y1 };
    });
  }

  function boxSprite(kind, w, h, stage) {
    return cached(['box', kind, w, h, stage].join('|'), () => {
      const W = Math.round(w * PPM), H = Math.round(h * PPM);
      const g = canvas(W, H);
      if (kind === 'caixa') {
        g.rect(0, 0, W, H, K); g.rect(1, 1, W - 2, H - 2, '#c58a3e');
        g.rect(2, 2, W - 4, H - 4, '#a8702e'); g.rect(3, 3, W - 6, H - 6, '#c58a3e');
        for (let i = 3; i < W - 3; i++) { const y = Math.round(3 + (i - 3) * (H - 7) / (W - 7)); g.px(i, y, '#7a5020'); g.px(i, y + 1, '#7a5020'); }
        for (let i = 4; i < H - 4; i += 3) g.rect(3, i, W - 6, 1, 'rgba(90,50,10,0.25)');
      } else if (kind === 'pneu') {
        g.rect(1, 0, W - 2, H, K); g.rect(0, 1, W, H - 2, K);
        g.rect(1, 1, W - 2, H - 2, '#2a2a2a');
        for (let i = 2; i < W - 2; i += 3) g.rect(i, 1, 1, H - 2, '#3e3e3e');
        g.rect(2, 1, W - 4, 1, '#454545');
      } else if (kind === 'cerca') {
        g.rect(0, 0, W, H, K); g.rect(1, 1, W - 2, H - 1, '#b98a50'); g.rect(1, 1, 1, H - 1, '#d8aa6a');
        g.rect(0, 0, W, 2, K); for (let y = 4; y < H; y += 6) g.px(1, y, '#7a5020');
      } else if (kind === 'tijolo') {
        g.rect(0, 0, W, H, '#5a2a1c'); g.rect(1, 1, W - 2, H - 2, '#b5502e'); g.rect(1, 1, W - 2, 1, '#d8724a');
        g.px(3, 4, '#8a3a1e'); g.px(W - 4, 3, '#8a3a1e');
      } else if (kind === 'barril') {
        g.rect(0, 0, W, H, K); g.rect(1, 1, W - 2, H - 2, '#c0302a');
        g.rect(1, 1, 2, H - 2, '#e05a4a'); g.rect(W - 3, 1, 2, H - 2, '#80201a');
        g.rect(1, Math.round(H * 0.3), W - 2, 1, '#601810'); g.rect(1, Math.round(H * 0.68), W - 2, 1, '#601810');
        const cx = Math.round(W / 2) - 3, cy = Math.round(H / 2) - 3;
        g.rect(cx, cy, 7, 6, '#f1c40f'); g.rect(cx + 3, cy + 1, 1, 3, K); g.px(cx + 3, cy + 5, K);
      } else if (kind === 'botijao') {
        g.rect(1, 2, W - 2, H - 2, K); g.rect(0, 4, W, H - 6, K);
        g.rect(1, 4, W - 2, H - 6, '#e07a1a'); g.rect(1, 4, 2, H - 6, '#ff9a3a'); g.rect(2, 3, W - 4, 1, '#e07a1a');
        g.rect(Math.round(W / 2) - 2, 0, 4, 3, '#7f8c8d'); g.rect(1, Math.round(H * 0.55), W - 2, 2, '#a04a10');
      } else if (kind === 'tambor') {
        g.rect(0, 0, W, H, K); g.rect(1, 1, W - 2, H - 2, '#2d6cb3');
        g.rect(1, 1, 2, H - 2, '#4f8fd6'); g.rect(W - 3, 1, 2, H - 2, '#1f4f87');
        g.rect(1, Math.round(H * 0.3), W - 2, 1, '#1a3f6b'); g.rect(1, Math.round(H * 0.68), W - 2, 1, '#1a3f6b');
        const cx = Math.round(W / 2), cy = Math.round(H / 2);
        g.px(cx, cy - 1, '#f1c40f'); g.rect(cx - 1, cy, 3, 1, '#f1c40f');
      }
      if (stage) drawCracksBox(g, W, H, stage, W * 7 + H);
      return g.cv;
    });
  }
  function drawCracksBox(g, W, H, stage, seed) {
    const R = rng(seed + stage);
    for (let k = 0; k < stage * 2; k++) {
      let x = 2 + Math.floor(R() * (W - 4)), y = 1;
      for (let i = 0; i < H - 2; i++) { g.px(x, y, 'rgba(10,8,6,0.85)'); x += Math.floor(R() * 3) - 1; y++; if (x < 1 || x > W - 2) break; }
    }
  }

  function logSprite(r, stage) {
    return cached('log|' + r + '|' + stage, () => {
      const R = Math.round(r * PPM), size = R * 2 + 2, g = canvas(size, size), c = size / 2;
      for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const d = Math.hypot(x + 0.5 - c, y + 0.5 - c);
        if (d > R) continue;
        let col = '#d2a56c';
        if (d > R - 1) col = K; else if (d > R - 3) col = '#6b4423';
        else if (Math.round(d) % 3 === 0) col = '#a8783e';
        g.px(x, y, col);
      }
      g.rect(Math.round(c), Math.round(c), Math.round(R * 0.7), 1, '#5a3a1a');
      if (stage) drawCracksBox(g, size, size, stage, R * 5);
      return g.cv;
    });
  }

  function barrierSprite(o, stage) {
    const sp = rasterPoly(o.verts, (u, v) => {
      if (v > 0.25 && v < 0.62) { const band = Math.floor((u + v * 0.6) * 6) % 2; return band ? '#d62c1a' : '#f4f4f4'; }
      return v < 0.25 ? '#cfcbc3' : '#a9a59d';
    }, 'bar|' + o.h + '|' + o.w);
    return stage ? crackCopy(sp, stage, Math.round(o.h * 100)) : sp;
  }

  function rampSprite(o) {
    return rasterPoly(o.verts, (u, v, x) => {
      if (x % 6 === 0) return '#7a4a22';
      return v < 0.15 ? '#e0b070' : '#c8954f';
    }, 'ramp|' + o.len + '|' + o.h);
  }

  function nailsSprite(len) {
    return cached('nails|' + len, () => {
      const W = Math.round(len * PPM), H = 8, g = canvas(W, H);
      g.rect(0, 5, W, 3, K); g.rect(1, 5, W - 2, 2, '#7a5230');
      for (let x = 2; x < W - 1; x += 3) { g.rect(x, 1, 1, 4, '#c9ced3'); g.px(x, 1, '#ffffff'); g.px(x, 4, '#8a8f94'); }
      return g.cv;
    });
  }

  // ---------- zonas (desenhadas coluna a coluna sobre o chão) ----------
  // devolve as cores de um pixel da zona na coluna x (px) e linha relativa dy (0 = superfície)
  function zonePixel(type, x, dy, t) {
    switch (type) {
      case 'lama': if (dy < -1 || dy > 3) return null; if (dy === -1) return ((x * 7) % 11 === 0) ? '#6b4423' : null; return dy === 0 ? ((x + Math.floor(t * 3)) % 9 === 0 ? '#8a6a44' : '#5a3a1c') : '#4a2e16';
      case 'oleo': if (dy < 0 || dy > 2) return null; return dy === 0 ? ((x * 5 + Math.floor(t * 4)) % 13 < 2 ? '#6a7aa0' : '#151520') : '#0e0e14';
      case 'areia': if (dy < -1 || dy > 3) return null; if (dy === -1) return (x % 4 === 0) ? '#e8d39a' : null; return ((x * 3 + dy * 5) % 7 === 0) ? '#c8a860' : '#dcc07a';
      default: return null;
    }
  }

  // ---------- cenários (parallax em pixel art) ----------
  const TW = 512; // largura do ladrilho (repete sem emenda)
  function wave(x, list) { let y = 0; for (const [a, f, p] of list) y += a * Math.sin((x / TW) * Math.PI * 2 * f + p); return y; }

  // direção da luz (vetor apontando PARA o sol, em pixels: x para a direita, y para baixo)
  const LX = -0.62, LY = -0.78;

  // morro iluminado: a encosta virada para o sol fica clara e a outra escura.
  // A sombra desce em diagonal (na direção da luz), como em pixel art de verdade, sem listras.
  function litHills(g, topAt, col, k) {
    const H = g.cv.height, img = g.x.getImageData(0, 0, TW, H), D = img.data;
    const tops = new Int16Array(TW), face = new Float32Array(TW);
    for (let x = 0; x < TW; x++) tops[x] = topAt(x);
    for (let x = 0; x < TW; x++) {
      let sum = 0;
      for (let j = -4; j <= 4; j++) sum += tops[(x + j + 1 + TW) % TW] - tops[(x + j - 1 + TW) % TW];
      face[x] = sum / 18; // >0: desce para a direita (de costas para o sol)
    }
    const shift = -LX / -LY; // quantos px a sombra anda para a direita a cada px para baixo
    for (let x = 0; x < TW; x++) {
      for (let y = tops[x]; y < H; y++) {
        const d = y - tops[x], i = (y * TW + x) * 4;
        if (D[i + 3] === 0) continue;
        const f = face[(x - Math.round(d * shift) + TW * 4) % TW]; // de onde veio a luz que chega aqui
        let m = 1;
        if (f > 0.25) m = 1 - k * 1.6 * Math.min(1, f) * Math.max(0.35, 1 - d / 60);
        else if (f < -0.25 && d < 4) m = 1 + k * 1.2;
        if (m !== 1) { D[i] = Math.min(255, D[i] * m); D[i + 1] = Math.min(255, D[i + 1] * m); D[i + 2] = Math.min(255, D[i + 2] * m); }
      }
    }
    g.x.putImageData(img, 0, 0);
  }

  // primeiro plano: silhuetas mais escuras e mais perto (andam mais rápido que os morros)
  function drawNear(g, scene, theme, H, R, night) {
    const base = shade(theme.hill, night ? -0.55 : -0.42), hi = shade(base, 0.18), lo = shade(base, -0.25);
    const w = [[H * 0.03, 4, R() * 6], [H * 0.012, 13, R() * 6]];
    const tops = [];
    for (let x = 0; x < TW; x++) {
      const t = Math.round(H * 0.74 + wave(x, w));
      tops.push(t);
      g.rect(x, t, 1, H - t, base);
      const d = Math.round(H * 0.74 + wave((x + 2) % TW, w)) - Math.round(H * 0.74 + wave((x - 2 + TW) % TW, w));
      g.px(x, t, d < 0 ? hi : lo);
    }
    const kind = { campo: 'tree', serra: 'pine', neve: 'pine', geleira: 'pine', floresta: 'tree', cidade: 'post', favela: 'post', usina: 'post',
      sertao: 'cactus', canion: 'cactus', ferrovelho: 'tire', desmanche: 'tire', lixao: 'tire', cemiterio: 'cross', praia: 'palm',
      pantanal: 'reed', canavial: 'reed', pedreira: 'rock', lua: 'rock', marte: 'rock', vulcao: 'rock', inferno: 'spike', abismo: 'spike',
      fim: 'spike', tempestade: 'deadtree' }[scene] || 'rock';
    const n = 7;
    for (let i = 0; i < n; i++) {
      const x = Math.floor((i + 0.2 + R() * 0.6) * TW / n), t = tops[x];
      // arbusto ou pedra baixa em toda cena
      for (let y = 0; y < 6; y++) for (let k = -7 + y; k <= 7 - y; k++) g.px(x + 18 + k, t - y, (k * LX * 2 + (-y) * LY) > 3 ? hi : base);
      switch (kind) {
        case 'tree': case 'deadtree':
          g.rect(x, t - 30, 3, 30, base); g.rect(x, t - 30, 1, 30, hi);
          if (kind === 'tree') for (let y = -10; y <= 0; y++) for (let k = -11; k <= 11; k++) { if (k * k + y * y * 2.2 <= 121) g.px(x + 1 + k, t - 34 + y, k + y < -6 ? hi : base); }
          else { g.rect(x - 8, t - 24, 8, 2, base); g.rect(x + 3, t - 18, 7, 2, base); }
          break;
        case 'pine':
          for (let y = 0; y < 34; y++) { const ww = Math.floor(y / 2.4); g.rect(x - ww, t - 34 + y, ww * 2 + 1, 1, base); g.px(x - ww, t - 34 + y, hi); }
          break;
        case 'post':
          g.rect(x, t - 40, 2, 40, base); g.rect(x, t - 40, 10, 2, base); g.px(x, t - 40, hi);
          break;
        case 'cactus':
          g.rect(x, t - 26, 4, 26, base); g.rect(x, t - 26, 1, 26, hi); g.rect(x - 6, t - 16, 6, 3, base); g.rect(x - 6, t - 22, 3, 7, base); g.rect(x + 4, t - 20, 5, 3, base); g.rect(x + 7, t - 26, 3, 7, base);
          break;
        case 'tire':
          for (let k = 0; k < 3; k++) { g.rect(x - 8, t - 5 - k * 5, 16, 4, base); g.rect(x - 8, t - 5 - k * 5, 16, 1, hi); g.rect(x - 3, t - 4 - k * 5, 6, 2, lo); }
          break;
        case 'cross':
          g.rect(x, t - 22, 3, 22, base); g.rect(x - 5, t - 17, 13, 3, base); g.px(x, t - 22, hi);
          break;
        case 'palm':
          for (let y = 0; y < 36; y++) g.rect(x + Math.round(y * y / 160), t - y, 2, 1, base);
          for (let k = -14; k <= 14; k++) { g.px(x + 8 + k, t - 36 + Math.round(Math.abs(k) * 0.45), base); g.px(x + 8 + k, t - 35 + Math.round(Math.abs(k) * 0.55), base); }
          break;
        case 'reed':
          for (let k = -10; k <= 10; k += 2) g.rect(x + k, t - 12 - ((k * 7 + 21) % 9), 1, 12 + ((k * 7 + 21) % 9), base);
          break;
        case 'spike':
          for (let y = 0; y < 28; y++) g.px(x + Math.round(Math.sin(y / 4) * 2), t - y, base), g.px(x + 1 + Math.round(Math.sin(y / 4) * 2), t - y, base);
          break;
        default: // pedra grande
          for (let y = 0; y < 12; y++) for (let k = -12 + y; k <= 12 - y * 0.6; k++) g.px(x + k, t - y, k < -6 + y ? hi : base);
      }
    }
  }

  function sceneLayers(scene, theme, H) {
    return cached('scene|' + scene + '|' + H, () => {
      // 5 camadas de parallax: céu/estrelas, nuvens, montanhas distantes, morros e primeiro plano
      const far = canvas(TW, H), mid = canvas(TW, H), sky = canvas(1, H);
      const cel = canvas(TW, H), clouds = canvas(TW, H), near = canvas(TW, H);
      const R = rng(scene.length * 999 + H);
      // céu em faixas com pontilhado
      const bands = 10;
      for (let y = 0; y < H; y++) {
        const t = Math.min(1, y / (H * 0.75));
        const b = Math.floor(t * bands), frac = t * bands - b;
        const c1 = mix(theme.sky1, theme.sky2, b / bands), c2 = mix(theme.sky1, theme.sky2, Math.min(1, (b + 1) / bands));
        sky.px(0, y, frac > 0.7 && (y % 2) ? c2 : c1);
      }
      const night = ['vulcao', 'inferno', 'cemiterio', 'tempestade', 'lua', 'abismo', 'fim'].indexOf(scene) >= 0;
      // sol / lua / estrelas
      if (night) {
        for (let i = 0; i < 70; i++) cel.px(Math.floor(R() * TW), Math.floor(R() * H * 0.5), i % 5 ? 'rgba(255,255,255,0.5)' : '#ffffff');
      }
      // o sol fica parado na tela (alto, à esquerda) e é dele que vem toda a luz da cena
      const sr = scene === 'inferno' ? 9 : scene === 'lua' ? 14 : 12;
      const sun = canvas(sr * 2 + 9, sr * 2 + 9), sunX = sr + 4, sunY = sr + 4;
      const sunCol = { inferno: '#d9c8ff', vulcao: '#ff9a5a', cemiterio: '#f0f0d8', tempestade: null, abismo: '#6a3a9a', fim: '#ff2020', lua: '#3a7ad8', marte: '#fff0d8' }[scene];
      if (sunCol !== null) for (let y = -sr; y <= sr; y++) for (let x = -sr; x <= sr; x++) if (x * x + y * y <= sr * sr) {
        let c = sunCol || '#fff6c8';
        if (scene === 'lua' && ((x * 3 + y * 5) % 7 === 0 || (x > 2 && y < 0 && x * x + y * y < 40))) c = '#3a9a4a'; // a Terra vista da Lua
        if (scene === 'marte') c = x * x + y * y > (sr - 4) * (sr - 4) ? '#ffe0b0' : '#fff6e0';
        sun.px(sunX + x, sunY + y, c);
      }
      if (sunCol !== null) for (let a = 0; a < 48; a++) { // halo
        const an = a / 48 * Math.PI * 2;
        sun.px(Math.round(sunX + Math.cos(an) * (sr + 3)), Math.round(sunY + Math.sin(an) * (sr + 3)), 'rgba(255,255,230,0.25)');
      }
      // nuvens
      const cloud = scene === 'tempestade' ? 'rgba(20,24,34,0.9)' : night ? 'rgba(40,20,40,0.55)' : 'rgba(255,255,255,0.85)';
      const nClouds = scene === 'tempestade' ? 16 : (scene === 'lua' || scene === 'abismo') ? 0 : 6;
      for (let i = 0; i < nClouds; i++) {
        const cx = Math.floor(R() * TW), cy = Math.floor(H * (0.08 + R() * 0.25)), w = 16 + Math.floor(R() * 26);
        for (let k = 0; k < 5; k++) {
          const bx = cx + Math.floor((k / 5) * w), br = 3 + Math.floor(R() * 4);
          for (let y = -br; y <= 0; y++) for (let x = -br; x <= br; x++) if (x * x + y * y <= br * br) {
            // nuvem iluminada pelo sol (alto à esquerda): borda de cima/esquerda clara, de baixo/direita escura
            const lit = x * LX + y * LY > br * 0.55, sh = -(x * LX + y * LY) > br * 0.35 && y > -br * 0.5;
            clouds.px((bx + x + TW) % TW, cy + y, night || scene === 'tempestade' ? cloud : lit ? 'rgba(255,255,255,0.95)' : sh ? 'rgba(214,222,236,0.85)' : cloud);
          }
        }
        clouds.rect(cx, cy, w, 2, night || scene === 'tempestade' ? cloud : 'rgba(214,222,236,0.85)');
      }
      // montanhas distantes
      const hillFar = mix(theme.hill, theme.sky2, 0.45);
      const fw = [[H * 0.06, 2, R() * 6], [H * 0.035, 5, R() * 6], [H * 0.015, 11, R() * 6]];
      for (let x = 0; x < TW; x++) {
        const top = Math.round(H * 0.5 + wave(x, fw) - (scene === 'serra' || scene === 'neve' ? H * 0.06 : 0) + (scene === 'praia' || scene === 'pantanal' ? H * 0.08 : 0));
        far.rect(x, top, 1, H - top, hillFar);
        far.px(x, top, shade(hillFar, 0.15));
      }
      litHills(far, x => Math.round(H * 0.5 + wave(x, fw) - (scene === 'serra' || scene === 'neve' ? H * 0.06 : 0) + (scene === 'praia' || scene === 'pantanal' ? H * 0.08 : 0)), hillFar, 0.06);
      // camada do meio com detalhes de cada cenário
      const hill = theme.hill;
      const mw = [[H * 0.045, 3, R() * 6], [H * 0.02, 7, R() * 6]];
      const tops = [];
      for (let x = 0; x < TW; x++) {
        const top = Math.round(H * 0.62 + wave(x, mw));
        tops.push(top);
        mid.rect(x, top, 1, H - top, hill);
        mid.px(x, top, shade(hill, 0.2));
        if ((x * 7) % 11 === 0) mid.px(x, top + 2 + (x % 5), shade(hill, -0.12));
      }
      litHills(mid, x => tops[x], hill, 0.1);
      const feat = (n, fn) => { for (let i = 0; i < n; i++) { const x = Math.floor((i + R() * 0.6) * TW / n); fn(x, tops[x], i); } };
      const dark = shade(hill, -0.35);
      switch (scene) {
        case 'campo':
          feat(9, (x, t) => { // árvores
            mid.rect(x, t - 6, 1, 6, '#5a3a1a');
            for (let y = -5; y <= 0; y++) for (let k = -4; k <= 4; k++) if (k * k + y * y * 1.6 <= 16) mid.px(x + k, t - 8 + y, (k + y) % 3 ? '#3f7a2e' : '#5a9a3a');
          });
          for (let x = 0; x < TW; x += 6) { mid.rect(x, tops[x] - 4, 1, 4, '#8a6a4a'); } // cerca
          for (let x = 0; x < TW; x++) mid.px(x, tops[x] - 3, '#9a7a5a');
          break;
        case 'ferrovelho': case 'desmanche':
          feat(10, (x, t, i) => { // pilhas de carcaças
            const cols = ['#7a3b1e', '#5a5a5a', '#8a4a2a', '#4a3a30'];
            for (let k = 0; k < 3; k++) { const w = 12 - k * 3, y = t - 3 - k * 3; mid.rect(x - w / 2, y, w, 3, cols[(i + k) % 4]); mid.rect(x - w / 2 + 2, y - 2, w - 5, 2, dark); mid.px(x - w / 2 + 1, y + 3, '#111'); mid.px(x + w / 2 - 2, y + 3, '#111'); }
          });
          break;
        case 'pedreira':
          feat(5, (x, t) => { // paredões de pedra cortada
            for (let k = 0; k < 4; k++) { const w = 30 - k * 6, y = t - 4 - k * 4; mid.rect(x - w / 2, y, w, 4, k % 2 ? '#8d8a80' : '#a5a198'); mid.rect(x - w / 2, y, w, 1, '#bdb9b0'); }
          });
          feat(3, (x, t) => { mid.rect(x, t - 8, 7, 4, '#d4a017'); mid.rect(x + 5, t - 14, 1, 8, '#555'); mid.rect(x + 5, t - 14, 8, 1, '#555'); }); // máquinas
          break;
        case 'lixao':
          feat(8, (x, t, i) => { // montes de lixo
            for (let y = 0; y < 10; y++) for (let k = -(14 - y); k <= 14 - y; k++) { const c = ['#6d6a4a', '#8a5a3a', '#4a6a5a', '#7a7a7a', '#a08040'][Math.abs((k * 3 + y * 7 + i) % 5)]; mid.px(x + k, t - y, c); }
          });
          for (let i = 0; i < 10; i++) { const x = Math.floor(R() * TW), y = Math.floor(H * (0.2 + R() * 0.2)); far.px(x, y, '#222'); far.px(x - 1, y - 1, '#222'); far.px(x + 1, y - 1, '#222'); }
          break;
        case 'serra':
          feat(18, (x, t) => { // pinheiros
            for (let y = 0; y < 12; y++) { const w = Math.floor(y / 2); mid.rect(x - w, t - 12 + y, w * 2 + 1, 1, y % 3 ? '#2f5f3a' : '#3f7a4a'); }
            mid.rect(x, t, 1, 2, '#4a3020');
          });
          { const x = 260, t = tops[260]; for (let y = 0; y < 34; y++) { mid.px(x - Math.floor(y / 8), t - y, '#8a3a1a'); mid.px(x + Math.floor(y / 8), t - y, '#8a3a1a'); if (y % 6 === 0) mid.rect(x - Math.floor(y / 8), t - y, Math.floor(y / 4) + 1, 1, '#8a3a1a'); } mid.px(x, t - 35, '#ff3b3b'); }
          break;
        case 'vulcao':
          { const x = 300, t = tops[300]; // vulcão com lava
            for (let y = 0; y < 50; y++) { const w = 6 + Math.floor(y * 1.3); far.rect(x - w, Math.round(H * 0.62) - 50 + y, w * 2, 1, y < 4 ? '#ff6a00' : '#3a1a14'); }
            for (let y = 0; y < 40; y++) far.px(x - 2 + Math.round(Math.sin(y / 4) * 2), Math.round(H * 0.62) - 50 + y, '#ff8c1a');
            for (let i = 0; i < 25; i++) far.rect(x - 8 + Math.floor(R() * 16), Math.round(H * 0.62) - 52 - i * 2, 3 + Math.floor(R() * 4), 2, 'rgba(30,20,20,0.7)'); }
          feat(9, (x, t) => { mid.rect(x - 5, t - 4, 10, 4, '#2a1a14'); mid.px(x - 2, t - 2, '#ff5a00'); mid.px(x + 2, t - 3, '#ff8c1a'); });
          break;
        case 'inferno':
          feat(10, (x, t) => { // ferro retorcido e fogo
            for (let y = 0; y < 18; y++) mid.px(x + Math.round(Math.sin(y / 3) * 2), t - y, '#2a2238');
            mid.rect(x - 4, t - 6, 9, 2, '#2a2238'); mid.px(x, t - 1, '#ff6a00'); mid.px(x + 1, t - 2, '#ffae00');
          });
          for (let i = 0; i < 3; i++) { let x = 60 + i * 170, y = 0; for (let k = 0; k < 40; k++) { far.px(x, y, '#d9c8ff'); x += Math.floor(R() * 3) - 1; y++; } }
          break;
        case 'praia':
          for (let x = 0; x < TW; x++) { const y0 = Math.round(H * 0.56); far.rect(x, y0, 1, H - y0, '#2f8fb8'); if ((x + Math.floor(x / 9)) % 7 === 0) far.px(x, y0 + 3 + (x % 4), '#bfe8f8'); far.px(x, y0, '#8ad0f0'); }
          for (let x = 0; x < TW; x++) { mid.rect(x, tops[x] + 6, 1, H, '#e8cc88'); }
          feat(7, (x, t) => { // coqueiros
            for (let y = 0; y < 22; y++) mid.px(x + Math.round(y * y / 120), t - y, y % 3 ? '#8a6a3a' : '#6a4a2a');
            const cx = x + 4, cy = t - 22;
            for (let k = -9; k <= 9; k++) { mid.px(cx + k, cy + Math.round(Math.abs(k) * 0.4), '#2f8a3a'); mid.px(cx + k, cy + 1 + Math.round(Math.abs(k) * 0.5), '#3fa84a'); }
            mid.rect(cx - 1, cy + 1, 3, 2, '#6a4a1a');
          });
          feat(3, (x, t) => { mid.rect(x, t - 8, 1, 8, '#ddd'); for (let k = -6; k <= 6; k++) mid.px(x + k, t - 8 - Math.round(Math.sqrt(36 - k * k) / 2), k % 2 ? '#e63946' : '#ffffff'); }); // guarda-sol
          break;
        case 'canavial':
          for (let x = 0; x < TW; x++) for (let y = 0; y < 12; y++) if ((x + y * 3) % 5 !== 0) mid.px(x, tops[x] - y, y > 8 ? ((x % 3) ? '#a8c24a' : '#7a9a2a') : (x % 2 ? '#8a9a3a' : '#c8b45a'));
          feat(2, (x, t) => { mid.rect(x - 10, t - 20, 20, 8, '#8a3a2a'); mid.rect(x - 12, t - 22, 24, 2, '#5a2a1a'); mid.rect(x + 4, t - 34, 4, 14, '#7a7a7a'); }); // engenho
          break;
        case 'sertao':
          feat(8, (x, t) => { // mandacarus
            mid.rect(x, t - 16, 3, 16, '#3a7a3a'); mid.rect(x - 4, t - 10, 2, 6, '#3a7a3a'); mid.rect(x - 4, t - 6, 4, 2, '#3a7a3a'); mid.rect(x + 4, t - 13, 2, 7, '#3a7a3a'); mid.rect(x + 3, t - 8, 3, 2, '#3a7a3a'); mid.px(x + 1, t - 16, '#ff5aa0');
          });
          feat(5, (x, t) => { for (let k = 0; k < 6; k++) mid.px(x + k, t - 6 + Math.round(Math.abs(k - 3) * 0.8), '#d8d0b8'); mid.rect(x + 1, t - 5, 4, 2, '#c8c0a8'); }); // ossada
          break;
        case 'favela':
          feat(16, (x, t, i) => { // casinhas coloridas empilhadas
            const cols = ['#e8a04a', '#d85a4a', '#4a9ad8', '#e8d04a', '#8ad04a', '#c87aa8', '#f2f2e8'];
            for (let k = 0; k < 1 + (i % 3); k++) { const w = 12 + (i % 3) * 2, y = t - 9 - k * 9; mid.rect(x - w / 2, y, w, 9, cols[(i * 3 + k) % cols.length]); mid.rect(x - w / 2, y, w, 1, '#5a3a2a'); mid.rect(x - 2, y + 3, 3, 3, '#2a2a3a'); if (k % 2) mid.rect(x + 3, y + 2, 2, 2, '#9fe3ff'); }
          });
          for (let x = 0; x < TW; x++) if (x % 50 < 48) far.px(x, Math.round(H * 0.38 + Math.sin(x / 25) * 3), '#2a2a2a'); // fios
          break;
        case 'pantanal':
          for (let x = 0; x < TW; x++) { const y0 = tops[x] + 3; mid.rect(x, y0, 1, 6, '#4a8aa0'); if (x % 9 === 0) mid.px(x, y0 + 2, '#a8d8e8'); }
          feat(6, (x, t) => { mid.rect(x, t - 18, 2, 18, '#5a4a30'); for (let k = -6; k <= 6; k++) for (let y = 0; y < 5; y++) if (Math.abs(k) + y < 7) mid.px(x + k, t - 20 - y, (k + y) % 2 ? '#2f6a2a' : '#4a8a3a'); });
          feat(2, (x, t) => { mid.rect(x, t + 2, 14, 2, '#3a5a2a'); mid.rect(x + 11, t + 1, 3, 1, '#3a5a2a'); mid.px(x + 12, t + 1, '#ffd200'); }); // jacaré
          feat(4, (x, t) => { mid.rect(x, t - 9, 1, 8, '#e0e0e0'); mid.rect(x - 1, t - 12, 3, 3, '#f2f2f2'); mid.px(x - 2, t - 11, '#222'); }); // tuiuiú
          break;
        case 'cidade':
          feat(14, (x, t, i) => { // prédios
            const h = 26 + ((i * 37) % 40), w = 16 + (i % 3) * 4, col = ['#5a6278', '#6a6a7a', '#4a5468', '#7a7068'][i % 4];
            far.rect(x - w / 2, Math.round(H * 0.62) - h, w, h + 40, mix(col, theme.sky2, 0.3));
            for (let yy = 4; yy < h; yy += 5) for (let xx = 2; xx < w - 2; xx += 4) far.px(x - w / 2 + xx, Math.round(H * 0.62) - h + yy, ((xx + yy + i) % 3) ? '#e8e0a0' : '#3a3a48');
          });
          feat(10, (x, t) => { mid.rect(x, t - 14, 1, 14, '#3a3a3a'); mid.rect(x, t - 14, 4, 1, '#3a3a3a'); mid.px(x + 3, t - 13, '#fff6c8'); }); // postes
          break;
        case 'floresta':
          feat(24, (x, t, i) => { // árvores altas e cipós
            const h = 20 + (i % 4) * 5;
            mid.rect(x, t - h, 2, h, '#4a3020');
            for (let y = -7; y <= 0; y++) for (let k = -8; k <= 8; k++) if (k * k + y * y * 2.5 <= 64) mid.px(x + k, t - h + y, (k * 3 + y) % 4 ? '#1f6a2a' : '#2f8a3a');
            if (i % 3 === 0) for (let y = 0; y < 14; y++) mid.px(x + 5 + (y % 2), t - h + y, '#3a7a2a');
          });
          for (let i = 0; i < 6; i++) { const x = Math.floor(R() * TW), y = Math.floor(H * (0.2 + R() * 0.2)); far.rect(x, y, 3, 2, ['#e63946', '#3a86ff', '#ffd200'][i % 3]); } // araras
          break;
        case 'neve': case 'geleira':
          if (scene === 'geleira') feat(6, (x, t) => { for (let y = 0; y < 30; y++) mid.rect(x - (30 - y) / 2, t - y, 30 - y, 1, y % 4 ? '#c8e8f8' : '#a8d0f0'); }); // icebergs
          feat(scene === 'neve' ? 16 : 5, (x, t) => { // pinheiros com neve
            for (let y = 0; y < 14; y++) { const w = Math.floor(y / 2); mid.rect(x - w, t - 14 + y, w * 2 + 1, 1, y % 3 === 0 ? '#f4f8ff' : '#2f5a4a'); }
            mid.rect(x, t, 1, 2, '#4a3020');
          });
          for (let i = 0; i < 80; i++) far.px(Math.floor(R() * TW), Math.floor(R() * H * 0.8), '#ffffff');
          for (let x = 0; x < TW; x++) far.px(x, Math.round(H * 0.5 + wave(x, fw)), '#ffffff');
          break;
        case 'cemiterio':
          feat(14, (x, t, i) => { // cruzes e lápides
            if (i % 2) { mid.rect(x, t - 12, 2, 12, '#6a6a72'); mid.rect(x - 3, t - 9, 8, 2, '#6a6a72'); }
            else { mid.rect(x - 3, t - 8, 7, 8, '#5a5a62'); mid.rect(x - 2, t - 9, 5, 1, '#5a5a62'); mid.px(x, t - 5, '#3a3a42'); }
          });
          feat(4, (x, t) => { for (let k = 0; k < 3; k++) { mid.rect(x - 7 + k, t - 3 - k * 3, 14, 3, ['#5a3a2a', '#4a4a4a', '#6a2a1a'][k]); } }); // carcaças
          feat(3, (x, t) => { mid.rect(x, t - 22, 2, 22, '#2a2420'); mid.rect(x - 6, t - 18, 6, 1, '#2a2420'); mid.rect(x + 2, t - 14, 5, 1, '#2a2420'); }); // árvore seca
          break;
        case 'canion':
          feat(5, (x, t, i) => { // mesas de pedra
            const w = 30 + (i % 3) * 10, h = 34 + (i % 2) * 14;
            far.rect(x - w / 2, Math.round(H * 0.62) - h, w, h + 40, '#c0703a'); far.rect(x - w / 2, Math.round(H * 0.62) - h, w, 3, '#e8a060');
            for (let yy = 8; yy < h; yy += 9) far.rect(x - w / 2, Math.round(H * 0.62) - h + yy, w, 1, '#9a4a2a');
          });
          feat(6, (x, t) => { mid.rect(x, t - 10, 3, 10, '#4a7a3a'); mid.rect(x - 3, t - 7, 3, 2, '#4a7a3a'); });
          break;
        case 'usina':
          feat(3, (x, t) => { // torres de resfriamento
            for (let y = 0; y < 44; y++) { const w = 14 + Math.round(Math.abs(y - 28) * 0.35); far.rect(x - w, Math.round(H * 0.62) - y, w * 2, 1, y % 7 ? '#9a9a90' : '#7a7a70'); }
            for (let i = 0; i < 14; i++) far.rect(x - 8 + Math.floor(R() * 16), Math.round(H * 0.62) - 48 - i * 3, 5 + Math.floor(R() * 6), 3, 'rgba(240,240,230,0.7)');
          });
          feat(8, (x, t) => { mid.rect(x, t - 18, 4, 18, '#5a4a3a'); mid.rect(x - 1, t - 18, 6, 2, '#d62c1a'); }); // chaminés
          feat(6, (x, t) => { mid.rect(x, t - 6, 8, 6, '#d4a017'); mid.px(x + 3, t - 4, '#1c1712'); mid.px(x + 4, t - 3, '#1c1712'); }); // tambores radioativos
          break;
        case 'tempestade':
          for (let i = 0; i < 4; i++) { let x = 40 + i * 130, y = Math.round(H * 0.2); for (let k = 0; k < 50; k++) { far.px(x, y, '#f0f0ff'); far.px(x + 1, y, 'rgba(200,200,255,0.5)'); x += Math.floor(R() * 3) - 1; y++; } }
          for (let i = 0; i < 200; i++) far.px(Math.floor(R() * TW), Math.floor(R() * H), 'rgba(170,190,220,0.6)');
          feat(8, (x, t) => { mid.rect(x, t - 16, 1, 16, '#1a1a1a'); for (let k = 0; k < 6; k++) mid.px(x - k, t - 16 + k, '#1a1a1a'); });
          break;
        case 'lua': case 'marte':
          if (scene === 'lua') for (let i = 0; i < 120; i++) far.px(Math.floor(R() * TW), Math.floor(R() * H * 0.6), i % 4 ? 'rgba(255,255,255,0.5)' : '#ffffff');
          feat(10, (x, t, i) => { // crateras
            const r = 4 + (i % 4) * 2;
            for (let k = -r; k <= r; k++) { mid.px(x + k, t + 1 + Math.round(Math.sqrt(r * r - k * k) / 3), shade(hill, -0.25)); mid.px(x + k, t, shade(hill, 0.25)); }
          });
          feat(2, (x, t) => { mid.rect(x, t - 6, 8, 4, '#c9d1d9'); mid.rect(x + 3, t - 12, 1, 6, '#c9d1d9'); mid.rect(x + 4, t - 12, 5, 3, scene === 'lua' ? '#3a86ff' : '#d62c1a'); mid.px(x, t - 2, '#555'); mid.px(x + 7, t - 2, '#555'); }); // jipe/bandeira
          break;
        case 'abismo':
          for (let i = 0; i < 40; i++) far.px(Math.floor(R() * TW), Math.floor(R() * H * 0.7), 'rgba(180,120,255,0.5)');
          feat(9, (x, t) => { for (let y = 0; y < 30; y++) mid.px(x + Math.round(Math.sin(y / 4) * 2), t - y, '#2a1a3a'); mid.px(x, t - 30, '#c080ff'); });
          break;
        case 'fim':
          for (let i = 0; i < 30; i++) far.px(Math.floor(R() * TW), Math.floor(R() * H * 0.5), '#ff6060');
          feat(12, (x, t, i) => { // destroços em chamas
            for (let k = 0; k < 3; k++) mid.rect(x - 6 + k * 2, t - 3 - k * 3, 12 - k * 4, 3, ['#3a1a1a', '#2a1010', '#4a2020'][k]);
            mid.px(x, t - 11, '#ff6a00'); mid.px(x + 1, t - 12, '#ffd200'); mid.px(x - 1, t - 10, '#ff3b00');
          });
          break;
      }
      drawNear(near, scene, theme, H, rng(scene.length * 313 + H), night);
      return { sky: sky.cv, cel: cel.cv, clouds: clouds.cv, far: far.cv, mid: mid.cv, near: near.cv, sun: sunCol === null ? null : sun.cv, night };
    });
  }

  // textura do chão (16x16, repete)
  function groundTile(scene, theme) {
    return cached('ground|' + scene, () => {
      const g = canvas(16, 16), R = rng(scene.length * 77);
      g.rect(0, 0, 16, 16, theme.ground);
      const dots = { campo: ['#6a4220', '#a87040'], ferrovelho: ['#5a3418', '#9a6a3a', '#8a3a1a'], pedreira: ['#55524c', '#8a8780', '#9e9b94'],
        lixao: ['#3a3628', '#6a6a4a', '#7a3a2a', '#4a6a8a'], serra: ['#33261a', '#5a4430'], desmanche: ['#4a2a1c', '#7a4a32', '#9a9aa0'],
        vulcao: ['#1a100c', '#3a2820', '#ff5a00'], inferno: ['#140f1c', '#2c2238', '#5e2a7a'],
        praia: ['#c8a05a', '#f0dca0', '#ffffff'], canavial: ['#5a3418', '#9a6a3a'], sertao: ['#8a4a2a', '#c8844a', '#6a3a1a'],
        favela: ['#5a3420', '#9a6a4a', '#a83a2a'], pantanal: ['#2a2014', '#5a4a30', '#3a5a2a'], cidade: ['#3a3a40', '#6a6a70', '#e8d04a'],
        floresta: ['#2a1a0c', '#4a3a20', '#2a5a1a'], neve: ['#5a6a7a', '#c8d8e8', '#ffffff'], cemiterio: ['#1a1410', '#3a3028', '#4a4a4a'],
        canion: ['#6a2a10', '#a84a2a', '#c8703a'], usina: ['#2a2a24', '#5a5a4a', '#d4a017'], geleira: ['#3a6a98', '#8ac0e8', '#ffffff'],
        tempestade: ['#1a1a1a', '#3a3a3a'], lua: ['#6a6a70', '#b0b0b8', '#4a4a50'], marte: ['#5a1a0a', '#a84a2a', '#c86a3a'],
        abismo: ['#08040c', '#2a1a3a', '#6a3a9a'], fim: ['#0a0404', '#3a1010', '#ff3b00'] }[scene] || ['#000', '#fff'];
      for (let i = 0; i < 28; i++) g.px(Math.floor(R() * 16), Math.floor(R() * 16), dots[i % dots.length]);
      for (let i = 0; i < 3; i++) { const x = Math.floor(R() * 14), y = Math.floor(R() * 14); g.rect(x, y, 2, 2, dots[1 % dots.length]); g.px(x, y, shade(dots[1 % dots.length], 0.25)); }
      if (scene === 'vulcao') for (let i = 0; i < 6; i++) g.px(3 + i, 8 + (i % 2), '#ff8c1a');
      return g.cv;
    });
  }

  GR.Pixel = {
    PPM, CPX, K, shade, mix, canvas,
    blockSprite, wheelSprite, coinFrame,
    rockSprite, boxSprite, logSprite, barrierSprite, rampSprite, nailsSprite,
    sceneLayers, groundTile, TW, zonePixel, LX, LY
  };
})(typeof window !== 'undefined' ? window : globalThis);
