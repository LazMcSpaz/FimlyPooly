/* wants_makers.js: those who have a magical thing made for more than their own household. Read by wants_made.js, which holds the want itself (getMade).
   ruler: something happened to the town, and it is theirs to answer for; or they hold a seat that people say isn't rightly theirs. They can spend the taxes on it, or a prisoner.
   priest: somebody devout, in a town where too many have died. They can ask the whole town to help.
   mage: has done enough of other people's work to want something of their own that lasts. */
const words = s => s.split(' ');
const RULER = { raid: .04, townSacked: .09, flood: .14, badHarvest: .018, sicknessCame: .05, beastKill: .04 }, PRIEST = { sicknessCame: .16, flood: .3, drowned: .2, badHarvest: .05 };
const SHAKY = .8, DEVOUT = 1.12, PRACTISED = 2; /* how rightful a seat is thought, how strong a faith, how many workings */
function from(f, c, D, A) {
  const out = [], at = f.place && c.W.places[f.place], put = (p, role, pull, info) => { const qs = words(D.NEEDS[info.verb].q).filter(q => A.READ.has(q) && q !== 'remembers');
    out.push({ p: p.id, about: null, other: info.lost, reason: info.verb, pull, info: { q: qs[Math.floor(c.wr() * c.wr() * qs.length)], role, about: f.id, lost: info.lost, foeFac: info.foeFac } }); };
  const good = p => c.free(p) && c.grown(p), lost = /drowned|beastKill/.test(f.verb) ? (f.verb === 'drowned' ? f.actor : f.target) : undefined;
  if (f.verb === 'seat') { const p = c.P(f.actor); if (good(p) && (p.legit || 1) < SHAKY && c.fac(p).leader === p.id) put(p, 'ruler', .09, { verb: 'seat' }); return out; }
  if (/^magic(Mage)?Ok$|^magicMageOk$/.test(f.verb)) { const m = c.P(f.mage); if (good(m) && !c.leaderish(m) && (m.workings || 0) >= PRACTISED) put(m, 'mage', .15, { verb: 'masterwork' });
    return out; }
  if (!at || f.want) return out; const l = c.HELP.leaderOf(c.HELP.holderOf(f.place));
  if (RULER[f.verb] && l && good(l) && l.place === f.place && !(f.verb === 'townSacked' && l.faction === f.fac) /* not the one who sacked it
     */) put(l, 'ruler', RULER[f.verb], { verb: f.verb, lost, foeFac: f.fac && f.fac !== l.faction && /raid|townSacked/.test(f.verb) ? f.fac
    : undefined });
  if (PRIEST[f.verb]) { const p = c.alive().find(q => good(q) && q.place === f.place && q.id !== lost && !c.leaderish(q) && q.vals.piety > DEVOUT && q.faiths[0].dev > DEVOUT);
    if (p) put(p, 'priest', PRIEST[f.verb], { verb: f.verb, lost }); }
  return out; }

const is = (c, r) => c.w.info.role === r, purse = c => (c.fac(c.a) || {}).coin || 0;
const prisoner = c => (c.W.captives || []).map(c.P).find(q => q && !q.died && q.captive && q.captive.by === c.a.faction && c.grown(q) && c.W.factions[q.faction] && !c.W.factions[q.faction].gone);
/* the ways only they have; finish and mageFor are the want's own */
const ways = (finish, mageFor) => [
  { id: 'Order', can: c => is(c, 'ruler') && purse(c) > c.DAY * 600 && !!mageFor(c), lack: true, score: () => 1.1, plan: c => { const m = mageFor(c),
    n = Math.round(Math.min(purse(c) * (.06 + .12 * c.wr()), c.DAY * (900 + 2600 * c.wr())) / 10) * 10; return m && { m, n, say: { other: m.id, amount: n } }; }, chance: (c,
      p) => .75 + .05 * Math.min(4, p.m.workings || 0),
    onOk: (c, f, p) => { c.fac(c.a).coin -= p.n; p.m.coin += p.n * .5; return finish(c, f, p.m); }, onNo: (c, f, p) => { c.fac(c.a).coin -= p.n / 2; p.m.coin += p.n * .25; } },
  { id: 'Captive', can: c => is(c, 'ruler') && !!prisoner(c) && c.V(c.a, 'mercy') < 1.05, score: c => 1.7 - .9 * c.V(c.a, 'mercy') + c.w.failed.length * .2, plan: c => { const v = prisoner(c);
    return v && { v, say: { other: v.id, of: v.faction } }; }, chance: () => .8,
    onOk: (c, f, p) => { f.willing = false; const r = finish(c, f, mageFor(c) || c.a, p.v, 'killed'), v = p.v; v.diedOf = 'the making of ' + r.thing; c.killBy(v, c.a);
      c.fact({ verb: 'killOpen', actor: c.a.id, target: v.id, place: c.a.place, size: 6, harm: 6, tags: 'killOpen', fac: c.a.faction, tfac: v.faction, harmFaction: v.faction, byFac: c.a.faction,
        why: ['the making of ' + r.thing], cause: f.id, quiet: true }); const l = c.L(v.faction, c.a.faction); l.griev = Math.min(10, l.griev + 5); return r; },
    onNo: (c, f, p) => { c.grudge(p.v, c.a, 6, f); } },
  { id: 'Rite', can: c => is(c, 'priest'), score: c => .9 * c.V(c.a, 'piety'), plan: () => ({}), chance: () => .6, onOk: (c, f) => finish(c, f, mageFor(c) || c.a) },
];
module.exports = { from, ways };
