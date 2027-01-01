const rnd = HELP.dice(10067, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Heroes and villains from the commons: ordinary people step out of the head-count when an event gives them the chance.
// A siege held or a wall first scaled, a rising led, a famine endured or preached through, a people driven out:
// each can lift one commoner into a full character with retainers, a reputation and goals of their own.
// Outlaws who survive a crushed rising, or exiles with nothing, can turn bandit: villains who prey on roads and towns.
(() => {
  const HUMBLE = { Roduro: ['Millstone', 'Fieldgate', 'Ashen-Hand', 'Low-Wall', 'Quarry'], Qotiro: ['Ember-born', 'Dust-walker', 'Last-shield'], Horaro: ['Driftwood', 'Low Tide',
    'Net-cast'], Tadoro: ['of the Road', 'of the Lamp-steps', 'of the Ford'] };
  const houseFor = (people, deed) => { const list = HUMBLE[people] || ['Common']; const h = pick(list);
    return people === 'Roduro' ? h : people === 'Qotiro' ? h : people === 'Horaro' ? h + ' Line' : h; };
  let lastRise = {};
  function rise(f, kind, why, extra) {
    if (!f || f.gone || !f.size) return null; const k = f.name + '|' + kind; if (W.year - (lastRise[k] || -99) < 6) return null; lastRise[k] = W.year;
    const people = (extra && extra.people) || f.people; const pp = PEOPLES[people]; const sex = pp.leaderSex && kind === 'prophet' ? pp.leaderSex : (rnd() < .5 ? 'F' : 'M');
    const house = houseFor(people, kind); PEOPLES[people].houses.includes(house) || PEOPLES[people].houses.push(house); if (people === 'Qotiro') QH.add(house);
    const p = makePerson({ people, faction: f.name, place: (extra && extra.place) || f.places[0] || null, house, sex, born: W.year - Math.floor(pp.adult + rnd() * pp.life * .2),
      coin: DAY * 60, estate: 5, retainers: kind === 'bandit' ? 6 : kind === 'rebel' || kind === 'captain' ? 8 : 3, role: 'risen' });
    p.risen = kind; p.vals.honour = clamp(p.vals.honour + (kind === 'hero' || kind === 'captain' ? .3 : 0), .4, 1.8);
      p.defiance = clamp(p.defiance + (kind === 'rebel' || kind === 'bandit' ? .4 : 0), .4, 1.8); p.charisma = clamp(p.charisma + .2, .5, 1.6);
    if (kind === 'prophet') p.faiths[0].dev = 1.5;
    p.rep[f.name] = kind === 'bandit' ? -4 : 4;
    fact({ verb: 'risen', actor: p.id, fac: f.name, place: p.place, size: 4, kind, why: [why], ...(extra || {}) });
    return p;
  }
  EXT.rise = rise;
  // watch the season's events for chances
  HOOKS.economy.push(() => {
    const now = HELP.recent(null, 1).filter(x => x.y === W.year && x.s === W.season - 1 || (W.season === 1 && x.y === W.year - 1 && x.s === 4));
    for (const x of now) {
      if (x.verb === 'siegeFailed' && x.harmFaction && rnd() < .5) rise(W.factions[x.harmFaction], 'hero', 'held the wall at ' + x.place + ' against ' + x.fac, { place: x.place });
      if (x.verb === 'placeTaken' && rnd() < .4) rise(W.factions[x.fac], 'captain', 'was first over the wall at ' + x.place, { place: x.place });
      if (x.verb === 'rising' && x.won) { const r = rise(W.factions[x.fac], 'rebel', 'led the rising at ' + (x.place || 'home'), { place: x.place }); if (r) { r.offices.push('council');
        (W.factions[x.fac].council || []).push(r.id); } }
      if (x.verb === 'rebellionCrushed' && rnd() < .6) { const r = rise(W.factions[x.fac], 'bandit', 'escaped when the rising at ' + (x.place || 'home') + ' was crushed',
        { place: x.place }); if (r) r.outlaw = true; }
      if (x.verb === 'famine' && rnd() < .15) rise(W.factions[x.fac], rnd() < .5 ? 'prophet' : 'healer', x.fac + ' in famine', { place: x.place });
      if ((x.verb === 'drivenOut' || x.verb === 'migration') && x.tfac && rnd() < .5) { const pp2 = x.people || (W.factions[x.fac] || {}).people;
        if (pp2 && W.factions[x.tfac] && W.factions[x.tfac].people !== pp2) rise(W.factions[x.tfac], 'refugee', 'spoke for the ' + pp2 + ' newcomers', { place: x.place, people: pp2 }); }
      if (x.verb === 'duel' && rnd() < .1 && P(x.winner) && P(x.winner).role !== 'head') { const w = P(x.winner); w.rep[w.faction] = clamp((w.rep[w.faction] || 0) + 2, -10, 10); }
    }
    // the desperate turn bandit: exiles with nothing, and the hungry in a long famine
    for (const p of alive()) if (p.exiledFrom && !p.outlaw && p.coin < DAY * 100 && p.vals.order < 1 && rnd() < .05) { p.outlaw = true; p.retainers = Math.max(p.retainers, 4);
      fact({ verb: 'turnedBandit', actor: p.id, fac: p.faction, place: p.place, size: 3, why: ['an exile with nothing left'] }); }
  });

  // ---- bandits: prey on the roads and the nearest towns until hunted down, bought off or pardoned
  GOALS.banditry = { who: 'p', maxAge: 40, done: a => !a.outlaw };
  HOOKS.person.push(p => { if (p.outlaw && !p.goals.some(g => g.type === 'banditry')) addGoal(p, 'banditry', null, ['an outlaw']); });
  const prey = a => EXT.facs().filter(f => f.name !== a.faction && f.places.some(n => EXT.placeDist(a.place, n) <= 1)).sort((x, y) => y.coin - x.coin)[0];
  recipe({ goal: 'banditry', key: 'bandit.road', who: 'p', time: 1, cost: 0,
    steps: [a => { if (rnd() > .35) return 'wait'; const f = prey(a); if (!f) return 'wait'; const pl = EXT.nearPlace(a, f, 1);
      const take = Math.round(Math.min(f.coin * .01, DAY * 300 * (1 + a.retainers / 5))); const ok = !(pl && EXT.madeStops && EXT.madeStops('raid', { place: pl.name, actor: a.id,
        fac: a.faction })) && rnd() < clamp(.5 + a.retainers * .02 - (pl ? pl.walls * .05 : 0), .2, .8);
      if (ok) { moveCoin(f, a, take); a.retainers = Math.min(30, a.retainers + 1); L(f.name, a.id).griev = Math.min(10, peek(f.name, a.id).griev + 1.5); }
      a.raids = (a.raids || 0) + 1; const bigShow = take >= DAY * 800 && W.year - (a.bigRaidY ?? -99) >= 6; if (ok && bigShow) a.bigRaidY = W.year;
        fact({ verb: ok ? 'banditRaid' : 'banditRepulsed', actor: a.id, tfac: f.name, place: pl ? pl.name : a.place, size: 2, lootCoin: take, first: a.raids === 1, big: bigShow });
        return 'wait'; }] });
  // rulers answer bandits: hunt them, buy them, or take them into service
  GOALS.huntBandit = { who: 'f', maxAge: 12, done: (a, g) => !P(g.target) || P(g.target).died || !P(g.target).outlaw || g.target === a.leader };
  HOOKS.cands.push((f, cands) => { for (const p of alive()) if (p.outlaw && p.id !== f.leader && peek(f.name,
    p.id).griev > 3 && !f.goals.some(g => g.type === 'huntBandit' && g.target === p.id)) cands.push({ type: 'huntBandit', target: p.id, cause: 'the bandit ' + full(p) }); });
  HOOKS.score.huntBandit = m => 1.5 * m.vals.order; HOOKS.commons.huntBandit = () => 1.2;
  recipe({ goal: 'huntBandit', key: 'hunt.force', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'hard', 1.4)),
    steps: [(a, g) => { const b = P(g.target); if (b.legend && W.year - (b.legendY || -99) < 1) return 'fail';
      const s = baseStrength(a) * .2 * (EXT.toPlace(a, b.place) <= 1 ? 1 : .6), d = b.retainers * 3 + (b.legend ? 25 + (b.dread || 0) * 2 : 0);
      const ok = (!(b.legend || b.villainTier) || rnd() < (b.legend ? .35 : .22)) && rnd() < s / (s + d);
      const dead = ok && rnd() < .6; /* villain tiers: a known chief or a legend has to be found first */
      const quietEsc = !ok && W.year - (b.escapedY ?? -99) < 10; if (!ok) b.escapedY = W.year;
        fact({ verb: ok ? 'banditBroken' : 'banditEscaped', fac: a.name, actor: a.leader, target: b.id, place: b.place, quiet: quietEsc, size: 3, dead });
      if (ok) { b.outlaw = false; b.retainers = 0; if (dead) kill(b, a.leader); else { b.captive = { by: a.name, holder: null, since: W.year * 4 + W.season, ransom: DAY * 300 };
        W.captives.push(b.id); } return 'done'; } return 'fail'; }] });
  recipe({ goal: 'huntBandit', key: 'hunt.hire', who: 'f', time: 1, cost: 0, ok: (a, g) => { const b = P(g.target);
    return !!b && b.legend !== 'villain' && !(b.workedY && W.year - b.workedY < 20) && W.year - (b.pardonRefusedY ?? -99) >= 6; }, /* villain tiers: no fresh offer every season after a refusal */
    w: a => mult(1 / leaderOf(a).vals.order, leaderOf(a).vals.mercy),
    steps: [(a, g) => { const b = P(g.target); const yes = rnd() < clamp(.3 + (b.vals.honour - 1) * .5 + (1 - b.vals.order) * .2, .1, .7);
      fact({ verb: yes ? 'banditHired' : 'banditDefiant', fac: a.name, actor: a.leader, target: b.id, place: b.place, size: 3 }); if (!yes) { b.pardonRefusedY = W.year; return 'fail';
      } b.outlaw = false; b.pardonedY = W.year; b.faction = a.name; b.place = a.places[0] || b.place; b.exiledFrom = null; ALIVE = null; return 'done'; }] });

  // ---- the risen get goals that fit them: heroes and captains want standing and a good match; rebels want the seat; prophets preach
  HOOKS.person.push(p => {
    if (!p.risen || rnd() > .08) return;
    if (p.risen === 'hero' || p.risen === 'captain') addGoal(p, rnd() < .5 ? 'standing' : 'marry', null, ['a commoner made famous']);
    else if (p.risen === 'rebel') addGoal(p, 'seat', null, ['raised up by the people']);
    else if (p.risen === 'prophet') addGoal(p, 'faith', null, ['called by ' + p.faiths[0].faith + ' in a hard time']);
    else if (p.risen === 'healer') addGoal(p, 'standing', null, ['remembered from the famine']);
    else if (p.risen === 'refugee') addGoal(p, 'standing', null, ['speaking for the newcomers']);
  });
  // a prophet's preaching stirs the people against a ruler who failed them
  HOOKS.economy.push(() => { if (W.season !== 2) return; for (const p of alive()) if (p.risen === 'prophet' && !p.captive) { const f = W.factions[p.faction]; const l = f && HELP.leaderOf(f);
    if (l && l !== p && l.legit < .9 && W.year - (p.preachedY || -99) >= 3 && rnd() < .3) { p.preachedY = W.year; f.unrest = (f.unrest || 0) + 1; p.preachedAt = p.preachedAt || {};
    const firstTime = !p.preachedAt[l.id]; p.preachedAt[l.id] = true;
    fact({ verb: 'prophetPreached', actor: p.id, target: l.id, fac: f.name, place: p.place, size: 3, faith: p.faiths[0].faith, quiet: !firstTime }); } } });
})();
