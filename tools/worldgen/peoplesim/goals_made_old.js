/* goals_made_old.js: two to five magical things and places left from before the record (years 1-300). Each was made because of something the broad history holds: a flood, a hard winter, a beast, a
   killing, a town taken (BROAD.OLDEST, broad_world.js). The same maker puts them together and the same rules run them (made.js, goals_made.js). In some there is a person: the founder of the island's
   first mages' guild, who went in willingly, or somebody killed long ago and called back by their own, who did not.
   Reads the broad history. Writes W.made, landmarks, a few lines on the front page. Its own dice. Runs after: goals_made.js, goals_made_use.js. */
(() => {
  if (typeof BROAD === 'undefined' || !BROAD || !BROAD.OLDEST) return;
  const { make } = require('./made.js'), or = HELP.dice(10301, 41), seen = {}, NAMED = {};
  const some = l => l[Math.floor(or() * l.length)], between = (a, b) => a + Math.floor(or() * (b - a + 1));
  const first = (BROAD.GUILDS || []).filter(g => g.kind === 'magic').sort((a, b) => a.y - b.y)[0];
  const vals = people => Object.fromEntries(Object.entries(PEOPLES[people].values).map(([k, v]) => [k, v + (or() - .5) * .9])), temper = () => some(['hard', 'soft', 'sharp', 'wary']);
  const peopleNamed = (n, or1) => (/ House$/.test(n) ? 'Roduro' : / Line$/.test(n) ? 'Horaro' : / of the (Lamp|Margin|Seal|Inkwell|Bridge|Long Road)$/.test(n) ? 'Tadoro' : or1);
  const open = BROAD.OLDEST.filter(e => W.places[e.place] && HELP.holderOf(e.place)).map(e => ({ e, k: or() * (e.dead ? .8 : 1) })).sort((a, b) => b.k - a.k).map(z => z.e);
  const want = between(2, 3) + (or() < .4 ? 1 : 0) + (or() < .15 ? 1 : 0), lines = []; let founder = false;
  for (const e of open) { if (lines.length >= want) break; if (NAMED[e.place] || NAMED[e.verb] >= 2) continue;
    const fac = HELP.holderOf(e.place), pl = W.places[e.place]; if (!HELP.leaderOf(fac)) continue;
    let soul = null; const old = { y: e.y, why: e.why };
    if (e.dead) { const people = peopleNamed(e.dead, fac.people); soul = { name: e.dead, people, vals: vals(people), temper: temper(), tie: 'killed long before', how: 'called', willing: false,
      years: 2 }; } else if (!founder && first && first.y < e.y + 20 && e.form == null && or() < .4) { founder = true; soul = { name: first.founder, people: first.people, vals: vals(first.people),
      temper: temper(), tie: `who founded ${first.name}`, how: 'dying', willing: true }; }
    const m = make({ verb: e.verb, quality: e.quality, form: e.form, who: 'anyone of ' + e.place, place: e.place, coast: !!pl.coast, foe: e.foe ? 'the people of ' + e.foe : 'outlaws',
      dead: e.dead || null,
      sick: 'any fever', far: null, maker: { name: null, people: fac.people }, skill: .6, essence: soul, grand: or() < .7 }, or, seen); if (!m || m.size < 2) continue;
    NAMED[e.place] = 1; NAMED[e.verb] = (NAMED[e.verb] || 0) + 1; const o = EXT.oldMade({ ...m, verb: e.verb, old }, e.place, fac);
    lines.push(`- **${o.name[0].toUpperCase() + o.name.slice(1)}** (${e.place}), made ${e.why}. ${o.says.does} ${o.says.cost}${soul ? ` ${soul.willing ? `${soul.name}, ${soul.tie}, is said to be ` +
      `in it`
      : `${soul.name} is said to have been called back into it, and never let go`}.` : ''}`.replace('made and the sick', 'known for longer than anyone remembers, and the sick')); }
  if (lines.length) BROAD.PREHISTORY.push('', '### Old things, and what people say of them', '', ...lines, '');
})();
