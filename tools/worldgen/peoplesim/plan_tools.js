/* plan_tools.js: the small shape sums every step of the town plan shares (townplan.js).
   Reads and writes: only what it is handed. Dice: none. May use: nothing else. */
const CELL = 4; /* metres in a square of the walking grid */
const TAU = Math.PI * 2,
  hyp = Math.hypot,
  dist = (a, b) => hyp(a[0] - b[0], a[1] - b[1]);
/* how far apart two bearings are, 0 to half a turn */
const dAng = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/* rounds a line off without moving its ends */
function soften(p, n) {
  let q = p;
  for (let k = 0; k < n; k++) q = q.map((c, i) => (i && i < q.length - 1 ? [(q[i - 1][0] + 2 * c[0] + q[i + 1][0]) / 4, (q[i - 1][1] + 2 * c[1] + q[i + 1][1]) / 4] : c));
  return q;
}
/* the same line with points an even step apart */
function even(p, step) {
  const o = [p[0]];
  let run = 0;
  for (let i = 1; i < p.length; i++) {
    let a = p[i - 1];
    const b = p[i];
    let l = dist(a, b);
    while (run + l >= step) {
      const t = (step - run) / l;
      a = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
      o.push(a);
      l = dist(a, b);
      run = 0;
    }
    run += l;
  }
  return o;
}

/* keeps the part of a convex shape where n·q <= c */
function clip(p, nx, ny, c) {
  const o = [];
  for (let i = 0; i < p.length; i++) {
    const a = p[i],
      b = p[(i + 1) % p.length],
      da = nx * a[0] + ny * a[1] - c,
      db = nx * b[0] + ny * b[1] - c;
    if (da <= 0) o.push(a);
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db);
      o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return o;
}

module.exports = { CELL, TAU, hyp, dist, dAng, soften, even, clip };
