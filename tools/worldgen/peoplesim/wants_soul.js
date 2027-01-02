/* wants_soul.js: letting somebody go who was put into a magical thing or place and never agreed to it. Read by wants_data.js.
   It starts when it was done to them, if they have family who mind, or when whoever keeps the thing begins to hear them ask (goals_made_use.js, getMadeVoice).
   What would let them go is a matter of whose people they were (REST in made_data.js, from Laz's culture sheets). Afterwards it is only a thing. */
const made = (w, c) => c.W.made[w.info.madeId], keeper = c => c.EXT.madeKit.keeper(made(c.w, c)), mine = c => (keeper(c) || {}).id === c.a.id;
const other = c => { const k = keeper(c); return k && k.id !== c.a.id ? k : null; };
function free(c, f) { const o = made(c.w, c); c.EXT.madeKit.lose(o, `left empty when ${o.essence.name.split(' of ')[0]} was let go`); o.freed = c.W.year; const k = other(c);
  if (k && f.way === 'Steal') c.grudge(k,
  c.a, 4, f); return { thing: o.name }; }
const freeSoul = {
  hush: /Wanted|Ask|Buy|Steal|GaveUp|CutShort|SetAside|Else/,
  from: (f, c) => { const put = /^getMade(Call|Take|Captive)Ok$/.test(f.verb) && f.willing === false && f.made != null, o = f.verb === 'getMadeVoice' ? c.W.made[f.madeId] : put ?
    c.W.made[f.made] : null;
    if (!o || o.gone || !o.essence) return []; const e = c.P(o.inside), k = c.EXT.madeKit.keeper(o), info = { madeId: o.id, thing: o.name, form: o.form, isPlace: o.isPlace, people: o.essence.people ||
      (e && e.people), soulName: o.essence.name };
    const kin = e ? c.alive().filter(q => c.free(q) && c.grown(q) && q.id !== (k || {}).id && c.HELP.kin(q, e)).sort((x, y) => y.vals.kin - x.vals.kin) : [], out = [];
    if (kin[0] && (!put || f.verb !== 'getMadeTakeOk')) out.push({ p: kin[0].id, other: e.id, reason: 'kin', pull: put ? .45 : .5, root: o.root, info });
    if (!put && k && k.vals.mercy > .9) out.push({ p: k.id, other: e ? e.id : undefined, reason: 'keeper', pull: .6, root: o.root, info }); return out; },
  over: (a, t, w, c) => made(w, c).gone != null || made(w, c).sealed != null,
  ways: [
    { id: 'Rest', can: mine, score: () => 1.2, plan: () => ({}), chance: () => .9, onOk: free },
    { id: 'Ask', can: c => !!other(c), score: c => .9 * c.V(c.a, 'fair'), plan: c => { const k = other(c); return k && { k, say: { target: k.id } }; }, chance: (c, p) => .05 + .28 * c.V(p.k, 'mercy'),
      onOk: free },
    { id: 'Buy', can: c => !!other(c) && !made(c.w, c).isPlace && c.a.coin > c.DAY * 200, score: c => .7 * c.V(c.a, 'order'), plan: c => { const k = other(c), n = Math.round(c.a.coin * .3 / 10) * 10;
      return k && { k, n, say: { target: k.id, amount: n } }; }, chance: () => .4, onOk: (c, f, p) => { c.a.coin -= p.n; p.k.coin += p.n; return free(c, f); } },
    { id: 'Steal', can: c => !!other(c), score: c => .55 + .15 * c.w.failed.length, plan: c => { const k = other(c); return k && { k, say: { target: k.id, vis: 'hidden' } }; }, chance: () => .5,
      onOk: free,
      onNo: (c, f, p) => { c.grudge(p.k, c.a, 3, f); } },
  ],
  giveUp: c => .22 * c.w.failed.length,
};
module.exports = { freeSoul };
