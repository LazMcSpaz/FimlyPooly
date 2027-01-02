/* workings_towns.js: workings a town needs, or the people who feel answerable for it: harvests, sickness, walls, rivers, homes. Rows as in workings_private.js. */
const { V, lead, num, one } = require('./magic_kit.js');
const boss = (c, place) => { const h = c.HELP.holderOf(place), p = h && c.HELP.leaderOf(h); return p && c.free(p) ? p : null; };
const near = (c, place) => c.at(place, q => !c.leaderish(q) && q.coin > c.DAY * 100);
module.exports = {
  sickField: { verb: 'Mend', quick: true,ruler: true, lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (!/^(sicknessCame|sicknessSpread)$/.test(f.verb) || !f.place) return []; const p = boss(c, f.place) || near(c, f.place); return p ? [{ p: p.id, about: null,
      reason: 'sick', pull: .4, info: { what: f.what, to: f.place } }] : []; },
    plain: .25, tell: () => `that the field would have nothing else to give for seven years`, ask: () => `to move the sickness out of the people and into a field`,
    did: c => { const s = ((c.EXT.worldEvents || {}).sickness || []).find(z => z.place === c.w.info.to); if (s) s.start = c.W.year - 5; return {}; }, wrong: c => { const s = ((c.EXT.worldEvents ||
      {}).sickness || []).find(z => z.place === c.w.info.to); if (s) s.start = c.W.year - 5; const d = c.poor(c.a); if (d) c.dies(d, 'bread from the wrong field'); return { dead: d ?
        d.id : undefined }; },
    price: c => { const q = c.at(c.w.info.to, x => x.id !== c.a.id && !c.leaderish(x)) || c.other(c.a); return { say: { target: q ? q.id : undefined }, fx: f => { if (q) { q.coin *= .35;
      c.grudge(q, c.a, 4, f);
      } }, follows: () => (q ? [c.right(q, c.a, 'field', null, 2.5 + V(q, 'fair'), { hit: c.w.info.to })] : []) }; },
    want: (f, n) => `${f.what || 'the sickness'} was in every third house, and ${n.A} wanted it out of the town`, no: (f, n) => `${n.A} had the sick moved into one street and the street closed. ` +
      `It was in the next street by morning`, yes: (f, n) => `${n.A} had the sick moved into one street and the street closed, and it burned itself out there`,
    didText: (f, n) => `people got up off their beds that evening. Outside the wall a field of grain went black from one end to the other, with a noise like rain`, wrongText: (f,
      n) => `people got up off their beds that evening, and a field outside the wall went black. So did half of the one beside it, and nobody noticed that in time${f.dead ?
        `. ${n.s(f.dead)} ate bread from it and was dead by the end of the week` : ''}`,
    priceText: (f, n) => (f.target ? `the field belonged to ${n.T}. Nothing would come up in it for seven years, and ${n.T} asked at every meeting who had chosen it` : `nothing would come up in ` +
      `that ` +
      `field for seven years, and the families who had lived from it moved away`) },

  mendWall: { verb: 'Mend', ground: 'stone', ruler: true, lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { const pn = f.verb === 'stormStruck' || f.verb === 'siegeFailed' || f.verb === 'quakeStruck' || f.verb === 'landmarkDamaged' ? f.place : null, pl = pn && c.W.places[pn],
      p = pl && boss(c, pn); return p && (pl.walls || 0) < 3 ? [{ p: p.id, about: null, reason: f.verb, pull: .1, info: { to: pn } }] : []; },
    plain: .25, tell: () => `that the stone would have to come from somewhere`, ask: f => `to raise the wall of ${f.to} again overnight`,
    did: c => { const pl = c.W.places[c.w.info.to]; pl.walls = Math.min(3, (pl.walls || 0) + 1); return {}; }, wrong: c => { const pl = c.W.places[c.w.info.to]; pl.walls = Math.min(3, (pl.walls ||
      0) + 1); pl.size = Math.round(pl.size * .85); return {}; },
    price: c => { const q = c.at(c.w.info.to, x => x.id !== c.a.id && !c.leaderish(x)) || c.other(c.a); return { say: { target: q ? q.id : undefined }, fx: f => { if (q) { q.coin *= .4;
      c.grudge(q, c.a, 4, f);
      } }, follows: () => (q ? [c.right(q, c.a, 'field', null, 2.3 + V(q, 'fair'), { hit: c.w.info.to, house: true })] : []) }; },
    want: f => `a cart could have been driven through the wall of ${f.to}, and it would take two summers to mend. There might not be two summers`, no: (f, n) => `${n.A} set everybody to carrying ` +
      `stone. They had raised it to the height of a child when the frost came`, yes: (f, n) => `${n.A} set everybody to carrying stone, and carried it ${n.a.self}, and it was done before the frost`,
    didText: (f, n) => `in the morning the wall of ${f.to} was whole, and there was still warmth in the stones`, wrongText: (f, n) => `in the morning the wall of ${f.to} was whole. The morning ` +
      `after, it was a foot higher, and the gate was narrower. It had closed the gate entirely before anyone could make it stop, and for a year they went in and out by ladder`,
    priceText: (f, n) => (f.target ? `${n.T} had gone to sleep that night in a stone house, and had woken in the open, in bed, with the roof on the grass beside ${n.t.him}` : `seven families had ` +
      `gone to sleep that night in stone houses, and had woken in the open`) },

  keepStore: { verb: 'Ward', ruler: true, lean: ['Qotiro', 'Roduro'],
    from: (f, c) => { if (!/^(famineEnd|rationing|goodHarvest|granaryOpened)$/.test(f.verb) || !f.fac) return []; const p = c.HELP.leaderOf(c.W.factions[f.fac]); return p && c.free(p) ? [{
      p: p.id, about: null, reason: f.verb, pull: .07 }] : []; },
    plain: .3, tell: () => `that grain which could not die could not be born either`, ask: () => `to keep the store from rotting`,
    did: c => { const h = c.fac(c.a); if (h) h.grain = (h.grain || 0) + h.size * .5; return {}; }, wrong: c => { const h = c.fac(c.a); if (h) h.grain = (h.grain || 0) * .4; return {}; },
    price: c => { const q = c.at(c.a.place, x => x.id !== c.a.id && !c.leaderish(x)); return { say: { target: q ? q.id : undefined, bad: c.w.info.bad }, fx: f => { c.blight(c.a.place, 1, .7);
      if (q) { q.coin *= .6; c.grudge(q, c.a, 3, f); } } }; },
    want: (f, n) => `${n.A} had counted the sacks more than once, and wanted to be able to stop counting`, no: (f, n) => `${n.A} had the granary raised on stones and the floor tarred. The damp ` +
      `came in by the roof`, yes: (f, n) => `${n.A} had the granary raised on stones and the floor tarred, and slept in it for a month to be certain`,
    didText: (f, n) => `the grain at ${n.P} did not rot, or smell, or draw a single grub, that year or the next`, wrongText: (f, n) => `they opened the granary at ${n.P} a week later, and it was ` +
      `full to the roof, and it was ash`,
    priceText: (f, n) => (f.bad ? `${f.target ? `${n.T} had put ${n.t.his} own sacks in with the rest, for safety` : 'Everyone had put their own sacks in with the rest, for safety'}. There was ` +
      `nothing to sow in spring` : `${f.target ? `${n.T} sowed from it in spring, the whole field` : 'They sowed from it in spring'}. None of it came up. ${f.target ? `When ${n.t.he} dug the seed ` +
        `out it was as fresh as the day it was cut` : ''}`) },

  turnRiver: { verb: 'Transform', ground: 'stone', ruler: true, lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { const pn = f.verb === 'badHarvest' ? f.place || (f.places || [])[0] : null, p = pn && (boss(c, pn) || near(c, pn)), o = p &&
      c.EXT.placeDist && c.HELP.liveTowns().filter(t => t.name !== pn && c.EXT.placeDist(pn, t.name) <= 1)[0]; return p && o ? [{ p: p.id, about: null, reason: 'dry', pull: .1, info: { to: pn,
        hit: o.name } }] : []; },
    plain: .15, tell: () => `that it was not new water, only the same water going somewhere else`, ask: f => `to turn the river toward the fields of ${f.to}`,
    did: c => { c.W.pw[c.w.info.to] = Math.min(1.2, (c.W.pw[c.w.info.to] || 1) + .3); c.blight(c.w.info.hit, 2, .5); return {}; }, wrong: c => { const d = c.at(c.w.info.to, q => q.id !== c.a.id &&
      !c.leaderish(q)); if (d) c.dies(d, 'the river'); c.blight(c.w.info.hit, 2, .5); return { dead: d ? d.id : undefined }; },
    price: c => { const z = c.resident(c.w.info.hit); return { say: { target: z ? z.id : undefined }, fx: f => { if (z) { z.coin *= .5; c.grudge(z, c.a, 4, f);
      } const a = c.HELP.holderOf(c.w.info.hit), b = c.fac(c.a); if (a && b && a !== b) c.L(a.name, b.name).griev = Math.min(10, c.L(a.name, b.name).griev + 4); },
      follows: () => (z && z.id !== c.a.id ? [c.right(z, c.a, 'fields', null, 2.6 + V(z, 'honour'), { hit: c.w.info.hit })] : []) }; },
    want: f => `the ground at ${f.to} had cracks in it that would take a hand, and the river went by a mile off`, no: (f, n) => `${n.A} got forty people to dig a channel. It ran for a week`,
      yes: (f, n) => `${n.A} got forty people to dig a channel, and it ran`,
    didText: f => `in the morning the river lay along the edge of the fields of ${f.to}, in a bed it seemed to have had for years`, wrongText: (f, n) => `the river came. It came down the main ` +
      `street of ${f.to}, and stayed there${f.dead ? `. ${n.s(f.dead)} had been asleep on the ground floor` : ''}`,
    priceText: (f, n) => `at ${f.hit} the mill wheel had stopped. ${f.target ? `${n.T} walked up the dry bed to see why, and it took ${n.t.him} two days, and then ${n.t.he} saw ` +
      `why` : 'They walked up the dry bed to see why'}` },

  moveHome: { verb: 'Move', strange: true, lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { if (!/^(flood|zoneNear)$/.test(f.verb) || !f.place) return []; const p = near(c, f.place); return p && c.loves(p).length ? [{ p: p.id, about: null, reason: f.verb,
      pull: .25, info: { old: f.place } }] : []; },
    plain: .25, tell: () => `that the dead would not come`, ask: () => `to have the whole house moved, overnight, to somewhere safe`,
    did: c => { const t = c.town(c.a); if (!t) return { to: c.a.place }; for (const q of c.loves(c.a).filter(q => q.place === c.a.place)) c.move(q, t.name, t.holder); c.move(c.a, t.name,
      t.holder); return { to: t.name }; },
    wrong: c => { const t = c.town(c.a); if (!t) return { to: c.a.place }; for (const q of c.loves(c.a).filter(q => q.place === c.a.place)) c.move(q, t.name, t.holder); c.move(c.a, t.name,
      t.holder); const o = c.at(t.name, q => q.id !== c.a.id && c.stranger(q, c.a)); c.w.info.owner = o ? o.id : undefined; return { to: t.name, owner: o ? o.id : undefined }; },
    price: c => { const g = [...c.a.parents, ...c.a.children].map(c.P).find(q => q && q.died), o = c.w.info.owner && c.P(c.w.info.owner); return { say: { grave: g ? g.id : undefined,
      tie: c.tie(c.a, g), owner: o ? o.id : undefined }, fx: f => { if (o) { c.pay(c.a, o, .3); c.grudge(o, c.a, 4, f); } c.mark(c.a.id, 'lostWay', { cause: f.id, until: c.W.year + 3 }); } }; },
    want: (f, n) => `${n.A} did not want to spend another winter in that place, and did not want to leave the house either. ${n.a.his} grandfather had built it`, no: (f,
      n) => `${n.A} tried to sell it. People came and looked at the walls, and at where the town stood, and went away`, yes: (f, n) => `${n.A} sold it for less than the doors were worth, and ` +
        `slept better than ${n.a.he} had expected to`,
    didText: (f, n) => `${n.A} went to bed at ${f.old} and got up at ${f.to}. ${one(n, ['Not a cup had been broken', 'The soup was still warm',
      'It had been put down a little crooked, and doors swung open by themselves from then on'])}`, wrongText: (f, n) => `${n.A} went to bed at ${f.old} and got up at ${f.to}, in the middle ` +
      `of ${f.owner ? `${n.s(f.owner)}'s` : 'somebody\'s'} standing grain`,
    priceText: (f, n) => `${f.owner ? `${n.s(f.owner)} wanted to be paid for the field, and was, and then wanted to be paid for the view. ` : ''}${f.grave ? `${n.A} went out to tend the grave of ` +
      `${n.a.his} ${f.tie ||
      'kin'} ${n.s(f.grave)}, as on every feast day, and stood there with the lamp in ${n.a.his} hand. The grave was still at ${f.old}` : `the graves were still at ${f.old}, and nobody was left ` +
        `there to tend them`}` },

  seeHarvest: { verb: 'Foretell', ground: 'ridge', lean: ['Horaro', 'Roduro'],
    from: (f, c) => { if (!/^(famineEnd|badHarvest|wildHungry)$/.test(f.verb)) return []; const h = f.fac && c.W.factions[f.fac], pn = f.place || (f.places || [])[0] || (h && h.places[0]),
      l = pn && boss(c, pn), p = pn && near(c, pn); return p && l && l.id !== p.id ? [{ p: p.id, about: l.id, reason: 'hunger', pull: .12 }] : []; },
    plain: .25, tell: () => `that the one who most needed to believe it would not`, ask: () => `to be shown the next bad year before it came`,
    did: () => ({}), wrong: () => ({}), delay: () => 1,
    price: c => { const d = c.young(c.a) || c.poor(c.a), dies = d && c.wr() < .5; return { say: { target: c.t.id, kid: d ? d.id : undefined, tie: c.tie(c.a, d), dies, bad: c.w.info.bad },
      fx: f => { c.blight(c.a.place, 1, .5); if (dies) c.dies(d, 'hunger'); c.grudge(c.a, c.t, 4, f); } }; },
    want: (f, n) => `${n.A} had buried people that year who need not have died if somebody had known in time. ${lead(n.a.he)} wanted to know in time`, no: (f,
      n) => `${n.A} kept a book of the weather. It was a good book, and it was wrong`, yes: (f, n) => `${n.A} kept a book of the weather, and by the fourth year people had begun to ask what was ` +
        `in it`,
    didText: (f, n) => `it showed the fields of ${n.P} under snow in the month of cutting. ${n.A} went to ${n.T} and told ${n.t.him} to fill the stores`, wrongText: (f,
      n) => `it showed the fields of ${n.P} under snow in the month of cutting, and ${n.A} went to ${n.T} and said that it would be that year. It was a good year, and ${n.T} sold the surplus`,
    priceText: (f, n) => `${f.bad ? 'the snow came the year after' : `${n.T} was courteous, and did not believe a word of it, and the snow came`}. ${f.dies ? `${n.a.his === 'her' ?
      'Her' : 'His'} ${f.tie || 'neighbour'} ${n.s(f.kid)} died of it in the spring` : `People at ${n.P} boiled their harness`}, and ${n.T} asked ${n.A} why ${n.a.he} had not made ${n.t.him} ` +
        `listen` },

  swapHarvest: { verb: 'Swap', ground: 'zone', secret: true, ruler: true, lean: ['Tadoro', 'Horaro'],
    from: (f, c) => { const pn = f.verb === 'badHarvest' ? f.place || (f.places || [])[0] : null, p = pn && boss(c, pn), o = p && c.HELP.liveTowns().find(t => t.holder &&
      t.holder !== p.faction && !(f.places || []).includes(t.name) && c.EXT.placeDist(pn, t.name) <= 2), l = o && boss(c, o.name); return l ? [{ p: p.id, about: l.id, reason: 'hunger', pull: .07,
      info: { to: pn, hit: o.name } }] : []; },
    plain: .2, tell: () => `that what was owed on a field went with the field`, ask: f => `to change the harvest of ${f.to} for the harvest of ${f.hit}`,
    did: c => { c.W.pw[c.w.info.to] = 1; c.blight(c.w.info.hit, 1, .5); return {}; }, wrong: c => { c.W.pw[c.w.info.to] = 1; c.blight(c.w.info.hit, 4, .6); return {}; },
    price: c => ({ say: { target: c.t.id, bad: c.w.info.bad }, fx: () => { const a = c.fac(c.a), b = c.fac(c.t); if (a && b) { const n = Math.round(a.coin * .3); a.coin -= n; b.coin += n;
      } }, follows: () => { const z = c.resident(c.w.info.hit); return z ? [c.right(z, c.a, 'fields', null, 2.5 + V(z, 'honour'), { hit: c.w.info.hit, secret: true })] : []; } }),
    want: (f, n) => `there was nothing in the fields of ${f.to}. Over at ${f.hit} it stood shoulder high, and ${n.A} could not stop thinking of it`, no: (f, n) => `${n.A} offered to buy grain ` +
      `from ${n.T}, who named a price, and smiled`, yes: (f, n) => `${n.A} offered to buy grain from ${n.T}, who sent it, and would not take the coin`,
    didText: f => `at ${f.hit} they went out with sickles and found dust. At ${f.to} it stood shoulder high, in soil that had been bare the night before`, wrongText: f => `at ${f.hit} they went ` +
      `out with sickles and found dust. It was the same the next year, and the next. Nobody had said how to make it stop`,
    priceText: (f, n) => `men came to ${n.A} for payment of what ${n.T} had borrowed, with ${n.T}'s seal on the paper, and when ${n.a.he} looked at it the name on it was ${n.a.his} own` },

  stillField: { verb: 'Still', ground: 'battlefield', strange: true, ruler: true, lean: ['Horaro', 'Qotiro'],
    from: (f, c) => { if (!/^(siegeFailed|warWeary|placeTaken)$/.test(f.verb)) return []; const pn = f.place || ((c.W.factions[f.fac] || {}).places || [])[0], p = pn && (near(c, pn));
      return p && V(p, 'mercy') > 1 ? [{ p: p.id, about: null, reason: 'war', pull: .12, info: { to: pn } }] : []; },
    plain: .1, tell: () => `that it would stop the healing as well as the hurting`, ask: f => `to still the ground before ${f.to}, so that nobody on it could strike a blow`,
    did: c => { const pl = c.W.places[c.w.info.to]; pl.dreadUntil = c.W.year + 10; return {}; }, wrong: c => { const pl = c.W.places[c.w.info.to]; pl.dreadUntil = c.W.year + 10; c.blight(pl.name,
      3, .5); return {}; },
    price: c => { const q = c.at(c.w.info.to, x => x.id !== c.a.id && !c.leaderish(x)), k = q && c.loves(q)[0]; return { say: { target: q ? q.id : undefined, kid: k ? k.id : undefined, tie: q ?
      c.tie(q, k) : undefined, bad: c.w.info.bad }, fx: f => { if (q) { c.mark(q.id, 'held', { cause: f.id }); q.away = true; c.w.info.lay = q.id; if (k) c.grudge(k, c.a, 4, f); } },
      follows: () => (k ? [c.right(k, c.a, 'held', q, 2.6 + V(k, 'kin'))] : []) }; },
    want: f => `people at ${f.to} had begun to plan their weddings around the fighting`, no: (f, n) => `${n.A} walked out between the two sides with a white cloth, and was sent home by both`,
      yes: (f, n) => `${n.A} walked out between the two sides with a white cloth, and they were all so tired that it worked`,
    didText: f => `the next time they met outside ${f.to}, a thousand arms went up and stayed up. After an hour people began to feel foolish`, wrongText: f => `the next time they met outside ` +
      `${f.to}, a thousand arms went up and stayed up. It was the same for anyone who went out there afterwards with a spade`,
    priceText: (f, n) => (f.target ? `${n.T} had been lying out there with a spear in ${n.t.him} when it was done. ${lead(n.t.he)} could not die of it, and could not mend, and could not be ` +
      `moved${f.kid ? `. ${n.t.his} ${f.tie || 'kin'} ${n.s(f.kid)} took out water every day` : ''}` : 'the wounded who had been lying out there could not die, and could not mend') },
};
