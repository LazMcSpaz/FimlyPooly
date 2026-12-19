// Root 6, families (2026-12-18; weak spots 6.1, 6.3).
// 6.1 Children come more often in fed and fortunate houses and less in famine: a famine leaves a small "hungry generation".
// 6.3 A marriage market: a woman of age is matched with the best man available in her own house's faction or in a friendly
//     neighbouring faction, weighed by his family's wealth and standing, the friendship of the two houses and old grudges
//     (which rule a match out). The bride's family pays a dowry (or the groom's a bride price, where the husband joins the wife's
//     family); a match between two factions binds them in trust and moves the joining spouse to the other faction. Own dice.
(() => {
  let ms = SEED * 3929 + 37; const mr = () => ((ms = (ms * 16807) % 2147483647) / 2147483647);
  EXT.birthMult = p => { const f = W.factions[p.faction]; if (!f) return 1; if (f.inFamine) return .4; const sp = (typeof spare === 'function') ? spare(f) : 1;
    return sp > 6 ? 1.12 : sp < 0 ? .7 : 1; };
  const worth = q => (q.coin || 0) / (DAY * 100) + (q.estate || 0) * 2 + (q.role === 'head' ? 4 : 0) + ((W.factions[q.faction] || {}).leader === q.id ? 6 : 0) + (q.retainers || 0) * .3;
  EXT.matchFor = p => { const f = W.factions[p.faction]; const life = PEOPLES[p.people].life;
    const ok = q => q.sex === 'M' && !HELP.married(q) && !q.captive && !q.away && q.house !== p.house && age(q) >= PEOPLES[q.people].adult && age(q) < PEOPLES[q.people].life * .5
      && !(W.factions[q.faction] || {}).player && !q.parents.some(x => p.parents.includes(x));
    const near = q => q.faction === p.faction || (f && W.factions[q.faction] && !W.factions[q.faction].gone && EXT.facDist && EXT.facDist(f, W.factions[q.faction]) <= 2 && peek(p.faction,
      q.faction).griev < 3 && peek(q.faction, p.faction).griev < 3 && !(f.wars && f.wars.has(q.faction)));
    const cands = alive().filter(q => ok(q) && near(q)); if (!cands.length) return null;
    const score = q => worth(q) + (q.faction === p.faction ? 4 : peek(p.faction, q.faction).trust * 1.2) + (q.people === p.people ? 2 : 0) + mr() * 3;
    let best = null, bs = -1e9; for (const q of cands) { const s = score(q); if (s > bs) { bs = s; best = q; } } return best; };
  EXT.wed = (p, m, cust) => { const bride = p, groom = m; const payer = cust === 'husbandJoins' ? groom : bride, payee = cust === 'husbandJoins' ? bride : groom;
    const gift = Math.round(Math.max(0, payer.coin || 0) * .2); if (gift > 0) { payer.coin -= gift; payee.coin = (payee.coin || 0) + gift; }
    if (p.faction !== m.faction) { const a = W.factions[p.faction], b = W.factions[m.faction]; if (a && b) { L(a.name, b.name).trust = Math.min(5, peek(a.name, b.name).trust + .6);
      L(b.name, a.name).trust = Math.min(5, peek(b.name, a.name).trust + .6); }
      const mover = cust === 'husbandJoins' ? m : p, stay = cust === 'husbandJoins' ? p : m; const mf = W.factions[mover.faction];
        const holdsOffice = mf && (mf.leader === mover.id || (mf.council || []).includes(mover.id) || mf.heir === mover.id || (mover.offices || []).length);
        if (!holdsOffice) { mover.faction = stay.faction; mover.place = stay.place; ALIVE = null; } /* a leader or office-holder stays with their own house */
      if (a && b) fact({ verb: 'matchMade', actor: groom.id, target: bride.id, fac: (W.factions[groom.faction] || {}).name,
        tfac: a && b ? (a === W.factions[stay.faction] ? b.name : a.name) : null, place: stay.place, size: 2, gift }); } };
})();
