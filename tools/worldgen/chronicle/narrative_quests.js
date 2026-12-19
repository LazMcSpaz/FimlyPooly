// Narrative quests (v2): drawn from the world (its heroes, outlaws, trade, places and old events) but set in the present.
// Rule: anything said about the PAST comes from the log or the world state; the present-day situation may be invented.
// Size sets structure: small = straight (2-3 steps, no turn); medium = exactly one turn; large = two or more turns.
// Turns come from each premise's pool, and only turns the world can support are offered; if a world can't give a
// large quest enough turns, the quest is made smaller rather than padded. Every quest is checked so that each option's
// needs can be met, each ending can be reached, and each ending has a reply.
module.exports = function narrative(C) {
  const { ST, LOG, W, P, NOW, live, inGame, adult, npc, watcher, rank, isLeader, he, him, his, first, cap, num, SEASON, by, fresh, used, rel, placeOf, TOWNS } = C;
  const out = []; let qn = 0;
  const hash = require('./shared.js').hash31;
  const roll = (key, n) => hash(ST.seed + ':' + key) % n;
  const pickN = (arr, n, key) => arr.slice().sort((a, b) => hash(key + a) - hash(key + b)).slice(0, n);
  const SIZE = ['small', 'medium', 'large'];
  const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const town = n => placeOf(n);
  const named = t => (town(t) || { detail: { named: [] } }).detail.named;
  const plain = t => named(t).filter(n => !/^sim-/.test(n.id) && !used.has(n.id));
  const role = (t, re) => plain(t).find(n => re.test(n.role));
  const fx = f => (ST.factions || []).find(x => x.name === f);
  const leaderOf = f => { const x = fx(f); return x && x.leader && x.leader.alive ? live(x.leader.id) : null; };
  const nowHolder = (t, from = -1e9) => { const p = (ST.places || []).find(p => p.name === t); if (!p) return null; const last = (p.held || []).slice(-1)[0];
    return { fac: p.holder, since: last ? last.until : null, changes: (p.held || []).filter(h => h.until > from).length, lord: p.lord && p.lord.alive ? live(p.lord.id) : null }; };
  const peopleByName = n => / of the .*Line$/.test(n)
    || /, (son|daughter) of the /.test(n) ? 'Horaro' : / of the .* House$/.test(n) ? 'Roduro' : / of the (Long Road|Road|Ford|Inkwell|.* Road)$/.test(n) ? 'Tadoro' : /^\S+ [A-Z][a-z]+-[a-z]+$/.test(n) ? 'Qotiro' : null;
  const g1 = p => p && p.sex === 'F' ? 'her' : 'his';
  const pay = (base, size) => Math.round(base * [1, 1.8, 2.8][size]);
  const DC = (size, k = 0) => [12, 14, 16][size] + k;
  const nameOf = id => P[id] ? P[id].full : ((LOG.find(t => t.actor === id && t.snap && t.snap.actor) || { snap: { actor: { name: 'someone' } } }).snap.actor.name);
  const descendantsOf = id => { const o = []; let gen = [id]; for (let g = 0; g < 3; g++) { gen = gen.flatMap(x => (P[x] && P[x].children) || []); o.push(...gen); } return o; };
  const opener = p => fresh('op' + p.id, isLeader(p) ? [`${p.full}. I lead ${p.faction}. Sit, and say what you need.`,
    `(${first(p)} waves the others out.) ${p.full}. You've come at a good time; I have work for someone like you.`] : by(p, { warm: [`${p.full}. Come in.`,
    `Hello. I'm ${p.full}. I was hoping someone would come.`], blunt: [`${p.full}. You're looking for work?`, `${p.full}. I need someone who isn't afraid of a road.`],
    guarded: [`${p.full}. Close the door.`, `(${first(p)} checks the street before letting you in.) ${p.full}.`] }));
  const pickBy = (p, o) => { const v = by(p, o); return Array.isArray(v) ? v[0] : v; };

  // ---------- the check every quest must pass ----------
  function validate(q) {
    const produced = () => { const m = new Set(); for (const st of q.stages) { if (st.gives) m.add(st.gives); for (const o of st.options || []) { if (o.gives) m.add(o.gives);
      if (o.also) m.add(o.also); if (o.failGives) m.add(o.failGives); } } return m; };
    for (let pass = 0; pass < 4; pass++) { const made = produced();
      for (const st of q.stages) if (st.options) st.options = st.options.filter(o => (o.needs || []).every(k => made.has(k)));
      q.stages = q.stages.filter(st => !(st.needs || []).length || (st.any ? st.needs.some(k => made.has(k)) : st.needs.every(k => made.has(k)))); }
    const made = produced();
    q.report = q.report.filter(r => r.label && r.needs.every(k => made.has(k)) && q.scenes.giver.beats['done.' + r.ending]);
    if (q.report.filter(r => r.needs.length).length < 1 || q.stages.some(st => st.options && !st.options.length && !(st.tell || []).length)) return false;
    q.turns = q.stages.filter(st => st.turn).map(st => st.turn); return true; }

  // ======== recover a hero's gear ========
  const ITEM = { Qotiro: 'Forgeiron sword', Roduro: 'Ringstone shield', Horaro: 'harpoon', Tadoro: 'walking staff' };
  const heroes = LOG.filter(t => t.verb === 'risen' && ['hero', 'captain'].includes(t.kind) && t.why && /^(held|was first)/.test(t.why[0]) && !live(t.actor));
  for (const r of heroes.sort((a, b) => hash('h' + a.id) - hash('h' + b.id))) {
    if (out.filter(q => q.premise === 'relic').length >= 2) break;
    const id = r.actor, hp = P[id], hname = hp ? hp.full : r.snap.actor.name, people = (hp && hp.people) || peopleByName(hname) || (fx(r.fac) || {}).people; if (!ITEM[people]) continue;
    const hs = hp || { sex: 'M' }, title = hp && hp.epithet ? `${hp.name} ${hp.epithet}` : hname, hn = hname.split(/[ ,]/)[0], item = ITEM[people];
    const death = LOG.find(t => (t.verb === 'died' && t.actor === id) || (['legendDied', 'killOpen', 'killHidden'].includes(t.verb) && t.target === id));
    const deathSay = !death ? null : death.verb === 'killHidden' ? `${hn} was killed in secret at ${death.place} in ${death.y}, and nobody was ever named for it` : death.verb === 'killOpen' ? `${hn} was killed by ${nameOf(death.actor)} at ${death.place} in ${death.y}` : death.verb === 'legendDied' && death.byName ? `${hn} was killed by ${death.byName} at ${death.place} in ${death.y}` : `${hn} died at ${death.place || 'home'} in ${death.y}${death.of === 'age' ? ', of old age' : ''}`;
    const heir = (hp ? descendantsOf(id) : []).map(live).find(p => p && adult(p) && inGame(p.id) && !used.has(p.id));
    const G = heir || leaderOf(r.fac); if (!G || !inGame(G.id) || used.has(G.id)) continue;
    const deedTown = (/at ([A-Z][^ ,]+)/.exec(r.why[0]) || [])[1] || r.place, H = deedTown && TOWNS.has(deedTown) ? nowHolder(deedTown, r.y) : null;
    const trophy = H && H.fac !== r.fac && H.fac !== G.faction && H.lord && inGame(H.lord.id) && !used.has(H.lord.id) && H.lord.id !== G.id && H.lord.faction !== G.faction
      && !descendantsOf(id).includes(H.lord.id) ? H : null;
    const robSite = death && death.place && town(death.place) ? W.sites.filter(x => ['robbers', 'bandits', 'scavengers'].includes(x.occupant && x.occupant.kind) && dist(x,
      town(death.place)) < 25).sort((a, b) => dist(a, town(death.place)) - dist(b, town(death.place)))[0] : null;
    const route = trophy ? 'trophy' : robSite ? 'grave' : null; if (!route) continue;
    const pool = [];
    const claimant = (hp ? descendantsOf(id) : []).map(live).find(p => p && adult(p) && inGame(p.id) && p.id !== G.id && p.faction !== G.faction && !used.has(p.id));
    if (claimant) pool.push('claimant');
    const killerHall = trophy && death && death.verb === 'killOpen' && death.fac === trophy.fac ? death : null; if (killerHall) pool.push('killerHall');
    if (route === 'grave') pool.push('soldOn'); else pool.push('noticed');
    if (route === 'grave' && people === 'Roduro') pool.push('bones'); /* no Roduro abandons their dead */
    const favourSite = trophy && W.sites.filter(x => ['bandits', 'creature', 'deserters', 'scavengers'].includes(x.occupant && x.occupant.kind) && x.nearTown === deedTown)[0];
      if (favourSite) pool.push('favour');
    let size = roll('relic' + id, 3); if (size > pool.length) size = pool.length;
    const turns = pickN(pool, size, 'rt' + id);
    const gid = npc(G.id, rank(G).label, isLeader(G) ? 'hall' : 'a home'); if (!gid) continue; used.add(G.id);
    const kinw = heir ? (() => { let d = 0, cur = [id]; while (d < 3) { d++; cur = cur.flatMap(x => (P[x] && P[x].children) || []); if (cur.includes(G.id)) break;
      } return d === 1 ? (hs.sex === 'F' ? 'mother' : 'father') : d === 2 ? (hs.sex === 'F' ? 'grandmother' : 'grandfather') : (hs.sex === 'F' ? "grandmother's mother" : "grandfather's father"); })() : null;
    const B = {
      open: opener(G),
      trouble: heir ? `My ${kinw} was ${title}. ${cap(he(hs))} ${r.why[0]} in ${r.y}. I want ${g1(hs)} ${item} back where it belongs, with ${g1(hs)} family.` : `${title} ${r.why[0]} in ${r.y}, for ${r.fac}. ${cap(g1(hs))} ${item} belongs with ${r.fac}, and we don't have it.`,
      aside: [deathSay ? cap(deathSay) + '.' : null,
        route === 'trophy' ? `${trophy.changes >= 2 ? `${deedTown} has changed hands ${num(trophy.changes)} times since then. ` : ''}${cap(trophy.fac)} hold ${deedTown} now${trophy.since
        && trophy.since > r.y ? `, since ${trophy.since}` : ''}, and the ${item} hangs in their hall.` : `The ${item} was buried with ${hn} at ${death.place}. This past season someone opened the grave and took it.`].filter(Boolean).join(' '),
      ask: `Bring the ${item} to me. ${route === 'trophy' ? `Buy it, talk them out of it, or take it; I won't ask which.` : `Whoever took it can't have gone far.`} I'll pay {pay}.`,
      why: fresh('rw' + G.id, isLeader(G) ? [`Because if ${G.faction} send anyone, it becomes a quarrel between peoples.`,
        `Because I can't be seen to want it this badly.`] : (G.age || 40) > 60 ? [`Because I'm too old to do it myself.`,
        `Because my knees won't carry me that far.`] : [`Because a stranger can go where my family can't.`, `Because I've a family to feed and no time to chase it.`]),
      where: route === 'trophy' ? `It's in the hall at ${deedTown}. ${trophy.lord.full} heads ${trophy.fac}.` : `Start at ${death.place}. Someone there may have seen who did it.`,
      accept: fresh('ra' + G.id, [`Thank you.`, `Good. Bring it straight here.`, `Then I'll wait.`]), refuse: `Then it stays where it is.`, wait: `Any news of the ${item}?`,
        more_yes: `All right.`, more_no: `That's what it's worth to me.`,
      'done.returned': `${fresh('rd' + G.id, [`(${first(G)} turns it over in ${his(G)} hands.)`, `(${first(G)} holds it a long while without speaking.)`,
        `(${first(G)} sets it down very carefully.)`])} ${hn}'s ${item}. Thank you.${turns.includes('killerHall') ? ` And to think it hung in the hall of the people who killed ${him(hs)}.` : ''}`,
      'done.left': `So it stays where it is.` };
    if (claimant) B['done.given_to_claimant'] = `You gave it to ${claimant.full}? ${rel(claimant, G) ? `My own ${rel(claimant,
      G)}.` : `${first(claimant)}, of all people.`} Well. At least it's with family.`;
    const stages = [];
    if (route === 'trophy') {
      const L = trophy.lord, lid = npc(L.id, rank(L).label, 'hall'); used.add(L.id);
      if (size >= 1) { const w = watcher(deedTown);
        if (w && !used.has(w.id) && !/^sim-/.test(w.id) && !(live(w.id) && (isLeader(live(w.id)) || live(w.id).faction === trophy.fac))) { used.add(w.id);
        stages.push({ kind: 'talk', who: w.id, town: deedTown, ask: `I'm told ${hn}'s ${item} hangs in the hall here.`,
        tell: [`It does. ${cap(trophy.fac)} like visitors to see it. ${turns.includes('killerHall') ? `Not many remember that ${nameOf(killerHall.actor)}, one of ${killerHall.fac}, killed ${hn} at ${killerHall.place} in ${killerHall.y}.` : `People have offered to buy it before. ${L.full} has never sold.`}`, fresh('wn' + w.id, [`At night there's one watchman on the hall door, and he drinks.`, `The side door to the hall is barred, not locked.`])], gives: 'scouted', turn: turns.includes('killerHall') ? `the hall that hangs it belongs to the people who killed ${hn}` : null }); } }
      stages.push({ kind: 'talk', who: lid, town: deedTown, ask: `I've come for ${hn}'s ${item}, on behalf of ${G.full}.`, open: [pickBy(L,
        { blunt: `It's been on our wall since before you were born. It stays.`, guarded: `Everything in this hall belongs to ${trophy.fac}.`,
        warm: `I understand why they'd want it. But it's ours now.` })],
        options: [{ label: `Pay for it (${pay(60, size)} coin)`, approach: 'coin', gives: 'item' },
          { label: heir ? `Argue that a hero's ${item} belongs with ${g1(hs)} family` : `Argue that ${hn}'s ${item} belongs with ${r.fac}`, approach: 'talk', check: ['grace', DC(size)],
          gives: 'item', fail: `No. Don't ask again.` },
          { label: `Come back at night and take it`, approach: 'stealth', check: ['finesse', DC(size, size >= 1 ? -2 : 1)], gives: turns.includes('noticed') ? 'stolen' : 'item',
            needs: size >= 1 ? ['scouted'] : [] }] });
      if (turns.includes('noticed')) stages.push({ kind: 'talk', who: lid, town: deedTown, needs: ['stolen'], turn: 'the theft is noticed', ask: '(at the town gate, the morning after)',
        tell: [`(${first(L)}'s people stop you.) You'll give that back, or ${G.faction} will answer for it.`], options: [{ label: 'Hand it back and leave', approach: 'talk', gives: null },
        { label: 'Pay them off', approach: 'coin', gives: 'item' }, { label: 'Fight your way out', approach: 'force', fightSize: size, gives: 'item', risk: `standing with ${trophy.fac} falls` }] });
    } else {
      const foe = robSite.occupant, w = watcher(death.place);
      if (!w || used.has(w.id)) { used.delete(G.id); continue; }
      used.add(w.id); stages.push({ kind: 'talk', who: w.id, town: death.place, ask: `Someone opened ${hn}'s grave this season. Did you see anything?`, tell: [fresh('gw' + w.id,
        [`I saw a fire up by the graves one night. In the morning the stones had been pulled aside. The tracks went toward ${robSite.name}.`,
        `A cart went past before dawn with no lamp. It took the track to ${robSite.name}.`,
        `My Grumbler barked half the night. By morning the grave was open and there were cart tracks heading for ${robSite.name}.`])], gives: 'trail' });
      stages.push({ kind: 'site', site: robSite.name, needs: ['trail'], foe: foe.whoA || foe.who,
        arrive: [`${cap(foe.text)}.`].concat(turns.includes('soldOn') ? [`The ${item} isn't here. They sold it already.`] : []), turn: turns.includes('soldOn') ? 'they already sold it on' : null,
        options: turns.includes('soldOn') ? [{ label: 'Make them tell you who bought it (fight)', approach: 'force', fightSize: Math.max(0, size - 1), gives: 'buyer' },
          { label: 'Pay them to tell you', approach: 'coin', gives: 'buyer' }, { label: 'Frighten it out of them', approach: 'talk', check: ['might', DC(size)], gives: 'buyer' }]
          : [{ label: 'Fight your way in', approach: 'force', fightSize: size, gives: 'item' }, { label: 'Slip in while they sleep and take it', approach: 'stealth', check: ['finesse',
            DC(size)], gives: 'item' }, { label: `Buy it back (${pay(40, size)} coin)`, approach: 'coin', gives: 'item' }] });
      if (turns.includes('soldOn')) { const fence = W.places.filter(p => TOWNS.has(p.name) && p.name !== death.place).sort((a, b) => dist(a, robSite) - dist(b, robSite))[0],
        fn = fence && role(fence.name, /trader|merchant|stallholder/); if (fn) { used.add(fn.id);
        stages.push({ kind: 'talk', who: fn.id, town: fence.name, needs: ['buyer'], ask: `You bought a ${item} from the people at ${robSite.name}.`,
        tell: [`I did. I didn't ask where it came from. If it's ${hn}'s, I want what I paid, at least.`], options: [{ label: `Pay what was paid (${pay(30, size)} coin)`, approach: 'coin',
        gives: 'item' }, { label: `Shame ${fn.gender === 'Female' ? 'her' : 'him'} into giving it up`, approach: 'talk', check: ['grace', DC(size)], gives: 'item' },
        { label: 'Steal it from the back room', approach: 'stealth', check: ['finesse', DC(size)], gives: 'item' }] }); } }
    }
    if (turns.includes('bones')) { const st = stages.find(x => x.kind === 'site'); if (st) { st.arrive.push(`They took more than the ${item}. ${cap(hn)}'s bones are in a sack by the fire.`);
      st.turn = (st.turn ? st.turn + '; ' : '') + 'they took the bones too';
      st.options.push({ label: `Carry the bones back to the grave at ${death.place}`, approach: 'talk', needs: [], gives: 'bones' });
      B['done.returned'] += ` ${fresh('rb' + G.id, [`And you brought ${him(hs)} back to the grave. No Roduro leaves their dead lying in a robbers' camp.`,
      `And ${hn} is back in the ground. That matters more than the ${item}.`])}`; } }
    if (turns.includes('favour')) { const st = stages.find(x => x.who && x.kind === 'talk' && x.options && x.options.some(o => o.approach === 'coin'));
      if (st) { st.options.push({ label: `Offer to do ${trophy.lord.name} a service in return`, approach: 'talk', gives: 'favour' });
      stages.push({ kind: 'site', site: favourSite.name, needs: ['favour'], foe: favourSite.occupant.whoA || favourSite.occupant.who,
      turn: `${trophy.lord.name}'s price is a job at ${favourSite.name}`, arrive: [`${trophy.lord.full} will trade the ${item} for this: clear out ${favourSite.name}.`,
      `${cap(favourSite.occupant.text)}.`], options: [{ label: 'Clear them out', approach: 'force', fightSize: size, gives: 'item' }, { label: 'Drive them off with threats',
      approach: 'talk', check: ['might', DC(size)], gives: 'item' }] }); } }
    if (turns.includes('claimant')) { const cid = npc(claimant.id, rank(claimant).label, 'a home'); if (cid) { used.add(claimant.id);
      stages.push({ kind: 'talk', who: cid, town: claimant.place, needs: ['item'], turn: `another of ${hn}'s descendants wants it`, ask: '(word travels; someone comes looking for you)',
      tell: [`I'm ${claimant.full}. ${hn} was my ancestor too, and my side of the family is in ${claimant.faction}. ${first(G)} will keep it in a chest. I would carry it.`],
      options: [{ label: `Give it to ${first(claimant)}`, approach: 'talk', gives: 'claimed' }, { label: `Keep your word to ${first(G)}`, approach: 'talk', gives: null }] }); } }
    const q = { id: 'n' + (++qn), premise: 'relic', size: SIZE[size], family: 'Acquire', title: `Bring home ${hn}'s ${item}`, giver: gid, giverName: G.full, town: G.place, reward: pay(50,
      size), deadline: null, scenes: { giver: { beats: B } }, stages,
      report: [{ ending: 'returned', label: `"Here it is."`, needs: ['item'] }, { ending: 'given_to_claimant', label: claimant ? `"I gave it to ${claimant.full}."` : '',
        needs: ['claimed'] }, { ending: 'left', label: `"It's staying where it is."`, needs: [] }],
      endings: [{ ending: 'returned', effects: [`standing with ${G.faction} rises`] }, { ending: 'given_to_claimant', effects: [`${G.full} is angry with you`] }, { ending: 'left',
        effects: [] }], sources: [r.id, death && death.id].filter(Boolean),
      truth: route === 'trophy' ? `in the hall at ${deedTown}, held by ${trophy.fac}` : `robbed from the grave at ${death.place}${turns.includes('soldOn') ? ' and sold on' : ''}` };
    if (validate(q)) out.push(q); }

  // ======== clear an outlaw camp ========
  const usedSites = new Set(out.flatMap(q => q.stages.filter(st => st.kind === 'site').map(st => st.site))), hungryUsed = new Set();
  const camps = W.sites.filter(x => ['bandits', 'deserters', 'smugglers'].includes(x.occupant && x.occupant.kind) && x.nearTown && TOWNS.has(x.nearTown) && !['seacave', 'wreck'].includes(x.type));
  const exiles = LOG.filter(t => t.verb === 'exiled' && live(t.target) && adult(live(t.target)) && !inGame(t.target));
  for (const x of camps.sort((a, b) => hash(a.name) - hash(b.name))) {
    if (out.filter(q => q.premise === 'outlaws').length >= 3) break;
    if (usedSites.has(x.name)) continue; usedSites.add(x.name);
    const T = x.nearTown, tf = (nowHolder(T) || {}).fac, foe = x.occupant, route = (W.trade || []).find(r => r.from === T || r.to === T);
    const giverN = role(T, /trader|merchant|stallholder/) || role(T, /eldest|speaker|ruler|head/) || plain(T)[0]; if (!giverN) continue;
    const pool = [];
    const ex = exiles.find(t => !used.has(t.target)), L = ex && live(ex.target), exiler = ex && live(ex.actor) && inGame(ex.actor) && !used.has(ex.actor) ? live(ex.actor) : null,
      refused = L && LOG.find(t => t.verb === 'pardonRefused' && t.target === L.id);
    if (L) pool.push('exile');
    const others = plain(T).filter(n => n.id !== giverN.id);
    if (/young toughs/.test(foe.text) && others.length) pool.push('kids');
    if (/captive/.test(foe.text)) pool.push('captive');
    const sacked = LOG.filter(f => f.verb === 'guardsDismissed' && f.fac === tf && f.y >= NOW - 20).pop(); if (/former guard/.test(foe.text) && sacked) pool.push('guard');
    const war = LOG.filter(f => ['siegeFailed', 'placeTaken'].includes(f.verb) && f.y >= NOW - 25 && (f.fac === tf || f.tfac === tf)).pop();
      if (/deserters|soldiers|officer/.test(foe.text) && war) pool.push('deserters');
    const hungry = LOG.filter(f => ['famine', 'badHarvest'].includes(f.verb) && f.place && TOWNS.has(f.place) && f.place !== T && f.y >= NOW - 3).pop();
      if (hungry && foe.kind === 'bandits' && !hungryUsed.has(hungry.place)) pool.push('refugees');
    const nearL = W.places.filter(p => p.name !== T && TOWNS.has(p.name) && dist(p,
      x) < 30).map(p => (nowHolder(p.name) || {}).lord).find(l => l && inGame(l.id) && !used.has(l.id) && l.faction !== tf); if (nearL) pool.push('hire');
    const insider = foe.kind === 'smugglers' && others.find(n => /trader|merchant|stallholder/.test(n.role)); if (insider) pool.push('insider');
    let size = roll('camp' + x.name, 3); if (size > pool.length) size = pool.length;
    if (size === 0 && !pool.includes('captive') && out.some(q => q.premise === 'outlaws' && q.size === 'small')) continue;
    let turns = pickN(pool, size, 'ct' + x.name);
    if (pool.includes('captive') && !turns.includes('captive')) { if (size === 0) size = 1; turns = ['captive'].concat(turns).slice(0, size); }
    if (turns.includes('refugees')) hungryUsed.add(hungry.place);
    used.add(giverN.id);
    const loads = route ? `${route.goods} ${route.from === T ? 'going out to ' + route.to : 'coming in from ' + route.from}` : 'carts on the road';
    const B = {
      trouble: `${cap(foe.whoA || foe.who)} ${/^an? /.test(foe.whoA || '') ? 'has' : 'have'} set up at ${x.name}, near the road. ${cap(foe.text)}. They've been stopping the ${loads}.`,
      aside: route && (() => { const a = (nowHolder(route.from) || {}).fac, b = (nowHolder(route.to) || {}).fac; return a && b && a !== b;
        })() ? `That road carries ${route.goods} ${route.often}. It runs from ${route.from}, held by ${nowHolder(route.from).fac}, to ${route.to}, held by ${nowHolder(route.to).fac}.` : `Nobody walks that way alone any more.`,
      ask: `Get rid of them. However you like. I'll pay {pay}.`,
      why: fresh('ow' + giverN.id, [`Because the town watch won't go past the last farm.`, `Because every week they stay, the price of everything goes up.`,
        `Because you look like you've done this kind of thing before.`]),
      where: `${x.name} is ${dist(town(T),
        x) < 8 ? 'close by, off the road' : 'some way out, off the road'}.${turns.includes('exile') ? ` People say their leader is ${L.full}, who was exiled from ${ex.fac} in ${ex.y}.` : ''}`,
      accept: fresh('oa' + giverN.id, [`Good.`, `Then go carefully.`, `Come back and tell me when it's done.`]), refuse: `Then the carters will keep paying them.`,
        wait: `Are they still out there?`, more_yes: `All right.`, more_no: `That's all the traders put in.`,
      'done.destroyed': `It's done, then. The carts can go out again.`, 'done.driven_off': `Gone? Good. Let's hope they stay gone.`, 'done.never': `Then nothing's changed.` };
    const stages = [], camp = { kind: 'site', site: x.name, foe: foe.whoA || foe.who, arrive: [`${cap(foe.text)}.`], options: [{ label: 'Attack the camp', approach: 'force', fightSize: size, gives: 'cleared' }, { label: 'Talk the leader into moving on', approach: 'talk', check: ['grace', DC(size)], gives: 'cleared' }, { label: `Pay them to move on (${pay(25, size)} coin)`, approach: 'coin', gives: 'bought' }] };
    if (size >= 1) { const sc = others.find(n => /carter|carrier|innkeeper|trader|merchant/.test(n.role) && n !== insider) || others.find(n => n !== insider); if (sc) { used.add(sc.id); stages.push({ kind: 'talk', who: sc.id, town: T, ask: `What do you know about the people at ${x.name}?`, tell: [fresh('sc' + sc.id, [`They watch the bend in the road from the rocks above it. Come at them from the other side and they won't see you.`, `There are fewer of them than they'd like you to think. They light extra fires at night.`, `They keep their stores in a dug-out at the back of the camp.`])], gives: 'scouted' }); camp.options.push({ label: 'Get in unseen and burn their stores', approach: 'stealth', check: ['finesse', DC(size, -1)], needs: ['scouted'], gives: 'cleared' }); } }
    stages.push(camp);
    if (turns.includes('kids')) { const par = others.find(n => !stages.some(s => s.who === n.id) && n !== insider); if (par) { used.add(par.id); stages.unshift({ kind: 'talk', who: par.id, town: T, turn: "the outlaws are the town's own young people", ask: `I hear the people at ${x.name} are from here.`, tell: [`(${par.name} lowers ${par.gender === 'Female' ? 'her' : 'his'} voice.) My ${['son', 'daughter', 'nephew'][roll('k' + x.name, 3)]} is one of them. They're bored and foolish, not wicked. Please bring them home instead of burying them.`], gives: 'plea' }); camp.options.push({ label: 'Shame them into coming home', approach: 'talk', check: ['grace', DC(size, -1)], needs: ['plea'], gives: 'home' }); B['done.sent_home'] = `Home? All of them? Their parents can deal with them, then.`; } }
    if (turns.includes('captive')) { camp.turn = 'they are holding a captive';
      camp.arrive.push(`A ${['carter', 'herder', 'trader'][roll('c' + x.name, 3)]} from ${T} is tied up at the back of the camp. They want ${pay(30, size)} coin for ${roll('g' + x.name,
      2) ? 'her' : 'him'}.`); camp.options.push({ label: `Pay the ransom (${pay(30, size)} coin) and walk the captive home`, approach: 'coin', gives: 'freed' },
      { label: 'Cut the captive loose in the night', approach: 'stealth', check: ['finesse', DC(size)], gives: 'freed' });
      B['done.ransomed'] = `You brought our people home. That matters more than the road.`; }
    if (turns.includes('guard')) { camp.turn = `their leader was a guard of ${sacked.fac}, let go in ${sacked.y}`;
      camp.arrive.push(`Their leader still wears a ${sacked.fac.replace(/^the /, '')} guard's coat. ${cap(sacked.fac)} let their hired guards go in ${sacked.y}.`);
      camp.options.push({ label: `Promise to ask ${sacked.fac} to take them back on`, approach: 'talk', check: ['grace', DC(size)], gives: 'cleared' }); }
    if (turns.includes('deserters')) { camp.turn = `they deserted after ${war.place}, ${war.y}`;
      camp.arrive.push(`They are what's left of a company that marched with ${war.fac} ${war.verb === 'siegeFailed' ? 'to the failed siege of' : 'against'} ${war.place} in ${war.y}. They never went home.`); camp.options.push({ label: 'Challenge their officer to settle it one against one', approach: 'force', check: ['might', DC(size, 1)], gives: 'cleared' }); }
    if (turns.includes('insider')) { used.add(insider.id);
      stages.splice(stages.indexOf(camp), 0, { kind: 'talk', who: insider.id, town: T, turn: `${insider.full} is in on it`, ask: `You've got new stock and no ship. Where does it come from?`,
      open: [`(${insider.name} looks at the door.) Keep your voice down.`], options: [{ label: `Threaten to tell ${giverN.name}`, approach: 'talk', check: ['might', DC(size)],
      gives: 'insider' }, { label: 'Ask for a share instead', approach: 'coin', gives: 'bought' }] });
      camp.options.push({ label: `Use what ${insider.name} told you about their landing to catch them`, approach: 'force', needs: ['insider'], fightSize: Math.max(0, size - 1), gives: 'cleared' }); }
    if (turns.includes('refugees')) { camp.turn = (camp.turn ? camp.turn + '; ' : '') + `they are hungry people from ${hungry.place}`;
      camp.arrive = [`People are camped here, and they've been stopping carts.`];
      camp.arrive.push(`Up close they're thin, and some of them are children. They came from ${hungry.place} after the ${hungry.verb === 'famine' ? 'famine' : 'bad harvest'} there in ${hungry.y}.`); camp.options.push({ label: `Promise them work with ${giverN.name} if they leave the road`, approach: 'talk', check: ['grace', DC(size)], gives: 'work' }); B['done.given_work'] = `Work? For them? ... Well, the road's clear, and I do need hands. Fine.`; }
    if (turns.includes('hire')) { const hid = npc(nearL.id, rank(nearL).label, 'hall'); if (hid) { used.add(nearL.id);
      B.where += ` And ${nearL.full}, over in ${nearL.place}, has been asking about them. I can't think why.`;
      stages.unshift({ kind: 'talk', who: hid, town: nearL.place, turn: `${nearL.full} wants the band for ${his(nearL)} own guards`, ask: `I'm dealing with the band at ${x.name}.`,
      tell: [`Don't kill them. ${cap(nearL.faction)} could use people who know that road. Send them to me, and I'll pay you as well.`], gives: 'offer' });
      camp.options.push({ label: `Tell them ${nearL.full} will take them on`, approach: 'talk', check: ['grace', DC(size, -1)], needs: ['offer'], gives: 'hired' });
      B['done.hired_away'] = `They went to work for ${nearL.faction}? So the people who robbed my carts now guard someone else's. Hm. The road's clear, at least.`; } }
    if (turns.includes('exile')) { used.add(L.id); camp.options.push({ label: `Talk with ${first(L)}`, approach: 'talk', gives: 'story' });
      stages.push({ kind: 'talk', who: null, whoName: L.full, town: x.name, needs: ['story'], turn: 'their leader is an exile with a grievance', ask: `Why are you out here?`,
      tell: [`${cap(ex.fac)} put me out in ${ex.y}${ex.why && ex.why[0] ? `, ${ex.why[0].replace(/^outlawed by /,
      'on the word of ')}` : ''}.${refused ? ` I asked to come home in ${refused.y}, and ${nameOf(refused.actor)} said no.` : ''} These people followed me because they've nowhere else either.`, exiler ? `If ${exiler.full} would let us come home, we'd leave this road tomorrow.` : `There's no one left who could pardon us.`], gives: exiler ? 'plea2' : null });
      if (exiler) { const eid = npc(exiler.id, rank(exiler).label, 'hall'); if (eid) { used.add(exiler.id);
        stages.push({ kind: 'talk', who: eid, town: exiler.place, needs: ['plea2'], ask: `${L.full} and ${his(L)} people will leave the road if they're allowed home.`, open: [pickBy(exiler,
        { blunt: `${first(L)} earned what ${he(L)} got.`, guarded: `You've been talking to outlaws.`, warm: `I'd hoped never to hear that name again.` })],
        options: [{ label: 'Argue for a pardon', approach: 'talk', check: ['grace', DC(size, 1)], gives: 'pardon' }, { label: `Pay the fine for their return (${pay(60, size)} coin)`,
        approach: 'coin', gives: 'pardon' }] }); B['done.pardoned'] = `${first(L)} pardoned? I'd never have believed it. Well, the road's clear.`; } } }
    B['done.paid_off'] = turns.includes('insider') ? `Dealt with? Then why did a cart go missing yesterday?` : fresh('po' + giverN.id,
      [`You paid them? Then they'll be back when the money's gone.`, `Paid them. Well, it's cheaper than a funeral.`]);
    const q = { id: 'n' + (++qn), premise: 'outlaws', size: SIZE[size], family: 'Threat', title: `Clear the road past ${x.name}`, giver: giverN.id, giverName: giverN.full, town: T,
      reward: pay(35, size), deadline: null, scenes: { giver: { beats: B } }, stages,
      report: [{ ending: 'destroyed', label: '"They won\'t trouble anyone again."', needs: ['cleared'] }, { ending: 'driven_off', label: '"They\'ve gone."', needs: ['cleared'] },
        { ending: 'sent_home', label: '"They\'ve come home. Go easy on them."', needs: ['home'] }, { ending: 'ransomed', label: '"I brought the captive home. The camp is still there."',
        needs: ['freed'] }, { ending: 'paid_off', label: turns.includes('insider') ? '"It\'s dealt with." (It isn\'t.)' : '"I paid them to leave."', needs: ['bought'] },
        { ending: 'pardoned', label: L ? `"${first(L)} has been pardoned. They're going home."` : '', needs: ['pardon'] }, { ending: 'given_work',
        label: `"They'll work for you, if you'll have them."`, needs: ['work'] }, { ending: 'hired_away', label: `"They've gone to work for ${nearL ? nearL.faction : 'someone else'}."`,
        needs: ['hired'] }, { ending: 'never', label: '"They\'re still there."', needs: [] }],
      endings: [{ ending: 'destroyed', effects: [] }, { ending: 'driven_off', effects: [] }], sources: [turns.includes('exile') && ex.id, turns.includes('guard') && sacked.id,
        turns.includes('deserters') && war.id].filter(Boolean),
      truth: turns.length ? turns.join(', ') : 'an ordinary band' };
    if (validate(q)) out.push(q); }

  // ======== carry a trade load ========
  const SELLER = [[/grain|flour|milling/, /miller|granary/], [/cloth|wool|fibre/, /weaver|spinner|fuller/], [/iron|tools|nails/, /smith/], [/fish|eel|catch/, /fisher|smoker/],
    [/timber|wood|charcoal/, /woodcutter|charcoal|sawyer/], [/hide|leather/, /tanner|leather/], [/clay|pot|jug/, /claygrower|potter/]];
  const shortAt = t => LOG.filter(f => ['famine', 'badHarvest', 'grainDear'].includes(f.verb) && f.place === t && f.y >= NOW - 2).pop();
  for (const r of (W.trade || []).filter(r => TOWNS.has(r.from) && TOWNS.has(r.to) && r.from !== r.to && !/goods to sell on market day/.test(r.goods)).sort((a,
    b) => hash(a.from + a.to + a.goods) - hash(b.from + b.to + b.goods))) {
    if (out.filter(q => q.premise === 'deal').length >= 3) break;
    const merchant = role(r.to, /merchant|trader|stallholder/) || role(r.to, /innkeeper/); if (!merchant) continue;
    const sre = (SELLER.find(([g]) => g.test(r.goods)) || [null, /merchant|trader|stallholder/])[1];
    const seller = role(r.from, sre) || role(r.from, /merchant|trader|stallholder/); if (!seller || seller.id === merchant.id) continue;
    const sides0 = /between the two sides of (.+?) vs (.+)$/.exec(r.risk || ''), mfac = sides0 && [sides0[1],
      sides0[2]].find(f => f !== (nowHolder(r.to) || {}).fac && f !== (nowHolder(r.from) || {}).fac), sides = mfac ? sides0 : null, midFac = mfac, midL = midFac && leaderOf(midFac);
    const hard = shortAt(r.from), hardTo = shortAt(r.to);
    const pool = []; if (hard) pool.push('price'); if (sides) pool.push('barrier'); if (hardTo) pool.push('buyerShort'); 
    let size = roll('deal' + r.from + r.to + r.goods, 3); if (size > pool.length) size = pool.length;
    const turns = pickN(pool, size, 'dt' + r.from + r.goods);
    const kind = size === 0 ? 'straight' : turns.slice().sort().join('+'); if (out.some(q => q.premise === 'deal' && q.kindKey === kind)) continue;
    if (turns.includes('barrier') && size === 2 && midL && inGame(midL.id) && !used.has(midL.id)) turns.push('letter');
    used.add(merchant.id); used.add(seller.id);
    const cost = Math.round(r.loads * 12 + 20 * (size + 1));
    const unit = /iron|nail|tool|ore/.test(r.goods) ? 'crates' : /cloth|wool|fibre|hide|leather/.test(r.goods) ? 'bales' : /timber|wood/.test(r.goods) ? 'bundles' : /pot|jug|clay/.test(r.goods) ? 'crates' : 'sacks';
    const B = {
      trouble: `I need ${r.loads > 1 ? `${num(r.loads)} loads` : 'a load'} of ${r.goods} from ${r.from}, and my usual carter has let me down.`,
      aside: `${r.from} sends ${r.goods} here ${r.often}, by ${r.by}. It's ${r.miles} miles.${sides ? ` The road crosses ground held by ${midFac}.` : ''}`,
      ask: `Go to ${r.from}, buy it from ${seller.full}, and bring it here. Here's ${cost} coin to buy it with. I'll pay {pay} more when it arrives.`,
      why: fresh('dw' + merchant.id, [`Because I can't leave the stall in the busy season.`, `Because you look like you can handle yourself on a road.`,
        `Because the last person I asked wanted half the profit.`]),
      where: `${seller.full}, the ${seller.role.replace(/^(an?|the) /, '')} in ${r.from}. Say I sent you.`,
      accept: fresh('da' + merchant.id, [`Good. Don't let anyone short you on the weight.`, `Good. Count it twice.`, `Then go, and don't dawdle.`]), refuse: `Then I'll find someone else.`,
        wait: `Is my load on its way?`, more_yes: `Fine. A little more.`, more_no: `That's the price.`,
      'done.delivered': fresh('dd' + merchant.id, [`All of it, and on time. Here's your pay.`, `Good. That's the season saved. Here.`, `Every one of the ${unit}. Thank you.`]),
        'done.short': `This isn't all of it. Well, it's something. Here's what it's worth.`, 'done.never': fresh('dn' + merchant.id, [`Then I'll have nothing to sell this season.`,
        `Then I'm out the coin and the stock both.`]) };
    const stages = [];
    stages.push({ kind: 'talk', who: seller.id, town: r.from, ask: `${merchant.full} in ${r.to} sent me for the ${r.goods}.`,
      tell: [turns.includes('price') ? `I have it. But since ${hard.verb === 'famine' ? 'the famine' : hard.verb === 'badHarvest' ? 'the bad harvest' : 'grain went dear'} here in ${hard.y}, everything costs more. I'll need half again, or I'll sell it here to people who need it.` : `It's ready. ${cost} coin, as agreed.`],
      turn: turns.includes('price') ? `${r.from} is short after ${hard.y}; the seller wants more` : null,
      options: turns.includes('price') ? [{ label: `Pay the higher price (${Math.round(cost * 1.5)} coin, the difference from your own purse)`, approach: 'coin', gives: 'load' },
        { label: 'Hold to the agreed price', approach: 'talk', check: ['grace', DC(size)], gives: 'load', fail: 'Then you get half.', failGives: 'half' }]
        : [{ label: `Pay ${cost} coin`, approach: 'coin', gives: 'load' }, { label: 'Haggle, and keep what you save', approach: 'talk', check: ['grace', DC(size, 1)], gives: 'load' }] });
    if (turns.includes('shortWeight')) stages.push({ kind: 'talk', who: seller.id, town: r.from, needs: ['load'], turn: 'the load is short', ask: '(loading the cart)',
      tell: [`(The sacks look full, but they're light.)`], options: [{ label: 'Check every sack and make them fill it', approach: 'talk', check: ['wits', DC(size, -1)], gives: 'load',
      fail: 'You leave without noticing.', failGives: 'half' }, { label: 'Trust it and go', approach: 'talk', gives: 'half' }] });
    if (turns.includes('barrier')) { const pid = turns.includes('letter') ? npc(midL.id, rank(midL).label, 'hall') : null; if (pid) used.add(midL.id);
      stages.push({ kind: 'site', site: `the road between ${r.from} and ${r.to}`, needs: ['load', 'half'], any: true, turn: `the road crosses ${midFac}'s ground`,
        arrive: [`Halfway along, ${midFac}'s people have put a barrier across the road. They want to know whose goods these are.`],
        options: [{ label: `Pay the toll (${10 * (size + 1)} coin)`, approach: 'coin', gives: 'through' }, { label: 'Talk your way past', approach: 'talk', check: ['grace', DC(size)],
          gives: 'through' }, { label: 'Go round by the back paths (adds a day)', approach: 'stealth', check: ['wits', DC(size, -2)], gives: 'through' },
          pid ? { label: `Ask ${midL.full}, who leads ${midFac}, for a pass`, approach: 'talk', gives: 'askpass' } : null].filter(Boolean) });
      if (pid) { const toL = leaderOf((nowHolder(r.to) || {}).fac), toLid = toL && inGame(toL.id) && !used.has(toL.id) && toL.id !== midL.id ? npc(toL.id, rank(toL).label, 'hall') : null;
        if (toLid) used.add(toL.id);
        stages.push({ kind: 'talk', who: pid, town: midL.place, needs: ['askpass'], turn: 'a sealed letter rides with your load', ask: `Your people stopped my load on the road.`,
          tell: [`I'll give you a pass if you carry something for me: a sealed letter for ${toLid ? toL.full + ' in ' + r.to : 'the council at ' + r.to}. Don't open it.`],
          options: [{ label: 'Carry the letter', approach: 'talk', gives: 'through', also: 'letter' }] });
        if (toLid) { const enemies = LOG.some(f => f.y >= NOW - 10 && ((f.fac === midFac && f.tfac === toL.faction) || (f.tfac === midFac && f.fac === toL.faction)) && ['raid', 'attackFail',
          'capture', 'cattleRaid', 'claimRefused', 'peaceRefused', 'placeTaken'].includes(f.verb));
          stages.push({ kind: 'talk', who: toLid, town: r.to, needs: ['letter'], ask: `I was asked to bring you this, from ${midL.full}.`,
            after: [enemies ? `(${first(toL)} reads it twice.) ${cap(midFac)} want an apology for the last ten years, or they'll close the road. And they sent it with a carter, so the whole market will know by tonight.` : `(${first(toL)} reads it.) ${cap(midFac)} want to talk about the road. Well. That's better news than I expected.`], tell: [`(${first(toL)} holds out a hand for it.)`], options: [{ label: 'Hand it over sealed, as you promised', approach: 'talk', gives: 'carried' }, { label: 'Read it first', approach: 'stealth', check: ['finesse', DC(size)], gives: 'carried' }, { label: 'Burn it on the road and say nothing', approach: 'talk', gives: 'burned' }] }); } } }
    if (turns.includes('buyerShort')) { stages.push({ kind: 'talk', who: merchant.id, town: r.to, needs: ['load', 'half'], any: true,
      turn: `${r.to} is short too: ${merchant.name} can't pay in full`, ask: '(when you arrive)',
      tell: [`Since ${hardTo.verb === 'famine' ? 'the famine' : 'the bad harvest'} here in ${hardTo.y} I've had almost nothing in the till. I can pay you half now and half next season.`],
      options: [{ label: 'Take half now', approach: 'talk', gives: 'credit' }, { label: 'Sell the load in the market yourself', approach: 'coin', check: ['grace', DC(size)],
      gives: 'soldIt' }] }); B['done.on_credit'] = `Half now, half next season. I won't forget it.`; B['done.sold_elsewhere'] = `You sold MY load to someone else? Get out.`; }
    const q = { id: 'n' + (++qn), premise: 'deal', kindKey: kind, size: SIZE[size], family: 'Passage', title: `Bring ${merchant.name}'s ${r.goods} from ${r.from}`, giver: merchant.id,
      giverName: merchant.full, town: r.to, reward: pay(25, size), deadline: `${SEASON[1 + roll('dl' + r.from + r.to, 4)]} ${NOW + 1}`, scenes: { giver: { beats: B } }, stages,
      report: [{ ending: 'delivered', label: '"Here it is, all of it."', needs: ['load'] }, { ending: 'short', label: '"I could only get part of it."', needs: ['half'] },
        { ending: 'on_credit', label: '"Half now and half next season, then."', needs: ['credit'] }, { ending: 'sold_elsewhere', label: '"I sold it in the market."', needs: ['soldIt'] },
        { ending: 'never', label: '"I couldn\'t get it."', needs: [] }],
      endings: [{ ending: 'delivered', effects: [] }, { ending: 'short', effects: [] }], sources: [hard && hard.id, hardTo && hardTo.id].filter(Boolean),
      truth: turns.length ? turns.join(', ') : 'a straight run' };
    if (validate(q)) out.push(q); }
  return out;
};
