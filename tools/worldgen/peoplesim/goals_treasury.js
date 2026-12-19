// The treasury drains (Laz): running a people is not free. Public works every so often; relief after fire, flood, famine,
// storm, quake, plague or a sacked town; the cost of holding a realm together. When the coffers can't cover it, rulers
// borrow (from a richer neighbour or a Ṭaḍoro moneylender) and the old loan system does the rest: interest, debts called
// in, defaults, towns handed over for debt. Or they don't pay, and their own people remember it.
(() => {
  const DR = (() => { let s = (SEED * 2654435761 + 97) >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; })(); /* own dice */
  const dp = a => a[Math.floor(DR() * a.length)];
  const facs = () => Object.values(W.factions).filter(f => !f.gone && !f.player && f.places.length);
  const ty = f => taxYear(f);
  const WORKS = [
    { k: 'granary', text: 'built stone granaries at {p}', fx: f => { f.grainBonus = (f.grainBonus || 0) + .1; } },
    { k: 'road', text: 'paved the road out of {p}' },
    { k: 'bridge', text: 'put a stone bridge over the river at {p}', river: true },
    { k: 'walls', text: 'rebuilt the walls of {p}', fx: (f, pl) => { pl.walls = Math.min(3, (pl.walls || 0) + 1); }, need: pl => (pl.walls || 0) < 3 },
    { k: 'harbour', text: 'raised a harbour wall at {p}', coast: true },
    { k: 'cistern', text: 'dug cisterns under {p} against dry years' },
    { k: 'hall', text: 'built a new meeting hall at {p}' },
    { k: 'shrine', text: 'rebuilt the shrines of {p}' },
  ];
  // who lends: a richer neighbour at peace with them, else the richest Ṭaḍoro moneylender, else no one
  function lender(f, amount) {
    const fa = facs().filter(o => o !== f && o.coin > amount * 2 && !o.wars.has(f.name) && !f.wars.has(o.name) && peek(o.name, f.name).griev < 4 && peek(o.name, f.name).trust >= 2).sort((a,
      b) => b.coin - a.coin)[0];
    if (fa) return { id: fa.name, name: fa.name, rate: .06 };
    const t = alive().filter(p => p.people === 'Tadoro' && p.coin > amount * 1.5 && p.faction !== f.name).sort((a, b) => b.coin - a.coin)[0];
    if (t) return { id: t.id, name: full(t), rate: .1, person: true };
    return null;
  }
  // spend: from the treasury, or borrowed; returns how it was paid ('paid', 'credit', or null when it couldn't be)
  function spend(f, amount, what, borrowOk) {
    if (f.coin >= amount * 1.1) { f.coin -= amount; return { how: 'paid' }; }
    if (!borrowOk || !EXT.newLoan) return null;
    const owed = W.loans.filter(l => l.open && l.to === f.name).reduce((s, l) => s + l.amount, 0); if (owed > ty(f) * 2.5) return null; /* no one lends to the drowning */
    const need = Math.max(0, amount - f.coin * .5); const ln = lender(f, need); if (!ln) return null;
    f.coin -= amount - need; const src = W.factions[ln.id] || P(ln.id); src.coin -= need; f.coin += 0; /* the borrowed coin goes straight to the work */
    EXT.newLoan(ln.id, f.name, need, ln.rate, 6 + Math.floor(DR() * 6), what);
    return { how: 'credit', from: ln.name, amount: Math.round(need) };
  }
  EXT.spend = spend;
  const recent = (verbs, f, yrs) => W.facts.slice(-500).filter(x => verbs.includes(x.verb) && W.year - x.y <= (yrs || 0) && (/plunder|placeTaken/.test(x.verb) ? (x.tfac === f.name
    || x.harmFaction === f.name) : (x.fac === f.name || (x.place && f.places.includes(x.place)))));
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    for (const f of facs()) {
      const t = ty(f); if (!t) continue; const lead = HELP.leaderOf(f); if (!lead) continue;
      // relief after a disaster this year: the ruler pays for it, borrows for it, or leaves the people to it
      const hit = recent(['townFire', 'flood', 'stormStruck', 'quakeStruck', 'cataLost', 'sicknessCame', 'famine', 'plunder', 'placeTaken'], f,
        0).filter(x => x.fac !== f.name || !/plunder|placeTaken/.test(x.verb));
      const worst = hit.sort((a, b) => (b.size || 0) - (a.size || 0))[0];
      if (worst && W.year - (f.reliefY ?? -99) >= 2) { f.reliefY = W.year;
        const sev = { cataLost: .6, stormStruck: .4, quakeStruck: .4, famine: .35, placeTaken: .3, plunder: .2, townFire: .2, flood: .2, sicknessCame: .15 }[worst.verb] || .2;
        const cost = Math.round(t * sev * (.7 + DR() * .6));
          const why = { townFire: `the fire at ${worst.place}`, flood: `the flood at ${worst.place}`, stormStruck: `${worst.what || 'the storm'} at ${worst.place}`,
          quakeStruck: `${worst.what || 'the quake'} at ${worst.place}`, cataLost: `the loss of ${worst.place}`, sicknessCame: `the sickness at ${worst.place}`, famine: 'the famine',
          placeTaken: `the sack of ${worst.place}`, plunder: `the raid on ${worst.place}` }[worst.verb];
        const mercy = (lead.vals.mercy || 1); const willing = DR() < clamp(.35 + (mercy - 1) * .6 + (f.coin > cost ? .3 : 0), .1, .9);
        const paid = willing ? spend(f, cost, 'relief', true) : null;
        if (paid) fact({ verb: 'reliefPaid', fac: f.name, actor: f.leader, place: worst.place || f.places[0], size: 2, amount: cost, for: why, how: paid.how, lender: paid.from || null,
          cause: worst.id });
        else { fact({ verb: 'reliefRefused', fac: f.name, actor: f.leader, place: worst.place || f.places[0], size: 3, for: why, could: !willing, rich: f.coin > cost * 3, cause: worst.id });
          for (const m of members(f)) if (DR() < .3) m.rep[f.name] = (m.rep[f.name] || 0) - 1; f.resent = W.year; }
      }
      // public works: every so often, more when the treasury is full
      const gap = 9 + Math.floor(DR() * 8); const full2 = f.coin > t * 1.5;
      if (W.year - (f.worksY ?? (W.year - DR() * 10)) >= gap && DR() < (full2 ? .5 : .15)) {
        const pl = W.places[dp(f.places)]; const opts = WORKS.filter(w => (!w.coast || pl.coast) && (!w.need || w.need(pl))); const w = dp(opts); const cost = Math.round(t * (.3 + DR() * .6));
        const paid = spend(f, cost, 'works', !full2 && DR() < .6);
        if (paid) { f.worksY = W.year; if (w.fx) w.fx(f, pl);
          fact({ verb: 'publicWorks', fac: f.name, actor: f.leader, place: pl.name, size: 2, what: w.text.replace('{p}', pl.name), amount: cost, how: paid.how, lender: paid.from || null }); }
        else f.worksY = W.year - gap + 3; /* try again in a few years */
      }
      // holding a realm: gifts to sworn houses, the court, the realm's roads and forts
      const realm = (W.realms || []).find(r => !r.ended && r.overlord === f.name);
      if (realm) { const vas = (W.tribute || []).filter(x => x.active && x.to === f.name && x.kind === 'fealty').length; const cost = Math.round(t * (.08 + vas * .03));
        if (f.coin >= cost) f.coin -= cost; else { f.coin = 0; realm.unpaidY = W.year; if (W.year - (realm.unpaidSaidY ?? -99) >= 10) { realm.unpaidSaidY = W.year;
        fact({ verb: 'realmCourtUnpaid', fac: f.name, actor: f.leader, place: realm.capital, size: 3, what: realm.name, title: realm.title }); } } }
    }
  });
})();
