/* plan_lanes.js: steps 2 and 3 of a town plan: a lane into every spot that is still far from a path, then the market where the ways meet.
   Reads: the ground and grid, P.walk and P.lay, streets, home, kept. Writes: P.heart, market; streets and used.
   Dice: P.R. May use: plan_tools.js. */
const { CELL, hyp, dist } = require('./plan_tools.js');
const LANE_GAP = 19; /* a spot farther than this from any path gets a lane */
const LONG = { base: 34, perHome: 1.25 }, WIDE = { base: 6, perHome: 0.42 }; /* metres: the market, base + perHome x root of homes */
const OFF_RIVER = 12; /* metres from the river's edge: the market keeps back this far if it can */
const MOST_LANES = 420;
const FAR_END = 34; /* metres: a lane's second way out keeps this far from where its first one came out */
const THROUGH = 0.8; /* share of lanes that run through to a second street; the rest are dead ends */

/* lanes into whatever is still far from a path */
function lanes(P) {
  const { R, N, RAD, DEEP, at, idx, wet, used, cost, kept, waves, rough, seaD, walk, lay } = P;
  /* the town's outline is an uneven round, and lanes are only led to spots inside it */
  const zone = i => {
    const [x, y] = at(i);
    if (seaD(x, y) > DEEP * 0.94) return false;
    const a = Math.atan2(y, x);
    return hyp(x, y) < RAD * (0.92 + 0.1 * Math.sin(2 * a + waves[2][2]) + 0.07 * Math.sin(3 * a + waves[3][2]));
  };
  /* how far each spot is from a path, in squares; a new lane only ever lowers it, so it is carried from round to round */
  const gap = new Float32Array(N * N).fill(1e9),
    limit = new Float32Array(N * N),
    lift = new Float32Array(N * N);
  let Q = [];
  for (let i = 0; i < N * N; i++) {
    if (used[i] || wet[i] || kept[i]) {
      gap[i] = wet[i] && !used[i] ? 3 : 0;
      Q.push(i);
    }
    if (!zone(i)) continue;
    const [x, y] = at(i);
    /* limit: how far from a path is too far, more so toward the rim; lift: uneven ground calls for a lane a little sooner */
    limit[i] = (LANE_GAP / CELL) * (0.92 + 0.75 * (hyp(x, y) / RAD) ** 1.5);
    lift[i] = 1 + 0.25 * rough(x * 3, y * 3);
  }
  const trod = cells => {
    for (const i of cells) if (used[i] && gap[i] > 0) Q.push(i), (gap[i] = 0);
  };
  for (let round = 0; round < MOST_LANES; round++) {
    for (let h = 0; h < Q.length; h++) {
      const i = Q[h],
        x = i % N;
      for (const j of [i - 1, i + 1, i - N, i + N])
        if (j >= 0 && j < N * N && Math.abs((j % N) - x) < 2 && gap[j] > gap[i] + 1) {
          gap[j] = gap[i] + 1;
          Q.push(j);
        }
    }
    Q = [];
    let best = -1,
      bv = 0;
    for (let i = 0; i < N * N; i++)
      if (limit[i] && gap[i] < 1e8) {
        const v = (gap[i] / limit[i]) * lift[i];
        if (v > 1 && v > bv) {
          bv = v;
          best = i;
        }
      }
    if (best < 0) break;
    const a = walk(best, i => used[i]);
    if (!a) {
      cost[best] = 1;
      used[best] = 1;
      trod([best]);
      continue;
    }
    const soft = new Uint8Array(N * N),
      end = at(a[a.length - 1]);
    const reach = Math.ceil(FAR_END / CELL);
    for (let y = -reach; y <= reach; y++)
      for (let x = -reach; x <= reach; x++) {
        const i = idx([end[0] + x * CELL, end[1] + y * CELL]);
        if (i >= 0 && dist(at(i), end) < FAR_END) soft[i] = 1;
      }
    for (const i of a) soft[i] = 1;
    const b = R() < THROUGH ? walk(best, i => used[i] && !soft[i], soft) : null;
    trod(lay(b ? [...a].reverse().concat(b.slice(1)) : a, 'lane') || []);
  }
}

/* the busiest stretch of street by the heart swells to a wedge: a list of rounds [x, y, radius] */
function marketPlace(P) {
  const { want, at, home, streets, river, riverWidth } = P;
  const heart = at(home),
    market = [];
  const longest =
    streets
      .filter(q => q.kind === 'main')
      .sort((a, b) => Math.min(...a.line.map(p => dist(p, heart))) - Math.min(...b.line.map(p => dist(p, heart))) || b.line.length - a.line.length)[0] || streets[0];
  const near = longest.line.map((p, i) => [dist(p, heart) + (river && river.some(q => dist(q, p) < riverWidth / 2 + OFF_RIVER) ? 60 : 0), i]).sort((a, b) => a[0] - b[0])[0][1],
    marketLen = LONG.base + Math.sqrt(want) * LONG.perHome,
    wide = WIDE.base + Math.sqrt(want) * WIDE.perHome,
    dry = d => {
      let n = 0;
      for (let k = 1; k * 3 < marketLen; k++) {
        const p = longest.line[near + k * d];
        if (!p || (river && river.some(q => dist(q, p) < riverWidth / 2 + OFF_RIVER))) break;
        n++;
      }
      return n;
    },
    dir = dry(1) >= dry(-1) ? 1 : -1;
  for (let k = -3; k * 3 < marketLen; k++) {
    const p = longest.line[near + k * dir];
    if (!p) continue;
    const t = Math.max(0, k * 3) / marketLen;
    const room = river ? Math.min(...river.map(q => dist(q, p))) - riverWidth / 2 - 4 : 99,
      r = Math.min(wide * (1 - t) ** 0.8 + 2.5, room);
    if (r > 2.4) market.push([p[0], p[1], r]);
    else if (k > 3) break;
  }
  Object.assign(P, { heart, market });
}
module.exports = { lanes, marketPlace };
