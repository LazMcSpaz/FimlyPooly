// Realms in the recorded history (Laz, 2026-12-09). The first centuries (worldmap/broad.js) may leave a realm (an empire,
// a crown, a league, a high seat) or two rival realms: an overlord faction and the factions sworn to it, who pay it tribute.
// Nothing dooms a realm and nothing props it up (Laz, 2026-12-18: "if it falls apart, it falls apart"). It takes blows only
// when something real strains it: sworn houses with grudges or hungry years stop paying, a far province rises under one of its
// own, a ruler's death splits it between claimants, an enemy strikes while it is reeling. A realm that weathers these lasts.
// A realm ends when its overlord holds too little of the island; its works are left behind. Own dice.
(() => {
  let rs = SEED * 69313 + 17; const rr = () => ((rs = (rs * 16807) % 2147483647) / 2147483647); const rp = a => a.length ? a[Math.floor(rr() * a.length)] : null;
  W.realms = [];
  if (typeof BROAD === 'undefined' || !BROAD || !BROAD.REALMS) return;
  const facs = () => Object.values(W.factions).filter(f => !f.gone);
  for (const r of BROAD.REALMS) if (W.factions[r.overlord]) W.realms.push({ ...r, since: r.y, lastLeader: W.factions[r.overlord].leader, blows: [] });
  for (const t of BROAD.FEALTY || []) if (W.factions[t.from] && W.factions[t.to] && W.realms.some(r => r.overlord === t.to)) W.tribute.push({ from: t.from, to: t.to, share: .08,
    since: W.year, active: true, kind: 'fealty' });
  const sworn = r => W.tribute.filter(t => t.active && t.to === r.overlord && t.kind === 'fealty').map(t => W.factions[t.from]).filter(f => f && !f.gone);
  const held = () => HELP.liveTowns().length || 1;
  const scale = r => { const o = W.factions[r.overlord]; if (!o || o.gone) return 0; return (o.places.length + sworn(r).reduce((s, f) => s + f.places.length, 0)) / held(); };
  const recent = (verbs, yrs, place) => HELP.recent(verbs, yrs, place);
  const grown = q => q && !q.died && !q.captive && !q.away && age(q) >= PEOPLES[q.people].adult;
  const isHead = q => facs().some(f => f.leader === q.id || f.heir === q.id);
  // a new faction carved out of an old one: the place and its people go with the new leader
  function carve(o, places, lead, name, why) {
    for (const m of [lead]) endOffices(m);
    const f = { name, people: lead.people, gov: 'sole', places: [], tax: 8, food: 3, grain: 0, coin: Math.round(o.coin * .15), goals: [], leader: lead.id, council: [], size: 0,
      wars: new Set(), withheld: {}, foundedY: W.year };
    W.factions[name] = f; o.coin -= f.coin; lead.offices.push('leader');
    for (const pn of places) { const pl = W.places[pn]; o.places = o.places.filter(x => x !== pn); (pl.held = pl.held || []).push({ fac: o.name, until: W.year, how: 'rose' });
      pl.holder = name; pl.lord = lead.id; pl.changedY = W.year; f.places.push(pn); f.size += pl.size || 0; o.size = Math.max(0, (o.size || 0) - (pl.size || 0));
      f.grain += Math.round((o.grain || 0) * .2); o.grain = Math.round((o.grain || 0) * .8); }
    for (const q of alive().filter(q => q.faction === o.name && places.includes(q.place) && !isHead(q))) { q.prevFaction = o.name; q.faction = name; }
    lead.prevFaction = o.name; lead.faction = name; ALIVE = null;
    L(o.name, name).griev = Math.max(peek(o.name, name).griev, 4); L(name, o.name).griev = Math.max(peek(name, o.name).griev, 2);
    for (const x of facs()) if (x !== f && x !== o) { L(x.name, name).trust = 1; L(name, x.name).trust = 1; }
    return f;
  }
  const nameFor = (people, place, kind) => { const opts = kind === 'claim' ? [`the Claimants of ${place}`,
    `the Second Seat of ${place}`] : people === 'Horaro' ? [`the Free Lines of ${place}`,
    `the Risen Lines of ${place}`] : people === 'Qotiro' ? [`the Free Band of ${place}`] : [`the Free Hearths of ${place}`, `the Unbowed Houses of ${place}`, `the Free Houses of ${place}`];
    return opts.find(n => !W.factions[n]) || `the Free Folk of ${place} ${W.year}`; };
  EXT.carve = carve; EXT.nameFor = nameFor; /* also used by the domains (goals_domains.js) when a sworn house breaks away */

  // does an event fall on these towns? a bad harvest can cover the whole island or a quarter of it (2026-12-18)
  // a real succession: the last ruler died or was put out; a council that rotates its chair each year is not a new reign
  const succeeded = (r, o) => o.leader !== r.lastLeader && !(o.gov === 'rotating' && P(r.lastLeader) && P(r.lastLeader).died == null && P(r.lastLeader).faction === o.name);
  const touches = (f, pls) => f.region === 'island' || (f.places || [f.place]).some(n => n && pls.includes(n));
  function end(r, why) { r.ended = W.year; const f = fact({ verb: 'realmEnded', fac: r.overlord, place: r.capital, size: 6, what: r.name, reason: why, title: r.title });
    for (const t of W.tribute.filter(t => t.active && t.to === r.overlord && t.kind === 'fealty')) t.active = false;
    for (const w of (W.works || []).filter(w => w.realm === r.name && w.state === 'inUse' && w.holder === r.overlord)) { w.state = 'left';
      w.layers.push({ y: W.year, t: `left when ${r.name} fell`, fact: f.id }); }
    return f; }

  // why a realm ended, told from the blows it actually took
  function reasonOf(r) { const parts = []; const bf = r.blowFacts || []; const of = k => bf.filter(b => b.k === k);
    const J = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    const short = n => String(n || '').replace(/^the /, '');
    const vb = of('vassalBreaks'), pr = of('provinceRises'), cs = of('claimantSplit'), ns = of('neighbourStrikes');
    if (vb.length) parts.push(vb.length > 2 ? `${vb.length} of its sworn houses had broken away, ${short(vb[0].fac)} first` : `${J(vb.map(b => b.fac))} had stopped kneeling`);
    if (pr.length) parts.push(pr.length > 1 ? `${J(pr.map(b => b.place))} had risen against it` : `${pr[0].place} had risen and gone its own way`);
    if (cs.length) parts.push(`${cs[0].fac} had carved a piece away for a rival claimant`);
    if (ns.length) parts.push(ns.length > 1 ? `${J([...new Set(ns.map(b => b.fac))])} had taken ${J(ns.map(b => b.place))}` : `${ns[0].fac} had taken ${ns[0].place}`);
    if (r.struckBy) parts.unshift(`${r.struckBy} had struck it`);
    return parts.length ? J(parts) : 'it held too little to call itself a realm'; }
  // the moves of the fall
  const MOVES = {
    vassalBreaks: r => { const vs = sworn(r); if (!vs.length || (r.shield || 0) > W.year) return null; const o = W.factions[r.overlord];
      const reel = EXT.reeling && EXT.reeling(r); const v = vs.slice().sort((a, b) => peek(b.name, o.name).griev - peek(a.name, o.name).griev)[0];
        const hungry = recent(['famine', 'sicknessCame', 'badHarvest'], 4).find(f => touches(f, v.places) || f.fac === v.name);
      const vHit = reel && v.places.some(pn => (reel.hit || []).includes(pn));
        const why = vHit ? rp([`could not pay what ${r.capital} asked after ${reel.name}`,
        `had its own dead to bury after ${reel.name}, and sent nothing to ${r.capital}`]) : reel ? `saw ${r.capital} still reeling from ${reel.name}, and stopped sending its due` : W.year - (r.unpaidY ?? -99) <= 5 ? `had seen no gifts from ${r.capital} in years, and stopped sending its own` : hungry ? `would not send another year's due to ${r.capital} in a ${hungry.verb === 'sicknessCame' ? 'sick' : 'hungry'} year` : peek(v.name, o.name).griev >= 3 ? `would no longer kneel to ${o.name}` : rp([`sent the ${r.title}'s envoys back with nothing`, `stopped paying the old due to ${r.capital}`, `kept the spears ${r.capital} asked for at home`]);
      return { w: (1.5 + peek(v.name, o.name).griev * .3) * (reel ? 2 : 1) * (W.year - (r.unpaidY ?? -99) <= 5 ? 1.6 : 1),
        run: () => { const t = W.tribute.find(t => t.active && t.from === v.name && t.to === o.name && t.kind === 'fealty'); if (t) t.active = false;
        L(o.name, v.name).griev += 2; return fact({ verb: 'realmVassalBroke', fac: v.name, tfac: o.name, actor: v.leader, target: o.leader, place: v.places[0], size: 4, what: r.name,
          reason: why, byFac: v.name, harmFaction: o.name, cause: hungry && hungry.id }); } }; },
    provinceRises: r => { const o = W.factions[r.overlord]; if (!o || o.places.length < 2) return null;
      const far = o.places.filter(pn => pn !== r.capital && W.places[pn] && !W.places[pn].swallowed).sort((a, b) => EXT.placeDist(b, r.capital) - EXT.placeDist(a,
        r.capital) || ((W.places[b].people !== o.people) - (W.places[a].people !== o.people)))[0]; if (!far) return null;
      const lead = alive().filter(q => grown(q) && q.faction === o.name && q.place === far && !isHead(q) && !(q.offices || []).includes('leader')).sort((a,
        b) => (b.renown || 0) + b.coin / 1e5 - (a.renown || 0) - a.coin / 1e5)[0]; if (!lead) return null;
      return { w: 1 + EXT.placeDist(far, r.capital) * .3, run: () => { const n = nameFor(lead.people, far); const f = carve(o, [far], lead, n);
        const hard = recent(['famine', 'sicknessCame', 'badHarvest', 'raid', 'flood'], 6, far)[0]; r.usedR = r.usedR || [];
          const pickR = a => { const f = a.filter(x => !r.usedR.includes(x)); const t = rp(f.length ? f : a); r.usedR.push(t); return t; }; const reel = EXT.reeling && EXT.reeling(r);
          const reason = reel && (reel.hit
          || []).includes(far) ? `${far} got no help from ${r.capital} after ${reel.name}, and stopped waiting for it` : W.places[far].people !== o.people ? `the ${W.places[far].people} of ${far} had never thought of themselves as ${o.name}` : hard ? `${far} had paid for ${r.capital}'s wars and got nothing back in the hard year of ${hard.y}` : pickR([...(EXT.placeDist(far, r.capital) >= 3 ? [`${far} was far from ${r.capital}, and its people saw no reason to keep paying`] : []), `${lead.name} had more friends in ${far} than the ${r.title} had`, `${far} had grown rich enough to stand alone`, `the ${r.title}'s men had pressed too many sons of ${far} into the realm's wars`, `${far} had buried too many sons in the ${r.title}'s wars`]);
        return fact({ verb: 'realmProvinceRose', actor: lead.id, fac: n, tfac: o.name, place: far, size: 4, what: r.name, reason, byFac: n, harmFaction: o.name }); } }; },
    claimantSplit: r => { const o = W.factions[r.overlord]; if (!o || o.places.length < 3 || !succeeded(r, o)) return null;
      const claim = alive().filter(q => grown(q) && q.faction === o.name && q.id !== o.leader && (q.offices || []).length && !isHead(q)).sort((a, b) => b.coin - a.coin)[0]
        || alive().filter(q => grown(q) && q.faction === o.name && q.id !== o.leader && !isHead(q) && HELP.leaderOf(o) && q.house === HELP.leaderOf(o).house)[0]; if (!claim) return null;
      const take = o.places.filter(pn => pn !== r.capital).sort((a, b) => EXT.placeDist(a, claim.place) - EXT.placeDist(b, claim.place)).slice(0, Math.max(1, Math.floor((o.places.length - 1) / 2)));
      return { w: 2.5, run: () => { const n = nameFor(claim.people, take[0], 'claim'); if (!take.includes(claim.place)) claim.place = take[0]; const f = carve(o, take, claim, n);
        return fact({ verb: 'realmClaimantSplit', actor: claim.id, target: o.leader, fac: n, tfac: o.name, place: take[0], size: 5, what: r.name, title: r.title,
          reason: `would not accept ${HELP.leaderOf(o) ? full(HELP.leaderOf(o)) : 'the new ruler'} as ${r.title}`, byFac: n, harmFaction: o.name }); } }; },
    // an enemy at the realm's edge strikes while it is weak: a real siege, which may fail
    neighbourStrikes: r => { const o = W.factions[r.overlord]; if (!o || o.places.length < 2) return null;
      const foe = facs().filter(f => f !== o && !sworn(r).includes(f) && f.leader && peek(f.name, o.name).griev >= 2.5 && strength(f) > strength(o) * .5).sort((a, b) => peek(b.name,
        o.name).griev - peek(a.name, o.name).griev)[0]; if (!foe) return null;
      const pn = o.places.filter(x => x !== r.capital && EXT.reachMult(foe, x) > 0).sort((a, b) => EXT.placeDist(a, foe.places[0] || a) - EXT.placeDist(b, foe.places[0] || b))[0];
        if (!pn) return null;
      return { w: (1 + peek(foe.name, o.name).griev * .2) * (EXT.reeling && EXT.reeling(r) ? 2.5 : 1), run: () => { siege(foe, W.places[pn],
        [EXT.reeling && EXT.reeling(r) ? `${r.name} was still reeling from ${EXT.reeling(r).name}` : `${r.name} was weak`]); const f = W.facts[W.facts.length - 1];
        return f && f.verb === 'placeTaken' ? f : { verb: 'missed' }; } }; },
  };

  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const r of W.realms.filter(r => !r.ended && !r.restored)) { const o = W.factions[r.overlord]; /* a realm a hero restores (goals_legends2.js) keeps its own rules */
      if (!o || o.gone) { end(r, `${r.overlord} was no more`); continue; }
      // hard years sour the sworn houses toward the overlord, whose due they still owe
      for (const f of recent(['famine', 'sicknessCame', 'siegeFailed', 'badHarvest', 'flood'], 0)) for (const v of sworn(r)) if (touches(f,
        v.places) || f.fac === v.name || f.fac === o.name) L(v.name, o.name).griev = Math.min(10, peek(v.name, o.name).griev + .6);
      // the capital: a realm that loses its seat moves it while it still holds towns; with none, it has a few years to win one back
      if (W.places[r.capital] && W.places[r.capital].holder !== o.name && !o.places.length && !o.gone && W.year - (r.exileY ?? W.year) < 6) { if (r.exileY == null) { r.exileY = W.year;
        fact({ verb: 'realmSeatLost', fac: o.name, place: r.capital, size: 4, what: r.name, title: r.title, by: W.places[r.capital].holder }); } continue; }
      if (o.places.length) r.exileY = null;
      if (W.places[r.capital] && W.places[r.capital].holder !== o.name) { if (o.places.length) { const old = r.capital;
        r.capital = o.places.slice().sort((a, b) => (W.places[b].size || 0) - (W.places[a].size || 0))[0];
        fact({ verb: 'realmSeatMoved', fac: o.name, place: r.capital, size: 3, what: r.name, from: old }); } else { { const hh = W.places[r.capital].holder; const prior = reasonOf(r);
        end(r, `${hh ? hh + ' held ' + r.capital + ', its seat' : r.capital + ', its seat, stood empty'}${prior !== 'it held too little to call itself a realm' ? ', after ' + prior : ''}`);
        } continue; } }
      if (r.scale0 == null) { r.scale0 = scale(r); r.places0 = o.places.length; r.sworn0 = sworn(r).length; r.lastLeader = o.leader; }
      // what strains it now: a ruler's death, a blow from outside, sworn houses with grudges, hungry years in its lands
      const newRuler = succeeded(r, o);
      const reel = EXT.reeling && EXT.reeling(r); if (reel) r.struckBy = reel.name;
      const sore = sworn(r).reduce((m, v) => Math.max(m, peek(v.name, o.name).griev), 0);
      const lands = [o, ...sworn(r)].flatMap(f => f.places); const hungry = recent(['famine', 'sicknessCame', 'badHarvest'], 2).filter(f => touches(f, lands) || f.fac === o.name).length;
      const angry = sworn(r).filter(v => peek(v.name, o.name).griev > 6).length; /* grievance runs high under any overlord that takes dues; only the bitter count */
      const strain = .012 + (newRuler ? .15 : 0) + (reel ? .4 : 0) + Math.min(3, angry) * .025 + Math.min(3, hungry) * .02;
      if (process.env.DEBUGREALM) console.error('REALM', W.year, r.name, 'new', newRuler, 'reel', !!reel, 'sore', sore.toFixed(1), 'angry', angry, 'hungry', hungry, 'strain',
        strain.toFixed(3), 'sworn', sworn(r).length, 'places', o.places.length);
      if (r.blowYear !== W.year && rr() < strain) {
        const opts = Object.entries(MOVES).map(([k, m]) => { if (r.blows.length && r.blows[r.blows.length - 1] === k && rr() < .7) return null; const c = m(r); return c ? [k, c] : null;
          }).filter(Boolean);
        if (opts.length) { const tw = opts.reduce((s, [, c]) => s + c.w, 0); let x = rr() * tw, ch = opts[0]; for (const o2 of opts) { if ((x -= o2[1].w) < 0) { ch = o2; break;
          } } const f = ch[1].run(); if (f && f.verb !== 'missed') { r.blows.push(ch[0]);
          (r.blowFacts = r.blowFacts || []).push({ k: ch[0], fac: f.fac, tfac: f.tfac, place: f.place, y: W.year }); r.lastBlow = f; r.blowYear = W.year; } }
      }
      r.lastLeader = o.leader;
      // the end: the overlord holds too little, and none are sworn to it
      const sc = scale(r);
      if ((r.blows.length >= 2 && (sc < (r.scale0 || .5) * .5 || (!sworn(r).length && o.places.length <= Math.max(1, Math.floor((r.places0 || 2) / 2)))))) { end(r, reasonOf(r)); continue; }
    }
  });
})();
