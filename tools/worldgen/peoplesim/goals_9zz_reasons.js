// Layer 2: reasons. Gives a short, concrete reason to outcomes the sim decided with a dice roll
// (a hunt that failed, a siege thrown back, a claim refused), and names who spoke for a decision.
// Rules:
// - It never changes the sim: it only adds f.reason and f.voice, and draws from its own dice, so the history is the same with or without it.
// - A real reason (true of the world at that moment: walls, numbers, winter, an open wrong, an empty treasury) always comes first.
// - An invented reason is used only when no real one fits; it is a small local detail that creates no person, place,
//   death or debt, and is marked real: false in the log so the games can tell the two apart.
// - The same invented detail is not used again for the same side within 40 years.
(function () {
  let r2 = (SEED * 7919 + 13) >>> 0;
  const rr = () => { r2 = (r2 + 0x6D2B79F5) >>> 0; let t = r2; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const used = {}; // side + text -> year last used
  const pickMade = (side, list) => {
    const ok = list.filter(x => (!x.s || x.s.includes(W.season)) && W.year - (used[side + '|' + x.t] ?? -99) >= 40);
    if (!ok.length) return null; const x = ok[Math.floor(rr() * ok.length)]; used[side + '|' + x.t] = W.year; return x.t;
  };
  const T = (...xs) => xs.map(x => typeof x === 'string' ? { t: x } : x);
  const snowy = [4]; const wet = [1, 3, 4];
  const F = n => W.factions[n];
  const vary = (...xs) => xs[Math.floor(rr() * xs.length)]; // different words for the same true reason
  const ally = f => (W.allies || []).filter(x => x.active && (x.a === f.name || x.b === f.name)).map(x => F(x.a === f.name ? x.b : x.a)).find(o => o && !o.gone);
  const openWrong = (by, to) => (W.wrongs || []).filter(w => w.open && w.by === by && w.to === to).sort((a, b) => b.size - a.size)[0];
  const wtext = w => { const f = W.facts[w.factId]; if (f.verb === 'incident') return f.place ? `the trouble at ${f.place} in ${f.y}` : null; const t = WRONG[f.verb] ? WRONG[f.verb](f) : null; return t && t.split(' ').length <= 9 ? t + ' in ' + f.y : null; };
  const nm = id => { const p = P(id); return p ? full(p) : null; };
  const companions = p => p && p.legend ? (p.bonds || []).filter(b => b.kind === 'companion').map(b => P(b.id)).filter(q => q && !q.died && q.place === p.place) : [];
  const defStr = (hf, pl) => strength(hf) * (1 + (pl.walls || 0) * .35) * (hf.places.length > 1 ? .6 : 1);

  // the broad history's stories and customs: remembered when the same sides meet again
  const BR = (typeof BROAD !== 'undefined' && BROAD) || null;
  const storyOf = (x, y) => BR && BR.STORIES.find(st => st.groups.includes(x) && st.groups.includes(y));
  const custom = (fname, re) => BR && (BR.CUSTOMS[fname] || []).find(c => re.test(c));
  const remember = (x, y) => { const st = storyOf(x, y); if (!st || rr() > .6) return null; return { real: true, text: pick2([`neither side had forgotten ${st.title.replace(/^The /, 'the ')}`, `both peoples still told the tale of ${st.title.replace(/^The /, 'the ')}`]) }; };
  const pick2 = a => a[Math.floor(rr() * a.length)];
  const H = {
    siegeFailed(f) {
      const a = F(f.fac), hf = F(f.harmFaction), pl = W.places[f.place]; if (!a || !hf || !pl) return;
      const s = strength(a) * EXT.reachMult(a, pl.name), d = defStr(hf, pl), al = ally(hf);
      if (pl.walls && d > s) return { real: true, text: `the walls of ${pl.name} held` };
      if (d > s * 1.3) return { real: true, text: al ? `${hf.name} had ${al.name} behind them, and the attackers were outnumbered` : 'the attackers were outnumbered' };
      if (W.season === 4) return { real: true, text: 'winter came on before the walls could be taken' };
      if ((a.food || 9) < 2) return { real: true, text: 'the attackers were short of food and could not stay' };
      return { real: false, text: pickMade(a.name, T('sickness broke out in their camp', 'their ladders were too short for the walls', 'a night sally burned their siege works', 'their captains quarrelled over the plan of attack', 'the assault went in piecemeal and was thrown back', { t: 'rain turned the approaches to mud', s: wet })) };
    },
    placeTaken(f) {
      const a = F(f.fac), pl = W.places[f.place]; if (!a || !pl) return;
      const hf = F(f.harmFaction); if (!hf) return;
      if ((hf.food || 9) < 1) return { real: true, text: 'the defenders were starving' };
      const s = strength(a), d = strength(hf); if (s >= d) return; // the stronger side won: nothing to explain
      return { real: false, text: pickMade(a.name, T('a gate was forced at night', { t: 'the defenders were caught in the fields at harvest', s: [3] }, 'the defenders broke when their line was turned')) };
    },
    raidFail(f) { return raidLike(f, 'the stores'); },
    cattleRaidFail(f) { return raidLike(f, 'the herds'); },
    plunderFail(f) { return raidLike(f, 'the stores'); },
    attackFail(f) {
      const a = P(f.actor), v = P(f.target); if (!a || !v) return;
      const c = companions(v); if (c.length) return { real: true, text: `${full(c[0])} was with ${full(v)} and fought them off` };
      if ((v.retainers || 0) > (a.retainers || 0) + 2) return { real: true, text: `${full(v)} kept armed retainers close` };
      return { real: false, text: pickMade(a.faction, T('the blade turned on a mail shirt worn under a cloak', 'a servant cried out and the house woke', `${full(v)} was not where they were expected`, 'they lost their nerve at the last moment', { t: 'the blow went wide in the dark', s: [3, 4] })) };
    },
    captureFail(f) {
      const v = P(f.target); if (!v) return;
      const c = companions(v); if (c.length) return { real: true, text: `${full(c[0])} fought beside ${full(v)}` };
      if ((v.retainers || 0) >= 4) return { real: true, text: [`${full(v)} rode with too many armed men`, `${full(v)} never went anywhere without a ring of spears`, `${full(v)}'s retainers stood too close to get past`][(v.retainers + W.year) % 3] };
      return { real: false, text: pickMade(f.fac, T(`${full(v)} got wind of it and slipped away`, 'the ambush was sprung too early', `${full(v)} fought free`, { t: `${full(v)} lost them in the snow`, s: snowy })) };
    },
    rescueFailed(f) {
      if (f.died) return;
      const pl = W.places[f.place], cf = F(f.tfac);
      if (pl && pl.walls) return { real: true, text: `the captive was held behind the walls of ${pl.name}` };
      if (cf && F(f.fac) && strength(cf) > strength(F(f.fac)) * 1.3) return { real: true, text: `${cf.name} kept a strong guard` };
      return { real: false, text: pickMade(f.fac, T('the captive had been moved the night before', 'the guards had been doubled', 'they were seen crossing the fields')) };
    },
    theftFail(f) { return { real: false, text: pickMade(f.fac || 'x', T('the grumblers woke the house', 'the strongroom lock would not give', 'a watchman saw a light')) }; },
    beastHuntFailed(f) { return beastLike(f); },
    beastSlayFailed(f) { return beastLike(f); },
    beastChampion(f) { if (f.win || f.dead) return; return beastLike(f); },
    claimRefused(f) {
      if (f.answered) return; // the line already gives their answer
      if (f.choice) return { real: true, text: f.choice }; // the weighing already said why
      const r = F(f.fac), c = F(f.tfac); if (!r || !c) return;
      if (f.amount && (r.coin || 0) < f.amount) return { real: true, text: 'they could not pay' };
      const w = openWrong(c.name, r.name); const wt = w && wtext(w); if (wt && W.facts[w.factId].id !== f.cause) return { real: true, text: `they said ${c.name} still owed them for ${wt}` };
      const l = HELP.leaderOf(r), coin = !!f.amount, apol = /apology/.test(f.what || ''), land = /return/.test(f.what || '');
      if (l && l.vals.honour > 1.25) return { real: true, text: coin ? `${full(l)} would not be seen to pay` : apol ? `${full(l)}'s pride would not allow it` : `${full(l)} would not give up what had been won` };
      if (strength(r) > strength(c) * 1.4) return { real: true, text: coin ? vary(`they did not fear ${c.name}`, `they judged ${c.name} too weak to make them pay`) : land ? `they were strong enough to keep it` : vary(`they did not fear ${c.name}`, `they saw no need to bow to ${c.name}`) };
      const ex = /apology/.test(f.what) ? T('they said there was nothing to apologise for', 'they said the insult had been given first by the other side') : /return/.test(f.what) ? T('they said the land had been fairly won', 'they said their own dead lay in that ground now') : T('they said the matter was not theirs to answer for', 'they said the witnesses were lying', 'they said the sum asked was an insult'); return { real: false, text: pickMade(r.name, ex) };
    },
    peaceRefused(f) {
      const r = F(f.tfac), o = F(f.fac); if (!r || !o) return;
      const w = openWrong(o.name, r.name); const wt = w && wtext(w); if (wt) return { real: true, text: `${wt} was still unanswered` };
      const lost = W.facts.slice(-400).find(x => x.verb === 'placeTaken' && x.fac === o.name && x.harmFaction === r.name && W.year - x.y <= 20 && W.places[x.place] && W.places[x.place].holder === o.name);
      if (lost) return { real: true, text: `they wanted ${lost.place} back` };
      if (strength(r) > strength(o) * 1.3) return { real: true, text: 'they thought they were winning' };
      const l = HELP.leaderOf(r); if (l && l.vals.mercy < .9) return { real: true, text: `${full(l)} was in no mood to forgive` };
      { const m = remember(r.name, o.name); if (m) return m; }
      return { real: false, text: pickMade(r.name, T('they did not trust the envoys', 'the terms asked too much of them')) };
    },
    helpRefused(f) {
      const r = P(f.actor) && F(P(f.actor).faction) || F(f.fac); const asker = F(f.tfac) || (P(f.target) && F(P(f.target).faction)); if (!r) return;
      if ((r.food || 0) < 2.5) return { real: true, text: vary('they had little to spare themselves', 'their own stores were running low') };
      if ((r.food || 0) >= 4) return { real: true, text: vary('they would sell grain, not give it', 'they wanted coin for it') };
      const w = asker && openWrong(asker.name, r.name); const wt = w && wtext(w); if (wt) return { real: true, text: `${wt} was not forgotten` };
    },
    apologyRefused(f) {
      const r = F(f.tfac); const l = r && HELP.leaderOf(r); if (l && l.vals.honour > 1.15) return { real: true, text: 'words were not enough for them' };
      const w = r && openWrong(f.fac, r.name); const wt = w && wtext(w); if (wt) return { real: true, text: `they had ${wt} in mind as well` };
    },
    protectionRefused(f) {
      const a = F(f.fac), b = F(f.tfac); if (!a || !b) return;
      if (peek(b.name, a.name).griev > 1) return { real: true, text: `${b.name} did not trust them` };
      return { real: false, text: pickMade(a.name, T('neither would agree who would lead in war', 'they could not agree what the protection would cost')) };
    },
    rulingIgnored(f) { const l = P(F(f.fac) && F(f.fac).leader); if (l && l.vals.order < 1) return { real: true, text: `${full(l)} did not hold with arbiters` }; },
    helpGiven(f) { const g = P(f.actor) ? P(f.actor).faction : f.fac; const c = custom(g, /sharing day/); if (c) return { real: true, text: 'as their sharing day required' }; },
    peaceMade(f) { return remember(f.fac, f.tfac); },
    exiled(f) { if (!f.tfac) return; const c = custom(f.tfac, /safe there for three nights|guest-right/); if (c) return { real: true, text: `${f.tfac} took the exile in under their guest-right` }; },
    ventureLost(f) { return { real: false, text: pickMade(f.fac || f.actor, T('the cargo spoiled in a damp hold', { t: 'the ship was lost in a squall', s: [3, 4] }, 'the buyers had found cheaper goods elsewhere', 'a partner made off with the takings')) }; },
  };
  function raidLike(f, what) {
    const a = F(f.fac), v = F(f.tfac) || F(f.harmFaction); if (!a || !v) return;
    if (strength(v) > strength(a) * 1.3) return { real: true, text: vary(`${v.name} were the stronger side`, `${v.name} turned out in greater numbers`, `${v.name} had more spears to call on`) };
    if (v.guards) return { real: true, text: `${v.name}'s hired guards were waiting` };
    const herds = what === 'the herds';
    return { real: false, text: pickMade(a.name + what, T(`the alarm was raised before they reached ${what}`, `they were met at a ford before they reached ${what}`, 'their guide led them astray in the dark', herds ? 'the herdsmen saw them coming and drove the beasts off' : 'the storehouses had been emptied ahead of them')) };
  }
  function beastLike(f) {
    const b = (W.beasts || []).find(x => x.id === f.beastId); if (!b || f.dead || f.died) return;
    if (b.tier === 'legend') return { real: true, text: 'no ordinary hunt could bring it down' };
    const d0 = b.def || {};
    if (W.season === 4 && !d0.sea && !d0.under) return { real: true, text: 'snow had covered its trail' };
    if (!d0.sea && EXT.zoneName && (EXT.zoneEdge() || []).includes(b.lair)) return { real: true, text: `it drew them toward ${EXT.zoneName}, and they turned back` };
    const d = b.def || {};
    const list = d.sea ? T('it would not come up from the deep water', 'the swell drove the boats back') : d.under ? T('the tunnels split and the torches gave out', 'it went deeper than they dared follow')
      : T('it had moved its lair', 'the hounds lost the scent', 'it came on the camp at night and scattered the hunters', 'it was wounded but got away', { t: 'rain washed out the trail', s: wet });
    return { real: false, text: pickMade(f.fac || 'x', list) };
  }
  const fact0 = fact;
  fact = function (o) {
    const f = fact0(o);
    try {
      const h = H[f.verb]; if (h) { const r = h(f); if (r && r.text) { const side = f.fac || 'x'; const k = side + '|real|' + r.text; if (!r.real || W.year - (used[k] ?? -99) >= 8) { f.r2 = r; if (r.real) used[k] = W.year; } } }
      const v = CURGOAL && CURGOAL.voice;
      if (v && f.vis !== 'hidden' && f.verb !== 'killHidden' && f.why && [].concat(f.why).some(x => /% of the|anger carried it|overruled/.test(x))) {
        const free = id => { const p = P(id); return p && !p.died && !p.captive; }; // only the living and free speak
        const out = { ...v }; if (!free(v.proId)) out.pro = null; if (!free(v.conId) || v.conId === f.actor || v.want === 'beast') out.con = null;
        if (!v._vv) v._vv = out; f.voice = v._vv === out ? out : (v._vv.pro === out.pro && v._vv.con === out.con ? v._vv : out);
      }
    } catch (e) { if (process.env.DEBUG) console.error('reason', f.verb, e); }
    return f;
  };
})();
