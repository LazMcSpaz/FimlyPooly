/* Sellswords hex battles: the PLACE CARD. What the game knows about the spot a fight happens on, as plain data, so the map
   builder can draw that very place: the same spot gives the same ground every time. Pure; reads the game, changes nothing.
   placeCard(G, W, B, env) -> card      env = { rows, NC, NR, cell, road, track, seed, wound, season, night, terrain, mood }
     rows = the island's land letters (land.js): w sea, v shallows, l lake, p plains, h hills, f forest, m mountain, b bog,
            r rocky, s snow, i islet; a CAPITAL letter has a river running through it. road/track = Uint8Array masks or null.
   The card's shape is written down in battlekit/CONTRACT.md ("Place card"). Anything unknown is null. */
(function (root) {
  const LAND = { w: 'water', v: 'shallow', l: 'lake', p: 'plain', h: 'hills', f: 'forest', m: 'mountain', b: 'bog', r: 'rock', s: 'snow', i: 'islet' };
  const hash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } h ^= h >>> 13; h = Math.imul(h, 1540483477); return (h ^ h >>> 15) >>> 0; };
  const dirOf = (dx, dy) => (Math.round(Math.atan2(dy, dx) * 3 / Math.PI) + 6) % 6;   /* E SE SW W NW NE; map y grows downward, as on the board */
  const cut = (s, n) => s == null ? null : String(s).slice(0, n || 60);
  function placeCard(G, W, B, env) {
    const c = (B && B.c) || {}, D = (a, b) => Math.hypot(a.x - b.x, a.y - b.y), near = (o, d) => o && isFinite(o.x) && isFinite(o.y) && D(o, G.pos) <= d;
    const town0 = (G.at && W.places[G.at] && { name: G.at, p: W.places[G.at] }) || (c.place && W.places[c.place] && near(W.places[c.place], 3) ? { name: c.place, p: W.places[c.place] } : null) || Object.entries(W.places).filter(([, p]) => (p.swallowed || p.razed) && near(p, 2.5)).map(([name, p]) => ({ name, p }))[0] || null;
    const site0 = (c.site != null && (G.sites || []).find(s => s.id === c.site)) || (B && B.ctx === 'delve' ? (G.sites || []).find(s => near(s, 2.5)) : null) || null;
    const keep0 = (W.keeps || []).find(k => (c.keep != null && k.id === c.keep) || near(k, 2)) || null, vil0 = (W.villages || []).filter(v => near(v, 2)).sort((a, b) => D(a, G.pos) - D(b, G.pos))[0] || null;
    const camp0 = G.camp && (c.campDef || near(G.camp, 2)) ? G.camp : null, gang = c.menace || (c.kind === 'bounty' ? c.target : null), men = gang ? (W.menaces || []).find(m => m.id === gang) : null;
    /* what the fight itself is about comes first; a road fight beside a town is still a road fight */
    const out = town0 && B && B.ctx === 'field' && !(town0.p.razed || town0.p.swallowed) && !c.inTown;   /* thieves driven off 'at' a town are met outside it, at one of a few spots round about */
    const wild = c.road || out || (B && (B.ctx === 'ambush' || B.ctx === 'beast' || B.ctx === 'delve')); let key = null, at = G.pos;
    if (camp0 && !c.road) { key = 'camp'; at = camp0; } else if (site0) { key = 'site:' + site0.id; at = site0; } else if (men) { key = 'hideout:' + men.id; } else if (!wild && town0) { key = 'town:' + town0.name; at = town0.p; } else if (!wild && keep0) { key = 'keep:' + keep0.id; at = keep0; } else if (!wild && vil0) { key = 'village:' + vil0.id; at = vil0; }
    let x0 = Math.round(at.x / env.cell), y0 = Math.round(at.y / env.cell); const L = (x, y) => (env.rows[y] || '')[x] || 'w'; let spot = null; if (!key && out) { const n = hash(town0.name + '|' + (c.id == null ? c.title : c.id)) % 6, ang = (n + .5) * Math.PI / 3, ring = 2 + n % 2; for (let k = ring; k > 0 && !spot; k--) { const sx = Math.round(town0.p.x / env.cell + Math.cos(ang) * k), sy = Math.round(town0.p.y / env.cell + Math.sin(ang) * k); if (!'wvl'.includes(L(sx, sy).toLowerCase())) spot = [sx, sy]; } if (spot) key = `near:${town0.name}:${n}`; }
    if (!key) key = `wild:${x0},${y0}`;
    if (spot) [x0, y0] = spot;
    const find = (R, ok) => { let b = null; for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) { const d = Math.hypot(dx, dy); if (d > R + .3 || !ok(x0 + dx, y0 + dy)) continue; if (!b || d < b.d) b = { d, dir: d ? dirOf(dx, dy) : null }; } return b; };
    const mask = m => (x, y) => !!m && x >= 0 && y >= 0 && x < env.NC && y < env.NR && !!m[y * env.NC + x], is = s => (x, y) => s.includes(L(x, y).toLowerCase());
    const river = find(1, (x, y) => /[A-Z]/.test(L(x, y))), coast = find(2, is('wv')), road = find(1, mask(env.road)), track = find(1, mask(env.track)), land = L(x0, y0).toLowerCase();
    const work = site0 && (W.works || []).find(w => w.id === site0.work), T = !camp0 && town0 && key.startsWith('town:') ? town0.p : null, F = T && T.holder && W.factions[T.holder];
    return { key, seed: (hash(env.seed + '|' + key) % 2000000000), terrain: spot ? null : env.terrain || null, by: out ? { name: town0.name, people: town0.p.people || null } : null, land: LAND[land === 'w' && T ? 'p' : land] || 'plain',
      near: { river: !!river, coast: !!coast, road: !!road, track: !!track, forest: !!find(1, is('f')), mountain: !!find(1, is('m')) }, roadDir: road ? road.dir : track ? track.dir : null, riverDir: river ? river.dir : null, coastDir: coast ? coast.dir : null,
      zone: T && T.swallowed ? cut(env.wound, 40) || env.lost || 'overgrowth' : env.wound ? cut(env.wound, 40) : null, season: env.season || null, night: !!env.night,
      town: T ? { name: town0.name, people: T.people || null, size: Math.round(T.size || 0), walls: T.walls || 0, razed: !!T.razed, swallowed: !!T.swallowed, mood: env.mood || null, holder: cut(F && F.name), landmarks: (W.landmarks || []).filter(l => l.place === town0.name && l.state !== 'ruined').map(l => l.kind).slice(0, 4) } : null,
      site: site0 ? { kind: (work && work.kind) || site0.kind || null, level: site0.level || (work && work.layers ? work.layers.length : null), what: cut(work ? work.what : site0.name, 90), people: (work && work.people) || null, state: site0.cleared ? 'cleared' : (work && work.state) || null, occupants: cut(site0.who, 60), crude: work ? !!work.crude : null } : null,
      keep: keep0 && key.startsWith('keep:') ? { name: keep0.name, people: (W.factions[keep0.holder] || {}).people || null, state: keep0.state || null, what: cut(keep0.what), built: keep0.built || null } : null,
      village: vil0 && key.startsWith('village:') ? { name: vil0.name, people: ((W.places[vil0.town] || {}).people) || null, what: cut(vil0.what), burned: vil0.burned || null, gone: !!vil0.gone } : null,
      hideout: men ? { kind: men.kind || null, home: men.home || null, people: ((W.persons && W.persons[men.id]) || {}).people || null } : null,
      camp: camp0 ? { name: camp0.name, tier: camp0.tier || 0, pop: camp0.pop || 0, buildings: { ...(camp0.b || {}) } } : null,
      scars: ((G.hexScars || {})[key] || []).slice(-4) }; }
  const API = { placeCard, LAND }; if (root) root.HexPlace = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
