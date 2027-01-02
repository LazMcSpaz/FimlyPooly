/* goals_made.js: magical things and places in the history (stage 4, magic). made.js puts them together; people get them made through a want (wants_made.js).
   The one question the rest of the engine asks is EXT.madeStops(kind, { place, victim, actor, fac }): does anything here stop this? It gives back the thing that did, or null,
   and writes down that it did, so the record always says why a raid failed or somebody lived. What each one can do is data: made_acts.js.
   Reads facts, people, towns, W.objects. Writes W.made, objects of kind 'made', facts getMade... (all part of the want they came from), deaths and grudges that are its price.
   Its own dice. Runs after: goals_wants.js, goals_magic.js, goals_faith.js (who holds an object). */
(() => {
  const { make } = require('./made.js'), A = require('./made_acts.js'), mr = HELP.dice(10223, 11), seen = {}, MADE = W.made = [];
  const keeper = o => { const x = o.object != null ? P(W.objects[o.object].holder) : P(o.keeper); return x && !x.died ? x : null; };
  const where = o => (o.isPlace ? o.place : o.object != null && W.objects[o.object].lostIn ? null : (keeper(o) || {}).place || (W.objects[o.object] || {}).place);
  const near = (p, q) => !!(p && q && (p.id === q.id || p.spouse === q.id || HELP.kin(p, q)));
  /* a step in the life of the thing, told as part of the story of whoever wanted it */
     const tell = (o, verb, more) => { const k = keeper(o), at = where(o) || o.place, moved = at !== (o.lastAt || o.place); o.lastAt = at;
    const f = fact({ verb, moved: moved || undefined, place: at,size: 3, life: 'getMade', want: o.want, wantOf: o.root, because: o.fact, cause: o.last,
    thing: o.name,
    form: o.form, isPlace: o.isPlace, quality: o.quality, strength: o.size, actor: k ? k.id : o.who, ...more }); o.last = f.id; return f; };

  EXT.addMade = s => {
    const m = make(s, mr, seen); if (!m) return null;
    const o = { id: MADE.length, ...m, y: W.year, place: s.place, who: s.whoId, keeper: s.whoId, kind: A.KIND[s.verb], foeFac: s.foeFac || null, foeId: s.foeId || null, deadId: s.deadId || null,
      facNow: P(s.whoId).faction, inside: s.essence ? s.essence.id : null,heard: new Set(), uses: 0 };
    const p = P(s.whoId); MADE.push(o);
    if (!o.isPlace) { o.object = W.objects.length; W.objects.push({ id: o.object, name: o.name, kind: 'made', made: o.id, people: p.people, origin: p.faction, holder: p.id,
      holderFac: p.faction, place: s.place,
      hidden: false, real: true, aboutPlace: null }); }
    if (o.cost === 'childless' && o.heavy) p.noMore = true;
    return o; };

  /* how well it works just now, for this person, with whoever is inside it */
  function mood(o, victim, hurt) { if (!o.essence) return 1; const e = P(o.inside), k = keeper(o), f = A.MOOD[o.essence.manner][o.essence.high ? 'hi' : 'lo'];
    return f({ kin: near(e, victim || k), same: !!(k && e && k.people === e.people), hurt, year: W.year }); }
  function guards(o, kind, x) {
    const t = (A.STOPS[o.quality] || {})[kind]; if (!t || !(o.kind === kind || (A.ALSO[o.kind] || []).includes(kind))) return 0;
    const pl = where(o), k = keeper(o); if (!pl || (!k && !o.isPlace)) return 0;
    const wide = o.size >= A.WIDE[o.quality] || (o.isPlace && o.quality !== 'hides'), townly = ['raid', 'siege', 'flood'].includes(kind);
    if (o.quality === 'strikes' && kind === 'kill' ? !(k && x.victim && k.id === x.victim.id) : !(wide && pl === x.place) && (townly || !near(k, x.victim))) return 0;
    /* a ward made against one enemy knows only that one, until it is strong enough to know them all */
    if (o.quality === 'turnsAway' && o.size < 5 && (o.foeFac || o.foeId) && ![x.fac, x.actor].some(z => z && (z === o.foeFac || z === o.foeId))) return 0;
    return t[o.size - 1] * mood(o, x.victim, o.quality === 'strikes') * (o.wrong ? .6 : 1); }

  EXT.madeStops = (kind, x) => { const g = EXT.markStops(kind, x); if (g) return g;
    for (const o of MADE) { if (o.y === W.year || o.gone) continue; const c = guards(o, kind, x); if (!c || mr() >= c) continue;
      o.uses++; const again = o.toldY && W.year - o.toldY < 6, k = keeper(o); /* it goes on working; the record doesn't repeat itself */
      const f = again ? null : tell(o, 'getMadeWorked', { trouble: kind, target: x.victim ? x.victim.id : undefined, foe: x.fac || (P(x.actor) || {}).name || x.beast || null,
        sick: x.sick, quiet: o.uses > 3 || undefined }); if (f) o.toldY = W.year;
      spread(o); const d = A.DUE[o.cost]; if (d && d.use && mr() < d.use[o.heavy]) price(o, k, x.victim);
      return o; }
    return null; };
  /* word gets about: first its own town's house, then the neighbours */
  function spread(o) { const pl = W.places[where(o)]; if (!pl) return; if (pl.holder) o.heard.add(pl.holder);
    for (const q of Object.values(W.places)) if (q.holder && !o.heard.has(q.holder) && EXT.placeDist(pl.name, q.name) <= 1 && mr() < .35) o.heard.add(q.holder); }

  /* ---- the price falls due ---- */
  const folkAt = pl => alive().filter(p => p.place === pl && !p.captive && age(p) > 5);
  const dies = (o, v, how) => { if (!v || v.died) return; v.diedOf = 'the price of ' + o.name; o.dead = (o.dead || 0) + 1; tell(o, 'getMadePaid', { target: v.id, price: o.cost, how,
    again: o.dead > 1 || undefined, quiet: o.dead > 2 || undefined }); kill(v, null);
    /* three dead, and somebody in the family has had enough of it */
    if (o.dead < 3 || o.gone) return; const k = keeper(o), q = (k ? kin(k) : []).find(x => !x.died && x.place === where(o) && age(x) > 14) || k; if (!q) return;
    tell(o, 'getMadeBroken', { actor: q.id, target: k && k.id !== q.id ? k.id : undefined }); o.gone = W.year; if (o.object != null) { W.objects[o.object].lost = true;
      W.objects[o.object].real = false; } };
  function price(o, k, saved) {
    if (!k) return;
    if (o.cost === 'blows') return dies(o, kin(k).filter(q => !q.died && q.id !== (saved || {}).id).sort(() => mr() - .5)[0], 'kin');
    if (o.cost === 'passes') return dies(o, o.heavy === 2 ? folkAt(k.place).filter(q => !near(k, q)).sort(() => mr() - .5)[0] : kin(k).filter(q => !q.died && q.id !== (saved || {}).id)[0],
      o.heavy === 2
      ? 'stranger' : 'kin');
    if (o.cost === 'years' || o.cost === 'hunger') { dies(o, k, o.cost); return; }
    if (o.cost === 'noOther') { const v = folkAt(k.place).filter(q => q.id !== k.id).sort(() => mr() - .5)[0]; if (!v) return; /* it has to be used once in a while, on somebody */
      const f = tell(o, 'getMadePaid', { target: v.id, price: 'noOther', how: 'struck', quiet: (o.struck = (o.struck || 0) + 1) > 2 || undefined }); v.diedOf = 'a wound from ' + o.name; kill(v,
        k.id); for (const q of kin(v)) { L(q.id,
        k.id).griev = Math.min(10,
        L(q.id, k.id).griev + 6); (q.grudgeFact = q.grudgeFact || {})[k.id] = f.id; } return; }
    if (o.cost === 'temper') { const q = HELP.married(k) ? HELP.spouseOf(k) : kin(k).find(z => !z.died && z.place === k.place); if (!q) return; const f = tell(o, 'getMadePaid',
      { target: q.id,
      price: 'temper', how: 'quarrel', quiet: (o.quarrels = (o.quarrels || 0) + 1) > 2 || undefined }); L(q.id, k.id).griev = Math.min(10, L(q.id, k.id).griev + 4); (q.grudgeFact = q.grudgeFact ||
        {})[k.id] = f.id; return; }
    const pl = W.places[where(o)], out = pl && Object.values(W.places).filter(q => q.holder && q.name !== pl.name && !q.swallowed && EXT.placeDist(pl.name,
      q.name) <= 1).sort(() => mr() - .5)[0]; if (!out) return;
    (W.madeBlight = W.madeBlight || {})[out.name] = W.year + 1; const other = out.holder !== pl.holder ? out.holder : null;
    o.bled = (o.bled || 0) + 1;
    if (o.bled > 2) { const z = folkAt(out.name).filter(q => age(q) > 20).sort((x, y) => y.vals.honour - x.vals.honour)[0]; /* the third time, somebody from there comes and sees to it */
      if (z) { tell(o, 'getMadeBroken', { actor: z.id, from: out.name }); if (k) L(k.id, z.id).griev += 3; return lose(o); } }
    const f = tell(o, 'getMadePaid', { price: o.cost, how: 'fields', to: out.name,tfac: pl.holder, harmFaction: other
      || undefined }); if (other) { o.heard.add(other); addWrongDirect(other, pl.holder, 'harm', 3,
      f.id); } }

  /* ---- the harvest asks here too (sim.js) ---- */
  EXT.madeHarvest = (pl, v) => { v = EXT.blightAt(pl, v); if ((W.madeBlight || {})[pl.name] === W.year) v = Math.min(v, .6);
    for (const o of MADE) if (o.quality === 'feeds' && !o.gone && where(o) === pl.name && o.size >= 4) { const floor = A.FEEDS[o.size - 1] * Math.min(1, mood(o));
      if (v >= floor) continue; v = floor; if (v < 1 && v > .8 && o.toldY && W.year - o.toldY < 8) continue; o.uses++; o.toldY = W.year; tell(o, 'getMadeWorked', { trouble: 'hunger',
        quiet: o.uses > 2 || undefined }); spread(o); }
    return v; };
  const births = EXT.birthMult; EXT.birthMult = p => (p.noMore || (P(p.spouse) || {}).noMore ? 0 : births ? births(p) : 1);  const lose = o => { o.gone = W.year; if (o.object != null) {
    W.objects[o.object].lost = true; W.objects[o.object].real = false; } };
  /* the one it was hard on, or the thing. Whoever cares most for their own gives it up; the more it does, the harder that is */
  function choose(o, k, q) { if (!q || q.died || q.place !== k.place) return; const keep = mr() > .55 * k.vals.kin - .07 * o.size + (near(k, q) ? .08 : -.2), t = keep && mr() < .45 &&
    age(q) >= PEOPLES[q.people].adult
      && !(W.factions[q.faction] && HELP.leaderOf(W.factions[q.faction]) === q) ? HELP.liveTowns().find(x => x.name !== k.place && EXT.placeDist(x.name, k.place) <= 2) : null;
    tell(o, 'getMadeChose', { target: q.id, kept: keep || undefined, was: q.id === o.dear || undefined, kin: near(k, q) || undefined,to: t ? t.name : undefined, kind: o.kind });
      if (!keep) return lose(o);
    if (t) { endOffices(q); q.place = t.name; q.faction = t.holder; q.movedY = W.year; ALIVE = null; } L(q.id, k.id).griev = Math.min(10, L(q.id, k.id).griev + (t ? 4 : 1)); }

  /* ---- each year ---- */
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const o of MADE) { if (o.gone || o.y === W.year) continue; const pl = W.places[where(o)];
      if (!pl || pl.swallowed) { o.gone = o.lostY = W.year; continue; }
      if (o.isPlace && !keeper(o)) { const old = P(o.keeper), h = (old ? kin(old) : []).find(q => !q.died && q.place === o.place && age(q) > 14)
        || folkAt(o.place).filter(q => age(q) > 14)[0]; /* somebody has to tend it */
        if (h) o.keeper = h.id; else continue; }
      const k = keeper(o); if (!k) continue;
      if (!o.lived && k.id === o.who && W.year - o.y >= 1 + (o.id % 2)) { o.lived = true; /* how it was to live with, and who it was hard on */
        const us = kin(k).filter(q => !q.died && q.place === k.place && age(q) > 12), q = (/^(barren|dry|fortune)$/.test(o.cost) ? folkAt(k.place).filter(x => !near(k, x) && x.id !== o.madeBy &&
          age(x) > 16 &&
          !(x.offices || []).length)[0] : us.find(x => x.id === o.dear)) || us[Math.floor(mr() * us.length)] ||
          folkAt(k.place).filter(x => x.id !== k.id && age(x) > 12)[0];
        if (q) { const f = tell(o, 'getMadeLife', { target: q.id, price: o.cost, kind: o.kind }); L(q.id, k.id).griev = Math.min(10, L(q.id, k.id).griev + 2); (q.grudgeFact = q.grudgeFact || {
          })[k.id] = f.id;          q.coin *= .85; o.hardOn = q.id; o.chooseY = W.year + 1 + Math.floor(mr() * 2); } }
      if (o.chooseY && W.year >= o.chooseY && k.id === o.who) { o.chooseY = null; choose(o, k, P(o.hardOn)); if (o.gone) continue; }
      if (o.quality === 'luck') k.coin += DAY * A.LUCK[o.size - 1] * Math.min(1.2, mood(o));
      const t = A.TRUTH[o.quality], know = t || (o.quality === 'remembers' && o.size >= 4);
      if (know) { const f = W.facts.find(g => /^(killHidden|theft)$/.test(g.verb) && !g.revealed && P(g.actor) && !P(g.actor).died && g.actor !== k.id && (t ? g.place === pl.name
        && P(g.actor).place === pl.name
        && (g.y >= o.y || g.id === o.about) : g.target === o.deadId)); /* the dead can say who killed them */
        if (f && mr() < (t ? t[o.size - 1] * mood(o) : .5)) { tell(o, 'getMadeTruth', { target: f.actor, other: f.target, deed: f.verb }); reveal(f, k); spread(o); } }
      const d = A.DUE[o.cost]; if (d && d.yearly && mr() < d.yearly[o.heavy]) price(o, k); }
  });

  /* ---- something powerful, once heard of, is wanted by those with the means to take it ---- */
  const PULL = { coveted: .05, 'fought over': .12 };
  HOOKS.cands.push((f, cands) => { for (const o of MADE) { const p = PULL[o.tier]; if (!p || o.gone || o.object == null || !o.heard.has(f.name)) continue; const x = W.objects[o.object];
    if (x.holderFac === f.name || x.lostIn || f.goals.some(g => g.type === 'getObject' && g.target === x.id) || W.year - ((x.lastMove || {}).y || o.y) < 6) continue;
    if (mr() < p) cands.push({ type: 'getObject', target: x.id, cause: 'word of ' + o.name + ', held by ' + x.holderFac }); } });
  /* each time it changes hands by force or for coin, that is part of its story */
  const fresh = HELP.cursor();
  HOOKS.economy.push(() => { for (const f of fresh()) { if (!/^(objectStolen|objectTaken|objectSold)$/.test(f.verb)) continue; const o = MADE.find(m => m.name === f.what && !m.gone); if (!o
    || f.want) continue;
    /* only while it is still part of the same story: with the one who wanted it, or not long after */
    const was = o.facNow, now = f.verb === 'objectSold' ? f.tfac || f.fac : f.fac; o.facNow = now; if (W.year - W.facts[o.last].y > 30 || (was && f.tfac && ![f.fac, f.tfac].includes(was))) continue;
    f.want = o.want;f.wantOf = o.root; f.life = 'getMade'; f.because = o.fact; f.cause = f.cause != null ? f.cause : o.last; o.last = f.id; } });
})();
