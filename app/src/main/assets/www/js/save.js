/* Gambiarra Racing - progresso salvo no aparelho */
(function (G) {
  'use strict';
  const GR = (G.GR = G.GR || {});
  const KEY = 'gambiarra-racing-save-v1';

  function defaults() {
    const owned = {}, equipped = {};
    for (const cat in GR.PARTS) { owned[cat] = [GR.PARTS[cat][0].id]; equipped[cat] = GR.PARTS[cat][0].id; }
    return { coins: 150, owned, equipped, unlocked: 1, best: {}, completed: {}, sound: true, music: true, races: 0 };
  }

  const Save = {
    data: null,
    load() {
      let d = null;
      try { d = JSON.parse(G.localStorage.getItem(KEY)); } catch (e) { d = null; }
      const def = defaults();
      if (!d || typeof d !== 'object') d = def;
      for (const k in def) if (d[k] === undefined) d[k] = def[k];
      for (const cat in GR.PARTS) {
        if (!Array.isArray(d.owned[cat])) d.owned[cat] = def.owned[cat];
        if (!d.equipped[cat] || d.owned[cat].indexOf(d.equipped[cat]) < 0) d.equipped[cat] = d.owned[cat][0];
      }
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
