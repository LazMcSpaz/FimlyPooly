/* made by make_town_bundle.js from tools/worldgen/peoplesim - do not edit */
(function (root) {
const D = {}, C = {}; const req = n => { if (C[n]) return C[n].exports; const m = C[n] = { exports: {} }; D[n](m, m.exports, req); return m.exports; };
D['./plan_tools.js'] = function (module, exports, require) {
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

};
D['./plan_fields.js'] = function (module, exports, require) {
/* plan_fields.js: the last steps of a town plan: the fields round it, then step 6, the scars its record holds, and the piers of a stilt town.
   Reads: T, the ground, streets, buildings, gates, outside, market, heart, hideouts. Writes: P.fields, scars, patched, piers;
   a home may gain `secret` or `state`.
   Dice: P.R. May use: plan_tools.js, plan_gates.js (how many points a wall has). */
const { hyp, dist, dAng, clip } = require('./plan_tools.js');
const { WALL_POINTS } = require('./plan_gates.js');
const FURLONG = { tries: 5000, apart: 50, more: 26, reach: 240 }; /* metres between the middles of two furlongs; neighbours past `reach` never touch */
const FROM_SHORE = 14; /* metres: no field nearer the water */
const FARMED = 0.84; /* share of furlongs under a crop; the rest is grass */
const PIER_CLEAR = 3; /* metres between a pier and a house */
const MARGIN = { river: 4, sea: 3, house: 8 }; /* metres of open ground between a field and each of these */
const LEAST_FIELD = 350; /* square metres: a smaller scrap is left as grass */
/* years a mark stays on the town */
const SHOWS = { farms: 25, emptying: 30, raid: 20, fire: 40, burnedOut: 15, siege: 70 };

/* how far a point is from a shape: 0 inside it */
const near = (p, S) => {
  let on = false, best = 1e9;
  for (let i = 0, j = S.length - 1; i < S.length; j = i++) {
    const a = S[i], b = S[j], l = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 || 1;
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * (b[0] - a[0]) + (p[1] - a[1]) * (b[1] - a[1])) / l));
    best = Math.min(best, hyp(p[0] - a[0] - t * (b[0] - a[0]), p[1] - a[1] - t * (b[1] - a[1])));
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
  }
  return on ? 0 : best;
};
const areaOf = q => Math.abs(q.reduce((n, a, i) => { const b = q[(i + 1) % q.length]; return n + a[0] * b[1] - b[0] * a[1]; }, 0)) / 2;

/* what a field has to stop at: the river, the shore, and the houses strung along the roads */
function edges({ river, riverWidth, T, FAR, seaD, buildings }) {
  const list = (river || []).map(p => [p, riverWidth / 2 + MARGIN.river]);
  if (T.sea != null) for (let y = -FAR * 1.3; y < FAR * 1.3; y += 7) for (let x = -FAR * 1.3; x < FAR * 1.3; x += 7) { const d = seaD(x, y); if (d > -7 && d < 12) list.push([[x, y], MARGIN.sea]); }
  for (const b of buildings) list.push([b.at, MARGIN.house]);
  return list;
}
/* cut back, straight across, from the nearest thing in the way until nothing is */
function trim(q, z, list) {
  const mine = list.filter(([p]) => dist(p, z) < FURLONG.reach / 2).sort((a, b) => dist(a[0], z) - dist(b[0], z));
  for (const [p, m] of mine) {
    if (q.length < 3 || near(p, q) >= m) continue;
    const l = dist(p, z); if (l < m + 4) return [];
    const nx = (p[0] - z[0]) / l, ny = (p[1] - z[1]) / l;
    q = clip(q, nx, ny, nx * p[0] + ny * p[1] - m);
  }
  return q.length > 2 && areaOf(q) > LEAST_FIELD ? q : [];
}

/* the whole open land shared out in furlongs, each a bundle of long strips lying its own way */
function fields(P) {
  const { T, R, FAR, YEAR, waves, rough, seaD, outside } = P;
  const crops = Object.entries(T.crops || {})
      .filter(x => x[1] > 0.02)
      .sort((a, b) => b[1] - a[1]),
    fields = (P.fields = []),
    wild = /forest|bog/.test(T.hab[0]),
    given = T.ledger.events.some(e => /farms (abandoned|burned)/.test(e.kind) && e.y > YEAR - SHOWS.farms);
  const Z = [],
    lim = FAR * 1.15;
  for (let k = 0; k < FURLONG.tries; k++) {
    const q = [(R() * 2 - 1) * lim, (R() * 2 - 1) * lim];
    if (Z.every(z => dist(z, q) > FURLONG.apart + FURLONG.more * rough(q[0], q[1]))) Z.push(q);
  }
  const stops = edges(P);
  for (const z of Z) {
    if (!outside([z[0] * 0.93, z[1] * 0.93]) || seaD(...z) > -FROM_SHORE) continue;
    let q = [
      [-lim, -lim],
      [lim, -lim],
      [lim, lim],
      [-lim, lim],
    ].map(c => [c[0] * 1.1, c[1] * 1.1]);
    for (const o of Z)
      if (o !== z && dist(o, z) < FURLONG.reach) {
        const nx = o[0] - z[0],
          ny = o[1] - z[1];
        q = clip(q, nx, ny, (o[0] ** 2 + o[1] ** 2 - z[0] ** 2 - z[1] ** 2) / 2);
      }
    if (q.length < 3) continue;
    const far = hyp(...z) / FAR;
    if (wild && R() < 0.45 + far * 0.5) continue;
    let v = R(),
      crop = 'grass';
    if (R() < FARMED)
      for (const [c, n] of crops) {
        if ((v -= n) < 0) {
          crop = c;
          break;
        }
      }
    q = trim(q, z, stops);
    if (!q.length) continue;
    fields.push({
      shape: q,
      at: z,
      a: rough(z[0] * 0.4, z[1] * 0.4) * 2.6 + (R() < 0.35 ? Math.PI / 2 : 0) + waves[4][2],
      w: 6 + R() * 3,
      crop,
      left: given && R() < 0.55 ? 1 : 0,
    });
  }
}

/* a syndicate meets behind the door of an ordinary home, off the main streets; only the plan's `secret` says so */
function secrets({ R, RAD, buildings, hideouts }) {
  const plain = buildings.filter(o => o.kind === 'home' && /house|cottage/.test(o.cls) && !o.back && hyp(...o.at) < RAD * 0.8);
  for (const x of hideouts) if (plain.length) plain.splice((R() * plain.length) | 0, 1)[0].secret = { guild: x.guild || x.name, built: x.built ?? null };
}

/* only what the record holds */
function scars(P) {
  const { T, R, RAD, YEAR, rough, gates, market, heart, buildings } = P;
  const scars = (P.scars = []),
    town = buildings.filter(o => o.kind === 'home'),
    gone = (o, state) => {
      o.state = state;
    };
  for (const e of T.ledger.events) {
    const ago = YEAR - e.y;
    if (e.kind === 'emptying' && ago < SHOWS.emptying) {
      const m = /(\d+)%/.exec(e.what),
        n = town.length * (m ? m[1] / 100 : 0.2) * (1 - ago / 60);
      const pick = town
        .filter(o => !o.state)
        .map(o => [rough(o.at[0] * 1.6, o.at[1] * 1.6) + R() * 0.35 + (hyp(...o.at) / RAD) * 0.3, o])
        .sort((a, b) => b[0] - a[0]);
      pick.slice(0, n).forEach(x => gone(x[1], 'empty'));
      scars.push(`${e.y}: ${e.what}`);
    }
    if ((e.kind === 'raided' || e.kind === 'taken') && ago < SHOWS.raid && gates.length) {
      const g = gates[0].at;
      town
        .map(o => [dist(o.at, g) + R() * 14, o])
        .sort((a, b) => a[0] - b[0])
        .slice(0, Math.min(town.length * 0.06, 26) * (1 - ago / 30))
        .forEach(x => gone(x[1], 'burned'));
      scars.push(`${e.y}: ${e.what}`);
    }
    if (e.kind === 'fire' && ago < SHOWS.fire) {
      const c = market.length ? market[market.length - 1] : heart,
        hit = town
          .map(o => [dist(o.at, c) * (0.8 + rough(...o.at) * 0.6), o])
          .sort((a, b) => a[0] - b[0])
          .slice(0, town.length * 0.07);
      hit.forEach((x, i) => gone(x[1], ago < SHOWS.burnedOut && i % 3 ? 'burned' : 'rebuilt'));
      scars.push(`${e.y}: ${e.what}`);
    }
    if (e.kind === 'farms abandoned' && ago < SHOWS.farms) scars.push(`${e.y}: ${e.what}`);
    if (e.kind === 'siege' && T.walls && ago < SHOWS.siege) scars.push(`${e.y}: ${e.what}`);
  }
  P.patched = T.walls && T.ledger.events.some(e => e.kind === 'siege' && YEAR - e.y < SHOWS.siege) ? [(R() * WALL_POINTS) | 0, 5] : null;
}

/* boats' ends: boards run out to where a hull floats */
function piers({ T, R, streets, shallow, buildings, noLanding }) {
  const piers = [];
  const free = (a, b) => {
    for (let k = 1; k <= 12; k++) {
      const p = [a[0] + ((b[0] - a[0]) * k) / 12, a[1] + ((b[1] - a[1]) * k) / 12];
      if (buildings.some(o => near(p, o.shape) < PIER_CLEAR)) return false;
    }
    return true;
  };
  if (T.stilts) {
    for (let a = T.sea - 1.25; a < T.sea + 1.25; a += 0.3 + R() * 0.12) {
      let best = null;
      for (const q of streets) for (const p of q.line) if (shallow(p) && dAng(Math.atan2(p[1], p[0]), a) < 0.1 && (!best || hyp(...p) > hyp(...best))) best = p;
      if (best) {
        const l = 20 + R() * 16;
        /* straight out if it can, else a little to one side; never through a house */
        const good = q => shallow(q) && free(best, q) && !noLanding(q);
        const e = [0, 0.4, -0.4, 0.8, -0.8].map(t => [best[0] + Math.cos(a + t) * l, best[1] + Math.sin(a + t) * l]).find(good);
        if (e) piers.push([best, e]);
      }
    }
  }
  return piers;
}

function fieldsAndScars(P) {
  fields(P);
  secrets(P);
  scars(P);
  P.piers = piers(P);
}
module.exports = { fieldsAndScars };

};
D['./plan_gates.js'] = function (module, exports, require) {
/* plan_gates.js: step 5 of a town plan: the wall round what stood there when it was built, its gates and towers, and what had to give way to it.
   The line is always worked out, since fields and gates need it; T.walls says whether a wall really stands on it.
   Reads: T, the ground, inbound, streets, buildings, market, heart. Writes: P.wall (72 points round the town), gates, posterns, towers, inner,
   outside, riverGap; streets, buildings and homes lose whatever is in the way.
   Dice: P.R. May use: plan_tools.js, plan_walls.js, plan_walk.js. */
const { TAU, hyp, dist, soften, even } = require('./plan_tools.js');
const { innerWall } = require('./plan_walls.js');
const { NEVER, STREET_WIDE } = require('./plan_walk.js');
const K = 72; /* the wall is one distance from the middle for each of this many bearings */
const GATE_DRY = 7; /* metres of dry ground between a gate and the river */
const WALL_CLEAR = 5; /* metres either side of the wall where nothing stands */
const MOST = 0.9; /* the wall goes round this share of what stands; the rest is strung along the roads outside */
const OUT_BY = 6; /* metres from the last house to the wall */
const WADES = 12; /* metres the end of a wall runs out into the water, past the shore */
const NO_LANDING = 18; /* metres: outside a wall, boards and stilt houses keep this far off the shore */
const CREEK = 2; /* points of the line: a wall carries straight on over an inlet this narrow */
const JOINS = 8; /* metres: two streets this near are joined */
const LEAST_WALL = 5; /* points of the line: a shorter stretch between two inlets is left out */
const TOWERS = { apart: 34, more: 16 }; /* metres from one to the next */
/* how far round the wall a point lies, 0 to K */
const bearing = p => ((Math.atan2(p[1], p[0]) / TAU + 1) % 1) * K;
/* a building gives way */
const drop = (P, i) => {
  if (P.buildings[i].kind === 'home') P.homes--;
  P.buildings.splice(i, 1);
};

function wallLine({ RAD, buildings }) {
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
    inside = p => seaD(...p) > (P.T.stilts ? NO_LANDING : 0) || !outside([p[0] * 1.03, p[1] * 1.03]);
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
/* where the wall, going on from its last dry point i, comes to the water: it runs a few metres out and stops */
function wade({ wall, seaD }, i, way) {
  const out = [];
  for (let n = 0, wet = 0, a = wall[i]; n < 4; n++) {
    const b = wall[(i + way * (n + 1) + K * 4) % K], l = dist(a, b);
    for (let d = 1; d <= l; d++) {
      const p = [a[0] + ((b[0] - a[0]) * d) / l, a[1] + ((b[1] - a[1]) * d) / l];
      if (seaD(...p) > 0) wet++;
      if (wet >= WADES) return [...out, p];
    }
    out.push(b);
    a = b;
  }
  return out;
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
  const { buildings, wall } = P,
    stands = P.wallRuns.flatMap(r => even(r, 3));
  for (let i = buildings.length - 1; i >= 0; i--)
    if (buildings[i].shape.some(p => stands.some(w => dist(w, p) < WALL_CLEAR) || (P.seaD(...p) < 0 && Math.abs(hyp(...p) - hyp(...wall[bearing(p) | 0])) < WALL_CLEAR))) {
      if (buildings[i].outside && moveOut(P, buildings[i])) continue;
      if (buildings[i].kind !== 'home') P.unplaced.push(buildings[i].name || buildings[i].kind);
      drop(P, i);
    }
}

/* a road that came in over the water goes round by dry land instead, to the road through the nearest gate */
function roundToGate(P, q, joined) {
  const { N, at, idx, seaD, outside, streets, buildings } = P, near = new Uint8Array(N * N), bar = new Uint8Array(N * N);
  for (const z of joined) for (const p of z.line) if (outside(p) && seaD(...p) < 0 && idx(p) >= 0) near[idx(p)] = 1;
  for (let i = 0; i < N * N; i++) { const p = at(i); if (seaD(...p) > -4 || !outside([p[0] * 0.95, p[1] * 0.95]) || P.riverGap(p) < 1) bar[i] = NEVER; }
  const back = q.line.filter(p => seaD(...p) < -7);
  if (back.length > 3) q.line = back; /* the last few metres down to the water go */
  const end = [q.line[0], q.line[q.line.length - 1]].sort((a, b) => hyp(...a) - hyp(...b))[0], from = idx(end), cells = from >= 0 && P.walk(from, i => near[i], bar);
  if (!cells || cells.length < 3) return;
  const line = even(soften(cells.map(at), 5), 3);
  streets.push({ kind: 'way', line, w: STREET_WIDE.way });
  for (let i = buildings.length - 1; i >= 0; i--) if (buildings[i].kind === 'home' && line.some(p => dist(p, buildings[i].at) < 8)) drop(P, i);
}

/* RULE (Laz): the sea side is open, with no wall round it, but where the town's land side is walled no dock comes ashore outside the wall.
   Boards end short of the shore there, and whatever hung only on what was cut goes too. */
function noLanding(P) {
  const { seaD, streets, buildings, heart, gates } = P,
    ashore = p => seaD(...p) > 0 && P.noLanding(p);
  for (let i = streets.length - 1; i >= 0; i--) {
    const q = streets[i], gate = q.kind === 'main' && gates.some(g => q.line.some(p => dist(p, g.at) < JOINS));
    if (gate) continue; /* the high road, in by its gate, may bridge an inlet on its way */
    const pieces = [[]];
    for (const p of q.line) {
      if (!ashore(p)) pieces[pieces.length - 1].push(p);
      else if (pieces[pieces.length - 1].length) pieces.push([]);
    }
    const keep = pieces.filter(z => z.length > 3);
    if (pieces.length > 1) streets.splice(i, 1, ...keep.map(line => ({ ...q, line })));
  }
  /* walk out from the middle of town: boards that cannot be reached are gone */
  const left = new Set(streets), todo = [[heart]];
  while (todo.length) {
    const from = todo.pop();
    for (const q of left) if (q.line.some(p => from.some(z => Math.abs(z[0] - p[0]) < JOINS && dist(z, p) < JOINS + (from[0] === heart ? 20 : 0)))) { left.delete(q); todo.push(q.line); }
  }
  const cutOff = [...left].filter(q => q.line.every(p => seaD(...p) <= 0));
  for (const q of left) if (!cutOff.includes(q)) streets.splice(streets.indexOf(q), 1);
  for (const q of cutOff) if (q.kind !== 'lane') roundToGate(P, q, streets.filter(z => !left.has(z)));
  const by = streets.flatMap(q => q.line.map(p => [p[0], p[1], q.w]));
  for (let i = buildings.length - 1; i >= 0; i--) {
    const o = buildings[i];
    if (o.kind === 'home' && seaD(...o.at) > 0 && (ashore(o.at) || !by.some(p => dist(p, o.at) < p[2] + (o.back ? 26 : 12)))) drop(P, i);
  }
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
  /* the parts of the line on dry land; a scrap between two inlets is not worth building, unless a stilt town would lie open there */
  const dry = P.wall.map(p => P.seaD(...p) < 0);
  for (const r of pointRuns(dry.map(d => !d))) if (r.length <= CREEK) for (const i of r) dry[i] = true;
  const gated = r => r.some(i => P.gates.some(g => dist(g.at, P.wall[i]) < 26)), all = pointRuns(dry), kept = all.filter(r => r.length >= LEAST_WALL || gated(r));
  const bare = new Set(all.filter(r => !kept.includes(r)).flat()); /* a headland left unwalled: nothing may land there either */
  const built = r => (r.length === K ? [...P.wall, P.wall[0]] : [...wade(P, r[0], -1).reverse(), ...r.map(i => P.wall[i]), ...wade(P, r[r.length - 1], 1)]);
  P.wallRuns = T.walls ? kept.map(built) : [];
  if (T.walls) clearWall(P);
  P.towers = P.towers.filter(t => P.wallRuns.some(r => r.some((p, i) => i && Math.abs(dist(p, t) + dist(r[i - 1], t) - dist(p, r[i - 1])) < 1)));
  P.noLanding = p => !!(T.walls && T.stilts) && P.seaD(...p) < NO_LANDING && (P.outside(p) || (bare.has(bearing(p) | 0) && P.outside([p[0] * 1.35, p[1] * 1.35])));
  if (T.walls && T.stilts) noLanding(P);
  P.inner = P.wallRuns.length ? null : smallerWall(P); /* a wall level with no dry ground to build on counts as none */
}
module.exports = { wallAndGates, WALL_POINTS: K };

};
D['./plan_ground.js'] = function (module, exports, require) {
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

};
D['./plan_homes.js'] = function (module, exports, require) {
/* plan_homes.js: step 4 of a town plan: the homes, shoulder to shoulder along the streets, oldest nearest the market; later ones fill the backs.
   Reads: T.mix, T.stilts, want, the ground, fronts and the plot tools. Writes: P.homes (how many); buildings, rank.
   Dice: P.R. May use: plan_tools.js, plan_plots.js. */
const { TAU, dist } = require('./plan_tools.js');
const { BUILT } = require('./plan_plots.js');
/* class: [front, more front, depth, more depth] in metres. Which one stands where follows standing: near the market and on the main
   streets the rich, at the rim, in the backs and outside the gate the poor; a little luck, so a hovel can lean on a great house */
const CLASS = { great: [11.5, 3.5, 13, 4], town: [7.2, 2.2, 11.5, 3], house: [6.4, 2, 8.5, 2.5], cottage: [5.4, 1.6, 6.5, 2], hovel: [3.9, 1.1, 4.2, 1.4] };
const POORER = { great: 'town', town: 'house', house: 'cottage', cottage: 'hovel' };
const STREET_LURE = { main: 0.22, way: 0.06, lane: -0.06 }; /* what the kind of street adds to a front's standing */
const STREET_AGE = { main: 0.72, way: 0.9, lane: 1.05 }; /* a front on a main street is built up sooner than one as near on a lane */
const LEAST = { great: 0.8, town: 0.56, house: 0.27, cottage: -0.02 }; /* the standing each class asks for */
const LUCK = 0.42; /* how much chance moves a standing */
const ROW = 7; /* neighbours that follow along the same street */

/* which people live at a spot. Quarters lean to one people, since kin build beside kin */
function quarters({ T, R, RAD, rough, seaD }) {
  const folk = Object.entries(T.mix).sort((a, b) => b[1] - a[1]),
    seat = folk.slice(1).map(([p, n]) => {
      const a = R() * TAU,
        r = RAD * (0.35 + R() * 0.3);
      return { p, at: [Math.cos(a) * r, Math.sin(a) * r], reach: RAD * Math.sqrt(n) * 1.02 };
    });
  return p => {
    if (T.stilts) {
      if (seaD(...p) > 0) return 'Horaro';
      const dry = folk.filter(f => f[0] !== 'Horaro');
      if (dry.length && rough(p[0] * 2, p[1] * 2) < 0.85) return dry[0][0];
    }
    for (const z of seat) if (dist(p, z.at) < z.reach * (0.75 + 0.5 * rough(p[0] * 2, p[1] * 2))) return z.p;
    return folk[0][0];
  };
}

/* front(f) picks what kind of home a front deserves and gives its width; put(...) sets it there and gives back the width built, or 0 if nothing fits */
function builder(P) {
  const { R, RAD, shape, fits, middleOf, buildings } = P,
    whose = quarters(P);
  const standing = f => {
    const r = f.d / RAD,
      v = (1 - r) * 0.8 + STREET_LURE[f.q.kind] + (R() - 0.5) * LUCK;
    return v > LEAST.great ? 'great' : v > LEAST.town ? 'town' : v > LEAST.house ? 'house' : v > LEAST.cottage || R() < 0.5 ? 'cottage' : 'hovel';
  };
  const front = f => {
    f.cls = standing(f);
    const c = CLASS[f.cls];
    return c[0] + R() * c[1];
  };
  const put = (f, e, back, w) => {
    const r = f.d / RAD,
      who = whose(f.p),
      cl = back ? 'hovel' : f.cls || 'cottage',
      d = CLASS[cl][2] + R() * CLASS[cl][3];
    const q = shape(e.at, e.a + (R() - 0.5) * 0.05, w, d, (R() - 0.5) * 1.1);
    if (!fits(q, BUILT)) {
      const less = POORER[f.cls];
      if (!less || (less === 'hovel' && R() < (r < 0.75 ? 0.9 : 0.55))) return 0;
      f.cls = less;
      return put(f, e, back, CLASS[less][0] + R() * CLASS[less][1]);
    }
    buildings.push({ kind: 'home', cls: cl, people: who, lot: q, shape: q, at: middleOf(q), face: e.a, r, back, rank: 0 });
    P.homes++;
    return w;
  };
  return { front, put };
}

/* along the streets, in the order the town grew */
function rows(P) {
  const { R, RAD, want, heart, fronts, edgeOf, rough } = P,
    { front, put } = builder(P);
  const age = f => f.d * STREET_AGE[f.q.kind] + rough(f.p[0], f.p[1]) * RAD * 0.22;
  for (const f of fronts) f.age = age(f);
  fronts.sort((a, b) => a.age - b.age);
  for (const f of fronts) {
    if (P.homes >= want) break;
    const r = f.age / RAD;
    if (R() < Math.max(0, r - 0.62) * 1.1) continue;
    const e = edgeOf(f);
    if (!e) continue;
    const w = put(f, e, 0, front(f));
    if (!w) continue;
    /* neighbours follow along the same street, wall to wall */
    let g = f,
      room = w / 2;
    for (let k = 0; k < ROW && P.homes < want; k++) {
      const n = { ...g, i: g.i + 1 };
      let i = g.i,
        run = 0;
      const nw = front(n);
      const need = room + nw / 2 + (R() < 0.12 + r * 0.25 ? 1.5 + R() * 3 : 0.1);
      while (i < f.q.line.length - 2 && run + 1.5 < need) {
        run += dist(f.q.line[i], f.q.line[i + 1]);
        i++;
      }
      if (i >= f.q.line.length - 2) break;
      const a = f.q.line[i - 1],
        b = f.q.line[i + 1];
      n.i = i;
      n.p = f.q.line[i];
      n.t = Math.atan2(b[1] - a[1], b[0] - a[0]);
      n.d = dist(n.p, heart);
      const e2 = edgeOf(n);
      if (!e2) break;
      const w2 = put(n, e2, 0, nw);
      if (!w2) break;
      room = w2 / 2;
      g = n;
    }
  }
}

/* the backs fill up in the old middle */
function backs(P) {
  const { R, want, shape, fits, middleOf, buildings } = P;
  for (const h of buildings.filter(o => o.kind === 'home' && o.r < 0.95)) {
    if (P.homes >= want * 1.06 || R() > 0.3) continue;
    const n = [Math.cos(h.face), Math.sin(h.face)],
      p = [h.at[0] + n[0] * 7.5, h.at[1] + n[1] * 7.5],
      w = 3.6 + R() * 1.6,
      q = shape(p, h.face + (R() - 0.5) * 0.3, w, 4 + R() * 1.8, 0);
    if (fits(q, BUILT)) {
      buildings.push({ kind: 'home', cls: 'hovel', people: h.people, lot: q, shape: q, at: middleOf(q), face: h.face, r: h.r, back: 1 });
      P.homes++;
    }
  }
}

function homes(P) {
  P.homes = 0;
  rows(P);
  backs(P);
  /* RULE (Laz): whoever's quarter it is, a home that ends up on the boards is a Horaro home */
  if (P.T.stilts) for (const o of P.buildings) if (o.kind === 'home' && P.seaD(...o.at) > 0) o.people = 'Horaro';
  /* a smaller game draws only the lowest ranks: places of note first, then homes from the heart outward, the backs last */
  P.buildings
    .filter(o => !o.rank)
    .sort((a, b) => (a.back || 0) - (b.back || 0) || a.r - b.r)
    .forEach(o => {
      o.rank = P.rank++;
      delete o.r;
    });
}
module.exports = { homes };

};
D['./plan_lanes.js'] = function (module, exports, require) {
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

};
D['./plan_paths.js'] = function (module, exports, require) {
/* plan_paths.js: step 1 of a town plan: the paths. People walk in from every road and between the places they need; the great landmark keeps
   its ground free.
   Reads: T, the ground and grid, P.walk and P.lay. Writes: P.edge, home, inbound, great, greatAt, kept; streets, used and cost.
   Dice: P.R. May use: plan_tools.js. */
const { CELL, TAU, hyp, dist, dAng } = require('./plan_tools.js');
const RIM = 0.97; /* roads start this far out, as a share of the land drawn */
const BY_LAND = 0.5, BY_LAND_COST = 60; /* past this share of the town's radius, what boards cost a road from elsewhere */
const OLD_WALL_FROM = 420; /* homes: a town this large outgrew an earlier wall */
const LIGHT_PATH = 13; /* metres: the path stops this far from the middle of the light */
const SHORE_LIGHT = 18; /* metres from the water to a lighthouse that stands on land */
const LANDMARK = { least: 26, widest: 26, ground: 19, keepOff: 40 }; /* metres: from the heart; the most free ground looked for; kept free round it. keepOff: what a step on that ground costs extra */

/* the roads in, and the square they all make for */
function roadsIn(P) {
  const { T, R, FAR, idx, at, wet, cost, seaD, walk, lay } = P;
  const middle = idx([0, 0]),
    edge = (P.edge = a => idx([Math.cos(a) * FAR * RIM, Math.sin(a) * FAR * RIM]));
  const ends = [...T.roads.map(a => [a, 'main'])];
  for (const t of T.tracks) if (ends.every(e => dAng(e[0], t) > 0.5)) ends.push([t, 'way']);
  if (!ends.length) ends.push([R() * TAU, 'main']);
  let home = middle;
  if (wet[home]) home = walk(middle, i => !wet[i] && !cost[i] === false && dist(at(i), [0, 0]) > 14).pop();
  /* no road comes in over open water: one that would is turned along the shore until it reaches land */
  if (T.sea != null)
    for (const e of ends) {
      const side = Math.sin(e[0] - T.sea) >= 0 ? 1 : -1;
      for (let k = 0; k < 32 && seaD(Math.cos(e[0]) * FAR * RIM, Math.sin(e[0]) * FAR * RIM) > -12; k++) e[0] += side * 0.1;
    }
  /* near the rim a road keeps to dry ground, so it meets the wall at a gate and not on the boards */
  const boards = [];
  if (T.stilts) for (let i = 0; i < cost.length; i++) if (seaD(...at(i)) > -8 && hyp(...at(i)) > P.RAD * BY_LAND) boards.push(i);
  for (const i of boards) cost[i] += BY_LAND_COST;
  const inbound = ends.map(([a, k]) => ({
    a,
    kind: k,
    cells: lay(
      walk(edge(a), i => i === home, null, true),
      k,
    ),
  }));
  for (const i of boards) cost[i] -= BY_LAND_COST;
  Object.assign(P, { home, inbound });
}

/* wells, mills, the shrine rise, fields and neighbours: each is somewhere people walked to for centuries */
function errands(P) {
  const { R, RAD, DEEP, idx, at, wet, seaD, walk, lay, home, edge } = P;
  const spots = [];
  for (let k = 0; k < 5 + RAD / 28; k++) {
    const a = R() * TAU,
      r = RAD * (0.35 + R() * 0.75),
      q = idx([Math.cos(a) * r, Math.sin(a) * r]);
    if (q >= 0 && !wet[q] && seaD(...at(q)) < DEEP * 0.8) spots.push(q);
  }
  spots.forEach((q, k) =>
    lay(
      walk(q, i => i === (k % 3 === 2 ? spots[k - 1] : home)),
      'way',
    ),
  );
  for (const q of spots.filter(() => R() < 0.45)) {
    const [x, y] = at(q),
      a = Math.atan2(y, x) + (R() - 0.5) * 0.5;
    const e = edge(a);
    if (e >= 0 && seaD(...at(e)) < -10)
      lay(
        walk(q, i => i === e),
        'way',
      );
  }
}

/* a big old town outgrew an earlier wall: its line lives on as a ring street */
function ringStreet(P) {
  const { N, RAD, want, waves, idx, wet, walk, lay } = P;
  const old =
    want > OLD_WALL_FROM
      ? Array.from({ length: 40 }, (_, k) => {
          const a = (k / 40) * TAU,
            r = RAD * (0.47 + 0.07 * Math.sin(2 * a + waves[0][2]) + 0.04 * Math.sin(3 * a + waves[1][2]));
          return [Math.cos(a) * r, Math.sin(a) * r];
        })
      : null;
  if (old)
    for (let k = 0; k < 40; k += 4) {
      const a = idx(old[k]),
        b = idx(old[(k + 4) % 40]);
      if (wet[a] || wet[b]) continue;
      lay(
        walk(a, i => i === b),
        'way',
      );
    }
}

/* the great landmark holds the widest free ground near the heart; lanes go round it */
function landmarkGround(P) {
  const { N, RAD, DEEP, listed, at, wet, used, cost, seaD, home } = P;
  const isLamp = x => x.kind === 'memorial' || (x.kind === 'landmark' && /lamp/i.test(x.name)),
    great = listed.find(x => x.kind === 'landmark' && !isLamp(x));
  /* a lighthouse stands out over the water, by whatever name it goes; in a town with no sea it is a landmark like any other */
  const atSea = !!great && P.T.sea != null && (great.landmark === 'lighthouse' || /lighthouse/i.test(great.name));
  const out = P.T.stilts ? DEEP * 0.8 : -SHORE_LIGHT; /* on the outer boards, or at the edge of the land */
  let greatAt = null;
  const kept = new Uint8Array(N * N);
  if (great) {
    let bv = -1;
    const c = at(home);
    for (let i = 0; i < N * N; i++) {
      const p = at(i),
        d = dist(p, c);
      if (d < LANDMARK.least || d > (atSea ? RAD : 34 + RAD * 0.32) || wet[i]) continue;
      let clear = LANDMARK.widest /* free ground counts no further than this */;
      for (let dy = -6; dy <= 6; dy++)
        for (let dx = -6; dx <= 6; dx++) {
          const j = i + dy * N + dx;
          if (used[j] || wet[j]) clear = Math.min(clear, hyp(dx, dy) * CELL);
        }
      const v = atSea ? (Math.abs(seaD(...p) - out) < 14 ? 60 - Math.abs(d - RAD * 0.6) * 0.2 - Math.abs(seaD(...p) - out) : -1) : clear - d * 0.08;
      if (v > bv) {
        bv = v;
        greatAt = p;
      }
    }
    if (greatAt)
      for (let i = 0; i < N * N; i++)
        if (dist(at(i), greatAt) < LANDMARK.ground) {
          kept[i] = 1;
          cost[i] += LANDMARK.keepOff;
        }
    /* somebody walks out to a light every night */
    if (greatAt && atSea) {
      const way = P.walk(P.idx(greatAt), i => used[i]);
      if (way) P.lay(way.filter(i => dist(at(i), greatAt) > LIGHT_PATH), 'way');
    }
  }
  Object.assign(P, { great, greatAt, kept });
}

function paths(P) {
  roadsIn(P);
  errands(P);
  ringStreet(P);
  landmarkGround(P);
}
module.exports = { paths };

};
D['./plan_places.js'] = function (module, exports, require) {
/* plan_places.js: what stands where: every building of note in the town's record, each set as near as it fits to where such a thing belongs.
   Reads: T, listed, great, greatAt, inbound, market, heart, fronts and the plot tools. Writes: P.buildings, rank, unplaced, hideouts, onSquare.
   Dice: P.R. May use: plan_tools.js, plan_plots.js. */
const { TAU, hyp, dist } = require('./plan_tools.js');
const { BUILT } = require('./plan_plots.js');
const NOT_PLACED = ['bridge', 'walls', 'settlement', 'road', 'cisterns', 'quarter', 'work', 'orchard', 'market']; /* drawn some other way, or not at all */
const HALL_FROM = 60; /* homes: any town this large has a hall and a shrine, even if its record never mentions them */
const SMITHY_PER = 250; /* homes that keep one more smithy busy */
const FAR_BANK = 400; /* metres: how much further off the wrong side of the river counts */
const RIM = { from: 1.04, to: 1.6 }; /* in town radii: where things that stand outside a town are looked for */
const SMALLER = [1, 0.85, 0.7]; /* a crowded town gives a building less ground before it gives it none */
const SECOND_INN_FROM = 500, A_SMITHY_FROM = 150; /* homes */
const FORM = x =>
  /school|college|library/i.test(x.kind + x.name) ? 'cloister' : /hall|lodge|guild/i.test(x.kind + x.name) ? 'hall' : /granar/.test(x.kind) ? 'barn' : null;

/* the list of what must stand, each with the spot it would like, its front and depth in metres */
function wishes(P) {
  const { T, R, RAD, want, at, listed, great, greatAt, inbound, market, heart } = P;
  const specials = [],
    hideouts = [];
  const square = listed.filter(x => x.kind === 'memorial' || (x.kind === 'landmark' && /lamp/i.test(x.name)));
  const add = (x, spot, w, d, more) => specials.push({ ...x, spot, w, d, ...more });
  if (greatAt) add(great, greatAt, 22, 24, { yard: 4 });
  let turn = R() * TAU;
  const about = r => {
    turn += 2.4 + (R() - 0.5);
    return [heart[0] + Math.cos(turn) * r, heart[1] + Math.sin(turn) * r];
  };
  const mr = i => (market.length ? market[Math.min(market.length - 1, i)] : heart);
  const gateway = k => {
    const e = inbound[k % inbound.length],
      line = e && e.cells ? e.cells.map(at) : [heart];
    return line.find(p => dist(p, heart) < RAD * 0.62) || heart;
  };
  let roads = 0;
  const onRoad = k => { const e = inbound[k % inbound.length], line = e && e.cells ? e.cells.map(at) : [heart]; return line.find(p => dist(p, heart) < RAD * 1.2) || heart; };
  /* the spot nearest the heart where the town meets open water */
  const byWater = () => {
    const edge = T.stilts ? P.DEEP * 0.85 : -14;
    for (let r = 10; r < RAD * 2; r += 4) { const p = [heart[0] + Math.cos(T.sea) * r, heart[1] + Math.sin(T.sea) * r]; if (P.seaD(...p) > edge) return p; }
    return heart;
  };
  for (const x of listed) {
    const n = x.name || '';
    if ((x === great && greatAt) || square.includes(x) || NOT_PLACED.includes(x.kind)) continue;
    if (x.kind === 'hall' && /^a hall/.test(n)) add({ ...x, name: 'the town hall' }, mr(2), 23, 17, { form: 'hall' });
    else if (x.kind === 'shrine') add(x, about(38), 15, 19, { yard: 4, form: 'shrine' });
    else if (x.kind === 'granary') add(x, about(RAD * 0.6), 26, 11, { form: 'barn' });
    else if (x.kind === 'road shrine') add(x, onRoad(roads++), 6, 6, { outside: 1, form: 'shrine' });
    else if (/watch-tower|on the ridge/.test(n)) add(x, about(RAD * 1.2), 8, 8, { outside: 1 });
    else if (['harbour', 'boatyard'].includes(x.kind) && T.sea != null) add(x, byWater(), x.kind === 'harbour' ? 30 : 22, x.kind === 'harbour' ? 7 : 16, {});
    else if (x.kind === 'building') add(x, about(RAD * 0.8), 26, 26, { open: 1 });
    else if (x.kind === 'inn') add(x, mr(market.length - 2), 18, 20, { form: 'court' });
    else if (x.kind === 'smithy') add(x, gateway(2), 11, 11, {});
    else if (x.kind === 'healer') add(x, about(56), 17, 15, { form: 'cloister' });
    else if (x.hidden) hideouts.push(x); /* a syndicate has no sign over its door: it gets a plain house (plan_fields.js) */
    else if (x.kind === 'guild hall') add(x, about(46), 17, 26, { form: 'guild' });
    else add(x, about(x.kind === 'landmark' ? 50 : 62), 19, 18, { form: FORM(x) });
  }
  if (want >= HALL_FROM && !listed.some(x => x.kind === 'hall')) add({ kind: 'hall', name: 'the town hall', plain: 1 }, mr(2), 20, 15, { form: 'hall' });
  if (want >= HALL_FROM && !listed.some(x => x.kind === 'shrine')) {
    const faith = Object.entries(T.faithShares || {}).sort((a, b) => b[1] - a[1])[0];
    add({ kind: 'shrine', name: faith ? `a shrine to ${faith[0]}` : 'the shrine', plain: 1 }, about(38), 13, 16, { yard: 3, form: 'shrine' });
  }
  /* a town whose record names no inn or smithy still has them (worlds made before goals_keepers.js) */
  if (!listed.some(x => x.kind === 'inn')) add({ kind: 'inn', name: 'the inn', plain: 1 }, mr(market.length - 2), 18, 20, { form: 'court' });
  if (want > SECOND_INN_FROM) add({ kind: 'inn', name: 'a second inn', plain: 1 }, gateway(1), 15, 17, {});
  for (let k = listed.some(x => x.kind === 'smithy') ? 1 : 0; k < Math.max(want > A_SMITHY_FROM ? 1 : 0, Math.min(3, 1 + Math.floor(want / SMITHY_PER), (T.crafts || {}).smith || 0)); k++)
    add({ kind: 'smithy', name: ['the smithy', 'a second smithy', 'a third smithy'][k], plain: 1 }, gateway(k + 2), 11, 11, {});
  const isLord = w => /\(lord\)/.test(w);
  const fams = Object.entries(T.families)
    .filter(f => f[0] !== '?')
    .sort((a, b) => b[1].some(isLord) - a[1].some(isLord) || b[1].length - a[1].length); /* the lord's house first, nearest the heart */
  fams.forEach(([h, who], k) => {
    const lord = who.some(isLord);
    add({ kind: 'family', name: h, who, lord }, about(34 + k * 13), lord ? 25 : 19, lord ? 23 : 18, { yard: 2, cls: 'manor', form: 'court' });
  });
  Object.assign(P, { hideouts, onSquare: square.map(x => ({ kind: x.kind, name: x.name })) });
  return specials;
}

function places(P) {
  const { R, RAD, fronts, edgeOf, shape, fits, middleOf } = P;
  const specials = wishes(P),
    buildings = [],
    unplaced = [];
  let rank = 1;
  const { heart, river, riverWidth } = P;
  const across = p => {
    for (let k = 0; river && k <= 12; k++) {
      const q = [p[0] + ((heart[0] - p[0]) * k) / 12, p[1] + ((heart[1] - p[1]) * k) / 12];
      if (river.some(r => dist(r, q) < riverWidth)) return true;
    }
    return false;
  };
  /* the hall and the lord's house stand on the market's side of the river, where the inner wall can guard them */
  const guarded = x => x.kind === 'hall' || x.lord;
  for (const x of specials) {
    const F = fronts.map(f => [dist(f.p, x.spot) + (guarded(x) && across(f.p) ? FAR_BANK : 0), f]).sort((a, b) => a[0] - b[0]);
    let done = false;
    for (const small of SMALLER) {
      if (done) break;
      for (const [, f] of F) {
        const e = edgeOf(f);
        if (!e || (x.outside ? hyp(...e.at) < RAD * RIM.from || hyp(...e.at) > RAD * RIM.to : hyp(...e.at) > RAD * 1.02)) continue;
        if (x.outside && P.seaD(...e.at) > -14) continue;
        if (x.open && P.seaD(...e.at) > -14) continue; /* worked land: never on the boards over the water */
        const y = x.yard || 0,
          big = shape(e.at, e.a, x.w * small + 2 * y, x.d * small + 2 * y, 0);
        if (!fits(big, BUILT)) continue;
        const p = [e.at[0] + Math.cos(e.a) * y, e.at[1] + Math.sin(e.a) * y],
          q = shape(p, e.a, x.w * small, x.d * small, (R() - 0.5) * 1.5);
        const { spot, w, d, history, yard, ...rest } = x;
        done = true;
        buildings.push({ ...rest, rank: rank++, lot: big, shape: q, at: middleOf(q), face: e.a });
        break;
      }
    }
    /* a tower on a ridge needs no road: any clear ground beyond the houses will do */
    for (let k = 0; x.outside && !done && k < 60; k++) {
      const a = k * 2.4, r = RAD * (RIM.from + 0.1 + k * 0.008), c = [Math.cos(a) * r, Math.sin(a) * r];
      if (P.seaD(...c) > -14) continue;
      const q = shape(c, a, x.w, x.d, 0);
      if (!fits(q, BUILT)) continue;
      const { spot, w, d, history, yard, ...rest } = x;
      done = true;
      buildings.push({ ...rest, rank: rank++, lot: q, shape: q, at: middleOf(q), face: a });
    }
    if (!done) unplaced.push(x.name || x.kind);
  }
  Object.assign(P, { buildings, rank, unplaced });
}
module.exports = { places };

};
D['./plan_plots.js'] = function (module, exports, require) {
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

};
D['./plan_rocks.js'] = function (module, exports, require) {
/* plan_rocks.js: the last step of a stilt town: rock platforms. Laz (Dec 2026): some Horaro halls have their door low on the rocks, so shelves of
   grown stone just above the water belong in the layout beside the stilts and boards. Each public building over the water gets one against its
   wall, with steps up to the nearest boards and, where there is open water, a side for boats.
   Reads: T, seaD, DEEP, streets, buildings, piers, market. Writes: P.rocks [{ shape, by, steps: [on the rock, on the boards], moor: point or null }];
   a home or two may give way.
   Dice: P.R. May use: plan_tools.js. */
const { TAU, hyp, dist } = require('./plan_tools.js');
const PUBLIC = /^(guild hall|merchants' hall|hall|inn|school|landmark)$/;
const SIZE = { across: 6.5, out: 5, wobble: 1.3 }; /* metres: half the length along the wall, half the depth, and how uneven the edge is */
const WAYS = 16; /* directions tried round each building */
const STEPS_REACH = 16; /* metres: the longest steps or ramp from rock to boards */
const GIVE_WAY = 2; /* the most homes that make room for one platform */
const BOAT = 7; /* metres of open water a boat needs beside the rock */

const inside = (p, S) => {
  let on = false;
  for (let i = 0, j = S.length - 1; i < S.length; j = i++) {
    const a = S[i], b = S[j];
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on;
  }
  return on;
};
const meet = (A, B) => A.some(p => inside(p, B)) || B.some(p => inside(p, A));
/* how far out from its middle a building reaches in one direction */
const reach = (b, a) => Math.max(...b.shape.map(p => (p[0] - b.at[0]) * Math.cos(a) + (p[1] - b.at[1]) * Math.sin(a)));

/* an uneven shelf whose flat side lies along the building's wall */
function shelf(b, a, wob) {
  const r = reach(b, a) + SIZE.out - 1, c = [b.at[0] + Math.cos(a) * r, b.at[1] + Math.sin(a) * r], out = [];
  for (let k = 0; k < 10; k++) {
    const t = (k / 10) * TAU, u = Math.cos(t) * (SIZE.out + wob[k]), v = Math.sin(t) * (SIZE.across + wob[(k + 3) % 10]);
    out.push([c[0] + Math.cos(a) * u - Math.sin(a) * v, c[1] + Math.sin(a) * u + Math.cos(a) * v]);
  }
  return { c, shape: out };
}

function rocks(P) {
  const { T, R, seaD, DEEP, streets, buildings, piers, market } = P, made = (P.rocks = []);
  if (!T.stilts) return;
  const square = (q, by) => market.some(m => dist(m, q) < m[2] + by); /* the market is planked over */
  const boards = streets.flatMap(q => q.line.map(p => ({ p, w: q.w })));
  for (const b of buildings.filter(x => PUBLIC.test(x.kind) && seaD(...x.at) > 0)) {
    const wob = Array.from({ length: 10 }, () => (R() * 2 - 1) * SIZE.wobble);
    let best = null;
    for (let w = 0; w < WAYS; w++) {
      const a = (b.face || 0) + (w / WAYS) * TAU, { c, shape } = shelf(b, a, wob);
      if (shape.some(p => seaD(...p) < 1 || seaD(...p) > DEEP) || P.noLanding(c) || made.some(m => meet(m.shape, shape)) || shape.some(p => square(p, 1))) continue;
      if (boards.some(s => inside(s.p, shape) || shape.some(p => dist(p, s.p) < s.w + 0.4))) continue;
      const hit = buildings.filter(o => o !== b && meet(o.shape, shape));
      if (hit.length > GIVE_WAY || hit.some(o => o.kind !== 'home')) continue;
      const near = boards.reduce((m, s) => (dist(s.p, c) < dist(m.p, c) ? s : m));
      if (dist(near.p, c) > STEPS_REACH) continue;
      const from = shape.reduce((m, p) => (dist(p, near.p) < dist(m, near.p) ? p : m)), mid = [(from[0] + near.p[0]) / 2, (from[1] + near.p[1]) / 2];
      const blocks = buildings.filter(o => o !== b && !hit.includes(o) && inside(mid, o.shape)).length;
      const free = q => seaD(...q) > 1 && !square(q, 4) &&
        !buildings.some(o => !hit.includes(o) && dist(o.at, q) < BOAT) && !boards.some(s => dist(s.p, q) < BOAT) && !piers.some(l => l.some(p => dist(p, q) < BOAT));
      const moor = shape.map(p => { const l = hyp(p[0] - c[0], p[1] - c[1]); return [p[0] + ((p[0] - c[0]) / l) * 4, p[1] + ((p[1] - c[1]) / l) * 4]; }).find(free) || null;
      const cost = hit.length * 3 + blocks * 8 + dist(from, near.p) * 0.3 - (moor ? 5 : 0);
      if (!best || cost < best.cost) best = { cost, hit, rock: { shape, by: b.name || b.kind, steps: [from, near.p], moor } };
    }
    if (!best) continue;
    for (const o of best.hit) { buildings.splice(buildings.indexOf(o), 1); P.homes--; }
    made.push(best.rock);
  }
}
module.exports = { rocks };

};
D['./plan_walk.js'] = function (module, exports, require) {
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

};
D['./plan_walls.js'] = function (module, exports, require) {
/* plan_walls.js: two rules of Laz's about walls (Dec 2026), used by townplan.js.
   1. A town with no outer wall still has a smaller one round its most important buildings, if only a palisade.
   2. No Horaro dock comes ashore outside a town's wall, and no wall is built round the sea side (see noLanding in plan_gates.js).
   Reads: the plan so far. Writes: nothing; it gives back what to add. Dice: none. May use: nothing else. */
const STONE_FROM = 4000; /* people: a town this large builds its inner wall in stone, a smaller one in stakes */
const MARGIN = 6;        /* metres between a wall and the buildings it guards */
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/* what a town guards first; anything else of note counts a little, homes and roadside trades not at all */
const RANKS = { hall: 8, granary: 5, 'guild hall': 4, shrine: 3, family: 2, home: 0, smithy: 0, inn: 0 };
const WEIGHT = x => (x.lord ? 9 : RANKS[x.kind] ?? 1);

/* the tightest ring of points round a set of points, in order */
function hull(P) {
  const p = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = q => { const h = []; for (const x of q) { while (h.length > 1 && turn(h[h.length - 2], h[h.length - 1], x) <= 0) h.pop(); h.push(x); } h.pop(); return h; };
  return [...half(p), ...half([...p].reverse())];
}
const inside = (p, ring) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const a = ring[i], b = ring[j];
  if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) on = !on; } return on; };
const crosses = (shape, ring) => { const n = shape.filter(p => inside(p, ring)).length; return (n > 0 && n < shape.length) || ring.some(p => shape.some(q => dist(p, q) < 3)); };

/* c = { size, people, radius, heart, market, buildings, streets, riverGap(p) metres to the water's edge, even(line, step) } */
function innerWall(c) {
  const across = p => { for (let k = 1; k < 12; k++) if (c.riverGap([p[0] + ((c.heart[0] - p[0]) * k) / 12, p[1] + ((c.heart[1] - p[1]) * k) / 12]) < 0) return true; return false; };
  const near = c.buildings.filter(b => WEIGHT(b) && !b.outside && dist(b.at, c.heart) < Math.max(60, c.radius * (b.lord || b.kind === 'hall' ? .95 : .42)) && !across(b.at));
  const core = near.sort((a, b) => WEIGHT(b) - WEIGHT(a) || dist(a.at, c.heart) - dist(b.at, c.heart)).slice(0, 5); if (!core.length) return null;
  let pts = [...core.flatMap(b => b.lot || b.shape), ...c.market.flatMap(m => [0, 1, 2, 3].map(k => [m[0] + Math.cos(k * 1.571) * m[2], m[1] + Math.sin(k * 1.571) * m[2]]))], ring = null;
  const others = c.buildings.filter(b => b.kind !== 'home' && !core.includes(b));
  for (let round = 0; round < 8; round++) {
    const h = hull(pts), mx = h.reduce((s, p) => s + p[0], 0) / h.length, my = h.reduce((s, p) => s + p[1], 0) / h.length;
    ring = h.map(p => { const l = Math.hypot(p[0] - mx, p[1] - my) || 1; return [p[0] + ((p[0] - mx) / l) * MARGIN, p[1] + ((p[1] - my) / l) * MARGIN]; });
    ring = c.even([...ring, ring[0]], 5);
    const n = ring.length, soft = (p, i) => { const a = ring[(i + n - 1) % n], b = ring[(i + 1) % n]; return [(a[0] + 4 * p[0] + b[0]) / 6, (a[1] + 4 * p[1] + b[1]) / 6]; };
    for (let k = 0; k < 3; k++) ring = ring.map(soft);
    const hit = others.filter(b => crosses(b.lot || b.shape, ring) && !pts.includes((b.lot || b.shape)[0])); if (!hit.length) break;
    for (const b of hit) pts = pts.concat(b.lot || b.shape); /* never through a notable building: go round it */
  }
  /* gates on the real streets; back lanes simply end at the wall, unless there would be fewer than two ways in */
  const found = []; for (const q of c.streets) for (let i = 1; i < q.line.length; i++) if (inside(q.line[i], ring) !== inside(q.line[i - 1], ring)) {
    const p = q.line[i], o = q.line[i - 1]; found.push({ at: p, a: Math.atan2(p[1] - o[1], p[0] - o[0]), kind: q.kind, big: q.kind === 'main' }); }
  const rank = { main: 0, way: 1, lane: 2 }, gates = []; for (const g of found.sort((a, b) => rank[a.kind] - rank[b.kind])) {
    if (c.riverGap(g.at) < 2 || gates.some(x => dist(x.at, g.at) < 12) || (g.kind === 'lane' && gates.length >= 2)) continue; gates.push(g); }
  /* the river closes the side it runs along */
  const runs = [[]]; for (const p of [...ring, ring[0]]) { if (c.riverGap(p) < 1) { if (runs[runs.length - 1].length) runs.push([]); } else runs[runs.length - 1].push(p); }
  const made = c.size >= STONE_FROM ? (c.people === 'Roduro' ? 'grown' : 'stone') : 'palisade';
  return { made, ring, runs: runs.filter(r => r.length > 1), gates, guards: core.map(b => b.name || b.kind), hits: s => crosses(s, ring) };
}

module.exports = { innerWall };

};
D['./townplan.js'] = function (module, exports, require) {
/* townplan.js: town plans (Laz, Dec 2026): where everything in a town stands. The history decides WHAT is there (ledger.js); this decides WHERE.
   plan(town) takes one town's record and gives back a plan in metres, centre (0,0), y down. Games draw it; a small game draws only the
   lowest ranks. SECOND DRAFT, not wired in. It grows a town in the order old towns grew (Laz: study very old European cities):
     1 paths: people walk in from every road and between the places they need; walked ground gets easier, so paths bend and merge
     2 a market where the ways meet: the street itself widens, it is not a drawn square
     3 lanes: wherever a spot is far from any path, someone walks one in; blocks come out in every size
     4 houses: narrow fronts, shoulder to shoulder along the street, oldest nearest the market; gardens behind; later ones fill the backs
     5 the wall last, round what is there; houses strung along the roads stay outside it
     6 the fields round it, and the scars the record holds
   Each step is a file, plan_<step>.js, whose header says what it reads and writes. Runs in a browser.
   Dice: one set, started in plan_ground.js from the town's name. Every step draws from it, so moving a step or a draw changes every town.

   THE PLAN OBJECT P, handed from step to step. Points are [x, y] in metres; a "square" is a number in the walking grid.
     the town    T its record; R the dice; want homes wanted; RAD the town's radius; FAR how far the land is drawn; YEAR now; listed what stands
     ground      waves, rough(x, y) unevenness 0 to 1; seaD(x, y) metres out from the shore, below 0 on land; DEEP how far out stilts go;
                 shallow(p); river its line or null; riverWidth
     grid        N squares on a side; at(square) its middle; idx(p) its square or -1; cost to cross; wet; used 1 path, 2 main road; edge(bearing)
     walking     walk(from, goal, soft, own) finds a way; lay(squares, kind) treads it in; streets { kind, line, w }; bridges
     paths       home the square roads make for; inbound the roads; great the great landmark, greatAt where it stands;
                 kept ground nobody builds a lane on; heart home in metres; market rounds [x, y, radius]
     plots       fronts places a house could face a street; edgeOf(front); shape(...); fits(shape, by) takes the ground; middleOf(shape)
     buildings   buildings; rank the next one to give; homes how many; unplaced no room for them; hideouts syndicates; onSquare in the market
     wall        wall its line; outside(p); noLanding(p) too near a shore outside the wall for a dock; riverGap(p) metres to the water; gates; posterns; towers; inner the smaller wall
     last        fields; scars; patched the stretch of wall mended after a siege; piers;
                 rocks the low stone platforms beside halls over the water */
const { dist } = require('./plan_tools.js');
const { ground } = require('./plan_ground.js');
const { walker } = require('./plan_walk.js');
const { paths } = require('./plan_paths.js');
const { lanes, marketPlace } = require('./plan_lanes.js');
const { plots } = require('./plan_plots.js');
const { places } = require('./plan_places.js');
const { homes } = require('./plan_homes.js');
const { wallAndGates } = require('./plan_gates.js');
const { fieldsAndScars } = require('./plan_fields.js');
const { rocks } = require('./plan_rocks.js');
const ONE_BRIDGE = 16; /* metres: two crossings nearer than this share a bridge */

const STILTS = { from: 0.08, most: 0.85 }; /* the Horaro share of a coastal town that builds stilts, and the most of a town that can stand on them */

function plan(town) {
  const horaro = (town.mix || {}).Horaro || 0;
  const T = { ...town, stilts: town.sea != null && horaro > STILTS.from ? Math.min(STILTS.most, horaro) : 0 };
  const P = ground(T);
  walker(P);
  paths(P);
  lanes(P);
  marketPlace(P);
  plots(P);
  places(P);
  homes(P);
  wallAndGates(P);
  fieldsAndScars(P);
  rocks(P);
  return result(P);
}

/* what the games get */
function result(P) {
  const { T, inner, bridges } = P;
  return {
    name: T.name,
    people: T.people,
    size: T.size,
    radius: P.RAD,
    far: P.FAR,
    river: P.river,
    riverWidth: P.riverWidth,
    walls: T.walls,
    inner: inner && { made: inner.made, ring: inner.ring, runs: inner.runs, gates: inner.gates, guards: inner.guards },
    wall: P.wall,
    wallRuns: P.wallRuns,
    gates: P.inner ? [] : P.gates, /* only a town with an outer wall has these; the inner wall lists its own */
    posterns: P.posterns,
    towers: P.inner ? [] : P.towers,
    patched: P.patched,
    scars: P.scars,
    piers: P.piers,
    rocks: P.rocks, /* low shelves of grown stone against the public buildings of a stilt town */
    stilts: !!T.stilts,
    sea: T.sea ?? null,
    seaD: P.seaD,
    deep: P.DEEP,
    streets: P.streets,
    market: P.market,
    stalls: P.listed.some(x => x.kind === 'market'),
    onSquare: P.onSquare,
    heart: P.heart,
    bridges: bridges.filter((b, i) => bridges.findIndex(c => dist(b, c) < ONE_BRIDGE) === i),
    buildings: P.buildings,
    fields: P.fields,
    homes: P.homes,
    unplaced: P.unplaced,
  };
}
module.exports = { plan };

};
D['./ledger.js'] = function (module, exports, require) {
// Settlement ledger (Laz): for every town and settlement, everything built, damaged, destroyed, rebuilt or changed,
// taken straight from the record (no invented damage): each structure with its history and its state in the last year,
// plus the town-wide events (fires, floods, quakes, sacks, raids, swallowing) a map should show the marks of.
// Each structure carries a placement hint for the map builder (where in or around the town it belongs).
function build(W, { P, full, END }) {
  const L = {}; /* place -> { structures: [], events: [] } */
  const at = pn => pn && W.places[pn] ? (L[pn] = L[pn] || { structures: [], events: [] }) : null;
  const who = f => { const p = f.actor && P(f.actor); return p ? full(p) : f.fac || null; };
  let n = 0;
  const add = (pn, s) => { const t = at(pn); if (!t) return null;
    if (s.built != null && s.kind !== 'quarter') { const same = t.structures.find(x => x.kind === s.kind && x.name === s.name && !['gone', 'ruined', 'burned', 'closed',
    'abandoned'].includes(x.state)); if (same) { same.history.push({ y: s.built, what: `enlarged${s.by ? ' by ' + s.by : ''}`, fact: s.fact ?? null }); return same;
    } } const o = { id: 's' + (++n), state: 'standing', history: [], ...s };
    o.history.push({ y: s.built, what: s.builtText || ('built' + (s.by ? ' by ' + s.by : '')), fact: s.fact ?? null }); t.structures.push(o); return o; };
  const find = (pn, test) => { const t = at(pn); return t ? t.structures.filter(x => !['gone', 'ruined'].includes(x.state) && test(x)).pop() : null; };
  const change = (o, y, state, what, fact) => { if (!o) return; if (state) o.state = state; o.history.push({ y, what, fact: fact ?? null }); };
  const event = (pn, y, kind, what, fact, extra) => { const t = at(pn); if (t) t.events.push({ y, kind, what, fact: fact ?? null, ...(extra || {}) }); };
  const WHERE = { tower: 'at the edge of town', well: 'in the town', mill: 'by the water', granary: 'by the fields', granaries: 'by the fields', road: 'the road out of town',
    bridge: 'over the river', walls: 'around the town', harbour: 'on the shore', cisterns: 'under the square', hall: 'in the centre', shrine: 'in the centre', school: 'in the centre',
    hospice: 'in the centre', market: 'in the centre', workshop: 'at the edge of town', memorial: 'in the square', boatyard: 'on the shore', orchard: 'outside the town',
    'road shrine': 'by the road out of town', 'merchants\' hall': 'by the market', 'guild hall': 'in the centre', house: 'among the houses', quarter: 'a quarter of the town',
    work: 'under or near the town' };
  const kindOfText = t0 => { const t = Object.keys(W.places).reduce((x, n) => x.split(n).join(''), String(t0));
    return /granar/.test(t) ? 'granary' : /bridge/.test(t) ? 'bridge' : /harbour/.test(t) ? 'harbour' : /cistern/.test(t) ? 'cisterns' : /walls/.test(t) ? 'walls'
      : /road shrine/.test(t) ? 'road shrine' : /shrine/.test(t) ? 'shrine' : /school/i.test(t) ? 'school' : /market/.test(t) ? 'market' : /tower/.test(t) ? 'tower'
      : /road/.test(t) ? 'road' : /hall/i.test(t) ? 'hall' : /mill/.test(t) ? 'mill' : /well/.test(t) ? 'well' : /cistern/.test(t) ? 'cisterns'
      : /kiln|mill|forge/.test(t) ? 'workshop' : 'building'; };
  const walls = pn => find(pn, s => s.kind === 'walls') || add(pn, { kind: 'walls', name: 'the town walls', built: null, builtText: 'standing before ' + (W.START || 300), where: WHERE.walls });
  const holderAt = (pl, y) => { for (const h of pl.held || []) if (y < h.until) return h.fac; return pl.holder || pl.lastHolder; };
  for (const f of W.facts) {
    const pn = f.place, y = f.y; if (pn && W.places[pn] && W.places[pn].swallowed && W.places[pn].swallowedY != null && y > W.places[pn].swallowedY) continue;
    switch (f.verb) {
      // --- built
      case 'publicWorks': { const k = kindOfText(f.what || ''); if (k === 'walls') { const w = walls(pn);
        change(w, y, 'standing', `${f.what}${f.how === 'credit' ? ' (on borrowed coin)' : ''}`, f.id); break; }
        add(pn, { kind: k, name: String(f.what || '').replace(/^(built|paved|put|raised|dug|rebuilt) /, '').replace(/ (at|over|out of|under|of) .*$/, '') || k, built: y, by: f.fac,
          how: f.how === 'credit' ? 'on borrowed coin' : 'from the treasury', cost: f.amount, where: WHERE[k] || 'in the town', fact: f.id, builtText: f.what }); break; }
      case 'buildHall': { const k = kindOfText(f.what || '');
        add(pn, { kind: k, name: f.what, built: y, by: who(f), how: 'a gift to the town', where: WHERE[k] || 'in the town', fact: f.id }); break; }
      case 'founded': add(pn, { kind: kindOfText(f.what || 'hall') === 'building' ? 'hall' : kindOfText(f.what || 'hall'), name: f.what, built: y, by: who(f), where: WHERE.hall, fact: f.id }); break;
      case 'tradeRouteHall': add(pn, { kind: 'merchants\' hall', name: 'a merchants\' hall', built: y, by: who(f), where: WHERE['merchants\' hall'], fact: f.id }); break;
      case 'shrine': add(pn, { kind: 'shrine', name: `a shrine to ${f.faith}`, faith: f.faith, built: y, by: who(f), where: WHERE.shrine, fact: f.id }); break;
      case 'pilgrimShrine': add(pn, { kind: 'road shrine', name: 'a road shrine', built: y, by: who(f), where: WHERE['road shrine'], fact: f.id }); break;
      case 'memorialRaised': add(pn, { kind: 'memorial', name: `${f.what} for ${f.snap && f.snap.target ? f.snap.target.name : 'the dead'}`, built: y, by: who(f), where: WHERE.memorial,
        fact: f.id }); break;
      case 'schoolFounded': add(pn, { kind: 'school', name: `a school of ${f.art}`, built: y, by: who(f), where: WHERE.school, fact: f.id }); break;
      case 'schoolGrew': change(find(pn, s => s.kind === 'school' && s.name === `a school of ${f.art}`), y, 'standing', 'grew; students came from other towns', f.id); break;
      case 'marketFounded': { add(pn, { kind: 'market', name: 'the market', built: y, by: null, builtText: `grew up${f.what ? ' where ' + f.what + ' had made the way easier' : ''}`,
        where: WHERE.market, fact: f.id }); break; }
      case 'hospiceOpened': add(pn, { kind: 'hospice', name: 'a house for the sick and the poor', built: y, by: who(f), where: WHERE.hospice, fact: f.id }); break;
      case 'hospiceGrew': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'standing', 'grew', f.id); break;
      case 'hospicePoor': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'run down', 'ran short of everything', f.id); break;
      case 'hospiceClosed': change(find(pn, s => s.kind === 'hospice' && s.state !== 'gone'), y, 'closed', 'closed', f.id); break;
      case 'workshopOpened': add(pn, { kind: 'workshop', name: `a workshop of ${f.what}`, built: y, by: who(f), where: WHERE.workshop, fact: f.id, owner: f.actor }); break;
      case 'workshopThrived': case 'workshopFamous': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'standing',
        f.verb === 'workshopFamous' ? 'became famous' : 'thrived', f.id); break;
      case 'workshopPassed': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, null, 'passed to an heir', f.id); break;
      case 'workshopFailed': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'closed', 'failed and closed', f.id); break;
      case 'workshopBurned': case 'workshopArson': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'burned',
        f.verb === 'workshopArson' ? 'burned; arson was claimed' : 'burned in the night', f.id); break;
      case 'workshopRebuilt': change(find(pn, s => s.kind === 'workshop' && s.owner === f.actor), y, 'rebuilt', 'rebuilt with what could be saved', f.id); break;
      case 'orchardPlanted': add(pn, { kind: 'orchard', name: f.what, built: y, by: who(f), where: WHERE.orchard, fact: f.id, owner: f.actor }); break;
      case 'orchardGrown': change(find(pn, s => s.kind === 'orchard' && s.owner === f.actor), y, 'standing', 'came into bearing', f.id); break;
      case 'orchardBurned': change(find(pn, s => s.kind === 'orchard' && s.owner === f.actor), y, 'burned', 'burned by raiders', f.id); break;
      case 'fleetBuilt': add(pn, { kind: 'boatyard', name: 'a boatyard for a new, deeper-keeled boat', built: y, by: who(f), where: WHERE.boatyard, fact: f.id }); break;
      case 'rebuildHomeDone': add(pn, { kind: 'house', name: 'a rebuilt house', built: y, by: who(f), builtText: `rebuilt after ${f.what}, bigger than before`, where: WHERE.house,
        fact: f.id }); break;
      case 'foundedSettlement': add(pn, { kind: 'settlement', name: pn, built: y, by: f.fac, builtText: `founded by ${f.fac} near ${f.near}`, where: 'the whole settlement', fact: f.id }); break;
      // --- walls
      case 'wallsBuilt': case 'cataWalls': change(walls(pn), y, 'standing', f.verb === 'cataWalls' ? `raised higher against ${f.what}` : 'built higher', f.id); break;
      case 'wallsCracked': change(walls(pn), y, 'damaged', `cracked when ${f.beast} walked past`, f.id); break;
      case 'cataHillAte': change(walls(pn), y, 'gone', `eaten down to the footings by ${f.what === 'the Waking' ? 'the Hill That Walks' : f.what}`, f.id); break;
      case 'stormStruck': case 'quakeStruck': if (f.wallsFell) change(walls(pn), y, 'damaged', `broken in ${f.what}`, f.id);
        event(pn, y, f.verb === 'stormStruck' ? 'storm' : 'quake', `${f.what}: about ${f.lost} lost${f.boats ? ', ' + f.boats + ' boats' : ''}`, f.id, { lost: f.lost }); break;
      // --- shrines closed or lost, guild halls changing hands
      case 'closedShrine': for (const pn2 of Object.keys(L)) for (const s of L[pn2].structures) if (s.kind === 'shrine' && s.faith === f.faith && s.state === 'standing' && W.places[pn2]
        && holderAt(W.places[pn2], y) === f.fac) change(s, y, 'closed', `closed by ${f.fac}`, f.id); break;
      case 'shrineLost': change(find(pn, s => s.kind === 'shrine' && s.faith === f.faith), y, 'closed', 'fighting over it; it stayed shut', f.id); break;
      case 'guildHallLost': { let g = find(pn, s => s.kind === 'guild hall' && s.guild === f.rival);
        if (!g) g = add(pn, { kind: 'guild hall', name: `the hall of ${f.rival}`, guild: f.rival, built: null, builtText: 'already standing', where: WHERE['guild hall'] });
        change(g, y, null, `taken over by ${f.guild}`, f.id); g.guild = f.guild; g.name = `the hall of ${f.guild}`; break; }
      // --- town-wide events: fires, floods, sacks, raids, the end of a town
      case 'townFire': { const q = add(pn, { kind: 'quarter', name: f.street, built: null, builtText: 'already standing', where: WHERE.quarter }); change(q, y, 'burned', 'burned', f.id);
        event(pn, y, 'fire', `fire took ${f.street}`, f.id); break; }
      case 'flood': event(pn, y, 'flood', `${f.coastal ? 'the sea' : 'the river'} came over the town; about ${f.lost} lost`, f.id, { lost: f.lost }); break;
      case 'rebuilt': { const q = f.kind === 'fire' ? find(pn, s => s.kind === 'quarter' && s.state === 'burned') : null;
        if (q) change(q, y, 'rebuilt', `rebuilt${f.better ? ', ' + f.better : ''}`, f.id); event(pn, y, 'rebuilt', `rebuilt after the ${f.kind}${f.better ? ', ' + f.better : ''}`, f.id); break; }
      case 'seaStorm': event(pn, y, 'boats lost', `${f.boats} boats lost at sea`, f.id); break;
      case 'placeTaken': event(pn, y, 'taken', `taken by ${f.fac} by force; about ${f.dead} dead`, f.id, { by: f.fac }); break;
      case 'plunder': event(pn, y, 'raided', `raided by ${f.fac}`, f.id, { by: f.fac }); break;
      case 'placeForDebt': event(pn, y, 'changed hands', `handed to ${f.fac} for a debt`, f.id, { by: f.fac }); break;
      case 'placeSold': event(pn, y, 'changed hands', `sold`, f.id); break;
      case 'placeAbandoned': event(pn, y, 'farms abandoned', `the outlying farms given up to ${f.beast}`, f.id); break;
      case 'cataWrecked': event(pn, y, 'wrecked', `${f.what}: ${f.how}; about ${f.lost} lost`, f.id, { lost: f.lost }); break;
      case 'workBegun': add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: null, by: who(f), builtText: `begun by ${who(f)} in ${y}`,
        where: WHERE[kindOfText(f.what || '')] || 'in the town', fact: f.id, state0: 'building' }); { const o = find(pn, x => x.name === f.what); if (o) o.state = 'being built'; } break;
      case 'greatWorkDone': { const o = find(pn, x => x.name === f.what && x.state === 'being built'); if (o) { change(o, y, 'standing', 'finished', f.id); o.built = y;
        } else add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: y, by: who(f), where: WHERE[kindOfText(f.what || '')] || 'in the town', fact: f.id }); break; }
      case 'workStalled': { const o = find(pn, x => x.name === f.what && x.state === 'being built'); if (o) change(o, y, 'unfinished', 'work stopped; the money ran out', f.id);
        else { const o2 = add(pn, { kind: kindOfText(f.what || ''), name: f.what, built: null, builtText: 'begun', where: WHERE[kindOfText(f.what || '')] || 'in the town' });
        change(o2, y, 'unfinished', 'work stopped; the money ran out', f.id); } break; }
      case 'inventWorks': add(pn, { kind: 'workshop', name: `the ${f.what}`, built: y, by: who(f), where: /mill/.test(f.what) ? 'by the water' : 'at the edge of town', fact: f.id }); break;
      case 'lawMade': if (/house|roof|walls|sick-houses/.test(f.law || '')) event(pn, y, 'building rule', `law: ${f.law}`, f.id, { rule: f.law }); break;
      case 'menaceRaid': if (f.ok) event(pn, y, 'farms burned', `the outlying farms burned by a band`, f.id); break;
      case 'holdBurn': event(pn, y, 'green cut back', `the green cut and burned back from the town`, f.id); break;
      case 'siegeFailed': event(pn, y, 'siege', `besieged by ${f.fac} and held; about ${f.dead} dead`, f.id, { by: f.fac }); break;
      case 'beastCame': event(pn, y, 'beast nearby', `${f.beast} made its lair near the town`, f.id); break;
      case 'realmSeatMoved': event(pn, y, 'became the seat', `became the seat of ${f.what}`, f.id); break;
      case 'routeOpened': event(pn, y, 'way opened', `${f.what} in use again`, f.id); break;
      case 'festivalFounded': event(pn, y, 'festival', `${f.fest} held here every year`, f.id); break;
      case 'townEmptying': event(pn, y, 'emptying', `${Math.round((f.share || 0) * 100)}% of the people fled ${f.beast}; houses stand empty`, f.id); break;
      case 'strangersStayed': event(pn, y, 'newcomers', `${f.who} settled and brought ${f.gift}`, f.id); break;
      case 'swallowed': case 'cataLost': { event(pn, y, 'lost', f.verb === 'swallowed' ? `swallowed by ${f.zone}` : `${f.how} in ${f.what}`, f.id); const t = at(pn);
        if (t) for (const s of t.structures) if (!['gone', 'ruined'].includes(s.state)) change(s, y, 'ruined', f.verb === 'swallowed' ? `lost to ${f.zone}` : `lost in ${f.what}`, f.id); break; }
    }
  }
  // the great works (delvings, holds, realm works) that stand in or under a town, with their own layered histories
  for (const w of W.works || []) { if (!at(w.town)) continue;
    const st = { inUse: 'in use', building: 'unfinished', left: 'abandoned', sealed: 'sealed', taken: 'taken', swallowed: 'ruined', flooded: 'flooded',
    collapsed: 'collapsed' }[w.state] || w.state || 'standing';
    const o = add(w.town, { kind: 'work', workKind: w.kind, name: String(w.what || w.kind).split(/:|,| cut | near | under /)[0].trim(), built: w.y, by: w.builder || w.group || null,
      where: WHERE.work, work: w.id, builtText: w.why ? 'built ' + w.why : 'built' });
    for (const l of w.layers || []) if (l.y !== w.y) change(o, l.y, null, l.t, l.fact); o.state = st; }
  // landmarks: built, strange and natural, with the grand title where it lies
  for (const lm of W.landmarks || []) { if (!at(lm.place)) continue;
    const o = add(lm.place, { kind: 'landmark', landmark: lm.kind, name: lm.name, grand: !!lm.grand, natural: !!lm.natural, strange: !!lm.strange, text: lm.text || null, built: lm.built,
    by: lm.by, invest: Math.round(lm.invest || 0),
    where: lm.natural ? 'the town grew up around it' : lm.kind === 'lighthouse' ? 'on the headland' : lm.kind === 'hole' ? 'in the middle of the town' : 'a landmark of the town',
    builtText: (lm.history[0] || {}).t || 'built' });
    o.history = lm.history.map(h => ({ y: h.y, what: h.t, fact: h.fact })); o.state = lm.state; }
  // guild halls that stand today and weren't already recorded
  for (const g of W.guilds || []) { if (g.gone) continue;
    for (const pn of [...new Set([g.hq, ...(g.halls || [])].filter(Boolean))]) if (at(pn) && !find(pn, s => s.kind === 'guild hall' && s.guild === g.name)) add(pn, { kind: 'guild hall',
    name: `the hall of ${g.name}`, guild: g.name, built: pn === g.hq ? g.y : null, by: pn === g.hq ? g.founder || null : null, where: WHERE['guild hall'],
    builtText: pn === g.hq ? 'founded as its first hall' : 'opened' }); }
  /* a syndicate's hall is a secret: whoever reads this list must not put a sign on it */
  const secretGuild = new Set((W.guilds || []).filter(g => g.kind === 'crime').map(g => g.name));
  for (const t of Object.values(L)) for (const s of t.structures) if (s.guild && secretGuild.has(s.guild)) s.hidden = true;
  /* the everyday buildings, with everyone who kept them (goals_keepers.js) */
  for (const k of W.keepers || []) { if (!at(k.town)) continue; let s = find(k.town, x => x.kept === k.at || (x.kind === 'market' && k.kind === 'market'));
    if (!s) s = add(k.town, { kind: k.kind, name: k.at, kept: k.at, built: k.after || k.since < (W.START || 300) ? null : k.since,
      builtText: 'standing', where: k.kind === 'smithy' ? 'near a gate' : 'in the centre' });
    (s.keepers = s.keepers || []).push({ id: k.id, name: k.name, people: k.people, from: k.since, to: k.until }); if (k.until == null) s.keeper = k.id; }
  // a town emptied in the history: what stands is abandoned
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn]; if (!pl) continue; if (pl.swallowed) { const sy = pl.swallowedY ?? W.year;
    for (const x of t.structures) { x.history = x.history.filter(h => h.y == null || h.y <= sy || /lost|swallowed/.test(h.what));
    if (!['gone', 'ruined'].includes(x.state)) change(x, sy, 'ruined', `lost with the town${pl.swallowedBy ? ' to ' + pl.swallowedBy : ''}`, null); } }
    if (pl.emptiedY && !t.events.some(e => e.kind === 'emptied')) event(pn, pl.emptiedY, 'emptied', `left empty when ${pl.lastHolder || 'its people'} scattered`, null); }
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn];
    if (pl && !pl.holder && !pl.swallowed && pl.emptiedY) { for (const s of t.structures) if (['standing', 'rebuilt', 'in use'].includes(s.state)) change(s, pl.emptiedY, 'abandoned',
    'abandoned', null); } }
  /* the walls on the list and the town's wall level say the same thing */
  for (const [pn, pl] of Object.entries(W.places)) { if ((pl.walls || 0) > 0 && !pl.swallowed) walls(pn); }
  for (const [pn, t] of Object.entries(L)) { const pl = W.places[pn] || {}, w = t.structures.find(s => s.kind === 'walls'); if (!w) continue; w.level = pl.walls || 0;
    if (!w.level && !['gone', 'ruined', 'abandoned'].includes(w.state)) { w.state = 'gone'; w.history.push({ y: null, what: 'no longer standing', fact: null }); } }
  for (const t of Object.values(L)) { t.events.sort((a, b) => a.y - b.y); for (const s of t.structures) s.history.sort((a, b) => (a.y ?? -1) - (b.y ?? -1)); }
  return L;
}
module.exports = { build };

};
D['./ground.js'] = function (module, exports, require) {
/* ground.js: what lies round a spot on the island map, worked out once while the starting world is built (broad_world.js).
   The town planner (townplan.js) needs it: which way the sea lies, where a river runs through, and where a new town could stand.
   Reads: the map (worldmap/map.json) and its list of useful sites. Dice: none. Runs only in Node, never in a browser. */
const NEAR_SHORE = 4; /* a coastal town stands on the shore; it is moved there if the map put it up to this many squares inland */
const RIVER_BEND = 1.2; /* radians: a river that enters and leaves on nearly the same side only touches the town */
const NEW_TOWN = { from: 4, to: 12, apart: 3.5 }; /* miles from the mother town, and from every other town and site in use */

const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

function ground(M) {
  const N = M.N, MI = M.cell;
  const at = (x, y) => (x < 0 || y < 0 || x >= N || y >= N ? 'sea' : M.B[y * N + x]);
  const wet = (x, y) => { const b = at(x, y); return b === 'sea' || b === 'shallows'; };
  const dry = (x, y) => !wet(x, y) && at(x, y) !== 'lake';
  const onShore = (x, y) => dry(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => wet(x + a, y + b));
  const around = (x, y, r, fn) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) if (Math.hypot(a, b) <= r + .45) fn(x + a, y + b, Math.hypot(a, b), a, b); };

  /* the nearest shore square to a spot, or null if the sea is too far; `used` holds 'x,y' of squares already taken */
  const shore = (x, y, used) => { let best = null; around(x, y, NEAR_SHORE + 1, (X, Y, d) => {
    if (onShore(X, Y) && !used.has(X + ',' + Y) && (!best || d < best.d)) best = { x: X, y: Y, d }; }); return best; };

  /* the lie of the land round a town: sea = bearing of open water (null inland), river = bearings where it comes in and goes out */
  const lie = (x, y) => {
    let sx = 0, sy = 0, n = 0; around(x, y, 3, (X, Y, d, a, b) => { if (d && wet(X, Y)) { sx += a / d; sy += b / d; n++; } });
    /* on a spit the water lies on both sides and the sum says nothing: take the open side next to the town */
    const side = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([a, b]) => wet(x + a, y + b));
    const sea = !onShore(x, y) ? null : n > 1 && Math.hypot(sx, sy) > .5 ? Math.atan2(sy, sx) : Math.atan2(side[1], side[0]);
    const flows = (X, Y) => X >= 0 && Y >= 0 && X < N && Y < N && !!M.river[Y * N + X];
    const seen = new Set(), queue = []; around(x, y, 1, (X, Y) => { if (flows(X, Y)) { queue.push([X, Y]); seen.add(X + ',' + Y); } });
    for (const [X, Y] of queue) around(X, Y, 1, (u, v) => { const k = u + ',' + v; if (!seen.has(k) && flows(u, v) && Math.hypot(u - x, v - y) < 4.3) { seen.add(k); queue.push([u, v]); } });
    const out = queue.filter(([X, Y]) => Math.hypot(X - x, Y - y) >= 2).map(([X, Y]) => Math.atan2(Y - y, X - x));
    let river = null, most = RIVER_BEND; for (const p of out) for (const q of out) if (turn(p, q) > most) { most = turn(p, q); river = [+p.toFixed(3), +q.toFixed(3)]; }
    return { sea: sea == null ? null : +sea.toFixed(3), river };
  };

  /* free spots near a town where people could settle later, best first */
  const room = (t, sites, taken) => sites.filter(s => dry(s.x, s.y) && ['valley', 'grain', 'pasture', 'timber', 'farm', 'crossing', 'stone', 'ore'].includes(s.kind))
    .map(s => ({ s, d: Math.hypot(s.x - t.x, s.y - t.y) * MI }))
    .filter(({ s, d }) => d >= NEW_TOWN.from && d <= NEW_TOWN.to && taken.every(p => Math.hypot(s.x - p.x, s.y - p.y) * MI >= NEW_TOWN.apart))
    .sort((a, b) => a.d - b.d).map(q => q.s);
  return { shore, onShore, lie, room, dry };
}
module.exports = { ground };

};
const API = { plan: req('./townplan.js').plan, ledger: req('./ledger.js').build, ground: req('./ground.js').ground };
if (root) root.TownPlan = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : null);
