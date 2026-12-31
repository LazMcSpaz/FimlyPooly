/* walk.js: walking freely about a town (or any battle map) instead of hex by hex. Browser and node, no randomness.
   const W = BKWalk.build({ map, outlines, pieces })   map = townMap(...), outlines = outlines.json, pieces = Map or object 'id|yaw' -> the pack's piece (for depth; may be left out)
   W.move(body, dx, dy)          a round body { x, y }, slides along what it meets; it can never end in a wall, in water, or over the edge of a floor
   W.crew({ player, companions, people, seed }) -> C;  C.step(seconds, { x, y }, speed)      the captain, the few who follow, and a crowd that gives way
   W.path(from, to), W.field(x, y), W.near(x, y), W.doorAt(x, y), W.height(x, y), W.depth(x, y)
   Units: world units as in the kit (80 = one hex = 8 m). On the picture: px = x, py = y * 0.64 - W.height(x, y).
   How it works: everything solid (walls cut at knee to chest height, floor edges, water, the map's edge) is turned once into a grid of
   "how far is the nearest thing"; moving, seeing and finding the way are then only look-ups, so a crowd costs next to nothing. */
(function (root) {
  'use strict';
  const SE = .64, FL = 13, R = 7, S = 2, BAND = 26, SLACK = 3, DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  /* SLACK: a man may stand 3 units nearer to an edge he could step off than to a wall. HIDE: a floor stands 13 px up and covers the land just behind it */
  const HIDE = 15, FLOORPIECE = new Set(['hor_deck', 'hor_rock', 'hor_ramp']), hyp = Math.hypot, un = k => k.split(',').map(Number);
  const mul = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

  /* one piece's outlines and door, turned and put on the map */
  function shapesOf(O, p) {
    const e = O.p[p.id.replace(/^set_/, '')], v = e && (e.y[p.yaw] || e.y[(p.yaw + 360) % 360] || e.y[p.yaw - 360]); if (!v) return null;
    const a = v[0] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), X = 80 * (p.q + p.r / 2) + v[1], Y = 64 * p.r + v[2], tx = (x, y) => x * c + y * s + X, ty = (x, y) => -x * s + y * c + Y, out = [];
    for (const q of v[3] || e.s || []) { const n = []; if (q.length === 3) n.push(tx(q[0], q[1]), ty(q[0], q[1]), q[2]); else for (let i = 0; i < q.length; i += 2) n.push(tx(q[i], q[i + 1]), ty(q[i], q[i + 1])); out.push(n); }
    const d = v[4] || e.d; return { shapes: out, door: d ? [tx(d[0], d[1]), ty(d[0], d[1]), d[2] * c + d[3] * s, -d[2] * s + d[3] * c] : null, yard: !!e.w };
  }

  function build(o) {
    const M = o.map, O = o.outlines, h = M.h, w = M.w, X0 = -40, Y0 = -42, X1 = 80 * w, Y1 = 64 * (h - 1) + 42, pk = o.pieces && (o.pieces.get ? k => o.pieces.get(k) : k => o.pieces[k]);
    const NX = Math.ceil((X1 - X0) / S) + 1, NY = Math.ceil((Y1 - Y0) / S) + 1, D = new Float32Array(NX * NY).fill(BAND), IN = new Uint8Array(NX * NY), lines = [], solids = [], doors = [];
    /* ---- ground: which hexes are floor, which are water, smoothed the way the picture is */
    const F = {}, WAY = {}, GR = {}; for (const [k, way, fl, , x] of M.ways || []) { if (x) F[k] = x; WAY[k] = way; GR[k] = fl; }
    const G = 4, gx = Math.ceil((X1 - X0) / G) + 1, gy = Math.ceil((Y1 - Y0) / G) + 1;
    const hexOf = (x, y) => { const r = y / 64, r0 = Math.floor(r); let b = '', bd = 1e9; for (let i = r0; i <= r0 + 1; i++) { const q = Math.round(x / 80 - i / 2), d = (x - 80 * (q + i / 2)) ** 2 + (y - 64 * i) ** 2; if (d < bd) { bd = d; b = q + ',' + i; } } return b; };
    const blur = (test, sg, edge) => { const a = new Float32Array(gx * gy), n = Math.ceil(sg * 3 / G), kr = []; let t = 0; for (let i = -n; i <= n; i++) { kr.push(Math.exp(-((i * G / sg) ** 2) / 2)); t += kr[i + n]; } for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) a[j * gx + i] = test(hexOf(X0 + i * G, Y0 + j * G)) ? 1 : 0;
      const b = new Float32Array(gx * gy), cl = (v, m) => v < 0 ? edge ? 0 : -1 : v >= m ? edge ? m - 1 : -1 : v; for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { let s = 0; for (let k = -n; k <= n; k++) { const q = cl(i + k, gx); if (q >= 0) s += kr[k + n] * a[j * gx + q]; } b[j * gx + i] = s / t; } for (let j = 0; j < gy; j++) for (let i = 0; i < gx; i++) { let s = 0; for (let k = -n; k <= n; k++) { const q = cl(j + k, gy); if (q >= 0) s += kr[k + n] * b[q * gx + i]; } a[j * gx + i] = s / t - .5; } return a; };
    const wetT = t => t === 'deep' || t === 'shallows', any = Object.keys(F).length, fv = any ? blur(k => F[k], 9, false) : null;
    /* a bridge is ground to walk on, with a side you cannot step off */
    const spans = M.pieces.filter(p => /^(tb|bridge)_/.test(p.id)).map(p => { const n = +p.id.slice(-1), [a, b] = { 0: [1, 0], 60: [1, -1], 120: [0, -1] }[p.yaw], dx = 80 * (a + b / 2), dy = 64 * b, L = hyp(dx, dy); return { p, n, a, b, L, ux: dx / L, uy: dy / L }; }), onSpan = new Set(spans.flatMap(z => Array.from({ length: z.n }, (_, i) => (z.p.q + z.a * i) + ',' + (z.p.r + z.b * i))));
    const wetH = k => { if (onSpan.has(k)) return false; let c = M.cells[k]; if (!c) { const [q, r] = un(k); for (const [a, b] of DIRS) if ((c = M.cells[(q + a) + ',' + (r + b)])) break; } return c && wetT(c.t); };
    const wv = Object.values(M.cells).some(c => wetT(c.t)) ? blur(wetH, 9, true) : null;
    const bil = (a, x, y) => { let i = (x - X0) / G, j = (y - Y0) / G; i = i < 0 ? 0 : i > gx - 1.001 ? gx - 1.001 : i; j = j < 0 ? 0 : j > gy - 1.001 ? gy - 1.001 : j; const a0 = i | 0, b0 = j | 0, u = i - a0, v = j - b0, n = b0 * gx + a0; return (a[n] * (1 - u) + a[n + 1] * u) * (1 - v) + (a[n + gx] * (1 - u) + a[n + gx + 1] * u) * v; };
    const isFloor = (x, y) => !!fv && bil(fv, x, y) > 0, isWet = (x, y) => !!wv && bil(wv, x, y) > 0;
    /* gangways: the only way between the land and the floor. u runs from the land up to the boards */
    const ramps = M.pieces.filter(p => p.id === 'hor_ramp').map(p => { const s = ((6 - p.yaw / 60) % 6 + 6) % 6, [a, b] = DIRS[s], dx = 80 * (a + b / 2), dy = 64 * b, L = hyp(dx, dy); return { x: 80 * (p.q + p.r / 2), y: 64 * p.r, ux: dx / L, uy: dy / L }; });
    const onRamp = (x, y, a, b, c) => { for (const r of ramps) { const u = (x - r.x) * r.ux + (y - r.y) * r.uy, v = -(x - r.x) * r.uy + (y - r.y) * r.ux; if (u > a && u < b && Math.abs(v) < c) return r; } return null; };
    const height = (x, y) => { const f = isFloor(x, y) ? FL : 0; let t = f; for (const r of ramps) { const u = (x - r.x) * r.ux + (y - r.y) * r.uy, v = -(x - r.x) * r.uy + (y - r.y) * r.ux; if (Math.abs(v) < 30 && u > -46 && u < 50) t = Math.max(t, Math.min(1, Math.max(0, (u + 44) / 84)) * FL); } return t; };
    const kind = (x, y) => onRamp(x, y, -46, 50, 30) ? 'ramp' : isFloor(x, y) ? 'floor' : isWet(x, y) ? 'water' : 'land';

    /* ---- the grid of distances */
    function seg(ax, ay, bx, by, sl) {
      const m = BAND - sl, i0 = Math.max(0, Math.ceil((Math.min(ax, bx) - m - X0) / S)), i1 = Math.min(NX - 1, Math.floor((Math.max(ax, bx) + m - X0) / S)), j0 = Math.max(0, Math.ceil((Math.min(ay, by) - m - Y0) / S)), j1 = Math.min(NY - 1, Math.floor((Math.max(ay, by) + m - Y0) / S)), dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy || 1e-9;
      for (let j = j0; j <= j1; j++) for (let i = i0, y = Y0 + j * S - ay; i <= i1; i++) { const x = X0 + i * S - ax; let t = (x * dx + y * dy) / L; t = t < 0 ? 0 : t > 1 ? 1 : t; const u = x - t * dx, v = y - t * dy, q = u * u + v * v, n = j * NX + i, c = D[n] - sl; if (c > 0 && q < c * c) D[n] = Math.sqrt(q) + sl; }
    }
    function poly(P) {
      const n = P.length; let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i += 2) { seg(P[i], P[i + 1], P[(i + 2) % n], P[(i + 3) % n], 0); y0 = Math.min(y0, P[i + 1]); y1 = Math.max(y1, P[i + 1]); }
      for (let j = Math.max(0, Math.ceil((y0 - Y0) / S)); j <= Math.min(NY - 1, Math.floor((y1 - Y0) / S)); j++) { const y = Y0 + j * S, xs = []; for (let i = 0; i < n; i += 2) { const ay = P[i + 1], by = P[(i + 3) % n]; if (ay > y !== by > y) xs.push(P[i] + (P[(i + 2) % n] - P[i]) * (y - ay) / (by - ay)); } xs.sort((a, b) => a - b); for (let q = 0; q + 1 < xs.length; q += 2) for (let i = Math.max(0, Math.ceil((xs[q] - X0) / S)); i <= Math.min(NX - 1, Math.floor((xs[q + 1] - X0) / S)); i++) IN[j * NX + i] = 1; }
    }
    function disc(x, y, r) { const m = r + BAND; for (let j = Math.max(0, Math.ceil((y - m - Y0) / S)); j <= Math.min(NY - 1, Math.floor((y + m - Y0) / S)); j++) for (let i = Math.max(0, Math.ceil((x - m - X0) / S)); i <= Math.min(NX - 1, Math.floor((x + m - X0) / S)); i++) { const d = hyp(X0 + i * S - x, Y0 + j * S - y) - r, n = j * NX + i; if (d < D[n]) D[n] = d; } }
    /* edges of the floor and of the water, as short lines */
    function contour(a, keep) { for (let j = 0; j < gy - 1; j++) for (let i = 0; i < gx - 1; i++) { const n = j * gx + i, A = a[n], B = a[n + 1], C = a[n + gx + 1], E = a[n + gx], c = (A > 0 ? 1 : 0) | (B > 0 ? 2 : 0) | (C > 0 ? 4 : 0) | (E > 0 ? 8 : 0); if (!c || c === 15) continue; const x = X0 + i * G, y = Y0 + j * G, P = [[x + G * A / (A - B), y], [x + G, y + G * B / (B - C)], [x + G * E / (E - C), y + G], [x, y + G * A / (A - E)]];
      const T = { 1: [3, 0], 14: [3, 0], 2: [0, 1], 13: [0, 1], 4: [1, 2], 11: [1, 2], 8: [2, 3], 7: [2, 3], 3: [3, 1], 12: [3, 1], 6: [0, 2], 9: [0, 2], 5: [3, 0, 1, 2], 10: [0, 1, 2, 3] }[c]; for (let t = 0; t < T.length; t += 2) keep(P[T[t]], P[T[t + 1]]); } }
    const wall = (a, b) => { lines.push([a[0], a[1], b[0], b[1]]); seg(a[0], a[1], b[0], b[1], SLACK); }, free = (x, y) => onRamp(x, y, -60, 54, 30);
    /* on a gangway the floor's edge is open only where the gangway has climbed level with it */
    const level = (x, y) => { const r = free(x, y); return r && (x - r.x) * r.ux + (y - r.y) * r.uy > 14; };
    if (fv) contour(fv, (a, b) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (!level(x, y)) wall(a, b); if (!isWet(x, y - HIDE) && isFloor(x, y + 5) && !isFloor(x, y - 5) && !free(x, y - HIDE)) wall([a[0], a[1] - HIDE], [b[0], b[1] - HIDE]); });
    if (wv) contour(wv, (a, b) => { const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2; if (!isFloor(x, y) && !free(x, y)) wall(a, b); });
    for (const z of spans) for (const v of [-22, 22]) { const x = 80 * (z.p.q + z.p.r / 2) - z.uy * v, y = 64 * z.p.r + z.ux * v, u0 = -40, u1 = (z.n - 1) * z.L + 40; wall([x + z.ux * u0, y + z.uy * u0], [x + z.ux * u1, y + z.uy * u1]); }
    for (const r of ramps) for (const v of [-30, 30]) { let a = null; const at = u => [r.x + r.ux * u - r.uy * v, r.y + r.uy * u + r.ux * v]; for (let u = -44; u <= 54; u += 3) { const p = at(u), out = [p[0] - r.uy * Math.sign(v) * 5, p[1] + r.ux * Math.sign(v) * 5], t = Math.min(1, (u + 44) / 84) * FL, need = u < 50 && (!isFloor(...out) || t < FL - 4); if (need && a == null) a = u; if (!need && a != null) { wall(at(a), at(u)); a = null; } } }
    const meta = [], boxes = [];                                         /* for depth: every piece with its shapes and picture layers */
    M.pieces.forEach((p, n) => { if (FLOORPIECE.has(p.id)) return; const q = shapesOf(O, p); if (q) { let big = -1, bs = 0; const E = q.shapes.map((s, i) => { let u = 1e9, v = -1e9, a = 1e9, b = -1e9; if (s.length === 3) { u = s[0] - s[2]; v = s[0] + s[2]; a = s[1] - s[2]; b = s[1] + s[2]; } else for (let i = 0; i < s.length; i += 2) { u = Math.min(u, s[i]); v = Math.max(v, s[i]); a = Math.min(a, s[i + 1]); b = Math.max(b, s[i + 1]); } if ((v - u) * (b - a) > bs) { bs = (v - u) * (b - a); big = i; } return [u, a, v, b]; }); q.shapes.forEach((s, i) => { solids.push(s); meta.push({ piece: n, shape: i, box: E[i], loose: (i !== big || p.by == null && p.rank == null) && Math.max(E[i][2] - E[i][0], E[i][3] - E[i][1]) <= 60 }); }); }
      if (q && q.door && (p.by || p.rank != null)) doors.push({ piece: n, id: p.id, name: p.by || '', pub: !!p.pub, wx: q.door[0], wy: q.door[1], nx: q.door[2], ny: q.door[3] });
      const a = pk && (pk('set_' + p.id + '|' + p.yaw) || pk(p.id + '|' + p.yaw)); if (a) boxes.push(layersOf(p, a, q)); });
    const D0 = D.slice(), out = new Set(), leftOut = [];
    function raster() { D.set(D0); IN.fill(0); solids.forEach((q, i) => { if (!out.has(i)) q.length === 3 ? disc(...q) : poly(q); });
      /* open water counts as solid, so nothing is ever set down in it */
      if (wv) for (let j = 0, n = 0; j < NY; j++) for (let i = 0; i < NX; i++, n++) { const x = X0 + i * S, y = Y0 + j * S; if (!IN[n] && bil(wv, x, y) > 0 && !isFloor(x, y) && !onRamp(x, y, -46, 50, 30)) IN[n] = 2; }
      for (let j = 0, n = 0; j < NY; j++) for (let i = 0; i < NX; i++, n++) { if (IN[n]) D[n] = -Math.abs(D[n]); const e = Math.min(i * S, (NX - 1 - i) * S, j * S, (NY - 1 - j) * S); if (e < D[n]) D[n] = e; } }
    const dist = (x, y) => { let i = (x - X0) / S, j = (y - Y0) / S; if (!(i >= 0 && j >= 0 && i < NX - 1 && j < NY - 1)) return -1; const a = i | 0, b = j | 0, u = i - a, v = j - b, n = b * NX + a; return (D[n] * (1 - u) + D[n + 1] * u) * (1 - v) + (D[n + NX] * (1 - u) + D[n + NX + 1] * u) * v; };
    /* ---- the biggest connected piece of ground a body fits on; nobody is ever put anywhere else */
    const comp = new Int32Array(NX * NY), size = [0], Q = new Int32Array(NX * NY); let main = 0;
    function label() { comp.fill(0); size.length = 1; main = 0; for (let s = 0; s < D.length; s++) if (!comp[s] && D[s] >= R) { const c = size.length; let a = 0, b = 0; Q[b++] = s; comp[s] = c; while (a < b) { const n = Q[a++]; for (const m of [n - 1, n + 1, n - NX, n + NX]) if (!comp[m] && D[m] >= R) { comp[m] = c; Q[b++] = m; } } size.push(b); if (b > (size[main] || 0)) main = c; } }
    raster(); label();
    /* a jar or a rack that shuts off a whole piece of the town is taken away (W.leftOut says which, so the picture can leave it out too) */
    if (o.clear !== false) for (let round = 0; round < 3; round++) { const go = []; meta.forEach((m, i) => { if (!m.loose || out.has(i)) return; const c = new Set(); for (let j = Math.max(0, Math.floor((m.box[1] - 10 - Y0) / S)); j <= Math.min(NY - 1, Math.ceil((m.box[3] + 10 - Y0) / S)); j++) for (let k = Math.max(0, Math.floor((m.box[0] - 10 - X0) / S)); k <= Math.min(NX - 1, Math.ceil((m.box[2] + 10 - X0) / S)); k++) c.add(comp[j * NX + k]); if (c.has(main)) for (const k of c) if (k && k !== main && size[k] > 450) { go.push(i); break; } }); if (!go.length) break; const was = size[main]; for (const i of go) out.add(i); raster(); label(); if (size[main] < was + 450 * go.length * .5) { for (const i of go) out.delete(i); raster(); label(); break; } for (const i of go) leftOut.push(meta[i]); }
    const node = (x, y) => Math.round((y - Y0) / S) * NX + Math.round((x - X0) / S);
    /* nearest place to stand, within `far` */
    const near = (x, y, far = 400, ok) => { if (dist(x, y) >= R && comp[node(x, y)] === main && (!ok || ok(x, y))) return { x, y }; const ci = Math.round((x - X0) / S), cj = Math.round((y - Y0) / S); let b = null, bd = far; for (let r = 0; r * S <= bd && r < NX + NY; r++) { const step = (i, j) => { if (i < 0 || j < 0 || i >= NX || j >= NY || comp[j * NX + i] !== main) return; const px = X0 + i * S, py = Y0 + j * S, d = hyp(px - x, py - y); if (d < bd && (!ok || ok(px, py))) { bd = d; b = { x: px, y: py }; } }; for (let k = -r; k <= r; k++) { step(ci + k, cj - r); step(ci + k, cj + r); step(ci - r, cj + k); step(ci + r, cj + k); } } return b; };

    /* ---- moving */
    const H = 1.5, grad = (x, y) => { let a = dist(x + H, y) - dist(x - H, y), b = dist(x, y + H) - dist(x, y - H); const l = hyp(a, b); return l < 1e-4 ? null : [a / l, b / l]; };
    const sees = (ax, ay, bx, by) => { const L = hyp(bx - ax, by - ay), n = Math.ceil(L / 2.5); for (let i = 1; i <= n; i++) if (dist(ax + (bx - ax) * i / n, ay + (by - ay) * i / n) < R) return false; return true; };
    /* one short step: go there; if that is too near something, be pushed straight out of it; if that does not work, or goes backwards, stay */
    function step(b, dx, dy) {
      const x0 = b.x, y0 = b.y; let x = x0 + dx, y = y0 + dy; if (dist(x, y) >= R) { b.x = x; b.y = y; return; }
      for (let k = 0; k < 5; k++) { const d = dist(x, y); if (d >= R) break; const g = grad(x, y); if (!g) return; x += g[0] * (R - d + .02); y += g[1] * (R - d + .02); }
      const L = hyp(dx, dy), mx = x - x0, my = y - y0, f = (mx * dx + my * dy) / L; if (dist(x, y) >= R && f > L * .06 && hyp(mx, my) <= L * 1.6) { b.x = x; b.y = y; return; }
      /* walking square into something small, or its corner: go round by the shorter side */
      const px = -dy / L, py = dx / L; for (const k of [4, 8, 12]) for (const s of b.side === -1 ? [-1, 1] : [1, -1]) { const ax = x0 + px * s * k, ay = y0 + py * s * k; if (dist(ax + dx / L * 6, ay + dy / L * 6) >= R && sees(x0, y0, ax, ay)) { b.side = s; const m = Math.min(L, k) * .75; if (dist(x0 + px * s * m, y0 + py * s * m) >= R) { b.x = x0 + px * s * m; b.y = y0 + py * s * m; } return; } }
    }
    function move(b, dx, dy) { const x = b.x, y = b.y, L = hyp(dx, dy); if (!(L > 1e-6) || !isFinite(L)) return 0; const n = Math.ceil(L / 3); for (let i = 0; i < n; i++) { const a = b.x, c = b.y; step(b, dx / n, dy / n); if (b.x === a && b.y === c) break; } return hyp(b.x - x, b.y - y); }

    /* ---- finding the way: a coarser net of standing places, each at the roomiest spot of its 8-unit square */
    const C = 4, cx = Math.floor((NX - 1) / C), cy = Math.floor((NY - 1) / C), PX = new Float32Array(cx * cy), PY = new Float32Array(cx * cy), PD = new Float32Array(cx * cy).fill(-1), LK = new Uint8Array(cx * cy), D8 = [1, 1 + cx, cx, cx - 1, -1, -1 - cx, -cx, 1 - cx];
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { const n = j * cx + i; for (let b = 0; b < C; b++) for (let a = 0; a < C; a++) { const m = (j * C + b) * NX + i * C + a, d = comp[m] === main ? Math.min(D[m], 14) - (hyp(a - 1.5, b - 1.5)) * .1 : -1; if (d > PD[n]) { PD[n] = d; PX[n] = X0 + (i * C + a) * S; PY[n] = Y0 + (j * C + b) * S; } } }
    for (let j = 0; j < cy; j++) for (let i = 0; i < cx; i++) { const n = j * cx + i; if (PD[n] < 0) continue; for (let s = 0; s < 4; s++) { const m = n + D8[s]; if (s < 2 && i === cx - 1 || s === 3 && i === 0 || s && j === cy - 1 || PD[m] < 0) continue; if (sees(PX[n], PY[n], PX[m], PY[m])) { LK[n] |= 1 << s; LK[m] |= 1 << s + 4; } } }
    /* a spot's own net point: the nearest it can walk straight to */
    const netAt = (x, y) => { const i = Math.floor((x - X0) / S / C), j = Math.floor((y - Y0) / S / C); let b = -1, bd = 1e9; for (let r = 1; r < 4 && b < 0; r++) for (let v = -r; v <= r; v++) for (let u = -r; u <= r; u++) { if (i + u < 0 || j + v < 0 || i + u >= cx || j + v >= cy) continue; const n = (j + v) * cx + i + u; if (PD[n] < 0 || !LK[n]) continue; const d = hyp(PX[n] - x, PY[n] - y); if (d < bd && sees(x, y, PX[n], PY[n])) { bd = d; b = n; } } return b; };
    /* steps from everywhere to one place. until: stop once these net points are reached; lazy: do nothing yet, the caller spreads the work with run(points) */
    function field(x, y, until, lazy) {
      const g = near(x, y), dst = new Float32Array(cx * cy).fill(1e9), nx = new Int32Array(cx * cy).fill(-1), s0 = g ? netAt(g.x, g.y) : -1; if (s0 < 0) return null; let hn = 0, K = [], N = []; const left = until ? new Set(until) : null;
      const push = (k, n) => { let i = hn++; while (i > 0) { const p = i - 1 >> 1; if (K[p] <= k) break; K[i] = K[p]; N[i] = N[p]; i = p; } K[i] = k; N[i] = n; };
      const pop = () => { const r = N[0], k = K[--hn], n = N[hn]; let i = 0; for (;;) { let c = i * 2 + 1; if (c >= hn) break; if (c + 1 < hn && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; N[i] = N[c]; i = c; } K[i] = k; N[i] = n; return r; };
      const f = { x: g.x, y: g.y, dst, nx, s0, done: false, run(m) { while (hn && m-- > 0) { const kk = K[0], n = pop(); if (kk > dst[n] + 1e-3) continue; if (left && left.delete(n) && !left.size) { hn = 0; break; } for (let s = 0; s < 8; s++) if (LK[n] >> s & 1) { const m = n + D8[s], d = dst[n] + hyp(PX[n] - PX[m], PY[n] - PY[m]) * (1 + Math.max(0, 13 - PD[m]) * .06); if (d < dst[m] - 1e-3) { dst[m] = d; nx[m] = n; push(d, m); } } } if (!hn) { f.done = true; K = N = null; } return f.done; } };
      dst[s0] = 0; push(0, s0); if (!lazy) f.run(1e9); return f;
    }
    /* where to head for from here to follow a field: the furthest point of the way that can be walked to straight */
    function lead(f, x, y) { if (hyp(f.x - x, f.y - y) < 60 && sees(x, y, f.x, f.y)) return f; let n = netAt(x, y); if (n < 0 || f.dst[n] >= 1e9) return null; const L = [n]; for (let i = 0; i < 8 && f.nx[n] >= 0; i++) L.push(n = f.nx[n]); for (let i = L.length - 1; i > 0; i -= i > 4 ? 2 : 1) if (sees(x, y, PX[L[i]], PY[L[i]])) return { x: PX[L[i]], y: PY[L[i]] }; return { x: PX[L[0]], y: PY[L[0]] }; }
    function path(a, b) { const s = near(a.x, a.y), n = s && netAt(s.x, s.y); if (!s || n < 0) return null; const f = field(b.x, b.y, [n]); if (!f || f.dst[n] >= 1e9) return null; const P = [s]; for (let m = n; m >= 0; m = f.nx[m]) P.push({ x: PX[m], y: PY[m] }); P.push({ x: f.x, y: f.y }); const out = [P[0]]; for (let i = 0; i < P.length - 1;) { let j = Math.min(P.length - 1, i + 24); while (j > i + 1 && !sees(P[i].x, P[i].y, P[j].x, P[j].y)) j--; out.push(P[i = j]); } return out; }

    /* ---- doors: the spot to stand on, straight out from the door if there is room */
    for (const d of doors) { d.ok = false; const seek = (a, m) => { const c = Math.cos(a), s = Math.sin(a), nx = d.nx * c - d.ny * s, ny = d.nx * s + d.ny * c; let out = false; for (let t = 2; t <= m; t += 2) { const x = d.wx + nx * t, y = d.wy + ny * t, e = dist(x, y); if (e > 1.5) out = true; else if (out && e < 0) return null; if (e >= R && comp[node(x, y)] === main) return { x, y, t }; } return null; };
      let g = null; for (const [a, m] of [[0, 34], [.35, 34], [-.35, 34], [.8, 32], [-.8, 32], [0, 60]]) if ((g = seek(a, m))) break; if (g) { d.ok = true; d.x = g.x; d.y = g.y; } else { g = near(d.wx + d.nx * 14, d.wy + d.ny * 14, 60); d.x = g ? g.x : d.wx; d.y = g ? g.y : d.wy; } { const x = d.wx + d.nx * 20, y = d.wy + d.ny * 20; d.off = x < X0 + R || x > X1 - R || y < Y0 + R || y > Y1 - R; } }
    const doorAt = (x, y, far = 20) => { let b = null, bd = far; for (const d of doors) if (d.ok) { const q = Math.min(hyp(d.x - x, d.y - y), hyp(d.wx - x, d.wy - y) - 6); if (q < bd) { bd = q; b = d; } } return b; };
    /* ---- where the streets leave the map */
    const exits = []; for (const k in WAY) { const [q, r] = un(k), c = q + (r >> 1); if (WAY[k] < 1 || !GR[k] || !(r === 0 || r === h - 1 || c === 0 || c === w - 1)) continue; const x = 80 * (q + r / 2), y = 64 * r, g = near(x, y, 46); exits.push({ k, way: WAY[k], x: g ? g.x : x, y: g ? g.y : y, ok: !!g, side: r === 0 ? 'N' : r === h - 1 ? 'S' : c === 0 ? 'W' : 'E' }); }

    /* ---- depth. The pack's pictures come in slices, each with one sort height `sy`; a slice is up to 41 px deep, too coarse for a man beside a wall.
       So a man asks the outlines: am I in front of this wall, or behind it? and takes a place in the drawing order among the slices that agrees. */
    function layersOf(p, a, q) { const X = 80 * (p.q + p.r / 2), Y = 64 * p.r, up = height(X, Y) >= FL ? FL : 0, fl = new Set(); if (q && q.yard) for (let r = -9; r < 10; r++) fl.add(Math.round(r * 40.96 - 14)); const L = a.layers.map(l => ({ sy: Y * SE + l.sy, x0: X + l.ox, x1: X + l.ox + l.w, y0: Y * SE + l.oy - up, y1: Y * SE + l.oy + l.h - up, floor: fl.has(l.sy), yc: Y + l.sy / SE })).sort((m, n) => m.sy - n.sy); const V = L.filter(l => !l.floor); let g = 1e9; for (let i = 1; i < V.length; i++) if (V[i].sy - V[i - 1].sy > 2) g = Math.min(g, V[i].sy - V[i - 1].sy); const half = V.length > 1 ? g / SE / 2 + 1 : 1e9;
      const S_ = (q ? q.shapes : []).map(s => { if (s.length === 3) return { s, x0: s[0] - s[2], x1: s[0] + s[2] }; let u = 1e9, v = -1e9; for (let i = 0; i < s.length; i += 2) { u = Math.min(u, s[i]); v = Math.max(v, s[i]); } return { s, x0: u, x1: v }; }); return { L, half, S: S_, x0: Math.min(...L.map(l => l.x0)), x1: Math.max(...L.map(l => l.x1)), y0: Math.min(...L.map(l => l.y0)), y1: Math.max(...L.map(l => l.y1)) }; }
    /* how far north and south a shape reaches within a column of the picture */
    function column(q, a, b) { const s = q.s; if (s.length === 3) { const m = Math.max(a, Math.min(b, s[0])), e = Math.sqrt(Math.max(0, s[2] ** 2 - (m - s[0]) ** 2)); return [s[1] - e, s[1] + e]; } let u = 1e9, v = -1e9; for (let i = 0; i < s.length; i += 2) { let ax = s[i], ay = s[i + 1], bx = s[(i + 2) % s.length], by = s[(i + 3) % s.length]; if (ax > bx) { let t = ax; ax = bx; bx = t; t = ay; ay = by; by = t; } if (bx < a || ax > b) continue; const f = bx - ax || 1e-6, p = ay + (by - ay) * Math.max(0, (a - ax) / f), r = ay + (by - ay) * Math.min(1, (b - ax) / f); u = Math.min(u, p, r); v = Math.max(v, p, r); } return u > v ? null : [u, v]; }
    /* -> the sort height for a man standing at x, y (board px): draw him after every slice with a smaller sy, before the others */
    function depth(x, y, info) {
      const fy = y * SE, top = fy - height(x, y) - 24, bot = fy - height(x, y) + 2, a = x - 7, b = x + 7; let lo = -1e9, hi = 1e9, ld = 1e9, hd = 1e9, clash = 0;
      for (const B of boxes) { if (B.x0 > b || B.x1 < a || B.y0 > bot || B.y1 < top) continue; let cols = null;
        for (const l of B.L) { if (l.x0 > b || l.x1 < a || l.y0 > bot || l.y1 < top) continue; if (l.floor) { if (l.sy > lo) lo = l.sy; continue; }
          if (!cols) { cols = []; for (const s of B.S) if (s.x0 <= b && s.x1 >= a) { const c = column(s, a, b); if (c) cols.push(c); } }
          let v = 0, bd = 1e9; for (const c of cols) if (c[1] >= l.yc - B.half && c[0] <= l.yc + B.half) { const m = (c[0] + c[1]) / 2, d = Math.max(c[0] - y, y - c[1], 0); if (d < bd) { bd = d; v = y > m ? 1 : -1; } }
          if (v > 0 && l.sy > lo) { lo = l.sy; ld = bd; } else if (v < 0 && l.sy < hi) { hi = l.sy; hd = bd; } } }
      let k = fy; if (lo >= hi) { clash = 1; k = ld <= hd ? lo + .01 : hi - .01; }   /* the slices disagree: what he stands nearest to is right */
      else { if (k <= lo) k = lo + .01 + (fy % 1) * .001; if (k >= hi) k = hi - .01; } if (info) { info.clash = clash; info.lo = lo; info.hi = hi; } return k;
    }

    const W = { R, S, X0, Y0, X1, Y1, NX, NY, D, dist, comp, get main() { return main; }, size, solids: solids.filter((q, i) => !out.has(i)), leftOut, lines, doors, exits, ramps, height, kind, isFloor, isWet, near, move, sees, field, lead, path, netAt, doorAt, depth, boxes, ways: WAY, ground: GR, node }; W.crew = c => crew(W, c); return W;
  }

  /* ---- people. The captain goes where he is told and nobody can stop him; everybody else gives way, is never pushed into a wall, and does not stand in doorways */
  function crew(W, c) {
    const rnd = mul(c.seed || 1), P = c.player, all = [P], tail = [], TW = Math.PI * 2; let T = 0, job = null, fcool = 0, pf = null; const lead = { vx: 0, vy: 0 };
    const mates = (c.companions || []).map((m, i) => Object.assign(m, { i, mate: true, vx: 0, vy: 0, wait: 0 })), folk = (c.people || []).map(m => Object.assign(m, { vx: 0, vy: 0, wait: rnd() * 6, f: null, stuck: 0 })); all.push(...mates, ...folk);
    const trail = [{ x: P.x, y: P.y }], indoor = (x, y) => W.doors.some(d => d.ok && hyp(d.x - x, d.y - y) < 24);
    /* the places people walk to: doors and the streets' ends, and spots along the ways. Their fields are worked out one at a time, when first wanted */
    const goals = [...W.doors.filter(d => d.ok && (d.pub || rnd() < .25)).map(d => ({ x: d.x, y: d.y, door: 1 })), ...W.exits.filter(e => e.ok).map(e => ({ x: e.x, y: e.y }))]; for (const k in W.ways) if (W.ways[k] > 1 && W.ground[k] && rnd() < .2) { const [q, r] = un(k), g = W.near(80 * (q + r / 2) + rnd() * 30 - 15, 64 * r + rnd() * 30 - 15, 40); if (g) goals.push(g); } while (goals.length > 28) goals.splice(Math.floor(rnd() * goals.length), 1);
    const want = (b, x, y, sp, dt) => { const dx = x - b.x, dy = y - b.y, l = hyp(dx, dy); if (l < 1e-3) return 0; const m = Math.min(l, sp * dt); b.vx = dx / l; b.vy = dy / l; return W.move(b, dx / l * m, dy / l * m) / (m || 1); };
    const C = { all, player: P, mates, folk, goals,
      /* put everybody down again, the companions round the captain (after a jump across town) */
      place(x, y) { const g = W.near(x, y); P.x = g.x; P.y = g.y; trail.length = 0; trail.push({ x: g.x, y: g.y }); for (const m of mates) { const a = 1.2 + m.i * 1.9, q = W.near(g.x + Math.cos(a) * 24, g.y + Math.sin(a) * 24, 200, (u, v) => hyp(u - g.x, v - g.y) > 14 && all.every(o => o === m || !o.mate || hyp(o.x - u, o.y - v) > 12)); if (q) { m.x = q.x; m.y = q.y; } } },
      /* dir: the thumb stick, length 0 to 1; speed in units a second */
      step(dt, dir, speed = 90) {
        dt = Math.min(dt, .25); T += dt; const L = hyp(dir.x, dir.y), k = L > 1 ? 1 / L : 1, px = P.x, py = P.y; P.gone = L > .05 ? W.move(P, dir.x * k * speed * dt, dir.y * k * speed * dt) : 0; lead.vx = L > .05 ? dir.x / L : 0; lead.vy = L > .05 ? dir.y / L : 0;
        const z = trail[trail.length - 1]; if (hyp(P.x - z.x, P.y - z.y) > 6) { trail.push({ x: P.x, y: P.y }); if (trail.length > 40) trail.shift(); }
        fcool -= dt;
        for (const m of mates) { m.px = m.x; m.py = m.y; const back = 4 + m.i * 4, t = trail[Math.max(0, trail.length - 1 - back)], d = hyp(P.x - m.x, P.y - m.y), keep = 26 + m.i * 14;
          /* loosely behind: he sets off only when the captain is well away, and slows as he comes up */
          if (m.go ? d < keep : d < keep + 16) { m.go = false; continue; } m.go = true; const sp = speed * Math.min(1.45, .75 + (d - keep) / 70); let g = null;
          if (W.sees(m.x, m.y, P.x, P.y)) g = d > keep + 40 || !W.sees(m.x, m.y, t.x, t.y) ? P : t; else for (let i = trail.length - 1; i >= 0 && !g; i -= 3) if (W.sees(m.x, m.y, trail[i].x, trail[i].y)) g = trail[i];
          if (!g || hyp(g.x - m.x, g.y - m.y) < 3) g = d > keep + 20 ? P : null; if (g === P && !W.sees(m.x, m.y, P.x, P.y)) { if (fcool <= 0) { pf = W.field(P.x, P.y, mates.map(q => W.netAt(q.x, q.y)).filter(n => n >= 0)); fcool = .35; } g = pf && W.lead(pf, m.x, m.y); }
          if (g) want(m, g.x, g.y, sp, dt); }
        if (job && job.run(900)) job = null;
        /* the crowd: stand a while, walk to somewhere else, stand again */
        for (const f of folk) { f.px = f.x; f.py = f.y;
          /* nobody stays in a doorway: after two seconds he walks off to the nearest clear spot, whatever he was doing */
          if (f.away) { f.awayT -= dt; if (hyp(f.away.x - f.x, f.away.y - f.y) < 3 || f.awayT < 0) { f.away = null; f.inDoor = 0; } else { want(f, f.away.x, f.away.y, 45, dt); continue; } }
          f.inDoor = W.doors.some(d => d.ok && hyp(d.x - f.x, d.y - f.y) < 11) ? (f.inDoor || 0) + dt : 0; if (f.inDoor > 2) { f.away = W.near(f.x, f.y, 140, (u, v) => W.sees(f.x, f.y, u, v) && !indoor(u, v)); f.awayT = 3; f.f = f.to = null; f.wait = 2 + rnd() * 5; if (!f.away) f.inDoor = 0; }
          if (f.still) continue; if (!f.f) { f.wait -= dt; if (f.wait <= 0) { const g = goals[Math.floor(rnd() * goals.length)]; if (!g) continue; if (!g.f) { if (!job) job = g.f = W.field(g.x, g.y, null, true); else { f.wait = .3; continue; } } if (!g.f || !g.f.done) { f.wait = .3; continue; } f.f = g.f; f.g = g; f.stuck = 0; } continue; }
          f.look = (f.look || 0) - dt; if (f.look <= 0 || !f.to || hyp(f.to.x - f.x, f.to.y - f.y) < 4) { f.to = f.f && W.lead(f.f, f.x, f.y); f.look = .3 + rnd() * .2; } if (!f.to || hyp(f.g.x - f.x, f.g.y - f.y) < (f.g.door ? 5 : 22)) { f.f = null; f.to = null; f.wait = 2 + rnd() * 9; if (indoor(f.x, f.y)) f.wait = .8; continue; }
          const got = want(f, f.to.x, f.to.y, f.speed || 38, dt); f.stuck = got < .25 ? f.stuck + dt : 0; if (f.stuck > .8) { f.f = null; f.to = null; f.wait = .2 + rnd(); } }
        /* room for each other. The captain is never moved; a man in his way steps to the side he is already on */
        for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) { const a = all[i], b = all[j], dx = b.x - a.x; if (dx > 14 || dx < -14) continue; const dy = b.y - a.y, d = hyp(dx, dy); if (d >= 14) continue; let nx = d > .01 ? dx / d : 1, ny = d > .01 ? dy / d : 0; const o = (14 - d);
          if (i === 0) { if (lead.vx || lead.vy) { const s = lead.vx * dy - lead.vy * dx >= 0 ? 1 : -1; nx = nx * .5 - lead.vy * s; ny = ny * .5 + lead.vx * s; } const q = Math.min(o, 150 * dt); if (W.move(b, nx * q, ny * q) < q * .3) W.move(b, -nx * q, -ny * q); b.yield = T; }
          else { const q = Math.min(o * .5, 40 * dt); W.move(a, -nx * q, -ny * q); W.move(b, nx * q, ny * q); } }
        /* which way everybody faces, and whether his legs are going */
        for (const m of all) { const dx = m.x - (m === P ? px : m.px), dy = m.y - (m === P ? py : m.py), v = hyp(dx, dy) / (dt || 1); m.v = (m.v || 0) * .7 + v * .3; if (m === P ? L > .05 : m.v > 9) { const a = m === P ? Math.atan2(lead.vy, lead.vx) : Math.atan2(m.vy, m.vx), n = ((Math.round(a / TW * 6) % 6) + 6) % 6, was = m.dir == null ? n : m.dir * TW / 6; if (m.dir == null || Math.abs(Math.atan2(Math.sin(a - was), Math.cos(a - was))) > .62) m.dir = n; } }
      } };
    return C;
  }
  const API = { build, shapesOf, R }; if (root) root.BKWalk = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : null);
