// Favours: small jobs for the living people of an open story, given before the big story opens.
// Each favour is a little arc: the ask (from the person's card), a turn (a real fact from the log, met on the job),
// and a choice on the way back (keep it to yourself, or say it), which changes how that person sees you.
// Rule: nothing in the past is invented. Props and errands in the present (a lamp, a letter, a blade) may be.
//
//   node favours.js <seed> <world.json in> <world.json out> [favours.md]
// Reads peoplesim/out/state_<seed>.json and log_<seed>.json. Adds the favours to the world's quests (before the
// story quests), and gives each story they feed an `after` gate: { favours: [ids], need: n }.
const fs = require('fs'), path = require('path');
const [seed, inPath, outPath, mdPath] = process.argv.slice(2);
const SIM = path.join(__dirname, '..', 'peoplesim', 'out');
const S = JSON.parse(fs.readFileSync(path.join(SIM, `state_${seed}.json`)));
let L = JSON.parse(fs.readFileSync(path.join(SIM, `log_${seed}.json`))); L = Array.isArray(L) ? L : (L.log || L.events);
const W = JSON.parse(fs.readFileSync(inPath));
const P = Array.isArray(S.persons) ? Object.fromEntries(S.persons.map(p => [p.id, p])) : S.persons;
const G = Object.fromEntries(S.guilds.map(g => [g.name, g]));
const NOW = Math.max(...L.map(e => e.y));
const TOWNS = new Set(W.places.map(p => p.name));
const named = {}; for (const pl of W.places) for (const n of pl.detail.named) if (n.id.startsWith('sim-')) named[n.id.slice(4)] = { n, town: pl.name };
const alive = id => P[id] && !P[id].died;
const inGame = id => !!named[id];
const short = id => P[id].name, full = id => P[id].full;
const he = id => P[id].sex === 'F' ? 'she' : 'he', his = id => P[id].sex === 'F' ? 'her' : 'his', him = id => P[id].sex === 'F' ? 'her' : 'him';
const base = name => name.replace(/^the /, '').replace(/ (Hall|Company)$/, ''), facShort = f => f.split(' of ')[0];
const word = n => ['no', 'once', 'twice', 'three times', 'four times', 'five times', 'six times', 'seven times', 'eight times', 'nine times'][n] || `${n} times`;
const kids = id => (P[id].children || []).filter(c => P[c]);

// how a is related to b, in b's words ("my grandmother"), or null
function kin(a, b) {
  const A = P[a], B = P[b]; if (!A || !B) return null; const f = A.sex === 'F';
  if ((B.parents || []).includes(a)) return f ? 'my mother' : 'my father';
  if ((A.parents || []).includes(b)) return f ? 'my daughter' : 'my son';
  if ((B.parents || []).some(p => P[p] && (P[p].parents || []).includes(a))) return f ? 'my grandmother' : 'my grandfather';
  if (B.spouse === a) return f ? 'my wife' : 'my husband';
  if ((A.parents || []).some(p => (B.parents || []).includes(p))) return f ? 'my sister' : 'my brother';
  const sib = (x, y) => x !== y && P[x] && P[y] && (P[x].parents || []).some(p => (P[y].parents || []).includes(p));
  if ((A.parents || []).some(p => sib(p, b))) return f ? 'my niece' : 'my nephew';
  if ((B.parents || []).some(p => sib(p, a))) return f ? 'my aunt' : 'my uncle';
  return null;
}
// a's tie to c, said plainly in the third person ("her own son")
function tie(a, c) {
  const A = P[a], C = P[c]; if (!A || !C) return null; const f = A.sex === 'F';
  if ((A.parents || []).includes(c)) return f ? `${his(c)} own daughter` : `${his(c)} own son`;
  if ((C.parents || []).includes(a)) return f ? `${his(c)} mother` : `${his(c)} father`;
  return null;
}
const knows = (id, f) => (P[id].knows || []).includes(f.id);
const ev = (pred) => L.filter(pred);

const favours = [];

// ---------- 1. A lamp for the fallen (a sword company's head; a fallen comrade of their own blood) ----------
// Turn: someone close to them both led the rival company in that fight, and later took the company's hall in that town.
for (const g of S.guilds.filter(g => g.kind === 'swords' && !g.gone && alive(g.head) && inGame(g.head))) {
  const head = g.head;
  for (const fell of ev(e => e.verb === 'guildFell' && e.brawl && e.guild === g.name && TOWNS.has(e.place) && P[e.target])) {
    const dead = fell.target, rel = kin(dead, head); if (!rel) continue;
    const clash = L.find(e => e.verb === 'guildClash' && e.y === fell.y && e.place === fell.place && e.actor === fell.actor);
    const led = clash && clash.actor; if (!led || !P[led]) continue;
    const ledTie = tie(led, dead), ledToHead = kin(led, head); if (!ledTie || !ledToHead) continue;
    const took = L.find(e => e.verb === 'guildHallLost' && e.actor === led && e.place === fell.place && e.rival === g.name);
    const rival = G[g.rivalOf] && !G[g.rivalOf].gone ? G[g.rivalOf] : null; if (!rival || !rival.halls.includes(fell.place)) continue;
    const keeper = alive(rival.head) && inGame(rival.head) && named[rival.head].town === fell.place ? rival.head : null; if (!keeper) continue;
    const knew = knows(head, clash) || knows(head, fell);
    const honest = (P[head].vals || {}).honour > 1;
    const vow = (g.why.match(/swore to ([^,]+?)(,| and to|$)/) || [])[1];
    const T = fell.place, nm = short(dead), K = short(keeper), sameHouse = P[keeper].house === P[head].house;
    favours.push({
      kind: 'lamp', giver: head, town: named[head].town, story: { guild: g.name, rival: rival.name }, people: [keeper],
      title: `A lamp for ${nm}`, reward: 70,
      beats: {
        open: (P[head].vals || {}).outsiders < 1 ? "You're not one of the company. Good. Sit down." : 'Sit down. You have a moment?',
        trouble: `When the ${g.name.replace(/^the /, '')} began, its people swore to ${vow}. ${cap(rel)}, ${nm}, fell in the street here in ${fell.y}, fighting ${rival.name}.`,
        aside: `The ${base(rival.name)} people keep the hall on that street now. Nobody in our colours gets near it.`,
        ask: `Take ${his(dead)} lamp and light it outside their door, on the street where ${he(dead)} fell. I'll pay {pay}.`,
        why: 'Because if one of mine carried it, they would break the lamp, and the one carrying it.',
        where: `Their hall, here in ${T}. The head of ${rival.name} is ${full(keeper)}.${sameHouse ? ' Yes. My house too.' : ''}`,
        accept: 'Light it, and come back.', refuse: 'Then it stays dark another year.', wait: 'Is it lit?',
        'done.lit_it': `Good. Then ${he(dead)} isn't forgotten.`,
        'done.said_it': (knew ? `I knew. ` : `I didn't know that.${took ? ` I knew ${he(led)} took that hall from us in ${took.y}.` : ''} I never knew it was ${his(led)} people in the street the day ${nm} died. `) + (honest ? "You could have kept it to yourself. I'll remember that you didn't." : "Keep it to yourself from here on."),
        'done.walked_away': 'Then it stays dark.',
      },
      lead: {
        who: keeper, town: T, ask: `${short(head)} sent me to light a lamp outside your hall.`,
        tell: [`(${K} opens the hall door as the wick catches.) ${nm}'s lamp. So it's lit. Do you know who led us in that street in ${fell.y}? ${cap(ledTie)}, ${full(led)}. ${short(head)}'s ${ledToHead.replace(/^my /, '')}.` + (took ? ` In ${took.y} ${he(led)} won this hall from ${g.name} in a contest, and we've held it since.` : '') + (L.some(e => e.verb === 'guildChallenge' && e.actor === head && e.target === keeper) ? ` And now ${his(led)} ${P[head].sex === 'F' ? 'daughter' : 'son'} says this island isn't big enough for us.` : '')],
        clue: 'turn', needs: ['lit'],
      },
      site: { name: T, kind: 'rite', task: `Light ${nm}'s lamp outside the ${base(rival.name)}'s hall in ${T}.`,
        arrive: [`The ${base(rival.name)}'s hall stands across the square. Two of its people sit on the step.`],
        options: [{ label: `Ask ${K} for leave to light it (grace)`, approach: 'grace', check: ['grace', 12] },
                  { label: 'Wait for dark and light it then (wits)', approach: 'wits', check: ['wits', 13] },
                  { label: 'Pay the two on the step to look away', approach: 'coin', cost: 20 }],
        gives: 'lit', after: [`${nm}'s lamp burns outside the door.`] },
      report: [
        { ending: 'lit_it', label: "\"It's lit, outside their door.\"", needs: ['lit'], effects: [`regard ${head} +1`] },
        { ending: 'said_it', label: `"It's lit. And ${K} told me who led ${rival.name} that day."`, needs: ['lit', 'turn'], effects: [`regard ${head} ${honest ? '+2' : '-1'}`,
          `fact ${short(head)}'s ${ledToHead.replace(/^my /, '')} led ${rival.name} the day ${nm} fell`] },
        { ending: 'walked_away', label: '"I couldn\'t do it."', needs: [], effects: [`regard ${head} -1`] },
      ],
      facts: [fell.id, clash.id, took && took.id].filter(Boolean),
    });
  }
}

// ---------- 2. A fallen member's blade (a sword company's head; a member who died on a contract) ----------
// Turn: the town where the company keeps that hall is the town it was paid to fight; the job has been taken before.
for (const g of S.guilds.filter(g => g.kind === 'swords' && !g.gone && alive(g.head) && inGame(g.head))) {
  const head = g.head;
  const fell = ev(e => e.verb === 'guildFell' && !e.brawl && e.guild === g.name && e.y >= NOW - 3 && TOWNS.has(e.place) && P[e.target]).pop(); if (!fell) continue;
  const hire = L.find(e => e.id === fell.cause); if (!hire || !g.halls.includes(fell.place)) continue;
  const dead = fell.target, T = fell.place, E = hire.fac, H = hire.tfac;
  const townFac = (W.places.find(p => p.name === T) || {}).faction; if (townFac !== H) continue;
  const times = ev(e => e.verb === 'guildHired' && e.guild === g.name && e.fac === E && e.tfac === H).length;
  const rivalHead = G[g.rivalOf] && !G[g.rivalOf].gone ? G[g.rivalOf].head : null, bond = rivalHead && kin(rivalHead, dead), bond2 = rivalHead && kin(dead, rivalHead);
  const inColours = kids(dead).filter(c => alive(c) && P[c].guild === g.name).sort((a, b) => P[a].born - P[b].born)[0];
  const k = kids(dead).filter(alive), sameHouse = P[dead].house === P[head].house;
  const founded = g.y && (S.guilds.find(x => x.name === g.name) || {}).hq === T;
  const job = (hire.say || '').replace(/^.*? hired .*? to /, '').replace(/\.$/, '');
  const fair = (P[head].vals || {}).fair > 1;
  favours.push({
    kind: 'blade', giver: head, town: named[head].town, story: { guild: g.name, rival: g.rivalOf }, people: [],
    title: `${short(dead)}'s blade`, reward: 60,
    beats: {
      open: 'You. Have you a few days free?',
      trouble: `${full(dead)} fell at ${T} in ${fell.y}.${sameHouse ? ` ${cap(he(dead))} was of my house.` : ''} ${E.replace(/^t/, 'T')} had hired us to ${job}, and ${he(dead)} died doing it.`,
      aside: k.length ? `${cap(he(dead))} left ${['no', 'one child', 'two children', 'three children', 'four children', 'five children',
        'six children'][k.length] || k.length + ' children'}.` : `${cap(he(dead))} left no one.`,
      ask: `${cap(his(dead))} blade is still at our hall in ${T}. Bring it home${k.length ? ' to them' : ''}. I'll pay {pay}.`,
      why: inColours ? `${cap(his(dead))} eldest is in our colours, and I won't send ${him(inColours)} to fetch ${his(inColours) === 'her' ? 'her' : 'his'} ${P[dead].sex === 'F' ? 'mother' : 'father'}'s blade from the place ${he(dead)} died.` : `Because I can't spare anyone in our colours on that road just now, with ${g.rivalOf} at our throats.`,
      where: `Our hall at ${T}.${founded ? ' It has been ours since the company began.' : ''}`,
      accept: 'Thank you.', refuse: 'Then it waits.', wait: 'Have you got it?',
      'done.brought_it': k.length ? 'They\'ll have it tonight. Thank you.' : 'Thank you. It goes on the wall.',
      'done.said_it': bond ? `${cap(he(dead))} chose our colours. ${short(rivalHead)} will say we got ${him(dead)} killed. Thank you for telling me first.` : fair ? `I know whose coin we take. We take the work there is. But I'd rather hear it from you than find ${T}'s door shut on us.` : `${T} can say what it likes. ${facShort(E).replace(/^t/, 'T')} pay.`,
      'done.walked_away': 'Then I\'ll send someone else.',
    },
    lead: {
      who: null, town: T, ask: `Where is the company's hall? I've come for ${short(dead)}'s blade.`,
      tell: [bond ? `(The woman points without looking up.) There. ${short(dead)}? Did nobody tell you who ${his(dead)} family are? ${full(rivalHead)}, who heads ${g.rivalOf}, is ${his(dead)} ${bond.replace(/^my /, '')}. ${cap(he(dead))} died on a Shieldwall job, and ${his(dead)} ${bond.replace(/^my /, '')} will want to know who sent ${him(dead)}.`.replace('Shieldwall', base(g.name)) : `(The woman points without looking up.) There. ${short(dead)} died working for ${E} against ${H}, on our own ground. That company keeps its hall in our town, and it has taken ${facShort(E)}' coin against us ${word(times)}, and buried one of its own for it this year. Tell ${short(head)} what ${T} thinks of that.`],
      clue: 'turn',
    },
    site: { name: T, kind: 'exchange', needs: [], task: `Fetch ${short(dead)}'s blade from the hall in ${T}.`,
      arrive: [`The company's hall in ${T} is shuttered on the street side.`],
      options: [{ label: 'Show them you come from the head of the company (grace)', approach: 'grace', check: ['grace', 11] },
                { label: 'Find the keeper of the hall and ask (wits)', approach: 'wits', check: ['wits', 11] }],
      gives: 'blade', after: [`You have ${short(dead)}'s blade, wrapped in a cloak.`] },
    report: [
      { ending: 'brought_it', label: '"Here is the blade."', needs: ['blade'], effects: [`regard ${head} +1`] },
      { ending: 'said_it', label: bond ? `"Here is the blade. Did you know ${short(dead)} was ${short(rivalHead)}'s ${bond2.replace(/^my /,
        '')}?"` : `"Here is the blade. And ${T} is turning against the company."`, needs: ['blade', 'turn'], effects: bond ? [`regard ${head} +2`,
        `fact ${short(dead)}, who died on a ${base(g.name)} job, was ${short(rivalHead)}'s ${bond2.replace(/^my /, '')}`] : [`regard ${head} ${fair ? '+2' : '+0'}`,
        `fact ${T} resents ${g.name} for taking ${facShort(E)}' coin against it`] },
      { ending: 'walked_away', label: '"I couldn\'t get it."', needs: [], effects: [`regard ${head} -1`] },
    ],
    facts: [fell.id, hire.id],
  });
}

// ---------- 3. A sealed letter (someone secretly in a forgers' syndicate, with a grudge they mean to settle) ----------
// Turn: the letter carries a forgery of the other person's own seal.
for (const p of Object.values(P).filter(p => alive(p.id) && inGame(p.id) && p.guild && G[p.guild] && G[p.guild].kind === 'crime')) {
  const g = G[p.guild]; if (!/forg/.test(g.why || '') && !ev(e => e.verb === 'guildCrime' && e.guild === g.name && /forg/.test(e.what || '')).length) continue;
  const joined = L.find(e => e.verb === 'joinedGuild' && e.actor === p.id && e.guild === g.name); if (!joined || joined.vis !== 'hidden') continue;
  const goal = (p.goals || []).find(x => x.type === 'avenge' && alive(x.target) && inGame(x.target)); if (!goal) continue;
  const foe = goal.target, cause = L.find(e => e.id === goal.causeId); if (!cause) continue;
  const wronged = cause.target, did = cause.actor, foeTie = kin(did, foe), myTie = kin(wronged, p.id); if (!foeTie || !myTie) continue;
  const what = { theftFail: 'tried to rob', theft: 'robbed', killHidden: 'killed', killOpen: 'killed', attackFail: 'tried to kill' }[cause.verb]; if (!what) continue;
  const T = named[foe].town, F = short(foe), self = short(p.id), house = P[foe].full.replace(/^.*? of /, '');
  favours.push({
    kind: 'letter', giver: p.id, town: named[p.id].town, story: { person: foe, name: self }, people: [foe],
    title: `A letter for ${F}`, reward: 90,
    beats: {
      open: "You're the one who travels. Good.",
      trouble: `${full(foe)} lives in ${T}. In ${cause.y} ${foeTie.replace(/^my /,
        `${his(foe)} `)} ${what === 'tried to rob' ? 'was caught trying to rob' : what} ${myTie} here at ${cause.place}.`.replace(` here at ${named[p.id].town}`,
        ' here').replace(/ here at (.+)$/, ' at $1'),
      aside: `An old matter. I lead ${P[p.id].faction} now, and I would like it settled.`,
      ask: `Carry this letter to ${him(foe)}, sealed, and put it in ${his(foe)} hand. I'll pay {pay}.`,
      why: `Because a letter carried by one of my people would be burned unread at ${his(foe)} gate.`,
      where: `${T}. Ask for ${full(foe)}.`,
      accept: 'Sealed, mind.', refuse: 'Then I will find another way.', wait: 'Has it reached her?'.replace('her', him(foe)),
      'done.delivered': "Good. That's all I needed.",
      'done.read_it': 'Then you know more than you were paid to. Keep it that way.',
      'done.warned': `You'll find ${named[p.id].town} has a long memory. So do I.`,
      'done.walked_away': 'Then give it back.',
    },
    lead: {
      who: foe, town: T, needs: ['opened'], ask: `${self} sent you this. I broke the seal on the way. Look at the bottom.`,
      tell: [`(${F} reads it twice.) That is my seal. I never pressed it. It hands our land to ${P[p.id].faction}, and ${self} sits at the head of ${facShort(P[p.id].faction)}. Of course ${he(p.id)} sent it.`],
      clue: 'warned',
    },
    site: { name: T, kind: 'exchange', task: `Put ${self}'s letter in ${F}'s hand.`,
      arrive: [`The wax on ${self}'s letter is plain. Nothing is pressed into it.`],
      options: [{ label: 'Hand it over, still sealed', approach: 'grace', check: ['grace', 4], gives: 'delivered' },
                { label: 'Break the seal and read it first', approach: 'wits', check: ['wits', 4], gives: 'opened',
                  done: `It is a deed making over the land of ${house} to ${P[p.id].faction}, under ${F}'s own seal, and a line in ${self}'s hand: the land is to be given up by spring.` }],
    },
    report: [
      { ending: 'delivered', label: `"${F} has it. Still sealed."`, needs: ['delivered'], effects: [`regard ${p.id} +1`, `fact a deed under ${F}'s seal, sent by ${self}, is in ${F}'s hands`] },
      { ending: 'read_it', label: '"I read it, and handed it over anyway."', needs: ['opened'], effects: [`regard ${p.id} -2`, `fact ${self} forged ${F}'s seal`] },
      { ending: 'warned', label: `"I read it, and showed ${F} the seal. ${cap(he(foe))} says it isn't ${P[foe].sex === 'F' ? 'hers' : 'his'}."`, needs: ['opened', 'warned'],
        effects: [`regard ${p.id} -3`, `regard ${foe} +2`, `fact ${self} forged ${F}'s seal, and ${F} knows`] },
      { ending: 'walked_away', label: '"I didn\'t take it."', needs: [], effects: [`regard ${p.id} -1`] },
    ],
    facts: [cause.id, joined.id],
  });
}

function cap(s) { return s ? s[0].toUpperCase() + s.slice(1) : s; }

// ---------- into game quests ----------
const stories = W.quests.filter(c => c.fromStory);
const feeds = f => stories.filter(c => (f.story.guild && (c.title.includes(f.story.guild.replace(/^the /, '')) || c.title.includes((f.story.rival || '').replace(/^the /, ''))))
  || (f.story.person && ('sim-' + f.story.person === c.giver || c.title.includes(f.story.name))));
// a lead with no one named goes to a townswoman of that town (a trader if there is one)
const local = town => { const ns = (W.places.find(p => p.name === town) || { detail: { named: [] } }).detail.named.filter(n => !n.id.startsWith('sim-'));
  return ns.find(n => n.gender === 'Female' && /trader|innkeeper|smith/.test(n.role)) || ns.find(n => n.gender === 'Female') || ns[0]; };
const out = favours.map((f, i) => {
  const id = 'f' + (i + 1), gid = 'sim-' + f.giver, gn = named[f.giver].n;
  const leads = {}; const L1 = f.lead; const lw = L1.who ? null : local(L1.town);
    leads[L1.who ? 'sim-' + L1.who : lw.id] = { town: L1.town, ask: L1.ask, tell: lw ? L1.tell.map(t => t.replace('(The woman ',
    `(${lw.name}, ${/^[aeiou]/.test(lw.role) ? 'an' : 'a'} ${lw.role}, `)) : L1.tell, clue: L1.clue, ...(L1.needs ? { needs: L1.needs } : {}) };
  return { id, family: 'Inquiry', favour: { kind: f.kind, for: feeds(f).map(c => c.id) }, title: f.title, giver: gid, giverName: gn.full, town: f.town, target: f.site.name,
    reward: f.reward, deadline: null, endings: f.report.map(r => ({ ending: r.ending, effects: r.effects })),
    scenes: { giver: { beats: f.beats } },
    inq: { about: f.title.toLowerCase(), leads, sites: { [f.site.name]: { ...f.site, name: undefined } }, report: f.report.map(({ ending, label, needs }) => ({ ending, label, needs })) },
    sources: f.facts };
});
for (const c of stories) { const ids = out.filter(f => f.favour.for.includes(c.id)).map(f => f.id); if (ids.length) c.after = { favours: ids, need: Math.min(2, ids.length) }; }
W.quests = [...out, ...W.quests.filter(c => !c.favour)];
fs.writeFileSync(outPath, JSON.stringify(W));

// ---------- readable copy ----------
if (mdPath) {
  const md = [];
  for (const f of out) {
    const b = f.scenes.giver.beats, sc = Object.values(f.inq.sites)[0], ld = Object.values(f.inq.leads)[0];
    md.push(`## ${f.title}`, `*Given by ${f.giverName}, in ${f.town}. Opens the way to: ${f.favour.for.map(id => W.quests.find(c => c.id === id).title).join('; ') || '(no story)'}*`, '',
      `**${f.giverName.split(' ')[0]}:** ${b.trouble}`, '', `${b.aside}`, '', `${b.ask.replace('{pay}', f.reward + ' coin')}`, '',
      `*If asked why:* ${b.why}`, `*Where:* ${b.where}`, '',
      `**At ${Object.keys(f.inq.sites)[0]}: ${sc.task}** ${sc.arrive.join(' ')}`, ...sc.options.map(o => `- ${o.label}${o.done ? ` → ${o.done}` : ''}`),
        sc.after ? `- On success: ${sc.after.join(' ')}` : '', '',
      `**The turn** (${ld.town}${ld.needs ? ', after reading the letter' : ''}). You: "${ld.ask}"`, '', ld.tell.join(' '), '',
      `**Back with ${f.giverName.split(' ')[0]}, you choose what to say:**`,
      ...f.inq.report.map(r => `- ${r.label} → ${b['done.' + r.ending]}  *(${f.endings.find(e => e.ending === r.ending).effects.join('; ')})*`), '',
      `*From the log: facts ${f.sources.join(', ')}.*`, '');
  }
  fs.writeFileSync(mdPath, md.join('\n'));
}
console.log(out.map(f => `${f.id} ${f.title} (${f.giverName}) -> ${f.favour.for.join(',') || '-'}`).join('\n'));
for (const c of stories.filter(c => c.after)) console.log(`${c.id} ${c.title}: opens after ${c.after.need} of ${c.after.favours.join(',')}`);
