/* Gambiarra Racing - desenho em pixel art (tela de baixa resolução ampliada sem suavização) */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const P = GR.Pixel;
  const PPM = P.PPM, LH = 216;

  // ---------- fonte de pixel 3x5 (textos dentro do jogo) ----------
  const GLYPH = {
    A: ['###', '# #', '###', '# #', '# #'], B: ['## ', '# #', '## ', '# #', '## '], C: ['###', '#  ', '#  ', '#  ', '###'],
    D: ['## ', '# #', '# #', '# #', '## '], E: ['###', '#  ', '## ', '#  ', '###'], F: ['###', '#  ', '## ', '#  ', '#  '],
    G: ['###', '#  ', '# #', '# #', '###'], H: ['# #', '# #', '###', '# #', '# #'], I: ['###', ' # ', ' # ', ' # ', '###'],
    J: ['  #', '  #', '  #', '# #', '###'], K: ['# #', '# #', '## ', '# #', '# #'], L: ['#  ', '#  ', '#  ', '#  ', '###'],
    M: ['# #', '###', '###', '# #', '# #'], N: ['###', '# #', '# #', '# #', '# #'], O: ['###', '# #', '# #', '# #', '###'],
    P: ['###', '# #', '###', '#  ', '#  '], Q: ['###', '# #', '# #', '###', '  #'], R: ['###', '# #', '## ', '# #', '# #'],
    S: ['###', '#  ', '###', '  #', '###'], T: ['###', ' # ', ' # ', ' # ', ' # '], U: ['# #', '# #', '# #', '# #', '###'],
    V: ['# #', '# #', '# #', '# #', ' # '], W: ['# #', '# #', '###', '###', '# #'], X: ['# #', '# #', ' # ', '# #', '# #'],
    Y: ['# #', '# #', ' # ', ' # ', ' # '], Z: ['###', '  #', ' # ', '#  ', '###'],
    0: ['###', '# #', '# #', '# #', '###'], 1: [' # ', '## ', ' # ', ' # ', '###'], 2: ['###', '  #', '###', '#  ', '###'],
    3: ['###', '  #', '###', '  #', '###'], 4: ['# #', '# #', '###', '  #', '  #'], 5: ['###', '#  ', '###', '  #', '###'],
    6: ['###', '#  ', '###', '# #', '###'], 7: ['###', '  #', '  #', '  #', '  #'], 8: ['###', '# #', '###', '# #', '###'],
    9: ['###', '# #', '###', '  #', '###'], '!': [' # ', ' # ', ' # ', '   ', ' # '], '-': ['   ', '   ', '###', '   ', '   '],
    '+': ['   ', ' # ', '###', ' # ', '   '], '.': ['   ', '   ', '   ', '   ', ' # '], ':': ['   ', ' # ', '   ', ' # ', '   '],
    '%': ['# #', '  #', ' # ', '#  ', '# #'], '/': ['  #', '  #', ' # ', '#  ', '#  '], '?': ['###', '  #', ' ##', '   ', ' # '], ' ': ['   ', '   ', '   ', '   ', '   ']
  };
  function plain(t) { return String(t).toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function textWidth(t, s) { return plain(t).length * 4 * s - s; }
  // texto em pixel com contorno escuro; align: 'left' | 'center'
  function drawText(ctx, text, x, y, color, s, align) {
    s = s || 1;
    const t = plain(text);
    const x0 = Math.round(align === 'center' ? x - textWidth(t, s) / 2 : x), y0 = Math.round(y);
    for (const pass of [0, 1]) {
      ctx.fillStyle = pass ? color : 'rgba(0,0,0,0.85)';
      let cx = x0;
      for (const ch of t) {
        const g = GLYPH[ch] || GLYPH[' '];
        for (let r = 0; r < 5; r++) for (let c = 0; c < 3; c++) if (g[r][c] === '#') {
          if (pass) ctx.fillRect(cx + c * s, y0 + r * s, s, s);
          else for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1]]) ctx.fillRect(cx + c * s + dx, y0 + r * s + dy, s, s);
        }
        cx += 4 * s;
      }
    }
  }

  // ---------- partes do carro desenhadas no "quadro" do corpo ----------
  function hpStage(b) { const f = b.hp / b.maxHp; return f > 0.66 ? 0 : f > 0.33 ? 1 : 2; }

  function drawBlocks(ctx, blocks, design, onlyAttached) {
    for (const b of blocks) {
      if (!b.alive || (onlyAttached !== undefined && b.attached !== onlyAttached)) continue;
      const img = P.blockSprite(b.code, design, b.c, b.r, hpStage(b));
      // peça improvisada treme (mais quando está frouxa e o motor está no giro)
      let jx = 0, jy = 0;
      if (onlyAttached && b.vib > 0.05) {
        const a = b.vib * 1.6;
        jx = Math.round((Math.random() - 0.5) * 2 * a); jy = Math.round((Math.random() - 0.5) * 2 * a);
      }
      ctx.drawImage(img, Math.round(b.x * PPM) - 6 + jx, Math.round(-b.y * PPM) - 6 + jy);
      // parafuso frouxo: um pixel piscando no canto
      if (onlyAttached && b.loose > 0.5 && Math.floor(performance.now() / 180 + b.c) % 2) {
        ctx.fillStyle = b.loose > 0.9 ? '#ff3b30' : '#ffd200';
        ctx.fillRect(Math.round(b.x * PPM) + 4 + jx, Math.round(-b.y * PPM) - 6 + jy, 2, 2);
      }
    }
  }

  // linha de pixels (suspensão)
  function pixLine(ctx, x0, y0, x1, y1, c) {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    ctx.fillStyle = c;
    for (let i = 0; i < 200; i++) {
      ctx.fillRect(x0, y0, 1, 1);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }

  // ---------- efeitos (só visuais: não mexem na física nem nas regras) ----------
  const FX = {
    dustSlip: 0.6,        // patinagem mínima (m/s) para levantar poeira
    dustPerSlip: 0.35,    // partículas por quadro por m/s de patinagem
    dustRoll: 0.025,      // poeira leve só de rodar na terra (chance por m/s, por quadro)
    dustMax: 3,           // máximo de partículas por roda por quadro
    tireSmokeSlip: 2.5,   // no asfalto só sai fumaça de pneu acima desta patinagem
    mudRate: 1.2,         // quanto a lama gruda por segundo (vezes a velocidade+patinagem)
    mudReach: 1.3,        // até onde a lama espirra a partir da roda (m)
    rainWash: 0.03,       // chuva lava a lama (por segundo)
    exhIdle: 3,           // baforadas por segundo em marcha lenta
    exhGas: 26,           // baforadas por segundo a mais no giro máximo
    shakeMaxM: 0.32,      // deslocamento máximo da câmera (m) com tremor total
    shakeDecay: 1.4,      // quanto o tremor diminui por segundo
    landMin: 2.5,         // aterrissagem (variação de velocidade vertical, m/s) que já treme
    landK: 0.06,          // tremor por m/s acima disso
    hitK: 0.025           // tremor por ponto de dano
  };
  // fumaça por tipo de motor: [cor, tamanho, sobe]
  const EXHAUST = {
    diesel: ['rgba(45,45,45,0.75)', 3, 1.0], v8: ['rgba(70,70,70,0.65)', 2.5, 1.2], inline6: ['rgba(90,90,90,0.6)', 2, 1.2],
    radial: ['rgba(70,70,70,0.65)', 2.5, 1.1], boxer: ['rgba(120,120,130,0.55)', 2, 1.3], steam: ['rgba(245,245,245,0.75)', 3.5, 2.2],
    moto: ['rgba(170,180,200,0.55)', 1.5, 1.4], outboard: ['rgba(170,180,200,0.55)', 1.5, 1.4], mower: ['rgba(170,180,200,0.6)', 1.5, 1.4],
    blender: ['rgba(200,200,210,0.4)', 1, 1.6]
  };
  const mudCache = {};
  function mudSprite(level, seed) {
    const key = level + '|' + seed;
    if (mudCache[key]) return mudCache[key];
    const g = P.canvas(12, 12);
    let r = seed * 9301 + 49297;
    const rnd = () => ((r = (r * 9301 + 49297) % 233280) / 233280);
    const cols = ['#4a3520', '#5e4428', '#3a2814', '#6e5232'];
    // a lama começa por baixo (onde a roda joga) e sobe conforme acumula
    const n = 6 + level * 9;
    for (let i = 0; i < n; i++) {
      const x = Math.floor(rnd() * 12), y = 11 - Math.floor(Math.pow(rnd(), 1.4) * (3 + level * 2.5));
      const w = 1 + Math.floor(rnd() * 3);
      g.rect(x, y, w, 1 + (rnd() < 0.4 ? 1 : 0), cols[i % 4]);
      if (rnd() < 0.3) g.px(x, y + 1 + Math.floor(rnd() * 2), cols[(i + 1) % 4]); // escorrido
    }
    return (mudCache[key] = g.cv);
  }

  // ---------- luz e sombra ----------
  // posição do sol na tela (fração da largura/altura) e direção da luz (vetor PARA o sol, y para cima)
  const SUN = { x: 0.2, y: 0.17 };
  const LIGHT = { x: P.LX, y: -P.LY };      // no mundo (y para cima): sol à esquerda e no alto (x < 0, y > 0)
  const LIT = ['rgba(255,244,214,0.08)', 'rgba(255,244,214,0.14)', 'rgba(255,244,214,0.2)', 'rgba(255,244,214,0.26)'];
  const DARK = ['rgba(0,0,0,0.08)', 'rgba(0,0,0,0.14)', 'rgba(0,0,0,0.2)', 'rgba(0,0,0,0.26)'];
  const SHADOW = { maxH: 7, spread: 0.12 };
  const SHC = Array.from({ length: 10 }, (_, i) => 'rgba(0,0,0,' + (i / 16).toFixed(3) + ')'); // altura máxima que ainda faz sombra (m) e quanto ela espalha por metro
  const wlCache = {};
  function wheelLight(r) {
    const R = Math.max(3, Math.round(r * PPM));
    if (wlCache[R]) return wlCache[R];
    const size = R * 2 + 2, c = P.canvas(size, size), cx = size / 2, cy = size / 2;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > R - 0.2 || d < R - 2.2) continue;
      const dot = (dx * P.LX + dy * P.LY) / d; // P.LX/LY: para o sol em pixels (y para baixo)
      if (dot > 0.55) c.px(x, y, 'rgba(255,246,210,0.35)');
      else if (dot < -0.5) c.px(x, y, 'rgba(0,0,0,0.3)');
    }
    return (wlCache[R] = c.cv);
  }

  // ---------- renderizador da corrida ----------
  class Renderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d');
      this.cam = { x: 0, y: 0 };
      this.particles = []; this.popups = [];
      this.shake = 0;
      this.resize();
    }
    resize() {
      const aspect = Math.max(1, (window.innerWidth || 800) / (window.innerHeight || 400));
      this.W = Math.round(LH * aspect); this.H = LH;
      this.canvas.width = this.W; this.canvas.height = this.H;
      this.ctx.imageSmoothingEnabled = false;
      this._groundPat = null;
    }
    reset(race) {
      this.particles = []; this.popups = [];
      this.shake = 0; this._vy = undefined; this._bump = 0; this._bumpUsed = 0; this._gasWas = false; this._gearWas = 0; this._exAcc = 0;
      const p = race.chassis.getPosition();
      this.cam.x = p.x + 3; this.cam.y = p.y + 1;
      this._groundPat = null;
    }
    // mundo (m) -> tela (px)
    sx(x) { return Math.round(this.W / 2 + (x - this.camX) * PPM); }
    sy(y) { return Math.round(this.H / 2 - (y - this.camY) * PPM); }

    emit(x, y, n, o) {
      for (let i = 0; i < n; i++) {
        const a = (o.angle !== undefined ? o.angle : Math.random() * Math.PI * 2) + (Math.random() - 0.5) * (o.spread || Math.PI * 2);
        const sp = (o.speed || 3) * (0.4 + Math.random() * 0.8);
        this.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: (o.life || 0.8) * (0.6 + Math.random() * 0.6),
          max: o.life || 0.8, size: o.size || 1, color: Array.isArray(o.color) ? o.color[i % o.color.length] : o.color, g: o.g !== undefined ? o.g : -9, grow: o.grow || 0 });
      }
      if (this.particles.length > 600) this.particles.splice(0, this.particles.length - 600);
    }
    popup(x, y, text, color) { this.popups.push({ x, y, text, color, life: 1.2 }); }

    handleEvents(race, events) {
      const th = race.level.def.theme;
      for (const e of events) {
        if (e.type === 'hit') {
          const col = { estrutura: '#ff7a4a', motor: '#ffb020', rodas: '#cccccc', vidro: '#9fe3ff', piloto: '#ff4a4a', acessorios: '#c9d1d9' }[e.part] || '#fff';
          this.popup(e.x, e.y + 0.6, '-' + e.dmg + ' ' + e.label, col);
          if (e.fast && (!this._fastT || race.t - this._fastT > 1)) { this._fastT = race.t; this.popup(e.x, e.y + 1.4, 'ALTA VELOCIDADE!', '#ff5050'); }
          this.emit(e.x, e.y, Math.min(16, 4 + e.dmg), { color: ['#ffd35a', '#fff3b0', '#ff9a1a'], speed: 6, life: 0.35, g: -12 });
          if (e.part === 'vidro') this.emit(e.x, e.y, 8, { color: ['#bfefff', '#ffffff'], speed: 3, life: 0.7 });
          this.shake = Math.min(1, this.shake + e.dmg * FX.hitK);
        } else if (e.type === 'broken') {
          this.popup(e.x, e.y + 1, e.label + ' QUEBROU!', '#ff5050');
          const cols = { estrutura: ['#8a5a2a', '#5a5a5a', '#a0522d'], motor: ['#555', '#888', '#ffb020'], rodas: ['#222', '#555'], vidro: ['#bfefff', '#ffffff'], piloto: ['#2c5aa0', '#f2c12e'] }[e.part];
          this.emit(e.x, e.y, 18, { color: cols || '#888', speed: 5, life: 1.1, size: 2 });
          this.emit(e.x, e.y, 8, { color: 'rgba(90,90,90,0.7)', speed: 1.2, life: 1.2, size: 3, g: 1.5, grow: 2 });
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'detach') {
          const p = race.chassis.getPosition();
          this.popup(p.x, p.y + 1.6, 'SOLTOU UM PEDACO!', '#ffd35a');
        } else if (e.type === 'smash') {
          const col = { pedra: [th.rock, '#5a5650'], barreira: ['#cfcbc3', '#d62c1a'], caixa: ['#c58a3e', '#7a5020'], pneus: ['#222', '#444'], tambor: ['#2d6cb3', '#1a3f6b'], tora: ['#d2a56c', '#6b4423'] }[e.obstacle] || '#888';
          this.emit(e.x, e.y, 26, { color: col, speed: 6, life: 1.1, size: 2 });
          this.emit(e.x, e.y, 10, { color: ['#ffd35a', '#ff7a1a'], speed: 4, life: 0.4 });
          this.emit(e.x, e.y, 8, { color: 'rgba(200,190,170,0.6)', speed: 1.5, life: 1.0, size: 3, g: 1, grow: 3 });
          this.popup(e.x, e.y + 1, 'QUEBROU!', '#ffffff');
          this.shake = Math.min(1, this.shake + 0.45);
        } else if (e.type === 'explode') {
          this.emit(e.x, e.y, 40, { color: ['#ffd200', '#ff8a00', '#ff3b00', '#ffffff'], speed: e.radius * 3, life: 0.5, size: 2, g: -2 });
          this.emit(e.x, e.y, 18, { color: ['rgba(60,50,45,0.8)', 'rgba(110,100,90,0.7)'], speed: e.radius, life: 1.6, size: 4, g: 1.5, grow: 4 });
          this.emit(e.x, e.y, 14, { color: ['#3a2a20', '#5a4a3a'], speed: e.radius * 2.2, life: 1.2, size: 2 });
          this.rings = (this.rings || []).concat([{ x: e.x, y: e.y, r: 0, max: e.radius, life: 0.35 }]);
          this.popup(e.x, e.y + 1.5, 'BUUM!', '#ffd200');
          this.shake = 0.9;
        } else if (e.type === 'spark') {
          this.emit(e.x, e.y, e.n || 3, { color: ['#ffffff', '#ffe066', '#ffb020'], speed: 4, angle: Math.PI * 0.8, spread: 1.2, life: 0.25, size: 1, g: -14 });
        } else if (e.type === 'loose') {
          this.popup(e.x, e.y + 0.8, e.label.toUpperCase() + ' FROUXO!', '#ffd200');
        } else if (e.type === 'fell') {
          this.popup(e.x, e.y + 1, 'CAIU: ' + e.label.toUpperCase() + '!', '#ff7a1a');
          this.emit(e.x, e.y, 10, { color: ['#ffe066', '#ffffff', '#8a8a8a'], speed: 4, life: 0.4, size: 1, g: -10 });
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'zap') {
          this.emit(e.x, e.y, 24, { color: ['#9fe3ff', '#ffffff', '#ffe066'], speed: 6, life: 0.35, g: 0 });
          this.popup(e.x, e.y + 1, 'CHOQUE! SEM TURBO', '#9fe3ff');
          this.shake = Math.min(1, this.shake + 0.5);
        } else if (e.type === 'fire') {
          this.emit(e.x, e.y, 10, { color: ['#ffd200', '#ffffff', 'rgba(120,120,120,0.7)'], speed: 3, life: 0.5, size: 2, g: 1 });
          this.popup(e.x, e.y + 1, 'FOGO!', '#ff7a1a');
        } else if (e.type === 'pop') {
          this.emit(e.x, e.y, 12, { color: ['#e63946', '#f4d03f', '#3a86ff', '#2ecc71'][e.cor % 4], speed: 4, life: 0.6, size: 2 });
        } else if (e.type === 'feathers') {
          this.emit(e.x, e.y, 18, { color: ['#1c1712', '#3a3330', '#5a5050'], speed: 3, life: 1.3, size: 2, g: -1.5 });
          this.popup(e.x, e.y + 0.8, 'URUBU!', '#ffffff');
          this.shake = Math.min(1, this.shake + 0.4);
        } else if (e.type === 'bounce') {
          this.emit(e.x, e.y + 0.3, 10, { color: ['#ffffff', '#e74c3c'], speed: 3, life: 0.4, angle: Math.PI / 2, spread: 1.6 });
          this.popup(e.x, e.y + 1.2, 'BOING!', '#ffffff');
        } else if (e.type === 'jump') {
          const p = race.chassis.getPosition();
          this.emit(p.x, p.y - 0.6, 10, { color: P.shade(th.ground, 0.35), speed: 2.5, life: 0.5, size: 2, angle: -Math.PI / 2, spread: 2.2, g: -4 });
        } else if (e.type === 'crack') {
          this.emit(e.x, e.y, 5, { color: '#cccccc', speed: 3, life: 0.4 });
        } else if (e.type === 'coin') {
          this.emit(e.x, e.y, 8, { color: ['#ffe066', '#ffffff', '#f5b700'], speed: 2.5, life: 0.5, g: 0 });
          this.popup(e.x, e.y + 0.5, '+' + Math.round(10 * race.stats.coinMult), '#ffe066');
        } else if (e.type === 'lost' && race.pilot && !race.pilot.alive) {
          const p = race.chassis.getPosition();
          this.emit(p.x, p.y, 40, { color: ['#ff5a00', '#ffd200', '#555'], speed: 7, life: 1.2, size: 2 });
          this.shake = 0.8;
        }
      }
    }

    draw(race, dt) {
      const ctx = this.ctx, W = this.W, H = this.H;
      const lv = race.level, th = lv.def.theme, scene = lv.def.scene;
      const ch = race.chassis, cp = ch.getPosition(), cv = ch.getLinearVelocity();
      // câmera
      const tx = cp.x + Math.max(-2, Math.min(5, 2.5 + cv.x * 0.25));
      const ty = cp.y + 1 + Math.max(-2, Math.min(2, cv.y * 0.15));
      const k = 1 - Math.pow(0.02, dt);
      this.cam.x += (tx - this.cam.x) * k; this.cam.y += (ty - this.cam.y) * k;
      // tremor da câmera: pancadas e aterrissagens somam "trauma"; o deslocamento é trauma² (suave no fraco, forte no forte)
      if (this._vy !== undefined && dt > 0) {
        // a suspensão espalha a pancada por vários quadros: soma a freada vertical numa janela curta
        const dec = Math.exp(-dt * 6);
        this._bump = (this._bump || 0) * dec + Math.max(0, cv.y - this._vy);
        this._bumpUsed = (this._bumpUsed || 0) * dec;
        const excess = Math.max(0, this._bump - FX.landMin), add = excess - this._bumpUsed;
        if (add > 0.05) {
          this.shake = Math.min(1, this.shake + add * FX.landK);
          this._landDust = Math.min(1, (this._landDust || 0) + add * 0.12);
          this._bumpUsed = excess;
        }
      }
      this._vy = cv.y;
      this.shake = Math.max(0, Math.min(1, this.shake) - dt * FX.shakeDecay * (0.4 + this.shake));
      this._st = (this._st || 0) + dt;
      const tr = this.shake * this.shake * FX.shakeMaxM, st = this._st;
      const nx = Math.sin(st * 61) * 0.6 + Math.sin(st * 37.3 + 1.3) * 0.4, ny = Math.sin(st * 53.7 + 2.1) * 0.6 + Math.sin(st * 29.1) * 0.4;
      this.camX = Math.round((this.cam.x + nx * tr) * PPM) / PPM;
      this.camY = Math.round((this.cam.y + ny * tr) * PPM) / PPM;
      ctx.imageSmoothingEnabled = false;

      // fundo: 5 camadas de parallax (quanto mais perto, mais rápido anda e mais sobe/desce com a câmera)
      const L = P.sceneLayers(scene, th, H);
      ctx.drawImage(L.sky, 0, 0, W, H);
      const lift = Math.max(-12, Math.min(12, this.camY * 1.2));
      const layer = (img, par, dy, drift) => {
        let off = -Math.round(this.camX * PPM * par + (drift || 0)) % P.TW;
        if (off > 0) off -= P.TW;
        for (let x = off; x < W; x += P.TW) ctx.drawImage(img, x, Math.round(dy));
      };
      layer(L.cel, 0.01, 0);                                         // 1. estrelas
      if (L.sun) ctx.drawImage(L.sun, Math.round(W * SUN.x) - (L.sun.width >> 1), Math.round(H * SUN.y) - (L.sun.height >> 1));
      layer(L.clouds, 0.03, lift * 0.15, race.t * 3);                // 2. nuvens (com vento)
      layer(L.far, 0.08, lift * 0.4);                                // 3. montanhas distantes
      layer(L.mid, 0.2, lift);                                       // 4. morros com detalhes
      layer(L.near, 0.42, Math.max(-24, Math.min(30, this.camY * 2.6))); // 5. primeiro plano
      const sunny = this._sunny = !!L.sun, inTunnel = lv.tunnels && lv.tunnels.length && lv.ceilAt(this.camX) !== null;

      // chão: uma coluna de pixels por vez (bordas nítidas)
      if (!this._groundPat) this._groundPat = ctx.createPattern(P.groundTile(scene, th), 'repeat');
      const pat = this._groundPat;
      const ox = -Math.round(this.camX * PPM), oy = Math.round(this.camY * PPM);
      if (pat.setTransform && typeof DOMMatrix !== 'undefined') pat.setTransform(new DOMMatrix().translate(ox % 16, oy % 16));
      const top = th.top, topHi = P.shade(th.top, 0.3), topLo = P.shade(th.top, -0.25);
      const vx0 = this.camX - W / 2 / PPM, vx1 = this.camX + W / 2 / PPM;
      const zs = race.zones.filter(z => !z.dead && z.x1 > vx0 && z.x0 < vx1 && (z.type === 'lama' || z.type === 'oleo' || z.type === 'areia'));
      const ys = this._ys && this._ys.length === W + 2 ? this._ys : (this._ys = new Int16Array(W + 2));
      for (let x = -1; x <= W; x++) ys[x + 1] = this.sy(lv.heightAt(this.camX + (x - W / 2) / PPM));
      for (let x = 0; x < W; x++) {
        const wx = this.camX + (x - W / 2) / PPM;
        const y = ys[x + 1];
        // túnel: rocha da montanha acima do teto
        const ce = lv.tunnels && lv.tunnels.length ? lv.ceilAt(wx) : null;
        if (ce !== null) {
          const yc = this.sy(ce);
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.fillRect(x, Math.max(0, yc), 1, Math.max(0, Math.min(H, y) - Math.max(0, yc)));
          if (yc > 0) {
            ctx.fillStyle = pat; ctx.fillRect(x, 0, 1, yc);
            ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, 0, 1, yc);
            ctx.fillStyle = th.rock; ctx.fillRect(x, yc - 2, 1, 2);
            ctx.fillStyle = '#1c1712'; ctx.fillRect(x, yc, 1, 1);
            if ((Math.round(wx * PPM) * 5) % 17 === 0) { ctx.fillStyle = th.rock; ctx.fillRect(x, yc + 1, 1, 2 + (Math.round(wx * PPM) % 3)); }
          }
        }
        if (y >= H) continue;
        const y0 = Math.max(0, y);
        ctx.fillStyle = pat; ctx.fillRect(x, y0, 1, H - y0);
        ctx.fillStyle = 'rgba(0,0,0,0.18)'; if (y + 30 < H) ctx.fillRect(x, y + 30, 1, H - y - 30);
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; if (y + 70 < H) ctx.fillRect(x, y + 70, 1, H - y - 70);
        if (lv.roads && lv.roads.length && lv.surfaceAt(wx) === 'asfalto') {
          // asfalto velho: faixa cinza, faixa amarela tracejada e remendos
          const wp = Math.round(wx * PPM);
          ctx.fillStyle = '#2e2e33'; ctx.fillRect(x, y, 1, 5);
          ctx.fillStyle = '#4a4a52'; ctx.fillRect(x, y, 1, 1);
          if ((wp >> 3) % 3 === 0) { ctx.fillStyle = '#d8b23a'; ctx.fillRect(x, y + 2, 1, 1); }
          if ((wp * 13) % 41 === 0) { ctx.fillStyle = '#1e1e22'; ctx.fillRect(x, y + 1, 1, 3); }
          ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.fillRect(x, y + 5, 1, 2);
        } else {
          ctx.fillStyle = topLo; ctx.fillRect(x, y + 2, 1, 2);
          ctx.fillStyle = top; ctx.fillRect(x, y, 1, 2);
          ctx.fillStyle = topHi; ctx.fillRect(x, y, 1, 1);
          if ((Math.round(wx * PPM) * 7) % 13 === 0) { ctx.fillStyle = top; ctx.fillRect(x, y - 1, 1, 1); }
        }
        // luz do sol no chão: encosta virada para o sol clareia, a outra escurece
        if (sunny && ce === null) {
          const sl = (ys[x] - ys[x + 2]) / 2; // >0: sobe para a direita (pixels por pixel)
          const lam = (-LIGHT.x * sl + LIGHT.y) / Math.sqrt(1 + sl * sl) - LIGHT.y;
          // só na borda de cima (a grama/asfalto); 4 tons fixos para não virar listra
          if (lam > 0.04) { ctx.fillStyle = LIT[Math.min(3, Math.floor(lam * 12))]; ctx.fillRect(x, y, 1, 3); }
          else if (lam < -0.04) { ctx.fillStyle = DARK[Math.min(3, Math.floor(-lam * 10))]; ctx.fillRect(x, y, 1, 4); }
        }
        for (const z of zs) {
          if (wx < z.x0 || wx > z.x1) continue;
          const wxp = Math.round(wx * PPM);
          for (let dy = -1; dy <= 3; dy++) { const c = P.zonePixel(z.type, wxp, dy, race.t); if (c) { ctx.fillStyle = c; ctx.fillRect(x, y + dy, 1, 1); } }
        }
      }
      // sombras do carro e dos obstáculos no chão
      this._shadows(race, sunny, inTunnel, L.night);

      // paredes da montanha nas bocas dos túneis
      for (const tn of lv.tunnels || []) {
        for (const ex of [tn.x0, tn.x1]) {
          const X = this.sx(ex);
          if (X < -4 || X > W + 4) continue;
          const yc = this.sy(lv.ceilAt(ex));
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 1, 0, 3, Math.max(0, yc));
          ctx.fillStyle = th.rock; ctx.fillRect(X + (ex === tn.x0 ? -3 : 2), 0, 2, Math.max(0, yc));
          if (ex === tn.x0) { // placa de túnel na entrada
            const ps = this.sx(ex - 2.5), gy = this.sy(lv.heightAt(ex - 2.5));
            ctx.fillStyle = '#1c1712'; ctx.fillRect(ps, gy - 22, 2, 22); ctx.fillRect(ps - 12, gy - 32, 26, 12);
            ctx.fillStyle = '#ffd200'; ctx.fillRect(ps - 11, gy - 31, 24, 10);
            GR.drawPixelText(ctx, 'TUNEL', ps + 1, gy - 29, '#1c1712', 1, 'center');
          }
        }
      }
      // muralha da última fase
      if (lv.wall) {
        const Wl = lv.wall, X0 = this.sx(Wl.x - Wl.w / 2), X1 = this.sx(Wl.x + Wl.w / 2);
        if (X1 > 0 && X0 < W) {
          const yb = this.sy(lv.heightAt(Wl.x));
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X0 - 1, 0, X1 - X0 + 2, yb);
          for (let yy = yb - 1; yy > -6; yy -= 6) {
            const off = (Math.floor((yb - yy) / 6) % 2) * 6;
            for (let xx = X0 - 12 + off; xx < X1; xx += 12) {
              const a = Math.max(X0, xx), b = Math.min(X1, xx + 11);
              if (b > a) { ctx.fillStyle = '#7a7470'; ctx.fillRect(a, yy - 5, b - a, 5); ctx.fillStyle = '#948e88'; ctx.fillRect(a, yy - 5, b - a, 1); }
            }
          }
          for (let yy = yb - 40; yy > -20; yy -= 60) { ctx.fillStyle = '#d62c1a'; ctx.fillRect(X0 + 4, yy, X1 - X0 - 8, 9); GR.drawPixelText(ctx, 'FIM', (X0 + X1) >> 1, yy + 2, '#ffffff', 1, 'center'); }
        }
      }
      // rajadas de vento
      for (const wd of lv.winds || []) {
        const X0 = this.sx(wd.x0), X1 = this.sx(wd.x1);
        if (X1 < 0 || X0 > W) continue;
        const tt = race.t;
        for (let k = 0; k < (X1 - X0) / 3; k++) {
          const sx = X0 + ((k * 53) % Math.max(1, X1 - X0));
          const ph = ((tt * 160 + k * 37) % (H + 20));
          const xx = Math.round(sx - ph * 0.35), yy = Math.round(ph - 20);
          if (xx < X0 || xx > X1) continue;
          ctx.fillStyle = 'rgba(230,240,255,0.55)'; ctx.fillRect(xx, yy, 1, 6); ctx.fillRect(xx + 1, yy + 6, 1, 3);
        }
        const yt = this.sy(lv.heightAt(wd.x0));
        ctx.fillStyle = '#1c1712'; ctx.fillRect(X0, yt - 18, 2, 18);
        ctx.fillStyle = Math.floor(tt * 6) % 2 ? '#ff7a1a' : '#ffffff'; ctx.fillRect(X0 + 2, yt - 18, 8, 3); ctx.fillRect(X0 + 2, yt - 15, 6, 2);
      }
      // zonas com objetos: pregos, arame, mina, trampolim
      for (const z of race.zones) {
        if (z.x1 < vx0 - 1 || z.x0 > vx1 + 1) continue;
        this._zoneObj(z, race, lv);
      }

      // largada e chegada
      this._gate(0, lv.heightAt(0), false);
      this._gate(lv.finishX, lv.heightAt(lv.finishX), true);

      // obstáculos
      const x0 = this.camX - W / 2 / PPM - 3, x1 = this.camX + W / 2 / PPM + 3;
      for (const s of race.staticObs) {
        const p = s.body.getPosition();
        if (p.x < x0 || p.x > x1) continue;
        this._obstacle(s.o.type, s.body, th, s.body.getFixtureList().getUserData());
      }
      for (const d of race.dynamicObs) {
        const p = d.body.getPosition();
        if (p.x < x0 || p.x > x1) continue;
        this._obstacle(d.type, d.body, th, d.body.getFixtureList().getUserData(), d);
      }

      // obstáculos aéreos
      this._air(race, x0, x1);

      // moedas
      for (const c of lv.coins) {
        if (c.taken || c.x < x0 || c.x > x1) continue;
        const f = P.coinFrame(Math.floor(race.t * 10 + c.x * 1.7) % 8);
        ctx.drawImage(f, this.sx(c.x) - 6, this.sy(c.y) - 6);
      }

      // carro
      this._car(race);

      // anéis de explosão
      if (this.rings) for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt; r.r += r.max * dt / 0.35;
        if (r.life <= 0) { this.rings.splice(i, 1); continue; }
        const R = Math.round(r.r * PPM), cx = this.sx(r.x), cy = this.sy(r.y);
        ctx.fillStyle = r.life > 0.2 ? '#fff6c8' : '#ff8a00';
        for (let a = 0; a < 64; a++) { const an = a / 64 * Math.PI * 2; ctx.fillRect(Math.round(cx + Math.cos(an) * R), Math.round(cy + Math.sin(an) * R), 2, 2); }
      }

      // partículas (quadradinhos)
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) { this.particles.splice(i, 1); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.size += p.grow * dt;
        ctx.globalAlpha = Math.min(1, p.life / p.max * 1.6);
        ctx.fillStyle = p.color;
        const s = Math.max(1, Math.round(p.size));
        ctx.fillRect(this.sx(p.x) - (s >> 1), this.sy(p.y) - (s >> 1), s, s);
      }
      ctx.globalAlpha = 1;

      // textos flutuantes
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i];
        p.life -= dt; p.y += dt * 0.8;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        if (p.life < 0.3 && Math.floor(p.life * 20) % 2) continue; // pisca antes de sumir
        drawText(ctx, p.text, this.sx(p.x), this.sy(p.y), p.color, 1, 'center');
      }
    }

    // sombra projetada: cada peça vira uma faixa escura no chão, deslocada na direção oposta ao sol.
    // Quanto mais alto, mais longe, mais larga e mais clara.
    _shadows(race, sunny, inTunnel, night) {
      const ctx = this.ctx, W = this.W, lv = race.level;
      const acc = this._shA && this._shA.length === W ? this._shA : (this._shA = new Float32Array(W));
      acc.fill(0);
      const dir = sunny && !inTunnel ? -LIGHT.x / LIGHT.y : 0;   // m de deslocamento por m de altura
      const str = (night ? 0.4 : 0.58) * (sunny && !inTunnel ? 1 : 0.7);
      let any = false;
      const add = (x, y, halfW) => {
        const g = lv.heightAt(x), h = y - g;
        if (h < -0.3 || h > SHADOW.maxH) return;
        const hh = Math.max(0, h), a = str * (1 - hh / SHADOW.maxH);
        const xs = x + hh * dir, hw = halfW + hh * SHADOW.spread;
        const X0 = Math.max(0, this.sx(xs - hw)), X1 = Math.min(W - 1, this.sx(xs + hw));
        for (let X = X0; X <= X1; X++) { const edge = Math.min(X - X0, X1 - X) + 1, v = a * Math.min(1, edge / 3); if (v > acc[X]) acc[X] = v; }
        if (X1 >= X0) any = true;
      };
      const ch = race.chassis, hs = GR.CELL / 2;
      for (const b of race.blocks) {
        if (!b.alive || !b.attached) continue;
        const p = ch.getWorldPoint(planck.Vec2(b.x, b.y));
        add(p.x, p.y - hs, hs);
      }
      for (const wh of race.wheels) {
        if (!wh.alive) continue;
        const p = wh.body.getPosition();
        add(p.x, p.y - wh.radius, wh.radius * 0.9);
      }
      for (const deb of race.debris) { const p = deb.body.getPosition(); add(p.x, p.y, hs); }
      const vx0 = this.camX - W / 2 / PPM - 2, vx1 = this.camX + W / 2 / PPM + 2;
      for (const list of [race.staticObs, race.dynamicObs]) for (const o of list) {
        const p = o.body.getPosition();
        if (p.x < vx0 || p.x > vx1) continue;
        for (let f = o.body.getFixtureList(); f; f = f.getNext()) {
          const bb = f.getAABB(0);
          if (!bb) continue;
          const cx = (bb.lowerBound.x + bb.upperBound.x) / 2;
          add(cx, bb.lowerBound.y, (bb.upperBound.x - bb.lowerBound.x) / 2);
        }
      }
      if (!any) return;
      const ys = this._ys;
      for (let X = 0; X < W; X++) {
        const a = acc[X];
        if (a < 0.02) continue;
        const y = ys[X + 1];
        const q = Math.min(9, Math.round(a * 16));   // tons fixos (cache de cor)
        ctx.fillStyle = SHC[q];
        ctx.fillRect(X, y - 1, 1, 6);
        ctx.fillStyle = SHC[q >> 1];
        ctx.fillRect(X, y + 5, 1, 4);
      }
    }

    // luz na carroceria: borda virada para o sol clareia, a oposta escurece (vale com o carro girando)
    _carLight(race, ang, sunny) {
      const ctx = this.ctx;
      const lx = Math.cos(-ang) * LIGHT.x - Math.sin(-ang) * LIGHT.y, ly = Math.sin(-ang) * LIGHT.x + Math.cos(-ang) * LIGHT.y;
      const occ = new Set();
      for (const b of race.blocks) if (b.alive && b.attached) occ.add(b.c * 64 + b.r);
      const k = sunny ? 1 : 0.5;
      for (const b of race.blocks) {
        if (!b.alive || !b.attached) continue;
        const X = Math.round(b.x * PPM) - 6, Y = Math.round(-b.y * PPM) - 6;
        // [vizinho, normal local (y para cima), retângulo da borda]
        const edges = [[b.r - 1, 0, ly, X, Y, 12, 1], [b.r + 1, 0, -ly, X, Y + 11, 12, 1], [b.r, 1, lx, X + 11, Y, 1, 12], [b.r, -1, -lx, X, Y, 1, 12]];
        for (const [rr, dc, d, ex, ey, ew, eh] of edges) {
          if (occ.has((b.c + dc) * 64 + rr)) continue;
          if (d > 0.3) { ctx.fillStyle = 'rgba(255,246,210,' + ((d - 0.3) * 0.6 * k).toFixed(2) + ')'; ctx.fillRect(ex, ey, ew, eh); }
          else if (d < -0.3) { ctx.fillStyle = 'rgba(0,0,0,' + ((-d - 0.3) * 0.55 * k).toFixed(2) + ')'; ctx.fillRect(ex, ey, ew, eh); if (eh === 1) ctx.fillRect(ex, ey + (ey === Y ? 1 : -1), ew, 1); else ctx.fillRect(ex + (ex === X ? 1 : -1), ey, 1, eh); }
        }
      }
    }

    _car(race) {
      const ctx = this.ctx, ch = race.chassis, d = race.stats.design;
      const gas = race.input.gas && race.state === 'running';
      // pedaços soltos
      for (const deb of race.debris) {
        const p = deb.body.getPosition();
        ctx.save(); ctx.translate(this.sx(p.x), this.sy(p.y)); ctx.rotate(-deb.body.getAngle());
        drawBlocks(ctx, deb.blocks, d);
        ctx.restore();
      }
      // suspensão (linhas até o eixo)
      for (const wh of race.wheels) {
        if (!wh.attached) continue;
        const a = ch.getWorldPoint(planck.Vec2(wh.x, wh.y + 0.2)), b = wh.body.getPosition();
        pixLine(ctx, this.sx(a.x), this.sy(a.y), this.sx(b.x), this.sy(b.y), '#4a4a4a');
      }
      // carroceria
      const p = ch.getPosition(), ang = ch.getAngle();
      ctx.save(); ctx.translate(this.sx(p.x), this.sy(p.y)); ctx.rotate(-ang);
      drawBlocks(ctx, race.blocks, d, true);
      for (const b of race.blocks) { // lama grudada
        if (!b.alive || !b.attached || !(b._mud > 0.08)) continue;
        ctx.drawImage(mudSprite(Math.min(4, Math.ceil(b._mud * 4)), b.c * 7 + b.r * 13 + 3), Math.round(b.x * PPM) - 6, Math.round(-b.y * PPM) - 6);
      }
      this._carLight(race, ang, this._sunny);
      // fogo do foguete / rojão
      if (race.turboOn) for (const b of race.blocks) {
        if (!b.alive || !b.attached || b.cat !== 'acessorios' || !b.part.thrust) continue;
        const fx = Math.round(b.x * PPM) - 6, fy = Math.round(-b.y * PPM);
        const len = 6 + Math.floor(Math.random() * 7);
        ctx.fillStyle = '#ff3b00'; ctx.fillRect(fx - len - 2, fy - 2, len + 2, 4);
        ctx.fillStyle = '#ffd200'; ctx.fillRect(fx - len, fy - 1, len, 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(fx - 3, fy - 1, 3, 2);
      }
      // fogo da turbina
      if (gas) for (const e of race.engines) {
        if (e.part.id !== 'jato') continue;
        const fx = Math.round(e.x * PPM) - 6, fy = Math.round(-e.y * PPM);
        const len = 4 + Math.floor(Math.random() * 5);
        ctx.fillStyle = '#ffd200'; ctx.fillRect(fx - len, fy - 1, len, 2);
        ctx.fillStyle = '#ff6a00'; ctx.fillRect(fx - len - 2, fy - 1, 3, 2); ctx.fillRect(fx - len + 1, fy - 2, len - 2, 1);
        ctx.fillStyle = '#5ac8ff'; ctx.fillRect(fx - 2, fy - 1, 2, 2);
      }
      ctx.restore();
      // rodas
      for (const wh of race.wheels) {
        const bp = wh.body.getPosition();
        const img = P.wheelSprite(wh.part.id, wh.radius, wh.alive ? (wh.hp / wh.maxHp > 0.5 ? 0 : 1) : 2);
        // roda com eixo frouxo: bamboleia
        const wb = wh.attached && wh.vib > 0.1 ? Math.round(Math.sin(race.t * 40 + wh.c) * wh.vib * 1.5) : 0;
        ctx.save(); ctx.translate(this.sx(bp.x) + wb, this.sy(bp.y)); ctx.rotate(-wh.body.getAngle());
        ctx.drawImage(img, -img.width / 2, -img.height / 2);
        if (wh._mud > 0.1) { // pneu enlameado: gira junto com a roda
          ctx.globalAlpha = Math.min(0.85, wh._mud);
          const R = Math.max(3, Math.round(wh.radius * PPM));
          ctx.fillStyle = '#4a3520';
          for (let k = 0; k < 10; k++) { const an = k * 0.63; ctx.fillRect(Math.round(Math.cos(an) * (R - 1.5)) - 1, Math.round(Math.sin(an) * (R - 1.5)) - 1, 2 + (k % 2), 2); }
          ctx.globalAlpha = 1;
        }
        ctx.restore();
        if (wh.alive) { const lt = wheelLight(wh.radius); ctx.drawImage(lt, this.sx(bp.x) + wb - (lt.width >> 1), this.sy(bp.y) - (lt.height >> 1)); }
      }
      // fumaça: motor danificado e escapamento ao acelerar
      for (const e of race.engines) {
        const f = e.hp / e.maxHp;
        if (f < 0.5 && Math.random() < (f < 0.25 ? 0.5 : 0.25)) {
          const wp = ch.getWorldPoint(planck.Vec2(e.x, e.y + 0.2));
          this.emit(wp.x, wp.y, 1, { color: f < 0.25 ? 'rgba(30,30,30,0.8)' : 'rgba(90,90,90,0.6)', speed: 0.6, angle: Math.PI / 2, spread: 0.8, life: 1.4, size: 2, g: 1.2, grow: 2.5 });
        }
      }
      this._exhaust(race, gas, ang);
      this._wheelFx(race);
    }

    // partícula com velocidade inicial própria (herda o movimento do carro)
    _puff(x, y, vx, vy, o) {
      this.particles.push({ x, y, vx, vy, life: o.life * (0.7 + Math.random() * 0.5), max: o.life, size: o.size, color: o.color, g: o.g, grow: o.grow || 0 });
    }

    // fumaça do escapamento: sai do motor mais atrás, no ritmo do giro; baforada ao pisar e ao trocar marcha
    _exhaust(race, gas, ang) {
      const dt = 1 / 60, ch = race.chassis;
      if (!race.engines.length || race.state !== 'running' && race.state !== 'won') return;
      const e = race.engines.reduce((a, b) => (b.x < a.x ? b : a));
      const ex = EXHAUST[e.part.style];
      if (!ex) return; // elétrico, pedal, hamster e turbina não soltam fumaça
      const rpm = Math.min(1.2, race.engineRpm || 0);
      let burst = 0;
      if (gas && !this._gasWas) burst = 4;
      if (race.gear && this._gearWas && race.gear !== this._gearWas) burst = 3;
      this._gasWas = gas; this._gearWas = race.gear;
      this._exAcc = (this._exAcc || 0) + dt * (FX.exhIdle + (gas ? FX.exhGas * rpm : 0));
      let n = Math.floor(this._exAcc); this._exAcc -= n; n += burst;
      if (!n) return;
      const wp = ch.getWorldPoint(planck.Vec2(e.x - GR.CELL * 0.55, e.y - GR.CELL * 0.25)), v = ch.getLinearVelocity();
      const bx = -Math.cos(ang), by = -Math.sin(ang); // para trás do carro
      for (let i = 0; i < n; i++) {
        const big = i >= n - burst;
        const sp = 1 + Math.random() * 1.2 + (gas ? rpm : 0);
        this._puff(wp.x, wp.y, v.x * 0.6 + bx * sp + (Math.random() - 0.5) * 0.5, v.y * 0.6 + by * sp + Math.random() * 0.4,
          { color: big && e.part.style !== 'steam' ? 'rgba(35,35,35,0.8)' : ex[0], size: ex[1] * (big ? 1.4 : 1), life: big ? 1.1 : 0.7 + rpm * 0.3, g: ex[2], grow: ex[1] * 1.6 });
      }
    }

    // rodas: poeira conforme a patinagem, fumaça de pneu no asfalto, lama espirrando e grudando
    _wheelFx(race) {
      const dt = 1 / 60, th = race.level.def.theme, ch = race.chassis;
      const rain = race.level.def.scene === 'tempestade';
      const dustCol = [P.shade(th.ground, 0.35), P.shade(th.top, 0.1), P.shade(th.ground, 0.15)];
      const land = this._landDust || 0; this._landDust = 0;
      for (const wh of race.liveWheels) {
        if (!wh.touching) continue;
        const bp = wh.body.getPosition(), v = wh.body.getLinearVelocity(), w = wh.body.getAngularVelocity();
        const slip = v.x + w * wh.radius;           // <0: roda girando mais que o carro anda (arrancada); >0: travada
        const as = Math.abs(slip), speed = Math.abs(v.x);
        const surf = wh.surface || 'terra';
        const zone = race.zones.find(z => !z.dead && bp.x >= z.x0 && bp.x <= z.x1 && (z.type === 'areia' || z.type === 'oleo'));
        const gx = bp.x, gy = bp.y - wh.radius * 0.9;
        const back = slip < 0 ? -1 : 1;            // a terra voa para trás quando a roda patina para frente
        let n = 0;
        if (surf === 'lama') {
          n = Math.min(FX.dustMax, as * FX.dustPerSlip + speed * 0.12);
          if (Math.random() < n % 1) n = Math.ceil(n); else n = Math.floor(n);
          for (let i = 0; i < n; i++) this._puff(gx, gy + 0.1, back * (1.5 + as * 0.6) * Math.random() + v.x * 0.3, 1.5 + Math.random() * (2 + as * 0.5),
            { color: ['#4a3520', '#5e4428', '#3a2814'][i % 3], size: 2, life: 0.7, g: -12 });
          // lama gruda na lataria perto da roda (mais embaixo)
          const amt = dt * FX.mudRate * (0.3 + speed * 0.15 + as * 0.25);
          for (const b of race.blocks) {
            if (!b.alive || !b.attached) continue;
            const d = Math.hypot(b.x - wh.x, (b.y - wh.y) * 1.6);
            if (d < FX.mudReach) b._mud = Math.min(1, (b._mud || 0) + amt * (1 - d / FX.mudReach));
          }
          wh._mud = Math.min(1, (wh._mud || 0) + amt * 2);
          continue;
        }
        const sand = zone && zone.type === 'areia';
        if (surf === 'asfalto' && !sand) {
          if (as > FX.tireSmokeSlip && Math.random() < 0.6) // fumaça de pneu cantando
            this._puff(gx, gy + 0.1, back * 0.8 + v.x * 0.2, 0.4 + Math.random() * 0.4, { color: 'rgba(225,225,225,0.55)', size: 2, life: 0.9, g: 0.8, grow: 3 });
          continue;
        }
        n = as > FX.dustSlip ? (as - FX.dustSlip) * FX.dustPerSlip : 0;
        if (Math.random() < speed * FX.dustRoll) n += 1;
        n = Math.min(FX.dustMax, n + land * 6);
        n = Math.random() < n % 1 ? Math.ceil(n) : Math.floor(n);
        const col = sand ? ['#e8cc88', '#d8b870', '#f0dca0'] : dustCol;
        for (let i = 0; i < n; i++) {
          const heavy = i % 2 === 0; // metade pedrinha (cai rápido), metade poeira (fica no ar)
          this._puff(gx, gy, back * (heavy ? 1 + as * 0.5 : 0.5 + as * 0.25) * (0.5 + Math.random()) + v.x * 0.25, heavy ? 1 + Math.random() * 2 : 0.3 + Math.random() * 0.7,
            heavy ? { color: col[i % 3], size: 1, life: 0.5, g: -12 } : { color: col[i % 3], size: 2, life: 0.9, g: -0.5, grow: 2.5 });
        }
      }
      if (rain) for (const b of race.blocks) if (b._mud) b._mud = Math.max(0, b._mud - dt * FX.rainWash);
    }

    _obstacle(kind, body, theme, ud, d) {
      const ctx = this.ctx, p = body.getPosition(), a = body.getAngle();
      const frac = ud && ud.maxHp ? Math.max(0, ud.hp / ud.maxHp) : 1;
      const stage = frac > 0.75 ? 0 : frac > 0.4 ? 1 : 2;
      const o = ud && ud.o;
      ctx.save(); ctx.translate(this.sx(p.x), this.sy(p.y)); ctx.rotate(-a);
      switch (kind) {
        case 'pedra': { const s = P.rockSprite(o, theme, stage); ctx.drawImage(s.cv, Math.round(s.x0 * PPM) - 1, Math.round(-s.y1 * PPM) - 1); break; }
        case 'barreira': { const s = P.barrierSprite(o, stage); ctx.drawImage(s.cv, Math.round(s.x0 * PPM) - 1, Math.round(-s.y1 * PPM) - 1); break; }
        case 'rampa': { const s = P.rampSprite(o); ctx.drawImage(s.cv, Math.round(s.x0 * PPM) - 1, Math.round(-s.y1 * PPM) - 1); break; }
        case 'cerca': { const img = P.boxSprite('cerca', 0.12, o.h, stage); ctx.drawImage(img, -img.width / 2, -img.height); break; }
        case 'caixa': case 'pneu': case 'tambor': case 'tijolo': case 'barril': case 'botijao': {
          const img = P.boxSprite(kind, d.w, d.h, kind === 'barril' || kind === 'botijao' ? 0 : stage);
          ctx.drawImage(img, -img.width / 2, -img.height / 2); break;
        }
        case 'tora': { const img = P.logSprite(o.r, stage); ctx.drawImage(img, -img.width / 2, -img.height / 2); break; }
        case 'canhao': {
          const aim = ud ? ud.aim : 2.3;
          // cano girando para mirar o carro
          ctx.save(); ctx.translate(0, -Math.round(1.0 * PPM)); ctx.rotate(-aim);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(-2, -4, 20, 8);
          ctx.fillStyle = stage ? '#4a4f56' : '#5a5f66'; ctx.fillRect(-1, -3, 18, 6);
          ctx.fillStyle = '#8a95a0'; ctx.fillRect(-1, -3, 18, 1);
          ctx.fillStyle = '#d62c1a'; ctx.fillRect(14, -3, 2, 6);
          ctx.restore();
          const w = Math.round(1 * PPM), h = Math.round(0.8 * PPM);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(-w / 2 - 1, -h - 1, w + 2, h + 1);
          ctx.fillStyle = stage === 2 ? '#5a4a2a' : '#6b5a30'; ctx.fillRect(-w / 2, -h, w, h);
          ctx.fillStyle = '#8a7a40'; ctx.fillRect(-w / 2, -h, w, 2);
          ctx.fillStyle = '#ffd200'; for (let xx = -w / 2 + 1; xx < w / 2 - 2; xx += 6) ctx.fillRect(xx, -h + 6, 3, 3);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(-4, -h - 6, 8, 6); ctx.fillStyle = '#3a3a3a'; ctx.fillRect(-3, -h - 5, 6, 4);
          break;
        }
        case 'viga': {
          // corrente subindo até sair da tela + viga de aço com rebites
          const w = Math.round(o.len * PPM), h = 10;
          const cy = this.sy(p.y);
          for (let y = -h / 2 - 1; y > -cy - 2; y -= 4) { ctx.fillStyle = '#1c1712'; ctx.fillRect(-2, y - 3, 4, 4); ctx.fillStyle = (y >> 2) % 2 ? '#8a95a0' : '#5a5f66'; ctx.fillRect(-1, y - 2, 2, 2); }
          ctx.fillStyle = '#1c1712'; ctx.fillRect(-w / 2 - 1, -h / 2 - 1, w + 2, h + 2);
          ctx.fillStyle = '#d35400'; ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.fillStyle = '#f0802a'; ctx.fillRect(-w / 2, -h / 2, w, 2);
          ctx.fillStyle = '#8a3a00'; ctx.fillRect(-w / 2, h / 2 - 2, w, 2); ctx.fillRect(-w / 2, -1, w, 1);
          ctx.fillStyle = '#ffd200';
          for (let x = -w / 2 + 3; x < w / 2 - 2; x += 8) ctx.fillRect(x, -h / 2 + 3, 1, 1);
          for (let x = -w / 2; x < w / 2; x += 6) { ctx.fillStyle = '#1c1712'; ctx.fillRect(x, h / 2 - 2, 3, 2); }
          break;
        }
      }
      ctx.restore();
    }

    _air(race, x0, x1) {
      const ctx = this.ctx, t = race.t, lv = race.level;
      // fios de alta tensão: postes ao fundo e o fio caído entre eles
      for (const wr of race.wires) {
        const o = wr.o;
        if (o.x1 < x0 || o.x0 > x1) continue;
        for (const [px, py] of [[o.x0, o.yA], [o.x1, o.yB]]) {
          const X = this.sx(px), Y0 = this.sy(lv.heightAt(px)), Y1 = this.sy(py);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 2, Y1 - 4, 5, Y0 - Y1 + 4);
          ctx.fillStyle = '#5a4630'; ctx.fillRect(X - 1, Y1 - 3, 3, Y0 - Y1 + 3);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 7, Y1 - 4, 15, 3);
          ctx.fillStyle = '#7a5f40'; ctx.fillRect(X - 6, Y1 - 3, 13, 1);
          ctx.fillStyle = '#9fe3ff'; ctx.fillRect(X - 6, Y1 - 6, 2, 2); ctx.fillRect(X + 5, Y1 - 6, 2, 2);
          // placa de perigo
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 3, Y1 + 8, 7, 7); ctx.fillStyle = '#ffd200'; ctx.fillRect(X - 2, Y1 + 9, 5, 5); ctx.fillStyle = '#1c1712'; ctx.fillRect(X, Y1 + 10, 1, 3);
        }
        const hot = race.zapT > 1.1 && wr.cd > 0;
        const X0 = this.sx(o.x0), X1 = this.sx(o.x1);
        for (let X = X0; X <= X1; X++) {
          const wx = o.x0 + (X - X0) / PPM, Y = this.sy(race.wireY(o, wx));
          ctx.fillStyle = '#111'; ctx.fillRect(X, Y, 1, 2); ctx.fillStyle = '#8a95a0'; ctx.fillRect(X, Y - 1, 1, 1);
          if (hot || (Math.floor(t * 12 + X * 0.05) % 37 === 0)) { ctx.fillStyle = Math.random() < 0.5 ? '#9fe3ff' : '#ffffff'; ctx.fillRect(X, Y - 1 - (Math.random() * 2 | 0), 1, 1); }
        }
      }
      const BAL = [['#e63946', '#ff8a8a'], ['#f4d03f', '#fff3a0'], ['#3a86ff', '#9fc4ff'], ['#2ecc71', '#a8f0c4']];
      for (const a of race.airObs) {
        if (a.dead) continue;
        const p = a.body.getPosition();
        if (p.x < x0 || p.x > x1 + 12) continue;
        const X = this.sx(p.x), Y = this.sy(p.y);
        // fora da tela (acima ou logo à frente): aviso piscando na borda
        if ((Y < -8 || X > this.W + 6) && X > 0) {
          if (Math.floor(t * 4) % 2) {
            const ax = Math.min(this.W - 8, X), ay = Math.max(6, Math.min(this.H - 40, Y));
            ctx.fillStyle = '#1c1712'; ctx.fillRect(ax - 4, ay - 4, 9, 9);
            ctx.fillStyle = a.type === 'urubu' ? '#ffffff' : '#ff3030'; ctx.fillRect(ax - 3, ay - 3, 7, 7);
            ctx.fillStyle = '#1c1712'; ctx.fillRect(ax, ay - 2, 1, 3); ctx.fillRect(ax, ay + 2, 1, 1);
          }
          continue;
        }
        if (a.type === 'balao') {
          const [c, hi] = BAL[a.cor % 4];
          // barbante
          for (let i = 0; i < 16; i++) { ctx.fillStyle = '#d9dee2'; ctx.fillRect(X + Math.round(Math.sin(t * 2 + i * 0.5 + a.ph) * 1), Y + 10 + i, 1, 1); }
          // caixinha de TNT pendurada
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 3, Y + 26, 7, 6); ctx.fillStyle = '#c0392b'; ctx.fillRect(X - 2, Y + 27, 5, 4); ctx.fillStyle = '#fff'; ctx.fillRect(X - 1, Y + 28, 3, 1);
          const R = 9;
          for (let dy = -R - 1; dy <= R + 2; dy++) for (let dx = -R; dx <= R; dx++) {
            const e = (dx * dx) / (R * R) + (dy * dy) / ((R + 1) * (R + 1));
            if (e > 1.12) continue;
            ctx.fillStyle = e > 0.86 ? '#1c1712' : (dx < -2 && dy < -3 && e < 0.4 ? hi : c);
            ctx.fillRect(X + dx, Y + dy, 1, 1);
          }
          ctx.fillStyle = '#ffffff'; ctx.fillRect(X - 5, Y - 6, 2, 2);
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 1, Y + R + 2, 3, 2);
        } else if (a.type === 'urubu') {
          const up = Math.floor(t * 8 + a.ph * 3) % 2;
          ctx.fillStyle = '#1c1712';
          ctx.fillRect(X - 5, Y - 2, 11, 4);              // corpo
          ctx.fillRect(X - 9, Y - 3, 5, 3);               // cabeça
          ctx.fillStyle = '#d9a3a3'; ctx.fillRect(X - 9, Y - 3, 3, 2); // cabeça pelada
          ctx.fillStyle = '#e0c040'; ctx.fillRect(X - 11, Y - 2, 2, 1); // bico
          ctx.fillStyle = '#1c1712';
          if (up) { ctx.fillRect(X - 3, Y - 8, 3, 6); ctx.fillRect(X, Y - 11, 4, 9); ctx.fillRect(X + 4, Y - 13, 3, 4); }
          else { ctx.fillRect(X - 3, Y + 2, 3, 4); ctx.fillRect(X, Y + 2, 5, 6); ctx.fillRect(X + 5, Y + 6, 3, 3); }
          ctx.fillRect(X + 6, Y - 1, 4, 2);               // cauda
          ctx.fillStyle = '#3a3330'; ctx.fillRect(X - 4, Y - 1, 8, 1);
          ctx.fillStyle = '#ff3030'; ctx.fillRect(X - 8, Y - 3, 1, 1); // olho
        } else if (a.type === 'missil') {
          const ca = Math.cos(a.ang), sa = Math.sin(a.ang);
          for (let i = 0; i < 9; i++) { ctx.fillStyle = i < 5 ? '#d62c1a' : '#c9d1d9'; ctx.fillRect(Math.round(X + ca * (i - 4)), Math.round(Y - sa * (i - 4)), 2, 2); }
          for (let i = 0; i < 6; i++) { ctx.fillStyle = i < 2 ? '#ffffff' : i < 4 ? '#ffd200' : '#ff6a00'; ctx.fillRect(Math.round(X - ca * (6 + i) + (Math.random() - 0.5) * 2), Math.round(Y + sa * (6 + i) + (Math.random() - 0.5) * 2), 2, 2); }
        } else if (a.type === 'drone') {
          const w = 26, rot = Math.floor(t * 30) % 2;
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - w / 2, Y - 3, w, 6); ctx.fillRect(X - 5, Y - 5, 10, 10);
          ctx.fillStyle = '#5a5f66'; ctx.fillRect(X - w / 2 + 1, Y - 2, w - 2, 2);
          ctx.fillStyle = '#8a95a0'; ctx.fillRect(X - 4, Y - 4, 8, 3);
          ctx.fillStyle = '#c0392b'; ctx.fillRect(X - 3, Y + 1, 6, 3); // bomba
          ctx.fillStyle = '#1c1712';
          for (const sx of [-w / 2 + 2, w / 2 - 3]) { ctx.fillRect(X + sx, Y - 6, 2, 4); ctx.fillStyle = '#c9d1d9'; ctx.fillRect(X + sx - (rot ? 5 : 2), Y - 7, rot ? 12 : 6, 1); ctx.fillStyle = '#1c1712'; }
          if (Math.floor(t * 4) % 2) { ctx.fillStyle = '#ff3030'; ctx.fillRect(X - 1, Y - 6, 2, 2); }
        }
      }
    }

    _zoneObj(z, race, lv) {
      const ctx = this.ctx;
      const cx = (z.x0 + z.x1) / 2, gy = lv.heightAt(cx);
      const X = this.sx(cx), Y = this.sy(gy);
      switch (z.type) {
        case 'pregos': { const img = P.nailsSprite(z.x1 - z.x0); ctx.drawImage(img, this.sx(z.x0), Y - 6); break; }
        case 'arame': {
          const x0 = this.sx(z.x0), x1 = this.sx(z.x1), h = Math.round(z.o.h * PPM);
          for (let x = x0; x <= x1; x += 14) { const yy = this.sy(lv.heightAt(z.x0 + (x - x0) / PPM)); ctx.fillStyle = '#1c1712'; ctx.fillRect(x - 1, yy - h, 3, h); ctx.fillStyle = '#6b4423'; ctx.fillRect(x, yy - h + 1, 1, h - 1); }
          for (const fy of [0.35, 0.7]) for (let x = x0; x <= x1; x++) {
            const yy = this.sy(lv.heightAt(z.x0 + (x - x0) / PPM)) - Math.round(h * fy) + ((x >> 1) % 2);
            ctx.fillStyle = '#9aa3ab'; ctx.fillRect(x, yy, 1, 1);
            if (x % 5 === 0) { ctx.fillStyle = '#d9dee2'; ctx.fillRect(x, yy - 1, 1, 3); }
          }
          break;
        }
        case 'mina':
          if (z.dead) { ctx.fillStyle = '#1a1410'; ctx.fillRect(X - 6, Y, 12, 2); ctx.fillRect(X - 4, Y + 2, 8, 1); break; }
          ctx.fillStyle = '#1c1712'; ctx.fillRect(X - 4, Y - 2, 8, 3); ctx.fillRect(X - 3, Y - 3, 6, 1);
          ctx.fillStyle = '#4a5a3a'; ctx.fillRect(X - 3, Y - 2, 6, 2);
          if (Math.floor(race.t * 3) % 2) { ctx.fillStyle = '#ff3030'; ctx.fillRect(X, Y - 3, 1, 1); }
          break;
        case 'mola': {
          const w = Math.round((z.x1 - z.x0) * PPM), x0 = X - (w >> 1);
          const comp = z.cd > 0.75 ? 2 : 0;
          ctx.fillStyle = '#1c1712'; ctx.fillRect(x0, Y - 3, w, 3);
          ctx.fillStyle = '#5a5f66'; ctx.fillRect(x0 + 1, Y - 2, w - 2, 1);
          for (let i = 0; i < 3; i++) { ctx.fillStyle = i % 2 ? '#c9d1d9' : '#8a95a0'; ctx.fillRect(x0 + 4, Y - 5 - i * 2 + comp, w - 8, 1); }
          ctx.fillStyle = '#1c1712'; ctx.fillRect(x0 - 1, Y - 11 + comp, w + 2, 3);
          ctx.fillStyle = '#e74c3c'; ctx.fillRect(x0, Y - 10 + comp, w, 1);
          break;
        }
      }
    }

    _gate(x, y, finish) {
      const ctx = this.ctx, X = this.sx(x), Y = this.sy(y);
      const w = Math.round(4 * PPM), h = Math.round(3.6 * PPM);
      if (X < -w - 10 || X > this.W + 10) return;
      const post = finish ? '#5a5f66' : '#7a5230';
      for (const px of [X, X + w]) { ctx.fillStyle = '#1c1712'; ctx.fillRect(px - 2, Y - h, 4, h); ctx.fillStyle = post; ctx.fillRect(px - 1, Y - h + 1, 2, h - 1); }
      const by = Y - h + 2, bh = 14;
      ctx.fillStyle = '#1c1712'; ctx.fillRect(X, by - 1, w, bh + 2);
      if (finish) { for (let i = 0; i < w; i += 4) for (let j = 0; j < bh; j += 4) { ctx.fillStyle = ((i + j) / 4) % 2 ? '#111' : '#f2f2f2'; ctx.fillRect(X + i, by + j, 4, 4); } }
      else { ctx.fillStyle = '#e67e22'; ctx.fillRect(X, by, w, bh); ctx.fillStyle = '#f39c4a'; ctx.fillRect(X, by, w, 2); }
      const t = finish ? 'CHEGADA' : 'LARGADA';
      if (finish) { ctx.fillStyle = 'rgba(0,0,0,0.75)'; ctx.fillRect(Math.round(X + w / 2 - textWidth(t, 2) / 2) - 3, by + 1, textWidth(t, 2) + 6, 12); }
      drawText(ctx, t, X + w / 2, by + 2, '#ffffff', 2, 'center');
    }
  }

  // ---------- carro na garagem / menu ----------
  // desenha a grade com as peças (e a grade/centro de gravidade se for editor)
  function drawCarGrid(cv, car, opts) {
    opts = opts || {};
    const ctx = cv.getContext('2d');
    const cell = P.CPX, pad = opts.pad === undefined ? 14 : opts.pad;
    const W = car.cols * cell + pad * 2, H = car.rows * cell + pad * 2;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, W, H);
    const design = GR.getPart('design', car.design);
    if (opts.grid) {
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
        ctx.fillStyle = (r + c) % 2 ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.11)';
        ctx.fillRect(pad + c * cell, pad + r * cell, cell, cell);
      }
      if (opts.hover && opts.hover.c >= 0) { ctx.fillStyle = 'rgba(255,197,39,0.45)'; ctx.fillRect(pad + opts.hover.c * cell, pad + opts.hover.r * cell, cell, cell); }
    }
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const code = car.cells[r][c];
      if (!code) continue;
      const cp = GR.cellPart(code);
      if (!cp || cp.cat === 'rodas') continue;
      ctx.drawImage(P.blockSprite(code, design, c, r, 0), pad + c * cell, pad + r * cell);
    }
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) {
      const cp = GR.cellPart(car.cells[r][c]);
      if (!cp || cp.cat !== 'rodas') continue;
      const img = P.wheelSprite(cp.part.id, cp.part.radius, 0);
      ctx.save(); ctx.translate(pad + c * cell + cell / 2, pad + r * cell + cell / 2);
      if (opts.spin) ctx.rotate(opts.spin);
      ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore();
    }
    // centro de gravidade
    if (opts.com) {
      const st = GR.computeStats(car);
      if (st.mass > 0) {
        const x = Math.round(pad + (st.com.x / GR.CELL + (car.cols - 1) / 2) * cell + cell / 2);
        const y = Math.round(pad + ((car.rows - 1) / 2 - st.com.y / GR.CELL) * cell + cell / 2);
        ctx.fillStyle = '#000'; ctx.fillRect(x - 4, y - 1, 9, 3); ctx.fillRect(x - 1, y - 4, 3, 9);
        ctx.fillStyle = '#ffde00'; ctx.fillRect(x - 3, y, 7, 1); ctx.fillRect(x, y - 3, 1, 7);
        ctx.fillStyle = '#ff3b3b'; ctx.fillRect(x, y, 1, 1);
      }
    }
    return { pad, cell };
  }

  // mini mapa do carro no painel (cor de cada bloco conforme a vida)
  function drawCarMini(cv, race) {
    const car = race.car, s = 4;
    const W = car.cols * s + 2, H = car.rows * s + 2;
    if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, W, H);
    for (const b of race.blocks.concat(race.wheels)) {
      let col;
      if (!b.alive || !b.attached) col = 'rgba(255,255,255,0.12)';
      else { const f = b.hp / b.maxHp; col = f > 0.66 ? '#4cc26b' : f > 0.33 ? '#ffc527' : '#e04434'; }
      ctx.fillStyle = col;
      if (b.cat === 'rodas') ctx.fillRect(1 + b.c * s + 1, 1 + b.r * s + 1, s - 2, s - 2);
      else ctx.fillRect(1 + b.c * s, 1 + b.r * s, s - 1, s - 1);
      if (b.cat === 'piloto' && b.alive) { ctx.fillStyle = '#fff'; ctx.fillRect(1 + b.c * s + 1, 1 + b.r * s + 1, 1, 1); }
    }
  }

  GR.Renderer = Renderer;
  GR.drawCarGrid = drawCarGrid;
  GR.drawCarMini = drawCarMini;
  GR.drawPixelText = drawText;
})(typeof window !== 'undefined' ? window : globalThis);
