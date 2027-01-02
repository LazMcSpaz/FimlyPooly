/* wants_wonder.js: what people do about a wonder (goals_wonders.js): go looking for the cause, raise a shrine to it, or leave. Read by wants_data.js. Nobody ever finds out. */
const wonder = {
  from: (f, c) => { if (f.verb !== 'wonderCame') return []; const ps = c.alive().filter(p => c.free(p) && c.grown(p) && !c.leaderish(p) && p.place === f.place), a = ps[Math.floor(c.wr() * ps.length)];
    return a ? [{ p: a.id, about: null, reason: 'why', pull: 2, info: { key: f.key, at0: f.place } }] : []; },  over: (a, t, w, c) => (c.EXT.wonderAt(w.info.at0, w.info.key) ? null : 'Over'),
  ways: [
    { id: 'Seek', can: () => true, score: c => .9 * c.V(c.a, 'order'), plan: c => { const t = c.town(c.a); return { say: { to: t ? t.name : undefined } }; }, chance: () => .35, onOk: () => ({
      people: undefined }) },
    { id: 'Shrine', can: () => true, score: c => .9 * c.V(c.a, 'piety'), plan: () => ({}), chance: () => .7, onOk: c => { c.a.rep[c.a.faction] = Math.min(10, (c.a.rep[c.a.faction] || 0) + 3);
      return {}; } },    { id: 'Show', can: () => true, score: c => 1.5 - .9 * c.V(c.a, 'piety'), plan: () => ({}), chance: () => .7, onOk: c => { c.a.coin += c.DAY * 60; return {}; } },
    { id: 'Leave',can: c => !!c.town(c.a), score: c => .55 * c.V(c.a, 'mercy'), plan: c => { const t = c.town(c.a); return t && { t, say: { to: t.name } }; }, chance: () => .8,
      onOk: (c, f, p) => { for (const k of c.small(c.a)) c.move(k, p.t.name, p.t.holder); c.move(c.a, p.t.name, p.t.holder); return {}; } },
  ],
  giveUp: c => .3 * c.w.failed.length,
};
module.exports = { wonder };
