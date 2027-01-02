/* workings_trade.js: workings over work, coin, standing and the rest of ordinary life. Rows as in workings_private.js. */
const { V, lead, num, one } = require('./magic_kit.js');
const DID = { killHidden: 'killed', theft: 'robbed', killOpen: 'killed' };
module.exports = {goodMetal: { verb: 'Transform', ground: 'stone', lean: ['Qotiro', 'Tadoro'],
    from: (f, c) => { const p = /^(ventureLost|followedVentureLost|tradeRouteRobbed|debtCalled|clearDebtWanted)$/.test(f.verb) ? c.P(f.verb === 'debtCalled' ? f.target : f.actor) : null;
      return p && c.ok(p) ? [{ p: p.id, about: null, reason: 'coin', pull: .3 }] : []; },
    plain: .2, tell: () => `that there was only so much good metal in any town`, ask: () => `to turn poor iron into good`,
    did: c => { const n = Math.round(c.DAY * 500 / 10) * 10; c.a.coin += n; return { amount: n }; }, wrong: c => { const q = c.other(c.a), n = Math.round(c.DAY * 500 / 10) * 10; c.a.coin += n;
      if (q) { q.coin = Math.max(10, q.coin - n / 2); c.grudge(q, c.a, 4, { id: c.w.last }); } return { amount: n, buyer: q ? q.id : undefined }; },
    price: c => { const q = c.other(c.a, x => x.id !== c.w.info.mage), bad = c.w.info.bad; return { say: { target: q ? q.id : undefined, bad }, fx: f => { if (bad) { c.fame(c.a, -5);
      c.a.coin *= .5; } else if (q) { q.coin *= .5; } }, follows: () => (q && !bad ? [c.right(q, c.a, 'metal', null, 2.3 + V(q, 'fair'), { hit: c.a.place, secret: true })] : []) }; },
    want: (f, n) => `all that ${n.A} had left was four cartloads of iron that nobody would buy, and ${n.a.he} wanted it to be worth something`, no: (f, n) => `${n.A} took it round to every smith ` +
      `in reach. They tapped it, and listened, and shook their heads`, yes: (f, n) => `${n.A} took it round to every smith in reach, and the last of them was short of nails`,
    didText: (f, n) => `it rang like a bell in the morning. ${n.A} sold it for ${num(f.amount)} coin`, wrongText: (f, n) => `it rang like a bell in the morning, and ${n.A} sold it for ` +
      `${num(f.amount)} coin${f.buyer ? `, most of it to ${n.s(f.buyer)}` : ''}. Within the month it was poor iron again, in the shape of ploughs and hinges`,
    priceText: (f, n) => (f.bad ? `people came back to ${n.A}'s door with their broken ploughs, and stood there. ${lead(n.a.he)} gave back what ${n.a.he} had` : f.target ?
      `on the other side of ${n.P}, ${n.T} picked up a good knife, and it bent like a leaf. By evening ${n.t.he} had tried everything in the house` : `on the other side of ${n.P}, tools began to ` +
        `bend like leaves`) },

  takeSkill: { verb: 'Take', secret: true, lean: ['Tadoro', 'Roduro'],
    from: (f, c) => { const d = f.verb === 'craftOutdone' || f.verb === 'beBestWon' ? [f.target, f.actor] : f.verb === 'beBestLost' ? [f.actor, f.target] : null, p = d && c.P(d[0]), t = d &&
      c.P(d[1]); return p && t && c.ok(p) && !t.died && p.id !== t.id ? [{ p: p.id, about: t.id, reason: 'work', pull: .6 }] : []; },
    plain: .2, tell: () => `that hands had only room for one trade at a time`, ask: (f, n) => `for the skill in ${n.T}'s hands`,
    did: c => { c.pay(c.t, c.a, .3); c.fame(c.a, 3); c.mark(c.t.id, 'handless'); return {}; }, wrong: c => { c.fame(c.a, 1); c.mark(c.t.id, 'handless'); return {}; },
    price: c => { const k = c.loves(c.a)[0]; return { say: { bad: c.w.info.bad, kid: k ? k.id : undefined, tie: c.tie(c.a, k) }, fx: () => { if (c.w.info.bad) c.fame(c.a, -4);
      }, follows: () => [c.right(c.t, c.a, 'handless', c.t, 2.5 + V(c.t, 'honour'), { secret: !c.w.info.bad })] }; },
    want: (f, n) => `${n.A} had worked twice as long as ${n.T} for work that was half as good, and wanted what ${n.t.he} had`, no: (f, n) => `${n.A} got up two hours earlier, and worked two hours ` +
      `later, and it made no difference that anyone could see`, yes: (f, n) => `${n.A} got up two hours earlier, and worked two hours later, and in the third year somebody took one of ${n.a.his} ` +
        `pieces for ${n.T}'s`,
    didText: (f, n) => `${n.T} picked up a tool one morning and did not know which end to hold. Across the town ${n.A} was already at the bench, and it was going beautifully`, wrongText: (f,
      n) => `${n.T} picked up a tool one morning and did not know which end to hold. Across the town ${n.A} finished the best piece of ${n.a.his} life, turned it over, and found ${n.T}'s mark on it`,
    priceText: (f, n) => (f.bad ? `${n.A} filed the mark off, and it came back. Everything ${n.a.he} made that year had ${n.T}'s name on the bottom, and people began to ask why` : `${n.A} could ` +
      `do what ${n.T} had done, and nothing that ${n.a.he} ${n.a.self} had ever learned. ${f.kid ? `${n.a.his} ${f.tie || 'kin'} ${n.s(f.kid)} asked ${n.a.him} to play the tune ${n.a.he} always ` +
        `played, and ${n.a.he} sat and held the pipe` : `${lead(n.a.he)} sat and held the pipe ${n.a.he} used to play`}`) },

  takeLuck: { verb: 'Take', secret: true, lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { if (!/^(ventureWon|tradeRouteRich|hoardFound|festivalChampion|masterFamed)$/.test(f.verb) || !f.actor) return []; const t = c.P(f.actor), p = t && !t.died && t.place &&
      c.at(t.place, q => q.id !== t.id && q.coin < t.coin && V(q, 'mercy') < 1.05 && c.stranger(q, t) && !c.leaderish(q)); return p ? [{ p: p.id, about: t.id, reason: f.verb, pull: .05 }] : []; },
    plain: .15, tell: () => `that luck came with everything that was tied to it`, ask: (f, n) => `to have ${n.T}'s luck`,
    did: c => { c.pay(c.t, c.a, .3); c.mark(c.t.id, 'unlucky', { until: c.W.year + 12 }); return {}; }, wrong: c => { c.pay(c.t, c.a, .3); c.mark(c.t.id, 'unlucky', { until: c.W.year + 12 });
      const e = c.other(c.t, q => q.id !== c.a.id); if (e) c.grudge(e, c.a, 6, { id: c.w.last }); return { enemy: e ? e.id : undefined }; },
    price: c => ({ say: {}, fx: () => { c.a.coin *= .6; }, follows: () => [c.right(c.t, c.a, 'unlucky', c.t, 2.4 + V(c.t, 'honour'), { secret: true })] }),
    want: (f, n) => `everything that ${n.T} touched went well. ${n.A} lived across the street, and was tired of watching`, no: (f, n) => `${n.A} did everything that ${n.T} did, in the same order. ` +
      `It did not work`, yes: (f, n) => `${n.A} did everything that ${n.T} did, in the same order, and it turned out that it had never been luck`,
    didText: (f, n) => `${n.A} found a purse in the road that same night. ${n.T}'s roof fell in`, wrongText: (f, n) => `${n.A} found a purse in the road that same night, and ${n.T}'s roof fell ` +
      `in.${f.enemy ? ` Then ${n.s(f.enemy)}, who had hated ${n.T} for years, woke up hating ${n.A}` : ' Then the people who had hated it in the other one began to hate it here'}`,
    priceText: (f, n) => `the luck had debts. Men came whom ${n.A} had never met, with papers ${n.T} had signed when ${n.t.he} was poor, and looked surprised to find themselves at this door` },

  denyHeir: { verb: 'Blight', secret: true, lean: ['Tadoro', 'Qotiro'],
    from: (f, c) => { const d = f.verb === 'estateDivided' && !f.fair ? [f.target, f.actor] : f.verb === 'clearDebtSeized' ? [f.actor, f.target] : null, p = d && c.P(d[0]), t = d && c.P(d[1]);
      return p && t && c.ok(p) && !t.died && c.grown(t) ? [{ p: p.id, about: t.id, reason: f.verb, pull: .5 }] : []; },
    plain: .15, tell: n => `that ${n.a.his} own house would end with ${n.a.him}`, ask: (f, n) => `to see that ${n.T} would never have a child to leave it to`,
    did: c => { c.mark(c.t.id, 'barren'); return {}; }, wrong: c => { for (const q of c.alive().filter(q => q.place === c.t.place && c.grown(q)).slice(0, 40)) c.mark(q.id, 'barren',
      { until: c.W.year + 9 }); return { all: c.t.place }; },
    price: c => { const q = c.HELP.married(c.a) ? c.HELP.spouseOf(c.a) : null; return { say: { other: q ? q.id : undefined, tie: c.tie(c.a, q) }, fx: f => { c.mark(c.a.id, 'barren',
      { cause: f.id }); if (q) c.grudge(q, c.a, 4, f); }, follows: () => [c.right(c.t, c.a, 'barren', c.t, 2.2 + V(c.t, 'kin'), { secret: true })] }; },
    want: (f, n) => `${n.T} had got the house, and ${n.A} had got ${f.reason === 'estateDivided' ? 'the bench from the yard' : 'the road'}. ${n.A} could not change that, and wanted it to stop ` +
      `there`, no: (f, n) => `${n.A} took it to the elders, who asked why ${n.a.he} had not said so sooner`, yes: (f, n) => `${n.A} took it to the elders, who made ${n.T} give up a third`,
    didText: (f, n) => `a cradle had stood ready in ${n.T}'s house since spring. It was moved up to the loft`, wrongText: f => `it did not stop at one house. No child was born in the whole of ` +
      `${f.all} that year, or the next`,
    priceText: (f, n) => (f.other ? `${n.a.his} ${f.tie || 'kin'} ${n.o} had wanted children more than anything. ${n.A} sat and listened to ${n.ob.him} wonder aloud whose fault it was` : `${n.A} ` +
      `had meant to marry, some day. ${lead(n.a.he)} was the last of the name`) },

  winCrowd: { verb: 'Sway', lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { const p = /^(councilSeatSeek|urgeSeat|fameLost|apologizedPublicly)$/.test(f.verb) ? c.P(f.actor) : null, r = f.target && c.P(f.target); return p && c.ok(p) ? [{ p: p.id,
      about: r && !r.died ? r.id : null, reason: f.verb, pull: .18 }] : []; },
    plain: .3, tell: n => `that ${n.a.he} would believe it as well`, ask: () => `to have a crowd in hand for one day`,
    did: c => { c.fame(c.a, 5); return {}; }, wrong: c => { c.fame(c.a, 3); const v = c.other(c.a, q => q.coin > c.DAY * 300) || c.poor(c.a); if (v) { v.coin *= .4; c.grudge(v, c.a, 5,
      { id: c.w.last }); } return { burned: v ? v.id : undefined }; },
    price: c => { const k = c.loves(c.a)[0]; return { say: { kid: k ? k.id : undefined, tie: c.tie(c.a, k) }, fx: f => { c.a.coin *= .35; if (k) c.grudge(k, c.a, 3, f); } }; },
    want: (f, n) => `there was to be a gathering at ${n.P}, and ${n.A} had never once been able to hold a room`, no: (f, n) => `${n.A} practised in the barn. At the gathering somebody coughed, ` +
      `and ${n.a.he} lost the place`, yes: (f, n) => `${n.A} practised in the barn until ${n.a.he} no longer needed to. It went well`,
    didText: (f, n) => `${n.A} spoke for an hour about a fair share for everyone, and people wept, and carried ${n.a.him} home on a door`, wrongText: (f, n) => `${n.A} spoke for an hour about a ` +
      `fair share for everyone, and then said good night. Nobody went home. ${f.burned ? `They went to ${n.s(f.burned)}'s house, which was the largest, and shared it ` +
        `out` : 'They went to the largest house, and shared it out'}`,
    priceText: (f, n) => `${n.A} had listened too. ${lead(n.a.he)} gave away two thirds of everything ${n.a.he} owned before anyone could stop ${n.a.him}${f.kid ? `. ${n.a.his} ${f.tie ||
      'kin'} ${n.s(f.kid)} came home and asked where the beds were` : ''}` },

  unmakeOath: { verb: 'Undo', lean: ['Tadoro', 'Qotiro'], ruler: true,
    from: (f, c) => { if (!/^(matchMade|bondSworn|magicMageOk)$/.test(f.verb) || (f.verb === 'magicMageOk' && f.row !== 'bindOath')) return []; const p = c.P(f.verb === 'magicMageOk' ?
      f.target : f.actor), t = c.P(f.verb === 'magicMageOk' ? f.actor : f.target);
      return p && t && c.free(p) && c.grown(p) && !t.died && V(p, 'honour') < .95 ? [{ p: p.id, about: t.id, reason: f.verb, pull: f.verb === 'matchMade' ? .04 : .3 }] : []; },
    plain: .25, tell: () => `that everything given on the strength of it would have to go back`, ask: () => `to unmake the promise`,
    did: c => { const m = c.EXT.marked(c.a.id, 'oathbound'); if (m) c.EXT.liftMark(m, c.w.last); if (c.a.spouse === c.t.id) c.part(c.a, c.t); return {}; }, wrong: c => {
      const q = c.alive().find(x => c.ok(x) && x.place === c.a.place && x.id !== c.a.id && x.spouse && x.spouse !== c.a.id && c.HELP.married(x)), r = q && c.HELP.spouseOf(q); if (q && r) c.part(q,
        r); return { q: q ? q.id : undefined, r: r ? r.id : undefined }; },
    price: c => ({ say: { target: c.t.id, q: undefined }, fx: f => { c.pay(c.a, c.t, .4); c.grudge(c.t, c.a, 5, f); } }),
    want: (f, n) => (f.reason === 'matchMade' ? `${n.A} had said yes because everyone was looking, and wanted to have said nothing` : `${n.A} had sworn it on a good day, and there had not been ` +
      `many since. ${lead(n.a.he)} wanted to be let off`), no: (f, n) => `${n.A} asked ${n.T} to let ${n.a.him} off. ${n.T} asked what was wrong with it`, yes: (f,
        n) => `${n.A} asked ${n.T} to let ${n.a.him} off, and ${n.T} had been wondering how to ask the same thing`,
    didText: (f, n) => `nobody who had been there could remember ${n.A} saying it`, wrongText: (f, n) => `nobody who had been there could remember ${n.A} saying it. ${f.q ?
      `Nor could ${n.s(f.q)} and ${n.s(f.r)}, who had promised each other something on the same day, remember what it was. They had been married for years, and looked at each other, and could not ` +
        `think why` : 'Nor could anyone remember anything else that had been promised on that day'}`,
    priceText: (f, n) => `it all had to go back: the gifts, and the field by the river, and the two cousins who had been sent to live there, and had been happy. ${n.T} had everything counted ` +
      `twice at the gate` },

  stripMage: { verb: 'Undo', lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { const d = f.verb === 'magesFeared' ? [f.actor, f.target] : f.verb === 'setRightGaveUp' && f.mage ? [f.actor, f.mage] : null, p = d && c.P(d[0]), t = d && c.P(d[1]);
      return p && t && c.ok(p) && !t.died ? [{ p: p.id, about: t.id, reason: 'feared', pull: .4 }] : []; },
    plain: .25, tell: () => `that it would take strength to hold a door like that shut, and that it would be wanted every year`, ask: (f, n) => `to take ${n.T}'s craft away`,
    did: c => { c.t.guild = null; c.t.stripped = c.W.year; c.mark(c.t.id, 'craftless'); return {}; }, wrong: c => { c.t.guild = null; c.mark(c.t.id, 'craftless'); let k = 0;
      for (const o of c.W.made || []) if (!o.gone && o.maker === c.t.id) { o.gone = c.W.year; k++; } const v = c.other(c.t, q => q.id !== c.a.id); if (v) c.dies(v,
        'what a mage had been holding up'); return { dead: v ? v.id : undefined }; },
    price: c => ({ say: { target: c.t.id }, fx: f => { c.mark(c.a.id, 'ill', { cause: f.id }); c.grudge(c.t, c.a, 5, f); }, follows: () => [c.right(c.t, c.a, 'craftless', c.t, 2.5 + V(c.t,
      'honour'))] }),
    want: (f, n) => `${n.A} had seen what ${n.T} could do when it went badly, and wanted ${n.t.him} never to do it again`, no: (f, n) => `${n.A} asked the council to forbid it. Three of the ` +
      `council were customers`, yes: (f, n) => `${n.A} asked the council to forbid it, and it was forbidden, and ${n.T} took up weaving`,
    didText: (f, n) => `${n.T} reached for it, as ${n.t.he} had every morning for years, and it was like putting a foot down where a stair should be`, wrongText: (f,
      n) => `${n.T} reached for it, and it was not there. ${lead(n.t.he)} had time to shout a warning. The old bridge had been standing because ${n.t.he} told it to${f.dead ?
        `, and ${n.s(f.dead)} was on it` : ''}`,
    priceText: (f, n) => `${n.A} was weaker every spring after that. ${n.T} took to walking past the house to see how ${n.a.he} was getting on` },

  regrowLimb: { verb: 'Mend', ground: 'temple', lean: ['Qotiro'],
    from: (f, c) => { const d = f.verb === 'magicGuarded' && f.hurt ? c.P(f.actor) : f.verb === 'duel' || f.verb === 'proxyDuel' ? c.P(f.won ? f.target : f.actor) : null;
      return d && d.people === 'Qotiro' && c.ok(d) && !f.died && c.loves(d).length ? [{ p: d.id, about: c.loves(d)[0].id, reason: 'hand', pull: .3 }] : []; },
    plain: 0, tell: () => `that flesh was not made out of nothing`, ask: (f, n) => `and the keepers of the summit for the rite, and for the blue resin and the white ash that it needed, and lay ` +
      `down on the stone`,
    did: () => ({}), wrong: c => { const g = c.other(c.a); return { whose: g ? g.id : undefined }; },
    price: c => ({ say: { target: c.t.id, tie: c.tie(c.a, c.t) }, fx: f => { c.mark(c.t.id, 'handless', { cause: f.id }); c.a.coin *= .7; c.grudge(c.t, c.a, 2, f); } }),
    want: (f, n) => `the sword hand had been taken off at the wrist, and ${n.A} woke every night to close it`, no: () => '', yes: () => '', didText: (f, n) => `it grew in nine days, and it ` +
      `itched. ${lead(n.a.he)} could hold a cup on the tenth`, wrongText: (f, n) => `it grew in nine days. It was a smaller hand than the other, with a scar across the knuckles${f.whose ?
        `, and ${n.s(f.whose)}, who had a scar just like it, kept both hands in a coat when ${n.A} came by` : ''}`,
    priceText: (f, n) => `${n.a.his} ${f.tie || 'kin'} ${n.T} dropped a jug that week, and then a knife. By the end of the month ${n.t.he} could not close ${n.t.his} right hand at all` },

  hallStep: { verb: 'Move', ends: true,quick: true,lean: ['Tadoro', 'Qotiro'],
    from: (f, c) => { if (!/^(sicknessCame|sicknessSpread|siegeFailed|flood)$/.test(f.verb) || !f.place) return []; const t = c.alive().find(q => q.place === f.place && c.ok(q) &&
      !c.leaderish(q) && c.kin(q).some(k => k.place !== f.place && c.grown(k) && k.coin > c.DAY * 100)), p = t && c.kin(t).find(k => k.place !== f.place && c.grown(k) && k.coin > c.DAY * 100);
      return p ? [{ p: p.id, about: t.id, reason: f.verb, pull: .35, info: { to: f.place } }] : []; },
    plain: .25, tell: () => `that each of those who stepped through would leave something behind, and would not get to choose it`, ask: f => `to step from the guild's hall to the one at ${f.to}`,
    did: c => { c.move(c.t, c.a.place); return {}; }, wrong: c => { const dies = c.wr() < .6; if (dies) c.dies(c.t, 'being reached too late'); return { dead: dies }; },
    price: c => { const k = c.loves(c.a).find(q => q.id !== c.t.id), what = ['name', 'tune', 'face'][Math.floor(c.wr() * 3)]; return { say: { left: k ? what : 'tune', kid: k ? k.id : undefined,
      tie: c.tie(c.a, k) }, fx: f => { if (k && what !== 'tune') { c.mark(c.a.id, 'forgets', { cause: f.id }); c.grudge(k, c.a, 2, f); } } }; },
    want: (f, n) => `${n.A} had word of it from ${f.to}, and the word was six days old. ${lead(n.a.his)} ${n.tkin2} ${n.T} was there. ${n.A} wanted to be there that night`, no: (f,
      n) => `${n.A} rode until the animal ` +
      `dropped, and was still four days off`, yes: (f, n) => `${n.A} rode day and night, and met ${n.T} coming the other way`,
    didText: (f, n) => `${n.A} walked through a door and was there. ${lead(n.a.he)} brought ${n.T} back through it in ${n.a.his} arms`, wrongText: (f, n) => `${n.A} walked through a door, and it ` +
      `was the right hall, and the trees outside had lost their leaves. ${f.dead ? `${n.T} had asked for ${n.a.him} every day, until the end` : `${n.T} had got well by then, and had stopped ` +
        `asking for ${n.a.him}`}`,
    priceText: (f, n) => ({ name: `it was ${n.a.his} ${f.tie || 'kin'}'s name that ${n.A} had left behind. ${lead(n.a.he)} knew ${n.s(f.kid)} perfectly well, and had to ask what to call ` +
      `${n.a.his} own ${f.tie || 'kin'}`, tune: `a week later ${n.A} tried to sing, and found out what it was that ${n.a.he} had left behind`,
      face: `it was a face that ${n.A} had left behind. ${n.a.his} ${f.tie || 'kin'} ${n.s(f.kid)} had to speak before ${n.a.he} knew who it was` }[f.left]) },

  overWall: { verb: 'Move', lean: ['Tadoro', 'Horaro'],
    from: (f, c) => { if (!/^(captureFail|capture|menaceTaken)$/.test(f.verb)) return []; const g = c.P(f.target); if (!g || g.died || !g.captive) return []; const p = [...g.children,
      ...g.parents, g.spouse].map(c.P).find(q => q && c.ok(q)), m = p && c.kin(p).find(q => q.id !== g.id && c.grown(q) && q.place === p.place) || (p && c.poor(p)); return p && m ? [{ p: p.id,
        about: m.id, other: g.id, reason: 'held', pull: .3,
      info: { by: f.actor } }] : []; },
    plain: .2, tell: () => `that the wall would keep one of them`, ask: (f, n) => `to put five people over the wall where ${n.o} was held`,
    did: c => { c.unbind(c.o); c.move(c.o, c.a.place); return {}; }, wrong: c => ({ lostWay: true }),
    price: c => ({ say: { target: c.t.id, bad: c.w.info.bad }, fx: f => { const q = c.P(c.near(c.t.id, null)); c.dies(c.t, 'being left behind'); if (q && q.id !== c.a.id) c.grudge(q, c.a, 5, f); } }),
    want: (f, n) => `${n.o} was behind a wall, and ${n.A} wanted to go and get ${n.ob.him}. ${n.T} said ${n.t.he} would come too`, no: (f, n) => `they tried it with a rope. The rope was long ` +
      `enough, and the wall was watched`, yes: (f, n) => `they tried it with a rope, in the rain, and the guard was asleep`,
    didText: (f, n) => `they linked hands at the foot of the wall and were at the top of the stair inside it. ${n.o} thought that ${n.ob.he} was dreaming, and came along quietly`, wrongText: (f,
      n) => `they linked hands at the foot of the wall, and were in a guardroom, among eleven men eating supper. They got out again with no one they had come for`,
    priceText: (f, n) => `when they counted on the far side, they were one short. ${n.T} was still inside. ${f.bad ? `There had been nothing to show for it, either, and it was ${n.A} who had to ` +
      `tell the family` : `${n.A} could hear ${n.t.him} calling, and ${n.o} held on to ${n.a.his} sleeve`}` },

  lockedRoom: { verb: 'Move', secret: true, strange: true, lean: ['Tadoro'],
    from: (f, c) => { if (f.verb !== 'hushThreat') return []; const p = c.P(f.target), t = c.P(f.actor), d = c.W.facts[f.about];
      if (!d || d.actor !== f.actor || !DID[d.verb] || !d.target) return []; /* they know what was done, and have been told to keep quiet about it
         */return p && t && c.ok(p) && !t.died && p.id !== t.id && !c.HELP.family(p, t) ? [{ p: p.id, about: t.id, reason: 'threat', pull: .6, info: { deed: d.verb, hurt: d.target } }] : []; },
    plain: .15, tell: () => `that a room was like a pair of scales, and something would have to come out of it`, ask: (f, n) => `to put a stolen seal inside ${n.T}'s locked chest, where it would ` +
      `be found`,
    did: c => { c.fame(c.t, -5); const to = !c.leaderish(c.t) && c.town(c.t); if (to) c.move(c.t, to.name, to.holder); return { to: to ? to.name : undefined }; }, wrong: c => {
      const k = c.loves(c.t)[0] || c.t; c.fame(k, -5); return { kid: k.id, tie: c.tie(c.t, k) }; },
    price: c => { const q = c.loves(c.a)[0]; return { say: { kin1: q ? q.id : undefined, tie2: c.tie(c.a, q) }, fx: f => { c.mark(c.a.id, 'haunted', { cause: f.id }); if (q) c.grudge(q, c.a, 1,
      f); }, follows: () => [c.right(c.t, c.a, 'named', c.t, 2.3 + V(c.t, 'honour'), { secret: true })] }; },
    want: (f, n) => `${n.A} knew that ${n.T} had ${DID[f.deed]} ${n.s(f.hurt)}, and ${n.T} had told ${n.a.him} what happened to people who talked. ${n.A} did not dare to talk. ${lead(n.a.he)} ` +
      `wanted ${n.T} brought down by something else`, no: (f, n) => `${n.A} went about saying that ${n.T} ` +
      `drank. People said that everybody drank`, yes: (f, n) => `${n.A} went about saying that ${n.T} drank. ${n.T} heard of it at the tavern, loudly`,
    didText: (f, n) => `they opened the chest before witnesses, and there lay the seal. ${f.to ? `${n.T} was sent away to ${f.to}, still saying that the key had never left ${n.t.his} ` +
      `neck` : `${n.T} said that the key had never left ${n.t.his} neck, and nobody listened`}`, wrongText: (f, n) => (f.kid !== f.target ? `it was not ${n.T} who opened the chest. It was ` +
        `${n.t.his} ${f.tie || 'kin'} ${n.s(f.kid)}, who was standing there with the seal in hand when the door opened` : `${n.T} opened the chest alone, and looked at the seal for a while, and ` +
          `understood`),
    priceText: (f, n) => `something had come back the other way. ${n.A} found it in ${n.a.his} own locked box: a baby's shoe, very old, which was not from any child of theirs. ${f.kin1 ?
      `${n.a.his} ${f.tie2 || 'kin'} ${n.s(f.kin1)} said to burn it, and it was there again in the morning` : `${lead(n.a.he)} burned it, and it was there again in the morning`}` },

  keepBody: { verb: 'Still', ground: 'chamber', lean: ['Roduro', 'Horaro'],
    from: (f, c) => { if (!/^(killHidden|diedAbroad|diedInSiege)$/.test(f.verb) || f.quiet) return []; const d = c.P(f.verb === 'killHidden' ? f.target : f.actor), p = d && c.P(c.near(d.id,
      null)); return p && c.grown(p) ? [{ p: p.id, about: null, other: d.id, reason: f.verb, pull: .1, info: { deedFact: f.verb === 'killHidden' ? f.id : undefined } }] : []; },
    plain: .15, tell: n => `that ${n.o} would not be able to rest until it was over`, ask: (f, n) => `to keep ${n.o} as ${n.ob.he} was until then`,
    did: () => ({}), wrong: c => { const d = c.w.info.deedFact != null && c.W.facts[c.w.info.deedFact]; if (d && !d.revealed) { c.reveal(d, c.a); return { killer: d.actor };
      } return { spoke: true }; },
    price: c => { const q = c.loves(c.a)[0]; return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q) }, fx: f => { c.mark(c.a.id, 'haunted', { cause: f.id, until: c.W.year + 6 });
      if (q) c.grudge(q, c.a, 2, f); } }; },
    want: (f, n) => (f.reason === 'killHidden' ? `${n.A} would not have ${n.o} put in the ground before somebody had answered for it` : `${n.o} had died a long way from ${n.ob.his} own people's ` +
      `ground, and ${n.A} wanted ${n.ob.him} buried in it`), no: (f, n) => `they packed ${n.o} in salt, and it was a warm autumn`, yes: (f, n) => `they packed ${n.o} in salt and snow, and it was ` +
        `enough`,
    didText: (f, n) => `${n.o} lay in the cold room as if asleep, week after week, with colour in ${n.ob.his} face`, wrongText: (f, n) => `${n.o} lay in the cold room as if asleep. In the third ` +
      `week ${n.ob.he} spoke${f.killer ? `. ${lead(n.ob.he)} said ${n.s(f.killer)}'s name, and said it again whenever anyone came in` : `, and asked for a window to be opened, and went on asking`}`,
    priceText: (f, n) => `footsteps went up and down the cold room every night. ${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} begged ${n.A} to let ${n.o} be buried. When ${n.a.he} did, at ` +
      `last, the whole house slept until noon` : `When ${n.A} let ${n.o} be buried, at last, the whole street slept until noon`}` },
};
