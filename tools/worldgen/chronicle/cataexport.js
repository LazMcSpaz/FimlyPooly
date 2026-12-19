// Cataclysms in the exported world (Laz, 2026-12-09).
// applyMap(M, ST): a Sundering tears a stretch of coast into the sea (leaving a shard of rock offshore); a Drowning floods the
//   low coast. Only this world's copy of the island changes; the canon map is untouched.
// lostTowns(places, ST, LOG, ...): towns lost to a spreading cataclysm stay on the map as lost towns inside its land.
// describe(o, ST, LOG, ...): the cataclysm's site, its lands, and a present-day summary for the game.
function applyMap(M, ST) {
  const C = ST.cata; if (!C || !C.map) return null;
  const N = M.N, X = c => c % N, Y = c => (c / N) | 0, idx = (x, y) => y * N + x;
  const isSea = c => ['sea', 'shallows'].includes(M.B[c]);
  const sink = (c, deep) => { M.B[c] = deep ? 'sea' : 'shallows'; M.elev[c] = -0.001; for (const k of ['feet', 'fert', 'og', 'river', 'lake', 'flow', 'shelter']) if (M[k]) M[k][c] = 0; };
  const sunk = [];
  if (C.map.kind === 'sundering') {
    const cx = Math.round(C.map.x), cy = Math.round(C.map.y); let best = null;
    for (let r = 1; r < 30 && !best; r++) for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const x = cx + a, y = cy + b; if (x < 0 || y < 0 || x >= N || y >= N) continue;
      if (isSea(idx(x, y)) && (!best || Math.hypot(a, b) < best.d)) best = { x, y, d: Math.hypot(a, b) }; }
    if (!best) return null; const dx = (best.x - cx) / (best.d || 1), dy = (best.y - cy) / (best.d || 1);
    const c2x = cx - dx * 3, c2y = cy - dy * 3, R = 13, sx = cx + dx * 1, sy = cy + dy * 1;
    for (let b = -R - 1; b <= R + 1; b++) for (let a = -R - 1; a <= R + 1; a++) { const x = Math.round(c2x + a), y = Math.round(c2y + b);
      if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) continue;
      const c = idx(x, y), d = Math.hypot(x - c2x, y - c2y), ang = Math.atan2(y - c2y, x - c2x),
      Re = R * (.95 + .12 * Math.sin(ang * 3 + cx) + .08 * Math.sin(ang * 7 + cy) + .05 * Math.sin(ang * 13)); if (d > Re || isSea(c)) continue;
      if (Math.hypot(x - sx, y - sy) <= 2.2) { M.B[c] = 'rocky'; if (M.og) M.og[c] = 0; M.elev[c] = Math.max(M.elev[c], .02); continue; } /* the shard */
      sink(c, d < Re - 2.5); sunk.push(c); }
    C.map.shard = idx(Math.round(sx), Math.round(sy));
  } else if (C.map.kind === 'drowning') {
    for (let c = 0; c < N * N; c++) if (!isSea(c) && M.elev[c] > 0 && (M.feet ? M.feet[c] < 30 : M.elev[c] < .01) && (M.distSea ? M.distSea[c] <= 5 : true)) { sink(c, false); sunk.push(c); }
  }
  for (const l of C.map.lost || []) { const lx = Math.round(l.x), ly = Math.round(l.y); for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { const c = idx(lx + a, ly + b);
    if (c >= 0 && c < N * N && !isSea(c) && Math.hypot(a, b) <= 2.2) { sink(c, false); sunk.push(c); } } }
  // distance to the sea, again
  if (M.distSea) { const D = M.distSea; for (let c = 0; c < N * N; c++) D[c] = isSea(c) ? 0 : 999; const q = []; for (let c = 0; c < N * N; c++) if (D[c] === 0) q.push(c);
    for (let i = 0; i < q.length; i++) { const c = q[i], x = X(c), y = Y(c); for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const nx = x + a, ny = y + b;
      if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue; const n = idx(nx, ny); if (D[n] > D[c] + 1) { D[n] = D[c] + 1; q.push(n); } } } }
  return { kind: C.map.kind, cells: sunk.length, shard: C.map.shard || null };
}
function lostTowns(places, ST, LOG, h) {
  const C = ST.cata; if (!C) return;
  for (const s of (ST.places || []).filter(s => s.swallowedBy === C.name && !(C.map && (C.map.lost || []).some(l => l.name === s.name)) && s.x != null)) {
    if (places.some(p => p.name === s.name)) continue; let c = h.toLand(h.idx(Math.round(s.x), Math.round(s.y))); if (c < 0 || h.used.has(c)) continue; h.used.add(c);
    const f = LOG.filter(f => f.verb === 'cataLost' && f.place === s.name).slice(-1)[0];
    places.push({ id: h.slug(s.name), name: s.name, cell: c, x: +(h.X(c) * h.MI).toFixed(1), y: +(h.Y(c) * h.MI).toFixed(1), faction: null, kind: 'lost town', tier: 'village', seat: false,
      era: 'E5', founded: s.founded || 0, founder: s.holder || 'settlers', why: `lost to ${C.name}`, fate: [{ year: f ? f.y : C.y, what: `lost to ${C.name}` }], people: s.people,
      origin: 'remnant', ruined: f ? f.y : C.y, lostTo: C.name });
  }
}
function describe(o, ST, LOG, h) {
  const C = ST.cata; if (!C) return null;
  const first = LOG.find(f => f.verb === 'cataclysm');
  const at = o.places.find(p => p.name === C.at); let cell = at ? at.cell : (C.map && C.map.shard) || null;
  if (C.map && C.map.kind === 'sundering' && C.map.shard) cell = C.map.shard;
  if (cell == null && C.map && h.M) { const N = h.M.N; let bd = 1e9; for (let b = -15; b <= 15; b++) for (let a2 = -15; a2 <= 15;
    a2++) { const x = Math.round(C.map.x) + a2, y = Math.round(C.map.y) + b; if (x < 0 || y < 0 || x >= N || y >= N) continue; const c = y * N + x;
    if (h.M.elev[c] > 0 && !['sea', 'shallows'].includes(h.M.B[c]) && Math.hypot(a2, b) < bd) { bd = Math.hypot(a2, b); cell = c; } } }
  const SITE = { rift: ['the Rift', 'a wound in the world where the grand working tore it open; things still come through'], risen: ['the Grave-Gate',
    'where the dead first rose; the ground there is cold in summer'], sundering: ['the Shard', 'a spire of rock offshore, all that is left of the land that tore away; ruins cling to it'],
    wildmagic: ['the Unbinding Stone', 'where magic broke loose; stone there still runs like water'], longdark: ['the Ash Mountain', 'the mountain that filled the sky with ash'],
    silence: ['the Silent Circle', 'where magic was taken from the world; nothing magical works within sight of it'], drowning: ['the Drowned Shore',
    'the old coast under the water; roofs show at low tide'], waking: ['the Sleeper\'s Hollow', 'the great pit where the Hill That Walks first rose'], plague: ['the First Sickhouse',
    'where the first of the changed woke'], engines: ['the Forge-Heart', 'the foundry where the engines first built themselves'], god: ['the Place of the Answer',
    'where the god spoke in front of thousands; now a shrine the Chosen guard'], fleet: ['the Landing of the Fleet', 'the beach where the fleet came ashore'] }[C.kind] || [C.name, ''];
  const site = cell != null ? { id: 'cata1', type: 'cataclysm', kind: C.kind, cell, x: +(h.X(cell) * h.MI).toFixed(1), y: +(h.Y(cell) * h.MI).toFixed(1), tier: 'site', site: true,
    name: SITE[0], nearTown: at ? at.name : C.at,
    layers: [{ year: C.y, text: first ? first.text : C.name }, ...(C.ended ? [{ year: C.ended, text: (LOG.find(f => f.verb === 'cataEnded') || {}).how || 'it ended' }] : []),
      { year: Math.min(ST.year || 450, 450), text: 'now: ' + SITE[1] + (C.active ? '' : ' (quiet now)') }],
    occupant: { kind: C.kind, who: C.creature || C.kind, text: SITE[1], hostile: !!C.active && !['god', 'longdark', 'silence', 'drowning', 'fleet'].includes(C.kind), peaceful: !C.active },
      fromHistory: true } : null;
  if (site) (o.sites = o.sites || []).push(site);
  return { kind: C.kind, name: C.name, year: C.y, at: C.at, active: C.active, ended: C.ended || null, endHow: C.endHow || null, present: C.active ? 'ongoing' : 'over', zone: C.zone,
    creature: C.creature, lostTowns: C.lost, edge: C.edge, order: C.order, cult: C.cult, invader: C.invader, theocracy: C.theocracy, changed: C.changedFac, beastAt: C.beastAt,
    map: C.map ? { kind: C.map.kind, at: C.map.at } : null, site: site ? site.name : null };
}
module.exports = { applyMap, lostTowns, describe };
