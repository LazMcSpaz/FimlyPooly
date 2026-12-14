// ---------- threads: events that leave an end open, picked up later ----------
const G = id => W.groups.find(g => g.id === id);
const alive2 = (...ids) => ids.every(id => G(id) && !G(id).gone);
const openT = (kind, f) => W.threads.filter(t => t.open && t.kind === kind && (!f || f(t)));
const close = t => { t.open = false; };
BANK.push(
  { id: 'debtCalled', kind: 'thread', chance: .25, gap: 10, find: () => { const t = shuffle(openT('debt', t => W.y - t.y >= 30 && alive2(t.debtor, t.lender)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const d = G(t.debtor), l = G(t.lender); close(t);
      if (d.wealth >= 2 && rnd() < .6) { d.wealth -= 1; R(d, l).trust += 1; say(`${cap(l.name)} called in the grain debt from the winter of ${t.y}. ${cap(d.name)} paid it in full, and the two have trusted each other since.`, 'thread'); }
      else { addGriev(l, d, 2); say(`${cap(l.name)} called in the grain debt from the winter of ${t.y}. ${cap(d.name)} said it was a gift between neighbours and would not pay.`, 'thread'); leave('grudge', `${l.name} say ${d.name} never repaid the grain of ${t.y}`, [l, d]); }
    } },
  { id: 'adoptedHeir', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('adopted', t => W.y - t.y >= 35 && alive2(t.g)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const g = G(t.g); close(t); const who = person('Roduro', g.house); const how = pick([`became the war-leader of ${g.name}`, `married into the eldest house of ${g.name}`, `was the first of Qotiro blood to sit on the council of ${g.name}`]);
      say(`${who}, grandchild of the Qotiro family taken into ${g.name} in ${t.y}, ${how}. Some of the old families grumbled.`, 'thread'); leave('tie', `Qotiro blood in the leading houses of ${g.name}, through ${who}`, g);
    } },
  { id: 'shrineFate', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('shrine', t => W.y - t.y >= 20 && !T(t.town).ruin))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const town = T(t.town), holder = G(town.holder); close(t);
      const foe = holder && live().filter(o => o !== holder && griev(o, holder) >= 2)[0];
      if (foe && rnd() < .6) { addGriev(holder, foe, 4); say(`Men of ${foe.name} broke the shrine at ${town.name}, raised after ${t.why}. ${cap(holder.name)} have not forgiven it.`, 'thread', { place: town.name }); leave('grudge', `${holder.name} will never forgive ${foe.name} for breaking the shrine at ${town.name}`, [holder, foe]); }
      else { say(`Pilgrims from all over the island began coming to the shrine at ${town.name}, raised after ${t.why}.`, 'thread'); leave('holy', `the shrine at ${town.name}, a place of pilgrimage`, holder); }
    } },
  { id: 'forgeryExposed', kind: 'thread', chance: .25, gap: 15, find: () => { const t = shuffle(openT('forgery', t => W.y - t.y >= 20 && W.island.schools && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const clerk = person('Tadoro');
      say(`${clerk}, going through the old deeds, showed that the deed ${a.name} had produced for ${T(t.town).name} in ${t.y} was forged. ${cap(a.name)} were shamed before the island.`, 'thread'); addGriev(b, a, 1); leave('saying', `"as honest as a ${a.name.replace(/^the /, '')} deed": not at all`, a);
    } },
  { id: 'bloodAnswered', kind: 'thread', chance: .3, gap: 5, find: () => { const t = shuffle(openT('blood', t => W.y - t.y >= 5 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t); const r = rnd();
      if (r < .4) { const dead = person(a.people, a.house); say(`${cap(b.name)} answered the killing of ${t.dead}: ${dead} of ${a.name} was found dead on the road.`, 'fight'); addGriev(a, b, 2); openThread('blood', { a: b.id, b: a.id, dead, chain: (t.chain || 1) + 1 }); }
      else if (r < .75) { say(`${cap(a.name)} paid a blood-price for ${t.dead}, and ${b.name} accepted it.`, 'thread'); R(a, b).griev = {}; }
      else { say(`The killing of ${t.dead} was set aside when a daughter of ${b.name} married a son of ${a.name}.`, 'thread'); R(a, b).griev = {}; R(a, b).ties.add('marriage'); }
    } },
  { id: 'splitAfter', kind: 'thread', chance: .2, gap: 15, find: () => { const t = shuffle(openT('split', t => W.y - t.y >= 25 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .5) { R(a, b).griev = {}; R(a, b).ties.add('marriage'); say(`The grandchildren of those who split in ${t.y} married across the line, and ${a.name} and ${b.name} called each other kin again.`, 'thread'); }
      else { addGriev(a, b, 2); addGriev(b, a, 2); say(`At the funeral of ${t.leader}, who had led ${b.name} away from ${a.name}, the two sides quarrelled over his grave and came to blows.`, 'thread'); }
    } },
  // new everyday events that open threads of their own
  { id: 'hostages', kind: 'bond', chance: .03, gap: 30, find: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const child = person(a.people, a.house); say(`To keep the peace, ${a.name} sent ${child}, a boy of their leading house, to be raised among ${b.name}.`, 'bond'); openThread('hostage', { a: a.id, b: b.id, child });
    } },
  { id: 'hostageGrown', kind: 'thread', chance: .3, gap: 10, find: () => { const t = shuffle(openT('hostage', t => W.y - t.y >= 20 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .65) { R(a, b).griev = {}; R(a, b).trust += 2; say(`${t.child}, raised among ${b.name}, came home to lead ${a.name}. While he lived, the two never quarrelled.`, 'thread'); }
      else { addGriev(a, b, 1); say(`${t.child}, raised among ${b.name}, came home a stranger. His own people never trusted him, and he died young.`, 'thread'); }
    } },
  { id: 'loan', kind: 'bond', chance: .03, gap: 30, find: () => { const p = pairsNear(70, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0], b: p[1] } : null; }, run: ({ a, b }) => {
      const what = pick(['the bronze bowl their founders drank from', 'the old boundary-rod of their council', 'a carved door from their first hall']);
      say(`${cap(a.name)} lent ${b.name} ${what} for a wedding.`, 'bond'); openThread('loan', { a: a.id, b: b.id, what });
    } },
  { id: 'loanBack', kind: 'thread', chance: .25, gap: 10, find: () => { const t = shuffle(openT('loan', t => W.y - t.y >= 15 && alive2(t.a, t.b)))[0]; return t ? { t } : null; }, run: ({ t }) => {
      const a = G(t.a), b = G(t.b); close(t);
      if (rnd() < .5) { say(`${cap(b.name)} still had ${t.what} lent by ${a.name}. When it was asked for, they said it had been a gift.`, 'thread'); addGriev(a, b, 2); leave('claim', `${a.name} want back ${t.what}, lent to ${b.name} in ${t.y}`, [a, b]); }
      else say(`${cap(b.name)} returned ${t.what} to ${a.name} with a gift of their own.`, 'thread');
    } },
);

// ---------- lesson stories: arcs that run across generations ----------
// each arc: start() binds it to the world (or null); steps run in order, each after a wait, and may branch.
// a finished arc becomes one of the stories every child on the island knows.
const ARCS = [
  { id: 'guest', lesson: 'a guest under your roof is sacred',
    start: () => { const p = pairsNear(90)[0]; return p && W.y > 15 ? { host: p[0].id, guest: p[1].id } : null; },
    steps: [
      st => { const h = G(st.host), g = G(st.guest); st.killer = person(h.people, h.house); st.victim = person(g.people, g.house); st.at = seat(h).name; addGriev(g, h, 5);
        say(`At a feast in ${st.at}, ${st.killer} of ${h.name} killed his guest ${st.victim} of ${g.name} over an old insult, under his own roof.`, 'arc'); return [5, 15]; },
      st => { const h = G(st.host), g = G(st.guest); for (const o of live()) if (o !== h) R(h, o).trust -= 1; addCustom(g, `no one of ${g.name} will eat under a roof of ${h.name}`);
        say(`Word of the killing at ${st.at} went round the island. ${cap(g.name)} swore never to eat under a roof of ${h.name}, and others were slow to accept their hospitality.`, 'arc'); return [5, 30]; },
      st => { const h = G(st.host); const d = pick(['a fire took the great hall', 'a fever went through the seat', 'the river took the lower town']); st.end = d; h.pop = Math.max(1, h.pop - 1);
        say(`In ${seat(h).name} ${d}. People all over the island said it was the price of the guest killed at ${st.at}.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Guest at ${st.at}.** ${st.killer} killed ${st.victim}, his guest, at his own table. ${cap(G(st.guest).name)} have refused the hospitality of ${G(st.host).name} ever since, and when ${st.end}, everyone knew why.` },
  { id: 'deepMine', lesson: 'take only what the land gives',
    start: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine >= 40 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id))); return t ? { town: t.id } : null; },
    steps: [
      st => { const t = T(st.town); st.name = t.name; say(`The miners at ${t.name}, chasing the last of the vein, broke into a great cold hollow beneath the mountain. A wind came up out of it that smelled of nothing they knew.`, 'arc'); return [0, 6]; },
      st => { const t = T(st.town), g = G(t.holder); st.collapse = rnd() < .55;
        if (st.collapse) { t.ruin = true; t.notes.push(`collapsed in ${W.y}; the dead were never brought up`); if (g) { g.pop = Math.max(1, g.pop - 1); addCustom(g, `no one of ${g.name} digs below the marks their grandmothers cut`); ruinCleanup(t, g); } say(`The deep galleries of ${t.name} fell in during a shift, and the miners inside were never brought up. The town was abandoned.`, 'arc'); }
        else { if (g) addCustom(g, `the deep hollow under ${t.name} is walled up and never spoken of`); say(`The water that ran out of the hollow under ${t.name} soured the river below it, and children downstream sickened. The miners walled the hollow up.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => st.collapse ? `**The Hollow under ${st.name}.** The miners dug past the vein, looking for more, until the mountain closed over them. Their bones are still down there, and no one of their people digs below the old marks.` : `**The Hollow under ${st.name}.** The miners dug past the vein, looking for more, and let out a water that poisoned the children downstream. They walled the hollow up, but the river still runs a little sour.` },
  { id: 'stranger', lesson: 'a stranger turned away is an enemy made; a stranger taken in is a friend for ever',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const p = pairsNear(100)[0]; return p ? { a: p[0].id, b: p[1].id, people: W.tadoro.length && rnd() < .4 ? 'Tadoro' : 'Qotiro' } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.who = st.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'; st.at = pick(townsOf(a)).name; st.home = seat(b).name;
        say(`A boat of starving ${st.who} put in at ${st.at}. ${cap(a.name)} turned them back to sea. They came ashore again at ${st.home}, where ${b.name} took them in.`, 'arc'); return [30, 70]; },
      st => { const a = G(st.a), b = G(st.b); R(b, a); st.repay = st.people === 'Qotiro' ? `their grandchildren fought for ${b.name} whenever asked, and asked nothing for it` : `their grandchildren taught the children of ${b.name} to read before anyone else on the island`; b.wealth += 1;
        say(`The ${st.who} sheltered at ${st.home} had prospered. ${cap(st.repay)}.`, 'arc'); return [5, 40]; },
      st => { const a = G(st.a); a.pop = Math.max(1, a.pop - 1); say(`In a hungry year ${a.name} sent to the ${st.who} families for help. They answered that they remembered the boat turned back at ${st.at}.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Boat Turned Back.** ${cap(G(st.a).name)} sent a boat of starving ${st.who} back to sea; ${G(st.b).name} took them in. Two generations later ${st.repay.replace(/^their/, 'the strangers\'')}, and when ${G(st.a).name} were hungry, the same families remembered the boat.` },
  { id: 'brothers', lesson: 'what pride divides, it rarely mends',
    start: () => { if (live().length >= 7) return null; const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.elder = person('Roduro', g.house); st.younger = given('Roduro') + ` of the ${g.house} House`; const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0];
        const n = { id: 'g' + W.groups.length, people: 'Roduro', pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: st.younger, house: g.house, seat: far.id };
        n.name = named(`the Younger House of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id; st.n = n.id; st.far = far.name;
        say(`When the old head of ${g.name} died, the council could not choose between his sons. ${st.elder} kept ${seat(g).name}; ${st.younger} took ${far.name} and founded ${n.name}.`, 'arc'); addGriev(g, n, 2); addGriev(n, g, 2); return [10, 30]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; addGriev(g, n, 2); addGriev(n, g, 2);
        say(`The brothers' sons quarrelled over their father's herds, and a cousin was killed at ${st.far}. Neither brother would bend.`, 'arc'); return [10, 40]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; st.mend = rnd() < .4;
        if (st.mend) { R(g, n).griev = {}; R(g, n).ties.add('marriage'); say(`Long after both brothers were dead, their great-grandchildren married, and ${g.name} and ${n.name} swore to be one people again in all but name.`, 'arc'); }
        else { addGriev(g, n, 3); addGriev(n, g, 3); say(`${st.younger}'s grandson killed ${st.elder}'s grandson in a duel at the boundary stones. The two houses have been enemies since.`, 'arc'); leave('grudge', `${g.name} and ${n.name}, sprung from two brothers, are bitter enemies`, [g, n]); }
        return 'done'; },
    ],
    tale: st => `**The Two Sons.** ${st.elder} and ${st.younger} could not share their father's seat, so they split his people. ${st.mend ? 'It took four generations and a marriage to make them one family again.' : 'Their grandsons fought at the boundary stones, and their houses are enemies still.'}` },
  { id: 'oath', lesson: 'your word binds you, whatever it costs',
    start: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.stones = pick(townsOf(a)).name; R(a, b).ties.add('oath');
        say(`The heads of ${a.name} and ${b.name} swore on the standing stones above ${st.stones} that each would answer the other's need.`, 'arc'); return [15, 60]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.need = pick(['raiders came by sea', 'a bad harvest left them starving', 'their neighbours marched on them']); st.kept = rnd() < .6;
        if (st.kept) { a.pop = Math.max(1, a.pop - 1); a.wealth = Math.max(0, a.wealth - 1); R(a, b).trust += 3; say(`When ${st.need} against ${b.name}, ${a.name} kept the oath of the stones, though it cost them dearly.`, 'arc'); addCustom(b, `${b.name} toast ${a.name} first at every feast`); }
        else { for (const o of live()) if (o !== a) R(a, o).trust -= 1; addGriev(b, a, 3); say(`When ${st.need} against ${b.name}, ${a.name} did not come. The oath of the stones above ${st.stones} was broken.`, 'arc'); leave('saying', `"to swear like ${a.name.replace(/^the /, '')}": to make a promise you won't keep`, a); }
        return 'done'; },
    ],
    tale: st => `**The Oath of the Stones.** ${cap(G(st.a).name)} and ${G(st.b).name} swore on the stones above ${st.stones} to answer each other's need. When ${st.need}, ${st.kept ? `${G(st.a).name} came, and paid for it in blood. Nobody on the island has forgotten.` : `${G(st.a).name} stayed home, and the island has never trusted their word since.`}` },
  { id: 'famine', lesson: 'no one survives alone',
    start: () => live().length >= 3 && W.y > 30 ? {} : null,
    steps: [
      st => { const gs = live().slice().sort((x, y) => y.wealth - x.wealth); st.hoard = gs[0].id; st.share = gs.slice(1).sort(() => rnd() - .5)[0].id; for (const g of live()) g.pop = Math.max(1, g.pop - 1); st.y0 = W.y;
        say(`Three harvests failed in a row. ${cap(G(st.hoard).name)} shut their granaries and turned the hungry away. ${cap(G(st.share).name)}, who had less, opened theirs to anyone who came.`, 'arc'); for (const o of live()) if (o.id !== st.hoard) addGriev(o, G(st.hoard), 1.5); return [20, 60]; },
      st => { const h = G(st.hoard), s = G(st.share); if (!h || h.gone) return 'fail'; h.pop = Math.max(1, h.pop - 1);
        say(`A winter came that broke ${h.name}'s stores. Their neighbours sent nothing, saying only: remember the years of ${st.y0}.`, 'arc'); if (s && !s.gone) addCustom(s, `on the sharing day ${s.name} feed anyone who comes to their door, in memory of the famine of ${st.y0}`); return 'done'; },
    ],
    tale: st => `**The Shut Granaries.** In the famine of ${st.y0}, ${G(st.hoard).name} kept their grain and ${G(st.share).name} gave theirs away. When the hard years came for ${G(st.hoard).name}, no one opened a door to them.` },
  { id: 'lie', lesson: 'a written lie poisons every honest page after it',
    start: () => { if (!W.island.records) return null; const p = pairsNear(70, (a, b) => townsOf(b).filter(t => t.id !== b.seat).length)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); const t = townsOf(b).filter(t => t.id !== b.seat)[0]; st.town = t.id; st.name = t.name; st.scribe = person('Roduro', a.house); t.holder = a.id;
        say(`${st.scribe}, a scribe of ${a.name}, wrote a deed giving ${t.name} to his people and aged it with smoke. The arbiters accepted it, and ${b.name} had to give the town up.`, 'arc'); addGriev(b, a, 3); return [20, 60]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; const t = T(st.town); st.back = rnd() < .6;
        if (st.back && t.holder === a.id) { t.holder = b.id; say(`A Ṭaḍoro clerk found the forger's mistake: the deed named a house that did not yet exist when it was supposedly written. ${cap(st.name)} went back to ${b.name}.`, 'arc'); }
        else { addGriev(b, a, 3); say(`A Ṭaḍoro clerk proved the deed to ${st.name} was forged, but ${a.name} kept the town by force.`, 'arc'); leave('grudge', `${b.name} want ${st.name} back, taken by a forged deed`, [a, b]); }
        W.island.witnesses = true; leave('custom', `since the forged deed to ${st.name}, every deed on the island must be witnessed by three houses`, null); return 'done'; },
    ],
    tale: st => `**The Smoked Deed.** ${st.scribe} forged a deed to ${st.name}, and for a generation the lie stood. ${st.back ? 'When it was found out, the town went back.' : 'When it was found out, his people kept the town anyway.'} Since then no deed on the island is trusted without three houses' witness.` },
  { id: 'founder', lesson: 'the great are remembered greater than they were',
    start: () => W.y < 80 && roduro().length ? { g: pick(roduro()).id } : null,
    steps: [
      st => { const g = G(st.g); st.who = person('Roduro', g.house); st.deed = pick(['taught the houses to grow stone from living rock', 'set down the first rules for sharing water', 'led the people through the long famine']);
        say(`${st.who}, head of ${g.name}, ${st.deed}.`, 'arc'); return [50, 100]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; say(`Among ${g.name}, the songs about ${st.who} had grown in the telling. Deeds done by others were now told as theirs.`, 'arc'); return [30, 80]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.short = st.who.split(' ')[0]; W.figures.push({ who: st.who, group: g.name, truth: `a head of ${g.name} who ${st.deed}`, y: W.y });
        say(`${cap(g.name)} began keeping a holy day for ${st.short}, now called a protector of the houses, more than a person.`, 'arc'); leave('holy', `a holy day for ${st.short}, honoured as a protector of ${g.name}`, g); return 'done'; },
    ],
    tale: st => `**${st.short} the Protector.** A head of ${G(st.g).name} who ${st.deed}. Over the generations the songs gave ${st.short} the deeds of many others, until ${st.short} was honoured more than a person.` },
  { id: 'boast', lesson: 'the world humbles those who forget their place in it',
    start: () => { const g = pick(live().filter(g => g.wealth >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.what = g.people === 'Horaro' ? pick(['fished on the day of the drowned, which their mothers had kept holy', 'took the boats out past the reef the elders called forbidden']) : pick(['grew their hall higher than the hall of the founders, against the old rule', 'cut the sacred grove above the town for timber']); st.at = seat(g).name;
        say(`${cap(g.name)}, grown rich, ${st.what}. Their elders warned them.`, 'arc'); return [1, 10]; },
      st => { const g = G(st.g); st.fall = g.people === 'Horaro' ? 'a storm smashed every boat in the harbour' : pick(['the new hall burned to its footings', 'a sickness took one child in three', 'the river took the lower town']); g.pop = Math.max(1, g.pop - 1); g.wealth = Math.max(0, g.wealth - 1);
        say(`At ${st.at} ${st.fall}. The old people said they had warned them.`, 'arc'); addCustom(g, `${g.name} never ${st.what.replace(/, against the old rule|, which their mothers had kept holy| the elders called forbidden/g, '').replace(/^grew/, 'grow').replace(/^cut/, 'cut').replace(/^fished/, 'fish').replace(/^took/, 'take')} again`); return 'done'; },
    ],
    tale: st => `**The Warning at ${st.at}.** ${cap(G(st.g).name)} grew proud and ${st.what}. Within a few years ${st.fall}. Maybe it was chance, but no one there tells it that way.` },
  { id: 'vengeance', lesson: 'vengeance has no end but the grave',
    start: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 2)[0]; return p ? { a: p[0].id, b: p[1].id, n: 0 } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.ha = pick(PEOPLE[a.people].houses); st.hb = pick(PEOPLE[b.people].houses.filter(h => h !== st.ha)); st.first = given(a.people);
        say(`${st.first} of the ${st.ha} house (${a.name}) was killed by men of the ${st.hb} house (${b.name}). His brothers swore they would have blood.`, 'arc'); return [3, 12]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; say(`The ${st.ha} house killed two of the ${st.hb} house on the road. The ${st.hb} house burned a ${st.ha} farm with the family inside.`, 'arc'); addGriev(G(st.a), G(st.b), 2); addGriev(G(st.b), G(st.a), 2); return [5, 20]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; const a = G(st.a), b = G(st.b);
        say(`By the third generation of the feud, the last men of the ${st.ha} house and the ${st.hb} house killed each other at a ford. Both houses died out. Their lands went to cousins, who swore the feud ended there.`, 'arc'); addCustom(a, `a blood feud in ${a.name} must be taken to the council before any blow is struck`); addCustom(b, `the elders of ${b.name} may forbid a blood feud`); return 'done'; },
    ],
    tale: st => `**The Ford of the Last Men.** The ${st.ha} house and the ${st.hb} house killed each other for three generations, over a death no one alive remembered, until their last men died in the same ford. Neither house exists any more.` },
];
function runArcs() {
  for (const a of W.arcs.filter(a => a.active)) {
    if (W.y < a.next) continue;
    if (a.wait && W.y - a.started > 200) { a.active = false; continue; }
    const res = ARCS.find(x => x.id === a.id).steps[a.step](a.st);
    if (res === 'fail') { a.active = false; continue; }
    if (res === 'done') { a.active = false; const def = ARCS.find(x => x.id === a.id); W.stories.push({ id: a.id, y: W.y, tale: def.tale(a.st), lesson: def.lesson }); continue; }
    a.step++; a.next = W.y + res[0] + Math.floor(rnd() * (res[1] - res[0] + 1));
  }
  const active = W.arcs.filter(a => a.active).length, total = W.arcs.length;
  if (active < 2 && total < 5 && rnd() < .06) {
    for (const def of shuffle(ARCS)) { if (W.arcs.some(a => a.id === def.id)) continue; const st = def.start(); if (!st) continue; W.arcs.push({ id: def.id, st, step: 0, next: W.y, active: true, started: W.y }); break; }
  }
}
