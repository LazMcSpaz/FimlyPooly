// Broad history: the first 300 years of the island at low detail (five-year steps), from a bank of hand-written events.
// Starts with native Roduro groups and Horaro beside them at relative peace; Qotiro trickle in; Ṭaḍoro arrive later and change things.
// Output: a readable account plus world300.json, the starting state the detailed sim will inherit.
// node broad.js <seed>
const fs = require('fs');
const SEED = +(process.argv[2] || 1);
let s0 = (SEED * 2654435761) >>> 0;
const rnd = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
// a pick weighted by how exposed each one is (2026-12-18, weak spot 2.2)
const wpick = (a, w) => { const ws = a.map(w); const t = ws.reduce((s, v) => s + v, 0); if (!a.length || t <= 0) return undefined; let r = rnd() * t; for (let i = 0; i < a.length;
  i++) { r -= ws[i]; if (r <= 0) return a[i]; } return a[a.length - 1]; };
const GRID = JSON.parse(fs.readFileSync(__dirname + '/map.json', 'utf8'));
const cellOf = t => Math.round(t.y) * GRID.N + Math.round(t.x);
const elevAt = t => t ? Math.max(0, GRID.elev[cellOf(t)] || 0) : 0;
const flowNear = t => { if (!t) return 0; let m = 0; const x0 = Math.round(t.x), y0 = Math.round(t.y); for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2;
  dx++) { const k = (y0 + dy) * GRID.N + x0 + dx; if (GRID.river[k]) m = Math.max(m, GRID.flow[k] || 1); } return m; };
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MAP = JSON.parse(fs.readFileSync(__dirname + '/sites.json', 'utf8'));
const MI = MAP.cell;
const SITES = MAP.sites.filter(s => s.kind !== 'falls').map((s, i) => ({ ...s, id: i, used: null }));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * MI;

// ---------- names ----------
const PEOPLE = {
  Roduro: { a: ['Ro', 'Qe', 'Du', 'Ha', 'Ma', 'Te', 'Do', 'Ka', 'Ru', 'Ne'], b: ['du', 'qo', 'ḍu', 'shu', 'ra', 'ʻe', 'wo', 'ri', 'ge'], c: ['ro', 'ʻu', 'qa', 'ha', 'ke', 'o', 'ʻo', 'ra'],
    houses: ['Grey-Stone', 'Long-Wall', 'Deep-Root', 'Seventh-Hearth', 'Root-Well', 'Grey-Step', 'Deep-Wall', 'Broad-Hearth', 'Old-Ring', 'High-Cairn', 'Ashen-Hand', 'Quarry', 'Fieldgate',
    'Low-Arch', 'Black-Lintel', 'Oak-Door', 'Moss-Wall', 'Iron-Gate', 'Cold-Spring', 'Hollow-Stair', 'Twin-Pillar', 'Elder-Root'] },
  Qotiro: { a: ['Xe', 'Ki', 'Ta', 'Zo', 'Ka', 'Mi', 'Ixa', 'Te'], b: ['mi', 'zu', 'xa', 'ko', 'tli', 'na'], c: ['kin', 'tl', 'x', 'n', 'ki', 'zo'], houses: ['Shield-splitter', 'Sun-born',
    'Ash-hand', 'Bronze-eye', 'Red-step', 'Bell-keeper'] },
  Horaro: { a: ['Nu', 'Lu', 'We', 'Ho', 'Me', 'La', 'Pe', 'Wa'], b: ['me', 'we', 'ho', 'lo', 'hi', 'ne'], c: ['hi', 'lo', 'na', 'we', 'ho'], houses: ['Tide Line', 'Shell Line', 'Reef Line',
    'Skreel Line', 'Kelp Line', 'Pearl Line', 'Net-cast Line', 'Spray Line', 'Brine Line', 'Driftwood Line', 'Mist Line', 'Coral Line'] },
  Tadoro: { a: ['Ṭa', 'Ḍe', 'Sa', 'Ve', 'Ṭi', 'Ar'], b: ['ḍo', 'ṭe', 've', 'sa', 'ri'], c: ['n', 'r', 'th', 'l', 's'], houses: ['of the Inkwell', 'of the Long Road', 'of the Margin',
    'of the Seal', 'of the Ledger', 'of the Lamp', 'of the Scales', 'of the Bridge'] },
};
const usedNames = new Set();
const ENGLISH = new Set(['Save', 'Sale', 'Saver', 'Taxi', 'Mire', 'Hole', 'Halo', 'Mews', 'Kin', 'Tale', 'Mere', 'Lure', 'Wane', 'Ware', 'Lowe', 'Here', 'Hero']);
const given = p => { const N = PEOPLE[p]; for (let i = 0; i < 50; i++) { const n = pick(N.a) + pick(N.b) + (rnd() < .6 ? pick(N.c) : '');
  if (ENGLISH.has(n) || [...usedNames].some(u => u.slice(0, 3) === n.slice(0, 3) && Math.abs(u.length - n.length) <= 1)) continue; if (!usedNames.has(n)) { usedNames.add(n); return n;
  } } return pick(N.a) + pick(N.c); };
const HPOOL = {}; const takeHouse = p => { HPOOL[p] = HPOOL[p] || shuffle(PEOPLE[p].houses); return HPOOL[p].shift() || pick(PEOPLE[p].houses); };
const houseOf = g => { const hs = (g.houses || [g.house]).filter(h => !W.extinct.has(h)); return hs.length ? pick(hs) : g.house; };
const person = (p, house) => { const live_h = PEOPLE[p].houses.filter(x => !W.extinct.has(x));
  const h = house && !W.extinct.has(house) ? house : pick(live_h.length ? live_h : PEOPLE[p].houses); const n = given(p);
  return p === 'Roduro' ? `${n} of the ${h} House` : p === 'Horaro' ? `${n} of the ${h}` : p === 'Qotiro' ? `${n} ${h}` : `${n} ${h}`; };
const TOWNWORDS = {
  ore: [['Iron', 'Red', 'Black', 'Copper', 'Cold', 'Rust'], ['delve', 'scar', 'seam', 'den', 'pit']],
  valley: [['Green', 'Broad', 'Ash', 'Elder', 'Long', 'Willow', 'Alder'], ['vale', 'dale', 'mead', 'field', 'combe']],
  grain: [['Blue', 'Hard', 'Gold', 'Sheaf', 'Bean'], /* no real crops (Laz): Hardgrain, Bluestem, Stonebean */ ['field', 'acre', 'stead', 'ham']],
  fishing: [['Skreel', 'Shoal', 'Spray', 'Salt', 'Net', 'Kelp'], ['mouth', 'wick', 'strand', 'ness']],
  lakefish: [['Mere', 'Reed', 'Pool', 'Still'], ['mere', 'water', 'shore']],
  harbour: [['Still', 'Deep', 'Grey', 'Calm', 'Low'], ['haven', 'bay', 'harbour', 'hythe']],
  crossing: [['High', 'Old', 'Stone', 'Broad'], ['crossing', 'ford', 'bridge']],
  timber: [['Oak', 'Elder', 'Holly', 'Ash', 'Yew'], ['wood', 'holt', 'hurst', 'shaw']],
  stone: [['Grey', 'White', 'Hollow', 'Flint'], ['cairn', 'crag', 'stones', 'edge']],
  pasture: [['Tuft', 'Turf', 'High', 'Heather'], /* Tufter and Mossback herds */ ['fold', 'moor', 'garth', 'shiel']],
  salt: [['Salt', 'Reed', 'Brine'], ['marsh', 'pans', 'fleet']],
};
const usedPre = new Set(), usedSuf = {};
const townName = kind => { const [a, b] = TOWNWORDS[kind] || TOWNWORDS.valley; for (let i = 0; i < 80; i++) { const p = pick(a), q = pick(b), n = p + q;
  if (p.toLowerCase().startsWith(q) || q.startsWith(p.toLowerCase()) || ['Hollywood', 'Redwood', 'Ironbridge'].includes(n)) continue;
  if (!usedNames.has(n) && ((!usedPre.has(p) && (usedSuf[q] || 0) < 1) || i > 60)) { usedNames.add(n); usedPre.add(p); usedSuf[q] = (usedSuf[q] || 0) + 1; return n;
  } } return pick(a) + pick(b) + ' End'; };
const named = n => { usedNames.add(n); return n; };

// ---------- world ----------
const W = { extinct: new Set(), threads: [], arcs: [], stories: [], y: 0, groups: [], towns: [], rel: {}, log: [], legacy: [], qotiro: [], tadoro: [], island: { records: false, coin: false,
  arbiters: false, schools: 0 }, figures: [], done: {} };
const R = (a, b) => { const k = [a.id, b.id].sort().join('|'); return W.rel[k] = W.rel[k] || { griev: {}, trust: 0, ties: new Set(), quarrels: [] }; };
const griev = (by, at) => (R(by, at).griev[by.id] || 0);
const addGriev = (by, at, n) => { const r = R(by, at); r.griev[by.id] = Math.max(0, (r.griev[by.id] || 0) + n);
  if (n > 0 && LASTSAY && LASTSAY.y === W.y && LASTSAY.text.includes(at.name.replace(/^the /, ''))) { r.why = r.why || {}; const an = at.name.replace(/^the /, '');
  const first = (LASTSAY.text.split(/(?<=[a-z])\. /).find(x => x.includes(an)) || '').replace(/\.$/, ''); if (!first) return;
  r.why[by.id] = LASTSAY.short && !/^the (fighting|quarrel|winter)/.test(LASTSAY.short) ? LASTSAY.short : (first.length <= 140 ? first.replace(/^(The|A|An|Herders|Raiders|Men|Some|Two|Three) /, w => w.toLowerCase()) + ` (${W.y})` : LASTSAY.short || 'the trouble of ' + W.y); } };
let LASTSAY = null;
let JIT = 0; var KIN = 0; const said = new Set();
const settle = (a, b) => { for (const l of W.legacy) if ((l.kind === 'grudge' || l.kind === 'claim') && l.who.includes(a.name) && l.who.includes(b.name)) l.kind = 'settled'; };
const openThread = (kind, data) => W.threads.push({ kind, y: W.y, open: true, ...data });
const say = (text, kind, tags = {}) => { LASTSAY = { y: W.y, text, short: tags.short || null }; if (typeof PENDING !== 'undefined' && PENDING.length) { text = text + ' ' + PENDING.join(' ');
  PENDING = []; } if (said.has(text) && !/^Another/.test(text)) text = 'Once again, ' + text.replace(/^./, c => c.toLowerCase()).replace(/^once again, (a|the) /i, (m,
  w) => 'once again, ' + w.toLowerCase() + ' '); said.add(text); W.log.push({ y: W.y, text: text.replace(/^./, c => c.toUpperCase()), kind, ...tags }); };
const leave = (kind, text, who) => W.legacy.push({ y: W.y, kind, text, who: who ? [].concat(who).map(g => g.name) : [] });
const live = () => W.groups.filter(g => !g.gone);
const townsOf = g => W.towns.filter(t => t.holder === g.id && !t.ruin);
const T = id => W.towns[id];
const seat = g => T(g.seat);
const gdist = (a, b) => dist(seat(a), seat(b));
const horaroTown = () => { for (let i = 0; i < 40; i++) { const N = PEOPLE.Horaro; const n = pick(N.a) + pick(N.b) + pick(['ne', 'we', 'lo', 'hi', 'na']);
  if (!usedNames.has(n) && !ENGLISH.has(n)) { usedNames.add(n); return n; } } return townName('fishing'); };
const found = (site, g, why, nameOverride, horaro) => {
  const kind = site.kind; site.used = true;
  const t = { id: W.towns.length, name: nameOverride || ((horaro || (g && g.people === 'Horaro')) ? horaroTown() : townName(kind)), x: site.x, y: site.y, site: site.id, kind,
    what: site.what, founded: W.y, why, holder: g ? g.id : null, peoples: g ? [g.people] : [], size: 1, notes: [], ruin: false };
  W.towns.push(t); return t;
};
const freeSites = (kinds, near, maxMi, minGap = 7) => SITES.filter(s => !s.used && kinds.includes(s.kind) && (!near || dist(s, near) <= maxMi) && !W.towns.some(t => !t.ruin && dist(t, s) < minGap));

// ---------- the opening state ----------
function setup() {
  const nR = 3 + Math.floor(rnd() * 4); /* 3-6 Roduro groups (Dec 2026: fuller worlds) */
  const valleys = shuffle(SITES.filter(s => ['valley', 'grain', 'crossing'].includes(s.kind)));
  const seats = [];
  for (const v of valleys) { if (seats.length >= nR) break; if (seats.some(o => dist(o, v) < 30)) continue; seats.push(v); }
  const patterns = shuffle(['Houses', 'Elders', 'Hearths', 'Stone']);
  seats.forEach((st, i) => {
    const hs = [takeHouse('Roduro'), takeHouse('Roduro'), takeHouse('Roduro')];
      const g = { id: 'g' + W.groups.length, people: 'Roduro', pop: 3 + Math.floor(rnd() * 4), wealth: 2, customs: [], ties: [], houses: hs, house: hs[0] }; g.founder = person('Roduro', hs[0]);
    W.groups.push(g);
    const t = found(st, g, 'the old seat'); g.seat = t.id;
    const pat = patterns[i % patterns.length];
    g.name = named(pat === 'Houses' ? `the Houses of ${t.name}` : pat === 'Elders' ? `the Elders of ${t.name}` : pat === 'Hearths' ? `the Hearths of ${t.name}` : `the ${g.house} Kin`);
    const minors = Math.floor(rnd() * 2);
    for (const m of shuffle(freeSites(['ore', 'stone', 'pasture', 'timber', 'grain', 'valley', 'lakefish'], st, 28)).slice(0, minors)) found(m, g, 'an old daughter village');
  });
  // Horaro: some bound to a Roduro group's shore, 1-2 groups of their own
  for (const g of W.groups.slice()) {
    if (rnd() < .55) { const h = freeSites(['harbour', 'fishing', 'lakefish'], seat(g), 30)[0];
      if (h) { const t = found(h, g, 'Horaro stilt houses on the shore, bound to ' + g.name, null, true); t.peoples = ['Horaro']; t.bound = true; g.horaro = t.id;
      g.ties.push('Horaro boat families share their shore'); } }
  }
  const nH = 2 + Math.floor(rnd() * 2); /* 2-3 Horaro groups of their own */
  const hpats = shuffle(['Lines', 'Boat-Folk']);
  for (let i = 0; i < nH; i++) {
    const coast = shuffle(SITES.filter(s => !s.used && ['harbour', 'fishing'].includes(s.kind) && !W.towns.some(t => !t.ruin && dist(t, s) < 22)))[0]; if (!coast) break;
    const hs = [takeHouse('Horaro'), takeHouse('Horaro'), takeHouse('Horaro')];
      const g = { id: 'g' + W.groups.length, people: 'Horaro', pop: 2 + Math.floor(rnd() * 2), wealth: 2, customs: [], ties: [], houses: hs, house: hs[0] }; g.founder = person('Horaro', hs[0]);
    W.groups.push(g); const t = found(coast, g, 'the first stilt village'); g.seat = t.id;
    g.name = named(hpats[i] === 'Lines' ? `the Lines of ${t.name}` : `the Boat-Folk of ${t.name}`);
    const m = freeSites(['fishing', 'harbour', 'salt', 'lakefish'], coast, 30)[0]; if (m) found(m, g, 'an old fishing camp');
  }
  // a few small old quarrels, dealt out at random
  const QUARRELS = [
    (a, b) => `a boundary stone between ${a.name} and ${b.name} was moved generations ago, and neither side agrees where it stood`,
    (a, b) => `a marriage between ${a.name} and ${b.name} ended badly long ago, and the bride-price was never returned`,
    (a, b) => `${a.name} still owe ${b.name} for grain sent in a hard winter long past`,
    (a, b) => `${a.name} and ${b.name} both claim the same fishing water`,
    (a, b) => `a duel between a son of ${a.name} and a son of ${b.name} ended in a death that ${a.name} still call murder`,
  ];
  const pairs = shuffle(live().flatMap((a, i) => live().slice(i + 1).map(b => [a, b])).filter(([a, b]) => gdist(a, b) < 70));
  const nq = Math.min(pairs.length, 1 + Math.floor(rnd() * 3));
  for (const [a, b] of pairs.slice(0, nq)) { const qi = Math.floor(rnd() * QUARRELS.length); const q = QUARRELS[qi]; const text = q(a, b);
    if (qi === 2) { W.threads.push({ kind: 'debt', y: -40, open: true, debtor: a.id, lender: b.id }); } R(a, b).quarrels.push(text); addGriev(a, b, 2); addGriev(b, a, 1);
    leave('grudge', text, [a, b]); }
}

// ---------- the bank ----------
// each event: id, kind, chance per five years when its conditions are met, find() returns a binding or null, run(b) says what happened and what it leaves
const pairsNear = (mi, f) => shuffle(live().flatMap((a, i) => live().slice(i + 1).map(b => [a, b])).filter(([a, b]) => gdist(a, b) < mi && (!f || f(a, b))));
const roduro = () => live().filter(g => g.people === 'Roduro');
const nearestHelper = (g, f) => live().filter(o => o !== g && (!f || f(o))).sort((x, y) => gdist(g, x) - gdist(g, y))[0];
const BANK = [
  // ---- the wild before year 300 (2026-12-18, weak spot 3.4): a great beast troubles a town at the edge of the wild ground; the
  // people hunt it down, or drive it off into the hills, where it (or its get) may still be when the later history begins ----
  { id: 'beastHunt', kind: 'loss', chance: .03, gap: 18, find: () => { const ts = W.towns.filter(t => !t.ruin && t.holder != null);
    const t = wpick(ts, t => .2 + elevAt(t) * 4 + (['timber', 'pasture', 'ore', 'stone'].includes(t.kind) ? 1 : 0)); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); if (!g) return; const kinds = ['a Silk Mother', 'a great Cragmaw', 'a Mirejaw broodmother', 'a maddened Hillback'];
      const kind = kinds[Math.floor(rnd() * kinds.length)]; const slain = rnd() < .55; W.beastPast = W.beastPast || [];
      W.beastPast.push({ kind, place: t.name, y: W.y, slain, by: g.name });
      say(slain ? `${cap(kind)} came down on the herds of ${t.name}; ${g.name} hunted it for a season and killed it.` : `${cap(kind)} came down on the herds of ${t.name}; ${g.name} drove it back into the wild ground, but never killed it.`, 'loss', { g: g.id, short: `the beast of ${W.y}` });
      if (slain && rnd() < .4) { const c = `a feast on the day the beast of ${W.y} was killed`; addCustom(g, c); leave('custom', c, g); }
    } },
  // ---- losses ----
  { id: 'hardWinter', kind: 'loss', chance: .05, gap: 35, find: () => ({ g: wpick(live(), g => { const t = seat(g); return t ? .3 + elevAt(t) * 8 + (1 - t.y / GRID.N) : .5;
    }) }), /* the high and northern towns feel it */ run: ({ g }) => {
      const h = nearestHelper(g, o => griev(o, g) < 2); const helped = h && rnd() < .65;
      g.pop = Math.max(1, g.pop - 1);
      if (helped) { say(`${winter(g)} ${cap(g.name)} lost ${loss(g)}; ${h.name} sent grain ${coastal(g) ? 'over the ice' : 'through the drifts'}.`, 'loss', { g: g.id,
        short: `the hard winter of ${W.y}` }); leave('debt', `${g.name} owe ${h.name} for grain in the hard winter of ${W.y}`, [g, h]); R(g, h).trust += 1;
        openThread('debt', { debtor: g.id, lender: h.id }); }
      else { say(`${winter(g)} ${cap(g.name)} lost ${loss(g)}, and no neighbour came.`, 'loss', { g: g.id, short: `the hard winter of ${W.y}` }); if (h) { addGriev(g, h, 1.5);
        leave('grudge', `${g.name} remember that ${h.name} sent nothing in the winter of ${W.y}`, [g, h]); } }
      if (rnd() < .5) { const c = `a winter fast, kept on the longest night for the dead of ${W.y}`; addCustom(g, c); leave('custom', c, g); }
    } },
  { id: 'plague', kind: 'loss', chance: .025, find: () => W.y > 40 ? { g: wpick(live(), g => { const ts = W.towns.filter(t => t.holder === g.id && !t.ruin);
    return .2 + ts.reduce((s, t) => s + (t.size || 1) * (['crossing', 'harbour'].includes(t.kind) ? 2 : 1), 0); }) } : null, /* crowded towns and busy crossings and harbours */ run: ({ g }) => {
      g.pop = Math.max(1, g.pop - 2); const t = pick(townsOf(g));
      say(`A coughing sickness came through ${t.name}. A third of ${g.name} died before the spring.`, 'loss', { g: g.id, short: `the sickness of ${W.y}` });
      const c = rnd() < .5 ? `strangers wait three days outside ${t.name} before they may enter` : `the sick are carried to the high ground and left food, never touched`;
      addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'sinking', kind: 'loss', chance: .03, gap: 40, find: () => { const g = pick(live().filter(g => g.people === 'Horaro' || g.horaro != null)); return g ? { g } : null; }, run: ({ g }) => {
      const t = g.people === 'Horaro' ? seat(g) : T(g.horaro);
      say(`A storm caught the boats of ${t.name} far out. Few came home.`, 'loss', { g: g.id, short: `the drowning of ${W.y}` });
      const c = `on the anniversary the boat families of ${t.name} set lamps adrift for the drowned`; addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'flood', kind: 'loss', chance: .025, gap: 30, find: () => { const t = wpick(W.towns.filter(t => !t.ruin && flowNear(t) > 0), t => Math.sqrt(flowNear(t))); return t ? { t } : null;
    }, /* towns on big rivers */ run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder);
      say(`The river rose over ${t.name} in a wet spring and carried off half its houses.`, 'loss');
      if (rnd() < .4 && g) { const site = freeSites(['valley', 'grain', 'pasture', 'stone'], t, 15, 4)[0];
        if (site) { const n = found(site, g, `rebuilt on higher ground after the flood of ${W.y}`); if (g.seat === t.id) g.seat = n.id; ruinCleanup(t, g, n);
        say(`The people of ${t.name} rebuilt higher up and called it ${n.name}.`, 'place'); t.ruin = true; t.notes.push(`drowned in ${W.y}; its old floors are still under the silt`);
        leave('ruin', `old ${t.name}, drowned in ${W.y}`, g); } }
      else t.notes.push(`flooded in ${W.y}`);
    } },
  // ---- places ----
  { id: 'market', kind: 'place', chance: .06, find: () => { for (const [a, b] of pairsNear(60, (a, b) => griev(a, b) + griev(b, a) < 2 && !R(a,
    b).ties.has('market'))) { const site = SITES.find(s => !s.used && ['crossing', 'harbour', 'grain'].includes(s.kind) && dist(s, seat(a)) < 40 && dist(s,
    seat(b)) < 40 && !W.towns.some(t => !t.ruin && dist(t, s) < 7)); if (site) return { a, b, site }; } return null; }, run: ({ a, b, site }) => {
      const t = found(site, null, `a fair between ${a.name} and ${b.name} that grew into a town`); t.neutral = true; t.peoples = [a.people, b.people].filter((x, i, arr) => arr.indexOf(x) === i);
      say(`The yearly fair where ${a.name} and ${b.name} traded at ${t.name} grew into a market town that answered to neither.`, 'place');
      const c = `no blood may be shed at ${t.name} on market days`; leave('custom', c, [a, b]); t.notes.push(c); R(a, b).trust += 1; R(a, b).ties.add('market');
    } },
  { id: 'mine', kind: 'place', chance: .07, find: () => { for (const g of shuffle(live().filter(g => g.people === 'Roduro'))) { const s = freeSites(['ore', 'stone'], seat(g), 32)[0];
    if (s) return { g, s }; } return null; }, run: ({ g, s }) => {
      const t = found(s, g, s.kind === 'ore' ? 'a mine' : 'a quarry'); t.mine = W.y; g.wealth += 2;
      say(s.kind === 'ore' ? `${cap(g.name)} opened a mine at ${t.name} in the mountain foot, and grew rich on its ${/Copper/.test(t.name) ? 'copper' : /Red|Rust/.test(t.name) ? 'red iron' : 'iron'}.` : `${cap(g.name)} began cutting stone at ${t.name} and floating it down the river.`, 'place');
    } },
  { id: 'mineOut', kind: 'place', chance: .025, gap: 30,
    find: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine > 70 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id))); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); t.ruin = true; if (g) g.wealth = Math.max(0, g.wealth - 2);
      say(`The vein at ${t.name} gave out. The miners left, and the workings were shut.`, 'place');
      t.notes.push(`worked out in ${W.y}; the old galleries run deep under the hill`); leave('ruin', `the old workings of ${t.name}, shut in ${W.y}`, g);
    } },
  { id: 'daughter', kind: 'place', chance: .08, find: () => { const g = pick(live().filter(g => g.pop >= 5)); if (!g) return null;
    const s = freeSites(['valley', 'grain', 'pasture', 'timber', 'lakefish', 'fishing', 'harbour'].filter(k => g.people === 'Horaro' ? ['fishing', 'harbour', 'lakefish',
    'salt'].includes(k) : true), seat(g), 35)[0]; return s ? { g, s } : null; }, run: ({ g, s }) => {
      const t = found(s, g, 'settled by younger sons and daughters'); g.pop -= 1;
      say(`Crowded at home, younger families of ${g.name} went out and settled ${t.name}.`, 'place');
    } },
  { id: 'shrine', kind: 'place', chance: .05, find: () => { const e = W.log.filter(l => l.y >= W.y - 10 && (l.kind === 'loss' || l.kind === 'fight') && l.place).pop();
    return e ? { e } : null; }, run: ({ e }) => {
      const t = W.towns.find(t => t.name === e.place); if (!t) return;
      const c = `a shrine at ${t.name}, raised after ${e.short || 'what happened there'}`; t.notes.push(c); t.shrine = true;
        openThread('shrine', { town: t.id, why: e.short || 'what happened there' });
      say(`The people raised a shrine at ${t.name} to remember ${e.short || 'what happened there'}.`, 'place'); leave('holy', c, W.groups.find(g => g.id === t.holder));
    } },
  { id: 'abandon', kind: 'place', chance: .02,
    find: () => { const t = pick(W.towns.filter(t => !t.ruin && !t.neutral && W.groups.find(g => g.id === t.holder) && townsOf(W.groups.find(g => g.id === t.holder)).length > 2
    && t.id !== W.groups.find(g => g.id === t.holder).seat)); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); t.ruin = true;
        const why = pick(g && g.people === 'Horaro' ? ['the shoals failed', 'storms kept tearing out the pilings', 'the young all went to the seat'] : ['the well turned bitter',
        'the land wore thin', 'too many winters were lost there', 'the young all went to the seat']);
      say(`${t.name} was left empty: ${why}.`, 'place'); ruinCleanup(t, g); t.notes.push(`abandoned in ${W.y} because ${why}`); leave('ruin', `the empty village of ${t.name}`, g);
    } },
  { id: 'bridge', kind: 'place', chance: .03, find: () => { const t = pick(W.towns.filter(t => !t.ruin && t.kind === 'crossing' && !t.bridge)); return t ? { t } : null; }, run: ({ t }) => {
      t.bridge = W.y; say(`Stone Tenders grew a bridge across the river at ${t.name}; the ford was no longer needed.`, 'place'); t.notes.push(`its grown-stone bridge dates from ${W.y}`);
    } },
  // ---- bonds ----
  { id: 'horaroMarriage', kind: 'bond', chance: .07, find: () => { const g = pick(roduro().filter(g => g.horaro != null && !g.mixed)); return g ? { g } : null; }, run: ({ g }) => {
      g.mixed = true; const t = T(g.horaro); const h = PEOPLE.Horaro.houses[Math.floor(rnd() * 6)];
      say(`A daughter of the ${g.house || 'eldest'} house of ${g.name} married into the ${h} of ${t.name}. Since then the morning boats have carried fish up to the seat each day.`, 'bond');
      g.ties.push('the morning boats from ' + t.name); leave('tie', `the morning boats between ${t.name} and ${seat(g).name}, begun with a marriage in ${W.y}`, g);
    } },
  { id: 'houseMarriage', kind: 'bond', chance: .06, gap: 20, find: () => { const p = pairsNear(70, (a, b) => !R(a, b).ties.has('marriage'))[0]; return p ? { a: p[0], b: p[1] } : null;
    }, run: ({ a, b }) => {
      R(a, b).ties.add('marriage'); R(a, b).trust += 1;
      const heal = griev(a, b) + griev(b, a) > 0 && rnd() < .5;
      say(`${cap(a.name)} and ${b.name} sealed a marriage between their leading houses${heal ? ', and the old quarrel between them was set aside' : ''}.`, 'bond');
      if (heal) { R(a, b).griev = {}; settle(a, b); leave('tie', `the marriage of ${W.y} that ended the old quarrel between ${a.name} and ${b.name}`, [a, b]);
        } else leave('tie', `kin ties between ${a.name} and ${b.name} since ${W.y}`, [a, b]);
    } },
  { id: 'friendship', kind: 'bond', chance: .04, gap: 30, find: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1 && !R(a, b).ties.has('oath'))[0];
    return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      R(a, b).ties.add('oath'); R(a, b).trust += 2;
      const c = `${a.name} and ${b.name} send a guest to each other's midwinter feast`;
      say(pick([`The heads of ${a.name} and ${b.name} swore friendship over a shared cup; their people still keep the custom.`,
        `${cap(a.name)} and ${b.name} began sending each other a guest for the midwinter feast.`]), 'bond'); leave('custom', c, [a, b]);
    } },
  // ---- customs ----
  { id: 'festival', kind: 'custom', chance: .05, gap: 25, find: () => ({ g: pick(live()) }), run: ({ g }) => {
      const opts = [`a harvest festival at ${seat(g).name} where the year's first loaf is buried in the field`,
        `the walking of the bounds each spring, when the boundary stones of ${g.name} are touched and named`,
        `a feast for the eldest living person of ${g.name}, who may ask one thing of the council`,
        `the blessing of the boats at ${seat(g).name} before the first fishing of the year`].filter(c => !g.customs.some(x => x.slice(0, 12) === c.slice(0,
        12)) && (g.people === 'Horaro' ? /boats|eldest/.test(c) : !/boats/.test(c))); if (!opts.length) return; const c = pick(opts);
      say(`${cap(g.name)} began ${c.replace(/^a |^the /, m => m)}.`, 'custom'); addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'taboo', kind: 'custom', chance: .04, find: () => { const e = W.log.filter(l => l.y >= W.y - 15 && l.kind === 'loss' && l.g && G(l.g) && !G(l.g).gone && !l.tabooed).pop();
    return e ? { e, g: G(e.g) } : null; }, run: ({ e, g }) => {
      e.tabooed = true; const c = /fire/.test(e.short) ? `no one of ${g.name} lights a fire indoors on the night of ${e.short}` : /drown/.test(e.short) ? `${g.name} will not put to sea on the anniversary of ${e.short}` : /sickness/.test(e.short) ? `${g.name} burn the bedding of the dead, as they learned in ${e.short}` : `${g.name} keep a store of grain no one may touch, since ${e.short}`;
      say(`Out of ${e.short} came a new custom: ${c}.`, 'custom'); addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'guestRight', kind: 'custom', chance: .03, once: 'world', find: () => { const g = pick(live().filter(g => g.people === 'Horaro')); return g ? { g } : null; }, run: ({ g }) => {
      const c = `anyone who eats at a hearth of ${g.name} is safe there for three nights, whoever they are`; say(`${cap(g.name)} made guest-right a law among their Lines.`, 'custom');
        addCustom(g, c); leave('custom', c, g);
    } },
  // ---- knowledge ----
  { id: 'tendersLent', kind: 'knowledge', chance: .04, find: () => { const p = pairsNear(60, (a, b) => (a.people === 'Roduro') !== (b.people === 'Roduro') && !R(a,
    b).ties.has('tenders'))[0]; return p ? { r: p[0].people === 'Roduro' ? p[0] : p[1], h: p[0].people === 'Roduro' ? p[1] : p[0] } : null; }, run: ({ r, h }) => {
      R(r, h).ties.add('tenders'); R(r, h).trust += 1;
      say(`${cap(r.name)} began lending Stone Tenders to grow the pilings of ${seat(h).name}; the Horaro paid in fish and salt.`, 'knowledge');
        leave('tie', `${r.name} lend Stone Tenders to ${h.name}`, [r, h]);
    } },
  { id: 'boatDesign', kind: 'knowledge', chance: .03, once: 'world', find: () => { const g = pick(live().filter(g => g.people === 'Horaro')); return g ? { g } : null; }, run: ({ g }) => {
      say(`The boatwrights of ${seat(g).name} found how to build a hull that could ride out a winter sea; within a generation the whole coast built that way.`, 'knowledge'); g.wealth += 1;
        leave('saying', `"built like a ${seat(g).name} hull": made to last`, g);
    } },
  // ---- Qotiro ----
  { id: 'qotiroArrive', kind: 'newcomers', chance: .11, gap: 15, find: () => W.y > 50 ? { how: pick(['traders', 'shipwrecked', 'exiles', 'swords']) } : null, run: ({ how }) => {
      const where = pick(W.towns.filter(t => !t.ruin && (['harbour', 'fishing'].includes(t.kind) || t.neutral))) || pick(W.towns.filter(t => !t.ruin));
      const h = { house: pick(PEOPLE.Qotiro.houses), how, at: where.name, y: W.y }; W.qotiro.push(h);
      const first = W.qotiro.length === 1;
      const V = { traders: [`Qotiro traders put in at ${where.name} with bronze and red cloth, and some of them stayed`,
        `A Qotiro trading boat began calling at ${where.name} each summer; one family stayed the winter and never left`],
        shipwrecked: [`A Qotiro ship broke on the rocks near ${where.name}; the survivors were taken in`,
        `Qotiro sailors were found clinging to wreckage off ${where.name} and nursed back to health`],
        exiles: [`A Qotiro family, cast out by their priestesses for a reason they would not tell, landed at ${where.name}`,
        `A Qotiro woman who had defied an omen came to ${where.name} with her children and asked for land`, `Two Qotiro brothers, outlawed at home after a duel, settled near ${where.name}`],
        swords: [`Qotiro warriors came ashore at ${where.name} looking for someone to fight for`,
        `A band of Qotiro spearmen landed at ${where.name} and offered to guard the herds for a share`] }; W.done.qv = W.done.qv || [];
        const vv = V[how].filter(x => !W.done.qv.includes(x.slice(0, 30))); const txt = vv.length ? pick(vv) : null; if (!txt) return; W.done.qv.push(txt.slice(0, 30));
      say(`${txt}.${first ? ' They were the first of their people most islanders had seen.' : ''}`, 'newcomers', { place: where.name });
      if (first) leave('first sight', `islanders first met the Qotiro at ${where.name} in ${W.y}, when they came as ${how === 'shipwrecked' ? 'shipwrecked sailors' : how === 'swords' ? 'swords for hire' : how}`, null);
      where.peoples.includes('Qotiro') || where.peoples.push('Qotiro');
    } },
  { id: 'qotiroChampion', kind: 'newcomers', chance: .05, gap: 40, find: () => { if (W.qotiro.filter(q => q.how === 'swords' || q.how === 'exiles').length < 1) return null;
    const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1.5 && (a.people === 'Roduro' || b.people === 'Roduro'))[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const hirer = griev(a, b) >= griev(b, a) ? a : b, other = hirer === a ? b : a; const champ = person('Qotiro'); const won = rnd() < .65;
      say(`${[`${cap(hirer.name)} hired a Qotiro champion, ${champ}, to settle their quarrel with ${other.name} in a duel.`,
        `Rather than go to war with ${other.name}, ${hirer.name} paid ${champ}, a Qotiro sword, to fight for them.`,
        `${cap(hirer.name)} put their quarrel with ${other.name} in the hands of a hired Qotiro blade, ${champ}.`][W.y % 3]} ${won ? `The champion won, and ${other.name} gave way` : `${champ} was killed, and ${hirer.name} were shamed`}.`, 'fight');
      if (won) { R(a, b).griev[hirer.id] = 0; addGriev(other, hirer, 1); leave('grudge', `${other.name} say the Qotiro fight for whoever pays, since the duel of ${W.y}`, other);
        W.qotiro.push({ house: champ.split(' ')[1], how: 'given land by ' + hirer.name, at: seat(hirer).name, y: W.y }); }
      else { addGriev(hirer, other, 1); leave('saying', `"a sword bought is a sword lost," said among ${hirer.name} since ${W.y}`, hirer); }
    } },
  { id: 'qotiroAdopted', kind: 'bond', chance: .04, find: () => { const q = W.qotiro.find(q => !q.adopted); const qt = q && W.towns.find(t => t.name === q.at);
    const g = q && (roduro().find(g => townsOf(g).some(t => t.name === q.at)) || (qt && roduro().sort((x, y) => dist(seat(x), qt) - dist(seat(y), qt))[0])); return q && g ? { q, g } : null;
    }, run: ({ q, g }) => {
      const again = W.qotiro.some(o => o.adopted && o.at === q.at); q.adopted = g.name; openThread('adopted', { g: g.id, house: q.house });
        say(`${again ? 'Another' : 'The'} Qotiro family at ${q.at} was taken into one of the houses of ${g.name}. ${pick(['Their children speak the Roduro tongue but still keep the Sun-Mothers\' days.', 'Within a generation only their names were Qotiro.', 'They kept their duelling customs, which caused some trouble.'])}`, 'bond'); leave('tie', `a Qotiro line adopted into ${g.name}`, g);
    } },
  { id: 'qotiroTrouble', kind: 'newcomers', chance: .03, gap: 60, find: () => W.qotiro.length >= 2 ? { g: pick(live()) } : null, run: ({ g }) => {
      const t = pick(townsOf(g)); say(`A Qotiro warrior killed a herdsman of ${g.name} in a quarrel at ${t.name} and fled. For a generation after, Qotiro were turned away at its gates.`,
        'newcomers', { place: t.name });
      leave('grudge', `${g.name} distrust the Qotiro since a killing at ${t.name} in ${W.y}`, g);
    } },
  // ---- Ṭaḍoro ----
  { id: 'tadoroArrive', kind: 'newcomers', chance: .1, find: () => W.y > 120 && W.tadoro.length < 4 ? {} : null, run: () => {
      const where = pick(W.towns.filter(t => !t.ruin && (t.neutral || t.id === (pick(live()) || {}).seat))) || pick(W.towns.filter(t => !t.ruin)); const who = person('Tadoro');
      W.tadoro.push({ who, at: where.name, y: W.y }); const first = W.tadoro.length === 1;
      say(first ? `A Ṭaḍoro wanderer, ${who}, came to ${where.name} with a satchel of written leaves and asked only for a roof in exchange for teaching.` : pick([`More Ṭaḍoro came, ${who} among them, and settled at ${where.name}.`, `${who}, a Ṭaḍoro healer and letter-writer, settled at ${where.name}.`, `A Ṭaḍoro family of copyists, led by ${who}, made their home at ${where.name}.`]), 'newcomers', { place: where.name });
      if (first) leave('first sight', `the first Ṭaḍoro, ${who}, came to ${where.name} in ${W.y}`, null); where.peoples.includes('Tadoro') || where.peoples.push('Tadoro');
    } },
  { id: 'school', kind: 'knowledge', chance: .12,
    find: () => W.tadoro.length && W.island.schools < 3 ? { t: pick(W.towns.filter(t => !t.ruin && !t.school && (t.neutral || live().some(g => g.seat === t.id)))) } : null, run: ({ t }) => {
      if (!t) return; t.school = W.y; W.island.schools++; const firstSchool = !W.island.records; if (firstSchool) W.island.recordsY = W.y; W.island.records = true;
      say(firstSchool ? `The Ṭaḍoro opened a school at ${t.name} and began writing down the old deeds of the houses. For the first time, a land claim could be proved, or forged.` : `${['',
        '', 'A second', 'A third', 'Another'][Math.min(4, W.island.schools)]} Ṭaḍoro school opened at ${t.name}.`, 'knowledge');
      if (firstSchool) leave('records', `written deeds kept at ${t.name} since ${W.y}`, null);
    } },
  { id: 'coin', kind: 'knowledge', chance: .08, find: () => W.island.records && !W.island.coin && W.tadoro.length >= 3 && W.y - W.island.recordsY >= 30 ? {} : null, run: () => {
      W.island.coin = true; say(`The Ṭaḍoro began striking a shared coin. Within a generation the markets of the island counted in it, and the Ṭaḍoro kept the exchange houses.`,
        'knowledge'); leave('coin', `the shared Ṭaḍoro coin, struck since ${W.y}`, null);
    } },
  { id: 'arbiter', kind: 'knowledge', chance: .08, gap: 25, find: () => { if (!W.tadoro.length) return null; const p = pairsNear(100, (a, b) => griev(a, b) + griev(b, a) >= 1)[0];
    return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      W.island.arbiters = true; const arb = person('Tadoro'); const kept = rnd() < .75;
      say(`${cap(a.name)} and ${b.name} brought their quarrel to the Ṭaḍoro arbiter ${arb}${kept ? ', and both kept the ruling' : `; ${a.name} would not keep the ruling`}.`, 'knowledge');
      if (kept) { R(a, b).griev = {}; settle(a, b); if (!W.done.firstArbiter) { W.done.firstArbiter = 1;
        leave('custom', `quarrels between the groups can be taken to a Ṭaḍoro arbiter, since ${W.y}`, null); } }
      else { addGriev(b, a, 1.5); leave('grudge', `${b.name} remember that ${a.name} defied the arbiter ${arb} in ${W.y}`, [a, b]); }
    } },
  { id: 'forgery', kind: 'fight', chance: .03, find: () => { if (!W.island.records) return null; const p = pairsNear(70)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const t = pick(townsOf(b).filter(t => t.id !== b.seat && !t.forged)) || seat(b); if (t.forged) return; t.forged = true; const caught = rnd() < .5;
      say(`${cap(a.name)} produced a deed claiming ${t.name}.${caught ? ' A Ṭaḍoro clerk showed it was forged.' : ` Many believed it, and ${b.name} could not prove otherwise.`}`, 'fight');
      addGriev(b, a, 2); leave('claim', `${a.name}'s ${caught ? 'forged' : 'disputed'} deed to ${t.name} (${W.y})`, [a, b]); if (!caught) openThread('forgery', { a: a.id, b: b.id, town: t.id });
    } },
  // ---- quarrels and fights (a small share) ----
  { id: 'boundary', kind: 'fight', chance: .05, gap: 30, find: () => { const p = pairsNear(55, (a, b) => a.people === 'Roduro' && b.people === 'Roduro' && W.y - (R(a,
    b).lastBrawl ?? -99) >= 60)[0]; if (p) R(p[0], p[1]).lastBrawl = W.y; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      say(`Herders of ${a.name} and ${b.name} came to blows over grazing on the hills between them.`, 'fight'); addGriev(a, b, 1); addGriev(b, a, 1);
    } },
  { id: 'feud', kind: 'fight', chance: .04, find: () => { const p = pairsNear(60, (a, b) => griev(a, b) + griev(b, a) >= 3)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const t = pick(townsOf(b)); const dead = person(b.people, houseOf(b));
      say(pick([`The quarrel between ${a.name} and ${b.name} turned to blood: ${dead} was killed at ${t.name}.`,
        `Men of ${a.name} ambushed ${dead} on the road to ${t.name} and left him dead.`,
        `At a feast in ${t.name}, an old insult was repeated, knives came out, and ${dead} of ${b.name} died.`]), 'fight', { place: t.name, short: 'the killing of ' + dead.split(' of ')[0] });
      addGriev(b, a, 2); leave('grudge', `${b.name} want blood for ${dead}, killed by ${a.name} in ${W.y}`, [a, b]); openThread('blood', { a: a.id, b: b.id, dead });
    } },
  { id: 'war', kind: 'fight', chance: .02, find: () => { const p = pairsNear(50, (a, b) => griev(a, b) >= 4 && townsOf(b).length >= 2)[0]; return p ? { a: p[0], b: p[1] } : null;
    }, run: ({ a, b }) => {
      const t = townsOf(b).filter(t => t.id !== b.seat).sort((x, y) => dist(x, seat(a)) - dist(y, seat(a)))[0]; if (!t) return;
      const won = a.pop >= b.pop || rnd() < .4;
      if (won) { t.holder = a.id; t.notes.push(`taken by ${a.name} from ${b.name} in ${W.y}`);
        say(`${cap(a.name)} marched on ${t.name} and took it from ${b.name}.`, 'fight', { place: t.name, short: 'the fighting of ' + W.y }); addGriev(b, a, 4); R(a, b).griev[a.id] = 0;
        leave('grudge', `${b.name} want ${t.name} back; ${a.name} took it in ${W.y}`, [a, b]); }
      else { say(`${cap(a.name)} marched on ${t.name} and were driven back by ${b.name}.`, 'fight', { place: t.name, short: 'the fighting of ' + W.y }); addGriev(a, b, 1);
        a.pop = Math.max(1, a.pop - 1); }
    } },
  { id: 'split', kind: 'fight', chance: .02, gap: 60, find: () => { if (live().length >= 7) return null; const g = pick(live().filter(g => townsOf(g).length >= 3 && g.pop >= 5));
    return g ? { g } : null; }, run: ({ g }) => {
      const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0]; if (!far) return;
      const leader = person(g.people, houseOf(g));
      const n = { id: 'g' + W.groups.length, people: g.people, pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: leader, house: g.house, houses: [g.house,
        takeHouse(g.people)], seat: far.id };
      W.done.splitN = (W.done.splitN || 0) + 1;
        n.name = named(g.people === 'Roduro' ? `the ${['Free Houses', 'Sworn Houses', 'New Hearths', 'Breakaway Kin'][(W.done.splitN - 1) % 4]} of ${far.name}` : `the ${['Lines',
        'Far Lines', 'New Lines'][(W.done.splitN - 1) % 3]} of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id;
      say(`When the leading seat of ${g.name} passed over ${leader}, he would not bow. He took ${far.name} and its families and founded ${n.name}.`, 'fight');
      addGriev(g, n, 3); addGriev(n, g, 2); openThread('split', { a: g.id, b: n.id, leader }); leave('grudge', `${g.name} call ${n.name} oath-breakers; the split came in ${W.y}`, [g, n]);
    } },
  // ---- more everyday history ----
  { id: 'greatHall', kind: 'place', chance: .04, gap: 30, find: () => { const g = pick(roduro().filter(g => g.wealth >= 3 && !seat(g).hall)); return g ? { g } : null; }, run: ({ g }) => {
      const t = seat(g); t.hall = W.y; g.wealth -= 1;
        say(`The Stone Tenders of ${g.name} spent a generation growing a great hall at ${t.name}; its roof-stone still carries the marks of every house that helped.`, 'place');
      t.notes.push(`its great hall was grown between ${W.y} and ${W.y + 25}`); leave('place', `the great hall of ${t.name}, grown from ${W.y}`, g);
    } },
  { id: 'fire', kind: 'loss', chance: .025, gap: 30, find: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder)); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); const cause = pick(['a smithy fire on a windy night', 'lightning in the thatch of the granary', 'a lamp knocked over at a wedding feast']);
      say(`Fire swept through ${t.name}: ${cause}. The granary was lost.`, 'loss', { place: t.name, short: `the fire of ${W.y}`, g: g ? g.id : null, cause });
        if (g) g.wealth = Math.max(0, g.wealth - 1); t.notes.push(`burned in ${W.y} (${cause})`);
    } },
  { id: 'omen', kind: 'memory', chance: .02, gap: 60, find: () => ({}), run: () => {
      W.done.omens = W.done.omens || []; const opts = ['the sun went dark at midday for the space of a held breath', 'a star with a tail hung over the mountains for a whole season',
        'the sea drew back from the shore and returned in a single wave'].filter(x => !W.done.omens.includes(x)); if (!opts.length) return; const what = pick(opts); W.done.omens.push(what);
      say(`In this year ${what}. Every people on the island read it differently, and the stories still disagree.`, 'memory');
        leave('saying', `"the year ${/sun/.test(what) ? 'the sun went dark' : /star/.test(what) ? 'of the tailed star' : 'the sea drew back'}" (${W.y}), still used to date things`, null);
    } },
  { id: 'holySpring', kind: 'custom', chance: .03, once: 'world', find: () => { const g = pick(live()); return g ? { g } : null; }, run: ({ g }) => {
      const t = pick(townsOf(g)); const c = `a spring near ${t.name} that people say heals fevers; the sick of every group may drink from it`;
      say(`A spring near ${t.name} became known for healing. ${cap(g.name)} let anyone drink from it, even those they were quarrelling with.`, 'custom'); t.notes.push(c); leave('holy', c, g);
    } },
  { id: 'villageMoves', kind: 'place', chance: .025, gap: 40, find: () => { const g = pick(live().filter(g => g.people === 'Horaro' && W.y - (g.movedY ?? -999) >= 100)); if (!g) return null;
    const from = pick(townsOf(g).filter(t => t.id !== g.seat)); if (from) g.movedY = W.y; const to = from && freeSites(['fishing', 'harbour', 'salt'], from, 30)[0];
    return from && to ? { g, from, to } : null; }, run: ({ g, from, to }) => {
      const n = found(to, g, `moved there from ${from.name} when the fish moved`); from.ruin = true; ruinCleanup(from, g, n); from.notes.push(`left in ${W.y} when the shoals moved`);
      say(`The shoals moved away from ${from.name}, so the boat families of ${g.name} took their pilings down and rebuilt at ${n.name}.`, 'place'); leave('ruin', `the old pilings of ${from.name}`, g);
    } },
  { id: 'wreckFind', kind: 'place', chance: .015, once: 'world', find: () => { const t = pick(W.towns.filter(t => !t.ruin && ['fishing', 'harbour'].includes(t.kind)));
    return t ? { t } : null; }, run: ({ t }) => {
      const what = pick(['a bronze bell with writing no one could read', 'a sealed chest of coins from no known land', 'the figurehead of a ship carved like a woman with a fish\'s tail']);
      say(`Divers off ${t.name} brought up ${what} from an old wreck. It is still kept at ${t.name}.`, 'place'); t.notes.push(`keeps ${what}, found in an old wreck in ${W.y}`);
        leave('object', `${what} at ${t.name}`, W.groups.find(g => g.id === t.holder));
    } },
  // ---- the light demigod thread ----
  { id: 'lawgiver', kind: 'memory', chance: 0, find: () => W.y > 60 && !W.done.lawgiver ? { g: pick(roduro()) } : null, run: ({ g }) => {
      W.done.lawgiver = 1; const who = g.founder;
        const deed = pick(['set down the first rules for sharing water', 'taught the houses to grow stone', 'ended the first blood feud with a marriage',
        'brought the people through the long famine']);
      W.figures.push({ who, group: g.name, truth: `a head of ${g.name} long ago who ${deed}`, y: W.y });
      say(`Among ${g.name}, the songs about ${who}, who ${deed}, had grown in the telling until ${who.split(' ')[0]} was honoured as more than a person, a protector of the houses.`, 'memory');
      leave('holy', `a holy day for ${who.split(' ')[0]}, honoured as a protector of ${g.name}`, g);
    } },
];
const cap = s => s.replace(/^./, c => c.toUpperCase());
const ruinCleanup = (t, g, to) => { const dest = to || (g && seat(g));
  for (const l of W.legacy) if (l.kind === 'object' && l.text.endsWith(' at ' + t.name) && dest) l.text = l.text.replace(' at ' + t.name, ` at ${dest.name} (brought from ${t.name})`);
  for (const gg of W.groups) { gg.ties = gg.ties.filter(x => !x.includes(t.name)); gg.customs = gg.customs.filter(x => !x.includes(t.name) || x.includes('shrine'));
  if (gg.horaro === t.id) gg.horaro = null; } for (const l of W.legacy) if (l.kind === 'tie' && l.text.includes(t.name)) l.kind = 'endedTie'; };
const addCustom = (g, c) => { if (g.customs.includes(c) || (/winter fast/.test(c) && g.customs.some(x => /winter fast/.test(x)))) return; g.customs.push(c); };
const coastal = g => townsOf(g).some(t => ['harbour', 'fishing', 'salt'].includes(t.kind));
const winter = g => coastal(g) ? 'A hard winter froze the harbours.' : pick(['Snow lay on the fields from autumn to late spring.', 'A winter came so hard that the rivers froze to the bottom.']);
const loss = g => g.people === 'Horaro' ? 'their old and half their boats to the ice' : 'their old and their herds';

// ---------- threads: events that leave an end open, picked up later ----------
const G = id => W.groups.find(g => g.id === id);
const alive2 = (...ids) => ids.every(id => G(id) && !G(id).gone);
const openT = (kind, f) => W.threads.filter(t => t.open && t.kind === kind && (!f || f(t)));
const close = t => { t.open = false; };
BANK.push(
  { id: 'debtCalled', kind: 'thread', chance: .25, gap: 10, find: () => { const t = shuffle(openT('debt', t => W.y - t.y >= 30 && alive2(t.debtor, t.lender)))[0]; return t ? { t } : null;
    }, run: ({ t }) => {
      const d = G(t.debtor), l = G(t.lender); close(t);
      if (d.wealth >= 2 && rnd() < .6) { d.wealth -= 1; R(d, l).trust += 1;
        for (const x of W.legacy) if (x.kind === 'debt' && x.who.includes(d.name) && x.who.includes(l.name)) x.kind = 'paidDebt';
        say(`${cap(l.name)} called in ${t.y < 0 ? 'the old grain debt that went back before anyone\'s memory' : `the grain debt from the winter of ${t.y}`}. ${cap(d.name)} paid it in full, and the two have trusted each other since.`, 'thread'); }
      else { addGriev(l, d, 2); say(`${cap(l.name)} called in ${t.y < 0 ? 'the old grain debt that went back before anyone\'s memory' : `the grain debt from the winter of ${t.y}`}. ${cap(d.name)} said it was a gift between neighbours and would not pay.`, 'thread'); leave('grudge', `${l.name} say ${d.name} never repaid the grain of ${t.y < 0 ? 'the old days' : t.y}`, [l, d]); }
    } },
  { id: 'adoptedHeir', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('adopted', t => W.y - t.y >= 35 && alive2(t.g)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const g = G(t.g); close(t); const who = person('Roduro', houseOf(g));
        const how = pick([`became the war-leader of ${g.name}`, `married into the eldest house of ${g.name}`, `was the first of Qotiro blood to sit on the council of ${g.name}`]);
      say(`${who}, grandchild of the Qotiro family taken into ${g.name} in ${t.y}, ${how}. Some of the old families grumbled.`, 'thread');
        leave('tie', `Qotiro blood in the leading houses of ${g.name}, through ${who}`, g);
    } },
  { id: 'shrineFate', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('shrine', t => W.y - t.y >= 20 && !T(t.town).ruin))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const town = T(t.town), holder = G(town.holder); close(t);
      const foe = holder && live().filter(o => o !== holder && griev(o, holder) >= 2)[0];
      if (foe && rnd() < .6) { addGriev(holder, foe, 4);
        say(`Men of ${foe.name} broke the shrine at ${town.name}, raised after ${t.why}. ${cap(holder.name)} have not forgiven it.`, 'thread', { place: town.name });
        leave('grudge', `${holder.name} will never forgive ${foe.name} for breaking the shrine at ${town.name}`, [holder, foe]); }
      else { say(`Pilgrims from all over the island began coming to the shrine at ${town.name}, raised after ${t.why}.`, 'thread');
        leave('holy', `the shrine at ${town.name}, a place of pilgrimage`, holder); }
    } },
  { id: 'forgeryExposed', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('forgery', t => W.y - t.y >= 20 && W.island.schools && alive2(t.a, t.b)))[0];
    return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const clerk = person('Tadoro');
      for (const l of W.legacy) if (l.kind === 'claim' && l.who.includes(a.name) && l.text.includes(T(t.town).name)) l.kind = 'exposed';
        say(`${clerk}, going through the old deeds, showed that the deed ${a.name} had produced for ${T(t.town).name} in ${t.y} was forged. ${cap(a.name)} were shamed before the island.`,
        'thread'); addGriev(b, a, 1); leave('saying', `"as honest as a ${a.name.replace(/^the /, '')} deed": not at all`, a);
    } },
  { id: 'bloodAnswered', kind: 'thread', chance: .3, gap: 5, find: () => { const t = shuffle(openT('blood', t => W.y - t.y >= 5 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const r = rnd();
      if (r < .4) { const dead = person(a.people, houseOf(a)); say(`${cap(b.name)} answered the killing of ${t.dead}: ${dead} of ${a.name} was found dead on the road.`, 'fight');
        addGriev(a, b, 2); openThread('blood', { a: b.id, b: a.id, dead, chain: (t.chain || 1) + 1 }); }
      else if (r < .75) { say(`${cap(a.name)} paid a blood-price for ${t.dead}, and ${b.name} accepted it.`, 'thread'); R(a, b).griev = {}; settle(a, b); }
      else { say(`The killing of ${t.dead} was set aside when a daughter of ${b.name} married a son of ${a.name}.`, 'thread'); R(a, b).griev = {}; R(a, b).ties.add('marriage'); settle(a, b); }
    } },
  { id: 'splitAfter', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('split', t => W.y - t.y >= 25 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .5) { R(a, b).griev = {}; R(a, b).ties.add('marriage');
        say(`The grandchildren of those who split in ${t.y} married across the line, and ${a.name} and ${b.name} called each other kin again.`, 'thread'); }
      else { addGriev(a, b, 2); addGriev(b, a, 2);
        say(`At the funeral of ${t.leader}, who had led ${b.name} away from ${a.name}, the two sides quarrelled over his grave and came to blows.`, 'thread'); }
    } },
  // new everyday events that open threads of their own
  { id: 'hostages', kind: 'bond', chance: .025, gap: 45, find: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0], b: p[1] } : null;
    }, run: ({ a, b }) => {
      const child = person(a.people, houseOf(a)); say(`To keep the peace, ${a.name} sent ${child}, a boy of their leading house, to be raised among ${b.name}.`, 'bond');
        openThread('hostage', { a: a.id, b: b.id, child });
    } },
  { id: 'hostageGrown', kind: 'thread', chance: .3, gap: 10, find: () => { const t = shuffle(openT('hostage', t => W.y - t.y >= 20 && alive2(t.a, t.b)))[0]; return t ? { t } : null;
    }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .65) { R(a, b).griev = {}; R(a, b).trust += 2; say(`${t.child}, raised among ${b.name}, came home to lead ${a.name}. While he lived, the two never quarrelled.`, 'thread'); }
      else { addGriev(a, b, 1); say(`${t.child}, raised among ${b.name}, came home a stranger. His own people never trusted him, and he died young.`, 'thread'); }
    } },
  { id: 'loan', kind: 'bond', chance: .03, gap: 30, find: () => { const p = pairsNear(70, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const what = pick(['the bronze bowl their founders drank from', 'the old boundary-rod of their council', 'a carved door from their first hall']);
      say(`${cap(a.name)} lent ${b.name} ${what} for a wedding.`, 'bond'); openThread('loan', { a: a.id, b: b.id, what });
    } },
  { id: 'loanBack', kind: 'thread', chance: .25, gap: 10, find: () => { const t = shuffle(openT('loan', t => W.y - t.y >= 15 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .5) { say(`${cap(b.name)} still had ${t.what} lent by ${a.name}. When it was asked for, they said it had been a gift.`, 'thread'); addGriev(a, b, 2);
        leave('claim', `${a.name} want back ${t.what}, lent to ${b.name} in ${t.y}`, [a, b]); }
      else say(`${cap(b.name)} returned ${t.what} to ${a.name}${R(a, b).noGift ? '' : ' with a gift of their own'}.`, 'thread');
    } },
);

// ---------- lesson stories: arcs that run across generations ----------
// each arc: start() binds it to the world (or null); steps run in order, each after a wait, and may branch.
// a finished arc becomes one of the stories every child on the island knows.
// ---------- the cast: named people who live, age and die across stories ----------
W.cast = [];
const WORDS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen',
  'nineteen']; const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const words = n => n < 20 ? WORDS[n] : TENS[Math.floor(n / 10)] + (n % 10 ? '-' + WORDS[n % 10] : '');
const houseLabel = h => /Line$/.test(h) ? `the ${h}` : `the ${h} House`;
const SEX = () => (rnd() < .5 ? 'm' : 'f');
const pr = p => p.sex === 'f' ? { he: 'she', his: 'her', him: 'her', He: 'She', His: 'Her' } : { he: 'he', his: 'his', him: 'him', He: 'He', His: 'His' };
const fullName = (given_, people, house) => people === 'Roduro' ? `${given_} of the ${house} House` : people === 'Horaro' ? `${given_} of the ${house}` : `${given_} ${house}`;
const age = p => W.y - p.born;
// a new person, or (sometimes) someone the island already knows from another story
function cast(g, minAge, maxAge, opts = {}) {
  if (!opts.fresh && g) {
    const old = shuffle(W.cast.filter(p => p.g === g.id && !p.died && !p.busy && age(p) >= minAge - 5 && age(p) <= maxAge + 15 && age(p) <= 80 && p.tag && (!opts.sex || p.sex === opts.sex)))[0];
    if (old && rnd() < .75)
    { old.busy = true; old.reused = true; return old; }
  }
  const people = opts.people || (g ? g.people : 'Roduro');
  // or a child or grandchild of someone from an earlier story
  let kin = null;
  if (!opts.fresh && g && !opts.house && rnd() < .7) { const born = W.y - maxAge;
    const anc = shuffle(W.cast.filter(p => p.people === people && p.g && p.inTale && !p.usedAnc && !W.extinct.has(p.house) && ((born - p.born >= 25 && born - p.born <= 40)
    || (born - p.born >= 50 && born - p.born <= 75)) && p.taleTitle && (p.died == null || p.died >= born - 1) && !(opts.st && opts.st.ancs && opts.st.ancs.has(p))))[0];
    if (anc) { anc.usedAnc = true; if (opts.st) (opts.st.ancs = opts.st.ancs || new Set()).add(anc);
    } if (anc) { kin = { anc, rel: born - anc.born >= 50 ? 'grand' : '', other: anc.g !== g.id }; if (!kin.other) opts.house = anc.house; } }
  const house = opts.house || (g ? houseOf(g) : pick(PEOPLE[people].houses));
  const p = { given: given(people), sex: opts.sex || SEX(), born: W.y - (minAge + Math.floor(rnd() * (maxAge - minAge + 1))), g: g ? g.id : null, people, house, busy: true };
  p.name = fullName(p.given, people, house); if (kin) { KIN = (typeof KIN === "number" ? KIN : 0) + 1; p.reused = true;
    p.kinNote = `${p.given} was ${kin.rel ? 'a grandchild' : (p.sex === 'f' ? 'a daughter' : 'a son')} of ${kin.anc.given} from the tale of ${kin.anc.taleTitle}${kin.other ? `, through a ${kin.rel ? 'daughter' : 'mother'} who married out of ${G(kin.anc.g).name}` : ''}.`; p.tag = null; p.kinTag = true; } W.cast.push(p); return p;
}
// how a person is named in a line: their name, plus what the island remembers them for (once per story)
var PENDING = [];
const sameAs = p => /^remembered in the tale of /.test(p.tag) ? `This was the same ${p.given} as in the tale of ${p.tag.replace('remembered in the tale of ',
  '')}.` : /^the /.test(p.tag) ? `This was ${p.given}, ${p.tag}.` : `This was the same ${p.given} ${p.tag}.`;
const who = (st, p) => { st.named = st.named || new Set(); if (p.reused && !st.named.has(p)) { const n = p.kinNote || (p.tag ? sameAs(p) : null); if (n) { PENDING.push(n);
  (st.links = st.links || []).push(n); } } st.named.add(p); return p.name; };
const tagFor = (p, t) => { if (!p.tag || p.kinTag) { p.tag = t; p.kinTag = false; } };
const die = p => { p.died = W.y; };
const freeCast = st => { for (const k in st) if (st[k] && st[k].given && st[k].busy) st[k].busy = false; };
const beat = (st, t) => { (st.beats = st.beats || []).push(t); };
const coast2 = g => coastal(g);

const ARCS = [
  // 1 ---------------------------------------------------------------
  { id: 'guest', title: st => `The Guest at ${st.at}`, lesson: st => st.handed ? 'justice for a guest is owed even against your own son' : 'a guest under your roof is sacred',
    start: () => { const p = pairsNear(90)[0]; return p && W.y > 15 ? { host: p[0].id, guest: p[1].id } : null; },
    steps: [
      st => { const h = G(st.host), g = G(st.guest); st.at = seat(h).name; st.head = cast(h, 40, 65); st.son = cast(h, 18, 28, { fresh: true, sex: 'm', house: st.head.house });
        st.v = cast(g, 20, 30, { fresh: true, sex: 'm' }); st.mother = cast(g, 45, 60, { fresh: true, sex: 'f', house: st.v.house });
        say(`${who(st, st.v)} came to ${st.at} to ask for the hand of a daughter of ${h.name}, and ${who(st, st.head)} welcomed him at his own table.`, 'arc');
        beat(st, pick([`${st.v.name} came to ${st.at} to ask for a bride, and ${st.head.name} sat him at his own table.`,
          `${st.head.name} invited ${st.v.name} of ${G(st.guest).name} to ${st.at} to talk of a marriage between their families, and gave him the seat beside his own.`])); return [0, 0]; },
      st => { const h = G(st.host), g = G(st.guest); die(st.v); addGriev(g, h, 5); tagFor(st.head, `whose son killed a guest at his table`);
        say(`On the third night of the feast, ${st.head.name}'s son ${st.son.name} quarrelled with ${st.v.name} over an old insult between their peoples and stabbed him under his father's roof. ${st.head.name} would not give his son up.`, 'arc');
        beat(st, `On the third night his son ${st.son.given} quarrelled with the guest over an old insult and stabbed him by the hearth, and ${st.head.given} would not give his son up.`);
          return [1, 3]; },
      st => { const h = G(st.host), g = G(st.guest); addCustom(g, `no one of ${g.name} will eat under a roof of ${h.name}`); for (const o of live()) if (o !== h) R(h, o).trust -= 1;
        say(`${who(st, st.mother)}, mother of the dead man, walked to ${st.at} alone and asked for her son's body. ${st.head.name} gave it to her and nothing else. ${cap(g.name)} swore never again to eat under a roof of ${h.name}, and other peoples grew slow to accept ${h.name}'s hospitality.`, 'arc');
        beat(st, pick([`The dead man's mother, ${st.mother.given}, walked to ${st.at} alone to carry the body home. She asked for nothing else, and was given nothing else. Her people swore never to eat under that roof again, and the rest of the island grew wary of it too.`, `The dead man's mother, ${st.mother.given}, came to ${st.at} on foot with a hand-cart to take her son home. She did not ask for the killer, and she was not offered him. After that, no one of her people would eat under a roof of ${G(st.host).name}, and other peoples began to find excuses not to either.`])); return [5, 15]; },
      st => { const h = G(st.host), g = G(st.guest); if (!alive2(st.host, st.guest)) return 'fail'; st.handed = rnd() < .45;
        if (st.handed) { die(st.son); R(g, h).griev = {}; settle(g, h);
          say(`When no one would trade with ${h.name} any more, the council overruled ${st.head.name} and gave ${st.son.name} to ${g.name}. He was drowned at the boundary. ${st.head.name} did not leave his house for a year.`, 'arc');
          beat(st, `Years later, with no one willing to trade with them, ${st.head.given}'s own council gave the son up. He was drowned at the boundary, and his father did not leave his house for a year.`); }
        else { h.pop = Math.max(1, h.pop - 1); die(st.son); st.d = pick(['the great hall burned with the feast-fire still in it', 'a fever went through the seat and took the young first']);
          say(`At ${st.at} ${st.d}. ${st.son.name} was among the dead. People all over the island said it was the price of the guest.`, 'arc');
          beat(st, `Then at ${st.at} ${st.d}, and ${st.son.given} died with the rest. Nobody on the island thought it was chance.`); }
        return [10, 30]; },
      st => { const h = G(st.host), g = G(st.guest); if (!alive2(st.host, st.guest)) return 'done'; die(st.head); st.amends = rnd() < .5; const heir = cast(h, 25, 40, { fresh: true });
        if (st.amends) { R(g, h).trust += 1; g.customs = g.customs.filter(c => !/will eat under a roof/.test(c));
          say(`After ${st.head.name} died, his grandchild ${heir.name} walked to the grave of ${st.mother.name} with salt and bread and stood there a whole day. ${cap(g.name)} let ${h.name} eat at their tables again, though they never seat them by the hearth.`, 'arc');
          beat(st, pick([`A grandchild of ${st.head.given} finally carried salt and bread to the mother's grave and stood there a whole day. ${cap(g.name)} let them eat at their tables again after that, but never by the hearth.`, `Two generations after the killing, a grandchild of ${st.head.given} walked to ${st.mother.given}'s grave with bread and salt and waited there from dawn to dark. After that ${g.name} would eat with ${G(st.host).name} again, though they never let them near the hearth.`])); }
        else { say(`${st.head.name} died unforgiven. ${cap(g.name)} sent no one to the burial.`, 'arc');
          beat(st, pick([`${st.head.given} died unforgiven, and no one from the dead guest's people came to bury him.`,
          `${st.head.given} died without being forgiven. The dead guest's people sent no one to his burial.`])); }
        return 'done'; },
    ] },
  // 2 ---------------------------------------------------------------
  { id: 'deepMine', title: st => `The Hollow under ${st.name}`, lesson: 'take only what the land gives',
    start: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine >= 40 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id)));
      return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const t = T(st.town), g = G(st.g); st.name = t.name; st.fore = cast(g, 45, 60); st.head = cast(g, 35, 60);
        st.dau = cast(g, 18, 25, { fresh: true, sex: 'f', house: st.fore.house }); st.son = cast(g, 20, 28, { fresh: true, sex: 'm' });
        say(`The vein at ${t.name} was thinning. The old foreman ${who(st, st.fore)} told ${g.name} to leave the mountain alone, but ${who(st, st.head)} ordered the galleries dug deeper.`, 'arc');
        beat(st, pick([`When the vein at ${st.name} began to thin, the old foreman ${st.fore.given} said the mountain had given enough. ${st.head.given}, who ruled ${g.name}, ordered them to dig deeper.`, `The ore at ${st.name} had been thinning for years. ${st.fore.given}, who had been foreman longer than most miners had been alive, told the council the mountain was done. ${st.head.given} told him to find more.`])); return [2, 6]; },
      st => { const t = T(st.town); if (t.ruin) return 'fail';
        say(`The miners at ${t.name} broke into a great cold hollow beneath the mountain. A wind came up out of it that smelled of nothing they knew. ${st.fore.name} would not go down again, and his daughter's husband ${st.son.name} took his place.`, 'arc');
        beat(st, `They broke into a hollow so big their lamps could not find its far wall, and a cold wind came up out of it. The foreman would not go down again, so his daughter's husband ${st.son.given} led the shifts in his place.`); return [0, 3]; },
      st => { const t = T(st.town), g = G(st.g); if (t.ruin || !g || g.gone) return 'fail'; st.collapse = rnd() < .55; die(st.son);
        if (st.collapse) { t.ruin = true; t.notes.push(`collapsed in ${W.y}; the dead were never brought up`); g.pop = Math.max(1, g.pop - 1); ruinCleanup(t, g);
          say(`The deep galleries of ${t.name} fell in during a shift. Forty miners were inside, ${st.son.name} among them, and none were brought up. ${st.dau.name} sat at the pit head for nine days.`, 'arc');
          beat(st, `One morning the deep galleries fell in with forty miners inside. ${st.son.given} was one of them. ${st.dau.given}, the foreman's daughter, sat at the pit head for nine days, and on the tenth her father led her home.`); }
        else { say(`Water came out of the hollow under ${t.name} and soured the river. Children downstream sickened, and ${st.son.name} died of the same sickness that winter.`, 'arc');
          beat(st, `Then water began to run out of the hollow, and it soured the river below. Children downstream sickened, and that winter ${st.son.given} died of it too.`); }
        return [1, 4]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail';
        addCustom(g, st.collapse ? `no one of ${g.name} digs below the marks the old foremen cut` : `the hollow under ${st.name} is walled up and never opened`);
        tagFor(st.fore, `who warned them not to dig at ${st.name}`);
        say(`${st.fore.name} cut a mark in the rock at the depth the old miners had stopped, and ${g.name} swore that no one would dig below it again. ${st.head.name} was not re-chosen at the next council.`, 'arc');
        beat(st, pick([`The old foreman cut a mark in the rock at the depth where the grandmothers had stopped, and the people swore never to dig below it. ${st.head.given} lost the seat at the next council.`, `Afterwards ${st.fore.given} went down to the depth where the first miners had stopped and cut a line in the rock with his own pick. The council swore no one would dig below it again, and chose someone else in ${st.head.given}'s place.`])); return [25, 45]; },
      st => { const g = G(st.g); die(st.fore); if (!g || g.gone) return 'done';
        say(`${st.dau.name}, an old woman now, took the young miners of ${g.name} to the mark each spring and told them about the hollow. The custom has outlived her.`, 'arc');
        beat(st, `For the rest of her life the foreman's daughter, ${st.dau.given}, took the young miners to her father's mark each spring and told them what was under it. The custom outlived her.`); return 'done'; },
    ] },
  // 3 ---------------------------------------------------------------
  { id: 'stranger', title: () => 'The Boat Turned Back', lesson: st => st.forgave ? 'mercy can outlast an old wrong' : 'a stranger turned away is an enemy made',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const p = pairsNear(100)[0];
      return p ? { a: p[0].id, b: p[1].id, people: W.tadoro.length && rnd() < .4 ? 'Tadoro' : 'Qotiro' } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.whoP = st.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'; st.at = pick(townsOf(a)).name; st.home = seat(b).name;
        st.lead = cast(null, 30, 45, { people: st.people, fresh: true }); st.ahead = cast(a, 40, 60);
        if (st.people === 'Qotiro') W.qotiro.push({ house: st.lead.house, how: 'refugees', at: st.home, y: W.y }); else W.tadoro.push({ who: st.lead.name, at: st.home, y: W.y });
        say(`A boat of starving ${st.whoP}, led by ${st.lead.name}, put in at ${st.at}. ${who(st, st.ahead)} of ${a.name} ordered them back to sea. A child died on the boat that night.`, 'arc');
        beat(st, `A boat of starving ${st.whoP}, led by ${st.lead.given}, put in at ${st.at}, and ${st.ahead.given} of ${a.name} sent them back to sea. That night ${st.lead.given}'s youngest child died on board.`); return [0, 0]; },
      st => { const b = G(st.b); st.bw = cast(b, 40, 60, { sex: 'f' }); tagFor(st.ahead, `who turned back the ${st.whoP} boat`); tagFor(st.bw, `who took in the ${st.whoP} boat`);
        say(`Two days later the boat came ashore at ${st.home}. ${who(st, st.bw)}, a widow of ${b.name}, gave the ${st.whoP} her dead husband's fields and fed them through the winter.`, 'arc');
        beat(st, pick([`Two days later the boat came ashore at ${st.home}, where a widow, ${st.bw.given}, gave them her dead husband's fields and fed them through the winter.`,
          `They came ashore at ${st.home} two days later. A widow there, ${st.bw.given}, who had no reason to help them, gave them her dead husband's fields and fed them until spring.`]));
          return [15, 30]; },
      st => { const b = G(st.b); if (!b || b.gone) return 'fail'; st.son = cast(null, 18, 25, { people: st.people, fresh: true, house: st.lead.house }); b.wealth += 1;
        say(`The ${st.whoP} at ${st.home} prospered. ${st.son.name}, son of ${st.lead.name}, ${st.people === 'Qotiro' ? `fought for ${b.name} whenever asked and asked nothing for it` : `taught the children of ${b.name} to read`}.`, 'arc');
        beat(st, `The ${st.whoP} prospered. ${st.lead.given}'s son ${st.son.given}, born on the island, ${st.people === 'Qotiro' ? `fought for ${b.name} whenever they asked` : `taught the children of ${b.name} to read`}, and asked nothing in return.`); return [10, 30]; },
      st => { const a = G(st.a); if (!a || a.gone) return 'fail'; st.forgave = rnd() < .4; a.pop = Math.max(1, a.pop - 1);
        if (st.forgave) { R(a, G(st.b)).trust += 1;
          say(`In a hungry year ${a.name} sent to the ${st.whoP} for help. Old ${st.lead.name} said no. His son ${st.son.name} sent grain anyway, saying the child on the boat would not have wanted another child to starve.`, 'arc');
          beat(st, `When ${a.name} went hungry, they had to ask the ${st.whoP} for help. Old ${st.lead.given} said no. His son sent the grain anyway, and said his dead sister would not have wanted another child to starve.`); }
        else { say(`In a hungry year ${a.name} sent to the ${st.whoP} families for help. ${st.lead.name}, now old, sent back the oar from the boat they had turned away, and nothing else.`, 'arc');
          beat(st, `When ${a.name} went hungry and asked the ${st.whoP} for help, old ${st.lead.given} sent back an oar from the boat they had turned away, and nothing else.`); }
        return [5, 20]; },
      st => { die(st.bw); die(st.lead); say(`When ${st.bw.name} died, the ${st.whoP} families of ${st.home} carried her to the grave themselves. They still tend it.`, 'arc');
        beat(st, pick([`When the widow ${st.bw.given} died, the ${st.whoP} carried her to the grave themselves, and they tend it still.`,
        `The widow ${st.bw.given} died among the ${st.whoP}, who buried her in the field she had given them.`])); return 'done'; },
    ] },
  // 4 ---------------------------------------------------------------
  { id: 'brothers', title: () => 'The Two Sons', lesson: st => st.mend || st.healedLate ? 'what pride divides, only patience mends' : 'what pride divides, it rarely mends',
    start: () => { if (live().length >= 7) return null; const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.e = cast(g, 28, 35, { fresh: true, sex: 'm', house: g.house }); st.y2 = cast(g, 24, 30, { fresh: true, sex: 'm', house: g.house });
        st.mo = cast(g, 50, 60, { fresh: true, sex: 'f', house: g.house });
        const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0];
        const n = { id: 'g' + W.groups.length, people: 'Roduro', pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: st.y2.name, house: g.house,
          houses: [g.house, takeHouse('Roduro')], seat: far.id };
        n.name = named(`the Younger House of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id; st.n = n.id; st.far = far.name;
        say(`When the old head of ${g.name} died, the council could not choose between his sons. ${st.e.name} kept ${seat(g).name}; ${st.y2.name} took ${far.name} and its families and founded ${n.name}. Their mother ${st.mo.name} went between them and was turned away by both.`, 'arc');
        beat(st, pick([`When their father died, ${st.e.given} and ${st.y2.given} each claimed his seat, and the council would not choose. ${st.y2.given} took ${far.name} and half the families. Their mother went between them for a year, and neither would listen to her.`, `Their father had never said which of his sons should follow him. When he died, ${st.e.given} said the seat was his as the elder, and ${st.y2.given} said the council had always loved him better. The council split down the middle. ${st.y2.given} left for ${far.name} with half the families, and their mother, ${st.mo.given}, spent the next year walking between her sons' houses, and neither would hear her out.`, `${st.e.given} was the elder and ${st.y2.given} the better liked, and when their father died the council could not choose between them. In the end ${st.y2.given} took ${far.name} and the families who backed him. Their mother ${st.mo.given} begged them both to share the seat, and both refused her.`]));
        addGriev(g, n, 2); addGriev(n, g, 2); return [3, 8]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; die(st.mo);
        say(`The brothers met at the boundary stones only once, to bury their mother. They stood on either side of the grave and did not speak.`, 'arc');
        beat(st, pick([`They met only once more, to bury her, and stood on either side of the grave without speaking.`,
          `The only time the brothers stood in the same place again was at her burial. They did not speak.`,
          `When ${st.mo.given} died, both sons came to bury her. Each brought his own mourners and stood with them on his own side of the grave.`])); return [10, 25]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; addGriev(g, n, 2); addGriev(n, g, 2); st.cousin = cast(n, 18, 24, { fresh: true, sex: 'm' }); die(st.cousin);
        say(`The brothers' sons quarrelled over their father's herds, and ${st.cousin.name}, a son of ${st.y2.name}, was killed at ${st.far}.`, 'arc');
        beat(st, pick([`Their sons fought over the herds, and one of ${st.y2.given}'s boys was killed.`,
          `A generation on, their sons fought over grazing, and one of ${st.y2.given}'s sons was killed in it.`,
          `The quarrel passed to their sons. It was over Mossback herds, in the end, and one of ${st.y2.given}'s boys died of a spear wound in the high pasture.`])); return [5, 20]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; st.came = rnd() < .5; die(st.e);
        if (st.came) { addGriev(g, n, -1.5); addGriev(n, g, -1.5);
          say(`${st.e.name}, dying, sent for his brother. ${st.y2.name} came and sat with him through the last night. Neither spoke of the herds.`, 'arc');
          beat(st, pick([`When ${st.e.given} lay dying he sent for his brother, and ${st.y2.given} came and sat with him through the last night.`,
          `When ${st.e.given} was dying, he sent for his brother for the first time in thirty years. ${st.y2.given} came, and stayed until the end.`])); }
        else { say(`${st.e.name}, dying, sent for his brother. ${st.y2.name} did not come.`, 'arc');
          beat(st, pick([`When ${st.e.given} lay dying he sent for his brother, and ${st.y2.given} did not come.`,
          `When ${st.e.given} was dying, he sent for his brother. ${st.y2.given} sent back word that he was busy with the harvest.`])); }
        return [20, 40]; },
      st => { const g = G(st.g), n = G(st.n); die(st.y2); if (!n || n.gone || !g || g.gone) return 'done'; st.mend = st.came ? rnd() < .65 : rnd() < .25;
        if (st.mend) { R(g, n).griev = {}; settle(g, n); for (const t of townsOf(n)) t.holder = g.id; n.gone = true;
          say(`The great-grandchildren of the two brothers married, and ${n.name} came back under the council of ${g.name}. ${cap(st.far)} has been part of ${g.name} ever since.`, 'arc');
          beat(st, pick([`It was their great-grandchildren who finally married, and the two halves became one people again.`,
          `Four generations after the split, a girl from one side married a boy from the other, and the two halves of the family agreed to sit on one council again.`])); }
        else { addGriev(g, n, 3); addGriev(n, g, 3);
          say(`A grandson of ${st.y2.name} killed a grandson of ${st.e.name} in a duel at the boundary stones, a few steps from their grandmother's grave.`, 'arc');
          leave('grudge', `${g.name} and ${n.name}, sprung from two brothers, are bitter enemies`, [g, n]);
          beat(st, pick([`Their grandsons fought a duel at the boundary stones, a few steps from the grandmother's grave, and one of them died there.`,
          `Their grandsons settled the old argument in a duel at the boundary stones. One of them died within sight of ${st.mo.given}'s grave.`])); }
        return 'done'; },
    ] },
  // 5 ---------------------------------------------------------------
  { id: 'oath', title: () => 'The Oath of the Stones', lesson: st => st.kept ? 'your word binds you, whatever it costs' : 'a broken word is never forgotten',
    start: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.stones = pick(townsOf(a)).name; st.ha = cast(a, 30, 45); st.hb = cast(b, 30, 45); R(a, b).ties.add('oath');
        say(`${who(st, st.ha)} of ${a.name} and ${who(st,
          st.hb)} of ${b.name}, friends since boyhood, cut their palms on the standing stones above ${st.stones} and swore that each people would answer the other's need.`, 'arc');
        beat(st, pick([`${st.ha.given} of ${a.name} and ${st.hb.given} of ${b.name} had been friends since they were boys. They cut their palms on the standing stones above ${st.stones} and swore that each people would answer the other's need.`, `${st.ha.given} of ${a.name} and ${st.hb.given} of ${b.name} grew up herding on the same hills. When both became heads of their peoples, they climbed to the standing stones above ${st.stones}, cut their palms, and swore that each people would come when the other called.`, `The oath was sworn by two men who had once been boys together: ${st.ha.given} of ${a.name} and ${st.hb.given} of ${b.name}. They pressed their cut palms to the standing stones above ${st.stones} and promised that their peoples would answer each other's need.`])); return [10, 25]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; const k = pick(['sea', 'harvest', 'march']); st.k = k;
        st.need = k === 'sea' ? `raiders came by sea against ${b.name}` : k === 'harvest' ? `a bad harvest left ${b.name} starving` : `${b.name}'s neighbours marched on them`;
        say(`${cap(st.need)}. ${st.hb.name} sent the cut palm's scar, drawn on bark, to ${st.ha.name}. The council of ${a.name} voted not to go.`, 'arc');
        beat(st, pick([`Years later ${st.need}. ${st.hb.given} sent ${st.ha.given} a scrap of bark with the scar drawn on it, and ${st.ha.given}'s own council voted not to go.`,
          `It was ${pick(['twelve', 'fifteen',
          'twenty'])} years before anyone called on it: ${st.need}. ${st.hb.given} sent a runner with one message, the shape of his scarred palm pressed in clay. ${st.ha.given}'s council met that night and voted to stay at home.`, `The call came years later, when ${st.need}. ${st.hb.given} sent no words, only his old knife, the one that had cut both their palms. ${st.ha.given}'s council said the oath had been a young man's promise and voted not to go.`])); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.kept = rnd() < .6;
        tagFor(st.ha, st.kept ? `who kept the oath of the stones` : `who broke the oath of the stones`);
        if (st.kept) { st.lost = cast(a, 18, 25, { fresh: true, house: st.ha.house, sex: 'm' }); die(st.lost); a.pop = Math.max(1, a.pop - 1); a.wealth = Math.max(0, a.wealth - 1); R(a, b).trust += 3;
          say(`${st.ha.name} went anyway, with only his own house behind him. ${st.k === 'harvest' ? `They emptied their own granaries into ${b.name}'s.` : `They held the line beside ${b.name}.`} His son ${st.lost.name} ${st.k === 'harvest' ? 'died of the hunger the next spring' : 'was killed in the fighting'}.`, 'arc');
          beat(st, pick([`${st.ha.given} went anyway, with only his own house behind him. ${st.k === 'harvest' ? 'They emptied their granaries into their friends\'' : 'They stood in the line beside their friends'}, and ${st.ha.given}'s son ${st.lost.given} ${st.k === 'harvest' ? 'died of hunger the next spring' : 'was killed'}.`, `${st.ha.given} went against his council and took only his own house. ${st.k === 'harvest' ? `They carried their own grain to ${b.name} and went hungry themselves, and ${st.ha.given}'s son ${st.lost.given} did not live to see the next harvest.` : `They fought beside ${b.name} for a season, and ${st.ha.given}'s son ${st.lost.given} was killed in the first battle.`}`])); }
        else { for (const o of live()) if (o !== a) R(a, o).trust -= 1; addGriev(b, a, 3);
          say(`${st.ha.name} did as his council said and stayed home. ${cap(b.name)} were left to face it alone.`, 'arc');
          beat(st, `${st.ha.given} did as his council said and stayed home, and ${b.name} faced it alone.`); }
        return [1, 10]; },
      st => { const a = G(st.a), b = G(st.b); die(st.hb); if (!alive2(st.a, st.b)) return 'done';
        if (st.kept) { addCustom(b, `${b.name} toast ${a.name} first at every feast, for the oath of the stones`);
          say(`When ${st.hb.name} died, he asked to be buried at the stones above ${st.stones}, on ${a.name}'s land, beside ${st.lost.name}.`, 'arc');
          beat(st, pick([`When ${st.hb.given} died, he asked to be buried at the stones beside ${st.lost.given}, and he was.`,
          `${st.hb.given} outlived the danger by many years. He asked to be buried beside ${st.lost.given}, under the stones where the oath was sworn.`])); }
        else { leave('saying', `"to swear like ${a.name.replace(/^the /, '')}": to make a promise you won't keep`, a);
          say(`${st.hb.name} died the next winter. Before he died he cut the scar on his palm open again, so that it would not heal the same.`, 'arc');
          beat(st, pick([`${st.hb.given} died the next winter. People say he cut the scar on his palm open again before the end, so it would not heal as it had been.`,
          `${st.hb.given} died the next winter. He left word that he was not to be buried near the stones.`,
          `${st.hb.given} lived only one more year. His people say he never spoke ${st.ha.given}'s name again, even when he was dying.`])); }
        return [10, 30]; },
      st => { die(st.ha); const a = G(st.a); if (!a || a.gone) return 'done';
        say(st.kept ? `${st.ha.name} died old. Both peoples sent mourners, and his grave faces the stones.` : `${st.ha.name} died old and was buried quietly. No one from the other side of the oath came.`, 'arc'); beat(st, st.kept ? pick([`${st.ha.given} lived to be old, and both peoples came to his funeral.`, `When ${st.ha.given} died, the mourners from ${G(st.b).name} outnumbered his own.`]) : pick([`${st.ha.given} lived to be old, and no one from across the stones came to his funeral.`, `${st.ha.given} lived a long time after that, and was never again invited to a feast across the stones.`])); return 'done'; },
    ] },
  // 6 ---------------------------------------------------------------
  { id: 'famine', title: () => 'The Shut Granaries', lesson: st => st.sent ? 'mercy outlives anger' : 'no one survives alone',
    start: () => live().length >= 3 && W.y > 30 ? {} : null,
    steps: [
      st => { const gs = live().slice().sort((x, y) => y.wealth - x.wealth); st.hoard = gs[0].id; st.share = gs.slice(1).sort(() => rnd() - .5)[0].id;
        for (const g of live()) g.pop = Math.max(1, g.pop - 1); st.y0 = W.y; st.hh = cast(G(st.hoard), 40, 60); st.sh = cast(G(st.share), 35, 55, { sex: 'f' });
        say(`Three harvests failed in a row. ${who(st, st.hh)} of ${G(st.hoard).name} shut their granaries and set guards on them. ${who(st,
          st.sh)} of ${G(st.share).name}, who had less, opened hers to anyone who came.`, 'arc');
        beat(st, pick([`In the third year of the famine, ${st.hh.given} of ${G(st.hoard).name} set guards on his granaries. ${st.sh.given} of ${G(st.share).name}, who had less, opened hers to anyone who came.`, `When the harvest failed for the third year running, ${G(st.hoard).name} had the fullest granaries on the island, and their head, ${st.hh.given}, put guards on them. ${st.sh.given} of ${G(st.share).name} had far less, and she gave it away.`])); for (const o of live()) if (o.id !== st.hoard) addGriev(o, G(st.hoard), 1.5); return [0, 1]; },
      st => { st.child = cast(G(st.share), 8, 11, { fresh: true }); st.lostc = cast(G(st.share), 3, 6, { fresh: true, house: st.sh.house }); die(st.lostc);
        tagFor(st.sh, `who opened her granaries in the famine of ${st.y0}`); tagFor(st.hh, `who shut his granaries in the famine of ${st.y0}`);
        say(`At the gate of ${G(st.hoard).name}'s granary, a hungry child, ${st.child.name}, was turned away by the guards. ${st.sh.name} took the child in. Her own youngest, ${st.lostc.name}, died before the spring.`, 'arc');
        beat(st, pick([`A child called ${st.child.given} was turned away from ${st.hh.given}'s gate and walked to ${st.sh.given}'s. She took him in, and that spring her own youngest died of the hunger.`, `The guards at ${st.hh.given}'s granary turned away a boy of eight called ${st.child.given}. He walked two days to ${st.sh.given}'s door, and she fed him from what her own children would have eaten. Her youngest died that spring.`])); return [25, 45]; },
      st => { const h = G(st.hoard); die(st.hh); die(st.sh); if (!h || h.gone) return 'fail'; h.pop = Math.max(1, h.pop - 1);
        say(`A winter came that broke ${h.name}'s stores. They sent to their neighbours for grain, and were answered: remember the famine of ${st.y0}.`, 'arc');
        beat(st, `A generation later a winter broke ${h.name}'s stores, and when they asked for help, their neighbours said only: remember the famine of ${st.y0}. That winter ${h.name} lost more of their people than they had saved by locking the granaries.`); return [0, 1]; },
      st => { const h = G(st.hoard), s = G(st.share); if (!h || h.gone || !s || s.gone) return 'done'; st.sent = rnd() < .5;
        if (st.sent) { R(h, s).trust += 1;
          say(`${st.child.name}, the child turned from ${h.name}'s gate, now sat on the council of ${s.name}. He sent grain to ${h.name} and asked only that they remember who had sent it.`,
          'arc'); beat(st, `The child who had been turned from their gate, ${st.child.given}, now sat on ${s.name}'s council. He sent them grain, and asked only that they remember who sent it.`); }
        else { say(`${st.child.name}, the child turned away from ${h.name}'s gate, spoke against sending them anything, and the council agreed.`, 'arc');
          beat(st, `The child who had been turned from their gate, ${st.child.given}, was grown and on ${s.name}'s council by then, and he spoke against sending anything.`);
          addGriev(h, s, 2); leave('grudge', `${h.name} remember that ${s.name} sent nothing in their hungry winter`, [h, s]); }
        addCustom(s, `on the sharing day ${s.name} feed anyone who comes to their door, in memory of ${st.sh.given}`); return 'done'; },
    ] },
  // 7 ---------------------------------------------------------------
  { id: 'lie', title: () => 'The Smoked Deed', lesson: st => st.told ? 'the truth is owed even by a daughter' : 'a written lie poisons every page after it',
    start: () => { if (!W.island.records) return null; const p = pairsNear(70, (a, b) => townsOf(b).filter(t => t.id !== b.seat && !t.forged).length)[0];
      return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); const t = townsOf(b).filter(t => t.id !== b.seat && !t.forged)[0]; t.forged = true; st.town = t.id; st.name = t.name;
        st.sc = cast(a, 30, 40, { sex: 'm' }); st.we = cast(b, 55, 70, { sex: 'f' }); t.holder = a.id;
        say(`${who(st, st.sc)}, a scribe of ${a.name}, wrote a deed giving ${t.name} to his people and aged it over smoke. The arbiters accepted it. ${who(st,
          st.we)}, whose family had farmed at ${t.name} for nine generations, was made to leave her house.`, 'arc'); addGriev(b, a, 3);
        beat(st, `${st.sc.given}, a scribe of ${a.name}, forged a deed to ${t.name} and aged it over smoke until the arbiters believed it. ${st.we.given}, whose family had farmed there for nine generations, had to leave her house.`); return [2, 8]; },
      st => { die(st.we); say(`${st.we.name} died at her daughter's house in ${seat(G(st.b)).name}. Her last words were the names of her fields at ${st.name}.`, 'arc');
        beat(st, `She died in her daughter's house a few years later, saying the names of her fields.`); return [15, 30]; },
      st => { const a = G(st.a); if (!a || a.gone) return 'fail'; st.sd = cast(a, 18, 25, { fresh: true, sex: 'f', house: st.sc.house }); tagFor(st.sc, `who forged the deed to ${st.name}`);
        say(`${st.sc.name} grew rich. His daughter ${st.sd.name} went to study with the Ṭaḍoro and became the best copyist of her generation.`, 'arc');
          beat(st, `${st.sc.given} grew rich, and sent his daughter ${st.sd.given} to study with the Ṭaḍoro. She became the best copyist on the island.`); return [5, 15]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.told = rnd() < .5; const t = T(st.town);
        if (st.told) { if (t.holder === a.id) t.holder = b.id; R(a, b).griev = {}; settle(a, b);
          say(`Copying the old deeds, ${st.sd.name} found her father's forgery: the deed named a house that did not exist when it was supposedly written. She took it to the arbiters herself. ${cap(st.name)} went back to ${b.name}, and ${st.sc.name} never spoke to her again.`, 'arc');
          beat(st, `Copying the old deeds, ${st.sd.given} found her father's mistake: the deed named a house that had not yet existed. She took it to the arbiters herself. The town went back, and her father never spoke to her again.`); }
        else { addGriev(b, a, 2); say(`Copying the old deeds, ${st.sd.name} found her father's forgery, burned her copy, and said nothing. Twenty years later a Ṭaḍoro clerk found it anyway, and her own name was on the copy that had covered it.`, 'arc');
          beat(st, `Copying the old deeds, ${st.sd.given} found what her father had done, and she burned her copy and said nothing. Twenty years later a Ṭaḍoro clerk found the forgery anyway, and the copy that had hidden it was signed in ${st.sd.given}'s hand.`); leave('grudge', `${b.name} want ${st.name} back, taken by a forged deed`, [a, b]); }
        W.island.witnesses = true; leave('custom', `since the forged deed to ${st.name}, every deed on the island must be witnessed by three houses`, null); return 'done'; },
    ] },
  // 8 ---------------------------------------------------------------
  { id: 'founder', title: st => `${st.f.given} the Protector`, lesson: 'the great are remembered greater than they were',
    start: () => W.y < 80 && roduro().length ? { g: pick(roduro()).id } : null,
    steps: [
      st => { const g = G(st.g); st.f = cast(g, 35, 45, { fresh: true });
        st.deed = pick(['taught the houses to grow stone from living rock', 'set down the first rules for sharing water', 'led the people through the long famine']);
        say(`${st.f.name}, head of ${g.name}, ${st.deed}.`, 'arc'); beat(st, `${st.f.name} ${st.deed}.`); return [10, 20]; },
      st => { const g = G(st.g); st.flaw = pick([`had a nephew who questioned the council drowned`, `drove a rival house out into the winter`,
        `could not forgive a daughter who married a Horaro boatman, and never spoke to her again`]);
        say(`${st.f.name} also ${st.flaw}.`, 'arc'); beat(st, `${pr(st.f).He} also ${st.flaw}, though the songs leave that out.`); return [5, 20]; },
      st => { die(st.f); say(`${st.f.name} died, and ${G(st.g).name} mourned for a full season.`, 'arc'); return [50, 90]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail';
        say(`The songs about ${st.f.name} had grown in the telling. Deeds done by others were now told as ${pr(st.f).his}, and the cruelties were forgotten.`, 'arc');
        beat(st, `Over the generations the songs gave ${st.f.given} other people's deeds and forgot the cruelties.`); return [30, 60]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; W.figures.push({ who: st.f.name, group: g.name, truth: `a head of ${g.name} who ${st.deed}, and who also ${st.flaw}`, y: W.y });
        say(`${cap(g.name)} began keeping a holy day for ${st.f.given}, now called a protector of the houses.`, 'arc');
          leave('holy', `a holy day for ${st.f.given}, honoured as a protector of ${g.name}`, g);
          beat(st, `Now ${g.name} keep a holy day for ${pr(st.f).him} and call ${pr(st.f).him} more than a person.`); return 'done'; },
    ] },
  // 9 ---------------------------------------------------------------
  { id: 'boast', title: st => `The Warning at ${st.at}`, lesson: st => st.forgiven ? 'it is never too late to ask pardon' : 'the world humbles those who forget their place in it',
    start: () => { const g = pick(live().filter(g => g.wealth >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.at = seat(g).name; st.bo = cast(g, 35, 50); st.el = cast(g, 65, 80, { fresh: true });
        st.what = g.people === 'Horaro' ? pick(['fished on the day of the drowned, which their mothers had kept holy',
          'took the boats out past the reef the elders called forbidden']) : pick(['grew their hall higher than the hall of the founders, against the old rule',
          'cut the sacred grove above the town for timber']);
        say(`${who(st, st.bo)}, head of ${g.name}, ${st.what}. The eldest of the people, ${st.el.name}, ${/fish|boats/.test(st.what) ? 'begged them from the jetty not to go' : 'stood in front of the workers and was carried aside'}.`, 'arc');
        st.sea = /fish|boats/.test(st.what);
          beat(st, `${st.bo.given}, head of ${g.name} in its richest years, ${st.what}. The oldest woman in ${st.at}, ${st.el.given}, ${st.sea ? 'stood on the jetty and begged them not to go, until they rowed past her' : pick(['stood in the workers\' way until they carried her aside', 'sat down on the first stone they meant to move and had to be lifted off it'])}.`); return [0, 1]; },
      st => { say(`${st.el.name} left ${st.at} and went to live in a hut on the hill, saying she would not be there when it came.`, 'arc');
        beat(st, pick([`She left the town and went to live in a hut on the hill, saying she did not want to be there when it came.`,
        `${st.el.given} packed what she owned onto a handcart and moved to a shepherd's hut above the town. She told anyone who asked that she would not watch it happen.`,
        `That same week ${st.el.given} left ${st.at} for a hut on the hill. Her grandchildren brought her food and begged her to come home, and she would not.`])); return [1, 8]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail';
        st.fall = g.people === 'Horaro' ? 'a storm smashed every boat in the harbour' : pick(['the new hall burned to its footings', 'the river took the lower town']);
        st.ch = cast(g, 10, 16, { fresh: true, house: st.bo.house }); die(st.ch); g.pop = Math.max(1, g.pop - 1); g.wealth = Math.max(0, g.wealth - 1);
        tagFor(st.bo, `whose pride brought ruin on ${st.at}`);
        say(`At ${st.at} ${st.fall}. ${st.bo.name}'s child ${st.ch.name} was among the dead.`, 'arc');
          beat(st, pick([`Within a few years ${st.fall}, and ${st.bo.given}'s own child was among the dead.`, `It took ${pick(['three', 'four',
          'five'])} years. Then ${st.fall}, and ${st.bo.given} lost a child to it.`,
          `The disaster, when it came, was not a large one by the island's standards: ${st.fall}. But ${st.bo.given}'s child was among the dead.`])); return [0, 1]; },
      st => { const g = G(st.g); st.forgiven = rnd() < .6; die(st.el);
        say(st.forgiven ? `${st.bo.name} climbed to ${st.el.name}'s hut and sat outside it for three days. On the fourth she let him in, and the next spring she came down to the town again. She died there that winter.` : `${st.bo.name} climbed to ${st.el.name}'s hut, but she had died the week before.`, 'arc');
        beat(st, st.forgiven ? pick([`${st.bo.given} climbed the hill and sat outside the old woman's hut for three days before she let him in. She came back down to the town that spring, and died there.`, `${st.bo.given} went up the hill with nothing in his hands and asked ${st.el.given} what he should do. She told him, and he did it. She came home that spring and died in her own bed.`]) : pick([`${st.bo.given} climbed the hill to ask the old woman's pardon, but she had died the week before.`, `${st.bo.given} went up to the hut at last to ask her pardon. He found it empty; she had been buried a week before, and nobody had thought to tell him.`]));
        if (g && !g.gone) addCustom(g, `${g.name} never ${st.what.replace(/, against the old rule|, which their mothers had kept holy| the elders called forbidden/g, '').replace(/^grew/,
          'grow').replace(/^fished/, 'fish').replace(/^took/, 'take')} again`); return 'done'; },
    ] },
  // 10 ---------------------------------------------------------------
  { id: 'vengeance', title: () => 'The Ford of the Last Men', lesson: 'vengeance has no end but the grave',
    start: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 2)[0]; if (!p) return null; const [a, b] = p;
      const ha = pick((a.houses || []).filter(h => !W.extinct.has(h) && h !== a.house)), hb = pick((b.houses || []).filter(h => !W.extinct.has(h) && h !== b.house && h !== ha));
      return ha && hb ? { a: a.id, b: b.id, ha, hb } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.y0 = W.y; st.first = cast(a, 20, 30, { fresh: true, house: st.ha, sex: 'm' }); die(st.first);
        st.mo = cast(a, 40, 50, { fresh: true, house: st.ha, sex: 'f' });
        say(`${st.first.name} of ${a.name} was killed in a quarrel by men of ${houseLabel(st.hb)} of ${b.name}. His mother ${st.mo.name} made his brothers swear they would have blood.`, 'arc');
        beat(st, pick([`It began when ${st.first.given} of ${houseLabel(st.ha)} was killed in a quarrel by men of ${houseLabel(st.hb)}, and his mother made his brothers swear to have blood.`, `Nobody remembers what the first quarrel was about. They remember that ${st.first.given} of ${houseLabel(st.ha)} died of it, and that his mother, ${st.mo.given}, made her other sons swear over his body to kill a man of ${houseLabel(st.hb)} for him.`])); return [5, 15]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; addGriev(G(st.a), G(st.b), 2); addGriev(G(st.b), G(st.a), 2);
        say(`${cap(houseLabel(st.ha))} killed two men of ${houseLabel(st.hb)} on the road. ${cap(houseLabel(st.hb))} burned a farm of ${houseLabel(st.ha)} with the family inside. ${st.mo.name} lost two more sons that year.`, 'arc');
        beat(st, pick([`The brothers killed two men of ${houseLabel(st.hb)} on the road. ${cap(houseLabel(st.hb))} burned a farm in return with the family inside, and ${st.mo.given} lost two more sons that year.`, `They kept the oath. Then ${houseLabel(st.hb)} answered, and the answering went back and forth for years: an ambush, a burned barn, a man found in the river. ${st.mo.given} buried two more sons.`])); return [20, 35]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; die(st.mo); st.c1 = cast(G(st.a), 16, 20, { fresh: true, house: st.ha, sex: 'm' });
        st.c2 = cast(G(st.b), 16, 20, { fresh: true, house: st.hb, sex: 'm' });
        say(`${st.mo.name} died having buried four sons. Her grandson ${st.c1.name} and ${st.c2.name} of ${houseLabel(st.hb)} had played together as boys at the market, before their families noticed.`, 'arc');
        beat(st, pick([`${st.mo.given} died having buried four sons. Her grandson ${st.c1.given} had played at the market as a boy with ${st.c2.given} of ${houseLabel(st.hb)}, before anyone noticed.`, `${st.mo.given} outlived four of her sons. Her grandson ${st.c1.given} grew up in the middle of the feud, and as a small boy he had once spent a whole market day playing with ${st.c2.given} of ${houseLabel(st.hb)} before their families saw and pulled them apart.`])); return [10, 25]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; const a = G(st.a), b = G(st.b); st.span = W.y - st.y0; W.extinct.add(st.ha); W.extinct.add(st.hb); die(st.c1); die(st.c2);
        say(`By the time ${st.c1.name} and ${st.c2.name} were the last men of their houses, neither could say how the feud had started. They met at a ford and killed each other. Both houses died out, and their cousins swore the feud ended there.`, 'arc');
        beat(st, pick([`${st.span >= 70 ? 'Three generations' : cap(words(st.span)) + ' years'} on, ${st.c1.given} and ${st.c2.given} were the last men of their houses. They met at a ford and killed each other there, and neither house exists any more.`, `By the time ${st.c1.given} and ${st.c2.given} were grown, they were the last men left in either house. They met at the ford below the market town, the two boys who had once played together, and each killed the other. Neither house exists any more.`]));
        addCustom(a, `a blood feud in ${a.name} must be taken to the council before any blow is struck`); addCustom(b, `the elders of ${b.name} may forbid a blood feud`); return 'done'; },
    ] },
];

ARCS.push(
  // 11 ---------------------------------------------------------------
  { id: 'healer', title: () => "The Healer's Field", lesson: st => st.paid ? 'what is owed to those who save you is owed for ever' : 'ingratitude is a debt that comes due',
    start: () => { if (!W.tadoro.length) return null; const g = pick(roduro()); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.heir = cast(g, 14, 20, { fresh: true, sex: 'm', house: g.house }); st.he = cast(null, 30, 45, { people: 'Tadoro', sex: rnd() < .6 ? 'f' : 'm' });
        st.ill = pick(['a wound gone bad', 'a fever no one else could break', 'a fall from the quarry face']); st.mo = cast(g, 40, 50, { fresh: true, sex: 'f', house: g.house });
        say(`${st.heir.name}, heir of ${g.name}, lay dying of ${st.ill}. His mother ${st.mo.name} sent for the Ṭaḍoro healer ${who(st,
          st.he)}, whom the council had refused to let inside the walls.`, 'arc');
        beat(st, `${st.heir.given}, heir of ${g.name}, lay dying of ${st.ill}. His mother sent for the Ṭaḍoro healer ${st.he.given}, though the council had never let ${pr(st.he).him} inside the walls.`); return [0, 0]; },
      st => { const g = G(st.g); tagFor(st.he, `who saved the heir of ${g.name}`);
        say(`${st.he.name} sat with ${st.heir.name} nine nights and brought him back. The council promised ${pr(st.he).him} a house and a field at ${seat(g).name} for as long as ${pr(st.he).his} line lasted.`, 'arc');
        beat(st, pick([`${pr(st.he).He} sat nine nights by the bed and brought the boy back. The council promised ${pr(st.he).him} a house and a field for as long as ${pr(st.he).his} line lasted.`, `For nine nights ${st.he.given} hardly slept, and on the tenth morning the boy asked for water. The council, ashamed of having kept ${pr(st.he).him} out, promised ${pr(st.he).him} a house and a field for as long as ${pr(st.he).his} family lasted.`])); return [5, 15]; },
      st => { say(`${st.he.name} stayed at ${seat(G(st.g)).name}, taught the midwives what ${pr(st.he).he} knew, and was buried there among the houses.`, 'arc'); die(st.he);
        beat(st, `${pr(st.he).He} stayed, taught the midwives what ${pr(st.he).he} knew, and was buried among the houses.`); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.paid = rnd() < .55; st.gd = cast(null, 20, 30, { people: 'Tadoro', fresh: true, sex: 'f', house: st.he.house });
        tagFor(st.heir, st.paid ? `who kept his promise to the healer` : `who took back the healer's field`);
        if (st.paid) { addCustom(g, `a seat at the council of ${g.name} is kept for the line of the healer ${st.he.given}`);
          say(`When ${st.heir.name} became head of ${g.name}, the healer's granddaughter ${st.gd.name} asked if the promise still held. He gave her a seat on his council.`, 'arc');
          beat(st, `When ${st.heir.given} ruled, the healer's granddaughter ${st.gd.given} came to ask if the promise still held. He gave her a seat on his council, and her line has kept it.`); return 'done'; }
        g.wealth = Math.max(0, g.wealth - 1);
          say(`${st.heir.name}, now head of ${g.name}, took back the healer's field to give to a cousin. ${st.gd.name} and her family left, and the Ṭaḍoro stopped coming to ${seat(g).name}.`, 'arc'); beat(st, `When ${st.heir.given} ruled, he took the healer's field back to give to a cousin. Her granddaughter left, and the Ṭaḍoro stopped coming.`); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'done'; g.pop = Math.max(1, g.pop - 1); die(st.heir); st.wife = cast(g, 40, 55, { fresh: true, sex: 'f' });
        say(`A sickness came to ${seat(g).name}, and there was no healer left who knew it. ${st.heir.name}'s wife died of it, and he sent to the Ṭaḍoro for help too late. He died the same year.`, 'arc'); leave('saying', `"a ${g.name.replace(/^the /, '')} promise": one kept only while the sickness lasts`, g);
        beat(st, `Years later a sickness came that no one left in the town knew how to treat. ${st.heir.given}'s wife died of it, and he sent to the Ṭaḍoro for help too late.`); return 'done'; },
    ] },
  // 12 ---------------------------------------------------------------
  { id: 'lovers', title: st => st.ending === 'drowned' ? 'The Winter Crossing' : st.ending === 'exile' ? 'The Hut on the Shore' : `The Child of ${st.two ? 'Two Tongues' : 'Both Houses'}`,
    lesson: st => st.ending === 'bridge' ? 'love that is forbidden finds another way' : st.ending === 'exile' ? 'to choose love can cost everything else' : 'those who forbid love reap grief',
    start: () => { const p = pairsNear(90, (a, b) => a.people !== b.people || griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.two = a.people !== b.people; st.him = cast(a, 18, 24, { fresh: true, sex: 'm' }); st.her = cast(b, 17, 22, { fresh: true, sex: 'f' });
        st.place = (pick(W.towns.filter(t => !t.ruin && (t.neutral || t.holder === a.id || t.holder === b.id))) || seat(a)).name;
        say(`${st.him.name} of ${a.name} and ${st.her.name} of ${b.name} met at the midsummer fair at ${st.place}. By the autumn they wished to marry.`, 'arc');
        beat(st, `${st.him.given} of ${a.name} and ${st.her.given} of ${b.name} met at the midsummer fair at ${st.place}, and by autumn they meant to marry.`); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.fa = cast(b, 45, 60, { fresh: true, sex: 'm', house: st.her.house });
        say(`Both families forbade it. ${st.her.name}'s father ${st.fa.name} locked her in for the winter, and ${st.him.name} was sent to the high pastures.`, 'arc');
        beat(st, `Both families forbade it. ${st.her.given}'s father ${st.fa.given} kept her indoors all winter, and ${st.him.given} was sent away to the high pastures.`); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.ending = pick(['drowned', 'exile', 'bridge']);
        if (st.ending === 'drowned') { die(st.him); die(st.her); addGriev(a, b, 1.5); addGriev(b, a, 1.5);
          say(`On the longest night ${st.him.name} and ${st.her.name} tried to cross the water to run away together. The ice broke under them. They were found in the spring, still holding hands.`, 'arc');
          beat(st, `On the longest night they tried to cross the frozen water together to run away. The ice broke, and they were found in the spring, still holding hands.`); return [1, 3]; }
        if (st.ending === 'exile') { say(`${st.him.name} and ${st.her.name} ran away together, and both their peoples cast them out. They built a hut on the shore between the two lands. Years later ${st.fa.name} sent word that his daughter could come home if she came alone. She did not answer.`, 'arc'); beat(st, `They ran away together, and both their peoples cast them out. They built a hut on the shore between the two lands. Years later ${st.fa.given} sent word that his daughter could come home, if she came alone. She never answered him.`); return [20, 40]; }
        say(`${st.him.name} and ${st.her.name} ran away together. Their families cursed them, and in time the curses wore out.`, 'arc');
          beat(st, `They ran away together. Their families cursed them, and in time the curses wore out.`); return [20, 30]; },
      st => { const a = G(st.a), b = G(st.b);
        if (st.ending === 'drowned') { die(st.fa);
          say(`${st.fa.name} never forgave himself. He paid for a bridge where the lovers had drowned and walked across it every day until he died.`, 'arc');
          beat(st, `Her father paid for a bridge at the place where they drowned, and walked across it every day until he died.`); return 'done'; }
        if (st.ending === 'exile') { die(st.him); die(st.her);
          say(`${st.him.name} and ${st.her.name} grew old in the hut on the shore. Neither family came to bury them; fishermen did it.`, 'arc');
          beat(st, `They grew old there. Neither family came when they died, and the fishermen buried them.`); return 'done'; }
        if (!alive2(st.a, st.b)) return 'done'; st.child = cast(a, 20, 28, { fresh: true, house: st.him.house }); R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2;
        say(`${st.child.name}, the child of ${st.him.name} and ${st.her.name}, grew up ${st.two ? 'speaking both tongues' : 'belonging to both houses'}. When ${a.name} and ${b.name} next quarrelled, it was ${st.child.name} who carried words between them, and the quarrel ended.`, 'arc');
        beat(st, `Their child ${st.child.given} grew up ${st.two ? 'speaking both tongues' : 'at home in both houses'}, and when the two peoples next quarrelled, it was ${st.child.given} who carried words between them until it ended.`); return 'done'; },
    ] },
  // 13 ---------------------------------------------------------------
  { id: 'tender', title: () => 'The Tender Who Would Not', lesson: st => st.turned ? 'what you build to harm will one day be turned on you' : 'some skills should not be sold to anger',
    start: () => { const p = pairsNear(70, (a, b) => a.people === 'Roduro' && griev(a, b) >= 1.5)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.t = cast(a, 50, 65, { sex: 'm' }); st.ap = cast(a, 16, 20, { fresh: true });
        say(`${cap(a.name)} ordered their eldest Stone Tender, ${who(st,
          st.t)}, to grow a war-wall facing ${b.name}. He refused, saying stone was grown for homes and the dead, not for killing. He was sent away, and his apprentice ${st.ap.name} went with him.`, 'arc');
        beat(st, pick([`${cap(a.name)} ordered their eldest Stone Tender, ${st.t.given}, to grow a war-wall facing ${b.name}. He said stone was for homes and the dead, and refused, and they sent him away. His apprentice ${st.ap.given} went with him.`, `${st.t.given} had grown half the houses in ${seat(a).name}. When the council of ${a.name} ordered him to grow a war-wall facing ${b.name}, he told them he grew homes and graves, nothing else. They sent him away, and the only one who went with him was his apprentice, ${st.ap.given}.`, `The council of ${a.name} wanted a wall of grown stone facing ${b.name}, and they asked their oldest Stone Tender, ${st.t.given}, to grow it. He refused in front of all of them. He was put out of the town that week, with his apprentice ${st.ap.given} walking beside him.`])); return [1, 5]; },
      st => { const h = pick(live().filter(g => g.people === 'Horaro')); st.hs = h ? seat(h).name : 'the shore'; tagFor(st.t, `the Tender who would not grow a war-wall`);
        say(`${st.t.name} and ${st.ap.name} went to live among the Horaro at ${st.hs} and grew pilings for their stilt houses.`, 'arc');
          beat(st, pick([`They went to the Horaro at ${st.hs} and grew pilings for their stilt houses instead.`,
          `The Horaro at ${st.hs} took them in, and the two of them spent years growing stone pilings for the stilt houses there.`,
          `They ended up among the boat families of ${st.hs}, growing pilings that would stand in the tide for a hundred years.`])); return [3, 10]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.turned = rnd() < .5;
        if (st.turned) { say(`${cap(a.name)} sent for ${st.ap.name} with an offer of a house of ${pr(st.ap).his} own. ${pr(st.ap).He} went back and grew the war-wall. ${st.t.name} did not say goodbye.`, 'arc'); beat(st, `Years later ${a.name} offered ${st.ap.given} a house of ${pr(st.ap).his} own to come back and grow the wall. ${pr(st.ap).He} went. The old man would not say goodbye.`); return [10, 25]; }
        say(`${cap(a.name)} sent for ${st.ap.name} with an offer of a house of ${pr(st.ap).his} own. ${pr(st.ap).He} sent back a piling-stone instead of an answer.`, 'arc');
          beat(st, `Years later ${a.name} offered ${st.ap.given} a house of ${pr(st.ap).his} own to come back and grow the wall. ${pr(st.ap).He} sent back a piling-stone instead of an answer.`); return [10, 25]; },
      st => { const a = G(st.a), b = G(st.b); die(st.t); if (!alive2(st.a, st.b)) return 'done';
        if (st.turned) { const t = townsOf(a).filter(t => t.id !== a.seat)[0]; if (t) { t.holder = b.id; st.town = t.name; addGriev(a, b, 3);
          say(`${cap(b.name)} took ${t.name}. Its war-wall, grown by ${st.ap.name}, now faces ${a.name}. ${st.t.name} had died the winter before.`, 'arc');
          beat(st, `Then ${b.name} took the town, and the wall ${st.ap.given} had grown now faced the people who ordered it. The old Tender had died the winter before.`);
          } else beat(st, `The old Tender died before the wall was ever used.`); }
        else { R(a, b).trust += 1; say(`When ${st.t.name} died, both ${a.name} and ${b.name} sent mourners to ${st.hs}. The war-wall was never built.`, 'arc');
          beat(st, `When the old man died, both ${a.name} and ${b.name} sent mourners, and the wall was never built.`); }
        return 'done'; },
    ] },
  // 14 ---------------------------------------------------------------
  { id: 'omen', title: st => `The Priestess at ${st.at}`, lesson: st => st.heeded ? 'heed the warnings you do not want to hear' : 'those who mock warnings learn too late',
    start: () => { const g = pick(live().filter(g => townsOf(g).some(t => W.qotiro.some(q => q.at === t.name)))); if (!g) return null;
      return { g: g.id, town: townsOf(g).find(t => W.qotiro.some(q => q.at === t.name)).id }; },
    steps: [
      st => { const g = G(st.g); st.p = cast(null, 50, 65, { people: 'Qotiro', sex: 'f' }); st.at = T(st.town).name;
        st.how = pick(['read the smoke', 'read the bones of a Skreel', 'watched the birds leave the marsh in the wrong season']);
        st.danger = coast2(g) ? 'the sea would come over the shore' : 'the hill above the town would come down'; st.head = cast(g, 40, 60);
        say(`${who(st, st.p)}, a Qotiro priestess living at ${st.at}, ${st.how} and told ${g.name} that ${st.danger} within the year.`, 'arc');
        beat(st, `${st.p.given}, an old Qotiro priestess living at ${st.at}, ${st.how}, and told the town that ${st.danger} within the year.`); return [0, 0]; },
      st => { const g = G(st.g); st.fam = cast(g, 30, 45, { fresh: true, sex: 'f' });
        say(`${who(st, st.head)} laughed at her in front of the council. Only ${st.fam.name} believed her and moved her children up to the high pasture.`, 'arc');
        beat(st, pick([`${st.head.given} laughed at her in front of the council. Only one woman, ${st.fam.given}, believed her and moved her children up to the high pasture.`,
          `The council heard her out, and ${st.head.given} told her to go home. Only ${st.fam.given}, a mother of four, took her seriously, and she moved her family up to the high pasture that month.`, `${st.head.given} called it Qotiro smoke-talk, and most of the town agreed with him. One woman, ${st.fam.given}, packed up her children and went to live on the high pasture.`])); return [0, 1]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.heeded = rnd() < .4; g.pop = Math.max(1, g.pop - (st.heeded ? 0 : 1));
        const came = st.danger.replace('would come', 'came'); tagFor(st.p, `who foretold the disaster at ${st.at}`);
        if (st.heeded) { say(`In the weeks before it came, more families followed ${st.fam.name} up the hill, and ${st.head.name} at last ordered the rest out. When ${came}, almost everyone lived.`, 'arc'); beat(st, `In the last weeks more families followed her up the hill, and at last ${st.head.given} ordered everyone out. When ${came}, almost no one died.`); }
        else { st.lost = cast(g, 10, 16, { fresh: true, house: st.head.house }); die(st.lost);
          say(`${cap(came)} that autumn, as ${st.p.name} had said. Half of ${st.at} was lost, ${st.head.name}'s own child ${st.lost.name} among the dead.`, 'arc');
          beat(st, pick([`That autumn ${came}. Half the town was lost, and ${st.head.given}'s own child was among the dead.`,
          `It happened in the autumn, as she had said: ${came}. Half the town was lost. ${st.head.given} dug his own child out of what was left of the house.`])); }
        return [0, 2]; },
      st => { const g = G(st.g); die(st.p);
        if (st.heeded) { if (g && !g.gone) addCustom(g, `${g.name} hear any Qotiro priestess who asks to speak, since the warning of ${st.p.given}`);
          say(`${st.p.name} lived out her life at ${st.at} as an honoured guest. When she died, the town buried her on the hill where they had waited.`, 'arc');
          beat(st, `${st.p.given} lived out her life there as an honoured guest, and they buried her on the hill where the town had waited.`); }
        else { say(`${st.p.name} left the island on the next boat and was never seen again. ${st.head.name} went up to the high pasture every year after, to the place where ${st.fam.name} had waited with her children.`, 'arc'); beat(st, pick([`The priestess left on the next boat and was never seen again. Every year afterwards ${st.head.given} climbed to the high pasture where the one family that listened had waited.`, `The priestess was gone before the dead were buried. ${st.head.given} lived another twenty years, and in each of them he went up to the high pasture on the day of the disaster and sat where ${st.fam.given}'s family had waited.`])); }
        return 'done'; },
    ] },
  // 15 ---------------------------------------------------------------
  { id: 'gift', title: () => 'The Paid Gift', lesson: st => st.mended ? 'a gift is a bond, not a bargain' : 'a gift paid for is a bond refused',
    start: () => { const p = pairsNear(80, (a, b) => (a.people === 'Horaro') !== (b.people === 'Horaro'))[0];
      return p ? { h: (p[0].people === 'Horaro' ? p[0] : p[1]).id, r: (p[0].people === 'Horaro' ? p[1] : p[0]).id } : null; },
    steps: [
      st => { const h = G(st.h), r = G(st.r); st.what = pick(["a whole season's catch of eels", 'a new boat', 'the feast for their eldest daughter\'s wedding']); st.hh = cast(h, 40, 60);
        st.rh = cast(r, 40, 60); st.pay = W.island.coin ? 'its price in coin' : 'its exact worth in grain and Tufters';
        say(`After a hard year, ${who(st, st.hh)} of ${h.name} gave ${r.name} ${st.what}, as Horaro do for neighbours. ${who(st, st.rh)} tallied it and sent back ${st.pay} the next day.`, 'arc');
        beat(st, `After a hard year, ${st.hh.given} of ${h.name} gave their Roduro neighbours ${st.what}, as Horaro do. ${st.rh.given} of ${r.name}, meaning to be fair, tallied it and sent back ${st.pay} the next day.`); return [0, 0]; },
      st => { const h = G(st.h), r = G(st.r); addGriev(h, r, 2); R(h, r).noGift = true;
        say(`${cap(h.name)} took the payment as an insult: among Horaro, paying for a gift means refusing the bond it offers. ${st.hh.name} sent the payment back untouched, and the two peoples stopped speaking.`, 'arc');
        beat(st, pick([`To the Horaro, paying for a gift means refusing the friendship that comes with it. ${st.hh.given} sent the payment back untouched, and the two peoples stopped speaking.`, `Among the Horaro, you do not pay for a gift; paying says you want nothing more to do with the giver. ${st.hh.given} took it exactly that way. The payment came back unopened, and for a generation the two peoples traded only through Ṭaḍoro go-betweens, if at all.`, `${st.rh.given} thought he had been honest. ${st.hh.given} thought he had been told, in front of everyone, that ${h.name} were not wanted as friends. Neither side would explain itself, and the two peoples stopped speaking.`])); return [5, 15]; },
      st => { const r = G(st.r); st.boy = cast(r, 10, 14, { fresh: true, sex: 'm', house: st.rh.house }); st.friend = cast(G(st.h), 10, 14, { fresh: true });
        say(`${st.boy.name}, grandson of ${st.rh.name}, ran off every summer to the Horaro boats and learned to fish with ${st.friend.name}. His family beat him for it and he went anyway.`, 'arc');
        beat(st, pick([`${st.rh.given}'s grandson ${st.boy.given} kept running off to the Horaro boats every summer to fish with a boy called ${st.friend.given}. His family beat him for it, and he kept going.`, `Children do not keep their grandparents' quarrels very well. ${st.rh.given}'s grandson ${st.boy.given} spent every summer he could get away on the Horaro boats, learning the nets from a boy his age called ${st.friend.given}, and taking a beating for it each time he came home.`])); return [15, 30]; },
      st => { const h = G(st.h), r = G(st.r); if (!alive2(st.h, st.r)) return 'fail'; st.mended = rnd() < .6;
        if (st.mended) { R(h, r).griev = {}; settle(h, r); R(h, r).noGift = false; R(h, r).ties.add('gift'); addCustom(r, `${r.name} never pay for a Horaro gift`);
          say(`When ${st.boy.name} became head of ${r.name}, he went to ${seat(h).name} with no coin at all, only a boat he had built himself, and gave it to ${st.friend.name}. The two peoples have exchanged gifts at midwinter ever since.`, 'arc');
          beat(st, `When ${st.boy.given} became head of ${r.name}, he went to the Horaro with no coin at all, only a boat he had built with his own hands, and gave it to ${st.friend.given}. The two peoples have exchanged gifts every midwinter since.`); }
        else { addGriev(h, r, 1); say(`When ${st.boy.name} became head of ${r.name}, he went to ${seat(h).name} with a gift. ${cap(h.name)} sent it back with payment, to the last coin.`,
          'arc'); beat(st, `When ${st.boy.given} became head of ${r.name}, he took them a gift. They sent it back with payment, counted to the last coin.`); }
        return 'done'; },
    ] },
  // 16 ---------------------------------------------------------------
  { id: 'poison', title: () => 'The Cup at the Feast', lesson: st => st.spoke ? 'stolen power is held by fear' : 'stolen power is held by fear',
    start: () => { const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.uncle = cast(g, 35, 45, { fresh: true, sex: 'm', house: g.house }); st.nephew = cast(g, 6, 9, { fresh: true, sex: 'm', house: g.house });
        st.mother = cast(g, 28, 35, { fresh: true, sex: 'f' }); st.servant = cast(g, 15, 20, { fresh: true });
        say(`The head of ${g.name} died suddenly at a feast. His brother ${st.uncle.name} took the seat, because the heir, the boy ${st.nephew.name}, was only seven. The boy's mother ${st.mother.name} said the wine had been poisoned, and was not believed.`, 'arc');
        beat(st, pick([`The head of ${g.name} fell dead at a feast.`,
          `At the midwinter feast the head of ${g.name} drank, stood to speak, and fell.`]) + ` ` + pick([`His brother ${st.uncle.given} took the seat, because the heir, ${st.nephew.given}, was only a boy. The boy's mother ${st.mother.given} said the wine had been poisoned, and nobody listened.`, `The heir, ${st.nephew.given}, was seven years old, so the council gave the seat to the dead man's brother, ${st.uncle.given}. Only the boy's mother, ${st.mother.given}, said aloud that the wine had been poisoned, and the council told her grief had made her foolish.`])); return [5, 10]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; tagFor(st.uncle, `who took the seat of ${g.name} after a death at a feast`);
        say(`${st.uncle.name} ruled ${g.name} well. He also slept with guards at his door and a taster at his table, and kept ${st.nephew.name} close where he could watch him.`, 'arc');
        beat(st, pick([`${st.uncle.given} ruled well. He also slept with guards at his door and a taster at his table, and kept the boy where he could see him.`,
          `By every account ${st.uncle.given} was a good head. The harvests were fair and the quarrels were few. But he never ate a dish no one had tasted first, and he never let the boy out of his sight.`, `${st.uncle.given} kept the seat for many years and kept it well. He also kept two guards outside his door every night, and he had ${st.nephew.given} raised in his own house, where he could watch him.`])); return [10, 20]; },
      st => { die(st.servant); say(`${st.servant.name}, who had poured the wine at the feast, lay dying, and asked for ${st.nephew.name}. ${pr(st.servant).He} told him that ${st.uncle.name} had handed ${pr(st.servant).him} the cup.`, 'arc');
        beat(st, pick([`When the servant who had poured the wine lay dying, ${pr(st.servant).he} sent for ${st.nephew.given} and told him the truth: it was ${st.uncle.given} who had handed ${pr(st.servant).him} the cup.`, `Long after, the servant who had poured the wine fell sick and knew ${pr(st.servant).he} was dying. ${pr(st.servant).He} asked for ${st.nephew.given} and told him that ${st.uncle.given} had put the cup into ${pr(st.servant).his} hands and told ${pr(st.servant).him} whom to serve.`])); return [0, 2]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.spoke = rnd() < .55;
        if (st.spoke) { say(`${st.nephew.name} stood up before the council and named his uncle. ${st.uncle.name} did not deny it. He was walked to the boundary stones and sent away with nothing, and ${st.nephew.name} took his father's seat.`, 'arc'); beat(st, pick([`${st.nephew.given} stood up in front of the council and named his uncle, and ${st.uncle.given} did not deny it. They walked him to the boundary stones and sent him away with nothing.`, `At the next council ${st.nephew.given} told them what the servant had said. ${st.uncle.given} heard him out and did not deny a word of it. They sent him past the boundary stones that afternoon with the clothes he wore.`])); }
        else { say(`${st.nephew.name} said nothing. He waited for his uncle to die, and his uncle's sons fought over the seat as their father had taken it. Both died of it, and the seat came back to ${st.nephew.name}.`, 'arc'); beat(st, pick([`${st.nephew.given} kept it to himself and waited. When his uncle died, the uncle's two sons fought over the seat, and both died of it, and it came back to him.`, `${st.nephew.given} told no one. He served his uncle for ten more years, and when the old man died, the uncle's two sons fought for the seat until both were dead, and the council gave it to ${st.nephew.given} after all.`])); }
        return [5, 20]; },
      st => { const g = G(st.g); die(st.mother); if (g && !g.gone) addCustom(g, `a new head of ${g.name} must eat from the common pot at their first feast`);
        say(`${st.mother.name} lived to see her son rule. At her funeral ${st.nephew.name} ate from the common pot with everyone else, and it has been the custom at every feast since.`,
          'arc'); beat(st, pick([`His mother lived to see him rule. At her funeral he ate from the common pot with everyone else, and every head since has done the same.`,
          `His mother ${st.mother.given} lived just long enough to see him take the seat. He would never again eat from a cup someone else had poured.`])); return 'done'; },
    ] },
  // 17 ---------------------------------------------------------------
  { id: 'wall', title: st => `The Shut Gates of ${st.name}`, lesson: st => st.opened ? 'walls keep out more than enemies' : 'walls keep out more than enemies',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null;
      const t = pick(W.towns.filter(t => !t.ruin && t.holder && (t.neutral || ['crossing', 'harbour', 'grain', 'valley'].includes(t.kind))));
      return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.head = cast(g, 40, 60);
        say(`Afraid of the newcomers, ${who(st, st.head)} of ${g.name} had a wall grown around ${t.name} and closed its gates to all strangers.`, 'arc');
        beat(st, `Afraid of the newcomers, ${st.head.given} had a wall grown around ${st.name} and closed the gates to every stranger.`); return [1, 4]; },
      st => { const t = T(st.town); if (t.ruin) return 'fail'; st.kid = cast(null, 6, 9, { people: W.qotiro.length ? 'Qotiro' : 'Tadoro', fresh: true }); die(st.kid);
        say(`That winter a ${st.kid.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'} child, ${st.kid.name}, was found frozen outside the north gate of ${st.name}. The guards had been ordered not to open it at night.`, 'arc');
        beat(st, `That winter a ${st.kid.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'} child was found frozen against the north gate. The guards had been told not to open it at night.`);
          return [15, 30]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; t.size = Math.max(0, (t.size || 1) - 1);
        g.wealth = Math.max(0, g.wealth - 1); st.girl = cast(g, 15, 20, { fresh: true, sex: 'f', house: st.head.house });
        say(`The traders went round ${st.name} to other towns, and the young went with them. Half the houses inside the wall stood empty. ${st.girl.name}, granddaughter of ${st.head.name}, began letting traders in through a side gate at night.`, 'arc');
        beat(st, `The traders went round to other towns, and the young followed them, until half the houses inside the wall were empty. Then ${st.head.given}'s granddaughter ${st.girl.given} began letting traders in at night through a side gate.`); return [3, 10]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; st.opened = rnd() < .6;
        if (st.opened) { say(`When ${st.girl.name} sat on the council, ${g.name} opened the gates of ${st.name} and cut a market square where the north gate had been. A stone in the square carries the name of the frozen child.`, 'arc'); beat(st, `When ${st.girl.given} sat on the council, the gates were opened for good and a market square was cut where the north gate had stood. A stone in the square carries the frozen child's name.`); }
        else { say(`${st.girl.name} was caught and sent away from ${st.name}. The wall still stands, and the town inside it is quiet.`, 'arc');
          beat(st, `She was caught and sent away, and the wall still stands around a quiet town.`); }
        return 'done'; },
    ] },
  // 18 ---------------------------------------------------------------
  { id: 'vigil', title: st => `${st.p.given}'s Vigil`, lesson: "one person's courage can carry a whole town",
    start: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder && ['valley', 'crossing', 'grain', 'harbour', 'fishing'].includes(t.kind)));
      return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.sea = ['harbour', 'fishing'].includes(t.kind); st.role = pick(['widow', 'old shepherd', 'fisher boy', 'blind miller']);
        st.p = cast(g, st.role === 'fisher boy' ? 12 : 55, st.role === 'fisher boy' ? 15 : 75, { fresh: true, sex: st.role === 'widow' ? 'f' : 'm' });
        st.what = st.sea ? 'kept the beacon lit on the point all through a storm night, so the boats could find their way home' : 'stood at the old sluice all night as the river rose, working the gate by hand while the town slept';
        st.before = st.role === 'widow' ? `had buried her husband and both her sons, and lived alone at the edge of town` : st.role === 'fisher boy' ? `was an orphan the fishermen took turns feeding` : st.role === 'blind miller' ? `had lost his sight years before and still worked the mill by feel` : `was too old to follow the flocks and kept the sluice-gate for a little bread`; say(`A great storm came to ${st.name}. ${st.p.name}, ${/^[aeiou]/.test(st.role) ? 'an' : 'a'} ${st.role} who ${st.before}, ${st.what}.`, 'arc');
        beat(st, `${st.p.given} ${st.before}. ${pick([`Most people in ${st.name} did not know ${pr(st.p).his} name.`,
          `Nobody in ${st.name} expected anything of ${pr(st.p).him}.`])} On the night of the great storm, ${pr(st.p).he} ${st.what}.`); return [0, 0]; },
      st => { st.lived = rnd() < .3; if (!st.lived) die(st.p); st.saved = cast(G(st.g), 8, 14, { fresh: true });
        say(st.lived ? `In the morning ${st.p.name} was found alive at the post, and never walked well again.` : `In the morning ${st.p.name} was found dead of cold at the post. ${st.sea ? 'Eleven boats had come home.' : 'The lower town was dry.'}`, 'arc');
        beat(st, st.lived ? `${pr(st.p).He} was found alive at the post in the morning, and never walked well again.` : `${pr(st.p).He} was found at the post in the morning, dead of cold. ${st.sea ? 'Eleven boats had come home in the dark.' : 'Not one house in the lower town had flooded.'}`); return [20, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'done';
        addCustom(g, pick([`on the night of ${st.p.given}'s vigil the people of ${st.name} keep one lamp burning till dawn`,
        `children of ${st.name} are told the story of ${st.p.given} on the night they first stay up till dawn`, `a stone at ${st.name} carries ${st.p.given}'s name, and no one may sit on it`]));
        say(`${st.saved.name}, who had been a child in ${st.name} that night, named a grandchild after ${st.p.given}. Many families in ${st.name} have done the same since.`, 'arc');
          beat(st, `${st.saved.given}, who was a child in the town that night, named a grandchild after ${pr(st.p).him}, ${pick([`and half the families in ${st.name} have done the same since`, `the first of many in ${st.name} to carry that name`])}.`); return 'done'; },
    ] },
  // 19 ---------------------------------------------------------------
  { id: 'vow', title: st => `The Shrine at ${st.at}`, lesson: st => st.kept ? 'a vow to the gods is paid in full' : 'the gods remember what people forget',
    start: () => W.y > 40 ? { g: pick(live()).id } : null,
    steps: [
      st => { const g = G(st.g); st.god = g.people === 'Horaro' ? 'Horahìda of the seas' : pick(['Guʻehiqì of the fruit and root', 'Dodìṭo of the stone']); st.at = seat(g).name;
        st.el = cast(g, 50, 60); st.what = pick([`raise a shrine at ${st.at} greater than their own hall`, `grow a shrine of living stone at ${st.at}, its roof higher than any house`]);
        say(`In the third year of drought, ${who(st, st.el)} led the elders of ${g.name} to swear before ${st.god} that if rain came, they would ${st.what}. The rain came within the month.`, 'arc');
        beat(st, `${pick(['In the third year of the drought',
          'When the wells of ' + st.at + ' had gone dry'])}, old ${st.el.given} led the elders of ${g.name} to swear before ${st.god} that if rain came they would ${st.what}. It rained within the month.`); return [5, 15]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.kept = rnd() < .5; if (!st.kept) die(st.el); tagFor(st.el, `who swore the vow to ${st.god}`);
        if (st.kept) { g.wealth = Math.max(0, g.wealth - 1); st.tw = cast(g, 20, 30, { fresh: true }); die(st.tw);
          say(`${cap(g.name)} began to keep the vow to ${st.god}, though it took the wealth of a generation. ${st.tw.name}, a young Stone Tender, fell from the half-grown roof and was buried under the shrine's floor.`, 'arc'); beat(st, `They began to keep the vow, though it took the wealth of a generation. A young Stone Tender, ${st.tw.given}, fell from the half-grown roof, and they buried ${pr(st.tw).him} under its floor.`); return [8, 20]; }
        say(`The good years came, and ${g.name} built less than they had sworn, then less again. ${st.el.name} died ashamed.`, 'arc');
          beat(st, pick([`The good years came, and they built less than they had sworn, then less again. ${st.el.given} died ashamed of it.`,
          `Once the rain came back, the promise began to look expensive. Each council found a reason to build a little less. ${st.el.given} lived long enough to see the half-finished walls and died ashamed of them.`])); return [15, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; if (st.kept) { leave('holy', `the great shrine of ${st.god} at ${st.at}, raised to pay a vow`, g);
        addCustom(g, `on the day the shrine of ${st.god} was finished, ${g.name} bring the first of every harvest to ${st.at}`);
        say(`The shrine of ${st.god} at ${st.at} was finished. ${st.el.name} died the week the roof closed, and was the first to be carried through its doors.`, 'arc');
        beat(st, `The roof closed a generation after the vow. ${st.el.given} died that same week, and was the first to be carried through its doors.`); return 'done';
        } g.pop = Math.max(1, g.pop - 1); st.ch = cast(g, 6, 10, { fresh: true }); die(st.ch);
        say(`Drought came again to ${g.name}, worse than before. Among the first to die was ${st.ch.name}, a great-grandchild of ${st.el.name}.`, 'arc');
          beat(st, `Then the drought came back, worse, and among the first to die was a great-grandchild of the old elder.`); return [0, 2]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; if (st.kept) return 'done'; leave('holy', `the shrine of ${st.god} at ${st.at}, finished late`, g);
        say(`This time no one dared to swear anything. ${cap(g.name)} finished the shrine to ${st.god} at its first promised size, with nothing left to spare.`, 'arc');
          beat(st, pick([`This time nobody dared to swear anything. They finished the shrine as first promised, with nothing left over.`,
          `Nobody swore anything this time. They went back to the half-built shrine and finished it exactly as it had first been promised, though it took everything they had.`])); return 'done'; },
    ] },
  // 20 ---------------------------------------------------------------
  { id: 'students', title: () => 'The Same Book', lesson: st => st.peace ? 'children who learn together find it hard to make war' : 'a feud can be stronger than any friendship',
    start: () => { if (!W.island.schools) return null; const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.school = (W.towns.find(t => t.school && !t.ruin) || seat(a)).name; st.x = cast(a, 10, 12, { fresh: true });
        st.y2 = cast(b, 10, 12, { fresh: true }); st.tch = cast(null, 40, 60, { people: 'Tadoro' });
        st.book = pick(['the old law of the springs', 'a book of sea charts', 'the songs of the first houses']);
        say(`At the Ṭaḍoro school in ${st.school}, the teacher ${who(st,
          st.tch)} set ${st.x.name} of ${a.name} and ${st.y2.name} of ${b.name}, whose families did not speak, to copy ${st.book} together.`, 'arc');
        beat(st, `At the Ṭaḍoro school in ${st.school}, the teacher ${st.tch.given} sat ${st.x.given} of ${a.name} and ${st.y2.given} of ${b.name} at one desk to copy ${st.book}, knowing their families did not speak.`); return [2, 5]; },
      st => { say(`${st.x.name} and ${st.y2.name} finished copying ${st.book} and each kept half the pages. They were friends from then on.`, 'arc');
        beat(st, `When they finished, each kept half the pages, and they were friends from then on.`); return [15, 25]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.peace = rnd() < .65; st.why = R(a, b).quarrels[0] || 'grazing on the hills between them';
        if (st.peace) { R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2;
          say(`Grown, ${st.x.name} and ${st.y2.name} each spoke for their people when the quarrel over ${st.why.length > 60 ? 'the old wrongs' : st.why} flared. They met at ${st.school}, each brought their half of the book, and settled it at the same desk.`, 'arc');
          die(st.tch); beat(st, `Grown, they each spoke for their people when the old quarrel flared up. Their own families called them traitors for meeting at all. They met at the school anyway, with their halves of the book, and settled it at the same desk. Their old teacher had died the winter before, and they buried the book's last page with ${pr(st.tch).him}.`); }
        else { die(st.y2); addGriev(a, b, 1);
          say(`Grown, ${st.x.name} and ${st.y2.name} found themselves on opposite sides when the old quarrel flared. ${st.y2.name} was killed in it. ${st.x.name} sent ${pr(st.x).his} half of ${st.book} to ${st.y2.name}'s widow and never went back to the school.`, 'arc');
          beat(st, `Grown, they found themselves on opposite sides when the old quarrel flared, and ${st.y2.given} was killed in it. ${st.x.given} sent ${pr(st.x).his} half of the book to the widow and never went back to the school.`); }
        return 'done'; },
    ] },
);

function runArcs() {
  const base = W.y;
  for (const a of W.arcs.filter(a => a.active)) {
    while (a.active && a.next <= base + 4) {
      W.y = Math.max(a.next, base);
      const def = ARCS.find(x => x.id === a.id);
      const res = def.steps[a.step](a.st);
      if (res === 'fail') { a.active = false; freeCast(a.st); break; }
      if (res === 'done') { a.active = false; if (a.st.links && a.st.beats && a.st.beats.length) a.st.beats.push(a.st.links[0]); const title = def.title(a.st);
        const told = (a.st.beats || []).join(' ');
        for (const k in a.st) { const p = a.st[k]; if (p && p.given && told.includes(p.given)) { p.inTale = true; p.taleTitle = p.taleTitle || title;
          if (!p.tag || p.kinTag) { p.tag = `remembered in the tale of ${title}`; p.kinTag = false; } } }
        W.stories.push({ id: a.id, y: W.y, st: a.st, def }); freeCast(a.st); break; }
      a.step++; a.next = W.y + res[0] + Math.floor(rnd() * (res[1] - res[0] + 1));
    }
  }
  W.y = base;
  const active = W.arcs.filter(a => a.active).length, total = W.arcs.length;
  if (active < 2 && total < 4 && rnd() < (W.y > 120 && total < 2 ? .3 : .06)) {
    const busy = new Set(W.arcs.filter(a => a.active).flatMap(a => Object.values(a.st).filter(v => typeof v === 'string' && /^g\d+$/.test(v))));
    for (const def of shuffle(ARCS)) { if (W.arcs.some(a => a.id === def.id)) continue; const st = def.start(); if (!st) continue;
      if (Object.values(st).some(v => typeof v === 'string' && busy.has(v))) continue; W.arcs.push({ id: def.id, st, step: 0, next: W.y, active: true, started: W.y }); break; }
  }
}

// ---------- guilds: a sword company, a mages' guild and the criminal syndicates ----------
// Each guild keeps a fixed core (what it is for) but how it starts is the world's own: who founded it, where, why, its name, and how the groups come to see it.
W.guilds = [];
const GK = { swords: 'sword company', magic: "mages' guild", crime: 'syndicate' };
const gOf = k => W.guilds.filter(x => x.kind === k && !x.gone);
const bigTowns = () => W.towns.filter(t => !t.ruin && (t.school || t.neutral || live().some(g => g.seat === t.id)));
const SWORD_ORIGINS = [
  { key: 'lamps', why: (p, f) => `${p} and the survivors of ${f} swore to keep a lamp lit for every comrade who fell, and to take no contract that would make them leave one behind`,
    names: [['Lantern', 'Lamp', 'Lamplight'], ['Company', 'Band', 'Hall']] },
  { key: 'cord', why: (p, f) => `${p} tied a red cord on the wrist of every fighter who came home from ${f}, and those who wore it hired out together after`, names: [['Red Cord',
    'Knotted Cord', 'Red Knot'], ['', 'Company', 'Band']] },
  { key: 'shield', why: (p, f) => `${p} kept the shields broken in ${f} and hung them in a hall where any fighter without a lord could sign on`, names: [['Broken Shield', 'Hung Shield',
    'Shieldwall'], ['', 'Company', 'Hall']] },
  { key: 'nine', why: (p, f) => `${p} was one of nine who walked away from ${f} alive, and the nine sold their swords as one`, names: [['Nine', 'Ninefold', 'Nine Blades'], ['', 'Company', 'Band']] },
  { key: 'stone', why: (p, f) => `${p} gathered the fighters left lordless after ${f} at an oath-stone and wrote out a code: a contract kept, a comrade never left`, names: [['Oathstone',
    'Sworn Stone', 'Grey Oath'], ['Company', 'Band', 'Hall']] },
];
const MAGIC_ORIGINS = {
  Tadoro: [{ key: 'written', why: p => `${p} taught that a working written out step by step could be taught to anyone with patience, and the students stayed together`, names: [['Writers',
    'Inkhands', 'Margin', 'Written Way'], ['']] }],
  Horaro: [{ key: 'song', why: p => `${p}, a tide-singer, gathered workers of every kind of magic who would sing for hire on any shore`, names: [['Tide Choir', 'Shell Voices', 'Deep Song'], ['']] }],
  Roduro: [{ key: 'stone', why: p => `${p}, a Stone Tender's daughter who could do more than grow stone, opened a house where any worker of magic could take on hire`, names: [['Hearthstone',
    'Deep Circle', 'Root Hall'], ['']] }],
  Qotiro: [{ key: 'fire', why: p => `${p}, a Qotiro fire-reader, gathered workers of magic who would sell what they knew to any house that paid`, names: [['Ember Hall', 'Sunwrights',
    'Ash Circle'], ['']] }],
};
const CRIME_ORIGINS = [
  { key: 'smugglers', why: p => `${p} ran goods past the tolls by boat, and the crews kept working together after the tolls came down`, names: [['Low Tide', 'Night Boats', 'Quiet Keel'], ['']] },
  { key: 'ledger', why: p => `${p} bought and sold debts nobody else would touch, and collected them by any means`, names: [['Black Ledger', 'Long Ledger', 'Second Book'], ['']] },
  { key: 'pens', why: p => `${p} forged deeds and seals for whoever paid, and trained others to do it`, names: [['Quiet Pens', 'Blind Seal', 'Grey Hand'], ['']] },
  { key: 'road', why: p => `${p} led a band that took tolls on the roads by force, then learned it paid better to sell protection`, names: [['Ash Road', 'Toll Knives', 'Road Kin'], ['']] },
  { key: 'fences', why: p => `${p} bought whatever was stolen and asked no questions, until half the thieves on the island sold through the same door`, names: [['Back Door', 'Open Sack',
    'Cellar'], ['']] },
];
const usedGN = new Set();
const gname = o => { for (let i = 0; i < 20; i++) { const a = pick(o.names[0]), b = pick(o.names[1]); const n = `the ${a}${b ? ' ' + b : ''}`; if (!usedGN.has(a)) { usedGN.add(a); return n;
  } } return `the ${pick(o.names[0])} ${pick(['Company', 'Hall', 'Band'])}`; };
const lastFight = () => W.log.filter(l => l.kind === 'fight' && W.y - l.y <= 25).slice(-1)[0];
function foundGuild(kind, nudged, at) { /* at: { town, why } for a guild founded where the first one had no hall */
  let founderPeople, origin, where, cause = null, p;
  if (kind === 'swords') { const f = lastFight(); cause = f ? `the fighting of ${f.y}` : `the long feuds`; const gs = f && f.g ? [G(f.g)].filter(g => g && !g.gone) : [];
    const g = gs[0] || pick(live());
    founderPeople = rnd() < .35 && W.qotiro.length ? 'Qotiro' : g.people; origin = pick(SWORD_ORIGINS); where = pick(bigTowns().filter(t => t.neutral)) || seat(pick(live())) ; }
  else if (kind === 'magic') { founderPeople = W.tadoro.length && rnd() < .6 ? 'Tadoro' : pick(['Roduro', 'Horaro', ...(W.qotiro.length ? ['Qotiro'] : [])]);
    origin = pick(MAGIC_ORIGINS[founderPeople]);
    where = pick(W.towns.filter(t => !t.ruin && t.school)) || pick(bigTowns()); }
  else { founderPeople = pick(['Roduro', 'Horaro', 'Roduro', ...(W.qotiro.length ? ['Qotiro'] : [])]); origin = pick(CRIME_ORIGINS.filter(o => !gOf('crime').some(c => c.origin === o.key)));
    if (!origin) return null; where = pick(W.towns.filter(t => !t.ruin && (t.market || t.neutral || ['harbour', 'crossing', 'fishing'].includes(t.kind)))) || pick(W.towns.filter(t => !t.ruin)); }
  if (at) { where = at.town; const hold = live().find(g => g.id === where.holder);
    if (kind === 'magic') { founderPeople = hold && MAGIC_ORIGINS[hold.people] ? hold.people : founderPeople; origin = pick(MAGIC_ORIGINS[founderPeople]); }
    else if (kind === 'swords') { const free = SWORD_ORIGINS.filter(o => !gOf('swords').some(g => g.origin === o.key));
      origin = pick(free.length ? free : SWORD_ORIGINS); founderPeople = hold ? hold.people : founderPeople; } }
  if (!where) return null;
  p = person(founderPeople); const name = gname(origin);
  const gd = { id: 'u' + W.guilds.length, kind, name, founder: p, people: founderPeople, y: W.y, hq: where.id, origin: origin.key, why: origin.why(p, cause), halls: [where.id], rep: {},
    nudged: !!nudged, rival: !!gOf(kind).length && kind !== 'crime',
    how: at ? 'independent' : gOf(kind).length ? 'another' : 'first', work: {}, feuds: [] };
  if (at) gd.whereWhy = at.why;
  W.guilds.push(gd); where.guilds = [...(where.guilds || []), gd.id];
  say(`${cap(gd.why)}. They called themselves ${name}, and kept their first hall at ${where.name}${at ? `, where ${at.why}` : ''}.`, 'guild', { place: where.name, guild: gd.id });
  leave('guild', `${name}, a ${GK[kind]} founded at ${where.name} in ${W.y} by ${p}`, null);
  return gd;
}
const repAdd = (gd, g, n) => { gd.rep[g.id] = (gd.rep[g.id] || 0) + n; };
const REACH = 50; /* miles: how far a guild's halls serve; beyond it, a town's work goes to whoever is near */
const FEUD_SWORDS = 2; /* grievance that keeps swords busy enough to found a company */
const servedBy = (g, t) => g.halls.some(h => dist(T(h), t) <= REACH);
const JOBS = {
  swords: { herds: b => `to guard their herds against ${b.name}'s raiders`, ford: b => `to hold a ford against ${b.name}`,
    escort: b => `to escort a bride's wagons through ${b.name}'s land`, raid: b => `to settle a raid ${b.name} had made` },
  magic: { curse: b => `to break a curse they said ${b.name} had laid on their wells`, ward: b => `to ward their walls before a fight with ${b.name}`,
    truth: b => `to read the truth out of a witness in their quarrel with ${b.name}`, haunt: b => `to drive a haunting out of a field ${b.name} also claimed` } };
const KNOWN_FOR = { herds: 'guarding herds', ford: 'holding fords and passes', escort: 'escorting wagons', raid: 'settling raids',
  curse: 'breaking curses', ward: 'warding walls', truth: 'reading the truth out of witnesses', haunt: 'driving out hauntings' };
const FEUD_WHY = { halls: (a, b, t) => `${cap(b.name)} already kept a hall near ${t ? t.name : 'there'}, and the two fell out over its work`,
  work: (a, b) => `${cap(a.name)} began taking the work ${b.name} was known for, and the two fell out`,
  streets: (a, b) => `${cap(a.name)} and ${b.name} fought over the same streets; bodies turned up in the harbour for a year before they split the island between them` };
/* two guilds of one kind fall out, for a recorded cause; the first quarrel each has becomes its standing rivalry */
function feud(a, b, cause, t) { /* t: the town where it started, if any */
  a.feuds = a.feuds || []; b.feuds = b.feuds || []; if (a.feuds.some(f => f.with === b.id)) return false;
  const at = t ? t.name : null; a.feuds.push({ with: b.id, y: W.y, cause, at }); b.feuds.push({ with: a.id, y: W.y, cause, at });
  if (!a.rivalOf && !b.rivalOf) { a.rivalOf = b.id; b.rivalOf = a.id; }
  openThread('guildRivalry', { u1: a.id, u2: b.id }); say(`${FEUD_WHY[cause](a, b, t)}.`, 'guild', t ? { place: t.name } : {});
  leave('grudge', `${a.name} and ${b.name} have been at odds since ${W.y}`, null); return true;
}
BANK.push(
  { id: 'guildSwords', kind: 'guild', chance: .2, gap: 10, find: () => W.y >= 100 && W.y <= 200 && !gOf('swords').length && (lastFight() || rnd() < .5) ? {} : null, run: () => foundGuild('swords') },
  { id: 'guildMagic', kind: 'guild', chance: .16, gap: 10, find: () => W.y >= 100 && W.y <= 200 && !gOf('magic').length ? {} : null, run: () => foundGuild('magic') },
  { id: 'syndicate', kind: 'guild', chance: .06, gap: 30, find: () => W.y >= 60 && gOf('crime').length < 3 ? {} : null, run: () => foundGuild('crime') },
  // a second company or guild springs up where the first keeps no hall within reach and there is work for it
  { id: 'guildRegional', kind: 'guild', chance: .05, gap: 20, find: () => { /* not in a guild's first 25 years, nor past year 280 */
      const kind = pick(['swords', 'magic']); const gs = gOf(kind); if (gs.length !== 1) return null;
      const g = gs[0]; if (W.y - g.y < 25 || W.y > 280) return null;
      const fought = t => { const h = live().find(x => x.id === t.holder); return h && live().some(o => o !== h && (griev(h, o) >= FEUD_SWORDS || griev(o, h) >= FEUD_SWORDS)); };
      const t = pick(bigTowns().filter(t => !servedBy(g, t) && (kind === 'swords' ? fought(t) : t.school || t.neutral))); return t ? { kind, g, t } : null; },
    run: ({ kind, g, t }) => foundGuild(kind, false, { town: t,
      why: kind === 'swords' ? `${g.name} kept no hall within reach and ${live().find(x => x.id === t.holder).name} were feuding with their neighbours`
      : `${g.name} kept no hall within reach` }) },
  // a chapter breaks away: a second company or guild, which will want the first one's place
  { id: 'guildSchism', kind: 'guild', chance: .025, gap: 40,
    find: () => { const g = pick(W.guilds.filter(x => x.kind !== 'crime' && !x.gone && W.y - x.y >= 40 && gOf(x.kind).length === 1 && x.halls.length >= 2)); return g ? { g } : null;
    }, run: ({ g }) => {
      const t = T(pick(g.halls.filter(h => h !== g.hq))); const head = person(pick(['Roduro', 'Horaro', 'Roduro', 'Tadoro']));
        const o = g.kind === 'swords' ? pick(SWORD_ORIGINS.filter(o => o.key !== g.origin)) : pick(Object.values(MAGIC_ORIGINS).flat().filter(o => o.key !== g.origin));
      const name = gname(o); const gd = { id: 'u' + W.guilds.length, kind: g.kind, name, founder: head, people: 'mixed', y: W.y, hq: t.id, origin: 'split',
        why: `${head}, who kept ${g.name}'s hall at ${t.name}, broke with the head of the ${g.kind === 'swords' ? 'company' : 'guild'} and took the hall with them`, halls: [t.id], rep: {},
        rival: true, rivalOf: g.id, how: 'split', work: {}, feuds: [{ with: g.id, y: W.y, cause: 'split' }] };
      g.halls = g.halls.filter(h => h !== t.id); W.guilds.push(gd); g.rivalOf = gd.id; (g.feuds = g.feuds || []).push({ with: gd.id, y: W.y, cause: 'split' });
      say(`${cap(gd.why)}. They called themselves ${name}. Since then ${g.name} and ${name} have both claimed to be the true ${GK[g.kind]}.`, 'guild', { place: t.name });
      openThread('guildRivalry', { u1: g.id, u2: gd.id }); leave('grudge', `${g.name} and ${name} each say they are the true ${GK[g.kind]}, since ${W.y}`, null);
    } },
  // halls spread to the larger towns
  { id: 'guildHall', kind: 'guild', chance: .2, gap: 10, find: () => { const g = pick(W.guilds.filter(x => !x.gone && x.halls.length < (x.kind === 'crime' ? 3 : 5)));
    const t = g && pick(bigTowns().filter(t => !g.halls.includes(t.id))); return t ? { g, t } : null; }, run: ({ g, t }) => {
      g.halls.push(t.id); t.guilds = [...(t.guilds || []), g.id]; const h = live().find(x => x.id === t.holder);
      say(g.kind === 'crime' ? `${cap(g.name)} began working out of ${t.name}${h ? `, and ${h.name} could not root them out` : ''}.` : `${cap(g.name)} opened a hall at ${t.name}${h ? `, with ${h.name}'s leave` : ''}.`, 'guild', { place: t.name });
      if (h) repAdd(g, h, g.kind === 'crime' ? -1 : .5);
      for (const o of gOf(g.kind)) if (o !== g && servedBy(o, t)) feud(g, o, 'halls', t); /* moved into another's ground */
    } },
  // contracts: the guilds work for hire, and whoever they work against remembers
  { id: 'guildContract', kind: 'guild', chance: .2, gap: 5, find: () => { const g = pick(W.guilds.filter(x => !x.gone && x.kind !== 'crime')); const p = g && pairsNear(120)[0];
    return p ? { g, a: p[0], b: p[1] } : null; }, run: ({ g, a, b }) => {
      /* the kind of job: what the guild is known for comes to it twice as often */
      const keys = Object.keys(JOBS[g.kind]), wts = keys.map(k => k === g.specialty ? 2 : 1); let r = rnd() * wts.reduce((x, y) => x + y, 0), key = keys[0];
      for (let i = 0; i < keys.length; i++) { r -= wts[i]; if (r < 0) { key = keys[i]; break; } }
      const job = JOBS[g.kind][key](b);
      const cost = g.kind === 'magic' ? pick([' The price emptied a granary.', ' It cost them a year of tribute.', ' They paid in bronze, and paid a great deal.']) : ''; repAdd(g, a, 1);
        repAdd(g, b, -1); if (g.kind === 'magic') a.wealth = Math.max(0, a.wealth - 1);
      say(`${cap(a.name)} hired ${g.name} ${job}.${cost} ${cap(b.name)} did not forget whose side they took.`, 'guild', { g: a.id });
      g.work = g.work || {}; g.work[key] = (g.work[key] || 0) + 1; const total = Object.values(g.work).reduce((x, y) => x + y, 0);
      if (!g.specialty && g.work[key] >= 3 && g.work[key] * 2 >= total) {
        g.specialty = key; g.specialtyY = W.y; say(`By then ${g.name} were known across the island for ${KNOWN_FOR[key]}.`, 'guild'); }
      for (const o of gOf(g.kind)) if (o !== g && o.specialty === key && g.specialty !== key
        && seat(a) && servedBy(o, seat(a))) feud(g, o, 'work', seat(a)); /* took the work another was known for, on its ground */
    } },
  { id: 'guildRefused', kind: 'guild', chance: .06, gap: 30, find: () => { const g = pick(W.guilds.filter(x => !x.gone && x.kind === 'swords'));
    const p = g && pairsNear(120, (a, b) => griev(a, b) >= 1)[0]; return p ? { g, a: p[0], b: p[1] } : null; }, run: ({ g, a, b }) => {
      repAdd(g, a, -1); repAdd(g, b, 1); say(`${cap(a.name)} offered ${g.name} a fortune to turn on ${b.name}, who had hired them first. They refused, and kept the first contract.`,
        'guild'); leave('saying', `"as true as ${g.name}'s word"`, null);
    } },
  { id: 'syndicateCrime', kind: 'guild', chance: .15, gap: 5, find: () => { const g = pick(gOf('crime')); const h = g && pick(live()); return h ? { g, h } : null; }, run: ({ g, h }) => {
      const what = pick({ smugglers: [`ran salt and cloth past ${h.name}'s tolls for a whole season`, `landed a boatload of untaxed bronze under ${h.name}'s own harbour wall`,
        `carried ${h.name}'s runaway bondsmen off the island`], ledger: [`bought up ${h.name}'s debts and called them in all at once`,
        `lent to a young heir of ${h.name} and took his land when he could not pay`, `bought a judge who sat over ${h.name}'s disputes`],
        pens: [`sold forged seals of ${h.name} in three markets`, `forged a will that split a house of ${h.name}`, `copied ${h.name}'s tally-marks and drew their stores dry`],
        road: [`robbed ${h.name}'s tribute on the road`, `sold ${h.name}'s carters protection on their own roads`, `took a toll at a ford ${h.name} said was theirs`],
        fences: [`sold ${h.name}'s stolen bronze back to them`, `bought the silver stolen from ${h.name}'s shrine and would not say who sold it`,
        `paid ${h.name}'s own servants to carry things out of the hall`] }[g.origin] || [`robbed ${h.name}`]);
      repAdd(g, h, -1); h.wealth = Math.max(0, h.wealth - (rnd() < .4 ? 1 : 0)); say(`${cap(g.name)} ${what}.`, 'guild', { g: h.id });
    } },
  { id: 'syndicateWar', kind: 'guild', chance: .05, gap: 25, find: () => { const cs = gOf('crime'); return cs.length >= 2 ? { a: cs[0], b: cs[1] } : null; }, run: ({ a, b }) => {
      if (!feud(a, b, 'streets')) say(`${cap(a.name)} and ${b.name} fought over the same streets again.`, 'guild');
    } },
  { id: 'guildClash', kind: 'guild', chance: .1, gap: 15, find: () => { const t = pick(openT('guildRivalry')); return t ? { t } : null; }, run: ({ t }) => {
      const a = W.guilds.find(g => g.id === t.u1), b = W.guilds.find(g => g.id === t.u2); if (!a || !b || a.gone || b.gone) { close(t); return; }
      const hall = pick([...a.halls, ...b.halls]); const won = rnd() < .5 ? a : b, lost = won === a ? b : a;
      say(pick(a.kind === 'crime' ? [`${cap(won.name)} burned a warehouse ${lost.name} kept at ${T(hall).name}.`,
        `Two of ${lost.name}'s people were found in the water at ${T(hall).name}; everyone knew who had done it.`,
        `${cap(won.name)} paid the watch at ${T(hall).name} to close ${lost.name}'s door.`] : a.kind === 'magic' ? [`${cap(a.name)} and ${b.name} were hired by both sides of the same quarrel, and their workings met over a field nobody could farm for a year after.`, `${cap(won.name)} drew students away from ${lost.name} at ${T(hall).name}.`, `The heads of ${a.name} and ${b.name} met in a contest of workings at ${T(hall).name}; ${won.name} claimed it.`] : [`${cap(a.name)} and ${b.name} both took contracts on the same quarrel and met on the field; ${won.name} came away with the honours.`, `${cap(won.name)} drew members away from ${lost.name} at ${T(hall).name}.`, `A duel between the heads of ${a.name} and ${b.name} was stopped by the town before either fell.`]), 'guild', { place: T(hall).name });
      if (rnd() < .15 && lost.halls.length <= 1 && lost.rival) { lost.gone = W.y; close(t); say(`${cap(lost.name)} broke up; most of its people went over to ${won.name}.`, 'guild'); }
      else if (lost.halls.length > 1 && rnd() < .3) { const h = lost.halls.pop(); won.halls.includes(h) || won.halls.push(h); }
    } },
);
// the watcher's guarantee: by 200 every island has one company, one mages' guild and one syndicate
function guildGuarantee() { if (W.y !== 200) return; for (const k of ['swords', 'magic', 'crime']) if (!gOf(k).length) foundGuild(k, true); }


// ---------- crude works of the first centuries (Laz, 2026-12-09) ----------
// The first groups dug and built things for reasons the history gives them: an earth-fort against a group they feared, a hollow
// for offerings after a hard year, a burrow to hide from raiders, a grave-hall for their houses. They are crude: turf, timber and
// rough-cut rock, low tunnels, few rooms. Later events leave them, give them to another group, or seal them. Own dice, so the
// rest of the history comes out the same as before.
let DS = SEED * 7919 + 11; const drnd = () => ((DS = (DS * 16807) % 2147483647) / 2147483647); const dpick = a => a[Math.floor(drnd() * a.length)];
let KW = {}; try { KW = require('../peoplesim/knobs.js').K; } catch (e) { KW = {}; } const kk = k => KW[k] == null ? 1 : KW[k]; /* the same sliders as the detailed history */
W.works = [];
const KWT = { earthfort: () => kk('war'), offering: () => kk('faith'), refuge: () => Math.max(kk('war'), kk('crime')), gravehall: () => kk('faith'), tidevault: () => kk('trade') };
const recentLog = (kind, yrs, who) => W.log.filter(l => l.kind === kind && W.y - l.y <= yrs && (!who || who.some(n => l.text.includes(n)))).pop();
const CRUDE = {
  earthfort: () => { const ps = []; for (const a of live()) for (const b of live()) if (a !== b && griev(a, b) >= 3 && gdist(a, b) < 45) ps.push([a, b]); const pr = ps.length && dpick(ps);
    if (!pr) return null; const [g, o] = pr;
    return { g, t: seat(g), what: g.people === 'Roduro' ? 'an earth-fort of turf and grown stone dug into the hill, with low rooms under the wall' : 'an earth-fort, a ditch and a turf wall over a warren of low rooms', why: `against ${o.name}`, against: o.name }; },
  offering: () => { const l = recentLog('loss', 10); if (!l) return null; const g = live().find(g => l.text.includes(g.name) || townsOf(g).some(t => l.text.includes(t.name)));
    if (!g) return null; const t = townsOf(g).find(t => l.text.includes(t.name)) || seat(g);
    return { g, t, what: 'a hollow cut into the rock where offerings were left, with a narrow way down to an inner chamber', why: `after the bad years of ${l.y}`, cause: l.text }; },
  refuge: () => { const l = recentLog('fight', 10); if (!l) return null; const g = live().filter(g => l.text.includes(g.name)).pop(); if (!g) return null;
    const t = townsOf(g).find(t => l.text.includes(t.name)) || seat(g);
    return { g, t, what: 'a refuge burrow under the town, tunnels and a cistern where the children and the grain could be hidden', why: `after the fighting of ${l.y}`, cause: l.text }; },
  gravehall: () => { const g = dpick(live().filter(g => g.pop >= 5 && g.houses && g.houses.length)); if (!g) return null;
    return { g, t: seat(g), what: `a grave-hall cut into the hillside for the dead of the ${(h => /Line$/.test(h) ? h : h + ' house')(dpick(g.houses))}, its niches rough and close together`,
      why: 'to keep the founding houses together in death' }; },
  tidevault: () => { const g = dpick(live().filter(g => g.people === 'Horaro')); if (!g) return null; const t = townsOf(g).find(t => ['harbour', 'fishing'].includes(t.kind)) || seat(g);
    return { g, t, what: 'a store cut into the sea cliff, reached at low tide, with rooms above the waterline', why: 'to keep the catch and the boat-gear from the storms' }; },
};
function crudeWorks() {
  for (const w of W.works.filter(w => w.state === 'inUse')) { const t = W.towns.find(t => t.name === w.town), g = W.groups.find(g => g.name === w.group);
    const end = (state, text) => { w.state = state; w.layers.push({ y: W.y, t: text }); };
    if (t && t.ruin) end('left', `left when ${t.name} was ${(t.notes.slice(-1)[0] || 'abandoned').replace(/ in \d+.*$/, '')}`);
    else if ((!g || g.gone) && t && W.groups.find(x => x.id === t.holder && !x.gone)) { const h = W.groups.find(x => x.id === t.holder);
      w.layers.push({ y: W.y, t: `passed to ${h.name} when ${w.group} came to an end` }); w.group = h.name; w.holder = h.name; }
    else if (!g || g.gone) end('left', `left empty when ${w.group} came to an end`);
    else if (t && t.holder !== g.id && W.groups.find(x => x.id === t.holder)) { const h = W.groups.find(x => x.id === t.holder); if (drnd() < .5) { w.holder = h.name;
      w.layers.push({ y: W.y, t: `taken over by ${h.name} along with ${t.name}` }); w.group = h.name; } else end('left', `left when ${t.name} passed to ${h.name}`); }
    else if (w.kind === 'earthfort' && w.against && !live().some(o => o.name === w.against && griev(g, o) >= 1.5) && drnd() < .3) end('left',
      `left to the grass once the quarrel with ${w.against} cooled`);
    else if (!w.realm && drnd() < .02) end('sealed', `sealed by ${w.group}, and no one went down again`);
    if (w.state !== 'inUse') say(`${cap(w.what.replace(/,.*$/, ''))} near ${w.town} was ${w.layers[w.layers.length - 1].t.replace(/^sealed by .*?,/, 'sealed,').replace(/^taken over by/,
      'taken over by')}.`, 'place'); }
  const opts = Object.keys(CRUDE).map(k => [k, CRUDE[k]()]).filter(([k,
    r]) => r && r.t && !W.works.some(w => w.kind === k && w.town === r.t.name) && W.works.filter(w => w.kind === k).length < Math.max(1, Math.round(2 * KWT[k]())));
  if (!opts.length) return; const wsum = opts.reduce((a, [k]) => a + KWT[k](), 0); if (drnd() >= .14 * wsum / Math.max(1, opts.length)) return;
  let rr = drnd() * wsum, ch = opts[0]; for (const o of opts) { if ((rr -= KWT[o[0]]()) < 0) { ch = o; break; } } const [k, r] = ch;
  say(`${r.g.name} made ${r.what.replace(/,.*$/, '')} near ${r.t.name}, ${r.why}.`, 'place');
  W.works.push({ id: 'b' + W.works.length, y: W.y, kind: k, crude: true, group: r.g.name, people: r.g.people, town: r.t.name, x: r.t.x, ty: r.t.y, what: r.what, why: r.why,
    against: r.against || null, state: 'inUse', layers: [{ y: W.y, t: `${r.g.name} made ${r.what}, ${r.why}` }] });
}

// ---------- the politics of the age: groups gather others, and a realm may rise (Laz, 2026-12-09; no nudging, 2026-12-18) ----------
// From about year 80 groups take towns from neighbours they have a grudge with, take in groups hurt by a hard year as sworn
// houses, join with houses they married into, lead neighbours against a common enemy, and take in broken remnants. Any group
// may make these moves, at the same rate in every age (Laz, 2026-12-18: "let the dice fall where they may"; nothing pushes the
// island toward one power). A realm (an empire, a crown, a league or a high seat) is proclaimed only if a power really comes to
// hold the island's weight, and two rivals may each hold half. Many worlds have none. The realm's name, form and the ruler's title
// come from how it was made and who made it, and its seat becomes the capital. A realm lives: it builds, and rivals may fight.
let FS = SEED * 31337 + 3; const frnd = () => ((FS = (FS * 16807) % 2147483647) / 2147483647); const fpick = a => a.length ? a[Math.floor(frnd() * a.length)] : null;
W.realms = []; const lastMoves = [];
const lordOf = g => g.lord != null ? G(g.lord) : null;
const vassalsOf = g => live().filter(v => v.lord === g.id);
const topOf = g => { let x = g, i = 0; while (x.lord != null && G(x.lord) && !G(x.lord).gone && i++ < 5) x = G(x.lord); return x; };
const power = g => g.pop + 1.5 * townsOf(g).length + (g.wealth || 0) * .5;
const bloc = g => power(g) + vassalsOf(g).reduce((s, v) => s + power(v) * .7, 0);
const blocTowns = g => townsOf(g).length + vassalsOf(g).reduce((s, v) => s + townsOf(v).length, 0);
const allTowns = () => W.towns.filter(t => !t.ruin).length;
const realmOf = g => W.realms.find(r => !r.ended && r.group === topOf(g).id);
const freeOf = g => g.lord == null || !G(g.lord) || G(g.lord).gone;
const near = (a, b, mi = 60) => gdist(a, b) < mi || live().filter(x => x !== a).sort((x, y) => gdist(a, x) - gdist(a, y)).slice(0, 3).includes(b);
const recentHurt = g => W.log.some(l => W.y - l.y <= 10 && (l.kind === 'loss' || l.kind === 'fight') && (l.text.includes(g.name) || townsOf(g).some(t => l.text.includes(t.name))));
const PEOPLE_FORM = { /* name templates, form and title, by people and by how the realm was made */
  Roduro: { conquest: [['the Stone Crown of {s}', 'the Iron Seat of {s}', 'the Empire of {s}', 'the Hill-Throne of {s}'], 'empire', ['Crowned Elder', 'Stone-King', 'High Elder']],
    union: [['the Wedded Houses of {s}', 'the Joined Hearths of {s}', 'the Kingdom of {s}'], 'kingdom', ['First Elder', 'Hearth-King']], league: [['the High Seat of {s}',
    'the Sworn League of {s}', 'the Shield of {s}'], 'high seat', ['High Elder', 'War-Elder']], fealty: [['the Realm of {s}', 'the Oath-Lands of {s}', 'the Elderdom of {s}',
    'the Sworn Hearths of {s}'], 'kingdom', ['Lord Elder', 'Oath-Lord']] },
  Horaro: { conquest: [['the Sea-Throne of {s}', 'the Reef Empire of {s}', 'the Wave-Crown of {s}', 'the Salt Empire of {s}'], 'empire', ['Sea-Lord', 'Reef-King']],
    union: [['the Joined Lines of {s}', 'the Kingdom of the Lines', 'the Netted Kingdom of {s}', 'the Kingdom of {s} and the Shore'], 'kingdom', ['First of the Lines']],
    league: [['the Tide League of {s}', 'the League of the Waters', 'the Harbour League of {s}', 'the Oar-League of {s}', 'the Fleet of {s}'], 'league', ['Tide-Speaker', 'Fleet-Lord']],
    fealty: [['the Compact of {s}', 'the Harbour-Realm of {s}', 'the Sworn Shore of {s}', 'the Anchor-Realm of {s}'], 'compact', ['Harbour-Lord', 'Sea-Lord']] },
};
function proclaim(g, how, twin) {
  let F = (PEOPLE_FORM[g.people] || PEOPLE_FORM.Roduro)[how] || PEOPLE_FORM.Roduro.fealty; const s = seat(g).name;
  const name = named(fpick(F[0].filter(n => !W.realms.some(r => r.name === n.replace('{s}', s)))).replace('{s}', s)); const ruler = person(g.people, houseOf(g)); F = [name, F[1], fpick(F[2])];
  const tr = twin && realmOf(twin); const r = { id: 'r' + W.realms.length, name, form: F[1], title: F[2], how, group: g.id, groupName: g.name, people: g.people, capital: s, y: W.y,
    founder: ruler, vassals: vassalsOf(g).map(v => v.name), rival: tr ? tr.name : null };
  if (tr) tr.rival = name;
  W.realms.push(r);
  const vs = vassalsOf(g).map(v => v.name);
  const J = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0] || '';
  const HOW = { conquest: `after years of war had brought ${vs.length ? J(vs) + ' to heel' : 'its neighbours\' towns under its rule'}`,
    union: 'when the houses joined by marriage swore to one hearth',
    league: vs.length ? `when ${J(vs)} swore to follow it against a common enemy` : 'when its neighbours looked to it against a common enemy',
    fealty: new Set(vs).size > 1 ? `when ${J([...new Set(vs)])} had sworn fealty one by one` : vs.length ? `when ${vs[0]} swore fealty` : 'when its neighbours came to depend on it' };
  say(`${ruler} of ${g.name} was hailed ${F[2]} at ${s}, ${HOW[how]}; from then on it was ${name}${twin ? `, and it faced ${realmOf(twin) ? realmOf(twin).name : twin.name} as an equal` : ''}.`, 'place', { short: 'the founding of ' + name });
  leave('realm', `${name}, proclaimed at ${s} in ${W.y}`, [g, ...vassalsOf(g)]);
  return r;
}
// the moves; each returns a candidate {w, run} or null
const MOVES = {
  conquest: a => { const bs = live().filter(b => b !== a && freeOf(b) && topOf(b) !== a && near(a, b) && power(b) < power(a) * 1.05 && townsOf(b).length >= 1 && (griev(a,
    b) >= 1.5 || griev(b, a) >= 2.5)); const b = fpick(bs); if (!b) return null;
    return { w: (1 + griev(a, b)) * kk('war'), run: () => { const t = townsOf(b).filter(t => t.id !== b.seat).sort((x, y) => dist(x, seat(a)) - dist(y, seat(a)))[0];
      if (!t) { if (frnd() < .5) { b.lord = a.id; R(a, b).ties.add('fealty');
        say(`${cap(b.name)}, beaten back to the walls of ${seat(b).name}, knelt to ${a.name} rather than be destroyed.`, 'fight', { short: 'the submission of ' + W.y }); addGriev(b, a, 3);
        leave('grudge', `${b.name} knelt to ${a.name} at sword-point in ${W.y}`, [a, b]); } else { for (const t2 of townsOf(b)) t2.holder = a.id; b.gone = true;
        say(`${cap(a.name)} took ${seat(b).name}, the last town of ${b.name}, and ${b.name} was no more.`, 'fight', { short: 'the fall of ' + seat(b).name });
        leave('grudge', `the families of ${b.name} remember that ${a.name} ended them in ${W.y}`, [a]); } return; }
      t.holder = a.id; t.notes.push(`taken by ${a.name} from ${b.name} in ${W.y}`);
        say(`${cap(a.name)} ${fpick(['marched on', 'besieged and took', 'stormed', 'starved out and took'])} ${t.name}, and ${b.name} could not take it back.`, 'fight', { place: t.name,
        short: 'the fighting of ' + W.y }); addGriev(b, a, 3); leave('grudge', `${b.name} want ${t.name} back; ${a.name} took it in ${W.y}`, [a, b]); } }; },
  fealty: a => { const bs = live().filter(b => b !== a && freeOf(b) && !vassalsOf(b).length && near(a, b) && power(b) < power(a) * .9 && (recentHurt(b) || (R(a,
    b).ties.has('marriage') || R(a, b).trust >= 2) || live().some(c => c !== a && c !== b && griev(b, c) >= 3))); const b = fpick(bs); if (!b) return null;
    const fear = live().filter(c => c !== a && c !== b && griev(b, c) >= 3)[0];
    return { w: 1.5 * Math.sqrt(kk('ambition')), run: () => { b.lord = a.id; R(a, b).ties.add('fealty'); R(a, b).trust += 1;
      say(fear ? `Fearing ${fear.name}, ${b.name} swore fealty to ${a.name}, who promised to stand with them.` : `After the hard years, ${b.name} swore fealty to ${a.name} for grain and protection, and sent spears when called.`, 'bond', { short: 'the oath of ' + W.y });
      leave('tie', `${b.name} swore fealty to ${a.name} in ${W.y}`, [a, b]); } }; },
  union: a => { const bs = live().filter(b => b !== a && freeOf(b) && b.people === a.people && R(a, b).ties.has('marriage') && griev(a, b) < 2 && griev(b, a) < 2 && power(b) <= power(a));
    const b = fpick(bs); if (!b) return null;
    return { w: 2 * kk('peace'), run: () => { const heir = person(a.people, houseOf(a)); for (const t of townsOf(b)) t.holder = a.id; for (const v of vassalsOf(b)) v.lord = a.id;
      a.pop = Math.min(9, a.pop + Math.ceil(b.pop / 2)); a.houses = [...new Set([...(a.houses || []), ...(b.houses || [])])]; b.gone = true;
      say(`${heir}, child of the marriage between ${a.name} and ${b.name}, inherited both; the two became one under ${a.name}.`, 'bond', { short: 'the joining of ' + W.y });
        leave('tie', `${a.name} and ${b.name} were joined by marriage and inheritance in ${W.y}`, [a]); } }; },
  league: a => { const foe = live().filter(c => c !== a && topOf(c) !== a && live().filter(b => b !== a && b !== c && freeOf(b) && near(a, b) && griev(b, c) >= 2.5).length >= 1).sort((x,
    y) => bloc(y) - bloc(x))[0];
    const threat = foe ? null : W.log.filter(l => W.y - l.y <= 15 && ['loss',
      'fight'].includes(l.kind) && /raid|killed|attack|burn|fled|plague|failed|flood|drown|starv|took|marched/i.test(l.text)).pop();
    const bs = live().filter(b => b !== a && freeOf(b) && !vassalsOf(b).length && near(a, b) && power(b) < power(a) && (foe ? griev(b, foe) >= 2.5 : !!threat)).slice(0, 2);
      if (!bs.length || (!foe && !threat)) return null;
    return { w: 1.2 * (foe ? 1.5 : 1), run: () => { for (const b of bs) { b.lord = a.id; R(a, b).ties.add('fealty'); R(a, b).trust += 2; }
      say(`${cap(bs.map(b => b.name).join(' and '))} swore to follow ${a.name} as war-leader against ${foe ? foe.name : 'whoever might bring ' + (threat.short
        || (threat.kind === 'loss' ? 'the hard years of ' + threat.y : 'the fighting of ' + threat.y)) + ' again'}, and did not take the oath back when it was over.`, 'bond',
        { short: 'the league of ' + W.y });
      for (const b of bs) leave('tie', `${b.name} swore to follow ${a.name} in ${W.y}`, [a, b]); if (foe) for (const b of [a, ...bs]) addGriev(foe, b, 1); } }; },
  // first steps that later moves can build on: a border quarrel, a marriage between leading houses, good years for the strong
  quarrel: a => { const b = fpick(live().filter(b => b !== a && topOf(b) !== a && near(a, b) && griev(a, b) < 1.5 && !R(a, b).ties.has('marriage'))); if (!b) return null;
    return { w: .8 * kk('infighting'), pre: true, run: () => { const t = fpick(townsOf(b)) || seat(b);
      const what = fpick([`herders of ${a.name} and ${b.name} fought over the high pastures between ${seat(a).name} and ${t.name}`,
      `${b.name} turned back ${a.name}'s carts at ${t.name} and kept the goods`, `a son of ${a.name} was killed in a brawl at ${t.name}, and ${b.name} would not give up the one who did it`,
      `${a.name} and ${b.name} both claimed the woods between their towns, and moved the boundary stones by night`]);
      say(cap(what) + '.', 'fight', { short: 'the quarrel of ' + W.y }); addGriev(a, b, 2); addGriev(b, a, 1); } }; },
  match: a => { const b = fpick(live().filter(b => b !== a && b.people === a.people && freeOf(b) && near(a, b) && !R(a, b).ties.has('marriage') && griev(a, b) < 1 && griev(b, a) < 1));
    if (!b) return null;
    return { w: .8 * kk('peace'), pre: true, run: () => { R(a, b).ties.add('marriage'); R(a, b).trust += 1;
      say(`The heir of ${a.name} married a daughter of ${b.name}${fpick([', and the feast went on for nine days', '; the bride brought a dowry of land', ', sealing an old friendship',
      ', though some in both houses grumbled'])}.`, 'bond', { short: 'the marriage of ' + W.y }); } }; },
  prosper: a => (frnd() < .6 ? { w: .6, pre: true, run: () => { a.wealth = (a.wealth || 0) + 1; a.pop = Math.min(9, a.pop + 1);
    say(cap(fpick([`${a.name} had a run of good harvests, and families from elsewhere came to settle in ${seat(a).name}`,
    `a rich seam was found in ${a.name}'s hills, and ${seat(a).name} grew`, `trade made ${a.name} rich, and its halls filled`])) + '.', 'place'); } } : null),
  absorb: a => { const bs = live().filter(b => b !== a && near(a, b, 40) && (townsOf(b).length <= 1 && b.pop <= 2) && (freeOf(b) || b.lord === a.id)); const b = fpick(bs); if (!b) return null;
    return { w: 1.5, run: () => { for (const t of townsOf(b)) t.holder = a.id; b.gone = true; a.pop = Math.min(9, a.pop + 1);
      say(`What was left of ${b.name} came under ${a.name}${b.lord === a.id ? ', ending their sworn line' : ''}; their families took ${a.name}'s name within a generation.`, 'bond',
        { short: 'the taking-in of ' + W.y }); } }; },
};
function realmFates() {
  if (W.y < 80) return;
  for (const r of W.realms.filter(r => !r.ended)) { const g = G(r.group); if (!g || g.gone) { r.ended = W.y; say(`${cap(r.name)} came apart when ${r.groupName} came to an end.`, 'fight'); } }
  // the leading powers: free groups by bloc
  const tops = live().filter(freeOf).sort((x, y) => bloc(y) - bloc(x)); const tot = live().filter(freeOf).reduce((s, g) => s + bloc(g), 0) || 1;
  const a0 = tops[0], b0 = tops[1]; if (!a0) return;
  const twin = b0 && bloc(b0) / tot >= .28 && bloc(a0) / bloc(b0) < 1.5 && (griev(a0, b0) + griev(b0, a0) >= 1 || gdist(a0, b0) > 60);
  // proclaim when a power holds the island's weight (or both twins hold their halves)
  for (const g of twin ? [a0, b0] : [a0]) if (!realmOf(g) && W.y >= 110) { const share = blocTowns(g) / allTowns(), need = twin ? .26 : .5;
    if (share >= need && (vassalsOf(g).length >= 1 || share >= .6)) { const counts = {};
      for (const m of lastMoves.filter(m => m.g === g.id && !['quarrel', 'match', 'prosper'].includes(m.k))) counts[m.k] = (counts[m.k] || 0) + 1;
      const how = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]; proclaim(g, how ? (how[0] === 'absorb' ? 'union' : how[0]) : 'fealty', twin ? (g === a0 ? b0 : a0) : null); } }
  // a rival realm may rise in answer to the first, if a second power has gathered its own sworn neighbours
  if (W.realms.some(r => !r.ended) && W.realms.filter(r => !r.ended).length < 2) { const c = tops.find(x => !realmOf(x) && vassalsOf(x).length >= 1 && blocTowns(x) / allTowns() >= .22
    && W.realms.every(r => r.ended || gdist(x, G(r.group)) > 40)); if (c && frnd() < .35) { const first = W.realms.find(r => !r.ended); const counts = {};
    for (const m of lastMoves.filter(m => m.g === c.id && !['quarrel', 'match', 'prosper'].includes(m.k))) counts[m.k] = (counts[m.k] || 0) + 1;
    const how = Object.entries(counts).sort((x, y) => y[1] - x[1])[0]; const r2 = proclaim(c, how ? (how[0] === 'absorb' ? 'union' : how[0]) : 'league', G(first.group));
    first.rival = r2.name; r2.rival = first.name; addGriev(c, G(first.group), 1.5); addGriev(G(first.group), c, 1.5); } }
  // a move of ordinary politics, at the same rate in every age; any free group may make it, the stronger a little more often
  if (frnd() >= .35) return;
  const g = (() => { const w = tops.map(x => Math.sqrt(Math.max(.5, bloc(x)))); let t = frnd() * w.reduce((s, v) => s + v, 0); for (let i = 0; i < tops.length;
    i++) if ((t -= w[i]) < 0) return tops[i]; return tops[tops.length - 1]; })();
  const opts = Object.entries(MOVES).map(([k, f]) => { if (lastMoves.length && lastMoves[lastMoves.length - 1].k === k && lastMoves[lastMoves.length - 1].g === g.id) return null;
    const c = f(g); return c ? [k, c] : null; }).filter(Boolean)

  const real = opts.filter(([, c]) => !c.pre), use = real.length && frnd() < .75 ? real : opts;
  if (!use.length) return; const tw = use.reduce((s, [, c]) => s + c.w, 0); let rr = frnd() * tw, ch = use[0];
  for (const o of use) { if ((rr -= o[1].w) < 0) { ch = o; break; } }
  ch[1].run(); lastMoves.push({ k: ch[0], g: g.id, y: W.y }); W.fateMoves = lastMoves;
  // rival realms may settle it in a great war, or may not
  { const rs = W.realms.filter(r => !r.ended); if (rs.length >= 2 && frnd() < .05 * kk('war')) { const [x, y] = rs.map(r => G(r.group));
    const win = bloc(x) * (.7 + frnd() * .6) >= bloc(y) * (.7 + frnd() * .6) ? x : y, lose = win === x ? y : x; const rl = realmOf(lose), rw = realmOf(win);
    rl.ended = W.y; lose.lord = win.id; for (const v of vassalsOf(lose)) v.lord = win.id;
      say(`The long rivalry between ${rw.name} and ${rl.name} ended in war; ${lose.name} knelt at ${rw.capital}, and ${rl.name} was folded into ${rw.name}.`, 'fight',
      { short: 'the great war of ' + W.y }); addGriev(lose, win, 4); leave('grudge', `${lose.name} remember that ${rl.name} was ended by ${win.name} in ${W.y}`, [win, lose]); } }
}
// a realm builds: border forts, road stations, a hall of records, its founder's tomb (they become ruins later)
function realmWorks() {
  for (const r of W.realms.filter(r => !r.ended && W.y - r.y >= 10)) { if (frnd() >= .08 * Math.sqrt(kk('craft'))
    || W.works.filter(w => w.realm === r.name).length >= Math.round(3 * Math.sqrt(kk('craft')))) continue; const g = G(r.group); if (!g || g.gone) continue;
    const K4 = [['realmfort', () => { const v = fpick(live().filter(o => topOf(o) !== g && near(g, o, 70)));
      const t = v && fpick(townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(x, seat(v)) - dist(y, seat(v))).slice(0, 2));
      return t && { t, what: `a border fort, a squared keep over cellars and cisterns`, why: `to watch ${v.name}` }; }],
      ['waystation', () => { const t = fpick(townsOf(g).filter(t => t.id !== g.seat));
        return t && { t, what: `a road station with stables, a strongroom and cellars cut beneath`, why: `on the road from ${r.capital}` }; }],
      ['records', () => (!W.works.some(w => w.kind === 'records' && w.realm === r.name) ? { t: seat(g),
        what: `a hall of records cut under ${r.capital}, where the realm kept its oaths, grants and tallies`, why: `so that every oath sworn to the ${r.title} was kept` } : null)],
      ['royaltomb', () => (!W.works.some(w => w.kind === 'royaltomb' && w.realm === r.name) && W.y - r.y >= 25 ? { t: seat(g),
        what: `the tomb of ${/^First/.test(r.title) ? 'the founding ' + r.title : 'the first ' + r.title}, ${r.founder}, cut into the hill above ${r.capital}`,
        why: `to honour the founder of ${r.name}` } : null)]];
    const opts = K4.map(([k, f]) => [k, f()]).filter(x => x[1] && !W.works.some(w => w.kind === x[0] && w.town === x[1].t.name)); const ch = fpick(opts); if (!ch) continue; const [k, x] = ch;
    W.works.push({ id: 'b' + W.works.length, y: W.y, kind: k, crude: false, realm: r.name, style: 'realm', group: g.name, people: g.people, town: x.t.name, x: x.t.x, ty: x.t.y, what: x.what,
      why: x.why, state: 'inUse', layers: [{ y: W.y, t: `${r.name} built ${x.what}, ${x.why}` }] });
    say(`${cap(r.name)} built ${x.what.replace(/,.*$/, '').replace(/ with .*$/, '')}${['records', 'royaltomb'].includes(k) ? '' : ' at ' + x.t.name}.`, 'place'); }
}

// ---------- run ----------
setup();
const start = { groups: W.groups.map(g => ({ name: g.name, people: g.people, towns: townsOf(g).map(t => t.name) })), quarrels: W.legacy.filter(l => l.kind === 'grudge').map(l => l.text) };
// ---------- villages (Dec 2026): the farms, fishing hamlets and herding villages that feed each town ----------
// Not towns: each belongs to the town it feeds and to whoever holds that town. A town grows villages as it ages; fights at a town
// can burn one; burned ones are often settled again a generation later; a town left empty takes its villages with it.
W.villages = [];
const VPRE = ['Ash', 'Birch', 'Bram', 'Chitter', 'Dun', 'Elm', 'Fern', 'Slink', 'Heath', 'Hazel', 'Shell', 'Kettle', 'Lamp', 'Lea', 'Mill', 'Moss', 'Nether', 'Bean', 'Pen', 'Rock', 'Sedge',
  'Sorrel', 'Thorn', 'Wick', 'Yarrow', 'Clay', 'Cress', 'Dock', 'Blue', 'Gorse', 'Hay', 'Marl', 'Nut', 'Pod', 'Rush', 'Sallow', 'Tansy', 'Whin', 'Barrow', 'Bent', 'Brook', 'Ditch', 'Glow',
  'Hollin', 'Kiln', 'Linden', 'Mallow', 'Orchard', 'Pool', 'Quern', 'Ridge', 'Sweet', 'Teasel', 'Withy', 'Bracken', 'Cowl', 'Ember', 'Furrow', 'Gleaning', 'Harrow'];
const VSUF = ['ley', 'by', 'thorpe', 'ton', 'cote', 'hope', 'low', 'worth', 'hay', 'stoke', 'den', 'well', 'bury', 'croft', 'hithe', 'more', 'side', 'end', 'stow', 'wold'];
const villageName = horaro => { if (horaro) return horaroTown(); for (let i = 0; i < 200; i++) { const p = pick(VPRE), q = pick(VSUF), n = p + q;
  if (p.toLowerCase().endsWith(q[0]) && q.length < 3) continue; if (!usedNames.has(n) && !ENGLISH.has(n)) { usedNames.add(n); return n; } } return pick(VPRE) + pick(VSUF) + ' Green'; };
const VSITES = () => SITES.filter(s => s.kind === 'farm' && !s.used);
function growVillages() {
  for (const t of W.towns) { if (t.ruin) continue; const mine = W.villages.filter(v => v.town === t.id && !v.gone);
    const want = Math.min(4, 1 + Math.floor((W.y - t.founded) / 50) + (t.market ? 1 : 0)); if (mine.length >= want || rnd() >= .14) continue;
    const g = W.groups.find(x => x.id === t.holder); const hor = (t.peoples || []).includes('Horaro') && !(t.peoples || []).includes('Roduro');
    const s = shuffle(VSITES().filter(s => dist(s, t) <= 15 && dist(s, t) >= 3 && !W.towns.some(o => !o.ruin && dist(o, s) < 4) && !W.villages.some(v => !v.gone && dist(v, s) < 4)))[0];
      if (!s) continue;
    s.used = true; const v = { id: 'v' + W.villages.length, name: villageName(hor), x: s.x, y: s.y, what: s.what, town: t.id, holder: t.holder, founded: W.y, notes: [], gone: false, burned: null };
    W.villages.push(v); if (rnd() < .35) say(pick([`Families from ${t.name} cleared ${s.what} nearby and called the new village ${v.name}.`,
      `${v.name} was settled from ${t.name}, on ${s.what}.`, `A new village, ${v.name}, grew up on ${s.what} to feed ${t.name}.`]), 'place'); }
  // fights burn villages; burned villages come back; a town left empty takes its villages with it
  const fights = W.log.filter(l => l.y === W.y && (l.kind === 'fight' || l.kind === 'loss' || (l.kind === 'arc' && /\b(raid|burn|attack|war|sack|torch)/i.test(l.text))));
  for (const f of fights) { const named = live().filter(g => f.text.includes(g.name.replace(/^the /, ''))); let t = W.towns.find(x => !x.ruin && (x.name === f.place || f.text.includes(x.name)));
    if (!t && named.length >= 2) { const [a, b] = shuffle(named); t = townsOf(b).sort((x, y) => dist(x, seat(a)) - dist(y, seat(a)))[0]; } if (!t) continue;
      const v = shuffle(W.villages.filter(v => v.town === t.id && !v.gone && !v.burned))[0]; if (v && rnd() < .4) { v.burned = W.y; v.notes.push(`burned in ${W.y}`);
      say(`In the trouble at ${t.name}, the village of ${v.name} was burned.`, 'place'); } }
  for (const v of W.villages) { if (v.gone) continue; const t = W.towns[v.town];
    if (t.ruin) { const n = W.towns.filter(o => !o.ruin && o.holder === t.holder && dist(o, v) < 18).sort((a, b) => dist(a, v) - dist(b, v))[0]; if (n) { v.town = n.id;
    v.notes.push(`fed ${n.name} after ${t.name} was left in ${W.y}`); } else { v.gone = true; v.notes.push(`emptied in ${W.y} with ${t.name}`); } continue; }
    v.holder = t.holder; if (v.burned && W.y - v.burned >= 10 && rnd() < .2) { v.notes.push(`settled again in ${W.y}`); v.burned = null; } }
}
// towns grow too: a group with people to spare sends them out to found a new town
function growTowns() { const nT = W.towns.filter(t => !t.ruin).length, ch = nT < 16 ? .04 : nT < 21 ? .018 : nT < 26 ? .008 : 0;
  /* the island fills toward about twenty towns by the time the record begins */
  for (const g of live()) { if (g.pop < 5 || townsOf(g).length >= 1 + Math.floor(g.pop / 2) || rnd() >= ch) continue;
  const s = freeSites(['valley', 'grain', 'pasture', 'timber', 'lakefish', 'fishing', 'harbour', 'stone', 'ore', 'salt'].filter(k => g.people === 'Horaro' ? ['fishing', 'harbour',
    'lakefish', 'salt'].includes(k) : true), seat(g), 40).filter(s => !W.villages.some(v => !v.gone && dist(v, s) < 4))[0]; if (!s) continue;
  const t = found(s, g, 'founded by families from ' + seat(g).name); g.pop -= 1;
    say(pick([`${cap(g.name)} sent families out from ${seat(g).name} to found ${t.name}.`, `Younger households of ${g.name} built a new town at ${t.name}.`]), 'place'); } }

for (W.y = 5; W.y <= 300; W.y += 5) {
  for (const g of live()) if (rnd() < .25) g.pop = Math.min(9, g.pop + 1);
  let n = 0;
  for (const ev of shuffle(BANK)) { if (n >= 2) break; if (ev.once === 'world' && W.done['once:' + ev.id]) continue; if (W.y - (W.done['last:' + ev.id] ?? -99) < (ev.gap ?? 15)) continue;
    if (rnd() >= ev.chance) continue; JIT = n === 0 ? 2 + Math.floor(rnd() * 3) : Math.floor(rnd() * 2); const base = W.y; W.y = base - JIT; const b = ev.find(); if (!b) { W.y = base;
    continue; } const before = W.log.length; ev.run(b); W.y = base; if (W.log.length > before) { n++; W.done['last:' + ev.id] = W.y; W.done['once:' + ev.id] = 1; } }
  runArcs();
  guildGuarantee();
  crudeWorks();
  realmFates();
  realmWorks();
  growTowns(); growVillages();
  for (const k in W.rel) for (const id in W.rel[k].griev) W.rel[k].griev[id] *= .985; /* old grudges fade slowly unless fed */
}

// ---------- write ----------
const md = [`# The island before the record, seed ${SEED}`, '', '## How it began', ''];
md.push(`The Roduro have always lived here. When the story begins there were ${start.groups.filter(g => g.people === 'Roduro').length} Roduro groups, with Horaro boat families beside them:`, '');
for (const g of start.groups) md.push(`- **${cap(g.name)}** (${g.people}): ${g.towns.join(', ')}.`);
md.push('', 'Old quarrels already stood between some of them:', '', ...start.quarrels.map(q => '- ' + cap(q) + '.'), '');
const ERAS = [[1, 100, 'The first century'], [101, 200, 'The second century'], [201, 300, 'The third century']];
for (const [a, b, n] of ERAS) { md.push(`## ${n} (years ${a}–${b})`, '');
  for (const l of W.log.filter(l => l.y >= a && l.y <= b).sort((x, y) => x.y - y.y)) md.push(`- **${l.y}.** ${l.text}`); md.push(''); }
for (const x of W.stories) if (x.id === 'brothers' && !x.st.mend && false) { const g = G(x.st.g), n = G(x.st.n);
  if (g && n && (R(g, n).ties.has('marriage') || R(g, n).ties.has('oath')) && griev(g, n) < 1 && griev(n, g) < 1) x.st.healedLate = true; }
if (W.stories.length) { md.push('## The stories every child knows', ''); for (const x of W.stories) { const lesson = typeof x.def.lesson === 'function' ? x.def.lesson(x.st) : x.def.lesson;
  md.push(`### ${x.def.title(x.st)}`, '', (x.st.beats || []).join(' '), '', `*The lesson: ${lesson}.*`, ''); } md.push(''); }
md.push('## What year 300 inherits', '');
{ const open = W.arcs.filter(a => a.active && a.step > 0);
  const UNF = { healer: 'a promise made to a healer has not yet been kept or broken', lovers: 'two lovers from feuding families have run away together',
  tender: 'a Stone Tender refused to grow a war-wall', omen: 'a Qotiro priestess has given a warning', gift: 'a Horaro gift was paid for in coin',
  poison: 'a seat was taken after a suspicious death at a feast', wall: 'a town has shut its gates to strangers', vigil: 'a widow\'s vigil is newly remembered',
  vow: 'a vow to the gods is not yet paid', students: 'two children of feuding families are friends at a Ṭaḍoro school', guest: 'the killing of a guest is still unpunished',
  deepMine: 'the hollow under the mine lies open', stranger: 'the strangers taken in have not yet repaid their hosts, nor forgotten who turned them away',
  brothers: 'the two houses sprung from brothers are still quarrelling', oath: 'an oath sworn on the stones has not yet been tested',
  famine: 'those who shut their granaries in the famine have not yet been tested by hunger', lie: 'a forged deed has not yet been found out',
  founder: 'the songs about an old founder are still growing', boast: 'a proud boast is still waiting for its answer', vengeance: 'a blood feud between two houses is still running' };
  const TH = { debt: t => `${G(t.debtor).name} have not repaid ${G(t.lender).name} for the grain of ${t.y < 0 ? 'the old days' : t.y}`,
  adopted: t => `the Qotiro family taken into ${G(t.g).name} in ${t.y} is growing up`, shrine: t => `the shrine at ${T(t.town).name} is still young`,
  forgery: t => `the deed ${G(t.a).name} produced in ${t.y} has not been tested`, blood: t => `${G(t.b).name} have not answered the killing of ${t.dead}`,
  split: t => `${G(t.b).name}, split from ${G(t.a).name} in ${t.y}, have not made peace with them`, hostage: t => `${t.child} is still being raised among ${G(t.b).name}`,
  loan: t => `${G(t.b).name} still hold ${t.what}, lent by ${G(t.a).name}` };
  const ths = W.threads.filter(t => t.open && TH[t.kind] && ['debtor', 'lender', 'g', 'a',
    'b'].every(k => t[k] == null || (G(t[k]) && !G(t[k]).gone)) && !(t.town != null && T(t.town).ruin)).map(t => TH[t.kind](t));
  const all = [...open.map(a => UNF[a.id]), ...ths]; if (all.length) md.push(`**Still unfolding** (the detailed history picks these up): ${all.join('; ')}.`, ''); }
for (const g of live()) {
  md.push(`**${cap(g.name)}** (${g.people}). Towns: ${townsOf(g).map(t => t.name + (t.id === g.seat ? ' (seat)' : '')).join(', ')}.`);
  if (g.customs.length) md.push(`- Customs: ${g.customs.join('; ')}.`);
  if (g.ties.length) md.push(`- Ties: ${g.ties.join('; ')}.`);
  const gr = live().filter(o => o !== g && griev(g,
    o) >= .8).map(o => { const why = W.legacy.filter(l => l.kind === 'grudge' && l.who.includes(g.name) && l.who.includes(o.name) && (l.text.startsWith(g.name)
    || /^a |^the .* and .*, sprung|between/i.test(l.text))).pop(); const rw = (R(g, o).why || {})[g.id];
    return `${o.name} (${griev(g, o) >= 3 ? 'bitter' : 'wary'}${why ? ': ' + why.text : rw ? ': ' + (/\(\d+\)$/.test(rw) ? rw : 'since ' + rw) : ': old quarrels over grazing and slights'})`;
    }); if (gr.length) md.push(`- Grudges against: ${gr.join(', ')}.`);
  md.push('');
}
for (let i = W.legacy.length - 1; i >= 0; i--) if (W.legacy.findIndex(l => l.text === W.legacy[i].text) !== i) W.legacy.splice(i, 1);
{ const isl = W.legacy.filter(l => l.kind === 'custom' && !l.who.length); if (isl.length) md.push(`**Island-wide customs:** ${isl.map(l => l.text).join('; ')}.`, ''); }
const LK = { debt: 'Old debts', holy: 'Holy places and days', saying: 'Sayings', object: 'Things kept', claim: 'Disputed claims', tie: 'Old arrangements' };
for (const [k, n] of Object.entries(LK)) { const xs = W.legacy.filter(l => l.kind === k); if (xs.length) md.push(`**${n}:** ${xs.map(l => l.text).join('; ')}.`, ''); }
const neutral = W.towns.filter(t => t.neutral && !t.ruin); if (neutral.length) md.push(`**Towns that answer to no group:** ${neutral.map(t => t.name).join(', ')}.`, '');
const ruins = W.towns.filter(t => t.ruin); if (ruins.length) md.push(`**Ruins:** ${ruins.map(t => `${t.name} (${t.notes.slice(-1)[0] || 'left empty'})`).join('; ')}.`, '');
md.push(`**Newcomers:** ${W.qotiro.length} Qotiro household${W.qotiro.length === 1 ? '' : 's'}${W.qotiro.length ? ` (came as ${[...new Set(W.qotiro.map(q => /given land/.test(q.how) ? 'champions given land' : q.how))].join(', ')}${W.qotiro.filter(q => q.adopted).length ? '; ' + W.qotiro.filter(q => q.adopted).length + ' since taken into Roduro houses' : ''})` : ''}; ${W.tadoro.length} Ṭaḍoro arrival${W.tadoro.length === 1 ? '' : 's'}${W.island.schools ? `, ${W.island.schools} school${W.island.schools > 1 ? 's' : ''}` : ''}${W.island.coin ? ', a shared coin' : ''}${W.island.arbiters ? ', arbiters' : ''}.`, '');
if (W.figures.length) md.push(`**Remembered as more than human:** ${W.figures.map(f => `${f.who} (truly ${f.truth})`).join('; ')}.`, '');
if (W.guilds.length) { md.push('## Guilds and syndicates', '');
  for (const g of W.guilds) { const liked = Object.entries(g.rep).filter(([k, v]) => G(k) && v >= 1).map(([k]) => G(k).name), hated = Object.entries(g.rep).filter(([k,
  v]) => G(k) && v <= -1).map(([k]) => G(k).name);
  md.push(`- **${cap(g.name)}** (${GK[g.kind]}, ${g.y}${g.gone ? `, broken up ${g.gone}` : ''}): founded by ${g.founder} at ${T(g.hq).name}. Halls: ${g.halls.map(h => T(h).name).join(', ')}.${liked.length ? ` Trusted by ${liked.join(', ')}.` : ''}${hated.length ? ` Resented by ${hated.join(', ')}.` : ''}`); } md.push(''); }
fs.mkdirSync(__dirname + '/out', { recursive: true });
fs.writeFileSync(`${__dirname}/out/broad_${SEED}.md`, md.join('\n'));
const GKEYS = ['a', 'b', 'host', 'guest', 'hoard', 'share', 'h', 'r', 'g', 'n'];
const storyOut = W.stories.map(x => ({ id: x.id, y: x.y, title: x.def.title(x.st), lesson: typeof x.def.lesson === 'function' ? x.def.lesson(x.st) : x.def.lesson,
  groups: [...new Set(GKEYS.map(k => x.st[k]).filter(v => typeof v === 'string' && G(v)).map(v => G(v).name))] }));
const GOPEN = W.arcs.filter(a => a.active && a.step > 0).map(a => a.id);
fs.writeFileSync(`${__dirname}/out/world300_${SEED}.json`, JSON.stringify({ seed: SEED, guilds: W.guilds.map(g => ({ ...g, hq: T(g.hq).name, halls: g.halls.map(h => T(h).name),
  rep: Object.fromEntries(Object.entries(g.rep).filter(([k]) => G(k)).map(([k, v]) => [G(k).name, v])) })), stories: storyOut, openArcs: GOPEN, threads: W.threads, groups: W.groups,
  towns: W.towns, rel: Object.fromEntries(Object.entries(W.rel).map(([k, v]) => [k, { ...v, ties: [...v.ties] }])), legacy: W.legacy, qotiro: W.qotiro, tadoro: W.tadoro, island: W.island,
  figures: W.figures, works: W.works, realms: W.realms.map(r => ({ ...r, vassals: r.ended ? r.vassals : live().filter(v => v.lord === r.group).map(v => v.name) })),
  fateMoves: W.fateMoves || [], beastPast: W.beastPast || [], villages: W.villages.map(v => ({ ...v, town: W.towns[v.town].name,
  holder: (W.groups.find(g => g.id === v.holder) || {}).name || null })) }, null, 1));
const kinds = {}; for (const l of W.log) kinds[l.kind] = (kinds[l.kind] || 0) + 1;
console.log(`seed ${SEED}: ${W.log.length} events`, JSON.stringify(kinds), `groups ${live().length}, towns ${W.towns.filter(t => !t.ruin).length}, ruins ${W.towns.filter(t => t.ruin).length}`);
