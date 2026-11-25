/* Gambiarra Racing - sons sintetizados (sem arquivos de áudio) */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});

  const Audio = {
    ctx: null, enabled: true, engine: null,
    init() {
      if (this.ctx || !this.enabled) return;
      try {
        const AC = G.AudioContext || G.webkitAudioContext;
        if (!AC) return;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.5;
        this.master.connect(this.ctx.destination);
      } catch (e) { this.ctx = null; }
    },
    resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); },
    setEnabled(on) {
      this.enabled = on;
      if (!on) this.stopEngine();
      if (this.master) this.master.gain.value = on ? 0.5 : 0;
    },
    startEngine() {
      if (!this.ctx || this.engine) return;
      const c = this.ctx;
      const o1 = c.createOscillator(), o2 = c.createOscillator();
      o1.type = 'sawtooth'; o2.type = 'square';
      const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
      const g = c.createGain(); g.gain.value = 0.0;
      o1.connect(f); o2.connect(f); f.connect(g); g.connect(this.master);
      o1.start(); o2.start();
      this.engine = { o1, o2, f, g };
    },
    updateEngine(rpm, throttle) {
      if (!this.engine) return;
      const c = this.ctx, e = this.engine, now = c.currentTime;
      const base = 38 + rpm * 2.2;
      e.o1.frequency.setTargetAtTime(base, now, 0.05);
      e.o2.frequency.setTargetAtTime(base * 0.5 + 3, now, 0.05);
      e.f.frequency.setTargetAtTime(300 + throttle * 900 + rpm * 8, now, 0.05);
      e.g.gain.setTargetAtTime(0.06 + throttle * 0.08, now, 0.08);
    },
    stopEngine() {
      if (!this.engine) return;
      const e = this.engine;
      try { e.o1.stop(); e.o2.stop(); } catch (err) { /* já parado */ }
      e.g.disconnect();
      this.engine = null;
    },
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
    crash(intensity) { this._noise(0.25 + intensity * 0.2, 900 + intensity * 1500, Math.min(0.7, 0.2 + intensity * 0.5)); },
    glass() { this._noise(0.35, 6000, 0.25); this._tone(2400, 0.2, 'triangle', 0.08, 1800); },
    smash() { this._noise(0.5, 700, 0.6); },
    coin() { this._tone(988, 0.08, 'square', 0.08); setTimeout(() => this._tone(1319, 0.12, 'square', 0.08), 70); },
    click() { this._tone(600, 0.05, 'square', 0.06); },
    buy() { this._tone(523, 0.1, 'square', 0.1); setTimeout(() => this._tone(784, 0.15, 'square', 0.1), 90); },
    win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this._tone(f, 0.22, 'square', 0.12), i * 140)); },
    lose() { [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this._tone(f, 0.25, 'sawtooth', 0.1), i * 160)); }
  };

  GR.Audio = Audio;
})(typeof window !== 'undefined' ? window : globalThis);
