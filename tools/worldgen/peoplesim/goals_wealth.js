const rnd = HELP.dice(10009, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Batch 1 goals: wealth (24), raise standing (27 extra recipes), secure safety (23), tribute (6),
// captives (14), debts (16, 17), food extras (22: tighten, leave), the island grain price, famine's knock-on effects.
// Loaded by sim.js with eval, so it sees the sim's functions; everything here registers into GOALS, R, HOOKS and the word tables.
(() => {
  const homePlace = p => { const f = fac(p); return f && f.places.includes(p.place) ? p.place : (f && f.places[0]) || p.place; }; EXT.homePlace = homePlace; const usedNames = new Set();
  W.loans = []; W.tribute = []; W.allies = W.allies || []; W.captives = [];
  const facs = () => Object.values(W.factions).filter(f => !f.gone && f.size > 0);
  const borders = (a, b) => NEIGHBOURS.some(([x, y]) => (a.places.includes(x) && b.places.includes(y)) || (a.places.includes(y) && b.places.includes(x)));
  const allied = (a, b) => W.allies.some(x => x.active && ((x.a === a && x.b === b) || (x.a === b && x.b === a)));
  const recentPeace = (a, b) => W.year - (SETTLED[a + '|' + b] || -99) < 6;
  const placeOf = f => f.places.map(n => W.places[n]).sort((x, y) => x.walls - y.walls)[0]
     || { name: (HELP.leaderOf(f) || {}).place || null, walls: 0 }; /* a side with no land is wherever its leader is */
  const lname = a => (a.name || full(a));
  EXT.facs = facs; EXT.borders = borders; EXT.allied = allied; EXT.placeOf = placeOf;

  // ---- new verbs: what wrong they are, how onlookers read them
  Object.assign(WK, { plunder: 'theft', cattleRaid: 'theft', capture: 'harm', theft: 'theft', debtDefault: 'theft', tributeRefused: 'insult', tributeStopped: 'insult', placeForDebt: 'land' }); /* a rescue of your own is not a wrong you owe for */
  Object.assign(WRONG, {
    plunder: f => 'the raid on ' + f.place, cattleRaid: f => 'the mossback raid on ' + f.place, capture: f => 'the capture of ' + nameOf(f.target),
    theft: f => 'a theft from ' + nameOf(f.target), debtDefault: () => 'an unpaid debt', tributeRefused: () => 'refusing tribute', tributeStopped: () => 'stopping the tribute',
    placeForDebt: f => 'the taking of ' + f.place + ' for a debt', rescued: f => 'the rescue of ' + nameOf(f.target) });
  Object.assign(TAGS, {
    deedRaid: { honour: 1.2, order: -0.5 }, plunder: { honour: 0.3, order: -1, fair: -1 }, capture: { honour: 0.3, mercy: -1, order: -0.5 },
    gift: { fair: 0.5, kin: 0.5, piety: 0.3 }, heal: { mercy: 2, piety: 1 }, tribute: { honour: -1, order: 0.5 }, demandTribute: { honour: 0.5, fair: -1 },
    ransomPaid: { kin: 1, honour: -0.3 }, rescue: { honour: 1.5, kin: 1 }, lendHard: { fair: -1, mercy: -1 }, debtPaid: { fair: 1 }, debtDefault: { fair: -1.5, order: -1 },
    walls: { order: 0.5 }, alliance: { order: 0.5 }, swear: { honour: -0.5, order: 1 }, withdraw: { honour: -0.3, mercy: 0.5 }, ration: { order: 0.5, mercy: -0.5 } });
  const oldTheft = CLAIM.theft;
  CLAIM.theft = w => { const f = W.facts[w.factId]; if (f && f.debt) return { what: 'repayment of the debt', amount: Math.round(f.debt) }; if (f && f.lootCoin) return { what: 'repayment', amount: Math.round(f.lootCoin * 1.5 + (f.loot || 0) * GRAIN * 1.5) }; return oldTheft(w); };

  // ======== the island grain price: what is for sale against what is needed ========
  HOOKS.economy.push(() => {
    let supply = 0, demand = 0;
    for (const f of facs()) { const sp = spare(f); if (sp > 1.5) supply += (sp - 1.5) * f.size; else demand += (1.5 - sp) * f.size; }
    const ratio = demand / Math.max(1, supply);
    const target = GRAIN * clamp(.8 + ratio * 1.2, .7, 4);
    W.grainPrice = W.grainPrice ? W.grainPrice * .5 + target * .5 : target;
    if (W.grainPrice >= GRAIN * 2 && !W.dear) { W.dear = true; fact({ verb: 'grainDear', size: 3, place: null, price: +W.grainPrice.toFixed(0) }); }
    else if (W.grainPrice < GRAIN * 1.3 && W.dear) W.dear = false;
    // the same reckoning for each quarter of the island (a buyer pays its own quarter's price, so selling into a dear quarter pays)
    if (!W.clim) return; const R = {}; for (const f of facs()) { if (!f.places.length) continue; const r = regionOf(W.places[f.places[0]]); const o = R[r] = R[r] || { s: 0, d: 0 }; const sp = spare(f); if (sp > 1.5) o.s += (sp - 1.5) * f.size; else o.d += (1.5 - sp) * f.size; }
    const islandR = demand / Math.max(1, supply); W.grainPriceR = W.grainPriceR || {}; W.dearR = W.dearR || {};
    for (const r of Object.keys(R)) { const lr = R[r].d / Math.max(1, R[r].s); const t = GRAIN * clamp(.8 + (lr * .6 + islandR * .4) * 1.2, .7, 4.5); const p = W.grainPriceR[r] = W.grainPriceR[r] ? W.grainPriceR[r] * .5 + t * .5 : t;
      if (p >= GRAIN * 2.2 && !W.dearR[r] && W.grainPrice < GRAIN * 2) { W.dearR[r] = true; fact({ verb: 'grainDear', size: 2, place: null, region: r, price: +p.toFixed(0) }); } else if (p < GRAIN * 1.3) W.dearR[r] = false; }
  });
  // grain on credit, and a seller's price beyond coin
  recipe({ goal: 'food', key: 'food.credit', who: 'f', time: 1, cost: 0, ok: a => a.coin < needCost(a) * .5 && W.loans.filter(l => l.open && l.to === a.name).reduce((s, l) => s + l.amount, 0) < taxYear(a),
    w: a => mult(leaderOf(a).vals.fair, 1.5),
    steps: [a => {
      const s = facs().filter(f => f !== a && spare(f) > 1.5 && !a.wars.has(f.name) && !cutBetween(a.name, f.name) && peek(f.name, a.name).trust >= 2.5 && peek(f.name, a.name).griev < 5).sort((x, y) => peek(y.name, a.name).trust - peek(x.name, a.name).trust)[0];
      if (!s) return 'fail';
      // a seller with an unanswered wrong against the buyer names that as the price
      const owed = W.wrongs.find(w => w.open && w.to === s.name && w.by === a.name && W.year - w.y < 15);
      if (owed) {
        const c = CLAIM[owed.kind](owed); const can = !c.amount || a.coin >= c.amount;
        const yes = can && rnd() < .6;
        fact({ verb: 'grainTerms', fac: s.name, tfac: a.name, actor: s.leader, target: a.leader, place: (HELP.leaderOf(s) || {}).place, size: 3, what: c.what, amount: c.amount, for: wrongText(owed), agreed: yes });
        if (!yes) return 'fail';
        if (c.amount) moveCoin(a, s, c.amount);
        if (owed.kind === 'land' && W.places[W.facts[owed.factId].place].holder === a.name) giveLand(a, s, W.facts[owed.factId].place, 'returned');
        closeWrong(owed, 'paid'); SETTLED[s.name + '|' + a.name] = W.year;
      }
      const want = Math.min(shortfall(a) * a.size, (spare(s) - 1) * s.size); if (want <= 0) return 'fail';
      const cap = Math.min(a.coin + taxYear(a) * .5, want * grainPrice(a)); const want2 = Math.min(want, cap / grainPrice(a));
      const price = Math.round(want2 * grainPrice(a));
      const cash = Math.min(Math.round(a.coin), price); moveCoin(a, s, cash); a.grain += want2; s.grain -= want2; hungerOf(a);
      if (price - cash > 0) newLoan(s.name, a.name, price - cash, .12, 3, 'grain');
      fact({ verb: 'grainOnCredit', fac: a.name, tfac: s.name, actor: a.leader, target: s.leader, place: (HELP.leaderOf(a) || {}).place, size: 2, amount: Math.round(price - cash) });
      return 'done';
    }] });

  // ======== debts (16 keep a promise / repay, 17 escape a debt) ========
  function newLoan(from, to, amount, rate, years, what) { const old = W.loans.find(l => l.open && !l.called && l.from === from && l.to === to); if (old) { old.adds = (old.adds || 0) + 1; old.amount += Math.round(amount); old.principal = (old.principal || old.amount) + Math.round(amount); return old; } const l = { id: W.loans.length, from, to, amount: Math.round(amount), rate, y: W.year, due: W.year + years, open: true, what }; W.loans.push(l); return l; }
  EXT.newLoan = newLoan;
  const holder = id => W.factions[id] || P(id);
  const loanText = l => l.what === 'grain' ? (l.adds ? 'the grain debts run up since ' + l.y : 'the grain debt of ' + l.y) : 'the loan of ' + l.y;
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const l of W.loans.filter(l => l.open)) {
      const lf = holder(l.from), df = holder(l.to);
      if (!lf || !df || lf.died || lf.gone || df.died || df.gone) { l.open = false; continue; }
      l.principal = l.principal || l.amount; if (!l.called && l.amount < l.principal * 2) l.amount = Math.round(Math.min(l.principal * 2, l.amount * (1 + l.rate)));
      if (W.year < l.due) continue;
      if (l.called) {
        if (W.year >= l.due + 2) { /* the debtor has let it run: default, or land in payment */
          l.open = false;
          const lfac = W.factions[l.from] || fac(lf), dfac = W.factions[l.to] || fac(df);
          if (W.factions[l.from] && W.factions[l.to] && dfac.places.length > 1 && baseStrength(lfac) > baseStrength(dfac) * 1.5 && rnd() < .6) {
            const pl = dfac.places.map(n => W.places[n]).sort((x, y) => x.size - y.size)[0];
            fact({ verb: 'placeForDebt', fac: lfac.name, tfac: dfac.name, actor: lfac.leader, target: dfac.leader, place: pl.name, size: 6, tags: 'seize', byFac: lfac.name, harmFaction: dfac.name, amount: l.amount, why: [loanText(l) + ' unpaid'] });
            giveLand(dfac, lfac, pl.name, 'debt');
          } else fact({ verb: 'debtDefault', fac: dfac.name, tfac: lfac.name, actor: df.id || df.leader, target: lf.id || lf.leader, place: (P(df.id || df.leader) || {}).place || dfac.places[0], size: 3, tags: 'debtDefault', byFac: dfac.name, harmFaction: lfac.name, debt: l.amount, why: [loanText(l)] });
        }
        continue;
      }
      // due: call it in, or let it run if the lender is soft and the debtor is struggling
      const lead = leaderOf(lf);
      if (rnd() < clamp(.5 + (lead.temper === 'hard' ? .3 : 0) - (lead.vals.mercy - 1) * .5, .2, .95)) {
        l.called = true; l.due = W.year;
        fact({ verb: 'debtCalled', fac: (lf.id ? lf.faction : lf.name), tfac: (df.id ? df.faction : df.name), actor: lf.id || lf.leader, target: df.id || df.leader, place: (P(lf.id || lf.leader) || {}).place, size: 2, amount: l.amount, what: loanText(l) });
        addGoal(df, (df.coin >= l.amount * .5) ? 'repay' : 'escapeDebt', l.id, [loanText(l) + ' called in: ' + l.amount.toLocaleString('en-US') + ' coin'], { loan: l.id, urg: 3 });
      } else l.due += 2;
    }
  });
  const loanOf = g => W.loans[g.loan];
  GOALS.repay = { who: 'both', maxAge: 8, done: (a, g) => !loanOf(g).open };
  GOALS.escapeDebt = { who: 'both', maxAge: 8, done: (a, g) => !loanOf(g).open };
  const closeLoan = (l, how) => { l.open = false; l.how = how; };
  recipe({ goal: 'repay', key: 'repay.pay', who: 'both', time: 1, cost: 0, ok: (a, g) => a.coin >= loanOf(g).amount,
    w: a => mult(leaderOf(a).vals.fair, 1.5),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; moveCoin(a, holder(l.from), l.amount); closeLoan(l, 'paid'); fact({ verb: 'debtPaid', actor: a.id || a.leader, target: holder(l.from).id || holder(l.from).leader, fac: (a.id ? a.faction : a.name), tfac: (holder(l.from).id ? holder(l.from).faction : holder(l.from).name), place: (P(a.id || a.leader) || {}).place, size: 2, tags: 'debtPaid', amount: l.amount }); return 'done'; }] });
  recipe({ goal: 'repay', key: 'repay.serve', who: 'f', time: 2, cost: 0, ok: (a, g) => !!W.factions[loanOf(g).from],
    w: a => mult(leaderOf(a).vals.honour),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; const lf = W.factions[l.from]; const yes = rnd() < clamp(.3 + leaderOf(lf).vals.order * .2, .1, .8); if (!yes) return 'fail'; a.serving = W.year + 2; closeLoan(l, 'served'); fact({ verb: 'debtServed', fac: a.name, tfac: lf.name, actor: a.leader, target: lf.leader, place: (HELP.leaderOf(a) || {}).place, size: 3, amount: l.amount }); return 'done'; }] });
  recipe({ goal: 'repay', key: 'repay.workOff', who: 'p', time: 1, cost: 0, ok: (a, g) => !!P(loanOf(g).from),
    w: a => mult(1 / a.vals.honour),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; a.bondedTo = l.from; a.bondUntil = W.year + 4; closeLoan(l, 'worked'); fact({ verb: 'debtWorked', actor: a.id, target: l.from, place: a.place, size: 2, people: a.people }); return 'done'; }] });
  recipe({ goal: 'repay', key: 'repay.time', who: 'both', time: 1, cost: 0, ok: (a, g) => !loanOf(g).delayed,
    w: a => mult(1 / leaderOf(a).vals.honour),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; const lf = holder(l.from); const gift = Math.round(Math.min(a.coin, l.amount * .05)); const k = a.id || a.name; const yes = rnd() < clamp(.3 + peek(lf.id || lf.name, k).trust / 12 + leaderOf(lf).vals.mercy * .2, .1, .85); fact({ verb: yes ? 'debtDelayed' : 'debtDelayRefused', actor: a.id || a.leader, target: lf.id || lf.leader, fac: (a.id ? a.faction : a.name), tfac: (lf.id ? lf.faction : lf.name), place: (P(a.id || a.leader) || {}).place, size: 1, amount: gift }); if (!yes) return 'fail'; moveCoin(a, lf, gift); l.delayed = true; l.called = false; l.due = W.year + 2; return 'done'; }] });
  recipe({ goal: 'escapeDebt', key: 'escape.renegotiate', who: 'both', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.fair),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; const lf = holder(l.from); const yes = rnd() < clamp(.25 + leaderOf(lf).vals.fair * .2 + leaderOf(lf).vals.mercy * .15, .1, .8); fact({ verb: yes ? 'debtHalved' : 'debtDelayRefused', actor: a.id || a.leader, target: lf.id || lf.leader, fac: (a.id ? a.faction : a.name), tfac: (lf.id ? lf.faction : lf.name), place: (P(a.id || a.leader) || {}).place, size: 2, amount: Math.round(l.amount / 2) }); if (!yes) return 'fail'; l.amount = Math.round(l.amount / 2); l.principal = l.amount; l.rate = 0; l.halved = true; l.called = false; l.due = W.year + 3; return 'done'; }] });
  recipe({ goal: 'escapeDebt', key: 'escape.patron', who: 'f', time: 1, cost: 0,
    w: a => mult(1 / leaderOf(a).vals.honour),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; const pat = facs().filter(f => f !== a && f.name !== l.from && f.coin > l.amount * 2 && peek(f.name, a.name).trust >= 3.5 && peek(f.name, a.name).griev < 3).sort((x, y) => peek(y.name, a.name).trust - peek(x.name, a.name).trust)[0]; if (!pat) return 'fail'; const lf = holder(l.from); moveCoin(pat, lf, l.amount); closeLoan(l, 'patron'); newLoan(pat.name, a.name, l.amount, .06, 5, 'loan'); fact({ verb: 'debtPatron', fac: a.name, tfac: pat.name, ofac: (lf.id ? lf.faction : lf.name), actor: a.leader, target: pat.leader, place: (HELP.leaderOf(a) || {}).place, size: 3, amount: l.amount }); return 'done'; }] });
  recipe({ goal: 'escapeDebt', key: 'escape.flee', who: 'p', time: 1, cost: 0,
    w: a => mult(1 / a.vals.kin, 1 / a.vals.honour),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; const to = facs().filter(f => f.name !== a.faction && f.name !== (P(l.from) || {}).faction).sort(() => rnd() - .5)[0]; if (!to) return 'fail'; const from = a.faction; a.faction = to.name; a.place = to.places[0] || a.place; ALIVE = null; closeLoan(l, 'fled'); fact({ verb: 'fledDebt', actor: a.id, target: l.from, fac: from, tfac: to.name, place: a.place, size: 2 }); L(l.from, a.id).griev += 3; return 'done'; }] });
  recipe({ goal: 'escapeDebt', key: 'escape.refuse', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.fair, TEMPER_W(leaderOf(a), 'hard', 1.4)),
    steps: [(a, g) => { const l = loanOf(g); if (!l || !l.open) return 'done'; l.due = W.year - 2; return 'done'; }] }); /* the default lands at the next reckoning */

  // ======== wealth (24): factions and persons ========
  GOALS.wealth = { who: 'both', maxAge: 12, done: (a, g) => a.id ? a.coin >= (g.aim || 0) : a.coin >= taxYear(a) * .6 };
  HOOKS.cands.push((f, cands) => {
    const lead = HELP.leaderOf(f); if (!lead) return;
    if (f.coin < taxYear(f) * .25) cands.push({ type: 'wealth', target: null, cause: 'an empty treasury' });
    else if (lead.temper === 'hard' && lead.vals.fair < 1.1 && rnd() < .04) cands.push({ type: 'wealth', target: null, cause: 'the leader wanted a fuller treasury' });
  });
  HOOKS.score.wealth = (m, f) => (1 - Math.min(1, f.coin / taxYear(f))) * 3 + (m.temper === 'hard' ? .5 : 0) + (1.2 - m.vals.fair);
  HOOKS.commons.wealth = () => .3;
  HOOKS.person.push((p, f) => {
    if (p.role === 'head' && p.coin < DAY * 300 && rnd() < .05) addGoal(p, 'wealth', null, ['short of coin'], { aim: p.coin + DAY * 600 });
    else if (p.vals.fair < .9 && p.temper !== 'soft' && rnd() < .01) addGoal(p, 'wealth', null, ['greed'], { aim: p.coin + DAY * 1500 });
  });
  recipe({ goal: 'wealth', key: 'wealth.holdings', who: 'f', time: 4, cost: a => Math.round(taxYear(a) * .2), ok: a => a.coin >= taxYear(a) * .2,
    w: a => mult(leaderOf(a).vals.fair, leaderOf(a).vals.order),
    steps: [a => { a.coin -= Math.round(taxYear(a) * .2); fact({ verb: 'holdings', fac: a.name, actor: a.leader, place: a.places[0], size: 2 }); return 'next'; }, a => { a.taxBonus = (a.taxBonus || 1) * 1.05; return 'done'; }] });
  recipe({ goal: 'wealth', key: 'wealth.tax', who: 'f', time: 1, cost: 0, ok: a => !(a.taxHike > W.year),
    w: a => mult(1 / leaderOf(a).vals.mercy, TEMPER_W(leaderOf(a), 'hard', 1.3)),
    steps: [a => { a.taxHike = W.year + 3; a.unrest = (a.unrest || 0) + 1; const l = HELP.leaderOf(a); if (l) l.legit = Math.max(.3, l.legit - .1); fact({ verb: 'taxRaised', fac: a.name, actor: a.leader, place: a.places[0], size: 2 }); return 'done'; }] });
  recipe({ goal: 'wealth', key: 'wealth.lend', who: 'f', time: 1, cost: 0, ok: a => a.coin > taxYear(a) * .8,
    w: a => mult(leaderOf(a).vals.fair),
    steps: [a => { const b = facs().filter(f => f !== a && f.coin < taxYear(f) * .3 && peek(a.name, f.name).griev < 4 && !a.wars.has(f.name)).sort((x, y) => x.coin - y.coin)[0]; if (!b) return 'fail'; const amt = Math.round(Math.min(a.coin * .3, taxYear(b) * .5)); if (rnd() > .7) return 'fail'; moveCoin(a, b, amt); newLoan(a.name, b.name, amt, .12, 4, 'loan'); fact({ verb: 'loanMade', fac: a.name, tfac: b.name, actor: a.leader, target: b.leader, place: (HELP.leaderOf(a) || {}).place, size: 2, amount: amt }); return 'done'; }] });
  recipe({ goal: 'wealth', key: 'wealth.plunder', who: 'f', time: 1, cost: 0,
    ok: a => facs().some(t => t !== a && borders(a, t) && !allied(a.name, t.name) && !recentPeace(a.name, t.name)),
    w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.fair, 1 / leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'hard', 1.5)),
    steps: [a => {
      const t = facs().filter(t => t !== a && borders(a, t) && !allied(a.name, t.name) && !recentPeace(a.name, t.name)).sort((x, y) => y.coin * strength(a) / strength(y) - x.coin * strength(a) / strength(x))[0]; if (!t) return 'fail';
      const pl = EXT.nearPlace(a, t); if (!pl) return 'fail'; const s = strength(a) * .5 * EXT.reachMult(a, pl.name), d = strength(t) * .35 * (1 + pl.walls * .3); const win = rnd() < s / (s + d);
      const away = (t.withdrawn || 0) > W.year ? .4 : 1;
      let lootCoin = 0, loot = 0; if (win) { lootCoin = Math.round(Math.min(t.coin * .08, a.size * DAY * 4) * away); loot = Math.round(Math.min(t.grain * .05, a.size) * away); moveCoin(t, a, lootCoin); t.grain -= loot; a.grain += loot; }
      L(t.name, a.name).fear += win ? 1.5 : .5;
      fact({ verb: win ? 'plunder' : 'plunderFail', fac: a.name, tfac: t.name, actor: a.leader, target: t.leader, place: pl.name, size: 3, tags: 'plunder', harmFaction: t.name, lootCoin, loot });
      return win ? 'done' : 'fail';
    }] });
  recipe({ goal: 'wealth', key: 'wealth.ransom', who: 'both', time: 2, cost: 0,
    ok: a => (a.id ? a.retainers >= 3 && !!fac(a) : true) && facs().some(t => t.name !== (a.id ? a.faction : a.name) && borders(a.id ? fac(a) : a, t)),
    w: a => mult(leaderOf(a).vals.honour, 1 / leaderOf(a).vals.mercy),
    steps: [a => { const af = a.id ? fac(a) : a; const t = facs().filter(t => t !== af && borders(af, t) && !allied(af.name, t.name)).sort(() => rnd() - .5)[0]; if (!t) return 'fail'; return capture(a, t, 'for ransom') ? 'done' : 'fail'; }] });
  recipe({ goal: 'wealth', key: 'wealth.venture', who: 'p', time: 4, cost: DAY * 150, ok: a => a.coin >= DAY * 150,
    w: a => mult(a.vals.fair),
    steps: [a => { a.coin -= DAY * 150; return 'next'; }, a => { const ok = rnd() < .6; if (ok) { a.coin += DAY * (250 + rnd() * 300); a.estate += 3; } fact({ verb: ok ? 'ventureWon' : 'ventureLost', actor: a.id, place: a.place, size: 1, vis: 'private' }); return ok ? 'done' : 'fail'; }] });
  recipe({ goal: 'wealth', key: 'wealth.marryRich', who: 'p', time: 2, cost: 0, ok: a => !HELP.married(a) && age(a) < PEOPLES[a.people].life * .5,
    w: a => mult(1 / a.vals.honour),
    steps: [a => { const c = alive().filter(q => !HELP.married(q) && !q.captive && q.sex !== a.sex && q.house !== a.house && age(q) >= PEOPLES[q.people].adult && age(q) < PEOPLES[q.people].life * .5 && q.coin > a.coin * 2).sort((x, y) => y.coin - x.coin)[0]; if (!c || rnd() > .5) return 'fail'; marry(a, c, 'for ' + (c.sex === 'F' ? 'her' : 'his') + ' fortune'); return 'done'; }] });
  recipe({ goal: 'wealth', key: 'wealth.steal', who: 'p', time: 1, cost: 0, ok: a => !a.offices.length && a.role !== 'head',
    w: a => mult(1 / a.vals.fair, 1 / a.vals.order, a.temper === 'sharp' ? 1.4 : 1),
    steps: [a => { const v = alive().filter(q => q.faction !== a.faction && !q.captive && q.coin > DAY * 1000 && q.place === a.place && W.year - (q.robbedY || -99) > 5).sort((x, y) => y.coin - x.coin)[0] || alive().filter(q => q.faction !== a.faction && q.coin > DAY * 1500).sort(() => rnd() - .5)[0]; if (!v) return 'fail'; const ok = !(EXT.madeStops && EXT.madeStops('theft', { place: v.place, victim: v, actor: a.id, fac: a.faction })) && rnd() < .5; const amt = ok ? Math.round(v.coin * .15) : 0; v.robbedY = W.year; if (ok) moveCoin(v, a, amt); fact({ verb: ok ? 'theft' : 'theftFail', actor: a.id, target: v.id, place: v.place, size: 2, vis: ok ? 'hidden' : 'public', harm: 1, tags: ok ? null : 'plunder', lootCoin: amt, harmFaction: ok ? null : v.faction }); return ok ? 'done' : 'fail'; }] });

  // ======== raise standing (27): the rest of the recipes ========
  HOOKS.person.push((p, f) => {
    const young = age(p) < PEOPLES[p.people].life * .35;
    if (young && p.retainers >= 2 && rnd() < .006 * Math.pow(p.vals.honour, 3)) addGoal(p, 'standing', null, ['to win a name']);
  });
  recipe({ goal: 'standing', key: 'standing.deeds', who: 'p', time: 1, cost: 0, ok: a => a.retainers >= 2 && !a.captive,
    w: a => mult(a.vals.honour, a.vals.honour, a.temper === 'hard' ? 1.4 : 1, 1 / a.vals.order),
    steps: [a => {
      const af = fac(a); if (!af) return 'fail';
      const ts = facs().filter(t => t !== af && borders(af, t) && !allied(af.name, t.name) && EXT.nearPlace(a, t)); if (!ts.length) return 'fail';
      const t = ts.sort((x, y) => peek(a.id, y.name).griev + peek(af.name, y.name).griev - peek(a.id, x.name).griev - peek(af.name, x.name).griev + (rnd() - .5) * 4)[0];
      const pl = EXT.nearPlace(a, t); if (!pl) return 'fail'; const win = rnd() < clamp(.35 + a.retainers * .03 + (a.vals.honour - 1) * .2 - pl.walls * .05, .15, .8);
      if (win) { const got0 = EXT.herdTake ? EXT.herdTake(pl.name, .06 + a.retainers * .006, af, .6) : null; const got = got0 && got0.n ? got0 : null; const take = got ? Math.round(got.value * .2) : Math.round(DAY * 40 * a.retainers); a.coin += take; /* the herds are driven off (to the raider's own town); a fifth is sold on the way and the rest reach home, less those lost on the drive (2026-12-18) */ a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 2, -10, 10); fact({ verb: 'cattleRaid', fac: af.name, tfac: t.name, actor: a.id, target: t.leader, place: pl.name, size: 2, tags: 'deedRaid', byFac: af.name, harmFaction: t.name, lootCoin: take, head: got ? got.n : null }); L(t.name, af.name).fear += .3; return 'done'; }
      const dead = rnd() < .2; a.retainers = Math.max(0, a.retainers - 2);
      fact({ verb: 'cattleRaidFail', fac: af.name, tfac: t.name, actor: a.id, target: t.leader, place: pl.name, size: 2, tags: 'deedRaid', byFac: af.name, harmFaction: t.name, dead });
      if (dead) kill(a, 'raid'); return 'fail';
    }] });
  recipe({ goal: 'standing', key: 'standing.gifts', who: 'p', time: 2, cost: DAY * 400, ok: a => a.coin >= DAY * 400 && !!homePlace(a),
    w: a => mult(a.vals.fair, a.vals.kin),
    steps: [a => { a.coin -= DAY * 400; a.estate += 5; a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 1.5, -10, 10); fact({ verb: 'buildHall', actor: a.id, place: homePlace(a), size: 2, tags: 'gift', what: pick(['a hall', 'a bridge', 'a granary', 'a well-house', 'a road shrine']) }); return 'done'; }] });
  recipe({ goal: 'standing', key: 'standing.healer', who: 'p', time: 1, cost: 0, ok: a => ((W.weather || 1) < .8 || (fac(a) || {}).inFamine) && a.faiths[0].dev > 1.05 && W.year - (a.healedY || -99) > 3,
    w: a => mult(a.vals.mercy, a.vals.mercy, a.faiths[0].dev),
    steps: [a => { a.healedY = W.year; a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 2, -10, 10); fact({ verb: 'healed', actor: a.id, place: homePlace(a), size: 2, tags: 'heal' }); return 'done'; }] });
  recipe({ goal: 'standing', key: 'standing.craft', who: 'p', time: 3, cost: DAY * 300, ok: a => a.coin >= DAY * 300 && a.estate > 50,
    w: a => mult(a.vals.fair),
    steps: [a => { a.coin -= DAY * 300; return 'next'; }, a => { const to = P((fac(a) || {}).leader); if (!to || to === a) return 'fail'; L(to.id, a.id).trust += 1.5; a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 1, -10, 10); fact({ verb: 'masterworkGift', actor: a.id, target: to.id, place: a.place, size: 2, tags: 'gift', what: pick(['an Edgeglass blade', 'a Forgeiron helm', 'a Nacre-scaled coat', 'an inlaid Ringstone seal', 'a Sandglass lamp']) }); return 'done'; }] });
  recipe({ goal: 'standing', key: 'standing.found', who: 'p', time: 4, cost: DAY * 800, ok: a => a.coin >= DAY * 800 && !a.founded && !!homePlace(a),
    w: a => mult(a.vals.order, a.charisma),
    steps: [a => { a.coin -= DAY * 800; return 'next'; }, a => { const hp = homePlace(a); const opts = ['the Ledger Hall', 'the Stone-Tenders\' Lodge', 'the Weavers\' Guild', 'the Lamp School', 'the Net-Menders\' Hall', 'the Smiths\' Fellowship'].map(x => x + ' of ' + (hp || 'the hills')).filter(x => !usedNames.has(x)); if (!opts.length) return 'fail'; a.founded = pick(opts); usedNames.add(a.founded); a.estate += 10; a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 2, -10, 10); fact({ verb: 'founded', actor: a.id, place: homePlace(a), size: 3, tags: 'gift', what: a.founded }); return 'done'; }] });
  recipe({ goal: 'standing', key: 'standing.match', who: 'p', time: 2, cost: 0, ok: a => !HELP.married(a) && age(a) < PEOPLES[a.people].life * .45,
    w: a => mult(a.vals.kin),
    steps: [a => { const c = alive().filter(q => !HELP.married(q) && !q.captive && q.sex !== a.sex && q.house !== a.house && age(q) >= PEOPLES[q.people].adult && age(q) < PEOPLES[q.people].life * .5 && infl(q) > infl(a) * 1.3).sort((x, y) => infl(y) - infl(x))[0]; if (!c || rnd() > .45) return 'fail'; marry(a, c, 'a match above ' + (a.sex === 'F' ? 'her' : 'his') + ' rank'); a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 1, -10, 10); return 'done'; }] });

  // ======== captives (14): taking, holding, ransom, exchange, rescue, appeal ========
  function capture(a, t, why) {
    const af = a.id ? fac(a) : a; const v = members(t).filter(q => !q.captive && q.id !== t.leader && age(q) >= 14 && W.year - (q.releasedY ?? -99) >= 5).sort((x, y) => infl(y) - infl(x))[Math.floor(rnd() * 3)]; if (!v) return false;
    const s = !a.id ? strength(a) * .4 : a.retainers + 3, d = (!a.id ? strength(t) * .3 : 6 + v.retainers);
    const ok = rnd() < s / (s + d);
    fact({ verb: ok ? 'capture' : 'captureFail', fac: af.name, tfac: t.name, actor: a.id || a.leader, target: v.id, place: (EXT.nearPlace(a, t) || placeOf(t) || {}).name || v.place, size: 3, tags: 'capture', harm: ok ? 2 : 0, harmFaction: t.name, byFac: af.name, why: [why] });
    if (!ok) return false;
    const forM = /^to exchange for /.test(why) ? W.captives.map(P).find(c => c && c.captive && c.captive.by === t.name && why.endsWith(full(c))) : null;
    v.captive = { forId: forM ? forM.id : null, by: af.name, holder: a.id || null, since: W.year * 4 + W.season, ransom: Math.round(DAY * (v.role === 'head' ? 900 : 300) * (v.offices.length ? 2 : 1)) };
    W.captives.push(v.id); return true;
  }
  EXT.capture = capture;
  function release(v, how, extra) { const c = v.captive; v.captive = null; v.releasedY = W.year; W.captives = W.captives.filter(id => id !== v.id); fact({ verb: 'released', actor: v.id, fac: v.faction, tfac: c.by, place: v.place, size: 2, how, ...extra }); }
  EXT.release = release;
  HOOKS.economy.push(() => { for (const id of [...W.captives]) { const q = P(id); if (!q || !q.captive || !q.captive.forId) continue; const other = P(q.captive.forId); if (!other || other.died || !other.captive) release(q, 'let go'); } });
  GOALS.freeCaptive = { who: 'both', maxAge: 20, done: (a, g) => !P(g.target) || P(g.target).died || !P(g.target).captive || P(g.target).captive.by === (a.id ? a.faction : a.name) };
  HOOKS.cands.push((f, cands) => { for (const id of W.captives) { const v = P(id); if (v && !v.died && v.faction === f.name && !f.goals.some(g => g.type === 'freeCaptive' && g.target === id)) cands.push({ type: 'freeCaptive', target: id, cause: full(v) + ' held by ' + v.captive.by }); } });
  HOOKS.score.freeCaptive = (m, f, c) => (kin(m).some(k => k.id === c.target) ? 4 : 1.2) * m.vals.kin;
  HOOKS.commons.freeCaptive = () => .6;
  HOOKS.person.push(p => { for (const k of kin(p)) if (k.captive && rnd() < .3) addGoal(p, 'freeCaptive', k.id, [full(k) + ' held by ' + k.captive.by]); });
  recipe({ goal: 'freeCaptive', key: 'free.ransom', who: 'both', time: 1, cost: (a, g) => (P(g.target).captive || {}).ransom || 0, ok: (a, g) => P(g.target).captive && a.coin >= P(g.target).captive.ransom,
    w: a => mult(leaderOf(a).vals.kin, leaderOf(a).vals.fair),
    steps: [(a, g) => { const v = P(g.target), c = v.captive; const cf = W.factions[c.by]; if (!cf) { release(v, 'freed'); return 'done'; } moveCoin(a, c.holder && P(c.holder) && !P(c.holder).died ? P(c.holder) : cf, c.ransom); release(v, 'ransomed', { amount: c.ransom, payer: a.id || a.leader }); return 'done'; }] });
  recipe({ goal: 'freeCaptive', key: 'free.exchange', who: 'f', time: 2, cost: 0, ok: (a, g) => P(g.target).captive && !!W.factions[P(g.target).captive.by],
    w: a => mult(leaderOf(a).vals.honour),
    steps: [(a, g) => { const cf = W.factions[P(g.target).captive.by]; return capture(a, cf, 'to exchange for ' + full(P(g.target))) ? 'next' : 'fail'; },
      (a, g) => { const v = P(g.target); if (!v.captive) return 'done'; const cf = W.factions[v.captive.by]; const mine = W.captives.map(P).find(q => q && q.faction === cf.name && q.captive.by === a.name); if (!mine) return 'fail'; release(v, 'exchanged', { other: mine.id }); release(mine, 'exchanged', { other: v.id }); return 'done'; }] });
  recipe({ goal: 'freeCaptive', key: 'free.rescue', who: 'both', time: 2, cost: 0, ok: (a, g) => P(g.target).captive && (!a.id || a.retainers >= 2),
    w: a => mult(leaderOf(a).vals.honour, leaderOf(a).vals.kin),
    steps: [(a, g) => { const v = P(g.target), cf = W.factions[v.captive.by]; if (!cf) { release(v, 'freed'); return 'done'; } const s = !a.id ? strength(a) * .3 : a.retainers + 2, d = strength(cf) * .25; const ok = rnd() < s / (s + d) * .8;
      if (ok) { fact({ verb: 'rescued', fac: (a.id ? a.faction : a.name), tfac: cf.name, actor: (a.id || a.leader) === v.id ? null : a.id || a.leader, target: v.id, place: placeOf(cf).name, size: 3, tags: 'rescue', byFac: (a.id ? a.faction : a.name), harmFaction: cf.name }); release(v, 'rescued'); return 'done'; }
      const died = rnd() < .2; fact({ verb: 'rescueFailed', fac: (a.id ? a.faction : a.name), tfac: cf.name, actor: (a.id || a.leader) === v.id ? null : a.id || a.leader, target: v.id, place: placeOf(cf).name, size: 3, died }); if (died) { kill(v, 'rescue'); W.captives = W.captives.filter(id => id !== v.id); } return 'fail'; }] });
  recipe({ goal: 'freeCaptive', key: 'free.appeal', who: 'both', time: 2, cost: 0, ok: (a, g) => P(g.target).captive && !P(g.target).captive.appealed && alive().some(p => p.id !== g.target && !p.captive && p.people === 'Tadoro' && age(p) > 30 && p.faction !== P(g.target).captive.by && p.faction !== (a.id ? a.faction : a.name)),
    w: a => mult(leaderOf(a).vals.order, leaderOf(a).vals.fair),
    steps: [(a, g) => { const v = P(g.target); if (!v.captive || v.captive.appealed) return 'fail'; const cf = W.factions[v.captive.by]; if (!cf) { release(v, 'freed'); return 'done'; } const arb = alive().filter(p => p.id !== v.id && !p.captive && p.people === 'Tadoro' && age(p) > 30 && p.faction !== cf.name && p.faction !== (a.id ? a.faction : a.name)).sort((x, y) => y.vals.fair - x.vals.fair)[0]; if (!arb) return 'fail'; v.captive.appealed = true; const claimF = a.id ? W.factions[a.faction] : a; const cvc = comply(cf, claimF, { stakes: 'captive', arbiter: true, who: full(v) }); const yes = cvc.yes; if (!yes && claimF) defied(cf, claimF, cvc); fact({ verb: 'captiveRuling', actor: arb.id, fac: (a.id ? a.faction : a.name), tfac: cf.name, target: v.id, place: arb.place, size: 2, tags: 'arbiter', accepted: yes, choice: cvc.why }); if (!yes) return 'fail'; release(v, 'released by ruling'); return 'done'; }] });
  // captors: Qotiro keep the unransomed as bondservants; others let them go in time
  HOOKS.economy.push(() => {
    for (const id of [...W.captives]) { const v = P(id); if (!v || v.died) { W.captives = W.captives.filter(x => x !== id); continue; } const c = v.captive; if (!c) { W.captives = W.captives.filter(x => x !== id); continue; } const held = W.year * 4 + W.season - c.since;
      if (held >= 12 && !c.bonded) { const cf = W.factions[c.by]; if (cf && cf.people === 'Qotiro') { c.bonded = true; fact({ verb: 'bonded', fac: c.by, tfac: v.faction, actor: cf.leader, target: v.id, place: (cf.places[0] || v.place), size: 3, tags: 'capture', harm: 1 }); } else release(v, 'let go'); } }
  });

  // ======== secure safety (23) ========
  GOALS.safety = { who: 'f', maxAge: 16, done: (a, g) => !W.factions[g.target] || W.factions[g.target].gone || (a.safeUntil || 0) > W.year || strength(a) >= baseStrength(W.factions[g.target]) * 1.1 };
  HOOKS.cands.push((f, cands) => {
    if ((f.safeUntil || 0) > W.year || f.goals.some(g => g.type === 'safety')) return;
    for (const g of facs()) if (g !== f && borders(f, g) && !allied(f.name, g.name) && baseStrength(g) > strength(f) * 1.4) {
      const fear = peek(f.name, g.name).fear, griev = peek(f.name, g.name).griev, grabbed = W.facts.slice(-200).some(x => x.verb === 'placeTaken' && x.fac === g.name && W.year - x.y < 10);
      if (fear > 2 || griev > 4 || grabbed) cands.push({ type: 'safety', target: g.name, cause: 'fear of ' + g.name + (grabbed ? ', who had been taking land' : '') });
    }
  });
  HOOKS.score.safety = (m, f, c) => (1 + peek(f.name, c.target).fear / 2) * (m.temper === 'wary' ? 1.4 : 1);
  HOOKS.commons.safety = () => 1;
  recipe({ goal: 'safety', key: 'safety.walls', who: 'f', time: 4, cost: a => DAY * 3000 * (placeOf(a) ? placeOf(a).walls + 1 : 1), ok: a => a.places.length > 0 && a.coin >= DAY * 3000 * (placeOf(a).walls + 1),
    w: a => mult(leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'wary', 1.4)),
    steps: [a => { const pl = a.places.length && placeOf(a); if (!pl) return 'fail'; a.coin -= DAY * 3000 * (pl.walls + 1); return 'next'; }, (a, g) => { const pl = a.places.length && placeOf(a); if (!pl) return 'fail'; pl.walls++; a.safeUntil = W.year + 8; fact({ verb: 'wallsBuilt', fac: a.name, actor: a.leader, place: pl.name, size: 2, tags: 'walls', why: g.why }); return 'done'; }] });
  recipe({ goal: 'safety', key: 'safety.ally', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.order, leaderOf(a).vals.outsiders),
    steps: [(a, g) => {
      const h = facs().filter(f => f !== a && f.name !== g.target && !a.wars.has(f.name) && !allied(a.name, f.name) && peek(f.name, a.name).griev < 3).sort((x, y) => (peek(y.name, g.target).fear + peek(y.name, g.target).griev + peek(y.name, a.name).trust) - (peek(x.name, g.target).fear + peek(x.name, g.target).griev + peek(x.name, a.name).trust))[0]; if (!h) return 'fail';
      const yes = rnd() < clamp(.15 + (peek(h.name, g.target).fear + peek(h.name, g.target).griev) / 12 + peek(h.name, a.name).trust / 15, .05, .85);
      fact({ verb: yes ? 'alliance' : 'allianceRefused', fac: a.name, tfac: h.name, ofac: g.target, actor: a.leader, target: h.leader, place: (HELP.leaderOf(a) || {}).place, size: 3, tags: yes ? 'alliance' : null });
      if (!yes) return 'fail';
      W.allies.push({ a: a.name, b: h.name, kind: 'ally', active: true, since: W.year, against: g.target }); a.safeUntil = W.year + 10;
      const x = single(a)[0], y = single(h).find(q => x && q.sex !== x.sex); if (x && y && rnd() < .5) marry(x, y, 'to bind the alliance of ' + a.name + ' and ' + h.name);
      return 'done';
    }] });
  recipe({ goal: 'safety', key: 'safety.protector', who: 'f', time: 1, cost: 0, ok: (a, g) => strength(a) < baseStrength(W.factions[g.target]) * .5,
    w: a => mult(1 / leaderOf(a).vals.honour, leaderOf(a).vals.order),
    steps: [(a, g) => { const pr = facs().filter(f => f !== a && f.name !== g.target && baseStrength(f) > baseStrength(W.factions[g.target]) * .8 && peek(f.name, a.name).griev < 3).sort((x, y) => baseStrength(y) - baseStrength(x))[0]; if (!pr) return 'fail'; const yes = rnd() < .6; fact({ verb: yes ? 'swore' : 'protectionRefused', fac: a.name, tfac: pr.name, actor: a.leader, target: pr.leader, place: (HELP.leaderOf(pr) || {}).place, size: 4, tags: yes ? 'swear' : null }); if (!yes) return 'fail'; W.allies.push({ a: pr.name, b: a.name, kind: 'protector', active: true, since: W.year }); W.tribute.push({ from: a.name, to: pr.name, share: .05, since: W.year, active: true, kind: 'protection' }); a.safeUntil = W.year + 15; return 'done'; }] });
  recipe({ goal: 'safety', key: 'safety.strikeFirst', who: 'f', time: 1, cost: 0, ok: (a, g) => strength(a) > baseStrength(W.factions[g.target]) * .6,
    w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.6), 1 / leaderOf(a).vals.mercy),
    steps: [(a, g) => { const t = W.factions[g.target]; const pl = t.places.length && placeOf(t); if (!pl) return 'fail'; const won = siege(a, pl, ['to strike ' + t.name + ' before they grew stronger']); a.safeUntil = W.year + 4; return won ? 'done' : 'fail'; }] });
  recipe({ goal: 'safety', key: 'safety.withdraw', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.mercy, 1 / leaderOf(a).vals.honour),
    steps: [(a, g) => { a.withdrawn = W.year + 3; a.safeUntil = W.year + 10; fact({ verb: 'withdrew', fac: a.name, actor: a.leader, place: a.places[0], size: 2, tags: 'withdraw', coast: a.places.some(n => W.places[n].coast), why: g.why }); return 'done'; }] });

  // ======== tribute (6): demand, debt trap (loans above), protection ========
  GOALS.tribute = { who: 'f', maxAge: 12, done: (a, g) => W.tribute.some(t => t.active && t.to === a.name && t.from === g.target), gone: g => isGone(g.target) };
  HOOKS.cands.push((f, cands) => {
    const lead = HELP.leaderOf(f); if (!lead || f.goals.some(g => g.type === 'tribute')) return;
    for (const g of facs()) if (g !== f && borders(f, g) && !allied(f.name, g.name) && baseStrength(g) * 2 < strength(f) && !W.tribute.some(t => t.active && t.from === g.name) && !recentPeace(f.name, g.name) && rnd() < (lead.temper === 'hard' ? .08 : .025) * (f.coin < taxYear(f) * .5 ? 2 : 1))
      cands.push({ type: 'tribute', target: g.name, cause: g.name + ' was weak, and ' + (f.coin < taxYear(f) * .5 ? 'the treasury was thin' : 'the leader saw a chance') });
  });
  HOOKS.score.tribute = m => m.vals.honour * (m.temper === 'hard' ? 1.5 : .8) * (2 - m.vals.fair);
  HOOKS.commons.tribute = () => .3;
  recipe({ goal: 'tribute', key: 'tribute.demand', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.honour, TEMPER_W(leaderOf(a), 'hard', 1.4)),
    steps: [(a, g) => { const t = W.factions[g.target]; fact({ verb: 'muster', fac: a.name, tfac: t.name, actor: a.leader, place: a.places[0], size: 2, what: 'to demand tribute of ' + t.name }); return 'next'; },
      (a, g) => { const t = W.factions[g.target]; const tl = leaderOf(t); const yes = rnd() < clamp(.2 + (1 - strength(t) / strength(a)) * .6 + peek(t.name, a.name).fear / 10 - (tl.vals.honour - 1) * .6, .05, .9);
        if (yes) { W.tribute.push({ from: t.name, to: a.name, share: .1, since: W.year, active: true, kind: 'tribute' }); fact({ verb: 'tributeAgreed', fac: t.name, tfac: a.name, actor: t.leader, target: a.leader, place: (HELP.leaderOf(t) || {}).place, size: 4, tags: 'tribute' }); return 'done'; }
        fact({ verb: 'tributeRefused', fac: t.name, tfac: a.name, actor: t.leader, target: a.leader, place: (HELP.leaderOf(t) || {}).place, size: 3, byFac: t.name, harmFaction: a.name }); g.refused = true; return 'next'; },
      (a, g) => { const t = W.factions[g.target]; const pl = t.places.length && placeOf(t); if (!pl) return 'fail'; return siege(a, pl, ['refused tribute']) ? 'done' : 'fail'; }] });
  recipe({ goal: 'tribute', key: 'tribute.protection', who: 'f', time: 1, cost: 0, ok: (a, g) => facs().some(x => x !== a && x.name !== g.target && peek(g.target, x.name).fear > 2),
    w: a => mult(leaderOf(a).vals.order),
    steps: [(a, g) => { const t = W.factions[g.target]; const yes = rnd() < clamp(.3 + Math.max(...facs().filter(x => x !== a && x !== t).map(x => peek(t.name, x.name).fear)) / 8, .1, .8); fact({ verb: yes ? 'protectionAgreed' : 'protectionRefused', fac: t.name, tfac: a.name, actor: t.leader, target: a.leader, place: (HELP.leaderOf(t) || {}).place, size: 3 }); if (!yes) return 'fail'; W.allies.push({ a: a.name, b: t.name, kind: 'protector', active: true, since: W.year }); W.tribute.push({ from: t.name, to: a.name, share: .06, since: W.year, active: true, kind: 'protection' }); return 'done'; }] });
  HOOKS.economy.push(() => {
    for (const t of W.tribute.filter(t => t.active)) {
      const from = W.factions[t.from], to = W.factions[t.to]; if (!from || !to || from.gone || to.gone) { t.active = false; continue; }
      const due = Math.min(from.coin, Math.round(taxYear(from) / 4 * t.share)); moveCoin(from, to, due);
      const fl = leaderOf(from);
      // what a sworn house weighs itself against: the overlord, plus half the strength of the other houses sworn to it, who would
      // answer a summons against an oath-breaker (2026-12-18: before, a vassal counted its allies and the overlord counted none)
      const lordW = baseStrength(to) + (t.kind === 'fealty' ? W.tribute.filter(u => u.active && u.kind === 'fealty' && u.to === to.name && u.from !== from.name).reduce((s, u) => { const v = W.factions[u.from]; return s + (v && !v.gone ? baseStrength(v) * .5 : 0); }, 0) : 0);
      if (W.season === 1 && t.kind === 'fealty' && ((strength(from) < lordW * 1.8 && !from.inFamine && peek(from.name, to.name).griev <= 5) || (W.realms || []).some(r => r.overlord === to.name && (r.shield || 0) > W.year))) continue; /* a sworn house keeps its oath while the overlord is strong (no date; 2026-12-18) */
      if (W.season === 1 && (strength(from) > lordW * 1.2 || (fl.vals.honour > 1.3 && fl.temper === 'hard' && rnd() < .05) || (from.coin < taxYear(from) * .05 && rnd() < .3))) {
        t.active = false; for (const x of W.allies) if (x.active && x.kind === 'protector' && x.a === to.name && x.b === from.name) x.active = false;
        const realm = t.kind === 'fealty' && (W.realms || []).find(r => !r.ended && r.overlord === to.name); if (realm) { fact({ verb: 'realmVassalBroke', fac: from.name, tfac: to.name, actor: from.leader, target: to.leader, place: (HELP.leaderOf(from) || {}).place, size: 4, what: realm.name, reason: EXT.reeling && EXT.reeling(realm) ? `could not pay what ${realm.capital} asked after ${EXT.reeling(realm).name}` : strength(from) > lordW * 1.2 ? `had grown stronger than ${to.name}` : `could no longer pay what was owed to ${realm.capital}`, byFac: from.name, harmFaction: to.name }); realm.blows.push('vassalBreaks'); realm.blowYear = W.year; continue; }
        fact({ verb: 'tributeStopped', fac: from.name, tfac: to.name, actor: from.leader, target: to.leader, place: (HELP.leaderOf(from) || {}).place, size: 3, byFac: from.name, harmFaction: to.name, kind: t.kind });
      }
    }
  });

  // ======== food extras (22): tighten, leave ========
  recipe({ goal: 'food', key: 'food.tighten', who: 'f', time: 1, cost: 0, ok: a => !(a.rationed >= W.year) && W.year - (a.lastRation || -99) > 3,
    w: a => mult(leaderOf(a).vals.order, 1 / leaderOf(a).vals.mercy, canBuy(a) ? .2 : 1),
    steps: [a => { a.rationed = W.year + 1; a.lastRation = W.year; hungerOf(a); a.unrest = (a.unrest || 0) + 1; const l = HELP.leaderOf(a); if (l) l.legit = Math.max(.3, l.legit - .05); fact({ verb: 'rationing', fac: a.name, actor: a.leader, place: a.places[0], size: 2, tags: 'ration' }); return 'done'; }] });
  recipe({ goal: 'food', key: 'food.leave', who: 'f', time: 1, cost: 0, ok: a => !a.outcast && a.food >= 6 && !canBuy(a) && W.year - (a.lastLeave || -99) > 6,
    w: a => mult(leaderOf(a).vals.outsiders, leaderOf(a).vals.mercy),
    steps: [a => { const to = facs().filter(f => f !== a && spare(f) > 1 && peek(f.name, a.name).griev < 4 && !a.wars.has(f.name)).sort((x, y) => spare(y) - spare(x))[0]; if (!to) return 'fail'; const n = Math.round(a.size * .12); a.lastLeave = W.year; a.size -= n; to.size += n; to.grain += 0; to.incomers = to.incomers || {}; to.incomers[a.people] = (to.incomers[a.people] || 0) + n; hungerOf(a); fact({ verb: 'migration', fac: a.name, tfac: to.name, actor: a.leader, target: to.leader, place: to.places[0], size: 3, count: n }); return 'done'; }] });

  // ======== famine's knock-on effects ========
  HOOKS.famine.push((f, ff) => {
    const l = HELP.leaderOf(f); if (l) { l.legit = Math.max(.3, l.legit - .2); l.rep[f.name] = clamp((l.rep[f.name] || 0) - 1.5, -10, 10); }
    f.unrest = (f.unrest || 0) + 2;
    if (f.people === 'Qotiro' && l && W.year - (l.omenAgainstY || -99) >= 4) { l.omenAgainstY = W.year;
      fact({ verb: 'omen', fac: f.name, actor: l.id, place: f.places[0], size: 3, cause: ff.id, why: ['the famine'] });
      for (const r of adults(f).filter(p => p.id !== l.id && W.year - Math.max(p.exiledY || -99, p.defectedY || -99) >= 10 && (!PEOPLES[p.people].leaderSex || p.sex === PEOPLES[p.people].leaderSex) && p.faiths[0].dev > 1)) if (rnd() < .3) addGoal(r, 'seat', null, ['the omens turned against ' + full(l)], { causeId: ff.id });
    }
  });
  // a people reduced to a remnant scatters: its notables join the neighbour that took most of them in, its land stands empty
  HOOKS.economy.push(() => {
    for (const f of Object.values(W.factions)) if (!f.gone && !f.player && f.size < 150 && W.year > (f.since || 0) + 2) {
      const to = facs().filter(x => x !== f && x.size > 500).sort((x, y) => ((y.incomers || {})[f.people] || 0) - ((x.incomers || {})[f.people] || 0))[0];
      fact({ verb: 'dispersed', fac: f.name, tfac: to ? to.name : null, actor: f.leader, place: f.places[0] || null, size: 6 });
      for (const pn of f.places) { W.places[pn].lastHolder = f.name; W.places[pn].emptiedY = W.year; W.places[pn].holder = null; W.places[pn].size = 0; }
      f.places = []; f.gone = true; f.goals = []; if (to) to.coin += f.coin; f.coin = 0; /* what was left in the treasury goes with the people */
      for (const p of members(f)) { p.offices = []; if (f.host && p.id === f.leader) { const back = W.factions[p.prevFaction]; p.faction = back && !back.gone ? back.name : (to ? to.name : p.faction); p.outlaw = true; p.hostScatteredY = W.year; continue; } p.faction = to ? to.name : p.faction; } ALIVE = null;
      for (const x of Object.values(W.factions)) if (x !== f) { if (x.wars) x.wars.delete(f.name); x.goals = (x.goals || []).filter(g => g.target !== f.name); }
      for (const c of (W.coalitions || []).filter(c => c.active && c.against === f.name)) { c.active = false; c.endY = W.year; }
      for (const a2 of (W.allies || []).filter(a2 => a2.active && (a2.a === f.name || a2.b === f.name))) a2.active = false;
    }
  });
  // people leave a starving land for the neighbour with the most to spare
  HOOKS.economy.push(() => {
    for (const f of facs()) if (f.inFamine) { const to = facs().filter(x => x !== f && spare(x) > 1).sort((x, y) => spare(y) - spare(x))[0]; if (!to) continue; const n = Math.round(f.size * .02); f.size -= n; to.size += n; to.incomers = to.incomers || {}; to.incomers[f.people] = (to.incomers[f.people] || 0) + n; f.emigrated = (f.emigrated || 0) + n; }
  });
})();
