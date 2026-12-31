/* plan_ground.js: the first step of a town plan: the dice, the sizes, the unevenness of the ground, the shore, the river, and the walking grid.
   Reads: the town's record T. Writes: a new plan object P with T, R, want, RAD, FAR, YEAR, listed, waves, rough, seaD, DEEP, shallow, river,
   riverWidth, N, at, idx, cost, wet, used (townplan.js says what each one is).
   Dice: starts the plan's own dice, P.R, from the town's name; every later step draws from the same ones, so the order of the steps matters.
   May use: plan_tools.js. */
const { CELL, TAU, hyp, dist, dAng, soften, even } = require('./plan_tools.js');
const FAMILY = 5.6; /* people in a home */
const FEWEST_HOMES = 12;
const REACH = { base: 30, perHome: 6.7, land: 2.1 }; /* metres: town radius = base + perHome x root of homes; the open land drawn goes `land` times as far */
/* the ground is three sizes of swell laid over each other: metres from crest to crest, and how much each counts */
const SWELLS = [{ long: 210, weight: 1 }, { long: 95, weight: 0.8 }, { long: 44, weight: 0.55 }];
const SWELL_SUM = 5; /* brings the swells together into 0 to 1 */
/* all in town radii. Without stilts the shore lies `dry` out from the middle; the larger the stilt share, the nearer (or past) the middle it comes */
const SHORE = { dry: 0.42, perStilt: 1.7, stiltBase: 0.55, bays: 0.55, dryDeep: 0.2, stiltDeep: 0.3 };
const RIPPLE = 14; /* metres: small nicks in the shoreline */
const NET = 5; /* metres between the knots of the net the shore is worked out on */
const RIVER = { width: 12, bank: 2, soft: 7, softCost: 3 };
/* how near the middle the river passes, in metres; how far it wanders, in town radii; it starts past the edge of the land */
const COURSE = { near: 26, more: 14, wander: 0.13, from: 1.5 }; /* metres: water; its wet edge; soft ground beside it, and what that costs to walk */

/* what a square costs to cross: level ground, more where it is rough, a little luck; boards over the shallows */
const CROSS = { level: 1, rough: 5, luck: 0.5, boards: 1.6 };

/* seeded from the town's name: same town, same plan */
function dice(name) {
  let s = 0;
  for (const ch of name + '|plan2') s = (s * 31 + ch.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function sizes(P) {
  const { T } = P;
  P.want = Math.max(FEWEST_HOMES, Math.round(T.size / FAMILY));
  P.RAD = REACH.base + Math.sqrt(P.want) * REACH.perHome;
  P.FAR = P.RAD * REACH.land;
  P.YEAR = T.year || 400;
  P.listed = T.ledger.structures.filter(x => x.state !== 'gone');
}

/* smooth unevenness of the ground, 0 to 1 */
function swells({ R }) {
  const waves = Array.from({ length: 9 }, (_, i) => {
    const a = R() * TAU,
      { long, weight } = SWELLS[(i / 3) | 0],
      k = TAU / long;
    return [Math.cos(a) * k, Math.sin(a) * k, R() * TAU, weight];
  });
  const rough = (x, y) => {
    let v = 0;
    for (const [a, b, c, w] of waves) v += Math.sin(a * x + b * y + c) * w;
    return Math.max(0, Math.min(1, 0.5 + v / SWELL_SUM));
  };
  return { waves, rough };
}

/* the shore. RULE (Laz): Horaro stilts are always the water side of the coastal town itself, joined to its streets, never a village
   apart. The more Horaro live there, the more of the town stands over the shallows. T.stilts = their share of the people. */
function shore({ T, RAD, FAR, rough }) {
  const SX = T.sea == null ? 0 : Math.cos(T.sea),
    SY = T.sea == null ? 0 : Math.sin(T.sea);
  const shoreAt = RAD * (T.stilts ? T.stilts * SHORE.perStilt - SHORE.stiltBase : -SHORE.dry);
  const seaRaw = (x, y) => {
    const bays = (rough(x * 0.45, y * 0.45) - 0.5) * RAD * SHORE.bays,
      nicks = (rough(x * 1.5, y * 1.5) - 0.5) * RIPPLE;
    return x * SX + y * SY + shoreAt + bays + nicks;
  };
  /* worked out on a coarse net and read off smoothly between its knots */
  const netN = Math.ceil((FAR * 3.4) / NET) + 2,
    netO = (-netN * NET) / 2,
    net = T.sea == null ? null : Float64Array.from({ length: netN * netN }, (_, i) => seaRaw(netO + (i % netN) * NET, netO + ((i / netN) | 0) * NET));
  const seaD = (x, y) => {
    if (!net) return -1e9;
    const u = Math.max(0, Math.min(netN - 1.001, (x - netO) / NET)),
      v = Math.max(0, Math.min(netN - 1.001, (y - netO) / NET)),
      i = u | 0,
      j = v | 0,
      a = u - i,
      b = v - j,
      k = j * netN + i;
    return (net[k] * (1 - a) + net[k + 1] * a) * (1 - b) + (net[k + netN] * (1 - a) + net[k + netN + 1] * a) * b;
  };
  const DEEP = RAD * (T.stilts ? T.stilts * SHORE.perStilt + SHORE.stiltDeep : SHORE.dryDeep);
  const shallow = p => {
    const d = seaD(p[0], p[1]);
    return d > 0 && d <= DEEP;
  };
  return { seaD, DEEP, shallow };
}

/* the river: a bent line in at one bearing and out at the other, wandering a little, passing just beside the middle */
function riverLine({ T, R, RAD, FAR, seaD }) {
  if (!T.river) return null;
  const [a, b] = T.river,
    off = COURSE.near + R() * COURSE.more,
    m = (a + b) / 2 + (dAng((a + b) / 2, a) > Math.PI / 2 ? 0 : Math.PI);
  const pts = [];
  const A = [Math.cos(a) * FAR * COURSE.from, Math.sin(a) * FAR * COURSE.from],
    B = [Math.cos(b) * FAR * COURSE.from, Math.sin(b) * FAR * COURSE.from],
    C = [Math.cos(m) * off, Math.sin(m) * off],
    ph = R() * TAU,
    amp = RAD * COURSE.wander;
  /* one smooth curve from A to B that passes through C half way */
  const bend = [2 * C[0] - (A[0] + B[0]) / 2, 2 * C[1] - (A[1] + B[1]) / 2];
  for (let i = 0; i <= 80; i++) {
    const t = i / 80,
      u = 1 - t,
      q = [u * u * A[0] + 2 * u * t * bend[0] + t * t * B[0], u * u * A[1] + 2 * u * t * bend[1] + t * t * B[1]];
    const w = Math.sin(t * 17 + ph) * amp * Math.min(1, Math.abs(t - 0.5) * 5),
      nx = -(B[1] - A[1]),
      ny = B[0] - A[0],
      l = hyp(nx, ny) || 1;
    pts.push([q[0] + (nx / l) * w, q[1] + (ny / l) * w]);
  }
  let river = even(soften(pts, 4), 4);
  if (T.sea != null) {
    if (dAng(T.river[0], T.sea) < dAng(T.river[1], T.sea)) river.reverse();
    const k = river.findIndex(q => seaD(...q) > 2);
    if (k > 3) river = river.slice(0, k + 1);
  }
  return river;
}

/* the walking grid: what each square costs to cross, and which are water */
function walkGrid({ T, R, FAR, DEEP, rough, seaD, river }) {
  const N = Math.ceil((FAR * 2) / CELL),
    O = (-N * CELL) / 2,
    at = i => [O + ((i % N) + 0.5) * CELL, O + (((i / N) | 0) + 0.5) * CELL];
  const idx = q => {
    const x = Math.floor((q[0] - O) / CELL),
      y = Math.floor((q[1] - O) / CELL);
    return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
  };
  const cost = new Float32Array(N * N),
    wet = new Uint8Array(N * N),
    used = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) {
    const [x, y] = at(i);
    cost[i] = CROSS.level + CROSS.rough * rough(x, y) ** 2 + R() * CROSS.luck;
  }
  if (river)
    for (const p of river)
      for (let dy = -3; dy <= 3; dy++)
        for (let dx = -3; dx <= 3; dx++) {
          const i = idx([p[0] + dx * CELL, p[1] + dy * CELL]);
          if (i < 0) continue;
          const d = dist(at(i), p);
          if (d < RIVER.width / 2 + RIVER.bank) wet[i] = 1;
          else if (d < RIVER.width / 2 + RIVER.soft && !wet[i]) cost[i] = Math.max(cost[i], RIVER.softCost);
        }
  if (T.sea != null)
    for (let i = 0; i < N * N; i++) {
      const d = seaD(...at(i));
      if (d > DEEP) {
        cost[i] = 1;
        wet[i] = 1;
      } else if (d > 0) {
        if (!T.stilts) wet[i] = 1;
        cost[i] = CROSS.boards + R() * CROSS.luck;
      }
    }
  return { N, at, idx, cost, wet, used };
}

function ground(T) {
  const P = { T, R: dice(T.name), riverWidth: RIVER.width };
  sizes(P);
  Object.assign(P, swells(P));
  Object.assign(P, shore(P));
  P.river = riverLine(P);
  return Object.assign(P, walkGrid(P));
}
module.exports = { ground };
