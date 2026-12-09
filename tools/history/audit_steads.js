// Audit of small places across islands: variety, placement, ties to stories. usage: node audit_steads.js 1 2 3 ...
const fs = require('fs'), M = JSON.parse(fs.readFileSync(__dirname + '/canon/island.json')), N = M.N, MI = M.cell;
const X = c => c % N, Y = c => (c / N) | 0, mi = (a, b) => Math.hypot(X(a) - X(b), Y(a) - Y(b)) * MI;
const nbr = c => [c - 1, c + 1, c - N, c + N, c - N - 1, c - N + 1, c + N - 1, c + N + 1];
const SUP = require('/home/claude/fimlypooly/tools/history/support.js');
const ALL26 = ['farmstead', 'mill', 'pasture', 'woodcut', 'orchard', 'landing', 'ferry', 'saltworks', 'waystation', 'toll', 'market', 'shrine', 'hermit', 'sickhouse', 'secthouse', 'tower', 'watch', 'wardens', 'hunters', 'smugglers', 'outlaws', 'holdfast', 'refugees', 'mine', 'yard', 'manor'];
const seeds = process.argv.slice(2).map(Number), issues = {}, flag = (k, s) => { (issues[k] = issues[k] || []).push(s); };
const kindsAll = {}, perIsland = [];
for (const s of seeds) { const o = JSON.parse(fs.readFileSync(`/tmp/h${s}.json`)); const towns = o.places.filter(p => p.detail), st = o.steads;
  const onRoad = new Map(); for (const r of o.roads || []) for (const c of r.path) onRoad.set(c, (onRoad.get(c) || 0) + 1);
  const terr = c => { let best = null, d = 1e9; for (const t of towns) { const x = mi(c, t.cell); if (x < d) { d = x; best = t; } } return best; };
  const kinds = {}; for (const x of st) { kinds[x.kind] = (kinds[x.kind] || 0) + 1; kindsAll[x.kind] = (kindsAll[x.kind] || 0) + 1; }
  perIsland.push({ s, n: st.length, kinds: Object.keys(kinds).length, top: Object.entries(kinds).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${Math.round(100 * v / st.length)}%`).join(', ') });
  // variety within a town
  for (const t of towns) { const ks = st.filter(x => x.nearTown === t.name).map(x => x.kind); if (ks.length >= 3 && new Set(ks).size === 1) flag('a town whose small places are all one kind', `${s}:${t.name} (${ks[0]} x${ks.length})`); }
  const words = {}; for (const x of st) { const w = x.name.split(' ')[0]; words[w] = (words[w] || 0) + 1; } for (const [w, n] of Object.entries(words)) if (n >= 4) flag('a name word used 4+ times on one island', `${s}:"${w}" x${n}`);
  // placement
  for (const x of st) { const t = towns.find(p => p.name === x.nearTown), d = mi(x.cell, t.cell), B = M.B[x.cell], road = onRoad.has(x.cell), coast = nbr(x.cell).some(c => ['sea', 'shallows'].includes(M.B[c])), river = !!M.river[x.cell];
    const tag = `${s}:${x.name} (${x.kind}, ${d.toFixed(1)} mi from ${t.name}, ${B}${road ? ', road' : ''}${river ? ', river' : ''}${coast ? ', coast' : ''})`;
    if (d > 7.5 && !x.bound) flag('far from its town (over 7.5 miles)', tag);
    if (x.kind === 'waystation' && (!road || d < 2.5)) flag('waystation not on a road between towns', tag);
    if (['ferry', 'toll'].includes(x.kind) && !(road && river)) flag('ferry/toll not where a road crosses a river', tag);
    if (x.kind === 'market' && (onRoad.get(x.cell) || 0) < 2) flag('market not at a crossroads', tag);
    if (x.kind === 'mill' && !river) flag('mill not on a river', tag);
    if (['landing', 'smugglers', 'saltworks'].includes(x.kind) && !coast) flag('landing/cove/salt works not on the coast', tag);
    if (x.kind === 'smugglers' && (d < 3 || towns.some(p => mi(x.cell, p.cell) < 3))) flag('smugglers\' cove in plain sight of a town', tag);
    if (x.kind === 'outlaws' && (road || d < 2.5)) flag('outlaw camp on a road or close to town', tag);
    if (x.kind === 'watch') { const other = towns.filter(p => p.faction !== t.faction).sort((a, b) => mi(a.cell, x.cell) - mi(b.cell, x.cell))[0]; if (!other || mi(other.cell, x.cell) > 25) flag('watch post far from any border', `${tag}; nearest other people's town ${other ? mi(other.cell, x.cell).toFixed(0) + ' mi' : 'none'}`); }
    if (x.kind === 'hunters' && !(o.sites || []).some(y => /lair|den/.test((y.type || '') + (y.kind || '')) && mi(y.cell, x.cell) < 10) && B !== 'forest') flag('hunters\' lodge with no wild country or lair near', tag);
    if (x.kind === 'mine' && !['mountain', 'rocky', 'hills'].includes(B)) flag('mine on flat land', tag);
    if (['farmstead', 'orchard', 'manor'].includes(x.kind) && ['bog', 'marsh', 'mountain', 'rocky'].includes(B)) flag('farm land on bog/rock', tag);
    if (x.kind === 'manor' && d > 6) flag('manor far from its town', tag);
    if (x.bound) { const m = st.find(y => y.name === x.owner); if (m && mi(m.cell, x.cell) > 5) flag('bound place far from its manor', `${tag} owner ${m.name} ${mi(m.cell, x.cell).toFixed(1)} mi`); }
    if (M.og && M.og[x.cell]) flag('inside the Overgrowth', tag);
    const nearest = terr(x.cell); if (nearest.name !== t.name && mi(x.cell, nearest.cell) + 1 < d) flag('closer to another town than its own', `${tag}; ${nearest.name} at ${mi(x.cell, nearest.cell).toFixed(1)} mi`);
    for (const p of towns) if (p !== t && p.faction !== t.faction && mi(x.cell, p.cell) < 3) flag('in the shadow of a rival people\'s town', `${tag}; ${p.name} (${p.faction}) at ${mi(x.cell, p.cell).toFixed(1)} mi`); }
  // story ties: run the points script's support choices again
  const W = o, used = new Set(); let stories = 0, withSup = 0, generic = 0; const load = {}, mism = [];
  const SS = JSON.parse(require('child_process').execSync(`node /home/claude/fimlypooly/tools/history/story_seeds.js ${s} /tmp/h${s}.json --json /tmp/ss_${s}.json >/dev/null; cat /tmp/ss_${s}.json`));
  for (const x of (SS.storyList || [])) { stories++; for (const sp of x.support || []) { withSup++; load[sp.stead] = (load[sp.stead] || 0) + 1; if (sp.part === 'witness' && /hears what passes/.test(sp.line) && !/kill|truth|secret/.test(x.kinds.join(' '))) generic++; } }
  for (const [n, c] of Object.entries(load)) if (c >= 3) flag('one small place carries 3+ stories', `${s}:${n} x${c}`);
  perIsland[perIsland.length - 1].sup = `${withSup} supports in ${stories} stories, ${generic} plain-witness fallbacks`;
}
console.log('VARIETY'); for (const r of perIsland) console.log(`  island ${r.s}: ${r.n} places, ${r.kinds} kinds; most common ${r.top}; ${r.sup || ''}`);
console.log('  kinds across all islands:', ALL26.map(k => `${k} ${kindsAll[k] || 0}`).join(', '));
console.log('  never appear:', ALL26.filter(k => !kindsAll[k]).join(', ') || 'none');
for (const [k, v] of Object.entries(issues)) { console.log(`\n${k}: ${v.length}`); for (const x of v.slice(0, 6)) console.log('   ' + x); }
