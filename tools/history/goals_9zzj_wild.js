// Root 3, the wild (2026-12-18; weak spots 3.1, 3.3, 3.4).
// 3.1 Each quarter of the island has a wild larder: grazers (Brushleapers, Crag grazers, Wallowbacks, Hillbacks) and the
//     predators that eat them (Ridgehounds, Thornstalkers, Mirejaws). Grazers grow on wild ground: ground no town has cleared.
//     Towns hunt them; hard winters thin them. Predators follow the grazers. When the grazers crash and the predators are many,
//     the hungry predators turn on herds and people: that is when beasts come down to the towns (wildPress raises the chance of a
//     beast, wildWeight picks where). A long glut of grazers can raise a great beast too.
// 3.3 The Overgrowth creeps faster over fields nobody works and ground where many died, and slower where herds graze it down
//     and fields are worked (creepMult, read by goals_6_beasts.js).
// 3.4 Beasts from the deep history: a great beast that a town drove off but never killed before year 300 may still be out there,
//     and can come back early in the later history. Own dice.
(() => {
  const { BEASTS: BEASTDEFS } = require('./data');
  let ws = SEED * 6007 + 19; const wr = () => ((ws = (ws * 16807) % 2147483647) / 2147483647);
  const REGS = ['north-west', 'north-east', 'south-west', 'south-east'];
  const reg = pl => (W.clim && typeof regionOf === 'function' ? regionOf(pl) : 'north-west');
  const wildGround = r => Object.values(W.places).filter(pl => reg(pl) === r).reduce((s, pl) => s + (1 - (pl.swallowed ? 0 : (pl.worked == null ? .75 : pl.worked) * (pl.holder ? 1 : .4))) * 10, 0) + 8;
  const larder = () => { if (!W.wild) { W.wild = {}; for (const r of REGS) { const k = wildGround(r); W.wild[r] = { g: k * (.6 + wr() * .3), p: k * .08, hungryY: 0 }; } } return W.wild; };
  // how hungry the predators of a quarter are (0 = fed, 1+ = starving and many)
  const hunger = r => { const L = larder()[r]; if (!L) return 0; return Math.max(0, L.p / Math.max(1, L.g) * 6 - .5); };
  EXT.wildPress = tier => { if (!W.wild) return 1; const h = Math.max(...REGS.map(hunger)); const glut = Math.max(...REGS.map(r => W.wild[r].g / wildGround(r))); return tier === 'great' ? .7 + h * .5 + Math.max(0, glut - 1.1) : .6 + h * .8; };
  EXT.wildWeight = pl => .3 + (W.wild ? hunger(reg(pl)) : 0) + (1 - (pl.worked == null ? .75 : pl.worked)) + Math.min(1, (pl.strain || 0) / 15); // strain draws beasts (goals_9zzq2_magic.js)
  EXT.creepMult = pn => { const pl = W.places[pn]; if (!pl) return 1; const empty = !pl.holder || pl.size <= 0 ? .6 : 0; const worked = pl.worked == null ? .75 : pl.worked;
    const h = pl.herds ? (pl.herds.mossback + pl.herds.tufter) / Math.max(1, (pl.base || pl.size || 1000) / 10) : 0; // grazing per head of people
    let dead = 0; for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year - 3; i--) { const x = W.facts[i]; if (x.place === pn && (x.verb === 'placeTaken' || x.verb === 'siegeFailed')) dead += .2; }
    return Math.max(.6, 1 + empty + Math.min(.6, dead) - (worked - .75) * .4 - Math.min(.15, h * .08)); };
  HOOKS.economy.push(() => {
    if (W.season !== 4) return; const LW = larder();
    for (const r of REGS) { const L = LW[r], k = wildGround(r); const w = W.pw ? Object.values(W.places).filter(pl => reg(pl) === r).map(pl => W.pw[pl.name] || 1) : [1]; const wm = w.reduce((s, v) => s + v, 0) / Math.max(1, w.length);
      const hunters = Object.values(W.places).filter(pl => reg(pl) === r && pl.holder && !pl.swallowed).length;
      const eaten = Math.min(L.g * .3, L.p * .8);
      L.g = Math.max(1, L.g + L.g * .6 * (1 - L.g / k) - eaten - L.g * .004 * hunters - (wm < .85 ? L.g * .2 : 0));
      L.p = Math.max(.5, Math.min(k * .12, L.p + L.p * (eaten / Math.max(.5, L.p * .8) * .25 - .15) - (wm < .85 ? L.p * .1 : 0)));
      const h = hunger(r); if (process.env.DEBUGWILD && W.year % 10 === 0) console.error('WILD', W.year, r, Math.round(L.g), L.p.toFixed(1), Math.round(k), h.toFixed(2));
      if (h > 1 && W.year - L.hungryY >= 5) { L.hungryY = W.year; const pls = Object.values(W.places).filter(pl => reg(pl) === r && pl.holder && !pl.swallowed); const pl = pls.length ? pls[Math.floor(wr() * pls.length)] : null;
        if (pl) { if (EXT.herdTake) EXT.herdTake(pl.name, .08); fact({ verb: 'wildHungry', place: pl.name, region: r, size: 2 }); } }
      if (L.g > k * 1.15 && wr() < .1) fact({ verb: 'wildGlut', place: null, region: r, size: 1 }); }
    // beasts out of the deep history
    if (!W.beastPastDone && typeof BROAD !== 'undefined' && BROAD && BROAD.BEASTPAST && EXT.spawnBeast) { W.beastPastDone = true;
      for (const bp of BROAD.BEASTPAST) { if (bp.slain || !W.places[bp.place] || wr() > .35) continue; const def = (BEASTDEFS.great || []).find(d => d.kind === bp.kind); if (!def) continue;
        const b = EXT.spawnBeast('great', def, bp.place); if (b) { b.pastY = bp.y; fact({ verb: 'beastReturned', place: bp.place, size: 3, beast: bp.kind, y0: bp.y, by: bp.by }); } } }
  });
})();
