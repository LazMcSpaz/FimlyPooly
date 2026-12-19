// Ruins to delve (Laz, 2026-12-09): every great work the history dug (peoplesim goals_works.js, and the crude works of
// the first centuries from worldmap/broad.js) becomes a site: where it is, how it was made, what happened to it, and who or
// what is inside now. Hostile ones are hostile for their own reasons: guardians still keeping a dead master's orders, the dead
// walled up in a sickness, what a failed working left, a syndicate's hideout, the Overgrowth's creatures, outlaws, a cult,
// beasts. The past is the history's; who is inside now is present-day and, unless the history put them there, marked invented.
// ruins(world, island, simState) adds sites of type 'ruin' to o.sites and returns a list of problems.
function ruins(o, M, ST) {
  const N = M.N, MI = M.cell, X = c => c % N, Y = c => (c / N) | 0;
  const miles = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) * MI;
  let sd = (o.world || 1) * 69069 + 13; const R = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const usedT = new Set(); const pk = a => { const f = a.filter(x => !usedT.has(x)); const t = (f.length ? f : a)[Math.floor(R() * (f.length ? f : a).length)]; usedT.add(t); return t; };
  const wpick = opts => { const t = opts.reduce((s, x) => s + Math.max(0, x[1]), 0); let r = R() * t; for (const x of opts) if ((r -= Math.max(0, x[1])) < 0) return x[0]; return opts[0][0]; };
  const K = Object.assign({ magic: 1, crime: 1, faith: 1, beasts: 1, war: 1, craft: 1, sickness: 1, overgrowth: 1 }, ST.knobs || {});
  const NOW = ST.year || 450, P = Object.fromEntries((ST.persons || []).map(p => [p.id, p]));
  const land = c => c >= 0 && c < N * N && M.elev[c] > 0 && M.B[c] !== 'islet' && !M.lake[c] && !['sea', 'shallows', 'lake'].includes(M.B[c]);
  const coastal = c => land(c) && [c - 1, c + 1, c - N, c + N].some(x => ['sea', 'shallows'].includes(M.B[x]));
  const onRoad = new Set(); for (const r of o.roads || []) for (const c of r.path) onRoad.add(c);
  const taken = () => [...(o.sites || []), ...(o.steads || [])].map(s => s.cell);
  const town = n => o.places.find(p => p.name === n);
  const problems = [], made = [];
  const UNDER = ['undercroft', 'warren', 'cistern', 'catacomb', 'pit', 'refuge', 'records'];
  const HIGH = ['fortress', 'earthfort', 'realmfort', 'royaltomb'];
  function where(w, t) {
    const near = UNDER.includes(w.kind) ? [0.3, 1.8] : HIGH.includes(w.kind) ? [1, 5] : w.kind === 'tidevault' ? [0.5, 5] : [1.5, 6];
    const used = taken(); const cands = [];
    const r = Math.ceil(near[1] / MI) + 1;
    for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = X(t.cell) + a, y = Y(t.cell) + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const c = y * N + x;
      const d = miles(c, t.cell);
      if (d < near[0] || d > near[1] || !land(c) || c === t.cell) continue;
      if (M.og && M.og[c] && w.state !== 'swallowed' && !t.gone) continue;
      if (used.some(u => miles(u, c) < (UNDER.includes(w.kind) || w.kind === 'tidevault' ? .6 : .9)) || o.places.some(p => p !== t && miles(p.cell, c) < (t.gone ? .8 : 1.5))) continue;
      if (w.kind === 'tidevault' && !coastal(c)) continue;
      if (['bog', 'lake'].includes(M.B[c])) continue;
      if (HIGH.includes(w.kind) && !t.gone && M.elev[c] <= M.elev[t.cell]) continue; /* a hold stands above its town */
      const b2 = M.B[c]; let s = 0;
      if (HIGH.includes(w.kind)) s = (M.elev[c] - M.elev[t.cell]) / (Math.abs(M.elev[t.cell]) + 1e-4) * 3; /* the high ground */
      else if (!UNDER.includes(w.kind)) s = (['hills', 'rocky', 'mountain'].includes(b2) ? 3 : b2 === 'forest' ? 1.5 : 0) + (onRoad.has(c) ? -3 : 0) + (w.kind === 'foundry' && M.river[c] ? 4 : 0);
      else s = -d; /* close under the town */
      cands.push([c, s + R() * (HIGH.includes(w.kind) ? .3 : 1.5)]); }
    cands.sort((a, b) => b[1] - a[1]); if (!cands.length && !w.retry && UNDER.includes(w.kind)) { const w2 = { ...w, retry: true, kind: 'vault' }; return where(w2, t);
      } return cands.length ? cands[0][0] : null;
  }
  // how it was made: crude works of the first centuries are low, rough and small; later works are finer, deeper, often trapped
  const FINE = {
    fortress: ['a tower and walls above ground', 'barracks and stores cut below', 'a well shaft', 'a sally tunnel out to the hillside'],
    sanctum: ['a warded outer door', 'rings cut into the floor', 'a chamber for the working', 'narrow halls of ward-stones'],
    vault: ['iron doors', 'false passages', 'counting rooms', 'a deep strongroom'],
    pit: ['a guard-room at the top', 'a shaft with no stair', 'cells cut off the shaft'],
    cistern: ['stairs down from the town', 'halls of pillars standing in water', 'sluices and channels'],
    archive: ['warded doors', 'galleries of shelves', 'a reading room', 'a sealed inner stack'],
    foundry: ['a cut channel bringing water in', 'wheel-pits and engines', 'furnace halls', 'store-rooms of half-made work'],
    catacomb: ['a stair from the town', 'galleries of niches', 'an ossuary', 'a chapel of the dead'],
    warren: ['hidden doors in the town', 'tunnels', 'wells and store-rooms', 'a hall to shelter in'],
    pens: ['a barred gate', 'cages cut into the rock', 'a deep pit', 'a keepers\' room'],
    undercroft: ['doors in cellars', 'long tunnels', 'store-rooms', 'a way out past the walls'],
    temple: ['a stair down', 'a hall of carved pillars', 'an inner shrine', 'cells for the faithful'],
    realmfort: ['a squared keep', 'cellars and cisterns below', 'a gate passage with murder-holes'], waystation: ['stables and a yard', 'a strongroom', 'cellars cut beneath'],
      records: ['a stair down from the old seat', 'long rooms of shelves and chests', 'a sealed strongroom of oaths'], royaltomb: ['a processional stair', 'a hall of the realm\'s banners',
      'the founder\'s chamber', 'side tombs of the line'],
  };
  const CRUDE = { earthfort: ['a ditch and turf wall', 'low rooms under the wall', 'a single well'], offering: ['a narrow way down', 'an inner chamber of offerings'], refuge: ['low tunnels',
    'a cistern', 'grain-holes'], gravehall: ['a low passage', 'rough niches close together', 'a sealed back chamber'], tidevault: ['a tide-cut entrance', 'rooms above the waterline'] };
  const TRAPS = ['vault', 'pit', 'archive', 'sanctum', 'temple', 'catacomb', 'royaltomb', 'records'];
  function design(w) {
    const CT = { earthfort: 'heaped turf and grown stone gone lumpen with age; low rooms you crawl between',
      offering: 'a crack in the rock widened by hand, worn smooth where people squeezed through', refuge: 'tunnels scraped out with picks of horn, shored with timber gone black',
      gravehall: 'niches hacked out close together, the roof held up by rough pillars left in the rock',
      tidevault: 'chambers chopped into the cliff by the sea, slick with weed, the steps worn to ramps' };
    if (w.style === 'realm') return { style: 'realm', text: `built by ${w.realm}: squared, dressed stone, the realm's mark cut over every door`, parts: FINE[w.kind] || ['halls'],
      levels: w.kind === 'royaltomb' || w.kind === 'records' ? 3 : 2, traps: TRAPS.includes(w.kind) };
    if (w.crude) return { style: 'crude', text: `rough work of the first settlers: ${CT[w.kind] || 'low tunnels and few rooms'}`, parts: CRUDE[w.kind] || ['low tunnels'], levels: 1, traps: false };
    const parts = (FINE[w.kind] || ['halls']).slice(); if (w.flooded) parts.push('lower halls under water'); if (w.unfinished) parts.push('half-dug galleries that end in raw rock');
      if (w.collapsed) parts.push('a fallen gallery');
    const levels = (['fortress', 'archive', 'catacomb', 'vault', 'sanctum'].includes(w.kind) ? 3 : 2) - (w.unfinished ? 1 : 0) + ((w.layers || []).some(l => /taken over/.test(l.t)) ? 1 : 0);
    const FT = { fortress: 'dressed stone and squared halls, built to hold a siege', sanctum: 'smooth-cut chambers, every surface carved with wards',
      vault: 'close-fitted stone, narrow ways built to confuse', pit: 'plain cut shafts and cells with iron rings in the walls',
      cistern: 'vaulted halls on rows of pillars, built by people who knew water', archive: 'dry, even galleries, shelves cut into the rock itself',
      foundry: 'broad halls and channels, cut to fit the engines', catacomb: 'regular galleries of niches, carved with names', warren: 'tight, well-made tunnels, doors hidden in the walls',
      pens: 'thick bars set into dressed stone, drains cut in the floors', undercroft: 'brick-lined tunnels and cellar stairs',
      temple: 'pillars carved with the new teaching, a stair worn by the faithful' };
    return { style: 'fine', text: `skilled work: ${FT[w.kind] || 'cut and dressed stone'}`, parts, levels: Math.max(1, levels),
      traps: TRAPS.includes(w.kind) || (w.kind === 'fortress' && w.state !== 'inUse') };
  }
  // who or what is inside now
  function inside(w) {
    const lastY = (w.layers || []).length ? w.layers[w.layers.length - 1].y : w.y;
    const bid = w.builderId || w.by; const dead = bid && P[bid] && P[bid].died;
    if (w.syndicate && w.state === 'inUse') return { kind: 'syndicate', hostile: true, why: 'its own',
      text: pk([`${w.syndicate} uses it to hide goods and people, and kills to keep it secret`, `${w.syndicate} keeps its stolen goods here, behind a guarded door`,
      `${w.syndicate} holds people here for ransom, and watches the way in`, `${w.syndicate} meets here, and anyone who stumbles in does not come out`]), fromHistory: true };
    if (w.state === 'inUse' && w.holder) { const H = { fortress: 'a garrison of', pit: 'gaolers of', vault: 'guards of', archive: 'keepers of', cistern: 'water-wardens of',
      catacomb: 'keepers of the dead for', warren: 'wardens of', temple: 'priests of', foundry: 'workers of', sanctum: 'mages working for', pens: 'beast-keepers of',
      undercroft: 'smugglers working for', gravehall: 'keepers of the dead for', royaltomb: 'tomb-wardens of', realmfort: 'a garrison of', waystation: 'keepers of', records: 'clerks of',
      tidevault: 'boat-folk of', earthfort: 'a watch of', offering: 'keepers of', refuge: 'wardens of' };
      return { kind: 'held', hostile: false, guarded: true, text: `in use: ${H[w.kind] || 'people of'} ${w.holder} keep it, and do not welcome strangers`, fromHistory: true }; }
    if (w.state === 'inUse' && w.by && !dead) return { kind: 'held', hostile: false, guarded: true, text: `in use: ${P[w.by] ? P[w.by].full || P[w.by].name : w.builder} still works here`,
      fromHistory: true };
    if (w.residue) return { kind: 'working', hostile: true, why: 'what a working left', text: pk(['behind the sealed doors, what the failed working left still moves',
      'the air hums in the deep chamber, and things made of shadow walk the halls', 'the working never stopped; the halls bend wrong, and something lives in it']), fromHistory: true };
    if (w.dead) return R() < .75 ? { kind: 'risen', hostile: true, why: 'the restless dead', text: pk([`the dead walled up in ${lastY} do not rest`,
      `the dead shut in here in ${lastY} still walk, and scratch at the walling`]), fromHistory: true } : { kind: 'bones', hostile: false,
      text: 'bones of the dead walled up here, and nothing else', fromHistory: true };
    if (w.guardians) return { kind: 'automata', hostile: true, why: 'orders of the dead',
      text: `${w.guardians === 'bound' ? 'stone guardians bound' : 'guardian engines built'} for ${w.builder} still keep the halls${dead ? `, though ${w.builder} has been dead since ${P[bid].died}` : ''}, and attack anyone who enters`, fromHistory: true };
    if (w.state === 'swallowed') { if (w.lostTo) return { kind: 'cataclysm', hostile: true, why: w.lostTo,
      text: `${w.lostTo} took it along with ${w.town}; what lives in it now came with ${w.lostTo}`, fromHistory: true };
      return { kind: 'overgrowth', hostile: true, why: 'the Overgrowth',
      text: `${typeof o.zone === 'string' ? o.zone : 'the Overgrowth'} has grown into the halls, and its creatures nest in them`, fromHistory: true }; }
    // present-day, invented: weighted by the world's sliders and by what the place is
    const grave = ['gravehall', 'catacomb', 'royaltomb'].includes(w.kind);
    const opts = [
      ['outlaws', 1.2 * K.crime], ['cult', (w.kind === 'temple' || w.kind === 'offering' ? 2 : .5) * K.faith], ['beasts', (w.kind === 'pens' ? 3 : .9) * K.beasts * (w.crude ? 1.5 : 1)],
      ['traps', design(w).traps ? 1.4 : .3], ['empty', .8], ['risen', grave ? 1.6 * Math.sqrt(K.sickness * K.faith) : .15], ['scavengers', .5],
      ['keeper', !w.crude && NOW - lastY < 40 ? .6 : 0], ['mage', (['sanctum', 'archive'].includes(w.kind) ? 1.5 : .2) * K.magic], ['hermit', w.crude ? .4 : .1]];
    const k = wpick(opts);
    const T = {
      outlaws: { hostile: true, why: 'outlaws', text: pk(['outlaws use it as a hideout and keep a lookout at the door',
        'a band of outlaws holds the upper halls and sells what they find below', 'deserters have made it their den', 'robbers from the roads sleep here by day',
        'a gang of thieves stores its loot in the deep rooms', 'runaways and outlaws have barricaded the stair']) },
      cult: { hostile: true, why: 'a cult', text: pk(['a cult meets in the deepest hall and kills to keep it secret', 'hooded worshippers of something nameless have taken it over']) },
      beasts: { hostile: true, why: 'beasts',
        text: w.kind === 'pens' ? 'beasts from the old pens still breed in the cages and the halls' : pk(['beasts have made their lair in the lower halls',
        'something large has denned in the deep rooms, and bones litter the stair']) },
      traps: { hostile: false, dangerous: true, text: 'empty, but the builders\' traps still work' },
      empty: { hostile: false, text: pk(['empty, damp and dark; things of value may still lie in the deep rooms', 'empty; the stair is half fallen and the lower rooms are dark']) },
      risen: { hostile: true, why: 'the restless dead', text: 'the dead here do not rest, and walk the galleries at night' },
      scavengers: { hostile: false, text: 'scavengers from the town pick over it for iron and dressed stone' },
      keeper: { hostile: false, text: `an old servant of ${w.builder || w.group || 'the builders'} still keeps it, and is wary of strangers` },
      mage: { hostile: false, text: 'a mage from the town comes to study the walls, and wants no one disturbing them' },
      hermit: { hostile: false, text: 'a hermit lives in the outer chamber and warns visitors away from the inner ones' },
    }[k];
    return { kind: k, ...T, invented: true };
  }
  const NOUN = { fortress: 'Hold', sanctum: 'Sanctum', vault: 'Vault', pit: 'Pit', cistern: 'Cisterns', archive: 'Archive', foundry: 'Deep Forge', catacomb: 'Catacombs', warren: 'Warren',
    pens: 'Pens', undercroft: 'Tunnels', temple: 'Sunken Temple', earthfort: 'Earth-Fort', offering: 'Offering Hollow', refuge: 'Burrow', gravehall: 'Grave-Hall', tidevault: 'Tide Cellar',
    realmfort: 'Border Fort', waystation: 'Road Station', records: 'Hall of Records', royaltomb: 'Royal Tomb' };
  const usedNames = new Set([...o.places.map(p => p.name), ...(o.sites || []).map(s => s.name), ...(o.steads || []).map(s => s.name)]);
  const poss = n => /s$/.test(n) ? n + "'" : n + "'s";
  const nameOf = w => { const bid = w.builderId || w.by; const who = w.builder && P[bid] ? (P[bid].name || w.builder.split(' ')[0]) : null; const pre = ['Lower', 'Upper', 'Far', 'Hidden', 'Deep'];
    const mk = q => w.style === 'realm' ? (w.kind === 'royaltomb' ? `the ${q ? q + ' ' : ''}Royal Tomb of ${w.town}` : `the ${q ? q + ' ' : ''}${NOUN[w.kind]} of ${w.town}`) : w.crude ? `the ${q ? q + ' ' : ''}${NOUN[w.kind]} of Old ${w.town}` : who && !['cistern', 'catacomb', 'warren', 'undercroft'].includes(w.kind) ? `${poss(who)} ${q ? q + ' ' : ''}${NOUN[w.kind]}` : `the ${q ? q + ' ' : ''}${NOUN[w.kind]} of ${w.town}`;
    let n = mk(''), i = 0; while (usedNames.has(n) && i < pre.length) n = mk(pre[i++]); usedNames.add(n); return n; };
  for (const w of ST.works || []) {
    if (w.state === 'building') continue; /* not finished yet: a building site, not a ruin */
    // a town gone from the map still has its works: place them by the town's old ground, and name the nearest living town
    let t = town(w.town); if (!t && w.x != null) { const cell = Math.round(w.ty) * N + Math.round(w.x);
      const nb = o.places.slice().sort((a, b) => miles(a.cell, cell) - miles(b.cell, cell))[0]; t = { name: w.town, cell, gone: true, near: nb && nb.name }; }
    // a few towns founded during the history are not on the export map yet (a known gap): use the town they grew from
    if (!t) { const sp = (ST.places || []).find(p => p.name === w.town); const nb = sp && sp.near && town(sp.near);
      if (nb) { t = { name: w.town, cell: nb.cell, gone: true, near: nb.name, offMap: true }; problems.push(`${w.town} not on the map; its ${w.kind} placed by ${nb.name}`); } }
    if (!t) { problems.push(`skipped ${w.kind} of ${w.town} (town not on the map)`); continue; }
    const c = where(w, t); if (c == null) { problems.push(`no room for ${w.kind} at ${w.town}`); continue; }
    const occ = inside(w);
    const layers = (w.layers || []).map(l => ({ year: Math.min(l.y, Math.min(NOW, 450)), text: l.t, fact: l.fact }));
    const broke = (w.state === 'sealed' && occ.invented && !['empty', 'traps'].includes(occ.kind)) ? 'the old seal is broken; ' : '';
    layers.push({ year: Math.min(NOW, 450), text: 'now: ' + broke + occ.text });
    const s = { id: 'r' + (made.length + 1), type: 'ruin', kind: w.kind, cell: c, x: +(X(c) * MI).toFixed(1), y: +(Y(c) * MI).toFixed(1), tier: 'site', site: true, name: nameOf(w),
      nearTown: t.gone ? t.near : w.town, oldTown: t.gone ? w.town : undefined,
      underTown: UNDER.includes(w.kind), work: w.id, era: w.crude ? 'before the record' : w.style === 'realm' ? 'the realm' : 'recorded', builder: w.builder || w.group || null,
        builtBy: w.builderId || null, keptBy: w.by || null, built: w.y, why: w.why, state: w.state,
      design: design(w), layers, occupant: { kind: occ.kind, who: occ.kind, text: occ.text, peaceful: !occ.hostile && !occ.dangerous, hostile: !!occ.hostile, why: occ.why || null,
        guarded: !!occ.guarded },
      fromHistory: !occ.invented, invented: !!occ.invented };
    if (broke) s.occupant.text = broke + s.occupant.text; (o.sites = o.sites || []).push(s); made.push(s); }
  // wrecks of the great storms (from the history), on the shore nearest the town that lost its boats
  for (const wk of (ST.wrecks || []).filter(wk => wk.boats >= 5)) { const t = town(wk.place); if (!t) continue; const c = where({ kind: 'tidevault', state: 'left' }, t); if (c == null) continue;
    const occ = wpick([[{ kind: 'scavengers', text: 'salvagers pick over the timbers at low tide, and do not like company' }, 1], [{ kind: 'risen',
      text: 'the drowned of the storm walk the shore on stormy nights', hostile: true, why: 'the restless dead' }, .6 * Math.sqrt(K.faith)], [{ kind: 'beasts',
      text: 'something from the deep has made the wrecks its lair', hostile: true, why: 'beasts' }, .6 * K.beasts], [{ kind: 'empty',
      text: 'the ribs of the boats stick out of the sand; some cargo may still lie in the holds' }, 1]]);
    const s = { id: 'r' + (made.length + 1), type: 'wreck', kind: 'storm wreck', cell: c, x: +(X(c) * MI).toFixed(1), y: +(Y(c) * MI).toFixed(1), tier: 'site', site: true,
      name: nameOf({ kind: 'tidevault', crude: false, town: wk.place }).replace('Tide Cellar', 'Wrecks'), nearTown: wk.place, era: 'recorded', built: wk.y,
      layers: [{ year: wk.y, text: wk.what }, { year: Math.min(NOW, 450), text: 'now: ' + occ.text }], occupant: { kind: occ.kind, who: occ.kind, text: occ.text, peaceful: !occ.hostile,
        hostile: !!occ.hostile, why: occ.why || null }, fromHistory: false, invented: true };
    o.sites.push(s); made.push(s); }
  o.ruinCount = made.filter(s => s.type === 'ruin').length; o.wreckCount = made.length - o.ruinCount;
  return problems;
}
module.exports = { ruins };
