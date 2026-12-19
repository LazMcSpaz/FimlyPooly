const { danger } = require('./danger.js');
// Phase 4: quests, rumours and the world clock (lean version of claude/quest-system-overview.md, which stays the full design).
// Every concrete want a named person has becomes a quest card: a family (the kind of situation), a giver, a target place,
// two or three ways through of different kinds (each naming a real person or place), sometimes a twist, a hidden truth
// where there is something to find out, endings with their effects, a reward, and a deadline when the world will act.
// Lost things and trails of notes become cards too. Each card is heard about first as a rumour, from someone who would know.
// The clock lists what happens season by season if the player does nothing: feuds take their next step, factions' needs
// fall due, and the cards those events touch close or change. The world waits a little, then moves.
// quests(world) adds o.quests, o.rumours, o.clock and returns a list of problems.
function quests(o) {
  let seed = (o.world || 1) * 92821 + 11; const R = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pk = a => a[Math.floor(R() * a.length)];
  const problems = [], cards = [], rumours = [];
  const live = o.places.filter(p => p.detail);
  const people = live.flatMap(p => p.detail.named.map(n => ({ n, p })));
  const placeOf = name => o.places.find(p => p.name === name) || (o.sites || []).find(x => x.name === name);
  const siteOf = name => (o.sites || []).find(x => x.name === name);
  const grudges = (o.hooks && o.hooks.grudges) || [];
  const SEASONS = ['spring', 'summer', 'autumn', 'winter'];
  const season = k => `${SEASONS[k % 4]} ${450 + Math.floor(k / 4)}`;
  const FAMILY_ = 0; const FAMILY = { clear: 'Threat', 'drive out': 'Threat', 'find proof': 'Dispute', escort: 'Passage', 'find out': 'Investigate', recover: 'Acquire', shame: 'Contest',
    'strike back': 'Reckoning', help: 'Dispute', faction: 'Dispute' };
  const ENDINGS = { Rescue: ['freed', 'ransomed', 'lost'], Restore: ['mended', 'patched', 'left broken'], Threat: ['driven off', 'destroyed', 'bargained with',
    'the town gives up the place'], Dispute: ['the giver\'s side wins', 'the other side wins', 'split by an arbiter', 'it turns to blood'], Passage: ['arrives whole', 'arrives short',
    'lost on the road'], Investigate: ['the culprit named', 'the wrong one blamed', 'buried for a price'], Acquire: ['taken back', 'bought back', 'lost for good'], Contest: ['won fairly',
    'won by a trick', 'lost'], Reckoning: ['justice done', 'blood for blood', 'amends made', 'it festers'] };
  const near = (p, k) => live.filter(q => q !== p).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)).slice(0, k);
  const someone = (p, re) => p.detail.named.find(n => re.test(n.role));
  const mercFor = p => { for (const q of [p, ...near(p, 4)]) { const m = q.detail.named.find(n => /captain of/.test(n.role)); if (m) return { m, q }; } return null; };
  function ways(fam, card, giver, gp, target) { const W = [], site = siteOf(target), occ = site && site.occupant;
    const guide = someone(gp, /hunter|delver|grave-warden|guide|beachcomber|drifter|charcoal/) || near(gp, 3).map(q => someone(q, /hunter|delver|grave-warden|guide|beachcomber/)).find(Boolean);
    const merc = mercFor(gp), inn = someone(gp, /innkeeper/), arb = live.flatMap(q => q.detail.named).find(n => /arbiter/.test(n.role));
    if (fam === 'Threat') { W.push({ kind: 'confront', text: `go to ${target} and fight ${occ ? occ.whoA || occ.who : 'whatever holds it'}` });
      if (guide) W.push({ kind: 'undermine', text: `${guide.full} knows another way into ${target}, for a price`, who: guide.id });
      if (occ && /bandits|deserters|smugglers|witch|robbers|cult/.test(occ.kind)) W.push({ kind: 'bargain', text: `talk ${occ.who} into leaving, with coin or a threat they believe` });
      if (merc) W.push({ kind: 'protect', text: `hire ${merc.m.full}'s company from ${merc.q.name} and let them do it`, who: merc.m.id });
        else W.push({ kind: 'protect', text: site && ['wreck',
        'seacave'].includes(site.type) ? `hire boats and hands in ${gp.name} and go out together` : `raise the young people of ${gp.name} and go in numbers` });
      if (!guide) W.push({ kind: 'undermine', text: `watch ${target} for a few days and learn when it is weakest` }); }
    if (fam === 'Dispute') { const rivalF = card.feud ? card.feud.split(' vs ').find(x => x !== giver.faction) : null;
      const arch = (live.find(q => q.detail.services.some(s => /scribes|archive/.test(s)) && q.faction !== rivalF && q.name !== target) || gp).name;
      W.push({ kind: 'truth', text: arch === target ? `dig up the old record of ${target} in its own hall` : `dig up the old record of ${target} in ${arch}` });
      if (0) W.push({ kind: 'truth', text: `${(live.find(q => q.detail.services.some(s => /scribes|archive/.test(s)) && q.faction !== rivalF) || gp).name}` });
      if (arb) W.push({ kind: 'deal', text: `bring both sides before ${arb.full}`, who: arb.id }); W.push({ kind: 'side', text: `take the giver's side openly and make the other side back down` }); }
    if (fam === 'Passage') { const boat = (o.trade || []).some(t => t.to === gp.name && t.from === target && t.by === 'boat');
      W.push({ kind: 'route', text: boat ? 'sail the outer channel, away from the usual landings' : 'take the long road round, away from the trouble' });
      W.push({ kind: 'force', text: boat ? 'sail with the boat, armed' : 'ride with the carts, armed' }); W.push({ kind: 'cover', text: 'hide it among a dull cargo nobody would rob' });
      if (merc) W.push({ kind: 'arrangement', text: `pay ${merc.m.full}'s company to escort it`, who: merc.m.id }); }
    if (fam === 'Investigate') { if (inn) W.push({ kind: 'question', text: `ask around: ${inn.full} hears everything at the inn`, who: inn.id });
      W.push({ kind: 'examine', text: `go over the ground at ${target}` }); const wit = someone(gp, /saw it/);
      if (wit) W.push({ kind: 'question', text: `find ${wit.full}, who saw it`, who: wit.id }); W.push({ kind: 'provoke', text: `put about a false rumour and see who moves` }); }
    if (fam === 'Acquire') { W.push({ kind: 'take', text: `take it back from ${target}` }); W.push({ kind: 'trade', text: `buy it back, through a fence if need be` });
      if (guide) W.push({ kind: 'deceive', text: `${guide.full} can get you in as someone else`, who: guide.id }); }
    if (fam === 'Contest') { W.push({ kind: 'prepare', text: `find what they are ashamed of first` }); W.push({ kind: 'stakes', text: `raise the stakes in public so they cannot refuse` });
      W.push({ kind: 'edge', text: `bring a witness the town trusts` }); }
    if (fam === 'Reckoning') { W.push({ kind: 'justice', text: `take proof to ${gp.detail.ruler.split(',')[0].replace(/^(a|an|the) /, 'the ')}` });
      W.push({ kind: 'violence', text: `hit them where they live` }); W.push({ kind: 'amends', text: `get them to pay for it, and call it settled` }); }
    // roll 2-3 ways covering at least 2 kinds
    const kinds = [...new Set(W.map(w => w.kind))]; const out = []; for (const k of kinds) { if (out.length >= 3) break; out.push(W.find(w => w.kind === k)); } return out; }
  const twUse = {}; const twist = fam => { const opts = TWISTS[fam].filter(t => t === 'none' || (twUse[t] || 0) < 3); const t = pk(opts.length ? opts : ['none']);
    if (t !== 'none') twUse[t] = (twUse[t] || 0) + 1; return t === 'none' ? null : t; };
  const TWISTS = { Threat: ['the thing at the site was driven there by someone in town', 'the bandits are the town\'s own sons', 'something worse lives deeper in',
    'someone in town has been feeding it', 'it is guarding something', 'none', 'none'], Dispute: ['the other side has the better claim', 'the giver forged part of the record',
    'the arbiter is in someone\'s pocket', 'the place itself wants neither of them', 'none', 'none'], Passage: ['the cargo is not what it says on the bill',
    'the carters are paid by the other side', 'the cargo is wanted by the law', 'none', 'none'], Investigate: ['the culprit is the giver\'s own kin',
    'it was an accident everyone is covering', 'the witness is lying for love', 'none'], Acquire: ['the thing was never theirs', 'whoever holds it needs it to live',
    'there are two of them, and one is false', 'none'], Contest: ['they are right to be angry', 'the giver will cheat if you do not', 'none'], Reckoning: ['the giver started it',
    'the wrong one will pay', 'the one who did it is already dying', 'none'], Rescue: ['the captive does not want to come home', 'the ransom has already been paid once', 'none'] };
  let id = 0; const card = c => { c.id = `q${++id}`; cards.push(c); return c; };

  // 1. every concrete want becomes a card
  for (const { n, p } of people) if (n.wants) { const w = n.wants,
    fam = /^guards on the road/.test(w.text) ? 'Passage' : w.kind === 'faction' ? (/clear|drive|outlaws|hunt|kill/.test(w.text) ? 'Threat' : /recover|find|get back/.test(w.text) ? 'Acquire' : /collect|carry|escort|deliver/.test(w.text) ? 'Passage' : 'Dispute') : FAMILY[w.kind] || 'Dispute', target = w.where || p.name;
    const g = (w.feud && grudges.find(x => `${x.a} vs ${x.b}` === w.feud)) || (n.faction && grudges.find(x => [x.a, x.b].includes(n.faction) && w.text.includes(x.a === n.faction ? x.b : x.a)));
    const T0 = /^guards on the road to /.test(w.text) ? `Guard the road to ${w.text.replace('guards on the road to ',
      '')} for ${n.faction || 'them'}` : /goods traced/.test(w.text) ? `Trace the stolen goods for ${n.faction
      || n.name}` : w.kind === 'strike back' ? (/blow struck back/.test(w.text) ? `Strike a blow for ${n.faction || n.name} that can't be traced back to them` : `Strike back for ${n.faction
      || 'them'}: ${w.text.replace(/^(a |the )/,
      '')}`) : w.kind === 'find out' ? `Find out who did it, for ${n.faction || n.name}` : w.kind === 'recover' ? `Get back what ${n.faction || n.name} lost: ${w.text}` : w.text;
      const c = card({ family: fam, title: T0[0].toUpperCase() + T0.slice(1), giver: n.id, giverName: n.full, town: p.name, target, reward: w.reward, ways: [], feud: w.feud || null });
      if (!c.feud && g) c.feud = `${g.a} vs ${g.b}`;
    c.ways = ways(fam, c, n, p, target);
    const occK = (siteOf(target) || { occupant: {} }).occupant.kind || ''; let tw = twist(fam);
      if (tw && /bandits are/.test(tw) && (!/bandits|robbers/.test(occK) || /former guard|deserter/.test((siteOf(target) || { occupant: {} }).occupant.text))) tw = null;
      if (tw && /feeding it|guarding/.test(tw) && !/creature/.test(occK)) tw = null; c.twist = tw;
    const st = siteOf(target); c.truth = g ? `it began in ${g.arc.beats[0].year}: ${String(g.arc.beats[0].text).replace(/^\d{3,4}: /,
      '')}` : st && st.vignette ? (st.vignette.story.startsWith(st.vignette.remains) ? st.vignette.story : `${st.vignette.remains}: ${st.vignette.story}`) : st ? st.occupant.text : null;
    if (!c.twist && !c.truth) c.truth = pk(['the giver is paying less than the job is worth, and knows it', 'someone in town wants it to fail']);
    c.endings = ENDINGS[fam].map(e => ({ ending: e, effects: effects(fam, e, n, g) })); }
  function effects(fam, e, n, g) { const f = n.faction, other = g ? (g.a === f ? g.b : g.a) : null, E = [];
    if (/trick/.test(e)) { if (f) E.push(`standing with ${f} rises`); E.push(`if it comes out, ${other || 'the loser'} will never forgive it`); return E; }
    if (/giver|won|justice|taken back|arrives whole|driven off|destroyed|culprit named|freed/.test(e)) { if (f) E.push(`standing with ${f} rises`);
      if (other) E.push(`standing with ${other} falls; the feud cools a step`); E.push(`${n.name} becomes a friend`); }
    else if (/other side|lost|wrong one|festers|blood/.test(e)) { if (other) E.push(`the feud between ${g.a} and ${g.b} heats a step`); E.push(`${n.name} remembers who let them down`); }
    else E.push(pk(['both sides grumble, and it holds for now', 'no one is happy, which the elders call fair', 'it is quiet, for a season', 'the giver pays half and calls it even'])); return E; }

  // 2. lost things: someone always wants them. The stake sets the pay (an heir or a crown is worth more than a ring); the rivals named in the record turn cold, and if none are named, no one is said to
  const stakeOf = (L, P) => { const f = o.factions.find(x => x.name === P.faction) || {};
    return Math.min(3, (/heir|crown|seal|deed|charter|regalia/.test(L.what) ? 2 : 0) + ((f.strength || 1) >= 3 ? 1 : 0)); };
  const rivalsOf = (L, P) => { const r = L.wantedBy.flatMap(w => w.split(/ and /)).map(x => x.trim()).filter(x => x && !x.startsWith(P.faction));
    return r.length ? [`${r.join(', ')} ${r.length > 1 || /^(the )?\w+s\b/.test(r[0]) && !/^every /.test(r[0]) ? 'turn' : 'turns'} cold`] : []; };
  for (const L of (o.hooks && o.hooks.lost) || []) { const at = L.lastKnown.replace(/ \(secretly.*$/, ''); const wantF = (L.wantedBy[0] || '').replace(/,.*$/, '').replace(/^the /, 'the ');
    const holderP = live.find(p => p.seat && L.wantedBy.some(w => w.startsWith(p.faction))) || live[0]; const giver = holderP.detail.named[0];
    const secret = /secretly/.test(L.lastKnown);
    const c = card({ family: 'Acquire', title: `Recover ${L.what}`, giver: giver.id, giverName: giver.full, town: holderP.name, target: secret ? `somewhere no one knows (truly: ${at})` : at,
      reward: Math.round((60 + danger((o.sites || []).find(x => x.name === at) || {}).value * .8 + R() * 40) * (1 + .5 * stakeOf(L, holderP))), ways: [] }); c.lost = true;
      c.whenLateOwn = secret ? `the keepers learn someone is asking, and move ${L.what.replace(/:.*$/, '')} somewhere harder to find` : `someone else reaches ${at} first`;
    c.ways = ways('Acquire', c, giver, holderP, at); c.truth = secret ? L.how : `last seen at ${at}: ${L.how}`;
      c.twist = secret ? 'it was never lost: the Roduro order has kept it all along' : null;
      c.endings = ENDINGS.Acquire.map(e => ({ ending: e, effects: /taken|bought/.test(e) ? [`${holderP.faction} owes you`, ...rivalsOf(L, holderP)] : ['the trail goes cold'] })); }

  // 3. trails of notes: found, not given; they lead from a calm place to a hostile one
  for (const t of o.trails || []) { const s0 = siteOf((o.sites || []).find(x => x.id === t.sites[0]) ? (o.sites.find(x => x.id === t.sites[0]).name) : ''),
    end = o.sites.find(x => x.id === t.sites[t.sites.length - 1]);
    if (!s0 || !end) continue; card({ family: 'Investigate', stops: t.sites.map(i => o.sites.find(x => x.id === i).name), title: `Follow ${t.who}'s notes`, giver: null,
      giverName: `found at ${s0.name}`, town: s0.nearTown, target: end.name, reward: 30 + t.sites.length * 15, payoff: [t.payoff,
      ...(end.loot || []).map(l => l.item)].filter(Boolean).join('; ') || 'what lies at the end', ways: [{ kind: 'follow',
      text: `read each note and go where it points: ${t.sites.map(i => o.sites.find(x => x.id === i).name).join(' → ')}` }, { kind: 'question',
      text: `ask in ${s0.nearTown || 'the nearest town'} who ${t.who.replace(/^an? /, 'the ')} was` }], truth: t.why, twist: null, endings: [{ ending: 'found what they were after',
      effects: ['the payoff is yours'] }, { ending: 'turned back', effects: [] }] }); }

  // 3b. every town has something to do: a local job from the town's own people and ground
  for (const p of live.filter(p => p.tier !== 'village')) { if (cards.some(c => c.town === p.name)) continue; const d = p.detail, N = d.named;
    const owed = N.find(n => n.ties.some(t => /is owed money by/.test(t))), rival = N.find(n => n.ties.some(t => /old rival of/.test(t))),
      site = (o.sites || []).find(x => d.nearby.includes(x.name)), hard = d.sourced.find(x => x.from);
    let c;
    if (owed) { const debtor = owed.ties.find(t => /is owed money by/.test(t)).replace('is owed money by ', '');
      c = card({ family: 'Reckoning', title: `Get ${debtor} to pay what they owe ${owed.name}`, giver: owed.id, giverName: owed.full, town: p.name, target: p.name,
      reward: 15 + Math.round(R() * 20) });
      c.ways = [{ kind: 'justice', text: N[0]
      && N[0].name === debtor ? 'take it before the whole circle of elders, since the debtor sits at its head' : `take it to ${d.ruler.split(',')[0].replace(/^(a|an|the) /, 'the ')}` },
      { kind: 'amends', text: `find ${debtor} work enough to pay it off` }, { kind: 'violence', text: `lean on ${debtor} until the money turns up` }];
      c.truth = pk([`${debtor} cannot pay: the money went to someone worse`, `${owed.name} lent it knowing ${debtor} could not repay, and wants the house instead`]); }
    else if (site) { const who = pk(['a herder', 'a girl sent for firewood', 'the miller\'s son', 'two charcoal burners']);
      c = card({ family: 'Investigate', title: `Find out what happened to ${who} who went toward ${site.name}`, giver: N[0].id, giverName: N[0].full, town: p.name, target: site.name,
      reward: 20 + Math.round(R() * 25) }); c.ways = ways('Investigate', c, N[0], p, site.name); c.truth = `${site.occupant.text}`; }
    else if (rival) { const r2 = rival.ties.find(t => /old rival of/.test(t)).replace('old rival of ', '');
      c = card({ family: 'Contest', title: `Help ${rival.name} beat ${r2} at the market-day contest`, giver: rival.id, giverName: rival.full, town: p.name, target: p.name,
      reward: 15 + Math.round(R() * 15) }); c.ways = ways('Contest', c, rival, p, p.name); c.truth = `${r2} has been cheating for years, and ${rival.name} knows how`; }
    else if (hard) { c = card({ family: 'Passage', title: `Bring the ${({ smithy: 'ironwork', market: 'market goods', milling: 'flour' })[hard.what] || hard.what} through from ${hard.from}`,
      giver: N[0].id, giverName: N[0].full, town: p.name, target: hard.from, reward: 20 + hard.miles }); c.ways = ways('Passage', c, N[0], p, hard.from);
      c.truth = 'the last load never arrived, and no one has asked why'; }
    else { c = card({ family: 'Restore', title: `Mend ${d.landmark.replace(/^the /, 'the ')}`, giver: N[0].id, giverName: N[0].full, town: p.name, target: p.name, reward: 25 });
      c.ways = [{ kind: 'craft', text: 'do the work alongside the town\'s own hands' }, { kind: 'gather', text: `fetch what is needed from ${near(p, 1)[0].name}` }, { kind: 'persuade',
      text: 'get the old houses to pay for it between them' }]; c.truth = 'it did not break by itself'; }
    const fam = c.family; c.twist = null;
      c.endings = (ENDINGS[fam] || ['done', 'failed']).map(e => ({ ending: e,
      effects: /fail|lost|festers|wrong/.test(e) ? ['the town remembers'] : [`${c.giverName.split(' ')[0]} becomes a friend`] })); }
  ENDINGS.Restore = ENDINGS.Restore || ['mended', 'patched', 'left broken'];

  // 3c. rescue: sites where someone is held become Rescue cards from the nearest town
  for (const x of (o.sites || []).filter(x => /captive|ransom|prisoner/.test(x.occupant.text + JSON.stringify(x.vignette || '')))) { const p = live.find(q => q.name === x.nearTown)
    || near({ x: x.x, y: x.y }, 1)[0]; if (!p) continue; const kin = p.detail.named[p.detail.named.length - 1];
    const c = card({ family: 'Rescue', title: `Bring home the one held at ${x.name}`, giver: kin.id, giverName: kin.full, town: p.name, target: x.name,
      reward: Math.round(danger(x).value * .9 + 20 + R() * 20) });
      c.ways = [{ kind: 'force', text: `storm ${x.name}` }, { kind: 'stealth', text: `get in at night and out before they count` }, { kind: 'price',
      text: `pay the ransom, if it can be raised in ${p.name}` }]; c.truth = x.occupant.text; c.twist = twist('Rescue');
      { const N = require('./canon/names.json'), g = R() < .5 ? 'Male' : 'Female', pool = (N[kin.people] || N.Roduro).filter(q => q.g === g || q.g === 'Either'),
      nm = pool[Math.floor(R() * pool.length)].n;
      const kinWord = kin.age > 45 ? (g === 'Male' ? 'son' : 'daughter') : kin.age > 25 ? (R() < .5 ? (g === 'Male' ? 'husband' : 'wife') : (g === 'Male' ? 'brother' : 'sister')) : (g === 'Male' ? 'brother' : 'sister'); c.captive = { name: nm[0].toUpperCase() + nm.slice(1), kin: kinWord, gender: g }; c.title = `Bring home ${kin.name}'s ${kinWord}, ${c.captive.name}, held at ${x.name}`; } c.endings = ENDINGS.Rescue.map(e => ({ ending: e, effects: e === 'lost' ? [`${kin.name} blames you`] : [`${kin.name} becomes a friend`, ...(e === 'ransomed' ? ['the captors grow bolder'] : [])] })); }
  // no duplicates: one card per title, target and town (the same feud beat or supply run is offered once per town)
  { const seen = new Set(); for (let i = cards.length - 1; i >= 0; i--) { const k = cards[i].title + '|' + cards[i].target + '|' + cards[i].town; if (seen.has(k)) cards.splice(i, 1);
    else seen.add(k); } }
  // one paid job to clear any one place: if several towns want the same site cleared, the best-paying offer stands
  { const best = new Map(); for (const c of cards) if (c.family === 'Threat' && c.reward) { const b = best.get(c.target); if (!b || c.reward > b.reward) best.set(c.target, c); }
    for (let i = cards.length - 1; i >= 0; i--) { const c = cards[i]; const rescued = cards.some(o2 => o2.family === 'Rescue' && o2.target === c.target);
      if (c.family === 'Threat' && c.reward && (best.get(c.target) !== c || rescued) && cards.some(o2 => o2 !== c && o2.town === c.town)) cards.splice(i, 1); } }

  // 4. rumours: each card is heard first from someone who would know, in its town and the next one over
  for (const c of cards) { const p = live.find(q => q.name === c.town); if (!p) continue;
    const src = [someone(p, /innkeeper/) || p.detail.named.find(n => n.id !== c.giver), near(p, 999).map(q => someone(q, /innkeeper|trader/)).find(Boolean)].filter(Boolean).slice(0, 2);
    for (const s of src) rumours.push({ about: c.id, who: s.full, where: s.place,
      says: c.giver ? `${c.giverName.split(' ')[0]} in ${c.town} is looking for help: ${c.title[0].toLowerCase() + c.title.slice(1)}${c.reward ? `, and paying ${c.reward > 100 ? 'well' : 'something'}` : ''}` : `people say there are papers out at ${c.giverName.replace('found at ', '')} that someone ought to read` });
    c.heardFrom = src.map(s => `${s.full} at ${s.place}`); }

  // 5. the clock: what happens if no one acts, season by season, and what it changes
  const clock = []; const fac = n => o.factions.find(f => f.name === n) || { strength: 2 };
  const fit = (k, text) => { if (/spring moot|spring/.test(text)) while (k % 4 !== 0) k++; if (/after the harvest|harvest|autumn/.test(text)) while (k % 4 !== 2) k++;
    if (/before winter/.test(text)) while (k % 4 === 3) k++; return k; };
  const CHANGE = (g, next) => { const A = g.arc && g.arc.next ? next : '', a = fac(g.a), b = fac(g.b), win = (a.strength || 1) >= (b.strength || 1), town = g.arc.target;
    if (/march on|move on|take |strike at|loose on/.test(A)) return win ? [{ place: town, change: `${town} falls to ${g.a}; its people pay ${g.a} now` }, { faction: g.b,
      change: 'loses men and face' }] : [{ place: town, change: `${g.a} are thrown back from ${town}; the walls are scarred` }, { faction: g.a, change: 'loses men and face' }];
    if (/market/.test(A)) return [{ place: town, change: `${town}'s market burns; prices there rise by a third for a season` }];
    if (/ferry|harbour|fish/.test(A)) return [{ place: town, change: `${town} goes short of fish; its people grow hungry and angry with ${g.b}` }];
    if (/debts/.test(A)) return [{ faction: g.b,
      change: (b.strength || 1) >= 3 ? 'loses a season\'s revenue to called-in debts, and its creditors grow bold' : 'is ruined by called-in debts; its people go unpaid' }];
    if (/disappear/.test(A)) return [{ place: town, change: `two of ${g.b}'s people in ${town} are never seen again` }];
    if (/drive .* out of/.test(A)) return [{ place: town, change: `${g.b} are driven out of ${town}` }];
    return [{ faction: `${g.a} and ${g.b}`, change: 'the feud heats a step' }]; };
  for (const g of grudges) { if (!g.arc) continue; const nx = g.arc.next.split(';')[0]; const k = fit(g.heat === 3 ? 2 : g.heat === 2 ? 3 + Math.floor(R() * 2) : 6 + Math.floor(R() * 4), nx);
    clock.push({ k, what: nx, why: `${g.a} vs ${g.b}`, feud: `${g.a} vs ${g.b}`, changes: CHANGE(g, nx), closes: [] }); }
  for (const x of (o.hooks && o.hooks.pressures) || []) { const by = +String(x.by).replace(/\D/g, ''); if (!by) continue; const k = Math.max(2, (by - 450) * 4 + 2); const f = fac(x.faction);
    clock.push({ k, what: `time runs out for ${x.faction} to ${x.needs.replace(/;.*$/, '')}`, why: x.faction, faction: x.faction, changes: [{ faction: x.faction,
      change: (f.strength || 1) >= 2 ? 'does it alone, badly: someone innocent pays for it' : 'cannot do it, and loses face with its own people' }], closes: [] }); }
  clock.sort((a, b) => a.k - b.k);
  // every card gets a deadline: its feud's or faction's event if it has one, otherwise one that fits the job
  for (const c of cards) { const gv = people.find(q => q.n.id === c.giver);
    const ev = c.lost ? null : clock.find(e => (c.feud && e.feud === c.feud) || (gv && e.faction && gv.n.faction === e.faction && gv.n.wants && gv.n.wants.kind === 'faction'));
    const own = { Threat: 3 + Math.floor(R() * 4), Passage: 1 + Math.floor(R() * 2), Rescue: 2, Investigate: 4 + Math.floor(R() * 4),
      Acquire: 6 + Math.floor(R() * 6) }[c.family] ?? 4 + Math.floor(R() * 6);
    const k = ev ? Math.max(1, ev.k - (ev.k > 1 ? 1 : 0)) : own; c.deadline = season(Math.max(1, k)); if (ev) ev.closes.push(c.id);
      c.whenLate = c.whenLateOwn ? c.whenLateOwn : ev ? ev.what : { Threat: 'it takes someone else', Passage: 'the load goes without you, and arrives short',
      Rescue: 'the captive is moved, or worse', Investigate: 'the trail goes cold', Acquire: 'someone else gets there first' }[c.family] || 'the giver stops waiting'; }
  for (const e of clock) e.season = season(e.k);

  // checks
  for (const c of cards) { if (c.ways.length < 2 || new Set(c.ways.map(w => w.kind)).size < 2) problems.push(`${c.id} ${c.title} has fewer than two kinds of way through`);
    if (!c.truth && !c.twist) problems.push(`${c.id} is a blank card`); if (c.giver && !people.some(q => q.n.id === c.giver)) problems.push(`${c.id} giver missing`);
    const tgt = c.target.replace(/^somewhere no one knows \(truly: |\)$/g, ''); if (!placeOf(tgt) && !/Highcrossing/.test(tgt)) problems.push(`${c.id} target ${c.target} is not a real place`);
    if (c.giver && (!c.heardFrom || !c.heardFrom.length)) problems.push(`${c.id} has no rumour`); }
  for (const p of live.filter(p => p.tier !== 'village')) if (!cards.some(c => c.town === p.name)) problems.push(`${p.name} has no quest`);
  o.quests = cards; o.rumours = rumours; o.clock = clock.map(({ k, ...e }) => e);
  // never-happen rules (methodology H4): no 'no one' in endings; a lost heirloom or charter pays at least as well as the giver's own errands
  for (const c of cards) for (const e of c.endings || []) for (const f of e.effects || []) if (/\(no one\)/.test(f)) problems.push(`${c.id}: an ending names no one`);
  for (const c of cards.filter(c => c.lost)) { const g = people.find(q => q.n.id === c.giver);
    if (g && g.n.wants && g.n.wants.reward > c.reward && /heir|crown|charter|deed/.test(c.title)) problems.push(`${c.id} pays less than the giver's smaller errand`); }
  for (const c of cards) if (/^spring 450$/.test(c.deadline)) problems.push(`${c.id} is already due`);
  return problems;
}
module.exports = { quests };
