// Phase 2b: small places (Laz, 2026-12-09; design in claude/small-locations.md).
// Around every lived-in town: farmsteads, mills, landings, ferries, waystations, shrines, mines and the rest, each with the
// families who live there, named the way people.js names townsfolk. Some are always there where the land suits them;
// others grow out of the history (a hermit's hut where someone left everything, a sickhouse a healer opened, a sect's
// house, an orchard someone planted, a refugee camp of the people of a swallowed town). A manor is the seat of a leading
// family, with bound families on the farms, mill, quarry or landing that belong to it. Small places mostly host the
// people, items and scenes of stories that start elsewhere; a quest may start in one, but nothing forces it.
// steadings(world, island, simState, simLog) adds o.steads and returns a list of problems (empty when coherent).
const NAMES = require('./canon/names.json');
const LIFE = { Roduro: 150, Horaro: 100, Tadoro: 90, Qotiro: 60 };
const HOUSE = [['First', 'Long', 'Grey', 'Low', 'Ninth', 'Old', 'Deep', 'Moss', 'Ash', 'Broad', 'Still', 'High', 'Cold', 'Root', 'Seventh', 'Lichen'], ['Stone', 'Ring', 'Wall', 'Hearth',
  'Root', 'Door', 'Cairn', 'Roof', 'Arch', 'Step', 'Well']];
const DEED = ['Sea-crosser', 'Wall-breaker', 'Oath-holder', 'Gate-holder', 'Spear-breaker', 'Storm-walker', 'Brand-bearer', 'Hill-taker', 'Ash-walker', 'Shield-splitter'];
const LINE = ['Reef', 'Kelp', 'Pearl', 'Shell', 'Tide', 'Foam', 'Long Swell', 'Grey Shoal', 'Low Water', 'Skreel Rock', 'Deep Lagoon', 'Wrack'];

function steadings(o, M, ST, LOG) {
  const N = M.N, MI = M.cell, X = c => c % N, Y = c => (c / N) | 0, cellOf = (x, y) => Math.round(y / MI) * N + Math.round(x / MI);
  const miles = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) * MI;
  let seed = (o.world || 1) * 92821 + 5; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pk = a => a[Math.floor(R() * a.length)], rint = (a, b) => a + Math.floor(R() * (b - a + 1)), cap = s => s[0].toUpperCase() + s.slice(1);
  const land = c => c >= 0 && c < N * N && M.elev[c] > 0 && M.B[c] !== 'islet' && !M.lake[c] && !['sea', 'shallows', 'lake'].includes(M.B[c]);
  const nbr = c => [c - 1, c + 1, c - N, c + N, c - N - 1, c - N + 1, c + N - 1, c + N + 1].filter(x => x >= 0 && x < N * N);
  const coastal = c => land(c) && nbr(c).some(x => ['sea', 'shallows'].includes(M.B[x]));
  const riverAt = c => land(c) && !!M.river[c];
  const ogAt = c => !!(M.og && M.og[c]);
  const onRoad = new Map(); for (const r of o.roads || []) for (const c of r.path) onRoad.set(c, (onRoad.get(c) || 0) + 1);
  const P = Object.fromEntries(((ST && ST.persons) || []).map(p => [p.id, p])), NOW = (ST && ST.year) || 450;
  const LOGF = (LOG && (LOG.facts || LOG)) || [];
  const live = o.places.filter(p => p.detail), byName = n => o.places.find(p => p.name === n);
  const fac = n => o.factions.find(f => f.name === n) || null;
  const steads = [], problems = [], usedNames = new Set(), usedPlaceNames = new Set([...o.places.map(p => p.name), ...(o.sites || []).map(s => s.name)]);
  for (const t of live) for (const x of t.detail.named || []) usedNames.add(x.people + x.name.toLowerCase()), usedNames.add(x.people + x.name);
  const taken = [...o.places.map(p => p.cell), ...(o.sites || []).map(s => s.cell)];
  const free = (c, mi) => taken.every(t => miles(c, t) >= mi);
  // ---- people, named the way people.js names townsfolk ----
  function given(peo, g) { const L = NAMES[peo] || NAMES.Roduro; const pool = L.filter(x => x.g === g || x.g === 'Either');
    for (let i = 0; i < 40; i++) { const x = pk(pool); if (!usedNames.has(peo + x.n) || i > 30) { usedNames.add(peo + x.n); return x; } } return pk(pool); }
  function fullName(gv, peo, g, fam) { const G = cap(gv.n);
    if (peo === 'Roduro') return `${G} of the ${fam || pk(HOUSE[0]) + '-' + pk(HOUSE[1])} House`;
    if (peo === 'Qotiro') return R() < .5 ? `${G} ${pk(DEED)}` : `${G}, ${pk(['Third', 'Fourth', 'Fifth'])} Rung`;
    if (peo === 'Horaro') return `${G}, ${g === 'Female' ? 'daughter' : 'son'} of the ${fam || pk(LINE)} Line`;
    return `${G} of the ${pk(live.filter(q => q.tier === 'large' || q.tier === 'great').map(q => q.name).concat(live[0].name))} Road`; }
  const famName = peo => peo === 'Roduro' ? `${pk(HOUSE[0])}-${pk(HOUSE[1])}` : peo === 'Horaro' ? pk(LINE) : null;
  const pickPeople = (town, bias) => { const mix = Object.entries(town.detail.mix); if (bias && mix.some(([k, v]) => k === bias && v >= 5)) return bias;
    let r = R() * 100; for (const [k, v] of mix) if ((r -= v) < 0) return k === 'Tadoro' && R() < .7 ? mix[0][0] : k; return mix[0][0]; };
  function person(s, role, opt = {}) { const peo = opt.people || s.people, g = opt.gender || (R() < .5 ? 'Female' : 'Male'), gv = given(peo, g), life = LIFE[peo] || 100;
    const band = opt.old ? [.55, .8] : opt.young ? [.2, .3] : [.22, .6], age = Math.max(18, Math.round(life * (band[0] + R() * (band[1] - band[0]))));
    const x = { id: `${s.id}-n${s.named.length}`, name: cap(gv.n), full: fullName(gv, peo, g, opt.fam), meaning: gv.m, people: peo, gender: g, age, role, place: s.name, home: s.nearTown,
      faction: s.faction, ties: [], knows: opt.knows || [], offers: opt.offers || ['talk'] };
    s.named.push(x); return x; }
  function simPerson(s, id, role) { const q = P[id]; if (!q) return null;
    const x = { id: `${s.id}-n${s.named.length}`, sim: id, name: q.name, full: q.full || q.name, people: q.people, gender: q.sex === 'F' ? 'Female' : 'Male', age: q.age, role, place: s.name,
    home: s.nearTown, faction: q.faction, ties: [], knows: [], offers: ['talk'] }; s.named.push(x); return x; }
  // ---- names for the places themselves ----
  const W = { field: ['Hardgrain', 'Long Furrow', 'Bluestem', 'Stonebean', 'Linden', 'Mallow', 'Furzy', 'Stile', 'Burdock', 'Brinefield', 'Hayward', 'Cowslip', 'Stonefield', 'Greenrow',
    'Brookside', 'Hollow', 'Elder', 'Fern', 'Red Earth', 'Two Wells', 'Low Meadow', 'Hazel', 'Sorrel', 'Windgap', 'Thistle', 'Oxbow', 'Clover', 'Bramble', 'Greenbank', 'Mossy Wall'],
    water: ['Weir', 'Brookfoot', 'Kingfisher', 'Eel', 'Sedge', 'Millrace', 'Heron', 'Pebble', 'Cress', 'Rushy', 'Stone', 'Low', 'Alder', 'Reed', 'Netwater', 'Grey Water', 'Willow', 'Swift'],
      coast: ['Skreel', 'Shingle', 'Brinekale', 'Limpet', 'Whelk', 'Spindrift', 'Skerry', 'Sandeel', 'Kelp', 'Driftwood', 'Low Tide', 'Seal', 'Wrack', 'Saltgrass', 'Grey Strand', 'Cockle'],
    high: ['Windy', 'High', 'Raven', 'Curlew', 'Bracken', 'Grey Tor', 'Stony', 'Eagle', 'Moorside', 'Cold', 'Crag', 'Heather', 'Long Ridge', 'Cairn', 'Scree', 'Hawk', 'Lone'], wood: ['Ash',
      'Oak', 'Rowan', 'Yew', 'Alderholt', 'Ridgehound', 'Slinkit', 'Duskwing', 'Hazelwood', 'Thorn', 'Black', 'Deep', 'Hollow', 'Birch', 'Elm', 'Holly', 'Pine'] };
  let townWords = new Set(); const wordCount = {}; const placeName = (words, noun) => { for (let i = 0; i < 40; i++) { const w = pk(words), n = `${w} ${noun}`;
    if (!usedPlaceNames.has(n) && (i > 30 || (!townWords.has(w) && (wordCount[w.split(' ')[0]] || 0) < 3))) { wordCount[w.split(' ')[0]] = (wordCount[w.split(' ')[0]] || 0) + 1;
    usedPlaceNames.add(n); townWords.add(w); return n; } } const n = `${pk(words)} ${noun} ${rint(2, 9)}`; usedPlaceNames.add(n); return n; };
  // ---- the kinds of small place ----
  // where: a test on a map cell; want: how strongly a town of this kind wants one; build(s, town): families and named people
  const fam = (s, roleHead, n, extra) => { for (let i = 0; i < n; i++) { const f = famName(s.people), h = person(s, roleHead, { fam: f });
    if (R() < .55) { const sp = person(s, `${roleHead}'s ${h.gender === 'Female' ? 'husband' : 'wife'}`, { fam: f, gender: h.gender === 'Female' ? 'Male' : 'Female' });
    sp.age = Math.max(18, Math.min(Math.round((LIFE[sp.people] || 100) * .85), h.age + rint(-8, 8))); sp.ties.push(`married to ${h.name}`); h.ties.push(`married to ${sp.name}`);
    } } if (extra) extra(); };
  const KINDS = {
    farmstead: { where: c => land(c) && ['plains', 'hills'].includes(M.B[c]) && !ogAt(c), want: t => /farm|grain|town/.test(t.kind) ? 3 : 1.5, words: W.field, noun: () => pk(['Farm',
      'Steading', 'Farm']),
      build: s => { s.families = rint(1, 4); fam(s, 'farmer', Math.min(s.families, 3)); s.buildings = ['farmhouses', 'barns', 'byres']; s.crowd = s.families * rint(3, 5);
        s.why = s.families > 1 ? `${['', 'one', 'two', 'three', 'four'][s.families]} families sharing the fields` : 'one family working its own fields' } },
    mill: { where: c => riverAt(c) && !ogAt(c) && ['plains', 'hills', 'forest'].includes(M.B[c]), want: t => /farm|grain/.test(t.kind) ? 1.4 : .9, words: W.water, noun: () => 'Mill',
      build: s => { s.families = rint(1, 3); fam(s, 'miller', 1); if (s.families > 1) person(s, pk(['carter', 'millhand', 'granary keeper']));
        s.buildings = ['the mill', 'the miller\'s house', pk(['a granary', 'a stable', 'a drying shed'])]; s.crowd = s.families * 4; s.why = 'grinds the grain of the farms round about' } },
    pasture: { where: c => land(c) && ['hills', 'mountain', 'rocky'].includes(M.B[c]) && !ogAt(c), want: () => 1.6, words: W.high, noun: () => pk(['Shieling', 'Summer Pasture', 'Fold']),
      build: s => { s.families = rint(1, 2); fam(s, 'herder', s.families); s.buildings = ['stone huts', 'pens']; s.crowd = s.families * 3;
        s.why = 'herders bring the beasts up here for the summer grass' } },
    woodcut: { where: c => land(c) && M.B[c] === 'forest', want: t => steadsNearOg(t) ? 2 : 1.3, words: W.wood, noun: () => pk(['Charcoal Camp', 'Woodcutters\' Camp']),
      build: s => { s.families = rint(1, 3); person(s, pk(['charcoal burner', 'woodcutter'])); if (s.families > 1) person(s, 'woodcutter');
        s.buildings = ['turf huts', 'charcoal clamps', 'a log store']; s.crowd = s.families * 3; s.why = 'cuts and burns wood for the town; first to see what moves in the trees' } },
    landing: { where: c => coastal(c), want: t => /harbour|fishing|salt/.test(t.kind) ? 2.5 : 1.2, words: W.coast.filter(w => !/Kelp|Saltgrass/.test(w)), noun: () => 'Landing', bias: 'Horaro',
      build: (s, t) => { s.families = rint(2, 5); fam(s, 'fisher', Math.min(3, s.families)); s.buildings = ['boat sheds', 'net racks', 'cottages'];
        s.works = /salt/.test(t.kind) ? ['salt pans'] : R() < .55 ? [s.people === 'Horaro' || R() < .5 ? 'kelp-drying racks' : 'salt pans'] : [];
        if (s.works.length && R() < .25) { const nn = `${s.works[0] === 'salt pans' ? 'Saltpan' : 'Kelp'} Landing`; if (!usedPlaceNames.has(nn)) { usedPlaceNames.add(nn); s.name = nn;
          } } if (s.works.length) person(s, s.works[0] === 'salt pans' ? 'salt boiler' : 'kelp gatherer');
        s.crowd = s.families * 4; s.why = `a few boats and the families who sail them${s.works.length ? ', with ' + s.works[0] + ' on the shore' : ''}` } },
    ferry: { where: c => riverAt(c) && onRoad.has(c), want: () => 2.5, words: W.water, noun: () => 'Ferry',
      build: s => { s.families = 1; fam(s, 'ferry-keeper', 1); s.buildings = ['the ferry house', 'the ferry raft']; s.crowd = 3;
        s.why = 'takes travellers over the river, and remembers who crossed and when' } },
    waystation: { where: c => land(c) && onRoad.has(c) && !ogAt(c), want: () => 1, words: W.field, noun: () => pk(['Waystation', 'Inn', 'Rest']), far: 3,
      build: s => { s.families = 1; person(s, pk(['innkeeper', 'keeper of the waystation']), { offers: ['talk', 'room', 'rumours'] });
        person(s, pk(['stablehand', 'cook', 'pot-washer']), { young: true }); s.buildings = ['the inn', 'a stable', 'a yard for carts']; s.crowd = 4;
        s.why = 'a stop for carts and travellers between towns' } },
    toll: { where: c => riverAt(c) && onRoad.has(c), want: () => 1, words: W.water, noun: () => pk(['Toll Bridge', 'Ford Post']),
      build: s => { s.families = 0; person(s, 'toll-keeper'); person(s, 'guard at the toll'); s.buildings = ['a toll house', 'a barrier']; s.crowd = rint(2, 4);
        s.why = `${s.faction ? cap(s.faction) : 'The town'}'s toll on the crossing`.replace(/^The the /, 'The ') } },
    market: { where: c => land(c) && (onRoad.get(c) || 0) >= 2 && !ogAt(c), want: () => 1, words: W.field, noun: () => 'Cross', far: 3,
      build: s => { s.families = 1; person(s, 'keeper of the market cross'); s.buildings = ['the market cross', 'empty stalls between fairs']; s.crowd = 2;
        s.why = 'a fair at the crossroads each season' } },
    shrine: { where: c => land(c) && ['hills', 'forest', 'rocky'].includes(M.B[c]), want: () => 1.3, words: W.high, noun: () => 'Shrine',
      build: (s, t) => { s.families = 0; person(s, `keeper of the shrine`, { old: true, people: t.detail.mix.Qotiro >= 30 && R() < .4 ? 'Qotiro' : undefined });
        s.buildings = ['a wayside shrine', 'the keeper\'s cell']; s.crowd = rint(0, 3); s.why = 'pilgrims stop here on the road' } },
    mine: { where: c => land(c) && ['mountain', 'rocky', 'hills'].includes(M.B[c]), want: t => /mining|quarry/.test(t.kind) ? 3 : 1, words: W.high, noun: () => pk(['Quarry', 'Mine', 'Diggings']),
      build: s => { s.families = rint(2, 4); person(s, 'overseer'); person(s, pk(['miner', 'quarryman'])); s.buildings = ['the workings', 'huts', 'a spoil heap']; s.crowd = rint(6, 15);
        s.why = 'stone and ore for the town' } },
    hunters: { where: c => land(c) && ['forest', 'hills'].includes(M.B[c]) && ((o.sites || []).some(y => /lair|den/.test((y.type || '') + (y.kind || '')) && miles(y.cell,
      c) < 10) || nbr(c).filter(x => M.B[x] === 'forest').length >= 5), want: t => (o.sites || []).some(x => x.nearTown === t.name && /lair|den/.test(x.type + x.kind)) ? 2 : .8,
      words: W.wood, noun: () => 'Lodge',
      build: s => { s.families = rint(1, 2); person(s, 'hunter'); person(s, pk(['tracker', 'hunter'])); s.buildings = ['the lodge', 'drying racks', 'kennels']; s.crowd = rint(2, 4);
        s.why = 'hunters who know the beasts of these hills' } },
    watch: { where: c => land(c) && ['hills', 'rocky', 'mountain', 'plains'].includes(M.B[c]) && !!rivalNear(c, 25), want: t => rivalNear(t.cell,
      25) ? 1.8 : 0, /* on the side facing a rival people's town words: W.high, noun: () => pk(['Watch', 'Beacon']), */
      build: (s, t) => { s.families = 0; person(s, 'captain of the watch'); person(s, 'beacon-keeper'); s.buildings = ['a watch tower', 'a beacon']; s.crowd = rint(3, 6);
        const rv = rivalNear(t.cell, 25); s.why = rv ? `keeps watch toward ${rv.name} and ${rv.faction}` : 'keeps watch on the border' } },
    wardens: { where: c => land(c) && nbr(c).some(ogAt) && !ogAt(c), want: t => 2.5, words: W.wood, noun: () => 'Warden Post', needOg: true,
      build: s => { s.families = 0; person(s, 'warden of the edge'); person(s, pk(['warden', 'wood-burner of the edge'])); s.buildings = ['a palisade', 'fire pits', 'a lookout'];
        s.crowd = rint(3, 6); s.why = `holds the edge of ${o.zone || 'the wild'}` } },
    saltworks: { where: c => coastal(c) && !ogAt(c), want: t => /salt/.test(t.kind) ? 6 : /harbour|fishing/.test(t.kind) ? .5 : 0, words: W.coast, noun: () => pk(['Salt Pans', 'Kelp Racks']), rmax: 4,
      build: (s, t) => { s.families = rint(1, 3); person(s, /Kelp/.test(s.name) ? 'kelp gatherer' : 'salt boiler'); person(s, 'overseer of the pans');
        s.buildings = /Kelp/.test(s.name) ? ['drying racks', 'a store shed'] : ['boiling sheds', 'evaporating pans']; s.works = [/Kelp/.test(s.name) ? 'kelp-drying racks' : 'salt pans'];
        s.crowd = rint(4, 10); s.why = `just outside ${t.name}, worked by its poorer families` } },
    orchard: { where: c => land(c) && ['plains', 'hills'].includes(M.B[c]), want: () => 0 },
    tower: { where: c => land(c) && ['hills', 'forest', 'rocky'].includes(M.B[c]),
      want: () => 0, /* towers are rare places with reasons (placestates.js) words: W.high, noun: () => pk(['Tower', 'Spire']), far: 3, */
      build: (s, t) => { const g = (o.guilds || []).find(g => g.kind === 'magic' && (g.halls || []).includes(t.name)); s.families = 0; person(s, `mage of ${g.name} who works apart`);
        person(s, 'apprentice', { young: true }); s.buildings = ['a tower', 'a workroom', 'a warded store']; s.crowd = rint(0, 2);
        s.why = `an outpost of ${g.name}, where workings too dangerous for the town are tried`; s.guild = g.name } },
    smugglers: { where: c => coastal(c) && live.every(t => miles(t.cell, c) >= 3) && !onRoad.has(c), avoidRoad: true, want: () => (o.factions || []).some(f => ['smugglers',
      'pirate_coalition'].includes(f.archetype)) ? 1 : .2, words: W.coast, noun: () => 'Cove', hidden: true,
      build: s => { s.families = 0; person(s, 'smuggler who keeps the cove'); person(s, 'lookout'); s.buildings = ['a cave store', 'a hidden jetty']; s.crowd = rint(3, 6);
        s.why = 'goods come and go here without the toll' } },
  };
  const rivalNear = (c, mx) => { const me = live.slice().sort((a, b) => miles(a.cell, c) - miles(b.cell, c))[0]; return live.find(t => t.faction !== me.faction && miles(t.cell, c) <= mx); };
  // ---- placement: a free cell for a kind, near the town ----
  function spot(t, k, rmin = 2, rmax = 7, offRoad = false) { const K = KINDS[k] || { where: land }; rmax = Math.floor(Math.min(K.rmax || rmax, 6 / MI));
    const cands = []; /* whole cells, never past 6 miles */
    for (let dy = -rmax; dy <= rmax; dy++) for (let dx = -rmax; dx <= rmax; dx++) { const d = Math.hypot(dx, dy); if (d < (K.far || rmin) || d > rmax) continue;
      const x = X(t.cell) + dx, y = Y(t.cell) + dy; if (x < 0 || y < 0 || x >= N || y >= N) continue; const c = y * N + x; if (ogAt(c) || !K.where(c) || !free(c, 1.6 * MI)) continue;
      if (live.some(q => q !== t && miles(q.cell, c) < miles(t.cell, c))) continue; if ((K.avoidRoad || offRoad) && (onRoad.has(c) || nbr(c).some(x => onRoad.has(x)))) continue;
      const rv = k === 'watch' && rivalNear(t.cell, 25); cands.push([c, rv ? miles(c, rv.cell) + R() : d + R() * 2]); }
    cands.sort((a, b) => a[1] - b[1]); return cands.length ? cands[0][0] : null; }
  let lastTown = null;
  function make(t, kind, c, extra = {}) { if (lastTown !== t.name) { lastTown = t.name; townWords = new Set(steads.filter(x => x.nearTown === t.name).map(x => x.name.split(' ')[0]));
    } const K = KINDS[kind] || {}; const s = { id: `${t.id}-s${steads.filter(x => x.nearTown === t.name).length}`, kind, name: extra.name || placeName(K.words || W.field,
    K.noun ? K.noun() : cap(kind)), cell: c, x: +(X(c) * MI).toFixed(1), y: +(Y(c) * MI).toFixed(1),
      nearTown: t.name, faction: extra.faction !== undefined ? extra.faction : t.faction, people: extra.people || pickPeople(t, K.bias), named: [], families: 0, crowd: 0, buildings: [],
        works: [], owner: extra.owner || t.name, hidden: !!K.hidden, from: extra.from || null, history: extra.history || [] };
    taken.push(c); if (extra.build) extra.build(s, t); else if (K.build) K.build(s, t); steads.push(s); /* a history-grown place is built by its own story */
    // every head of household is tied to the town: kin there, a debt, a trade
    const townsfolk = t.detail.named || []; for (const x of s.named.slice(0, 3)) if (!x.ties.length || R() < .5) { const y = pk(townsfolk); if (!y) break; const r = R();
      x.ties.push(r < .3 ? `kin to ${y.name} of ${t.name}` : r < .55 ? `owes ${y.name} of ${t.name} money` : r < .8 ? `sells to ${y.name} of ${t.name}` : `old rival of ${y.name} of ${t.name}`); }
    return s; }
  // ---- 1. grown from the history (only where the history put them, with the person it happened to) ----
  const townOfSim = n => byName(n) && byName(n).detail ? byName(n) : null;
  const later = (f, verbs) => LOGF.some(x => verbs.includes(x.verb) && x.actor === f.actor && x.y >= f.y);
  const GROWN = [
    ['hermitLeft', 'hermit', f => !later(f, ['hermitForgotten']), 'Hermit\'s Hut', 'hermit',
      s => { s.buildings = [/cave/.test(f0(s)) ? 'a cave' : /shrine/.test(f0(s)) ? 'a ruined shrine' : 'a hut']; s.crowd = 0; s.why = 'someone who gave away everything to live alone' }],
    ['hospiceOpened', 'sickhouse', f => !later(f, ['hospiceClosed']), 'Sickhouse', 'healer who keeps the sickhouse', s => { person(s, 'helper at the sickhouse');
      s.buildings = ['the sickhouse', 'a herb garden']; s.crowd = rint(3, 10); s.why = 'the sick are brought here' }],
    ['sectFounded', 'secthouse', f => !LOGF.some(x => x.verb === 'sectSplit' && x.y > f.y && x.place === f.place) || R() < .5, 'House', 'founder of the sect', s => { person(s,
      'follower of the new teaching'); s.buildings = ['a long house', 'a meeting floor']; s.crowd = rint(4, 12); s.why = 'a new teaching, and those who left their families for it' }],
    ['orchardPlanted', 'orchard', f => !later(f, ['orchardBurned']), null, 'owner of the orchard', s => { person(s, 'head labourer');
      person(s, pk(['guard of the orchard', 'night watch on the Firepod rows'])); s.families = rint(1, 2); s.buildings = ['the owner\'s house', 'labourers\' huts', 'a press shed'];
      s.crowd = rint(4, 9); s.why = 'worked by hired hands, and guarded against thieves and beasts' }],
    ['inventBegun', 'yard', f => !later(f, ['inventTaken', 'inventHurt', 'inventMocked', 'inventStolen']) && (NOW - f.y <= 15 || later(f,
      ['inventWorks'])) && !(P[f.actor] && P[f.actor].age > 80), 'Yard', 'maker at work on something new', s => { person(s, 'apprentice', { young: true });
      s.buildings = ['a workshop', 'a kiln']; s.crowd = rint(1, 3); s.why = `needed room and quiet for the work begun in ${s.from ? s.from.y : 'these last years'}` }],
    ['workshopOpened', 'yard', f => !later(f, ['workshopBurned']) || later(f, ['workshopRebuilt']), 'Workshop', 'master of the workshop', s => { person(s, 'journeyman');
      s.buildings = ['a workshop', 'a store']; s.crowd = rint(2, 5); s.why = 'a workshop out of the crowded town' }],
    ['militiaRaised', 'watch', f => !LOGF.some(x => x.verb === 'militiaBroken' && x.place === f.place && x.y >= f.y), 'Watch', 'captain of the militia', s => { person(s, 'beacon-keeper');
      s.buildings = ['a watch tower', 'a beacon']; s.crowd = rint(3, 6); s.why = 'the militia raised after the raid keep watch here' }],
    ['newVillageRooted', 'farmstead', f => true, 'Farm', 'founder of the new farms', s => { s.families = rint(2, 4); fam(s, 'farmer', 2); s.buildings = ['new farmhouses', 'cleared fields'];
      s.crowd = s.families * 4; s.why = 'families who left the town to found new farms' }],
    ['learnMagicFirst', 'tower', f => true, 'Tower', 'mage who studies apart', s => { person(s, 'apprentice', { young: true }); s.buildings = ['a tower', 'a workroom']; s.crowd = rint(0, 2);
      s.why = 'a mage working away from the town' }],
  ];
  let f0cur = null; const f0 = () => (f0cur && (f0cur.where || f0cur.what || '')) || '';
  for (const [verb, kind, keep, noun, role, build] of GROWN) for (const f of LOGF.filter(x => x.verb === verb)) {
    const founder = P[f.actor]; if (!founder || !keep(f)) continue;
    // a sickhouse, a sect's house, an orchard or a workshop outlives its founder: a living child takes it on, or a keeper with no part in the history
    const lasts = ['sickhouse', 'secthouse', 'orchard'].includes(kind) || verb === 'workshopOpened';
    let who = founder; if (founder.died || founder.captive) { if (!lasts) continue;
      who = founder.children.map(id => P[id]).find(k => k && !k.died && !k.captive && k.place === founder.place && (k.age == null || k.age >= 18)) || null; }
    const t = townOfSim((who || founder).place) || townOfSim(f.place); if (!t) continue;
    const busy = q => q && ((q.offices || []).length || Object.values((ST && ST.factions) || {}).some(fx => fx.leader === q.id || fx.heir === q.id));
    let owner = null; if (busy(who)) { if (!lasts) continue; owner = who; who = null; } /* a leader may own an orchard or a workshop, but lives in town; a keeper lives there */
    if (who && steads.some(s => s.from && s.from.sim === who.id)) continue; /* one small place per person */
    if (steads.some(s => s.kind === kind && s.nearTown === t.name)) continue; /* one of each kind per town */
    const c = spot(t, kind === 'secthouse' || kind === 'sickhouse' || kind === 'yard' || kind === 'tower' ? 'farmstead' : kind === 'hermit' ? 'shrine' : kind, 2, 7, kind === 'hermit');
      if (c == null) continue;
    f0cur = f; const nm = noun ? (kind === 'hermit' ? `${who.name}'s ${pk(['Hut', 'Hermitage', 'Cell'])}` : kind === 'secthouse' ? placeName(W.field, pk(['Meeting House', 'Gathering',
      'Lodge of the Teaching'])) : placeName(kind === 'yard' || kind === 'tower' ? W.field : W.field, noun)) : placeName(W.field, /vine/.test(f.what || f.text || '') ? 'Vineyard' : 'Orchard');
    make(t, kind, c, { name: nm, from: { verb, fact: f.id, y: f.y, sim: founder.id }, people: founder.people,
      history: [`${f.y}: founded by ${founder.full || founder.name}${founder.died ? ', who died in ' + founder.died : ''}`], build: s => { if (who) simPerson(s, who.id,
      who === founder ? role : `${role.replace(/^founder of/, 'head of').replace(/^owner/, 'owner').replace(/^master/,
      'master')}, which ${who.sex === 'F' ? 'her' : 'his'} ${founder.sex === 'F' ? 'mother' : 'father'} ${founder.name} began`);
      else { const k = person(s, role.replace(/^(founder|owner|master)/, 'keeper').replace(/^healer who keeps/, 'healer who now keeps').replace(/^maker at work on something new/,
      'keeper of the workshop')); if (owner) { k.ties.push(`keeps it for ${owner.full || owner.name}, who owns it`); s.ownerSim = owner.id; s.owner = owner.full || owner.name; } } build(s); } }); }
  // refugees: the people of a town the zone swallowed within living memory, camped near the nearest living town
  const SP = Object.fromEntries(((ST && ST.places) || []).map(q => [q.name, q]));
  for (const f of LOGF.filter(x => x.verb === 'swallowed' && x.y >= NOW - 40)) { const sp = SP[f.place]; if (!sp) continue;
    const t = live.filter(q => SP[q.name]).sort((a, b) => Math.hypot(SP[a.name].x - sp.x, SP[a.name].y - sp.y) - Math.hypot(SP[b.name].x - sp.x, SP[b.name].y - sp.y))[0]; if (!t) continue;
      const c = spot(t, 'farmstead'); if (c == null) continue;
    make(t, 'refugees', c, { name: `${sp.name} Camp`, people: ['Roduro', 'Horaro', 'Qotiro', 'Tadoro'].includes(sp.people) ? sp.people : undefined, from: { verb: 'swallowed', fact: f.id,
      y: f.y, place: sp.name }, build: s => { s.families = rint(3, 8); person(s, `speaker for the people of ${sp.name}`, { old: true }); { const r = R();
      person(s, r < .33 ? 'widow who lost everything' : r < .66 ? 'youngest who still remembers the old town' : 'carter who saved what could be saved',
      r < .33 ? { gender: 'Female' } : r < .66 ? { young: true } : {}); } s.buildings = ['tents and turf huts']; s.crowd = s.families * 4;
      s.why = `those who got out of ${sp.name} when ${o.zone || 'the wild'} took it in ${f.y}` } }); }
  // people held captive: the holdfast near the captor's town
  for (const id of (ST && ST.captives) || []) { const q = P[id]; if (!q || q.died || !q.captive) continue; const cf = (ST.factions || []).find(f => f.name === q.captive.by);
    const t = cf && live.find(p => p.faction === cf.name || (cf.places || []).includes(p.name)); if (!t) continue;
    const c = spot(t, 'watch') || spot(t, 'farmstead'); if (c == null) continue;
    make(t, 'holdfast', c, { name: placeName(W.high, 'Holdfast'), faction: cf.name, from: { verb: 'captive', sim: id }, build: s => { person(s, 'gaoler'); person(s, 'guard');
      simPerson(s, id, 'held captive here'); s.buildings = ['a stone hold', 'a locked cellar']; s.crowd = rint(2, 5); s.why = `${cf.name} keep their captive here` } }); }
  // exiles still alive and not returned: a camp near the town they were driven from
  for (const f of LOGF.filter(x => x.verb === 'exiled')) { const q = P[f.target];
    if (!q || q.died || q.captive || LOGF.some(x => x.y >= f.y && x.actor === q.id && /^(returned|returnHome|exileReturn)/.test(x.verb))) continue;
    const t = townOfSim(f.place) || live.find(p => p.faction === q.faction); if (!t || steads.some(s => s.kind === 'outlaws' && s.nearTown === t.name)) continue;
      const c = spot(t, 'woodcut', 3, 7, true) || spot(t, 'pasture', 3, 7, true) || spot(t, 'shrine', 3, 7, true) || spot(t, 'farmstead', 3, 7, true); if (c == null) continue;
    make(t, 'outlaws', c, { name: placeName(W.wood, 'Camp'), faction: null, from: { verb: 'exiled', fact: f.id, y: f.y, sim: q.id }, build: s => { simPerson(s, q.id,
      'exile who leads the camp'); person(s, pk(['deserter', 'outlaw', 'runaway bondsman'])); s.buildings = ['lean-tos', 'a fire pit']; s.crowd = rint(3, 9);
      s.why = `the exiled and the outlawed, close enough to watch ${t.name}` } }); }
  // ---- 2. a manor for the leading family of each bigger town, with bound families on the farms, mill, quarry or landing it owns ----
  for (const t of live.filter(p => ['large', 'great', 'town'].includes(p.tier))) { if (t.tier === 'town' ? R() < .85 : R() < .3) continue;
    const c = spot(t, 'farmstead', 2, 6); if (c == null) continue; const ruler = (t.detail.named || [])[0]; const peo = ruler ? ruler.people : pickPeople(t);
    const m = make(t, 'manor', c, { name: placeName(W.field, pk(['Manor', 'Hall', 'Grange'])), people: peo,
      build: s => { const rh = ruler && (/of the ([\w-]+) House/.exec(ruler.full) || /of the ([\w ]+) Line/.exec(ruler.full) || [])[1];
      const lord = person(s, 'head of the family that holds the manor', { old: true, people: ruler ? ruler.people : undefined, fam: rh || undefined });
      if (ruler) lord.ties.push(`kin to ${ruler.name}, who rules ${t.name}`); person(s, 'steward of the manor'); s.families = 1; s.buildings = ['the hall', 'barns', 'a walled yard'];
      s.crowd = rint(6, 12); s.why = 'seat of a leading family of ' + t.name } });
    const lordName = m.named[0].name; for (const k of pk([['farmstead', 'farmstead'], ['farmstead', 'mill'], ['farmstead', 'mine'], ['farmstead', 'landing'],
      ['farmstead']])) { const cc = spot({ ...t, cell: m.cell }, k, 1, 4); if (cc == null) continue;
      const b = make(t, k, cc, { owner: m.name, people: peo }); b.bound = true; b.why = `${b.why}; bound to ${m.name}`;
        for (const x of b.named) x.ties.push(`bound to ${lordName} of ${m.name}`); (m.holds = m.holds || []).push(b.name); } }
  // ---- 3. always there, where the land suits them: 2 to 5 around each town (history-grown and manors count; a manor's bound places do not) ----
  const ALWAYS = new Set(Object.keys(KINDS)), UNIQUE = new Set(['tower', 'mill', 'market', 'toll', 'ferry', 'waystation', 'shrine', 'watch', 'wardens', 'smugglers', 'saltworks', 'hunters', 'mine']);
  for (const t of live) { const quota = ({ village: 2, town: 3, large: 4, great: 5 })[t.tier] || 2; const all = () => steads.filter(s => s.nearTown === t.name && !s.bound).length;
    let have = steads.filter(s => s.nearTown === t.name && !s.bound && ALWAYS.has(s.kind) && !s.from).length; let tries = 0;
    // the place that goes with what the town is: a mining town's mine, a salt town's pans, a fishing town's landing, a farm town's farms
    const SIG = [[/mining|quarry/, 'mine'], [/salt/, 'saltworks'], [/fishing|harbour/, 'landing'], [/farm/, 'farmstead'], [/lake/, 'landing']].find(([re]) => re.test(t.kind));
    if (SIG && !steads.some(x => x.nearTown === t.name && x.kind === SIG[1])) { const c = spot(t, SIG[1]); if (c != null) { make(t, SIG[1], c); have++; } }
    const pool = Object.keys(KINDS).filter(k => k !== 'orchard' && (k !== 'wardens' || nbr(t.cell).some(ogAt) || steadsNearOg(t)));
    while (have < quota && all() < 6 && tries++ < 25) { const w = pool.map(k => [k,
      KINDS[k].want(t) * (steads.some(s => s.nearTown === t.name && s.kind === k) ? (UNIQUE.has(k) || t.tier === 'village' ? 0 : .25) : 1)]);
      let r = R() * w.reduce((a, x) => a + x[1], 0), k = w[0][0]; for (const [kk, v] of w) if ((r -= v) < 0) { k = kk; break; }
      const c = spot(t, k); if (c == null) continue; make(t, k, c); have++; } }
  function steadsNearOg(t) { for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const c = (Y(t.cell) + dy) * N + X(t.cell) + dx;
    if (c > 0 && c < N * N && ogAt(c)) return true; } return false; }
  // ---- states, rare places with reasons, history in the caves (placestates.js) ----
  require('./placestates.js').placeStates(o, { steads, R, pk, rint, person, simPerson, P, LOGF, NOW, live, miles, spot, make, placeName, W, ST });
  // ---- checks ----
  const ids = new Set(); for (const s of steads) { if (!land(s.cell)) problems.push(`${s.name} is not on land`); if (ids.has(s.id)) problems.push(`${s.id} repeats`); ids.add(s.id);
    if (!s.named.length && !s.state) problems.push(`${s.name} has no one to talk to`); if (!live.some(p => p.name === s.nearTown)) problems.push(`${s.name} belongs to no living town`);
    for (const x of s.named) { if (!x.sim && (!NAMES[x.people]
      || !NAMES[x.people].some(n => n.n.toLowerCase() === x.name.toLowerCase()))) problems.push(`${x.full} has a name not from the ${x.people} list`);
      if (x.sim && (!P[x.sim] || P[x.sim].died)) problems.push(`${x.full} at ${s.name} is not alive in the history`);
        if (x.age > (LIFE[x.people] || 100) * .92) problems.push(`${x.full} at ${s.name} is ${x.age}`); }
    for (const t of steads) if (t !== s && miles(t.cell, s.cell) < 1.5 * MI) problems.push(`${s.name} and ${t.name} sit on top of each other`); }
  for (const t of live) { const n = steads.filter(s => s.nearTown === t.name && !s.bound).length;
    if (n < 1 && !(ST.villages || []).some(v => !v.gone && v.town === t.name)) problems.push(`${t.name} has no small places`); } /* Dec 2026: a town with villages of its own is not bare */
  o.steads = steads; o.steadCount = { places: steads.length, named: steads.reduce((a, s) => a + s.named.length, 0), people: steads.reduce((a, s) => a + s.named.length + s.crowd, 0) };
  return [...new Set(problems)];
}
module.exports = { steadings };
