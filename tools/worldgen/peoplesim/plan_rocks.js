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
