/* Sellswords hex battles: the MAP BUILDER. Pure and seeded; no drawing, no Date, no Math.random. Works in node.

   ONE FUNCTION matters: buildMap(o) -> map
     o = { kind,      what the fight is: field ambush escort raid relic rescue beast delve walls
           ctx,       the place card from place.js (battlekit/CONTRACT.md): land, near, season, town, site..; any part may be missing
           culture,   roduro | horaro | qotiro | tadoro | generic: whose buildings stand here
           seed,      whole number; the same o always gives the same map
           foeKind,   outlaw house guard dead pack great
           goal,      rout hold grab rescue raid cart (what the engine will ask for; see goals below)
           fight,     the fight's own whole number: only for where people start and small clutter (seed belongs to the place)
     size }     0 small (9x13), 1 middle (11x15), 2 large (13x17)
     map = { w, h,
             cells:  { 'q,r': { t: terrain type (a BKGround.TYPES key), h: level 0|1|2 } }   every hex of the board
             pieces: [{ id, yaw, q, r }]   art pieces; what they block comes ONLY from the piece data (PIECES)
             starts: ['q,r'..]             where the player may deploy (near the bottom edge)
             enemyStarts: ['q,r'..]        where enemy groups begin, best spots first
             goals:  [{ q, r, k }]         k: relic | captive | store (a raid needs 2-3 stores)
             props:  [{ q, r, k }]         things to search: k = chest
             ambush: ['q,r'..]             covered hexes where hidden enemies wait (may be empty)
             road:   ['q,r'..]             bottom to top, for the cart (goal 'cart' needs it)
             wave:   ['q,r'..]             top edge hexes where later enemies walk on (goal 'hold') }

   RULES A MAP MUST KEEP (check(map) returns a list of what is wrong; [] is good; tests run it on hundreds of maps):
     - starts: at least 8 free hexes in the bottom rows; enemyStarts: at least 7 free hexes, 5+ rows from every start
     - every enemy start, goal and the road can be walked to from the starts
     - a goal's own hex, or one next to it, can be stood on
   To flesh maps out: add or change the recipes in PLACES. Ask for art by TAG with pick(), never by id, so a map still
   works when a pack is missing: pick falls back to the plain stand-in pieces in STANDINS, which the screen draws itself.

   SAVES: a finished battle's result is stored in the save, so changing maps later does not break finished fights. A fight
   left half-way when a new build arrives is started again from its deployment if its map changed (see game.js, hexStart). */
(function (root) {
  const DIRS = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];   /* E SE SW W NW NE, as BKUnits dir 0..5 */
  /* used when out/ground.js is not loaded (node, or before the art arrives); same keys as BKGround.TYPES */
  const TYPES = {
    grass: { move: 1, cover: 0 }, longgrass: { move: 1, cover: 1, burn: 1 }, dirt: { move: 1, cover: 0 }, road: { move: 1, cover: 0 },
    mud: { move: 2, cover: 0 }, gravel: { move: 1, cover: 0 }, sand: { move: 1, cover: 0 }, rock: { move: 1, cover: 0 }, scree: { move: 2, cover: 0 },
    shallows: { move: 2, cover: 0, water: 1 }, deep: { move: 0, cover: 0, water: 2 }, marsh: { move: 3, cover: 0, water: 1 }, snow: { move: 2, cover: 0 },
    ash: { move: 1, cover: 0 }, overgrowth: { move: 2, cover: 1, burn: 1 }, stonefloor: { move: 1, cover: 0 }, cavefloor: { move: 1, cover: 0 },
    chasm: { move: 0, cover: 0, pit: 1 }, cliff: { move: 0, cover: 0, wall: 1 }, cavewall: { move: 0, cover: 0, wall: 1 }, plank: { move: 1, cover: 0, burn: 1 },
  };
  /* plain pieces the screen can draw by itself: one for every tag a recipe asks for */
  const F = (q, r) => ({ q, r, fill: 'full', frac: .9 }), PT = (q, r, frac) => ({ q, r, fill: 'part', frac: frac || .35, spots: [[-20, 8], [20, 8], [-8, 16], [10, -8]] });
  const STANDINS = [
    { id: 'x_rock', tags: ['rock', 'highcover', 'blocks_sight', 'field', 'forest', 'lair', 'road', 'shore'], hexes: [F(0, 0)] },
    { id: 'x_rocks', tags: ['rock', 'lowcover', 'seethrough', 'field', 'forest', 'lair', 'road', 'shore'], hexes: [PT(0, 0)] },
    { id: 'x_tree', tags: ['tree', 'highcover', 'burnable', 'field', 'forest', 'road'], hexes: [PT(0, 0)] },
    { id: 'x_bush', tags: ['bush', 'lowcover', 'burnable', 'seethrough', 'field', 'forest', 'road'], hexes: [PT(0, 0)] },
    { id: 'x_tent', tags: ['tent', 'burnable', 'blocks_sight', 'camp', 'hideout'], hexes: [F(0, 0)] },
    { id: 'x_house', tags: ['house', 'blocks_sight', 'burnable', 'village'], hexes: [F(0, 0), F(1, 0)] },
    { id: 'x_store', tags: ['store', 'house', 'blocks_sight', 'burnable', 'village', 'camp'], hexes: [F(0, 0)] },
    { id: 'x_barrels', tags: ['barrel', 'lowcover', 'burnable', 'seethrough', 'village', 'camp', 'hideout'], hexes: [PT(0, 0)] },
    { id: 'x_cart', tags: ['cart', 'lowcover', 'burnable', 'seethrough', 'road', 'camp'], hexes: [PT(0, 0)] },
    { id: 'x_fire', tags: ['fire', 'seethrough', 'camp', 'hideout'], hexes: [F(0, 0)] },
    { id: 'x_wall', tags: ['wall', 'highcover', 'blocks_sight', 'siege', 'ruin'], hexes: [F(0, 0)] },
    { id: 'x_lowwall', tags: ['lowwall', 'wall', 'lowcover', 'seethrough', 'ruin', 'siege'], hexes: [PT(0, 0)] },
    { id: 'x_ruin', tags: ['ruin', 'highcover', 'ruined'], hexes: [PT(0, 0, .5)] },
    { id: 'x_lair', tags: ['lair', 'blocks_sight', 'den'], hexes: [F(0, 0), F(1, 0), PT(0, 1)] },
    { id: 'x_shrine', tags: ['shrine', 'blocks_sight', 'ruin', 'underground'], hexes: [F(0, 0)] },
  ].map(p => ({ yaw: 0, name: p.id.slice(2), culture: 'any', standin: 1, ...p }));

  let CAT = [], BYKEY = {}, HAS = {};
  /* the art catalogue (hexbattle/pieces.js, made by make_pieces.js from out/*.json): [{id,name,culture,tags,yaw,hexes}] */
  function setPieces(list) { CAT = STANDINS.concat(list || []); BYKEY = {}; HAS = {}; for (const p of CAT) { BYKEY[p.id + '|' + (p.yaw || 0)] = p; if (!p.standin) for (const t of p.tags || []) HAS[t] = 1; } }
  setPieces((root && root.BKPieces) || (typeof require === 'function' && typeof module !== 'undefined' ? (() => { try { return require('./pieces.js'); } catch (e) { return []; } })() : []));
  const pieceOf = p => BYKEY[p.id + '|' + (p.yaw || 0)] || null;

  const key = (q, r) => q + ',' + r, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const mul = a => () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const hash = (a, b, c) => { let h = 2166136261 ^ a; h = Math.imul(h ^ b, 16777619); h = Math.imul(h ^ c, 16777619); h ^= h >>> 13; h = Math.imul(h, 1540483477); return ((h ^ h >>> 15) >>> 0) / 4294967296; };
  /* rows are straight on screen: column c of row r is q = c - floor(r/2) */
  const qOf = (c, r) => c - (r >> 1), cOf = (q, r) => q + (r >> 1);
  const dist = (a, b) => { const dq = a.q - b.q, dr = a.r - b.r; return (Math.abs(dq) + Math.abs(dr) + Math.abs(dq + dr)) / 2; };

  /* ---- a board being drawn up */
  function Board(o, w, h) {
    const R = mul((o.seed | 0) ^ 0x5bd1e995), B = { o, w, h, R, map: { w, h, cells: {}, pieces: [], starts: [], enemyStarts: [], goals: [], props: [], ambush: [], road: [], wave: [] }, used: {}, keep: {} };
    B.inn = (c, r) => c >= 0 && c < w && r >= 0 && r < h;
    B.cell = (c, r) => B.map.cells[key(qOf(c, r), r)];
    B.each = f => { for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) f(c, r, B.cell(c, r)); };
    for (let r = 0; r < h; r++) for (let c = 0; c < w; c++) B.map.cells[key(qOf(c, r), r)] = { t: 'grass', h: 0 };
    /* soft noise, 0..1, blobs about s hexes across */
    B.noise = (k, s) => { const g = (x, y) => hash(o.seed | 0, k * 7919 + x, y * 104729); return (c, r) => { const x = c / s, y = r / s, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      return (g(i, j) * (1 - su) + g(i + 1, j) * su) * (1 - sv) + (g(i, j + 1) * (1 - su) + g(i + 1, j + 1) * su) * sv; }; };
    B.paint = (t, f) => B.each((c, r, x) => { if (f(c, r, x)) x.t = t; });
    /* a piece found by tags: want = all of these; like = nice to have (place, culture). opts: max hexes, no = tags to avoid */
    B.pick = (want, like, op) => { op = op || {}; const ok = p => want.every(t => p.tags.includes(t)) && !(op.no || []).some(t => p.tags.includes(t)) && p.hexes.length <= (op.max || 12) && p.hexes.length >= (op.min || 0);
      let L = CAT.filter(p => !p.standin && ok(p)); if (!L.length) L = CAT.filter(p => p.standin && ok(p)); if (!L.length) return null;
      const cu = o.culture || 'generic', sc = p => (like || []).filter(t => p.tags.includes(t)).length * 2 + (p.culture === cu ? 3 : p.culture === 'generic' || p.culture === 'any' || !p.culture ? 1 : op.strict ? -9 : -2);
      const best = Math.max(...L.map(sc)); const top = L.filter(p => sc(p) >= best - (op.loose || 0)); return top[Math.floor(R() * top.length)]; };
    /* stand a piece on a hex; refuses if it leaves the board, overlaps, or covers a kept hex. gap = keep n free hexes round it */
    B.fits = (p, c, r, gap) => { const q0 = qOf(c, r); for (const x of p.hexes) { const q = q0 + x.q, rr = r + x.r, k = key(q, rr); if (!B.inn(cOf(q, rr), rr) || B.used[k] || B.keep[k]) return false; const t = TYPES[B.map.cells[k].t]; if (!t || !t.move || B.map.cells[k].h !== B.cell(c, r).h) return false;
        if (gap) for (const d of DIRS) if (B.used[key(q + d[0], rr + d[1])]) return false; } return true; };
    B.put = (p, c, r, gap) => { if (!p || !B.fits(p, c, r, gap)) return false; B.map.pieces.push({ id: p.id, yaw: p.yaw || 0, q: qOf(c, r), r }); for (const x of p.hexes) B.used[key(qOf(c, r) + x.q, r + x.r)] = p; return true; };
    B.scatter = (n, get, where, gap) => { let k = 0; for (let i = 0; i < n * 14 && k < n; i++) { const c = Math.floor(R() * w), r = Math.floor(R() * h); if (where && !where(c, r)) continue; if (B.put(get(), c, r, gap)) k++; } return k; };
    B.free = (c, r) => { const k = key(qOf(c, r), r); if (!B.inn(c, r)) return false; const t = TYPES[B.map.cells[k].t]; const u = B.used[k]; if (!t.move) return false; if (!u) return true; const pc = B.map.pieces.find(p => { const P = pieceOf(p); return P && P.hexes.some(x => key(p.q + x.q, p.r + x.r) === k && x.fill !== 'full'); }); return !!pc; };
    return B; }

  /* a winding way from bottom to top; returns the columns by row */
  function wind(B, c0, sway) { const cols = []; let c = c0; const n = B.noise(31, 5); for (let r = B.h - 1; r >= 0; r--) { cols[r] = clamp(Math.round(c), 1, B.w - 2); c += (n(9, r) - .5) * sway; c = clamp(c, 2, B.w - 3); } return cols; }
  function layRoad(B, t, c0) { const cols = wind(B, c0 == null ? B.w / 2 : c0, 1.6), path = []; let q = qOf(cols[B.h - 1], B.h - 1);
    for (let r = B.h - 1; r >= 0; r--) { const want = qOf(cols[r], r); if (r < B.h - 1) { /* one step up: NW keeps q, NE adds one */ const a = q, b = q + 1; q = Math.abs(a - want) <= Math.abs(b - want) ? a : b; const cc = cOf(q, r); if (cc < 1) q = qOf(1, r); if (cc > B.w - 2) q = qOf(B.w - 2, r); }
      path.push(key(q, r)); B.map.cells[key(q, r)].t = t; B.keep[key(q, r)] = 1; }
    B.map.road = path; return path; }
  function rises(B, amt) { const n = B.noise(5, 4.2); B.each((c, r, x) => { if (r > 1 && r < B.h - 3 && n(c, r) > 1 - amt) x.h = 1; }); }
  function stream(B, r0) { const n = B.noise(12, 4), ford = 2 + Math.floor(B.R() * (B.w - 4)); for (let c = 0; c < B.w; c++) { const r = clamp(Math.round(r0 + (n(c, 3) - .5) * 4), 3, B.h - 5); for (let k = 0; k < 2; k++) { const x = B.cell(c, r + k); if (x) { x.t = Math.abs(c - ford) <= 1 || (c + k) % 4 === 0 ? 'shallows' : 'deep'; x.h = 0; } } } }
  const mid = B => r => r >= 3 && r <= B.h - 4;

  /* ---- recipes, one per kind of place. Each paints ground and stands pieces; starts are added afterwards */
  const PLACES = {
    field(B) { const L = B.noise(1, 3), D = B.noise(2, 4); B.paint('longgrass', (c, r) => L(c, r) > .66); B.paint('dirt', (c, r) => D(c, r) > .78); rises(B, .3); if (B.R() < .35) stream(B, Math.round(B.h * .45));
      const m = mid(B); B.scatter(3, () => B.pick(['rock'], ['field']), (c, r) => m(r)); B.scatter(4, () => B.pick(['tree'], ['field'], { max: 3 }), (c, r) => r > 1 && r < B.h - 2); B.scatter(4, () => B.pick(['bush'], ['field'], { max: 2 }), (c, r) => m(r)); },
    forest(B) { const L = B.noise(1, 3); B.paint('longgrass', (c, r) => L(c, r) > .6); B.paint('dirt', (c, r) => L(c, r) < .2); rises(B, .25);
      B.scatter(11, () => B.pick(['tree'], ['forest'], { max: 3, loose: 1 }), (c, r) => r > 0 && r < B.h - 1); B.scatter(5, () => B.pick(['bush'], ['forest'], { max: 2 }), (c, r) => mid(B)(r)); B.scatter(2, () => B.pick(['rock'], ['forest']), (c, r) => mid(B)(r)); },
    shore(B) { const side = B.R() < .5, L = B.noise(4, 3); B.paint('sand', () => 1); B.paint('gravel', (c, r) => L(c, r) > .68); B.each((c, r, x) => { const d = side ? c : B.w - 1 - c, e = L(c, r) * 2; if (d + e < 2.1) x.t = 'deep'; else if (d + e < 3) x.t = 'shallows'; });
      B.scatter(5, () => B.pick(['rock'], ['shore']), (c, r) => mid(B)(r)); B.scatter(3, () => B.pick(['bush'], ['shore'], { max: 2 }), (c, r) => mid(B)(r)); },
    marsh(B) { const L = B.noise(4, 3); B.paint('mud', (c, r) => L(c, r) > .5); B.paint('marsh', (c, r) => L(c, r) > .7 && mid(B)(r)); B.scatter(6, () => B.pick(['bush'], ['field'], { max: 2 }), (c, r) => mid(B)(r)); B.scatter(4, () => B.pick(['tree'], ['forest'], { max: 3 }), (c, r) => mid(B)(r)); },
    road(B) { const L = B.noise(1, 3); B.paint('longgrass', (c, r) => L(c, r) > .62); rises(B, .32); const p = layRoad(B, 'road'); for (const k of p) B.map.cells[k].h = 0;
      const near = (c, r) => Math.min(...p.map(k => { const [q, rr] = k.split(',').map(Number); return dist({ q, r: rr }, { q: qOf(c, r), r }); }));
      B.scatter(8, () => B.pick(['tree'], ['forest', 'road'], { max: 3, loose: 1 }), (c, r) => near(c, r) >= 2); B.scatter(5, () => B.pick(['bush'], ['road'], { max: 2 }), (c, r) => mid(B)(r) && near(c, r) >= 1); B.scatter(3, () => B.pick(['rock'], ['road']), (c, r) => mid(B)(r) && near(c, r) >= 1);
      B.each((c, r) => { if (mid(B)(r) && r < B.h - 6 && near(c, r) >= 2 && near(c, r) <= 4 && B.used[key(qOf(c, r), r)] && B.free(c, r)) B.map.ambush.push(key(qOf(c, r), r)); }); },
    village(B) { const D = B.noise(2, 3); B.paint('dirt', (c, r) => D(c, r) > .5); layRoad(B, 'road'); const n = B.o.size === 2 ? 5 : 4; let k = 0;
      for (let i = 0; i < 90 && k < n; i++) { const c = 1 + Math.floor(B.R() * (B.w - 2)), r = 2 + Math.floor(B.R() * (B.h - 7)); if (B.put(B.pick(['house'], ['village'], { max: 8, loose: 3, no: ['ruined'] }), c, r, 1)) k++; }
      for (let i = 0; i < 60 && B.map.goals.length < 3; i++) { const c = 1 + Math.floor(B.R() * (B.w - 2)), r = 1 + Math.floor(B.R() * (B.h - 8)); if (B.map.goals.some(g => dist(g, { q: qOf(c, r), r }) < 4)) continue; if (B.put(B.pick(['store'], ['village'], { max: 3 }) || B.pick(['barrel'], ['village'], { max: 3 }), c, r, 0)) B.map.goals.push({ q: qOf(c, r), r, k: 'store' }); }
      B.scatter(4, () => B.pick(['barrel'], ['village'], { max: 2 }), (c, r) => mid(B)(r)); B.scatter(2, () => B.pick(['cart'], ['village'], { max: 3 }), (c, r) => mid(B)(r)); B.scatter(3, () => B.pick(['tree'], ['field'], { max: 3 }), (c, r) => c < 2 || c > B.w - 3); },
    camp(B) { const D = B.noise(2, 3), L = B.noise(1, 3); B.paint('longgrass', (c, r) => L(c, r) > .7); const cc = B.w >> 1, cr = 4; B.paint('dirt', (c, r) => Math.hypot(c - cc, (r - cr) * .9) + D(c, r) * 1.6 < 4);
      B.put(B.pick(['fire'], ['camp', 'hideout'], { max: 1 }), cc, cr); B.scatter(B.o.size === 0 ? 2 : 4, () => B.pick(['tent'], ['hideout', 'camp'], { max: 5, loose: 3 }), (c, r) => r >= 1 && r < 7 && Math.abs(c - cc) < 5 && Math.hypot(c - cc, r - cr) > 1.5, 0);
      B.scatter(4, () => B.pick(['barrel'], ['hideout', 'camp'], { max: 2 }), (c, r) => r >= 2 && r < 9); B.scatter(1, () => B.pick(['cart'], ['camp'], { max: 3 }), (c, r) => r >= 2 && r < 8); B.scatter(5, () => B.pick(['tree'], ['forest'], { max: 3 }), (c, r) => (c < 2 || c > B.w - 3) && r < B.h - 2);
      B.scatter(3, () => B.pick(['rock'], ['field']), (c, r) => r > 6 && r < B.h - 3); chest(B, c => 1, r => r < 6); },
    lair(B) { const L = B.noise(4, 3); B.paint('gravel', (c, r) => L(c, r) > .4); B.paint('scree', (c, r) => L(c, r) > .74); rises(B, .35); let ok = 0; for (let i = 0; i < 40 && !ok; i++) ok = B.put(B.pick(['lair'], ['lair', 'den'], { max: 12 }), 2 + Math.floor(B.R() * (B.w - 4)), 1 + Math.floor(B.R() * 2));
      const m = mid(B); B.scatter(6, () => B.pick(['rock'], ['lair'], { loose: 1 }), (c, r) => m(r)); B.scatter(4, () => B.pick(['bush'], ['field'], { max: 2 }), (c, r) => m(r)); B.scatter(3, () => B.pick(['tree'], ['forest'], { max: 3 }), (c, r) => m(r)); },
    /* grounds of a hall: buildings and low walls round a yard; the prize lies at the back */
    hall(B) { const D = B.noise(2, 3); B.paint('dirt', (c, r) => D(c, r) > .45); const cc = B.w >> 1; B.paint('stonefloor', (c, r) => r >= 1 && r <= 6 && Math.abs(c - cc) <= 3); layRoad(B, 'road');
      B.map.goals.push({ q: qOf(cc, 2), r: 2, k: B.o.goal === 'rescue' ? 'captive' : 'relic' }); B.keep[key(qOf(cc, 2), 2)] = 1; for (const d of DIRS) B.keep[key(qOf(cc, 2) + d[0], 2 + d[1])] = 1;
      let k = 0; for (let i = 0; i < 80 && k < 3; i++) { const c = 1 + Math.floor(B.R() * (B.w - 2)), r = 1 + Math.floor(B.R() * 6); if (Math.abs(c - cc) < 2) continue; if (B.put(B.pick(['house'], [], { max: 9, loose: 2, no: ['ruined'] }), c, r, 1)) k++; }
      const wr = 7; for (let c = 0; c < B.w; c++) if (Math.abs(c - cc) > 1 && (c * 7 + B.o.seed) % 5) B.put(B.pick(['lowwall'], ['wall'], { max: 1 }) || B.pick(['wall', 'lowcover'], [], { max: 1 }), c, wr);
      B.scatter(4, () => B.pick(['barrel'], ['village', 'camp'], { max: 2 }), (c, r) => r > 1 && r < 11); B.scatter(3, () => B.pick(['bush'], ['field'], { max: 2 }), (c, r) => r > 8 && r < B.h - 2); B.scatter(2, () => B.pick(['tree'], ['field'], { max: 3 }), (c, r) => r > 8 && r < B.h - 2); },
    /* underground: chambers joined by gaps, chasm and rubble; the edges are solid rock */
    under(B) { const L = B.noise(4, 3); B.paint('cavefloor', () => 1); B.paint('stonefloor', (c, r) => L(c, r) > .62); B.paint('scree', (c, r) => L(c, r) < .16); const rocks = () => B.pick(['rock', 'blocks_sight'], ['underground', 'lair'], { max: 1 }) || B.pick(['rock'], [], { max: 1 }) || B.pick(['wall'], [], { max: 1 });
      for (const wr of [Math.round(B.h * .3), Math.round(B.h * .62)]) { const g1 = 1 + Math.floor(B.R() * (B.w >> 1)), g2 = (B.w >> 1) + 1 + Math.floor(B.R() * ((B.w >> 1) - 1)); for (let c = 0; c < B.w; c++) if (Math.abs(c - g1) > 0 && Math.abs(c - g1 - 1) > 0 && Math.abs(c - g2) > 0 && Math.abs(c - g2 + 1) > 0) B.put(rocks(), c, wr); }
      if (B.R() < .6) { const c = 2 + Math.floor(B.R() * (B.w - 4)), r = Math.round(B.h * .46); for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const x = B.cell(c + a, r + b); if (x && !B.used[key(qOf(c + a, r + b), r + b)]) x.t = 'chasm'; } }
      B.scatter(3, () => B.pick(['ruin'], ['underground', 'ruin'], { max: 3 }), (c, r) => mid(B)(r)); B.scatter(3, () => B.pick(['rock', 'lowcover'], ['underground'], { max: 2 }) || rocks(), (c, r) => mid(B)(r)); if (B.o.foeKind === 'pack' || B.o.foeKind === 'great') B.scatter(1, () => B.pick(['lair'], ['lair'], { max: 4 }), (c, r) => r < 4); chest(B, c => 1, r => r < 5); },
    ruin(B) { const L = B.noise(1, 3); B.paint('longgrass', (c, r) => L(c, r) > .64); B.paint('stonefloor', (c, r) => L(c, r) < .34 && mid(B)(r)); rises(B, .22); B.scatter(5, () => B.pick(['ruin'], ['ruin'], { max: 6, loose: 1 }), (c, r) => mid(B)(r)); B.scatter(5, () => B.pick(['wall', 'lowcover'], ['ruin'], { max: 2 }), (c, r) => mid(B)(r)); B.scatter(3, () => B.pick(['tree'], ['forest'], { max: 3 }), (c, r) => mid(B)(r)); chest(B, c => 1, r => r < 6); },
    /* a stretch of town wall with its gate broken open: hold it. The player starts inside, below the wall */
    walls(B) { const D = B.noise(2, 3), wr = B.h - 6, cc = B.w >> 1; B.paint('dirt', (c, r) => D(c, r) > .4 || r > wr); const g = cc + Math.floor(B.R() * 3) - 1, g2 = g < cc ? B.w - 2 : 1; for (let r = 0; r < B.h; r++) { const x = B.cell(g, r); if (x) { x.t = 'road'; B.keep[key(qOf(g, r), r)] = 1; } }
      for (let c = 0; c < B.w; c++) { if (c === g || c === g2) continue; const low = (c + B.o.seed) % 3 === 0; B.put((low ? B.pick(['lowwall'], ['siege'], { max: 1 }) : null) || B.pick(['wall'], ['siege'], { max: 1, no: ['lowwall', 'gate'] }), c, wr); }
      B.each((c, r, x) => { if (r > wr && r < wr + 2 && (c < 2 || c > B.w - 3)) x.h = 1; }); B.scatter(3, () => B.pick(['barrel'], ['siege', 'village'], { max: 1 }), (c, r) => r === wr + 1 && Math.abs(c - g) > 1); B.scatter(4, () => B.pick(['rock'], ['field'], { max: 2 }), (c, r) => r > 2 && r < wr - 1); B.scatter(3, () => B.pick(['bush'], ['field'], { max: 1 }), (c, r) => r > 2 && r < wr - 1); },
  };
  function chest(B, fc, fr) { for (let i = 0; i < 60; i++) { const c = 1 + Math.floor(B.R() * (B.w - 2)), r = 1 + Math.floor(B.R() * (B.h - 2)); if (!fr(r) || !B.free(c, r) || B.used[key(qOf(c, r), r)] || B.keep[key(qOf(c, r), r)]) continue; B.map.props.push({ q: qOf(c, r), r, k: 'chest' }); return; } }

  function placeFor(o) { const k = o.kind, t = String((o.ctx || {}).terrain || '').toLowerCase(); if (k === 'walls') return 'walls'; if (k === 'delve') return 'under'; if (k === 'raid') return 'village'; if (k === 'relic' || k === 'rescue') return 'hall'; if (k === 'ambush' || k === 'escort') return 'road';
    const land = /shore|coast|beach|strand/.test(t) ? 'shore' : /marsh|bog|fen|swamp/.test(t) ? 'marsh' : /forest|wood|overgrow|jungle/.test(t) ? 'forest' : 'field';
    if (k === 'beast') return o.foeKind === 'great' ? 'lair' : (o.seed % 3 ? land : 'lair'); if (o.foeKind === 'outlaw') return o.seed % 2 ? 'camp' : land; if (o.foeKind === 'dead') return 'ruin'; return land; }

  function buildMap(o) {
    o = { size: 1, culture: 'generic', goal: 'rout', ...o }; o.seed = o.seed | 0; const [w, h] = [[9, 13], [11, 15], [13, 17]][o.size] || [11, 15];
    for (let tryN = 0; tryN < 12; tryN++) { const B = Board({ ...o, seed: (o.seed + tryN * 7717) | 0 }, w, h), name = tryN < 9 ? placeFor(o) : (o.kind === 'ambush' || o.kind === 'escort' ? 'road' : 'field');
      /* the bottom two rows and the top row stay clear enough to stand on */
      for (let c = 0; c < w; c++) for (const r of [h - 1, h - 2]) if ((c + r) % 3) B.keep[key(qOf(c, r), r)] = 1;
      PLACES[name](B); const M = B.map; M.place = name;
      const flat = (c, r) => { const x = B.cell(c, r); return B.free(c, r) && !['deep', 'chasm', 'marsh', 'shallows'].includes(x.t); };
      const s0 = name === 'walls' ? h - 5 : h - 3; for (let r = h - 1; r >= s0; r--) for (let c = 0; c < w; c++) if (flat(c, r)) M.starts.push(key(qOf(c, r), r));
      const far = o.goal === 'cart' || o.kind === 'ambush' ? Math.round(h * .5) : 4, E = []; for (let r = 0; r <= far; r++) for (let c = 0; c < w; c++) if (flat(c, r) && !M.goals.some(g => g.q === qOf(c, r) && g.r === r)) E.push({ c, r, v: Math.abs(c - (w - 1) / 2) * .5 + Math.abs(r - (far > 4 ? far - 3 : 2)) + B.R() * 2.4 });
      E.sort((a, b) => a.v - b.v); const pickE = []; for (const e of E) if (pickE.every(x => dist({ q: qOf(x.c, x.r), r: x.r }, { q: qOf(e.c, e.r), r: e.r }) >= 2)) pickE.push(e); M.enemyStarts = pickE.concat(E.filter(e => !pickE.includes(e))).slice(0, 16).map(e => key(qOf(e.c, e.r), e.r));
      for (let c = 0; c < w; c++) if (flat(c, 0)) M.wave.push(key(qOf(c, 0), 0));
      if (o.goal === 'raid' && M.goals.length < 2) continue; if ((o.goal === 'grab' || o.goal === 'rescue') && !M.goals.length) continue;
      if (!check(M, o).length) return M; }
    throw new Error('buildMap: no good map for ' + JSON.stringify(o)); }

  /* ---- the collision grid, worked out only from the terrain and the pieces' own hexes */
  function grid(M) { const T = (root && root.BKGround && root.BKGround.TYPES) || {}, G = [], n = M.w * M.h;
    for (let i = 0; i < n; i++) { const r = Math.floor(i / M.w), c = i % M.w, q = qOf(c, r), x = M.cells[key(q, r)] || { t: 'grass', h: 0 }, t0 = TYPES[x.t] || TYPES.grass;
      G.push({ i, q, r, c, t: x.t, h: x.h || 0, move: t0.move, cover: t0.cover || 0, full: !!t0.wall, cap: 10, spots: null, lift: 0, sight: !!t0.wall, burn: !!t0.burn, water: t0.water || 0, pit: !!t0.pit, pc: null, low: false }); }
    M.pieces.forEach((p, n0) => { const P = pieceOf(p); if (!P) return; const has = t => P.tags.includes(t);
      for (const h of P.hexes) { const rr = p.r + h.r, qq = p.q + h.q, cc = cOf(qq, rr); if (cc < 0 || cc >= M.w || rr < 0 || rr >= M.h) continue; const g = G[rr * M.w + cc]; g.pc = n0; if (has('burnable')) g.burn = true; g.name = P.name; if (has('fire')) g.hot = true;
        if (h.fill === 'full') { g.full = true; g.sight = !has('seethrough'); g.low = has('seethrough'); g.cover = Math.max(g.cover, has('highcover') || !has('seethrough') ? 2 : 1); }
        else if (h.fill === 'part') { g.spots = (h.spots || []).slice(0, 4); g.cap = Math.min(g.cap, Math.max(1, g.spots.length || 4)); g.cover = Math.max(g.cover, has('highcover') ? 2 : 1); g.move = Math.max(1, g.move) + (g.move < 3 ? 1 : 0); if (has('blocks_sight') && (h.frac || 0) >= .4) g.sight = true; }
        else { g.lift = Math.round((h.lift || 0) * .768); g.move = 1; g.water = 0; g.pit = false; if (g.lift >= 10) g.hi = 1; } } });
    return G; }
  function check(M, o) { const G = grid(M), bad = [], idx = k => { const [q, r] = k.split(',').map(Number); return r * M.w + cOf(q, r); }, nb = i => { const g = G[i], out = []; for (const d of DIRS) { const r = g.r + d[1], c = cOf(g.q + d[0], r); if (c >= 0 && c < M.w && r >= 0 && r < M.h) out.push(r * M.w + c); } return out; };
    const S = M.starts.map(idx), E = M.enemyStarts.map(idx); if (S.length < 8) bad.push('starts ' + S.length); if (E.length < 7) bad.push('enemyStarts ' + E.length); if (!S.length) return bad;
    const seen = new Set([S[0]]), Q = [S[0]]; while (Q.length) { const i = Q.pop(); for (const j of nb(i)) if (!seen.has(j) && !G[j].full && G[j].move && Math.abs(G[j].h - G[i].h) < 2) { seen.add(j); Q.push(j); } }
    if (E.some(i => !seen.has(i))) bad.push('an enemy start is cut off'); if (S.filter(i => seen.has(i)).length < 8) bad.push('starts are cut off'); for (const g of M.goals) { const i = g.r * M.w + cOf(g.q, g.r); if (!seen.has(i) && !nb(i).some(j => seen.has(j))) bad.push('goal cut off'); }
    if (o && o.goal === 'cart' && (!M.road.length || M.road.some(k => G[idx(k)].full))) bad.push('road blocked');
    for (const s of S) for (const e of E) { const a = G[s], b = G[e]; if (dist(a, b) < (o && (o.kind === 'ambush' || o.goal === 'cart') ? 3 : 5)) { bad.push('starts too close'); return bad; } }
    return bad; }

  const API = { buildMap, grid, check, setPieces, pieceOf, pieces: () => CAT, TYPES, DIRS, PLACES, STANDINS, key, qOf, cOf, dist, hash, mul };
  if (root) root.HexMaps = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
