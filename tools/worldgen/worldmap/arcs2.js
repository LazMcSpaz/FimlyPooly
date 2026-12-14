  // ---- ten more lesson stories ----
  { id: 'healer', lesson: st => st.paid ? 'what is owed to those who save you is owed for ever' : 'ingratitude is a debt that comes due',
    start: () => { if (!W.tadoro.length) return null; const g = pick(roduro()); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.heir = given('Roduro') + ` of the ${g.house} House`; st.healer = person('Tadoro');
        say(`The heir of ${g.name}, ${st.heir}, lay dying of a wound gone bad. The Ṭaḍoro healer ${st.healer} sat with him nine nights and brought him back. The council promised her a house and a field at ${seat(g).name} for as long as her line lasted.`, 'arc'); return [15, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.paid = rnd() < .55;
        if (st.paid) { say(`When ${st.heir} became head of ${g.name}, he gave the healer's granddaughter a seat at his council, saying a promise made over his own sickbed could not be made small.`, 'arc'); addCustom(g, `a seat at the council of ${g.name} is kept for the line of the healer ${st.healer.split(' ')[0]}`); }
        else { g.customs = g.customs; say(`${st.heir}, now head of ${g.name}, took back the healer's field to give to a cousin. Her family left for another town, and the Ṭaḍoro there stopped coming to ${seat(g).name}.`, 'arc'); g.wealth = Math.max(0, g.wealth - 1); leave('saying', `"a ${g.name.replace(/^the /, '')} promise": one kept only while the sickness lasts`, g); }
        return 'done'; },
    ],
    tale: st => `**The Healer's Field.** ${st.healer} sat nine nights with the dying heir ${st.heir} and brought him back. ${st.paid ? 'When he ruled, he gave her line a seat at his council, and it has never been taken away.' : 'When he ruled, he took back the field he had promised her. The Ṭaḍoro have not forgotten.'}` },
  { id: 'lovers', lesson: st => st.ending === 'bridge' ? 'love that is forbidden finds another way' : 'those who forbid love reap grief',
    start: () => { const p = pairsNear(90, (a, b) => a.people !== b.people || griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.him = given(a.people); st.her = given(b.people); st.place = pick(W.towns.filter(t => !t.ruin && (t.neutral || t.holder === a.id || t.holder === b.id))).name;
        say(`${st.him} of ${a.name} and ${st.her} of ${b.name} met at ${st.place} and wished to marry. Both families forbade it.`, 'arc'); return [1, 3]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.ending = pick(['drowned', 'exile', 'bridge']);
        if (st.ending === 'drowned') { addGriev(a, b, 1.5); addGriev(b, a, 1.5); say(`${st.him} and ${st.her} tried to cross the water together on a winter night and were drowned. Each family blamed the other.`, 'arc'); return 'done'; }
        if (st.ending === 'exile') { say(`${st.him} and ${st.her} ran away together and were cast out by both their peoples. They lived the rest of their lives in a hut on the shore, and neither family ever visited.`, 'arc'); return 'done'; }
        say(`${st.him} and ${st.her} ran away together. Their families cursed them, and in time the curses wore out.`, 'arc'); return [20, 30]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'done'; st.child = given(a.people); R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2;
        say(`${st.child}, the child of ${st.him} and ${st.her}, grew up speaking both tongues. When ${a.name} and ${b.name} next quarrelled, it was ${st.child} who carried words between them, and the quarrel ended.`, 'arc'); return 'done'; },
    ],
    tale: st => st.ending === 'drowned' ? `**The Winter Crossing.** ${st.him} and ${st.her} were forbidden to marry. They tried to cross the water together on a winter night, and both were drowned. Each family still blames the other.`
      : st.ending === 'exile' ? `**The Hut on the Shore.** ${st.him} and ${st.her} chose each other over their peoples, and both peoples cast them out. They grew old together, and no one of their blood came to bury them.`
      : `**The Child of Two Tongues.** ${st.him} and ${st.her} ran away when their families forbade their marriage. Their child ${st.child} grew up between two peoples and made peace between them.` },
  { id: 'tender', lesson: st => st.turned ? 'what you build to harm will one day be turned on you' : 'some skills should not be sold to anger',
    start: () => { const p = pairsNear(70, (a, b) => a.people === 'Roduro' && griev(a, b) >= 1.5)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.tender = person('Roduro', houseOf(a));
        say(`${cap(a.name)} ordered their eldest Stone Tender, ${st.tender}, to grow a war-wall facing ${b.name}. He refused, saying stone was grown for homes and the dead, not for killing. He was sent away.`, 'arc'); return [3, 10]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.turned = rnd() < .5;
        if (st.turned) { const t = townsOf(a).filter(t => t.id !== a.seat)[0]; if (!t) return 'fail'; t.holder = b.id; st.town = t.name; addGriev(a, b, 3); say(`Younger Tenders grew the war-wall at ${t.name} instead. Within a generation ${b.name} took the town, and its wall now faces ${a.name}.`, 'arc'); }
        else { say(`${st.tender} lived out his life teaching the Horaro to grow pilings. The war-wall was never built, and when he died both ${a.name} and ${b.name} sent mourners.`, 'arc'); R(a, b).trust += 1; }
        return 'done'; },
    ],
    tale: st => `**The Tender Who Would Not.** ${st.tender} refused to grow a war-wall and was sent away for it. ${st.turned ? `The wall was grown by others at ${st.town}, and in time it faced the people who built it.` : 'The wall was never built, and both sides came to his funeral.'}` },
  { id: 'omen', lesson: st => st.heeded ? 'heed the warnings you do not want to hear' : 'those who mock warnings learn too late',
    start: () => { const q = W.qotiro.length; if (!q) return null; const g = pick(live()); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.priestess = given('Qotiro'); st.at = seat(g).name; st.danger = coastal(g) ? 'the sea would come over the shore' : 'the hill above the town would come down';
        say(`A Qotiro priestess, ${st.priestess}, living at ${st.at}, read the smoke and told ${g.name} that ${st.danger} within the year. Most laughed.`, 'arc'); return [0, 1]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.heeded = rnd() < .45; g.pop = Math.max(1, g.pop - (st.heeded ? 0 : 1));
        if (st.heeded) { say(`A few families of ${g.name} listened and moved to high ground. When ${st.danger.replace('would come', 'came')}, they were the ones who lived. They kept ${st.priestess} with honour for the rest of her life.`, 'arc'); addCustom(g, `${g.name} hear any Qotiro priestess who asks to speak, since the warning of ${st.priestess}`); }
        else { say(`${cap(st.danger.replace('would come', 'came'))} that autumn, as ${st.priestess} had said. Half of ${st.at} was lost. She left the island and was never seen again.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Priestess at ${st.at}.** ${st.priestess} warned that ${st.danger}. ${st.heeded ? 'The few who listened were the few who lived.' : 'They laughed at her, and it came, and half the town was lost.'}` },
  { id: 'gift', lesson: 'a gift is a bond, not a bargain',
    start: () => { const p = pairsNear(80, (a, b) => (a.people === 'Horaro') !== (b.people === 'Horaro'))[0]; return p ? { h: (p[0].people === 'Horaro' ? p[0] : p[1]).id, r: (p[0].people === 'Horaro' ? p[1] : p[0]).id } : null; },
    steps: [
      st => { const h = G(st.h), r = G(st.r); st.what = pick(['a whole season\'s catch of eels', 'a new boat for their headman', 'a wedding feast for their eldest daughter']);
        say(`After a hard year, ${h.name} gave ${r.name} ${st.what}, as Horaro do for neighbours. ${cap(r.name)} wrote it in their ledger and sent payment in coin the next day. The Horaro took the payment as an insult: it meant the bond was refused.`, 'arc'); addGriev(h, r, 2); return [10, 40]; },
      st => { const h = G(st.h), r = G(st.r); if (!alive2(st.h, st.r)) return 'fail'; st.mended = rnd() < .6;
        if (st.mended) { R(h, r).griev = {}; settle(h, r); R(h, r).ties.add('gift'); say(`A head of ${r.name} who had grown up among Horaro friends went to ${seat(h).name} with no coin at all, only a gift of his own, and asked to start again. The two have exchanged gifts at midwinter ever since.`, 'arc'); addCustom(r, `${r.name} never pay a Horaro gift in coin`); }
        else { addGriev(h, r, 1); say(`${cap(h.name)} never gave ${r.name} another gift. They traded only for coin, and coldly.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Paid Gift.** ${cap(G(st.h).name)} gave ${st.what} to their Roduro neighbours, who paid for it in coin and so refused the bond. ${st.mended ? 'It took a generation, and a gift given back, to mend it.' : 'They never gave another.'}` },
  { id: 'poison', lesson: 'what is taken by blood is held by fear',
    start: () => { const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.uncle = given('Roduro') + ` of the ${g.house} House`; st.nephew = given('Roduro');
        say(`The head of ${g.name} died suddenly at a feast. His brother ${st.uncle} took the seat while the heir, the boy ${st.nephew}, was still too young. Some said the wine had been poisoned.`, 'arc'); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; say(`${st.uncle} ruled ${g.name} well enough, but slept with guards at his door and tasters at his table. The boy ${st.nephew} grew up watched.`, 'arc'); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.end = pick(['nephew', 'line']);
        say(st.end === 'nephew' ? `${st.nephew}, grown, accused his uncle before the council and named the servant who had carried the cup. ${st.uncle} was walked to the boundary stones and sent away with nothing.` : `${st.uncle} died old and afraid. His sons fought over the seat as he had taken it, and both died of it; the seat went back to the line of ${st.nephew}.`, 'arc'); addCustom(g, `a new head of ${g.name} must eat from the common pot at their first feast`); return 'done'; },
    ],
    tale: st => `**The Cup at the Feast.** ${st.uncle} poisoned his brother to rule ${G(st.g).name}, and ruled well, and was afraid every night of his life. ${st.end === 'nephew' ? `The nephew he cheated grew up and sent him away.` : 'His own sons killed each other over the seat he stole.'}` },
  { id: 'wall', lesson: 'walls keep out more than enemies',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const t = pick(W.towns.filter(t => !t.ruin && t.holder && (t.neutral || ['crossing', 'harbour', 'grain', 'valley'].includes(t.kind)))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name;
        say(`Afraid of the newcomers, ${g.name} grew a wall around ${t.name} and closed its gates to all strangers.`, 'arc'); return [20, 40]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin) return 'fail'; t.size = Math.max(0, (t.size || 1) - 1); g.wealth = Math.max(0, g.wealth - 1);
        say(`The traders went round ${st.name} to other towns, and the young went with them. A generation later half the houses inside the wall stood empty.`, 'arc'); return [10, 30]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone) return 'fail'; st.opened = rnd() < .6;
        say(st.opened ? `${cap(g.name)} opened the gates of ${st.name} again and cut a market square where the wall had been.` : `The wall of ${st.name} still stands, and the town inside it is quiet.`, 'arc'); return 'done'; },
    ],
    tale: st => `**The Shut Gates of ${st.name}.** ${cap(G(st.g).name)} walled ${st.name} against strangers, and kept out the trade and the young with them. ${st.opened ? 'Their grandchildren opened the gates again.' : 'The wall still stands around a half-empty town.'}` },
  { id: 'vigil', lesson: 'one person\'s courage can carry a whole town',
    start: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder && ['valley', 'crossing', 'grain', 'harbour', 'fishing'].includes(t.kind))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.who = given(g.people); st.what = ['harbour', 'fishing'].includes(t.kind) ? 'kept the beacon lit on the point all through a storm night, so the boats could find their way home' : 'stood at the old sluice all night as the river rose, working the gate by hand while the town slept';
        say(`${st.who}, a ${g.people === 'Horaro' ? 'net-mender' : 'miller'}'s widow of ${st.name}, ${st.what}. In the morning she was found dead of cold at her post.`, 'arc'); return [1, 5]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; addCustom(g, `on the night of ${st.who}'s vigil the people of ${st.name} keep one lamp burning till dawn`);
        say(`The people of ${st.name} raised a stone where ${st.who} had kept her vigil. On that night each year one lamp burns in every house until dawn.`, 'arc'); return 'done'; },
    ],
    tale: st => `**${st.who}'s Vigil.** A widow of ${st.name} ${st.what}. She was found dead at her post in the morning. Every house in ${st.name} still keeps a lamp burning for her one night a year.` },
  { id: 'vow', lesson: st => st.kept ? 'a vow to the gods is paid in full' : 'the gods remember what people forget',
    start: () => W.y > 40 ? { g: pick(live()).id } : null,
    steps: [
      st => { const g = G(st.g); st.god = g.people === 'Horaro' ? 'Horahìda of the seas' : pick(['Guʻehiqì, Fruit-and-Root', 'Dodìṭo of the stone']); st.at = seat(g).name;
        say(`In the third year of drought, the elders of ${g.name} swore before ${st.god} that if rain came, they would raise a shrine at ${st.at} greater than their own hall. The rain came within the month.`, 'arc'); return [5, 20]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.kept = rnd() < .5;
        if (st.kept) { g.wealth = Math.max(0, g.wealth - 1); say(`${cap(g.name)} spent a generation's wealth on the shrine of ${st.god} at ${st.at}, as they had sworn. Its roof is higher than their hall's to this day.`, 'arc'); leave('holy', `the great shrine of ${st.god} at ${st.at}, raised to pay a vow`, g); return 'done'; }
        say(`The good years came, and ${g.name} built their shrine smaller than they had sworn, then smaller still. Some of the old people would not walk past it.`, 'arc'); return [10, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; g.pop = Math.max(1, g.pop - 1);
        say(`Drought came again to ${g.name}, worse than before. This time no one dared to swear anything. The elders finished the shrine to ${st.god} at its first promised size, with nothing left to spare.`, 'arc'); leave('holy', `the shrine of ${st.god} at ${st.at}, finished late`, g); return 'done'; },
    ],
    tale: st => `**The Shrine at ${st.at}.** In a drought ${G(st.g).name} swore a shrine to ${st.god} if the rain came. It came. ${st.kept ? 'They built it as sworn, and have never lacked rain since.' : 'They built it smaller than they had sworn, and the next drought was worse. They finished it then.'}` },
  { id: 'students', lesson: 'children who learn together find it hard to make war',
    start: () => { if (!W.island.schools) return null; const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.school = (W.towns.find(t => t.school && !t.ruin) || seat(a)).name; st.x = given(a.people); st.y2 = given(b.people);
        say(`At the Ṭaḍoro school in ${st.school}, ${st.x} of ${a.name} and ${st.y2} of ${b.name}, whose families did not speak, were set to copy the same book. They became friends.`, 'arc'); return [20, 35]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.peace = rnd() < .65;
        if (st.peace) { R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2; say(`Grown, ${st.x} and ${st.y2} each spoke for their people when the old quarrel flared. They met at ${st.school} and settled it over the same table where they had copied the book.`, 'arc'); }
        else { addGriev(a, b, 1); say(`Grown, ${st.x} and ${st.y2} found themselves on opposite sides when the old quarrel flared. ${st.y2} was killed in it, and ${st.x} never went back to the school.`, 'arc'); }
        return 'done'; },
    ],
    tale: st => `**The Same Book.** ${st.x} and ${st.y2}, of feuding families, learned to write at the Ṭaḍoro school in ${st.school}. ${st.peace ? 'Grown, they ended the feud at the same table.' : 'The feud was stronger than the friendship, and one of them died in it.'}` },
