const rnd = HELP.dice(10159, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Change over time, ties between people, and mysteries.
// Laws: a leader answers a disaster or a scandal with a new law, and the law outlives them.
// Ties: losses shake or deepen faith; shared danger makes friends; friends stand by each other later (ripples file).
// Mysteries: omens that come true, strange lights where a working went wrong, people who go missing near the Overgrowth;
// someone goes to find out, and explains it, or doesn't.
(function () {
  if (!EXT.rippleTable) return; const RT = EXT.rippleTable, later = EXT.later;
  const grown = p => age(p) >= PEOPLES[p.people].adult;
  const leadAt = place => { const pl = W.places[place]; const f = pl && W.factions[pl.holder]; const l = f && HELP.leaderOf(f); return l && !l.died ? l : null; };
  const LAW = { townFire: 'no roof in the town may be thatched', sicknessEnded: 'the sick are to be kept in sick-houses outside the walls', killOpen: 'no blade may be worn inside the walls',
    forgeryExposed: 'every seal is to be written in a register', truthFound: 'any charge must be heard before the whole council',
    workingWentWrong: 'no working may be done inside the walls without the council\'s leave', flood: 'no house may be built below the old flood mark',
    strangersStayed: 'a stranger may hold land after seven years' };
  const law = (f, p = .3) => { if (rnd() > p) return; const fk = (W.places[f.place] || {}).holder || f.fac;
    if ((W.laws || []).some(x => x.law === LAW[f.verb] && x.fac === fk && !x.ended)) return; const l = leadAt(f.place) || (W.factions[f.fac] && P(W.factions[f.fac].leader));
    if (!l || l.died || l.vals.order < 1.05) return;
    later(1, () => { if (l.died || (W.laws || []).some(x => x.fac === l.faction && x.law === LAW[f.verb] && !x.ended) || W.facts.some(x => x.verb === 'lawMade' && x.fac === l.faction
      && x.law === LAW[f.verb])) return; fact({ verb: 'lawMade', actor: l.id, place: f.place || l.place, law: LAW[f.verb], size: 3, cause: f.id, fac: l.faction }); const x = W.facts.length - 1;
      (W.changes = W.changes || []).push({ y: W.year, fac: l.faction, what: 'law: ' + LAW[f.verb], cause: x });
        (W.laws = W.laws || []).push({ fac: l.faction, law: LAW[f.verb], y: W.year, by: l.id, cause: x });
      later(10 + Math.floor(rnd() * 25), () => { const r = rnd(); const fl = W.factions[l.faction]; if (!fl || fl.gone) return;
        if (r < .3) { const br = pick(members(fl).filter(grown)); if (br) fact({ verb: 'lawBroken', actor: br.id, place: br.place, law: LAW[f.verb], size: 2, cause: x }); }
        else if (r < .45) { const nl = HELP.leaderOf(fl);
          if (nl && !nl.died && nl.id !== l.id) fact({ verb: 'lawRepealed', actor: nl.id, place: nl.place, law: LAW[f.verb], size: 3, cause: x }); } }); }); };
  for (const v of Object.keys(LAW)) { const prev = RT[v]; RT[v] = f => { if (prev) prev(f); law(f, v === 'killOpen' ? .1 : .3); }; }
  // a loss shakes faith, or deepens it
  const loss = f => { const d = P(f.actor); if (!d || !d.died) return; for (const par of d.parents.map(P).filter(p => p && !p.died)) { if (rnd() > .35) continue;
    const deep = par.vals.piety > 1.1 ? rnd() < .6 : rnd() < .3; fact({ verb: deep ? 'faithDeepened' : 'faithLost', actor: par.id, target: d.id, place: par.place, size: 2, cause: f.id });
    if (deep && par.vals.piety > 1.2 && par.goals.length < 3 && rnd() < .3) addGoal(par, 'prophesy', null, ['grief'], { vision: pick(['that the dead are not gone but waiting',
      'that the island is being punished', 'that the old gods are owed a debt']), causeId: W.facts.length - 1 });
    else if (!deep) { par.vals.piety = Math.max(.4, par.vals.piety - .3); } } };
  for (const v of ['diedOfSickness', 'drowned', 'lostAtSea', 'diedAbroad', 'expeditionLost', 'fameLost']) { const prev = RT[v]; RT[v] = f => { if (prev) prev(f); loss(f); }; }
  // shared danger makes friends
  const bond = (a, b, cause) => { if (!a || !b || a === b || !P(a) || !P(b) || P(a).died || P(b).died || rnd() > .5) return;
    fact({ verb: 'friendsForLife', actor: a, target: b, place: P(a).place, size: 1, cause }); EXT.ripples.friends.push({ a, b, cause: W.facts.length - 1 }); };
  for (const v of ['expeditionWonder', 'newLandFound', 'expeditionBack']) { const prev = RT[v]; RT[v] = f => { if (prev) prev(f);
    const m = (W.facts.find(x => x.verb === 'expeditionLeft' && x.actor === f.actor) || {}).helpers || []; const alive2 = m.filter(id => P(id) && !P(id).died);
    if (alive2[0]) bond(f.actor, alive2[0], f.id); }; }
  { const prev = RT.fireHero; RT.fireHero = f => { if (prev) prev(f); const s = pick(alive().filter(p => p.place === f.place && p.id !== f.actor && !grown(p))); if (s) bond(f.actor, s.id, f.id); }; }
  // mysteries: an omen that comes true; lights where a working went wrong; the missing near the Overgrowth
  const OMEN = ['a white stag walked through the market', 'the sea went out further than anyone had seen', 'a well ran red for a day', 'every grumbler in the town howled at noon',
    'a star with a tail hung over the hills for a month'];
  const mysteries = []; EXT.mysteries = mysteries; /* read by the story hooks at the end */
  EXT.solveMystery = id => { for (const m of mysteries) if (m.who === id) { m.looked = true; m.solved = true; } };
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    const ts = HELP.liveTowns(); if (!ts.length) return;
    if (rnd() < .03 * K.mysteries) { const pl = pick(ts); fact({ verb: 'omenSeen', place: pl.name, what: pick(OMEN), size: 2, fac: pl.holder });
      mysteries.push({ kind: 'omen', place: pl.name, y: W.year, cause: W.facts.length - 1 }); }
    for (const sc of (W.scars || [])) if (!sc.lights && W.year - sc.y >= 3 && rnd() < .15 * K.mysteries) { sc.lights = true;
      fact({ verb: 'strangeLights', place: sc.place, size: 2, cause: sc.cause, where: pick(['over the stores', 'in the old well', 'along the wall', 'in the burned street']) });
      mysteries.push({ kind: 'lights', place: sc.place, y: W.year, cause: W.facts.length - 1 }); }
    const zoneTowns = ts.filter(pl => W.zone && W.zone.border && (W.zone.border.has ? W.zone.border.has(pl.name) : (W.zone.border || []).includes(pl.name)));
    if (zoneTowns.length && rnd() < .025 * K.mysteries) { const pl = pick(zoneTowns); const v = pick(alive().filter(p => p.place === pl.name && grown(p))); if (v) { v.away = true;
      fact({ verb: 'vanished', actor: v.id, place: pl.name, size: 3 }); mysteries.push({ kind: 'vanished', place: pl.name, y: W.year, cause: W.facts.length - 1, who: v.id }); } }
    // someone sets out to find out
    for (const m of mysteries.slice()) { if (m.looked || W.year - m.y < 1) continue; if (rnd() > .25) { if (W.year - m.y > 15) mysteries.splice(mysteries.indexOf(m), 1); continue; }
      if (m.who && (!P(m.who) || !P(m.who).away)) { m.looked = true; continue;
        } const q = pick(alive().filter(p => p.id !== m.who && !p.away && !p.captive && p.place === m.place && grown(p) && (p.defiance > 1.1 || p.vals.piety > 1.2 || p.guild)));
        if (!q) continue; m.looked = true;
      fact({ verb: 'mysteryLooked', actor: q.id, place: m.place, size: 2, cause: m.cause, kind: m.kind, what: (W.facts[m.cause] || {}).what, who: m.who }); const x = W.facts.length - 1;
        const r = rnd();
      if (m.kind === 'vanished') { const v = P(m.who); if (r < .3 && v && !v.died) { v.away = false; m.solved = true;
        fact({ verb: 'foundAlive', actor: q.id, target: v.id, place: m.place, size: 3, cause: x, how: pick(['living wild at the Overgrowth\'s edge, unable to say where they had been',
        'held by road thieves', 'in a far town under another name']) }); }
        else if (r < .55 && v) { kill(v, null); m.solved = true;
          fact({ verb: 'foundDead', actor: q.id, target: v.id, place: m.place, size: 3, cause: x, how: pick(['in the Overgrowth, untouched by any beast', 'at the foot of the cliffs',
          'in a cellar no one knew was there']) }); }
        else { if (v) kill(v, null); fact({ verb: 'mysteryUnsolved', actor: q.id, place: m.place, size: 2, cause: x, kind: m.kind }); } }
      else if (r < .45) fact({ verb: 'mysteryExplained', solvedBy: (m.solved = true), actor: q.id, place: m.place, size: 2, cause: x, kind: m.kind,
        how: m.kind === 'lights' ? pick(['marsh gas', 'the residue of the old working, still burning', 'children with lanterns']) : pick(['a turn in the weather', 'a trick by a rival house',
        'nothing at all, in the end']) });
      else if (r < .6) fact({ verb: 'mysteryDeepened', actor: q.id, place: m.place, size: 2, cause: x, kind: m.kind,
        how: m.kind === 'lights' ? pick(['the lights went out as they came near, and came back when they left',
        'their lantern burned blue there']) : pick(['the same sign was seen again, in another town', 'an old woman said it had happened once before, the year of the great fire'] ) });
      else fact({ verb: 'mysteryUnsolved', actor: q.id, place: m.place, size: 2, cause: x, kind: m.kind }); }
  });
  // an omen comes true: the next disaster at that place within ten years points back to it
  for (const v of ['flood', 'townFire', 'sicknessCame', 'seaStorm']) { const prev = RT[v]; RT[v] = f => { if (prev) prev(f);
    const o = mysteries.find(m => m.kind === 'omen' && m.place === f.place && W.year - m.y <= 10 && !m.cameTrue); if (o) { o.cameTrue = true;
    fact({ verb: 'omenTrue', place: f.place, size: 2, cause: o.cause, what: W.facts[o.cause].what, then: f.id }); } }; }
})();
