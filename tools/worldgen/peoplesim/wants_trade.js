/* wants_trade.js: being clear of a debt, and making something better than somebody else's. Read by wants_data.js.
   A debt has a day on it: whoever can't pay by then loses the house. A rivalry is settled side by side, in front of people. */
const moneyOf = (p, c) => Math.round(c.DAY * (150 + (parseInt(p.id.slice(1), 10) * 53) % 350) / 50) * 50;
const grownKid = (p, c) => p.children.map(c.P).filter(k => k && c.free(k) && c.grown(k) && !c.HELP.married(k));

/* ---- a debt ---- */
/* someone in the same town with coin to lend, and no kin of theirs */
const lender = (p, c) => c.alive().filter(q => c.free(q) && c.grown(q) && q.place === p.place && c.stranger(p, q) && q.coin > moneyOf(p, c))
  .sort((x, y) => y.coin - x.coin)[c.wr() < .5 ? 0 : 1] || null;
const pair = c => { const t = grownKid(c.t, c); for (const k of grownKid(c.a, c)) { const m = t.find(q => q.sex !== k.sex && !c.close(k, q.id)); if (m) return [k, m]; } return null; };
const clearDebt = {
  from: (f, c) => { const hit = { followedVentureLost: 'venture', restoreHouseGambled: 'dice', tradeRouteRobbed: 'carts', mapCoastWrecked: 'boat' }[f.verb], out = [];
    const add = (p, why, pull) => { const t = p && c.free(p) && !c.leaderish(p) && p.place === f.place ? lender(p, c) : null; if (t) out.push({ p: p.id, about: t.id, reason: why,
      info: { owed: moneyOf(p, c) }, pull }); };
    if (hit) add(c.P(f.actor), hit, .9);
    if (f.verb === 'badHarvest' && f.place) { const ps = c.alive().filter(p => p.place === f.place && c.grown(p)
      && c.small(p).length); if (ps.length) add(ps[Math.floor(c.wr() * ps.length)], 'bread', .12); }
    return out; },
  ready: (a, t) => !!t && !t.died, over: (a, t) => (!t || t.died ? 'Forgotten' : null),
  ways: [
    { id: 'Work', can: () => true, score: c => .75 * c.V(c.a, 'order'), plan: () => ({}), chance: () => .7, onOk: c => pay(c, .5) },
    { id: 'Kin', can: c => !!c.shelter(c.a), score: c => .65 * c.V(c.a, 'kin'), plan: c => { const q = c.shelter(c.a); return q && { q, say: { other: q.id, to: q.place } }; },
      chance: (c, p) => .08 + .28 * c.V(p.q, 'mercy'), onOk: (c, f, p) => { p.q.coin *= .9; return pay(c, .6); } },
    { id: 'Time', can: () => true, score: c => .55 * c.V(c.a, 'mercy'), plan: () => ({}), chance: c => .1 + .3 * c.V(c.t, 'mercy'), onOk: c => { c.w.grace = true; return {}; } },
    { id: 'Dice', can: () => true, score: c => .9 - .5 * c.V(c.a, 'order') + c.w.failed.length * .08, plan: () => ({}), chance: () => .25, onOk: c => pay(c, 1), onNo: c => { c.w.worse = true; } },
    { id: 'Match', can: c => !!pair(c), score: c => .6 * c.V(c.a, 'order') + .2, plan: c => { const m = pair(c); return m && { m, say: { other: m[0].id, match: m[1].id } }; }, chance: (c,
      p) => .25 + .2 * c.V(p.m[0], 'kin'),
      onOk: (c, f, p) => { c.join(p.m[0], p.m[1]); return pay(c, 1); }, onNo: (c, f, p) => { c.grudge(p.m[0], c.a, 3, f); } },
    { id: 'Run', can: c => !c.leaderish(c.a) && c.w.failed.length > 1, score: c => 1.25 - .6 * c.V(c.a, 'honour'), plan: c => { const to = c.town(c.a); return to && { to,
      say: { to: to.name } }; }, chance: () => .65,
      onOk: (c, f, p) => { const house = [c.P(c.a.spouse), ...c.small(c.a)].filter(q => q && c.free(q) && !c.leaderish(q)); c.move(c.a, p.to.name,
        p.to.holder); for (const q of house) c.move(q, p.to.name, p.to.holder);
        c.grudge(c.t, c.a, 5, f); return { ran: true, house: house.length }; }, onNo: c => { c.w.seize = true; } },
  ],
  more: (c, f) => f.way !== 'Run',
  /* it is paid, or the day comes */
  fate: c => { if (c.w.done >= 1) return { id: 'Paid', say: { way: c.w.failed[c.w.failed.length - 1] }, fx: () => { c.calm(c.t, c.a); } };
    const tries = c.w.failed.length - (c.w.grace ? 2 : 0); if (!c.w.seize && c.wr() > (tries - 1) * .3) return null;
    return { id: 'Seized', say: { size: 3, tags: 'feud', kids: c.small(c.a).map(k => k.id) }, fx: f => { c.t.coin += c.a.coin * .6; c.a.coin *= .4; c.grudge(c.a, c.t, 4, f); } }; },
  giveUp: () => 0,
};
function pay(c, n) { c.w.done += n; return { part: c.w.done >= 1 ? 1 : 0 }; }

/* ---- making it better than theirs ---- */
const ROUNDS = 2; /* how often the loser may come back for more */
/* the last fine thing they are known to have made */
const W0 = (c, id) => { const g = c.W.facts.filter(f => f.actor === id && f.verb === 'masterworkGift' && f.what).pop(); return g ? g.what : null; };
const beBest = {
  from: (f, c) => { const A = c.P(f.actor), T = c.P(f.target), out = [], craft = f.craft || (A && A.craft), add = (p, t, reason, pull) => { if (p && t && !t.died && p.id !== t.id && craft
    && !c.leaderish(p))
      out.push({ p: p.id, about: t.id, reason, info: { craft, piece: f.what || W0(c, t.id), round: 1 }, pull }); };
    if (f.verb === 'craftRival') add(A, T, 'seen', .9); if (f.verb === 'craftOutdone') add(T, A, 'outdone', .8); if (f.verb === 'craftRivalFailed') add(A, T, 'again', .5);
    if (f.verb === 'inventStolen') out.push(...(c.P(f.other) ? [{ p: f.actor, about: f.other, reason: 'robbed', info: { craft: f.what, piece: f.what, round: 1 }, pull: .9 }] : []));
    if (f.verb === 'masterworkGift' && craft) { const q = c.alive().filter(q => c.free(q) && c.grown(q) && q.place === f.place && q.id !== A.id && !c.leaderish(q)
      && q.id !== f.target).sort((x, y) => c.V(y, 'honour') - c.V(x, 'honour'))[0];
      add(q, A, c.close(q || A, A.id) ? 'kin' : 'seen', .45); }
    return out; },
  ready: (a, t, c) => !!t && !t.died, over: (a, t) => (!t || t.died ? 'Alone' : null),
  starts: (w, c) => { c.P(w.who).craft = w.info.craft; },
  ways: [
    { id: 'Learn', can: c => c.reason !== 'robbed' && c.a.place === c.t.place, score: c => .7 * c.V(c.a, 'fair'), plan: () => ({}), chance: c => .05 + .28 * c.V(c.t, 'mercy'),
      onOk: c => skill(c, .6) },
    { id: 'Watch', can: c => c.reason !== 'robbed' && c.a.place === c.t.place, score: c => 1 - .5 * c.V(c.a, 'fair') + c.w.failed.length * .1, plan: () => ({}), chance: () => .5,
      onOk: c => skill(c, .6), onNo: (c,
      f) => { c.grudge(c.t, c.a, 2, f); } },
    { id: 'Bench', can: () => true, score: c => .6 * c.V(c.a, 'honour'), plan: () => ({}), chance: () => .6, onOk: c => skill(c, .6) },
    { id: 'Far', can: () => true, score: c => .55 * c.V(c.a, 'outsiders'), plan: c => { const to = c.town(c.a); return to && { to, say: { to: to.name } }; }, chance: () => .65,
      onOk: c => skill(c, .8) },
    { id: 'Stuff', can: c => c.a.coin > c.DAY * 120, score: c => .4 * c.V(c.a, 'honour') + .1, lack: true, plan: c => ({ n: c.a.coin * .35 }), chance: () => .7,
      onOk: (c, f, p) => { c.a.coin -= p.n; f.amount = Math.max(50, Math.round(p.n / 50) * 50); return skill(c, .5); }, onNo: (c, f, p) => { c.a.coin -= p.n; f.amount = Math.max(50,
        Math.round(p.n / 50) * 50); } },
  ],
  more: () => true,
  fate: c => { if (c.w.done < 1.1) return null; const js = c.alive().filter(q => c.free(q) && c.grown(q) && c.stranger(q, c.a) && c.stranger(q, c.t))
      .sort((x, y) => (y.place === c.a.place) - (x.place === c.a.place));
    const j = js.find(q => c.leaderish(q) && q.place === c.a.place) || js[0], won = c.wr() < .3 + .15 * c.w.done, near = won && c.V(c.t, 'mercy') > 1.15; if (!j) return null;
    return { id: won ? 'Won' : 'Lost', say: { other: j.id, near }, fx: f => { const r = c.a.rep || {}; if (won) r[c.a.faction] = Math.min(10, (r[c.a.faction] || 0) + 2); if (near) c.calm(c.a, c.t); },
      follows: () => (near || c.w.info.round >= ROUNDS ? [] : [{ key: 'beBest', p: won ? c.t.id : c.a.id, about: won ? c.a.id : c.t.id, reason: won ? 'outdone' : 'again',
        info: { ...c.w.info, round: c.w.info.round + 1 },
        heat: 1 + 1.9 * c.V(won ? c.t : c.a, 'honour') }]) }; },
  giveUp: c => (c.w.wentWell ? 0 : .28 * c.w.failed.length),
};
function skill(c, n) { c.w.done += n; return {}; }
module.exports = { clearDebt, beBest };
