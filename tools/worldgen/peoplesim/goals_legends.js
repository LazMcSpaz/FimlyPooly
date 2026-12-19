const rnd = HELP.dice(10079, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Legends (epic tier, step 2): renown and dread, rising to legend, and the bonds that tie legends to other people.
// Deeds earn renown (heroes) or dread (villains). One or two a generation rise to legend and get a by-name.
// A new legend gathers sworn companions, sometimes a lover, and a rival. Legends draw each other: a villain's rise
// makes a hero likelier among the people the villain harmed, and the reverse. Bonds drive their own events:
// rival clashes, companions torn between a legend and their own people, lovers on opposite sides, heroes who fall
// and villains who turn. Hero legends and their companions can bring down the legend beasts that ordinary hunts cannot.
(() => {
  const GEN = 45; /* a generation, in years */
  const add = (p, kind, n, why) => { if (!p || p.died) return; const k = kind === 'r' ? 'renown' : 'dread'; p[k] = (p[k] || 0) + n; const by = kind === 'r' ? 'renownBy' : 'dreadBy';
    p[by] = p[by] || {}; p[by][why] = (p[by][why] || 0) + n; };
  // a feared villain, or a pardoned outlaw for 15 years, is not named heir or chosen to lead (they can still take a seat by force)
  EXT.unfit = p => p.outlaw || p.captive || W.year - Math.max(p.exiledY ?? -99,
    p.defectedY ?? -99) < 8 || (p.menace && !p.offices.includes('leader')) || (p.legend === 'villain' && !p.offices.includes('leader') && !p.hostY) || W.year - (p.pardonedY ?? -99) < 15;
  EXT.addRenown = (p, n, why) => add(p, 'r', n, why); EXT.addDread = (p, n, why) => add(p, 'd', n, why);
  // ---- deeds into renown and dread (beast kills and rites already add renown where they happen)
  let idx = 0;
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) {
      const f = W.facts[idx]; const a = P(f.actor);
      switch (f.verb) {
        case 'greatHunt': for (const id of f.leaders || []) add(P(id), 'r', f.win ? 2 : (f.fallen || []).length ? 1.5 : .5, 'beast'); break; /* walking out of a broken hunt alive is a story too */
        case 'cattleRaid': add(a, 'r', .7, 'war'); add(a, 'd', .3, 'bandit'); break;
        case 'plunder': add(a, 'd', 1, 'bandit'); break;
        case 'objectTaken': case 'objectShown': if (a) add(a, 'r', 1, 'relic'); break;
        case 'bandit': break;
        case 'siegeFailed': { const d = W.factions[f.harmFaction]; add(d && HELP.leaderOf(d), 'r', 3, 'war'); break; }
        case 'placeTaken': add(a, 'r', 1.5, 'war'); add(a, 'd', 2, 'conquest'); break;
        case 'duel': if (P(f.winner)) add(P(f.winner), 'r', 1.5, 'duel'); break;
        case 'duelDeath': if (P(f.winner)) { add(P(f.winner), 'r', 2.5, 'duel'); add(P(f.winner), 'd', .5, 'kill'); } break;
        case 'rescued': add(a, 'r', 3, 'rescue'); break;
        case 'risen': if (a) add(a, f.kind === 'bandit' ? 'd' : 'r', 4, f.kind === 'bandit' ? 'bandit' : f.kind === 'prophet' || f.kind === 'healer' ? 'faith' : 'war'); break;
        case 'healed': add(a, 'r', 1.5, 'faith'); break;
        case 'rite': case 'shrine': add(a, 'r', 1, 'faith'); break;
        case 'killOpen': add(a, 'd', 3, P(f.target) && a && kin(a).some(k => k.id === f.target) ? 'kinslaying' : 'kill'); break;
        case 'usurp': add(a, 'd', 4, 'usurp'); break;
        case 'revealed': { const o = W.facts[f.about]; if (o && P(o.actor)) add(P(o.actor), 'd', 4, 'kill'); break; }
        case 'banditRaid': add(a, 'd', f.big ? 2 : 1, 'bandit'); break;
        case 'turnedBandit': add(a, 'd', 2, 'bandit'); break;
        case 'holdBurn': if (f.lost) add(a, 'd', 1, 'burn'); break;
        case 'beastTurned': { const fe = W.factions[f.fac]; add(fe && HELP.leaderOf(fe), 'd', 1, 'feed'); break; }
        case 'convertedByForce': add(a, 'd', 2, 'zeal'); break;
        case 'judged': add(a, 'd', 1, 'cruelty'); break;
        case 'rebellionCrushed': add(a, 'd', 2, 'cruelty'); break;
        case 'drivenOut': add(a || P((W.factions[f.fac] || {}).leader), 'd', 2, 'cruelty'); break;
      }
    }
  });

  // ---- by-names
  const EPI = {
    beast: ['Beastbane', 'the Hunter', 'the Bane of Beasts'], relic: ['the Keeper', 'Relic-Bearer'], war: ['the Unbroken', 'Wallholder', 'the Shield'], duel: ['the Undefeated',
      'Bright-Blade'], rescue: ['the Faithful', 'the Deliverer'], faith: ['the Lamp in the Dark', 'the Mender'],
    rite: { overgrowth: ['the Thorn-Warden', 'Greenbreaker'], blight: ['the Ash-Keeper', 'Saltbearer'], wildmagic: ['the Quiet', 'the Stillmaker'], deepwood: ['the Warden'] },
    kill: ['the Red Hand', 'the Knife'], kinslaying: ['the Kinslayer'], usurp: ['the Usurper', 'the Crowntaker'], bandit: ['the Road-Taker', 'the Ridgehound of the Roads', 'the Hill King',
      'the Grey Ridgehound', 'Black-Cloak'], burn: ['the Burner', 'Ash-Hand'], conquest: ['the Iron', 'the Taker of Towns'], feed: ['the Beast-Feeder', 'the Beast-Lord'],
      graves: ['the Corpse-Lord', 'the Grave-King', 'the Pale'], dark: ['the Dark',
      'the Unclean'], /* villain tiers: grave-robbers and dark workers zeal: ['the Zealot', 'the Hammer of the Faithless'], cruelty: ['the Cruel', 'the Hard'], */
  };
  const usedEpi = new Set();
  function epithet(p, kind) {
    const by = (kind === 'hero' ? p.renownBy : p.dreadBy) || {}; const top = Object.entries(by).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1])[0];
      const src = top ? top[0] : kind === 'hero' ? 'war' : 'kill';
    if (src === 'beast' && !p.legendBeastKill && p.greatKill) { const e = 'the Slayer of ' + p.greatKill.replace(/^the /, 'the '); if (!usedEpi.has(e)) { usedEpi.add(e); return e; } }
    if (src === 'beast' && p.legendBeastKill) { const e = 'the ' + p.legendBeastKill.replace(/^the /, '').split(' ').pop() + '-Killer'; if (!usedEpi.has(e)) { usedEpi.add(e); return e; } }
    let list = EPI[src] || EPI[kind === 'hero' ? 'war' : 'kill']; if (!Array.isArray(list)) list = list[W.zone.kind] || list.deepwood;
    const free = list.filter(e => !usedEpi.has(e)); const e = free.length ? pick(free) : pick(list) + ' the Younger'; usedEpi.add(e); return e;
  }

  // ---- rising to legend: one or two a generation; legends draw each other
  W.legends = [];
  // heroes and villains v2: the fates match them. Those a cataclysm (or a villain's working toward one) harmed are marked for a
  // hero's rising, against the one who brought it if there was one; those a hero harmed are marked for a villain's.
  W.fated = {};
  EXT.fate = (people, kind, against) => { for (const q of people) if (q && !q.died && !q.legend && (!against || q.id !== against.id)) { const o = W.fated[q.id];
    if (!o || !o.against || against) W.fated[q.id] = { kind, against: against ? against.id : null, y: W.year }; } };
  const fatedOf = (p, kind) => { const x = W.fated[p.id]; return x && x.kind === kind && W.year - x.y <= 30 ? x : null; };
  const recent = () => W.legends.filter(l => W.year - l.y < GEN);
  const livingLegends = () => W.legends.map(l => P(l.id)).filter(p => p && !p.died);
  // villain tiers (goals_villains.js): a local menace has to become notorious before they can become a legend
  const eligible = p => !p.captive && !p.legend && p.villainTier !== 1 && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .5;
  function harmedBy(v) { /* people whose kin or selves the villain struck */
    const ids = new Set(); for (const f of W.facts) if (f.actor === v.id && f.target && P(f.target)) { ids.add(f.target); for (const k of kin(P(f.target))) ids.add(k.id); } ids.delete(v.id);
      return [...ids].map(P).filter(p => p && !p.died);
  }
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const p of alive()) { if (p.renown) p.renown *= .98; if (p.dread) p.dread *= .98; }
    if (process.env.LEGDBG && W.year % 10 === 0) { const top = alive().map(p => [p.renown || 0, p.dread || 0, p.name]).sort((x, y) => Math.max(y[0], y[1]) - Math.max(x[0], x[1])).slice(0,
      3); console.error(W.year, JSON.stringify(top.map(t => [t[0].toFixed(1), t[1].toFixed(1)]))); }
    const rec = recent(); if (rec.length >= 2 || livingLegends().length >= 3) return;
    const others = livingLegends();
    const villains = others.filter(p => p.legend === 'villain'), heroes = others.filter(p => p.legend === 'hero');
    const answerers = new Set(villains.flatMap(harmedBy).map(p => p.id)); /* those a villain harmed rise more easily */
    const foes = new Set(heroes.flatMap(h => alive().filter(p => peek(p.id, h.id).griev >= 4)).map(p => p.id)); /* those who hate a hero */
    const cands = [];
    for (const p of alive().filter(eligible)) {
      const fh = fatedOf(p, 'hero'), fv = fatedOf(p, 'villain');
      const r = (p.renown || 0) * (answerers.has(p.id) ? 1.6 : 1) * (fh ? 1.5 : 1), d = (p.dread || 0) * (foes.has(p.id) ? 1.6 : 1) * (fv ? 1.5 : 1);
      if (r >= (fh ? 3.5 : 5) && r >= d) cands.push({ p, kind: 'hero', s: r, fated: fh }); else if (d >= (fv ? 3.5 : 5)) cands.push({ p, kind: 'villain', s: d, fated: fv });
    }
    if (!cands.length) return;
    const c = cands.sort((x, y) => y.s - x.s)[0];
    const chance = (rec.length ? .12 : .3) * (others.some(o => o.legend !== c.kind) ? 2 : 1) * (c.fated ? 1.5 : 1);
    if (rnd() > chance) return;
    const fa = c.fated && P(c.fated.against) && !P(c.fated.against).died && !P(c.fated.against).captive ? P(c.fated.against) : null;
    ascend(c.p, c.kind, fa || (villains.length && c.kind === 'hero' && answerers.has(c.p.id) ? villains[0] : heroes.length && c.kind === 'villain' && foes.has(c.p.id) ? heroes[0] : null));
  });

  function ascend(p, kind, against) {
    const oldName = full(p); p.legend = kind; p.legendY = W.year; p.epithet = epithet(p, kind); W.legends.push({ id: p.id, kind, y: W.year });
    p.retainers = Math.max(p.retainers, 10); p.charisma = clamp(p.charisma + .2, .5, 1.8);
    const by = (kind === 'hero' ? p.renownBy : p.dreadBy) || {}; const top = Object.entries(by).filter(x => x[1] > 0).sort((x, y) => y[1] - x[1]).slice(0, 2).map(x => x[0]);
    fact({ verb: 'ascended', actor: p.id, place: p.place, size: 6, kind, epithet: p.epithet, oldName, src: top, against: against ? against.id : null, againstName: against ? full(against) : null });
    bonds(p, against);
  }
  EXT.ascend = ascend;

  // ---- bonds: companions, a lover, a rival
  const bond = (a, b, kind) => { a.bonds = a.bonds || []; b.bonds = b.bonds || []; if (a.bonds.some(x => x.id === b.id)) return false; a.bonds.push({ kind, id: b.id, y: W.year });
    b.bonds.push({ kind: kind === 'companion' ? 'sworn' : kind, id: a.id, y: W.year }); return true; };
  const bondOf = (a, kind) => (a.bonds || []).filter(x => x.kind === kind && P(x.id) && !P(x.id).died).map(x => P(x.id));
  EXT.bondOf = bondOf;
  function bonds(p, against) {
    // companions: one or two from near them, not rulers, not foes
    const pool = alive().filter(x => x !== p && !x.captive && !x.legend && !x.offices.includes('leader') && age(x) >= PEOPLES[x.people].adult && age(x) < PEOPLES[x.people].life * .6
      && EXT.placeDist(x.place, p.place) <= 1 && peek(x.id, p.id).griev < 3 && peek(p.id, x.id).griev < 3 && (kind => kind === 'hero' ? x.vals.honour > .9 : x.vals.mercy < 1.1)(p.legend));
    const n = 1 + (rnd() < .5 ? 1 : 0);
    for (let i = 0; i < n && pool.length;
      i++) { const sorted = pool.sort((x,
      y) => (y.retainers + (y.renown || 0) + (y.faction === p.faction ? 2 : 0) + rnd() * 4) - (x.retainers + (x.renown || 0) + (x.faction === p.faction ? 2 : 0) + rnd() * 4));
      const c = sorted.shift(); if (bond(p, c, 'companion')) fact({ verb: 'bondSworn', actor: c.id, target: p.id, place: p.place, size: 3, kind: 'companion', legend: p.legend }); }
    // a lover, sometimes, often from another side
    if (!HELP.married(p) && rnd() < .45) { const ls = alive().filter(x => x !== p && !HELP.married(x) && !x.captive && x.sex !== p.sex && age(x) >= PEOPLES[x.people].adult
      && age(x) < PEOPLES[x.people].life * .45 && EXT.placeDist(x.place, p.place) <= 1 && !kin(p).includes(x));
      if (ls.length) { const l = ls.sort((x, y) => (y.faction !== p.faction) - (x.faction !== p.faction) + (rnd() - .5))[0];
      if (bond(p, l, 'lover')) fact({ verb: 'bondLove', actor: p.id, target: l.id, place: p.place, size: 3, across: l.faction !== p.faction }); } }
    // a rival: the legend they rose against, or a peer who resents their fame
    let r = against;
    if (!r) { const rs = alive().filter(x => x !== p && !x.captive && (x.renown || 0) + (x.dread || 0) >= 3 && age(x) >= PEOPLES[x.people].adult && !(p.bonds || []).some(b => b.id === x.id)
      && (x.faction !== p.faction || x.vals.honour > 1.2));
      r = rs.sort((x, y) => ((y.renown || 0) + (y.dread || 0) + peek(y.id, p.id).griev) - ((x.renown || 0) + (x.dread || 0) + peek(x.id, p.id).griev))[0]; }
    if (r && bond(p, r, 'rival')) fact({ verb: 'bondRival', actor: r.id, target: p.id, place: p.place, size: 3, against: !!against, villain: p.legend === 'villain' });
  }

  // ---- what bonds do, once a year
  HOOKS.economy.push(() => {
    if (W.season !== 3) return;
    for (const p of livingLegends()) {
      if (p.captive) continue;
      // rivals meet
      for (const r of bondOf(p, 'rival')) {
        if (r.captive || p.died || r.died || EXT.placeDist(p.place, r.place) > 1 || rnd() > .25 || W.year - (p.clashY || -99) < 3) continue;
        p.clashY = r.clashY = W.year;
        const sp = (p.retainers + (p.renown || 0) + (p.dread || 0)) * (.5 + rnd()), sr = (r.retainers + (r.renown || 0) + (r.dread || 0)) * (.5 + rnd());
        const reconcile = p.legend === 'hero' && !r.legend && !r.offices.includes('leader') && rnd() < .15 && p.vals.mercy > 1;
        if (reconcile) { p.bonds = p.bonds.filter(b => b.id !== r.id); r.bonds = r.bonds.filter(b => b.id !== p.id); bond(p, r, 'companion');
          fact({ verb: 'rivalReconciled', actor: r.id, target: p.id, place: p.place, size: 3 }); continue; }
        const win = sp > sr ? p : r, lose = win === p ? r : p; const dead = rnd() < (p.legend === 'villain' || r.legend === 'villain' ? .45 : .25);
        const rk = [p.id, r.id].sort().join('|') + win.id; W.clashSeen = W.clashSeen || {}; const rq = !dead && !!W.clashSeen[rk]; W.clashSeen[rk] = 1;
          fact({ verb: 'rivalClash', actor: p.id, target: r.id, winner: win.id, place: p.place, size: 4, dead, tags: dead ? 'killOpen' : 'attackOpen', quiet: rq });
        add(win, win.legend === 'villain' ? 'd' : 'r', 2, win.legend === 'villain' ? 'kill' : 'duel');
        if (dead) { kill(lose, win.id); for (const k of kin(lose)) L(k.id, win.id).griev = Math.min(10, peek(k.id, win.id).griev + 5); }
        else L(lose.id, win.id).griev = Math.min(10, peek(lose.id, win.id).griev + 3);
      }
      if (p.died) continue;
      // companions torn between the legend and their own people
      for (const c of bondOf(p, 'companion')) {
        const a = W.factions[c.faction], b = W.factions[p.faction]; if (!a || !b || a === b) continue;
        const torn = a.wars.has(b.name) || feudLevel(a.name, b.name) >= 2; if (!torn || rnd() > .35 || c.tornY) continue;
        c.tornY = W.year; const loyalty = c.vals.kin * 1.2 - (p.legend === 'hero' ? c.vals.honour : 1 / c.vals.mercy);
        const choice = loyalty > .25 ? 'home' : rnd() < .12 && p.legend === 'hero' ? 'betray' : 'stay';
        fact({ verb: 'bondTorn', actor: c.id, target: p.id, place: p.place, size: 4, choice, ofac: a.name, tfac: b.name });
        if (choice === 'stay') { c.faction = p.faction; c.place = p.place; endOffices(c); ALIVE = null; }
        else { p.bonds = p.bonds.filter(x => x.id !== c.id); c.bonds = (c.bonds || []).filter(x => x.id !== p.id); }
        if (choice === 'betray') { const dead = rnd() < .4;
          fact({ verb: 'betrayed', actor: c.id, target: p.id, place: p.place, size: 5, dead, tags: dead ? 'killHidden' : 'attackOpen', vis: 'public' }); if (dead) kill(p, c.id);
          else { L(p.id, c.id).griev = 10; p.guarded = W.year + 4; } break; }
      }
      if (p.died) continue;
      // lovers on opposite sides
      for (const l of bondOf(p, 'lover')) {
        if (HELP.married(p) || HELP.married(l) || l.captive || l.faction === p.faction) { if (!HELP.married(p)
           && !HELP.married(l) && l.faction === p.faction && rnd() < .3) { marry(p, l, 'bound by love'); } continue; }
        const strained = feudLevel(l.faction, p.faction) >= 1 || (W.factions[l.faction] || { wars: new Set() }).wars.has(p.faction);
        if (rnd() < (strained ? .3 : .15)) {
          if (strained && rnd() < .5) { p.bonds = p.bonds.filter(x => x.id !== l.id); l.bonds = (l.bonds || []).filter(x => x.id !== p.id);
            fact({ verb: 'loversParted', actor: p.id, target: l.id, place: p.place, size: 3, ofac: l.faction }); }
          else marry(p, l, strained ? 'in defiance of a feud between their peoples' : 'bound by love', strained);
        }
      }
    }
    // a hero who loses someone close to violence may fall; a villain spared by a hero may turn
    for (const p of livingLegends()) {
      const lost = (p.bonds || []).filter(b => (b.kind === 'companion' || b.kind === 'lover') && P(b.id) && P(b.id).died === W.year && P(b.id).killedBy && P(b.id).killedBy !== 'beast'
        && P(P(b.id).killedBy)).map(b => P(b.id));
      if (p.legend === 'hero' && lost.length && p.vals.mercy < 1 && !p.fell && rnd() < .3) { p.fell = W.year; p.legend = 'villain'; const old = p.epithet; usedEpi.delete(old);
        p.epithet = epithet(Object.assign(p, { dreadBy: { cruelty: 1, ...(p.dreadBy || {}) } }), 'villain');
        fact({ verb: 'heroFell', actor: p.id, target: lost[0].id, place: p.place, size: 5, old, now: p.epithet, killer: lost[0].killedBy }); }
    }
  });

  // ---- a legend's death leaves a mark
  HOOKS.economy.push(() => {
    for (const l of W.legends) { const p = P(l.id); if (!p || !p.died || p.mourned) continue; p.mourned = true;
      const lastPl = p.place || (W.facts.slice().reverse().find(f => (f.actor === p.id || f.target === p.id) && f.place) || {}).place || null;
      const secret = W.facts.slice().reverse().find(f => f.target === p.id && (f.verb === 'killHidden' || f.verb === 'killOpen' || f.verb === 'usurp'));
        const hidden = secret && secret.verb === 'killHidden' && !W.facts.some(f => f.verb === 'revealed' && f.about === secret.id);
      fact({ verb: 'legendDied', target: p.id, place: lastPl, secret: !!hidden, size: 5, zone: W.zone.zone, kind: p.legend, mark: Math.floor(rnd() * 3),
        by: P(p.killedBy) ? p.killedBy : null, byName: P(p.killedBy) && !hidden ? full(P(p.killedBy)) : null,
        how: hidden ? 'secret' : p.killedBy === 'beast' ? 'beast' : p.diedOf || (P(p.killedBy) ? 'killed' : ({ raid: 'raid', backlash: 'backlash', rescue: 'rescue', zone: 'zone',
        working: 'working', curse: 'curse' })[p.killedBy] || 'other') });
      if (p.legend === 'hero') for (const c of bondOf(p, 'sworn').concat(bondOf(p, 'companion'))) if (P(p.killedBy) && !P(p.killedBy).died) L(c.id, p.killedBy).griev = Math.min(10,
        peek(c.id, p.killedBy).griev + 6);
    }
  });

  // ---- heroes and their companions go after the beasts no one else can kill
  HOOKS.person.push(p => {
    if (p.legend !== 'hero' || p.captive || p.goals.some(g => g.type === 'slayBeast')) return;
    const b = (EXT.beasts ? EXT.beasts() : []).filter(b => b.tier !== 'lesser' && b.ground && EXT.placeDist(p.place, b.ground) <= 2 && !(b.def.sacred && b.def.sacred === p.people)).sort((x,
      y) => y.str - x.str)[0];
    if (b && rnd() < (b.tier === 'legend' ? .5 : .2)) addGoal(p, 'slayBeast', null, ['a legend facing ' + (b.name || b.kind)], { beast: b.id, urg: 2 });
  });
  recipe({ goal: 'slayBeast', key: 'slay.legendHunt', who: 'p', time: 1, cost: 0, ok: (a, g) => { const b = W.beasts[g.beast];
    return a.legend === 'hero' && b && !b.dead && !b.asleep && b.ground && EXT.placeDist(a.place, b.ground) <= 2 && W.year - (a.huntedY ?? -99) >= 1; },
    w: () => 4,
    steps: [(a, g) => { const b = W.beasts[g.beast]; const party = [a, ...bondOf(a, 'companion').filter(c => !c.captive && EXT.placeDist(c.place, a.place) <= 1)];
      for (const m of party) m.place = b.ground; a.huntedY = W.year;
      const p = ((b.def.unkillable && EXT.cata && EXT.cata() && EXT.cata().active) || ((b.def.deep || b.def.lured)
        && b.surfacedY !== W.year)) ? 0 : b.tier === 'legend' ? clamp(.05 + (party.length - 1) * .03 + (a.renown || 0) * .002, .03,
        .2) : clamp(.4 * (b.def.str / b.str) + (party.length - 1) * .06 + (a.renown || 0) * .004 + a.retainers * .004, .05, .8); const win = rnd() < p;
      const fallen = win ? party.filter(m => m !== a && rnd() < .15) : party.filter(() => rnd() < .35).slice(0, 2);
      if (EXT.noticeBeast) EXT.noticeBeast(b);
      fact({ verb: 'legendHunt', actor: a.id, place: b.ground, size: b.tier === 'legend' ? 6 : 5, beast: b.name || b.kind, beastId: b.id, win, party: party.slice(1).map(m => full(m)),
        fallen: fallen.map(m => full(m)), fallenIds: fallen.map(m => m.id), toll: b.toll, namedToll: b.named, years: W.year - b.born });
      for (const m of fallen) { kill(m, 'beast'); b.named++; }
      if (win) { if (b.tier === 'legend') a.legendBeastKill = b.name; b.dead = W.year; b.slainBy = a.id; add(a, 'r', b.tier === 'legend' ? 15 : 5, 'beast');
        for (const m of party) if (!m.died && m !== a) add(m, 'r', b.tier === 'legend' ? 5 : 2, 'beast');
        for (const f of EXT.facs()) { if (f.beastHarm) delete f.beastHarm[b.id]; f.goals = f.goals.filter(x => x.beast !== b.id); }
        if (b.tier === 'legend' && !/Killer$/.test(a.epithet)) { const old = a.epithet; usedEpi.delete(old); a.epithet = epithet(a, 'hero');
          if (a.epithet !== old) fact({ verb: 'epithetChanged', actor: a.id, place: b.ground, size: 3, old, now: a.epithet }); }
        return 'done'; }
      return a.died ? 'done' : 'fail'; }] });
})();
