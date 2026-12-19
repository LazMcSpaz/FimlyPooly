// Story quests: turn the builder's top stories into quests the game can play today (the Inquiry engine:
// a giver, people to find who each tell you something and point you on, a confrontation, and what you report back).
// Set pieces that need a site (break-in, rescue...) are named in the giver's words and the climax line; the game
// can't stage them yet, so the climax is played as the confrontation with whoever stands in the way.
module.exports = function storyQuests(C, worldPath, seed) {
  const { live, npc, rank, isLeader, cap, by, used, TOWNS, fresh, watcher } = C;
  const out = []; const WG = (() => { try { return JSON.parse(require('fs').readFileSync(worldPath, 'utf8')).guilds || []; } catch (e) { return []; } })();
  let B = [];
  for (const mode of ['', '--invented', '--places']) {
    try { const r = JSON.parse(require('child_process').execSync(`node ${__dirname}/builder.js ${seed} 6 --world ${worldPath} ${mode} --ingame`, { maxBuffer: 1e8 }).toString());
      B.push(...r.stories.map(s => ({ ...s, mode: mode || 'history' }))); } catch (e) { }
  }
  { const first = new Set(['guild rivalry', 'syndicate']); const seen = new Set(); B = B.filter(s => { const k = s.kind + '|' + (s.giver && s.giver.id); if (seen.has(k)) return false;
    seen.add(k); return true; }); B.sort((a, b) => first.has(b.kind) - first.has(a.kind)); }
  const slug = require('./shared.js').slugLine;
  const plain = t => String(t || '').replace(/\bthe (\d{1,3}(?:,\d{3})+) coin\b/g, '$1 coin').replace(/\b\d{1,3}(?:,\d{3})+ coin\b/g, 'a fortune in coin').replace(/\s*\(invented\)\s*/g,
    ' ').replace(/\s+/g, ' ').trim();
  const NOW = Math.max(...C.persons.map(p => p.born + (p.age || 0)).filter(Boolean));
  const speak = t => plain(t).replace(/, to cover their own part in this:.*$/, ', to cover their own part in it.').replace(/(^|\. )(\d{3}): /g, (m, a,
    y) => +y === NOW ? `${a}This year, ` : +y === NOW - 1 ? `${a}Last year, ` : m).replace(/\s\((?:the |[A-Z])[^)]*\)/g, '').replace(/(^|\. )(\d{3}): /g, (m, a,
    y) => `${a}In ${y}, `).replace(/(In \d{3}, )(The|At|A) /g, (m, a, w) => a + w.toLowerCase() + ' ').replace(/(\w)\. In (\d{3}), /g, '$1. Then in $2, ');
  const lower = t => t ? t[0].toLowerCase() + t.slice(1) : t;
  let n = 0;
  for (const st of B) {
    if (out.length >= 9) break;
    const G = st.giver && st.giver.id && live(st.giver.id); if (!G || !TOWNS.has(G.place) || used.has(G.id)) continue;
    // people the player will actually be able to find in the game
    const standIn = b => { const p = live(b.id); if (!p || TOWNS.has(p.place)) return b;
      const kin = C.persons.filter(q => !q.died && TOWNS.has(q.place) && !used.has(q.id) && [q.spouse, ...(q.parents || []), ...(q.children || [])].includes(p.id))[0];
      if (kin) return { ...b, id: kin.id, who: kin.full, what: b.what, via: `${kin.full} speaks for ${p.full}, who lives at ${p.place} (stand-in)` };
      const same = C.persons.filter(q => !q.died && TOWNS.has(q.place) && !used.has(q.id) && q.faction === p.faction && q.house === p.house)[0];
      if (same) return { ...b, id: same.id, who: same.full, via: `${same.full}, of ${p.full}'s own house, knows what ${p.full} knows (stand-in)` };
      if (b.beat === 'face' && st.size !== 'small') return { ...b, visiting: true };
      return null; };
    const steps = st.route.map(b => b.id && b.beat !== 'asked' && b.beat !== 'choose' ? standIn(b) : b).filter(b => b && b.id && b.id !== G.id && live(b.id) && (TOWNS.has(live(b.id).place)
      || b.visiting) && !used.has(b.id) && b.beat !== 'asked' && b.beat !== 'choose');
    const face = steps.find(b => b.beat === 'face'),
      leadsIn = steps.filter(b => b.beat !== 'face' && (!face || b.id !== face.id) && (/^(learn|the truth|reveal)$/.test(b.beat) || /a witness|the one blamed/.test(b.beat))).filter((b, i,
      a) => a.findIndex(x => x.id === b.id) === i).slice(0, 3);
    const hasSite = st.setpiece && st.setpiece.site && C.siteNames.has(plain(st.setpiece.site).split(' (')[0]);
    if ((leadsIn.length + (face ? 1 : 0) < 1 && !hasSite) || st.endings.length < 2) continue;
    const gid = npc(G.id, rank(G).label, isLeader(G) ? 'hall' : 'a home'); if (!gid) continue; used.add(G.id);
    // what each person actually says, in their own voice
    const said = (b, p) => { const t = speak(b.what).replace(/^(\d{3}): (\w)/, (m, y, c) => `In ${y}, ${/^The [A-Z]/.test(plain(b.what).slice(5)) ? c.toLowerCase() : c}`);
      if (b.beat === 'learn') { const yr = +(/^(\d{3})/.exec(plain(b.what)) || [])[1] || 0, src = b.source || '';
        return (/few who know/.test(src) ? `(${p.name} lowers ${p.sex === 'F' ? 'her' : 'his'} voice.) Not many people know this. ` : /suspect/.test(src) ? `I could never prove it, but I've always believed it. ` : /heard/.test(src) ? `It's what people said at the time. ` : yr >= NOW - 12 ? `Everyone's talking about it. ` : `I remember it. `) + t; }
      if (b.beat === 'the truth') return `(${p.name} is quiet for a long time.) ${t}`;
      const ty = b.beat.replace('turn: ', '');
      return ({ 'the heir': `My elders are old. When the time comes, this will be mine to decide, and I don't see it the way they do.`,
        'third party': (m => m ? `Don't think we're the only ones watching this. ${m[1]} have no love for ${m[2]}, and they'd be glad to see it end in blood.` : t)(/^(.+?) has bad blood with (.+?) and gains/.exec(t)),
        'rival at home': `I'll tell you what I know. Don't expect me to do ${st.giver.name.split(' ')[0]} any favours beyond that; we have never pulled the same way.`,
          'a witness': `I know what really happened. I've kept quiet about it for a long time.`,
        'the one blamed': `They blamed me for it. I've carried that ever since. If you can clear my name, I'll tell you everything I know.`,
          'an old kindness': `Don't forget that we owe them. ${t.split('. ')[0]}.`,
        'family on both sides': `My family married across that line. Whatever you do here, it falls on my house from both sides.`,
          'a secret order': `(${p.name} hesitates.) There are people on both sides of this who answer to more than their own house. That's all I'll say.`,
        'someone else wants it': `That place is as much our business as theirs. Whatever you do there, do it knowing we're watching.` })[ty] || t; };
    const facedSays = (p) => ({ 'unsolved killing': `What was done, was done long ago. I won't have my family's name dragged through the market for it.`,
      secret: `You think you know something. Be careful what you repeat, and to whom.`,
      grudge: `They know why. Ask them what they did first.` })[st.kind] || `This is my business, and my people's. Say what you want from me.`;
    const leads = {}, order = [], who = {}; let ci = 0;
    // someone in town who knows the local story starts the trail: the past of the place, or the oldest event behind this
    const w = watcher(G.place) || (face && watcher(live(face.id).place));
    const lore = st.kind === 'place' && st.setpiece && st.setpiece.site ? plain(st.setpiece.site).replace(/^[^:]+: /, '').replace(/\bhere\b/g,
      'there') : (st.history || []).find(h => !(/secret|unsolved killing/.test(st.kind) && face && face.who && plain(h).includes(face.who.split(' of ')[0])))
      || (st.kind === 'secret' ? '' : (st.history || [])[0]);
    if (w && lore) { const i = ci++; who[w.id] = w.full || w.name;
      leads[w.id] = { town: w.place || G.place, ask: `What do people say about this?`, tell: [st.kind === 'place' ? `${fresh('lw' + w.id, ['People talk about that place.',
      'Travellers bring news of it.', 'You hear about it in here.'])} ${(t => t[0].toUpperCase() + t.slice(1))(plain(lore).replace(/\.?$/,
      '.'))}` : `${(y => y && y >= NOW - 3 ? fresh('lr' + w.id, ["It's all anyone talks about.", 'You must have heard.']) : y && y < NOW - 40 ? fresh('lo' + w.id, ['Ask anyone over forty.',
      'It was before my time.']) : fresh('lw' + w.id, ['Everyone here knows the story.',
      'You hear it told in here often enough.']))(+(/^(\d{3})/.exec(plain(lore)) || [])[1])} ${speak(lore)}`], clue: 'c' + i }; order.push(w.id); }
    leadsIn.forEach(b => { const p = live(b.id), id = npc(p.id, rank(p).label, 'a home'); if (!id) return; used.add(p.id); who[id] = p.full; const i = ci++;
      leads[id] = { town: p.place, ask: i === 0 ? `${st.giver.name} sent me. I'm trying to understand what happened.` : `I was told you could tell me more.`, tell: [said(b, p)],
        clue: 'c' + i, needs: i > 0 ? ['c' + (i - 1)] : undefined };
      order.push(id); });
    { const seen = new Set(); for (const id of [...order]) { const tx = (leads[id].tell || []).join(' ');
      if (/\bthe player\b|\bwill hear of\b/.test(tx) || seen.has(tx.replace(/^[^.]*?\. /, ''))) { delete leads[id]; order.splice(order.indexOf(id), 1); } else seen.add(tx.replace(/^[^.]*?\. /, '')); }
      order.forEach((id, i) => { if (leads[id].needs) leads[id].needs = i > 0 ? [leads[order[i - 1]].clue] : undefined; }); }
    order.forEach((id, i) => { if (order[i + 1]) leads[id].points = [order[i + 1]]; });
    const lastClue = order.length ? leads[order[order.length - 1]].clue : null;
    if (face && face.visiting) { const vp = live(face.id); face.from = vp.place; vp.place = G.place; }
    if (face) { const p = live(face.id), id = npc(p.id, rank(p).label, isLeader(p) ? 'hall' : 'a home');
      if (id) { used.add(p.id); if (order.length) leads[order[order.length - 1]].points = [id];
        leads[id] = { town: p.place, needs: lastClue ? [lastClue] : undefined, ask: `${face.from ? `(${p.name} has come down from ${face.from} for a few days.) ` : ''}${fresh('fa' + p.id,
          [`I know why you're here.`, `So you've been asking about me.`, `I heard someone was asking questions.`])}`, open: [by(p, { blunt: `So you've come to me. Say what you came to say.`,
          guarded: `(${p.name} doesn't ask you to sit.) I wondered when someone would come.`, warm: `I think I know why you're here. Come in.` })],
          gate: { stat: 'grace', dc: 14, promise: `"Nobody needs to be shamed by this, if we settle it here."`, fail: [`No. Go back and tell them that.`] },
          tell: [facedSays(p)], heart: st.obstacle.heart || [], clue: 'truth', culprit: true }; } }
    if (!Object.values(leads).some(l => l.clue === 'truth') && order.length) leads[order[order.length - 1]].clue = 'truth';
    // the climax at a real place, when the story has one the game knows
    const sites = {}, siteName = st.setpiece && st.setpiece.site ? plain(st.setpiece.site).split(' (')[0] : null; let target = G.place;
    if (siteName && C.siteNames.has(siteName)) { const need = Object.values(leads).some(l => l.clue === 'truth') ? ['truth'] : lastClue ? [lastClue] : [];
      sites[siteName] = { kind: st.setpiece.class, needs: need, task: (({ rescue: 'Get the people trapped in S out alive', trial: 'Face the trial at S',
        release: 'Open what was sealed at S, or decide not to', seal: 'Close S again', breakin: 'Get into S and out again with what you came for', breakout: 'Get the prisoner out of S',
        delve: 'Go down into S and bring back what it holds', hold: 'Hold S until the danger passes', hunt: 'Hunt what is at S', journey: 'Get through to S',
        infiltrate: 'Get in among the people at S and learn their plans', contest: 'Win the contest at S', ambush: 'Lie in wait at S', sabotage: 'Wreck the work at S',
        storm: 'Take S by force', cure: 'Lift what lies on S', ghost: 'Lay the dead at S to rest', embassy: 'Talk to the people at S and come back with terms',
        plead: 'Speak for the accused at S', bounty: 'Bring back the one hiding at S', gather: 'Gather what is scattered at S', smuggle: 'Get the goods through S',
        tame: 'Calm what lives at S', rally: 'Win over the people at S', exchange: 'Make the exchange at S', rite: 'Perform the rite at S',
        survive: 'Get out of S alive' })[st.setpiece.class] || 'Deal with what is at S').replace('S', siteName) + '.', arrive: [plain(st.setpiece.site).replace(/^[^:]+: /, '').replace(/^\w/,
        c => c.toUpperCase()) + '.'], gives: 'done' };
      target = siteName; }
    const doneKey = Object.keys(sites).length ? 'done' : 'truth';
    const ends3 = st.endings.length > 3 ? [st.endings[0], st.endings[1], st.endings[st.endings.length - 1]] : st.endings;
    const ends2 = st.endings.slice(0, 2);
    const SAYS = { 'talk the avenger down': "I talked them out of it.", 'prove it publicly': 'I can prove it, in front of everyone.',
      'outbid what they would pay for silence': 'I paid more for the truth than they paid for silence.', 'learn what they plan': "I know what they're planning.",
      'pay them to stand aside': "They'll stand aside, for a price.", 'come back with terms': "I've brought back terms.", 'come back with a refusal': 'They refused.',
      'give them a way to back down without shame': 'I gave them a way to back down without shame.', 'get them all out': 'I got them all out.', 'get some out': 'I got some of them out.',
      'mend it': "It's mended.", 'let it fail': 'I let it fail.', 'expose the one behind it': "I know who's behind it, and soon everyone will.",
      'go through someone they trust': 'I went through someone they trust.', 'open it': 'I opened it.', 'leave it sealed': 'I left it sealed.', 'break them up': 'I broke them up.',
      'make amends for the old wrong': 'I made amends for the old wrong.', 'help them run': 'I helped them get away.', 'collect it': "I've collected it.",
      'bring back what it holds': 'I brought back what it held.', 'get in and out unseen': 'I got in and out, and nobody saw.', 'make them swear before a shrine': 'They swore before a shrine.' };
    const rep = [...ends2.map(x => ({ ending: slug(x.how), label: `"${SAYS[x.how.toLowerCase().replace(/\.$/, '')] || cap(x.how) + '.'}"`, needs: [doneKey] })), { ending: 'walked_away',
      label: `"I'm done with this."`, needs: [] }];
    const beats = {
      open: `${G.full}. ${fresh('so' + G.id, [`Come in.`, `Sit down, if you've time to listen.`, `Close the door behind you.`, `You're the one who takes work? Good.`,
        `Shut that, would you? The wind.`, `I hoped someone like you would come through.`, `Sit. This will take a while.`])}`,
      trouble: (st.giverSays || {}).want ? plain(st.giverSays.want) : `I need ${lower(speak(st.wants)).replace(/^to /, 'someone to help me ').replace(/\.$/,
        '')}.`.split(G.full + ' ').join('I ').split(G.full).join('me'),
      aside: [(hs => speak((/secret|unsolved killing/.test(st.kind) ? hs.slice(0,
        1) : hs.slice(-2)).join(' ')))((st.history || []).filter(h => !(/secret|unsolved killing/.test(st.kind) && face && face.who && plain(h).includes(face.who.split(' of ')[0]))))
        || (/\(\d+\)|bad blood/.test(plain((st.pressures || [])[0] || '')) ? '' : speak((st.pressures || [])[0] || '')),
        ...(st.ties || []).filter(t => / the giver/.test(t)).map(t => { const m = /^(the one (?:who did it|it was done to|in the way)) \(([^)]+)\) is the giver's (.+)$/.exec(t);
        if (m) return ({ 'the one who did it': `It was ${m[2]} who did it, and ${m[2].split(' ')[0]} is my ${m[3]}.`,
        'the one it was done to': `It was done to ${m[2].split(' of ')[0]}, my ${m[3]}.`, 'the one in the way': `The one in my way is ${m[2].split(' of ')[0]}, my own ${m[3]}.` })[m[1]];
        const m2 = /^(the one who did it|the one it was done to) is the giver/.exec(t);
        return m2 ? (m2[1] === 'the one who did it' ? `I won't pretend I had no part in it.` : `It was done to me.`) : ''; })].filter(Boolean).join(' '),
      ask: `${(st.giverSays || {}).torn ? (st.giverSays || {}).torn + ' ' : ''}${({ 'debt due': 'Will you collect it for me?', place: 'Will you go?', grudge: 'Will you stand between us?',
        'forbidden match': 'Will you help us?', attempt: 'Will you find who it is?', captive: 'Will you bring them home?',
        exile: 'Will you help me get home?' })[st.kind] || 'Will you look into it for me?'} I'll pay {pay}.`,
      why: (st.giverSays || {}).outsider ? `Because ${lower((st.giverSays || {}).outsider).replace(/^i'm/, "I'm")}` : fresh('sw' + G.id,
        [`Because a stranger can ask questions that I can't.`, `Because the people who should do this won't.`, `Because nobody here owes you anything, and that helps.`]),
      where: order[0] ? `Start with ${who[order[0]]} in ${leads[order[0]].town}.` : face ? `Go to ${face.who} in ${face.where}.` : `Go to ${Object.keys(sites)[0] || G.place}.`,
      accept: st.kind === 'place' ? fresh('ac' + G.id, ['Good. Come back when it is done.', 'Then go, and be careful.', "I'll be here when you get back."]) : fresh('ac' + G.id,
        ['Thank you. Come back when you know.', 'Good. Ask carefully.', "Then I'll wait to hear from you."]),
      refuse: fresh('rf' + G.id, ["Then I'll find someone else.", 'I see. Well, the offer stands for a while.', "Then don't let me keep you."]),
        wait: st.kind === 'place' ? fresh('wt' + G.id, ['Well? Is it done?', 'You came back. What happened?']) : fresh('wt' + G.id, ['Well? What have you found?',
        'Tell me what you learned.', 'Anything?']),
      more_yes: fresh('my' + G.id, ['All right.', 'Fine. You drive a hard bargain.', 'If that is what it takes.']), more_no: fresh('mn' + G.id, ["That's what it's worth to me.",
        "No. That's my offer.", "I can't go higher."]) };
    if (st.kind === 'place' && st.setpiece) { beats.why = (({ rescue: 'Because my own people won\'t go back in, and I can\'t make them.',
      delve: 'Because the people here are afraid of the place, and you are not from here.', release: 'Because nobody here will touch it.', seal: 'Because nobody here will touch it.',
      ghost: 'Because the dead don\'t know your face.', infiltrate: 'Because they know every face in this town.', embassy: 'Because they will at least listen to someone from outside.',
      hunt: 'Because our hunters have tried, and two did not come back.', breakin: 'Because I can\'t be seen anywhere near it.' })[st.setpiece.class] || beats.why);
      const hist = /\((\d+|long ago): ([^)]+)\)/.exec(plain(st.setpiece.site));
        if (!beats.aside && hist) beats.aside = `${hist[1] === 'long ago' ? 'Long ago' : 'In ' + hist[1]}, ${hist[2].replace(/; \d+: /g, '. Later, ').replace(/\.?$/, '.')}`; }
    if (!Object.keys(leads).length && (st.history || []).length) { const w2 = watcher(G.place);
      if (w2) { leads[w2.id] = { town: w2.place || G.place, ask: 'What do people say about this?', tell: [`${fresh('lz' + w2.id, ['Everyone here knows the story.',
      'You hear it told in here often enough.'])} ${speak(st.history[0])}`], clue: 'c0' }; order.push(w2.id); } }
    const costS = x => { let t = plain(x.cost || '').replace(/\bthe giver's\b/g, 'my').replace(/\bthe giver\b/g, 'me').replace(/\.$/, '');
      t = t ? (/^(The|A|An|Both|That|Whatever) /.test(t) ? t[0].toLowerCase() + t.slice(1) : t) : '';
      return /\bme (never|knows)|^(whatever|nothing|blood|time|your|a |the ones|others)/.test(t) || !/\b(is|are|goes|go|turns|comes|stays|give|gives|drawn|changes|ruined)\b/.test(t) ? '' : t; };
    ends2.forEach((x, i) => { const c = costS(x);
      beats['done.' + slug(x.how)] = `${fresh('dk' + G.id + i, ["It's done, then.", 'So that is how it went.', 'Well. That is that.',
      'Then it is finished.'])}${c ? ` I know what it costs: ${c}.` : ''} ${i === 0 ? fresh('dp' + G.id, ['Here is what I promised.', 'Take this; you earned it.',
      'Your pay, as agreed.']) : fresh('dm' + G.id, ["Here is most of what I promised; it wasn't quite what I asked for.", "Not the way I'd have chosen. You'll get most of the pay.",
      "It will do. Most of your pay; the rest I keep for the trouble it leaves."])}`; });
    beats['done.walked_away'] = fresh('dq' + G.id, ["Then we leave it there. Keep your hand out; I don't pay for that.", "So nothing is settled. I won't pay for nothing.",
      "Then I'll find someone else. Don't expect coin for it."]);
    { const ys = [...beats.trouble.matchAll(/\b(\d{3})\b/g)].map(m => m[1]);
      if (ys.length) beats.aside = beats.aside.split(/(?<=\.) /).filter(x => !ys.some(y => x.startsWith(`In ${y},`))).join(' '); }
    let guildTitle = null;
    if (st.kind === 'guild rivalry') { const m = /^(the .+?) still standing as the island's (\w+), and (the .+?) put in its place/.exec(plain(st.wants));
      const cts = [...((st.history || []).join(' ') + ' ' + plain(st.wants)).matchAll(/contest at (\w+)/g)].map(m => m[1]);
      const ct0 = [...cts].reverse().find(t => TOWNS.has(t)) || (TOWNS.has(G.place) ? G.place : null); const ct = ct0 ? [null, ct0] : null;
      if (m) { const [, mine, word, theirs] = m, foe = face && live(face.id), kin = foe && foe.house && foe.house === G.house;
        guildTitle = `${cap(mine)} against ${theirs}`;
        beats.trouble = `I keep ${mine}. ${foe ? foe.full.split(' of ')[0] + ', who heads ' + theirs + ',' : theirs} says there is room on this island for one ${word}, and means it to be theirs.${kin ? ` We're of the same house, ${foe.full.split(' ')[0]} and I. That makes it worse, not better.` : ''}`;
        beats.aside = `They've drawn members away from us, taken contracts from under us, and now there's to be a contest${ct ? ' at ' + ct[1] : ''} in front of the whole town.`;
        beats.ask = `I need someone sworn to neither hall. Learn what they're planning, and see that ${mine} is still standing when it's over. I'll pay {pay}.`;
        beats.why = `Because anyone in our colours who asks questions in their streets comes home with a split lip, or doesn't come home.`;
        if (face && leads[Object.keys(leads).find(id => leads[id].culprit)]) { const L = leads[Object.keys(leads).find(id => leads[id].culprit)];
          L.ask = `You're asking about the halls. Good. I've nothing to hide.`;
          L.tell = [`One ${word}, one code, one table. When this is done, ${mine}'s people can sign with us, the ones worth having. Tell ${G.full.split(' ')[0]} that.`]; }
        if (ct && !Object.keys(sites).length) { sites[ct[1]] = { kind: 'contest', needs: lastClue ? [lastClue] : [], task: `Stand for ${mine} at the contest in ${ct[1]}.`,
          arrive: [`The square at ${ct[1]} is roped off. People of both halls stand on opposite sides of it, and nobody is selling anything today.`], gives: 'done' }; target = ct[1]; }
        rep.length = 0; rep.push({ ending: 'won_the_contest', label: `"${cap(mine)} won the contest."`, needs: [Object.keys(sites).length ? 'done' : 'truth'] }, { ending: 'a_truce',
          label: `"I've got them to agree to a truce."`, needs: ['truth'] }, { ending: 'walked_away', label: `"I want no part of this."`, needs: [] });
        for (const k of Object.keys(beats).filter(k => /^done\./.test(k))) delete beats[k];
        beats['done.won_the_contest'] = `Then they'll have to swallow it, in front of everyone. Here is what I promised, and more if I had it.`;
        beats['done.a_truce'] = `A truce. ${kin ? 'Between kin, that may even hold.' : 'It won\'t hold forever, but it may hold long enough.'} Here is most of what I promised.`;
        beats['done.walked_away'] = `Then I'll find someone with more spine. Keep your hand out.`; } }
    if (st.kind === 'syndicate') { const m = /^(the [A-Z][\w ]+?) made to pay for what they did.*?: (.+)$/.exec(plain(st.wants)); const sg = m && WG.find(g => g.name === m[1]);
      if (m && sg) { const what = speak(m[2]).replace(/: the .+? were the losers\.?$/, '').replace(new RegExp('^' + m[1] + ' ', 'i'), '').replace(/\btheir\b/g, 'our'),
        hall = sg.halls.find(h => h !== G.place && TOWNS.has(h)) || sg.halls.find(h => TOWNS.has(h));
        guildTitle = `${cap(m[1])}`;
        beats.trouble = `${cap(m[1])} ${what}. It was our people they did it to, and they think nobody will make them answer for it.`;
        beats.aside = `${cap(sg.why || '')}. That was a long time ago. They've had halls in ${sg.halls.length > 1 ? sg.halls.slice(0,
          -1).join(', ') + ' and ' + sg.halls.slice(-1) : sg.halls[0]} ever since, and nobody has rooted them out.`;
        beats.ask = `Find out who in ${hall || 'their halls'} gives the orders, and make them pay us back. I'll pay {pay}.`;
        beats.why = `Because they know every face in this town. They don't know yours.`;
        if (hall && !Object.keys(sites).length) { sites[hall] = { kind: 'infiltrate', needs: lastClue ? [lastClue] : [],
          task: `Get in among ${m[1]}'s people at ${hall} and find out who gives the orders.`, arrive: [`Nobody at ${hall} will say where ${m[1]} meet. That is how you know they are here.`],
          gives: 'done' }; target = hall; }
        rep.length = 0; rep.push({ ending: 'named_them', label: `"I know who gives the orders, and so does the town now."`,
          needs: [Object.keys(sites).length ? 'done' : (lastClue || 'truth')] }, { ending: 'made_them_pay', label: `"They'll pay you back. Quietly."`,
          needs: [Object.keys(sites).length ? 'done' : (lastClue || 'truth')] }, { ending: 'walked_away', label: `"I want no part of this."`, needs: [] });
        for (const k of Object.keys(beats).filter(k => /^done\./.test(k))) delete beats[k];
        beats['done.named_them'] = `Named in front of everyone. They'll have to find another town to rob. Here is what I promised.`;
        beats['done.made_them_pay'] = `Quietly. Well, coin is coin, and nobody gets hurt. Most of what I promised, then.`;
        beats['done.walked_away'] = `Then they win again. Keep your hand out.`; } }
    const m1 = /who killed (.+?) in \d+/.exec(st.wants || ''), m2 = /lies about (.+?),/.exec(st.wants || ''), site0 = Object.keys(sites)[0];
    const title = guildTitle ? guildTitle : st.kind === 'place' && site0 ? `${({ rescue: 'Trapped at', trial: 'The trial at', release: 'The seal on', seal: 'Mend', breakin: 'Into',
      breakout: 'Out of', delve: 'Down into', hold: 'Hold', hunt: 'The beast at', journey: 'The road to', infiltrate: 'Among the people at', contest: 'The contest at', ghost: 'The dead at',
      rite: 'The rite at', embassy: 'Terms at', storm: 'Take',
      survive: 'Out of' })[st.setpiece.class] || 'At'} ${site0}` : m1 ? `Who killed ${m1[1].split(' of ')[0]}?` : m2 ? `The lies about ${m2[1].split(' of ')[0]}` : st.kind === 'debt due'
      && /owe/.test(st.wants) ? `What ${(/(the [A-Z][^,]+?) owe/.exec(st.wants) || [,
      'they'])[1]} owe` : (({ 'forbidden match': () => face ? `${G.name.split(' ')[0]} and ${(live(face.id) || {}).name || 'the one they love'}` : 'A match nobody wanted',
      grudge: () => face ? `${(live(face.id) || {}).name || 'An old enemy'} has not forgotten` : 'An old grudge',
      syndicate: () => `${cap((/^(the [A-Z][\w ]+?) made to pay/.exec(plain(st.wants)) || [, 'the thieves'])[1])}`, exile: () => 'The way home', captive: () => 'Held against their will',
      ambition: () => 'A seat to win', disgrace: () => 'A name to clear', 'no heir': () => 'No heir', clash: () => 'Bad blood on the road', attempt: () => 'Someone wants them dead',
      standoff: () => 'Neither will give way', beast: () => 'The beast', theft: () => 'What was taken', insult: () => 'An insult answered',
      rivalry: () => 'Two rivals' })[st.kind] || (() => cap(st.kind)))();
    out.push({ id: 's' + (++n), family: 'Inquiry', title, giver: gid, giverName: G.full, town: G.place, reward: st.size === 'large' ? 260 : st.size === 'medium' ? 180 : 110, deadline: null,
      endings: rep.map(r => ({ ending: r.ending, effects: [] })), truth: plain(st.hidden || st.wants), fromStory: { kind: st.kind, mode: st.mode, setpiece: st.setpiece && st.setpiece.name },
      target, scenes: { giver: { beats } },
        inq: { about: guildTitle ? (st.kind === 'syndicate' ? `what ${guildTitle} did` : 'the quarrel between the halls') : st.kind === 'place'
        && site0 ? `what is happening at ${site0}` : m1 ? `${m1[1].split(' of ')[0]}'s death` : m2 ? `the lies about ${m2[1].split(' of ')[0]}` : st.kind === 'debt due' ? 'the debt' : plain(st.kind), leads, sites: Object.keys(sites).length ? sites : undefined, start: order[0] ? [order[0]] : Object.keys(leads).slice(0, 1), report: rep } });
  }
  return out;
};
