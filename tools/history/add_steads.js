// Add small places (steadings.js) to a game world file that was exported before they existed.
// usage: node add_steads.js <world.json> <sim state.json> <sim log.json> [--write]
// The game world is a province cut from the island: its towns, sites and roads are in island miles, so cells can be
// recovered from them. Small places are made exactly as export_history.js makes them, then kept if they fall in the province.
const fs = require('fs'), path = require('path');
const [wp, sp, lp] = process.argv.slice(2);
const W = JSON.parse(fs.readFileSync(wp)), ST = JSON.parse(fs.readFileSync(sp)), LOG = JSON.parse(fs.readFileSync(lp));
const M = JSON.parse(fs.readFileSync(path.join(__dirname, 'canon/island.json')));
const N = M.N, MI = M.cell, cellOf = (x, y) => Math.round(y / MI) * N + Math.round(x / MI);
const o = { world: 3, places: W.places.map(p => ({ ...p, cell: cellOf(p.x, p.y) })), sites: W.sites.map(x => ({ ...x, cell: cellOf(x.x, x.y) })),
  roads: (W.roads || []).map(r => ({ path: [...new Set(r.map(([x, y]) => cellOf(x, y)))] })), factions: W.factions, zone: 'the Overgrowth' };
const problems = require('./steadings.js').steadings(o, M, ST, LOG);
// the game's talk screen expects a temper for everyone
const TEMPER = ['steady', 'wary', 'warm', 'proud', 'blunt', 'quiet', 'restless', 'shrewd'];
let i = 0; for (const s of o.steads) for (const n of s.named) n.temper = n.temper || TEMPER[(i++ * 7 + n.name.length) % TEMPER.length];
W.steads = o.steads.map(({ cell, ...s }) => s);
console.log(`${W.steads.length} small places, ${W.steads.reduce((a, s) => a + s.named.length, 0)} named; problems: ${problems.join('; ') || 'none'}`);
const c = {}; for (const s of W.steads) c[s.kind] = (c[s.kind] || 0) + 1; console.log(JSON.stringify(c));
if (process.argv.includes('--write')) fs.writeFileSync(wp, JSON.stringify(W));
