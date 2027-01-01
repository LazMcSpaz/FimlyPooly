/* helpers.js: one shared answer for each question many modules ask (decision 0008).
   Loaded by sim.js inside the engine's scope, after the engine and before every goals_ module,
   so it can read W, P and regionOf. Modules call HELP.married(p) and so on.
   Rule: never answer these questions from raw state in a module (p.spouse for "married",
   P(f.leader) for "the leader"); use HELP, or add a helper here.
   May use: the engine's state and functions. Must not: change the world, roll the engine's dice.
   The file is one expression: sim.js keeps its value as HELP (a name declared inside eval would stay inside it). */
(() => {
  const H = {};

  /* People */
  H.alive = p => !!(p && !p.died);
  H.spouseOf = p => (p && p.spouse ? P(p.spouse) || null : null); /* the recorded spouse, living or dead */
  H.married = p => H.alive(p) && H.alive(H.spouseOf(p)); /* a living spouse; the widowed are not married */

  /* Close kin: parents, grandparents, brothers and sisters, uncles and aunts, first cousins. No match and no love affair between them. */
  const forebears = (p, n) => (p && n ? (p.parents || []).flatMap(i => [i, ...forebears(P(i), n - 1)]) : []);
  H.kin = (a, b) => { const A = new Set([a.id, ...forebears(a, 2)]); return [b.id, ...forebears(b, 2)].some(i => A.has(i)); };
  H.family = (a, b) => H.kin(a, b) || !!(H.spouseOf(a) && H.kin(H.spouseOf(a), b)); /* by blood, or the close kin of a husband or wife */

  /* Houses */
  H.standing = f => !!(f && !f.gone);
  H.leaderOf = f => { const l = f && f.leader ? P(f.leader) : null; return H.alive(l) ? l : null; }; /* the living leader, or null */

  /* Towns */
  H.holderOf = place => { const pl = typeof place === 'string' ? W.places[place] : place; return pl && pl.holder ? W.factions[pl.holder] || null : null; };
  H.liveTowns = () => Object.values(W.places).filter(pl => pl.holder && !pl.swallowed); /* held and not swallowed by the wild */
  H.townsOf = f => (f ? Object.values(W.places).filter(pl => pl.holder === f.name) : []);

  /* Wars */
  H.allyOf = f => (W.allies || []).filter(x => x.active && (x.a === f.name || x.b === f.name))
    .map(x => W.factions[x.a === f.name ? x.b : x.a]).find(o => o && !o.gone); /* a standing ally, if any */
  H.defenceAt = (hf, pl) => strength(hf) * (1 + (pl.walls || 0) * .35) * (hf.places.length > 1 ? .6 : 1); /* a house defending one town */
  /* siegeCause(fact): the true cause, read from the world when the fact is made, for siegeFailed and placeTaken.
     Returns { how, ally } with how one of walls, relief, outnumbered, winter, hungry (siegeFailed) or starved (placeTaken),
     or null when the world shows no clear cause. The siege tales and the reasons layer both read this. */
  H.siegeCause = f => {
    const a = W.factions[f.fac], hf = W.factions[f.harmFaction], pl = W.places[f.place]; if (!a || !hf || !pl) return null;
    if (f.verb === 'placeTaken') return (hf.food || 9) < 1 ? { how: 'starved' } : null; /* food 0 means not tracked, as before */
    if (f.verb !== 'siegeFailed') return null;
    const s = strength(a) * EXT.reachMult(a, pl.name), d = H.defenceAt(hf, pl), al = H.allyOf(hf);
    if (pl.walls && d > s) return { how: 'walls' };
    if (d > s * 1.3) return al ? { how: 'relief', ally: al } : { how: 'outnumbered' };
    if (W.season === 4) return { how: 'winter' };
    if ((a.food || 9) < 2) return { how: 'hungry' };
    return null;
  };

  /* Places and regions */
  /* regionOf(place, fallback, needXY): the quarter of the island; `fallback` when there is no place or no climate map
     (or, with needXY, when the place has no map position) */
  H.regionOf = (place, fallback = null, needXY = false) => {
    const pl = typeof place === 'string' ? W.places[place] : place;
    return pl && W.clim && (!needXY || pl.x != null) ? regionOf(pl) : fallback;
  };

  /* Facts. W.facts is in year order (coherence checks it), so these scan back from the newest and stop early.
     recent(verbs, years, place): facts of those verbs (a verb, a list, or null for any) in the last `years` years
     (default 5; null for all history), at `place` if given. Returned oldest first, like filter. */
  H.recent = (verbs, years = 5, place = null) => {
    const vs = verbs == null ? null : new Set([].concat(verbs)), from = years == null ? -Infinity : W.year - years, out = [];
    for (let i = W.facts.length - 1; i >= 0; i--) {
      const f = W.facts[i]; if (f.y < from) break;
      if ((!place || f.place === place) && (!vs || vs.has(f.verb))) out.push(f);
    }
    return out.reverse();
  };
  H.factsAt = (place, verbs, years = 5) => H.recent(verbs, years, place); /* what happened at a place lately */
  /* A cursor: each call returns the facts added since the last call, without scanning the whole history */
  H.cursor = () => { let at = W.facts.length; return () => { const out = W.facts.slice(at); at = W.facts.length; return out; }; };

  /* A module's own seeded dice (decision 0003): HELP.dice(7919, 61) gives a function returning 0..1 */
  H.dice = (k, c) => { let s = (SEED * k + c) % 2147483647; if (s <= 0) s += 2147483646; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

  return H;
})();
