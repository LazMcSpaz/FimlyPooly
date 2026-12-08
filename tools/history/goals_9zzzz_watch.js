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
  // how long a wrong keeps pulling: [half-life, after this many years never]. A killing can wait for a child to grow up;
  // a failed theft or a rumour is forgotten within a few years.
  const WRONG_T = { killOpen: [12, 35], killHidden: [12, 35], duelKill: [10, 30], capture: [8, 25], exiled: [8, 25], burned: [8, 25], raid: [4, 12], theft: [3, 10], theftFail: [2, 6], attackFail: [3, 10], blameSpread: [4, 15] };
  const OLD_WRONG = new Set(['killOpen', 'killHidden', 'theft', 'theftFail', 'blameSpread', 'exiled', 'capture', 'raid', 'burned', 'duelKill', 'attackFail']);
  const adultP = p => !p.died && age(p) >= 16 && age(p) < PEOPLES[p.people].life * .85;
  // any open goal a quest can start from counts as a seed, not only grudges (see goals_9zzzzy_hooks.js)
  const SEEDGOAL = new Set(['avenge', 'remove', 'truth', 'seat', 'hush', 'build', 'seek', 'explore', 'teach', 'prophesy', 'love', 'cure', 'slayBeast', 'freeCaptive', 'leverage', 'expose', 'honour', 'returnHome', 'overthrow', 'escapeDebt', 'getObject', 'huntBandit', 'affair']);
  const THEME = { revenge: 'feud & violence', truth: 'crime & secrets', secret: 'crime & secrets', return: 'power & office', seat: 'power & office' };
  const seedsAt = place => { let n = 0;
    for (const p of W.persons.values()) if (!p.died && p.place === place) n += p.goals.filter(g => SEEDGOAL.has(g.type) || g.type.startsWith('life_')).length;
    n += (W.captives || []).map(P).filter(c => c && !c.died && c.captive && kin(c).some(k => !k.died && k.place === place)).length * .5; // a captive whose kin live here
    return n; };
  // how a reason to act weakens with the years: halves every `half` years, never below `floor`
  const fade = (yrs, half, floor = 0) => Math.max(floor, Math.pow(.5, Math.max(0, yrs) / half));
  const want = pl => 1 + Math.min(3, Math.floor((pl.size || 0) / 900));
  // the raw stuff complications are made of: ties across the lines, kindnesses owed, secret orders with a foot in more than one camp.
  // Once a year in the window, if the world is short of any of these, the watchers make one more through things the sim already does.
  let lastC = -1; W.watchC = [];
  HOOKS.economy.push(() => {
    if (W.year < FROM || W.season !== 2 || W.year === lastC) return; lastC = W.year;
    const facs = Object.values(W.factions).filter(f => !f.gone), F = facs.length;
    // 1. marriages across the lines
    const cross = [...W.persons.values()].filter(p => !p.died && p.spouse && P(p.spouse) && !P(p.spouse).died && P(p.spouse).faction !== p.faction).length / 2;
    if (cross < Math.max(2, F)) {
      const single = [...W.persons.values()].filter(p => !p.died && !p.spouse && !p.captive && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55);
      const pairs = []; for (const x of single) for (const y of single) if (x.sex === 'M' && y.sex === 'F' && x.people === y.people && x.faction !== y.faction && Math.abs(age(x) - age(y)) <= 15 && age(x) < PEOPLES[x.people].life * .45 && age(y) < PEOPLES[y.people].life * .45 && !kin(x).some(k => k.id === y.id)) pairs.push([x, y, (x.place === y.place ? 2 : 0) + Math.min(3, peek(x.faction, y.faction).griev)]);
      pairs.sort((a, b) => b[2] - a[2]); const pk = pairs[Math.floor(wr() * Math.min(4, pairs.length))];
      if (pk) { marry(pk[0], pk[1], ['a match made at market, across the old lines', 'a match their families argued over for a year', 'a match made at a feast, against advice', 'a match that surprised both their houses'][Math.floor(wr() * 4)]); W.watchC.push({ y: W.year, kind: 'marriage', a: pk[0].id, b: pk[1].id }); } }
    // 2. kindnesses owed between peoples
    const kind = W.facts.filter(f => ['helpGiven', 'sheltered', 'forgiven', 'healed'].includes(f.verb) && f.y >= W.year - 40).length;
    if (kind < Math.ceil(F / 2)) {
      const needy = facs.filter(f => spare(f) < 1).sort((a, b) => spare(a) - spare(b))[0];
      const giver = needy && facs.filter(f => f !== needy && spare(f) > 1.5 && !needy.wars.has(f.name) && !cutBetween(needy.name, f.name)).sort((x, y) => spare(y) - spare(x))[0];
      if (giver && leaderOf(giver) && leaderOf(needy)) { const lead = leaderOf(giver);
        fact({ verb: 'helpGiven', actor: lead.id, target: needy.leader, place: lead.place, size: 3, tags: 'welcome' });
        const gift = Math.max(0, Math.min(shortfall(needy) * needy.size, (spare(giver) - 1) * giver.size)); giver.grain -= gift; needy.grain += gift; hungerOf(needy);
        L(needy.name, giver.name).debts.push({ what: 'grain', y: W.year }); L(needy.name, giver.name).trust += 1; W.watchC.push({ y: W.year, kind: 'kindness', from: giver.name, to: needy.name }); }
      else { // nobody hungry: a merciful leader lets a small wrong go instead, which leaves the other side in their debt
        const w = W.wrongs.filter(w => w.open && !w.escalated && !['land', 'death'].includes(w.kind) && w.size <= 3 && W.factions[w.to] && !W.factions[w.to].gone && W.factions[w.by] && !W.factions[w.by].gone && W.facts[w.factId] && !['capture', 'hostage'].includes(W.facts[w.factId].verb)).sort((x, y) => leaderOf(W.factions[y.to]).vals.mercy - leaderOf(W.factions[x.to]).vals.mercy)[0];
        if (w) { const a = W.factions[w.to]; fact({ verb: 'forgiven', fac: a.name, tfac: w.by, actor: a.leader, place: P(a.leader).place, size: 3, tags: 'peace', what: wrongText(w), clause: W.facts[w.factId].verb === 'incident', why: [] }); closeWrong(w, 'forgiven'); L(w.by, a.name).trust += 1; W.watchC.push({ y: W.year, kind: 'forgiveness', from: a.name, to: w.by }); } } }
    // 3. secret orders with members on more than one side
    for (const o of W.orders || []) { const ms = [...W.persons.values()].filter(p => !p.died && (p.orders || []).includes(o.name)); const sides = new Set(ms.map(p => p.faction));
      const head = P(o.head); if (sides.size < 2 && head && !head.died && !head.goals.some(g => g.type === 'orderRecruit')) { addGoal(head, 'orderRecruit', null, [`${o.name} needs a foot in another camp`], { urg: 1 }); W.watchC.push({ y: W.year, kind: 'order', order: o.name }); } }
  });
  let last = -1;
  HOOKS.economy.push(() => {
    if (W.year < FROM || W.year === last) return; if (W.season !== 1) return; last = W.year;
    for (const [name, pl] of Object.entries(W.places)) {
      if (!pl.holder || pl.swallowed) continue;
      const have = seedsAt(name), need = want(pl); if (have >= need) continue;
      const folk = [...W.persons.values()].filter(p => p.place === name && adultP(p) && !p.captive && !p.away && p.goals.length < 3 && !W.watch.some(x => x.who === p.id));
      const cands = [];
      for (const p of folk) for (const k of [p.id, ...p.parents, ...((P(p.parents[0]) || { parents: [] }).parents)].filter(Boolean)) {
        // wrongs done to this person, a parent, or a grandparent
        for (const f of W.facts) { if (!OLD_WRONG.has(f.verb) || f.target !== k || f.y > W.year) continue; const [wh, wmax] = WRONG_T[f.verb] || [6, 20]; if (W.year - f.y > wmax) continue;
          const doer = P(f.actor); if (!doer) continue;
          const tgt = !doer.died ? doer : [...doer.children].map(P).find(c => c && !c.died && adultP(c)); if (!tgt || tgt.id === p.id || tgt.faction === p.faction && kin(p).some(x => x.id === tgt.id)) continue;
          if (p.goals.some(g => g.target === tgt.id || g.target === f.id)) continue;
          const knows = p.knows.has(f.id) || f.vis === 'public';
          cands.push({ p, f, tgt, knows, heir: tgt !== doer, age: W.year - f.y, pull: fade(W.year - f.y, wh), w: (k === p.id ? 1 : .7) * fade(W.year - f.y, wh) }); } } // a wrong pulls hardest soon after; an old one only now and then
      // other kinds of unfinished business, so a town's stories aren't all grudges
      for (const p of folk) {
        if (p.exiledFrom && W.factions[p.exiledFrom] && !W.factions[p.exiledFrom].gone && p.faction !== p.exiledFrom && !p.goals.some(g => g.type === 'returnHome')) cands.push({ p, kind: 'return', pull: fade(W.year - (p.exiledY || W.year), 20, .3), w: 1.6 * fade(W.year - (p.exiledY || W.year), 20, .3) });
        const f = W.factions[p.faction], L0 = f && P(f.leader);
        if (f && L0 && L0.id !== p.id && !L0.died && age(L0) > PEOPLES[L0.people].life * .6 && (!f.heir || !P(f.heir) || P(f.heir).died) && p.role === 'head' && !p.goals.some(g => g.type === 'seat')) cands.push({ p, kind: 'seat', w: 1.3 });
        const hidden = W.facts.find(f2 => ['blackmail', 'hushPaid', 'buriedEvidence', 'forgery'].includes(f2.verb) && (f2.target === p.id || f2.actor === p.id) && f2.y >= W.year - 40 && !W.watch.some(x => x.fact === f2.id));
        if (hidden && hidden.target === p.id) cands.push({ p, kind: 'truth2', f: hidden, pull: fade(W.year - hidden.y, 10, .05), w: 1.4 * fade(W.year - hidden.y, 10, .05) }); }
      // live dangers someone here could stand up to: kin held captive, a beast hunting the town, a sickness with no healer
      for (const p of folk) { if (p.goals.some(g => ['freeCaptive', 'slayBeast', 'cure'].includes(g.type))) continue;
        const k = kin(p).find(q => !q.died && q.captive); if (k && !W.watch.some(x => x.kind === 'captive' && x.target === k.id)) { const held = W.year - Math.floor((k.captive.since || W.year * 4) / 4); cands.push({ p, kind: 'captive', theme: 'feud & violence', target: k, pull: fade(held, 6, .3), w: 2 * fade(held, 6, .3) }); } }
      const bst = (W.beasts || []).find(b => !b.dead && !b.asleep && b.tier !== 'lesser' && (b.ground === name || b.lair === name)), bold = bst && folk.filter(p => !p.goals.some(g => g.type === 'slayBeast') && (p.vals.honour > 1.15 || p.guild) && age(p) < PEOPLES[p.people].life * .5);
      if (bold && bold.length) cands.push({ p: bold[0], kind: 'beast', theme: 'beasts & the wild', beast: bst, w: 2.2 });
      const sk = (EXT.sickness || []).find(x => x.place === name && !x.healer), heal = sk && folk.find(p => p.vals.mercy > 1.1 || p.craft === 'healing');
      if (heal) cands.push({ p: heal, kind: 'cure', theme: 'plague & disaster', sick: sk, w: 2.2 });
      // old events someone here could still take up as a goal of their own (a kinsman who vanished, a fire they were blamed for)
      if (EXT.lateLife) for (const x of EXT.lateLife(name, W.year - 40, a => a.length ? a[Math.floor(wr() * a.length)] : undefined)) if (!W.watch.some(y => y.who === x.r.p.id)) cands.push({ p: x.r.p, kind: 'life', life: x, theme: x.d.theme, pull: x.pull, w: 2.4 * x.pull });
      if (!cands.length) continue;
      // prefer a theme this town hasn't had yet, and one the island has had least of
      const done = new Set(W.watch.filter(x => x.place === name).map(x => x.theme)), world = {}; for (const x of W.watch) world[x.theme] = (world[x.theme] || 0) + 1;
      for (const c0 of cands) { c0.kind = c0.kind || (c0.knows ? 'revenge' : 'truth'); c0.theme = c0.theme || THEME[c0.kind]; if (done.has(c0.theme)) c0.w *= .4; c0.w /= 1 + (world[c0.theme] || 0) * .5; }
      cands.sort((a, b) => b.w - a.w); const c = cands[Math.floor(wr() * Math.min(3, cands.length))];
      if (wr() > (c.pull == null ? 1 : c.pull)) continue; // an old reason only sometimes moves anyone
      if (c.kind === 'captive') { if (addGoal(c.p, 'freeCaptive', c.target.id, [`${full(c.target)} held by ${c.target.captive.by}`], { urg: 1, hold: true })) W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'captive', theme: c.theme, target: c.target.id, had: have, need }); continue; }
      if (c.kind === 'beast') { if (addGoal(c.p, 'slayBeast', null, [`${c.beast.name || 'a ' + c.beast.kind} hunts around ${name}`], { beast: c.beast.id, urg: 1, hold: true })) W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'beast', theme: c.theme, beast: c.beast.id, had: have, need }); continue; }
      if (c.kind === 'cure') { if (addGoal(c.p, 'cure', null, [`${c.sick.what} at ${name}`], { causeId: c.sick.cause, sick: c.sick, urg: 1, hold: true })) { c.sick.healer = c.p.id; W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'cure', theme: c.theme, fact: c.sick.cause, had: have, need }); } continue; }
      if (c.kind === 'life') { const x = c.life; if (EXT.beginLife(x.d, c.p, x.r, x.f.id)) W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'life', life: x.d.key, theme: x.d.theme, fact: x.f.id, age: W.year - x.f.y, had: have, need }); continue; }
      if (c.kind === 'return') { addGoal(c.p, 'returnHome', c.p.exiledFrom, [`exiled from ${c.p.exiledFrom} in ${c.p.exiledY}; wants to go home`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'return', theme: 'power & office', had: have, need }); continue; }
      if (c.kind === 'seat') { addGoal(c.p, 'seat', null, [`${W.factions[c.p.faction].name}'s leader is old and has named no heir`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'seat', theme: 'power & office', had: have, need }); continue; }
      if (c.kind === 'truth2') { addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: wants to know who holds the secret over them`], { urg: 1, hold: true }); W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'secret', theme: 'crime & secrets', fact: c.f.id, had: have, need }); continue; }
      if (W.watch.some(x => x.fact === c.f.id)) continue;
      const whose = c.f.target === c.p.id ? 'what was done to them' : `what was done to ${nameOf(c.f.target)}`;
      if (c.knows) { L(c.p.id, c.tgt.id).griev = Math.max(peek(c.p.id, c.tgt.id).griev, 6.5); addGoal(c.p, 'avenge', c.tgt.id, [`${c.f.y}: ${whose}${c.heir ? `, done by ${full(c.tgt)}'s parent ${nameOf(c.f.actor)}` : ''}; taken up again in ${W.year}`], { causeId: c.f.id, urg: 1, hold: true }); }
      else addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: never learned who was behind ${whose}`], { urg: 1, hold: true });
      W.watch.push({ y: W.year, place: name, who: c.p.id, kind: c.knows ? 'revenge' : 'truth', theme: c.knows ? 'feud & violence' : 'crime & secrets', fact: c.f.id, target: c.tgt.id, age: c.age, had: have, need });
    }
  });
})();
