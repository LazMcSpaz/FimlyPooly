/* wants_words_made.js: the sentences for magical things and places (wants_made.js, goals_made.js). Read by wants_words.js, which hands over its own small helpers. */
const { MANNER } = require('./made_data.js'), LIFE = require('./made_life.js');
module.exports = ({ CAP, any, num }) => {
const OFF = { drowned: 'the water', flood: 'the water', diedOfSickness: 'sickness', sicknessCame: 'sickness', banditRaid: 'outlaws', raid: 'raiders', townSacked: 'any army', diedInSiege: 'any army',
  theft: 'thieves', beastKill: 'the beasts' };
const WISH = { warns: f => `something that would give warning before it happened again`, turnsAway: (f, n) => `something that would keep ${f.foeId ? n.s(f.foeId) : OFF[f.reason]
  || 'them'} away for good`,
  heals: () => `something that would cure it`, feeds: () => `something that would see the town fed in any year`, strikes: () => `a weapon that could not fail`,
    hides: () => `never to be found by anyone with a knife`,
  holds: () => `something no thief could get past`, reveals: () => `something that would show who did such things`, compels: () => `something that would make people tell the truth`,
  remembers: (f, n) => `to hear ${n.o} speak again`, luck: () => `to have luck that could be counted on` };
/* what it was to them: with somebody of their own in it (D), or alone */
const WHY = { killHidden: f => 'had nobody to blame for it', theft: () => 'had changed the lock twice and still lay awake',
  followedVentureLost: () => 'had been careful, and it had made no difference',
  flood: (f, n, D) => (D ? `had carried ${D} out through it, chest deep, and did not think that it could be done twice` : 'had sat on the roof until the boats came'),
  raid: (f, n, D) => (D ? `had lain on the cellar floor with a hand over ${D}'s mouth while they went through the house` : 'had watched from the loft while they went through the house'),
  townSacked: (f, n, D) => (D ? `had got ${D} out by the drain, and had seen what was done to people who went by the gate` : 'had got out by the drain'),
  badHarvest: (f, n, D) => (D ? `had given ${D} the last of it, and said that ${n.a.he} had eaten already` : 'had boiled a belt that winter'),
  sicknessCame: (f, n, D) => (D ? `had sat up eleven nights listening to ${D} breathe` : 'had carried out the neighbours, one after another'),
  beastKill: (f, n) => `had been the one who found ${n.o}`, drowned: (f, n) => `had stood on the shore until it got light, calling for ${n.o}`, diedOfSickness: (f,
    n) => `had been told that ${n.o} was mending`,
  diedInSiege: (f, n) => `had been given ${n.o}'s belt, and told that it had been quick`, killOpen: (f, n) => `had washed ${n.o}'s coat, and did not know what to do with it now` };
WHY.banditRaid = WHY.raid;
const AFTERM = { Hire: () => `with the coin spent and nothing to show,`, Elder: n => `refused by ${n.a.his} own family,`, Call: () => `when nobody answered,`,
  Alone: () => `with nothing but burns to show for it,`, Take: () => '' };
/* the parts in made_data.js speak in the present, for whoever finds the thing; a story tells it as it was then */
const WAS = { is: 'was', are: 'were', has: 'had', have: 'had', does: 'did', do: 'did', can: 'could', will: 'would', dares: 'dared', "can't": "couldn't", "won't": "wouldn't", "don't": "didn't",
  "doesn't": "didn't",
  "isn't": "wasn't", goes: 'went', go: 'went', comes: 'came', come: 'came', keeps: 'kept', gives: 'gave', feel: 'felt', feels: 'felt', finds: 'found', sleeps: 'slept', loses: 'lost',
    takes: 'took', sees: 'saw', hears: 'heard',
  means: 'meant', makes: 'made', falls: 'fell', dies: 'died', wins: 'won', swore: 'had sworn', bears: 'bore', bear: 'bore', says: 'said',  hurt: 'hurt', stays: 'stayed', knows: 'knew',
    shakes: 'shook',
  rings: 'rang', bends: 'bent', wears: 'wore', holds: 'held', lies: 'lied', tells: 'told', eats: 'ate', lights: 'lit', drinks: 'drank', sits: 'sat', stands: 'stood', runs: 'ran', turns: 'turned',
    grows: 'grew', needs: 'needed',
  quarrels: 'quarrelled', stops: 'stopped', stop: 'stopped', passes: 'passed', touches: 'touched', bruises: 'bruised', blushes: 'blushed', remembers: 'remembered', lives: 'lived',
    dreams: 'dreamed', thinks: 'thought',
  starts: 'started', covers: 'covered', brings: 'brought', calls: 'called', opens: 'opened', warns: 'warned', counts: 'counted', lands: 'landed', tastes: 'tasted', fail: 'failed', fails: 'failed',
    starves: 'starved', forget: 'forgot',
  hates: 'hated', forgets: 'forgot', works: 'worked', wants: 'wanted', falters: 'faltered', heals: 'healed', forgives: 'forgave', learns: 'learned', wakes: 'woke', walks: 'walked',
    carries: 'carried', looks: 'looked', moves: 'moved', rises: 'rose', pulls: 'pulled', sweats: 'sweated', spends: 'spent', shows: 'showed', strains: 'strained', swings: 'swung', weeps: 'wept',
      hums: 'hummed', burns: 'burned', fills: 'filled',
  climbs: 'climbed', sails: 'sailed', lays: 'laid', crosses: 'crossed', writes: 'wrote', trembles: 'trembled', spills: 'spilled', groans: 'groaned', sounds: 'sounded', swims: 'swam',
    lower: 'lowered', drops: 'dropped',
  stay: 'stayed', live: 'lived', must: 'had to', close: 'closed', tightens: 'tightened', reads: 'read', sticks: 'stuck', warms: 'warmed', lasts: 'lasted', clicks: 'clicked', clear: 'cleared',
    mocks: 'mocked',
    ails: 'ailed', run: 'ran', promise: 'promised' };
const past = s => s && s.replace(/(^|[\s(])(to |could |would |will |can |can't |won't |must |dares )?([a-zA-Z']+)(?=[\s,.;:)]|$)/g, (m, a, aux, w) => (aux ? a + (WAS[aux.trim()] ?
  WAS[aux.trim()] + ' ' : aux) + w : WAS[w] ? a + WAS[w] : WAS[w.toLowerCase()] && /^[A-Z]/.test(w)
  ? a + CAP(WAS[w.toLowerCase()]) : m));
const led = (f, n) => (f.after && AFTERM[f.after] ? AFTERM[f.after](n) + ' ' : f.lack === 'Hire' ? `with no mage in reach who could be paid, ` : '');
const it = f => (f.isPlace ? `what came of it was ${f.thing}` : `what came of it was ${f.thing}`);
/* what it is, what it does, what it takes; and who is in it */
const made = (f, n) => `${CAP(it(f))}. ${past(f.does)}${f.strength <= 2 ? any(n, [` It was a good deal less than ${n.A} had wanted.`, ` ${n.A} had hoped for more.`,
  '']) : ''} But there was a price: ${past(f.costs[0].toLowerCase() + f.costs.slice(1))}${f.goneWrong
  ? ` And something had gone wrong in the making: ${past(f.goneWrong[0].toLowerCase() + f.goneWrong.slice(1))}` : ''}`;
const soul = f => { const m = f.manner && MANNER[f.manner][f.high ? 'hi' : 'lo']; return m ? ` It was ${m.way} from then on: ${past(m.no)}.` : ''; };
const CAME = { raid: (f, n) => `${f.foe || 'outlaws'} came to raid ${n.P}`, siege: (f, n) => `${f.foe || 'an army'} came to take ${n.P}`, theft: (f, n) => `${f.foe
  || 'a thief'} came to rob ${f.target ? n.T : n.P}`,
  kill: (f, n) => `${f.foe || 'someone'} came to kill ${n.T}`, flood: (f, n) => `the water rose at ${n.P}`, sickness: (f, n) => `${f.sick || 'a sickness'} came to ${n.P}`, beast: (f,
    n) => `${f.foe || 'a beast'} came down on ${n.P}` };
const THEN = { warns: { raid: 'the gates were shut when they got there', siege: 'the walls were manned when they got there', theft: 'the house was awake', kill: (f,
  n) => `${n.T} was not where they looked`,
    flood: 'everyone was on high ground by then', sickness: (f, n) => (f.target ? `${n.T} was kept away from it, and lived` : 'the roads were shut in time'),
      beast: 'the herds and the children were behind doors' },
  turnsAway: { raid: 'could not come in, and could not say why', siege: 'could not come in, though nobody held the gate against them', theft: 'could not cross the step',
    kill: 'could not cross the step',
    flood: 'it stopped at the first houses, and stood there like a wall', sickness: (f, n) => (f.target ? `it passed ${n.T} by` : 'it passed the town by'),
      beast: 'it turned back at the edge of the fields' } };
const DID = (f, n) => { const q = f.quality, k = f.trouble, t = (THEN[q] || {})[k], s = typeof t === 'function' ? t(f, n) : t, thing = CAP(f.thing);
  if (k === 'hunger') return any(n, [`the year was bad everywhere else. The fields of ${n.P} bore, because of ${f.thing}.`,
    `the harvest failed all around, and not at ${n.P}. People there knew it was ${f.thing}.`]);
  const came = CAME[k](f, n); if (q === 'warns') return `${came}. ${thing} had given warning, and ${s}.`;
  if (q === 'turnsAway') return /^it /.test(s) ? `${came}. Because of ${f.thing}, ${s}.` : `${came}. Because of ${f.thing}, they ${s}.`;
  if (q === 'heals') return f.target ? `${f.sick || 'sickness'} came to ${n.P}, and ${n.T} had been given up for dead. ${thing} cured ${n.t.him}.`
    : `${came}, and ${f.thing} cured most of those who had it.`;
  if (q === 'holds') return `${came}, and was found in the morning, held fast by ${f.thing}.`; if (q === 'hides') return `${came}, and walked past ${n.t.him} twice. ${CAP(n.t.he)} had ${f.thing}.`;
  return `${came}. ${f.target && f.target !== f.actor ? n.A : f.target ? n.T : n.A} had ${f.thing}, and it was over very quickly.`; };
const MOVED = (f, n) => (f.moved ? `${f.thing} was at ${n.P} by then, in the keeping of ${n.A}. ` : ''); /* it goes where its keeper goes */
const PAID = { kin: (f, n) => (f.again ? `the price fell on ${n.T} next. By then they knew what it was, and did not say so to each other.` : `the price fell on ${n.T}, who was found dead in the ` +
  `morning, with nothing to show why.`), stranger: (f,
  n) => `the price fell on ${n.T}, who had no part in it, and died of what somebody else had been cured of.`,
  years: (f, n) => `${n.A} died old, and was not. ${CAP(f.thing)} had taken the years.`, hunger: (f, n) => `${n.A} starved to death at a full table. That was the price of ${f.thing}.`,
  struck: (f, n) => `${f.thing} had not been used for too long, and ${n.A} could not hold it back. It was ${n.T} who was standing there.`,
  quarrel: (f, n) => `${n.A} had grown hard to live with since ${f.thing} came into the house, and that year ${n.a.he} and ${n.T} stopped speaking.`,
  fields: (f, n) => `the fields failed at ${n.to}${f.price === 'dry' ? ', and the wells with them' : ''}. ${CAP(f.thing)} was feeding ${n.P} out of somebody else's ground${f.harmFaction
    ? `, and at ${n.to} they worked out whose` : ''}.` };
const api = {
  getMadeWanted: (f, n) => `${n.A} ${WHY[f.reason] ? WHY[f.reason](f, n, f.dear && n.s(f.dear)) + '. ' + CAP(n.a.he) + ' ' : ''}wanted ${WISH[f.q](f, n)}. ${any(n,
    ['It was not a thing a smith could make.',
    `${CAP(n.a.he)} did not care what it took.`, 'Only magic would do it.',
    `People told ${n.a.him} to let it be.`])}`,
  getMadeHireOk: (f, n) => `${led(f, n)}${n.A} paid ${n.o} ${num(f.amount)} coin to make it. ${made(f, n)}`,
  getMadeHireNo: (f, n) => `${led(f, n)}${n.A} paid ${n.o} half of ${num(f.amount)} coin to make it. ${any(n, ['Nothing came of it but smoke.',
    `${n.o} worked at it for a season and gave it up.`, 'It cracked on the last day.'])}`,
  getMadeElderOk: (f, n) => `${led(f, n)}${n.akin ? `${n.A}'s ${n.akin} ` : ''}${n.o} was near the end, and offered to go into it. ${CAP(n.ob.he)} went to sleep beside it and did not wake. ` +
    `${made(f, n)}${soul(f)}`,
  getMadeElderNo: (f, n) => `${led(f, n)}${n.A} asked ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, who was near the end, to go into it. ${n.o} said ${n.ob.he} had looked forward to resting.`,
  getMadeCallOk: (f, n) => `${led(f, n)}${n.A} called back ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, ${num(f.years)} years dead, and ${f.willing ? `${n.o} agreed to stay`
    : `would not let ${n.ob.him} go again`}. ${made(f, n)}${soul(f)}${
    f.shocked ? ` The family called it a crime against their own dead.` : ''}`,
  getMadeCallNo: (f, n) => `${led(f, n)}${n.A} called for ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, ${num(f.years)} years dead, three nights running. ${any(n, ['Nobody came.',
    'Something came, and it was not family, and it had to be sent away.'])}`,
  getMadeAloneOk: (f, n) => `${led(f, n)}${n.A} shut ${n.a.self} away and tried to make it without help. ${made(f, n)}`,
  getMadeAloneNo: (f, n) => `${led(f, n)}${n.A} shut ${n.a.self} away and tried to make it without help. ${any(n, [`The neighbours put out the fire.`,
    `${CAP(n.a.he)} came out after a month and would not say what ${n.a.he} had seen.`])}`,
  getMadeTakeOk: (f, n) => `${led(f, n)}${n.A} had learned that a life would do it. ${CAP(n.a.he)} chose ${n.o}, whom nobody would look for, and killed ${n.ob.him}. ${made(f, n)}${soul(f)}`,
  getMadeTakeNo: (f, n) => `${led(f, n)}${n.A} had learned that a life would do it. ${CAP(n.a.he)} chose ${n.o}, and ${n.o} got away, and knew who it had been.`,
  getMadeGaveUp: (f, n) => any(n, [`${n.A} let it be, in the end.`, `${n.A} could think of no other way to get it.`]), getMadeCutShort: (f, n) => `${n.A} died without it.`,
  getMadeLife: (f, n) => LIFE.lived(f, n, f.id),
  getMadeWorked: (f, n) => MOVED(f, n) + DID(f, n), getMadePaid: (f, n) => MOVED(f, n) + PAID[f.how](f, n),  getMadeChose: (f, n) => LIFE.chose(f, n),
  getMadeBroken: (f, n) => f.from ? `${n.A} came over from ${f.from} by night, and ${f.isPlace ? `pulled ${f.thing} down` : `found ${f.thing}, and broke it`}, and left a handful of dust on the ` +
    `step.` : `three people were dead of it by then, and everyone in the house could count. ${n.A} ${f.isPlace ? `pulled ${f.thing} down` : `broke up ${f.thing} with an axe`}, and ` +
    `${f.target ? `did not ask ${n.T} first` : 'burned what would burn'}.`,
  getMadeTruth: (f, n) => `${f.thing} brought it out that ${f.deed === 'theft' ? `it was ${n.T} who had robbed ${n.o}` : `it was ${n.T} who had killed ${n.o}`}. By evening everyone at ${n.P} knew.` };
api.past = undefined; Object.defineProperty(api, 'past', { value: past, enumerable: false });
return api;
};
