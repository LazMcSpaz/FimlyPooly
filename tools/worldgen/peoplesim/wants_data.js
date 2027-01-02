/* wants_data.js: wants, as data. Read by goals_wants.js (who wants what, and what they do) and words_more.js (the sentences).
   Each want: from(fact) who might want this because of it ({ p, about, reason, pull }); stake() what they stand to lose; ways, each with
   can (have they the means), score (how much it suits this person), chance (the situation decides), what changes; giveUp; follows (who it weighs on next).
   Words say only what the fact holds, plus how it felt. Rule: no step names the next one. */
const HEAT = 3.4; /* below this, what happened is borne and the chain ends */
const TRADE = { bandit: 'robber', smuggler: 'smuggler', cult: 'cult leader', beasts: 'beast-caller', necro: 'grave-robber', graves: 'grave-robber', poisoner: 'poisoner', slaver: 'slaver' };
const spouseOf = (p, c) => (p && c.HELP.married(p) ? c.P(p.spouse) : null);

/* what it is about an outlaw that this person can't live with */
const mood = (p, by, c) => (c.small(p, by).length && c.V(p, 'kin') > 1.1 ? 'children' : [['honour', 'name'], ['mercy', 'coin'], ['order', 'door'], ['fair', 'coin']].sort((x, y) => c.V(p,
  y[0]) - c.V(p, x[0]))[0][1]);

/* ---- leaving a marriage ---- */
function whyLeave(f, c) {
  const out = [], { P, V } = c, by = P(f.shown || f.actor), sp = spouseOf(by, c);
  if (f.verb === 'villainRose' && sp && TRADE[f.kind]) out.push({ p: sp.id, about: by.id, reason: 'outlaw', info: { kind: f.kind, mood: mood(sp, by, c) }, pull: .1 * V(sp, 'honour') });
  if (/^(attackFail|killOpen)$/.test(f.verb) && f.target && by) { const v = P(f.target);
    if (sp && v && sp.id !== v.id && c.close(sp, v.id)) out.push({ p: sp.id, about: by.id, other: v.id, reason: 'blood', pull: .75 * V(sp, 'kin') });
    for (const id of v ? [...v.parents, ...v.children, ...v.parents.flatMap(i => (P(i) ? P(i).children : []))] : []) { const m = P(id), ms = spouseOf(m, c);
      if (ms && m.name !== v.name && m.id !== by.id && ms.id !== by.id && c.close(ms, by.id)) out.push({ p: m.id, about: ms.id, other: v.id, reason: 'table', info: { killer: by.id },
        pull: .3 * V(m, 'kin') }); } }
  const lost = P(f.verb === 'diedOfSickness' ? f.actor : /^(menaceTaken|killOpen)$/.test(f.verb) ? f.target : null);
  if (lost && lost.parents.length === 2 && !c.grown(lost)) { const [x, y] = lost.parents.map(P);
    if (x && y && x.spouse === y.id && !x.died && !y.died) { const a = V(x, 'kin') > V(y, 'kin') ? x : y; out.push({ p: a.id, about: a === x ? y.id : x.id, other: lost.id, reason: 'child',
      pull: .45 }); } }
  if (/^(followedVentureLost|gambled|tradeRouteLost|fleetLost|restoreHouseGambled)$/.test(f.verb) && sp) out.push({ p: sp.id, about: by.id, reason: 'ruin', pull: .5 });
  if (f.verb === 'exiled') { const e = P(f.target), s = spouseOf(e, c); if (s && s.faction !== e.faction) out.push({ p: s.id, about: e.id, reason: 'exile',
    info: { from: f.fac, dest: f.tfac, plot: (f.why || []).some(y => String(y).includes('against ' + s.name)) || undefined }, pull: .6 }); }
  if (f.verb === 'secretAffairFound') for (const id of [f.actor, f.target]) { const s = spouseOf(P(id), c); if (s) out.push({ p: s.id, about: id, other: id === f.actor ? f.target : f.actor,
    reason: 'affair', pull: .7 }); }
  if (f.verb === 'marry') for (const [id, to] of [[f.actor, f.target], [f.target, f.actor]]) { /* married to one, in love with another */
    const was = c.W.facts.filter(g => /^(secretLove|loveForbidden)$/.test(g.verb) && (g.verb === 'secretLove' ? [g.actor, g.target] : [g.target, g.other]).includes(id)).pop();
    const love = was && (was.verb === 'secretLove' ? [was.actor, was.target] : [was.target, was.other]).find(x => x !== id);
    if (love && love !== to && !P(id).lovedOnce && P(love) && !P(love).died && !c.HELP.married(P(love))) out.push({ p: id, about: to, other: love, reason: 'love', info: { before: was.id,
      heard: f.size >= 3 || !!(f.why && f.why.length) }, pull: .35 }); }
  return out.filter(o => !c.leaderish(P(o.p))); /* whoever holds a seat can't simply walk out */
}
const WEIGHT = { outlaw: .3, blood: .3, table: .1, child: -.05, ruin: .05, affair: .2, love: -.25, exile: .25 }; /* how good a reason the town thinks it */

const leaveMarriage = {
  from: whyLeave,
  ready: (a, t, c) => !!t && a.spouse === t.id && !t.died,
  starts: (w, c) => { const a = c.P(w.who), o = c.P(w.other); w.shun = (c.W.facts[w.cause] || {}).place; /* nobody runs to the town they are running from */
    if (w.reason === 'love') { a.lovedOnce = true; if (c.V(o, 'honour') * c.wr() > .35) c.alone(o, 5); } }, /* the other may wait a while */
  over: (a, t, w, c) => (!t || t.died ? 'Widowed' : a.spouse !== t.id ? (c.HELP.married(t) ? 'Left' : true) : null),
  stake: (a, t, c, reason) => { const kids = c.small(a, t), staying = reason === 'exile'; if (kids.length) return { stake: 'children', kids: kids.map(k => k.id) };
    if (c.fac(t) && c.fac(t).leader === t.id) return { stake: 'leader' }; if (!c.shelter(a) && !staying) return { stake: 'nowhere' };
    const n = c.years(a, t), m = c.match(a, t), side = r => (m && m.snap && m.snap[r] && m.snap[r].faction); /* whose match it was, as it stood that day */
    if (m && side('actor') !== side('target') && c.W.factions[side('actor')] && c.W.factions[side('target')] && /bind|end the feud/.test([].concat(m.why
      || []).join())) return { stake: 'tie', tie: side('actor'), tied: side('target') };
    return n >= 4 && !staying ? { stake: 'years', years: n } : { stake: 'none' }; },
  ways: [
    { id: 'Mend', can: c => /child|ruin|affair/.test(c.reason), score: c => .55 * c.V(c.a, 'mercy') + c.kids.length * .15,
      chance: c => .15 + .3 * c.V(c.t, 'kin') - (c.reason === 'affair' ? .1 : 0), onOk: c => { c.calm(c.a, c.t); return { mended: true }; } },
    { id: 'Elders', can: c => !c.leaderish(c.t) || c.reason === 'blood', score: c => .75 * c.V(c.a, 'order') + WEIGHT[c.reason], lack: true,
      chance: c => .24 + WEIGHT[c.reason] - c.kids.length * .08, plan: c => ({ say: { no: c.kids.length ? 'children' : WEIGHT[c.reason] < .1 ? 'reason' : 'custom' } }), onOk: (c,
        f) => leave(c, f, null) },    /* an outlaw can be handed over; the house the outlaw robbed will send riders */
    { id: 'Tell', can: c => c.reason === 'outlaw' && !c.leaderish(c.t) && !!c.HELP.leaderOf(c.fac(c.a)), score: c => .55 * c.V(c.a, 'order') * c.V(c.a, 'fair') - c.kids.length * .08,
      plan: c => ({ say: { other: c.HELP.leaderOf(c.fac(c.a)).id } }), chance: () => .4, onOk: c => { c.t.diedOf = 'hanged'; c.kill(c.t); return { hanged: true }; },
      onNo: (c, f) => { c.grudge(c.t, c.a, 4, f); } },
    { id: 'Kin', can: c => c.reason !== 'exile' && !!c.shelter(c.a, c.w.shun) && !c.leaderish(c.a), score: c => (c.reason === 'exile' ? 0 : .8 * c.V(c.a, 'kin')), lack: true,
      plan: c => { const q = c.shelter(c.a, c.w.shun); return q && { q, say: { other: q.id, to: q.place } }; },
      chance: (c, p) => .12 + .25 * c.V(p.q, 'mercy') + WEIGHT[c.reason] * .6 - (c.fac(c.t) && c.fac(c.t).leader === c.t.id ? .15 : 0), onOk: (c, f, p) => leave(c, f, p.q) },
        /* turning them out instead of leaving: for someone whose own people hold the town */
    { id: 'Street', can: c => /ruin|affair|outlaw|child/.test(c.reason) && !c.leaderish(c.t) && c.t.place === c.a.place && !!c.town(c.t), score: c => .25 + .5 * c.V(c.a,
      'honour') + (c.w.stake === 'nowhere' ? .25 : 0),
      plan: c => { const to = c.town(c.t); return to && { to, say: { to: to.name } }; }, chance: () => .4, onNo: (c, f) => { c.grudge(c.t, c.a, 3, f); },
      onOk: (c, f, p) => { c.part(c.a, c.t); c.home(c.t); c.move(c.t, p.to.name, p.to.holder); c.alone(c.a, 2 + Math.floor(c.wr() * 7)); c.grudge(c.t, c.a, 3,
        f); return { keeps: c.kids.map(k => k.id) }; } },
    { id: 'Price', can: c => c.a.coin > price(c), score: c => .55 * c.V(c.a, 'fair'), lack: true, plan: c => ({ n: price(c), say: { amount: Math.round(price(c) / 10) * 10 } }),
      chance: c => .3 + (c.t.coin < c.DAY * 200 ? .2 : 0) - (c.V(c.t, 'honour') - 1) * .5, onOk: (c, f, p) => { c.a.coin -= p.n; c.t.coin += p.n; return leave(c, f, c.reason === 'exile'
        ? null : c.shelter(c.a, c.w.shun)); } },
    { id: 'Love', can: c => c.reason === 'love' && c.free(c.o) && !c.HELP.married(c.o) && !c.leaderish(c.a) && !c.leaderish(c.o), score: c => 1.1,
      plan: c => { const to = c.town(c.a); return to && { to, say: { other: c.o.id, to: to.name } }; },
      chance: c => .45 + .15 * c.V(c.o, 'kin'), onOk: (c, f, p) => { const r = leave(c, f, { place: p.to.name, faction: p.to.holder, id: c.o.id }); c.move(c.o, p.to.name,
        p.to.holder); c.alone(c.a, 0); c.alone(c.o, 0); c.join(c.a, c.o); return r; } },
    { id: 'Night', can: c => c.reason !== 'exile' && !c.leaderish(c.a), score: c => .2 + (1.3 - c.V(c.a, 'order')) * .5 + c.w.failed.length * .25,
      plan: c => { const q = c.w.failed.includes('Kin') ? null : c.shelter(c.a, c.w.shun), to = q ? null : c.town(c.a);
      return (q || to) && { q: q || { place: to.name, faction: to.holder }, say: { to: q ? q.place : to.name, other: q ? q.id : undefined } }; },
      chance: c => .7 - c.kids.length * .1, onOk: (c, f, p) => leave(c, f, p.q) },
  ],
  giveUp: c => (c.w.failed.length > 1 ? .35 * c.w.failed.length + Math.min(3, c.kids.length) * .1 : c.w.failed.length * .2),
  onGiveUp: (c, f) => { if (c.reason === 'exile') { f.stays = 'exile'; f.to = c.t.place; c.move(c.a, c.t.place, c.t.faction); return; } f.stays = c.kids.length ? 'children' : c.fac(c.t)
    && c.fac(c.t).leader === c.t.id ? 'leader' : 'tried'; },
  follows: (c, f) => { if (f.mended || f.hanged) return []; const { a, t, V } = c, out = [];
    if (f.taken && f.taken.length) out.push({ key: 'getChildren', p: t.id, about: a.id, reason: 'taken', info: { kids: f.taken }, heat: 2.2 + 1.6 * V(t, 'kin') + f.taken.length * .3 });
    if (f.keeps && f.keeps.length) out.push({ key: 'getChildren', p: t.id, about: a.id, reason: 'kept', info: { kids: f.keeps }, heat: 2 + 1.6 * V(t, 'kin') });
    if (f.left && f.left.length && f.way !== 'Love') out.push({ key: 'getChildren', p: a.id, about: t.id, reason: 'left', info: { kids: f.left }, heat: 1.6 + 1.5 * V(a, 'kin') + f.left.length * .3 });
    if (c.reason === 'love' && f.way !== 'Love' && c.o && !c.o.died) out.push({ key: 'goToLove', p: a.id, about: c.o.id, reason: 'free', heat: 9, info: { refused: c.w.failed.includes('Love') ||
      undefined } });
    if (c.reason !== 'love' && f.way !== 'Street') out.push({ key: 'winBackSpouse', p: t.id, about: a.id,
      reason: /exile|outlaw/.test(c.reason) ? c.reason : 'misses', heat: (c.reason === 'outlaw' ? 1.2
      : 1.9) + 1.6 * V(t, 'mercy') });
    if (f.way === 'Love') c.grudge(t, c.o, 4 + 2 * V(t, 'honour'), f); else if (f.way === 'Night') c.grudge(t, a, 2 * V(t, 'honour'), f);
    return out; },
};
const price = c => c.DAY * (50 + (parseInt(c.t.id.slice(1), 10) * 37) % 90) * (c.leaderish(c.t) ? 2 : 1); /* about what a bride-price comes to */
/* the marriage is over: who goes where, and with whom the children stay */
function leave(c, f, to) {
  const { a, t, V } = c, from = a.place; c.part(a, t); c.home(a); if (f.way !== 'Love') c.alone(a, 2 + Math.floor(c.wr() * 7));
  const nowGrown = (c.w.stakeKids || []).filter(i => c.P(i) && !c.P(i).died && c.grown(c.P(i)));
  const takes = to && c.kids.length && c.wr() < .25 + .35 * V(a, 'kin') - (f.way === 'Love' ? .2 : 0);
  if (to) { c.move(a, to.place, to.faction); if (takes) for (const k of c.kids) c.move(k, to.place, to.faction); }
  if (c.w.tie) c.cool(t, a);
  const lost = takes ? t : a;
  if (to && to.place !== from) for (const k of c.kids.slice(0, 1)) c.sleep({ key: 'findParent', who: k.id, about: lost.id, reason: takes ? 'taken' : 'left', cause: f.id, root: c.w.root, pull: .75 });
  const extra = c.kids.some(k => !(c.w.stakeKids || []).includes(k.id)); /* born since the wanting began */
  return { extra, taken: takes ? c.kids.map(k => k.id) : [], left: takes ? [] : c.kids.map(k => k.id), to: to ? to.place : undefined, cooled: !!c.w.tie, nowGrown, stayed: !to };
}

/* ---- getting the children back ---- */
const getChildren = {
  ready: (a, t, c) => !!t && !t.died,
  over: (a, t, w, c) => { const ks = (w.info.kids || []).map(c.P).filter(k => k && !k.died && !c.grown(k)); if (!ks.length) return 'Grown';
    if (t && !t.died) return null;
    w.info.kids = ks.map(k => k.id); for (const k of ks) { c.move(k, a.place, a.faction); c.wake(k.id); } return 'Home'; },
  ways: [
    { id: 'Ask', can: () => true, score: c => .9 * c.V(c.a, 'mercy'), plan: c => ({ say: { to: c.t.place } }), chance: c => .1 + .25 * c.V(c.t, 'fair'), onOk: (c, f) => bring(c, f) },
    { id: 'Leader', can: c => { const l = c.HELP.leaderOf(c.W.factions[c.t.faction]); return !!l && l.id !== c.t.id && l.id !== c.a.id; }, score: c => .8 * c.V(c.a, 'order'),
      plan: c => { const l = c.HELP.leaderOf(c.W.factions[c.t.faction]); return { l, say: { other: l.id, to: c.t.place } }; },
      chance: (c, p) => .1 + .3 * c.V(p.l, 'fair') + (c.t.faction === c.a.faction ? .1 : -.05), onOk: (c, f) => bring(c, f) },
    { id: 'Night', can: () => true, score: c => .3 + .35 * c.V(c.a, 'honour') + c.w.failed.length * .2 - (c.V(c.a, 'order') - 1), plan: c => ({ say: { to: c.t.place } }), chance: () => .45,
      onOk: (c, f) => { c.grudge(c.t, c.a, 4, f); return bring(c, f); }, onNo: (c, f) => { c.grudge(c.t, c.a, 2, f); } },
  ],
  giveUp: c => .4 * c.w.failed.length,
};
function bring(c, f) { const ks = c.w.info.kids.map(c.P).filter(k => k && !k.died && !c.grown(k)); for (const k of ks) { c.move(k, c.a.place,
  c.a.faction); c.wake(k.id); } return { kids: ks.map(k => k.id) }; }

/* ---- asking a husband or wife to come back ---- */
const winBackSpouse = {
  ready: (a, t, c) => !!t && !t.died, over: (a, t, w, c) => (!t || t.died ? 'Late' : c.HELP.married(t) ? 'Wed' : c.HELP.married(a) ? true : null),
  ways: [
    { id: 'Ask', can: c => !c.leaderish(c.a), score: c => 1, plan: c => ({ say: { to: c.t.place } }), chance: c => (.02 + .22 * c.V(c.t, 'mercy')) * (c.reason === 'outlaw' ? .5 : 1),
      onOk: (c, f) => again(c, f) },
    { id: 'Letter', can: () => true, score: c => .8 * c.V(c.a, 'honour'), plan: c => ({ say: { to: c.t.place } }), chance: c => .02 + .16 * c.V(c.t, 'mercy'), onOk: (c, f) => again(c, f) },
    { id: 'Wait', can: c => c.w.failed.length > 0, score: c => .7 * c.V(c.a, 'kin'), chance: c => .22, onOk: (c, f) => again(c, f) },
  ],
  giveUp: c => .45 * c.w.failed.length,
};
function again(c, f) { c.calm(c.a, c.t); if (!c.leaderish(c.t)) c.move(c.t, c.a.place, c.a.faction, c.a.house); c.alone(c.a, 0); c.alone(c.t, 0); c.join(c.a, c.t); return {}; }

/* ---- a grown child looks for the parent they lost ---- */
const findParent = {
  stake: (a, t, c) => ({ visits: c.W.facts.filter(f => f.life === 'getChildren' && f.way && t && f.actor === t.id && (f.kids || []).includes(a.id)).length }),
  ready: (a, t, c) => !!t && (t.died ? c.W.year - t.died < 15 : t.place !== a.place && !t.captive && !t.away), over: (a, t, w) => (!t ? true : t.died ? 'Late' : t.place === a.place ? true : null),
  ways: [
    { id: 'Go', can: () => true, score: c => 1, plan: c => ({ say: { to: c.t.place } }), chance: c => .2 + .4 * c.V(c.t, 'kin'), onOk: (c, f) => { const stays = !c.leaderish(c.a)
      && !c.HELP.married(c.a) && c.wr() < .4;
      if (stays) c.move(c.a, c.t.place, c.t.faction); c.calm(c.a, c.t); return { stays }; }, onNo: (c, f) => { c.grudge(c.a, c.t, 3, f); } },
    { id: 'Letter', can: c => true, score: c => .9 * c.V(c.a, 'honour'), plan: c => ({ say: { to: c.t.place } }), chance: c => .15 + .25 * c.V(c.t, 'kin'), onOk: (c, f) => { c.calm(c.a,
      c.t); return {}; } },
  ],
  giveUp: c => .5 * c.w.failed.length,
};

/* ---- free at last, and going to the one they loved ---- */
const goToLove = {
  ready: (a, t, c) => !!t && !t.died, over: (a, t, w, c) => (!t || t.died ? 'Late' : c.HELP.married(t) ? 'Taken' : c.HELP.married(a) ? true : null),
  ways: [{ id: 'Ask', can: () => true, score: () => 1, plan: c => ({ say: { to: c.t.place } }), chance: c => .45 + .2 * c.V(c.t, 'kin'),
    onOk: c => { c.alone(c.a, 0); c.alone(c.t, 0); c.join(c.a, c.t); if (!c.leaderish(c.a)) c.move(c.a, c.t.place, c.t.faction, c.t.house); else if (!c.leaderish(c.t)) c.move(c.t,
      c.a.place, c.a.faction, c.a.house); return {}; } }],
  giveUp: () => 0,
};

module.exports = { ...require('./wants_build.js'), ...require('./wants_believed.js'), ...require('./wants_lost.js'), ...require('./wants_trade.js'), ...require('./wants_secret.js'),
  ...require('./wants_made.js'), ...require('./wants_soul.js'), ...require('./wants_covet.js'), ...require('./wants_magic.js'), ...require('./wants_wonder.js'),
  leaveMarriage, goToLove, getChildren, winBackSpouse, findParent };
Object.defineProperty(module.exports, 'HEAT', { value: HEAT, enumerable: false });
Object.defineProperty(module.exports, 'TRADE', { value: TRADE, enumerable: false });
