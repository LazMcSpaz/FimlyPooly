// Villain tiers (Laz, 2026-12-09): "Cataclysms caused by villains should be rare, but villains of various power levels
// should be frequent. At least frequent enough that would be normal for an RPG."
// Tier 1, local menaces: a bandit chief, a lord's cruel reeve, a smuggling or slaving ring's head, a hedge-necromancer who robs
// graves, a cult leader, a poisoner, a beast-caller. Each rises out of something in the log (an outlaw who got away, an exile,
// someone judged or cast out, a mage whose guild threw them out, a zealot after a famine, a reeve who did a hard lord's work,
// someone who grew rich on a cataclysm). Several are about at once; most end: killed, taken, pardoned, dismissed, or gone.
// Tier 2, notorious: a menace who keeps winning gets a by-name and followers, holds a ruin as a lair, raids towns, works small
// dark rites. Tier 3 are the legends of goals_legends.js (p.legend === 'villain'); dread from tier 1 and 2 deeds feeds them.
// p.villainTier: 1 local, 2 notorious, 3 legend. Own dice, so the rest of the world's stream moves as little as it can.
(() => {
  let vs = ((SEED * 69621 + 1231) % 2147483646) + 1; const vr = () => ((vs = (vs * 48271) % 2147483647) / 2147483647); const vp = a => a.length ? a[Math.floor(vr() * a.length)] : null;
  for (let i = 0; i < 7; i++) vr();
  W.menaces = [];
  const free = p => !!p && !p.died && !p.captive && !p.away;
  const grown = p => free(p) && age(p) >= PEOPLES[p.people].adult && age(p) < PEOPLES[p.people].life * .6;
  const okPlace = pn => !!pn && !!W.places[pn] && !W.places[pn].swallowed;
  const dist = (a, b) => (a && b ? EXT.placeDist(a, b) : 9);
  const dread = (p, n, why) => EXT.addDread && EXT.addDread(p, n, why);
  const renown = (p, n, why) => EXT.addRenown && EXT.addRenown(p, n, why);
  const mOf = p => p && W.menaces.find(m => m.id === p.id && !m.end);
  const active = () => W.menaces.filter(m => !m.end);
  EXT.menaceOf = mOf; EXT.menaceEnd = (m, how, p, extra) => end(m, how, p, extra);
  const LABEL = { bandit: 'bandit chief', reeve: 'reeve', smuggler: 'smuggler', slaver: 'slaver', necro: 'grave-robber', cult: 'cult-leader', poisoner: 'poisoner', beasts: 'beast-caller' };
  const DREADBY = { bandit: 'bandit', reeve: 'cruelty', smuggler: 'bandit', slaver: 'cruelty', necro: 'graves', cult: 'zeal', poisoner: 'kill', beasts: 'feed' };
  // a feared menace is not named heir or chosen to lead while their menace lasts
  { const u0 = EXT.unfit; EXT.unfit = p => u0(p) || (!!p.villainTier && p.villainTier < 3 && !!mOf(p)); }

  // commoners who step out of the head-count to become menaces
  const LOW = { Roduro: ['of Low Street', 'of the Mill-Race', 'of the Tannery', 'of the Cut'], Horaro: ['of the Strand', 'of the Saltpans', 'of the Mudflats'], Qotiro: ['of the Ash-Yards',
    'of the Dust Road'], Tadoro: ['of the Ford', 'of the Back Stair', 'of the Lamp-steps'] };
  function commoner(f, place) {
    if (!f || f.gone) return null; const pp = PEOPLES[f.people]; if (!pp) return null;
    const p = makePerson({ people: f.people, faction: f.name, place: place || f.places[0] || null, house: vp(LOW[f.people] || ['of the Ford']),
      born: W.year - Math.floor(pp.adult + vr() * pp.life * .2), coin: DAY * 40, estate: 2, retainers: 3, role: 'risen' });
    p.vals.mercy = clamp(p.vals.mercy - .3, .4, 1.8); p.vals.order = clamp(p.vals.order - .2, .4, 1.8); p.charisma = clamp(p.charisma + .15, .5, 1.6); return p;
  }
  const memberOf = (f, test) => f ? alive().filter(q => q.faction === f.name && grown(q) && q.id !== f.leader && q.id !== f.heir && !q.legend && !q.villainTier
    && !q.offices.includes('leader') && (!test || test(q))).sort((x, y) => x.vals.mercy - y.vals.mercy)[0] : null;

  // ---- where menaces come from: the season's facts leave candidates (each with the fact that is its reason)
  const CANDS = []; let idx = 0;
  const cand = (o) => { if (o.pid && (!P(o.pid) || P(o.pid).villainTier || P(o.pid).legend)) return; if (o.pid && CANDS.some(c => c.pid === o.pid)) return; CANDS.push({ y: W.year, ...o });
    CSTAT[o.origin] = (CSTAT[o.origin] || 0) + 1; };
  const CSTAT = {};
  const guildOf = n => (W.guilds || []).find(g => g.name === n);
  HOOKS.economy.push(() => {
    for (; idx < W.facts.length; idx++) {
      const f = W.facts[idx]; const a = P(f.actor), t = P(f.target);
      switch (f.verb) {
        case 'banditEscaped': if (t && t.outlaw) cand({ pid: t.id, kind: 'bandit', src: f.id, origin: 'escaped' }); break;
        case 'risen': if (f.kind === 'bandit' && a) cand({ pid: a.id, kind: 'bandit', src: f.id, origin: 'rising' }); break;
        case 'turnedBandit': if (a) cand({ pid: a.id, kind: 'bandit', src: f.id, origin: 'exileBandit' }); break;
        case 'swordsTurned': if (a) cand({ pid: a.id, kind: 'bandit', src: f.id, origin: 'rising' }); break; /* unpaid swords on the roads (goals_swords.js) */
        case 'exiled': if (t && f.size >= 3) cand({ pid: t.id, kind: vp(['bandit', 'bandit', 'smuggler', 'slaver', 'poisoner', 'cult']), src: f.id, origin: 'exiled' }); break;
        case 'siegeFailed': case 'placeTaken': { const lf = f.verb === 'siegeFailed' ? W.factions[f.fac] : W.factions[f.tfac];
          if (lf && !lf.gone && (f.dead || 0) >= 40 && vr() < .5) cand({ fac: lf.name, place: f.place, kind: 'bandit', src: f.id, origin: 'deserter' }); break; }
        case 'banditRaid': if (a && f.first && a.outlaw) cand({ pid: a.id, kind: 'bandit', src: f.id, origin: 'outlawRaid' }); break;
        case 'castOut': if (t) cand({ pid: t.id, kind: 'cult', src: f.id, origin: 'castOut' }); break;
        case 'judged': if (t && !t.died) cand({ pid: t.id, kind: vp(['bandit', 'smuggler', 'poisoner', 'slaver']), src: f.id, origin: 'judged' }); break;
        case 'fledDebt': if (a) cand({ pid: a.id, kind: vp(['smuggler', 'slaver']), src: f.id, origin: 'debt' }); break;
        case 'studentStrayed': if (a) cand({ pid: a.id, kind: /seals|trade/.test(f.use) ? 'smuggler' : /credulous/.test(f.use) ? vp(['necro', 'cult']) : 'poisoner', src: f.id,
          origin: 'student' }); break;
        case 'guildCrime': if (f.vis === 'public' && a) cand({ pid: a.id, kind: 'smuggler', src: f.id, origin: 'syndicate', guild: f.guild }); break;
        case 'guildHired': { const g = guildOf(f.guild);
          if (a && g && g.kind === 'magic' && (f.job === 'curse' || f.job === 'haunt')) cand({ pid: a.id, kind: 'necro', src: f.id, origin: 'guildMage', guild: f.guild }); break; }
        case 'famine': if (f.fac && W.factions[f.fac]) cand({ fac: f.fac, place: f.place, kind: vp(['cult', 'cult', 'bandit']), src: f.id, origin: 'famine' }); break;
        case 'taxRaised': if (f.fac && W.factions[f.fac]) cand({ fac: f.fac, place: f.place, kind: 'reeve', src: f.id, origin: 'tax', lord: f.actor }); break;
        case 'rebellionCrushed': if (f.fac && W.factions[f.fac]) cand({ fac: f.fac, place: f.place, kind: 'reeve', src: f.id, origin: 'crushed', lord: (W.factions[f.fac] || {}).leader }); break;
        case 'convertedByForce': if (a) cand({ fac: a.faction, place: f.place, kind: 'reeve', src: f.id, origin: 'zeal', lord: a.id }); break;
        case 'beastFed': if (f.fac && !f.quiet && W.factions[f.fac]) cand({ fac: f.fac, place: f.place, kind: 'beasts', src: f.id, origin: 'fed', beast: f.beast }); break;
        case 'cataclysm': case 'cataLost': { const near = EXT.facs().filter(x => x.places.some(pn => dist(pn, f.place) <= 2) && x.name !== (W.cata || {}).invader).sort((x, y) => x.size - y.size)[0];
          const k = W.cata && (W.cata.kind === 'risen' ? 'necro' : W.cata.kind === 'rift' || W.cata.kind === 'waking' || W.cata.kind === 'wildmagic' ? 'beasts' : null) || vp(['slaver', 'smuggler']);
          if (near && f.what) cand({ fac: near.name, place: near.places[0], kind: k, src: f.id, origin: 'cata', what: f.what, where: f.place }); break; }
      }
    }
    for (let i = CANDS.length - 1; i >= 0;
      i--) if (W.year - CANDS[i].y > ({ deserter: 3, famine: 8, cata: 10 }[CANDS[i].origin] || 15)) CANDS.splice(i, 1); /* a deserter walks away soon after the fight, or not at all */
  });

  // when the season's news offers no one, look at those already living on the edge: exiles, and those with an old grudge
  // against a ruler that was never answered (each with the fact behind it)
  function standing() {
    for (const q of alive()) { if (!grown(q) || q.villainTier || q.legend || q.outlaw || q.offices.includes('leader') || (W.factions[q.faction] || {}).heir === q.id) continue;
      if (q.exiledFrom) { const ef = W.facts.slice().reverse().find(f => f.verb === 'exiled' && f.target === q.id);
        if (ef && W.year - ef.y <= 40) { cand({ pid: q.id, kind: vp(['bandit', 'smuggler', 'slaver', 'poisoner']), src: ef.id, origin: 'exiled' }); continue; } }
      for (const fl of EXT.facs()) { const l = HELP.leaderOf(fl); if (!l || l === q || peek(q.id, l.id).griev < 6) continue; const c = causeP(q.id, l.id);
        if (c && LASTCAUSE != null && W.year - W.facts[LASTCAUSE].y <= 30) cand({ pid: q.id, kind: vp(['bandit', 'poisoner', 'cult', 'smuggler']), src: LASTCAUSE, origin: 'grudge',
        whom: l.id, grudge: c.replace(/^\d+: /, '') }); break; } }
  }
  // ---- rising: a few each generation per island; several about at once
  const ROSEV = {}; /* each kind and each way of rising cycles through its wordings */
  const KIND_OK = { necro: () => K.magic > 0, beasts: () => K.beasts > 0 };
  HOOKS.economy.push(() => {
    if (W.season !== 2 && W.season !== 4) return;
    const t1 = active().filter(m => m.tier === 1).length;
    const KV = K.villains == null ? 1 : K.villains;
    if (t1 >= Math.round(6 * Math.max(KV, .3))) return;
    if (vr() > (t1 < 2 * KV ? .5 : t1 < 4 * KV ? .13 : .04) * Math.min(KV, 2) ** (KV > 1 ? 1 : 0) * (K.crime == null ? 1 : Math.sqrt(K.crime))) return;
    if (!CANDS.length) standing();
    if (!CANDS.length) return;
    const seen = k => W.menaces.filter(m => m.kind === k && (!m.end || W.year - m.y < 25)).length;
    const ws = CANDS.map(c => 1 / (1 + seen(c.kind) * 1.5)); let r = vr() * ws.reduce((a, b) => a + b, 0), ci = 0; for (; ci < ws.length - 1; ci++) if ((r -= ws[ci]) < 0) break;
    const c = CANDS.splice(ci, 1)[0];
    if (KIND_OK[c.kind] && !KIND_OK[c.kind]()) c.kind = 'smuggler';
    const src = W.facts[c.src]; let p = c.pid ? P(c.pid) : null;
    if (p && (!free(p) || p.villainTier || p.legend || (p.offices || []).includes('leader') || age(p) >= PEOPLES[p.people].life * .6 || age(p) < PEOPLES[p.people].adult)) return;
    const f = W.factions[c.fac];
    if (!p && c.kind === 'reeve') { const lord = P(c.lord); if (!lord || lord.died || !f || f.gone || f.leader !== lord.id) return; p = memberOf(f, q => q.vals.mercy < 1.05) || commoner(f, c.place); }
    else if (!p) { if (!f || f.gone) return; p = commoner(f, okPlace(c.place) ? c.place : null); }
    if (!p) return;
    const m = { id: p.id, kind: c.kind, tier: 1, y: W.year, src: c.src, origin: c.origin, wins: 0, fac: p.faction, lord: c.kind === 'reeve' ? (f && f.leader) : null, home: p.place };
    W.menaces.push(m); p.villainTier = 1; p.menace = c.kind; p.retainers = Math.max(p.retainers, c.kind === 'bandit' ? 6 : c.kind === 'cult' ? 4 : 3);
    if (c.kind === 'bandit') p.outlaw = true;
    const lordP = P(m.lord);
    fact({ verb: 'villainRose', actor: p.id, place: p.place, size: 3, kind: c.kind, origin: c.origin, src: c.src, srcY: src ? src.y : null, srcPlace: src ? src.place : null,
      srcFac: src ? (src.fac || null) : null, guild: c.guild || null, what: c.what || null, beast: c.beast || null, lordName: lordP ? full(lordP) : null, whom: c.whom || null,
      grudge: c.grudge || null, srcWhy: src && src.why && src.why[0] ? String(src.why[0]) : null, use: src && src.use || null,
      v: (ROSEV['o' + c.origin] = (ROSEV['o' + c.origin] ?? Math.floor(vr() * 3)) + 1), va: (ROSEV['k' + c.kind] = (ROSEV['k' + c.kind] ?? Math.floor(vr() * 3)) + 1), cause: c.src, vis: 'public' });
    dread(p, 1.5, DREADBY[c.kind]);
  });

  // ---- what menaces do, once a year
  const prey = (p, ownToo) => EXT.facs().filter(f => (ownToo || f.name !== p.faction) && f.places.some(n => okPlace(n) && dist(p.place, n) <= 1)).sort((x,
    y) => y.coin - x.coin + (vr() - .5) * 1e4)[0] || EXT.facs().filter(f => f.name !== p.faction && f.places.length).sort((x, y) => dist(p.place, x.places[0]) - dist(p.place, y.places[0]))[0];
  const townOf = (p, f) => f.places.filter(okPlace).sort((x, y) => dist(p.place, x) - dist(p.place, y))[0];
  const victimIn = (f, pl, young) => { const q = vp(alive().filter(q => q.faction === f.name && free(q) && W.year - (q.menacedY ?? -99) >= 8 && q.id !== f.leader && !q.legend
    && !q.villainTier && age(q) >= (young ? 12 : PEOPLES[q.people].adult) && (!young || age(q) < PEOPLES[q.people].adult + 8) && (!pl || dist(q.place, pl) <= 1)));
    if (q) q.menacedY = W.year; return q; };
  const grieveKin = (v, p, n) => { for (const k of kin(v)) L(k.id, p.id).griev = Math.min(10, peek(k.id, p.id).griev + n); };
  const sting = (fn, p, n) => { if (fn && W.factions[fn]) L(fn, p.id).griev = Math.min(10, peek(fn, p.id).griev + n); };
  const capture = (v, by, ransom) => { v.outlaw = false; if (v.captive || v.died) return; v.captive = { by, holder: null, since: W.year * 4 + W.season, ransom: ransom || DAY * 300 };
    if (!W.captives.includes(v.id)) W.captives.push(v.id); };
  const vv = (m, key) => { m.vc = m.vc || {}; m.vc[key] = (m.vc[key] ?? Math.floor(vr() * 4)) + 1 + (vr() < .5 ? 1 : 0); return m.vc[key]; }; /* a menace's lines do not repeat word for word */
  const rep = (m, verb, gap) => { m.last = m.last || {}; const q = W.year - (m.last[verb] ?? -99) < gap; m.last[verb] = W.year; return q; };
  const win = (m, p, n, d) => { m.wins++; m.lastWinY = W.year; dread(p, (d || 1) * (m.tier === 2 && !p.legend ? .6 : 1), DREADBY[m.kind]); if (n) p.coin += n; };
  const GRAVE = ['gravehall', 'royaltomb', 'catacomb', 'temple', 'offering'];
  const LAIR = ['waystation', 'pens', 'archive', 'undercroft', 'sanctum', 'fortress', 'warren', 'gravehall', 'pit', 'tidevault', 'vault'];
  const say = (w, fct, t) => { if (w && w.layers) w.layers.push({ y: W.year, t, fact: fct.id }); };
  const DEEDS = {
    bandit: (m, p) => { /* the road-robbing is the outlaw's own goal (goals_risen.js); a chief also takes captives for ransom */
      if (vr() > .4) return; const f = prey(p); if (!f) return; const pl = townOf(p, f); const v = victimIn(f, pl); if (!v) return;
      const ask = Math.round(DAY * (150 + vr() * 250) * (m.tier + 1) / 2); const paid = f.coin > ask * 2 && vr() < .55; const dead = !paid && vr() < .2;
      if (paid) moveCoin(f, p, ask); if (dead) { kill(v, p.id); grieveKin(v, p, 5); }
      fact({ verb: 'menaceKidnap', quiet: !dead && rep(m, 'kidnap', 4), actor: p.id, target: v.id, tfac: f.name, place: pl, size: 3, paid, dead, amount: ask,
        tags: dead ? 'killOpen' : 'attackOpen', v: vv(m, 'menaceKidnap') });
      sting(f.name, p, 2); if (paid || dead) win(m, p, 0, dead ? 1.5 : 1);
    },
    reeve: (m, p) => {
      const f = W.factions[p.faction]; if (!f || f.gone) return; const lord = HELP.leaderOf(f); if (!lord) return;
      const pl = townOf(p, f) || p.place; const v = vr() < .5 ? victimIn(f, pl) : null; const dead = !!v && vr() < .15; const take = Math.round(Math.min(f.size * DAY * .02, DAY * 300));
      f.coin += take; p.coin += Math.round(take / 3); f.unrest = (f.unrest || 0) + .5; if (v) { if (dead) kill(v, p.id); grieveKin(v, p, dead ? 5 : 2);
        L(v.id, p.id).griev = Math.min(10, peek(v.id, p.id).griev + 3); }
      fact({ verb: 'menaceCruelty', quiet: !dead && rep(m, 'cruelty', 4), actor: p.id, target: v ? v.id : null, other: lord.id, place: pl, size: v ? 3 : 2, dead, amount: take,
        tags: dead ? 'killOpen' : null, v: vv(m, 'menaceCruelty') });
      win(m, p, 0, dead ? 1.5 : .8);
    },
    smuggler: (m, p) => {
      const f = prey(p); if (!f) return; const pl = townOf(p, f); const take = Math.round(Math.min(f.coin * .02, DAY * 500 * m.tier)); if (take <= 0) return;
      const caught = vr() < .2; if (!caught) moveCoin(f, p, take);
      fact({ verb: 'menaceSmuggle', quiet: rep(m, 'smuggle', 5) && !caught, actor: p.id, tfac: f.name, place: pl, size: 2, caught, amount: take, v: vv(m, 'menaceSmuggle')});
      sting(f.name, p, caught ? 2.5 : 1.2); if (!caught) win(m, p, 0, .6); else p.retainers = Math.max(0, p.retainers - 2);
    },
    slaver: (m, p) => {
      const f = prey(p); if (!f) return; const pn = townOf(p, f); if (!pn) return; const pl = W.places[pn]; const nTaken = Math.round(4 + vr() * 10 * m.tier);
      const fought = vr() < .25 + (pl.walls || 0) * .05; if (!fought) { pl.size = Math.max(30, (pl.size || 0) - nTaken); f.size = Math.max(0, f.size - nTaken); p.coin += nTaken * DAY * 15; }
      fact({ verb: 'menaceSlaving', actor: p.id, tfac: f.name, place: pn, size: 3, fought, count: nTaken, v: vv(m, 'menaceSlaving')});
      sting(f.name, p, fought ? 2 : 3); if (!fought) win(m, p, 0, 1.2); else p.retainers = Math.max(0, p.retainers - 2);
    },
    necro: (m, p) => {
      const ws = (W.works || []).filter(w => GRAVE.includes(w.kind) && w.state !== 'inUse' && !w.syndicate && okPlace(w.town) && dist(p.place, w.town) <= 2 && W.year - (w.robbedY || -99) >= 15);
      if (m.robbed >= 1 && W.year - (m.raiseY ?? -99) >= 5 && vr() < .4) { m.raiseY = W.year; /* the dead walk for a night */
        const f = prey(p); if (!f) return; const pn = townOf(p, f); const lost = Math.round(f.size * .004); f.size = Math.max(0, f.size - lost); f.grain = Math.max(0, f.grain - f.size * .05);
        fact({ verb: 'menaceRaise', actor: p.id, tfac: f.name, place: pn, size: 3, count: lost, v: vv(m, 'menaceRaise')}); sting(f.name, p, 2.5); win(m, p, 0, 1.5); return; }
      const w = vp(ws); m.robbed = (m.robbed || 0) + 1;
      if (w) { w.robbedY = W.year; const fct = fact({ verb: 'menaceBarrow', quiet: rep(m, 'barrow', 4), actor: p.id, place: w.town, size: 2, work: w.what.split(/,| cut | for /)[0],
        tfac: w.holder || (W.places[w.town] || {}).holder || null, v: vv(m, 'menaceBarrow') }); say(w, fct, `${full(p)} broke into it and carried off bones and grave-goods`);
        sting(w.holder || (W.places[w.town] || {}).holder, p, 1.5); }
      else { const f = prey(p); if (!f) return; const pn = townOf(p, f);
        fact({ verb: 'menaceBarrow', quiet: rep(m, 'barrow', 4), actor: p.id, place: pn, size: 2, work: null, tfac: f.name, v: vv(m, 'menaceBarrow') }); sting(f.name, p, 1.5); }
      win(m, p, DAY * 60, .8);
    },
    cult: (m, p) => {
      const f = prey(p, true); if (!f) return; const pn = townOf(p, f);
      if (m.wins >= 2 && vr() < .2) { const v = victimIn(f, pn, true); if (!v) return; kill(v, p.id); grieveKin(v, p, 6);
        fact({ verb: 'menaceTaken', actor: p.id, target: v.id, tfac: f.name, place: pn, size: 3, tags: 'killOpen', v: vv(m, 'menaceTaken') }); sting(f.name, p, 3); win(m, p, 0, 2); return; }
      const n = 2 + Math.floor(vr() * 3); p.retainers = Math.min(30, p.retainers + n);
      fact({ verb: 'menaceCult', quiet: m.preached && rep(m, 'cult', 5), actor: p.id, tfac: f.name, place: pn, size: 2, count: n * 10, v: vv(m, 'menaceCult'), first: !m.preached });
        m.preached = true; sting(f.name, p, .8); win(m, p, 0, .6);
    },
    poisoner: (m, p) => {
      // someone with a deep grudge pays; the poisoner does the deed
      const pairs = []; for (const r of alive()) { if (!free(r) || r === p || r.villainTier) continue; for (const [y, l] of (EXT.grudgesOf ? EXT.grudgesOf(r.id) : [])) { const q = P(y);
        if (l.griev >= 5 && q && free(q) && q !== p && !q.legend && dist(q.place, p.place) <= 2 && r.coin >= DAY * 100) pairs.push([r, q]); } }
      const pr = vr() < .6 ? vp(pairs) : null; if (!pr) return; const [r, q] = pr; const fee = Math.min(r.coin, DAY * 300); moveCoin(r, p, fee);
      const dead = vr() < ((q.guarded || 0) > W.year ? .3 : .55); if (dead) { kill(q, p.id); grieveKin(q, p, 5); } else L(q.id, p.id).griev = Math.min(10, peek(q.id, p.id).griev + 4);
      fact({ verb: 'menacePoison', actor: p.id, target: q.id, other: r.id, place: q.place, size: dead ? 4 : 3, dead, tags: dead ? 'killHidden' : 'attackOpen', v: vv(m, 'menacePoison') });
      if (!dead) q.guarded = W.year + 3; win(m, p, 0, dead ? 2 : .8);
    },
    beasts: (m, p) => {
      const f = prey(p); if (!f) return; const pn = townOf(p, f); const lost = Math.round(f.grain * .06); f.grain = Math.max(0, f.grain - lost);
      const v = vr() < .15 ? victimIn(f, pn) : null; if (v) { kill(v, 'beast'); grieveKin(v, p, 4); }
      fact({ verb: 'menaceBeasts', quiet: !v && rep(m, 'beasts', 4), actor: p.id, tfac: f.name, place: pn, size: v ? 3 : 2, victim: v ? full(v) : null, victimId: v ? v.id : null, v: vv(m,
        'menaceBeasts')});
      sting(f.name, p, v ? 3 : 1.5); win(m, p, 0, v ? 1.5 : .8);
    },
  };
  // the notorious: a lair in a ruin, raids on towns, small dark rites, a town in their grip
  const RITE = { necro: 'raise the dead of a hillside', cult: 'call down a sickness', beasts: 'call the beasts of the hills together' };
  function notoriousDeed(m, p) {
    if (!m.lair && vr() < .5) { const w = vp((W.works || []).filter(w => LAIR.includes(w.kind) && (w.state === 'left' || w.state === 'sealed') && okPlace(w.town) && dist(p.place,
      w.town) <= 2 && !W.menaces.some(o => o.lair === w.id && !o.end)));
      if (w) { m.lair = w.id; p.place = w.town; const fct = fact({ verb: 'menaceLair', actor: p.id, place: w.town, size: 3, work: w.what.split(/,| cut | for /)[0], v: vv(m, 'menaceLair') });
        say(w, fct, `${full(p)} made it a lair, and kept a band there`); return; } }
    if (RITE[m.kind] && K.magic > 0 && vr() < .3 && W.year - (m.riteY || -99) >= 4) { m.riteY = W.year; const f = prey(p); if (!f) return; const pn = townOf(p, f); const ok = vr() < .6;
      if (ok) { const lost = Math.round(f.size * .015); f.size = Math.max(0, f.size - lost); f.grain = Math.max(0, f.grain * .85); sting(f.name, p, 4); win(m, p, 0, 3); }
      const dies = !ok && vr() < .3; fact({ verb: 'menaceRite', actor: p.id, tfac: f.name, place: pn, size: 4, ok, dies, kind: m.kind, what: RITE[m.kind]}); if (dies) kill(p, 'backlash'); return; }
    if ((m.kind === 'reeve' || m.kind === 'smuggler') && !m.grip && vr() < .35) { const f = m.kind === 'reeve' ? W.factions[p.faction] : prey(p); const pn = f && townOf(p, f);
      if (pn) { m.grip = pn; m.gripFac = f.name; fact({ verb: 'menaceGrip', actor: p.id, tfac: f.name, place: pn, size: 3, kind: m.kind, other: f.leader }); win(m, p, 0, 1); return; } }
    if (m.grip) { const f = W.factions[m.gripFac]; if (f && !f.gone && f.places.includes(m.grip)) { const due = Math.min(f.coin, DAY * 200); f.coin -= due; p.coin += due; } else m.grip = null; }
    // a raid on a town
    const f = prey(p); if (!f) return; const pn = townOf(p, f); if (!pn) return; const pl = W.places[pn];
    const s = p.retainers * (.6 + vr()), d = (baseStrength(f) * .08 + (pl.walls || 0) * 2) * (.6 + vr()); const ok = s > d;
    const loot = ok ? Math.round(Math.min(f.coin * .05, DAY * 1200)) : 0; if (ok) { moveCoin(f, p, loot); f.grain = Math.max(0, f.grain - f.size * .1);
      p.retainers = Math.min(40, p.retainers + 2); } else p.retainers = Math.max(2, p.retainers - 3);
    const def = ok && vr() < .2 ? victimIn(f, pn) : null; if (def) { kill(def, p.id); grieveKin(def, p, 5); }
    fact({ verb: 'menaceRaid', actor: p.id, tfac: f.name, place: pn, size: 4, ok, loot, target: def ? def.id : null, tags: def ? 'killOpen' : 'raid', quiet: !ok && rep(m, 'raidFail', 8),
      v: vv(m, 'menaceRaid') });
    sting(f.name, p, ok ? 3 : 1.5); if (ok) win(m, p, 0, 1.5);
  }

  // ---- by-names for the notorious (their own list; a legend gets a greater one later)
  const NAMES = { bandit: ['Red-Cap', 'the Slinkit of the Hills', 'Skreel-Feather', 'the Ditch-Lord', 'Ten-Knives', 'Long-Shanks', 'the Hedge-King', 'Black-Tooth'], reeve: ['the Whip',
    'Iron-Glove', 'the Hangman', 'the Tithe-Taker', 'the Scourge', 'Stone-Heart'], smuggler: ['Silver-Tongue', 'the Night Merchant', 'the Ferryman', 'Quick-Scales', 'the Fence',
    'Two-Ledgers'], slaver: ['the Chain', 'the Collar-Maker', 'the Net', 'the Buyer of Souls', 'Cold-Hand'], necro: ['Grave-Hand', 'the Bone-Gatherer', 'the Barrow-Wight',
    'the Mould-Mother', 'the Digger', 'the Pale Hand'], cult: ['the Voice in the Well', 'the Ash-Prophet', 'the Hollow Saint', 'the Mouth', 'the Lantern-Eater', 'the Hungry Father',
    'the Veiled One', 'the Last Prophet'], poisoner: ['Nightshade', 'the Cup-Bearer', 'the Quiet Hand', 'Bitter-Root', 'the Apothecary'], beasts: ['the Ridgehound-Speaker',
    'the Hound-Mother', 'the Caller', 'the Beast-Friend', 'the Howler'] };
  const usedN = new Set();
  const byName = k => { const all = NAMES[k] || NAMES.bandit; const held = new Set(alive().map(q => q.epithet)); let l = all.filter(e => !usedN.has(e));
    if (!l.length) l = all.filter(e => !held.has(e)); const e = l.length ? vp(l) : vp(all) + ' the Younger'; usedN.add(e); return e; }; /* a name comes free again once no one living bears it */

  // ---- endings that are not hunts: a reeve outlives their lord's favour, the hunted flee, a few give it up
  function end(m, how, p, extra) { m.end = how; m.endY = W.year; if (p) { p.menace = null; if (m.kind === 'bandit' && how !== 'pardoned') p.outlaw = p.died ? p.outlaw : false;
    } if (extra !== false && p && !p.died) fact({ verb: 'villainEnd', actor: p.id, place: p.place, size: 3, how, kind: m.kind, tier: m.tier, years: W.year - m.y, ...(extra || {}) }); }
  HOOKS.economy.push(() => {
    // bookkeeping every season: deaths, captures, pardons done elsewhere
    for (const m of active()) { const p = P(m.id);
      if (!p || p.died) { m.end = 'died'; m.endY = W.year; m.by = p && p.killedBy; continue; }
      if (p.legend === 'villain') { if (p.villainTier !== 3) p.villainTier = 3; continue; }
      if (p.captive) { m.end = 'captured'; m.endY = W.year; p.menace = null; continue; }
      if (m.kind === 'bandit' && !p.outlaw) { m.end = p.pardonedY === W.year ? 'pardoned' : 'quit'; m.endY = W.year; p.menace = null; continue; }
      if (p.away) { m.end = 'away'; m.endY = W.year; continue; } }
    if (W.season !== 3) return;
    for (const m of active()) { const p = P(m.id); if (!free(p)) continue;
      if (p.legend) { if (p.legend === 'villain' && !(W.workings || []).some(w => w.by === p.id && !w.end) && !(W.factions[p.faction] && W.factions[p.faction].leader === p.id)
        && vr() < .5) notoriousDeed(m, p); continue; } /* a legend keeps their band busy between greater schemes */
      if (age(p) > PEOPLES[p.people].life * .75) { end(m, 'old', p, {}); continue; }
      if (m.kind === 'reeve') { const f = W.factions[p.faction]; if (!f || f.gone) { end(m, 'masterless', p, {}); continue; }
        if (f.leader !== m.lord && f.leader) { const nl = HELP.leaderOf(f); const oldL = P(m.lord);
          if (nl && (nl.vals.mercy > 1.05 || peek(nl.id, p.id).griev >= 2 || vr() < .45) && nl.id !== p.id) { end(m, 'dismissed', p, { other: nl.id, oldLord: oldL ? full(oldL) : null });
          if (nl.vals.order > 1.1 && vr() < .4) capture(p, f.name, DAY * 200); continue; } m.lord = f.leader; } }
      // a lone menace with the whole country against them may run
      const hate = EXT.facs().filter(f => peek(f.name, p.id).griev >= 6).length; if (m.tier === 1 && hate >= 2 && vr() < .12) { end(m, 'fled', p, { hate }); p.away = true; p.outlaw = false;
        ALIVE = null; continue; }
      if (m.tier === 1 && p.vals.mercy > 1.1 && W.year - m.y >= 5 && vr() < .04) { end(m, 'repented', p, {}); if (p.outlaw) p.outlaw = false; continue; }
      const nl = W.factions[p.faction] && W.factions[p.faction].leader === p.id; if (nl) continue; /* a menace who has taken a seat acts as a ruler now */
      if (m.tier === 1) { if (vr() < .75) DEEDS[m.kind](m, p); }
      else { if (vr() < .5) DEEDS[m.kind](m, p); if (!p.died && vr() < .65) notoriousDeed(m, p); p.retainers = Math.min(40, p.retainers + 1); }
      // notoriety: a menace who keeps winning
      if (!p.died && m.tier === 1 && m.wins >= 5 && W.year - m.y >= 5 && active().filter(o => o.tier === 2 && !(P(o.id) || {}).legend).length < 2 && vr() < .15) {
        m.tier = 2; p.villainTier = 2; m.t2Y = W.year; const old = full(p); p.epithet = byName(m.kind); p.retainers = Math.max(p.retainers, 12) + 4; dread(p, 1.5, DREADBY[m.kind]);
        const deeds = W.facts.filter(f => f.actor === p.id && (f.verb === 'banditRaid' || (/^menace/.test(f.verb) && !f.caught && !f.fought && f.ok !== false
          && f.verb !== 'menaceCult'))).slice(-3).map(f => f.id);
        fact({ verb: 'villainNotorious', actor: p.id, place: p.place, size: 4, kind: m.kind, oldName: old, epithet: p.epithet, wins: m.wins, since: m.y, deeds, v: Math.floor(vr() * 3) });
      }
    }
  });

  // ---- the answer: rulers hunt them (bandits are hunted by goals_5's huntBandit), heroes take them on
  GOALS.huntMenace = { who: 'f', maxAge: 12, done: (a, g) => { const p = P(g.target); return !p || p.died || !mOf(p) || !!p.legend || g.target === a.leader; } };
  HOOKS.cands.push((f, cands) => { for (const m of active()) { const p = P(m.id); if (!free(p) || p.outlaw || p.legend || p.faction === f.name && m.kind === 'reeve') continue;
    if (peek(f.name, p.id).griev > (m.tier === 2 ? 4.5 : 5.5) && !f.goals.some(g => g.type === 'huntMenace' && g.target === p.id)) cands.push({ type: 'huntMenace', target: p.id,
    cause: 'the ' + LABEL[m.kind] + ' ' + full(p) }); } });
  HOOKS.score.huntMenace = m => 1.5 * m.vals.order; HOOKS.commons.huntMenace = () => 1.3;
  recipe({ goal: 'huntMenace', key: 'menace.hunt', who: 'f', time: 1, cost: 0,
    w: a => mult(leaderOf(a).vals.order, TEMPER_W(leaderOf(a), 'hard', 1.4)),
    steps: [(a, g) => { const b = P(g.target); const m = mOf(b); if (!m || !free(b)) return 'done';
      const s = baseStrength(a) * .2 * (EXT.toPlace(a, b.place) <= 1 ? 1 : .6), d = b.retainers * 3 + 8 + (m.tier === 2 ? 15 + (b.dread || 0) * 2 : 0) + (m.lair ? 8 : 0);
        const ok = vr() < .3 && vr() < s / (s + d); /* first they have to be found */
      if (!ok) { const quiet = W.year - (m.escY ?? -99) < 8; m.escY = W.year;
        fact({ verb: 'menaceEscaped', fac: a.name, actor: a.leader, target: b.id, place: b.place, size: 3, quiet, kind: m.kind, v: vv(m, 'menaceEscaped') }); return 'fail'; }
      const r = vr(); const how = r < .5 ? 'killed' : r < .85 ? 'taken' : 'fled';
      fact({ verb: 'menaceHunted', fac: a.name, actor: a.leader, target: b.id, place: b.place, size: m.tier === 2 ? 5 : 3, how, kind: m.kind, tier: m.tier, years: W.year - m.y,
        lair: m.lair ? ((W.works || []).find(w => w.id === m.lair) || {}).town || null : null });
      m.end = how; m.endY = W.year; b.menace = null; b.retainers = 0;
      if (how === 'killed') kill(b, a.leader); else if (how === 'taken') capture(b, a.name); else { b.away = true; b.outlaw = false; ALIVE = null; }
      return 'done'; }] });
  recipe({ goal: 'huntMenace', key: 'menace.pardon', who: 'f', time: 1, cost: 0, ok: (a, g) => { const b = P(g.target); const m = mOf(b);
    return !!m && m.kind !== 'poisoner' && m.kind !== 'necro' && m.tier === 1 && W.year - (m.refusedY ?? -99) >= 8; },
    w: a => mult(1 / leaderOf(a).vals.order, leaderOf(a).vals.mercy) * .4,
    steps: [(a, g) => { const b = P(g.target); const m = mOf(b); if (!m) return 'done'; const yes = vr() < clamp(.25 + (b.vals.honour - 1) * .5, .1, .6);
      if (!yes) m.refusedY = W.year; fact({ verb: yes ? 'menacePardoned' : 'menaceDefiant', fac: a.name, actor: a.leader, target: b.id, place: b.place, size: 3, kind: m.kind });
        if (!yes) return 'fail';
      m.end = 'pardoned'; m.endY = W.year; b.menace = null; b.pardonedY = W.year; b.faction = a.name; b.place = a.places[0] || b.place; b.exiledFrom = null; ALIVE = null; return 'done'; }] });
  // heroes, and those with a name for bravery, go after the menaces near them
  HOOKS.economy.push(() => {
    if (W.season !== 4) return;
    for (const m of active()) { const v = P(m.id); if (!free(v) || v.legend || W.year - m.y < 2) continue;
      const hs = alive().filter(h => free(h) && h !== v && !h.villainTier && h.legend !== 'villain' && (h.legend === 'hero' || (h.renown || 0) >= 3 || h.risen === 'hero'
        || h.risen === 'captain') && dist(h.place, v.place) <= 1 && age(h) >= PEOPLES[h.people].adult && h.faction !== v.faction);
      const h = hs.sort((x, y) => (y.legend === 'hero') - (x.legend === 'hero') + ((y.renown || 0) - (x.renown || 0)) * .1)[0]; if (!h || vr() > (m.tier === 2 ? .05 : .06)) continue;
      const hsP = (h.retainers + 4 + (h.renown || 0) * 1.5 + (h.legend === 'hero' ? 15 : 0)) * (.5 + vr()), vsP = (v.retainers + (v.dread || 0) + (m.tier === 2 ? 8 : 0)) * (.5 + vr());
      const won = hsP > vsP; const dead = won ? vr() < .55 : vr() < .25;
      fact({ verb: 'menaceFought', actor: h.id, target: v.id, place: v.place, size: m.tier === 2 ? 5 : 4, won, dead, kind: m.kind, tier: m.tier, tags: dead ? 'killOpen' : 'attackOpen' });
      if (won) { renown(h, m.tier === 2 ? 4 : 2.5, 'rescue'); m.end = dead ? 'killed' : 'taken'; m.endY = W.year; v.menace = null; v.retainers = 0;
        v.outlaw = false; if (dead) kill(v, h.id); else capture(v, h.faction); }
      else { dread(v, 1.5, DREADBY[m.kind]); m.wins++; if (dead) kill(h, v.id); }
    }
  });
  const ALIVEC = []; HOOKS.economy.push(() => { if (W.season === 1) ALIVEC.push(active().length); });
  // tier 3 bookkeeping: a legend villain is tier 3 whatever way they rose
  HOOKS.economy.push(() => { for (const l of W.legends || []) { const p = P(l.id); if (p && !p.died && p.legend === 'villain') p.villainTier = 3; } });
  if (process.env.VILDBG) process.on('exit', () => { try { require('fs').writeFileSync(__dirname + '/out/villains_' + SEED + '.json', JSON.stringify({ deaths: (() => { const c = {};
    for (const q of W.persons.values()) if (q.died) { const k = P(q.killedBy) ? (P(q.killedBy).villainTier ? 'villain' : 'person') : String(q.killedBy || q.diedOf || 'natural');
    c[k] = (c[k] || 0) + 1; } return c; })(), cstat: CSTAT, alive: ALIVEC, menaces: W.menaces.map(m => ({ ...m, name: P(m.id) ? full(P(m.id)) : null,
    legend: P(m.id) && P(m.id).legend || null })), legends: (W.legends || []).map(l => ({ ...l, died: (P(l.id) || {}).died, killedBy: (P(l.id) || {}).killedBy,
    menace: !!W.menaces.find(m => m.id === l.id) })) })); } catch (e) { } });
})();
