// Settings tables for the people-first history sim. Weights: 1.0 = normal.
// Everything that differs between peoples lives here; the code in sim.js is the same for everyone.

const PEOPLES = {
  Roduro: {
    life: 150, adult: 25, faith: 'the Old Stones',
    values: { honour: 1.0, order: 1.3, mercy: 0.9, fair: 1.2, piety: 1.1, kin: 1.4, outsiders: 0.8 },
    temper: { hard: .3, soft: .3, sharp: .1, wary: .3 },
    duels: false, marriage: 'wifeJoins', leaderSex: null,
    names: { a: ['Ro', 'Qe', 'Du', 'Ha', 'Ma', 'Te', 'Do', 'Ka', 'Ru', 'Ne'], b: ['du', 'qo', 'ḍu', 'shu', 'ra', 'ʻe', 'wo', 'ri', 'ge'], c: ['ro', 'ʻu', 'qa', 'ha', 'ke', 'o', 'ʻo', 'ra'] },
    houses: ['Grey-Stone', 'Long-Wall', 'Deep-Root', 'Seventh-Hearth', 'Root-Well', 'Grey-Step', 'Deep-Wall', 'Broad-Hearth', 'Old-Ring', 'High-Cairn', 'Ashen-Hand', 'Quarry', 'Fieldgate',
      'Low-Arch', 'Black-Lintel', 'Oak-Door', 'Moss-Wall', 'Iron-Gate', 'Cold-Spring', 'Hollow-Stair', 'Twin-Pillar', 'Elder-Root'],
  },
  Qotiro: {
    life: 60, adult: 16, faith: 'the Sun-Mothers',
    values: { honour: 1.4, order: 1.0, mercy: 0.8, fair: 1.0, piety: 1.4, kin: 1.0, outsiders: 0.8 },
    temper: { hard: .45, soft: .15, sharp: .15, wary: .25 },
    duels: true, marriage: 'husbandJoins', leaderSex: 'F',
    names: { a: ['Xe', 'Ki', 'Ta', 'Zo', 'Ka', 'Mi', 'Ixa', 'Te'], b: ['mi', 'zu', 'xa', 'ko', 'tli', 'na'], c: ['kin', 'tl', 'x', 'n', 'ki', 'zo'] },
    houses: ['Shield-splitter', 'Sun-born', 'Ash-hand', 'Bronze-eye', 'Red-step', 'Bell-keeper'],
  },
  Horaro: {
    life: 100, adult: 20, faith: 'the Tide',
    values: { honour: 0.8, order: 0.8, mercy: 1.2, fair: 1.1, piety: 1.0, kin: 1.2, outsiders: 1.2 },
    temper: { hard: .15, soft: .35, sharp: .3, wary: .2 },
    duels: false, marriage: 'bothKeep', leaderSex: null,
    names: { a: ['Nu', 'Lu', 'We', 'Ho', 'Me', 'La', 'Pe', 'Wa'], b: ['me', 'we', 'ho', 'lo', 'hi', 'ne'], c: ['hi', 'lo', 'na', 'we', 'ho'] },
    houses: ['Tide Line', 'Shell Line', 'Reef Line', 'Skreel Line', 'Kelp Line', 'Pearl Line', 'Net-cast Line', 'Spray Line', 'Brine Line', 'Driftwood Line', 'Mist Line', 'Coral Line'],
  },
  Tadoro: {
    life: 90, adult: 20, faith: 'the Lamp',
    values: { honour: 0.8, order: 1.3, mercy: 1.1, fair: 1.4, piety: 0.9, kin: 0.7, outsiders: 1.3 },
    temper: { hard: .1, soft: .25, sharp: .4, wary: .25 },
    duels: false, marriage: 'newHouse', leaderSex: null,
    names: { a: ['Ṭa', 'Ḍe', 'Sa', 'Ve', 'Ṭi', 'Ar'], b: ['ḍo', 'ṭe', 've', 'sa', 'ri'], c: ['n', 'r', 'th', 'l', 's'] },
    houses: ['of the Inkwell', 'of the Long Road', 'of the Margin', 'of the Seal'],
  },
};

// Verb value tags: how an act reads to onlookers. Reputation change = sum of tag × onlooker's value weight.
const TAGS = {
  killHidden: { honour: -2, order: -2, mercy: -1 },
  killOpen: { honour: 0.5, order: -1.5, mercy: -1 },
  attackOpen: { honour: 0.5, order: -1 },
  raid: { honour: 0.5, order: -1, fair: -0.5 },
  duelWin: { honour: 2, order: -1 },
  duelRefused: { honour: -1.5, order: 0.5, mercy: 0.5 },
  bribe: { fair: -1.5, order: -1 },
  frame: { fair: -2, honour: -1.5 },
  threaten: { fair: -1, honour: -0.5 },
  bloodPricePaid: { fair: 1, order: 1, mercy: 0.5 },
  apology: { mercy: 1, honour: -0.5, order: 0.5 },
  arbiter: { order: 1.5, fair: 1 },
  feast: { kin: 1, fair: 0.5 },
  buildShrine: { piety: 2 },
  withhold: { fair: -0.5, mercy: -0.5 },
  elope: { kin: -2, order: -1 },
  driveOut: { mercy: -2, outsiders: -2, order: -0.5 },
  welcome: { outsiders: 1.5, mercy: 1 },
  seize: { order: -1.5, honour: 0.5 },
  peace: { mercy: 1, order: 1 },
  rulingIgnored: { order: -2, fair: -1 },
};

// Recipe leanings: 1.0 for every people unless written here (gap 4: only real exceptions are recorded).
const LEAN = {
  'avenge.duel': { Qotiro: 1.8, Roduro: 0.6, Horaro: 0.5, Tadoro: 0.3 },
  'avenge.bloodForBlood': { Qotiro: 1.4, Horaro: 0.7, Tadoro: 0.4 },
  'avenge.bloodPrice': { Roduro: 1.3, Tadoro: 1.2 },
  'avenge.arbiter': { Tadoro: 2.0, Horaro: 1.3, Roduro: 1.1, Qotiro: 0.6 },
  'avenge.withhold': { Horaro: 1.8, Roduro: 1.4, Qotiro: 0.5 },
  'food.raid': { Qotiro: 1.4, Horaro: 0.6, Tadoro: 0.3 },
  'food.trade': { Tadoro: 1.5, Horaro: 1.3 },
  'home.take': { Qotiro: 1.3, Tadoro: 0.3 },
  'home.ask': { Tadoro: 1.4, Horaro: 1.3 },
  'feud.arbiter': { Tadoro: 2, Horaro: 1.3, Qotiro: 0.7 },
  'answer.claim': { Roduro: 1.4, Tadoro: 1.5, Horaro: 1.1, Qotiro: 0.7 },
  'answer.retaliate': { Qotiro: 1.6, Roduro: 0.8, Horaro: 0.6, Tadoro: 0.3 },
  'answer.appeal': { Tadoro: 2.0, Horaro: 1.4, Roduro: 1.1, Qotiro: 0.6 },
  'answer.cut': { Horaro: 1.5, Roduro: 1.3, Tadoro: 1.2, Qotiro: 0.8 },
  'answer.forgive': { Horaro: 1.4, Tadoro: 1.1, Qotiro: 0.4 },
  'feud.marriage': { Roduro: 1.4 },
  'remove.hidden': { Tadoro: 0.6 },
  'standing.feast': { Horaro: 1.3, Roduro: 1.2 },
  'standing.duel': { Qotiro: 1.6, Roduro: 0.4, Horaro: 0.4, Tadoro: 0.2 },
  'place.purchase': { Tadoro: 1.6, Roduro: 1.1, Qotiro: 0.6 },
  'place.siege': { Qotiro: 1.3, Tadoro: 0.3, Horaro: 0.6 },
};

// Starting island: places (with land quality) and factions.
const PLACES = [
  { name: 'Highcrossing', land: 1.2, walls: 2, hab: ['plains'] },
  { name: 'Reedbeck', land: 1.1, walls: 1, hab: ['bog', 'plains'] },
  { name: 'Brookwood', land: 1.0, walls: 0, hab: ['forest'] },
  { name: 'Houndcrag', land: 0.9, walls: 1, hab: ['hills'] },
  { name: 'Pearlbay', land: 0.9, walls: 0, coast: true, hab: ['coast'] },
  { name: 'Dalebank', land: 1.0, walls: 1, coast: true, hab: ['coast', 'plains'] },
  { name: 'Stillford', land: 0.8, walls: 0, hab: ['plains', 'bog'] },
  { name: 'Greenshaw', land: 0.7, walls: 0, empty: true, hab: ['forest'] },
  { name: 'Whitemount', land: 0.8, walls: 1, hab: ['hills', 'high'] },
];

const FACTIONS = [
  { name: 'the Seated Houses', people: 'Roduro', gov: 'council', places: ['Highcrossing', 'Reedbeck', 'Brookwood'], tax: 12 },
  { name: 'the Plough Moots', people: 'Roduro', gov: 'council', places: ['Stillford', 'Houndcrag'], tax: 6 },
  { name: 'the Tide League', people: 'Horaro', gov: 'rotating', places: ['Pearlbay', 'Dalebank'], tax: 3 },
  { name: 'the Lamp College', people: 'Tadoro', gov: 'council', places: ['Whitemount'], tax: 5 },
  // the Last Wave arrive by sea in year 312 with no land (see sim.js arrivals)
];
// Money scale (matches the game): a labourer earns DAY coin a day. Grain is priced per person-month of food.
const MONEY = { DAY: 7, GRAIN: 12, ADULTS: .55, UPKEEP: .82, CAP_MONTHS: 12, BASE_YIELD: 16, COAST_FISH: .75 };
const ARRIVALS = [{ year: 312, faction: { name: 'the Last Wave', people: 'Qotiro', gov: 'sole', places: [], tax: 15, refugees: true, size: 3000 }, at: 'Greenshaw' }];

// The world's calamity: one per world (picked by the seed, or CALAMITY=overgrowth|blight|wildmagic|deepwood).
// Its zone lies beyond the border places and creeps into them unless held back. Deepwood is ordinary old forest: no creep.
const CALAMITIES = {
  overgrowth: { w: .35, zone: 'the Overgrowth', order: 'the Wardens', creep: 'the green', rate: .18, desc: 'a living forest that creeps over roads, fields and towns',
    rite: 'the Holding of the Overgrowth', surge: ['thorn and root broke through in a single spring', 'the old roads it had swallowed sprouted overnight',
    'a wet year fed it, and it grew a mile'], burn: 'sent its people out to cut and burn the green back from' },
  blight: { w: .25, zone: 'the Blightlands', order: 'the Ashkeepers', creep: 'the rot', rate: .16, desc: 'rotting country where nothing grows and the dead do not stay still',
    rite: 'the Rite of Salt and Ash', surge: ['the spring floods carried it into new fields', 'a dry wind blew its spores over the hedges',
    'the dead walked out of it in a crowd and the rot followed'], burn: 'burned the rot out of the farms around' },
  wildmagic: { w: .2, zone: 'the Wild Lands', order: 'the Quiet Order', creep: 'the wild magic', rate: .14,
    desc: 'country where magic runs loose, stone flows like water and the sky is the wrong colour', rite: 'the Great Quieting',
    surge: ['a wild storm rolled out of it and did not stop for a season', 'a hill at its edge ran like water and settled somewhere new',
    'the sky over it turned the wrong colour and the wrongness spread'], burn: 'paid hedge-casters to ward the fields around' },
  deepwood: { w: .2, zone: 'the Deepwood', order: null, creep: null, rate: 0, desc: 'old forest no lord has ever cleared' },
};
const ZONE_BORDER = ['Greenshaw', 'Whitemount'];

// Beasts, in three tiers. Lesser beasts are everyday dangers; great beasts are rare and get names; legends are unique,
// a handful in the whole history of the world. str: how hard they are to kill (a lesser beast is about 4).
const BEASTS = {
  lesser: [
    { kind: 'a Ridgehound pack', hab: ['hills', 'plains', 'forest'], str: 3 },
    { kind: 'a Thornstalker', hab: ['forest'], str: 4 },
    { kind: 'a Mirejaw', hab: ['bog'], str: 4 },
    { kind: 'a Cragmaw', hab: ['hills', 'high'], str: 5 },
    { kind: 'a Reefclaw', hab: ['coast'], str: 3 },
  ],
  zoneLesser: { overgrowth: { kind: 'a pack of Thornhusks', str: 4 }, blight: { kind: 'the walking dead', str: 4 }, wildmagic: { kind: 'a warped Ridgehound pack', str: 4 } },
  great: [
    { kind: 'a Silk Mother', hab: ['forest', 'hills'], str: 12, names: ['the Grey Widow', 'the Old Weaver', 'Mother Ninelegs'] },
    { kind: 'a Deepcoil', hab: ['coast'], str: 14, sea: true, names: ['the Long Grey', 'Old Knot', 'the Bell-Breaker'] },
    { kind: 'a great Cragmaw', hab: ['hills', 'high'], str: 12, names: ['Split-Jaw', 'the Quarry Maw', 'Old Red'] },
    { kind: 'a Mirejaw broodmother', hab: ['bog'], str: 11, names: ['the Mud Queen', 'Reedmother'] },
    { kind: 'a maddened Hillback', hab: ['hills', 'high', 'plains'], str: 15, sacred: 'Roduro', names: ['the Stone Bull', 'Grandmother Hill'] },
  ],
  zoneGreat: {
    overgrowth: { kind: 'a Seedcaller', str: 13, song: true, names: ['the Singer in the Thorns', 'the Green Voice'] },
    blight: { kind: 'a blighted Cragmaw', str: 13, names: ['the Rot Hound', 'Carrionjaw'] },
    wildmagic: { kind: 'a warped Silk Mother', str: 13, names: ['the Glass Weaver', 'the Mother Who Isn\'t There'] },
  },
  legend: [
    { name: 'the Thorn Wyrm', cal: 'overgrowth', str: 40, creep: 3, feed: 'driving herds into the thorns for', text: 'a serpent of living briar a mile long; where it crawls, the green follows' },
    { name: 'the Carrion King', cal: 'blight', str: 40, creep: 3, raises: true, feed: 'leaving its dead unburied for',
      text: 'a vast rotting beast whose breath spoils the fields; what it kills gets up again' },
    { name: 'the Shimmer', cal: 'wildmagic', str: 35, roams: true, text: 'a thing like a moth of glass that steps from place to place; where it lands, magic and stone go wrong' },
    { name: 'the Old Mountain', hab: ['hills', 'high'], str: 50, sacred: 'Roduro', walls: true, feed: 'leaving fields unharvested for',
      text: 'a Hillback the size of a hill, woken from a sleep of centuries; walls crack where it walks' },
    { name: 'the Mother of Coils', hab: ['coast'], str: 40, sea: true, text: 'the queen of the Deepcoils, risen from the deep trench; no boat crosses her water' },
    { name: 'the Pale Queen', str: 35, under: true, text: 'a queen of the pale crawlers out of the deep, who makes her nest in the cellars of a town' },
    { name: 'the Long Shadow', str: 35, roams: true, text: 'a night-flyer with wings like storm cloud that takes herds and children from the fields' },
  ],
};

// Which places border which (for everyday contact between neighbours).
const NEIGHBOURS = [['Highcrossing', 'Reedbeck'], ['Highcrossing', 'Brookwood'], ['Highcrossing', 'Dalebank'], ['Brookwood', 'Stillford'], ['Brookwood', 'Dalebank'], ['Stillford',
  'Houndcrag'], ['Houndcrag', 'Greenshaw'], ['Houndcrag', 'Whitemount'], ['Greenshaw', 'Pearlbay'], ['Pearlbay', 'Dalebank'], ['Whitemount', 'Reedbeck']];

// Everyday incidents between neighbours: the small frictions that feuds grow from.
// {doer}/{victim} are faction names; kind decides what kind of wrong it is; size 1-6.
const INCIDENTS = {
  any: [
    { kind: 'theft', size: 2, text: 'herders from {doer} drove off mossbacks belonging to {victim}' },
    { kind: 'harm', size: 1, text: 'a market brawl between {doer} and {victim} left men of {victim} hurt' },
    { kind: 'death', size: 6, text: 'a quarrel over grazing between {doer} and {victim} ended with a herdsman of {victim} dead' },
    { kind: 'insult', size: 2, text: '{doer} moved the boundary stones on land {victim} call their own' },
  ],
  'Qotiro>Roduro': [
    { kind: 'insult', size: 2, text: 'Qotiro of {doer} quarried stone from a burial hill of {victim}' },
    { kind: 'insult', size: 2, text: 'a warrior of {doer} struck an elder of {victim} who had refused his challenge' },
  ],
  'Roduro>Qotiro': [
    { kind: 'insult', size: 2, text: 'Roduro elders of {doer} turned Qotiro mourners of {victim} away from their shrine' },
    { kind: 'insult', size: 2, text: '{doer} would not let a priestess of {victim} speak at the boundary moot' },
  ],
  'Horaro>Roduro': [{ kind: 'insult', size: 2, text: 'boats of {doer} took the catch from waters {victim} claims' }],
  'Roduro>Horaro': [{ kind: 'insult', size: 2, needsTie: 'tenders', text: 'Stone Tenders of {doer} refused to grow new pillars for the stilts of {victim}, saying the old bargain had been broken' }],
  'Qotiro>Horaro': [{ kind: 'insult', size: 2, text: 'a warrior of {doer} called {victim} cowards for pulling back to the water' }],
  'Horaro>Qotiro': [{ kind: 'insult', size: 2, text: '{doer} laughed at a rite of {victim} held on the shore' }],
};

// BROAD=1: start from the broad history's year 300 for this seed (worldmap/broad.js) instead of the fixed island
let BROAD = null;
if (process.env.BROAD) { BROAD = require('./broad_world.js').build(+(process.argv[2] || 1));
  for (const arr of [PLACES, FACTIONS, ARRIVALS, NEIGHBOURS, ZONE_BORDER]) arr.length = 0;
  PLACES.push(...BROAD.PLACES); FACTIONS.push(...BROAD.FACTIONS); ARRIVALS.push(...BROAD.ARRIVALS); NEIGHBOURS.push(...BROAD.NEIGHBOURS); ZONE_BORDER.push(...BROAD.ZONE_BORDER); }

// Dec 2026, fuller worlds: more house names, made the way the hand-written ones are (fixed order, no dice), so keeps and
// sworn lesser houses never run out. The hand-written names stay first.
{ const more = (pp, list) => { for (const h of list) if (!pp.houses.includes(h)) pp.houses.push(h); };
  const RA = ['Grey', 'Long', 'Deep', 'Broad', 'Old', 'High', 'Black', 'Moss', 'Iron', 'Cold', 'Hollow', 'Elder', 'Low', 'Ash', 'Stone', 'Red', 'White', 'Ninth', 'Root', 'Lichen'],
    RB = ['Stone', 'Wall', 'Hearth', 'Ring', 'Cairn', 'Gate', 'Door', 'Arch', 'Step', 'Well', 'Stair', 'Lintel', 'Root', 'Pillar', 'Spring', 'Roof'];
  const rod = []; for (let i = 0; i < RB.length; i++) for (let j = 0; j < RA.length; j++) { const a = RA[(j + i * 7) % RA.length], b = RB[i]; if (a !== b) rod.push(a + '-' + b);
    } more(PEOPLES.Roduro, rod);
  const HA = ['Tide', 'Shell', 'Reef', 'Skreel', 'Kelp', 'Pearl', 'Spray', 'Brine', 'Driftwood', 'Mist', 'Coral', 'Gale', 'Coil', 'Claw', 'Shoal', 'Foam', 'Sand', 'Squall', 'Lagoon',
    'Rockpool', 'Raftback', 'Wave', 'Anchor', 'Sail', 'Swell', 'Current', 'Shingle', 'Spine', 'Strand', 'Ripple']; /* no real-world sea creatures (Laz) */
  more(PEOPLES.Horaro, HA.map(x => x + ' Line'));
  const QA = ['Shield', 'Sun', 'Ash', 'Bronze', 'Red', 'Bell', 'Spear', 'Blood', 'Fire', 'Stone', 'Jaguar', 'Obsidian', 'Feather', 'Skull', 'Smoke', 'Iron'], QB = ['splitter', 'born',
    'hand', 'eye', 'step', 'keeper', 'breaker', 'singer', 'walker', 'brand', 'cleaver', 'caller'];
  const qot = []; for (let i = 0; i < QB.length; i++) for (let j = 0; j < QA.length; j++) qot.push(QA[(j + i * 5) % QA.length] + '-' + QB[i]); more(PEOPLES.Qotiro, qot);
  more(PEOPLES.Tadoro, ['of the Ledger', 'of the Lamp', 'of the Scales', 'of the Quill', 'of the Index', 'of the Long Count', 'of the Second Copy', 'of the Archive', 'of the Map',
    'of the Bound Book', 'of the Witness', 'of the Abacus', 'of the Clear Hand', 'of the Red Ink', 'of the Tally', 'of the Covenant']);
}
// Dec 2026: given names from the canon list (names_canon.json: 160 male, 160 female and 56 either per people, each with a meaning).
// Five names per people and sex are common, like Johns and Michaels: anyone may share them. All others are unique among the living.
{ const CN = require('./names_canon.json'); const up = n => n.replace(/\p{L}/u, c => c.toUpperCase());
  for (const [k, list] of Object.entries(CN)) { if (!PEOPLES[k]) continue; const by = { M: [], F: [] }; for (const x of list) { const n = up(x.n);
    if (x.g === 'Male' || x.g === 'Either') by.M.push(n); if (x.g === 'Female' || x.g === 'Either') by.F.push(n); }
    const short = a => { const s5 = a.filter(n => n.length <= 5); return [0, 1, 2, 3, 4].map(i => s5[Math.floor(i * s5.length / 5)]); };
      PEOPLES[k].given = { M: by.M, F: by.F, commonM: short(list.filter(x => x.g === 'Male').map(x => up(x.n))), commonF: short(list.filter(x => x.g === 'Female').map(x => up(x.n))),
      meaning: Object.fromEntries(list.map(x => [up(x.n), x.m])) }; } }
module.exports = { CALAMITIES, ZONE_BORDER, BEASTS, MONEY, PEOPLES, TAGS, LEAN, PLACES, FACTIONS, ARRIVALS, NEIGHBOURS, INCIDENTS, BROAD };
