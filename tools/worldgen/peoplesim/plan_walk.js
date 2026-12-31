/* plan_walk.js: how people cross the ground: finds the easiest way between two squares, and treads it into a street.
   Reads: P.N, at, RAD, cost, wet, used, river. Writes: P.streets, bridges (a street or bridge is added each time one is laid), used;
   gives P two tools, P.walk and P.lay.
   Dice: none. May use: plan_tools.js. */
const { hyp, soften, even } = require('./plan_tools.js');
/* what a step costs beside open ground's 1 or more: walked ground gets easier, so paths bend together and merge */
const STEP = { mainRoad: 0.3, path: 0.45, apart: 4, beside: 5, bridge: 0.6, water: 46, avoid: 7 };
const NEVER = 2;
const OWN_UNTIL = 0.8; /* town radii: a road from another town keeps its own line until it is this near */
const STREET_WIDE = { main: 3.1, way: 2.3, lane: 1.5 }; /* metres from the middle of a street to its edge */

function walker(P) {
  const { N, at, RAD, cost, wet, used, river } = P;
  const streets = (P.streets = []);
  const bridges = (P.bridges = []); /* where a path first crosses, a bridge stands; others then use it */
  const hug = new Uint8Array(N * N); /* ground right beside a path: step onto the path, do not tread a second one */
  /* soft: squares to keep off if possible (1) or at all (NEVER). own: this is a road from another town, still keeping its own line */
  const step = (i, soft, own) => {
    let c = cost[i];
    if (used[i] && !(own && hyp(...at(i)) > RAD * OWN_UNTIL)) c = used[i] === 2 ? STEP.mainRoad : STEP.path;
    else if (used[i]) c += STEP.apart;
    else if (hug[i]) c += STEP.beside;
    if (wet[i]) c = used[i] ? STEP.bridge : STEP.water;
    if (soft && soft[i]) c += soft[i] === NEVER ? 1e9 : STEP.avoid;
    return c;
  };
  /* the cheapest way from a square to the first one that `goal` accepts, as a list of squares; null if there is none */
  function walk(from, goal, soft, own) {
    const D = new Float64Array(N * N).fill(1e9),
      pr = new Int32Array(N * N).fill(-1),
      H = [];
    const push = (d, i) => {
      let k = H.length;
      H.push([d, i]);
      while (k) {
        const p = (k - 1) >> 1;
        if (H[p][0] <= H[k][0]) break;
        [H[p], H[k]] = [H[k], H[p]];
        k = p;
      }
    };
    const pop = () => {
      const t = H[0],
        e = H.pop();
      if (H.length) {
        H[0] = e;
        let k = 0;
        for (;;) {
          let m = k;
          const l = 2 * k + 1;
          if (l < H.length && H[l][0] < H[m][0]) m = l;
          if (l + 1 < H.length && H[l + 1][0] < H[m][0]) m = l + 1;
          if (m === k) break;
          [H[m], H[k]] = [H[k], H[m]];
          k = m;
        }
      }
      return t;
    };
    D[from] = 0;
    push(0, from);
    while (H.length) {
      const [d, i] = pop();
      if (d > D[i]) continue;
      if (goal(i, d)) {
        const o = [i];
        let j = i;
        while (pr[j] >= 0) o.push((j = pr[j]));
        return o.reverse();
      }
      const x = i % N,
        y = (i / N) | 0;
      for (let dy = -1; dy <= 1; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const a = x + dx,
            b = y + dy;
          if (a < 0 || b < 0 || a >= N || b >= N) continue;
          const j = b * N + a,
            e = d + step(j, soft, own) * (dx && dy ? 1.414 : 1);
          if (e < D[j]) {
            D[j] = e;
            pr[j] = i;
            push(e, j);
          }
        }
    }
    return null;
  }
  /* treads a walked way into the ground; only the stretches nobody had walked before become new streets. used: 2 main road, 1 any other */
  const lay = (cells, kind) => {
    if (!cells || cells.length < 2) return null;
    const keep = [];
    let run = [];
    const flush = () => {
      if (run.length > 1) keep.push(run);
      run = [];
    };
    for (let k = 0; k < cells.length; k++) {
      const i = cells[k],
        old = used[i];
      if (!old) {
        if (!run.length && k) run.push(cells[k - 1]);
        run.push(i);
      } else {
        if (run.length) {
          run.push(i);
          flush();
        }
      }
    }
    flush();
    for (const i of cells) if (used[i] !== 2) used[i] = kind === 'main' ? 2 : Math.max(used[i], 1);
    for (const i of cells) for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (i + b * N + a >= 0) hug[i + b * N + a] = 1;
    for (const r of keep) {
      const line = even(soften(r.map(at), 5), 3);
      if (line.length < 2) continue;
      streets.push({ kind, line, w: STREET_WIDE[kind] });
      if (river) {
        let a = null;
        for (const i of r)
          if (wet[i]) {
            a = a || [];
            a.push(at(i));
          } else if (a) {
            bridges.push(a[a.length >> 1]);
            a = null;
          }
      }
    }
    return cells;
  };
  P.walk = walk;
  P.lay = lay;
}
module.exports = { walker, NEVER, STREET_WIDE };
