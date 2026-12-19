const { danger } = require('./danger.js');
const HOSTILE_K = /necromancer|creature|bandits|robbers|deserters|witch|cult|smugglers|scavengers|dead|sealed/;
// Phase 3: items and a simple economy. One shared coin, kept by the Ṭaḍoro exchange houses (society-economy.md).
// Scale from the design docs (work-and-trades.md): a labourer earns about 7 coin a day, a farmer 10, a smith or healer 17;
// a common plain knife is 1-2 days' wage, a Forgeiron sword about two weeks, a masterwork Edgeglass blade many months.
// Every keeper a player can barter with gets stock, prices and a purse. Prices follow scarcity: cheap where a good is
// made, dearer with distance, dearer again when the road runs through a feud. Every dangerous site gets loot.
// Goods come from the item docs (items.md, weapons.md, armour, food, tools, trinkets) and the traditions in society-economy.md.
// economy(world, island) adds p.detail.market, keepers' stock, site loot and o.trade; returns a list of problems.
const G = [ /* name, base price in coin, kind, needs (what a town must make or which people must craft it), who sells it */
  ['loaf of bread', .4, 'food', 'grain', 'inn'], ['smoked fish', 1, 'food', 'fish', 'inn'], ['kelp cakes', .3, 'food', 'kelp', 'inn'], ['river eels in brine', 1.2, 'food', 'river fish',
    'inn'], ['herd cheese', 1.5, 'food', 'herd', 'inn'],
  ['hot meal', 1.5, 'meal', null, 'inn'], ['mug of ale', .5, 'drink', 'notQotiro', 'inn'], ['spiced tea', .3, 'drink', null, 'inn'], ['bed for the night', 2, 'room', null, 'inn'],
  ['bale of Turiyu fibre', 12, 'raw', 'Turiyu fibre', 'trader'], ['bundle of hides', 6, 'raw', 'hides', 'trader'], ['bolt of wool cloth', 9, 'raw', 'wool', 'trader'], ['load of timber', 10,
    'raw', 'timber', 'trader'], ['sack of charcoal', 4, 'raw', 'charcoal', 'trader'],
  ['stack of slate', 6, 'raw', 'slate', 'trader'], ['dressed stone', 5, 'raw', 'quarried stone', 'trader'], ['crate of ore', 10, 'raw', 'ore', 'trader'], ['bog iron bloom', 8, 'raw',
    'bog iron', 'trader'], ['peat bricks', 1.5, 'raw', 'peat', 'trader'],
  ['pouch of pearls', 40, 'valuable', 'pearls', 'trader'], ['carved shell', 3, 'trinket', 'shell', 'trader'], ['sack of flour', 4, 'food', 'grain', 'trader'],
  ['Hearthclay jug', 3, 'household', 'Roduro', 'trader'], ['carved Turiyu figure', 4, 'trinket', 'Roduro', 'trader'], ['bronze lamp', 12, 'household', 'Qotiro', 'trader'],
    ['Sandglass flask', 6, 'household', 'Qotiro', 'trader'],
  ['Seareed rope', 4, 'gear', 'Horaro', 'trader'], ['weighted net', 20, 'weapon', 'Horaro', 'trader'], ['pitch pot', 5, 'gear', 'Horaro', 'trader'], ['bundle of reed paper', 6, 'writing',
    'Tadoro', 'trader'], ['ink pot', 8, 'writing', 'Tadoro', 'trader'], ['map of the region', 30, 'writing', 'Tadoro', 'trader'], ['Tentsilk tent', 80, 'gear', 'Tadoro', 'trader'],
  ['pack', 15, 'gear', null, 'trader'], ['bedroll', 10, 'gear', null, 'trader'], ['waterskin', 4, 'gear', null, 'trader'], ['torches (5)', 1, 'gear', null, 'trader'], ['tinderbox', 5,
    'tool', null, 'trader'], ['lantern', 20, 'tool', null, 'smithy'],
  ['knife', 10, 'weapon', null, 'smithy'], ['hatchet', 14, 'weapon', null, 'smithy'], ['quarterstaff', 6, 'weapon', null, 'trader'], ['simple bow', 25, 'weapon', null, 'smithy'],
    ['arrows (20)', 8, 'ammo', null, 'smithy'], ['sling', 3, 'weapon', null, 'trader'],
  ['leather jerkin', 40, 'armour', 'hides', 'smithy'], ['leather cap', 12, 'armour', 'hides', 'smithy'], ['boots', 18, 'armour', null, 'trader'], ['wool cloak', 20, 'armour', 'wool',
    'trader'], ['oilskin', 25, 'armour', 'Horaro', 'trader'],
  ['mining pick', 22, 'tool', null, 'smithy'], ['woodcutter\'s axe', 18, 'tool', null, 'smithy'], ['repair kit', 25, 'tool', null, 'smithy'], ['lockpicks', 15, 'tool', 'underworld', 'smithy'],
  ['bronze dagger', 20, 'weapon', 'Qotiro', 'smithy'], ['bronze spear', 30, 'weapon', 'Qotiro', 'smithy'], ['Forgeiron sword', 160, 'weapon', 'armourers', 'smithy'], ['crossbow', 200,
    'weapon', 'armourers', 'smithy'], ['Forgeiron mail', 400, 'armour', 'armourers', 'smithy'],
  ['Ringstone shield', 120, 'armour', 'Stone Tenders', 'smithy'], ['Slatewing helm', 90, 'armour', 'slategrowers', 'smithy'], ['Slatewing plates', 220, 'armour', 'slategrowers', 'smithy'],
    ['Edgeglass short blade', 600, 'weapon', 'Stone Tenders', 'smithy'], ['Edgeglass arrowheads (10)', 60, 'ammo', 'Stone Tenders', 'smithy'],
  ['harpoon', 35, 'weapon', 'Horaro', 'smithy'], ['Nacre scale vest', 150, 'armour', 'pearls', 'smithy'], ['Fishskin boots', 22, 'armour', 'Horaro', 'trader'],
  ['grave-goods', 40, 'loot', null, 'fence'], ['ritual text', 220, 'loot', null, 'mage'], ['old coins', 30, 'loot', null, 'exchanger'], ['salvage from the hold', 35, 'loot', null, 'trader'],
    ['crates of untaxed goods', 60, 'loot', null, 'fence'], ['stolen goods from the road', 25, 'loot', null, 'fence'],
  ['strange growths from the zone', 50, 'loot', null, 'mage'], ['a traveller\'s half-eaten pack', 15, 'loot', null, 'trader'], ['scrap', 2, 'loot', null, 'smithy'], ['Roduro grave-coins',
    25, 'loot', null, 'fence'],
  // more arms and armour (weapons.md form table; traditions from society-economy.md). Plain iron, wood and leather are made anywhere.
  ['dirk', 16, 'weapon', null, 'smithy'], ['club', 4, 'weapon', null, 'trader'], ['plain spear', 18, 'weapon', null, 'smithy'], ['cutlass', 45, 'weapon', null, 'smithy'], ['longbow', 60,
    'weapon', 'timber', 'smithy'],
  ['javelins (3)', 18, 'weapon', null, 'smithy'], ['throwing knives (6)', 22, 'weapon', null, 'smithy'], ['sap', 6, 'weapon', 'underworld', 'smithy'],
  ['bronze short sword', 55, 'weapon', 'Qotiro', 'smithy'], ['bronze mace', 40, 'weapon', 'Qotiro', 'smithy'], ['Forgeiron war-pick', 120, 'weapon', 'armourers', 'smithy'],
    ['Forgeiron battle axe', 260, 'weapon', 'armourers', 'smithy'],
  ['Forgeiron greatsword', 320, 'weapon', 'armourers', 'smithy'], ['Forgeiron glaive', 280, 'weapon', 'armourers', 'smithy'], ['hand crossbow', 150, 'weapon', 'armourers', 'smithy'],
    ['bolts (20)', 12, 'ammo', 'armourers', 'smithy'],
  ['Ringstone maul', 180, 'weapon', 'Stone Tenders', 'smithy'], ['Edgeglass-tipped spear', 240, 'weapon', 'Stone Tenders', 'smithy'], ['Nacre trident', 140, 'weapon', 'pearls', 'smithy'],
  ['padded coat', 25, 'armour', 'wool', 'trader'], ['hide armour', 55, 'armour', 'hides', 'smithy'], ['leather bracers', 10, 'armour', 'hides', 'smithy'], ['wooden shield', 20, 'armour',
    null, 'smithy'],
  ['bronze cap', 30, 'armour', 'Qotiro', 'smithy'], ['bronze buckler', 45, 'armour', 'Qotiro', 'smithy'], ['bronze scale coat', 140, 'armour', 'Qotiro', 'smithy'], ['Forgeiron helm', 110,
    'armour', 'armourers', 'smithy'], ['Forgeiron plate', 700, 'armour', 'armourers', 'smithy'],
  ['Seareed wraps', 30, 'armour', 'Horaro', 'trader'], ['Tentsilk robe', 90, 'armour', 'Tadoro', 'trader'],
  // trophies from beasts: any trader or smith will buy them
  ['Thornstalker pelt', 90, 'loot', null, 'trader'], ['Wallowback horns', 70, 'loot', null, 'trader'], ['Deepcoil scales', 100, 'loot', null, 'smithy'], ['broodmother silk', 90, 'loot',
    null, 'trader'], ['Cragmaw teeth', 80, 'loot', null, 'trader'],
  ['Ridgehound pelts', 30, 'loot', null, 'trader'], ['crawler shells', 25, 'loot', null, 'trader'], ['Mirejaw hide', 45, 'loot', null, 'trader'], ['lurker claws', 40, 'loot', null,
    'trader'], ['Lanternmoth wax', 15, 'loot', null, 'trader'], ['Duskwing leather', 12, 'loot', null, 'trader'], ['barrow bronze', 45, 'loot', null, 'smithy'],
  ['bandages (5)', 1.5, 'healing', null, 'healer'], ['herb salve', 6, 'healing', null, 'healer'], ['healing draught', 25, 'healing', null, 'healer'], ['sleeping draught', 10, 'healing',
    null, 'healer'], ['strengthening tonic', 12, 'healing', null, 'healer'],
];
function economy(o, M) {
  const N = M.N, MI = M.cell, X = c => c % N, Y = c => (c / N) | 0, miles = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) * MI;
  let seed = (o.world || 1) * 31337 + 3; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const problems = []; const live = o.places.filter(p => p.detail);
  const grudges = (o.hooks && o.hooks.grudges) || [];
  // where each good is made: by the land's products, or by the peoples and crafts in a town
  const makesIt = (p, need) => { const d = p.detail; if (!need) return true;
    if (need === 'notQotiro') return (d.mix.Qotiro || 0) < 50; /* Qotiro drink no alcohol outside rites (canon) */
    if (need === 'underworld') return o.factions.some(f => f.name === p.faction && (f.slots || []).includes('underworld'));
    if (['Roduro', 'Qotiro', 'Horaro', 'Tadoro'].includes(need)) return (d.mix[need] || 0) >= 15;
    if (['armourers', 'Stone Tenders', 'slategrowers'].includes(need)) return d.crafts.includes(need);
    if (need === 'herd') return d.makes.some(m => /fibre|hides|wool/.test(m));
    return d.makes.some(m => m.includes(need)); };
  const makers = {}; for (const [n, , , need] of G) makers[n] = live.filter(p => p.tier !== 'village' && makesIt(p, need));
  const atWar = p => grudges.some(g => g.heat >= 3 && g.arc && g.arc.beats.some(b => b.text.includes(p.name)));
  function price(p, good) { const [n, base] = good; const local = makesIt(p, good[3]); let f = local ? .8 : 1;
    if (!local) { const near = makers[n].map(q => miles(q.cell, p.cell)).sort((a, b) => a - b)[0]; const arms = ['weapon', 'armour'].includes(good[2]);
      f = near == null ? 3 : 1 + Math.min(arms ? 2 : 1.5, near / (arms ? 45 : 50)); }
    if (atWar(p)) f *= 1.15; if (p.tier === 'great') f *= 1.05; if (p.tier === 'village') f *= 1.1;
    const v = base * f; return v < 1 ? Math.max(.1, Math.round(v * 10) / 10) : Math.round(v); }
  const purseOf = { great: [400, 900], large: [200, 500], town: [80, 220], village: [20, 60] };
  for (const p of live) { const d = p.detail; d.market = { goods: {} };
    for (const k of d.named || []) { const role = /innkeeper/.test(k.role) ? 'inn' : k.role === 'smith' ? 'smithy' : k.role === 'trader' ? 'trader' : k.role === 'healer' ? 'healer' : null;
      if (!role) continue;
      const pool = G.filter(g => g[4] === role && (g[2] === 'room' || g[2] === 'meal' || makesIt(p,
        g[3]) || (role === 'trader' && R() < .25 && makers[g[0]].length) || (g[3] === null && role !== 'inn')));
      const pick = []; for (const g of pool) { if (g[3] === null && !['room', 'meal'].includes(g[2]) && R() < .35) continue; if (g[2] === 'loot') continue;
        if (/Edgeglass short|Forgeiron mail|Slatewing plates/.test(g[0]) && p.tier !== 'great') { if (p.tier === 'large') pick.push([...g, 'order']); continue; } pick.push(g); }
      for (const g of pool) if (pick.length < 3 && !pick.includes(g)) pick.push(g);
      // brought in by merchants: one or two pieces made elsewhere on the island, priced by how far away their makers are
      if ((role === 'trader' || (role === 'smithy' && ['great', 'large'].includes(p.tier)))) { const far = G.filter(g => ['weapon', 'armour'].includes(g[2]) && g[3] && !makesIt(p,
        g[3]) && makers[g[0]].length && !pick.includes(g));
        const n = role === 'trader' ? (p.tier === 'village' ? 0 : 1 + (R() < .5 ? 1 : 0) + (['great', 'large'].includes(p.tier) ? 1 : 0)) : 1;
          const wt = g => /^Forgeiron sword$|short sword|cutlass/.test(g[0]) ? 4 : /greatsword/.test(g[0]) ? 1 : /helm|mail|cap|shield|buckler|spear|dagger/.test(g[0]) ? 2 : 1;
          for (let i = 0; i < n && far.length; i++) { let t = R() * far.reduce((a, g) => a + wt(g), 0), j = 0; for (; j < far.length - 1; j++) { t -= wt(far[j]); if (t <= 0) break;
          } const g = far.splice(j, 1)[0]; pick.push([...g, null, 'import']); } }
      if (role === 'inn' && !pick.some(g => g[2] === 'drink')) pick.push(G.find(g => g[0] === 'spiced tea'));
      k.stock = pick.slice(0, 16).map(g => ({ item: g[0], price: price(p, g), from: g[6] === 'import' ? (makers[g[0]].slice().sort((a, b) => miles(a.cell, p.cell) - miles(b.cell,
        p.cell))[0] || {}).name || null : null, order: g[5] === 'order' ? 'made to order, about a month' : null, qty: g[5] === 'order' ? 0 : ['room',
        'meal'].includes(g[2]) ? null : g[6] === 'import' || g[1] >= 100 ? 1 : g[1] >= 20 ? 1 + Math.floor(R() * 3) : 3 + Math.floor(R() * 10), local: makesIt(p, g[3]) }));
      const [lo, hi] = purseOf[p.tier] || purseOf.village;
        k.purse = Math.max(Math.round(lo + R() * (hi - lo)) * (role === 'trader' ? 2 : 1), Math.round(1.2 * Math.max(0, ...k.stock.filter(s => !s.order).map(s => s.price))));
        k.buysAt = +(0.3 + k.honour * .04).toFixed(2);
        k.haggle = /proud|stubborn|blunt/.test(k.temper) ? 'barely moves on price' : /warm|generous|kind|chatty|easygoing/.test(k.temper) ? 'can be talked down a fair way' : 'moves a little for a good argument';
      // what they pay well for: what this town has to bring in
      const lacks = G.filter(g => ['food', 'raw'].includes(g[2]) && g[3] && !makesIt(p, g[3]) && makers[g[0]].length).map(g => g[0]);
      k.buys = role === 'inn' ? [...lacks.filter(x => /fish|cheese|eels|bread|flour/.test(x)).slice(0, 2), 'fresh meat', 'news from the road'].slice(0,
        3) : role === 'trader' ? d.sourced.filter(s => s.from).map(s => s.what).concat(G.filter(g => g[2] === 'raw' && !makesIt(p, g[3]) && makers[g[0]].length).slice(0,
        3).map(g => g[0])).slice(0, 5) : role === 'smithy' ? ['ore', 'charcoal', 'bog iron',
        'broken blades and scrap'].filter(x => !d.makes.some(m => m.includes(x))) : role === 'healer' ? ['herbs from the wild',
        d.makes.some(m => /wool/.test(m)) ? 'Duskwing wings for tinctures' : 'clean cloth'] : [];
      k.buys = k.buys.filter(b => !k.stock.some(s => s.item === b));
      for (const s of k.stock) d.market.goods[s.item] = s.price; } }

  // buyers for what comes out of the ground: fences in big towns and outlaw seats, exchangers for old coin, mages for texts and zone growths
  for (const p of live) { const d = p.detail, f = o.factions.find(x => x.name === p.faction) || {}, outlaw = p.seat && /underworld|pirates/.test((f.slots || []).join());
    const fence = (d.named || []).find(k => /drifter|beachcomber|delver|quartermaster|second|sergeant/.test(k.role)) || (outlaw ? (d.named || [])[0] : null) || (['great',
      'large'].includes(p.tier) ? (d.named || []).find(k => /innkeeper/.test(k.role) && k.honour <= 3) : null);
    if (fence && (outlaw || ['great', 'large'].includes(p.tier))) { const rod = fence.people === 'Roduro';
      fence.fence = { buys: rod ? ['stolen goods from the road', 'crates of untaxed goods'] : ['stolen goods from the road', 'crates of untaxed goods', 'grave-goods', 'Roduro grave-coins'],
      at: .45, warn: rod ? 'a Roduro: will not touch grave-goods, and will remember that you offered' : 'takes grave-goods, but a Roduro who learns you sold them will not forgive it: no Roduro abandons their dead' }; fence.offers.push('fence'); }
    const ex = (d.named || []).find(k => /exchanger/.test(k.role)) || (d.services.includes('exchange') ? (d.named || []).find(k => /trader/.test(k.role)) : null);
      if (ex) { ex.exchange = { buys: ['old coins'], at: .8 }; if (!ex.offers.includes('change coin')) ex.offers.push('change coin'); }
    if (d.services.some(s => /ward-tower|mages/.test(s))) { const m = (d.named || []).find(k => /mage/.test(k.role)) || (d.named || [])[0];
      m.arcane = { buys: ['ritual text', 'strange growths from the zone'], at: .6 }; if (!m.offers.includes('sell to a mage')) m.offers.push('sell to a mage'); } }
  // trade routes: every "gets from elsewhere" is a caravan or boat that runs; goods ride the roads players travel
  const byName = n => live.find(q => q.name === n); const hot = n => grudges.find(g => g.heat >= 3 && g.arc && g.arc.beats.some(b => b.text.includes(n)));
  const riskOf = (a, b) => { const fd = grudges.find(g => [g.a, g.b].includes(a.faction) && [g.a, g.b].includes(b.faction));
    if (fd) return `runs between the two sides of ${fd.a} vs ${fd.b}`; const h = hot(a.name) || hot(b.name); return h ? `passes through ground troubled by ${h.a} vs ${h.b}` : null; };
  const SERV = { smithy: 'tools, nails and mended ironwork', market: 'goods to sell on market day', milling: 'grain to be milled, flour back' };
  o.trade = []; const seen = new Set();
  const route = (from, to, goods, n) => { const k = from.name + '>' + to.name + '>' + goods; if (seen.has(k)) return; seen.add(k);
    const mi = Math.round(miles(from.cell, to.cell)), boat = M.distSea[from.cell] <= 1 && M.distSea[to.cell] <= 1 && mi > 15;
    o.trade.push({ from: from.name, to: to.name, goods, loads: n, often: mi < 15 ? 'every week' : mi < 40 ? 'every month' : 'each season', miles: mi, by: boat ? 'boat' : 'cart',
      risk: riskOf(from, to) }); };
  for (const p of live) { const d = p.detail, need = Math.max(1, Math.round(d.population / 300));
    for (const s of d.sourced) if (s.from) { const q = byName(s.from); if (q) route(q, p, SERV[s.what] || s.what, need); }
    if (p.tier !== 'village') for (const g of G.filter(g => g[2] === 'raw' && g[3] && !makesIt(p, g[3]))) { const q = makers[g[0]].sort((a, b) => miles(a.cell, p.cell) - miles(b.cell,
      p.cell))[0]; if (q && miles(q.cell, p.cell) < 45 && R() < .35) route(q, p, g[0].replace(/^(bale|bundle|bolt|load|sack|stack|crate|pouch) of /, ''), need); } }

  // loot by site: what a player can take from a dangerous place, set by who holds it and what the place was
  // loot by site: what a player can take from a dangerous place, set by who holds it and how dangerous they are (danger.js):
  // sold at a shop (about half its worth) it comes to a few days' wages for an easy place, a week or two for a band, a month for the worst
  const TROPHY = [[/Thornstalker/i, 'Thornstalker pelt'], [/Wallowback/i, 'Wallowback horns'], [/Deepcoil/i, 'Deepcoil scales'], [/broodmother|Silk Mother/i, 'broodmother silk'],
    [/Cragmaw/i, 'Cragmaw teeth'], [/Ridgehound/i, 'Ridgehound pelts'], [/crawler/i, 'crawler shells'], [/Mirejaw/i, 'Mirejaw hide'], [/lurker/i, 'lurker claws'], [/Lanternmoth/i,
    'Lanternmoth wax'], [/Duskwing/i, 'Duskwing leather']];
  const LOOT = { bandits: [['coin', 20, 60], ['knife', .6], ['cutlass', .3], ['hide armour', .3], ['leather jerkin', .5], ['stolen goods from the road', 1]], robbers: [['coin', 10, 30],
    ['stolen goods from the road', 1], ['dirk', .4]],
    deserters: [['coin', 20, 60], ['Forgeiron sword', .35], ['crossbow', .25], ['bronze cap', .5], ['leather jerkin', 1]], smugglers: [['coin', 30, 90], ['pouch of pearls', .5],
      ['crates of untaxed goods', 1]],
    necromancer: [['coin', 10, 40], ['ritual text', 1], ['grave-goods', 1], ['healing draught', .5]], witch: [['herb salve', 1], ['sleeping draught', 1], ['ritual text', .5], ['coin', 5,
      25]], cult: [['coin', 10, 50], ['ritual text', .7], ['bronze dagger', .5], ['bronze mace', .3]],
    creature: [['a traveller\'s half-eaten pack', .6], ['coin', 0, 25]], scavengers: [['coin', 2, 15], ['scrap', 1]], dead: [['grave-goods', 1], ['old coins', .6], ['barrow bronze', .5]],
      sealed: [['grave-goods', 1], ['old coins', 1], ['Slatewing helm', .4], ['Edgeglass short blade', .1]],
    cache: [['coin', 20, 120], ['map of the region', .5], ['healing draught', .5]], mage: [['ritual text', .7], ['ink pot', 1]], wards: [['old coins', .5]], empty: [['scrap', .5]],
      squatters: [['coin', 1, 10]], keeper: [], hermit: [], pilgrims: [], hunters: [['bundle of hides', 1]], zone: [['strange growths from the zone', .7]] };
  const VAL = { 'bones of the last ones it took': 0 };
    const VAL0 = { 'ritual text': 220, 'grave-goods': 40, 'old coins': 30, 'stolen goods from the road': 25, 'crates of untaxed goods': 60, 'bones of the last ones it took': 0,
    'a traveller\'s pack, half eaten': 15, scrap: 2, 'strange growths worth something to a mage': 50 };
  for (const x of o.sites || []) { const T = LOOT[x.occupant.kind] || [['scrap', .5]]; x.loot = [];
    for (const [it, a, b] of T) { if (it === 'coin') { const c = Math.round(a + R() * (b - a)); if (c) x.loot.push({ item: `${c} coin`, value: c }); continue; } if (R() > a) continue;
      const g = G.find(g => g[0] === it); x.loot.push({ item: it, value: g ? g[1] : VAL[it] ?? 5 }); }
    const first = (x.layers || []).find(l => l.year != null); const preEmpire = !first || first.year < 100;
    for (const l of x.loot) if (l.item === 'old coins' && x.type === 'barrow' && preEmpire) { l.item = 'Roduro grave-coins'; l.value = 25; }
    if (['barrow', 'imperial'].includes(x.type) && !x.loot.some(l => /grave|empire/.test(l.item))) x.loot.push({ item: x.type === 'barrow' ? 'grave-goods' : 'old coins',
      value: x.type === 'barrow' ? 40 : 30 });
    if (x.type === 'wreck') x.loot.push({ item: 'salvage from the hold', value: 35 });
    if (x.occupant.kind === 'creature') { const t = TROPHY.find(([re]) => re.test(x.occupant.who || '')); if (t) { const g = G.find(g => g[0] === t[1]); x.loot.push({ item: t[1], value: g[1] }); } }
    // never less than the danger deserves: top up with coin found on the bodies or in the den
    const worth = x.loot.reduce((a, l) => a + (/coin$/.test(l.item) ? l.value : l.value * .5), 0), want = danger(x).value * (.85 + R() * .3);
    if (HOSTILE_K.test(x.occupant.kind) && worth < want * .8) { const add = Math.round(want - worth), c = x.loot.find(l => /^\d+ coin$/.test(l.item)); if (c) { c.value += add;
      c.item = `${c.value} coin`; } else x.loot.push({ item: `${add} coin`, value: add }); } }

  // checks: the economy must hang together
  const keepers = live.flatMap(p => (p.detail.named || []).filter(k => k.stock));
  for (const k of keepers) { if (!k.stock.length) problems.push(`${k.full} at ${k.place} has nothing to sell`);
    if (/innkeeper/.test(k.role) && !k.stock.some(s => /meal|bed/.test(s.item))) problems.push(`${k.place}'s inn sells no meal or bed`); }
  for (const p of live) { const d = p.detail; if ((d.mix.Qotiro || 0) >= 50 && d.market.goods['mug of ale']) problems.push(`${p.name} sells ale in a Qotiro town`);
    if ((d.named || []).some(k => (k.stock || []).some(x => x.item === 'Edgeglass short blade' && !x.from))
      && !d.crafts.includes('Stone Tenders')) problems.push(`${p.name} sells Edgeglass with no Tender`);
    for (const [n, v] of Object.entries(d.market.goods)) { const gd = G.find(g => g[0] === n), base = gd[1];
      if (v > base * (['weapon', 'armour'].includes(gd[2]) ? 4 : 3.5) || v < base * .6) problems.push(`${p.name} prices ${n} at ${v} (base ${base})`); } }
  const buyers = new Set(); for (const p of live) for (const k of p.detail.named || []) { (k.stock || []).forEach(s => buyers.add(s.item));
    for (const b of [k.fence, k.exchange, k.arcane]) if (b) b.buys.forEach(i => buyers.add(i)); (k.buys || []).forEach(i => buyers.add(i)); }
  for (const x of o.sites || []) for (const l of x.loot) if (!/coin$|bones/.test(l.item) && !buyers.has(l.item) && !(G.find(g => g[0] === l.item)
    || [])[4]) problems.push(`no one buys ${l.item} from ${x.name}`);
  for (const k of keepers) { const top = Math.max(0, ...k.stock.filter(s => !s.order).map(s => s.price)); if (k.purse < top) problems.push(`${k.full} cannot afford his own ${top}-coin goods`); }
  if (keepers.length < live.filter(p => p.tier !== 'village').length) problems.push('some towns have no one to trade with');
  o.economy = { coin: 'one shared coin, pressed by the Ṭaḍoro exchange houses', wage: { labourer: 7, farmer: 10, smith: 17 }, keepers: keepers.length, routes: o.trade.length };
  return problems;
}
module.exports = { economy, GOODS: G };
