/* made_sample.js: puts together things and places from real events of finished worlds, to read and judge. Changes no world.
   node harness/made_sample.js <count> <dice seed> [world ...]   (reads peoplesim/out/state_N.json and log_N.json) */
const path = require('path'), fs = require('fs'), out = path.join(__dirname, '../peoplesim/out');
const { make } = require('../peoplesim/made.js'), { NEEDS } = require('../peoplesim/made_data.js');
const [count, seed, ...worlds] = process.argv.slice(2).map(Number), read = f => JSON.parse(fs.readFileSync(path.join(out, f), 'utf8'));
let a = seed >>> 0; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7),
  t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const any = l => l[Math.floor(r() * l.length)], byKey = (l, k) => Object.fromEntries(l.map(o => [o[k], o])), W = (worlds.length ? worlds : [1, 2, 3, 4, 5, 6, 7,
  8]).map(n => { const S = read(`state_${n}.json`);
  return { n, S: { persons: byKey(S.persons, 'id'), places: byKey(S.places, 'name') }, F: read(`log_${n}.json`) }; }), seen = {}, made = [];
const full = p => p.full || p.name;
for (let tries = 0; made.length < count && tries < count * 60; tries++) {
  const w = any(W), { S } = w, P = S.persons, verb = any(Object.keys(NEEDS)), f = any(w.F.filter(e => e.verb === verb && e.place && S.places[e.place])); if (!f) continue;
  const at = y => p => p.place === f.place && p.born < y - 16 && (!p.died || p.died > y), here = Object.values(P).filter(at(f.y)); if (here.length < 3) continue;
  const victim = P[f.target] || P[f.actor], lost = /died|drowned|lostAtSea|kill/i.test(verb) ? (/^kill/.test(verb) ? P[f.target] : P[f.actor]) : null;
  const pair = [f.actor, f.target], kin = /Affair/.test(verb) ? here.filter(p => pair.includes(p.spouse) && !pair.includes(p.id)) : /theft|Venture|exiled/.test(verb)
    ? here.filter(p => p.id === f.actor)
    : lost ? here.filter(p => p.id !== lost.id && (p.parents.includes(lost.id) || p.children.includes(lost.id) || p.spouse === lost.id)) : here; if (!kin.length) continue;
  const who = any(kin), maker = any(here.filter(p => p.id !== who.id)), foe = f.fac && f.fac !== who.faction ? f.fac : f.tfac && f.tfac !== who.faction ? f.tfac : null;
  const names = P[f.actor] && f.actor !== who.id ? full(P[f.actor]) : null;
  /* a life: an elder of the family near the end of theirs, or somebody of another house */
  const up = (i, n) => (P[i] && n ? P[i].parents.flatMap(q => [q, ...up(q, n - 1)]) : []), old = up(who.id, 2).map(i => P[i]).filter(Boolean);
  const elder = old.find(p => p.died && p.died >= f.y && p.died - f.y < 8), ghost = old.find(p => p.died && p.died < f.y && p.id !== (lost || {}).id),
    other = here.filter(p => p.id !== who.id && p.id !== maker.id && p.house !== who.house);
  const roll = r(), [e, how] = roll < .15 && elder ? [elder, 'dying'] : roll < .25 && ghost ? [ghost, 'called'] : roll > .87 && other.length ? [any(other), 'killed'] : [null, null];
  const near = e && who.parents.includes(e.id), tie = !e ? '' : how === 'killed' ? `of ${e.faction}` : `${who.name}'s ${near ? '' : 'grand'}${e.sex === 'F' ? 'mother' : 'father'}`;
  const m = make({ verb, who: full(who), place: f.place, coast: !!S.places[f.place].coast, foe: /^kill|theft/.test(verb) && names ? names : foe
    ? `the people of ${foe}`.replace('of the the', 'of the') : 'outlaws',
    dead: lost ? full(lost) : null, sick: f.what && /sick|flux|fever/.test(f.what) ? f.what : 'the flux', far: any(Object.keys(S.places).filter(n => n !== f.place)),
      maker: { name: full(maker), people: maker.people },
    skill: r(), essence: e ? { name: full(e), people: e.people, vals: e.vals, temper: e.temper, tie, how, years: how === 'called' ? f.y - e.died : 0, willing: how === 'dying'
      || (how === 'called' && r() < .5) } : null }, r, seen);
  if (m) made.push({ ...m, w: w.n, f, who: full(who), maker: full(maker) });
}
for (const [i, m] of made.entries()) console.log(`${i + 1}. ${m.name} [strength ${m.size}, worth ${m.worth}, ${m.tier}]\n   Why: ${m.f.say
  || m.f.verb} (world ${m.w}, ${m.f.y}). Made for ${m.who} by ${m.maker}.\n   `
  + [m.says.does, `Cost: ${m.says.cost}`, m.says.wrong && `Went wrong: ${m.says.wrong}`, m.says.who && `Who is in it: ${m.says.who}`, m.says.worth].filter(Boolean).join('\n   '));
const n = k => Object.entries(made.reduce((c, m) => ({ ...c, [m[k]]: (c[m[k]] || 0) + 1 }), {})).map(x => x.join(' ')).join(', ');
console.log(`\nquality: ${n('quality')}\nform: ${n('form')}\ntier: ${n('tier')}\nstrength: ${n('size')}`);
