/* goals_made_use.js: what magical things and places do besides stopping trouble, and what whoever is inside one of them wants.
   EXT.useMade(o, keeper, town) is asked once a year for each by goals_made.js. How likely each is comes from made_acts.js.
   finds: somebody missing, or what a thief took. calls: one of its own who lives elsewhere comes home. opens: the door of wherever one of them is held. claims and dreads: how a ruler is seen.
   A person inside who never agreed to it asks to be let go (getMadeVoice; what people do about that is the want freeSoul). One who did agree has a wish, and rests once it has come true.
   Reads facts, people, towns, W.made. Writes facts getMade..., where people live, captives set free, standing between houses.
   Its own dice. Runs after: goals_made.js. */
(() => {
  const A = require('./made_acts.js'), ur = HELP.dice(10289, 37), K0 = EXT.madeKit, { near, mood, tell, lose, spread, dr } = K0;
  const grown = p => age(p) >= PEOPLES[p.people].adult, able = p => p && !p.died && !p.captive && !p.away;
  const TOLD = 3; /* after this many the record stops repeating it */
  const did = (o, verb, more) => { o.uses++; o.did = (o.did || 0) + 1; spread(o); return tell(o, verb, { ...more, quiet: o.did > TOLD || undefined }); };
  const ours = (o, k, q) => near(k, q) || (o.size >= 4 && q.faction === k.faction); /* a strong one works for the whole house */

  const USE = {
    finds: (o, k, pl) => {
      const gone = o.size >= 3 && [...W.persons.values()].find(q => q.away && !q.died && !q.outlaw && ours(o, k, q) && !q.goals.some(g => g.type === 'explore') && (EXT.mysteries || []).some(m =>
        m.who === q.id && !m.solved));
      if (gone) { gone.away = false; gone.place = pl.name; for (const m of EXT.mysteries) if (m.who === gone.id) m.solved = true; ALIVE = null;
        return did(o, 'getMadeFound', { target: gone.id, found: 'person' }); }
      const f = W.facts.find(g => g.verb === 'theft' && g.y >= W.year - 1 && g.y >= o.y && g.target && P(g.target) && ours(o, k, P(g.target)) && P(g.actor) && !P(g.actor).died && !g.madeSeen);
      if (!f) return null; f.madeSeen = true; const t = P(f.actor), n = Math.round(Math.min(f.lootCoin || t.coin * .3, t.coin)); t.coin -= n; P(f.target).coin += n; if (!f.revealed) reveal(f, k);
      return did(o, 'getMadeFound', { target: t.id, other: f.target !== k.id ? f.target : undefined, found: 'theft', amount: n }); },
    calls: (o, k) => { const pl = W.places[o.place]; if (!pl || !pl.holder || pl.swallowed) return null; o.came = o.came || new Set(); /* always to where it was made, and nobody twice */
      const q = alive().find(q => able(q) && grown(q) && !o.came.has(q.id) && q.place !== pl.name && q.id !== k.id && !HELP.married(q) && !(q.offices || []).length && (W.factions[q.faction] ||
        {}).leader !== q.id && !(q.movedY > W.year - 3) && (near(k, q)  || (o.size >= 4 && kin(q).some(z => !z.died && z.place === pl.name)))); if (!q) return null;
      const from = q.place; o.came.add(q.id); endOffices(q); q.place = pl.name; q.faction = pl.holder; q.movedY = W.year; ALIVE = null; return did(o, 'getMadeCalled', { target: q.id, from,
        to: pl.name, place: pl.name }); },
    opens: (o, k) => { const q = (W.captives || []).map(P).find(c => c && !c.died && c.captive && c.captive.by !== k.faction && ours(o, k, c)); if (!q) return null; const by = q.captive.by;
      q.captive = null; q.releasedY = W.year; W.captives = W.captives.filter(i => i !== q.id); if (by && W.factions[by]) o.heard.add(by); return did(o, 'getMadeOpened', { target: q.id, by }); },
  };
  const RATE = { finds: A.FINDS, calls: A.CALLS, opens: A.OPENS };

  /* ---- what one who went in willingly was waiting for, and what shows that it has come ---- */
  const since = (o, rx, at) => W.facts.find(f => f.y > o.y && f.y >= W.year - 1 && rx.test(f.verb) && (!at || f.place === at));
  const WISH = {
    kin: (o, e) => { const q = alive().find(q => q.born > o.y + 1 && HELP.kin(q, e)); return q && { target: q.id }; },
    honour: (o, e) => { const f = since(o, /^(clearDebt\w+Ok|debtPaid|reclaimHome\w*|bloodPricePaid)$/); return f && P(f.actor) && HELP.kin(P(f.actor), e) && { target: f.actor }; },
    order: (o, e, at) => { const l = HELP.leaderOf(HELP.holderOf(at)); return l && W.year - o.y >= 10 && !since({ y: W.year - 10 }, /^(raid|townSacked|rebellion\w*)$/, at) && { target: l.id }; },
    mercy: o => o.uses >= 2 && {},
    fair: (o, e, at) => { const f = since(o, /^(bloodPricePaid|claimPaid|getMadeTruth)$/, at); return f && f.actor && { target: f.actor }; },
    piety: (o, e, at) => since(o, /^(shrine|pilgrimShrine|shrineFed|templeBuilt)$/, at) && {},
    outsiders: (o, e, at) => at !== o.place && { from: o.place } };
  function inside(o, k, at) {
    const e = P(o.inside); if (!o.essence || o.content) return;
    if (o.essence.willing) { if (!e || W.year - o.y < 4) return; const w = WISH[o.essence.manner](o, e, at); if (!w || ur() > .3) return;
      const rests = ur() < .5; tell(o, 'getMadeWish', { ...w, other: e.id, wish: o.essence.manner, rests }); if (rests) lose(o, 'left empty, when whoever was in it had gone');
        else o.content = true; return; }
    if (o.asked && W.year - o.asked < 12 || ur() > .035) return; const again = !!o.asked; o.asked = W.year;
    tell(o, 'getMadeVoice', { other: e ? e.id : undefined, soul: o.inside || undefined, soulName: o.essence.name, people: o.essence.people || (e && e.people), madeId: o.id, again: again ||
      undefined, heard: (o.hears || (o.hears = [])).includes(k.id) || undefined, long: W.year - o.y > 8 || undefined }); o.hears.push(k.id); }

  EXT.useMade = (o, k, pl) => {
    inside(o, k, pl.name); if (o.gone) return;
    const t = RATE[o.quality]; if (t && dr() < t[o.size - 1] * mood(o)) USE[o.quality](o, k, pl);
    if (o.quality === 'claims') k.legit = Math.min(1.4, (k.legit || 1) + A.CLAIMS[o.size - 1]);
    if (o.quality === 'dreads') { for (const f of EXT.facs()) if (f.name !== k.faction) L(f.name, k.faction).fear = Math.min(10, peek(f.name, k.faction).fear + A.DREADS[o.size - 1]);
      if (EXT.addDread && o.size >= 4) EXT.addDread(k, .5, 'dark'); } };

  /* ---- what other modules ask about a power ---- */
  const houseOf = o => { const k = K0.keeper(o); return k ? k.faction : o.object != null ? W.objects[o.object].holderFac : null; };
  const live = o => !o.gone && !o.sealed && !(o.object != null && W.objects[o.object].lostIn);
  /* beasts keep away from a house's land (goals_beasts.js) */
  EXT.beastbane = fac => (W.made.some(o => live(o) && o.quality === 'turnsAway' && o.kind === 'beast' && o.size >= 4 && houseOf(o) === fac) ? .5 : 1);
  /* something that stands in for a part of a great working (goals_relics.js) */
  EXT.relicFor = (p, power) => { const o = W.made.find(o => live(o) && o.quality === A.RELIC[power].quality && o.object != null && W.objects[o.object].holder === p.id);
    return o && W.objects[o.object]; };
  /* a ward keeps the wild country back a little where it is kept (goals_beasts.js, W.zone) */
  HOOKS.economy.push(() => { if (W.season !== 1 || !W.zone || !W.zone.rate) return;
    for (const o of W.made) { if (!live(o) || o.quality !== 'turnsAway' || o.size < 4 || (o.kind && !['siege', 'raid'].includes(o.kind))) continue; const pn = K0.where(o);
      if (W.zone.creepAt[pn] != null) W.zone.creepAt[pn] = Math.max(0, W.zone.creepAt[pn] - .15); } });
})();
