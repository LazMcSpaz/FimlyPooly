ARCS.push(
  // 11 ---------------------------------------------------------------
  { id: 'healer', title: () => "The Healer's Field", lesson: st => st.paid ? 'what is owed to those who save you is owed for ever' : 'ingratitude is a debt that comes due',
    start: () => { if (!W.tadoro.length) return null; const g = pick(roduro()); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.heir = cast(g, 14, 20, { fresh: true, sex: 'm', house: g.house }); st.he = cast(null, 30, 45, { people: 'Tadoro', sex: rnd() < .6 ? 'f' : 'm' }); st.ill = pick(['a wound gone bad', 'a fever no one else could break', 'a fall from the quarry face']); st.mo = cast(g, 40, 50, { fresh: true, sex: 'f', house: g.house });
        say(`${st.heir.name}, heir of ${g.name}, lay dying of ${st.ill}. His mother ${st.mo.name} sent for the Ṭaḍoro healer ${who(st, st.he)}, whom the council had refused to let inside the walls.`, 'arc');
        beat(st, `${st.heir.given}, heir of ${g.name}, lay dying of ${st.ill}. His mother sent for the Ṭaḍoro healer ${st.he.given}, though the council had never let ${pr(st.he).him} inside the walls.`); return [0, 0]; },
      st => { const g = G(st.g); tagFor(st.he, `who saved the heir of ${g.name}`);
        say(`${st.he.name} sat with ${st.heir.name} nine nights and brought him back. The council promised ${pr(st.he).him} a house and a field at ${seat(g).name} for as long as ${pr(st.he).his} line lasted.`, 'arc');
        beat(st, `${pr(st.he).He} sat nine nights by the bed and brought the boy back. The council promised ${pr(st.he).him} a house and a field for as long as ${pr(st.he).his} line lasted.`); return [5, 15]; },
      st => { say(`${st.he.name} stayed at ${seat(G(st.g)).name}, taught the midwives what ${pr(st.he).he} knew, and was buried there among the houses.`, 'arc'); die(st.he); beat(st, `${pr(st.he).He} stayed, taught the midwives what ${pr(st.he).he} knew, and was buried among the houses.`); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.paid = rnd() < .55; st.gd = cast(null, 20, 30, { people: 'Tadoro', fresh: true, sex: 'f', house: st.he.house }); tagFor(st.heir, st.paid ? `who kept his promise to the healer` : `who took back the healer's field`);
        if (st.paid) { addCustom(g, `a seat at the council of ${g.name} is kept for the line of the healer ${st.he.given}`); say(`When ${st.heir.name} became head of ${g.name}, the healer's granddaughter ${st.gd.name} asked if the promise still held. He gave her a seat on his council.`, 'arc'); beat(st, `When ${st.heir.given} ruled, the healer's granddaughter ${st.gd.given} came to ask if the promise still held. He gave her a seat on his council, and her line has kept it.`); return 'done'; }
        g.wealth = Math.max(0, g.wealth - 1); say(`${st.heir.name}, now head of ${g.name}, took back the healer's field to give to a cousin. ${st.gd.name} and her family left, and the Ṭaḍoro stopped coming to ${seat(g).name}.`, 'arc'); beat(st, `When ${st.heir.given} ruled, he took the healer's field back to give to a cousin. Her granddaughter left, and the Ṭaḍoro stopped coming.`); return [10, 25]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'done'; g.pop = Math.max(1, g.pop - 1); die(st.heir); st.wife = cast(g, 40, 55, { fresh: true, sex: 'f' });
        say(`A sickness came to ${seat(g).name}, and there was no healer left who knew it. ${st.heir.name}'s wife died of it, and he sent to the Ṭaḍoro for help too late. He died the same year.`, 'arc'); leave('saying', `"a ${g.name.replace(/^the /, '')} promise": one kept only while the sickness lasts`, g);
        beat(st, `Years later a sickness came that no one left in the town knew how to treat. ${st.heir.given}'s wife died of it, and he sent to the Ṭaḍoro for help too late.`); return 'done'; },
    ] },
  // 12 ---------------------------------------------------------------
  { id: 'lovers', title: st => st.ending === 'drowned' ? 'The Winter Crossing' : st.ending === 'exile' ? 'The Hut on the Shore' : `The Child of ${st.two ? 'Two Tongues' : 'Both Houses'}`, lesson: st => st.ending === 'bridge' ? 'love that is forbidden finds another way' : st.ending === 'exile' ? 'to choose love can cost everything else' : 'those who forbid love reap grief',
    start: () => { const p = pairsNear(90, (a, b) => a.people !== b.people || griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.two = a.people !== b.people; st.him = cast(a, 18, 24, { fresh: true, sex: 'm' }); st.her = cast(b, 17, 22, { fresh: true, sex: 'f' }); st.place = (pick(W.towns.filter(t => !t.ruin && (t.neutral || t.holder === a.id || t.holder === b.id))) || seat(a)).name;
        say(`${st.him.name} of ${a.name} and ${st.her.name} of ${b.name} met at the midsummer fair at ${st.place}. By the autumn they wished to marry.`, 'arc');
        beat(st, `${st.him.given} of ${a.name} and ${st.her.given} of ${b.name} met at the midsummer fair at ${st.place}, and by autumn they meant to marry.`); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.fa = cast(b, 45, 60, { fresh: true, sex: 'm', house: st.her.house });
        say(`Both families forbade it. ${st.her.name}'s father ${st.fa.name} locked her in for the winter, and ${st.him.name} was sent to the high pastures.`, 'arc');
        beat(st, `Both families forbade it. Her father ${st.fa.given} kept her indoors all winter, and he was sent away to the high pastures.`); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.ending = pick(['drowned', 'exile', 'bridge']);
        if (st.ending === 'drowned') { die(st.him); die(st.her); addGriev(a, b, 1.5); addGriev(b, a, 1.5); say(`On the longest night ${st.him.name} and ${st.her.name} tried to cross the water to run away together. The ice broke under them. They were found in the spring, still holding hands.`, 'arc');
          beat(st, `On the longest night they tried to cross the frozen water together to run away. The ice broke, and they were found in the spring, still holding hands.`); return [1, 3]; }
        if (st.ending === 'exile') { say(`${st.him.name} and ${st.her.name} ran away together, and both their peoples cast them out. They built a hut on the shore between the two lands.`, 'arc'); beat(st, `They ran away together, and both their peoples cast them out. They built a hut on the shore between the two lands.`); return [20, 40]; }
        say(`${st.him.name} and ${st.her.name} ran away together. Their families cursed them, and in time the curses wore out.`, 'arc'); beat(st, `They ran away together. Their families cursed them, and in time the curses wore out.`); return [20, 30]; },
      st => { const a = G(st.a), b = G(st.b);
        if (st.ending === 'drowned') { die(st.fa); say(`${st.fa.name} never forgave himself. He paid for a bridge where the lovers had drowned and walked across it every day until he died.`, 'arc'); beat(st, `Her father paid for a bridge at the place where they drowned, and walked across it every day until he died.`); return 'done'; }
        if (st.ending === 'exile') { die(st.him); die(st.her); say(`${st.him.name} and ${st.her.name} grew old in the hut on the shore. Neither family came to bury them; fishermen did it.`, 'arc'); beat(st, `They grew old there. Neither family came when they died, and the fishermen buried them.`); return 'done'; }
        if (!alive2(st.a, st.b)) return 'done'; st.child = cast(a, 20, 28, { fresh: true, house: st.him.house }); R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2;
        say(`${st.child.name}, the child of ${st.him.name} and ${st.her.name}, grew up ${st.two ? 'speaking both tongues' : 'belonging to both houses'}. When ${a.name} and ${b.name} next quarrelled, it was ${st.child.name} who carried words between them, and the quarrel ended.`, 'arc');
        beat(st, `Their child ${st.child.given} grew up ${st.two ? 'speaking both tongues' : 'at home in both houses'}, and when the two peoples next quarrelled, it was ${st.child.given} who carried words between them until it ended.`); return 'done'; },
    ] },
  // 13 ---------------------------------------------------------------
  { id: 'tender', title: () => 'The Tender Who Would Not', lesson: st => st.turned ? 'what you build to harm will one day be turned on you' : 'some skills should not be sold to anger',
    start: () => { const p = pairsNear(70, (a, b) => a.people === 'Roduro' && griev(a, b) >= 1.5)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.t = cast(a, 50, 65, { sex: 'm' }); st.ap = cast(a, 16, 20, { fresh: true });
        say(`${cap(a.name)} ordered their eldest Stone Tender, ${who(st, st.t)}, to grow a war-wall facing ${b.name}. He refused, saying stone was grown for homes and the dead, not for killing. He was sent away, and his apprentice ${st.ap.name} went with him.`, 'arc');
        beat(st, `${cap(a.name)} ordered their eldest Stone Tender, ${st.t.given}, to grow a war-wall facing ${b.name}. He said stone was for homes and the dead, and refused, and they sent him away. His apprentice ${st.ap.given} went with him.`); return [1, 5]; },
      st => { const h = pick(live().filter(g => g.people === 'Horaro')); st.hs = h ? seat(h).name : 'the shore'; tagFor(st.t, `the Tender who would not grow a war-wall`);
        say(`${st.t.name} and ${st.ap.name} went to live among the Horaro at ${st.hs} and grew pilings for their stilt houses.`, 'arc'); beat(st, `They went to the Horaro at ${st.hs} and grew pilings for their stilt houses instead.`); return [3, 10]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.turned = rnd() < .5;
        if (st.turned) { say(`${cap(a.name)} sent for ${st.ap.name} with an offer of a house of ${pr(st.ap).his} own. ${pr(st.ap).He} went back and grew the war-wall. ${st.t.name} did not say goodbye.`, 'arc'); beat(st, `Years later ${a.name} offered ${st.ap.given} a house of ${pr(st.ap).his} own to come back and grow the wall. ${pr(st.ap).He} went. The old man would not say goodbye.`); return [10, 25]; }
        say(`${cap(a.name)} sent for ${st.ap.name} with an offer of a house of ${pr(st.ap).his} own. ${pr(st.ap).He} sent back a piling-stone instead of an answer.`, 'arc'); beat(st, `Years later ${a.name} offered ${st.ap.given} a house of ${pr(st.ap).his} own to come back and grow the wall. ${pr(st.ap).He} sent back a piling-stone instead of an answer.`); return [10, 25]; },
      st => { const a = G(st.a), b = G(st.b); die(st.t); if (!alive2(st.a, st.b)) return 'done';
        if (st.turned) { const t = townsOf(a).filter(t => t.id !== a.seat)[0]; if (t) { t.holder = b.id; st.town = t.name; addGriev(a, b, 3); say(`${cap(b.name)} took ${t.name}. Its war-wall, grown by ${st.ap.name}, now faces ${a.name}. ${st.t.name} had died the winter before.`, 'arc'); beat(st, `Then ${b.name} took the town, and the wall ${st.ap.given} had grown now faced the people who ordered it. The old Tender had died the winter before.`); } else beat(st, `The old Tender died before the wall was ever used.`); }
        else { R(a, b).trust += 1; say(`When ${st.t.name} died, both ${a.name} and ${b.name} sent mourners to ${st.hs}. The war-wall was never built.`, 'arc'); beat(st, `When the old man died, both ${a.name} and ${b.name} sent mourners, and the wall was never built.`); }
        return 'done'; },
    ] },
  // 14 ---------------------------------------------------------------
  { id: 'omen', title: st => `The Priestess at ${st.at}`, lesson: st => st.heeded ? 'heed the warnings you do not want to hear' : 'those who mock warnings learn too late',
    start: () => { const g = pick(live().filter(g => townsOf(g).some(t => W.qotiro.some(q => q.at === t.name)))); if (!g) return null; return { g: g.id, town: townsOf(g).find(t => W.qotiro.some(q => q.at === t.name)).id }; },
    steps: [
      st => { const g = G(st.g); st.p = cast(null, 50, 65, { people: 'Qotiro', sex: 'f' }); st.at = T(st.town).name; st.how = pick(['read the smoke', 'read the bones of a gull', 'watched the birds leave the marsh in the wrong season']); st.danger = coast2(g) ? 'the sea would come over the shore' : 'the hill above the town would come down'; st.head = cast(g, 40, 60);
        say(`${who(st, st.p)}, a Qotiro priestess living at ${st.at}, ${st.how} and told ${g.name} that ${st.danger} within the year.`, 'arc');
        beat(st, `${st.p.given}, an old Qotiro priestess living at ${st.at}, ${st.how}, and told the town that ${st.danger} within the year.`); return [0, 0]; },
      st => { const g = G(st.g); st.fam = cast(g, 30, 45, { fresh: true, sex: 'f' });
        say(`${who(st, st.head)} laughed at her in front of the council. Only ${st.fam.name} believed her and moved her children up to the high pasture.`, 'arc');
        beat(st, `${st.head.given} laughed at her in front of the council. Only one woman, ${st.fam.given}, believed her and moved her children up to the high pasture.`); return [0, 1]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.heeded = rnd() < .4; g.pop = Math.max(1, g.pop - (st.heeded ? 0 : 1)); const came = st.danger.replace('would come', 'came'); tagFor(st.p, `who foretold the disaster at ${st.at}`);
        if (st.heeded) { say(`In the weeks before it came, more families followed ${st.fam.name} up the hill, and ${st.head.name} at last ordered the rest out. When ${came}, almost everyone lived.`, 'arc'); beat(st, `In the last weeks more families followed her up the hill, and at last ${st.head.given} ordered everyone out. When ${came}, almost no one died.`); }
        else { st.lost = cast(g, 10, 16, { fresh: true, house: st.head.house }); die(st.lost); say(`${cap(came)} that autumn, as ${st.p.name} had said. Half of ${st.at} was lost, ${st.head.name}'s own child ${st.lost.name} among the dead.`, 'arc'); beat(st, `That autumn ${came}. Half the town was lost, and ${st.head.given}'s own child was among the dead.`); }
        return [0, 2]; },
      st => { const g = G(st.g); die(st.p);
        if (st.heeded) { if (g && !g.gone) addCustom(g, `${g.name} hear any Qotiro priestess who asks to speak, since the warning of ${st.p.given}`); say(`${st.p.name} lived out her life at ${st.at} as an honoured guest. When she died, the town buried her on the hill where they had waited.`, 'arc'); beat(st, `She lived out her life there as an honoured guest, and they buried her on the hill where they had waited.`); }
        else { say(`${st.p.name} left the island on the next boat and was never seen again. ${st.head.name} went up to the high pasture every year after, to the place where ${st.fam.name} had waited with her children.`, 'arc'); beat(st, `The priestess left on the next boat and was never seen again. Every year afterwards ${st.head.given} climbed to the high pasture where the one family that listened had waited.`); }
        return 'done'; },
    ] },
  // 15 ---------------------------------------------------------------
  { id: 'gift', title: () => 'The Paid Gift', lesson: st => st.mended ? 'a gift is a bond, not a bargain' : 'a gift paid for is a bond refused',
    start: () => { const p = pairsNear(80, (a, b) => (a.people === 'Horaro') !== (b.people === 'Horaro'))[0]; return p ? { h: (p[0].people === 'Horaro' ? p[0] : p[1]).id, r: (p[0].people === 'Horaro' ? p[1] : p[0]).id } : null; },
    steps: [
      st => { const h = G(st.h), r = G(st.r); st.what = pick(["a whole season's catch of eels", 'a new boat', 'the feast for their eldest daughter\'s wedding']); st.hh = cast(h, 40, 60); st.rh = cast(r, 40, 60); st.pay = W.island.coin ? 'its price in coin' : 'its exact worth in grain and sheep';
        say(`After a hard year, ${who(st, st.hh)} of ${h.name} gave ${r.name} ${st.what}, as Horaro do for neighbours. ${who(st, st.rh)} tallied it and sent back ${st.pay} the next day.`, 'arc');
        beat(st, `After a hard year, ${st.hh.given} of ${h.name} gave their Roduro neighbours ${st.what}, as Horaro do. ${st.rh.given} of ${r.name}, meaning to be fair, tallied it and sent back ${st.pay} the next day.`); return [0, 0]; },
      st => { const h = G(st.h), r = G(st.r); addGriev(h, r, 2); R(h, r).noGift = true;
        say(`${cap(h.name)} took the payment as an insult: among Horaro, paying for a gift means refusing the bond it offers. ${st.hh.name} sent the payment back untouched, and the two peoples stopped speaking.`, 'arc');
        beat(st, `To the Horaro, paying for a gift means refusing the friendship that comes with it. ${st.hh.given} sent the payment back untouched, and the two peoples stopped speaking.`); return [5, 15]; },
      st => { const r = G(st.r); st.boy = cast(r, 10, 14, { fresh: true, sex: 'm', house: st.rh.house }); st.friend = cast(G(st.h), 10, 14, { fresh: true });
        say(`${st.boy.name}, grandson of ${st.rh.name}, ran off every summer to the Horaro boats and learned to fish with ${st.friend.name}. His family beat him for it and he went anyway.`, 'arc');
        beat(st, `${st.rh.given}'s grandson ${st.boy.given} kept running off to the Horaro boats every summer to fish with a boy called ${st.friend.given}. His family beat him for it, and he kept going.`); return [15, 30]; },
      st => { const h = G(st.h), r = G(st.r); if (!alive2(st.h, st.r)) return 'fail'; st.mended = rnd() < .6;
        if (st.mended) { R(h, r).griev = {}; settle(h, r); R(h, r).noGift = false; R(h, r).ties.add('gift'); addCustom(r, `${r.name} never pay for a Horaro gift`);
          say(`When ${st.boy.name} became head of ${r.name}, he went to ${seat(h).name} with no coin at all, only a boat he had built himself, and gave it to ${st.friend.name}. The two peoples have exchanged gifts at midwinter ever since.`, 'arc');
          beat(st, `When ${st.boy.given} became head of ${r.name}, he went to the Horaro with no coin at all, only a boat he had built with his own hands, and gave it to ${st.friend.given}. The two peoples have exchanged gifts every midwinter since.`); }
        else { addGriev(h, r, 1); say(`When ${st.boy.name} became head of ${r.name}, he went to ${seat(h).name} with a gift. ${cap(h.name)} sent it back with payment, to the last coin.`, 'arc'); beat(st, `When ${st.boy.given} became head of ${r.name}, he took them a gift. They sent it back with payment, counted to the last coin.`); }
        return 'done'; },
    ] },
  // 16 ---------------------------------------------------------------
  { id: 'poison', title: () => 'The Cup at the Feast', lesson: st => st.spoke ? 'what is taken by blood is held by fear, and the truth outlives it' : 'what is taken by blood is held by fear',
    start: () => { const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.uncle = cast(g, 35, 45, { fresh: true, sex: 'm', house: g.house }); st.nephew = cast(g, 6, 9, { fresh: true, sex: 'm', house: g.house }); st.mother = cast(g, 28, 35, { fresh: true, sex: 'f' }); st.servant = cast(g, 15, 20, { fresh: true });
        say(`The head of ${g.name} died suddenly at a feast. His brother ${st.uncle.name} took the seat, because the heir, the boy ${st.nephew.name}, was only seven. The boy's mother ${st.mother.name} said the wine had been poisoned, and was not believed.`, 'arc');
        beat(st, `The head of ${g.name} fell dead at a feast. His brother ${st.uncle.given} took the seat, because the heir, ${st.nephew.given}, was only a boy. The boy's mother ${st.mother.given} said the wine had been poisoned, and nobody listened.`); return [5, 10]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; tagFor(st.uncle, `who took the seat of ${g.name} after a death at a feast`);
        say(`${st.uncle.name} ruled ${g.name} well. He also slept with guards at his door and a taster at his table, and kept ${st.nephew.name} close where he could watch him.`, 'arc');
        beat(st, `${st.uncle.given} ruled well. He also slept with guards at his door and a taster at his table, and kept the boy where he could see him.`); return [10, 20]; },
      st => { die(st.servant); say(`${st.servant.name}, who had poured the wine at the feast, lay dying, and asked for ${st.nephew.name}. ${pr(st.servant).He} told him who had handed ${pr(st.servant).him} the cup.`, 'arc');
        beat(st, `When the servant who had poured the wine lay dying, ${pr(st.servant).he} sent for ${st.nephew.given} and told him who had handed ${pr(st.servant).him} the cup.`); return [0, 2]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.spoke = rnd() < .55;
        if (st.spoke) { say(`${st.nephew.name} stood up before the council and named his uncle. ${st.uncle.name} did not deny it. He was walked to the boundary stones and sent away with nothing, and ${st.nephew.name} took his father's seat.`, 'arc'); beat(st, `${st.nephew.given} stood up in front of the council and named his uncle, and ${st.uncle.given} did not deny it. They walked him to the boundary stones and sent him away with nothing.`); }
        else { say(`${st.nephew.name} said nothing. He waited for his uncle to die, and his uncle's sons fought over the seat as their father had taken it. Both died of it, and the seat came back to ${st.nephew.name}.`, 'arc'); beat(st, `${st.nephew.given} kept it to himself and waited. When his uncle died, the uncle's two sons fought over the seat, and both died of it, and it came back to him.`); }
        return [5, 20]; },
      st => { const g = G(st.g); die(st.mother); if (g && !g.gone) addCustom(g, `a new head of ${g.name} must eat from the common pot at their first feast`);
        say(`${st.mother.name} lived to see her son rule. At her funeral ${st.nephew.name} ate from the common pot with everyone else, and it has been the custom at every feast since.`, 'arc'); beat(st, `His mother lived to see him rule. At her funeral he ate from the common pot with everyone else, and every head since has done the same.`); return 'done'; },
    ] },
  // 17 ---------------------------------------------------------------
  { id: 'wall', title: st => `The Shut Gates of ${st.name}`, lesson: st => st.opened ? 'walls keep out more than enemies, and gates can open again' : 'walls keep out more than enemies',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const t = pick(W.towns.filter(t => !t.ruin && t.holder && (t.neutral || ['crossing', 'harbour', 'grain', 'valley'].includes(t.kind)))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.head = cast(g, 40, 60); say(`Afraid of the newcomers, ${who(st, st.head)} of ${g.name} had a wall grown around ${t.name} and closed its gates to all strangers.`, 'arc'); beat(st, `Afraid of the newcomers, ${st.head.given} had a wall grown around ${st.name} and closed the gates to every stranger.`); return [1, 4]; },
      st => { const t = T(st.town); if (t.ruin) return 'fail'; st.kid = cast(null, 6, 9, { people: W.qotiro.length ? 'Qotiro' : 'Tadoro', fresh: true }); die(st.kid);
        say(`That winter a ${st.kid.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'} child, ${st.kid.name}, was found frozen outside the north gate of ${st.name}. The guards had been ordered not to open it at night.`, 'arc');
        beat(st, `That winter a ${st.kid.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'} child was found frozen against the north gate. The guards had been told not to open it at night.`); return [15, 30]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; t.size = Math.max(0, (t.size || 1) - 1); g.wealth = Math.max(0, g.wealth - 1); st.girl = cast(g, 15, 20, { fresh: true, sex: 'f', house: st.head.house });
        say(`The traders went round ${st.name} to other towns, and the young went with them. Half the houses inside the wall stood empty. ${st.girl.name}, granddaughter of ${st.head.name}, began letting traders in through a side gate at night.`, 'arc');
        beat(st, `The traders went round to other towns, and the young followed them, until half the houses inside the wall were empty. Then ${st.head.given}'s granddaughter ${st.girl.given} began letting traders in at night through a side gate.`); return [3, 10]; },
      st => { const g = G(st.g), t = T(st.town); if (!g || g.gone || t.ruin || t.holder !== g.id) return 'fail'; st.opened = rnd() < .6;
        if (st.opened) { say(`When ${st.girl.name} sat on the council, ${g.name} opened the gates of ${st.name} and cut a market square where the north gate had been. A stone in the square carries the name of the frozen child.`, 'arc'); beat(st, `When ${st.girl.given} sat on the council, the gates were opened for good and a market square was cut where the north gate had stood. A stone in the square carries the frozen child's name.`); }
        else { say(`${st.girl.name} was caught and sent away from ${st.name}. The wall still stands, and the town inside it is quiet.`, 'arc'); beat(st, `She was caught and sent away, and the wall still stands around a quiet town.`); }
        return 'done'; },
    ] },
  // 18 ---------------------------------------------------------------
  { id: 'vigil', title: st => `${st.p.given}'s Vigil`, lesson: "one person's courage can carry a whole town",
    start: () => { const t = pick(W.towns.filter(t => !t.ruin && t.holder && ['valley', 'crossing', 'grain', 'harbour', 'fishing'].includes(t.kind))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const g = G(st.g), t = T(st.town); st.name = t.name; st.sea = ['harbour', 'fishing'].includes(t.kind); st.role = pick(['widow', 'old shepherd', 'fisher boy', 'blind miller']); st.p = cast(g, st.role === 'fisher boy' ? 12 : 55, st.role === 'fisher boy' ? 15 : 75, { fresh: true, sex: st.role === 'widow' ? 'f' : 'm' });
        st.what = st.sea ? 'kept the beacon lit on the point all through a storm night, so the boats could find their way home' : 'stood at the old sluice all night as the river rose, working the gate by hand while the town slept';
        say(`A great storm came to ${st.name}. ${st.p.name}, ${/^[aeiou]/.test(st.role) ? 'an' : 'a'} ${st.role}, ${st.what}.`, 'arc');
        beat(st, `In the great storm, ${st.p.given}, ${/^[aeiou]/.test(st.role) ? 'an' : 'a'} ${st.role} of ${st.name}, ${st.what}.`); return [0, 0]; },
      st => { st.lived = rnd() < .3; if (!st.lived) die(st.p); st.saved = cast(G(st.g), 8, 14, { fresh: true });
        say(st.lived ? `In the morning ${st.p.name} was found alive at the post, and never walked well again.` : `In the morning ${st.p.name} was found dead of cold at the post. ${st.sea ? 'Eleven boats had come home.' : 'The lower town was dry.'}`, 'arc');
        beat(st, st.lived ? `${pr(st.p).He} was found alive at the post in the morning, and never walked well again.` : `${pr(st.p).He} was found at the post in the morning, dead of cold. ${st.sea ? 'Eleven boats had come home in the dark.' : 'Not one house in the lower town had flooded.'}`); return [20, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'done'; addCustom(g, pick([`on the night of ${st.p.given}'s vigil the people of ${st.name} keep one lamp burning till dawn`, `children of ${st.name} are told the story of ${st.p.given} on the night they first stay up till dawn`, `a stone at ${st.name} carries ${st.p.given}'s name, and no one may sit on it`]));
        say(`${st.saved.name}, who had been a child in ${st.name} that night, named a grandchild after ${st.p.given}. Many families in ${st.name} have done the same since.`, 'arc'); beat(st, `${st.saved.given}, who was a child in the town that night, named a grandchild after ${pr(st.p).him}, and half the families in ${st.name} have done the same since.`); return 'done'; },
    ] },
  // 19 ---------------------------------------------------------------
  { id: 'vow', title: st => `The Shrine at ${st.at}`, lesson: st => st.kept ? 'a vow to the gods is paid in full' : 'the gods remember what people forget',
    start: () => W.y > 40 ? { g: pick(live()).id } : null,
    steps: [
      st => { const g = G(st.g); st.god = g.people === 'Horaro' ? 'Horahìda of the seas' : pick(['Guʻehiqì of the fruit and root', 'Dodìṭo of the stone']); st.at = seat(g).name; st.el = cast(g, 55, 70); st.what = pick([`raise a shrine at ${st.at} greater than their own hall`, `give a tenth of every harvest for three generations to a shrine at ${st.at}`, `grow a shrine of living stone at ${st.at}, its roof higher than any house`]);
        say(`In the third year of drought, ${who(st, st.el)} led the elders of ${g.name} to swear before ${st.god} that if rain came, they would ${st.what}. The rain came within the month.`, 'arc');
        beat(st, `In the third year of the drought, old ${st.el.given} led the elders of ${g.name} to swear before ${st.god} that if rain came they would ${st.what}. It rained within the month.`); return [5, 15]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.kept = rnd() < .5; die(st.el); tagFor(st.el, `who swore the vow to ${st.god}`);
        if (st.kept) { g.wealth = Math.max(0, g.wealth - 1); leave('holy', `the great shrine of ${st.god} at ${st.at}, raised to pay a vow`, g); say(`${cap(g.name)} spent a generation's wealth to keep the vow to ${st.god}. ${st.el.name} died the week the roof was finished.`, 'arc'); beat(st, `They kept the vow, though it took a generation's wealth. ${st.el.given} died the week the roof was finished.`); return 'done'; }
        say(`The good years came, and ${g.name} built less than they had sworn, then less again. ${st.el.name} died ashamed.`, 'arc'); beat(st, `The good years came, and they built less than they had sworn, then less again. ${st.el.given} died ashamed of it.`); return [15, 40]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; g.pop = Math.max(1, g.pop - 1); st.ch = cast(g, 6, 10, { fresh: true }); die(st.ch);
        say(`Drought came again to ${g.name}, worse than before. Among the first to die was ${st.ch.name}, a great-grandchild of ${st.el.name}.`, 'arc'); beat(st, `Then the drought came back, worse, and among the first to die was a great-grandchild of the old elder.`); return [0, 2]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; leave('holy', `the shrine of ${st.god} at ${st.at}, finished late`, g);
        say(`This time no one dared to swear anything. ${cap(g.name)} finished the shrine to ${st.god} at its first promised size, with nothing left to spare.`, 'arc'); beat(st, `This time nobody dared to swear anything. They finished the shrine as first promised, with nothing left over.`); return 'done'; },
    ] },
  // 20 ---------------------------------------------------------------
  { id: 'students', title: () => 'The Same Book', lesson: st => st.peace ? 'children who learn together find it hard to make war' : 'a feud can be stronger than any friendship',
    start: () => { if (!W.island.schools) return null; const p = pairsNear(80, (a, b) => griev(a, b) + griev(b, a) >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.school = (W.towns.find(t => t.school && !t.ruin) || seat(a)).name; st.x = cast(a, 10, 12, { fresh: true }); st.y2 = cast(b, 10, 12, { fresh: true }); st.tch = cast(null, 40, 60, { people: 'Tadoro' }); st.book = pick(['the old law of the springs', 'a book of sea charts', 'the songs of the first houses']);
        say(`At the Ṭaḍoro school in ${st.school}, the teacher ${who(st, st.tch)} set ${st.x.name} of ${a.name} and ${st.y2.name} of ${b.name}, whose families did not speak, to copy ${st.book} together.`, 'arc');
        beat(st, `At the Ṭaḍoro school in ${st.school}, the teacher ${st.tch.given} sat ${st.x.given} of ${a.name} and ${st.y2.given} of ${b.name} at one desk to copy ${st.book}, knowing their families did not speak.`); return [2, 5]; },
      st => { say(`${st.x.name} and ${st.y2.name} finished copying ${st.book} and each kept half the pages. They were friends from then on.`, 'arc'); beat(st, `When they finished, each kept half the pages, and they were friends from then on.`); return [15, 25]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.peace = rnd() < .65; st.why = R(a, b).quarrels[0] || 'grazing on the hills between them';
        if (st.peace) { R(a, b).griev = {}; settle(a, b); R(a, b).trust += 2; say(`Grown, ${st.x.name} and ${st.y2.name} each spoke for their people when the quarrel over ${st.why.length > 60 ? 'the old wrongs' : st.why} flared. They met at ${st.school}, each brought their half of the book, and settled it at the same desk.`, 'arc');
          beat(st, `Grown, they each spoke for their people when the old quarrel flared up. They met at the school with their halves of the book and settled it at the same desk.`); }
        else { die(st.y2); addGriev(a, b, 1); say(`Grown, ${st.x.name} and ${st.y2.name} found themselves on opposite sides when the old quarrel flared. ${st.y2.name} was killed in it. ${st.x.name} sent ${pr(st.x).his} half of ${st.book} to ${st.y2.name}'s widow and never went back to the school.`, 'arc');
          beat(st, `Grown, they found themselves on opposite sides when the old quarrel flared, and ${st.y2.given} was killed in it. ${st.x.given} sent ${pr(st.x).his} half of the book to the widow and never went back to the school.`); }
        return 'done'; },
    ] },
);
