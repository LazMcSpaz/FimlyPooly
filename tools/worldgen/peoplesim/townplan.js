// Town plans (Laz, Dec 2026): where everything in a town stands. The history decides WHAT is there (ledger.js); this decides WHERE.
// plan(town) takes one town's record and gives back a plan in metres, centre (0,0), y down. Games draw it; a small game draws only the
// lowest ranks. SECOND DRAFT, not wired in. It grows a town in the order old towns grew (Laz: study very old European cities):
//   1 paths: people walk in from every road and between the places they need; walked ground gets easier, so paths bend and merge
//   2 a market where the ways meet: the street itself widens, it is not a drawn square
//   3 lanes: wherever a spot is far from any path, someone walks one in; blocks come out in every size
//   4 houses: narrow fronts, shoulder to shoulder along the street, oldest nearest the market; gardens behind; later ones fill the backs
//   5 the wall last, round what is there; houses strung along the roads stay outside it
const TAU = Math.PI * 2, hyp = Math.hypot, dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
const dAng = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
const CELL = 4;               /* metres in a square of the walking grid */
const FAMILY = 5.6;           /* people in a home */
const LANE_GAP = 19;          /* a spot farther than this from any path gets a lane */

/* rounds a line off without moving its ends */
function soften(p, n) { let q = p; for (let k = 0; k < n; k++) q = q.map((c, i) => i && i < q.length - 1
  ? [(q[i - 1][0] + 2 * c[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * c[1] + q[i + 1][1]) / 4] : c); return q; }
/* the same line with points an even step apart */
function even(p, step) { const o = [p[0]]; let run = 0; for (let i = 1; i < p.length; i++) { let a = p[i - 1]; const b = p[i]; let l = dist(a, b);
  while (run + l >= step) { const t = (step - run) / l; a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; o.push(a); l = dist(a, b); run = 0; } run += l; } return o; }

function plan(T) {
  let s = 0; for (const ch of T.name + '|plan2') s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  const R = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const want = Math.max(12, Math.round(T.size / FAMILY)), RAD = 30 + Math.sqrt(want) * 5.8, FAR = RAD * 2.1;
  const L = T.ledger.structures.filter(x => x.state !== 'gone');
  /* smooth unevenness of the ground, 0 to 1 */
  const waves = Array.from({ length: 9 }, (_, i) => { const a = R() * TAU, k = TAU / (i < 3 ? 210 : i < 6 ? 95 : 44); return [Math.cos(a) * k, Math.sin(a) * k, R() * TAU, i < 3 ? 1 : i < 6 ? .8 : .55]; });
  const rough = (x, y) => { let v = 0; for (const [a, b, c, w] of waves) v += Math.sin(a * x + b * y + c) * w; return Math.max(0, Math.min(1, .5 + v / 5)); };
  // ---- the river
  const RW = 12; let river = null; if (T.river) { const [a, b] = T.river, off = 26 + R() * 14, m = (a + b) / 2 + (dAng((a + b) / 2, a) > Math.PI / 2 ? 0 : Math.PI);
    const pts = []; const A = [Math.cos(a) * FAR * 1.5, Math.sin(a) * FAR * 1.5], B = [Math.cos(b) * FAR * 1.5, Math.sin(b) * FAR * 1.5], C = [Math.cos(m) * off, Math.sin(m) * off], ph = R() * TAU, amp = RAD * .13;
    for (let i = 0; i <= 80; i++) { const t = i / 80, u = 1 - t, q = [u * u * A[0] + 2 * u * t * (2 * C[0] - (A[0] + B[0]) / 2) + t * t * B[0], u * u * A[1] + 2 * u * t * (2 * C[1] - (A[1] + B[1]) / 2) + t * t * B[1]];
      const w = Math.sin(t * 17 + ph) * amp * Math.min(1, Math.abs(t - .5) * 5), nx = -(B[1] - A[1]), ny = B[0] - A[0], l = hyp(nx, ny) || 1; pts.push([q[0] + nx / l * w, q[1] + ny / l * w]); }
    river = even(soften(pts, 4), 4); }
  // ---- the walking grid
  const N = Math.ceil(FAR * 2 / CELL), O = -N * CELL / 2, at = i => [O + (i % N + .5) * CELL, O + ((i / N | 0) + .5) * CELL];
  const idx = q => { const x = Math.floor((q[0] - O) / CELL), y = Math.floor((q[1] - O) / CELL); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x; };
  const cost = new Float32Array(N * N), wet = new Uint8Array(N * N), used = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) { const [x, y] = at(i); cost[i] = 1 + 5 * rough(x, y) ** 2 + R() * .5; }
  if (river) for (const p of river) for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const i = idx([p[0] + dx * CELL, p[1] + dy * CELL]); if (i < 0) continue; const d = dist(at(i), p); if (d < RW / 2 + 2) wet[i] = 1; else if (d < RW / 2 + 7 && !wet[i]) cost[i] = Math.max(cost[i], 3); }
  const bridges = [];         /* where a path first crosses, a bridge stands; others then use it */
  const hug = new Uint8Array(N * N); /* ground right beside a path: step onto the path, do not tread a second one */
  let own = false;           /* a road from another town keeps its own line until it reaches the houses */
  const step = (i, soft) => { let c = cost[i]; if (used[i] && !(own && hyp(...at(i)) > RAD * .8)) c = used[i] === 2 ? .3 : .45; else if (used[i]) c += 4; else if (hug[i]) c += 5; if (wet[i]) c = used[i] ? .6 : 46; if (soft && soft[i]) c += 7; return c; };
  function walk(from, goal, soft) { const D = new Float32Array(N * N).fill(1e9), pr = new Int32Array(N * N).fill(-1), H = []; const push = (d, i) => { let k = H.length; H.push([d, i]); while (k) { const p = (k - 1) >> 1; if (H[p][0] <= H[k][0]) break; [H[p], H[k]] = [H[k], H[p]]; k = p; } };
    const pop = () => { const t = H[0], e = H.pop(); if (H.length) { H[0] = e; let k = 0; for (;;) { let m = k; const l = 2 * k + 1; if (l < H.length && H[l][0] < H[m][0]) m = l; if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1; if (m === k) break; [H[m], H[k]] = [H[k], H[m]]; k = m; } } return t; };
    D[from] = 0; push(0, from); while (H.length) { const [d, i] = pop(); if (d > D[i]) continue; if (goal(i, d)) { const o = [i]; let j = i; while (pr[j] >= 0) o.push(j = pr[j]); return o.reverse(); }
      const x = i % N, y = i / N | 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { if (!dx && !dy) continue; const a = x + dx, b = y + dy; if (a < 0 || b < 0 || a >= N || b >= N) continue; const j = b * N + a, e = d + step(j, soft) * (dx && dy ? 1.414 : 1); if (e < D[j]) { D[j] = e; pr[j] = i; push(e, j); } } } return null; }
  // ---- 1 paths
  const streets = []; const lay = (cells, kind) => { if (!cells || cells.length < 2) return null; const keep = []; let run = []; const flush = () => { if (run.length > 1) keep.push(run); run = []; };
    for (let k = 0; k < cells.length; k++) { const i = cells[k], old = used[i]; if (!old) { if (!run.length && k) run.push(cells[k - 1]); run.push(i); } else { if (run.length) { run.push(i); flush(); } } } flush();
    for (const i of cells) if (used[i] !== 2) used[i] = kind === 'main' ? 2 : Math.max(used[i], 1); for (const i of cells) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + b * N + a >= 0) hug[i + b * N + a] = 1;
    for (const r of keep) { const line = even(soften(r.map(at), 5), 3); if (line.length < 2) continue; streets.push({ kind, line, w: kind === 'main' ? 3.1 : kind === 'way' ? 2.3 : 1.5 }); if (river) { let a = null; for (const i of r) if (wet[i]) { a = a || []; a.push(at(i)); } else if (a) { bridges.push(a[a.length >> 1]); a = null; } } } return cells; };
  const heart = idx([0, 0]), edge = a => idx([Math.cos(a) * FAR * .97, Math.sin(a) * FAR * .97]);
  const ends = [...T.roads.map(a => [a, 'main'])]; for (const t of T.tracks) if (ends.every(e => dAng(e[0], t) > .5)) ends.push([t, 'way']); if (!ends.length) ends.push([R() * TAU, 'main']);
  let home = heart; if (wet[home]) home = walk(heart, i => !wet[i] && !cost[i] === false && dist(at(i), [0, 0]) > 14).pop();
  own = true; const inbound = ends.map(([a, k]) => ({ a, kind: k, cells: lay(walk(edge(a), i => i === home), k) })); own = false;
  /* wells, mills, the shrine rise, fields and neighbours: each is somewhere people walked to for centuries */
  const spots = []; for (let k = 0; k < 5 + RAD / 28; k++) { const a = R() * TAU, r = RAD * (.35 + R() * .75), q = idx([Math.cos(a) * r, Math.sin(a) * r]); if (q >= 0 && !wet[q]) spots.push(q); }
  spots.forEach((q, k) => lay(walk(q, i => i === (k % 3 === 2 ? spots[k - 1] : home)), 'way'));
  for (const q of spots.filter(() => R() < .45)) { const [x, y] = at(q), a = Math.atan2(y, x) + (R() - .5) * .5; const e = edge(a); if (e >= 0) lay(walk(q, i => i === e), 'way'); }
  /* a big old town outgrew an earlier wall: its line lives on as a ring street */
  const old = want > 420 ? Array.from({ length: 40 }, (_, k) => { const a = k / 40 * TAU, r = RAD * (.47 + .07 * Math.sin(2 * a + waves[0][2]) + .04 * Math.sin(3 * a + waves[1][2])); return [Math.cos(a) * r, Math.sin(a) * r]; }) : null;
  if (old) for (let k = 0; k < 40; k += 4) { const a = idx(old[k]), b = idx(old[(k + 4) % 40]); if (wet[a] || wet[b]) continue; const near = new Uint8Array(N * N); lay(walk(a, i => i === b, near), 'way'); }
  /* the great landmark holds the widest free ground near the heart; lanes go round it */
  const isLamp = x => x.kind === 'memorial' || (x.kind === 'landmark' && /lamp/i.test(x.name)), great = L.find(x => x.kind === 'landmark' && !isLamp(x)); let greatAt = null; const kept = new Uint8Array(N * N);
  if (great) { let bv = -1; const c = at(home); for (let i = 0; i < N * N; i++) { const p = at(i), d = dist(p, c); if (d < 26 || d > 34 + RAD * .32 || wet[i]) continue; let clear = 26; for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) { const j = i + dy * N + dx; if (used[j] || wet[j]) clear = Math.min(clear, hyp(dx, dy) * CELL); }
      const v = clear - d * .08; if (v > bv) { bv = v; greatAt = p; } } if (greatAt) for (let i = 0; i < N * N; i++) if (dist(at(i), greatAt) < 19) { kept[i] = 1; cost[i] += 40; } }
  // ---- 3 lanes into whatever is still far from a path
  const zone = i => { const [x, y] = at(i), a = Math.atan2(y, x); return hyp(x, y) < RAD * (.92 + .1 * Math.sin(2 * a + waves[2][2]) + .07 * Math.sin(3 * a + waves[3][2])); };
  for (let round = 0; round < 420; round++) { const d = new Float32Array(N * N).fill(1e9), Q = []; for (let i = 0; i < N * N; i++) if (used[i] || wet[i] || kept[i]) { d[i] = wet[i] && !used[i] ? 3 : 0; Q.push(i); }
    for (let h = 0; h < Q.length; h++) { const i = Q[h], x = i % N; for (const j of [i - 1, i + 1, i - N, i + N]) if (j >= 0 && j < N * N && Math.abs(j % N - x) < 2 && d[j] > d[i] + 1) { d[j] = d[i] + 1; Q.push(j); } }
    let best = -1, bv = 0; for (let i = 0; i < N * N; i++) if (d[i] < 1e8 && zone(i)) { const [x, y] = at(i), lim = LANE_GAP / CELL * (.92 + .75 * (hyp(x, y) / RAD) ** 1.5), v = d[i] / lim * (1 + .25 * rough(x * 3, y * 3)); if (v > 1 && v > bv) { bv = v; best = i; } } if (best < 0) break;
    const a = walk(best, i => used[i]); if (!a) { cost[best] = 1; used[best] = 1; continue; } const soft = new Uint8Array(N * N), end = at(a[a.length - 1]); for (let i = 0; i < N * N; i++) if (dist(at(i), end) < 34) soft[i] = 1; for (const i of a) soft[i] = 1;
    const b = R() < .8 ? walk(best, i => used[i] && !soft[i], soft) : null; lay(b ? [...a].reverse().concat(b.slice(1)) : a, 'lane'); }
  // ---- 2 the market: the busiest stretch of street by the heart swells to a wedge
  const c0 = at(home), M = []; const longest = streets.filter(q => q.kind === 'main').sort((a, b) => Math.min(...a.line.map(p => dist(p, c0))) - Math.min(...b.line.map(p => dist(p, c0))) || b.line.length - a.line.length)[0] || streets[0];
  const near = longest.line.map((p, i) => [dist(p, c0), i]).sort((a, b) => a[0] - b[0])[0][1], ML = 34 + Math.sqrt(want) * 1.25, wide = 6 + Math.sqrt(want) * .42, dir = near > longest.line.length / 2 ? -1 : 1;
  for (let k = -3; k * 3 < ML; k++) { const p = longest.line[near + k * dir]; if (!p) continue; const t = Math.max(0, k * 3) / ML; M.push([p[0], p[1], wide * (1 - t) ** .8 + 2.5]); }
  // ---- what stands where, one metre at a time
  const S = Math.ceil(FAR * 2), so = -S / 2, G = new Uint8Array(S * S), gi = (x, y) => { const a = Math.floor(x - so), b = Math.floor(y - so); return a < 0 || b < 0 || a >= S || b >= S ? -1 : b * S + a; };
  const disc = (x, y, r, v) => { for (let dy = -Math.ceil(r); dy <= r; dy++) for (let dx = -Math.ceil(r); dx <= r; dx++) if (dx * dx + dy * dy <= r * r) { const i = gi(x + dx, y + dy); if (i >= 0) G[i] = v; } };
  for (const q of streets) for (const p of q.line) disc(p[0], p[1], q.w, 1); for (const m of M) disc(m[0], m[1], m[2], 1); if (river) for (const p of river) disc(p[0], p[1], RW / 2 + 2.5, 1);
  const fits = (q, v) => { const xs = q.map(p => p[0]), ys = q.map(p => p[1]), hit = []; for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++) for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) { let ok = true;
      for (let i = 0; i < q.length && ok; i++) { const a = q[i], b = q[(i + 1) % q.length]; if ((b[0] - a[0]) * (y + .5 - a[1]) - (b[1] - a[1]) * (x + .5 - a[0]) < 0) ok = false; } if (!ok) continue; const i = gi(x + .5, y + .5); if (i < 0 || G[i]) return false; hit.push(i); } for (const i of hit) G[i] = v; return hit.length > 0; };
  /* a building on a street: p = its place on the street's edge, a = the way it faces, w = front, d = depth */
  const shape = (p, a, w, d, skew) => { const ux = -Math.sin(a), uy = Math.cos(a), nx = Math.cos(a), ny = Math.sin(a), f = (u, n) => [p[0] + ux * u + nx * n, p[1] + uy * u + ny * n];
    const q = [f(-w / 2, 0), f(-w / 2 + skew, d), f(w / 2 + skew * .6, d * (1 - skew * .04)), f(w / 2, 0)]; let z = 0; for (let i = 0; i < 4; i++) { const b = q[(i + 1) % 4]; z += q[i][0] * b[1] - b[0] * q[i][1]; } return z < 0 ? q.reverse() : q; };
  const mid = q => [q.reduce((n, p) => n + p[0], 0) / q.length, q.reduce((n, p) => n + p[1], 0) / q.length];
  // ---- every place along a street where a front could stand, nearest the market first
  const fronts = []; for (const q of streets) for (let i = 1; i < q.line.length - 1; i++) { const p = q.line[i], a = q.line[i - 1], b = q.line[i + 1], t = Math.atan2(b[1] - a[1], b[0] - a[0]); for (const sd of [1, -1]) fronts.push({ p, t, sd, q, i, d: dist(p, c0) }); }
  const edgeOf = f => { const a = f.t + f.sd * Math.PI / 2; for (let r = f.q.w; r < 26; r += .5) { const x = f.p[0] + Math.cos(a) * r, y = f.p[1] + Math.sin(a) * r, i = gi(x, y); if (i < 0) return null; if (!G[i]) return { at: [x + Math.cos(a) * .35, y + Math.sin(a) * .35], a }; if (G[i] === 2) return null; } return null; };
  const out = [], specials = []; const lm = L.filter(x => x.kind === 'landmark'), square = L.filter(x => x.kind === 'memorial' || (x.kind === 'landmark' && /lamp/i.test(x.name)));
  const far = M.length ? M[M.length - 1] : c0; const add = (x, spot, w, d, more) => specials.push({ ...x, spot, w, d, ...more });
  if (greatAt) add(great, greatAt, 22, 24, { yard: 4 });
  let turn = R() * TAU; const about = r => { turn += 2.4 + (R() - .5); return [c0[0] + Math.cos(turn) * r, c0[1] + Math.sin(turn) * r]; }; const mr = i => M.length ? M[Math.min(M.length - 1, i)] : c0;
  for (const x of L) { const n = x.name || ''; if (x === great || square.includes(x) || ['bridge', 'walls', 'settlement', 'road', 'cisterns', 'quarter', 'work', 'orchard', 'market'].includes(x.kind)) continue;
    if (x.kind === 'hall' && /^a hall/.test(n)) add({ ...x, name: 'the town hall' }, mr(2), 19, 16, {}); else if (x.kind === 'shrine') add(x, about(38), 15, 19, { yard: 4 }); else if (x.kind === 'granary') add(x, about(RAD * .6), 20, 12, {});
    else if (x.kind === 'building') add(x, about(RAD * .8), 26, 26, { open: 1 }); else add(x, about(x.kind === 'landmark' ? 50 : 62), 16, 15, {}); }
  const gateway = k => { const e = inbound[k % inbound.length], line = e && e.cells ? e.cells.map(at) : [c0]; return line.find(p => dist(p, c0) < RAD * .62) || c0; };
  add({ kind: 'inn', name: 'the inn', plain: 1 }, mr(M.length - 2), 15, 17, {}); if (want > 500) add({ kind: 'inn', name: 'a second inn', plain: 1 }, gateway(1), 15, 17, {});
  for (let k = 0; k < Math.max(want > 150 ? 1 : 0, Math.min(3, (T.crafts || {}).smith || 0)); k++) add({ kind: 'smithy', name: 'a smithy', plain: 1 }, gateway(k + 2), 11, 11, {});
  const fams = Object.entries(T.families).filter(f => f[0] !== '?').sort((a, b) => b[1].length - a[1].length); fams.forEach(([h, who], k) => add({ kind: 'family', name: h, who, lord: who.some(w => /\(lord\)/.test(w)) }, about(34 + k * 13), 15, 16, {}));
  let rank = 1; for (const x of specials) { const F = fronts.filter(f => dist(f.p, x.spot) < 130).sort((a, b) => dist(a.p, x.spot) - dist(b.p, x.spot)); for (const f of F) { const e = edgeOf(f); if (!e) continue; const y = x.yard || 0, big = shape(e.at, e.a, x.w + 2 * y, x.d + 2 * y, 0); if (!fits(big, 2)) continue;
      const p = [e.at[0] + Math.cos(e.a) * y, e.at[1] + Math.sin(e.a) * y], q = shape(p, e.a, x.w, x.d, (R() - .5) * 1.5); const { spot, w, d, history, yard, ...rest } = x; out.push({ ...rest, rank: rank++, lot: big, shape: q, at: mid(q), face: e.a }); break; } }
  // ---- 4 homes. Quarters lean to one people, since kin build beside kin
  const folk = Object.entries(T.mix).sort((a, b) => b[1] - a[1]), seat = folk.slice(1).map(([p, n]) => { const a = R() * TAU, r = RAD * (.35 + R() * .3); return { p, at: [Math.cos(a) * r, Math.sin(a) * r], reach: RAD * Math.sqrt(n) * 1.02 }; });
  const whose = p => { for (const z of seat) if (dist(p, z.at) < z.reach * (.75 + .5 * rough(p[0] * 2, p[1] * 2))) return z.p; return folk[0][0]; };
  let homes = 0; const front = f => { const core = Math.max(0, 1 - f.d / RAD * 1.25); return (whose(f.p) === 'Roduro' ? 6.2 : 5.4) + R() * 2.6 + core * 2.4; };
  const put = (f, e, back, w) => { const r = f.d / RAD, core = Math.max(0, 1 - r * 1.25), who = whose(f.p), d = 8 + R() * 4 + core * 4.5; const q = shape(e.at, e.a + (R() - .5) * .05, w, d, (R() - .5) * 1.1); if (!fits(q, 2)) return w > 5.4 ? put(f, e, back, w * .74) : 0; out.push({ kind: 'home', people: who, lot: q, shape: q, at: mid(q), face: e.a, r, back, rank: 0 }); homes++; return w; };
  const age = f => f.d * (f.q.kind === 'main' ? .72 : f.q.kind === 'way' ? .9 : 1.05) + rough(f.p[0], f.p[1]) * RAD * .22; for (const f of fronts) f.age = age(f); fronts.sort((a, b) => a.age - b.age);
  for (const f of fronts) { if (homes >= want) break; const r = f.age / RAD; if (R() < Math.max(0, r - .62) * 1.1) continue; const e = edgeOf(f); if (!e) continue; const w = put(f, e, 0, front(f)); if (!w) continue;
    /* neighbours follow along the same street, wall to wall */ let g = f, room = w / 2; for (let k = 0; k < 7 && homes < want; k++) { const n = { ...g, i: g.i + 1 }; let i = g.i, run = 0; let nw = front(g); const need = room + nw / 2 + (R() < .12 + r * .25 ? 1.5 + R() * 3 : .1); while (i < f.q.line.length - 2 && run + 1.5 < need) { run += dist(f.q.line[i], f.q.line[i + 1]); i++; } if (i >= f.q.line.length - 2) break; const a = f.q.line[i - 1], b = f.q.line[i + 1]; n.i = i; n.p = f.q.line[i]; n.t = Math.atan2(b[1] - a[1], b[0] - a[0]); n.d = dist(n.p, c0); const e2 = edgeOf(n); if (!e2) break; const w2 = put(n, e2, 0, Math.min(nw, Math.max(4.4, (run - room) * 2))); if (!w2) break; room = w2 / 2; g = n; } }
  /* the backs fill up in the old middle */
  for (const h of out.filter(o => o.kind === 'home' && o.r < .95)) { if (homes >= want * 1.06 || R() > 1.05 - h.r * .8) continue; const n = [Math.cos(h.face), Math.sin(h.face)], p = [h.at[0] + n[0] * 7.5, h.at[1] + n[1] * 7.5], w = 4.5 + R() * 3, q = shape(p, h.face + (R() - .5) * .3, w, 5 + R() * 3, 0); if (fits(q, 2)) { out.push({ kind: 'home', people: h.people, lot: q, shape: q, at: mid(q), face: h.face, r: h.r, back: 1 }); homes++; } }
  out.filter(o => !o.rank).sort((a, b) => (a.back || 0) - (b.back || 0) || a.r - b.r).forEach(o => { o.rank = rank++; delete o.r; });
  // ---- 5 the wall, round what stood there when it was built
  let wall = null, gates = [], towers = []; { const K = 72, rad = new Float32Array(K), sec = Array.from({ length: K }, () => []); const inner = out.map(o => hyp(...o.at)).sort((a, b) => a - b), cut = inner[Math.floor(inner.length * .9)] || RAD; for (const o of out) for (const p of o.shape) { const r = hyp(...p), k = Math.floor((Math.atan2(p[1], p[0]) / TAU + 1) % 1 * K); if (r < cut * 1.04) sec[k].push(r); } sec.forEach((q, k) => { q.sort((a, b) => a - b); rad[k] = q[Math.floor(q.length * .9)] || 0; });
    let v = [...rad].map((r, i) => Math.max(r, rad[(i + 1) % K], rad[(i + K - 1) % K], cut * .55)); for (let n = 0; n < 4; n++) v = v.map((r, i) => (v[(i + K - 1) % K] + 2 * r + v[(i + 1) % K]) / 4); wall = v.map((r, i) => { const a = (i + .5) / K * TAU; return [Math.cos(a) * (r + 6), Math.sin(a) * (r + 6)]; }); }
  const out1 = (p) => { const a = (Math.atan2(p[1], p[0]) / TAU + 1) % 1 * 72 - .5, i = (Math.floor(a) + 72) % 72, t = a - Math.floor(a); return hyp(...p) > hyp(...wall[i]) * (1 - t) + hyp(...wall[(i + 1) % 72]) * t; };
  for (const e of inbound) { if (!e.cells) continue; const line = even(soften(e.cells.map(at), 5), 2); let k = line.length - 1; while (k > 0 && !out1(line[k])) k--; const p = line[k], b = line[Math.max(0, k - 2)]; if (gates.every(g => dist(g.at, p) > 26)) gates.push({ at: p, a: Math.atan2(b[1] - p[1], b[0] - p[0]), big: e.kind === 'main' }); }
  const posterns = []; for (const q of streets) if (q.kind === 'way') for (let i = 1; i < q.line.length; i++) if (out1(q.line[i]) !== out1(q.line[i - 1]) && [...gates, ...posterns].every(g => dist(g.at, q.line[i]) > 40)) posterns.push({ at: q.line[i], a: Math.atan2(q.line[i][1] - q.line[i - 1][1], q.line[i][0] - q.line[i - 1][0]) });
  const ringLine = even([...wall, wall[0]], 1); for (let i = 0, last = -99; i < ringLine.length; i++) if (i - last > 34 + R() * 16) { const p = ringLine[i]; if (gates.some(g => dist(g.at, p) < 13) || (river && river.some(z => dist(z, p) < 13))) continue; towers.push(p); last = i; }
  if (T.walls) for (let i = out.length - 1; i >= 0; i--) if (out[i].shape.some(p => { const a = (Math.atan2(p[1], p[0]) / TAU + 1) % 1 * 72 | 0; return Math.abs(hyp(...p) - hyp(...wall[a])) < 5; })) { if (out[i].kind === 'home') homes--; out.splice(i, 1); }
  // ---- fields: bundles of long strips, each bundle lying its own way
  const crops = Object.entries(T.crops || {}).filter(x => x[1] > .02).sort((a, b) => b[1] - a[1]), fields = [], wild = /forest|bog/.test(T.hab[0]);
  for (let k = 0; k < (wild ? 420 : 7000); k++) { const a = R() * TAU, r = RAD * .8 + Math.sqrt(R()) * FAR * 1.1, x = Math.cos(a) * r, y = Math.sin(a) * r, t = rough(x * .4, y * .4) * 2.6 + (R() < .3 ? Math.PI / 2 : 0) + waves[4][2], n = 3 + (R() * 6 | 0), w = 6 + R() * 4, l = (k < 900 ? 55 : 26) + R() * 45; const q = shape([x, y], t, n * w, l, (R() - .5) * 14); if (!q.every(p => out1(p) && gi(...p) >= 0) || !fits(q, 3)) continue;
    let z = R(), crop = 'grass'; if (R() < .85) for (const [c, v] of crops) { if ((z -= v) < 0) { crop = c; break; } } fields.push({ shape: q, a: t, strips: n, w, crop }); }
  return { name: T.name, people: T.people, size: T.size, radius: RAD, far: FAR, river, riverWidth: RW, walls: T.walls, wall, gates, posterns, towers, streets, market: M, stalls: L.some(x => x.kind === 'market'), onSquare: square.map(x => ({ kind: x.kind, name: x.name })), heart: c0, bridges: bridges.filter((b, i) => bridges.findIndex(c => dist(b, c) < 16) === i), buildings: out, fields, homes };
}
module.exports = { plan };
