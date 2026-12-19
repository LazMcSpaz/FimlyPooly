// Root 11, know-how, upkeep and works that matter (2026-12-18; weak spots 11.1, 11.2, 11.3).
// 11.1 Each town knows how to do some things: ironwork, shipbuilding and stonework where it has masters (goals_craft.js),
//      writing and healing near a working school, siegecraft in houses that have taken towns before. Know-how spreads to
//      neighbouring towns now and then, and is lost when its last masters are gone. A house that knows siegecraft besieges
//      better; towns that build ships fish further out.
// 11.2 Built landmarks need keeping up. A holder too poor to keep one lets it decay (worn, then ruined); a rich holder may
//      restore a damaged one.
// 11.3 Works under the ground change what happens: a fortress or hold makes a town harder to take; a refuge warren slows the
//      Overgrowth at its town; catacombs and records have their uses already in the history. Own dice.
(() => {
  let ks = SEED * 6151 + 61; const kr = () => ((ks = (ks * 16807) % 2147483647) / 2147483647);
  const ITEMS = ['iron', 'ships', 'stone', 'writing', 'healing'];
  const knowOf = pl => (pl.know = pl.know || {});
  EXT.knows = (pn, k) => !!(W.places[pn] && knowOf(W.places[pn])[k]);
  const worksAt = pn => (W.works || []).filter(w => w.town === pn && !w.collapsed && !w.flooded && w.state !== 'ruined' && w.state !== 'sealed');
  // war: siegecraft and strongholds
  const prevWar = EXT.warMods; EXT.warMods = (a, hf, pl) => { const m = prevWar ? prevWar(a, hf, pl) : { s: 1, d: 1 };
    if (a.siegecraft) m.s *= 1.12; if (worksAt(pl.name).some(w => /fortress|hold/.test(w.kind))) m.d *= 1.25; return m; };
  const prevCreep = EXT.creepMult; EXT.creepMult = pn => (prevCreep ? prevCreep(pn) : 1) * (worksAt(pn).some(w => /warren|refuge/.test(w.kind)) ? .8 : 1);
  EXT.shipMult = f => ((f.places || []).some(n => EXT.knows(n,
    'ships')) ? 1.1 : 1) * ((f.places || []).some(n => W.places[n] && W.places[n].calmY === W.year) ? 1.15 : 1); /* good boats; a sea calmed by a working (goals_magic.js) */
  let idx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) { const x = W.facts[idx]; if (x.verb === 'placeTaken' && W.factions[x.fac]) { const f = W.factions[x.fac]; f.taken = (f.taken || 0) + 1;
      if (f.taken >= 3 && !f.siegecraft) { f.siegecraft = W.year; fact({ verb: 'siegecraftLearned', fac: f.name, place: x.place, size: 2 }); } } }
    if (W.season !== 4) return;
    for (const pl of Object.values(W.places)) { if (pl.swallowed) continue; const k = knowOf(pl); const c = EXT.craftsOf ? EXT.craftsOf(pl) : {};
      k.iron = (c.smith || 0) >= 2; k.ships = (c.boatwright || 0) >= 2; k.stone = (c.mason || 0) >= 2;
      const sch = (W.schools || []).some(s => !s.closed && (s.place === pl.name || (EXT.placeDist && EXT.placeDist(s.place, pl.name) <= 2)));
      if (sch) { k.writing = k.writing || W.year; k.healing = k.healing || W.year; } else { if (k.writing && kr() < .05) { delete k.writing; } if (k.healing && kr() < .08) delete k.healing; }
      // a craft spreads: a master settles in a neighbouring town that lacks it
      if (EXT.craftsOf && kr() < .06) { const nb = (NEIGHBOURS || []).filter(e => e.includes(pl.name)).map(e => W.places[e[0] === pl.name ? e[1] : e[0]]).filter(o => o && !o.swallowed && o.holder);
        const to = nb[Math.floor(kr() * nb.length)]; const keys = { iron: 'smith', ships: 'boatwright', stone: 'mason' };
          for (const [kk, cc] of Object.entries(keys)) if (k[kk] && to && !(EXT.craftsOf(to)[cc] >= 2) && c[cc] >= 3 && (to.coast || kk !== 'ships')
          && kr() < .3) { EXT.craftsOf(to)[cc] += 2; c[cc] = Math.max(0, c[cc] - 2); fact({ verb: 'craftSpread', place: to.name, from: pl.name, craft: cc, size: 1 }); break; } } }
    // landmarks: upkeep, decay, restoration
    for (const lm of (W.landmarks || [])) { if (lm.natural || lm.strange || lm.state === 'ruined') continue; const pl = W.places[lm.place]; if (!pl) continue;
      const f = pl.holder && W.factions[pl.holder];
      const cost = Math.max(DAY * 30, taxYear(f || { size: 0 }) * .02); if (f && !f.gone && f.coin > cost * 10) { f.coin -= cost; lm.neglect = Math.max(0, (lm.neglect || 0) - 1);
        } else lm.neglect = (lm.neglect || 0) + 1;
      if (lm.state === 'standing' && lm.neglect >= 15) { lm.state = 'damaged'; lm.history.push({ y: W.year, t: 'it fell into disrepair; nobody had the coin to keep it' });
        fact({ verb: 'landmarkDecayed', place: lm.place, size: 1, what: lm.name || lm.kind }); }
      else if (lm.state === 'damaged' && lm.neglect >= 40) { lm.state = 'ruined'; lm.history.push({ y: W.year, t: 'it was left to fall' });
        fact({ verb: 'landmarkFell', place: lm.place, size: 2, what: lm.name || lm.kind }); }
      else if (lm.state === 'damaged' && f && f.coin > DAY * 5000 && kr() < .1) { f.coin -= DAY * 800; lm.state = 'standing'; lm.neglect = 0;
        lm.history.push({ y: W.year, t: `${f.name} restored it` }); fact({ verb: 'landmarkMended', fac: f.name, actor: f.leader, place: lm.place, size: 2, what: lm.name || lm.kind }); } }
  });
})();
