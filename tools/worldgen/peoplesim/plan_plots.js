/* plan_plots.js: which square metre is taken: streets, market and water first, then every building as it is set down.
   Reads: the ground, streets, market, heart. Writes: P.fronts (every place along a street where a front could stand) and the tools
   P.fits, shape, middleOf, edgeOf.
   Dice: none. May use: plan_tools.js. */
const { hyp, dist } = require('./plan_tools.js');
const STREET = 1, BUILT = 2; /* what holds a square metre: a street, the market or water; or a building's plot */
const SEARCH = 26; /* metres: how far off the middle of a street its edge is looked for */

function plots(P) {
  const { T, FAR, DEEP, seaD, river, riverWidth, streets, market, heart } = P;
  /* S metres on a side; so is where the first one starts */
  const S = Math.ceil(FAR * 2),
    so = -S / 2,
    taken = new Uint8Array(S * S),
    spotOf = (x, y) => {
      const a = Math.floor(x - so),
        b = Math.floor(y - so);
      return a < 0 || b < 0 || a >= S || b >= S ? -1 : b * S + a;
    };
  const disc = (x, y, r, v) => {
    for (let dy = -Math.ceil(r); dy <= r; dy++)
      for (let dx = -Math.ceil(r); dx <= r; dx++)
        if (dx * dx + dy * dy <= r * r) {
          const i = spotOf(x + dx, y + dy);
          if (i >= 0) taken[i] = v;
        }
  };
  for (const q of streets) for (const p of q.line) disc(p[0], p[1], q.w, STREET);
  for (const m of market) disc(m[0], m[1], m[2], STREET);
  if (river) for (const p of river) disc(p[0], p[1], riverWidth / 2 + 2.5, STREET);
  if (T.sea != null)
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const d = seaD(x + so, y + so);
        if (d > DEEP || (d > -3 && !T.stilts) || Math.abs(d) < 1.5) taken[y * S + x] = STREET;
      }
  /* takes the ground a shape covers, if all of it is free */
  const fits = (q, v) => {
    const xs = q.map(p => p[0]),
      ys = q.map(p => p[1]),
      hit = [];
    for (let y = Math.floor(Math.min(...ys)); y <= Math.max(...ys); y++)
      for (let x = Math.floor(Math.min(...xs)); x <= Math.max(...xs); x++) {
        let ok = true;
        for (let i = 0; i < q.length && ok; i++) {
          const a = q[i],
            b = q[(i + 1) % q.length];
          if ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0]) < 0) ok = false;
        }
        if (!ok) continue;
        const i = spotOf(x + 0.5, y + 0.5);
        if (i < 0 || taken[i]) return false;
        hit.push(i);
      }
    for (const i of hit) taken[i] = v;
    return hit.length > 0;
  };
  /* a building on a street: p = its place on the street's edge, a = the way it faces, w = front, d = depth */
  const shape = (p, a, w, d, skew) => {
    const ux = -Math.sin(a),
      uy = Math.cos(a),
      nx = Math.cos(a),
      ny = Math.sin(a),
      f = (u, n) => [p[0] + ux * u + nx * n, p[1] + uy * u + ny * n];
    const q = [f(-w / 2, 0), f(-w / 2 + skew, d), f(w / 2 + skew * 0.6, d * (1 - skew * 0.04)), f(w / 2, 0)];
    let z = 0;
    for (let i = 0; i < 4; i++) {
      const b = q[(i + 1) % 4];
      z += q[i][0] * b[1] - b[0] * q[i][1];
    }
    return z < 0 ? q.reverse() : q;
  };
  const middleOf = q => [q.reduce((n, p) => n + p[0], 0) / q.length, q.reduce((n, p) => n + p[1], 0) / q.length];
  /* every place along a street where a front could stand */
  const fronts = [];
  for (const q of streets)
    for (let i = 1; i < q.line.length - 1; i++) {
      const p = q.line[i],
        a = q.line[i - 1],
        b = q.line[i + 1],
        t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (const sd of [1, -1]) fronts.push({ p, t, sd, q, i, d: dist(p, heart) });
    }
  /* where the open ground beside a street begins, and which way a house there would face; null if something is built there */
  const edgeOf = f => {
    const a = f.t + (f.sd * Math.PI) / 2;
    for (let r = f.q.w; r < SEARCH; r += 0.5) {
      const x = f.p[0] + Math.cos(a) * r,
        y = f.p[1] + Math.sin(a) * r,
        i = spotOf(x, y);
      if (i < 0) return null;
      if (!taken[i]) return { at: [x + Math.cos(a) * 0.35, y + Math.sin(a) * 0.35], a };
      if (taken[i] === BUILT) return null;
    }
    return null;
  };
  Object.assign(P, { fits, shape, middleOf, fronts, edgeOf });
}
module.exports = { plots, BUILT };
