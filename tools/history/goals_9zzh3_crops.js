// Crops (2026-12-18, weak spot 4.2): a town's fields are planted in a mix, not one "grain". Hardgrain is the staple; Stonebean is
// hardy and shrugs off a bad year better; Brinekale grows on the shore and minds the weather least; Stoneapple orchards bear
// steadily whatever the year, but take years to grow back once burned; Firepod grows in Qotiro quarters. A blight strikes one
// crop in one quarter of the island; a town that planted a mix loses less. When a town changes hands by force, its orchards are
// cut and burned. The harvest the sim already reckons is multiplied by this mix instead of by the plain weather. Own dice.
(() => {
  let cs = SEED * 31337 + 3; const cr = () => ((cs = (cs * 16807) % 2147483647) / 2147483647);
  // how hard the year's weather bites each crop (1 = fully, 0 = not at all), and its share of a town's fields by what the town is
  const BITE = { hardgrain: 1, stonebean: .55, brinekale: .35, stoneapple: .25, firepod: .8 };
  const plantOf = pl => { if (pl.crops) return pl.crops;
    const k = pl.kind, coast = !!pl.coast, hill = (pl.hab || []).some(h => h === 'hills' || h === 'high');
    const c = { hardgrain: k === 'grain' || k === 'valley' ? .62 : .5, stonebean: hill ? .22 : .16, brinekale: coast ? .16 : 0, stoneapple: hill || k === 'valley' ? .14 : .08, firepod: 0 };
    const q = Object.values(W.factions).some(f => !f.gone && f.places.includes(pl.name) && f.people === 'Qotiro'); if (q) c.firepod = .04;
    for (const x of Object.keys(c)) c[x] = Math.max(0, c[x] + (cr() - .5) * .08); const t = Object.values(c).reduce((s, v) => s + v, 0); for (const x of Object.keys(c)) c[x] /= t;
    pl.crops = c; pl.orchard = 1; return c; };
  // was the town taken by force in the last year (not inherited, sold or handed over)?
  const takenByForce = pn => { for (let i = W.facts.length - 1; i >= 0; i--) { const x = W.facts[i]; if ((x.y || x.year || 0) < W.year - 1) break; if (x.verb === 'placeTaken' && x.place === pn) return !(W.places[pn] && (W.places[pn].termsY || -9) >= W.year - 1); } return false; }; /* a town given up on terms keeps its orchards */
  const blights = {}; // crop + region -> year it ends
  const regionOf_ = pl => (W.clim && typeof regionOf === 'function' ? regionOf(pl) : 'all');
  // the harvest multiplier for a house's towns: weather softened or sharpened by what is planted, blights, burned orchards
  EXT.cropMult = pls => { if (!pls.length) return W.weather || 1; let tot = 0, wsum = 0;
    for (const pl of pls) { const c = plantOf(pl), w = (W.pw && W.pw[pl.name]) || W.weather || 1, r = regionOf_(pl); let m = 0;
      for (const [k, sh] of Object.entries(c)) { let y = 1 + BITE[k] * (w - 1); if ((blights[k + '|' + r] || 0) > W.year) y *= .3; if (k === 'stoneapple') y *= pl.orchard; m += sh * y; }
      const wt = pl.size || 1; tot += m * wt; wsum += wt; }
    return tot / wsum; };
  EXT.cropsOf = pl => plantOf(pl);

  HOOKS.economy.push(() => {
    if (W.season !== 2) return; // early summer: blights show, orchards regrow, fields burned in last year's fighting are counted
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; plantOf(pl);
      if (pl.holderSeen !== undefined && pl.holder !== pl.holderSeen && pl.holder && pl.holderSeen && takenByForce(pl.name)) { if (pl.orchard > .5) fact({ verb: 'orchardsBurned', place: pl.name, fac: pl.holder, size: 1 }); pl.orchard *= .35; }
      pl.holderSeen = pl.holder; pl.orchard = Math.min(1, pl.orchard + .07); } // about ten years to bear fully again
    if (cr() < .06 * K.harvests && W.clim) { const ks = ['hardgrain', 'stonebean', 'brinekale', 'stoneapple']; const k = ks[Math.floor(cr() * ks.length)]; const regs = ['north-west', 'north-east', 'south-west', 'south-east']; const r = regs[Math.floor(cr() * 4)];
      if ((blights[k + '|' + r] || 0) <= W.year) { blights[k + '|' + r] = W.year + 1 + (cr() < .3 ? 1 : 0); const pls = Object.values(W.places).filter(pl => !pl.swallowed && regionOf_(pl) === r && (pl.crops || {})[k] > .05);
        if (pls.length) fact({ verb: 'blight', place: pls[0].name, size: 2, region: r, what: k, places: pls.map(pl => pl.name) }); } }
  });
})();
