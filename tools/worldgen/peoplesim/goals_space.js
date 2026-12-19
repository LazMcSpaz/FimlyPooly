const rnd = HELP.dice(10007, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Distance and travel (loaded first). Places are linked by the NEIGHBOURS list; the coast links coastal places by boat.
// dist = border steps between two places. Factions are as near as their nearest places.
(() => {
  let cache = null, key = '';
  function table() {
    const k = NEIGHBOURS.length + '|' + Object.keys(W.places).length; if (cache && key === k) return cache;
    const names = Object.keys(W.places); const adj = Object.fromEntries(names.map(n => [n, new Set()]));
    for (const [x, y] of NEIGHBOURS) if (adj[x] && adj[y]) { adj[x].add(y); adj[y].add(x); }
    const coast = names.filter(n => W.places[n].coast);
    const d = {};
    for (const s of names) { const dd = { [s]: 0 }; const q = [s]; while (q.length) { const c = q.shift(); const nx = [...adj[c], ...(W.places[c].coast ? coast : [])];
      for (const n of nx) if (dd[n] == null) { dd[n] = dd[c] + 1; q.push(n); } } d[s] = dd; }
    cache = d; key = k; return d;
  }
  const placeDist = (a, b) => { if (!a || !b) return 2; const t = table(); return (t[a] && t[a][b] != null) ? t[a][b] : 4; };
  const facPlaces = f => f.places.length ? f.places : [(HELP.leaderOf(f) || {}).place].filter(Boolean);
  const facDist = (a, b) => { const A = facPlaces(a), B = facPlaces(b); if (!A.length || !B.length) return 2; let m = 9;
    for (const x of A) for (const y of B) m = Math.min(m, placeDist(x, y)); return m; };
  const toPlace = (f, pn) => { const A = facPlaces(f); if (!A.length) return 2; return Math.min(...A.map(x => placeDist(x, pn))); };
  // the target's place nearest to someone (a person or a faction), if any is within reach
  EXT.nearPlace = (from, t, max = 2) => { const ps = t.places.map(n => W.places[n]); const d = n => from.id ? placeDist(from.place, n) : toPlace(from, n);
    const ok = ps.filter(pl => d(pl.name) <= max).sort((x, y) => d(x.name) - d(y.name) || x.walls - y.walls); return ok[0] || null; };
  EXT.placeDist = placeDist; EXT.facDist = facDist; EXT.toPlace = toPlace;
  // marching beyond the border wears an army down
  EXT.reachMult = (f, pn) => { const d = toPlace(f, pn); return d <= 1 ? 1 : d === 2 ? .7 : 0; };

  // ---- travel: a strike at a person needs the doer (or the hired hand) to get there first; the road can give them away
  const REACH = new Set(['avenge.bloodForBlood', 'avenge.duel', 'avenge.proxy', 'remove.hidden', 'remove.open', 'hush.silence', 'order.remove', 'free.rescue', 'lever.hostage', 'wealth.steal']);
  const targetPlace = g => { const t = P(g.target); if (!t) return null; return t.captive && W.factions[t.captive.by] ? (W.factions[t.captive.by].places[0] || t.place) : t.place; };
  EXT.travelGate = (a, g) => {
    if (!a.id || !g.plan || !REACH.has(g.plan.key)) return 'go';
    if (g.arrivedFor === g.plan.key) return 'go';
    const tp = targetPlace(g); if (!tp) { g.arrivedFor = g.plan.key; return 'go'; } const d = placeDist(a.place, tp);
    if (d === 0) { g.arrivedFor = g.plan.key; return 'go'; }
    if (g.travelFor !== g.plan.key) { g.travelFor = g.plan.key; g.travelLeft = d; }
    // each season on the road there is a chance of being seen and stopped
    const t = P(g.target); const watch = t && (t.guarded || 0) > W.year ? .2 : .08;
    if (rnd() < watch) { g.travelFor = null;
      fact({ verb: 'caughtOnRoad', actor: a.id, target: g.target, place: tp, size: 3, why: g.why, guarded: !!(t && (t.guarded || 0) > W.year),
      warned: g.type === 'freeCaptive' && t && t.captive ? t.captive.by : null }); if (t) { L(t.id, a.id).griev = Math.min(10, peek(t.id, a.id).griev + 3);
      t.guarded = Math.max(t.guarded || 0, W.year + 3); } return 'caught'; }
    g.travelLeft--; if (g.travelLeft > 0) return 'wait';
    g.arrivedFor = g.plan.key; a.place = tp; return 'go';
  };

  // ---- people live where their side holds land (except those sent away, fostered, exiled or held)
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const p of alive()) {
      if (p.captive || (p.guarded || 0) > W.year + 3) continue;
      const f = W.factions[p.faction]; if (!f || !f.places.length) continue;
      if (!f.places.includes(p.place) && rnd() < .6) p.place = f.places.slice().sort((x, y) => placeDist(p.place, x) - placeDist(p.place, y))[0];
    }
  });
})();
