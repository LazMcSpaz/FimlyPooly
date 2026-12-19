// Root 4, craft and overseas trade (2026-12-18; weak spots 4.3, 4.4).
// 4.3 Each town keeps skilled hands in a few crafts: smiths (where there is ore), boatwrights (harbours and fishing towns),
//     masons (stone towns), weavers (tuft-wool from the hill pastures; Tentsilk where Silk Mothers are near). Masters train
//     apprentices in quiet years; a sack, a sickness or hunger scatters them; a rich neighbour with few hands of its own sometimes
//     lures masters away. Crafts turn stores into coin (goods sold), good smiths arm a house better, and a town whose craft grows
//     famous is remembered for it.
// 4.4 Ships from over the sea put in at harbours in the sailing seasons when the harbour is at peace. They sell Sunbark, Duskseed
//     and Gold thread for coin (coin leaves the island) and buy island goods (tuft-wool, metal) for coin (coin comes in).
//     Own dice.
(() => {
  let cs = SEED * 8191 + 23; const cr = () => ((cs = (cs * 16807) % 2147483647) / 2147483647);
  const CRAFTS = ['smith', 'boatwright', 'mason', 'weaver'];
  const SEED_OF = { ore: { smith: 8 }, stone: { mason: 8, smith: 1 }, harbour: { boatwright: 8 }, fishing: { boatwright: 4 }, pasture: { weaver: 6 }, valley: { weaver: 2, smith: 1 },
    crossing: { smith: 2, mason: 1 } };
  const craftsOf = pl => { if (!pl.crafts) { const s = SEED_OF[pl.kind] || { smith: 1 }; pl.crafts = {};
    for (const c of CRAFTS) pl.crafts[c] = Math.round((s[c] || 0) * (pl.base || pl.size || 1500) / 1500 * (.7 + cr() * .6)); } return pl.crafts; };
  const VALUE = { smith: DAY * 240, boatwright: DAY * 200, mason: DAY * 160, weaver: DAY * 180 }; /* coin a year from one master's goods */
  EXT.craftsOf = pl => craftsOf(pl);
  EXT.smithMult = f => { const n = (f.places || []).filter(p => W.places[p]).reduce((s, p) => s + craftsOf(W.places[p]).smith, 0); return 1 + Math.min(.12, n / Math.max(30, f.size / 60) * .12); };
  const hit = (verbs, pn, yrs) => { for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year - yrs; i--) { const x = W.facts[i];
    if (x.place === pn && verbs.includes(x.verb)) return true; } return false; };
  HOOKS.economy.push(() => {
    // 4.4 ships, in the sailing seasons
    if (W.season !== 4) for (const pl of Object.values(W.places)) { if (pl.swallowed || pl.kind !== 'harbour' || !pl.holder) continue; const f = W.factions[pl.holder];
      if (!f || f.gone || f.wars.size) continue;
      if (cr() < .07) { const spent = Math.round(Math.min(Math.max(0, f.coin) * .02, DAY * 5000)); f.coin -= spent;
        const wool = Math.min(craftsOf(pl).weaver * 2 + 5, 40), sold = Math.round(wool * DAY * 80); f.coin += sold;
        if (cr() < .3) fact({ verb: 'shipCame', place: pl.name, fac: f.name, size: 1, spent, sold, what: ['Sunbark', 'Duskseed', 'Gold thread'][Math.floor(cr() * 3)] }); pl.shipY = W.year; } }
    if (W.season !== 4) return;
    // 4.3 crafts, once a year
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; const c = craftsOf(pl), f = pl.holder && W.factions[pl.holder];
      const scattered = hit(['placeTaken', 'townSacked'], pl.name, 1) ? .3 : hit(['sicknessCame', 'diedOfSickness'], pl.name, 1) ? .1 : f && f.inFamine ? .08 : 0;
      for (const k of CRAFTS) { if (scattered) c[k] = Math.floor(c[k] * (1 - scattered));
        else if (f && !f.wars.size && c[k] >= 3 && c[k] < Math.max(8, (pl.base || pl.size || 1500) / 120) && cr() < .5) c[k] += 1; } /* masters only as many as the town can keep busy */
      if (f && !f.gone) { const coin = CRAFTS.reduce((s, k) => s + c[k] * VALUE[k], 0); f.coin += Math.round(coin * (f.wars.size ? .5 : 1)); }
      for (const k of CRAFTS) { if (c[k] >= 30 && !(pl.famed || {})[k] && !Object.values(W.places).some(o => o !== pl && (o.famed || {})[k] && !o.swallowed)) { pl.famed = pl.famed || {};
        pl.famed[k] = W.year; fact({ verb: 'craftFamed', place: pl.name, fac: pl.holder, size: 2, craft: k }); } } }
    // a rich house with few hands lures masters from a neighbour
    if (cr() < .15) { const fs = Object.values(W.factions).filter(f => !f.gone && f.places.length && f.coin > DAY * 2000); const f = fs[Math.floor(cr() * fs.length)];
      if (f) { const k = CRAFTS[Math.floor(cr() * CRAFTS.length)]; const mine = f.places.reduce((s, n) => s + craftsOf(W.places[n])[k], 0);
        const from = Object.values(W.places).filter(p => !p.swallowed && p.holder && p.holder !== f.name && craftsOf(p)[k] >= 6 && EXT.toPlace && EXT.toPlace(f, p.name) <= 2).sort((a,
          b) => b.crafts[k] - a.crafts[k])[0];
        if (from && mine < 4) { const n = Math.max(2, Math.floor(from.crafts[k] * .25)); from.crafts[k] -= n; craftsOf(W.places[f.places[0]])[k] += n; { const to = W.factions[from.holder];
          const c = DAY * 40 * n; f.coin -= c; if (to) to.coin += c; }
          L(from.holder, f.name).griev = Math.min(10, peek(from.holder, f.name).griev + .8);
            fact({ verb: 'mastersLured', fac: f.name, tfac: from.holder, place: from.name, size: 2, craft: k, n, to: f.places[0] }); } } }
  });
})();
