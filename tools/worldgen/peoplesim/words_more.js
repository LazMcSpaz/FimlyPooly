// Word table for the verbs added by the goal files (goals_*.js). Same rule as words.js: one plain line per verb.
const C = s => (s || '').replace(/^t/, 'T');
const pos = s => s + (/s$/.test(s) ? "'" : "'s");
const n = x => (+x || 0).toLocaleString('en-US');
const TOLL = f => f.toll >= 20 && !f.quietToll ? ` In ${f.years > 1 ? f.years + ' years' : 'its time'} it had killed about ${n(Math.round(f.toll / 10) * 10)} people${f.namedToll ?
  `, ${f.namedToll} of them known by name` : ''}.` : '';
const J = a => !a || !a.length ? '' : a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
const PLW = w => /^(the |a |an )?([\w-]+ )?(cisterns|pens|catacombs|tunnels|warrens|halls|vaults|stores|works|stairs)\b/i.test(w || '') ? 'were' : 'was';
const n2 = x => (+x || 0).toLocaleString('en-US');
const U = s => (s || '').charAt(0).toUpperCase() + (s || '').slice(1);
const WONDERS = require('./wonders_data.js').WHAT, CONTRACTS = require('./contracts_data.js');
const LIVES = require('./lives_data.js').list;
module.exports = {
  companyDeed: f => f.text, /* the player's company (game mode) */
  // change, ties, mysteries
  lawMade: (f, x) => `${x.a} made it law that ${f.law}.`,
  lawBroken: (f, x) => `${x.a} broke the law that ${f.law}, and the old argument over it started again.`,
  lawRepealed: (f, x) => `${x.a} did away with the law that ${f.law}.`,
  faithDeepened: (f, x) => `After ${x.short(f.target)} died, ${x.short(f.actor)} turned to the gods harder than before.`,
  faithLost: (f, x) => `After ${x.short(f.target)} died, ${x.short(f.actor)} stopped going to the shrine.`,
  friendsForLife: (f, x) => `${x.a} and ${x.short(f.target)}, who had come through it together, were friends for life.`,
  omenSeen: (f, x) => `At ${f.place}, ${f.what}.`,
  omenTrue: (f, x) => `People at ${f.place} remembered the omen: ${f.what}.`,
  strangeLights: (f, x) => `Lights were seen ${f.where} at ${f.place}, where the working had gone wrong.`,
  vanished: (f, x) => `${x.a} went out from ${f.place} one morning and did not come back.`,
  mysteryLooked: (f, x) => `${x.a} went to find out what was behind ${f.kind === 'omen' ? `the omen at ${f.place} (${f.what})` : f.kind === 'lights' ? `the lights at ${f.place}` : `the ` +
    `disappearance of ${x.short(f.who)}`}.`,
  foundAlive: (f, x) => `${x.a} found ${x.short(f.target)} ${f.how}.`,
  foundDead: (f, x) => `${x.a} found ${x.short(f.target)} dead, ${f.how}.`,
  mysteryExplained: (f, x) => `${x.a} found it was ${f.how}.`,
  mysteryDeepened: (f, x) => `${x.a} learned only that ${f.how}.`,
  mysteryUnsolved: (f, x) => `${x.a} found nothing, and no one ever knew.`,

  // world events and magic
  sicknessCame: (f, x) => `${U(f.what)} broke out at ${f.place}${f.via === 'hunger' ? ', among people weak with hunger' : f.via ? `, brought by ${f.via}` : ''}.`,
  diedOfSickness: (f, x) => `${x.a} died of ${f.what}.`,
  orphansTaken: (f, x) => `${x.a} took in ${f.n > 1 ? `the ${f.n} children` : 'the child'} of ${x.short(f.other)}.`,
  sicknessBlamed: (f, x) => `People at ${f.place} blamed ${x.short(f.target)} for ${f.what}.`,
  roadsClosed: (f, x) => `${x.a} closed the roads into ${f.place} against ${f.what}, and it did not come there.`,
  sicknessSpread: (f, x) => `${U(f.what)} spread from ${f.from} to ${f.place}.`,
  sicknessEnded: (f, x) => `${U(f.what)} burned itself out at ${f.place}${f.toll ? `; about ${n(Math.round(f.toll / 10) * 10)} people had died of it` : ''}.`,
  cureSought: (f, x) => `${x.a} set out to stop ${f.what} by ${f.how}.`,
  cureFound: (f, x) => `${x.a} found a way to stop ${f.what}, and it stopped.`,
  healerDied: (f, x) => `${x.a} caught ${f.what} from the sick and died of it.`,
  cureFailed: (f, x) => `${x.short(f.actor)}'s remedy did nothing against ${f.what}.`,
  flood: (f, x) => `${f.coastal ? 'The sea came over' : 'The river rose over'} ${f.place}${f.lost >= 5 ? ` and about ${n(Math.round(f.lost / 10) * 10)} people were lost` : f.lost ?
    ' and a few people were lost' : ''}.`,
  drowned: (f, x) => `${x.a} drowned in the flood at ${f.place}.`,
  townFire: (f, x) => `Fire took ${f.street} at ${f.place}.`,
  fireHero: (f, x) => `${x.a} went back into the fire at ${f.place} and brought out ${f.saved} people.`,
  fireBlamed: (f, x) => `People at ${f.place} blamed ${x.short(f.target)} for the fire: ${f.how}, they said.`,
  rebuilt: (f, x) => `${x.a} had ${f.place} rebuilt after the ${f.kind}, ${f.better}.`,
  familiesMoved: (f, x) => `Families from ${f.place} moved to ${f.to} after the ${f.kind}.`,
  leaderBlamedFor: (f, x) => `${x.a} said openly that ${x.short(f.target)} had failed ${f.place} in the ${f.kind}.`,
  seaStorm: (f, x) => `A storm caught the boats of ${f.place} at sea; ${f.boats} did not come back.`,
  lostAtSea: (f, x) => `${x.a} was lost at sea in the storm.`,
  strangersArrived: (f, x) => `${U(f.who)} came to ${f.place}.`,
  strangersStayed: (f, x) => `${U(f.who)} stayed at ${f.place}${f.actor ? ` with ${x.short(f.actor)}'s leave` : ''}, and brought ${f.gift}.`,
  strangersHired: (f, x) => `${f.actor ? x.a : C(f.fac || 'the town')} took ${f.who} into service.`,
  strangersDriven: (f, x) => `${f.actor ? x.a + ' had' : 'The town had'} ${f.who} driven away from ${f.place}.`,
  workingHired: (f, x) => `${f.actor ? x.a : 'The town'} hired ${x.short(f.target)}, a mage of ${f.guild}, ${f.what}.`,
  workingWorked: (f, x) => `${x.short(f.actor)}'s working held: ${f.what.replace(/^to /, 'they had been asked to ')}, and it was done.`,
  wonderCame: f => { const s = WONDERS.find(z => z.key === f.key).came(f.place); return s[0].toUpperCase() + s.slice(1) + '. No mage had had a hand in it.'; },
  wonderEnded: (f, x) => { const s = WONDERS.find(z => z.key === f.key).ended(f.place, f.years); return s[0].toUpperCase() + s.slice(1) + (f.target ? `. ${x.short(f.target)} was the ` +
    `first` : '') + '.'; },
  contractDone: (f, x) => CONTRACTS[f.job][f.wrong ? 'wrongText' : 'didText'](f, { s: x.short, C }),
  contractPrice: (f, x) => CONTRACTS[f.job].priceText(f, { s: x.short, C }),
  workingPrice: (f, x) => `${require('./workings_jobs.js').find(z => z.id === f.k).price({ T: x.short(f.target) })}.`,
  workingFailed: (f, x) => `${x.short(f.actor)}'s working came to nothing.`,
  workingWentWrong: (f, x) => `${x.short(f.actor)}'s working at ${f.place} went wrong: ${f.how}.`,
  magesFeared: (f, x) => `${x.a} demanded ${f.demand}, after what ${x.short(f.target)} had done.`,
  mageFamed: (f, x) => `${x.a} was known all over the island for workings that held.`,
  workingFound: (f, x) => `${x.a}, a mage of ${f.guild}, found ${f.what}.`,
  workingSpread: (f, x) => `${U(f.what)}, found by ${x.short(f.actor)}, came into use.`,
  workingForbidden: (f, x) => `${C(f.fac)} forbade ${f.what}, found by ${x.short(f.actor)}.`,

  // cataclysms (goals_cataclysm.js)
  cataclysm: (f, x) => f.text,
  cataMakerDied: (f, x) => `${x.a} did not live through ${f.what}.`,
  cataLost: (f, x) => f.how === 'first' ? `${f.place} was the first place lost to ${f.what}.` : f.how === 'overrun' ? `${f.place} was overrun in ${f.what}${f.fled ?
    `; the survivors fled to ${f.fled}` : ''}.` : `${f.place} was ${f.how} in ${f.what}${f.fled ? `; the survivors fled to ${f.fled}` : ''}.`,
  cataStrike: (f, x) => { const c = U(f.creature || 'something'); const d = f.victim ? `; ${x.short(f.victim)} was among the dead` : '';
    return [`${c} came out of the lands lost to ${f.what} and fell on ${f.place}${d}.`, `${c} got over the walls of ${f.place} in the night${d}.`,
    `Herders outside ${f.place} were taken by ${f.creature || 'something'} from the lost lands${d}.`,
    `${f.place} lost people on the road to ${f.creature || 'something'} out of the lost lands${d}.`][(f.v || 0) % 4]; },
  cataWalls: (f, x) => `${C(f.fac)} raised higher walls at ${f.place} against ${f.what}.`,
  cataLaw: (f, x) => `${C(f.fac)} made it law at ${f.place} that ${f.law}.`,
  cataRefugeesTaken: (f, x) => `${C(f.fac)} took in survivors from ${f.from} at ${f.place}.`,
  cataRefugeesTurned: (f, x) => `${C(f.fac)} turned the survivors from ${f.from} away from the gates of ${f.place}.`,
  cataOrder: (f, x) => `${C(f.order)} was founded${f.place ? ' at ' + f.place : ''} to hold the line against ${f.what}.`,
  cataCult: (f, x) => `${x.a} began to preach that ${f.what} was a gift, and gathered ${f.cult}.`,
  cataRaiders: (f, x) => `Raiders preyed on ${f.place} in the hard years of ${f.what}.`,
  cataExodus: (f, x) => `About ${n2(f.count)} people of ${f.fac} gave up on the island after ${f.what} and left by sea.`,
  cataGuildFell: (f, x) => `${C(f.guild)} broke up when its mages found nothing answered them any more.`,
  cataDarkYear: (f, x) => `Another summer came without sun in ${f.what}.`,
  cataSilenceYear: (f, x) => [`Old charms were broken up for their silver at ${f.place} in the years of ${f.what}.`,
    `At ${f.place} the old warding-stones were pulled down for building stone, since they no longer warded anything.`,
    `Former mages at ${f.place} took up other trades; some could not bear it.`, `Children at ${f.place} were growing up who had never seen a spell worked.`][(f.v || 0) % 4],
  cataWrecked: (f, x) => `${U(f.what)}: ${f.how}, and ${f.place} lost about ${n2(f.lost)} people.`,
  cataDied: (f, x) => `${x.a} died in ${f.what}.`,
  cataChangedSpread: (f, x) => [`The change of ${f.what} reached ${f.place}.`, `The first of the changed were found in ${f.place}, hidden by their families.`,
    `${f.place} shut its gates when the change was seen in its streets, too late.`][(f.v || 0) % 3],
  cataChangedScattered: (f, x) => `${C(f.fac)} could not hold together; the changed scattered into the wild country.`,
  cataTheocracy: (f, x) => `${x.a} ruled ${f.place} in the god's name, as ${f.fac}.`,
  cataHeresy: (f, x) => `${C(f.fac)} refused the rites of ${f.tfac}, and were called heretics for it.`,
  cataSurfaced: (f, x) => [`On a storm tide ${f.beast} rose out of the deep into the shallows off ${f.place}; for a few days it could be reached, and anyone brave enough could fight it.`,
    `${U(f.beast)} came up into the shallows off ${f.place} in a gale, close enough to be fought, and went back down when the sea calmed.`,
    `Fishers off ${f.place} saw ${f.beast} in the shallows after a great storm, the first time in years it could be reached.`][((f.y || 0) + (f.place || '').length) % 3],
  cataLured: (f, x) => f.won ? `At ${f.place}, ${f.fac} ${f.lure} to lure ${f.beast}; it landed on it, and before it could step away they brought it down.` : [`At ${f.place}, ${f.fac} ${f.lure} ` +
    `to lure ${f.beast}; it came, drank the working dry and stepped away, and about ${n2(f.dead)} were caught where the stone went wrong.`, `${U(f.beast)} landed on the lure ${f.fac} had set at ` +
      `${f.place}, but it stepped away before the blow fell; about ${n2(f.dead)} died in the warping.`, `The lure at ${f.place} held ${f.beast} only for a breath; ${f.fac} lost about ` +
        `${n2(f.dead)} people and it was gone again.`][(f.id || 0) % 3],
  cataBaited: (f, x) => f.won ? `${C(f.fac)} dragged ${f.bait} into the shallows off ${f.place} to bait ${f.beast} up out of the deep; it rose to feed, and their boats and spears killed it ` +
    `there.` : [`${C(f.fac)} dragged ${f.bait} into the shallows off ${f.place} to bait ${f.beast} up; it rose, took the bait and about ${n2(f.dead)} of the hunters with it, and went back down.`,
      `Off ${f.place}, ${f.fac} baited ${f.beast} up with ${f.bait} and went at it with every boat they had. It broke the boats, killed about ${n2(f.dead)}, and sank away again.`,
        `${C(f.fac)} lured ${f.beast} into the shallows off ${f.place} with ${f.bait}, but it was too much for them: about ${n2(f.dead)} drowned, and it went back into the deep.`][(f.id || 0) % 3],
  cataBaitedOn: (f, x) => `${x.a} threw ${f.target ? x.t + ', a captive,' : f.what} into the water off ${f.place}, a town of ${f.tfac}; ${f.beast} rose there and tore the harbour apart.`,
  reliefPaid: (f, x) => f.how === 'credit' ? `${C(f.fac)} borrowed ${n(f.amount)} coin${f.lender ? ' from ' + f.lender : ''} to feed and rehouse the people after ${f.for}.` : [`${C(f.fac)} spent ` +
    `${n(f.amount)} coin on relief after ${f.for}.`, `${C(f.fac)} opened the treasury after ${f.for}: ${n(f.amount)} coin for food, timber and the homeless.`,
      `After ${f.for}, ${f.fac} paid ${n(f.amount)} coin to feed and rehouse those who had lost everything.`][(f.id || 0) % 3],
  reliefRefused: (f, x) => f.could ? (f.rich ? `${C(f.fac)} sent no help after ${f.for}, though the treasury was full; ${x.a} would not spend it, and the people did not forget.` : `${C(f.fac)} ` +
    `sent no help after ${f.for}; ${x.a} said the treasury could not spare it, and the people did not forget.`) : `${C(f.fac)} had nothing left to give after ${f.for}, and no one would lend; the ` +
      `people were left to fend for themselves.`,
  publicWorks: (f, x) => `${C(f.fac)} ${f.what}${f.how === 'credit' ? `, on ${n(f.amount)} coin borrowed${f.lender ? ' from ' + f.lender : ''}` : `, for ${n(f.amount)} coin`}.`,
  realmCourtUnpaid: (f, x) => `${C(f.fac)} could no longer pay for the court and the gifts that held ${f.what} together; the sworn houses noticed.`,
  landmarkBuilt: (f, x) => `${C(f.fac)} built ${/^[aeiou]/.test(f.what) ? 'an' : 'a'} ${f.what} at ${f.place}${f.how === 'credit' ? `, on ${n(f.amount)} coin borrowed${f.lender ?
    ' from ' + f.lender : ''}` : `, for ${n(f.amount)} coin`}.`,
  landmarkEnlarged: (f, x) => f.restored ? `${C(f.fac)} restored the ${f.what} at ${f.place} and made it larger than before, for ${n(f.amount)} coin.` : `${C(f.fac)} poured ${n(f.amount)} coin ` +
    `more into the ${f.what} at ${f.place}.`,
  landmarkGrand: (f, x) => f.old ? `The ${f.what} at ${f.place} had outgrown the one at ${f.old}; people began to call it ${f.name}.` : `People began to call the ${f.what} at ${f.place} ${f.name}.`,
  landmarkDamaged: (f, x) => `${U(f.name)} was damaged ${f.how}.`,
  landmarkRuined: (f, x) => `${U(f.name)} was ruined ${f.how}.`,
  landmarkRestored: (f, x) => `${C(f.fac)} restored ${f.name}, for ${n(f.amount)} coin.`,
  landmarkFormed: (f, x) => `At ${f.place}, ${f.how}. People call it ${f.name} now.`,
  cataHillAte: (f, x) => [`${U(f.what)}: it came to ${f.place} and ate the walls down to the footings, stone by stone.`,
    `It stood at ${f.place} for days, eating the walls; when it moved on, ${f.place} had none.`,
    `The walls of ${f.place} drew it in. It ate them and moved on.`][((f.y || 0) + (f.place || "").length) % 3],
  cataEnded: (f, x) => `${U(f.what)} was over: ${f.how}.`,
  cataBeastsGone: (f, x) => ({ rift: `When ${f.what} closed, the things that had come through it went with it, or fell still and rotted.`,
    risen: `When ${f.what} ended, the dead lay down where they stood.`, engines: `When ${f.what} ended, the engines stopped where they stood, and rusted.`,
    waking: `The Hill That Walks lay down and slept, and the land grew over it.` }[f.kind] || `The creatures of ${f.what} were seen no more.`),
  cataMagicBeastsDied: (f, x) => `In ${f.what}, the beasts that lived by magic sickened and died: ${f.beasts.join(', ')}.`,
  cataHeld: (f, x) => `The edge of ${f.zone || f.what} stopped moving${f.places && f.places.length ? ' at ' + f.places.slice(0,
    3).join(', ') : ''}${f.order ? `, where ${f.order} held the line` : ''}; it has not taken a town since.`,
  // great calamities (goals_calamity.js)
  greatStorm: (f, x) => `${U(f.what)} came in off the sea and struck ${f.places.join(', ')}.`,
  greatQuake: (f, x) => `${U(f.what)}: the ground shook under ${f.places.join(', ')}.`,
  stormStruck: (f, x) => `${f.place} lost about ${n2(f.lost)} people${f.boats ? ` and ${f.boats} boats` : ''} in ${f.what}.`,
  quakeStruck: (f, x) => `${f.place} lost about ${n2(f.lost)} people in ${f.what}${f.wallsFell ? ', and its walls came down' : ''}.`,
  diedInCalamity: (f, x) => `${x.a} died in ${f.what}.`,
  calamityRefugees: (f, x) => `About ${n2(f.count)} survivors of ${f.from} came to ${f.place} after ${f.what}.`,
  calamityBlamed: (f, x) => `${x.a} said ${f.what} was a judgement on ${f.realm ? 'the ' + f.title + ' and ' + f.realm : f.tfac}.`,
  // realms (goals_realms.js)
  realmVassalBroke: (f, x) => `${C(f.fac)} ${f.reason}, and no longer counted themselves part of ${f.what}.`,
  realmProvinceRose: (f, x) => `${x.a} led ${f.place} out of ${f.what}, and it became ${f.fac}: ${f.reason}.`,
  realmSeatMoved: (f, x) => `${U(f.what)} moved its seat from ${f.from} to ${f.place}.`,
  realmClaimantSplit: (f, x) => `${x.a} ${f.reason}, and took part of ${f.what} as ${f.fac}.`,
  realmSeatLost: (f, x) => `${C(f.fac)} lost ${f.place} to ${f.by || 'their enemies'} and held no town at all; ${f.what} lived on only in its ${f.title || 'ruler'}'s camp, for now.`,
  realmEnded: (f, x) => { const pl = /^the [\w' -]*(Lands|Isles|Holds|Marches|Kingdoms|Realms|Reaches)\b/.test(f.what); const W2 = pl ? 'were' : 'was';
    const r = f.reason || 'it had come apart'; const k = ((f.y || 0) + (f.what || '').length) % 4;
    return [`${U(f.what)} ${W2} no more: ${r}.`, `There was no ${f.title || 'ruler'} left to obey, and ${f.what} ${W2} only a name: ${r}.`, `${U(f.what)} came apart for good. ${U(r)}.`,
      `No one at ${f.place} could call themselves ${f.title || 'its ruler'} any longer; ${f.what} had ended. ${U(r)}.`][k]; },
  // great works under the ground (goals_works.js)
  delveBegun: (f, x) => `${x.a} began ${f.what}, ${f.why}.`,
  delveDone: (f, x) => `${x.a} finished ${f.what}.`,
  delveUnfinished: (f, x) => `${U(f.what)} ${PLW(f.what)} left half-dug.`,
  delveCollapsed: (f, x) => `The diggings of ${f.what} fell in, and ${f.dead} workers died.`,
  guardiansMade: (f, x) => `${f.guild ? C(f.guild) + ', paid by ' + x.short(f.actor) + ',' : f.maker ? x.short(f.maker) + ', paid by ' + x.short(f.actor) + ',' : x.a} ${f.how === 'bound' ?
    'bound guardians of stone' : 'built guardian engines of bronze'} to keep ${f.what}.`,
  delveWrong: (f, x) => `A working went wrong inside ${f.what}, and its doors were sealed.`,
  delveSealedDead: (f, x) => `The sick of ${f.place} were carried down into ${f.what}, and the way was walled up behind them.`,
  delveFlooded: (f, x) => `The flood filled the lower halls of ${f.what}.`,
  delveTaken: (f, x) => `${C(f.fac)} took over ${f.what} when it took ${f.place}.`,
  delveLeft: (f, x) => `${U(f.what)} ${PLW(f.what)} left empty.`,
  delveKept: (f, x) => `${U(f.what)} passed to the builder's heir.`,
  delveSealed: (f, x) => `${U(f.what)} was sealed.`,
  delveSwallowed: (f, x) => `The wild took ${f.what} along with ${f.place}.`,
  delveSyndicate: (f, x) => `${C(f.guild)} quietly moved into ${f.what}.`,
  // ambitions
  workBegun: (f, x) => `${x.a} set out to build ${f.what} at ${f.place}.`,
  workPatron: (f, x) => `${x.a} put money into ${x.short(f.target)}'s ${f.what.replace(/^an? /, '')} when it ran short.`,
  workStalled: (f, x) => `Work on ${f.what} at ${f.place} stopped; ${x.short(f.actor)} had run out of money.`,
  workCollapsed: (f, x) => `${U(f.what)} that ${x.short(f.actor)} was building at ${f.place} fell, and ${f.dead} people died under it.`,
  greatWorkDone: (f, x) => `${x.a} finished ${f.what} at ${f.place}.`,
  searchBegun: (f, x) => `${x.a} began looking for ${f.what}.`,
  foundLost: (f, x) => `${x.a} found ${f.what}.`,
  searchDeath: (f, x) => `${x.a} died looking for ${f.what}.`,
  searchAbandoned: (f, x) => `${x.a} gave up looking for ${f.what}.`,
  expeditionLeft: (f, x) => `${x.a} set out for ${f.where}${(f.helpers || []).length ? ` with ${f.helpers.map(x.short).join(' and ')}` : ''}.`,
  expeditionLost: (f, x) => `Nothing more was heard of ${x.short(f.actor)}${(f.helpers || []).length ? ` and ${f.helpers.map(x.short).join(' and ')}` : ''}, who had gone to ${f.where}.`,
  expeditionWonder: (f, x) => `${x.a} came back from ${f.where} with ${f.wonder}${(f.lost || []).length ? `; ${f.lost.map(x.short).join(' and ')} did not come back` : ''}.`,
  newLandFound: (f, x) => `${x.a} came back from ${f.where} saying there was good land there, and no one living on it.`,
  expeditionBack: (f, x) => `${x.a} came back from ${f.where} with nothing to show for it.`,
  schoolFounded: (f, x) => `${x.a} began teaching ${f.art} at ${f.place} to anyone who would come.`,
  studentCame: (f, x) => `${x.a} came to learn ${f.art} from ${x.short(f.target)}.`,
  studentSurpassed: (f, x) => `${x.a} became better at ${f.art} than ${x.short(f.target)}, who had taught them.`,
  studentStrayed: (f, x) => `${x.a} used what ${x.short(f.target)} had taught them ${f.use}.`,
  schoolGrew: (f, x) => `${x.short(f.actor)}'s school of ${f.art} at ${f.place} grew; people came from other towns to learn.`,
  visionSeen: (f, x) => `${x.a} had a vision ${f.vision}.`,
  visionPreached: (f, x) => `${x.a} preached it at ${f.place}; about ${f.followers} people listened.`,
  sectFounded: (f, x) => `${x.short(f.actor)}'s followers, about ${f.followers}, became a sect of their own at ${f.place}.`,
  heresyDenounced: (f, x) => `${x.a} denounced ${x.short(f.target)}'s preaching as a lie.`,
  prophetDriven: (f, x) => `${x.a} had ${x.short(f.target)} driven out of ${f.place}.`,
  prophetMocked: (f, x) => `People at ${f.place} laughed at ${x.short(f.actor)}'s vision, and it was forgotten.`,
  secretLove: (f, x) => `${x.a} and ${x.short(f.target)} fell in love, though their houses were at odds.`,
  loveForbidden: (f, x) => f.actor === f.target ? `${x.short(f.target)} was kept from ${x.short(f.other)}.` : `${x.a} forbade ${x.short(f.target)} to see ${x.short(f.other)} again.`,
  vowedAlone: (f, x) => `${x.a} swore never to marry anyone but ${x.short(f.other)}.`,
  lateLetter: (f, x) => `Years later a letter came to ${x.short(f.target)} from ${x.short(f.actor)}.`,
  pilgrimsCame: (f, x) => `Pilgrims began coming to ${f.what}, found by ${x.short(f.target)}.`,
  findClaimed: (f, x) => `${x.a} claimed what ${x.short(f.target)} had found: ${f.what} was theirs by right, they said.`,
  routeOpened: (f, x) => `${U(f.what.replace(/, lost since the founding/, ''))}, found by ${x.short(f.actor)}, was in use again.`,
  settlersLeft: (f, x) => `About ${f.count} people followed ${x.short(f.actor)} to settle ${f.where}.`,
  colonyThrives: (f, x) => `Word came that the settlers in ${f.where} were doing well.`,
  colonyStruggles: (f, x) => `Word came that the settlers in ${f.where} were going hungry.`,
  colonySilent: (f, x) => `No more word came from the settlers in ${f.where}.`,
  sectSpread: (f, x) => `The sect begun by ${x.short(f.actor)} spread to ${f.to}.`,
  sectSplit: (f, x) => `${x.a} broke with ${x.short(f.target)} and took half the sect with them.`,
  sectFaded: (f, x) => `The sect at ${f.place} dwindled after its founder was gone.`,
  mournersBlamed: (f, x) => `${x.a}, who had lost kin when ${f.what} fell, blamed ${x.short(f.target)} for it.`,

  // ripples: consequences of things other than wrongs
  craftRival: (f, x) => `${x.a} saw what ${x.short(f.target)} had made and swore to make better ${f.craft}.`,
  craftOutdone: (f, x) => `${x.a} made ${f.craft} finer than ${x.short(f.target)}'s, and people at ${f.place} said so.`,
  craftRivalFailed: (f, x) => `${x.a} spent a fortune trying to outdo ${x.short(f.target)} at ${f.craft}, and failed.`,
  apprenticed: (f, x) => `${x.a}, still young, went to learn ${f.craft} from ${x.short(f.target)}.`,
  mastered: (f, x) => `${x.a} finished learning ${f.craft} from ${x.short(f.target)}${f.away ? ` and set up on their own at ${f.place}` : ''}.`,
  masterQuarrel: (f, x) => `${x.a} quarrelled with ${x.short(f.target)}, who had taught them ${f.craft}, and left without a master's blessing.`,
  commissioned: (f, x) => `${x.a} sent to ${x.short(f.target)} for a piece of ${f.craft}.`,
  commissionDone: (f, x) => `${x.a} finished ${/^the /.test(f.craft) ? '' : 'the '}${f.craft} for ${x.short(f.target)} and was well paid.`,
  commissionFailed: (f, x) => `${x.a} never finished ${/^the /.test(f.craft) ? '' : 'the '}${f.craft} for ${x.short(f.target)}, who did not forget it.`,
  marketFounded: (f, x) => `A market grew up at ${f.place}, where ${f.what} had made the way easier.`,
  festivalFounded: (f, x) => `${x.a} began ${f.fest} at ${f.place}, held every year since.`,
  festivalChampion: (f, x) => `${x.a} was named champion of ${f.fest} at ${f.place}.`,
  settlersCame: (f, x) => `About ${f.count} people came to settle at ${f.place}, drawn by its new well-house.`,
  followedVentureWon: (f, x) => `${x.a} followed ${x.short(f.target)} into the same trade and did well by it.`,
  followedVentureLost: (f, x) => `${x.a} put all the coin they had into the trade that had made ${x.short(f.target)} rich, and lost it.`,
  craftPatron: (f, x) => `${x.a} took ${x.short(f.target)} under their roof to work at ${f.craft}.`,
  estateSold: (f, x) => `${x.a} had to sell land to pay what was owed.`,
  wentAway: (f, x) => `${x.a}, child of ${x.short(f.target)}, went ${f.where} to seek a fortune.`,
  diedAbroad: (f, x) => `Word came that ${x.short(f.actor)}, who had gone ${f.where}, had died there.`,
  cameBack: (f, x) => `${x.a} came back from ${f.where.replace(/^(over|to|into|along) (the )?/, 'the ')}${f.rich ? ', rich' : ` with ${f.brought}`}.`,
  newWaySpread: (f, x) => `${C(f.fac)} took up ${f.what}, which ${x.short(f.actor)} had brought them.`,
  newWayRefused: (f, x) => `${C(f.fac)} would have nothing to do with ${f.what}, which ${x.short(f.actor)} had brought them.`,
  favourRepaid: (f, x) => `${x.a} repaid an old kindness to ${x.short(f.target)}, sending ${f.how === 'grain' ? 'grain' : 'men and a roof'} when it was needed.`,
  friendshipSworn: (f, x) => `${x.a} and ${x.short(f.target)} swore friendship.`,
  stoodBy: (f, x) => `${x.a} stood by ${x.short(f.target)}, a sworn friend, when it mattered.`,
  tradePact: (f, x) => `Through the marriage of ${x.short(f.actor)} and ${x.short(f.target)}, ${f.fac} and ${f.tfac} agreed to trade freely.`,
  customsQuarrel: (f, x) => `${x.a} and ${x.short(f.target)} quarrelled over whether their children would be raised in the ways of the ${f.ofPeople}.`,
  siblingsQuarrel: (f, x) => `${x.a} would not speak to ${x.short(f.target)} over the dividing of their parent's land.`,
  siblingsReconciled: (f, x) => `${x.a} and ${x.short(f.target)} made up their quarrel over their parent's land.`,
  estateDivided: (f, x) => `${x.short(f.of)}'s land was divided between ${x.short(f.actor)} and ${x.short(f.target)}${f.fair ? '' : ', and not evenly'}.`,
  memorialRaised: (f, x) => `${x.a} raised ${f.what} for ${x.short(f.target)}.`,
  granaryOpened: (f, x) => `In the hungry year the granary ${x.short(f.actor)} had built at ${f.place} was opened, and it fed ${f.fac}.`,
  newCropTried: (f, x) => `${x.a} tried ${f.crop} after the bad harvest.`,
  familyLeft: (f, x) => `The household of ${x.short(f.actor)} left ${f.place} for ${f.to} after the hungry year.`,
  harvestRite: (f, x) => `${x.a} began a new rite for the harvest at ${f.place}.`,
  songMade: (f, x) => `People began singing ${f.song} about ${x.short(f.target)}.`,
  fameWon: (f, x) => `${x.a}, who had grown up on the song about ${x.short(f.target)}, ${f.how}.`,
  fameLost: (f, x) => `${x.a} went looking for the kind of fame ${x.short(f.target)} had, and ${f.dead ? 'did not come back' : 'came back with nothing'}.`,
  metAtFeast: (f, x) => `${x.a} and ${x.short(f.target)} met at a feast.`,






  // new relics
  relicMade: (f, x) => `${U(f.relic)} came into the world, ${f.how}${f.holderFac ? '; ' + f.holderFac + ' kept it' : ''}. Folk said ${f.power}.`,
  relicFound: (f, x) => `${x.a} found ${f.relic} inside the zone${f.lost ? ', lost there when its town was swallowed' : ''}, and brought it out.`,
  relicCurse: (f, x) => `${x.t}, who held ${f.relic}, came to a bad end at ${f.place}, as folk had said its holders would${f.seal ? `; ${f.fac} sealed it away where no one would find it` : ''}.`,
  relicUsed: (f, x) => `${x.a} set ${f.relic} in the place of one of the things the working needed.`,
  // hosts, realms and coalitions
  hostRaised: (f, x) => `${x.a} raised a host of about ${n2(f.count)} from the lands around ${f.place}${f.companions
    && f.companions.length ? ', with ' + J(f.companions) + ' at their side' : ''}, and broke from ${f.from}. They called themselves ${f.fac}.`,
  realmFounded: (f, x) => `${x.a} led about ${n2(f.count)} people onto the empty land at ${f.place}${f.companions
    && f.companions.length ? ', with ' + J(f.companions) : ''}, and founded ${f.fac} there.`,
  coalitionFormed: f => `${U(J(f.members))} banded together against ${f.tfac}, ${f.reason}${f.hero ? `; ${f.hero} stood with them` : ''}.`,
  coalitionEnded: f => `The league against ${f.tfac} broke up${f.how === 'gone' ? `: ${f.tfac} was no more` : f.how === 'tired' ? ', worn out by years of war' : `: ${f.tfac} had been cut back`}.`,
  hostBattle: (f, x) => `${U(J(f.members))} brought ${f.tfac} to battle${f.place ? ' near ' + f.place : ''}; ${f.win ? 'the host was broken' + (f.vDies ?
    ' and ' + f.snap.target.name + ' was killed' : '') : 'the host held'}.`,
  hostScattered: f => `${U(f.tfac)} scattered; its people went home${f.leaderAlive ? ', and its leader fled back to the hills' : ''}.`,
  // great workings
  workingBegun: (f, x) => f.side === 'hero' ? `${x.a} set out to work ${f.name}, to ${f.what}.` : `In secret, ${x.a} began gathering what ${f.name} needs, to ${f.what}.`,
  componentGot: (f, x) => ({ relic: `${x.a} took ${f.relic || 'an old relic'}${f.target ? ' from ' + x.t : ''}.`,
    beastHeart: f.heart ? `${x.a} and their company killed ${f.heart} at ${f.place} and cut out its heart.` : `${x.a} dug up the heart they had kept, salted, from an old kill.`,
    barrow: `${x.a} went into ${f.place ? 'the edge of the zone past ' + f.place : 'the zone'} and came back carrying its earth.`,
    blood: `${x.a} got close enough to ${x.t} to draw blood, and was gone before the guards came.`, life: `${x.a} killed ${x.t}: a life given up for a working.`,
    field: `${x.a} walked the battlefield at ${f.place} by night.`, blessing: `${x.a} knelt at the grave of a hero at ${f.place}.` })[f.comp],
  componentMissed: (f, x) => f.selfCost ? `${f.snap.actor.name} died seeking ${f.compName}.` : f.costName ? `${x.short(f.actor)}'s search for ${f.compName} cost the life of ${f.costName}.` : null,
  workingKnown: (f, x) => f.side === 'hero' ? null : `Word spread that ${x.a} was gathering what ${f.name} needs (${f.have.join(', ')}), to ${f.what}.`,
  workingPerform: (f, x) => `${x.a} began ${f.name} at ${f.place}; it would take ${f.seasons} seasons inside the circle.`,
  workingAbandoned: (f, x) => `${x.a} gave up on ${f.name}.`,
  workingBacklash: (f, x) => `${U(f.name)}, worked by ${x.a} at ${f.place}, went wrong; ${f.dies ? f.snap.actor.name + ' died in it' : f.snap.actor.name + ' lived'}, and ${f.scar ?
    f.zone + ' burst out over the land around ' + f.place : 'the land around ' + f.place + ' was left half dead'}.`,
  workingDone: (f, x) => { const a = x.a, n = f.snap.actor.name; switch (f.kind) {
    case 'longNight': return `${a} finished the Long Night at ${f.place}: for a season the dead of the land around it walked. About ${n2(f.dead)} people died${f.hit
      && f.hit.length ? ' among ' + J(f.hit) : ''}${f.victim ? ', ' + f.victim + ' among them' : ''}.`;
    case 'crownBinding': return `${a} finished the Crown-Binding: ${f.ruler || 'the leader'} of ${f.tfac} now did ${n}'s bidding.`;
    case 'deathAside': return `${a} finished the Death Set Aside at ${f.place}, and sealed their death in a vessel there.`;
    case 'bindLegend': return f.beast ? `${a} finished the Binding: ${f.beast} now hunted where ${n} sent it.` : `${a} finished the Binding, but the beast it was meant for was already gone, and ` +
      `it bound nothing.`;
    case 'callWinter': return `${a} finished the Calling of Winter at ${f.place}; the next harvest failed across the island.`;
    case 'tremor': return `${a} finished the Great Tremor, and the walls of ${f.place2} fell.`;
    case 'greatWard': return `${a} finished the Great Ward at ${f.place}; ${f.zone || 'the zone'} would not cross it for a hundred years${f.dies ? '. It took ' + n + "'s life" : ''}.`;
    case 'turning': return `${a} finished the Turning at ${f.place}: the land came back out of the zone, empty and waiting to be settled${f.dies ? '. It took ' + n + "'s life" : ''}.`;
    case 'unbinding': return `${a} finished the Unbinding: ${f.freed || 'what was bound'} was free of ${f.villain || 'its binder'}.`;
    } return null; },
  workingStopped: (f, x) => `${x.a}${f.party
    && f.party.length ? ', with ' + J(f.party) + ',' : ''} went to ${f.place} to stop ${f.name}${f.stage === 'perform' ? ' in the middle of the working' : ' before it could begin'}: ${f.win ?
      'they broke it, and ' + f.snap.target.name + (f.villainDies ? ' was killed' : ' fled') : 'they were beaten back'}${f.fallen && f.fallen.length ? '; ' + J(f.fallen) + (f.fallen.length > 1 ?
        ' were' : ' was') + ' killed' : ''}.`,
  bindingEnded: f => `${C(f.tfac)} were free of the Crown-Binding when the binder died.`,
  beastUnbound: (f, x) => `The binding on ${f.beast} broke${f.turned ? `, and it turned on ${x.a} and killed them` : ''}.`,
  deathCheated: (f, x) => `${x.t} should have died at ${f.place}, but did not. Folk whispered that their death was kept somewhere else.`,
  vesselHunt: (f, x) => f.ok ? `${x.a}${f.party
    && f.party.length ? ', with ' + J(f.party) + ',' : ''} found the vessel holding the death of ${x.t} at ${f.place} and broke it.` : `${x.a} searched ${f.place} for the vessel holding the death ` +
      `of ${x.t}, and did not find it.`,
  // legends and their bonds
  ascended: (f, x) => { const SRC = { relic: 'the old relic they carried', beast: 'the beasts they had brought down', war: 'holding the walls', duel: 'the duels they had won',
    rescue: 'the captives they had brought home', faith: 'tending the hungry and the sick', rite: 'holding back the zone', kill: 'the people they had killed',
    kinslaying: 'the blood of their own kin', usurp: 'seizing a seat by murder', bandit: 'robbing the roads', burn: 'burning villages', conquest: 'taking towns',
    feed: 'setting beasts on their neighbours', graves: 'robbing the dead', dark: 'their dark workings', zeal: 'forcing their faith on others', cruelty: 'their cruelty' };
    const why = (f.src || []).map(k => SRC[k]).filter(Boolean); const W2 = why.length > 1 ? why[0] + ', and for ' + why[1] : why[0];
    const fa = f.snap.actor ? ' (' + f.snap.actor.faction.replace(/^the /, '') + ')' : '';
    return `${f.oldName}${fa} was now known across the island as ${f.epithet}${why.length ? ', ' + (f.kind === 'hero' ? 'famed for ' : 'feared for ') + W2 : ''}${f.againstName ?
      `; folk said ${f.kind === 'hero' ? 'they had risen against' : 'they had risen to answer'} ${f.againstName}` : ''}.`; },
  bondSworn: (f, x) => `${x.a} swore to follow ${f.snap.target.name}.`,
  bondLove: (f, x) => `${f.snap.actor.name} and ${x.t} fell in love${f.across ? `, though ${f.snap.actor.name} was of ${f.snap.actor.faction} and ${f.snap.target.name} of ` +
    `${f.snap.target.faction}` : ''}.`,
  bondRival: (f, x) => f.against ? `${f.snap.actor.name} and ${f.snap.target.name} became sworn enemies.` : f.villain ? `${x.a} swore to see ${f.snap.target.name} brought down.` : `${x.a}, who ` +
    `resented the fame of ${f.snap.target.name}, became their rival.`,
  rivalReconciled: (f, x) => `${x.a} and ${f.snap.target.name} put their rivalry aside, and ${f.snap.actor.name} swore to follow them.`,
  rivalClash: (f, x) => { const w = f.winner === f.actor ? f.snap.actor.name : f.snap.target.name, l = f.winner === f.actor ? f.snap.target.name : f.snap.actor.name;
    return `${x.a} and ${x.t} met at ${f.place} as rivals; ${w} ${f.dead ? 'killed ' + l : 'got the better of ' + l}.`; },
  bondTorn: (f, x) => `With ${f.ofac} and ${f.tfac} at odds, ${x.a} had to choose between their own people and ${f.snap.target.name}: ${f.choice === 'stay' ?
    'they stayed at ' + f.snap.target.name + "'s side" : f.choice === 'home' ? 'they went home' : 'they chose their own people, and turned on ' + f.snap.target.name}.`,
  betrayed: (f, x) => `${x.a} betrayed ${x.t}${f.dead ? ' and killed them' : ', who barely escaped with their life'}.`,
  loversParted: (f, x) => `${x.a} and ${x.t} were forced apart by the feud between their sides.`,
  heroFell: (f, x) => `After the killing of ${x.t}, ${f.snap.actor.name.replace(' ' + f.now, '')} ${f.old} turned to vengeance and cruelty, and came to be called ${f.now}.`,
  legendDied: (f, x) => { const nm = f.snap.target ? f.snap.target.name : x.t;
    const hero = ['A shrine grew up where they were buried at ' + f.place, 'Their cairn at ' + f.place + ' became a place where people left offerings',
    'Songs about them were sung at ' + f.place + ' for generations'][f.mark || 0], vil = ['Folk would not go near their grave at ' + f.place,
    'Their bones were burned and scattered so they could not rest at ' + f.place, 'Mothers at ' + f.place + ' used their name to frighten children'][f.mark || 0];
    const mem = f.kind === 'hero' ? hero : vil;
    const how = f.how === 'beast' ? ' was killed by a beast' : f.byName ? ' was killed by ' + f.byName : f.how === 'age' ? ' died of old age' : f.how === 'illness' ?
      ' died of an illness' : f.how === 'raid' ? ' died in a raid' : f.how === 'rescue' ? ' died during a rescue' : f.how === 'zone' ? ' died inside ' + (f.zone ||
        'the zone') : f.how === 'working' ? ' died in the working they had finished' : f.how === 'backlash' ? ' died when a working went wrong' : f.how === 'curse' ?
          ' came to a bad end' : ' died at ' + f.place;
    const told = ['beast', 'killed', 'backlash', 'working', 'curse', 'secret'].includes(f.how); /* the death itself was already told */
    if (told) return f.kind === 'hero' ? ['A shrine to ' + nm + ' grew up where they were buried at ' + f.place + '.',
      'The cairn of ' + nm + ' at ' + f.place + ' became a place where people left offerings.',
      'Songs about ' + nm + ' were sung at ' + f.place + ' for generations.'][f.mark || 0] : ['Folk would not go near the grave of ' + nm + ' at ' + f.place + '.',
      'The bones of ' + nm + ' were burned and scattered so they could not rest at ' + f.place + '.', 'Mothers at ' + f.place + ' used the name of ' + nm + ' to frighten children.'][f.mark || 0];
    return `${nm}${how}. ${mem}.`; },
  legendHunt: (f, x) => `${x.a}${f.party.length ? ', with ' + (f.party.length > 1 ? f.party.slice(0,
    -1).join(', ') + ' and ' + f.party[f.party.length - 1] : f.party[0]) + ',' : ''} went after ${f.beast} at ${f.place}${f.win ? ' and killed it' : ' and was driven back'}${f.fallen.length ?
      `; ${f.fallen.join(' and ')} ${f.fallen.length > 1 ? 'were' : 'was'} killed` : ''}.${f.win ? TOLL(f) : ''}`,
  epithetChanged: (f, x) => `After that, folk stopped calling ${f.snap.actor.name.replace(' ' + f.now, '')} ${f.old} and called them ${f.now}.`,
  // the calamity
  calamity: f => `Beyond ${f.border.join(' and ')} lay ${f.zone}: ${f.desc}.${f.order ? ` ${C(f.order)} held the edge.` : ''}`,
  zoneSurge: f => `${C(f.creep)} surged out of ${f.zone}: ${f.text}.`,
  beastTurnedClaim: () => null,
  zoneNear: f => { const ps = f.places || [f.place]; const list = ps.length > 1 ? ps.slice(0, -1).join(', ') + ' and ' + ps[ps.length - 1] : ps[0];
    return f.stage === 5 ? `${C(f.creep)} crept close to ${list}; fields at the edge were lost.` : `${C(f.creep)} reached the walls of ${list}.`; },
  swallowed: f => `${C(f.zone)} swallowed ${f.place}.${f.fac ? ` ${C(f.fac)} lost it; about ${n(f.lost)} of its people died or scattered${f.fled ? `, and the rest crowded into ` +
    `${f.fled}` : ''}.` : ''}`,
  orderBegs: f => { const J = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0];
    return `${C(f.order)} begged the lords for help holding back ${f.creep}: ${f.gave.length ? J(f.gave) + ' gave' : 'no one gave'}${f.refused.length ? `; ${J(f.refused)} refused` : ''}.`; },
  holdPaid: f => `${C(f.fac)} paid ${f.order} to hold ${f.creep} back from ${f.place}.`,
  holdBurn: f => `${C(f.fac)} ${/s$/.test(f.fac) ? f.text.replace(/\bits\b/, 'their').replace(/^sent /,
    'sent ') : f.text} ${f.place}${f.lost ? `; about ${n(f.lost)} people lost their homes to the fire` : ''}.`,
  riteHeld: (f, x) => `${x.a} performed ${f.rite} at ${f.place}, and ${f.creep} drew back.`,
  riteBacklash: (f, x) => `${x.a} died performing ${f.rite} at ${f.place}; the working turned on its caster.`,
  // beasts
  beastCame: f => `${U(f.beast)} ${f.lairWord} ${f.place}.`,
  legendCame: f => `${U(f.beast)} came: ${f.text}. ${({ seen: `It was first seen over ${f.place}`, under: `The cellars of ${f.place} became her nest`, sea: `It rose off ${f.place}`,
    woke: `It woke in the hills above ${f.place}`, zone: `It came out of ${f.zone} near ${f.place}` })[f.how] || `It made its lair at ${f.place}`}.`,
  legendWoke: f => `${U(f.beast)} woke again near ${f.place}.`,
  legendSlept: f => `${U(f.beast)} ${({ seen: 'was not seen again', under: 'went back down into the deep', sea: 'sank back into the deep water',
    woke: 'lay down in the hills and slept again', zone: 'went back into ' + f.zone })[f.how] || 'was not seen again'}, and nobody knew if it would return.${TOLL(f)}`,
  beastGone: f => `${U(f.beast)} was not seen again around ${f.place}.${TOLL(f)}`,
  beastNamed: f => `Folk around ${f.place} began to call ${f.beast.replace(/^an? /, 'the ')} "${f.name}".`,
  beastKill: (f, x) => f.song ? `${x.t} followed the song of ${f.beast.replace(/^a /,
    'the ')} out of ${f.place} and was not seen again.` : `${x.t} was killed by ${f.beast} at ${f.place}${f.raises ? ', and rose again among its dead' : ''}.`,
  beastOnRoad: (f, x) => f.dead ? `${x.a} was killed by ${f.beast} on the road to ${f.place}.` : `${x.a} turned back from the road to ${f.place}, which ${f.beast} had closed.`,
  beastTurned: f => `With ${f.fac} feeding it, ${f.beast.replace(/^a /, 'the ')} turned to hunting the land of ${f.tfac} at ${f.place}.`,
  beastFed: f => f.feed ? `${C(f.fac)} began ${f.feed} ${f.beast} near ${f.place}, to keep it from the rest of their land.` : f.fields ? `${C(f.fac)} began leaving fields unharvested for ` +
    `${f.beast} near ${f.place}, to keep it from the rest.` : f.sea ? `${C(f.fac)} began casting offerings into the sea for ${f.beast} off ${f.place}, to keep it from their boats.` : `${C(f.fac)} ` +
      `began leaving herds out for ${f.beast} near ${f.place}, to keep it from their fields.`,
  placeAbandoned: f => `${C(f.fac)} gave up the outlying farms of ${f.place} to ${f.beast}; about ${n(f.moved)} people moved away.`,
  beastHunted: (f, x) => /riftling/.test(f.beast
    || '') ? `${x.a} led ${f.fac} against ${f.beast} at ${f.place}, and they broke and vanished back into the Rift; they will come out again.` : `${x.a} led a hunt for ${f.fac} and killed ` +
      `${f.beast} at ${f.place}.${f.toll ? TOLL(f) : ''}`,
  beastHuntFailed: (f, x) => `${x.a} led a hunt for ${f.fac} against ${f.beast} at ${f.place} and failed${f.dead ? `; ${f.snap.actor.name} was killed` : ''}.`,
  beastChampion: (f, x) => `${f.byPerson ? x.t : C(f.fac)} paid ${x.a}${f.pardon ? ', an outlaw,' : ''} ${n(f.amount)} coin to kill ${f.beast}; ${f.snap.actor.name} ${f.win ?
    'did it' + (f.pardon ? ' and was pardoned' : '') : f.dead ? 'was killed trying' : 'failed'}.${f.toll ? TOLL(f) : ''}`,
  beastSlain: (f, x) => { const v = f.forKin && x.P(f.forKin);
    if (/riftling/.test(f.beast || '')) return `${x.a} fought ${f.beast} at ${f.place} until they broke and vanished back into the Rift${v ? `, for ${x.short(f.forKin)}` : ''}; they will come out ` +
      `again.`; return `${x.a} hunted down and killed ${f.beast} at ${f.place}${v ? `, which had killed ${x.short(f.forKin)}` : ''}.${f.toll ? TOLL(f) : ''}`; },
  beastSlayFailed: (f, x) => `${x.a} went after ${f.beast} at ${f.place} and ${f.dead ? 'was killed' : 'came back empty-handed'}.`,
  greatHunt: (f, x) => { const J = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1] : a[0]; const others = f.came.filter(c => c !== f.fac);
    return `${C(f.fac)} called a great hunt against ${f.beast}${others.length ? `; ${J(others)} came${f.refused.length ? ` but ${J(f.refused)} would not` : ''}` : f.refused.length ?
      `; ${J(f.refused)} would not come` : '; no one else came'}. ${f.win ? `They killed it at ${f.place}` : 'It broke the hunt'}${f.fallenNames.length ? `; ${f.fallenNames.length > 1 ?
        f.fallenNames.slice(0, -1).join(', ') + ' and ' + f.fallenNames[f.fallenNames.length - 1] + ' were' : f.fallenNames[0] + ' was'} killed` : ''}.${f.win && f.toll ? TOLL(f) : ''}`; },
  lesserNoticed: f => `${U(f.beast)}${f.fromZone ? ` came out of ${f.zone} and` : ''} began preying on herds and travellers around ${f.place}.`,
  townEmptying: f => `${f.share >= .5 ? 'Half' : 'A quarter'} of the people of ${f.place} had fled ${f.beast} or been taken by it.`,
  greatHuntUnanswered: f => `${C(f.fac)} called a great hunt against ${f.beast}, but no one would come.`,
  wallsCracked: f => `${U(f.beast)} walked past ${f.place}, and its walls cracked.`,
  sacredSlain: f => `The ${f.people} of ${f.tfac} called the killing of ${f.beast}${f.paid ? ', paid for by ' + f.fac + ',' : ' by ' + f.fac} a crime against the old ways.`,
  // grain and money
  grainDear: f => f.region ? `Grain grew dear in the ${f.region} of the island: ${n(f.price)} coin a month's ration, while other quarters had it cheaper.` : `Grain prices rose across the island ` +
    `to ${n(f.price)} coin a month's ration.`,
  grainTerms: f => `${C(f.fac)} would sell grain to ${f.tfac} only if they first settled ${f.for.replace(/^(\d+): (.*)$/, (m, y,
    t) => /^the [\w-]+ (of|on|at|in|from|against)\b|^the (taking|killing|raid|attack|theft|death|burning|loss|seizure|forgery|split|insult|exile)\b/i.test(t) ?
      `${t} in ${y}` : /^an? [\w-]+ \w+$/.test(t) || /^an? (unpaid|old|broken)\b/.test(t) ? `${t.replace(/^an? /, 'the ')} of ${y}` : `the time in ${y} when ${t}`)} (${f.what}${f.amount ?
        ' of ' + n(f.amount) + ' coin' : ''}); ${f.tfac} ${f.agreed ? 'agreed' : 'refused'}.`,
  grainOnCredit: f => `${C(f.fac)} bought grain from ${f.tfac}${f.amount > 0 ? `, ${n(f.amount)} coin of it on credit` : ''}.`,
  loanMade: f => `${C(f.fac)} lent ${f.tfac} ${n(f.amount)} coin.`,
  debtCalled: f => `${C(f.fac)} called in ${f.what} from ${f.tfac}: ${n(f.amount)} coin, with the interest.`,
  debtPaid: (f, x) => `${x.a} paid off a debt of ${n(f.amount)} coin to ${f.tfac}.`,
  debtServed: f => `${C(f.fac)} could not pay ${f.tfac} and sent warriors to serve them instead.`,
  debtWorked: (f, x) => `${x.a} could not pay a debt and went into service to ${x.short(f.target)}${f.people === 'Qotiro' ? ' as a bondservant' : ''}.`,
  debtDelayed: f => `${C(f.fac)} asked ${f.tfac} for more time on a debt, with a gift of ${n(f.amount)} coin; it was granted.`,
  debtDelayRefused: f => `${C(f.fac)} asked ${f.tfac} for easier terms on a debt; ${f.tfac} refused.`,
  debtHalved: f => `${C(f.tfac)} agreed to halve what ${f.fac} owed, to ${n(f.amount)} coin.`,
  debtPatron: f => `${C(f.tfac)} paid ${pos(f.fac)} debt of ${n(f.amount)} coin to ${f.ofac}; ${f.fac} now owed ${f.tfac} instead.`,
  fledDebt: (f, x) => `${x.a} fled a debt to ${f.tfac} rather than pay it.`,
  debtDefault: f => `${C(f.fac)} did not pay a debt of ${n(f.debt)} coin owed to ${f.tfac}.`,
  placeForDebt: f => `${C(f.fac)} took ${f.place} from ${f.tfac} in payment of a debt of ${n(f.amount)} coin.`,
  holdings: f => `${C(f.fac)} paid for new mills and markets.`,
  taxRaised: f => `${C(f.fac)} raised taxes.`,
  ventureWon: () => null, ventureLost: () => null,
  theft: (f, x) => `${x.t} was robbed of ${n(f.lootCoin)} coin${f.place ? ' at ' + f.place : ''}.`,
  theftFail: (f, x) => `${x.a} was caught trying to rob ${x.t}${f.place ? ' at ' + f.place : ''}.`,
  // raids for gain and for a name
  plunder: f => `${C(f.fac)} raided ${f.tfac} at ${f.place} and carried off ${[f.lootCoin >= 1 ? n(f.lootCoin) + ' coin in goods' : '',
    f.loot ? 'grain worth ' + n(f.loot * 12) + ' coin' : ''].filter(Boolean).join(' and ') || 'little worth the trouble'}.`,
  warFaded: f => `The fighting between ${f.fac} and ${f.tfac} died down without a peace.`,
  caughtOnRoad: (f, x) => `${x.a} was seen on the road to ${f.place} and turned back; ${f.warned ? C(f.warned) + ' were warned' : x.t + ' was warned' + (f.guarded ? ' and already on guard' : '')}.`,
  died: (f, x) => `${x.a} died${f.of === 'age' ? ' of old age' : ' of an illness'}${f.heir ? ', leaving the seat without its named heir' : ''}.`,
  plunderFail: f => `${C(f.fac)} raided ${f.tfac} at ${f.place} for plunder and was driven off.`,
  cattleRaid: (f, x) => `${x.a} led a raid on the herds of ${f.tfac} at ${f.place} and ${f.head ? `drove off ${n(f.head)} head of the herds, selling some along the way for ${n(f.lootCoin)} ` +
    `coin` : `came home with ${n(f.lootCoin)} coin's worth of Mossbacks`}.`,
  cattleRaidFail: (f, x) => `${x.a} led a raid on the herds of ${f.tfac} at ${f.place} and was beaten off${f.dead ? `; ${f.snap.actor.name} was killed` : ''}.`,
  // standing
  buildHall: (f, x) => `${x.a} paid for ${f.what}${f.place ? ' at ' + f.place : ''}.`,
  healed: (f, x) => `${x.a} tended the sick ${f.place ? 'at ' + f.place : 'among their own people'} through the hungry season.`,
  masterworkGift: (f, x) => `${x.a} gave ${f.what} to ${x.t}.`,
  founded: (f, x) => `${x.a} founded ${f.what}.`,
  // captives
  capture: (f, x) => `${C(f.fac)} seized ${x.t}${f.place ? ' at ' + f.place : ''}.`,
  captureFail: (f, x) => `${C(f.fac)} tried to seize ${x.t}${f.place ? ' at ' + f.place : ''} and failed.`,
  released: (f, x) => f.how === 'released by ruling' ? null : f.how === 'ransomed' ? `${C(f.fac)} paid ${n(f.amount)} coin to ${f.tfac} to free ${x.a}.` : f.how === 'exchanged' ?
    `${x.a} was exchanged for a captive held by ${f.fac}.` : f.how === 'rescued' ? null : `${C(f.tfac)} ${f.how === 'let go' ? `let ${x.a} go` : `set ${x.a} ` +
      `free`}${f.how === 'released by ruling' ? ' on an arbiter\'s ruling' : f.how === 'released in goodwill' ? ' as a gesture of goodwill' : ''}.`,
  rescued: (f, x) => `${C(f.fac)} rescued ${x.t} from ${f.tfac} at ${f.place}.`,
  rescueFailed: (f, x) => `${C(f.fac)} tried to rescue ${x.t} from ${f.tfac} at ${f.place} and failed${f.died ? `; ${f.snap.target.name} was killed in the attempt` : ''}.`,
  captiveRuling: (f, x) => `The arbiter ${x.short(f.actor)} told ${f.tfac} to release ${x.t}; ${f.tfac} ${f.accepted ? 'did' : 'refused'}${f.choice ? (f.accepted ? ', ' : ': ') + f.choice : ''}.`,
  bonded: (f, x) => `${C(f.fac)} kept ${x.t}, never ransomed, as a bondservant.`,
  // safety
  wallsBuilt: f => `${C(f.fac)} built higher walls at ${f.place}.`,
  alliance: f => `${C(f.fac)} and ${f.tfac} swore an alliance against ${f.ofac}.`,
  allianceRefused: f => `${C(f.fac)} asked ${f.tfac} for an alliance against ${f.ofac}; ${f.tfac} refused.`,
  swore: f => `${C(f.fac)} swore themselves to ${f.tfac} for protection, and paid for it.`,
  protectionRefused: f => `${C(f.fac)} and ${f.tfac} could not agree terms of protection.`,
  protectionAgreed: f => `${C(f.fac)} accepted the protection of ${f.tfac}, and paid for it.`,
  withdrew: f => f.coast && /Boat-Folk|Lines of/.test(f.fac) ? `${C(f.fac)} took to the boats from ${f.place
    || 'their shore'} and left little to take.` : [`${C(f.fac)} emptied the outlying farms around ${f.place || 'their town'} and brought the grain inside the walls.`,
    `${C(f.fac)} drove their herds up into the hills above ${f.place || 'their town'}, where raiders would not follow.`,
    `${C(f.fac)} pulled back into ${f.place || 'their town'} with what they could carry, and left little outside to take.`][f.id % 3],
  // tribute
  muster: f => `${C(f.fac)} mustered in the open ${f.what}.`,
  tributeAgreed: f => `${C(f.fac)} agreed to pay tribute to ${f.tfac}.`,
  tributeRefused: f => `${C(f.fac)} refused to pay tribute to ${f.tfac}.`,
  tributeStopped: f => `${C(f.fac)} stopped paying ${f.kind === 'protection' ? 'for the protection of' : 'tribute to'} ${f.tfac}.`,
  // food
  rationing: f => `${C(f.fac)} rationed food and seized stores from their own people.`,
  migration: f => `About ${n(f.count)} of ${f.fac} left their hungry land to live among ${f.tfac}.`,
  dispersed: f => f.tfac ? `${C(f.fac)} were too few to hold together; the last of them scattered among ${f.tfac}.` : `${C(f.fac)} were too few to hold together as a people; those left lived on ` +
    `as scattered households with no one to lead them.`,
  // power and seats
  rewarded: (f, x) => `${x.a} rewarded the leading houses of ${f.fac} with ${n(f.amount)} coin to keep their loyalty.`,
  purgeFailed: (f, x) => `${x.a} tried to outlaw ${x.t} and could not make it stick.`,
  appeased: (f, x) => `${x.a} lowered taxes and fed the people to quiet their anger.`,
  showOfStrength: (f, x) => `${x.a} mustered the retainers in the open and judged a case harshly, to show who ruled ${f.fac}.`,
  heirNamed: (f, x) => `${x.a} named ${x.t} heir to the seat of ${f.fac}.`,
  heirGuarded: (f, x) => `${x.a} set guards around ${x.t}, the named heir.`,
  fostered: (f, x) => `${x.a} sent ${x.t}, the heir, to be fostered among ${f.tfac}.`,
  omenArranged: () => null,
  omenClaim: (f, x) => `${x.a} declared that the omens had turned against ${x.t}; ${f.ok ? `${f.snap.target.name} lost the seat` : `the claim failed and ${f.snap.actor.name} was disgraced`}.`,
  urgedRevolt: (f, x) => `${x.a} met in secret with the leading houses of ${f.fac} against ${x.t}.`,
  rebellion: (f, x) => `${x.a} rose against ${x.t}${f.other !== f.actor ? ` in the name of ${x.short(f.other)}` : ''}; ${f.snap.target.name} was ${f.killed ? 'killed' : 'driven out'}.`,
  rebellionFailed: (f, x) => `${x.a} rose against ${x.t} and failed${f.dead ? `; ${f.snap.actor.name} was killed` : ''}.`,
  retainersTurned: () => null,
  retainersLoyal: (f, x) => `${x.a} tried to buy the guards of ${x.t}; they stayed loyal.`,
  palaceBlow: (f, x) => `${x.t} was killed by their own guards, bought by ${x.a}.`,
  dismissedByFaith: (f, x) => `${x.a} appealed to the priests of ${f.fac}, who declared ${x.t} unfit to rule; ${f.snap.target.name} lost the seat.`,
  appealRejected: (f, x) => `${x.a} appealed to the priests against ${x.t}; they would not act.`,
  rising: f => `The people of ${f.fac} rose against their rulers${f.place ? ' at ' + f.place : ''}; about ${n(f.dead)} died, and the leader was driven out.`,
  rebellionCrushed: f => `A rising among the people of ${f.fac}${f.place ? ' at ' + f.place : ''} was put down; about ${n(f.dead)} died.`,
  exiled: (f, x) => `${x.t} was exiled from ${f.fac}${f.tfac ? ' and went to ' + f.tfac : ''}.`,
  returned: (f, x) => `${x.a} came home to ${f.fac} from exile${f.how === 'pardoned' ? ', pardoned' : f.how === 'bought' ? ', having paid for it' : ', with armed men'}.`,
  pardoned: (f, x) => `${x.a} pardoned ${x.t}.`,
  pardonRefused: (f, x) => `${x.a} refused to pardon ${x.t}.`,
  boughtOff: (f, x) => `${x.a} paid ${x.t} to leave.`,
  buyOffRefused: () => null,
  secretRevealed: (f, x) => { const o = x.facts[f.about];
    const what = { killHidden: 'the secret killing of ' + (o.snap.target ? o.snap.target.name : 'someone'), theft: 'a theft from ' + (o.snap.target ? o.snap.target.name : 'someone'),
    affair: 'an affair with ' + (o.snap.target ? o.snap.target.name : 'someone'), hostage: 'the taking of ' + (o.snap.target ? o.snap.target.name : 'someone') + ' as a hostage',
    blameSpread: 'the false blame laid on ' + (o.snap.target ? o.snap.target.name : 'someone'), omenArranged: 'a false omen' }[o.verb] || 'a hidden deed';
    return `${x.a} revealed that ${o.snap.actor ? o.snap.actor.name : 'someone'} was behind ${what} in ${o.y}.`; },
  drivenOut: f => `${C(f.fac)} drove about ${n(f.count)} ${f.people === 'Tadoro' ? 'Ṭaḍoro' : f.people} newcomers out of their land${f.tfac ? ' to ' + f.tfac : ''}.`,
  lawsAgainst: f => `${C(f.fac)} passed laws against the ${f.people} newcomers.`,
  absorbed: f => `${C(f.fac)} gave the ${f.people} newcomers land and minor offices, and many settled among them for good.`,
  guarded: () => null,
  sentAway: (f, x) => `${x.a} sent ${x.t} away to safety among ${f.tfac}.`,
  sheltered: () => null,
  patronage: (f, x) => `${x.a} became a client of ${x.t}${f.how === 'marriage' ? ' through a marriage' : f.how === 'gifts' ? ' through gifts' : f.how === 'service' ?
    ' by lending men' : ', joined by ' + f.how}.`,
  defected: (f, x) => `${x.a.replace(/ \([^)]*\)$/,
    '')} left ${f.fac} for ${f.tfac}${f.how === 'openly' ? ', openly' : f.how === 'with something' && f.amount ? `, taking ${n(f.amount)} coin from the treasury` : ''}.`,
  travel: f => `${C(f.fac)} set out ${f.what}.`,
  foundedSettlement: f => `${C(f.fac)} founded ${f.place} in the hard country${f.near ? ' near ' + f.near : ''}.`,
  // justice and secrets
  proxyDuel: (f, x) => `${x.a} hired the duelist ${x.short(f.other)} to fight ${x.t}; ${f.died ? `the champion ${f.won ? 'won' : 'lost'}, and ${f.won ? f.snap.target.name : f.snap.other.name} ` +
    `died` : f.won ? `${x.t.replace(/ \(.*$/, '')} was beaten in front of everyone and lived with the shame` : `the champion was beaten, and the hirer was laughed at`}.`,
  proxyRefused: (f, x) => `${x.a} refused to face ${x.short(f.other)}, a duelist hired by ${x.t}.`,
  ruinDebt: (f, x) => `${x.a} called in the whole debt of ${n(f.amount)} coin owed by ${x.t}, all at once, to ruin them.`,
  inquiry: (f, x) => `The arbiter ${x.short(f.actor)} held an inquiry for ${x.t}${f.found ? ' and found the truth' : ' and found nothing'}.`,
  squeezed: (f, x) => `${x.a} seized ${x.t} and made them talk${f.talked ? '' : '; they said nothing'}.`,
  judged: (f, x) => `${x.a} judged ${x.t} for a deed now brought to light.`,
  apologyAccepted: f => `${C(f.fac)} apologized to ${f.tfac}${f.amount ? ' and paid ' + n(f.amount) + ' coin' : ''}; the feud was ended.`,
  apologyRefused: f => `${C(f.fac)} offered ${f.tfac} an apology; ${f.tfac} would not accept it.`,
  goodwill: f => !f.captives && !f.debts ? null : `${C(f.fac)} ${f.captives ? 'released their captives' : ''}${f.captives
    && f.debts ? ' and ' : ''}${f.debts ? 'forgave what was owed' : ''} as a gesture to ${f.tfac}.`,
  affair: () => null,
  affairKnown: (f, x) => `It became known that ${x.a} was having an affair with ${x.t}.`,
  apologizedPublicly: (f, x) => `${x.a} made a public apology to win back their good name.`,
  pilgrimage: (f, x) => `${x.a} made a pilgrimage in penance.`,
  hostage: (f, x) => `${x.a} seized ${x.t} and held them hostage.`,
  blackmail: (f, x) => f.paid ? null : `${x.t} refused to be blackmailed by ${x.a}.`,
  buriedEvidence: () => null,
  // objects
  objectTaken: f => `${C(f.fac)} carried off ${f.what} from ${f.tfac || 'its keepers'}${f.place ? ' at ' + f.place : ''}.`,
  objectSold: f => `${C(f.fac)} sold ${f.what} to ${f.tfac} for ${n(f.amount)} coin.`,
  objectNotSold: () => null,
  objectStolen: f => `${C(f.what)} was stolen${f.tfac ? ' from ' + f.tfac : ''}${f.place ? ' at ' + f.place : ''}.`,
  objectTheftFailed: f => `${C(f.fac)} were caught trying to steal ${f.what}${f.tfac ? ' from ' + f.tfac : ''}.`,
  objectRaidFailed: f => `${C(f.fac)} attacked ${f.tfac} at ${f.place} to take ${f.what} and were driven off.`,
  forgery: () => null,
  objectShown: f => `${C(f.fac)} showed ${f.what} in public.`, /* a copy when f.fake; the log keeps the truth */
  objectGiven: f => `${C(f.fac)} gave ${f.what} to ${f.tfac} in return for an old favour.`,
  objectRuling: (f, x) => `The arbiter ${x.short(f.actor)} heard ${pos(f.fac)} claim to ${f.what}, held by ${f.tfac}; ${f.ruling ? (f.accepted ? `${f.tfac} gave it up${f.choice ?
    ', ' + f.choice : ''}` : `the ruling went to ${f.fac}, but ${f.tfac} kept it${f.choice ? ': ' + f.choice : ''}`) : 'the claim failed'}.`,
  // faith
  converted: (f, x) => `${x.t} took up ${f.faith}, won over by ${x.a}.`,
  preached: () => null,
  leaderConverted: (f, x) => `${x.a}, who led ${f.fac}, took up ${f.faith}.`,
  rite: (f, x) => `${x.a} held a great rite of ${f.faith} at ${f.place}.`,
  castOut: (f, x) => `${x.a} cast ${x.t} out${f.faith ? ' for ' + f.faith : ''}.`,
  convertedByForce: (f, x) => `${x.a} made ${x.t} take up ${f.faith}.`,
  closedShrine: f => `${C(f.fac)} closed the shrines of ${f.faith} in their land.`,
  shrinesReopened: (f, x) => `${x.a} persuaded ${x.t} to reopen the shrines of ${f.faith}.`,
  shrineHeld: (f, x) => `${x.a} and armed followers reopened a shrine of ${f.faith} at ${f.place} by force.`,
  shrineLost: (f, x) => `${x.a} tried to reopen a shrine of ${f.faith} at ${f.place} by force and was beaten.`,
  // guilds
  joinedGuild: () => null,
  guildHired: (f, x) => `${C(f.fac)} hired ${f.guild} ${({ guard: 'to guard their herds against', escort: 'to escort their carts past', hold: 'to hold a crossing against',
    raid: 'to answer a raid by', ward: 'to ward their walls against', curse: 'to lift a curse they blamed on', truth: 'to read the truth out of a witness in their quarrel with',
    haunt: 'to clear a haunting from land they shared with' })[f.job] || 'against'} ${f.tfac}.`,
  guildRefused: (f, x) => `${C(f.fac)} offered ${f.guild} a fortune to turn on ${f.tfac}, who had hired them first; ${x.a} refused.`,
  guildFell: (f, x) => f.brawl ? `${x.t} of ${f.guild} was killed in a street fight with ${f.rival} at ${f.place}.` : `${x.t} of ${f.guild} was killed on a contract for ${f.fac} against ${f.tfac}.`,
  guildHallLost: (f, x) => `${C(f.rival)} lost its hall at ${f.place} to ${f.guild}, after ${x.a} won a contest against ${x.t}.`,
  guildCrime: (f, x) => { const h = f.vis === 'hidden';
    return [`${C(f.guild)} ${f.what}; the loss fell on ${f.tfac}${h ? ', who never learned who did it' : ''}.`,
    `${C(f.guild)} turned on ${f.tfac}: they ${f.what}${h ? ', and no one was caught' : ''}.`,
    `${C(f.tfac)} took the loss when ${f.guild} ${f.what}${h ? '; they never found out who' : ''}.`][(f.id || 0) % 3]; },
  guildHunt: (f, x) => `${C(f.fac)} paid ${f.guild} to hunt down ${f.quarry}'s people.`,
  guildClash: (f, x) => ({ poached: `${C(f.guild)} drew members away from ${f.rival} at ${f.place}.`, brawl: `People of ${f.guild} and ${f.rival} fought in the street at ${f.place}.`,
    undercut: `${C(f.guild)} took a contract from under ${f.rival} at ${f.place}.`,
    contest: `${x.a} of ${f.guild} challenged ${x.t} of ${f.rival} to a contest at ${f.place}, and the town took sides.` })[f.how],
  guildChallenge: (f, x) => `${x.a}, head of ${f.guild}, declared that only one ${f.guild.includes('Company') ? 'company' : 'guild'} could stand on the island, and that it would not be ${f.rival}.`,
  guildSplit: (f, x) => `${x.a} broke with ${x.t} and took the hall at ${f.place} out of ${f.rival}, calling it ${f.guild}.`,
  // the secret order
  joinedOrder: () => null, orderHides: () => null, orderPlaced: () => null, orderSteers: () => null,
  orderRumour: f => f.n ? `Talk of ${f.order} came back${f.place ? ' at ' + f.place : ''}: people said it was recruiting again.` : `Whispers spread of a hidden fellowship called ${f.order}.`,
  orderKnown: f => `${C(f.order)} became known: a sworn order hidden among the old houses.`,
  // land
  placeClaimed: f => `${C(f.fac)} claimed ${f.place} from ${f.tfac}${f.how === 'marriage' ? ' through a marriage into the house that held it' : f.how === 'settled' ?
    ', where their own people were now the most' : ''}; ${f.tfac} gave it up.`,
  claimDenied2: f => `${C(f.fac)} claimed ${f.place} from ${f.tfac}${f.how === 'marriage' ? ' through a marriage' : ''}; ${f.tfac} refused.`,
  spreadWord: f => [`${C(f.fac)} spread word at ${f.place} ${f.what}.`, `${C(f.fac)} set rumours going in ${f.place} ${f.what}.`,
    `Tales were told in the market at ${f.place} ${f.what}, put about by ${f.fac}.`][(f.id || 0) % 3],
  placeTurned: f => `The people of ${f.place} turned against ${f.tfac} and went over to ${f.fac}.`,
  placeStayed: () => null,
  deedRuling: (f, x) => `The arbiter ${x.short(f.actor)} heard ${pos(f.fac)} claim to ${f.placeName} on ${f.what}; ${f.forged ? 'the deed was found to be forged' : f.ruling ? (f.accepted ?
    `${f.tfac} gave it up${f.choice ? ', ' + f.choice : ''}` : `the ruling went to ${f.fac}, but ${f.tfac} refused${f.choice ? ': ' + f.choice : ''}`) : 'the claim failed'}.`,
  settlingOut: f => `${C(f.fac)} began to send their people to settle at ${f.place}, held by ${f.tfac}.`,
  // heroes and villains from the commons
  risen: (f, x) => { const who = { hero: 'a common soldier', captain: 'a common soldier', rebel: 'a commoner', bandit: 'a commoner', prophet: 'a common preacher', healer: 'a village healer',
    refugee: 'one of the newcomers' }[f.kind] || 'a commoner'; const what = f.why && f.why[0] ? f.why[0] : '';
    return f.kind === 'prophet' ? `${x.a}, ${who}, began to preach in the famine among ${f.fac}.` : f.kind === 'healer' ? `${x.a}, ${who}, became known for tending the starving of ` +
      `${f.fac}.` : f.kind === 'bandit' ? `${x.a}, ${who}, ${what}, and took to the hills as an outlaw.` : f.kind === 'rebel' ? `${x.a}, ${who}, ${what} and was given a seat on the council of ` +
        `${f.fac}.` : f.kind === 'refugee' ? `${x.a}, ${who}, ${what} and became their voice among ${f.fac}.` : `${x.a}, ${who}, ${what} and was raised to a place among the notables of ${f.fac}.`; },
  turnedBandit: (f, x) => `${x.a} turned bandit.`,
  /* hidden and quiet acts: shown when they come out, or in the private record */
  affair: (f, x) => `${x.short(f.actor)} began a secret affair with ${x.short(f.target)}.`,
  buriedEvidence: (f, x) => `${x.short(f.actor)} got rid of the evidence of what had been done.`,
  forgery: (f, x) => `${x.short(f.actor)} had a forgery of ${f.what} made.`,
  guarded: (f, x) => `${x.short(f.actor)} set a guard on ${x.short(f.target)}.`,
  joinedGuild: () => null, /* too routine for the timeline (about a hundred a world); the guild's member list keeps it */
  joinedOrder: (f, x) => `${x.short(f.actor)} was taken into ${f.order}${f.target ? ` by ${x.short(f.target)}` : ''}.`,
  orderHides: (f, x) => `${C(f.order)} hid ${x.short(f.target)}, the lost heir, from those who were looking.`,
  orderPlaced: (f, x) => `${x.short(f.actor)} saw ${x.short(f.target)}, one of ${f.order}, put into a seat.`,
  orderSteers: (f, x) => `${C(f.order)} used what they knew to bend ${x.short(f.target)} to their wishes.`,
  sheltered: (f, x) => `${x.short(f.actor)} sheltered ${x.short(f.target)} from ${x.short(f.other)}.`,
  banditRaid: (f, x) => (f.first || f.big) ? `${x.a} and an outlaw band ${f.first ? 'began robbing' : 'robbed'} travellers and stores of ${f.tfac} near ${f.place}, taking ${n(f.lootCoin)} ` +
    `coin.` : null,
  banditRepulsed: () => null,
  banditBroken: (f, x) => `${C(f.fac)} hunted down the outlaw ${x.t}${f.dead ? ' and killed them' : ' and took them prisoner'}.`,
  banditEscaped: (f, x) => `${C(f.fac)} went after the outlaw ${x.t}, who escaped.`,
  banditHired: (f, x) => `${C(f.fac)} pardoned the outlaw ${x.t} and took their band into service.`,
  banditDefiant: (f, x) => `${C(f.fac)} offered the outlaw ${x.t} a pardon for service; it was refused.`,
  prophetPreached: (f, x) => `${x.a} preached that ${f.faith} had turned from ${x.t}, and the people of ${f.fac} listened.`,
  oldThread: f => f.text,
  keepRaised: f => f.text, keepRebuilt: f => f.text, keepTurned: f => f.text, keepTaken: f => f.text, keepBurned: f => f.text, keepHeld: f => f.text, villageBurned: f => f.text,
    villageFounded: f => f.text, bandFormed: f => f.text, brokeAway: f => f.text, /* domains (goals_domains.js) */
  boundsWalk: f => f.moved ? [`When ${f.fac} walked their bounds in the spring, they found a boundary stone moved toward ${f.tfac}'s land, and said so loudly.`,
    `${C(f.fac)}'s spring walk of the bounds turned up a stone shifted a field's width onto their side of the line; they blamed ${f.tfac}.`,
    `At the walking of the bounds, the elders of ${f.fac} counted one stone short on the side facing ${f.tfac}.`][f.id % 3] : `${C(f.fac)} walked their bounds in the spring, as their custom is; ` +
      `every stone was where it should be.`,
  omen: (f, x) => `The priestesses read the hunger among ${f.fac} as an omen against ${x.a}.`,
};
// life goals: one sentence per outcome, filled from the fact
const LIFEFILL = (txt, f, x) => { const t = txt.replace(/\{a\}/g, x.a).replace(/\{A\}/g, x.short(f.actor)).replace(/\{t\}/g, f.target ? x.short(f.target) : 'them').replace(/\{o\}/g,
  f.other ? x.short(f.other) : 'them').replace(/\{p\}/g, f.place || 'home').replace(/\{w\}/g, f.what || 'it');
  return t.charAt(0).toUpperCase() + t.slice(1); };
for (const d of LIVES) for (const st of d.stages) for (const o of st.out) { if (o.text) module.exports[d.key + o.id] = (f, x) => LIFEFILL(o.text, f, x);
  if (o.alt) module.exports[d.key + o.id + 'Not'] = (f, x) => LIFEFILL(o.alt, f, x); }
{ const WW = require('./wants_words.js'); Object.assign(module.exports, WW.lines); WW.over(module.exports); }
// heroes and villains v2 (goals_workings.js cataclysm and answer workings; goals_legends2.js aims, fates and showdowns)
{ const M = module.exports; const base = { componentGot: M.componentGot, workingPerform: M.workingPerform, workingDone: M.workingDone };
  const died = (f, n) => f.dies ? `; it cost them their life` : '';
  base.workingBacklash = M.workingBacklash;
  Object.assign(M, {
    componentGot: (f, x) => ({
      seal: `${x.a} broke into ${f.sealOf
        || 'an old sealed place'} at ${f.place}, ${f.sealState === 'sealed' ?
          'long sealed, and carried off the stone that sealed it' : 'long abandoned, and carried off the old ward-stone from its door'}.`,
      mage: f.side === 'villain' ? `${x.a} made the mage ${x.t} serve them.` : `The mage ${x.t} agreed to help ${f.snap.actor.name}.`,
      lives: `Followers of ${x.a} killed a dozen people at ${f.place} in one night, for a working.`,
      envoy: `${x.a} sent a ship over the sea from ${f.place}, and it came back with an answer.`,
      silver: f.silverFrom ? `${x.a} robbed ${f.silverFrom} of a fortune in coin.` : `${x.a} set aside a fortune in coin.`,
      cataHeart: `${x.a} went in past ${f.place} and came back with ${f.compName}.`,
      high: `${x.a} lit a great fire on the heights above ${f.place}.`,
      changed: `${x.a} took blood from one of the changed at ${f.place}.`,
      song: f.songAt ? `${x.a} found the old stone-songs carved deep in ${f.songAt}, near ${f.place}, and learned them.` : `${x.a} learned the old stone-songs from the last who still remembered ` +
        `them.`,
    })[f.comp] || base.componentGot(f, x),
    workingPerform: (f, x) => f.kind === 'callFleet' ? `${x.a} sent the last word over the sea from ${f.place}; the war-house's ships were to come within ${f.seasons} ` +
      `seasons.` : base.workingPerform(f, x),
    workingDone: (f, x) => { const a = x.a, n = f.snap.actor.name; switch (f.kind) {
      case 'sealing': return f.ok ? `${a} finished the Sealing at ${f.place}${died(f, n)}.` : `${a} worked the Sealing at ${f.place}, but it did not hold; ${f.what} was only weakened for a while.`;
      case 'layToRest': return f.ok ? (f.sleep ? `${a} finished the Laying to Rest at ${f.place}, singing ${f.beast} toward sleep${died(f,
        n)}.` : `${a} finished the Laying to Rest at ${f.place}, and ${f.beast} died at last${died(f, n)}.`) : `${a} tried to lay ${f.beast} to rest at ${f.place}, and failed.`;
      case 'clearSky': return f.ok ? `${a} finished the Clearing of the Sky at ${f.place}; the ash began to thin.` : `${a} lit the great fires of the Clearing at ${f.place}, but the sky stayed dark.`;
      case 'cure': return f.ok ? `${a} finished the Cure at ${f.place}.` : `${a} tried the Cure at ${f.place}; it did not work.`;
      case 'kindling': return f.ok ? `${a} finished the Kindling at ${f.place}.` : `${a} tried to kindle magic again at ${f.place}, and nothing answered.`;
      case 'callingSong': return f.ok ? `${a} sang the Calling Song at ${f.place}, and ${f.beast} turned and followed the singing away from ${f.from}, out to ${f.to}, where it settled to eat the ` +
        `rock.` : `${a} sang the Calling Song at ${f.place}, but ${f.beast} would not follow.`;
      case 'sleepSong': return f.ok ? `${a} sang the Sleep-Song at ${f.place}, and ${f.beast} lay down where it stood and slept${died(f,
        n)}.` : `${a} sang the Sleep-Song at ${f.place}; ${f.beast} slowed, but did not sleep.`;
      case 'darkCalling': return f.place2 ? `${a} worked the Dark Calling, and ${f.beast} followed the singing from ${f.from} straight into ${f.place2}, a town of ${f.tfac}.` : `${a} worked the ` +
        `Dark Calling, but ${f.beast} did not answer.`;
      } return base.workingDone(f, x); },
    workingBacklash: (f, x) => f.pact ? (f.kind === 'callFleet' ? `${U(f.name)}, made by ${x.a}, came to nothing: the war-house kept the coin, and no ships came.` : `${U(f.name)}, worked by ` +
      `${x.a} at ${f.place}, broke apart before it was done, and nothing answered.`) : base.workingBacklash(f, x),
    workingOvertaken: (f, x) => f.why === 'taken' ? `${x.a} gave up on ${f.name}: ${f.what} had come without them.` : `${x.a} gave up on ${f.name}; it was no longer needed.`,
    hvCrownSeized: (f, x) => `${x.a} came to ${f.place} with ${n2(f.men)} followers while ${f.what} was breaking apart${f.target ? `, killed ${x.t},` : ''} and took the seat of the ${f.title} for ` +
      `themselves.`,
    hvCrownFailed: (f, x) => `${x.a} tried to take the seat of the ${f.title} of ${f.what} at ${f.place}, and was ${f.dies ? 'killed in the attempt' : 'driven off'}.`,
    hvGodKing: (f, x) => f.self ? `${x.a} declared at ${f.place} that the god who had answered them at ${f.at} in ${f.y0} had made them a god-king, and ${f.fac} were made to worship them.`
      : `${x.a} declared at ${f.place} that the god who had answered ${x.short(f.prophet)} at ${f.at} in ${f.y0} now spoke through them alone, and made ${f.fac} worship them as a ` +
        `god-king${f.theo ? `; ${f.theo} called it blasphemy and went to war` : ''}.`,
    hvWarlord: (f, x) => { const all = f.payers.concat(f.refusers);
      return `${x.a} offered ${J(all)} protection in the years of ${f.what}${f.creature
      && f.kind !== 'waking' ? ` against ${f.creature}` : ''}, for a share of every harvest. ${f.payers.length ? U(J(f.payers)) + ' paid' : ''}${f.payers.length
      && f.refusers.length ? '; ' : ''}${f.refusers.length ? J(f.refusers) + ' refused' : ''}.`; },
    hvWarlordRaid: (f, x) => `Men of ${x.a} burned the outlying farms of ${f.place} after ${f.fac} refused to pay.`,
    hvLeague: (f, x) => `${x.a} brought ${J(f.members.slice(1))} into a league with ${f.fac}, sworn to ${f.kind === 'fleet' ? `drive ${f.tfac} off the island` : f.kind === 'theocracy' ?
      `break ${f.tfac}, who ruled in the god's name` : `bring down ${f.tfac} and their god-king`}.`,
    hvExodus: (f, x) => `${x.a} led about ${n2(f.count)} people of ${f.fac}, who had lost ${f.from} to ${f.what}, onto the empty land at ${f.place}${f.companions
      && f.companions.length ? ', with ' + J(f.companions) : ''}, and settled them there.`,
    hvExodusSea: (f, x) => `${x.a} led about ${n2(f.count)} people of ${f.fac}, who had lost ${f.from} to ${f.what}, onto ships at ${f.place}${f.companions
      && f.companions.length ? ', with ' + J(f.companions) : ''}, to find new land over the sea. They were not heard from again.`,
    hvRealmRestored: (f, x) => `${x.a} brought ${J(f.members)} to swear to ${f.fac} at ${f.place}, and took up the title of ${f.title}, unused since ${f.old} fell in ${f.oldY}. The new realm was ` +
      `called ${f.what}.`,
    hvShowdown: (f, x) => { const hn = f.snap.actor.name, vn = f.snap.target.name;
      const who = { cata: `, who had brought ${f.what} about on purpose`, working: ', whose dark working was known across the island', godking: ', who called themselves a god-king',
      crown: ', who had taken a crown by murder' }[f.cause || f.why] || '';
      const out = f.winner === f.actor ? (f.dead ? `${hn} killed ${vn}` : `${hn} won, and ${vn} fled`) : (f.dead ? `${vn} killed ${hn}` : `${vn} won, and ${hn} barely escaped alive`);
      return `At ${f.place}, ${x.a}${f.party && f.party.length ? ', with ' + J(f.party) + ',' : ''} met ${x.t}${who}${who ? ',' : ''} face to face at last; ${out}.${f.fallen
        && f.fallen.length ? ` ${J(f.fallen)} ${f.fallen.length > 1 ? 'were' : 'was'} killed in the fighting.` : ''}`; },
  }); }
// villains tiers (goals_villains.js): local menaces, the notorious, and how they end
{ const M = module.exports; const C2 = s => (s || '').replace(/^t/, 'T'); const nmOf = (f, r) => (f.snap && f.snap[r] && f.snap[r].name) || 'someone';
  const ORIGIN = (f, x) => { const s = x.facts[f.src] || {}; const y = f.srcY; switch (f.origin) {
    case 'escaped': return `had slipped away when ${s.fac || 'their hunters'} came after them in ${y}`;
    case 'rising': return /^had (been a younger child|gone hungry|come home)/.test(f.srcWhy || '') ? f.srcWhy : f.srcWhy ? `${f.srcWhy.replace(/^escaped/, 'had escaped')} in ${y}`
      : `had got away from a crushed rising in ${y}`;
    case 'exileBandit': return `had been an exile with nothing, living off the roads since ${y}`;
    case 'exiled': return `had been exiled from ${f.srcFac || s.fac} in ${y}${f.srcWhy
      ? (/^(for|as|after|because|over)\b/.test(f.srcWhy) ? ' ' : /^the /.test(f.srcWhy) ? ' for ' : ', ') + f.srcWhy : ''}`;
    case 'castOut': return `had been cast out in ${y}${s.faith ? ' for ' + s.faith : ''}`;
    case 'judged': return `had been judged by ${s.actor ? x.short(s.actor) : 'their own people'} in ${y} for a deed brought to light`;
    case 'debt': return `had run from a debt${s.tfac ? ' owed to ' + s.tfac : ''} in ${y}`;
    case 'student': return `had turned what ${s.target ? x.short(s.target) : 'their teacher'} taught them ${s.use || 'to bad use'} in ${y}`;
    case 'syndicate': return [`had been caught out in ${y} doing the dirty work of ${f.guild} against ${s.tfac || 'a rival house'}`,
      `had done ${f.guild}'s jobs against ${s.tfac || 'a rival house'} until ${y}, when the work came to light`.replace(/s's /, "s' "),
      `had been one of the hands ${f.guild} used against ${s.tfac || 'a rival house'}, until it was found out in ${y}`][(f.id || 0) % 3];
    case 'grudge': return `had never forgiven ${f.whom ? x.short(f.whom) : 'a ruler'} for ${f.grudge || 'an old wrong'} in ${y}`;
    case 'outlawRaid': return `had been robbing the roads of ${s.tfac || 'their neighbours'} since ${y}`;
    case 'guildMage': return null;
  } return null; };
  const ACT = {
    bandit: ['gathered a band of cutthroats and made the roads around {P} their own', 'became chief of a robber band in the hills near {P}', 'took to the roads near {P} with a band at their back'],
    smuggler: ['set up a smuggling ring out of {P}', 'began running untaxed and stolen goods through {P}', 'took over the back-alley trade of {P}, paying the watch to look away'],
    slaver: ['began stealing people near {P} to sell over the sea', 'set up as a slaver, working out of {P}', 'started a slaving ring that took the poor and the lost around {P}'],
    necro: ['took to the old graves around {P}, digging for bones and the power in them', 'began robbing the dead near {P} and working on what they found',
      'set up near {P} as a hedge-necromancer, with a cart of bones'],
    cult: ['began preaching in secret at {P} that the old faiths had failed, and gathered a cult', 'gathered a cult around {P} that met at night and kept its rites to itself',
      'started a cult near {P}, promising the hungry and the angry a better master'],
    poisoner: ['set up near {P} as a seller of quiet deaths', 'began selling poisons at {P} to anyone who could pay', 'let it be known around {P} that they would rid anyone of an enemy, for a price'],
    beasts: ['began calling ridgehounds and worse down from the hills near {P}', 'learned to call beasts and set them on the herds around {P}',
      'set up near {P} as a beast-caller, with hounds that obeyed no one else'],
  };
  const act = f => { const t = (ACT[f.kind] || ACT.bandit)[(f.va ?? f.v ?? 0) % 3]; const pl = f.place || f.srcPlace;
    return pl ? t.replace('{P}', pl) : t.replace(/ (near|around|at|out of|through|of) \{P\}/, '').replace('{P}', 'the roads'); };
  M.villainRose = (f, x) => { const a = x.a; const s0 = x.facts[f.src] || {};
    switch (f.origin) {
      case 'guildMage': return [`${C2(f.guild)} cast out ${a}, the mage ${s0.fac || 'a house'} had hired in ${f.srcY} to ${s0.job === 'haunt' ? 'haunt' : 'curse'} ${s0.tfac
        || 'its enemies'}; ${x.short(f.actor)} ${act(f)}.`,
        `Cast out of ${f.guild} for the ${s0.job === 'haunt' ? 'haunting' : 'cursing'} of ${s0.tfac || 'a rival house'} in ${f.srcY}, ${a} ${act(f)}.`,
        `${a} ${act(f)}, after ${f.guild} threw them out for the ${s0.job === 'haunt' ? 'haunting' : 'curse'} they had sold to ${s0.fac || 'a house'} in ${f.srcY}.`][f.v % 3];
      case 'tax': return [`When ${f.lordName || 'the leader'} raised the tax in ${f.srcY}, ${a} took up the collecting of it, and did it with a whip.`,
        `${a} became reeve to ${f.lordName || 'their leader'} and collected the new tax of ${f.srcY} at ${f.place} hard enough that people learned to hide when they came.`,
        `${a} took charge of the tax ${f.lordName
        || 'the leader'} had raised in ${f.srcY}, and made it their own business to squeeze the farms ${f.place ? 'around ' + f.place : 'under them'}.`][f.v % 3];
      case 'crushed': return [`After the rising${f.srcPlace ? ' at ' + f.srcPlace : ''} was crushed in ${f.srcY}, ${a} became ${f.lordName
        || 'the leader'}'s enforcer, and went from farm to farm looking for those who had been in it.`,
        `${a} was set over ${f.place} by ${f.lordName || 'the leader'} to make sure there would be no second rising after ${f.srcY}, and ruled the place by fear.`,
        `${a} took up the hunting of everyone who had joined the rising of ${f.srcY}, as ${f.lordName || 'the leader'}'s enforcer at ${f.place}.`][f.v % 3];
      case 'zeal': return [`${a} became ${f.lordName || 'the leader'}'s enforcer at ${f.place}, making sure the conversions of ${f.srcY} held.`,
        `${a} took it on themselves to watch the newly converted around ${f.place} for ${f.lordName || 'the leader'}, and to punish backsliders.`,
        `${a} went house to house around ${f.place} for ${f.lordName || 'the leader'}, after the forced conversions of ${f.srcY}, looking for anyone still keeping to the old faith.`][f.v % 3];
      case 'deserter': { const fa = f.snap.actor ? f.snap.actor.faction : 'their side';
        return [`After the fighting at ${f.srcPlace} in ${f.srcY}, ${a} deserted ${fa} and ${act(f)}.`,
        `${a} walked away from ${fa}${/s$/.test(fa) ? "'" : "'s"} levy after the fighting at ${f.srcPlace} in ${f.srcY}, and ${act(f)}.`,
        `${a} had stood in ${fa}${/s$/.test(fa) ? "'" : "'s"} line at ${f.srcPlace} in ${f.srcY}; afterwards they did not go home, but ${act(f)}.`][f.v % 3]; }
      case 'famine': return [`In the hungry years after the famine among ${f.srcFac} of ${f.srcY}, ${a} ${act(f)}.`,
        `${a} ${act(f)}; the famine among ${f.srcFac} in ${f.srcY} had left many ${f.kind === 'cult' ? 'ready to listen' : 'desperate enough to follow'}.`,
        `${a}, who had lived through the famine among ${f.srcFac} in ${f.srcY}, ${act(f)}.`][f.v % 3];
      case 'fed': return [`${a} ${act(f)}; ${f.srcFac} had been feeding ${f.beast} since ${f.srcY}.`,
        `${f.srcFac ? C2(f.srcFac) : 'Their people'} had been feeding ${f.beast} since ${f.srcY}; now ${a} ${act(f)}.`,
        `${a} ${act(f)}, as bold as ${f.srcFac} had been when they began feeding ${f.beast} in ${f.srcY}.`][f.v % 3];
      case 'cata': return [`${a} ${act(f)}, in the years after ${f.what} came${f.srcPlace ? ' at ' + f.srcPlace : ''} in ${f.srcY}.`,
        `${f.what ? C2(f.what) : 'The cataclysm'} had left the country around ${f.srcPlace || f.place} full of the lost and the desperate; ${a} ${act(f)}.`,
        `In the wreck ${f.what || 'the cataclysm'} had made of the land since ${f.srcY}, ${a} ${act(f)}.`][f.v % 3];
    }
    const o = ORIGIN(f, x); if (!o) return `${a} ${act(f)}.`;
    return f.v % 3 === 1 ? `${a} ${act(f)}. ${x.short(f.actor)} ${o}.` : f.v % 3 === 2 && ['exiled', 'escaped', 'rising', 'exileBandit', 'debt',
      'castOut'].includes(f.origin) ? `${a} ${act(f)}; they ${o}, and had nothing left to lose.` : `${a}, who ${o}, ${act(f)}.`;
  };
  M.villainNotorious = (f, x) => { const L0 = { bandit: 'the roads', reeve: 'the farms', smuggler: 'the markets', slaver: 'the poor', necro: 'the graves', cult: 'the hungry',
    poisoner: 'the great houses', beasts: 'the herds' }[f.kind] || 'the land';
    return [`${f.oldName} was now called ${f.epithet}; after ${f.wins} ${f.wins === 1 ? 'deed' : 'deeds'} since ${f.since}, every side near ${f.place} knew the name, and ${L0} feared it.`,
      `By now ${f.oldName} had a following, and a name to go with it: ${f.epithet}. They had been at it since ${f.since}.`,
      `Folk began to call ${f.oldName} ${f.epithet}, and men came looking to join their band at ${f.place}.`][f.v % 3]; };
  M.villainEnd = (f, x) => { const a = x.a; switch (f.how) {
    case 'dismissed': return `${f.snap.other ? f.snap.other.name : 'The new leader'} dismissed ${a}, who had been ${f.oldLord ? f.oldLord + "'s" : 'the old leader\'s'} reeve${f.years ?
      ' for ' + f.years + ' years' : ''}.`;
    case 'fled': return [`With ${f.hate} sides out for their blood, ${a} fled the island and was not seen again.`,
      `${a} slipped away over the sea one night, with half the country hunting them.`][f.id % 2];
    case 'repented': return `${a} gave up their old trade and went home.`;
    case 'old': return `${a}, grown old, gave up the life${f.tier === 2 ? ' and let the band break up' : ''}.`;
    case 'masterless': return `${a} was left with no master to serve when ${f.fac || 'their people'} broke up.`;
  } return null; };
  M.menaceKidnap = (f, x) => { const v = nmOf(f, 'target'); const w = ['seized', 'carried off', 'snatched'][f.v % 3];
    return `${x.a} ${w} ${x.t} near ${f.place} and held them for ransom; ` + (f.paid ? [`${f.tfac} paid ${n(f.amount)} coin to get them back.`,
      `${v} came home after ${f.tfac} paid ${n(f.amount)} coin.`, `the ransom, ${n(f.amount)} coin, was paid.`][f.v % 3] : f.dead ? [`${f.tfac} would not pay, and ${v} was killed.`,
      `no ransom came, and ${v}'s body was left on the road.`, `${f.tfac} refused, and ${v} was killed.`][f.v % 3] : [`no ransom came, and ${v} got away in the night.`,
      `${f.tfac} would not pay; after a month ${v} was let go, half-starved.`, `no ransom came; ${v} was found tied to a tree by the road a season later, alive.`][f.v % 3]); };
  M.menaceCruelty = (f, x) => { const lord = f.snap.other ? f.snap.other.name : 'their leader';
    if (!f.target) return [`${x.a}, reeve to ${lord}, squeezed the farms ${f.place ? 'around ' + f.place : 'under them'} for ${n(f.amount)} coin more than was owed.`,
      `${x.a} took grain and coin from the farms ${f.place ? 'around ' + f.place : 'under them'} in ${lord}${/s$/.test(lord) ? "'" : "'s"} name, more than anyone had agreed to.`,
      `${x.a} sent men through ${f.place || 'the farms'} to take what they could find, saying ${lord} was owed it.`,
      `${x.a} put a new levy on the markets of ${f.place}, in ${lord}${/s$/.test(lord) ? "'" : "'s"} name.`][f.v % 4];
    const why = ['on a charge of hiding grain', 'for speaking against ' + lord, 'as a lesson to the rest', 'over a debt of a few coins'][f.v % 4];
    return f.dead ? `${x.a}, reeve to ${lord}, hanged ${x.t} at ${f.place} ${why}.` : `${x.a}, reeve to ${lord}, had ${x.t} flogged at ${f.place} ${why}.`; };
  M.menaceSmuggle = (f, x) => f.caught ? `${C2(f.tfac)} caught some of the people of ${x.a} running goods at ${f.place}, and hanged them; ${f.snap.actor.name} was not among them.` : [`The people ` +
    `of ${x.a} ran untaxed goods past ${f.tfac}'s tolls at ${f.place}, clearing ${n(f.amount)} coin.`, `${x.a} sold stolen goods back to ${f.tfac} at ${f.place} for ${n(f.amount)} coin.`,
      `${x.a} bought off the watch at ${f.place} and emptied a store of ${f.tfac}'s.`, `${x.a} forged ${f.tfac}'s seal on bills of sale and made ${n(f.amount)} coin from it.`][f.v % 4];
  M.menaceSlaving = (f, x) => f.fought ? `The slavers of ${x.a} came for the outlying farms of ${f.place}, but ${f.tfac} drove them off.` : [`The slavers of ${x.a} carried off about ${f.count} ` +
    `people from the farms ${f.place ? 'around ' + f.place : 'under them'}.`, `About ${f.count} people of ${f.tfac} went missing from around ${f.place}; they had been taken by the slavers of ` +
      `${x.a} and sold over the sea.`, `${x.a} took about ${f.count} people from ${f.place} in a night raid, to sell.`][f.v % 3];
  M.menaceBarrow = (f, x) => f.work ? [`${x.a} broke into ${f.work} at ${f.place} and carried off bones and grave-goods.`,
    `${x.a} was seen coming out of ${f.work} at ${f.place} with a sack of bones.`,
    `The dead in ${f.work} at ${f.place} were found disturbed; ${x.a} had been there.`][f.v % 3] : [`${x.a} dug up fresh graves outside ${f.place}.`,
    `Graves were opened outside ${f.place}, and the bodies taken; folk blamed ${x.a}.`, `${x.a} robbed the graveyard of ${f.place}.`][f.v % 3];
  M.menaceRaise = (f, x) => [`The dead walked at ${f.place} for a night, raised by ${x.a}; ${f.count ? 'about ' + n(f.count) + ' people were killed or ran off, and ' : ''}the herds scattered.`,
    `${x.a} raised the dead outside ${f.place}. They were put down by morning, but ${f.tfac} lost ${f.count ? 'about ' + n(f.count) + ' people and ' : ''}much of the stock.`,
      `Corpses came up out of the ground near ${f.place} and went for the living; it was the work of ${x.a}.`][f.v % 3];
  M.menaceCult = (f, x) => f.first ? [`The cult of ${x.a} drew about ${f.count} followers from among ${f.tfac} around ${f.place}.`,
    `About ${f.count} of ${f.tfac} left their homes near ${f.place} to follow ${x.a}.`, `${x.a} preached at ${f.place} and about ${f.count} people followed them out of it.`,
    `The cult of ${x.a} grew by about ${f.count} near ${f.place}.`][f.v % 4] : `The cult of ${x.a} grew by about ${f.count} near ${f.place}.`;
  M.menaceTaken = (f, x) => [`${x.t} went missing near ${f.place}. Their body was found later at an old stone where the cult of ${x.a} met.`,
    `The cult of ${x.a} took ${x.t} from ${f.place} for one of their rites; they were not seen alive again.`, `${x.t} was killed at ${f.place} in a rite of the cult of ${x.a}.`][f.v % 3];
  M.menacePoison = (f, x) => { const v = nmOf(f, 'target');
    return f.dead ? [`${x.t} sickened and died at ${f.place}. It was whispered that ${x.a} had been paid to do it.`,
    `${x.t} died at ${f.place} of something in their cup; folk said ${x.a} had sold the poison.`,
    `${x.t} was poisoned at ${f.place}; the poison had come from ${x.a}, and someone had paid for it.`][f.v % 3] : `Someone tried to poison ${x.t} at ${f.place}; ${v} lived, and the poison was ` +
      `traced to ${x.a}.`; };
  M.menaceBeasts = (f, x) => f.victim ? [`Beasts called by ${x.a} came down on the herds around ${f.place}, and killed ${f.victim} who was guarding them.`,
    `The beasts of ${x.a} fell on the flocks of ${f.tfac} near ${f.place}; ${f.victim} died trying to drive them off.`,
    `${f.victim} was torn apart near ${f.place} by beasts that answered ${x.a}.`,
    `${x.a} set ridgehounds on the herds of ${f.place}; ${f.victim} was killed.`][f.v % 4] : [`${x.a} set ridgehounds on the herds of ${f.tfac} around ${f.place}.`,
    `Beasts that answered ${x.a} ran off the flocks around ${f.place}.`, `${f.tfac} lost much of their stock near ${f.place} to beasts called by ${x.a}.`,
    `The hounds of ${x.a} and ridgehounds fell on the mossbacks of ${f.place}.`][f.v % 4];
  M.menaceLair = (f, x) => [`${x.a} took over ${f.work} at ${f.place} and made it a lair.`, `${x.a} and their band moved into ${f.work} at ${f.place}, and no one dared go in after them.`,
    `${x.a} made ${f.work} near ${f.place} their stronghold.`][f.v % 3];
  M.menaceRite = (f, x) => f.ok ? ({ necro: `${x.a} worked a dark rite near ${f.place} to ${f.what}; the dead came down on ${f.tfac} for a season.`,
    cult: `The cult of ${x.a} worked a rite at ${f.place} to ${f.what}, and sickness ran through ${f.tfac} for a season.`,
    beasts: `${x.a} worked a rite to ${f.what}, and beasts harried ${f.tfac} around ${f.place} for a season.` }[f.kind]) : `${x.a} tried a dark rite near ${f.place} to ${f.what}; it went ` +
      `wrong${f.dies ? ', and killed them' : ''}.`;
  M.menaceGrip = (f, x) => f.kind === 'reeve' ? `${x.a} now ran ${f.place} in all but name; ${f.snap.other ? f.snap.other.name : 'their master'} let them.` : `${x.a} had ${f.place} in their grip: ` +
    `the watch, the markets and the boatmen all paid them.`;
  M.menaceRaid = (f, x) => f.ok ? [`The band of ${x.a} raided ${f.place} and took ${n(f.loot)} coin and much of the grain${f.target ? `; ${x.t} was killed trying to stop them` : ''}.`,
    `${x.a} fell on ${f.place} with their band, burned the outlying farms and carried off ${n(f.loot)} coin${f.target ? `; ${x.t} died in the fighting` : ''}.`,
    `${x.a} sacked the edges of ${f.place}${f.target ? `, killing ${x.t},` : ''} and got away with ${n(f.loot)} coin.`][f.v % 3] : `The band of ${x.a} came at ${f.place}, but ${f.tfac} drove them ` +
      `off.`;
  M.menaceEscaped = (f, x) => [`${C2(f.fac)} went after ${x.t}, who escaped.`, `${C2(f.fac)} hunted for ${x.t} and found only an empty camp.`,
    `${C2(f.fac)} sent men after ${x.t}; they came back empty-handed.`][f.v % 3];
  M.menaceHunted = (f, x) => { const what = { bandit: 'the bandit chief', reeve: 'the reeve', smuggler: 'the smuggler', slaver: 'the slaver', necro: 'the grave-robber',
    cult: 'the cult-leader', poisoner: 'the poisoner', beasts: 'the beast-caller' }[f.kind] || '';
    const tail = f.how === 'killed' ? 'and killed them' : f.how === 'taken' ? 'and took them prisoner' : 'and drove them off the island';
    return `${C2(f.fac)} ${f.lair ? `stormed ${what}'s lair at ${f.lair} to get ${x.t}` : `ran down ${what} ${x.t}`}${f.years >= 3 ? ', after ' + f.years + ' years,' : ''} ${tail}.`; };
  M.menacePardoned = (f, x) => `${C2(f.fac)} offered ${x.t} a pardon in return for service, and they took it.`;
  M.menaceDefiant = (f, x) => `${C2(f.fac)} offered ${x.t} a pardon; it was refused.`;
  M.menaceFought = (f, x) => { const v = nmOf(f, 'target'), h = nmOf(f, 'actor');
    return f.won ? `${x.a} went after ${x.t} near ${f.place} and ${f.dead ? 'killed them' : 'brought them in alive'}.` : `${x.a} went after ${x.t} near ${f.place}, and ${f.dead ?
      'was killed' : 'was beaten off'}; ${v}'s name only grew.`; };
}
