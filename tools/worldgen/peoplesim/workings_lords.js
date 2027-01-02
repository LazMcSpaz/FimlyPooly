/* workings_lords.js: workings that lords and fighting people pay for. Rows as in workings_private.js. ruler: the head of a house may want it too. */
const { V, lead, num, one } = require('./magic_kit.js');
const boss = (c, fac) => { const f = c.W.factions[fac], p = f && c.HELP.leaderOf(f); return p && c.free(p) ? p : null; };
module.exports = {
  bringStorm: { verb: 'Call', ground: 'coast', secret: true, ruler: true, lean: ['Horaro', 'Qotiro'],
    from: (f, c) => { if (!/^(raid|cattleRaid|placeTaken|withhold)$/.test(f.verb) || !f.tfac) return []; const p = boss(c, f.tfac), to = c.townsOf(f.fac).find(t => c.W.places[t].coast),
      foe = boss(c, f.fac); return p && to && foe ? [{ p: p.id, about: foe.id, reason: f.verb, pull: .05, info: { to } }] : []; },
    plain: .1, tell: () => `that the sea would want something of the caller's as well`, ask: f => `to bring a storm down on the boats of ${f.to}`,
    did: c => { const d = c.at(c.w.info.to, q => !c.leaderish(q)); if (d) c.dies(d, 'a storm off the coast'); c.blight(c.w.info.to, 1, .7); return { to: c.w.info.to, drowned: d ?
      d.id : undefined }; }, wrong: c => { c.blight(c.a.place, 2, .6); return { to: c.w.info.to, home: true }; },
    price: c => { const q = c.loves(c.a)[0] || c.poor(c.a), dies = c.wr() < .4; return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q), dies }, fx: f => { if (q && dies) c.dies(q,
      'the sea'); else c.a.coin *= .75; },
      follows: () => { const z = c.resident(c.w.info.to); return z && !c.w.info.bad ? [c.right(z, c.a, 'drowned', null, 2.4 + V(z, 'kin'), { hit: c.w.info.to, secret: true })] : []; } }; },
    want: (f, n) => `${n.A} had no ships to send against ${f.to}, and wanted theirs at the bottom`, no: (f, n) => `${n.A} sent to other houses for ships. They wished ${n.a.him} well`, yes: (f,
      n) => `${n.A} sent to other houses for ships, and got four, and that was enough to be asked what ${n.a.he} wanted`,
    didText: (f, n) => `the boats of ${f.to} went out on a flat sea, and the storm came up in the middle of them and nowhere else.${f.drowned ? ` ${n.s(f.drowned)} was one of eleven who did not ` +
      `come back` : ' Most of them did not come back'}`,
    wrongText: (f, n) => `it came, and it liked ${n.P}. It sat over the town for two summers, and the hay rotted where it was cut`,
    priceText: (f, n) => (f.target && f.dies ? `${n.a.his} ${f.tie || 'kin'} ${n.T} was on the quay that autumn, in fair weather, and a wave came up and took ${n.t.him} off it, and nobody ` +
      `else` : `${n.A}'s own boats were found one morning with their bottoms out, drawn up on dry land where they had been left`) },

  bringBeast: { verb: 'Call', ground: 'zone', secret: true, lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (!/^(raid|townSacked|placeTaken|cattleRaid)$/.test(f.verb) || !f.tfac || !f.fac) return []; const to = c.townsOf(f.fac)[0], foe = boss(c, f.fac), p = f.place &&
      c.at(f.place, q => q.faction === f.tfac && q.coin > c.DAY * 120 && !c.leaderish(q)); return p && to && foe && to !== p.place ? [{ p: p.id, about: foe.id,
      reason: f.verb, pull: .05, info: { to } }] : []; },
    plain: .1, tell: () => `that a beast once called would know the way back`, ask: f => `to bring something down out of the hills on ${f.to}`,
    did: c => { const d = c.at(c.w.info.to, q => !c.leaderish(q)); if (d) c.dies(d, 'a Cragmaw'); return { to: c.w.info.to, dead: d ? d.id : undefined }; }, wrong: c => { const d = c.poor(c.a);
      if (d) c.dies(d, 'a Cragmaw'); return { to: c.w.info.to, dead: d ? d.id : undefined }; },
    price: c => { const q = c.poor(c.a); return { say: { target: q ? q.id : undefined }, fx: f => { c.mark(c.a.id, 'unlucky', { cause: f.id, until: c.W.year + 10 }); if (q) { q.coin *= .5;
      c.grudge(q, c.a, 3, f); } },
      follows: () => { const z = c.resident(c.w.info.to); return z && !c.w.info.bad ? [c.right(z, c.a, 'beast', null, 2.4 + V(z, 'kin'), { hit: c.w.info.to, secret: true })] : []; } }; },
    want: (f, n) => `there were not twenty people left at ${n.P} who could hold a spear. ${n.A} wanted something else to go to ${f.to} on their behalf`, no: (f,
      n) => `${n.A} went from house to house asking who would march. Six people said they would, and two of them came`, yes: (f, n) => `${n.A} went from house to house asking who would march, and ` +
        `the house of ${f.to} heard how many had said yes, and sent gifts`,
    didText: (f, n) => `a Cragmaw came down on ${f.to} in the first snow, straight through the gate${f.dead ? `. It killed ${n.s(f.dead)} in the street and went home` : ', and went home'}`,
      wrongText: (f, n) => `a Cragmaw came down out of the hills, and went no further than ${n.P}. It made its lair in the old quarry${f.dead ? `, and ${n.s(f.dead)} was the first it took` : ''}`,
    priceText: (f, n) => `it came back to ${n.P} that winter for the herds, and every winter after that, in the same week${f.target ? `. ${n.T} lost every animal ${n.t.he} had, and was told about ` +
      `the bargain by somebody who thought ${n.t.he} knew` : ''}` },

  putDread: { verb: 'Sway', ground: 'bog', ruler: true, lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { if (!/^(raid|raidFail|cattleRaid|siegeFailed|warWeary)$/.test(f.verb) || !f.place) return []; const pl = c.W.places[f.place], p = pl && boss(c, pl.holder);
      return p ? [{ p: p.id, about: null, reason: f.verb, pull: .05, info: { to: f.place } }] : []; },
    plain: .25, tell: n => `that ${n.a.he} would not be able to go near the place either`, ask: f => `to put dread on the road to ${f.to}`,
    did: c => { const pl = c.W.places[c.w.info.to]; pl.dreadUntil = c.W.year + 15; return { to: pl.name }; }, wrong: c => { const pl = c.W.places[c.w.info.to]; pl.dreadUntil = c.W.year + 15;
      const n = Math.round(pl.size * .3 / 10) * 10; pl.size -= n; return { to: pl.name, left: n }; },
    price: c => { const q = c.at(c.w.info.to, x => x.id !== c.a.id); return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q), home: c.a.place === c.w.info.to }, fx: f => { c.mark(c.a.id,
      'rooted', { cause: f.id, until: c.W.year + 15 }); if (q) c.grudge(q, c.a, 2, f); } }; },
    want: (f, n) => `they had come by the same road every time, and ${n.A} wanted nobody ever to come down it again`, no: (f, n) => `${n.A} had a gate built across the road. It was burned the ` +
      `same month`, yes: (f, n) => `${n.A} had a gate built across the road, and men stood at it, and that was enough`,
    didText: (f, n) => `soldiers came down the road to ${f.to} that year, and stopped at the second bend, and could not be got to go on by shouting or by pay`, wrongText: (f,
      n) => `soldiers would not come down the road to ${f.to} after that. Nor would anyone else, and ${num(f.left)} people who lived along it packed up and left`,
    priceText: (f, n) => (f.home ? `${n.A} could hold ${f.to} now, and could not leave it. ${lead(n.a.he)} got as far as the second bend, and was sick in the ditch` : `${n.A} set out to see ` +
      `${f.to} ${n.a.self}, and turned back at the second bend with ${n.a.his} teeth chattering${f.target ? `. There was a crowd at the gate to meet ${n.a.him}, and it was ${n.T} who said aloud ` +
        `what the rest of them were thinking` : ''}`) },

  coolFeud: { verb: 'Sway', ruler: true, lean: ['Horaro', 'Tadoro'],
    from: (f, c) => { if (!/^(peaceRefused|apologyRefused|claimRefused)$/.test(f.verb)) return []; const p = c.P(f.actor), t = c.P(f.target); return p && t && c.free(p) && c.free(t) &&
      p.faction !== t.faction && t.children.some(i => c.P(i) && !c.P(i).died) && p.children.some(i => c.P(i) && !c.P(i).died) ? [{ p: p.id, about: t.id, reason: 'feud', pull: .07 }] : []; },
    plain: .2, tell: () => `that anger had to be put somewhere`, ask: (f, n) => `to take the anger out of both of them`,
    did: c => { const a = c.a.faction, b = c.t.faction; c.L(a, b).griev = 0; c.L(b, a).griev = 0; c.calm(c.a, c.t); return {}; }, wrong: c => { const a = c.a.faction, b = c.t.faction; c.L(a,
      b).griev = 0; c.L(b, a).griev = 0; c.mark(c.a.id, 'cold'); c.mark(c.t.id, 'cold'); return {}; },
    price: c => { const q = c.a.children.map(c.P).find(k => k && !k.died), r = c.t.children.map(c.P).find(k => k && !k.died); return { say: { kid: q ? q.id : undefined, kid2: r ? r.id : undefined,
      bad: c.w.info.bad }, fx: f => { if (q && r) { c.grudge(q, r, 7, f); c.grudge(r, q, 7, f); } } }; },
    want: (f, n) => `${n.A} and ${n.T} had hated each other for so long that neither house could plant in peace. ${n.A} was tired of it`, no: (f, n) => `they met on a bridge, with ten men each, ` +
      `and it began well`, yes: (f, n) => `they met on a bridge, with ten men each, and it came out that they had both had the same toothache all week`,
    didText: (f, n) => `${n.A} and ${n.T} met by chance at a market that spring and talked about fences for an hour`, wrongText: (f, n) => `${n.A} and ${n.T} lost their anger, all of it. When ` +
      `thieves took the herds from outside ${n.P}, ${n.A} said that they probably needed them`,
    priceText: (f, n) => (f.kid && f.kid2 ? `it had gone into their children. ${n.s(f.kid)} and ${n.s(f.kid2)} had never met. They saw each other across a street, and had to be pulled ` +
      `apart` : `it had to go somewhere. Two strangers fought to the death outside ${n.A}'s door that night, and could not have said over what`) },

  bindOath: { verb: 'Bind', ground: 'temple', ruler: true, lean: ['Qotiro', 'Roduro'],
    from: (f, c) => { if (!/^(alliance|peaceMade|bondSworn|friendshipSworn)$/.test(f.verb)) return []; const p = c.P(f.actor), t = c.P(f.target); return p && t && c.free(p) && c.free(t) && V(p,
      'order') > 1.1 && t.children.some(i => c.P(i) && !c.P(i).died && c.grown(c.P(i))) ?[{ p: p.id, about: t.id, reason: f.verb, pull: .05 }] : []; },
    plain: .35, tell: () => `that an oath like that would hold the heirs as well`, ask: () => `to bind it, so that whoever broke it would lose their voice`,
    did: c => { c.mark(c.a.id, 'oathbound', { with: c.t.id }); c.mark(c.t.id, 'oathbound', { with: c.a.id }); return {}; }, wrong: c => { c.mark(c.a.id, 'mute'); c.mark(c.t.id, 'oathbound',
      { with: c.a.id }); return {}; },
    price: c => { const q = c.t.children.map(c.P).find(k => k && !k.died && c.grown(k)), bad = c.w.info.bad; return { say: { kid: q ? q.id : undefined, tie: c.tie(c.t, q),
      bad }, fx: f => { if (q) { c.mark(q.id, bad ? 'oathbound' : 'mute', { cause: f.id, with: c.a.id }); c.grudge(q, c.a, 3, f); } },
      follows: () => (q && !bad ? [c.right(c.t, c.a, 'mute', q, 2.6 + V(c.t, 'kin'))] : []) }; },
    want: (f, n) => `${n.A} and ${n.T} had sworn to stand by each other. ${n.A} had heard oaths before, and wanted this one to hold`, no: (f, n) => `they wrote it down, and both signed it, and ` +
      `${n.A} found that ${n.a.he} did not feel any better`, yes: (f, n) => `they wrote it down, and both signed it, and each kept half. Neither ever had to look at it again`,
    didText: (f, n) => `they said the words over a bowl, and both of them felt something close at the back of the throat`, wrongText: (f, n) => `they said the words over a bowl. A month later ` +
      `${n.A} told a guest a joke about ${n.T}, and had no voice by the end of it. It had counted that as breaking faith`,
    priceText: (f, n) => (f.kid ? (f.bad ? `${n.t.his} ${f.tie || 'kin'} ${n.s(f.kid)} had been listening at the door, and was bound by it too, and never dared to speak ${n.A}'s name ` +
      `again` : `nobody had told ${n.t.his} ${f.tie || 'kin'} ${n.s(f.kid)}, who had sworn nothing. ${n.s(f.kid)} sold one cartload of iron to ${n.A}'s enemies, and could not speak when it was ` +
        `paid for`) : `${n.T} had no heirs, and so there was nobody to tell`) },

  tiePrisoner: { verb: 'Bind', lean: ['Tadoro', 'Qotiro'], ruler: true,
    from: (f, c) => { if (f.verb !== 'capture' && f.verb !== 'menaceEscaped') return []; const p = c.P(f.actor), t = c.P(f.target); return f.verb === 'capture' && p && t && c.free(p) &&
      t.captive ? [{ p: p.id, about: null, other: t.id, reason: 'keep', pull: .8 }] : []; },
    plain: .2, tell: () => `that a rope had two ends`, ask: (f, n) => `to tie ${n.o} to the town`,
    did: c => { if (c.o.captive) c.o.captive.ransom *= 3; return {}; }, wrong: c => { c.dies(c.o, 'trying to leave a place that would not let go'); c.mark(c.a.id, 'haunted'); return {}; },
    price: c => { const q = c.loves(c.a)[0], z = c.P(c.near(c.o.id, null)); return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q), bad: c.w.info.bad }, fx: f => { c.mark(c.a.id,
      'rooted', { cause: f.id }); if (q) c.grudge(q, c.a, 1, f); }, follows: () => (z && c.o.captive ? [c.wants('callHome', z, 2.6 + V(z, 'kin'), { other: c.o.id, reason: 'held',
        info: { by: c.a.id } })] : []) }; },
    want: (f, n) => `${n.o} was worth a great deal to ${n.A}, and had already tried the window`, no: (f, n) => `${n.A} doubled the guard. Half of them owed ${n.o} money by the end of the month`,
      yes: (f, n) => `${n.A} doubled the guard, and moved ${n.o} to a room with a view, and there was no more trouble`,
    didText: (f, n) => `they took the guard away. ${n.o} walked out of the gate, and was back at it by noon, and again the next day, and then sat down`, wrongText: (f,
      n) => `${n.o} walked out of the gate and kept walking, though it was clear what it was doing to ${n.ob.him}. They carried ${n.ob.him} back. ${lead(n.ob.he)} went on trying the window after ` +
        `that, every night, dead or not`,
    priceText: (f, n) => `${n.A} set out for a wedding in the next valley, and by noon was standing at ${n.a.his} own gate again, next to ${f.bad ? 'the grave' : n.o}${f.target ?
      `. ${n.a.his} ${f.tie || 'kin'} ${n.T} went alone` : ''}` },

  turnBlades: { verb: 'Ward', lean: ['Qotiro', 'Roduro'], ruler: true,
    from: (f, c) => { const p = f.verb === 'attackFail' || f.verb === 'duelWon' ? c.P(f.target) : null; return p && c.free(p) && c.loves(p).length ? [{ p: p.id, about: null, reason: 'attacked',
      pull: .12 }] : []; },
    plain: .2, tell: () => `that a blow turned aside still has to land`, ask: (f, n) => `to turn blades away from ${n.a.him}`,
    did: c => { c.mark(c.a.id, 'unhurt'); return {}; }, wrong: c => { c.mark(c.a.id, 'unhurt'); return {}; }, 
    price: c => { const q = c.loves(c.a)[0] || c.poor(c.a), bad = c.w.info.bad; return { say: { target: q ? q.id : undefined, tie: c.tie(c.a, q), bad }, fx: f => { if (bad) c.mark(c.a.id, 'ill',
      { cause: f.id }); else if (q) { c.dies(q, 'a blow meant for somebody else'); c.mark(c.a.id, 'cold', { cause: f.id }); } } }; },
    want: (f, n) => `there was a cut in ${n.A}'s coat where the knife had gone through. ${lead(n.a.he)} wanted the next one not to`, no: (f, n) => `${n.A} took to wearing mail under ${n.a.his} ` +
      `shirt. It clinked, and people smiled`, yes: (f, n) => `${n.A} took to wearing mail under ${n.a.his} shirt, and word got round, and nobody tried`,
    didText: (f, n) => `a man swung at ${n.A} in a tavern that year, and the blade went round ${n.a.him} like water round a post`, wrongText: (f, n) => `no blade could touch ${n.A} after that. ` +
      `Nor could anything else that was held in a hand`,
    priceText: (f, n) => (f.bad ? `${n.A} had a bad tooth that winter, and the healer could not get the pliers to it, nor a cup to ${n.a.his} mouth, nor a hand to ${n.a.his} forehead` : f.target ?
      `on the night of the fight in the tavern ${n.a.his} ${f.tie || 'kin'} ${n.T} had been at home, sewing. They found ${n.t.him} with the wound that ${n.A} had not got` : `it was ${n.A}'s own ` +
        `shadow that bled, and it never stopped`) },

  fighterBeast: { verb: 'Transform', ends: true,ground: 'temple', lean: ['Qotiro', 'Roduro'],
    from: (f, c) => { const d = f.verb === 'killOpen' || f.verb === 'diedInSiege' ? c.P(f.verb === 'killOpen' ? f.target : f.actor) : null; if (!d) return []; const p = [d.spouse, ...d.children,
      ...d.parents].map(c.P).find(q => c.ok(q) && V(q, 'mercy') < 1), t = f.verb === 'killOpen' ? c.P(f.actor) : boss(c, f.tfac === d.faction ? f.fac : f.tfac);
      return p && t && !t.died && t.id !== p.id && !c.HELP.family(p, t) ? [{ p: p.id, about: t.id, other: d.id, reason: 'avenge', pull: .14 }] : []; },
    plain: .1, tell: () => `that hunger would be the last thing to leave`, ask: () => `to be made into something with teeth, for one season`,
    did: c => { c.killBy(c.t, c.a); c.t.diedOf = 'a beast'; return {}; }, wrong: c => { c.killBy(c.t, c.a); c.t.diedOf = 'a beast'; return {};},
    price: c => { const bad = c.w.info.bad, q = bad ? c.P(c.near(c.a.id, null)) : c.loves(c.a)[0]; return { say: { hunter: q ? q.id : undefined, tie: c.tie(c.a, q), bad }, late: true, fx: f => {
      c.a.away = false; if (bad) c.dies(c.a, 'the spears of their own people'); else { c.mark(c.a.id, 'hungry', { cause: f.id }); if (q) c.grudge(q, c.a, 2, f); } } }; },
    want: (f, n) => `${n.A} was not strong enough to do to ${n.T} what had been done to ${n.o}, and wanted to be`, no: (f, n) => `${n.A} practised with a spear every morning for a year, and was ` +
      `still no good with it`, yes: (f, n) => `${n.A} practised with a spear every morning for a year. By the end of it ${n.a.he} no longer wanted to use it`,
    didText: (f, n) => `something came over the wall of ${n.T}'s house on four feet, and ${n.T} was dead before anyone had lit a lamp. In spring ${n.A} walked home, thin, in somebody else's ` +
      `clothes`, wrongText: (f, n) => `something came over the wall of ${n.T}'s house on four feet, and ${n.T} was dead before anyone had lit a lamp. Spring came, and ${n.A} did not`,
    priceText: (f, n) => (f.bad ? `people at ${n.P} hunted the beast that was taking their herds. ${f.hunter ? `It was ${n.a.his} ${f.tie || 'kin'} ${n.s(f.hunter)} who got a spear into it, and ` +
      `then saw what was round its neck` : 'They got a spear into it, and then saw what was round its neck'}` : `${n.A} was never full again. ${f.hunter ? `${n.a.his} ${f.tie ||
        'kin'} ${n.s(f.hunter)} woke one night and found ${n.a.him} standing by the bed, looking` : `${lead(n.a.he)} ate alone, with the door shut`}`) },

  seeBattle: { verb: 'Foretell', ground: 'ridge', lean: ['Tadoro', 'Qotiro'], ruler: true,
    from: (f, c) => { if (!/^(warBegun|warDeclared|siegeLaid|hostRaised|militiaRaised|raidFail|withhold)$/.test(f.verb)) return []; const p = f.fac && boss(c, f.fac); return p ? [{ p: p.id,
      about: null, reason: 'war', pull: .09, info: { foe: f.tfac } }] : []; },
    plain: .2, tell: n => `that ${n.a.he} would have to be there`, ask: () => `to see how it would end`,
    did: c => ({ wins: c.wr() < .5 }), wrong: c => ({ wins: true }),
    price: c => { const r = c.wr(), dies = c.w.info.bad ? r < .6 : r < .3, q = c.loves(c.a)[0]; return { say: { dies, heir: q ? q.id : undefined, tie: c.tie(c.a, q), bad: c.w.info.bad },
      fx: f => { if (dies) c.dies(c.a, 'wounds'); else c.mark(c.a.id, 'lame', { cause: f.id }); } }; },
    want: (f, n) => `nobody thought that it was over${f.foe ? ` between them and ${f.foe}` : ''}. ${n.A} wanted to know how it would go before anybody died of it`, no: (f,
      n) => `${n.A} asked three old soldiers. Each of them was sure`, yes: (f, n) => `${n.A} asked three old soldiers, and they all told ${n.a.him} not to, and ${n.a.he} did not`,
    didText: (f, n) => `it showed a wet field, and ${f.wins ? `${n.A}'s own banner standing in it` : 'a banner lying in it, and whose it was'}. It showed ${n.A} there too`, wrongText: (f,
      n) => `it showed a wet field, and ${n.A}'s own banner standing in it. It did not say which year`,
    priceText: (f, n) => `${n.A} had never meant to fight in person. When the day came ${n.a.his} feet took ${n.a.him} to the front. ${f.bad ? 'It was the wrong field. ' : ''}${f.dies ?
      `${lead(n.a.he)} was dead by noon${f.heir ? `, and ${n.a.his} ${f.tie || 'kin'} ${n.s(f.heir)} was told of it by somebody who thought it was a victory` : ''}` : `${lead(n.a.he)} was carried ` +
        `off it with a leg that never mended`}` },

  nextRuler: { verb: 'Foretell', ruler: true, lean: ['Qotiro', 'Tadoro'],
    from: (f, c) => { if (f.verb !== 'heirNamed') return []; const l = c.P(f.actor), h = c.P(f.target); return l && h && c.free(l) && l.id !== h.id && c.W.factions[l.faction] &&
      c.W.factions[l.faction].leader === l.id ? [{ p: l.id, about: h.id, reason: 'heir', pull: .05 }] : []; },
    plain: .3, tell: () => `that whoever was named would hear it too`, ask: () => `to be told who would sit there next`,
    did: c => { const z = c.at(c.a.place, q => q.faction === c.a.faction && q.id !== c.t.id && q.id !== c.a.id); c.w.info.named = z ? z.id : c.t.id; return { named: c.w.info.named };
      }, wrong: c => { const k = c.alive().find(q => q.place === c.a.place && !c.grown(q) && !q.captive && c.stranger(q, c.a)); c.w.info.named = k ? k.id : c.t.id; return { named: c.w.info.named,
        child: !!k }; },
    price: c => { const z = c.P(c.w.info.named), same = z.id === c.t.id, kid = !c.grown(z); return { say: { same, kid }, fx: f => { if (same) return; c.grudge(c.t, z, 5, f);
      if (!kid) { z.defiance = (z.defiance || 1) + .4; c.grudge(z, c.t, 4, f); } else c.sleep({ key: 'payBack', who: z.id, about: c.a.id, other: c.t.id, reason: 'named', pull: 0, cause: f.id,
        root: c.w.root }); } }; },
    want: (f, n) => `${n.A} had named ${n.T} to follow ${n.a.him}, and was not sure that it would be allowed to happen`, no: (f, n) => `${n.A} asked the council what they thought of ${n.T}. They ` +
      `thought very highly of ${n.t.him}, they said, looking at each other`, yes: (f, n) => `${n.A} asked the council what they thought of ${n.T}, and somebody told ${n.a.him} the truth, and it ` +
        `could be mended`,
    didText: (f, n) => (f.named === f.target ? `it said ${n.T}` : `it said a name, and the name was ${n.s(f.named)}`), wrongText: (f, n) => (f.child ? `it said a name, and the name was ` +
      `${n.s(f.named)}, who was a child, and was asleep at the time` : `it said ${n.T}, in a voice nobody liked`),
    priceText: (f, n) => (f.same ? `${n.T} had heard it too, a street away, and was not careful of anything after that` : f.kid ? `${n.s(f.named)} woke and told it to everyone at breakfast. ` +
      `${n.A} sent a guard to that house, and ${n.T} asked ${n.a.him} what the guard was for` : `${n.s(f.named)} had heard it too, a street away, and until then had never wanted it. Within the ` +
        `year ${n.ob ? n.s(f.named) : ''} was counting friends, and so was ${n.T}`) },

  stopAge: { verb: 'Still', ground: 'temple', strange: true, ruler: true, lean: ['Qotiro', 'Tadoro'],
    from: (f, c) => { if (f.verb !== 'heirNamed') return []; const l = c.P(f.actor), h = c.P(f.target); return l && h && c.free(l) && c.grown(h) && c.age(l) > c.PEOPLES[l.people].life * .6 ? [{
      p: l.id, about: h.id, reason: 'old', pull: .07 }] : []; },
    plain: 0, tell: n => `that ${n.T} would have to do the ageing for both of them`, ask: () => `to grow no older`,
    did: c => { c.a.born += 20; c.t.born -= 20; c.mark(c.t.id, 'aged'); return {}; }, wrong: c => { c.a.born += 20; c.t.born -= 20; c.mark(c.t.id, 'aged'); c.mark(c.a.id, 'cold'); return {};
      }, delay: () => 3,
    price: c => { const q = c.HELP.married(c.t) ? c.HELP.spouseOf(c.t) : c.t; return { say: { other: q.id, tie: q.id === c.t.id ? undefined : c.tie(c.t, q), bad: c.w.info.bad },
      fx: f => c.grudge(c.t, c.a, 6, f), follows: () => [c.right(q, c.a, 'aged', c.t, 2.8 + V(q, 'kin'))] }; },
    want: (f, n) => `${n.A} had named ${n.T} to follow ${n.a.him}, and then found that ${n.a.he} did not want to be followed`, no: () => '', yes: () => '', didText: (f,
      n) => `${n.A} went into the room on a stick and came out without it`, wrongText: (f, n) => `${n.A} went into the room on a stick and came out without it. ${lead(n.a.he)} gave the same three ` +
        `orders that day, and the next day, and nobody could ever get a fourth out of ${n.a.him}`,
    priceText: (f, n) => `${n.T} had gone grey by the third year, and could not manage the stairs${f.tie ? `. ${n.t.his} ${f.tie} ${n.o} asked ${n.A} how ${n.a.he} did it, and then looked from ` +
      `one of them to the other` : `. ${lead(n.t.he)} looked at ${n.A} across the council table, and began to work it out`}` },
};
