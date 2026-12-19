const rnd = HELP.dice(10151, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Ripples: things other than wrongs have consequences too.
// Before this, almost every cause link in the log came from a wrong done to someone, so every story was a feud.
// Here a success, a gift, a building, a kindness, a death in old age, a hard year or a famous hunt can set off later events,
// each carrying `cause` back to what started it, so the storyteller can follow these chains as it follows feuds.
// Some ripples ripple again (an apprentice becomes a master, who makes a masterwork, which draws a rival...).
(function () {
  const RIP = { last: 0, due: [], honour: [], friends: [] };
  const live = id => P(id) && !P(id).died;
  const grown = p => age(p) >= PEOPLES[p.people].adult;
  const young = p => age(p) >= Math.max(10, PEOPLES[p.people].adult - 6) && age(p) <= PEOPLES[p.people].adult + 4;
  const later = (years, fn) => RIP.due.push({ t: (W.year + years) * 4 + Math.floor(rnd() * 4), fn });
  const near = p => alive().filter(o => o.place === p.place && o.id !== p.id);
  const kinOf = p => new Set([p.id, ...p.parents, ...p.children, p.spouse].filter(Boolean));
  const pickNot = (arr, p) => { const k = kinOf(p); return pick(arr.filter(o => !k.has(o.id))); };
  const CRAFT = { Roduro: ['stonework', 'iron', 'weaving', 'carving'], Horaro: ['boat-building', 'net-making', 'shell-work', 'rope-work'], Qotiro: ['bronze', 'hide-work', 'drum-making'],
    Tadoro: ['ink-making', 'book-binding', 'lens-grinding'] };
  const craftOf = p => p.craft || (p.craft = pick(CRAFT[p.people] || CRAFT.Roduro));
  const FEST = ['a lantern night', 'a stone-raising', 'a first-fruits day', 'a boat blessing', 'a hearth-fire night', 'a long-table feast'];
  const SONG = ['a song', 'a ballad', 'a long verse', 'a drinking song'];
  const CROP = ['a hill hardgrain', 'a salt-loving brinekale', 'a late stonebean', 'a hardy bluestem', 'a kelp meal'];
  // one debt of honour per pair at a time, and not again soon after one was repaid
  const owe = (debtor, cred, cause) => { const k = [debtor, cred].sort().join('|'); RIP.paid = RIP.paid || {};
    if (RIP.honour.some(h => [h.debtor, h.cred].sort().join('|') === k) || W.year - (RIP.paid[k] || -99) < 25) return; RIP.honour.push({ debtor, cred, y: W.year, cause }); };
  const rep = (p, f, d) => { if (p && f) p.rep[f] = clamp((p.rep[f] || 0) + d, -10, 10); };

  HOOKS.economy.push(() => {
    const now = W.year * 4 + W.season;
    // things due now
    const due = RIP.due.filter(d => d.t <= now); RIP.due = RIP.due.filter(d => d.t > now); for (const d of due) d.fn();
    // debts of honour: someone who was helped repays it when the helper's people are in need
    for (const h of RIP.honour.slice()) {
      const debtor = P(h.debtor), cred = P(h.cred);
      if (!debtor || debtor.died || !cred || cred.died || W.year - h.y > 40) { RIP.honour.splice(RIP.honour.indexOf(h), 1); continue; }
      const cf = fac(cred); if (!cf || cf.gone) continue;
      if (!grown(debtor)) continue;
      const need = months(cf) < 2 || (cred.lastAttackedT && now - cred.lastAttackedT < 4);
      if (need && rnd() < .5) { RIP.honour.splice(RIP.honour.indexOf(h), 1); (RIP.paid = RIP.paid || {})[[h.debtor, h.cred].sort().join('|')] = W.year;
        fact({ verb: 'favourRepaid', actor: debtor.id, target: cred.id, place: cred.place, size: 3, cause: h.cause, how: months(cf) < 2 ? 'grain' : 'shelter' });
        cf.grain += Math.round(cf.size * .3); L(cf.name, debtor.faction).griev = Math.max(0, L(cf.name, debtor.faction).griev - 1.5); }
    }
    // friendships stand by each other when one is attacked
    for (const fr of RIP.friends.slice()) {
      const a = P(fr.a), b = P(fr.b); if (!a || a.died || !b || b.died) { RIP.friends.splice(RIP.friends.indexOf(fr), 1); continue; }
      for (const [x, y] of [[a, b], [b, a]]) if (x.lastAttackedT && now - x.lastAttackedT < 2 && !fr.stood && rnd() < .4) {
        fr.stood = true; fact({ verb: 'stoodBy', actor: y.id, target: x.id, place: x.place, size: 3, cause: fr.cause }); x.guarded = Math.max(x.guarded || 0, 2);
          y.retainers = Math.max(0, y.retainers - 1); }
    }
    // scan what happened since last season
    const fresh = W.facts.slice(RIP.last); RIP.last = W.facts.length;
    for (const f of fresh) { const r = RIPPLES[f.verb]; if (r && (f.place || !P(f.actor) || P(f.actor).place) && (K.ripples >= 1 || rnd() < K.ripples)) r(f);
      if (f.target && P(f.target) && (f.harm || ['capture', 'raid', 'attackFail', 'killOpen', 'killHidden', 'insult', 'placeTaken', 'heresyDenounced', 'fireBlamed',
        'sicknessBlamed'].includes(f.verb)))
        for (const fr of RIP.friends) { const other = fr.a === f.target ? fr.b : fr.b === f.target ? fr.a : null;
          if (!other || !live(other) || (fr.stoodY && W.year - fr.stoodY < 5) || rnd() > .5) continue; fr.stoodY = W.year;
          fact({ verb: 'stoodBy', actor: other, target: f.target, place: P(f.target).place, size: 3, cause: fr.cause, after: f.verb }); const x = P(f.target);
            x.guarded = Math.max(x.guarded || 0, W.year + 2); if (f.actor && P(f.actor)) L(other, f.actor).griev = clamp(peek(other, f.actor).griev + 2, 0, 10); } }
  });

  const RIPPLES = {
    // a masterwork draws a rival, a student, or a buyer from far off
    masterworkGift: f => {
      const a = P(f.actor); if (!a || a.died) return; const w = f.what || '';
        if (!a.craft) a.craft = /blade|helm/.test(w) ? 'smithing' : /coat/.test(w) ? 'armour-making' : /seal/.test(w) ? 'seal-carving' : /lamp/.test(w) ? 'glass-work' : craftOf(a);
        const c = a.craft, roll = rnd();
      if (roll < .3) { const b = pickNot(near(a).filter(grown), a); if (!b) return;
        b.craft = c; fact({ verb: 'craftRival', actor: b.id, target: a.id, place: a.place, size: 2, cause: f.id, craft: c, what: f.what });
        const x = W.facts.length - 1;
        later(2 + Math.floor(rnd() * 4), () => { if (!live(b.id)) return; const won = rnd() < .45 + (b.vals.order - 1) * .3;
          fact({ verb: won ? 'craftOutdone' : 'craftRivalFailed', actor: b.id, target: a.id, place: b.place, size: won ? 3 : 2, cause: x, craft: c });
          if (won) { rep(b, b.faction, 2); rep(a, a.faction, -1);
            later(1 + Math.floor(rnd() * 3), () => { if (live(b.id) && rnd() < .5) fact({ verb: 'masterworkGift', actor: b.id, target: (P(fac(b) && fac(b).leader) || b).id, place: b.place,
            size: 2, tags: 'gift', what: `a piece of ${c} better than any before it`, cause: x }); }); }
          else b.coin = Math.max(0, b.coin * .5); });
      } else if (roll < .65) { const s = pickNot(alive().filter(o => young(o) && (o.place === a.place || o.faction === a.faction)), a); if (!s) return;
        fact({ verb: 'apprenticed', actor: s.id, target: a.id, place: a.place, size: 2, cause: f.id, craft: c }); const x = W.facts.length - 1;
        later(6 + Math.floor(rnd() * 5), () => { if (!live(s.id)) return; s.craft = c;
          if (live(a.id) && rnd() < .25) { fact({ verb: 'masterQuarrel', actor: s.id, target: a.id, place: a.place, size: 2, cause: x, craft: c }); return; }
          const away = rnd() < .45 ? pick(Object.values(W.places).filter(pl => pl.holder && pl.name !== s.place && !pl.swallowed)) : null;
          fact({ verb: 'mastered', actor: s.id, target: a.id, place: away ? away.name : s.place, size: 2, cause: x, craft: c, away: !!away });
          if (away) { s.place = away.name; }
          RIPPLES.masterworkSeed(s, x); });
      } else { const fs = Object.values(W.factions).filter(o => !o.gone && o.name !== a.faction && o.leader && live(o.leader)); const o = pick(fs); if (!o) return;
        const buyer = HELP.leaderOf(o); fact({ verb: 'commissioned', actor: buyer.id, target: a.id, place: a.place, size: 2, cause: f.id, craft: c }); const x = W.facts.length - 1;
        later(1 + Math.floor(rnd() * 3), () => { if (!live(a.id)) return; const ok = rnd() < .75;
          fact({ verb: ok ? 'commissionDone' : 'commissionFailed', actor: a.id, target: buyer.id, place: a.place, size: 2, cause: x, craft: c });
          if (ok) { a.coin += 20 * DAY * 10; L(o.name, a.faction).griev = Math.max(0, L(o.name, a.faction).griev - 1); } else rep(a, o.name, -2); });
      }
    },
    // a new master may make a masterwork in time
    masterworkSeed: (s, x) => later(3 + Math.floor(rnd() * 8), () => { if (!live(s.id) || rnd() > .5) return; const lead = fac(s) && P(fac(s).leader);
      fact({ verb: 'masterworkGift', actor: s.id, target: (lead && !lead.died && lead.id !== s.id ? lead : s).id, place: s.place, size: 2, tags: 'gift',
        what: `a masterwork of ${craftOf(s)}`, cause: x }); }),
    // a building changes a place
    buildHall: f => {
      const a = P(f.actor); if (!a) return; const what = f.what || '';
      if (/bridge|road shrine/.test(what) && rnd() < .6) later(1 + Math.floor(rnd() * 3), () => { fact({ verb: 'marketFounded', actor: f.actor, place: f.place, size: 2, cause: f.id, what });
        const fl = W.factions[(W.places[f.place] || {}).holder]; if (fl) fl.coin += taxYear(fl) * .1; });
      else if (/hall/.test(what) && rnd() < .6) { const fest = pick(FEST); later(1, () => { if (!live(f.actor)) return;
        fact({ verb: 'festivalFounded', actor: f.actor, place: f.place, size: 2, cause: f.id, fest }); const x = W.facts.length - 1;
        (W.festivals = W.festivals || []).push({ place: f.place, fest, cause: x, y: W.year }); }); }
      else if (/granary/.test(what)) (W.granaries = W.granaries || []).push({ place: f.place, builder: f.actor, cause: f.id });
      else if (/well-house/.test(what) && rnd() < .6) later(1 + Math.floor(rnd() * 4), () => fact({ verb: 'settlersCame', actor: f.actor, place: f.place, size: 2, cause: f.id,
        count: 20 + Math.floor(rnd() * 60) }));
    },
    // a good venture draws followers, or makes a patron of the merchant
    ventureWon: f => {
      const a = P(f.actor); if (!a || a.died || rnd() > .35) return;
      if (rnd() < .5) { const b = pickNot(alive().filter(o => grown(o) && o.faction === a.faction), a); if (!b) return;
        later(1 + Math.floor(rnd() * 2), () => { if (!live(b.id)) return; const won = rnd() < .5;
          fact({ verb: won ? 'followedVentureWon' : 'followedVentureLost', actor: b.id, target: a.id, place: b.place, size: 2, cause: f.id });
          if (won) b.coin += 15 * DAY * 10; else { b.coin = Math.max(0, b.coin * .4); RIPPLES.ruin(b, W.facts.length - 1); } }); }
      else { const c = pickNot(alive().filter(o => grown(o) && o.place === a.place && o.coin < a.coin / 4), a); if (!c) return;
        fact({ verb: 'craftPatron', actor: a.id, target: c.id, place: a.place, size: 2, cause: f.id, craft: craftOf(c) }); RIPPLES.masterworkSeed(c, W.facts.length - 1); }
    },
    ventureLost: f => { const a = P(f.actor); if (a && !a.died && rnd() < .4) RIPPLES.ruin(a, f.id); },
    // a ruined house: the estate goes, and a child leaves to seek a fortune (and may come back)
    ruin: (a, cause) => {
      fact({ verb: 'estateSold', actor: a.id, place: a.place, size: 2, cause }); const x = W.facts.length - 1; a.estate = Math.max(1, a.estate * .5);
      const kid = a.children.map(P).filter(k => k && !k.died && young(k))[0]; if (!kid || rnd() > .6) return;
      const where = pick(['over the sea', 'to the far towns', 'into the mountain country', 'along the coast roads']);
      later(1, () => { if (!live(kid.id)) return; fact({ verb: 'wentAway', actor: kid.id, target: a.id, place: kid.place, size: 2, cause: x, where }); const y = W.facts.length - 1; kid.away = true;
        later(5 + Math.floor(rnd() * 12), () => { if (!P(kid.id) || kid.died) return; kid.away = false; const r = rnd();
          if (r < .2) { kill(kid, null); fact({ verb: 'diedAbroad', actor: kid.id, target: a.id, place: a.place, size: 3, cause: y, where }); }
          else { const rich = r < .6; if (rich) { kid.coin += 60 * DAY * 10; kid.estate += 20; }
            fact({ verb: 'cameBack', actor: kid.id, target: a.id, place: a.place, size: 3, cause: y, where, rich, brought: rich ? null : pick(['a foreign wife', 'a foreign husband',
              'strange seed-grain', 'a book in a foreign hand', 'a new way of building boats', 'a fever']) });
            const z = W.facts.length - 1; if (!rich && /seed|boats|book/.test(W.facts[z].brought)) RIPPLES.newWay(kid, z, W.facts[z].brought);
              if (!rich && /fever/.test(W.facts[z].brought) && EXT.startSickness) EXT.startSickness(a.place, 'a fever from ' + where.replace(/^(over|to|into|along) (the )?/, 'the '), z); } }); });
    },
    // something new arrives in the world: tried, and either spreads or is given up
    newWay: (p, cause, what) => later(2 + Math.floor(rnd() * 5), () => { const f = fac(p); if (!f || f.gone) return; const took = rnd() < .55;
      fact({ verb: took ? 'newWaySpread' : 'newWayRefused', actor: p.id, place: p.place, size: took ? 3 : 2, cause, what, fac: f.name });
      if (took) (W.changes = W.changes || []).push({ y: W.year, fac: f.name, what, cause: W.facts.length - 1 }); }),
    // a kindness is remembered, and repaid when it is needed
    healed: f => { const t = P(f.target) || pick(near(P(f.actor) || { place: f.place, id: null }).filter(o => !o.died)); if (t && live(f.actor) && rnd() < .5 * K.kindness) owe(t.id, f.actor, f.id); },
    helpGiven: f => { const t = P(f.target); if (t && !t.died && live(f.actor) && rnd() < .5 * K.kindness) owe(t.id, f.actor, f.id); },
    // forgiving makes friends, sometimes
    forgiven: f => { const fa = W.factions[f.fac], tf = W.factions[f.tfac]; if (!fa || !tf || !fa.leader || !tf.leader || rnd() > .35 * K.kindness) return;
      fact({ verb: 'friendshipSworn', actor: fa.leader, target: tf.leader, place: (HELP.leaderOf(fa) || {}).place, size: 2, cause: f.id });
        RIP.friends.push({ a: fa.leader, b: tf.leader, cause: W.facts.length - 1 });
      for (const [x, y] of [[fa.name, tf.name], [tf.name, fa.name], [fa.leader, tf.leader], [tf.leader, fa.leader]]) L(x, y).griev = Math.min(peek(x, y).griev, .5); },
    // a marriage across peoples brings a trade bargain, or a quarrel over the children's custom
    marry: f => { const a = P(f.actor), b = P(f.target); if (!a || !b || !f.fac || !f.tfac || f.fac === f.tfac || rnd() > .4) return;
      later(1 + Math.floor(rnd() * 4), () => { const fa = W.factions[f.fac], fb = W.factions[f.tfac]; if (!fa || !fb || fa.gone || fb.gone || !live(f.actor) || !live(f.target)) return;
        if (a.people !== b.people && rnd() < .35) fact({ verb: 'customsQuarrel', actor: a.id, target: b.id, place: a.place, size: 2, cause: f.id, ofPeople: b.people });
        else if (peek(fa.name, fb.name).griev + peek(fb.name, fa.name).griev < 3 && !fa.wars.has(fb.name)) { for (const [x, y] of [[fa.name, fb.name], [fb.name, fa.name]]) L(x,
          y).griev = Math.max(0, peek(x, y).griev - 1); fact({ verb: 'tradePact', actor: a.id, target: b.id, place: a.place, size: 2, cause: f.id, fac: fa.name, tfac: fb.name });
          fa.coin += taxYear(fa) * .05; fb.coin += taxYear(fb) * .05; } }); },
    // the death of a head of house in old age: a memorial, and the estate divided
    died: f => { const d = P(f.actor) || P(f.target); if (!d || d.killedBy !== undefined && d.killedBy !== null || rnd() > .3) return;
      if (d.role !== 'head' && !(fac(d) && fac(d).leader === d.id)) return;
      const kids = d.children.map(P).filter(k => k && !k.died && grown(k)); if (!kids.length) return;
      if (kids.length >= 2 && rnd() < .45) { const [x, y] = kids; fact({ verb: 'estateDivided', actor: x.id, target: y.id, place: d.place, size: 2, cause: f.id, of: d.id, fair: rnd() < .6 }); }
      else if (rnd() < .5) fact({ verb: 'memorialRaised', actor: kids[0].id, target: d.id, place: d.place, size: 2, cause: f.id, what: pick(['a standing stone', 'a carved lintel',
        'a lamp that is never let out', 'a bench by the well']) }); },
    estateDivided: f => { if (f.fair) return; const a = P(f.actor), b = P(f.target); if (!a || !b) return; later(1 + Math.floor(rnd() * 4), () => { if (a.died || b.died) return; const r = rnd();
      fact({ verb: r < .4 ? 'siblingsReconciled' : 'siblingsQuarrel', actor: b.id, target: a.id, place: b.place, size: 2, cause: f.id });
        if (r >= .4) { L(b.id, a.id).griev = clamp(peek(b.id, a.id).griev + 3, 0, 10); } }); },
    // a hard year: families leave, someone tries a new crop, an old granary is opened
    badHarvest: f => { const hungry = Object.values(W.factions).filter(x => !x.gone && x.places.length && x.size && (!f.places || x.places.some(n => f.places.includes(n)))).sort((a,
      b) => months(a) - months(b)).slice(0, 1 + (rnd() < .5 ? 1 : 0)); for (const h of hungry) RIPPLES.hard({ ...f, fac: h.name, place: h.places[0] }); }, famine: f => RIPPLES.hard(f),
    hard: f => { const fl = W.factions[f.fac] || W.factions[(W.places[f.place] || {}).holder]; if (!fl || fl.gone) return;
      const g = (W.granaries || []).find(g => fl.places.includes(g.place)); if (g && !g.used) { g.used = true;
        fact({ verb: 'granaryOpened', actor: g.builder, place: g.place, size: 3, cause: g.cause, fac: fl.name }); fl.grain += fl.size * 2; return; }
      const r = rnd(); const ms = members(fl).filter(grown); if (!ms.length) return;
      if (r < .3) { const p = pick(ms); fact({ verb: 'newCropTried', actor: p.id, place: p.place, size: 2, cause: f.id, crop: pick(CROP) });
        RIPPLES.newWay(p, W.facts.length - 1, W.facts[W.facts.length - 1].crop); }
      else if (r < .55) { /* a household really moves: to another town of their own people if there is one, else any town that will have them */
        if (fl.player) return; const p = pick(ms.filter(o => o.place && !o.captive && !o.away && !Object.values(W.factions).some(fx => fx.leader === o.id || fx.heir === o.id))); if (!p) return;
        const open = Object.values(W.places).filter(pl => pl.holder && !pl.swallowed && pl.name !== p.place), own = open.filter(pl => pl.holder === p.faction),
          to = pick(own.length ? own : open); if (!to) return;
        const from = p.place, house = [p, P(p.spouse), ...p.children.map(P)].filter(q => q && !q.died && !q.captive && !q.away && q.place === from && (q === p || q.id === p.spouse || age(q) < 16));
        fact({ verb: 'familyLeft', actor: p.id, place: from, size: 2, cause: f.id, to: to.name });
        for (const q of house) { endOffices(q); q.place = to.name; if (to.holder !== q.faction) q.faction = to.holder; q.movedY = W.year; } }
      else if (r < .7) { const p = pick(ms.filter(o => o.vals.piety > 1)) || pick(ms); fact({ verb: 'harvestRite', actor: p.id, place: p.place, size: 2, cause: f.id });
        (W.changes = W.changes || []).push({ y: W.year, fac: fl.name, what: 'a new harvest rite', cause: W.facts.length - 1 }); }
    },
    // a famous kill: a song, and the young who want the same fame
    beastKill: f => RIPPLES.fame(f), beastHunted: f => RIPPLES.fame(f),
    fame: f => { const a = P(f.actor); if (!a || rnd() > .5) return; fact({ verb: 'songMade', target: a.id, place: a.place, size: 2, cause: f.id, song: pick(SONG) }); const x = W.facts.length - 1;
      const y = pickNot(alive().filter(o => young(o) && o.faction === a.faction), a); if (y && rnd() < .5) later(1 + Math.floor(rnd() * 4), () => { if (!live(y.id)) return; const ok = rnd() < .4;
        if (ok) { fact({ verb: 'fameWon', actor: y.id, target: a.id, place: y.place, size: 3, cause: x, how: pick(['won the great race at the fair',
          'walked into the Overgrowth and came back with a branch of the Old Wood', 'brought in a bear alone', 'carried word over the pass in a blizzard']) }); rep(y, y.faction, 2); }
        else { const dead = rnd() < .4; if (dead) kill(y, null); fact({ verb: 'fameLost', actor: y.id, target: a.id, place: y.place, size: dead ? 3 : 2, cause: x, dead }); } }); },
    // a festival brings a champion, and sometimes a match
    feast: f => { const a = P(f.actor); if (!a || rnd() > .25) return; const ys = alive().filter(o => young(o) && !HELP.married(o) && o.place === a.place);
      const m = ys.find(o => o.sex === 'M'), w = ys.find(o => o.sex === 'F' && (!m || o.house !== m.house));
      if (m && w) fact({ verb: 'metAtFeast', actor: m.id, target: w.id, place: a.place, size: 1, cause: f.id }); },
    festivalFounded: f => later(3 + Math.floor(rnd() * 10), () => { const ys = alive().filter(o => young(o) && o.place === f.place); const c = pick(ys); if (!c) return;
      fact({ verb: 'festivalChampion', actor: c.id, place: f.place, size: 2, cause: f.id, fest: f.fest }); rep(c, c.faction, 1); }),
  };
  // what ambitions leave behind
  RIPPLES.greatWorkDone = f => { const m = EXT.ambitionRipples ? EXT.ambitionRipples.greatWorkDone(f) : { what: 'hall' }; RIPPLES.buildHall({ ...f, what: m.what }); };
  RIPPLES.foundLost = f => { const a = P(f.actor); if (!a) return; const r = rnd();
    if (/spring|grave/.test(f.what) && r < .6) later(1 + Math.floor(rnd() * 3), () => { fact({ verb: 'pilgrimsCame', target: f.actor, place: f.place, size: 2, cause: f.id, what: f.what });
      const x = W.facts.length - 1; (W.changes = W.changes || []).push({ y: W.year, fac: a.faction, what: 'pilgrims to ' + f.what, cause: x }); });
    else if (/treasure|book/.test(f.what) && r < .6) { const o = pick(alive().filter(o => o.faction !== a.faction && grown(o) && o.vals.fair < 1));
      if (o) later(1, () => !o.died && fact({ verb: 'findClaimed', actor: o.id, target: f.actor, place: f.place, size: 3, cause: f.id, what: f.what, harm: 1 })); }
    else if (/road|river/.test(f.what) && r < .6) later(2 + Math.floor(rnd() * 4), () => fact({ verb: 'routeOpened', actor: f.actor, place: f.place, size: 3, cause: f.id, what: f.what })); };
  RIPPLES.newLandFound = f => { const a = P(f.actor); if (!a || rnd() > .6) return; later(2 + Math.floor(rnd() * 6), () => { const fl = W.factions[a.faction]; if (!fl || fl.gone) return;
    const lead = pick(members(fl).filter(o => youngish(o)) || []) || a;
    fact({ verb: 'settlersLeft', actor: (lead || a).id, place: (lead || a).place, size: 3, cause: f.id, where: f.where, count: 40 + Math.floor(rnd() * 150) }); const x = W.facts.length - 1;
    later(4 + Math.floor(rnd() * 10), () => { const r = rnd();
      fact({ verb: r < .5 ? 'colonyThrives' : r < .8 ? 'colonyStruggles' : 'colonySilent', place: (lead || a).place, size: 3, cause: x, where: f.where }); }); }); };
  RIPPLES.expeditionWonder = f => { const a = P(f.actor);
    if (a && /seed|glass|map/.test(f.wonder) && rnd() < .6) RIPPLES.newWay(a, f.id, f.wonder.replace(/^(seed|a glass|a map)/,
    m => m === 'seed' ? 'the foreign seed' : m === 'a glass' ? 'the burning glass' : 'the strange map')); };
  RIPPLES.sectFounded = f => later(4 + Math.floor(rnd() * 12), () => { const a = P(f.actor); const r = rnd();
    if (r < .35) fact({ verb: 'sectSpread', actor: f.actor, place: f.place, size: 3, cause: f.id, vision: f.vision,
      to: (pick(Object.values(W.places).filter(p => p.holder && p.name !== f.place)) || { name: 'the far towns' }).name });
    else if (r < .6) { const h = pick(alive().filter(o => o.place === f.place && grown(o) && o.id !== f.actor));
      if (h) fact({ verb: 'sectSplit', actor: h.id, target: f.actor, place: f.place, size: 3, cause: f.id, vision: f.vision }); }
    else if (r < .8 && (!a || a.died)) fact({ verb: 'sectFaded', place: f.place, size: 2, cause: f.id, vision: f.vision }); });
  RIPPLES.studentStrayed = f => { const s = P(f.actor);
    if (s && /seal/.test(f.use) && rnd() < .5) later(2, () => { if (s && !s.died) fact({ verb: 'forgery', actor: s.id, place: s.place, vis: 'hidden', size: 2, cause: f.id,
    what: 'a forged seal' }); }); };
  RIPPLES.workCollapsed = f => { const a = P(f.actor); if (!a) return; const k = pick(alive().filter(o => o.place === f.place && o.id !== f.actor && grown(o)));
    if (k && rnd() < .6) fact({ verb: 'mournersBlamed', actor: k.id, target: f.actor, place: f.place, size: 3, cause: f.id, what: f.what, dead: f.dead }); };
  RIPPLES.vowedAlone = f => later(10 + Math.floor(rnd() * 20), () => { const a = P(f.actor);
    if (a && !a.died && live(f.other) && rnd() < .5) fact({ verb: 'lateLetter', actor: f.other, target: f.actor, place: a.place, size: 2, cause: f.id }); });
  const youngish = p => grown(p) && age(p) < PEOPLES[p.people].life * .35;
  // a meeting at a feast may become a marriage
  const origMarry = RIPPLES.marry;
  RIPPLES.metAtFeast = f => { const a = P(f.actor), b = P(f.target); if (!a || !b || rnd() > .5) return;
    later(1 + Math.floor(rnd() * 2), () => { if (!live(a.id) || !live(b.id) || HELP.married(a) || HELP.married(b)) return;
    const old = CURGOAL; CURGOAL = { causeId: f.id }; marry(a, b, 'they met at a feast'); CURGOAL = old; }); };
  RIPPLES.marry = origMarry;
  EXT.ripples = RIP; EXT.rippleTable = RIPPLES; EXT.later = later;
})();
