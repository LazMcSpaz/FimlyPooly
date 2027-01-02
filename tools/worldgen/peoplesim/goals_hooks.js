// Story hooks: at the end of the history, every live situation a quest could start from, not only grudges.
// The older readers (tools/history/story_seeds.js) already take revenge, truth, a seat, silence, secret killings,
// exiles, debts, relics and old feuds. This adds the rest of what the world is doing in its last years:
// open personal goals of every kind, outbreaks and famines still running, beasts still alive, people held captive,
// the vanished and the unexplained, workings gone wrong, new sects, new laws, newcomers, guild rivalries.
// Each hook names a living town the player can go to, the people in it, the events behind it, and a theme.
// Nothing here changes the history: it only reads the world as it stands at the end.
(() => {
  const LIFE = {}; for (const d of require('./lives_data.js').list) LIFE[d.key] = d;
  const town = n => n && W.places[n] && W.places[n].holder && !W.places[n].swallowed ? n : null;
  const ok = p => p && !p.died && !p.captive;
  // goals the older reader does not take, as a hook kind and theme ([kind, theme, needs the person at home?])
  const GOAL = {
    build: ['great work', 'craft & great works'], seek: ['search for something lost', 'discovery & exploration'], explore: ['overdue expedition', 'discovery & exploration', 'away'],
    teach: ['a school', 'learning'], prophesy: ['a prophet', 'faith & prophecy'], love: ['love across the lines', 'love & family'], cure: ['a cure sought', 'plague & disaster'],
    slayBeast: ['a beast to slay', 'beasts & the wild'], beast: ['a beast at the door', 'beasts & the wild'], freeCaptive: ['kin held captive', 'feud & violence'],
    protectKin: ['kin in danger', 'love & family'], leverage: ['a secret used as leverage', 'crime & secrets'], expose: ['a secret to expose', 'crime & secrets'],
    honour: ['a name to clear', 'friendship & honour'], standing: ['a name to win', 'friendship & honour'], succession: ['an heir in question', 'power & office'],
    defect: ['a turncoat in waiting', 'power & office'], overthrow: ['a plot against the leader', 'power & office'],
    patron: ['a patron sought', 'trade & wealth'], wealth: ['a fortune to make', 'trade & wealth'], escapeDebt: ['a debt that cannot be paid', 'trade & wealth'],
    getObject: ['a thing to get', 'discovery & exploration'], huntBandit: ['bandits on the road', 'crime & secrets'], affair: ['a secret affair', 'love & family'],
    faith: ['a faith pressed on others', 'faith & prophecy'], defendFaith: ['a faith under pressure', 'faith & prophecy'], orderRecruit: ['a secret order recruiting', 'crime & secrets'],
    orderPlace: ['a secret order placing its people', 'crime & secrets'], orderSteer: ['a secret order steering a council', 'crime & secrets'],
      orderSilence: ['a secret order silencing someone', 'crime & secrets'],
  };
  EXT.hooks = () => {
    const out = [], seen = new Set(), RECENT = END - 15;
    const add = h => { h.place = town(h.place); if (!h.place) return; const key = h.kind + '|' + (h.who || '') + '|' + h.place + '|' + (h.facts || [])[0]; if (seen.has(key)) return;
      seen.add(key); out.push({ cast: [], facts: [], ...h }); };
    // 1. open personal goals
    for (const p of W.persons.values()) { if (!ok(p)) continue;
      for (const g of p.goals) {
        if (g.type.startsWith('life_')) { const d = LIFE[g.life]; if (!d) continue; const tg = g.target && P(g.target); if (g.target && (!tg || tg.died) && P(g.target)) continue;
          if (g.life === 'findKin' && tg && !tg.away) continue; /* the one sought is dead or already home */
          add({ kind: 'life: ' + d.key, theme: d.theme, who: p.id, goal: g.type, place: p.place || g.where, cast: [p.id, g.target, g.other].filter(x => P(x) && !P(x).died),
            facts: [g.causeId].filter(x => x != null), stage: g.step || 0, what: g.what || null, watcher: !!g.hold,
            note: `${full(p)}: ${d.key}${g.what ? ' (' + g.what + ')' : ''}${g.step ? ', ' + g.step + (g.step === 1 ? ' step' : ' steps') + ' in' : ''}` }); continue; }
        const m = GOAL[g.type]; if (!m) continue; if (g.type === 'standing' && !/win a name/.test((g.why || [])[0] || '')) continue;
          /* a dip in reputation is not a story */ if (m[2] === 'away' ? !p.away : p.away) continue;
        add({ kind: m[0], theme: m[1], who: p.id, goal: g.type, place: p.place || g.where, cast: [p.id,
          typeof g.target === 'string' && P(g.target) && !P(g.target).died ? g.target : null].filter(Boolean), facts: [g.causeId].filter(x => x != null),
          what: g.what || g.where || g.art || g.vision || null, watcher: !!g.hold, note: `${full(p)}: ${(g.why || [])[0] || m[0]}` }); } }
    // 2. outbreaks and famines still running
    const goalOn = (type, f) => [...W.persons.values()].some(p => !p.died && p.goals.some(g => g.type === type && f(g))); /* a person already set on it covers the world hook */
    for (const s of EXT.sickness || []) if (!goalOn('cure', g => g.sick === s)) add({ kind: 'outbreak', theme: 'plague & disaster', place: s.place, facts: [s.cause],
      cast: [s.healer].filter(x => P(x) && !P(x).died), what: s.what, note: `${s.what} at ${s.place} since ${s.start}` });
    for (const f of Object.values(W.factions)) if (!f.gone && f.inFamine) add({ kind: 'famine', theme: 'plague & disaster', place: f.places[0], cast: [f.leader].filter(Boolean),
      note: `${f.name} are going hungry` });
    // 3. beasts still alive near towns
    for (const b of W.beasts || []) if (!b.dead && !b.asleep && b.tier !== 'lesser' && !goalOn('slayBeast',
      g => g.beast === b.id)) add({ kind: b.tier === 'legend' ? 'a legendary beast' : 'a beast', theme: 'beasts & the wild', place: b.ground || b.lair, beast: b.id, what: b.name || b.kind,
      note: `${b.name || 'a ' + b.kind} hunts around ${b.ground || b.lair}` });
    // 4. people held captive, with kin free to want them back
    for (const id of W.captives || []) { const c = P(id); if (!c || c.died || !c.captive || goalOn('freeCaptive', g => g.target === id)) continue; const k = kin(c).find(ok);
      add({ kind: 'a captive', theme: 'feud & violence', place: k ? k.place : c.place, who: k ? k.id : null, cast: [c.id, k && k.id].filter(Boolean), what: c.captive.by,
        note: `${full(c)} held by ${c.captive.by}` }); }
    // 5. the vanished and the unexplained
    const alive1 = x => P(x) && !P(x).died, mystAt = new Set(), SETTLE = new Set(['foundAlive', 'foundDead', 'mysteryExplained']);
    for (const m of EXT.mysteries || []) if (!m.solved && m.y >= RECENT && !W.facts.some(f => SETTLE.has(f.verb) && f.place === m.place && f.y >= m.y)
      && mystAt.add(m.place)) add({ kind: m.kind === 'vanished' ? 'someone vanished' : m.kind === 'lights' ? 'strange lights' : 'an omen', theme: 'mystery', place: m.place, facts: [m.cause],
      cast: [m.who].filter(alive1), note: `${m.kind} at ${m.place}, ${m.y}${m.looked ? ', looked into without an answer' : ''}` });
    for (const f of W.facts) if (f.y >= RECENT && (f.verb === 'mysteryUnsolved' || f.verb === 'mysteryDeepened') && !mystAt.has(f.place) && !W.facts.some(x => SETTLE.has(x.verb)
      && x.place === f.place && x.y >= f.y) && mystAt.add(f.place)) add({ kind: 'an unsolved mystery', theme: 'mystery', place: f.place, facts: [f.id, f.cause].filter(x => x != null),
      cast: [f.actor].filter(x => P(x) && !P(x).died), note: `${f.kind} at ${f.place}: ${f.verb === 'mysteryUnsolved' ? 'never explained' : 'only deepened'} (${f.y})` });
    // 6. recent turns that leave something unsettled (last ten years)
    const TURN = { workingWentWrong: ['a working gone wrong', 'magic'], magesFeared: ['mages feared', 'magic'], workingFailed: ['a failed working', 'magic'],
      sectFounded: ['a new sect', 'faith & prophecy'], convertSplit: ['a house split by faith', 'faith & prophecy'], heresyDenounced: ['a heresy denounced', 'faith & prophecy'],
        prophetDriven: ['a prophet driven out', 'faith & prophecy'],
      lawMade: ['a new law', 'new ways & change'], lawsAgainst: ['a law against someone', 'new ways & change'], newWayRefused: ['a new way refused', 'new ways & change'],
      strangersArrived: ['newcomers', 'places & settling'], strangersDriven: ['newcomers driven out', 'places & settling'], settlersCame: ['settlers', 'places & settling'],
      militiaBullies: ['a watch turned bully', 'crime & secrets'], workCollapsed: ['a great work fell', 'craft & great works'], inventStolen: ['a stolen invention', 'craft & great works'],
      townFire: ['a town burned', 'plague & disaster'], fireBlamed: ['blamed for a fire', 'plague & disaster'], flood: ['a flood', 'plague & disaster'], fledDebt: ['a debtor fled',
        'trade & wealth'] };
    const CLOSE = { militiaBullies: ['militiaBroken', 'militiaSworn'], newWayRefused: ['newWaySpread'], fledDebt: ['debtPaid'], strangersDriven: ['strangersStayed'],
      workingWentWrong: ['workingMended'], fireBlamed: ['clearNameCleared'] };
    const hooked = new Set();
    for (const f of W.facts) { const t = TURN[f.verb]; if (!t || f.y < END - 10) continue;
      if ((CLOSE[f.verb] || []).some(v => W.facts.some(x => x.verb === v && x.place === f.place && x.id > f.id))) continue; /* settled since */
      if (f.cause != null && hooked.has(f.cause)) { hooked.add(f.id); continue; } hooked.add(f.id); /* one hook per chain */
      add({ kind: t[0], theme: t[1], place: f.place, facts: [f.id], cast: [f.actor, f.target].filter(x => P(x) && !P(x).died), note: `${f.verb} at ${f.place}, ${f.y}` }); }
    // 7. guild rivalries still running
    for (const g of W.guilds || []) if (!g.gone && g.rivalOf) { const o = W.guilds.find(x => x.name === g.rivalOf && !x.gone);
      if (o) add({ kind: 'guild rivalry', theme: 'companies & guilds', place: g.hq, what: g.name + ' and ' + o.name, note: `${g.name} against ${o.name}` }); }
    // 8. magical things and places: somebody inside who wants out, a price still to be paid, something worth taking, something lost or walled up
    const MK = EXT.madeKit, PAYS = new Set(['blows', 'passes', 'barren', 'dry', 'hunger', 'badEnd', 'noOther', 'years']); /* prices that fall on people year after year */
    for (const o of W.made || []) { const k = MK.keeper(o), at = MK.where(o), base = { theme: 'magic', place: at || o.place, who: k ? k.id : null, cast: [k && k.id].filter(Boolean), what: o.name,
      made: o.id, facts: [...new Set([o.fact, o.last])].filter(x => x != null) };
      if (o.sealed) { add({ ...base, kind: 'a thing walled up', note: `${o.name}, sealed away in ${o.sealed}: ${o.says.does}` }); continue; }
      if (o.gone || !at) continue; const soul = o.essence && !o.essence.willing ? o.essence.name : null;
      if (soul) add({ ...base, kind: 'someone bound in a thing', note: `${soul} is held in ${o.name} at ${at}, and never agreed to it` });
      else if (o.heavy === 2 && PAYS.has(o.cost)) add({ ...base, kind: 'a price that keeps falling', note: `${o.name} at ${at}: ${o.says.cost}` });
      else if (/^(coveted|fought over)$/.test(o.tier)) add({ ...base, kind: 'a thing worth taking', note: `${o.name} at ${at}: ${o.says.does}` });
      else if (o.isPlace && o.size >= 3) add({ ...base, kind: 'a place of magic', note: `${o.name}: ${o.says.does}` }); }
    return out;
  };
})();
