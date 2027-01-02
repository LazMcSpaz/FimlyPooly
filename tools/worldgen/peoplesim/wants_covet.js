/* wants_covet.js: wanting what somebody else has had made, because one's own family lost somebody to the same trouble. Read by wants_data.js.
   It starts from two facts at once: word of the thing (it was made, or it has just worked) and a loss of their own in the last dozen years. They ask, or pay, or take it.
   A thing goes home with them, and is theirs to live with from then on, price and all (goals_made.js); at a place they are let in, and it looks after theirs as well. */
const LOSS = { flood: ['drowned'], sickness: ['diedOfSickness'], kill: ['killHidden', 'killOpen'], beast: ['beastKill'], siege: ['diedInSiege'], theft: ['theft'] }, YEARS = 12, DAYS = 2;
const ACTS = require('./made_acts.js'), USEFUL = /^(heals|turnsAway|warns|holds|hides|strikes|finds)$/;
const made = (w, c) => c.W.made[w.info.madeId], keeper = (w, c) => c.EXT.madeKit.keeper(made(w, c));
const kept = c => { const k = keeper(c.w, c); return k && k.id === c.w.about ? k : null; }; /* still with the one they heard had it */
/* it goes with them: a thing changes hands, a place lets them in */
function take(c, f, p) {
  const o = made(c.w, c), a = c.a; if (o.isPlace) { (o.let = o.let || []).push(a.id); return {}; }
  const x = c.W.objects[o.object]; Object.assign(x, { holder: a.id, holderFac: a.faction, place: a.place, lastMove: { y: c.W.year, how: p.how } }); Object.assign(o, { who: a.id, keeper: a.id,
    facNow: a.faction, lastFac: a.faction,
    dear: c.w.info.dear, lived: o.cost === 'blows' && o.heavy === 2, hardOn: null, chooseY: null }); return {}; }
const covet = {
  hush: /Wanted|Ask|Buy|GaveUp|CutShort|SetAside|Else|Late/,
  from: (f, c) => { const o = /^getMade\w+Ok$/.test(f.verb) && f.made != null ? c.W.made[f.made] : f.verb === 'getMadeWorked' ? c.W.made.find(m => m.root === f.wantOf) : null;
    if (!o || o.gone || o.size < 2 || o.size >= (ACTS.WIDE[o.quality] || 9) /* it looks after everyone there already */
       || !USEFUL.test(o.quality) || o.coveted > c.W.year - 15 || (o.foeFac || o.foeId)) return [];
    const k = c.EXT.madeKit.keeper(o), at = c.EXT.madeKit.where(o), verbs = LOSS[o.kind]; if (!k || !at || !verbs) return [];
    const lost = c.HELP.recent(verbs, YEARS).filter(g => g.place && g.id !== f.id && c.EXT.placeDist(g.place, at) <= DAYS).reverse();
    for (const g of lost.slice(0, 12)) { const dead = g.verb === 'theft' ? null : c.P(/^kill|beastKill/.test(g.verb) ? g.target : g.actor), own = g.verb === 'theft' ? [c.P(g.target)] : dead ?
        [dead.spouse, ...dead.parents, ...dead.children].map(c.P) : [];
      const p = own.find(q => q && c.free(q) && c.grown(q) && q.id !== k.id && !c.leaderish(q) && c.stranger(q, k) && c.EXT.placeDist(q.place, at) <= DAYS); if (!p) continue;
      const left = [dead && dead.id === p.spouse || c.HELP.married(p) && dead && p.sex !== dead.sex ? null : p.spouse, ...p.children, ...p.parents].map(c.P).find(q => q && !q.died && !q.captive &&
        q.place === p.place);
      const F = left && left.sex === 'F', is = left && (left.id === p.spouse ? (F ? 'wife' : 'husband') : p.children.includes(left.id) ? (F ? 'daughter' : 'son') : F ? 'mother' : 'father');
      o.coveted = c.W.year; return [{ p: p.id, about: k.id, other: dead ? dead.id : undefined, reason: o.kind, pull: .55, root: o.root, info: { madeId: o.id, thing: o.name, form: o.form,
        isPlace: o.isPlace, quality: o.quality, lostY: g.y, dear: left ? left.id : undefined, dearIs: is || undefined, town: at } }]; }
    return []; },
  ready: (a, t) => !!t && !t.died,
  over: (a, t, w, c) => { const o = made(w, c), k = keeper(w, c); if (t && t.died) return 'Late'; return o.gone != null || o.sealed != null || !k || k.id !== w.about || k.id === a.id; },
  ways: [
    { id: 'Ask', can: c => !!kept(c), score: c => .95 * c.V(c.a, 'fair'), plan: () => ({ how: 'lent' }), chance: (c, p) => (made(c.w, c).isPlace ? .25 : .02) + .3 * c.V(c.t, 'mercy'), onOk: take,
      onNo: (c, f) => { c.grudge(c.a, c.t, 2, f); } },
    { id: 'Buy', can: c => !!kept(c) && c.a.coin > c.DAY * 150, lack: true, score: c => .9 * c.V(c.a, 'order'), plan: c => { const n = Math.round(c.a.coin * .5 / 10) * 10; return { n, how: 'sold',
      say: { amount: n } }; }, chance: c => .5 - .06 * made(c.w, c).size + (c.t.coin < c.a.coin ? .2 : 0), onOk: (c, f, p) => { c.a.coin -= p.n; c.t.coin += p.n; return take(c, f, p); } },
    { id: 'Steal', can: c => !!kept(c) && !made(c.w, c).isPlace && c.w.failed.length > 0, score: c => 1.25 - .6 * c.V(c.a, 'honour') + .1 * c.w.failed.length, plan: () => ({ how: 'stolen', say: {
      vis: 'hidden' } }), chance: () => .55, onOk: (c, f, p) => { c.grudge(c.t, c.a, 5, f); return take(c, f, p); }, onNo: (c, f) => { c.grudge(c.t, c.a, 5, f); } },
  ],
  giveUp: c => .24 * c.w.failed.length,
};
module.exports = { covet };
