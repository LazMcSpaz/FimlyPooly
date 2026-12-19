// Quests from the history: read the people sim's end state and log, find the threads still open in the last
// year (a killing nobody answered for, a theft nobody solved, a name blackened by someone else's lie), and turn
// each into an Inquiry job for Gahturiyu Roads, cast with the real people involved.
// usage: node history_quests.js <seed> <world.json>   (rewrites world.json in place)
const fs = require('fs');
const SEED = process.argv[2], WF = process.argv[3];
const ST = JSON.parse(fs.readFileSync(`${__dirname}/../peoplesim/out/state_${SEED}.json`, 'utf8'));
const LOG = JSON.parse(fs.readFileSync(`${__dirname}/../peoplesim/out/log_${SEED}.json`, 'utf8'));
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
const cap = s => s ? s[0].toUpperCase() + s.slice(1) : '';
// how one person is related to another, in words, from the second person's side ("her husband")
function rel(a, b) { /* a's relation to b */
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
function npc(id, role, at) { const p = live(id); if (!p || !TOWNS.has(p.place)) return miss(2); const nid = 'sim-' + id; if (added.has(nid)) return nid;
  const t = placeOf(p.place); const rel0 = [];
  const n = { id: nid, name: p.name, full: p.full, people: p.people, gender: p.sex === 'F' ? 'Female' : 'Male', age: p.age, role: role || 'townsman', place: p.place, at: at || 'a home', faction: p.faction, temper: GAMETEMPER[p.temper] || 'careful', honour: Math.round((p.vals.honour || 1) * 3), stance: 'speaks to outsiders when there is a reason to', ties: rel0, wants: null, knows: [], offers: ['talk'], sim: id };
  const gv = { blunt: [`${p.full}. What is it?`, `(${p.name} doesn't stop working.) If you've got business, say it.`, `You're standing in my doorway. I'm ${p.full}. What do you want?`],
    guarded: [`(${p.name} looks at you without smiling.) Yes?`, `(${p.name} keeps the door half shut.) Who are you looking for?`, `I'm ${p.full}. I don't think we've met.`],
    warm: [`Hello. I'm ${p.full}. Can I help you?`, `Oh, a visitor. Come in out of the road. I'm ${p.name}.`, `You're new here. I'm ${p.full}. What brings you?`] }[reg(p)];
  gv.push(...({ blunt: [`(${p.name} looks up from what ${he(p)}'s doing.) Well?`, `I'm ${p.name}. Make it quick; I've a lot to get through today.`], guarded: [`(${p.name} waits for you to speak first.)`, `${p.full}. Can I help you with something?`], warm: [`Good day to you. I'm ${p.name}. Sit, if you like.`, `(${p.name} smiles.) A new face. I'm ${p.full}.`] }[reg(p)]));
  const st = [...p.name].reduce((a, ch) => a + ch.charCodeAt(0), 0) % gv.length; n.greet = [...gv.slice(st), ...gv.slice(0, st)].find(g => !GREETS.has(g.replace(p.full, '').replace(p.name, ''))) || gv[st]; GREETS.add(n.greet.replace(p.full, '').replace(p.name, ''));
  t.detail.named.push(n); added.set(nid, n); return nid; }
// a townsperson already in the game who would notice strangers: the innkeeper first
const watcher = town => { const t = placeOf(town); return t && (t.detail.named.find(n => /innkeeper/.test(n.role)) || t.detail.named.find(n => /trader|speaker/.test(n.role)) || t.detail.named.find(n => !/^sim-/.test(n.id))); };
const keeps = n => /innkeeper/.test(n.role) ? 'who keeps the inn' : `the ${n.role.replace(/^(an?|the) /, '')}`;

const heirOf = p => LOG.some(t => t.verb === 'heirNamed' && t.target === p.id);
const quests = []; let qn = 0; const MISS = {}; const miss = (k) => { MISS[k] = (MISS[k] || 0) + 1; return null; };
const used = new Set();
const pubOf = id => LOG.filter(f => f.vis === 'public' && (f.actor === id || f.target === id));

// ======== case files: everything a quest says comes from a logged event ========
const kinOf = p => p ? [p.spouse, ...(p.parents || []), ...(p.children || [])].filter(Boolean) : [];
const LEADERS = new Set((ST.factions || []).filter(f => f.leader && f.leader.alive).map(f => f.leader.id));
const isLeader = p => (p.offices || []).includes('leader') || LEADERS.has(p.id), onCouncil = p => (p.offices || []).includes('council');
const heirFact = p => LOG.filter(t => t.verb === 'heirNamed' && t.target === p.id).pop();
const deeds = p => LOG.filter(t => t.vis === 'public' && t.actor === p.id && ['healed', 'beastSlain', 'beastChampion', 'founded', 'buildHall', 'risen', 'seat', 'helpGiven'].includes(t.verb));
// a person's standing in a few words: the label the game shows, and how they'd describe themselves
function rank(p) { if (isLeader(p)) return { label: `head of ${p.faction}`, self: `I lead ${p.faction}` };
  const lordOf = (ST.places || []).find(pl => pl.lord && pl.lord.id === p.id && pl.lord.alive); if (lordOf) return { label: `head of ${lordOf.name}`, self: `I hold ${lordOf.name} for ${p.faction}` };
  const h = heirFact(p); if (h && h.y > NOW - 12 && (!h.fac || h.fac === p.faction)) return { label: `heir to ${p.faction}`, self: `I'm heir to ${p.faction}` };
  if (onCouncil(p)) return { label: `on the council of ${p.faction}`, self: `I sit on the council of ${p.faction}` };
  if (p.epithet) return { label: p.epithet.replace(/^the /, ''), self: null };
  const hero = LOG.find(t => t.verb === 'risen' && t.actor === p.id); if (hero) return { label: 'a hero of ' + p.faction.replace(/^the /, ''), self: null };
  return { label: 'a householder', self: null }; }
// one public deed, in someone else's mouth ("she nursed the sick at Redpit in 438")
function deedLine(t, p) { const s = he(p);
  switch (t.verb) { case 'healed': return `${s} nursed the sick at ${t.place} in ${t.y}`; case 'beastSlain': return `${s} killed ${t.beast} at ${t.place} in ${t.y}`;
    case 'beastChampion': return `${s} went out against ${t.beast} at ${t.place} in ${t.y}`; case 'founded': return `${s} founded ${t.what || t.place} in ${t.y}`;
    case 'buildHall': return `${s} built ${t.what || 'a hall'} at ${t.place} in ${t.y}`; case 'risen': return `${s} ${t.why && t.why[0] ? t.why[0] : 'made a name'} in ${t.y}`;
    case 'seat': return `${s} took the leading seat of ${t.faction || p.faction} in ${t.y}`; default: return null; } }
// why the killer did it, read from the log's own words for the killing
function motiveOf(f, K, V) { const w = (f.why || [])[0] || '';
  let m = /^answering (\d+): (.+)$/.exec(w); if (m) return { kind: 'answer', fy: f.y, year: +m[1], what: m[2].replace(/ \(\d+ of 10\)$/, ''), cause: f.cause != null ? LOG[f.cause] : null };
  m = /^passed over for (.+)$/.exec(w); if (m) { const h = LOG.filter(t => t.verb === 'heirNamed' && t.target === V.id && t.y <= f.y).pop(); return { kind: 'passed', for: m[1], year: h && h.y, fac: h && h.fac }; }
  m = /^to silence a witness to the secret killing of (.+)$/.exec(w); if (m) return { kind: 'silence', what: m[1] };
  m = /^the killing of (.+?) among their own people/.exec(w); if (m) return { kind: 'kin', what: m[1] };
  if (/^a personal grudge/.test(w)) { const ks = new Set([K.id, ...kinOf(K)]); const g = LOG.filter(t => t.y <= f.y && t.actor === V.id && ks.has(t.target) && ['attackFail', 'killOpen', 'capture', 'theft', 'theftFail', 'exiled', 'cattleRaid', 'shamed', 'duel', 'matchRefused'].includes(t.verb)).pop();
    return { kind: 'grudge', ev: g }; }
  return { kind: 'none' }; }
const GRUDGE = { attackFail: 'tried to kill', killOpen: 'killed', capture: 'took captive', theft: 'robbed', theftFail: 'tried to rob', exiled: 'drove out', cattleRaid: 'raided the herds of', shamed: 'shamed', duel: 'beat in a duel', matchRefused: 'refused a match with' };
// the motive as the killer would say it, or as someone who knew them would
function motiveSay(mo, K, V, speaker) { const vn = first(V), self = speaker === K;
  switch (mo.kind) {
    case 'answer': { const fy = mo.fy, gap = fy - mo.year, whenM = gap <= 0 ? 'earlier that same year' : gap === 1 ? 'the year before' : `in ${mo.year}`; const c = mo.cause, part = !c ? null : c.actor === V.id ? `${vn} did that` : c.fac === V.faction ? `${vn}'s people did that` : null;
      return self ? `${cap(whenM)} there was ${mo.what}.${part ? ` ${part}, and nobody ever answered for it.` : ''} ${fresh('ms' + K.id, ['Somebody had to answer it.', 'I answered it myself.', 'So I settled it.'])}` : `${first(K)} had cause: ${mo.what}, ${whenM}${part ? `, and ${part.replace(/ did that$/, ' was behind it').replace("people was", "people were")}` : ''}.`; }
    case 'passed': return self ? `${mo.year ? `In ${mo.year} ` : ''}${mo.fac || 'the council'} named ${vn} heir instead of me. I had waited my whole life for that seat.` : `${first(K)} was passed over for ${vn}${mo.year ? ` when ${mo.fac || 'the council'} named an heir in ${mo.year}` : ''}.`;
    case 'silence': return self ? `${vn} knew something about me. About ${mo.what}. ${He(V)} would have talked sooner or later.` : null;
    case 'kin': return self ? `${vn} killed ${mo.what}. Our own people let it pass.` : `${first(K)} blamed ${vn} for the death of ${mo.what}.`;
    case 'grudge': return mo.ev ? (self ? `In ${mo.ev.y} ${vn} ${GRUDGE[mo.ev.verb]} ${mo.ev.target === K.id ? 'me' : `my ${rel(P[mo.ev.target], K) || 'kin'} ${first(P[mo.ev.target] || { name: 'kin' })}`}. I don't forgive things like that.` : `In ${mo.ev.y} ${vn} ${GRUDGE[mo.ev.verb]} ${mo.ev.target === K.id ? first(K) : `${first(K)}'s ${rel(P[mo.ev.target], K) || 'kin'}`}.`)
      : (self ? `That was between ${him(V)} and me. It's not your business why.` : null);
    default: return self ? `I had my reasons.` : null; } }
const tieOf = (a, b) => !a || !b ? null : rel(a, b) || (a.house && a.house === b.house ? `housemate` : null);
const tieMy = (a, b) => { const t = tieOf(a, b); return !t ? '' : t === 'housemate' ? `of my own house` : `my own ${t}`; };
const tieSay = (a, b) => { const t = tieOf(a, b); return !t ? '' : t === 'housemate' ? `of ${his(b)} own house` : `${his(b)} own ${t}`; };
// pick a line no one else in this world has said yet
const SAID = new Set(); function fresh(key, opts) { const st = [...key].reduce((a, c) => a + c.charCodeAt(0), 0) % opts.length; const o = [...opts.slice(st), ...opts.slice(0, st)].find(x => x && !SAID.has(x)) || opts[st]; SAID.add(o); return o; }

// ======== a killing nobody answered for ========
function killThread(f) {
  const V = P[f.target], K = P[f.actor]; if (!V || !K || NOW - f.y > 30) return miss(4);
  if (!live(K.id) || !inGame(K.id) || used.has(K.id)) return miss(6);
  const hand = (f.helpers || []).map(live).find(h => h && h.id !== K.id && adult(h) && inGame(h.id) && !used.has(h.id));
  // who wants to know: someone with a 'truth' goal about this death, else the closest living kin who never raised a hand against the dead
  const attacked = id => LOG.some(t => t.actor === id && t.target === V.id && ['attackFail', 'killHidden', 'killOpen', 'captureFail', 'capture'].includes(t.verb));
  const kin = kinOf(V).map(live).filter(p => p && adult(p) && inGame(p.id) && p.id !== K.id && (!hand || p.id !== hand.id) && !attacked(p.id) && !used.has(p.id));
  const G = ST.persons.find(p => !p.died && inGame(p.id) && (p.goals || []).some(g => g.type === 'truth' && g.target === f.id) && !attacked(p.id)) || kin[0]; if (!G || !rel(V, G)) return miss(5);
  const wit = watcher(f.place); if (!wit) return miss(7);
  const mo = motiveOf(f, K, V), r = rel(V, G), vn = first(V);
  const knew = LOG.find(t => t.verb === 'truthFound' && t.actor === G.id && t.about === f.id);
  const motivePublic0 = (mo.kind === 'answer' && f.cause != null && LOG[f.cause] && LOG[f.cause].vis === 'public') || (mo.kind === 'passed' && mo.year) || (mo.kind === 'grudge' && mo.ev && mo.ev.vis === 'public');
  if (!hand && !motivePublic0 && K.place === f.place) return miss(26); /* nothing anyone could honestly point to */
  const blamed = f.shown && f.shown !== f.actor ? P[f.shown] : null, blamedLive = blamed && live(blamed.id) && inGame(blamed.id) && !used.has(blamed.id) ? blamed : null;
  const after = blamed ? LOG.filter(t => t.y >= f.y && t.vis === 'public' && (kinOf(V).includes(t.actor) || t.actor === G.id) && (t.target === blamed.id || t.tfac === blamed.faction) && ['raid', 'attackFail', 'capture', 'cattleRaid', 'killOpen', 'shamed'].includes(t.verb))[0] : null;
  const threat = hand && LOG.find(t => t.verb === 'hushThreat' && t.about === f.id && t.target === hand.id && t.actor === K.id);
  const RG = rank(G), RK = rank(K), Gbig = isLeader(G) || /^heir/.test(RG.label);
  const gid = npc(G.id, RG.label === 'a householder' ? ({ husband: 'a widow', wife: 'a widower' }[r] || 'a householder') : RG.label, isLeader(G) ? 'hall' : 'a home'), kid = npc(K.id, RK.label, isLeader(K) ? 'hall' : 'a home');
  const hid = hand && npc(hand.id, rank(hand).label, 'a home'), bid = blamedLive && npc(blamedLive.id, rank(blamedLive).label, 'a home');
  if (!gid || !kid) return miss(8); for (const p of [K, G, hand, blamedLive]) if (p) used.add(p.id);
  const id = 'h' + (++qn), about = `${vn}'s death`, when = `${ago(f.y)}, in the ${SEASON[f.s] || 'same year'}`;
  const vLife = [heirFact(V) && heirFact(V).y <= f.y ? `${He(V)} had been named heir to ${heirFact(V).fac || V.faction} in ${heirFact(V).y}.` : isLeader(V) || deeds(V).some(t => t.verb === 'seat') ? `${He(V)} led ${V.faction}.` : null,
    ...deeds(V).filter(t => t.verb !== 'seat').map(t => deedLine(t, V)).filter(Boolean).slice(-2).map(x => cap(x) + '.')].filter(Boolean);
  const elope = LOG.find(t => t.verb === 'elope' && [t.actor, t.target].includes(G.id) && [t.actor, t.target].includes(V.id)), marry = LOG.find(t => t.verb === 'marry' && [t.actor, t.target].includes(G.id) && [t.actor, t.target].includes(V.id));
  const tie = elope ? `${vn} and I ran off together in ${elope.y}, against both our families.` : marry ? `${vn} and I were married in ${marry.y}.` : '';
  const publicSays = blamed ? `Everyone says ${blamed.full} did it${blamed.faction !== V.faction ? `, one of ${blamed.faction}` : ''}.${after ? ` ${after.actor === G.id ? 'I' : `My ${rel(P[after.actor], G) || 'kin'}`} ${({ raid: 'raided them', attackFail: `went after ${him(blamed)}`, capture: 'took one of theirs', cattleRaid: 'drove off their herds', killOpen: 'killed one of theirs', shamed: `shamed ${him(blamed)} in public` })[after.verb]} over it in ${after.y}.` : ''} I'm no longer sure it's true.` : `No one was ever named for it.`;
  const giverScene = { beats: {
    open: fresh('open' + G.id, Gbig ? [`${G.full}. ${RG.self}. Say what you've come about.`, `(${first(G)} sends the others out of the room.) ${G.full}. You may speak freely.`] : by(G, { warm: [`I'm ${G.full}. Come in, if you're coming.`, `${G.full}. You've caught me at a bad time, but come in.`], blunt: [`${G.full}. What is it?`, `${G.full}. If you're selling something, I don't want it.`], guarded: [`(${first(G)} keeps a hand on the door.) ${G.full}. Who sent you?`, `${G.full}. I don't know you.`] })),
    trouble: `My ${r}, ${vn}, was killed ${when}, at ${f.place}. ${knew ? `${publicSays.replace(/ I'm no longer sure it's true\.$/, '')} I know better. In ${knew.y} I found out who it was: ${K.full}.` : publicSays}`,
    aside: [tie, ...vLife].join(' ') || `${He(V)} was ${num(V.died - V.born)} when ${he(V)} died.`,
    ask: knew ? `Knowing isn't proof. Nobody will act on my word against ${first(K)}${isLeader(K) ? `, who leads ${K.faction}` : ''}. Find me proof: someone who will say it, or ${first(K)}'s own admission. I'll pay {pay}.` : `${Gbig ? `If I send my own people to ask questions, it will look like I'm looking for a war, and maybe I would be.` : fresh('ga' + G.id, [`I've asked, and people stop talking when they see me coming.`, `Everyone I ask has somewhere else to be.`, `I've tried asking. I'm too close to it.`])} I want to know who killed ${him(V)}, for certain. Find out and tell me. I'll pay {pay}.`,
    why: fresh('why' + G.id, [`Because you have no side in this.`, `Because nobody here owes you anything, and nobody here is afraid of you yet.`, `Because I can't do it without being seen to do it.`]),
    where: `Start in ${f.place}. ${wit.full}, ${keeps(wit)}, knows everyone who comes and goes there.`,
    accept: fresh('acc' + G.id, [`Thank you. Come back whatever you find.`, `Good. Be careful who you ask.`, `Then go. I'll be here.`]), refuse: `Then I'll keep waiting.`, wait: `Have you learned anything about ${vn}?`,
    more_yes: `All right. A little more.`, more_no: `That's what I can pay.`,
    'done.the_whole_truth_told': `${knew ? `So I was right.` : `${K.full}.`}${tieOf(K, G) ? ` ${first(K)}, ${tieMy(K, G)}.` : tieOf(K, V) ? ` ${first(K)} was ${tieSay(K, V)}.` : ''}${mo.kind === 'passed' ? ` Over the heirship.` : mo.kind === 'answer' ? ` Over ${mo.what}.` : ''}${hand ? ` And ${hand.full} did it for ${him(K)}.` : ''}${blamed ? ` Then ${first(blamed)} had nothing to do with it${after ? `, and we ${after.actor === G.id ? 'were wrong to go after them' : 'went after the wrong people'}` : ''}.` : ''} ${fresh('gd' + G.id, [`Thank you. I'll have to decide what to do about it.`, `I won't forget this.`, `Now at least I know where to look when I'm angry.`])}`,
    'done.the_one_who_paid_named': `${K.full} paid someone, and you won't tell me who. I don't like it. But it's ${first(K)} I want. Here.`,
    'done.never_found': fresh('gn' + G.id, [`Nothing. Well. Thank you for trying.`, `Then we're where we started.`, `I see. Here's something for your time anyway.`]) } };
  const leads = {};
  const motivePublic = (mo.kind === 'answer' && mo.cause && mo.cause.vis === 'public') || (mo.kind === 'passed' && mo.year) || (mo.kind === 'grudge' && mo.ev && mo.ev.vis === 'public');
  leads[wit.id] = { town: f.place, ask: `I'm asking about ${vn} of the ${V.house}${/Line$/.test(V.house) ? '' : ' House'}, who was killed here ${ago(f.y)}.`,
    tell: [hand ? `${blamed ? `People here say ${blamed.full} did it, but nobody saw ${him(blamed)} in ${f.place} that season. ` : ''}What I do remember is a ${peo(hand)} ${hand.sex === 'F' ? 'woman' : 'man'}, ${roughAge(hand.age - (NOW - f.y))}, who took a room that week and left the morning ${vn} was found. I saw ${him(hand)} on the road to ${hand.place}.`
      : motivePublic ? `${blamed ? `People here say ${blamed.full}, but I never believed it. ` : ''}${fresh('wo' + wit.id + K.id, ['If you want to know who had a reason:', 'I can tell you who had cause.', 'Nobody saw it done. But think about who had a reason.'])} ${motiveSay(mo, K, V, wit) || `look at ${K.full}`} ${K.place !== f.place ? `${He(K)} lives in ${K.place}` : `${He(K)} lives here`}${K.place !== f.place ? `, and ${he(K)} was in ${f.place} that ${SEASON[f.s] || 'season'}` : ''}.`
      : `${blamed ? `People here say ${blamed.full}, but I never believed it. ` : ''}I'll tell you who I'd ask: ${K.full}, from ${K.place}. ${He(K)} was here in ${f.place} that ${SEASON[f.s] || 'season'}, and nobody ever asked ${him(K)} why.`],
    clue: 'lead', points: hand ? [hid] : [kid] };
  if (hand) leads[hid] = { town: hand.place, needs: ['lead'], ask: `You were in ${f.place} the week ${vn} was killed.`,
    open: [by(hand, { blunt: `I've been in a lot of places. Get out.`, guarded: `I don't know what you mean.`, warm: `Please. Not here.` })],
    gate: { stat: 'grace', dc: 14, promise: `"Tell me who sent you, and I'll keep your name out of it."`, fail: [`No. Come back when you know something, or don't come back.`] },
    tell: [`(${first(hand)} sits down.) ${K.full} paid me. ${motiveSay(mo, K, V, hand) || ''} I needed the coin.`, threat ? `${cap(ago(threat.y))} ${he(K)} came here and reminded me what happens to people who talk. That's why I never did.` : `I've wished every day since that I'd said no.`],
    clue: 'truth', points: [kid] };
  leads[kid] = { town: K.place, needs: hand ? [] : ['lead'], culprit: true, ask: `I'm asking about ${vn}'s death at ${f.place}.`,
    open: [Gbig || isLeader(K) ? `(${first(K)} doesn't send for the guard, which surprises you.) ${RK.self ? RK.self + '. ' : ''}You're a long way from home to be asking questions like that.` : by(K, { blunt: `Then you're wasting my time.`, guarded: `I had nothing to do with ${f.place}.`, warm: `I heard about that. A sad thing. Why come to me?` })],
    ...(hand ? {} : { gate: { stat: 'grace', dc: 15, alt: { stat: 'might', dc: 15 }, fail: [fresh('kf' + K.id, [`You have a guess and nothing else. Leave.`, `Come back with more than talk.`, `I think we're done here.`])] },
      tell: [`${fresh('kc' + K.id, [`(${first(K)} is quiet for a while.) Yes. It was me.`, `(${first(K)} looks away.) All right. I did it.`, `You won't stop, will you. Yes, it was me.`, `(${first(K)} sits down heavily.) It was me.`])} ${motiveSay(mo, K, V, K)}`], clue: 'truth' }),
    confront: [hand ? `So someone talked. ${motiveSay(mo, K, V, K)}` : fresh('kcf' + K.id, [`You know, then.`, `Now you know. What will you do with it?`]), `I can make it worth your while to tell ${first(G)} you found nothing.`],
    bribe: Math.round((Gbig ? 150 : 80) * 1.3), takeLine: `Then we never spoke.`, refuseLine: fresh('kr' + K.id, [`Then do what you like. I know what I did and why.`, `Tell ${him(G)}, then.`, `As you wish.`]) };
  const kw = !hand && ST.persons.find(p => !p.died && adult(p) && inGame(p.id) && (p.knows || []).includes(f.id) && ![K.id, G.id, V.id].includes(p.id) && !used.has(p.id) && f.truthKnowers > 1);
  if (kw) { const kwid = npc(kw.id, rank(kw).label, 'a home'); if (kwid) { used.add(kw.id); leads[wit.id].points.push(kwid); leads[kwid] = { town: kw.place, needs: ['lead'], ask: `Do you know anything about how ${vn} died?`, open: [by(kw, { blunt: `Why would I?`, guarded: `Who told you to ask me?`, warm: `(${first(kw)} looks away.) I've been waiting years for someone to ask.` })], gate: { stat: 'grace', dc: 13, fail: [`Not today.`] }, tell: [`It was ${K.full}${tieOf(K, kw) ? `, ${tieSay(K, kw)}` : ''}. I've known since it happened. I never said so, because nobody asked and I was afraid of what would happen if I did.`], clue: 'truth' }; } }
  if (blamedLive) leads[bid] = { town: blamedLive.place, ask: `People say you killed ${vn} at ${f.place}.`, open: [`I've heard it said for ${NOW - f.y === 1 ? 'a year' : num(NOW - f.y) + ' years'}. I didn't do it.${after ? ` ${after.verb === 'raid' ? 'My people were raided over it.' : `${first(G)}'s people came after us over it.`}` : ''} If you find who did, tell people. Loudly.`] };
  const report = [{ ending: 'the whole truth told', label: hand ? `"${K.full} paid ${hand.full} to do it."` : `"It was ${K.full}. ${He(K)} told me so ${him(K)}self."`, needs: ['truth'], betray: !!hand },
    hand ? { ending: 'the one who paid named', label: `"${K.full} paid someone to do it. I won't say who."`, needs: ['truth'] } : null,
    { ending: 'never found', label: `"I couldn't find out."`, needs: [] }].filter(Boolean);
  const tfx = { 'the whole truth told': [`standing with ${V.faction} rises`, `standing with ${K.faction} falls`].concat(blamed ? [`${blamed.full}'s name is cleared`] : []), 'the one who paid named': [`standing with ${V.faction} rises`], 'buried for a price': [], 'never found': [] };
  return { id, family: 'Inquiry', title: `Find out who killed ${V.full}`, giver: gid, giverName: G.full, town: G.place, target: f.place, reward: Gbig ? 150 : 80, deadline: `winter ${NOW + 1}`, whenLate: `${first(G)} gave up asking`,
    endings: Object.keys(tfx).filter(e => hand || e !== 'the one who paid named').map(e => ({ ending: e, effects: tfx[e] })),
    truth: `${hand ? `${K.full} paid ${hand.full} to kill ${V.full}` : `${K.full} killed ${V.full}`} (log: ${(f.why || [])[0] || 'no reason recorded'})${blamed ? `; publicly blamed on ${blamed.full}` : ''}`,
    scenes: { giver: giverScene }, inq: { about, leads, start: [wit.id].concat(bid ? [bid] : []), report, promiseTo: hid || null }, heardFrom: [], ways: [{ kind: 'ask', text: `ask in ${f.place}` }], fromHistory: f.id }; }


// ======== a theft nobody solved ========
function theftThread(f) {
  const V = live(f.target), T = live(f.actor); if (!V || !T || !inGame(V.id) || !inGame(T.id) || NOW - f.y > 20 || used.has(V.id) || used.has(T.id) || V.place === T.place) return miss(9);
  const wit = watcher(f.place); if (!wit) return miss(10);
  const gid = npc(V.id, heirOf(V) ? 'heir to the leading seat' : 'a householder', 'a home'), tid = npc(T.id, 'a householder', 'a home');
  if (!gid || !tid) return miss(11); used.add(V.id); used.add(T.id);
  const heir = LOG.find(t => t.verb === 'heirNamed' && t.target === V.id);
  const tries = LOG.filter(t => t.verb === 'theftFail' && t.actor === T.id && t.target === V.id && t.y < f.y && t.vis === 'public');
  const kidsT = new Set(T.children || []), wed = LOG.find(t => t.verb === 'marry' && t.y > f.y && [t.actor, t.target].some(x => kidsT.has(x)) && [t.actor, t.target].some(x => P[x] && P[x].house === V.house));
  const wedKid = wed && P[[wed.actor, wed.target].find(x => kidsT.has(x))], wedMine = wed && P[[wed.actor, wed.target].find(x => !kidsT.has(x))];
  const id = 'h' + (++qn), sum = 'a strongbox of coin', she = he(T), her = his(T);
  const susp = tries.length ? `I know who I think it was. ${T.full}, from ${T.place}, was caught trying to rob this house ${tries.length === 1 ? `in ${tries[0].y}` : `twice, in ${tries.map(t => t.y).join(' and ')}`}. The ${SEASON[f.s] || 'year'} of ${f.y} nobody caught anyone, and the box was gone.` : null;
  const giverScene = { beats: {
    open: by(V, { guarded: `${V.full}. You'll forgive me if I don't ask you in. I've had trouble with strangers before.`, blunt: `${V.full}. What do you want?`, warm: `Come in, come in. ${V.full}. You look like you've walked a long way.` }),
    trouble: by(V, { guarded: `Someone got into my house ${ago(f.y)} and took ${sum}. Nobody was ever made to answer for it.`, blunt: `I was robbed ${ago(f.y)}. ${cap(sum)}, out of my own house in ${f.place}, and no one has paid for it.`, warm: `It's a small thing next to some people's troubles, but it eats at me. ${cap(ago(f.y))} someone came into my house and took ${sum}.` }),
    aside: [heir ? `${heir.y < f.y ? `My ${rel(P[heir.actor], V) || 'kin'} had named me heir to the seat in ${heir.y}, so everyone knew there was money in this house.` : ''}` : null, susp, LOG.some(t => t.verb === 'theft' && t.target === V.id && t.y > f.y) ? `And I was robbed again in ${LOG.find(t => t.verb === 'theft' && t.target === V.id && t.y > f.y).y}. I never learned who did that one either.` : null].filter(Boolean).join(' ') || `I keep the place locked now. I didn't then.`,
    ask: (susp ? `But thinking it isn't proof, and ${wed ? `it's worse than that now. In ${wed.y} ${her} ${wedKid.sex === 'F' ? 'daughter' : 'son'}, ${wedKid.name}, married ${wedMine.name}, of my own house. If I accuse ${him(T)} without proof, I split my own family.` : `the watch won't act on a guess.`} Find out for certain whether it was ${him(T)}. ` : `Find out who it was. `) + `I'll pay you ${'{pay}'}, and you can keep half of anything you bring back.`,
    why: wed ? `Because if I go myself, it's a feud inside my own house by nightfall.` : `Because the watch wrote it down and forgot it the same day.`,
    where: `It was here, in ${f.place}, in the ${SEASON[f.s] || ''} of ${f.y}. Ask ${wit.full}, ${keeps(wit)}, whether ${tries.length ? first(T) : 'any stranger'} was in town that ${SEASON[f.s] || 'season'}; ${/innkeeper/.test(wit.role) ? `${wit.gender === 'Female' ? 'she' : 'he'} keeps a book of everyone who sleeps there` : `${wit.gender === 'Female' ? 'she' : 'he'} sees everyone who comes and goes`}.`,
    accept: `Good. Thank you.`, refuse: `Fair enough.`, wait: `Any word about the theft?`, more_yes: `All right.`, more_no: `No, that's what I can pay.`,
    'done.paid_back': `(${first(V)} counts it twice.) So it was ${first(T)}. ${wed ? `I'll have to sit down with ${first(wedMine)} and decide what to do about it, quietly.` : ''} Thank you. Here's what I promised.`,
    'done.the_thief_named': `${T.full}. ${wed ? `Then I have a hard talk ahead of me with ${first(wedMine)}.` : 'Well, at least I know.'} Thank you.`,
    'done.never_found': `Nothing? All right. It was a long time ago.` } };
  const leads = {};
  leads[wit.id] = { town: f.place, ask: `I'm asking about the night ${first(V)} of the ${V.house} House was robbed, ${ago(f.y)}.`,
    tell: [`${/innkeeper/.test(wit.role) ? `(${wit.name} fetches a ledger and turns the pages back to the ${SEASON[f.s] || ''} of ${f.y}.) Here.` : `(${wit.name} thinks back to the ${SEASON[f.s] || ''} of ${f.y}.) I remember who it would have been.`} ${T.full}, from ${T.place}. ${cap(she)} ${/innkeeper/.test(wit.role) ? 'took a room for four nights and left' : 'was in town for four days and left'} before dawn on the fifth, the morning the theft was found. ${tries.length ? `I remember thinking it was bold of ${him(T)} to come back at all, after being caught at that same house before.` : ''}`],
    clue: 'stranger', points: [tid] };
  leads[tid] = { town: T.place, needs: ['stranger'], ask: `You were in ${f.place} in ${f.y}, the night ${first(V)}'s house was robbed. ${/innkeeper/.test(wit.role) ? 'The innkeeper has your name in a ledger.' : `${wit.full} remembers you.`}`,
    open: [by(T, { blunt: `So I stayed at an inn. That proves I can pay for a bed.`, guarded: `I go to a lot of markets. I couldn't tell you which year was which.`, warm: `Oh, dear. Is that what you've come all this way for?` })],
    gate: { stat: 'might', dc: 13, alt: { stat: 'grace', dc: 15 }, fail: [`An innkeeper's ledger. That's all you've got. Go home.`] },
    tell: [`(${first(T)} lets out a long breath.) All right. Yes. I took it. ${T.coin > 100 ? `Some of it is still here; I never needed all of it.` : `Most of it is long gone.`}${wed ? ` My ${wedKid.sex === 'F' ? 'daughter' : 'son'} married into that house afterwards. ${cap(he(wedKid))} doesn't know, and I'd like it to stay that way.` : ''} Take what's left back to ${first(V)}.`], clue: 'truth', culprit: true };
  const report = [{ ending: 'paid back', label: `"Here is what's left of it. It was ${T.full}."`, needs: ['truth'] }, { ending: 'the thief named', label: `"It was ${T.full}, of ${T.place}."`, needs: ['stranger'] }, { ending: 'never found', label: `"I found nothing."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Find who robbed ${V.full}`, giver: gid, giverName: V.full, town: V.place, target: T.place, reward: 40, deadline: `winter ${NOW + 1}`, whenLate: `${first(V)} let it go`,
    endings: [{ ending: 'paid back', effects: [] }, { ending: 'the thief named', effects: [`standing with ${T.faction} falls`] }, { ending: 'never found', effects: [] }],
    truth: `${T.full} robbed ${V.full} in ${f.y}`, scenes: { giver: giverScene }, inq: { about: 'the theft', leads, start: [wit.id], report }, heardFrom: [], ways: [{ kind: 'ask', text: `ask at the inn in ${f.place}` }], fromHistory: f.id }; }

// ======== a name blackened by someone else's lie ========
function blameThread(chain) { /* chain: blameSpread facts by one framer, newest first */
  const last = chain[0], X = live(last.actor), G = live(last.framed); if (!X || !G || !inGame(X.id) || !inGame(G.id) || used.has(X.id) || used.has(G.id)) return miss(12);
  let root = last; const seen = new Set(); while (root.about != null && !seen.has(root.id)) { seen.add(root.id); const nx = LOG[root.about]; if (!nx || nx.verb !== 'blameSpread') { root = nx || root; break; } root = nx; }
  if (!root || root.verb === 'blameSpread') return miss(13);
  const framedBefore = [...new Set(chain.slice(1).map(c => c.framed))].filter(id => id !== last.framed).map(id => P[id]).filter(Boolean).slice(0, 4);
  const threatened = LOG.filter(t => t.verb === 'hushThreat' && t.actor === X.id && chain.some(c => c.id === t.about)).map(t => ({ t, p: live(t.target) })).find(o => o.p && inGame(o.p.id) && o.p.id !== G.id && adult(o.p));
  if (!threatened) return miss(14);
  const what = root.verb === 'drivenOut' ? `the driving out of ${root.count >= 1000 ? 'more than a thousand' : root.count >= 200 ? `some ${num(Math.round(root.count / 100) * 100)}` : 'the'} ${PEOPLE[root.people] || root.people || ''} from ${root.place} in ${root.y}`.replace('  ', ' ') : (() => { const t = P[root.target]; const tn = t ? t.full : 'someone'; return ({ attackFail: `the attempt on the life of ${tn} at ${root.place} in ${root.y}`, killHidden: `the killing of ${tn} at ${root.place} in ${root.y}`, killOpen: `the killing of ${tn} at ${root.place} in ${root.y}`, theft: `the robbing of ${tn} at ${root.place} in ${root.y}`, capture: `the capture of ${tn} at ${root.place} in ${root.y}`, placeTaken: `the taking of ${root.place} in ${root.y}`, raid: `the raid on ${root.place} in ${root.y}` })[root.verb] || null; })();
  if (!what) return miss(27);
  const gid = npc(G.id, rank(G).label, 'a home'), xid = npc(X.id, rank(X).label, isLeader(X) ? 'hall' : 'a home'), wid = npc(threatened.p.id, rank(threatened.p).label, 'a home');
  if (!gid || !xid || !wid) return miss(15); used.add(X.id); used.add(G.id); used.add(threatened.p.id);
  const R = threatened.p, id = 'h' + (++qn);
  if (root.actor !== X.id) return miss(28); /* the framer is covering for someone else: not handled yet */
  const urged = root.vis === 'public'; /* everyone knows X gave the order, so the lie is about who put X up to it */
  const deed = root.verb === 'drivenOut' ? 'the driving out' : ({ attackFail: 'the attempt', killHidden: 'the killing', killOpen: 'the killing', theft: 'the robbery', capture: 'the capture', placeTaken: 'the taking of ' + root.place, raid: 'the raid' })[root.verb] || 'it';
  const rumour = urged ? `I was the one who talked ${X.full} into ${what}` : `I was behind ${what}`;
  const xs = isLeader(X) ? `${first(X)}, as head of ${X.faction},` : first(X);
  const mine = chain.filter(c => c.framed === G.id && c !== last), back = chain.filter(c => c.framed === R.id && c.y > threatened.t.y);
  const others = framedBefore.filter(p => p.id !== R.id && p.faction !== root.harmFaction && p.people !== root.people), dead = others.filter(p => p.died), liveO = others.filter(p => !p.died);
  const list = [R.full, ...liveO.map(p => p.full)].join(', ') + (dead.length ? `, and ${num(dead.length)} who ${dead.length === 1 ? 'is' : 'are'} dead now: ${dead.map(first).join(', ').replace(/, ([^,]*)$/, ' and $1')}` : '');
  const rw = root.why && root.why[0] ? root.why[0].replace(/^answering \d+: /, '').replace(/ \(\d+ of 10\)$/, '') : null;
  const giverScene = { beats: {
    open: fresh('bo' + G.id, by(G, { warm: [`${G.full}. Sit down, if you like.`, `Come in. I'm ${G.full}.`], blunt: [`${G.full}. Say what you came for.`, `${G.full}. Well?`], guarded: [`(${first(G)} looks you over before speaking.) ${G.full}. I don't know you.`, `${G.full}. Who are you?`] })),
    trouble: `People are saying ${rumour}. ${urged ? `${root.verb === 'drivenOut' || root.verb === 'placeTaken' || root.verb === 'raid' ? `${xs} gave the order` : `${first(X)} did it with ${his(X)} own hands`}; everyone knows that. But now the story is that it was my idea.` : ''} It isn't true. I had nothing to do with it.`,
    aside: `${mine.length ? `This is the second time it has been said of me. The first was in ${mine[mine.length - 1].y}. ` : ''}I'm not the only one, either. Over the years the same story has been told about ${list}. Every few years it moves to someone new.`,
    ask: `Somebody starts this and keeps it going. Find out who. I'll pay {pay}.`,
    why: `Because if I go asking, it looks like guilt.`,
    where: `${R.full}, in ${R.place}, had the same thing said about ${him(R)}, and for a while it stopped. Ask ${him(R)} how.`,
    accept: `Thank you.`, refuse: `Then I'll go on hearing it.`, wait: `Have you found who's behind it?`, more_yes: `All right.`, more_no: `I can't pay more than that.`,
    'done.the_liar_named': `${X.full}. ${urged ? `So nobody talked ${him(X)} into anything,` : `So it was ${him(X)} all along,`} and every one of us was just the next name to hand. Thank you.`,
    'done.never_found': `Then I'll have to live with it.` } };
  const leads = {};
  leads[wid] = { town: R.place, ask: urged ? `People used to say you talked ${first(X)} into ${deed}. For a while they stopped. How?` : `People used to say you were behind ${deed} at ${root.place}. For a while they stopped. How?`,
    open: [by(R, { blunt: `That's an old matter and I've no wish to dig in it.`, guarded: `I don't talk about that.`, warm: `I'd rather leave that where it is.` })],
    gate: { stat: 'grace', dc: 14, fail: [`No. I said I'd keep quiet, and I'm keeping to it.`] },
    tell: [`In ${threatened.t.y} ${X.full} came to me and told me to stop ${urged ? `saying nobody had talked ${him(X)} into ${deed}` : `asking who was really behind ${deed}`}, or worse would be said about me. So I stopped, and the story moved on to someone else.${back.length ? ` In ${back[0].y} it came back to me anyway.` : ''}`, `${urged ? `It's ${him(X)}. Whenever people start asking who was behind ${deed}, ${he(X)} gives them a new name.` : `I think ${he(X)} did it ${him(X)}self, and ${he(X)}'s been handing out other people's names ever since.`}`], clue: 'truth', points: [xid] };
  leads[xid] = { town: X.place, needs: ['truth'], culprit: true, ask: `${R.full} says you threatened ${him(R)} into keeping quiet about ${deed}.`,
    open: [fresh('xo' + X.id, [`(${first(X)} doesn't answer for a moment.)`, `${R.full} says a great many things.`, `Sit down. Shut the door first.`])],
    confront: urged ? [`Nobody talked me into it. I decided it myself, and I would decide it again. But people needed someone to hate for it, and it was better for ${X.faction} if that someone was outside our council. So I gave them names, one after another.`.replace(`it was better for ${X.faction} if that someone was outside our council`, isLeader(X) ? `it was better for ${X.faction} if that someone was outside our council` : `it was better for me if they hated whoever was supposed to have put me up to it`), `Take this, and tell ${first(G)} the story will stop. It will.`]
      : [`Yes. It was me, at ${root.place}, in ${root.y}.${rw ? ` It was over ${rw}.` : ''} When people started asking, I gave them other names. It kept me alive.`, `Take this, and tell ${first(G)} the story will stop. It will.`],
    bribe: 90, takeLine: `Good. ${first(G)} will hear nothing more of it.`, refuseLine: `Then tell ${him(G)}, and see who believes you over me.` };
  const report = [{ ending: 'the liar named', label: `"It's ${X.full}. ${urged ? `Nobody talked ${him(X)} into it.` : `${He(X)} did it ${him(X)}self.`} ${He(X)} has been passing the blame from one person to the next for years."`, needs: ['truth'] }, { ending: 'never found', label: `"I couldn't find out."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Find who is blackening ${G.full}'s name`, giver: gid, giverName: G.full, town: G.place, target: R.place, reward: 70, deadline: `winter ${NOW + 1}`, whenLate: `${first(G)} stopped fighting it`,
    endings: [{ ending: 'the liar named', effects: [`standing with ${X.faction} falls`, `standing with ${G.faction} rises`] }, { ending: 'buried for a price', effects: [] }, { ending: 'never found', effects: [] }],
    truth: `${X.full} ${urged ? 'decided' : 'did'} ${what}${urged ? ' alone' : ''}, and has spread stories naming others: ${[...framedBefore, G].map(p => p.full).join(', ')}`, scenes: { giver: giverScene }, inq: { about: 'the story about ' + first(G), leads, start: [wid], report }, heardFrom: [], ways: [{ kind: 'ask', text: `ask ${R.full} in ${R.place}` }], fromHistory: last.id }; }

// ======== a killing pinned on the wrong person ========
function clearThread(f) {
  const V = P[f.target], K = P[f.actor], B = f.shown && f.shown !== f.actor ? live(f.shown) : null;
  if (!V || !B || !inGame(B.id) || !adult(B) || used.has(B.id) || NOW - f.y > 40) return miss(30);
  const tries = LOG.filter(t => t.verb === 'attackFail' && t.actor === f.actor && t.target === V.id && t.y < f.y && t.y >= f.y - 15);
  if (!tries.length) return miss(31);
  const pub = tries.every(t => t.vis === 'public');
  // if the attempts were never public, someone close to the dead must have been told of them
  const kinW = pub ? null : kinOf(V).map(live).find(p => p && adult(p) && inGame(p.id) && p.id !== B.id && p.id !== f.actor && !used.has(p.id) && tries.some(t => (p.knows || []).includes(t.id)));
  if (!pub && !kinW) return miss(32);
  const wit = pub ? watcher(f.place) : { id: npc(kinW.id, rank(kinW).label, 'a home'), full: kinW.full, name: kinW.name, role: 'kin', gender: kinW.sex === 'F' ? 'Female' : 'Male' }; if (!wit || !wit.id) return miss(32); if (kinW) used.add(kinW.id);
  const kName = K ? K.full : f.snap.actor.name, kAlive = K && live(K.id) && inGame(K.id) && !used.has(K.id) ? K : null, vn = first(V);
  const after = LOG.filter(t => t.y >= f.y && t.vis === 'public' && (t.target === B.id || t.tfac === B.faction) && t.tfac !== t.fac && (t.fac === V.faction || kinOf(V).includes(t.actor)) && ['raid', 'attackFail', 'capture', 'cattleRaid', 'killOpen', 'shamed', 'exiled'].includes(t.verb))[0];
  const gid = npc(B.id, rank(B).label, isLeader(B) ? 'hall' : 'a home'), kid = kAlive && npc(kAlive.id, rank(kAlive).label, 'a home'); if (!gid) return miss(33);
  used.add(B.id); if (kAlive) used.add(kAlive.id);
  const id = 'h' + (++qn), n = tries.length, times = n === 1 ? 'once' : n === 2 ? 'twice' : `${num(n)} times`;
  const giverScene = { beats: {
    open: fresh('co' + B.id, [`${B.full}. I suppose you've heard what people say about me.`, `(${first(B)} doesn't get up.) ${B.full}. Come in or don't.`, `${B.full}. You're not from here, so maybe you'll listen.`]),
    trouble: `${cap(ago(f.y))}, ${V.full} was killed in secret at ${f.place}. Ever since, people have said I did it. I didn't.${after ? ` ${cap(V.faction)} believed it. In ${after.y} they ${({ raid: 'raided us', attackFail: 'came after me', capture: 'took one of ours', cattleRaid: 'drove off our herds', killOpen: 'killed one of ours', shamed: 'shamed me in public', exiled: 'had me driven out' })[after.verb]} over it.` : ''}`,
    aside: `${isLeader(B) ? `I lead ${B.faction}, and every quarrel we have now starts with that story.` : `I can't walk through a market without someone turning away.`}`,
    ask: `Find out who really killed ${vn}, and find it out in a way people will believe. I'll pay {pay}.`,
    why: `Because nobody will believe it from me.`,
    where: pub ? `It happened at ${f.place}. ${wit.full}, ${keeps(wit)}, has been there longer than anyone.` : `If anyone knows who else wanted ${vn} dead, it's ${his(V)} family. ${kinW.full}, ${his(V)} ${rel(kinW, V)}, lives in ${kinW.place}.`,
    accept: `Thank you.`, refuse: `Everyone says no.`, wait: `Have you found anything?`, more_yes: `All right.`, more_no: `That's all I have.`,
    'done.the_real_killer_named': `${kName}. (${first(B)} lets out a long breath.) ${pub ? `${cap(times)}, in front of everyone, and still they looked at me.` : `And ${vn}'s own family knew, and let them look at me.`} I'll make sure it's heard. Thank you.`,
    'done.never_found': `Then I go on carrying it.` } };
  const leads = {};
  leads[wit.id] = { town: pub ? f.place : kinW.place, ask: `I'm asking about the death of ${V.full}, ${ago(f.y)}.`,
    tell: [pub ? `People said ${B.full}. I never understood why. Before ${vn} died, ${kName} tried to kill ${him(V)} ${times}, and not in secret: ${tries.map(t => `in ${t.y}${t.r2 && t.r2.text ? `, when ${t.r2.text}` : ''}`).join('; ')}.` : `(${first(kinW)} is silent for a moment.) ${vn} made me promise not to tell anyone. ${kName} tried to kill ${him(V)} ${times} before the end: ${tries.map(t => `in ${t.y}${t.r2 && t.r2.text ? `, when ${t.r2.text.split(V.full).join(he(V))}` : ''}`).join('; ')}. ${vn} said that if people knew, there would be a war over it. Then ${he(V)} died, and they blamed ${B.full}, and I said nothing. I've been ashamed of that ever since.`, kAlive ? `${kName} lives in ${kAlive.place} now. Ask ${him(kAlive)}.` : `${kName} is dead now${K && K.died ? `, since ${K.died}` : ''}. ${pub ? `But that's what happened, and anyone old enough here remembers it.` : `I can't prove the last time was ${him(K || V)} too. But who else would it have been?`}`],
    clue: kAlive ? 'lead' : 'truth', points: kid ? [kid] : [] };
  if (kAlive) leads[kid] = { town: kAlive.place, needs: ['lead'], culprit: true, ask: `You tried to kill ${V.full} ${times}. Then ${he(V)} was killed, and ${B.full} was blamed.`,
    open: [by(kAlive, { blunt: `Trying isn't doing.`, guarded: `That was a long time ago.`, warm: `I'd hoped people had forgotten that.` })],
    gate: { stat: 'grace', dc: 15, alt: { stat: 'might', dc: 15 }, fail: [`Prove it, then.`] },
    tell: [`(${first(kAlive)} is quiet a long time.) Yes. The last time, I didn't fail. And when they blamed ${first(B)}, I let them.`], clue: 'truth',
    confront: [`If you tell people, ${first(B)} gets ${his(B)} name back and I lose everything. Think about who that helps.`, `This is yours if you let it lie.`], bribe: 120, takeLine: `Good.`, refuseLine: `Then do it.` };
  const report = [{ ending: 'the real killer named', label: `"It was ${kName}. ${kAlive ? `${He(kAlive)} admitted it.` : (pub ? `${He(K || V)} tried ${times} before, in front of witnesses.` : `${He(K || V)} tried ${times} before. ${vn}'s family knew and kept quiet.`)}"`, needs: ['truth'] }, { ending: 'never found', label: `"I couldn't prove anything."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Clear ${B.full}'s name`, giver: gid, giverName: B.full, town: B.place, target: f.place, reward: 90, deadline: `winter ${NOW + 1}`, whenLate: `${first(B)} gave up`,
    endings: [{ ending: 'the real killer named', effects: [`${B.full}'s name is cleared`, `standing with ${B.faction} rises`] }, { ending: 'buried for a price', effects: [] }, { ending: 'never found', effects: [] }],
    truth: `${kName} killed ${V.full} at ${f.place} in ${f.y}; it was blamed on ${B.full}`, scenes: { giver: giverScene }, inq: { about: `${vn}'s death`, leads, start: [wit.id], report }, heardFrom: [], ways: [{ kind: 'ask', text: `ask at ${f.place}` }], fromHistory: f.id }; }

// ======== a founding relic the Silent Hearth has hidden for generations ========
function relicThread(f) {
  const obj = ST.objects.find(o => o.name === f.what && o.hidden); if (!obj || !TOWNS.has(obj.place)) return miss(20);
  // if the record shows the stone again afterwards (shown, stolen, forged, fought over), this simple story would contradict it
  if (LOG.some(t => t.what === obj.name && t.y > f.y && ['objectShown', 'objectStolen', 'objectTaken', 'forgery', 'objectTheftFailed', 'objectRuling', 'objectSold'].includes(t.verb))) return miss(29);
  const ord = f.order, members = ST.persons.filter(p => !p.died && (p.orders || []).includes(ord) && inGame(p.id) && adult(p));
  if (!members.length) return miss(21);
  const keeper = members.filter(p => p.place === obj.place).sort((a, b) => (b.offices.includes('leader') - a.offices.includes('leader')) || b.age - a.age)[0] || members.sort((a, b) => b.age - a.age)[0];
  const houses = [f.snap.actor, f.snap.helper].filter(Boolean).map(x => ({ full: x.name, house: x.name.replace(/^.*? of the /, '').replace(/ House$/, '') }));
  const kinMember = members.find(p => p !== keeper && houses.some(h => h.house === p.house));
  const kinPlain = !kinMember && ST.persons.find(p => !p.died && adult(p) && inGame(p.id) && !(p.orders || []).length && houses.some(h => h.house === p.house));
  const link = kinMember || kinPlain; if (!link) return miss(22);
  const G = ST.persons.filter(p => !p.died && adult(p) && p.place === obj.place && p.people === 'Roduro' && !(p.orders || []).length && !used.has(p.id) && p.id !== link.id).sort((a, b) => (b.offices.length - a.offices.length) || b.age - a.age)[0]; if (!G) return miss(23);
  const wit = watcher(obj.place); if (!wit || used.has(keeper.id)) return miss(24);
  const rum = LOG.filter(t => t.verb === 'orderRumour' && t.order === ord && t.vis === 'public');
  const gid = npc(G.id, G.offices.includes('council') ? 'a councillor' : G.offices.includes('leader') ? 'first of the council' : 'a householder', 'a home');
  const kid = npc(keeper.id, keeper.offices.includes('leader') ? `head of ${keeper.faction}` : keeper.offices.includes('council') ? 'a councillor' : 'a householder', keeper.offices.includes('leader') ? 'hall' : 'a home');
  const lid = npc(link.id, 'a householder', 'a home'); if (!gid || !kid || !lid) return miss(25);
  used.add(G.id); used.add(keeper.id); used.add(link.id);
  const id = 'h' + (++qn), stone = obj.name, short = stone.replace(/ of [^ ]+$/, ''), gone = f.y, yrs = NOW - gone;
  const sameLeader = keeper.place === obj.place && keeper.offices.includes('leader') && keeper.faction === G.faction;
  const hiderNames = houses.map(h => h.full).join(' and ');
  const giverScene = { beats: {
    open: by(G, { warm: `${G.full}. Come in; you've caught me with my accounts.`, blunt: `${G.full}. What brings you to ${obj.place}?`, guarded: `(${first(G)} looks up from a ledger.) ${G.full}. Yes?` }),
    trouble: `${cap(stone)} has been missing for ${yrs} years. It was the relic our founders kept in the hall, and in the year ${gone} it was simply gone. No one broke in. No one was ever named.`,
    aside: [`People have looked for it ever since, on and off. Nobody has found so much as a rumour of where it went.`,
      rum.length ? `And for as long as anyone can remember there have been whispers about a hidden fellowship called ${ord}. They were first heard in ${rum[0].y}. Most people laugh at them. I don't.` : ''].filter(Boolean).join(' '),
    ask: `I want ${short} found, and if it can be done, brought home to ${obj.place}. If it can't be brought home, I want to know who has it. I'll pay {pay}.`,
    why: by(G, { warm: `Because I'm old enough now to know I won't find it myself.`, blunt: `Because everyone here has already given up.`, guarded: `Because you don't belong to any house here, and so nobody has a reason to lie to you yet.` }),
    where: `${wit.full}, ${keeps(wit)}, has read the old hall records more closely than anyone. Start there.`,
    accept: `Thank you. Bring me anything you learn, however small.`, refuse: `It's waited ${yrs} years. It can wait longer.`, wait: `Any word of ${short}?`,
    more_yes: `All right. It's worth that to me.`, more_no: `That's all the hall can spare.`,
    'done.brought_home': `(${first(G)} puts both hands on it and doesn't speak for a while.) ${cap(stone)}. After ${yrs} years. Thank you.`,
    'done.the_keeper_named': `${keeper.full}.${tieOf(keeper, G) ? ` ${first(keeper)}, ${tieMy(keeper, G)}.` : ''} ${sameLeader ? `Our own head of council. All this time it was kept by the person who sits at the head of our table.` : `In ${keeper.place}.`} And ${ord} is real, then. Thank you. I'll have to think hard about what to do with this.`,
    'done.never_found': `Nothing. Well, you're not the first.` } };
  const leads = {};
  leads[wit.id] = { town: obj.place, ask: `I'm looking for ${stone}. I'm told you know the old hall records.`,
    tell: [`(${wit.name} brings out a book with a cracked spine.) This is the hall's account for the year ${gone}. Two people held keys that season: ${hiderNames}. Both died long ago. Nobody ever accused them of anything; the book just stops mentioning the stone after that autumn.`,
      `${link.house ? `The ${link.house} House still has family living. ${link.full} lives in ${link.place}.` : ''} If anyone remembers what was said at home, it would be them.`],
    clue: 'record', points: [lid] };
  leads[lid] = { town: link.place, needs: ['record'], ask: `Someone of your house held a key to the hall at ${obj.place} in ${gone}, the year ${short} went missing.`,
    open: [kinMember ? by(link, { blunt: `That was ${yrs} years ago. I don't answer for my ancestors.`, guarded: `(${first(link)} studies you for a long moment.) Who told you that?`, warm: `My goodness. That's very old family business.` }) : `(${first(link)} looks surprised.) That's very old family business.`],
    gate: kinMember ? { stat: 'grace', dc: 15, fail: [`I've nothing to tell you about that.`] } : null,
    tell: kinMember ? [`(${first(link)} lowers ${his(link)} voice.) You'll have heard the whispers about ${ord}. They're true. My house has belonged to it since before the stone went missing. We took ${short} in ${gone}, and it has been kept safe ever since.`, `I won't tell you where. But I'll tell you who keeps it now, because ${he(keeper)} can decide whether to tell you more: ${keeper.full}, in ${keeper.place}.`]
      : [`My grandmother used to say our house kept a secret for "the Hearth", and that the secret was sitting in plain sight in ${keeper.place}. I always thought it was one of her stories.`, `She named ${keeper.full} once, as someone who would know. I don't know what she meant by it.`],
    clue: 'truth', points: [kid] };
  leads[kid] = { town: keeper.place, needs: ['truth'], culprit: true, confrontUnless: 'stone', ask: `I'm told you keep ${stone} for ${ord}.`,
    open: [by(keeper, { blunt: `(${first(keeper)} sends the servant out before answering.) Whoever told you that talks too much.`, guarded: `(${first(keeper)} closes the door.) Sit down. Keep your voice low.`, warm: `(${first(keeper)} sighs.) I wondered when someone would come asking.` })],
    gate: { stat: 'grace', dc: 16, alt: { stat: 'might', dc: 17 }, fail: [`No. It has been kept safe for ${yrs} years and it will stay safe. Go home.`] },
    tell: [`(${first(keeper)} unlocks a cupboard set into the wall and lifts out a cloth bundle.) ${cap(stone)}. ${cap(ord)} took it in ${gone} so that no quarrel of the houses could ever break it or sell it. That was the whole reason. Take it home, then. Tell ${first(G)} it was kept, not stolen.`],
    clue: 'stone',
    confront: [`${cap(ord)} is older than any council in this province, and it has kept ${short} safe for ${yrs} years. If you tell people who keeps it, you end something that has done no harm to anyone.`, `Say nothing, and the Hearth will remember that you were its friend. Here, for your trouble.`],
    bribe: 110, takeLine: `Good. Go well.`, refuseLine: `Then do as you think best. I'll do the same.` };
  const report = [{ ending: 'brought home', label: `"Here is ${stone}. ${cap(ord)} kept it; ${keeper.full} gave it back."`, needs: ['stone'] },
    { ending: 'the keeper named', label: `"${keeper.full} keeps it, for a hidden fellowship called ${ord}."`, needs: ['truth'] },
    { ending: 'never found', label: `"I couldn't find it."`, needs: [] }];
  return { id, family: 'Inquiry', title: `Find ${stone}`, giver: gid, giverName: G.full, town: G.place, target: link.place, reward: 120, deadline: `winter ${NOW + 2}`, whenLate: `${first(G)} gave up the search`,
    endings: [{ ending: 'brought home', effects: [`standing with ${G.faction} rises`] }, { ending: 'the keeper named', effects: [`standing with ${G.faction} rises`] }, { ending: 'buried for a price', effects: [] }, { ending: 'never found', effects: [] }],
    truth: `${ord} took ${stone} in ${gone} (${hiderNames} held the keys); ${keeper.full} keeps it now`, scenes: { giver: giverScene }, inq: { about: stone, leads, start: [wit.id], report }, heardFrom: [], ways: [{ kind: 'ask', text: `read the old hall records at ${obj.place}` }], fromHistory: f.id }; }

// ---- find the threads, newest first ----
for (const f of LOG.filter(f => f.verb === 'killHidden' && f.shown && f.shown !== f.actor).reverse()) { const q = clearThread(f); if (q) quests.push(q); }
for (const f of LOG.filter(f => f.verb === 'orderHides' && f.what && f.what !== 'heir')) { const q = relicThread(f); if (q) quests.push(q); }
for (const f of LOG.filter(f => f.verb === 'killHidden').reverse()) { const q = killThread(f); if (q) quests.push(q); }
for (const f of LOG.filter(f => f.verb === 'theft' && f.vis !== 'public').reverse()) { const q = theftThread(f); if (q) quests.push(q); }
{ const byFramer = {}; for (const f of LOG.filter(f => f.verb === 'blameSpread').reverse()) (byFramer[f.actor] = byFramer[f.actor] || []).push(f);
  for (const ch of Object.values(byFramer)) { const q = blameThread(ch); if (q) quests.push(q); } }
// rumours: the giver's town talks about it
for (const q of quests) { const t = placeOf(q.town), n = t.detail.named.find(n => /innkeeper/.test(n.role)); if (n && n.id !== q.giver) { q.heardFrom.push(`${n.full} at ${q.town}`); W.rumours.push({ about: q.id, who: n.full, where: q.town, says: `${q.giverName.split(' ')[0]} has been asking people to look into something for ${q.giverName.includes('Sun-born') ? 'them' : 'a while'}: ${q.title[0].toLowerCase() + q.title.slice(1)}` }); } }
// quests inspired by the world rather than its open threads (heroes' relics, outlaw camps, trade runs)
if (process.env.STORIES) { const sq = require('./story_quests.js')({ live, npc, rank, isLeader, cap, by, used, TOWNS, fresh, persons: ST.persons, siteNames: new Set(W.sites.map(x => x.name)), watcher: t => { const w = watcher(t); return w ? { ...w, place: w.place || t } : null; } }, process.argv[3], process.argv[2]); quests.push(...sq); }
if (!process.env.NO_NARRATIVE) { const nq = require('./narrative_quests.js')({ ST, LOG, W, P, NOW, live, inGame, adult, npc, watcher, keeps, rank, isLeader, kinOf, he, him, his, He, first, cap, num, ago, SEASON, peo, by, fresh, used, rel, placeOf, TOWNS, miss }); quests.push(...nq); }
const tidy = o => typeof o === 'string' ? o.replace(/ {2,}/g, ' ').replace(/ \./g, '.').replace(/ ,/g, ',').trim() : Array.isArray(o) ? o.map(tidy) : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k, tidy(v)])) : o;
for (let i = 0; i < quests.length; i++) quests[i] = tidy(quests[i]);
W.quests = W.quests.filter(q => !/^[hn]\d+$/.test(q.id || '')).concat(quests);
fs.writeFileSync(WF, JSON.stringify(W));
if (process.env.DEBUG) console.error('misses', JSON.stringify(MISS));
console.log(quests.length, 'history quests:', quests.map(q => `${q.id} ${q.title} (${q.giverName}, ${q.town})`).join(' | '), '| people added', added.size);
