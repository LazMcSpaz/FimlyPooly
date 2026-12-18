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

  /* Houses */
  H.standing = f => !!(f && !f.gone);
  H.leaderOf = f => { const l = f && f.leader ? P(f.leader) : null; return H.alive(l) ? l : null; }; /* the living leader, or null */

  /* Towns */
  H.holderOf = place => { const pl = typeof place === 'string' ? W.places[place] : place; return pl && pl.holder ? W.factions[pl.holder] || null : null; };
  H.liveTowns = () => Object.values(W.places).filter(pl => pl.holder && !pl.swallowed); /* held and not swallowed by the wild */
  H.townsOf = f => (f ? Object.values(W.places).filter(pl => pl.holder === f.name) : []);

  /* Places and regions */
  H.regionOf = place => { const pl = typeof place === 'string' ? W.places[place] : place; return pl ? regionOf(pl) : null; };

  /* Facts: what happened at a place lately. verbs: a verb or a list; years: how far back (default 5) */
  H.factsAt = (place, verbs, years = 5) => {
    const vs = verbs == null ? null : new Set([].concat(verbs)), from = W.year - years, out = [];
    for (let i = W.facts.length - 1; i >= 0; i--) { const f = W.facts[i]; if (f.y < from) break; if (f.place === place && (!vs || vs.has(f.verb))) out.push(f); }
    return out.reverse();
  };
  /* A cursor: each call returns the facts added since the last call, without scanning the whole history */
  H.cursor = () => { let at = W.facts.length; return () => { const out = W.facts.slice(at); at = W.facts.length; return out; }; };

  /* A module's own seeded dice (decision 0003): HELP.dice(7919, 61) gives a function returning 0..1 */
  H.dice = (k, c) => { let s = (SEED * k + c) % 2147483647; if (s <= 0) s += 2147483646; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

  return H;
})();
