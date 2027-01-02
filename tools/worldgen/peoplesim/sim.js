// People-first history sim, prototype 1. Design: Gahturiyu project docs claude/people-sim-*.md
// People act; factions choose what their people push for; everything goes into a coded log of facts;
// news spreads by who saw it and who talks; a word table turns the log into a readable timeline.
// node sim.js [seed] [endYear]  -> out/timeline_<seed>.md, out/log_<seed>.json
require('./detsort.js'); const fs = require('fs');
const { MONEY, PEOPLES, TAGS, LEAN, PLACES, FACTIONS, ARRIVALS, NEIGHBOURS, INCIDENTS, BROAD } = require('./data');
const KN = require('./knobs'), K = KN.K; /* sliders (knobs.js): PRESET=... or KNOBS='{...}' */

const SEED = +(process.argv[2] || 1), END = +(process.argv[3] || 450), START = 300;
let s0 = SEED >>> 0;
const rnd = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const wpick = items => { const tot = items.reduce((s, i) => s + Math.max(0, i.w), 0); if (tot <= 0) return null; let r = rnd() * tot; for (const i of items) { r -= Math.max(0, i.w);
  if (r <= 0) return i; } return items[items.length - 1]; };
const mult = (...ws) => clamp(ws.reduce((a, b) => a * b, 1), 0.25, 4); /* weights centred on 1.0, clamped */

// ---------------- world ----------------
const SETTLED = {}; const DBG = { answers: 0, choices: {} };
// extension points: goal files (goals_*.js) register here
const setTimeout0 = []; /* work queued from inside fact(), run once the fact is logged */
const HOOKS = { person: [], cands: [], score: {}, commons: {}, economy: [], famine: [] };
const EXT = {}; /* helpers shared between goal files */
const W = { year: START, season: 1, persons: new Map(), factions: {}, places: {}, links: {}, facts: [], nid: 1 };
let ALIVE = null; const alive = () => ALIVE || (ALIVE = [...W.persons.values()].filter(p => !p.died));
const P = id => W.persons.get(id);
const age = p => W.year - p.born;
const L = (a, b) => a === b ? { trust: 3, fear: 0, griev: 0, debts: [] } : (W.links[a + '|' + b] = W.links[a + '|' + b] || { trust: 3, fear: 0, griev: 0,
  debts: [] }); /* no one holds a grudge against themselves */
const peek = (a, b) => W.links[a + '|' + b] || { trust: 3, fear: 0, griev: 0, debts: [] };
const fac = p => W.factions[p.faction];
const members = f => alive().filter(p => p.faction === f.name);
const adults = f => members(f).filter(p => age(p) >= PEOPLES[p.people].adult);

const USED = new Set(['Roduro', 'Horaro', 'Qotiro', 'Tadoro', 'Ṭaḍoro'].flatMap(x => ['Roduro', 'Horaro', 'Qotiro', 'Tadoro'].map(p => p + x)));
function newName(people, sex) { /* Dec 2026: canon given names by sex; a few common ones anyone may share, the rest unique among the living; dead names come back (namesakes) */
  const G = PEOPLES[people].given; if (G && sex) { const common = sex === 'F' ? G.commonF : G.commonM; if (rnd() < .18) return pick(common);
    const living = new Set(alive().filter(p => p.people === people).map(p => p.name)); const free = (sex === 'F' ? G.F : G.M).filter(n => !living.has(n) && !common.includes(n));
      if (free.length) return pick(free); }
  return oldName(people); }
function oldName(people) { const n = PEOPLES[people].names; let x; for (let i = 0; i < 40; i++) { x = pick(n.a) + pick(n.b) + (rnd() < .6 ? pick(n.c) : ''); if (!USED.has(people + x)) break;
  x = pick(n.a) + pick(n.b) + pick(n.b) + pick(n.c); if (!USED.has(people + x)) break; } USED.add(people + x); return x; }
function dev() { return rnd() < .85 ? (rnd() * .4 - .2) : (rnd() * .8 - .4); }
function makePerson(o) {
  const pp = PEOPLES[o.people];
  const p = {
    id: 'p' + W.nid++, sex: o.sex || (rnd() < .5 ? 'F' : 'M'), people: o.people,
    born: o.born, died: null, faction: o.faction, place: o.place, house: o.house,
  }; p.name = o.name || newName(o.people, p.sex); Object.assign(p, {
    faiths: [{ faith: (o.born >= W.year - 1 && o.parents && EXT.faithFor ? EXT.faithFor(o.people, o.place) : null) || pp.faith, dev: clamp(1 + dev(), .5,
      1.5) }], /* the newborn takes a faith from the town's shares (goals_beliefs.js) */
    vals: Object.fromEntries(Object.entries(pp.values).map(([k, v]) => [k, clamp(+(v + dev() + (EXT.drift ? EXT.drift(o.people, o.place, k) : 0)).toFixed(2), .4,
      1.8)])), /* values drift by region (goals_peoples.js) */
    charisma: clamp(1 + dev(), .5, 1.5), defiance: clamp(1 + dev() * 1.5, .4, 1.8),
    temper: wpick(Object.entries(pp.temper).map(([k, w]) => ({ k, w }))).k,
    coin: o.coin || 10, estate: o.estate || 10, retainers: o.retainers || 0, needs: { standing: 3 },
    offices: [], legit: 1, spouse: null, parents: o.parents || [], children: [], rep: {}, goals: [], knows: new Set(), role: o.role || '',
  });
  W.persons.set(p.id, p); ALIVE = null; return p;
}
const QH = new Set(PEOPLES.Qotiro.houses);
const full = p => p.epithet ? p.name + ' ' + p.epithet : p.name + (QH.has(p.house) ? ' ' + p.house : p.house.startsWith('of ') ? ' ' + p.house : / Line$/.test(p.house)
  ? ' of the ' + p.house : ' of the ' + p.house + ' House');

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
  if (f.verb === 'killOpen' && P(f.actor) && P(f.target) && P(f.actor).faction === (f.snap.target || {}).faction) { const fl = W.factions[P(f.actor).faction];
    const ruler = fl && HELP.leaderOf(fl);
    if (ruler && ruler.id !== f.actor && !ruler.died) setTimeout0.push(() => addGoal(ruler, 'remove', f.actor, ['the killing of ' + nameOf(f.target) + ' among their own people'], { urg: 2 })); }
  if (['attackFail', 'killHidden', 'killOpen'].includes(f.verb) && P(f.actor)) { P(f.actor).lastStrikeY = W.year; if (P(f.target)) P(f.target).lastAttackedT = W.year * 4 + W.season;
    if (f.verb === 'attackFail' && P(f.target)) P(f.target).guarded = Math.max(P(f.target).guarded || 0, W.year + 4); } /* a failed attempt puts the target on guard */
  W.facts.push(f); if (CURGOAL && CURGOAL.chain && !o.cause) CURGOAL.causeId = f.id; /* a goal that tells a story: each step is caused by the one before */
  while (setTimeout0.length) setTimeout0.shift()(); return f;
}
// when-known effects: reputation of the believed doer among each faction present in that place, read through their values
function landEffects(f, place) {
  if (!f.shown && f.byFac && f.harmFaction) { addWrong(f, f.harmFaction, null); return; }
  if (!f.tags || !f.shown) return;
  const doer = P(f.shown); if (!doer) return;
  const readers = new Set(alive().filter(p => p.place === place).map(p => p.faction));
  for (const fn of readers) {
    const fp = W.factions[fn]; if (!fp) continue;
    const vals = PEOPLES[fp.people].values;
    const d = Object.entries(TAGS[f.tags] || {}).reduce((s, [k, v]) => s + v * (vals[k] || 1), 0) * f.size * 0.5;
    doer.rep[fn] = clamp((doer.rep[fn] || 0) + d, -10, 10);
  }
  // grievance of the victim's kin and faction toward the believed doer; and the wrong goes on the ledger
  if (f.harm && f.target && P(f.target)) addWrong(f, (f.snap.target && f.snap.target.faction) || P(f.target).faction, f.target); /* the side they were on when it happened */
  if (f.harmFaction) addWrong(f, f.harmFaction, null);
  if (f.harm && f.target) {
    const v = P(f.target);
    if (v) { for (const k of kin(v).filter(k => k.id !== doer.id && peek(k.id, v.id).griev < 4 && peek(v.id, k.id).griev < 4)) L(k.id, doer.id).griev = clamp(L(k.id,
      doer.id).griev + f.harm * .7 * K.infighting, 0, 10); const vl = W.factions[v.faction] && P(W.factions[v.faction].leader);
      if (v.faction !== doer.faction && !(vl && peek(vl.id, v.id).griev > 5) && !v.exiledFrom) L(v.faction, doer.faction).griev = clamp(L(v.faction, doer.faction).griev + f.harm * .4, 0, 10); }
  }
  if (f.harmFaction) L(f.harmFaction, doer.faction).griev = clamp(L(f.harmFaction, doer.faction).griev + f.size * .6 * K.infighting, 0, 10);
}
function kin(p) { const ids = new Set([...p.parents, ...p.children, p.spouse].filter(Boolean));
  for (const par of p.parents) for (const c of (P(par) || { children: [] }).children) ids.add(c); ids.delete(p.id); return [...ids].map(P).filter(k => k && !k.died); }

// ---------------- setup ----------------
W.villages = BROAD && BROAD.VILLAGES ? BROAD.VILLAGES.map(v => ({ ...v, notes: [...(v.notes || [])] })) : []; /* Dec 2026: the villages that feed each town (goals_domains.js) */
for (const pl of PLACES) W.places[pl.name] = { ...pl, holder: null, lord: null, food: 3, size: pl.empty ? 0 : (pl.size || 4000), base: pl.empty ? 3000 : (pl.size || 4000) };
const DAY = MONEY.DAY, GRAIN = MONEY.GRAIN;
const taxYear = f => f.size * MONEY.ADULTS * (f.tax || 6) * DAY * (f.taxBonus || 1) * ((f.taxHike
  || 0) > W.year ? 1.3 : 1) * (EXT.taxMult ? EXT.taxMult(f) : 1) * (EXT.schoolMult ? EXT.schoolMult(f) : 1);
  /* what the land and the market actually yielded (goals_coin.js); clerks from a school near (goals_beliefs.js) */ /* coin a year from the faction's own people (holdings and hard taxing raise it) */
const months = f => f.size ? f.grain / f.size : 0;
function tadoroFac() { return Object.values(W.factions).find(f => f.people === 'Tadoro' && !f.gone); }
function addFaction(def, year) {
  const f = { ...def, food: 3, grain: 0, coin: 0, goals: [], leader: null, council: [], size: def.size || 0, wars: new Set(), withheld: {} };
  W.factions[f.name] = f;
  for (const pn of def.places) { W.places[pn].holder = f.name; W.places[pn].people = def.people; f.size += W.places[pn].size; }
  f.coin = Math.round(taxYear(f) * (def.refugees ? .15 : .5)); f.grain = f.size * (def.refugees ? 3 : 9);
  const pp = PEOPLES[def.people];
  const taken = new Set(alive().map(p => p.house));
    const houses = [...(def.houses || []), ...pp.houses].filter((h, i, a) => !taken.has(h) && a.indexOf(h) === i).slice(0, def.places.length > 2 ? 5 : 4); /* Dec 2026: one more house each */
  // each house: a head, spouse, 1-3 adult children; heads hold the leading seats
  for (const h of houses) {
    const home = def.places.length ? pick(def.places) : null;
    const headSex = pp.leaderSex || (rnd() < .5 ? 'F' : 'M');
    const head = makePerson({ people: def.people, faction: f.name, place: home, house: h, sex: headSex, born: year - Math.floor(pp.life * (.45 + rnd() * .35)),
      coin: (40 + rnd() * 60) * DAY * 10, estate: 40 + rnd() * 80, retainers: 10 + Math.floor(rnd() * 20), role: 'head' });
    const sp = makePerson({ people: def.people, faction: f.name, place: home, house: h, sex: headSex === 'F' ? 'M' : 'F', born: head.born + Math.floor(rnd() * 10 - 5) });
    head.spouse = sp.id; sp.spouse = head.id;
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) { const c = makePerson({ people: def.people, faction: f.name, place: home, house: h, born: year - pp.adult - Math.floor(rnd() * pp.life * .25),
      parents: [head.id, sp.id], coin: 10 * DAY * 10, estate: 5, retainers: rnd() < .4 ? 4 : 0 }); head.children.push(c.id); sp.children.push(c.id); }
  }
  for (const pn of def.places) { const lord = members(f).filter(p => p.role === 'head').sort((a, b) => b.estate - a.estate)[def.places.indexOf(pn) % 3]; if (lord) W.places[pn].lord = lord.id; }
  seatLeader(f, true);
  return f;
}
// Offices: the leading seat. Filled by the people's custom: council = eldest house head; sole = by people's leader custom; rotating = a new speaker each year.
function seatLeader(f, quiet) {
  if (f.player) return; /* the player names their own heir */
  const heads = adults(f).filter(p => (p.role === 'head' || p.offices.includes('council')) && !p.outlaw && !p.captive && !(EXT.unfit && EXT.unfit(p)));
  const pp = PEOPLES[f.people];
  let cand = adults(f).filter(p => (!pp.leaderSex || p.sex === pp.leaderSex) && !p.captive && !p.outlaw && !p.away && !(EXT.unfit && EXT.unfit(p)));
  const own = cand.filter(p => p.people === f.people); if (own.length) cand = own; else if (f.size > 500 || f.places.length) cand = [];
  if (!cand.length && !(f.size > 500 || f.places.length)) { cand = adults(f).filter(p => !(EXT.unfit && EXT.unfit(p))); if (!cand.length) cand = adults(f); }
  if (!cand.length) cand = members(f).filter(p => !(EXT.unfit && EXT.unfit(p)) && !p.captive && age(p) >= PEOPLES[p.people].adult).sort((a, b) => a.born - b.born).slice(0,
    1); /* Dec 2026: never a small child; a held town raises a new house below */
  if (!cand.length && !(f.size > 500 || f.places.length) && members(f).length) { f.vacant = true; return; } /* only small children left: the house waits for one to grow up */
  if (!cand.length && (f.size > 500 || f.places.length)) { const pp = PEOPLES[f.people]; const home = f.places[0] || null; const used = new Set(alive().map(p => p.house));
    const house = pp.houses.find(h => !used.has(h)) || pick(pp.houses);
    const head = makePerson({ people: f.people, faction: f.name, place: home, house, sex: pp.leaderSex || (rnd() < .5 ? 'F' : 'M'),
    born: W.year - pp.adult - Math.floor(rnd() * pp.life * .3), coin: 30, estate: 30, retainers: 8, role: 'head' });
    const sp = makePerson({ people: f.people, faction: f.name, place: home, house, sex: head.sex === 'F' ? 'M' : 'F', born: head.born }); head.spouse = sp.id; sp.spouse = head.id;
    fact({ verb: 'rise', actor: head.id, fac: f.name, place: home, size: 3 }); cand = [head]; }
  if (!cand.length) { if (!f.gone) { f.gone = true; for (const pn of f.places) { W.places[pn].lastHolder = f.name; W.places[pn].emptiedY = W.year; W.places[pn].holder = null;
    } f.places = []; f.coin = 0; fact({ verb: 'gone', fac: f.name, place: null, size: 6 }); } return; }
  let next;
  const heir = f.heir && P(f.heir); if (heir && !heir.died && !heir.captive && heir.faction === f.name && cand.includes(heir)) { next = heir; f.heir = null; }
  else if (f.gov === 'council') next = (heads.length ? heads : cand).sort((a, b) => a.born - b.born)[0];
  else if (f.gov === 'sole') next = cand.sort((a, b) => (b.faiths[0].dev * b.charisma * b.legit) - (a.faiths[0].dev * a.charisma * a.legit))[0];
  else next = pick(cand.filter(p => !(EXT.marked && EXT.marked(p.id, 'mute'))).concat(cand.length > 1 ? [] : cand)) || pick(cand); /* a speaker needs a voice */
  const prev = f.leader && HELP.leaderOf(f);
  if (prev) prev.offices = prev.offices.filter(o => o !== 'leader');
  f.leader = next.id; f.vacant = false; next.offices.push('leader');
  f.council = (heads.length ? heads : cand).sort((a, b) => a.born - b.born).slice(0, 4).map(p => p.id);
  if (!quiet && !(prev && prev.id === next.id)) fact({ verb: 'seat', actor: next.id, place: next.place, faction: f.name, size: f.gov === 'rotating' ? 0 : 1, how: f.gov });
}
for (const d of FACTIONS) addFaction(d, START);
if (BROAD) for (const r of BROAD.REL) { if (!W.factions[r.by] || !W.factions[r.at]) continue; if (r.griev) L(r.by, r.at).griev = r.griev;
  if (r.trust) L(r.by, r.at).trust = (peek(r.by, r.at).trust || 0) + r.trust; } /* the broad history's grudges and friendships carry on */

// ---------------- influence and pull ----------------
const SEAT = { leader: 3, council: 1.6 };
function infl(p) {
  const f = fac(p); if (!f) return 0;
  let auth = p.id === f.leader ? SEAT.leader : f.council.includes(p.id) ? SEAT.council : p.role === 'head' ? 1.2 : 0.6;
  if (f.gov === 'sole' && p.id === f.leader) auth *= 2;
  if (f.gov === 'rotating') auth = Math.sqrt(auth);
  if (f.size < 5000 && p.id === f.leader) auth *= 1.5; /* small groups: leaders count for more */
  return mult(auth, p.charisma, 1 + p.estate / 150, 1 + (p.rep[f.name] || 0) / 15, p.legit);
}
function strength(f) { return baseStrength(f) + (W.allies || []).filter(x => x.active && (x.a === f.name || x.b === f.name)).reduce((s,
  x) => { const o = W.factions[x.a === f.name ? x.b : x.a]; return s + (o && !o.gone ? baseStrength(o) * (x.kind === 'protector' && x.b === f.name ? .5 : .3) : 0); }, 0); }
function baseStrength(f) {
  const ms = members(f);
  const ret = ms.filter(p => !(p.sittingOut > W.year)).reduce((s, p) => s + p.retainers, 0);
  const levy = f.size * 0.02 * clamp(1 - f.food / 15, .3, 1);
  // coin counts only once it is spent on swords (goals_swords.js, 2026-12-18); short of metal, fighters count for less (goals_stocks.js)
  return (ret + levy + (EXT.hiredOf ? EXT.hiredOf(f) : (f.coin
    || 0) / (DAY * 200))) * (EXT.armsMult ? EXT.armsMult(f) : 1) * (EXT.smithMult ? EXT.smithMult(f) : 1); /* good smiths arm a house better (goals_craft.js) */
}

// what a grievance is about: the latest wrong the target's side did to us (as we believe it)
const WRONG = { killHidden: f => 'the secret killing of ' + nameOf(f.target), killOpen: f => 'the killing of ' + nameOf(f.target), placeTaken: f => 'the taking of ' + f.place,
  raid: f => 'the raid on ' + f.place, withhold: () => 'the trade stoppage', landRefused: () => 'being refused land', bloodPriceRefused: () => 'a refused blood-price',
  siegeFailed: f => 'the attack on ' + f.place, usurp: f => 'the murder of ' + nameOf(f.target), attackFail: f => 'the attempt on ' + nameOf(f.target),
  duelDeath: f => 'the death of ' + nameOf(f.target) + ' in a duel', elope: f => 'the elopement of ' + nameOf(f.target), claimRefused: f => 'the refusal of ' + f.what,
  claimDenied: f => 'a false accusation', rulingIgnored: () => 'the defiance of an arbiter\'s ruling', usurpFail: f => 'the attempt to seize the seat from ' + nameOf(f.target),
  shamed: f => 'the shaming of ' + nameOf(f.target), incident: f => f.text.replace(/^./, c => c) };
const nameOf = id => (P(id) && P(id).epithet ? full(P(id)) : P(id) ? P(id).name + (P(id).people === 'Qotiro' ? ' ' + P(id).house : ' of the ' + P(id).house.replace(/^of the /, '')) : 'someone');
function causeP(pid, tid) { LASTCAUSE = null; for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i];
  if (!WRONG[f.verb] && f.verb !== 'duelRefused' && f.verb !== 'urgeSeat' && f.verb !== 'hushThreat') continue;
  const mine = f.target === pid || kin(P(pid)).some(k => k.id === f.target) || (f.target && P(f.target) && P(f.target).spouse === pid);
  if (mine && f.shown === tid && P(pid).knows.has(f.id)) return (LASTCAUSE = f.id,
  f.y) + ': ' + (WRONG[f.verb] ? WRONG[f.verb](f) : f.verb === 'urgeSeat' ? 'a challenge for the seat' : f.verb === 'hushThreat' ? 'being threatened into silence' : 'a refused duel'); } return null; }
let LASTCAUSE = null, CURGOAL = null;
function causeOf(fname, target) { LASTCAUSE = null; for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (!WRONG[f.verb]) continue;
  const vic = f.harmFaction === fname || (P(f.target) && P(f.target).faction === fname); const by = P(f.shown) && P(f.shown).faction === target;
  if (vic && by && f.publicIn.size && f.y > (SETTLED[fname + '|' + target] || 0)) { LASTCAUSE = f.id; return f.y + ': ' + WRONG[f.verb](f); } } return null; }

// ---------------- goals ----------------
// who: 'p' person, 'f' faction (gap 2). maxAge in seasons and give-up tests (gap 1).
const GOALS = {
  avenge: { who: 'both', maxAge: 16, done: (a, g) => grievOf(a, g.target) < 2.5, gone: g => isGone(g.target) },
  food: { who: 'f', maxAge: 8, done: a => spare(a) >= 1.5 },
  home: { who: 'f', maxAge: 40, done: a => a.places.length > 0 },
  takePlace: { who: 'f', maxAge: 16, done: (a, g) => W.places[g.target].holder === a.name,
    gone: g => (g.tf && W.places[g.target].holder !== g.tf) || W.year - (W.places[g.target].changedY || -99) < 20 },
  peace: { who: 'f', maxAge: 12, done: (a, g) => grievOf(a, g.target) < 2 && !a.wars.has(g.target) },
  marry: { who: 'p', maxAge: 20, done: a => !!HELP.married(a) },
  seat: { who: 'p', maxAge: 12, done: a => a.offices.includes('leader') },
  remove: { who: 'p', maxAge: 16, done: (a, g) => isGone(g.target), gone: g => isGone(g.target) },
  standing: { who: 'p', maxAge: 10, done: a => (a.rep[a.faction] || 0) > 3 },
  truth: { who: 'p', maxAge: 16, done: (a, g) => !!W.facts[g.target].revealed },
  answer: { who: 'f', maxAge: 10, done: (a, g) => !W.wrongs[g.wrong] || !W.wrongs[g.wrong].open || (W.wrongs[g.wrong].escalated && !g.plan), gone: g => isGone(g.target) },
  hush: { who: 'p', maxAge: 8, done: (a, g) => spreadOf(W.facts[g.target]) <= 2 },
};
const isGone = t => (t && P(t) ? !!P(t).died : t && W.factions[t] ? W.factions[t].gone : false);
function grievOf(a, t) { const ak = a.id || a.name, tk = P(t) ? t : t; let g = peek(ak, tk).griev; if (W.factions[t] && a.faction) g = Math.max(g, peek(a.faction, t).griev); return g; }
const spreadOf = f => [...f.knowers].filter(id => id !== f.actor && !(f.helpers || []).includes(id)).length;

function addGoal(a, type, target, why, extra) {
  if (target != null && (target === a.id || (a.name && !a.id && target === a.name))) return null; /* nobody targets themselves */
  if (a.goals.length >= 3 || a.goals.some(g => g.type === type && g.target === target)) return null;
  { const k = KN.forGoal(type); if (k < 1 && rnd() >= k) return null; } /* a slider below 1 makes this kind of goal rarer; 0 = never */
  const g = { type, target, since: W.year * 4 + W.season, why, plan: null, step: 0, fac: a.id ? a.faction : undefined, ...extra };
  a.goals.push(g); return g;
}

// ---------------- recipes ----------------
// Each recipe: goal, key, who, time (seasons), cost (coin), ok(actor, goal), steps: [fn(actor, goal) -> 'next'|'done'|'fail'|'wait']
// Score = leaning(people) x situation weights / time-and-cost penalty (gap 3).
const R = [];
const recipe = r => R.push(r);
const peopleOf = a => a.people;
const lean = (key, a) => ((LEAN[key] || {})[peopleOf(a)] || 1);
const coinOf = a => a.coin;
const leaderOf = a => { if (a.id) return a; const l = a.leader && HELP.leaderOf(a); if (l && !l.died) return l;
  return { id: null, vals: PEOPLES[a.people].values, temper: 'wary', retainers: 0, faction: a.name, place: a.places[0] || null, coin: a.coin, rep: {} }; };
const fname = t => (W.factions[t] ? t : P(t) ? full(P(t)) : t);
const targetFaction = t => (W.factions[t] ? W.factions[t] : P(t) ? fac(P(t)) : null);
const pickVictim = (t, hurt) => { if (P(t)) return P(t); const f = W.factions[t]; const ms = members(f).filter(p => age(p) >= 12);
  return hurt ? ms.sort((a, b) => infl(b) - infl(a))[Math.min(ms.length - 1, 1 + Math.floor(rnd() * 3))] : pick(ms); };

// --- avenge
recipe({ goal: 'avenge', key: 'avenge.bloodForBlood', who: 'both', time: 2, cost: 5,
  w: (a, g) => mult(TEMPER_W(leaderOf(a), 'hard', 1.5), leaderOf(a).vals.honour, strengthRatio(a, g.target)),
  steps: [(a, g) => { /* attack: open if honour high and little to fear, hidden otherwise */
    const v = pickVictim(g.target, true);
      const doer = a.id ? a : (adults(a).filter(p => p.id !== a.leader && (!v || p.id !== v.id) && !p.captive).sort((x,
      y) => (y.retainers * y.vals.honour) - (x.retainers * x.vals.honour))[0] || leaderOf(a)); if (!v || !doer.id || doer === v) return 'fail';
    const hidden = doer.vals.honour < 1.1 || peek(doer.faction, v.faction).fear > 4 || rnd() < .35;
    const hand = hidden && rnd() < .6 ? hireHand(doer, v) : null;
    if (hidden && !g.frameOn && rnd() < .3) { const sc = alive().find(p => p.faction !== doer.faction && p.faction !== v.faction && peek(v.faction, p.faction).griev + peek(v.faction,
      p.faction).fear > 1.5); if (sc) g.frameOn = sc.id; }
    const s = (doer.retainers + 5) * (hidden ? 1.5 : 1), d = v.retainers + 3;
    const win = !(EXT.madeStops && EXT.madeStops('kill', { place: v.place, victim: v, actor: doer.id, fac: doer.faction })) && rnd() < s / (s + d);
    const frameOn = hidden && g.frameOn ? g.frameOn : null;
    if (win) { kill(v, doer.id); fact({ verb: hidden ? 'killHidden' : 'killOpen', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'hidden' : 'public', size: 6, harm: 6,
      tags: hidden ? 'killHidden' : 'killOpen', helpers: hand ? [hand.id] : [], shown: frameOn || (hidden ? null : doer.id), why: g.why, goalOf: a.name || a.id }); settle(a, g.target, 5);
      return 'done'; }
    fact({ verb: 'attackFail', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'private' : 'public', witnesses: [v.id], size: 3, tags: 'attackOpen', why: g.why });
      doer.retainers = Math.max(0, doer.retainers - 3); return 'fail';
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
recipe({ goal: 'avenge', key: 'avenge.bloodPrice', who: 'f', time: 2, cost: 0,
  w: (a, g) => mult(leaderOf(a).vals.fair, strengthRatio(a, g.target)),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    const payer = P(g.target) || leaderOf(tf); const ask = Math.round((10 + grievOf(a, g.target) * 6) * DAY * 10);
    const fearIt = peek(payer.faction, a.faction || a.name).fear + strengthRatio(a, g.target) * 2;
    const pays = (payer.coin || tf.coin) >= ask && rnd() < clamp((payer.vals.fair + fearIt / 6) * .45, .05, .9);
    if (pays) { moveCoin(payer.coin >= ask ? payer : tf, a, ask); clearAvenge([a, ...(a.name ? members(a) : [])], [g.target]); { const an = a.name || a.faction;
      SETTLED[an + '|' + tf.name] = W.year; L(an, tf.name).griev = Math.min(1.5, L(an, tf.name).griev); } if (a.id) L(a.id, g.target).griev = Math.min(1, L(a.id, g.target).griev);
      fact({ verb: 'bloodPrice', fac: tf.name, tfac: a.name || a.faction, actor: payer.id, target: leaderOf(a).id, place: leaderOf(a).place, size: 3, tags: 'bloodPricePaid', amount: ask,
      why: g.why }); settle(a, g.target, 6); return 'done'; }
    fact({ verb: 'bloodPriceRefused', fac: tf.name, tfac: a.name || a.faction, actor: payer.id, target: leaderOf(a).id, place: payer.place, size: 3, amount: ask, why: g.why,
      harmFaction: a.faction || a.name });
    return 'fail';
  }] });
recipe({ goal: 'avenge', key: 'avenge.arbiter', who: 'f', time: 3, cost: 10,
  ok: (a, g) => alive().some(p => p.people === 'Tadoro' && age(p) > 30) && !W.facts.slice(-300).some(f => f.verb === 'arbiter' && f.tfac === (a.name || a.faction)
    && f.ofac === (targetFaction(g.target) || {}).name && W.year - f.y < 5),
  w: (a, g) => mult(leaderOf(a).vals.order, leaderOf(a).vals.fair, (tadoroFac() && peek(a.faction || a.name, tadoroFac().name).trust > 2) ? 1.2 : .8),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    const arb = alive().filter(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== tf.name && p.faction !== (a.name || a.faction)).sort((x, y) => (y.vals.fair) - (x.vals.fair))[0];
      if (!arb) return 'fail';
    // the arbiter rules on the truth only if the truth is known to them; otherwise on the public version
    const wrong = W.facts.filter(f => f.harm && f.shown && (P(f.shown) || {}).faction === tf.name && P(f.target) && P(f.target).faction === (a.faction || a.name)).pop();
    const guilty = wrong && (wrong.shown === wrong.actor || arb.knows.has(wrong.id) && arb.learned && arb.learned.has(wrong.id));
    const cv0 = guilty ? comply(tf, a.name ? a : fac(a), { stakes: 'token', arbiter: true }) : { yes: true }; const accepted = cv0.yes; if (guilty && !accepted) defied(tf, a.name ? a : fac(a), cv0);
    fact({ verb: 'arbiter', choice: guilty ? cv0.why : null, tfac: a.name || a.faction, ofac: tf.name, actor: arb.id, target: leaderOf(a).id, other: leaderOf(tf).id, place: arb.place,
      size: 3, tags: 'arbiter', ruling: guilty ? 'guilty' : 'notGuilty', accepted, why: g.why });
    if (guilty && accepted) { moveCoin(tf, a, 30); settle(a, g.target, 7); L(tf.name, a.faction || a.name).griev += 1; return 'done'; }
    if (!guilty) { settle(a, g.target, 2); L(a.faction || a.name, arb.id).griev += 2; return 'done'; }
    return 'fail';
  }] });
recipe({ goal: 'avenge', key: 'avenge.withhold', who: 'f', time: 4, cost: 0, ok: (a, g) => { const tf = targetFaction(g.target);
  return tf && !(tf.withheld[a.name] > 0) && !W.facts.slice(-200).some(f => f.verb === 'withhold' && f.fac === a.name && f.tfac === tf.name && W.year - f.y < 4); },
  w: a => mult(leaderOf(a).vals.fair < 1.2 ? 1 : .8, TEMPER_W(leaderOf(a), 'wary', 1.3)),
  steps: [(a, g) => {
    const tf = targetFaction(g.target); if (!tf) return 'fail';
    tf.withheld[a.name] = 6; /* six seasons */
    const what = { Horaro: 'stopped the morning boats to', Roduro: 'withdrew its Stone Tenders from', Tadoro: 'closed its exchange houses to', Qotiro: 'stopped its mess-hall trade with' }[a.people];
    fact({ verb: 'withhold', tfac: tf.name, fac: a.name, actor: a.leader, target: leaderOf(tf).id, place: HELP.leaderOf(a).place, size: 3, tags: 'withhold', what, why: g.why, harmFaction: tf.name });
    settle(a, g.target, 3); return 'done';
  }] });

// --- food (faction)
const shortfall = a => Math.max(1, 1.5 - spare(a));
// grain prices are local (2026-12-18): each quarter of the island has its own price from its own harvest; a house pays its home price
const grainPrice = f => { const pl = f && f.places && f.places.length && W.places[f.places[0]];
  return pl && W.grainPriceR && W.clim ? (W.grainPriceR[regionOf(pl)] || W.grainPrice || GRAIN) : (W.grainPrice || GRAIN); };
const needCost = a => Math.round(shortfall(a) * a.size * grainPrice(a));
recipe({ goal: 'food', key: 'food.trade', who: 'f', time: 1, cost: a => needCost(a), ok: a => a.coin >= needCost(a) * .5 && canBuy(a),
  w: a => mult(leaderOf(a).vals.fair, 2),
  steps: [a => { if (a.outcast) return 'fail';
    const partner = Object.values(W.factions).filter(f => f !== a && !f.gone && !f.outcast && spare(f) > 1.5 && !a.wars.has(f.name) && !a.withheld[f.name] && !f.withheld[a.name]
    && !cutBetween(a.name, f.name) && peek(f.name, a.name).griev < 6).sort((x, y) => (EXT.facDist(a, x) - EXT.facDist(a, y)) * 2 + peek(a.name, y.name).trust - peek(a.name,
    x.name).trust)[0]; if (!partner) return 'fail'; const haul = (1 + .15 * Math.max(0, EXT.facDist(a, partner) - 1)) * (EXT.beastHaul ? EXT.beastHaul(a, partner) : 1);
    const want = Math.min(shortfall(a) * a.size, (spare(partner) - 1) * partner.size, Math.floor(a.coin / (grainPrice(a) * haul))); if (want <= 0) return 'fail';
    moveCoin(a, partner, Math.round(want * grainPrice(a) * haul)); a.grain += want; partner.grain -= want; hungerOf(a); addTie(partner.name, a.name, 'trade');
    addTie(a.name, partner.name, 'trade'); L(a.name, partner.name).trust += .3; L(partner.name, a.name).trust += .3;
    (W.lastTrade = W.lastTrade || {}), fact({ verb: 'tradeGrain', fac: a.name, tfac: partner.name, actor: a.leader, target: partner.leader, place: HELP.leaderOf(a).place, size: 1,
    vis: 'private', amount: Math.round(want * grainPrice(a)), price: +grainPrice(a).toFixed(1), quiet: W.year - (W.lastTrade[a.name + '|' + partner.name] ?? -99) < 10 }),
    (W.lastTrade[a.name + '|' + partner.name] = W.year); return 'done'; }] });
recipe({ goal: 'food', key: 'food.ask', who: 'f', time: 1, cost: 0,
  w: a => mult(1 / leaderOf(a).vals.honour, a.coin >= needCost(a) ? .25 : 1), /* you ask for charity when you cannot pay */
  steps: [a => { const giver = Object.values(W.factions).filter(f => f !== a && !f.gone && !(f.player && W.askPlayerNot) && spare(f) > 1.5 && !a.wars.has(f.name) && !cutBetween(a.name,
    f.name) && feudLevel(a.name, f.name) === 0).sort((x, y) => peek(y.name, a.name).trust - peek(x.name, a.name).trust)[0]; if (!giver) return 'fail'; const lead = leaderOf(giver);
    const yes = rnd() < clamp((lead.vals.mercy + lead.vals.outsiders - 1) * .45 + peek(giver.name, a.name).trust / 20 - peek(giver.name, a.name).griev / 15, .05, .9);
    fact({ verb: yes ? 'helpGiven' : 'helpRefused', actor: lead.id, target: a.leader, place: lead.place, size: yes ? 3 : 1, tags: yes ? 'welcome' : null });
    if (yes) { const gift = Math.max(0, Math.min(shortfall(a) * a.size, (spare(giver) - 1) * giver.size)); giver.grain -= gift; a.grain += gift; hungerOf(a);
    L(a.name, giver.name).debts.push({ what: 'grain', y: W.year }); L(a.name, giver.name).trust += 1; return 'done'; } L(a.name, giver.name).griev += 1; return 'fail'; }] });
const canBuy = a => a.coin >= needCost(a) * .5 && Object.values(W.factions).some(f => f !== a && !f.gone && spare(f) > 1.5 && !a.wars.has(f.name) && !a.withheld[f.name]
  && !f.withheld[a.name] && !cutBetween(a.name, f.name) && peek(f.name, a.name).griev < 6);
recipe({ goal: 'food', key: 'food.raid', who: 'f', time: 1, cost: 0, ok: a => { const ok = a.food >= 6 && !canBuy(a);
  if (ok && process.env.DEBUGRAID) console.error(W.year, W.season, a.name, 'n', a.size, 'coin', Math.round(a.coin), 'need', needCost(a), 'spare', spare(a).toFixed(1),
  Object.values(W.factions).filter(f => f !== a && !f.gone).map(f => f.name.slice(4, 9) + ':' + spare(f).toFixed(1) + '/g' + peek(f.name, a.name).griev.toFixed(0) + (cutBetween(a.name,
  f.name) ? 'CUT' : '') + (a.withheld[f.name] > 0 || f.withheld[a.name] > 0 ? 'W' : '')).join(' ')); return ok; },
  w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'hard', 1.4), a.food > 7 ? 1.6 : .7),
  steps: [(a, g) => {
    const vic = Object.values(W.places).filter(pl => pl.holder && pl.holder !== a.name && EXT.reachMult(a,
      pl.name) > 0 && (a.food >= 9 || W.year - (SETTLED[a.name + '|' + pl.holder] || -99) > 8) && !(W.ties.some(t => t.from === pl.holder && t.to === a.name && t.active
      && t.kind === 'trade'))).sort((x, y) => (x.walls - y.walls) - feudLevel(a.name, x.holder) + feudLevel(a.name, y.holder) + (EXT.toPlace(a, x.name) - EXT.toPlace(a,
      y.name)) * 2 + (rnd() - .5) * 2)[0]; if (!vic) return 'fail';
    const vf = W.factions[vic.holder]; const s = strength(a) * .5, d = strength(vf) * .3 * (1 + vic.walls * .3);
    const win = !(EXT.madeStops && EXT.madeStops('raid', { place: vic.name, fac: a.name })) && rnd() < s / (s + d); const lead = leaderOf(a);
    let loot = 0; if (win) { loot = Math.round(Math.min(vf.grain * .15, a.size * 2)); vf.grain -= loot; a.grain += loot; hungerOf(a); hungerOf(vf); }
    // a hungry raid on someone who already owes you is also your answer to them: it uses up the one escalation
    const owed = openWrongsTo(a.name).find(w => w.by === vf.name && !w.escalated);
    if (owed) { owed.escalated = true; for (const og of a.goals) if (og.wrong === owed.id) og.plan = null; }
    fact({ verb: win ? 'raid' : 'raidFail', fac: a.name, tfac: vf.name, actor: lead.id, target: vf.leader, place: vic.name, size: 3, tags: 'raid', harmFaction: vf.name, loot,
      why: owed ? [...g.why, 'answering ' + wrongText(owed)] : g.why, answers: owed ? owed.id : undefined });
    return win ? 'done' : 'fail';
  }] });

// --- find a home (the Last Wave)
recipe({ goal: 'home', key: 'home.ask', who: 'f', time: 2, cost: 0,
  w: a => mult(1 / leaderOf(a).vals.honour * 1.4),
  steps: [a => {
    const host = Object.values(W.factions).filter(f => f !== a && !f.gone && f.places.length > 2).sort((x,
      y) => (leaderOf(y).vals.outsiders + leaderOf(y).vals.mercy) - (leaderOf(x).vals.outsiders + leaderOf(x).vals.mercy))[0]; if (!host) return 'fail';
    const lead = leaderOf(host); const yes = rnd() < clamp((lead.vals.outsiders + lead.vals.mercy - 1.6) * .8 + peek(host.name, a.name).trust / 15, .05, .8);
    if (yes && host.places.length < 2) { fact({ verb: 'landRefused', actor: lead.id, target: a.leader, place: host.places[0], size: 2, why: ['they had only the one town'] }); return 'fail'; }
    if (yes) { const seatN = host.places.find(n => host.name.endsWith(' of ' + n)) || host.places.slice().sort((x, y) => W.places[y].size - W.places[x].size)[0];
      const land = host.places.filter(n => n !== seatN).sort((x, y) => W.places[x].land - W.places[y].land)[0]; const kept = W.places[land].size; giveLand(host, a, land, 'granted');
      a.size -= kept; host.size += kept; W.places[land].size = a.size; addTie(host.name, a.name, 'trade'); addTie(a.name, host.name, 'trade');
      fact({ verb: 'landGranted', actor: lead.id, target: a.leader, place: land, size: 6, tags: 'welcome', why: ['asked for land'] });
      L(a.name, host.name).debts.push({ what: 'land at ' + land, y: W.year }); L(a.name, host.name).trust += 2; return 'done'; }
    fact({ verb: 'landRefused', actor: lead.id, target: a.leader, place: lead.place, size: 3, why: [], harmFaction: a.name }); return 'fail';
  }] });
recipe({ goal: 'home', key: 'home.settle', who: 'f', time: 2, cost: 20, ok: () => Object.values(W.places).some(p => !p.holder && !p.swallowed),
  w: () => 1.2,
  steps: [a => { const pl = Object.values(W.places).filter(p => !p.holder && !p.swallowed)[0]; if (!pl) return 'fail'; pl.holder = a.name; pl.people = a.people; pl.size = a.size;
    a.places.push(pl.name); members(a).forEach(p => p.place = pl.name); pl.lord = a.leader;
    fact({ verb: 'settled', fac: a.name, actor: a.leader, place: pl.name, size: 6, why: ['no land of their own'] });
    for (const f of Object.values(W.factions)) if (f !== a) L(f.name, a.name).fear += 1; return 'done'; }] });
recipe({ goal: 'home', key: 'home.take', who: 'f', time: 3, cost: 0,
  w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.5), 1 / leaderOf(a).vals.mercy),
  steps: [a => { const tgt = Object.values(W.places).filter(p => p.holder && p.holder !== a.name).sort((x, y) => strength(W.factions[x.holder]) - strength(W.factions[y.holder]))[0];
    if (!tgt) return 'fail'; return siege(a, tgt, ['no land of their own']) ? 'done' : 'fail'; }] });

// --- take a place
recipe({ goal: 'takePlace', key: 'place.siege', who: 'f', time: 4, cost: 20,
  w: (a, g) => mult(leaderOf(a).vals.honour, strengthRatio(a, W.places[g.target].holder)),
  steps: [(a, g) => siege(a, W.places[g.target], g.why) ? 'done' : 'fail'] });
const placePrice = pn => Math.round((W.places[pn].size || 2000) * MONEY.ADULTS * 8 * DAY * 2);
recipe({ goal: 'takePlace', key: 'place.purchase', who: 'f', time: 2, cost: (a, g) => placePrice(g.target), ok: (a, g) => a.coin >= placePrice(g.target),
  w: a => mult(leaderOf(a).vals.fair),
  steps: [(a, g) => { const pl = W.places[g.target]; const hf = W.factions[pl.holder]; if (!hf || hf.places.length < 2) return 'fail';
    const yes = rnd() < clamp(.25 + (hf.food / 20) + (hf.coin < taxYear(hf) * .2 ? .2 : 0) - peek(hf.name, a.name).griev / 15, .02, .7);
    fact({ verb: yes ? 'placeSold' : 'placeNotSold', actor: hf.leader, target: a.leader, place: pl.name, size: yes ? 6 : 1, amount: placePrice(pl.name) });
    if (yes) { moveCoin(a, hf, placePrice(pl.name)); giveLand(hf, a, pl.name, 'sold'); return 'done'; } return 'fail'; }] });

// --- make peace
recipe({ goal: 'peace', key: 'feud.terms', who: 'f', time: 1, cost: 0,
  steps: [(a, g) => { const tf = W.factions[g.target]; if (!tf) return 'fail';
    if (W.facts.slice(-300).some(x => x.verb === 'peaceRefused' && x.fac === tf.name && x.tfac === a.name && W.year - x.y <= 1)) return 'fail'; const tl = leaderOf(tf);
    const askedLately = W.facts.slice(-300).some(x => (x.verb === 'peaceRefused' || x.verb === 'apologyRefused') && x.fac === tf.name && x.tfac === a.name && W.year - x.y <= 2);
    const yes = askedLately || rnd() < clamp(.5 - peek(tf.name, a.name).griev / 15 + tl.vals.mercy * .2 + (tf.food > 6 ? .2 : 0), .05, .9);
    fact({ verb: yes ? 'peaceMade' : 'peaceRefused', fac: a.name, tfac: tf.name, actor: a.leader, target: tl.id, place: tl.place, size: yes ? 6 : 1, tags: yes ? 'peace' : null,
    why: g.why }); if (yes) makePeace(a, tf); return yes ? 'done' : 'fail'; }] });
recipe({ goal: 'peace', key: 'feud.arbiter', who: 'f', time: 2, cost: 15, ok: () => !!tadoroFac(),
  steps: [(a, g) => { const tf = W.factions[g.target]; const arb = tf && alive().find(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== tf.name && p.faction !== a.name);
    if (!tf || !arb) return 'fail'; const yes = rnd() < clamp(leaderOf(tf).vals.order * .55, .1, .9);
    fact({ verb: yes ? 'peaceArbiter' : 'arbiterSpurned', tfac: a.name, ofac: tf.name, actor: arb.id, target: a.leader, other: tf.leader, place: arb.place, size: yes ? 6 : 3,
    tags: yes ? 'arbiter' : null }); if (yes) makePeace(a, tf); return yes ? 'done' : 'fail'; }] });
recipe({ goal: 'peace', key: 'feud.marriage', who: 'f', time: 2, cost: 0,
  ok: (a, g) => W.factions[g.target] && single(a).length && single(W.factions[g.target]).length,
  steps: [(a, g) => { const tf = W.factions[g.target]; const x = single(a)[0]; if (!x) return 'fail'; const y = single(tf).find(p => p.sex !== x.sex); if (!y) return 'fail';
    const yes = rnd() < .55; if (yes) { marry(x, y, 'to end the feud between ' + a.name + ' and ' + tf.name); if (x.spouse !== y.id) return 'fail'; makePeace(a, tf); return 'done';
    } fact({ verb: 'matchRefused', actor: tf.leader, target: a.leader, place: (HELP.leaderOf(tf) || {}).place, size: 1 }); return 'fail'; }] });

// --- personal goals
recipe({ goal: 'marry', key: 'marry.court', who: 'p', time: 2, cost: 0,
  steps: [a => { const pool = alive().filter(p => p.sex !== a.sex && !HELP.married(p) && !p.away && p.house !== a.house && !p.parents.some(x => a.parents.includes(x))
    && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55 && (p.faction === a.faction || (rnd() < .25 && EXT.placeDist(a.place, p.place) <= 1)));
    if (!pool.length) return 'fail'; const y = pool.sort((p, q) => (q.estate - p.estate) * .02 + (rnd() - .5) * 3)[0]; const fam = y.parents.map(P).find(q => q && !q.died);
    const famOK = !fam || rnd() < clamp(.6 + (a.estate - y.estate) / 200 - peek(fam.id, a.id).griev / 10 - (fam.faction !== a.faction ? .2 : 0), .1, .95); if (famOK) { marry(a, y);
    return 'done'; } if (a.defiance > 1.25 && rnd() < .5) { marry(a, y, null, true); return 'done'; } return 'fail'; }] });
recipe({ goal: 'standing', key: 'standing.feast', who: 'p', time: 1, cost: 1400, ok: a => a.coin >= 1400,
  steps: [a => { a.coin -= 1400; fact({ verb: 'feast', actor: a.id, place: a.place, size: 1, tags: 'feast' }); a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 1.5, -10, 10); return 'done'; }] });
recipe({ goal: 'standing', key: 'standing.shrine', who: 'p', time: 4, cost: 2800, ok: a => a.coin >= 2800 && !!(EXT.homePlace && EXT.homePlace(a)),
  steps: [a => { a.coin -= 2800; a.estate += 10;
    fact({ verb: 'shrine', actor: a.id, place: EXT.homePlace ? EXT.homePlace(a) : a.place, size: 3, tags: 'buildShrine', faith: a.faiths[0].faith }); return 'done'; }] });
recipe({ goal: 'standing', key: 'standing.duel', who: 'p', time: 1, cost: 0, ok: a => PEOPLES[a.people].duels,
  steps: [a => { const recent = new Set(W.facts.slice(-300).filter(f => /duel/.test(f.verb) && W.year - f.y < 5).flatMap(f => [f.actor, f.target]));
    const rival = pick(alive().filter(p => p.faction !== a.faction && p.place === a.place && age(p) > 18 && !recent.has(p.id)).sort((x, y) => infl(y) - infl(x)).slice(0, 4));
    if (!rival) return 'fail'; const accepts = rnd() < clamp(rival.vals.honour * .5, .1, .9);
    if (!accepts) { fact({ verb: 'duelRefused', actor: rival.id, target: a.id, place: a.place, size: 3, tags: 'duelRefused' }); a.rep[a.faction] = (a.rep[a.faction] || 0) + 1;
    L(a.id, rival.id).griev += 1; return 'done'; } const aw = rnd() < .5; const [w, l] = aw ? [a, rival] : [rival, a];
    fact({ verb: 'duel', actor: a.id, target: rival.id, winner: w.id, shown: w.id, place: a.place, size: 3, tags: 'duelWin', why: ['to win a name'] }); L(l.id, w.id).griev += 2;
    return aw ? 'done' : 'fail'; }] });
recipe({ goal: 'seat', key: 'seat.urge', who: 'p', time: 2, cost: 2100, ok: a => a.coin >= 2100,
  steps: [a => { const f = fac(a); const cur = HELP.leaderOf(f); a.coin -= 2100; const s = infl(a) * (1 + rnd()), c = (cur ? infl(cur) : 1) * (1 + rnd());
    fact({ verb: 'urgeSeat', actor: a.id, target: cur && cur.id, place: a.place, size: 1, vis: 'private', witnesses: f.council });
    if (s > c * 1.4 && f.gov !== 'rotating') { takeSeat(a, 'won over the council'); return 'done'; } if (cur) L(cur.id, a.id).griev += 1.5; return 'fail'; }] });
recipe({ goal: 'seat', key: 'seat.seize', who: 'p', time: 2, cost: 0, ok: a => a.retainers >= 10 && W.year - Math.max(a.exiledY || -99,
  a.defectedY || -99) >= 10 && (!fac(a) || !fac(a).people || fac(a).people === a.people),
  w: a => mult(a.defiance, 1 / a.vals.order, TEMPER_W(a, 'hard', 1.5)),
  steps: [a => { const f = fac(a); const cur = HELP.leaderOf(f); if (!cur) { takeSeat(a, 'took the empty seat'); return 'done';
    } const s = a.retainers * (1 + rnd()), d = (cur.retainers + 5) * (1 + rnd()); if (s > d) { const g0 = CURGOAL; const men = a.retainers; kill(cur, a.id);
    fact({ verb: 'usurp', actor: a.id, target: cur.id, place: cur.place, size: 6, harm: 6, tags: 'seize', men, why: g0 && g0.why ? [].concat(g0.why) : [] }); takeSeat(a, 'by force');
    a.legit = 0.6; return 'done'; } a.retainers = Math.max(0, a.retainers - 5); fact({ verb: 'usurpFail', actor: a.id, target: cur.id, place: cur.place, size: 6, tags: 'seize' });
    L(cur.id, a.id).griev = 10; return 'fail'; }] });
recipe({ goal: 'remove', key: 'remove.hidden', who: 'p', time: 2, cost: 1050, ok: a => a.coin >= 1050,
  w: a => mult(1 / a.vals.honour, 1 / a.vals.mercy, a.defiance),
  steps: [(a, g) => {
    const v = P(g.target); if (!v || v.died) return 'done';
    const hand = hireHand(a, v); a.coin -= 1050;
    // optional step: shift blame onto someone the victim's people already distrust
    const scape = rnd() < .5 ? alive().filter(p => p.faction !== a.faction && p.faction !== v.faction && peek(v.faction, p.faction).griev + peek(v.faction, p.faction).fear > 1.5).sort((x,
      y) => peek(v.faction, y.faction).griev - peek(v.faction, x.faction).griev)[0] : null;
    const win = !(EXT.madeStops && EXT.madeStops('kill', { place: v.place, victim: v, actor: a.id, fac: a.faction })) && rnd() < ((v.guarded || 0) > W.year ? .3 : .6);
    if (win) { kill(v, (hand || a).id); fact({ verb: 'killHidden', actor: a.id, target: v.id, place: v.place, vis: 'hidden', helpers: hand ? [hand.id] : [], shown: scape ? scape.id : null,
      size: 6, harm: 6, tags: scape ? 'frame' : 'killHidden', why: g.why });
      if (scape) { const ff = fact({ verb: 'blameSpread', actor: a.id, target: scape.id, place: v.place, vis: 'hidden', size: 3, tags: 'frame', framed: scape.id, victim: v.id });
      W.facts[W.facts.length - 2].frameFact = ff.id; } return 'done'; }
    fact({ verb: 'attackFail', actor: a.id, target: v.id, place: v.place, vis: 'private', witnesses: [v.id], size: 3, why: g.why }); L(v.id, a.id).griev += 4; return 'fail';
  }] });
recipe({ goal: 'truth', key: 'truth.spy', who: 'p', time: 2, cost: 700, ok: a => a.coin >= 700,
  steps: [(a, g) => { const f = W.facts[g.target]; a.coin -= 700; const helpers = [f.actor, ...(f.helpers || [])].map(P).filter(Boolean);
    const leak = helpers.some(h => h.died || peek(h.id, f.actor).griev > 3) ? .5 : .2; if (rnd() < leak + a.vals.fair * .1) { a.learned = a.learned || new Set(); a.learned.add(f.id);
    fact({ verb: 'truthFound', actor: a.id, target: f.actor, place: a.place, vis: 'private', size: 3, about: f.id, why: g.why }); g.then = 'reveal'; return 'next'; } return 'wait'; },
    (a, g) => { const f = W.facts[g.target]; reveal(f, a); return 'done'; }] });
recipe({ goal: 'hush', key: 'hush.pay', who: 'p', time: 1, cost: 1400, ok: a => a.coin >= 1400,
  steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true; a.coin -= 1400; for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 4;
    fact({ verb: 'hushPaid', actor: a.id, place: a.place, vis: 'hidden', size: 1, about: f.id, tags: 'bribe' }); return 'done'; }] });
recipe({ goal: 'hush', key: 'hush.threaten', who: 'p', time: 1, cost: 0,
  w: a => mult(1 / a.vals.mercy, TEMPER_W(a, 'hard', 1.4)),
  steps: [(a, g) => { const f = W.facts[g.target]; f.hushTried = true; for (const pl of Object.keys(W.places)) f.hushed[pl] = (f.hushed[pl] || 0) + 3;
    const k = [...f.knowers].map(P).find(p => p && !p.died && p.id !== a.id); if (k) { L(k.id, a.id).fear += 2; L(k.id, a.id).griev += 2;
    } fact({ verb: 'hushThreat', actor: a.id, target: k && k.id, place: a.place, vis: 'private', size: 1, about: f.id, tags: 'threaten' }); return 'done'; }] });

// ---------------- wrongs: the ledger that grievance is made of ----------------
// Each wrong: who did it (as believed), to whom, what kind, how big, when, and whether it has been answered.
// One wrong can be claimed once and answered once. Fresh wrongs are urgent; urgency fades and old wrongs go dormant.
W.wrongs = [];
const WK = { killHidden: 'death', killOpen: 'death', usurp: 'death', duelDeath: 'death', attackFail: 'harm', siegeFailed: 'harm', raid: 'theft', placeTaken: 'land', withhold: 'insult',
  landRefused: 'insult', claimRefused: 'insult', claimDenied: 'insult', elope: 'insult', rulingIgnored: 'insult', shamed: 'insult' };
function addWrong(f, toFac, toP) {
  const kind = f.wrongKind || WK[f.verb]; if (!kind || !toFac) return;
  const byP = f.shown ? P(f.shown) : null; const by = f.byFac || (f.snap && f.snap.shown && f.snap.shown.faction) || (byP ? byP.faction : null);
  if (!by || by === toFac || W.wrongs.some(w => w.factId === f.id && w.to === toFac && w.by === by)) return;
  let size = f.size;
  if (f.answers != null) { const orig = W.wrongs[f.answers]; if (orig && orig.by === toFac && f.size <= orig.size + 3) return; size = Math.max(1, size * .5);
    } /* a like-for-like answer to your own wrong is not a new wrong; a bigger one still wounds, but less */
  W.wrongs.push({ id: W.wrongs.length, factId: f.id, y: W.year, s: W.season, by, byP: byP && byP.id, to: toFac, toP: toP || null, kind, size, open: true,
    claim: /^(claimRefused|claimDenied|rulingIgnored)$/.test(f.verb) ? 'refused' : null }); /* a refusal is itself the answer to a demand: no second demand for it */
}
const ageS = w => (W.year * 4 + W.season) - (w.y * 4 + w.s);
const urgency = w => w.size / (1 + ageS(w) / 4);
const openWrongsTo = fn => W.wrongs.filter(w => w.open && w.to === fn && w.by && W.factions[w.by] && !W.factions[w.by].gone);
const feudLevel = (a, b) => W.wrongs.filter(w => w.open && W.year - w.y < 12 && ((w.to === a && w.by === b) || (w.to === b && w.by === a))).length;
// how bad things are between two sides: open wrongs both ways, weighted by size
const feudWeight = (a, b) => { let x = 0, y = 0; for (const w of W.wrongs) if (w.open && W.year - w.y < 12) { if (w.to === a && w.by === b) x += w.size;
  if (w.to === b && w.by === a) y += w.size; } return { x, y, both: Math.min(x, y), sum: x + y }; };
WRONG.oldThread = f => f.wtext || f.text;
WRONG.boundsWalk = f => 'the boundary stone moved toward their land';
const wrongText = w => { const f = W.facts[w.factId]; if (f.verb === 'oldThread') return WRONG.oldThread(f); return f.y + ': ' + (WRONG[f.verb] ? WRONG[f.verb](f) : f.verb); };
function closeWrong(w, how) { w.open = false; w.closedHow = how; w.closedY = W.year; }

// ---------------- ties: real things one faction gives another, which can be cut ----------------
W.ties = [];
const TIEWORD = { tenders: ['lent Stone Tenders to', 'withdrew its Stone Tenders from'], boats: ['ran the morning boats to', 'stopped the morning boats to'],
  exchange: ['kept exchange houses open to', 'closed its exchange houses to'], trade: ['traded with', 'stopped all trade with'], messhall: ['fed the workers of',
  'stopped feeding the workers of'], guards: ['guarded the fields of', 'withdrew its guards from'] };
function addTie(from, to, kind) { if (W.ties.some(t => t.from === from && t.to === to && t.kind === kind)) { const t = W.ties.find(t => t.from === from && t.to === to && t.kind === kind);
  if (!t.cutY) t.active = true; return; } W.ties.push({ from, to, kind, active: true, since: W.year }); }
const liveTies = (from, to) => W.ties.filter(t => t.from === from && t.to === to && t.active);
const cutBetween = (a, b) => W.ties.some(t => t.cutY && ((t.from === a && t.to === b) || (t.from === b && t.to === a)));
function initTies() {
  const F = Object.values(W.factions);
  for (const a of F) for (const b of F) if (a !== b) {
    if (BROAD && (EXT.facDist(a, b) > 2 || peek(a.name, b.name).griev >= 2.5 || peek(b.name, a.name).griev >= 2.5)) continue; /* only neighbours on speaking terms share old arrangements */
    if (a.people === 'Roduro' && (b.people === 'Roduro' || b.people === 'Horaro')) addTie(a.name, b.name, 'tenders'); /* Horaro stilts stand on Roduro-grown stone */
    if (a.people === 'Horaro' && b.people !== 'Horaro') addTie(a.name, b.name, 'boats');
    if (a.people === 'Tadoro') addTie(a.name, b.name, 'exchange');
  }
}

// ---------------- answering a wrong (faction goal) ----------------
const VARY = (w, n) => Math.round(n * (0.8 + ((w.id * 7919 + w.y * 31) % 41) / 100) / 10) * 10; /* each case priced a little differently */
const CLAIM = { death: w => ({ what: 'blood-price', amount: VARY(w, DAY * 300 * Math.max(1, w.size / 3)) }), harm: w => ({ what: 'compensation', amount: VARY(w, DAY * 100 * Math.max(1,
  w.size / 3)) }), theft: w => ({ what: 'repayment', amount: VARY(w, (W.facts[w.factId] && W.facts[w.factId].loot ? W.facts[w.factId].loot * GRAIN * 1.5 : DAY * 150)) }),
  insult: () => ({ what: 'a public apology', amount: 0 }), land: w => ({ what: 'the return of ' + W.facts[w.factId].place, amount: 0 }) };
const theWrong = g => W.wrongs[g.wrong];
function didIt(w) { const f = W.facts[w.factId]; if (!f.actor) return (f.byFac || f.fac) === w.by; const truth = P(f.actor); return !!truth && (truth.faction === w.by || f.fac === w.by); }
const canEscalate = w => w && !w.escalated && (w.claim === 'refused' || (!w.claim && w.size >= 3));
const stillHeld = w => { const x = W.facts[w.factId]; return ['capture', 'hostage'].includes(x.verb) && P(x.target) && P(x.target).captive; };
recipe({ goal: 'answer', key: 'answer.claim', who: 'f', time: 1, cost: 0, ok: (a, g) => theWrong(g) && !theWrong(g).claim && !theWrong(g).escalated && !stillHeld(theWrong(g)),
  w: a => mult(leaderOf(a).vals.fair, leaderOf(a).vals.order),
  steps: [(a, g) => {
    const w = theWrong(g); const tf = W.factions[w.by]; if (!tf || tf.gone) return 'fail';
    const c = CLAIM[w.kind](w); w.claim = 'asked';
    const tl = leaderOf(tf), guilty = didIt(w); const ansW = W.facts[w.factId].answers != null ? W.wrongs[W.facts[w.factId].answers] : null; const answered = ansW && ansW.by === a.name;
    const sr = strengthRatio(a, tf.name);
    const landPl = w.kind === 'land' && W.places[W.facts[w.factId].place];
      const cvd = landPl && guilty && !answered ? comply(tf, a, { stakes: (tf.name.endsWith(' of ' + landPl.name) || tf.places[0] === landPl.name) ? 'seat' : 'town', arbiter: false }) : null;
    const pay = cvd ? cvd.yes : guilty && !answered && (c.amount === 0 || tf.coin >= c.amount)
      && rnd() < clamp((c.amount > tf.coin * .5 ? -.25 : 0) + .2 + tl.vals.fair * .25 + (sr - 1) * .4 + (w.size <= 2 ? .2 : 0) + (w.kind === 'land' ? -.25 : 0) - feudWeight(tf.name,
      a.name).x / 30, .05, .85);
    if (pay) {
      if (cvd && cvd.deal) moveCoin(a, tf, Math.min(cvd.deal, a.coin));
      if (c.amount) moveCoin(tf, a, c.amount);
      if (w.kind === 'land' && W.places[W.facts[w.factId].place].holder === tf.name) giveLand(tf, a, W.facts[w.factId].place, 'returned');
      fact({ verb: 'claimPaid', choice: cvd ? cvd.why : null, fac: tf.name, tfac: a.name, actor: tl.id, target: a.leader, place: tl.place, size: 3, what: c.what, amount: c.amount,
        kind: w.kind, tags: w.kind === 'insult' ? 'apology' : 'bloodPricePaid', for: wrongText(w), why: [] });
      closeWrong(w, 'paid'); SETTLED[a.name + '|' + tf.name] = W.year; return 'done';
    }
    w.claim = 'refused';
    fact({ verb: guilty ? 'claimRefused' : 'claimDenied', choice: cvd ? cvd.why : null, fac: tf.name, tfac: a.name, byFac: guilty ? tf.name : a.name, actor: tl.id, target: a.leader,
      place: tl.place, size: 3, what: c.what, amount: c.amount, for: wrongText(w), answered: answered ? wrongText(ansW) : null,
      ansClause: answered && W.facts[ansW.factId].verb === 'incident', why: [g.why[1]].filter(Boolean), harmFaction: guilty ? a.name : tf.name });
    if (!guilty) addWrongDirect(a.name, tf.name, 'insult', 2, W.facts.length - 1); /* accused of something they didn't do */
    g.cool = 0; return 'fail'; /* escalate next season, never re-ask */
  }] });
recipe({ goal: 'answer', key: 'answer.retaliate', who: 'f', time: 1, cost: 0, ok: (a, g) => canEscalate(theWrong(g)),
  w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.mercy, TEMPER_W(leaderOf(a), 'hard', 1.4)),
  steps: [(a, g) => {
    const w = theWrong(g); const tf = W.factions[w.by]; if (!tf || tf.gone) return 'fail';
    w.escalated = true; const why = g.why;
    if (w.kind === 'theft' || w.kind === 'insult' && rnd() < .5) { /* raid them back */
      const vic = tf.places.map(n => W.places[n]).filter(pl => EXT.reachMult(a, pl.name) > 0).sort((x, y) => EXT.toPlace(a, x.name) - EXT.toPlace(a, y.name) || x.walls - y.walls)[0];
        if (!vic) return 'fail';
      const s = strength(a) * .5 * EXT.reachMult(a, vic.name), d = strength(tf) * .3 * (1 + vic.walls * .3); const win = !(EXT.madeStops && EXT.madeStops('raid', { place: vic.name,
        fac: a.name })) && rnd() < s / (s + d);
      let loot = 0; if (win) { loot = Math.round(Math.min(tf.grain * .1, a.size)); tf.grain -= loot; a.grain += loot; hungerOf(a); hungerOf(tf); }
      fact({ verb: win ? 'raid' : 'raidFail', fac: a.name, tfac: tf.name, actor: leaderOf(a).id, target: tf.leader, place: vic.name, size: 3, tags: 'raid', harmFaction: tf.name, loot, why,
        answers: w.id });
      if (win) { closeWrong(w, 'answered'); return 'done'; } return 'fail';
    }
    if (w.kind === 'land') { const pl = W.places[W.facts[w.factId].place]; if (pl.holder !== tf.name) { closeWrong(w, 'moot'); return 'done'; } const ok = siege(a, pl, why);
      if (ok) closeWrong(w, 'retaken'); return ok ? 'done' : 'fail'; }
    if (w.kind === 'insult') { const t = pick(members(tf).filter(p => age(p) > 16)); if (!t) return 'fail';
      fact({ verb: 'shamed', fac: a.name, tfac: tf.name, actor: leaderOf(a).id, target: t.id, place: t.place, size: 2, tags: 'threaten', why, harmFaction: tf.name, answers: w.id });
      closeWrong(w, 'answered'); return 'done'; }
    // death or harm: a killing in answer, by a captain, openly or in secret
    const doer = adults(a).filter(p => p.id !== a.leader && !p.captive).sort((x, y) => (y.retainers * y.vals.honour) - (x.retainers * x.vals.honour))[0] || leaderOf(a);
    const v = w.byP && P(w.byP) && !P(w.byP).died ? P(w.byP) : pickVictim(tf.name, true); if (!v || !doer.id) return 'fail';
    const hidden = doer.vals.honour < 1.1 || peek(a.name, tf.name).fear > 4 || rnd() < .3;
    const hand = hidden && rnd() < .6 ? hireHand(doer, v) : null;
    const s = (doer.retainers + 5) * (hidden ? 1.5 : 1), d = v.retainers + 3;
    if (!(EXT.madeStops && EXT.madeStops('kill', { place: v.place, victim: v, actor: doer.id, fac: doer.faction })) && rnd() < s / (s + d)) { kill(v, doer.id);
      fact({ verb: hidden ? 'killHidden' : 'killOpen', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'hidden' : 'public', size: w.kind === 'death' ? 6 : 3, harm: 6,
      tags: hidden ? 'killHidden' : 'killOpen', helpers: hand ? [hand.id] : [], shown: hidden ? null : doer.id, why, answers: w.id }); closeWrong(w, 'answered'); return 'done'; }
    fact({ verb: 'attackFail', actor: doer.id, target: v.id, place: v.place, vis: hidden ? 'private' : 'public', witnesses: [v.id], size: 3, tags: 'attackOpen', why, answers: w.id }); return 'fail';
  }] });
recipe({ goal: 'answer', key: 'answer.appeal', who: 'f', time: 1, cost: 10,
  ok: (a, g) => !theWrong(g).appealed && !theWrong(g).escalated && theWrong(g).claim === 'refused' && W.facts[theWrong(g).factId].verb !== 'rulingIgnored'
    && alive().some(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== a.name && p.faction !== theWrong(g).by),
  w: a => mult(leaderOf(a).vals.order, leaderOf(a).vals.fair),
  steps: [(a, g) => {
    const w = theWrong(g); w.appealed = true; w.escalated = true; const tf = W.factions[w.by]; if (!tf) return 'fail';
    const arb = alive().filter(p => p.people === 'Tadoro' && age(p) > 30 && p.faction !== tf.name && p.faction !== a.name).sort((x, y) => y.vals.fair - x.vals.fair)[0];
    const ans = W.facts[w.factId].answers != null ? W.wrongs[W.facts[w.factId].answers] : null; const justified = ans && ans.by === a.name;
    let guilty = !justified && (didIt(w) || (W.facts[w.factId].shown === W.facts[w.factId].actor)); let basis = null;
    { const wf = W.facts[w.factId]; const pl = wf && wf.verb === 'placeTaken' ? W.places[wf.place] : null;
      if (pl && guilty) { const mine = townClaim(a.name, pl), theirs = townClaim(tf.name, pl); /* a taken town: whose claim is better? */
        if (theirs.score > mine.score + 1 || (theirs.score >= mine.score && rnd() < .4)) { guilty = false; basis = theirs.basis; } else if (mine.basis) basis = mine.basis; } }
    const c = CLAIM[w.kind](w); const wpl = W.facts[w.factId] && W.places[W.facts[w.factId].place];
    const stakes = w.kind === 'land' ? (wpl && (tf.name.endsWith(' of ' + wpl.name) || tf.places[0] === wpl.name) ? 'seat' : 'town') : w.kind === 'insult' ? 'token' : 'coin';
    const cv = guilty ? comply(tf, a, { stakes, amount: c.amount, arbiter: true, debt: W.facts[w.factId] && W.facts[w.factId].verb === 'placeForDebt' }) : { yes: true }; const accepted = cv.yes;
    fact({ verb: 'arbiter', tfac: a.name, ofac: tf.name, actor: arb.id, target: a.leader, other: tf.leader, place: arb.place, size: 3, tags: 'arbiter',
      ruling: guilty ? 'guilty' : 'notGuilty', accepted, award: c, matter: wrongText(w), matterClause: W.facts[w.factId].verb === 'incident', justified: justified ? wrongText(ans) : null,
      basis, why: g.why, choice: guilty ? cv.why : null });
    if (!guilty) { closeWrong(w, 'judged false'); return 'done'; }
    if (accepted && cv.deal) moveCoin(a, tf, Math.min(cv.deal, a.coin));
    if (!accepted) { defied(tf, a, cv); const dz = W.defiances[W.defiances.length - 1]; if (dz && dz.loser === tf.name) { dz.stakes = stakes;
      dz.place = w.kind === 'land' ? W.facts[w.factId].place : null; dz.amount = c.amount || 0; } }
    if (accepted) { if (c.amount) moveCoin(tf, a, Math.min(c.amount, tf.coin));
      if (w.kind === 'land' && W.places[W.facts[w.factId].place].holder === tf.name) giveLand(tf, a, W.facts[w.factId].place, 'returned'); closeWrong(w, 'judged');
      SETTLED[a.name + '|' + tf.name] = W.year; return 'done'; }
    fact({ verb: 'rulingIgnored', fac: tf.name, tfac: a.name, byFac: tf.name, actor: tf.leader, target: arb.id, place: arb.place, size: 3, tags: 'rulingIgnored', harmFaction: a.name,
      why: ['the ruling of ' + full(arb)] });
    return 'fail';
  }] });
recipe({ goal: 'answer', key: 'answer.cut', who: 'f', time: 1, cost: 0, ok: (a, g) => canEscalate(theWrong(g)) && liveTies(a.name, theWrong(g).by).length > 0,
  w: a => mult(TEMPER_W(leaderOf(a), 'wary', 1.3), leaderOf(a).vals.fair < 1.2 ? 1.1 : .9),
  steps: [(a, g) => {
    const w = theWrong(g); w.escalated = true; const t = liveTies(a.name, w.by)[0]; t.active = false; t.cutY = W.year; const tf = W.factions[w.by];
    tf.withheld[a.name] = 8;
    fact({ verb: 'withhold', fac: a.name, tfac: w.by, actor: a.leader, target: tf.leader, place: HELP.leaderOf(a).place, size: 3, tags: 'withhold', what: TIEWORD[t.kind][1], why: g.why,
      harmFaction: w.by, answers: w.id });
    if (w.kind !== 'death') closeWrong(w, 'answered'); else w.size = Math.max(1, w.size - 2);
    return 'done';
  }] });
recipe({ goal: 'answer', key: 'answer.forgive', who: 'f', time: 1, cost: 0, ok: (a, g) => !theWrong(g).escalated && theWrong(g).kind !== 'land' && !(['capture',
  'hostage'].includes(W.facts[theWrong(g).factId].verb) && P(W.facts[theWrong(g).factId].target) && P(W.facts[theWrong(g).factId].target).captive) && (theWrong(g).kind !== 'death'
  || leaderOf(a).vals.mercy > 1.2), /* land and blood are not simply let go */
  w: a => mult(leaderOf(a).vals.mercy, leaderOf(a).vals.mercy, TEMPER_W(leaderOf(a), 'soft', 1.4)),
  steps: [(a, g) => { const w = theWrong(g);
    fact({ verb: 'forgiven', fac: a.name, tfac: w.by, actor: a.leader, place: HELP.leaderOf(a).place, size: 3, tags: 'peace', what: wrongText(w),
    clause: W.facts[w.factId].verb === 'incident', why: [] }); closeWrong(w, 'forgiven'); L(w.by, a.name).trust += 1; return 'done'; }] });
function addWrongDirect(toFac, byFac, kind, size, factId) { W.wrongs.push({ id: W.wrongs.length, factId, y: W.year, s: W.season, by: byFac, byP: null, to: toFac, toP: null, kind, size,
  open: true, claim: null }); }

// ---------------- helpers for recipes ----------------
function TEMPER_W(p, t, w) { return p && p.temper === t ? w : 1; }
function strengthRatio(a, t) { const af = a.name ? a : fac(a); const tf = targetFaction(t); if (!af || !tf) return 1; return clamp(Math.sqrt(strength(af) / Math.max(1, strength(tf))), .4, 1.8); }
function hireHand(p, v) { const close = v ? new Set([v.id, ...kin(v).map(k => k.id)]) : new Set();
  const pool = alive().filter(x => x.faction !== p.faction && (!v || (x.faction !== v.faction && x.house !== v.house)) && !close.has(x.id) && !(x.spouse && close.has(x.spouse))
  && age(x) > 18 && x.coin < DAY * 150 && !x.offices.length && !x.captive && !Object.values(W.factions).some(f => f.heir === x.id)); if (!pool.length) return null;
  const near = v ? pool.filter(x => EXT.placeDist(x.place, v.place) <= 1) : pool; return pick(near.length ? near : pool); }
function moveCoin(from, to, n) { from.coin -= n; to.coin += n; }
function settle(a, t, amount) { const k = a.id || a.name; L(k, t).griev = Math.max(0, L(k, t).griev - amount);
  if (a.faction) L(a.faction, targetFaction(t) ? targetFaction(t).name : t).griev = Math.max(0, L(a.faction, targetFaction(t) ? targetFaction(t).name : t).griev - amount * .5); }
function kill(v, by) { if (v.died) return; ALIVE = null; v.died = W.year; (W.deadQueue = W.deadQueue || []).push(v.id); v.killedBy = by; endOffices(v); }
function endOffices(v) { for (const f of Object.values(W.factions)) { if (f.leader === v.id) { f.leader = null; f.vacant = true; } f.council = f.council.filter(id => id !== v.id);
  } for (const pl of Object.values(W.places)) if (pl.lord === v.id) { const h = v.children.map(P).find(c => c && !c.died && age(c) >= 16); pl.lord = h ? h.id : null; } v.offices = []; }
function takeSeat(p, how) { const f = fac(p); const prev = f.leader && HELP.leaderOf(f); if (prev) prev.offices = prev.offices.filter(o => o !== 'leader'); f.leader = p.id; f.vacant = false;
  p.offices.push('leader'); fact({ verb: 'seat', actor: p.id, place: p.place, faction: f.name, size: 3, how }); }
function giveLand(from, to, pn, how) { const pl = W.places[pn]; (pl.held = pl.held || []).push({ fac: from.name, until: W.year, how }); pl.changedY = W.year;
  from.places = from.places.filter(x => x !== pn); to.places.push(pn); pl.holder = to.name; if (!pl.size) pl.size = 2000; to.size += pl.size; from.size = Math.max(0, from.size - pl.size);
  pl.lord = to.leader; pl.people = to.people; members(to).filter(p => !p.place || rnd() < .4).forEach(p => p.place = pn);
  // the losing side's notables who lived there go to one of its remaining towns (or with their leader if it has none)
  for (const p of members(from).filter(p => p.place === pn && !p.captive)) p.place = from.places.length ? from.places[Math.floor(rnd() * from.places.length)] : (HELP.leaderOf(from)
    && HELP.leaderOf(from).place !== pn ? HELP.leaderOf(from).place : null); }
// how good a side's claim to a town is: who founded it, how long each held it, whose people live there, a deed
function townClaim(fn, pl) { const f = W.factions[fn]; if (!f || !pl) return { score: 0, basis: null }; let score = 0, basis = null;
  const held = pl.held || []; let since = pl.foundedY ?? pl.founded ?? (W.START || 300) - 100; let years = 0;
  for (const h of held) { if (h.fac === fn) years += Math.max(0, h.until - since); since = h.until; } if (pl.holder === fn) years += Math.max(0, W.year - since);
  const firstHolder = held.length ? held[0].fac : pl.holder; if (firstHolder === fn) { score += 2; basis = `${fn} had held ${pl.name} first`; }
  if (years >= 40) { score += 2; basis = basis || `${fn} had held ${pl.name} for ${Math.round(years / 10) * 10} years`; }
  { const share = pl.mix ? (pl.mix[f.people] || 0) : pl.people === f.people ? 1 : 0; if (share >= .35) { score += share >= .65 ? 1 : .5;
    basis = basis || (share >= .65 ? `the people of ${pl.name} were ${f.people}, like ${fn}` : `many of the people of ${pl.name} were ${f.people}, like ${fn}`);
    } } /* the mix of peoples in a town (goals_peoples.js) */
  if (fn.endsWith(' of ' + pl.name)) { score += 2; basis = `${fn} were named for ${pl.name}`; }
  if (held.some(h => h.how === 'deed' && h.fac !== fn) && held.find(h => h.how === 'deed').fac !== fn) score += 0;
  return { score, basis }; }
// does the side a ruling or demand went against comply? (Laz) Weigh what they'd lose against what defying would cost them:
// a force they can't stand against (the claimant and whoever a ruling brings to their side), a big enough trade, and their
// standing with neighbours they must go on living beside. Temperament only nudges. Returns { yes, why }.
function comply(loser, claimant, o) {
  if (!loser || !claimant) return { yes: true, why: null }; const lead = leaderOf(loser); const r = rnd;
  const sLoser = Math.max(1, strength(loser));
  const allies = Object.values(W.factions).filter(x => x !== loser && x !== claimant && !x.gone && x.places.length && !x.wars.has(claimant.name) && (peek(x.name,
    loser.name).griev >= 4 || (o.arbiter && peek(x.name, claimant.name).trust >= 4 && peek(x.name, loser.name).griev >= 2)) && (EXT.facDist ? EXT.facDist(x, loser) <= 2 : true));
  const sClaim = strength(claimant) + allies.reduce((t, x) => t + baseStrength(x) * .6, 0); const ratio = sClaim / sLoser;
  let loss = { token: .4, coin: Math.min(4, .5 + 3 * (o.amount || 0) / Math.max(1, loser.coin)), captive: 1.3, relic: 1.8 + (o.power || 0), town: 3.5, seat: 6 }[o.stakes] ?? 1;
  const force = ratio >= 2.2 ? 3.5 : ratio >= 1.5 ? 1.8 : ratio >= 1.1 ? .6 : 0;
  const standing = (o.arbiter ? .9 : .4) + ((W.ties || []).some(t => t.active && ((t.from === loser.name && t.to === claimant.name) || (t.to === loser.name
    && t.from === claimant.name))) ? .4 : 0) + (W.year - (loser.defiedY ?? -99) < 15 ? -.3 : 0);
  let deal = 0, dealCoin = 0; if ((o.stakes === 'town' || o.stakes === 'relic') && claimant.coin > taxYear(loser) * .8) { dealCoin = Math.round(Math.min(claimant.coin * .6,
    taxYear(loser) * (o.stakes === 'town' ? 1.2 : .6))); deal = dealCoin / Math.max(1, taxYear(loser)) * 2.2; }
  const temper = (lead.vals.order - 1) * 1.2 - (lead.temper === 'hard' ? .4 : 0) + (lead.vals.fair - 1) * .6;
  const press = force + standing + deal + temper + (r() - .5) * 1.4;
  const yes = press > loss; const al = allies.length ? ' and ' + (allies.length === 1 ? allies[0].name : allies.length + ' others who sided with them') : '';
  let why;
  if (yes) why = force >= 1.8 && force >= deal ? `rather than face ${claimant.name}${al}` : deal >= 1 ? `for ${dealCoin.toLocaleString('en-US')} coin paid by ${claimant.name}`
    : o.stakes === 'token' || o.stakes === 'coin' ? `rather than lose the trust of their neighbours over it` : `rather than go against the ruling`;
  else why = o.stakes === 'seat' ? `it was their seat, and ${claimant.name} could not take it from them` : o.stakes === 'town' ? (o.debt
    ? `it had come to them for an unpaid debt, and ${claimant.name} could not make them give it up` : ratio < 1.1
      ? `they had taken it by force and meant to keep it, and ${claimant.name} lacked the strength to make them` : `they judged it worth the fight`) : o.stakes === 'relic'
        ? `its power was worth more to them than their good name` : o.stakes === 'coin' ? `the sum was more than they would part with` : o.stakes === 'captive'
          ? `they meant to have their price for ${o.who || 'the captive'}` : `they would not bend`;
  return { yes, why, deal: yes && deal >= 1 && force < deal ? dealCoin : 0, allies: allies.map(x => x.name) };
}
// defying a ruling has a cost: neighbours trust them less, and those who sided with the claimant hold it against them
function defied(loser, claimant, c) { loser.defiedY = W.year;
  (W.defiances = W.defiances || []).push({ id: W.defiances.length, y: W.year, loser: loser.name, claimant: claimant.name, stakes: (c && c.stakes) || 'token', place: null,
  amount: (c && c.amount) || 0, open: true });
  /* the game lets the claimant hire swords to enforce it */ for (const x of Object.values(W.factions)) if (x !== loser && !x.gone) { L(x.name, loser.name).trust = Math.max(0, peek(x.name,
  loser.name).trust - .5); } for (const n of (c && c.allies) || []) L(n, loser.name).griev = Math.min(10, peek(n, loser.name).griev + 2);
  L(claimant.name, loser.name).griev = Math.min(10, peek(claimant.name, loser.name).griev + 2); }
const SIEGE_MIN = .8; /* the least army, against the town's defence and walls, a house will lay siege with */
function siege(a, pl, why) { const hf = W.factions[pl.holder]; if (!hf || hf === a || EXT.reachMult(a, pl.name) === 0) return false;
  const w8 = EXT.warMods ? EXT.warMods(a, hf, pl) : { s: 1, d: 1 };
  const s = strength(a) * EXT.reachMult(a, pl.name) * w8.s, d = strength(hf) * (1 + pl.walls * .35) * (hf.places.length > 1 ? .6 : 1) * w8.d;
  if (s < d * SIEGE_MIN) return false; /* a siege needs an army that can ring the town and outlast it; a smaller house does not try */
  const win = !(EXT.madeStops && EXT.madeStops('siege', { place: pl.name, fac: a.name })) && rnd() < s / (s + d); a.wars.add(hf.name); hf.wars.add(a.name); W.warY = W.warY
    || {}; W.warY[[a.name, hf.name].sort().join('|')] = W.year; const lead = leaderOf(a);
    const dead = Math.round(a.size * .01 + hf.size * .01); if (EXT.warCost) EXT.warCost(a, hf, pl, win, s, d, dead); a.size = Math.max(0, a.size - Math.round(dead / 2));
    hf.size = Math.max(0, hf.size - Math.round(dead / 2)); const back = (pl.held || []).filter(h => h.fac === a.name).pop();
    const inside = adults(hf).filter(p => p.place === pl.name).map(p => p.id);
    /* who was in the town, for goals_9zzh7_sieges */ (W.siegeInside = W.siegeInside || {})[W.facts.length] = { ids: inside, months: hf.size ? (hf.grain || 0) / hf.size : 9 };
    fact({ verb: win ? 'placeTaken' : 'siegeFailed', fac: a.name, tfac: hf.name, actor: lead.id, target: hf.leader, place: pl.name, size: 6, tags: 'seize',
    harmFaction: back && win && townClaim(hf.name, pl).score < 2 ? undefined : hf.name, dead, why, retakeY: back ? back.until : undefined });
    if (win) { const hfClaim = back ? townClaim(hf.name, pl).score : 0; if (hf.places.length === 1) { hf.homeless = true; } giveLand(hf, a, pl.name, 'taken');
    if (back && hfClaim < 2) for (const w of W.wrongs) if (w.open && w.by === hf.name && w.to === a.name && W.facts[w.factId] && W.facts[w.factId].place === pl.name) closeWrong(w,
    'answered'); L(hf.name, a.name).griev = back ? Math.max(peek(hf.name, a.name).griev, 4) : 10; L(hf.name, a.name).fear += 3; } else L(a.name, hf.name).griev += 2; return win; }
function clearAvenge(xs, ys) { const yset = new Set(ys);
  for (const x of xs) x.goals = x.goals.filter(g => !(g.type === 'avenge' || g.type === 'remove') || !(yset.has(g.target) || (P(g.target) && yset.has(P(g.target).faction)))); }
function makePeace(a, b) { for (const w of W.wrongs) if (w.open && ((w.to === a.name && w.by === b.name) || (w.to === b.name && w.by === a.name))) closeWrong(w, 'peace');
  for (const t of W.ties) if (!t.active && t.cutY && ((t.from === a.name && t.to === b.name) || (t.from === b.name && t.to === a.name))) { t.active = true; t.cutY = null;
  } SETTLED[a.name + '|' + b.name] = SETTLED[b.name + '|' + a.name] = W.year; L(a.name, b.name).griev = Math.min(1.5, L(a.name, b.name).griev);
  L(b.name, a.name).griev = Math.min(1.5, L(b.name, a.name).griev); clearAvenge([a, ...members(a)], [b.name, ...members(b).map(p => p.id)]);
  clearAvenge([b, ...members(b)], [a.name, ...members(a).map(p => p.id)]); for (const x of members(a)) for (const y of members(b)) { if (peek(x.id, y.id).griev > 1) L(x.id, y.id).griev = 1;
  if (peek(y.id, x.id).griev > 1) L(y.id, x.id).griev = 1; }  a.wars.delete(b.name); b.wars.delete(a.name); L(a.name, b.name).griev *= .3; L(b.name, a.name).griev *= .3;
  L(a.name, b.name).trust += 1; L(b.name, a.name).trust += 1; delete a.withheld[b.name]; delete b.withheld[a.name];
  for (const p of [...members(a), ...members(b)]) { const other = p.faction === a.name ? b.name : a.name; L(p.id, other).griev *= .5; } }
function single(f) { return adults(f).filter(p => !HELP.married(p) && age(p) < PEOPLES[p.people].life * .5); }
function marry(x, y, why, elope) {
  if ((x.aloneUntil || 0) > W.year || (y.aloneUntil || 0) > W.year) return; /* not yet: someone just left, or is waiting for another (goals_wants.js) */  if ((x.parted
    || []).includes(y.id)) return; /* one of them walked out: only asking brings them back (wants_data.js) */
  if (x.captive || y.captive || HELP.kin(x, y) || HELP.married(x) || HELP.married(y) || x.away || y.away) return; /* no courting from a cell, or from over the sea */
  if ((W.factions[x.faction] || {}).player || (W.factions[y.faction] || {}).player) return; /* the player's house marries by the player's choice */
  if (x.parents.some(q => y.parents.includes(q)) || x.parents.includes(y.id) || y.parents.includes(x.id)) return; /* never kin */
  x.spouse = y.id; y.spouse = x.id;
  const cust = PEOPLES[x.people].marriage; const [m, w] = x.sex === 'M' ? [x, y] : [y, x];
  fact({ verb: elope ? 'elope' : 'marry', actor: x.id, target: y.id, place: x.place, size: x.faction !== y.faction || elope ? 3 : 1, tags: elope ? 'elope' : null, why: why ? [why] : [] });
  const mover = cust === 'wifeJoins' ? w : cust === 'husbandJoins' ? m : null;
  if (mover && !mover.bornHouse) mover.bornHouse = mover.house; /* the house they go back to if it ends */
  if (mover) { const host = mover === w ? m : w; if (mover.faction !== host.faction) endOffices(mover); mover.house = host.house; mover.faction = host.faction; mover.place = host.place; }
  if (elope) for (const par of y.parents.map(P).filter(Boolean)) L(par.id, x.id).griev += 4;
}
function reveal(f, by) {
  // the truth jumps to every place, and the cost lands on the real doer; the framed party is cleared
  f.shown = f.actor; f.revealed = true; for (const id of f.knowers) f.truthKnowers.add(id);
  for (const pl of Object.keys(W.places)) { f.publicIn.add(pl); landEffects(f, pl); }
  const doer = P(f.actor);
  fact({ verb: 'revealed', actor: by.id, target: f.actor, place: by.place, size: 6, about: f.id, tags: f.frameFact != null ? 'frame' : f.tags, shown: f.actor });
  if (f.frameFact != null) { const fr = P(W.facts[f.frameFact].framed); if (fr) { L(fr.faction, doer.faction).griev = 10; addWrongDirect(fr.faction, doer.faction, 'insult', 6, f.id); } }
  for (const w of W.wrongs) if (w.factId === f.id && w.open && w.by !== doer.faction) closeWrong(w, 'shown false');
}

// ---------------- the season ----------------
function noteDeath(p) { if (p.legend) return; /* a legend's death gets its own line */ const f = W.factions[p.faction];
  const key = p.offices.length || p.role === 'head' || (f && f.heir === p.id);
  if (key) fact({ verb: 'died', actor: p.id, place: p.place, size: 1, of: p.diedOf, heir: !!(f && f.heir === p.id), leader: !!(f && f.leader === p.id) }); }
function lifecycle() {
  for (const p of alive()) {
    const life = PEOPLES[p.people].life, a = age(p);
    if (a > life * .75 && rnd() < ((a - life * .75) / (life * .5)) * .25) { ALIVE = null; p.died = W.year; (W.deadQueue = W.deadQueue || []).push(p.id); p.diedOf = 'age'; noteDeath(p);
      endOffices(p); continue; }
    if (rnd() < .0015) { ALIVE = null; p.died = W.year; (W.deadQueue = W.deadQueue || []).push(p.id); p.diedOf = 'illness'; noteDeath(p); endOffices(p); continue; }
    const sp = p.spouse && P(p.spouse);
    if (!HELP.married(p) && p.sex === 'F' && !(W.factions[p.faction] || {}).player && a >= PEOPLES[p.people].adult && a < life * .4
      && rnd() < .06) { const m = EXT.matchFor ? EXT.matchFor(p) : alive().find(q => q.sex === 'M' && !HELP.married(q) && q.faction === p.faction && q.house !== p.house && !HELP.kin(p, q)
      && age(q) >= PEOPLES[q.people].adult && age(q) < life * .5); if (m) { p.spouse = m.id; m.spouse = p.id; const cust = PEOPLES[p.people].marriage;
      if (cust === 'wifeJoins') { p.house = m.house; } else if (cust === 'husbandJoins') { m.house = p.house; } if (EXT.wed) EXT.wed(p, m, cust); } }
    if (sp && !sp.died && p.sex === 'F' && a >= PEOPLES[p.people].adult * .8 && a < life * .45 && p.children.length < 6 && rnd() < .05 * (EXT.birthMult ? EXT.birthMult(p) : 1)
      && members(fac(p) || { name: p.faction }).length < 40) {
      const cust = PEOPLES[p.people].marriage; const houseOf = cust === 'husbandJoins' ? p.house : sp.house;
      const fp = (fac(p) || {}).people; const cpeople = [p, sp].some(x => x.people === fp) ? fp : p.people;
      const c = makePerson({ people: cpeople, faction: p.faction, place: p.place, house: houseOf, born: W.year, parents: [p.id, sp.id] });
      p.children.push(c.id); sp.children.push(c.id);
      // inherited grievance: half of each parent's (decision 6 Dec)
      for (const [k, l] of Object.entries(W.links)) { const [x, y] = k.split('|');
        if ((x === p.id || x === sp.id) && l.griev > 2 && y !== c.id) L(c.id, y).griev = Math.max(peek(c.id, y).griev, l.griev / 2); }
    }
    // inheritance of estate on death handled at death time below
  }
  for (const p of alive().filter(q => q.role !== 'head' && age(q) >= PEOPLES[q.people].adult)) { const par = p.parents.map(P).find(q => q && q.role === 'head');
    if (par && par.died && p === par.children.map(P).filter(c => c && !c.died && age(c) >= PEOPLES[c.people].adult).sort((a, b) => a.born - b.born)[0]) { p.role = 'head';
    p.estate += par.estate; p.retainers += Math.floor(par.retainers * .7); par.estate = 0; par.retainers = 0; } /* the coin is shared out among the heirs by goals_hoards.js (2026-12-18) */ }
}
// Hunger (0-10) comes from stores: 4+ months of food in hand is no hunger; none is 10.
// months still to eat before the next autumn harvest
const toHarvest = () => [0, 3, 0, 9, 6][W.season] || 0;
const spare = f => months(f) - toHarvest();
function hungerOf(f) { const sp = spare(f); f.food = sp < 0 ? clamp(6 - sp * 1.5, 6, 10) : clamp((1 - sp) * 3, 0, 10); return f.food; } /* short of food before harvest = 6 or more */
// Climate (2026-12-18): the island's weather runs in wet and dry spells that carry over from year to year, and each quarter of
// the island (north-west, north-east, south-west, south-east) has its own spells on top. Bad years can strike the whole island or
// only one quarter; the hills feel cold years more, the coast is softened by the sea. W.pw holds each place's harvest weather;
// W.weather is the island's average for anything that wants one number. The harvests slider still sets how often years go bad.
function regionOf(pl) { const C = W.clim.c; if (pl.x == null) return 'south-east'; return (pl.y < C[1] ? 'north' : 'south') + '-' + (pl.x < C[0] ? 'west' : 'east'); }
function harvestWeather() {
  const g = () => rnd() + rnd() + rnd() - 1.5;
  if (!W.clim) { const ps = Object.values(W.places).filter(p => p.x != null);
    W.clim = { all: 0, reg: {}, c: [ps.reduce((s, p) => s + p.x, 0) / ps.length, ps.reduce((s, p) => s + p.y, 0) / ps.length] }; }
  const C = W.clim; C.all = C.all * .6 + g() * .12;
  const regs = ['north-west', 'north-east', 'south-west', 'south-east'];
  let isle = 0; const r = rnd(); if (r < .04 * K.harvests) isle = -.3 - rnd() * .1; else if (r < .04 * K.harvests + .05) isle = .15 + rnd() * .08;
  const blow = {}; for (const k of regs) { C.reg[k] = (C.reg[k] || 0) * .5 + g() * .1; blow[k] = rnd() < .035 * K.harvests ? -.25 - rnd() * .1 : 0; }
  const forced = W.forceWeather && W.forceWeather.y === W.year ? W.forceWeather.v : null;
  W.pw = {};
  for (const pl of Object.values(W.places)) { const k = regionOf(pl); const high = (pl.hab || []).some(h => h === 'high' || h === 'hills');
    let v = 1 + C.all + C.reg[k] + isle + blow[k]; if (high && v < 1) v -= (1 - v) * .2; if (pl.coast) v = 1 + (v - 1) * .85;
    W.pw[pl.name] = forced != null ? forced : Math.max(.45, Math.min(1.35, v));
    if (EXT.madeHarvest) W.pw[pl.name] = EXT.madeHarvest(pl, W.pw[pl.name]); }
  const vals = Object.values(W.pw); W.weather = vals.reduce((s, v) => s + v, 0) / vals.length;
  if (W.weather < .8) fact({ verb: 'badHarvest', size: 3, place: null, region: 'island' });
  else for (const k of regs) { const pls = Object.values(W.places).filter(pl => regionOf(pl) === k && !pl.swallowed);
    const m = pls.length ? pls.reduce((s, pl) => s + W.pw[pl.name], 0) / pls.length : 1;
    if (m < .78) fact({ verb: 'badHarvest', size: 3, place: pls.slice().sort((a, b) => W.pw[a.name] - W.pw[b.name])[0].name, region: k, places: pls.map(pl => pl.name) }); }
}
const weatherOf = pls => pls.length && W.pw ? pls.reduce((s, p) => s + (W.pw[p.name] || W.weather || 1) * (p.size || 1), 0) / pls.reduce((s, p) => s + (p.size || 1), 0) : (W.weather || 1);
function economy() {
  if (W.season === 3) harvestWeather(); /* weather that drifts year to year and differs across the island (2026-12-18) */
  for (const f of Object.values(W.factions)) {
    if (f.gone || !f.size) continue;
    if (f.player && !f.places.length) { f.grain = f.size * 10; continue; } /* a landless company lives on its pay (the game keeps its purse) */
    const pls = f.places.map(n => W.places[n]);
    const land = pls.length ? pls.reduce((s, p) => s + p.land * (EXT.fieldMult ? EXT.fieldMult(p) : 1) * (p.size || 1), 0) / pls.reduce((s, p) => s + (p.size || 1),
      0) : 0.2; /* fields cleared and soil worn (goals_land.js) */
    const cutOff = Object.values(f.withheld).filter(x => x > 0).length + W.ties.filter(t => t.to === f.name && t.cutY && (t.kind === 'tenders' || t.kind === 'boats')).length;
    const war = f.wars.size;
    // food: harvest in autumn, fish all year on the coast, three months eaten a season
    if (W.season === 3) f.harvestRatio = (EXT.cropMult ? EXT.cropMult(pls) : weatherOf(pls)) * (EXT.warHarvest ? EXT.warHarvest(f, war) : 1); /* this year against a usual year (1 = usual) */
    if (W.season === 3) f.grain += (1 + (f.grainBonus
      || 0)) * f.size * MONEY.BASE_YIELD * land * (EXT.cropMult ? EXT.cropMult(pls) : weatherOf(pls)) * (.9 + rnd() * .2) * (EXT.warHarvest ? EXT.warHarvest(f, war) : Math.pow(.75,
      war)) * Math.pow(.95, cutOff);
    if (pls.some(p => p.coast)) f.grain += f.size * MONEY.COAST_FISH * Math.pow(.9,
      cutOff) * (EXT.fishMult ? EXT.fishMult() : 1) * (EXT.keepMult ? EXT.keepMult(f) : 1) * (W.season === 4 ? .6 : 1) * (EXT.shipMult ? EXT.shipMult(f)
        : 1); /* no salt, less of the catch keeps; winter seas keep the boats in; good boats fish further out */
    else if (pls.some(p => p.kind === 'lakefish')) f.grain += f.size * MONEY.COAST_FISH * .7 * Math.pow(.9, cutOff); /* lake towns fish their lakes (their fields are from the map now) */
    f.grain -= f.size * 3 * ((f.rationed || 0) >= W.year ? .8 : 1); /* rationing stretches stores */
    const home = pls.reduce((s, p) => s + (p.base || p.size || 0), 0);
    if (f.grain < 0) { const lost = Math.round(f.size * .03); f.size -= lost; f.grain = 0; f.famine = (f.famine || 0) + lost;
      if (process.env.DEBUGFAM) console.error(W.year, W.season, f.name, 'n', f.size, 'coin', Math.round(f.coin), 'goals',
      f.goals.map(g => g.type + (g.plan ? ':' + g.plan.key : '')).join(','), Object.values(W.factions).filter(o => o !== f && !o.gone).map(o => o.name.slice(4,
      9) + ':' + spare(o).toFixed(1) + '/g' + peek(o.name, f.name).griev.toFixed(0)).join(' ')); if (!f.inFamine && W.year - (f.famineEndY ?? -99) < 3) { f.inFamine = true;
      f.famine = f.lastFamine || 0; f.relapse = true; } /* a relapse soon after is the same famine, not a new one */
      if (!f.inFamine) { f.inFamine = true; const ff = fact({ verb: 'famine', fac: f.name, actor: f.leader, place: f.places[0], size: 4, why: f.famineWhy ? [f.famineWhy] : [] });
        for (const hk of HOOKS.famine) hk(f, ff); } } /* famine: people die or leave */
    else if (f.inFamine && f.grain >= f.size * 4) { fact({ verb: 'famineEnd', fac: f.name, actor: f.leader, place: f.places[0], size: 2, amount: f.famine,
      quiet: !!f.relapse && W.year - (f.famineEndY ?? -99) < 3 }); f.relapse = false; f.inFamine = false; f.famineEndY = W.year; f.lastFamine = f.famine; f.famine = 0;
      } /* ends only when two months of stores are back */
    else if (spare(f) > 0 && f.size < pls.reduce((s, p) => s + (p.base || p.size || 0) * (.8 + .5 * Math.min(1.35, p.land0 || p.land || 1)),
      0)) f.size = Math.round(f.size * 1.0015); /* fed years: slow growth up to what each town's fields hold (2026-12-18) */
    const cap = f.size * MONEY.CAP_MONTHS; if (f.grain > cap) { f.coin += Math.round((f.grain - cap) * (f.player ? GRAIN * .3 : Math.min(grainPrice(f), GRAIN * 1.5) * .5)); f.grain = cap;
      } /* surplus sold (a sellsword lord has no merchants of his own; most of it rots or is skimmed) */
    hungerOf(f);
    for (const k of Object.keys(f.withheld)) f.withheld[k]--;
    // coin: taxes (each faction its own rate), fees for live exchange houses, guard pay, then upkeep and war
    const tax = taxYear(f) / 4 * (f.food > 7 ? .6 : 1) * (f.player ? .9 : 1); /* townsfolk pay a hired sword's house grudgingly */
    let fees = 0;
    for (const t of W.ties.filter(t => t.from === f.name && t.active)) { const o = W.factions[t.to]; if (!o || o.gone) continue;
      if (t.kind === 'exchange') { const fee = Math.min(o.coin, o.size * MONEY.ADULTS * 1 * DAY / 4); o.coin -= fee; fees += fee; }
      if (t.kind === 'guards') {
        const pay = Math.min(taxYear(o) / 4 * .08, f.size * .05 * DAY * 20);
        const why = feudLevel(f.name, o.name) > 0 || peek(o.name, f.name).griev > 4 ? 'feud' : o.coin < taxYear(o) * .1 ? 'purse' : null;
        if (why) { t.active = false; fact({ verb: 'guardsDismissed', fac: f.name, tfac: o.name, actor: o.leader, target: f.leader, place: (HELP.leaderOf(o) || {}).place, size: 2,
          why: [why === 'feud' ? 'bad blood between them' : 'an empty treasury'] }); continue; }
        o.coin -= pay; fees += pay; } }
    const warCost = war * f.size * .03 * DAY * 45;
    f.coin = Math.max(0, Math.round(f.coin + tax * (1 - MONEY.UPKEEP) + fees - warCost));
    if (!f.player) { const keep = taxYear(f) * 2.5; if (f.coin > keep) f.coin = Math.round(f.coin - (f.coin - keep) * .03);
      } /* a great treasury doesn't sit idle: halls, retainers, gifts and the court spend what's above a couple of years' taxes */
    if (f.player && f.places.length) { const keep = Math.max(60000, taxYear(f) * 3); if (f.coin > keep) f.coin = Math.round(f.coin - (f.coin - keep) * .12);
      } /* the player's house: stewards, kin and hangers-on eat a hoard, but slowly */
    const rich = taxYear(f) * 2; if (!f.player && f.coin > rich) { const spent = Math.round((f.coin - rich) * .25); f.coin -= spent; if (EXT.spendOut) EXT.spendOut(f, spent);
      } /* a fat treasury gets spent on works and display; the coin goes to the people who build and sell (goals_coin.js) */
    // Qotiro hire out to guard the fields of Roduro neighbours they have no feud with
    if (f.people === 'Qotiro' && rnd() < .05) { const o = Object.values(W.factions).find(o => !o.gone && o.people === 'Roduro' && !liveTies(f.name,
      o.name).some(t => t.kind === 'guards') && !W.ties.some(t => t.kind === 'guards' && t.from === f.name && t.to === o.name && !t.active && W.year - (t.since || 0) < 10)
      && !cutBetween(f.name, o.name) && feudLevel(f.name, o.name) === 0 && peek(o.name, f.name).griev < 3 && o.coin > taxYear(o) * .3);
      if (o) { const old = W.ties.find(t => t.kind === 'guards' && t.from === f.name && t.to === o.name); if (old) { old.active = true; old.since = W.year;
        } else addTie(f.name, o.name, 'guards'); fact({ verb: 'guardsHired', fac: f.name, tfac: o.name, actor: o.leader, target: f.leader, place: (HELP.leaderOf(o) || {}).place, size: 2 }); } }
    for (const p of members(f)) { if (p.coin > 0 && EXT.spendLocal) EXT.spendLocal(p, p.coin * .1); p.coin = p.coin * .9 + (p.role === 'head' ? p.estate * DAY * 3 : DAY * 20);
      p.retainers = Math.max(0, p.retainers - (p.coin < 0 ? 2 : 0)); }
    if (f.vacant || !f.leader || !HELP.leaderOf(f) || HELP.leaderOf(f).died) seatLeader(f);
    if (f.gov === 'rotating' && W.season === 1) seatLeader(f);
  }
  // old wrongs fade from living memory after a generation
  if (W.season === 1) for (const w of W.wrongs) if (w.open && W.year - w.y > 30) closeWrong(w, 'faded');
  // a war with no fighting for three years dies down without a peace
  if (W.season === 1) for (const f of Object.values(W.factions)) for (const o of [...f.wars]) { const k = [f.name, o].sort().join('|');
    if (W.year - ((W.warY || {})[k] || 0) > 3 || !W.factions[o] || W.factions[o].gone) { f.wars.delete(o); const of = W.factions[o]; if (of) of.wars.delete(f.name);
    if (of && !of.gone && f.name < o) fact({ verb: 'warFaded', fac: f.name, tfac: o, place: null, size: 2 }); } }
  for (const hk of HOOKS.economy) hk();
}
// pressures -> goals. Persons first, then factions.
function pressures() {
  // index grudges by who holds them, once a season
  const BY = new Map(); for (const [k, l] of Object.entries(W.links)) if (l.griev >= 4) { const i = k.indexOf('|'); const x = k.slice(0, i); if (!BY.has(x)) BY.set(x, []);
    BY.get(x).push([k.slice(i + 1), l]); } EXT.grudgesOf = id => BY.get(id) || [];
  for (const p of alive().filter(q => age(q) >= PEOPLES[q.people].adult && !q.captive)) {
    // grievance toward a person or a faction
    for (const [y, l] of EXT.grudgesOf(p.id)) {
      if (l.griev < 5.5) continue;
      if (P(y) && !P(y).died) { const c = causeP(p.id, y); const gc = (p.grudgeFact || {})[y];
        addGoal(p, l.griev > 8 && p.vals.mercy < 1 ? 'remove' : 'avenge', y,
        [(c || (gc != null && W.facts[gc] ? 'what happened in ' + W.facts[gc].y : 'a personal grudge')) + ' (' + l.griev.toFixed(0) + ' of 10)'], { causeId: LASTCAUSE != null ? LASTCAUSE : gc }); }
    }
    if (!HELP.married(p) && age(p) < PEOPLES[p.people].life * .45 && rnd() < .15) addGoal(p, 'marry', null, ['unmarried']);
    const f = fac(p); if (!f) continue;
    for (const hk of HOOKS.person) hk(p, f);
    const eligible = !PEOPLES[p.people].leaderSex || p.sex === PEOPLES[p.people].leaderSex;
    if (eligible && W.year - Math.max(p.exiledY || -99,
      p.defectedY || -99) >= 10 && f.gov !== 'rotating' && p.id !== f.leader && p.role === 'head' && p.defiance > 1.1 && infl(p) > infl(HELP.leaderOf(f) || p) * .8
      && rnd() < .05 * K.ambition) addGoal(p, 'seat', null, ['ambition; influence ' + infl(p).toFixed(1)]);
    if ((p.rep[p.faction] || 0) < -2 && rnd() < .3) addGoal(p, 'standing', null, ['reputation ' + (p.rep[p.faction] || 0).toFixed(0)]);
    if (PEOPLES[p.people].duels && p.vals.honour > 1.3 && age(p) < 40 && rnd() < .02) addGoal(p, 'standing', null, ['to win a name']);
    // my own hidden act is leaking
    for (const fid of p.knows) { const fc = W.facts[fid];
      if (fc.actor === p.id && fc.vis === 'hidden' && !fc.revealed && spreadOf(fc) > 2 && fc.size >= 3 && !fc.hushTried && !['blameSpread', 'buriedEvidence', 'hushThreat', 'forgery',
      'orderSteers'].includes(fc.verb)) addGoal(p, 'hush', fid, [spreadOf(fc) + ' people know']); }
    // someone close to me was killed in secret and I doubt the story
    for (const fid of p.knows) { const fc = W.facts[fid];
      if (fc.verb === 'killHidden' && !fc.revealed && fc.actor !== p.id && !(fc.helpers || []).includes(p.id) && fc.target && kin(P(fc.target) || { parents: [],
      children: [] }).includes(p) && rnd() < .2 * p.vals.fair) addGoal(p, 'truth', fid, ['a death in the family, never explained']); }
  }
  // faction goals: every adult (and the commons, as one voice) backs their best option, weighted by influence.
  // How much agreement is needed depends on the government. Losers remember.
  for (const f of Object.values(W.factions)) {
    if (f.gone) continue;
    if (!HELP.leaderOf(f) && !adults(f).length) continue; /* no leader and no grown members: nobody to act */
    const cands = [];
    // open wrongs against us: the most urgent two can be answered (fresh wrongs are urgent; old ones go dormant)
    const mine = openWrongsTo(f.name).filter(w => urgency(w) > .8 && !w.escalated && !f.goals.some(g => g.wrong === w.id)).sort((a, b) => urgency(b) - urgency(a)).slice(0, 2);
    for (const w of mine) cands.push({ type: 'answer', target: w.by, wrong: w.id, urg: urgency(w), cause: 'answering ' + wrongText(w), causeId: w.factId });
    // feeding the people is the steward's routine, not a vote: a coming shortfall always becomes a goal, ahead of other business
    if (spare(f) < 1.5 && !f.goals.some(g => g.type === 'food')) { if (f.goals.length >= 3) { const drop = f.goals.filter(g => g.type !== 'answer').sort((x,
      y) => (x.urg || 0) - (y.urg || 0))[0] || f.goals[f.goals.length - 1]; f.goals = f.goals.filter(g => g !== drop);
      } addGoal(f, 'food', null, ['short of food before the harvest (' + f.food.toFixed(0) + ' of 10)'], { urg: 5 }); }
    if (!f.places.length) cands.push({ type: 'home', target: null, cause: 'no land of their own' });
    for (const g of Object.values(W.factions)) if (g !== f && !g.gone) {
      const fw = feudWeight(f.name, g.name), feud = feudLevel(f.name, g.name);
      // peace is only on the table when it is a real feud: wrongs both ways adding up, or open war
      if (f.wars.has(g.name) || (fw.both >= 4 && fw.sum >= 10)) cands.push({ type: 'peace', target: g.name, feud,
        cause: f.wars.has(g.name) ? 'tired of the war with ' + g.name : 'a feud with ' + g.name + ' (' + feud + ' wrongs unanswered on both sides)' });
      const pl = g.places.find(n => W.places[n].land >= .9 && W.year - (W.places[n].changedY || -99) > 20 && EXT.toPlace(f, n) <= 2);
      const recentPeace = W.year - (SETTLED[f.name + '|' + g.name] || -99) < 10;
      if (pl && !recentPeace && f.places.length < 2 && strength(f) > strength(g) * 1.3 && rnd() < .08) cands.push({ type: 'takePlace', target: pl, tf: g.name,
        cause: 'too little land, and ' + g.name + ' looked weaker' });
    }
    for (const hk of HOOKS.cands) hk(f, cands);
    if (!cands.length) continue;
    cands.push({ type: 'wait', target: null });
    const backing = {}; let total = 0;
    const vote = (who, weight, best) => { const key = best.type + ':' + best.target + ':' + (best.wrong || '') + ':' + (best.beast ?? '');
      backing[key] = backing[key] || { c: best, w: 0, who: [] }; backing[key].w += weight; if (who) backing[key].who.push(who); total += weight; };
    const voters = adults(f);
    for (const m of voters) vote(m.id, infl(m), cands.map(c => ({ c, w: memberScore(m, f, c) })).sort((a, b) => b.w - a.w)[0].c);
    // the commons: one voice sized by headcount; they want food, an end to long feuds, and answers for deaths
    if (f.size > 0) { const cw = clamp(f.size / 3000, .3, 3);
      const cb = cands.map(c => ({ c, w: c.type === 'food' ? f.food / 3 : c.type === 'peace' ? (c.feud
      || 1) * .6 + (f.wars.has(c.target) ? 1.5 : 0) : c.type === 'answer' ? (W.wrongs[c.wrong].kind === 'death'
      || W.wrongs[c.wrong].kind === 'land' ? c.urg / 3 : c.urg / 6) : c.type === 'home' ? 3 : HOOKS.commons[c.type] ? HOOKS.commons[c.type](f,
      c) : c.type === 'wait' ? .8 : .3 })).map(x => ({ c: x.c, w: x.w * KN.forGoal(x.c.type) })).sort((a, b) => b.w - a.w)[0].c; vote(null, cw, cb); }
    const ranked = Object.values(backing).sort((a, b) => b.w - a.w);
    let choice = null, how = '';
    const lead = HELP.leaderOf(f);
    if (f.gov === 'sole' && lead && !lead.died) {
      const lk = Object.values(backing).find(b => b.who.includes(lead.id));
      const rival = ranked.find(b => b !== lk);
      choice = rival && rival.w > (lk ? lk.w : 0) * 1.5 ? rival : lk; how = choice === lk ? 'the leader decided' : 'the leader was overruled by her advisors';
    } else {
      if (!ranked.length) continue;
      const need = f.gov === 'rotating' ? .6 : .5, top = ranked[0], share = top.w / total;
      if (share >= need) { choice = top; how = Math.round(share * 100) + '% of the ' + (f.gov === 'council' ? 'council' : 'gathering') + ' agreed'; }
      else if (top.c.type === 'answer' && top.c.urg > 4 && share >= .35) { choice = top; how = 'anger carried it with ' + Math.round(share * 100) + '% support'; }
    }
    if (choice) DBG.choices[choice.c.type] = (DBG.choices[choice.c.type] || 0) + 1; else DBG.choices.none = (DBG.choices.none || 0) + 1;
    if (!choice || choice.c.type === 'wait') continue;
    // an urgent answer pushes out the least pressing goal if the faction is already busy
    if (choice.c.type === 'answer' && f.goals.length >= 3) f.goals.sort((a, b) => (b.urg || 0) - (a.urg || 0)).pop();
    const g = addGoal(f, choice.c.type, choice.c.target, [choice.c.cause, how].filter(Boolean), { causeId: choice.c.causeId, tf: choice.c.tf, wrong: choice.c.wrong, urg: choice.c.urg,
      beast: choice.c.beast });
    if (!g) continue;
    g.backers = choice.who;
    { /* layer 2: who spoke for it and who wanted something else (names frozen now; only shown, never used by the sim) */
      const pick = ids => ids.map(P).filter(q => q && !q.died).sort((x, y) => infl(y) - infl(x))[0];
      const pro = pick(choice.who), other = ranked.find(b => b !== choice && b.who.length && b.c.type !== choice.c.type), con = other && pick(other.who);
      g.voice = { pro: pro ? full(pro) : null, proId: pro && pro.id, conId: con && con !== pro ? con.id : null, con: con && con !== pro ? full(con) : null, want: other ? other.c.type : null,
        wantT: other ? other.c.target : null, share: total ? choice.w / total : 1, sole: f.gov === 'sole', overruled: /overruled/.test(how) };
    }
    for (const [key, b] of Object.entries(backing)) {
      if (b === choice) continue;
      for (const id of b.who) { const m = P(id); m.rep[f.name] = (m.rep[f.name] || 0) - .3;
        if ((choice.c.type === 'answer' || choice.c.type === 'takePlace') && b.c.type === 'peace' && m.defiance > 1.25 && m.retainers > 3 && rnd() < .5) { m.sittingOut = W.year + 2;
        fact({ verb: 'withdrawSupport', actor: id, fac: f.name, place: m.place, size: 3,
        what: choice.c.type === 'answer' ? 'answering ' + choice.c.target + ' by force' : 'the attack on ' + choice.c.target, why: ['wanted peace with ' + b.c.target + '; outvoted'] });
        } if (choice.c.type === 'peace' && b.c.type === 'answer' && m.defiance > 1.25 && m.temper === 'hard' && rnd() < .5) { const victim = pickVictim(b.c.target, true);
        if (victim) { L(m.id, victim.id).griev = 9; m.goals = m.goals.filter(x => x.type !== 'remove');
        addGoal(m, 'remove', victim.id, ['outvoted on answering ' + b.c.target + '; works against the peace'], { causeId: W.wrongs[b.c.wrong] && W.wrongs[b.c.wrong].factId }); m.sabotage = true; } } }
    }
  }
}
function memberScore(m, f, c) { const s = memberScore0(m, f, c), k = KN.forGoal(c.type); return k === 1 ? s : s > 0 ? s * k : k > 0 ? s / k : -1e9; }
function memberScore0(m, f, c) {
  const v = m.vals;
  if (HOOKS.score[c.type]) return HOOKS.score[c.type](m, f, c);
  switch (c.type) {
    case 'food': return f.food / 3;
    case 'home': return 4;
    case 'answer': { const w = W.wrongs[c.wrong]; const kinHit = w.toP && kin(m).some(k => k.id === w.toP) || w.toP === m.id;
      return c.urg * .8 * (.6 + .4 * v.honour) * (kinHit ? 1.8 : 1) * (m.temper === 'hard' ? 1.3 : 1); }
    case 'peace': return ((c.feud || 1) * .5 + (f.wars.has(c.target) ? 1.5 : 0) + f.food / 6) * v.mercy * (m.temper === 'soft' ? 1.3 : 1);
    case 'takePlace': return 1.5 * v.honour * (m.temper === 'hard' ? 1.3 : 1);
    case 'wait': return 1 * (m.temper === 'wary' ? 1.3 : 1);
  }
  return 0;
}
// choose a recipe and take one step on each goal
let orderS = SEED * 7919 + 17; const orderRnd = () => ((orderS = (orderS * 16807) % 2147483647) / 2147483647);
function act() {
  const actors = [...Object.values(W.factions).filter(f => !f.gone && !f.player), ...alive().filter(p => !p.captive && !p.away && !(W.factions[p.faction] || {}).player)];
  // who moves first changes every season (own seeded dice, so a seed still gives one history); before 2026-12-18 the oldest
  // houses always moved first and got first pick of targets, recruits and coin. Houses still move before people.
  const nf = actors.findIndex(a => !(a.name && !a.id)); const cut = nf < 0 ? actors.length : nf;
  for (const [lo, hi] of [[0, cut], [cut, actors.length]]) for (let i = hi - 1; i > lo; i--) { const j = lo + Math.floor(orderRnd() * (i - lo + 1)); [actors[i], actors[j]] = [actors[j], actors[i]]; }
  for (const a of actors) {
    for (const g of [...a.goals].sort((x, y) => (y.urg || 0) - (x.urg || 0))) {
      const def = GOALS[g.type]; const isF = !!a.name && !a.id;
      if (g.hold) { if (def.done(a, g) || (def.gone && def.gone(g)) || (isF ? !a.leader : a.died) || (g.type === 'seat' && a.id && W.factions[a.faction] && [W.factions[a.faction].leader,
        W.factions[a.faction].heir].includes(a.id))) a.goals = a.goals.filter(x => x !== g); continue; } /* waits for the player, but closes if the situation ends (a captive freed, a beast slain) */
      if ((g.type === 'seat' && a.id && g.fac && a.faction !== g.fac) || def.done(a,
        g) || (def.gone && def.gone(g)) || (W.year * 4 + W.season - g.since) > def.maxAge || (isF ? !a.leader : a.died)) { a.goals = a.goals.filter(x => x !== g); continue; }
      if (!g.plan) {
        const opts = R.filter(r => r.goal === g.type && r.key !== g.forbid && (r.who === 'both' || r.who === (isF ? 'f' : 'p')) && (!r.ok || r.ok(a, g)));
        const scored = opts.map(r => { const rc = typeof r.cost === 'function' ? r.cost(a, g) : r.cost; const cost = rc > coinOf(a) ? .3 : 1 - .5 * rc / (coinOf(a) + 1);
          return { r, w: mult(lean(r.key, a), r.w ? r.w(a, g) : 1) * KN.forRecipe(r.key) * cost / (1 + r.time / 8) }; });
        const ch = wpick(scored); if (!ch) continue;
        g.plan = ch.r; g.step = 0; DBG.recipes = DBG.recipes || {}; DBG.recipes[ch.r.key] = (DBG.recipes[ch.r.key] || 0) + 1;
          g.score = scored.map(s => s.r.key.split('.')[1] + ' ' + s.w.toFixed(2)).join(', ');
      }
      if (g.cool && g.cool > 0) { g.cool--; continue; }
      if ((g.type === 'avenge' || g.type === 'remove') && a.id && (W.year - (a.lastStrikeY || -99) < 3 || (P(g.target) && W.year * 4 + W.season - (P(g.target).lastAttackedT
        || -99) < 8))) continue; /* one blow at a time: a kin group doesn't queue up attempts on the same person // nobody strikes again straight after a strike */
      if (!(g.urg >= 2) && rnd() > (1 / Math.max(1, g.plan.time)) + .25) continue; /* recipes take time; urgent answers don't wait */
      const gate = EXT.travelGate ? EXT.travelGate(a, g) : 'go'; if (gate === 'wait') break;
      CURGOAL = g; const res = gate === 'caught' ? 'fail' : g.plan.steps[g.step](a, g); CURGOAL = null;
      if (res === 'next') g.step++;
      else if (res === 'done') a.goals = a.goals.filter(x => x !== g);
      else if (res === 'fail' && (g.type === 'avenge' || g.type === 'remove') && P(g.target) && (P(g.target).guarded || 0) > W.year && a.id) { a.goals = a.goals.filter(x => x !== g);
        L(a.id, g.target).griev = Math.max(0, peek(a.id, g.target).griev - 3); } /* a failed try at a guarded man ends the attempt; the anger cools a little */
      else if (res === 'fail') { g.forbid = g.plan.key; g.plan = null; g.fails = (g.fails || 0) + 1; g.cool = g.cool === 0 ? 0 : (g.urg >= 2 ? 1 : 3 + g.fails * 2);
        if (g.fails >= 3) a.goals = a.goals.filter(x => x !== g); }
      break; /* one step per actor per season */
    }
  }
}
// news: each season, each knower may tell someone close; once a fact reaches a place it is public there unless hushed
function gossip() {
  // indexes over the living for this season (people do not move or die while news spreads); same order as alive(), so the dice fall as before
  const AL = alive(), IX = new Map(), BYP = new Map(), BYF = new Map(), SPO = new Map(); AL.forEach((p, i) => { IX.set(p, i); (BYP.get(p.place) || BYP.set(p.place, []).get(p.place)).push(p);
    (BYF.get(p.faction) || BYF.set(p.faction, []).get(p.faction)).push(p); if (p.spouse != null) (SPO.get(p.spouse) || SPO.set(p.spouse, []).get(p.spouse)).push(p); });
  const poolOf = k => { const seen = new Set(), out = [];
    for (const arr of [BYP.get(k.place), BYF.get(k.faction), SPO.get(k.id)]) if (arr) for (const p of arr) if (p.id !== k.id && !seen.has(p)) { seen.add(p); out.push(p);
    } return out.sort((a, b) => IX.get(a) - IX.get(b)); };
  for (const f of W.facts.slice(-400)) {
    if (f.revealed || (W.year - f.y) > 30 || (f.size <= 1 && W.year - f.y > 2) || (f.size <= 2 && W.year - f.y > 8)) continue; /* small news stops travelling after a while (speed, 2026-12-18) */
    const knowers = [...f.knowers].map(P).filter(p => p && !p.died);
    for (const k of knowers) {
      const doer = P(f.actor);
      let ch = { sharp: .3, soft: .2, hard: .15, wary: .08 }[k.temper] * (f.size / 3);
      if (doer && k.id === doer.id) ch = 0; if (doer && (f.helpers || []).includes(k.id)) ch *= .3;
      if (f.order && k.orders && k.orders.includes(f.order)) ch *= (1 - (W.orders.find(o => o.name === f.order) || { discipline: 0 }).discipline); /* sworn oaths keep order business quiet */
      if (doer) ch *= mult(1 + peek(k.id, doer.id).griev / 5, 1 / (1 + peek(k.id, doer.id).fear / 4), doer.faction === k.faction ? .6 : 1);
      if (rnd() > ch) continue;
      const pool = poolOf(k);
      if (!pool.length) continue;
      const to = pick(pool);
      if (!f.knowers.has(to.id)) { f.knowers.add(to.id); to.knows.add(f.id); }
      if (f.truthKnowers.has(k.id) && f.shown !== f.actor && rnd() < .35) f.truthKnowers.add(to.id);
      // reaching a place: public there, unless a small or medium fact is hushed
      const pl = to.place;
      if (pl && !f.publicIn.has(pl) && (f.vis === 'public' || f.verb === 'killHidden' || f.verb === 'attackFail')) { const h = f.hushed[pl] || 0;
        if (f.size >= 6 || rnd() > h / 6) { f.publicIn.add(pl); for (const p of (BYP.get(pl) || [])) { f.knowers.add(p.id); p.knows.add(f.id); } landEffects(f, pl); } }
    }
    for (const k of Object.keys(f.hushed)) f.hushed[k] = Math.max(0, f.hushed[k] - .5);
  }
}
function decay() { for (const [k, l] of Object.entries(W.links)) { l.griev = Math.max(0, l.griev - .08 * (l.griev > 0 && EXT.keepGrudge ? EXT.keepGrudge(k) : 1));
  l.fear = Math.max(0, l.fear - .05); } } /* a grudge with something to keep it alive fades slower (goals_memory.js) */

// everyday incidents between neighbours: friction grows with distrust of outsiders and with open quarrels
function incidents() {
  const F = Object.values(W.factions).filter(f => !f.gone && f.places.length);
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const a = F[i], b = F[j];
    const border = NEIGHBOURS.find(([x, y]) => (a.places.includes(x) && b.places.includes(y)) || (a.places.includes(y) && b.places.includes(x)));
    if (!border) continue;
    const tol = (PEOPLES[a.people].values.outsiders + PEOPLES[b.people].values.outsiders) / 2;
    const ch = .012 * K.infighting * mult(2 - tol, a.people !== b.people ? 1.5 : 1, 1 + feudLevel(a.name, b.name) * .3, W.year - (SETTLED[a.name + '|' + b.name] || -99) < 5 ? .5 : 1);
    if (rnd() > ch) continue;
    const [doer, victim] = rnd() < .5 ? [a, b] : [b, a];
    const pool = [...INCIDENTS.any, ...(INCIDENTS[doer.people + '>' + victim.people] || []), ...(INCIDENTS[doer.people + '>' + victim.people] || [])];
    const inc = pick(pool.filter(x => (x.kind !== 'death' || rnd() < .4) && (!x.needsTie || liveTies(doer.name, victim.name).some(t => t.kind === x.needsTie))));
    const place = victim.places.includes(border[0]) ? border[0] : border[1];
    fact({ verb: 'incident', fac: doer.name, tfac: victim.name, byFac: doer.name, harmFaction: victim.name, wrongKind: inc.kind, size: inc.size, place, text: inc.text.replace(/\{doer\}/g,
      doer.name).replace(/\{victim\}/g, victim.name), shown: null, tags: null });
  }
}
// arrivals (the Last Wave)
function arrivals() { for (const a of ARRIVALS) if ((EXT.arrivalDue ? EXT.arrivalDue(a) : a.year === W.year) && W.season === 2) { a.done = true; const f = addFaction(a.faction, W.year);
  members(f).forEach(p => p.place = null); fact({ verb: 'arrive', actor: f.leader, place: a.at, size: 6, faction: f.name, count: a.faction.size });
  for (const g of Object.values(W.factions)) if (g !== f) { L(g.name, f.name).fear += 1.5; L(g.name, f.name).trust = 1; L(f.name, g.name).trust = 1.5; } } }

// ---------------- goal files ----------------
const HELP = eval(fs.readFileSync(__dirname + '/helpers.js', 'utf8')); /* shared answers (decision 0008), before every module */
for (const gf of require('./order.js')) eval(fs.readFileSync(__dirname + '/' + gf, 'utf8')); /* modules, in the order order.js gives */

// ---------------- run ----------------
initTies();
if (BROAD) { W.year = START; W.season = 1;
  for (const o of BROAD.OPEN) { const f = fact({ verb: 'oldThread', text: o.text, wtext: o.wtext, fac: o.to || null, tfac: o.by || null, byFac: o.by || null, harmFaction: o.to || null,
  size: 3, place: null }); if (o.kind && W.factions[o.to] && W.factions[o.by]) addWrongDirect(o.to, o.by, o.kind, o.size, f.id); } }
function tick() {
  arrivals(); lifecycle(); economy(); if (W.season === 4 && W.year % 10 === 0) (W.diag = W.diag || []).push({ y: W.year,
    f: Object.values(W.factions).filter(f => !f.gone).map(f => [f.name.replace('the ', ''), f.size, Math.round(f.coin), +(months(f)).toFixed(1), +f.food.toFixed(1)]) }); incidents();
    pressures(); act(); gossip(); decay();
  if (W.season === 4) { W.season = 1; W.year++; } else W.season++;
}
const GAME = !!process.env.GAME;
if (GAME) globalThis.SIMAPI = { W, tick, P, fact, kill, full, age, alive, members, makePerson, newName, strength, baseStrength, giveLand, leaderOf, EXT, HOOKS, PEOPLES, L, peek, rnd, DAY,
  MONEY, taxYear, moveCoin, SEED, START };
else while (W.year <= END) tick();
if (!GAME) {
if (process.env.DIAG) { require('fs').writeFileSync(__dirname + '/out/diag_' + SEED + '.json', JSON.stringify(W.diag || []));
  require('fs').writeFileSync(__dirname + '/out/recipes_' + SEED + '.json', JSON.stringify({ used: DBG.recipes || {}, all: R.map(r => r.key), goals: Object.keys(GOALS) })); }

// ---------------- output ----------------
fs.mkdirSync(__dirname + '/out', { recursive: true });
const { render } = require('./words');
require('./routine.js').thin(W);
W.ledger = require('./ledger.js').build(W, { P, full, END: W.year }); /* everyday repeats go quiet in the timeline (the log keeps them) */
if (BROAD && W.zone) BROAD.PREHISTORY[2] = BROAD.PREHISTORY[2].replace('old, trackless country that no group had ever cleared',
  W.zone.rate ? `${W.zone.zone}, ${W.zone.desc}${W.zone.order ? `, watched by ${W.zone.order.name}` : ''}` : 'old, trackless forest that no group had ever cleared');
const out = render(W, { P, full, age, PEOPLES, SEED, START, END, EXTRA: require('./words_more.js'), SUMMARY: require('./stories.js').summary, PREHISTORY: BROAD ? BROAD.PREHISTORY : null });
fs.writeFileSync(`${__dirname}/out/timeline_${SEED}.md`, out.md);
require('./causes.js').record(W, { P, full }); /* after the last tick and after the timeline: links the record already holds */
fs.writeFileSync(`${__dirname}/out/log_${SEED}.json`, JSON.stringify(W.facts.map(f => ({ ...f, answersFact: f.answers != null && W.wrongs[f.answers] ? W.wrongs[f.answers].factId : undefined,
  knowers: f.knowers.size, truthKnowers: f.truthKnowers.size, publicIn: [...f.publicIn] })), null, 0));
fs.writeFileSync(`${__dirname}/out/chains_${SEED}.md`, [`# Linked events as stories, seed ${SEED}`, '',
  ...require('./chains.js').teller(W, { P, full, age, PEOPLES, SEED, START, END, EXTRA: require('./words_more.js') }).all().map(c => `- ${c.want ? `[${c.want}] ` : ""}${c.text}\n`)].join('\n'));
if (BROAD) { /* end state for the game export */
  const nm = id => { const p = W.persons.get(id); return p ? { id, name: full(p), age: age(p), role: p.role, fac: p.faction, alive: !p.died } : null; };
  const st = { seed: SEED, knobs: K, year: W.year, zone: W.zone ? W.zone.zone || null : null, zoneThreat: !!(W.zone && W.zone.rate),
    factions: Object.values(W.factions).map(f => ({ seatName: f.seat || null, name: f.name, people: f.people, gone: !!f.gone, size: Math.round(f.size || 0), places: f.places || [],
    leader: nm(f.leader), gov: f.gov, armed: Math.round(f.armed || 0), coin: Math.round(f.coin || 0), college: !!f.college })),
    hoards: (W.hoards || []).filter(h => !h.found), fields: W.fields || [], travel: BROAD ? BROAD.TRAVEL : null, /* days' walk between towns (broad_world.js) */
    places: Object.values(W.places).map(p => ({ ledger: (W.ledger || {})[p.name] || null, name: p.name, holder: p.holder, herds: p.herds || null, land: p.land, worked: p.worked,
      soil: p.soil, vein: p.vein, crafts: p.crafts || null, know: p.know || null, mix: p.mix || null, faiths: p.faithShares || null, mood: p.mood, strain: p.strain || 0,
      crops: p.crops || null, orchard: p.orchard, lastHolder: p.lastHolder || null, emptiedY: p.emptiedY || null, swallowedY: p.swallowedY || null, people: p.people,
      size: Math.round(p.size || 0), walls: p.walls || 0, lord: nm(p.lord), held: p.held || [], coast: !!p.coast, x: p.x, y: p.y, id: p.id, founded: p.founded,
      swallowed: p.swallowed || null, swallowedBy: p.swallowedBy || null, near: p.x == null ? ((NEIGHBOURS.find(n => n[0] === p.name) || [])[1] || null) : null })),
    wrongs: W.wrongs.filter(w => !w.closedHow).map(w => ({ kind: w.kind, size: w.size, by: w.by, to: w.to, y: w.y, text: (() => { try { return wrongText(w); } catch (e) { return null;
      } })() || (W.facts[w.factId] && (W.facts[w.factId].wtext || W.facts[w.factId].text)) || null, verb: W.facts[w.factId] && W.facts[w.factId].verb,
      place: W.facts[w.factId] && W.facts[w.factId].place })),
    villages: W.villages || [], keeps: W.keeps || [], bands: W.bands || [],
    calamities: W.calamities || [], wrecks: W.wrecks || [],
    cata: W.cata ? { kind: W.cata.kind, name: W.cata.name, zone: W.cata.zone, creature: W.cata.creature, y: W.cata.y, at: W.cata.at, by: W.cata.by, active: !!W.cata.active,
      ended: W.cata.ended, endHow: W.cata.endHow, lost: W.cata.lost,
      edge: Object.fromEntries(Object.entries(W.cata.edge || {}).filter(([pn]) => W.places[pn] && !W.places[pn].swallowed).map(([k, v]) => [k, +v.toFixed(1)])),
      order: W.cata.order && W.cata.order.name, cult: W.cata.cult && W.cata.cult.name, map: W.cata.map || null, invader: W.cata.invader || null, theocracy: W.cata.theocracy || null,
      changedFac: W.cata.changedFac || null, changed: W.cata.changed || null, beastAt: W.cata.beastAt || null, cause: W.cata.cause } : null,
    landmarks: (W.landmarks || []).map(l => ({ id: l.id, kind: l.kind, place: l.place, name: l.name, grand: !!l.grand, natural: !!l.natural, strange: !!l.strange, text: l.text || null, made: l.made,
      built: l.built, by: l.by, invest: Math.round(l.invest || 0), state: l.state, history: l.history })),
    keepers: W.keepers || [], marks: (W.marks || []).filter(m => !m.ended && (m.until == null || m.until > W.year)), made: (W.made || []).filter(o => !o.gone)
      .map(o => ({ ...o, heard: [...(o.heard || [])] })), wonders: W.wonders || [],
    madeGone: (W.made || []).filter(o => o.gone).map(o => ({ ...o, heard: [] })),
    realms: (W.realms || []).map(r => ({ name: r.name, form: r.form, title: r.title, how: r.how, overlord: r.overlord, capital: r.capital, y: r.y, founder: r.founder, rival: r.rival,
      ended: r.ended || null, blows: r.blows, struckBy: r.struckBy || null, restored: !!r.restored, from: r.from || null })),
    works: (W.works || []).map(w => ({ id: w.id, y: w.y, kind: w.kind, crude: !!w.crude, by: w.by || null, builderId: w.builderId || null, builder: w.builder || w.group || null,
      people: w.people, town: w.town, x: w.x, ty: w.ty, holder: w.holder || null, what: w.what, why: w.why, state: w.state, layers: w.layers, guardians: w.guardians || null,
      residue: !!w.residue, dead: !!w.dead, flooded: !!w.flooded, unfinished: !!w.unfinished, collapsed: !!w.collapsed, syndicate: w.syndicate || null, against: w.against || null,
      style: w.style || null, realm: w.realm || null, opened: !!w.opened, lostTo: w.lostTo || null })),
    objects: (W.objects || []).map(o => ({ name: o.name, kind: o.kind, origin: o.origin, holderFac: o.holderFac, place: o.place, hidden: !!o.hidden, hiddenBy: o.hiddenBy || null,
      secretlyHeld: !!o.hidden && !o.hiddenBy, holder: o.holder || null, lost: !!o.lost, made: o.made2 != null ? o.made2 : typeof o.made === 'number' && o.kind === 'made' ? o.made : undefined })),
    ties: Object.entries(W.links || {}).slice(0, 0),
    hooks: EXT.hooks ? EXT.hooks() : [],
    persons: [...W.persons.values()].filter(p => !p.died || p.died >= W.year - 80).map(p => ({ id: p.id, name: p.name, full: full(p), people: p.people, sex: p.sex, born: p.born,
      died: p.died, age: p.died ? null : age(p), faction: p.faction, place: p.place, house: p.house, guild: p.guild || null, role: p.role || '',
      offices: (p.offices || []).map(o => typeof o === 'string' ? o : o.name || o.kind || ''), temper: p.temper, vals: p.vals, coin: Math.round(p.coin || 0), spouse: p.spouse,
      parents: p.parents, children: p.children, rep: p.rep, goals: (p.goals || []).map(g => ({ type: g.type, target: g.target, why: g.why, urg: g.urg, hold: g.hold || undefined,
      causeId: g.causeId != null ? g.causeId : undefined })), knows: [...(p.knows || [])].filter(id => W.facts[id] && W.facts[id].vis !== 'public'), epithet: p.epithet || null,
      captive: p.captive || null, orders: p.orders || [] })),
    guilds: (W.guilds || []).map(g => ({ name: g.name, kind: g.kind, y: g.y, founder: g.founder, why: g.why, hq: g.hq, halls: g.halls, rep: g.rep, rivalOf: g.rivalOf,
      how: g.how || 'first', origin: g.origin || null, specialty: g.specialty || null, feuds: g.feuds || [], gone: !!g.gone, head: g.head,
        members: g.members.filter(id => P(id) && !P(id).died) })), loans: (W.loans || []).filter(l => l.open), captives: (W.captives || []).slice(), watch: W.watch || null, watchC: W.watchC || null };
  fs.writeFileSync(`${__dirname}/out/state_${SEED}.json`, JSON.stringify(st, null, 1));
}
console.log(`seed ${SEED}: ${W.facts.length} facts, ${alive().length} alive, ${W.persons.size} ever lived; timeline lines ${out.lines}`);
if (process.env.DEBUG) { const c = {}; for (const w of W.wrongs) c[w.kind + ':' + (w.closedHow || 'open')] = (c[w.kind + ':' + (w.closedHow || 'open')] || 0) + 1;
  console.log('wrongs', W.wrongs.length, JSON.stringify(c)); console.log('answerGoalsMade', DBG.answers, 'chosen', JSON.stringify(DBG.choices)); }
}
