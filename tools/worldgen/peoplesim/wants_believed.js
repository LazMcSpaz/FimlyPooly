/* wants_believed.js: someone who lived through a loss sees it coming again, and wants to be believed. Read by wants_data.js.
   Nobody knows whether it will come. The engine keeps watch for up to WAIT years, and the world's own floods, fires and sieges decide. */
const { rel } = require('./wants_build.js'), WAIT = 22;
const SIGHT = { flood: 'water', seaStorm: 'water', drowned: 'water', lostAtSea: 'water', townFire: 'fire', sicknessCame: 'sick', diedOfSickness: 'sick', townSacked: 'fall',
  diedInSiege: 'fall', famine: 'hungry', badHarvest: 'hungry' };
const COMES = { water: ['flood', 'seaStorm'], fire: ['townFire'], sick: ['sicknessCame', 'sicknessSpread'], fall: ['placeTaken', 'townSacked', 'siegeFailed'], hungry: ['badHarvest',
  'famine', 'rationing'] };
const VISION = { water: 'that the water will come back', fire: 'that the town will burn', sick: 'that the sickness is not finished', fall: 'that the town will fall',
  hungry: 'that hungry years are coming' };

function whySee(f, c) {
  const sight = SIGHT[f.verb]; if (!sight || !f.place) return [];
  const { P, V } = c, d = P(f.actor), ok = p => c.free(p) && c.grown(p) && p.place === f.place && !c.leaderish(p) && V(p, 'piety') > 1.1 && !p.prophet;
  const kin = d ? [...d.parents, ...d.children, d.spouse].filter(Boolean).map(P).filter(ok) : [], p = kin[0] || (d ? null : c.alive().filter(p => ok(p) && (!f.tfac
    || p.faction === f.tfac)).sort((x, y) => V(y, 'piety') - V(x, 'piety'))[0]);
  return p ? [{ p: p.id, about: null, at: f.place, other: d ? d.id : null, reason: 'vision', info: { sight, rel: d ? rel(p, d) : undefined, vision: VISION[sight] }, pull: d ? .22
    : f.verb === 'badHarvest' ? .08 : .3 }] : [];
}
const crowd = (c, n) => { c.w.crowd = (c.w.crowd || 0) + n; return { followers: c.w.crowd }; };
const lead = c => { const l = c.HELP.holderOf(c.w.at) && c.HELP.leaderOf(c.HELP.holderOf(c.w.at)); return l && l.id !== c.a.id && !c.close(c.a, l.id) ? l : null; };
const home = c => [c.a.spouse, ...c.a.children].map(c.P).find(q => c.free(q) && c.grown(q) && q.place === c.a.place && !c.leaderish(q)) || null;

const believed = {
  from: whySee, verbs: { believedSectOk: 'sectFounded' },
  starts: (w, c) => { c.P(w.who).prophet = true; },
  over: (a, t, w) => (a.place !== w.at ? 'Moved' : null), /* a warning for a town they no longer live in is over */
  ways: [
    { id: 'Market', can: () => true, score: c => .75 * c.V(c.a, 'honour'), chance: c => .18 + .2 * (c.a.charisma || 1), onOk: c => crowd(c, 8 + Math.floor(c.wr() * 30)) },
    { id: 'Leader', can: c => !!lead(c), score: c => .7 * c.V(c.a, 'order'), plan: c => ({ l: lead(c), say: { other: lead(c).id } }), chance: (c, p) => .3 * c.V(p.l,
      'piety') - .05 + (c.w.crowd ? .15 : 0), onOk: () => ({}) },
    { id: 'Fast', can: () => true, score: c => .4 * c.V(c.a, 'piety') + c.w.failed.length * .2, chance: c => .4, onOk: c => crowd(c, 15 + Math.floor(c.wr() * 40)) },
    { id: 'Family', can: c => !!home(c), score: c => .35 * c.V(c.a, 'kin') + c.w.failed.length * .2, plan: c => { const to = c.town(c.a); return to && { q: home(c), to,
      say: { other: home(c).id, orel: rel(c.a, home(c)), again: c.w.info.rel === rel(c.a, home(c)), to: to.name } }; }, chance: (c, p) => .2 + .25 * c.V(p.q, 'piety'),
      onOk: (c, f, p) => { c.move(c.a, p.to.name, p.to.holder); c.move(p.q, p.to.name, p.to.holder); return {}; } },
    { id: 'Sect', can: c => (c.w.crowd || 0) >= 25, score: c => 1.1, chance: () => .95, onOk: c => crowd(c, Math.floor(c.w.crowd * .6)) },
  ],
  more: (c, f) => /^(Market|Fast)$/.test(f.way),
  giveUp: c => .3 * c.w.failed.length - (c.w.crowd ? .25 : 0),
  onGiveUp: (c, f) => foretell(c, 'GaveUp'), follows: (c, f) => { foretell(c, f.way); return []; },
};
function foretell(c, how) { c.foretold(c.w, { verbs: COMES[c.w.info.sight], how, said: c.W.year, until: c.W.year + WAIT }); }
module.exports = { believed };
