// Narrative quests: drawn from the world (its heroes, outlaws, trade, places and old events) but set in the present,
// with new situations the history never recorded. Anything said about the PAST must come from the log; the present-day
// situation is invented, and says so in its own terms (a band on the road now, a load to move this season).
// Each quest rolls a size: small (straight, 2-3 steps), medium (one turn, 3-5 steps) or large (two turns, 5-7 steps),
// and offers different approaches (force, stealth, talk, coin) with their own difficulty.
module.exports = function narrative(C) {
  const { ST, LOG, W, P, NOW, live, inGame, adult, npc, watcher, keeps, rank, isLeader, kinOf, he, him, his, He, first, cap, num, ago, SEASON, peo, by, fresh, used, rel, placeOf, TOWNS, miss } = C;
  const out = []; let qn = 0;
  const hash = s => [...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
  const roll = (key, n) => hash(ST.seed + ':' + key) % n;
  const SIZE = ['small', 'medium', 'large'];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const site = n => W.sites.find(x => x.name === n), town = n => placeOf(n);
  const named = t => (town(t) || { detail: { named: [] } }).detail.named;
  const role = (t, re) => named(t).find(n => re.test(n.role) && !/^sim-/.test(n.id));
  const facPeople = f => ((ST.factions || []).find(x => x.name === f) || {}).people;
  const leaderOf = f => { const fx = (ST.factions || []).find(x => x.name === f); return fx && fx.leader && fx.leader.alive ? live(fx.leader.id) : null; };
  const nameOf = id => P[id] ? P[id].full : (LOG.find(t => t.actor === id && t.snap && t.snap.actor) || { snap: { actor: { name: 'someone' } } }).snap.actor.name;
  const descendants = id => { const outv = []; let gen = [id]; for (let g = 0; g < 3; g++) { gen = gen.flatMap(x => (P[x] && P[x].children) || []); outv.push(...gen); } return outv; };
  const pay = (base, size) => Math.round(base * [1, 1.8, 2.8][size]);
  const DC = (size, k = 0) => [12, 14, 16][size] + k;

  // ======== recover a hero's relic ========
  const ITEM = { Qotiro: 'Forgeiron sword', Roduro: 'Ringstone shield', Horaro: 'harpoon', Tadoro: 'walking staff' };
  for (const r of LOG.filter(t => t.verb === 'risen' && t.why && t.why[0])) {
    if (out.filter(q => q.premise === 'relic').length >= 2) break;
    const id = r.actor; if (live(id)) continue; // the hero must be dead
    const hp = P[id], hname = hp ? hp.full : r.snap && r.snap.actor && r.snap.actor.name; if (!hname) continue;
    const hfac = r.fac, people = hp ? hp.people : facPeople(hfac); if (!people || !ITEM[people]) continue;
    const death = LOG.find(t => (t.verb === 'died' && t.actor === id) || (t.verb === 'legendDied' && t.target === id));
    const item = `${hname.split(' ')[0]}'s ${ITEM[people]}`, hn = hname.split(' ')[0];
    // who wants it: a living descendant in the province, else the hero's faction
    const heir = descendants(id).map(live).find(p => p && adult(p) && inGame(p.id) && !used.has(p.id)) || null;
    const G = heir || leaderOf(hfac); if (!G || !inGame(G.id) || used.has(G.id)) continue;
    // where it is now: a hall that later fell to another faction (it hangs there as a trophy), or robbers near where the hero died
    const homeTaken = LOG.find(t => t.verb === 'placeTaken' && t.place === r.place && t.y > (death ? death.y : r.y) && t.fac !== hfac && TOWNS.has(t.place));
    const holderNow = homeTaken && leaderOf(homeTaken.fac);
    const robSite = W.sites.filter(x => ['robbers', 'bandits', 'scavengers'].includes(x.occupant && x.occupant.kind) && (death && death.place ? dist(x, town(death.place) || x) < 25 : x.nearTown === r.place)).sort((a, b) => hash(a.name) - hash(b.name))[0];
    const where = holderNow && inGame(holderNow.id) && !used.has(holderNow.id) ? 'trophy' : robSite ? 'robbers' : null; if (!where) continue;
    const size = roll('relic' + id, 3), qid = 'n' + (++qn);
    const gid = npc(G.id, heir ? rank(G).label : rank(G).label, isLeader(G) ? 'hall' : 'a home'); if (!gid) continue; used.add(G.id);
    const kinw = heir ? (rel(P[id] || {}, G) || (P[(G.parents || [])[0]] && (P[(G.parents || [])[0]].parents || []).includes(id) ? 'grandparent' : 'ancestor')) : null;
    const giverBeats = {
      trouble: heir ? `My ${kinw === 'grandparent' ? (hp && hp.sex === 'F' ? 'grandmother' : 'grandfather') : kinw === 'ancestor' ? 'ancestor' : kinw}, ${hname}, ${r.why[0]} in ${r.y}. ${hp && hp.sex === 'F' ? 'Her' : 'His'} ${ITEM[people]} should have stayed with our family. It didn't.` : `${hname} ${r.why[0]} in ${r.y}, for ${hfac}. ${(hp && hp.sex === 'F') ? 'Her' : 'His'} ${ITEM[people]} belongs with ${hfac}, and we don't have it.`,
      aside: death ? `${hn} died${death.how === 'killed' ? ' fighting' : ''} at ${death.place || 'home'} in ${death.y}.${where === 'trophy' ? ` ${cap(homeTaken.fac)} took ${homeTaken.place} in ${homeTaken.y}, and the ${ITEM[people]} was in the hall there. It still is, as far as I know. They hang it on the wall.` : ` The ${ITEM[people]} was buried with ${hn}. Last season someone dug the grave open.`}` : `${where === 'trophy' ? `${cap(homeTaken.fac)} took ${homeTaken.place} in ${homeTaken.y}, and the ${ITEM[people]} was in the hall there.` : `Someone has dug up the grave and taken it.`}`,
      ask: `Bring the ${ITEM[people]} back to me. I don't much care how. I'll pay {pay}.`,
      why: fresh('rw' + G.id, [`Because nobody in my family can walk into ${where === 'trophy' ? homeTaken.place : 'that country'} and come out again.`, `Because I'm too old to do it myself, and my children have other worries.`, `Because a stranger can go where we can't.`]),
      where: where === 'trophy' ? `It's in the hall at ${homeTaken.place}. ${cap(homeTaken.fac)} hold it now; ${holderNow.full} heads them.` : `Whoever took it is likely holed up at ${robSite.name}. ${cap(robSite.occupant.text)}.`,
      accept: `Thank you.`, refuse: `Then it stays where it is, for now.`, wait: `Any news of the ${ITEM[people]}?`, more_yes: `All right.`, more_no: `That's what it's worth to me.`,
      'done.returned': `(${first(G)} turns it over in ${his(G)} hands.) ${hn}'s ${ITEM[people]}. Thank you. It will stay in the family now.`,
      'done.left': `So it stays where it is. I suppose I knew it would.`, 'done.never_found': `Then it's gone.` };
    const stages = [];
    if (where === 'trophy') {
      const hid = npc(holderNow.id, rank(holderNow).label, 'hall'); if (!hid) continue; used.add(holderNow.id);
      if (size >= 1) { const w = watcher(homeTaken.place); if (w) stages.push({ kind: 'talk', who: w.id, town: homeTaken.place, ask: `I'm told ${hn}'s ${ITEM[people]} hangs in the hall here.`, tell: [`It does, over the long table. ${cap(homeTaken.fac)} show it to every visitor: the ${ITEM[people]} of the ${people === 'Roduro' ? 'Roduro' : peo({ people })} who ${r.why[0]}, taken when they took ${homeTaken.place}. ${holderNow.full} won't part with it cheaply.`, size === 2 ? `If you mean to take it some other way, the hall is empty at night except for one old door-warden.` : `If you want it, you'll have to ask ${him(holderNow)}.`], gives: 'scouted' }); }
      stages.push({ kind: 'talk', who: hid, town: homeTaken.place, ask: `I've come for ${hn}'s ${ITEM[people]}. ${first(G)} of ${G.house ? 'the ' + G.house + ' House' : G.faction} wants it home.`,
        open: [by(holderNow, { blunt: `It was won fairly, when ${homeTaken.fac} took ${homeTaken.place} in ${homeTaken.y}. It stays on our wall.`, guarded: `Everything in this hall belongs to ${homeTaken.fac}. That includes the ${ITEM[people]}.`, warm: `I can see why they'd want it. But it's been on our wall for ${num(NOW - homeTaken.y)} years.` })],
        options: [{ label: `Pay for it (${pay(60, size)} coin)`, approach: 'coin', gives: 'item' }, { label: `Persuade ${him(holderNow)}: a hero's ${ITEM[people]} belongs with the family`, approach: 'talk', check: ['grace', DC(size)], gives: 'item', fail: `No. Don't ask again.` },
          size >= 1 ? { label: `Come back at night and take it`, approach: 'stealth', check: ['finesse', DC(size, 1)], needs: size === 2 ? ['scouted'] : [], gives: 'item', risk: `standing with ${homeTaken.fac} falls if you're caught` } : null].filter(Boolean) });
      if (size === 2) stages.push({ kind: 'talk', who: hid, town: homeTaken.place, needs: ['item'], when: 'if you took it by stealth', ask: '(on your way out of town)', tell: [`(${first(holderNow)}'s people stop you at the gate.) ${cap(homeTaken.fac)} will remember this. ${first(G)}'s house will hear from us.`], turn: 'the theft is noticed: the quarrel between the two houses becomes yours' });
    } else {
      const foe = robSite.occupant;
      if (size >= 1) { const w = watcher(r.place) || watcher(death && death.place); if (w) stages.push({ kind: 'talk', who: w.id, town: w.place || r.place, ask: `Someone dug open ${hn}'s grave last season. Did you see anything?`, tell: [`I saw lights on the hill one night, and in the morning the stones were moved. Whoever it was went off toward ${robSite.name}. ${cap(foe.text)}.`], gives: 'trail' }); }
      stages.push({ kind: 'site', site: robSite.name, needs: size >= 1 ? ['trail'] : [], foe: `${foe.whoA || foe.who}`, arrive: [`${cap(foe.text)}.`],
        options: [{ label: 'Fight your way in', approach: 'force', fightSize: size, gives: 'item' }, { label: 'Slip in while they sleep and take it', approach: 'stealth', check: ['finesse', DC(size)], gives: 'item' }, { label: `Offer to buy it back (${pay(40, size)} coin)`, approach: 'coin', gives: size === 2 ? 'sold' : 'item' }] });
      if (size === 2) { const fence = W.places.filter(p => p.name !== r.place && TOWNS.has(p.name)).sort((a, b) => dist(a, robSite) - dist(b, robSite))[0], fn = fence && role(fence.name, /trader|merchant/); if (fence && fn) stages.push({ kind: 'talk', who: fn.id, town: fence.name, needs: ['sold'], turn: 'the robbers already sold it on', ask: `You bought a ${ITEM[people]} from the people at ${robSite.name}.`, tell: [`I did, and I paid good coin for it. I didn't know whose it was. If it's a hero's, I'll want my money back, at the least.`], options: [{ label: `Pay what ${fn.gender === 'Female' ? 'she' : 'he'} paid (${pay(40, size)} coin)`, approach: 'coin', gives: 'item' }, { label: `Shame ${fn.gender === 'Female' ? 'her' : 'him'} into handing it over`, approach: 'talk', check: ['grace', DC(size)], gives: 'item' }] }); }
    }
    out.push({ id: qid, premise: 'relic', size: SIZE[size], family: 'Acquire', title: `Bring home ${hn}'s ${ITEM[people]}`, giver: gid, giverName: G.full, town: G.place, reward: pay(50, size), deadline: null,
      scenes: { giver: { beats: giverBeats } }, stages, report: [{ ending: 'returned', label: `"Here it is."`, needs: ['item'] }, { ending: 'left', label: `"It's staying where it is."`, needs: [] }],
      endings: [{ ending: 'returned', effects: [`standing with ${G.faction} rises`] }, { ending: 'left', effects: [] }], sources: [r.id, death && death.id, homeTaken && homeTaken.id].filter(Boolean),
      truth: where === 'trophy' ? `kept as a trophy in the hall at ${homeTaken.place} since ${homeTaken.y}` : `taken from the grave by ${robSite.occupant.who} at ${robSite.name}${size === 2 ? ', who sold it on' : ''}` }); }

  // ======== clear an outlaw camp ========
  const camps = W.sites.filter(x => ['bandits', 'deserters', 'smugglers'].includes(x.occupant && x.occupant.kind) && x.nearTown && TOWNS.has(x.nearTown));
  const exiles = LOG.filter(t => t.verb === 'exiled' && live(t.target) && adult(live(t.target)) && !used.has(t.target) && !inGame(t.target));
  for (const x of camps.sort((a, b) => hash(a.name) - hash(b.name))) {
    if (out.filter(q => q.premise === 'outlaws').length >= 3) break;
    const T = x.nearTown, route = (W.trade || []).find(r => r.from === T || r.to === T);
    const giverN = role(T, /trader|merchant/) || role(T, /eldest|speaker|ruler|head/) || watcher(T); if (!giverN || used.has(giverN.id)) continue;
    const size = roll('camp' + x.name, 3), qid = 'n' + (++qn), foe = x.occupant;
    // a leader with a history: a living exile, if one has not been placed in a town yet
    const ex = size >= 1 ? exiles.find(t => !used.has(t.target)) : null, L = ex && live(ex.target);
    if (L) used.add(L.id);
    const exiler = ex && live(ex.actor) && inGame(ex.actor) && !used.has(ex.actor) ? live(ex.actor) : null;
    const refused = ex && LOG.find(t => t.verb === 'pardonRefused' && t.target === L.id);
    used.add(giverN.id);
    const loads = route ? `${route.goods} ${route.from === T ? 'going out to ' + route.to : 'coming in from ' + route.from}` : 'carts on the road';
    const giverBeats = {
      trouble: `${cap(foe.whoA || foe.who)} ${/^a /.test(foe.whoA || '') ? 'has' : 'have'} set up at ${x.name}, near the road. ${cap(foe.text)}. They've been stopping the ${loads}.`,
      aside: route ? `That road carries ${route.often === 'every week' ? 'a load every week' : route.often === 'every month' ? 'loads every month' : 'our trade'}. ${route.risk ? `It already ${route.risk.replace(/^runs/, 'runs')}, so we have troubles enough.` : ''}` : `Nobody walks that way alone any more.`,
      ask: `Get rid of them, one way or another. I'll pay {pay}.`,
      why: fresh('ow' + giverN.id, [`Because the town watch won't go past the last farm.`, `Because every week they stay, the price of everything goes up.`, `Because you look like you've done this kind of thing before.`]),
      where: `${x.name} is ${dist(town(T), x) < 8 ? 'close, along the road' : 'some way out along the road'}.${L ? ` They say their leader is ${L.full}, who was exiled from ${ex.fac} in ${ex.y}.` : ''}`,
      accept: `Good.`, refuse: `Then the carters will keep paying them.`, wait: `Are they still out there?`, more_yes: `All right.`, more_no: `That's all the traders put in.`,
      'done.destroyed': `It's done, then. The carters can go out again. Thank you.`, 'done.driven_off': `Gone? Good. Let's hope they stay gone.`, 'done.pardoned': `${L ? `${first(L)} pardoned? I'd never have believed it. ` : ''}Well, the road's clear. That's what I paid for.`, 'done.never': `Then nothing's changed.` };
    const stages = [];
    if (size >= 1) { const carter = named(T).find(n => n.id !== giverN.id && !/^sim-/.test(n.id) && /carter|carrier|merchant|trader|innkeeper/.test(n.role)) || named(T).find(n => n.id !== giverN.id && !/^sim-/.test(n.id));
      if (carter && carter.id !== giverN.id) stages.push({ kind: 'talk', who: carter.id, town: T, ask: `You've been stopped on the road to ${x.name}?`, tell: [`Twice. They take a share and let you go, mostly. ${foe.kind === 'deserters' ? `They march like soldiers, and they keep a lookout on the high ground.` : `There's a lookout where the road bends; you can't get close without them seeing.`}${L ? ` Their leader talks like someone who used to give orders in a hall. ${He(L)} asked me once whether ${ex.actor && P[ex.actor] ? P[ex.actor].full : 'the one who exiled ' + him(L)} was still alive.` : ''}`], gives: 'scouted' }); }
    stages.push({ kind: 'site', site: x.name, foe: foe.whoA || foe.who, arrive: [`${cap(foe.text)}.`],
      options: [{ label: 'Attack the camp', approach: 'force', fightSize: size, gives: 'cleared', ends: 'destroyed' },
        { label: 'Call out the leader and tell them to leave', approach: 'talk', check: ['might', DC(size)], gives: 'cleared', ends: 'driven_off' },
        size >= 1 ? { label: 'Get past the lookout and set their stores on fire', approach: 'stealth', check: ['finesse', DC(size, size >= 1 ? 0 : 2)], needs: ['scouted'], gives: 'cleared', ends: 'driven_off' } : null,
        L ? { label: `Talk with ${first(L)}`, approach: 'talk', gives: 'story' } : null].filter(Boolean) });
    const extraEnds = [];
    if (!L && size >= 1) { const t = foe.text, other = named(T).find(n => n.id !== giverN.id && !/^sim-/.test(n.id) && !stages.some(st => st.who === n.id));
      const war = LOG.filter(f => ['siegeFailed', 'placeTaken', 'raid'].includes(f.verb) && f.y >= NOW - 25 && (f.fac === (town(T) || {}).faction || f.tfac === (town(T) || {}).faction)).pop();
      const sacked = LOG.filter(f => f.verb === 'guardsDismissed' && f.fac === (town(T) || {}).faction && f.y >= NOW - 20).pop();
      if (/young toughs/.test(t) && other) { stages.push({ kind: 'talk', who: other.id, town: T, turn: 'the outlaws are the town\'s own young people', ask: `I hear the people at ${x.name} are from here.`, tell: [`(${other.name} lowers ${other.gender === 'Female' ? 'her' : 'his'} voice.) My ${['son', 'daughter', 'nephew'][roll('k' + x.name, 3)]} is one of them. They're bored and stupid, not wicked. If you go out there with a blade, please bring them home instead.`], gives: 'plea' });
        stages[stages.length - 2].options.push({ label: 'Shame them into coming home', approach: 'talk', check: ['grace', DC(size, -1)], needs: ['plea'], gives: 'home', ends: 'sent_home' }); extraEnds.push({ ending: 'sent_home', label: '"They\'ve come home. Go easy on them."', needs: ['home'], line: `Home? All of them? Well. Their parents can deal with them.` }); }
      else if (/captive/.test(t)) { stages[stages.length - 1].turn = 'they are holding a captive'; stages[stages.length - 1].arrive.push(`A ${['carter', 'herder', 'trader'][roll('c' + x.name, 3)]} from ${T} is tied up at the back of the camp. They want ${pay(30, size)} coin for ${roll('g' + x.name, 2) ? 'her' : 'him'}.`); stages[stages.length - 1].options.push({ label: `Pay the ransom (${pay(30, size)} coin) and walk the captive home`, approach: 'coin', gives: 'freed', ends: 'ransomed' }); extraEnds.push({ ending: 'ransomed', label: '"I paid them and brought the captive home. They\'re still out there."', needs: ['freed'], line: `You paid them? Then they'll take someone else next month. But thank you for bringing our people home.` }); }
      else if (/former guard/.test(t) && sacked) { stages[stages.length - 1].turn = `their leader was a guard of ${sacked.fac}, let go in ${sacked.y}`; stages[stages.length - 1].arrive.push(`Their leader wears an old ${sacked.fac.replace(/^the /, '')} guard's coat. ${cap(sacked.fac)} let their hired guards go in ${sacked.y}, and some of them never found other work.`); stages[stages.length - 1].options.push({ label: `Promise to speak for them to ${sacked.fac}`, approach: 'talk', check: ['grace', DC(size)], gives: 'cleared', ends: 'driven_off' }); }
      else if (/deserters|soldiers|officer/.test(t) && war) { stages[stages.length - 1].turn = `they deserted after ${war.verb === 'siegeFailed' ? 'the failed siege of ' + war.place : war.verb === 'placeTaken' ? 'the fighting at ' + war.place : 'the raid on ' + war.place} in ${war.y}`; stages[stages.length - 1].arrive.push(`They are what's left of a company that marched with ${war.fac} ${war.verb === 'siegeFailed' ? 'to the failed siege of' : 'against'} ${war.place} in ${war.y}. They never went home.`); stages[stages.length - 1].options.push({ label: `Challenge their officer to settle it one against one`, approach: 'force', check: ['might', DC(size, 1)], gives: 'cleared', ends: 'driven_off' }); }
      else if (/smugglers/.test(t) && other) { stages.push({ kind: 'talk', who: other.id, town: T, turn: `someone in ${T} is in on it`, ask: `Who in town is dealing with the smugglers at ${x.name}?`, tell: [`(${other.name} hesitates.) Ask whoever has new cloth and good wine and no ship. I'm saying nothing more than that.`], gives: 'insider' });
        stages[stages.length - 2].options.push({ label: 'Take a share of their trade and leave them be', approach: 'coin', needs: ['insider'], gives: 'bought', ends: 'paid_off' }); extraEnds.push({ ending: 'paid_off', label: '"It\'s dealt with." (It isn\'t.)', needs: ['bought'], line: `Dealt with? Then why did a cart go missing yesterday?` }); } }
    if (L) stages.push({ kind: 'talk', who: null, whoName: L.full, town: x.name, needs: ['story'], turn: 'the outlaw leader has a case', ask: `Why are you out here?`, tell: [`${cap(ex.fac)} put me out in ${ex.y}${ex.why && ex.why[0] ? `, ${ex.why[0].replace(/^for /, 'for ')}` : ''}.${refused ? ` I asked to come home in ${refused.y}, and ${P[refused.actor] ? P[refused.actor].full : 'they'} said no.` : ''} These people followed me because they've nowhere else either.`, exiler ? `If ${exiler.full} would let us come home, we'd leave this road tomorrow. You won't get that, though.` : `There's no one left to ask for a pardon. So here we are.`], gives: exiler ? 'plea' : null });
    if (L && exiler && size === 2) { const eid = npc(exiler.id, rank(exiler).label, 'hall'); if (eid) { used.add(exiler.id); stages.push({ kind: 'talk', who: eid, town: exiler.place, needs: ['plea'], ask: `${L.full} and ${his(L)} people will leave the road if they're allowed home.`, open: [by(exiler, { blunt: `${first(L)} earned what ${he(L)} got.`, guarded: `You've been talking to outlaws.`, warm: `I'd hoped never to hear that name again.` })], options: [{ label: 'Argue for a pardon', approach: 'talk', check: ['grace', DC(size, 1)], gives: 'pardon', ends: 'pardoned' }, { label: `Pay the fine for their return (${pay(60, size)} coin)`, approach: 'coin', gives: 'pardon', ends: 'pardoned' }], turn: 'the one who exiled them holds the key to the road' }); } }
    for (const e of extraEnds) giverBeats['done.' + e.ending] = e.line;
    out.push({ id: qid, premise: 'outlaws', size: SIZE[size], family: 'Threat', title: `Clear the road past ${x.name}`, giver: giverN.id, giverName: giverN.full, town: T, reward: pay(35, size), deadline: null,
      scenes: { giver: { beats: giverBeats } }, stages, report: [{ ending: 'destroyed', label: '"They won\'t trouble anyone again."', needs: ['cleared'] }, { ending: 'driven_off', label: '"They\'ve gone."', needs: ['cleared'] }, L ? { ending: 'pardoned', label: `"${first(L)} has been pardoned. They're going home."`, needs: ['pardon'] } : null, ...extraEnds.map(e => ({ ending: e.ending, label: e.label, needs: e.needs })), { ending: 'never', label: '"They\'re still there."', needs: [] }].filter(Boolean),
      endings: [{ ending: 'destroyed', effects: [] }, { ending: 'driven_off', effects: [] }, L ? { ending: 'pardoned', effects: [`${L.full} goes home`] } : null].filter(Boolean), sources: [ex && ex.id, refused && refused.id].filter(Boolean),
      truth: L ? `the band is led by ${L.full}, exiled from ${ex.fac} in ${ex.y}` : `an ordinary band` }); }

  // ======== a business deal ========
  const recentBad = t => LOG.filter(f => ['famine', 'badHarvest', 'grainDear'].includes(f.verb) && (f.place === t || !f.place) && f.y >= NOW - 2).pop();
  const tolls = fac => LOG.filter(f => f.verb === 'taxRaised' && f.fac === fac && f.y >= NOW - 15).pop();
  for (const r of (W.trade || []).filter(r => TOWNS.has(r.from) && TOWNS.has(r.to) && r.from !== r.to).sort((a, b) => hash(a.from + a.to + a.goods) - hash(b.from + b.to + b.goods))) {
    if (out.filter(q => q.premise === 'deal').length >= 3) break;
    const merchant = role(r.to, /merchant|trader|stallholder/) || role(r.to, /innkeeper/); if (!merchant || used.has(merchant.id)) continue;
    const seller = role(r.from, /merchant|trader|miller|weaver|smith|stallholder/) || watcher(r.from); if (!seller || used.has(seller.id) || seller.id === merchant.id) continue;
    const size = roll('deal' + r.from + r.to + r.goods, 3), qid = 'n' + (++qn); used.add(merchant.id); used.add(seller.id);
    const sides = /between the two sides of (.+?) vs (.+)$/.exec(r.risk || ''), midFac = sides && sides[2];
    const midLeader = midFac && leaderOf(midFac), hard = recentBad(r.from), toll = midFac && tolls(midFac);
    const cost = Math.round(r.loads * 12 + 20 * (size + 1));
    const giverBeats = {
      trouble: `I need ${r.loads > 1 ? `${num(r.loads)} loads` : 'a load'} of ${r.goods} from ${r.from}, and my usual carter has let me down.`,
      aside: `${r.from} sends ${r.goods} here ${r.often}, by ${r.by}. It's ${r.miles} miles. ${sides ? `The road runs between ${sides[1]} and ${sides[2]}, and they don't love each other.` : 'An easy road, most years.'}`,
      ask: `Go to ${r.from}, buy the load from ${seller.full}, and bring it here. I'll give you ${cost} coin to buy it with, and {pay} for your trouble when it arrives.`,
      why: fresh('dw' + merchant.id, [`Because I can't leave the stall in the busy season.`, `Because you look honest, and you look like you can handle yourself on a road.`, `Because the last person I asked wanted half the profit.`]),
      where: `${seller.full}, ${keeps(seller)} in ${r.from}. Tell ${seller.gender === 'Female' ? 'her' : 'him'} I sent you.`,
      accept: `Good. Don't let anyone short you on the weight.`, refuse: `Then I'll find someone else.`, wait: `Is my load on its way?`, more_yes: `Fine. A little more.`, more_no: `That's the price.`,
      'done.delivered': `All of it, and on time. Here's your pay.`, 'done.short': `This isn't all of it. Well, it's something. Here's what it's worth.`, 'done.sold_elsewhere': `You sold MY load to someone else? Get out.`, 'done.never': `Then I'll go hungry for stock this season.` };
    const stages = [{ kind: 'talk', who: seller.id, town: r.from, ask: `${merchant.full} in ${r.to} sent me for ${r.loads > 1 ? 'the loads' : 'the load'} of ${r.goods}.`,
      tell: [hard && size >= 1 ? `I have it, but things are hard here since ${hard.verb === 'famine' ? 'the famine' : hard.verb === 'badHarvest' ? 'the bad harvest' : 'grain went dear'} in ${hard.y}. I'll need more than the usual price, or I'll sell it here to people who need it.` : `It's ready. ${cost} coin, as agreed.`],
      options: hard && size >= 1 ? [{ label: `Pay the higher price (${Math.round(cost * 1.3)} coin, the difference out of your own pocket)`, approach: 'coin', gives: 'load' }, { label: 'Hold to the agreed price', approach: 'talk', check: ['grace', DC(size)], gives: 'load', fail: 'Then you get half.', failGives: 'half' }] : [{ label: `Pay ${cost} coin`, approach: 'coin', gives: 'load' }], turn: hard && size >= 1 ? `${r.from} is short after the ${hard.verb === 'famine' ? 'famine' : 'bad year'}; the seller wants more` : null }];
    if (size >= 1 && sides) { const post = midLeader && inGame(midLeader.id) && !used.has(midLeader.id) ? midLeader : null; const pid = post && npc(post.id, rank(post).label, 'hall'); if (pid) used.add(post.id);
      stages.push({ kind: 'site', site: `the road between ${r.from} and ${r.to}`, needs: ['load', 'half'], any: true, arrive: [`Halfway along, ${midFac}'s people have put a barrier across the road.${toll ? ` They've charged a road-toll since ${toll.y}.` : ''} They want to know whose goods these are.`],
        options: [{ label: `Pay the toll (${10 * (size + 1)} coin)`, approach: 'coin', gives: 'through' }, { label: 'Talk your way past', approach: 'talk', check: ['grace', DC(size)], gives: 'through' }, { label: 'Go round by the back paths (adds a day)', approach: 'stealth', check: ['wits', DC(size, -2)], gives: 'through' }, pid ? { label: `Ask ${post.full}, who heads ${midFac}, for a pass`, approach: 'talk', gives: 'askpass' } : null].filter(Boolean), turn: `the road crosses ${midFac}'s ground` });
      if (pid && size === 2) stages.push({ kind: 'talk', who: pid, town: post.place, needs: ['askpass'], ask: `I'm carrying ${r.goods} from ${r.from} to ${r.to}. Your people stopped me.`, tell: [`${cap(midFac)} don't let ${sides[1]}'s trade through for nothing. But I'll give you a pass if you carry something for me as well: a sealed letter to ${r.to}. Don't open it.`], options: [{ label: 'Carry the letter', approach: 'talk', gives: 'through', also: 'letter' }, { label: 'Refuse and go back to the barrier', approach: 'talk', gives: null }], turn: 'a sealed letter rides with your load' }); }
    out.push({ id: qid, premise: 'deal', size: SIZE[size], family: 'Passage', title: `Bring ${merchant.name}'s ${r.goods} from ${r.from}`, giver: merchant.id, giverName: merchant.full, town: r.to, reward: pay(25, size), deadline: `${SEASON[1 + roll('dl' + qid, 4)]} ${NOW + 1}`,
      scenes: { giver: { beats: giverBeats } }, stages, report: [{ ending: 'delivered', label: '"Here it is, all of it."', needs: ['load'] }, { ending: 'short', label: '"I could only get half."', needs: ['half'] }, { ending: 'never', label: '"I couldn\'t get it."', needs: [] }],
      endings: [{ ending: 'delivered', effects: [] }, { ending: 'short', effects: [] }, { ending: 'sold_elsewhere', effects: [`${merchant.full} won't deal with you again`] }], sources: [hard && hard.id, toll && toll.id].filter(Boolean),
      truth: `${r.goods} from ${r.from} to ${r.to}${hard ? `; ${r.from} is short after ${hard.y}` : ''}${sides ? `; the road crosses ${midFac}` : ''}` }); }

  return out; };
