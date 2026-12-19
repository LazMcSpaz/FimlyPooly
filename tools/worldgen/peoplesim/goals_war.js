// War that costs something (2026-12-18, weak spot 8.1, first step). A siege is still decided in one throw, but what goes into
// the throw and what comes out of it are now real:
// - Supply: a host that has little food at home can't keep the field (under two months' stores: weaker); a town with deep stores
//   holds out longer (over six months: stronger; under one: weaker). A siege in winter favours the walls.
// - Losses: hired swords die first, then the house's own people; the dead are counted on both sides.
// - Spoil: a town taken is sacked: a share of the loser's treasury, its stores of salt, timber and metal, and part of the town's
//   herds go to the winner.
// - Weariness: each side counts its dead and the coin the war has cost it. When a side has lost too much it sues for peace,
//   and the war ends on the record instead of fading quietly. Own dice.
(() => {
  let xs = SEED * 5381 + 7; const xr = () => ((xs = (xs * 16807) % 2147483647) / 2147483647);
  const key = (a, b) => [a, b].sort().join('|');
  const TERMS_OTHER_TOWNS = .2, TERMS_LAST_TOWN = .07, TERMS_HOPELESS = 1.5; /* chance a taken town yields on terms */
  const months = f => f.size ? (f.grain || 0) / f.size : 0; /* grain in months of food (a person eats 3 a season, 1 a month) */
  // the harvest of a house at war: a war with no fighting in the growing season costs little; each fight in summer or at harvest
  // time costs a share of the crop, because the men were in the field with spears instead of sickles
  EXT.warHarvest = (f, war) => war ? Math.pow(.92, war) * Math.pow(.85, f.fieldFightsY === W.year ? Math.min(3, f.fieldFights || 0) : 0) : 1;
  EXT.warMods = (a, hf, pl) => { let s = 1, d = 1;
    const am = months(a), dm = months(hf);
    if (am < 4) s *= .75; if (dm > 14) d *= 1.25; else if (dm < 3) d *= .7; /* a usual store is about ten months */
    if (W.season === 4) d *= 1.3; /* winter breaks sieges */
    return { s, d }; };
  EXT.warCost = (a, hf, pl, win, s, d, dead) => {
    W.weary = W.weary || {}; const k = key(a.name, hf.name); let wy = W.weary[k]; const startY = W.warY && W.warY[k];
      if (!wy || (wy.peaceY && startY > wy.peaceY)) wy = W.weary[k] = { dead: {}, cost: {}, since: W.year }; /* a new war starts a new count */
    // the losers of the field lose more; hired swords stand in the front
    const lossA = Math.round(dead * (win ? .35 : .65) * (W.season === 4 ? 1.3 : 1)), lossD = dead - Math.round(dead * (win ? .35 : .65)); /* a winter siege kills besiegers by cold */
    // fighting in summer and at harvest takes the hands off the fields (2026-12-18, weak spot 2.4)
    if (W.season === 2 || W.season === 3) for (const x of [a, hf]) { if (x.fieldFightsY !== W.year) { x.fieldFightsY = W.year; x.fieldFights = 0; } x.fieldFights++; }
    for (const [f, n] of [[a, lossA], [hf, lossD]]) { const h = Math.min(f.hired || 0, Math.round(n * .6)); if (h) f.hired -= h; wy.dead[f.name] = (wy.dead[f.name] || 0) + n; }
    if (win) { const share = 1 / Math.max(1, hf.places.length);
      /* a town that sees it cannot hold opens its gates on terms, and is spared the sack: likelier when its lord has other
         towns to fall back on, and when the besiegers far outnumber it */
      const yieldP = (hf.places.length > 1 ? TERMS_OTHER_TOWNS : TERMS_LAST_TOWN) * (s > d * 2 ? TERMS_HOPELESS : 1);
      if (xr() < yieldP) { pl.termsY = W.year; const fee = Math.round(Math.max(0, hf.coin || 0) * share * .1); if (fee > 0) { hf.coin -= fee; a.coin += fee; }
        wy.cost[hf.name] = (wy.cost[hf.name] || 0) + Math.round(fee / (DAY * 10)); return; }
      const loot = Math.round(Math.min(Math.max(0, hf.coin || 0) * share * .35, Math.max(DAY * 3000, taxYear(hf) * .5))); if (loot > 0) { hf.coin -= loot; a.coin += loot; }
      if (hf.stock && a.places.length && EXT.stockOf) { EXT.stockOf(a); EXT.stockOf(hf); for (const g of ['salt', 'timber', 'metal']) { const t = (hf.stock[g] || 0) * share * .7;
        hf.stock[g] -= t; a.stock[g] += t; } }
      const herd = EXT.herdTake && a.places.length ? EXT.herdTake(pl.name, .2, a, .7) : null;
      if (loot > DAY * 50 || (herd && herd.n > 50)) fact({ verb: 'townSacked', fac: a.name, tfac: hf.name, place: pl.name, size: 3, amount: loot, head: herd ? herd.n : 0 });
      wy.cost[hf.name] = (wy.cost[hf.name] || 0) + Math.round(loot / (DAY * 10)); } };
  // weariness: a side that has lost a large part of its people or treasury to the war sues for peace
  HOOKS.economy.push(() => { if (W.season !== 1 || !W.weary) return;
    for (const [k, wy] of Object.entries(W.weary)) { const [x, y] = k.split('|'); const fx = W.factions[x], fy = W.factions[y];
      if (!fx || !fy || fx.gone || fy.gone || !fx.wars.has(y) || fx.host || fy.host) { if (!fx || !fy || fx.gone || fy.gone || !fx.wars.has(y)) delete W.weary[k]; continue;
        } /* hosts and invaders don't sue for peace */
      for (const [me, them] of [[fx, fy], [fy, fx]]) { const hurt = ((wy.dead[me.name] || 0) + (wy.cost[me.name] || 0)) / Math.max(50,
        me.size * .02 + (me.hired || 0)); /* losses against what it can field */
        if (hurt > 1.5 && xr() < Math.min(.8, (hurt - 1.5) * .5 + .2)) { makePeace(me, them);
          fact({ verb: 'warWeary', fac: me.name, tfac: them.name, place: me.places[0] || null, size: 3, dead: wy.dead[me.name] || 0, years: W.year - wy.since }); wy.peaceY = W.year; break; } } } });
})();
