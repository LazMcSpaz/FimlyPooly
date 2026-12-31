/* Keepers (Laz, Dec 2026): the people who keep a town's inn, smithy, healer's house and market. Real people with names, ages,
   a family trade and an end, so a game asks the history who is behind the counter instead of making somebody up.
   Reads: towns, their mix of peoples, crafts and size; facts of fires, sieges, floods, flight and loss.
   Writes: W.keepers, a plain list. They are not in W.persons: they hold no seat, join no plots and change nothing else in the world.
   Dice: its own. Runs after: goals_craft.js (crafts), goals_peoples.js (mix). ledger.js lists their buildings. */
const kpr = HELP.dice(10211, 7);
(() => {
  W.keepers = [];
  const POSTS = [
    { post: 'innkeeper', at: 'the inn', kind: 'inn', needs: () => true },
    { post: 'smith', at: 'the smithy', kind: 'smithy', needs: pl => (pl.crafts && pl.crafts.smith > 0) || pl.size >= 1500 },
    { post: 'healer', at: 'the healer\'s house', kind: 'healer', needs: pl => pl.size >= 1000 },
    { post: 'market warden', at: 'the market', kind: 'market', needs: pl => pl.size >= 600 }];
  const TRADE_YEARS = .3; /* the share of a life someone may already have behind them when they take a post */
  const CHILD_TAKES_OVER = .6;
  const DEAD_IN_SACK = .12, BURNED_OUT = .18, DROWNED = .05;
  const say = (k, what) => k.history.push({ y: W.year, what });
  const oneOf = l => l[Math.floor(kpr() * l.length)];
  const now = pl => W.keepers.filter(k => k.town === pl.name && k.until == null);
  const holding = new Map(); /* town|post -> the keeper there now */
  const slot = (town, post) => town + '|' + post;

  /* one of the town's peoples, by their share of it */
  const peopleOf = pl => { let r = kpr(); const mix = Object.entries(pl.mix || {}).filter(m => PEOPLES[m[0]]); for (const [n, s] of mix) if ((r -= s) < 0) return n;
    return (mix[0] || [])[0] || pl.people || 'Roduro'; };
  const nameFor = (people, sex, pl) => { const G = PEOPLES[people].given, n = PEOPLES[people].names, taken = new Set(now(pl).map(k => k.name));
    for (let i = 0; i < 30; i++) { const x = G ? oneOf(sex === 'F' ? G.F : G.M) : oneOf(n.a) + oneOf(n.b) + (kpr() < .6 ? oneOf(n.c) : ''); if (!taken.has(x)) return x; }
    return oneOf(n.a) + oneOf(n.b) + oneOf(n.c); };

  const appoint = (pl, P0, was, first) => {
    const grown = was && W.year - was.born >= 2 * PEOPLES[was.people].adult + 2; /* old enough to leave a grown child */
    const child = grown && was.end === 'died' && kpr() < CHILD_TAKES_OVER, people = child ? was.people : peopleOf(pl), pp = PEOPLES[people], sex = kpr() < .5 ? 'F' : 'M';
    const age = Math.floor(pp.adult + 2 + kpr() * (pp.life - pp.adult) * TRADE_YEARS), born = Math.max(W.year - age, child ? was.born + pp.adult : -1e9);
    const since = first ? W.year - Math.floor(kpr() * Math.max(0, age - pp.adult)) : W.year;
    const k = { id: 'k' + W.keepers.length, name: nameFor(people, sex, pl), sex, people, born, town: pl.name, post: P0.post, at: P0.at, kind: P0.kind, since, until: null, end: null,
      after: was ? was.id : null, kin: child ? (sex === 'F' ? 'daughter' : 'son') : null, history: [] };
    k.history.push({ y: since, what: child ? `took over ${P0.at} from ${was.name}, ${sex === 'F' ? 'her' : 'his'} ${was.sex === 'F' ? 'mother' : 'father'}`
      : was ? `took ${P0.at} on after ${was.name}` : first ? `has kept ${P0.at} since before ${W.year}` : `opened ${P0.at}` });
    W.keepers.push(k); holding.set(slot(pl.name, P0.post), k); return k; };
  const finish = (k, end, what) => { k.until = W.year; k.end = end; say(k, what); };

  const news = HELP.cursor();
  /* what the year did to them: only what the record says happened to their town */
  const struck = f => { const pl = f.place && W.places[f.place]; if (!pl) return;
    for (const k of now(pl)) {
      if (f.verb === 'placeTaken' && kpr() < DEAD_IN_SACK) finish(k, 'died', `killed when ${f.fac} took the town`);
      else if (f.verb === 'placeTaken') say(k, `kept ${k.at} open through the taking of the town by ${f.fac}`);
      else if (f.verb === 'townFire' && kpr() < BURNED_OUT) say(k, `lost ${k.at} to the fire in ${f.street} and built it again`);
      else if (f.verb === 'flood' && kpr() < DROWNED) finish(k, 'died', 'drowned in the flood');
      else if (f.verb === 'townEmptying' && kpr() < (f.share || 0)) finish(k, 'left', `left with the others who fled ${f.beast}`);
      else if (f.verb === 'siegeFailed') say(k, `was in the town through the siege by ${f.fac}`);
      else if (f.verb === 'swallowed' || f.verb === 'cataLost') finish(k, 'left', 'left when the town was lost');
    } };
  const MARKS = new Set(['placeTaken', 'townFire', 'flood', 'townEmptying', 'siegeFailed', 'swallowed', 'cataLost']);

  HOOKS.economy.push(() => {
    for (const f of news()) if (MARKS.has(f.verb)) struck(f);
    if (W.season !== 2) return;
    const first = !W.keepers.length;
    for (const k of W.keepers) if (k.until == null) {
      const pp = PEOPLES[k.people], old = (W.year - k.born) / pp.life, pl = W.places[k.town];
      if (!pl || pl.swallowed || !(pl.size > 0)) finish(k, 'left', 'left when the town emptied');
      else if (kpr() < (old < .6 ? .004 : old < .85 ? .03 : .12 + (old - .85))) finish(k, 'died', `died at ${W.year - k.born}`);
    }
    for (const pl of HELP.liveTowns()) if (pl.size > 0) for (const P0 of POSTS) {
      const was = holding.get(slot(pl.name, P0.post)); if ((was && was.until == null) || !P0.needs(pl)) continue;
      /* nobody takes a post on in the very year a town falls or burns */
      if (was && was.until === W.year && was.end !== 'died') continue;
      appoint(pl, P0, was, first && !was); }
  });
  /* the keepers of a town in a given year, or today */
  EXT.keepersOf = (town, y) => W.keepers.filter(k => k.town === town && (y == null ? k.until == null : k.since <= y && (k.until == null || k.until >= y)));
})();
