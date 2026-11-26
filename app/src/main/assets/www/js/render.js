/* Gambiarra Racing - desenho do mundo, do carro e dos efeitos */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const TAU = Math.PI * 2;

  // ---------- utilidades ----------
  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= 1 + amt; g *= 1 + amt; b *= 1 + amt; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function roundRect(ctx, x, y, w, h, r) {
    r = Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h); ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }
  function poly(ctx, pts) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    ctx.closePath();
  }

  // ---------- pinturas (design) ----------
  function fillPattern(ctx, design, x0, y0, w, h, seed) {
    const rng = GR.mulberry32(seed || 9);
    ctx.fillStyle = design.body;
    ctx.fillRect(x0, y0, w, h);
    switch (design.pattern) {
      case 'rust':
        for (let i = 0; i < 14; i++) {
          ctx.fillStyle = i % 2 ? 'rgba(110,50,20,0.55)' : 'rgba(200,110,50,0.45)';
          ctx.beginPath();
          ctx.ellipse(x0 + rng() * w, y0 + rng() * h, 0.05 + rng() * 0.16, 0.03 + rng() * 0.08, rng() * 3, 0, TAU);
          ctx.fill();
        }
        break;
      case 'tape':
        ctx.fillStyle = '#c8ccd0';
        for (let i = 0; i < 5; i++) {
          const cx = x0 + (i + 0.5) * w / 5 + (rng() - 0.5) * 0.2;
          ctx.save(); ctx.translate(cx, y0 + h / 2); ctx.rotate((rng() - 0.5) * 1.4);
          ctx.fillRect(-0.09, -h, 0.18, h * 2);
          ctx.strokeStyle = 'rgba(80,80,80,0.35)'; ctx.lineWidth = 0.01;
          for (let k = -6; k < 6; k++) { ctx.beginPath(); ctx.moveTo(-0.09, k * 0.08); ctx.lineTo(0.09, k * 0.08 + 0.02); ctx.stroke(); }
          ctx.restore();
        }
        break;
      case 'solid':
        ctx.fillStyle = 'rgba(255,255,255,0.18)';
        ctx.fillRect(x0, y0 + h * 0.62, w, h * 0.1);
        ctx.fillStyle = design.accent;
        ctx.fillRect(x0, y0 + h * 0.2, w, h * 0.08);
        break;
      case 'flames': {
        const grad = ctx.createLinearGradient(x0 + w, 0, x0, 0);
        grad.addColorStop(0, '#ffd200'); grad.addColorStop(0.5, '#ff7a00'); grad.addColorStop(1, '#d62000');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(x0 + w, y0 + h * 0.15);
        const n = 5;
        for (let i = 0; i <= n; i++) {
          const fx = x0 + w - (i / n) * w * 0.85;
          const len = w * (0.25 + 0.2 * Math.sin(i * 1.7));
          ctx.quadraticCurveTo(fx - len * 0.4, y0 + h * (0.25 + (i % 2) * 0.5), fx - len, y0 + h * 0.5);
          ctx.quadraticCurveTo(fx - len * 0.5, y0 + h * 0.55, fx - w / n * 0.5, y0 + h * (0.2 + (i % 2) * 0.5));
        }
        ctx.lineTo(x0 + w, y0 + h * 0.85);
        ctx.closePath(); ctx.fill();
        break;
      }
      case 'camo': {
        const cols = [design.accent, '#6b7f3a', '#8a7a4a', '#2a2a1a'];
        for (let i = 0; i < 18; i++) {
          ctx.fillStyle = cols[i % cols.length];
          ctx.beginPath();
          ctx.ellipse(x0 + rng() * w, y0 + rng() * h, 0.08 + rng() * 0.2, 0.05 + rng() * 0.1, rng() * 3, 0, TAU);
          ctx.fill();
        }
        break;
      }
      case 'chrome': {
        const grad = ctx.createLinearGradient(0, y0, 0, y0 + h);
        grad.addColorStop(0, '#6c7a86'); grad.addColorStop(0.45, '#ffffff'); grad.addColorStop(0.55, '#aeb8c2'); grad.addColorStop(1, '#4d5a66');
        ctx.fillStyle = grad; ctx.fillRect(x0, y0, w, h);
        break;
      }
      case 'rainbow': {
        const cols = ['#e74c3c', '#f39c12', '#f1c40f', '#2ecc71', '#3498db', '#8e44ad'];
        const sh = h / cols.length;
        for (let i = 0; i < cols.length; i++) { ctx.fillStyle = cols[i]; ctx.fillRect(x0, y0 + h - (i + 1) * sh, w, sh + 0.005); }
        break;
      }
    }
  }

  // ---------- imagens das peças (geradas pelo Gemini) ----------
  const IMGS = {};
  function partImage(cat, id) {
    const k = cat + '/' + id;
    let e = IMGS[k];
    if (!e) {
      e = IMGS[k] = { img: new Image(), ok: false };
      e.img.onload = () => { e.ok = true; };
      e.img.src = 'img/pecas/' + k + '.png';
    }
    return e.ok ? e.img : null;
  }
  function loadImage(path) {
    let e = IMGS[path];
    if (!e) {
      e = IMGS[path] = { img: new Image(), ok: false };
      e.img.onload = () => { e.ok = true; };
      e.img.src = path;
    }
    return e.ok ? e.img : null;
  }
  // quadro do obstáculo conforme o dano: 1 inteiro, 2 rachado, 3 muito quebrado (4 = destroços)
  function obstacleFrame(kind, frac) {
    if (kind === 'rampa' || kind === 'pregos') return loadImage('img/obstaculos/' + kind + '.png');
    const f = frac > 0.75 ? 1 : frac > 0.4 ? 2 : 3;
    return loadImage('img/obstaculos/' + kind + '_' + f + '.png');
  }
  // desenha uma imagem em coordenadas do mundo (y para cima), com a base em y=baseY
  function drawSprite(ctx, img, cx, baseY, w, h) {
    ctx.save();
    ctx.translate(cx, baseY);
    ctx.scale(1, -1);
    ctx.drawImage(img, -w / 2, -h, w, h);
    ctx.restore();
  }

  // ---------- carro ----------
  function chassisPath(ctx, style, hl, h) {
    const y0 = -h / 2, y1 = h / 2;
    switch (style) {
      case 'beetle':
        ctx.beginPath();
        ctx.moveTo(-hl, y0 + 0.05);
        ctx.quadraticCurveTo(-hl - 0.05, y1, -hl * 0.6, y1);
        ctx.lineTo(hl * 0.55, y1);
        ctx.quadraticCurveTo(hl + 0.08, y1 - 0.02, hl, y0 + 0.05);
        ctx.lineTo(hl, y0); ctx.lineTo(-hl, y0); ctx.closePath();
        break;
      case 'jeep':
        poly(ctx, [[-hl, y0], [hl, y0], [hl, y1 - 0.12], [hl - 0.15, y1], [-hl, y1]]);
        break;
      case 'kombi': roundRect(ctx, -hl, y0, hl * 2, h, 0.12); break;
      case 'armored': poly(ctx, [[-hl, y0], [hl, y0], [hl + 0.05, y1 - 0.15], [hl - 0.1, y1], [-hl, y1]]); break;
      default: roundRect(ctx, -hl, y0, hl * 2, h, 0.05);
    }
  }

  function drawWheel(ctx, style, r, angle, hpFrac) {
    ctx.save();
    ctx.rotate(angle);
    const dark = '#1d1d1d';
    let rim = r * 0.55, rimCol = '#9aa3ab';
    switch (style) {
      case 'wheelbarrow': rim = r * 0.72; rimCol = '#c0392b'; break;
      case 'bald': rim = r * 0.58; rimCol = '#7f8c8d'; break;
      case 'beetle': rim = r * 0.6; rimCol = '#e8e8e8'; break;
      case 'offroad': rim = r * 0.55; rimCol = '#34495e'; break;
      case 'tractor': rim = r * 0.5; rimCol = '#f1c40f'; break;
      case 'monster': rim = r * 0.48; rimCol = '#d62c1a'; break;
    }
    // pneu
    ctx.fillStyle = dark;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill();
    if (style === 'offroad' || style === 'tractor' || style === 'monster') {
      const n = style === 'monster' ? 16 : 14;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU;
        ctx.save(); ctx.rotate(a);
        ctx.fillStyle = '#262626';
        if (style === 'tractor') poly(ctx, [[r * 0.82, -0.04], [r * 1.07, -0.09], [r * 1.07, 0.02], [r * 0.82, 0.07]]);
        else roundRect(ctx, r * 0.86, -r * 0.1, r * 0.2, r * 0.2, r * 0.04);
        ctx.fill(); ctx.restore();
      }
    }
    if (style === 'beetle') { ctx.fillStyle = '#f2f2f2'; ctx.beginPath(); ctx.arc(0, 0, r * 0.75, 0, TAU); ctx.fill(); ctx.fillStyle = dark; ctx.beginPath(); ctx.arc(0, 0, r * 0.66, 0, TAU); ctx.fill(); }
    // aro
    ctx.fillStyle = rimCol;
    ctx.beginPath(); ctx.arc(0, 0, rim, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.45)'; ctx.lineWidth = r * 0.06;
    if (style === 'wheelbarrow') {
      ctx.fillStyle = '#5a1a12'; ctx.beginPath(); ctx.arc(0, 0, rim * 0.85, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#c0392b'; ctx.lineWidth = r * 0.07;
      for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(i * TAU / 4) * rim, Math.sin(i * TAU / 4) * rim); ctx.stroke(); }
    } else if (style === 'beetle') {
      const g = ctx.createRadialGradient(-rim * 0.3, -rim * 0.3, rim * 0.1, 0, 0, rim);
      g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8c959e');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rim * 0.9, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,0.3)'; ctx.lineWidth = 0.015;
      ctx.beginPath(); ctx.moveTo(-rim * 0.5, 0); ctx.lineTo(rim * 0.5, 0); ctx.stroke();
    } else {
      const n = style === 'tractor' ? 8 : 5;
      for (let i = 0; i < n; i++) {
        const a = i / n * TAU;
        ctx.beginPath(); ctx.arc(Math.cos(a) * rim * 0.6, Math.sin(a) * rim * 0.6, rim * 0.13, 0, TAU);
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fill();
      }
    }
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(0, 0, rim * 0.18, 0, TAU); ctx.fill();
    // remendos quando danificado
    if (hpFrac < 0.6) {
      ctx.fillStyle = '#6b6b6b';
      const k = hpFrac < 0.25 ? 4 : 2;
      for (let i = 0; i < k; i++) { ctx.save(); ctx.rotate(i * 2.1 + 0.5); ctx.fillRect(r * 0.75, -r * 0.12, r * 0.22, r * 0.24); ctx.restore(); }
    }
    ctx.restore();
  }

  function drawMotor(ctx, m, mg, t, gas, hpFrac) {
    const { x, y, w, h } = mg;
    ctx.save();
    ctx.translate(x, y);
    const shake = gas ? Math.sin(t * 60) * 0.008 : Math.sin(t * 30) * 0.003;
    ctx.translate(0, shake);
    ctx.lineWidth = 0.025; ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    const sprite = partImage('motor', m.id);
    if (sprite) {
      const asp = sprite.width / sprite.height;
      let dw = w * 1.5, dh = dw / asp;
      if (dh > h * 2.4) { dh = h * 2.4; dw = dh * asp; }
      if (hpFrac < 1) ctx.filter = 'brightness(' + (0.5 + 0.5 * hpFrac).toFixed(2) + ')';
      drawSprite(ctx, sprite, 0, -h / 2 - 0.02, dw, dh);
      ctx.filter = 'none';
      const fogo = m.style === 'jet' && gas && loadImage('img/efeitos/fogo_' + (1 + Math.floor(t * 18) % 8) + '.png');
      if (fogo) {
        const fw = dw * 0.8, fh = fw * fogo.height / fogo.width;
        drawSprite(ctx, fogo, -dw / 2 - fw * 0.35, -h / 2 + dh * 0.45 - fh / 2, fw, fh);
      } else if (m.style === 'jet' && gas) {
        const fl = 0.3 + Math.random() * 0.25;
        const fg = ctx.createLinearGradient(-dw / 2, 0, -dw / 2 - fl, 0);
        fg.addColorStop(0, 'rgba(255,240,120,0.95)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
        ctx.fillStyle = fg; ctx.beginPath();
        ctx.moveTo(-dw * 0.45, -h / 2 + dh * 0.55); ctx.lineTo(-dw / 2 - fl, -h / 2 + dh * 0.4); ctx.lineTo(-dw * 0.45, -h / 2 + dh * 0.25); ctx.fill();
      }
      ctx.restore();
      return;
    }
    switch (m.style) {
      case 'blender': {
        ctx.fillStyle = '#e6e6e6'; roundRect(ctx, -w / 2, -h / 2, w, h * 0.45, 0.04); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(200,235,255,0.55)';
        poly(ctx, [[-w * 0.35, -h * 0.05], [w * 0.35, -h * 0.05], [w * 0.45, h * 0.85], [-w * 0.45, h * 0.85]]); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.translate(0, h * 0.1); ctx.rotate(t * (gas ? 40 : 8));
        ctx.fillStyle = '#888'; ctx.fillRect(-w * 0.25, -0.015, w * 0.5, 0.03); ctx.restore();
        ctx.fillStyle = '#333'; ctx.fillRect(-w * 0.48, h * 0.8, w * 0.96, h * 0.12);
        break;
      }
      case 'mower': {
        ctx.fillStyle = m.color; roundRect(ctx, -w / 2, -h / 2, w, h * 0.8, 0.05); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.arc(-w * 0.1, h * 0.35, h * 0.22, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#111'; ctx.lineWidth = 0.015;
        ctx.beginPath(); ctx.moveTo(w * 0.3, 0); ctx.lineTo(w * 0.6, h * 0.5); ctx.stroke();
        ctx.fillStyle = '#c0c0c0'; ctx.fillRect(-w * 0.55, -h * 0.1, w * 0.12, h * 0.25);
        break;
      }
      case 'boxer': {
        ctx.fillStyle = m.color; roundRect(ctx, -w / 2, -h / 2, w, h, 0.08); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(0,0,0,0.35)';
        for (let i = 1; i < 6; i++) { ctx.beginPath(); ctx.moveTo(-w / 2 + i * w / 6, -h / 2); ctx.lineTo(-w / 2 + i * w / 6, h / 2); ctx.stroke(); }
        ctx.fillStyle = '#3d3d3d'; ctx.beginPath(); ctx.arc(0, h * 0.55, h * 0.28, Math.PI, 0); ctx.fill();
        break;
      }
      case 'inline6': {
        ctx.fillStyle = m.color; roundRect(ctx, -w / 2, -h / 2, w, h * 0.8, 0.04); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#ddd';
        for (let i = 0; i < 6; i++) { ctx.fillRect(-w / 2 + 0.03 + i * (w - 0.06) / 6, h * 0.3, (w - 0.06) / 6 - 0.015, h * 0.12); }
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(0, h * 0.55, w * 0.25, h * 0.14, 0, 0, TAU); ctx.fill();
        break;
      }
      case 'v8': {
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#6d7780'); g.addColorStop(0.5, '#f4f6f8'); g.addColorStop(1, '#7d8790');
        ctx.fillStyle = g; roundRect(ctx, -w / 2, -h / 2, w, h * 0.75, 0.04); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c0392b'; roundRect(ctx, -w * 0.3, h * 0.2, w * 0.6, h * 0.35, 0.03); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#888'; ctx.fillRect(-w * 0.2, h * 0.55, w * 0.4, h * 0.25);
        ctx.fillStyle = '#555';
        for (let i = 0; i < 3; i++) ctx.fillRect(-w * 0.18 + i * w * 0.13, h * 0.78, w * 0.08, h * 0.06);
        // escapamentos
        ctx.strokeStyle = '#9aa'; ctx.lineWidth = 0.04;
        ctx.beginPath(); ctx.moveTo(-w * 0.45, -h * 0.2); ctx.lineTo(-w * 0.62, h * 0.1); ctx.stroke();
        break;
      }
      case 'jet': {
        const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
        g.addColorStop(0, '#555'); g.addColorStop(0.5, '#ddd'); g.addColorStop(1, '#666');
        ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, h * 0.1, w * 0.55, h * 0.48, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#222'; ctx.beginPath(); ctx.ellipse(w * 0.5, h * 0.1, w * 0.08, h * 0.4, 0, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(w * 0.5, h * 0.1); ctx.rotate(t * 30);
        ctx.strokeStyle = '#999'; ctx.lineWidth = 0.012;
        for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, h * 0.35); ctx.stroke(); ctx.rotate(TAU / 6); }
        ctx.restore();
        ctx.fillStyle = m.color; ctx.fillRect(-w * 0.2, -h * 0.35, w * 0.4, h * 0.08);
        if (gas) {
          const fl = 0.25 + Math.random() * 0.2;
          const fg = ctx.createLinearGradient(-w * 0.55, 0, -w * 0.55 - fl, 0);
          fg.addColorStop(0, 'rgba(255,240,120,0.95)'); fg.addColorStop(1, 'rgba(255,60,0,0)');
          ctx.fillStyle = fg; ctx.beginPath();
          ctx.moveTo(-w * 0.5, h * 0.4); ctx.lineTo(-w * 0.55 - fl, h * 0.1); ctx.lineTo(-w * 0.5, -h * 0.2); ctx.fill();
        }
        break;
      }
    }
    if (hpFrac < 0.5) { // manchas de óleo/queimado
      ctx.fillStyle = 'rgba(0,0,0,' + (0.5 - hpFrac) + ')';
      ctx.fillRect(-w / 2, -h / 2, w, h * 0.8);
    }
    ctx.restore();
  }

  function drawDriver(ctx, geo, along) {
    const c = geo.cabin;
    const cx = along === undefined ? (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4 : c[0][0] + (c[1][0] - c[0][0]) * along;
    const top = c[2][1];
    const hr = Math.min(0.14, (top - c[0][1]) * 0.28);
    const hy = top - hr * 1.6;
    ctx.fillStyle = '#2c3e50';
    roundRect(ctx, cx - hr * 0.9, c[0][1], hr * 1.8, hy - c[0][1], hr * 0.4); ctx.fill();
    ctx.fillStyle = '#f0c27b';
    ctx.beginPath(); ctx.arc(cx, hy, hr, 0, TAU); ctx.fill();
    ctx.fillStyle = '#f1c40f'; // capacete
    ctx.beginPath(); ctx.arc(cx, hy + hr * 0.15, hr * 1.05, 0.1, Math.PI - 0.1); ctx.fill();
    ctx.fillStyle = '#222';
    ctx.fillRect(cx + hr * 0.2, hy - hr * 0.1, hr * 0.8, hr * 0.35);
    // braço no volante
    ctx.strokeStyle = '#2c3e50'; ctx.lineWidth = hr * 0.5;
    ctx.beginPath(); ctx.moveTo(cx, hy - hr * 2); ctx.lineTo(cx + hr * 2.2, hy - hr * 1.6); ctx.stroke();
    ctx.strokeStyle = '#111'; ctx.lineWidth = hr * 0.25;
    ctx.beginPath(); ctx.moveTo(cx + hr * 2.2, hy - hr * 2.5); ctx.lineTo(cx + hr * 2.6, hy - hr * 1.0); ctx.stroke();
  }

  function drawGlass(ctx, v, design, geo, hpFrac) {
    const c = geo.cabin;
    if (v.style !== 'none' && hpFrac > 0) {
      ctx.fillStyle = v.tint;
      poly(ctx, c); ctx.fill();
      ctx.save(); poly(ctx, c); ctx.clip();
      ctx.lineWidth = 0.012;
      if (v.style === 'frosted') {
        ctx.strokeStyle = 'rgba(255,255,255,0.5)';
        for (let x = -2; x < 2; x += 0.06) { ctx.beginPath(); ctx.moveTo(x, c[0][1]); ctx.lineTo(x, c[2][1]); ctx.stroke(); }
      } else if (v.style === 'film') {
        ctx.strokeStyle = 'rgba(255,255,255,0.6)';
        for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(-2, c[0][1] + i * 0.12); ctx.quadraticCurveTo(0, c[0][1] + i * 0.12 + 0.08, 2, c[0][1] + i * 0.12 - 0.05); ctx.stroke(); }
      } else {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.beginPath(); ctx.moveTo(c[1][0] - 0.1, c[0][1]); ctx.lineTo(c[1][0] - 0.25, c[0][1]); ctx.lineTo(c[2][0] - 0.35, c[2][1]); ctx.lineTo(c[2][0] - 0.2, c[2][1]); ctx.fill();
      }
      if (hpFrac < 0.6) { // rachaduras
        ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.015;
        const rng = GR.mulberry32(77);
        const n = hpFrac < 0.3 ? 9 : 4;
        const ox = (c[0][0] + c[1][0]) / 2, oy = (c[0][1] + c[2][1]) / 2;
        for (let i = 0; i < n; i++) {
          ctx.beginPath(); ctx.moveTo(ox, oy);
          let px = ox, py = oy;
          const a = rng() * TAU;
          for (let k = 0; k < 3; k++) { px += Math.cos(a + (rng() - 0.5)) * 0.12; py += Math.sin(a + (rng() - 0.5)) * 0.12; ctx.lineTo(px, py); }
          ctx.stroke();
        }
      }
      ctx.restore();
    }
    // moldura / santantônio
    ctx.strokeStyle = v.style === 'armored' ? '#2b2b2b' : shade(design.body, -0.35);
    ctx.lineWidth = v.style === 'armored' ? 0.09 : 0.05;
    ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(c[0][0], c[0][1]); ctx.lineTo(c[3][0], c[3][1]); ctx.lineTo(c[2][0], c[2][1]); ctx.lineTo(c[1][0], c[1][1]); ctx.stroke();
    if (v.style === 'none' || hpFrac <= 0) {
      ctx.beginPath(); ctx.moveTo((c[0][0] + c[1][0]) / 2, c[0][1]); ctx.lineTo((c[2][0] + c[3][0]) / 2, c[2][1]); ctx.stroke();
    }
  }

  // ---------- carro com imagens ----------
  const PAINT_MODES = {
    tape: { base: 'color', ba: 0.7, dec: 'source-over', da: 1 },
    solid: { base: 'color', ba: 0.85, dec: 'source-over', da: 0.45 },
    flames: { base: 'multiply', color: '#262626', ba: 0.85, dec: 'source-over', da: 0.95 },
    camo: { base: 'color', ba: 0.75, dec: 'color', da: 0.8 },
    chrome: { base: 'color', color: '#9aa4ad', ba: 0.95, dec: 'overlay', da: 0.6 },
    rainbow: { base: null, dec: 'color', da: 0.85 }
  };
  const PAINTED = {};
  function masked(img, draw) {
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d');
    draw(x, cv.width, cv.height);
    x.setTransform(1, 0, 0, 1, 0, 0);
    x.globalCompositeOperation = 'destination-in';
    x.drawImage(img, 0, 0);
    return cv;
  }
  // chassi com a pintura (design) aplicada por cima, preservando ferrugem e detalhes
  function paintedChassis(c, d, strength) {
    const img = partImage('chassi', c.id);
    if (!img) return null;
    const key = c.id + '|' + d.id;
    if (PAINTED[key]) return PAINTED[key];
    const cv = document.createElement('canvas');
    cv.width = img.width; cv.height = img.height;
    const x = cv.getContext('2d');
    x.drawImage(img, 0, 0);
    const mode = PAINT_MODES[d.pattern];
    if (mode) {
      const k = strength === undefined ? 1 : strength;
      if (mode.base) {
        const base = masked(img, (bx, W, H) => { bx.fillStyle = mode.color || d.body; bx.fillRect(0, 0, W, H); });
        x.globalCompositeOperation = mode.base; x.globalAlpha = mode.ba * k;
        x.drawImage(base, 0, 0);
      }
      const dec = masked(img, (dx, W, H) => {
        const sc = W / 3.2; dx.scale(sc, sc);
        fillPattern(dx, Object.assign({}, d, { body: 'rgba(0,0,0,0)' }), 0, 0, W / sc, H / sc, 7);
      });
      x.globalCompositeOperation = mode.dec; x.globalAlpha = mode.da * k;
      x.drawImage(dec, 0, 0);
      x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1;
    }
    PAINTED[key] = cv;
    return cv;
  }

  function drawWheelSprite(ctx, img, r, angle, hpFrac) {
    ctx.save();
    ctx.rotate(angle);
    if (hpFrac < 1) ctx.filter = 'brightness(' + (0.55 + 0.45 * hpFrac).toFixed(2) + ')';
    const d = r * 2.04;
    ctx.scale(1, -1);
    ctx.drawImage(img, -d / 2, -d / 2, d, d);
    ctx.restore();
  }

  function drawGlassSprite(ctx, v, geo, hpFrac) {
    if (v.style === 'none' || hpFrac <= 0) return;
    const c = geo.cabin;
    if (geo.sprite.windows) {
      // o vidro aparece pelas janelas vazadas da imagem do chassi
      ctx.fillStyle = v.tint; poly(ctx, c); ctx.fill();
      if (v.style === 'frosted') {
        ctx.save(); poly(ctx, c); ctx.clip();
        ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 0.012;
        for (let x = c[0][0]; x < c[1][0]; x += 0.06) { ctx.beginPath(); ctx.moveTo(x, c[0][1]); ctx.lineTo(x, c[2][1]); ctx.stroke(); }
        ctx.restore();
      }
    } else {
      // veículo aberto: um para-brisa na frente da cabine
      const x1 = c[1][0], yb = c[1][1], yt = c[2][1];
      const top = yb + (yt - yb) * 0.75;
      const pts = [[x1 - 0.02, yb], [x1 + 0.05, yb], [x1 - 0.13, top], [x1 - 0.2, top]];
      ctx.fillStyle = v.tint; poly(ctx, pts); ctx.fill();
      ctx.strokeStyle = v.style === 'armored' ? '#2b2b2b' : '#3a3a3a'; ctx.lineWidth = v.style === 'armored' ? 0.06 : 0.03;
      ctx.stroke();
    }
    if (hpFrac < 0.6) {
      ctx.strokeStyle = 'rgba(255,255,255,0.9)'; ctx.lineWidth = 0.015;
      const rng = GR.mulberry32(77);
      const n = hpFrac < 0.3 ? 9 : 4;
      const ox = c[0][0] + (c[1][0] - c[0][0]) * 0.75, oy = (c[0][1] + c[2][1]) / 2;
      for (let i = 0; i < n; i++) {
        ctx.beginPath(); ctx.moveTo(ox, oy);
        let px = ox, py = oy; const a = rng() * TAU;
        for (let k = 0; k < 3; k++) { px += Math.cos(a + (rng() - 0.5)) * 0.12; py += Math.sin(a + (rng() - 0.5)) * 0.12; ctx.lineTo(px, py); }
        ctx.stroke();
      }
    }
  }

  // retorna true se conseguiu desenhar o carro com as imagens
  function drawCarSprites(ctx, stats, geo, pose, wheels, hpFrac, t, gas) {
    const sp = geo.sprite;
    const body = paintedChassis(stats.chassi, stats.design, sp.paint);
    if (!body) return false;
    const wImg = partImage('rodas', stats.rodas.id);
    ctx.save();
    ctx.translate(pose.x, pose.y); ctx.rotate(pose.a);
    ctx.lineJoin = 'round';
    drawDriver(ctx, geo, 0.62);
    drawGlassSprite(ctx, stats.vidros, geo, hpFrac.vidros);
    const dmg = hpFrac.chassi;
    if (dmg < 1) ctx.filter = 'brightness(' + (0.55 + 0.45 * dmg).toFixed(2) + ') saturate(' + (0.6 + 0.4 * dmg).toFixed(2) + ')';
    drawSprite(ctx, body, sp.x + sp.w / 2, sp.top - sp.h, sp.w, sp.h);
    ctx.filter = 'none';
    drawMotor(ctx, stats.motor, geo.motor, t, gas, hpFrac.motor);
    ctx.restore();
    for (const w of wheels) {
      ctx.save(); ctx.translate(w.x, w.y);
      if (wImg) drawWheelSprite(ctx, wImg, geo.r, w.a, hpFrac.rodas);
      else drawWheel(ctx, stats.rodas.style, geo.r, w.a, hpFrac.rodas);
      ctx.restore();
    }
    return true;
  }

  // pose: {x,y,a}  wheels: [{x,y,a}] em coordenadas do mundo (ou locais se pose for origem)
  function drawCar(ctx, stats, geo, pose, wheels, hpFrac, t, gas) {
    const c = stats.chassi, d = stats.design;
    const hl = geo.hl, h = geo.h;
    // suspensão (molas)
    ctx.save();
    ctx.translate(pose.x, pose.y); ctx.rotate(pose.a);
    const cos = Math.cos(-pose.a), sin = Math.sin(-pose.a);
    ctx.strokeStyle = '#555'; ctx.lineWidth = 0.05;
    for (let i = 0; i < wheels.length; i++) {
      const wx = wheels[i].x - pose.x, wy = wheels[i].y - pose.y;
      const lx = wx * cos - wy * sin, ly = wx * sin + wy * cos;
      const top = -h / 2 + 0.02;
      ctx.beginPath();
      const n = 6;
      for (let k = 0; k <= n; k++) {
        const yy = top + (ly - top) * k / n;
        ctx.lineTo(geo.wheels[i].x + (k % 2 ? 0.06 : -0.06), yy);
      }
      ctx.stroke();
    }
    ctx.restore();

    if (geo.sprite && drawCarSprites(ctx, stats, geo, pose, wheels, hpFrac, t, gas)) return;

    // rodas
    const wImg = partImage('rodas', stats.rodas.id);
    for (const w of wheels) {
      ctx.save(); ctx.translate(w.x, w.y);
      if (wImg) drawWheelSprite(ctx, wImg, geo.r, w.a, hpFrac.rodas);
      else drawWheel(ctx, stats.rodas.style, geo.r, w.a, hpFrac.rodas);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(pose.x, pose.y); ctx.rotate(pose.a);
    ctx.lineJoin = 'round';

    // motorista e vidro
    drawDriver(ctx, geo);
    drawGlass(ctx, stats.vidros, d, geo, hpFrac.vidros);

    // carroceria
    chassisPath(ctx, c.style, hl, h);
    ctx.save(); ctx.clip();
    if (c.style === 'rolima') {
      ctx.fillStyle = '#b07a45'; ctx.fillRect(-hl, -h / 2, hl * 2, h);
      ctx.globalAlpha = 0.55; fillPattern(ctx, d, -hl, -h / 2, hl * 2, h, 3); ctx.globalAlpha = 1;
      ctx.strokeStyle = 'rgba(60,30,10,0.5)'; ctx.lineWidth = 0.015;
      for (let i = 1; i < 3; i++) { ctx.beginPath(); ctx.moveTo(-hl, -h / 2 + i * h / 3); ctx.lineTo(hl, -h / 2 + i * h / 3); ctx.stroke(); }
    } else {
      fillPattern(ctx, d, -hl - 0.1, -h / 2, hl * 2 + 0.2, h, 3);
    }
    if (c.style === 'kombi') { ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-hl, h * 0.05, hl * 2, h * 0.18); }
    if (c.style === 'armored') {
      ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-hl, -h / 2, hl * 2, h * 0.3);
      ctx.fillStyle = '#ddd';
      for (let x = -hl + 0.12; x < hl; x += 0.25) { ctx.beginPath(); ctx.arc(x, h * 0.32, 0.025, 0, TAU); ctx.arc(x, -h * 0.32, 0.025, 0, TAU); ctx.fill(); }
    }
    // amassados
    const dmg = 1 - hpFrac.chassi;
    if (dmg > 0.15) {
      const rng = GR.mulberry32(21);
      for (let i = 0; i < Math.floor(dmg * 10); i++) {
        ctx.fillStyle = 'rgba(30,20,10,0.35)';
        ctx.beginPath(); ctx.ellipse(-hl + rng() * hl * 2, -h / 2 + rng() * h, 0.08 + rng() * 0.1, 0.04 + rng() * 0.05, rng() * 3, 0, TAU); ctx.fill();
      }
    }
    ctx.restore();
    chassisPath(ctx, c.style, hl, h);
    ctx.strokeStyle = 'rgba(0,0,0,0.65)'; ctx.lineWidth = 0.035; ctx.stroke();

    if (c.style === 'cage') { // tubos da gaiola
      ctx.strokeStyle = shade(d.body, -0.4); ctx.lineWidth = 0.05;
      const cb = geo.cabin;
      ctx.beginPath();
      ctx.moveTo(-hl, h / 2); ctx.lineTo(cb[3][0], cb[3][1]); ctx.lineTo(cb[2][0], cb[2][1]); ctx.lineTo(hl, h / 2);
      ctx.moveTo(-hl, -h / 2); ctx.lineTo(-hl * 0.3, h / 2); ctx.lineTo(hl * 0.3, -h / 2); ctx.lineTo(hl * 0.8, h / 2);
      ctx.stroke();
    }
    // farol e lanterna
    ctx.fillStyle = '#fff6a8'; ctx.beginPath(); ctx.arc(hl - 0.06, h * 0.1, 0.06, 0, TAU); ctx.fill();
    ctx.fillStyle = '#e74c3c'; ctx.fillRect(-hl - 0.02, h * 0.05, 0.06, 0.1);
    // para-choque de gambiarra
    ctx.fillStyle = '#555'; ctx.fillRect(hl - 0.02, -h / 2 + 0.02, 0.1, h * 0.35);
    ctx.fillRect(-hl - 0.08, -h / 2 + 0.02, 0.1, h * 0.35);

    drawMotor(ctx, stats.motor, geo.motor, t, gas, hpFrac.motor);
    ctx.restore();
  }

  // ---------- obstáculos ----------
  function drawObstacle(ctx, kind, body, theme, ud) {
    const p = body.getPosition(), a = body.getAngle();
    const frac = ud && ud.maxHp ? Math.max(0, ud.hp / ud.maxHp) : 1;
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(a);
    ctx.lineWidth = 0.04; ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineJoin = 'round';
    const o = ud && ud.o;
    const spr = obstacleFrame(kind, frac);
    if (spr && drawObstacleSprite(ctx, kind, spr, o)) { ctx.restore(); return; }
    switch (kind) {
      case 'pedra': {
        poly(ctx, o.verts);
        ctx.fillStyle = theme.rock; ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip();
        ctx.fillStyle = 'rgba(255,255,255,0.15)';
        ctx.beginPath(); ctx.ellipse(-o.size * 0.2, o.size * 0.3, o.size * 0.5, o.size * 0.25, -0.3, 0, TAU); ctx.fill();
        ctx.restore();
        break;
      }
      case 'barreira': {
        poly(ctx, o.verts);
        ctx.fillStyle = '#b9b5ad'; ctx.fill();
        ctx.save(); ctx.clip();
        for (let i = -3; i < 4; i++) {
          ctx.fillStyle = i % 2 ? '#d62c1a' : '#f4f4f4';
          ctx.beginPath(); ctx.moveTo(i * 0.3, o.h * 0.55); ctx.lineTo(i * 0.3 + 0.3, o.h * 0.55); ctx.lineTo(i * 0.3 + 0.45, o.h * 0.8); ctx.lineTo(i * 0.3 + 0.15, o.h * 0.8); ctx.fill();
        }
        ctx.restore();
        poly(ctx, o.verts); ctx.stroke();
        break;
      }
      case 'rampa': {
        poly(ctx, o.verts);
        ctx.fillStyle = '#c8954f'; ctx.fill(); ctx.stroke();
        ctx.strokeStyle = 'rgba(80,40,10,0.6)'; ctx.lineWidth = 0.025;
        for (let i = 1; i < 5; i++) { const x = -o.len / 2 + i * o.len / 5; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, (x + o.len / 2) / o.len * o.h); ctx.stroke(); }
        ctx.fillStyle = '#f1c40f'; ctx.fillRect(o.len / 2 - 0.25, o.h - 0.08, 0.25, 0.08);
        break;
      }
      case 'pregos': {
        ctx.fillStyle = '#7a5230'; ctx.fillRect(-o.len / 2, -0.1, o.len, 0.12);
        ctx.fillStyle = '#c9ced3';
        for (let x = -o.len / 2 + 0.08; x < o.len / 2; x += 0.16) { ctx.beginPath(); ctx.moveTo(x - 0.035, 0.02); ctx.lineTo(x, 0.2); ctx.lineTo(x + 0.035, 0.02); ctx.fill(); }
        break;
      }
      case 'caixa': {
        const s = 0.4;
        ctx.fillStyle = '#c58a3e'; ctx.fillRect(-s, -s, s * 2, s * 2); ctx.strokeRect(-s, -s, s * 2, s * 2);
        ctx.strokeStyle = '#7a5020'; ctx.lineWidth = 0.06;
        ctx.strokeRect(-s + 0.05, -s + 0.05, s * 2 - 0.1, s * 2 - 0.1);
        ctx.beginPath(); ctx.moveTo(-s + 0.05, -s + 0.05); ctx.lineTo(s - 0.05, s - 0.05); ctx.stroke();
        break;
      }
      case 'pneu': {
        ctx.fillStyle = '#222'; roundRect(ctx, -0.38, -0.16, 0.76, 0.32, 0.12); ctx.fill(); ctx.stroke();
        ctx.strokeStyle = '#444'; ctx.lineWidth = 0.03;
        for (let x = -0.3; x <= 0.3; x += 0.1) { ctx.beginPath(); ctx.moveTo(x, -0.16); ctx.lineTo(x + 0.04, 0.16); ctx.stroke(); }
        break;
      }
      case 'tambor': {
        ctx.fillStyle = '#2d6cb3'; ctx.fillRect(-0.3, -0.42, 0.6, 0.84); ctx.strokeRect(-0.3, -0.42, 0.6, 0.84);
        ctx.fillStyle = '#1f4f87'; ctx.fillRect(-0.3, -0.18, 0.6, 0.05); ctx.fillRect(-0.3, 0.14, 0.6, 0.05);
        ctx.fillStyle = '#f1c40f'; ctx.beginPath(); ctx.moveTo(0, 0.1); ctx.lineTo(0.1, -0.07); ctx.lineTo(-0.1, -0.07); ctx.fill();
        break;
      }
      case 'tora': {
        const r = o.r;
        ctx.fillStyle = '#8b5a2b'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#d2a56c'; ctx.beginPath(); ctx.arc(0, 0, r * 0.82, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#a0703a'; ctx.lineWidth = 0.02;
        for (let k = 1; k < 4; k++) { ctx.beginPath(); ctx.arc(0.02, 0.01, r * 0.2 * k, 0, TAU); ctx.stroke(); }
        ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(r * 0.8, 0); ctx.stroke();
        break;
      }
    }
    if (frac < 0.999 && kind !== 'pregos' && kind !== 'rampa') { // rachaduras
      ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.lineWidth = 0.03;
      const rng = GR.mulberry32(5);
      const n = Math.ceil((1 - frac) * 6);
      for (let i = 0; i < n; i++) {
        let x = (rng() - 0.5) * 0.4, y = (rng() - 0.5) * 0.3;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let k = 0; k < 3; k++) { x += (rng() - 0.5) * 0.3; y += (rng() - 0.5) * 0.3; ctx.lineTo(x, y); }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function bboxOf(verts) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const v of verts) { x0 = Math.min(x0, v[0]); x1 = Math.max(x1, v[0]); y0 = Math.min(y0, v[1]); y1 = Math.max(y1, v[1]); }
    return { x0, x1, y0, y1 };
  }
  // desenha o obstáculo com a imagem (coordenadas locais do corpo, y para cima)
  function drawObstacleSprite(ctx, kind, img, o) {
    const ar = img.width / img.height;
    switch (kind) {
      case 'pedra': {
        const b = bboxOf(o.verts);
        const w = (b.x1 - b.x0) * 1.08, h = (b.y1 - b.y0) * 1.12;
        drawSprite(ctx, img, (b.x0 + b.x1) / 2, b.y0 - 0.04, w, h);
        return true;
      }
      case 'barreira': {
        const w = o.w * 1.15;
        drawSprite(ctx, img, 0, -0.02, w, Math.max(o.h * 1.05, w / ar * 0.9));
        return true;
      }
      case 'rampa': {
        const w = o.len * 1.05;
        drawSprite(ctx, img, 0, -0.06, w, o.h * 1.1);
        return true;
      }
      case 'pregos': {
        const w = o.len;
        drawSprite(ctx, img, 0, -0.12, w, Math.min(0.55, w / ar));
        return true;
      }
      case 'caixa': drawSprite(ctx, img, 0, -0.42, 0.86, 0.86 / ar); return true;
      case 'pneu': drawSprite(ctx, img, 0, -0.19, 0.82, 0.82 / ar); return true;
      case 'tambor': drawSprite(ctx, img, 0, -0.44, 0.88 * ar, 0.88); return true;
      case 'tora': { const d = o.r * 2.1; drawSprite(ctx, img, 0, -d / 2, d, d); return true; }
    }
    return false;
  }

  // ---------- renderizador do jogo ----------
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cam = { x: 0, y: 0, z: 1 };
      this.particles = [];
      this.popups = [];
      this.debris = [];
      this.anims = [];
      this.shake = 0;
      this.resize();
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = window.innerWidth, h = window.innerHeight;
      this.canvas.width = Math.round(w * dpr); this.canvas.height = Math.round(h * dpr);
      this.canvas.style.width = w + 'px'; this.canvas.style.height = h + 'px';
      this.W = this.canvas.width; this.H = this.canvas.height;
      this.ppm = Math.min(this.W / 16, this.H / 9);
    }
    reset(race) {
      this.particles = []; this.popups = []; this.debris = [];
      for (const k of ['pedra', 'caixa', 'pneu', 'tora', 'tambor', 'barreira']) for (let f = 1; f <= 4; f++) loadImage('img/obstaculos/' + k + '_' + f + '.png');
      loadImage('img/obstaculos/rampa.png'); loadImage('img/obstaculos/pregos.png');
      for (let f = 1; f <= 8; f++) for (const n of ['explosao', 'faisca', 'fumaca', 'fogo', 'poeira', 'brilho']) loadImage('img/efeitos/' + n + '_' + f + '.png');
      this.smokeT = 0; this.dustT = 0;
      for (let f = 1; f <= 8; f++) loadImage('img/moedas/moeda_' + f + '.png');
      loadImage('img/cenarios/fase_' + race.level.def.id + '.jpg');
      loadImage('img/chao/fase_' + race.level.def.id + '.jpg');
      loadImage('img/placas/largada.png'); loadImage('img/placas/chegada.png');
      this.anims = [];
      const p = race.chassis.getPosition();
      this.cam.x = p.x + 4; this.cam.y = p.y + 1.5;
    }
    toScreen(x, y) {
      return [(x - this.cam.x) * this.ppm + this.W / 2, this.H / 2 - (y - this.cam.y) * this.ppm];
    }

    emit(x, y, n, opts) {
      for (let i = 0; i < n; i++) {
        const a = (opts.angle !== undefined ? opts.angle : Math.random() * TAU) + (Math.random() - 0.5) * (opts.spread || TAU);
        const sp = (opts.speed || 3) * (0.4 + Math.random() * 0.8);
        this.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          life: (opts.life || 0.8) * (0.6 + Math.random() * 0.6), max: opts.life || 0.8,
          size: (opts.size || 0.08) * (0.6 + Math.random() * 0.8), color: opts.color || '#fff',
          g: opts.g !== undefined ? opts.g : -9, grow: opts.grow || 0, kind: opts.kind || 'dot'
        });
      }
      if (this.particles.length > 500) this.particles.splice(0, this.particles.length - 500);
    }
    // animação de efeito (folha de quadros): nome_1..n
    effect(name, n, x, y, size, dur, follow, flip, vx, vy, alpha) {
      if (!loadImage('img/efeitos/' + name + '_1.png')) return false;
      this.anims.push({ name, n, x, y, size, t: 0, dur, follow, flip, vx: vx || 0, vy: vy || 0, alpha: alpha || 1 });
      return true;
    }
    popup(x, y, text, color) { this.popups.push({ x, y, text, color, life: 1.2 }); }

    handleEvents(race, events) {
      for (const e of events) {
        if (e.type === 'hit') {
          const colors = { chassi: '#ff5b3a', motor: '#ffb020', rodas: '#bbbbbb', vidros: '#9fe3ff' };
          this.popup(e.x, e.y + 0.6, '-' + e.dmg + ' ' + PART_LABEL[e.part], colors[e.part]);
          let fez = false;
          if (e.part !== 'vidros') {
            // faíscas saem do ponto da batida: para trás se bateu na frente do carro
            const frente = e.x > race.chassis.getPosition().x;
            const sz = Math.min(2.2, 1.1 + e.dmg * 0.03);
            fez = this.effect('faisca', 8, e.x + (frente ? -1 : 1) * sz * 0.36, e.y, sz, 0.45, null, frente);
          }
          this.emit(e.x, e.y, fez ? 3 : Math.min(24, 4 + e.dmg), { color: '#ffd35a', speed: 5, life: 0.4, size: 0.05 });
          if (e.part === 'vidros') this.emit(e.x, e.y, 10, { color: '#bfefff', speed: 3, life: 0.8, size: 0.06, kind: 'shard' });
          this.shake = Math.min(0.5, this.shake + e.dmg * 0.012);
          if (e.dmg >= 28) this.effect('explosao', 8, e.x, e.y, Math.min(2.2, 0.9 + e.dmg * 0.02), 0.55);
        } else if (e.type === 'smash') {
          const kind = e.obstacle === 'pneus' ? 'pneu' : e.obstacle;
          if (e.size) this.effect('explosao', 8, e.x, e.y, Math.max(e.size.w, e.size.h) * 2.4 + 0.6, 0.75);
          const deb = loadImage('img/obstaculos/' + kind + '_4.png');
          if (deb && e.size) {
            const ar = deb.width / deb.height, w = Math.max(e.size.w, e.size.h * ar) * 1.2;
            this.debris.push({ img: deb, x: e.x, y: e.y - 0.3, w, h: w / ar, life: 1.6, max: 1.6 });
          }
          const col = { pedra: race.level.def.theme.rock, barreira: '#b9b5ad', caixa: '#c58a3e', pneus: '#222', tambor: '#2d6cb3', tora: '#8b5a2b' }[e.obstacle] || '#888';
          this.emit(e.x, e.y, 26, { color: col, speed: 6, life: 1.1, size: 0.14, kind: 'chunk' });
          this.emit(e.x, e.y, 10, { color: 'rgba(200,190,170,0.6)', speed: 1.5, life: 1.2, size: 0.3, g: 1, grow: 0.6 });
          this.popup(e.x, e.y + 1, 'QUEBROU!', '#ffffff');
          this.shake = Math.min(0.6, this.shake + 0.25);
        } else if (e.type === 'crack') {
          this.emit(e.x, e.y, 6, { color: '#ccc', speed: 3, life: 0.5, size: 0.07, kind: 'chunk' });
        } else if (e.type === 'coin') {
          if (!this.effect('brilho', 8, e.x, e.y, 1.3, 0.5, null, false, race.chassis.getLinearVelocity().x * 0.5, 0.3))
            this.emit(e.x, e.y, 6, { color: '#ffe066', speed: 2.5, life: 0.5, size: 0.06, g: 0 });
        } else if (e.type === 'lost' && (race.hp.chassi <= 0 || race.hp.motor <= 0)) {
          const cp = race.chassis.getPosition();
          this.effect('explosao', 8, cp.x, cp.y + 0.5, 4.5, 1.1, race.chassis);
          this.shake = 0.8;
        } else if (e.type === 'broken') {
          this.popup(e.x, e.y + 1.3, BROKEN_TEXT[e.part], '#ff3030');
          this.emit(e.x, e.y, 16, { color: '#444', speed: 2, life: 1.5, size: 0.25, g: 2, grow: 0.8 });
        }
      }
    }

    draw(race, dt) {
      const ctx = this.ctx, W = this.W, H = this.H;
      const lv = race.level, th = lv.def.theme;
      const ch = race.chassis, cp = ch.getPosition(), cv = ch.getLinearVelocity();
      // câmera
      const tx = cp.x + Math.max(-2, Math.min(5, 2.5 + cv.x * 0.25));
      const ty = cp.y + 1.2 + Math.max(-2, Math.min(2, cv.y * 0.15));
      const k = 1 - Math.pow(0.02, dt);
      this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
      this.shake = Math.max(0, this.shake - dt * 1.5);
      const sx = (Math.random() - 0.5) * this.shake * 0.4, sy = (Math.random() - 0.5) * this.shake * 0.4;
      const camX = this.cam.x + sx, camY = this.cam.y + sy;
      const ppm = this.ppm;

      // fundo da fase (imagem do Gemini, com parallax); se não houver, céu desenhado
      if (this._drawBackdrop(lv.def.id, camX, camY)) {
        // nada: a imagem já cobre o céu e a paisagem
      } else {
      const sky = ctx.createLinearGradient(0, 0, 0, H);
      sky.addColorStop(0, th.sky1); sky.addColorStop(1, th.sky2);
      ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(255,250,220,0.8)';
      ctx.beginPath(); ctx.arc(W * 0.82, H * 0.18, H * 0.07, 0, TAU); ctx.fill();
      // montanhas ao fundo (parallax)
      this._hills(th.hill, 0.2, 0.55, 0.5, camX, 0.6);
      this._hills(shade(th.hill, -0.15), 0.4, 0.7, 0.9, camX, 1);
      }

      ctx.save();
      ctx.translate(W / 2, H / 2);
      ctx.scale(ppm, -ppm);
      ctx.translate(-camX, -camY);
      const halfW = W / 2 / ppm + 2, x0 = camX - halfW, x1 = camX + halfW;
      const yBottom = camY - H / 2 / ppm - 2;

      // terreno
      const pts = lv.pts;
      let i0 = Math.max(0, Math.floor((x0 - pts[0].x) / 1.5) - 1);
      let i1 = Math.min(pts.length - 1, Math.ceil((x1 - pts[0].x) / 1.5) + 1);
      ctx.beginPath();
      ctx.moveTo(pts[i0].x, yBottom);
      for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.lineTo(pts[i1].x, yBottom);
      ctx.closePath();
      const tex = this._groundPattern(lv.def.id);
      if (tex) {
        // chão com a textura da fase, escurecendo com a profundidade
        ctx.fillStyle = tex; ctx.fill();
        const sh = ctx.createLinearGradient(0, camY + 2, 0, yBottom);
        sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.6)');
        ctx.fillStyle = sh; ctx.fill();
      } else {
        const gg = ctx.createLinearGradient(0, camY + 3, 0, yBottom);
        gg.addColorStop(0, th.ground); gg.addColorStop(1, shade(th.ground, -0.5));
        ctx.fillStyle = gg; ctx.fill();
      }
      // pedrinhas
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      for (let i = i0; i <= i1 && !tex; i++) {
        const p = pts[i];
        const r1 = ((i * 9301 + 49297) % 233280) / 233280;
        ctx.beginPath(); ctx.arc(p.x + r1, p.y - 0.6 - r1 * 1.5, 0.06 + r1 * 0.08, 0, TAU); ctx.fill();
      }
      // grama
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.strokeStyle = th.top; ctx.lineWidth = 0.28; ctx.lineJoin = 'round'; ctx.stroke();
      ctx.strokeStyle = shade(th.top, 0.25); ctx.lineWidth = 0.06;
      ctx.beginPath();
      for (let i = i0; i <= i1; i++) ctx.lineTo(pts[i].x, pts[i].y + 0.11);
      ctx.stroke();

      // largada e chegada
      this._flag(0, lv.heightAt(0), false);
      this._flag(lv.finishX, lv.heightAt(lv.finishX), true);

      // obstáculos
      for (const s of race.staticObs) {
        const p = s.body.getPosition();
        if (p.x < x0 - 3 || p.x > x1 + 3) continue;
        drawObstacle(ctx, s.o.type, s.body, th, s.body.getFixtureList().getUserData());
      }
      for (const d of race.dynamicObs) {
        const p = d.body.getPosition();
        if (p.x < x0 - 3 || p.x > x1 + 3) continue;
        const ud = d.body.getFixtureList().getUserData();
        drawObstacle(ctx, d.type, d.body, th, ud);
      }

      // moedas
      const tt = race.t;
      for (let i = 0; i < lv.coins.length; i++) {
        const c = lv.coins[i];
        if (c.x > x1) break;
        if (c.taken || c.x < x0) continue;
        // moeda animada (girando); cada uma começa num ponto diferente do giro
        const mq = loadImage('img/moedas/moeda_' + (1 + Math.floor(tt * 11 + c.x * 1.7) % 7) + '.png');
        if (mq) { const mh = 0.64; ctx.filter = 'brightness(1.25) saturate(1.2)'; drawSprite(ctx, mq, c.x, c.y - mh / 2, mh * mq.width / mq.height, mh); ctx.filter = 'none'; continue; }
        const sw = Math.abs(Math.cos(tt * 3 + c.x));
        ctx.fillStyle = '#f5b700';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 0.25 * sw + 0.03, 0.25, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#ffe066';
        ctx.beginPath(); ctx.ellipse(c.x, c.y, 0.17 * sw + 0.02, 0.17, 0, 0, TAU); ctx.fill();
      }

      // carro
      const hpFrac = {};
      for (const k2 in race.hp) hpFrac[k2] = race.hp[k2] / race.maxHp[k2];
      const wheels = race.wheels.map(w => { const p = w.body.getPosition(); return { x: p.x, y: p.y, a: w.body.getAngle() }; });
      drawCar(ctx, race.stats, race.geo, { x: cp.x, y: cp.y, a: ch.getAngle() }, wheels, hpFrac, tt, race.input.gas && race.state === 'running');

      // fumaça do escapamento / motor danificado
      const ca = ch.getAngle();
      const ex = cp.x + Math.cos(ca) * (-race.geo.hl - 0.1) - Math.sin(ca) * (-0.05);
      const ey = cp.y + Math.sin(ca) * (-race.geo.hl - 0.1) + Math.cos(ca) * (-0.05);
      if (race.input.gas && race.state === 'running' && Math.random() < 0.12) {
        this.emit(ex, ey, 1, { color: 'rgba(120,120,120,0.45)', speed: 0.8, angle: ca + Math.PI, spread: 0.6, life: 0.8, size: 0.12, g: 1.5, grow: 0.5 });
      }
      if (hpFrac.motor < 0.45 || hpFrac.chassi < 0.3) {
        const mg = race.geo.motor;
        const mx = cp.x + Math.cos(ca) * mg.x - Math.sin(ca) * mg.y;
        const my = cp.y + Math.sin(ca) * mg.x + Math.cos(ca) * mg.y;
        this.smokeT -= dt;
        if (this.smokeT <= 0) {
          const forte = Math.min(hpFrac.motor, hpFrac.chassi) < 0.2;
          const ok = this.effect('fumaca', 8, mx - 0.1, my + 0.6, forte ? 1.9 : 1.4, 1.5, null, false, cv.x * 0.7 - 0.3, 0.8, forte ? 0.95 : 0.75);
          this.smokeT = ok ? (forte ? 0.22 : 0.4) : 0;
          if (!ok && Math.random() < 0.35) this.emit(mx, my + 0.2, 1, { color: 'rgba(40,40,40,0.5)', speed: 0.5, angle: Math.PI / 2, spread: 0.6, life: 1.4, size: 0.15, g: 1.2, grow: 0.7 });
        }
      }
      // poeira das rodas
      this.dustT -= dt;
      if (race.input.gas && race.state === 'running' && this.dustT <= 0) {
        const tr = race.wheels[0];
        if (tr.touching && Math.abs(tr.body.getAngularVelocity()) > 4) {
          const p = tr.body.getPosition();
          const gy = lv.heightAt(p.x - 0.3);
          const sz = 1.3 + race.geo.r * 1.2;
          // a poeira da folha tem o "chão" a ~62% da altura do quadro
          const ok = this.effect('poeira', 8, p.x - race.geo.r * 0.9, gy + sz * 1.56 * 0.12, sz, 0.8, null, true, cv.x * 0.45, 0.15, 0.8);
          this.dustT = ok ? 0.18 : 0;
        }
      }
      if (race.input.gas && race.state === 'running' && !loadImage('img/efeitos/poeira_1.png')) {
        for (const w of race.wheels) {
          if (!w.touching || Math.random() > 0.12) continue;
          const p = w.body.getPosition();
          this.emit(p.x - 0.2, p.y - race.geo.r * 0.8, 1, { color: 'rgba(160,130,90,0.35)', speed: 1.5, angle: Math.PI * 0.85, spread: 0.5, life: 0.5, size: 0.08, g: -2, grow: 0.3 });
        }
      }

      // destroços dos obstáculos quebrados
      for (let i = this.debris.length - 1; i >= 0; i--) {
        const d = this.debris[i];
        d.life -= dt;
        if (d.life <= 0) { this.debris.splice(i, 1); continue; }
        const gy = lv.heightAt(d.x);
        d.y = Math.max(gy, d.y - dt * 1.5);
        ctx.globalAlpha = Math.min(1, d.life / d.max * 2);
        drawSprite(ctx, d.img, d.x, d.y - 0.05, d.w, d.h);
      }
      ctx.globalAlpha = 1;

      // animações de efeitos (explosões)
      for (let i = this.anims.length - 1; i >= 0; i--) {
        const an = this.anims[i];
        an.t += dt;
        if (an.t >= an.dur) { this.anims.splice(i, 1); continue; }
        if (an.follow) { const fp = an.follow.getPosition(); an.x = fp.x; an.y = fp.y + 0.5; }
        an.x += an.vx * dt; an.y += an.vy * dt;
        ctx.globalAlpha = an.alpha;
        const f = Math.min(an.n, 1 + Math.floor(an.t / an.dur * an.n));
        const img = loadImage('img/efeitos/' + an.name + '_' + f + '.png');
        if (img) {
          const h = an.size * img.height / img.width;
          if (an.flip) { ctx.save(); ctx.translate(an.x, 0); ctx.scale(-1, 1); drawSprite(ctx, img, 0, an.y - h / 2, an.size, h); ctx.restore(); }
          else drawSprite(ctx, img, an.x, an.y - h / 2, an.size, h);
        }
        ctx.globalAlpha = 1;
      }

      // partículas
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        p.size += p.grow * dt;
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.5);
        ctx.fillStyle = p.color;
        if (p.kind === 'chunk' || p.kind === 'shard') {
          ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.life * 8);
          if (p.kind === 'shard') { ctx.beginPath(); ctx.moveTo(0, p.size); ctx.lineTo(p.size * 0.6, -p.size * 0.5); ctx.lineTo(-p.size * 0.6, -p.size * 0.5); ctx.fill(); }
          else ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
          ctx.restore();
        } else { ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, TAU); ctx.fill(); }
      }
      ctx.globalAlpha = 1;
      ctx.restore();

      // textos flutuantes (em tela)
      const fs = Math.round(H * 0.035);
      ctx.font = 'bold ' + fs + 'px system-ui, sans-serif';
      ctx.textAlign = 'center';
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life -= dt; p.y += dt * 0.8;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        const [px, py] = this.toScreen(p.x, p.y);
        ctx.globalAlpha = Math.min(1, p.life * 2);
        ctx.lineWidth = fs * 0.18; ctx.strokeStyle = 'rgba(0,0,0,0.75)';
        ctx.strokeText(p.text, px, py);
        ctx.fillStyle = p.color; ctx.fillText(p.text, px, py);
      }
      ctx.globalAlpha = 1;
      // textos das placas
      this._signText(0, lv.heightAt(0), 'LARGADA');
      this._signText(lv.finishX, lv.heightAt(lv.finishX), 'CHEGADA');
    }

    // textura do chão da fase (o quadro de 512 px cobre 4 m)
    _groundPattern(fase) {
      const img = loadImage('img/chao/fase_' + fase + '.jpg');
      if (!img) return null;
      if (this._gpCache && this._gpCache.img === img) return this._gpCache.pat;
      const pat = this.ctx.createPattern(img, 'repeat');
      if (!pat || !pat.setTransform || typeof DOMMatrix === 'undefined') return null;
      pat.setTransform(new DOMMatrix().scale(4 / img.width));
      this._gpCache = { img, pat };
      return pat;
    }

    // desenha o fundo da fase repetido na horizontal (cópia espelhada para emendar sem costura)
    _drawBackdrop(fase, camX, camY) {
      const img = loadImage('img/cenarios/fase_' + fase + '.jpg');
      if (!img) return false;
      if (!this._bdCache || this._bdCache.img !== img) {
        const cv = document.createElement('canvas');
        cv.width = img.width * 2; cv.height = img.height;
        const x = cv.getContext('2d');
        x.drawImage(img, 0, 0);
        x.save(); x.translate(img.width * 2, 0); x.scale(-1, 1); x.drawImage(img, 0, 0); x.restore();
        let base = '#6f8a52';
        try { const d = x.getImageData(Math.floor(img.width / 2), img.height - 2, 1, 1).data; base = 'rgb(' + d[0] + ',' + d[1] + ',' + d[2] + ')'; } catch (e) { /* sem acesso aos pixels */ }
        this._bdCache = { img, cv, base };
      }
      const ctx = this.ctx, W = this.W, H = this.H, cv = this._bdCache.cv;
      const s = (H * 1.2) / cv.height;
      const tw = cv.width * s, th = cv.height * s;
      // horizonte da imagem (~55%) fica um pouco acima do meio da tela; sobe/desce bem pouco com a câmera
      const hz = BG_HORIZON[fase] || 0.55;
      const top = H * 0.48 - th * hz + Math.max(-H * 0.1, Math.min(H * 0.1, camY * this.ppm * 0.04));
      let off = -((camX * this.ppm * 0.12) % tw);
      if (off > 0) off -= tw;
      ctx.fillStyle = this._bdCache.base;
      ctx.fillRect(0, top + th - 2, W, H);
      for (let x = off; x < W; x += tw) ctx.drawImage(cv, x, top, tw, th);
      return true;
    }

    _hills(color, parallax, base, amp, camX, freq) {
      const ctx = this.ctx, W = this.W, H = this.H;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.moveTo(0, H);
      for (let x = 0; x <= W; x += 12) {
        const wx = (x + camX * this.ppm * parallax) / H;
        const y = H * (base - amp * 0.12 * (Math.sin(wx * 2.1 * freq) * 0.6 + Math.sin(wx * 5.3 * freq + 1) * 0.3 + Math.sin(wx * 11 * freq) * 0.1));
        ctx.lineTo(x, y);
      }
      ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
    }

    _flag(x, y, finish) {
      const ctx = this.ctx;
      const img = loadImage('img/placas/' + (finish ? 'chegada' : 'largada') + '.png');
      if (img) { const w = 4.6; drawSprite(ctx, img, x + 2, y - 0.15, w, w * img.height / img.width); return; }
      ctx.fillStyle = '#555'; ctx.fillRect(x - 0.05, y, 0.1, 4.2);
      ctx.fillRect(x + 3.95, y, 0.1, 4.2);
      if (finish) {
        const s = 0.3;
        for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) {
          ctx.fillStyle = (i + j) % 2 ? '#111' : '#fff';
          ctx.fillRect(x + i * s - 0.1, y + 3.3 + j * s, s, s);
        }
      } else {
        ctx.fillStyle = '#e67e22'; ctx.fillRect(x - 0.1, y + 3.3, 4.2, 0.9);
      }
    }
    _signText(x, y, text) {
      if (loadImage('img/placas/' + (text === 'CHEGADA' ? 'chegada' : 'largada') + '.png')) return; // a imagem já tem o texto
      const [sx, sy] = this.toScreen(x + 2, y + 3.75);
      if (sx < -200 || sx > this.W + 200) return;
      const ctx = this.ctx, fs = Math.round(this.ppm * 0.55);
      ctx.font = '900 ' + fs + 'px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = fs * 0.2; ctx.strokeStyle = '#000'; ctx.strokeText(text, sx, sy);
      ctx.fillStyle = '#fff'; ctx.fillText(text, sx, sy);
      ctx.textBaseline = 'alphabetic';
    }
  }

  // altura do horizonte em cada imagem de fundo (fração a partir do topo)
  const BG_HORIZON = { 1: 0.56, 2: 0.55, 3: 0.68, 4: 0.6, 5: 0.62, 6: 0.55, 7: 0.62, 8: 0.52 };

  const PART_LABEL = { chassi: 'Chassi', motor: 'Motor', rodas: 'Rodas', vidros: 'Vidros' };
  const BROKEN_TEXT = { chassi: 'CHASSI DETONADO!', motor: 'MOTOR FUNDIU!', rodas: 'PNEUS FURADOS!', vidros: 'VIDRO ESTILHAÇADO!' };

  // prévia do carro na garagem
  function drawCarPreview(canvas, build, t) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width, H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const stats = GR.computeStats(build);
    const geo = GR.carGeometry(stats);
    const ppm = Math.min(W / 4.6, H / 2.6);
    ctx.save();
    ctx.translate(W / 2, H * 0.62);
    ctx.scale(ppm, -ppm);
    // chão
    const gy = geo.wheels[0].y + 0.1 - geo.r;
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(0, gy - 0.02, geo.hl + 0.4, 0.08, 0, 0, TAU); ctx.fill();
    const wheels = geo.wheels.map(w => ({ x: w.x, y: w.y + 0.1, a: -t * 1.2 }));
    drawCar(ctx, stats, geo, { x: 0, y: 0, a: 0 }, wheels, { chassi: 1, motor: 1, rodas: 1, vidros: 1 }, t, false);
    ctx.restore();
  }

  GR.Renderer = Renderer;
  GR.drawCarPreview = drawCarPreview;
})(typeof window !== 'undefined' ? window : globalThis);
