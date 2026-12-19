// Phase 1: places in detail (v2, after the first independent review).
// Each lived-in settlement gets a site type (from its founding story first, then its land), a hook and a landmark of its own,
// a population and a mix of peoples drawn from its founders and history, districts, the services its size needs plus the
// building its faction exists for, the trades of its peoples, a table of jobs, what it makes and sends out, what it must get
// from a named neighbour, and links to the feuds and sites around it.
// Sources: claude/town-layout.md, claude/work-and-trades.md, claude/society-economy.md.
// detail(world, island) adds p.detail to every lived-in place and returns a list of problems (empty when coherent).
function detail(o, M) {
  const N = M.N, MI = M.cell, X = c => c % N, Y = c => (c / N) | 0;
  const miles = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) * MI;
  const around = (c, r, f) => { let n = 0, t = 0; for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { const x = X(c) + dx, y = Y(c) + dy;
    if (x < 0 || y < 0 || x >= N || y >= N) continue; t++; if (f(y * N + x)) n++; } return t ? n / t : 0; };
  const land = c => M.elev[c] > 0 && M.B[c] !== 'islet';
  const wet = c => !land(c) || M.lake[c];
  const fmax = Math.max(...M.flow);
  let seed = (o.world || 1) * 7919; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pk = a => a[Math.floor(R() * a.length)];
  const used = new Set(); const fresh = (...a) => { const f = a.filter(x => !used.has(x)); const c = pk(f.length ? f : a); used.add(c); return c; };
  const onRoad = new Map(); for (const r of o.roads || []) for (const c of r.path) onRoad.set(c, (onRoad.get(c) || 0) + 1);
  const roadsAt = c => { let m = 0; for (let k = 0; k < 9; k++) m = Math.max(m, onRoad.get(c + (k % 3 - 1) + (((k / 3) | 0) - 1) * N) || 0); return m; };
  const ruinOf = p => p.ruined && !p.resettled;
  const live = o.places.filter(p => p.tier !== 'site' && !ruinOf(p));
  const facOf = p => o.factions.find(f => f.name === p.faction) || {};
  const POP = { great: [2500, 4500], large: [900, 1800], town: [300, 800], village: [60, 220] };
  const hist = p => (p.fate || []).map(f => f.what).join(' | ');
  const story = p => `${p.kind} ${p.why}`;
  const problems = [];

  // ---- site type: the founding story decides first, the land second ----
  const SITES = {
    'skerry haven': ['huts and jetties on bare skerries, reached only through the reefs', 'a ring of rock islets with the sea for a wall'],
    'stilt town': ['houses on stilts over calm water, joined by boardwalks', 'decks and stilt-houses over the shallows, the shore only for drying nets'],
    'stepped bowl': ['stepped terraces cut round a bowl in broken ground, one gate in', 'a walled bowl of dark-stone steps, the fire-hall on the top step'],
    'hilltop': ['crowning a lone hill, the lanes winding up to the top', 'on the highest hill for miles, walls following the brow'],
    headland: ['sea on three sides and one landward neck, walled across', 'out on a headland, cliffs below with caves the tide fills'],
    'river mouth': ['two banks joined by one bridge where the river meets the sea', 'on the river mouth, ferries and salt marsh on either bank'],
    'cove harbour': ['houses rising round a sheltered cove like seats round a stage', 'a cove harbour, the quay at the bottom of every lane'],
    'cliff town': ['along a ledge above the sea, stairs cut down to a narrow landing', 'clinging to sea cliffs, the landing reached by a long stair'],
    'open shore': ['a long beach town, boats drawn up on the shingle', 'behind a storm bank on an open shore, boats on the beach'],
    'river crossing': ['at a great river\'s crossing, the bridge the reason it exists', 'where the road crosses a great river, the town packed round the bridgehead',
      'at a ford of a great river, ferries when the water is high'],
    'lake shore': ['strung along a lake shore, boats for fishing and for the far bank'],
    'pass town': ['holding a saddle in the hills that every caravan must cross; the gate is the town', 'in the throat of a pass, walls from cliff to cliff'],
    'terraced slope': ['terraces and stairs climbing a steep hillside, an overlook at the top', 'stacked up a hillside, roofs below doorsteps'],
    'bog margin': ['raised on a gravel island in the bog, causeways out in three directions'],
    'forest clearing': ['a clearing hacked out of the forest, palisaded, the trees close on every side', 'at the edge of the forest, half its houses under the eaves'],
    'stream valley': ['along a stream at the foot of a valley, mill-race and footbridges', 'down in a narrow valley, the stream through the middle of town'],
    'open country': ['on open country, the hall and shrine on the one rise', 'spread along the road across open country'] };
  function siteType(p) { const c = p.cell, s = story(p), coast = M.distSea[c] <= 1;
    if (/skerr|isle/i.test(s) || M.B[c] === 'islet') return 'skerry haven';
    if (/stilt|deck|reef/.test(s)) return 'stilt town';
    if (/bowl|stepped/.test(s)) return 'stepped bowl';
    if (/highest hill|high ground|hill-fortress|hilltop/.test(s)) return 'hilltop';
    if (/headland/.test(s)) return 'headland';
    if (/sheltered cove|cove|harbour/.test(s) && coast) return 'cove harbour';
    if (/open shore/.test(s) && coast) return 'open shore';
    if (/cliff/.test(s) && coast) return 'cliff town';
    if (/bridge|crossing|ford/.test(s) && M.flow[c] > fmax * .03) return 'river crossing';
    if (/pass|saddle/.test(s)) return 'pass town';
    if (/lake shore/.test(s)) return 'lake shore';
    if (/bog/.test(s)) return 'bog margin';
    if (/forest/.test(s)) return 'forest clearing';
    const sea = around(c, 2, q => !land(q)), riv = M.river[c] || around(c, 1, q => M.river[q]) > 0;
    if (coast && sea > .55) return 'headland'; if (coast && riv) return 'river mouth'; if (coast && M.shelter[c] > .58) return 'cove harbour';
      if (coast && M.feet[c] > 500) return 'cliff town'; if (coast) return 'open shore';
    if (M.flow[c] > fmax * .05 && roadsAt(c) >= 2) return 'river crossing';
    if (around(c, 1, q => M.lake[q]) > 0) return 'lake shore';
    if (M.feet[c] > 1600 && roadsAt(c)) return 'pass town';
    let lo = 1e9, hi = -1e9; for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const q = c + dx + dy * N; if (q >= 0 && q < N * N) { lo = Math.min(lo, M.feet[q]);
      hi = Math.max(hi, M.feet[q]); } }
    if (hi - lo > 600) return 'terraced slope'; if (M.B[c] === 'bog') return 'bog margin'; if (M.B[c] === 'forest') return 'forest clearing'; if (riv) return 'stream valley'; return 'open country'; }

  // ---- the land's work ----
  function makes(p, type) { const c = p.cell, m = [];
    const fert = around(c, 4, q => M.fert[q] > .5), forest = around(c, 4, q => M.B[q] === 'forest'), rock = around(c, 4, q => ['rocky', 'mountain'].includes(M.B[q])),
    sea = M.distSea[c] <= 2, onWater = ['stilt town', 'skerry haven'].includes(type);
    if (fert > .25 && !onWater) m.push('grain'); if (!onWater && around(c, 4, q => ['plains', 'hills'].includes(M.B[q])) > .3) m.push(p.people === 'Roduro' ? 'Turiyu fibre' : 'hides and wool');
    if (sea || onWater) m.push(p.people === 'Horaro' || onWater ? 'fish and kelp' : 'fish'); if (p.people === 'Horaro' && sea) m.push('pearls and shell');
    if (forest > .25 && !onWater) m.push('timber'); if (forest > .25 && !onWater && R() < .5) m.push('charcoal');
    if (rock > .25 && !onWater) m.push(p.people === 'Roduro' ? 'slate and stone seed' : 'quarried stone'); if (!onWater && M.feet[c] > 1800 && rock > .15) m.push('ore');
    if (!onWater && around(c, 3, q => M.B[q] === 'bog') > .2) m.push('peat and bog iron');
    if (around(c, 1, q => M.river[q] && M.flow[q] > fmax * .05) > 0 && !m.some(x => /fish/.test(x))) m.push('river fish and eels');
    if (!m.length) m.push('little beyond what it eats'); return m; }

  // ---- who lives there: founders first, then history, then neighbours ----
  const qotPlaces = o.places.filter(q => q.people === 'Qotiro' && !ruinOf(q));
  function mix(p, type) { const f = facOf(p), why = (f.why || []).join(' '), h = hist(p), m = { Roduro: 0, Horaro: 0, Qotiro: 0, Tadoro: 0 };
    let main = ['Roduro', 'Horaro', 'Qotiro', 'Tadoro'].includes(p.people) ? p.people : null;
    if (!main) { const said = ['Qotiro', 'Horaro', 'Roduro'].filter(k => why.includes(k)); if (said.length >= 2) { for (const k of said) m[k] += Math.round(80 / said.length);
      } else main = said[0] || (['stilt town', 'skerry haven'].includes(type) ? 'Horaro' : 'Roduro'); }
    if (main) m[main] += p.people === main ? 75 : 50;
    if (M.distSea[p.cell] <= 3 && main !== 'Horaro') m.Horaro += 8 + Math.round(R() * 8); /* Horaro settle just off coasts (canon) */
    if (main !== 'Qotiro') { const q = qotPlaces.find(q => miles(q.cell, p.cell) < 30); if (q && !/host|Qotiro/.test(h)) m.Qotiro += 6 + Math.round(R() * 8); else if (q) m.Qotiro += 3; }
    if (['great', 'large', 'town'].includes(p.tier) || roadsAt(p.cell)) m.Tadoro += 2 + Math.round(R() * 4); /* a few in any road town, never their own towns */
    if (p.tier === 'great') { if (main !== 'Horaro') m.Horaro += 5; if (main !== 'Qotiro') m.Qotiro += 3; }
    if (main !== 'Roduro') m.Roduro += 6 + Math.round(R() * 8);
    const t = Object.values(m).reduce((a, b) => a + b, 0); const r = {}; for (const k in m) if (m[k]) r[k] = Math.round(m[k] * 100 / t);
    return Object.fromEntries(Object.entries(r).sort((a, b) => b[1] - a[1])); }

  // ---- buildings: by size, by the faction seated there, by its peoples ----
  const NEED = { village: ['well', 'shrine'], town: ['well', 'shrine', 'smithy', 'market', 'granary', 'mill', 'inn', 'hall'], large: ['well', 'shrine', 'smithy', 'market', 'granary', 'mill',
    'inn', 'hall', 'watch-house', 'healer', 'armoury'], great: ['well', 'shrine', 'smithy', 'market', 'granary', 'mill', 'inn', 'hall', 'watch-house', 'healer', 'armoury', 'temple',
    'scribes\' hall', 'exchange'] };
  const ONSITE = new Set(['well', 'shrine', 'inn', 'hall', 'watch-house', 'armoury', 'temple', 'granary']); /* things a town cannot import */
  const SEATB = { church: ['temple', 'the order\'s chapter-house'], pilgrims: ['healer', 'hospice'], heretics: ['cave chapel'], wardens: ['armoury', 'wall-towers'], ashkeepers: ['armoury',
    'wall-towers'], quiet_order: ['armoury', 'the order\'s tower'], mage_guild: ['ward-tower', 'mages\' hall'], merchant_league: ['counting-house', 'warehouses'],
    merchant_guild: ['counting-house', 'warehouses'], sea_league: ['fleet moorings'], city_guilds: ['guild hall'], free_cities: ['charter hall'], scholars: ['archive'],
    pirate_coalition: ['prize wharf', 'the compact\'s long-hall'], slavers: ['pens and auction yard'], deserters: ['stockade'], bandits: ['stockade'], grain_ring: ['great granaries'],
    river_pirates: ['reed-hidden landing'], march_lords: ['armoury', 'gatehouse barracks'], free_lords: ['armoury', 'keep'], banner_lords: ['toll-house', 'great bridge'], throne: ['palace'],
    newcomer_enclaves: ['fire-hall'], host_priests: ['fire-hall'], reef_clans: ['naming-deck'], peasant_league: ['moot-hall'], miners: ['mine-heads'], hunters: ['skinning sheds'],
    ferrymen: ['ferry stairs'], old_houses: ['the eldest house'], sea_shrine: ['sea-shrine'], ember_temple: ['fire-temple'] };
  function buildings(p, d) { const have = [], miss = [];
    for (const s of NEED[p.tier] || NEED.village) { let ok = true, note = null;
      if (s === 'mill') { if (!d.makes.includes('grain')) ok = false; else note = M.river[p.cell] || ['stream valley', 'river crossing', 'river mouth'].includes(d.site) ? 'water mill' : 'windmill'; }
      if (s === 'inn' && d.site === 'stepped bowl') note = 'outside the gate, for outsiders';
      if (s === 'inn' && !roadsAt(p.cell) && !['cove harbour', 'river mouth', 'headland', 'river crossing'].includes(d.site)) { ok = false;
        note = 'off the roads; the few travellers sleep in the hall'; }
      if (s === 'smithy' && p.tier === 'town' && !d.makes.some(m => /ore|charcoal|bog iron/.test(m)) && R() < .25) ok = false;
      if (s === 'shrine') note = d.mix.Roduro >= 30 ? 'Roduro ancestor shrine' : d.mix.Horaro >= 30 ? 'Horaro sea-shrine' : d.mix.Qotiro >= 40 ? 'Qotiro fire-shrine' : 'Roduro ancestor shrine';
      if (ok) have.push(note && s !== 'shrine' ? `${s} (${note})` : note || s); else miss.push(s); }
    for (const b of SEATB[(facOf(p).archetype || '').replace(/:.*/, '')] || []) if (p.seat && !have.some(h => h.startsWith(b))) have.push(b);
    if (/tower/.test(story(p)) && /mage|college|conclave/i.test(`${p.founder} ${p.why}`) && !have.includes('ward-tower')) have.push('ward-tower');
    for (const h of p.has || []) have.push(h.replace(/ \(.*\)$/, '')); /* mercenary halls and other things history put there */
    if (d.mix.Qotiro >= 6 && d.mix.Qotiro < 40) have.push('a hidden Qotiro fire-shrine in a back room, which not everyone here accepts');
    if (d.mix.Tadoro >= 2) { const host = have.some(h => h.startsWith('inn')) ? 'the inn' : have.includes('hall') ? 'the hall' : null;
      if (host) have.push(`a small Ṭaḍoro shrine in a room of ${host}`); }
    return { have, miss }; }

  // ---- jobs: who works in those buildings and fields, scaled to the town ----
  // workers are about 45% of a town; the faction seated there brings its own people; the land's work fills the rest
  const FACJOB = { church: ['priests', .06], pilgrims: ['hospice keepers', .03], wardens: ['wardens on the wall', .12], ashkeepers: ['ash-keepers on the wall', .12],
    quiet_order: ['magic-hunters of the order', .05], mage_guild: ['mages and apprentices', .05], pirate_coalition: ['pirate crews', .45], river_pirates: ['river raiders', .4],
    bandits: ['bandits', .45], deserters: ['deserters under arms', .4], slavers: ['slave-takers and guards', .2], march_lords: ['soldiers of the march', .15],
    free_lords: ['the lord\'s men-at-arms', .1], banner_lords: ['the lord\'s men-at-arms', .08], throne: ['the Throne\'s guard', .06], newcomer_enclaves: ['the host\'s warriors', .15],
    host_priests: ['priestesses and fire-keepers', .1], merchant_league: ['clerks and factors', .06], merchant_guild: ['clerks and factors', .06], sea_league: ['ships\' crews', .3],
    city_guilds: ['guild masters and journeymen', .08], peasant_league: ['the league\'s sworn men', .04], grain_ring: ['the ring\'s enforcers', .05], scholars: ['archivists', .05],
    heretics: ['preachers', .05], sea_shrine: ['shrine-keepers', .04], ember_temple: ['fire-keepers', .05], reef_clans: ['clan elders', .02], old_houses: ['house stewards', .02] };
  function jobs(p, d) { const workers = Math.round(d.population * .45), J = {}; const add = (k, n) => { if (n > 0) J[k] = (J[k] || 0) + Math.max(1, Math.round(n)); };
    const fa = (facOf(p).archetype || '').replace(/:.*/, ''), fj = p.seat && FACJOB[fa]; if (fj) add(fj[0], workers * fj[1]);
    for (const h of p.has || []) if (/mercenary/.test(h)) add('mercenaries of ' + h.replace(/'s hall.*| hall.*/, ''), 25 + workers * .02);
    for (const b of d.services) { const k = b.replace(/ \(.*/, '');
      const T = { mill: ['millers', 2], smithy: ['smiths', 1 + workers / 300], inn: ['innkeeper and staff', 2 + workers / 400], market: ['merchants and stallholders', 3 + workers / 60],
      granary: ['granary keeper', 1], hall: ['officials and scribes', 1 + workers / 400], 'watch-house': ['watch', 4 + workers / 60], healer: ['healers', 1 + workers / 500],
      armoury: ['armoury keeper', 1], temple: ['priests', 2 + workers / 400], 'scribes\' hall': ['scribes', 3], exchange: ['exchangers', 2], hospice: ['hospice keepers', 4],
      'ward-tower': ['mages', 3], 'mages\' hall': ['mages and apprentices', 6] }[k]; if (T) add(T[0], T[1]); }
    for (const c of d.crafts) add(c, c === 'Stone Tenders' ? 1 + workers / 150 : 1 + workers / 600);
    add('labourers and porters', workers * .07); if (['great', 'large'].includes(p.tier)) add('jobless and drifters', workers * .05);
    // the land's work fills whatever is left, shared by what the land gives
    const left = Math.max(workers * .15, workers - Object.values(J).reduce((a, b) => a + b, 0)); const W = [];
    if (d.makes.includes('grain')) W.push(['farmers', 5]); if (d.makes.some(m => /fibre|hides|wool/.test(m))) W.push(['herders', 3]);
    if (d.makes.some(m => /^fish|kelp|pearl/.test(m))) W.push([d.mix.Horaro >= 30 ? 'fishers, divers and kelp gatherers' : 'fishers', 4]);
      if (d.makes.includes('river fish and eels')) W.push(['river fishers', .6]);
    if (d.makes.includes('timber')) W.push(['woodcutters', 1]); if (d.makes.includes('charcoal')) W.push(['charcoal burners', .3]);
      if (d.makes.some(m => /stone|slate/.test(m))) W.push(['quarrymen', .8]); if (d.makes.includes('ore')) W.push(['miners', 1.2]);
      if (d.makes.some(m => /peat/.test(m))) W.push(['peat cutters', .4]);
    if (!W.length) W.push(['labourers and porters', 1]); const tw = W.reduce((a, b) => a + b[1], 0); let spill = 0;
    for (const [k, w] of W) { const n = left * w / tw, cap = workers * .3; add(k, Math.min(n, cap)); spill += Math.max(0, n - cap); }
    if (spill > 0) { add('carters and household servants', spill * .4); add('smallholders with a garden and a few beasts', spill * .6); }
    return J; }
  // who rules: by the people who live there and the power that holds the place (rulers by culture: elders, priestess, speaker, arbiter)
  function ruler(p, d) { const f = facOf(p), a = (f.archetype || '').replace(/:.*/, ''), main = Object.keys(d.mix)[0];
    const LORD = { wardens: 'the warden-captain, chosen by those who hold the wall', ashkeepers: 'the eldest ash-keeper', quiet_order: 'the master of the order',
      pilgrims: 'the master of the hospice', scholars: 'the chief archivist', heretics: 'the first preacher', sea_shrine: 'the eldest shrine-keeper',
      ember_temple: 'the high priestess of the fire', newcomer_enclaves: 'the high priestess, with the war-chief at her side', host_priests: 'the high priestess of the host',
      reef_clans: 'the season\'s speaker of the clans', old_houses: 'the elders of the eldest house', hunters: 'the lodge-master', miners: 'the mine-reeve', ferrymen: 'the ferry-master',
      throne: 'the Throne itself, through its chancellor', banner_lords: `the lord of ${f.name}, a loyal house`, free_lords: `the lord of ${f.name}, who answers to no writ`,
      march_lords: `the march-lord of ${f.name}, a soldier`, city_guilds: 'the council of guild masters', merchant_league: 'the league\'s factor and a council of merchants',
      merchant_guild: 'the guild\'s factor and a council of merchants', free_cities: 'the elected charter council',
      pirate_coalition: 'the captain elected by the compact, until the next vote', river_pirates: 'whoever won the last knife-fight', bandits: 'the chief, and only while he wins',
      deserters: 'a captain the deserters chose', slavers: 'the auction-master', peasant_league: 'the moot of the valleys, one voice per hearth', church: 'the abbot of the order',
      mage_guild: 'the senior mage', sea_league: 'the fleet\'s admiral', grain_ring: 'the granary-master, who answers to the ring' };
    if (p.seat && LORD[a]) return LORD[a]; if (p.seat && f.name) return `the head of ${f.name}`;
    const top = Object.values(d.mix)[0];
    const local = main === 'Qotiro' ? 'a high priestess, with the champions at her side' : main === 'Horaro' ? 'a speaker, chosen in turn from the households' : main === 'Tadoro' ? 'whoever keeps the waystop, under an arbiter\'s eye' : top < 50 ? 'a shared council, seats by each people\'s numbers, with a Ṭaḍoro arbiter to break deadlocks' : p.tier === 'village' ? fresh('the head of the eldest house', 'a headwoman from the eldest house', 'the two eldest heads, who rarely agree') : fresh('a circle of elders from the oldest houses', 'the elders, through a reeve they appoint', 'the elders of three old houses, one of them always outvoted', 'an elder council split between two old houses that each claim to be eldest', 'the eldest house\'s head, whose word the others mostly follow');
    const held = o.factions.find(x => x.name === p.faction && !p.seat);
    return held && LORD[(held.archetype || '').replace(/:.*/,
      '')] ? `${local}, paying dues to ${held.name}` : p.faction === 'independent valleys' ? `${local}; a petty lord takes a share and calls himself master` : local; }
  // ---- districts: from the founding, the land, the peoples and the town's own history ----
  function districts(p, d) { const out = [], t = d.site, h = hist(p), water = around(p.cell, 2, wet) > 0, old = d.founded < 250;
    if (t === 'skerry haven') out.push('the long-hall and the prize wharf on the biggest skerry', 'rope-bridges and boats between the rocks');
    else if (t === 'stilt town') out.push('the central deck: hall, market and the naming-place', 'the outer decks, each family\'s house a step further out');
    else if (t === 'stepped bowl') out.push('the fire-hall on the top step', 'the lower steps, houses cut into the bowl\'s sides');
    else if (d.mix.Roduro >= 40 && old) out.push(fresh('the old core: ringed great houses round the square, the oldest the largest',
      'the old core: great houses grown into one another over centuries, lanes and tunnels through them', 'the old core: dark ringed houses so old their doors are below the street',
      'the old core: great houses in a ring round the eldest, each facing it', ...(['terraced slope', 'hilltop', 'cliff town',
      'pass town'].includes(t) ? ['the old core: grown-stone houses stacked two and three deep up the slope'] : ['the old core: great houses in rings along the old road, the newest at the ends'])));
    else if (d.mix.Roduro >= 40) out.push('the square, its grown-stone houses still small and standing apart');
    else out.push('the square: hall, well and market');
    if (['cove harbour', 'headland', 'river mouth', 'open shore', 'cliff town'].includes(t)) out.push('the harbour: quay, fish market, net-lofts');
    if (roadsAt(p.cell) && !['stilt town', 'skerry haven',
      'stepped bowl'].includes(t)) out.push(t === 'pass town' ? 'the gate: toll-house, caravan yard and stables in the throat of the pass' : t === 'river crossing' ? 'the bridgehead: toll, caravan yard and the inn' : 'the gate quarter: caravan yard, stables, the inn');
    if (t === 'stepped bowl' && roadsAt(p.cell)) out.push('the one gate, where outsiders are met and go no further');
    if (!['stilt town', 'skerry haven'].includes(t)) { const w = [d.makes.some(m => /ore|charcoal|bog iron/.test(m)) && 'forge and charcoal pits',
      d.makes.some(m => /hides|wool|fibre/.test(m)) && (d.makes.includes('Turiyu fibre') ? 'combing sheds' : 'tannery'), d.makes.some(m => /stone|slate/.test(m)) && 'stoneyard',
      d.makes.some(m => /^fish/.test(m)) && 'smokehouses', d.makes.includes('timber') && 'sawpits'].filter(Boolean); if (w.length >= 2) out.push(`the workyards, downwind: ${w.join(', ')}`); }
    if (d.mix.Horaro >= 10 && !['stilt town', 'skerry haven', 'hilltop', 'pass town', 'terraced slope',
      'stepped bowl'].includes(t) && water) out.push('the Horaro decks: stilt homes and boardwalks over the water');
    else if (d.mix.Horaro >= 10 && !['stilt town', 'skerry haven'].includes(t)) out.push('the Horaro row: shared long-houses round a common yard');
    if (d.mix.Qotiro >= 6 && t !== 'stepped bowl'
      && d.mix.Qotiro < 40) out.push(/host|Qotiro/.test(h) ? 'the Qotiro row, which keeps to itself; the town remembers the host' : 'the Qotiro quarter: dark-stone houses round a walled yard');
    if (/burn|sack|raid|fire/i.test(h)) out.push('the burned quarter, never fully rebuilt');
    if (/wild magic/i.test(h)) out.push('the twisted quarter, where the wild magic touched and no one lives now');
    if (/half the houses|stand empty|crept to its walls|Blight|Long Winter/i.test(h)) out.push('the empty rows, left when the hard years thinned the town');
    if (/War of Two Crowns|besieged|siege/i.test(h)) out.push('the patched walls from the War of Two Crowns');
    if (p.resettled) out.push('the old town, still half rubble, beside the new');
    if (p.tier === 'great' || (p.tier === 'large' && !/empty rows/.test(out.join()))) out.push('the poor edge, where the jobless and the newly come crowd in');
    out.push(['stilt town', 'skerry haven'].includes(t) ? 'the drying racks and kelp lines' : d.makes.includes('grain') ? 'the fields outside' : 'the grazing outside');
    return out; }

  // ---- the town's hook and landmark: one sentence of its own ----
  function hook(p, d) { const f = facOf(p), h = hist(p), bits = [fresh(...SITES[d.site])];
    if (p.id === 'port' && f.name) bits.push(`the port of ${f.name}`); else if (p.seat && f.name) bits.push(`the seat of ${f.name}`);
    else if (/burn|sack/i.test(h)) bits.push('still scarred from the burning');
    else if (/empty|crept/i.test(h)) bits.push('half empty since the hard years');
    else { const rare = d.makes.filter(m => !/^grain$|little beyond/.test(m)); const m = rare.length ? rare[rare.length - 1] : d.makes[0];
      if (!/little beyond/.test(m) && R() < .8) bits.push(fresh(`known for its ${m.replace(/ and .*/, '')}`, `where the ${m.replace(/ and .*/, '')} trade keeps everyone busy`,
      `smelling always of ${({ grain: 'the threshing floors', fish: 'smoke and salt', timber: 'sawdust', charcoal: 'the charcoal pits' })[m] || m.replace(/ and .*/, '')}`,
      `whose ${m.replace(/ and .*/, '')} goes to every market on the road`)); }
    return bits.join('; '); }
  const LM = { 'skerry haven': ['a beacon on the tallest rock that guides only friends in'], 'stilt town': ['the naming-deck, the widest platform, hung with shell chimes'],
    'stepped bowl': ['the fire-hall on the top step, its smoke seen for miles'], hilltop: ['the shrine on the summit, seen from every road in'],
    headland: ['a beacon tower on the headland\'s tip'], 'river mouth': ['the long bridge over the river mouth'], 'cove harbour': ['the harbour wall and its lamp'],
    'cliff town': ['the long stair down the cliff to the landing'], 'open shore': ['the storm bank and its watch-post'], 'river crossing': ['the great bridge, older than the town',
    'the ferry-stair and its chain'], 'lake shore': ['the boathouses on the lake'], 'pass town': ['the gate-tower across the pass'],
    'terraced slope': ['the overlook at the top of the terraces'], 'bog margin': ['the causeway gate'], 'forest clearing': ['the palisade and its one great gate-tree'],
    'stream valley': ['the mill and its wheel', 'the hall above the stream'], 'open country': ['the hall on its rise', 'the market cross on the old road'] };
  let eldest = 0; function landmark(p, d) { const f = facOf(p), a = (f.archetype || '').replace(/:.*/, '');
    if (p.id === 'highcrossing') return a === 'city_guilds' ? 'the empty palace the Throne fled, the guilds\' hall built into its courtyard' : 'the Throne\'s palace on the high bank, seen from every road in';
    if (p.id === 'port') return fresh('the harbour wall and its great lamp', 'the customs house over the quay');
    if (p.seat && SEATB[a]) return `the ${SEATB[a][SEATB[a].length - 1].replace(/^the /, '')} of ${f.name}`;
    if (d.services.includes('ward-tower')) return 'the ward-tower, its lamp burning all night';
    if (d.mix.Roduro >= 40 && d.founded < 200 && R() < .4 && (eldest++ < 3)) return 'the eldest house, grown so large it has swallowed its neighbours';
    return fresh(...LM[d.site]); }

  for (const p of live) { const site = siteType(p), d = { site, founded: p.founded };
    d.makes = makes(p, site); d.mix = mix(p, site);
    const [lo, hi] = POP[p.tier] || POP.village; const hurt = /half the houses|stand empty|crept to its walls/.test(hist(p)) ? .6 : 1;
      const pr = (((Math.imul(p.cell + 7, 2654435761) ^ Math.imul(o.world || 1, 40503)) >>> 0) % 1000) / 1000;
      d.population = p.simPop ? p.simPop : Math.round((lo + pr * (hi - lo)) * (p.resettled ? .6 : 1) * hurt / 10) * 10; /* the history's own count where there is one */
    const TR = { Roduro: d.mix.Roduro >= 30 ? ['Stone Tenders', 'claygrowers', 'slategrowers'] : ['claygrowers', 'slategrowers', 'masons'], Qotiro: ['bronzecasters', 'armourers',
      'glassblowers'], Horaro: ['weavers', 'sealers', 'boatwrights', 'divers'], Tadoro: ['scribes', 'exchangers', 'arbiters'] };
    d.crafts = []; for (const [k, v] of Object.entries(d.mix)) { const n = v >= 40 ? 3 : v >= 15 ? 2 : v >= 8 && p.tier !== 'village' ? 1 : 0; d.crafts.push(...TR[k].slice(0, n)); }
    const b = buildings(p, d); d.services = b.have; d.missing = b.miss; d.servicesCombined = Object.values(d.mix).filter(v => v >= 15).length >= 3;
    d.districts = districts(p, d); d.ruler = ruler(p, d); d.hook = hook(p, d); d.landmark = landmark(p, d); d.jobs = jobs(p, d); p.detail = d; }

  // ---- what a place lacks it gets from the nearest place that has it; what it has spare it sends out ----
  const has = (q, w) => q.detail && q.detail.services.some(s => s.startsWith(w));
  const feud = (a, b) => (o.hooks && o.hooks.grudges || []).find(g => (g.a === a && g.b === b) || (g.a === b && g.b === a));
  for (const p of live) { const d = p.detail; d.sourced = [];
    const want = d.missing.filter(w => !ONSITE.has(w)).concat(p.tier === 'village' ? ['smithy', 'market', 'mill'] : []);
    for (const w0 of want) { const w = w0 === 'mill' && !d.makes.includes('grain') ? 'grain' : w0;
      const closed = q => ['newcomer_enclaves', 'host_priests'].includes(facOf(q).archetype) && p.people !== 'Qotiro';
        const from = live.filter(q => q !== p && !closed(q) && (w === 'grain' ? q.detail.makes.includes('grain') && q.tier !== 'village' : has(q, w))).sort((a, b) => miles(a.cell,
        p.cell) - miles(b.cell, p.cell))[0];
      const fd = from && feud(p.faction, from.faction);
      const mi = from ? Math.round(miles(from.cell, p.cell)) : 0;
        d.sourced.push(from ? { haul: mi > 30 ? (['skerry haven', 'stilt town', 'cove harbour', 'headland', 'river mouth', 'open shore',
        'cliff town'].includes(d.site) ? 'by boat, and dear' : 'by caravan, and dear') : null, what: w === 'mill' ? 'milling' : w === 'grain' ? 'grain and flour' : w, from: from.name,
        miles: Math.round(miles(from.cell, p.cell)), risk: fd ? `the route runs through the feud between ${fd.a} and ${fd.b}` : null } : { what: w, from: null }); } }
  for (const p of live) { const d = p.detail; d.sendsOut = [];
    const serves = {}; for (const q of live) for (const s of q.detail.sourced) if (s.from === p.name) (serves[s.what] = serves[s.what] || []).push(q.name);
    for (const [w, qs] of Object.entries(serves)) d.sendsOut.push(`${{ smithy: 'smith-work', market: 'a market',
      milling: 'milling' }[w] || w} for ${qs.length > 4 ? qs.length + ' places round about' : qs.join(', ')}`);
    for (const m of d.makes) if (p.tier !== 'village' && /fibre|pearl|ore|slate|stone|timber|charcoal|wool|hides|kelp/.test(m)) d.sendsOut.push(`${m} to market`); }

  // ---- links: the feuds and sites a visitor would hear about here ----
  for (const p of live) { const d = p.detail, n = p.name; d.troubles = [];
    for (const g of (o.hooks && o.hooks.grudges) || []) if (g.arc) { const b = [...g.arc.beats].reverse().find(b => b.text.includes(n)); if (b) d.troubles.push(`${b.year}: ${b.text}`);
      else if (g.arc.next.split(';')[0].includes(n)) d.troubles.push(`people fear that ${g.arc.next.split(';')[0]}`); }
    for (const x of (o.hooks && o.hooks.disputes) || []) if (x.place === n) d.troubles.push(`claimed by ${x.claimant}: ${x.state}`);
    d.nearby = (o.sites || []).filter(x => x.nearTown === n).map(x => x.name).slice(0, 6); }

  // ---- checks ----
  for (const p of live) { const d = p.detail;
    if (!d.services.includes('well')) problems.push(`${p.name} has no water`);
    if (['stilt town', 'skerry haven'].includes(d.site) && !around(p.cell, 2, wet)) problems.push(`${p.name} is a water town away from water`);
    if (['cove harbour', 'headland', 'river mouth', 'open shore', 'cliff town'].includes(d.site) && M.distSea[p.cell] > 2) problems.push(`${p.name} has a sea site inland`);
    if (/Horaro decks/.test(d.districts.join()) && !around(p.cell, 2, wet)) problems.push(`${p.name} has Horaro decks with no water`);
    if (d.sourced.some(x => !x.from)) problems.push(`${p.name} lacks ${d.sourced.filter(x => !x.from).map(x => x.what).join(', ')} with nowhere to get it`);
    if (d.sourced.some(x => ONSITE.has(x.what))) problems.push(`${p.name} imports something it must have on site`);
    if (d.mix.Tadoro > 15 && p.people !== 'Tadoro') problems.push(`${p.name} is too Ṭaḍoro (${d.mix.Tadoro}%)`);
    if (Math.abs(Object.values(d.mix).reduce((a, b) => a + b, 0) - 100) > 2) problems.push(`${p.name} mix does not add up`);
    if (/old core/.test(d.districts.join()) && p.founded >= 250) problems.push(`${p.name} is young but has an old core`);
    if (/shrine in a room of/.test(d.services.join()) && !d.services.some(s => /^inn|^hall/.test(s))) problems.push(`${p.name} has a shrine room with no building`);
    { const tot = Object.values(d.jobs).reduce((a, b) => a + b, 0);
      if (tot < d.population * .35 || tot > d.population * .6) problems.push(`${p.name} jobs (${tot}) do not fit its ${d.population} people`); }
    if (p.seat && facOf(p).archetype === 'church' && !d.services.includes('temple')) problems.push(`${p.name} is the church's seat without a temple`); }
  return problems;
}
module.exports = { detail };
if (require.main === module) { const fs = require('fs'); const o = JSON.parse(fs.readFileSync(process.argv[2])); const M = JSON.parse(fs.readFileSync(__dirname + '/canon/island.json'));
  const pr = detail(o, M); fs.writeFileSync(process.argv[3] || process.argv[2], JSON.stringify(o)); console.log(pr.length ? pr.join('\n') : 'towns OK'); }
