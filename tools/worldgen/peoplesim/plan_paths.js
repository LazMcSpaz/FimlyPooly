/* plan_paths.js: step 1 of a town plan: the paths. People walk in from every road and between the places they need; the great landmark keeps
   its ground free.
   Reads: T, the ground and grid, P.walk and P.lay. Writes: P.edge, home, inbound, great, greatAt, kept; streets, used and cost.
   Dice: P.R. May use: plan_tools.js. */
const { CELL, TAU, hyp, dist, dAng } = require('./plan_tools.js');
const RIM = 0.97; /* roads start this far out, as a share of the land drawn */
const OLD_WALL_FROM = 420; /* homes: a town this large outgrew an earlier wall */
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
  const inbound = ends.map(([a, k]) => ({
    a,
    kind: k,
    cells: lay(
      walk(edge(a), i => i === home, null, true),
      k,
    ),
  }));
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
      const v = atSea ? (Math.abs(seaD(...p) - DEEP * 0.8) < 14 ? 60 - Math.abs(d - RAD * 0.6) * 0.2 : -1) : clear - d * 0.08;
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
