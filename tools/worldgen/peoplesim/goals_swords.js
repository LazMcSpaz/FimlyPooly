// Swords for hire (2026-12-18, weak spot 8.5). Before this, coin in a treasury counted as strength by itself. Now coin has to be
// spent on fighters to count. Each quarter of the island has a pool of swords for hire: landless younger sons, men out of work
// after a war, the hungry. The pool grows in hard years, when a war ends and the hired are let go, and when a house falls.
// A house at war hires from the pool in its own quarter (then the nearest), paying a
// fee to sign them and wages every season; the coin goes to the market town of that quarter, where the swords spend it. A house
// at peace lets most of them go. A house that can't pay its swords loses them: half drift back to the pool, and some turn to
// the roads with one of the house's own captains at their head, which can start an outlaw band. Own dice.
(() => {
  let ws = SEED * 7727 + 41; const wr = () => ((ws = (ws * 16807) % 2147483647) / 2147483647);
  const REGS = ['north-west', 'north-east', 'south-west', 'south-east'];
  const FEE = DAY * 20, WAGE = DAY * 8; /* to sign one sword, and to keep one for a season */
  const regOf = f => (f.places.length ? HELP.regionOf(W.places[f.places[0]], 'north-west') : 'north-west');
  const pool = () => { if (!W.swords) { const tot = Object.values(W.places).reduce((s, p) => s + (p.size || 0), 0) * .004; W.swords = {};
    for (const r of REGS) W.swords[r] = Math.round(tot / 4); } return W.swords; };
  EXT.hiredOf = f => f.hired || 0;
  EXT.swordPool = () => pool();
  // the market town of a quarter: its largest town; the swords' coin is spent there
  // (never the payer itself: its own swords don't pay it back; with no market yet, the coin stays with the payer)
  const marketOf = (r, payer) => Object.values(W.places).filter(p => !p.swallowed && p.holder && p.holder !== payer.name && W.clim && regionOf(p) === r).sort((a,
    b) => (b.size || 0) - (a.size || 0))[0];
  const spend = (r, c, payer) => { const m = marketOf(r, payer); const f = m && W.factions[m.holder]; if (f && !f.gone) { payer.coin -= c; f.coin += c; return true; } return false; };
  HOOKS.economy.push(() => {
    const P0 = pool();
    for (const f of Object.values(W.factions)) { if (f.gone || f.player || !(f.hired > 0)) continue; const r = regOf(f);
      // wages every season
      const owe = f.hired * WAGE; if (f.coin >= owe) { spend(r, owe, f); continue; }
      const can = Math.max(0, Math.floor(f.coin / WAGE)); if (can) spend(r, can * WAGE, f); const left = f.hired - can; f.hired = can;
      P0[r] = (P0[r] || 0) + Math.round(left * .5);
      if (left >= 15) { const cap = members(f).filter(p => p.role !== 'head' && age(p) >= 20).sort((a, b) => (b.retainers || 0) - (a.retainers || 0))[0];
        fact({ verb: 'swordsDeserted', fac: f.name, place: f.places[0], size: 2, count: left });
        if (cap && wr() < .4) { cap.outlaw = true; cap.retainers = Math.max(cap.retainers || 0, 4);
          fact({ verb: 'swordsTurned', actor: cap.id, fac: f.name, place: f.places[0], size: 2, count: Math.round(left * .5) }); } } }
    if (W.season !== 1) return;
    // the pool: hard years and crowding bring men to it; it drifts back towards its usual size as men settle or leave the island
    const hungry = r => (W.facts.slice(-400).filter(x => x.y >= W.year - 1 && (x.verb === 'famine' || x.verb === 'badHarvest') && (x.region === r || x.region === 'island' || (x.place
      && W.places[x.place] && W.clim && regionOf(W.places[x.place]) === r))).length);
    const base = Object.values(W.places).reduce((s, p) => s + (p.size || 0), 0) * .001;
    for (const r of REGS) P0[r] = Math.max(0, Math.round((P0[r] || 0) * .85 + base * .15 + hungry(r) * base * .15));
    // hiring and letting go
    for (const f of Object.values(W.factions)) { if (f.gone || f.player || !f.places.length) continue; const r = regOf(f);
      const foes = [...f.wars].map(n => W.factions[n]).filter(o => o && !o.gone);
      const threat = foes.reduce((m, o) => Math.max(m, baseStrength(o) - (o.hired || 0) * (EXT.armsMult ? EXT.armsMult(o) : 1)), 0);
        /* the foe's own strength, so two houses don't outbid each other every spring */ const mine = baseStrength(f);
      let want = 0; if (foes.length) want = Math.max(0, Math.round((threat * 1.15 - mine) + (f.hired || 0)));
      want = Math.min(want, Math.floor(f.coin * .4 / (FEE + WAGE * 8))); /* sign only what two years' wages can be found for */
      const have = f.hired || 0;
      if (want > have) { const order = [r, ...REGS.filter(x => x !== r)]; let need = want - have, got = 0;
        for (const q of order) { const n = Math.min(need, P0[q] || 0); if (!n) continue; P0[q] -= n; need -= n; got += n; spend(q, n * FEE, f); if (!need) break; }
        f.hired = have + got; if (got >= 20 && wr() < .5) fact({ verb: 'swordsHired', fac: f.name, place: f.places[0], size: 1, count: got }); }
      else if (!foes.length && have > 0) { const keep = Math.round(have * .2); P0[r] = (P0[r] || 0) + (have - keep); f.hired = keep;
        if (have - keep >= 30 && wr() < .4) fact({ verb: 'swordsLetGo', fac: f.name, place: f.places[0], size: 1, count: have - keep }); } }
    // a fallen house's swords go back to the pool
    for (const f of Object.values(W.factions)) if (f.gone && f.hired) { P0[regOf(f)] = (P0[regOf(f)] || 0) + f.hired; f.hired = 0; }
  });
})();
