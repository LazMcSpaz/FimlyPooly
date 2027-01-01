const rnd = HELP.dice(10069, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Beasts and the world's calamity (epic tier, step 1).
// The calamity's zone creeps into the border places unless held back (by paying its order, burning it back, or a great rite);
// a place it reaches is swallowed and lost. Beasts come in three tiers: lesser (everyday), great (rare, named), legend (unique).
// They take herds, kill people where they hunt, close roads, and make factions hunt, hire, feed, abandon or call a great hunt.
(() => {
  const { CALAMITIES, ZONE_BORDER, BEASTS } = require('./data');
  const ck = process.env.CALAMITY || wpick(Object.entries(CALAMITIES).map(([k, v]) => ({ k, w: v.w }))).k;
  const CAL = CALAMITIES[ck];
  const Z = W.zone = { kind: ck, ...CAL, border: new Set(ZONE_BORDER), creepAt: {}, order: CAL.order ? { name: CAL.order, str: 5, purse: 0, begY: -99 } : null, marks: {} };
  Z.rate = (Z.rate || 0) * K.overgrowth;
  for (const pn of ZONE_BORDER) Z.creepAt[pn] = CAL.rate ? 2 + rnd() * 2 : 0;
  for (const pl of Object.values(W.places)) pl.land0 = pl.land;
  EXT.zoneName = Z.zone; EXT.zoneEdge = () => [...Z.border].filter(n => W.places[n] && !W.places[n].swallowed);
  fact({ verb: 'calamity', place: null, size: 0, zone: Z.zone, desc: Z.desc, border: [...Z.border], order: Z.order && Z.order.name });

  // ---------------- the calamity creeps ----------------
  const zoneDist = pn => Math.min(9, ...EXT.zoneEdge().map(b => EXT.placeDist(pn, b) + 1));
  EXT.zoneDist = zoneDist;
  function swallow(pn) {
    const pl = W.places[pn]; const f = W.factions[pl.holder]; pl.lastHolder = pl.holder || pl.lastHolder; pl.swallowedY = W.year; pl.swallowed = true; pl.changedY = W.year; Z.border.delete(pn);
    let fled = null;
    if (f) { f.places = f.places.filter(x => x !== pn); const lost = Math.round(pl.size * .3); f.size = Math.max(0, f.size - lost); fled = f.places[0] || null;
      for (const p of members(f).filter(p => p.place === pn)) p.place = fled; if (!f.places.length) f.homeless = true; }
    for (const o of (W.objects || []).filter(o => o.place === pn && !P(o.holder))) o.lostIn = Z.zone;
    const drove = live().find(b => b.tier === 'legend' && b.def.creep && b.ground === pn);
      fact({ verb: 'swallowed', fac: f ? f.name : null, place: pn, size: 6, zone: Z.zone, fled, lost: f ? Math.round(pl.size * .3) : 0, why: drove ? [drove.name + ' crawled through it'] : [] });
    pl.holder = null; pl.size = 0; pl.land = 0; pl.lord = null;
    // beasts there go with the zone or move to the nearest place still standing
    for (const b of (W.beasts || []).filter(b => !b.dead && !b.asleep && (b.lair === pn || b.ground === pn))) { if (b.tier === 'lesser') { b.dead = W.year; continue;
      } const nx = NEIGHBOURS.flatMap(([x, y]) => x === pn ? [y] : y === pn ? [x] : []).filter(n => !W.places[n].swallowed && (!b.def.sea || W.places[n].coast));
      if (nx.length) b.lair = b.ground = nx[0]; else { b.dead = W.year; } }
    for (const [x, y] of NEIGHBOURS) { const n = x === pn ? y : y === pn ? x : null; if (n && !W.places[n].swallowed && !Z.border.has(n)) { Z.border.add(n); Z.creepAt[n] = Z.creepAt[n] || 0; } }
    Z.restY = W.year + 15; /* having fed, it is slow for a while */
  }
  HOOKS.economy.push(() => {
    if (W.season !== 1 || !Z.rate) return;
    const o = Z.order;
    if (o) { o.str = Math.max(0, o.str - .25); const spend = Math.min(o.purse, DAY * 1500); o.purse -= spend; o.str = Math.min(10, o.str + spend / (DAY * 1500)); }
    const surge = rnd() < 1 / 25;
    if (surge) fact({ verb: 'zoneSurge', place: null, size: 4, zone: Z.zone, creep: Z.creep, text: Array.isArray(Z.surge) ? Z.surge[(Z.surgeN = (Z.surgeN || 0) + 1) % Z.surge.length] : Z.surge });
    const near5 = [], near8 = [];
    for (const pn of EXT.zoneEdge()) {
      const pl = W.places[pn];
      if ((pl.warded || 0) > W.year) { Z.creepAt[pn] = 0; continue; } /* a great ward holds */
      Z.creepAt[pn] = (Z.creepAt[pn] || 0) + Z.rate * (EXT.creepMult ? EXT.creepMult(pn) : 1) * (.6 + rnd() * .8) * (1 - (o ? o.str : 0) / 15) * ((Z.creepAt[pn]
        || 0) >= 6 ? 1.3 : 1) * ((Z.restY || 0) > W.year ? .5 : 1) + (surge ? 1.5 + rnd() : 0);
      const c = Z.creepAt[pn]; pl.land = pl.land0 * (1 - Math.min(.6, c * .05)) * ((pl.burnY || -9) === W.year ? .85 : 1);
      const mk = pn + '|'; if (c >= 8 && !Z.marks[mk + 8]) { Z.marks[mk + 8] = Z.marks[mk + 5] = 1; near8.push(pn); } else if (c >= 5 && !Z.marks[mk + 5]) { Z.marks[mk + 5] = 1; near5.push(pn); }
      if (c >= 10) swallow(pn);
      if (c < 3) { delete Z.marks[mk + 5]; delete Z.marks[mk + 8]; }
    }
    if (near5.length) fact({ verb: 'zoneNear', place: near5.length === 1 ? near5[0] : null, places: near5, size: 3, zone: Z.zone, creep: Z.creep, stage: 5 });
    if (near8.length) fact({ verb: 'zoneNear', place: near8.length === 1 ? near8[0] : null, places: near8, size: 4, zone: Z.zone, creep: Z.creep, stage: 8 });
    // the order begs the lords for help when it is weak
    if (o) o.str = Math.min(10, o.str + .15); /* its own lands and gifts from the faithful */
    if (o && o.str < 3 && W.year - o.begY >= 15) {
      o.begY = W.year; const gave = [], refused = [];
      for (const f of EXT.facs()) { if (!f.places.length) continue; const d = Math.min(...f.places.map(zoneDist)); if (d > 2) continue;
        if (W.year - (f.heldY || -99) <= 2) { gave.push(f.name); continue; } const l = leaderOf(f);
        const yes = f.coin > DAY * 1500 && rnd() < clamp(.3 * l.vals.order * (l.faiths ? l.faiths[0].dev : 1) * (d <= 1 ? 1.6 : 1), .1, .85);
        if (yes) { const amt = Math.round(Math.min(f.coin * .1, DAY * 900)); f.coin -= amt; o.purse += amt; gave.push(f.name); } else refused.push(f.name); }
      if (gave.length + refused.length) fact({ verb: 'orderBegs', place: null, size: 3, order: o.name, creep: Z.creep, gave, refused });
    }
  });
  // factions on the border hold the zone back
  GOALS.holdZone = { who: 'f', maxAge: 8, done: a => !a.places.some(pn => (Z.creepAt[pn] || 0) >= 3 && Z.border.has(pn)) };
  const worstEdge = a => a.places.filter(pn => Z.border.has(pn)).sort((x, y) => (Z.creepAt[y] || 0) - (Z.creepAt[x] || 0))[0];
  HOOKS.cands.push((f, cands) => { if (!Z.rate || W.year - (f.heldY || -99) < 5) return; const pn = worstEdge(f);
    if (pn && K.defence > 0 && Z.creepAt[pn] >= Math.min(9.5,
    4.5 / K.defence) && (4.5 / K.defence <= 9.5 || rnd() < K.defence * 2) && !f.goals.some(g => g.type === 'holdZone')) cands.push({ type: 'holdZone', target: null,
    cause: Z.creep + ' at ' + pn + ' (' + Z.creepAt[pn].toFixed(0) + ' of 10)' }); });
  HOOKS.score.holdZone = (m, f) => { const pn = worstEdge(f); return (pn ? Z.creepAt[pn] / 3 : 0) * (m.place === pn ? 1.6 : 1) * m.vals.order; };
  HOOKS.commons.holdZone = f => { const pn = worstEdge(f); return pn ? Z.creepAt[pn] / 2.5 : 0; };
  const held = (a, pn, by) => { const c = Z.creepAt[pn]; Z.creepAt[pn] = Math.max(0, c - by * (c >= 7 ? .5 : 1)); a.heldY = W.year; };
  const seen = (a, k, yrs) => { a.zoneSeen = a.zoneSeen || {}; const q = W.year - (a.zoneSeen[k] ?? -99) < yrs; if (!q) a.zoneSeen[k] = W.year; return q; };
  recipe({ goal: 'holdZone', key: 'hold.pay', who: 'f', time: 1, cost: DAY * 1500, ok: a => !!Z.order && a.coin >= DAY * 1500,
    w: a => mult(leaderOf(a).vals.order, a.coin > taxYear(a) ? 1.5 : .7),
    steps: [a => { const pn = worstEdge(a); if (!pn) return 'done'; a.coin -= DAY * 1500; Z.order.purse += DAY * 1000; held(a, pn, 2);
      fact({ verb: 'holdPaid', fac: a.name, actor: a.leader, place: pn, size: 2, order: Z.order.name, creep: Z.creep, quiet: seen(a, 'pay', 25) }); return 'done'; }] });
  recipe({ goal: 'holdZone', key: 'hold.burn', who: 'f', time: 2, cost: 0, ok: () => !!Z.burn,
    w: a => mult(leaderOf(a).vals.order, ck === 'blight' ? 1 / leaderOf(a).vals.mercy : 1),
    steps: [a => { const pn = worstEdge(a); if (!pn) return 'done'; const pl = W.places[pn]; pl.burnY = W.year + 1; held(a, pn, 2.5); let lost = 0;
      if (ck === 'blight') { lost = Math.round(pl.size * .04); pl.size -= lost; a.size = Math.max(0, a.size - lost);
      } fact({ verb: 'holdBurn', fac: a.name, actor: a.leader, place: pn, size: 3, text: Z.burn, lost, tags: ck === 'blight' ? 'driveOut' : undefined, quiet: seen(a, 'burn', 25) });
      return 'done'; }] });
  const ritualist = a => members(a).filter(p => !p.captive && age(p) >= PEOPLES[p.people].adult && (p.faiths[0].dev >= 1.25 || p.risen === 'prophet' || p.risen === 'healer')).sort((x,
    y) => y.faiths[0].dev - x.faiths[0].dev)[0];
  recipe({ goal: 'holdZone', key: 'hold.rite', who: 'f', time: 2, cost: DAY * 300, ok: a => !!Z.rite && !!ritualist(a),
    w: a => mult(leaderOf(a).vals.piety, 1.2),
    steps: [a => { const pn = worstEdge(a); const r = ritualist(a); if (!pn || !r) return 'fail'; r.place = pn; const back = rnd() < .15;
      if (back) { fact({ verb: 'riteBacklash', fac: a.name, actor: r.id, place: pn, size: 4, rite: Z.rite }); kill(r, 'backlash'); held(a, pn, 1); return 'done'; }
      held(a, pn, 3.5); if (EXT.addRenown) EXT.addRenown(r, 3, 'rite'); else r.renown = (r.renown || 0) + 2; r.rep[a.name] = clamp((r.rep[a.name] || 0) + 2, -10, 10);
        fact({ verb: 'riteHeld', fac: a.name, actor: r.id, place: pn, size: 3, rite: Z.rite, creep: Z.creep, quiet: seen(a, 'rite', 15) }); return 'done'; }] });

  // ---------------- beasts ----------------
  const B = W.beasts = [];
  const live = () => B.filter(b => !b.dead && !b.asleep);
  EXT.beasts = live;
  const habOf = pn => (W.places[pn] && W.places[pn].hab) || ['plains'];
  const fits = (def, pn) => !def.hab || def.hab.some(h => habOf(pn).includes(h));
  const where = def => { const ps = Object.values(W.places).filter(pl => !pl.swallowed && fits(def, pl.name) && (!def.under || pl.size > 1000)); if (!ps.length) return null;
    if (!EXT.wildWeight) return pick(ps).name; const ws = ps.map(pl => EXT.wildWeight(pl)); let r = rnd() * ws.reduce((s, v) => s + v, 0); for (let i = 0; i < ps.length; i++) { r -= ws[i];
      if (r <= 0) return ps[i].name; } return ps[ps.length - 1].name; }; /* beasts come where the wild larder has failed (goals_wild.js) */
  const LAIRWORD = { forest: 'in the woods near', hills: 'in the crags above', high: 'on the heights above', bog: 'in the fens of', coast: 'in the waters off', plains: 'in the country around' };
  const bn = b => b.name || b.kind;
  const notice = b => { if (b.tier !== 'lesser' || b.noticed) return; b.noticed = true;
    fact({ verb: 'lesserNoticed', place: b.ground || b.lair, size: 1, beast: b.kind, beastId: b.id, fromZone: !!b.fromZone, zone: b.def.zoneName || Z.zone }); };
  EXT.noticeBeast = notice;
  EXT.spawnBeast = (tier, def, pn, fromZone) => spawn(tier, def, pn, fromZone);
  function spawn(tier, def, pn, fromZone) {
    const b = { id: B.length, tier, kind: def.kind || def.name, name: tier === 'legend' ? def.name : null, def, lair: pn, ground: pn, str: def.str * (.85 + rnd() * .3), born: W.year,
      until: W.year + (tier === 'lesser' ? 1 + Math.floor(rnd() * 3) : tier === 'great' ? 10 + Math.floor(rnd() * 15) : 6 + Math.floor(rnd() * 15)), toll: 0, named: 0, fed: {}, fromZone,
      knownY: W.year + (tier === 'legend' ? 2 : 1) + Math.floor(rnd() * 3) };
    B.push(b);
    if (tier !== 'lesser') fact({ verb: tier === 'legend' ? 'legendCame' : 'beastCame', place: pn, size: tier === 'legend' ? 6 : 4, beast: bn(b), beastId: b.id, text: def.text,
      lairWord: fromZone ? 'came out of ' + (def.zoneName || Z.zone) + ' and made its lair near' : 'made its lair ' + LAIRWORD[(def.hab || habOf(pn)).find(h => habOf(pn).includes(h))
      || 'plains'], roams: !!def.roams, how: def.roams ? 'seen' : def.under ? 'under' : def.sea ? 'sea' : def.walls ? 'woke' : def.cal ? 'zone' : 'lair', zone: Z.zone, why: [] });
    return b;
  }
  function spawnTick() {
    const lesser = live().filter(b => b.tier === 'lesser'), great = live().filter(b => b.tier === 'great'), legend = live().filter(b => b.tier === 'legend');
    if (lesser.length < 3 && rnd() < .3 * K.beasts * (EXT.wildPress ? EXT.wildPress('lesser') : 1)) { const edge = EXT.zoneEdge();
      if (Z.rate && edge.length && rnd() < .4) spawn('lesser', BEASTS.zoneLesser[ck], pick(edge), true); else { const def = pick(BEASTS.lesser); const pn = where(def);
      if (pn) spawn('lesser', def, pn); } }
    if (great.length < 1 + (rnd() < .1 ? 1 : 0) && W.year - (W.greatEndY || -99) >= 8 && rnd() < (+process.env.GREAT
      || .028) * K.beasts * (EXT.wildPress ? EXT.wildPress('great') : 1)) { const edge = EXT.zoneEdge();
      if (Z.rate && edge.length && rnd() < .2) spawn('great', BEASTS.zoneGreat[ck], pick(edge), true); else { const def = pick(BEASTS.great); const pn = where(def);
      if (pn) spawn('great', def, pn); } }
    const LR = +process.env.LEGEND || .005;
    if (!legend.length && B.filter(b => b.tier === 'legend').length < 2 && W.year - (W.legendY || -99) >= 40 && rnd() < LR) { W.legendY = W.year;
      const asleep = B.filter(b => b.asleep && W.year - b.asleep > 60);
      if (asleep.length && rnd() < .5) { const b = pick(asleep); b.asleep = null; b.until = W.year + 6 + Math.floor(rnd() * 12);
        fact({ verb: 'legendWoke', place: b.lair, size: 6, beast: b.name, beastId: b.id }); return; }
      const opts = BEASTS.legend.filter(d => (!d.cal || d.cal === ck) && !B.some(b => b.kind === d.name)); if (!opts.length) return;
      const def = pick(opts); const pn = def.cal ? (pick(EXT.zoneEdge()) || where(def)) : where(def); if (pn) spawn('legend', def, pn, !!def.cal);
    }
  }
  const RATE = { lesser: .006, great: .05, legend: .08 };
  function harm(b) {
    // where it hunts: the lair, unless its holder feeds it; then the nearest unfed neighbour
    if (b.def.roams) { const ps = Object.values(W.places).filter(pl => pl.holder && !pl.swallowed && (!b.def.sea || pl.coast)); if (ps.length) b.lair = b.ground = pick(ps).name; }
    const holder = W.places[b.lair] && W.places[b.lair].holder;
    let ground = b.lair; const feeder = holder && (b.fed[holder] || 0) >= W.year ? holder : null;
    if (feeder) { const next = NEIGHBOURS.flatMap(([x,
      y]) => x === b.lair ? [y] : y === b.lair ? [x] : []).map(n => W.places[n]).filter(pl => pl && pl.holder && pl.holder !== feeder && !((b.fed[pl.holder] || 0) >= W.year) && !pl.swallowed
      && (!b.def.sea || pl.coast)); const stay = next.find(pl => pl.name === b.ground); ground = stay ? stay.name : next.length ? pick(next).name : null;
      if (ground && b.turnedOn !== W.places[ground].holder) { b.turnedOn = W.places[ground].holder; b.turnedSeen = b.turnedSeen || {}; const tq = !!b.turnedSeen[feeder + '|' + b.turnedOn];
        b.turnedSeen[feeder + '|' + b.turnedOn] = 1; L(b.turnedOn, feeder).griev = Math.min(10, peek(b.turnedOn, feeder).griev + 2);
        const tf = fact({ verb: 'beastTurned', fac: feeder, tfac: b.turnedOn, place: ground, size: 3, beast: bn(b), beastId: b.id, harmFaction: b.turnedOn, quiet: tq });
        if (!tq) addWrongDirect(b.turnedOn, feeder, 'harm', 3, tf.id); } }
    b.ground = ground; if (!ground) return;
    const pl = W.places[ground]; const f = W.factions[pl.holder]; if (!f || f.gone) return;
    const k = b.tier === 'lesser' ? 1 : b.tier === 'great' ? 4 : 10;
    const left = (W.year - (pl.abandonedY || -99) < 10 ? .4 : 1) * (EXT.beastbane ? EXT.beastbane(f.name) : 1); /* little is left to take from land given up to it; a beastbane relic keeps it off */
    const lostCoin = Math.round(Math.min(f.coin * .02 * k / 4, DAY * 40 * k * b.str / 4) * left); f.coin -= lostCoin; f.grain = Math.max(0, f.grain - f.size * .02 * k / 4);
    if (b.tier !== 'lesser') { const lost = Math.round(pl.size * (b.tier === 'great' ? .004 : b.def.under ? .03 : .015)); pl.size -= lost; f.size = Math.max(0, f.size - lost);
      const T = W.townFled = W.townFled || {}; const t = T[ground] = T[ground] || { start: pl.size + lost, shown: {} }; if (W.year - (t.lastY ?? W.year) > 20) { t.start = pl.size + lost;
        t.shown = {}; } t.lastY = W.year;
      for (const step of [.25, .5]) { if (!t.shown[step] && pl.size <= t.start * (1 - step)) { t.shown[step] = 1;
        fact({ verb: 'townEmptying', fac: f.name, place: ground, size: 3, beast: bn(b), beastId: b.id, share: step }); } } }
    if (EXT.herdTake && !b.def.under) EXT.herdTake(ground, .012 * k * left); /* it takes from the herds before anything else (2026-12-18) */
    b.toll += Math.round(k * (1 + rnd() * 2)); f.beastHarm = f.beastHarm || {}; f.beastHarm[b.id] = (f.beastHarm[b.id] || 0) + 1; f.beastHarmY = f.beastHarmY || {}; f.beastHarmY[b.id] = W.year;
    // a named person who lives there may be taken
    if (rnd() < RATE[b.tier] * left && !(EXT.madeStops && EXT.madeStops('beast', { place: ground, beast: bn(b) }))) { const vs = alive().filter(p => p.place === ground && !p.captive
      && age(p) >= 12 && !(b.tier === 'lesser' && p.offices.length));
      if (vs.length) { const v = pick(vs); notice(b);
      fact({ verb: 'beastKill', target: v.id, place: ground, size: b.tier === 'lesser' ? 2 : 3, beast: bn(b), beastId: b.id, song: !!b.def.song, raises: !!b.def.raises, zone: Z.zone });
      kill(v, 'beast'); b.named++; b.victims = [...(b.victims || []), v.id];
      for (const kk of kin(v)) if (kk.vals.honour > 1 && age(kk) >= PEOPLES[kk.people].adult && b.tier !== 'legend' && rnd() < .5) addGoal(kk, 'slayBeast', null,
      ['the death of ' + v.name + ' (' + (kk.parents.includes(v.id) ? 'parent' : kk.spouse === v.id ? 'spouse' : 'kin') + ')'], { beast: b.id }); } }
    // legends change the land
    if (b.tier === 'legend') {
      if (b.def.creep && Z.rate && W.season === 2 && Z.border.has(ground) && !((W.places[ground].warded || 0) > W.year)) Z.creepAt[ground] = (Z.creepAt[ground]
        || 0) + b.def.creep / 3 * ((Z.restY || 0) > W.year ? .5 : 1);
      if (b.def.walls && pl.walls > 0 && !b.cracked) { b.cracked = true; pl.walls--; fact({ verb: 'wallsCracked', place: ground, size: 4, beast: bn(b), beastId: b.id, harmFaction: f.name }); }
      if (b.def.sea) W.seaShutY = W.year;
    } else if (b.def.sea && b.tier === 'great') W.seaShutY = W.year;
    // great beasts get a name once they are feared
    if (b.tier === 'great' && !b.name && (b.named >= 1 || b.toll >= 40 || W.year - b.born >= 4) && b.def.names) { const free = b.def.names.filter(nm => !B.some(o => o !== b
      && o.name === nm)); b.name = free.length ? pick(free) : pick(b.def.names) + ' the Younger'; fact({ verb: 'beastNamed', place: b.lair, size: 3, beast: b.kind, name: b.name, beastId: b.id }); }
  }
  HOOKS.economy.push(() => {
    if (W.season === 2) spawnTick();
    for (const b of live()) {
      if (W.year >= b.until) { if (b.tier === 'legend') { b.asleep = W.year; W.legendY = W.year;
        fact({ verb: 'legendSlept', place: b.lair, size: 4, beast: b.name, beastId: b.id, toll: b.toll, namedToll: b.named, years: W.year - b.born,
        how: b.def.roams ? 'seen' : b.def.under ? 'under' : b.def.sea ? 'sea' : b.def.walls ? 'woke' : b.def.cal ? 'zone' : 'lair', zone: Z.zone }); } else { b.dead = W.year;
        if (b.tier === 'great') W.greatEndY = W.year;
        if (b.tier === 'great') fact({ verb: 'beastGone', place: b.lair, size: 2, beast: bn(b), beastId: b.id, toll: b.toll, namedToll: b.named, years: W.year - b.born }); } continue; }
      if (b.tier === 'great') b.str += .06;
      harm(b);
    }
  });
  // fish: a sea beast keeps the boats in
  const fishMult = () => (W.seaShutY || -9) >= W.year ? .4 : 1; EXT.fishMult = fishMult;
  // roads: travellers pass beasts near either end of their road
  const gate0 = EXT.travelGate;
  EXT.travelGate = (a, g) => {
    const r = gate0(a, g); if (r !== 'wait' || !a.id) return r;
    const t = P(g.target); const tp = t ? t.place : null;
    const b = live().filter(b => b.tier !== 'lesser' && b.ground && (EXT.placeDist(b.ground, a.place) <= 0 || (tp && EXT.placeDist(b.ground, tp) <= 0))).sort((x, y) => y.str - x.str)[0];
    if (!b || rnd() > (b.tier === 'legend' ? .12 : .06)) return r;
    const dead = rnd() < .5; g.travelFor = null; fact({ verb: 'beastOnRoad', actor: a.id, place: tp || b.ground, size: 3, beast: bn(b), beastId: b.id, dead });
    if (dead) { kill(a, 'beast'); b.named++; } return 'caught';
  };
  EXT.beastHaul = (a, o) => 1 + live().filter(b => b.tier !== 'lesser' && b.ground && (a.places.some(n => EXT.placeDist(n, b.ground) <= 0) || o.places.some(n => EXT.placeDist(n,
    b.ground) <= 0))).length * .2;

  // ---------------- answers to beasts ----------------
  const bOf = g => B[g.beast];
  const gone = b => !b || b.dead || b.asleep;
  const odds = (base, b, mods) => ((b.def.unkillable && EXT.cata && EXT.cata() && EXT.cata().active) || ((b.def.deep || b.def.lured)
    && b.surfacedY !== W.year)) ? 0 : clamp(base * (b.def.str / b.str) + mods, .01, .9); /* the Rift's things cannot be killed while it is open */
  const sacred = (b, people) => b.def.sacred && b.def.sacred === people;
  EXT.slainBeast = (b, by) => slain(b, by);
  function slain(b, by, fac2, paid) {
    const last = W.facts[W.facts.length - 1]; if (last && last.beastId === b.id) { last.toll = b.toll; last.namedToll = b.named; last.years = W.year - b.born; }
    b.dead = W.year; b.slainBy = by && by.id; if (b.tier === 'great') W.greatEndY = W.year;
    const pts = b.tier === 'lesser' ? 1 : b.tier === 'great' ? 3.5 : 15;
    if (by && b.tier === 'great' && b.name) by.greatKill = b.name;
    if (by) { if (EXT.addRenown) EXT.addRenown(by, pts, 'beast'); else by.renown = (by.renown || 0) + pts; by.rep[by.faction] = clamp((by.rep[by.faction] || 0) + pts / 2 + 1, -10, 10); }
    // killing a sacred beast is an offence to the people who hold it sacred
    if (b.def.sacred) { const hunted = rf => W.facts.some(x => /^beast(Hunt|Slay|Champion)|hunt/i.test(x.verb) && (x.fac === rf.name || (P(x.actor) && P(x.actor).faction === rf.name))
      && (x.beast === bn(b) || x.target === b.id || x.beastId === b.id)); const angry = EXT.facs().filter(x => x.people === b.def.sacred && !hunted(x)); let firstF = null;
      for (const rf of angry) { const doer = fac2 || (by && fac(by));
      if (doer && doer !== rf && doer.people !== rf.people) { const others = angry.filter(x => x !== rf && x !== doer && x.people !== doer.people).map(x => x.name);
      const ff = fact({ verb: 'sacredSlain', fac: doer.name, tfac: firstF ? rf.name : [rf.name, ...others].join(', ').replace(/, ([^,]*)$/, ' and $1'), harmFaction: rf.name, place: b.lair,
      size: 3, beast: bn(b), people: rf.people, paid: !!paid, quiet: !!firstF }); firstF = firstF || ff; addWrongDirect(rf.name, doer.name, 'insult', 3, ff.id);
      L(rf.name, doer.name).griev = Math.min(10, peek(rf.name, doer.name).griev + 2);
      } else if (by && by.people === b.def.sacred) by.rep[by.faction] = clamp((by.rep[by.faction] || 0) - 4, -10, 10); } }
    for (const f of EXT.facs()) { if (f.beastHarm) delete f.beastHarm[b.id]; f.goals = f.goals.filter(g => g.beast !== b.id); }
  }
  WRONG.sacredSlain = f => 'the killing of ' + f.beast; WRONG.beastTurned = f => 'the turning of ' + f.beast.replace(/^a /, 'the ') + ' onto their land';
  // faction goal: be rid of the beast
  GOALS.beast = { who: 'f', maxAge: 16, done: (a, g) => gone(bOf(g)) || ((a.beastHarmY || {})[g.beast] || -9) < W.year - 3 };
  HOOKS.cands.push((f, cands) => { for (const b of live()) { const h = (f.beastHarm || {})[b.id] || 0;
    if (h >= (b.tier === 'legend' ? 3 : 2) && W.year - ((f.beastTry || {})[b.id] ?? -99) >= 2 && (b.fed[f.name] || 0) < W.year && !(b.tier === 'legend' && (b.brokeHunts || 0) >= 2
    && W.year - b.huntY < 15) && !f.goals.some(g => g.beast === b.id)) cands.push({ type: 'beast', target: null, beast: b.id,
    cause: bn(b) + (b.ground ? ' at ' + b.ground : '') + ' (' + b.toll + ' dead)' }); } });
  HOOKS.score.beast = (m, f, c) => { const b = B[c.beast]; const mine = m.place === b.ground;
    return (b.tier === 'lesser' ? .6 : b.tier === 'great' ? 1.8 : 3) * (mine ? 1.8 : 1) * (.6 + .4 * m.vals.honour); };
  HOOKS.commons.beast = (f, c) => { const b = B[c.beast]; return b.tier === 'lesser' ? .8 : b.tier === 'great' ? 2.5 : 4; };
  const captain = a => members(a).filter(p => !p.captive && !p.outlaw && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55 && p.id !== a.leader).sort((x,
    y) => (y.retainers + y.vals.honour * 4 + (y.renown || 0)) - (x.retainers + x.vals.honour * 4 + (x.renown || 0)))[0] || HELP.leaderOf(a);
  const huntOk = (a, g) => { const b = bOf(g); return b && !gone(b) && !sacred(b, a.people) && b.tier !== 'legend' && (b.tier === 'lesser' || W.year >= b.knownY); };
  recipe({ goal: 'beast', key: 'beast.hunt', who: 'f', time: 1, cost: 0, ok: huntOk,
    w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.3)),
    steps: [(a, g) => { const b = bOf(g); const c = captain(a); if (!c) return 'fail';
      const p = odds(b.tier === 'lesser' ? .7 : .14, b, clamp(Math.sqrt(baseStrength(a) / 250) - 1, -.2, .3) * .3 + (c.vals.honour - 1) * .1);
      const win = rnd() < p; const dead = !win && rnd() < (b.tier === 'lesser' ? .1 : .4); c.place = b.ground || b.lair;
      if (!(b.tier === 'lesser' && ((win && !b.named) || (!win && !dead)))) notice(b);
      fact({ verb: win ? 'beastHunted' : 'beastHuntFailed', fac: a.name, actor: c.id, place: b.ground || b.lair, size: b.tier === 'lesser' ? 2 : 4, beast: bn(b), beastId: b.id, tier: b.tier,
        dead, quiet: b.tier === 'lesser' && ((win && !b.named) || (!win && !dead)), sacredTo: b.def.sacred });
      if (dead) { kill(c, 'beast'); b.named++; }
      if (win) { slain(b, c, a); if (b.tier === 'great' && rnd() < .25 && EXT.rise) EXT.rise(a, 'hero', 'struck the killing blow against ' + bn(b), { place: b.lair }); return 'done'; }
      a.size = Math.max(0, a.size - (b.tier === 'lesser' ? 5 : 40)); (a.beastTry = a.beastTry || {})[b.id] = W.year; c.huntedY = W.year; a.goals = a.goals.filter(x => x !== g); return 'done'; }] });
  // hire a champion: a known fighter from anywhere, an outlaw (who is pardoned if it works), or one of the risen
  const champion = (a, b) => alive().filter(p => p.id !== a.id && p.id !== a.leader && !p.captive && p.legend !== 'villain' && W.year - (p.hiredY ?? -99) >= 1 && p.faction !== a.name
    && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55 && !p.offices.length && (p.outlaw || p.risen || (p.renown || 0) >= 2 || (p.retainers >= 6
    && p.vals.honour > 1.15)) && EXT.placeDist(p.place, b.ground || b.lair) <= 2).sort((x, y) => ((y.renown || 0) + y.retainers / 3) - ((x.renown || 0) + x.retainers / 3))[0];
  const fee = b => DAY * (b.tier === 'lesser' ? 80 : 600);
  recipe({ goal: 'beast', key: 'beast.hire', who: 'f', time: 1, cost: (a, g) => fee(bOf(g) || { tier: 'great' }), ok: (a, g) => huntOk(a, g) && a.coin >= fee(bOf(g)) && !!champion(a, bOf(g)),
    w: a => mult(1 / leaderOf(a).vals.honour, a.coin > taxYear(a) * .5 ? 1.3 : .8),
    steps: [(a, g) => { const b = bOf(g); const c = champion(a, b); if (!c) return 'fail'; const amt = fee(b); moveCoin(a, c, amt); c.hiredY = W.year;
      const p = odds(b.tier === 'lesser' ? .75 : .18, b, (c.retainers / 40) + (c.renown || 0) * .02 + (c.vals.honour - 1) * .1); const win = rnd() < p;
        const dead = !win && rnd() < (b.tier === 'lesser' ? .1 : .45); const pardon = win && c.outlaw;
      c.place = b.ground || b.lair; notice(b);
        fact({ verb: 'beastChampion', fac: a.name, actor: c.id, target: a.leader, place: b.ground || b.lair, size: b.tier === 'lesser' ? 2 : 4, beast: bn(b), beastId: b.id, amount: amt, win,
        dead, pardon, sacredTo: b.def.sacred });
      if (dead) { kill(c, 'beast'); b.named++; } if (win) { if (pardon) { c.outlaw = false; c.pardonedY = W.year; c.exiledFrom = null; L(a.name, c.id).griev = 0; } slain(b, c, a, true);
        return 'done'; } (a.beastTry = a.beastTry || {})[b.id] = W.year; return 'done'; }] });
  // feed it: leave herds out so it hunts elsewhere (the neighbours pay for it)
  recipe({ goal: 'beast', key: 'beast.feed', who: 'f', time: 1, cost: (a, g) => DAY * 200, ok: (a, g) => { const b = bOf(g);
    return b && b.tier !== 'lesser' && !b.def.machine && !b.def.under && !b.def.song && !b.def.roams && b.lair && W.places[b.lair] && W.places[b.lair].holder === a.name && a.coin >= DAY * 200; },
    w: a => mult(leaderOf(a).vals.mercy, 1 / leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'wary', 1.4)),
    steps: [(a, g) => { const b = bOf(g); a.coin -= DAY * 200; a.grain = Math.max(0, a.grain - a.size * .1); const first = !b.fed[a.name]; b.fed[a.name] = W.year + 3;
      fact({ verb: 'beastFed', fac: a.name, actor: a.leader, place: b.lair, size: 3, beast: bn(b), beastId: b.id, quiet: !first, sea: !!b.def.sea, fields: !!b.def.sacred,
      feed: b.def.feed || null }); return 'done'; }] });
  // give up the outlying land to it
  recipe({ goal: 'beast', key: 'beast.abandon', who: 'f', time: 1, cost: 0, ok: (a, g) => { const b = bOf(g);
    return b && b.tier !== 'lesser' && !b.def.roams && b.ground && W.places[b.ground].holder === a.name && a.places.length > 1 && !W.places[b.ground].abandonedY && ((a.beastHarm || {})[b.id]
    || 0) >= 4; },
    w: a => mult(leaderOf(a).vals.mercy, 1 / leaderOf(a).vals.honour, .7),
    steps: [(a, g) => { const b = bOf(g); const pl = W.places[b.ground]; const moved = Math.round(pl.size * .15); pl.size -= moved; pl.abandonedY = W.year; pl.land0 *= .8;
      fact({ verb: 'placeAbandoned', fac: a.name, actor: a.leader, place: pl.name, size: 4, beast: bn(b), beastId: b.id, moved }); return 'done'; }] });
  // a great hunt: call the neighbours in (the only way to bring down a legend without a legend of your own)
  recipe({ goal: 'beast', key: 'beast.greatHunt', who: 'f', time: 2, cost: 0, ok: (a, g) => { const b = bOf(g);
    return b && !gone(b) && b.tier !== 'lesser' && !sacred(b, a.people) && W.year >= b.knownY && W.year - (a.greatHuntY || -99) >= 4 && W.year - (b.huntY || -99) >= 4; },
    w: (a, g) => mult(bOf(g) && bOf(g).tier === 'legend' ? 3 : .8, leaderOf(a).vals.order),
    steps: [(a, g) => { const b = bOf(g); a.greatHuntY = b.huntY = W.year; const came = [a], refused = [];
      for (const o of EXT.facs()) { if (o === a) continue; const hurt = (o.beastHarm || {})[b.id] || 0;
        const near = Math.min(...(o.places.length ? o.places : [null]).map(n => n ? EXT.placeDist(n, b.ground || b.lair) : 9)); if (near > 2 && !hurt) continue;
        if ((b.fed[o.name] || 0) >= W.year) continue; if (sacred(b, o.people)) { refused.push(o.name); continue; }
        const yes = !a.wars.has(o.name) && feudLevel(a.name, o.name) < 2 && rnd() < clamp(.25 + hurt * .1 + peek(o.name, a.name).trust / 15 - peek(o.name,
          a.name).griev / 12 + (b.tier === 'legend' ? .2 : 0), .05, .9); (yes ? came : refused).push(o); }
      if (came.length < 2) { fact({ verb: 'greatHuntUnanswered', fac: a.name, actor: a.leader, place: b.ground || b.lair, size: 3, beast: bn(b), beastId: b.id,
        refused: refused.map(f => f.name || f), quiet: !!b.unanswered }); b.unanswered = true;
        for (const o of refused) if (o.name) L(a.name, o.name).griev = Math.min(10, peek(a.name, o.name).griev + 1); (a.beastTry = a.beastTry || {})[b.id] = W.year; return 'done'; }
      const power = came.reduce((s, f) => s + Math.sqrt(baseStrength(f) / 250), 0); const base = b.tier === 'legend' ? .025 : .16;
        const reach = !((b.def.unkillable && EXT.cata && EXT.cata() && EXT.cata().active) || ((b.def.deep || b.def.lured) && b.surfacedY !== W.year));
        const win = reach && rnd() < clamp(base * power * (b.def.str / b.str), .02, .85);
      const caps = came.map(captain).filter(Boolean); const fallen = caps.filter(() => rnd() < (win ? .15 : .3) * (b.tier === 'legend' ? 1.3 : 1)).slice(0, 3);
      fact({ verb: 'greatHunt', fac: a.name, actor: a.leader, place: b.ground || b.lair, size: b.tier === 'legend' ? 6 : 5, beast: bn(b), beastId: b.id, came: came.map(f => f.name),
        refused: refused.map(f => f.name || f), win, fallen: fallen.map(p => p.id), fallenNames: fallen.map(p => full(p)), leaders: caps.map(p => p.id) });
      for (const p of fallen) { kill(p, 'beast'); b.named++; }
      for (const o of refused) if (o.name) L(a.name, o.name).griev = Math.min(10, peek(a.name, o.name).griev + 1);
      for (const o of came) if (o !== a) { L(a.name, o.name).trust += 1; L(o.name, a.name).trust += .5; }
      if (win) { const best = caps.filter(p => !p.died).sort((x, y) => (y.retainers + y.vals.honour * 4) - (x.retainers + x.vals.honour * 4))[0]; slain(b, best || null, a);
        if (b.tier === 'legend') for (const p of caps.filter(p => !p.died)) EXT.addRenown ? EXT.addRenown(p, 5, 'beast') : (p.renown = (p.renown || 0) + 5); return 'done'; }
      b.brokeHunts = (b.brokeHunts || 0) + 1; (a.beastTry = a.beastTry || {})[b.id] = W.year; return 'done'; }] });
  // persons: kin of the dead go after it; the young go after it for a name
  GOALS.slayBeast = { who: 'p', maxAge: 24, done: (a, g) => gone(bOf(g)) };
  const nearBeast = a => live().filter(b => b.tier !== 'legend' && b.ground && EXT.placeDist(a.place, b.ground) <= 1 && !sacred(b, a.people)).sort((x, y) => y.str - x.str)[0];
  HOOKS.person.push(p => { if (p.goals.some(g => g.type === 'slayBeast') || p.captive) return; const b = nearBeast(p); if (!b || b.tier === 'lesser' && rnd() > .3) return;
    const young = age(p) < PEOPLES[p.people].life * .4 && age(p) >= PEOPLES[p.people].adult;
    if (young && p.retainers >= 2 && rnd() < .01 * Math.pow(p.vals.honour, 3) * (b.tier === 'great' ? 2 : 1)) addGoal(p, 'slayBeast', null, ['to win a name against ' + bn(b)], { beast: b.id }); });
  recipe({ goal: 'slayBeast', key: 'slay.hunt', who: 'p', time: 1, cost: 0, ok: (a, g) => { const b = bOf(g);
    return b && !gone(b) && b.ground && EXT.placeDist(a.place, b.ground) <= 2 && !a.outlaw && W.year - (a.huntedY ?? -99) >= 2 && (b.triedT || -9) < W.year * 4 + W.season - 1; },
    w: a => mult(a.vals.honour, a.vals.honour, a.temper === 'hard' ? 1.3 : 1),
    steps: [(a, g) => { const b = bOf(g); if (b.tier === 'legend') return 'fail';
      const p = odds(b.tier === 'lesser' ? .5 : .08, b, a.retainers * (b.tier === 'lesser' ? .025 : .01) + (a.vals.honour - 1) * .15 + (a.renown || 0) * .01); const win = rnd() < p;
      const dead = !win && rnd() < (b.tier === 'lesser' ? .15 : .5);
      a.place = b.ground; a.huntedY = W.year; b.triedT = W.year * 4 + W.season;
        const forKin = (b.victims || []).find(v => kin(a).some(k => k.id === v) || a.spouse === v || (P(v) && (P(v).parents.includes(a.id) || P(v).children.includes(a.id) || P(v).spouse === a.id)));
      notice(b); fact({ verb: win ? 'beastSlain' : 'beastSlayFailed', actor: a.id, place: b.ground, size: b.tier === 'lesser' ? 2 : 4, beast: bn(b), beastId: b.id, dead,
        forKin: forKin || null, sacredTo: b.def.sacred });
      if (dead) { kill(a, 'beast'); b.named++; } if (win) { slain(b, a, null); return 'done'; } a.retainers = Math.max(0, a.retainers - 2); return 'fail'; }] });
  recipe({ goal: 'slayBeast', key: 'slay.hire', who: 'p', time: 1, cost: (a, g) => fee(bOf(g) || { tier: 'great' }) / 2, ok: (a, g) => { const b = bOf(g);
    return b && !gone(b) && b.tier !== 'legend' && a.coin >= fee(b) / 2 && !!champion({ name: a.faction, id: a.id }, b); },
    w: a => mult(1 / a.vals.honour, a.coin > DAY * 1000 ? 1.3 : .8),
    steps: [(a, g) => { const b = bOf(g); const c = champion({ name: a.faction, id: a.id }, b); if (!c) return 'fail'; const amt = fee(b) / 2; moveCoin(a, c, amt); c.hiredY = W.year;
      const p = odds(b.tier === 'lesser' ? .7 : .18, b, (c.retainers / 40) + (c.renown || 0) * .02); const win = rnd() < p; const dead = !win && rnd() < .4;
      c.place = b.ground || b.lair; notice(b);
        fact({ verb: 'beastChampion', fac: a.faction, actor: c.id, target: a.id, place: b.ground || b.lair, size: b.tier === 'lesser' ? 2 : 4, beast: bn(b), beastId: b.id, amount: amt, win,
        dead, pardon: false, byPerson: true, sacredTo: b.def.sacred });
      if (dead) kill(c, 'beast'); if (win) { slain(b, c, fac(c)); return 'done'; } return 'fail'; }] });
})();
