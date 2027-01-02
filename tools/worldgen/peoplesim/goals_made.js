/* goals_made.js: magical things and places in the history (stage 4, magic). made.js puts them together; people get them made through a want (wants_made.js).
   The one question the rest of the engine asks is EXT.madeStops(kind, { place, victim, actor, fac }): does anything here stop this? It gives back the thing that did, or null,
   and writes down that it did, so the record always says why a raid failed or somebody lived. What each one can do is data: made_acts.js.
   Reads facts, people, towns, W.objects. Writes W.made, objects of kind 'made', facts getMade... (all part of the want they came from), deaths and grudges that are its price.
   One list for all of them: what people had made, the relics of the great deeds (goals_relics.js) and what is left from before the record (goals_made_old.js). A place is also one of its
   town's landmarks (goals_landmarks.js). What they do besides stopping trouble, and what whoever is inside wants, is in goals_made_use.js, which gets what it needs through EXT.madeKit.
   Its own dice. Runs after: goals_wants.js, goals_magic.js, goals_faith.js (who holds an object), goals_landmarks.js. */
(() => {
  const { make } = require('./made.js'), A = require('./made_acts.js'), D = require('./made_data.js'), cap1 = s => s[0].toUpperCase() + s.slice(1), mr = HELP.dice(10223, 11), seen = {},
    MADE = W.made = [];
  const keeper = o => { const x = o.object != null ? P(W.objects[o.object].holder) : P(o.keeper); return x && !x.died ? x : null; };
  const where = o => (o.isPlace ? o.place : o.object != null && W.objects[o.object].lostIn ? null : (keeper(o) || {}).place || (W.objects[o.object] || {}).place);
  const near = (p, q) => !!(p && q && (p.id === q.id || p.spouse === q.id || HELP.kin(p, q)));
  /* a step in the life of the thing, told as part of the story of whoever wanted it */
  /* how it came to whoever has it now, if the story last had it with somebody else: from the record of the object and of the two people */
  const cameBy = (o, k) => { const q = P(o.seenWith), m = o.object != null && W.objects[o.object].lastMove, lastY = W.facts[o.last] ? W.facts[o.last].y : o.y; if (!k || !q || q.id === k.id) return {};
    if (m && m.y >= lastY && /stolen|force|taken|sold|bought|ruling|gift|given/.test(m.how)) return { had: q.id, handed: /ruling/.test(m.how) ? 'ruling' : /sold|bought/.test(m.how) ?
      'sold' : /stolen|force|taken/.test(m.how) ?
      'stolen' : 'given' };
    return { had: q.id, gone1: q.died ? true : undefined, handed: near(q, k) ? 'family' : q.died ? (q.faction === k.faction ? 'house' : 'heirless') : q.faction === k.faction ? 'house' : 'left' }; };
  const tell = (o, verb, more) => { if (o.want == null) known(o); const k = keeper(o), by = more && more.quiet ? {} : cameBy(o, k), at = where(o) || o.place, moved = at !== (o.lastAt ||
    o.place) || (o.lastFac && k &&
    k.faction !== o.lastFac); o.lastAt = at; if (k) { if (!(more && more.quiet)) o.seenWith = k.id; o.lastFac = k.faction; } /* where the story last had it, and with whom */
    const f = fact({ verb, moved: moved || undefined, ...by, place: at,size: 3, life: 'getMade', want: o.want, wantOf: o.root, because: o.fact, cause: o.last,
    thing: o.name,
    form: o.form, isPlace: o.isPlace, quality: o.quality, strength: o.size, actor: k ? k.id : o.who, ...more }); o.last = f.id; return f; };
  /* nobody in the record wanted it: its story starts with what people already knew about it, the first time it matters */
  function known(o) { o.want = o.root = 'm' + o.id; const k = keeper(o), e = o.essence;
    const f = fact({ verb: 'getMadeKnown', place: o.old ? o.place : where(o) || o.place, size: 2, life: 'getMade', want: o.want, wantOf: o.root, because: o.from, cause: o.from, ok: true,
      thing: o.name, form: o.form,
      isPlace: o.isPlace, quality: o.quality, strength: o.size, actor: o.old ? undefined : k ? k.id : undefined, does: o.says.does, costs: o.says.cost, old: o.old || undefined, soulName: e ?
        e.name : undefined, soulTie: e && e.willing ? e.tie : undefined,
      manner: e ? e.manner : undefined, high: e ? e.high : undefined, relic: o.relic || undefined }); o.fact = o.last = f.id; }

  EXT.addMade = s => {
    const m = make(s, mr, seen); if (!m) return null;
    const p = P(s.whoId), o = { id: MADE.length, ...m, y: W.year, place: s.place, who: s.whoId, keeper: s.whoId, kind: A.KIND[s.verb] || 'any', foeFac: s.foeFac || null, foeId: s.foeId || null,
      deadId: s.deadId || null, facNow: p.faction, inside: s.essence ? s.essence.id || null : null, grand: !!s.grand, heard: new Set(s.grand ? [p.faction] : []), uses: 0 };
    o.lived = mr() < (o.grand ? .6 : .45) || (o.cost === 'blows' && o.heavy === 2); /* that price falls only when it turns something aside */ /* what was made for a whole town is less often a
       matter for the kitchen table; and not every one is hard on somebody */
    if (MADE.some(m => m.name === o.name)) o.name = `the ${p.name} ${o.form.replace(/(^| )\w/g, c => c.toUpperCase())}`; /* two of a kind in one town: this one goes by whose it was */
    MADE.push(o);
    if (!o.isPlace) { o.object = W.objects.length; W.objects.push({ id: o.object, name: o.name, kind: 'made', made: o.id, people: p.people, origin: p.faction, holder: p.id,
      holderFac: p.faction, place: s.place,
      hidden: false, real: true, aboutPlace: null }); }
    else EXT.addLandmark({ kind: o.form, made: o.id, place: o.place, name: o.name, text: o.says.does, by: s.maker.name, how: s.how || 'made by magic, for ' + full(p) });
    if (o.cost === 'childless' && o.heavy) p.noMore = true;
    return o; };
  /* an object the world already has (a relic of the great deeds), put on the same list */
  EXT.adoptMade = (obj, power, from) => { const R = A.RELIC[power], form = obj.name.replace(/ of .*$/, '').split(' ').pop().toLowerCase(), Q = D.QUALITIES[R.quality], heavy = R.heavy || 0;
    const does = { ward: `The walls it is kept behind are said to hold.`, beastbane: `Beasts shun the land where it is kept.` }[power] || `Whoever holds it ${Q.does[3]({ place: obj.place })}.`;
    const k = P(obj.holder), o = { id: MADE.length, relic: true, form, isPlace: false, quality: R.quality, kind: R.kind || null, size: 4, soft: power === 'ward' ? .5 : 1, cost: R.cost, heavy,
      worth: 14,
      tier: 'fought over', name: obj.name, essence: null, says: { does, cost: cap1(D.COSTS.find(c => c.id === R.cost).t[heavy]) + '.', wrong: '', who: '', worth: '' }, y: W.year, place: obj.place,
      who: obj.holder, keeper: obj.holder, foeFac: null, foeId: null, deadId: null, facNow: k ? k.faction : obj.holderFac, inside: null, heard: new Set(EXT.facs().map(f => f.name)), uses: 0,
      lived: true, from: from.id, object: obj.id };
    MADE.push(o); obj.made2 = o.id; return o; };
  /* something from before the record: m is what made.js put together, with { old: { y, why }, by } */
  EXT.oldMade = (m, place, fac) => { const l = HELP.leaderOf(fac), o = { id: MADE.length, ...m, y: m.old.y, place, who: l.id, keeper: l.id, kind: A.KIND[m.verb], foeFac: null, foeId: null,
      deadId: null, facNow: fac.name, inside: null, heard: new Set(), uses: 0, lived: true };
    for (const q of HELP.liveTowns()) if (EXT.placeDist(place, q.name) <= 2) o.heard.add(q.holder); MADE.push(o);
    if (!o.isPlace) { o.object = W.objects.length; W.objects.push({ id: o.object, name: o.name, kind: 'made', made: o.id, people: fac.people, origin: fac.name, holder: l.id, holderFac: fac.name,
      place, hidden: false, real: true, aboutPlace: null }); }
    else EXT.addLandmark({ kind: o.form, made: o.id, place, name: o.name, text: o.says.does, by: o.by || null, built: o.old.y, how: 'made ' + o.old.why });
    return o; };

  /* how well it works just now, for this person, with whoever is inside it */
  function mood(o, victim, hurt) { if (!o.essence) return 1; const e = P(o.inside) || o.essence, k = keeper(o), f = A.MOOD[o.essence.manner][o.essence.high ? 'hi' : 'lo'];
    return (o.content ? 1.3 : 1) * f({ kin: !!e.id && near(e, victim || k), same: !!(k && e && k.people === e.people), hurt, year: W.year }); }
  function guards(o, kind, x) {
    const t = (A.STOPS[o.quality] || {})[kind]; if (!t || !(o.kind === kind || o.kind === 'any' || (A.ALSO[o.kind] || []).includes(kind))) return 0;
    const pl = where(o), k = keeper(o); if (!pl || (!k && !o.isPlace)) return 0;
    const wide = o.size >= A.WIDE[o.quality] || (o.isPlace && o.quality !== 'hides'), townly = ['raid', 'siege', 'flood'].includes(kind);
    if (o.quality === 'strikes' && kind === 'kill' ? !(k && x.victim && k.id === x.victim.id) : !(wide && pl === x.place) && (townly || !(near(k, x.victim) || (o.let || []).some(i => near(P(i),
      x.victim))))) return 0;
    /* a ward made against one enemy knows only that one, until it is strong enough to know them all */
    if (o.quality === 'turnsAway' && o.size < 5 && (o.foeFac || o.foeId) && ![x.fac, x.actor].some(z => z && (z === o.foeFac || z === o.foeId))) return 0;
    return t[o.size - 1] * mood(o, x.victim, o.quality === 'strikes') * (o.wrong ? .6 : 1) * (o.soft || 1); }

  EXT.madeStops = (kind, x) => { const g = EXT.markStops(kind, x); if (g) return g;
    for (const o of MADE) { if (o.y === W.year || o.gone) continue; const c = guards(o, kind, x); if (!c || mr() >= c) continue;
      o.uses++; const again = o.toldY && W.year - o.toldY < 6, k = keeper(o); /* it goes on working; the record doesn't repeat itself */
      const f = again ? null : tell(o, 'getMadeWorked', { trouble: kind, target: x.victim ? x.victim.id : undefined, foe: kind === 'kill' && x.victim && x.fac === x.victim.faction ?
        null : x.fac || (P(x.actor) || {}).name || x.beast || null,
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
    again: o.dead > 1 || undefined, quiet: o.dead > 3 || undefined }); kill(v, null);
    /* three dead, and somebody in the family has had enough of it */
    if (o.dead < 3 || o.gone) return; const k = keeper(o), q = (k ? kin(k) : []).find(x => !x.died && x.place === where(o) && age(x) > 14) || (k && !k.died ? k : null) ||
      folkAt(where(o)).filter(x => age(x) > 14)[0]; if (!q) return;
    tell(o, 'getMadeBroken', { actor: q.id, target: k && k.id !== q.id ? k.id : undefined }); lose(o); };
  function price(o, k, saved) {
    if (!k) return;
    if (o.cost === 'blows' && o.heavy === 1) { const q = kin(k).filter(q => !q.died && q.place === k.place && q.id !== (saved || {}).id && age(q) > 10).sort(() => mr() - .5)[0]; if (!q) return;
      const f = tell(o, 'getMadePaid', { target: q.id, price: 'blows', how: 'hurt' }); EXT.mark(q.id, 'unlucky', { cause: f.id, until: W.year + 6 }); return; } /* it lands on them, and they live */
    if (o.cost === 'blows') return dies(o, kin(k).filter(q => !q.died && q.id !== (saved || {}).id).sort(() => mr() - .5)[0], 'kin');
    if (o.cost === 'passes') return dies(o, o.heavy === 2 ? folkAt(k.place).filter(q => !near(k, q)).sort(() => mr() - .5)[0] : kin(k).filter(q => !q.died && q.id !== (saved || {}).id)[0],
      o.heavy === 2
      ? 'stranger' : 'kin');
    if (o.cost === 'years' || o.cost === 'hunger') { dies(o, k, o.cost); return; }
    if (o.cost === 'badEnd') { const seal = mr() < .5; dies(o, k, 'badEnd'); if (!seal || o.object == null || o.gone) return; const x = W.objects[o.object]; /* and nobody wants to be next */
      tell(o, 'getMadeSealed', { actor: undefined, fac: x.holderFac }); x.sealed = x.hidden = true; x.hiddenBy = 'sealed away after a bad end'; x.hiddenY = W.year; o.sealed = W.year;
      for (const a of [...Object.values(W.factions), ...alive()]) if (a.goals) a.goals = a.goals.filter(g => !(g.type === 'getObject' && g.target === x.id)); return; } /* nobody goes on looking
         for it */
    if (o.cost === 'lostWay') { const v = folkAt(where(o)).filter(q => q.id !== k.id && !(q.offices || []).length).sort(() => mr() - .5)[0]; if (v) dies(o, v, 'lost'); return; }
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
    if (o.bled > 2) { const z = folkAt(out.name).filter(q => age(q) > 20 && q.faction !== pl.holder).sort((x, y) => y.vals.honour - x.vals.honour)[0]; /* the third time, somebody from there comes
       and sees to it */
      if (z) { const shown = k && mr() < .55 * k.vals.mercy; tell(o, 'getMadeBroken', { actor: z.id, target: k ? k.id : undefined, from: out.name, guilt: shown || undefined });
        if (k && !shown) L(k.id, z.id).griev += 3; return lose(o); } }
    const f = tell(o, 'getMadePaid', { price: o.cost, how: 'fields', to: out.name, quiet: o.bled > 2 || undefined, tfac: pl.holder, harmFaction: other
      || undefined }); if (other) { o.heard.add(other); addWrongDirect(other, pl.holder, 'harm', 3,
      f.id); } }

  /* ---- the harvest asks here too (sim.js) ---- */
  EXT.madeHarvest = (pl, v) => { v = EXT.blightAt(pl, v); if ((W.madeBlight || {})[pl.name] === W.year) v = Math.min(v, .6);
    for (const o of MADE) if (o.quality === 'feeds' && !o.gone && keeper(o) && where(o) === pl.name && o.size >= 4) { const floor = A.FEEDS[o.size - 1] * Math.min(1, mood(o));
      if (v >= floor) continue; const bad = v < .85; v = floor; if (!bad) continue; const lately = o.toldY && W.year - o.toldY < 8; o.uses++; o.toldY = W.year; tell(o, 'getMadeWorked',
        { trouble: 'hunger',
        quiet: o.uses > 3 || lately || undefined }); spread(o);
      if (/^(barren|dry)$/.test(o.cost) && o.heavy === 2) price(o, keeper(o)); } /* what it gives this town it takes from another, the same year */
    return v; };
  const births = EXT.birthMult; EXT.birthMult = p => (p.noMore || (P(p.spouse) || {}).noMore ? 0 : births ? births(p) : 1);
  function lose(o, how) { o.gone = W.year; if (o.object != null) { W.objects[o.object].lost = true; W.objects[o.object].real = false; }
    else EXT.ruinMade(o.id, how || 'pulled down'); }
  /* when whoever kept it dies, it goes to somebody in the family, and they decide */
  function heirs(o, k) { const was = P(o.kept); if (o.kept !== k.id) { o.since = W.year; (o.keepers = o.keepers || []).push([k.id, W.year]); } o.kept = k.id; if (age(k) < 10 || !was ||
    was.id === k.id ||
    !was.died || was.died < W.year - 2 || o.relic || o.left || o.want == null || o.seenWith !== was.id ||
    !near(was, k)
      || W.year - W.facts[o.last].y > 25) return false;
    o.left = W.year; const broke = mr() < .2 + .15 * o.heavy - .04 * o.size; tell(o, 'getMadeLeft', { other: was.id, broke: broke || undefined, fell: was.diedOf === 'the price of ' + o.name ||
      undefined, young: (was.children.includes(k.id) && o.y - k.born < 10 && W.year - o.y > 10) || undefined }); if (broke) lose(o); return broke; }
  /* the one it was hard on, or the thing. Whoever cares most for their own gives it up; the more it does, the harder that is */
  function choose(o, k, q) { if (!q || q.died || q.place !== k.place) return; const keep = mr() > .55 * k.vals.kin - .07 * o.size + (near(k, q) ? .08 : -.2), t = keep && mr() < .45 &&
    age(q) >= PEOPLES[q.people].adult
      && !(W.factions[q.faction] && HELP.leaderOf(W.factions[q.faction]) === q) ? HELP.liveTowns().find(x => x.name !== k.place && EXT.placeDist(x.name, k.place) <= 2) : null;
    tell(o, 'getMadeChose', { target: q.id, kept: keep || undefined, was: q.id === o.dear || undefined, kin: near(k, q) || undefined, price: o.cost, to: t ? t.name : undefined, kind: o.kind });
      if (!keep) return lose(o);
    if (keep && !t && mr() < .6) o.sickOf = { id: q.id, y: W.year + 1 + Math.floor(mr() * 3) }; /* asked once, and told no: some of them see to it themselves */
    if (t) { endOffices(q); q.place = t.name; q.faction = t.holder; q.movedY = W.year; ALIVE = null; } L(q.id, k.id).griev = Math.min(10, L(q.id, k.id).griev + (t ? 4 : 1)); }

  EXT.madeKit = { keeper, where, near, mood, tell, lose, spread, folkAt, dr: mr };
  EXT.unmake = (id, how) => { const o = MADE[id]; if (o && !o.gone) { o.gone = W.year; o.ruined = how; } }; /* its landmark was ruined */

  /* ---- each year ---- */
  HOOKS.economy.push(() => {
    if (W.season !== 1) return;
    for (const o of MADE) { if (o.gone || o.y === W.year) continue; const pl = W.places[where(o)];
      if (o.sealed) continue; if (!pl || pl.swallowed) { if (o.isPlace || !o.relic) { o.gone = o.lostY = W.year; } continue; } /* a relic lost with a town may be found again */
      if (o.isPlace && !keeper(o)) { const old = P(o.keeper), h = (old ? kin(old) : []).find(q => !q.died && q.place === o.place && age(q) > 14)
        || folkAt(o.place).filter(q => age(q) > 14)[0]; /* somebody has to tend it */
        if (h) o.keeper = h.id; else continue; }
      const k = keeper(o); if (!k) continue; if (heirs(o, k)) continue;
      if (!o.lived && k.id === o.who && W.year - o.y >= 1 + (o.id % 2)) { o.lived = true; /* how it was to live with, and who it was hard on */
        const all = kin(k).filter(q => !q.died && q.name.split(' of ')[0] !== k.name.split(' of ')[0] && /* two of one name in a story can't be told apart */
           q.place === k.place && age(q) > 12), close = all.filter(q => q.id === k.spouse || k.parents.includes(q.id) || k.children.includes(q.id) ||
          q.parents.some(i => k.parents.includes(i))), us = close.length ? close : all, q = (/^(barren|dry|fortune)$/.test(o.cost) ? folkAt(k.place).filter(x => !near(k, x) && x.id !== o.madeBy &&
          age(x) > 16 &&
          !(x.offices || []).length)[0] : us.find(x => x.id === o.dear)) || us[Math.floor(mr() * us.length)] ||
          folkAt(k.place).filter(x => x.id !== k.id && age(x) > 12)[0];
        if (q) { const f = tell(o, 'getMadeLife', { target: q.id, price: o.cost, heavy: o.heavy, kind: o.kind, nextDoor: !near(k, q) || undefined, child: k.children.includes(q.id) || undefined,
          wed: k.spouse === q.id || undefined }); L(q.id,
          k.id).griev = Math.min(10, L(q.id, k.id).griev + 2);
          (q.grudgeFact = q.grudgeFact || {
          })[k.id] = f.id;          q.coin *= .85; o.hardOn = q.id; o.chooseY = W.year + 1 + Math.floor(mr() * 2); } }
      if (o.sickOf && W.year >= o.sickOf.y) { const q = P(o.sickOf.id); o.sickOf = null; if (q && !q.died && q.place === k.place && k.id === o.who) { tell(o, 'getMadeBroken', { actor: q.id,
        target: k.id, own: true,
        kin: near(k, q) || undefined }); L(k.id, q.id).griev = Math.min(10, L(k.id, q.id).griev + 3); lose(o); continue; } }
      if (o.chooseY && W.year >= o.chooseY && k.id === o.who) { o.chooseY = null; choose(o, k, P(o.hardOn)); if (o.gone) continue; }
      if (o.quality === 'luck') k.coin += DAY * A.LUCK[o.size - 1] * Math.min(1.2, mood(o));
      EXT.useMade(o, k, pl); if (o.gone) continue;
      const t = A.TRUTH[o.quality], know = t || (o.quality === 'remembers' && o.size >= 4);
      if (know) { const f = W.facts.find(g => /^(killHidden|theft)$/.test(g.verb) && !g.revealed && P(g.actor) && !P(g.actor).died && g.actor !== k.id && (t ? g.place === pl.name
        && P(g.actor).place === pl.name
        && (g.y >= o.y || g.id === o.about) : g.target === o.deadId)); /* the dead can say who killed them */
        if (f && mr() < (t ? t[o.size - 1] * mood(o) : .5)) { tell(o, 'getMadeTruth', { target: f.actor, other: f.target, deed: f.verb }); reveal(f, k); spread(o); } }
      const d = A.DUE[o.cost], law = o.heavy === 2 && (o.cost === 'hunger' ? W.year - o.since >= 3 + (k.id.length + o.id) % 3 : /^(barren|dry)$/.test(o.cost) && o.quality === 'feeds' ? false : null);
      if (law != null ? law : d && d.yearly && mr() < d.yearly[o.heavy]) price(o, k); } /* a price that is said to be certain is certain */
  });

  /* ---- something powerful, once heard of, is wanted by those with the means to take it ---- */
  const PULL = { prized: .012, coveted: .05, 'fought over': .1 };
  HOOKS.cands.push((f, cands) => { for (const o of MADE) { const p = PULL[o.tier]; if (!p || o.gone || o.sealed || o.object == null || !o.heard.has(f.name)) continue; const x = W.objects[o.object];
    if (x.holderFac === f.name || x.lostIn || f.goals.some(g => g.type === 'getObject' && g.target === x.id) || W.year - ((x.lastMove || {}).y || o.y) < 6) continue;
    if (mr() < p) cands.push({ type: 'getObject', target: x.id, cause: 'word of ' + o.name + ', held by ' + x.holderFac }); } });
  /* each time it changes hands by force or for coin, that is part of its story */
  const fresh = HELP.cursor();
  HOOKS.economy.push(() => { for (const f of fresh()) { if (!/^(objectStolen|objectTaken|objectSold)$/.test(f.verb)) continue; const o = MADE.find(m => m.name === f.what && !m.gone); if (!o
    || f.want) continue; if (o.want == null) known(o);
    /* only while it is still part of the same story: with the one who wanted it, or not long after */
    const from = f.verb === 'objectSold' ? f.fac : f.tfac, seen = o.lastFac || from; /* only if the story has it where it was taken from */
    const was = o.facNow, now = f.verb === 'objectSold' ? f.tfac || f.fac : f.fac; o.facNow = now; if (W.year - W.facts[o.last].y > 30 || (was && f.tfac && ![f.fac, f.tfac].includes(was))) continue;
    o.moves = (o.moves || 0) + 1; if (o.moves > 3 || seen !== from) continue; o.lastFac = now; /* after that the story only says how often (chains.js) */
    f.want = o.want;f.wantOf = o.root; f.life = 'getMade'; f.because = o.fact; f.cause = f.cause != null ? f.cause : o.last; o.last = f.id; } });
})();
