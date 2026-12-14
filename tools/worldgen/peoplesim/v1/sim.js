// People-first history sim, prototype 1. Design: Gahturiyu project docs claude/people-sim-*.md
// People act; factions choose what their people push for; everything goes into a coded log of facts;
// news spreads by who saw it and who talks; a word table turns the log into a readable timeline.
// node sim.js [seed] [endYear]  -> out/timeline_<seed>.md, out/log_<seed>.json
const fs = require('fs');
const { PEOPLES, TAGS, LEAN, PLACES, FACTIONS, ARRIVALS } = require('./data');

const SEED = +(process.argv[2] || 1), END = +(process.argv[3] || 450), START = 300;
let s0 = SEED >>> 0;
const rnd = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wpick = items => { const tot = items.reduce((s, i) => s + Math.max(0, i.w), 0); if (tot <= 0) return null; let r = rnd() * tot; for (const i of items) { r -= Math.max(0, i.w); if (r <= 0) return i; } return items[items.length - 1]; };
const mult = (...ws) => clamp(ws.reduce((a, b) => a * b, 1), 0.25, 4); // weights centred on 1.0, clamped

// ---------------- world ----------------
const SETTLED = {};
const W = { year: START, season: 1, persons: new Map(), factions: {}, places: {}, links: {}, facts: [], nid: 1 };
let ALIVE = null; const alive = () => ALIVE || (ALIVE = [...W.persons.values()].filter(p => !p.died));
const P = id => W.persons.get(id);
const age = p => W.year - p.born;
const L = (a, b) => (W.links[a + '|' + b] = W.links[a + '|' + b] || { trust: 3, fear: 0, griev: 0, debts: [] });
const peek = (a, b) => W.links[a + '|' + b] || { trust: 3, fear: 0, griev: 0, debts: [] };
const fac = p => W.factions[p.faction];
const members = f => alive().filter(p => p.faction === f.name);
const adults = f => members(f).filter(p => age(p) >= PEOPLES[p.people].adult);

const USED = new Set();
function newName(people) { const n = PEOPLES[people].names; let x; for (let i = 0; i < 40; i++) { x = pick(n.a) + pick(n.b) + (rnd() < .6 ? pick(n.c) : ''); if (!USED.has(people + x)) break; x = pick(n.a) + pick(n.b) + pick(n.b) + pick(n.c); if (!USED.has(people + x)) break; } USED.add(people + x); return x; }
function dev() { return rnd() < .85 ? (rnd() * .4 - .2) : (rnd() * .8 - .4); }
function makePerson(o) {
  const pp = PEOPLES[o.people];
  const p = {
    id: 'p' + W.nid++, name: o.name || newName(o.people), people: o.people, sex: o.sex || (rnd() < .5 ? 'F' : 'M'),
    born: o.born, died: null, faction: o.faction, place: o.place, house: o.house,
    faiths: [{ faith: pp.faith, dev: clamp(1 + dev(), .5, 1.5) }],
    vals: Object.fromEntries(Object.entries(pp.values).map(([k, v]) => [k, clamp(+(v + dev()).toFixed(2), .4, 1.8)])),
    charisma: clamp(1 + dev(), .5, 1.5), defiance: clamp(1 + dev() * 1.5, .4, 1.8),
    temper: wpick(Object.entries(pp.temper).map(([k, w]) => ({ k, w }))).k,
    coin: o.coin || 10, estate: o.estate || 10, retainers: o.retainers || 0, needs: { standing: 3 },
    offices: [], legit: 1, spouse: null, parents: o.parents || [], children: [], rep: {}, goals: [], knows: new Set(), role: o.role || '',
  };
  W.persons.set(p.id, p); ALIVE = null; return p;
}
const QH = new Set(PEOPLES.Qotiro.houses);
const full = p => p.name + (QH.has(p.house) ? ' ' + p.house : p.house.startsWith('of ') ? ' ' + p.house : / Line$/.test(p.house) ? ' of the ' + p.house : ' of the ' + p.house + ' House');

// ---------------- the log ----------------
// A fact: one thing that happened. truth = who really did it; shown = who it is believed to be (differs when framed).
function fact(o) {
  const f = { id: W.facts.length, y: W.year, s: W.season, size: 1, vis: 'public', why: [], cause: CURGOAL ? CURGOAL.causeId : undefined, ...o };
  f.shown = ('shown' in o) ? o.shown : f.actor;
  const snap = id => { const p = P(id); return p ? { name: full(p), faction: p.faction, leader: (W.factions[p.faction] || {}).leader === p.id } : null; };
  f.snap = { actor: snap(f.actor), target: snap(f.target), other: snap(f.other), shown: snap(f.shown), helper: snap((f.helpers || [])[0]) };
  f.fac = f.fac || (P(f.actor) || {}).faction; f.tfac = f.tfac || (P(f.target) || {}).faction;
  f.knowers = new Set(); f.publicIn = new Set(); f.hushed = {}; f.truthKnowers = new Set([f.actor, ...(f.helpers || [])].filter(Boolean));
  const add = id => { if (id && P(id) && !P(id).died) { f.knowers.add(id); P(id).knows.add(f.id); } };
  add(f.actor); (f.helpers || []).forEach(add);
  if (f.target && P(f.target)) add(f.target);
  if (f.vis === 'public' && f.place) { f.publicIn.add(f.place); for (const p of alive()) if (p.place === f.place) add(p.id); landEffects(f, f.place); }
  else if (f.vis === 'private') (f.witnesses || []).forEach(add);
  W.facts.push(f); return f;
}
// when-known effects: reputation of the believed doer among each faction present in that place, read through their values
function landEffects(f, place) {
  if (!f.tags || !f.shown) return;
  const doer = P(f.shown); if (!doer) return;
  const readers = new Set(alive().filter(p => p.place === place).map(p => p.faction));
  for (const fn of readers) {
    const fp = W.factions[fn]; if (!fp) continue;
    const vals = PEOPLES[fp.people].values;
    const d = Object.entries(TAGS[f.tags] || {}).reduce((s, [k, v]) => s + v * (vals[k] || 1), 0) * f.size * 0.5;
    doer.rep[fn] = clamp((doer.rep[fn] || 0) + d, -10, 10);
  }
  // grievance of the victim's kin and faction toward the believed doer
  if (f.harm && f.target) {
    const v = P(f.target);
    if (v) { for (const k of kin(v)) L(k.id, doer.id).griev = clamp(L(k.id, doer.id).griev + f.harm * .7, 0, 10); L(v.faction, doer.faction).griev = clamp(L(v.faction, doer.faction).griev + f.harm * .4, 0, 10); }
  }
  if (f.harmFaction) L(f.harmFaction, doer.faction).griev = clamp(L(f.harmFaction, doer.faction).griev + f.size * .6, 0, 10);
}
function kin(p) { const ids = new Set([...p.parents, ...p.children, p.spouse].filter(Boolean)); for (const par of p.parents) for (const c of (P(par) || { children: [] }).children) ids.add(c); ids.delete(p.id); return [...ids].map(P).filter(k => k && !k.died); }

// ---------------- setup ----------------
for (const pl of PLACES) W.places[pl.name] = { ...pl, holder: null, lord: null, food: 3, size: pl.empty ? 0 : 4000 };
function addFaction(def, year) {
  const f = { ...def, food: 3, goals: [], leader: null, council: [], size: def.size || 0, wars: new Set(), withheld: {} };
  W.factions[f.name] = f;
  for (const pn of def.places) { W.places[pn].holder = f.name; W.places[pn].people = def.people; f.size += W.places[pn].size; }
  const pp = PEOPLES[def.people];
  const taken = new Set(alive().map(p => p.house)); const houses = pp.houses.filter(h => !taken.has(h)).slice(0, def.places.length > 2 ? 4 : 3);
  // each house: a head, spouse, 1-3 adult children; heads hold the leading seats
  for (const h of houses) {
    const home = def.places.length ? pick(def.places) : null;
    const headSex = pp.leaderSex || (rnd() < .5 ? 'F' : 'M');
    const head = makePerson({ people: def.people, faction: f.name, place: home, house: h, sex: headSex, born: year - Math.floor(pp.life * (.45 + rnd() * .35)), coin: 40 + rnd() * 60, estate: 40 + rnd() * 80, retainers: 10 + Math.floor(rnd() * 20), role: 'head' });
    const sp = makePerson({ people: def.people, faction: f.name, place: home, house: h, sex: headSex === 'F' ? 'M' : 'F', born: head.born + Math.floor(rnd() * 10 - 5) });
    head.spouse = sp.id; sp.spouse = head.id;
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) { const c = makePerson({ people: def.people, faction: f.name, place: home, house: h, born: year - pp.adult - Math.floor(rnd() * pp.life * .25), parents: [head.id, sp.id], coin: 10, estate: 5, retainers: rnd() < .4 ? 4 : 0 }); head.children.push(c.id); sp.children.push(c.id); }
  }
  for (const pn of def.places) { const lord = members(f).filter(p => p.role === 'head').sort((a, b) => b.estate - a.estate)[def.places.indexOf(pn) % 3]; if (lord) W.places[pn].lord = lord.id; }
  seatLeader(f, true);
  return f;
}
// Offices: the leading seat. Filled by the people's custom: council = eldest house head; sole = by people's leader custom; rotating = a new speaker each year.
function seatLeader(f, quiet) {
  const heads = adults(f).filter(p => p.role === 'head' || p.offices.includes('council'));
  const pp = PEOPLES[f.people];
  let cand = adults(f).filter(p => !pp.leaderSex || p.sex === pp.leaderSex);
  if (!cand.length) cand = adults(f);
  if (!cand.length) cand = members(f).sort((a, b) => a.born - b.born).slice(0, 1);
  if (!cand.length && (f.size > 500 || f.places.length)) { const pp = PEOPLES[f.people]; const home = f.places[0] || null; const used = new Set(alive().map(p => p.house)); const house = pp.houses.find(h => !used.has(h)) || pick(pp.houses); const head = makePerson({ people: f.people, faction: f.name, place: home, house, sex: pp.leaderSex || (rnd() < .5 ? 'F' : 'M'), born: W.year - pp.adult - Math.floor(rnd() * pp.life * .3), coin: 30, estate: 30, retainers: 8, role: 'head' }); const sp = makePerson({ people: f.people, faction: f.name, place: home, house, sex: head.sex === 'F' ? 'M' : 'F', born: head.born }); head.spouse = sp.id; sp.spouse = head.id; fact({ verb: 'rise', actor: head.id, fac: f.name, place: home, size: 3 }); cand = [head]; }
  if (!cand.length) { if (!f.gone) { f.gone = true; for (const pn of f.places) W.places[pn].holder = null; f.places = []; fact({ verb: 'gone', fac: f.name, place: null, size: 6 }); } return; }
  let next;
  if (f.gov === 'council') next = (heads.length ? heads : cand).sort((a, b) => a.born - b.born)[0];
  else if (f.gov === 'sole') next = cand.sort((a, b) => (b.faiths[0].dev * b.charisma * b.legit) - (a.faiths[0].dev * a.charisma * a.legit))[0];
  else next = pick(cand);
  const prev = f.leader && P(f.leader);
  if (prev) prev.offices = prev.offices.filter(o => o !== 'leader');
  f.leader = next.id; f.vacant = false; next.offices.push('leader');
  f.council = (heads.length ? heads : cand).sort((a, b) => a.born - b.born).slice(0, 4).map(p => p.id);
  if (!quiet && !(prev && prev.id === next.id)) fact({ verb: 'seat', actor: next.id, place: next.place, faction: f.name, size: f.gov === 'rotating' ? 0 : 1, how: f.gov });
}
for (const d of FACTIONS) addFaction(d, START);

// ---------------- influence and pull ----------------
const SEAT = { leader: 3, council: 1.6 };
function infl(p) {
  const f = fac(p); if (!f) return 0;
  let auth = p.id === f.leader ? SEAT.leader : f.council.includes(p.id) ? SEAT.council : p.role === 'head' ? 1.2 : 0.6;
  if (f.gov === 'sole' && p.id === f.leader) auth *= 2;
  if (f.gov === 'rotating') auth = Math.sqrt(auth);
  if (f.size < 5000 && p.id === f.leader) auth *= 1.5; // small groups: leaders count for more
  return mult(auth, p.charisma, 1 + p.estate / 150, 1 + (p.rep[f.name] || 0) / 15, p.legit);
}
function strength(f) {
  const ms = members(f);
  const ret = ms.filter(p => !(p.sittingOut > W.year)).reduce((s, p) => s + p.retainers, 0);
  const levy = f.size * 0.02 * clamp(1 - f.food / 15, .3, 1);
  return ret + levy + f.coin / 5;
}

// what a grievance is about: the latest wrong the target's side did to us (as we believe it)
const WRONG = { killHidden: f => 'the secret killing of ' + nameOf(f.target), killOpen: f => 'the killing of ' + nameOf(f.target), placeTaken: f => 'the taking of ' + f.place, raid: f => 'the raid on ' + f.place, withhold: () => 'the trade stoppage', landRefused: () => 'being refused land', bloodPriceRefused: () => 'a refused blood-price', siegeFailed: f => 'the attack on ' + f.place, usurp: f => 'the murder of ' + nameOf(f.target), attackFail: f => 'the attempt on ' + nameOf(f.target), duelDeath: f => 'the death of ' + nameOf(f.target) + ' in a duel', elope: f => 'the elopement of ' + nameOf(f.target) };
const nameOf = id => (P(id) ? P(id).name + (P(id).people === 'Qotiro' ? ' ' + P(id).house : ' of the ' + P(id).house.replace(/^of the /, '')) : 'someone');
function causeP(pid, tid) { LASTCAUSE = null; for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (!WRONG[f.verb] && f.verb !== 'duelRefused' && f.verb !== 'urgeSeat' && f.verb !== 'hushThreat') continue; const mine = f.target === pid || kin(P(pid)).some(k => k.id === f.target) || (f.target && P(f.target) && P(f.target).spouse === pid); if (mine && f.shown === tid && P(pid).knows.has(f.id)) return (LASTCAUSE = f.id, f.y) + ': ' + (WRONG[f.verb] ? WRONG[f.verb](f) : f.verb === 'urgeSeat' ? 'a challenge for the seat' : f.verb === 'hushThreat' ? 'being threatened into silence' : 'a refused duel'); } return null; }
let LASTCAUSE = null, CURGOAL = null;
function causeOf(fname, target) { LASTCAUSE = null; for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (!WRONG[f.verb]) continue; const vic = f.harmFaction === fname || (P(f.target) && P(f.target).faction === fname); const by = P(f.shown) && P(f.shown).faction === target; if (vic && by && f.publicIn.size && f.y > (SETTLED[fname + '|' + target] || 0)) { LASTCAUSE = f.id; return f.y + ': ' + WRONG[f.verb](f); } } return null; }

// ---------------- goals ----------------
// who: 'p' person, 'f' faction (gap 2). maxAge in seasons and give-up tests (gap 1).
const GOALS = {
  avenge: { who: 'both', maxAge: 16, done: (a, g) => grievOf(a, g.target) < 2.5, gone: g => isGone(g.target) },
  food: { who: 'f', maxAge: 8, done: a => a.food < 4 },
  home: { who: 'f', maxAge: 40, done: a => a.places.length > 0 },
  takePlace: { who: 'f', maxAge: 16, done: (a, g) => W.places[g.target].holder === a.name, gone: g => g.tf && W.places[g.target].holder !== g.tf },
  peace: { who: 'f', maxAge: 12, done: (a, g) => grievOf(a, g.target) < 2 && !a.wars.has(g.target) },
  marry: { who: 'p', maxAge: 20, done: a => !!a.spouse },
  seat: { who: 'p', maxAge: 12, done: a => a.offices.includes('leader') },
  remove: { who: 'p', maxAge: 16, done: (a, g) => isGone(g.target), gone: g => isGone(g.target) },
  standing: { who: 'p', maxAge: 10, done: a => (a.rep[a.faction] || 0) > 3 },
  truth: { who: 'p', maxAge: 16, done: (a, g) => !!W.facts[g.target].revealed },
  hush: { who: 'p', maxAge: 8, done: (a, g) => spreadOf(W.facts[g.target]) <= 2 },
};
const isGone = t => (t && P(t) ? !!P(t).died : t && W.factions[t] ? W.factions[t].gone : false);
function grievOf(a, t) { const ak = a.id || a.name, tk = P(t) ? t : t; let g = peek(ak, tk).griev; if (W.factions[t] && a.faction) g = Math.max(g, peek(a.faction, t).griev); return g; }
const spreadOf = f => [...f.knowers].filter(id => id !== f.actor && !(f.helpers || []).includes(id)).length;

function addGoal(a, type, target, why, extra) {
  if (a.goals.length >= 3 || a.goals.some(g => g.type === type && g.target === target)) return null;
  const g = { type, target, since: W.year * 4 + W.season, why, plan: null, step: 0, ...extra };
  a.goals.push(g); return g;
}

// ---------------- recipes ----------------
// Each recipe: goal, key, who, time (seasons), cost (coin), ok(actor, goal), steps: [fn(actor, goal) -> 'next'|'done'|'fail'|'wait']
// Score = leaning(people) x situation weights / time-and-cost penalty (gap 3).
const R = [];
const recipe = r => R.push(r);
const peopleOf = a => a.people;
const lean = (key, a) => (LEAN[key] || {})[peopleOf(a)] || 1;
const coinOf = a => a.coin;
const leaderOf = a => { if (a.id) return a; const l = a.leader && P(a.leader); if (l && !l.died) return l; return { id: null, vals: PEOPLES[a.people].values, temper: 'wary', retainers: 0, faction: a.name, place: a.places[0] || null, coin: a.coin, rep: {} }; };
const fname = t => (W.factions[t] ? t : P(t) ? full(P(t)) : t);
const targetFaction = t => (W.factions[t] ? W.factions[t] : P(t) ? fac(P(t)) : null);
const pickVictim = (t, hurt) => { if (P(t)) return P(t); const f = W.factions[t]; const ms = members(f).filter(p => age(p) >= 12); return hurt ? ms.sort((a, b) => infl(b) - infl(a))[Math.min(ms.length - 1, 1 + Math.floor(rnd() * 3))] : pick(ms); };

// --- avenge
recipe({ goal: 'avenge', key: 'avenge.bloodForBlood', who: 'both', time: 2, cost: 5,
  w: (a, g) => mult(TEMPER_W(leaderOf(a), 'hard', 1.5), leaderOf(a).vals.honour, strengthRatio(a, g.target)),
  steps: [(a, g) => { // attack: open if honour high and little to fear, hidden otherwise
    const doer = a.id ? a : (adults(a).filter(p => p.id !== a.leader).sort((x, y) => (y.retainers * y.vals.honour) - (x.retainers * x.vals.honour))[0] || leaderOf(a)); const v = pickVictim(g.target, true); if (!v || !doer.id) return 'fail';
    const hidden = doer.vals.honour < 1.1 || peek(doer.faction, v.faction).fear > 4 || rnd() < .35;
    const hand = hidden && rnd() < .6 ? hireHand(doer, v) : null;
    if (hidden && !g.frameOn && rnd() < .3) { const sc = alive().find(p => p.faction !== doer.faction && p.faction !== v.faction && peek(v.faction, p.faction).griev + peek(v.faction, p.faction).fear > 1.5); if (sc) g.frameOn = sc.id; }
    const s = (doer.retainers + 5) * (hidden ? 1.5 : 1), d = v.retainers + 3;
    const win = rnd() < s / (s + d);
    const frameOn = hidden && g.frameOn ? g.frameOn : null;
    if (win) { kill(v, doer.id); fact({ verb: hidden ? 'killHidden' : 'killOpen', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'hidden' : 'public', size: 6, harm: 6, tags: hidden ? 'killHidden' : 'killOpen', helpers: hand ? [hand.id] : [], shown: frameOn || (hidden ? null : doer.id), why: g.why, goalOf: a.name || a.id }); settle(a, g.target, 5); return 'done'; }
    fact({ verb: 'attackFail', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'private' : 'public', witnesses: [v.id], size: 3, tags: 'attackOpen', why: g.why }); doer.retainers = Math.max(0, doer.retainers - 3); return 'fail';
  }] });
recipe({ goal: 'avenge', key: 'avenge.duel', who: 'p', time: 1, cost: 0,
  ok: (a, g) => P(g.target) && PEOPLES[a.people].duels,
  w: a => mult(a.vals.honour, TEMPER_W(a, 'hard', 1.4)),
  steps: [(a, g) => {
    const v = P(g.target); const accepts = rnd() < clamp(v.vals.honour * .55, .1, .95);
    if (!accepts) { fact({ verb: 'duelRefused', actor: v.id, target: a.id, place: a.place, size: 3, tags: 'duelRefused', why: ['challenged by ' + a.name] }); settle(a, g.target, 3); return 'done'; }
    const aw = rnd() < .5 + (a.retainers - v.retainers) / 200; const [win, lose] = aw ? [a, v] : [v, a];
    const toDeath = PEOPLES[a.people].duels && rnd() < .5;
    if (toDeath) kill(lose, win.id);
    fact({ verb: toDeath ? 'duelDeath' : 'duel', actor: a.id, target: v.id, winner: win.id, place: a.place, size: toDeath ? 6 : 3, tags: 'duelWin', shown: win.id, why: g.why });
    settle(a, g.target, aw ? 6 : 1); return 'done';
  }] });
recipe({ goal: 'avenge', key: 'avenge.bloodPrice', who: 'both', time: 2, cost: 0,
  w: (a, g) => mult(leaderOf(a).vals.fair, strengthRatio(a, g.target)),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    const payer = P(g.target) || leaderOf(tf); const ask = Math.round(10 + grievOf(a, g.target) * 6);
    const fearIt = peek(payer.faction, a.faction || a.name).fear + strengthRatio(a, g.target) * 2;
    const pays = (payer.coin || tf.coin) >= ask && rnd() < clamp((payer.vals.fair + fearIt / 6) * .45, .05, .9);
    if (pays) { moveCoin(payer.coin >= ask ? payer : tf, a, ask); clearAvenge([a, ...(a.name ? members(a) : [])], [g.target]); { const an = a.name || a.faction; SETTLED[an + '|' + tf.name] = W.year; L(an, tf.name).griev = Math.min(1.5, L(an, tf.name).griev); } if (a.id) L(a.id, g.target).griev = Math.min(1, L(a.id, g.target).griev); fact({ verb: 'bloodPrice', fac: tf.name, tfac: a.name || a.faction, actor: payer.id, target: leaderOf(a).id, place: leaderOf(a).place, size: 3, tags: 'bloodPricePaid', amount: ask, why: g.why }); settle(a, g.target, 6); return 'done'; }
    fact({ verb: 'bloodPriceRefused', fac: tf.name, tfac: a.name || a.faction, actor: payer.id, target: leaderOf(a).id, place: payer.place, size: 3, amount: ask, why: g.why, harmFaction: a.faction || a.name });
    return 'fail';
  }] });
recipe({ goal: 'avenge', key: 'avenge.arbiter', who: 'both', time: 3, cost: 10,
  ok: (a, g) => alive().some(p => p.people === 'Tadoro' && age(p) > 30) && !W.facts.slice(-300).some(f => f.verb === 'arbiter' && f.tfac === (a.name || a.faction) && f.ofac === (targetFaction(g.target) || {}).name && W.year - f.y < 5),
  w: (a, g) => mult(leaderOf(a).vals.order, leaderOf(a).vals.fair, (W.factions['the Lamp College'] && peek(a.faction || a.name, 'the Lamp College').trust > 2) ? 1.2 : .8),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    const arb = alive().filter(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== tf.name && p.faction !== (a.name || a.faction)).sort((x, y) => (y.vals.fair) - (x.vals.fair))[0]; if (!arb) return 'fail';
    // the arbiter rules on the truth only if the truth is known to them; otherwise on the public version
    const wrong = W.facts.filter(f => f.harm && f.shown && (P(f.shown) || {}).faction === tf.name && P(f.target) && P(f.target).faction === (a.faction || a.name)).pop();
    const guilty = wrong && (wrong.shown === wrong.actor || arb.knows.has(wrong.id) && arb.learned && arb.learned.has(wrong.id));
    const accepted = rnd() < clamp(leaderOf(tf).vals.order * .6, .1, .9);
    fact({ verb: 'arbiter', tfac: a.name || a.faction, ofac: tf.name, actor: arb.id, target: leaderOf(a).id, other: leaderOf(tf).id, place: arb.place, size: 3, tags: 'arbiter', ruling: guilty ? 'guilty' : 'notGuilty', accepted, why: g.why });
    if (guilty && accepted) { moveCoin(tf, a, 30); settle(a, g.target, 7); L(tf.name, a.faction || a.name).griev += 1; return 'done'; }
    if (!guilty) { settle(a, g.target, 2); L(a.faction || a.name, arb.id).griev += 2; return 'done'; }
    return 'fail';
  }] });
recipe({ goal: 'avenge', key: 'avenge.withhold', who: 'f', time: 4, cost: 0, ok: (a, g) => { const tf = targetFaction(g.target); return tf && !(tf.withheld[a.name] > 0) && !W.facts.slice(-200).some(f => f.verb === 'withhold' && f.fac === a.name && f.tfac === tf.name && W.year - f.y < 4); },
  w: a => mult(leaderOf(a).vals.fair < 1.2 ? 1 : .8, TEMPER_W(leaderOf(a), 'wary', 1.3)),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    tf.withheld[a.name] = 6; // six seasons
    const what = { Horaro: 'stopped the morning boats to', Roduro: 'withdrew its Stone Tenders from', Tadoro: 'closed its exchange houses to', Qotiro: 'stopped its mess-hall trade with' }[a.people];
    fact({ verb: 'withhold', tfac: tf.name, fac: a.name, actor: a.leader, target: leaderOf(tf).id, place: P(a.leader).place, size: 3, tags: 'withhold', what, why: g.why, harmFaction: tf.name });
    settle(a, g.target, 3); return 'done';
  }] });

// --- food (faction)
recipe({ goal: 'food', key: 'food.trade', who: 'f', time: 1, cost: 30, ok: a => a.coin >= 30,
  w: a => mult(leaderOf(a).vals.fair),
  steps: [a => { const partner = Object.values(W.factions).filter(f => f !== a && !f.gone && f.food < 5 && !a.wars.has(f.name) && !a.withheld[f.name]).sort((x, y) => peek(a.name, y.name).trust - peek(a.name, x.name).trust)[0]; if (!partner) return 'fail'; moveCoin(a, partner, 30); a.food = Math.max(0, a.food - 4); L(a.name, partner.name).trust += .3; L(partner.name, a.name).trust += .3; fact({ verb: 'tradeGrain', fac: a.name, actor: a.leader, target: partner.leader, place: P(a.leader).place, size: 1, vis: 'private' }); return 'done'; }] });
recipe({ goal: 'food', key: 'food.ask', who: 'f', time: 1, cost: 0,
  w: a => mult(1 / leaderOf(a).vals.honour),
  steps: [a => { const giver = Object.values(W.factions).filter(f => f !== a && !f.gone && f.food < 4 && !a.wars.has(f.name)).sort((x, y) => peek(y.name, a.name).trust - peek(x.name, a.name).trust)[0]; if (!giver) return 'fail'; const lead = leaderOf(giver); const yes = rnd() < clamp((lead.vals.mercy + lead.vals.outsiders - 1) * .45 + peek(giver.name, a.name).trust / 20 - peek(giver.name, a.name).griev / 15, .05, .9); fact({ verb: yes ? 'helpGiven' : 'helpRefused', actor: lead.id, target: a.leader, place: lead.place, size: yes ? 3 : 1, tags: yes ? 'welcome' : null }); if (yes) { a.food = Math.max(0, a.food - 4); L(a.name, giver.name).debts.push({ what: 'grain', y: W.year }); L(a.name, giver.name).trust += 1; return 'done'; } L(a.name, giver.name).griev += 1; return 'fail'; }] });
recipe({ goal: 'food', key: 'food.raid', who: 'f', time: 1, cost: 0,
  w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'hard', 1.4), a.food > 7 ? 1.6 : .7),
  steps: [(a, g) => {
    const vic = Object.values(W.places).filter(pl => pl.holder && pl.holder !== a.name).sort((x, y) => (x.walls - y.walls) + (rnd() - .5) * 2)[0]; if (!vic) return 'fail';
    const vf = W.factions[vic.holder]; const s = strength(a) * .5, d = strength(vf) * .3 * (1 + vic.walls * .3);
    const win = rnd() < s / (s + d); const lead = leaderOf(a);
    if (win) { a.food = Math.max(0, a.food - 5); vf.food = Math.min(10, vf.food + 3); }
    fact({ verb: win ? 'raid' : 'raidFail', fac: a.name, tfac: vf.name, actor: lead.id, target: vf.leader, place: vic.name, size: 3, tags: 'raid', harmFaction: vf.name, why: g.why });
    return win ? 'done' : 'fail';
  }] });

// --- find a home (the Last Wave)
recipe({ goal: 'home', key: 'home.ask', who: 'f', time: 2, cost: 0,
  w: a => mult(1 / leaderOf(a).vals.honour * 1.4),
  steps: [a => {
    const host = Object.values(W.factions).filter(f => f !== a && !f.gone && f.places.length > 1).sort((x, y) => (leaderOf(y).vals.outsiders + leaderOf(y).vals.mercy) - (leaderOf(x).vals.outsiders + leaderOf(x).vals.mercy))[0]; if (!host) return 'fail';
    const lead = leaderOf(host); const yes = rnd() < clamp((lead.vals.outsiders + lead.vals.mercy - 1.6) * .8 + peek(host.name, a.name).trust / 15, .05, .8);
    if (yes) { const land = host.places.slice().sort((x, y) => W.places[x].land - W.places[y].land)[0]; giveLand(host, a, land, 'granted'); fact({ verb: 'landGranted', actor: lead.id, target: a.leader, place: land, size: 6, tags: 'welcome', why: ['asked for land'] }); L(a.name, host.name).debts.push({ what: 'land at ' + land, y: W.year }); L(a.name, host.name).trust += 2; return 'done'; }
    fact({ verb: 'landRefused', actor: lead.id, target: a.leader, place: lead.place, size: 3, why: ['asked for land'], harmFaction: a.name }); return 'fail';
  }] });
recipe({ goal: 'home', key: 'home.settle', who: 'f', time: 2, cost: 20, ok: () => Object.values(W.places).some(p => !p.holder),
  w: () => 1.2,
  steps: [a => { const pl = Object.values(W.places).filter(p => !p.holder)[0]; if (!pl) return 'fail'; pl.holder = a.name; pl.people = a.people; pl.size = a.size; a.places.push(pl.name); members(a).forEach(p => p.place = pl.name); pl.lord = a.leader; fact({ verb: 'settled', fac: a.name, actor: a.leader, place: pl.name, size: 6, why: ['no land of their own'] }); for (const f of Object.values(W.factions)) if (f !== a) L(f.name, a.name).fear += 1; return 'done'; }] });
recipe({ goal: 'home', key: 'home.take', who: 'f', time: 3, cost: 0,
  w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.5), 1 / leaderOf(a).vals.mercy),
  steps: [a => { const tgt = Object.values(W.places).filter(p => p.holder && p.holder !== a.name).sort((x, y) => strength(W.factions[x.holder]) - strength(W.factions[y.holder]))[0]; if (!tgt) return 'fail'; return siege(a, tgt, ['no land of their own']) ? 'done' : 'fail'; }] });

// --- take a place
recipe({ goal: 'takePlace', key: 'place.siege', who: 'f', time: 4, cost: 20,
  w: (a, g) => mult(leaderOf(a).vals.honour, strengthRatio(a, W.places[g.target].holder)),
  steps: [(a, g) => siege(a, W.places[g.target], g.why) ? 'done' : 'fail'] });
recipe({ goal: 'takePlace', key: 'place.purchase', who: 'f', time: 2, cost: 120, ok: a => a.coin >= 120,
  w: a => mult(leaderOf(a).vals.fair),
  steps: [(a, g) => { const pl = W.places[g.target]; const hf = W.factions[pl.holder]; if (!hf || hf.places.length < 2) return 'fail'; const yes = rnd() < clamp(.25 + (hf.food / 20) + (hf.coin < 50 ? .2 : 0) - peek(hf.name, a.name).griev / 15, .02, .7); fact({ verb: yes ? 'placeSold' : 'placeNotSold', actor: hf.leader, target: a.leader, place: pl.name, size: yes ? 6 : 1, amount: 120 }); if (yes) { moveCoin(a, hf, 120); giveLand(hf, a, pl.name, 'sold'); return 'done'; } return 'fail'; }] });

// --- make peace
recipe({ goal: 'peace', key: 'feud.terms', who: 'f', time: 1, cost: 0,
  steps: [(a, g) => { const tf = W.factions[g.target]; if (!tf) return 'fail'; const tl = leaderOf(tf); const yes = rnd() < clamp(.5 - peek(tf.name, a.name).griev / 15 + tl.vals.mercy * .2 + (tf.food > 6 ? .2 : 0), .05, .9); fact({ verb: yes ? 'peaceMade' : 'peaceRefused', fac: a.name, tfac: tf.name, actor: a.leader, target: tl.id, place: tl.place, size: yes ? 6 : 1, tags: yes ? 'peace' : null, why: g.why }); if (yes) makePeace(a, tf); return yes ? 'done' : 'fail'; }] });
recipe({ goal: 'peace', key: 'feud.arbiter', who: 'f', time: 2, cost: 15, ok: () => !!W.factions['the Lamp College'],
  steps: [(a, g) => { const tf = W.factions[g.target]; const arb = tf && alive().find(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== tf.name && p.faction !== a.name); if (!tf || !arb) return 'fail'; const yes = rnd() < clamp(leaderOf(tf).vals.order * .55, .1, .9); fact({ verb: yes ? 'peaceArbiter' : 'arbiterSpurned', tfac: a.name, ofac: tf.name, actor: arb.id, target: a.leader, other: tf.leader, place: arb.place, size: yes ? 6 : 3, tags: yes ? 'arbiter' : null }); if (yes) makePeace(a, tf); return yes ? 'done' : 'fail'; }] });
recipe({ goal: 'peace', key: 'feud.marriage', who: 'f', time: 2, cost: 0,
  ok: (a, g) => W.factions[g.target] && single(a).length && single(W.factions[g.target]).length,
  steps: [(a, g) => { const tf = W.factions[g.target]; const x = single(a)[0], y = single(tf).find(p => p.sex !== x.sex); if (!y) return 'fail'; const yes = rnd() < .55; if (yes) { marry(x, y, 'to end the feud between ' + a.name + ' and ' + tf.name); makePeace(a, tf); return 'done'; } fact({ verb: 'matchRefused', actor: tf.leader, target: a.leader, place: P(tf.leader).place, size: 1 }); return 'fail'; }] });

// --- personal goals
recipe({ goal: 'marry', key: 'marry.court', who: 'p', time: 2, cost: 0,
  steps: [a => { const pool = alive().filter(p => p.sex !== a.sex && !p.spouse && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55 && (p.faction === a.faction || rnd() < .25)); if (!pool.length) return 'fail'; const y = pool.sort((p, q) => (q.estate - p.estate) * .02 + (rnd() - .5) * 3)[0]; const fam = y.parents.map(P).find(q => q && !q.died); const famOK = !fam || rnd() < clamp(.6 + (a.estate - y.estate) / 200 - peek(fam.id, a.id).griev / 10 - (fam.faction !== a.faction ? .2 : 0), .1, .95); if (famOK) { marry(a, y); return 'done'; } if (a.defiance > 1.25 && rnd() < .5) { marry(a, y, null, true); return 'done'; } return 'fail'; }] });
recipe({ goal: 'standing', key: 'standing.feast', who: 'p', time: 1, cost: 20, ok: a => a.coin >= 20,
  steps: [a => { a.coin -= 20; fact({ verb: 'feast', actor: a.id, place: a.place, size: 1, tags: 'feast' }); a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 1.5, -10, 10); return 'done'; }] });
recipe({ goal: 'standing', key: 'standing.shrine', who: 'p', time: 4, cost: 40, ok: a => a.coin >= 40,
  steps: [a => { a.coin -= 40; a.estate += 10; fact({ verb: 'shrine', actor: a.id, place: a.place, size: 3, tags: 'buildShrine', faith: a.faiths[0].faith }); return 'done'; }] });
recipe({ goal: 'standing', key: 'standing.duel', who: 'p', time: 1, cost: 0, ok: a => PEOPLES[a.people].duels,
  steps: [a => { const recent = new Set(W.facts.slice(-300).filter(f => /duel/.test(f.verb) && W.year - f.y < 5).flatMap(f => [f.actor, f.target])); const rival = pick(alive().filter(p => p.faction !== a.faction && p.place === a.place && age(p) > 18 && !recent.has(p.id)).sort((x, y) => infl(y) - infl(x)).slice(0, 4)); if (!rival) return 'fail'; const accepts = rnd() < clamp(rival.vals.honour * .5, .1, .9); if (!accepts) { fact({ verb: 'duelRefused', actor: rival.id, target: a.id, place: a.place, size: 3, tags: 'duelRefused' }); a.rep[a.faction] = (a.rep[a.faction] || 0) + 1; L(a.id, rival.id).griev += 1; return 'done'; } const aw = rnd() < .5; const [w, l] = aw ? [a, rival] : [rival, a]; fact({ verb: 'duel', actor: a.id, target: rival.id, winner: w.id, shown: w.id, place: a.place, size: 3, tags: 'duelWin', why: ['to win a name'] }); L(l.id, w.id).griev += 2; return aw ? 'done' : 'fail'; }] });
recipe({ goal: 'seat', key: 'seat.urge', who: 'p', time: 2, cost: 30, ok: a => a.coin >= 30,
  steps: [a => { const f = fac(a); const cur = P(f.leader); a.coin -= 30; const s = infl(a) * (1 + rnd()), c = (cur ? infl(cur) : 1) * (1 + rnd()); fact({ verb: 'urgeSeat', actor: a.id, target: cur && cur.id, place: a.place, size: 1, vis: 'private', witnesses: f.council }); if (s > c * 1.4 && f.gov !== 'rotating') { takeSeat(a, 'won over the council'); return 'done'; } if (cur) L(cur.id, a.id).griev += 1.5; return 'fail'; }] });
recipe({ goal: 'seat', key: 'seat.seize', who: 'p', time: 2, cost: 0, ok: a => a.retainers >= 10,
  w: a => mult(a.defiance, 1 / a.vals.order, TEMPER_W(a, 'hard', 1.5)),
  steps: [a => { const f = fac(a); const cur = P(f.leader); if (!cur) { takeSeat(a, 'took the empty seat'); return 'done'; } const s = a.retainers * (1 + rnd()), d = (cur.retainers + 5) * (1 + rnd()); if (s > d) { kill(cur, a.id); fact({ verb: 'usurp', actor: a.id, target: cur.id, place: cur.place, size: 6, harm: 6, tags: 'seize' }); takeSeat(a, 'by force'); a.legit = 0.6; return 'done'; } a.retainers = Math.max(0, a.retainers - 5); fact({ verb: 'usurpFail', actor: a.id, target: cur.id, place: cur.place, size: 6, tags: 'seize' }); L(cur.id, a.id).griev = 10; return 'fail'; }] });
recipe({ goal: 'remove', key: 'remove.hidden', who: 'p', time: 2, cost: 15, ok: a => a.coin >= 15,
  w: a => mult(1 / a.vals.honour, 1 / a.vals.mercy, a.defiance),
  steps: [(a, g) => {
    const v = P(g.target); if (!v || v.died) return 'done';
    const hand = hireHand(a, v); a.coin -= 15;
    // optional step: shift blame onto someone the victim's people already distrust
    const scape = rnd() < .5 ? alive().filter(p => p.faction !== a.faction && p.faction !== v.faction && peek(v.faction, p.faction).griev + peek(v.faction, p.faction).fear > 1.5).sort((x, y) => peek(v.faction, y.faction).griev - peek(v.faction, x.faction).griev)[0] : null;
    const win = rnd() < .6;
    if (win) { kill(v, (hand || a).id); fact({ verb: 'killHidden', actor: a.id, target: v.id, place: v.place, vis: 'hidden', helpers: hand ? [hand.id] : [], shown: scape ? scape.id : null, size: 6, harm: 6, tags: scape ? 'frame' : 'killHidden', why: g.why }); if (scape) { const ff = fact({ verb: 'blameSpread', actor: a.id, target: scape.id, place: v.place, vis: 'hidden', size: 3, tags: 'frame', framed: scape.id, victim: v.id }); W.facts[W.facts.length - 2].frameFact = ff.id; } return 'done'; }
    fact({ verb: 'attackFail', actor: a.id, target: v.id, place: v.place, vis: 'private', witnesses: [v.id], size: 3, why: g.why }); L(v.id, a.id).griev += 4; return 'fail';
  }] });
recipe({ goal: 'truth', key: 'truth.spy', who: 'p', time: 2, cost: 10, ok: a => a.coin >= 10,
  steps: [(a, g) => { const f = W.facts[g.target]; a.coin -= 10; const helpers = [f.actor, ...(f.helpers || [])].map(P).filter(Boolean); const leak = helpers.some(h => h.died || peek(h.id, f.actor).griev > 3) ? .5 : .2; if (rnd() < leak + a.vals.fair * .1) { a.learned = a.learned || new Set(); a.learned.add(f.id); fact({ verb: 'truthFound', actor: a.id, target: f.actor, place: a.place, vis: 'private', size: 3, about: f.id, why: g.why }); g.then = 'reveal'; return 'next'; } return 'wait'; },
    (a, g) => { const f = W.facts[g.target]; reveal(f, a); return 'done'; }] });
recipe({ goal: 'hush', key: 'hush.pay', who: 'p', time: 1, cost: 20, ok: a => a.coin >= 20,
  steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true; a.coin -= 20; for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 4; fact({ verb: 'hushPaid', actor: a.id, place: a.place, vis: 'hidden', size: 1, about: f.id, tags: 'bribe' }); return 'done'; }] });
recipe({ goal: 'hush', key: 'hush.threaten', who: 'p', time: 1, cost: 0,
  w: a => mult(1 / a.vals.mercy, TEMPER_W(a, 'hard', 1.4)),
  steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true; for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 3; const k = [...f.knowers].map(P).find(p => p && p.id !== a.id); if (k) { L(k.id, a.id).fear += 2; L(k.id, a.id).griev += 2; } fact({ verb: 'hushThreat', actor: a.id, target: k && k.id, place: a.place, vis: 'private', size: 1, about: f.id, tags: 'threaten' }); return 'done'; }] });

// ---------------- helpers for recipes ----------------
function TEMPER_W(p, t, w) { return p && p.temper === t ? w : 1; }
function strengthRatio(a, t) { const af = a.name ? a : fac(a); const tf = targetFaction(t); if (!af || !tf) return 1; return clamp(Math.sqrt(strength(af) / Math.max(1, strength(tf))), .4, 1.8); }
function hireHand(p, v) { const close = v ? new Set([v.id, ...kin(v).map(k => k.id)]) : new Set(); const pool = alive().filter(x => x.faction !== p.faction && (!v || (x.faction !== v.faction && x.house !== v.house)) && !close.has(x.id) && age(x) > 18 && x.coin < 15 && !x.offices.length); return pool.length ? pick(pool) : null; }
function moveCoin(from, to, n) { from.coin -= n; to.coin += n; }
function settle(a, t, amount) { const k = a.id || a.name; L(k, t).griev = Math.max(0, L(k, t).griev - amount); if (a.faction) L(a.faction, targetFaction(t) ? targetFaction(t).name : t).griev = Math.max(0, L(a.faction, targetFaction(t) ? targetFaction(t).name : t).griev - amount * .5); }
function kill(v, by) { if (v.died) return; ALIVE = null; v.died = W.year; v.killedBy = by; endOffices(v); }
function endOffices(v) { for (const f of Object.values(W.factions)) { if (f.leader === v.id) { f.leader = null; f.vacant = true; } f.council = f.council.filter(id => id !== v.id); } for (const pl of Object.values(W.places)) if (pl.lord === v.id) { const h = v.children.map(P).find(c => c && !c.died && age(c) >= 16); pl.lord = h ? h.id : null; } v.offices = []; }
function takeSeat(p, how) { const f = fac(p); const prev = f.leader && P(f.leader); if (prev) prev.offices = prev.offices.filter(o => o !== 'leader'); f.leader = p.id; f.vacant = false; p.offices.push('leader'); fact({ verb: 'seat', actor: p.id, place: p.place, faction: f.name, size: 3, how }); }
function giveLand(from, to, pn, how) { const pl = W.places[pn]; from.places = from.places.filter(x => x !== pn); to.places.push(pn); pl.holder = to.name; if (!pl.size) pl.size = 2000; to.size += pl.size; from.size = Math.max(0, from.size - pl.size); pl.lord = to.leader; pl.people = to.people; members(to).filter(p => !p.place || rnd() < .4).forEach(p => p.place = pn); }
function siege(a, pl, why) { const hf = W.factions[pl.holder]; if (!hf) return false; const s = strength(a), d = strength(hf) * (1 + pl.walls * .35) * (hf.places.length > 1 ? .6 : 1); const win = rnd() < s / (s + d); a.wars.add(hf.name); hf.wars.add(a.name); const lead = leaderOf(a); const dead = Math.round(a.size * .01 + hf.size * .01); a.size = Math.max(0, a.size - Math.round(dead / 2)); hf.size = Math.max(0, hf.size - Math.round(dead / 2)); fact({ verb: win ? 'placeTaken' : 'siegeFailed', fac: a.name, actor: lead.id, target: hf.leader, place: pl.name, size: 6, tags: 'seize', harmFaction: hf.name, dead, why }); if (win) { if (hf.places.length === 1) { hf.homeless = true; } giveLand(hf, a, pl.name, 'taken'); L(hf.name, a.name).griev = 10; L(hf.name, a.name).fear += 3; } else L(a.name, hf.name).griev += 2; return win; }
function clearAvenge(xs, ys) { const yset = new Set(ys); for (const x of xs) x.goals = x.goals.filter(g => !(g.type === 'avenge' || g.type === 'remove') || !(yset.has(g.target) || (P(g.target) && yset.has(P(g.target).faction)))); }
function makePeace(a, b) { SETTLED[a.name + '|' + b.name] = SETTLED[b.name + '|' + a.name] = W.year; L(a.name, b.name).griev = Math.min(1.5, L(a.name, b.name).griev); L(b.name, a.name).griev = Math.min(1.5, L(b.name, a.name).griev); clearAvenge([a, ...members(a)], [b.name, ...members(b).map(p => p.id)]); clearAvenge([b, ...members(b)], [a.name, ...members(a).map(p => p.id)]); for (const x of members(a)) for (const y of members(b)) { if (peek(x.id, y.id).griev > 1) L(x.id, y.id).griev = 1; if (peek(y.id, x.id).griev > 1) L(y.id, x.id).griev = 1; }  a.wars.delete(b.name); b.wars.delete(a.name); L(a.name, b.name).griev *= .3; L(b.name, a.name).griev *= .3; L(a.name, b.name).trust += 1; L(b.name, a.name).trust += 1; delete a.withheld[b.name]; delete b.withheld[a.name]; for (const p of [...members(a), ...members(b)]) { const other = p.faction === a.name ? b.name : a.name; L(p.id, other).griev *= .5; } }
function single(f) { return adults(f).filter(p => !p.spouse && age(p) < PEOPLES[p.people].life * .5); }
function marry(x, y, why, elope) {
  x.spouse = y.id; y.spouse = x.id;
  const cust = PEOPLES[x.people].marriage; const [m, w] = x.sex === 'M' ? [x, y] : [y, x];
  fact({ verb: elope ? 'elope' : 'marry', actor: x.id, target: y.id, place: x.place, size: x.faction !== y.faction || elope ? 3 : 1, tags: elope ? 'elope' : null, why: why ? [why] : [] });
  const mover = cust === 'wifeJoins' ? w : cust === 'husbandJoins' ? m : null;
  if (mover) { const host = mover === w ? m : w; if (mover.faction !== host.faction) endOffices(mover); mover.house = host.house; mover.faction = host.faction; mover.place = host.place; }
  if (elope) for (const par of y.parents.map(P).filter(Boolean)) L(par.id, x.id).griev += 4;
}
function reveal(f, by) {
  // the truth jumps to every place, and the cost lands on the real doer; the framed party is cleared
  f.shown = f.actor; f.revealed = true; for (const id of f.knowers) f.truthKnowers.add(id);
  for (const pl of Object.keys(W.places)) { f.publicIn.add(pl); landEffects(f, pl); }
  const doer = P(f.actor);
  fact({ verb: 'revealed', actor: by.id, target: f.actor, place: by.place, size: 6, about: f.id, tags: f.frameFact != null ? 'frame' : f.tags, shownOverride: f.actor });
  if (f.frameFact != null) { const fr = P(W.facts[f.frameFact].framed); if (fr) L(fr.faction, doer.faction).griev = 10; }
}

// ---------------- the season ----------------
function lifecycle() {
  for (const p of alive()) {
    const life = PEOPLES[p.people].life, a = age(p);
    if (a > life * .75 && rnd() < ((a - life * .75) / (life * .5)) * .25) { ALIVE = null; p.died = W.year; p.diedOf = 'age'; endOffices(p); continue; }
    if (rnd() < .0015) { ALIVE = null; p.died = W.year; p.diedOf = 'illness'; endOffices(p); continue; }
    const sp = p.spouse && P(p.spouse);
    if (!p.spouse && p.sex === 'F' && a >= PEOPLES[p.people].adult && a < life * .4 && rnd() < .06) { const m = alive().find(q => q.sex === 'M' && !q.spouse && q.faction === p.faction && q.house !== p.house && age(q) >= PEOPLES[q.people].adult && age(q) < life * .5); if (m) { p.spouse = m.id; m.spouse = p.id; const cust = PEOPLES[p.people].marriage; if (cust === 'wifeJoins') { p.house = m.house; } else if (cust === 'husbandJoins') { m.house = p.house; } } }
    if (sp && !sp.died && p.sex === 'F' && a >= PEOPLES[p.people].adult * .8 && a < life * .45 && p.children.length < 6 && rnd() < .05 && members(fac(p) || { name: p.faction }).length < 40) {
      const cust = PEOPLES[p.people].marriage; const houseOf = cust === 'husbandJoins' ? p.house : sp.house;
      const fp = (fac(p) || {}).people; const cpeople = [p, sp].some(x => x.people === fp) ? fp : p.people;
      const c = makePerson({ people: cpeople, faction: p.faction, place: p.place, house: houseOf, born: W.year, parents: [p.id, sp.id] });
      p.children.push(c.id); sp.children.push(c.id);
      // inherited grievance: half of each parent's (decision 6 Dec)
      for (const [k, l] of Object.entries(W.links)) { const [x, y] = k.split('|'); if ((x === p.id || x === sp.id) && l.griev > 2) L(c.id, y).griev = Math.max(peek(c.id, y).griev, l.griev / 2); }
    }
    // inheritance of estate on death handled at death time below
  }
  for (const p of alive().filter(q => q.role !== 'head' && age(q) >= PEOPLES[q.people].adult)) { const par = p.parents.map(P).find(q => q && q.role === 'head'); if (par && par.died && p === par.children.map(P).filter(c => c && !c.died && age(c) >= PEOPLES[c.people].adult).sort((a, b) => a.born - b.born)[0]) { p.role = 'head'; p.estate += par.estate * .7; p.coin += par.coin * .5; p.retainers += Math.floor(par.retainers * .7); par.estate = 0; par.coin = 0; par.retainers = 0; } }
}
function economy() {
  for (const f of Object.values(W.factions)) {
    if (f.gone) continue;
    const pls = f.places.map(n => W.places[n]);
    const land = pls.length ? pls.reduce((s, p) => s + p.land, 0) / pls.length : 0.2;
    const withheld = Object.values(f.withheld).filter(x => x > 0).length;
    const war = f.wars.size;
    if (W.season === 3) f.food = clamp(10 - land * 6 - rnd() * 3 + war * 1.5 + withheld * 1.5 + (rnd() < .1 ? 4 : 0), 0, 10); // harvest (with a bad year now and then)
    else f.food = clamp(f.food + .3 + withheld * .4 + war * .3, 0, 10);
    for (const k of Object.keys(f.withheld)) f.withheld[k]--;
    f.coin = Math.max(0, f.coin + Math.round(f.size / 400 * (1 - f.food / 20) - f.size / 480 - f.wars.size * 5));
    for (const p of members(f)) { p.coin += p.estate * .02 + (p.role === 'head' ? 1 : .2); p.retainers = Math.max(0, p.retainers - (p.coin < 0 ? 2 : 0)); }
    if (f.vacant || !f.leader || !P(f.leader) || P(f.leader).died) seatLeader(f);
    if (f.gov === 'rotating' && W.season === 1) seatLeader(f);
  }
}
// pressures -> goals. Persons first, then factions.
function pressures() {
  for (const p of alive().filter(q => age(q) >= PEOPLES[q.people].adult)) {
    // grievance toward a person or a faction
    for (const [k, l] of Object.entries(W.links)) {
      const [x, y] = k.split('|'); if (x !== p.id || l.griev < 5.5) continue;
      if (P(y) && !P(y).died) { const c = causeP(p.id, y); addGoal(p, l.griev > 8 && p.vals.mercy < 1 ? 'remove' : 'avenge', y, [(c || 'a personal grudge') + ' (' + l.griev.toFixed(0) + ' of 10)'], { causeId: LASTCAUSE }); }
    }
    if (!p.spouse && age(p) < PEOPLES[p.people].life * .45 && rnd() < .15) addGoal(p, 'marry', null, ['unmarried']);
    const f = fac(p); if (!f) continue;
    const eligible = !PEOPLES[p.people].leaderSex || p.sex === PEOPLES[p.people].leaderSex;
    if (eligible && f.gov !== 'rotating' && p.id !== f.leader && p.role === 'head' && p.defiance > 1.1 && infl(p) > infl(P(f.leader) || p) * .8 && rnd() < .05) addGoal(p, 'seat', null, ['ambition; influence ' + infl(p).toFixed(1)]);
    if ((p.rep[p.faction] || 0) < -2 && rnd() < .3) addGoal(p, 'standing', null, ['reputation ' + (p.rep[p.faction] || 0).toFixed(0)]);
    if (PEOPLES[p.people].duels && p.vals.honour > 1.3 && age(p) < 40 && rnd() < .02) addGoal(p, 'standing', null, ['to win a name']);
    // my own hidden act is leaking
    for (const fid of p.knows) { const fc = W.facts[fid]; if (fc.actor === p.id && fc.vis === 'hidden' && !fc.revealed && spreadOf(fc) > 2 && fc.size >= 3 && !fc.hushTried) addGoal(p, 'hush', fid, [spreadOf(fc) + ' people know']); }
    // someone close to me was killed in secret and I doubt the story
    for (const fid of p.knows) { const fc = W.facts[fid]; if (fc.verb === 'killHidden' && !fc.revealed && fc.actor !== p.id && !(fc.helpers || []).includes(p.id) && fc.target && kin(P(fc.target) || { parents: [], children: [] }).includes(p) && rnd() < .2 * p.vals.fair) addGoal(p, 'truth', fid, ['a death in the family, never explained']); }
  }
  // faction goals: each member pushes, weighted by influence; the faction picks; losers remember
  for (const f of Object.values(W.factions)) {
    if (f.gone) continue;
    const cands = [];
    if (f.food > 6) cands.push({ type: 'food', target: null, cause: 'hunger (' + f.food.toFixed(0) + ' of 10)' });
    if (!f.places.length) cands.push({ type: 'home', target: null, cause: 'no land of their own' });
    for (const g of Object.values(W.factions)) if (g !== f && !g.gone) {
      const gr = peek(f.name, g.name).griev; if (gr > 4) { const c = causeOf(f.name, g.name); cands.push({ type: 'avenge', target: g.name, cause: c || 'an old grudge against ' + g.name + ' (' + gr.toFixed(0) + ' of 10)', causeId: LASTCAUSE }); }
      if (f.wars.has(g.name) || gr > 4) cands.push({ type: 'peace', target: g.name, cause: f.wars.has(g.name) ? 'tired of the war with ' + g.name : 'a long quarrel with ' + g.name });
      const pl = g.places.find(n => W.places[n].land >= .9);
      if (pl && (gr > 6 || (f.places.length < 2 && strength(f) > strength(g) * 1.2)) && rnd() < .15) cands.push({ type: 'takePlace', target: pl, tf: g.name, cause: gr > 6 ? causeOf(f.name, g.name) || 'an old grudge' : 'too little land, and ' + g.name + ' looked weaker' });
    }
    if (!cands.length) continue;
    cands.push({ type: 'wait', target: null });
    const backing = {};
    for (const m of adults(f)) {
      const sc = c => memberScore(m, f, c);
      const best = cands.map(c => ({ c, w: sc(c) })).sort((a, b) => b.w - a.w)[0];
      const key = best.c.type + ':' + best.c.target; backing[key] = backing[key] || { c: best.c, w: 0, who: [] }; backing[key].w += infl(m) * best.w; backing[key].who.push(m.id);
    }
    const choice = wpick(Object.values(backing).map(b => ({ ...b, w: b.w * b.w })));
    if (!choice || choice.c.type === 'wait') continue;
    const g = addGoal(f, choice.c.type, choice.c.target, [choice.c.cause, 'backed by ' + choice.who.length + ' of ' + adults(f).length].filter(Boolean), { causeId: choice.c.causeId, tf: choice.c.tf });
    if (!g) continue;
    g.backers = choice.who;
    // the losers: those who pushed hard for something else. A defiant, hard-tempered loser may act alone against the choice.
    for (const [key, b] of Object.entries(backing)) {
      if (b === choice) continue;
      for (const id of b.who) { const m = P(id); m.rep[f.name] = (m.rep[f.name] || 0) - .3; if ((choice.c.type === 'avenge' || choice.c.type === 'takePlace') && b.c.type === 'peace' && m.defiance > 1.25 && m.retainers > 3 && rnd() < .5) { m.sittingOut = W.year + 2; fact({ verb: 'withdrawSupport', actor: id, fac: f.name, place: m.place, size: 3, what: choice.c.type === 'avenge' ? 'revenge against ' + choice.c.target : 'the attack on ' + choice.c.target, why: ['wanted peace with ' + b.c.target + '; outvoted'] }); } if (choice.c.type === 'peace' && b.c.type === 'avenge' && m.defiance > 1.25 && m.temper === 'hard' && rnd() < .5) { const victim = pickVictim(b.c.target, true); if (victim) { L(m.id, victim.id).griev = 9; m.goals = m.goals.filter(x => x.type !== 'remove'); addGoal(m, 'remove', victim.id, ['lost the argument for war against ' + b.c.target + '; works against the peace']); m.sabotage = true; } } }
    }
  }
}
function memberScore(m, f, c) {
  const v = m.vals, griev = c.target ? Math.max(peek(f.name, c.target).griev, peek(m.id, c.target).griev) : 0;
  switch (c.type) {
    case 'food': return f.food / 3;
    case 'home': return 4;
    case 'avenge': return (griev / 3) * v.honour * (m.temper === 'hard' ? 1.4 : 1);
    case 'peace': return (1 + (f.wars.has(c.target) ? 1.5 : 0) + f.food / 5) * v.mercy * v.order * (m.temper === 'soft' ? 1.3 : 1) - griev / 5;
    case 'takePlace': return 1.5 * v.honour * (m.temper === 'hard' ? 1.3 : 1);
    case 'wait': return 1 * (m.temper === 'wary' ? 1.3 : 1);
  }
  return 0;
}
// choose a recipe and take one step on each goal
function act() {
  const actors = [...Object.values(W.factions).filter(f => !f.gone), ...alive()];
  for (const a of actors) {
    for (const g of [...a.goals]) {
      const def = GOALS[g.type]; const isF = !!a.name && !a.id;
      if (def.done(a, g) || (def.gone && def.gone(g)) || (W.year * 4 + W.season - g.since) > def.maxAge || (isF ? !a.leader : a.died)) { a.goals = a.goals.filter(x => x !== g); continue; }
      if (!g.plan) {
        const opts = R.filter(r => r.goal === g.type && r.key !== g.forbid && (r.who === 'both' || r.who === (isF ? 'f' : 'p')) && (!r.ok || r.ok(a, g)));
        const scored = opts.map(r => { const cost = r.cost > coinOf(a) ? .3 : 1 - .5 * r.cost / (coinOf(a) + 1); return { r, w: mult(lean(r.key, a), r.w ? r.w(a, g) : 1) * cost / (1 + r.time / 8) }; });
        const ch = wpick(scored); if (!ch) continue;
        g.plan = ch.r; g.step = 0; g.score = scored.map(s => s.r.key.split('.')[1] + ' ' + s.w.toFixed(2)).join(', ');
      }
      if (g.cool && g.cool > 0) { g.cool--; continue; }
      if (rnd() > (1 / Math.max(1, g.plan.time)) + .25) continue; // recipes take time
      CURGOAL = g; const res = g.plan.steps[g.step](a, g); CURGOAL = null;
      if (res === 'next') g.step++;
      else if (res === 'done') a.goals = a.goals.filter(x => x !== g);
      else if (res === 'fail') { g.forbid = g.plan.key; g.plan = null; g.fails = (g.fails || 0) + 1; g.cool = 3 + g.fails * 2; if (g.fails >= 3) a.goals = a.goals.filter(x => x !== g); }
      break; // one step per actor per season
    }
  }
}
// news: each season, each knower may tell someone close; once a fact reaches a place it is public there unless hushed
function gossip() {
  for (const f of W.facts.slice(-400)) {
    if (f.revealed || (W.year - f.y) > 30) continue;
    const knowers = [...f.knowers].map(P).filter(p => p && !p.died);
    for (const k of knowers) {
      const doer = P(f.actor);
      let ch = { sharp: .3, soft: .2, hard: .15, wary: .08 }[k.temper] * (f.size / 3);
      if (doer && k.id === doer.id) ch = 0; if (doer && (f.helpers || []).includes(k.id)) ch *= .3;
      if (doer) ch *= mult(1 + peek(k.id, doer.id).griev / 5, 1 / (1 + peek(k.id, doer.id).fear / 4), doer.faction === k.faction ? .6 : 1);
      if (rnd() > ch) continue;
      const pool = alive().filter(p => p.id !== k.id && (p.place === k.place || p.faction === k.faction || p.spouse === k.id));
      if (!pool.length) continue;
      const to = pick(pool);
      if (!f.knowers.has(to.id)) { f.knowers.add(to.id); to.knows.add(f.id); }
      if (f.truthKnowers.has(k.id) && f.shown !== f.actor && rnd() < .35) f.truthKnowers.add(to.id);
      // reaching a place: public there, unless a small or medium fact is hushed
      const pl = to.place;
      if (pl && !f.publicIn.has(pl) && (f.vis === 'public' || f.verb === 'killHidden' || f.verb === 'attackFail')) { const h = f.hushed[pl] || 0; if (f.size >= 6 || rnd() > h / 6) { f.publicIn.add(pl); for (const p of alive()) if (p.place === pl) { f.knowers.add(p.id); p.knows.add(f.id); } landEffects(f, pl); } }
    }
    for (const k of Object.keys(f.hushed)) f.hushed[k] = Math.max(0, f.hushed[k] - .5);
  }
}
function decay() { for (const l of Object.values(W.links)) { l.griev = Math.max(0, l.griev - .08); l.fear = Math.max(0, l.fear - .05); } }

// arrivals (the Last Wave)
function arrivals() { for (const a of ARRIVALS) if (a.year === W.year && W.season === 2) { const f = addFaction(a.faction, W.year); members(f).forEach(p => p.place = null); fact({ verb: 'arrive', actor: f.leader, place: a.at, size: 6, faction: f.name, count: a.faction.size }); for (const g of Object.values(W.factions)) if (g !== f) { L(g.name, f.name).fear += 1.5; L(g.name, f.name).trust = 1; L(f.name, g.name).trust = 1.5; } } }

// ---------------- run ----------------
for (; W.year <= END; W.season === 4 ? (W.season = 1, W.year++) : W.season++) {
  arrivals(); lifecycle(); economy(); pressures(); act(); gossip(); decay();
}

// ---------------- output ----------------
fs.mkdirSync(__dirname + '/out', { recursive: true });
const { render } = require('./words');
const out = render(W, { P, full, age, PEOPLES, SEED, START, END });
fs.writeFileSync(`${__dirname}/out/timeline_${SEED}.md`, out.md);
fs.writeFileSync(`${__dirname}/out/log_${SEED}.json`, JSON.stringify(W.facts.map(f => ({ ...f, knowers: f.knowers.size, truthKnowers: f.truthKnowers.size, publicIn: [...f.publicIn] })), null, 0));
console.log(`seed ${SEED}: ${W.facts.length} facts, ${alive().length} alive, ${W.persons.size} ever lived; timeline lines ${out.lines}`);
