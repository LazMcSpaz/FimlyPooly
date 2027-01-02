/* wants_secret.js: keeping something quiet. Read by wants_data.js.
   Someone did a thing in secret, and one other person knows. The deed is a real one from the record, so when it comes out it comes out for everybody. */
const DEED = { killHidden: 'kill', theft: 'theft', secretAffairBegan: 'affair' };
const keepQuiet = {
  hush: /Out$|Own|Else$|Safe$/, /* only these are ever public */
  from: (f, c) => { const deed = DEED[f.verb], a = c.P(f.actor); if (!deed || f.revealed || !f.place || !c.free(a) || c.leaderish(a)) return [];
    const v = c.P(f.target), hurt = deed === 'affair' ? c.P(a.spouse) : deed === 'theft' ? v : v && [v.spouse, ...v.parents, ...v.children].map(c.P).find(q => c.free(q) && c.grown(q));
    if (!hurt || hurt.died) return [];
    if (deed === 'kill' && (!(f.why || []).length || (/personal grudge/.test(f.why[0]) && !(a.grudgeFact || {})[f.target]))) return []; /* no telling why they did it: no story */
    const ws = c.alive().filter(q => c.free(q) && c.grown(q) && q.place === f.place && q.id !== f.target && c.stranger(q, a) && c.stranger(q, hurt) && (!v
      || c.stranger(q, v)));
    return ws.length ? [{ p: a.id, about: ws[Math.floor(c.wr() * ws.length)].id, other: hurt.id, reason: deed,
      info: { deed, passed: /^passed over/.test((f.why || [])[0]) || undefined,
        orel: deed === 'affair' ? (hurt.sex === 'F' ? 'wife'
      : 'husband') : undefined, fid: f.id, victim: f.target, seen: Math.floor(c.wr() * 3) },
      pull: { kill: .16, theft: .14, affair: .6 }[deed] }] : []; },
  ready: (a, t) => !!t && !t.died,
  starts: (w, c) => c.know(c.P(w.about), c.W.facts[w.info.fid]),
  over: (a, t, w, c) => (c.W.facts[w.info.fid].revealed ? (w.info.teller = (c.W.facts.filter(f => f.verb === 'revealed' && f.about === w.info.fid).pop() || {}).actor, true) : !t || t.died
    ? 'Safe' : null),
  ways: [
    { id: 'Pay', can: c => c.a.coin > c.DAY * 60, score: c => .7 * c.V(c.a, 'order'), lack: true, plan: c => ({ n: c.DAY * (15 + Math.floor(c.wr() * 40)) }),
      chance: c => .75 - .25 * c.V(c.t, 'honour'),
      onOk: (c, f, p) => { c.a.coin -= p.n; c.t.coin += p.n; c.w.paid = true; f.amount = Math.round(p.n / 10) * 10; } , onNo: (c, f, p) => { f.amount = Math.round(p.n / 10) * 10; } },
    { id: 'Threat', can: c => c.w.reason !== 'affair', score: c => 1.1 - .6 * c.V(c.a, 'mercy') + c.w.failed.length * .1, plan: () => ({}), chance: c => .6 - .2 * c.V(c.t, 'honour'),
      onOk: (c, f) => { c.grudge(c.t, c.a, 3, f); }, onNo: (c, f) => { c.grudge(c.t, c.a, 4, f); c.w.out = true; } , now: true },
    { id: 'Swear', can: () => true, score: c => .55 * c.V(c.a, 'kin'), plan: c => ({ say: { other: c.w.other || undefined } }),
      chance: c => (.05 + .25 * c.V(c.t, 'mercy')) * (c.w.failed.length ? 1 : .4) },
      /* few are talked round at the first asking */
    { id: 'Leave', can: c => !c.leaderish(c.a) && c.w.failed.length > 0, score: c => .35 + c.w.failed.length * .12, plan: c => { const to = c.town(c.a); return to && { to,
      say: { to: to.name } }; }, chance: () => .9, onOk: (c, f, p) => c.move(c.a, p.to.name, p.to.holder) },
    { id: 'Own', can: c => c.free(c.o), score: c => .3 * c.V(c.a, 'fair') * c.V(c.a, 'honour') + c.w.failed.length * .15, plan: c => ({ say: { other: c.o.id } }), chance: () => .96,
      onOk: (c, f) => { const ok = c.wr() < (c.w.reason === 'kill' ? .03 : .1) + .2 * c.V(c.o, 'mercy'); c.reveal(c.W.facts[c.w.info.fid], c.a); if (ok) c.calm(c.o, c.a); else c.grudge(c.o,
        c.a, c.w.reason === 'kill' ? 8 : 4, f); return { forgiven: ok }; } },
  ],
  more: (c, f) => f.way === 'Pay', /* whoever has been paid once can ask again */
  fate: c => { if (!c.w.out && (!c.w.failed.length || c.wr() > .1 + .1 * c.w.failed.length)) return null;
    return { id: 'Out', say: { other: c.w.other, paid: !!c.w.paid, size: 4 }, fx: f => { const deed = c.W.facts[c.w.info.fid], k = c.w.reason; c.reveal(deed, c.t); c.grudge(c.o, c.a,
      k === 'kill' ? 8 : 4, f);
      if (k === 'theft') { f.back = Math.round(Math.min(deed.lootCoin || deed.amount || 0,c.a.coin * .7) / 10) * 10; c.a.coin -= f.back; c.o.coin += f.back; }
      const to = k === 'kill' && !c.leaderish(c.a) && c.wr() < .5 ? c.town(c.a) : null; if (to) { f.driven = to.name; c.move(c.a, to.name, to.holder); } },
      follows: () => (c.w.reason === 'affair' && c.o ? [{ key: 'leaveMarriage', p: c.o.id, about: c.a.id, other: c.w.info.victim, reason: 'affair', heat: 2 + 2 * c.V(c.o, 'honour') }] : []) }; },
  giveUp: c => .22 * c.w.failed.length,
};
module.exports = { keepQuiet };
