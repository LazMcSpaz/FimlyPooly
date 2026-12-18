// Root 5, peoples (2026-12-18; weak spots 5.1, 5.2, 5.3).
// 5.1 Each town keeps a mix of peoples (shares that add to 1). A town taken by a house of another people takes in some of its
//     people; a crowded town sends some of its own to its neighbours; marriages across peoples mix a town a little. Claims to a
//     town weigh the mix (sim.js), and a house ruling a town where its own people are few faces unrest.
// 5.2 Newcomers from over the sea (the Last Wave) come when the push abroad meets the pull here: they come early when the island
//     is short of hands after sickness and war, and late when it is crowded and quiet; never more than six years early or ten late.
// 5.3 Each people's values drift a little by quarter of the island: hard years make the young value order more; living beside
//     other peoples makes them easier with outsiders; a long peace softens them towards mercy. New-born people take the drift.
//     Own dice.
(() => {
  let ps = SEED * 4421 + 31; const pr = () => ((ps = (ps * 16807) % 2147483647) / 2147483647);
  const reg = pl => (pl && W.clim && pl.x != null && typeof regionOf === 'function' ? regionOf(pl) : 'all');
  const mixOf = pl => { if (!pl.mix) { const h = pl.holder && W.factions[pl.holder]; const p0 = pl.people || (h && h.people) || 'Roduro'; pl.mix = { [p0]: 1 }; } return pl.mix; };
  const shift = (pl, people, amt) => { const m = mixOf(pl); for (const k of Object.keys(m)) m[k] *= 1 - amt; m[people] = (m[people] || 0) + amt; for (const k of Object.keys(m)) if (m[k] < .01) delete m[k]; };
  EXT.mixOf = mixOf;
  // 5.3 drift: per people and quarter, small offsets to the values new-born people get
  W.drift = W.drift || {};
  EXT.drift = (people, pn, k) => { const d = W.drift[people + '|' + reg(W.places[pn])]; return d ? (d[k] || 0) : 0; };
  // 5.2 arrivals
  const pull = () => { let p = 0; for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year - 5; i--) { const v = W.facts[i].verb; if (v === 'sicknessCame') p += .25; else if (v === 'famine') p += .1; else if (v === 'swordsHired') p += .05; }
    const crowded = Object.values(W.factions).filter(f => !f.gone && f.places.length && f.size >= f.places.reduce((s, n) => s + (W.places[n].base || 0) * 1.2, 0)).length;
    return p - crowded * .05; };
  EXT.arrivalDue = a => { if (a.done) return false; if (W.year < a.year - 6) return false; if (W.year >= a.year + 10) return true;
    const pl = pull(); if (W.year < a.year) return pl > .8 && pr() < .3; if (W.year < a.year + 4) return pl > -.1 || pr() < .25; return pl > -.4 || pr() < .4; };
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    const seen = W.mixSeen = W.mixSeen || {};
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; mixOf(pl); const h = pl.holder && W.factions[pl.holder];
      // conquest brings the conqueror's people in
      if (h && seen[pl.name] && seen[pl.name] !== h.name) { const prev = W.factions[seen[pl.name]]; if (prev && prev.people !== h.people) shift(pl, h.people, .08); }
      if (h) seen[pl.name] = h.name;
      // a crowded town sends people to its neighbours
      if (h && h.size >= h.places.reduce((s, n) => s + (W.places[n].base || 0) * 1.15, 0) && pr() < .3) { const nb = (NEIGHBOURS || []).filter(e => e.includes(pl.name)).map(e => e[0] === pl.name ? e[1] : e[0]).map(n => W.places[n]).filter(o => o && !o.swallowed);
        const to = nb[Math.floor(pr() * nb.length)]; if (to) { const main = Object.entries(mixOf(pl)).sort((a, b) => b[1] - a[1])[0][0]; shift(to, main, .03); } }
      // unrest under a ruler of a small people
      if (h && h.people) { const share = mixOf(pl)[h.people] || 0; if (share < .4) { h.unrest = Math.min(6, (h.unrest || 0) + .4); if (share < .25 && pr() < .02) fact({ verb: 'peoplesUneasy', fac: h.name, place: pl.name, size: 2, people: Object.entries(mixOf(pl)).sort((a, b) => b[1] - a[1])[0][0] }); } }
      const m = mixOf(pl); const n = Object.keys(m).length; if (n >= 2 && !pl.mixedY && Object.values(m).filter(v => v >= .25).length >= 2) { pl.mixedY = W.year; fact({ verb: 'townMixed', place: pl.name, size: 1, peoples: Object.keys(m).filter(k => m[k] >= .25) }); } }
    // marriages across peoples this year mix the town a little
    for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year; i--) { const x = W.facts[i]; if (x.verb !== 'marry' || !x.place || !W.places[x.place]) continue; const a = P(x.actor), b = P(x.target); if (a && b && a.people !== b.people) shift(W.places[x.place], b.people, .004); }
    // 5.3 drift, by people and quarter
    const regs = ['north-west', 'north-east', 'south-west', 'south-east'];
    const peoples = [...new Set(Object.values(W.factions).filter(f => !f.gone && f.people).map(f => f.people))];
    for (const p of peoples) for (const r of regs) { const k = p + '|' + r; const d = W.drift[k] = W.drift[k] || { order: 0, outsiders: 0, mercy: 0 };
      const pls = Object.values(W.places).filter(pl => !pl.swallowed && reg(pl) === r && (mixOf(pl)[p] || 0) > .1); if (!pls.length) continue;
      let hard = 0, war = 0; for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year; i--) { const x = W.facts[i]; if (!pls.some(pl => pl.name === x.place)) continue; if (x.verb === 'famine' || x.verb === 'sicknessCame') hard++; if (x.verb === 'placeTaken' || x.verb === 'siegeFailed') war++; }
      const mixed = pls.reduce((s, pl) => s + (1 - (mixOf(pl)[p] || 0)), 0) / pls.length;
      d.order = Math.max(-.25, Math.min(.25, d.order * .97 + hard * .02));
      d.outsiders = Math.max(-.25, Math.min(.25, d.outsiders * .97 + (mixed - .1) * .02));
      d.mercy = Math.max(-.25, Math.min(.25, d.mercy * .97 + (war ? -.02 * war : .006))); }
  });
})();
