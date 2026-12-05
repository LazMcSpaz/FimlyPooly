// Town maps for Gahturiyu Roads (v2). Loaded after local.js; replaces Local.buildTown.
// A town map is built from the town's own record: its site type sets the land (a river, a valley, a hill, terraces,
// a pass, a clearing, a shore, stilts over water), every service it has becomes a building or a feature you can find,
// the people it is made of decide how its houses are built, its population decides how many houses, what it makes
// fills the edge (fields, pens, boats, a quarry), and its landmark is built. Local.checkTown says what is missing.
(function () {
  const L = window.Local, Hh = L._h; const { blank, setG, setO, I, inb, walkable, putBig, reach, vary, rng, blobs, SOLID } = Hh;
  const DIRS = [[0, -1], [0, 1], [-1, 0], [1, 0]];
  const WET = new Set(['water', 'deep', 'bog']), HARD = new Set(['wall', 'woodwall', 'cavewall', 'cliff', 'deep', 'water', 'wall_roduro', 'wall_roduro2', 'wall_qotiro', 'wall_horaro', 'wall_tadoro', 'wall_log', 'window_roduro', 'window_qotiro']);

  // ---- how each service is built. kind: bld (a building you walk into), yard (an open feature), room (inside another
  // building), struct (built into the land). size by tier: [village, town, large, great]
  const SZ = t => ({ village: 0, town: 1, large: 2, great: 3 }[t] ?? 1);
  const CAT = [
    [/^hall$|moot-hall|charter hall|long-hall|fire-hall|mages' hall/, { kind: 'bld', w: [9, 11, 13, 15], h: [7, 7, 8, 9], at: 'head', furn: ['table', 'table', 'banner', 'chest'], label: 'hall', keep: /rules|eldest|head of|chancellor|speaker|priestess, who|arbiter|lord|steward|warden-captain|archivist, who|master/ }],
    [/back room/, { kind: 'room', host: 'home', label: 'hidden fire-shrine' }],
    [/^inn\b/, { kind: 'bld', w: [9, 11, 11, 13], h: [7, 7, 8, 8], at: 'square', furn: ['table', 'table', 'barrel', 'barrel', 'bed', 'bed'], label: 'inn', keep: /innkeeper/ }],
    [/^smithy$/, { kind: 'bld', w: [7, 8, 9, 9], h: [6, 6, 7, 7], at: 'road', furn: ['anvil', 'fire', 'barrel', 'crate'], out: 'anvil', label: 'smithy', keep: /^smith/ }],
    [/^granary$|great granaries/, { kind: 'bld', w: [7, 8, 10, 12], h: [6, 6, 7, 7], at: 'road', furn: ['sacks', 'sacks', 'sacks', 'barrel', 'crate'], label: 'granary' }],
    [/^mill/, { kind: 'mill', w: [7, 7, 8, 8], h: [6, 6, 6, 7], furn: ['sacks', 'sacks', 'crate'], label: 'mill' }],
    [/watch-house|gatehouse barracks|stockade/, { kind: 'bld', w: [7, 7, 8, 9], h: [6, 6, 6, 7], at: 'entry', furn: ['bed', 'table', 'crate'], label: 'watch-house', guards: 2 }],
    [/^healer$|hospice/, { kind: 'bld', w: [7, 8, 9, 11], h: [6, 6, 7, 7], at: 'road', furn: ['bed', 'bed', 'shelf', 'table'], label: 'healer', keep: /healer/ }],
    [/^armoury$/, { kind: 'bld', w: [7, 8, 8, 9], h: [6, 6, 6, 7], at: 'nearhall', furn: ['crate', 'crate', 'anvil', 'barrel'], label: 'armoury' }],
    [/^temple$|chapter-house|cave chapel|fire-temple/, { kind: 'bld', w: [9, 11, 13, 15], h: [8, 8, 9, 10], at: 'square', furn: ['altar', 'pillar', 'pillar', 'pillar', 'pillar'], label: 'temple', keep: /priest|keeper of the/ }],
    [/scribes' hall|^archive$|counting-house|^exchange$/, { kind: 'bld', w: [8, 9, 10, 11], h: [6, 7, 7, 7], at: 'square', furn: ['shelf', 'shelf', 'shelf', 'table', 'table'], label: x => x.replace(/^the /, '') }],
    [/guild hall/, { kind: 'bld', w: [9, 11, 12, 13], h: [7, 7, 8, 8], at: 'square', furn: ['table', 'table', 'banner', 'banner', 'chest'], label: 'guild hall' }],
    [/warehouses/, { kind: 'bld', w: [9, 10, 12, 13], h: [6, 7, 7, 7], at: 'water', furn: ['crate', 'crate', 'crate', 'sacks', 'barrel', 'barrel'], label: 'warehouses' }],
    [/toll-house/, { kind: 'bld', w: [6, 6, 7, 7], h: [5, 5, 6, 6], at: 'bridge', furn: ['table', 'chest'], label: 'toll-house' }],
    [/^palace$|^keep$|eldest house/, { kind: 'bld', w: [13, 15, 17, 19], h: [9, 10, 11, 12], at: 'summit', furn: ['pillar', 'pillar', 'pillar', 'pillar', 'table', 'banner', 'banner', 'chest'], label: x => x.replace(/^the /, '') }],
    [/order's tower|ward-tower/, { kind: 'yard', piece: 'tower', pw: 2, ph: 2, at: 'edge', label: x => x.replace(/^the /, '') }],
    [/ancestor shrine/, { kind: 'yard', piece: 'shrine3', pw: 3, ph: 3, at: 'quiet', ring: 'stones', label: 'ancestor shrine' }],
    [/sea-shrine/, { kind: 'yard', piece: 'monolith', pw: 1, ph: 2, at: 'water', ring: 'reeds', label: 'sea-shrine' }],
    [/^well$/, { kind: 'well' }],
    [/^market/, { kind: 'market' }],
    [/Ṭaḍoro shrine in a room/, { kind: 'room', host: 'inn', label: 'Ṭaḍoro shrine' }],
    [/great bridge/, { kind: 'bridge' }],
    [/wall-towers/, { kind: 'walls' }],
    [/moorings|prize wharf|reed-hidden landing|ferry stairs|quay/, { kind: 'jetty', label: x => x.replace(/^the /, '') }],
    [/mine-heads/, { kind: 'mine', label: 'mine-heads' }],
    [/pens and auction yard|skinning sheds/, { kind: 'pens', label: x => x.replace(/^the /, '') }],
    [/naming-deck/, { kind: 'deck', label: 'naming-deck' }],
  ];
  const catOf = s => (CAT.find(([re]) => re.test(s)) || [null, { kind: 'bld', w: [7, 8, 9, 10], h: [6, 6, 7, 7], at: 'road', furn: ['table', 'crate'], label: x => x.replace(/^the /, '') }])[1];
  const clean = s => /palace/.test(s) ? 'palace' : /\bkeep\b/.test(s) ? 'keep' : /eldest house/.test(s) ? 'eldest house' : s.replace(/^(the|a|an) /i, '').replace(/^(Roduro|Horaro|Qotiro|Ṭaḍoro|Tadoro) /, '').replace(/\s*\(.*?\)/g, '').replace(/,.*$/, '').replace(/^small /, '');
  const labelOf = (c, s) => c.kind === 'room' ? c.label : clean(s);
  // the main people of a house decides how it is built
  // working places (smithy, mill, granary, tannery...) are grey log buildings on stone footings, whoever runs them
  const LOG = { wall: 'wall_log', floor: 'floor_log', door: 'door' }, WORK = /smith|mill|granar|tann|smoke|stabl|workshop|saw|kiln|forge|dye|brew|barn|store|warehouse|wright|carpent|lumber|charcoal|rope|cooper|press/i;
  const STYLE = { Roduro: { wall: 'wall_roduro', wall2: 'wall_roduro2', floor: 'floor_roduro', door: 'door_roduro', window: 'window_roduro', lamp: 'lamp_roduro', moss: 'moss_top', round: true }, Qotiro: { wall: 'wall_qotiro', floor: 'floor_qotiro', door: 'door_qotiro', window: 'window_qotiro', round: false }, Horaro: { wall: 'wall_horaro', floor: 'floor_horaro', door: 'door_horaro', round: true }, Tadoro: { tent: true, wall: 'wall_tadoro', floor: 'floor_tadoro', door: 'door_tadoro', round: true, rmax: 1 } };
  const pickPeople = (mix, r) => { let t = r() * Object.values(mix).reduce((a, b) => a + b, 0); for (const [k, v] of Object.entries(mix)) if ((t -= v) <= 0) return k; return Object.keys(mix)[0]; };

  function buildTown(p) { let best = null; for (let grow = 0; grow < 4; grow++) { const m = attempt(p, grow); if (m && !m.failed.length && m.homes >= m.wantHomes * .75) return m; if (!best || m.failed.length < best.failed.length || (m.failed.length === best.failed.length && m.homes > best.homes)) best = m; } return best; }

  function attempt(p, grow) { const r = rng('town2:' + p.id + ':' + grow), d = p.detail, tier = SZ(p.tier), site = d.site || 'open country';
    const houses = Math.min(100, Math.round(6 + Math.sqrt(d.population || 100) * .7 + Math.max(0, (d.population || 0) - 1000) / 70)), svc = d.services || [];
    const area = (houses * 70 + svc.length * 150 + 900) * (1 + grow * .3) * (/terraced|stepped|pass|hilltop|headland|cliff/.test(site) ? 1.5 : /stilt|skerry|bog/.test(site) ? 1.6 : 1.25);
    const W = Math.max(48, Math.min(170, Math.round(Math.sqrt(area * 1.45)))), H = Math.max(40, Math.min(130, Math.round(W * .74)));
    const m = blank(W, H, 'grass'); m.title = p.name; m.town = true; m.buildings = []; m.features = []; m.zones = []; m.failed = [];
    const cx = W >> 1, cy = H >> 1; const res = new Uint8Array(W * H); // 1 building/feature, 2 road, 3 margin
    const road = []; const isRoad = (x, y) => inb(m, x, y) && res[I(m, x, y)] === 2;
    const pave = (x, y, t = 'path') => { if (!inb(m, x, y)) return; const i = I(m, x, y); if (res[i] === 1) return; if (WET.has(m.ground[i])) { m.ground[i] = 'bridge'; } else if (m.ground[i] !== 'bridge') m.ground[i] = t; m.obj[i] = null; if (res[i] !== 2) { res[i] = 2; road.push([x, y]); } };
    const line = (x0, y0, x1, y1, wide = 1, t = 'path') => { let x = x0, y = y0; const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let k = 0; k <= n; k++) { const xx = Math.round(x0 + (x1 - x0) * k / (n || 1)), yy = Math.round(y0 + (y1 - y0) * k / (n || 1)); for (let a = 0; a < wide; a++) for (let b = 0; b < wide; b++) pave(xx + (Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? 0 : a), yy + (Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? b : 0), t); x = xx; y = yy; } };
    const exits = [];
    const exitAt = (x, y) => { if (!exits.some(e => Math.abs(e.x - x) + Math.abs(e.y - y) < 3)) exits.push({ x, y, to: 'out' }); };
    // ---- the land
    const style0 = STYLE[Object.entries(d.mix || { Roduro: 1 }).sort((a, b) => b[1] - a[1])[0][0]] || STYLE.Roduro, style = style0 === STYLE.Horaro ? STYLE.Roduro : style0; // Horaro build on stilts over water only; on land they use Roduro houses
    const wood = blobs(r, W, H, .5, 5), townR = Math.min(W, H) * (.36 + grow * .04);
    const inTown = (x, y) => Math.hypot((x - cx) * (H / W), y - cy) < townR;
    for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0, edge = Math.min(x, y, W - 1 - x, H - 1 - y);
      if (edge < 2 || (!inTown(x, y) && wood[i] && r() < .9 && Math.hypot((x - cx) * (H / W), y - cy) > townR + 4)) m.obj[i] = r() < .7 ? 'tree' : 'bush'; else if (r() < .01 && !inTown(x, y)) m.obj[i] = 'rock'; else if (r() < .015) m.obj[i] = 'flowers'; }
    const cliff = (x, y) => { if (inb(m, x, y)) { m.ground[I(m, x, y)] = 'cliff'; m.obj[I(m, x, y)] = null; } };
    const water = (x, y, deep) => { if (inb(m, x, y)) { m.ground[I(m, x, y)] = deep ? 'deep' : 'water'; m.obj[I(m, x, y)] = null; } };
    let square = [cx, cy], head = [cx, cy - 6], bridgeAt = null, summit = null, shoreY = null; const mainRoads = [];
    const sea = (y0, y1) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const wig = Math.round(Math.sin(x / 9) * 1.5); if (y < y1 + wig) water(x, y, y < y0 + wig); else if (y < y1 + wig + 2) { m.ground[I(m, x, y)] = 'sand'; m.obj[I(m, x, y)] = null; } } shoreY = y1 + 2; };
    if (/river crossing|river mouth/.test(site)) { const rw = tier >= 2 ? 5 : 4, rx0 = Math.round(W * .36); const riv = y => rx0 + Math.round(Math.sin(y / 9) * 2);
      for (let y = 0; y < H; y++) for (let k = 0; k < rw; k++) water(riv(y) + k, y, k > 0 && k < rw - 1 && tier >= 2);
      if (site === 'river mouth') sea(3, 8);
      const by = cy; bridgeAt = [riv(by) - 1, by]; line(2, by, W - 3, by, 2); mainRoads.push([[2, by], [W - 3, by]]); exitAt(1, by); exitAt(W - 2, by);
      square = [Math.min(W - 14, riv(by) + rw + 8), by]; line(square[0], 3, square[0], H - 3, 2); exitAt(square[0], H - 2); if (site !== 'river mouth') exitAt(square[0], 1); mainRoads.push([[square[0], 3], [square[0], H - 3]]);
      m.river = { x: riv, w: rw }; }
    else if (site === 'stream valley') { const sy = y => Math.round(cy + 4 + Math.sin(y / 8) * 2);
      for (let x = 0; x < W; x++) { const s = sy(x); water(x, s); water(x, s + 1); for (let y = 0; y < 4 + Math.round(2 + Math.sin(x / 5) * 2); y++) cliff(x, y); for (let y = H - 1; y > H - 5 - Math.round(2 + Math.cos(x / 6) * 2); y--) cliff(x, y); }
      line(2, cy - 2, W - 3, cy - 2, 2); mainRoads.push([[2, cy - 2], [W - 3, cy - 2]]); exitAt(1, cy - 2); exitAt(W - 2, cy - 2);
      for (let x = 10 + Math.floor(r() * 6); x < W - 8; x += 14 + Math.floor(r() * 6)) { line(x, cy, x, sy(x) + 4, 1); }
      square = [cx, cy - 7]; m.stream = sy; }
    else if (site === 'hilltop' || site === 'stepped bowl') { const R0 = Math.min(W, H) * .38; summit = [cx, cy - 2];
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dd = Math.hypot((x - cx) * (H / W), y - cy); if (Math.abs(dd - R0) < 1.3 || (site === 'stepped bowl' && Math.abs(dd - R0 * .55) < .6)) cliff(x, y); else if (dd < R0 && m.obj[I(m, x, y)] === 'tree') m.obj[I(m, x, y)] = null; }
      line(cx, H - 2, cx, cy, 2); line(2, cy + 2, W - 3, cy + 2, 1); mainRoads.push([[cx, H - 2], [cx, cy]]); exitAt(cx, H - 2); exitAt(1, cy + 2); exitAt(W - 2, cy + 2);
      line(cx - Math.round(W * .25), cy - 6, cx + Math.round(W * .25), cy - 6, 1); square = [cx, cy + 2]; head = summit; }
    else if (site === 'terraced slope') { const bands = 3 + (tier >= 2 ? 1 : 0), bh = Math.floor((H - 6) / bands);
      for (let b = 1; b < bands; b++) { const yb = 3 + b * bh; for (let x = 0; x < W; x++) { const yy = yb + Math.round(Math.sin(x / 7 + b) * .8); cliff(x, yy); cliff(x, yy + 1); } }
      for (let b = 0; b < bands; b++) { const yy = 3 + b * bh + (bh >> 1) + 1; line(3, yy, W - 4, yy, 1); }
      for (let b = 1; b < bands; b++) { const sx = b % 2 ? Math.round(W * .2) : Math.round(W * .75); line(sx, 3 + (b - 1) * bh + (bh >> 1) + 1, sx, 3 + b * bh + (bh >> 1) + 1, 2); line(cx, 3 + (b - 1) * bh + (bh >> 1) + 1, cx, 3 + b * bh + (bh >> 1) + 1, 1); }
      line(cx, 3 + (bands - 1) * bh + (bh >> 1) + 1, cx, H - 2, 2); exitAt(cx, H - 2); summit = [cx, 3 + (bh >> 1)]; head = summit; square = [cx, 3 + (bands - 1) * bh + (bh >> 1) + 1]; mainRoads.push([[cx, H - 2], [cx, 3]]); }
    else if (site === 'pass town') { const gap = x => 0;
      for (let y = 0; y < H; y++) { const half = Math.round(W * (.3 + .1 * Math.sin(y / 9))); for (let x = 0; x < W; x++) if (Math.abs(x - cx) > half) cliff(x, y); }
      line(cx, 1, cx, H - 2, 2); exitAt(cx, 1); exitAt(cx, H - 2); mainRoads.push([[cx, 1], [cx, H - 2]]); square = [cx, cy]; m.pass = true; const gy = Math.round(H * .78); for (let x = 0; x < W; x++) if (res[I(m, x, gy)] !== 2 && m.ground[I(m, x, gy)] !== 'cliff') m.ground[I(m, x, gy)] = 'wall'; m.gateY = gy; }
    else if (site === 'forest clearing') { for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (!inTown(x, y) && r() < .92) m.obj[i] = r() < .8 ? 'tree' : 'bush'; else if (inTown(x, y) && m.obj[i] === 'tree') m.obj[i] = null; }
      line(cx, H - 2, cx, cy, 2); exitAt(cx, H - 2); line(Math.round(cx - townR * W / H * .9), cy, Math.round(cx + townR * W / H * .9), cy, 1); mainRoads.push([[cx, H - 2], [cx, cy]]); square = [cx, cy - 1]; m.clearing = true; }
    else if (/stilt town|skerry haven|lake shore|open shore|cove harbour|cliff town|headland|bog margin/.test(site)) {
      if (site === 'bog margin') { for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (!inTown(x, y)) { m.ground[i] = 'bog'; if (m.obj[i] === 'tree' && r() < .7) m.obj[i] = r() < .5 ? 'reeds' : null; } }
        line(cx, cy, cx, H - 2, 2, 'path'); line(cx, cy, 1, cy - 6, 1, 'path'); line(cx, cy, W - 2, cy - 4, 1, 'path'); exitAt(cx, H - 2); exitAt(1, cy - 6); exitAt(W - 2, cy - 4); square = [cx, cy]; mainRoads.push([[cx, cy], [cx, H - 2]]); }
      else if (site === 'headland') { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dx = Math.abs(x - cx) / (W * .42), dy = (y - H * .95) / (H * .95); if (Math.hypot(dx, dy) > 1) water(x, y, Math.hypot(dx, dy) > 1.12); else if (Math.hypot(dx, dy) > .94) { m.ground[I(m, x, y)] = 'sand'; m.obj[I(m, x, y)] = null; } }
        line(cx, H - 2, cx, 6, 2); exitAt(cx, H - 2); square = [cx, Math.round(H * .45)]; mainRoads.push([[cx, H - 2], [cx, 6]]); line(Math.round(W * .2), square[1], Math.round(W * .8), square[1], 1); }
      else if (site === 'cove harbour') { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const dd = Math.hypot((x - cx) / (W * .3), y / (H * .42)); if (dd < 1) water(x, y, dd < .7); else if (dd < 1.08) { m.ground[I(m, x, y)] = 'sand'; m.obj[I(m, x, y)] = null; } }
        shoreY = Math.round(H * .44); line(cx, shoreY + 1, cx, H - 2, 2); exitAt(cx, H - 2); square = [cx, shoreY + 4]; mainRoads.push([[cx, shoreY], [cx, H - 2]]);
        for (let a = .5; a < 2.7; a += .55) { const rr = 1.25; line(cx, square[1], Math.round(cx + Math.cos(a) * W * .3 * rr), Math.round(Math.sin(a) * H * .42 * rr), 1); } }
      else if (site === 'cliff town') { sea(4, 9); for (let x = 0; x < W; x++) { cliff(x, shoreY + 3); cliff(x, shoreY + 4); } const st = Math.round(W * .3); line(st, shoreY, st, shoreY + 6, 1); line(2, shoreY + 7, W - 3, shoreY + 7, 2); exitAt(1, shoreY + 7); exitAt(W - 2, shoreY + 7); line(cx, shoreY + 7, cx, H - 3, 1); square = [cx, shoreY + 12]; mainRoads.push([[2, shoreY + 7], [W - 3, shoreY + 7]]); }
      else { const stilt = /stilt|skerry/.test(site); sea(stilt ? 6 : 4, stilt ? Math.round(H * .45) : 10);
        line(2, shoreY + 2, W - 3, shoreY + 2, 2); exitAt(1, shoreY + 2); exitAt(W - 2, shoreY + 2); line(cx, shoreY + 2, cx, H - 2, 1); exitAt(cx, H - 2); mainRoads.push([[2, shoreY + 2], [W - 3, shoreY + 2]]);
        square = [cx, shoreY + (stilt ? 4 : 6)]; m.stilt = stilt; } }
    else { // open country: a crossroads, the hall on its rise
      line(2, cy, W - 3, cy, 2); line(cx, 2, cx, H - 3, 2); exitAt(1, cy); exitAt(W - 2, cy); exitAt(cx, H - 2); exitAt(cx, 1); mainRoads.push([[2, cy], [W - 3, cy]], [[cx, 2], [cx, H - 3]]); square = [cx + 1, cy]; head = [cx + 1, cy - 8]; }
    // a town with a water mill or a great bridge has running water, even if its land type has none
    const hasWet = () => { for (let i = 0; i < W * H; i++) if (m.ground[i] === 'water') return true; return false; };
    if (svc.some(s => /water mill|great bridge/.test(s)) && !m.river && !m.stream && !hasWet()) { const by = Math.min(H - 6, cy + 9 + Math.floor(r() * 4)); const sy = x => by + Math.round(Math.sin(x / 8) * 1.5); for (let x = 0; x < W; x++) { const y0 = sy(x); for (const k of [0, 1]) { const i = I(m, x, y0 + k); if (inb(m, x, y0 + k)) { if (res[i] === 2) m.ground[i] = 'bridge'; else { m.ground[i] = 'water'; m.obj[i] = null; } } } } m.stream = sy; }
    // ---- the square
    const sqw = [7, 10, 12, 14][tier], sqh = [5, 7, 8, 9][tier], sx0 = Math.max(3, Math.min(W - sqw - 3, square[0] - (sqw >> 1))), sy0 = Math.max(3, Math.min(H - sqh - 3, square[1] - (sqh >> 1)));
    for (let y = sy0; y < sy0 + sqh; y++) for (let x = sx0; x < sx0 + sqw; x++) if (!WET.has(m.ground[I(m, x, y)]) && m.ground[I(m, x, y)] !== 'cliff') pave(x, y, 'floor');
    m.zones.push({ name: 'the square', x0: sx0, y0: sy0, x1: sx0 + sqw - 1, y1: sy0 + sqh - 1 }); square = [sx0 + (sqw >> 1), sy0 + (sqh >> 1)]; if (!summit) head = [square[0], sy0 - 1];
    // side lanes off the main roads, so every building can front a street
    const lanes = (n) => { for (let k = 0; k < n; k++) { const [x, y] = road[Math.floor(r() * road.length)]; if (!inTown(x, y) && r() < .6) continue; const vert = !isRoad(x, y - 1) && !isRoad(x, y + 1) ? r() < .5 : r() < .2; const len = 8 + Math.floor(r() * 14), dir = r() < .5 ? -1 : 1;
        let ok = true; for (let t = 1; t <= len; t++) { const xx = vert ? x : x + dir * t, yy = vert ? y + dir * t : y; const side = vert ? [[xx - 1, yy], [xx + 1, yy]] : [[xx, yy - 1], [xx, yy + 1]]; if (!inb(m, xx, yy) || Math.min(xx, yy, W - 1 - xx, H - 1 - yy) < 3 || HARD.has(m.ground[I(m, xx, yy)]) || WET.has(m.ground[I(m, xx, yy)]) || res[I(m, xx, yy)] === 1 || (t > 1 && side.some(([a, b2]) => isRoad(a, b2)))) { ok = t > 4; if (!ok) break; for (let u = 1; u < t; u++) pave(vert ? x : x + dir * u, vert ? y + dir * u : y); break; } if (t === len) for (let u = 1; u <= len; u++) pave(vert ? x : x + dir * u, vert ? y + dir * u : y); } } };
    lanes(6 + tier * 4 + Math.round(houses / 5));
    // ---- placing a building: a road cell, a side, a door facing the road; the plot must be dry, clear land
    const canBuild = (x, y) => inb(m, x, y) && Math.min(x, y, W - 1 - x, H - 1 - y) >= 2 && !res[I(m, x, y)] && !HARD.has(m.ground[I(m, x, y)]) && !WET.has(m.ground[I(m, x, y)]) && m.ground[I(m, x, y)] !== 'bridge';
    const canDeck = (x, y) => inb(m, x, y) && Math.min(x, y, W - 1 - x, H - 1 - y) >= 2 && !res[I(m, x, y)] && m.ground[I(m, x, y)] === 'water';
    const fits = (x0, y0, w, h, ok) => { if (!ok(x0, y0) || !ok(x0 + w - 1, y0) || !ok(x0, y0 + h - 1) || !ok(x0 + w - 1, y0 + h - 1) || !ok(x0 + (w >> 1), y0 + (h >> 1))) return false; for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) { const edge = y === y0 - 1 || y === y0 + h || x === x0 - 1 || x === x0 + w; if (edge) { if (!inb(m, x, y) || res[I(m, x, y)] === 1) return false; } else if (!ok(x, y)) return false; } return true; };
    const sortBy = (pts, [ax, ay]) => pts.slice().sort((a, b) => Math.hypot(a[0] - ax, a[1] - ay) - Math.hypot(b[0] - ax, b[1] - ay));
    const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    function plot(w, h, anchor, o = {}) { const ok = o.deck ? canDeck : canBuild; let lastR = -1, budget = o.budget || 500;
      for (const rad of [8, 16, 30, 55, 1e9]) { if (o.within && lastR >= o.within) break; const cand = sortBy(road.filter(([x, y]) => { const dd = Math.hypot(x - anchor[0], y - anchor[1]); return dd > lastR && dd <= rad; }), anchor); lastR = rad;
      for (const [rx, ry] of cand) { if (o.within && Math.hypot(rx - anchor[0], ry - anchor[1]) > o.within) break; if (--budget < 0) return null; for (const [dx, dy] of shuffle(DIRS.slice())) { const off = 1 + Math.floor(r() * (dx ? h - 2 : w - 2));
          // door cell is next to the road, in the wall nearest it
          const ddx = rx + dx, ddy = ry + dy; const x0 = dx === 0 ? ddx - off : dx > 0 ? ddx : ddx - w + 1, y0 = dy === 0 ? ddy - off : dy > 0 ? ddy : ddy - h + 1;
          if (fits(x0, y0, w, h, ok)) return { x0, y0, w, h, door: [ddx, ddy], side: dx ? (dx > 0 ? 'W' : 'E') : (dy > 0 ? 'N' : 'S'), street: [rx, ry] }; } } } return null; }
    function plotByWater(w, h, wantWheel) { const edge = []; for (let i = 0; i < W * H; i++) if (m.ground[i] === 'water' && !res[i]) { const x = i % W, y = (i / W) | 0; if (DIRS.some(([a, b2]) => canBuild(x + a, y + b2))) edge.push([x, y]); }
      for (const [ex, ey] of sortBy(edge, square).slice(0, 300)) for (const [dx, dy] of DIRS) { // building lies in direction (dx,dy) from the water cell
        const off = Math.floor(r() * 2); const x0 = dx === 0 ? ex - 1 - off : dx > 0 ? ex + 1 : ex - w, y0 = dy === 0 ? ey - 1 - off : dy > 0 ? ey + 1 : ey - h; if (!fits(x0, y0, w, h, canBuild)) continue;
        // the wheel: 2x2 against the wall, at least half in water, nothing built there
        const wx = dx === 0 ? ex - off + (off ? 0 : 0) : dx > 0 ? ex - 1 : ex, wy = dy === 0 ? ey - off : dy > 0 ? ey - 1 : ey; const wc = [[wx, wy], [wx + 1, wy], [wx, wy + 1], [wx + 1, wy + 1]];
        const wheelOk = wc.every(([a, b2]) => inb(m, a, b2) && !res[I(m, a, b2)] && (WET.has(m.ground[I(m, a, b2)]) || canBuild(a, b2)) && !(a >= x0 && a < x0 + w && b2 >= y0 && b2 < y0 + h)) && wc.filter(([a, b2]) => WET.has(m.ground[I(m, a, b2)])).length >= 2;
        if (wantWheel && !wheelOk) continue;
        // the door on the far side from the water, then a path to the nearest street
        const door = dx > 0 ? [x0 + w - 1, y0 + (h >> 1)] : dx < 0 ? [x0, y0 + (h >> 1)] : dy > 0 ? [x0 + (w >> 1), y0 + h - 1] : [x0 + (w >> 1), y0];
        const out = [door[0] + dx, door[1] + dy]; const prev = new Map([[I(m, out[0], out[1]), -1]]), q = [out]; let goal = null;
        if (!canBuild(out[0], out[1]) && !isRoad(out[0], out[1])) continue;
        while (q.length && !goal) { const [x, y] = q.shift(); if (isRoad(x, y)) { goal = [x, y]; break; } for (const [a, b2] of DIRS) { const nx = x + a, ny = y + b2, j = I(m, nx, ny); if (!inb(m, nx, ny) || prev.has(j) || (nx >= x0 - 1 && nx <= x0 + w && ny >= y0 - 1 && ny <= y0 + h) || res[j] === 1 || HARD.has(m.ground[j]) || WET.has(m.ground[j]) || prev.size > 1500) continue; prev.set(j, I(m, x, y)); q.push([nx, ny]); } }
        if (!goal) continue; const b = { x0, y0, w, h, door, side: dx > 0 ? 'E' : dx < 0 ? 'W' : dy > 0 ? 'S' : 'N', wheel: wheelOk ? [wx, wy] : null };
        b.pathFrom = []; for (let k = I(m, goal[0], goal[1]); k !== -1 && k != null; k = prev.get(k)) b.pathFrom.push([k % W, (k / W) | 0]); return b; }
      return null; }
    function raise(b, st, furn = []) { const { x0, y0, w, h } = b; for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) if (inb(m, x, y) && !res[I(m, x, y)]) res[I(m, x, y)] = 3;
      // rounded footprints: Roduro domes and vaults, Horaro egg huts, tents. The radius grows with the building, and is not always full
      const vr = (x0 * 3 + y0 * 5) % 3, rad = !st.round ? 0 : Math.max(1, Math.min(st.rmax || 5, Math.floor((Math.min(w, h) - 2) / 2) - (vr === 2 ? 1 : 0))), dOff = b.door ? ((b.side === 'N' || b.side === 'S') ? Math.min(b.door[0] - x0, x0 + w - 1 - b.door[0]) : Math.min(b.door[1] - y0, y0 + h - 1 - b.door[1])) : 9, radD = Math.min(rad, Math.max(0, dOff));
      const inShape = (x, y) => { const R = radD; if (!R) return true; const px = x - x0 + .5, py = y - y0 + .5, qx = Math.max(R - px, 0, px - (w - R)), qy = Math.max(R - py, 0, py - (h - R)); return qx * qx + qy * qy <= (R - .5) * (R - .5) + .1; };
      for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { res[I(m, x, y)] = 1; const edge = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1 || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => !inShape(x + a, y + c));
        m.obj[I(m, x, y)] = null; if (!inShape(x, y)) { m.ground[I(m, x, y)] = b.deck ? 'water' : 'grass'; continue; } m.ground[I(m, x, y)] = edge ? (st.wall2 && ((x * 7 + y * 13) % 5 === 0) ? st.wall2 : st.wall) : st.floor; }
      if (st.window) for (let x = x0 + 2; x < x0 + w - 2; x += 3) for (const y of [y0, y0 + h - 1]) if (m.ground[I(m, x, y)] === st.wall || m.ground[I(m, x, y)] === st.wall2) m.ground[I(m, x, y)] = st.window;
      const [dx, dy] = b.door; m.ground[I(m, dx, dy)] = st.floor; m.obj[I(m, dx, dy)] = st.door || 'door'; for (const dd of [-1, 1]) if (inb(m, dx + dd, dy) && m.ground[I(m, dx + dd, dy)] === st.window) m.ground[I(m, dx + dd, dy)] = st.wall;
      if (st.lamp && inb(m, dx + 1, dy) && /wall_roduro/.test(m.ground[I(m, dx + 1, dy)] || '')) m.obj[I(m, dx + 1, dy)] = st.lamp; if (st.moss) for (let x = x0; x < x0 + w; x++) if (((x * 31 + y0 * 17) % 4) === 0 && /wall_roduro/.test(m.ground[I(m, x, y0)] || '')) m.obj[I(m, x, y0)] = st.moss;
      const inX = dx + (b.side === 'W' ? 1 : b.side === 'E' ? -1 : 0), inY = dy + (b.side === 'N' ? 1 : b.side === 'S' ? -1 : 0); b.inside = [inX, inY]; if (m.ground[I(m, inX, inY)] !== st.floor) { m.ground[I(m, inX, inY)] = st.floor; m.obj[I(m, inX, inY)] = null; }
      // furniture against the walls, never on the way in, and never cutting the room in two
      const spots = []; for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) { const wallside = x === x0 + 1 || x === x0 + w - 2 || y === y0 + 1 || y === y0 + h - 2; if (m.ground[I(m, x, y)] !== st.floor) continue; const wallside2 = wallside || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, c]) => m.ground[I(m, x + a, y + c)] !== st.floor); if (wallside2 && Math.abs(x - inX) + Math.abs(y - inY) > 1) spots.push([x, y]); }
      spots.sort((a, b2) => Math.hypot(b2[0] - inX, b2[1] - inY) - Math.hypot(a[0] - inX, a[1] - inY));
      const inside = (x, y) => x > x0 && y > y0 && x < x0 + w - 1 && y < y0 + h - 1, placed = [];
      const freeN = (x, y) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a2, b3]) => inside(x + a2, y + b3) && !m.obj[I(m, x + a2, y + b3)] && m.ground[I(m, x + a2, y + b3)] === st.floor);
      for (const f of furn) { const s = spots.find(([x, y]) => { if (m.obj[I(m, x, y)] || !roomStaysWhole(b, x, y)) return false; m.obj[I(m, x, y)] = f; const ok = freeN(x, y) && placed.every(([px, py]) => freeN(px, py)); m.obj[I(m, x, y)] = null; return ok; }); if (s) { m.obj[I(m, s[0], s[1])] = f; placed.push(s); } }
      const free = []; for (let y = y0 + 1; y < y0 + h - 1; y++) for (let x = x0 + 1; x < x0 + w - 1; x++) if (!m.obj[I(m, x, y)] && !(x === inX && y === inY)) free.push([x, y]); b.free = free; }
    function roomStaysWhole(b, fx, fy) { const cells = []; for (let y = b.y0 + 1; y < b.y0 + b.h - 1; y++) for (let x = b.x0 + 1; x < b.x0 + b.w - 1; x++) if (!(x === fx && y === fy) && !SOLID.has(m.obj[I(m, x, y)] || '') && !SOLID.has(m.ground[I(m, x, y)] || '') && !['grass', 'water'].includes(m.ground[I(m, x, y)])) cells.push(I(m, x, y));
      const set = new Set(cells), q = [I(m, b.inside[0], b.inside[1])], seen = new Set(q); while (q.length) { const i = q.pop(), x = i % W, y = (i / W) | 0; for (const [dx, dy] of DIRS) { const j = I(m, x + dx, y + dy); if (set.has(j) && !seen.has(j)) { seen.add(j); q.push(j); } } } return seen.size >= set.size; }
    // street from a door to its road (the door is already next to the road)
    const nearestWet = ([ax, ay]) => { let best = null, bd = 1e9; for (let i = 0; i < W * H; i++) if (m.ground[i] === 'water') { const x = i % W, y = (i / W) | 0, dd = Math.hypot(x - ax, y - ay); if (dd < bd) { bd = dd; best = [x, y]; } } return best; };
    const anchors = () => ({ square, head, road: square, nearhall: (m.buildings.find(b => b.service === 'hall') || { door: head }).door, entry: exits.length ? [exits[0].x, exits[0].y] : [cx, H - 2], bridge: bridgeAt || (exits[0] ? [exits[0].x, exits[0].y] : square), summit: summit || head, water: nearestWet(square) || square, edge: [cx + Math.round(W * .3), cy - Math.round(H * .25)], quiet: [cx - Math.round(W * .22), cy + Math.round(H * .18)] });
    const keepers = (d.named || []).slice();
    function addBuilding(s, c, o = {}) { const t = tier, w = c.w[t], h = c.h[t], A = anchors(); const st = c.label === 'hall' || c.kind !== 'bld' ? STYLE[pickPeople({ [Object.entries(d.mix || { Roduro: 1 }).sort((a, b) => b[1] - a[1])[0][0]]: 1 }, r)] : style;
      const S2 = st.tent || (st === STYLE.Horaro) ? STYLE.Roduro : st; let b = plot(w, h, (/outside the gate/.test(s) ? A.entry : A[c.at || o.at || 'road']) || A.road, {}); if (!b) b = plot(Math.max(6, w - 2), Math.max(5, h - 1), A.road, {});
      if (!b) { m.failed.push(s); return null; } raise(b, WORK.test(s) ? LOG : S2, c.furn || []); b.service = s; b.label = labelOf(c, s); m.buildings.push(b); return b; }
    // ---- the hall first (the best spot), then everything else the town has
    const rank = x => /^hall|palace|keep|eldest/.test(x) ? 2 : /^mill/.test(x) ? 1 : 0; const order = svc.slice().sort((a, b) => rank(b) - rank(a));
    if (!order.some(s => /^hall$|moot-hall|charter hall|long-hall|fire-hall|palace|keep/.test(s))) order.unshift('hall');
    const ldm = (d.landmark || '').toLowerCase();
    if (/naming-deck/.test(ldm) && !order.some(s => /naming-deck/.test(s))) order.push('naming-deck'); if (/great bridge/.test(ldm) && m.river && !order.includes('great bridge')) order.push('great bridge');
    const later = [];
    function buildService(s) { const c = catOf(s); if (c.kind === 'room' && c.host === 'home') { later.push(s); return; }
      if (c.kind === 'bld') { const b = addBuilding(s, c); if (b && c.guards) for (let k = 0; k < c.guards; k++) { const f = b.free[k * 3]; if (f) m.ents.push({ id: 'g' + m.ents.length, x: f[0], y: f[1], sprite: 'soldier', hostile: false, name: 'one of the watch', talk: 'keep your blade sheathed in town' }); } return; }
      if (c.kind === 'mill') { const wind = /windmill/.test(s) || !hasWet(); const A = anchors(); const w = c.w[tier], h = c.h[tier];
        // a water mill stands on the bank with its wheel in the water against its wall; a windmill stands out in the open
        let b = null; if (!wind) b = plotByWater(w, h, true) || plotByWater(w, h, false);
        if (!b) { b = plot(w, h, wind ? A.edge : A.water, { budget: 900 }); if (b && wind) { const sp = [[b.x0 + b.w, b.y0], [b.x0 - 2, b.y0], [b.x0, b.y0 - 2], [b.x0 + b.w - 2, b.y0 + b.h]].find(([x, y]) => [0, 1].every(a => [0, 1].every(bb => canBuild(x + a, y + bb)))); if (sp) b.wheel = sp; } }
        if (!b) { m.failed.push(s); return; } raise(b, WORK.test(s) ? LOG : style, c.furn); if (b.pathFrom) for (const [x, y] of b.pathFrom) pave(x, y); b.service = s; b.label = wind ? 'windmill' : 'water mill'; m.buildings.push(b);
        if (b.wheel) { const [x, y] = b.wheel; for (const a of [0, 1]) for (const bb of [0, 1]) { res[I(m, x + a, y + bb)] = 1; m.obj[I(m, x + a, y + bb)] = null; } m.big.push({ n: wind ? 'windmill' : 'wheel', x, y, w: 2, h: 2 }); for (const a of [0, 1]) if (!WET.has(m.ground[I(m, x + a, y + 1)])) m.obj[I(m, x + a, y + 1)] = 'big'; }
        return; }
      if (c.kind === 'yard') { const A = anchors(), w = c.pw + 4, h = c.ph + 4; const b = plot(w, h, A[c.at] || A.road, {}) || plot(w, h, A.road, {}); if (!b) { m.failed.push(s); return; }
        for (let y = b.y0 - 1; y <= b.y0 + h; y++) for (let x = b.x0 - 1; x <= b.x0 + w; x++) if (inb(m, x, y) && !res[I(m, x, y)]) res[I(m, x, y)] = 3;
        for (let y = b.y0; y < b.y0 + h; y++) for (let x = b.x0; x < b.x0 + w; x++) { res[I(m, x, y)] = 1; m.obj[I(m, x, y)] = null; m.ground[I(m, x, y)] = 'floor'; }
        const px = b.x0 + 2, py = b.y0 + 2; m.big.push({ n: c.piece, x: px, y: py + c.ph - (c.piece === 'shrine3' || c.piece === 'tower' ? c.ph : c.ph), w: c.pw, h: c.ph }); for (let x = px; x < px + c.pw; x++) m.obj[I(m, x, py + c.ph - 1)] = 'big';
        if (c.ring) for (const [x, y] of [[b.x0 + 1, b.y0 + 1], [b.x0 + w - 2, b.y0 + 1]]) m.obj[I(m, x, y)] = c.ring;
        b.service = s; b.label = labelOf(c, s); b.yard = true; b.inside = [b.door[0], b.door[1]]; m.ground[I(m, b.door[0], b.door[1])] = 'floor'; b.free = []; for (let y = b.y0; y < b.y0 + h; y++) for (let x = b.x0; x < b.x0 + w; x++) if (!m.obj[I(m, x, y)]) b.free.push([x, y]); m.buildings.push(b); return; }
      if (c.kind === 'well') { const [x, y] = [square[0], square[1] - 1]; if (inb(m, x, y)) { m.obj[I(m, x, y)] = 'well'; m.features.push({ service: s, label: 'well', x, y }); } return; }
      if (c.kind === 'market') { const z = m.zones[0]; let n = 0; for (const [x, y] of [[z.x0 + 1, z.y0 + 1], [z.x1 - 1, z.y0 + 1], [z.x0 + 1, z.y1 - 1], [z.x1 - 1, z.y1 - 1], [z.x0 + 3, z.y1 - 1], [z.x1 - 3, z.y0 + 1]]) if (inb(m, x, y) && !m.obj[I(m, x, y)] && n < 2 + tier * 2) { m.obj[I(m, x, y)] = 'stall'; n++; }
        if (/market cross/.test(ldm)) { const x = square[0] + 2, y = square[1]; m.big.push({ n: 'monolith', x, y: y - 1, w: 1, h: 2 }); m.obj[I(m, x, y)] = 'big'; }
        m.features.push({ service: s, label: 'market', x: z.x0 + 1, y: z.y0 + 1 }); z.name = 'the market square'; return; }
      if (c.kind === 'room') { const host = m.buildings.find(b => /^inn\b/.test(b.service || '')) || m.buildings.find(b => b.service && !b.yard); if (!host) { m.failed.push(s); return; } const f = host.free.find(([x, y]) => !m.obj[I(m, x, y)] && roomStaysWhole(host, x, y)); if (f) { m.obj[I(m, f[0], f[1])] = 'altar'; host.free = host.free.filter(q => q !== f); } host.room = labelOf(c, s); m.features.push({ service: s, label: c.label + ' (in the ' + host.label + ')', x: f ? f[0] : host.inside[0], y: f ? f[1] : host.inside[1], host: host.service }); return; }
      if (c.kind === 'bridge') { const bx = bridgeAt || (m.river ? [m.river.x(cy) - 1, cy] : null); if (bx && m.river) { for (let x = bx[0]; x <= bx[0] + m.river.w + 1; x++) for (const yy of [-1, 2]) { const i = I(m, x, cy + yy); if (WET.has(m.ground[i])) { m.ground[i] = 'bridge'; } } for (const x of [bx[0] + 1, bx[0] + m.river.w]) for (const yy of [-2, 3]) if (inb(m, x, cy + yy) && WET.has(m.ground[I(m, x, cy + yy)])) { m.ground[I(m, x, cy + yy)] = 'bridge'; m.obj[I(m, x, cy + yy)] = 'pillar'; } m.features.push({ service: s, label: 'great bridge', x: bx[0] + 2, y: cy }); }
        else { // no river: the stream's crossing nearest the square becomes a wide stone bridge with piers
          const cross = []; for (let i = 0; i < W * H; i++) if (m.ground[i] === 'bridge') cross.push([i % W, (i / W) | 0]); const at = sortBy(cross, square)[0];
          if (!at) { m.failed.push(s); return; } const [bx2, by2] = at; for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) { const x = bx2 + dx, y = by2 + dy; if (inb(m, x, y) && WET.has(m.ground[I(m, x, y)])) { const edge = Math.abs(dx) === 2; m.ground[I(m, x, y)] = 'bridge'; res[I(m, x, y)] = 2; if (edge && Math.abs(dy) <= 1) m.obj[I(m, x, y)] = 'pillar'; } }
          m.features.push({ service: s, label: 'great bridge', x: bx2, y: by2 }); }
        return; }
      if (c.kind === 'walls') { // a ring wall round the town with towers, and gates where the roads go out
        const R0 = townR + 3; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const dd = Math.hypot((x - cx) * (H / W), y - cy); if (Math.abs(dd - R0) < .55 && !res[I(m, x, y)] && !WET.has(m.ground[I(m, x, y)])) { m.ground[I(m, x, y)] = 'wall'; m.obj[I(m, x, y)] = null; res[I(m, x, y)] = 1; } }
        let tw = 0; for (let a = 0; a < 6.28; a += .9) { const x = Math.round(cx + Math.cos(a) * R0 * W / H) - 1, y = Math.round(cy + Math.sin(a) * R0) - 1; if ([0, 1].every(p2 => [0, 1].every(q => inb(m, x + p2, y + q) && res[I(m, x + p2, y + q)] !== 2 && (res[I(m, x + p2, y + q)] !== 1 || m.ground[I(m, x + p2, y + q)] === 'wall') && !WET.has(m.ground[I(m, x + p2, y + q)])))) { for (const p2 of [0, 1]) for (const q of [0, 1]) { m.ground[I(m, x + p2, y + q)] = 'grass'; m.obj[I(m, x + p2, y + q)] = null; res[I(m, x + p2, y + q)] = 1; } m.big.push({ n: 'tower', x, y, w: 2, h: 2 }); m.obj[I(m, x, y + 1)] = 'big'; m.obj[I(m, x + 1, y + 1)] = 'big'; tw++; } }
        m.features.push({ service: s, label: 'wall-towers', x: cx, y: Math.round(cy + R0) }); return; }
      if (c.kind === 'jetty' || c.kind === 'deck') { const wet = []; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (m.ground[I(m, x, y)] === 'water' && DIRS.some(([a, b2]) => isRoad(x + a, y + b2) || (inb(m, x + a, y + b2) && ['sand', 'grass', 'path'].includes(m.ground[I(m, x + a, y + b2)])))) wet.push([x, y]);
        if (!wet.length) { const [px, py] = anchors().quiet; for (let y = py - 3; y <= py + 3; y++) for (let x = px - 6; x <= px + 6; x++) if (inb(m, x, y) && Math.hypot((x - px) / 6, (y - py) / 3) <= 1 && !res[I(m, x, y)]) water(x, y, Math.hypot((x - px) / 6, (y - py) / 3) < .5); for (let y = py - 4; y <= py + 4; y++) for (let x = px - 7; x <= px + 7; x++) if (inb(m, x, y) && m.ground[I(m, x, y)] === 'water' && DIRS.some(([a, b2]) => inb(m, x + a, y + b2) && !WET.has(m.ground[I(m, x + a, y + b2)]) && res[I(m, x + a, y + b2)] !== 1)) wet.push([x, y]); const near = sortBy(road, [px, py])[0]; if (near && wet.length) { let [a, b2] = near; const [tx, ty] = sortBy(wet, near)[0]; while (Math.abs(a - tx) + Math.abs(b2 - ty) > 1) { if (a !== tx) a += Math.sign(tx - a); else b2 += Math.sign(ty - b2); if (res[I(m, a, b2)] !== 1 && !WET.has(m.ground[I(m, a, b2)])) pave(a, b2); } } }
        const at = sortBy(wet, square)[0]; if (!at) { m.failed.push(s); return; } const [ax, ay] = at; const dir = DIRS.find(([a, b2]) => inb(m, ax + a, ay + b2) && WET.has(m.ground[I(m, ax + a, ay + b2)])) || [0, -1];
        const len = c.kind === 'deck' ? 4 : 6; for (let k = 0; k < len; k++) for (const sd of c.kind === 'deck' ? [-2, -1, 0, 1, 2] : [0]) { const x = ax + dir[0] * k + (dir[0] ? 0 : sd), y = ay + dir[1] * k + (dir[1] ? 0 : sd); if (inb(m, x, y) && WET.has(m.ground[I(m, x, y)])) { m.ground[I(m, x, y)] = 'plank'; res[I(m, x, y)] = 2; } }
        if (c.kind === 'jetty') { const bx = ax + dir[0] * 3 + (dir[0] ? 0 : 1), by = ay + dir[1] * 3 + (dir[1] ? 0 : 1); if (inb(m, bx + 1, by) && m.ground[I(m, bx, by)] === 'water' && m.ground[I(m, bx + 1, by)] === 'water' && !res[I(m, bx, by)] && !res[I(m, bx + 1, by)]) { m.big.push({ n: 'boat', x: bx, y: by, w: 2, h: 1 }); res[I(m, bx, by)] = res[I(m, bx + 1, by)] = 1; } }
        if (/chime|deck/.test(ldm) && c.kind === 'deck') m.obj[I(m, ax + dir[0] * 2, ay + dir[1] * 2)] = 'banner';
        m.features.push({ service: s, label: labelOf(c, s), x: ax, y: ay, end: [ax + dir[0] * (len - 1), ay + dir[1] * (len - 1)] }); return; }
      if (c.kind === 'mine') { const b = plot(6, 4, anchors().edge, {}); if (!b) { m.failed.push(s); return; } for (let y = b.y0; y < b.y0 + 4; y++) for (let x = b.x0; x < b.x0 + 6; x++) { res[I(m, x, y)] = 1; m.ground[I(m, x, y)] = y === b.y0 ? 'cliff' : 'dirt'; m.obj[I(m, x, y)] = y > b.y0 && r() < .2 ? 'rubble' : null; } m.ground[I(m, b.x0 + 2, b.y0)] = 'stairs'; m.features.push({ service: s, label: 'mine-heads', x: b.x0 + 2, y: b.y0 + 1 }); return; }
      if (c.kind === 'pens') { const b = plot(8, 6, anchors().edge, {}); if (!b) { m.failed.push(s); return; } for (let y = b.y0; y < b.y0 + 6; y++) for (let x = b.x0; x < b.x0 + 8; x++) { res[I(m, x, y)] = 1; const e = x === b.x0 || y === b.y0 || x === b.x0 + 7 || y === b.y0 + 5; m.ground[I(m, x, y)] = 'dirt'; m.obj[I(m, x, y)] = e && !(x === b.door[0] && y === b.door[1]) ? 'fence' : null; } m.features.push({ service: s, label: labelOf(c, s), x: b.door[0], y: b.door[1] }); return; }
        }
    for (const s of order) buildService(s);
    if (/cove|open shore|lake shore|headland|river mouth|cliff town|skerry/.test(site) && !m.features.some(f => f.end)) for (let k = 0; k < 1 + (tier >> 1); k++) buildService('the quay');
    // the landmark, when it is not one of the services: a palace, a keep, the eldest house, a naming-deck
    if (/palace|keep|eldest house/.test(ldm) && !m.buildings.some(b => /palace|keep|eldest/.test(b.service || ''))) { const c = catOf('palace'); const b = addBuilding('landmark', c); if (b) { b.label = clean(d.landmark); b.landmark = true; m.failed = m.failed.filter(f => f !== 'landmark'); } }
    const isSvc = re => m.buildings.some(b => re.test(b.service)) || m.features.some(f => re.test(f.service));
    if (/palisade|gate-tree/.test(ldm)) { const R0 = townR + 2; for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const dd = Math.hypot((x - cx) * (H / W), y - cy); if (Math.abs(dd - R0) < .55 && !res[I(m, x, y)] && !WET.has(m.ground[I(m, x, y)])) { m.obj[I(m, x, y)] = 'palisade'; res[I(m, x, y)] = 1; } }
      const gy = road.filter(([x, y]) => Math.abs(Math.hypot((x - cx) * (H / W), y - cy) - R0) < .8).sort((a, b) => b[1] - a[1])[0]; if (gy) { const [gx, g2] = gy; for (const x of [gx - 3, gx + 3, gx - 4, gx + 4]) if ([0, 1].every(a => [0, 1].every(bb => inb(m, x + a, g2 - 1 + bb) && (!res[I(m, x + a, g2 - 1 + bb)] || m.obj[I(m, x + a, g2 - 1 + bb)] === 'palisade')))) { for (const a of [0, 1]) for (const bb of [0, 1]) { m.obj[I(m, x + a, g2 - 1 + bb)] = null; res[I(m, x + a, g2 - 1 + bb)] = 1; } m.big.push({ n: 'bigtree', x, y: g2 - 1, w: 2, h: 2 }); m.obj[I(m, x, g2)] = 'big'; m.obj[I(m, x + 1, g2)] = 'big'; break; } }
      m.landmark = { label: 'the palisade and its gate-tree', x: cx, y: Math.round(cy + R0) }; }
    else if (/gate-tower|throat|cliff to cliff/.test(ldm)) { const gy = m.gateY || Math.round(H * .75); for (let x = 0; x < W; x++) if (!res[I(m, x, gy)] && m.ground[I(m, x, gy)] !== 'cliff') { m.ground[I(m, x, gy)] = 'wall'; res[I(m, x, gy)] = 1; } const tx = [cx + 2, cx - 3, cx + 4, cx - 5].find(t => [0, 1].every(a => [0, 1].every(bb => inb(m, t + a, gy - 1 + bb) && res[I(m, t + a, gy - 1 + bb)] !== 2 && (res[I(m, t + a, gy - 1 + bb)] !== 1 || m.ground[I(m, t + a, gy - 1 + bb)] === 'wall')))); if (tx != null) { for (const a of [0, 1]) for (const bb of [0, 1]) { m.ground[I(m, tx + a, gy - 1 + bb)] = 'grass'; m.obj[I(m, tx + a, gy - 1 + bb)] = null; res[I(m, tx + a, gy - 1 + bb)] = 1; } m.big.push({ n: 'tower', x: tx, y: gy - 1, w: 2, h: 2 }); m.obj[I(m, tx, gy)] = 'big'; m.obj[I(m, tx + 1, gy)] = 'big'; }
      m.landmark = { label: 'the gate-tower across the pass', x: cx, y: gy }; }
    else if (/overlook/.test(ldm)) { const [x, y] = summit || head; const b = plot(4, 4, [x, y], {}); if (b) { for (let yy = b.y0; yy < b.y0 + 4; yy++) for (let xx = b.x0; xx < b.x0 + 4; xx++) { res[I(m, xx, yy)] = 1; m.obj[I(m, xx, yy)] = null; m.ground[I(m, xx, yy)] = 'floor'; } m.big.push({ n: 'lookout', x: b.x0 + 1, y: b.y0, w: 2, h: 3 }); m.obj[I(m, b.x0 + 1, b.y0 + 2)] = 'big'; m.obj[I(m, b.x0 + 2, b.y0 + 2)] = 'big'; m.landmark = { label: 'the overlook', x: b.door[0], y: b.door[1] }; } }
    else if (/ferry-stair|chain/.test(ldm) && m.river) { const x = m.river.x(cy + 8), y = cy + 8; for (let k = -1; k <= m.river.w; k++) if (inb(m, x + k, y)) { if (res[I(m, x + k, y)] === 1) continue; if (k === -1 || k === m.river.w) { m.ground[I(m, x + k, y)] = 'plank'; res[I(m, x + k, y)] = 2; } else m.obj[I(m, x + k, y)] = null; } m.big.push({ n: 'boat', x: x + 1, y, w: 2, h: 1 }); m.landmark = { label: 'the ferry-stair and its chain', x: x - 1, y }; const near = sortBy(road, [x - 1, y])[0]; if (near) { let [a, b] = near; while (a !== x - 1 || b !== y) { if (a !== x - 1) a += Math.sign(x - 1 - a); else b += Math.sign(y - b); if (!res[I(m, a, b)] || res[I(m, a, b)] === 3) pave(a, b); } } }
    else if (/hall on its rise|hall above the stream/.test(ldm)) { const h = m.buildings.find(b => b.service === 'hall'); if (h) { for (let x = h.x0 - 1; x <= h.x0 + h.w; x++) for (const y of [h.y0 - 1]) if (inb(m, x, y) && !res[I(m, x, y)]) m.obj[I(m, x, y)] = 'flowers'; m.landmark = { label: 'the hall on its rise', x: h.door[0], y: h.door[1] }; } }
    else if (/harbour wall|lamp|quay|customs house/.test(ldm)) { if (/customs house/.test(ldm)) { const cb = plotByWater(8, 6, false); let b = null; if (cb) { raise(cb, style, ['table', 'chest', 'crate']); for (const [x, y] of cb.pathFrom) pave(x, y); cb.service = 'customs house'; cb.label = 'customs house'; m.buildings.push(cb); b = cb; } else b = addBuilding('customs house', catOf('customs house'), { at: 'water' }); if (b) { b.landmark = true; m.failed = m.failed.filter(f => f !== 'customs house'); } } const f0 = m.features.length; buildService('the quay'); const f = m.features[f0]; if (f) { f.label = clean(d.landmark); if (/harbour wall/.test(ldm) && f.end) { const [ex, ey] = f.end; for (let k = -4; k <= 4; k++) for (const [x, y] of [[ex + k, ey - 1]]) if (inb(m, x, y) && WET.has(m.ground[I(m, x, y)]) && !res[I(m, x, y)]) { m.ground[I(m, x, y)] = 'wall'; res[I(m, x, y)] = 1; } } if (/lamp/.test(ldm) && f.end && inb(m, f.end[0], f.end[1] - 1)) { m.big.push({ n: 'monolith', x: f.end[0], y: f.end[1] - 1, w: 1, h: 2 }); m.obj[I(m, f.end[0], f.end[1])] = 'big'; } m.landmark = { label: d.landmark, x: f.x, y: f.y }; } }
    else if (/mill and its wheel/.test(ldm) && (m.buildings.some(b => /^mill/.test(b.service || '')) || (buildService('mill (water mill)'), m.buildings.some(b => /^mill/.test(b.service || ''))))) { const b = m.buildings.find(b => /^mill/.test(b.service || '')); b.landmark = true; m.landmark = { label: d.landmark, x: b.door[0], y: b.door[1] }; }
    else if (/causeway gate|watch-post|storm bank/.test(ldm)) { const e = m.exits[0] || { x: cx, y: H - 2 }; const near = sortBy(road, [e.x, e.y]).slice(3, 60); for (const [rx, ry] of near) { const spot = [[rx + 2, ry - 1], [rx - 3, ry - 1]].find(([x, y]) => [0, 1].every(a => [0, 1, 2].every(b2 => canBuild(x + a, y + b2 - 1)))); if (spot) { const [x, y] = spot, n = /watch-post|storm bank/.test(ldm) ? 'lookout' : 'tower', hh = n === 'lookout' ? 3 : 2; for (const a of [0, 1]) for (let b2 = 0; b2 < hh; b2++) { res[I(m, x + a, y + b2 - (hh - 2))] = 1; m.obj[I(m, x + a, y + b2 - (hh - 2))] = null; } m.big.push({ n, x, y: y - (hh - 2), w: 2, h: hh }); m.obj[I(m, x, y + 1)] = 'big'; m.obj[I(m, x + 1, y + 1)] = 'big'; m.landmark = { label: d.landmark, x, y }; break; } } }
    else if (!/palace|keep|bridge|tower|archive|hospice|wall|deck|eldest|hall|temple|chapter|granar|moorings|wharf|landing|chapel|stockade|shrine/.test(ldm)) { const nearDoor = (x, y) => m.buildings.some(bb => bb.door && Math.abs(bb.door[0] - x) <= 2 && Math.abs(bb.door[1] - y) <= 2); const z0 = m.zones[0]; const spot = [[-3, 1], [2, 1], [-3, -1], [2, -1], [0, 2], [-1, -2]].map(([a, b2]) => [square[0] + a, square[1] + b2]).find(([x, y]) => [0, 1].every(a => [0, 1, 2].every(b2 => inb(m, x + a, y - b2) && (y - b2 < z0.y0 || res[I(m, x + a, y - b2)] === 2) && !m.obj[I(m, x + a, y - b2)] && !nearDoor(x + a, y - b2))) && x >= z0.x0 && x + 1 <= z0.x1 && y <= z0.y1);
      const [x, y] = spot || [-9, -9]; if (spot) { m.big.push({ n: 'statue', x, y: y - 2, w: 2, h: 3 }); m.obj[I(m, x, y)] = 'big'; m.obj[I(m, x + 1, y)] = 'big'; for (let a = -1; a <= 2; a++) for (let b2 = -1; b2 <= 1; b2++) if (inb(m, x + a, y + b2) && res[I(m, x + a, y + b2)] !== 2) res[I(m, x + a, y + b2)] = 1; } m.landmark = { label: d.landmark, x, y }; }
    if (!m.landmark) { const b = m.buildings.find(b => b.label && ldm.includes(b.label.toLowerCase().split(' ').slice(-1)[0])); m.landmark = b ? { label: d.landmark, x: b.door[0], y: b.door[1] } : { label: d.landmark, x: square[0], y: square[1] }; if (b) b.landmark = true; }
    // ---- houses: as many as the town's size, each built the way its people build
    let built = 0, tents = 0; const want = houses; const homeAt = () => road[Math.floor(r() * road.length)];
    for (let tries = 0, miss = 0; built < want && tries < want * 14; tries++) { if (miss > 8) { lanes(8); miss = 0; } const pe = pickPeople(d.mix || { Roduro: 1 }, r), st = STYLE[pe] || STYLE.Roduro; const anchor = tries < want * 4 ? sortBy(road, square)[Math.floor(r() * Math.min(road.length, 40 + tries * 4))] || square : homeAt();
      if (st.tent) { const b = plot(4, 4, anchor, { within: 30, budget: 120 }); if (!b) { miss++; continue; } for (let y = b.y0 - 1; y <= b.y0 + 4; y++) for (let x = b.x0 - 1; x <= b.x0 + 4; x++) if (inb(m, x, y) && !res[I(m, x, y)]) res[I(m, x, y)] = 3; for (let y = b.y0; y < b.y0 + 4; y++) for (let x = b.x0; x < b.x0 + 4; x++) { res[I(m, x, y)] = 1; m.obj[I(m, x, y)] = null; } m.big.push({ n: 'tent2', x: b.x0 + 1, y: b.y0 + 1, w: 2, h: 2 }); m.obj[I(m, b.x0 + 1, b.y0 + 2)] = 'big'; m.obj[I(m, b.x0 + 2, b.y0 + 2)] = 'big'; built++; tents++; continue; }
      const deck = m.stilt && pe === 'Horaro' && r() < .8; const w = 5 + Math.floor(r() * 3) + (tier >= 2 ? 1 : 0), h = 5 + (r() < .3 ? 1 : 0);
      let b = deck ? plotDeck(w, h) : plot(w, h, anchor, { within: 20 + tries / 3, budget: 120 }); if (!b) { miss++; continue; }
      const FURN = { Roduro: [['hearth', 'bed', 'shrinelet', 'chest'], ['hearth', 'bed', 'table', 'pot'], ['hearth', 'bed', 'loom', 'jar'], ['hearth', 'cradle', 'bed', 'chest']], Qotiro: [['bed', 'table', 'chest', 'lamp'], ['bed', 'chair', 'table', 'jar']], Horaro: [['nets', 'bed', 'basket', 'jar'], ['nets', 'bed', 'pot', 'basket']], Tadoro: [['scrolls', 'bed', 'chair', 'rug'], ['scrolls', 'bed', 'basket', 'lamp']] }, fl = (FURN[pe] || FURN.Roduro), pickF = fl[Math.floor(r() * fl.length)];
      raise(b, pe === 'Horaro' && !b.deck ? STYLE.Roduro : st, pickF.slice(0, Math.max(2, Math.min(pickF.length, (w * h) >> 3)))); b.home = pe; m.buildings.push(b); built++;
      if (!deck && pe === 'Roduro' && r() < .35) { const gx = b.x0 + b.w + 1, gy = b.y0 + 1; let ok = true; for (let y = gy; y < gy + 3; y++) for (let x = gx; x < gx + 3; x++) if (!canBuild(x, y)) ok = false; if (ok) for (let y = gy; y < gy + 3; y++) for (let x = gx; x < gx + 3; x++) { m.obj[I(m, x, y)] = r() < .7 ? 'crops' : 'flowers'; res[I(m, x, y)] = 3; } } }
    m.homes = built; m.wantHomes = want;
    for (const s2 of later) { const hs = m.buildings.filter(b => b.home && !b.deck && b.free && b.free.length > 2); const h = hs[Math.floor(r() * hs.length)]; if (!h) { m.failed.push(s2); continue; } const f = h.free.find(([x, y]) => roomStaysWhole(h, x, y)); if (f) { m.obj[I(m, f[0], f[1])] = 'altar'; h.free = h.free.filter(q => q !== f); } h.room = 'hidden fire-shrine'; h.backRoom = true; m.features.push({ service: s2, label: 'hidden fire-shrine', x: h.door[0], y: h.door[1] }); }
    // stilt houses: decks over the shallows, joined to the shore by boardwalks
    function plotDeck(w, h) { for (let t = 0; t < 200; t++) { const x0 = 3 + Math.floor(r() * (W - w - 6)), y0 = (shoreY || 10) - h - 3 - Math.floor(r() * 10); if (y0 < 3 || !fits(x0, y0, w, h, canDeck)) continue; const dx = x0 + (w >> 1); let y = y0 + h; while (inb(m, dx, y) && WET.has(m.ground[I(m, dx, y)])) { m.ground[I(m, dx, y)] = 'plank'; res[I(m, dx, y)] = 2; road.push([dx, y]); y++; }
        const near = sortBy(road.filter(([a, b2]) => !WET.has(m.ground[I(m, a, b2)]) && m.ground[I(m, a, b2)] !== 'plank'), [dx, y])[0]; if (near) { let a = dx, b2 = y; while (Math.abs(a - near[0]) + Math.abs(b2 - near[1]) > 0) { if (b2 !== near[1]) b2 += Math.sign(near[1] - b2); else a += Math.sign(near[0] - a); if (!inb(m, a, b2) || res[I(m, a, b2)] === 1) break; pave(a, b2); } }
        const b = { x0, y0, w, h, door: [dx, y0 + h - 1], side: 'S', deck: true }; return b; } return null; }
    // ---- the edge of town: what the town makes
    const mk = (d.makes || []).join(' ');
    const fieldAt = (n, obj, fence) => { for (let k = 0; k < n; k++) { for (let t = 0; t < 60; t++) { const x0 = 3 + Math.floor(r() * (W - 14)), y0 = 3 + Math.floor(r() * (H - 10)), w = 6 + Math.floor(r() * 5), h = 4 + Math.floor(r() * 3); if (inTown(x0 + (w >> 1), y0 + (h >> 1)) && t < 50) continue; let ok = true; for (let y = y0 - 1; y <= y0 + h; y++) for (let x = x0 - 1; x <= x0 + w; x++) if (!inb(m, x, y) || res[I(m, x, y)] || HARD.has(m.ground[I(m, x, y)]) || WET.has(m.ground[I(m, x, y)])) ok = false; if (!ok) continue;
          for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const e = x === x0 || y === y0 || x === x0 + w - 1 || y === y0 + h - 1; m.ground[I(m, x, y)] = 'dirt'; m.obj[I(m, x, y)] = e ? (fence && !(x === x0 + (w >> 1) && y === y0 + h - 1) ? 'fence' : null) : obj; res[I(m, x, y)] = 3; } break; } } };
    if (/grain|fibre/.test(mk)) fieldAt(2 + tier, 'crops', false);
    if (/hides|wool|herd/.test(mk)) fieldAt(1 + (tier >> 1), null, true);
    if (/timber|charcoal/.test(mk)) for (let k = 0; k < 20; k++) { const x = 3 + Math.floor(r() * (W - 6)), y = 3 + Math.floor(r() * (H - 6)); if (!res[I(m, x, y)] && !inTown(x, y) && m.obj[I(m, x, y)] === 'tree') m.obj[I(m, x, y)] = 'stump'; }
    if (/fish|eels|kelp|pearl/.test(mk)) { const wet = []; for (let i = 0; i < W * H; i++) if (m.ground[i] === 'water' && !res[i]) wet.push([i % W, (i / W) | 0]); for (let k = 0; k < 1 + tier && wet.length; k++) { const [x, y] = wet[Math.floor(r() * wet.length)]; if (inb(m, x + 1, y) && m.ground[I(m, x + 1, y)] === 'water' && !res[I(m, x, y)] && !res[I(m, x + 1, y)] && !m.big.some(b => Math.abs(b.x - x) < 3 && Math.abs(b.y - y) < 2)) { m.big.push({ n: 'boat', x, y, w: 2, h: 1 }); res[I(m, x, y)] = res[I(m, x + 1, y)] = 1; } } }
    if (/slate|stone seed|ore/.test(mk) && !isSvc(/mine/)) { const b = plot(6, 4, anchors().edge, {}); if (b) for (let y = b.y0; y < b.y0 + 4; y++) for (let x = b.x0; x < b.x0 + 6; x++) { res[I(m, x, y)] = 1; m.ground[I(m, x, y)] = y === b.y0 ? 'cliff' : 'dirt'; m.obj[I(m, x, y)] = y > b.y0 && r() < .25 ? 'rubble' : null; } }
    // districts, for the caption as you walk: the first is the core round the square, the last is outside
    const dz = d.districts || []; m.districts = dz; m.zoneOf = null;
    // ---- people: each named person at their place of work, or about the square
    const ROLE = c => c.keep; const byService = s => m.buildings.find(b => b.service === s) || m.buildings.find(b => b.service && b.service.startsWith(s));
    for (const n of d.named || []) { let spot = null, where = null;
      const at = n.at ? (n.at === 'Roduro ancestor shrine' ? byService('Roduro ancestor shrine') : byService(n.at)) : null;
      const cand = at || (n.at && n.at !== 'market' ? null : m.buildings.find(b => b.service && !b.taken && catOf(b.service).keep && catOf(b.service).keep.test(n.role)));
      if (cand && cand.free && cand.free.length) { const f = cand.free.find(([x, y]) => !m.obj[I(m, x, y)] && !m.ents.some(e => e.x === x && e.y === y)); if (f) { spot = f; where = cand; cand.taken = true; } }
      if (!spot && n.at && !at && n.at !== 'market') { const hs = (m.buildings.some(b => b.backRoom) && /back room/.test(n.at) ? m.buildings.filter(b => b.backRoom) : m.buildings.filter(b => b.home && b.free && b.free.length && !b.taken)); const h = hs[Math.floor(r() * hs.length)]; if (h) { const f = h.free.find(([x, y]) => !m.obj[I(m, x, y)]); if (f) { spot = f; where = { service: n.at }; h.taken = true; if (!h.backRoom) h.room = n.at.replace(/^an? /, ''); } } }
      if (!spot && n.at === 'market') { const z = m.zones[0]; spot = [z.x0 + 2 + (m.ents.length % 3), z.y0 + 2]; }
      if (!spot || !walkable(m, spot[0], spot[1]) || m.ents.some(e => e.x === spot[0] && e.y === spot[1])) { const opts = reach(m, square[0], square[1]).filter(([x, y]) => res[I(m, x, y)] === 2 && !m.obj[I(m, x, y)] && !m.ents.some(e => e.x === x && e.y === y) && Math.hypot(x - square[0], y - square[1]) < 12); spot = opts[Math.floor(r() * opts.length)] || square; where = null; }
      m.ents.push({ id: n.id, x: spot[0], y: spot[1], sprite: /priestess/.test(n.role) ? 'priestess' : { Roduro: 'roduro', Qotiro: 'qotiro', Horaro: 'horaro', Tadoro: 'tadoro' }[n.people] || 'roduro', hostile: false, name: n.full, person: n.id, at: where ? where.service : null }); }
    // ---- exits and the way in
    m.exits = exits.length ? exits.map(e => ({ x: Math.max(0, Math.min(W - 1, e.x <= 1 ? 0 : e.x >= W - 2 ? W - 1 : e.x)), y: Math.max(0, Math.min(H - 1, e.y <= 1 ? 0 : e.y >= H - 2 ? H - 1 : e.y)), to: 'out' })) : [{ x: cx, y: H - 1, to: 'out' }];
    for (const e of m.exits) { m.ground[I(m, e.x, e.y)] = 'path'; m.obj[I(m, e.x, e.y)] = null; const [ix, iy] = e.x === 0 ? [1, 0] : e.x === W - 1 ? [-1, 0] : e.y === 0 ? [0, 1] : [0, -1];
      for (let k = 1; k < 6; k++) { const x = e.x + ix * k, y = e.y + iy * k; if (!inb(m, x, y)) break; if (res[I(m, x, y)] === 2 && k > 1) break; if (res[I(m, x, y)] === 1) break; m.obj[I(m, x, y)] = null; if (HARD.has(m.ground[I(m, x, y)]) || WET.has(m.ground[I(m, x, y)])) m.ground[I(m, x, y)] = WET.has(m.ground[I(m, x, y)]) ? 'bridge' : 'path'; else if (m.ground[I(m, x, y)] !== 'bridge') m.ground[I(m, x, y)] = 'path'; } }
    const e0 = m.exits.slice().sort((a, b) => (b.y - a.y) || (Math.abs(a.x - cx) - Math.abs(b.x - cx)))[0], inw = DIRS.map(([a, b]) => [e0.x + a, e0.y + b]).find(([x, y]) => inb(m, x, y) && Math.min(x, y, W - 1 - x, H - 1 - y) >= 1) || [cx, H - 2];
    m.start = inw; m.obj[I(m, inw[0], inw[1])] = null; if (WET.has(m.ground[I(m, inw[0], inw[1])])) m.ground[I(m, inw[0], inw[1])] = 'path'; m.focus = square; m.edge = 'treeline';
    // clear trees off roads, join anything cut off, vary the ground
    for (const [x, y] of road) if (m.obj[I(m, x, y)] && SOLID.has(m.obj[I(m, x, y)]) && !['stall', 'well', 'big', 'fence', 'palisade', 'pillar'].includes(m.obj[I(m, x, y)])) m.obj[I(m, x, y)] = null;
    for (let pass = 0; pass < 30; pass++) { const R = new Set(reach(m, m.start[0], m.start[1]).map(([x, y]) => I(m, x, y))); let lone = -1;
      for (let i = 0; i < W * H; i++) { const x = i % W, y = (i / W) | 0; if (!R.has(i) && walkable(m, x, y) && !m.exits.some(e => e.x === x && e.y === y) && res[i] !== 1) { lone = i; break; } } if (lone < 0) break;
      // a path from the pocket to reachable ground through open land (trees and rock may be cleared; walls, water and cliffs may not)
      const prev = new Map([[lone, -1]]), q = [lone]; let goal = -1; while (q.length && goal < 0) { const i = q.shift(), x = i % W, y = (i / W) | 0; for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, j = I(m, nx, ny); if (!inb(m, nx, ny) || prev.has(j) || res[j] === 1 || HARD.has(m.ground[j]) || Math.min(nx, ny, W - 1 - nx, H - 1 - ny) < 1) continue; prev.set(j, i); if (R.has(j)) { goal = j; break; } q.push(j); } }
      if (goal < 0) { const fill = reach(m, lone % W, (lone / W) | 0); for (const [x, y] of fill) if (res[I(m, x, y)] !== 1) m.obj[I(m, x, y)] = 'bush'; continue; }
      for (let k = prev.get(goal); k !== -1 && k != null; k = prev.get(k)) { if (m.obj[k] && SOLID.has(m.obj[k]) && m.obj[k] !== 'big') m.obj[k] = null; if (m.obj[k] === 'big') { const kx = k % W, ky = (k / W) | 0; m.big = m.big.filter(b => !(kx >= b.x && kx < b.x + b.w && ky >= b.y && ky < b.y + b.h)); m.obj[k] = null; } } }
    Hh.fillPockets(m, r); vary(m, r);
    const labelled = [...m.buildings.filter(b => b.service), ...m.features], cnt = {}; for (const o of labelled) { const k = (o.label || '').toLowerCase(); cnt[k] = (cnt[k] || 0) + 1; } for (const o of labelled) if (cnt[(o.label || '').toLowerCase()] > 1 && o.service && o.service !== 'landmark') o.label = o.service.replace(/^the /, '').replace(/,.*$/, '').replace(/\s*\(.*?\)/g, '');
    m.square = square; m.zoneAt = (x, y) => zoneAt(m, x, y); return m; }

  // where the traveller is standing, in words: a building, the square, a district, or outside
  function zoneAt(m, x, y) { const b = m.buildings.find(b => x >= b.x0 && y >= b.y0 && x < b.x0 + b.w && y < b.y0 + b.h); if (b) return b.service ? (b.yard ? 'at the ' : 'in the ') + b.label + (b.room ? ', with a ' + b.room + ' in a side room' : '') : b.home ? 'in a ' + { Roduro: 'grown-stone', Qotiro: 'stone', Horaro: 'woven', Tadoro: 'cloth' }[b.home] + ' house' + (b.room ? ', with a ' + b.room + ' at the back' : '') : '';
    const z = m.zones.find(z => x >= z.x0 && x <= z.x1 && y >= z.y0 && y <= z.y1); if (z) return 'in ' + z.name; const ds = m.districts || []; if (!ds.length) return '';
    const dd = Math.hypot(x - m.square[0], y - m.square[1]), R = Math.max(m.w, m.h) * .5; const k = Math.min(ds.length - 1, Math.floor(dd / R * ds.length)); return 'in ' + ds[k].replace(/[:,—].*$/, ''); }

  // what a town map is missing, so a test can fail loudly
  function checkTown(p, m) { const d = p.detail, out = []; const has = s => m.buildings.some(b => b.service === s) || m.features.some(f => f.service === s);
    for (const s of d.services || []) if (!has(s)) out.push(`no ${s}`);
    if (!m.buildings.some(b => /^hall$|moot-hall|charter hall|long-hall|fire-hall|palace|keep/.test(b.service || ''))) out.push('no hall');
    const R = new Set(); { const q = [m.start], seen = R; seen.add(I(m, m.start[0], m.start[1])); while (q.length) { const [x, y] = q.pop(); for (const [dx, dy] of DIRS) { const nx = x + dx, ny = y + dy, i = I(m, nx, ny); if (walkable(m, nx, ny) && !seen.has(i) && !m.exits.some(e => e.x === nx && e.y === ny)) { seen.add(i); q.push([nx, ny]); } } } }
    for (const b of m.buildings) if (b.door && !R.has(I(m, b.door[0], b.door[1]))) out.push(`door of ${b.service || 'a house'} cut off`);
    for (const b of m.buildings) if (b.service && !b.yard) { const inside = b.free.filter(([x, y]) => walkable(m, x, y)); if (inside.some(([x, y]) => !R.has(I(m, x, y)))) out.push(`part of the ${b.label} cut off`); }
    for (const e of m.ents) if (!R.has(I(m, e.x, e.y))) out.push(`${e.name} cut off`);
    for (const n of d.named || []) { const e = m.ents.find(e => e.person === n.id); if (!e) out.push(`${n.role} missing`); else if (n.at && n.at !== 'market' && !e.at) out.push(`${n.role} not at the ${n.at}`); }
    for (let i = 0; i < m.w * m.h; i++) { const x = i % m.w, y = (i / m.w) | 0; if (walkable(m, x, y) && !R.has(i) && !m.exits.some(e => e.x === x && e.y === y)) { out.push('unreachable ground'); break; } }
    if ((m.homes || 0) < (m.wantHomes || 0) * .75) out.push(`only ${m.homes} of ${m.wantHomes} houses`);
    for (const f of m.failed) out.push(`could not place ${f}`);
    return out; }

  L.buildTown = buildTown; L.checkTown = checkTown; L.zoneAt = zoneAt;
})();
