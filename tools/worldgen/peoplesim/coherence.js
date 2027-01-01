// Coherence checks on a generated history: things that should never happen.
//   node coherence.js <seed> [--list]
const fs = require('fs'); const seed = process.argv[2] || 3, list = process.argv.includes('--list');
let L = JSON.parse(fs.readFileSync(`${__dirname}/out/log_${seed}.json`)); L = Array.isArray(L) ? L : L.log;
const S = JSON.parse(fs.readFileSync(`${__dirname}/out/state_${seed}.json`)); const P = Array.isArray(S.persons) ? Object.fromEntries(S.persons.map(p => [p.id, p])) : S.persons;
const T = fs.readFileSync(`${__dirname}/out/timeline_${seed}.md`, 'utf8').split('\n');
const POSTHUMOUS = /CutShort$|believedCame|believedNever|delveLeft|delveWrong|delveUnfinished|delveSwallowed|delveFlooded|delveCollapsed|relicMade|workingSpread|workingForbidden|marketFounded|festivalChampion|died|Died|memorial|song|lateLetter|vanished|expeditionLost|diedAbroad|granaryOpened|settlersCame|newWay|routeOpened|pilgrimsCame|Grave|Found$|healerPathSwore|raiseOrphans|poetWrote|poetSpread|poetBanned|poetForgot|orchardGrown|orchardBurned|colony|sect(Spread|Faded)/;
// people who are gone from the state file: take their death year from the log
for (const e of L) if ((e.verb === 'died' || /^died|Died|drowned|lostAtSea|killOpen|killHidden/.test(e.verb))) { const id = /kill/.test(e.verb) ? e.target : e.actor;
  if (id && !P[id]) P[id] = { full: id, died: e.y, born: -999 }; }
const out = {};
const hit = (k, e) => { (out[k] = out[k] || []).push(e); };
// a town is never held by a house that is gone (a scattered host once kept its towns)
{ const gone = new Set((S.factions || []).filter(f => f.gone).map(f => f.name));
  for (const pl of S.places || []) if (pl.holder && gone.has(pl.holder)) hit('town held by a gone house', `${pl.name} by ${pl.holder}`); }
// the record is in year order (helpers.js recent() relies on it)
{ let top = -Infinity; for (const e of L) { if (e.y < top) hit('facts out of year order', `${e.y} ${e.verb} after ${top}`); top = Math.max(top, e.y); } }
for (const e of L) {
  const a = P[e.actor];
  if (a && a.died != null && e.y > a.died && !POSTHUMOUS.test(e.verb)) hit('acts after death', `${e.y} ${e.verb} ${a.full} (d.${a.died})`);
  if (a && e.y - a.born < 10 && !/born|orphans|diedOfSickness|died|drowned|lostAtSea|seat|tradeGrain|claim|hold|ration|withhold|help|peace|alliance|tribute|beastHunt|greatHunt|muster|beastFed|released|relicMade|grainOnCredit|placeAbandoned|placeNotSold|debtPaid|guardsHired|protectionRefused|withdrew|forgiven|famineEnd|lawsAgainst|drivenOut|raidFail|captureFail|guardsDismissed|menaceHunted|menaceEscaped|roadsClosed|debtDefault|bonded|stoodBy/.test(e.verb)) hit('acts as a small child', `${e.y} ${e.verb} ${a.full} (b.${a.born})`);
  if ((e.verb === 'marry' || e.verb === 'elope') && a && P[e.target] && a.died != null && a.died < e.y) hit('dead marry', `${e.y} ${a.full}`);
}
// no match and no love affair between close kin, up to first cousins (helpers.js kin)
{ const up = (i, n) => (P[i] && n ? (P[i].parents || []).flatMap(q => [q, ...up(q, n - 1)]) : []);
  for (const e of L) if (/^(marry|elope|secretAffairBegan|secretLove)$/.test(e.verb) && e.target) { const A = new Set([e.actor, ...up(e.actor, 2)]);
    if ([e.target, ...up(e.target, 2)].some(i => A.has(i))) hit('close kin together', `${e.y} ${e.verb} ${e.actor} ${e.target}`); } }
// unique things twice
const twice = (verb, key) => { const seen = {}; for (const e of L) if (e.verb === verb) { const k = key(e); if (seen[k]) hit(`${verb} twice`, `${seen[k]} and ${e.y}: ${k}`); else seen[k] = e.y; } };
twice('foundLost', e => e.what); twice('workingFound', e => e.what); twice('lawMade', e => (e.fac || '') + ': ' + e.law); twice('sectFounded', e => e.actor);
  twice('greatWorkDone', e => e.actor + e.what);
// two spouses at once: a person marries while their earlier spouse is alive and not released
const spouse = {};
for (const e of L) { if (/^(secretAffairLeft|leaveMarriage(Elders|Kin|Price|Love|Night|Street)Ok)$/.test(e.verb)) { for (const x of [e.actor, e.target]) if (x && spouse[x]) { const y = spouse[x];
  if (spouse[y] === x) delete spouse[y]; delete spouse[x]; } continue;
  } /* a marriage that ended in life, not death (lives_data.js) */ if (e.verb === 'marry' || e.verb === 'elope' || /^winBackSpouse\w+Ok$/.test(e.verb) || (/Wed$/.test(e.verb)
    && e.verb !== 'winBackSpouseWed')) { for (const [x, y] of [[e.actor,
  e.target]]) { if (!x || !y) continue; const prev = spouse[x];
  if (prev && prev !== y && P[prev] && (P[prev].died == null || P[prev].died > e.y)) hit('married twice', `${e.y} ${P[x] && P[x].full} (to ${P[prev].full}, alive)`); spouse[x] = y;
  spouse[y] = x; } } }
// someone said to have left a place keeps acting there within ten years
const LEFT = /(payDebtFled|clearNameLeft|secretAffairLeft|leaveMarriageNightOk|rebuildHomeMoved)$/;
for (const e of L) if (LEFT.test(e.verb)) { const later = L.find(x => x.actor === e.actor && x.y > e.y && x.y <= e.y + 10 && x.place === e.place
  && !L.some(b => /^winBackSpouse\w+Ok$/.test(b.verb) && b.target === e.actor && b.y >= e.y && b.y <= x.y) /* they came back */
  && !/died|Died|caughtOnRoad/.test(x.verb)); /* caught on the road there is not living there */
  if (later) hit('left but stayed', `${e.y} ${e.verb} then ${later.y} ${later.verb} at ${e.place}`); }
// an affair 'both married' when a spouse is already dead
for (const e of L) if (e.verb === 'secretAffairBegan') for (const id of [e.actor, e.target]) { const p = P[id]; const sp = p && p.spouse && P[p.spouse];
  if (sp && sp.died != null && sp.died < e.y) hit('widow in affair', `${e.y} ${p.full}`); }
// found alive, then found dead in the same disappearance; marriages between kin
for (const e of L) if (/^(findKinFound|foundAlive)$/.test(e.verb)) { const id = e.verb === 'foundAlive' ? e.target : e.target;
  const later = L.find(x => x.y > e.y && x.verb === 'foundDead' && x.target === id && !L.some(v => v.verb === 'vanished' && v.actor === id && v.y > e.y && v.y <= x.y));
  if (later) hit('found alive then dead', `${e.y} ${e.verb} -> ${later.y} foundDead ${id}`); }
for (const e of L) if ((e.verb === 'marry' || e.verb === 'elope') && P[e.actor] && P[e.target] && P[e.actor].parents && P[e.target].parents
  && P[e.actor].parents.some(q => P[e.target].parents.includes(q))) hit('kin married', `${e.y} ${P[e.actor].full} & ${P[e.target].full}`);
// text problems
for (const [i, t] of T.entries()) { if (/undefined|\bnull\b|\bNaN\b|\{[atopwA]\}|'s an? |\bThe an? |\)'s|\bthe the\b|(?<![\p{L}ʻ])a an\b|(?<![\p{L}ʻ'’-])a [aeiou]/u.test(t))   /* names may end in ʻa or ḍa: letters, not the word 'a' */ hit('broken text', `line ${i + 1}: ${t.slice(0, 140)}`); if (/^- (spring|summer|autumn|winter): [a-z]/.test(t)) hit('lowercase start', `line ${i + 1}: ${t.slice(0, 100)}`); }
const n = Object.values(out).reduce((s, a) => s + a.length, 0);
console.log(`seed ${seed}: ${n} problems` + (n ? ': ' + Object.entries(out).map(([k, v]) => `${k} ${v.length}`).join(', ') : ''));
if (list) for (const [k, v] of Object.entries(out)) console.log(`\n${k}:\n  ` + v.slice(0, 12).join('\n  '));
