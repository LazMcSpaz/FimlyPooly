/* plan_gates.js: step 5 of a town plan: the wall round what stood there when it was built, its gates and towers, and what had to give way to it.
   The line is always worked out, since fields and gates need it; T.walls says whether a wall really stands on it.
   Reads: T, the ground, inbound, streets, buildings, market, heart. Writes: P.wall (72 points round the town), gates, posterns, towers, inner,
   outside, riverGap; streets, buildings and homes lose whatever is in the way.
   Dice: P.R. May use: plan_tools.js, plan_walls.js. */
const { TAU, hyp, dist, soften, even } = require('./plan_tools.js');
const { innerWall } = require('./plan_walls.js');
const K = 72; /* the wall is one distance from the middle for each of this many bearings */
const GATE_DRY = 7; /* metres of dry ground between a gate and the river */
const WALL_CLEAR = 5; /* metres either side of the wall where nothing stands */
const MOST = 0.9; /* the wall goes round this share of what stands; the rest is strung along the roads outside */
const OUT_BY = 6; /* metres from the last house to the wall */
const WALL_WADES = 4; /* metres of water depth line the end of a wall reaches out to */
const BOAT_ROOM = 34; /* metres kept inside the stakes beyond the last boards, for piers and boats */
const SEA_EDGE = 1; /* metres: this near the waterline counts as water */
const LEAST_WALL = 5; /* points of the line: a shorter stretch between two inlets is left out */
const TOWERS = { apart: 34, more: 16 }; /* metres from one to the next */
/* how far round the wall a point lies, 0 to K */
const bearing = p => ((Math.atan2(p[1], p[0]) / TAU + 1) % 1) * K;
/* a building gives way */
const drop = (P, i) => {
  if (P.buildings[i].kind === 'home') P.homes--;
  P.buildings.splice(i, 1);
};

function wallLine({ T, RAD, buildings, streets, seaD }) {
  const rad = new Float32Array(K),
    sec = Array.from({ length: K }, () => []);
  const inner = buildings.filter(o => !o.outside).map(o => hyp(...o.at)).sort((a, b) => a - b),
    cut = inner[Math.floor(inner.length * MOST)] || RAD;
  for (const o of buildings)
    for (const p of o.shape) {
      const r = hyp(...p),
        k = Math.floor(bearing(p));
      if (r < cut * 1.04) sec[k].push(r);
    }
  sec.forEach((q, k) => {
    q.sort((a, b) => a - b);
    rad[k] = q[Math.floor(q.length * MOST)] || 0;
  });
  for (const o of buildings)
    if (o.kind !== 'home' && !o.outside)
      for (const p of o.shape) {
        const k = Math.floor(bearing(p));
        rad[k] = Math.max(rad[k], hyp(...p) + 3);
      }
  /* a walled stilt town is ringed whole, with room for its boats */
  if (T.walls && T.stilts) {
    const boards = [...buildings.flatMap(o => o.shape), ...streets.filter(q => q.kind !== 'main').flatMap(q => q.line)].filter(p => seaD(...p) > 0 && hyp(...p) < RAD * 1.5);
    for (const p of boards) { const k = Math.floor(bearing(p)); rad[k] = Math.max(rad[k], hyp(...p) + BOAT_ROOM); }
  }
  let v = [...rad].map((r, i) => Math.max(r, rad[(i + 1) % K], rad[(i + K - 1) % K], cut * 0.55));
  for (let n = 0; n < 4; n++) v = v.map((r, i) => (v[(i + K - 1) % K] + 2 * r + v[(i + 1) % K]) / 4);
  /* smoothing pulls the line in at corners: push it back out wherever it would cut a building of note */
  for (const o of buildings)
    if (o.kind !== 'home' && !o.outside)
      for (const p of o.shape) for (const k of [-1, 0, 1]) { const i = (Math.floor(bearing(p)) + k + K) % K; v[i] = Math.max(v[i], hyp(...p) + WALL_CLEAR - OUT_BY + 2); }
  return v.map((r, i) => {
    const a = ((i + 0.5) / K) * TAU;
    return [Math.cos(a) * (r + OUT_BY), Math.sin(a) * (r + OUT_BY)];
  });
}

/* which side of the wall a point lies, and how far it is from the river */
function measures(P) {
  const { river, riverWidth } = P;
  P.outside = p => {
    const a = bearing(p) - 0.5,
      i = (Math.floor(a) + K) % K,
      t = a - Math.floor(a);
    return hyp(...p) > hyp(...P.wall[i]) * (1 - t) + hyp(...P.wall[(i + 1) % K]) * t;
  };
  P.riverGap = p => (river ? Math.min(...river.map(q => dist(q, p))) - riverWidth / 2 : 99);
}

/* a road is kept from its far end to the middle of town, so walking back along it leads out */
const crossing = (line, outside) => {
  let k = line.length - 1;
  while (k > 0 && !outside(line[k])) k--;
  return k;
};

/* where a road meets the wall on a bridge, the wall shifts to the nearer bank: gates stand on dry ground */
function dryGates(P, roadIn) {
  const { RAD, riverGap, outside } = P;
  for (const e of roadIn) {
    const from = crossing(e.line, outside);
    if (riverGap(e.line[from]) > GATE_DRY) continue;
    const bank = way => {
      let k = from;
      while (e.line[k] && riverGap(e.line[k]) <= GATE_DRY + 2) k += way;
      if (!e.line[k]) return null;
      const [x, y] = e.line[k],
        a = bearing([x, y]) - 0.5,
        more = hyp(x, y) - hyp(...P.wall[(Math.round(a) + K) % K]);
      return more * way < 0 && Math.abs(more) < RAD * 0.5 ? { a, more } : null;
    };
    const to = [bank(1), bank(-1)].filter(Boolean).sort((x, y) => Math.abs(x.more) - Math.abs(y.more))[0];
    if (!to) continue;
    const { a, more } = to;
    P.wall = P.wall.map((w, i) => {
      const off = Math.abs(((i - a + K * 1.5) % K) - K / 2),
        r = hyp(...w),
        g = r + (off < 7 ? more * Math.cos((Math.max(0, off - 1) / 6) * (Math.PI / 2)) ** 2 : 0);
      return [(w[0] / r) * g, (w[1] / r) * g];
    });
  }
}

function mainGates(P, roadIn) {
  const { seaD, outside } = P,
    gates = [];
  for (const e of roadIn) {
    const line = e.line,
      k = crossing(line, outside);
    const p = line[k],
      b = line[Math.max(0, k - 2)];
    if (gates.every(g => dist(g.at, p) > 26)) gates.push({ at: p, a: Math.atan2(b[1] - p[1], b[0] - p[0]), big: e.kind === 'main' });
  }
  return gates.filter(g => seaD(...g.at) < 0); /* no wall and no gate in the water: the sea side is the stilts */
}

/* a wall that really stands cuts the back lanes short; the wider streets get a small gate where they pass it */
function cutLanes(P) {
  const { seaD, outside, streets, gates, posterns, buildings } = P,
    inside = p => (seaD(...p) > 0 && !P.T.stilts) || !outside([p[0] * 1.03, p[1] * 1.03]);
  for (const q of streets)
    if (q.kind === 'lane') {
      let best = [],
        run = [];
      for (const p of [...q.line, null]) {
        if (p && inside(p)) run.push(p);
        else {
          if (run.length > best.length) best = run;
          run = [];
        }
      }
      q.cut = q.line.length - best.length;
      q.line = best;
    }
  for (let i = streets.length - 1; i >= 0; i--) if (streets[i].line.length < 5 && streets[i].kind === 'lane') streets.splice(i, 1);
  for (const q of streets)
    if (q.kind !== 'lane')
      for (let i = 1; i < q.line.length; i++)
        if (outside(q.line[i]) !== outside(q.line[i - 1])) {
          const at0 = q.line[i],
            g = { at: at0, a: Math.atan2(at0[1] - q.line[i - 1][1], at0[0] - q.line[i - 1][0]) };
          if (seaD(...at0) < 0 && [...gates, ...posterns].every(x => dist(x.at, at0) > 11)) posterns.push(g);
        }
  const by = streets.flatMap(q => q.line.map(p => [p[0], p[1], q.w]));
  for (let i = buildings.length - 1; i >= 0; i--) {
    const o = buildings[i];
    if (!o.back && o.kind === 'home' && !by.some(p => dist(p, o.at) < p[2] + 12)) drop(P, i);
  }
}

function wallTowers({ R, seaD, river, wall, gates, posterns }) {
  const towers = [];
  const ringLine = even([...wall, wall[0]], 1);
  for (let i = 0, last = -99; i < ringLine.length; i++)
    if (i - last > TOWERS.apart + R() * TOWERS.more) {
      const p = ringLine[i];
      if (seaD(...p) > -2 || [...gates, ...posterns].some(g => dist(g.at, p) < 11) || (river && river.some(z => dist(z, p) < 13))) continue;
      towers.push(p);
      last = i;
    }
  return towers;
}

/* nothing stands against the wall */
/* where the wall, going on from point i, comes to the water: it stands a few metres out in it */
function atShore({ wall, seaD }, i, way) {
  const a = wall[i], b = wall[(i + way + K) % K], da = seaD(...a), db = seaD(...b), t = Math.min(1, (WALL_WADES - da) / (db - da || 1));
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

/* something that belongs outside is moved out from the wall rather than lost */
function moveOut(P, o) {
  const l = hyp(...o.at), u = [o.at[0] / l, o.at[1] / l], by = (q, d) => [q[0] + u[0] * d, q[1] + u[1] * d];
  for (let d = 6; d < 60; d += 4) {
    const at = by(o.at, d), shape = o.shape.map(q => by(q, d));
    if (shape.some(p => Math.abs(hyp(...p) - hyp(...P.wall[bearing(p) | 0])) < WALL_CLEAR) || P.seaD(...at) > -10) continue;
    if (P.riverGap(at) < 8 || P.buildings.some(b => b !== o && dist(b.at, at) < 12) || P.streets.some(s => s.line.some(p => dist(p, at) < 8))) continue;
    Object.assign(o, { at, shape, lot: shape });
    return true;
  }
  return false;
}

function clearWall(P) {
  const { buildings, wall } = P;
  for (let i = buildings.length - 1; i >= 0; i--)
    if (buildings[i].shape.some(p => Math.abs(hyp(...p) - hyp(...wall[bearing(p) | 0])) < WALL_CLEAR)) {
      if (buildings[i].outside && moveOut(P, buildings[i])) continue;
      if (buildings[i].kind !== 'home') P.unplaced.push(buildings[i].name || buildings[i].kind);
      drop(P, i);
    }
}

/* RULE (Laz): no dock is a way past the wall. Round the boards the ring goes on as stakes driven into the sea bed, and boats come in by water
   gates; any boardwalk that would have crossed the line ends inside it. */
function seaStakes(P) {
  const { T, wall, seaD, outside, streets } = P, wet = wall.map(p => seaD(...p) >= 0);
  for (let i = streets.length - 1; i >= 0; i--) {
    const pieces = [[]];
    for (const p of streets[i].line) {
      const past = seaD(...p) > -SEA_EDGE && outside([p[0] * 1.03, p[1] * 1.03]);
      if (!past) pieces[pieces.length - 1].push(p);
      else if (pieces[pieces.length - 1].length) pieces.push([]);
    }
    const keep = pieces.filter(q => q.length > 3);
    if (keep.length !== 1 || keep[0].length !== streets[i].line.length) streets.splice(i, 1, ...keep.map(line => ({ ...streets[i], line })));
  }
  const runs = pointRuns(wet).map(r => (r.length === K ? [...wall, wall[0]] : [atShore(P, (r[0] + K - 1) % K, 1), ...r.map(i => wall[i]), atShore(P, (r[r.length - 1] + 1) % K, -1)]));
  const open = [0, 0.7, -0.7].map(t => Math.round((((T.sea + t) / TAU + 2) % 1) * K - 0.5 + K) % K).filter(i => wet[i]);
  P.waterGates = [...new Set(open)].map(i => ({ at: wall[i], a: Math.atan2(wall[i][1], wall[i][0]) }));
  return runs;
}

/* no outer wall: a smaller one round what matters most */
function smallerWall(P) {
  const { T, RAD, heart, market, buildings, streets, riverGap } = P;
  const inner = innerWall({ size: T.size, people: T.people, radius: RAD, heart, market, buildings, streets, riverGap, even });
  if (inner)
    for (let i = buildings.length - 1; i >= 0; i--) if (buildings[i].kind === 'home' && inner.hits(buildings[i].shape)) drop(P, i);
  return inner;
}

/* the stretches of the ring where `on` holds, as lists of point numbers */
function pointRuns(on) {
  const first = on.indexOf(false) + 1, runs = [];
  for (let n = 0; n < K; n++) {
    const i = (first + n) % K;
    if (!on[i]) continue;
    if (n && on[(i + K - 1) % K]) runs[runs.length - 1].push(i);
    else runs.push([i]);
  }
  return runs;
}

function wallAndGates(P) {
  const { T, at, inbound } = P;
  P.wall = wallLine(P);
  measures(P);
  const roadIn = inbound.filter(e => e.cells).map(e => ({ ...e, line: even(soften(e.cells.map(at), 5), 2) }));
  dryGates(P, roadIn);
  P.gates = mainGates(P, roadIn);
  P.posterns = [];
  if (T.walls) cutLanes(P);
  P.towers = wallTowers(P);
  /* the parts of the line on dry land; a scrap between two inlets is not worth building, unless it closes a ring */
  const closed = !!(T.walls && T.stilts), kept = pointRuns(P.wall.map(p => P.seaD(...p) < 0)).filter(r => closed || r.length >= LEAST_WALL);
  const built = r => (r.length === K ? [...P.wall, P.wall[0]] : [atShore(P, r[0], -1), ...r.map(i => P.wall[i]), atShore(P, r[r.length - 1], 1)]);
  P.wallRuns = T.walls ? kept.map(built) : [];
  P.waterGates = [];
  if (T.walls) clearWall(P);
  P.stakes = closed ? seaStakes(P) : [];
  P.inner = P.wallRuns.length || P.stakes.length ? null : smallerWall(P); /* a wall level with no dry ground to build on counts as none */
}
module.exports = { wallAndGates, WALL_POINTS: K };
