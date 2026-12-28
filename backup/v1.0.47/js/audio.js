/* Gambiarra Racing - sons e música
 * Sons gravados: Kenney (kenney.nl) e "Apple Cider Juiced!" de Zane Little Music (OpenGameArt), todos CC0.
 * Se um arquivo não carregar, cai para um som sintetizado. */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  const SONS = ['motor', 'batida_1', 'batida_2', 'batida_3', 'batida_leve', 'vidro_1', 'vidro_2', 'madeira', 'pedra', 'lata',
    'quebra', 'derrapagem', 'moeda', 'clique', 'compra', 'erro', 'vitoria', 'derrota'];
  const MUSICAS = ['musica_menu', 'musica_1', 'musica_2', 'musica_3', 'musica_4', 'musica_5'];

  const Audio = {
    ctx: null, enabled: true, musicOn: true, engine: null, buf: {}, loading: {},
    music: null, musicName: null, wantMusic: null,
    init() {
      if (this.ctx) return;
      try {
        const AC = G.AudioContext || G.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.enabled ? 0.8 : 0;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = this.musicOn ? 0.35 : 0;
        this.musicGain.connect(this.master);
        for (const n of SONS) this._load(n);
        if (this.wantMusic) this.playMusic(this.wantMusic);
      } catch (e) { this.ctx = null; }
    },
    _load(name) {
      if (this.buf[name] || this.loading[name] || !this.ctx) return this.loading[name];
      const p = fetch('audio/' + name + '.ogg')
        .then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then(a => new Promise((ok, fail) => this.ctx.decodeAudioData(a, ok, fail)))
        .then(b => { this.buf[name] = b; return b; })
        .catch(() => null);
      this.loading[name] = p;
      return p;
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setEnabled(on) {
      this.enabled = on;
      if (this.master) this.master.gain.value = on ? 0.8 : 0;
    },
    setMusic(on) {
      this.musicOn = on;
      if (this.musicGain) this.musicGain.gain.value = on ? 0.35 : 0;
    },

    // toca um som gravado; devolve false se ainda não estiver carregado
    play(name, vol, rate) {
      if (!this.ctx || !this.enabled) return true;
      const b = this.buf[name];
      if (!b) { this._load(name); return false; }
      const s = this.ctx.createBufferSource();
      s.buffer = b;
      s.playbackRate.value = rate || (0.92 + Math.random() * 0.16);
      const g = this.ctx.createGain();
      g.gain.value = vol === undefined ? 1 : vol;
      s.connect(g); g.connect(this.master);
      s.start();
      return true;
    },

    // ---------- música ----------
    playMusic(name) {
      this.wantMusic = name;
      if (!this.ctx) return;
      if (this.musicName === name && this.music) return;
      this.stopMusic(true);
      this.musicName = name;
      this._load(name).then(b => {
        if (!b || this.musicName !== name || this.music) return;
        const s = this.ctx.createBufferSource();
        s.buffer = b; s.loop = true;
        s.connect(this.musicGain);
        s.start();
        this.music = s;
      });
    },
    stopMusic(keepWish) {
      if (!keepWish) this.wantMusic = null;
      if (this.music) { try { this.music.stop(); } catch (e) { /* já parou */ } this.music = null; }
      this.musicName = null;
    },
    raceMusic(levelId) { this.playMusic('musica_' + (((levelId - 1) % 5) + 1)); },

    // ---------- motor ----------
    startEngine() {
      if (!this.ctx || this.engine) return;
      const c = this.ctx, b = this.buf.motor;
      const g = c.createGain(); g.gain.value = 0;
      g.connect(this.master);
      if (b) {
        const s = c.createBufferSource(); s.buffer = b; s.loop = true;
        s.connect(g); s.start();
        this.engine = { sample: s, g };
      } else {
        const o1 = c.createOscillator(), o2 = c.createOscillator();
        o1.type = 'sawtooth'; o2.type = 'square';
        const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
        o1.connect(f); o2.connect(f); f.connect(g);
        o1.start(); o2.start();
        this.engine = { o1, o2, f, g };
      }
    },
    updateEngine(rpm, throttle) {
      if (!this.engine) return;
      const c = this.ctx, e = this.engine, now = c.currentTime;
      if (e.sample) {
        e.sample.playbackRate.setTargetAtTime(Math.min(2.3, 0.65 + rpm / 32 + throttle * 0.15), now, 0.08);
        e.g.gain.setTargetAtTime(0.18 + throttle * 0.32, now, 0.1);
        return;
      }
      const base = 38 + rpm * 2.2;
      e.o1.frequency.setTargetAtTime(base, now, 0.05);
      e.o2.frequency.setTargetAtTime(base * 0.5 + 3, now, 0.05);
      e.f.frequency.setTargetAtTime(300 + throttle * 900 + rpm * 8, now, 0.05);
      e.g.gain.setTargetAtTime(0.06 + throttle * 0.08, now, 0.08);
    },
    stopEngine() {
      if (!this.engine) return;
      const e = this.engine;
      try { if (e.sample) e.sample.stop(); else { e.o1.stop(); e.o2.stop(); } } catch (err) { /* já parado */ }
      e.g.disconnect();
      this.engine = null;
    },

    // ---------- sintetizados (reserva) ----------
    _noise(dur, freq, vol) {
      if (!this.ctx || !this.enabled) return;
      const c = this.ctx, n = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
      const s = c.createBufferSource(); s.buffer = buf;
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
      const g = c.createGain(); g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(this.master); s.start();
    },
    _tone(freq, dur, type, vol, slide) {
      if (!this.ctx || !this.enabled) return;
      const c = this.ctx, now = c.currentTime;
      const o = c.createOscillator(), g = c.createGain();
      o.type = type || 'square'; o.frequency.setValueAtTime(freq, now);
      if (slide) o.frequency.exponentialRampToValueAtTime(slide, now + dur);
      g.gain.setValueAtTime(vol || 0.15, now); g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      o.connect(g); g.connect(this.master); o.start(now); o.stop(now + dur);
    },

    // ---------- efeitos do jogo ----------
    crash(intensity) {
      const forte = intensity > 0.35;
      const nome = forte ? 'batida_' + (1 + Math.floor(Math.random() * 3)) : 'batida_leve';
      if (!this.play(nome, Math.min(1, 0.45 + intensity * 0.7))) this._noise(0.25 + intensity * 0.2, 900 + intensity * 1500, Math.min(0.7, 0.2 + intensity * 0.5));
    },
    glass() { if (!this.play('vidro_' + (1 + Math.floor(Math.random() * 2)), 0.8)) { this._noise(0.35, 6000, 0.25); this._tone(2400, 0.2, 'triangle', 0.08, 1800); } },
    smash(tipo) {
      const nome = { pedra: 'pedra', barreira: 'pedra', caixa: 'madeira', tora: 'madeira', tambor: 'lata', pneus: 'batida_leve' }[tipo] || 'quebra';
      const ok = this.play(nome, 1);
      this.play('quebra', 0.7, 0.85);
      if (!ok) this._noise(0.5, 700, 0.6);
    },
    fire() { this._noise(0.35, 2500, 0.3); this._tone(400, 0.3, 'sawtooth', 0.05, 150); },
    boom() { const ok = this.play('pedra', 1, 0.5); this.play('quebra', 1, 0.55); this.play('batida_2', 0.9, 0.5); if (!ok) this._noise(0.9, 400, 0.9); },
    zap() { this._noise(0.4, 3000, 0.3); this._tone(90, 0.4, 'sawtooth', 0.12, 140); },
    boing(curto) { this._tone(curto ? 260 : 180, curto ? 0.18 : 0.3, 'square', 0.09, curto ? 520 : 720); },
    coin() { if (!this.play('moeda', 0.5, 1 + Math.random() * 0.1)) { this._tone(988, 0.08, 'square', 0.08); setTimeout(() => this._tone(1319, 0.12, 'square', 0.08), 70); } },
    click() { if (!this.play('clique', 0.6, 1)) this._tone(600, 0.05, 'square', 0.06); },
    buy() { if (!this.play('compra', 0.8, 1)) { this._tone(523, 0.1, 'square', 0.1); setTimeout(() => this._tone(784, 0.15, 'square', 0.1), 90); } },
    error() { if (!this.play('erro', 0.6, 1)) this._tone(200, 0.15, 'square', 0.08); },
    win() { this.stopMusic(); if (!this.play('vitoria', 0.9, 1)) [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'square', 0.12), i * 140)); },
    lose() { this.stopMusic(); if (!this.play('derrota', 0.9, 1)) [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.25, 'sawtooth', 0.1), i * 160)); }
  };

  GR.Audio = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
