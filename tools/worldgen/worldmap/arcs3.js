// ---------- the cast: named people who live, age and die across stories ----------
W.cast = [];
const SEX = () => (rnd() < .5 ? 'm' : 'f');
const pr = p => p.sex === 'f' ? { he: 'she', his: 'her', him: 'her', He: 'She', His: 'Her' } : { he: 'he', his: 'his', him: 'him', He: 'He', His: 'His' };
const fullName = (given_, people, house) => people === 'Roduro' ? `${given_} of the ${house} House` : people === 'Horaro' ? `${given_} of the ${house}` : `${given_} ${house}`;
const age = p => W.y - p.born;
// a new person, or (sometimes) someone the island already knows from another story
function cast(g, minAge, maxAge, opts = {}) {
  if (!opts.fresh && g && rnd() < .4) {
    const old = shuffle(W.cast.filter(p => p.g === g.id && !p.died && !p.busy && age(p) >= minAge && age(p) <= maxAge && p.tag && (!opts.sex || p.sex === opts.sex)))[0];
    if (old) { old.busy = true; old.reused = true; return old; }
  }
  const people = opts.people || (g ? g.people : 'Roduro');
  const house = opts.house || (g ? houseOf(g) : pick(PEOPLE[people].houses));
  const p = { given: given(people), sex: opts.sex || SEX(), born: W.y - (minAge + Math.floor(rnd() * (maxAge - minAge + 1))), g: g ? g.id : null, people, house, busy: true };
  p.name = fullName(p.given, people, house); W.cast.push(p); return p;
}
// how a person is named in a line: their name, plus what the island remembers them for (once per story)
const who = (st, p) => { st.named = st.named || new Set(); if (p.reused && p.tag && !st.named.has(p)) { st.named.add(p); return `${p.name}, ${p.tag},`; } st.named.add(p); return p.name; };
const tagFor = (p, t) => { if (!p.tag) p.tag = t; };
const die = p => { p.died = W.y; };
const freeCast = st => { for (const k in st) if (st[k] && st[k].given && st[k].busy) st[k].busy = false; };
const beat = (st, t) => { (st.beats = st.beats || []).push(t); };
const coast2 = g => coastal(g);

const ARCS = [
  // 1 ---------------------------------------------------------------
  { id: 'guest', title: st => `The Guest at ${st.at}`, lesson: st => st.handed ? 'a guest under your roof is sacred, and so is justice for one' : 'a guest under your roof is sacred',
    start: () => { const p = pairsNear(90)[0]; return p && W.y > 15 ? { host: p[0].id, guest: p[1].id } : null; },
    steps: [
      st => { const h = G(st.host), g = G(st.guest); st.at = seat(h).name; st.head = cast(h, 40, 65); st.son = cast(h, 18, 28, { fresh: true, sex: 'm', house: st.head.house }); st.v = cast(g, 20, 30, { fresh: true, sex: 'm' }); st.mother = cast(g, 45, 60, { fresh: true, sex: 'f', house: st.v.house });
        say(`${who(st, st.v)} came to ${st.at} to ask for the hand of a daughter of ${h.name}, and ${who(st, st.head)} welcomed him at his own table.`, 'arc');
        beat(st, `${st.v.name} came to ${st.at} to ask for a bride, and ${st.head.name} sat him at his own table.`); return [0, 0]; },
      st => { const h = G(st.host), g = G(st.guest); die(st.v); addGriev(g, h, 5); tagFor(st.head, `whose son killed a guest at his table`);
        say(`On the third night of the feast, ${st.head.name}'s son ${st.son.name} quarrelled with ${st.v.name} over an old insult between their peoples and stabbed him under his father's roof. ${st.head.name} would not give his son up.`, 'arc');
        beat(st, `On the third night his son ${st.son.given} quarrelled with the guest over an old insult and stabbed him by the hearth, and ${st.head.given} would not give his son up.`); return [1, 3]; },
      st => { const h = G(st.host), g = G(st.guest); addCustom(g, `no one of ${g.name} will eat under a roof of ${h.name}`); for (const o of live()) if (o !== h) R(h, o).trust -= 1;
        say(`${who(st, st.mother)}, mother of the dead man, walked to ${st.at} alone and asked for her son's body. ${st.head.name} gave it to her and nothing else. ${cap(g.name)} swore never again to eat under a roof of ${h.name}, and other peoples grew slow to accept ${h.name}'s hospitality.`, 'arc');
        beat(st, `His mother walked to ${st.at} alone to carry the body home. She asked for nothing else, and was given nothing else. Her people swore never to eat under that roof again, and the rest of the island grew wary of it too.`); return [5, 15]; },
      st => { const h = G(st.host), g = G(st.guest); if (!alive2(st.host, st.guest)) return 'fail'; st.handed = rnd() < .45;
        if (st.handed) { die(st.son); R(g, h).griev = {}; settle(g, h); say(`When no one would trade with ${h.name} any more, the council overruled ${st.head.name} and gave ${st.son.name} to ${g.name}. He was drowned at the boundary. ${st.head.name} did not leave his house for a year.`, 'arc');
          beat(st, `Years later, with no one willing to trade with them, ${st.head.given}'s own council gave the son up. He was drowned at the boundary, and his father did not leave his house for a year.`); }
        else { h.pop = Math.max(1, h.pop - 1); die(st.son); st.d = pick(['the great hall burned with the feast-fire still in it', 'a fever went through the seat and took the young first']); say(`At ${st.at} ${st.d}. ${st.son.name} was among the dead. People all over the island said it was the price of the guest.`, 'arc');
          beat(st, `Then at ${st.at} ${st.d}, and ${st.son.given} died with the rest. Nobody on the island thought it was chance.`); }
        return [10, 30]; },
      st => { const h = G(st.host), g = G(st.guest); if (!alive2(st.host, st.guest)) return 'done'; die(st.head); st.amends = rnd() < .5; const heir = cast(h, 25, 40, { fresh: true });
        if (st.amends) { R(g, h).trust += 1; say(`After ${st.head.name} died, his grandchild ${heir.name} walked to the grave of ${st.mother.name} with salt and bread and stood there a whole day. ${cap(g.name)} let ${h.name} eat at their tables again, though they never seat them by the hearth.`, 'arc');
          beat(st, `A grandchild of ${st.head.given} finally carried salt and bread to the mother's grave and stood there a whole day. ${cap(g.name)} let them eat at their tables again after that, but never by the hearth.`); }
        else { say(`${st.head.name} died unforgiven. ${cap(g.name)} sent no one to the burial.`, 'arc'); beat(st, `${st.head.given} died unforgiven, and no one from the dead guest's people came to bury him.`); }
        return 'done'; },
    ] },
  // 2 ---------------------------------------------------------------
  { id: 'deepMine', title: st => `The Hollow under ${st.name}`, lesson: 'take only what the land gives',
    start: () => { const t = pick(W.towns.filter(t => t.mine && !t.ruin && W.y - t.mine >= 40 && t.kind === 'ore' && !W.groups.some(g => g.seat === t.id))); return t && G(t.holder) ? { town: t.id, g: t.holder } : null; },
    steps: [
      st => { const t = T(st.town), g = G(st.g); st.name = t.name; st.fore = cast(g, 45, 60); st.head = cast(g, 35, 60); st.dau = cast(g, 18, 25, { fresh: true, sex: 'f', house: st.fore.house }); st.son = cast(g, 20, 28, { fresh: true, sex: 'm' });
        say(`The vein at ${t.name} was thinning. The old foreman ${who(st, st.fore)} told ${g.name} to leave the mountain alone, but ${who(st, st.head)} ordered the galleries dug deeper.`, 'arc');
        beat(st, `When the vein at ${st.name} began to thin, the old foreman ${st.fore.given} said the mountain had given enough. ${st.head.given}, who ruled ${g.name}, ordered them to dig deeper.`); return [2, 6]; },
      st => { const t = T(st.town); if (t.ruin) return 'fail'; say(`The miners at ${t.name} broke into a great cold hollow beneath the mountain. A wind came up out of it that smelled of nothing they knew. ${st.fore.name} would not go down again, and his daughter's husband ${st.son.name} took his place.`, 'arc');
        beat(st, `They broke into a hollow so big their lamps could not find its far wall, and a cold wind came up out of it. The foreman would not go down again, so his daughter's husband ${st.son.given} led the shifts in his place.`); return [0, 3]; },
      st => { const t = T(st.town), g = G(st.g); if (t.ruin || !g || g.gone) return 'fail'; st.collapse = rnd() < .55; die(st.son);
        if (st.collapse) { t.ruin = true; t.notes.push(`collapsed in ${W.y}; the dead were never brought up`); g.pop = Math.max(1, g.pop - 1); ruinCleanup(t, g);
          say(`The deep galleries of ${t.name} fell in during a shift. Forty miners were inside, ${st.son.name} among them, and none were brought up. ${st.dau.name} sat at the pit head for nine days.`, 'arc');
          beat(st, `One morning the deep galleries fell in with forty miners inside. ${st.son.given} was one of them. ${st.dau.given} sat at the pit head for nine days, and on the tenth her father led her home.`); }
        else { say(`Water came out of the hollow under ${t.name} and soured the river. Children downstream sickened, and ${st.son.name} died of the same sickness that winter.`, 'arc');
          beat(st, `Then water began to run out of the hollow, and it soured the river below. Children downstream sickened, and that winter ${st.son.given} died of it too.`); }
        return [1, 4]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; addCustom(g, st.collapse ? `no one of ${g.name} digs below the marks the old foremen cut` : `the hollow under ${st.name} is walled up and never opened`); tagFor(st.fore, `who warned them not to dig at ${st.name}`);
        say(`${st.fore.name} cut a mark in the rock at the depth the old miners had stopped, and ${g.name} swore that no one would dig below it again. ${st.head.name} was not re-chosen at the next council.`, 'arc');
        beat(st, `The old foreman cut a mark in the rock at the depth where the grandmothers had stopped, and the people swore never to dig below it. ${st.head.given} lost the seat at the next council.`); return [25, 45]; },
      st => { const g = G(st.g); die(st.fore); if (!g || g.gone) return 'done'; say(`${st.dau.name}, an old woman now, took the young miners of ${g.name} to the mark each spring and told them about the hollow. The custom has outlived her.`, 'arc');
        beat(st, `For the rest of her life ${st.dau.given} took the young miners to her father's mark each spring and told them what was under it. The custom outlived her.`); return 'done'; },
    ] },
  // 3 ---------------------------------------------------------------
  { id: 'stranger', title: () => 'The Boat Turned Back', lesson: st => st.forgave ? 'a stranger taken in is a friend for ever, and even a wrong can be forgiven' : 'a stranger turned away is an enemy made',
    start: () => { if (!W.qotiro.length && !W.tadoro.length) return null; const p = pairsNear(100)[0]; return p ? { a: p[0].id, b: p[1].id, people: W.tadoro.length && rnd() < .4 ? 'Tadoro' : 'Qotiro' } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.whoP = st.people === 'Qotiro' ? 'Qotiro' : 'Ṭaḍoro'; st.at = pick(townsOf(a)).name; st.home = seat(b).name; st.lead = cast(null, 30, 45, { people: st.people, fresh: true }); st.ahead = cast(a, 40, 60);
        if (st.people === 'Qotiro') W.qotiro.push({ house: st.lead.house, how: 'refugees', at: st.home, y: W.y }); else W.tadoro.push({ who: st.lead.name, at: st.home, y: W.y });
        say(`A boat of starving ${st.whoP}, led by ${st.lead.name}, put in at ${st.at}. ${who(st, st.ahead)} of ${a.name} ordered them back to sea. A child died on the boat that night.`, 'arc');
        beat(st, `A boat of starving ${st.whoP} put in at ${st.at}, and ${st.ahead.given} of ${a.name} sent them back to sea. That night ${st.lead.given}'s youngest child died on board.`); return [0, 0]; },
      st => { const b = G(st.b); st.bw = cast(b, 40, 60, { sex: 'f' }); tagFor(st.ahead, `who turned back the ${st.whoP} boat`); tagFor(st.bw, `who took in the ${st.whoP} boat`);
        say(`Two days later the boat came ashore at ${st.home}. ${who(st, st.bw)}, a widow of ${b.name}, gave the ${st.whoP} her dead husband's fields and fed them through the winter.`, 'arc');
        beat(st, `Two days later the boat came ashore at ${st.home}, where a widow, ${st.bw.given}, gave them her dead husband's fields and fed them through the winter.`); return [15, 30]; },
      st => { const b = G(st.b); if (!b || b.gone) return 'fail'; st.son = cast(null, 18, 25, { people: st.people, fresh: true, house: st.lead.house }); b.wealth += 1;
        say(`The ${st.whoP} at ${st.home} prospered. ${st.son.name}, son of ${st.lead.name}, ${st.people === 'Qotiro' ? `fought for ${b.name} whenever asked and asked nothing for it` : `taught the children of ${b.name} to read`}.`, 'arc');
        beat(st, `The ${st.whoP} prospered. ${st.lead.given}'s son ${st.son.given}, born on the island, ${st.people === 'Qotiro' ? `fought for ${b.name} whenever they asked` : `taught the children of ${b.name} to read`}, and asked nothing in return.`); return [10, 30]; },
      st => { const a = G(st.a); if (!a || a.gone) return 'fail'; st.forgave = rnd() < .4; a.pop = Math.max(1, a.pop - 1);
        if (st.forgave) { R(a, G(st.b)).trust += 1; say(`In a hungry year ${a.name} sent to the ${st.whoP} for help. Old ${st.lead.name} said no. His son ${st.son.name} sent grain anyway, saying the child on the boat would not have wanted another child to starve.`, 'arc');
          beat(st, `When ${a.name} went hungry, they had to ask the ${st.whoP} for help. Old ${st.lead.given} said no. His son sent the grain anyway, and said his dead sister would not have wanted another child to starve.`); }
        else { say(`In a hungry year ${a.name} sent to the ${st.whoP} families for help. ${st.lead.name}, now old, sent back the oar from the boat they had turned away, and nothing else.`, 'arc');
          beat(st, `When ${a.name} went hungry and asked the ${st.whoP} for help, old ${st.lead.given} sent back an oar from the boat they had turned away, and nothing else.`); }
        return [5, 20]; },
      st => { die(st.bw); die(st.lead); say(`When ${st.bw.name} died, the ${st.whoP} families of ${st.home} carried her to the grave themselves. They still tend it.`, 'arc'); beat(st, `When the widow ${st.bw.given} died, the ${st.whoP} carried her to the grave themselves, and they tend it still.`); return 'done'; },
    ] },
  // 4 ---------------------------------------------------------------
  { id: 'brothers', title: () => 'The Two Sons', lesson: st => st.mend || st.healedLate ? 'what pride divides, only patience mends' : 'what pride divides, it rarely mends',
    start: () => { if (live().length >= 7) return null; const g = pick(roduro().filter(g => townsOf(g).length >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.e = cast(g, 28, 35, { fresh: true, sex: 'm', house: g.house }); st.y2 = cast(g, 24, 30, { fresh: true, sex: 'm', house: g.house }); st.mo = cast(g, 50, 60, { fresh: true, sex: 'f', house: g.house });
        const far = townsOf(g).filter(t => t.id !== g.seat).sort((x, y) => dist(y, seat(g)) - dist(x, seat(g)))[0];
        const n = { id: 'g' + W.groups.length, people: 'Roduro', pop: Math.max(1, Math.floor(g.pop / 3)), wealth: 1, customs: [], ties: [], founder: st.y2.name, house: g.house, houses: [g.house, takeHouse('Roduro')], seat: far.id };
        n.name = named(`the Younger House of ${far.name}`); g.pop -= n.pop; W.groups.push(n); far.holder = n.id; st.n = n.id; st.far = far.name;
        say(`When the old head of ${g.name} died, the council could not choose between his sons. ${st.e.name} kept ${seat(g).name}; ${st.y2.name} took ${far.name} and its families and founded ${n.name}. Their mother ${st.mo.name} went between them and was turned away by both.`, 'arc');
        beat(st, `When their father died, ${st.e.given} and ${st.y2.given} each claimed his seat, and the council would not choose. ${st.y2.given} took ${far.name} and half the families. Their mother went between them for a year, and neither would listen to her.`);
        addGriev(g, n, 2); addGriev(n, g, 2); return [3, 8]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; die(st.mo); say(`The brothers met at the boundary stones only once, to bury their mother. They stood on either side of the grave and did not speak.`, 'arc');
        beat(st, `They met only once more, to bury her, and stood on either side of the grave without speaking.`); return [10, 25]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; addGriev(g, n, 2); addGriev(n, g, 2); st.cousin = cast(n, 18, 24, { fresh: true, sex: 'm' }); die(st.cousin);
        say(`The brothers' sons quarrelled over their father's herds, and ${st.cousin.name}, a son of ${st.y2.name}, was killed at ${st.far}.`, 'arc');
        beat(st, `Their sons fought over the herds, and one of ${st.y2.given}'s boys was killed.`); return [5, 20]; },
      st => { const g = G(st.g), n = G(st.n); if (!n || n.gone) return 'fail'; st.came = rnd() < .5; die(st.e);
        if (st.came) { addGriev(g, n, -1.5); addGriev(n, g, -1.5); say(`${st.e.name}, dying, sent for his brother. ${st.y2.name} came and sat with him through the last night. Neither spoke of the herds.`, 'arc'); beat(st, `When ${st.e.given} lay dying he sent for his brother, and ${st.y2.given} came and sat with him through the last night.`); }
        else { say(`${st.e.name}, dying, sent for his brother. ${st.y2.name} did not come.`, 'arc'); beat(st, `When ${st.e.given} lay dying he sent for his brother, and ${st.y2.given} did not come.`); }
        return [20, 40]; },
      st => { const g = G(st.g), n = G(st.n); die(st.y2); if (!n || n.gone || !g || g.gone) return 'done'; st.mend = st.came ? rnd() < .65 : rnd() < .25;
        if (st.mend) { R(g, n).griev = {}; settle(g, n); for (const t of townsOf(n)) t.holder = g.id; n.gone = true; say(`The great-grandchildren of the two brothers married, and ${n.name} came back under the council of ${g.name}. ${cap(st.far)} has been part of ${g.name} ever since.`, 'arc'); beat(st, `It was their great-grandchildren who finally married, and the two halves became one people again.`); }
        else { addGriev(g, n, 3); addGriev(n, g, 3); say(`A grandson of ${st.y2.name} killed a grandson of ${st.e.name} in a duel at the boundary stones, a few steps from their grandmother's grave.`, 'arc'); leave('grudge', `${g.name} and ${n.name}, sprung from two brothers, are bitter enemies`, [g, n]); beat(st, `Their grandsons fought a duel at the boundary stones, a few steps from the grandmother's grave, and one of them died there.`); }
        return 'done'; },
    ] },
  // 5 ---------------------------------------------------------------
  { id: 'oath', title: () => 'The Oath of the Stones', lesson: st => st.kept ? 'your word binds you, whatever it costs' : 'a broken word is never forgotten',
    start: () => { const p = pairsNear(80, (a, b) => R(a, b).trust >= 1)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.stones = pick(townsOf(a)).name; st.ha = cast(a, 30, 45); st.hb = cast(b, 30, 45); R(a, b).ties.add('oath');
        say(`${who(st, st.ha)} of ${a.name} and ${who(st, st.hb)} of ${b.name}, friends since boyhood, cut their palms on the standing stones above ${st.stones} and swore that each people would answer the other's need.`, 'arc');
        beat(st, `${st.ha.given} of ${a.name} and ${st.hb.given} of ${b.name} had been friends since they were boys. They cut their palms on the standing stones above ${st.stones} and swore that each people would answer the other's need.`); return [10, 25]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; const k = pick(['sea', 'harvest', 'march']); st.k = k; st.need = k === 'sea' ? `raiders came by sea against ${b.name}` : k === 'harvest' ? `a bad harvest left ${b.name} starving` : `${b.name}'s neighbours marched on them`;
        say(`${cap(st.need)}. ${st.hb.name} sent the cut palm's scar, drawn on bark, to ${st.ha.name}. The council of ${a.name} voted not to go.`, 'arc');
        beat(st, `Years later ${st.need}. ${st.hb.given} sent ${st.ha.given} a scrap of bark with the scar drawn on it, and ${st.ha.given}'s own council voted not to go.`); return [0, 1]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.kept = rnd() < .6; tagFor(st.ha, st.kept ? `who kept the oath of the stones` : `who broke the oath of the stones`);
        if (st.kept) { st.lost = cast(a, 18, 25, { fresh: true, house: st.ha.house, sex: 'm' }); die(st.lost); a.pop = Math.max(1, a.pop - 1); a.wealth = Math.max(0, a.wealth - 1); R(a, b).trust += 3;
          say(`${st.ha.name} went anyway, with only his own house behind him. ${st.k === 'harvest' ? `They emptied their own granaries into ${b.name}'s.` : `They held the line beside ${b.name}.`} His son ${st.lost.name} ${st.k === 'harvest' ? 'died of the hunger the next spring' : 'was killed in the fighting'}.`, 'arc');
          beat(st, `${st.ha.given} went anyway, with only his own house behind him. ${st.k === 'harvest' ? 'They emptied their granaries into their friends\'' : 'They stood in the line beside their friends'}, and ${st.ha.given}'s son ${st.lost.given} ${st.k === 'harvest' ? 'died of hunger the next spring' : 'was killed'}.`); }
        else { for (const o of live()) if (o !== a) R(a, o).trust -= 1; addGriev(b, a, 3); say(`${st.ha.name} did as his council said and stayed home. ${cap(b.name)} were left to face it alone.`, 'arc'); beat(st, `${st.ha.given} did as his council said and stayed home, and ${b.name} faced it alone.`); }
        return [1, 10]; },
      st => { const a = G(st.a), b = G(st.b); die(st.hb); if (!alive2(st.a, st.b)) return 'done';
        if (st.kept) { addCustom(b, `${b.name} toast ${a.name} first at every feast, for the oath of the stones`); say(`When ${st.hb.name} died, he asked to be buried at the stones above ${st.stones}, on ${a.name}'s land, beside ${st.lost.name}.`, 'arc'); beat(st, `When ${st.hb.given} died, he asked to be buried at the stones beside ${st.lost.given}, and he was.`); }
        else { leave('saying', `"to swear like ${a.name.replace(/^the /, '')}": to make a promise you won't keep`, a); say(`${st.hb.name} died the next winter. Before he died he cut the scar on his palm open again, so that it would not heal the same.`, 'arc'); beat(st, `${st.hb.given} died the next winter. People say he cut the scar on his palm open again before the end, so it would not heal as it had been.`); }
        return [10, 30]; },
      st => { die(st.ha); const a = G(st.a); if (!a || a.gone) return 'done'; say(st.kept ? `${st.ha.name} died old. Both peoples sent mourners, and his grave faces the stones.` : `${st.ha.name} died old and was buried quietly. No one from the other side of the oath came.`, 'arc'); beat(st, st.kept ? `${st.ha.given} lived to be old, and both peoples came to his funeral.` : `${st.ha.given} lived to be old, and no one from across the stones came to his funeral.`); return 'done'; },
    ] },
  // 6 ---------------------------------------------------------------
  { id: 'famine', title: () => 'The Shut Granaries', lesson: st => st.sent ? 'no one survives alone, and mercy outlives anger' : 'no one survives alone',
    start: () => live().length >= 3 && W.y > 30 ? {} : null,
    steps: [
      st => { const gs = live().slice().sort((x, y) => y.wealth - x.wealth); st.hoard = gs[0].id; st.share = gs.slice(1).sort(() => rnd() - .5)[0].id; for (const g of live()) g.pop = Math.max(1, g.pop - 1); st.y0 = W.y; st.hh = cast(G(st.hoard), 40, 60); st.sh = cast(G(st.share), 35, 55, { sex: 'f' });
        say(`Three harvests failed in a row. ${who(st, st.hh)} of ${G(st.hoard).name} shut their granaries and set guards on them. ${who(st, st.sh)} of ${G(st.share).name}, who had less, opened hers to anyone who came.`, 'arc');
        beat(st, `In the third year of the famine, ${st.hh.given} of ${G(st.hoard).name} set guards on his granaries. ${st.sh.given} of ${G(st.share).name}, who had less, opened hers to anyone who came.`); for (const o of live()) if (o.id !== st.hoard) addGriev(o, G(st.hoard), 1.5); return [0, 1]; },
      st => { st.child = cast(G(st.share), 8, 11, { fresh: true }); st.lostc = cast(G(st.share), 3, 6, { fresh: true, house: st.sh.house }); die(st.lostc); tagFor(st.sh, `who opened her granaries in the famine of ${st.y0}`); tagFor(st.hh, `who shut his granaries in the famine of ${st.y0}`);
        say(`At the gate of ${G(st.hoard).name}'s granary, a hungry child, ${st.child.name}, was turned away by the guards. ${st.sh.name} took the child in. Her own youngest, ${st.lostc.name}, died before the spring.`, 'arc');
        beat(st, `A child called ${st.child.given} was turned away from ${st.hh.given}'s gate and walked to ${st.sh.given}'s. She took him in, and that spring her own youngest died of the hunger.`); return [25, 45]; },
      st => { const h = G(st.hoard); die(st.hh); die(st.sh); if (!h || h.gone) return 'fail'; h.pop = Math.max(1, h.pop - 1);
        say(`A winter came that broke ${h.name}'s stores. They sent to their neighbours for grain, and were answered: remember ${st.y0}.`, 'arc');
        beat(st, `A generation later a winter broke ${h.name}'s stores, and when they asked for help, their neighbours said only: remember ${st.y0}.`); return [0, 1]; },
      st => { const h = G(st.hoard), s = G(st.share); if (!h || h.gone || !s || s.gone) return 'done'; st.sent = rnd() < .5;
        if (st.sent) { R(h, s).trust += 1; say(`${st.child.name}, the child turned from ${h.name}'s gate, now sat on the council of ${s.name}. He sent grain to ${h.name} and asked only that they remember who had sent it.`, 'arc'); beat(st, `The child who had been turned from their gate, ${st.child.given}, now sat on ${s.name}'s council. He sent them grain, and asked only that they remember who sent it.`); }
        else { say(`${st.child.name}, the child turned away from ${h.name}'s gate, spoke against sending them anything, and the council agreed.`, 'arc'); beat(st, `The child who had been turned from their gate, ${st.child.given}, was grown and on ${s.name}'s council by then, and he spoke against sending anything.`); }
        addCustom(s, `on the sharing day ${s.name} feed anyone who comes to their door, in memory of ${st.sh.given}`); return 'done'; },
    ] },
  // 7 ---------------------------------------------------------------
  { id: 'lie', title: () => 'The Smoked Deed', lesson: st => st.told ? 'a written lie poisons every honest page after it, until someone tells the truth' : 'a written lie poisons every honest page after it',
    start: () => { if (!W.island.records) return null; const p = pairsNear(70, (a, b) => townsOf(b).filter(t => t.id !== b.seat && !t.forged).length)[0]; return p ? { a: p[0].id, b: p[1].id } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); const t = townsOf(b).filter(t => t.id !== b.seat && !t.forged)[0]; t.forged = true; st.town = t.id; st.name = t.name; st.sc = cast(a, 30, 40, { sex: 'm' }); st.we = cast(b, 55, 70, { sex: 'f' }); t.holder = a.id;
        say(`${who(st, st.sc)}, a scribe of ${a.name}, wrote a deed giving ${t.name} to his people and aged it over smoke. The arbiters accepted it. ${who(st, st.we)}, whose family had farmed at ${t.name} for nine generations, was made to leave her house.`, 'arc'); addGriev(b, a, 3);
        beat(st, `${st.sc.given}, a scribe of ${a.name}, forged a deed to ${t.name} and aged it over smoke until the arbiters believed it. ${st.we.given}, whose family had farmed there for nine generations, had to leave her house.`); return [2, 8]; },
      st => { die(st.we); say(`${st.we.name} died at her daughter's house in ${seat(G(st.b)).name}. Her last words were the names of her fields at ${st.name}.`, 'arc'); beat(st, `She died in her daughter's house a few years later, saying the names of her fields.`); return [15, 30]; },
      st => { const a = G(st.a); if (!a || a.gone) return 'fail'; st.sd = cast(a, 18, 25, { fresh: true, sex: 'f', house: st.sc.house }); tagFor(st.sc, `who forged the deed to ${st.name}`);
        say(`${st.sc.name} grew rich. His daughter ${st.sd.name} went to study with the Ṭaḍoro and became the best copyist of her generation.`, 'arc'); beat(st, `${st.sc.given} grew rich, and sent his daughter ${st.sd.given} to study with the Ṭaḍoro. She became the best copyist on the island.`); return [5, 15]; },
      st => { const a = G(st.a), b = G(st.b); if (!alive2(st.a, st.b)) return 'fail'; st.told = rnd() < .5; const t = T(st.town);
        if (st.told) { if (t.holder === a.id) t.holder = b.id; R(a, b).griev = {}; settle(a, b); say(`Copying the old deeds, ${st.sd.name} found her father's forgery: the deed named a house that did not exist when it was supposedly written. She took it to the arbiters herself. ${cap(st.name)} went back to ${b.name}, and ${st.sc.name} never spoke to her again.`, 'arc');
          beat(st, `Copying the old deeds, ${st.sd.given} found her father's mistake: the deed named a house that had not yet existed. She took it to the arbiters herself. The town went back, and her father never spoke to her again.`); }
        else { addGriev(b, a, 2); say(`Copying the old deeds, ${st.sd.name} found her father's forgery, burned her copy, and said nothing. Twenty years later a Ṭaḍoro clerk found it anyway, and her own name was on the copy that had covered it.`, 'arc');
          beat(st, `Copying the old deeds, ${st.sd.given} found what her father had done, and she burned her copy and said nothing. Twenty years later someone else found it, and her name was on the page that had hidden it.`); leave('grudge', `${b.name} want ${st.name} back, taken by a forged deed`, [a, b]); }
        W.island.witnesses = true; leave('custom', `since the forged deed to ${st.name}, every deed on the island must be witnessed by three houses`, null); return 'done'; },
    ] },
  // 8 ---------------------------------------------------------------
  { id: 'founder', title: st => `${st.f.given} the Protector`, lesson: 'the great are remembered greater than they were',
    start: () => W.y < 80 && roduro().length ? { g: pick(roduro()).id } : null,
    steps: [
      st => { const g = G(st.g); st.f = cast(g, 35, 45, { fresh: true }); st.deed = pick(['taught the houses to grow stone from living rock', 'set down the first rules for sharing water', 'led the people through the long famine']);
        say(`${st.f.name}, head of ${g.name}, ${st.deed}.`, 'arc'); beat(st, `${st.f.name} ${st.deed}.`); return [10, 20]; },
      st => { const g = G(st.g); st.flaw = pick([`had a nephew who questioned the council drowned`, `drove a rival house out into the winter`, `could not forgive a daughter who married a Horaro boatman, and never spoke to her again`]);
        say(`${st.f.name} also ${st.flaw}.`, 'arc'); beat(st, `${pr(st.f).He} also ${st.flaw}, though the songs leave that out.`); return [5, 20]; },
      st => { die(st.f); say(`${st.f.name} died, and ${G(st.g).name} mourned for a full season.`, 'arc'); return [50, 90]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; say(`The songs about ${st.f.name} had grown in the telling. Deeds done by others were now told as ${pr(st.f).his}, and the cruelties were forgotten.`, 'arc'); beat(st, `Over the generations the songs gave ${st.f.given} other people's deeds and forgot the cruelties.`); return [30, 60]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; W.figures.push({ who: st.f.name, group: g.name, truth: `a head of ${g.name} who ${st.deed}, and who also ${st.flaw}`, y: W.y });
        say(`${cap(g.name)} began keeping a holy day for ${st.f.given}, now called a protector of the houses.`, 'arc'); leave('holy', `a holy day for ${st.f.given}, honoured as a protector of ${g.name}`, g); beat(st, `Now ${g.name} keep a holy day for ${pr(st.f).him} and call ${pr(st.f).him} more than a person.`); return 'done'; },
    ] },
  // 9 ---------------------------------------------------------------
  { id: 'boast', title: st => `The Warning at ${st.at}`, lesson: st => st.forgiven ? 'the world humbles the proud, but it is never too late to listen' : 'the world humbles those who forget their place in it',
    start: () => { const g = pick(live().filter(g => g.wealth >= 2)); return g ? { g: g.id } : null; },
    steps: [
      st => { const g = G(st.g); st.at = seat(g).name; st.bo = cast(g, 35, 50); st.el = cast(g, 65, 80, { fresh: true });
        st.what = g.people === 'Horaro' ? pick(['fished on the day of the drowned, which their mothers had kept holy', 'took the boats out past the reef the elders called forbidden']) : pick(['grew their hall higher than the hall of the founders, against the old rule', 'cut the sacred grove above the town for timber']);
        say(`${who(st, st.bo)}, head of ${g.name}, ${st.what}. The eldest of the people, ${st.el.name}, stood in front of the workers and was carried aside.`, 'arc');
        beat(st, `${st.bo.given}, head of ${g.name} in its richest years, ${st.what}. The oldest woman in ${st.at}, ${st.el.given}, stood in the workers' way until they carried her aside.`); return [0, 1]; },
      st => { say(`${st.el.name} left ${st.at} and went to live in a hut on the hill, saying she would not be there when it came.`, 'arc'); beat(st, `She left the town and went to live in a hut on the hill, saying she did not want to be there when it came.`); return [1, 8]; },
      st => { const g = G(st.g); if (!g || g.gone) return 'fail'; st.fall = g.people === 'Horaro' ? 'a storm smashed every boat in the harbour' : pick(['the new hall burned to its footings', 'the river took the lower town']); st.ch = cast(g, 10, 16, { fresh: true, house: st.bo.house }); die(st.ch); g.pop = Math.max(1, g.pop - 1); g.wealth = Math.max(0, g.wealth - 1); tagFor(st.bo, `whose pride brought ruin on ${st.at}`);
        say(`At ${st.at} ${st.fall}. ${st.bo.name}'s child ${st.ch.name} was among the dead.`, 'arc'); beat(st, `Within a few years ${st.fall}, and ${st.bo.given}'s own child was among the dead.`); return [0, 1]; },
      st => { const g = G(st.g); st.forgiven = rnd() < .6; die(st.el);
        say(st.forgiven ? `${st.bo.name} climbed to ${st.el.name}'s hut and sat outside it for three days. On the fourth she let him in, and the next spring she came down to the town again. She died there that winter.` : `${st.bo.name} climbed to ${st.el.name}'s hut, but she had died the week before.`, 'arc');
        beat(st, st.forgiven ? `${st.bo.given} climbed the hill and sat outside the old woman's hut for three days before she let him in. She came back down to the town that spring, and died there.` : `${st.bo.given} climbed the hill to ask the old woman's pardon, but she had died the week before.`);
        if (g && !g.gone) addCustom(g, `${g.name} never ${st.what.replace(/, against the old rule|, which their mothers had kept holy| the elders called forbidden/g, '').replace(/^grew/, 'grow').replace(/^fished/, 'fish').replace(/^took/, 'take')} again`); return 'done'; },
    ] },
  // 10 ---------------------------------------------------------------
  { id: 'vengeance', title: () => 'The Ford of the Last Men', lesson: 'vengeance has no end but the grave',
    start: () => { const p = pairsNear(70, (a, b) => griev(a, b) + griev(b, a) >= 2)[0]; if (!p) return null; const [a, b] = p; const ha = pick((a.houses || []).filter(h => !W.extinct.has(h) && h !== a.house)), hb = pick((b.houses || []).filter(h => !W.extinct.has(h) && h !== b.house && h !== ha)); return ha && hb ? { a: a.id, b: b.id, ha, hb } : null; },
    steps: [
      st => { const a = G(st.a), b = G(st.b); st.y0 = W.y; st.first = cast(a, 20, 30, { fresh: true, house: st.ha, sex: 'm' }); die(st.first); st.mo = cast(a, 40, 50, { fresh: true, house: st.ha, sex: 'f' });
        say(`${st.first.name} of ${a.name} was killed in a quarrel by men of the ${st.hb} house of ${b.name}. His mother ${st.mo.name} made his brothers swear they would have blood.`, 'arc');
        beat(st, `It began when ${st.first.given} of the ${st.ha} house was killed in a quarrel by men of the ${st.hb} house, and his mother made his brothers swear to have blood.`); return [5, 15]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; addGriev(G(st.a), G(st.b), 2); addGriev(G(st.b), G(st.a), 2);
        say(`The ${st.ha} house killed two men of the ${st.hb} house on the road. The ${st.hb} house burned a ${st.ha} farm with the family inside. ${st.mo.name} lost two more sons that year.`, 'arc');
        beat(st, `The brothers killed two of the ${st.hb} house on the road. The ${st.hb} house burned a farm in return with the family inside, and ${st.mo.given} lost two more sons that year.`); return [20, 35]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; die(st.mo); st.c1 = cast(G(st.a), 16, 20, { fresh: true, house: st.ha, sex: 'm' }); st.c2 = cast(G(st.b), 16, 20, { fresh: true, house: st.hb, sex: 'm' });
        say(`${st.mo.name} died having buried four sons. Her grandson ${st.c1.name} and ${st.c2.name} of the ${st.hb} house had played together as boys at the market, before their families noticed.`, 'arc');
        beat(st, `${st.mo.given} died having buried four sons. Her grandson ${st.c1.given} had played at the market as a boy with ${st.c2.given} of the ${st.hb} house, before anyone noticed.`); return [10, 25]; },
      st => { if (!alive2(st.a, st.b)) return 'fail'; const a = G(st.a), b = G(st.b); st.span = W.y - st.y0; W.extinct.add(st.ha); W.extinct.add(st.hb); die(st.c1); die(st.c2);
        say(`By the time ${st.c1.name} and ${st.c2.name} were the last men of their houses, neither could say how the feud had started. They met at a ford and killed each other. Both houses died out, and their cousins swore the feud ended there.`, 'arc');
        beat(st, `${st.span >= 70 ? 'Three generations' : st.span + ' years'} on, ${st.c1.given} and ${st.c2.given} were the last men of their houses. They met at a ford and killed each other there, and neither house exists any more.`);
        addCustom(a, `a blood feud in ${a.name} must be taken to the council before any blow is struck`); addCustom(b, `the elders of ${b.name} may forbid a blood feud`); return 'done'; },
    ] },
];
