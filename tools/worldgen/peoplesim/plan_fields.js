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
function piers({ T, R, streets, shallow, buildings, outside, stakes }) {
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
        const good = q => shallow(q) && free(best, q) && !(stakes.length && outside([q[0] * 1.05, q[1] * 1.05])); /* piers stay inside the stakes */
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
