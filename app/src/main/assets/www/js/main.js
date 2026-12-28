/* Gambiarra Racing - telas, montagem do carro, controles e loop principal */
(function (G) {
  'use strict';
  const GR = G.GR;
  const P = GR.Pixel;
  const $ = (s) => document.querySelector(s);
  const $$ = (s) => Array.from(document.querySelectorAll(s));
  const fmt = (n) => Math.round(n).toLocaleString('pt-BR');
  const kg = (m) => Math.round(m * GR.KG_PER_MASS);

  const save = GR.Save.load();
  GR.Audio.enabled = save.sound;
  GR.Audio.musicOn = save.music !== false;

  const state = {
    screen: 'menu', history: [], tab: 'estrutura', tool: 'estrutura:madeira',
    race: null, levelIdx: 0, paused: false, endShown: false, endTimer: 0
  };

  const canvas = $('#game');
  const renderer2d = new GR.Renderer(canvas);
  let renderer3d = null, renderer = renderer2d;
  // visual 3D (padrão) com volta automática para o pixel art se o aparelho não suportar
  function pickRenderer() {
    renderer = renderer2d;
    if (save.gfx !== '2d' && GR.Renderer3D && GR.Renderer3D.supported()) {
      try { if (!renderer3d) renderer3d = new GR.Renderer3D($('#game3d')); renderer = renderer3d; }
      catch (e) { console.warn('3D indisponível', e); renderer3d = null; save.gfx = '2d'; }
    }
    return renderer;
  }
  function showCanvas(on) {
    canvas.style.display = on && renderer === renderer2d ? 'block' : 'none';
    if (renderer3d) renderer3d.setVisible(on && renderer === renderer3d);
  }

  // ---------------- navegação ----------------
  function show(name, push = true) {
    if (push && state.screen !== name) state.history.push(state.screen);
    state.screen = name;
    $$('.screen').forEach(el => el.classList.toggle('active', el.id === name));
    showCanvas(name === 'hud');
    if (name === 'menu' || name === 'garage' || name === 'levels') GR.Audio.playMusic('musica_menu');
    if (name === 'garage') renderGarage();
    if (name === 'levels') renderLevels();
    updateCoins();
  }
  function back() { show(state.history.pop() || 'menu', false); }
  $$('[data-go]').forEach(b => b.addEventListener('click', () => {
    GR.Audio.init(); GR.Audio.click();
    const go = b.dataset.go;
    if (go === 'back') back(); else show(go);
  }));

  function updateCoins() { $$('.coin-val').forEach(el => { if (el.id !== 'hudCoins') el.textContent = fmt(save.coins); }); }

  function toast(msg) {
    const t = $('#toast');
    t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ---------------- menu ----------------
  function updateSoundBtn() { $('#soundBtn').textContent = save.sound ? '🔊 Som' : '🔇 Som'; }
  function updateMusicBtn() { $('#musicBtn').textContent = save.music !== false ? '🎵 Música' : '🔇 Música'; }
  updateSoundBtn(); updateMusicBtn();
  $('#soundBtn').addEventListener('click', () => { save.sound = !save.sound; GR.Save.save(); GR.Audio.setEnabled(save.sound); GR.Audio.init(); updateSoundBtn(); });
  $('#musicBtn').addEventListener('click', () => {
    save.music = save.music === false; GR.Save.save();
    GR.Audio.init(); GR.Audio.setMusic(save.music); GR.Audio.playMusic('musica_menu'); updateMusicBtn();
  });
  function updateGfxBtn() { $('#gfxBtn').textContent = save.gfx === '2d' ? '🎮 Visual: Pixel' : '🎮 Visual: 3D'; }
  updateGfxBtn();
  $('#gfxBtn').addEventListener('click', () => {
    save.gfx = save.gfx === '2d' ? '3d' : '2d'; GR.Save.save(); GR.Audio.init(); GR.Audio.click(); updateGfxBtn();
    toast(save.gfx === '2d' ? 'Visual em pixel art' : 'Visual 3D');
  });
  $('#helpBtn').addEventListener('click', () => $('#help').classList.add('active'));
  $('#helpClose').addEventListener('click', () => $('#help').classList.remove('active'));

  // fundo animado do menu (cenário da fase 1 rolando)
  function drawMenuBg(t) {
    const cv = $('#menuBg');
    const H = 216, W = Math.round(H * Math.max(1, innerWidth / Math.max(1, innerHeight)));
    if (cv.width !== W) { cv.width = W; cv.height = H; }
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    const lv = GR.LEVELS[0];
    const L = P.sceneLayers(lv.scene, lv.theme, H);
    ctx.drawImage(L.sky, 0, 0, W, H);
    for (const [img, sp] of [[L.far, 4], [L.mid, 12]]) {
      const off = -Math.floor(t * sp) % P.TW;
      for (let x = off; x < W; x += P.TW) ctx.drawImage(img, x, 0);
    }
    const tile = P.groundTile(lv.scene, lv.theme), gy = Math.round(H * 0.8);
    for (let x = -Math.floor(t * 30) % 16; x < W; x += 16) for (let y = gy; y < H; y += 16) ctx.drawImage(tile, x, y);
    ctx.fillStyle = lv.theme.top; ctx.fillRect(0, gy, W, 3);
    ctx.fillStyle = P.shade(lv.theme.top, 0.3); ctx.fillRect(0, gy, W, 1);
  }

  // ---------------- garagem: montagem na grade ----------------
  const EDITOR_PAD = 8;   // margem em volta da grade (espaço para rodas grandes)
  const editor = $('#editor');
  let paint = null; // pintura em andamento (arrastando)

  function owned(cat, id) { return (save.owned[cat] || []).indexOf(id) >= 0; }

  function cellFromEvent(e) {
    // a grade é desenhada centralizada (object-fit: contain) dentro da área
    const r = editor.getBoundingClientRect();
    const sc = Math.min(r.width / editor.width, r.height / editor.height);
    const ox = r.left + (r.width - editor.width * sc) / 2, oy = r.top + (r.height - editor.height * sc) / 2;
    const x = (e.clientX - ox) / sc, y = (e.clientY - oy) / sc;
    const pad = EDITOR_PAD, cell = P.CPX;
    const c = Math.floor((x - pad) / cell), rr = Math.floor((y - pad) / cell);
    if (c < 0 || rr < 0 || c >= save.car.cols || rr >= save.car.rows) return null;
    return { c, r: rr };
  }

  function applyTool(cell, first) {
    const car = save.car;
    const cur = car.cells[cell.r][cell.c];
    let next;
    if (state.tool === 'erase') next = null;
    else if (first && cur === state.tool) next = null;   // tocar na mesma peça tira ela
    else next = state.tool;
    if (paint && paint.mode === 'remove') next = null;
    if (next === cur) return;
    if (next === 'piloto') { // só existe um banco: move de lugar
      for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) if (car.cells[r][c] === 'piloto') car.cells[r][c] = null;
    }
    car.cells[cell.r][cell.c] = next;
    if (first) paint.mode = next === null ? 'remove' : 'add';
    GR.Audio.play(next ? 'clique' : 'erro', next ? 0.4 : 0.25, next ? 1.2 : 1.5);
    GR.Save.save();
    renderCarInfo();
  }

  editor.addEventListener('pointerdown', e => {
    e.preventDefault(); GR.Audio.init();
    const cell = cellFromEvent(e);
    if (!cell) return;
    paint = { mode: null, last: cell.c + ',' + cell.r };
    try { editor.setPointerCapture(e.pointerId); } catch (err) { /* ignore */ }
    applyTool(cell, true);
  });
  editor.addEventListener('pointermove', e => {
    const cell = cellFromEvent(e);
    state.hover = cell;
    if (!paint || !cell) return;
    const k = cell.c + ',' + cell.r;
    if (k === paint.last) return;
    paint.last = k;
    applyTool(cell, false);
  });
  const endPaint = () => { paint = null; };
  editor.addEventListener('pointerup', endPaint); editor.addEventListener('pointercancel', endPaint);
  editor.addEventListener('pointerleave', () => { state.hover = null; });

  $('#toolErase').addEventListener('click', () => { GR.Audio.click(); state.tool = state.tool === 'erase' ? state.lastTool || 'estrutura:madeira' : (state.lastTool = state.tool, 'erase'); renderGarage(); });
  $('#toolClear').addEventListener('click', () => {
    GR.Audio.click();
    const car = save.car;
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) car.cells[r][c] = null;
    GR.Save.save(); renderCarInfo(); toast('Grade limpa. Comece pelo banco do piloto!');
  });
  $('#goRace').addEventListener('click', () => { GR.Audio.click(); if (checkCar()) show('levels'); });

  function checkCar() {
    const v = GR.validateCar(save.car);
    if (!v.ok) { GR.Audio.init(); GR.Audio.error(); toast(v.erros[0]); return false; }
    return true;
  }

  // dicas sobre o equilíbrio do carro
  function balanceTips(car, st) {
    const tips = [];
    const ws = [];
    for (let r = 0; r < car.rows; r++) for (let c = 0; c < car.cols; c++) { const cp = GR.cellPart(car.cells[r][c]); if (cp && cp.cat === 'rodas') ws.push(GR.cellPos(car, c, r)); }
    if (ws.length >= 2) {
      const minX = Math.min(...ws.map(w => w.x)), maxX = Math.max(...ws.map(w => w.x));
      const axle = ws.reduce((a, w) => a + w.y, 0) / ws.length;
      const base = Math.max(0.5, maxX - minX);
      if (st.com.y - axle > base * 0.55) tips.push('⚠ Centro de gravidade alto: risco de capotar.');
      if (st.com.x > maxX) tips.push('⚠ Peso na frente das rodas: vai embicar.');
      else if (st.com.x < minX) tips.push('⚠ Peso atrás das rodas: vai empinar.');
    }
    if (st.nMotor && st.powerToWeight < 8) tips.push('⚠ Motor fraco para tanto peso: vai sofrer nas subidas.');
    if (st.canFly) tips.push('✈ Foguete + asas: o botão VOAR está liberado!');
    else if (st.lift) tips.push('💡 Asa sozinha só plana. Junte um foguete para VOAR.');
    if (st.jump) tips.push('⬆ Mola instalada: botão PULAR liberado.');
    return tips;
  }

  function renderCarInfo() {
    const car = save.car, st = GR.computeStats(car), v = GR.validateCar(car);
    const items = [
      ['Peso', st.kg + ' kg'], ['Potência', Math.round(st.power) + ' cv'], ['Vel. máx', st.topSpeedKmh + ' km/h'],
      ['Força/peso', st.mass ? (st.power / st.kg * 100).toFixed(1) : '0'], ['Proteção', Math.round(st.prot * 100) + '%'], ['Resistência', st.totalHp + ' HP']
    ];
    const su = GR.suspensionEstimate && GR.suspensionEstimate(car, st);
    {
      let gs = 0, gn = 0;
      for (const row of car.cells) for (const code of row) { const cp = GR.cellPart(code); if (cp && GR.gambOf) { gs += GR.gambOf(cp.cat, cp.part); gn++; } }
      if (gn) items.push(['Firmeza', Math.round((1 - gs / gn) * 100) + '%']);
    }
    if (su) items.push(['Peso nas rodas', 'frente ' + su.front + '% · trás ' + su.rear + '%'], ['Suspensão', su.bottom ? 'no batente!' : 'afunda ' + su.sagCm + ' cm']);
    const msgs = v.erros.map(e => `<div class="err">✖ ${e}</div>`).concat(balanceTips(car, st).map(t => `<div class="tip">${t}</div>`));
    if (v.ok && !msgs.length) msgs.push('<div class="ok">✔ Carro pronto pra correr!</div>');
    $('#carInfo').innerHTML = `<div class="ci-stats">${items.map(i => `<span>${i[0]} <b>${i[1]}</b></span>`).join('')}</div>${msgs.join('')}`;
    // versão curta para o modo montar (uma linha de números + a mensagem mais importante)
    const curto = [st.kg + ' kg', Math.round(st.power) + ' cv', st.topSpeedKmh + ' km/h', '🛡 ' + Math.round(st.prot * 100) + '%'];
    $('#buildInfo').innerHTML = `<div class="bi-stats">${curto.map(t => '<b>' + t + '</b>').join(' · ')}</div>${msgs[0] || ''}`;
  }

  // nomes curtos para a paleta
  const SHORT = { madeira: 'Madeira', ferro: 'Ferro', aco: 'Aço', 'blindado|estrutura': 'Blindado', 'blindado|vidro': 'V. Blindado',
    filme: 'Filme', box: 'Box', acrilico: 'Acrílico', temperado: 'Temperado',
    liquidificador: 'Liquidif.', cortador: 'Cortador', 'fusca|motor': 'Fusca', opala: 'Opala', v8: 'V8', jato: 'Turbina',
    carrinho: 'Carrinho', careca: 'Careca', pneufusca: 'Fusca', offroad: 'Off-road', trator: 'Trator', monstro: 'Monstro',
    mola: 'Mola', molao: 'Molão', rojao: 'Rojão', foguete: 'Foguete', asalona: 'Asa lona', asaalu: 'Asa alum.',
    ferrugem: 'Ferrugem', silvertape: 'Silver Tape', spray: 'Spray', chamas: 'Chamas', camuflado: 'Camuflado', cromado: 'Cromado', arcoiris: 'Arco-íris' };

  // nome curto automático: tira o "Tábua de", "Motor de", "Pneu de"... e fica com o essencial
  function shortName(n) {
    const t = n.replace(/^(Tábua|Chapa|Placa|Motor|Pneu|Roda|Rodinha|Vidro|Porta|Bloco|Viga|Parede|Lateral|Manta|Pedaço|Caixa|Grade|Cano|Mola|Lona|Garrafa|Asa|Tanque|Galão|Turbina|Elétrico|Compressor|Máquina|Roda de|Pintura)( Dianteiro)? (de |do |da |a )?/i, '');
    const w = t.split(' ').slice(0, 2).join(' ');
    return w.length > 12 ? w.split(' ')[0] : w;
  }

  // paleta do modo montar: só as peças que você tem, com ícones grandes
  const PAL_TABS = [['estrutura', '🧱'], ['rodas', '🛞'], ['motor', '⚙️'], ['vidro', '🪟'], ['acessorios', '🚀'], ['design', '🎨']];
  function renderPalette() {
    const tab = state.palTab || 'estrutura';
    $('#palTabs').innerHTML = PAL_TABS.map(([k, ic]) => `<div class="pal-tab ${k === tab ? 'active' : ''}" data-pal="${k}">${ic}</div>`).join('');
    $$('#palTabs .pal-tab').forEach(t => t.addEventListener('click', () => { GR.Audio.click(); state.palTab = t.dataset.pal; renderPalette(); }));
    const items = GR.PARTS[tab].filter(p => owned(tab, p.id)).sort((a, b) => a.price - b.price).map(p => ({ c: tab, p }));
    if (tab === 'estrutura') items.unshift({ c: 'piloto', p: GR.PILOTO });
    const html = items.map(({ c, p }) => {
      const code = c === 'piloto' ? 'piloto' : c + ':' + p.id;
      const on = c === 'design' ? save.car.design === p.id : state.tool === code;
      const icon = c === 'design' ? 'estrutura:ferro' : iconFor(c, p);
      const nome = c === 'piloto' ? 'Piloto' : (SHORT[p.id + '|' + c] || SHORT[p.id] || shortName(p.name));
      return `<div class="pal-item ${on ? 'on' : ''}" data-code="${code}"><canvas class="pixel" data-icon="${icon}" data-design="${c === 'design' ? p.id : ''}"></canvas><span>${nome}</span></div>`;
    }).join('');
    $('#palItems').innerHTML = html || '<div class="pal-empty">Nenhuma peça desta categoria ainda. Compre na 🛒 Loja.</div>';
    $$('#palItems canvas[data-icon]').forEach(cv => drawIcon(cv, cv.dataset.icon, cv.dataset.design || null));
    $$('#palItems .pal-item').forEach(el => el.addEventListener('click', () => {
      GR.Audio.click();
      const code = el.dataset.code;
      if (code.indexOf('design:') === 0) { save.car.design = code.slice(7); GR.Save.save(); }
      else state.tool = code;
      renderPalette(); renderCarInfo();
      $('#toolErase').classList.toggle('active', state.tool === 'erase');
    }));
  }

  function setGarageMode(m) {
    state.gmode = m;
    $('#buildMode').classList.toggle('on', m !== 'shop');
    $('#shopMode').classList.toggle('on', m === 'shop');
    $('#modeBuild').classList.toggle('on', m !== 'shop');
    $('#modeShop').classList.toggle('on', m === 'shop');
    renderGarage();
  }
  $('#modeBuild').addEventListener('click', () => { GR.Audio.click(); setGarageMode('build'); });
  $('#modeShop').addEventListener('click', () => { GR.Audio.click(); setGarageMode('shop'); });

  function iconFor(cat, p) {
    if (cat === 'piloto') return 'piloto';
    if (cat === 'rodas') return 'rodas:' + p.id;
    if (cat === 'design') return 'estrutura:ferro';
    if (cat === 'garagem') return null;
    return cat + ':' + p.id;
  }
  function drawIcon(cv, code, designId) {
    const ctx = cv.getContext('2d');
    cv.width = 16; cv.height = 16; ctx.imageSmoothingEnabled = false;
    if (!code) return;
    const cp = GR.cellPart(code);
    if (!cp) return;
    if (cp.cat === 'rodas') {
      const img = P.wheelSprite(cp.part.id, Math.min(cp.part.radius, 0.3), 0);
      ctx.drawImage(img, Math.round(8 - img.width / 2), Math.round(8 - img.height / 2));
    } else {
      const d = GR.getPart('design', designId || save.car.design);
      ctx.drawImage(P.blockSprite(code, d, 1, 1, 0), 2, 2);
    }
  }

  function partLines(cat, p) {
    switch (cat) {
      case 'estrutura': case 'vidro': return [['Peso', kg(p.mass) + ' kg'], ['Resist.', p.hp + ' HP'], ['Prot.', Math.round(p.prot * 100) + '%']];
      case 'acessorios': {
        const fx = p.jump ? ['Pulo', p.jump + ' m/s'] : p.thrust ? ['Empurrão', p.thrust] : p.lift ? ['Sustentação', p.lift]
          : p.fuelExtra ? ['Combustível', '+' + p.fuelExtra + ' s'] : p.stab ? ['Estabilidade', '+' + Math.round(p.stab * 100) + '%']
          : p.magnet ? ['Ímã', p.magnet + ' m'] : p.boost ? ['Potência', '+' + Math.round(p.boost * 100) + '%']
          : p.airbag ? ['Piloto', '-' + Math.round(p.airbag * 100) + '% dano'] : ['Efeito', 'peso extra'];
        return [fx, p.fuel ? ['Combustível', p.fuel + ' s'] : null, ['Peso', kg(p.mass) + ' kg'], ['Resist.', p.hp + ' HP']].filter(Boolean);
      }
      case 'motor': return [['Potência', p.torque + ' cv'], ['Giro', fmt(p.speed * 100) + ' rpm'], ['Peso', kg(p.mass) + ' kg'], ['Resist.', p.hp + ' HP']];
      case 'rodas': return [['Tamanho', (p.radius * 2).toFixed(2) + ' m'], ['Aderência', p.grip.toFixed(2)], ['Peso', kg(p.mass) + ' kg'], ['Resist.', p.hp + ' HP']];
      case 'design': {
        const o = [];
        if (p.prot) o.push(['Proteção', '+' + Math.round(p.prot * 100) + '%']);
        if (p.power) o.push(['Potência', '+' + Math.round(p.power * 100) + '%']);
        if (p.coins) o.push(['Moedas', '+' + Math.round(p.coins * 100) + '%']);
        if (p.grip) o.push(['Aderência', '+' + Math.round(p.grip * 100) + '%']);
        return o.length ? o : [['Bônus', 'nenhum']];
      }
      case 'garagem': return [['Grade', p.cols + ' x ' + p.rows]];
    }
    return [];
  }

  function renderTabs() {
    $('#tabs').innerHTML = GR.CATEGORIES.map(c =>
      `<div class="tab ${c.key === state.tab ? 'active' : ''}" data-tab="${c.key}"><span class="ti">${c.icon}</span>${c.label}<small class="tcount">${(save.owned[c.key] || []).length}/${GR.PARTS[c.key].length}</small></div>`).join('');
    $$('#tabs .tab').forEach(t => t.addEventListener('click', () => { GR.Audio.click(); state.tab = t.dataset.tab; renderGarage(); }));
  }

  function renderParts() {
    const cat = state.tab;
    let list = GR.PARTS[cat].slice().sort((a, b) => a.price - b.price).map(p => ({ cat, p }));
    if (cat === 'estrutura') list.unshift({ cat: 'piloto', p: Object.assign({ desc: 'Obrigatório. Só cabe um. Proteja bem: se ele cair, acabou!', price: 0 }, GR.PILOTO) });
    $('#partList').innerHTML = list.map(({ cat: c, p }) => {
      const code = c === 'piloto' ? 'piloto' : c + ':' + p.id;
      const isOwned = c === 'piloto' || owned(c, p.id);
      let selected = false, act;
      if (c === 'design') selected = save.car.design === p.id;
      else if (c === 'garagem') selected = save.garage === p.id;
      else selected = state.tool === code;
      const usar = c === 'design' ? 'Pintar' : c === 'garagem' ? 'Usar' : 'Usar';
      if (selected) act = `<span class="tag">✔ ${c === 'design' ? 'PINTADO' : c === 'garagem' ? 'EM USO' : 'NA MÃO'}</span>`;
      else if (isOwned) act = `<button class="btn" data-use="${code}">${usar}</button>`;
      else act = `<button class="btn primary" data-buy="${c}:${p.id}" ${save.coins < p.price ? 'disabled' : ''}><span class="coin-ico sm"></span> ${fmt(p.price)}</button>` +
        (save.coins < p.price ? `<span class="lock-note">faltam ${fmt(p.price - save.coins)}</span>` : '');
      const lines = (c === 'piloto' ? [['Peso', kg(p.mass) + ' kg'], ['Resist.', p.hp + ' HP']] : partLines(c, p)).map(l => `<span>${l[0]}: <b>${l[1]}</b></span>`).join('');
      const icon = c === 'garagem' ? `<div class="gicon">${p.cols}×${p.rows}</div>` : `<canvas class="picon pixel" data-icon="${c === 'design' ? 'estrutura:ferro' : iconFor(c, p) || code}" data-design="${c === 'design' ? p.id : ''}"></canvas>`;
      return `<div class="part ${selected ? 'equipped' : ''}">${icon}<div class="pinfo"><div class="pname">${p.name}</div><div class="pdesc">${p.desc}</div><div class="pstats">${lines}</div></div><div class="pact">${act}</div></div>`;
    }).join('');
    $$('#partList canvas[data-icon]').forEach(cv => drawIcon(cv, cv.dataset.icon, cv.dataset.design || null));
    $$('#partList [data-use]').forEach(b => b.addEventListener('click', () => {
      GR.Audio.click();
      const code = b.dataset.use, i = code.indexOf(':');
      const c = i < 0 ? code : code.slice(0, i), id = code.slice(i + 1);
      if (c === 'design') { save.car.design = id; GR.Save.save(); }
      else if (c === 'garagem') { useGarage(id); }
      else {
        // usar uma peça na loja: volta para o modo montar já com ela na mão
        state.tool = code; state.palTab = c === 'piloto' ? 'estrutura' : c;
        toast('Toque na grade para colocar. Toque de novo para tirar.');
        setGarageMode('build');
        return;
      }
      renderGarage();
    }));
    $$('#partList [data-buy]').forEach(b => b.addEventListener('click', () => {
      const [c, id] = b.dataset.buy.split(':');
      const p = GR.getPart(c, id);
      if (save.coins < p.price) return;
      save.coins -= p.price; save.owned[c].push(p.id);
      if (c === 'design') save.car.design = p.id;
      else if (c === 'garagem') useGarage(p.id);
      else state.tool = c + ':' + p.id;
      GR.Save.save();
      GR.Audio.init(); GR.Audio.buy(); toast('Comprou: ' + p.name + '!');
      renderGarage(); updateCoins();
    }));
  }

  function useGarage(id) {
    const g = GR.getPart('garagem', id);
    save.garage = id;
    save.car = GR.resizeCar(save.car, g.cols, g.rows);
    GR.Save.save();
  }

  function renderGarage() {
    if (!state.gmode) { state.gmode = 'build'; $('#buildMode').classList.add('on'); $('#modeBuild').classList.add('on'); }
    renderCarInfo(); updateCoins();
    if (state.gmode === 'shop') { renderTabs(); renderParts(); } else renderPalette();
    $('#toolErase').classList.toggle('active', state.tool === 'erase');
  }

  // ---------------- mapa das fases ----------------
  const MAP_H = 216;
  let mapCache = null;     // desenho fixo do mapa
  // o mapa mostra uma região (20 fases) por vez
  function mapLayout(region) {
    const nodes = [];
    let x = 40;
    GR.LEVELS.forEach((lv, i) => {
      if (lv.region !== region) return;
      const k = nodes.length;
      const y = Math.round(MAP_H * 0.5 + Math.sin(k * 0.95) * 46 + Math.sin(k * 0.37) * 14);
      nodes.push({ i, lv, x, y });
      x += 42;
    });
    return { nodes, region, W: x + 10 };
  }
  let MAP = mapLayout(0);

  function starsOf(id) { return (save.stars && save.stars[id]) || (save.completed[id] ? 1 : 0); }

  function buildMapCache() {
    const W = MAP.W, H = MAP_H;
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    // fundo: cenário da região
    const reg = GR.REGIONS[MAP.region];
    const L = P.sceneLayers(reg.scene, reg.theme, H);
    x.drawImage(L.sky, 0, 0, W, H);
    for (let xx = 0; xx < W; xx += P.TW) { x.drawImage(L.far, xx, -40); x.drawImage(L.mid, xx, -30); }
    const tile = P.groundTile(reg.scene, reg.theme);
    for (let xx = 0; xx < W; xx += 16) for (let yy = H - 34; yy < H; yy += 16) x.drawImage(tile, xx, yy);
    x.fillStyle = reg.theme.top; x.fillRect(0, H - 34, W, 3);
    // estrada ligando as fases
    for (let i = 0; i < MAP.nodes.length - 1; i++) {
      const a = MAP.nodes[i], b = MAP.nodes[i + 1];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2);
      for (let k = 0; k <= n; k++) {
        const px = Math.round(a.x + (b.x - a.x) * k / n), py = Math.round(a.y + (b.y - a.y) * k / n);
        x.fillStyle = '#3a2a1c'; x.fillRect(px - 4, py - 4, 8, 8);
      }
      for (let k = 0; k <= n; k++) {
        const px = Math.round(a.x + (b.x - a.x) * k / n), py = Math.round(a.y + (b.y - a.y) * k / n);
        x.fillStyle = '#c8a46a'; x.fillRect(px - 3, py - 3, 6, 6);
        if (k % 4 === 0) { x.fillStyle = '#e8d39a'; x.fillRect(px - 1, py - 1, 2, 2); }
      }
    }
    mapCache = cv;
  }

  function drawMap(t) {
    const cv = $('#mapCv');
    if (!mapCache) buildMapCache();
    if (cv.width !== MAP.W) { cv.width = MAP.W; cv.height = MAP_H; }
    const wrap = $('#mapWrap');
    const h = wrap.clientHeight;
    cv.style.height = h + 'px'; cv.style.width = Math.round(MAP.W * h / MAP_H) + 'px';
    const x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
    x.drawImage(mapCache, 0, 0);
    for (const nd of MAP.nodes) {
      const id = nd.lv.id, locked = id > save.unlocked, st = starsOf(id), sel = state.mapSel === nd.i;
      const cur = id === save.unlocked && !save.completed[id];
      const r = 8, yb = nd.y + (cur ? Math.round(Math.sin(t * 6) * 2) : 0);
      x.fillStyle = '#1c1712';
      x.fillRect(nd.x - r - 1, yb - r + 1, (r + 1) * 2, (r - 1) * 2); x.fillRect(nd.x - r + 1, yb - r - 1, (r - 1) * 2, (r + 1) * 2);
      x.fillStyle = locked ? '#5d6275' : st > 0 ? '#38b764' : '#ef7d57';
      x.fillRect(nd.x - r, yb - r + 2, r * 2, (r - 2) * 2); x.fillRect(nd.x - r + 2, yb - r, (r - 2) * 2, r * 2);
      x.fillStyle = 'rgba(255,255,255,0.3)'; x.fillRect(nd.x - r + 2, yb - r + 1, (r - 2) * 2, 2);
      if (sel) { x.fillStyle = '#ffcd38'; for (const [dx, dy] of [[-r - 3, -r - 3], [r, -r - 3], [-r - 3, r], [r, r]]) x.fillRect(nd.x + dx, yb + dy, 3, 3); }
      if (id === GR.LEVELS.length) { x.fillStyle = '#d62c1a'; x.fillRect(nd.x - r, yb - r + 2, r * 2, (r - 2) * 2); x.fillRect(nd.x - r + 2, yb - r, (r - 2) * 2, r * 2); }
      GR.drawPixelText(x, locked ? '?' : String(id), nd.x, yb - 2, '#ffffff', 1, 'center');
      for (let k = 0; k < 3; k++) { x.fillStyle = k < st ? '#ffcd38' : 'rgba(0,0,0,0.45)'; x.fillRect(nd.x - 7 + k * 5, yb + r + 3, 3, 3); }
      if (cur) { // carrinho em cima da fase atual
        x.fillStyle = '#1c1712'; x.fillRect(nd.x - 5, yb - r - 9, 10, 5); x.fillStyle = '#ef7d57'; x.fillRect(nd.x - 4, yb - r - 8, 8, 3);
        x.fillStyle = '#1c1712'; x.fillRect(nd.x - 4, yb - r - 4, 3, 3); x.fillRect(nd.x + 1, yb - r - 4, 3, 3);
      }
    }
  }

  function selectLevel(i) {
    state.mapSel = i;
    const lv = GR.LEVELS[i], locked = lv.id > save.unlocked, st = starsOf(lv.id);
    const novos = (lv.novos || []).filter(id => lv.id > 1 || true).map(id => GR.OBSTACLES[id]);
    const stars = [0, 1, 2].map(k => `<span class="${k < st ? '' : 'off'}">★</span>`).join('');
    const novoTxt = novos.length && lv.id > 1 ? `<div class="lp-new">Novo: ${novos.map(o => '<b>' + o.name + '</b> — ' + o.desc).join(' · ')}</div>` : '';
    $('#lvPanel').innerHTML = `<div class="lp-stars">${stars}</div>
      <div class="lp-info"><div class="lp-name">Fase ${lv.id} · ${lv.name}</div>
      <div class="lp-meta"><span>${lv.length} m</span><span>🏆 ${fmt(lv.reward)}</span><span>${Object.keys(lv.types).length + Object.keys(lv.airTypes || {}).length} tipos de obstáculo</span>${lv.gravity > -10 ? '<span>🌙 gravidade ' + Math.round(-lv.gravity * 10) + '%</span>' : ''}</div>${lv.wall ? '<div class="lp-new"><b>A última fase.</b> Dizem que ninguém nunca chegou do outro lado...</div>' : ''}${novoTxt}</div>
      <button class="btn primary big" id="lvGo" ${locked ? 'disabled' : ''}>${locked ? '🔒 BLOQUEADA' : '▶ CORRER'}</button>`;
    $('#lvGo').addEventListener('click', () => {
      GR.Audio.init();
      if (locked) { GR.Audio.error(); return; }
      if (!checkCar()) return;
      GR.Audio.click(); startRace(i);
    });
  }

  function renderLevels(keepRegion) {
    mapCache = null;
    let total = 0; for (const lv of GR.LEVELS) total += starsOf(lv.id);
    $('#starsTotal').textContent = '★ ' + total + ' / ' + GR.LEVELS.length * 3;
    const cur = Math.min(GR.LEVELS.length - 1, save.unlocked - 1);
    if (!keepRegion) selectLevel(state.mapSel !== undefined && GR.LEVELS[state.mapSel].id <= save.unlocked ? state.mapSel : cur);
    const region = GR.LEVELS[state.mapSel].region;
    if (MAP.region !== region) MAP = mapLayout(region);
    const reg = GR.REGIONS[region], first = region * GR.PER_REGION + 1;
    $('#mapTitle').innerHTML = reg.name + '<small>Região ' + (region + 1) + ' de ' + GR.REGIONS.length + ' · fases ' + first + '–' + (first + GR.PER_REGION - 1) + '</small>';
    $('#mapPrev').disabled = region === 0; $('#mapNext').disabled = region === GR.REGIONS.length - 1;
    requestAnimationFrame(() => {
      drawMap(0);
      const nd = MAP.nodes.find(n => n.i === state.mapSel) || MAP.nodes[0], wrap = $('#mapWrap');
      const sc = wrap.clientHeight / MAP_H;
      wrap.scrollLeft = Math.max(0, nd.x * sc - wrap.clientWidth / 2);
    });
  }

  function goRegion(dir) {
    const r = GR.LEVELS[state.mapSel].region + dir;
    if (r < 0 || r >= GR.REGIONS.length) return;
    GR.Audio.click();
    // na região nova, seleciona a fase atual (se estiver nela) ou a primeira
    const cur = Math.min(GR.LEVELS.length - 1, save.unlocked - 1);
    selectLevel(GR.LEVELS[cur].region === r ? cur : r * GR.PER_REGION);
    renderLevels(true);
  }
  $('#mapPrev').addEventListener('click', () => goRegion(-1));
  $('#mapNext').addEventListener('click', () => goRegion(1));

  $('#mapCv').addEventListener('click', e => {
    const cv = $('#mapCv'), r = cv.getBoundingClientRect();
    const mx = (e.clientX - r.left) / r.width * MAP.W, my = (e.clientY - r.top) / r.height * MAP_H;
    let best = null, bd = 16;
    for (const nd of MAP.nodes) { const d = Math.hypot(nd.x - mx, nd.y - my); if (d < bd) { bd = d; best = nd; } }
    if (best) { GR.Audio.init(); GR.Audio.click(); selectLevel(best.i); }
  });

  // ---------------- corrida ----------------
  GR._dbg = { start: (i) => startRace(i), race: () => state.race, renderer: () => renderer };
  function startRace(idx) {
    state.levelIdx = idx;
    state.race = new GR.Race(GR.LEVELS[idx], JSON.parse(JSON.stringify(save.car)));
    state.paused = false; state.endShown = false; state.endTimer = 0;
    $('#pause').classList.remove('active'); $('#result').classList.remove('active');
    pickRenderer();
    show('hud');
    try { renderer.resize(); renderer.reset(state.race); }
    catch (e) { // falhou no 3D: segue a corrida em pixel art
      console.warn('3D falhou, usando pixel art', e);
      if (renderer === renderer2d) throw e;
      save.gfx = '2d'; GR.Save.save(); updateGfxBtn(); renderer = renderer2d; showCanvas(true);
      renderer.resize(); renderer.reset(state.race);
    }
    GR.Audio.init(); GR.Audio.resume(); GR.Audio.startEngine();
    GR.Audio.raceMusic(GR.LEVELS[idx].id);
    $('#hudCoins').textContent = '0';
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
    GR.drawCarMini($('#miniCar'), race);
    const ab = race.abil || {};
    $('#jumpBtn').classList.toggle('show', !!ab.jump);
    const tb = $('#turboBtn');
    tb.classList.toggle('show', !!ab.thrust);
    tb.classList.toggle('fly', !!ab.canFly);
    $('#turboLbl').textContent = ab.canFly ? '✈ VOAR' : '🔥 TURBO';
    if (ab.fuel) $('#fuelBar').style.width = Math.round(race.fuel / ab.fuel * 100) + '%';
    // no voo, a barra mostra quanto tempo de voo ainda resta
    const voando = ab.canFly && (race.flyT || 0) > 0;
    if (voando) $('#fuelBar').style.width = Math.round(Math.max(0, 1 - race.flyT / GR.TUNE.maxFly) * 100) + '%';
    $('#fuelBar').style.background = voando ? '#73eff7' : '#ffcd38';
    const integ = race.integrity;
    const bar = $('#integBar');
    bar.style.width = (integ * 100).toFixed(1) + '%';
    bar.style.background = integ > 0.6 ? '#4cc26b' : integ > 0.3 ? '#ffc527' : '#e04434';
    $('#integTxt').textContent = Math.round(integ * 100) + '%';
    const p = race.progress;
    $('#progFill').style.width = (p * 100).toFixed(1) + '%';
    $('#progCar').style.left = (p * 100).toFixed(1) + '%';
    $('#progText').textContent = Math.round(race.maxX) + ' / ' + race.level.finishX + ' m';
    $('#hudCoins').textContent = fmt(race.earnedCoins());
    if (race.state === 'running') {
      const pil = race.pilot;
      if (race.flipT > 0.6) setWarn('CAPOTANDO! ' + Math.max(0, Math.ceil(GR.TUNE.flipTime - race.flipT)));
      else if (pil && pil.hp / pil.maxHp < 0.35) setWarn('PILOTO EM PERIGO!');
      else if (race.engines.some(e => e.hp / e.maxHp < 0.25)) setWarn('MOTOR FUMEGANDO!');
      else if (integ < 0.3) setWarn('CARRO SE DESMANCHANDO!');
      else if (race.blocks.some(b => b.alive && b.attached && b.loose > 0.9)) {
        const b = race.blocks.find(b => b.alive && b.attached && b.loose > 0.9);
        setWarn('PEÇA SOLTANDO: ' + ({ estrutura: 'ESTRUTURA', motor: 'MOTOR', vidro: 'VIDRO', acessorios: 'ACESSÓRIO' }[b.cat] || 'PEÇA') + '!');
      }
      else setWarn('');
    } else setWarn('');
  }

  function finishRace(race) {
    GR.Audio.stopEngine();
    const lv = GR.LEVELS[state.levelIdx];
    const won = race.state === 'won';
    const coinsRun = race.earnedCoins();
    const distBonus = Math.round(race.maxX * 0.6);
    let reward = 0, firstTime = false;
    if (won) {
      firstTime = !save.completed[lv.id];
      reward = firstTime ? lv.reward : Math.round(lv.reward * 0.3);
      save.completed[lv.id] = true;
      if (state.levelIdx + 2 > save.unlocked) save.unlocked = Math.min(GR.LEVELS.length, state.levelIdx + 2);
    }
    let estrelas = 0;
    if (won) {
      estrelas = 1;
      if (race.coins >= race.level.coins.length * 0.6) estrelas++;
      if (race.integrity >= 0.6) estrelas++;
      save.stars = save.stars || {};
      save.stars[lv.id] = Math.max(save.stars[lv.id] || 0, estrelas);
    }
    const total = coinsRun + distBonus + reward;
    save.coins += total;
    save.best[lv.id] = Math.max(save.best[lv.id] || 0, won ? 1 : race.progress);
    GR.Save.save();

    const perdidas = race.blocks.filter(b => !b.alive || !b.attached).length + race.wheels.filter(w => !w.alive || !w.attached).length;
    const panel = $('#result .panel');
    panel.classList.toggle('win', won); panel.classList.toggle('lose', !won);
    $('#resTitle').textContent = won ? '🏁 Chegou! ' + '★'.repeat(estrelas) + '☆'.repeat(3 - estrelas) : '💥 Quebrou!';
    $('#resReason').textContent = won ? (firstTime ? 'Primeira vitória nesta pista! A gambiarra venceu!' : 'Mais uma vez, a gambiarra venceu!') : race.reason;
    const rows = [
      ['Distância', Math.round(race.maxX) + ' m (' + Math.round(race.progress * 100) + '%)'],
      ['Moedas coletadas', '+' + fmt(coinsRun)],
      ['Bônus de distância', '+' + fmt(distBonus)]
    ];
    if (won) rows.push([firstTime ? 'Prêmio da pista' : 'Prêmio (repetição)', '+' + fmt(reward)]);
    if (won) rows.push(['Estrelas', (estrelas >= 1 ? '★ chegou ' : '') + (race.coins >= race.level.coins.length * 0.6 ? '★ moedas ' : '☆ moedas ') + (race.integrity >= 0.6 ? '★ inteiro' : '☆ inteiro'), 'small']);
    rows.push(['Estado do carro', Math.round(race.integrity * 100) + '% inteiro · ' + perdidas + ' peça(s) perdida(s)', 'small']);
    $('#resRows').innerHTML = rows.map(r => `<div class="res-row ${r[2] || ''}"><span>${r[0]}</span><span>${r[1]}</span></div>`).join('') +
      `<div class="res-row total"><span>Total ganho</span><span>+${fmt(total)}</span></div>`;
    $('#resNext').style.display = won && state.levelIdx + 1 < GR.LEVELS.length ? '' : 'none';
    state.mapSel = Math.min(GR.LEVELS.length - 1, won ? state.levelIdx + 1 : state.levelIdx);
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
    if (r && r.state === 'running') r._end('lost', 'Você desistiu. O guincho já está a caminho.');
    pause(false);
  });

  function pause(on) {
    if (!state.race || state.race.state !== 'running') { if (!on) $('#pause').classList.remove('active'); state.paused = false; return; }
    state.paused = on;
    $('#pause').classList.toggle('active', on);
    if (on) GR.Audio.updateEngine(0, 0);
  }

  // ---------------- controles ----------------
  const input = { gas: false, brake: false, keyGas: false, keyBrake: false, jump: false, turbo: false, keyJump: false, keyTurbo: false };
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
  bindPedal($('#jumpBtn'), 'jump');
  bindPedal($('#turboBtn'), 'turbo');
  window.addEventListener('keydown', e => {
    if (e.repeat) return;
    if (['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW'].includes(e.code)) input.keyGas = true;
    if (['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS'].includes(e.code)) input.keyBrake = true;
    if (e.code === 'Space') input.keyJump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyT') input.keyTurbo = true;
    if (e.code === 'Escape' || e.code === 'KeyP') { if (state.screen === 'hud') pause(!state.paused); }
    GR.Audio.init();
  });
  window.addEventListener('keyup', e => {
    if (['ArrowRight', 'KeyD', 'ArrowUp', 'KeyW'].includes(e.code)) input.keyGas = false;
    if (['ArrowLeft', 'KeyA', 'ArrowDown', 'KeyS'].includes(e.code)) input.keyBrake = false;
    if (e.code === 'Space') input.keyJump = false;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyT') input.keyTurbo = false;
  });
  window.addEventListener('resize', () => { renderer2d.resize(); if (renderer3d) renderer3d.resize(); });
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

  // ---------------- loop ----------------
  const DT = 1 / 60;
  let acc = 0, last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    if (GR._dbg.hold) return; // usado só nos testes automáticos
    let dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const t = now / 1000;
    if (state.screen === 'menu') {
      drawMenuBg(t);
      GR.drawCarGrid($('#menuCar'), save.car, { pad: 10, spin: -t * 6 });
    }
    if (state.screen === 'garage') {
      if (state.gmode === 'shop') GR.drawCarGrid($('#shopCar'), save.car, { pad: 10, com: true });
      else GR.drawCarGrid(editor, save.car, { grid: true, com: true, hover: state.hover, pad: EDITOR_PAD });
    }
    if (state.screen === 'levels') drawMap(t);
    const race = state.race;
    if (state.screen !== 'hud' || !race) return;
    if (state.paused) dt = 0;
    race.setInput(input.gas || input.keyGas, input.brake || input.keyBrake, input.jump || input.keyJump, input.turbo || input.keyTurbo);
    acc += dt;
    let steps = 0;
    while (acc >= DT && steps < 5) {
      race.step(DT); acc -= DT; steps++;
      if (race.events.length) {
        const evs = race.events.splice(0);
        renderer.handleEvents(race, evs);
        for (const e of evs) {
          if (e.type === 'hit') { if (e.part === 'vidro') GR.Audio.glass(); else GR.Audio.crash(Math.min(1, e.dmg / 40)); if (navigator.vibrate) navigator.vibrate(Math.min(80, 10 + e.dmg * 2)); }
          else if (e.type === 'broken') { if (e.part === 'vidro') GR.Audio.glass(); else GR.Audio.smash(e.part === 'estrutura' ? 'caixa' : 'tambor'); }
          else if (e.type === 'smash') GR.Audio.smash(e.obstacle);
          else if (e.type === 'explode') { GR.Audio.boom(); if (navigator.vibrate) navigator.vibrate(150); }
          else if (e.type === 'fire') GR.Audio.fire();
          else if (e.type === 'fell') { GR.Audio.smash('tambor'); if (navigator.vibrate) navigator.vibrate(60); }
          else if (e.type === 'zap') { GR.Audio.zap(); if (navigator.vibrate) navigator.vibrate([40, 30, 40]); }
          else if (e.type === 'feathers') GR.Audio.crash(0.6);
          else if (e.type === 'bounce') GR.Audio.boing();
          else if (e.type === 'jump') GR.Audio.boing(true);
          else if (e.type === 'coin') GR.Audio.coin();
        }
      }
    }
    if (steps === 5) acc = 0;
    try { renderer.draw(race, dt); }
    catch (e) {
      if (renderer === renderer2d) throw e;
      console.warn('3D falhou, usando pixel art', e);
      save.gfx = '2d'; GR.Save.save(); updateGfxBtn(); renderer = renderer2d; showCanvas(true);
      renderer.resize(); renderer.reset(race);
    }
    updateHud(race);
    if (race.state === 'running') {
      const w = race.liveWheels.length ? race.liveWheels[0].body.getAngularVelocity() : 0;
      GR.Audio.updateEngine(Math.min(60, Math.abs(w)), race.input.gas ? 1 : race.input.brake ? 0.5 : 0);
    } else if (!state.endShown) {
      if (race.state === 'lost') GR.Audio.stopEngine();
      state.endTimer += dt;
      if (state.endTimer > (race.state === 'won' ? 1.0 : 1.6)) { state.endShown = true; finishRace(race); }
    }
  }
  requestAnimationFrame(frame);

  try {
    if (window.AndroidApp) {
      const v = $('#version');
      v.innerHTML = 'versão ' + window.AndroidApp.getVersion() + ' · <u>procurar atualização</u>';
      v.style.pointerEvents = 'auto'; v.style.cursor = 'pointer';
      v.addEventListener('click', () => { GR.Audio.click(); try { window.AndroidApp.checkUpdate(); } catch (e) { /* versão antiga */ } });
    }
  } catch (e) { /* navegador */ }

  // o navegador só libera som depois do primeiro toque
  const destravar = () => { GR.Audio.init(); GR.Audio.resume(); if (state.screen !== 'hud') GR.Audio.playMusic('musica_menu'); };
  window.addEventListener('pointerdown', destravar, { once: true });

  show('menu', false);
  if (!save.races) setTimeout(() => $('#help').classList.add('active'), 400);

  GR.state = state; // útil para depuração
})(window);
