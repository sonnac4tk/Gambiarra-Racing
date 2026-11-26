/* Gambiarra Racing - telas, controles e loop principal */
(function (G) {
  'use strict';
  const GR = G.GR;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const fmt = (n) => Math.round(n).toLocaleString('pt-BR');

  const save = GR.Save.load();
  GR.Audio.enabled = save.sound;
  GR.Audio.musicOn = save.music !== false;

  const state = {
    screen: 'menu', history: [], tab: 'motor',
    race: null, levelIdx: 0, paused: false, endShown: false, endTimer: 0
  };

  const canvas = $('#game');
  const renderer = new GR.Renderer(canvas);

  // ---------------- navegação ----------------
  function show(name, push = true) {
    if (push && state.screen !== name) state.history.push(state.screen);
    state.screen = name;
    $$('.screen').forEach(el => el.classList.toggle('active', el.id === name));
    canvas.style.display = name === 'hud' ? 'block' : 'none';
    if (name === 'menu' || name === 'garage' || name === 'levels') GR.Audio.playMusic('musica_menu');
    if (name === 'garage') renderGarage();
    if (name === 'levels') renderLevels();
    updateCoins();
  }
  function back() {
    const prev = state.history.pop() || 'menu';
    show(prev, false);
  }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => {
    GR.Audio.init(); GR.Audio.click();
    const go = b.dataset.go;
    if (go === 'back') back(); else show(go);
  }));

  function updateCoins() { $$('.coin-val').forEach(el => { if (el.id !== 'hudCoins') el.textContent = fmt(save.coins); }); }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 1800);
  }

  // ---------------- menu ----------------
  function updateSoundBtn() { $('#soundBtn').textContent = save.sound ? '🔊 Som: ligado' : '🔇 Som: desligado'; }
  updateSoundBtn();
  $('#soundBtn').addEventListener('click', () => {
    save.sound = !save.sound; GR.Save.save();
    GR.Audio.setEnabled(save.sound); GR.Audio.init(); updateSoundBtn();
  });
  function updateMusicBtn() { $('#musicBtn').textContent = save.music !== false ? '🎵 Música: ligada' : '🎵 Música: desligada'; }
  updateMusicBtn();
  $('#musicBtn').addEventListener('click', () => {
    save.music = save.music === false; GR.Save.save();
    GR.Audio.init(); GR.Audio.setMusic(save.music); GR.Audio.playMusic('musica_menu'); updateMusicBtn();
  });
  $('#helpBtn').addEventListener('click', () => $('#help').classList.add('active'));
  $('#helpClose').addEventListener('click', () => $('#help').classList.remove('active'));

  // ---------------- garagem ----------------
  const STAT_DEFS = [
    { k: 'power', label: 'Potência', max: 125, fmt: (s) => Math.round(s.power) + ' cv' },
    { k: 'topSpeedKmh', label: 'Velocidade', max: 140, fmt: (s) => s.topSpeedKmh + ' km/h' },
    { k: 'grip', label: 'Aderência', max: 2.3, fmt: (s) => s.grip.toFixed(2) },
    { k: 'prot', label: 'Proteção', max: 0.7, fmt: (s) => Math.round(s.prot * 100) + '%' },
    { k: 'totalHp', label: 'Durabilidade', max: 1200, fmt: (s) => s.totalHp + ' HP' },
    { k: 'kg', label: 'Peso', max: 1500, fmt: (s) => s.kg + ' kg' }
  ];

  function sizeCanvas(cv) {
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * dpr)), h = Math.max(1, Math.round(r.height * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  }

  function renderStats() {
    const s = GR.computeStats(save.equipped);
    $('#statBars').innerHTML = STAT_DEFS.map(d => {
      const v = s[d.k];
      const pct = Math.max(3, Math.min(100, v / d.max * 100));
      return `<div class="stat"><div class="lbl">${d.label}<b>${d.fmt(s)}</b></div><div class="bar"><i style="width:${pct}%"></i></div></div>`;
    }).join('');
  }

  function partStatLines(cat, p) {
    const n = (v, d = 0) => (Math.round(v * Math.pow(10, d)) / Math.pow(10, d)).toLocaleString('pt-BR');
    const kg = (m) => Math.round(m * GR.KG_PER_MASS);
    switch (cat) {
      case 'motor': return [['Potência', p.torque, ' cv'], ['Giro', p.speed * 100, ' rpm'], ['Durab.', p.hp, ' HP'], ['Prot.', p.prot * 100, '%'], ['Peso', kg(p.mass), ' kg', true]];
      case 'rodas': return [['Aro', n(p.radius * 2 * 39.37 / 1.6), '"'], ['Aderência', n(p.grip, 2), ''], ['Durab.', p.hp, ' HP'], ['Prot.', p.prot * 100, '%'], ['Peso', kg(p.mass), ' kg', true]];
      case 'chassi': return [['Compr.', n(p.len, 1), ' m'], ['Durab.', p.hp, ' HP'], ['Prot.', p.prot * 100, '%'], ['Peso', kg(p.mass), ' kg', true]];
      case 'vidros': return [['Durab.', p.hp, ' HP'], ['Prot.', p.prot * 100, '%'], ['Peso', kg(p.mass), ' kg', true]];
      case 'design': {
        const out = [];
        if (p.prot) out.push(['Prot.', '+' + Math.round(p.prot * 100), '%']);
        if (p.power) out.push(['Potência', '+' + Math.round(p.power * 100), '%']);
        if (p.coins) out.push(['Moedas', '+' + Math.round(p.coins * 100), '%']);
        if (p.grip) out.push(['Aderência', '+' + Math.round(p.grip * 100), '%']);
        if (!out.length) out.push(['Bônus', 'nenhum', '']);
        return out;
      }
    }
    return [];
  }

  function renderTabs() {
    $('#tabs').innerHTML = GR.CATEGORIES.map(c =>
      `<div class="tab ${c.key === state.tab ? 'active' : ''}" data-tab="${c.key}"><span class="ti">${c.icon}</span>${c.label}</div>`).join('');
    $$('#tabs .tab').forEach(t => t.addEventListener('click', () => { GR.Audio.click(); state.tab = t.dataset.tab; renderGarage(); }));
  }

  function renderParts() {
    const cat = state.tab;
    const eq = GR.getPart(cat, save.equipped[cat]);
    const eqLines = partStatLines(cat, eq);
    $('#partList').innerHTML = GR.PARTS[cat].map(p => {
      const owned = save.owned[cat].indexOf(p.id) >= 0;
      const isEq = save.equipped[cat] === p.id;
      const lines = partStatLines(cat, p).map((l, i) => {
        let cls = '';
        const base = eqLines[i];
        if (!isEq && base && typeof l[1] === 'number' && typeof base[1] === 'number' && base[0] === l[0] && l[1] !== base[1]) {
          const better = l[3] ? l[1] < base[1] : l[1] > base[1];
          cls = better ? 'up' : 'down';
        }
        const val = typeof l[1] === 'number' ? fmt(l[1]) : l[1];
        return `<span>${l[0]}: <b class="${cls}">${val}${l[2]}</b></span>`;
      }).join('');
      let act;
      if (isEq) act = '<span class="tag">✔ EQUIPADO</span>';
      else if (owned) act = `<button class="btn" data-equip="${p.id}">Equipar</button>`;
      else act = `<button class="btn primary" data-buy="${p.id}" ${save.coins < p.price ? 'disabled' : ''}><span class="coin-ico" style="display:inline-block;width:12px;height:12px;vertical-align:-1px"></span> ${fmt(p.price)}</button>` +
        (save.coins < p.price ? `<span class="lock-note">faltam ${fmt(p.price - save.coins)}</span>` : '');
      const img = `<img class="pimg" src="img/pecas/${cat}/${p.id}.png" alt="" onerror="this.remove()">`;
      return `<div class="part ${isEq ? 'equipped' : ''}">${img}<div class="pinfo"><div class="pname">${p.name}</div><div class="pdesc">${p.desc}</div><div class="pstats">${lines}</div></div><div class="pact">${act}</div></div>`;
    }).join('');
    $$('#partList [data-equip]').forEach(b => b.addEventListener('click', () => {
      save.equipped[cat] = b.dataset.equip; GR.Save.save(); GR.Audio.click(); renderGarage();
    }));
    $$('#partList [data-buy]').forEach(b => b.addEventListener('click', () => {
      const p = GR.getPart(cat, b.dataset.buy);
      if (save.coins < p.price) return;
      save.coins -= p.price; save.owned[cat].push(p.id); save.equipped[cat] = p.id; GR.Save.save();
      GR.Audio.init(); GR.Audio.buy(); toast('Comprou: ' + p.name + '!');
      renderGarage(); updateCoins();
    }));
  }

  function renderGarage() {
    renderTabs(); renderParts(); renderStats(); updateCoins();
  }

  // ---------------- fases ----------------
  function renderLevels() {
    const grid = $('#levelGrid');
    grid.innerHTML = GR.LEVELS.map((lv, i) => {
      const locked = i + 1 > save.unlocked;
      const best = save.best[lv.id] || 0;
      const done = save.completed[lv.id];
      const th = lv.theme;
      const hill = `<svg class="hillsvg" viewBox="0 0 100 40" preserveAspectRatio="none"><path d="M0 ${30 - lv.amp} Q 20 ${14 - lv.amp}, 40 ${26 - lv.amp * 0.5} T 80 ${20 - lv.amp * 0.8} T 100 ${24 - lv.amp} L100 40 L0 40Z" fill="${th.ground}"/><path d="M0 ${30 - lv.amp} Q 20 ${14 - lv.amp}, 40 ${26 - lv.amp * 0.5} T 80 ${20 - lv.amp * 0.8} T 100 ${24 - lv.amp}" stroke="${th.top}" stroke-width="3" fill="none"/></svg>`;
      return `<div class="level ${locked ? 'locked' : ''}" data-level="${i}" style="background:linear-gradient(${th.sky1}, ${th.sky2}); isolation:isolate">
        ${hill}${done ? '<span class="done">🏁</span>' : ''}
        <div><div class="lnum">FASE ${lv.id}</div><div class="lname">${lv.name}</div></div>
        <div><div class="lmeta"><span>${lv.length} m</span><span>🏆 ${fmt(lv.reward)}</span></div>
        <div class="lbest"><i style="width:${Math.round(best * 100)}%"></i></div></div>
      </div>`;
    }).join('');
    $$('#levelGrid .level').forEach(el => el.addEventListener('click', () => {
      const i = +el.dataset.level;
      if (i + 1 > save.unlocked) { GR.Audio.init(); GR.Audio.error(); toast('Termine a fase anterior para liberar!'); return; }
      GR.Audio.init(); GR.Audio.click();
      startRace(i);
    }));
  }

  // ---------------- corrida ----------------
  const PART_ORDER = [['chassi', 'Chassi', '#ff6b4a'], ['motor', 'Motor', '#ffb020'], ['rodas', 'Rodas', '#c9c9c9'], ['vidros', 'Vidros', '#7fd6ff']];
  function buildHpBars() {
    $('#hpBars').innerHTML = PART_ORDER.map(([k, l, c]) =>
      `<span class="hl" id="hl-${k}">${l}</span><div class="hb"><i id="hb-${k}" style="width:100%;background:${c}"></i></div>`).join('');
  }
  buildHpBars();

  function startRace(idx) {
    state.levelIdx = idx;
    state.race = new GR.Race(GR.LEVELS[idx], save.equipped);
    state.paused = false; state.endShown = false; state.endTimer = 0;
    state.lastGas = false;
    $('#pause').classList.remove('active'); $('#result').classList.remove('active');
    show('hud');
    renderer.resize();
    renderer.reset(state.race);
    GR.Audio.init(); GR.Audio.resume(); GR.Audio.startEngine();
    GR.Audio.raceMusic(GR.LEVELS[idx].id);
    $('#hudCoins').textContent = '0';
    setPilot('normal');
    setWarn('');
    save.races++; GR.Save.save();
  }

  function leaveRace(to) {
    GR.Audio.stopEngine();
    state.race = null;
    $('#pause').classList.remove('active'); $('#result').classList.remove('active');
    state.history = ['menu'];
    show(to, false);
  }

  let warnText = '';
  function setWarn(t) {
    if (t === warnText) return;
    warnText = t;
    const w = $('#warn');
    if (t) { w.textContent = t; w.classList.add('show'); } else w.classList.remove('show');
  }

  function updateHud(race) {
    for (const [k] of PART_ORDER) {
      const f = race.hp[k] / race.maxHp[k];
      $('#hb-' + k).style.width = (f * 100).toFixed(1) + '%';
      $('#hl-' + k).classList.toggle('flash', f < 0.3);
    }
    const p = race.progress;
    $('#progFill').style.width = (p * 100).toFixed(1) + '%';
    $('#progCar').style.left = (p * 100).toFixed(1) + '%';
    $('#progText').textContent = Math.round(race.maxX) + ' / ' + race.level.finishX + ' m';
    $('#hudCoins').textContent = fmt(race.earnedCoins());
    if (race.state === 'running') {
      if (race.flipT > 0.6) setWarn('CAPOTANDO! ' + Math.max(0, Math.ceil(GR.TUNE.flipTime - race.flipT)));
      else if (race.hp.chassi / race.maxHp.chassi < 0.25) setWarn('CHASSI POR UM FIO!');
      else if (race.hp.motor / race.maxHp.motor < 0.25) setWarn('MOTOR FUMEGANDO!');
      else setWarn('');
    } else setWarn('');
  }

  function finishRace(race) {
    GR.Audio.stopEngine();
    const lv = GR.LEVELS[state.levelIdx];
    const won = race.state === 'won';
    const coinsRun = race.earnedCoins();
    const distBonus = Math.round(race.maxX * 0.6);
    let reward = 0;
    let firstTime = false;
    if (won) {
      firstTime = !save.completed[lv.id];
      reward = firstTime ? lv.reward : Math.round(lv.reward * 0.3);
      save.completed[lv.id] = true;
      if (state.levelIdx + 2 > save.unlocked) save.unlocked = Math.min(GR.LEVELS.length, state.levelIdx + 2);
    }
    const total = coinsRun + distBonus + reward;
    save.coins += total;
    save.best[lv.id] = Math.max(save.best[lv.id] || 0, won ? 1 : race.progress);
    GR.Save.save();

    const panel = $('#result .panel');
    panel.classList.toggle('win', won); panel.classList.toggle('lose', !won);
    $('#resTitle').textContent = won ? '🏁 Chegou!' : '💥 Quebrou!';
    $('#resReason').textContent = won ? (firstTime ? 'Primeira vitória nesta pista! A gambiarra venceu!' : 'Mais uma vez, a gambiarra venceu!') : race.reason;
    const rows = [
      ['Distância', Math.round(race.maxX) + ' m (' + Math.round(race.progress * 100) + '%)'],
      ['Moedas coletadas', '+' + fmt(coinsRun)],
      ['Bônus de distância', '+' + fmt(distBonus)]
    ];
    if (won) rows.push([firstTime ? 'Prêmio da pista' : 'Prêmio (repetição)', '+' + fmt(reward)]);
    const hpTxt = PART_ORDER.map(([k, l]) => l + ' ' + Math.round(race.hp[k] / race.maxHp[k] * 100) + '%').join(' · ');
    rows.push(['Estado do carro', hpTxt, 'small']);
    $('#resRows').innerHTML = rows.map(r => `<div class="res-row ${r[2] || ''}"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('') +
      `<div class="res-row total"><span>Total ganho</span><span>+${fmt(total)}</span></div>`;
    const hasNext = won && state.levelIdx + 1 < GR.LEVELS.length;
    $('#resNext').style.display = hasNext ? '' : 'none';
    $('#result').classList.add('active');
    if (won) GR.Audio.win(); else GR.Audio.lose();
  }

  $('#resGarage').addEventListener('click', () => { GR.Audio.click(); leaveRace('garage'); });
  $('#resRetry').addEventListener('click', () => { GR.Audio.click(); startRace(state.levelIdx); });
  $('#resNext').addEventListener('click', () => { GR.Audio.click(); startRace(state.levelIdx + 1); });
  $('#pauseBtn').addEventListener('click', () => pause(true));
  $('#resumeBtn').addEventListener('click', () => pause(false));
  $('#restartBtn').addEventListener('click', () => startRace(state.levelIdx));
  $('#quitBtn').addEventListener('click', () => {
    const r = state.race;
    if (r && r.state === 'running') { r._end('lost', 'Você desistiu. O guincho já está a caminho.'); }
    pause(false);
  });

  function pause(on) {
    if (!state.race || state.race.state !== 'running') { if (!on) $('#pause').classList.remove('active'); state.paused = false; return; }
    state.paused = on;
    $('#pause').classList.toggle('active', on);
    if (on) GR.Audio.updateEngine(0, 0);
  }

  // ---------------- controles ----------------
  const input = { gas: false, brake: false, keyGas: false, keyBrake: false };
  function bindPedal(el, key) {
    const pointers = new Set();
    const update = () => { input[key] = pointers.size > 0; el.classList.toggle('down', input[key]); };
    el.addEventListener('pointerdown', e => { e.preventDefault(); GR.Audio.init(); GR.Audio.resume(); pointers.add(e.pointerId); try { el.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ } update(); });
    const up = e => { pointers.delete(e.pointerId); update(); };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    el.addEventListener('contextmenu', e => e.preventDefault());
  }
  bindPedal($('#gasPedal'), 'gas');
  bindPedal($('#brakePedal'), 'brake');
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    if (['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW'].includes(e.code)) input.keyGas = true;
    if (['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS'].includes(e.code)) input.keyBrake = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state.screen === 'hud') pause(!state.paused); }
    GR.Audio.init();
  });
  window.addEventListener('keyup', e => {
    if (['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW'].includes(e.code)) input.keyGas = false;
    if (['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS'].includes(e.code)) input.keyBrake = false;
  });
  window.addEventListener('resize', () => { renderer.resize(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (state.screen === 'hud') pause(true); if (GR.Audio.ctx) GR.Audio.ctx.suspend(); }
    else if (GR.Audio.ctx) GR.Audio.ctx.resume();
  });

  // botão voltar do Android (chamado pelo app nativo)
  GR.handleBack = function () {
    if ($('#help').classList.contains('active')) { $('#help').classList.remove('active'); return true; }
    if (state.screen === 'hud') {
      if ($('#result').classList.contains('active')) { leaveRace('garage'); return true; }
      pause(!state.paused); return true;
    }
    if (state.screen === 'menu') return false;
    back(); return true;
  };

  // ---------------- retrato do piloto ----------------
  const pilot = { cur: 'normal', t: 0 };
  ['susto', 'festa'].forEach(n => { const i = new Image(); i.src = 'img/piloto/' + n + '.jpg'; });
  function setPilot(face, secs) {
    const el = $('#pilot');
    if (!el) return;
    pilot.t = secs || 0;
    if (pilot.cur !== face) { pilot.cur = face; el.src = 'img/piloto/' + face + '.jpg'; }
    if (face === 'susto') { el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }
  }
  function tickPilot(dt, race) {
    if (race.state === 'won') { if (pilot.cur !== 'festa') setPilot('festa'); return; }
    if (race.state === 'lost') { if (pilot.cur !== 'susto') setPilot('susto'); return; }
    if (pilot.t > 0) { pilot.t -= dt; if (pilot.t <= 0) setPilot('normal'); }
  }

  // ---------------- loop ----------------
  const DT = 1 / 60;
  let acc = 0, last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (state.screen === 'menu') { sizeCanvas($('#menuCar')); GR.drawCarPreview($('#menuCar'), save.equipped, t); }
    if (state.screen === 'garage') { sizeCanvas($('#garageCar')); GR.drawCarPreview($('#garageCar'), save.equipped, t); }
    const race = state.race;
    if (state.screen !== 'hud' || !race) return;
    if (state.paused) { dt = 0; }
    race.setInput(input.gas || input.keyGas, input.brake || input.keyBrake);
    acc += dt;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      race.step(DT); acc -= DT; steps++;
      if (race.events.length) {
        const evs = race.events.splice(0);
        renderer.handleEvents(race, evs);
        for (const e of evs) {
          if (e.type === 'hit' && e.dmg >= 6) setPilot('susto', 0.9);
          if (e.type === 'hit') { if (e.part === 'vidros') GR.Audio.glass(); else GR.Audio.crash(Math.min(1, e.dmg / 40)); if (navigator.vibrate) navigator.vibrate(Math.min(80, 10 + e.dmg * 2)); }
          else if (e.type === 'smash') GR.Audio.smash(e.obstacle);
          else if (e.type === 'coin') GR.Audio.coin();
        }
      }
    }
    if (steps === 5) acc = 0;
    renderer.draw(race, dt);
    updateHud(race);
    tickPilot(dt, race);
    if (race.state === 'running') {
      const w = race.wheels[0].body.getAngularVelocity();
      GR.Audio.updateEngine(Math.min(60, Math.abs(w)), race.input.gas ? 1 : race.input.brake ? 0.5 : 0);
    } else if (!state.endShown) {
      if (race.state === 'lost') GR.Audio.stopEngine();
      state.endTimer += dt;
      if (state.endTimer > (race.state === 'won' ? 1.0 : 1.6)) { state.endShown = true; finishRace(race); }
    }
  }
  requestAnimationFrame(frame);

  try { if (window.AndroidApp) $('#version').textContent = 'versão ' + window.AndroidApp.getVersion(); } catch (e) { /* navegador */ }

  // o navegador só libera som depois do primeiro toque
  const destravar = () => { GR.Audio.init(); GR.Audio.resume(); if (state.screen !== 'hud') GR.Audio.playMusic('musica_menu'); };
  window.addEventListener('pointerdown', destravar, { once: true });

  show('menu', false);
  if (!save.races) setTimeout(() => $('#help').classList.add('active'), 400);

  GR.state = state; // útil para depuração
})(window);
