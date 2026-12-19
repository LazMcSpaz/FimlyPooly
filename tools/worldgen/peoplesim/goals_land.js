// Root 1, land (2026-12-18; weak spots 1.1, 1.2, 1.3).
// 1.1 Fields and soil: each town has worked fields (how much of its good ground is cleared and ploughed, 0 to 1) and soil
//     strength (how much the ground can still give). A crowded town with hands to spare clears more; fields left by a town that
//     has emptied go back to scrub. Farming hard through hungry years wears the soil, fighting over a town tramples it, and good
//     years let it recover. Harvest = the map's land for the town x fieldMult (about 1 for a town at its start).
// 1.2 Shared ground: towns less than about eighteen miles apart share outlying fields and grazing. When both are crowded or hungry, the holders of
//     the two towns quarrel over the boundary (a grudge, and a record), at most once in a while for each pair.
// 1.3 Veins: mining and quarry towns have a vein with a size; each year's metal and stone digs it down, and a vein nearly gone
//     must be dug deep (more metal lost, sometimes a collapse) until prospectors find a new one in the hills. Own dice.
(() => {
  let ls = SEED * 2749 + 13; const lr = () => ((ls = (ls * 16807) % 2147483647) / 2147483647);
  const init = pl => { if (pl.worked == null) { pl.worked = .7 + lr() * .1; pl.soil = 1; } };
  EXT.fieldMult = pl => { init(pl); return (.825 + .25 * pl.worked) * pl.soil; };
  // a house is crowded when its people come near what its towns' fields can hold (the same limit sim.js grows them to)
  const crowded = f => f && f.places.length && f.size >= f.places.reduce((s, n) => { const p = W.places[n];
    return s + (p.base || p.size || 0) * (.8 + .5 * Math.min(1.35, p.land0 || p.land || 1)); }, 0) * .92;
  const isMine = pl => pl.kind === 'ore' || pl.kind === 'stone';
  const vein = pl => { if (pl.vein == null) pl.vein = isMine(pl) ? 80 + Math.floor(lr() * 160) : 0; return pl.vein; }; /* years of good digging */
  EXT.veinMult = pl => { if (!isMine(pl)) return 1; const v = vein(pl); return v > 20 ? 1 : .35 + .65 * v / 20; };
  const recentAt = (verbs, pn, yrs) => { for (let i = W.facts.length - 1; i >= 0; i--) { const x = W.facts[i]; if (x.y < W.year - yrs) break;
    if (verbs.includes(x.verb) && x.place === pn) return true; } return false; };
  const shared = (() => { let pairs = null; return () => { if (pairs) return pairs; pairs = []; const ps = Object.values(W.places).filter(p => p.x != null);
    for (let i = 0; i < ps.length; i++) for (let j = i + 1; j < ps.length; j++) if (Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y) * .875 < 18) pairs.push([ps[i].name, ps[j].name]);
      return pairs; }; })();
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; init(pl);
      const f = pl.holder && W.factions[pl.holder]; const hungry = f && f.inFamine;
      // clearing: a full town with hands to spare pushes its fields out; an empty one lets them go back to scrub
      if (pl.size <= 0 || !pl.holder) pl.worked = Math.max(.3, pl.worked - .03);
      else if (f && !crowded(f) && !hungry && pl.worked > .75) pl.worked = Math.max(.75, pl.worked - .01); /* outlying fields go back to grazing when the town no longer needs them */
      else if (f && !f.wars.size && (crowded(f) || hungry) && pl.worked < 1 && lr() < .5) { const was = pl.worked; pl.worked = Math.min(1, pl.worked + .03);
        if (Math.floor(was * 10) !== Math.floor(pl.worked * 10) && lr() < .5) fact({ verb: 'fieldsCleared', fac: f.name, actor: f.leader, place: pl.name, size: 1 }); }
      // soil: worn by hungry years and fighting, mended by quiet ones
      if (hungry) pl.soil = Math.max(.6, pl.soil - .03);
      if (recentAt(['placeTaken', 'siegeFailed', 'townSacked'], pl.name, 1)) pl.soil = Math.max(.6, pl.soil - .04);
      else if (!hungry && pl.worked < .95) pl.soil = Math.min(1.05, pl.soil + .01);
      else if (pl.worked >= .95 && f && crowded(f)) pl.soil = Math.max(.75, pl.soil - .005); /* every field ploughed every year wears the soil */
      // veins
      if (isMine(pl) && pl.holder) { const v = vein(pl); pl.vein = Math.max(0, v - 1);
        if (v <= 20 && v > 0 && lr() < .02) { const dead = 3 + Math.floor(lr() * 20); pl.size = Math.max(0, pl.size - dead); if (f) f.size = Math.max(0, f.size - dead);
          fact({ verb: 'mineCollapse', place: pl.name, fac: pl.holder, size: 2, dead }); }
        if (v <= 25 && lr() < .06) { pl.vein = v + 60 + Math.floor(lr() * 120); fact({ verb: 'veinFound', place: pl.name, fac: pl.holder, actor: f && f.leader, size: 2 }); }
        else if (v === 21) fact({ verb: 'veinFailing', place: pl.name, fac: pl.holder, size: 1 }); }
    }
    // shared ground
    W.boundY = W.boundY || {};
    for (const [a, b] of shared()) { const A = W.places[a], B = W.places[b]; if (!A || !B || A.swallowed || B.swallowed || !A.holder || !B.holder || A.holder === B.holder) continue;
      const fa = W.factions[A.holder], fb = W.factions[B.holder]; if (!fa || !fb) continue;
      const tight = (x, P) => x.inFamine || P.worked >= .95 || crowded(x);
        if (tight(fa, A) && tight(fb, B) && W.year - (W.boundY[a + '|' + b] || -99) >= 25 && lr() < .15) { W.boundY[a + '|' + b] = W.year;
        L(fa.name, fb.name).griev = Math.min(10, peek(fa.name, fb.name).griev + 1); L(fb.name, fa.name).griev = Math.min(10, peek(fb.name, fa.name).griev + 1);
        fact({ verb: 'boundaryQuarrel', fac: fa.name, tfac: fb.name, place: a, other: b, size: 2, harmFaction: fb.name }); } }
  });
})();
