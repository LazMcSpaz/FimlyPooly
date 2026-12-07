// Quests from the history: read the people sim's end state and log, find the threads still open in the last
// year (a killing nobody answered for, a theft nobody solved, a name blackened by someone else's lie), and turn
// each into an Inquiry job for Gahturiyu Roads, cast with the real people involved.
// usage: node history_quests.js <seed> <world.json>   (rewrites world.json in place)
const fs = require('fs');
const SEED = process.argv[2], WF = process.argv[3];
const ST = JSON.parse(fs.readFileSync(`/home/claude/peoplesim/out/state_${SEED}.json`, 'utf8'));
const LOG = JSON.parse(fs.readFileSync(`/home/claude/peoplesim/out/log_${SEED}.json`, 'utf8'));
const W = JSON.parse(fs.readFileSync(WF, 'utf8'));
for (const t of W.places) t.detail.named = t.detail.named.filter(n => !/^sim-/.test(n.id)); W.rumours = W.rumours.filter(r => !/^h\d+$/.test(r.about || ''));
const NOW = ST.year, P = Object.fromEntries(ST.persons.map(p => [p.id, p]));
const live = id => P[id] && !P[id].died ? P[id] : null;
const TOWNS = new Set(W.places.map(p => p.name)), placeOf = n => W.places.find(p => p.name === n);
const inGame = id => live(id) && TOWNS.has(live(id).place);
const adult = p => p && (p.age || 0) >= ({ Roduro: 30 }[p.people] || 16);

// ---- words ----
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const num = n => n < 13 ? NUM[n] : n < 20 ? String(n) : n % 10 === 0 && n < 100 ? ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'][n / 10] : String(n);
const ago = y => { const d = NOW - y; return d <= 0 ? 'this year' : d === 1 ? 'last year' : `${num(d)} years ago`; };
const SEASON = ['', 'spring', 'summer', 'autumn', 'winter'];
const he = p => p.sex === 'F' ? 'she' : 'he', him = p => p.sex === 'F' ? 'her' : 'him', his = p => p.sex === 'F' ? 'her' : 'his';
const He = p => he(p)[0].toUpperCase() + he(p).slice(1), His = p => his(p)[0].toUpperCase() + his(p).slice(1);
const first = p => p.name;
const PEOPLE = { Tadoro: 'Ṭaḍoro' }, peo = p => PEOPLE[p.people] || p.people;
const roughAge = n => n < 18 ? 'a youngster' : n < 26 ? 'in their early twenties' : `about ${num(Math.round(n / 10) * 10)}`;
const facShort = f => (f || '').replace(/^the /, '');
const cap = s => s[0].toUpperCase() + s.slice(1);
// how one person is related to another, in words, from the second person's side ("her husband")
function rel(a, b) { // a's relation to b
  if (b.spouse === a.id) return a.sex === 'F' ? 'wife' : 'husband';
  if ((b.parents || []).includes(a.id)) return a.sex === 'F' ? 'mother' : 'father';
  if ((b.children || []).includes(a.id)) return a.sex === 'F' ? 'daughter' : 'son';
  if ((a.parents || []).some(x => (b.parents || []).includes(x))) return a.sex === 'F' ? 'sister' : 'brother';
  return null; }
// voice: three registers from the sim's temper, so the same beat reads differently from different people
const REG = { hard: 'blunt', sharp: 'blunt', soft: 'warm', wary: 'guarded' };
const reg = p => REG[p.temper] || 'warm';
const GAMETEMPER = { hard: 'stubborn', sharp: 'dry', soft: 'kind', wary: 'careful' };
const by = (p, o) => o[reg(p)] || o.warm;

// ---- cast: real people from the sim become named people in their towns ----
const added = new Map(), GREETS = new Set();
function npc(id, role, at) { const p = live(id); if (!p || !TOWNS.has(p.place)) return null; const nid = 'sim-' + id; if (added.has(nid)) return nid;
  const t = placeOf(p.place); const rel0 = [];
  const n = { id: nid, name: p.name, full: p.full, people: p.people, gender: p.sex === 'F' ? 'Female' : 'Male', age: p.age, role: role || 'townsman', place: p.place, at: at || 'a home', faction: p.faction, temper: GAMETEMPER[p.temper] || 'careful', honour: Math.round((p.vals.honour || 1) * 3), stance: 'speaks to outsiders when there is a reason to', ties: rel0, wants: null, knows: [], offers: ['talk'], sim: id };
  const gv = { blunt: [`${p.full}. What is it?`, `(${p.name} doesn't stop working.) If you've got business, say it.`, `You're standing in my doorway. I'm ${p.full}. What do you want?`],
    guarded: [`(${p.name} looks at you without smiling.) Yes?`, `(${p.name} keeps the door half shut.) Who are you looking for?`, `I'm ${p.full}. I don't think we've met.`],
    warm: [`Hello. I'm ${p.full}. Can I help you?`, `Oh, a visitor. Come in out of the road. I'm ${p.name}.`, `You're new here. I'm ${p.full}. What brings you?`] }[reg(p)];
  gv.push(...({ blunt: [`(${p.name} looks up from what ${he(p)}'s doing.) Well?`, `I'm ${p.name}. Make it quick; I've a lot to get through today.`], guarded: [`(${p.name} waits for you to speak first.)`, `${p.full}. Can I help you with something?`], warm: [`Good day to you. I'm ${p.name}. Sit, if you like.`, `(${p.name} smiles.) A new face. I'm ${p.full}.`] }[reg(p)]));
  const st = [...p.name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % gv.length; n.greet = [...gv.slice(st), ...gv.slice(0, st)].find(g => !GREETS.has(g.replace(p.full, '').replace(p.name, ''))) || gv[st]; GREETS.add(n.greet.replace(p.full, '').replace(p.name, ''));
  t.detail.named.push(n); added.set(nid, n); return nid; }
// a townsperson already in the game who would notice strangers: the innkeeper first
const watcher = town => { const t = placeOf(town); return t && (t.detail.named.find(n => /innkeeper/.test(n.role)) || t.detail.named.find(n => /trader|speaker/.test(n.role))); };

const heirOf = p => LOG.some(t => t.verb === 'heirNamed' && t.target === p.id);
const quests = []; let qn = 0;
const used = new Set();
const pubOf = id => LOG.filter(f => f.vis === 'public' && (f.actor === id || f.target === id));

// ======== a killing nobody answered for ========
function killThread(f) {
  const V = P[f.target], K = P[f.actor]; if (!V || !K || NOW - f.y > 30) return null;
  const hand = (f.helpers || []).map(live).find(h => h && h.id !== K.id && adult(h) && inGame(h.id));
  // who wants to know: anyone with a 'truth' goal about this death, else the closest living kin
  const kin = [V.spouse, ...(V.children || []), ...(V.parents || [])].map(live).filter(p => p && adult(p) && inGame(p.id) && p.id !== K.id && (!hand || p.id !== hand.id));
  const G = ST.persons.find(p => !p.died && inGame(p.id) && (p.goals || []).some(g => g.type === 'truth' && g.target === f.id)) || kin[0]; if (!G || !rel(V, G)) return null;
  if (!inGame(K.id) || used.has(K.id) || used.has(G.id)) return null;
  const threat = LOG.find(t => t.verb === 'hushThreat' && t.about === f.id && hand && t.target === hand.id && t.actor === K.id);
  const cause = f.cause != null ? LOG[f.cause] : null, causeP = cause && P[cause.target], causeRel = causeP && rel(causeP, K);
  const wit = watcher(f.place); if (!wit) return null;
  const tried = LOG.find(t => t.verb === 'attackFail' && t.target === V.id && t.y <= f.y && t.y >= f.y - 3);
  const pub = pubOf(V.id), elope = pub.find(t => t.verb === 'elope' && [t.actor, t.target].includes(G.id)), marry = pub.find(t => t.verb === 'marry' && [t.actor, t.target].includes(G.id));
  const led = pub.some(t => t.verb === 'seat' && t.actor === V.id), healed = pub.find(t => t.verb === 'healed' && t.actor === V.id);
  const childOfHand = hand && (hand.children || []).map(live).find(Boolean);
  const r = rel(V, G), vn = first(V), when = `${SEASON[f.s] || ''} ${ago(f.y)}`.trim(), whenY = `in the ${SEASON[f.s] || 'year'} of ${f.y}`;
  const gid = npc(G.id, { husband: 'a widow', wife: 'a widower' }[r] || 'a householder', 'a home'), kid = npc(K.id, 'a householder', 'a home'), hid = hand && npc(hand.id, 'an exile', 'a home');
  if (!gid || !kid) return null; used.add(K.id); used.add(G.id); if (hand) used.add(hand.id);
  const id = 'h' + (++qn), about = `${vn}'s death`, suspect = cause ? cause.tfac : null;
  // what the giver tells you: their own life with the dead, then the death, then the suspicion
  const life = [elope ? `${vn} and I ran off together in ${elope.y}. My family would not have it, because ${he(V)} was ${peo(V)} and one of ${V.faction}, so we did it without them.` : marry ? `${vn} and I were married in ${marry.y}.` : `${vn} was my ${r}.`,
    led ? `${He(V)} led ${V.faction}.` : null,
    healed ? `In the hungry season of ${healed.y} ${he(V)} sat up with the sick in ${healed.place} night after night, when most people kept their doors shut.` : null].filter(Boolean).join(' ');
  const death = `${cap(ago(f.y))}, in the ${SEASON[f.s] || 'same year'}, ${he(V)} was killed in secret in ${f.place}. No one was ever named for it, and the people there stopped talking about it very quickly.`;
  const swap = cause && /^to exchange for /.test((cause.why || [])[0] || '') ? cause.why[0].replace(/^to exchange for /, '') : null;
  const susp = suspect ? `I think ${suspect} were behind it. ${cause.y === f.y ? 'That same year' : `In ${cause.y}`} ${vn} took ${causeP ? causeP.full : 'one of theirs'} captive${swap ? `, to trade for ${swap}, one of ${his(V)} own people` : ''}. ${causeP ? ` ${first(causeP)} was let go again within the season.` : ''} I don't believe they forgave it.${tried && P[tried.actor] ? ` Earlier that year ${P[tried.actor].full}, one of ${tried.fac}, got into our house in ${tried.place} at night to kill ${him(V)}, and failed.` : ''}` : `I don't know who would want ${him(V)} dead.`;
  const giverScene = { beats: {
    open: by(G, { warm: `(${first(G)} is sitting by a cold hearth, and stands when you come in.) I'm sorry, I wasn't expecting anyone. I'm ${G.full}.`, blunt: `${G.full}. If you're selling something, I don't want it.`, guarded: `(${first(G)} keeps a hand on the door.) Yes? I'm ${G.full}. Who sent you?` }),
    trouble: by(G, { warm: `${vn} is dead, and I still don't know who killed ${him(V)}. ${death}`, blunt: `My ${r} was murdered and nobody has answered for it. ${death}`, guarded: `You're not from here, so you won't have heard. My ${r}, ${vn}, is dead. ${death}` }),
    aside: life,
    ask: `${susp} I can't go asking in ${f.place} myself; they know my face there and they close up. You they don't know. Find out who did it, and tell me. I'll pay ${'{pay}'}.`,
    why: by(G, { warm: `Because I've asked everyone I know, and they all give me the same kind look and change the subject. A stranger asking questions is just a stranger.`, blunt: `Because the people who could have asked chose not to. ${G.faction === V.faction ? '' : `${cap(G.faction)} never liked who I married.`}`, guarded: `Because you have no side in this. Everyone here has one.` }),
    where: `It happened in ${f.place}, ${his(V)} house there. Start with ${wit.full}, who keeps the inn. Strangers stay there, and ${wit.gender === 'Female' ? 'she' : 'he'} notices who comes and goes.`,
    accept: by(G, { warm: `Thank you. Truly. Whatever you find, come and tell me, even if it's nothing.`, blunt: `Good. Don't let them talk you round.`, guarded: `All right. Be careful who you ask. Someone has kept this quiet for ${num(NOW - f.y)} years.` }),
    refuse: `I understand. It's an old grief and it isn't yours.`,
    wait: `Have you learned anything about ${vn}?`,
    more_yes: `All right. I can find a little more.`, more_no: `That is all I have. I'm sorry.`,
    'done.the_whole_truth_told': `${first(K)}. ${K.full}. ${causeRel ? `It was about ${his(K)} ${causeRel}, then.` : ''} ${hand ? (hand.place === G.place ? `And ${first(hand)}. ${He(hand)} lives here in ${G.place}. I see ${him(hand)} in the street.` : `And ${hand.full}.`) : ''} Thank you. I'll decide what to do with it. You've done what I asked.`,
    'done.the_one_who_paid_named': `${first(K)} of the ${K.house} House. ${causeRel ? `Because ${vn} once took ${his(K)} ${causeRel}.` : ''} You say ${he(K)} paid someone and you won't tell me who. I don't like it, but I think I understand why. Here.`,
    'done.never_found': `Nothing. Well. Thank you for trying.` } };
  // the innkeeper where it happened: the death was hushed, but a stranger was noticed
  const leads = {};
  leads[wit.id] = { town: f.place, ask: `I'm asking about ${vn} of the ${V.house} ${/Line$/.test(V.house) ? '' : 'House'}. ${He(V)} was killed here ${ago(f.y)}.`.replace(' .', '.').replace('  ', ' '),
    tell: [hand ? `(${wit.name} looks at the door before answering.) We were asked not to talk about that. But I remember the week it happened. A ${peo(hand)} ${hand.sex === 'F' ? 'woman' : 'man'}, ${roughAge(hand.age - (NOW - f.y))}, took a room two nights before and was gone before light the morning ${vn} was found. ${He(hand)} paid in good coin, more than the room cost. In the morning I saw ${him(hand)} on the road to ${hand.place}. There can't be many ${peo(hand)} living there; someone in ${hand.place} will know ${him(hand)}.` : `(${wit.name} shakes ${wit.gender === 'Female' ? 'her' : 'his'} head.) We were asked not to talk about it, and I didn't see anything worth telling. People said ${suspect || 'someone from outside'}, and nobody asked further.`],
    clue: 'stranger', points: hand ? [hid] : [kid] };
  if (hand) leads[hid] = { town: hand.place, needs: ['stranger'], ask: `You stayed at the inn in ${f.place} the night ${vn} was killed.`,
    open: [by(hand, { blunt: `(${first(hand)} goes still.) I've stayed in a lot of inns. Get out of my house.`, guarded: `(${first(hand)} glances past you, to where ${childOfHand ? 'a child is playing' : 'the street is'}.) I don't know what you mean. I've never been to ${f.place}.`, warm: `(${first(hand)}'s face falls.) Please. Not here. Not where ${childOfHand ? 'my child' : 'anyone'} can hear.` })],
    gate: { stat: 'grace', dc: 14, promise: `"Tell me who sent you, and I'll keep your name out of it."`,
      fail: [`No. Whatever you think you know, you can't prove it, and I'm not giving you the rope.`] },
    tell: [`(${first(hand)} sits down.) I was thrown out of ${(LOG.find(t => t.verb === 'exiled' && (t.actor === hand.id || t.target === hand.id)) || { fac: 'my own people' }).fac}, and I had ${childOfHand ? 'a child to feed and ' : ''}nothing. ${K.full} found me. ${He(K)} said ${vn} had taken ${his(K)} ${causeRel || 'kin'} and that ${his(K)} own council had made one try and given up. ${He(K)} paid me, and I did it.`,
      threat ? `${ago(threat.y) === 'last year' ? 'Last year' : cap(ago(threat.y))} ${he(K)} came to this house and stood where you're standing, and reminded me that ${childOfHand ? `${first(childOfHand)} is ${num(childOfHand.age)} years old and walks to the well alone.` : 'I am alone here.'} That's why I said nothing. What will you do now?` : `I haven't slept well since. What will you do now?`],
    clue: 'truth', points: [kid] };
  leads[kid] = { town: K.place, ask: `I'm asking about ${vn} of the ${V.house}${/Line$/.test(V.house) ? '' : ' House'}, who was killed in ${f.place}.`,
    open: [by(K, { blunt: `Then you're asking the wrong man. ${causeP ? `${vn} seized my ${causeRel} ${first(causeP)} in ${cause.y} to trade like goods. I didn't weep when I heard ${he(V)} was dead, and I don't care who knows that.` : `I barely knew ${him(V)}.`}`, guarded: `A sad business, they tell me. I had nothing to do with ${f.place}.`, warm: `I heard. I'm sorry for the family. I don't see what it has to do with me.` })],
    culprit: true, needs: [],
    confront: [`(${first(K)} closes the door behind you.) ${first(hand || K)} talked, then. ${tried ? `Listen. When ${vn} took my ${causeRel || 'kin'}, our council voted to answer it, and they sent ${P[tried.actor] ? P[tried.actor].full : 'someone'}, and ${tried.r2 && tried.r2.text ? tried.r2.text : 'it failed'}. After that the council let it go.` : `Our council talked about it and let it go.`} ${(tried && tried.voice && tried.voice.conId && P[tried.voice.conId] && (K.parents || []).includes(tried.voice.conId)) ? `My own mother argued for peace in that council. She still doesn't know.` : ''} I didn't let it go.`,
      `Here is what I can offer you. Take this, go back to ${first(G)}, and say you found nothing. ${first(G)} grieves either way.`],
    bribe: Math.round(70 + (K.coin > 200 ? 60 : 20)), takeLine: `Good. Then we never spoke.`, refuseLine: by(K, { blunt: `Then tell ${him(G)}. Nothing ${he(G)} does will bring ${him(V)} back.`, guarded: `As you like. Be sure of your witness. ${hand ? `${first(hand)} has more to lose than I do.` : ''}`, warm: `Then do what you think is right. I already have.` }) };
  const report = [{ ending: 'the whole truth told', label: `"${K.full} paid for it.${hand ? ` ${hand.full} did it.` : ''}"`, needs: ['truth'], betray: !!hand },
    hand ? { ending: 'the one who paid named', label: `"${K.full} paid someone to do it. I won't say who ${he(K)} paid."`, needs: ['truth'] } : null,
    { ending: 'never found', label: `"I found nothing."`, needs: [] }].filter(Boolean);
  const tfx = { 'the whole truth told': [`standing with ${V.faction} rises`, `standing with ${K.faction} falls`], 'the one who paid named': [`standing with ${V.faction} rises`], 'buried for a price': [], 'never found': [] };
  return { id, family: 'Inquiry', title: `Find out who killed ${V.full}`, giver: gid, giverName: G.full, town: G.place, target: f.place, reward: 90, deadline: `winter ${NOW + 1}`, whenLate: `${first(G)} gave up asking`,
    endings: ['the whole truth told', 'the one who paid named', 'buried for a price', 'never found'].filter(e => hand || e !== 'the one who paid named').map(e => ({ ending: e, effects: tfx[e] })),
    truth: `${K.full} paid ${hand ? hand.full : 'someone'} to kill ${V.full}${causeP ? `, for the capture of ${his(K)} ${causeRel || 'kin'} ${causeP.full} in ${cause.y}` : ''}`,
    scenes: { giver: giverScene }, inq: { about, leads, start: [wit.id], report, promiseTo: hid || null }, heardFrom: [], ways: [{ kind: 'ask', text: `ask in ${f.place} who came and went` }], fromHistory: f.id }; }

// ======== a theft nobody solved ========
function theftThread(f) {
  const V = live(f.target), T = live(f.actor); if (!V || !T || !inGame(V.id) || !inGame(T.id) || NOW - f.y > 20 || used.has(V.id) || used.has(T.id) || V.place === T.place) return null;
  const wit = watcher(f.place); if (!wit) return null;
  const gid = npc(V.id, heirOf(V) ? 'heir to the leading seat' : 'a householder', 'a home'), tid = npc(T.id, 'a householder', 'a home');
  if (!gid || !tid) return null; used.add(V.id); used.add(T.id);
  const heir = LOG.find(t => t.verb === 'heirNamed' && t.target === V.id);
  const tries = LOG.filter(t => t.verb === 'theftFail' && t.actor === T.id && t.target === V.id && t.y < f.y && t.vis === 'public');
  const kidsT = new Set(T.children || []), wed = LOG.find(t => t.verb === 'marry' && t.y > f.y && [t.actor, t.target].some(x => kidsT.has(x)) && [t.actor, t.target].some(x => P[x] && P[x].house === V.house));
  const wedKid = wed && P[[wed.actor, wed.target].find(x => kidsT.has(x))], wedMine = wed && P[[wed.actor, wed.target].find(x => !kidsT.has(x))];
  const id = 'h' + (++qn), sum = 'a strongbox of coin', she = he(T), her = his(T);
  const susp = tries.length ? `I know who I think it was. ${T.full}, from ${T.place}, was caught trying to rob this house ${tries.length === 1 ? `in ${tries[0].y}` : `twice, in ${tries.map(t => t.y).join(' and ')}`}. The ${SEASON[f.s] || 'year'} of ${f.y} nobody caught anyone, and the box was gone.` : null;
  const giverScene = { beats: {
    open: by(V, { guarded: `${V.full}. You'll forgive me if I don't ask you in. I've had trouble with strangers before.`, blunt: `${V.full}. What do you want?`, warm: `Come in, come in. ${V.full}. You look like you've walked a long way.` }),
    trouble: by(V, { guarded: `Someone got into my house ${ago(f.y)} and took ${sum}. Nobody was ever made to answer for it.`, blunt: `I was robbed ${ago(f.y)}. ${cap(sum)}, out of my own house in ${f.place}, and no one has paid for it.`, warm: `It's a small thing next to some people's troubles, but it eats at me. ${cap(ago(f.y))} someone came into my house and took ${sum}.` }),
    aside: [heir ? `${heir.y < f.y ? `My ${rel(P[heir.actor], V) || 'kin'} had named me heir to the seat in ${heir.y}, so everyone knew there was money in this house.` : ''}` : null, susp].filter(Boolean).join(' ') || `I keep the place locked now. I didn't then.`,
    ask: (susp ? `But thinking it isn't proof, and ${wed ? `it's worse than that now. In ${wed.y} ${her} ${wedKid.sex === 'F' ? 'daughter' : 'son'}, ${wedKid.name}, married ${wedMine.name}, of my own house. If I accuse ${him(T)} without proof, I split my own family.` : `the watch won't act on a guess.`} Find out for certain whether it was ${him(T)}. ` : `Find out who it was. `) + `I'll pay you ${'{pay}'}, and you can keep half of anything you bring back.`,
    why: wed ? `Because if I go myself, it's a feud inside my own house by nightfall.` : `Because the watch wrote it down and forgot it the same day.`,
    where: `It was here, in ${f.place}, in the ${SEASON[f.s] || ''} of ${f.y}. Ask ${wit.full} at the inn whether ${tries.length ? first(T) : 'any stranger'} was in town that ${SEASON[f.s] || 'season'}; ${wit.gender === 'Female' ? 'she' : 'he'} keeps a book of everyone who sleeps there.`,
    accept: `Good. Thank you.`, refuse: `Fair enough.`, wait: `Any word about the theft?`, more_yes: `All right.`, more_no: `No, that's what I can pay.`,
    'done.paid_back': `(${first(V)} counts it twice.) So it was ${first(T)}. ${wed ? `I'll have to sit down with ${first(wedMine)} and decide what to do about it, quietly.` : ''} Thank you. Here's what I promised.`,
    'done.the_thief_named': `${T.full}. ${wed ? `Then I have a hard talk ahead of me with ${first(wedMine)}.` : 'Well, at least I know.'} Thank you.`,
    'done.never_found': `Nothing? All right. It was a long time ago.` } };
  const leads = {};
  leads[wit.id] = { town: f.place, ask: `I'm asking about the night ${first(V)} of the ${V.house} House was robbed, ${ago(f.y)}.`,
    tell: [`(${wit.name} fetches a ledger and turns the pages back to the ${SEASON[f.s] || ''} of ${f.y}.) Here. ${T.full}, from ${T.place}. ${cap(she)} took a room for four nights and left before dawn on the fifth, the morning the theft was found. ${tries.length ? `I remember thinking it was bold of ${him(T)} to come back at all, after being caught at that same house before.` : ''}`],
    clue: 'stranger', points: [tid] };
  leads[tid] = { town: T.place, needs: ['stranger'], ask: `You were in ${f.place} in ${f.y}, the night ${first(V)}'s house was robbed. The innkeeper has your name in a ledger.`,
    open: [by(T, { blunt: `So I stayed at an inn. That proves I can pay for a bed.`, guarded: `I go to a lot of markets. I couldn't tell you which year was which.`, warm: `Oh, dear. Is that what you've come all this way for?` })],
    gate: { stat: 'might', dc: 13, alt: { stat: 'grace', dc: 15 }, fail: [`An innkeeper's ledger. That's all you've got. Go home.`] },
    tell: [`(${first(T)} lets out a long breath.) All right. Yes. I took it. ${T.coin > 100 ? `Some of it is still here; I never needed all of it.` : `Most of it is long gone.`}${wed ? ` My ${wedKid.sex === 'F' ? 'daughter' : 'son'} married into that house afterwards. ${cap(he(wedKid))} doesn't know, and I'd like it to stay that way.` : ''} Take what's left back to ${first(V)}.`], clue: 'truth', culprit: true };
  const report = [{ ending: 'paid back', label: `"Here is what's left of it. It was ${T.full}."`, needs: ['truth'] }, { ending: 'the thief named', label: `"It was ${T.full}, of ${T.place}."`, needs: ['stranger'] }, { ending: 'never found', label: `"I found nothing."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Find who robbed ${V.full}`, giver: gid, giverName: V.full, town: V.place, target: T.place, reward: 40, deadline: `winter ${NOW + 1}`, whenLate: `${first(V)} let it go`,
    endings: [{ ending: 'paid back', effects: [] }, { ending: 'the thief named', effects: [`standing with ${T.faction} falls`] }, { ending: 'never found', effects: [] }],
    truth: `${T.full} robbed ${V.full} in ${f.y}`, scenes: { giver: giverScene }, inq: { about: 'the theft', leads, start: [wit.id], report }, heardFrom: [], ways: [{ kind: 'ask', text: `ask at the inn in ${f.place}` }], fromHistory: f.id }; }

// ======== a name blackened by someone else's lie ========
function blameThread(chain) { // chain: blameSpread facts by one framer, newest first
  const last = chain[0], X = live(last.actor), G = live(last.framed); if (!X || !G || !inGame(X.id) || !inGame(G.id) || used.has(X.id) || used.has(G.id)) return null;
  let root = last; const seen = new Set(); while (root.about != null && !seen.has(root.id)) { seen.add(root.id); const nx = LOG[root.about]; if (!nx || nx.verb !== 'blameSpread') { root = nx || root; break; } root = nx; }
  if (!root || root.verb === 'blameSpread') return null;
  const framedBefore = [...new Set(chain.slice(1).map(c => c.framed))].filter(id => id !== last.framed).map(id => P[id]).filter(Boolean).slice(0, 4);
  const threatened = LOG.filter(t => t.verb === 'hushThreat' && t.actor === X.id && chain.some(c => c.id === t.about)).map(t => ({ t, p: live(t.target) })).find(o => o.p && inGame(o.p.id) && o.p.id !== G.id && adult(o.p));
  if (!threatened) return null;
  const what = root.verb === 'drivenOut' ? `the driving out of ${root.count >= 1000 ? 'more than a thousand' : root.count >= 200 ? `some ${num(Math.round(root.count / 100) * 100)}` : 'the'} ${PEOPLE[root.people] || root.people || ''} from ${root.place} in ${root.y}`.replace('  ', ' ') : `what happened at ${root.place} in ${root.y}`;
  const gid = npc(G.id, G.offices.includes('council') ? 'a councillor' : 'a householder', 'a home'), xid = npc(X.id, X.offices.includes('leader') ? 'first of the council' : 'a householder', 'hall'), wid = npc(threatened.p.id, threatened.p.offices.includes('leader') ? 'first of the elders' : 'a householder', 'a home');
  if (!gid || !xid || !wid) return null; used.add(X.id); used.add(G.id); used.add(threatened.p.id);
  const R = threatened.p, id = 'h' + (++qn), deed = root.verb === 'drivenOut' ? 'the driving out' : 'it';
  const xs = X.offices.includes('leader') ? `${first(X)}, as head of ${X.faction},` : first(X);
  const mine = chain.filter(c => c.framed === G.id && c !== last), back = chain.filter(c => c.framed === R.id && c.y > threatened.t.y);
  const others = framedBefore.filter(p => p.id !== R.id && p.faction !== root.harmFaction), dead = others.filter(p => p.died), liveO = others.filter(p => !p.died);
  const list = [R.full, ...liveO.map(p => p.full)].join(', ') + (dead.length ? `, and ${num(dead.length)} who are dead now: ${dead.map(first).join(', ').replace(/, ([^,]*)$/, ' and $1')}` : '');
  const giverScene = { beats: {
    open: by(G, { warm: `${G.full}. Sit down, if you like. Not many people come to see me these days.`, blunt: `${G.full}. Say what you came for.`, guarded: `(${first(G)} looks you over before speaking.) ${G.full}. I don't know you.` }),
    trouble: `People are saying I was the one who talked ${X.full} into ${what}. ${xs} gave the order; everyone knows that. But now the story is that it was my idea, and I had nothing to do with it.`,
    aside: `${mine.length ? `This is the second time it has been said of me. The first was in ${mine[mine.length - 1].y}. ` : ''}And I'm not the only one. Over the years the same story has been told about ${list}. Every few years it moves to someone new.`,
    ask: `Somebody starts this and keeps it going. Find out who. I'll pay ${'{pay}'}.`,
    why: `Because if I ask, it looks like guilt.`,
    where: `I don't know where it starts. But ${R.full}, in ${R.place}, had the same thing said about ${him(R)}, and for a while it stopped. Ask ${him(R)} how.`,
    accept: `Thank you.`, refuse: `Then I'll go on hearing it.`, wait: `Have you found who's behind it?`, more_yes: `All right.`, more_no: `I can't pay more than that.`,
    'done.the_liar_named': `${X.full} ${him(X)}self. (${first(G)} is quiet for a while.) So nobody talked ${him(X)} into anything, and every one of us was just the next name to hand. Thank you.`,
    'done.never_found': `Then I'll have to live with it.` } };
  const leads = {};
  leads[wid] = { town: R.place, ask: `People used to say you talked ${first(X)} into ${deed}. For a while they stopped. How?`,
    open: [by(R, { blunt: `That's an old matter and I've no wish to dig in it.`, guarded: `I don't talk about that.`, warm: `I'd rather leave that where it is.` })],
    gate: { stat: 'grace', dc: 14, fail: [`No. I said I'd keep quiet, and I'm keeping to it.`] },
    tell: [`(${first(R)} lowers ${his(R)} voice.) In ${threatened.t.y} ${X.full} came to me and said to my face that if I kept telling people nobody had talked ${him(X)} into ${deed}, worse would be said about me. So I stopped, and the story moved on to someone else.${back.length ? ` In ${back[0].y} it came back to me anyway.` : ''}`, `It's ${him(X)}. Whenever people start asking who was really behind ${deed}, ${he(X)} gives them a new name.`], clue: 'truth', points: [xid] };
  leads[xid] = { town: X.place, needs: ['truth'], culprit: true, ask: `${R.full} says you threatened ${him(R)} into keeping quiet about ${deed}.`,
    open: [`(${first(X)} doesn't answer for a moment.)`],
    confront: [`Nobody talked me into it. I decided it myself, and I would decide it again. But people needed someone to hate for it, and it was better for ${X.faction} if that someone was outside our council. So I gave them names, one after another.`, `Take this, and tell ${first(G)} the story will stop. It will. You have my word.`],
    bribe: 120, takeLine: `Good. ${first(G)} will hear nothing more of it.`, refuseLine: `Then tell ${him(G)}, and see who believes you over me.` };
  const report = [{ ending: 'the liar named', label: `"It's ${X.full}. Nobody talked ${him(X)} into it. ${He(X)} has been passing the blame from one person to the next for years."`, needs: ['truth'] }, { ending: 'never found', label: `"I couldn't find out."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Find who is blackening ${G.full}'s name`, giver: gid, giverName: G.full, town: G.place, target: R.place, reward: 70, deadline: `winter ${NOW + 1}`, whenLate: `${first(G)} stopped fighting it`,
    endings: [{ ending: 'the liar named', effects: [`standing with ${X.faction} falls`, `standing with ${G.faction} rises`] }, { ending: 'buried for a price', effects: [] }, { ending: 'never found', effects: [] }],
    truth: `${X.full} decided ${what} alone, and has spread stories that others talked ${him(X)} into it: ${[...framedBefore, G].map(p => p.full).join(', ')}`, scenes: { giver: giverScene }, inq: { about: 'the story about ' + first(G), leads, start: [wid], report }, heardFrom: [], ways: [{ kind: 'ask', text: `ask ${R.full} in ${R.place}` }], fromHistory: last.id }; }

// ---- find the threads, newest first ----
for (const f of LOG.filter(f => f.verb === 'killHidden').reverse()) { const q = killThread(f); if (q) quests.push(q); }
for (const f of LOG.filter(f => f.verb === 'theft' && f.vis !== 'public').reverse()) { const q = theftThread(f); if (q) quests.push(q); }
{ const byFramer = {}; for (const f of LOG.filter(f => f.verb === 'blameSpread').reverse()) (byFramer[f.actor] = byFramer[f.actor] || []).push(f);
  for (const ch of Object.values(byFramer)) { const q = blameThread(ch); if (q) quests.push(q); } }
// rumours: the giver's town talks about it
for (const q of quests) { const t = placeOf(q.town), n = t.detail.named.find(n => /innkeeper/.test(n.role)); if (n && n.id !== q.giver) { q.heardFrom.push(`${n.full} at ${q.town}`); W.rumours.push({ about: q.id, who: n.full, where: q.town, says: `${q.giverName.split(' ')[0]} has been asking people to look into something for ${q.giverName.includes('Sun-born') ? 'them' : 'a while'}: ${q.title[0].toLowerCase() + q.title.slice(1)}` }); } }
const tidy = o => typeof o === 'string' ? o.replace(/ {2,}/g, ' ').replace(/ \./g, '.').replace(/ ,/g, ',').trim() : Array.isArray(o) ? o.map(tidy) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tidy(v)])) : o;
for (let i = 0; i < quests.length; i++) quests[i] = tidy(quests[i]);
W.quests = W.quests.filter(q => !/^h\d+$/.test(q.id || '')).concat(quests);
fs.writeFileSync(WF, JSON.stringify(W));
console.log(quests.length, 'history quests:', quests.map(q => `${q.id} ${q.title} (${q.giverName}, ${q.town})`).join(' | '), '| people added', added.size);
