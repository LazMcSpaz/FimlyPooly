// Local maps for Gahturiyu Roads (v2): every site and town as a large top-down grid of 8x8 tiles.
// The camera stays centred on the player; you tap where to go and the traveller walks there.
// Maps are built from the place's own data (kind, history, occupant, remains, loot), keyed by the place id, so a place
// is always the same map. Ground varies in patches; big fixtures (shrines, statues, old trees, tents, tombs, wrecks)
// span several squares. Camera: tilted overhead; light from the top-left (art/sprites.py).
(function () {
  const T = 8;
  const rng = seed => { let s = 0; for (const ch of String(seed)) s = (s * 31 + ch.charCodeAt(0)) >>> 0; s = s || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
  const SOLID = new Set(['wall_roduro', 'wall_roduro2', 'wall_qotiro', 'wall_horaro', 'wall_tadoro', 'wall_log', 'window_roduro', 'window_qotiro', 'wall', 'cliff', 'cavewall', 'woodwall', 'hedge', 'deep', 'tree', 'rock', 'tent', 'well', 'stall', 'anvil', 'barrel', 'crate', 'pillar', 'stones', 'altar', 'bed', 'table', 'wreck', 'dark', 'palisade', 'stump', 'big', 'bush', 'shelf', 'sacks', 'fence', 'kiln', 'hearth', 'loom', 'cradle', 'pot', 'chair', 'lamp', 'jar', 'basket', 'shrinelet', 'nets', 'scrolls']);
  const HOST = /necromancer|creature|bandits|robbers|deserters|witch|cult|smugglers|scavengers|dead|sealed/;
  // ground families and their variants (chosen per cell from patchy noise)
  // ground: a flat base on most cells, and about one cell in four carries detail (blades of grass, a pebble, a crack)
  const VARS = { grass: ['grassflat', 'grass', 'grass5', 'grass6', 'grass2', 'grass3'], cavefloor: ['caveflat', 'cavefloor', 'cavefloor2', 'cavefloor3'], floor: ['floorflat', 'floor', 'floor2', 'floor3'], plank: ['plankflat', 'plank', 'plank2', 'plank3'], sand: ['sandflat', 'sand', 'sand2'], bog: ['bogflat', 'bog', 'bog2'], path: ['path', 'path', 'dirt'], dirt: ['dirtflat', 'dirt', 'path'], ruinfloor: ['ruinfloor', 'floor2', 'floor3', 'grass2'] };
  function blank(w, h, g) { return { w, h, ground: Array(w * h).fill(g), obj: Array(w * h).fill(null), vari: Array(w * h).fill(0), big: [], ents: [], things: [], dark: false, exits: [] }; }
  const I = (m, x, y) => y * m.w + x;
  const inb = (m, x, y) => x >= 0 && y >= 0 && x < m.w && y < m.h;
  const setG = (m, x, y, t) => { if (inb(m, x, y)) m.ground[I(m, x, y)] = t; };
  const setO = (m, x, y, t) => { if (inb(m, x, y)) m.obj[I(m, x, y)] = t; };
  const walkable = (m, x, y) => inb(m, x, y) && !SOLID.has(m.ground[I(m, x, y)]) && !SOLID.has(m.obj[I(m, x, y)]);
  const free = (m, x, y) => walkable(m, x, y) && !m.obj[I(m, x, y)] && !m.ents.some(e => e.x === x && e.y === y) && !m.things.some(t => t.x === x && t.y === y) && !m.exits.some(e => e.x === x && e.y === y);
  // a big piece: drawn whole from its top-left cell; only its base rows block movement (you can walk behind the top of a tree)
  function putBig(m, name, x, y, w, h, base = 1) { for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) if (!inb(m, xx, yy) || SOLID.has(m.ground[I(m, xx, yy)]) || m.obj[I(m, xx, yy)]) return false;
    m.big.push({ n: name, x, y, w, h }); for (let yy = y + h - base; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) m.obj[I(m, xx, yy)] = 'big'; return true; }
  function reach(m, sx, sy) { const seen = new Set([I(m, sx, sy)]), q = [[sx, sy, 0]], out = []; while (q.length) { const [x, y, d] = q.shift(); out.push([x, y, d]); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (walkable(m, nx, ny) && !seen.has(I(m, nx, ny)) && !m.exits.some(e => e.x === nx && e.y === ny)) { seen.add(I(m, nx, ny)); q.push([nx, ny, d + 1]); } } } return out; }
  function path(m, sx, sy, tx, ty, blocked) { if (sx === tx && sy === ty) return []; const prev = new Map([[I(m, sx, sy), -1]]), q = [[sx, sy]]; let goal = null;
    while (q.length && !goal) { const [x, y] = q.shift(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, k = I(m, nx, ny); if (!inb(m, nx, ny) || prev.has(k)) continue; const isT = nx === tx && ny === ty; if (!isT && (!walkable(m, nx, ny) || (blocked && blocked(nx, ny)))) continue; prev.set(k, I(m, x, y)); if (isT) { goal = k; break; } q.push([nx, ny]); } }
    if (goal == null) return null; const out = []; for (let k = goal; k !== I(m, sx, sy); k = prev.get(k)) out.push([k % m.w, (k / m.w) | 0]); return out.reverse(); }
  function blobs(r, w, h, p = .4, it = 4) { let c = Array(w * h).fill(0).map(() => r() < p ? 1 : 0); for (let k = 0; k < it; k++) c = c.map((v, i) => { const x = i % w, y = (i / w) | 0; let n = 0, t = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue; t++; n += c[yy * w + xx]; } return n * 2 > t ? 1 : 0; }); return c; }
  // patchy variation: a few noise layers decide which variant each cell shows
  function vary(m, r) { for (let i = 0; i < m.w * m.h; i++) { const roll = r(); m.vari[i] = roll < .75 ? 0 : roll < .995 ? 1 + Math.floor((roll - .75) / .245 * 4) : 5; } }
  // smooth 1D noise in [-1, 1] (and 2D), from a seeded random: for shorelines, river widths and patches that wander
  function noise1(r, scale = 1) { const v = Array.from({ length: 512 }, () => r() * 2 - 1); return t => { t = t / scale; const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f), a = v[((i % 512) + 512) % 512], b = v[(((i + 1) % 512) + 512) % 512]; return a + (b - a) * u; }; }
  function noise2(r, scale = 1) { const v = Array.from({ length: 4096 }, () => r() * 2 - 1), g = (x, y) => v[((x * 73 + y * 151) % 4096 + 4096) % 4096]; return (x, y) => { x /= scale; y /= scale; const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy, ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    const a = g(ix, iy), b = g(ix + 1, iy), c = g(ix, iy + 1), d = g(ix + 1, iy + 1); return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy; }; }
  function carveLine(m, x0, y0, x1, y1, t, wide = 1, r) { let x = x0, y = y0; while (x !== x1 || y !== y1) { for (let k = 0; k < wide; k++) { setG(m, x + k, y, t); setO(m, x + k, y, null); } if (r && r() < .3 && x !== x1) x += Math.sign(x1 - x); else if (y !== y1 && (x === x1 || r && r() < .6)) y += Math.sign(y1 - y); else x += Math.sign(x1 - x); } for (let k = 0; k < wide; k++) { setG(m, x + k, y, t); setO(m, x + k, y, null); } }

  // where you come in: any edge, somewhere along it, not always the middle of the bottom
  function gate(m, r) { const W = m.w, H = m.h, side = ['S', 'S', 'W', 'E', 'N'][Math.floor(r() * 5)], o = .3 + r() * .4;
    const e = side === 'S' ? [Math.round(W * o), H - 1] : side === 'N' ? [Math.round(W * o), 0] : side === 'W' ? [0, Math.round(H * o)] : [W - 1, Math.round(H * o)];
    const st = side === 'S' ? [e[0], H - 2] : side === 'N' ? [e[0], 1] : side === 'W' ? [1, e[1]] : [W - 2, e[1]]; return { side, e, st }; }
  // every open part of the map must be reachable: join any cut-off pocket to the rest with a tunnel or a gap
  function connect(m, floor) { for (let pass = 0; pass < 12; pass++) { const R = reach(m, m.start[0], m.start[1]); const seen = new Set(R.map(([x, y]) => I(m, x, y)));
      let lone = -1; for (let i = 0; i < m.w * m.h; i++) { const x = i % m.w, y = (i / m.w) | 0; if (!seen.has(i) && walkable(m, x, y) && x > 0 && y > 0 && x < m.w - 1 && y < m.h - 1) { lone = i; break; } } if (lone < 0) return;
      const lx = lone % m.w, ly = (lone / m.w) | 0; let best = null, bd = 1e9; for (const [x, y] of R) { const d = Math.abs(x - lx) + Math.abs(y - ly); if (d < bd) { bd = d; best = [x, y]; } }
      let x = lx, y = ly; while (x !== best[0] || y !== best[1]) { if (x !== best[0]) x += Math.sign(best[0] - x); else y += Math.sign(best[1] - y); const g = m.ground[I(m, x, y)]; if (SOLID.has(g)) setG(m, x, y, g === 'deep' ? 'water' : floor); if (SOLID.has(m.obj[I(m, x, y)])) { if (m.obj[I(m, x, y)] === 'big') m.big = m.big.filter(b => !(x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)); m.obj[I(m, x, y)] = null; } } } }
  // small pockets shut in by woods are filled with more wood, so nothing open is out of reach
  function fillPockets(m, r) { const R = new Set(reach(m, m.start[0], m.start[1]).map(([x, y]) => I(m, x, y))); for (let i = 0; i < m.w * m.h; i++) { const x = i % m.w, y = (i / m.w) | 0; if (!R.has(i) && walkable(m, x, y) && !m.exits.some(e => e.x === x && e.y === y)) { if (['water'].includes(m.ground[i])) m.ground[i] = 'deep'; else m.obj[i] = r() < .7 ? 'tree' : 'bush'; } } }
  // ---------- caves: several chambers joined by tunnels, then softened by cellular rules ----------
  function cave(m, r, opts = {}) { const W = m.w, H = m.h; let c = Array(W * H).fill(1); const ch = [];
    const gt = gate(m, r); const n = 7 + Math.floor(r() * 5); ch.push([Math.min(W - 8, Math.max(7, gt.st[0])), Math.min(H - 7, Math.max(6, gt.st[1])), 5]); for (let k = 0; k < n; k++) ch.push([6 + Math.floor(r() * (W - 12)), 5 + Math.floor(r() * (H - 16)), 3 + Math.floor(r() * 6)]);
     for (const [cx, cy, rad] of ch) for (let y = cy - rad - 2; y <= cy + rad + 2; y++) for (let x = cx - rad - 3; x <= cx + rad + 3; x++) if (x > 1 && y > 1 && x < W - 2 && y < H - 2 && Math.hypot((x - cx) * .8, y - cy) < rad + r() * 1.5) c[y * W + x] = 0;
    for (let k = 1; k < ch.length; k++) { const [ax, ay] = ch[k - 1], best = ch.slice(0, k).sort((p, q) => Math.hypot(p[0] - ch[k][0], p[1] - ch[k][1]) - Math.hypot(q[0] - ch[k][0], q[1] - ch[k][1]))[0]; let x = ch[k][0], y = ch[k][1]; while (x !== best[0] || y !== best[1]) { c[y * W + x] = 0; c[y * W + x + 1] = 0; if (r() < .5 && x !== best[0]) x += Math.sign(best[0] - x); else if (y !== best[1]) y += Math.sign(best[1] - y); else x += Math.sign(best[0] - x); } }
    for (let k = 0; k < 2; k++) c = c.map((v, i) => { const x = i % W, y = (i / W) | 0; if (x < 2 || y < 2 || x > W - 3 || y > H - 3) return 1; let s = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) s += c[(y + dy) * W + x + dx]; return s >= 5 ? 1 : s <= 2 ? 0 : v; });
    { let x = gt.e[0], y = gt.e[1]; const [tx, ty] = [ch.find(q => true)[0], ch.find(q => true)[1]]; for (let k = 0; k < 400 && (x !== tx || y !== ty); k++) { c[y * W + x] = 0; if (x !== tx && (y === ty || k % 2)) x += Math.sign(tx - x); else y += Math.sign(ty - y); } }
    for (let i = 0; i < W * H; i++) setG(m, i % W, (i / W) | 0, c[i] ? 'cavewall' : 'cavefloor');
    // a stream or a pool, crystals and mushrooms in patches
    const flo = []; for (let i = 0; i < W * H; i++) if (!c[i]) flo.push(i);
    const deco = blobs(r, W, H, .15, 2); for (const i of flo) { const x = i % W, y = (i / W) | 0; if (deco[i] && y < H - 8 && r() < .35) setO(m, x, y, opts.worked ? 'rubble' : r() < .5 ? 'mushrooms' : 'crystal'); }
    if (opts.sea || r() < .35) { const seed = flo[Math.floor(r() * flo.length)]; let q = [seed], n2 = 0; const done = new Set(q); while (q.length && n2 < (opts.sea ? 120 : 30)) { const i = q.shift(), y = (i / W) | 0; if (y > H - 8) continue; setG(m, i % W, y, n2 < (opts.sea ? 50 : 8) ? 'deep' : 'water'); m.obj[i] = null; n2++; for (const d of [1, -1, W, -W]) { const j = i + d; if (!c[j] && !done.has(j)) { done.add(j); q.push(j); } } } }
    if (opts.worked) { const ty = 6 + Math.floor(r() * 6); carveLine(m, 6, ty, W - 7, ty, 'floor', 1); for (let x = 6; x < W - 7; x++) { setG(m, x, ty + 1, 'floor'); m.obj[I(m, x, ty + 1)] = null; }  for (let x = 8; x < W - 8; x += 7) setO(m, x, ty, 'pillar'); setO(m, W - 8, ty + 1, 'stairs'); putBig(m, 'cart', W - 12, ty + 1, 2, 1, 1); }
    for (let k = 0; k < 4; k++) { const i = flo[Math.floor(r() * flo.length)]; putBig(m, 'boulder', i % W, (i / W) | 0, 2, 2, 1); }
    m.dark = true; m.edge = 'cavetop'; m.start = gt.st; m.exits.push({ x: gt.e[0], y: gt.e[1], to: 'out' }); setG(m, gt.e[0], gt.e[1], 'cavefloor'); setG(m, gt.st[0], gt.st[1], 'cavefloor'); connect(m, 'cavefloor'); }

  // ---------- stone halls: rooms joined by passages (barrows) ----------
  function rooms(m, r, wall, floor, opts = {}) { const W = m.w, H = m.h; for (let i = 0; i < W * H; i++) m.ground[i] = wall; const R = [];
    for (let k = 0; k < 200 && R.length < (opts.n || 9); k++) { const w = 5 + Math.floor(r() * 8), h = 4 + Math.floor(r() * 6), x = 2 + Math.floor(r() * (W - w - 4)), y = 2 + Math.floor(r() * (H - h - 10)); if (R.some(o => x < o.x + o.w + 2 && x + w + 2 > o.x && y < o.y + o.h + 2 && y + h + 2 > o.y)) continue; R.push({ x, y, w, h }); }
    R.sort((a, b) => b.y - a.y); const ex = 6 + Math.floor(r() * (W - 14)); const ent = { x: ex - 3, y: H - 8, w: 7, h: 4 }; R.unshift(ent);
    for (const o of R) for (let y = o.y; y < o.y + o.h; y++) for (let x = o.x; x < o.x + o.w; x++) setG(m, x, y, floor);
    const ctr = o => [o.x + (o.w >> 1), o.y + (o.h >> 1)];
    for (let k = 1; k < R.length; k++) { const near = R.slice(0, k).sort((a, b) => Math.hypot(ctr(a)[0] - ctr(R[k])[0], ctr(a)[1] - ctr(R[k])[1]) - Math.hypot(ctr(b)[0] - ctr(R[k])[0], ctr(b)[1] - ctr(R[k])[1]))[0]; let [x, y] = ctr(near); const [tx, ty] = ctr(R[k]); while (x !== tx) { setG(m, x, y, floor); x += Math.sign(tx - x); } while (y !== ty) { setG(m, x, y, floor); y += Math.sign(ty - y); } setG(m, x, y, floor); }
    for (let y = H - 2; y >= ent.y + ent.h; y--) setG(m, ex, y, floor);
    m.start = [ex, H - 2]; m.exits.push({ x: ex, y: H - 1, to: 'out' }); setG(m, ex, H - 1, floor); connect(m, floor);
    m.rooms = R; return R; }

  // ---------- open country: woods in masses, clearings, a stream, rocks; the place itself in a clearing ----------
  function country(m, r, base = 'grass', opts = {}) { const W = m.w, H = m.h, cx = opts.centre ? W >> 1 : Math.round(W * (.35 + r() * .3)), cy = opts.centre ? H >> 1 : Math.round(H * (.3 + r() * .3));
    for (let i = 0; i < W * H; i++) m.ground[i] = base; const wood = blobs(r, W, H, .5, 5);
    for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, edge = Math.min(x, y, W - 1 - x, H - 1 - y), dc = Math.hypot((x - cx) * .7, y - cy);
      if (edge < 2 || (wood[i] && dc > (opts.clear || 11) && r() < .93)) m.obj[i] = r() < .75 ? 'tree' : 'bush'; else if (!wood[i] && dc > (opts.clear || 11) + 3 && r() < .04) m.obj[i] = 'bush'; else if (r() < .012) m.obj[i] = r() < .5 ? 'rock' : 'stump'; else if (r() < .02 && base === 'grass') m.obj[i] = 'flowers'; }
    // big old trees inside the woods
    for (let k = 0; k < 18; k++) { const x = 2 + Math.floor(r() * (W - 4)), y = 2 + Math.floor(r() * (H - 4)); if (wood[I(m, x, y)] && Math.hypot((x - cx) * .7, y - cy) > 12) { for (let yy = y; yy < y + 2; yy++) for (let xx = x; xx < x + 2; xx++) if (inb(m, xx, yy)) m.obj[I(m, xx, yy)] = null; putBig(m, 'bigtree', x, y, 2, 2, 1); } }
    // a stream across the map, with a ford on the path
    if (opts.stream !== false && r() < .55) { let x = Math.floor(r() * W), y0 = 0; let sy = Math.floor(H * (.15 + r() * .7)); if (Math.abs(sy - cy) < 12) sy = cy + 13 < H - 6 ? cy + 13 : Math.max(4, cy - 14); const nW = noise1(r, 6), nC = noise1(r, 11); for (let x2 = 0; x2 < W; x2++) { const y = sy + Math.round(nC(x2) * 2.5), wd = Math.max(1, Math.min(3, Math.round(2 + nW(x2) * 1.3))); for (let dy = 0; dy < wd; dy++) { setG(m, x2, y + dy, 'water'); setO(m, x2, y + dy, null); m.big = m.big.filter(b => !(x2 >= b.x && x2 < b.x + b.w && y + dy >= b.y && y + dy < b.y + b.h)); } } m.stream = sy; }
    for (let k = 0; k < 5; k++) { const x = 3 + Math.floor(r() * (W - 6)), y = 3 + Math.floor(r() * (H - 6)); if (Math.hypot((x - cx) * .7, y - cy) > 9 && !m.obj[I(m, x, y)]) putBig(m, 'boulder', x, y, 2, 2, 1); }
    // the path in: from the gate at the bottom, winding to the clearing
    const gt = opts.centre ? { e: [cx, H - 1], st: [cx, H - 2] } : gate(m, r); carveLine(m, gt.e[0], gt.e[1], cx, cy + 3, 'path', 2, r); m.gateAt = gt;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (m.ground[I(m, x, y)] === 'path' && m.stream != null && Math.abs(y - m.stream) <= 3) {}
    m.edge = 'treeline'; m.start = gt.st; m.exits.push({ x: gt.e[0], y: gt.e[1], to: 'out' }); m.obj[I(m, gt.st[0], gt.st[1])] = null; m.focus = [cx, cy]; }
  function tidy(m) { m.big = m.big.filter(b => { for (let yy = b.y; yy < b.y + b.h; yy++) for (let xx = b.x; xx < b.x + b.w; xx++) { const g = m.ground[I(m, xx, yy)]; if (['path', 'water', 'deep', 'bridge', 'wall', 'woodwall', 'floor', 'plank', 'wall_roduro', 'wall_roduro2', 'wall_qotiro', 'wall_horaro', 'wall_tadoro', 'wall_log', 'window_roduro', 'window_qotiro', 'floor_roduro', 'floor_qotiro', 'floor_horaro', 'floor_tadoro', 'floor_log'].includes(g)) { for (let y2 = b.y; y2 < b.y + b.h; y2++) for (let x2 = b.x; x2 < b.x + b.w; x2++) if (m.obj[I(m, x2, y2)] === 'big') m.obj[I(m, x2, y2)] = null; return false; } } return true; }); }
  function clearing(m, cx, cy, rx, ry, t) { for (let y = cy - ry; y <= cy + ry; y++) for (let x = cx - rx; x <= cx + rx; x++) if (inb(m, x, y) && Math.hypot((x - cx) / rx, (y - cy) / ry) <= 1) { m.obj[I(m, x, y)] = null; m.big = m.big.filter(b => !(x >= b.x && x < b.x + b.w && y >= b.y && y < b.y + b.h)); if (t) setG(m, x, y, t); } }
  function house(m, x0, y0, w, h, wall, floor, doorSide = 'S') { for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1; setG(m, x, y, edge ? wall : floor); m.obj[I(m, x, y)] = null; }
    const dx = x0 + (w >> 1), dy = doorSide === 'S' ? y0 + h - 1 : y0; setG(m, dx, dy, floor); setO(m, dx, dy, 'door'); return { x0, y0, w, h, door: [dx, dy], inside: [dx, doorSide === 'S' ? dy - 1 : dy + 1] }; }

  function buildSite(x) { const r = rng('site:' + x.id), t = x.type;
    const SIZE = { cave: [72, 52], den: [64, 46], seacave: [72, 52], delve: [80, 56], barrow: [60, 46], imperial: [72, 56], ward: [60, 48] }[t] || [72, 56];
    const m = blank(SIZE[0], SIZE[1], 'grass'); m.title = x.name; const W = m.w, H = m.h;
    if (t === 'cave' || t === 'den') cave(m, r); else if (t === 'seacave') cave(m, r, { sea: true }); else if (t === 'delve') cave(m, r, { worked: true });
    else if (t === 'barrow') { const R = rooms(m, r, 'wall', 'floor', { n: 9 }); m.dark = true; m.edge = 'walltop'; const last = R.slice().sort((a, b) => a.y - b.y)[0]; const tx = last.x + (last.w >> 1) - 1, ty = last.y + 1; for (let yy = ty; yy < ty + 2; yy++) for (let xx = tx; xx < tx + 2; xx++) m.obj[I(m, xx, yy)] = null; putBig(m, 'tomb', tx, ty, 2, 2, 2); m.focus = [tx, ty + 3];
      for (const o of R.slice(1)) { if (r() < .6) setO(m, o.x, o.y + o.h - 1, 'grave'); if (r() < .4) setO(m, o.x + o.w - 1, o.y, 'bones'); if (o.w > 7 && o.h > 4) { setO(m, o.x + 1, o.y + 1, 'pillar'); setO(m, o.x + o.w - 2, o.y + 1, 'pillar'); } } }
    else if (t === 'imperial') { country(m, r, 'grass', { clear: 18, stream: false }); const [cx, cy] = m.focus; clearing(m, cx, cy, 20, 13); const R = [];
      for (let k = 0; k < 80 && R.length < 6; k++) { const w = 7 + Math.floor(r() * 8), h = 5 + Math.floor(r() * 5), x0 = cx - 19 + Math.floor(r() * (38 - w)), y0 = cy - 12 + Math.floor(r() * (22 - h)); if (R.some(o => x0 < o.x + o.w + 2 && x0 + w + 2 > o.x && y0 < o.y + o.h + 2 && y0 + h + 2 > o.y)) continue; R.push({ x: x0, y: y0, w, h }); }
      for (const o of R) for (let y = o.y; y < o.y + o.h; y++) for (let xx = o.x; xx < o.x + o.w; xx++) { const edge = xx === o.x || y === o.y || xx === o.x + o.w - 1 || y === o.y + o.h - 1; m.obj[I(m, xx, y)] = null; if (edge) { if (r() < .22) { setG(m, xx, y, 'ruinfloor'); if (r() < .5) setO(m, xx, y, 'rubble'); } else setG(m, xx, y, 'wall'); } else setG(m, xx, y, 'ruinfloor'); }
      for (const o of R) { const dx = o.x + (o.w >> 1); setG(m, dx, o.y + o.h - 1, 'ruinfloor'); m.obj[I(m, dx, o.y + o.h - 1)] = null; if (o.w >= 9) for (let xx = o.x + 2; xx < o.x + o.w - 2; xx += 3) setO(m, xx, o.y + 1, 'pillar'); }
      // a courtyard with a fallen statue of an emperor
      const sx = cx - 1, sy = cy + 4; clearing(m, sx + 1, sy + 1, 3, 2, 'ruinfloor'); putBig(m, 'statue', sx, sy - 1, 2, 3, 1); m.focus = R.length ? [R[0].x + (R[0].w >> 1), R[0].y + (R[0].h >> 1)] : [cx, cy]; }
    else if (t === 'ward') { country(m, r, 'grass', { clear: 14, stream: false }); const [cx, cy] = m.focus; clearing(m, cx, cy, 14, 10);
      for (let y = cy - 9; y <= cy + 9; y++) for (let xx = cx - 11; xx <= cx + 11; xx++) { const d = Math.hypot(xx - cx, (y - cy) * 1.2); if (d < 9.6) { m.obj[I(m, xx, y)] = null; if (d > 8.4) { if (r() < .2) { setG(m, xx, y, 'ruinfloor'); setO(m, xx, y, 'rubble'); } else setG(m, xx, y, 'wall'); } else setG(m, xx, y, 'floor'); } }
      for (let y = cy + 6; y < cy + 9; y++) { setG(m, cx, y, 'floor'); m.obj[I(m, cx, y)] = null; } putBig(m, 'monolith', cx, cy - 2, 1, 2, 1); for (const [a, b] of [[-4, -3], [4, -3], [-4, 3], [4, 3]]) setO(m, cx + a, cy + b, 'pillar'); for (let k = 0; k < 10; k++) { const a = r() * 6.28, d = 3 + r() * 4; const xx = Math.round(cx + Math.cos(a) * d), yy = Math.round(cy + Math.sin(a) * d * .8); if (walkable(m, xx, yy) && !m.obj[I(m, xx, yy)]) setO(m, xx, yy, r() < .5 ? 'crystal' : 'rubble'); } m.focus = [cx, cy + 2]; }
    else { country(m, r, t === 'zone' ? 'bog' : t === 'wreck' ? 'sand' : 'grass', { clear: t === 'battlefield' ? 18 : 11, centre: t === 'wreck' }); const [cx, cy] = m.focus;
      if (t === 'camp') { clearing(m, cx, cy, 10, 7, null); putBig(m, 'bonfire', cx - 1, cy - 1, 2, 2, 1); for (const [a, b] of [[-7, -5], [5, -5], [-8, 1], [6, 1]]) putBig(m, 'tent2', cx + a, cy + b, 2, 2, 1); putBig(m, 'lookout', cx + 7, cy - 7, 2, 3, 1); for (const [a, b] of [[3, -2], [4, -2], [-4, 3]]) setO(m, cx + a, cy + b, r() < .5 ? 'barrel' : 'crate'); putBig(m, 'cart', cx - 4, cy - 2, 2, 1, 1);
        for (let a = 0; a < 6.28; a += .09) { const xx = Math.round(cx + Math.cos(a) * 12), yy = Math.round(cy + Math.sin(a) * 9); if (Math.abs(xx - cx) <= 1 && yy > cy) continue; if (inb(m, xx, yy) && m.ground[I(m, xx, yy)] !== 'water') { m.obj[I(m, xx, yy)] = 'palisade'; } } }
      else if (t === 'homestead') { clearing(m, cx, cy, 11, 7, null); const h = house(m, cx - 4, cy - 4, 9, 6, 'woodwall', 'plank'); setO(m, cx - 3, cy - 3, 'bed'); setO(m, cx + 2, cy - 3, 'table'); setO(m, cx + 3, cy - 3, 'barrel'); m.inside = h.inside;
        for (let y = cy + 3; y < cy + 8; y++) for (let xx = cx - 10; xx <= cx + 10; xx++) if (Math.abs(xx - cx) > 1) { setG(m, xx, y, 'dirt'); m.obj[I(m, xx, y)] = (y === cy + 3 || y === cy + 7) ? 'hedge' : (y % 2 === 0 && r() < .85 ? 'crops' : null); } putBig(m, 'cart', cx + 6, cy - 2, 2, 1, 1); setO(m, cx - 7, cy - 2, 'well'); }
      else if (t === 'shrine' || t === 'landmark') { clearing(m, cx, cy, 9, 7, null); for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; putBig(m, 'monolith', Math.round(cx + Math.cos(a) * 7), Math.round(cy - 1 + Math.sin(a) * 5), 1, 2, 1); } putBig(m, 'shrine3', cx - 1, cy - 2, 3, 3, 2); for (let k = 0; k < 8; k++) { const xx = cx - 4 + Math.floor(r() * 9), yy = cy - 3 + Math.floor(r() * 6); if (!m.obj[I(m, xx, yy)]) setO(m, xx, yy, 'flowers'); } m.focus = [cx, cy + 2]; }
      else if (t === 'battlefield') { clearing(m, cx, cy, 18, 10, null); for (let row = 0; row < 4; row++) for (let k = 0; k < 9; k++) setO(m, cx - 12 + k * 3, cy - 6 + row * 3, r() < .8 ? 'grave' : 'rubble'); for (let k = 0; k < 14; k++) { const a = r() * 6.28, d = 2 + r() * 6; const xx = Math.round(cx + 10 + Math.cos(a) * d), yy = Math.round(cy + 4 + Math.sin(a) * d * .6); if (inb(m, xx, yy) && !m.obj[I(m, xx, yy)]) setO(m, xx, yy, r() < .5 ? 'bones' : 'rubble'); } putBig(m, 'cart', cx + 8, cy + 6, 2, 1, 1); putBig(m, 'statue', cx - 1, cy - 11, 2, 3, 1); }
      else if (t === 'wreck') { { const nS = noise1(r, 5), nD = noise1(r, 7), nB = noise1(r, 4); for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, sh = 12 + Math.round(nS(x) * 2 + nS(x * 2.7) * .7), dp = 6 + Math.round(nD(x) * 2); if (y < sh) { m.ground[i] = y < dp ? 'deep' : 'water'; m.obj[i] = null; } else if (y < sh + 5 + Math.round(nB(x) * 1.5)) { m.ground[i] = 'sand'; m.obj[i] = null; } } } putBig(m, 'wreck2', cx - 2, 11, 4, 2, 1); for (let k = 0; k < 8; k++) setO(m, 4 + Math.floor(r() * (W - 8)), 13 + Math.floor(r() * 4), r() < .5 ? 'crate' : 'rubble'); m.focus = [cx, 14]; }
      else if (t === 'hermitage') { clearing(m, cx, cy, 7, 5, null); const h = house(m, cx - 3, cy - 3, 6, 5, 'woodwall', 'plank'); setO(m, cx - 2, cy - 2, 'bed'); m.inside = h.inside; for (let k = 0; k < 6; k++) setO(m, cx + 4 + (k % 3), cy - 2 + (k / 3 | 0) * 2, 'flowers'); }
      else if (t === 'zone') { clearing(m, cx, cy, 10, 7, null); for (let k = 0; k < 34; k++) { const a = r() * 6.28, d = 1 + r() * 7; const xx = Math.round(cx + Math.cos(a) * d * 1.4), yy = Math.round(cy + Math.sin(a) * d); if (inb(m, xx, yy) && !m.obj[I(m, xx, yy)] && Math.abs(xx - cx) > 0) setO(m, xx, yy, r() < .7 ? 'growth' : 'crystal'); } } }
    tidy(m); if (!m.dark) { connect(m, t === 'zone' ? 'bog' : t === 'wreck' ? 'sand' : 'grass'); fillPockets(m, r); } vary(m, r);
    // who is there, where they would be; what the place holds
    let spots = reach(m, m.start[0], m.start[1]).filter(([px, py]) => free(m, px, py));
    const far = spots.slice().sort((a, b) => b[2] - a[2]);
    const order = m.focus ? spots.filter(([px, py]) => Math.abs(px - m.start[0]) + Math.abs(py - m.start[1]) > 10).sort((a, b) => Math.hypot(a[0] - m.focus[0], a[1] - m.focus[1]) - Math.hypot(b[0] - m.focus[0], b[1] - m.focus[1])) : far;
    const used = new Set(); const take = (list, k) => { for (let i = Math.min(list.length - 1, Math.floor(k * Math.min(list.length, m.focus ? 70 : list.length))); i < list.length; i++) { const s = list[i]; const key = s[0] + ',' + s[1]; if (!used.has(key)) { used.add(key); return s; } } return null; };
    const occ = x.occupant || {}, kind = occ.kind || '';
    const SPRITE = { bandits: 'bandit', robbers: 'bandit', deserters: 'soldier', smugglers: 'bandit', necromancer: 'necro', witch: 'witch', cult: 'necro', dead: 'dead', sealed: 'dead', scavengers: 'picker' };
    const creatureSprite = w => /Duskwing/.test(w) ? 'bat' : /Pale crawler|Silk|spider/i.test(w) ? 'crawler' : /Thornstalker/.test(w) ? 'beast' : /Ridgehound|hound/i.test(w) ? 'hound' : /Wallowback|bull/i.test(w) ? 'bull' : /Lanternmoth|moth/i.test(w) ? 'moth' : /Nibbler/.test(w) ? 'nibbler' : /Bonepicker/.test(w) ? 'picker' : 'beast';
    if (HOST.test(kind) && !/no one|nobody/.test(occ.who || '')) { const n = { bandits: 5, robbers: 3, deserters: 4, smugglers: 3, necromancer: 4, witch: 1, cult: 4, dead: 5, sealed: 3, scavengers: 4, creature: /pack|roost|swarm|brood|flock/i.test(occ.who || '') ? 4 : 1 }[kind] || 1;
      const BIG = w => /Wallowback|bull/i.test(w) ? 'bigbull' : /Deepcoil/i.test(w) ? 'bigcoil' : /broodmother|Silk Mother/i.test(w) ? 'bigbrood' : /Thornstalker/.test(w) ? 'bigbeast' : null;
      const fits = (x0, y0) => [[0, 0], [1, 0], [0, 1], [1, 1]].every(([a, b]) => free(m, x0 + a, y0 + b) && !used.has((x0 + a) + ',' + (y0 + b)));
      if (kind === 'creature' && BIG(occ.who || '')) { const s = order.slice(0, 200).find(([a, b]) => fits(a, b)); if (s) { for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) used.add((s[0] + a) + ',' + (s[1] + b)); m.ents.push({ id: 'e0', x: s[0], y: s[1], size: 2, sprite: BIG(occ.who || ''), hostile: true, name: occ.whoA || occ.who, leader: true, big: true }); } }
      for (let k = (m.ents.some(e => e.big) ? 1 : 0); k < n; k++) { const s = take(order, k * .06); if (!s) break; const sp = kind === 'creature' ? creatureSprite(occ.who || '') : (kind === 'necromancer' && k > 0) ? 'dead' : SPRITE[kind] || 'bandit'; m.ents.push({ id: 'e' + k, x: s[0], y: s[1], sprite: sp, hostile: true, name: k === 0 ? (occ.whoA || occ.who || 'something') : sp === 'dead' ? 'a walking dead' : 'one of ' + (occ.who ? (/^(the|a|an) /i.test(occ.who) ? occ.who.replace(/^an? /i, 'the ') : 'the ' + occ.who) : 'them'), leader: k === 0 }); }
      // a few more of the creature kind wander the outer parts of big caves
      if (kind === 'creature' && m.dark) for (let k = 0; k < 2; k++) { const s = take(far, .5 + k * .15); if (s) m.ents.push({ id: 'w' + k, x: s[0], y: s[1], sprite: creatureSprite(occ.who || ''), hostile: true, name: 'a stray ' + (occ.who || 'beast').replace(/^an? /i, '') }); } }
    else if (/hermit|keeper|pilgrims|hunters|mage|squatters/.test(kind)) { const s = m.inside || take(order, .05); if (s) m.ents.push({ id: 'k', x: s[0], y: s[1], sprite: /mage/.test(kind) ? 'tadoro' : /pilgrims|keeper/.test(kind) ? 'roduro' : 'horaro', hostile: false, name: occ.whoA || occ.who || 'someone', talk: occ.text }); }
    const VIEW = { bandit: 7, soldier: 7, necro: 6, witch: 6, dead: 4, picker: 6, hound: 9, beast: 7, bat: 8, crawler: 5, bull: 5, moth: 6, nibbler: 4, bigbeast: 7, bigbull: 5, bigcoil: 6, bigbrood: 5 };
    for (const e of m.ents) { e.view = VIEW[e.sprite] || 6; e.size = e.size || 1; }
    if (x.vignette) { const s = take(m.focus ? order : far, .35); if (s) m.things.push({ id: 'remains', x: s[0], y: s[1], sprite: 'bones', text: `${x.vignette.remains}: ${x.vignette.found}. ${x.vignette.story}` }); }
    if ((x.loot || []).length) { const s = take(m.focus ? order : far, m.focus ? .1 : 0); if (s) m.things.push({ id: 'loot', x: s[0], y: s[1], sprite: 'chest', loot: true }); }
    if (x.trail) { const s = take(m.focus ? order : far, .5); if (s) m.things.push({ id: 'note', x: s[0], y: s[1], sprite: 'note', note: true }); }
    return m; }

  // ---------- towns: a square, streets, a building for every service with its keeper inside, houses, gardens ----------
  function buildTown(p) { const r = rng('town:' + p.id), d = p.detail, big = { great: [90, 64], large: [76, 56], town: [64, 48], village: [48, 38] }[p.tier] || [64, 48];
    const m = blank(big[0], big[1], 'grass'); m.title = p.name; const W = m.w, H = m.h, cx = W >> 1, cy = H >> 1; country(m, r, ['stilt town', 'skerry haven'].includes(d.site) ? 'sand' : 'grass', { clear: Math.max(W, H) * .42, stream: false, centre: true });
    if (['cove harbour', 'headland', 'river mouth', 'open shore', 'cliff town', 'stilt town', 'skerry haven'].includes(d.site)) for (let i = 0; i < W * H; i++) { const y = (i / W) | 0; if (y < 8) { m.ground[i] = y < 4 ? 'deep' : 'water'; m.obj[i] = null; } else if (y < 10) { m.ground[i] = 'sand'; m.obj[i] = null; } }
    m.big = m.big.filter(b => Math.hypot((b.x - cx) * .7, b.y - cy) > Math.max(W, H) * .4);
    if (['river crossing', 'stream valley'].includes(d.site)) for (let y = 0; y < H; y++) { const rx = (W >> 2) + Math.round(Math.sin(y / 7) * 2); for (const dx of [0, 1, 2]) { setG(m, rx + dx, y, Math.abs(y - cy) <= 0 ? 'bridge' : 'water'); m.obj[I(m, rx + dx, y)] = null; } }
    for (let x = 2; x < W - 2; x++) for (const dy of [0, 1]) { if (m.ground[I(m, x, cy + dy)] !== 'water') setG(m, x, cy + dy, 'path'); else setG(m, x, cy + dy, 'bridge'); m.obj[I(m, x, cy + dy)] = null; }
    for (let y = 10; y < H; y++) for (const dx of [0, 1]) { if (m.ground[I(m, cx + dx, y)] !== 'water') setG(m, cx + dx, y, 'path'); m.obj[I(m, cx + dx, y)] = null; }
    for (let y = cy - 4; y <= cy + 5; y++) for (let x = cx - 6; x <= cx + 7; x++) { setG(m, x, y, 'floor'); m.obj[I(m, x, y)] = null; } setO(m, cx, cy - 2, 'well');
    const ROLE = { inn: /innkeeper/, smithy: /^smith$/, healer: /^healer$/, temple: /^priest$|keeper of the/, hall: /rules here|eldest|chancellor|head of|speaker|priestess, who|arbiter/ };
    const want = ['hall', 'inn', 'smithy', 'healer', 'temple'].filter(s => d.services.some(x => x.startsWith(s)) || (s === 'temple' && d.named.some(n => /keeper of the|^priest$/.test(n.role))) || s === 'hall');
    const stone = /Roduro|Qotiro/.test(Object.keys(d.mix)[0]); m.buildings = [];
    const lots = []; for (const side of [-1, 1]) for (let k = 0; k < 6; k++) { lots.push([cx + side * (10 + k * 11) - (side < 0 ? 9 : 0), cy - 9]); lots.push([cx + side * (10 + k * 11) - (side < 0 ? 9 : 0), cy + 4]); }
    const okLot = ([x, y]) => x > 2 && y > 10 && x + 10 < W - 2 && y + 7 < H - 2 && !Array.from({ length: 70 }, (_, i) => [x + i % 10, y + ((i / 10) | 0)]).some(([a, b]) => ['water', 'deep', 'bridge'].includes(m.ground[I(m, a, b)]));
    const good = lots.filter(okLot);
    want.forEach((s, k) => { const lot = good[k]; if (!lot) return; const h = house(m, lot[0], lot[1], 9, 6, stone ? 'wall' : 'woodwall', stone ? 'floor' : 'plank', lot[1] < cy ? 'S' : 'N'); h.service = s; m.buildings.push(h);
      const [ddx, ddy] = h.door; for (let y = Math.min(ddy, cy) + 1; y < Math.max(ddy, cy); y++) { setG(m, ddx, y, 'path'); m.obj[I(m, ddx, y)] = null; }
      const ix = h.x0 + 1, iy = h.y0 + 1; if (s === 'inn') { setO(m, ix, iy, 'bed'); setO(m, ix + 1, iy, 'bed'); setO(m, ix + 5, iy + 1, 'table'); setO(m, ix + 6, iy, 'barrel'); } if (s === 'smithy') { setO(m, ix + 5, iy, 'anvil'); setO(m, ix, iy, 'barrel'); setO(m, ix + 1, iy, 'crate'); } if (s === 'temple') setO(m, ix + 3, iy, 'altar'); if (s === 'hall') { setO(m, ix + 2, iy, 'table'); setO(m, ix + 4, iy, 'table'); } if (s === 'healer') { setO(m, ix, iy, 'bed'); setO(m, ix + 6, iy, 'barrel'); } });
    // ordinary houses on the remaining lots, with gardens
    for (const lot of good.slice(want.length)) { if (r() < .25) continue; const w = 6 + Math.floor(r() * 3), h = 5; const hh = house(m, lot[0] + 1, lot[1], w, h, stone ? 'wall' : 'woodwall', stone ? 'floor' : 'plank', lot[1] < cy ? 'S' : 'N'); setO(m, hh.x0 + 1, hh.y0 + 1, 'bed'); for (let y = Math.min(hh.door[1], cy) + 1; y < Math.max(hh.door[1], cy); y++) { setG(m, hh.door[0], y, 'path'); m.obj[I(m, hh.door[0], y)] = null; } }
    if (d.services.some(x => x.startsWith('market'))) { setO(m, cx - 5, cy + 3, 'stall'); setO(m, cx + 5, cy + 3, 'stall'); setO(m, cx - 5, cy - 3, 'stall'); setO(m, cx + 6, cy - 3, 'crate'); }
    putBig(m, 'cart', cx + 3, cy + 1, 2, 1, 1);
    tidy(m); connect(m, 'grass'); fillPockets(m, r); vary(m, r);
    for (const n of d.named) { let spot = null; for (const b of m.buildings) if (ROLE[b.service] && ROLE[b.service].test(n.role) && !b.taken) { b.taken = true; spot = [b.x0 + 3, b.y0 + 2]; break; }
      if (!spot && /^trader$/.test(n.role)) spot = [cx - 4, cy + 3];
      if (!spot || !free(m, spot[0], spot[1])) { const opts = reach(m, cx, cy + 1).filter(([x, y]) => free(m, x, y) && Math.abs(x - cx) < 12 && Math.abs(y - cy) < 7); spot = opts[Math.floor(r() * opts.length)] || [cx + 1, cy + 1]; }
      m.ents.push({ id: n.id, x: spot[0], y: spot[1], sprite: /priestess/.test(n.role) ? 'priestess' : { Roduro: 'roduro', Qotiro: 'qotiro', Horaro: 'horaro', Tadoro: 'tadoro' }[n.people] || 'roduro', hostile: false, name: n.full, person: n.id }); }
    m.start = [cx, H - 2]; m.exits = [{ x: cx, y: H - 1, to: 'out' }]; m.focus = [cx, cy];
    return m; }

  // ---------- drawing: a window onto the map, centred on the traveller ----------
  let atlas = null, idx = null; const ready = Promise.all([new Promise(res => { const im = new Image(); im.onload = () => { atlas = im; res(); }; im.onerror = res; im.src = 'art/atlas.png?v=5'; }), fetch('art/atlas.json?v=5').then(r => r.json()).then(j => { idx = j; }).catch(() => {})]);
  const TOP = { wall: 'walltop', cavewall: 'cavetop', woodwall: 'woodtop', cliff: 'clifftop', wall_roduro: 'top_roduro', wall_roduro2: 'top_roduro', window_roduro: 'top_roduro', wall_qotiro: 'top_qotiro', window_qotiro: 'top_qotiro', wall_horaro: 'top_horaro', wall_tadoro: 'top_tadoro', wall_log: 'top_log' };
  function groundName(m, x, y) { const gt = m.ground[I(m, x, y)]; if (TOP[gt]) { const below = y + 1 < m.h ? m.ground[I(m, x, y + 1)] : gt; return TOP[below] ? TOP[gt] : gt; } const v = VARS[gt]; if (!v) return gt; const k = m.vari[I(m, x, y)]; return k === 0 ? v[0] : v[1 + (k - 1) % (v.length - 1)]; }
  function draw(cv, m, st, opt = {}) { if (!atlas || !idx) return; const vw = opt.cols || 25, vh = opt.rows || 17; cv.width = vw * T; cv.height = vh * T;
    const c = cv.getContext('2d'); c.imageSmoothingEnabled = false; const ox = st.px - (vw >> 1), oy = st.py - (vh >> 1);
    const spr = (n, x, y) => { const s = idx[n]; if (s) c.drawImage(atlas, s.x, s.y, s.w, s.h, (x - ox) * T, (y - oy) * T, s.w, s.h); };
    const lit = (x, y) => !m.dark || Math.hypot(x - st.px, y - st.py) <= 5.5 || st.seen.has(I(m, x, y));
    const near = (x, y) => !m.dark || Math.hypot(x - st.px, y - st.py) <= 5.5;
    // roofs: hide every building's rooms except the one the player stands in (or in the doorway of)
    const R = m.roofOf, here = R ? (R[I(m, st.px, st.py)] || ((m.roofs || []).findIndex(r => r.door && r.door[0] === st.px && r.door[1] === st.py) + 1)) : 0;
    const roofed = (x, y) => R && inb(m, x, y) && R[I(m, x, y)] && R[I(m, x, y)] !== here;
    // Roduro roofs are stone slates with moss grown over them in patches, never one even lawn
    const hh = (x, y) => { let n = (x * 374761393 + y * 668265263) ^ 1274126177; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    const patch = (x, y) => { const fx = x / 3, fy = y / 3, ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy, a = hh(ix, iy), b = hh(ix + 1, iy), c = hh(ix, iy + 1), d = hh(ix + 1, iy + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
    const roofTile = (x, y) => { const r = m.roofs[R[I(m, x, y)] - 1], kind = r.kind === 'roduro' && patch(x, y) < .55 ? 'slate' : r.kind, k = 'roof_' + kind, iy0 = r.y0, iy1 = r.y0 + r.h - 1, ix0 = r.x0, ix1 = r.x0 + r.w - 1;
      if (y === iy1 && iy1 > iy0) return k + '_e'; if (r.ridge === 'h' && y === ((iy0 + iy1) >> 1)) return k + '_rh'; if (r.ridge === 'v' && x === ((ix0 + ix1) >> 1)) return k + '_rv'; return ((x * 7 + y * 13) % 4 === 0) ? k + '_v' : k; };
    for (let y = oy; y < oy + vh; y++) for (let x = ox; x < ox + vw; x++) { if (!inb(m, x, y)) { if (m.edge === 'treeline') { spr('grass4', x, y); spr((x * 7 + y * 3) % 5 ? 'tree' : 'bush', x, y); } else spr(m.edge === 'walltop' ? 'walltop' : 'cavetop', x, y); continue; }
      if (!lit(x, y)) { spr('dark', x, y); continue; } if (roofed(x, y)) { spr(roofTile(x, y), x, y); const me = R[I(m, x, y)]; c.fillStyle = '#14121b'; for (const [a, b2, rx, ry, rw, rh] of [[0, -1, 0, 0, T, 1], [0, 1, 0, T - 1, T, 1], [-1, 0, 0, 0, 1, T], [1, 0, T - 1, 0, 1, T]]) if (!inb(m, x + a, y + b2) || R[I(m, x + a, y + b2)] !== me) c.fillRect((x - ox) * T + rx, (y - oy) * T + ry, rw, rh); const o2 = m.obj[I(m, x, y)]; if (o2 && /^lamp/.test(o2)) spr(o2, x, y); continue; } spr(groundName(m, x, y), x, y); const o = m.obj[I(m, x, y)]; if (o && o !== 'big') spr(o, x, y); if (near(x, y)) st.seen.add(I(m, x, y)); }
    for (const e of m.exits) if (lit(e.x, e.y)) spr('exit', e.x, e.y);
    for (const t of m.things) if (!st.taken.has(t.id) && lit(t.x, t.y) && !roofed(t.x, t.y)) spr(t.sprite, t.x, t.y);
    // people, creatures and big pieces drawn back to front, so a tree's top hides whoever stands behind it
    const layer = [...m.big.filter(b => lit(b.x, b.y + b.h - 1) && b.x + b.w > ox && b.x < ox + vw && b.y + b.h > oy && b.y < oy + vh).map(b => ({ y: b.y + b.h - 1, f: () => spr(b.n, b.x, b.y) })),
      ...m.ents.filter(e => !st.dead.has(e.id) && near(e.x, e.y) && !roofed(e.x, e.y)).map(e => ({ y: e.y + (e.size || 1) - 1, f: () => spr(e.sprite, e.x, e.y) })), { y: st.py + .1, f: () => spr('player', st.px, st.py) }];
    layer.sort((a, b) => a.y - b.y).forEach(l => l.f());
    if (m.dark) { c.fillStyle = 'rgba(12,10,16,.5)'; for (let y = oy; y < oy + vh; y++) for (let x = ox; x < ox + vw; x++) if (inb(m, x, y) && lit(x, y) && !near(x, y)) c.fillRect((x - ox) * T, (y - oy) * T, T, T); }
    if (st.goal) { c.strokeStyle = '#f1d877'; c.lineWidth = 1; c.strokeRect((st.goal[0] - ox) * T + .5, (st.goal[1] - oy) * T + .5, T - 1, T - 1); }
    return { ox, oy, vw, vh }; }

  // sight: a straight line from eye to eye, stopped by walls, cave rock, trees, hedges, palisades and big pieces (not by bushes or people); it cannot slip between two walls that meet at a corner
  const BLOCKG = new Set(['wall', 'cavewall', 'woodwall', 'cliff', 'wall_roduro', 'wall_roduro2', 'wall_qotiro', 'wall_horaro', 'wall_tadoro', 'wall_log', 'window_roduro', 'window_qotiro']), BLOCKO = new Set(['tree', 'big', 'hedge', 'palisade']);
  const blk = (m, x, y) => !inb(m, x, y) || BLOCKG.has(m.ground[I(m, x, y)]) || BLOCKO.has(m.obj[I(m, x, y)]);
  function los(m, x0, y0, x1, y1) { let dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx + dy, x = x0, y = y0;
    while (!(x === x1 && y === y1)) { const e2 = 2 * err; const ox = x, oy = y; if (e2 >= dy) { err += dy; x += sx; } if (e2 <= dx) { err += dx; y += sy; } if (x !== ox && y !== oy && blk(m, x, oy) && blk(m, ox, y)) return false; if (x === x1 && y === y1) break; if (!inb(m, x, y)) return false; if (BLOCKG.has(m.ground[I(m, x, y)]) || BLOCKO.has(m.obj[I(m, x, y)])) return false; } return true; }
  // can a creature see the traveller at all? its own range (cut when the traveller creeps) and a clear line
  function sees(m, e, px, py, sneaking) { const ex = e.x + (e.size > 1 ? .5 : 0), ey = e.y + (e.size > 1 ? .5 : 0), d = Math.hypot(px - ex, py - ey); let range = e.view || 6; if (sneaking) range *= .6; return d <= range && los(m, Math.round(ex), Math.round(ey), px, py); }
  // given it can see you, the chance it notices you this step: likelier close up, far less likely while you creep
  const notice = (e, px, py, sneaking) => { const d = Math.hypot(px - e.x, py - e.y), close = d <= 1.5 ? .3 : d <= 3 ? .15 : 0; return sneaking ? .1 + close / 2 : .5 + close; };
  const covers = (e, x, y) => x >= e.x && y >= e.y && x < e.x + (e.size || 1) && y < e.y + (e.size || 1);
  const blit = (c, n, x, y, sc = 1, flip = false) => { const s = idx && idx[n]; if (!s || !atlas) return; c.save(); if (flip) { c.translate(x + s.w * sc, y); c.scale(-1, 1); c.drawImage(atlas, s.x, s.y, s.w, s.h, 0, 0, s.w * sc, s.h * sc); } else c.drawImage(atlas, s.x, s.y, s.w, s.h, x, y, s.w * sc, s.h * sc); c.restore(); };
  const groundOf = (m, x, y) => groundName(m, x, y);
  window.Local = { has: n => !!(idx && idx[n]), _h: { blank, setG, setO, I, inb, walkable, free, putBig, reach, path, vary, tidy, connect, fillPockets, rng, blobs, carveLine, SOLID, noise1, noise2 }, los, sees, notice, covers, blit, groundOf, buildSite, buildTown, draw, ready, walkable, path, SOLID, I, HOST };
})();
