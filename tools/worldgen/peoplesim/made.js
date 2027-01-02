/* made.js: puts one magical thing or place together from the parts in made_data.js. Writes nothing to the world: it takes what is true and gives back a record.
   make(s, r): s is the situation { verb, who, whoPeople, place, coast, foe, dead, sick, far, maker: { name, people }, skill 0-1, essence: null | { name, people, vals, temper, tie, willing,
     how: 'dying' | 'called' | 'killed', years dead if called } },
   and, if it is settled already, quality and form; grand: a whole town or a life's work is behind it. r the caller's dice. The need picks the quality, the maker and the ground pick the form, the
      cost answers the quality. */
const D = require('./made_data.js'), { DUE } = require('./made_acts.js');
const words = s => s.split(' ');
const weigh = (list, w, r) => { let t = list.reduce((n, x) => n + w(x), 0) * r(); for (const x of list) if ((t -= w(x)) <= 0) return x; return list[list.length - 1]; };
const CAP = s => s.charAt(0).toUpperCase() + s.slice(1);

/* how strong: most are slight. Skill helps a little; a life put into it helps a lot, and one taken by force helps most */
function strength(s, r) { const x = r() * (s.grand ? .62 : 1) + (s.grand ? .38 : 0), base = x < .4 ? 1 : x < .72 ? 2 : x < .91 ? 3 : 4; /* grand: a whole town or a life's work behind it */
   return Math.min(5, base + (r() < (s.skill || 0) * .5 ? 1 : 0) + (s.essence
  ? (s.essence.how === 'killed' ? 2 : 1) : 0)); }

/* one of the three values a person stands out by most, high or low (data.js values sit around 1); the plainest is likeliest */
function manner(e, r) {
  const top = Object.entries(e.vals).sort((a, b) => Math.abs(b[1] - 1) - Math.abs(a[1] - 1)).slice(0, 3), [k, v] = weigh(top, x => Math.abs(x[1] - 1), r);
  return { key: k, ...D.MANNER[k][v >= 1 ? 'hi' : 'lo'], high: v >= 1 }; }

function make(s, r, seen = {}) {
  const need = D.NEEDS[s.verb]; if (!need) return null;
  const rare = k => 1 / (1 + (seen[k] || 0)); /* the least used so far is likelier */
  const size = strength(s, r), x = { ...s, danger: need.danger(s), foe: need.foe || s.foe, nature: !!need.foe, slight: need.slight, minor: need.minor };
  const q = s.quality || weigh(words(need.q).filter(k => k !== 'remembers' || s.dead), (k) => rare(k) * (words(need.q)[0] === k ? 1.5 : 1), r), Q = D.QUALITIES[q];
  const place = s.form ? !!D.PLACES[s.form] : r() < (s.grand ? .6 : size >= 3 ? .45 : .2), pool = Object.entries(place ? D.PLACES : D.THINGS).filter(([, f]) => words(f.q).includes(q) &&
    (!f.coast || s.coast));
  const from = pool.length ? pool : Object.entries(D.THINGS).filter(([, f]) => words(f.q).includes(q)), isPlace = pool.length ? place : false;
  const [form, F] = s.form ? [s.form, D.PLACES[s.form] || D.THINGS[s.form]] : weigh(from, ([k, f]) => rare(k) * (f.by.includes(s.maker.people) ? 3 : 1), r);
  x.near = isPlace ? 'within a hundred paces of it' : 'through that door';
  x.town = isPlace ? s.place : 'the town';
  const costs = D.COSTS.filter(c => words(c.echo).includes(q) && (!c.kind || (c.kind === 'place') === isPlace)), cost = weigh(costs, c => rare(c.id) * (c.often || 1) * (s.grand && DUE[c.id] ?
    5 : 1), r);
    /* what is made for a whole town costs something that the town will notice */
  /* a life given willingly pays part of the price */
  const paid = Math.max(1, size - (s.essence && s.essence.willing ? 2 : 0)), heavy = paid <= 2 ? 0 : paid === 3 ? 1 : 2;
  const wrong = r() < 1 / 12 + .08 * (1 - (s.skill || 0)) ? D.WRONG[q] : null, e = s.essence, m = e ? manner(e, r) : null;
  for (const k of [q, form, cost.id]) seen[k] = (seen[k] || 0) + 1;
  const worth = Math.round(10 * size ** 1.5 * Q.wide * (isPlace ? 1.15 : 1) * (1 - .12 * heavy) * (wrong ? .8 : 1)) / 10, tier = D.TIERS.find(t => worth < t[0]);
  const does = Q.does[size - 1](x), here = isPlace ? 'for as long as it is tended' : size >= 4 ? `while it is kept in ${s.place}` : 'in the house where it is kept';
  const line = { sign: () => `the ${form} ${F.sign}${does[0] === ',' ? '' : ' '}${does}`, pulls: () => (isPlace ? `${F.use} is shown the way to ${does}`
    : `the ${form} pulls toward ${does}`), use: () => `${F.use} ${does}`,
    kept: () => (q === 'calls' ? does : `${here}, ${does}`) }[Q.mode]();
  return { form, isPlace, quality: q, size, cost: cost.id, heavy, wrong: !!wrong, worth, tier: tier[1], name: name(s, form, isPlace, e, r), essence: e ? { name: e.name, people: e.people,
    tie: e.tie, willing: e.willing,
    manner: m.key, high: m.high } : null,
    says: { does: CAP(line) + '.', cost: CAP(cost.t[heavy]) + '.', wrong: wrong ? CAP(wrong) + '.' : '', who: e ? whoIs(e, m, isPlace) : '', worth: CAP(tier[2]) + '.' } };
}
/* named for whoever is in it, for whoever it was made for, or for where it stands */
function name(s, form, isPlace, e, r) {
  const first = n => n.split(' of ')[0], f = form.replace(/(^| )\w/g, c => c.toUpperCase());
  return e ? `${first(e.name)}'s ${f}` : isPlace ? `the ${f} of ${s.place}` : s.maker.name && r() < .5 ? `the ${first(s.maker.name)} ${f}` : `the ${f} of ${s.place}`; }
function whoIs(e, m, isPlace) {
  const how = `${e.name}, ${e.tie}, ` + { dying: 'chose to go into it when dying', killed: isPlace ? 'was killed there to make it work' : 'was killed to make it work',
    called: `had been dead ${e.years} years, and was called back into it${e.willing ? ', and agreed to stay' : ' without being asked'}` }[e.how];
  return `${how}. It is ${m.way}: ${m.no}. ${D.TEMPER[e.temper]} What is left of them wants ${e.willing ? D.WISH[m.key] : D.REST[e.people]()}.`; }
module.exports = { make, manner };
