/* wants_build.js: wanting to build something, as data. Read by wants_data.js; same shape as the wants there.
   Somebody is lost, or a town goes hungry, and one person wants the thing that would have stopped it. Or a parent leaves one half done.
   It takes a few parts' worth of work (DONE). Each way adds to it and costs something different; what one person spends, another may resent. */
const DONE = 2.4;
/* what would have stopped it, by people */
const THING = {
  drowned: { Horaro: 'a sea wall', '*': 'a stone bridge over the river' }, lostAtSea: { '*': 'a lighthouse' }, storm: { Horaro: 'a new harbour', '*': 'a sea wall' },
  siege: { '*': 'a watch-tower on the ridge' }, sick: { '*': 'a cistern cut in the rock' },
  ill: { '*': 'a house for the sick' }, sea: { '*': 'a sea wall' }, fire: { '*': 'a cistern cut in the rock' },
  hungry: { Horaro: 'a great boat-house', Roduro: 'a terraced hillside', '*': 'a covered market' }, childless: { Roduro: 'a great hall', Horaro: 'a stilt-walk between the islands',
    Qotiro: 'a sun-stair', Tadoro: 'a library' } };
const thing = (why, people) => THING[why][people] || THING[why]['*'];
const LOSS = { drowned: 'drowned', lostAtSea: 'lostAtSea', diedInSiege: 'siege', diedOfSickness: 'sick' };
const TOWN = { flood: 'drowned', townFire: 'fire', townSacked: 'siege', badHarvest: 'hungry', seaStorm: 'storm' };

const rel = (a, d) => { const w = (x, y) => (d.sex === 'F' ? x : y); return a.parents.includes(d.id) ? w('mother', 'father') : a.children.includes(d.id) ? w('daughter', 'son') : w('wife',
  'husband'); };
function whyBuild(f, c) {
  const out = [], { P, V } = c, there = (p, pl) => c.free(p) && c.grown(p) && p.place === pl && !c.leaderish(p);
  /* one loss, one of the family, one thing wanted over it */
  const has = (pl, what) => c.W.facts.some(g => g.verb === 'greatWorkDone' && g.place === pl && g.what === what) || c.W.wants.some(w => w.at === pl && w.info.what === what);
  const add = (p, why, o) => { const what = thing(f.coastal ? 'sea' : why, p.people);
    if (!has(f.place, what)) out.push({ p: p.id, about: null, at: f.place, reason: why, ...o, info: { what, ...(o.info || {}) } }); };
  if (LOSS[f.verb]) { const d = P(f.actor); /* one of the family, whoever cares most */
    const kin = d ? [...d.parents, ...d.children, d.spouse].filter(Boolean).map(P).filter(p => there(p, f.place)).sort((x, y) => V(y, 'kin') - V(x, 'kin')) : [];
    if (kin[0]) add(kin[0], f.verb === 'diedOfSickness' && /cough|sweat|sleep/.test(f.what || '') ? 'ill' : LOSS[f.verb], /* bad water is blamed for a flux or a fever only */
      { other: d.id, info: { rel: rel(kin[0], d), foe: f.tfac }, pull: f.verb === 'diedInSiege' ? .14 : .45 }); }
  if (TOWN[f.verb] && f.place) { const p = c.alive().filter(p => there(p, f.place) && (!f.tfac || p.faction === f.tfac) && p.coin > 20 * c.DAY * 10).sort((x, y) => V(y, 'mercy') + V(y,
    'order') - V(x, 'mercy') - V(x, 'order'))[0];
    if (p) add(p, TOWN[f.verb], { info: { foe: f.fac, kids: f.verb === 'badHarvest' ? p.children.map(P).filter(k => k && !k.died && !c.grown(k)).map(k => k.id) : undefined },
      pull: f.verb === 'badHarvest' ? .08 : .25 }); }
  if (f.verb === 'died' && f.actor) { const p = P(P(f.actor) && P(f.actor).spouse); /* widowed, and nobody to leave it to */
    if (p && there(p, f.place) && !p.children.some(i => P(i) && !P(i).died) && c.age(p) > c.PEOPLES[p.people].life * .35) add(p, 'childless', { other: f.actor, info: { rel: rel(p,
      P(f.actor)) }, pull: .22 }); }
  return out;
}
/* whoever at the place could pay for it, and how things stand between them */
function patron(c) {
  const q = c.alive().filter(q => c.free(q) && c.grown(q) && q.id !== c.a.id && q.place === c.w.at && q.coin > c.a.coin * 1.5 && !c.close(c.a, q.id) && q.id !== c.a.spouse).sort((x,
    y) => y.coin - x.coin)[0];
  return q || null;
}
const heirOf = (a, c) => a.children.map(c.P).find(k => c.free(k) && c.grown(k)) || null;
const step = n => (c, f) => { c.w.done += n; return { part: Math.min(3, Math.floor(c.w.done)), first: c.w.done === n }; };

const build = {
  from: whyBuild, verbs: { buildWanted: 'workBegun', buildStands: 'greatWorkDone', buildFell: 'workCollapsed', buildGaveUp: 'workStalled' },
  ready: () => true,
  stake: (a, t, c) => ({ heir: (heirOf(a, c) || {}).id }),
  ways: [
    { id: 'Coin', can: c => c.a.coin > c.DAY * 150, score: c => .65 * c.V(c.a, 'honour'), lack: true, plan: () => ({}), chance: () => .95,
      onOk: (c, f) => { const n = c.a.coin * .5; c.a.coin -= n; f.amount = Math.max(50, Math.round(n / 50) * 50); return step(1.2)(c, f); } },
    { id: 'Patron', can: c => !!patron(c), score: c => .8 * c.V(c.a, 'order'), plan: c => { const q = patron(c); return q && { q, say: { other: q.id, bad: c.L(q.id, c.a.id).griev >= 3 } }; },
      chance: (c, p) => .08 + .28 * c.V(p.q, 'mercy') - c.L(p.q.id, c.a.id).griev * .08, onNo: (c, f, p) => { (c.a.refused = c.a.refused || []).push(p.q.id); },
      onOk: (c, f, p) => { f.again = (c.a.refused || []).includes(p.q.id); p.q.coin *= .85; return step(1.4)(c, f); } },
    { id: 'Town', can: () => true, score: c => .6 * c.V(c.a, 'kin') + .1, chance: c => .28 + ((c.a.rep || {})[c.a.faction] || 0) * .05,
      onOk: (c, f) => { c.w.helped = true; return step(1)(c, f); } },
    { id: 'Land', can: c => !!heirOf(c.a, c), score: c => .35 * c.V(c.a, 'honour') + c.w.failed.length * .15 + (c.w.other ? .15 : 0), plan: c => ({ h: heirOf(c.a, c),
      say: { other: heirOf(c.a, c).id } }), chance: () => .9,
      onOk: (c, f, p) => { c.grudge(p.h, c.a, 3, f); return step(1.5)(c, f); } },
    { id: 'Hands', can: () => true, score: c => .3 + c.w.failed.length * .2, plan: c => ({ say: { helped: !!c.w.helped } }), chance: () => .75, onOk: step(.8),
      onNo: (c, f) => { if (c.wr() < .3) { c.kill(c.a); return { fatal: true }; } return {}; } },
    { id: 'Cheap', can: c => c.w.done >= 1 && c.w.reason !== 'fell', /* not twice */
      score: c => .2 * (2 - c.V(c.a, 'order')) + c.w.failed.length * .08, chance: () => .95, onOk: (c, f) => { c.w.risk += .4; return step(1.5)(c, f); } },
  ],  over: (a, t, w) => (w.at && a.place !== w.at ? 'Left' : null), /* they live elsewhere now */
  more: () => true, /* every step leads to another look at it; fate() says when it is over */
  /* enough has gone into it: does it stand? */
  fate: c => { if (c.w.done < DONE) return null; const i = c.w.info, falls = c.wr() < .05 + c.w.risk, lost = c.w.other && c.P(c.w.other);
    if (!falls) return { id: 'Stands', say: { what: i.what, size: 3, tags: 'gift', other: c.w.other || undefined, named: lost ? lost.name : undefined }, fx: () => { const r = c.a.rep
      || {}; r[c.a.faction] = Math.min(10, (r[c.a.faction] || 0) + 3); } };
    const dead = 2 + Math.floor(c.wr() * 11);
    return { id: 'Fell', say: { what: i.what, dead, size: 4, harm: 2, cheap: c.w.risk > 0 }, fx: () => { const r = c.a.rep || {}; r[c.a.faction] = Math.max(-10, (r[c.a.faction] || 0) - 2); },
      follows: () => [{ key: 'build', p: c.a.id, about: null, at: c.w.at, reason: 'fell', info: { what: i.what }, heat: 1.2 + 2 * c.V(c.a, 'honour') }] }; },
  giveUp: c => (c.w.wentWell ? 0 : .28 * c.w.failed.length),
  onGiveUp: (c, f) => { f.part = Math.min(3, Math.floor(c.w.done)); },
  heir: (a, w, c) => { const h = heirOf(a, c); return h && h.place === w.at && c.wr() < .7 * c.V(h, 'kin') ? { p: h.id, about: null, other: a.id, at: w.at, reason: 'left',
    info: { what: w.info.what, rel: a.sex === 'F' ? 'mother' : 'father', part: Math.min(3, Math.floor(w.done)) } } : null; },
};
module.exports = { build };
Object.defineProperty(module.exports, 'rel', { value: rel, enumerable: false });
