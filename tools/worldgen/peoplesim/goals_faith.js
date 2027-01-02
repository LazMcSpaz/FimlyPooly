const rnd = HELP.dice(10061, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Batch 4 goals: spread or defend the faith (28), get an object (29), recover something lost (30),
// secret orders (33), and the missing recipes of take a place (1: marriage, turn its people, paper claim, settle it out).
(() => {
  const { facs, borders, allied, placeOf, exile, capture } = EXT;
  const lead = f => HELP.leaderOf(f);
  const faithOf = p => p.faiths[0].faith;
  const mainFaith = f => PEOPLES[f.people].faith;
  const arbiterFor = (...sides) => alive().filter(p => p.people === 'Tadoro' && age(p) > 30 && !p.captive && !p.offices.includes('leader') && !sides.includes(p.faction)).sort((x,
    y) => y.vals.fair - x.vals.fair)[0];
  Object.assign(TAGS, { preach: { piety: 1 }, convertForce: { piety: 0.5, mercy: -1.5, outsiders: -1.5 }, closeShrine: { piety: -1, outsiders: -1 }, castOut: { piety: 1, mercy: -1 },
    rite: { piety: 1.5 },
    stealObject: { fair: -1.5, piety: -0.5 }, forgery: { fair: -2, order: -1 }, giveObject: { fair: 1, kin: 0.5 }, orderAct: { order: -0.5 } });
  Object.assign(WK, { closedShrine: 'insult', objectStolen: 'theft', objectTaken: 'theft', castOut: 'insult', convertedByForce: 'insult', placeTurned: 'land', placeClaimed: 'land' });
  Object.assign(WRONG, { closedShrine: f => 'closing the shrines of ' + f.faith, objectStolen: f => 'the theft of ' + f.what, objectTaken: f => 'the seizure of ' + f.what,
    castOut: f => 'casting out ' + nameOf(f.target), convertedByForce: f => 'forcing ' + f.faith + ' on the ' + f.people, placeTurned: f => 'turning ' + f.place + ' against its lords',
    placeClaimed: f => 'the claim on ' + f.place });

  // ======== objects: relics, deeds, artifacts ========
  W.objects = [];
  const OBJ = { Roduro: [['the Founding Stone of', 'relic'], ['the old deed to', 'deed']], Qotiro: [['the Sun-Disc of the First Mothers', 'relic'], ['the Ash Banner', 'artifact']],
    Horaro: [['the Pearl of the First Tide', 'relic'], ['the Rope-Ledger of the Lines', 'artifact']], Tadoro: [['the First Lamp', 'relic'], ['the Register of Deeds', 'artifact']] };
  for (const f of facs()) for (const [nm, kind] of OBJ[f.people] || []) {
    const pl = f.places[0]; const shared = facs().filter(o => o.people === f.people).length > 1; const name = nm.endsWith(' of') || nm.endsWith(' to') ? nm + ' ' + pl : shared ? nm + ' of ' + pl : nm;
    W.objects.push({ id: W.objects.length, name, kind, people: f.people, origin: f.name, holder: f.leader, holderFac: f.name, place: pl, hidden: false, real: true,
      aboutPlace: kind === 'deed' ? pl : null });
  }
  const objHolderFac = o => { const p = P(o.holder), f = W.factions[o.holderFac]; if (f && !f.gone) { if (!p || p.died || p.faction !== o.holderFac) { if (f.leader) o.holder = f.leader;
    } return o.holderFac; } if (p && !p.died) { o.holderFac = p.faction; return p.faction; } return o.holderFac; }; /* a treasure stays with the house that holds it, whoever carries it */
  const giveObj = (o, to, how) => { const was = objHolderFac(o); if (was) { o.gaveAway = o.gaveAway || {}; o.gaveAway[was] = W.year; } o.holder = to.id || to.leader;
    o.holderFac = to.id ? to.faction : to.name; o.hidden = false; o.hiddenBy = null; o.lastMove = { y: W.year, how }; const hp = P(o.holder); if (hp && hp.place) o.place = hp.place;
    if (how === 'stolen' || how === 'taken by force') o.guarded = true; };
  // a holder's death passes the object to kin or the faction; a place taken by force loses the objects kept there
  HOOKS.economy.push(() => {
    for (const o of W.objects) {
      const h = P(o.holder); if (h && !h.died) { const of = W.factions[o.holderFac];
        if (h.faction !== o.holderFac && of && !of.gone && of.leader && HELP.leaderOf(of) && !HELP.leaderOf(of).died) o.holder = of.leader; else o.holderFac = h.faction; continue;
        } /* a keeper who leaves their people leaves the relic behind */
      if (h && h.died) { const heir = kin(h).find(k => k.faction === h.faction) || P((W.factions[h.faction] || {}).leader); if (heir) { o.holder = heir.id; o.holderFac = heir.faction;
        } else o.holder = null; }
      else if (o.holderFac && W.factions[o.holderFac] && !W.factions[o.holderFac].gone) o.holder = W.factions[o.holderFac].leader;
    }
    for (const x of W.facts.slice(-30)) if (x.verb === 'placeTaken' && x.y === W.year && !x.objectsDone) { x.objectsDone = true; const named = new Set();
      for (const o of W.objects.filter(o => o.place === x.place && o.holderFac !== x.fac && !o.hidden)) { const won = W.factions[x.fac];
      if (won && rnd() < .5) { giveObj(o, won, 'taken with ' + x.place); if (named.has(o.name)) continue; named.add(o.name);
      fact({ verb: 'objectTaken', fac: won.name, tfac: x.tfac, actor: won.leader, place: x.place, size: 4, tags: 'stealObject', what: o.name, harmFaction: x.tfac || null, byFac: won.name }); } } }
  });
  // relics give their holders standing among those of the relic's people
  HOOKS.person.push(p => { if (rnd() > .05) return; for (const o of W.objects.filter(o => o.holder === p.id && o.kind === 'relic' && o.real)) p.legit = Math.min(1.3, p.legit + .02); });

  // ======== get an object (29) / recover something lost (30) ========
  GOALS.getObject = { who: 'both', maxAge: 16, done: (a, g) => { const o = W.objects[g.target]; return objHolderFac(o) === (a.id ? a.faction : a.name); } };
  HOOKS.cands.push((f, cands) => { for (const o of W.objects) if (o.real && !o.sealed && !(o.kind === 'made' && /^(keepsake|prized)$/.test(W.made[o.made].tier)) /* nobody goes to war for a keepsake */
    && (o.origin === f.name || (o.people === f.people && o.kind === 'relic' && (!W.factions[o.origin]
    || W.factions[o.origin].gone))) && objHolderFac(o) !== f.name && W.year - ((o.lastMove || {}).y || -99) > (o.made2 != null || o.kind === 'made' ? 25 : 10) && !(o.gaveAway &&
      o.gaveAway[f.name] && W.year - o.gaveAway[f.name] < 30)
    && !f.goals.some(g => g.type === 'getObject' && g.target === o.id) && rnd() < .15) cands.push({ type: 'getObject', target: o.id,
    cause: o.name + (o.hidden ? ', lost' : ' held by ' + objHolderFac(o)) }); });
  HOOKS.score.getObject = (m, f, c) => (W.objects[c.target].kind === 'relic' ? m.vals.piety * m.faiths[0].dev * 1.5 : m.vals.kin) * 1.2;
  HOOKS.commons.getObject = (f, c) => W.objects[c.target].kind === 'relic' ? .9 : .3;
  const hf = o => W.factions[objHolderFac(o)];
  recipe({ goal: 'getObject', key: 'obj.buy', who: 'both', time: 1, cost: DAY * 2000, ok: (a, g) => { const o = W.objects[g.target]; return !o.hidden && !!hf(o) && a.coin >= DAY * 2000; },
    w: a => mult(leaderOf(a).vals.fair),
    steps: [(a, g) => { const o = W.objects[g.target]; const h = hf(o); const yes = rnd() < (o.kind === 'relic' && o.people === h.people ? .1 : .45);
      fact({ verb: yes ? 'objectSold' : 'objectNotSold', fac: h.name, tfac: a.id ? a.faction : a.name, actor: o.holder, target: a.id || a.leader, place: o.place, size: 2, what: o.name,
      amount: DAY * 2000 }); if (!yes) return 'fail'; moveCoin(a, h, DAY * 2000); giveObj(o, a, 'bought'); return 'done'; }] });
  recipe({ goal: 'getObject', key: 'obj.steal', who: 'both', time: 2, cost: 0, ok: (a, g) => !!hf(W.objects[g.target]),
    w: a => mult(1 / leaderOf(a).vals.fair, leaderOf(a).temper === 'sharp' ? 1.5 : 1),
    steps: [(a, g) => { const o = W.objects[g.target]; if (o.hidden && rnd() < .7) return 'wait'; return 'next'; }, /* spy out where it is kept */
      (a, g) => { const o = W.objects[g.target]; const h = hf(o); const ok = rnd() < (o.guarded ? .2 : .45); const doer = a.id || a.leader;
        fact({ verb: ok ? 'objectStolen' : 'objectTheftFailed', fac: a.id ? a.faction : a.name, tfac: h ? h.name : null, actor: doer, place: o.place, size: 4, vis: ok ? 'hidden' : 'public',
        tags: 'stealObject', what: o.name, harmFaction: ok ? null : (h ? h.name : null), byFac: a.id ? a.faction : a.name }); if (!ok) return 'fail'; giveObj(o, a, 'stolen');
        o.hidden = true; return 'done'; }] });
  recipe({ goal: 'getObject', key: 'obj.take', who: 'f', time: 1, cost: 0, ok: (a, g) => { const h = hf(W.objects[g.target]);
    return h && h !== a && !W.objects[g.target].hidden && strength(a) > strength(h) * .8; },
    w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.4)),
    steps: [(a, g) => { const o = W.objects[g.target]; const h = hf(o); const pl = h.places.includes(o.place) ? W.places[o.place] : placeOf(h); if (!pl) return 'fail';
      const s = strength(a) * .5, d = strength(h) * .35 * (1 + pl.walls * .3); const ok = rnd() < s / (s + d);
      fact({ verb: ok ? 'objectTaken' : 'objectRaidFailed', fac: a.name, tfac: h.name, actor: a.leader, target: h.leader, place: pl.name, size: 4, tags: 'stealObject', what: o.name,
      harmFaction: h.name, byFac: a.name }); if (!ok) return 'fail'; giveObj(o, a, 'taken by force'); return 'done'; }] });
  recipe({ goal: 'getObject', key: 'obj.copy', who: 'both', time: 3, cost: DAY * 400, ok: (a,
    g) => !W.objects.some(x => !x.real && x.name === W.objects[g.target].name && x.holderFac === (a.id ? a.faction : a.name)) && (a.coin >= DAY * 400 && W.objects[g.target].kind !== 'relic'
    || (a.coin >= DAY * 400 && W.objects[g.target].hidden)),
    w: a => mult(1 / leaderOf(a).vals.fair, 1 / leaderOf(a).vals.order),
    steps: [(a, g) => { a.coin -= DAY * 400; return 'next'; },
      (a, g) => { const o = W.objects[g.target];
        const fake = { id: W.objects.length, name: o.name, kind: o.kind, people: o.people, origin: o.origin, holder: a.id || a.leader, holderFac: a.id ? a.faction : a.name,
        place: (P(a.id || a.leader) || {}).place, hidden: false, real: false, copyOf: o.id, aboutPlace: o.aboutPlace }; W.objects.push(fake);
        fact({ verb: 'forgery', actor: a.id || a.leader, place: fake.place, size: 3, vis: 'hidden', tags: 'forgery', what: o.name, obj: fake.id });
        fact({ verb: 'objectShown', fac: fake.holderFac, actor: fake.holder, place: fake.place, size: 3, what: o.name, fake: true, obj: fake.id }); o.realLost = true; return 'done'; }] });
  recipe({ goal: 'getObject', key: 'obj.ask', who: 'both', time: 1, cost: 0, ok: (a, g) => { const o = W.objects[g.target]; const h = hf(o);
    return h && (peek(h.name, a.id ? a.faction : a.name).debts || []).length > 0; },
    w: a => mult(leaderOf(a).vals.fair, leaderOf(a).charisma || 1),
    steps: [(a, g) => { const o = W.objects[g.target]; const h = hf(o); const me = a.id ? a.faction : a.name; const yes = rnd() < clamp(.3 + peek(h.name, me).trust / 12, .1, .7);
      fact({ verb: yes ? 'objectGiven' : 'objectNotSold', fac: h.name, tfac: me, actor: o.holder, target: a.id || a.leader, place: o.place, size: 3, tags: yes ? 'giveObject' : null,
      what: o.name }); if (!yes) return 'fail'; L(h.name, me).debts.shift(); giveObj(o, a, 'given as a favour'); return 'done'; }] });
  // recover (30): claim by descent or an old deed, before an arbiter
  recipe({ goal: 'getObject', key: 'obj.claim', who: 'f', time: 2, cost: 0, ok: (a, g) => { const o = W.objects[g.target];
    return o.origin === a.name && !!hf(o) && !!arbiterFor(a.name,
    objHolderFac(o)) && !(typeof heardLately === 'function' ? false : false) && W.year - ((W.heard || {})[a.name + '|' + o.name + '|' + objHolderFac(o)] || -99) >= 30; },
    w: a => mult(leaderOf(a).vals.order, leaderOf(a).vals.fair),
    steps: [(a, g) => { const o = W.objects[g.target]; const h = hf(o); const arb = h && arbiterFor(a.name, h.name); if (!arb) return 'fail'; const rule = rnd() < .7;
      const POW = { fear: .5, claim: 1.5, working: 2, beastbane: .8 }; const cvo = rule ? comply(h, a, { stakes: 'relic', power: POW[o.power] ?? 1, arbiter: true }) : null;
      const accept = rule && cvo.yes; if (rule && !accept) defied(h, a, cvo); if (accept && cvo.deal) moveCoin(a, h, Math.min(cvo.deal, a.coin)); W.heard = W.heard || {};
      W.heard[a.name + '|' + o.name + '|' + h.name] = W.year;
      fact({ verb: 'objectRuling', actor: arb.id, fac: a.name, tfac: h.name, place: arb.place, size: 3, tags: 'arbiter', what: o.name, ruling: rule, accepted: accept,
      choice: cvo ? cvo.why : null }); if (!accept) return 'fail'; giveObj(o, a, 'returned by ruling'); return 'done'; }] });

  // ======== spread or defend the faith (28) ========
  GOALS.faith = { who: 'p', maxAge: 16, done: (a, g) => (g.won || 0) >= 3 };
  HOOKS.person.push(p => { if (p.faiths[0].dev > 1.3 && p.vals.piety > 1.15 && rnd() < .015) addGoal(p, 'faith', null, ['devotion to ' + faithOf(p)]); });
  const others = a => alive().filter(q => q !== a && !q.captive && faithOf(q) !== faithOf(a));
  recipe({ goal: 'faith', key: 'faith.preach', who: 'p', time: 2, cost: 0,
    w: a => mult(a.charisma, a.faiths[0].dev),
    steps: [(a, g) => { const q = others(a).filter(q => q.place === a.place || q.faction === a.faction).sort((x, y) => x.faiths[0].dev - y.faiths[0].dev)[0]; if (!q) return 'fail';
      const yes = rnd() < clamp(.15 + a.charisma * .15 - q.faiths[0].dev * .15 + peek(q.id, a.id).trust / 20 + (q.vals.outsiders - 1) * .3, .03, .5);
      fact({ verb: yes ? 'converted' : 'preached', actor: a.id, target: q.id, place: a.place, size: yes ? 2 : 1, tags: 'preach', faith: faithOf(a), from: faithOf(q) });
      if (!yes) return 'fail'; q.faiths.unshift({ faith: faithOf(a), dev: .9 }); g.won = (g.won || 0) + 1;
      if (fac(q) && fac(q).leader === q.id) fact({ verb: 'leaderConverted', actor: q.id, fac: q.faction, place: q.place, size: 6, faith: faithOf(a) }); return g.won >= 3 ? 'done' : 'wait'; }] });
  recipe({ goal: 'faith', key: 'faith.works', who: 'p', time: 2, cost: DAY * 500, ok: a => a.coin >= DAY * 500 && !!EXT.homePlace(a),
    w: a => mult(a.vals.piety, a.estate > 50 ? 1.3 : 1),
    steps: [(a, g) => { a.coin -= DAY * 500; a.estate += 5; fact({ verb: 'shrine', actor: a.id, place: EXT.homePlace(a), size: 3, tags: 'buildShrine', faith: faithOf(a) }); return 'next'; },
      (a, g) => { fact({ verb: 'rite', actor: a.id, place: EXT.homePlace(a), size: 2, tags: 'rite', faith: faithOf(a) });
        for (const q of alive().filter(q => q.place === a.place && faithOf(q) === faithOf(a))) q.faiths[0].dev = Math.min(1.6, q.faiths[0].dev + .05); g.won = 3; return 'done'; }] });
  recipe({ goal: 'faith', key: 'faith.force', who: 'p', time: 1, cost: 0, ok: a => (fac(a) || {}).leader === a.id || a.offices.includes('council'),
    w: a => mult(1 / a.vals.mercy, 1 / a.vals.outsiders, TEMPER_W(a, 'hard', 1.5)),
    steps: [(a, g) => { const f = fac(a); const unbel = members(f).filter(q => q !== a && faithOf(q) !== faithOf(a) && age(q) >= 14);
      if (unbel.length) { const q = unbel[0]; if (q.faiths[0].dev > 1.1 || rnd() < .4) { exile(q, a, 'for keeping to ' + faithOf(q));
        fact({ verb: 'castOut', actor: a.id, target: q.id, place: a.place, size: 3, tags: 'convertForce', faith: faithOf(q) }); } else { q.faiths.unshift({ faith: faithOf(a), dev: .7 });
        fact({ verb: 'convertedByForce', actor: a.id, target: q.id, place: a.place, size: 3, tags: 'convertForce', faith: faithOf(a), people: q.people }); } g.won = (g.won || 0) + 1; return 'done'; }
      // close the shrines of other peoples' faiths in our land
      const inc = Object.entries(f.incomers || {}).find(([pp, n]) => n > 0 && PEOPLES[pp].faith !== faithOf(a)); if (!inc) return 'fail'; const fth = PEOPLES[inc[0]].faith;
        const kf = facs().filter(x => mainFaith(x) === fth).sort((x, y) => y.size - x.size)[0];
      fact({ verb: 'closedShrine', actor: a.id, fac: f.name, place: f.places[0], size: 4, tags: 'closeShrine', faith: fth, people: inc[0], byFac: f.name, harmFaction: kf ? kf.name : null });
        f.closedFaith = fth; g.won = 3; return 'done'; }] });
  recipe({ goal: 'faith', key: 'faith.purge', who: 'p', time: 1, cost: 0,
    ok: a => ((fac(a) || {}).leader === a.id || a.offices.includes('council')) && members(fac(a)).some(q => q !== a && q.faiths[0].dev < .8 && (q.rep[q.faction] || 0) < -1),
    w: a => mult(a.vals.piety, 1 / a.vals.mercy),
    steps: [(a, g) => { const q = members(fac(a)).filter(q => q !== a && q.faiths[0].dev < .8 && (q.rep[q.faction] || 0) < -1)[0]; if (!q) return 'fail';
      exile(q, a, 'as a hypocrite before ' + faithOf(a)); fact({ verb: 'castOut', actor: a.id, target: q.id, place: a.place, size: 3, tags: 'castOut', faith: faithOf(a) }); g.won = 3;
      return 'done'; }] });
  // defend: a closed shrine of our faith somewhere is a cause for our faithful
  HOOKS.person.push(p => { if (p.faiths[0].dev < 1.2 || rnd() > .05) return;
    const c = W.facts.slice(-200).find(x => x.verb === 'closedShrine' && x.faith === faithOf(p) && W.factions[x.fac] && W.factions[x.fac].closedFaith === x.faith);
    if (c) addGoal(p, 'defendFaith', c.fac, ['the shrines of ' + faithOf(p) + ' closed by ' + c.fac], { causeId: c.id }); });
  GOALS.defendFaith = { who: 'p', maxAge: 12, done: (a, g) => !W.factions[g.target] || W.factions[g.target].closedFaith !== faithOf(a) };
  recipe({ goal: 'defendFaith', key: 'defend.appeal', who: 'p', time: 2, cost: 0,
    w: a => mult(a.vals.order),
    steps: [(a, g) => { const f = W.factions[g.target]; const l = lead(f); if (!l) return 'fail';
      const yes = rnd() < clamp(.15 + (l.vals.outsiders - .8) * .5 + (l.vals.mercy - 1) * .3, .05, .6);
      fact({ verb: yes ? 'shrinesReopened' : 'appealRejected', actor: a.id, target: l.id, fac: f.name, place: l.place, size: 3, faith: faithOf(a) }); if (!yes) return 'fail';
      f.closedFaith = null; return 'done'; }] });
  recipe({ goal: 'defendFaith', key: 'defend.protect', who: 'p', time: 1, cost: 0, ok: a => a.retainers >= 3,
    w: a => mult(a.vals.honour, a.faiths[0].dev),
    steps: [(a, g) => { const f = W.factions[g.target]; const pl = f.places[0]; const ok = rnd() < clamp(.3 + a.retainers * .03, .2, .6);
      fact({ verb: ok ? 'shrineHeld' : 'shrineLost', actor: a.id, fac: f.name, place: pl, size: 3, faith: faithOf(a), harmFaction: ok ? f.name : null, byFac: a.faction });
      if (ok) { f.closedFaith = null; return 'done'; } a.retainers = Math.max(0, a.retainers - 3); return 'fail'; }] });

  // ======== secret orders (33) ========
  W.orders = [{ name: 'the Silent Hearth', faith: 'the Old Stones', cause: 'to keep the old houses\' secrets and the hidden heir', secrecy: .9, discipline: .8, members: [], head: null,
    guarding: null }];
  const ord = W.orders[0];
  const join = (o, p, by) => { p.orders = p.orders || []; if (p.orders.includes(o.name)) return; p.orders.push(o.name); o.members.push(p.id);
    fact({ verb: 'joinedOrder', actor: p.id, target: by ? by.id : null, place: p.place, size: 2, vis: 'hidden', order: o.name, helpers: by ? [by.id] : [] }); };
  // founding: a devout elder of the faith starts it in secret, with one ally
  { const founders = alive().filter(p => faithOf(p) === ord.faith && p.faiths[0].dev > 1.1 && age(p) > 40).sort((x, y) => y.faiths[0].dev - x.faiths[0].dev);
    if (founders[0]) { ord.head = founders[0].id; join(ord, founders[0]); if (founders[1]) join(ord, founders[1], founders[0]); } }
  const live = o => o.members.map(P).filter(p => p && !p.died);
  // the head passes to the most devout member; the order hides one thing: its relic, or a child of a fallen house
  HOOKS.economy.push(() => {
    for (const o of W.orders) { const ms = live(o); if (!ms.length) continue; if (!P(o.head) || P(o.head).died) o.head = ms.sort((x, y) => y.faiths[0].dev - x.faiths[0].dev)[0].id;
      const h = P(o.head); if (!h.goals.length && rnd() < .3) { const g = !o.guarding ? 'orderGuard' : ms.length < 6 ? 'orderRecruit' : rnd() < .4 ? 'orderPlace' : 'orderSteer';
        addGoal(h, g, null, [o.cause]); } }
  });
  GOALS.orderRecruit = { who: 'p', maxAge: 8, done: (a, g) => (g.won || 0) >= 1 };
  GOALS.orderGuard = { who: 'p', maxAge: 12, done: () => !!ord.guarding };
  GOALS.orderPlace = { who: 'p', maxAge: 16, done: (a, g) => g.placed && P(g.placed) && P(g.placed).offices.length > 0 };
  GOALS.orderSteer = { who: 'p', maxAge: 12, done: (a, g) => !!g.steered };
  GOALS.orderSilence = { who: 'p', maxAge: 8, done: (a, g) => !P(g.target) || P(g.target).died || !!g.silenced };
  recipe({ goal: 'orderRecruit', key: 'order.recruit', who: 'p', time: 2, cost: 0,
    steps: [(a, g) => { const c = alive().filter(q => !(q.orders || []).includes(ord.name) && !q.captive && faithOf(q) === ord.faith && q.faiths[0].dev > 1
      && age(q) >= PEOPLES[q.people].adult).sort((x, y) => y.faiths[0].dev * infl(y) - x.faiths[0].dev * infl(x))[0]; if (!c) return 'fail'; if (rnd() < .5) return 'wait';
      /* watched first */ const yes = rnd() < clamp(.25 + (c.faiths[0].dev - 1) + peek(c.id, a.id).trust / 15, .1, .8);
      if (!yes) { if (rnd() < .2) { fact({ verb: 'orderRumour', actor: c.id, recruiter: a.id, place: c.place, size: 3, order: ord.name,
      quiet: (ord.known || ord.exposed) || W.facts.some(x => x.verb === 'orderRumour' && x.order === ord.name && !x.quiet && W.year - x.y < 40),
      n: W.facts.filter(x => x.verb === 'orderRumour' && x.order === ord.name).length }); ord.secrecy = Math.max(0, ord.secrecy - .1); } return 'fail'; } join(ord, c, a); g.won = 1;
      return 'done'; }] });
  recipe({ goal: 'orderGuard', key: 'order.guard', who: 'p', time: 2, cost: 0,
    steps: [(a, g) => { const lost = alive().filter(q => q.people === 'Roduro' && age(q) < 18 && !q.captive && q.parents.every(id => !P(id) || P(id).died)).sort((x, y) => infl(y) - infl(x))[0];
      const obj = W.objects.find(o => o.real && o.people === 'Roduro' && o.kind === 'relic' && !o.hidden && objHolderFac(o) && W.factions[objHolderFac(o)]
        && W.factions[objHolderFac(o)].people !== 'Roduro') || W.objects.find(o => o.real && o.people === 'Roduro' && o.kind === 'relic' && !o.hidden);
      if (lost && rnd() < .5) { lost.hidden = ord.name; lost.guarded = W.year + 20; ord.guarding = { kind: 'heir', id: lost.id };
        fact({ verb: 'orderHides', actor: a.id, target: lost.id, place: a.place, size: 4, vis: 'hidden', order: ord.name, what: 'heir', helpers: live(ord).filter(q => q !== a).slice(0,
        2).map(q => q.id) }); return 'done'; }
      if (obj) { obj.hidden = true; obj.hiddenBy = ord.name; obj.hiddenY = W.year; obj.guarded = true; const old = objHolderFac(obj); obj.holder = a.id; obj.holderFac = a.faction;
        ord.guarding = { kind: 'object', id: obj.id };
        fact({ verb: 'orderHides', actor: a.id, place: obj.place, size: 4, vis: 'hidden', order: ord.name, what: obj.name, fromFac: old, helpers: live(ord).filter(q => q !== a).slice(0,
        2).map(q => q.id) }); return 'done'; }
      return 'fail'; }] });
  recipe({ goal: 'orderPlace', key: 'order.place', who: 'p', time: 2, cost: 0,
    steps: [(a, g) => { const m = live(ord).filter(q => q.role === 'head' && !q.offices.length).sort((x, y) => infl(y) - infl(x))[0]; if (!m) return 'fail'; g.placed = m.id;
      const f = fac(m); const l = lead(f); if (!l) return 'fail'; /* the order's quiet backing: coin and voices */
      m.coin += DAY * 300; for (const q of live(ord)) if (q !== m && q.faction === m.faction) L(l.id, m.id).trust += .5;
        if (rnd() < .15 + (ord.discipline || .5) * .3 + Math.min(.3, f.council.filter(id => live(ord).some(q => q.id === id)).length * .15)) { m.offices.push('council');
        f.council.push(m.id); /* discipline and members already seated decide it (weak spot 9.4) */ fact({ verb: 'orderPlaced', actor: l.id, target: m.id, place: l.place, size: 2,
        order: ord.name }); return 'done'; } return 'wait'; }] });
  recipe({ goal: 'orderSteer', key: 'order.steer', who: 'p', time: 2, cost: 0,
    steps: [(a, g) => { const seat = facs().map(lead).filter(Boolean).find(l => !(l.orders || []).includes(ord.name) && [...a.knows].some(id => W.facts[id].actor === l.id
      && W.facts[id].vis === 'hidden' && !W.facts[id].revealed)); if (!seat) { /* learn something on someone in a seat */
        const l = facs().map(lead).filter(Boolean).find(l => !(l.orders || []).includes(ord.name)); if (!l) return 'fail';
          const sec = W.facts.slice(-800).find(x => x.actor === l.id && x.vis === 'hidden' && !x.revealed); if (!sec || rnd() > .4) return 'wait'; a.knows.add(sec.id); sec.knowers.add(a.id);
          return 'wait'; }
      const sec = [...a.knows].map(id => W.facts[id]).find(x => x.actor === seat.id && x.vis === 'hidden' && !x.revealed); seat.steeredBy = ord.name; L(seat.id, a.id).fear += 3;
        fact({ verb: 'orderSteers', actor: a.id, target: seat.id, place: seat.place, size: 3, vis: 'hidden', order: ord.name, about: sec.id, tags: 'blackmail' }); g.steered = true;
        return 'done'; }] });
  // members who leak: a defector or someone with a grudge is a danger, and the order deals with it
  HOOKS.person.push(p => { if (!(p.orders || []).includes(ord.name) || p.id !== ord.head) return; const leak = live(ord).find(q => q !== p && (peek(q.id, p.id).griev > 5 || q.exiledFrom));
    if (leak && rnd() < .2) addGoal(p, 'orderSilence', leak.id, ['a member who might talk']); });
  recipe({ goal: 'orderSilence', key: 'order.threaten', who: 'p', time: 1, cost: 0,
    steps: [(a, g) => { const v = P(g.target); L(v.id, a.id).fear += 4;
      fact({ verb: 'hushThreat', actor: a.id, target: v.id, place: v.place, vis: 'private', size: 1, tags: 'threaten', order: ord.name });
      const kinNear = (typeof kin === 'function' ? kin(v) : []).filter(k => !k.died && k.place === v.place).length;
      g.silenced = rnd() < Math.max(.1, .75 - kinNear * .12 - ((v.retainers || 0) > 3 ? .2 : 0) - (W.factions[v.faction] && W.factions[v.faction].leader === v.id ? .25 : 0) + (ord.discipline
      || .5) * .1); return g.silenced ? 'done' : 'fail'; /* an isolated, frightened target is silenced; one with kin about him, men of his own or a seat is not (9.4) */ }] });
  recipe({ goal: 'orderSilence', key: 'order.remove', who: 'p', time: 2, cost: 0,
    steps: [(a, g) => { const v = P(g.target); const hand = live(ord).find(q => q !== a && q !== v); const ok = rnd() < .5; if (!ok) return 'fail'; kill(v, (hand || a).id);
      ord.members = ord.members.filter(id => id !== v.id);
      fact({ verb: 'killHidden', actor: a.id, target: v.id, place: v.place, vis: 'hidden', helpers: hand ? [hand.id] : [], size: 6, harm: 6, tags: 'killHidden', order: ord.name,
      hushTried: true, why: ['to keep ' + ord.name + ' hidden'] }); g.silenced = true; return 'done'; }] });
  // the order's existence can leak like any fact: too many rumours and it becomes known
  HOOKS.economy.push(() => { if (W.season !== 1 || ord.known) return;
    const rumours = W.facts.filter(x => x.verb === 'orderRumour').length + W.facts.filter(x => x.order && x.vis === 'hidden' && x.revealed).length;
    if (rumours >= 3 || ord.secrecy < .4) { ord.known = true; fact({ verb: 'orderKnown', place: null, size: 6, order: ord.name, members: live(ord).length }); } });

  // ======== take a place (1): marriage, turn its people, paper claim, settle it out ========
  HOOKS.cands.push((f, cands) => {
    if (f.goals.some(g => g.type === 'takePlace')) return;
    for (const g of facs()) if (g !== f && g.places.length > 1 && !allied(f.name, g.name)) {
      const deed = W.objects.find(o => o.kind === 'deed' && !o.exposed && o.aboutPlace && g.places.includes(o.aboutPlace) && objHolderFac(o) === f.name && W.year - ((W.heard
        || {})[f.name + '|' + o.aboutPlace + '|' + g.name] || -99) >= 30); /* a claim heard and lost is not fought for on that deed */
      if (deed) { cands.push({ type: 'takePlace', target: deed.aboutPlace, tf: g.name, cause: 'holding ' + deed.name }); continue; }
      const pl = g.places.find(n => borders(f, { places: [n] }) && W.year - (W.places[n].changedY || -99) > 20 && (((W.factions[g.name].incomers || {})[f.people] || 0) > W.places[n].size * .3));
      if (pl) cands.push({ type: 'takePlace', target: pl, tf: g.name, cause: 'so many of their own people now living at ' + pl });
      else if ((f.people === 'Tadoro' || f.people === 'Horaro') && rnd() < .02) { const p2 = g.places.find(n => borders(f, { places: [n] }) && W.year - (W.places[n].changedY || -99) > 20);
        if (p2) cands.push({ type: 'takePlace', target: p2, tf: g.name, cause: 'a slow settling of ' + p2 }); }
    }
  });
  const holderOf = pn => W.factions[W.places[pn].holder];
  W.heard = W.heard || {}; const heardKey = (a, what, h) => a + '|' + what + '|' + h; const heardLately = (a, what, h) => W.year - (W.heard[heardKey(a, what, h)] || -99) < 30;
  recipe({ goal: 'takePlace', key: 'place.marriage', who: 'f', time: 4, cost: 0, ok: (a, g) => { const l = P(W.places[g.target].lord); return l && !l.died; },
    w: a => mult(leaderOf(a).vals.kin, 1 / leaderOf(a).vals.honour),
    steps: [(a, g) => { const l = P(W.places[g.target].lord); if (!l || l.died) return 'fail';
      const heirs = [l, ...l.children.map(P)].filter(q => q && !q.died && !HELP.married(q) && !q.captive && age(q) >= PEOPLES[q.people].adult); const mine = single(a);
      for (const h of heirs) { const x = mine.find(q => q.sex !== h.sex); if (x && rnd() < .5) { marry(x, h, 'a match with the house that held ' + g.target); g.claimant = x.id;
      return 'next'; } } return 'fail'; },
      (a, g) => { const pl = W.places[g.target]; const l = P(pl.lord); if (l && !l.died) return 'wait'; const hf = holderOf(g.target); if (!hf || hf === a) return 'done';
        const x = P(g.claimant); if (!x || x.died) return 'fail'; const ok = strength(a) > strength(hf) * .8 && rnd() < .5;
        fact({ verb: ok ? 'placeClaimed' : 'claimDenied2', fac: a.name, tfac: hf.name, actor: x.id, target: hf.leader, place: g.target, size: 6, tags: 'seize', how: 'marriage',
        harmFaction: ok ? hf.name : null, byFac: a.name }); if (!ok) return 'fail'; giveLand(hf, a, g.target, 'marriage'); return 'done'; }] });
  recipe({ goal: 'takePlace', key: 'place.turn', who: 'f', time: 3, cost: 0,
    w: a => mult(leaderOf(a).charisma || 1, 1 / leaderOf(a).vals.order),
    steps: [(a, g) => { const hf = holderOf(g.target); if (!hf) return 'fail';
      fact({ verb: 'spreadWord', fac: a.name, tfac: hf.name, actor: a.leader, place: g.target, size: 2, what: 'against the lords of ' + g.target }); hf.unrest = (hf.unrest || 0) + 1; return 'next'; },
      (a, g) => { const hf = holderOf(g.target); if (!hf || hf === a) return 'done';
        const ok = rnd() < clamp(.15 + (hf.unrest || 0) * .06 + ((hf.incomers || {})[a.people] || 0) / Math.max(1, W.places[g.target].size) - (leaderOf(hf).legit - 1) * .3, .05, .6);
        fact({ verb: ok ? 'placeTurned' : 'placeStayed', fac: a.name, tfac: hf.name, actor: a.leader, target: hf.leader, place: g.target, size: ok ? 6 : 2, harmFaction: ok ? hf.name : null,
        byFac: a.name }); if (!ok) return 'fail'; giveLand(hf, a, g.target, 'turned'); return 'done'; }] });
  recipe({ goal: 'takePlace', key: 'place.paper', who: 'f', time: 2, cost: 0, ok: (a, g) => !!arbiterFor(a.name, W.places[g.target].holder) && !heardLately(a.name, g.target,
    W.places[g.target].holder),
    w: a => mult(leaderOf(a).vals.order, a.people === 'Tadoro' || a.people === 'Roduro' ? 1.5 : 1),
    steps: [(a, g) => { if (W.year - ((a.forgeryCaught || {})[g.target] || -99) < 30) return 'fail';
      let deed = W.objects.find(o => o.kind === 'deed' && !o.exposed && o.aboutPlace === g.target && objHolderFac(o) === a.name); if (!deed) { /* no basis: make one */
        deed = { id: W.objects.length, name: 'a deed to ' + g.target, kind: 'deed', people: a.people, origin: a.name, holder: a.leader, holderFac: a.name, place: a.places[0], hidden: false,
          real: false, aboutPlace: g.target }; W.objects.push(deed);
          fact({ verb: 'forgery', actor: a.leader, place: a.places[0], size: 3, vis: 'hidden', tags: 'forgery', what: deed.name, obj: deed.id }); }
      g.deed = deed.id; return 'next'; },
      (a, g) => { const hf = holderOf(g.target); if (!hf || hf === a) return 'done'; const deed = W.objects[g.deed]; const arb = arbiterFor(a.name, hf.name); if (!arb) return 'fail';
        const spot = !deed.real && rnd() < arb.vals.fair * .35; const rule = !spot && rnd() < (deed.real ? .65 : .45); const dpl = W.places[g.target];
        const cvd = rule ? comply(hf, a, { stakes: dpl && (hf.name.endsWith(' of ' + dpl.name) || hf.places[0] === dpl.name) ? 'seat' : 'town', arbiter: true }) : null;
        const accept = rule && cvd.yes; if (rule && !accept) defied(hf, a, cvd); if (accept && cvd.deal) moveCoin(a, hf, Math.min(cvd.deal, a.coin));
        W.heard[heardKey(a.name, g.target, hf.name)] = W.year;
          fact({ verb: 'deedRuling', actor: arb.id, fac: a.name, tfac: hf.name, place: arb.place, size: 4, tags: 'arbiter', what: deed.name, forged: spot, ruling: rule, accepted: accept,
          placeName: g.target, choice: cvd ? cvd.why : null });
        if (spot) { deed.exposed = true; a.forgeryCaught = a.forgeryCaught || {}; a.forgeryCaught[g.target] = W.year;
          for (const x of W.facts) if (x.verb === 'forgery' && x.obj === deed.id) x.revealed = W.year; L(hf.name, a.name).griev = Math.min(10, peek(hf.name, a.name).griev + 4); return 'fail'; }
        if (!accept) return 'fail'; giveLand(hf, a, g.target, 'deed'); return 'done'; }] });
  recipe({ goal: 'takePlace', key: 'place.settleOut', who: 'f', time: 8, cost: 0, ok: (a, g) => a.size > 1500,
    w: a => mult(leaderOf(a).vals.outsiders, leaderOf(a).vals.mercy),
    steps: [(a, g) => { const hf = holderOf(g.target); if (!hf || hf === a) return 'done'; const n = Math.round(a.size * .03); a.size -= n; hf.size += n; hf.incomers = hf.incomers || {};
      hf.incomers[a.people] = (hf.incomers[a.people] || 0) + n; if (!g.started) { g.started = true;
      fact({ verb: 'settlingOut', fac: a.name, tfac: hf.name, actor: a.leader, place: g.target, size: 2 }); } return hf.incomers[a.people] > W.places[g.target].size * .5 ? 'next' : 'wait'; },
      (a, g) => { const hf = holderOf(g.target); if (!hf || hf === a) return 'done'; const ok = rnd() < .5;
        fact({ verb: ok ? 'placeClaimed' : 'claimDenied2', fac: a.name, tfac: hf.name, actor: a.leader, target: hf.leader, place: g.target, size: 6, how: 'settled',
        harmFaction: ok ? hf.name : null, byFac: a.name }); if (!ok) return 'fail'; const n = hf.incomers[a.people]; hf.incomers[a.people] = 0; hf.size -= n; a.size += n;
        giveLand(hf, a, g.target, 'settled'); return 'done'; }] });
})();
