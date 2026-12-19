const rnd = HELP.dice(10141, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Personal ambitions: things people want that are not about another faction.
// Build a great work, find something lost, explore beyond the known land, teach, follow a vision, love someone they shouldn't.
// Each ambition opens with a public fact, and every later step points back to it (cause), so each one is a chain of its own.
// Adopted rarely and by character (values, temper, age, coin), at low urgency, so feuds and food still come first.
(function () {
  const grown = p => age(p) >= PEOPLES[p.people].adult;
  const life = p => PEOPLES[p.people].life;
  const youngish = p => grown(p) && age(p) < life(p) * .35;
  const old = p => age(p) > life(p) * .6;
  const home = p => (EXT.homePlace ? EXT.homePlace(p) : p.place);
  const start = (a, g, o) => { const f = fact({ size: 2, actor: a.id, place: home(a), ...o }); g.causeId = f.id; return f; };
  const WORK = { Roduro: ['a stone bridge over the river', 'a terraced hillside', 'a watch-tower on the ridge', 'a great hall', 'a covered market', 'a cistern cut in the rock'],
    Horaro: ['a sea wall', 'a lighthouse', 'a new harbour', 'a stilt-walk between the islands', 'a great boat-house'],
    Qotiro: ['a war-hall', 'a sun-stair', 'a stone ring for the games'], Tadoro: ['a library', 'a scriptorium', 'a hall of records', 'a lens-tower for watching the stars'] };
  const LOST = ['the old road over the pass, lost since the founding', 'the wreck of a ship that sank with a founder\'s treasure', 'the spring the first families drank from',
    'the grave of the first leader of their people', 'a book of the old ways said to be hidden in the hills', 'the source of the river'];
  const BEYOND = ['the country beyond the Overgrowth', 'the islands past the reef', 'the far side of the mountains', 'the old towns the Overgrowth took'];
  const WONDER = ['bones of a beast no one could name', 'seed of a tree that does not grow on the island', 'carved stones in no hand anyone could read',
    'a map of coasts no one here has seen', 'a glass that burns without fire'];
  const TEACH = { Roduro: 'stone-growing', Horaro: 'reading the sea', Qotiro: 'the war-songs', Tadoro: 'writing' };
  const VISION = ['that the dead of the island are restless', 'that the Overgrowth is a punishment', 'that the old gods sleep under the mountain', 'that every house must free its debtors',
    'that a great flood is coming', 'that the peoples of the island were once one people'];
  GOALS.build = { who: 'p', maxAge: 80, done: (a, g) => !!g.finished };
  GOALS.seek = { who: 'p', maxAge: 60, done: (a, g) => !!g.finished };
  GOALS.explore = { who: 'p', maxAge: 60, done: (a, g) => !!g.finished };
  GOALS.teach = { who: 'p', maxAge: 80, done: (a, g) => !!g.finished };
  GOALS.prophesy = { who: 'p', maxAge: 80, done: (a, g) => !!g.finished };
  GOALS.love = { who: 'p', maxAge: 24, done: (a, g) => !!g.finished || !!HELP.married(a), gone: g => isGone(g.target) };

  const origAdd = (p, ...args) => { const g = addGoal(p, ...args); if (g) { g.chain = true; p.ambitions = (p.ambitions || 0) + 1; } return g; };
  HOOKS.person.push((p, f) => {
    if (!home(p) || !grown(p) || p.captive || p.away || p.goals.length >= 2 || (p.ambitions || 0) >= 2 || p.goals.some(g => ['build', 'seek', 'explore', 'teach', 'prophesy',
      'love'].includes(g.type))) return;
    const roll = () => rnd();
    if (p.coin > 60 * DAY * 10 && p.vals.order > 1 && roll() < .0009 * K.lives * K.craft) { const ws = (WORK[p.people] || WORK.Roduro).filter(w => !(p.built || []).includes(w));
      if (ws.length) { const w = pick(ws); (p.built = p.built || []).push(w); origAdd(p, 'build', null, ['to leave something that lasts'], { what: w }); } }
    else if (p.defiance > 1.1 && youngish(p) && roll() < .0009 * K.lives) origAdd(p, 'explore', null, ['restless'], { where: pick(BEYOND) });
    else if ((p.vals.piety > 1.1 || p.vals.kin > 1.3) && roll() < .00022 * K.lives) { const left = LOST.filter(w => !(W.foundThings || []).includes(w)
      && !alive().some(o => o.goals.some(g => g.type === 'seek' && g.what === w))); if (left.length) origAdd(p, 'seek', null, ['to find what was lost'], { what: pick(left) }); }
    else if (old(p) && roll() < .0005 * K.lives) origAdd(p, 'teach', null, ['to pass on what they know'], { art: p.craft || TEACH[p.people] || 'the old ways' });
    else if (p.vals.piety > 1.25 && !p.prophet && roll() < .0018 * K.faith && (p.prophet = true)) origAdd(p, 'prophesy', null, ['a vision'], { vision: pick(VISION) });
    else if (!HELP.married(p) && youngish(p) && roll() < .006 * K.lives) { const o = pick(alive().filter(o => !HELP.married(o) && !o.away && youngish(o) && o.sex !== p.sex
      && o.faction !== p.faction && o.house !== p.house && peek(p.faction, o.faction).griev + peek(o.faction, p.faction).griev > 1.5)); if (o) origAdd(p, 'love', o.id, ['love across a quarrel']); }
  });

  // build: vow, labour (may stall or need a patron), finish or collapse
  recipe({ goal: 'build', key: 'build.great', who: 'p', time: 4, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1; start(a, g, { verb: 'workBegun', what: g.what }); a.coin *= .6; return 'next'; },
    (a, g) => { if (rnd() < .3) { const pat = pick(alive().filter(o => o.id !== a.id && o.coin > a.coin * 2 && o.place === a.place && age(o) >= PEOPLES[o.people].adult));
      /* only a grown patron (children now inherit coin) */ if (pat) { fact({ verb: 'workPatron', actor: pat.id, target: a.id, place: a.place, what: g.what, size: 2 }); pat.coin *= .8;
      return 'next'; } fact({ verb: 'workStalled', actor: a.id, place: home(a), what: g.what, size: 2 }); g.cool = 8; return rnd() < .3 ? 'fail' : 'wait'; } return 'next'; },
    (a, g) => { if (rnd() < .12) { const dead = 2 + Math.floor(rnd() * 12); fact({ verb: 'workCollapsed', actor: a.id, place: home(a), what: g.what, dead, size: 4, harm: 2 }); rep(a, -2);
      g.finished = 1; return 'done'; }
      fact({ verb: 'greatWorkDone', actor: a.id, place: home(a), what: g.what, size: 3, tags: 'gift' }); rep(a, 3); g.finished = 1; return 'done'; }] });
  // seek: go looking, perhaps more than once; find it, lose someone, or give up
  recipe({ goal: 'seek', key: 'seek.search', who: 'p', time: 3, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1; start(a, g, { verb: 'searchBegun', what: g.what }); return 'next'; },
    (a, g) => { const r = rnd(); g.tries = (g.tries || 0) + 1;
      if (r < .3 && !(W.foundThings || []).includes(g.what)) { (W.foundThings = W.foundThings || []).push(g.what);
        fact({ verb: 'foundLost', actor: a.id, place: home(a), what: g.what, size: 4 }); rep(a, 3); g.finished = 1;
        (W.discoveries = W.discoveries || []).push({ y: W.year, by: a.id, what: g.what, cause: W.facts.length - 1 }); return 'done'; }
      if (r < .4) { kill(a, null); fact({ verb: 'searchDeath', actor: a.id, place: home(a), what: g.what, size: 3 }); g.finished = 1; return 'done'; }
      if (g.tries >= 3) { fact({ verb: 'searchAbandoned', actor: a.id, place: home(a), what: g.what, size: 2 }); g.finished = 1; return 'done'; }
      g.cool = 6; return 'wait'; }] });
  // explore: set out, and come back with something, or not at all
  recipe({ goal: 'explore', key: 'explore.go', who: 'p', time: 4, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1;
      const mates = alive().filter(o => o.id !== a.id && youngish(o) && o.place === a.place && !HELP.married(o) && !o.away && !o.captive && !o.offices.length && !(fac(o)
      && (fac(o).heir === o.id || fac(o).leader === o.id))).sort(() => rnd() - .5).slice(0, rnd() < .5 ? 1 : 2); g.mates = mates.map(m => m.id);
      start(a, g, { verb: 'expeditionLeft', where: g.where, helpers: g.mates }); a.away = true; mates.forEach(m => m.away = true);
      // they are gone a few years; the return is scheduled, because people who are away do not act
      const back = () => { const cg = CURGOAL; CURGOAL = g; comeBack(a, g); CURGOAL = cg; };
      if (EXT.later) EXT.later(2 + Math.floor(rnd() * 3), back); else g.backAt = W.year + 3; return 'next'; },
    (a, g) => { if (g.backAt && W.year >= g.backAt && !g.finished) comeBack(a, g); return g.finished ? 'done' : 'wait'; }] });
  function comeBack(a, g) { if (g.finished) return; g.finished = 1; a.away = false; const mates = (g.mates || []).map(P).filter(Boolean); mates.forEach(m => m.away = false);
    if (a.died) return; const r = rnd();
      if (r < .12) { kill(a, null); mates.forEach(m => kill(m, null)); fact({ verb: 'expeditionLost', actor: a.id, helpers: g.mates, place: home(a), where: g.where, size: 4 }); return; }
      if (r < .5) { const lost = mates.filter(() => rnd() < .2); lost.forEach(m => kill(m, null));
        fact({ verb: 'expeditionWonder', actor: a.id, place: home(a), where: g.where, wonder: pick(WONDER), lost: lost.map(m => m.id), size: 3 }); rep(a, 2); return; }
      if (r < .72) { fact({ verb: 'newLandFound', actor: a.id, place: home(a), where: g.where, size: 4 }); rep(a, 3);
        (W.discoveries = W.discoveries || []).push({ y: W.year, by: a.id, what: g.where, land: true, cause: W.facts.length - 1 }); return; }
      fact({ verb: 'expeditionBack', actor: a.id, place: home(a), where: g.where, size: 2 }); }
  // teach: open a school; a student may surpass the teacher, or turn the teaching to new ends
  recipe({ goal: 'teach', key: 'teach.school', who: 'p', time: 4, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1; start(a, g, { verb: 'schoolFounded', art: g.art }); return 'next'; },
    (a, g) => { const s = pick(alive().filter(o => age(o) >= 10 && (!grown(o) || youngish(o))).filter(o => o.faction === a.faction || rnd() < .3).filter(o => o.id !== a.id)); if (!s) return 'wait';
      g.student = s.id; fact({ verb: 'studentCame', actor: s.id, target: a.id, place: home(a), art: g.art, size: 1 }); g.cool = 10; return 'next'; },
    (a, g) => { const s = P(g.student); g.finished = 1; if (!s || s.died) return 'done'; const r = rnd();
      if (r < .35) { fact({ verb: 'studentSurpassed', actor: s.id, target: a.id, place: home(a), art: g.art, size: 3 }); rep(s, 2); s.craft = s.craft || g.art; }
      else if (r < .55) { fact({ verb: 'studentStrayed', actor: s.id, target: a.id, place: home(a), art: g.art, size: 3, use: pick(['to forge seals', 'to cheat at trade',
        'to frighten the credulous', 'for a rival house']) }); }
      else fact({ verb: 'schoolGrew', actor: a.id, place: home(a), art: g.art, size: 2 }); return 'done'; }] });
  // prophesy: a vision, preaching, followers; then a sect, a quarrel with the priests, or ridicule
  recipe({ goal: 'prophesy', key: 'prophesy.preach', who: 'p', time: 3, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1; start(a, g, { verb: 'visionSeen', vision: g.vision, size: 3 }); return 'next'; },
    (a, g) => { const n = 5 + Math.floor(rnd() * 60 * a.charisma); g.followers = n; fact({ verb: 'visionPreached', actor: a.id, place: home(a), vision: g.vision, followers: n, size: 2 });
      g.cool = 4; return 'next'; },
    (a, g) => { g.finished = 1; const r = rnd();
      if (r < .35 && g.followers > 25) { fact({ verb: 'sectFounded', actor: a.id, place: home(a), vision: g.vision, followers: g.followers * 2, size: 4 }); rep(a, 1);
        (W.changes = W.changes || []).push({ y: W.year, fac: a.faction, what: 'a sect: ' + g.vision, cause: g.causeId }); return 'done'; }
      if (r < .65) { const pr = pick(alive().filter(o => o.id !== a.id && grown(o) && o.faction === a.faction && o.vals.piety > 1 && o.vals.order > 1.1));
        if (pr) { fact({ verb: 'heresyDenounced', actor: pr.id, target: a.id, place: home(a), vision: g.vision, size: 3, harm: 1 }); if (rnd() < .4) { a.exiledY = W.year;
        fact({ verb: 'prophetDriven', actor: pr.id, target: a.id, place: home(a), size: 3 }); } return 'done'; } }
      fact({ verb: 'prophetMocked', actor: a.id, place: home(a), vision: g.vision, size: 2 }); return 'done'; }] });
  // love across a quarrel: secret meetings, found out, then a wedding that mends things, an elopement, or a broken heart
  recipe({ goal: 'love', key: 'love.across', who: 'p', time: 3, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1; const b = P(g.target); if (!b || HELP.married(b)) return 'fail';
      start(a, g, { verb: 'secretLove', target: b.id, vis: 'private', witnesses: [b.id], size: 2 }); return 'next'; },
    (a, g) => { const b = P(g.target); if (!b || HELP.married(b) || HELP.married(a)) return 'fail'; const r = rnd(); g.finished = 1;
      const pa = a.parents.map(P).find(x => x && !x.died);
      if (r < .3) { const old = CURGOAL; marry(a, b, 'love across the quarrel between their peoples'); CURGOAL = old;
        L(a.faction, b.faction).griev = Math.max(0, peek(a.faction, b.faction).griev - 1.5); L(b.faction, a.faction).griev = Math.max(0, peek(b.faction, a.faction).griev - 1.5); return 'done'; }
      if (r < .55) { marry(a, b, 'they would not be parted', true); return 'done'; }
      fact({ verb: 'loveForbidden', actor: pa ? pa.id : a.id, target: a.id, other: b.id, place: home(a), size: 2 }); a.vowAlone = rnd() < .3;
        if (a.vowAlone) fact({ verb: 'vowedAlone', actor: a.id, other: b.id, place: home(a), size: 2 }); return 'done'; }] });

  function rep(p, d) { p.rep[p.faction] = clamp((p.rep[p.faction] || 0) + d, -10, 10); }
  // ripples for what ambitions leave behind (registered with the ripples file if present)
  EXT.ambitionRipples = {
    greatWorkDone: f => ({ verb: 'buildHall', what: /bridge|walk|road/.test(f.what) ? f.what.replace(/ over the river| between the islands/,
      '') : /cistern|well/.test(f.what) ? 'a well-house' : /hall|library|market|boat-house/.test(f.what) ? f.what : 'a hall' }),
  };
})();
