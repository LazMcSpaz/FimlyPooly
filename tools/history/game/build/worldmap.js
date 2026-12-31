// worldmap.js (from Gahturiyu Roads; taps also report the map point): the province map as a canvas, pixel-art terrain baked once, pan and zoom by touch and mouse.
// const wm = WorldMap.create(canvas); wm.set({ land, roads, places, sites, here, dest, marks, season }); wm.onTap = hit => {}
// places: { name, x, y, tier, people?, coast? }: people 'Roduro'|'Qotiro'|'Horaro'|'Tadoro' (the town's largest people; default Roduro) picks the icon style; coast puts Horaro stilts over water.
// Zoom is "css pixels per map cell" (one land cell, about 1.25 miles). Settled zooms snap so the terrain is drawn at whole device pixels.
// land: { x0, y0, rows, cell? } where cell is map units per land cell (default 1); map point (x, y) lies in column round(x / cell) - x0.
(function () {
  'use strict';
  const CW = 8; // terrain pixels per cell
  const hex = h => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const U32 = h => { const [r, g, b] = hex(h); return (0xff000000 | (b << 16) | (g << 8) | r) >>> 0; };
  const G = ['#23402c', '#35603a', '#558a45', '#86b45e'], E = ['#3b2a22', '#5c4230', '#836043', '#ad8a5f'], S = ['#262833', '#3e4250', '#5d6474', '#8a92a0'];
  const Wt = ['#18284a', '#24467a', '#3a72a8', '#73acd0'], Wd = ['#33201a', '#57351f', '#80542b', '#ad7d3c'], Sd = ['#9a7c52', '#c4a571', '#e3cc98'];
  const R = ['#5c2027', '#9a3530', '#cf6340'], Au = ['#9c7418', '#d1a62a', '#f1d877'], B = ['#a89d84', '#d9d0b4', '#f3ecd6'], T = ['#1e5c5c', '#3a9a8e', '#7fd8c4'];
  const V = ['#352240', '#5c3a72', '#8f62a8'], K = '#14121b', SH = '#0c0a10', M = ['#4a5a2a', '#7a8a3a'], Sk = ['#5e3a2b', '#9c6446', '#d39a70'];
  const C = {}; const c = h => C[h] || (C[h] = U32(h));
  const TY = { w: 0, v: 1, l: 2, p: 3, h: 4, f: 5, m: 6, b: 7, r: 8, s: 9, i: 10 };
  const isWater = t => t <= 2;

  function h2(x, y, s) { let n = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(s | 0, 1442695041)) | 0; n = Math.imul(n ^ (n >>> 13), 1274126177); n ^= n >>> 16; return (n >>> 0) / 4294967296; }
  function vn(x, y, f, s) { const gx = x / f, gy = y / f, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = h2(ix, iy, s), b = h2(ix + 1, iy, s), cc = h2(ix, iy + 1, s), d = h2(ix + 1, iy + 1, s); return a + (b - a) * ux + (cc - a) * uy + (a - b - cc + d) * ux * uy; }

  // ---------- terrain bake ----------
  function bake(land, roads, places, season, tracks) {
    const rows = land.rows, NC = rows[0].length, NR = rows.length, PW = NC * CW, PH = NR * CW, cell = land.cell || 1;
    const cv = document.createElement('canvas'); cv.width = PW; cv.height = PH; const g = cv.getContext('2d');
    const img = g.createImageData(PW, PH), px = new Uint32Array(img.data.buffer);
    const cellT = (x, y) => { x = Math.max(0, Math.min(NC - 1, x)); y = Math.max(0, Math.min(NR - 1, y)); const ch = rows[y][x]; return TY[ch.toLowerCase()] ?? 3; };
    const cellRiver = (x, y) => x >= 0 && y >= 0 && x < NC && y < NR && /[A-Z]/.test(rows[y][x]);
    const toPx = (x, y) => [(x / cell - land.x0 + 0.5) * CW, (y / cell - land.y0 + 0.5) * CW];
    const win = season === 'winter', aut = season === 'autumn', sum = season === 'summer';
    // 1. ground type per pixel, edges jittered so the land reads hand-drawn, not gridded
    const TP = new Uint8Array(PW * PH);
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const jx = x + (vn(x, y, 7, 1) - 0.5) * 8 + (vn(x, y, 3, 3) - 0.5) * 2, jy = y + (vn(x, y, 7, 2) - 0.5) * 8 + (vn(x, y, 3, 4) - 0.5) * 2;
      TP[y * PW + x] = cellT(Math.floor(jx / CW), Math.floor(jy / CW)); }
    // 2. distances (chebyshev, capped) to sea, to lake, to land
    const dist = test => { const D = new Uint8Array(PW * PH); for (let i = 0; i < D.length; i++) D[i] = test(TP[i]) ? 0 : 30;
      for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) { const i = y * PW + x; let v = D[i]; if (!v) continue; if (x) v = Math.min(v, D[i - 1] + 1); if (y) { v = Math.min(v, D[i - PW] + 1); if (x) v = Math.min(v, D[i - PW - 1] + 1); if (x < PW - 1) v = Math.min(v, D[i - PW + 1] + 1); } D[i] = v; }
      for (let y = PH - 1; y >= 0; y--) for (let x = PW - 1; x >= 0; x--) { const i = y * PW + x; let v = D[i]; if (!v) continue; if (x < PW - 1) v = Math.min(v, D[i + 1] + 1); if (y < PH - 1) { v = Math.min(v, D[i + PW] + 1); if (x < PW - 1) v = Math.min(v, D[i + PW + 1] + 1); if (x) v = Math.min(v, D[i + PW - 1] + 1); } D[i] = v; }
      return D; };
    const dSea = dist(t => t <= 1), dLake = dist(t => t === 2), dLand = dist(t => !isWater(t));
    // 3. base colours
    for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
      const i = y * PW + x, t = TP[i], n = vn(x, y, 3, 7), n2 = vn(x, y, 10, 8); let col;
      if (t <= 1) { const dl = dLand[i], wave = y % 6 === 0 && vn(x, y, 3, 11) > 0.7;
        if (dl === 1) col = vn(x, y, 2, 9) > 0.3 ? B[1] : Wt[3]; else if (dl === 2) col = Wt[2]; else if (dl <= 4 || t === 1) col = n > 0.7 ? Wt[2] : wave ? Wt[2] : Wt[1]; else col = wave ? Wt[1] : Wt[0]; }
      else if (t === 2) { const dl = dLand[i]; if (win) col = dl === 1 ? B[1] : n > 0.6 ? B[0] : Wt[3]; else col = dl === 1 ? Wt[2] : (y % 5 === 0 && vn(x, y, 3, 12) > 0.72) ? Wt[3] : n > 0.8 ? Wt[2] : Wt[1]; }
      else {
        const ds = dSea[i], dk = dLake[i];
        if (ds <= 2 && t !== 6 && t !== 8 && t !== 9) col = ds === 1 ? (n > 0.6 ? Sd[2] : Sd[1]) : (n > 0.5 ? Sd[1] : Sd[0]);
        else if (ds === 1) col = S[1];
        else if (dk === 1 && t !== 6) col = G[0];
        else switch (t) {
          case 3: { const nb = vn(x, y, 6, 17); col = nb < 0.3 ? G[1] : nb > 0.8 ? (sum ? M[1] : aut ? Sd[0] : G[3]) : (sum && n2 > 0.7 ? M[1] : G[2]); break; }
          case 4: { const nb = vn(x, y, 6, 19); col = nb < 0.3 ? G[1] : nb > 0.72 ? M[1] : G[2]; break; }
          case 5: col = n > 0.62 ? G[1] : G[0]; break;
          case 6: col = n2 < 0.3 ? E[1] : n > 0.62 ? S[2] : S[1]; break;
          case 7: col = n < 0.3 ? G[0] : n > 0.75 ? M[1] : M[0]; break;
          case 8: col = n > 0.72 ? E[3] : n < 0.25 ? E[1] : E[2]; break;
          case 9: col = n > 0.6 ? B[2] : n < 0.25 ? B[0] : B[1]; break;
          case 10: col = n > 0.5 ? Sd[2] : Sd[1]; break;
          default: col = G[2]; }
        if (win && t !== 9 && t !== 6 && ds > 2) { const f = vn(x, y, 4, 21), f2 = vn(x, y, 14, 22); if (f2 > 0.55 && f > 0.6) col = f > 0.75 ? B[2] : B[1]; else if (f > 0.8) col = B[0]; }
      }
      px[i] = c(col); }
    // 4. masks for rivers and roads (features keep clear of them)
    const mask = new Uint8Array(PW * PH); // 1 river core, 2 river bank, 4 road core, 8 road edge
    const stamp = (x, y, core, edge) => { const ix = Math.floor(x - 0.5), iy = Math.floor(y - 0.5);
      for (let dy = -1; dy <= 2; dy++) for (let dx = -1; dx <= 2; dx++) { const X = ix + dx, Y = iy + dy; if (X < 0 || Y < 0 || X >= PW || Y >= PH) continue; const k = Y * PW + X; mask[k] |= (dx >= 0 && dx <= 1 && dy >= 0 && dy <= 1) ? core : edge; } };
    const curve = (ax, ay, bx, by, cx, cy, fn) => { const L = Math.hypot(bx - ax, by - ay) + Math.hypot(cx - bx, cy - by), n = Math.max(2, Math.ceil(L * 3)); for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; fn(u * u * ax + 2 * u * t * bx + t * t * cx, u * u * ay + 2 * u * t * by + t * t * cy); } };
    // rivers: join neighbouring river cells (orthogonal first, diagonal only where no orthogonal link), and run them into the lake or sea they reach
    const seenR = new Uint8Array(NC * NR), parent = new Int32Array(NC * NR).fill(-1);
    for (let sy = 0; sy < NR; sy++) for (let sx = 0; sx < NC; sx++) { if (!cellRiver(sx, sy) || seenR[sy * NC + sx]) continue; const qu = [sy * NC + sx]; seenR[qu[0]] = 1;
      for (let qi = 0; qi < qu.length; qi++) { const k = qu[qi], x = k % NC, y = (k / NC) | 0;
        for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]]) { const nx = x + dx, ny = y + dy; if (!cellRiver(nx, ny) || seenR[ny * NC + nx]) continue; if (dx && dy && (cellRiver(x + dx, y) || cellRiver(x, y + dy))) continue; seenR[ny * NC + nx] = 1; parent[ny * NC + nx] = k; qu.push(ny * NC + nx); } } }
    for (let y = 0; y < NR; y++) for (let x = 0; x < NC; x++) { if (!cellRiver(x, y)) continue; let links = 0;
      const link = (x2, y2) => { links++;
        const ax = (x + 0.5) * CW, ay = (y + 0.5) * CW, bx = (x2 + 0.5) * CW, by = (y2 + 0.5) * CW, mx = (ax + bx) / 2, my = (ay + by) / 2, len = Math.hypot(bx - ax, by - ay), o = (h2(x + x2 * 7, y + y2 * 13, 5) - 0.5) * 5;
        curve(ax, ay, mx - (by - ay) / len * o, my + (bx - ax) / len * o, bx, by, (X, Y) => stamp(X, Y, 1, 2)); };
      const pk = parent[y * NC + x]; if (pk >= 0) link(pk % NC, (pk / NC) | 0); else links += [...Array(9)].some((_, j) => j !== 4 && parent[(y + ((j / 3) | 0) - 1) * NC + x + (j % 3) - 1] === y * NC + x) ? 1 : 0;
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const nx = x + dx, ny = y + dy; if (nx >= 0 && ny >= 0 && nx < NC && ny < NR && isWater(cellT(nx, ny))) { link(nx, ny); break; } }
      if (!links) curve((x + 0.2) * CW, (y + 0.3) * CW, (x + 0.6) * CW, (y + 0.4) * CW, (x + 0.8) * CW, (y + 0.7) * CW, (X, Y) => stamp(X, Y, 1, 2)); }
    // roads: smooth Catmull-Rom through the points
    for (const r of roads || []) { const P = r.map(([x, y]) => toPx(x, y)); if (P.length < 2) continue;
      for (let k = 0; k < P.length - 1; k++) { const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(L * 3));
        for (let s = 0; s <= n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t; const f = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3); stamp(f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1]), 4, 8); } } }
    // tracks: one pixel wide, with a shadow below and right (rules 17)
    const dot = (x, y) => { const X = Math.floor(x), Y = Math.floor(y); if (X < 0 || Y < 0 || X >= PW - 1 || Y >= PH - 1) return; mask[Y * PW + X] |= 4; mask[Y * PW + X + 1] |= 8; mask[(Y + 1) * PW + X] |= 8; };
    for (const r of tracks || []) { const P = r.map(([x, y]) => toPx(x, y)); if (P.length < 2) continue;
      for (let k = 0; k < P.length - 1; k++) { const p0 = P[Math.max(0, k - 1)], p1 = P[k], p2 = P[k + 1], p3 = P[Math.min(P.length - 1, k + 2)], L = Math.hypot(p2[0] - p1[0], p2[1] - p1[1]), n = Math.max(2, Math.ceil(L * 3));
        for (let s = 0; s <= n; s++) { const t = s / n, t2 = t * t, t3 = t2 * t; const f = (a, b, cc, d) => 0.5 * (2 * b + (-a + cc) * t + (2 * a - 5 * b + 4 * cc - d) * t2 + (-a + 3 * b - 3 * cc + d) * t3); dot(f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])); } } }
    // 5. features, cell by cell, top to bottom so lower ones overlap
    const put = (x, y, col, allow) => { x |= 0; y |= 0; if (x < 0 || y < 0 || x >= PW || y >= PH) return; const i = y * PW + x; if (mask[i] || (!allow && (isWater(TP[i]) || dSea[i] <= 2 || dLake[i] <= 1))) return; px[i] = c(col); };
    const nearTown = []; for (const p of places || []) { const [X, Y] = toPx(p.x, p.y); nearTown.push([X / CW - 0.5, Y / CW - 0.5, { great: 7, large: 5, town: 4, village: 2.6 }[p.tier] || 3]); }
    const fieldNear = (x, y) => nearTown.some(([X, Y, r]) => Math.hypot(X - x, Y - y) < r);
    const crops = win ? [E[1], B[0], E[1]] : aut ? [Sd[0], E[2], Wd[3], M[1]] : sum ? [Sd[1], M[1], Sd[2], G[3]] : [G[3], E[2], M[1], G[3]];
    const shadeOf = { [G[3]]: G[2], [E[2]]: E[1], [M[1]]: M[0], [Sd[1]]: Sd[0], [Sd[2]]: Sd[1], [Sd[0]]: E[2], [Wd[3]]: Wd[2], [E[1]]: E[0], [B[0]]: E[1] };
    const mCount = (x, y) => { let n = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (cellT(x + dx, y + dy) === 6) n++; return n; };
    const tree = (X, Y, r, ramp) => { for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) { if (dx * dx + dy * dy > r * r + r * 0.8) continue;
        const s = dx + dy; put(X + dx, Y + dy, s <= -r ? (dx === -1 && dy === -1 && r > 1 ? ramp[3] : ramp[2]) : s >= r + 1 ? ramp[0] : ramp[1]); }
      if (win) { put(X - 1, Y - r, B[2]); put(X, Y - r, B[1]); } };
    const autumnRamp = k => k < 0.16 ? [G[0], Wd[2], Wd[3], Au[1]] : k < 0.23 ? [G[0], R[0], R[1], Wd[3]] : k < 0.33 ? [G[0], M[0], M[1], Sd[1]] : null;
    const treeRamp = (x, y) => { const base = [G[0], G[1], G[2], G[3]]; if (aut) return autumnRamp(h2(x, y, 41)) || base; if (win) return [G[0], G[0], G[1], G[2]]; return base; };
    for (let cy = 0; cy < NR; cy++) for (let cx = 0; cx < NC; cx++) {
      const t = cellT(cx, cy), X0 = cx * CW, Y0 = cy * CW, hh = k => h2(cx, cy, k);
      if (t === 3) { // plains: a patchwork of fields near towns, the odd tree out in the grass
        if (fieldNear(cx, cy) && hh(1) < 0.8) { const col = crops[Math.floor(hh(2) * crops.length)], dark = shadeOf[col] || G[1], vert = hh(3) < 0.5;
          for (let y = 0; y < 7; y++) for (let x = 0; x < 7; x++) { const i = (Y0 + y) * PW + X0 + x; if (TP[i] !== 3) continue; put(X0 + x, Y0 + y, ((vert ? x : y) % 2) ? dark : col); }
        } else if (hh(4) < 0.07) tree(X0 + 2 + hh(5) * 4, Y0 + 2 + hh(6) * 4, 2, treeRamp(cx, cy)); }
      else if (t === 5) { // forest: clustered canopies
        const n = 4; for (let k = 0; k < n; k++) { if (h2(cx, cy, 40 + k) < 0.15) continue; const tx = X0 + (k % 2) * 4 + h2(cx, cy, 10 + k) * 5, ty = Y0 + Math.floor(k / 2) * 4 + h2(cx, cy, 20 + k) * 5; tree(tx, ty, h2(cx, cy, 30 + k) < 0.3 ? 1 : 2, treeRamp(cx * 4 + k, cy)); } }
      else if (t === 4) { // hills: soft humps, lit top-left
        if (hh(9) < 0.4) continue; const humps = hh(1) < 0.25 ? 2 : 1; for (let k = 0; k < humps; k++) { const big = humps === 1 && hh(7) < 0.5, hx = X0 + 4 + (humps === 2 ? (k ? 2 : -2) : 0) + Math.round((h2(cx, cy, 2 + k) - 0.5) * 6), hy = Y0 + 5 + (humps === 2 ? (k ? 1 : -1) : 0) + Math.round((h2(cx, cy, 5 + k) - 0.5) * 4), w = humps === 2 ? 3 : big ? 5 : 4, hgt = humps === 2 ? 3 : big ? 4 : 3;
          for (let dx = -w; dx <= w; dx++) { const top = Math.round(hgt * Math.sqrt(Math.max(0, 1 - (dx / (w + 0.5)) ** 2))); for (let dy = 0; dy < top; dy++) { const yy = hy - dy; put(hx + dx, yy, dx < 0 ? (dy >= top - 2 ? G[3] : G[2]) : dx === 0 ? G[2] : (dy === 0 ? G[0] : G[1])); } put(hx + dx, hy + 1, dx >= 0 ? G[0] : G[1]); } } }
      else if (t === 6) { // mountains: one peak per cell, light on the left face, snow on the high ones
        const nm = mCount(cx, cy), H = 3 + Math.round(nm / 2.5) + Math.floor(hh(1) * 3), hw = Math.round(H * (0.6 + hh(4) * 0.3)), ax = X0 + 4 + (cy % 2 ? 4 : 0) + Math.round((hh(2) - 0.5) * 4), base = Y0 + 6 + Math.round(hh(5) * 3), snow = (nm >= 8 && hh(3) < 0.75) || (win && nm >= 5) ? (win ? 0.5 : 0.42) : 0; if (nm >= 6 && hh(8) < 0.22) continue;
        for (let k = 0; k <= H; k++) { const yy = base - H + k, w = Math.round(k * hw / H);
          for (let dx = -w; dx <= w; dx++) { const top = k < H * snow; let col = dx < 0 ? (top ? B[2] : S[3]) : dx === 0 ? (top ? B[1] : S[2]) : (top ? B[0] : S[1]); if (k === H) col = dx < 0 ? S[2] : S[0]; else if (dx === w && w > 0) col = top ? S[2] : S[0]; put(ax + dx, yy, col, true); } } }
      else if (t === 8) { // rocky ground: scattered stones in clusters
        for (let k = 0; k < 3; k++) { if (h2(cx, cy, 50 + k) < 0.25) continue; const sx = X0 + 1 + h2(cx, cy, 60 + k) * 5, sy = Y0 + 1 + h2(cx, cy, 70 + k) * 5; put(sx, sy, S[3]); put(sx + 1, sy, S[2]); put(sx, sy + 1, S[2]); put(sx + 1, sy + 1, S[1]); put(sx + 2, sy + 1, E[1]); put(sx + 1, sy + 2, E[1]); } }
      else if (t === 7) { // bog: pools and tufts
        if (hh(1) < 0.7) { const bx = X0 + 1 + hh(2) * 3, by = Y0 + 2 + hh(3) * 3; for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 4 - dy; dx++) put(bx + dx + dy, by + dy, win ? B[0] : (dx === 0 && dy === 0 ? Wt[2] : Wt[1])); }
        for (let k = 0; k < 3; k++) { const tx = X0 + h2(cx, cy, 80 + k) * 7, ty = Y0 + 1 + h2(cx, cy, 90 + k) * 6; put(tx, ty, M[1]); put(tx, ty + 1, G[0]); put(tx + 1, ty + 1, G[0]); } }
    }
    // 6. paint rivers and roads, bridges where the road crosses water
    for (let i = 0; i < mask.length; i++) { const m = mask[i]; if (!m) continue; const x = i % PW, y = (i / PW) | 0, t = TP[i];
      if (m & 4) px[i] = c((m & 1) || isWater(t) ? (h2(x, y, 3) < 0.5 ? Wd[3] : Wd[2]) : (h2(x >> 1, y >> 1, 77) < 0.18 ? E[3] : h2(x, y, 78) < 0.12 ? Sd[0] : E[2]));
      else if (m & 1) { if (isWater(t)) continue; px[i] = c(win ? (h2(x, y, 4) < 0.3 ? B[1] : Wt[3]) : (h2(x >> 1, y, 5) < 0.12 ? Wt[3] : Wt[2])); }
      else if (m & 8) { if (isWater(t)) { if (m & 2) continue; px[i] = c(Wd[1]); continue; } if (m & 2) continue; const below = mask[i - PW] & 4, right = mask[i - 1] & 4; if (below || right) px[i] = c(E[1]); }
      else if (m & 2) { if (isWater(t)) continue; const up = y > 0 && (mask[i - PW] & 1), left = x > 0 && (mask[i - 1] & 1); if (up || left) px[i] = c(win ? B[0] : Wt[1]); } }
    g.putImageData(img, 0, 0);
    return { cv, PW, PH, cell, x0: land.x0, y0: land.y0, toPx };
  }

  // ---------- sprites ----------
  function sprite(rows, key, outline = K) { const h = rows.length, w = rows[0].length, cv = document.createElement('canvas'); cv.width = w + 3; cv.height = h + 3; const g = cv.getContext('2d');
    const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== '.';
    // drop shadow down-right, then outline, then fill
    g.fillStyle = 'rgba(12,10,16,.45)'; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (filled(x, y)) g.fillRect(x + 2, y + 2, 1, 1);
    if (outline) { g.fillStyle = outline; for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) g.fillRect(x + 1, y + 1, 1, 1); }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const ch = rows[y][x]; if (ch === '.') continue; g.fillStyle = key[ch] || '#f0f'; g.fillRect(x + 1, y + 1, 1, 1); }
    return { cv, w: w + 3, h: h + 3, ax: (w + 2) / 2, ay: (h + 2) / 2 }; }
  const HK = { a: R[2], b: R[1], c: R[0], w: B[2], x: B[0], d: Wd[0], t: Sd[2], u: Sd[0], s: S[3], q: S[2], z: S[1], g: Au[2], o: Au[1], k: K, e: Wd[2], f: Wd[3], n: G[2], m: G[1], j: E[2], i: E[1], y: B[1] };
  const TOWN = {
    village: sprite([
      '.tu......',
      'ttuu.tu..',
      'wdxxttuu.',
      '....wdxx.'], HK),
    town: sprite([
      '..ab..ab...',
      '.aabbaabb..',
      '.wdxxwdxx..',
      'ab..ab..ab.',
      'aabbaabbaab',
      'wdxxwdxxwdx'], HK),
    large: sprite([
      'sqqqqqqqqqz',
      'q.ab..ab..z',
      'qaabbaabb.z',
      'qwdxxwdxx.z',
      'q..ab..ab.z',
      'q.aabbaabbz',
      'q.wdxxwdxxz',
      'sqqqqkqqqqz'], HK),
    great: sprite([
      'ss.....g.....ss',
      'sqqqqq.so.qqqqz',
      'q..ab.sqqz.ab.z',
      'q.aabbsqqzaabbz',
      'q.wdxxsdqzwdxxz',
      'qab..ab..ab...z',
      'aabbaabbaabb..z',
      'wdxxwdxxwdxxabz',
      'q..ab..ab..aabb',
      'q.aabbaabb.wdxx',
      'ss.wdxxwdxx..ss',
      'zzqqqqqkqqqqqzz'], HK),
  };
  // ---------- town icons in the style of the town's main people (the owner's concept art) ----------
  // Roduro: clustered dark grown-stone domes and barrel vaults, ringed round doors, amber windows, mossy tops; a great city is a mound of domes under an amber crystal crown.
  // Qotiro: grey stepped block houses, flat roofs, outside stairs, rust awnings. Horaro: dark wicker egg domes on stilts (over water on the coast). Tadoro: pale tents.
  const normPeople = p => { const s = String(p || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase(); return s.startsWith('qot') ? 'Qotiro' : s.startsWith('hor') ? 'Horaro' : s.startsWith('tad') ? 'Tadoro' : 'Roduro'; };
  const TK = { a: S[3], b: S[2], c: S[1], d: S[0], m: G[2], n: G[1], l: M[1], o: Au[2], p: Au[1], q: Au[0], r: Wd[2], s: Wd[0], t: Wd[1], u: B[0], v: B[1], w: B[2], x: R[2], y: R[1], z: R[0], e: Wt[2], f: Wt[3], g: Wt[1], h: V[2], i: V[1], j: E[1], k: K, A: '#b4bcc6', M: M[0] };
  function mkGrid(w, h) { const g = [...Array(h)].map(() => Array(w).fill('.'));
    return { w, h, set(x, y, ch) { x = Math.floor(x); y = Math.floor(y); if (x >= 0 && y >= 0 && x < w && y < h && ch) g[y][x] = ch; }, get(x, y) { return x >= 0 && y >= 0 && x < w && y < h ? g[y][x] : '.'; }, rows: () => g.map(r => r.join('')) }; }
  // a round-topped plank door with a ring of pale stone round it and a dark groove beyond
  function rDoor(G, cx, by, dw, dh) { const x0 = Math.round(cx - dw / 2), cells = [];
    for (let y = by - dh; y < by; y++) for (let x = x0; x < x0 + dw; x++) { if (dw >= 2 && dh >= 3 && y === by - dh && (x === x0 || x === x0 + dw - 1)) continue; cells.push([x, y]); }
    const isD = (x, y) => cells.some(([a, b]) => a === x && b === y);
    for (let y = by - dh - 2; y < by; y++) for (let x = x0 - 2; x < x0 + dw + 2; x++) { if (isD(x, y) || G.get(x, y) === '.') continue; let d = 9; for (const [a, b] of cells) d = Math.min(d, Math.max(Math.abs(a - x), Math.abs(b - y))); if (d === 1) G.set(x, y, y < by - 1 || dw >= 2 ? 'a' : 'b'); else if (d === 2 && dh >= 3) G.set(x, y, 'd'); }
    for (const [x, y] of cells) G.set(x, y, (x + y) % 2 && dw >= 2 ? 't' : 's'); }
  function rDome(G, cx, by, rx, ry, o = {}) {
    for (let y = Math.floor(by - ry); y < by; y++) for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - by) / ry, r2 = dx * dx + dy * dy; if (r2 > 1.02) continue;
      let ch = dx < -0.4 ? 'b' : dx > 0.45 ? 'd' : 'c';
      if (o.grain !== false && rx >= 3) { const rr = Math.hypot(x + 0.5 - cx, (y + 0.5 - by) * 1.15); if (Math.floor(rr) % 3 === 0 && rr > 2.5) ch = ch === 'b' ? 'a' : ch === 'c' ? 'b' : 'c'; }
      if (ry > 6 && dx < 0.3 && dy > -0.8 && h2(x >> 1, y, 19 + (o.s | 0)) < 0.08) ch = 'M'; // moss streaks on a big mound
      G.set(x, y, ch); }
    for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) { const dx = (x + 0.5 - cx) / rx; if (Math.abs(dx) > 0.92) continue; // moss along the skyline
      const y0 = Math.ceil(by - ry * Math.sqrt(Math.max(0, 1 - dx * dx)) - 0.5), hm = h2(x, y0, 9 + (o.s | 0)); if (hm < 0.7) G.set(x, y0, dx < 0.1 ? 'l' : 'M'); if (hm < 0.25 && ry > 4) G.set(x, y0 + 1, 'M'); }
    if (o.door) rDoor(G, cx + (o.doorDx || 0), by, o.door[0], o.door[1]);
    for (const [x, y] of o.win || []) { G.set(x, y, 'o'); if (G.get(x, y + 1) !== '.' && o.tall) G.set(x, y + 1, 'p'); } }
  function rVault(G, x0, by, w, h, o = {}) { // a barrel vault side-on: a long loaf, ringed arch door at the right end
    for (let y = by - h; y < by; y++) for (let x = x0; x < x0 + w; x++) { const fy = by - 1 - y, rl = h - 1, end = Math.min(x - x0, x0 + w - 1 - x);
      if (end < rl && Math.hypot(rl - end, fy) > rl + 0.4 && fy > 0) continue;
      let ch = x === x0 ? 'b' : x >= x0 + w - 2 ? 'd' : 'c'; if ((fy === h - 1 && h2(x, y, 6) < 0.75) || (fy === h - 2 && h2(x, y, 7) < 0.3)) ch = x < x0 + w * 0.6 ? 'l' : 'M'; else if (fy === h - 2 && ch === 'c') ch = 'b';
      G.set(x, y, ch); }
    if (o.door) rDoor(G, x0 + w - 2.5, by, o.door[0], o.door[1]);
    for (const [x, y] of o.win || []) G.set(x, y, 'o'); }
  function crystal(G, cx, top) { [[0, 0, 'o'], [0, 1, 'o'], [-1, 1, 'p'], [1, 1, 'q'], [0, 2, 'p'], [-1, 2, 'o'], [1, 2, 'p'], [-2, 2, 'p'], [2, 2, 'q'], [-1, 3, 'p'], [0, 3, 'q'], [1, 3, 'q']].forEach(([dx, dy, c]) => G.set(cx + dx, top + dy, c)); }
  // Qotiro: a block with a flat roof seen from above (light strip), big stones with pale joints, shade on the right face
  function qBlock(G, x0, by, w, h, o = {}) {
    for (let y = by - h; y < by; y++) for (let x = x0; x < x0 + w; x++) { const fy = by - 1 - y; let ch;
      if (fy === h - 1) ch = 'A'; else if (fy === h - 2 && o.roof2) ch = 'a';
      else { ch = x >= x0 + w - 1 ? 'c' : 'b'; if ((fy % 2 === 1) && ((x + (fy >> 1) * 2) % 3 === 0)) ch = x >= x0 + w - 1 ? 'd' : 'c'; }
      G.set(x, y, ch); }
    for (const [x, y] of o.win || []) G.set(x, y, 'o');
    if (o.door) { const dx = o.door; G.set(dx, by - 1, 's'); G.set(dx, by - 2, 's'); G.set(dx, by - 3, 'A'); if (o.sun) G.set(dx, by - 4, 'p'); } }
  function qStairs(G, x, by, n, dir) { for (let k = 0; k < n; k++) { G.set(x + k * dir, by - 1 - k, 'a'); G.set(x + k * dir, by - k, 'd'); } }
  function qAwning(G, x0, y, w) { for (let x = x0; x < x0 + w; x++) G.set(x, y, 'x'); for (let x = x0 + 1; x < x0 + w; x++) G.set(x, y + 1, 'y'); G.set(x0, y + 1, 't'); G.set(x0 + w - 1, y + 2, 't'); }
  // Horaro: an egg of dark basket weave on stilts, a plank deck, water under it on the coast
  function hEgg(G, cx, by, rx, ry, legs, coast, o = {}) { const base = by - legs - 1;
    if (coast) for (let y = by - 2; y < by; y++) for (let x = Math.floor(cx - rx - 1); x < Math.ceil(cx + rx + 1); x++) G.set(x, y, y === by - 2 ? ((x & 1) ? 'f' : 'e') : ((x + 1) % 3 ? 'e' : 'g'));
    else for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) G.set(x, by - 1, h2(x, by, 3) < 0.5 ? 'c' : 'd');
    for (let y = base + 1; y < by - (coast ? 2 : 1); y++) for (let x = Math.floor(cx - rx + 0.5); x < Math.ceil(cx + rx - 0.5); x++) G.set(x, y, coast ? 'g' : 'd'); // dark under the deck so the stilts read
    for (let k = 0; k < 3; k++) { const lx = Math.round(cx - rx + 1 + k * (rx - 1)); for (let y = base + 1; y < by - (coast ? 1 : 0); y++) G.set(lx, y, k === 0 ? 'a' : 'b'); }
    for (let x = Math.floor(cx - rx - 0.5); x < Math.ceil(cx + rx + 0.5); x++) G.set(x, base, x < cx ? 'r' : 't');
    for (let y = Math.floor(base - ry); y < base; y++) for (let x = Math.floor(cx - rx); x < Math.ceil(cx + rx); x++) { const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - base) / ry; if (dx * dx + dy * dy > 1.02) continue;
      const strand = (x + (y % 2) * 2) % 4 !== 0; let ch = strand ? (y % 2 ? 'j' : 't') : 'd'; if (strand && dx < -0.25 && dy < -0.35 && h2(x, y, 5) < 0.6) ch = 'r'; if (dx > 0.55 && strand) ch = 's'; G.set(x, y, ch); }
    if (o.door) { G.set(Math.round(cx + rx * 0.35), base - 1, 'k'); G.set(Math.round(cx + rx * 0.35), base - 2, 'k'); }
    if (o.win) G.set(Math.round(cx - rx * 0.35), base - 2, 'o');
    if (o.ladder) for (let y = base + 1; y < by - 1; y++) G.set(Math.round(cx + rx), y, 'r'); }
  function tTent(G, cx, by, hw, h) { for (let y = by - h; y < by; y++) { const half = Math.round((y - (by - h) + 1) / h * hw); for (let x = cx - half; x <= cx + half; x++) G.set(x, y, x < cx ? 'w' : x === cx ? 'v' : 'u'); }
    G.set(cx, by - h - 1, 't'); G.set(cx, by - 1, 'j'); G.set(cx, by - 2, 'j'); if (h >= 4) { G.set(cx - 2, by - 2, 'i'); G.set(cx + 1, by - 3, 'i'); } if (h >= 6) { G.set(cx - 1, by - 4, 'i'); G.set(cx + 2, by - 2, 'i'); } }
  function townGrid(people, tier, coast) {
    let G;
    if (people === 'Qotiro') {
      if (tier === 'village') { G = mkGrid(10, 7); qBlock(G, 0, 7, 5, 5, { door: 1, win: [[3, 4]] }); qBlock(G, 5, 7, 5, 4, { door: 7, win: [[6, 5]] }); qAwning(G, 6, 1, 4); qStairs(G, 4, 7, 0, 1); }
      else if (tier === 'town') { G = mkGrid(13, 9); qBlock(G, 2, 6, 5, 3); qBlock(G, 0, 9, 8, 5, { door: 2, sun: 1, win: [[5, 6], [6, 6]] }); qStairs(G, 8, 9, 4, 1); qBlock(G, 9, 9, 4, 4, { win: [[10, 7]] }); qAwning(G, 3, 1, 4); }
      else if (tier === 'large') { G = mkGrid(15, 11); qBlock(G, 4, 5, 5, 3, { win: [[6, 3]] }); qBlock(G, 2, 8, 10, 4, { win: [[4, 6], [7, 6], [9, 6]] }); qBlock(G, 0, 11, 15, 4, { door: 7, sun: 1, win: [[2, 9], [4, 9], [10, 9], [12, 9]] }); qStairs(G, 12, 8, 3, 1); qAwning(G, 9, 1, 4); qAwning(G, 0, 4, 3); }
      else { G = mkGrid(17, 14); qBlock(G, 6, 4, 5, 3, { win: [[8, 2]] }); qBlock(G, 4, 7, 9, 4, { win: [[6, 5], [8, 5], [10, 5]] }); qBlock(G, 2, 10, 13, 4, { win: [[4, 8], [6, 8], [10, 8], [12, 8]] }); qBlock(G, 0, 14, 17, 4, { door: 8, sun: 1, win: [[2, 12], [4, 12], [6, 12], [11, 12], [13, 12], [15, 12]] }); qStairs(G, 14, 10, 3, 1); qStairs(G, 2, 10, 3, -1); qAwning(G, 11, 1, 4); qAwning(G, 1, 5, 3); }
    } else if (people === 'Horaro') { // a land village of Roduro domes with the Horaro stilt huts out over the water beside it (never stilts on dry land)
      if (tier === 'village') { G = mkGrid(13, 8); rDome(G, 3, 8, 3, 5, { door: [1, 2], win: [[1, 5]], s: 11 }); hEgg(G, 9.5, 8, 2.5, 2.5, 3, true, { win: 1, door: 1, ladder: 1 }); }
      else if (tier === 'town') { G = mkGrid(16, 10); rVault(G, 0, 7, 6, 4, { win: [[2, 5]] }); rDome(G, 4, 10, 3.5, 6, { door: [1, 3], win: [[3, 6]], s: 12 }); hEgg(G, 10.5, 10, 2.5, 2.5, 3, true, { win: 1, door: 1, ladder: 1 }); hEgg(G, 14.5, 10, 1.5, 2, 3, true, {}); }
      else if (tier === 'large') { G = mkGrid(18, 12); rDome(G, 3, 8, 3, 4.5, { win: [[3, 6]], s: 13 }); rDome(G, 6, 12, 4.5, 8, { door: [2, 3], win: [[5, 6], [8, 7]], s: 14 }); hEgg(G, 12.5, 12, 3, 3, 3, true, { win: 1, door: 1, ladder: 1 }); hEgg(G, 16.5, 12, 1.5, 2.5, 3, true, {}); }
      else { G = mkGrid(20, 15); rDome(G, 2.5, 11, 2.5, 4.5, { win: [[2, 9]], s: 15 }); rDome(G, 7, 15, 5.5, 10.5, { door: [2, 3], win: [[6, 6], [9, 8], [4, 10]], s: 16 }); crystal(G, 6, 1); hEgg(G, 14.5, 15, 3, 3.5, 3, true, { win: 1, door: 1, ladder: 1 }); hEgg(G, 18.5, 15, 1.5, 2.5, 3, true, {}); }
    } else if (people === 'Tadoro') {
      if (tier === 'village') { G = mkGrid(10, 6); tTent(G, 3, 6, 3, 4); tTent(G, 7, 6, 2, 3); }
      else if (tier === 'town') { G = mkGrid(13, 8); tTent(G, 6, 5, 2, 3); tTent(G, 3, 8, 3, 4); tTent(G, 9, 8, 3, 5); }
      else if (tier === 'large') { G = mkGrid(15, 10); tTent(G, 4, 6, 3, 4); tTent(G, 10, 6, 3, 4); tTent(G, 7, 10, 4, 6); tTent(G, 2, 10, 2, 3); tTent(G, 13, 10, 2, 3); }
      else { G = mkGrid(17, 13); tTent(G, 8, 6, 3, 5); tTent(G, 3, 9, 3, 4); tTent(G, 13, 9, 3, 4); tTent(G, 8, 13, 5, 7); tTent(G, 2, 13, 2, 3); tTent(G, 14, 13, 2, 3); }
    } else { // Roduro
      if (tier === 'village') { G = mkGrid(10, 7); rDome(G, 7.5, 7, 2.5, 3.5, { win: [[7, 5]], s: 1 }); rDome(G, 3.2, 7, 3.2, 5.5, { door: [1, 2], win: [[1, 4]], s: 2 }); }
      else if (tier === 'town') { G = mkGrid(13, 9); rVault(G, 4, 6, 8, 4, { win: [[6, 4], [9, 4]] }); rDome(G, 3.5, 9, 3.5, 6.5, { door: [1, 3], win: [[1, 5]], s: 3 }); rDome(G, 10, 9, 3, 4.5, { win: [[9, 7], [11, 7]], s: 4 }); }
      else if (tier === 'large') { G = mkGrid(15, 11); rVault(G, 0, 8, 6, 4, { win: [[2, 6]] }); rDome(G, 12, 8, 3, 5, { win: [[12, 5]], s: 5 }); rDome(G, 7.5, 11, 4.5, 8.5, { door: [2, 3], win: [[6, 4], [9, 5]], s: 6 }); rVault(G, 0, 11, 4, 3, { win: [[1, 9]] }); rDome(G, 13, 11, 2.5, 3.5, { win: [[13, 9]], s: 7 }); }
      else { G = mkGrid(17, 15); rDome(G, 2.5, 15, 2.5, 5, { win: [[1, 12], [3, 12], [1, 14], [3, 13]], grain: false, s: 8 }); rDome(G, 14.5, 15, 2.5, 5, { win: [[14, 12], [16, 12], [14, 13], [16, 14]], grain: false, s: 9 });
        rDome(G, 8.5, 15, 6, 11.5, { door: [2, 3], win: [[8, 5], [6, 8], [11, 8], [4, 11], [13, 11]], s: 10 }); crystal(G, 8, 0); G.set(5, 12, 'o'); G.set(12, 12, 'o'); }
    }
    return G.rows();
  }
  const townSprites = {};
  const townSprite = (people, tier, coast) => { const P0 = normPeople(people), P = P0 === 'Horaro' && !coast ? 'Roduro' : P0, T = TOWN[tier] ? tier : 'village', key = P + T + (coast && P === 'Horaro' ? 'c' : ''); return townSprites[key] || (townSprites[key] = sprite(townGrid(P, T, !!coast), TK)); };
  const SK = { a: S[3], b: S[2], c: S[1], d: SH, e: E[3], f: E[2], g: E[1], h: G[3], i: G[2], j: G[1], k: K, l: B[2], m: B[1], n: B[0], o: Wt[3], p: Wt[2], q: T[2], r: T[1], s: R[2], t: R[1], u: Wd[3], v: Wd[1], w: V[2], x: V[1], y: Au[2] };
  const SITE = {
    barrow: ['..hhh..', '.hiiij.', 'hiiiiij', 'iiidjjj', 'jjjdjjj'],
    den: ['..aab..', '.abbbc.', 'abbddcc', 'bbdddcc', 'bmdddmc', 'cccccc.'],
    cave: ['..aab..', '.abbbc.', 'abdddcc', 'bbdddcc', 'bbdddcc'],
    seacave: ['..aab..', '.abbbc.', 'abdddcc', 'bbdddcc', 'opppppo'],
    shrine: ['.q...q.', '.r.q.r.', '.r.r.r.', '.r.r.r.', 'bbbbbbb'],
    delve: ['uuuuuuu', 'v.....v', 'vdddddv', 'vdddddv', 'vdddddv'],
    tower: ['.abab.', '.abbc.', '.ab.c.', '.abbc.', '.adbc.', 'aabbcc'],
    homestead: ['.....t.', 'm.m.tt.', 'mmm.nnn', 'n.n.n.n', 'nnn.ndn'],
    zone: ['.wxjx..', 'wxjjjx.', 'xjjixjx', '.xjjjx.', '..vxv..', '.x.v.x.'],
    camp: ['...t...', '..tts..', '.ttdss.', 'ttddds.', 'uvvvvvu'],
    battle: ['m.....m', '.m...m.', '..m.m..', '...m...', '..v.v..', '.v...v.'],
  };
  const siteKind = x => { const t = (x.type || '').toLowerCase(), k = (x.kind || '').toLowerCase();
    if (t === 'barrow') return 'barrow'; if (t === 'den') return 'den'; if (t === 'seacave' || k.includes('sea cave')) return 'seacave'; if (t === 'cave') return 'cave'; if (t === 'shrine') return 'shrine'; if (t === 'delve') return 'delve';
    if (t === 'imperial' || t === 'ward' || k.includes('tower')) return 'tower'; if (t === 'homestead') return 'homestead'; if (t === 'zone') return 'zone'; if (t === 'camp') return 'camp'; if (t === 'battlefield') return 'battle'; return 'cave'; };
  const siteSprites = {}; const siteSprite = (kind, state) => { const key = kind + state; if (siteSprites[key]) return siteSprites[key];
    let key2 = SK; if (state === 'cleared') { key2 = {}; for (const k in SK) { const [r, g, b] = hex(SK[k]), l = Math.round((r * 0.3 + g * 0.59 + b * 0.11) * 0.75 + 30); key2[k] = '#' + [l, l, l].map(v => Math.min(255, v).toString(16).padStart(2, '0')).join(''); } }
    return siteSprites[key] = sprite(SITE[kind], key2, state === 'hostile' ? R[2] : state === 'cleared' ? S[1] : K); };
  const FOE = sprite(['.kk.', 'krrk', '.rr.', 'kddk', '.kk.'], { k: K, r: R[2], d: R[1] });  /* a party hunting the company (rules 38) */
  const HERO = sprite(['.kk.', 'kssk', '.ss.', 'tsst', '.vv.'], { k: Sk[1], s: R[2], t: R[1], v: Wd[1] });
  const FLAG = sprite(['vss..', 'vssss', 'vsss.', 'v....', 'v....', 'v....'], { v: Wd[1], s: R[2] });

  // ---------- the map object ----------
  function create(canvas) {
    const ctx = canvas.getContext('2d'); canvas.style.touchAction = 'none'; canvas.style.display = 'block';
    const st = { land: null, roads: [], tracks: [], places: [], sites: [], hunters: [], here: null, dest: null, marks: [], season: 'spring' };
    let fogCv = null, fogVer = -1, terr = null, bakeKey = '', graph = null, dpr = 1, cw = 0, ch = 0, view = { x: 0, y: 0, z: 16 }, started = false, anim = 0, labels = [], raf = 0;
    const wm = { onTap: null };

    const zMin = () => terr ? Math.min(cw / (terr.PW / CW), ch / (terr.PH / CW)) * 0.95 : 2, zMax = () => 40;
    const snapZ = z => { const s = z * dpr / CW; if (s >= 1) return Math.max(1, Math.round(s)) * CW / dpr; return z; };
    const clampV = () => { if (!terr) return; view.z = Math.max(zMin(), Math.min(zMax(), view.z)); view.x = terr.PW * ppt() <= cw ? terr.PW / 2 : Math.max(0, Math.min(terr.PW, view.x)); view.y = terr.PH * ppt() <= ch ? terr.PH / 2 : Math.max(0, Math.min(terr.PH, view.y)); };
    const ppt = () => view.z / CW; // css px per terrain px
    const toScr = (X, Y) => [(X - view.x) * ppt() + cw / 2, (Y - view.y) * ppt() + ch / 2];
    const fromScr = (sx, sy) => [(sx - cw / 2) / ppt() + view.x, (sy - ch / 2) / ppt() + view.y];
    const mp = q => terr.toPx(q.x, q.y);
    const req = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; draw(); }); };

    function rebake() { if (!st.land || !st.land.rows || !st.land.rows.length) return; const key = [st.land.x0, st.land.y0, st.land.cell, st.land.rows.length, st.land.rows[0].length, st.land.rows[0], st.land.rows[st.land.rows.length >> 1], (st.roads || []).length, (st.tracks || []).length, st.season, (st.places || []).map(p => p.name + p.x + p.y + p.tier).join('|')].join('/');
      if (key === bakeKey) return; bakeKey = key; terr = bake(st.land, st.roads, st.places, st.season, st.tracks); buildGraph(); }

    // road network, for routing the planned line along the roads
    function buildGraph() { graph = null; if (!st.roads || !st.roads.length) return; const nodes = [], adj = [], rid = [];
      const add = (x, y, r) => { for (let i = 0; i < nodes.length; i++) if (Math.abs(nodes[i][0] - x) < 0.3 && Math.abs(nodes[i][1] - y) < 0.3) return i; nodes.push([x, y]); adj.push([]); rid.push(r); return nodes.length - 1; };
      const edge = (a, b) => { if (a === b) return; const d = Math.hypot(nodes[a][0] - nodes[b][0], nodes[a][1] - nodes[b][1]); adj[a].push([b, d]); adj[b].push([a, d]); };
      st.roads.forEach((r, ri) => { let prev = -1; for (const [x, y] of r) { const i = add(x, y, ri); if (prev >= 0) edge(prev, i); prev = i; } });
      for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (rid[i] !== rid[j] && Math.hypot(nodes[i][0] - nodes[j][0], nodes[i][1] - nodes[j][1]) < 1.6) edge(i, j);
      graph = { nodes, adj }; }
    function route(a, b) { const straight = [[a.x, a.y], [b.x, b.y]]; if (b.path && b.path.length > 1) { if (a.u != null) return [[a.x, a.y], ...b.path.slice(Math.floor(a.u + 1e-6) + 1)]; let k = 0, kd = 1e9; for (let i = 0; i < b.path.length - 1; i++) { const [px, py] = b.path[i], [qx, qy] = b.path[i + 1], vx = qx - px, vy = qy - py, t = Math.max(0, Math.min(1, ((a.x - px) * vx + (a.y - py) * vy) / (vx * vx + vy * vy || 1))), d = Math.hypot(px + vx * t - a.x, py + vy * t - a.y); if (d < kd) { kd = d; k = i; } } return [[a.x, a.y], ...b.path.slice(k + 1)]; }   /* the game's own path: what you see is where the company goes */ if (!graph) return straight; const near = q => { let bi = -1, bd = 1e9; graph.nodes.forEach(([x, y], i) => { const d = Math.hypot(x - q.x, y - q.y); if (d < bd) { bd = d; bi = i; } }); return [bi, bd]; };
      const [s, ds] = near(a), [t, dt] = near(b); if (s < 0 || ds > 3 || dt > 3) return straight; const N = graph.nodes.length, D = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), seen = new Uint8Array(N); D[s] = 0;
      for (;;) { let u = -1, bd = Infinity; for (let i = 0; i < N; i++) if (!seen[i] && D[i] < bd) { bd = D[i]; u = i; } if (u < 0 || u === t) break; seen[u] = 1; for (const [v, w] of graph.adj[u]) if (D[u] + w < D[v]) { D[v] = D[u] + w; prev[v] = u; } }
      if (!isFinite(D[t]) || D[t] > 3 * Math.hypot(a.x - b.x, a.y - b.y) + 4) return straight; const path = []; for (let u = t; u >= 0; u = prev[u]) path.push(graph.nodes[u]); path.reverse(); return [[a.x, a.y], ...path, [b.x, b.y]]; }

    const labSide = {};
    function draw() {
      if (!cw || !ch) return; ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = Wt[0]; ctx.fillRect(0, 0, canvas.width, canvas.height); if (!terr) return;
      const s = view.z * dpr / CW, ox = Math.round(canvas.width / 2 - view.x * s), oy = Math.round(canvas.height / 2 - view.y * s);
      ctx.imageSmoothingEnabled = s < 1; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(terr.cv, ox, oy, terr.PW * s, terr.PH * s); ctx.imageSmoothingEnabled = false;
      // fog over the country the company has not seen yet (one soft pixel per map cell)
      if (st.fog && st.fog.data) { const F = st.fog; if (!fogCv || fogVer !== F.ver) { fogVer = F.ver; fogCv = fogCv || document.createElement('canvas'); fogCv.width = F.cols; fogCv.height = F.rows; const fx = fogCv.getContext('2d'), im = fx.createImageData(F.cols, F.rows);
          for (let i = 0; i < F.cols * F.rows; i++) { if (F.data[i]) continue; im.data[i * 4] = 24; im.data[i * 4 + 1] = 19; im.data[i * 4 + 2] = 15; im.data[i * 4 + 3] = 205; } fx.putImageData(im, 0, 0); }
        const [ax, ay] = terr.toPx(-F.cell / 2, -F.cell / 2), [bx, by] = terr.toPx((F.cols - .5) * F.cell, (F.rows - .5) * F.cell);
        ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(fogCv, ox + ax * s, oy + ay * s, (bx - ax) * s, (by - ay) * s); ctx.imageSmoothingEnabled = false; }
      // overlay in css px; snap so sprites stay crisp
      const toS = q => { const [X, Y] = mp(q); return [(ox + X * s) / dpr, (oy + Y * s) / dpr]; };
      const iscale = Math.max(1, Math.round(dpr * Math.max(0.7, Math.min(2.6, view.z / 9)))); // device px per sprite px
      const blit = (sp, x, y) => { const X = Math.round(x * dpr - sp.ax * iscale), Y = Math.round(y * dpr - sp.ay * iscale); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(sp.cv, X, Y, sp.w * iscale, sp.h * iscale); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); return [X / dpr, Y / dpr, sp.w * iscale / dpr, sp.h * iscale / dpr]; };
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const boxes = []; // things labels must not cover
      // planned route
      if (st.here && st.dest) { const pts = route(st.here, st.dest).map(([x, y]) => toS({ x, y })).reverse(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const [w, col, dash] of [[6, 'rgba(20,18,27,.7)', [0.1, 9]], [3.2, Au[2], [0.1, 9]]]) { ctx.setLineDash(dash); ctx.lineWidth = w; ctx.strokeStyle = col; ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.stroke(); }
        ctx.setLineDash([]); const [dx, dy] = toS(st.dest); ctx.lineWidth = 2.5; ctx.strokeStyle = K; ctx.beginPath(); ctx.arc(dx, dy, 11, 0, 7); ctx.stroke(); ctx.lineWidth = 1.5; ctx.strokeStyle = Au[2]; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.arc(dx, dy, 11, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
      // sites
      const marks = new Set(st.marks || []), pts = [];
      for (const x of st.sites || []) { const [sx, sy] = toS(x); const state = x.cleared ? 'cleared' : x.hostile ? 'hostile' : 'plain'; if (sx < -40 || sy < -40 || sx > cw + 40 || sy > ch + 40) { pts.push({ n: x.name, x: sx, y: sy, site: 1 }); continue; }
        boxes.push({ b: blit(siteSprite(siteKind(x), state), sx, sy), n: x.name, rank: 5 }); pts.push({ n: x.name, x: sx, y: sy, site: 1, kind: x.kind }); }
      // towns
      const order = { great: 0, large: 1, town: 2, village: 3 };
      for (const p of [...(st.places || [])].sort((a, b) => order[b.tier] - order[a.tier])) { const [sx, sy] = toS(p); pts.push({ n: p.name, x: sx, y: sy, tier: p.tier }); if (sx < -60 || sy < -60 || sx > cw + 60 || sy > ch + 60) continue; boxes.push({ b: blit(townSprite(p.people, p.tier, p.coast), sx, sy), n: p.name, rank: order[p.tier] }); }
      // quest marks: a ring and a red pennant
      for (const q of pts) if (marks.has(q.n)) { ctx.lineWidth = 4; ctx.strokeStyle = K; ctx.beginPath(); ctx.arc(q.x, q.y, 17, 0, 7); ctx.stroke(); ctx.lineWidth = 2.2; ctx.strokeStyle = R[2]; ctx.beginPath(); ctx.arc(q.x, q.y, 17, 0, 7); ctx.stroke();
        boxes.push({ b: blit(FLAG, q.x + 12, q.y - 20), n: q.n, rank: -1 }); }
      // parties hunting the company: a dark red figure in a red ring; one only your scouts have seen is drawn faint
      for (const h of st.hunters || []) { const [fx2, fy2] = toS(h); if (fx2 < -30 || fy2 < -30 || fx2 > cw + 30 || fy2 > ch + 30) continue; ctx.globalAlpha = h.seen ? 1 : .55; ctx.lineWidth = 5; ctx.strokeStyle = K; ctx.beginPath(); ctx.arc(fx2, fy2, 11, 0, 7); ctx.stroke(); ctx.lineWidth = 2.6; ctx.strokeStyle = R[2]; ctx.beginPath(); ctx.arc(fx2, fy2, 11, 0, 7); ctx.stroke();
        boxes.push({ b: blit(FOE, fx2, fy2), n: h.name, rank: -1 }); pts.push({ n: h.name, x: fx2, y: fy2, foe: 1 }); ctx.globalAlpha = 1; }
      // the player
      if (st.here) { const [hx, hy] = toS(st.here), own = boxes.find(o => o.n === st.here.name && o.rank < 5), hr = Math.max(15, own ? Math.hypot(own.b[2], own.b[3]) / 2 - 1 : 0); ctx.lineWidth = 6; ctx.strokeStyle = K; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.stroke(); ctx.lineWidth = 3.2; ctx.strokeStyle = Au[2]; ctx.beginPath(); ctx.arc(hx, hy, hr, 0, 7); ctx.stroke();
        if (st.here.colour) { const fx = Math.round(hx + hr * 0.72 + 9), fy = Math.round(hy + hr * 0.72 - 22); ctx.fillStyle = K; ctx.fillRect(fx - 1, fy - 1, 17, 11); ctx.fillRect(fx - 1, fy - 1, 4, 24); ctx.fillStyle = st.here.colour; ctx.fillRect(fx + 1, fy + 1, 13, 7); } /* the company's colour on a pennant */
        const b = blit(HERO, hx + hr * 0.72, hy + hr * 0.72); boxes.push({ b: [hx - hr - 3, hy - hr - 3, hr * 2 + 6, hr * 2 + 6], n: st.here.name || '\u0000here', rank: -1 }, { b, n: st.here.name || '\u0000here', rank: -1 }); }
      // labels: priority order, never overlapping each other or the icons; villages give way first
      labels = []; const placed = [], hit = (a, b) => a[0] < b[0] + b[2] && a[0] + a[2] > b[0] && a[1] < b[1] + b[3] && a[1] + a[3] > b[1];
      const atName = st.here && st.here.name, destName = st.dest && st.dest.name;
      const L = [];
      for (const p of st.places || []) L.push({ n: p.name, x: 0, y: 0, pri: (p.name === atName ? -3 : p.name === destName ? -2 : marks.has(p.name) ? -1 : 0) * 10 + order[p.tier], size: { great: 17, large: 15.5, town: 14, village: 12.5 }[p.tier] || 13, r: { great: 16, large: 14, town: 11, village: 9 }[p.tier] || 9, q: p, kind: 'place' });
      if (view.z >= 22) for (const x of st.sites || []) L.push({ n: x.name, pri: marks.has(x.name) || x.name === destName ? -5 : 8, size: 12, r: 9, q: x, kind: 'site', it: 1 });
      else for (const x of st.sites || []) if (marks.has(x.name) || x.name === destName) L.push({ n: x.name, pri: -5, size: 12, r: 9, q: x, kind: 'site', it: 1 });
      for (const h of st.hunters || []) L.push({ n: h.name, pri: -6, size: 12, r: 11, q: h, kind: 'site', it: 1 });  /* hunters are always named */
      L.sort((a, b) => a.pri - b.pri);
      const occ = boxes.map(o => ({ ...o, b: [o.b[0] + 2, o.b[1] + 2, o.b[2] - 4, o.b[3] - 4] }));
      for (const l of L) { const [sx, sy] = toS(l.q); if (sx < -150 || sy < -40 || sx > cw + 150 || sy > ch + 40) continue; ctx.font = `${Math.round(l.size * 1.35)}px "Jersey 10", "DotGothic16", sans-serif`; const tw = ctx.measureText(l.n).width, th = l.size, pad = 3;
        const rank = l.kind === 'site' ? 5 : order[l.q.tier], mine = boxes.filter(o => o.n === l.n), occupied = occ.filter(o => o.n !== l.n && (o.rank <= rank || (o.rank === 5 && view.z >= 10))).map(o => o.b);
        let bx0 = sx - 6, bx1 = sx + 6, by0 = sy - 6, by1 = sy + 6; for (const o of mine) { bx0 = Math.min(bx0, o.b[0]); bx1 = Math.max(bx1, o.b[0] + o.b[2]); by0 = Math.min(by0, o.b[1]); by1 = Math.max(by1, o.b[1] + o.b[3]); }
        const cand = [[bx1 + 2, sy - th / 2], [bx0 - 2 - tw, sy - th / 2], [sx - tw / 2, by1], [sx - tw / 2, by0 - th - 2]];
        const was = labSide[l.n]; if (was) cand.unshift(cand[was]); for (const [lx, ly] of cand) { const box = [lx - pad, ly - pad, tw + pad * 2, th + pad * 2]; if (box[0] < 2 || box[1] < 2 || box[0] + box[2] > cw - 2 || box[1] + box[3] > ch - 2) continue;
          if (placed.some(b => hit(box, b)) || occupied.some(b => hit(box, b))) continue; labSide[l.n] = was && cand[0][0] === lx && cand[0][1] === ly ? was : cand.findIndex(c => c[0] === lx && c[1] === ly) - (was ? 1 : 0); placed.push(box); labels.push({ n: l.n, box, lx, ly, font: ctx.font, it: l.it, here: l.n === atName }); break; } }
      ctx.textBaseline = 'top'; ctx.lineJoin = 'round';
      for (const l of labels) { ctx.font = l.font; ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(20,18,27,.92)'; ctx.strokeText(l.n, l.lx, l.ly + 1); ctx.fillStyle = l.here ? Au[2] : l.it ? B[1] : B[2]; ctx.fillText(l.n, l.lx, l.ly + 1); }
      wm._pts = pts;
    }

    function hitAt(x, y) { const pts = wm._pts || []; const c2 = pts.map(q => ({ n: q.n, d: Math.hypot(q.x - x, q.y - y) }));
      for (const l of labels) { const [bx, by, bw, bh] = l.box; if (x >= bx - 4 && x <= bx + bw + 4 && y >= by - 4 && y <= by + bh + 4) { const q = c2.find(q => q.n === l.n); if (q) q.d = Math.min(q.d, 0); } }
      const near = c2.filter(q => q.d <= 28).sort((a, b) => a.d - b.d); if (!near.length) return null;
      const close = near.filter(q => q.d - near[0].d <= 8); return close.length > 1 ? { names: [...new Set(close.map(q => q.n))] } : { name: near[0].n }; }

    // animation between views
    function animateTo(x, y, z, ms = 180) { cancelAnimationFrame(anim); const a = { ...view }, t0 = performance.now(); const b = { x, y, z };
      const step = now => { const t = Math.min(1, (now - t0) / ms), e = t < 1 ? 1 - Math.pow(1 - t, 3) : 1; view.z = Math.exp(Math.log(a.z) + (Math.log(b.z) - Math.log(a.z)) * e); view.x = a.x + (b.x - a.x) * e; view.y = a.y + (b.y - a.y) * e; clampV(); draw(); if (t < 1) anim = requestAnimationFrame(step); };
      anim = requestAnimationFrame(step); }
    function zoomAt(f, sx, sy, animate) { const [X, Y] = fromScr(sx, sy); let z = Math.max(zMin(), Math.min(zMax(), view.z * f)); if (animate) z = snapZ(z);
      const nx = X - (sx - cw / 2) / (z / CW), ny = Y - (sy - ch / 2) / (z / CW);
      if (animate) animateTo(nx, ny, z); else { view.z = z; view.x = nx; view.y = ny; clampV(); req(); } }
    function settle() { const z = snapZ(Math.max(zMin(), Math.min(zMax(), view.z))); if (Math.abs(z - view.z) > 0.01) { const [X, Y] = [view.x, view.y]; animateTo(X, Y, z, 140); } else req(); }

    // input
    const ptrs = new Map(); let g0 = null, lastTap = null, pinched = false, wheelT = 0;
    canvas.addEventListener('pointerdown', e => { canvas.setPointerCapture(e.pointerId); cancelAnimationFrame(anim); ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
      if (ptrs.size === 1) { pinched = false; g0 = { x: e.offsetX, y: e.offsetY, t: performance.now(), vx: view.x, vy: view.y, moved: false }; }
      else if (ptrs.size === 2) { const [a, b] = [...ptrs.values()]; pinched = true; g0 = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.z, anchor: fromScr((a.x + b.x) / 2, (a.y + b.y) / 2), moved: true }; } });
    canvas.addEventListener('pointermove', e => { if (!ptrs.has(e.pointerId)) return; ptrs.set(e.pointerId, { x: e.offsetX, y: e.offsetY }); if (!g0) return;
      if (ptrs.size === 1 && !pinched) { const dx = e.offsetX - g0.x, dy = e.offsetY - g0.y; if (!g0.moved && Math.hypot(dx, dy) > 7) g0.moved = true; if (g0.moved) { view.x = g0.vx - dx / ppt(); view.y = g0.vy - dy / ppt(); clampV(); req(); } }
      else if (ptrs.size >= 2) { const [a, b] = [...ptrs.values()], d = Math.hypot(a.x - b.x, a.y - b.y) || 1, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2; view.z = Math.max(zMin() * 0.85, Math.min(zMax() * 1.15, g0.z * d / g0.d));
        view.x = g0.anchor[0] - (mx - cw / 2) / ppt(); view.y = g0.anchor[1] - (my - ch / 2) / ppt(); view.x = Math.max(0, Math.min(terr ? terr.PW : 0, view.x)); view.y = Math.max(0, Math.min(terr ? terr.PH : 0, view.y)); req(); } });
    const up = e => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId);
      if (ptrs.size === 1) { const [p] = [...ptrs.values()]; g0 = { x: p.x, y: p.y, t: 0, vx: view.x, vy: view.y, moved: true }; settle(); return; }
      if (ptrs.size) return; const wasTap = g0 && !g0.moved && !pinched && performance.now() - g0.t < 650 && e.type === 'pointerup'; const gx = g0 && g0.x, gy = g0 && g0.y; g0 = null;
      if (!wasTap) { settle(); return; }
      const hit = hitAt(e.offsetX, e.offsetY), now = performance.now();
      if (!hit && lastTap && !lastTap.hit && now - lastTap.t < 340 && Math.hypot(lastTap.x - gx, lastTap.y - gy) < 30) { lastTap = null; zoomAt(2, e.offsetX, e.offsetY, true); return; }
      lastTap = { t: now, x: gx, y: gy, hit: !!hit }; if (wm.onTap) { const [X, Y] = fromScr(e.offsetX, e.offsetY); wm.onTap(hit, terr ? { x: (X / CW - 0.5 + terr.x0) * terr.cell, y: (Y / CW - 0.5 + terr.y0) * terr.cell } : null); } };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', e => { e.preventDefault(); cancelAnimationFrame(anim); const f = Math.exp(-Math.max(-120, Math.min(120, e.deltaY * (e.deltaMode ? 30 : 1))) * 0.0025); zoomAt(f, e.offsetX, e.offsetY, false); clearTimeout(wheelT); wheelT = setTimeout(settle, 160); }, { passive: false });
    canvas.addEventListener('dblclick', e => e.preventDefault());

    function resize() { const r = canvas.parentElement ? canvas.parentElement.getBoundingClientRect() : canvas.getBoundingClientRect(); const ndpr = window.devicePixelRatio || 1, w = Math.round(r.width), h = Math.round(r.height);
      if (w === cw && h === ch && ndpr === dpr) return; const zc = view.z * dpr; dpr = ndpr; cw = w; ch = h; if (started) view.z = snapZ(zc / dpr);
      canvas.style.width = w + 'px'; canvas.style.height = h + 'px'; canvas.width = Math.max(1, Math.round(w * dpr)); canvas.height = Math.max(1, Math.round(h * dpr)); clampV(); draw(); }
    if (window.ResizeObserver && canvas.parentElement) new ResizeObserver(() => resize()).observe(canvas.parentElement);
    window.addEventListener('resize', resize);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => req());

    wm.set = o => { Object.assign(st, o || {}); rebake(); if (!started && terr && cw) { started = true; const q = st.here || { x: (terr.x0 + terr.PW / CW / 2) * terr.cell, y: (terr.y0 + terr.PH / CW / 2) * terr.cell }; const [X, Y] = mp(q); view = { x: X, y: Y, z: snapZ(Math.min(zMax(), Math.max(zMin(), 16))) }; clampV(); } draw(); };
    wm.centerOn = (x, y, zoom) => { if (!terr) return; const [X, Y] = terr.toPx(x, y), z = snapZ(Math.max(zMin(), Math.min(zMax(), zoom || view.z))); if (!started) { started = true; view = { x: X, y: Y, z }; clampV(); draw(); } else animateTo(X, Y, z, 260); };
    // the march: put the map under the marker with no easing of its own (the caller moves it smoothly), one drawing a frame
    let fol = { t: 0, dx: 0, dy: 0, places: null };
    wm.follow = (o, x, y) => { Object.assign(st, o || {}); if (st.places !== fol.places) { fol.places = st.places; rebake(); } if (!terr || !started) { wm.set(null); return; }
      if (!ptrs.size) { cancelAnimationFrame(anim); const [X, Y] = terr.toPx(x, y), now = performance.now(), dt = now - fol.t; if (dt > 600) { fol.dx = view.x - X; fol.dy = view.y - Y; } else { const k = Math.exp(-Math.min(50, dt) / 150); fol.dx *= k; fol.dy *= k; } fol.t = now; view.x = X + fol.dx; view.y = Y + fol.dy; clampV(); } draw(); };
    wm.zoomBy = f => zoomAt(f, cw / 2, ch / 2, true);
    wm.resize = () => { resize(); };
    wm.draw = () => draw();
    // helpers for the game and for tests
    wm.view = () => terr ? { x: (view.x / CW - 0.5 + terr.x0) * terr.cell, y: (view.y / CW - 0.5 + terr.y0) * terr.cell, zoom: view.z, minZoom: zMin(), maxZoom: zMax() } : null;
    wm.toScreen = (x, y) => { if (!terr) return null; const [X, Y] = terr.toPx(x, y); return toScr(X, Y); };
    wm.hitAt = hitAt;
    resize(); return wm;
  }
  window.WorldMap = { create, _townSprite: townSprite }; // _townSprite(people, tier, coast) -> { cv, w, h }: for test sheets
})();
