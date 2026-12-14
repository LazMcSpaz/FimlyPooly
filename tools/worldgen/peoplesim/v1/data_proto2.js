// Settings tables for the people-first history sim. Weights: 1.0 = normal.
// Everything that differs between peoples lives here; the code in sim.js is the same for everyone.

const PEOPLES = {
  Roduro: {
    life: 150, adult: 25, faith: 'the Old Stones',
    values: { honour: 1.0, order: 1.3, mercy: 0.9, fair: 1.2, piety: 1.1, kin: 1.4, outsiders: 0.8 },
    temper: { hard: .3, soft: .3, sharp: .1, wary: .3 },
    duels: false, marriage: 'wifeJoins', leaderSex: null,
    names: { a: ['Ro', 'Qe', 'Du', 'Ha', 'Ma', 'Te', 'Do', 'Ka', 'Ru', 'Ne'], b: ['du', 'qo', 'ḍu', 'shu', 'ra', 'ʻe', 'wo', 'ri', 'ge'], c: ['ro', 'ʻu', 'qa', 'ha', 'ke', 'o', 'ʻo', 'ra'] },
    houses: ['Grey-Stone', 'Long-Wall', 'Deep-Root', 'Seventh-Hearth', 'Root-Well', 'Grey-Step', 'Deep-Wall', 'Broad-Hearth', 'Old-Ring', 'High-Cairn'],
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
    houses: ['Tide Line', 'Shell Line', 'Reef Line', 'Gull Line', 'Kelp Line', 'Pearl Line'],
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
  { name: 'Highcrossing', land: 1.2, walls: 2 },
  { name: 'Reedbeck', land: 1.1, walls: 1 },
  { name: 'Brookwood', land: 1.0, walls: 0 },
  { name: 'Houndcrag', land: 0.9, walls: 1 },
  { name: 'Pearlbay', land: 0.9, walls: 0, coast: true },
  { name: 'Dalebank', land: 1.0, walls: 1, coast: true },
  { name: 'Stillford', land: 0.8, walls: 0 },
  { name: 'Greenshaw', land: 0.7, walls: 0, empty: true },
  { name: 'Whitemount', land: 0.8, walls: 1 },
];

const FACTIONS = [
  { name: 'the Seated Houses', people: 'Roduro', gov: 'council', places: ['Highcrossing', 'Reedbeck', 'Brookwood'], coin: 300 },
  { name: 'the Plough Moots', people: 'Roduro', gov: 'council', places: ['Stillford', 'Houndcrag'], coin: 120 },
  { name: 'the Tide League', people: 'Horaro', gov: 'rotating', places: ['Pearlbay', 'Dalebank'], coin: 200 },
  { name: 'the Lamp College', people: 'Tadoro', gov: 'council', places: ['Whitemount'], coin: 250 },
  // the Last Wave arrive by sea in year 312 with no land (see sim.js arrivals)
];
const ARRIVALS = [{ year: 312, faction: { name: 'the Last Wave', people: 'Qotiro', gov: 'sole', places: [], coin: 60, size: 3000 }, at: 'Greenshaw' }];

// Which places border which (for everyday contact between neighbours).
const NEIGHBOURS = [['Highcrossing', 'Reedbeck'], ['Highcrossing', 'Brookwood'], ['Highcrossing', 'Dalebank'], ['Brookwood', 'Stillford'], ['Brookwood', 'Dalebank'], ['Stillford', 'Houndcrag'], ['Houndcrag', 'Greenshaw'], ['Houndcrag', 'Whitemount'], ['Greenshaw', 'Pearlbay'], ['Pearlbay', 'Dalebank'], ['Whitemount', 'Reedbeck']];

// Everyday incidents between neighbours: the small frictions that feuds grow from.
// {doer}/{victim} are faction names; kind decides what kind of wrong it is; size 1-6.
const INCIDENTS = {
  any: [
    { kind: 'theft', size: 2, text: 'herders from {doer} drove off cattle belonging to {victim}' },
    { kind: 'harm', size: 1, text: 'a market brawl between {doer} and {victim} left men of {victim} hurt' },
    { kind: 'death', size: 6, text: 'a quarrel over grazing between {doer} and {victim} ended with a herdsman of {victim} dead' },
    { kind: 'insult', size: 2, text: '{doer} moved the boundary stones on land {victim} says is theirs' },
  ],
  'Qotiro>Roduro': [
    { kind: 'insult', size: 2, text: 'Qotiro of {doer} quarried stone from a burial hill of {victim}' },
    { kind: 'insult', size: 2, text: 'a warrior of {doer} struck an elder of {victim} who had refused his challenge' },
  ],
  'Roduro>Qotiro': [
    { kind: 'insult', size: 2, text: 'Roduro elders of {doer} turned Qotiro mourners of {victim} away from the old shrine' },
    { kind: 'insult', size: 2, text: '{doer} would not let a priestess of {victim} speak at the boundary moot' },
  ],
  'Horaro>Roduro': [{ kind: 'insult', size: 2, text: 'boats of {doer} took the catch from waters {victim} claims' }],
  'Roduro>Horaro': [{ kind: 'insult', size: 2, needsTie: 'tenders', text: 'Stone Tenders of {doer} refused to grow new pillars for the stilts of {victim} until old debts were paid' }],
  'Qotiro>Horaro': [{ kind: 'insult', size: 2, text: 'a warrior of {doer} called {victim} cowards for pulling back to the water' }],
  'Horaro>Qotiro': [{ kind: 'insult', size: 2, text: '{doer} laughed at a rite of {victim} held on the shore' }],
};

module.exports = { PEOPLES, TAGS, LEAN, PLACES, FACTIONS, ARRIVALS, NEIGHBOURS, INCIDENTS };
