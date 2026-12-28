/* Gambiarra Racing - progresso salvo no aparelho */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const KEY = 'gambiarra-racing-save-v2';
  const OLD_KEY = 'gambiarra-racing-save-v1';

  function defaults() {
    const owned = {};
    for (const cat in GR.PARTS) owned[cat] = cat === 'acessorios' ? [] : [GR.PARTS[cat][0].id];
    return { coins: 150, owned, car: GR.defaultCar(), garage: 'g6x4', unlocked: 1, best: {}, completed: {}, stars: {}, sound: true, music: true, races: 0 };
  }

  // traz o que der da versão antiga (antes da montagem livre)
  function migrate(old, d) {
    if (!old || typeof old !== 'object') return d;
    d.coins = old.coins || d.coins;
    d.unlocked = old.unlocked || 1;
    d.best = old.best || {};
    d.completed = old.completed || {};
    d.sound = old.sound !== false; d.music = old.music !== false;
    d.races = old.races || 0;
    const o = old.owned || {};
    for (const cat of ['motor', 'rodas', 'design']) for (const id of (o[cat] || [])) if (d.owned[cat].indexOf(id) < 0 && GR.PARTS[cat].some(p => p.id === id)) d.owned[cat].push(id);
    for (const id of (o.vidros || [])) if (d.owned.vidro.indexOf(id) < 0 && GR.PARTS.vidro.some(p => p.id === id)) d.owned.vidro.push(id);
    const ch = o.chassi || [];
    const add = (id) => { if (d.owned.estrutura.indexOf(id) < 0) d.owned.estrutura.push(id); };
    if (ch.some(id => id !== 'rolima')) add('ferro');
    if (ch.some(id => ['jipe', 'gaiola', 'blindado'].indexOf(id) >= 0)) add('aco');
    if (ch.indexOf('blindado') >= 0) add('blindado');
    return d;
  }

  const Save = {
    data: null,
    load() {
      let d = null;
      try { d = JSON.parse(G.localStorage.getItem(KEY)); } catch (e) { d = null; }
      const def = defaults();
      if (!d || typeof d !== 'object') {
        let old = null;
        try { old = JSON.parse(G.localStorage.getItem(OLD_KEY)); } catch (e) { old = null; }
        d = migrate(old, def);
      }
      for (const k in def) if (d[k] === undefined) d[k] = def[k];
      for (const cat in GR.PARTS) if (!Array.isArray(d.owned[cat])) d.owned[cat] = def.owned[cat];
      if (!d.car || !Array.isArray(d.car.cells)) d.car = def.car;
      this.data = d;
      return d;
    },
    save() {
      try { G.localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { /* sem armazenamento */ }
    },
    reset() { this.data = defaults(); this.save(); }
  };

  GR.Save = Save;
})(typeof window !== 'undefined' ? window : globalThis);
