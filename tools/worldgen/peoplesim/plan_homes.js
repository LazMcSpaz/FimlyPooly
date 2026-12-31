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
