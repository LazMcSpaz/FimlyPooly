// Root 8, laws and unrest (2026-12-18; weak spots 8.2, 8.4).
// 8.2 Laws now do something. A law in force in a house's towns changes the odds: slate roofs make fires rarer, sick-houses
//     outside the walls make a sickness kill fewer, building above the flood mark makes floods take less. Each law has a cost
//     its people resent; every year some break it, and if the house has no watch to punish them (few retainers, or a weak
//     lord) the law withers and lapses. A law that was repealed is taken off the books. When a disaster strikes a house that
//     has no law against it, and a neighbour that has the law has been spared, the house may copy the law.
// 8.4 Each town has a mood. Hunger, hard taxes, a ruler of another people, a costly law, soldiers quartered for a war and
//     unpaid swords sour it; quiet years mend it. A town in a worse mood than the house pulls the house's unrest up towards
//     it, which the existing risings read. Own dice.
(() => {
  let os = SEED * 2311 + 47; const or = () => ((os = (os * 16807) % 2147483647) / 2147483647);
  const KEY = t => /thatched/.test(t) ? 'thatch' : /sick-houses/.test(t) ? 'sickhouse' : /flood mark/.test(t) ? 'floodmark' : /blade/.test(t) ? 'blade' : /register/.test(t) ? 'register' : /working/.test(t) ? 'working' : /stranger/.test(t) ? 'stranger' : 'other';
  const EFFECT = { thatch: .35, sickhouse: .6, floodmark: .4 };
  const COST = { thatch: .3, sickhouse: .15, floodmark: .2, blade: .25, register: .1, working: .15, stranger: .2, other: .1 };
  const live = () => (W.laws || []).filter(l => !l.ended);
  const has = (fac, key) => live().some(l => l.fac === fac && KEY(l.law) === key);
  EXT.lawMult = (pl, key) => (pl && pl.holder && has(pl.holder, key) ? EFFECT[key] || 1 : 1);
  const mood = pl => (pl.mood = pl.mood || 0);
  let idx = 0;
  HOOKS.economy.push(() => {
    // a repealed law comes off the books; a disaster may make a house copy a neighbour's law
    for (; idx < W.facts.length; idx++) { const x = W.facts[idx];
      if (x.verb === 'lawRepealed') { const l = live().find(l => l.law === x.law && l.fac === (P(x.actor) || {}).faction); if (l) { l.ended = W.year; l.how = 'repealed'; } }
      if (['townFire', 'flood', 'sicknessCame'].includes(x.verb) && x.place && W.places[x.place]
        && or() < .3) { const key = x.verb === 'townFire' ? 'thatch' : x.verb === 'flood' ? 'floodmark' : 'sickhouse'; const h = W.places[x.place].holder;
        if (h && W.factions[h] && !has(h, key)) { const nb = live().find(l => KEY(l.law) === key && l.fac !== h && W.factions[l.fac] && EXT.facDist && EXT.facDist(W.factions[h],
          W.factions[l.fac]) <= 2);
          const lead = P(W.factions[h].leader); if (nb && lead && !lead.died) { (W.laws = W.laws || []).push({ fac: h, law: nb.law, y: W.year, by: lead.id, copied: nb.fac });
            fact({ verb: 'lawCopied', actor: lead.id, fac: h, tfac: nb.fac, place: x.place, law: nb.law, size: 2, cause: x.id }); } } } }
    if (W.season !== 4) return;
    // laws: broken, punished or let go
    for (const l of live()) { const f = W.factions[l.fac]; if (!f || f.gone) { l.ended = W.year; l.how = 'gone'; continue; } const k = KEY(l.law);
      const ms = members(f).filter(p => !p.died); const ord = ms.length ? ms.reduce((s, p) => s + p.vals.order, 0) / ms.length : 1;
      if (or() < COST[k] * Math.max(.2, 1.6 - ord)) { const watch = ms.reduce((s, p) => s + (p.retainers || 0), 0) + (f.hired || 0) * .3; const lead = HELP.leaderOf(f);
        if (watch > 12 && lead && lead.vals.order > .9) { l.upheld = (l.upheld || 0) + 1; } else { l.ignored = (l.ignored || 0) + 1; if (l.ignored >= 3 && or() < .5) { l.ended = W.year;
          l.how = 'lapsed'; fact({ verb: 'lawLapsed', fac: f.name, place: f.places[0] || null, law: l.law, size: 2 }); } } }
      for (const n of f.places) { const pl = W.places[n]; if (pl) pl.mood = mood(pl) + COST[k] * .15; } }
    // town moods
    for (const pl of Object.values(W.places)) { if (pl.swallowed || !pl.holder) { pl.mood = 0; continue; } const f = W.factions[pl.holder]; if (!f) continue; let m = mood(pl) * .8;
      if (f.inFamine) m += 1.2; if ((f.taxHike || 0) > W.year) m += .8; if (f.wars.size) m += .3;
      if (EXT.mixOf && f.people) { const s = EXT.mixOf(pl)[f.people] || 0; if (s < .4) m += (.4 - s) * 2; }
      for (let i = W.facts.length - 1; i >= 0 && W.facts[i].y >= W.year; i--) { const x = W.facts[i]; if (x.verb === 'swordsDeserted' && x.fac === f.name) m += .8;
        if (x.verb === 'townSacked' && x.place === pl.name) m += 1; }
      pl.mood = Math.min(8, m); if (pl.mood > (f.unrest || 0)) f.unrest = (f.unrest || 0) + (pl.mood - (f.unrest || 0)) * .3;
        } /* the worst town's mood pulls the house's unrest up, without pinning it */
  });
})();
