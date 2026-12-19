const rnd = HELP.dice(10111, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Customs from the broad history that act in the detailed years (BROAD worlds only).
(function () {
  if (typeof BROAD === 'undefined' || !BROAD) return;
  const facs = () => Object.values(W.factions).filter(f => !f.gone && f.size > 0);
  const has = (f, re) => (BROAD.CUSTOMS[f] || []).find(c => re.test(c));
  const near = (a, b) => EXT.facDist(W.factions[a], W.factions[b]) <= 2;
  const lastWalk = {};
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const f of facs()) {
      // the walking of the bounds: each spring the stones are touched and named, and a moved one is noticed
      if (has(f.name, /walking of the bounds/) && W.year - (lastWalk[f.name] || -99) >= 30 && rnd() < .1) {
        const nb = facs().filter(o => o !== f && near(f.name, o.name) && o.people === 'Roduro'); const o = pick(nb); if (!o) continue; lastWalk[f.name] = W.year;
        const moved = peek(f.name, o.name).griev >= 1.5 && rnd() < .7;
        const x = fact({ verb: 'boundsWalk', fac: f.name, tfac: o.name, byFac: moved ? o.name : null, harmFaction: moved ? f.name : null, size: moved ? 2 : 1, moved, quiet: !moved,
          place: f.places[0] });
        if (moved) { L(f.name, o.name).griev += 1; addWrongDirect(f.name, o.name, 'insult', 2, x.id); }
      }
      // a people sworn never to eat under another's roof will not marry into them or feast with them; the grudge never quite fades
      for (const o of facs()) { if (o === f) continue; const c = has(f.name, new RegExp('will eat under a roof of ' + o.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
        if (c && peek(f.name, o.name).griev < 1) L(f.name, o.name).griev = 1; }
    }
  });
  // strangers wait three days outside a town that keeps that custom: said when refugees come
  EXT.strangersWait = f => has(f, /strangers wait three days/);
})();
