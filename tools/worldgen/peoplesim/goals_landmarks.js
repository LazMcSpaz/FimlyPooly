// Landmarks (Laz): what makes a town unlike the others. Most towns of any size get at least one over the years.
// Built ones (library, arena, college, grown tower, fire-temple, great exchange, colossus, lighthouse) can stand in many
// towns; whichever has had the most poured into it is the grand one, and that can change hands as others outbuild it.
// Strange ones are made by what happens (a quake opens a great hole, a working gone wrong turns a street to stone or glass,
// a great beast's bones are raised in the square). Natural ones were there before the town (a sinkhole, a waterfall, hot
// springs) and the town grew up around them. Any of them can be damaged, ruined or restored as the history goes on.
(() => {
  const LR = (() => { let s = (SEED * 1103515245 + 4242) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })(); /* own dice */
  const lp = a => a[Math.floor(LR() * a.length)];
  W.landmarks = [];
  const live = () => HELP.liveTowns();
  const big = pl => (pl.size || 0) >= 900; /* a town, not a hamlet */
  const factsAt = (pn, verbs, yrs) => HELP.recent(verbs, yrs == null ? null : yrs, pn); /* no years: all history */
  const peopleOf = pl => pl.people || ((W.factions[pl.holder] || {}).people);
  // ---- built kinds: who builds them, where they fit, what the grand one is called
  const BUILT = {
    library: { n: 'library', grand: 'the Great Library', w: pl => (factsAt(pl.name, ['schoolFounded', 'schoolGrew'],
      null).length ? 3 : 0) + (alive().some(p => p.people === 'Tadoro' && p.place === pl.name) ? 1.5 : 0) + .2, why: 'to keep the records and the old deeds of the houses' },
    arena: { n: 'arena', grand: 'the Grand Arena', w: pl => (peopleOf(pl) === 'Qotiro' ? 2 : .3) + factsAt(pl.name, ['duel', 'duelDeath', 'festivalFounded', 'beastChampion'],
      null).length * .4, why: 'for duels, games and the festival crowds' },
    college: { n: 'college', grand: 'the High College', w: pl => ((W.guilds || []).some(g => g.kind === 'magic' && !g.gone && g.hq === pl.name) ? 2.5 : 0) + factsAt(pl.name, ['schoolGrew'],
      null).length * .8, why: 'to teach the workings to those who could pay' },
    tower: { n: 'grown tower', grand: 'the Great Grown Tower', w: pl => peopleOf(pl) === 'Roduro' ? .8 : 0, why: 'grown stone by stone by the Stone Tenders over a generation' },
    firetemple: { n: 'fire-temple', grand: 'the Summit Fire', w: pl => peopleOf(pl) === 'Qotiro' ? 4 : 0, why: 'so that its fire could be seen from every town around' },
    exchange: { n: 'great exchange', grand: 'the Grand Exchange', w: pl => factsAt(pl.name, ['tradeRouteHall', 'marketFounded', 'tradeGrain'], 60).length * .3,
      why: 'where merchants and money-changers could meet under one roof' },
    colossus: { n: 'colossus', grand: 'the Colossus',
      w: pl => W.facts.filter(x => x.verb === 'legendDied' && x.place === pl.name && x.kind === 'hero').length * 1.5 + (W.facts.some(x => x.verb === 'realmFounded'
      && x.place === pl.name) ? 1 : 0), why: 'to the memory of the great' },
    lighthouse: { n: 'lighthouse', grand: 'the Great Light', w: pl => pl.coast ? 1 + factsAt(pl.name, ['seaStorm', 'lostAtSea', 'stormStruck'], null).length * .4 : 0,
      why: 'after too many boats were lost on the rocks' },
  };
  const NAT = [ /* natural features a town grew up around */
    { k: 'sinkhole', n: 'the Deep Sink', text: 'a sinkhole wider than the town square, so deep no one has seen its floor', ok: pl => !pl.coast },
    { k: 'waterfall', n: 'the falls', text: 'a waterfall that drops from the cliff above the town into a deep pool', ok: pl => (pl.hab || []).some(h => h === 'hills' || h === 'high') },
    { k: 'springs', n: 'the hot springs', text: 'hot springs that steam all winter; the sick come from far away', ok: () => true },
    { k: 'arch', n: 'the stone arch', text: 'a natural arch of rock tall enough for a boat to sail under', ok: pl => pl.coast },
    { k: 'tree', n: 'the old giant', text: 'a tree older than any people on the island, its roots running under half the houses', ok: pl => !pl.coast },
    { k: 'pillar', n: 'the standing pillar', text: 'a single pillar of black rock standing out of the ground, warm to the touch', ok: () => true },
    { k: 'cave', n: 'the cave-mouth', text: 'a cave-mouth under the town, its passages running further than anyone has followed', ok: pl => (pl.hab || []).some(h => h === 'hills' || h === 'high') },
    { k: 'bones', n: 'the cliff bones', text: 'the bones of some enormous animal set in the cliff face, older than memory', ok: pl => pl.coast || (pl.hab || []).includes('hills') },
  ];
  const nameOf = (lm, grand) => grand ? `${BUILT[lm.kind].grand} of ${lm.place}` : `the ${BUILT[lm.kind].n} of ${lm.place}`;
  const push = (lm, y, t, fct) => lm.history.push({ y, t, fact: fct ?? null });
  function make(o) { const lm = { id: W.landmarks.length, invest: 0, state: 'standing', history: [], grand: false, ...o }; W.landmarks.push(lm); return lm; }
  /* a place made by magic (goals_made.js) is a landmark of its town like any other: what ruins one ruins the other */
  EXT.addLandmark = o => { const lm = make({ strange: true, built: W.year, ...o }); push(lm, lm.built, o.how); return lm; };
  EXT.ruinMade = (id, how) => { const lm = W.landmarks.find(l => l.made === id); if (lm && lm.state !== 'ruined') { lm.state = 'ruined'; push(lm, W.year, how); } };
  // ---- natural features, present from the start (about one town in six)
  for (const pl of Object.values(W.places)) { if (pl.swallowed || LR() > .17) continue; const opts = NAT.filter(n => n.ok(pl)); if (!opts.length) continue; const n = lp(opts);
    const lm = make({ kind: n.k, natural: true, place: pl.name, name: n.n, text: n.text, built: null, by: null }); push(lm, null, 'there before the town was'); }
  // ---- who holds the grand title: recomputed whenever something is built or ruined
  function regrand(kind, y, causeLm) { const c = W.landmarks.filter(l => l.kind === kind && !l.natural && !l.strange && !['ruined'].includes(l.state));
    if (!c.length) { for (const l of W.landmarks.filter(l => l.kind === kind)) l.grand = false; return; }
    const top = c.sort((a, b) => b.invest - a.invest)[0]; const old = c.find(l => l.grand); if (old === top) return;
    for (const l of W.landmarks.filter(l => l.kind === kind)) l.grand = false; top.grand = true;
    if (old || c.length > 1) fact({ verb: 'landmarkGrand', place: top.place, size: 3, what: BUILT[kind].n, name: nameOf(top, true), old: old ? old.place : null,
      fac: W.places[top.place] && W.places[top.place].holder }); }
  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    // ---- what the year did to them, and the strange ones it made
    const from = W.lmSeen ?? 0; const now = W.facts.slice(from); W.lmSeen = W.facts.length;
    for (const x of now) { const pn = x.place;
      const here = W.landmarks.filter(l => l.place === pn && l.state !== 'ruined' && (l.built == null || l.built <= x.y) && !(l.history.length && l.history[l.history.length - 1].fact != null
      && l.history[l.history.length - 1].fact > x.id && l.built === x.y));
      const hit = (lm, chance, how) => { if (LR() > chance) return; lm.state = lm.state === 'damaged' && LR() < .4 ? 'ruined' : 'damaged';
        const fc = fact({ verb: lm.state === 'ruined' ? 'landmarkRuined' : 'landmarkDamaged', place: pn, size: 3, name: lm.name, how, fac: W.places[pn] && W.places[pn].holder });
        push(lm, x.y, `${lm.state} ${how}`, fc.id); if (lm.state === 'ruined' && lm.made != null) EXT.unmake(lm.made, how); if (lm.state === 'ruined' && lm.grand) regrand(lm.kind, W.year); };
      if (x.verb === 'placeTaken' && (x.dead || 0) >= 80) for (const lm of here.filter(l => !l.natural)) hit(lm, .25, `when ${x.fac} sacked the town`);
      if (x.verb === 'townFire') for (const lm of here.filter(l => !l.natural && ['library', 'exchange', 'college', 'arena'].includes(l.kind))) hit(lm, .2, 'in the fire');
      if (x.verb === 'quakeStruck') for (const lm of here.filter(l => !l.natural || l.kind === 'pillar' || l.kind === 'arch')) hit(lm, ['tower', 'colossus', 'lighthouse', 'arch',
        'pillar'].includes(lm.kind) ? .5 : .25, `in ${x.what}`);
      if (x.verb === 'stormStruck') for (const lm of here.filter(l => l.kind === 'lighthouse' || l.kind === 'arch')) hit(lm, .5, `in ${x.what}`);
      if (['swallowed', 'cataLost'].includes(x.verb)) for (const lm of here) { lm.state = 'ruined';
        if (lm.made != null) EXT.unmake(lm.made, 'lost with the town'); push(lm, x.y, x.verb === 'swallowed' ? `lost with the town to ${x.zone}` : `lost with the town in ${x.what}`, x.id);
          if (lm.grand) regrand(lm.kind, W.year); }
      // strange landmarks, made by events
      const makeStrange = (k, name, text, how) => { if (W.landmarks.some(l => l.place === pn && l.kind === k)) return;
        const lm = make({ kind: k, strange: true, place: pn, name, text, built: x.y, by: null });
        const fc = fact({ verb: 'landmarkFormed', place: pn, size: 4, name, text, how, cause: x.id, fac: W.places[pn] && W.places[pn].holder }); push(lm, x.y, how, fc.id); };
      if (!pn || !W.places[pn] || W.places[pn].swallowed) continue;
      if (x.verb === 'quakeStruck' && LR() < .25) makeStrange('hole', 'the Great Hole',
        'a pit the quake opened in the middle of the town, so deep no one has seen its floor; the town now stands around its rim', `${x.what} opened the ground in the middle of the town`);
      if (x.verb === 'delveCollapsed' && LR() < .5) makeStrange('hole', 'the Fallen Ground', 'where the old workings collapsed, the ground fell in and left a great pit beside the town',
        'the old workings under the town collapsed and the ground fell in');
      if (x.verb === 'workingWentWrong' && LR() < .15) { const glass = LR() < .5;
        makeStrange(glass ? 'glass' : 'stone', glass ? 'the Glass Street' : 'the Stone Street',
        glass ? 'a street fused to glass, every door and cobble' : 'a street turned to stone, with the shapes of those caught in it still standing',
        `a working ${x.what ? '(' + String(x.what).replace(/^to /, 'meant to ') + ') ' : ''}went wrong`); }
      if (x.verb === 'legendHunt' && x.win && LR() < .5) makeStrange('bones', `the bones of ${x.beast}`, `the bones of ${x.beast}, raised in the square where everyone can see them`,
        `the bones of ${x.beast} were brought in and raised in the square`);
      if (x.verb === 'stormStruck' && (x.boats || 0) >= 6 && LR() < .3) makeStrange('wreck', 'the Wreck', 'a great ship the storm threw up the beach, now lived in like a house',
        `${x.what} threw a great ship up onto the beach`);
      if (x.verb === 'memorialRaised' && /lamp/.test(x.what || '') && LR() < .3) makeStrange('lamp', 'the Undying Lamp',
        `${x.what} for ${x.snap && x.snap.target ? x.snap.target.name : 'the dead'}, kept burning ever since`,
        `${x.what} was raised for ${x.snap && x.snap.target ? x.snap.target.name : 'the dead'}, and has burned ever since`);
      if (x.verb === 'flood' && x.coastal && (x.lost || 0) >= 30 && LR() < .25) makeStrange('sunken', 'the Drowned Street',
        'a street the sea took and never gave back; its roofs show at low tide', 'the sea came in and kept a street of the town');
    }
    // ---- building and enlarging
    for (const f of Object.values(W.factions).filter(f => !f.gone && !f.player && f.places.length)) {
      const t = taxYear(f); if (!t) continue;
      for (const pn of f.places) { const pl = W.places[pn]; if (!pl || pl.swallowed || !big(pl)) continue;
        const here = W.landmarks.filter(l => l.place === pn && !['ruined'].includes(l.state));
        const built = here.filter(l => !l.natural && !l.strange);
        const want = built.length === 0 ? .014 : built.length === 1 ? .002 : .0005; if (LR() > want * (f.coin > t ? 1.6 : .8)) continue;
        const ks = Object.entries(BUILT).map(([k, d]) => [k, d.w(pl) * (here.some(l => l.kind === k) ? 0 : 1)]).filter(x => x[1] > 0); if (!ks.length) continue;
        let r = LR() * ks.reduce((s, x) => s + x[1], 0), k = ks[0][0]; for (const [kk, w] of ks) { if ((r -= w) < 0) { k = kk; break; } }
        const cost = Math.round(t * (.6 + LR() * 1.2)); const paid = EXT.spend ? EXT.spend(f, cost, 'a ' + BUILT[k].n, LR() < .5) : null; if (!paid) continue;
        const lm = make({ kind: k, place: pn, built: W.year, by: f.name, invest: cost, name: null });
        const fc = fact({ verb: 'landmarkBuilt', fac: f.name, actor: f.leader, place: pn, size: 4, what: BUILT[k].n, why: [BUILT[k].why], amount: cost, how: paid.how, lender: paid.from || null });
        lm.name = nameOf(lm, false); push(lm, W.year, `built by ${f.name}, ${BUILT[k].why}`, fc.id); regrand(k, W.year, lm); }
      // a rich people pours more into one they already have, sometimes to outdo another town's
      const mine = W.landmarks.filter(l => !l.natural && !l.strange && l.state !== 'ruined' && W.places[l.place] && W.places[l.place].holder === f.name
        && W.year - (l.lastWorkY ?? l.built ?? -99) >= 15);
      if (mine.length && f.coin > t * 1.2 && LR() < .04) { const lm = lp(mine); const cost = Math.round(t * (.4 + LR() * .8)); f.coin -= cost; lm.invest += cost;
        const was = lm.grand; const fc = fact({ verb: 'landmarkEnlarged', fac: f.name, actor: f.leader, place: lm.place, size: 3, what: BUILT[lm.kind].n, amount: cost,
          restored: lm.state === 'damaged' }); lm.lastWorkY = W.year;
          push(lm, W.year, lm.state === 'damaged' ? `restored and enlarged by ${f.name}` : lp([`a new wing added by ${f.name}`, `enlarged by ${f.name}`, `rebuilt grander by ${f.name}`,
          `raised higher by ${f.name}`]), fc.id); lm.state = 'standing'; regrand(lm.kind, W.year, lm); }
    }
    // restoring the damaged
    for (const lm of W.landmarks.filter(l => l.state === 'damaged' && !l.natural)) { const pl = W.places[lm.place]; const f = pl && W.factions[pl.holder]; if (!f || LR() > .1) continue;
      const cost = Math.round(taxYear(f) * .4); if (f.coin < cost) continue; f.coin -= cost; lm.invest += cost * .5; lm.state = 'standing';
      const fc = fact({ verb: 'landmarkRestored', fac: f.name, actor: f.leader, place: lm.place, size: 3, name: lm.name, amount: cost }); push(lm, W.year, `restored by ${f.name}`, fc.id); }
    // names follow the grand title
    for (const lm of W.landmarks) if (BUILT[lm.kind] && !lm.natural && !lm.strange) lm.name = nameOf(lm, lm.grand);
  });
})();
