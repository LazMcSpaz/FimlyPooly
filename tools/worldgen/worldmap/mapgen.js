// Island map generator: a coarse, seeded map of an island about 200 miles across.
// Each cell is CELL_MI miles. Code-only, deterministic. Produces terrain, rivers, biomes
// and the per-cell scores the place-placer needs (see claude/worldgen-requirements.md).
const MapGen = (() => {
  let N = 128, CELL_MI = 1.75, K = 1; /* 224-mile square; the island fills ~200 miles of it. N=256 gives 0.875-mile cells for the canon map */
  let SNOW = 0.8, MOUNT = 0.5, HILL = 0.22; /* reset per map from height percentiles */

  function rng(seed) { let a = seed >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  // value noise on a hashed lattice, smoothly interpolated, summed over octaves
  function noise2(seed) {
    const h = (x, y) => { let n = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 982451653); n = Math.imul(n ^ n >>> 13, 1274126177);
      return ((n ^ n >>> 16) >>> 0) / 4294967296; };
    const s = t => t * t * (3 - 2 * t);
    const v = (x, y) => { const xi = Math.floor(x), yi = Math.floor(y), xf = s(x - xi), yf = s(y - yi); const a = h(xi, yi), b = h(xi + 1, yi), c = h(xi, yi + 1), d = h(xi + 1, yi + 1);
      return a + (b - a) * xf + (c - a) * yf + (a - b - c + d) * xf * yf; };
    return (x, y, oct = 5, f = 1) => { let t = 0, amp = 1, norm = 0; for (let o = 0; o < oct; o++) { t += amp * v(x * f, y * f); norm += amp; amp *= .5; f *= 2; } return t / norm; };
  }
  const idx = (x, y) => y * N + x;
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]];

  function build(seed, pre, opts = {}) {
    if (opts.N) { N = opts.N; CELL_MI = 224 / N; K = N / 128; }
    const R = rng(seed * 7919 + 17), nz = noise2(seed), nz2 = noise2(seed + 101), nz3 = noise2(seed + 202);
    const elev = new Float32Array(N * N);
    let massifs = [], side = 1;
    if (pre) { elev.set(pre.elev); massifs = pre.massifs; side = pre.side; } else {
    // island outline: a main body plus 1-2 lobes (peninsulas), with domain-warped coasts for headlands and inlets
    const rot = R() * Math.PI, cs = Math.cos(rot), sn = Math.sin(rot);
    const lobes = [{ u: 0, v: 0, ax: 0.5 + R() * 0.04, ay: 0.33 + R() * 0.05 }];
    const nl = 1 + Math.floor(R() * 2); for (let i = 0; i < nl; i++) { const a = R() * Math.PI * 2;
      lobes.push({ u: Math.cos(a) * 0.31, v: Math.sin(a) * 0.23, ax: 0.14 + R() * 0.08, ay: 0.09 + R() * 0.06 }); }
    const toWorld = ([u, v]) => [0.5 + u * cs - v * sn, 0.5 + u * sn + v * cs];
    // mountains: 2-4 separate massifs, each a short bent ridge; ridged noise inside them cuts spurs and glens
    const nm = 2 + Math.floor(R() * 3);
    for (let i = 0; i < nm; i++) { const L = lobes[i === 0 ? 0 : Math.floor(R() * lobes.length)];
      const cu = L.u + (R() - .5) * L.ax * 1.3, cv = L.v + (R() - .5) * L.ay * 1.3, ang = R() * Math.PI, len = 0.06 + R() * 0.12, bend = (R() - .5) * 0.06;
      const pts = [-1, 0, 1].map(t => toWorld([cu + Math.cos(ang) * len * t - Math.sin(ang) * bend * (1 - t * t), cv + Math.sin(ang) * len * t + Math.cos(ang) * bend * (1 - t * t)]));
      massifs.push({ pts, w: 0.045 + R() * 0.035, h: (i === 0 ? 0.75 : 0.45 + R() * 0.3) }); }
    const segDist = (sp, px, py) => { let best = 9; for (let i = 0; i < sp.length - 1; i++) { const [x1, y1] = sp[i], [x2, y2] = sp[i + 1];
      const dx = x2 - x1, dy = y2 - y1, L = dx * dx + dy * dy || 1e-9; const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / L));
      best = Math.min(best, Math.hypot(px - x1 - t * dx, py - y1 - t * dy)); } return best; };
    side = R() < .5 ? -1 : 1; /* which side the wet wind comes from */
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let px = x / N, py = y / N;
      // domain warp: bend space itself, so the coast gets headlands and long inlets rather than a wobbly ellipse
      const wx = (nz(px * 3, py * 3, 4) - .5) * .16 + (nz3(px * 11, py * 11, 3) - .5) * .06, wy = (nz2(px * 3 + 9, py * 3, 4) - .5) * .16 + (nz3(px * 11 + 5, py * 11, 3) - .5) * .06;
      const qx = px + wx - .5, qy = py + wy - .5, u = qx * cs + qy * sn, v = -qx * sn + qy * cs;
      let r = 9; for (const L of lobes) r = Math.min(r, Math.sqrt(((u - L.u) / L.ax) ** 2 + ((v - L.v) / L.ay) ** 2));
      let e = (1 - r) * 0.45 + (nz(px * 4, py * 4, 6) - .5) * 0.35 + (nz2(px * 40, py * 40, 3) - .5) * 0.025;
      for (const M of massifs) { const d = segDist(M.pts, px, py); if (d < M.w * 3) { const rid = 1 - Math.abs(nz2(px * 9 + M.h * 7, py * 9, 4) * 2 - 1);
        e += Math.exp(-((d / M.w) ** 2)) * M.h * (0.35 + 0.65 * rid) * (r < 1.05 ? 1 : 0.2); } }
      // broken high moor: ridged noise adds rough ground on already-high land
      const rid = 1 - Math.abs(nz3(px * 7, py * 7, 4) * 2 - 1);
      e += Math.max(0, rid - .7) * 0.5 * (e > 0.12 ? 1 : 0);
      // peaks: high ground is broken into separate summits rather than one smooth dome
      if (e > 0.45) e += (nz(px * 18, py * 18, 3) - .5) * 0.22 * Math.min(1, (e - .45) * 4);
      // a ragged rocky coast: strong fine noise only near the waterline (headlands, coves, skerries)
      const ce = e - 0.1, cm = Math.exp(-((ce / 0.14) ** 2));
      e += (nz3(px * 26, py * 26, 3) - .5) * 0.16 * cm + (nz2(px * 55, py * 55, 2) - .5) * 0.06 * cm;
      elev[idx(x, y)] = e - 0.1;
    }
    // edges are always sea
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const m = Math.min(x, y, N - 1 - x, N - 1 - y);
      if (m < 6 * K) elev[idx(x, y)] = Math.min(elev[idx(x, y)], -0.1 - (6 * K - m) * .02 / K); }
    // islets and skerries: a few small bumps a few miles offshore
    { const nCl = 3 + Math.floor(R() * 3); let made = 0, tries = 0; const r6 = Math.round(6 * K);
      while (made < nCl && tries++ < 6000) { const x = 2 * r6 + Math.floor(R() * (N - 4 * r6)), y = 2 * r6 + Math.floor(R() * (N - 4 * r6)), c = idx(x, y); if (elev[c] > -0.02) continue;
      let near = 99, high = 0; for (let b = -r6; b <= r6; b++) for (let a = -r6; a <= r6; a++) { const e = elev[idx(x + a, y + b)]; if (e > 0) { near = Math.min(near, Math.hypot(a, b));
      high = Math.max(high, e); } } if (near < 2.5 * K || near > 6 * K || high < 0.25) continue;
        const rocks = 2 + Math.floor(R() * 4); for (let i = 0; i < rocks;
          i++) { const cx = x + Math.round((R() - .5) * 6 * K), cy = y + Math.round((R() - .5) * 6 * K), r = (0.6 + R() * 1.4) * K; for (let b = -3 * K; b <= 3 * K; b++) for (let a = -3 * K;
          a <= 3 * K; a++) if (Math.hypot(a, b) <= r) { const q = idx(cx + a, cy + b); if (q >= 0 && q < N * N) elev[q] = Math.max(elev[q], 0.04 + R() * .05); } } made++; } }
    }
    // keep only the largest landmass as "the island"; small ones become islets
    const land = c => elev[c] > 0, comp = new Int32Array(N * N).fill(-1), sizes = [];
    for (let c = 0; c < N * N; c++) if (land(c) && comp[c] < 0) { const id = sizes.length; let n = 0; const st = [c]; comp[c] = id; while (st.length) { const k = st.pop(); n++;
      const x = k % N, y = (k / N) | 0; for (const [a, b] of NB.slice(0, 4)) { const q = idx(x + a, y + b);
      if (x + a >= 0 && x + a < N && y + b >= 0 && y + b < N && land(q) && comp[q] < 0) { comp[q] = id; st.push(q); } } } sizes.push(n); }
    const main = sizes.indexOf(Math.max(...sizes));
    const islet = new Uint8Array(N * N);
    for (let c = 0; c < N * N; c++) if (land(c) && comp[c] !== main) { if (sizes[comp[c]] <= 25 * K * K) islet[c] = 1; else elev[c] = -0.02; }
    // normalise land heights to 0..1
    let mx = 0; for (let c = 0; c < N * N; c++) if (elev[c] > mx && !islet[c]) mx = elev[c];
    for (let c = 0; c < N * N; c++) if (elev[c] > 0) elev[c] = Math.min(1, elev[c] / mx);

    { const hs = []; for (let c = 0; c < N * N; c++) if (elev[c] > 0 && !islet[c]) hs.push(elev[c]); hs.sort((a, b) => a - b); const pct = p => hs[Math.floor(hs.length * p)];
      SNOW = pct(.988); MOUNT = pct(.86); HILL = pct(.6); } /* snow only on the top few peaks */
    // ---- water: fill pits (priority flood) so every drop reaches the sea; then flow ----
    // water is routed over the height plus a faint ripple of fine noise: real slopes are never perfect planes, and without it
    // rivers on an even slope run in ruler-straight lines (the D8 grid only allows 8 directions)
    const route = Float32Array.from(elev); for (let c = 0; c < N * N; c++) if (elev[c] > 0) {
      const x = c % N, y = (c / N) | 0, g = x > 0 && y > 0 && x < N - 1 && y < N - 1 ? Math.hypot(elev[c + 1] - elev[c - 1], elev[c + N] - elev[c - N]) * K : 0;
      // on steep flanks a stronger, broader ripple carves gullies, so mountain streams wind down ravines instead of running straight off the peak
      route[c] += (nz((c % N) / N * 45, ((c / N) | 0) / N * 45, 3) - .5) * 0.018 + (nz2((c % N) / N * 110, ((c / N) | 0) / N * 110, 2) - .5) * 0.008 + (nz3((c % N) / N * 28,
        ((c / N) | 0) / N * 28, 3) - .5) * 0.14 * Math.min(1, g * 12); }
    const filled = Float32Array.from(route), done = new Uint8Array(N * N), heap = [];
    const push = (c, e) => { heap.push([e, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
      } } return top; };
    for (let c = 0; c < N * N; c++) if (elev[c] <= 0 || islet[c]) { done[c] = 1; push(c, route[c]); }
    const down = new Int32Array(N * N).fill(-1);
    while (heap.length) { const [e, c] = pop(); const x = c % N, y = (c / N) | 0; for (const [a, b] of NB) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
      const q = idx(X, Y); if (done[q]) continue; done[q] = 1; filled[q] = Math.max(route[q], e + 1e-5); down[q] = c; push(q, filled[q]); } }
    { const hsh = c => { let n = Math.imul(c, 2654435761) ^ Math.imul(seed, 40503); n = Math.imul(n ^ n >>> 15, 2246822519); return ((n ^ n >>> 13) >>> 0) / 4294967296; };
      for (let c = 0; c < N * N; c++) { if (elev[c] <= 0 || islet[c] || down[c] < 0) continue; const x = c % N, y = (c / N) | 0; let tot = 0; const cand = [];
        for (const [a, b] of NB) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const q = idx(X, Y), drop = filled[c] - filled[q];
          if (drop > 0) { const w = (drop / Math.hypot(a, b)) ** 2; cand.push([q, w]); tot += w; } }
        if (cand.length > 1) { let r = hsh(c) * tot; for (const [q, w] of cand) { r -= w; if (r <= 0) { down[c] = q; break; } } } } }
    const lake = new Uint8Array(N * N); for (let c = 0; c < N * N; c++) if (elev[c] > 0 && filled[c] - route[c] > 0.02) lake[c] = 1;

    // ---- rain: westerly wind (rotated with the island), wetter on the windward side of the spine ----
    const moist = new Float32Array(N * N);
    const wind = side;
    for (let y = 0; y < N; y++) { let carry = 1; const xs = wind > 0 ? [...Array(N).keys()].reverse() : [...Array(N).keys()]; let prev = 0;
      for (const x of xs) { const c = idx(x, y), e = Math.max(0, elev[c]); if (e <= 0) { carry = Math.min(1, carry + .05); } else { const rise = Math.max(0, e - prev);
      const fall = carry * Math.min(.6, rise * 4 + .01); moist[c] = Math.min(1, 0.35 + fall * 6 + carry * .3); carry -= fall; } prev = e; } }
    { const r = Math.round(4 * K); for (const horiz of [true, false]) { const t = Float32Array.from(moist); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const c = idx(x, y);
      if (elev[c] <= 0) continue; let sm = 0, n = 0; for (let i = -r; i <= r; i++) { const X = horiz ? x + i : x, Y = horiz ? y : y + i; if (X < 0 || Y < 0 || X >= N || Y >= N) continue;
      const q = idx(X, Y); if (elev[q] > 0) { sm += t[q]; n++; } } moist[c] = sm / n; } } } /* smooth the rain so the row-by-row wind sweep leaves no streaks */
    for (let c = 0; c < N * N; c++) moist[c] = Math.min(1, Math.max(0, moist[c] * .8 + (nz2((c % N) / N * 5, ((c / N) | 0) / N * 5, 3) - .5) * .5 + .1));
    // flow accumulation, highest cells first
    const order = [...Array(N * N).keys()].filter(c => elev[c] > 0 && !islet[c]).sort((a, b) => filled[b] - filled[a]);
    const flow = new Float32Array(N * N); for (const c of order) flow[c] += 0.2 + moist[c];
    for (const c of order) if (down[c] >= 0) flow[down[c]] += flow[c];
    let fmax = 0; for (const c of order) fmax = Math.max(fmax, flow[c]);
    const RIVER = Math.max(5 * K * K, fmax * 0.006);
    const river = new Uint8Array(N * N); for (const c of order) if (flow[c] >= RIVER) river[c] = 1;

    // ---- slope, roughness, coast ----
    const slope = new Float32Array(N * N), rough = new Float32Array(N * N), distSea = new Float32Array(N * N).fill(1e9);
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const c = idx(x, y); if (elev[c] <= 0) continue; let mn = 9, mxv = -9, s = 0;
      for (const [a, b] of NB) { const e = elev[idx(x + a, y + b)]; mn = Math.min(mn, e); mxv = Math.max(mxv, e); s = Math.max(s, Math.abs(e - elev[c])); } slope[c] = s * K;
      rough[c] = (mxv - mn) * K; } /* per 1.75 miles, whatever the cell size */
    { const q = []; for (let c = 0; c < N * N; c++) if (elev[c] <= 0) { distSea[c] = 0; q.push(c); } for (let i = 0; i < q.length; i++) { const c = q[i], x = c % N, y = (c / N) | 0;
      for (const [a, b] of NB.slice(0, 4)) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; const k = idx(X, Y);
      if (distSea[k] > distSea[c] + 1) { distSea[k] = distSea[c] + 1; q.push(k); } } } }
    const coast = new Uint8Array(N * N), shelter = new Float32Array(N * N);
    const r4 = Math.round(4 * K); for (let y = r4; y < N - r4; y++) for (let x = r4; x < N - r4; x++) { const c = idx(x, y); if (elev[c] <= 0 || islet[c]) continue;
      if (!NB.some(([a, b]) => elev[idx(x + a, y + b)] <= 0 && !islet[idx(x + a, y + b)])) continue; coast[c] = 1; let sea = 0, tot = 0; for (let b = -r4; b <= r4; b++) for (let a = -r4;
      a <= r4; a += K > 1 ? 2 : 1) { if (a * a + b * b > r4 * r4) continue; tot++; if (elev[idx(x + a, y + b)] <= 0) sea++; } shelter[c] = 1 - sea / tot; }

    const r3 = Math.round(3 * K); const nearLow = c => { const x = c % N, y = (c / N) | 0; for (let b = -r3; b <= r3; b++) for (let a = -r3; a <= r3;
      a++) { const k = idx(Math.min(N - 1, Math.max(0, x + a)), Math.min(N - 1, Math.max(0, y + b))); if (lake[k] || (river[k] && slope[k] < .02)) return true; } return false; };
    // ---- biomes ----
    const B = new Array(N * N);
    for (let c = 0; c < N * N; c++) {
      const e = elev[c];
      if (islet[c]) { B[c] = 'islet'; continue; }
      if (e <= 0) { B[c] = distSea[c] === 0 && (() => { const x = c % N, y = (c / N) | 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b;
        if (X >= 0 && Y >= 0 && X < N && Y < N && elev[idx(X, Y)] > 0 && !islet[idx(X, Y)]) return true; } return false; })() ? 'shallows' : 'sea'; continue; }
      if (lake[c]) { B[c] = 'lake'; continue; }
      if (e > SNOW) B[c] = 'snow';
      else if (e > MOUNT) B[c] = 'mountain';
      else if (rough[c] > 0.16 && e > 0.12) B[c] = 'rocky';
      else if (e > HILL) B[c] = moist[c] > .55 && nz3((c % N) / N * 8, ((c / N) | 0) / N * 8, 3) > .42 ? 'forest' : 'hills';
      else if (moist[c] > .52 && slope[c] < .045 && e < .16 && (nearLow(c))) B[c] = 'bog';
      else if (moist[c] > .45 && nz3((c % N) / N * 8, ((c / N) | 0) / N * 8, 3) + (nz2((c % N) / N * 30, ((c / N) | 0) / N * 30, 2) - .5) * .25 > .47) B[c] = 'forest';
      else B[c] = (e < HILL * .55 || nearLow(c) || (river[c])) ? 'plains' : 'hills';
    }
    for (let c = 0; c < N * N; c++) if (B[c] === 'snow') { const x = c % N, y = (c / N) | 0; let n = 0; for (const [a, b] of NB) if (B[idx(x + a, y + b)] === 'snow') n++;
      if (n < 2) B[c] = 'mountain'; }
    { const seen = new Uint8Array(N * N); for (let c = 0; c < N * N; c++) if (B[c] === 'snow' && !seen[c]) { const comp = [c]; seen[c] = 1; for (let i = 0; i < comp.length;
      i++) { const k = comp[i], x = k % N, y = (k / N) | 0; for (const [a, b] of NB) { const q = idx(x + a, y + b); if (!seen[q] && B[q] === 'snow') { seen[q] = 1; comp.push(q);
      } } } if (comp.length < 6 * K * K) for (const k of comp) B[k] = 'mountain'; } } /* no lone snow flecks */
    // ---- the Overgrowth: a living mass grown from a wild inland point, away from the best farmland ----
    const landCells = order;
    const cand = landCells.filter(c => (B[c] === 'forest' || B[c] === 'bog' || B[c] === 'hills') && distSea[c] > 8 * K).sort((a, b) => R() - .5);
    const og = new Uint8Array(N * N);
    if (opts.ogAt) { const [ox, oy] = opts.ogAt.map(v => Math.round(v * N)); cand.sort((a, b) => Math.hypot(a % N - ox, ((a / N) | 0) - oy) - Math.hypot(b % N - ox, ((b / N) | 0) - oy));
      } /* canon: the Overgrowth grows from a fixed spot */
    if (cand.length) { const seedC = cand[0], target = Math.round(landCells.length * (0.05 + R() * 0.03)); const front = [seedC]; og[seedC] = 1; let n = 1;
      while (front.length && n < target) { const i = Math.floor(R() * front.length), c = front[i]; const x = c % N, y = (c / N) | 0;
      const opts = NB.slice(0, 4).map(([a, b]) => idx(x + a, y + b)).filter(q => elev[q] > 0 && !og[q] && !islet[q] && !['snow', 'mountain', 'rocky'].includes(B[q]));
      if (!opts.length) { front.splice(i, 1); continue; } let q = opts[0], bw = -1; for (const o of opts) { const nn = nz2((o % N) / N * 9, ((o / N) | 0) / N * 9, 3);
      const w = R() * nn * nn * nn * (1.3 - elev[o]) * (river[o] ? 1.6 : 1); if (w > bw) { bw = w; q = o; } } og[q] = 1; n++; front.push(q); } }
    // fertility: low, flat, wet enough but not waterlogged, near a river
    const nearRiver = new Float32Array(N * N); { const r2 = Math.round(2 * K); for (let y = r2; y < N - r2; y++) for (let x = r2; x < N - r2; x++) { let best = 9; for (let b = -r2; b <= r2;
      b++) for (let a = -r2; a <= r2; a++) if (river[idx(x + a, y + b)]) best = Math.min(best, Math.hypot(a, b) / K); nearRiver[idx(x, y)] = best; } }
    const fert = new Float32Array(N * N);
    for (const c of landCells) { if (['snow', 'mountain', 'rocky', 'lake', 'bog'].includes(B[c]) || og[c]) continue;
      fert[c] = Math.max(0, (1 - elev[c] / .35) * (1 - Math.abs(moist[c] - .58) * 1.6) * (1 - slope[c] * 8) + (nearRiver[c] < 9 ? .3 / (1 + nearRiver[c]) : 0)); }
    // waterfalls: a river cell dropping steeply to the next
    // waterfalls: where a real river drops steeply; kept apart so a mountain stream is not a staircase of them
    const falls = []; for (const c of landCells.filter(c => river[c] && flow[c] >= RIVER * 2 && down[c] >= 0 && elev[c] > HILL * .8 && slope[c] > .05 && distSea[c] > 4 * K && !lake[down[c]]
      && !lake[c]).sort((a, b) => (elev[b] - elev[down[b]]) - (elev[a] - elev[down[a]]))) { if ((elev[c] - Math.max(0, elev[down[c]])) * K < 0.04) break;
      if (falls.some(f => Math.hypot(f % N - c % N, ((f / N) | 0) - ((c / N) | 0)) < 8 * K)) continue; falls.push(c); if (falls.length >= 6) break; }
    // crossings: river cells with a lot of flow and dry land both sides; connectedness grows with flow and nearby fertile land
    const r6c = Math.round(6 * K); const crossings = landCells.filter(c => river[c] && !lake[c] && flow[c] > RIVER * 6 && distSea[c] > 8 * K).map(c => { const x = c % N, y = (c / N) | 0;
      let f = 0; for (let b = -r6c; b <= r6c; b++) for (let a = -r6c; a <= r6c; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < N && Y < N) f += fert[idx(X, Y)];
      } return { c, score: Math.log(flow[c]) * 3 + f / (15 * K * K) - (distSea[c] > 25 * K ? 2 : 0) }; }).sort((a, b) => b.score - a.score);
    { /* the capital's crossing: the lowest point on the biggest river where it can be bridged, ten or more miles from the sea */
      const mouths = landCells.filter(c => river[c] && down[c] >= 0 && elev[down[c]] <= 0).sort((a, b) => flow[b] - flow[a]);
      if (mouths.length) {
        let cx = 0, cy = 0; for (const c of landCells) { cx += c % N; cy += (c / N) | 0; } cx /= landCells.length; cy /= landCells.length;
        let k = mouths[0], bestC = -1, bestS = -1e9;
        for (let g = 0; g < 600; g++) { if (distSea[k] * CELL_MI >= 10 && !lake[k] && flow[k] > RIVER * 4) { const sc = Math.log(flow[k]) - Math.hypot(k % N - cx,
          ((k / N) | 0) - cy) / (12 * K); if (sc > bestS) { bestS = sc; bestC = k; } }
          const x = k % N, y = (k / N) | 0; let up = -1, best = 0; for (const [a, b] of NB) { const q = idx(x + a, y + b); if (down[q] === k && flow[q] > best) { best = flow[q]; up = q;
            } } if (up < 0) break; k = up; }
        if (bestC >= 0) crossings.unshift({ c: bestC, score: 99, capital: true }); }
    }
    const harbors = []; for (const h of landCells.filter(c => coast[c] && shelter[c] > .7 && slope[c] < .1).map(c => ({ c, score: shelter[c] + (river[c] ? .2 : 0) })).sort((a,
      b) => b.score - a.score)) { if (harbors.some(o => Math.hypot(o.c % N - h.c % N, ((o.c / N) | 0) - ((h.c / N) | 0)) < 10 * K)) continue; harbors.push(h); }
    // sea lochs: where a real river meets a high, rough coast, the sea floods its lower valley; then the water is worked out again
    if (!pre) {
      const carved = Float32Array.from(elev); let n = 0; const lochMouths = [];
      for (const c of landCells) {
        if (!river[c] || flow[c] < RIVER * 5 || distSea[c] > 1) continue;
        if (lochMouths.some(m => Math.hypot(m % N - c % N, ((m / N) | 0) - ((c / N) | 0)) < 12 * K)) continue; /* lochs spaced apart, not a comb */
        let k = c, steps = 0; const relief = (() => { const x = c % N, y = (c / N) | 0; let m = 0; const r5 = Math.round(6 * K); for (let b = -r5; b <= r5;
          b += K > 1 ? 2 : 1) for (let a = -r5; a <= r5; a += K > 1 ? 2 : 1) { const q = idx(Math.min(N - 1, Math.max(0, x + a)), Math.min(N - 1, Math.max(0, y + b)));
          m = Math.max(m, elev[q]); } return m; })();
        if (relief < HILL * 0.8) continue; /* only hilly coasts get lochs */
        const len = Math.round((5 + relief * 16) * K);
        // walk upstream along the biggest tributary
        while (steps < len * .8) { { const x0 = k % N, y0 = (k / N) | 0, wdt = Math.round((steps < len * .5 ? 2 : 1.4) * K * (0.75 + 0.5 * nz((k % N) / N * 20, ((k / N) | 0) / N * 20, 2)));
          for (let b = -wdt; b <= wdt; b++) for (let a = -wdt; a <= wdt; a++) { if (a * a + b * b > wdt * wdt + .5) continue; const q = idx(x0 + a, y0 + b);
          if (elev[q] < relief * .7) carved[q] = Math.min(carved[q], -0.03); } carved[k] = -0.03; } const x = k % N, y = (k / N) | 0; let up = -1, best = 0;
          for (const [a, b] of NB) { const q = idx(x + a, y + b); if (down[q] === k && flow[q] > best) { best = flow[q]; up = q; } } if (up < 0) break; k = up; steps++; }
        n++; lochMouths.push(c);
      }
      if (n) { const r = build(seed, { elev: carved, massifs, side }, opts); r.lochs = n; return r; }
    }
    return { seed, N, CELL_MI, elev, filled, moist, flow, river, lake, slope, rough, distSea, coast, shelter, B, og, fert, falls, crossings, harbors, islet, down, massifs, RIVER };
  }

  // the features worldgen-requirements asks for, with a pass/fail per feature
  function check(M) {
    const cells = M.N * M.N, land = [...Array(cells).keys()].filter(c => M.elev[c] > 0 && !M.islet[c]);
    const count = b => land.filter(c => M.B[c] === b).length;
    let minX = M.N, maxX = 0, minY = M.N, maxY = 0; for (const c of land) { const x = c % M.N, y = (c / M.N) | 0; minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
    const across = Math.round(Math.max(maxX - minX, maxY - minY) * M.CELL_MI);
    const out = {
      acrossMiles: across, landSqMi: Math.round(land.length * M.CELL_MI ** 2),
      biomes: Object.fromEntries(['plains', 'forest', 'hills', 'rocky', 'mountain', 'snow', 'bog', 'lake'].map(b => [b, Math.round(count(b) / land.length * 100)])),
      overgrowthPct: Math.round(land.filter(c => M.og[c]).length / land.length * 100),
      riverCells: land.filter(c => M.river[c]).length, waterfalls: M.falls.length, islets: [...Array(cells).keys()].filter(c => M.islet[c]).length,
      goodHarbors: M.harbors.filter(h => h.score > .65).length, crossings: M.crossings.length,
    };
    out.fails = [];
    if (across < 170 || across > 230) out.fails.push('size ' + across + ' mi');
    if (!out.biomes.snow) out.fails.push('no snowline');
    if (out.biomes.plains < 15) out.fails.push('little farmland');
    if (!out.biomes.bog) out.fails.push('no bog');
    if (out.biomes.forest < 8) out.fails.push('little forest');
    if (!out.biomes.rocky) out.fails.push('no rough ground');
    if (out.waterfalls < 2) out.fails.push('few waterfalls');
    if (!out.islets) out.fails.push('no islets');
    if (out.goodHarbors < 3) out.fails.push('few harbors');
    if (!out.crossings) out.fails.push('no great river crossing');
    if (out.overgrowthPct < 3) out.fails.push('no Overgrowth');
    return out;
  }
  return { build, check, N, CELL_MI };
})();
if (typeof module !== 'undefined') module.exports = MapGen;
