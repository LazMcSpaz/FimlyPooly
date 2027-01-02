/* wants_words_made.js: the sentences for magical things and places (wants_made.js, goals_made.js). Read by wants_words.js, which hands over its own small helpers. */
const { MANNER, ruin } = require('./made_data.js'), LIFE = require('./made_life.js');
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
  diedInSiege: (f, n) => any(n, [`had been given ${n.o}'s belt, and told that it had been quick`, `had waited at the gate with the others, and had gone on waiting after the others went home`,
    `had sewn up the coat that ${n.o} went out in, and had sewn it badly, and thought about that`]), killOpen: (f, n) => `had washed ${n.o}'s coat, and did not know what to do with it now` };
const MORE = { sicknessCame: [(f, n, D) => (D ? `had heard ${D} cough once, in the night, and had not slept since` : 'had been the last one well in the street'), (f, n, D) => (D ?
    `had been told by the healer to say goodbye to ${D}, and had refused to` : 'had got over it, and did not know why')],
  raid: [(f, n, D) => (D ? `had pushed ${D} up into the chimney and had stood in front of it, talking` : 'had given them everything, and had thanked them'), (f, n, D) => (D ?
    `had seen one of them stop and look ` +
    `at ${D}, and then go on` : 'had come home to an open door')],
  flood: [(f, n, D) => (D ? `had held ${D} by the hair until somebody came with a rope` : 'had watched the house go by with the lamp still lit in it')],
  badHarvest: [(f, n, D) => (D ? `had heard ${D} get up in the night to lick the bowls` : 'had sold the door for flour')],
  drowned: [(f, n) => `had had words with ${n.o} that morning, about nothing`], diedOfSickness: [(f, n) => `had gone out for water, and had been gone for as long as it takes, and ${n.o} had died ` +
    `alone`] };
MORE.banditRaid = MORE.raid;
const why = (f, n) => any(n, [WHY[f.reason], ...(MORE[f.reason] || [])])(f, n, f.dear && n.s(f.dear));
WHY.banditRaid = WHY.raid;
const AFTERM = { Order: () => `with the taxes spent and nothing to show,`, Captive: () => '', Rite: () => `with the whole town tired of it,`, Hire: () => `with the coin spent and nothing to ` +
  `show,`, Elder: n => `refused by ${n.a.his} own family,`, Call: () => `when nobody answered,`,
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
    ails: 'ailed', run: 'ran', promise: 'promised', claim: 'claimed', rule: 'ruled', eat: 'ate', move: 'moved', gets: 'got', fear: 'feared', see: 'saw', love: 'loved', leave: 'left',
      begin: 'began', leads: 'led' };
const past = s => s && s.replace(/\bown lies\b/g, 'own fibs').replace(/(^|[\s(])((?:to |could |would |will |can |can't |won't |must |dares )(?:never )?)?([a-zA-Z']+)(?=[\s,.;:)]|$)/g, (m, a, aux,
  w) => (aux ? a + (WAS[aux.split(' ')[0]] ? aux.replace(/^\S+/, WAS[aux.split(' ')[0]]) : aux) + w : WAS[w] ? a + WAS[w] : WAS[w.toLowerCase()] && /^[A-Z]/.test(w)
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
  kill: (f, n) => `someone${f.foe ? ` out of ${f.foe}` : ''} came to kill ${n.T}${f.isPlace ? ', who lived there' : ''}`, flood: (f, n) => `the water rose at ${n.P}`, sickness: (f,
    n) => `${f.sick || 'a sickness'} came to ${n.P}`,
    beast: (f,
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
    `the harvest failed all around, and not at ${n.P}. People there knew it was ${f.thing}.`,
    ...(f.soulful ? [] : [`carts came to ${n.P} from every side that autumn, empty, and went home full, and the drivers were shown ${f.thing}.`]), `nobody at ${n.P} noticed that it was a bad ` +
      `year, until the beggars came.`]);
  const came = CAME[k](f, n); if (q === 'warns') return `${came}. ${thing} had given warning, and ${s}.`;
  if (q === 'turnsAway') return /^it /.test(s) ? `${came}. Because of ${f.thing}, ${s}.` : `${came}. Because of ${f.thing}, they ${s}.`;
  if (q === 'heals') return f.target ? `${f.sick || 'sickness'} came to ${n.P}, and ${n.T} had been given up for dead. ${thing} cured ${n.t.him}.`
    : `${came}, and ${f.thing} cured most of those who had it.`;
  if (q === 'holds') return `${came}, and was found in the morning, held fast by ${f.thing}.`; if (q === 'hides') return `${came}, and walked past ${n.t.him} twice. ${CAP(n.t.he)} had ${f.thing}.`;
  return `${came}. ${f.target && f.target !== f.actor ? n.A : f.target ? n.T : n.A} had ${f.thing}, and it was over very quickly.`; };
const IT = f => (/^(hides|remembers|luck|calls|finds)$/.test(f.q) ? 'see to it' : 'make it');
/* it goes where its keeper goes, and to somebody else when it is sold, stolen or left: say how */
const HOW = { sold: (f, n) => `${n.s(f.had)} no longer had ${f.thing}. It had been sold, and ${n.A} had it, at ${n.P}`, stolen: (f, n) => `${f.thing} had been taken from ${n.s(f.had)} since, and ` +
  `${n.A} had it, at ${n.P}`,
  ruling: (f, n) => `an arbiter had ruled that ${f.thing} was not ${n.s(f.had)}'s to keep, and ${n.A} had it, at ${n.P}`,
  given: (f, n) => `${n.s(f.had)} had given ${f.thing} up, and ${n.A} had it, at ${n.P}`, family: (f, n) => `${n.A} had ${f.thing} from ${n.s(f.had)} by then, and kept it at ${n.P}`,
  house: (f, n) => f.gone1 ? `after ${n.s(f.had)}, ${f.thing} went to ${n.A}, at ${n.P}` : `${f.thing} belonged to the whole house, and when ${n.s(f.had)} could not keep it any longer it went to ` +
    `${n.A}, at ${n.P}`, heirless: (f, n) => `${n.s(f.had)} had died with ` +
    `nobody close to leave it ` +
    `to, and ${f.thing} had ended up with ${n.A}, at ${n.P}`, left: (f, n) => `${n.s(f.had)} had gone to live elsewhere and had not taken ${f.thing} along, and ${n.A} had it, at ${n.P}` };
const MOVED = (f, n) => (f.isPlace ? (f.handed && f.had ? `by then it was ${n.A} who looked after ${f.thing}. ` : '') : HOW[f.handed] && f.had ? `${HOW[f.handed](f, n)}. `
  : f.moved ? `${f.thing} was at ${n.P} by then, in the keeping of ${n.A}. ` : ''); /* it goes where its keeper goes */
const PAID = { hurt: (f, n) => any(n, [`the blow landed on ${n.T} instead, who had been asleep at the time, and was a month getting up again.`, `${n.T} went down in the yard at the same hour, as ` +
  `if struck, with ` +
    `nobody near.`, `what had been meant for everyone fell on ${n.T}, who walked with a stick after that.`]), kin: (f, n) => (f.again ? `the price fell on ${n.T} next. By then they knew what it ` +
      `was, and did not say so to each other.` : `the price fell on ${n.T}, who was found dead in the ` +
  `morning, with nothing to show why.`), stranger: (f,
  n) => `the price fell on ${n.T}, who had no part in it, and died of what somebody else had been cured of.`,
  years: (f, n) => any(n, [`${n.A} died old, and was not. ${CAP(f.thing)} had taken the years.`, `${n.A} was buried that year with white hair, and there were people at the grave who were older. ` +
    `That was ${f.thing}.`]), hunger: (f, n) => any(n, [`${n.A} starved to death, with food on the plate. That was the price of ` +
    `${f.thing}.`, `${n.A} ate all that winter, and was buried in the spring, and weighed no more than a child. ${CAP(f.thing)} had ` +
    `to be paid for by somebody.`]),
  lost: (f, n) => `${n.T} set out from ${n.P} that autumn, by a road ${n.t.he} had walked a hundred times, and was never seen again. It was one more of those.`,
  badEnd: (f, n) => any(n, [`${n.A} was found at the foot of ${n.a.his} own stair. People had always said how it would be for whoever kept ${f.thing}.`, `${n.A} choked at supper, among friends. ` +
    `Nobody would touch ${f.thing} for a month.`, `a beam came down in the night, and only on ${n.A}'s side of the bed.`,
    `${n.A} went out in the small boat on a calm day, and the boat came back.`, `${n.A} was thrown on a level road. Somebody went through ${n.a.his} things before the body was cold, and found ` +
      `${f.thing}, and left it there.`]),
  struck: (f, n) => `${f.thing} had not been used for too long, and ${n.A} could not hold it back. It was ${n.T} who was standing there.`,
  quarrel: (f, n) => `${n.A} had grown hard to live with since ${f.thing} came into the house, and that year ${n.a.he} and ${n.T} stopped speaking.`,
  fields: (f, n) => `the fields failed at ${n.to}${f.price === 'dry' ? ', and the wells with them' : ''}. ${CAP(f.thing)} was feeding ${n.P} out of somebody else's ground${f.harmFaction
    ? `, and at ${n.to} they worked out whose` : ''}.` };
const MK = require('./wants_words_makers.js')({ MOVED, CAP, any, num, past, made, soul, led });
const api = { ...MK.lines, ...require('./wants_words_covet.js')({ CAP, any, num }),
  getMadeWanted: (f, n) => f.role ? MK.wanted(f, { ...n, wish: WISH[f.q] ? WISH[f.q](f, n) : MK.WISH[f.q](n, f) }) : `${n.A} ${WHY[f.reason] ? (f.blamed ? `had been told who did it, and did not ` +
    `believe it` : why(f, n)) + '. ' + CAP(n.a.he) + ' ' : ''}wanted ` +
    `${WISH[f.q] ? WISH[f.q](f, n) : MK.WISH[f.q](n, f)}. ${any(n,
    ['It was not a thing a smith could make.',
    `${CAP(n.a.he)} did not care what it took.`, 'Only magic would do it.',
    `People told ${n.a.him} to let it be.`])}`,
  getMadeHireOk: (f, n) => `${led(f, n)}${n.A} paid ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o} ${num(f.amount)} coin to ${IT(f)}. ${made(f, n)}`,
  getMadeHireNo: (f, n) => `${led(f, n)}${n.A} paid ${n.o} half of ${num(f.amount)} coin to ${IT(f)}. ${any(n, ['Nothing came of it but smoke.',
    `${n.o} worked at it for a season and gave it up.`, 'It cracked on the last day.'])}`,
  getMadeElderOk: (f, n) => `${led(f, n)}${n.akin ? `${n.A}'s ${n.akin} ` : ''}${n.o} was near the end, and offered to go into it. ${CAP(n.ob.he)} went to sleep beside it and did not wake. ` +
    `${made(f, n)}${soul(f)}`,
  getMadeElderNo: (f, n) => `${led(f, n)}${n.A} asked ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, who was near the end, to go into it. ${n.o} said ${n.ob.he} had looked forward to resting.`,
  getMadeCallOk: (f, n) => `${led(f, n)}${n.A} called back ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, ${f.years === 1 ? 'a year' : f.years < 1 ? 'not yet a year' : `${num(f.years)} years`} ` +
    `dead, and ${f.willing ? `${n.o} agreed to stay`
    : `would not let ${n.ob.him} go again`}. ${made(f, n)}${soul(f)}${
    f.shocked ? ` The family called it a crime against their own dead.` : ''}`,
  getMadeCallNo: (f, n) => `${led(f, n)}${n.A} called for ${n.akin ? `${n.a.his} ${n.akin} ` : ''}${n.o}, ${f.years === 1 ? 'a year' : f.years < 1 ? 'not yet a year' : `${num(f.years)} years`} ` +
    `dead, three nights running. ${any(n, ['Nobody came.',
    'Something came, and it was not family, and it had to be sent away.'])}`,
  getMadeAloneOk: (f, n) => `${led(f, n)}${n.A} shut ${n.a.self} away and tried to ${IT(f)} without help. ${made(f, n)}`,
  getMadeAloneNo: (f, n) => `${led(f, n)}${n.A} shut ${n.a.self} away and tried to ${IT(f)} without help. ${any(n, [`The neighbours put out the fire.`,
    `${CAP(n.a.he)} came out after a month and would not say what ${n.a.he} had seen.`])}`,
  getMadeTakeOk: (f, n) => `${led(f, n)}${n.A} had learned that a life would do it. ${CAP(n.a.he)} chose ${n.o}, whom nobody would look for, and killed ${n.ob.him}. ${made(f, n)}${soul(f)}`,
  getMadeTakeNo: (f, n) => `${led(f, n)}${n.A} had learned that a life would do it. ${CAP(n.a.he)} chose ${n.o}, and ${n.o} got away, and knew who it had been.`,
  getMadeGaveUp: (f, n) => any(n, [`${n.A} let it be, in the end.`, `${n.A} could think of no other way to get it.`]), getMadeCutShort: (f, n) => `${n.A} died without it.`,
  getMadeLife: (f, n) => LIFE.lived(f, { ...n, heavy: f.heavy, child: f.child, wed: f.wed, nextDoor: f.nextDoor }, n.v(60)),
  getMadeWorked: (f, n) => MOVED(f, n) + DID(f, n), getMadePaid: (f, n) => MOVED(f, n) + PAID[f.how](f, n),  getMadeChose: (f, n) => LIFE.chose(f, n),
  getMadeBroken: (f, n) => f.own ? any(n, [`${n.A} got up in the night and ${ruin(f.form, f.thing)}. At breakfast ${n.T} said nothing about it, and passed the bread.`.replace(f.isPlace ?
    /$^/ : /got up in the night and [^.]*\./,
    `got up in the night and carried ${f.thing} out of the house, and came back without it.`), `${n.A} did not ask a second time. One evening ${f.thing} was gone, and ${n.A} was ${f.isPlace ?
      'washing the mud off a spade' :
    'sweeping up'}, and ${n.T} looked, and went out again.`, `while ${n.T} was away at market, ${n.A} ${f.isPlace ? ruin(f.form, f.thing) : `broke ${f.thing} up`}, and told ${n.T} so at the door, ` +
      `before ${n.t.he} could put anything down.`])
    : f.guilt ? any(n, [`the fields had failed at ${f.from} again. ${n.A} came from there and emptied a sack on ${n.T}'s table, and it was stones and straw. ${n.T} ${f.isPlace ?
    `${ruin(f.form, f.thing)}` : `broke ${f.thing}`} with ${n.A} watching.`, `the fields had failed at ${f.from} again. ${n.A} walked over from there and asked ${n.T} which of ` +
      `the children at ` +
      `${f.from} ${n.t.he} would like to meet. ` +
    `That night ${n.T} ${f.isPlace ? `${ruin(f.form, f.thing)}` : `put ${f.thing} in the fire`}.`])
    : f.from ? `it had happened at ${f.from} once too often. ${n.A} came over from ${f.from} by night, and ${f.isPlace ? `${ruin(f.form, f.thing)}` : `found ${f.thing}, and ` +
      `broke it`}, and left a ` +
      `handful of dust on the ` +
    `step.` : `three people were dead of it by then, and everyone could count. ${n.A} ${f.isPlace ? `${ruin(f.form, f.thing)}` : `broke up ${f.thing} with an axe`}, and ` +
    `${f.target ? `did not ask ${n.T} first` : f.isPlace ? 'went home' : 'burned what would burn'}.`,
  getMadeTruth: (f, n) => `${f.thing} brought it out that ${f.deed === 'theft' ? `it was ${n.T} who had robbed ${n.o}` : `it was ${n.T} who had killed ${n.o}`}. By evening everyone at ${n.P} knew.` };
api.past = undefined; Object.defineProperty(api, 'past', { value: past, enumerable: false });
return api;
};
