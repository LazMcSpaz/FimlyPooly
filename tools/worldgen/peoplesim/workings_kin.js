/* workings_kin.js: workings to do with family, love and grief. Rows as in workings_private.js. delay: how many years before the price falls due. */
const { V, lead, num, one } = require('./magic_kit.js');
module.exports = {
  callHome: { verb: 'Call', lean: ['Horaro', 'Roduro'],
    from: (f, c) => { if (!/^(capture|menaceTaken|menaceKidnap|vanished)$/.test(f.verb) || f.dead || f.paid) return []; const g = c.P(f.verb === 'vanished' ? f.actor : f.target);
      if (!g || g.died || (f.verb === 'vanished' ? !g.away : !g.captive)) return [];const p = [g.spouse, ...g.parents, ...g.children].map(c.P).find(q => q && c.ok(q)); return p ? [{ p: p.id,
        about: null, other: g.id, reason: f.verb === 'vanished' ? 'lost' : 'held',
        pull: .3, info: { by: f.verb === 'vanished' ? undefined : f.actor } }] : []; },
    plain: .15, tell: n => `that whoever did the calling would never be able to leave ${n.P} again`, ask: (f, n) => `to call ${n.o} home`,
    did: c => { c.unbind(c.o); c.o.away = false; c.move(c.o, c.a.place); return {}; },
    wrong: c => { c.unbind(c.o); c.o.away = false; c.move(c.o, c.a.place); const b = c.P(c.w.info.by); return { chaser: b && !b.died ? b.id : undefined }; },
    price: c => { const b = c.w.info.bad && c.P(c.w.info.by), q = b && !b.died ? c.poor(c.a) : null; return { say: { target: q ? q.id : undefined }, fx: f => { c.mark(c.a.id, 'rooted',
      { cause: f.id }); if (q) { c.pay(q, b, .5); c.grudge(q, c.a, 4, f); } } }; },
    want: (f, n) => (f.reason === 'lost' ? `people at ${n.P} had begun to speak of ${n.o} as if ${n.ob.he} were dead. ${n.A} did not, and wanted ${n.ob.him} home` : `${n.o} was being held, and ` +
      `${n.A} wanted ${n.ob.him} home`),
    no: (f, n) => (f.reason === 'lost' ? `${n.A} walked the roads for a season, asking, and came home alone` : one(n, [`${n.A} sent to ask what they would take for ${n.o}. They named more than ` +
      `${n.a.he} would ever have`, `${n.A} went to the gate and asked to see ${n.o}, and was laughed at`])),
    yes: (f, n) => `while ${n.A} was still asking about, ${n.o} walked in at the door`,
    didText: (f, n) => `${n.o} stood up in the middle of a meal, a long way off, and began to walk. ${lead(n.ob.he)} walked through two locked doors and did not seem to notice them, and came home ` +
      `in nineteen days with no soles to ${n.ob.his} shoes`,
    wrongText: (f, n) => `${n.o} came home${f.chaser ? `. So, two days behind, did ${n.s(f.chaser)}, who had been holding ${n.ob.him}, and who did not know why ${n.ob.he} had come either` : `, ` +
      `and did not know anyone there`}`,
    priceText: (f, n) => `${n.A} set out for market and got as far as the last house, and found that ${n.a.his} feet would not take ${n.a.him} past it. They never did again${f.target ?
      `. ${n.T} was robbed that month of half of what ${n.t.he} had, by people who would not have been there but for ${n.A}` : ''}` },

  guardChild: { verb: 'Ward', lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (!/^(died|diedOfSickness|drowned)$/.test(f.verb)) return []; const d = c.P(f.actor); if (!d || c.age(d) > c.PEOPLES[d.people].adult) return [];
      const p = d.parents.map(c.P).find(q => c.ok(q) && c.young(q)); return p ? [{ p: p.id,
      about: c.young(p).id, other: d.id, reason: 'lost', pull: 1.2 }] : []; },
    plain: .15, tell: () => `that whatever was held off would only be waiting`, ask: (f, n) => `to see that nothing could touch ${n.T} before ${n.t.he} was grown`,
    did: c => { c.mark(c.t.id, 'guarded', { until: c.t.born + c.PEOPLES[c.t.people].adult }); return {}; }, wrong: c => { c.mark(c.t.id, 'guarded',
      { until: c.t.born + c.PEOPLES[c.t.people].adult }); c.mark(c.t.id, 'small'); return {}; },
    delay: c => Math.max(1, c.PEOPLES[c.t.people].adult - c.age(c.t)),
    price: c => { const dies = c.wr() < .5; return { say: { target: c.t.id, dies, small: c.w.info.bad }, fx: f => { if (dies) c.dies(c.t, 'everything that had been held off');
      else { c.mark(c.t.id, 'lame', { cause: f.id }); c.grudge(c.t, c.a, 2, f); } } }; },
    want: (f, n) => `${n.A} had ${n.T} left, and wanted to be sure of ${n.t.him}`, no: (f, n) => `${n.A} kept ${n.T} indoors. ${n.T} learned to climb out of the window`, yes: (f,
      n) => `${n.A} kept ${n.T} close for a year, and ${n.T} was never so much as scratched, and by and by it was easier to let ${n.t.him} out`,
    didText: (f, n) => `${n.T} fell out of a loft that spring and got up laughing. Hounds would not bite ${n.t.him}, and water held ${n.t.him} up`, wrongText: (f,
      n) => `nothing touched ${n.T} after that. The years did not touch ${n.t.him} either, and ${n.t.he} stayed the size ${n.t.he} was`,
    priceText: (f, n) => `${f.small ? `${n.T} was still no taller than a child on the day ${n.t.he} came of age` : `${n.T} came of age`}. By nightfall ${n.t.he} had every fever ${n.t.he} had been ` +
      `spared and every bone ${n.t.he} ought to have broken. ${f.dies ? `${lead(n.t.he)} did not live until morning` : `${lead(n.t.he)} lived, and asked ${n.A} what had been done to ${n.t.him}, ` +
        `and did not like the answer`}` },

  liftGrief: { verb: 'Mend', lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { if (!/^(died|diedOfSickness|drowned|diedInSiege)$/.test(f.verb)) return []; const d = c.P(f.actor); if (!d) return []; const p = [d.spouse,
      ...d.parents].map(c.P).find(q => c.ok(q) && V(q, 'kin') > 1.15); if (!p) return []; const k = c.loves(p)[0];
      return [{ p: p.id, about: k ? k.id : null, other: d.id, reason: 'lost', pull: .09 }]; },
    plain: .3, tell: n => `that the good days would go along with it`, ask: () => `to take the grief away`,
    did: c => { c.mark(c.a.id, 'forgets'); return {}; }, wrong: c => { c.mark(c.a.id, 'cold'); return {}; },
    price: c => { const q = c.t || c.poor(c.a); return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q), cold: c.w.info.bad }, fx: f => { if (q) c.grudge(q, c.a, c.w.info.bad ? 4 : 1, f);
      } }; },
    want: (f, n) => `${n.A} went on laying two places at the table after ${n.o} was buried. ${lead(n.a.he)} wanted it to stop hurting`, no: (f, n) => one(n, [`people told ${n.A} that it would ` +
      `pass. It did not`, `${n.A} put ${n.o}'s things away in a box, and then took them out again`]), yes: (f, n) => `it took a long time. One morning ${n.A} noticed that ${n.a.he} had been singing`,
    didText: (f, n) => `${n.A} slept well that night and ate a good breakfast`, wrongText: (f, n) => `it stopped hurting. So did everything else. ${one(n, [`${n.A} watched a neighbour's house ` +
      `burn that winter, and remarked on the colour`, `${n.A} was told a joke that week, and was told that somebody had drowned, and nodded at both`, `${n.A} gave away the cradle, and the good ` +
        `cups, and would have given away the door`])}`,
    priceText: (f, n) => (f.cold ? `${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} ${one(n, [`fell ill that year, and ${n.A} went out and left the door open`,
      `came to say goodbye, and ${n.A} asked whether it was raining`, `wept at the table, and ${n.A} moved the bread out of the way`])}` : `nobody came to ${n.A}'s door by the end of ` +
      `that year`}` : `${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} spoke of ${n.o} at supper, and ${n.A} asked who that was` : `a neighbour spoke of ${n.o}, and ${n.A} asked who that was`}. ` +
        `There was still a second place laid at the table. ${lead(n.a.he)} could not have said why`) },

  lastBreath: { verb: 'Still', quick: true, strange: true,lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (!/^(sicknessCame|sicknessSpread)$/.test(f.verb)) return []; const t = c.alive().find(q => c.ok(q) && q.place === f.place && c.age(q) > c.PEOPLES[q.people].life * .6 &&
      !c.leaderish(q) && c.loves(q).filter(k => c.grown(k)).length > 1); if (!t) return []; const ps = c.loves(t).filter(k => c.grown(k));
      return [{ p: ps[0].id, about: t.id, other: ps[1].id, reason: 'dying', pull: .25 }]; },
    plain: .15, tell: n => `that somebody would have to sit with ${n.T} for as long as it lasted`, ask: (f, n) => `to hold ${n.T} there, at the last breath`,
    did: c => { c.mark(c.t.id, 'held'); return {}; }, wrong: c => { c.mark(c.t.id, 'held'); return {}; }, delay: c => (c.w.info.bad ? 14 : 5),
    price: c => { const bad = c.w.info.bad; return { say: { target: c.t.id, woke: bad }, fx: f => { if (bad) c.grudge(c.t, c.a, 5, f); else { c.dies(c.t, 'a death put off'); } c.o.coin *= .6;
      c.grudge(c.o, c.a, 4, f); } }; },
    want: (f, n) => `${n.T} was dying of it, and ${n.A} was not ready`, no: (f, n) => `the healer said that it would be that night or the next`, yes: (f, n) => `the healer said that it would be ` +
      `that night or the next. It was eleven years later, in the end, and of something else`,
    didText: (f, n) => `${n.T} breathed in and did not breathe out. ${lead(n.t.he)} was warm, and ${n.t.his} eyes were open. ${n.o} was to sit with ${n.t.him} by day, and ${n.A} by night`,
      wrongText: (f, n) => `${n.T} breathed in and did not breathe out. ${lead(n.t.he)} was warm, and ${n.t.his} eyes were open. ${n.o} sat with ${n.t.him}, and nobody could say for how long it ` +
        `would be`,
    priceText: (f, n) => (f.woke ? `fourteen years later ${n.T} breathed out, sat up, and asked who had moved the furniture. ${lead(n.t.he)} wanted the house back, and ${n.t.his} chair, and the ` +
      `running of things. ${n.o} had given the best part of a life to that chair`
      : `${n.o} sat there for five years. ${lead(n.ob.he)} had been going to be married, and was not. One morning ${n.ob.he} got up and went out into the sun, and by the time ${n.A} came ${n.T} ` +
        `had let the breath go`) },

  layGhost: { verb: 'Undo', ground: 'chamber', lean: ['Roduro', 'Horaro'],
    from: (f, c) => { if (!(f.wrong && f.row === 'questionDead' && f.ghost)) return []; const a = c.P(f.actor), p = a && c.loves(a).find(q => c.grown(q)); return p ? [{ p: p.id, about: a.id,
      other: f.ghost, reason: 'haunted', pull: .9 }] : []; },
    plain: .1, tell: () => `that the dead did not go without being given what they wanted`, ask: (f, n) => `to send ${n.o} back`,
    did: c => { const m = c.EXT.marked(c.t.id, 'haunted'); if (m) c.EXT.liftMark(m, c.w.last); return {}; }, wrong: c => { const m = c.EXT.marked(c.t.id, 'haunted'); if (m) c.EXT.liftMark(m,
      c.w.last); return { silent: true }; },
    price: c => { const wish = ['mill', 'sea', 'name'][Math.floor(c.wr() * 3)]; return { say: { wish }, fx: () => { c.a.coin *= wish === 'mill' ? .5 : .85; } }; },
    want: (f, n) => `${n.o} sat in the best chair and found fault with the food, and ${n.A} wanted the house back from the dead`, no: (f, n) => `${n.A} asked ${n.o} politely to leave. ${n.o} said ` +
      `that ${n.ob.he} had built the place`, yes: (f, n) => `${n.A} asked ${n.o} politely to leave, and it seemed that nobody had thought to ask before`,
    didText: (f, n) => `${n.o} agreed to go, and named the price`, wrongText: (f, n) => `${n.o} went, and every other voice in that burial chamber went too. Nobody of that family could call on ` +
      `their dead again`,
    priceText: (f, n) => ({ mill: `${n.o} had always wanted a mill. ${n.A} built one, with everything ${n.a.he} had, on a stream too small to turn it`, sea: `${n.o} had never seen the far side of ` +
      `the island. ${n.A} walked there and back with a stone from the grave in ${n.a.his} coat`,
      name: `${n.o} wanted the name used again. ${n.A} had to give it to a child who already had one` }[f.wish]) },

  winLove: { verb: 'Sway', lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { const d = f.verb === 'goToLoveAskNo' || f.verb === 'secretLove' ? [f.actor, f.target] : null; if (!d) return []; const p = c.P(d[0]), t = c.P(d[1]); return c.ok(p || {}) &&
      t && c.grown(t) && !t.died && c.stranger(p, t) && p.place === t.place ? [{ p: p.id, about: t.id, other: c.HELP.married(t) ? t.spouse
      : undefined, reason: 'love', pull: .9 }] : []; },
    plain: .2, tell: () => `that it would take hold of them both`, ask: (f, n) => `to turn ${n.T}'s head`,
    did: c => { if (c.o && c.t.spouse === c.o.id) c.part2(c.t, c.o); c.join(c.a, c.t); c.mark(c.t.id, 'charmed'); return { wed: c.a.spouse === c.t.id }; }, wrong: c => { c.mark(c.t.id, 'charmed');
      const k = c.kin(c.a).find(q => q.place === c.a.place && q.id !== c.t.id); return { kinHit: k && k.id }; },
    price: c => { const q = c.o || c.kin(c.t)[0]; return { say: { lost: q && !c.w.info.other ? q.id : undefined }, fx: f => { c.mark(c.a.id, 'charmed', { cause: f.id }); c.a.coin *= .6;
      c.t.coin *= .6; }, follows: () => (q ? [c.right(q, c.a, 'charmed', c.t, 2.6 + V(q, 'kin'))] : []) }; },
    want: (f, n) => `${n.A} loved ${n.T}, and ${n.T} ${f.other ? `was married to ${n.o}` : 'did not think of it at all'}`, no: (f, n) => one(n, [`${n.A} wrote it all down and gave it to ${n.T}, ` +
      `who corrected the spelling`, `${n.A} said so, in the end, out loud. ${n.T} was kind about it`]), yes: (f, n) => `${n.A} said so, in the end, out loud, and ${n.T} said it was about time`,
    didText: (f, n) => `${n.T} woke up and could think of nobody but ${n.A}${f.other ? `. ${n.o} came home to an empty house` : ''}${f.wed ? `. They were married within the month` : ''}`,
      wrongText: (f, n) => `${n.T} came to ${n.A}'s door and would not leave it. ${f.kinHit ? `${lead(n.t.he)} could not bear anyone else near ${n.a.him}, and it was ${n.s(f.kinHit)}, ${n.a.his} ` +
        `own family, who had to move out` : `${lead(n.t.he)} could not bear anyone else near ${n.a.him}`}`,
    priceText: (f, n) => `it had hold of ${n.A} just as fast. The two of them sat and looked at each other while the fields went to weeds` },

  tieTwo: { verb: 'Bind', lean: ['Tadoro', 'Qotiro'],
    from: (f, c) => { if (!/^leaveMarriageMendOk$/.test(f.verb) || f.reason !== 'affair') return []; const p = c.P(f.actor), t = c.P(f.target); return c.ok(p || {}) && c.HELP.married(p) ? [{
      p: p.id, about: t.id, reason: 'affair', pull: 1.5 }] : []; },
    plain: .25, tell: () => `that neither of them would be able to keep anything back again`, ask: (f, n) => `to tie ${n.a.him} to ${n.T}, so that each would know when the other lied`,
    did: c => { c.mark(c.a.id, 'secretless'); c.mark(c.t.id, 'secretless'); return {}; }, wrong: c => { c.mark(c.a.id, 'twinned', { with: c.t.id }); c.mark(c.t.id, 'twinned', { with: c.a.id });
      return {}; },
    price: c => { const s = c.secret(x => x.actor === c.a.id || x.actor === c.t.id); return { say: { deed: s ? s.verb : undefined, doer: s ? s.actor : undefined, hit: s ? s.target : undefined,
      bad: c.w.info.bad }, fx: f => { if (s) c.reveal(s, c.a); c.grudge(c.t, c.a, 2, f); } }; },
    want: (f, n) => `${n.T} had given the other one up, and said so, and ${n.A} wanted to be certain`, no: (f, n) => `${n.A} asked ${n.T} every evening where ${n.t.he} had been. The answers were ` +
      `always good ones, which did not help`, yes: (f, n) => `${n.A} asked ${n.T} every evening where ${n.t.he} had been, and after a year forgot to ask`,
    didText: (f, n) => `from then on a lie told by one of them rang in the other's ears like a dropped pan`, wrongText: (f, n) => `it tied them closer than it should have. When ${n.T} cut a ` +
      `finger, ${n.A} bled`,
    priceText: (f, n) => (f.deed ? `it turned out that there was something to hear. ${n.s(f.doer)} had kept quiet for years about ${{ killHidden: `killing ${n.s(f.hit)}`,
      theft: `robbing ${n.s(f.hit)}`, secretAffairBegan: `${n.s(f.hit)}` }[f.deed]}, and now could not`
      : `${n.T} found out what ${n.A} thought of ${n.t.his} mother, and ${n.A} found out that ${n.t.he} had never liked the house`) },

  takeYears: { verb: 'Take', strange: true, lean: ['Tadoro', 'Qotiro'],
    from: (f, c) => { if (f.verb !== 'died' || c.wr() > .2) return []; const p = c.alive().find(q => c.ok(q) && q.place === f.place && c.age(q) > c.PEOPLES[q.people].life * .7 &&
      q.coin > c.DAY * 1500 && V(q, 'mercy') < 1); const t = p && c.poor(p, q => c.age(q) < c.PEOPLES[q.people].life * .3 && c.loves(q).length);
      return t ? [{ p: p.id, about: t.id, other: f.actor, reason: 'old', pull: .1 }] : []; },
    plain: 0, tell: () => `that years were never empty, and that what was in them would come along`, ask: () => `for more years, which would have to be somebody's`,
    did: c => { const n = c.pay(c.a, c.t, .3); c.a.born += 18; c.t.born -= 18; c.mark(c.t.id, 'aged'); return { amount: n }; }, wrong: c => { const n = c.pay(c.a, c.t, .3); c.a.born += 18;
      c.t.born -= 18; c.mark(c.t.id, 'aged'); c.mark(c.a.id, 'forgets'); return { amount: n }; },
    price: c => { const q = c.loves(c.t)[0], foe = c.other(c.a, x => x.id !== c.t.id && x.id !== q.id); return { say: { target: c.t.id, other: q.id, foe: foe ? foe.id : undefined, tie: c.tie(c.t,
      q) }, fx: f => { if (foe) c.grudge(c.a, foe, 5, f); c.grudge(q, c.a, 4, f); }, follows: () => [c.right(q, c.a, 'aged', c.t, 2.6 + V(q, 'kin'))] }; },
    want: (f, n) => `${n.A} had been to three burials that year, and the last of them was ${n.o}'s. ${lead(n.a.he)} was rich and old, and wanted not to be old`, no: () => '', yes: () => '',
    didText: (f, n) => `${n.T} was young and owed money, and sold eighteen years for ${num(f.amount)} coin. ${n.A} walked home without a stick`, wrongText: (f,
      n) => `${n.T} was young and owed money, and sold eighteen years for ${num(f.amount)} coin. ${n.A} walked home without a stick, to the wrong house. ${lead(n.a.he)} had ${n.T}'s youth now, ` +
        `and not a day of ${n.a.his} own`,
    priceText: (f, n) => `${n.t.his} ${f.tie || 'kin'} ${n.o} did not know who was at the door${f.foe ? `. ${n.A}, meanwhile, had begun to hate ${n.s(f.foe)}, who had once struck ${n.T} in a ` +
      `tavern` : `. ${n.A}, meanwhile, had begun to wake at night with ${n.T}'s bad knee`}` },

  tradeDeath: { verb: 'Swap', strange: true, lean: ['Horaro', 'Roduro'],
    from: (f, c) => { if (f.row !== 'learnDeath' || !f.death || f.verb === 'magicPrice') return []; const t = c.P(f.target); if (!t || !c.ok(t) || !c.grown(t)) return []; const v = c.poor(t);
      return v ? [{ p: t.id, about: v.id, other: f.actor, reason: 'foretold', pull: .5, info: { death: f.death } }] : []; },
    plain: 0, tell: () => `that a life would be owed for it, and would be asked for`, ask: () => `to give that death to somebody else`,
    did: c => { c.mark(c.t.id, 'foretold'); const m = c.EXT.marked(c.a.id, 'foretold'); if (m) c.EXT.liftMark(m, c.w.last); return {}; }, wrong: c => { c.mark(c.t.id, 'foretold'); c.mark(c.a.id,
      'unlucky'); return {}; },
    price: c => { const q = c.loves(c.t)[0]; return { say: { target: c.t.id, other: q ? q.id : undefined, tie: c.tie(c.t, q) }, fx: f => { c.dies(c.t, 'somebody else\'s death');
      if (q) { c.pay(c.a, q, .5); c.grudge(q, c.a, 4, f); } }, follows: () => (q ? [c.right(q, c.a, 'owed', c.a, 2.5 + V(q, 'honour'))] : []) }; },
    want: (f, n) => `${n.A} had been told how ${n.a.he} would die, and did not want it`, no: () => '', yes: () => '', didText: (f, n) => `it went to ${n.T}, who lived three doors down and had not ` +
      `been asked`, wrongText: (f, n) => `it went to ${n.T}, who lived three doors down and had not been asked. So did everything good that had been coming to ${n.A}`,
    priceText: (f, n) => `${n.T} died ${{ water: 'in a ditch with a hand\'s breadth of water in it', fire: 'in a fire', fall: 'of a fall, from a step',
      blade: 'of a knife, in somebody else\'s quarrel' }[f.death]}. ${f.other ? `${n.t.his} ${f.tie || 'kin'} ${n.o} came and stood in ${n.A}'s yard and did not go away. ${n.A} gave ${n.ob.him} ` +
        `half of what there was, and knew that it was not what was owed` : `${n.A} went to the burial, and could not explain to anybody why`}` },

  tradeLives: { verb: 'Swap', strange: true, lean: ['Tadoro', 'Horaro'],
    from: (f, c) => { if (f.verb !== 'matchMade') return []; const p = c.P(f.target), k = p && c.kin(p).find(q => q.sex === p.sex && !c.HELP.married(q) && c.grown(q) &&
      Math.abs(q.born - p.born) < 12 && p.parents.some(i => q.parents.includes(i))); return k && c.ok(p) && c.grown(p) ? [{ p: p.id, about: k.id, other: f.actor, reason: 'match', pull: .06 }] : []; },
    plain: .2, tell: () => `that neither could ever tell a soul`, ask: (f, n) => `to change faces with ${n.T}, who was willing`,
    did: c => { c.mark(c.a.id, 'wrongFace'); c.mark(c.t.id, 'wrongFace'); return {}; }, wrong: c => { c.mark(c.a.id, 'wrongFace'); c.mark(c.t.id, 'wrongFace'); return {}; }, delay: () => 3,
    price: c => ({ say: { target: c.t.id, bad: c.w.info.bad }, fx: f => { c.grudge(c.w.info.bad ? c.a : c.t, c.w.info.bad ? c.t : c.a, 4, f); } }),
    want: (f, n) => `${n.A} was promised to ${n.o}, and did not want ${n.ob.him}. ${n.a.his} ${n.tkin2} ${n.T} did`, no: (f, n) => `${n.A} asked for the match to be given to ${n.T} instead. It ` +
      `was not that kind of match, they said`, yes: (f, n) => `${n.A} asked for the match to be given to ${n.T} instead, and ${n.o} turned out not to mind`,
    didText: (f, n) => `${n.T} went to the wedding with ${n.A}'s face on, and ${n.A} stood among the guests with ${n.T}'s`, wrongText: (f, n) => `it was to be for a year. ${n.T} went to the ` +
      `wedding with ${n.A}'s face on, and ${n.A} stood among the guests with ${n.T}'s`,
    priceText: (f, n) => (f.bad ? `when the year was out ${n.T} would not change back. ${n.A} told people who ${n.a.he} was, and they were very gentle with ${n.a.him}` : `their mother went to her ` +
      `grave calling each of them by the other's name, and neither of them could say a word`) },
};
