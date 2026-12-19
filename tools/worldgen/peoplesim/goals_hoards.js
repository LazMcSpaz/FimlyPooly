// Inheritance and hoards (2026-12-18, weak spots 6.2 and 7.2). Before this, a head's heir took half the coin and the rest
// vanished, and anyone else who died kept their coin on the body. Now every dead person's coin goes somewhere:
// - to their living children in equal shares (the heir to the headship gets a double share), else to a spouse, else to
//   their house's treasury;
// - or, for a feared outlaw or villain, into a hoard where they lived, which someone may find in a later year;
// - or, for a hard, tight-fisted rich person, now and then into a hiding place nobody else knows (a miser's hoard).
// A house that falls (no towns, no one left) buries what is left of its treasury where it last held out. Hoards still lost at
// the end are left in the world for games to use (W.hoards: owner, place, amount, how, year). Own dice.
(() => {
  let hs = SEED * 9973 + 29; const hr = () => ((hs = (hs * 16807) % 2147483647) / 2147483647);
  W.hoards = W.hoards || [];
  const hoard = (owner, place, amount, how) => { if (!place || amount < DAY * 20) return null;
    const h = { id: W.hoards.length, owner: owner || null, place, amount: Math.round(amount), how, y: W.year, found: null };
    W.hoards.push(h); return h; };
  const DEAD = W.deadQueue = W.deadQueue || [];
  const settle = p => { p.settled = true; const c = Math.max(0, Math.round(p.coin || 0)); if (!c) return; p.coin = 0;
    const where = p.place || (W.factions[p.faction] && W.factions[p.faction].places[0]);
    if ((p.dread || 0) >= 5 && hr() < .5) { const h = hoard(p.id, where, c, 'outlaw');
      if (h) { fact({ verb: 'hoardLeft', about: p.id, place: where, size: 2, amount: c, how: 'outlaw', secret: true, vis: 'secret' }); return; } }
    if (c > DAY * 600 && (p.vals && p.vals.mercy < .8) && hr() < .15) { const h = hoard(p.id, where, c, 'miser');
      if (h) { fact({ verb: 'hoardLeft', about: p.id, place: where, size: 1, amount: c, how: 'miser', vis: 'secret' }); return; } }
    const kids = (p.children || []).map(P).filter(k => k && !k.died);
    if (kids.length) { const heir = kids.find(k => k.role === 'head') || kids.slice().sort((a, b) => a.born - b.born)[0]; const shares = kids.length + 1; let given = 0;
      for (const k of kids) if (k !== heir) { const s = Math.floor(c / shares); k.coin += s; given += s; } heir.coin += c - given; return; }
    const sp = p.spouse && P(p.spouse); if (sp && !sp.died) { sp.coin += c; return; }
    const f = W.factions[p.faction]; if (f && !f.gone) { f.coin += c; return; }
    if (!hoard(p.id, where, c, 'lost') && f) f.coin += c; };
  HOOKS.economy.push(() => {
    // the dead are queued as they die (sim.js kill and lifecycle); the first pass also picks up everyone dead before this ran
    if (!W.deadSwept) { W.deadSwept = true; for (const p of W.persons.values()) if (p.died && !p.settled) DEAD.push(p.id); }
    while (DEAD.length) { const p = P(DEAD.shift()); if (p && !p.settled) settle(p); }
    for (const f of Object.values(W.factions)) if (!f.gone && f.places.length) f.lastPlace = f.places[0];
    if (W.season !== 4) return;
    // a house with no towns and no one left: what it had is buried where it last held out
    for (const f of Object.values(W.factions)) if (f.gone && !f.buried) { f.buried = true; if ((f.coin || 0) > DAY * 100) { const where = f.lastPlace || null;
      const pl = where && W.places[where] ? where : null;
      if (pl && hoard(f.name, pl, f.coin, 'treasury')) { fact({ verb: 'hoardLeft', fac: f.name, place: pl, size: 2, amount: Math.round(f.coin), how: 'treasury', vis: 'secret' }); f.coin = 0; } } }
    // now and then a lost hoard is found by whoever holds the place; the coin comes back into use
    for (const h of W.hoards) { if (h.found || W.year - h.y < 3) continue; const pl = W.places[h.place]; if (!pl || pl.swallowed) continue;
      if (hr() < (h.how === 'outlaw' ? .03 : .012)) { const f = W.factions[pl.holder];
        if (f && !f.gone) { h.found = W.year; f.coin += h.amount; fact({ verb: 'hoardFound', fac: f.name, place: h.place, size: 2, amount: h.amount, how: h.how, owner: h.owner, since: h.y }); } } }
  });
  EXT.hoardsAt = pn => W.hoards.filter(h => !h.found && h.place === pn);
})();
