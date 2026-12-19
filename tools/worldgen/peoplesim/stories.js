// Story picking (epic tier, step 5): turns the log into a reader's front page before the year-by-year timeline.
// The age in brief (named eras with their biggest events), the legends of the age, the great beasts, and a chronicle
// of only the largest events. Everything here is picked from the log; nothing is invented.
const ORDN = ['', '', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const nthName = (base, k) => { const o = ORDN[k] || (k + 'th'); if (/^The Years .* Came$/.test(base)) return k === 2 ? base + ' Again' : base + ' a ' + o + ' Time';
  if (/^The Quiet Years/.test(base)) return k === 2 ? 'The Long Quiet' : 'The ' + o + ' Quiet';
  if (/^The Age of /.test(base) && k === 2) return base.replace(/^The Age of /, 'The Last Years of '); return base.replace(/^The /, 'The ' + o + ' '); };
function summary(W, h, L) {
  const { P, full, START, END } = h;
  const md = [];
  const facts = W.facts.filter(f => !f.quiet && !(f.verb === 'famine' && f.ended && (f.lasted || 0) < 1 && (f.dead || 0) < 400) && !(f.verb === 'legendDied' && ['beast', 'killed',
    'backlash', 'working', 'curse', 'secret'].includes(f.how)));
  const line = f => { const s = L(f); return s ? `${f.y}: ${s}` : null; };
  const name = p => p ? full(p) : 'someone';
  // ---- who and what was active when
  const legends = (W.legends || []).map(l => ({ ...l, p: P(l.id), end: P(l.id) && P(l.id).died ? P(l.id).died : END + 1 }));
  const bigBeasts = (W.beasts || []).filter(b => b.tier === 'legend').map(b => ({ b, from: b.born, to: b.dead || b.asleep || END + 1 }));
  const coal = (W.coalitions || []).map(c => ({ c, from: c.y, to: c.endY || END + 1 }));
  const KEY = { cataclysm: 7, cataEnded: 5, cataHeld: 4, cataTheocracy: 4, realmEnded: 5, realmClaimantSplit: 4, greatStorm: 5, greatQuake: 5, sicknessCame: 4, cureFound: 5, newLandFound: 5,
    sectFounded: 4, greatWorkDone: 4, workCollapsed: 4, lawMade: 3, foundLost: 4, expeditionLost: 3, workingWentWrong: 4, workingFound: 3, workingForbidden: 3, townFire: 3, flood: 3,
    strangersArrived: 3, strangersStayed: 3, mageFamed: 3, vanished: 3, fameWon: 3, settlersLeft: 4, omenTrue: 3, heresyDenounced: 3, killOpen: 3, revealed: 3, exiled: 3, defect: 3,
    migration: 3, drivenOut: 3, rebellionCrushed: 4, siegeFailed: 4, capture: 2, killHidden: 2, relicMade: 5, relicFound: 5, relicCurse: 4, ascended: 6, legendDied: 5, legendCame: 6,
    legendSlept: 3, legendHunt: 5, swallowed: 6, workingDone: 6, workingBacklash: 6, workingStopped: 5, hostRaised: 6, realmFounded: 6, coalitionFormed: 5, gone: 6, arrive: 6,
    foundedSettlement: 5, placeTaken: 5, usurp: 5, heroFell: 5, betrayed: 4, bondTorn: 3, rivalClash: 4, greatHunt: 4, beastCame: 3, hostBattle: 5, bindingEnded: 4, beastUnbound: 4,
    deathCheated: 4, vesselHunt: 4, famine: 2, rising: 4, peaceMade: 3 };
  const weight = f => (KEY[f.verb] || 0) + (f.size || 0) / 3 + (f.verb === 'legendHunt' && f.win ? 3 : 0);
  // ---- eras: theme each decade, merge runs with the same theme
  const decades = []; for (let y = START; y <= END; y += 10) decades.push(y);
  // once every people has scattered or fallen, the island has no sides left: those decades are the Empty Years
  const allGone = Object.values(W.factions).every(f => f.gone), goneY = allGone ? Math.max(...W.facts.filter(f => f.verb === 'dispersed' || f.verb === 'destroyed').map(f => f.y), -1) : Infinity;
  const theme = d => {
    if (d >= goneY) return { k: 'empty', n: 'The Empty Years' };
    const inD = x => x.from < d + 10 && x.to >= d;
    const lb = bigBeasts.find(inD); if (lb) return { k: 'beast:' + lb.b.name, n: 'The Years of ' + lb.b.name.replace(/^the /, 'the ').replace(/^./, c => c.toUpperCase()) };
    const inDec0 = facts.filter(f => f.y >= d && f.y < d + 10);
    const inEv = l => { const evs = inDec0.filter(f => (f.actor === l.id || f.target === l.id) && (KEY[f.verb] || 0) >= 2 && f.verb !== 'legendDied');
      return evs.length >= 2 || (evs.length === 1 && !(evs[0].verb === 'ascended' && evs[0].y >= d + 7)); };
    const vil = legends.find(l => l.kind === 'villain' && l.y < d + 10 && l.p && inEv(l)); if (vil) return { k: 'v:' + vil.id, n: 'The Time of ' + name(vil.p), legend: vil.id };
    const cc = coal.find(inD); if (cc) return { k: 'c:' + cc.c.id, n: 'The League against ' + cc.c.against.replace(/^the /, 'the ') };
    const her = legends.find(l => l.kind === 'hero' && l.y < d + 10 && l.p && inEv(l)); if (her) return { k: 'h:' + her.id, n: 'The Age of ' + name(her.p), legend: her.id };
    const inDec = facts.filter(f => f.y >= d && f.y < d + 10);
    const arr = inDec.find(f => f.verb === 'arrive'); if (arr) return { k: 'arr:' + arr.faction, n: 'The Coming of ' + arr.faction.replace(/^the /, 'the ') };
    if (inDec.some(f => f.verb === 'swallowed')) return { k: 'zone', n: 'The Years ' + W.zone.zone.replace(/^the /, 'the ') + ' Came' };
    const cnt = v => inDec.filter(f => v.includes(f.verb)).length;
    const war = cnt(['placeTaken', 'siegeFailed', 'hostBattle']), fam = inDec.filter(f => f.verb === 'famine' && !(f.ended && (f.lasted || 0) < 1)).length, strife = cnt(['usurp', 'rising',
      'rebellionCrushed', 'killOpen', 'drivenOut', 'exiled']), peace = cnt(['peaceMade']);
    const sick = inDec.find(f => f.verb === 'sicknessCame'), sickN = cnt(['sicknessCame', 'sicknessSpread', 'diedOfSickness']) * .6, build = cnt(['greatWorkDone', 'workBegun',
      'marketFounded', 'festivalFounded']) * .9, voyage = cnt(['newLandFound', 'expeditionLeft', 'expeditionWonder', 'foundLost', 'settlersLeft']) * .9,
      prophets = cnt(['visionSeen', 'sectFounded', 'heresyDenounced', 'sectSplit', 'sectSpread']) * .7, ruin = cnt(['flood', 'townFire', 'seaStorm', 'workCollapsed']) * .8,
        magic = cnt(['workingWentWrong', 'workingFound', 'mageFamed', 'magesFeared', 'workingForbidden']) * .8, strangers = cnt(['strangersArrived', 'strangersStayed']) * 1.2;
    const best = [['war', war * 1.5, 'The Years of War'], ['famine', fam, 'The Hungry Years'], ['strife', strife, 'The Years of Strife'], ['peace', peace * 1.2, 'The Years of Peace-Making'],
      ['sick', sickN, sick ? 'The Years of the ' + sick.what.replace(/^(an?|the) /i, '').replace(/\b[a-z]/g, c => c.toUpperCase()).replace(/ (From|The|Of|And|In|On|By|At|To|With)\b/g,
        w => w.toLowerCase()) : 'The Sick Years'], ['build', build, 'The Building Years'], ['voyage', voyage, 'The Years of Far Voyages'], ['prophets', prophets, 'The Years of Prophets'],
        ['ruin', ruin, 'The Years of Fire and Flood'], ['magic', magic, 'The Years of the Mages'], ['strangers', strangers, 'The Years of Strangers']].sort((a, b) => b[1] - a[1])[0];
    // a feud that dominates the decade names it
    const HOST = ['killHidden', 'killOpen', 'attackFail', 'raid', 'placeTaken', 'siegeFailed', 'capture', 'incident', 'cattleRaid', 'claimRefused', 'withdrew'];
    const pairs = {}; for (const f of inDec) if (HOST.includes(f.verb)) { const a = f.fac || (f.snap && f.snap.actor && f.snap.actor.faction),
      b = f.tfac || f.harmFaction || (f.snap && f.snap.target && f.snap.target.faction); if (a && b && a !== b) { const k = [a, b].sort().join('|'); pairs[k] = (pairs[k] || 0) + 1; } }
    const top = Object.entries(pairs).sort((x, y) => y[1] - x[1])[0];
    if (top && top[1] >= 5 && top[1] >= best[1] * 1.5) { const [a, b] = top[0].split('|');
      return { k: 'feud:' + top[0], n: 'The Feud between ' + a.replace(/^the /, 'the ') + ' and ' + b.replace(/^the /, 'the '), feud: [a, b] }; }
    if (best[1] >= 2) return { k: best[0], n: best[2], kind: best[0] };
    if (war >= 1 && inDec.some(f => f.verb === 'placeTaken')) return { k: 'war', n: 'The Years of War', kind: 'war' };
    if (strife >= 1 || inDec.some(f => ['drivenOut', 'usurp', 'killOpen', 'rising', 'exiled'].includes(f.verb))) return { k: 'strife', n: 'The Years of Strife', kind: 'strife' };
    if (inDec.some(f => ['killHidden', 'attackFail', 'withdrew', 'capture'].includes(f.verb) && (KEY[f.verb] || 0) >= 2)) return { k: 'uneasy', n: 'The Uneasy Years' };
    if (inDec.some(f => f.verb === 'famine' && !(f.ended && (f.lasted || 0) < 1)) || inDec.filter(f => f.verb === 'migration').length >= 2) return { k: 'lean', n: 'The Lean Years' };
    if (inDec.some(f => f.verb === 'peaceMade') && !inDec.some(f => ['attackFail', 'siegeFailed', 'placeTaken', 'raid'].includes(f.verb))) return { k: 'peace', n: 'The Years of Peace' };
    return { k: 'quiet', n: 'The Quiet Years' };
  };
  const eras = []; for (const d of decades) { const t = theme(d); const last = eras[eras.length - 1];
    if (last && last.k === t.k && (t.k !== 'quiet' || last.to - last.from < 25)) last.to = Math.min(END, d + 9); else eras.push({ ...t, from: d, to: Math.min(END, d + 9) }); }
  // a single quiet decade between two stretches of the same era joins them
  for (let i = 1; i < eras.length - 1; i++) if (eras[i].k === 'quiet' && eras[i - 1].k === eras[i + 1].k && eras[i].to - eras[i].from < 10) { eras[i - 1].to = eras[i + 1].to; eras.splice(i, 2); i--; }
  if (eras.length > 1 && eras[eras.length - 1].to - eras[eras.length - 1].from < 3) { const tail = eras.pop(); eras[eras.length - 1].to = tail.to; }
  // a hero's age ends when the hero dies; the same name twice becomes 'the later' one
  for (const e of eras) if (e.legend) { const l = legends.find(l => l.id === e.legend); const dy = l && l.p && typeof l.p.died === 'number' ? l.p.died : null;
    if (dy != null && dy < e.to) { e.to = Math.max(e.from, dy); } }
  for (let i = 1; i < eras.length; i++) if (eras[i].from <= eras[i - 1].to) eras[i].from = eras[i - 1].to + 1;
  { const seen = {}; const ORD = ['', '', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth']; for (const e of eras) { const base = e.n; seen[base] = (seen[base] || 0) + 1;
    const k = seen[base]; if (k > 1) e.n = nthName(base, k); } }
  for (const e of eras) e.n = e.n.replace(/(The \w+ of )The /, '$1the ').replace(/^The (Years|Time|Age|League) (of|against) /, (m) => m);
  md.push('## The age in brief', '');
  md.push(`${W.zone.rate ? `Beyond the border lay ${W.zone.zone}.` : `${W.zone.zone.replace(/^./,
    c => c.toUpperCase())} was only old forest.`} ${legends.length ? (legends.length === 1 ? 'One person' : ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight',
    'Nine'][legends.length - 2] ? ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight',
    'Nine'][legends.length - 2] + ' people' : legends.length + ' people') + ' rose to legend in these years.' : 'No one rose to legend in these years.'}`, '');
  const PRINTED = new Set();
  for (const e of eras) {
    const fits = f => e.legend ? (f.actor === e.legend || f.target === e.legend) : e.feud ? e.feud.every(x => [f.fac, f.tfac, f.harmFaction, f.snap && f.snap.actor && f.snap.actor.faction,
      f.snap && f.snap.target && f.snap.target.faction].includes(x)) && f.verb !== 'peaceMade' : e.kind === 'war' ? ['placeTaken', 'siegeFailed', 'hostBattle',
      'coalitionFormed'].includes(f.verb) : e.kind === 'famine' ? f.verb === 'famine' || f.verb === 'migration' : e.kind === 'strife' ? ['usurp', 'rising', 'rebellionCrushed', 'killOpen',
      'exiled', 'drivenOut'].includes(f.verb) : false;
    const evs = facts.filter(f => f.y >= e.from && f.y <= e.to && KEY[f.verb]).sort((a, b) => (fits(b) ? 4 : 0) + weight(b) - (fits(a) ? 4 : 0) - weight(a)).slice(0, 4).sort((a,
      b) => a.id - b.id).map(line).filter((s, i, arr) => s && arr.indexOf(s) === i);
    let shown = evs.length || e.k === 'empty' ? e.n : 'The Quiet Years'; if (PRINTED.has(shown)) { let k = 2; const base = shown; while (PRINTED.has(shown)) { shown = nthName(base, k); k++;
      } } PRINTED.add(shown); md.push(`**${shown} (${e.from}–${e.to})**`); for (const s of evs) md.push('- ' + s);
      if (!evs.length) md.push(e.k === 'empty' ? '- No people held the island any more; only scattered households lived on.' : '- Nothing the songs remember.'); md.push('');
  }
  // ---- the legends
  if (legends.length) {
    md.push('## Legends of the age', '');
    for (const l of legends) {
      const p = l.p; if (!p) continue; const rose = W.facts.find(f => f.verb === 'ascended' && f.actor === p.id);
      const bonds = p.bonds || []; const nm = k => bonds.filter(b => b.kind === k).map(b => P(b.id)).filter(Boolean).map(full);
      const kills = [...new Set(W.facts.filter(f => (f.verb === 'beastSlain' || f.verb === 'beastHunted' || (f.verb === 'legendHunt' && f.win) || (f.verb === 'beastChampion' && f.win))
        && f.actor === p.id && W.beasts[f.beastId] && W.beasts[f.beastId].tier !== 'lesser').map(f => f.beast))];
      const works = (W.workings || []).filter(w => w.by === p.id);
      const died = W.facts.find(f => f.verb === 'legendDied' && f.target === p.id);
      const host = W.facts.find(f => (f.verb === 'hostRaised' || f.verb === 'realmFounded') && f.actor === p.id);
      const bits = [];
      bits.push(`${p.legend === 'hero' ? 'A hero' : 'A villain'}${p.fell ? ' (fallen from a hero in ' + p.fell + ')' : ''}, risen in ${l.y}${rose
        && rose.snap.actor ? ' among ' + rose.snap.actor.faction : ''}.`);
      if (nm('companion').length) bits.push(`Companions: ${nm('companion').join(', ')}.`);
      if (nm('lover').length) bits.push(`Loved ${nm('lover').join(', ')}.`);
      if (nm('rival').length) bits.push(`Rival: ${nm('rival').join(', ')}.`);
      if (kills.length) bits.push(`Killed ${kills.join(', ')}.`);
      const wk = {}; for (const w of works) { const k = w.kind + (w.end === 'done' ? ':d' : ''); (wk[k] = wk[k] || []).push(w);
        } const works2 = Object.values(wk).map(ws => Object.assign({}, ws[ws.length - 1], { n: ws.length }));
      for (const w of works2) bits.push((w.n > 1 ? (w.n === 2 ? 'Twice ' : w.n + ' times ') : '') + `${w.end === 'done' ? (w.n > 1 ? 'worked' : 'Worked') : (w.n > 1 ? 'attempted' : 'Attempted')} ${({ longNight: 'the Long Night', crownBinding: 'the Crown-Binding', deathAside: 'the Death Set Aside', bindLegend: 'the Binding of a Beast', callWinter: 'the Calling of Winter', tremor: 'the Great Tremor', greatWard: 'the Great Ward', turning: 'the Turning', unbinding: 'the Unbinding' })[w.kind] || (W.facts.find(f => f.verb === 'workingBegun' && f.kind === w.kind) || {}).name || 'a great working'} (${({ done: 'finished', broken: 'broken by their enemies', backlash: 'it went wrong', abandoned: 'given up', died: 'cut short by their death', overtaken: 'given up when events overtook it', failed: 'it did not work' })[w.end] || 'still under way'}).`);
      if (host) bits.push(host.verb === 'hostRaised' ? `Raised ${host.fac} in ${host.y}.` : `Founded ${host.fac} in ${host.y}.`);
      const FATE = { beast: 'Killed by a beast', killed: died && died.byName ? 'Killed by ' + died.byName : 'Killed', secret: 'Killed in secret', backlash: 'Died when a working went wrong',
        working: 'Died in the working they finished', curse: 'Came to a bad end', age: 'Died of old age', illness: 'Died of an illness', raid: 'Died in a raid',
        zone: 'Died inside ' + W.zone.zone, rescue: 'Died during a rescue' };
      if (died) { const told = ['beast', 'killed', 'backlash', 'working', 'curse', 'secret'].includes(died.how); const mem = L(died) || '';
        bits.push((FATE[died.how] || 'Died') + ' in ' + (p.died || died.y) + (died.how === 'secret' ? ', by no one knew whom' : '') + '. ' + (told ? mem : mem.replace(/^[^.]*\. /, '')));
        } else bits.push('Still alive in ' + END + '.');
      md.push(`- **${name(p)}.** ${bits.join(' ')}`);
    }
    md.push('');
  }
  // ---- the great beasts
  const named = (W.beasts || []).filter(b => b.tier !== 'lesser' && (b.toll > 0 || b.tier === 'legend'));
  if (named.length) {
    md.push('## Great beasts', '');
    for (const b of named) {
      const fate = b.slainBy ? 'killed by ' + name(P(b.slainBy)) + ' in ' + b.dead : b.dead ? 'gone by ' + b.dead : b.asleep ? 'went back to sleep in ' + b.asleep : 'still about in ' + END;
      md.push(`- **${(b.name || b.kind).replace(/^./,
        c => c.toUpperCase())}**${b.name ? ' (' + (b.tier === 'legend' ? 'a legend' : b.kind) + ')' : ''}, ${(b.dead || b.asleep || END) === b.born ? 'in ' + b.born : b.born + '–' + (b.dead
        || b.asleep || END)}, around ${b.lair}: about ${Math.round(b.toll / 10) * 10} dead${b.named ? ', ' + b.named + ' known by name' : ''}; ${fate}.`);
    }
    md.push('');
  }
  // ---- relics: the new ones in full, the old ones in brief
  const objs = (W.objects || []).filter(o => o.real && o.kind === 'relic');
  if (objs.length) {
    md.push('## Relics', '');
    const holderOf = o => { const hp = P(o.holder);
      return o.sealed ? 'no one: it was sealed away' : o.lostIn ? 'lost in ' + o.lostIn : hp && !hp.died ? full(hp) + ' (' + hp.faction.replace(/^the /,
      '') + ')' : o.holderFac ? o.holderFac : 'no one'; };
    for (const o of objs.filter(o => o.newRelic)) { const moves = o.history.filter(hh => hh.move), rest = o.history.filter(hh => !hh.move);
      const mv = moves.length > 3 ? [{ y: moves[0].y, t: 'changed hands ' + moves.length + ' times between then and ' + moves[moves.length - 1].y }] : moves.map(hh => ({ y: hh.y, t: hh.t,
      by: true })); const hist = [...rest, ...mv].sort((a, b) => a.y - b.y);
      md.push(`- **${o.name.replace(/^./,
      c => c.toUpperCase())}** (new, ${o.made}): ${hist.map(hh => hh.by ? 'by ' + hh.y + ' it ' + hh.t : hh.y === o.made ? hh.t : 'in ' + hh.y + ', ' + hh.t).join('; ').replace(/^./,
      c => c.toUpperCase()).replace(/; ([A-Z])(?=[a-z])/g, (m,
      c) => '; ' + c.toLowerCase())}. ${o.sealed ? (/sealed away\.?$/i.test(hist.length ? hist[hist.length - 1].t : '') ? '' : 'Sealed away in ' + END + '.') : 'Held in ' + END + ' by ' + holderOf(o) + '.'}`.replace(/\. ?$/, '.')); }
    const old = objs.filter(o => !o.newRelic); if (old.length) md.push(`- Older relics: ${old.map(o => o.name + ', held by ' + holderOf(o)).join('; ')}.`);
    md.push('');
  }
  // ---- chronicle: only the largest events
  const takenY = {}; const big = facts.filter(f => (KEY[f.verb] || 0) >= 5 && !(f.verb === 'legendHunt' && !f.win)).filter(f => { if (f.verb !== 'placeTaken') return true;
    const seen = takenY[f.place] != null && f.y - takenY[f.place] < 10; takenY[f.place] = f.y; return !seen; }).map(line).filter(Boolean);
  // who held each town: the changes of hands in one line per town, so a reader can follow the map
  { const HOW = { rose: 'rose and broke away', taken: 'by force', debt: 'for a debt', deed: 'by an old deed', returned: 'given back', granted: 'granted', turned: 'its people went over' };
    const rows = [];
    for (const pl of Object.values(W.places)) {
      const held = pl.held || []; const steps = [];
      const fy = pl.foundedY || pl.founded; if (!held.length && !pl.swallowed && !fy) continue;
      const first = held.length ? held[0].fac : (pl.holder || pl.lastHolder); if (first) steps.push(first.replace(/^the /, '') + (fy ? ` (founded ${fy})` : ''));
      held.forEach((hh, i) => { const nx = i + 1 < held.length ? held[i + 1].fac : (pl.holder || pl.lastHolder);
        if (nx) steps.push(`${nx.replace(/^the /, '')} ${hh.until}${HOW[hh.how] ? ' (' + HOW[hh.how] + ')' : ''}`); });
      if (pl.swallowed) steps.push('swallowed by ' + (pl.swallowedBy || W.zone.zone) + (pl.swallowedY ? ' ' + pl.swallowedY : ''));
      else if (!pl.holder && (held.length || pl.lastHolder)) steps.push('left empty' + (pl.emptiedY ? ' ' + pl.emptiedY : ''));
      if (steps.length > 1) rows.push(`- **${pl.name}:** ${steps.join(' → ')}.`);
    }
    if (rows.length) md.push('## Who held the towns', '', ...rows, ''); }
  // landmarks: what each town is known for in the last year
  { const ls = (W.landmarks || []); const by = {}; for (const l of ls) (by[l.place] = by[l.place] || []).push(l);
    const rows = Object.entries(by).map(([pn, a]) => `- **${pn}:** ${a.map(l => `${l.grand ? '**' + l.name + '**' : l.name}${[l.natural ? 'natural' : '',
      l.state !== 'standing' ? l.state : ''].filter(Boolean).length ? ' (' + [l.natural ? 'natural' : '',
      l.state !== 'standing' ? l.state : ''].filter(Boolean).join(', ') + ')' : ''}${l.built ? ', ' + l.built : ''}`).join('; ')}.`);
    if (rows.length) md.push('## Landmarks', '', ...rows, ''); }
  md.push('## Chronicle (the largest events)', '', ...big.map(s => '- ' + s), '', '---', '', '## Year by year', '');
  return md;
}
module.exports = { summary };
