// The fates (also called the watchers). Their job: keep the world interesting and full of rich stories with real stakes,
// payoffs and consequences, so the player arrives into a world already in motion. They watch AND nudge, but only through
// what the sim already does, and only in ways that fit the people involved: an urgent response soon after its cause,
// a slow one later, and now and then an old matter revived by someone new with a reason of their own.
// Story watchers (WATCH=1). Active only in the last five years of the history, so everything before stays identical.
// Each season they look at every town for story seeds already forming (someone set on revenge, someone seeking a
// hidden truth, an exile, a captive, a rival for a seat). A town with fewer seeds than its size calls for gets a nudge:
// one resident whose kin suffered an old wrong takes it up again, as revenge if they know who did it, or as a hunt for
// the truth if they don't. Nudges only use goals the sim already has, so the sim decides what happens next.
// They draw on wrongs of any age, so a killing from 60 years ago can come back through a grandchild.
(() => {
  if (!process.env.WATCH) return;
  const FROM = END - 4;
  let wseed = SEED * 7919 + 17; const wr = () => ((wseed = (wseed * 16807) % 2147483647) / 2147483647); /* own dice: never moves the sim's rolls */
  W.watch = [];
  // how long a wrong keeps pulling: [half-life, after this many years never]. A killing can wait for a child to grow up;
  // a failed theft or a rumour is forgotten within a few years.
  const WRONG_T = { killOpen: [12, 35], killHidden: [12, 35], duelKill: [10, 30], capture: [8, 25], exiled: [8, 25], burned: [8, 25], raid: [4, 12], theft: [3, 10], theftFail: [2, 6],
    attackFail: [3, 10], blameSpread: [4, 15] };
  const OLD_WRONG = new Set(['killOpen', 'killHidden', 'theft', 'theftFail', 'blameSpread', 'exiled', 'capture', 'raid', 'burned', 'duelKill', 'attackFail']);
  const adultP = p => !p.died && age(p) >= 16 && age(p) < PEOPLES[p.people].life * .75; /* nobody near the end of life is set on a new course */
  // any open goal a quest can start from counts as a seed, not only grudges (see goals_hooks.js)
  const SEEDGOAL = new Set(['avenge', 'remove', 'truth', 'seat', 'hush', 'build', 'seek', 'explore', 'teach', 'prophesy', 'love', 'cure', 'slayBeast', 'freeCaptive', 'leverage', 'expose',
    'honour', 'returnHome', 'overthrow', 'escapeDebt', 'getObject', 'huntBandit', 'affair']);
  const THEME = { revenge: 'feud & violence', truth: 'crime & secrets', secret: 'crime & secrets', return: 'power & office', seat: 'power & office' };
  const seedsAt = place => { let n = 0;
    for (const p of W.persons.values()) if (!p.died && p.place === place) n += p.goals.filter(g => SEEDGOAL.has(g.type) || g.type.startsWith('life_')).length;
    n += (W.captives || []).map(P).filter(c => c && !c.died && c.captive && kin(c).some(k => !k.died && k.place === place)).length * .5; /* a captive whose kin live here */
    return n; };
  // how a reason to act weakens with the years: halves every `half` years, never below `floor`
  const fade = (yrs, half, floor = 0) => Math.max(floor, Math.pow(.5, Math.max(0, yrs) / half));
  const NOT_FATED = new Set(['leaveMarriage', 'secretAffair']); /* a marriage breaks, or an affair starts, from what happens to people, not by the fates' design */
  const CAP = { hermit: 1, greatFeast: 2 }; /* a few ambitions read oddly in bunches */
  const want = pl => 2 + Math.min(3, Math.floor((pl.size
    || 0) / 800)); /* 2 in a hamlet, up to 5 in a city (one fewer than before 2026-12-18: goals_memory.js also revives old wrongs through the history) // the fates aim for a town full of stories: 2 in a hamlet, up to 6 in a city */
  // the raw stuff complications are made of: ties across the lines, kindnesses owed, secret orders with a foot in more than one camp.
  // Once a year in the window, if the world is short of any of these, the watchers make one more through things the sim already does.
  let lastC = -1; W.watchC = [];
  HOOKS.economy.push(() => {
    if (W.year < FROM || W.season !== 2 || W.year === lastC) return; lastC = W.year;
    const facs = Object.values(W.factions).filter(f => !f.gone), F = facs.length;
    // 1. marriages across the lines
    const cross = [...W.persons.values()].filter(p => HELP.married(p) && P(p.spouse).faction !== p.faction).length / 2;
    if (cross < Math.max(2, F)) {
      const single = [...W.persons.values()].filter(p => !p.died && !HELP.married(p) && !p.captive && !p.goals.some(g => g.hold || g.watchHold || g.type === 'love' || g.type === 'marry'
        || (g.life && /winBack|matchmaker/.test(g.life))) && !W.facts.some(f => f.actor === p.id && ['vowedAlone', 'secretLove', 'loveForbidden',
        'elope'].includes(f.verb) && W.year - f.y <= 10) && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .55);
      const pairs = []; for (const x of single) for (const y of single) if (x.sex === 'M' && y.sex === 'F' && x.people === y.people && x.faction !== y.faction
        && Math.abs(age(x) - age(y)) <= 15 && age(x) < PEOPLES[x.people].life * .45 && age(y) < PEOPLES[y.people].life * .45 && !kin(x).some(k => k.id === y.id)) pairs.push([x, y,
        (x.place === y.place ? 2 : 0) + Math.min(3, peek(x.faction, y.faction).griev)]);
      pairs.sort((a, b) => b[2] - a[2]); const pk = pairs[Math.floor(wr() * Math.min(4, pairs.length))];
      if (pk) { marry(pk[0], pk[1], ['a match made at market, across the old lines', 'a match their families argued over for a year', 'a match made at a feast, against advice',
        'a match that surprised both their houses'][Math.floor(wr() * 4)]); W.watchC.push({ y: W.year, kind: 'marriage', a: pk[0].id, b: pk[1].id }); } }
    // 2. kindnesses owed between peoples
    const kind = HELP.recent(['helpGiven', 'sheltered', 'forgiven', 'healed'], 40).length;
    if (kind < Math.ceil(F / 2)) {
      const needy = facs.filter(f => spare(f) < 1).sort((a, b) => spare(a) - spare(b))[0];
      const giver = needy && facs.filter(f => f !== needy && spare(f) > 1.5 && !needy.wars.has(f.name) && !cutBetween(needy.name, f.name)).sort((x, y) => spare(y) - spare(x))[0];
      if (giver && leaderOf(giver) && leaderOf(needy)) { const lead = leaderOf(giver);
        fact({ verb: 'helpGiven', actor: lead.id, target: needy.leader, place: lead.place, size: 3, tags: 'welcome' });
        const gift = Math.max(0, Math.min(shortfall(needy) * needy.size, (spare(giver) - 1) * giver.size)); giver.grain -= gift; needy.grain += gift; hungerOf(needy);
        L(needy.name, giver.name).debts.push({ what: 'grain', y: W.year }); L(needy.name, giver.name).trust += 1; W.watchC.push({ y: W.year, kind: 'kindness', from: giver.name, to: needy.name }); }
      else { /* nobody hungry: a merciful leader lets a small wrong go instead, which leaves the other side in their debt */
        const w = W.wrongs.filter(w => w.open && !w.escalated && !['land',
          'death'].includes(w.kind) && w.size <= 3 && W.factions[w.to] && !W.factions[w.to].gone && W.factions[w.by] && !W.factions[w.by].gone && W.facts[w.factId] && !['capture',
          'hostage'].includes(W.facts[w.factId].verb)).sort((x, y) => leaderOf(W.factions[y.to]).vals.mercy - leaderOf(W.factions[x.to]).vals.mercy)[0];
        if (w && HELP.leaderOf(W.factions[w.to])) { const a = W.factions[w.to];
          fact({ verb: 'forgiven', fac: a.name, tfac: w.by, actor: a.leader, place: HELP.leaderOf(a).place, size: 3, tags: 'peace', what: wrongText(w),
          clause: W.facts[w.factId].verb === 'incident', why: [] }); closeWrong(w, 'forgiven'); L(w.by, a.name).trust += 1;
          W.watchC.push({ y: W.year, kind: 'forgiveness', from: a.name, to: w.by }); } } }
    // 3. secret orders with members on more than one side
    for (const o of W.orders || []) { const ms = [...W.persons.values()].filter(p => !p.died && (p.orders || []).includes(o.name)); const sides = new Set(ms.map(p => p.faction));
      const head = P(o.head); if (sides.size < 2 && head && !head.died && !head.goals.some(g => g.type === 'orderRecruit')) { addGoal(head, 'orderRecruit', null,
        [`${o.name} needs a foot in another camp`], { urg: 1 }); W.watchC.push({ y: W.year, kind: 'order', order: o.name }); } }
  });
  // The fates. Time weakens a person's own pull toward an old matter, but someone new can still take it up for a reason of
  // their own: a young upstart reclaiming the family's lost land or heirloom, landless families resettling a town left empty,
  // a mage studying a working that failed long ago, a learned elder chasing an old mystery, a hunter seeking a sleeping legend.
  // Only matters at least ten years old (younger ones belong to the people they happened to).
  const young = p => age(p) < PEOPLES[p.people].life * .4, bold = p => p.vals.honour > 1.1 || p.defiance > 1.05,
    isMage = p => p.guild && (W.guilds || []).some(g => g.name === p.guild && g.kind === 'magic');
  const pick2 = a => a.length ? a[Math.floor(wr() * a.length)] : null;
  const lived = (p, k) => (p.livedKeys || []).includes(k) || p.goals.some(g => g.life === k);
  const rv = (p, key, what, f, target, theme) => { const d = EXT.lifeDef(key);
    return d && !lived(p, key) ? { p, kind: 'life', revival: true, life: { d, r: { p, what, target }, f }, theme: d.theme, pull: key === 'reattempt' ? .15 : .35,
    w: key === 'reattempt' ? .6 : 1.2 } : null; }; /* old failed workings are many; keep them from crowding out the rest */
  const emptySince = n => { let y = null; for (const f of W.facts) if (f.place === n && ['placeAbandoned', 'placeLost'].includes(f.verb)) y = f; return y; };
  W.fatesRevive = wr() < .6; /* some islands get no revival at all */
  const settledLand = s => W.facts.some(x => /^(restoreHouse(Saved|Restored)|reclaim(Bought|Claimed))$/.test(x.verb) && (x.target === s.id || (x.what || '').includes(s.name)));
  const backHome = (what, fac, y) => y != null && HELP.recent(null, W.year - y).some(x => /^(recover(Bought|Took)|reclaim(Bought|Claimed)|objectReturned)$/.test(x.verb) && x.what === what);
  const explained = f => W.facts.some(x => ['mysteryExplained', 'foundAlive', 'foundDead'].includes(x.verb) && x.cause != null && W.facts[x.cause] && W.facts[x.cause].cause === f.id);
  const quietSince = (n, y) => !HELP.recent(null, W.year - y, n).some(x => x.y > y && !/^(zone|swallow|legend|beast|lesser)/.test(x.verb)); /* nobody has done anything there since */
  const dist = (a, b) => { const A = W.places[a], B = W.places[b]; return A && B && A.x != null ? Math.hypot(A.x - B.x, A.y - B.y) : 999; };
  const fit = p => age(p) < PEOPLES[p.people].life * .75; /* not on their last legs */
  function revivals(name, folk) { const out = [], old = f => f && W.year - f.y >= 10; folk = folk.filter(fit);
    for (const p of folk) {
      // the family's land, sold by a parent or grandparent and never bought back
      if (young(p) && bold(p)) for (const f of W.facts) if (f.verb === 'estateSold' && old(f)) { const s = P(f.actor);
        if (s && !settledLand(s) && (p.parents.includes(s.id) || p.parents.some(x => (P(x) || { parents: [] }).parents.includes(s.id)))) { const c = rv(p, 'reclaim',
        `the land ${s.name} sold in ${f.y}`, f); if (c) out.push(c); } }
      // an heirloom made by their own people, taken long ago, known of, and not yet back home
      if (young(p) && bold(p)) for (const f of W.facts) if ((f.verb === 'objectTaken' || f.verb === 'objectStolen') && old(f) && f.what && (f.vis === 'public'
        || p.knows.has(f.id))) { const o = (W.objects || []).find(o => o.name === f.what);
        if (o && o.origin === p.faction && o.holderFac !== p.faction && !o.forged && !W.facts.some(x => x.verb === 'deedRuling' && x.what === o.name && x.forged) && !backHome(o.name,
          p.faction, f.y)) { const c = rv(p, 'reclaim', `${o.name}, taken from ${p.faction} in ${f.y}`, f); if (c) out.push(c); } }
      // a working that failed long ago
      if (isMage(p)) for (const f of W.facts) if ((f.verb === 'workingWentWrong' || f.verb === 'workingFailed') && old(f) && f.what && f.actor !== p.id) { const c = rv(p, 'reattempt',
        `the working ${f.what}, which ${f.verb === 'workingWentWrong' ? 'went wrong' : 'failed'} at ${f.place} in ${f.y}`, f); if (c) out.push(c); }
      // a strangeness here that no one ever explained (the event itself, not the day someone gave up on it)
      if (!young(p) && (p.vals.order > 1.15 || p.people === 'Tadoro' || isMage(p))) for (const f of W.facts) if ((f.verb === 'strangeLights' || f.verb === 'omenSeen') && f.place === name
        && old(f) && !explained(f)) {
        const what = f.verb === 'strangeLights' ? `the lights ${f.where || ''} first seen in ${f.y}`.replace('  ', ' ') : `the omen of ${f.y}, the year ${f.what}`;
          const c = rv(p, 'oldMystery', what, f); if (c) out.push(c); }
      // a legend asleep near here for a generation
      if (young(p) && p.vals.honour > 1.15) for (const b of W.beasts || []) if (b.tier === 'legend' && b.asleep && W.year - b.asleep >= 15 && (b.lair === name
        || b.ground === name)) { const f = W.facts.filter(x => x.verb === 'legendSlept' && x.beastId === b.id).pop();
        if (f) { const c = rv(p, 'wakeHunt', `${b.name}, asleep since ${b.asleep}`, f); if (c) out.push(c); } }
    }
    // the nearest town left empty (abandoned, not swallowed) for fifteen years or more, and families here with no land of their own
    const empty = Object.values(W.places).filter(pl => !pl.holder && !pl.swallowed).map(pl => ({ pl,
      e: emptySince(pl.name) })).filter(x => x.e && W.year - x.e.y >= 15 && quietSince(x.pl.name, x.e.y)).sort((a, b) => dist(name, a.pl.name) - dist(name, b.pl.name))[0];
    if (empty) { const lead = pick2(folk.filter(p => !young(p) && p.defiance > 1.05 && (p.movedY || (W.factions[p.faction] || { places: [1, 1] }).places.length <= 1)));
      if (lead) { const c = rv(lead, 'resettle', `${empty.pl.name}, empty since ${empty.e.y}`, empty.e); if (c) out.push(c); } }
    return out; }
  let last = -1;
  HOOKS.economy.push(() => {
    if (W.year < FROM || W.season % 2 === 0 || last === W.year * 4 + W.season) return; last = W.year * 4 + W.season; /* spring and autumn */
    // spread the fates' hand over the five years: a few towns a season, in a different order each time
    const order = Object.entries(W.places).map(e => [e, wr()]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
      let budget = Math.max(2, Math.ceil(order.filter(([, pl]) => pl.holder && !pl.swallowed).length / 3));
    let seen = W.watch.length;
    for (const [name, pl] of order) { budget -= W.watch.length - seen; seen = W.watch.length; if (budget <= 0) break; /* only nudges that happened use up the season */
      if (!pl.holder || pl.swallowed) continue;
      const have = seedsAt(name), need = want(pl); if (have >= need) continue;
      const folk = [...W.persons.values()].filter(p => p.place === name && adultP(p) && !p.captive && !p.away && p.goals.length < 3 && !W.watch.some(x => x.who === p.id));
      const cands = [];
      for (const p of folk) for (const k of [p.id, ...p.parents, ...((P(p.parents[0]) || { parents: [] }).parents)].filter(Boolean)) {
        // wrongs done to this person, a parent, or a grandparent
        for (const f of W.facts) { if (!OLD_WRONG.has(f.verb) || f.target !== k || f.y > W.year) continue; const [wh, wmax] = WRONG_T[f.verb] || [6, 20]; if (W.year - f.y > wmax) continue;
          const doer = P(f.actor); if (!doer) continue;
          const tgt = !doer.died ? doer : [...doer.children].map(P).find(c => c && !c.died && adultP(c));
            if (!tgt || tgt.id === p.id || tgt.faction === p.faction && kin(p).some(x => x.id === tgt.id)) continue;
          if (p.goals.some(g => g.target === tgt.id || g.target === f.id)) continue;
          const knows = p.knows.has(f.id) || f.vis === 'public';
          cands.push({ p, f, tgt, knows, heir: tgt !== doer, age: W.year - f.y, pull: fade(W.year - f.y, wh), w: (k === p.id ? 1 : .7) * fade(W.year - f.y, wh) });
            } } /* a wrong pulls hardest soon after; an old one only now and then */
      // other kinds of unfinished business, so a town's stories aren't all grudges
      for (const p of folk) {
        if (p.exiledFrom && W.factions[p.exiledFrom] && !W.factions[p.exiledFrom].gone && p.faction !== p.exiledFrom && !p.goals.some(g => g.type === 'returnHome')) cands.push({ p,
          kind: 'return', pull: fade(W.year - (p.exiledY || W.year), 20, .3), w: 1.6 * fade(W.year - (p.exiledY || W.year), 20, .3) });
        const f = W.factions[p.faction], L0 = f && HELP.leaderOf(f);
        if (f && L0 && L0.id !== p.id && !L0.died && age(L0) > PEOPLES[L0.people].life * .6 && (!f.heir || !P(f.heir) || P(f.heir).died) && p.role === 'head'
          && !p.goals.some(g => g.type === 'seat')) if (!W.watch.some(x => x.kind === 'seat' && P(x.who) && P(x.who).faction === p.faction)) cands.push({ p, kind: 'seat', w: 1.3 });
        const hidden = W.facts.find(f2 => ['blackmail', 'hushPaid', 'buriedEvidence',
          'forgery'].includes(f2.verb) && (f2.target === p.id || f2.actor === p.id) && f2.y >= W.year - 40 && !W.watch.some(x => x.fact === f2.id));
        if (hidden && hidden.target === p.id) cands.push({ p, kind: 'truth2', f: hidden, pull: fade(W.year - hidden.y, 10, .05), w: 1.4 * fade(W.year - hidden.y, 10, .05) }); }
      // live dangers someone here could stand up to: kin held captive, a beast hunting the town, a sickness with no healer
      for (const p of folk) { if (p.goals.some(g => ['freeCaptive', 'slayBeast', 'cure'].includes(g.type))) continue;
        const k = kin(p).find(q => !q.died && q.captive);
          if (k && !W.watch.some(x => x.kind === 'captive' && x.target === k.id)) { const held = W.year - Math.floor((k.captive.since || W.year * 4) / 4);
          cands.push({ p, kind: 'captive', theme: 'feud & violence', target: k, pull: fade(held, 6, .3), w: 2 * fade(held, 6, .3) }); } }
      const bst = (W.beasts || []).find(b => !b.dead && !b.asleep && b.tier !== 'lesser' && (b.ground === name || b.lair === name)),
        bold = bst && folk.filter(p => !p.goals.some(g => g.type === 'slayBeast') && (p.vals.honour > 1.15 || p.guild) && age(p) < PEOPLES[p.people].life * .5);
      if (bold && bold.length) cands.push({ p: bold[0], kind: 'beast', theme: 'beasts & the wild', beast: bst, w: 2.2 });
      const sk = (EXT.sickness || []).find(x => x.place === name && !x.healer), heal = sk && folk.find(p => p.vals.mercy > 1.1 || p.craft === 'healing');
      if (heal) cands.push({ p: heal, kind: 'cure', theme: 'plague & disaster', sick: sk, w: 2.2 });
      // old events someone here could still take up as a goal of their own (a kinsman who vanished, a fire they were blamed for)
      if (EXT.lateLife) for (const x of EXT.lateLife(name, W.year - 40,
        a => a.length ? a[Math.floor(wr() * a.length)] : undefined)) if (!W.watch.some(y => y.who === x.r.p.id) && age(x.r.p) < PEOPLES[x.r.p.people].life * .75) cands.push({ p: x.r.p,
        kind: 'life', life: x, theme: x.d.theme, pull: x.pull, w: 2.4 * x.pull });
      // present-day ambitions: someone here who is the right sort for a goal of their own (needs no past event)
      if (EXT.characterLife) { const used = {}; for (const x of W.watch) if (x.character) used[x.life] = (used[x.life] || 0) + 1;
        for (const p of folk.filter(q => age(q) < PEOPLES[q.people].life * .7)) { const ds = EXT.characterLife(p).filter(d => !NOT_FATED.has(d.key) && (used[d.key] || 0) < (CAP[d.key] || 3)
          && !W.watch.some(x => x.character && x.life === d.key && x.y === W.year && x.s === W.season) && ![...W.persons.values()].some(q => !q.died && q.goals.some(g => g.life === d.key
          && (g.where || q.place) === name))); /* one chronicle (or feast, or school) per town at a time */ if (ds.length) { const d = ds[Math.floor(wr() * ds.length)];
          cands.push({ p, kind: 'life', character: true, life: { d, r: { p }, f: null }, theme: d.theme, pull: .5, w: .6 }); } } } /* no ambition more than 3 times on one island */
      // revivals: now and then someone new takes up an old matter for reasons of their own (rare: at most one per island, and not on every island)
      if (EXT.lifeDef && W.fatesRevive && !W.watch.some(x => x.revival)) for (const rv of revivals(name, folk)) cands.push(rv);
      if (!cands.length) continue;
      // prefer a theme this town hasn't had yet, and one the island has had least of
      const done = new Set(W.watch.filter(x => x.place === name).map(x => x.theme)), world = {}; for (const x of W.watch) world[x.theme] = (world[x.theme] || 0) + 1;
      for (const c0 of cands) { c0.kind = c0.kind || (c0.knows ? 'revenge' : 'truth'); c0.theme = c0.theme || THEME[c0.kind]; if (done.has(c0.theme)) c0.w *= .4;
        c0.w /= 1 + (world[c0.theme] || 0) * .5; }
      cands.sort((a, b) => b.w - a.w); const c = cands[Math.floor(wr() * Math.min(3, cands.length))];
      if (wr() > (c.pull == null ? 1 : c.pull)) continue; /* an old reason only sometimes moves anyone */
      if (c.kind === 'captive') { if (addGoal(c.p, 'freeCaptive', c.target.id, [`${full(c.target)} held by ${c.target.captive.by}`], { urg: 1, hold: true })) W.watch.push({ y: W.year,
        place: name, who: c.p.id, kind: 'captive', theme: c.theme, target: c.target.id, had: have, need }); continue; }
      if (c.kind === 'beast') { if (addGoal(c.p, 'slayBeast', null, [`${c.beast.name || 'a ' + c.beast.kind} hunts around ${name}`], { beast: c.beast.id, urg: 1,
        hold: true })) W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'beast', theme: c.theme, beast: c.beast.id, had: have, need }); continue; }
      if (c.kind === 'cure') { if (addGoal(c.p, 'cure', null, [`${c.sick.what} at ${name}`], { causeId: c.sick.cause, sick: c.sick, urg: 1, hold: true })) { c.sick.healer = c.p.id;
        W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'cure', theme: c.theme, fact: c.sick.cause, had: have, need }); } continue; }
      if (c.kind === 'life') { const x = c.life;
        if (EXT.beginLife(x.d, c.p, x.r, x.f ? x.f.id : undefined)) W.watch.push({ y: W.year, s: W.season, place: name, who: c.p.id, kind: 'life', life: x.d.key, theme: x.d.theme,
        fact: x.f ? x.f.id : null, age: x.f ? W.year - x.f.y : null, revival: !!c.revival, character: !!c.character, had: have, need }); continue; }
      if (c.kind === 'return') { addGoal(c.p, 'returnHome', c.p.exiledFrom, [`exiled from ${c.p.exiledFrom} in ${c.p.exiledY}; wants to go home`], { urg: 1, hold: true });
        W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'return', theme: 'power & office', had: have, need }); continue; }
      if (c.kind === 'seat') { addGoal(c.p, 'seat', null, [`${W.factions[c.p.faction].name}'s leader is old and has named no heir`], { urg: 1, hold: true });
        W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'seat', theme: 'power & office', had: have, need }); continue; }
      if (c.kind === 'truth2') { addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: wants to know who holds the secret over them`], { urg: 1, hold: true });
        W.watch.push({ y: W.year, place: name, who: c.p.id, kind: 'secret', theme: 'crime & secrets', fact: c.f.id, had: have, need }); continue; }
      if (W.watch.some(x => x.fact === c.f.id)) continue;
      const whose = c.f.target === c.p.id ? 'what was done to them' : `what was done to ${nameOf(c.f.target)}`;
      if (c.knows) { L(c.p.id, c.tgt.id).griev = Math.max(peek(c.p.id, c.tgt.id).griev, 6.5);
        addGoal(c.p, 'avenge', c.tgt.id, [`${c.f.y}: ${whose}${c.heir ? `, done by ${full(c.tgt)}'s parent ${nameOf(c.f.actor)}` : ''}; taken up again in ${W.year}`], { causeId: c.f.id,
        urg: 1, hold: true }); }
      else addGoal(c.p, 'truth', c.f.id, [`${c.f.y}: never learned who was behind ${whose}`], { urg: 1, hold: true });
      W.watch.push({ y: W.year, place: name, who: c.p.id, kind: c.knows ? 'revenge' : 'truth', theme: c.knows ? 'feud & violence' : 'crime & secrets', fact: c.f.id, target: c.tgt.id,
        age: c.age, had: have, need });
    }
  });
})();
