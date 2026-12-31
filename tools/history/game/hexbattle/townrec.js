/* townrec.js: one town's record, as the generator's town planner wants it, read out of a running game (any save on the sim7 world or later).
   townRecord(W, name, env) -> record or null      env = { rows, roads, tracks, year }   rows: land.js letters, a capital has a river in it
   planOf(W, name, env) -> the plan, kept until the page closes. Reads the game, changes nothing; if a world lacks what the planner needs, null. */
(function (root) {
  'use strict';
  const TP = () => (root && root.TownPlan) || (typeof module !== 'undefined' && typeof require === 'function' ? require('./townplan.js') : null);
  function landOf(rows) { const N = Math.max(rows.length, rows[0].length), B = new Array(N * N).fill('sea'), river = new Uint8Array(N * N), T = { w: 'sea', v: 'shallows', l: 'lake' }; rows.forEach((s, y) => { for (let x = 0; x < s.length; x++) { const c = s[x]; B[y * N + x] = T[c.toLowerCase()] || 'land'; if (c !== c.toLowerCase()) river[y * N + x] = 1; } }); return { N, cell: 1, B, river }; }
  function townRecord(W, name, env) { const p = W.places[name]; if (!p || p.razed || p.swallowed || !(p.size > 0) || !['Roduro', 'Horaro', 'Qotiro'].includes(p.people)) return null;
    const P = id => W.persons.get(id), full = q => q.name + (q.epithet ? ' ' + q.epithet : q.house ? ' of the ' + q.house + ' house' : ''), px = Math.round(p.x), py = Math.round(p.y);
    let sea = p.sea, river = p.river; if (sea === undefined) { const G = TP().ground(landOf(env.rows)); let s = G.lie(px, py); if (p.coast && s.sea == null) { const near = G.shore(px, py, new Set()); if (near) { const t = G.lie(near.x, near.y); s = { sea: t.sea, river: s.river }; } } sea = s.sea; river = s.river; }
    const near = (ls, r) => { const a = []; for (const l of ls || []) for (const q of l) { const d = Math.hypot(q[0] - p.x, q[1] - p.y); if (d >= r && d < r + 1.3) { const t = Math.atan2(q[1] - p.y, q[0] - p.x); if (!a.some(u => Math.abs(Math.atan2(Math.sin(u - t), Math.cos(u - t))) < .6)) a.push(t); } } return a; };
    const cells = []; for (let dy = -4; dy <= 4; dy++) { let s = ''; for (let dx = -4; dx <= 4; dx++) s += (env.rows[py + dy] || '')[px + dx] || ' '; cells.push(s); }
    const families = {}; for (const q of W.persons.values()) if (q.place === name && !q.died) (families[q.house || '?'] = families[q.house || '?'] || []).push(full(q) + (p.lord === q.id ? ' (lord)' : ''));
    const led = TP().ledger(W, { P, full, END: env.year || W.year })[name] || { structures: [], events: [] };
    return { ...Object.fromEntries(['size', 'walls', 'people', 'mix', 'hab', 'kind', 'coast', 'crops', 'herds', 'faithShares', 'holder', 'orchard', 'crafts', 'founded'].map(k => [k, p[k]])), name, sea: sea == null ? null : sea, river: river || null, cells, roads: near(env.roads, 2), tracks: near(env.tracks, 2), families, ledger: led,
      landmarks: (W.landmarks || []).filter(l => l.place === name).map(l => ({ kind: l.kind, name: l.name, text: l.text, natural: l.natural, grand: l.grand })), guilds: (W.guilds || []).filter(q => (q.halls || []).includes(name)).map(q => ({ name: q.name, kind: q.kind, hq: q.hq === name })), keeps: (W.keeps || []).filter(k => k.near === name).map(k => k.name) }; }
  const kept = new WeakMap();
  function planOf(W, name, env) { let m = kept.get(W); if (!m) kept.set(W, m = {}); const k = name + '|' + Math.floor(W.year); if (m[k] !== undefined) return m[k]; let r = null; try { const T = townRecord(W, name, env); if (T) { r = TP().plan(T); r.people = T.people; } } catch (e) { if (env.debug) throw e; r = null; } return m[k] = r; }
  const API = { townRecord, planOf }; if (root) root.TownRec = API; if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : null);
