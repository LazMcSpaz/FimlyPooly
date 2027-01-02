/* contracts_data.js: the four kinds of work one house hires the mages' guild to do against another, as rows: what each does, how it goes wrong, and who pays besides the one who hired them.
   did, wrong, price change the world and return the fields their sentences need. Read by goals_contracts.js; sentences by words_more.js. */
module.exports = {
  curse: { ground: 'zone',
    did: c => { c.EXT.blight(c.theirs, 2, .55, c.f); return { to: c.theirs }; }, wrong: c => { c.EXT.blight(c.ours, 2, .55, c.f); return { to: c.ours }; },
    price: c => { const q = c.one(c.ours); if (q) q.coin *= .5; return q && { target: q.id }; },
    didText: f => [`The seed that went into the ground at ${f.to} that spring was dead within the week.`, `The fields of ${f.to} came up grey, and crumbled when they were touched.`,
      `At ${f.to} the grain stood until the day before the cutting, and lay down all at once.`][f.v], wrongText: (f, h) => `The curse that ${f.fac} had paid for came down on ${f.to}, which was ` +
        `their own.`,
    priceText: (f, h) => [`One field at ${f.place} died for it as well. It belonged to ${h.s(f.target)}, and it was all that there was.`, `It had to be fed first, and it was fed with the one good ` +
      `field of ${h.s(f.target)}, who was not asked.`, `The same night a field at ${f.place} died, and ${h.s(f.target)}, who had lived from it, went to work for other people.`][f.v] },
  ward: { ground: 'chamber',
    did: c => { c.W.places[c.ours].dreadUntil = c.W.year + 10; return { to: c.ours }; }, wrong: c => { c.W.places[c.ours].dreadUntil = c.W.year + 10; const q = c.one(c.ours, p => c.cross(p));
      if (q) c.EXT.mark(q.id, 'rooted', { cause: c.f, until: c.W.year + 10 }); return { to: c.ours, target: q ? q.id : undefined }; },
    price: c => { const q = c.one(c.ours); if (q) c.EXT.mark(q.id, 'rooted', { cause: c.f, until: c.W.year + 10 }); return q && { target: q.id }; },
    didText: f => `After that nobody who meant harm could come within a mile of ${f.to}.`, wrongText: (f, h) => `After that nobody who meant harm could pass the gate of ${f.to}, in either ` +
      `direction${f.target ? `. ${h.s(f.target)}, who had a quarrel with the council, was inside it` : ''}.`,
    priceText: (f, h) => [`Somebody had to live at the edge of it for as long as it stood. The lot fell on ${h.s(f.target)}.`, `It needed a keeper who would never step over it. ${h.s(f.target)} ` +
      `had been promised that it was only for a year.`, `${h.s(f.target)} was given a hut at the edge of it, and a bell, and was not allowed to leave either.`][f.v] },
  truth: { ground: 'ridge',
    did: c => { const s = c.secret(p => p.faction === c.b.name); if (s) { c.reveal(s, c.mage); c.W.facts[c.W.facts.length - 1].quiet = true; } return s ? { target: s.actor, other: s.target,
      deed: s.verb } : { none: true }; },
    wrong: c => { const s = c.secret(p => p.faction === c.a.name); if (s) { c.reveal(s, c.mage); c.W.facts[c.W.facts.length - 1].quiet = true; } return s ? { target: s.actor, other: s.target,
      deed: s.verb, own: true } : { none: true }; },
    price: c => { if (c.mage.died) return null; c.EXT.mark(c.mage.id, 'secretless', { cause: c.f }); return { target: c.mage.id }; },
    didText: (f, h) => (f.none ? `The mage listened at the doors of ${f.tfac} for a season, and there was nothing there to hear.` : `The mage brought it out into the daylight that ` +
      `${h.s(f.target)} had ${f.deed === 'theft' ? 'robbed' : f.deed === 'killHidden' ? 'killed' : 'loved'} ${h.s(f.other)}.`),
    wrongText: (f, h) => (f.none ? `The mage listened for a season, and heard a great deal about ${f.fac}, who were paying for it.` : `What came out was about the wrong house. ${h.s(f.target)}, ` +
      `who belonged to ${f.fac}, had ${f.deed === 'theft' ? 'robbed' : f.deed === 'killHidden' ? 'killed' : 'loved'} ${h.s(f.other)}.`),
    priceText: (f, h) => [`${h.s(f.target)}, who had done the listening, could not keep a secret afterwards, and was asked to fewer tables.`, `${h.s(f.target)}, who had done the listening, could ` +
      `not stop, and heard what was said in every room for a mile.`, `After that ${h.s(f.target)}, who had done the listening, answered questions before they were asked. It cost some ` +
        `friendships.`][f.v] },
  haunt: { ground: 'battlefield',
    did: c => { const l = c.HELP.leaderOf(c.b); if (!l) return null; c.EXT.mark(l.id, 'sleepless', { cause: c.f, until: c.W.year + 3 }); return { target: l.id }; }, wrong: c => {
      const l = c.HELP.leaderOf(c.a); if (!l) return null; c.EXT.mark(l.id, 'sleepless', { cause: c.f, until: c.W.year + 3 }); return { target: l.id }; },
    price: c => { if (c.mage.died) return null; c.EXT.mark(c.mage.id, 'sleepless', { cause: c.f, until: c.W.year + 3 }); return { target: c.mage.id }; },
    didText: (f, h) => [`Something walked up and down every night for three years outside the door of ${h.s(f.target)}.`, `For three years ${h.s(f.target)} could not shut an eye without being ` +
      `called by name.`, `For three years there was a cold place in the bed beside ${h.s(f.target)}, and the shape of somebody in it.`][f.v], wrongText: (f, h) => `Something walked up and down ` +
        `every night for three years outside the door of ${h.s(f.target)}, who had paid for it.`,
    priceText: (f, h) => [`${h.s(f.target)}, who had sent it, could hear it too, from any distance.`, `It came home to ${h.s(f.target)}, who had sent it, at dawn, and wanted to be let in.`,
      `${h.s(f.target)}, who had sent it, did not sleep through a night in those years either.`][f.v] },
};
