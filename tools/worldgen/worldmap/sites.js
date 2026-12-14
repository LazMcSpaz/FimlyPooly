// Mark the island's useful ground: ore, fertile valleys, fishing, harbours, crossings, timber, stone, pasture, salt.
// Each site is picked by scoring every square and taking the best ones that are well apart.
const M = require('./mapgen.js'), fs = require('fs');
const m = M.build(3, null, { N: 256, ogAt: [151 / 256, 124 / 256] }); const N = m.N, MI = m.CELL_MI;
const land = c => m.elev[c] > 0 && !m.islet[c];
const xy = c => [c % N, (c / N) | 0];
const around = (c, r, f) => { const [x, y] = xy(c); let s = 0, n = 0; for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = x + a, Y = y + b; if (X < 0 || Y < 0 || X >= N || Y >= N) continue; s += f(Y * N + X); n++; } return s / n; };
const sites = [];
const take = (kind, score, count, gapMi, label) => {
  const cand = []; for (let c = 0; c < N * N; c++) { if (!land(c) && kind !== 'fishing') continue; const s = score(c); if (s > 0) cand.push([c, s]); }
  cand.sort((a, b) => b[1] - a[1]); const got = [];
  for (const [c, s] of cand) { const [x, y] = xy(c); if ([...sites, ...got].some(o => Math.hypot(o.x - x, o.y - y) * MI < (o.kind === kind ? gapMi : 6))) continue; got.push({ kind, x, y, c, score: +s.toFixed(3), what: label(c) }); if (got.length >= count) break; }
  sites.push(...got);
};
const B = m.B, isB = (c, ...bs) => bs.includes(B[c]) ? 1 : 0;
// ore: the foot of the mountains, where rough mountain ground meets ground you can live on
take('ore', c => !isB(c, 'mountain', 'rocky') || m.og[c] ? 0 : around(c, 3, q => land(q) && isB(q, 'hills', 'forest', 'plains') ? 1 : 0) * m.rough[c] * (B[c] === 'rocky' ? 1.3 : 1), 7, 18, c => B[c] === 'rocky' ? 'broken ground at the mountain foot' : 'mountain flank');
// fertile valleys: the richest farmland, judged over a few miles around
take('valley', c => m.og[c] ? 0 : around(c, 4, q => m.fert[q]), 7, 22, c => m.river[c] ? 'river valley' : 'lowland farmland');
// fishing: shallow water by a river mouth or a sheltered shore
take('fishing', c => { if (B[c] !== 'shallows') return 0; const mouth = around(c, 2, q => m.river[q] ? 1 : 0); return around(c, 3, q => land(q) ? m.shelter[q] : 0) + mouth * 2 + around(c, 4, q => B[q] === 'shallows' ? .5 : 0); }, 7, 20, c => around(c, 2, q => m.river[q] ? 1 : 0) > 0 ? 'river mouth' : 'sheltered shallows');
// lake fishing
take('lakefish', c => !land(c) || B[c] === 'lake' || around(c, 1, q => B[q] === 'lake' ? 1 : 0) === 0 ? 0 : around(c, 7, q => B[q] === 'lake' ? 1 : 0), 3, 18, () => 'lake shore');
// timber: deep forest
take('grain', c => B[c] !== 'plains' || m.og[c] ? 0 : around(c, 6, q => B[q] === 'plains' ? 1 : 0) * (m.river[c] ? 1.1 : 1), 4, 28, () => 'open grain plain');
take('timber', c => B[c] !== 'forest' || m.og[c] ? 0 : around(c, 3, q => B[q] === 'forest' ? 1 : 0), 5, 22, () => 'old forest');
// stone: rough hills close to a river to float it down
take('stone', c => !isB(c, 'hills', 'rocky') || m.og[c] ? 0 : m.rough[c] * (around(c, 3, q => m.river[q] ? 1 : 0) > 0 ? 1.5 : .5), 4, 25, () => 'quarry hills by a river');
// pasture: open hills, damp enough for grass
take('pasture', c => B[c] !== 'hills' || m.og[c] ? 0 : around(c, 4, q => B[q] === 'hills' ? 1 : 0) * (1 - Math.abs(m.moist[c] - .55)), 5, 25, () => 'upland grazing');
// salt and reeds: coastal marsh
take('salt', c => B[c] !== 'bog' || m.distSea[c] > 4 ? 0 : 1 + around(c, 3, q => B[q] === 'bog' ? 1 : 0), 2, 25, () => 'salt marsh');
// harbours and crossings straight from the map generator
for (const h of m.harbors.slice(0, 6)) { const [x, y] = xy(h.c); sites.push({ kind: 'harbour', x, y, c: h.c, score: +h.score.toFixed(2), what: 'sheltered harbour' }); }
for (const r of m.crossings.slice(0, 30)) { const [x, y] = xy(r.c); if (sites.some(o => o.kind === 'crossing' && Math.hypot(o.x - x, o.y - y) * MI < 15)) continue; if (sites.filter(o => o.kind === 'crossing').length >= 4) break; sites.push({ kind: 'crossing', x, y, c: r.c, score: +r.score.toFixed(2), what: r.capital ? 'the great river crossing' : 'river crossing' }); }
for (const c of m.falls) { const [x, y] = xy(c); sites.push({ kind: 'falls', x, y, c, what: 'waterfall' }); }
fs.writeFileSync('sites.json', JSON.stringify({ N, cell: MI, sites }, null, 1));
fs.writeFileSync('map.json', JSON.stringify({ seed: 3, N, cell: MI, elev: [...m.elev], moist: [...m.moist], B: m.B, river: [...m.river], flow: [...m.flow], og: [...m.og], down: [...m.down], lake: [...m.lake], falls: m.falls, crossings: m.crossings.slice(0, 12), harbors: m.harbors.slice(0, 12), check: M.check(m) }));
const by = {}; for (const s of sites) by[s.kind] = (by[s.kind] || 0) + 1; console.log(by);
