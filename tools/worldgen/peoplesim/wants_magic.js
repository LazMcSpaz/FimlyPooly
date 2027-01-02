/* wants_magic.js: going to a mage (stage 4). Two wants for the engine in goals_wants.js:
   magic    - something they want that an ordinary way might also get. They mostly try that first; then they pay a mage, or try it alone. Whatever comes of it has a price, and it falls due
              afterwards on somebody or some place with a name. The workings themselves are rows in workings_*.js.
   setRight - what it did to somebody else, and what they do about it: find out who paid, face them, have it broken, tell everyone, or take it out on them.
   payBack  - a child who lived because of a bargain, grown up and told about it. */
const kit = require('./magic_kit.js');
const ROWS = { ...require('./workings_private.js'), ...require('./workings_rivals.js'), ...require('./workings_kin.js'), ...require('./workings_flight.js'), ...require('./workings_lords.js'),
  ...require('./workings_towns.js'),
  ...require('./workings_trade.js') };
const BEGUN = {}, USED = {};/* how often each has been asked for in this world: the one seen least is likelier, and a strange one soon becomes very unlikely */
const RATE = .07; /* magic stays a minority of what people do */
const V = kit.V, row = c => ROWS[c.w.info.row];
const rare = (k, r) => 1 / (1 + (USED[k] || 0) * (r.strange ? 4 : 1.2));
const mages = (c, p) => { const ms = c.alive().filter(m => c.hasMagic(m) && c.free(m) && c.grown(m) && m.id !== p.id && m.id !== (c.w || {}).about && m.id !== ((c.w || {}).info || {}).mage0 &&
  c.EXT.placeDist(m.place, p.place) <= 4);
  return ms.find(m => m.place === p.place) || ms[0] || null; };
/* how likely it is to go wrong: less with practice and on ground that suits it, never less than about one in twelve */
const wrongOdds = (c, m, r, alone) => Math.max(1 / 12, .32 - .05 * ((m && m.workings) || 0) - (r.ground && c.EXT.groundSuits(c.W.places[c.a.place], r.ground) ? .1 : 0) + (alone ? .15 : 0));

function worked(c, f, m, alone) {
  const k = kit(c), r = row(c), bad = c.wr() < wrongOdds(c, m, r, alone), i = c.w.info; USED[i.row] = (USED[i.row] || 0) + 1;
  Object.assign(i, { due: true, mage: m ? m.id : undefined, bad: bad || undefined, self: alone || undefined }); if (m) m.workings = (m.workings || 0) + 1;
  return { ...(bad ? r.wrong(k) : r.did(k)), wrong: bad || undefined, suits: (r.ground && c.EXT.groundSuits(c.W.places[c.a.place], r.ground)) || undefined };
}
const quiet = (c, say) => (row(c).secret ? { ...say, vis: 'hidden' } : say);

const magic = {  starts: (w, c) => { const k = w.info.row; w.info.nth = (BEGUN[k] = (BEGUN[k] || 0) + 1) + c.seed; },
  quick: w => !!ROWS[w.info.row].quick, /* some things can't wait a season */hush: /Wanted|Plain|Mage|Self|Price|GaveUp|CutShort|SetAside|Else/,
  from: (f, c) => { if (!f.place && !f.actor) return []; const k = kit(c), out = [];
    for (const [id, r] of Object.entries(ROWS)) for (const z of r.from(f, k) || []) { const p = c.P(z.p); if (!p || (p.wanted || []).includes('magic') || (c.leaderish(p) && !r.ruler)) continue;
      out.push({ ...z, pull: z.pull * RATE * rare(id, r) * (!r.lean || r.lean.includes(p.people) ? 1.2 : .7), info: { ...(z.info || {}), other: z.other, row: id } }); }
    return out; },
  ready: (a, t, c) => !!c.EXT.mark,
  ways: [
    { id: 'Plain', can: c => !!row(c).plain && !c.w.failed.length, score: () => .95, plan: () => ({}), chance: c => row(c).plain },
    { id: 'Mage', can: c => c.a.coin > c.DAY * 90 && !!mages(c, c.a), lack: true, score: c => .8 + .15 * V(c.a, 'order') + (c.w.failed.length ? .3 : 0),
      plan: c => { const m = mages(c, c.a); if (!m) return null; const n = Math.max(10, Math.round(c.a.coin * .2 / 10) * 10); /* whether the mage says what it will cost decides who is blamed */
        return { m, n, say: quiet(c, { mage: m.id, amount2: n, from: m.place === c.a.place ? undefined : m.place, warned: c.wr() < .25 + .3 * V(m, 'fair') }) }; },
      chance: (c, p) => .78 + .03 * Math.min(4, p.m.workings || 0), onOk: (c, f, p) => { c.a.coin -= p.n; p.m.coin += p.n; c.w.info.warned = p.say.warned; return worked(c, f, p.m, false); },
      onNo: (c, f, p) => { c.a.coin -= p.n / 2; p.m.coin += p.n / 2; } },
    { id: 'Self', can: () => true, score: c => .35 * V(c.a, 'honour') + (c.hasMagic(c.a) ? 1 : 0) + c.w.failed.length * .2, plan: c => ({ say: quiet(c, {}) }), chance: c => (c.hasMagic(c.a) ?
      .8 : .6),
      onOk: (c, f) => worked(c, f, null, !c.hasMagic(c.a)) },
  ],
  giveUp: c => .1 + .15 * c.w.failed.length + .1 * V(c.a, 'piety') * (c.w.failed.length ? 1 : 0),
  more: (c, f) => f.way !== 'Plain',
  next: (c, now) => (c.w.info.due && !row(c).delay ? now : null), /* most prices fall at once */
  wait: c => (c.w.info.due && row(c).delay ? row(c).delay(kit(c)) : 0), /* some prices take years to fall due */
  /* the price, which always falls, and always on somebody or somewhere with a name */
  fate: c => { if (!c.w.info.due) return null; const k = kit(c), gone = c.w.about && (!c.t || c.t.died) && !row(c).ends; /* some workings are the death of them
     */if (gone) return { id: 'Price', say: { late: true }, fx: () => { k.mark(c.a.id, 'unlucky'); } };
    const z = row(c).price(k); return { id: 'Price', say: { ...z.say, waited: row(c).delay ? true : undefined }, fx: f => { if (z.fx) z.fx(f); }, follows: () => (z.follows ? z.follows() : []) }; },
};

/* ---- what somebody else does about it ---- */
const gone = (c, key) => { const o = c.P(c.w.other); return o && !o.died ? c.EXT.marked(o.id, key) : null; };
const TAKEN = new Set(['mute', 'sleepless', 'soured', 'aged', 'handless', 'charmed']); /* what can pass from one person to another */
const undo = (c, f) => { const k = c.w.info.mark; if (k === 'fields') c.EXT.blight(c.w.info.hit, 0, 1, f.id); else { const m = gone(c, k); if (m) c.EXT.liftMark(m, f.id); const o = c.P(c.w.other);
  if (k === 'held' && o && !o.died) { o.diedOf = 'a death put off'; c.kill(o); } } };
const knows = c => !c.w.info.secret || c.w.info.known, cold = c => c.w.info.mark === 'forgets';
const feud = (c, f) => c.L(f.fac, f.tfac).griev > 3 || c.L(f.tfac, f.fac).griev > 3;
const setRight = {hush: /Wanted|Who|Ask|Break|Tell|Again|GaveUp|CutShort|SetAside|Else|Dead/,
  /* and what the guild did for one house to another (goals_contracts.js) */
  from: (f, c) => { if (f.verb !== 'contractDone' || f.wrong || !f.payer) return []; const k = kit(c), pay = c.P(f.payer); if (!pay || pay.died) return [];
    if (f.job === 'curse') { const z = k.resident(f.to); return z ? [{ p: z.id, about: pay.id, reason: 'fields', pull: .3, info: { feud: feud(c, f) || undefined,mark: 'fields', hit: f.to,
      secret: true } }] : []; }
    const v = f.job === 'haunt' && c.P(f.target), q = v && k.loves(v).find(x => c.grown(x)); return q ? [{ p: q.id, about: pay.id, other: v.id, reason: 'sleepless', pull: .4, info: { feud: feud(c,
      f) || undefined,mark: 'sleepless', other: v.id, secret: true } }] : []; },
  ready: (a, t, c) => !!t && !t.died && !c.leaderish(a),
  over: (a, t, w, c) => { const o = c.P(w.other); return o && o.died && o.id !== a.id ? 'Dead' : null; },
  ways: [
    { id: 'Who', can: c => !knows(c), score: () => 2, plan: () => ({}), chance: () => .6, onOk: (c, f) => { c.w.info.known = true; c.grudge(c.a, c.t, 4, f); } },
    { id: 'Again', can: cold, score: () => 1.2, plan: () => ({}), chance: c => .3 + .15 * V(c.t, 'kin'), onOk: (c, f) => { c.join(c.a, c.t); undo(c, f); return { wed: c.a.spouse === c.t.id }; } },
    { id: 'Ask', can: c => knows(c) && !cold(c) && c.t.id !== c.w.other, score: c => .9 * V(c.a, 'mercy'), plan: () => ({}), chance: c => .08 + .22 * V(c.t, 'fair'),
      onOk: (c, f) => { undo(c, f); c.calm(c.a, c.t); const m = kit({ ...c }); return { amount: m.pay(c.t, c.a, .2) }; } },
    { id: 'Break', can: c => !/^(drowned|beast|owed|named|field)$/.test(c.w.info.mark) && c.a.coin > c.DAY * 90 && !!mages(c, c.a), lack: false, score: c => .8 * V(c.a, 'order'), plan: c => {
      const m = mages(c, c.a); return m && { m, say: { mage: m.id } }; },
      chance: (c, p) => .4 + .04 * Math.min(5, p.m.workings || 0), onOk: (c, f, p) => { const k = kit(c), key = c.w.info.mark, back = knows(c) && !cold(c) && c.wr() < .5; undo(c, f);
        const n = k.pay(c.a, p.m, .2);
        const mk = key === 'forgets' ? 'cold' : TAKEN.has(key) ? key : 'unlucky'; k.mark(back ? c.t.id : p.m.id, mk, { cause: f.id, until: c.W.year + 9 }); return { amount: n, back, took: mk }; } },
    { id: 'Tell', can: c => knows(c) && !cold(c), score: c => .7 * V(c.a, 'fair'), plan: () => ({}), chance: () => .6, onOk: (c, f) => { const k = kit(c); k.fame(c.t, -5);
      const go = c.wr() < .5 && !c.leaderish(c.t) && c.town(c.t);
      if (go) c.move(c.t, go.name, go.holder); return { went: go ? go.name : undefined }; } },
    { id: 'Blade', can: c => knows(c) && !cold(c), score: c => 1.2 - .75 * V(c.a, 'mercy') + c.w.failed.length * .12, plan: () => ({ say: { vis: 'hidden' } }), chance: () => .5,
      onOk: (c, f) => { c.fact({ verb: 'killHidden', actor: c.a.id, target: c.t.id, place: c.t.place, vis: 'hidden', size: 6, harm: 6, tags: 'killHidden', why: ['a working'], cause: f.id,
        quiet: true });
        c.killBy(c.t, c.a); return { fatal2: true }; }, onNo: (c, f) => { c.grudge(c.t, c.a, 6, f); } },
  ],
  more: (c, f) => f.way === 'Who',
  giveUp: c => .3 + .2 * c.w.failed.length,
};
const payBack = {
  ready: (a, t) => !!t && !t.died, over: (a, t) => (!t || t.died ? 'Dead' : null),
  ways: [{ id: 'Work', can: c => !c.leaderish(c.a), score: c => .9 * V(c.a, 'fair'), plan: () => ({}), chance: () => .6, onOk: c => { c.calm(c.t, c.a); if (c.t.place !== c.a.place) c.move(c.a,
    c.t.place, c.t.faction);
    return {}; } },
  { id: 'Coin', can: c => c.a.coin > c.DAY * 60, score: c => .7 * V(c.a, 'order'), plan: () => ({}), chance: c => .2 + .25 * V(c.t, 'mercy'), onOk: c => { c.calm(c.t, c.a);
    return { amount: kit(c).pay(c.a, c.t, .5) }; } }],
  giveUp: c => .3 * c.w.failed.length,
};
module.exports = { magic, setRight, payBack };
Object.defineProperty(module.exports, 'ROWS', { value: ROWS, enumerable: false });
Object.defineProperty(module.exports, 'USED', { value: USED, enumerable: false });
