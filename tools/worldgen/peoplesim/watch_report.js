// Watcher report: is the quest supply as varied as the history it comes from?
//   node watch_report.js <seed> [--json]
// 1. recent history: what the last 15 years were about, by theme (same themes as variety.js)
// 2. hooks: what the story-seed reader (tools/history/story_seeds.js) can turn into quests, by theme
//    (mirrors its sources, minus ancient sites, which need the game world)
// 3. loose threads: goals still open at the end that no reader uses
// 4. the watchers' own nudges (W.watch, W.watchC)
const fs = require('fs');
const seed = process.argv[2] || 3;
let LOG = JSON.parse(fs.readFileSync(`${__dirname}/out/log_${seed}.json`)); LOG = Array.isArray(LOG) ? LOG : (LOG.log || LOG.events);
const S = JSON.parse(fs.readFileSync(`${__dirname}/out/state_${seed}.json`));
const NOW = S.year, P = Object.fromEntries(S.persons.map(p => [p.id, p])), live = id => P[id] && !P[id].died ? P[id] : null;
const src = fs.readFileSync(__dirname + '/variety.js', 'utf8');
const THEMES = eval(src.slice(src.indexOf('const THEMES = ') + 15, src.indexOf('];', src.indexOf('const THEMES = ')) + 1));
const LIFE = {}; for (const d of require('./lives_data.js').list) LIFE[d.key] = d.theme;
const themeOfVerb = v => { for (const [n, re] of THEMES) if (re.test(v)) return n; return 'other'; };
const themeOf = e => e.life && LIFE[e.life] ? LIFE[e.life] : e.verb === 'incident' ? (e.wrongKind ? 'feud & violence' : 'other') : themeOfVerb(e.verb);
const tally = xs => { const c = {}; for (const x of xs) c[x] = (c[x] || 0) + 1; return c; };
const share = c => { const n = Object.values(c).reduce((a, b) => a + b, 0) || 1;
  return Object.fromEntries(Object.entries(c).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, Math.round(100 * v / n)])); };

// 1. recent history
const recent = LOG.filter(f => f.y > NOW - 15 && !f.quiet && f.verb !== 'born' && f.verb !== 'died');
const hist = tally(recent.map(themeOf).filter(t => t !== 'other'));

// 2. hooks, as story_seeds.js reads them (kind -> theme)
const KIND_THEME = { revenge: 'feud & violence', 'old grudge': 'feud & violence', 'hidden truth': 'crime & secrets', silence: 'crime & secrets', usurper: 'power & office',
  return: 'power & office', debt: 'trade & wealth', 'lost relic': 'discovery & exploration' };
const hooks = [];
const READ = { avenge: 'revenge', remove: 'revenge', truth: 'hidden truth', seat: 'usurper', hush: 'silence' };
const used = new Set();
for (const p of S.persons) if (!p.died) for (const g of p.goals || []) { const k = READ[g.type]; if (!k) continue;
  if ((g.type === 'avenge' || g.type === 'remove') && !live(g.target)) continue; /* the reader drops a revenge on the dead */ used.add(p.id + g.type); hooks.push({ kind: k, watcher: !!g.hold }); }
for (const f of LOG.filter(f => f.verb === 'killHidden' && live(f.actor) && !LOG.some(r => r.about === f.id && /reveal/.test(r.verb)))) hooks.push({ kind: 'hidden truth' });
for (const f of LOG.filter(f => f.verb === 'exiled' && live(f.target))) hooks.push({ kind: 'return' });
for (const l of S.loans || []) if (l.due <= NOW + 1) hooks.push({ kind: 'debt' });
for (const o of S.objects || []) if (o.lost || o.hidden || (o.holderFac && o.origin && o.holderFac !== o.origin)) hooks.push({ kind: 'lost relic' });
const FACS = S.factions.filter(f => !f.gone).map(f => f.name);
for (const w of (S.wrongs || []).filter(w => NOW - w.y >= 20 && ['death', 'land',
  'harm'].includes(w.kind) && FACS.includes(w.by) && FACS.includes(w.to) && w.size >= 2)) hooks.push({ kind: 'old grudge' });
// new-style hooks (added by the widened watchers/reader), if present in the state
for (const h of S.hooks || []) hooks.push({ kind: h.kind, theme: h.theme, watcher: !!h.watcher });
const hk = tally(hooks.map(h => h.theme || KIND_THEME[h.kind] || 'other'));

// 3. loose threads: open goals no reader uses
const loose = tally(S.persons.filter(p => !p.died).flatMap(p => (p.goals || []).filter(g => !READ[g.type] && !(S.hooks || []).some(h => h.who === p.id && h.goal === g.type)).map(g => g.type)));

const towns = S.places.filter(p => p.holder && !p.swallowed && S.persons.some(q => !q.died
  && q.place === p.name)).map(p => p.name) /* towns with no named people are left to the quest layer */, per = Object.fromEntries(towns.map(t => [t, 0]));
for (const p of S.persons) if (!p.died && per[p.place] != null) for (const g of p.goals || []) if (READ[g.type] && !((g.type === 'avenge' || g.type === 'remove') && !live(g.target))) per[p.place]++;
for (const h of S.hooks || []) if (per[h.place] != null) per[h.place]++;
const cover = { towns: towns.length, none: towns.filter(t => !per[t]).length, three: towns.filter(t => per[t] >= 3).length, avg: +(Object.values(per).reduce((a, b) => a + b, 0) / Math.max(1,
  towns.length)).toFixed(1) };
const res = { seed: +seed, year: NOW, cover, recentFacts: recent.length, historyThemes: Object.keys(hist).length, hookThemes: Object.keys(hk).length,
  hooks: hooks.length, history: share(hist), hookShare: share(hk), hookKinds: tally(hooks.map(h => h.kind)), loose, watch: tally((S.watch || []).map(w => w.kind)),
    watchC: tally((S.watchC || []).map(w => w.kind)) };
if (process.argv.includes('--json')) { console.log(JSON.stringify(res)); process.exit(0); }
const fmt = o => Object.entries(o).map(([k, v]) => `${k} ${v}`).join(', ');
console.log(`seed ${seed}: last 15 years ${recent.length} events across ${res.historyThemes} themes; ${hooks.length} hooks across ${res.hookThemes} themes`);
console.log(`  history %: ${fmt(res.history)}`);
console.log(`  hooks %:   ${fmt(res.hookShare)}`);
console.log(`  hook kinds: ${fmt(res.hookKinds)}`);
console.log(`  open goals nobody reads: ${fmt(loose) || 'none'}`);
console.log(`  per town: ${cover.avg} stories on average; ${cover.three} of ${cover.towns} towns have 3+, ${cover.none} have none`);
console.log(`  watcher nudges: ${fmt(res.watch) || 'none'} | supply: ${fmt(res.watchC) || 'none'}`);
