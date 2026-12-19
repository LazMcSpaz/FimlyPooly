const rnd = HELP.dice(10039, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Batch 3 goals: justice and secrets. The missing recipes of avenge (8: duel by proxy, ruin them),
// learn the truth (9: ask around, judgment, squeeze), end a feud (11: apology, goodwill, exhaustion), win a match (15: persuade, affair);
// new goals: expose a wrongdoer (10), restore honour (12), get leverage (20), and shift blame (32);
// and the missing hush recipes (31: silence, bury).
(() => {
  const { facs, exile, capture, release } = EXT;
  const lead = f => HELP.leaderOf(f);
  const arbiterFor = (...sides) => alive().filter(p => p.people === 'Tadoro' && age(p) > 30 && !p.captive && !p.offices.includes('leader') && !sides.includes(p.faction)
    && !sides.includes(p.id)).sort((x, y) => y.vals.fair - x.vals.fair)[0];
  Object.assign(TAGS, { proxyDuel: { honour: 0.5, order: 0.5 }, ruin: { fair: -1, honour: -0.5 }, squeeze: { mercy: -1.5, order: -0.5 }, expose: { fair: 1.5, order: 1 },
    penance: { piety: 1.5, mercy: 0.5, honour: 0.3 }, affair: { kin: -1.5, order: -1 }, hostage: { mercy: -1, honour: -0.5 }, blackmail: { fair: -2, honour: -1 }, buryEvidence: { fair: -1 } });
  Object.assign(WK, { hostage: 'harm', affairKnown: 'insult', squeezed: 'harm', blackmail: 'insult' });
  Object.assign(WRONG, { hostage: f => 'holding ' + nameOf(f.target) + ' hostage', affairKnown: f => 'the affair of ' + nameOf(f.actor) + ' with ' + nameOf(f.target),
    squeezed: f => 'the rough handling of ' + nameOf(f.target), blackmail: f => 'blackmail of ' + nameOf(f.target) });

  // ======== avenge (8): duel by proxy, ruin them ========
  recipe({ goal: 'avenge', key: 'avenge.proxy', who: 'p', time: 1, cost: DAY * 300, ok: (a,
    g) => P(g.target) && !PEOPLES[a.people].duels && a.coin >= DAY * 300 && W.year - ((a.proxyTried || {})[g.target] || -99) >= 10 && alive().some(q => PEOPLES[q.people].duels
    && q.faction !== P(g.target).faction && age(q) < 50 && !q.captive),
    w: a => mult(a.vals.honour, a.vals.order),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done';
      const champ = alive().filter(q => PEOPLES[q.people].duels && q.faction !== v.faction && age(q) < 50 && !q.captive && !q.offices.length
      && !Object.values(W.factions).some(f => f.heir === q.id)).sort((x, y) => y.vals.honour - x.vals.honour)[0]; if (!champ) return 'fail'; a.coin -= DAY * 300; champ.coin += DAY * 300;
      (a.proxyTried = a.proxyTried || {})[v.id] = W.year;
      const accept = rnd() < clamp(.3 + v.vals.honour * .3, .2, .9);
        if (!accept) { fact({ verb: 'proxyRefused', actor: v.id, target: a.id, other: champ.id, place: v.place, size: 3, tags: 'duelRefused' }); settle(a, v.id, 2); return 'done'; }
      const win = rnd() < .6; const died = rnd() < .25;
      fact({ verb: 'proxyDuel', actor: a.id, target: v.id, other: champ.id, place: v.place, size: 3, tags: 'proxyDuel', won: win, died, why: g.why });
      if (died) { if (win) kill(v, champ.id); else kill(champ, v.id); }
      if (win) { settle(a, v.id, 6); return 'done'; } return 'fail'; }] });
  recipe({ goal: 'avenge', key: 'avenge.ruin', who: 'p', time: 2, cost: 0, ok: (a,
    g) => P(g.target) && ([...a.knows].some(id => W.facts[id].actor === g.target && W.facts[id].vis === 'hidden' && !W.facts[id].revealed) || W.loans.some(l => l.open && l.from === a.id
    && l.to === g.target)),
    w: a => mult(1 / a.vals.mercy, a.temper === 'sharp' ? 1.5 : 1),
    steps: [(a, g) => { const v = P(g.target); if (!v || v.died) return 'done'; const sec = [...a.knows].map(id => W.facts[id]).find(f => f.actor === v.id && f.vis === 'hidden' && !f.revealed);
      if (sec) { sec.revealed = W.year; fact({ verb: 'secretRevealed', actor: a.id, target: v.id, shown: v.id, place: a.place, size: sec.size, about: sec.id, tags: sec.tags, why: g.why });
        for (const fn of Object.keys(v.rep)) v.rep[fn] = clamp(v.rep[fn] - 3, -10, 10); settle(a, v.id, 4); return 'done'; }
      const l = W.loans.find(l => l.open && l.from === a.id && l.to === v.id); if (l) { l.due = W.year; l.called = false;
        fact({ verb: 'ruinDebt', actor: a.id, target: v.id, place: a.place, size: 2, tags: 'ruin', amount: l.amount }); settle(a, v.id, 2); return 'done'; } return 'fail'; }] });

  // ======== learn the truth (9): ask around, judgment, squeeze ========
  const learn = (a, f, how) => { a.learned = a.learned || new Set(); a.learned.add(f.id);
    fact({ verb: 'truthFound', actor: a.id, target: f.actor, place: a.place, vis: 'private', size: 3, about: f.id, how }); };
  const buriedK = f => f.buried ? .5 : 1;
  recipe({ goal: 'truth', key: 'truth.ask', who: 'p', time: 2, cost: DAY * 100, ok: a => a.coin >= DAY * 100,
    w: a => mult(a.charisma, a.vals.fair),
    steps: [(a, g) => { const f = W.facts[g.target]; a.coin -= DAY * 100; const seen = [...f.truthKnowers].map(P).filter(q => q && !q.died && q.id !== f.actor && q.id !== a.id);
      const ch = (seen.length ? .25 + seen.length * .1 : .08) * buriedK(f); if (rnd() < ch) { learn(a, f, 'asking around'); return 'next'; } return 'wait'; },
      (a, g) => { reveal(W.facts[g.target], a); return 'done'; }] });
  recipe({ goal: 'truth', key: 'truth.judgment', who: 'p', time: 2, cost: 0, ok: a => !!arbiterFor(a.faction),
    w: a => mult(a.vals.order, a.vals.fair),
    steps: [(a, g) => { const f = W.facts[g.target]; const doer = P(f.actor); const arb = arbiterFor(a.faction, doer && doer.faction); if (!arb) return 'fail';
      const ch = clamp(.2 + f.truthKnowers.size * .08 + arb.vals.fair * .1, .1, .6) * buriedK(f); const found = rnd() < ch;
      fact({ verb: 'inquiry', actor: arb.id, target: a.id, place: arb.place, size: 2, about: f.id, found }); if (!found) return 'fail'; learn(a, f, 'an inquiry'); reveal(f, arb); return 'done'; }] });
  recipe({ goal: 'truth', key: 'truth.squeeze', who: 'p', time: 1, cost: 0, ok: (a, g) => (W.facts[g.target].helpers || []).some(id => P(id) && !P(id).died),
    w: a => mult(1 / a.vals.mercy, TEMPER_W(a, 'hard', 1.5)),
    steps: [(a, g) => { const f = W.facts[g.target]; const h = (f.helpers || []).map(P).find(q => q && !q.died); if (!h) return 'fail';
      const talks = rnd() < clamp(.4 + (1 - h.vals.honour) * .4 - peek(h.id, f.actor).fear / 20, .15, .8);
      fact({ verb: 'squeezed', actor: a.id, target: h.id, place: h.place, size: 3, tags: 'squeeze', harm: (h.captive || h.outlaw || h.menace || h.legend === 'villain') ? 0 : 2,
      talked: talks }); if (!talks) return 'fail'; learn(a, f, 'a confession'); reveal(f, a); return 'done'; }] });

  // ======== expose a wrongdoer (10) ========
  GOALS.expose = { who: 'p', maxAge: 12, done: (a, g) => !!W.facts[g.target].revealed };
  HOOKS.person.push(p => {
    if (p.vals.fair < 1.2 || rnd() > .1) return;
    for (const fid of p.learned || []) { const f = W.facts[fid];
      if (!f.revealed && f.actor !== p.id && !(f.helpers || []).includes(p.id) && peek(p.id, f.actor).fear < 4) { addGoal(p, 'expose', fid,
      ['knew the truth of ' + (WRONG[f.verb] ? WRONG[f.verb](f) : 'a hidden deed')]); break; } }
    for (const fid of p.knows) { const f = W.facts[fid];
      if (f.truthKnowers.has(p.id) && f.actor !== p.id && !(f.helpers || []).includes(p.id) && !f.revealed && f.size >= 3 && f.vis === 'hidden' && peek(p.id, f.actor).fear < 4) { addGoal(p,
      'expose', fid, ['saw what really happened']); break; } }
  });
  recipe({ goal: 'expose', key: 'expose.reveal', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.fair, a.vals.order),
    steps: [(a, g) => { const f = W.facts[g.target]; if (f.revealed) return 'done'; if (f.verb === 'killHidden') reveal(f, a); else { f.revealed = W.year;
      fact({ verb: 'secretRevealed', actor: a.id, target: f.actor, shown: f.actor, place: a.place, size: Math.max(3, f.size), about: f.id, tags: f.tags || 'expose', why: g.why }); } return 'next'; },
      (a, g) => { const f = W.facts[g.target]; const doer = P(f.actor); if (!doer || doer.died) return 'done'; const l = lead(fac(doer) || {});
        if (l && l !== doer && rnd() < clamp(l.vals.order * .4, .1, .7)) { fact({ verb: 'judged', actor: l.id, target: doer.id, place: l.place, size: 4, tags: 'expose', about: f.id });
        if (f.size >= 6) exile(doer, l, 'for ' + (WRONG[f.verb] ? WRONG[f.verb](f) : 'a hidden deed')); else doer.coin = Math.round(doer.coin * .6); } return 'done'; }] });

  // ======== end a feud (11): apology, goodwill, exhaustion ========
  recipe({ goal: 'peace', key: 'peace.apology', who: 'f', time: 1, cost: 0, ok: (a, g) => { const mine = W.wrongs.filter(w => w.open && w.by === a.name && w.to === g.target),
    theirs = W.wrongs.filter(w => w.open && w.by === g.target && w.to === a.name);
    return mine.length && mine.reduce((s, w) => s + w.size, 0) > theirs.reduce((s, w) => s + w.size, 0) && !mine.some(w => w.kind === 'land'); },
    w: a => mult(leaderOf(a).vals.mercy, leaderOf(a).vals.fair, 1 / leaderOf(a).vals.honour),
    steps: [(a, g) => { const tf = W.factions[g.target]; if (!tf) return 'fail'; const mine = W.wrongs.filter(w => w.open && w.by === a.name && w.to === tf.name);
      const price = Math.min(a.coin, mine.reduce((s, w) => s + (CLAIM[w.kind](w).amount || 0), 0));
      const yes = rnd() < clamp(.35 + leaderOf(tf).vals.mercy * .2 + leaderOf(tf).vals.fair * .1 - peek(tf.name, a.name).griev / 20, .1, .9);
      fact({ verb: yes ? 'apologyAccepted' : 'apologyRefused', fac: a.name, tfac: tf.name, actor: a.leader, target: tf.leader, place: (HELP.leaderOf(tf) || {}).place, size: yes ? 6 : 2,
      tags: 'apology', amount: price }); if (!yes) return 'fail'; moveCoin(a, tf, price); makePeace(a, tf); return 'done'; }] });
  recipe({ goal: 'peace', key: 'peace.goodwill', who: 'f', time: 2, cost: 0, ok: (a,
    g) => W.captives.some(id => P(id) && P(id).captive.by === a.name && P(id).faction === g.target) || W.loans.some(l => l.open && l.from === a.name && l.to === g.target),
    w: a => mult(leaderOf(a).vals.mercy),
    steps: [(a, g) => { const cap = W.captives.map(P).filter(q => q && q.captive.by === a.name && q.faction === g.target); for (const q of cap) release(q, 'released in goodwill');
      const ln = W.loans.filter(l => l.open && l.from === a.name && l.to === g.target); for (const l of ln) { l.open = false; l.how = 'forgiven';
      } fact({ verb: 'goodwill', fac: a.name, tfac: g.target, actor: a.leader, target: W.factions[g.target].leader, place: (HELP.leaderOf(a) || {}).place, size: 3, tags: 'peace',
      captives: cap.length, debts: ln.length }); L(g.target, a.name).griev = Math.max(0, peek(g.target, a.name).griev - 3); return 'next'; },
      (a, g) => { const tf = W.factions[g.target]; if (!tf) return 'fail'; const yes = rnd() < clamp(.6 - peek(tf.name, a.name).griev / 15 + leaderOf(tf).vals.mercy * .2, .1, .95);
        fact({ verb: yes ? 'peaceMade' : 'peaceRefused', fac: a.name, tfac: tf.name, actor: a.leader, target: tf.leader, place: (HELP.leaderOf(tf) || {}).place, size: yes ? 6 : 1,
        tags: yes ? 'peace' : null, why: ['after a gesture of goodwill'] }); if (yes) makePeace(a, tf); return yes ? 'done' : 'fail'; }] });
  recipe({ goal: 'peace', key: 'peace.exhaustion', who: 'f', time: 4, cost: 0,
    w: a => mult(leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'wary', 1.4)),
    steps: [(a, g) => { const tf = W.factions[g.target]; if (!tf) return 'fail'; const worn = (x => x.food > 4 || x.coin < taxYear(x) * .15 || (x.unrest || 0) >= 3);
      if (!(worn(a) && worn(tf))) return 'wait';
      fact({ verb: 'peaceMade', fac: a.name, tfac: tf.name, actor: a.leader, target: tf.leader, place: (HELP.leaderOf(tf) || {}).place, size: 6, tags: 'peace',
      why: ['both sides worn out'] }); makePeace(a, tf); return 'done'; }] });

  // ======== win a match (15): persuade the family, affair ========
  recipe({ goal: 'marry', key: 'marry.persuade', who: 'p', time: 2, cost: DAY * 300, ok: a => a.coin >= DAY * 300,
    w: a => mult(a.vals.fair, a.vals.kin),
    steps: [a => { const y = alive().filter(p => p.sex !== a.sex && !HELP.married(p) && !p.captive && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55
      && p.house !== a.house).sort((p, q) => (q.estate - p.estate) * .02 + (rnd() - .5) * 3)[0]; if (!y) return 'fail'; const fam = y.parents.map(P).find(q => q && !q.died) || y;
      const yes = rnd() < clamp(.5 + (a.estate - y.estate) / 300 - peek(fam.id, a.id).griev / 10, .15, .9); if (!yes) return 'fail'; moveCoin(a, fam, DAY * 300);
      marry(a, y, a.sex === 'M' ? 'after paying a bride-price' : 'with a dowry paid'); return 'done'; }] });
  GOALS.affair = { who: 'p', maxAge: 8, done: a => !!a.affair };
HOOKS.person.push(p => { if (HELP.married(p) && !p.affair && p.defiance > 1.3 && p.vals.kin < 1.1
   && age(p) < PEOPLES[p.people].life * .5 && rnd() < .01) addGoal(p, 'affair', null, ['an unhappy match']); });
  recipe({ goal: 'affair', key: 'affair.secret', who: 'p', time: 1, cost: 0, ok: a => !a.affair,
    w: a => mult(a.defiance, 1 / a.vals.order, 1 / a.vals.kin),
    steps: [a => { const y = alive().filter(p => p.sex !== a.sex && HELP.married(p) && !p.captive && p.faction !== a.faction && age(p) >= PEOPLES[p.people].adult
      && age(p) < PEOPLES[p.people].life * .5 && (p.place === a.place || rnd() < .2))[0]; if (!y) return 'fail';
      fact({ verb: 'affair', actor: a.id, target: y.id, place: a.place, size: 3, vis: 'hidden', tags: 'affair' }); a.affair = y.id; return 'done'; }] });
  // an affair that becomes known is a wrong to the betrayed spouse's people
  HOOKS.economy.push(() => { if (W.season !== 3) return;
    for (const f of W.facts.slice(-600)) if (f.verb === 'affair' && !f.known && f.knowers.size > 3 && P(f.actor) && !P(f.actor).died && P(f.target) && !P(f.target).died) { f.known = true;
    const y = P(f.target); const sp = y && P(y.spouse); const af = (P(f.actor) || {}).faction;
    fact({ verb: 'affairKnown', actor: f.actor, target: f.target, place: f.place, size: 3, tags: 'affair', harmFaction: sp && sp.faction !== af ? sp.faction : null, byFac: af });
    if (sp) L(sp.id, f.actor).griev = Math.min(10, peek(sp.id, f.actor).griev + 6); } });

  // ======== restore honour (12) ========
  GOALS.honour = { who: 'p', maxAge: 12, done: a => (a.rep[a.faction] || 0) > -1 };
  HOOKS.person.push(p => { if ((p.rep[p.faction] || 0) < -3 && p.vals.honour > 1 && rnd() < .1) addGoal(p, 'honour', null, ['disgraced (' + (p.rep[p.faction] || 0).toFixed(0) + ')']); });
  recipe({ goal: 'honour', key: 'honour.deeds', who: 'p', time: 1, cost: 0, ok: a => a.retainers >= 2,
    w: a => mult(a.vals.honour, a.vals.honour),
    steps: [a => { addGoal(a, 'standing', null, ['to wipe out a disgrace']); a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + .5, -10, 10); return 'done'; }] });
  recipe({ goal: 'honour', key: 'honour.penance', who: 'p', time: 3, cost: DAY * 200, ok: a => a.coin >= DAY * 200,
    w: a => mult(a.vals.piety, a.faiths[0].dev),
    steps: [a => { fact({ verb: 'apologizedPublicly', actor: a.id, place: a.place, size: 2, tags: 'apology' }); return 'next'; },
      a => { a.coin -= DAY * 200; a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 3, -10, 10);
        fact({ verb: 'pilgrimage', actor: a.id, place: a.place, size: 2, tags: 'penance', faith: a.faiths[0].faith }); return 'done'; }] });
  recipe({ goal: 'honour', key: 'honour.silence', who: 'p', time: 1, cost: 0, ok: a => [...a.knows].some(id => W.facts[id].actor === a.id && W.facts[id].revealed && W.year - W.facts[id].revealed < 5),
    w: a => mult(1 / a.vals.fair),
    steps: [a => { const f = [...a.knows].map(id => W.facts[id]).find(f => f.actor === a.id && f.revealed); addGoal(a, 'hush', f.id, ['to bury the disgrace']); return 'done'; }] });
  recipe({ goal: 'honour', key: 'honour.blame', who: 'p', time: 1, cost: 0,
    ok: a => [...a.knows].some(id => W.facts[id].actor === a.id && W.facts[id].size >= 3 && !W.facts[id].blameTried && W.year - W.facts[id].y < 10),
    w: a => mult(1 / a.vals.fair, 1 / a.vals.honour, a.temper === 'sharp' ? 1.5 : 1),
    steps: [a => { const f = [...a.knows].map(id => W.facts[id]).filter(f => f.actor === a.id && f.size >= 3 && !f.blameTried && W.year - f.y < 10 && !COVER.has(f.verb)).pop();
      if (!f) return 'fail'; addGoal(a, 'shiftBlame', f.id, ['to turn a disgrace around']); return 'done'; }] });

  // ======== get leverage over someone (20) ========
  GOALS.leverage = { who: 'p', maxAge: 12, done: (a, g) => !!(a.lever && a.lever[g.target]), gone: g => isGone(g.target) };
  HOOKS.person.push(p => { for (const [y, l] of EXT.grudgesOf(p.id)) { if (l.griev >= 5.5 || !P(y) || P(y).died) continue;
    if (infl(P(y)) > infl(p) * 1.3 && rnd() < .05) { addGoal(p, 'leverage', y, ['a grudge against someone too strong to strike']); break; } } });
  const lever = (a, t, kind, extra) => { a.lever = a.lever || {}; a.lever[t.id] = { kind, y: W.year, ...extra }; };
  recipe({ goal: 'leverage', key: 'lever.secret', who: 'p', time: 2, cost: 700, ok: a => a.coin >= 700,
    w: a => mult(a.temper === 'sharp' ? 1.5 : 1, 1 / a.vals.honour),
    steps: [(a, g) => { const t = P(g.target); a.coin -= 700;
      const sec = W.facts.slice(-800).find(f => f.actor === t.id && (f.vis === 'hidden' || f.verb === 'affair') && !f.revealed && !a.knows.has(f.id)); if (!sec || rnd() > .5) return 'wait';
      a.knows.add(sec.id); sec.knowers.add(a.id); sec.truthKnowers.add(a.id); lever(a, t, 'secret', { fact: sec.id });
      fact({ verb: 'truthFound', actor: a.id, target: t.id, place: a.place, vis: 'private', size: 2, about: sec.id, how: 'spying' }); return 'done'; }] });
  recipe({ goal: 'leverage', key: 'lever.hostage', who: 'p', time: 1, cost: 0, ok: (a, g) => a.retainers >= 4 && kin(P(g.target)).some(k => !k.captive && k.faction !== a.faction),
    w: a => mult(1 / a.vals.mercy, a.vals.honour, TEMPER_W(a, 'hard', 1.4)),
    steps: [(a, g) => { const t = P(g.target); const k = kin(t).filter(q => !q.captive && q.faction !== a.faction).sort((x, y) => (x.parents.includes(t.id) ? -1 : 1))[0];
      if (!k) return 'fail'; const ok = rnd() < clamp(.3 + a.retainers * .03, .2, .7);
      fact({ verb: ok ? 'hostage' : 'captureFail', actor: a.id, target: k.id, fac: a.faction, tfac: k.faction, place: k.place, size: 4, tags: 'hostage', harm: ok ? 2 : 0, byFac: a.faction,
      harmFaction: k.faction }); if (!ok) return 'fail'; k.captive = { by: a.faction, holder: a.id, since: W.year * 4 + W.season, ransom: DAY * 600, hostageFor: t.id };
      W.captives.push(k.id); lever(a, t, 'hostage', { who: k.id }); return 'done'; }] });
  recipe({ goal: 'leverage', key: 'lever.debt', who: 'p', time: 1, cost: 0, ok: (a, g) => a.coin > DAY * 1000 && P(g.target).coin < DAY * 300,
    w: a => mult(a.vals.fair),
    steps: [(a, g) => { const t = P(g.target); const amt = DAY * 400; if (rnd() > .6) return 'fail'; moveCoin(a, t, amt); EXT.newLoan(a.id, t.id, amt, .2, 3, 'loan'); lever(a, t, 'debt');
      fact({ verb: 'loanMade', actor: a.id, target: t.id, fac: a.faction, tfac: t.faction, place: a.place, size: 1, vis: 'private', amount: amt }); return 'done'; }] });
  recipe({ goal: 'leverage', key: 'lever.kin', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.kin),
    steps: [(a, g) => { const t = P(g.target);
      const x = [a, ...kin(a)].find(z => !HELP.married(z) && !z.captive && age(z) >= PEOPLES[z.people].adult && age(z) < PEOPLES[z.people].life * .5);
      const y = x && [t, ...kin(t)].find(z => !HELP.married(z) && !z.captive && z.sex !== x.sex && age(z) >= PEOPLES[z.people].adult && age(z) < PEOPLES[z.people].life * .5);
      if (!y || rnd() > .5) return 'fail'; marry(x, y, 'a match that gave ' + full(a) + ' a hold on ' + full(t)); lever(a, t, 'kin'); return 'done'; }] });
  // leverage gets used: blackmail for coin, or to make the target back down
  HOOKS.person.push(p => { if (!p.lever) return; for (const [tid, lv] of Object.entries(p.lever)) { const t = P(tid); if (!t || t.died) { delete p.lever[tid]; continue;
    } if (lv.used || rnd() > .15) continue; lv.used = true;
    const pay = Math.round(Math.min(t.coin * .3, DAY * 1500)); const yes = rnd() < clamp(.4 + peek(t.id, p.id).fear / 10 + (lv.kind === 'hostage' ? .3 : 0), .2, .9);
    fact({ verb: 'blackmail', actor: p.id, target: t.id, place: p.place, size: 3, vis: 'private', tags: 'blackmail', paid: yes, amount: pay, kind: lv.kind });
    if (yes) { moveCoin(t, p, pay); L(t.id, p.id).griev = Math.min(10, peek(t.id, p.id).griev + 4); L(p.id, t.id).griev = Math.max(0, peek(p.id, t.id).griev - 4);
      if (lv.kind === 'hostage' && P(lv.who) && P(lv.who).captive) release(P(lv.who), 'returned after blackmail'); }
    else if (lv.kind === 'secret') { const sec = W.facts[lv.fact]; if (sec && !sec.revealed) { sec.revealed = W.year;
      fact({ verb: 'secretRevealed', actor: p.id, target: t.id, shown: t.id, place: p.place, size: sec.size, about: sec.id, tags: sec.tags, why: ['the blackmail was refused'] }); } } } });

  // ======== hide the truth (31): silence, bury ========
  recipe({ goal: 'hush', key: 'hush.silence', who: 'p', time: 2, cost: 1050, ok: (a, g) => a.coin >= 1050 && W.facts[g.target].size >= 6, /* only a deed worth killing over */
    w: a => mult(1 / a.vals.mercy, 1 / a.vals.honour, a.defiance),
    steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true;
      const k = [...f.knowers].map(P).filter(q => q && !q.died && q.id !== a.id && !(f.helpers || []).includes(q.id) && !kin(a).includes(q)).sort((x, y) => infl(x) - infl(y))[0];
      if (!k) return 'done'; a.coin -= 1050; const ok = rnd() < ((k.guarded || 0) > W.year ? .25 : .55); if (ok) { kill(k, a.id);
      fact({ verb: 'killHidden', actor: a.id, target: k.id, place: k.place, vis: 'hidden', size: 6, harm: 6, tags: 'killHidden', hushTried: true,
      why: ['to silence a witness to ' + (WRONG[f.verb] ? WRONG[f.verb](f) : 'a hidden deed')] }); for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 2;
      return 'done'; } fact({ verb: 'attackFail', actor: a.id, target: k.id, place: k.place, size: 4, harm: 3, tags: 'attackOpen' }); return 'fail'; }] });
  recipe({ goal: 'hush', key: 'hush.bury', who: 'p', time: 1, cost: 0,
    w: a => mult(a.vals.order, a.temper === 'wary' ? 1.4 : 1),
    steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true; f.buried = true; for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 1;
      fact({ verb: 'buriedEvidence', actor: a.id, place: a.place, vis: 'hidden', size: 1, about: f.id, tags: 'buryEvidence' }); return 'done'; }] });

  const COVER = new Set(['blameSpread', 'buriedEvidence', 'hushThreat', 'forgery', 'orderSteers', 'joinedOrder', 'joinedGuild']); /* covering up a cover-up isn't a new secret */
  // ======== shift blame (32) ========
  GOALS.shiftBlame = { who: 'p', maxAge: 6, done: (a, g) => W.facts[g.target].shown !== a.id || !!W.facts[g.target].revealed };
  HOOKS.person.push(p => { for (const fid of p.knows) { const f = W.facts[fid];
    if (f.actor === p.id && f.vis === 'hidden' && !f.revealed && f.shown === p.id && !COVER.has(f.verb) && spreadOf(f) > 3 && f.size >= 3 && !f.blameTried && p.vals.fair < 1.1
    && rnd() < .2) { addGoal(p, 'shiftBlame', fid, ['the truth was getting out']); break; } } });
  recipe({ goal: 'shiftBlame', key: 'blame.spread', who: 'p', time: 1, cost: 0,
    w: a => mult(a.charisma, 1 / a.vals.fair),
    steps: [(a, g) => { const f = W.facts[g.target]; if (f.blameTried) return 'done'; f.blameTried = true; const victimFac = (P(f.target) || {}).faction || f.harmFaction;
      const scape = alive().filter(q => q.faction !== a.faction && q.faction !== victimFac && !q.captive && (peek(victimFac, q.faction).griev + peek(victimFac, q.faction).fear) > 1).sort((x,
      y) => peek(victimFac, y.faction).griev - peek(victimFac, x.faction).griev)[0]; if (!scape) return 'fail';
      // optional: plant something of theirs at the scene
      const plant = rnd() < .4;
      const ff = fact({ verb: 'blameSpread', actor: a.id, target: scape.id, place: f.place, vis: 'hidden', size: 3, tags: 'frame', framed: scape.id, victim: f.target, about: f.id, planted: plant });
      const believed = rnd() < clamp(.3 + (peek(victimFac, scape.faction).griev + peek(victimFac, scape.faction).fear) / 15 + (plant ? .2 : 0), .2, .85);
      if (!believed) return 'fail';
      f.shown = scape.id; f.frameFact = ff.id; if (victimFac) { L(victimFac, scape.faction).griev = Math.min(10, peek(victimFac, scape.faction).griev + f.size * .4);
        L(victimFac, a.faction).griev = Math.max(0, peek(victimFac, a.faction).griev - f.size * .3); }
      return 'done'; }] });
})();
