/* workings_rivals.js: workings people pay for against somebody else. Rows as in workings_private.js. Done in secret: `known` is the chance the other side learns who paid. */
const { V, lead, num, one } = require('./magic_kit.js');
module.exports = {
  /* ---- Blight ---- */
  killFields: { verb: 'Blight', ground: 'zone', secret: true, lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { if (!/^(raid|cattleRaid|townSacked|withhold|objectTaken)$/.test(f.verb) || !f.tfac) return []; const v = f.tfac, them = f.fac, ps = c.alive().filter(q => c.free(q) && c.grown(q)
      && q.faction === v && q.coin > c.DAY * 150); const to = c.townsOf(them)[0], foe = c.W.factions[them]; if (!ps.length || !to || !foe || !foe.leader) return [];
        const p = ps[Math.floor(c.wr() * ps.length)];
      return p.place && p.place !== to ? [{ p: p.id, about: foe.leader, reason: f.verb, pull: .05, info: { to, foe: them } }] : []; },
    plain: .1, tell: () => `that one of the payer's own fields would die with them`,
    did: c => { c.EXT.blight(c.w.info.to, 2, .5, c.w.last); return { to: c.w.info.to }; }, wrong: c => { const o = c.townNear(c.w.info.to, c.w.info.foe); c.EXT.blight((o || {
      name: c.w.info.to }).name, 2, .5, c.w.last); c.w.info.hit = o ? o.name : c.w.info.to; return { to: c.w.info.to, hit: c.w.info.hit,
      hitFac: o && o.holder }; },
    price: c => { const q = c.kin(c.a).find(k => k.place === c.a.place) || c.poor(c.a), hit = c.w.info.hit || c.w.info.to; return { say: { target: q ? q.id : undefined, hit }, fx: f => {
      c.EXT.blight(c.a.place, 1, .8, f.id); if (q) { q.coin *= .5; c.grudge(q, c.a, 3, f); } },
      follows: () => { const z = c.resident(hit); return z ? [c.right(z, c.a, 'fields', null, 2.5 + V(z, 'honour'), { hit, secret: true })] : []; } }; },
    ask: (f, n) => `to kill the fields at ${f.to}`,
    want: (f, n) => `${n.A} wanted the people of ${f.to} to find out what an empty table was like`,
    no: (f, n) => one(n, [`riders went to ${f.to} to ask for the worth of it back. They were given a meal, and nothing else`, `${n.A} asked for men to ride there and burn the barns, and was told ` +
      `it was not worth a war`]), yes: (f, n) => `riders went to ${f.to} to ask for the worth of it back, and to everyone's surprise came home with it`,
    didText: (f, n) => `the seed came up at ${f.to} that spring and was dead in a week. They sowed again, and it was dead again`,
    wrongText: (f, n) => `it got into the river. The fields that died were at ${f.hit}, where nobody had done anything to ${n.A}`,
    priceText: (f, n) => `one field died at ${n.P} too, on the same night. ${f.target ? `It belonged to ${n.T}, and it was all that ${n.t.he} owned` : 'Nobody there had been told it might'}` },

  sourName: { verb: 'Blight', secret: true, lean: ['Tadoro', 'Roduro'],
    from: (f, c) => { const d = f.verb === 'clearDebtSeized' ? [f.actor, f.target] : f.verb === 'craftOutdone' ? [f.target, f.actor] : f.verb === 'beBestLost' ? [f.actor,
      f.target] : f.verb === 'inventStolen' ? [f.actor, f.other] : null; if (!d) return [];
      const p = c.P(d[0]), t = c.P(d[1]); return c.free(p) && t && !t.died && p.id !== t.id ? [{ p: p.id, about: t.id, reason: /^clear/.test(f.verb) ? 'house' : 'work', pull: .2 }] : []; },
    plain: .1, tell: () => `that the payer's own trade would go the same way for as long`,
    did: c => { c.mark(c.t.id, 'soured', { until: c.W.year + 7 }); return {}; }, wrong: c => { const k = c.kin(c.t).find(q => c.HELP.married(q) && q.id !== c.t.id); c.mark(c.t.id, 'soured',
      { until: c.W.year + 7 }); if (k) c.mark(k.id, 'soured', { until: c.W.year + 7 });
      return { kinHit: k && k.id }; },
    price: c => ({ say: { target: c.t.id }, fx: () => c.mark(c.a.id, 'soured', { until: c.W.year + 7 }), follows: () => [c.right(c.t, c.a, 'soured', c.t, 2.4 + V(c.t, 'honour'), { secret: true })] }),
    ask: (f, n) => `to see that nobody could ever do well by trading with ${n.T}`,
    want: (f, n) => (f.reason === 'house' ? `${n.A} passed ${n.a.his} old door every day, with ${n.T}'s lamp in the window. ${lead(n.a.he)} wanted ${n.T} to know what it was to have nobody's ` +
      `trust` : `${n.A} wanted ${n.T}'s name to be worth nothing`),
    no: (f, n) => `${n.A} told everyone who would listen what kind of person ${n.T} was. They went on buying from ${n.T}`, yes: (f, n) => `${n.A} told everyone who would listen what kind of ` +
      `person ${n.T} was, and it turned out that several of them had been waiting for somebody to say it`,
    didText: (f, n) => `after that no bargain ${n.T} put a hand to would hold. Carts lost their wheels, buyers fell ill on the road, and sound coin rang false when it was counted`,
    wrongText: (f, n) => `no bargain of ${n.T}'s would hold after that${f.kinHit ? `, and none of ${n.s(f.kinHit)}'s either, who had only been born into the same house` : ''}`,
    priceText: (f, n) => `${n.A}'s own trade went the same way. ${lead(n.a.he)} sat in an empty shop and watched ${n.T}'s empty shop across the street` },

  takeSleep: { verb: 'Blight', secret: true, lean: ['Roduro', 'Tadoro'],
    from: (f, c) => { const d = f.verb === 'killOpen' ? [c.near(f.target, f.place), f.actor] : f.verb === 'clearDebtRunOk' ? [f.target, f.actor] : f.verb === 'revealed' ?
      [c.near((c.W.facts[f.about] || {}).target, null), f.target] : f.verb === 'bloodPriceRefused'
      ? [f.target, f.actor] : null; if (!d || !d[0] || !d[1]) return []; const p = c.P(d[0]), t = c.P(d[1]); return c.free(p) && c.grown(p) && t && !t.died && t.id !== p.id && !c.HELP.family(p,
        t) ? [{ p: p.id, about: t.id,
        reason: f.verb === 'clearDebtRunOk' ? 'owed' : 'killed', pull: .25 }] : []; },
    plain: .15, tell: () => `that whoever worked it would lie awake as well`,
    did: c => { c.mark(c.t.id, 'sleepless', { until: c.W.year + 1 }); const n = Math.round(Math.min(c.t.coin * .5, c.DAY * 800) / 10) * 10; c.t.coin -= n; c.a.coin += n; c.L(c.a.id,
      c.t.id).griev = 0; return { amount: n }; },
    wrong: c => { c.mark(c.t.id, 'sleepless'); return {}; },
    price: c => { const m = c.P(c.w.info.mage) || c.a, bad = c.w.info.bad; return bad ? { say: { target: c.t.id, saw: true }, fx: f => c.grudge(c.t, c.a, 6, f), follows: () => [c.right(c.t, c.a,
      'sleepless', c.t, 3 + V(c.t, 'honour'))] }
      : { say: { target: m.id }, fx: f => { c.mark(m.id, 'sleepless', { cause: f.id }); if (m.id !== c.a.id) c.grudge(m, c.a, 2, f); }, follows: () => (m.id === c.a.id ? [] : [c.right(m, c.a,
        'sleepless', m, 2.6 + V(m, 'fair'))]) }; },
    ask: (f, n) => `to take ${n.T}'s sleep away`,
    want: (f, n) => (f.reason === 'owed' ? `${n.A} thought of ${n.T} asleep in a new bed in a new town, and wanted ${n.t.him} not to have another night's rest until it was paid` : `${n.T} walked ` +
      `about ${n.P} as if nothing had happened. ${n.A} wanted ${n.t.him} not to have another night's rest until ${n.t.he} owned to it`),
    no: (f, n) => `${n.A} went to the elders, who said it was a matter for the families`, yes: (f, n) => `${n.A} went to the elders, and for once they sent for ${n.T} and made ${n.t.him} pay`,
    didText: (f, n) => `${n.T} stopped sleeping. In the fifth week ${n.t.he} came to ${n.A}'s door in the rain, and knelt, and put down ${num(f.amount)} coin`,
    wrongText: (f, n) => `${n.T} stopped sleeping, and in those long nights saw, quite clearly, a hand counting out coin to the mage. It was ${n.A}'s`,
    priceText: (f, n) => (f.saw ? `${n.T} told everyone at ${n.P} what ${n.A} had paid for` : f.target === f.actor ? `${n.A} lay awake too, and went on doing so` : `${n.T}, who had worked it, lay ` +
      `awake too, and nobody knelt at ${n.t.his} door`) },

  /* ---- Reveal ---- */
  stainGuilty: { verb: 'Reveal', ground: 'battlefield', lean: ['Roduro', 'Qotiro'],
    from: (f, c) => { if (f.verb !== 'killHidden' || f.revealed || f.quiet) return []; const p = c.P(c.near(f.target, f.place)); return p && p.id !== f.actor ? [{ p: p.id, about: null,
      other: f.target, reason: 'who', pull: .22, info: { deedFact: f.id } }] : []; },
    plain: .12, tell: () => `that it would not stop at the one they were looking for`,
    did: c => { const d = c.W.facts[c.w.info.deedFact], k = c.P(d.actor); if (d.revealed || !k || k.died || !c.free(k)) return { none: true }; c.mark(k.id, 'blackHands'); c.reveal(d, c.a);
      return { killer: k.id }; },
    wrong: c => { const d = c.W.facts[c.w.info.deedFact], h = (d.helpers || []).map(c.P).find(q => q && !q.died), z = h || c.poor(c.a); if (z) c.mark(z.id, 'blackHands'); return { killer: z &&
      z.id, hired: !!h, payer: h ? d.actor : undefined }; },
    price: c => { const s = c.secret(x => x.id !== c.w.info.deedFact && c.P(x.actor) && c.P(x.actor).place === c.a.place); return s ? { say: { target: s.actor, other: s.target, deed: s.verb },
      fx: () => c.reveal(s, c.a) } : { say: { target: undefined, deed: 'own' },
      fx: () => c.mark(c.a.id, 'secretless') }; },
    ask: () => `to put a mark on whoever had done it`,
    want: (f, n) => `nobody at ${n.P} would say who had killed ${n.o}. ${n.A} wanted to know`,
    no: (f, n) => one(n, [`${n.A} asked at every door, and people looked at their feet`, `${n.A} sat by the grave for nine nights, to see who came. Nobody came`,
      `${n.A} was told three different names by three different people`]), yes: (f, n) => `${n.A} asked at every door, and at the last one an old woman told ${n.a.him}. There was never any proof`,
    didText: (f, n) => (f.none ? `everyone at ${n.P} was called to the grave, and nobody's hands changed. Whoever it was had not come, or was past coming` : `everyone at ${n.P} was called to the ` +
      `grave of ${n.o}. The hands of ${n.s(f.killer)} turned black to the wrist, and would not wash`),
    wrongText: (f, n) => (f.hired ? `the hands that turned black belonged to ${n.s(f.killer)}, who had been paid to do it. The one who had done the paying stood beside ${n.a.him} and shook ` +
      `${n.a.his} ` +
      `head` : f.killer ? `the hands of ${n.s(f.killer)} turned black to the wrist. ${lead(n.s(f.killer))} had never touched ${n.o}` : `the mark fell on nobody, and everybody went home looking at ` +
        `their hands`),
    priceText: (f, n) => ({ killHidden: `it did not stop there. ${n.T} began to speak, and could not stop until ${n.t.he} had told them how ${n.o} died`, theft: `it did not stop there. ${n.T} ` +
      `began to speak, and could not stop until ${n.t.he} had told them about robbing ${n.o}`,
      secretAffairBegan: `it did not stop there. ${n.T} began to speak, and could not stop until everyone knew about ${n.o}`, own: `it did not stop there. ${n.A} began to speak, and could not ` +
        `stop until ${n.a.he} had told them what ${n.a.he} had said to ${n.o} the last time they met` }[f.deed]) },
};
