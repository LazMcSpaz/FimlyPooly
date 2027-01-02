/* wants_made.js: wanting something made by magic, and going to get it. Read by wants_data.js.
   Something happened to them, and no ordinary thing would answer it. They can pay a mage, try it alone, or put a person into it: a parent who is willing, an ancestor called back, or
   somebody killed for it. What it turns out to be is put together in made.js; what it does afterwards is in goals_made.js. */
const D = require('./made_data.js'), A = require('./made_acts.js'), MAKERS = require('./wants_makers.js');
const LOSS = /^(drowned|diedOfSickness|diedInSiege)$/, words = s => s.split(' ');
/* whose trouble it was, and who the enemy is */
function touched(f, c) {
  const at = p => c.free(p) && c.grown(p) && p.place === f.place, t = c.P(f.target), a = c.P(f.actor);
  if (/^kill|beastKill/.test(f.verb)) return t ? { lost: t, ps: [t.spouse, ...t.parents, ...t.children].map(c.P).filter(at), foe: f.verb === 'killOpen' ? a : null } : null;
  if (LOSS.test(f.verb)) return a ? { lost: a, ps: [a.spouse, ...a.parents, ...a.children].map(c.P).filter(at) } : null;
  if (f.verb === 'theft') return t ? { ps: [t].filter(at) } : null; if (f.verb === 'followedVentureLost') return a ? { ps: [a].filter(at) } : null;
  return { ps: c.alive().filter(p => at(p) && (!f.tfac || p.faction === f.tfac)) }; }
const PULL = { killHidden: .05, killOpen: .05, drowned: .12, diedOfSickness: .07, diedInSiege: .05, beastKill: .08, theft: .05, banditRaid: .012, raid: .03, townSacked: .06,
  sicknessCame: .08, flood: .15,
  badHarvest: .03, followedVentureLost: .08 };
const mageFor = c => { const ms = c.alive().filter(m => c.hasMagic(m) && c.free(m) && c.grown(m) && m.id !== c.a.id && (m.place === c.a.place || c.EXT.placeDist(m.place, c.a.place) <= 2));
  return ms.find(m => m.place === c.a.place) || ms[0] || null; };
const up = (p, n, c) => (p && n ? p.parents.map(c.P).filter(Boolean).flatMap(q => [q, ...up(q, n - 1, c)]) : []);
const old = c => up(c.a, 2, c).find(q => c.free(q) && q.place === c.a.place && !c.leaderish(q) && c.age(q) > c.PEOPLES[q.people].life * .65);
const ghost = c => up(c.a, 2, c).filter(q => q.died).sort((x, y) => y.vals.kin - x.vals.kin)[0];
const victim = c => c.alive().filter(q => c.free(q) && c.grown(q) && q.place === c.a.place && !c.leaderish(q) && c.stranger(q, c.a)).sort((x, y) => x.coin - y.coin)[0];

/* put it together, and write what it is into the fact that says how it was got */
function finish(c, f, maker, e, how) {
  const g = c.W.facts[c.w.info.about], t = c.P(c.w.info.lost), foe = c.P(c.w.info.foeId), pl = c.W.places[c.a.place];
  const o = c.EXT.addMade({ verb: c.w.reason, quality: c.w.info.q, who: c.a.name, whoId: c.a.id, place: c.a.place, coast: !!pl.coast, foe: foe ? foe.name : c.w.info.foeFac ? 'the people of '
    + c.w.info.foeFac : 'outlaws', foeFac: c.w.info.foeFac, foeId: c.w.info.foeId, dead: t ? t.name : null, deadId: t && t.id, sick: g && /sickness|flux|fever/.test(g.what || '') ? g.what
      : 'the flux',
    far: (c.HELP.liveTowns().filter(t => t.name !== c.a.place && t.holder !== c.a.faction)[c.W.year % 5] || { name: 'the coast' }).name, maker: { name: maker.name, people: maker.people },
      grand: !!c.w.info.role, skill: Math.min(1, .25 + (maker.workings || 0) * .1), essence: e ? { id: e.id, name: e.name, people: e.people,
      vals: e.vals, temper: e.temper,
      tie: 'kin', how, willing: f.willing !== false, years: e.died ? c.W.year - e.died : 0 } : null });
  if (!o) return {}; Object.assign(o, { seenWith: c.a.id, lastFac: c.a.faction, role: c.w.info.role, fact: f.id, last: f.id, want: c.w.id, root: c.w.root, about: c.w.info.about,
    dear: c.w.info.dear, madeBy: maker.id });
    return { made: o.id, thing: o.name,
    form: o.form,
    isPlace: o.isPlace, strength: o.size, tier: o.tier, does: o.says.does, costs: o.says.cost, goneWrong: o.says.wrong || undefined, soul: e
    ? e.id : undefined,
    manner: o.essence ? o.essence.manner : undefined, high: o.essence ? o.essence.high : undefined, size: o.size >= 4 ? 5 : 3 }; }

/* somebody it happened to, for their own household */
function ownHouse(f, c) { const need = D.NEEDS[f.verb], pull = PULL[f.verb]; if (!need || !pull || !f.place || f.want || !c.W.places[f.place] || (f.verb === 'banditRaid' && !f.first &&
  !f.big)) return [];
    const w = touched(f, c), ps = w && w.ps.filter(p => !c.leaderish(p)); if (!ps || !ps.length) return []; const p = ps[Math.floor(c.wr() * ps.length)];
    const qs = words(need.q).filter(q => A.READ.has(q) && (q !== 'remembers' || w.lost)); if (!qs.length) return [];
    const foeFac = f.fac && f.fac !== p.faction && !(w.lost && f.fac === w.lost.faction) && /raid|townSacked|diedInSiege/.test(f.verb) ? f.fac : null;    /* who in their own house it came close to */
    const near = [p.spouse, ...p.parents, ...p.children].map(c.P).filter(q => q && !q.died && !q.captive && q.place === p.place && c.age(q) > 12 && (q.id !== p.spouse || c.HELP.married(p)));
    const dear = near[Math.floor(c.wr() * near.length)];
    return [{ p: p.id, about: null, other: w.lost ? w.lost.id : undefined, reason: f.verb, pull: pull * .8, info: { dear: dear ? dear.id : undefined, blamed: (f.verb === 'killHidden' && f.shown &&
      f.shown !== f.actor) || undefined, killer: f.verb === 'killOpen' ?
      f.actor : undefined, q: qs[Math.floor(c.wr() * c.wr() * qs.length)],about: f.id, lost: w.lost ?
      w.lost.id : undefined, foeFac: foeFac || undefined, foeId: w.foe ? w.foe.id : undefined } }]; }

const getMade = {
  hush: /Wanted|Order|Captive|Rite|Hire|Alone|Elder|Call|Worked|Paid|Truth|GaveUp|CutShort|SetAside|Else/, /* all but a killing for it, and what a ruler does in the open */
  from: (f, c) => MAKERS.from(f, c, D, A).concat(ownHouse(f, c)),
  ready: (a, t, c) => !!c.EXT.addMade,
  ways: [
    { id: 'Hire', can: c => c.a.coin > c.DAY * 120 && !!mageFor(c), lack: true, score: c => .75 * c.V(c.a, 'order') + .1, plan: c => { const m = mageFor(c), n = Math.round(c.a.coin * .3 / 10) * 10;
      return m && { m, n, say: { other: m.id, amount: n } }; }, chance: (c, p) => .7 + .05 * Math.min(4, p.m.workings || 0), onOk: (c, f,
        p) => { c.a.coin -= p.n; p.m.coin += p.n; return finish(c, f, p.m); },
      onNo: (c, f, p) => { c.a.coin -= p.n / 2; p.m.coin += p.n / 2; } },
    { id: 'Elder', can: c => !!old(c), score: c => .45 * c.V(c.a, 'kin') + c.w.failed.length * .15, plan: c => { const e = old(c); return e && { e, say: { other: e.id } }; }, chance: (c,
      p) => .15 + .3 * c.V(p.e, 'kin'),
      onOk: (c, f, p) => { const r = finish(c, f, mageFor(c) || p.e, p.e, 'dying'); p.e.diedOf = 'going into ' + r.thing; c.kill(p.e); return r; } },
    { id: 'Call', can: c => !!ghost(c), score: c => .4 * c.V(c.a, 'piety') + c.w.failed.length * .15, plan: c => { const e = ghost(c); return e && { e, say: { other: e.id, years: c.W.year - e.died,
      willing: c.wr() < .2 + .3 * c.V(e, 'kin') } }; }, chance: () => .6,
      onOk: (c, f, p) => { const r = finish(c, f, mageFor(c) || c.a, p.e, 'called'); /* calling back somebody who did not agree is as bad as raising the dead */
        if (!f.willing) for (const q of c.alive().filter(q => q.id !== c.a.id && c.HELP.kin(q, p.e) && c.grown(q)).slice(0, 4)) { c.grudge(q, c.a, 3, f); r.shocked = (r.shocked
          || []).concat(q.id); } return r; } },
    { id: 'Alone', can: () => true, score: c => .35 * c.V(c.a, 'honour') + c.w.failed.length * .1, plan: () => ({}), chance: c => (c.hasMagic(c.a) ? .75 : .3), onOk: (c,
      f) => { c.a.workings = (c.a.workings || 0) + 1;
      return finish(c, f, c.a); } },
    { id: 'Take', can: c => c.w.failed.length > 0 && !!victim(c), score: c => 1.15 - .55 * c.V(c.a, 'mercy') - .35 * c.V(c.a, 'honour') + c.w.failed.length * .08,
      plan: c => { const v = victim(c); return v && { v, say: {
      other: v.id, vis: 'hidden' } }; }, chance: () => .65,
      onOk: (c, f, p) => { f.willing = false; const r = finish(c, f, mageFor(c) || c.a, p.v, 'killed'); p.v.diedOf = 'the making of ' + r.thing; c.killBy(p.v, c.a);
        c.fact({ verb: 'killHidden', actor: c.a.id, target: p.v.id, place: c.a.place, vis: 'hidden', size: 6, harm: 6, tags: 'killHidden', why: ['the making of ' + r.thing], cause: f.id,
          quiet: true }); return r; },
      onNo: (c, f, p) => { c.grudge(p.v, c.a, 6, f); } },
    ...MAKERS.ways(finish, mageFor),
  ],
  giveUp: c => .25 * c.w.failed.length,
};
module.exports = { getMade };
