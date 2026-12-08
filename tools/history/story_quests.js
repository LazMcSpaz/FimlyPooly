// Story quests: turn the builder's top stories into quests the game can play today (the Inquiry engine:
// a giver, people to find who each tell you something and point you on, a confrontation, and what you report back).
// Set pieces that need a site (break-in, rescue...) are named in the giver's words and the climax line; the game
// can't stage them yet, so the climax is played as the confrontation with whoever stands in the way.
module.exports = function storyQuests(C, worldPath, seed) {
  const { live, npc, rank, isLeader, cap, by, used, TOWNS, fresh, watcher } = C;
  const out = [];
  let B = [];
  for (const mode of ['', '--invented', '--places']) {
    try { const r = JSON.parse(require('child_process').execSync(`node ${__dirname}/builder.js ${seed} 6 --world ${worldPath} ${mode} --ingame`, { maxBuffer: 1e8 }).toString()); B.push(...r.stories.map(s => ({ ...s, mode: mode || 'history' }))); } catch (e) { }
  }
  const slug = t => t.toLowerCase().replace(/[^a-z ]/g, '').trim().replace(/ +/g, '_').slice(0, 40);
  const plain = t => String(t || '').replace(/\s*\(invented\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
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
    const steps = st.route.map(b => b.id && b.beat !== 'asked' && b.beat !== 'choose' ? standIn(b) : b).filter(b => b && b.id && b.id !== G.id && live(b.id) && (TOWNS.has(live(b.id).place) || b.visiting) && !used.has(b.id) && b.beat !== 'asked' && b.beat !== 'choose');
    const face = steps.find(b => b.beat === 'face'), leadsIn = steps.filter(b => b.beat !== 'face' && (!face || b.id !== face.id)).filter((b, i, a) => a.findIndex(x => x.id === b.id) === i).slice(0, 3);
    if (leadsIn.length + (face ? 1 : 0) < 1 || st.endings.length < 2) continue;
    const gid = npc(G.id, rank(G).label, isLeader(G) ? 'hall' : 'a home'); if (!gid) continue; used.add(G.id);
    // what each person actually says, in their own voice
    const said = (b, p) => { const t = plain(b.what).replace(/^(\d{3}): (\w)/, (m, y, c) => `In ${y}, ${/^The [A-Z]/.test(plain(b.what).slice(5)) ? c.toLowerCase() : c}`);
      if (b.beat === 'learn') return (/few who know/.test(b.source || '') ? `(${p.name} lowers ${p.sex === 'F' ? 'her' : 'his'} voice.) Not many people know this. ` : /suspect/.test(b.source || '') ? `I could never prove it, but I've always believed it. ` : /heard/.test(b.source || '') ? `It's what people said at the time. ` : `I remember it. `) + t;
      if (b.beat === 'the truth') return `(${p.name} is quiet for a long time.) ${t}`;
      const ty = b.beat.replace('turn: ', '');
      return ({ 'the heir': `My ${(p.sex === 'F' ? 'mother or father' : 'father or mother')} is old. When the time comes, this will be mine to decide, and I don't see it the way they do.`,
        'rival at home': `I'll tell you what I know, and I won't pretend I'm sorry it's ${st.giver.name.split(' ')[0]} who's in trouble.`, 'a witness': `I know what really happened. I've kept quiet about it for a long time.`,
        'the one blamed': `They blamed me for it. I've carried that ever since. If you can clear my name, I'll tell you everything I know.`, 'an old kindness': `Don't forget that we owe them. ${t.split('. ')[0]}.`,
        'family on both sides': `My family married across that line. Whatever you do here, it falls on my house from both sides.`, 'a secret order': `(${p.name} hesitates.) There are people on both sides of this who answer to more than their own house. That's all I'll say.`,
        'someone else wants it': `That place is as much our business as theirs. Whatever you do there, do it knowing we're watching.` })[ty] || t; };
    const facedSays = (p) => ({ 'unsolved killing': `What was done, was done long ago. I won't have my family's name dragged through the market for it.`, secret: `You think you know something. Be careful what you repeat, and to whom.`, grudge: `They know why. Ask them what they did first.` })[st.kind] || `This is my business, and my people's. Say what you want from me.`;
    const leads = {}, order = []; let ci = 0;
    // someone in town who knows the local story starts the trail: the past of the place, or the oldest event behind this
    const w = watcher(G.place) || (face && watcher(live(face.id).place));
    const lore = st.kind === 'place' && st.setpiece && st.setpiece.site ? plain(st.setpiece.site).replace(/^[^:]+: /, '') : (st.history || [])[0];
    if (w && lore && !used.has(w.id)) { used.add(w.id); const i = ci++; leads[w.id] = { town: w.place || G.place, ask: `What do people say about this?`, tell: [`${fresh('lw' + w.id, ['Everyone here knows the story.', 'You hear it told in here often enough.', 'Ask anyone over forty.'])} ${plain(lore).replace(/^(\d{3}): /, 'In $1, ')}`], clue: 'c' + i }; order.push(w.id); }
    leadsIn.forEach(b => { const p = live(b.id), id = npc(p.id, rank(p).label, 'a home'); if (!id) return; used.add(p.id); const i = ci++;
      leads[id] = { town: p.place, ask: i === 0 ? `${st.giver.name} sent me. I'm trying to understand what happened.` : `I was told you could tell me more.`, tell: [said(b, p)], clue: 'c' + i, needs: i > 0 ? ['c' + (i - 1)] : undefined };
      order.push(id); });
    order.forEach((id, i) => { if (order[i + 1]) leads[id].points = [order[i + 1]]; });
    const lastClue = order.length ? 'c' + (order.length - 1) : null;
    if (face && face.visiting) { const vp = live(face.id); face.from = vp.place; vp.place = G.place; }
    if (face) { const p = live(face.id), id = npc(p.id, rank(p).label, isLeader(p) ? 'hall' : 'a home');
      if (id) { used.add(p.id); if (order.length) leads[order[order.length - 1]].points = [id];
        leads[id] = { town: p.place, needs: lastClue ? [lastClue] : undefined, ask: `${face.from ? `(${p.name} has come down from ${face.from} for a few days.) ` : ''}I know what this is about. ${cap(lower(plain(st.wants)).replace(/\.$/, ''))}.`, open: [by(p, { blunt: `So you've come to me. Say what you came to say.`, guarded: `(${p.name} doesn't ask you to sit.) I wondered when someone would come.`, warm: `I think I know why you're here. Come in.` })],
          gate: { stat: 'grace', dc: 14, promise: `"Nobody needs to be shamed by this, if we settle it here."`, fail: [`No. Go back and tell them that.`] },
          tell: [facedSays(p)], heart: st.obstacle.heart || [], clue: 'truth', culprit: true }; } }
    if (!Object.values(leads).some(l => l.clue === 'truth') && order.length) leads[order[order.length - 1]].clue = 'truth';
    const rep = st.endings.slice(0, 3).map((x, i) => ({ ending: slug(x.how), label: `"${cap(x.how)}."`, needs: i < st.endings.length - 1 ? ['truth'] : [] }));
    const beats = {
      open: `${G.full}. ${fresh('so' + G.id, [`Come in.`, `Sit down, if you've time to listen.`, `Close the door behind you.`])}`,
      trouble: `I need ${lower(plain(st.wants)).replace(/^to /, 'someone to help me ').replace(/\.$/, '')}.`,
      aside: [plain((st.history || []).slice(-2).join(' ')) || plain((st.pressures || [])[0] || ''), ...(st.ties || []).filter(t => / the giver/.test(t)).map(t => { const m = /^(the one (?:who did it|it was done to|in the way)) \(([^)]+)\) is the giver's (.+)$/.exec(t); if (m) return `${m[2]} is my ${m[3]}; ${({ 'the one who did it': 'it was them who did it', 'the one it was done to': 'it was done to them', 'the one in the way': 'and they stand in my way' })[m[1]]}.`; const m2 = /^(the one who did it|the one it was done to) is the giver/.exec(t); return m2 ? (m2[1] === 'the one who did it' ? `I won't pretend I had no part in it.` : `It was done to me.`) : ''; })].filter(Boolean).join(' '),
      ask: `${(st.giverSays || {}).torn ? (st.giverSays || {}).torn + ' ' : ''}Will you look into it for me? I'll pay {pay}.`,
      why: (st.giverSays || {}).outsider ? `Because ${lower((st.giverSays || {}).outsider).replace(/^i'm/, "I'm")}` : fresh('sw' + G.id, [`Because a stranger can ask questions that I can't.`, `Because the people who should do this won't.`, `Because nobody here owes you anything, and that helps.`]),
      where: order[0] ? `Start with ${leadsIn[0].who} in ${leads[order[0]].town}.` : `Go to ${face.who} in ${face.where}.`,
      accept: `Thank you. Come back when you know.`, refuse: `Then I'll find someone else.`, wait: `Well? What have you found?`, more_yes: `All right.`, more_no: `That's what it's worth to me.` };
    for (const [i, x] of st.endings.slice(0, 3).entries()) beats['done.' + slug(x.how)] = `${i === st.endings.length - 1 ? 'So that is how it ends.' : 'So it is done.'} ${cap(x.cost)}. ${fresh('dn' + G.id + i, [`I won't forget it.`, `Here is what I promised.`, `I'll have to live with that.`])}`;
    out.push({ id: 's' + (++n), family: 'Inquiry', title: cap(st.kind === 'place' ? (st.setpiece ? st.setpiece.name : 'A place') : st.kind), giver: gid, giverName: G.full, town: G.place, reward: st.size === 'large' ? 260 : st.size === 'medium' ? 180 : 110, deadline: null,
      endings: rep.map(r => ({ ending: r.ending, effects: [] })), truth: plain(st.hidden || st.wants), fromStory: { kind: st.kind, mode: st.mode, setpiece: st.setpiece && st.setpiece.name },
      scenes: { giver: { beats } }, inq: { about: plain(st.kind), leads, start: order[0] ? [order[0]] : Object.keys(leads).slice(0, 1), report: rep } });
  }
  return out;
};
