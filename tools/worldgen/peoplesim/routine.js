// Routine thinning: before the timeline is written, repeats of everyday events go quiet (the log keeps them all).
// For each routine kind of event, a line is shown the first time for its subject, then again only after a gap of years,
// or when something makes it matter (a big famine, grain on credit, a refusal between feuding sides).
function thin(W) {
  const pair = f => [f.fac || '', f.tfac || ''].join('|');
  const RULES = {
    rationing: { key: f => f.fac, gap: 25 },
    helpGiven: { key: pair, gap: 20 },
    helpRefused: { key: pair, gap: 12 },
    famine: { key: f => f.fac, gap: 8 },
    famineEnd: { key: f => f.fac, gap: 0, keep: f => (f.amount || 0) >= 400 },
    tradeGrain: { key: pair, gap: 25 },
    badHarvest: { key: f => f.region || 'x', gap: 6 },
    murrain: { key: f => f.region || 'x', gap: 8 },
    craftSpread: { key: f => f.place + f.craft, gap: 10 },
    matchMade: { key: f => [f.fac, f.tfac].sort().join('|'), gap: 5 },
    peoplesUneasy: { key: f => f.place, gap: 12 },
    shipCame: { key: f => f.place, gap: 8 },
    fieldsCleared: { key: f => f.place, gap: 10 },
    swordsHired: { key: f => f.fac, gap: 4 },
    swordsLetGo: { key: f => f.fac, gap: 6 },
    hoardLeft: { key: f => f.place + f.how, gap: 4 },
    blight: { key: f => f.region + f.what, gap: 6 },
    orchardsBurned: { key: f => f.place, gap: 10 },
    grainDear: { key: f => f.region || 'island', gap: 8 },
    goodsBought: { key: f => f.fac + f.tfac + f.what, gap: 15 },
    goodsShort: { key: f => f.fac + f.what, gap: 10 },
    goodsRefused: { key: f => f.fac + f.tfac + f.what, gap: 8 },
    wallsDecayed: { key: f => f.place, gap: 15 },
    herdsEaten: { key: f => f.fac, gap: 10 },
    seat: { key: f => f.fac + (f.how || ''), gap: 25, only: f => f.how === 'rotating' },
    heirNamed: { key: f => f.fac, gap: 20, only: (f, P) => { const h = P(f.target); const fa = W.factions[f.fac]; return !!h && (h.parents.includes(f.actor) || (fa && fa.gov === 'council')); } },
    incident: { key: f => pair(f) + (f.kind || ''), gap: 8 },
    raidFail: { key: f => f.fac, gap: 8 },
    joinedOrder: { key: f => f.fac, gap: 12 },
    feast: { key: f => f.fac, gap: 12 },
    showOfStrength: { key: f => f.fac, gap: 12 },
    buildHall: { key: f => f.fac, gap: 12 },
    taxRaised: { key: f => f.fac, gap: 10 },
    appeased: { key: f => f.fac, gap: 10 },
    priceRise: { key: () => 'x', gap: 10 },
    omen: { key: f => f.fac || 'x', gap: 12 },
    withhold: { key: pair, gap: 10 },
    withdrew: { key: pair, gap: 10 },
    healed: { key: f => f.actor, gap: 15 },
    debtCalled: { key: pair, gap: 15 },
    rebellionCrushed: { key: f => f.fac, gap: 12 },
    cattleRaidFail: { key: pair, gap: 12 },
    cattleRaid: { key: pair, gap: 6 },
    drivenOut: { key: f => f.fac, gap: 25 },
    migration: { key: pair, gap: 12 },
    objectShown: { key: f => f.fac, gap: 25 },
    rewarded: { key: f => f.fac, gap: 20 },
    helpRefusedX: { key: pair, gap: 12 },
  };
  RULES.showOfStrength.gap = 25; RULES.feast.gap = 20;
  RULES.tradeGrain = { key: f => f.fac, gap: 25 }; RULES.helpGiven = { key: f => f.fac, gap: 25 }; RULES.helpRefused = { key: f => f.fac, gap: 25 }; RULES.rationing.gap = 50;
    RULES.raidFail.gap = 15; RULES.debtCalled = { key: f => f.fac, gap: 25 }; RULES.tradeGrain.gap = 35; RULES.grainOnCredit = { key: f => f.fac, gap: 25 };
  RULES.beastChampion = { key: f => f.fac + ':' + f.actor, gap: 15, only: f => f.size <= 2 && !f.dead };
  RULES.plunder = { key: pair, gap: 5 };
  RULES.guildCrime = { key: f => (f.guild || '') + '|' + (f.tfac || ''), gap: 15, only: f => (f.size || 0) <= 3 };
  RULES.spreadWord = { key: f => (f.fac || '') + '|' + (f.place || ''), gap: 15 };
  // never thin an event that a later shown event answers or claims for (letting it go, or a paid claim, don't count):
  // otherwise the reader meets an answer to something they never saw
  const answered = new Set();
  for (const f of W.facts) { if (['forgiven', 'claimPaid'].includes(f.verb)) continue; if (f.answers != null && W.wrongs[f.answers]) answered.add(W.wrongs[f.answers].factId);
    if (f.cause != null && f.verb !== 'died') answered.add(f.cause); }
  const last = {};
  // the deaths of minor people (no office, no renown, not a legend, not an heir or house head) go quiet
  const heirs = new Set(W.facts.filter(f => f.verb === 'heirNamed').map(f => f.target)); const named = new Set();
    for (const f of W.facts) if (f.size >= 4 && !f.quiet) { if (f.actor) named.add(f.actor); if (f.target) named.add(f.target); }
  for (const f of W.facts) { if (f.verb !== 'died' || f.quiet) continue; const p = W.persons.get(f.actor); if (heirs.has(f.actor) || named.has(f.actor)) continue; if (!p) continue;
    const snap = f.snap && f.snap.actor; if (p.legend || (p.renown || 0) >= 2 || (p.dread || 0) >= 2 || (snap && snap.leader) || p.role === 'head') continue; f.quiet = true; f.thinned = true; }
  // a seat line straight after the same person rose to head the faction says the same thing twice
  for (let i = 1; i < W.facts.length; i++) { const f = W.facts[i]; if (f.verb !== 'seat' || f.quiet) continue; for (let j = i - 1; j >= Math.max(0, i - 6); j--) { const g = W.facts[j];
    if (g.verb === 'rise' && g.actor === f.actor && g.y === f.y) { f.quiet = true; break; } } }
  const famStart = {};
  const famFact = {};
  for (const f of W.facts) { if (f.verb === 'famine' && famStart[f.fac] == null) { famStart[f.fac] = f.y; famFact[f.fac] = f;
    } if (f.verb === 'famineEnd') { f.lasted = f.y - (famStart[f.fac] ?? f.y); const st = famFact[f.fac]; if (st) { st.lasted = (st.lasted || 0) + f.lasted;
    st.dead = (st.dead || 0) + (f.amount || 0); st.ended = true; } delete famStart[f.fac]; delete famFact[f.fac]; } }
  RULES.famineEnd.keep = f => (f.amount || 0) >= 400 || (f.lasted || 0) >= 2;
  for (const f of W.facts) {
    const r = RULES[f.verb]; if (!r || f.quiet) continue;
    if (r.only && !r.only(f, id => W.persons.get(id))) continue; /* the rule only covers the routine cases */
    if (r.keep && r.keep(f)) continue;
    if (answered.has(f.id)) { last[f.verb + ':' + r.key(f)] = f.y; continue; }
    const k = f.verb + ':' + r.key(f);
    if (last[k] != null && (r.gap === 0 || f.y - last[k] < r.gap)) { f.quiet = true; f.thinned = true; continue; }
    if (r.gap === 0) { f.quiet = true; f.thinned = true; continue; }
    last[k] = f.y;
  }
  const seenInc = {}; for (const f of W.facts) { if (f.verb !== 'incident' || f.quiet) continue; const k = pair(f) + '|' + (f.text || '') + '|' + (f.place || '');
    if (seenInc[k] != null && f.y - seenInc[k] <= 6) f.again = true; seenInc[k] = f.y; }
  for (const f of W.facts) { if (f.quiet || f.cause == null) continue; const c = W.facts[f.cause]; if (c && c.thinned && ['forgiven', 'claimPaid'].includes(f.verb)) { f.quiet = true;
    f.thinned = true; } }
  // a death is worth a line only if the reader has met the person: someone named in no other shown line, who held no seat, goes quiet
  const met = new Set(); for (const f of W.facts) { if (f.quiet || f.verb === 'died') continue; for (const k of ['actor', 'target', 'other', 'shown']) if (f[k]) met.add(f[k]); }
  for (const f of W.facts) { if (f.verb !== 'died' || f.quiet) continue; const p = W.persons.get(f.actor); if (!p || p.legend || met.has(f.actor) || (f.snap.actor || {}).leader) continue;
    f.quiet = true; f.thinned = true; }
}
module.exports = { thin };
