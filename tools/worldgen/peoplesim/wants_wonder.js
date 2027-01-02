/* wants_wonder.js: what people do about a wonder (goals_wonders.js). It starts with somebody it means something to (wonders_people.js). They try the thing that would occur to them, then go and ask,
   or raise a shrine to it, or leave. Read by wants_data.js. Nobody ever finds out. */
const PEOPLE = require('./wonders_people.js'), kit = require('./magic_kit.js');
/* somebody in the town whom this one touches, and the other person in it */
function touched(f, c) {
  const need = PEOPLE[f.key].needs, k = kit(c), here = c.alive().filter(p => k.ok(p) && !c.leaderish(p) && p.place === f.place), pick = l => l[Math.floor(c.wr() * l.length)];
  if (need === 'old') { for (const o of c.alive().filter(p => p.place === f.place && c.free(p)).sort((a, b) => a.born - b.born).slice(0,
    12)) { const p = k.loves(o).find(q => q.place === f.place && c.grown(q) && !c.leaderish(q)); if (p) return { p, o }; } return null; }
  const all = here.map(p => ({ p, o: need === 'spouse' ? (c.HELP.married(p) ? c.HELP.spouseOf(p) : null) : need === 'child' ? c.small(p).find(q => c.age(q) > 3) : need === 'work' ? p
    : [p.spouse, ...p.children, ...p.parents].map(c.P).filter(q => q && q.died && c.W.year - q.died < 20).sort((x, y) => y.died - x.died)[0] })).filter(z => z.o && (need !== 'spouse' ||
      z.o.place === f.place));
  return pick(all) || null; }
const wonder = {
  from: (f, c) => { if (f.verb !== 'wonderCame') return []; const z = touched(f, c); if (!z) return []; const same = z.o === z.p;
    return [{ p: z.p.id, about: null, other: same ? undefined : z.o.id, reason: 'why', pull: 9, info: { key: f.key, at0: f.place, other: same ? undefined : z.o.id, ago: z.o.died ?
      c.W.year - z.o.died : undefined } }]; },
  starts: (w, c) => { const o = c.EXT.wonderAt(w.info.at0, w.info.key); if (o) o.story = { want: w.id, root: w.root, who: w.who, other: w.info.other }; }, /* so that its end can be told to them */
     hushOver: true, /* how it stopped is told already */
  over: (a, t, w, c) => (c.EXT.wonderAt(w.info.at0, w.info.key) ? null : 'Over'),
  ways: [
    { id: 'Own', can: () => true, score: () => 2, plan: () => ({}), chance: () => 0 },
    { id: 'Seek', can: () => true, score: c => .9 * c.V(c.a, 'order'), plan: c => { const t = c.town(c.a); return { say: { to: t ? t.name : undefined } }; }, chance: () => .5 },
    { id: 'Shrine', can: () => true, score: c => .9 * c.V(c.a, 'piety'), plan: () => ({}), chance: () => .7, onOk: c => { c.a.rep[c.a.faction] = Math.min(10, (c.a.rep[c.a.faction] || 0) + 3);
      return {}; } },
    { id: 'Leave', can: c => c.w.failed.length > 1 && !!c.town(c.a), score: c => .6 * c.V(c.a, 'mercy'), plan: c => { const t = c.town(c.a); return t && { t, say: { to: t.name } };
      }, chance: () => .8,
      onOk: (c, f, p) => { for (const k of c.small(c.a)) c.move(k, p.t.name, p.t.holder); c.move(c.a, p.t.name, p.t.holder); return {}; } },
  ],  more: (c, f) => f.way === 'Own',
  giveUp: c => .22 * (c.w.failed.length - 1),
};
module.exports = { wonder };
