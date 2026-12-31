/* plan_walls.js: two rules of Laz's about walls (Dec 2026), used by townplan.js.
   1. A town with no outer wall still has a smaller one round its most important buildings, if only a palisade.
   2. No Horaro dock comes ashore outside a town's wall, and no wall is built round the sea side (see noLanding in plan_gates.js).
   Reads: the plan so far. Writes: nothing; it gives back what to add. Dice: none. May use: nothing else. */
const STONE_FROM = 4000; /* people: a town this large builds its inner wall in stone, a smaller one in stakes */
const MARGIN = 6;        /* metres between a wall and the buildings it guards */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/* what a town guards first; anything else of note counts a little, homes and roadside trades not at all */
const RANKS = { hall: 8, granary: 5, 'guild hall': 4, shrine: 3, family: 2, home: 0, smithy: 0, inn: 0 };
const WEIGHT = x => (x.lord ? 9 : RANKS[x.kind] ?? 1);

/* the tightest ring of points round a set of points, in order */
function hull(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = q => { const h = []; for (const x of q) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
const inside = (p, ring) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j];
  if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
const crosses = (shape, ring) => { const n = shape.filter(p => inside(p, ring)).length; return (n > 0 && n < shape.length) || ring.some(p => shape.some(q => dist(p, q) < 3)); };

/* c = { size, people, radius, heart, market, buildings, streets, riverGap(p) metres to the water's edge, even(line, step) } */
function innerWall(c) {
  const across = p => { for (let k = 1; k < 12; k++) if (c.riverGap([p[0] + ((c.heart[0] - p[0]) * k) / 12, p[1] + ((c.heart[1] - p[1]) * k) / 12]) < 0) return true; return false; };
  const near = c.buildings.filter(b => WEIGHT(b) && !b.outside && dist(b.at, c.heart) < Math.max(60, c.radius * (b.lord || b.kind === 'hall' ? .95 : .42)) && !across(b.at));
  const core = near.sort((a, b) => WEIGHT(b) - WEIGHT(a) || dist(a.at, c.heart) - dist(b.at, c.heart)).slice(0, 5); if (!core.length) return null;
  let pts = [...core.flatMap(b => b.lot || b.shape), ...c.market.flatMap(m => [0, 1, 2, 3].map(k => [m[0] + Math.cos(k * 1.571) * m[2], m[1] + Math.sin(k * 1.571) * m[2]]))], ring = null;
  const others = c.buildings.filter(b => b.kind !== 'home' && !core.includes(b));
  for (let round = 0; round < 8; round++) {
    const h = hull(pts), mx = h.reduce((s, p) => s + p[0], 0) / h.length, my = h.reduce((s, p) => s + p[1], 0) / h.length;
    ring = h.map(p => { const l = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + ((p[0] - mx) / l) * MARGIN, p[1] + ((p[1] - my) / l) * MARGIN]; });
    ring = c.even([...ring, ring[0]], 5);
    const n = ring.length, soft = (p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]; return [(a[0] + 4 * p[0] + b[0]) / 6, (a[1] + 4 * p[1] + b[1]) / 6]; };
    for (let k = 0; k < 3; k++) ring = ring.map(soft);
    const hit = others.filter(b => crosses(b.lot || b.shape, ring) && !pts.includes((b.lot || b.shape)[0])); if (!hit.length) break;
    for (const b of hit) pts = pts.concat(b.lot || b.shape); /* never through a notable building: go round it */
  }
  /* gates on the real streets; back lanes simply end at the wall, unless there would be fewer than two ways in */
  const found = []; for (const q of c.streets) for (let i = 1; i < q.line.length; i++) if (inside(q.line[i], ring) !== inside(q.line[i - 1], ring)) {
    const p = q.line[i], o = q.line[i - 1]; found.push({ at: p, a: Math.atan2(p[1] - o[1], p[0] - o[0]), kind: q.kind, big: q.kind === 'main' }); }
  const rank = { main: 0, way: 1, lane: 2 }, gates = []; for (const g of found.sort((a, b) => rank[a.kind] - rank[b.kind])) {
    if (c.riverGap(g.at) < 2 || gates.some(x => dist(x.at, g.at) < 12) || (g.kind === 'lane' && gates.length >= 2)) continue; gates.push(g); }
  /* the river closes the side it runs along */
  const runs = [[]]; for (const p of [...ring, ring[0]]) { if (c.riverGap(p) < 1) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push(p); }
  const made = c.size >= STONE_FROM ? (c.people === 'Roduro' ? 'grown' : 'stone') : 'palisade';
  return { made, ring, runs: runs.filter(r => r.length > 1), gates, guards: core.map(b => b.name || b.kind), hits: s => crosses(s, ring) };
}

module.exports = { innerWall };
