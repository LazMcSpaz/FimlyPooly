// Broad history: the first 300 years of the island at low detail (five-year steps), from a bank of hand-written events.
// Starts with native Roduro groups and Horaro beside them at relative peace; Qotiro trickle in; Ṭaḍoro arrive later and change things.
// Output: a readable account plus world300.json, the starting state the detailed sim will inherit.
// node broad.js <seed>
const fs = require('fs');
const SEED = +(process.argv[2] || 1);
let s0 = (SEED * 2654435761) >>> 0;
const rnd = () => { s0 = (s0 + 0x6D2B79F5) >>> 0; let t = s0; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = a => a[Math.floor(rnd() * a.length)];
const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const MAP = JSON.parse(fs.readFileSync(__dirname + '/sites.json', 'utf8'));
const MI = MAP.cell;
const SITES = MAP.sites.filter(s => s.kind !== 'falls').map((s, i) => ({ ...s, id: i, used: null }));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) * MI;

// ---------- names ----------
const PEOPLE = {
  Roduro: { a: ['Ro', 'Qe', 'Du', 'Ha', 'Ma', 'Te', 'Do', 'Ka', 'Ru', 'Ne'], b: ['du', 'qo', 'ḍu', 'shu', 'ra', 'ʻe', 'wo', 'ri', 'ge'], c: ['ro', 'ʻu', 'qa', 'ha', 'ke', 'o', 'ʻo', 'ra'], houses: ['Grey-Stone', 'Long-Wall', 'Deep-Root', 'Seventh-Hearth', 'Root-Well', 'Grey-Step', 'Deep-Wall', 'Broad-Hearth', 'Old-Ring', 'High-Cairn', 'Ashen-Hand', 'Quarry', 'Fieldgate', 'Low-Arch', 'Black-Lintel', 'Oak-Door', 'Moss-Wall', 'Iron-Gate', 'Cold-Spring', 'Hollow-Stair', 'Twin-Pillar', 'Elder-Root'] },
  Qotiro: { a: ['Xe', 'Ki', 'Ta', 'Zo', 'Ka', 'Mi', 'Ixa', 'Te'], b: ['mi', 'zu', 'xa', 'ko', 'tli', 'na'], c: ['kin', 'tl', 'x', 'n', 'ki', 'zo'], houses: ['Shield-splitter', 'Sun-born', 'Ash-hand', 'Bronze-eye', 'Red-step', 'Bell-keeper'] },
  Horaro: { a: ['Nu', 'Lu', 'We', 'Ho', 'Me', 'La', 'Pe', 'Wa'], b: ['me', 'we', 'ho', 'lo', 'hi', 'ne'], c: ['hi', 'lo', 'na', 'we', 'ho'], houses: ['Tide Line', 'Shell Line', 'Reef Line', 'Gull Line', 'Kelp Line', 'Pearl Line', 'Net-cast Line', 'Heron Line', 'Seal Line', 'Driftwood Line', 'Mist Line', 'Coral Line'] },
  Tadoro: { a: ['Ṭa', 'Ḍe', 'Sa', 'Ve', 'Ṭi', 'Ar'], b: ['ḍo', 'ṭe', 've', 'sa', 'ri'], c: ['n', 'r', 'th', 'l', 's'], houses: ['of the Inkwell', 'of the Long Road', 'of the Margin', 'of the Seal', 'of the Ledger', 'of the Lamp', 'of the Scales', 'of the Bridge'] },
};
const usedNames = new Set();
const ENGLISH = new Set(['Save', 'Sale', 'Saver', 'Taxi', 'Mire', 'Hole', 'Halo', 'Mews', 'Kin', 'Tale', 'Mere', 'Lure', 'Wane', 'Ware', 'Lowe', 'Here', 'Hero']);
const given = p => { const N = PEOPLE[p]; for (let i = 0; i < 50; i++) { const n = pick(N.a) + pick(N.b) + (rnd() < .6 ? pick(N.c) : ''); if (ENGLISH.has(n) || [...usedNames].some(u => u.slice(0, 3) === n.slice(0, 3) && Math.abs(u.length - n.length) <= 1)) continue; if (!usedNames.has(n)) { usedNames.add(n); return n; } } return pick(N.a) + pick(N.c); };
const HPOOL = {}; const takeHouse = p => { HPOOL[p] = HPOOL[p] || shuffle(PEOPLE[p].houses); return HPOOL[p].shift() || pick(PEOPLE[p].houses); };
const houseOf = g => { const hs = (g.houses || [g.house]).filter(h => !W.extinct.has(h)); return hs.length ? pick(hs) : g.house; };
const person = (p, house) => { const live_h = PEOPLE[p].houses.filter(x => !W.extinct.has(x)); const h = house && !W.extinct.has(house) ? house : pick(live_h.length ? live_h : PEOPLE[p].houses); const n = given(p); return p === 'Roduro' ? `${n} of the ${h} House` : p === 'Horaro' ? `${n} of the ${h}` : p === 'Qotiro' ? `${n} ${h}` : `${n} ${h}`; };
const TOWNWORDS = {
  ore: [['Iron', 'Red', 'Black', 'Copper', 'Cold', 'Rust'], ['delve', 'scar', 'seam', 'den', 'pit']],
  valley: [['Green', 'Broad', 'Ash', 'Elder', 'Long', 'Willow', 'Alder'], ['vale', 'dale', 'mead', 'field', 'combe']],
  grain: [['Barley', 'Wheat', 'Gold', 'Sheaf', 'Rye'], ['field', 'acre', 'stead', 'ham']],
  fishing: [['Gull', 'Herring', 'Seal', 'Salt', 'Cod', 'Kelp'], ['mouth', 'wick', 'strand', 'ness']],
  lakefish: [['Mere', 'Reed', 'Pike', 'Still'], ['mere', 'water', 'shore']],
  harbour: [['Still', 'Deep', 'Grey', 'Calm', 'Low'], ['haven', 'bay', 'harbour', 'hythe']],
  crossing: [['High', 'Old', 'Stone', 'Broad'], ['crossing', 'ford', 'bridge']],
  timber: [['Oak', 'Elder', 'Holly', 'Ash', 'Yew'], ['wood', 'holt', 'hurst', 'shaw']],
  stone: [['Grey', 'White', 'Hollow', 'Flint'], ['cairn', 'crag', 'stones', 'edge']],
  pasture: [['Ewe', 'Wether', 'High', 'Heather'], ['fold', 'moor', 'garth', 'shiel']],
  salt: [['Salt', 'Reed', 'Brine'], ['marsh', 'pans', 'fleet']],
};
const usedPre = new Set(), usedSuf = {};
const townName = kind => { const [a, b] = TOWNWORDS[kind] || TOWNWORDS.valley; for (let i = 0; i < 80; i++) { const p = pick(a), q = pick(b), n = p + q; if (p.toLowerCase().startsWith(q) || q.startsWith(p.toLowerCase()) || ['Hollywood', 'Redwood', 'Ironbridge'].includes(n)) continue; if (!usedNames.has(n) && ((!usedPre.has(p) && (usedSuf[q] || 0) < 1) || i > 60)) { usedNames.add(n); usedPre.add(p); usedSuf[q] = (usedSuf[q] || 0) + 1; return n; } } return pick(a) + pick(b) + ' End'; };
const named = n => { usedNames.add(n); return n; };

// ---------- world ----------
const W = { extinct: new Set(), threads: [], arcs: [], stories: [], y: 0, groups: [], towns: [], rel: {}, log: [], legacy: [], qotiro: [], tadoro: [], island: { records: false, coin: false, arbiters: false, schools: 0 }, figures: [], done: {} };
const R = (a, b) => { const k = [a.id, b.id].sort().join('|'); return W.rel[k] = W.rel[k] || { griev: {}, trust: 0, ties: new Set(), quarrels: [] }; };
const griev = (by, at) => (R(by, at).griev[by.id] || 0);
const addGriev = (by, at, n) => { const r = R(by, at); r.griev[by.id] = Math.max(0, (r.griev[by.id] || 0) + n); };
let JIT = 0; const said = new Set();
const settle = (a, b) => { for (const l of W.legacy) if ((l.kind === 'grudge' || l.kind === 'claim') && l.who.includes(a.name) && l.who.includes(b.name)) l.kind = 'settled'; };
const openThread = (kind, data) => W.threads.push({ kind, y: W.y, open: true, ...data });
const say = (text, kind, tags = {}) => { if (said.has(text) && !/^Another/.test(text)) text = 'Once again, ' + text.replace(/^./, c => c.toLowerCase()).replace(/^once again, (a|the) /i, (m, w) => 'once again, ' + w.toLowerCase() + ' '); said.add(text); W.log.push({ y: W.y, text: text.replace(/^./, c => c.toUpperCase()), kind, ...tags }); };
const leave = (kind, text, who) => W.legacy.push({ y: W.y, kind, text, who: who ? [].concat(who).map(g => g.name) : [] });
const live = () => W.groups.filter(g => !g.gone);
const townsOf = g => W.towns.filter(t => t.holder === g.id && !t.ruin);
const T = id => W.towns[id];
const seat = g => T(g.seat);
const gdist = (a, b) => dist(seat(a), seat(b));
const horaroTown = () => { for (let i = 0; i < 40; i++) { const N = PEOPLE.Horaro; const n = pick(N.a) + pick(N.b) + pick(['ne', 'we', 'lo', 'hi', 'na']); if (!usedNames.has(n) && !ENGLISH.has(n)) { usedNames.add(n); return n; } } return townName('fishing'); };
const found = (site, g, why, nameOverride, horaro) => {
  const kind = site.kind; site.used = true;
  const t = { id: W.towns.length, name: nameOverride || ((horaro || (g && g.people === 'Horaro')) ? horaroTown() : townName(kind)), x: site.x, y: site.y, site: site.id, kind, what: site.what, founded: W.y, why, holder: g ? g.id : null, peoples: g ? [g.people] : [], size: 1, notes: [], ruin: false };
  W.towns.push(t); return t;
};
const freeSites = (kinds, near, maxMi, minGap = 7) => SITES.filter(s => !s.used && kinds.includes(s.kind) && (!near || dist(s, near) <= maxMi) && !W.towns.some(t => !t.ruin && dist(t, s) < minGap));

// ---------- the opening state ----------
function setup() {
  const nR = 2 + Math.floor(rnd() * 4); // 2-5 Roduro groups
  const valleys = shuffle(SITES.filter(s => ['valley', 'grain', 'crossing'].includes(s.kind)));
  const seats = [];
  for (const v of valleys) { if (seats.length >= nR) break; if (seats.some(o => dist(o, v) < 35)) continue; seats.push(v); }
  const patterns = shuffle(['Houses', 'Elders', 'Hearths', 'Stone']);
  seats.forEach((st, i) => {
    const hs = [takeHouse('Roduro'), takeHouse('Roduro'), takeHouse('Roduro')]; const g = { id: 'g' + W.groups.length, people: 'Roduro', pop: 3 + Math.floor(rnd() * 4), wealth: 2, customs: [], ties: [], houses: hs, house: hs[0] }; g.founder = person('Roduro', hs[0]);
    W.groups.push(g);
    const t = found(st, g, 'the old seat'); g.seat = t.id;
    const pat = patterns[i % patterns.length];
    g.name = named(pat === 'Houses' ? `the Houses of ${t.name}` : pat === 'Elders' ? `the Elders of ${t.name}` : pat === 'Hearths' ? `the Hearths of ${t.name}` : `the ${g.house} Kin`);
    const minors = 1 + Math.floor(rnd() * 2);
    for (const m of shuffle(freeSites(['ore', 'stone', 'pasture', 'timber', 'grain', 'valley', 'lakefish'], st, 28)).slice(0, minors)) found(m, g, 'an old daughter village');
  });
  // Horaro: some bound to a Roduro group's shore, 1-2 groups of their own
  for (const g of W.groups.slice()) {
    if (rnd() < .55) { const h = freeSites(['harbour', 'fishing', 'lakefish'], seat(g), 30)[0]; if (h) { const t = found(h, g, 'Horaro stilt houses on the shore, bound to ' + g.name, null, true); t.peoples = ['Horaro']; t.bound = true; g.horaro = t.id; g.ties.push('Horaro boat families share their shore'); } }
  }
  const nH = 1 + Math.floor(rnd() * 2);
  const hpats = shuffle(['Lines', 'Boat-Folk']);
  for (let i = 0; i < nH; i++) {
    const coast = shuffle(SITES.filter(s => !s.used && ['harbour', 'fishing'].includes(s.kind) && !W.towns.some(t => !t.ruin && dist(t, s) < 22)))[0]; if (!coast) break;
    const hs = [takeHouse('Horaro'), takeHouse('Horaro'), takeHouse('Horaro')]; const g = { id: 'g' + W.groups.length, people: 'Horaro', pop: 2 + Math.floor(rnd() * 2), wealth: 2, customs: [], ties: [], houses: hs, house: hs[0] }; g.founder = person('Horaro', hs[0]);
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
  for (const [a, b] of pairs.slice(0, nq)) { const qi = Math.floor(rnd() * QUARRELS.length); const q = QUARRELS[qi]; const text = q(a, b); if (qi === 2) { W.threads.push({ kind: 'debt', y: -40, open: true, debtor: a.id, lender: b.id }); } R(a, b).quarrels.push(text); addGriev(a, b, 2); addGriev(b, a, 1); leave('grudge', text, [a, b]); }
}

// ---------- the bank ----------
// each event: id, kind, chance per five years when its conditions are met, find() returns a binding or null, run(b) says what happened and what it leaves
const pairsNear = (mi, f) => shuffle(live().flatMap((a, i) => live().slice(i + 1).map(b => [a, b])).filter(([a, b]) => gdist(a, b) < mi && (!f || f(a, b))));
const roduro = () => live().filter(g => g.people === 'Roduro');
const nearestHelper = (g, f) => live().filter(o => o !== g && (!f || f(o))).sort((x, y) => gdist(g, x) - gdist(g, y))[0];
const BANK = [
  // ---- losses ----
  { id: 'hardWinter', kind: 'loss', chance: .05, gap: 35, find: () => ({ g: pick(live()) }), run: ({ g }) => {
      const h = nearestHelper(g, o => griev(o, g) < 2); const helped = h && rnd() < .65;
      g.pop = Math.max(1, g.pop - 1);
      if (helped) { say(`${winter(g)} ${cap(g.name)} lost ${loss(g)}; ${h.name} sent grain ${coastal(g) ? 'over the ice' : 'through the drifts'}.`, 'loss', { g: g.id, short: `the hard winter of ${W.y}` }); leave('debt', `${g.name} owe ${h.name} for grain in the hard winter of ${W.y}`, [g, h]); R(g, h).trust += 1; openThread('debt', { debtor: g.id, lender: h.id }); }
      else { say(`${winter(g)} ${cap(g.name)} lost ${loss(g)}, and no neighbour came.`, 'loss', { g: g.id, short: `the hard winter of ${W.y}` }); if (h) { addGriev(g, h, 1.5); leave('grudge', `${g.name} remember that ${h.name} sent nothing in the winter of ${W.y}`, [g, h]); } }
      if (rnd() < .5) { const c = `a winter fast, kept on the longest night for the dead of ${W.y}`; addCustom(g, c); leave('custom', c, g); }
    } },
  { id: 'plague', kind: 'loss', chance: .025, find: () => W.y > 40 ? { g: pick(live()) } : null, run: ({ g }) => {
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
  { id: 'flood', kind: 'loss', chance: .025, gap: 30, find: () => { const t = pick(W.towns.filter(t => !t.ruin && ['valley', 'crossing', 'grain'].includes(t.kind))); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder);
      say(`The river rose over ${t.name} in a wet spring and carried off half its houses.`, 'loss');
      if (rnd() < .4 && g) { const site = freeSites(['valley', 'grain', 'pasture', 'stone'], t, 15, 4)[0]; if (site) { const n = found(site, g, `rebuilt on higher ground after the flood of ${W.y}`); if (g.seat === t.id) g.seat = n.id; ruinCleanup(t, g, n); say(`The people of ${t.name} rebuilt higher up and called it ${n.name}.`, 'place'); t.ruin = true; t.notes.push(`drowned in ${W.y}; its old floors are still under the silt`); leave('ruin', `old ${t.name}, drowned in ${W.y}`, g); } }
      else t.notes.push(`flooded in ${W.y}`);
    } },
  // ---- places ----
  { id: 'market', kind: 'place', chance: .06, find: () => { for (const [a, b] of pairsNear(60, (a, b) => griev(a, b) + griev(b, a) < 2 && !R(a, b).ties.has('market'))) { const site = SITES.find(s => !s.used && ['crossing', 'harbour', 'grain'].includes(s.kind) && dist(s, seat(a)) < 40 && dist(s, seat(b)) < 40 && !W.towns.some(t => !t.ruin && dist(t, s) < 7)); if (site) return { a, b, site }; } return null; }, run: ({ a, b, site }) => {
      const t = found(site, null, `a fair between ${a.name} and ${b.name} that grew into a town`); t.neutral = true; t.peoples = [a.people, b.people].filter((x, i, arr) => arr.indexOf(x) === i);
      say(`The yearly fair where ${a.name} and ${b.name} traded at ${t.name} grew into a market town that answered to neither.`, 'place');
      const c = `no blood may be shed at ${t.name} on market days`; leave('custom', c, [a, b]); t.notes.push(c); R(a, b).trust += 1; R(a, b).ties.add('market');
    } },
  { id: 'mine', kind: 'place', chance: .07, find: () => { for (const g of shuffle(live().filter(g => g.people === 'Roduro'))) { const s = freeSites(['ore', 'stone'], seat(g), 32)[0]; if (s) return { g, s }; } return null; }, run: ({ g, s }) => {
      const t = found(s, g, s.kind === 'ore' ? 'a mine' : 'a quarry'); t.mine = W.y; g.wealth += 2;
      say(s.kind === 'ore' ? `${cap(g.name)} opened a mine at ${t.name} in the mountain foot, and grew rich on its ${/Copper/.test(t.name) ? 'copper' : /Red|Rust/.test(t.name) ? 'red iron' : 'iron'}.` : `${cap(g.name)} began cutting stone at ${t.name} and floating it down the river.`, 'place');
    } },
  { id: 'mineOut', kind: 'place', chance: .025, gap: 30, find: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine > 70 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id))); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); t.ruin = true; if (g) g.wealth = Math.max(0, g.wealth - 2);
      say(`The vein at ${t.name} gave out. The miners left, and the workings were shut.`, 'place');
      t.notes.push(`worked out in ${W.y}; the old galleries run deep under the hill`); leave('ruin', `the old workings of ${t.name}, shut in ${W.y}`, g);
    } },
  { id: 'daughter', kind: 'place', chance: .08, find: () => { const g = pick(live().filter(g => g.pop >= 5)); if (!g) return null; const s = freeSites(['valley', 'grain', 'pasture', 'timber', 'lakefish', 'fishing', 'harbour'].filter(k => g.people === 'Horaro' ? ['fishing', 'harbour', 'lakefish', 'salt'].includes(k) : true), seat(g), 35)[0]; return s ? { g, s } : null; }, run: ({ g, s }) => {
      const t = found(s, g, 'settled by younger sons and daughters'); g.pop -= 1;
      say(`Crowded at home, younger families of ${g.name} went out and settled ${t.name}.`, 'place');
    } },
  { id: 'shrine', kind: 'place', chance: .05, find: () => { const e = W.log.filter(l => l.y >= W.y - 10 && (l.kind === 'loss' || l.kind === 'fight') && l.place).pop(); return e ? { e } : null; }, run: ({ e }) => {
      const t = W.towns.find(t => t.name === e.place); if (!t) return;
      const c = `a shrine at ${t.name}, raised after ${e.short || 'what happened there'}`; t.notes.push(c); t.shrine = true; openThread('shrine', { town: t.id, why: e.short || 'what happened there' });
      say(`The people raised a shrine at ${t.name} to remember ${e.short || 'what happened there'}.`, 'place'); leave('holy', c, W.groups.find(g => g.id === t.holder));
    } },
  { id: 'abandon', kind: 'place', chance: .02, find: () => { const t = pick(W.towns.filter(t => !t.ruin && !t.neutral && W.groups.find(g => g.id === t.holder) && townsOf(W.groups.find(g => g.id === t.holder)).length > 2 && t.id !== W.groups.find(g => g.id === t.holder).seat)); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); t.ruin = true; const why = pick(g && g.people === 'Horaro' ? ['the shoals failed', 'storms kept tearing out the pilings', 'the young all went to the seat'] : ['the well turned bitter', 'the land wore thin', 'too many winters were lost there', 'the young all went to the seat']);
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
  { id: 'houseMarriage', kind: 'bond', chance: .06, gap: 20, find: () => { const p = pairsNear(70, (a, b) => !R(a, b).ties.has('marriage'))[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      R(a, b).ties.add('marriage'); R(a, b).trust += 1;
      const heal = griev(a, b) + griev(b, a) > 0 && rnd() < .5;
      say(`${cap(a.name)} and ${b.name} sealed a marriage between their leading houses${heal ? ', and the old quarrel between them was set aside' : ''}.`, 'bond');
      if (heal) { R(a, b).griev = {}; settle(a, b); leave('tie', `the marriage of ${W.y} that ended the old quarrel between ${a.name} and ${b.name}`, [a, b]); } else leave('tie', `kin ties between ${a.name} and ${b.name} since ${W.y}`, [a, b]);
    } },
  { id: 'friendship', kind: 'bond', chance: .04, gap: 30, find: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1 && !R(a, b).ties.has('oath'))[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      R(a, b).ties.add('oath'); R(a, b).trust += 2;
      const c = `${a.name} and ${b.name} send a guest to each other's midwinter feast`;
      say(pick([`The heads of ${a.name} and ${b.name} swore friendship over a shared cup; their people still keep the custom.`, `${cap(a.name)} and ${b.name} began sending each other a guest for the midwinter feast.`]), 'bond'); leave('custom', c, [a, b]);
    } },
  // ---- customs ----
  { id: 'festival', kind: 'custom', chance: .05, gap: 25, find: () => ({ g: pick(live()) }), run: ({ g }) => {
      const opts = [`a harvest festival at ${seat(g).name} where the year's first loaf is buried in the field`, `the walking of the bounds each spring, when the boundary stones of ${g.name} are touched and named`, `a feast for the eldest living person of ${g.name}, who may ask one thing of the council`, `the blessing of the boats at ${seat(g).name} before the first fishing of the year`].filter(c => !g.customs.some(x => x.slice(0, 12) === c.slice(0, 12)) && (g.people === 'Horaro' ? /boats|eldest/.test(c) : !/boats/.test(c))); if (!opts.length) return; const c = pick(opts);
      say(`${cap(g.name)} began ${c.replace(/^a |^the /, m => m)}.`, 'custom'); addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'taboo', kind: 'custom', chance: .04, find: () => { const e = W.log.filter(l => l.y >= W.y - 15 && l.kind === 'loss' && l.g && G(l.g) && !G(l.g).gone && !l.tabooed).pop(); return e ? { e, g: G(e.g) } : null; }, run: ({ e, g }) => {
      e.tabooed = true; const c = /fire/.test(e.short) ? `no one of ${g.name} lights a fire indoors on the night of ${e.short}` : /drown/.test(e.short) ? `${g.name} will not put to sea on the anniversary of ${e.short}` : /sickness/.test(e.short) ? `${g.name} burn the bedding of the dead, as they learned in ${e.short}` : `${g.name} keep a store of grain no one may touch, since ${e.short}`;
      say(`Out of ${e.short} came a new custom: ${c}.`, 'custom'); addCustom(g, c); leave('custom', c, g);
    } },
  { id: 'guestRight', kind: 'custom', chance: .03, once: 'world', find: () => { const g = pick(live().filter(g => g.people === 'Horaro')); return g ? { g } : null; }, run: ({ g }) => {
      const c = `anyone who eats at a hearth of ${g.name} is safe there for three nights, whoever they are`; say(`${cap(g.name)} made guest-right a law among their Lines.`, 'custom'); addCustom(g, c); leave('custom', c, g);
    } },
  // ---- knowledge ----
  { id: 'tendersLent', kind: 'knowledge', chance: .04, find: () => { const p = pairsNear(60, (a, b) => (a.people === 'Roduro') !== (b.people === 'Roduro') && !R(a, b).ties.has('tenders'))[0]; return p ? { r: p[0].people === 'Roduro' ? p[0] : p[1], h: p[0].people === 'Roduro' ? p[1] : p[0] } : null; }, run: ({ r, h }) => {
      R(r, h).ties.add('tenders'); R(r, h).trust += 1;
      say(`${cap(r.name)} began lending Stone Tenders to grow the pilings of ${seat(h).name}; the Horaro paid in fish and salt.`, 'knowledge'); leave('tie', `${r.name} lend Stone Tenders to ${h.name}`, [r, h]);
    } },
  { id: 'boatDesign', kind: 'knowledge', chance: .03, once: 'world', find: () => { const g = pick(live().filter(g => g.people === 'Horaro')); return g ? { g } : null; }, run: ({ g }) => {
      say(`The boatwrights of ${seat(g).name} found how to build a hull that could ride out a winter sea; within a generation the whole coast built that way.`, 'knowledge'); g.wealth += 1; leave('saying', `"built like a ${seat(g).name} hull": made to last`, g);
    } },
  // ---- Qotiro ----
  { id: 'qotiroArrive', kind: 'newcomers', chance: .11, gap: 15, find: () => W.y > 50 ? { how: pick(['traders', 'shipwrecked', 'exiles', 'swords']) } : null, run: ({ how }) => {
      const where = pick(W.towns.filter(t => !t.ruin && (['harbour', 'fishing'].includes(t.kind) || t.neutral))) || pick(W.towns.filter(t => !t.ruin));
      const h = { house: pick(PEOPLE.Qotiro.houses), how, at: where.name, y: W.y }; W.qotiro.push(h);
      const first = W.qotiro.length === 1;
      const V = { traders: [`Qotiro traders put in at ${where.name} with bronze and red cloth, and some of them stayed`, `A Qotiro trading boat began calling at ${where.name} each summer; one family stayed the winter and never left`], shipwrecked: [`A Qotiro ship broke on the rocks near ${where.name}; the survivors were taken in`, `Qotiro sailors were found clinging to wreckage off ${where.name} and nursed back to health`], exiles: [`A Qotiro family, cast out by their priestesses for a reason they would not tell, landed at ${where.name}`, `A Qotiro woman who had defied an omen came to ${where.name} with her children and asked for land`, `Two Qotiro brothers, outlawed at home after a duel, settled near ${where.name}`], swords: [`Qotiro warriors came ashore at ${where.name} looking for someone to fight for`, `A band of Qotiro spearmen landed at ${where.name} and offered to guard the herds for a share`] }; W.done.qv = W.done.qv || []; const vv = V[how].filter(x => !W.done.qv.includes(x.slice(0, 30))); const txt = vv.length ? pick(vv) : null; if (!txt) return; W.done.qv.push(txt.slice(0, 30));
      say(`${txt}.${first ? ' They were the first of their people most islanders had seen.' : ''}`, 'newcomers', { place: where.name });
      if (first) leave('first sight', `islanders first met the Qotiro at ${where.name} in ${W.y}, when they came as ${how === 'shipwrecked' ? 'shipwrecked sailors' : how === 'swords' ? 'swords for hire' : how}`, null);
      where.peoples.includes('Qotiro') || where.peoples.push('Qotiro');
    } },
  { id: 'qotiroChampion', kind: 'newcomers', chance: .05, gap: 40, find: () => { if (W.qotiro.filter(q => q.how === 'swords' || q.how === 'exiles').length < 1) return null; const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1.5 && (a.people === 'Roduro' || b.people === 'Roduro'))[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const hirer = griev(a, b) >= griev(b, a) ? a : b, other = hirer === a ? b : a; const champ = person('Qotiro'); const won = rnd() < .65;
      say(`${cap(hirer.name)} hired a Qotiro champion, ${champ}, to settle their quarrel with ${other.name} in a duel. ${won ? `The champion won, and ${other.name} gave way` : `${champ} was killed, and ${hirer.name} were shamed`}.`, 'fight');
      if (won) { R(a, b).griev[hirer.id] = 0; addGriev(other, hirer, 1); leave('grudge', `${other.name} say the Qotiro fight for whoever pays, since the duel of ${W.y}`, other); W.qotiro.push({ house: champ.split(' ')[1], how: 'given land by ' + hirer.name, at: seat(hirer).name, y: W.y }); }
      else { addGriev(hirer, other, 1); leave('saying', `"a sword bought is a sword lost," said among ${hirer.name} since ${W.y}`, hirer); }
    } },
  { id: 'qotiroAdopted', kind: 'bond', chance: .04, find: () => { const q = W.qotiro.find(q => !q.adopted); const qt = q && W.towns.find(t => t.name === q.at); const g = q && (roduro().find(g => townsOf(g).some(t => t.name === q.at)) || (qt && roduro().sort((x, y) => dist(seat(x), qt) - dist(seat(y), qt))[0])); return q && g ? { q, g } : null; }, run: ({ q, g }) => {
      const again = W.qotiro.some(o => o.adopted && o.at === q.at); q.adopted = g.name; openThread('adopted', { g: g.id, house: q.house }); say(`${again ? 'Another' : 'The'} Qotiro family at ${q.at} was taken into one of the houses of ${g.name}. ${pick(['Their children speak the Roduro tongue but still keep the Sun-Mothers\' days.', 'Within a generation only their names were Qotiro.', 'They kept their duelling customs, which caused some trouble.'])}`, 'bond'); leave('tie', `a Qotiro line adopted into ${g.name}`, g);
    } },
  { id: 'qotiroTrouble', kind: 'newcomers', chance: .03, gap: 60, find: () => W.qotiro.length >= 2 ? { g: pick(live()) } : null, run: ({ g }) => {
      const t = pick(townsOf(g)); say(`A Qotiro warrior killed a herdsman of ${g.name} in a quarrel at ${t.name} and fled. For a generation after, Qotiro were turned away at its gates.`, 'newcomers', { place: t.name });
      leave('grudge', `${g.name} distrust the Qotiro since a killing at ${t.name} in ${W.y}`, g);
    } },
  // ---- Ṭaḍoro ----
  { id: 'tadoroArrive', kind: 'newcomers', chance: .1, find: () => W.y > 120 && W.tadoro.length < 4 ? {} : null, run: () => {
      const where = pick(W.towns.filter(t => !t.ruin && (t.neutral || t.id === (pick(live()) || {}).seat))) || pick(W.towns.filter(t => !t.ruin)); const who = person('Tadoro');
      W.tadoro.push({ who, at: where.name, y: W.y }); const first = W.tadoro.length === 1;
      say(first ? `A Ṭaḍoro wanderer, ${who}, came to ${where.name} with a satchel of written leaves and asked only for a roof in exchange for teaching.` : pick([`More Ṭaḍoro came, ${who} among them, and settled at ${where.name}.`, `${who}, a Ṭaḍoro healer and letter-writer, settled at ${where.name}.`, `A Ṭaḍoro family of copyists, led by ${who}, made their home at ${where.name}.`]), 'newcomers', { place: where.name });
      if (first) leave('first sight', `the first Ṭaḍoro, ${who}, came to ${where.name} in ${W.y}`, null); where.peoples.includes('Tadoro') || where.peoples.push('Tadoro');
    } },
  { id: 'school', kind: 'knowledge', chance: .12, find: () => W.tadoro.length && W.island.schools < 3 ? { t: pick(W.towns.filter(t => !t.ruin && !t.school && (t.neutral || live().some(g => g.seat === t.id)))) } : null, run: ({ t }) => {
      if (!t) return; t.school = W.y; W.island.schools++; const firstSchool = !W.island.records; if (firstSchool) W.island.recordsY = W.y; W.island.records = true;
      say(firstSchool ? `The Ṭaḍoro opened a school at ${t.name} and began writing down the old deeds of the houses. For the first time, a land claim could be proved, or forged.` : `${['', '', 'A second', 'A third', 'Another'][Math.min(4, W.island.schools)]} Ṭaḍoro school opened at ${t.name}.`, 'knowledge');
      if (firstSchool) leave('records', `written deeds kept at ${t.name} since ${W.y}`, null);
    } },
  { id: 'coin', kind: 'knowledge', chance: .08, find: () => W.island.records && !W.island.coin && W.tadoro.length >= 3 && W.y - W.island.recordsY >= 30 ? {} : null, run: () => {
      W.island.coin = true; say(`The Ṭaḍoro began striking a shared coin. Within a generation the markets of the island counted in it, and the Ṭaḍoro kept the exchange houses.`, 'knowledge'); leave('coin', `the shared Ṭaḍoro coin, struck since ${W.y}`, null);
    } },
  { id: 'arbiter', kind: 'knowledge', chance: .08, gap: 25, find: () => { if (!W.tadoro.length) return null; const p = pairsNear(100, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      W.island.arbiters = true; const arb = person('Tadoro'); const kept = rnd() < .75;
      say(`${cap(a.name)} and ${b.name} brought their quarrel to the Ṭaḍoro arbiter ${arb}${kept ? ', and both kept the ruling' : `; ${a.name} would not keep the ruling`}.`, 'knowledge');
      if (kept) { R(a, b).griev = {}; settle(a, b); if (!W.done.firstArbiter) { W.done.firstArbiter = 1; leave('custom', `quarrels between the groups can be taken to a Ṭaḍoro arbiter, since ${W.y}`, null); } }
      else { addGriev(b, a, 1.5); leave('grudge', `${b.name} remember that ${a.name} defied the arbiter ${arb} in ${W.y}`, [a, b]); }
    } },
  { id: 'forgery', kind: 'fight', chance: .03, find: () => { if (!W.island.records) return null; const p = pairsNear(70)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const t = pick(townsOf(b).filter(t => t.id !== b.seat && !t.forged)) || seat(b); if (t.forged) return; t.forged = true; const caught = rnd() < .5;
      say(`${cap(a.name)} produced a deed claiming ${t.name}.${caught ? ' A Ṭaḍoro clerk showed it was forged.' : ` Many believed it, and ${b.name} could not prove otherwise.`}`, 'fight');
      addGriev(b, a, 2); leave('claim', `${a.name}'s ${caught ? 'forged' : 'disputed'} deed to ${t.name} (${W.y})`, [a, b]); if (!caught) openThread('forgery', { a: a.id, b: b.id, town: t.id });
    } },
  // ---- quarrels and fights (a small share) ----
  { id: 'boundary', kind: 'fight', chance: .05, gap: 30, find: () => { const p = pairsNear(55, (a, b) => a.people === 'Roduro' && b.people === 'Roduro' && W.y - (R(a, b).lastBrawl ?? -99) >= 60)[0]; if (p) R(p[0], p[1]).lastBrawl = W.y; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      say(`Herders of ${a.name} and ${b.name} came to blows over grazing on the hills between them.`, 'fight'); addGriev(a, b, 1); addGriev(b, a, 1);
    } },
  { id: 'feud', kind: 'fight', chance: .04, find: () => { const p = pairsNear(60, (a, b) => griev(a, b) + griev(b, a) >= 3)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const t = pick(townsOf(b)); const dead = person(b.people, houseOf(b));
      say(pick([`The quarrel between ${a.name} and ${b.name} turned to blood: ${dead} was killed at ${t.name}.`, `Men of ${a.name} ambushed ${dead} on the road to ${t.name} and left him dead.`, `At a feast in ${t.name}, an old insult was repeated, knives came out, and ${dead} of ${b.name} died.`]), 'fight', { place: t.name, short: 'the killing of ' + dead.split(' of ')[0] });
      addGriev(b, a, 2); leave('grudge', `${b.name} want blood for ${dead}, killed by ${a.name} in ${W.y}`, [a, b]); openThread('blood', { a: a.id, b: b.id, dead });
    } },
  { id: 'war', kind: 'fight', chance: .02, find: () => { const p = pairsNear(50, (a, b) => griev(a, b) >= 4 && townsOf(b).length >= 2)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const t = townsOf(b).filter(t => t.id !== b.seat).sort((x, y) => dist(x, seat(a)) - dist(y, seat(a)))[0]; if (!t) return;
      const won = a.pop >= b.pop || rnd() < .4;
      if (won) { t.holder = a.id; t.notes.push(`taken by ${a.name} from ${b.name} in ${W.y}`); say(`${cap(a.name)} marched on ${t.name} and took it from ${b.name}.`, 'fight', { place: t.name, short: 'the fighting of ' + W.y }); addGriev(b, a, 4); R(a, b).griev[a.id] = 0; leave('grudge', `${b.name} want ${t.name} back; ${a.name} took it in ${W.y}`, [a, b]); }
      else { say(`${cap(a.name)} marched on ${t.name} and were driven back by ${b.name}.`, 'fight', { place: t.name, short: 'the fighting of ' + W.y }); addGriev(a, b, 1); a.pop = Math.max(1, a.pop - 1); }
    } },
  { id: 'split', kind: 'fight', chance: .02, gap: 60, find: () => { if (live().length >= 7) return null; const g = pick(live().filter(g => townsOf(g).length >= 3 && g.pop >= 5)); return g ? { g } : null; }, run: ({ g }) => {
      const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0]; if (!far) return;
      const leader = person(g.people, houseOf(g));
      const n = { id: 'g' + W.groups.length, people: g.people, pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: leader, house: g.house, houses: [g.house, takeHouse(g.people)], seat: far.id };
      W.done.splitN = (W.done.splitN || 0) + 1; n.name = named(g.people === 'Roduro' ? `the ${['Free Houses', 'Sworn Houses', 'New Hearths', 'Breakaway Kin'][(W.done.splitN - 1) % 4]} of ${far.name}` : `the ${['Lines', 'Far Lines', 'New Lines'][(W.done.splitN - 1) % 3]} of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id;
      say(`When the leading seat of ${g.name} passed over ${leader}, he would not bow. He took ${far.name} and its families and founded ${n.name}.`, 'fight');
      addGriev(g, n, 3); addGriev(n, g, 2); openThread('split', { a: g.id, b: n.id, leader }); leave('grudge', `${g.name} call ${n.name} oath-breakers; the split came in ${W.y}`, [g, n]);
    } },
  // ---- more everyday history ----
  { id: 'greatHall', kind: 'place', chance: .04, gap: 30, find: () => { const g = pick(roduro().filter(g => g.wealth >= 3 && !seat(g).hall)); return g ? { g } : null; }, run: ({ g }) => {
      const t = seat(g); t.hall = W.y; g.wealth -= 1; say(`The Stone Tenders of ${g.name} spent a generation growing a great hall at ${t.name}; its roof-stone still carries the marks of every house that helped.`, 'place');
      t.notes.push(`its great hall was grown between ${W.y} and ${W.y + 25}`); leave('place', `the great hall of ${t.name}, grown from ${W.y}`, g);
    } },
  { id: 'fire', kind: 'loss', chance: .025, gap: 30, find: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder)); return t ? { t } : null; }, run: ({ t }) => {
      const g = W.groups.find(g => g.id === t.holder); const cause = pick(['a smithy fire on a windy night', 'lightning in the thatch of the granary', 'a lamp knocked over at a wedding feast']);
      say(`Fire swept through ${t.name}: ${cause}. The granary was lost.`, 'loss', { place: t.name, short: `the fire of ${W.y}`, g: g ? g.id : null, cause }); if (g) g.wealth = Math.max(0, g.wealth - 1); t.notes.push(`burned in ${W.y} (${cause})`);
    } },
  { id: 'omen', kind: 'memory', chance: .02, gap: 60, find: () => ({}), run: () => {
      W.done.omens = W.done.omens || []; const opts = ['the sun went dark at midday for the space of a held breath', 'a star with a tail hung over the mountains for a whole season', 'the sea drew back from the shore and returned in a single wave'].filter(x => !W.done.omens.includes(x)); if (!opts.length) return; const what = pick(opts); W.done.omens.push(what);
      say(`In this year ${what}. Every people on the island read it differently, and the stories still disagree.`, 'memory'); leave('saying', `the year ${what.split(' ').slice(0, 4).join(' ')}… (${W.y}), still used to date things`, null);
    } },
  { id: 'holySpring', kind: 'custom', chance: .03, once: 'world', find: () => { const g = pick(live()); return g ? { g } : null; }, run: ({ g }) => {
      const t = pick(townsOf(g)); const c = `a spring near ${t.name} that people say heals fevers; the sick of every group may drink from it`;
      say(`A spring near ${t.name} became known for healing. ${cap(g.name)} let anyone drink from it, even those they were quarrelling with.`, 'custom'); t.notes.push(c); leave('holy', c, g);
    } },
  { id: 'villageMoves', kind: 'place', chance: .025, gap: 40, find: () => { const g = pick(live().filter(g => g.people === 'Horaro' && W.y - (g.movedY ?? -999) >= 100)); if (!g) return null; const from = pick(townsOf(g).filter(t => t.id !== g.seat)); if (from) g.movedY = W.y; const to = from && freeSites(['fishing', 'harbour', 'salt'], from, 30)[0]; return from && to ? { g, from, to } : null; }, run: ({ g, from, to }) => {
      const n = found(to, g, `moved there from ${from.name} when the fish moved`); from.ruin = true; ruinCleanup(from, g, n); from.notes.push(`left in ${W.y} when the shoals moved`);
      say(`The shoals moved away from ${from.name}, so the boat families of ${g.name} took their pilings down and rebuilt at ${n.name}.`, 'place'); leave('ruin', `the old pilings of ${from.name}`, g);
    } },
  { id: 'wreckFind', kind: 'place', chance: .015, once: 'world', find: () => { const t = pick(W.towns.filter(t => !t.ruin && ['fishing', 'harbour'].includes(t.kind))); return t ? { t } : null; }, run: ({ t }) => {
      const what = pick(['a bronze bell with writing no one could read', 'a sealed chest of coins from no known land', 'the figurehead of a ship carved like a woman with a fish\'s tail']);
      say(`Divers off ${t.name} brought up ${what} from an old wreck. It is still kept at ${t.name}.`, 'place'); t.notes.push(`keeps ${what}, found in an old wreck in ${W.y}`); leave('object', `${what} at ${t.name}`, W.groups.find(g => g.id === t.holder));
    } },
  // ---- the light demigod thread ----
  { id: 'lawgiver', kind: 'memory', chance: 0, find: () => W.y > 60 && !W.done.lawgiver ? { g: pick(roduro()) } : null, run: ({ g }) => {
      W.done.lawgiver = 1; const who = g.founder; const deed = pick(['set down the first rules for sharing water', 'taught the houses to grow stone', 'ended the first blood feud with a marriage', 'brought the people through the long famine']);
      W.figures.push({ who, group: g.name, truth: `a head of ${g.name} long ago who ${deed}`, y: W.y });
      say(`Among ${g.name}, the songs about ${who}, who ${deed}, had grown in the telling until ${who.split(' ')[0]} was honoured as more than a person, a protector of the houses.`, 'memory');
      leave('holy', `a holy day for ${who.split(' ')[0]}, honoured as a protector of ${g.name}`, g);
    } },
];
const cap = s => s.replace(/^./, c => c.toUpperCase());
const ruinCleanup = (t, g, to) => { const dest = to || (g && seat(g)); for (const l of W.legacy) if (l.kind === 'object' && l.text.endsWith(' at ' + t.name) && dest) l.text = l.text.replace(' at ' + t.name, ` at ${dest.name} (brought from ${t.name})`); for (const gg of W.groups) { gg.ties = gg.ties.filter(x => !x.includes(t.name)); gg.customs = gg.customs.filter(x => !x.includes(t.name) || x.includes('shrine')); if (gg.horaro === t.id) gg.horaro = null; } for (const l of W.legacy) if (l.kind === 'tie' && l.text.includes(t.name)) l.kind = 'endedTie'; };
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
  { id: 'debtCalled', kind: 'thread', chance: .25, gap: 10, find: () => { const t = shuffle(openT('debt', t => W.y - t.y >= 30 && alive2(t.debtor, t.lender)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const d = G(t.debtor), l = G(t.lender); close(t);
      if (d.wealth >= 2 && rnd() < .6) { d.wealth -= 1; R(d, l).trust += 1; for (const x of W.legacy) if (x.kind === 'debt' && x.who.includes(d.name) && x.who.includes(l.name)) x.kind = 'paidDebt'; say(`${cap(l.name)} called in ${t.y < 0 ? 'the old grain debt that went back before anyone\'s memory' : `the grain debt from the winter of ${t.y}`}. ${cap(d.name)} paid it in full, and the two have trusted each other since.`, 'thread'); }
      else { addGriev(l, d, 2); say(`${cap(l.name)} called in ${t.y < 0 ? 'the old grain debt that went back before anyone\'s memory' : `the grain debt from the winter of ${t.y}`}. ${cap(d.name)} said it was a gift between neighbours and would not pay.`, 'thread'); leave('grudge', `${l.name} say ${d.name} never repaid the grain of ${t.y < 0 ? 'the old days' : t.y}`, [l, d]); }
    } },
  { id: 'adoptedHeir', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('adopted', t => W.y - t.y >= 35 && alive2(t.g)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const g = G(t.g); close(t); const who = person('Roduro', houseOf(g)); const how = pick([`became the war-leader of ${g.name}`, `married into the eldest house of ${g.name}`, `was the first of Qotiro blood to sit on the council of ${g.name}`]);
      say(`${who}, grandchild of the Qotiro family taken into ${g.name} in ${t.y}, ${how}. Some of the old families grumbled.`, 'thread'); leave('tie', `Qotiro blood in the leading houses of ${g.name}, through ${who}`, g);
    } },
  { id: 'shrineFate', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('shrine', t => W.y - t.y >= 20 && !T(t.town).ruin))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const town = T(t.town), holder = G(town.holder); close(t);
      const foe = holder && live().filter(o => o !== holder && griev(o, holder) >= 2)[0];
      if (foe && rnd() < .6) { addGriev(holder, foe, 4); say(`Men of ${foe.name} broke the shrine at ${town.name}, raised after ${t.why}. ${cap(holder.name)} have not forgiven it.`, 'thread', { place: town.name }); leave('grudge', `${holder.name} will never forgive ${foe.name} for breaking the shrine at ${town.name}`, [holder, foe]); }
      else { say(`Pilgrims from all over the island began coming to the shrine at ${town.name}, raised after ${t.why}.`, 'thread'); leave('holy', `the shrine at ${town.name}, a place of pilgrimage`, holder); }
    } },
  { id: 'forgeryExposed', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('forgery', t => W.y - t.y >= 20 && W.island.schools && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const clerk = person('Tadoro');
      for (const l of W.legacy) if (l.kind === 'claim' && l.who.includes(a.name) && l.text.includes(T(t.town).name)) l.kind = 'exposed'; say(`${clerk}, going through the old deeds, showed that the deed ${a.name} had produced for ${T(t.town).name} in ${t.y} was forged. ${cap(a.name)} were shamed before the island.`, 'thread'); addGriev(b, a, 1); leave('saying', `"as honest as a ${a.name.replace(/^the /, '')} deed": not at all`, a);
    } },
  { id: 'bloodAnswered', kind: 'thread', chance: .3, gap: 5, find: () => { const t = shuffle(openT('blood', t => W.y - t.y >= 5 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const r = rnd();
      if (r < .4) { const dead = person(a.people, houseOf(a)); say(`${cap(b.name)} answered the killing of ${t.dead}: ${dead} of ${a.name} was found dead on the road.`, 'fight'); addGriev(a, b, 2); openThread('blood', { a: b.id, b: a.id, dead, chain: (t.chain || 1) + 1 }); }
      else if (r < .75) { say(`${cap(a.name)} paid a blood-price for ${t.dead}, and ${b.name} accepted it.`, 'thread'); R(a, b).griev = {}; settle(a, b); }
      else { say(`The killing of ${t.dead} was set aside when a daughter of ${b.name} married a son of ${a.name}.`, 'thread'); R(a, b).griev = {}; R(a, b).ties.add('marriage'); settle(a, b); }
    } },
  { id: 'splitAfter', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('split', t => W.y - t.y >= 25 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .5) { R(a, b).griev = {}; R(a, b).ties.add('marriage'); say(`The grandchildren of those who split in ${t.y} married across the line, and ${a.name} and ${b.name} called each other kin again.`, 'thread'); }
      else { addGriev(a, b, 2); addGriev(b, a, 2); say(`At the funeral of ${t.leader}, who had led ${b.name} away from ${a.name}, the two sides quarrelled over his grave and came to blows.`, 'thread'); }
    } },
  // new everyday events that open threads of their own
  { id: 'hostages', kind: 'bond', chance: .025, gap: 45, find: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const child = person(a.people, houseOf(a)); say(`To keep the peace, ${a.name} sent ${child}, a boy of their leading house, to be raised among ${b.name}.`, 'bond'); openThread('hostage', { a: a.id, b: b.id, child });
    } },
  { id: 'hostageGrown', kind: 'thread', chance: .3, gap: 10, find: () => { const t = shuffle(openT('hostage', t => W.y - t.y >= 20 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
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
      if (rnd() < .5) { say(`${cap(b.name)} still had ${t.what} lent by ${a.name}. When it was asked for, they said it had been a gift.`, 'thread'); addGriev(a, b, 2); leave('claim', `${a.name} want back ${t.what}, lent to ${b.name} in ${t.y}`, [a, b]); }
      else say(`${cap(b.name)} returned ${t.what} to ${a.name}${R(a, b).noGift ? '' : ' with a gift of their own'}.`, 'thread');
    } },
);

// ---------- lesson stories: arcs that run across generations ----------
// each arc: start() binds it to the world (or null); steps run in order, each after a wait, and may branch.
// a finished arc becomes one of the stories every child on the island knows.
const ARCS = [
  { id: 'guest', lesson: 'a guest under your roof is sacred',
    start: () => { const p = pairsNear(90)[0]; return p && W.y > 15 ? { host: p[0].id, guest: p[1].id } : null; },
    steps: [
      st => { const h = G(st.host), g = G(st.guest); st.killer = person(h.people, houseOf(h)); st.victim = person(g.people, houseOf(g)); st.at = seat(h).name; addGriev(g, h, 5);
        say(`At a feast in ${st.at}, ${st.killer} of ${h.name} killed his guest ${st.victim} of ${g.name} over an old insult, under his own roof.`, 'arc'); return [1, 3]; },
      st => { const h = G(st.host), g = G(st.guest); for (const o of live()) if (o !== h) R(h, o).trust -= 1; addCustom(g, `no one of ${g.name} will eat under a roof of ${h.name}`);
        say(`Word of the guest killed at ${st.at} had gone round the island. ${cap(g.name)} swore never to eat under a roof of ${h.name}, and others were slow to accept their hospitality.`, 'arc'); return [10, 35]; },
      st => { const h = G(st.host); const d = pick(['a fire took the great hall', 'a fever went through the seat', 'the river took the lower town']); st.end = d; h.pop = Math.max(1, h.pop - 1);
        say(`In ${seat(h).name} ${d}. People all over the island said it was the price of the guest killed at ${st.at}.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Guest at ${st.at}.** ${st.killer} killed ${st.victim}, his guest, at his own table. ${cap(G(st.guest).name)} have refused the hospitality of ${G(st.host).name} ever since, and when ${st.end}, everyone knew why.` },
  { id: 'deepMine', lesson: 'take only what the land gives',
    start: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine >= 40 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id))); return t ? { town: t.id } : null; },
    steps: [
      st => { const t = T(st.town); st.name = t.name; say(`The miners at ${t.name}, chasing the last of the vein, broke into a great cold hollow beneath the mountain. A wind came up out of it that smelled of nothing they knew.`, 'arc'); return [0, 6]; },
      st => { const t = T(st.town), g = G(t.holder); st.collapse = rnd() < .55;
        if (st.collapse) { t.ruin = true; t.notes.push(`collapsed in ${W.y}; the dead were never brought up`); if (g) { g.pop = Math.max(1, g.pop - 1); addCustom(g, `no one of ${g.name} digs below the marks their grandmothers cut`); ruinCleanup(t, g); } say(`The deep galleries of ${t.name} fell in during a shift, and the miners inside were never brought up. The town was abandoned.`, 'arc'); }
        else { if (g) addCustom(g, `the deep hollow under ${t.name} is walled up and never spoken of`); say(`The water that ran out of the hollow under ${t.name} soured the river below it, and children downstream sickened. The miners walled the hollow up.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => st.collapse ? `**The Hollow under ${st.name}.** The miners dug past the vein, looking for more, until the mountain closed over them. Their bones are still down there, and no one of their people digs below the old marks.` : `**The Hollow under ${st.name}.** The miners dug past the vein, looking for more, and let out a water that poisoned the children downstream. They walled the hollow up, but the river still runs a little sour.` },
  { id: 'stranger', lesson: 'a stranger turned away is an enemy made; a stranger taken in is a friend for ever',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const p = pairsNear(100)[0]; return p ? { a: p[0].id, b: p[1].id, people: W.tadoro.length && rnd() < .4 ? 'Tadoro' : 'Qotiro' } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.who = st.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'; st.at = pick(townsOf(a)).name; st.home = seat(b).name;
        if (st.people === 'Qotiro') W.qotiro.push({ house: pick(PEOPLE.Qotiro.houses), how: 'refugees', at: st.home, y: W.y }); else W.tadoro.push({ who: 'refugees', at: st.home, y: W.y }); say(`A boat of starving ${st.who} put in at ${st.at}. ${cap(a.name)} turned them back to sea. They came ashore again at ${st.home}, where ${b.name} took them in.`, 'arc'); return [30, 70]; },
      st => { const a = G(st.a), b = G(st.b); R(b, a); st.repay = st.people === 'Qotiro' ? `their grandchildren fought for ${b.name} whenever asked, and asked nothing for it` : `their grandchildren taught the children of ${b.name} to read before anyone else on the island`; b.wealth += 1;
        say(`The ${st.who} sheltered at ${st.home} had prospered. ${cap(st.repay)}.`, 'arc'); return [5, 40]; },
      st => { const a = G(st.a); a.pop = Math.max(1, a.pop - 1); say(`In a hungry year ${a.name} sent to the ${st.who} families for help. They answered that they remembered the boat turned back at ${st.at}.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Boat Turned Back.** ${cap(G(st.a).name)} sent a boat of starving ${st.who} back to sea; ${G(st.b).name} took them in. Two generations later ${st.repay.replace(/^their/, 'the strangers\'')}, and when ${G(st.a).name} were hungry, the same families remembered the boat.` },
  { id: 'brothers', lesson: st => st.mend || st.healedLate ? 'what pride divides, only patience mends' : 'what pride divides, it rarely mends',
    start: () => { if (live().length >= 7) return null; const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.elder = given('Roduro') + ` of the ${g.house} House`; st.younger = given('Roduro') + ` of the ${g.house} House`; const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0];
        const n = { id: 'g' + W.groups.length, people: 'Roduro', pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: st.younger, house: g.house, houses: [g.house, takeHouse('Roduro')], seat: far.id };
        n.name = named(`the Younger House of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id; st.n = n.id; st.far = far.name;
        say(`When the old head of ${g.name} died, the council could not choose between his sons. ${st.elder} kept ${seat(g).name}; ${st.younger} took ${far.name} and founded ${n.name}.`, 'arc'); addGriev(g, n, 2); addGriev(n, g, 2); return [10, 30]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; addGriev(g, n, 2); addGriev(n, g, 2);
        say(`The brothers' sons quarrelled over their father's herds, and a cousin was killed at ${st.far}. Neither brother would bend.`, 'arc'); return [35, 70]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; st.mend = rnd() < .4;
        if (st.mend) { R(g, n).griev = {}; settle(g, n); for (const t of townsOf(n)) t.holder = g.id; n.gone = true; say(`Long after both brothers were dead, their great-grandchildren married, and ${n.name} came back under the council of ${g.name}. ${cap(st.far)} has been part of ${g.name} again ever since.`, 'arc'); }
        else { addGriev(g, n, 3); addGriev(n, g, 3); say(`${st.younger}'s grandson killed ${st.elder}'s grandson in a duel at the boundary stones. The two houses have been enemies since.`, 'arc'); leave('grudge', `${g.name} and ${n.name}, sprung from two brothers, are bitter enemies`, [g, n]); }
        return 'done'; },
    ],
    tale: st => `**The Two Sons.** ${st.elder} and ${st.younger} could not share their father's seat, so they split his people. ${st.mend ? 'It took four generations and a marriage to make them one people again.' : st.healedLate ? `Their grandsons fought at the boundary stones, and it took another generation and a marriage before the two houses would sit at one table.` : `Their grandsons fought at the boundary stones, and ${G(st.g).name} and ${G(st.n).name} are enemies still.`}` },
  { id: 'oath', lesson: st => st.kept ? 'your word binds you, whatever it costs' : 'a broken word is never forgotten',
    start: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.stones = pick(townsOf(a)).name; R(a, b).ties.add('oath');
        say(`The heads of ${a.name} and ${b.name} swore on the standing stones above ${st.stones} that each would answer the other's need.`, 'arc'); return [15, 60]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; const k = pick(['sea', 'harvest', 'march']); st.need = k === 'sea' ? `raiders came by sea against ${b.name}` : k === 'harvest' ? `a bad harvest left ${b.name} starving` : `${b.name}'s neighbours marched on them`; st.kept = rnd() < .6;
        st.cost = /harvest/.test(st.need) ? 'emptied their own granaries to do it' : 'buried many of their own'; if (st.kept) { a.pop = Math.max(1, a.pop - 1); a.wealth = Math.max(0, a.wealth - 1); R(a, b).trust += 3; say(`When ${st.need}, ${a.name} kept the oath of the stones and ${st.cost}.`, 'arc'); addCustom(b, `${b.name} toast ${a.name} first at every feast`); }
        else { for (const o of live()) if (o !== a) R(a, o).trust -= 1; addGriev(b, a, 3); say(`When ${st.need}, ${a.name} did not come. The oath of the stones above ${st.stones} was broken.`, 'arc'); leave('saying', `"to swear like ${a.name.replace(/^the /, '')}": to make a promise you won't keep`, a); }
        return 'done'; },
    ],
    tale: st => `**The Oath of the Stones.** ${cap(G(st.a).name)} and ${G(st.b).name} swore on the stones above ${st.stones} to answer each other's need. When ${st.need}, ${st.kept ? `${G(st.a).name} came, and ${st.cost}. Nobody on the island has forgotten.` : `${G(st.a).name} stayed home, and the island has never trusted their word since.`}` },
  { id: 'famine', lesson: 'no one survives alone',
    start: () => live().length >= 3 && W.y > 30 ? {} : null,
    steps: [
      st => { const gs = live().slice().sort((x, y) => y.wealth - x.wealth); st.hoard = gs[0].id; st.share = gs.slice(1).sort(() => rnd() - .5)[0].id; for (const g of live()) g.pop = Math.max(1, g.pop - 1); st.y0 = W.y;
        say(`Three harvests failed in a row. ${cap(G(st.hoard).name)} shut their granaries and turned the hungry away. ${cap(G(st.share).name)}, who had less, opened theirs to anyone who came.`, 'arc'); for (const o of live()) if (o.id !== st.hoard) addGriev(o, G(st.hoard), 1.5); return [20, 60]; },
      st => { const h = G(st.hoard), s = G(st.share); if (!h || h.gone) return 'fail'; h.pop = Math.max(1, h.pop - 1);
        say(`A winter came that broke ${h.name}'s stores. Their neighbours sent nothing, saying only: remember the years of ${st.y0}.`, 'arc'); if (s && !s.gone) addCustom(s, `on the sharing day ${s.name} feed anyone who comes to their door, in memory of the famine of ${st.y0}`); return 'done'; },
    ],
    tale: st => `**The Shut Granaries.** In the famine of ${st.y0}, ${G(st.hoard).name} kept their grain and ${G(st.share).name} gave theirs away. When the hard years came for ${G(st.hoard).name}, no one opened a door to them.` },
  { id: 'lie', lesson: 'a written lie poisons every honest page after it',
    start: () => { if (!W.island.records) return null; const p = pairsNear(70, (a, b) => townsOf(b).filter(t => t.id !== b.seat).length)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); const t = townsOf(b).filter(t => t.id !== b.seat && !t.forged)[0]; if (!t) return 'fail'; t.forged = true; st.town = t.id; st.name = t.name; st.scribe = person('Roduro', houseOf(a)); t.holder = a.id;
        say(`${st.scribe}, a scribe of ${a.name}, wrote a deed giving ${t.name} to his people and aged it with smoke. The arbiters accepted it, and ${b.name} had to give the town up.`, 'arc'); addGriev(b, a, 3); return [20, 60]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; const t = T(st.town); st.back = rnd() < .6;
        if (st.back && t.holder === a.id) { t.holder = b.id; say(`A Ṭaḍoro clerk found the forger's mistake: the deed named a house that did not yet exist when it was supposedly written. ${cap(st.name)} went back to ${b.name}.`, 'arc'); }
        else { addGriev(b, a, 3); say(`A Ṭaḍoro clerk proved the deed to ${st.name} was forged, but ${a.name} kept the town by force.`, 'arc'); leave('grudge', `${b.name} want ${st.name} back, taken by a forged deed`, [a, b]); }
        W.island.witnesses = true; leave('custom', `since the forged deed to ${st.name}, every deed on the island must be witnessed by three houses`, null); return 'done'; },
    ],
    tale: st => `**The Smoked Deed.** ${st.scribe} forged a deed to ${st.name}, and for a generation the lie stood. ${st.back ? 'When it was found out, the town went back.' : 'When it was found out, his people kept the town anyway.'} Since then no deed on the island is trusted without three houses' witness.` },
  { id: 'founder', lesson: 'the great are remembered greater than they were',
    start: () => W.y < 80 && roduro().length ? { g: pick(roduro()).id } : null,
    steps: [
      st => { const g = G(st.g); st.who = person('Roduro', houseOf(g)); st.deed = pick(['taught the houses to grow stone from living rock', 'set down the first rules for sharing water', 'led the people through the long famine']);
        say(`${st.who}, head of ${g.name}, ${st.deed}.`, 'arc'); return [50, 100]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; say(`Among ${g.name}, the songs about ${st.who} had grown in the telling. Deeds done by others were now told as theirs.`, 'arc'); return [30, 80]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.short = st.who.split(' ')[0]; W.figures.push({ who: st.who, group: g.name, truth: `a head of ${g.name} who ${st.deed}`, y: W.y });
        say(`${cap(g.name)} began keeping a holy day for ${st.short}, now called a protector of the houses, more than a person.`, 'arc'); leave('holy', `a holy day for ${st.short}, honoured as a protector of ${g.name}`, g); return 'done'; },
    ],
    tale: st => `**${st.short} the Protector.** A head of ${G(st.g).name} who ${st.deed}. Over the generations the songs gave ${st.short} the deeds of many others, until ${st.short} was honoured more than a person.` },
  { id: 'boast', lesson: 'the world humbles those who forget their place in it',
    start: () => { const g = pick(live().filter(g => g.wealth >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.what = g.people === 'Horaro' ? pick(['fished on the day of the drowned, which their mothers had kept holy', 'took the boats out past the reef the elders called forbidden']) : pick(['grew their hall higher than the hall of the founders, against the old rule', 'cut the sacred grove above the town for timber']); st.at = seat(g).name;
        say(`${cap(g.name)}, grown rich, ${st.what}. Their elders warned them.`, 'arc'); return [1, 10]; },
      st => { const g = G(st.g); st.fall = g.people === 'Horaro' ? 'a storm smashed every boat in the harbour' : pick(['the new hall burned to its footings', 'a sickness took one child in three', 'the river took the lower town']); g.pop = Math.max(1, g.pop - 1); g.wealth = Math.max(0, g.wealth - 1);
        say(`At ${st.at} ${st.fall}. The old people said they had warned them.`, 'arc'); addCustom(g, `${g.name} never ${st.what.replace(/, against the old rule|, which their mothers had kept holy| the elders called forbidden/g, '').replace(/^grew/, 'grow').replace(/^cut/, 'cut').replace(/^fished/, 'fish').replace(/^took/, 'take')} again`); return 'done'; },
    ],
    tale: st => `**The Warning at ${st.at}.** ${cap(G(st.g).name)} grew proud and ${st.what}. Within a few years ${st.fall}. Maybe it was chance, but no one there tells it that way.` },
  { id: 'vengeance', lesson: 'vengeance has no end but the grave',
    start: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 2)[0]; return p ? { a: p[0].id, b: p[1].id, n: 0 } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.ha = pick((a.houses || []).filter(h => !W.extinct.has(h) && h !== a.house)); st.hb = pick((b.houses || []).filter(h => h !== st.ha && !W.extinct.has(h) && h !== b.house)); if (!st.ha || !st.hb) return 'fail'; st.first = given(a.people);
        st.y0 = W.y; say(`${st.first} of the ${st.ha} house (${a.name}) was killed by men of the ${st.hb} house (${b.name}). His brothers swore they would have blood.`, 'arc'); return [20, 35]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; say(`The ${st.ha} house killed two of the ${st.hb} house on the road. The ${st.hb} house burned ${/^[AEIOU]/.test(st.ha) ? 'an' : 'a'} ${st.ha} farm with the family inside.`, 'arc'); addGriev(G(st.a), G(st.b), 2); addGriev(G(st.b), G(st.a), 2); return [35, 55]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; const a = G(st.a), b = G(st.b);
        st.span = W.y - st.y0; W.extinct.add(st.ha); W.extinct.add(st.hb); say(`${st.span >= 70 ? 'By the third generation of the feud' : 'At last'}, the last men of the ${st.ha} house and the ${st.hb} house killed each other at a ford. Both houses died out. Their lands went to cousins, who swore the feud ended there.`, 'arc'); addCustom(a, `a blood feud in ${a.name} must be taken to the council before any blow is struck`); addCustom(b, `the elders of ${b.name} may forbid a blood feud`); return 'done'; },
    ],
    tale: st => `**The Ford of the Last Men.** The ${st.ha} house and the ${st.hb} house killed each other for ${st.span >= 70 ? 'three generations, over a death no one alive remembered' : st.span + ' years'}, until their last men died in the same ford. Neither house exists any more.` },
  // ---- ten more lesson stories ----
  { id: 'healer', lesson: st => st.paid ? 'what is owed to those who save you is owed for ever' : 'ingratitude is a debt that comes due',
    start: () => { if (!W.tadoro.length) return null; const g = pick(roduro()); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.heir = given('Roduro') + ` of the ${g.house} House`; st.healer = person('Tadoro'); st.ill = pick(['a wound gone bad', 'a fever no one else could break', 'a fall from the quarry face']);
        say(`The heir of ${g.name}, ${st.heir}, lay dying of ${st.ill}. The Ṭaḍoro healer ${st.healer} sat with him nine nights and brought him back. The council promised her a house and a field at ${seat(g).name} for as long as her line lasted.`, 'arc'); return [15, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.paid = rnd() < .55;
        if (st.paid) { say(`When ${st.heir} became head of ${g.name}, he gave the healer's granddaughter a seat at his council, saying a promise made over his own sickbed could not be made small.`, 'arc'); addCustom(g, `a seat at the council of ${g.name} is kept for the line of the healer ${st.healer.split(' ')[0]}`); }
        else { g.customs = g.customs; say(`${st.heir}, now head of ${g.name}, took back the healer's field to give to a cousin. Her family left for another town, and the Ṭaḍoro there stopped coming to ${seat(g).name}.`, 'arc'); g.wealth = Math.max(0, g.wealth - 1); leave('saying', `"a ${g.name.replace(/^the /, '')} promise": one kept only while the sickness lasts`, g); }
        return 'done'; },
    ],
    tale: st => `**The Healer's Field.** ${st.healer} sat nine nights with the dying heir ${st.heir} and brought him back. ${st.paid ? 'When he ruled, he gave her line a seat at his council, and it has never been taken away.' : 'When he ruled, he took back the field he had promised her. The Ṭaḍoro have not forgotten.'}` },
  { id: 'lovers', lesson: st => st.ending === 'bridge' ? 'love that is forbidden finds another way' : st.ending === 'exile' ? 'to choose love can cost everything else' : 'those who forbid love reap grief',
    start: () => { const p = pairsNear(90, (a, b) => a.people !== b.people || griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.him = given(a.people); st.her = given(b.people); st.place = pick(W.towns.filter(t => !t.ruin && (t.neutral || t.holder === a.id || t.holder === b.id))).name;
        say(`${st.him} of ${a.name} and ${st.her} of ${b.name} met at ${st.place} and wished to marry. Both families forbade it.`, 'arc'); return [1, 3]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.ending = pick(['drowned', 'exile', 'bridge']);
        if (st.ending === 'drowned') { addGriev(a, b, 1.5); addGriev(b, a, 1.5); say(`${st.him} and ${st.her} tried to cross the water together on a winter night and were drowned. Each family blamed the other.`, 'arc'); return 'done'; }
        if (st.ending === 'exile') { say(`${st.him} and ${st.her} ran away together and were cast out by both their peoples. They lived the rest of their lives in a hut on the shore, and neither family ever visited.`, 'arc'); return 'done'; }
        say(`${st.him} and ${st.her} ran away together. Their families cursed them, and in time the curses wore out.`, 'arc'); return [20, 30]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'done'; st.child = given(a.people); R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2;
        st.two = a.people !== b.people; say(`${st.child}, the child of ${st.him} and ${st.her}, grew up ${st.two ? 'speaking both tongues' : 'belonging to both houses'}. When ${a.name} and ${b.name} next quarrelled, it was ${st.child} who carried words between them, and the quarrel ended.`, 'arc'); return 'done'; },
    ],
    tale: st => st.ending === 'drowned' ? `**The Winter Crossing.** ${st.him} and ${st.her} were forbidden to marry. They tried to cross the water together on a winter night, and both were drowned. Each family still blames the other.`
      : st.ending === 'exile' ? `**The Hut on the Shore.** ${st.him} and ${st.her} chose each other over their peoples, and both peoples cast them out. They grew old together, and no one of their blood came to bury them.`
      : `**The Child of ${st.two ? 'Two Tongues' : 'Both Houses'}.** ${st.him} and ${st.her} ran away when their families forbade their marriage. Their child ${st.child} grew up between ${st.two ? 'two peoples' : 'two feuding houses'} and made peace between them.` },
  { id: 'tender', lesson: st => st.turned ? 'what you build to harm will one day be turned on you' : 'some skills should not be sold to anger',
    start: () => { const p = pairsNear(70, (a, b) => a.people === 'Roduro' && griev(a, b) >= 1.5)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.tender = person('Roduro', houseOf(a));
        say(`${cap(a.name)} ordered their eldest Stone Tender, ${st.tender}, to grow a war-wall facing ${b.name}. He refused, saying stone was grown for homes and the dead, not for killing. He was sent away.`, 'arc'); return [3, 10]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.turned = rnd() < .5;
        if (st.turned) { const t = townsOf(a).filter(t => t.id !== a.seat)[0]; if (!t) return 'fail'; t.holder = b.id; st.town = t.name; addGriev(a, b, 3); say(`Younger Tenders grew the war-wall at ${t.name} instead. Within a generation ${b.name} took the town, and its wall now faces ${a.name}.`, 'arc'); }
        else { say(`${st.tender} lived out his life teaching the Horaro to grow pilings. The war-wall was never built, and when he died both ${a.name} and ${b.name} sent mourners.`, 'arc'); R(a, b).trust += 1; }
        return 'done'; },
    ],
    tale: st => `**The Tender Who Would Not.** ${st.tender} refused to grow a war-wall and was sent away for it. ${st.turned ? `The wall was grown by others at ${st.town}, and in time it faced the people who built it.` : 'The wall was never built, and both sides came to his funeral.'}` },
  { id: 'omen', lesson: st => st.heeded ? 'heed the warnings you do not want to hear' : 'those who mock warnings learn too late',
    start: () => { const g = pick(live().filter(g => townsOf(g).some(t => W.qotiro.some(q => q.at === t.name)))); if (!g) return null; return { g: g.id, town: townsOf(g).find(t => W.qotiro.some(q => q.at === t.name)).id }; },
    steps: [
      st => { const g = G(st.g); st.priestess = given('Qotiro'); st.at = T(st.town).name; st.how = pick(['read the smoke', 'read the bones of a gull', 'watched the birds leave the marsh in the wrong season']); st.danger = coastal(g) ? 'the sea would come over the shore' : 'the hill above the town would come down';
        say(`A Qotiro priestess, ${st.priestess}, living at ${st.at}, ${st.how} and told ${g.name} that ${st.danger} within the year. Most laughed.`, 'arc'); return [0, 1]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.heeded = rnd() < .45; g.pop = Math.max(1, g.pop - (st.heeded ? 0 : 1));
        if (st.heeded) { say(`A few families of ${g.name} listened and moved to high ground. When ${st.danger.replace('would come', 'came')}, they were the ones who lived. They kept ${st.priestess} with honour for the rest of her life.`, 'arc'); addCustom(g, `${g.name} hear any Qotiro priestess who asks to speak, since the warning of ${st.priestess}`); }
        else { say(`${cap(st.danger.replace('would come', 'came'))} that autumn, as ${st.priestess} had said. Half of ${st.at} was lost. She left the island and was never seen again.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Priestess at ${st.at}.** ${st.priestess} warned that ${st.danger}. ${st.heeded ? 'The few who listened were the few who lived.' : 'They laughed at her, and it came, and half the town was lost.'}` },
  { id: 'gift', lesson: 'a gift is a bond, not a bargain',
    start: () => { const p = pairsNear(80, (a, b) => (a.people === 'Horaro') !== (b.people === 'Horaro'))[0]; return p ? { h: (p[0].people === 'Horaro' ? p[0] : p[1]).id, r: (p[0].people === 'Horaro' ? p[1] : p[0]).id } : null; },
    steps: [
      st => { const h = G(st.h), r = G(st.r); st.what = pick(['a whole season\'s catch of eels', 'a new boat for their headman', 'a wedding feast for their eldest daughter']);
        st.pay = W.island.coin ? 'sent payment in coin' : 'sent back its exact worth in grain and sheep'; say(`After a hard year, ${h.name} gave their Roduro neighbours, ${r.name}, ${st.what}, as Horaro do. ${cap(r.name)} tallied it and ${st.pay} the next day. The Horaro took the payment as an insult: it meant the bond was refused.`, 'arc'); addGriev(h, r, 2); R(h, r).noGift = true; return [10, 40]; },
      st => { const h = G(st.h), r = G(st.r); if (!alive2(st.h, st.r)) return 'fail'; st.mended = rnd() < .6;
        if (st.mended) { R(h, r).griev = {}; settle(h, r); R(h, r).ties.add('gift'); say(`A head of ${r.name} who had grown up among Horaro friends went to ${seat(h).name} with no coin at all, only a gift of his own, and asked to start again. The two have exchanged gifts at midwinter ever since.`, 'arc'); addCustom(r, `${r.name} never pay for a Horaro gift`); R(h, r).noGift = false; }
        else { addGriev(h, r, 1); R(h, r).noGift = true; say(`${cap(h.name)} never gave ${r.name} another gift. They traded only for coin, and coldly.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Paid Gift.** ${cap(G(st.h).name)} gave ${st.what} to their Roduro neighbours, who paid for it and so refused the bond. ${st.mended ? 'It took a generation, and a gift given back, to mend it.' : 'They never gave another.'}` },
  { id: 'poison', lesson: 'what is taken by blood is held by fear',
    start: () => { const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.uncle = given('Roduro') + ` of the ${g.house} House`; st.nephew = given('Roduro');
        say(`The head of ${g.name} died suddenly at a feast. His brother ${st.uncle} took the seat while the heir, the boy ${st.nephew}, was still too young. Some said the wine had been poisoned.`, 'arc'); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; say(`${st.uncle} ruled ${g.name} well enough, but slept with guards at his door and tasters at his table. The boy ${st.nephew} grew up watched.`, 'arc'); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.end = pick(['nephew', 'line']);
        say(st.end === 'nephew' ? `${st.nephew}, grown, accused his uncle before the council and named the servant who had carried the cup. ${st.uncle} was walked to the boundary stones and sent away with nothing.` : `${st.uncle} died old and afraid. His sons fought over the seat as he had taken it, and both died of it; the seat went back to the line of ${st.nephew}.`, 'arc'); addCustom(g, `a new head of ${g.name} must eat from the common pot at their first feast`); return 'done'; },
    ],
    tale: st => `**The Cup at the Feast.** ${st.uncle} poisoned his brother to rule ${G(st.g).name}, and ruled well, and was afraid every night of his life. ${st.end === 'nephew' ? `The nephew he cheated grew up and sent him away.` : 'His own sons killed each other over the seat he stole.'}` },
  { id: 'wall', lesson: 'walls keep out more than enemies',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const t = pick(W.towns.filter(t => !t.ruin && t.holder && (t.neutral || ['crossing', 'harbour', 'grain', 'valley'].includes(t.kind)))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name;
        say(`Afraid of the newcomers, ${g.name} grew a wall around ${t.name} and closed its gates to all strangers.`, 'arc'); return [20, 40]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; t.size = Math.max(0, (t.size || 1) - 1); g.wealth = Math.max(0, g.wealth - 1);
        say(`The traders went round ${st.name} to other towns, and the young went with them. A generation later half the houses inside the wall stood empty.`, 'arc'); return [10, 30]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; st.opened = rnd() < .6;
        say(st.opened ? `${cap(g.name)} opened the gates of ${st.name} again and cut a market square where the wall had been.` : `The wall of ${st.name} still stands, and the town inside it is quiet.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Shut Gates of ${st.name}.** ${cap(G(st.g).name)} walled ${st.name} against strangers, and kept out the trade and the young with them. ${st.opened ? 'Their grandchildren opened the gates again.' : 'The wall still stands around a half-empty town.'}` },
  { id: 'vigil', lesson: 'one person\'s courage can carry a whole town',
    start: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder && ['valley', 'crossing', 'grain', 'harbour', 'fishing'].includes(t.kind))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.who = given(g.people); st.role = pick(['widow', 'old shepherd', 'fisher boy', 'blind miller']); st.lived = rnd() < .3; st.what = ['harbour', 'fishing'].includes(t.kind) ? 'kept the beacon lit on the point all through a storm night, so the boats could find their way home' : 'stood at the old sluice all night as the river rose, working the gate by hand while the town slept';
        st.pr = /widow/.test(st.role) ? 'she' : 'he'; say(`${st.who}, ${/^[aeiou]/.test(st.role) ? 'an' : 'a'} ${st.role} of ${st.name}, ${st.what}. ${st.lived ? `In the morning ${st.pr} was found alive at the post, and never walked well again.` : `In the morning ${st.pr} was found dead of cold at the post.`}`, 'arc'); return [1, 5]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; addCustom(g, pick([`on the night of ${st.who}'s vigil the people of ${st.name} keep one lamp burning till dawn`, `children of ${st.name} are told the story of ${st.who} on the night they first stay up till dawn`, `a stone at ${st.name} carries ${st.who}'s name, and no one may sit on it`]));
        say(`The people of ${st.name} raised a stone where ${st.who} had kept the vigil. On that night each year one lamp burns in every house until dawn.`, 'arc'); return 'done'; },
    ],
    tale: st => `**${st.who}'s Vigil.** ${/^[aeiou]/.test(st.role) ? 'An' : 'A'} ${st.role} of ${st.name} ${st.what}. ${st.lived ? `${cap(st.pr)} lived, but never walked well again.` : `${cap(st.pr)} was found dead at the post in the morning.`} Every house in ${st.name} still keeps a lamp burning one night a year in ${st.who}'s name.` },
  { id: 'vow', lesson: st => st.kept ? 'a vow to the gods is paid in full' : 'the gods remember what people forget',
    start: () => W.y > 40 ? { g: pick(live()).id } : null,
    steps: [
      st => { const g = G(st.g); st.god = g.people === 'Horaro' ? 'Horahìda of the seas' : pick(['Guʻehiqì of the fruit and root', 'Dodìṭo of the stone']); st.at = seat(g).name;
        say(`In the third year of drought, the elders of ${g.name} swore before ${st.god} that if rain came, they would ${pick([`raise a shrine at ${st.at} greater than their own hall`, `give a tenth of every harvest for three generations to a shrine at ${st.at}`, `grow a shrine of living stone at ${st.at}, its roof higher than any house`])}. The rain came within the month.`, 'arc'); return [5, 20]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.kept = rnd() < .5;
        if (st.kept) { g.wealth = Math.max(0, g.wealth - 1); say(`${cap(g.name)} spent a generation's wealth on the shrine of ${st.god} at ${st.at}, as they had sworn. Its roof is higher than their hall's to this day.`, 'arc'); leave('holy', `the great shrine of ${st.god} at ${st.at}, raised to pay a vow`, g); return 'done'; }
        say(`The good years came, and ${g.name} built their shrine smaller than they had sworn, then smaller still. Some of the old people would not walk past it.`, 'arc'); return [10, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; g.pop = Math.max(1, g.pop - 1);
        say(`Drought came again to ${g.name}, worse than before. This time no one dared to swear anything. The elders finished the shrine to ${st.god} at its first promised size, with nothing left to spare.`, 'arc'); leave('holy', `the shrine of ${st.god} at ${st.at}, finished late`, g); return 'done'; },
    ],
    tale: st => `**The Shrine at ${st.at}.** In a drought ${G(st.g).name} swore a shrine to ${st.god} if the rain came. It came. ${st.kept ? 'They built it as sworn, and have never lacked rain since.' : 'They built it smaller than they had sworn, and the next drought was worse. They finished it then.'}` },
  { id: 'students', lesson: st => st.peace ? 'children who learn together find it hard to make war' : 'a feud can be stronger than any friendship',
    start: () => { if (!W.island.schools) return null; const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.school = (W.towns.find(t => t.school && !t.ruin) || seat(a)).name; st.x = given(a.people); st.y2 = given(b.people);
        say(`At the Ṭaḍoro school in ${st.school}, ${st.x} of ${a.name} and ${st.y2} of ${b.name}, whose families did not speak, were set to copy the same book. They became friends.`, 'arc'); return [20, 35]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.peace = rnd() < .65;
        if (st.peace) { R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2; say(`Grown, ${st.x} and ${st.y2} each spoke for their people when the old quarrel flared. They met at ${st.school} and settled it over the same table where they had copied the book.`, 'arc'); }
        else { addGriev(a, b, 1); say(`Grown, ${st.x} and ${st.y2} found themselves on opposite sides when the old quarrel flared. ${st.y2} was killed in it, and ${st.x} never went back to the school.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Same Book.** ${st.x} and ${st.y2}, of feuding families, learned to write at the Ṭaḍoro school in ${st.school}. ${st.peace ? 'Grown, they ended the feud at the same table.' : 'The feud was stronger than the friendship, and one of them died in it.'}` },
];
function runArcs() {
  for (const a of W.arcs.filter(a => a.active)) {
    if (W.y < a.next) continue;
    if (a.wait && W.y - a.started > 200) { a.active = false; continue; }
    const res = ARCS.find(x => x.id === a.id).steps[a.step](a.st);
    if (res === 'fail') { a.active = false; continue; }
    if (res === 'done') { a.active = false; const def = ARCS.find(x => x.id === a.id); W.stories.push({ id: a.id, y: W.y, st: a.st, def }); continue; }
    a.step++; a.next = W.y + res[0] + Math.floor(rnd() * (res[1] - res[0] + 1));
  }
  const active = W.arcs.filter(a => a.active).length, total = W.arcs.length;
  if (active < 2 && total < 4 && rnd() < (W.y > 120 && total < 2 ? .3 : .06)) {
    const busy = new Set(W.arcs.filter(a => a.active).flatMap(a => Object.values(a.st).filter(v => typeof v === 'string' && /^g\d+$/.test(v))));
    for (const def of shuffle(ARCS)) { if (W.arcs.some(a => a.id === def.id)) continue; const st = def.start(); if (!st) continue; if (Object.values(st).some(v => typeof v === 'string' && busy.has(v))) continue; W.arcs.push({ id: def.id, st, step: 0, next: W.y, active: true, started: W.y }); break; }
  }
}

// ---------- run ----------
setup();
const start = { groups: W.groups.map(g => ({ name: g.name, people: g.people, towns: townsOf(g).map(t => t.name) })), quarrels: W.legacy.filter(l => l.kind === 'grudge').map(l => l.text) };
for (W.y = 5; W.y <= 300; W.y += 5) {
  for (const g of live()) if (rnd() < .25) g.pop = Math.min(9, g.pop + 1);
  let n = 0;
  for (const ev of shuffle(BANK)) { if (n >= 2) break; if (ev.once === 'world' && W.done['once:' + ev.id]) continue; if (W.y - (W.done['last:' + ev.id] ?? -99) < (ev.gap ?? 15)) continue; if (rnd() >= ev.chance) continue; JIT = n === 0 ? 2 + Math.floor(rnd() * 3) : Math.floor(rnd() * 2); const base = W.y; W.y = base - JIT; const b = ev.find(); if (!b) { W.y = base; continue; } const before = W.log.length; ev.run(b); W.y = base; if (W.log.length > before) { n++; W.done['last:' + ev.id] = W.y; W.done['once:' + ev.id] = 1; } }
  runArcs();
  for (const k in W.rel) for (const id in W.rel[k].griev) W.rel[k].griev[id] *= .985; // old grudges fade slowly unless fed
}

// ---------- write ----------
const md = [`# The island before the record, seed ${SEED}`, '', '## How it began', ''];
md.push(`The Roduro have always lived here. When the story begins there were ${start.groups.filter(g => g.people === 'Roduro').length} Roduro groups, with Horaro boat families beside them:`, '');
for (const g of start.groups) md.push(`- **${cap(g.name)}** (${g.people}): ${g.towns.join(', ')}.`);
md.push('', 'Old quarrels already stood between some of them:', '', ...start.quarrels.map(q => '- ' + cap(q) + '.'), '');
const ERAS = [[1, 100, 'The first century'], [101, 200, 'The second century'], [201, 300, 'The third century']];
for (const [a, b, n] of ERAS) { md.push(`## ${n} (years ${a}–${b})`, ''); for (const l of W.log.filter(l => l.y >= a && l.y <= b).sort((x, y) => x.y - y.y)) md.push(`- **${l.y}.** ${l.text}`); md.push(''); }
for (const x of W.stories) if (x.id === 'brothers' && !x.st.mend) { const g = G(x.st.g), n = G(x.st.n); if (g && n && (R(g, n).ties.has('marriage') || R(g, n).ties.has('oath')) && griev(g, n) < 1 && griev(n, g) < 1) x.st.healedLate = true; }
if (W.stories.length) { md.push('## The stories every child knows', ''); for (const x of W.stories) { const lesson = typeof x.def.lesson === 'function' ? x.def.lesson(x.st) : x.def.lesson; md.push(`- ${x.def.tale(x.st)} *The lesson: ${lesson}.*`); } md.push(''); }
md.push('## What year 300 inherits', '');
{ const open = W.arcs.filter(a => a.active && a.step > 0); const UNF = { healer: 'a promise made to a healer has not yet been kept or broken', lovers: 'two lovers from feuding families have run away together', tender: 'a Stone Tender refused to grow a war-wall', omen: 'a Qotiro priestess has given a warning', gift: 'a Horaro gift was paid for in coin', poison: 'a seat was taken after a suspicious death at a feast', wall: 'a town has shut its gates to strangers', vigil: 'a widow\'s vigil is newly remembered', vow: 'a vow to the gods is not yet paid', students: 'two children of feuding families are friends at a Ṭaḍoro school', guest: 'the killing of a guest is still unpunished', deepMine: 'the hollow under the mine lies open', stranger: 'the strangers taken in have not yet repaid their hosts, nor forgotten who turned them away', brothers: 'the two houses sprung from brothers are still quarrelling', oath: 'an oath sworn on the stones has not yet been tested', famine: 'those who shut their granaries in the famine have not yet been tested by hunger', lie: 'a forged deed has not yet been found out', founder: 'the songs about an old founder are still growing', boast: 'a proud boast is still waiting for its answer', vengeance: 'a blood feud between two houses is still running' }; const TH = { debt: t => `${G(t.debtor).name} have not repaid ${G(t.lender).name} for the grain of ${t.y < 0 ? 'the old days' : t.y}`, adopted: t => `the Qotiro family taken into ${G(t.g).name} in ${t.y} is growing up`, shrine: t => `the shrine at ${T(t.town).name} is still young`, forgery: t => `the deed ${G(t.a).name} produced in ${t.y} has not been tested`, blood: t => `${G(t.b).name} have not answered the killing of ${t.dead}`, split: t => `${G(t.b).name}, split from ${G(t.a).name} in ${t.y}, have not made peace with them`, hostage: t => `${t.child} is still being raised among ${G(t.b).name}`, loan: t => `${G(t.b).name} still hold ${t.what}, lent by ${G(t.a).name}` };
  const ths = W.threads.filter(t => t.open && TH[t.kind] && ['debtor', 'lender', 'g', 'a', 'b'].every(k => t[k] == null || (G(t[k]) && !G(t[k]).gone)) && !(t.town != null && T(t.town).ruin)).map(t => TH[t.kind](t));
  const all = [...open.map(a => UNF[a.id]), ...ths]; if (all.length) md.push(`**Still unfolding** (the detailed history picks these up): ${all.join('; ')}.`, ''); }
for (const g of live()) {
  md.push(`**${cap(g.name)}** (${g.people}). Towns: ${townsOf(g).map(t => t.name + (t.id === g.seat ? ' (seat)' : '')).join(', ')}.`);
  if (g.customs.length) md.push(`- Customs: ${g.customs.join('; ')}.`);
  if (g.ties.length) md.push(`- Ties: ${g.ties.join('; ')}.`);
  const gr = live().filter(o => o !== g && griev(g, o) >= .8).map(o => { const why = W.legacy.filter(l => l.kind === 'grudge' && l.who.includes(g.name) && l.who.includes(o.name) && (l.text.startsWith(g.name) || /^a |^the .* and .*, sprung|between/i.test(l.text))).pop(); return `${o.name} (${griev(g, o) >= 3 ? 'bitter' : 'wary'}${why ? ': ' + why.text : ': old quarrels over grazing and slights'})`; }); if (gr.length) md.push(`- Grudges against: ${gr.join(', ')}.`);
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
fs.mkdirSync(__dirname + '/out', { recursive: true });
fs.writeFileSync(`${__dirname}/out/broad_${SEED}.md`, md.join('\n'));
fs.writeFileSync(`${__dirname}/out/world300_${SEED}.json`, JSON.stringify({ seed: SEED, groups: W.groups, towns: W.towns, rel: Object.fromEntries(Object.entries(W.rel).map(([k, v]) => [k, { ...v, ties: [...v.ties] }])), legacy: W.legacy, qotiro: W.qotiro, tadoro: W.tadoro, island: W.island, figures: W.figures }, null, 1));
const kinds = {}; for (const l of W.log) kinds[l.kind] = (kinds[l.kind] || 0) + 1;
console.log(`seed ${SEED}: ${W.log.length} events`, JSON.stringify(kinds), `groups ${live().length}, towns ${W.towns.filter(t => !t.ruin).length}, ruins ${W.towns.filter(t => t.ruin).length}`);
