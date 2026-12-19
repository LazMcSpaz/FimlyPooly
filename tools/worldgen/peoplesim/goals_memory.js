// Root 12, memory and truth (2026-12-18; weak spots 12.1, 12.2, 12.3, 12.4).
// 12.1 Stories change as they travel: when news of a big deed reaches a town two or more steps along the roads from where it happened,
//      the town may hold its own version: bigger than it was, or with the blame shifted onto a house that town already hates.
//      Versions are kept on the fact (told: town -> { bigger, blamed }) for games to show different accounts in different towns.
// 12.2 Songs travel: a song made about someone spreads town to town, and where it is sung its subject's name rises (a song of
//      praise) or sinks (a mocking song) with the house that holds that town. Songs outlive the people in them.
// 12.3 Grudges fade unless something keeps them alive: a house's grudge against the house that still holds a town it lost
//      fades slowly; a grudge over a killing fades slower while the dead man's close kin live.
// 12.4 Old wrongs come back through the whole history, not only at the end: a grandchild of someone wronged long ago comes of
//      age having grown up on the story, and takes the grudge up again. The fates' final pass is lighter as a result. Own dice.
(() => {
  let ms = SEED * 5501 + 67; const mr = () => ((ms = (ms * 16807) % 2147483647) / 2147483647);
  // 12.3
  let cacheY = -1; const cache = {};
  EXT.keepGrudge = k => { if (cacheY !== W.year) { for (const x in cache) delete cache[x]; cacheY = W.year; } if (cache[k] != null) return cache[k];
    const [x, y] = k.split('|'); let m = 1;
    if (W.factions[x] && W.factions[y]) { if (Object.values(W.places).some(pl => pl.holder === y && (pl.held || []).some(h => h.fac === x))) m = .3; }
    else { const a = P(x); if (a && (W.wrongs || []).some(w => w.open && w.byP === y && w.toP && P(w.toP) && P(w.toP).died && (a.parents.includes(w.toP) || a.children.includes(w.toP)
      || a.spouse === w.toP))) m = .5; }
    return (cache[k] = m); };
  W.songs = W.songs || [];
  let idx = 0, vidx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) { const x = W.facts[idx];
      if (x.verb === 'songMade' && x.place) W.songs.push({ subject: x.target, song: x.song, mock: /mock/i.test(x.song || ''), from: x.place, reach: [x.place], y: W.year });
    }
    // 12.1 versions for big public deeds, two years on, once the news has had time to travel
    for (; vidx < W.facts.length && W.facts[vidx].y <= W.year - 2; vidx++) { const x = W.facts[vidx];
      if ((x.size || 0) >= 4 && x.place && x.vis === 'public' && x.publicIn && EXT.placeDist) {
        for (const t of [...x.publicIn]) { if (t === x.place || EXT.placeDist(x.place, t) < 2 || mr() > .4) continue; const h = W.places[t] && W.factions[W.places[t].holder];
          const hated = h && Object.values(W.factions).filter(o => o !== h && !o.gone && peek(h.name, o.name).griev >= 4).sort((a, b) => peek(h.name, b.name).griev - peek(h.name, a.name).griev)[0];
          const v = { bigger: mr() < .6 }; if (hated && x.fac && hated.name !== x.fac && mr() < .3) v.blamed = hated.name; (x.told = x.told || {})[t] = v; } } }
    if (W.season !== 4) return;
    if (process.env.DEBUGMEM && W.year % 25 === 0) { const ws = W.wrongs || [];
      console.error('MEM', W.year, 'wrongs', ws.length, 'open', ws.filter(w => w.open).length, 'toP', ws.filter(w => w.open && w.toP).length, 'old',
      ws.filter(w => w.open && w.toP && W.year - w.y >= 25).length, 'deadVictim', ws.filter(w => w.open && w.toP && W.year - w.y >= 25 && P(w.toP) && P(w.toP).died).length, 'big',
      W.facts.filter(x => (x.size || 0) >= 4 && x.vis === 'public').length, 'far',
      W.facts.filter(x => (x.size || 0) >= 4 && x.vis === 'public' && [...(x.publicIn || [])].some(t => EXT.placeDist(x.place, t) >= 2)).length); }
    // 12.2 songs spread
    for (const s of W.songs) { if (s.reach.length > 12 || mr() > .35) continue; const last = s.reach[s.reach.length - 1];
      const nb = (NEIGHBOURS || []).filter(e => e.includes(last)).map(e => e[0] === last ? e[1] : e[0]).filter(n => !s.reach.includes(n) && W.places[n] && !W.places[n].swallowed);
      const to = nb[Math.floor(mr() * nb.length)]; if (!to) continue; s.reach.push(to); const subj = P(s.subject); const h = W.factions[W.places[to].holder];
      if (subj && h) subj.rep[h.name] = Math.max(-10, Math.min(10, (subj.rep[h.name] || 0) + (s.mock ? -1 : 1)));
      if (s.reach.length === 5) fact({ verb: 'songTravelled', target: s.subject, place: to, size: 1, song: s.song, from: s.from }); }
    // 12.4 a grandchild takes up an old wrong
    for (const w of (W.wrongs || [])) { if (!w.open || W.year - w.y < 25 || w.revived || !w.toP || !w.by) continue; const v = P(w.toP); if (!v || !v.died) continue;
      const gk = (v.children || []).map(P).filter(Boolean).flatMap(c => (c.children || []).map(P)).filter(g => g && !g.died && age(g) >= PEOPLES[g.people].adult
        && age(g) < PEOPLES[g.people].adult + 2);
      const g = gk[0]; if (!g || mr() > .5 || !W.factions[w.by] || W.factions[w.by].gone) continue; w.revived = W.year;
      L(g.id, w.byP || w.by).griev = Math.max(peek(g.id, w.byP || w.by).griev, 5); if (W.factions[g.faction]) L(g.faction, w.by).griev = Math.max(peek(g.faction, w.by).griev, 3);
      if (w.byP && P(w.byP) && !P(w.byP).died) addGoal(g, 'avenge', w.byP, ['grew up on the story of what was done to ' + v.name + ' in ' + w.y]);
      fact({ verb: 'oldWrongTakenUp', actor: g.id, target: w.byP || null, other: v.id, fac: g.faction, tfac: w.by, place: g.place, size: 3, since: w.y, cause: w.factId }); }
  });
})();
