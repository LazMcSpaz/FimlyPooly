/* workings_flight.js: workings for people who are hiding, hunted, or looking for what somebody hid. Rows as in workings_private.js. */
const { V, lead, num, one } = require('./magic_kit.js');
const DEED = { killHidden: (d, h) => `${d} had killed ${h}`, theft: (d, h) => `${d} had robbed ${h}`, secretAffairBegan: (d, h) => `${d} and ${h} had been lovers` };
module.exports = {
  hideHouse: { verb: 'Hide', ground: 'bog', lean: ['Horaro', 'Roduro'],
    from: (f, c) => { const p = c.P(/^(menaceCruelty|attackFail|theft)$/.test(f.verb) ? f.target : null); return p && c.ok(p) && c.loves(p).length ? [{ p: p.id, about: null,
      other: f.vis === 'hidden' ? undefined : f.actor, reason: f.verb, pull: .12 }] : []; },
    plain: .2, tell: () => `that friends would not be able to find it either`, ask: () => `to hide the house, so that nobody could find the door`,
    did: c => { c.a.guarded = c.W.year + 12; return {}; }, wrong: c => { c.a.guarded = c.W.year + 12; const k = c.loves(c.a)[0]; c.mark(k.id, 'rooted'); return { inside: k.id, tie: c.tie(c.a, k) }; },
    price: c => { const q = c.kin(c.a).find(x => x.id !== (c.w.info.bad ? (c.loves(c.a)[0] || {}).id : 0)); return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q) }, fx: f => { if (q) {
      c.grudge(q, c.a, 3, f); q.coin *= .6; } } }; },
    want: (f, n) => `${n.A} no longer felt safe behind ${n.a.his} own door, and wanted it never to be found again`, no: (f, n) => one(n, [`${n.A} moved the family to the back rooms and nailed the ` +
      `front door shut. It was the kind of thing people noticed`, `${n.A} asked the watch to walk that way at night. They did, for a week`]),
    yes: (f, n) => `${n.A} bought two bad-tempered ridge hounds, and after that nobody came near the place`, didText: (f, n) => `people walking up the street found that they had walked past it. ` +
      `${n.A} watched them from the window`,
    wrongText: (f, n) => `nobody could find the door from outside. ${n.a.his} ${f.tie || 'kin'} ${n.s(f.inside)} could not find it from inside`,
    priceText: (f, n) => (f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} came that winter to ask for help, and went up and down the street in the snow until dark, and went away. ${n.T} thought ` +
      `${n.A} had seen ${n.t.him} and not opened` : `a letter came for ${n.A} that winter, and was carried up and down the street and sent back`) },

  loseHunters: { verb: 'Hide', ground: 'bog', lean: ['Roduro', 'Horaro'],
    from: (f, c) => { const p = c.P(f.verb === 'exiled' ? f.target : f.verb === 'killOpen' ? f.actor : null); return p && c.free(p) ? [{ p: p.id, about: null, reason: 'hunted', pull: .22 }] : []; },
    plain: .25, tell: n => `that ${n.a.he} would not be able to find the way home either`, ask: () => `to lose the hunters`,
    did: c => { c.a.guarded = c.W.year + 8; return {}; }, wrong: c => { c.a.guarded = c.W.year + 8; const v = c.poor(c.a); if (v) c.dies(v, 'being taken for somebody else'); return { dead: v ?
      v.id : undefined }; },
    price: c => { const q = c.loves(c.a)[0]; return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q) }, fx: f => { c.mark(c.a.id, 'lostWay', { cause: f.id }); if (q) c.grudge(q, c.a, 1,
      f); } }; },
    want: (f, n) => `there were people out looking for ${n.A}, and ${n.a.he} wanted them to stop finding the trail`, no: (f, n) => `${n.A} walked up a river for two days. They brought hounds`,
      yes: (f, n) => `${n.A} walked up a river for two days, and it snowed behind ${n.a.him}`,
    didText: (f, n) => `the hunters came to a fork they all knew, and argued about it, and went home by different roads`, wrongText: (f, n) => (f.dead ? `the hunters followed ${n.s(f.dead)} ` +
      `instead, for six days, and would not hear that they had the wrong one. They hanged ${n.s(f.dead)}` : `the hunters followed a stranger instead`),
    priceText: (f, n) => `when it was safe ${n.A} started for home, and came over the same hill four times. ${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} left a lamp in the window for ` +
      `years` : 'People said that they saw someone on that hill for years'}` },

  hideBody: { verb: 'Hide', ground: 'bog', secret: true, lean: ['Tadoro', 'Roduro'],
    from: (f, c) => { if (f.verb !== 'killHidden' || f.quiet) return []; const p = c.P(f.actor), v = c.P(f.target); return p && c.free(p) && v ? [{ p: p.id, about: null, other: v.id,
      reason: 'did', pull: .22, info: { deedFact: f.id } }] : []; },
    plain: .15, tell: n => `that the family would dream of ${n.o} every night`, ask: (f, n) => `to see that ${n.o} was never found`,
    did: () => ({}), wrong: c => { const d = c.W.facts[c.w.info.deedFact]; if (!d.revealed) c.reveal(d, c.a); return { found: true }; },
    price: c => { const q = c.P(c.near(c.o.id, null)); return { say: { target: q ? q.id : undefined, tie: q ? c.tie(c.o, q) : undefined, found: c.w.info.bad }, fx: f => { if (q &&
      c.w.info.bad) c.grudge(q, c.a, 6, f); }, follows: () => (q && !c.w.info.bad ? [c.wants('stainGuilty', q, 2.8 + V(q, 'kin'), { other: c.o.id, reason: 'dreams',
        info: { deedFact: c.w.info.deedFact } })] : []) }; },
    want: (f, n) => `it was ${n.A} who had done it. ${n.o} lay under the floor, and ${n.A} wanted ${n.ob.him} gone for good`, no: (f, n) => `${n.A} dug at night, and the ground was frozen, and it ` +
      `began to get light`, yes: (f, n) => `${n.A} dug at night, a long way out, and nobody ever asked about it`,
    didText: (f, n) => `in the morning the floor was clean, and ${n.A} could not have said where ${n.o} was`, wrongText: (f, n) => `${n.o} was gone from under the floor. ${lead(n.ob.he)} was ` +
      `sitting at ${n.A}'s table when the neighbours came in to borrow salt`,
    priceText: (f, n) => (f.target ? (f.found ? `${n.T} came to fetch ${n.o} home, and looked at ${n.A} the whole time and said nothing` : `${n.T}, at the other end of the town, began to dream of ` +
      `${n.o}, who stood in the doorway every night with wet hair and pointed at the same street`) : `somebody began to knock at ${n.A}'s door at night, and there was never anybody there`) },

  houseTells: { verb: 'Reveal', lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (f.verb !== 'theft' || f.vis !== 'hidden') return []; const p = c.P(f.target); return p && c.ok(p) ? [{ p: p.id, about: null, reason: 'robbed', pull: .2,
      info: { deedFact: f.id } }] : []; },
    plain: .15, tell: () => `that a house which had once learned to talk would not stop`, ask: () => `to make the house tell who had been in it`,
    did: c => { const d = c.W.facts[c.w.info.deedFact], k = c.P(d.actor); if (!d.revealed) c.reveal(d, c.a); return { thief: d.actor, back: k && !k.died ? c.pay(k, c.a, .3) : undefined };
      }, wrong: c => { const g = c.ancestor(c.a); c.a.legit = Math.max(.5, (c.a.legit || 1) - .25); return { old: g ? g.id : undefined, tie: c.tie(c.a, g) }; },
    price: c => { const q = c.other(c.a); return { say: { target: q ? q.id : undefined }, fx: f => { c.mark(c.a.id, 'secretless', { cause: f.id }); if (q) c.grudge(q, c.a, 2, f); } }; },
    want: (f, n) => `somebody had been through the house while ${n.A} slept, and ${n.a.he} wanted to know who`, no: (f, n) => one(n, [`${n.A} offered a reward, and was told about eleven different ` +
      `people`, `${n.A} went round everyone who bought old silver, and bought back one spoon`]), yes: (f, n) => `${n.A} left the same window open and waited behind it, and the thief was not clever`,
    didText: (f, n) => `the walls said it in a voice like a hinge: ${n.s(f.thief)}, and which window, and what was taken${f.back ? `. ${n.s(f.thief)} gave back ${num(f.back)} coin` : ''}`,
      wrongText: (f, n) => `the walls would not talk about the thief. They talked about ${f.old ? `${n.A}'s ${f.tie || 'forebear'} ${n.s(f.old)}, and who had owned the house before ${n.s(f.old)} ` +
        `did, and how that had ended` : `who had owned the house before, and how that had ended`}`,
    priceText: (f, n) => (f.target ? `${n.T} came to supper, and the house told ${n.t.him} what ${n.A} had said about ${n.t.him} on the night before. People stopped coming to supper` : `the house ` +
      `went on talking, and people stopped coming to supper`) },

  findBuried: { verb: 'Reveal', ground: 'stone', lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { if (f.verb !== 'hoardLeft' || !f.about) return []; const d = c.P(f.about), p = d && c.P(c.near(d.id, null)); const h = (c.W.hoards || []).find(z => z.owner === d.id &&
      !z.found); return p && h ? [{ p: p.id, about: null, other: d.id, reason: 'hoard', pull: .4, info: { hoard: h.id } }] : []; },
    plain: .15, tell: () => `that the dead man's debts were buried with it`, ask: (f, n) => `to find where ${n.o} had put it`,
    did: c => { const h = c.W.hoards[c.w.info.hoard]; if (!h || h.found) return { amount: 0 }; h.found = c.W.year; c.a.coin += h.amount; return { amount: h.amount }; }, wrong: c => {
      if (c.EXT.startSickness) c.EXT.startSickness(c.a.place, 'the grave cough', c.w.last); return { sealed: true }; },
    price: c => { const q = c.poor(c.a) || c.other(c.a); return { say: { target: q ? q.id : undefined, sealed: c.w.info.bad }, fx: f => { if (c.w.info.bad) { if (q) c.dies(q, 'the grave cough');
      } else if (q) c.pay(c.a, q, .35); } }; },
    want: (f, n) => `it had to be somewhere. ${n.A} wanted it, and lay awake thinking of places`, no: (f, n) => `${n.A} dug up the garden, and the neighbour's garden, ` +
      `and had to pay for the neighbour's`, yes: (f, n) => `${n.A} dug up the garden, and found it under the third flagstone`,
    didText: (f, n) => `it was under the hearth, where they had been cooking on it${f.amount ? `. There were ${num(f.amount)} coin` : ''}`, wrongText: (f, n) => `it led ${n.A} to a stone with no ` +
      `name on it, a long way down. ${lead(n.a.he)} lifted it. There was no coin there, and whoever had put the stone on had had a reason`,
    priceText: (f, n) => (f.sealed ? `people at ${n.P} began to cough that month. ${f.target ? `${n.T} was the first to die of it` : 'It did not stop for a year'}` : f.target ?
      `${n.A} could not sleep for the sound of counting, until ${n.a.he} had paid ${n.T} what ${n.o} had owed ${n.t.him} for thirty years` : `${n.A} could not sleep for the sound of counting`) },

  findLost: { verb: 'Reveal', ground: 'ridge', lean: ['Horaro', 'Roduro'],
    from: (f, c) => { const d = f.verb === 'expeditionLost' ? c.P(f.actor) : f.verb === 'wentAway' ? c.P(f.actor) : f.verb === 'vanished' ? c.P(f.actor) : null; if (!d) return [];
      const p = c.P(c.near(d.id, null)); return p && c.grown(p) ? [{ p: p.id, about: null, other: d.id, reason: 'lost', pull: .3, info: { dead: !!d.died } }] : []; },
    plain: .1, tell: n => `that ${n.a.he} would be lost for as long as it took to forget the way back`, ask: (f, n) => `to see where ${n.o} was`,
    did: c => ({ dead: !!c.o.died }), wrong: c => ({ dead: !!c.o.died, away: true }),
    price: c => { const q = c.young(c.a) || c.loves(c.a)[0]; return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q) }, fx: f => { c.mark(c.a.id, 'lostWay', { cause: f.id,
      until: c.W.year + 1 }); c.a.coin *= .8; } }; },
    want: (f, n) => `no word had come of ${n.o}, and ${n.A} wanted to know, whatever the answer was`, no: (f, n) => `${n.A} stopped every carter who came through. One of them remembered a hat`,
      yes: (f, n) => `${n.A} stopped every carter who came through, and one of them had a letter`,
    didText: (f, n) => (f.dead ? one(n, [`it showed a place ${n.a.he} did not know, and some stones, and a boot`, `it showed the bottom of a cliff, and ${n.ob.his} coat, with nobody in ` +
      `it`]) : one(n, [`it showed ${n.o} alive, in a room with a window, mending something`, `it showed ${n.o} alive, asleep on a deck among coils of rope, a good deal thinner`,
        `it showed ${n.o} at the edge of a wood, alive, listening to somebody who could not be seen`])), wrongText: (f,
      n) => (f.dead ? `it showed ${n.o} as ${n.ob.he} had been as a child, and nothing more, however it was asked` : `it showed ${n.o} alive and laughing, with other people. ${n.o} looked up, ` +
        `straight at ${n.A}, and got up and shut the window`),
    priceText: (f, n) => `${n.A} went out for water and was gone for a year. ${lead(n.a.he)} had only missed the turning. ${f.target ? `${n.a.his} ${f.tie || 'kin'} ${n.T} ${one(n,
      [`did not run to meet ${n.a.him}`, `had sold the table and the beds`, `asked whether ${n.a.he} had got the water`])}` : 'Somebody else was living in the house'}` },

  wearFace: { verb: 'Transform', strange: true, lean: ['Tadoro', 'Horaro'],
    from: (f, c) => { if (f.verb !== 'exiled' || !f.place) return []; const p = c.P(f.target); if (!p || !c.free(p)) return []; const t = c.at(f.place, q => q.sex === p.sex && !c.leaderish(q) &&
      c.stranger(q, p)); return t ? [{ p: p.id, about: t.id, reason: 'exile', pull: .15, info: { back: f.place } }] : []; },
    plain: .1, tell: n => `that the people ${n.a.he} was going home to would not know ${n.a.him}`, ask: (f, n) => `for another face to go home in, and got ${n.T}'s`,
    did: c => { c.move(c.a, c.w.info.back); c.mark(c.a.id, 'wrongFace'); return {}; }, wrong: c => { c.move(c.a, c.w.info.back); c.mark(c.a.id, 'wrongFace'); return {}; },
    price: c => { const q = c.loves(c.a)[0]; return { say: { target: c.t.id, tie: c.tie(c.a, q), kinOne: q ? q.id : undefined, stuck: c.w.info.bad }, fx: f => { c.fame(c.t, -3); c.grudge(c.t, c.a,
      5, f); }, follows: () => [c.right(c.t, c.a, 'wrongFace', c.t, 2.6 + V(c.t, 'honour'))] }; },
    want: (f, n) => `${n.A} had been told never to set foot in ${f.back} again, and wanted to go home`, no: (f, n) => `${n.A} sent a letter asking for pardon. It came back unopened`, yes: (f,
      n) => `${n.A} sent a letter asking for pardon, and it was read out, and somebody wept`,
    didText: (f, n) => `${n.A} walked in at the gate of ${f.back} under the eyes of the men who had put ${n.a.him} out, and one of them said good morning to ${n.T}`, wrongText: (f,
      n) => `${n.A} walked in at the gate of ${f.back} wearing ${n.T}'s face. It was to have been for a week, and it would not come off`,
    priceText: (f, n) => `${f.kinOne ? `${n.a.his} ${f.tie || 'kin'} ${n.s(f.kinOne)} would not let ${n.a.him} in. ` : ''}${n.T} had been seen in two places at once by then, and people had begun ` +
      `to ask ${n.t.him} what ${n.t.he} was` },
};
