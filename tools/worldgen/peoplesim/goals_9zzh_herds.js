// Herds (2026-12-18, weak spot 3.2): every town keeps real herds of Mossbacks (milk and meat), Tufters (tuft-wool, on the hills)
// and Swillbacks (scrap-eaters in the yards). How many it can keep depends on its grazing: pasture and hill towns most, fishing
// towns least. Herds grow in good years up to what the grazing holds, die off in hard winters, and now and then a murrain runs
// through one quarter of the island. They feed their town a little every season and are slaughtered to get through a famine,
// which leaves the town poorer for years. Raiders drive them off and beasts take them: what is taken is gone from one town
// and, for raiders, added to another. Own dice, so the rest of the history keeps its rolls.
(() => {
  let hs = SEED * 48271 + 5; const hr = () => ((hs = (hs * 16807) % 2147483647) / 2147483647);
  const KINDS = ['mossback', 'tufter', 'swillback'];
  // what one beast gives, in a person's rations (grain units) per season (herds feed roughly a tenth of a town), and its worth slaughtered or sold
  const FOOD = { mossback: 2, tufter: .3, swillback: 1 }, MEAT = { mossback: 40, tufter: 12, swillback: 20 }, WORTH = { mossback: 9, tufter: 4, swillback: 3 };
  const GRAZE = { pasture: [1.6, 2.2, .8], valley: [1.1, .5, 1], grain: [.7, .3, 1.1], crossing: [.8, .4, 1], timber: [.5, .6, .9], stone: [.4, 1, .6], ore: [.3, .8, .7],
    harbour: [.3, .2, .9], fishing: [.25, .2, .8], lakefish: [.5, .3, .8], salt: [.3, .2, .6] };
  const capOf = pl => { const g = GRAZE[pl.kind] || [.8, .6, .9]; const hab = pl.hab || []; const hill = hab.some(h => h === 'hills' || h === 'high') ? 1.6 : 1, people = (pl.base || pl.size || 2000) / 10;
    return { mossback: people * g[0] * (pl.land0 || pl.land || 1), tufter: people * g[1] * hill, swillback: people * g[2] }; };
  const herdsOf = pl => { if (!pl.herds) { const c = capOf(pl); pl.herds = {}; for (const k of KINDS) pl.herds[k] = Math.round(c[k] * (.55 + hr() * .25)); } return pl.herds; };
  const live = () => Object.values(W.places).filter(pl => !pl.swallowed);
  const region = pl => (W.clim && typeof regionOf === 'function' ? regionOf(pl) : 'all');

  // take part of a town's herds (raid, beast); returns what was taken and its worth
  EXT.herdTake = (pn, frac, to, home_ = .8) => { const pl = W.places[pn]; if (!pl || pl.swallowed) return null; const h = herdsOf(pl); const got = {}; let n = 0, value = 0;
    for (const k of KINDS) { const t = Math.round(h[k] * Math.min(.6, frac) * (.7 + hr() * .6)); h[k] -= t; got[k] = t; n += t; value += t * WORTH[k] * DAY; }
    if (to && to.places && to.places.length) { const home = herdsOf(W.places[to.places[0]]); for (const k of KINDS) home[k] += Math.round(got[k] * home_); } // some die or are eaten on the drive
    return { n, value: Math.round(value), got }; };
  EXT.herdsOf = pl => herdsOf(pl);
  EXT.herdCount = f => f.places.reduce((s, n) => { const h = herdsOf(W.places[n]); return s + h.mossback + h.tufter + h.swillback; }, 0);

  HOOKS.economy.push(() => {
    for (const f of Object.values(W.factions)) { if (f.gone || !f.places.length || f.player) continue;
      // milk, eggs of the yard, a beast killed now and then: a little food every season
      let food = 0; for (const n of f.places) { const pl = W.places[n]; if (pl.swallowed) continue; const h = herdsOf(pl); for (const k of KINDS) food += h[k] * FOOD[k]; }
      f.grain += food * (EXT.keepMult ? EXT.keepMult(f) : 1); // without salt, less of it keeps
      if (W.season === 1) { let wool = 0; for (const n of f.places) wool += herdsOf(W.places[n]).tufter; f.coin += Math.round(wool * DAY * .6); } // tuft-wool sold in spring
    }
    if (W.season !== 4) return;
    // winter: herds grow towards what the grazing holds, and hard years thin them
    for (const pl of live()) { const h = herdsOf(pl), c = capOf(pl); const w = (W.pw && W.pw[pl.name]) || W.weather || 1;
      for (const k of KINDS) { const room = 1 - h[k] / Math.max(1, c[k]); h[k] = Math.max(0, Math.round(h[k] * Math.max(.5, 1 + .14 * room) * (w < .8 ? .85 + (w - .45) * .3 : 1))); }
      if (!pl.holder && pl.size <= 0) for (const k of KINDS) h[k] = Math.round(h[k] * .7); } // nobody to keep them: they stray and go wild
    // a murrain now and then: it runs through one quarter of the island and takes the Mossbacks worst
    if (hr() < .025 * K.sickness) { const ps = live().filter(pl => pl.holder); const at = ps[Math.floor(hr() * ps.length)]; if (!at) return; const reg = region(at);
      const hit = ps.filter(pl => region(pl) === reg); let dead = 0; for (const pl of hit) { const h = herdsOf(pl); for (const k of KINDS) { const d = Math.round(h[k] * (k === 'mossback' ? .35 : .15) * (.6 + hr() * .8)); h[k] -= d; dead += d; } }
      fact({ verb: 'murrain', place: at.name, size: 3, region: reg, places: hit.map(pl => pl.name), count: dead });
      for (const f of Object.values(W.factions)) if (!f.gone && f.places.some(n => hit.some(pl => pl.name === n))) f.herdLossY = W.year; }
  });

  // in a famine the herds are slaughtered to get through; the town is poorer for years after
  HOOKS.famine.push((f, ff) => { let meat = 0, n = 0; for (const pn of f.places) { const h = herdsOf(W.places[pn]); for (const k of KINDS) { const d = Math.round(h[k] * (k === 'swillback' ? .5 : .3)); h[k] -= d; n += d; meat += d * MEAT[k]; } }
    if (!n) return; f.grain += meat; f.herdLossY = W.year; fact({ verb: 'herdsEaten', fac: f.name, actor: f.leader, place: f.places[0], size: 2, count: n, cause: ff ? ff.id : null }); });
})();
