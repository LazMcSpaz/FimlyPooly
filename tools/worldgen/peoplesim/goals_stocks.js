// Stocks (2026-12-18, weak spot 4.1): salt, timber and metal are made in the towns that have them and used everywhere.
// - Salt keeps fish and meat through the year: a house short of salt gets less from its boats and herds.
// - Timber builds and mends boats, roofs and palisades: short of it, walls decay and boats are lost.
// - Metal arms the retainers: short of it, a house's fighters count for less.
// Each spring a house with too little buys from houses with too much, nearest first, and the coin goes to the seller (none is
// made or lost). A house that is refused (it is at war with or bitter towards the only sellers) remembers it, and the want
// shows in the record so later quarrels have a cause. Own dice.
(() => {
  let ss = SEED * 69621 + 11; const sr = () => ((ss = (ss * 16807) % 2147483647) / 2147483647);
  const GOODS = ['salt', 'timber', 'metal'];
  const PRICE = { salt: DAY * 3, timber: DAY * 2, metal: DAY * 6 }; /* coin per load */
  // what a town makes in a year, in loads per hundred people, by what it is
  const MAKES = { salt: { salt: 6, fishing: .6, harbour: .4 }, timber: { timber: 5, valley: .5, crossing: .3, pasture: .3 }, metal: { ore: 3, stone: .4 } };
  const makes = (pl, g) => { const k = (MAKES[g] || {})[pl.kind] || 0; const hab = pl.hab || [];
    const forest = g === 'timber' && hab.includes('forest') ? .8 : 0, hills = g === 'metal' && hab.some(h => h === 'hills' || h === 'high') ? .15 : 0,
    sea = g === 'salt' && pl.coast ? .5 : 0; /* any shore can boil a little sea salt */
    return (k + forest + hills + sea) * (pl.size || 0) / 100 * (g === 'metal' && EXT.veinMult ? EXT.veinMult(pl) : 1); }; /* a worked-out vein gives less (goals_land.js) */
  // what a house needs in a year: salt and timber by its people, metal by its fighters
  const metalNeed = f => (members(f).reduce((s, p) => s + (p.retainers || 0), 0) + f.size * .02) * .06;
  const needs = (f, g) => g === 'salt' ? f.size / 550 : g === 'timber' ? f.size / 450 : metalNeed(f); /* set so the island as a whole makes a little more than it uses */
  const stockOf = f => (f.stock = f.stock || { salt: needs(f, 'salt') * 1.5, timber: needs(f, 'timber') * 1.5, metal: needs(f, 'metal') * 1.5 }); /* houses start with stores */
  EXT.stockOf = f => stockOf(f);
  const want = (f, g) => needs(f, g) * 1.2 - stockOf(f)[g];
  // how far short a house is (0 = fine, 1 = has nothing): read by the rest of the sim
  EXT.shortOf = (f, g) => { if (!f || !f.stock) return 0; const n = needs(f, g); return n > 0 ? Math.max(0, Math.min(1, 1 - f.stock[g] / n)) : 0; };
  EXT.armsMult = f => 1 - .25 * EXT.shortOf(f, 'metal');
  EXT.keepMult = f => 1 - .3 * EXT.shortOf(f, 'salt');

  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    const fs = Object.values(W.factions).filter(f => !f.gone && f.places.length && !f.player);
    // spring: the year's making comes in, and last year's use goes out
    for (const f of fs) { const s = stockOf(f); for (const g of GOODS) { const made = f.places.reduce((t, n) => t + (W.places[n].swallowed ? 0 : makes(W.places[n], g)), 0); const use = needs(f, g);
      s[g] = Math.max(0, s[g] + made - use); s[g] = Math.min(s[g], use * 4 + made * 2); } } /* stores can only hold so much */
    // market: short houses buy from the nearest houses with spare
    const dist = (a, b) => Math.min(...a.places.map(x => Math.min(...b.places.map(y => EXT.placeDist ? EXT.placeDist(x, y) : 1))));
    for (const g of GOODS) {
      const buyers = fs.filter(f => want(f, g) > 0).sort((a, b) => want(b, g) - want(a, g));
      for (const b of buyers) { let need = want(b, g); const sellers = fs.filter(s => s !== b && stockOf(s)[g] > needs(s, g) * 1.5).sort((x, y) => dist(x, b) - dist(y, b));
        let refusedBy = null, bought = 0, paid = 0;
        for (const s of sellers) { if (need <= 0) break; if (b.wars.has(s.name) || peek(s.name, b.name).griev > 6) { refusedBy = refusedBy || s; continue; }
          const spare = stockOf(s)[g] - needs(s, g) * 1.5; const price = PRICE[g] * (1 + .15 * dist(s, b)); const can = Math.min(need, spare, Math.max(0, b.coin * .25) / price);
            if (can <= .5) continue;
          stockOf(s)[g] -= can; stockOf(b)[g] += can; const c = Math.round(can * price); moveCoin(b, s, c); need -= can; bought += can; paid += c;
          if (can > needs(b, g) * .5 && sr() < .07) fact({ verb: 'goodsBought', fac: b.name, tfac: s.name, place: b.places[0], size: 1, what: g, amount: c }); }
        if (need > 1 && EXT.shortOf(b, g) > .4) {
          if (refusedBy && W.year - ((b.refusedY = b.refusedY || {})[refusedBy.name] || -9) >= 3) { b.refusedY[refusedBy.name] = W.year;
            L(b.name, refusedBy.name).griev = Math.min(10, peek(b.name, refusedBy.name).griev + .6);
            /* a grudge for it, at most every few years */ if (sr() < .35) fact({ verb: 'goodsRefused', fac: b.name, tfac: refusedBy.name, place: b.places[0], size: 2, what: g,
            byFac: refusedBy.name, harmFaction: b.name }); }
          else if (sr() < .2) fact({ verb: 'goodsShort', fac: b.name, place: b.places[0], size: 1, what: g }); } }
    }
    if (process.env.DEBUGSTOCK && W.year % 25 === 0) for (const g of GOODS) console.error('STOCK', W.year, g, 'make', Math.round(fs.reduce((t, f) => t + f.places.reduce((u,
      n) => u + makes(W.places[n], g), 0), 0)), 'need', Math.round(fs.reduce((t, f) => t + needs(f, g), 0)), 'short', fs.filter(f => EXT.shortOf(f, g) > .4).length + '/' + fs.length);
    // timber short: walls decay
    for (const f of fs) if (EXT.shortOf(f, 'timber') > .6) for (const n of f.places) { const pl = W.places[n]; if (pl.walls > 0 && sr() < .08) { pl.walls--;
      fact({ verb: 'wallsDecayed', fac: f.name, place: n, size: 1 }); } }
  });
})();
