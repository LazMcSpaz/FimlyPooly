/* made_check.js: does every magical thing keep to the rules that its own description states? Reads a finished world; changes nothing.
   node harness/made_check.js 3        exits 1 if any breaks its rules
   Written after two gradings failed on this: a bowl that starved its keepers, and then one who kept it for twenty years. Add a rule here for each new promise made in made_data.js. */
const path = require('path'), out = path.join(__dirname, '../peoplesim/out'), n = process.argv[2];
const F = require(path.join(out, `log_${n}.json`)), S = require(path.join(out, `state_${n}.json`)), bad = [], END = F[F.length - 1].y, P = Object.fromEntries(S.persons.map(p => [p.id, p]));
const by = {}; for (const f of F) if (f.life === 'getMade' && f.thing) (by[f.thing] = by[f.thing] || []).push(f);
for (const o of S.made.concat(S.madeGone || [])) { const G = by[o.name] || [], is = v => G.filter(f => f.verb === v), stop = o.gone || o.sealed || END, say = why => bad.push(`${o.name}: ${why}`);
  if (o.cost === 'hunger' && o.heavy === 2) (o.keepers || []).forEach(([id, y], i, l) => { const dead = (P[id] || {}).died, to = Math.min(l[i + 1] ? l[i + 1][1] : stop, dead || stop); if (!P[id]) return; /* long dead: no longer in the state */ if (to - y > 6) say(`${(P[id] || {}).name} kept it ${to - y} years and did not starve`); });
  const worked = is('getMadeWorked'), paid = is('getMadePaid');
  if (/^(blows|passes)$/.test(o.cost) && o.heavy > 0) for (const f of worked) if (f.y < stop && !paid.some(p => p.y === f.y) && !is('getMadeBroken').some(p => p.y === f.y)) say(`worked in ${f.y} and nobody paid`);
  if (/^(barren|dry)$/.test(o.cost) && o.heavy === 2 && o.quality === 'feeds') for (const f of worked) if (!paid.some(p => p.y === f.y) && !is('getMadeBroken').some(p => p.y === f.y)) say(`fed its town in ${f.y} and no other went short`);
  for (const f of G) if (o.gone && f.y > o.gone && !/Left|GaveUp|Else/.test(f.verb)) say(`${f.verb} in ${f.y}, after it was gone in ${o.gone}`);
  for (const f of is('getMadeBroken')) if (f.from && f.snap && f.snap.actor && f.snap.target && f.snap.actor.faction === f.snap.target.faction) say('broken by one of its own side'); }
console.log(`${S.made.length + (S.madeGone || []).length} made things, ${bad.length} breaking their own rules`); bad.slice(0, 20).forEach(b => console.log('  ' + b)); process.exit(bad.length ? 1 : 0);
