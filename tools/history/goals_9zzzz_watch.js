// Story watchers (WATCH=1). Active only in the last five years of the history, so everything before stays identical.
// Each season they look at every town for story seeds already forming (someone set on revenge, someone seeking a
// hidden truth, an exile, a captive, a rival for a seat). A town with fewer seeds than its size calls for gets a nudge:
// one resident whose kin suffered an old wrong takes it up again, as revenge if they know who did it, or as a hunt for
// the truth if they don't. Nudges only use goals the sim already has, so the sim decides what happens next.
// They draw on wrongs of any age, so a killing from 60 years ago can come back through a grandchild.
(() => {
  if (!process.env.WATCH) return;
  const FROM = END - 4;
  let wseed = SEED * 7919 + 17; const wr = () => ((wseed = (wseed * 16807) % 2147483647) / 2147483647); // own dice: never moves the sim's rolls
  W.watch = [];
  const OLD_WRONG = new Set(['killOpen', 'killHidden', 'theft', 'theftFail', 'blameSpread', 'exiled', 'capture', 'raid', 'burned', 'duelKill', 'attackFail']);
  const adultP = p => !p.died && age(p) >= 16 && age(p) < PEOPLES[p.people].life * .85;
  const seedsAt = place => { let n = 0;
    for (const p of W.persons.values()) if (!p.died && p.place === place) n += p.goals.filter(g => ['avenge', 'remove', 'truth', 'seat', 'hush'].includes(g.type)).length;
    n += (W.captives || []).filter(c => c.place === place || (P(c.id) && P(c.id).place === place)).length * .5;
    return n; };
  const want = pl => 1 + Math.min(3, Math.floor((pl.size || 0) / 900));
  let last = -1;
  HOOKS.economy.push(() => {
    if (W.year < FROM || W.year === last) return; if (W.season !== 1) return; last = W.year;
    for (const [name, pl] of Object.entries(W.places)) {
      if (!pl.holder || pl.swallowed) continue;
      const have = seedsAt(name), need = want(pl); if (have >= need) continue;
      const folk = [...W.persons.values()].filter(p => p.place === name && adultP(p) && p.goals.length < 3 && !W.watch.some(x => x.who === p.id));
      const cands = [];
      for (const p of folk) for (const k of [p.id, ...p.parents, ...((P(p.parents[0]) || { parents: [] }).parents)].filter(Boolean)) {
        // wrongs done to this person, a parent, or a grandparent
        for (const f of W.facts) { if (!OLD_WRONG.has(f.verb) || f.target !== k || f.y > W.year - 2) continue;
          const doer = P(f.actor); if (!doer) continue;
          const tgt = !doer.died ? doer : [...doer.children].map(P).find(c => c && !c.died && adultP(c)); if (!tgt || tgt.id === p.id || tgt.faction === p.faction && kin(p).some(x => x.id === tgt.id)) continue;
          if (p.goals.some(g => g.target === tgt.id || g.target === f.id)) continue;
          const knows = p.knows.has(f.id) || f.vis === 'public';
          cands.push({ p, f, tgt, knows, heir: tgt !== doer, age: W.year - f.y, w: (k === p.id ? 1 : .7) * (1 + Math.min(3, (W.year - f.y) / 20)) }); } }
      // other kinds of unfinished business, so a town's stories aren't all grudges
      for (const p of folk) {
        if (p.exiledFrom && W.factions[p.exiledFrom] && !W.factions[p.exiledFrom].gone && p.faction !== p.exiledFrom && !p.goals.some(g => g.type === 'returnHome')) cands.push({ p, kind: 'return', w: 1.6 });
        const f = W.factions[p.faction], L0 = f && P(f.leader);
        if (f && L0 && L0.id !== p.id && !L0.died && age(L0) > PEOPLES[L0.people].life * .6 && (!f.heir || !P(f.heir) || P(f.heir).died) && p.role === 'head' && !p.goals.some(g => g.type === 'seat')) cands.push({ p, kind: 'seat', w: 1.3 });
        const hidden = W.facts.find(f2 => ['blackmail', 'hushPaid', 'buriedEvidence', 'forgery'].includes(f2.verb) && (f2.target === p.id || f2.actor === p.id) && f2.y >= W.year - 40 && !W.watch.some(x => x.fact === f2.id));
        if (hidden && hidden.target === p.id) cands.push({ p, kind: 'truth2', f: hidden, w: 1.4 }); }
      if (!cands.length) continue;
      // prefer a kind this town hasn't had yet
      const done = new Set(W.watch.filter(x => x.place === name).map(x => x.kind));
      for (const c0 of cands) { c0.kind = c0.kind || (c0.knows ? 'revenge' : 'truth'); if (done.has(c0.kind)) c0.w *= .4; }
      cands.sort((a, b) => b.w - a.w); const c = cands[Math.floor(wr() * Math.min(3, cands.length))];
      if (c.kind === 'return') { addGoal(c.p, 'returnHome', c.p.exiledFrom, [`exiled from ${c.p.exiledFrom} in ${c.p.exiledY}; wants to go home`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'return', had: have, need }); continue; }
      if (c.kind === 'seat') { addGoal(c.p, 'seat', null, [`${W.factions[c.p.faction].name}'s leader is old and has named no heir`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'seat', had: have, need }); continue; }
      if (c.kind === 'truth2') { addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: wants to know who holds the secret over them`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'secret', fact: c.f.id, had: have, need }); continue; }
      if (W.watch.some(x => x.fact === c.f.id)) continue;
      const whose = c.f.target === c.p.id ? 'what was done to them' : `what was done to ${nameOf(c.f.target)}`;
      if (c.knows) { L(c.p.id, c.tgt.id).griev = Math.max(peek(c.p.id, c.tgt.id).griev, 6.5); addGoal(c.p, 'avenge', c.tgt.id, [`${c.f.y}: ${whose}${c.heir ? `, done by ${full(c.tgt)}'s parent ${nameOf(c.f.actor)}` : ''}; taken up again in ${W.year}`], { causeId: c.f.id, urg: 1, hold: true }); }
      else addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: never learned who was behind ${whose}`], { urg: 1, hold: true });
      W.watch.push({ y: W.year, place: name, who: c.p.id, kind: c.knows ? 'revenge' : 'truth', fact: c.f.id, target: c.tgt.id, age: c.age, had: have, need });
    }
  });
})();
