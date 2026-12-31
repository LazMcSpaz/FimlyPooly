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
