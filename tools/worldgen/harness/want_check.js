/* want_check.js: contradictions a reader would catch, looked for in every want of a world (docs/grading/stories.md, the gate).
   node harness/want_check.js peoplesim/out/log_3.json   exits 1 if it finds any */
const F = require(require('path').resolve(process.argv[2])), bad = [], roots = new Map();
for (const f of F) if (f.wantOf) (roots.get(f.wantOf) || roots.set(f.wantOf, []).get(f.wantOf)).push(f);
const say = (f, why) => bad.push(`${f.y} ${f.tells || f.verb} (${f.id}): ${why}`);
for (const [, G] of roots) {
  const turned = new Set(), rubble = new Set(), first = G[0], dead = new Map();
  if (first.because != null && first.y - F[first.because].y > 40) say(first, 'its cause is more than 40 years older');
  for (const f of G) { const v = f.tells || f.verb;
    if (v === 'leaveMarriageKinNo') turned.add(f.actor + f.other);
    if (v === 'leaveMarriageNightOk' && turned.has(f.actor + f.other)) say(f, 'sheltered by the one who sent them back');
    if (v === 'buildFell') rubble.add(f.actor);
    if (v === 'buildCheapOk' && rubble.has(f.actor)) say(f, 'the same fatal shortcut again');
    if (/^build(Hands)/.test(v) && !f.helped && G.some(g => g.want === f.want && g.id < f.id && (g.tells || g.verb) === 'buildTownOk')) say(f, 'alone, with half the town helping');
    if (f.lack === 'Kin' && G.some(g => g.want === f.want && /KinOk/.test(g.verb))) say(f, 'no family, then family');
    if (dead.has(f.actor) && !/CutShort|Came/.test(v)) say(f, 'acts after dying');
    if (f.fatal) dead.set(f.actor, f.y); if (/TooLate$/.test(v)) dead.set(f.target, f.y);
    if (!f.quiet && f.say == null) say(f, 'has no sentence');
    if (f.say && /undefined|null|NaN|\bthem them\b|(^| )\?('s| [a-zA-Z])/.test(f.say)) say(f, 'broken sentence: ' + f.say); } }
const END = F[F.length - 1].y, OVER = /(GaveUp|Close|Chose|Broken|Sealed|Voice|Wish|Known|Found|Called|Opened|Over|Stolen|objectTaken|Sold|Life|Turned|Price|Dead|Guarded|BeastDied|Worn|CutShort|SetAside|Worked|Truth|Home|Left|Widowed|Paid|Seized|Forgotten|Won|Alone|Out|Safe|Else|Left|Late|Wed|Taken|Grown|Hanged|Lost|Moved|Stands|Fell|TooLate|Came|Never)$/;
const ids = new Map(); for (const f of F) if (f.want) (ids.get(f.want) || ids.set(f.want, []).get(f.want)).push(f);
for (const [, G] of ids) { const z = G[G.length - 1], v = z.tells || z.verb; /* every want ends, or is still open when the history stops */
  const steps = /^build|^believed(Market|Fast|Leader|Family|Sect)/.test(v); if (!roots.get(z.wantOf).some(g => g.id > z.id) /* an heir took it up */ && !OVER.test(v) && (!z.ok || steps) && !z.fatal && END - z.y > (v.startsWith('believed') ? 24 : 6)) say(z, 'stops without an ending'); }
console.log(`${roots.size} wants, ${bad.length} contradictions`); bad.slice(0, 20).forEach(b => console.log('  ' + b)); process.exit(bad.length ? 1 : 0);
