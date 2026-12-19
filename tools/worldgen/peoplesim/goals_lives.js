const rnd = HELP.dice(10139, 1); /* this module's own dice (decision 0003); the engine's rnd stays in sim.js */
// Life goals engine: runs the goals defined in lives_data.js.
// A goal is taken up because of something that happened to the person (most of them), or now and then by character alone.
// Each stage writes one fact; each fact is caused by the one before it, so a life goal is a chain of its own,
// and its outcomes can start goals in other people (a quarrel to mend, a name to clear, a trade to try).
(function () {
  const D = require('./lives_data.js').list;
  const grown = p => age(p) >= PEOPLES[p.people].adult;
  const home = p => (EXT.homePlace ? EXT.homePlace(p) : p.place);
  const now = () => W.year * 4 + W.season;
  const PEOPLE_NAMES = ['Roduro', 'Horaro', 'Qotiro', 'Tadoro'];
  const married = HELP.married;
  const near = (p, place) => p.place === place || ((fac(p) || {}).places || []).includes(place);
  const helpers = {
    P, pick, alive, age, grown, fac, home, DAY, married, near, W, EXT,
    life: p => PEOPLES[p.people].life, /* lifespan of their people: ages below are fractions of it */
    leaderish: p => !!(p && fac(p) && (fac(p).leader === p.id || fac(p).heir === p.id)),
    otherPeoples: p => PEOPLE_NAMES.filter(n => n !== p.people && alive().some(o => o.people === n)),
  };
  const busy = p => p.goals.some(g => g.type.startsWith('life_') || ['build', 'seek', 'explore', 'teach', 'prophesy', 'love'].includes(g.type));
  const able = p => p && !p.died && !p.captive && !p.away && home(p) && p.goals.length < 3 && !busy(p) && (p.lives || 0) < 3 && !p.goals.some(g => (g.urg || 0) >= 2);
  function begin(d, p, o = {}, cause) {
    if (!able(p) || !d.who(p, helpers)) return null;
    if (d.once && (p.livedKeys || []).includes(d.key)) return null; /* some goals are taken up once in a life */
    if (o.target && (o.target === p.id || !P(o.target))) return null;
    if (d.key === 'findKin') { const t = P(o.target); if (!t || t.died || !t.away) return null; } /* nobody sets out to find someone already found */
    const what = o.what || (d.what ? d.what(helpers) : null);
    const target = o.target || (d.target ? d.target(p, helpers) : null); if (d.target && !target) return null;
    if (target && alive().some(q => q !== p && q.goals.some(g => g.life === d.key && g.target === target))) return null; /* one sponsor per child, one matchmaker per match */
    const g = addGoal(p, 'life_' + d.key, target || null, [d.key], { what, other: o.other || null, causeId: cause, chain: true, life: d.key, where: home(p) });
    if (g) { p.lives = (p.lives || 0) + 1; (p.livedKeys = p.livedKeys || []).push(d.key); if (cause != null) (W.lifeCauses = W.lifeCauses || new Set()).add(d.key + '|' + cause); } return g;
  }
  // For the watchers (last five years): old events at a town that a person there could still take up now.
  // An event from the last eight years can move anyone the trigger picks; an older one only the people it happened to, or their kin.
  // How soon after the event a person still takes it up: the pull halves every `half` years and is gone after `max`.
  // Searching for the missing is urgent (that year or the next); buying back the family land can wait a generation.
  const TIMING = {
    findKin: [1, 4], vigil: [1, 3], raiseOrphans: [1, 3], militia: [1, 3], rebuildHome: [1, 3], leaveMarriage: [1, 3],
    fleet: [2, 6], champion: [2, 6], greatFeast: [2, 6], learnMagic: [2, 6], hospice: [2, 6], tameBeast: [2, 6], sponsor: [2, 6], newVillage: [2, 8], healerPath: [2, 8],
    tradeRoute: [3, 10], payDebt: [3, 10], earnName: [3, 10], pilgrim: [3, 10], studyZone: [3, 10], poet: [3, 10], foreignWays: [3, 10], convert: [3, 12], winBack: [3, 12],
    workshop: [5, 15], mapCoast: [4, 15], reconcile: [8, 30], clearName: [3, 10], recover: [8, 30], restoreHouse: [12, 40],
  };
  EXT.lifeTiming = key => TIMING[key] || [3, 10];
  EXT.lateLife = (place, since, pk) => { const hx = pk ? { ...helpers, pick: pk } : helpers; /* the watchers pass their own dice so looking never moves the sim's rolls */
    const out = [], tied = (p, f) => { const ids = [f.actor, f.target, f.other].filter(Boolean); return ids.includes(p.id) || ids.some(id => { const q = P(id);
      return q && (q.parents.includes(p.id) || p.parents.includes(id) || q.spouse === p.id || p.parents.some(x => q.parents.includes(x))); }); };
    for (const f of W.facts) { if (f.y < since || f.y > W.year || f.verb === 'craftPatron') continue; /* craftPatron's trigger hands out a craft, so it is not looked at here */
      for (const d of D) { const fn = d.from && d.from[f.verb]; if (!fn) continue;
        let r; try { r = fn(f, hx); } catch (e) { r = null; } if (!r || !r.p || r.p.place !== place || !able(r.p) || !grown(r.p)) continue;
        if (r.p.goals.some(g => g.life === d.key) || (r.p.livedKeys || []).includes(d.key) || (W.year - f.y > 8 && !tied(r.p, f))) continue; /* never twice for one person */
        if (W.lifeCauses && W.lifeCauses.has(d.key + '|' + f.id)) continue; /* one event, one taker */
        const tg = r.target && P(r.target); if (r.target && (!tg || tg.died)) continue; if (d.key === 'findKin' && !tg.away) continue; /* the lost must still be lost */
        const [half, max] = EXT.lifeTiming(d.key), yrs = W.year - f.y; if (yrs > max) continue;
        out.push({ d, r, f, pull: Math.pow(.5, yrs / half) }); } }
    return out; };
  // present-day ambitions the fates can offer: goals that need no past event, only the right person (an inventor, a would-be councillor, a chronicler)
  EXT.characterLife = p => able(p) && grown(p) ? D.filter(d => d.rate && !d.revival && !(p.livedKeys || []).includes(d.key) && d.who(p, helpers)) : [];
  EXT.lifeDef = key => D.find(d => d.key === key);
  EXT.beginLife = (d, p, r, cause) => { const g = begin(d, p, r, cause); if (g) g.watchHold = true; return g; };
  for (const d of D) {
    GOALS['life_' + d.key] = { who: 'p', maxAge: 240, done: (a, g) => !!g.finished };
    recipe({ goal: 'life_' + d.key, key: 'life.' + d.key, who: 'p', time: 2, cost: 0, w: () => 1, steps: d.stages.map((st, i) => (a, g) => stage(d, st, i, a, g)) });
  }
  function stage(d, st, i, a, g) {
    if (st.cool && g.readyFor !== i) { g.readyFor = i; g.readyAt = now() + st.cool; }
    if (st.cool && now() < g.readyAt) return 'wait';
    const t = P(g.target), o = P(g.other);
    if (d.key === 'secretAffair' && i === 0 && (!married(a) || !t || t.died || !married(t))) { g.finished = 1; return 'done'; } /* a spouse died before it began: no affair */
    if (d.key === 'findKin' && i === 0 && (!t || t.died || !t.away)) { g.finished = 1; return 'done'; } /* found before the search began: no search */
    const c = { ...helpers, a, g, t, o, prev: g.prev,
      rep: (p, n) => { if (p && p.rep) p.rep[p.faction] = clamp((p.rep[p.faction] || 0) + n, -10, 10); },
      coin: (p, f) => { if (!p) return; const fp = fac(p); const n = f < 0 ? p.coin * Math.min(1, -f) : Math.min(f * 15 * DAY * 10, fp ? Math.max(0, fp.coin * .15) : 0);
        if (f < 0) { p.coin -= n; if (fp) fp.coin += n * .5; } else if (fp) moveCoin(fp, p, n); },
      debt: p => { const lender = pick(alive().filter(o => o.id !== p.id && o.coin > 40 * DAY * 10 && o.place === p.place)); if (lender) { moveCoin(lender, p, 15 * DAY * 10);
        p.debt = W.year; p.lender = lender.id; } },
      grudge: (x, y, n = 3) => { if (x && y && x.id && y.id && x !== y) { L(x.id, y.id).griev = clamp(peek(x.id, y.id).griev + n, 0, 10);
        (x.grudgeFact = x.grudgeFact || {})[y.id] = W.facts.length - 1; } },
      calm: (x, y) => { if (x && y) { L(x.id, y.id).griev = 0; L(y.id, x.id).griev = 0; } },
      holder: () => pick(alive().filter(p => p.place === home(a) && p.id !== a.id && grown(p) && p.coin > a.coin)),
      rival: () => pick(alive().filter(p => p.place === home(a) && p.id !== a.id && grown(p) && !a.parents.includes(p.id) && !a.children.includes(p.id) && p.id !== a.spouse && (!a.craft
        || p.craft === a.craft || rnd() < .4))),
      leave: (p, household) => { const f = fac(p); if (f && (f.leader === p.id || f.heir === p.id)) return false;
        const ts = Object.values(W.places).filter(pl => pl.holder && !pl.swallowed && pl.name !== p.place && pl.holder !== p.faction); const to = pick(ts); if (!to) return false;
        const go = [p]; if (household) { const sp = married(p) && P(p.spouse); if (sp && !(fac(sp) && (fac(sp).leader === sp.id || fac(sp).heir === sp.id))) go.push(sp);
        for (const k of p.children.map(P)) if (k && !k.died && !grown(k)) go.push(k); }
        for (const q of go) { endOffices(q); q.place = to.name; q.faction = to.holder; q.movedY = W.year; } return true; },
      unwed: (x) => { if (!x) return; const sp = P(x.spouse); if (sp && sp.spouse === x.id) sp.spouse = null; x.spouse = null; },
      solve: id => { if (EXT.solveMystery) EXT.solveMystery(id); },
      leaderish: p => !!(p && fac(p) && (fac(p).leader === p.id || fac(p).heir === p.id)),
      change: (f, what) => (W.changes = W.changes || []).push({ y: W.year, fac: f, what, cause: W.facts.length - 1 }),
      kill: p => { if (p && !p.died) kill(p, null); },
      office: p => { if (!p.offices.includes('council')) p.offices.push('council'); },
      friend: p => { const f = pick(alive().filter(x => x.id !== p.id && grown(x) && x.place !== p.place));
        if (f && EXT.ripples) EXT.ripples.friends.push({ a: p.id, b: f.id, cause: W.facts.length - 1 }); },
      joinMages: p => { const gd = (W.guilds || []).find(x => x.kind === 'magic' && !x.gone); if (gd) p.guild = gd.name; },
      wed: (x, y, why) => { if (!x || !y || married(x) || married(y) || x.died || y.died || x.away || y.away) return false; x.spouse = null; y.spouse = null;
        marry(x, y, why || 'after long years apart'); return x.spouse === y.id; },
      wedAny: (k, why, filt) => { if (!k || married(k) || k.away) return false;
        const m = pick(alive().filter(o => !married(o) && !o.away && grown(o) && o.sex !== k.sex && o.house !== k.house && age(o) < PEOPLES[o.people].life * .45 && (!filt || filt(o))));
        if (!m) return false; k.spouse = null; m.spouse = null; marry(k, m, why || 'a match made by the family'); return k.spouse === m.id; },
    };
    const opts = st.out.map(x => ({ x, w: Math.max(0, x.w ? x.w(c) : (x.p || 0)) })).filter(z => z.w > 0);
    const tot = opts.reduce((s, z) => s + z.w, 0); if (!tot) { g.finished = 1; return 'done'; }
    let r = rnd() * tot, pickd = opts[0].x; for (const z of opts) { r -= z.w; if (r <= 0) { pickd = z.x; break; } }
    if (pickd.who) { const w = pickd.who(c); if (w && w.id !== a.id) { g.other = w.id; c.o = w; } }
    const write = (id, text) => { const f = fact({ verb: d.key + id, actor: a.id, target: g.target || undefined, other: g.other || undefined, place: g.where || home(a),
      what: g.what || undefined, size: pickd.size || 2, vis: pickd.vis || 'public', witnesses: pickd.vis === 'private' ? [g.target].filter(Boolean) : undefined, life: d.key });
      g.causeId = f.id; return f; };
    if (pickd.marries || pickd.leaves) { const ok = pickd.fx(c); if (!ok) { if (pickd.alt) write(pickd.id + 'Not'); g.prev = pickd.id + 'Not'; g.finished = 1; return 'done';
      } if (pickd.leaves && pickd.text) write(pickd.id); }
    else { if (pickd.text) write(pickd.id); if (pickd.fx) { const r = pickd.fx(c); if (r === false && pickd.altFx) write(pickd.id + 'Not'); } }
    g.prev = pickd.id;
    if (g.watchHold) { g.hold = true; g.watchHold = false; } /* the watchers started this late: one step, then it waits for the player */
    if (pickd.then === 'done') { g.finished = 1; return 'done'; }
    if (typeof pickd.then === 'number') { g.step = pickd.then - 1; g.readyFor = null; return 'next'; }
    g.readyFor = null; return 'next';
  }
  // taken up because of what happened: scan the season's facts
  let last = 0;
  HOOKS.economy.push(() => {
    const fresh = W.facts.slice(last); last = W.facts.length;
    for (const f of fresh) for (const d of D) { const fn = d.from && d.from[f.verb];
      if (!fn || rnd() > Math.min(1, (d.trigP
      || .4) * K.lives * (d.theme === 'faith & prophecy' ? K.faith : d.theme === 'magic' ? K.magic : d.theme === 'craft & great works' ? K.craft : d.theme === 'trade & wealth' ? K.trade : d.theme === 'kindness' ? K.kindness : 1))) continue;
      const r = fn(f, helpers); if (!r || !r.p) continue; begin(d, r.p, r, f.id); }
  });
  // taken up by character alone (rare)
  HOOKS.person.push((p, f) => { for (const d of D) if (d.rate && rnd() < d.rate / 3 * K.lives) { begin(d, p, {}, undefined); break; } });
  EXT.lives = { begin, defs: D };
})();
