/* goals_wants.js: wants (stage 3 of "Histories that read as stories"). Runs the wants described in wants_data.js.
   A want starts from something in this person's own life, says what they stand to lose, and is open to several ways of getting it.
   They choose by who they are and what they have; a failed try rules that way out and changes the next choice; what comes of it can make
   someone else want something, if it weighs enough on them. No step names the one that must follow.
   Reads facts, people, towns. Writes facts carrying { want, wantOf, because, way, ok }, marriages, where people live, grudges.
   Its own dice. Runs after: goals_lives.js, goals_ambitions.js (their facts start wants). */
(function () {
  const D = require('./wants_data.js'), wr = HELP.dice(10163, 7), fresh = HELP.cursor();
  const now = () => W.year * 4 + W.season, V = (p, k) => (p && p.vals ? p.vals[k] || 1 : 1);
  const LIST = W.wants = W.wants || [], SLEEP = W.wantSleep = W.wantSleep || [];
  const grown = p => age(p) >= PEOPLES[p.people].adult, full2 = p => W.factions[p.faction];
  const leaderish = p => !!(full2(p) && (full2(p).leader === p.id || full2(p).heir === p.id));
  const free = p => p && !p.died && !p.captive && !p.away && p.place && !(full2(p) || {}).player;
  const wanting = p => LIST.some(w => w.who === p.id);
  const hasMagic = p => !!(p.guild && (W.guilds || []).some(g => g.name === p.guild && g.kind === 'magic'));
  const clampP = n => Math.max(.04, Math.min(.96, n)); /* nothing is ever certain, either way */
  const kidsOf = (a, b) => a.children.map(P).filter(k => k && !k.died && (!b || k.parents.includes(b.id)));
  const c0 = { seed: SEED, W,P, V, L, hasMagic, kill: p => kill(p, null), killBy: (p, by) => kill(p, by.id), fact: o => fact(o), EXT, reveal, know: (p,
    f) => { f.knowers.add(p.id); f.truthKnowers.add(p.id); p.knows.add(f.id); }, wr, age, grown, free,
    leaderish, kidsOf, alive, DAY, HELP, PEOPLES, fac: full2,
    small: (a, b) => kidsOf(a, b).filter(k => !grown(k) && !k.away && !k.captive),
    /* the nearest living kin with a home elsewhere who might take someone in */
    shelter: (a, not) => [...a.parents.map(P), ...a.parents.flatMap(i => (P(i) ? P(i).children : [])).filter(i => i !== a.id).map(P)]
      .find(q => q && free(q) && grown(q) && q.place !== a.place && q.place !== not) || null,
    close: (a, id) => a.parents.includes(id) || a.children.includes(id) || a.parents.some(i => P(i) && P(i).children.includes(id)),
      /* no tie of blood or marriage between them, near or through a husband or wife */
    stranger: (x, y) => { const X = [x, P(x.spouse)].filter(Boolean), Y = [y, P(y.spouse)].filter(Boolean); return !X.some(q => Y.some(r => q.id === r.id || HELP.kin(q, r))); },
    move: (p, place, faction, house) => { if (!leaderish(p)) { endOffices(p); p.place = place; p.faction = faction; p.movedY = W.year; if (house) p.house = house; ALIVE = null; } },
    town: a => { const ts = HELP.liveTowns().filter(t => t.name !== a.place && t.holder !== a.faction); return ts.length ? ts[Math.floor(wr() * ts.length)] : null; },
    /* the marriage had tied two sides together, and now it does not */
    cool: (x, y, f) => { const a = full2(x), b = full2(y); if (!a || !b || a === b) return; L(a.name, b.name).griev = Math.min(10, L(a.name, b.name).griev + 2); },
    match: (x, y) => W.facts.filter(g => /^(marry|elope)$/.test(g.verb) && [g.actor, g.target].includes(x.id) && [g.actor, g.target].includes(y.id)).pop() || null,
    years: (x, y) => { const m = W.facts.find(g => /^(marry|elope)$/.test(g.verb) && [g.actor, g.target].includes(x.id) && [g.actor, g.target].includes(y.id)); return m ? W.year - m.y : null; },
    home: p => { if (p.bornHouse) p.house = p.bornHouse; },
    alone: (p, n) => { p.aloneUntil = W.year + n; },
    part: (x, y) => { (x.parted = x.parted || []).push(y.id); (y.parted = y.parted || []).push(x.id); if (x.spouse === y.id) x.spouse = null; if (y.spouse === x.id) y.spouse = null; },
    join: (x, y) => { if (!HELP.married(x) && !HELP.married(y)) { x.spouse = y.id; y.spouse = x.id; return true; } return false; },
    grudge: (x, y, n, f) => { const l = L(x.id, y.id); l.griev = Math.min(10, l.griev + n); (x.grudgeFact = x.grudgeFact || {})[y.id] = f.id; },
    calm: (x, y) => { L(x.id, y.id).griev = 0; L(y.id, x.id).griev = 0; } };

  function write(w, verb, more) {
    const a = P(w.who), as = (D[w.key].verbs || {})[verb]; /* some steps keep the verb the rest of the world already knows */
    const f = fact({ verb: as || verb, tells: as ? verb : undefined, actor: w.who, target: w.about || undefined, place: w.at || a.place, size: 3, life: w.key, want: w.id, wantOf: w.root,
      because: w.cause, reason: w.reason, ...(D[w.key].hush && !D[w.key].hush.test(verb) ? { vis: 'hidden' } : {}),
      cause: w.last != null ? w.last : w.cause, after: w.failed.length && !w.wentWell ? w.failed[w.failed.length - 1] : null, ...w.info, ...more });
    if (!w.at && w.spot && w.spot !== f.place) f.since = f.place; /* their people moved house between one step and the next: say so */
    w.spot = f.place; w.last = f.id; return f;
  }
  function begin(key, o) {
    const a = P(o.p), d = D[key]; if (!free(a) || !grown(a) || wanting(a) || (!o.root && (a.wanted || []).includes(key)) || (d.ready && !d.ready(a, P(o.about), c0))) return null;
    const w = { id: 'w' + (W.wantN = (W.wantN || 0) + 1), key, who: a.id, about: o.about, other: o.other || null, reason: o.reason, cause: o.cause, last: null, failed: [], since: now(),
      next: now() + (hasty(d, { info: o.info || {} }) ? 0 : 1 + Math.floor(wr() * 3)), info: o.info || {}, at: o.at || null, done: 0, risk: 0 };
    w.root = o.root || w.id; LIST.push(w); (a.wanted = a.wanted || []).push(key); w.spot = a.place; if (P(o.about)) w.lastTo = P(o.about).place; if (d.starts) d.starts(w, c0);
    const st = d.stake ? d.stake(a, P(o.about), c0, o.reason) : {}; w.tie = st.stake === 'tie'; w.stake = st.stake; w.stakeKids = st.kids || [];
    write(w, key + 'Wanted', { other: w.other || undefined, what: w.info.what, ...w.info, ...st }); if (w.info.part) w.done = w.info.part; return w;
  }
  const end = w => LIST.splice(LIST.indexOf(w), 1);  const hasty = (d, w) => (typeof d.quick === 'function' ? d.quick(w) : d.quick);

  /* one try, or giving up */
  function act(w) {
    const d = D[w.key], a = P(w.who), t = P(w.about);
    if (!a) return end(w); if (a.died) { end(w); const h = d.heir && d.heir(a, w, c0); if (!h || !begin(w.key, { ...h, cause: w.last, root: w.root })) if (!(W.facts[w.last] || {}).fatal) write(w,
      w.key + 'CutShort', /* unless the last step has said so */
      { size: 1 }); return; } if (!free(a) || (t && !t.died && (t.captive || t.away))) {
      if ((w.held = (w.held || 0) + 1) < 8) return (w.next = now() + 2); write(w, w.key + 'SetAside', { size: 1 }); return end(w); } w.held = 0; /* in a cell or over the sea too long */
    const over = d.over && d.over(a, t, w, c0); if (over) { write(w, w.key + (over === true ? 'Else' : over), { size: 2, lives: a.place, quiet: d.hushOver || undefined });return end(w); }
    const c = { ...c0, a, t, w, o: P(w.other), kids: t ? c0.small(a, t) : [], reason: w.reason };
    const kidIds = w.info.kids ? w.info.kids.filter(i => P(i) && !P(i).died && !grown(P(i))) : c.kids.map(k => k.id);
    const fate = d.fate && d.fate(c); if (fate) { const f = write(w, w.key + fate.id, fate.say); if (fate.fx) Object.assign(f, fate.fx(f) || {}); end(w); react(fate.follows
      ? fate.follows(f) : [], f, w); return; }
    const open = d.ways.filter(y => !w.failed.includes(y.id) && !(w.barred || []).includes(y.id)).map(y => ({ y, can: y.can(c), s: y.score(c) * (.75 + wr() * .5) })).sort((p, q) => q.s - p.s);
    const pick = open.find(z => z.can && z.s > 0), stop = d.giveUp(c) * (.75 + wr() * .5);
    if (!pick || stop > pick.s) { const f = write(w, w.key + 'GaveUp', { what: w.info.what, size: 2, kids: kidIds, tries: w.failed.length }); if (d.onGiveUp) d.onGiveUp(c, f); return end(w); }
    /* the way they would rather have taken, if they had had the means: the record of why this one and not that */
    const better = open.find(z => !z.can && z.y.lack && z.s > pick.s * .8 && !w.said), lack = better && !(w.stake === 'nowhere' && better.y.id === 'Kin') ? better.y.id
      : null; if (lack) { w.said = true; (w.barred = w.barred || []).push(lack); } /* having said so, they don't try it after all */
    const y = pick.y, plan = y.plan ? y.plan(c) : {}; if (!plan) { w.failed.push(y.id); return; }
    const ok = wr() < clampP(y.chance(c, plan));
    const f = write(w, w.key + y.id + (ok ? 'Ok' : 'No'), { what: w.info.what, lack, kids: kidIds, way: y.id, ok, ...(plan.say || {}), ...((ok ? y.onOk : y.onNo) ? (ok ? y.saysOk
      : y.saysNo) || {} : {}) });
    if (plan.say && plan.say.to) { f.moved = !!w.lastTo && w.lastTo !== plan.say.to; w.lastTo = plan.say.to; }
    const r = ok ? y.onOk && y.onOk(c, f, plan) : y.onNo && y.onNo(c, f, plan); if (r) Object.assign(f, r);
    if (!ok) { w.failed.push(y.id); w.wentWell = false; w.next = now() + (hasty(d, w) || y.now ? 0 : 2 + Math.floor(wr() * 5)); return hasty(d, w) ? act(w) : undefined;}
    if (d.more && d.more(c, f, plan)) { w.failed.push(y.id); w.next = now() + 2 + Math.floor(wr() * 4) + (d.wait ? d.wait(c) * 4 : 0); const at = d.next && d.next(c, now());
      if (at != null) w.next = at; w.wentWell = true; if (at != null) return act(w); return; } /* a step on the way, not the end of it */
    end(w); if (d.follows) react(d.follows(c, f, plan), f, w);
  }
  /* of those it touched, the one or two it weighs on most, and only if it weighs enough */
  function react(list, f, w) {
    const hot = (list || []).map(z => ({ ...z, heat: z.heat * (.8 + wr() * .4) })).filter(z => z.heat >= D.HEAT).sort((p, q) => q.heat - p.heat);
    for (const z of hot.slice(0, 2)) begin(z.key, { ...z, cause: f.id, root: w.root }); /* begin() lets nobody carry two wants */
  }

  /* something was foretold: wait for it, for as long as `until` */
  const OMENS = W.omens = W.omens || []; c0.foretold = (w, o) => OMENS.push({ w, ...o });
  function omens(f) { for (const z of OMENS.slice()) { const a = P(z.w.who);
    if (f ? z.verbs.includes(f.verb) && (f.place === z.w.at || (!f.place && f.fac && f.fac === (W.places[z.w.at] || {}).holder)) && f.id > z.w.last
      : W.year > z.until) { OMENS.splice(OMENS.indexOf(z), 1);
      if (f) write(z.w, z.w.key + 'Came', { came: f.id, how: z.how, years: f.y - z.said, late: !!a.died, lives: a.place }); else write(z.w, z.w.key + 'Never', { how: z.how, size: 2,
        late: !!a.died }); } } }

  HOOKS.economy.push(() => {
    const news = fresh(); news.forEach(omens); if (W.season === 1) omens(null);
    for (const f of news) for (const key of Object.keys(D)) { const from = D[key].from; if (!from) continue;
      for (const o of from(f, c0) || []) if (wr() < o.pull * K.lives) { begin(key, { ...o, cause: f.id }); break; } }
    const dead = i => { const p = P(i); return !!(p && p.died); };
    for (const w of LIST.slice()) if (now() >= w.next || dead(w.who) || dead(w.about)) act(w); /* a death is told in the year it happened */
    /* what sleeps until someone is old enough to ask */
    for (const z of SLEEP.slice()) { const k = P(z.who); if (!k || k.died) { SLEEP.splice(SLEEP.indexOf(z), 1); continue; }
      if (!grown(k) || W.season !== 2) continue; SLEEP.splice(SLEEP.indexOf(z), 1); if (wr() < z.pull * V(k, 'kin')) begin(z.key, { ...z, p: z.who }); }
  });
  c0.sleep = z => SLEEP.push(z);
  c0.wake = id => { for (const z of SLEEP.filter(z => z.who === id)) SLEEP.splice(SLEEP.indexOf(z), 1); }; /* nothing left to ask */
})();
