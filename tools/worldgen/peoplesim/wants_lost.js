/* wants_lost.js: getting back what was taken, and keeping someone alive. Read by wants_data.js.
   The first is small and close: one person, one outlaw, one thing. The second is a race: every failure leaves less time. */
const { rel } = require('./wants_build.js');

/* ---- something stolen ---- */
/* what was taken, only things this person could have had, and why it can't be let go */
function taken(p, c) {
  const kid = p.children.map(c.P).find(k => k && !k.died && c.grown(k) && !c.HELP.married(k) && k.place === p.place), dead = p.parents.map(c.P).find(q => q && q.died && c.W.year - q.died < 40);
  const small = p.children.map(c.P).filter(k => k && !k.died && !c.grown(k)).sort((x, y) => y.born - x.born); /* the youngest first */
  const list = [kid && { thing: 'dowry', other: kid.id }, dead && { thing: 'keepsake', other: dead.id }, small.length && { thing: 'seed', other: small[0].id }, { thing: 'team' }].filter(Boolean);
  return list[Math.floor(c.wr() * list.length)];
}
const getBack = {
  from: (f, c) => { if (!/^(banditRaid|menaceRaid)$/.test(f.verb) || !f.place || f.ok === false) return [];
    const thief = c.P(f.actor); if (!thief || thief.died) return []; const ps = c.alive().filter(p => c.free(p) && c.grown(p) && p.place === f.place && !c.leaderish(p) && p.id !== thief.id
      && !c.close(p, thief.id) && p.spouse !== thief.id);
    if (!ps.length) return []; const p = ps[Math.floor(c.wr() * ps.length)], t = taken(p, c); return [{ p: p.id, about: thief.id, other: t.other || null, reason: 'stolen',
      info: { thing: t.thing, rel: t.other ? rel(p, c.P(t.other)) : undefined }, pull: .045 }]; },
  ready: (a, t) => !!t && !t.died, over: (a, t) => (!t || t.died ? 'Hanged' : null),
  ways: [
    { id: 'House', can: c => { const l = c.HELP.leaderOf(c.fac(c.a)); return !!l && l.id !== c.a.id; }, score: c => .75 * c.V(c.a, 'order'),
      plan: c => ({ say: { other: c.HELP.leaderOf(c.fac(c.a)).id } }), chance: c => .05 + .18 * c.V(c.HELP.leaderOf(c.fac(c.a)), 'fair'),
      onOk: (c, f) => { c.grudge(c.t, c.a, 2, f); return {}; } },
    { id: 'Track', can: () => true, score: c => .6 * c.V(c.a, 'honour') + c.w.failed.length * .1, plan: () => ({}), chance: () => .35, onOk: (c, f) => { c.grudge(c.t, c.a, 4,
      f); return {}; }, onNo: (c, f) => { c.grudge(c.a, c.t, 3, f); } },
    { id: 'Ransom', can: c => c.a.coin > c.DAY * 80, score: c => .6 * c.V(c.a, 'kin'), lack: true, plan: c => ({ n: c.DAY * (20 + Math.floor(c.wr() * 40)) }), chance: c => .12 + .2 * c.V(c.t, 'fair'),
      onOk: (c, f, p) => { c.a.coin -= p.n; c.t.coin += p.n; return { amount: Math.round(p.n / 10) * 10 }; }, onNo: (c, f,
        p) => { c.a.coin -= p.n; c.t.coin += p.n; return { amount: Math.round(p.n / 10) * 10 }; } },
    { id: 'Ask', can: () => true, score: c => .55 * c.V(c.a, 'mercy'), plan: () => ({}), chance: c => .05 + .25 * c.V(c.t, 'mercy'), onOk: (c, f) => { c.calm(c.a, c.t); return {}; } },
    { id: 'Join', can: c => c.w.failed.length > 1 && c.V(c.a, 'order') < 1.25 && !c.small(c.a, { id: c.a.spouse }).length, score: c => 1.35 - .6 * c.V(c.a, 'order'), plan: () => ({}),
      chance: () => .7,
      onOk: c => { c.calm(c.a, c.t); const r = c.a.rep || {}; r[c.a.faction] = Math.max(-10, (r[c.a.faction] || 0) - 4); return {}; } },
  ],
  giveUp: c => .3 * c.w.failed.length,
};

/* ---- keeping someone alive ---- */
const saveThem = {
  from: (f, c) => { if (!/^(sicknessCame|sicknessSpread)$/.test(f.verb) || !f.place) return []; const out = [];
    for (const s of c.alive().filter(p => c.free(p) && p.place === f.place && !c.leaderish(p))) { const q = [s.spouse, ...s.parents, ...s.children].map(c.P).find(q => c.free(q)
      && c.grown(q) && q.place === s.place);
      if (q) out.push({ p: q.id, about: s.id, reason: 'sick', info: { rel: rel(q, s), what: f.what }, pull: .05 * c.V(q, 'kin') }); }
    return out; },
  ready: (a, t) => !!t && !t.died, over: (a, t) => (!t || t.died ? 'Lost' : null), quick: true,
  ways: [
    { id: 'Healer', can: () => true, score: c => .8 * c.V(c.a, 'order'), plan: () => ({}), chance: () => .2 },
    { id: 'Mage', can: c => c.a.coin > c.DAY * 120 && c.alive().some(m => c.hasMagic(m) && c.free(m) && m.id !== c.a.id), score: c => .6 * c.V(c.a, 'outsiders') + c.w.failed.length * .15, lack: true,
      plan: c => { const ms = c.alive().filter(m => c.hasMagic(m) && c.free(m) && m.id !== c.a.id && m.id !== c.t.id), m = ms.find(m => m.place === c.a.place)
        || ms[Math.floor(c.wr() * ms.length)]; return m && { m, n: c.DAY * 60, say: { other: m.id, to: m.place, amount: Math.round(c.DAY * 6) * 10 } }; },
      chance: () => .42, onOk: (c, f, p) => { c.a.coin -= p.n; p.m.coin += p.n; return {}; }, onNo: (c, f, p) => { c.a.coin -= p.n; p.m.coin += p.n; c.grudge(c.a, p.m, 3, f); } },
    { id: 'Shrine', can: () => true, score: c => .65 * c.V(c.a, 'piety'), plan: () => ({}), chance: () => .2 },
    { id: 'Herb', can: () => true, score: c => .55 * c.V(c.a, 'honour') + c.w.failed.length * .1, plan: () => ({}), chance: () => .3 },
    { id: 'Carry', can: c => !!c.shelter(c.a), score: c => .5 * c.V(c.a, 'kin'), plan: c => { const q = c.shelter(c.a); return q && { q, say: { other: q.id, to: q.place } }; }, chance: () => .4,
      onOk: (c, f, p) => { if (!c.leaderish(c.a)) c.move(c.a, p.q.place, p.q.faction); c.move(c.t, p.q.place, p.q.faction); return {}; } },
  ],
  fate: c => { if (!c.w.failed.length || c.wr() > .2 + .18 * c.w.failed.length) return null; /* the sickness doesn't wait */
    return { id: 'TooLate', say: { what: c.w.info.what, rel: c.w.info.rel, tries: c.w.failed.length, blamed: c.w.failed.includes('Mage') }, fx: () => { c.t.diedOf = c.w.info.what; c.kill(c.t); } }; },
  giveUp: () => 0, onGiveUp: (c, f) => { f.mended = true; },
};
module.exports = { getBack, saveThem };
