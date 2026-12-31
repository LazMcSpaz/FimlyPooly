const rnd = HELP.dice(10037, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Batch 2 goals: power and seats. Keep the seat (3), secure the succession (4), overthrow a ruler (5),
// suppress a group (7), protect kin (13), gain an ally or patron (18), defect (21), return home (26),
// plus the missing recipes of gain a seat (2: inherit, prove fitness), remove a rival (19: open, disgrace, exile, buy off)
// and find a home (25: found a settlement).
(() => {
  const { facs, borders, allied, placeOf } = EXT;
  const lead = f => HELP.leaderOf(f);
  const heads = f => adults(f).filter(p => p.role === 'head' && !p.captive);
  const eligible = (p, f) => (!PEOPLES[f.people].leaderSex || p.sex === PEOPLES[f.people].leaderSex) && !(EXT.unfit && EXT.unfit(p));
  const trustIn = (p, q) => peek(p.id, q.id).trust - peek(p.id, q.id).griev;
  Object.assign(WK, { exiled: 'insult', drivenOut: 'insult', defected: 'insult', rebellionCrushed: 'harm' });
  Object.assign(WRONG, { exiled: f => 'the exile of ' + nameOf(f.target), drivenOut: f => 'the expulsion of the ' + (f.people === 'Tadoro' ? 'Ṭaḍoro' : f.people) + ' from ' + f.place,
    defected: f => 'the defection of ' + nameOf(f.actor), rebellionCrushed: f => 'crushing the rising at ' + f.place });
  Object.assign(TAGS, { reward: { fair: -0.3, kin: 0.5 }, purge: { mercy: -1.5, order: 0.5 }, appease: { mercy: 1, fair: 0.5 }, harshJudgment: { order: 1, mercy: -1 },
    nameHeir: { order: 1, kin: 0.5 }, rebellion: { order: -2, honour: 0.5 }, rising: { order: -2 }, defect: { kin: -1, honour: -1 }, pardon: { mercy: 1.5 }, outlaw: { order: 1, mercy: -1 },
    absorb: { outsiders: 1, order: 0.5 }, foster: { kin: 0.5, outsiders: 0.5 }, patron: { kin: 0.3 } });

  // an heir who leaves the faction (by marriage, exile or defection) is no longer heir
  HOOKS.economy.push(() => { for (const f of facs()) { const h = f.heir && P(f.heir); if (h && (h.died || h.faction !== f.name)) { f.heir = null; f.heirSafe = false; } } });
  const settledIn = p => W.year - Math.max(p.exiledY || -99, p.defectedY || -99, p.joinedY || -99) >= 10;
  // ---- unrest cools by itself over time
  HOOKS.economy.push(() => { if (W.season === 4) for (const f of facs()) f.unrest = Math.max(0, (f.unrest || 0) - .5); });

  // ======== keep the seat (3) ========
  GOALS.keepSeat = { who: 'p', maxAge: 12, done: a => !a.offices.includes('leader') || (a.legit >= .9 && (fac(a).unrest || 0) < 2) || W.year - (a.keptY || -99) < 4 };
  HOOKS.person.push((p, f) => {
    if (f.leader !== p.id) return;
    const rivals = adults(f).filter(q => q.goals.some(g => g.type === 'seat' || g.type === 'overthrow')).length;
    if (W.year - (p.keptY || -99) < 4) return;
    if (p.legit < .8 || (f.unrest || 0) >= 3 || rivals) addGoal(p, 'keepSeat', null,
      [p.legit < .8 ? 'a shaky claim' : (f.unrest || 0) >= 3 ? 'unrest among the people' : 'rivals for the seat'], { urg: 2 });
  });
  recipe({ goal: 'keepSeat', key: 'keep.reward', who: 'p', time: 1, cost: 0, ok: a => fac(a).coin > taxYear(fac(a)) * .2,
    w: a => mult(1 / a.vals.fair, a.vals.kin),
    steps: [a => { a.keptY = W.year; const f = fac(a); const backers = heads(f).filter(q => q !== a).sort((x, y) => infl(y) - infl(x)).slice(0, 3);
      const each = Math.round(Math.min(taxYear(f) * .03, f.coin / 4)); if (each < DAY * 100 || !backers.length) return 'fail'; for (const q of backers) { f.coin -= each; q.coin += each;
      L(q.id, a.id).trust += 1; } a.legit = Math.min(1.3, a.legit + .1);
      fact({ verb: 'rewarded', actor: a.id, fac: f.name, place: a.place, size: 2, tags: 'reward', amount: each * backers.length }); return 'done'; }] });
  recipe({ goal: 'keepSeat', key: 'keep.purge', who: 'p', time: 1, cost: 0,
    ok: a => adults(fac(a)).some(q => q !== a && (q.goals.some(g => g.type === 'seat' || g.type === 'overthrow') || q.sittingOut >= W.year - 2)),
    w: a => mult(1 / a.vals.mercy, a.vals.order, TEMPER_W(a, 'hard', 1.5)),
    steps: [a => { a.keptY = W.year; const f = fac(a);
      const r = adults(f).filter(q => q !== a && (q.goals.some(g => g.type === 'seat' || g.type === 'overthrow') || q.sittingOut >= W.year - 2)).sort((x, y) => infl(y) - infl(x))[0];
      if (!r) return 'fail';
      if (infl(r) > infl(a) * 1.2 && rnd() < .5) { fact({ verb: 'purgeFailed', actor: a.id, target: r.id, place: a.place, size: 3 }); L(r.id, a.id).griev += 3; return 'fail'; }
      exile(r, a, 'for plotting against ' + full(a)); a.legit = Math.min(1.3, a.legit + .05); return 'done'; }] });
  recipe({ goal: 'keepSeat', key: 'keep.appease', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.mercy, a.vals.fair),
    steps: [a => { a.keptY = W.year; const f = fac(a); f.taxHike = 0; f.unrest = Math.max(0, (f.unrest || 0) - 2); const cost = Math.round(Math.min(f.coin, taxYear(f) * .05));
      f.coin -= cost; a.legit = Math.min(1.3, a.legit + .1); fact({ verb: 'appeased', actor: a.id, fac: f.name, place: a.place, size: 2, tags: 'appease' }); return 'done'; }] });
  recipe({ goal: 'keepSeat', key: 'keep.strength', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.order, TEMPER_W(a, 'hard', 1.4)),
    steps: [a => { a.keptY = W.year; const f = fac(a); f.unrest = Math.max(0, (f.unrest || 0) - 1); for (const q of adults(f)) if (q !== a) L(q.id, a.id).fear += 1;
      a.legit = Math.min(1.3, a.legit + .05); fact({ verb: 'showOfStrength', actor: a.id, fac: f.name, place: a.place, size: 2, tags: 'harshJudgment' }); return 'done'; }] });
  recipe({ goal: 'keepSeat', key: 'keep.bind', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.kin),
    steps: [a => { a.keptY = W.year; const f = fac(a); const restless = heads(f).filter(q => q.house !== a.house).sort((x, y) => trustIn(x, a) - trustIn(y, a))[0];
      if (!restless) return 'fail'; const mine = [a, ...kin(a)].filter(q => !HELP.married(q) && !q.captive && age(q) >= PEOPLES[q.people].adult && q.faction === f.name);
      const theirs = [restless, ...kin(restless)].filter(q => !HELP.married(q) && !q.captive && age(q) >= PEOPLES[q.people].adult);
      for (const x of mine) { const y = theirs.find(q => q.sex !== x.sex && q.house !== x.house); if (y) { marry(x, y, 'to bind ' + full(restless) + '\'s house to the seat');
      L(restless.id, a.id).trust += 2; return 'done'; } } return 'fail'; }] });

  // ======== secure the succession (4) ========
  GOALS.succession = { who: 'p', maxAge: 20, done: a => !a.offices.includes('leader') || (fac(a).heir && P(fac(a).heir) && !P(fac(a).heir).died && fac(a).heirSafe) };
  HOOKS.person.push((p, f) => {
    if (f.leader !== p.id || f.gov === 'rotating') return;
    const old = age(p) > PEOPLES[p.people].life * .55; const h = f.heir && P(f.heir);
    if (old && (!h || h.died || h.faction !== f.name) && rnd() < .3) addGoal(p, 'succession', null, ['growing old with no heir named']);
  });
  recipe({ goal: 'succession', key: 'heir.name', who: 'p', time: 1, cost: 0, ok: a => { const h = P(fac(a).heir); return !h || h.died; },
    w: a => mult(a.vals.kin, a.vals.order),
    steps: [a => { const f = fac(a); const pool = adults(f).filter(q => q !== a && eligible(q, f) && !q.captive && peek(a.id, q.id).griev < 3 && peek(q.id, a.id).griev < 4);
      const h = pool.filter(q => kin(a).includes(q)).sort((x, y) => infl(y) - infl(x))[0] || pool.sort((x, y) => infl(y) - infl(x))[0]; if (!h) return 'fail'; f.heir = h.id;
      h.legit = Math.min(1.3, h.legit + .2); fact({ verb: 'heirNamed', actor: a.id, target: h.id, fac: f.name, place: a.place, size: 3, tags: 'nameHeir' });
      // a passed-over rival may resent it
      for (const r of pool.filter(q => q !== h && q.role === 'head' && q.defiance > 1.2 && infl(q) > infl(h))) { L(r.id, h.id).griev += 2;
        if (rnd() < .3) addGoal(r, 'remove', h.id, ['passed over for ' + full(h)]); }
      f.heirSafe = false; return 'done'; }] });
  recipe({ goal: 'succession', key: 'heir.guard', who: 'p', time: 1, cost: 0, ok: a => { const h = P(fac(a).heir); return h && !h.died; },
    w: a => mult(a.vals.order),
    steps: [a => { const f = fac(a); const h = P(f.heir); if (!h || h.died) return 'fail'; h.guarded = W.year + 6; f.heirSafe = true;
      if ((THREATS.get(h.id) || []).length) fact({ verb: 'heirGuarded', actor: a.id, target: h.id, fac: f.name, place: a.place, size: 1 }); return 'done'; }] });
  recipe({ goal: 'succession', key: 'heir.match', who: 'p', time: 2, cost: 0, ok: a => { const h = P(fac(a).heir); return h && !h.died && !HELP.married(h); },
    w: a => mult(a.vals.kin),
    steps: [a => { const f = fac(a); const h = P(f.heir); if (!h || h.died) return 'fail';
      const c = alive().filter(q => !HELP.married(q) && !q.captive && q.sex !== h.sex && q.house !== h.house && age(q) >= PEOPLES[q.people].adult
      && age(q) < PEOPLES[q.people].life * .5).sort((x, y) => infl(y) - infl(x))[0]; if (!c) return 'fail'; marry(h, c, 'a strong match for the heir of ' + f.name); f.heirSafe = true;
      return 'done'; }] });
  recipe({ goal: 'succession', key: 'heir.clear', who: 'p', time: 1, cost: 0, ok: a => { const h = P(fac(a).heir); return h && !h.died; },
    w: a => mult(1 / a.vals.mercy, 1 / a.vals.honour),
    steps: [a => { const f = fac(a); const h = P(f.heir);
      const r = adults(f).filter(q => q !== a && q !== h && eligible(q, f) && infl(q) > infl(h) * .9).sort((x, y) => infl(y) - infl(x))[0]; if (!r) { f.heirSafe = true; return 'done';
      } addGoal(a, 'remove', r.id, ['clearing the way for ' + full(h)]); f.heirSafe = true; return 'done'; }] });
  recipe({ goal: 'succession', key: 'heir.foster', who: 'p', time: 1, cost: 0, ok: a => { const h = P(fac(a).heir); return h && !h.died && age(h) < 20; },
    w: a => mult(a.vals.outsiders),
    steps: [a => { const f = fac(a); const h = P(f.heir);
      const host = facs().find(x => x !== f && allied(f.name, x.name)) || facs().filter(x => x !== f).sort((x, y) => peek(f.name, y.name).trust - peek(f.name, x.name).trust)[0];
      if (!host) return 'fail'; h.place = host.places[0] || h.place; h.guarded = W.year + 8; f.heirSafe = true; L(host.name, f.name).trust += 1;
      fact({ verb: 'fostered', actor: a.id, target: h.id, fac: f.name, tfac: host.name, place: h.place, size: 2, tags: 'foster' }); return 'done'; }] });

  // ======== gain a seat (2): inherit, prove fitness ========
  recipe({ goal: 'seat', key: 'seat.inherit', who: 'p', time: 2, cost: 0, ok: a => fac(a).gov !== 'rotating' && !fac(a).heir,
    w: a => mult(a.charisma, a.vals.kin),
    steps: [a => { const f = fac(a); const l = lead(f); if (!l || l === a) return 'fail'; if (peek(l.id, a.id).griev >= 3) return 'fail';
      const yes = rnd() < clamp(.15 + (peek(l.id, a.id).trust - peek(l.id, a.id).griev - 3) / 8 + (kin(l).includes(a) ? .3 : 0), .05, .7); if (!yes) return 'fail'; f.heir = a.id;
      a.legit = Math.min(1.3, a.legit + .2); fact({ verb: 'heirNamed', actor: l.id, target: a.id, fac: f.name, place: l.place, size: 3, tags: 'nameHeir', why: ['courted by ' + full(a)] });
      return 'done'; }] });
  recipe({ goal: 'seat', key: 'seat.omen', who: 'p', time: 2, cost: 0, ok: a => fac(a).gov === 'sole' && eligible(a, fac(a)) && W.year - (a.omenY || -99) > 12,
    w: a => mult(a.faiths[0].dev, a.faiths[0].dev, a.charisma),
    steps: [a => { const f = fac(a); const l = lead(f); if (!l || l === a) return 'fail';
      // wait for a bad omen; the ruthless arrange one
      const bad = l.legit < .75 || f.inFamine || (f.unrest || 0) >= 3; const arrange = !bad && a.vals.honour < 1.2 && a.vals.piety < 1.3 && rnd() < .3;
      if (!bad && !arrange) return 'fail';
      const backing = adults(f).filter(q => q.faiths[0].dev > 1).reduce((s, q) => s + (trustIn(q, a) > trustIn(q, l) ? infl(q) : 0), 0), against = adults(f).reduce((s, q) => s + (trustIn(q,
        l) >= trustIn(q, a) ? infl(q) : 0), 0);
      const ok = backing * (1 + rnd()) > against * (1 + rnd()) * .7;
      const ff = fact({ verb: arrange ? 'omenArranged' : 'omenClaim', actor: a.id, target: l.id, fac: f.name, place: a.place, size: 4, vis: arrange ? 'hidden' : 'public', ok });
      if (arrange) fact({ verb: 'omenClaim', actor: a.id, target: l.id, fac: f.name, place: a.place, size: 4, ok, cause: ff.id });
      a.omenY = W.year; if (!ok) { L(l.id, a.id).griev += 4; a.rep[f.name] = clamp((a.rep[f.name] || 0) - 3, -10, 10); return 'fail'; }
      takeSeat(a, 'the omens'); l.legit = .5; return 'done'; }] });

  // ======== overthrow a ruler (5) ========
  GOALS.overthrow = { who: 'p', maxAge: 16, done: (a, g) => fac(a).leader !== g.target || !P(g.target) || P(g.target).died };
  HOOKS.person.push((p, f) => {
    const l = lead(f); if (!l || l === p || p.role !== 'head' || f.gov === 'rotating') return;
    const angry = (f.unrest || 0) >= 4 || l.legit < .6 || peek(p.id, l.id).griev > 6;
    if (angry && settledIn(p) && p.defiance > 1.15 && rnd() < .06) addGoal(p, 'overthrow', l.id,
      [(f.unrest || 0) >= 4 ? 'the people\'s anger at ' + full(l) : l.legit < .6 ? 'a ruler with a weak claim' : 'a grudge against ' + full(l)]);
  });
  const backingAgainst = (f, l, claimant) => { let for_ = (claimant.retainers + 2) * infl(claimant), against = (l.retainers + 5) * infl(l);
    for (const q of adults(f)) if (q !== l && q !== claimant) { if (trustIn(q, l) < trustIn(q, claimant) || peek(q.id, l.id).griev > 4) for_ += q.retainers * infl(q);
    else against += q.retainers * infl(q) * .6; } for_ *= 1 + (f.unrest || 0) / 6; return { for_, against }; };
  recipe({ goal: 'overthrow', key: 'over.claimant', who: 'p', time: 2, cost: 0,
    w: a => mult(a.defiance, a.charisma, TEMPER_W(a, 'hard', 1.3)),
    steps: [(a, g) => { const f = fac(a); const l = P(g.target);
      const claimant = eligible(a, f) ? a : kin(a).filter(q => eligible(q, f) && q.faction === f.name && age(q) >= PEOPLES[q.people].adult).sort((x, y) => infl(y) - infl(x))[0];
      if (!claimant) return 'fail'; g.claimant = claimant.id;
      fact({ verb: 'urgedRevolt', actor: a.id, target: l.id, other: claimant.id, fac: f.name, place: a.place, size: 3, vis: 'private', witnesses: heads(f).map(q => q.id) }); return 'next'; },
      (a, g) => { const f = fac(a); const l = P(g.target); const c = P(g.claimant); if (!l || l.died || !c || c.died) return 'fail'; const { for_, against } = backingAgainst(f, l, c);
        const win = for_ * (1 + rnd()) > against * (1 + rnd());
        if (win) { const killed = l.vals && rnd() < .5; if (killed) kill(l, a.id); else exile(l, a, 'driven from the seat');
          fact({ verb: 'rebellion', actor: a.id, target: l.id, other: c.id, fac: f.name, place: l.place || a.place, size: 6, harm: killed ? 6 : 3, tags: 'rebellion', killed });
          takeSeat(c, 'rebellion'); c.legit = .7; f.unrest = Math.max(0, (f.unrest || 0) - 3); return 'done'; }
        const dead = rnd() < .4; fact({ verb: 'rebellionFailed', actor: a.id, target: l.id, other: c.id, fac: f.name, place: a.place, size: 6, tags: 'rebellion', dead });
          if (dead) kill(a, l.id); else exile(a, l, 'for rebellion'); return 'fail'; }] });
  recipe({ goal: 'overthrow', key: 'over.palace', who: 'p', time: 2, cost: DAY * 600, ok: a => a.coin >= DAY * 600,
    w: a => mult(1 / a.vals.honour, a.defiance, a.temper === 'sharp' ? 1.4 : 1),
    steps: [(a, g) => { const l = P(g.target); if (!l || l.died) return 'done'; a.coin -= DAY * 600;
      const turned = rnd() < clamp(.3 + (1.3 - l.legit) * .4 - peek(l.id, a.id).trust / 20, .1, .7);
      fact({ verb: turned ? 'retainersTurned' : 'retainersLoyal', actor: a.id, target: l.id, fac: a.faction, place: l.place, size: 4, vis: turned ? 'hidden' : 'public' });
      if (!turned) { L(l.id, a.id).griev = 9; return 'fail'; } return 'next'; },
      (a, g) => { const f = fac(a); const l = P(g.target); if (!l || l.died) return 'done'; kill(l, a.id);
        fact({ verb: 'palaceBlow', actor: a.id, target: l.id, fac: f.name, place: l.place, size: 6, harm: 6, tags: 'seize' });
        const c = eligible(a, f) ? a : kin(a).find(q => eligible(q, f) && q.faction === f.name) || a; takeSeat(c, 'by force'); c.legit = .6; return 'done'; }] });
  recipe({ goal: 'overthrow', key: 'over.appeal', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.order, a.vals.piety),
    steps: [(a, g) => { const f = fac(a); const l = P(g.target); if (!l || l.died) return 'done';
      const priest = adults(f).filter(q => q !== l && q.faiths[0].dev > 1.25).sort((x, y) => y.faiths[0].dev - x.faiths[0].dev)[0];
      const yes = priest && rnd() < clamp((1.2 - l.legit) * .8 + (f.unrest || 0) / 12, .05, .6);
      fact({ verb: yes ? 'dismissedByFaith' : 'appealRejected', actor: a.id, target: l.id, other: priest ? priest.id : null, fac: f.name, place: a.place, size: yes ? 6 : 2 });
      if (!yes) return 'fail'; l.offices = l.offices.filter(o => o !== 'leader'); f.leader = null; f.vacant = true; seatLeader(f); return 'done'; }] });
  // the commons rise on their own when anger is high enough
  HOOKS.economy.push(() => {
    if (W.season !== 2) return;
    for (const f of facs()) { if ((f.unrest || 0) < 6) continue; const l = lead(f); if (!l) continue;
      const win = rnd() < clamp(.25 + ((f.unrest || 0) - 6) * .08 - (l.retainers / 60), .1, .7); const dead = Math.round(f.size * .01);
      if (win) { fact({ verb: 'rising', actor: l.id, fac: f.name, place: f.places[0] || l.place || null, size: 6, tags: 'rising', won: true, dead });
        exile(l, null, 'driven out by a rising'); f.leader = null; f.vacant = true; seatLeader(f); f.unrest = 1; }
      else { fact({ verb: 'rebellionCrushed', actor: l.id, fac: f.name, place: f.places[0] || l.place, size: 4, tags: 'harshJudgment', dead }); f.unrest = 2; l.legit = Math.max(.3, l.legit - .1); }
      f.size -= dead; }
  });

  // ======== exile, return home (26) ========
  function exile(v, by, why) { const from = v.faction;
    const to = facs().filter(x => x.name !== from).sort((x, y) => peek(y.name, from).griev - peek(x.name, from).griev + (rnd() - .5) * 3)[0]; v.offices = []; endOffices(v);
    v.exiledFrom = from; v.exiledY = W.year; if (to) { v.faction = to.name; v.place = to.places[0] || v.place; ALIVE = null;
    } { const ef = fact({ verb: 'exiled', actor: by ? by.id : null, target: v.id, fac: from, tfac: to ? to.name : null, place: v.place, size: 4, tags: 'outlaw', why: [why] });
    if (ef.snap.target) ef.snap.target.faction = from; } if (by) L(v.id, by.id).griev = Math.min(10, peek(v.id, by.id).griev + 5); }
  EXT.exile = exile;
  // an open killing within one's own side: the leader casts the killer out (unless the killer has since taken the seat or fled)
  HOOKS.economy.push(() => { for (const f of W.facts.slice(-250)) { if (f.verb !== 'killOpen' || f.exileDone || W.year - f.y > 2) continue;
    const k = P(f.actor), fl = W.factions[(f.snap.actor || {}).faction];
    if (!k || k.died || !fl || fl.gone || k.faction !== fl.name || (f.snap.target || {}).faction !== fl.name) { f.exileDone = true; continue; } const ruler = HELP.leaderOf(fl);
    if (!ruler || ruler.died || ruler.id === k.id) { f.exileDone = true; continue; } if (k.captive) continue; if (rnd() < .5) { f.exileDone = true;
    exile(k, ruler, 'the open killing of ' + nameOf(f.target) + ' among their own people'); } } });
  GOALS.returnHome = { who: 'p', maxAge: 30, done: a => !a.exiledFrom || a.faction === a.exiledFrom };
  HOOKS.person.push(p => { if (p.exiledFrom && W.year - (p.exiledY || 0) >= 5 && W.factions[p.exiledFrom] && !W.factions[p.exiledFrom].gone && p.faction !== p.exiledFrom
    && rnd() < .1) addGoal(p, 'returnHome', p.exiledFrom, ['exiled from ' + p.exiledFrom + ' in ' + p.exiledY]); });
  const goHome = (a, how) => { const f = W.factions[a.exiledFrom]; endOffices(a); a.faction = f.name; a.place = f.places[0] || a.place; ALIVE = null;
    fact({ verb: 'returned', actor: a.id, fac: f.name, place: a.place, size: 3, how }); a.exiledFrom = null; };
  recipe({ goal: 'returnHome', key: 'return.petition', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.order, 1 / a.vals.honour),
    steps: [a => { const f = W.factions[a.exiledFrom]; const l = lead(f); if (!l) return 'fail';
      const yes = rnd() < clamp(.15 + (l.vals.mercy - 1) * .5 - peek(l.id, a.id).griev / 15 + (W.year - a.exiledY) / 60, .05, .7);
      fact({ verb: yes ? 'pardoned' : 'pardonRefused', actor: l.id, target: a.id, fac: f.name, place: l.place, size: 2, tags: yes ? 'pardon' : null }); if (!yes) return 'fail';
      goHome(a, 'pardoned'); return 'done'; }] });
  recipe({ goal: 'returnHome', key: 'return.bought', who: 'p', time: 1, cost: DAY * 500, ok: a => a.coin >= DAY * 500,
    w: a => mult(a.vals.fair),
    steps: [a => { const f = W.factions[a.exiledFrom]; const l = lead(f); if (!l || rnd() > .5) return 'fail'; moveCoin(a, f, DAY * 500); goHome(a, 'bought'); return 'done'; }] });
  recipe({ goal: 'returnHome', key: 'return.retake', who: 'p', time: 1, cost: 0, ok: a => a.retainers >= 6 && W.factions[a.exiledFrom].gov !== 'rotating',
    w: a => mult(a.vals.honour, a.defiance, TEMPER_W(a, 'hard', 1.5)),
    steps: [a => { const f = W.factions[a.exiledFrom]; const l = lead(f); goHome(a, 'with armed men');
      if (l) { addGoal(a, 'overthrow', l.id, ['returned from exile to take back what was lost']); } return 'done'; }] });

  // ======== remove a rival (19): open, disgrace, exile, buy off ========
  recipe({ goal: 'remove', key: 'remove.open', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.honour, a.vals.honour, TEMPER_W(a, 'hard', 1.4)),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done';
      const s = (a.retainers + 3) * (1 + rnd()), d = (v.retainers + 3) * (1 + rnd()) * ((v.guarded || 0) > W.year ? 1.6 : 1); if (s > d) { kill(v, a.id);
      fact({ verb: 'killOpen', actor: a.id, target: v.id, place: v.place, size: 6, harm: 6, tags: 'killOpen', why: g.why }); return 'done';
      } fact({ verb: 'attackFail', actor: a.id, target: v.id, place: v.place, size: 4, harm: 3, tags: 'attackOpen', why: g.why }); return 'fail'; }] });
  recipe({ goal: 'remove', key: 'remove.disgrace', who: 'p', time: 1, cost: 0, ok: (a, g) => [...a.knows].some(id => { const f = W.facts[id];
    return f.actor === g.target && f.vis === 'hidden' && !f.revealed && f.size >= 3; }),
    w: a => mult(a.vals.order, a.temper === 'sharp' ? 1.5 : 1),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done';
      const sec = [...a.knows].map(id => W.facts[id]).find(f => f.actor === v.id && f.vis === 'hidden' && !f.revealed && f.size >= 3); if (!sec) return 'fail'; sec.revealed = W.year;
      fact({ verb: 'secretRevealed', actor: a.id, target: v.id, shown: v.id, place: a.place, size: sec.size, about: sec.id, tags: sec.tags, why: ['to disgrace ' + full(v)] });
      for (const fn of Object.keys(v.rep)) v.rep[fn] = clamp(v.rep[fn] - 3, -10, 10); if (v.offices.includes('leader')) v.legit = Math.max(.3, v.legit - .3); else v.offices = []; return 'done'; }] });
  recipe({ goal: 'remove', key: 'remove.exile', who: 'p', time: 1, cost: 0, ok: (a, g) => a.offices.includes('leader') && P(g.target) && P(g.target).faction === a.faction,
    w: a => mult(a.vals.order, 1 / a.vals.mercy),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done'; exile(v, a, 'outlawed by ' + full(a)); return 'done'; }] });
  recipe({ goal: 'remove', key: 'remove.buyOff', who: 'p', time: 1, cost: DAY * 800, ok: a => a.coin >= DAY * 800,
    w: a => mult(a.vals.fair, a.vals.mercy),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done'; const yes = rnd() < clamp(.3 + (1 - v.vals.honour) * .5 + (v.coin < DAY * 300 ? .2 : 0), .05, .7);
      fact({ verb: yes ? 'boughtOff' : 'buyOffRefused', actor: a.id, target: v.id, place: v.place, size: 2, vis: 'private' }); if (!yes) return 'fail'; moveCoin(a, v, DAY * 800);
      const to = facs().filter(x => x.name !== v.faction && x.name !== a.faction)[0]; if (to) { v.faction = to.name; v.place = to.places[0] || v.place; v.offices = []; endOffices(v);
      ALIVE = null; } return 'done'; }] });

  // ======== suppress a group inside your own land (7) ========
  GOALS.suppress = { who: 'f', maxAge: 12, done: (a, g) => !((a.incomers || {})[g.target] > a.size * .08) };
  const recentlyAbsorbed = (f, pp) => W.year - ((f.absorbedY || {})[pp] || -99) < 25;
  HOOKS.cands.push((f, cands) => { for (const [pp, n] of Object.entries(f.incomers || {})) if (n > f.size * .08 && pp !== f.people && !recentlyAbsorbed(f,
    pp) && !f.goals.some(g => g.type === 'suppress' && g.target === pp)) cands.push({ type: 'suppress', target: pp,
    cause: 'about ' + n.toLocaleString('en-US') + ' ' + pp + ' newcomers among them' }); });
  HOOKS.score.suppress = m => (2 - m.vals.outsiders) * (m.temper === 'hard' ? 1.4 : 1);
  HOOKS.commons.suppress = () => .9;
  const kinFaction = pp => facs().filter(x => x.people === pp).sort((x, y) => y.size - x.size)[0];
  recipe({ goal: 'suppress', key: 'suppress.force', who: 'f', time: 1, cost: 0,
    w: a => mult(1 / leaderOf(a).vals.outsiders, 1 / leaderOf(a).vals.mercy, TEMPER_W(leaderOf(a), 'hard', 1.5)),
    steps: [(a, g) => { const n = a.incomers[g.target]; const to = kinFaction(g.target); a.size -= n; a.incomers[g.target] = 0; if (to) { to.size += n;
      } fact({ verb: 'drivenOut', fac: a.name, tfac: to ? to.name : null, actor: a.leader, place: a.places[0], size: 4, tags: 'driveOut', people: g.target, count: n, byFac: a.name,
      harmFaction: to ? to.name : null }); return 'done'; }] });
  recipe({ goal: 'suppress', key: 'suppress.law', who: 'f', time: 1, cost: 0, ok: (a, g) => W.year - ((a.lawsY || {})[g.target] || -99) > 15,
    w: a => mult(leaderOf(a).vals.order, 1 / leaderOf(a).vals.outsiders),
    steps: [(a, g) => { a.lawsY = a.lawsY || {}; a.lawsY[g.target] = W.year; a.incomers[g.target] = Math.round(a.incomers[g.target] * .7); a.unrest = (a.unrest || 0) + .5;
      const to = kinFaction(g.target); if (to) L(to.name, a.name).griev += 1.5;
      fact({ verb: 'lawsAgainst', fac: a.name, actor: a.leader, place: a.places[0], size: 3, tags: 'outlaw', people: g.target }); return 'done'; }] });
  recipe({ goal: 'suppress', key: 'suppress.absorb', who: 'f', time: 3, cost: 0,
    w: a => mult(leaderOf(a).vals.outsiders, leaderOf(a).vals.mercy),
    steps: [(a, g) => { a.incomers[g.target] = 0; a.absorbedY = a.absorbedY || {}; a.absorbedY[g.target] = W.year;
      fact({ verb: 'absorbed', fac: a.name, actor: a.leader, place: a.places[0], size: 2, tags: 'absorb', people: g.target }); return 'done'; }] });

  // ======== protect kin (13) ========
  GOALS.protectKin = { who: 'p', maxAge: 12, done: (a, g) => !P(g.target) || P(g.target).died || (P(g.target).guarded || 0) > W.year };
  let THREATS = new Map(); HOOKS.economy.push(() => { THREATS = new Map();
    for (const q of alive()) for (const g of q.goals) if ((g.type === 'remove' || g.type === 'avenge') && P(g.target)) { const arr = THREATS.get(g.target) || []; arr.push(q);
    THREATS.set(g.target, arr); } });
  HOOKS.person.push(p => { for (const k of kin(p)) { const threat = (THREATS.get(k.id) || []).find(q => peek(q.id,
    k.id).griev > 7 || [...p.knows].some(id => W.facts[id].actor === q.id && W.facts[id].target === k.id));
    if (threat && rnd() < .3) { addGoal(p, 'protectKin', k.id, [full(threat) + ' threatened ' + full(k)], { threat: threat.id }); break; } } });
  recipe({ goal: 'protectKin', key: 'kin.guard', who: 'p', time: 1, cost: 0, ok: a => a.retainers >= 2,
    w: a => mult(a.vals.kin),
    steps: [(a, g) => { const k = P(g.target); k.guarded = W.year + 5; fact({ verb: 'guarded', actor: a.id, target: k.id, place: k.place, size: 1 }); return 'done'; }] });
  recipe({ goal: 'protectKin', key: 'kin.sendAway', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.mercy, a.vals.outsiders),
    steps: [(a, g) => { const k = P(g.target);
      const host = facs().filter(x => x.name !== a.faction && peek(x.name, a.faction).griev < 3).sort((x, y) => peek(y.name, a.faction).trust - peek(x.name, a.faction).trust)[0];
      if (!host) return 'fail'; k.place = host.places[0] || k.place; k.guarded = W.year + 8;
      fact({ verb: 'sentAway', actor: a.id, target: k.id, tfac: host.name, place: k.place, size: 2, tags: 'foster' }); return 'done'; }] });
  recipe({ goal: 'protectKin', key: 'kin.removeThreat', who: 'p', time: 1, cost: 0,
    w: a => mult(1 / a.vals.mercy, a.vals.honour),
    steps: [(a, g) => { if (!g.threat || !P(g.threat) || P(g.threat).died) return 'done'; addGoal(a, 'remove', g.threat, ['threatened ' + full(P(g.target))]);
      P(g.target).guarded = W.year + 2; return 'done'; }] });
  recipe({ goal: 'protectKin', key: 'kin.shelter', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.order),
    steps: [(a, g) => { const k = P(g.target);
      const pr = adults(fac(a)).filter(q => q !== a && q !== P(g.target) && q.retainers > a.retainers + 3).sort((x, y) => peek(y.id, a.id).trust - peek(x.id, a.id).trust)[0];
      if (!pr || rnd() > .6) return 'fail'; k.guarded = W.year + 5; L(a.id, pr.id).debts.push({ what: 'protection', y: W.year });
      fact({ verb: 'sheltered', actor: pr.id, target: k.id, other: a.id, place: k.place, size: 1 }); return 'done'; }] });

  // ======== gain an ally or patron (18) ========
  GOALS.patron = { who: 'p', maxAge: 12, done: a => !!a.patron && P(a.patron) && !P(a.patron).died };
  HOOKS.person.push((p, f) => { if (!p.patron && p.role === 'head' && infl(p) < infl(lead(f) || p) * .4 && p.charisma > 1 && rnd() < .02) addGoal(p, 'patron', null,
    ['a small house looking for a great friend']); });
  const patronCand = a => alive().filter(q => q !== a && !q.captive && infl(q) > infl(a) * 1.5 && peek(q.id, a.id).griev < 3).sort((x, y) => infl(y) - infl(x) + (rnd() - .5))[0];
  const bindPatron = (a, q, how) => { a.patron = q.id; L(q.id, a.id).trust += 2; L(a.id, q.id).trust += 2;
    fact({ verb: 'patronage', actor: a.id, target: q.id, place: a.place, size: 1, tags: 'patron', how }); };
  recipe({ goal: 'patron', key: 'patron.gift', who: 'p', time: 1, cost: DAY * 200, ok: a => a.coin >= DAY * 200,
    w: a => mult(a.vals.fair),
    steps: [a => { const q = patronCand(a); if (!q || rnd() > .6) return 'fail'; moveCoin(a, q, DAY * 200); bindPatron(a, q, 'gifts'); return 'done'; }] });
  recipe({ goal: 'patron', key: 'patron.service', who: 'p', time: 2, cost: 0, ok: a => a.retainers >= 2,
    w: a => mult(a.vals.honour),
    steps: [a => { const q = patronCand(a); if (!q || rnd() > .55) return 'fail'; q.retainers += 2; a.retainers -= 2; bindPatron(a, q, 'service'); return 'done'; }] });
  recipe({ goal: 'patron', key: 'patron.marriage', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.kin),
    steps: [a => { const q = patronCand(a); if (!q) return 'fail';
      const x = [a, ...kin(a)].find(z => !HELP.married(z) && !z.captive && age(z) >= PEOPLES[z.people].adult && age(z) < PEOPLES[z.people].life * .5);
      const y = x && [q, ...kin(q)].find(z => !HELP.married(z) && !z.captive && z.sex !== x.sex && age(z) >= PEOPLES[z.people].adult && age(z) < PEOPLES[z.people].life * .5);
      if (!y || rnd() > .5) return 'fail'; marry(x, y, 'to bind ' + full(a) + ' to ' + full(q)); bindPatron(a, q, 'marriage'); return 'done'; }] });
  recipe({ goal: 'patron', key: 'patron.enemy', who: 'p', time: 1, cost: 0,
    w: a => mult(a.charisma),
    steps: [a => { const q = patronCand(a); if (!q) return 'fail';
      const foe = Object.keys(W.links).map(k => k.split('|')).find(([x, y]) => x === q.id && peek(x, y).griev > 5 && P(y) && peek(a.id, y).griev > 3); if (!foe) return 'fail';
      bindPatron(a, q, 'a common enemy in ' + full(P(foe[1]))); return 'done'; }] });

  // ======== defect (21) ========
  GOALS.defect = { who: 'p', maxAge: 8, done: (a, g) => a.faction !== g.from };
  HOOKS.person.push((p, f) => { const l = lead(f); if (!l || l === p || p.offices.includes('leader')) return;
    if (W.year - (p.defectedY || -99) > 15 && (peek(p.id, l.id).griev > 6 || (p.rep[f.name] || 0) < -5) && p.vals.kin < 1.3 && rnd() < .05) addGoal(p, 'defect', null, [peek(p.id,
    l.id).griev > 6 ? 'a grudge against ' + full(l) : 'scorned by their own'], { from: f.name }); });
  const newHome = a => facs().filter(x => x.name !== a.faction && !(a.leftFactions || []).includes(x.name) && peek(x.name, a.faction).griev >= 0).sort((x, y) => (peek(a.id,
    y.leader).trust + peek(y.name, a.faction).griev) - (peek(a.id, x.leader).trust + peek(x.name, a.faction).griev))[0];
  const leave = (a, how, extra) => { const to = newHome(a); if (!to) return false; const from = a.faction; a.leftFactions = [...(a.leftFactions || []), from]; a.defectedY = W.year;
    a.faction = to.name; a.place = to.places[0] || a.place; endOffices(a); ALIVE = null;
    fact({ verb: 'defected', actor: a.id, fac: from, tfac: to.name, place: a.place, size: 3, tags: 'defect', how, byFac: to.name, harmFaction: how === 'quietly' ? null : from, ...extra });
    return true; };
  recipe({ goal: 'defect', key: 'defect.quiet', who: 'p', time: 1, cost: 0,
    w: a => mult(1 / a.vals.honour, a.temper === 'wary' ? 1.4 : 1),
    steps: [a => leave(a, 'quietly') ? 'done' : 'fail'] });
  recipe({ goal: 'defect', key: 'defect.withSomething', who: 'p', time: 1, cost: 0,
    w: a => mult(1 / a.vals.fair, a.temper === 'sharp' ? 1.5 : 1),
    steps: [a => { const f = fac(a); const take = Math.round(f.coin * .03); f.coin -= take; a.coin += take;
      const sec = [...a.knows].map(id => W.facts[id]).find(x => x.vis === 'hidden' && !x.revealed && x.actor !== a.id && P(x.actor) && P(x.actor).faction === a.faction);
      const ok = leave(a, 'with something', { amount: take, secret: sec ? sec.id : null }); if (ok && sec) { sec.revealed = W.year;
      fact({ verb: 'secretRevealed', actor: a.id, target: sec.actor, shown: sec.actor, place: a.place, size: sec.size, about: sec.id, tags: sec.tags, why: ['brought over by a defector'] });
      } return ok ? 'done' : 'fail'; }] });
  recipe({ goal: 'defect', key: 'defect.open', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.honour, a.defiance),
    steps: [a => { a.sittingOut = W.year + 2; return leave(a, 'openly') ? 'done' : 'fail'; }] });

  // ======== find a home (25): found a settlement in a hard place ========
  let newPlaces = 0;
  recipe({ goal: 'home', key: 'home.found', who: 'f', time: 4, cost: 0,
    w: a => mult(leaderOf(a).vals.order, leaderOf(a).vals.honour),
    steps: [a => { fact({ verb: 'travel', fac: a.name, actor: a.leader, place: null, size: 2, what: 'to the edge of ' + (EXT.zoneName || 'the wild') }); return 'next'; },
      a => { const names = ['Thornhold', 'Ashfield', 'Ruinmouth', 'Bramblegate', 'Greyreach', 'Lastwell']; let name;
        do { name = names[newPlaces++ % names.length] + (newPlaces > names.length ? ' ' + newPlaces : '');
        } while ((W.keeps || []).some(k => k.name === name) || (W.villages || []).some(v => v.name === name) || W.places[name]);
        /* Dec 2026: never the name of a keep or village */ const edge = EXT.zoneEdge ? EXT.zoneEdge() : [];
        const near = edge.length ? pick(edge) : pick(Object.keys(W.places).filter(n => !W.places[n].swallowed));
        /* its own ground: a free spot near the town they left, from the map (ground.js); worlds without a map keep the old way */
        const from = W.places[near] || {}, taken = s => Object.values(W.places).some(p => p.x === s.x && p.y === s.y), far = s => Math.hypot(s.x - from.x, s.y - from.y);
        const spot = Object.values(W.places).flatMap(p => p.room || []).filter(s => !taken(s)).sort((a, b) => far(a) - far(b))[0] || { x: from.x, y: from.y, hab: ['forest'] };
        W.places[name] = { name, land: .6, walls: 0, holder: null, lord: null, food: 3, size: 0, base: a.size || 2000, founded: W.year, ...spot };
        NEIGHBOURS.push([name, near]); W.places[name].land0 = .6;
        if (W.zone && W.zone.rate && edge.length) { W.zone.border.add(name); W.zone.creepAt[name] = 2; } W.places[name].holder = a.name; W.places[name].people = a.people;
        W.places[name].size = a.size; a.places.push(name); members(a).forEach(p => p.place = name);
        fact({ verb: 'foundedSettlement', fac: a.name, actor: a.leader, place: name, size: 6, near }); return 'done'; }] });
})();
