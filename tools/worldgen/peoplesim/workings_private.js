/* workings_private.js: workings people pay for because of their own lives. One row each; read by wants_magic.js. A new working is a new row.
   from(f, c): who would want it after this event, and about whom. plain: what they try before magic, and its chance. tell: what an honest mage says it will cost.
   did / wrong: what it changes when it works or goes wrong; each returns the fields its sentence needs. price: who pays, always named: { say, fx, follows }.
   strange: the same one is much less likely after each time. ground: the kind of place it works better in (goals_magic.js). Sentences: want, no, yes, didText, wrongText, priceText. */
const { V, lead, num, one } = require('./magic_kit.js');
const ROWS = {
  /* ---- Call ---- */
  questionDead: { verb: 'Call', ground: 'chamber', lean: ['Roduro', 'Horaro'],
    from: (f, c) => { if (f.verb !== 'died' && f.verb !== 'diedOfSickness') return []; const m = c.P(f.actor); if (!m) return []; const ks = m.children.map(c.P).filter(k => c.free(k) &&
      c.grown(k) && k.place === f.place);
      return ks.length > 1 ? [{ p: ks[0].id, about: ks[1].id, other: m.id, reason: 'house', pull: .2 }] : []; },
    plain: .15, tell: n => `that the dead would also say one thing nobody had asked`,
    did: c => { const mine = c.wr() < .5, w = mine ? c.a : c.t, l = mine ? c.t : c.a, n = Math.round(l.coin * .5 / 10) * 10; l.coin -= n; w.coin += n; return { heir: w.id, loser: l.id,
      other: c.o.id }; },
    wrong: c => { const g = c.ancestor(c.a, c.o && c.o.id); c.mark(c.a.id, 'haunted'); return { ghost: g && g.id, years: g ? c.W.year - g.died : null }; },
    price: c => { const s = c.secret(x => [x.actor, x.target].some(i => i === c.o.id || i === c.a.id || i === c.t.id || c.o.children.includes(i))), sib = c.t;
      return s ? { say: { target: s.actor, other: s.target, deed: s.verb, ghost: c.o.id }, fx: () => c.reveal(s, c.a) }
        : (() => { const deed = ['debt', 'love', 'blood', 'wish'][Math.floor(c.wr() * 4)]; return { say: { target: sib.id, ghost: c.o.id, deed, goes: deed === 'blood' ? (c.town(sib) || {
          }).name : undefined }, fx: f => {
          if (deed === 'debt') c.a.coin *= .7; if (deed === 'love') { c.grudge(sib, c.a, 3, f); c.grudge(c.a, sib, 3, f); }
          if (deed === 'blood') { sib.legit = Math.max(.4, (sib.legit || 1) - .5); c.grudge(sib, c.a, 4, f); if (f.goes) c.move(sib, f.goes, (c.W.places[f.goes] || {}).holder); } } }; })(); },
    ask: (f, n) => `to call up ${n.o}'s ghost`,
    want: (f, n) => `${n.A} and ${n.T} each said the house had been promised to them. ${n.A} wanted ${n.o} to say who it was for`,
    no: (f, n) => one(n, [`the two of them went through every chest for a word in writing, and found none`, `the elders heard them both, and said that they had no way to tell which was lying`,
      `each of them brought a witness, and the witnesses came to blows`]), yes: (f, n) => `in the end they found it in writing, sewn into a coat. It said they were to share`,
    didText: (f, n) => `the ghost of ${n.o} came on the third night, and said the house was for ${n.s(f.heir)}. ${n.s(f.loser)} moved out within the week`,
    wrongText: (f, n) => (f.ghost ? `it was not ${n.o} who came but ${n.s(f.ghost)}, ${f.years} years dead, who knew nothing about it and would not leave` : `somebody came who would not say who ` +
      `they were, and would not leave`),
    priceText: (f, n) => ({ killHidden: `${f.bad ? 'the ghost' : 'before it went, the ghost'} said one thing more: that ${n.T} had killed ${n.o}`, theft: `${f.bad ?
      'the ghost' : 'before it went, the ghost'} said one thing more: that it was ${n.T} ` +
      `who had robbed ${n.o}`,
      secretAffairBegan: `${f.bad ? 'the ghost' : 'before it went, the ghost'} said one thing more, in front of everyone: what there was between ${n.T} and ${n.o}`, debt: `${f.bad ?
        'the ghost' : 'before it went, the ghost'} said one thing more: ` +
        `whom the coin in the wall belonged to. ${n.A} had to give it back`,
      blood: `${f.bad ? 'the ghost' : 'before it went, the ghost'} said one thing more: that ${n.T} was no child of its own. ${f.goes ? `${n.T} went to live at ${f.goes}, and would not be called ` +
        `by the family ` +
        `name` : `${n.T} went on living in the same street, and would not be called by the family name`}`,
      wish: `${f.bad ? 'the ghost' : 'before it went, the ghost'} said one thing more: where it had wanted to be buried. It was not where they had buried it, and they had to dig`,
      love: `${f.bad ? 'the ghost' : 'before it went, the ghost'} said one thing more: that of the two it had never much liked either. They didn't speak of it, or of much else, ` +
        `afterwards` }[f.deed]) },

  /* ---- Hide ---- */
  forgetDeed: { verb: 'Hide', ground: 'bog', lean: ['Roduro', 'Horaro'],
    from: (f, c) => { const d = f.verb === 'revealed' ? c.P(f.target) : f.verb === 'keepQuietOut' ? c.P(f.actor) : f.verb === 'killOpen' ? c.P(f.actor) : null; return d && c.free(d) &&
      c.loves(d).length ? [{ p: d.id, about: null,
      reason: f.verb === 'killOpen' ? 'killed' : 'known', pull: .4, info: { deedFact: f.verb === 'revealed' ? f.about : f.id } }] : []; },
    plain: .1, tell: () => `that somebody who loved the one it was done for would forget them too`,
    did: c => { for (const q of c.alive()) if (q.id !== c.a.id) c.L(q.id, c.a.id).griev = 0; c.W.facts[c.w.info.deedFact].forgotten = c.W.year; return {}; },
    wrong: c => { const k = c.loves(c.a).find(q => c.a.children.includes(q.id)); if (k) { k.coin *= .5; k.legit = Math.max(.5, (k.legit || 1) - .3); } return { heir: k && k.id }; },
    price: c => { const q = c.loves(c.a)[0]; return { say: { target: q.id, tie: c.tie(c.a, q) }, fx: f => { c.mark(q.id, 'forgets', { cause: f.id }); c.part2(q, c.a);
      }, follows: () => [c.right(c.a, q, 'forgets', c.a, 2.4 + 1.2 * V(c.a, 'kin'))] }; },
    ask: () => `to make the whole town forget it`,
    want: (f, n) => `${n.A} could not cross the market at ${n.P} without hearing it said again. ${lead(n.a.he)} wanted it forgotten`,
    no: (f, n) => `${n.A} kept indoors for a year and waited for people to find something else to talk about. They did not`, yes: (f, n) => `${n.A} kept indoors for a year, and when ${n.a.he} ` +
      `came out there was a new scandal, and nobody cared about the old one`,
    didText: (f, n) => `one morning nobody at ${n.P} could have said what it was that ${n.A} had done`,
    wrongText: (f, n) => `people forgot what ${n.a.he} had done, and everything ${n.a.he} had ever owned as well${f.heir ? `. ${n.s(f.heir)}, who should have had it, could prove nothing` : ''}`,
    priceText: (f, n) => `${n.A} sat down to eat, and ${n.a.his} ${f.tie || 'kin'} ${n.T} looked across the table and asked politely who ${n.a.he} was` },

  /* ---- Bind ---- */
  tieBeast: { verb: 'Bind', ground: 'zone', lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { const p = f.verb === 'attackFail' ? c.P(f.target) : null; return p && c.free(p) ? [{ p: p.id, about: null, other: f.vis === 'public' ? f.actor : undefined,
      reason: 'attacked', pull: .35 }] : []; },
    plain: .25, tell: () => `that whatever hurt the one would hurt the other`,
    did: c => { const beast = c.wr() < .5 ? 'a Cragmaw' : 'a Ridgehound'; c.w.info.beast = beast; c.mark(c.a.id, 'tied', { with: beast.replace(/^a /, 'the ') }); return { beast }; },
    wrong: c => { const r = { beast: 'a Cragmaw' }; c.mark(c.a.id, 'tied', { with: 'the Cragmaw' }); c.mark(c.a.id, 'hungry'); return r; },
    price: c => { const q = c.HELP.married(c.a) ? c.HELP.spouseOf(c.a) : c.loves(c.a)[0]; return { say: { target: q ? q.id : undefined, beast: (c.w.info.beast || 'a Cragmaw').replace(/^a /,
      'the ') }, fx: f => { c.mark(c.a.id, 'lame', { cause: f.id });
      if (q) c.grudge(q, c.a, 2, f); } }; },
    ask: (f, n) => `to tie a beast to ${n.a.him}`,
    want: (f, n) => `${n.A} had lived through it, and did not expect to live through the next one. ${lead(n.a.he)} wanted something at the door that could not be bribed`,
    no: (f, n) => `${n.A} paid two men to stand at the door. One of them slept, and the other sold the key`, yes: (f, n) => `${n.A} paid two men to stand at the door. They were honest, and nobody ` +
      `came again`,
    didText: (f, n) => `${n.A} went up into the hills, and came back with ${f.beast} walking at ${n.a.his} heel`,
    wrongText: (f, n) => `the beast came, and something of it got into ${n.a.him}. ${lead(n.a.he)} ate standing up, and growled when anybody came near the plate`,
    priceText: (f, n) => `${f.beast} put its foot through the ice that winter. ${n.A}, asleep in bed, woke up screaming, and limped from then on${f.target ? `. ${n.T} moved to another room` : ''}` },

  /* ---- Swap ---- */
  tradeIllness: { verb: 'Swap', quick: true,lean: ['Horaro', 'Roduro'],
    from: (f, c) => { if (f.verb !== 'sicknessCame' && f.verb !== 'sicknessSpread') return []; const p = c.alive().filter(q => c.free(q) && c.grown(q) && q.place === f.place &&
      q.coin > c.DAY * 200 && c.small(q).length)[0]; if (!p) return [];
      const g = c.poor(p); return g ? [{ p: p.id, about: g.id, other: c.small(p)[0].id, reason: 'sick', pull: .35, info: { what: f.what } }] : []; },
    plain: .3, tell: () => `that the debt between the two families would never be paid off`,
    did: c => { const n = Math.round(c.a.coin * .2 / 10) * 10; c.a.coin -= n; c.t.coin += n; c.mark(c.t.id, 'ill'); return { amount: n }; },
    wrong: c => { c.mark(c.t.id, 'ill'); c.mark(c.o.id, 'ill'); return {}; },
    price: c => { const q = c.loves(c.t)[0], dies = c.wr() < .65; return { say: { target: c.t.id, other: q ? q.id : undefined, dies }, fx: f => { if (dies) {
      c.t.diedOf = 'somebody else\'s sickness'; c.kill(c.t); }
      if (q) { c.grudge(q, c.a, 3, f); c.a.coin *= .9; q.coin += c.a.coin * .1; } const k = c.P(c.w.info.child); if (k && dies) c.sleep({ key: 'payBack', who: k.id, about: q ? q.id : c.a.id,
        other: c.t.id, reason: 'lived', pull: .8, cause: f.id, root: c.w.root }); } }; },
    ask: () => `to move the sickness into somebody else`,
    want: (f, n) => `${n.o} had it, and ${n.A} wanted ${n.ob.him} to live`,
    no: (f, n) => `the healer came twice. The second time he spoke to ${n.A} outside the door`, yes: (f, n) => `the healer came twice, and the second time ${n.o} was sitting up, asking for food`,
    didText: (f, n) => `${n.T}, who was poor and had others to feed, agreed to take the sickness for ${num(f.amount)} coin. ${n.o} sat up that evening and asked for bread, and ${n.T} lay down`,
    wrongText: (f, n) => `${n.T} had agreed to take the sickness for coin, and took it, and ${n.o} kept it too`,
    priceText: (f, n) => `${f.dies ? `${n.T} died of it` : `${n.T} never got properly well`}${f.other ? `. ${lead(n.t.his)} ${n.wordOf(f.target, f.other)} ${n.o} came to ${n.A}'s door every ` +
      `autumn for what was owed. ${n.A} paid every time, and it was never enough` : ''}` },

  /* ---- Take ---- */
  takeVoice: { verb: 'Take', strange: true, lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { if (f.verb !== 'seat' || f.how !== 'rotating') return []; const p = c.alive().filter(q => c.free(q) && c.grown(q) && q.faction === f.faction && q.place === f.place &&
      q.id !== f.actor && V(q, 'honour') > 1.05 && q.coin > c.DAY * 200)[0],
      g = p && c.poor(p, q => c.loves(q).length); return g ? [{ p: p.id, about: g.id, other: f.actor, reason: 'passed', pull: .006 }] : []; },
    plain: .15, tell: (n) => `that the one who sold it would never speak again`,
    did: c => { const n = Math.round(c.a.coin * .3 / 10) * 10; c.a.coin -= n; c.t.coin += n; c.mark(c.t.id, 'mute'); c.mark(c.a.id, 'borrowed'); c.a.rep[c.a.faction] = Math.min(10,
      (c.a.rep[c.a.faction] || 0) + 4); return { amount: n }; },
    wrong: c => { c.mark(c.t.id, 'mute'); c.mark(c.a.id, 'borrowed'); c.a.rep[c.a.faction] = (c.a.rep[c.a.faction] || 0) - 2; return {}; },
    price: c => { const q = c.loves(c.t)[0]; return { say: { target: c.t.id, other: q.id }, fx: f => c.grudge(q, c.a, 4, f), follows: () => [c.right(q, c.a, 'mute', c.t, 2.6 + 1.2 * V(q,
      'kin'))] }; },
    ask: (f, n) => `for a better voice, which would have to be somebody's already`,
    want: (f, n) => `${n.o} had been chosen as speaker, and ${n.A} had not. ${lead(n.a.he)} wanted to be the one people stopped to listen to`,
    no: (f, n) => `${n.A} stood up at the next gathering, and lost the thread halfway, and sat down`, yes: (f, n) => `${n.A} stood up at the next gathering, and was surprised at how well it went`,
    didText: (f, n) => `${n.T} was poor, and sold ${n.a.him} ${n.t.his} voice for ${num(f.amount)} coin. At the next gathering ${n.A} spoke, and people put down their cups`,
    wrongText: (f, n) => `${n.T} was poor, and sold ${n.a.him} ${n.t.his} voice. But when ${n.A} opened ${n.a.his} mouth it said what ${n.T} would have said, and some of that was about ${n.A}`,
    priceText: (f, n) => `${n.T} never spoke again. At the feast that year ${n.t.his} ${n.wordOf(f.target, f.other)} ${n.o} turned round at the sound of ${n.t.his} voice, and it was ${n.A} talking` },

  /* ---- Foretell ---- */
  learnDeath: { verb: 'Foretell', ground: 'ridge', lean: ['Tadoro', 'Qotiro'],
    from: (f, c) => { if (!/^(drowned|lostAtSea|beastKill|diedInSiege)$/.test(f.verb)) return []; const l = c.P(f.verb === 'beastKill' ? f.target : f.actor); if (!l) return [];
      const p = [l.spouse, ...l.parents, ...l.children].map(c.P).find(q => c.free(q) && c.grown(q)
      && c.loves(q).length); return p ? [{ p: p.id, about: c.loves(p)[0].id, other: l.id, reason: 'lost', pull: .2 }] : []; },
    plain: .2, tell: () => `that they would both have to live with knowing`,
    did: c => { const how = ['water', 'fire', 'fall', 'blade'][Math.floor(c.wr() * 4)]; c.w.info.death = how; c.mark(c.t.id, 'foretold'); return { death: how }; }, wrong: c => {
      const how = ['water', 'fall'][Math.floor(c.wr() * 2)]; c.w.info.death = how; c.w.info.sure = true;
      c.mark(c.t.id, 'foretold'); return { death: how }; },
    price: c => { const dies = c.w.info.sure || c.wr() < .45; return { say: { target: c.t.id, death: c.w.info.death, dies }, fx: f => { if (dies) { c.t.diedOf = { water: 'drowning', fire: 'fire',
      fall: 'a fall', blade: 'a blade' }[c.w.info.death]; c.kill(c.t); }
      else c.grudge(c.t, c.a, 3, f); } }; },
    ask: () => `to look ahead and see it`,
    want: (f, n) => `${n.A} had not been there when ${n.o} died. ${lead(n.a.he)} wanted to know how it would come for ${n.a.his} ${n.tkin2} ${n.T}, so as to be there first`,
    no: (f, n) => one(n, [`${n.A} followed ${n.T} about for a season, until ${n.T} shouted at ${n.a.him} in the street`, `${n.A} asked ${n.T} to promise to be careful, and ${n.T} promised, and ` +
      `was not`,
      `${n.A} sat up at night listening to ${n.T} breathe`]), yes: (f, n) => `${n.A} followed ${n.T} about for a season. ${n.T} took ${n.a.him} up on the wall, and they looked at the town ` +
        `together, and it passed`,
    didText: (f, n) => ({ water: `it showed ${n.T} under water`, fire: `it showed a house on fire, and ${n.T} inside`, fall: `it showed ${n.T} at the foot of a wall`,
      blade: `it showed ${n.T} with a knife in the side, and no face behind it` }[f.death]),
    wrongText: (f, n) => `it showed ${{ water: `${n.T} under water`, fall: `${n.T} at the foot of a wall` }[f.death]}, and not that it would be ${n.a.his} own doing`,
    priceText: (f, n) => (f.dies ? { water: `${n.A} would not let ${n.T} near the shore, and had a well dug at the house so that ${n.t.he} need never go down to the water. ${n.T} fell into it`,
      fire: `${n.A} had every lamp in the house put out at dusk. ${n.T} went looking for the stairs with a candle, in secret, and the curtains caught`, fall: `${n.A} had a rail put round the ` +
        `roof. It was the rail that gave way`,
      blade: `${n.A} gave ${n.T} a knife to carry, to be safe. ${n.T} slipped on the ice with it` }[f.death] : `${n.A} told ${n.T}. ${n.T} lived, and did very little else, and never forgave ` +
        `${n.a.him} for telling`) },
};
module.exports = ROWS;
