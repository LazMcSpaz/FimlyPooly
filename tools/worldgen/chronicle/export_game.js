// Export one province of a generated world for the browser game: places, sites, people, quests, rumours, clock, trade.
const o = require(process.argv[2]); const R = +process.argv[4] || 42;
const M = require('./canon/island.json'); const N = M.N, MI = M.cell;
const center = o.places.find(p => p.name === process.argv[3]) || o.places.find(p => p.id === 'highcrossing') || o.places.find(p => p.detail);
const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const places = o.places.filter(p => p.detail && d(p, center) <= R);
const names = new Set(places.map(p => p.name));
const sites = (o.sites || []).filter(x => d(x, center) <= R || names.has(x.nearTown) || (o.quests || []).some(q => names.has(q.town) && q.target === x.name)).map(x => ({ id: x.id,
  name: x.name, type: x.type, kind: x.kind, x: x.x, y: x.y, nearTown: x.nearTown, layers: x.layers, occupant: x.occupant, vignette: x.vignette || null, loot: x.loot || [], trail: x.trail || null }));
const snames = new Set(sites.map(x => x.name));
const roads = (o.roads || []).map(r => r.path.map(c => [+(c % N * MI).toFixed(1), +(((c / N) | 0) * MI).toFixed(1)])).filter(pts => pts.some(([x, y]) => Math.hypot(x - center.x,
  y - center.y) <= R + 5)).map(pts => pts.filter((_, i) => i % 3 === 0 || i === pts.length - 1));
const giverIds = new Set(places.flatMap(p => p.detail.named.map(n => n.id))); const tgt = q => (/truly: (.+)\)$/.exec(q.target) || [])[1] || q.target;
const quests = (o.quests || []).filter(q => (q.giver ? giverIds.has(q.giver) : names.has(q.town) || (q.stops || []).every(n => snames.has(n))) && (names.has(tgt(q)) || snames.has(tgt(q))
  || (q.stops && q.stops.every(n => snames.has(n)))));
// a trail of notes gets a giver: the first who heard of it wants to know what became of the one who left them
for (const q of quests) if (q.family === 'Investigate' && !q.giver && q.stops) { const who = (q.heardFrom || []).map(h => { const [full, town] = h.split(' at ');
  const p = places.find(p => p.name === town); const n = p && p.detail.named.find(n => n.full === full); return n && { n, p }; }).find(Boolean);
  if (who) { q.giver = who.n.id; q.giverName = who.n.full; q.town = who.p.name; q.target = q.stops[0]; q.reward = q.reward || Math.round(30 + (q.stops.length * 10)); } }
const people = places.flatMap(p => p.detail.named.map(n => n.id)); const pset = new Set(people);
const out = { world: o.world, center: center.name, radius: R, factions: o.factions.map(f => ({ name: f.name, people: f.people, strength: f.strength, why: f.why })),
  places: places.map(p => ({ id: p.id, name: p.name, native: p.native, say: p.say, meaning: p.meaning, x: p.x, y: p.y, tier: p.tier, faction: p.faction, kind: p.kind, why: p.why,
    founded: p.founded, founder: p.founder, fate: p.fate, marks: p.marks, detail: p.detail })),
  guilds: (o.guilds || []).map(g => ({ ...g, allHalls: g.halls, halls: g.halls.filter(h => names.has(h)) })), sites, roads, quests,
    rumours: (o.rumours || []).filter(r => names.has(r.where)), clock: o.clock, trade: (o.trade || []).filter(t => names.has(t.from) || names.has(t.to)),
    grudges: (o.hooks.grudges || []).map(g => ({ a: g.a, b: g.b, arc: g.arc })), lost: o.hooks.lost, goods: Object.fromEntries(require('./economy.js').GOODS.map(g => [g[0], [g[1], g[2]]])) };
// the land itself, for the map and the road: one letter per cell (capital where a river runs), over the province and a margin
{ const M = JSON.parse(require('fs').readFileSync(__dirname + '/canon/island.json', 'utf8')), N = M.N, MI = M.cell || 1, all = [...out.places, ...out.sites];
  const x0 = Math.max(0, Math.floor(Math.min(...all.map(q => q.x / MI))) - 8), x1 = Math.min(N - 1, Math.ceil(Math.max(...all.map(q => q.x / MI))) + 8), y0 = Math.max(0,
    Math.floor(Math.min(...all.map(q => q.y / MI))) - 8), y1 = Math.min(N - 1, Math.ceil(Math.max(...all.map(q => q.y / MI))) + 8);
  const L = { sea: 'w', shallows: 'v', plains: 'p', hills: 'h', forest: 'f', mountain: 'm', bog: 'b', rocky: 'r', lake: 'l', snow: 's', islet: 'i' };
  const rows = []; for (let y = y0; y <= y1; y++) { let r = ''; for (let x = x0; x <= x1; x++) { const c = y * N + x, ch = L[M.B[c]] || 'p';
    r += M.river[c] && !'wvl'.includes(ch) ? ch.toUpperCase() : ch; } rows.push(r); }
  out.land = { x0, y0, cell: MI, rows }; }
require('fs').writeFileSync(process.argv[5] || 'game/world.json', JSON.stringify(out));
console.log(places.length, 'places', sites.length, 'sites', quests.length, 'quests', (JSON.stringify(out).length / 1024).toFixed(0) + ' KB');
