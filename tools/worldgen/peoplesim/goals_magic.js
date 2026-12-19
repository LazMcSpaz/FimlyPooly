// Root 10, magic (2026-12-18; weak spots 10.1, 10.2, 10.3).
// 10.1 Ground has power: the edge of a calamity's land, old battlefields (towns taken and besieged), stone and ore country, and
//      places where great beasts died. A great working is done on the strongest ground the maker can reach, and every working
//      goes better on strong ground.
// 10.2 Magic is hired for what the town actually needs: a sickness in the house, a dry year, a blight or hunger, storms on the
//      coast. A working that succeeds changes that for a while: the sickness ends, the fields are watered, the stores are warded,
//      the walls raised, the sea calmed. A mage trained at a school, or with many workings behind them, succeeds more often.
// 10.3 Every working leaves strain on its town, failed and wrong ones more; strain fades slowly. A town with heavy strain (over about four) sees
//      strange signs, draws beasts, and makes a great working more likely to go wrong. Own dice.
(() => {
  let gs = SEED * 9241 + 59; const gr = () => ((gs = (gs * 16807) % 2147483647) / 2147483647);
  const battles = pn => { let n = 0; for (const x of W.facts) if (x.place === pn && (x.verb === 'placeTaken' || x.verb === 'siegeFailed' || x.verb === 'beastSlain')) n++; return n; };
  const powerCache = {}; let powerY = -1;
  EXT.groundPower = pl => { if (!pl) return 0; if (powerY !== W.year) { for (const k in powerCache) delete powerCache[k]; powerY = W.year;
    } if (powerCache[pl.name] != null) return powerCache[pl.name];
    const edge = W.zone && W.zone.border && W.zone.border.has(pl.name) ? 1 : 0;
      const v = edge + Math.min(1.5, battles(pl.name) * .15) + (pl.kind === 'stone' || pl.kind === 'ore' ? .3 : 0) + ((pl.hab || []).includes('high') ? .2 : 0);
    return (powerCache[pl.name] = v); };
  EXT.bestGround = p => { const here = p.place; const ps = Object.values(W.places).filter(pl => !pl.swallowed && (!here || !EXT.placeDist || EXT.placeDist(here, pl.name) <= 2));
    if (!ps.length) return null; return ps.sort((a, b) => EXT.groundPower(b) - EXT.groundPower(a))[0].name; };
  const schooled = m => (W.schools || []).some(s => !s.closed && (s.place === m.place || (EXT.placeDist && EXT.placeDist(s.place, m.place) <= 2)));
  EXT.workSkill = (m, pl) => 1 + (schooled(m) ? .2 : 0) + Math.min(.3, (m.workings || 0) * .04) + Math.min(.3, EXT.groundPower(pl) * .15) - Math.min(.3, (pl.strain || 0) * .015);
  EXT.workingNeed = (pl, LIST) => { const by = k => LIST.find(w => w[1] === k); const h = pl.holder && W.factions[pl.holder];
    if ((EXT.sickness || []).some(s => s.place === pl.name)) return by('cure'); if (W.pw && (W.pw[pl.name] || 1) < .85) return by('water');
    if (h && h.inFamine) return by('ward'); if (h && h.wars.size && (pl.walls || 0) < 2) return by('stones'); if (pl.coast && gr() < .4) return by('sea'); return null; };
  EXT.workingDid = (pl, k) => { if (k === 'cure') { const s = (EXT.sickness || []).find(s => s.place === pl.name); if (s) s.start = W.year - 5; } /* the sickness burns out at the next check */
    else if (k === 'water' && W.pw) W.pw[pl.name] = Math.min(1.2, (W.pw[pl.name] || 1) + .2);
    else if (k === 'ward') { const h = W.factions[pl.holder]; if (h) h.grain += h.size * .5; }
    else if (k === 'stones') pl.walls = Math.min(3, (pl.walls || 0) + 1);
    else if (k === 'sea') pl.calmY = W.year; };
  EXT.strainAdd = (pl, n) => { pl.strain = (pl.strain || 0) + n; };
  HOOKS.economy.push(() => {
    // great workings leave strain where they are done
    for (const w of (W.workings || [])) if (w.stage && w.stage !== 'gather' && !w.strained && W.places[w.site]) { w.strained = true; EXT.strainAdd(W.places[w.site], 6); }
    if (W.season !== 4) return;
    for (const pl of Object.values(W.places)) { if (!pl.strain) continue; pl.strain *= .97;
      if (pl.strain > 4 && gr() < .2 && W.year - (pl.strainSignY || -99) >= 8) { pl.strainSignY = W.year;
        fact({ verb: 'strainSign', place: pl.name, size: 2, sign: ['the well water ran warm in winter', 'birds would not land on the walls', 'shadows fell the wrong way at noon',
        'the bells rang by themselves', 'frost grew in shapes like writing'][Math.floor(gr() * 5)] }); } }
  });
  EXT.strainAt = pn => (W.places[pn] || {}).strain || 0;
})();
