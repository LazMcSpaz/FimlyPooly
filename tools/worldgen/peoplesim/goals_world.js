const rnd = HELP.dice(10133, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// World events in the detailed years, and everyday magic.
// Sickness that travels from town to town, floods, town fires, storms at sea, strangers arriving; each touches named people
// and calls up answers: a healer who looks for a cure, someone blamed, orphans taken in, a hero of the fire, a town rebuilt.
// Magic: the mages' guild (and lone practitioners) are hired for workings that succeed, fail, or go wrong; people fear them;
// a mage may find a new working that spreads or is forbidden. All of it is linked by cause, so each event is a chain.
(function () {
  const grown = p => age(p) >= PEOPLES[p.people].adult;
  const towns = () => Object.values(W.places).filter(pl => pl.holder && pl.size > 0 && !pl.swallowed);
  const folk = pl => alive().filter(p => p.place === pl.name && !p.away);
  const SICK = ['a coughing sickness', 'a spotted fever', 'the sweating sickness', 'a wasting flux', 'a sleeping sickness'];
  const STRANGER = [['a band of Tadoro scribes', 'Tadoro'], ['a Qotiro war-band without a master', 'Qotiro'], ['boat families driven out by a storm', 'Horaro'],
    ['a travelling healer from over the sea', null], ['a company of masons from the mainland', null]];
  const JOBS = require('./workings_jobs.js'), jobOf = k => JOBS.find(z => z.id === k), WORKING = JOBS.map(z => [z.what, z.id]), jr = HELP.dice(10259, 17); /* the jobs are a table */
  const NEWWORK = ['a way to keep fish fresh with a cold-mark', 'a working that makes stone grow faster', 'a mark that warns of fire', 'a way to speak across a valley', 'a working that eases birth'];
  const mages = () => alive().filter(p => p.guild && (W.guilds || []).some(g => g.name === p.guild && g.kind === 'magic'));
  const sickness = []; /* { place, what, start, cause, toll, hops } */
  EXT.sickness = sickness; /* read by the story hooks at the end */
  GOALS.cure = { who: 'p', maxAge: 20, done: (a, g) => !!g.finished };

  HOOKS.economy.push(() => {
    // things due later
    const now = W.year * 4 + W.season; const due = WQ.filter(d => d.t <= now); for (const d of due) { WQ.splice(WQ.indexOf(d), 1); d.fn(); }
    const ts = towns(); if (!ts.length) return;
    // --- sickness: starts rarely, hops to a near town or along a trade road, kills some, burns out
    // where sickness starts (2026-12-18, weak spot 2.3): crowded towns, hungry towns, busy crossings and harbours, warm wet years;
    // how it came is the real carrier where there is one (soldiers back from a war, a boat into a harbour, traders at a crossing)
    const risk = pl => { const hf = W.factions[pl.holder]; const crowd = Math.max(0, pl.size / Math.max(1, pl.base || pl.size) - .9); const wet = Math.max(0, ((W.pw && W.pw[pl.name]) || 1) - 1);
      return .3 + crowd * 3 + (hf && hf.inFamine ? 1.2 : 0) + (pl.kind === 'harbour' || pl.coast ? .4 : 0) + (pl.kind === 'crossing' ? .4 : 0) + (hf && hf.wars.size ? .5 : 0) + wet * 3; };
    const startRisk = ts.reduce((s, pl) => s + risk(pl), 0) / ts.length;
    if (rnd() < .006 * K.sickness * Math.min(2.5, startRisk / .8) && !sickness.length) { const ws = ts.map(risk); let r = rnd() * ws.reduce((s, v) => s + v, 0); let pl = ts[ts.length - 1];
      for (let i = 0; i < ts.length; i++) { r -= ws[i]; if (r <= 0) { pl = ts[i]; break; } }
      const what = pick(SICK); const hf = W.factions[pl.holder];
      const via = hf && hf.wars.size ? 'soldiers coming home' : hf && hf.inFamine ? 'hunger' : pl.kind === 'harbour'
        || pl.coast ? (rnd() < .5 ? 'a boat from over the sea' : 'traders from the coast') : pl.kind === 'crossing' ? 'traders on the road' : rnd() < .3 ? 'pilgrims' : null;
      const f = fact({ verb: 'sicknessCame', place: pl.name, what, via, size: 4, fac: pl.holder });
        sickness.push({ place: pl.name, what, cause: f.id, start: W.year, toll: 0, hops: 0, done: new Set([pl.name]) }); }
    for (const s of sickness.slice()) {
      const pl = W.places[s.place]; if (!pl) { sickness.splice(sickness.indexOf(s), 1); continue; }
      const dead = Math.round(pl.size * (.01 + rnd() * .04) * Math.min(2, K.sickness) * (EXT.lawMult ? EXT.lawMult(pl, 'sickhouse') : 1) * (EXT.healMult ? EXT.healMult(pl) : 1));
        pl.size = Math.max(200, pl.size - dead); s.toll += dead; { const hf = W.factions[pl.holder]; if (hf) hf.size = Math.max(100, hf.size - dead); }
      const named = folk(pl).filter(p => rnd() < (age(p) > PEOPLES[p.people].life * .7 || age(p) < 8 ? .12 : .03)).slice(0, 2);
      for (const p of named) { if (EXT.madeStops && EXT.madeStops('sickness', { place: pl.name, victim: p, sick: s.what })) continue; p.diedOf = s.what; kill(p,
        null); fact({ verb: 'diedOfSickness', actor: p.id, place: pl.name, what: s.what, size: 2, cause: s.cause });
        const orphans = p.children.map(P).filter(c => c && !c.died && !grown(c)); const other = p.parents.length ? null : null;
        if (orphans.length && !(P(p.spouse) && !P(p.spouse).died) && rnd() < .7) { const host = pick(folk(pl).filter(o => grown(o) && o.id !== p.id && o.vals.mercy > 1));
          if (host) fact({ verb: 'orphansTaken', actor: host.id, target: orphans[0].id, other: p.id, place: pl.name, size: 2, cause: W.facts.length - 1, n: orphans.length }); } }
      // someone tries to cure it, once per outbreak
      if (!s.healer) { const h = pick(folk(pl).filter(p => grown(p) && (p.vals.mercy > 1.2 || p.craft === 'healing')));
        if (h && addGoal(h, 'cure', null, ['the ' + s.what + ' at ' + pl.name], { causeId: s.cause, sick: s, urg: 1 })) s.healer = h.id; }
      // someone is blamed: strangers, a rival people, or the mages
      if (!s.blamed && s.toll > pl.size * .03 && rnd() < .4) { s.blamed = true;
        const scape = pick(alive().filter(p => p.place === pl.name && grown(p) && (p.people !== (W.factions[pl.holder] || {}).people || !!p.guild)));
        if (scape) fact({ verb: 'sicknessBlamed', target: scape.id, place: pl.name, what: s.what, size: 3, harm: 1, cause: s.cause, fac: pl.holder, tags: null }); }
      // the road is shut, or it travels on
      if (rnd() < .35 && s.hops < 3) { const next = ts.filter(o => !s.done.has(o.name)).sort((a, b) => Math.hypot(a.x - pl.x, a.y - pl.y) - Math.hypot(b.x - pl.x, b.y - pl.y))[0];
        if (next) { const lead = W.factions[next.holder] && P(W.factions[next.holder].leader);
          if (lead && !lead.died && lead.vals.order > 1.2 && rnd() < .5) { fact({ verb: 'roadsClosed', actor: lead.id, place: next.name, what: s.what, size: 2, cause: s.cause });
          s.done.add(next.name); }
          else { s.done.add(next.name); s.hops++; s.place = next.name; fact({ verb: 'sicknessSpread', place: next.name, from: pl.name, what: s.what, size: 3, cause: s.cause, fac: next.holder }); } } }
      else if (W.year - s.start >= 2 || rnd() < .25) { fact({ verb: 'sicknessEnded', place: s.place, what: s.what, toll: s.toll, size: 3, cause: s.cause }); sickness.splice(sickness.indexOf(s), 1); }
    }
    // --- flood (coast storm or river), town fire, storm at sea
    const wpk = (a, w) => { const ws = a.map(w); let r = rnd() * ws.reduce((s, v) => s + v, 0); for (let i = 0; i < a.length; i++) { r -= ws[i]; if (r <= 0) return a[i];
      } return a[a.length - 1]; }; /* exposure (2026-12-18) */
    const wet = pl => ((W.pw && W.pw[pl.name]) || 1);
    if (rnd() < .008 * K.disasters) { const pl = wpk(ts, p => (p.coast ? 1 : .3) + (['valley', 'crossing', 'grain'].includes(p.kind) ? .6 : 0) + Math.max(0, wet(p) - 1) * 4);
      const coastal = pl.coast; const lost = Math.round(pl.size * (.01 + rnd() * .03) * (EXT.lawMult ? EXT.lawMult(pl, 'floodmark') : 1)); pl.size -= lost;
      { const hf = W.factions[pl.holder]; if (hf) hf.size = Math.max(100, hf.size - lost); } pl.food = Math.max(0, (pl.food || 3) - 1);
      const f = fact({ verb: 'flood', place: pl.name, coastal, lost, size: 3, fac: pl.holder }); const dry = EXT.madeStops && EXT.madeStops('flood', { place: pl.name }),
        vics = folk(pl).filter(() => rnd() < .04 && !dry).slice(0, 1);
        for (const v of vics) { kill(v, null); fact({ verb: 'drowned', actor: v.id, place: pl.name, size: 2, cause: f.id }); }
      aftermath(pl, f, 'flood'); }
    if (rnd() < .007 * K.disasters) { const pl = wpk(ts, p => (.4 + Math.max(0, 1 - wet(p)) * 4) * (EXT.lawMult ? EXT.lawMult(p, 'thatch') : 1));
      const f = fact({ verb: 'townFire', place: pl.name, street: pick(['the tanners\' row', 'the market street', 'the old quarter', 'the boat-sheds', 'the granary lane']), size: 3, fac: pl.holder });
      const hero = pick(folk(pl).filter(p => grown(p) && p.vals.honour > 1.1));
        if (hero && rnd() < .5) { fact({ verb: 'fireHero', actor: hero.id, place: pl.name, size: 3, cause: f.id, saved: 2 + Math.floor(rnd() * 8) });
        hero.rep[hero.faction] = clamp((hero.rep[hero.faction] || 0) + 2, -10, 10); }
      if (rnd() < .35) { const b = pick(folk(pl).filter(p => grown(p) && !(hero && p.id === hero.id)));
        if (b) fact({ verb: 'fireBlamed', target: b.id, place: pl.name, size: 3, harm: 1, cause: f.id, how: pick(['a lamp left burning', 'a grudge', 'a working gone wrong',
        'nothing anyone could prove']) }); }
      aftermath(pl, f, 'fire'); }
    if (rnd() < .006 * K.disasters) { const pl = pick(ts.filter(t => t.coast));
      if (pl) { const f = fact({ verb: 'seaStorm', place: pl.name, boats: 2 + Math.floor(rnd() * 9), size: 3, fac: pl.holder });
      const v = pick(folk(pl).filter(p => grown(p) && p.people === 'Horaro')); if (v && rnd() < .4) { kill(v, null);
      fact({ verb: 'lostAtSea', actor: v.id, place: pl.name, size: 2, cause: f.id }); } } }
    // --- strangers arrive, and are welcomed, used, or driven off
    if (rnd() < .005 * K.strangers) { const pl = pick(ts); const [who, people] = pick(STRANGER); const f = fact({ verb: 'strangersArrived', place: pl.name, who, people, size: 3, fac: pl.holder });
      const lead = W.factions[pl.holder] && P(W.factions[pl.holder].leader); const host = PEOPLES[(W.factions[pl.holder] || {}).people] || { values: { outsiders: 1 } };
      laterW(1 + Math.floor(rnd() * 3), () => { const r = rnd() * (host.values.outsiders || 1);
        const lead = W.factions[pl.holder] && P(W.factions[pl.holder].leader) && !P(W.factions[pl.holder].leader).died ? P(W.factions[pl.holder].leader) : null;
        if (r > .55) { fact({ verb: 'strangersStayed', actor: lead && lead.id, place: pl.name, who, size: 2, cause: f.id, gift: pick(['a new way of building', 'their own feast days',
          'a market in foreign goods', 'a school', 'a new kind of boat']) });
          (W.changes = W.changes || []).push({ y: W.year, fac: pl.holder, what: who + ' settled at ' + pl.name, cause: W.facts.length - 1 }); }
        else if (r > .3) fact({ verb: 'strangersHired', actor: lead && lead.id, place: pl.name, who, size: 2, cause: f.id });
        else fact({ verb: 'strangersDriven', actor: lead && lead.id, place: pl.name, who, size: 3, harm: 1, cause: f.id }); }); }
    // --- magic for hire: a working succeeds, fails, or goes wrong; mages can be feared
    const ms = mages();
    if (ms.length && rnd() < .02 * K.magic) { const m = pick(ms); const pl = W.places[m.place] || pick(ts); const lead0 = W.factions[pl.holder] && P(W.factions[pl.holder].leader);
      const lead = lead0 && lead0.id !== m.id ? lead0 : null; const [what, k] = (EXT.workingNeed && EXT.workingNeed(pl, WORKING)) || pick(WORKING);
      /* hired for a real need at the place (goals_magic.js) */
      const f = fact({ verb: 'workingHired', actor: lead && !lead.died ? lead.id : null, target: m.id, place: pl.name, what, k, size: 2, guild: m.guild });
      /* it goes wrong about one time in six for a beginner, and never less than one in twelve; ground that suits the work helps */
      const job = jobOf(k), skill = EXT.workSkill(m, pl, job.ground), bad = Math.max(1 / 12, .18 - .1 * (skill - 1)), x = rnd(), r = x < bad ? .9 : x < bad + .22 / skill ? .7 : .3;
        m.workings = (m.workings || 0) + 1; if (EXT.strainAdd) EXT.strainAdd(pl, r < .6 ? 1 : r < .82 ? 2 : 4);
      if (r < .6) { if (EXT.workingDid) EXT.workingDid(pl, k); const done = fact({ verb: 'workingWorked', actor: m.id, place: pl.name, what, size: 2, cause: f.id });
        /* and somebody in the town pays for it, though it worked */
        const us = alive().filter(q => q.place === pl.name && grown(q) && !q.captive && !q.away && q.id !== m.id && !(lead && q.id === lead.id)), q = us[Math.floor(jr() * us.length)];
        if (q) { const g = fact({ verb: 'workingPrice', actor: m.id, target: q.id, place: pl.name, k, size: 3, cause: done.id }); job.hurt(q, EXT, g); L(q.id, lead ? lead.id : m.id).griev += 3; }
        m.rep[m.faction] = clamp((m.rep[m.faction] || 0) + 1, -10, 10); if (m.workings >= 3 && !m.famed && rnd() < .5) { m.famed = true;
        fact({ verb: 'mageFamed', actor: m.id, place: pl.name, size: 3, cause: f.id }); } }
      else if (r < .82) fact({ verb: 'workingFailed', actor: m.id, place: pl.name, what, size: 2, cause: f.id });
      else { const wr = fact({ verb: 'workingWentWrong', actor: m.id, place: pl.name, what, how: job.wrong, size: 4, harm: 1, cause: f.id, harmFaction: pl.holder });
        (W.scars = W.scars || []).push({ place: pl.name, y: W.year, how: job.wrong, cause: wr.id });
        if (rnd() < .5) laterW(1, () => { const acc = pick(alive().filter(p => p.place === pl.name && grown(p) && !p.guild && p.vals.piety > 1));
          if (acc) fact({ verb: 'magesFeared', actor: acc.id, target: m.id, place: pl.name, size: 3, cause: wr.id, demand: pick(['that the mages leave the town',
          'that no working be done inside the walls', 'that the mage be tried before the council']) }); }); } }
    // a mage finds a new working: it spreads, or the town forbids it
    if (ms.length && rnd() < .006 * K.magic) { const m = pick(ms); W.workingsFound = W.workingsFound || []; const left = NEWWORK.filter(w => !W.workingsFound.includes(w));
      if (!left.length) return; const what = pick(left); W.workingsFound.push(what); const f = fact({ verb: 'workingFound', actor: m.id, place: m.place, what, size: 3, guild: m.guild });
      laterW(2 + Math.floor(rnd() * 4), () => { if (K.magic === 0) return; const ok = rnd() < .55;
        fact({ verb: ok ? 'workingSpread' : 'workingForbidden', actor: m.id, place: m.place, what, size: 3, cause: f.id, fac: m.faction });
        if (ok) (W.changes = W.changes || []).push({ y: W.year, fac: m.faction, what, cause: W.facts.length - 1 }); }); }
  });
  const WQ = []; const laterW = (y, fn) => WQ.push({ t: (W.year + y) * 4 + Math.floor(rnd() * 4), fn });
  // after a flood or fire: rebuilt better, families move away, or the leader is blamed
  function aftermath(pl, f, kind) { laterW(1 + Math.floor(rnd() * 2), () => { const lead = W.factions[pl.holder] && P(W.factions[pl.holder].leader); const r = rnd();
    if (r < .4 && lead && !lead.died) { fact({ verb: 'rebuilt', actor: lead.id, place: pl.name, kind, size: 2, cause: f.id, better: pick(['in stone this time', 'with wider streets',
      'on higher ground', 'with a sea wall']) }); if (kind === 'fire') pl.walls = Math.max(pl.walls || 0, 1); }
    else if (r < .65 && towns().length > 1) fact({ verb: 'familiesMoved', place: pl.name, kind, size: 2, cause: f.id, to: pick(towns().filter(t => t !== pl)).name });
    else if (r < .8 && lead && !lead.died) { const c = pick(alive().filter(p => p.faction === lead.faction && grown(p) && p.id !== lead.id && p.defiance > 1.1));
      if (c) fact({ verb: 'leaderBlamedFor', actor: c.id, target: lead.id, place: pl.name, kind, size: 3, cause: f.id }); } }); }

  // the healer's search for a cure
  recipe({ goal: 'cure', key: 'cure.search', who: 'p', time: 2, cost: 0, w: () => 1, steps: [
    (a, g) => { if (g.started) return 'next'; g.started = 1;
      fact({ verb: 'cureSought', actor: a.id, place: a.place, what: g.sick.what, size: 2, how: pick(['boiling every cloth in the sick-houses', 'a bitter bark from the hills',
      'keeping the sick apart from the well', 'an old Tadoro remedy', 'a working begged from the mages']) }); return 'next'; },
    (a, g) => { const r = rnd(); g.finished = 1;
      if (r < .35) { fact({ verb: 'cureFound', actor: a.id, place: a.place, what: g.sick.what, size: 4 }); a.rep[a.faction] = clamp((a.rep[a.faction] || 0) + 3, -10, 10);
        a.craft = 'healing'; const s = sickness.indexOf(g.sick); if (s >= 0) { sickness.splice(s, 1);
        fact({ verb: 'sicknessEnded', place: g.sick.place, what: g.sick.what, toll: g.sick.toll, size: 3 });
        } (W.changes = W.changes || []).push({ y: W.year, fac: a.faction, what: 'a cure for ' + g.sick.what, cause: g.causeId }); return 'done'; }
      if (r < .55) { kill(a, null); fact({ verb: 'healerDied', actor: a.id, place: a.place, what: g.sick.what, size: 3 }); return 'done'; }
      fact({ verb: 'cureFailed', actor: a.id, place: a.place, what: g.sick.what, size: 2 }); return 'done'; }] });
  // an outbreak started from outside (e.g. a fever brought home)
  EXT.startSickness = (place, what, cause) => { if (sickness.length || !W.places[place]) return;
    const f = fact({ verb: 'sicknessCame', place, what, size: 4, cause, fac: W.places[place].holder });
    sickness.push({ place, what, cause: f.id, start: W.year, toll: 0, hops: 0, done: new Set([place]) }); };
  EXT.worldEvents = { sickness };
})();
