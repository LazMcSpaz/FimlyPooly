// Variety report: what kinds of history a seed produced, and which of them grew into chains (stories).
//   node variety.js <seed> [--json]
// A chain = events joined by cause/answers links, 3 or more long. Its theme = the theme of the event that started it.
const fs = require('fs');
const seed = process.argv[2] || 3;
let L = JSON.parse(fs.readFileSync(`${__dirname}/out/log_${seed}.json`)); L = Array.isArray(L) ? L : (L.log || L.events);
const THEMES = [
  ['feud & violence', /kill|attack|raid|siege|capture|plunder|cattleRaid|showOfStrength|usurp|war|peace|alliance|blood|duel|hostage|drivenOut|palaceBlow|retainers/],
  ['crime & secrets', /theft|Theft|stolen|forg|blackmail|blame|hush|buried|secret|guildCrime|guildHunt|caught|truthFound|spreadWord|rumour|affairKnown|object(Taken|Stolen|RaidFailed)/],
  ['companies & guilds', /guild|joinedGuild/],
  ['power & office', /seat|heir|urgeSeat|defect|withdrew|tax|order|exiled|appeal|ascended|proxy/],
  ['trade & wealth', /market|patronage|craftPatron|followedVenture|trade|venture|grain|claim|holdPaid|holdBurn|debt|credit|patronage|withhold|guards|boughtOff|buyOff|objectNotSold|placeNotSold/],
  ['craft & great works', /masterwork|buildHall|walls|wallsBuilt|work(?!ing)|bridge|built|craft|invent|apprentic|mastered|masterQuarrel|commission|work(Begun|Patron|Stalled|Collapsed)|greatWork|mournersBlamed/],
  ['new ways & change', /newWay|newCrop|change|reform|law/],
  ['culture & custom', /festival|song|memorial|harvestRite|customsQuarrel|custom/],
  ['travel & fortune', /wentAway|cameBack|diedAbroad|familyLeft|settlersCame|estateSold|fame/],
  ['friendship & honour', /favourRepaid|stoodBy|friendship|friendsFor/],
  ['discovery & exploration', /discover|explor|found(?!ed)|foundLost|search|expedition|newLand|routeOpened|findClaimed|settlersLeft|colony|pilgrimsCame|map|ruin|wreck/],
  ['faith & prophecy', /faithDeep|faithLost|shrine|pilgrim|feast|bounds|appeas|joinedOrder|prophet|vision|Preached|sect|convert|heres|schism|rite|faith|dismissedByFaith/],
  ['plague & disaster', /plague|sick|Sick|cure|healer|orphans|flood|drowned|Fire|fire|rebuilt|familiesMoved|leaderBlamedFor|quake|Storm|AtSea|roadsClosed|Harvest|famine|ration|calamity/],
  ['beasts & the wild', /beast|legend|greatHunt|zone|swallow|risen|rise\b/],
  ['magic', /working|Working|mage|magic|spell|curse/i],
  ['mystery', /omen|mystery|Mystery|vanish|strange|foundAlive|foundDead/],
  ['learning', /school|teach|student|learn|scholar/],
  ['love & family', /marry|elope|match|affair|bond|lover|child|died|metAtFeast|estateDivided|siblings|secretLove|loveForbidden|vowedAlone|lateLetter/],
  ['kindness', /help|forgiv|heal|shelter|apolog|rewarded|released|rescue/],
  ['places & settling', /strangers|place|settl|migration|founded|abandon|arrive|dispersed|absorbed|travel/],
];
const LIFE = {}; for (const d of require('./lives_data.js').list) LIFE[d.key] = d.theme;
const themeOf = e => { if (e.life && LIFE[e.life]) return LIFE[e.life]; if (e.verb === 'incident') return e.wrongKind ? 'feud & violence' : 'other';
  for (const [n, re] of THEMES) if (re.test(e.verb)) return n; return 'other'; };
const byId = new Map(L.map(e => [e.id, e]));
// union-find over cause/answers
const par = new Map(); const find = x => { while (par.get(x) !== x) { par.set(x, par.get(par.get(x))); x = par.get(x); } return x; };
for (const e of L) par.set(e.id, e.id);
const join = (a, b) => { if (byId.has(a) && byId.has(b)) par.set(find(a), find(b)); };
for (const e of L) { if (e.cause != null) join(e.id, e.cause); if (e.answers != null) join(e.id, typeof e.answers === 'object' ? e.answers.id : e.answers); if (e.about != null) join(e.id, e.about); }
const groups = new Map(); for (const e of L) { const r = find(e.id); if (!groups.has(r)) groups.set(r, []); groups.get(r).push(e); }
const chains = [...groups.values()].filter(g => g.length >= 3).map(g => g.sort((a, b) => a.id - b.id));
const count = (arr, f) => arr.reduce((m, x) => (m[f(x)] = (m[f(x)] || 0) + 1, m), {});
const big = L.filter(e => (e.size || 0) >= 3);
const report = {
  seed, events: L.length, linked: L.filter(e => e.cause != null || e.answers != null).length,
  themesAll: count(L, themeOf), themesBig: count(big, themeOf), bigCount: big.length,
  chains: chains.length, chainThemes: count(chains, c => themeOf(c[0])),
  chainMix: count(chains, c => new Set(c.map(themeOf)).size > 1 ? 'mixed' : 'single theme'),
  longest: chains.sort((a, b) => b.length - a.length).slice(0, 5).map(c => `${c.length}: ${c.slice(0, 6).map(e => e.verb).join(' > ')}`),
};
// every cause link: what kind of event caused it, and was that cause a wrong done to someone?
const links = L.filter(e => e.cause != null && byId.has(e.cause)).map(e => byId.get(e.cause));
const wrong = c => !!(c.harm || c.harmFaction || c.wrongKind || /kill|attack|raid|theft|stolen|placeTaken|insult|withhold|capture|plunder|usurp|forg|blame|blackmail|claimRefused/.test(c.verb));
report.linkCauses = count(links, themeOf); report.grievanceShare = links.length ? links.filter(wrong).length / links.length : 0;
// depth: the longest run of cause -> consequence -> consequence in each tree of linked events
const kids = new Map(); for (const e of L) if (e.cause != null && byId.has(e.cause)) { if (!kids.has(e.cause)) kids.set(e.cause, []); kids.get(e.cause).push(e.id); }
const memo = new Map(); const depth = id => { if (memo.has(id)) return memo.get(id); memo.set(id, 1); let d = 1; for (const k of kids.get(id) || []) d = Math.max(d, 1 + depth(k));
  memo.set(id, d); return d; };
const roots = L.filter(e => (e.cause == null || !byId.has(e.cause)) && kids.has(e.id));
const depths = roots.map(r => depth(r.id));
// a story where more than one person acts along its deepest path
const actorsOn = id => { let best = [id]; for (const k of kids.get(id) || []) { const p = [id, ...actorsOnPath(k)]; if (p.length > best.length) best = p; } return best; };
const pathMemo = new Map(); const actorsOnPath = id => { if (pathMemo.has(id)) return pathMemo.get(id); pathMemo.set(id, [id]); let best = [id];
  for (const k of kids.get(id) || []) { const p = [id, ...actorsOnPath(k)]; if (p.length > best.length) best = p; } pathMemo.set(id, best); return best; };
const multi = roots.filter(r => { const path = actorsOnPath(r.id); if (path.length < 3) return false; const ppl = new Set(path.map(i => byId.get(i).actor).filter(Boolean)); return ppl.size >= 2; });
report.multi3 = multi.length; report.multi4 = roots.filter(r => { const path = actorsOnPath(r.id);
  return path.length >= 4 && new Set(path.map(i => byId.get(i).actor).filter(Boolean)).size >= 2; }).length;
report.deep3 = depths.filter(d => d >= 3).length; report.deep4 = depths.filter(d => d >= 4).length; report.deep5 = depths.filter(d => d >= 5).length;
report.goalKinds = new Set(L.filter(e => e.life).map(e => e.life)).size;
const top = o => { const t = Object.values(o).reduce((a, b) => a + b, 0) || 1; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${Math.round(100 * v / t)}%`).join(', '); };
if (process.argv.includes('--other')) console.log('OTHER verbs:', JSON.stringify(count(L.filter(e => themeOf(e) === 'other'), e => e.verb)));
if (process.argv.includes('--json')) console.log(JSON.stringify(report));
else {
  console.log(`seed ${seed}: ${report.events} events, ${report.linked} with a cause`);
  console.log(`story-sized events (${report.bigCount}): ${top(report.themesBig)}`);
  console.log(`chains of 3+ (${report.chains}), by what started them: ${top(report.chainThemes)}`);
  console.log(`chains crossing themes: ${top(report.chainMix)}`);
  console.log(`what causes things (${links.length} links): ${top(report.linkCauses)}`);
  console.log(`stories by depth: ${report.deep3} of 3+ steps, ${report.deep4} of 4+, ${report.deep5} of 5+; with 2+ people acting: ${report.multi3} of 3+, ${report.multi4} of 4+; personal goal kinds started: ${report.goalKinds}`);
  console.log(`links caused by a wrong done to someone: ${Math.round(report.grievanceShare * 100)}%`);
  const share = Math.max(...Object.values(report.chainThemes)) / (report.chains || 1);
  const nCause = Object.keys(report.linkCauses).filter(k => k !== 'other').length;
  console.log(`TARGET under 50% of links from wrongs, 8+ kinds of cause, 80+ chains: ${Math.round(report.grievanceShare * 100)}%, ${nCause} kinds, ${report.chains} chains -> ${report.grievanceShare < .5 && nCause >= 8 && report.chains >= 80 ? 'MET' : 'not met'}`);
  console.log('longest:\n  ' + report.longest.join('\n  '));
}
