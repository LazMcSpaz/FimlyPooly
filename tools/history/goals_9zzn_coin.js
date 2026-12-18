// Root 7, coin and taxes (2026-12-18; weak spots 7.1, 7.4).
// 7.4 Tax follows what is really made: a house's tax is scaled by its last harvest (a poor harvest, a poor tax year), by the
//     market towns it holds (crossings and harbours pay tolls) and by its crafts. Taxing hard in a bad year drives people off
//     the land to neighbouring houses.
// 7.1 Coin that was spent into nothing now goes somewhere: a fat treasury spent on works and display pays the builders and
//     sellers of its quarter's market town and its own people; the coin people spend each season goes to whoever holds the
//     town they live in. (Taxes, crafts, ships and sacks already move coin between houses.)
(() => {
  let ns = SEED * 1291 + 43; const nr = () => ((ns = (ns * 16807) % 2147483647) / 2147483647);
  EXT.taxMult = f => { if (!f.places || !f.places.length) return 1; const hv = f.harvestRatio == null ? 1 : Math.max(.5, Math.min(1.4, f.harvestRatio));
    const mk = f.places.filter(n => W.places[n] && ['crossing', 'harbour'].includes(W.places[n].kind)).length / f.places.length;
    const cr = EXT.craftsOf ? f.places.reduce((s, n) => { const c = W.places[n] && EXT.craftsOf(W.places[n]); return s + (c ? c.smith + c.boatwright + c.mason + c.weaver : 0); }, 0) / Math.max(1, f.size / 100) : 0;
    return (.55 + .45 * hv) * (1 + .2 * mk) * (1 + Math.min(.15, cr * .03)); };
  const reg = pl => (pl && W.clim && pl.x != null && typeof regionOf === 'function' ? regionOf(pl) : null);
  EXT.spendOut = (f, c) => { const own = members(f).filter(p => !p.died); const half = Math.round(c / 4); c = Math.round(c / 2); // half on stone, timber and goods from elsewhere
    if (own.length) { const each = Math.floor(half / own.length); for (const p of own) p.coin += each; } else f.coin += half;
    const home = f.places[0] && W.places[f.places[0]]; const r = reg(home); const m = r && Object.values(W.places).filter(p => !p.swallowed && p.holder && p.holder !== f.name && reg(p) === r).sort((a, b) => (b.size || 0) - (a.size || 0))[0];
    const to = m && W.factions[m.holder]; if (to && !to.gone) to.coin += c - half; else f.coin += c - half; };
  EXT.spendLocal = (p, c) => { const pl = p.place && W.places[p.place]; const to = pl && pl.holder && W.factions[pl.holder]; if (to && !to.gone) to.coin += Math.round(c * .3); }; // the rest goes on food, cloth and goods from elsewhere
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    for (const f of Object.values(W.factions)) { if (f.gone || !f.places.length || f.player) continue;
      if ((f.taxHike || 0) > W.year && (f.harvestRatio || 1) < .8 && nr() < .5) { const n = Math.round(f.size * .02); const to = Object.values(W.factions).filter(o => o !== f && !o.gone && o.places.length && EXT.facDist && EXT.facDist(f, o) <= 2 && !((o.taxHike || 0) > W.year)).sort((a, b) => peek(f.name, b.name).trust - peek(f.name, a.name).trust)[0];
        if (to && n > 0) { f.size -= n; to.size += n; f.unrest = Math.min(6, (f.unrest || 0) + 1); fact({ verb: 'taxFlight', fac: f.name, tfac: to.name, place: f.places[0], size: 2, n }); } } }
  });
})();
