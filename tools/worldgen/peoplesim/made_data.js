/* made_data.js: the parts that magical things and places are put together from. Data only; made.js puts them together.
   A new form, quality, cost or manner is a new row here. Strength runs 1 (a curiosity) to 5 (changes a town's fate). */

/* ---- forms: what it is. sign: what it does by itself. use: who it works on. by: peoples likelier to make one (others can) ---- */
const THINGS = {
  bell: { sign: 'rings by itself', use: 'whoever hears it', by: ['Roduro', 'Qotiro'], q: 'warns reveals calls turnsAway' },
  lamp: { sign: 'burns blue', use: 'whoever sits by its light', by: ['Horaro', 'Qotiro'], q: 'warns reveals remembers calls hides finds' },
  cup: { sign: 'fills with black water', use: 'whoever drinks from it', by: ['Roduro', 'Horaro'], q: 'heals compels remembers reveals luck claims' },
  blade: { sign: 'turns cold in its sheath', use: 'whoever carries it', by: ['Qotiro'], q: 'strikes warns finds turnsAway claims dreads', arm: true },
  hammer: { sign: 'grows too heavy to lift', use: 'whoever carries it', by: ['Roduro'], q: 'strikes turnsAway holds claims', arm: true },
  spear: { sign: 'hums in the rack', use: 'whoever carries it', by: ['Qotiro', 'Horaro'], q: 'strikes finds warns', arm: true },
  mask: { sign: 'weeps', use: 'whoever wears it', by: ['Qotiro', 'Tadoro'], q: 'hides compels remembers reveals dreads' },
  ring: { sign: 'tightens', use: 'whoever wears it', by: ['Tadoro', 'Qotiro'], q: 'warns compels luck opens hides reveals claims' },
  bowl: { sign: 'trembles, and spills', use: 'whoever eats from it', by: ['Horaro', 'Roduro'], q: 'feeds heals compels warns finds' },
  cloak: { sign: 'pulls at the shoulders', use: 'whoever wears it', by: ['Tadoro'], q: 'hides opens turnsAway warns' },
  key: { sign: 'turns hot', use: 'whoever holds it', by: ['Tadoro', 'Roduro'], q: 'opens holds finds' },
  drum: { sign: 'sounds once', use: 'whoever hears it', by: ['Qotiro', 'Horaro'], q: 'warns calls turnsAway compels dreads' },
  book: { sign: 'opens at a blank page, and writes on it', use: 'whoever reads from it', by: ['Tadoro'], q: 'remembers reveals warns finds' },
  brazier: { sign: 'goes white', use: 'whoever warms themselves at it', by: ['Qotiro'], q: 'warns heals turnsAway remembers' },
  net: { sign: 'knots itself', use: 'whoever casts it', by: ['Horaro'], q: 'feeds finds holds calls' },
  boat: { sign: 'strains at its rope', use: 'whoever sails in it', by: ['Horaro'], q: 'opens warns luck calls' },
  icon: { sign: 'cracks a little further', use: 'whoever keeps it', by: ['Roduro'], q: 'feeds luck turnsAway remembers' },
  lock: { sign: 'clicks shut', use: 'whoever holds its key', by: ['Roduro', 'Qotiro'], q: 'holds turnsAway reveals' },
};
const PLACES = {
  spring: { sign: 'runs cloudy', use: 'whoever drinks from it', by: ['Roduro', 'Horaro'], q: 'heals feeds reveals warns compels' },
  well: { sign: 'rises to the brim', use: 'whoever drinks from it', by: ['Roduro', 'Qotiro'], q: 'feeds warns remembers heals finds' },
  pool: { sign: 'goes still in any wind', use: 'whoever swims in it', by: ['Horaro'], q: 'heals remembers finds calls', coast: true },
  grove: { sign: 'drops its leaves', use: 'whoever sleeps in it', by: ['Roduro', 'Tadoro'], q: 'hides turnsAway heals remembers warns' },
  'standing stone': { sign: 'sweats', use: 'whoever lays a hand on it', by: ['Roduro'], q: 'compels warns reveals turnsAway holds remembers claims' },
  cave: { sign: 'breathes out', use: 'whoever spends a night in it', by: ['Roduro', 'Qotiro'], q: 'hides holds remembers opens heals' },
  stair: { sign: 'grows a step', use: 'whoever climbs it', by: ['Qotiro', 'Tadoro'], q: 'opens reveals finds' },
  bridge: { sign: 'groans', use: 'whoever crosses it', by: ['Roduro', 'Horaro'], q: 'compels turnsAway warns luck opens' },
  tower: { sign: 'shows a light nobody lit', use: 'whoever keeps watch in it', by: ['Tadoro', 'Qotiro'], q: 'warns finds calls turnsAway reveals' },
  field: { sign: 'lies flat as if trodden', use: 'whoever eats what grows in it', by: ['Roduro'], q: 'feeds heals luck' },
  gate: { sign: 'swings shut', use: 'whoever passes under it', by: ['Roduro', 'Qotiro'], q: 'turnsAway compels reveals holds opens claims' },
};

/* ---- qualities: what it does, at each strength. mode says how the sentence starts (made.js).
   x has: who (the person or people it was made for), foe, place, dead, sick, far, danger. wide: how many people a strong one serves ---- */
const QUALITIES = {
  warns: { mode: 'sign', wide: 1.2, does: ['a moment', 'an hour', 'a night', 'three days', 'a season'].map(t => x => `, ${t} before ${x.danger}`) },
  reveals: { mode: 'sign', wide: 1.1, does: [x => `when ${x.who} is lied to`, () => `when anyone near it tells a lie`, () => `when a thief or a killer comes near`,
    () => `in front of anyone who has ever killed, however long ago`, () => `in front of the guilty, and everyone there sees what they did`] },
  finds: { mode: 'pulls', wide: 1, does: [() => `whatever its owner has mislaid`, x => `anything stolen from ${x.who}`, () => `any living person within a day's walk, if it is told the name`,
    () => `any living person on the island, if it is told the name`, () => `whatever has been most carefully hidden, whether or not anyone asked`] },
  heals: { mode: 'use', wide: 1.6, does: [() => `sleeps a night without pain`, () => `is eased of any fever`, x => `is cured of ${x.sick}`, x => `is cured of ${x.sick}, however near death`,
    () => `is made well, whatever ails them`] },
  hides: { mode: 'use', wide: .9, does: [() => `is passed over in a crowd`, () => `is not seen after dark`, x => `can't be found by ${x.foe}`, () => `can't be found by anyone who means them harm`,
    () => `can't be found at all until they choose`] },
  turnsAway: { mode: 'kept', wide: 1.5, does: [x => x.slight || `strangers feel unwelcome, and don't know why`, x => x.minor || `no thief dares come ${x.near}`, x => `${x.foe} can't come ${x.near}`,
    x => `${x.foe} can't come into ${x.town}`, x => (x.nature ? `${x.foe} will never come into ${x.town} again` : `nobody who means harm can set foot in ${x.town}`)] },
  feeds: { mode: 'kept', wide: 1.6, does: [() => `food keeps a month longer than it should`, () => `no pot nearby is ever quite empty`, () => `one household never goes short`,
    x => `the fields of ${x.town} bear even in a dry year`, x => `the fields of ${x.town} never fail`] },
  remembers: { mode: 'use', wide: .8, does: [x => `remembers the face of ${x.dead} as clearly as the day they last saw it`, x => `hears ${x.dead} say one thing, always the same`,
    x => `lives through one hour of the life of ${x.dead}`, x => `can talk with ${x.dead} until the light goes`, x => `can question any of the dead of ${x.place}`] },
  compels: { mode: 'use', wide: 1.3, does: [() => `finds it harder to lie`, () => `can't lie until morning`, () => `must answer one question truly`, () => `must do one thing they are asked`,
    () => `must keep whatever they promise there, or sicken and die`] },
  calls: { mode: 'kept', wide: .9, does: [x => (x.dead ? `${x.who} dreams of ${x.dead}` : `${x.who} dreams of home`), x => (x.dead
    ? `footsteps are heard at the door on the day ${x.dead} died` : `${x.who} thinks of home at the same hour every day`),
    x => (x.dead ? `${x.dead} comes to the door one night in the year` : `now and then someone who has left ${x.place} feels a pull, and starts walking home`),
    x => `anyone of ${x.place} who is away feels a pull, and turns for home`, x => `the lost of ${x.place} come home, and some of them have been dead for years`] },
  opens: { mode: 'use', wide: 1.2, does: [() => `finds that no door in their own house sticks`, () => `can open any plain lock`, () => `covers a day's road in an hour`,
    x => `comes out at ${x.far} the same evening`,
    x => `comes out at ${x.far} with the next step`] },
  strikes: { mode: 'use', wide: 1, does: [() => `never has to sharpen or mend it`, () => `finds the gap in any armour`, x => `can't miss ${x.foe.replace(/^the people/,
    'one of the people')}`, () => `makes wounds that never close`,
    () => `can break a line of armed men alone`] },
  luck: { mode: 'use', wide: 1.1, does: [() => `wins at dice a little more often than is natural`, () => `is never without a buyer`, () => `never comes off worse in a bargain`,
    () => `sees everything they begin that year turn out well`, x => `brings ${x.place} good fortune in everything for as long as they stay there`] },
  holds: { mode: 'kept', wide: 1, does: [() => `nothing put down beside it is ever mislaid`, () => `nothing locked up with it can be stolen`,
    () => `anyone who touches what isn't theirs is held fast until morning`,
    () => `a prisoner can't go more than a hundred paces from it`, () => `whatever is shut in there stays shut in, living or dead`] },
  claims: { mode: 'use', wide: 1.4, does: [() => `is listened to a little longer than others`, () => `is heard first in any council`, () => `is believed when they claim a seat or land`,
    x => `is obeyed by anyone born at ${x.place}`, () => `is taken for the rightful ruler by all who see them`] },
  dreads: { mode: 'use', wide: 1.2, does: [() => `is given room in the street`, () => `is never argued with`, () => `is feared by people who have never met them`,
    () => `can empty a hall by walking into it`, () => `is feared in every town on the island`] },
  lends: { mode: 'use', wide: 1.5, does: [1, 2, 3, 4, 5].map(() => () => `can use it in place of the rarest thing that a great working needs`) },
};

/* ---- costs: who pays, and with what. echo: the qualities this price answers. t: light (strength 1-2), middling (3), heavy (4-5).
   kind: 'thing' or 'place' if it only fits one. bad: how much it puts people off ---- */
const COSTS = [
  { id: 'sleep', echo: 'warns reveals remembers', t: ['its keeper sleeps badly', 'its keeper sleeps one night in three', 'its keeper never sleeps again'] },
  { id: 'hearing', echo: 'warns calls', t: ['its keeper goes a little deaf', 'its keeper goes deaf in one ear the first time it works, and in the other the second',
    'its keeper never hears another sound'] },
  { id: 'sight', echo: 'reveals finds', t: ['its keeper sees poorly by daylight', 'its keeper loses the sight of one eye', 'its keeper goes blind within the year'] },
  { id: 'ownLies', echo: 'reveals compels claims', t: ['its keeper blushes at their own lies', `its keeper can't lie either`, `its keeper can't keep a secret, their own or anyone's`] },
  { id: 'forgotten', echo: 'hides remembers', t: ['people are slow to recall its keeper\'s name', 'old friends stop knowing its keeper', 'its keeper\'s own children forget them'] },
  { id: 'years', echo: 'heals remembers luck warns', t: ['its keeper goes grey early', 'each use takes a month from its keeper\'s life', 'each use takes a year from its keeper\'s life'] },
  { id: 'passes', echo: 'heals', t: ['the ache passes to whoever is sitting nearest', 'the sickness passes to one of the kin', 'the sickness passes to a stranger, who dies of it'] },
  { id: 'dry', echo: 'heals feeds', kind: 'place', t: ['the nearest well tastes of iron', 'the wells around it run low', 'every other well within a day\'s walk has gone dry'] },
  { id: 'barren', echo: 'feeds luck', t: ['one corner of a neighbour\'s field bears nothing', 'a neighbour\'s field bears nothing', 'the next town\'s fields fail instead'] },
  { id: 'hunger', echo: 'feeds', t: ['its keeper is always a little hungry', 'nothing its keeper eats has any taste', 'its keeper starves, whatever they eat, unless someone takes over from them'] },
  { id: 'blows', echo: 'turnsAway', t: ['its keeper bruises easily', 'whatever it turns aside lands on one of the kin', 'for every harm it turns aside, one of the kin dies'] },
  { id: 'stay', often: .5, echo: 'turnsAway holds heals calls', t: ['its keeper feels ill at ease away from it', `its keeper can't spend a night away from it`,
    'whoever has had the good of it falls sick if they ever move away'] },
  { id: 'lostWay', echo: 'opens finds hides', t: ['its keeper takes wrong turnings', `its keeper can't find the way home alone`, 'one traveller in ten is never seen again'] },
  { id: 'othersCome', echo: 'calls remembers', t: ['now and then a stranger comes to the door, sure that they live there', 'somebody else\'s dead come too, and have to be asked to leave',
    'other people\'s dead come too, and never leave again'] },
  { id: 'noOther', echo: 'strikes', kind: 'thing', t: ['its keeper\'s hand shakes with any other weapon', `its keeper can't put it down while an enemy is in sight`,
    'sooner or later its keeper has to use it on somebody'] },
  { id: 'childless', echo: 'luck holds', t: ['its keeper\'s children are sickly', 'its keeper will have no more children', 'no child is born under the same roof, or in the same street'] },
  { id: 'temper', echo: 'strikes compels claims dreads reveals', t: ['its keeper is short with people', 'its keeper quarrels with everyone they love', 'its keeper comes to hate whoever is nearest'] },
  { id: 'promise', echo: 'compels holds opens claims', t: ['its keeper has to keep small promises too', 'its keeper is held to everything they have ever said',
    'its keeper has to do whatever the last keeper swore to'] },
  { id: 'fortune', echo: 'luck', t: ['its keeper\'s neighbours have small misfortunes', 'its keeper\'s closest friend has all the bad luck',
    'its keeper\'s luck is taken from the rest of the family, and one by one they come to ruin'] },
  { id: 'badEnd', echo: 'dreads', t: ['its keeper has bad dreams', 'its keepers are known to come to a bad end', 'not one of its keepers has died in bed'] },
];

/* ---- when it goes wrong: it still works, but not as it was meant ---- */
const WRONG = {
  warns: 'it also warns of dangers that passed long ago, and nobody can tell which are which', reveals: 'it can\'t tell a lie from a kindness', finds: 'it finds people who had good reason to be lost',
  heals: 'those it heals can\'t feel pain again, and hurt themselves', hides: 'some who have used it can\'t be seen again', turnsAway: 'it counts anyone with a grievance as an enemy, even kin',
  feeds: 'people who live on it can\'t stomach any other food', remembers: 'what it shows is a little kinder than the truth',
    compels: 'what it gets out of people is whatever they fear most, and it is taken for the truth',
  calls: 'it calls everyone who ever lived there', opens: 'sometimes it opens from the other side', strikes: 'it doesn\'t know its keeper\'s friends',
    luck: 'the good luck comes, and always at a funeral',
  holds: 'it won\'t give things back', claims: 'whoever has held it goes on thinking that they rule', dreads: 'its keeper\'s own children are afraid of them too' };

/* ---- needs: which events make someone want a magical thing, and what sort ---- */
const NEEDS = {
  drowned: { q: 'warns calls remembers', danger: x => `the sea takes anyone of ${x.place}` }, lostAtSea: { q: 'calls warns finds', danger: x => `the sea takes anyone of ${x.place}` },
  diedOfSickness: { foe: 'the sickness', slight: 'coughs clear up a day sooner', minor: 'no fever lasts more than a week', q: 'heals warns remembers', danger: x => `sickness comes to ${x.place}` }, 
  sicknessCame: { foe: 'the sickness', slight: 'coughs clear up a day sooner', minor: 'no fever lasts more than a week', q: 'heals turnsAway warns', danger: x => `sickness comes to ${x.place}` },
  banditRaid: { q: 'turnsAway warns hides holds strikes', danger: x => `raiders come to ${x.place}` }, raid: { q: 'turnsAway warns strikes', danger: x => `raiders come to ${x.place}` },
  townSacked: { q: 'turnsAway hides warns strikes', danger: x => `an enemy comes to ${x.place}` }, diedInSiege: { q: 'turnsAway strikes remembers', danger: x => `an enemy comes to ${x.place}` },
  killHidden: { slight: 'people lower their voices', minor: 'no quarrel ever comes to blows', q: 'reveals compels remembers strikes', danger: x => `someone means to harm ${x.who}` },
    killOpen: { slight: 'people lower their voices', minor: 'no quarrel ever comes to blows', q: 'strikes remembers turnsAway', danger: x => `someone means to harm ${x.who}` },
  badHarvest: { q: 'feeds luck', danger: x => `a bad year comes to ${x.place}` }, theft: { q: 'holds finds reveals', danger: x => `a thief comes near ${x.who}` },
  secretAffairBegan: { q: 'reveals compels', danger: x => `${x.who} is betrayed` }, exiled: { q: 'opens hides calls finds', danger: x => `${x.foe} come looking` },
  beastKill: { foe: 'wild beasts', slight: 'biting flies stay off', minor: 'small beasts stay away from the stores', q: 'strikes turnsAway warns',
    danger: x => `a beast comes near ${x.place}` }, died: { q: 'remembers luck calls', danger: x => `death comes to ${x.who}` },
  followedVentureLost: { q: 'luck opens feeds', danger: x => `a bargain goes bad` }, 
  flood: { foe: 'the water', slight: 'the damp stays out', minor: 'rain never finds a way through the roof', q: 'warns turnsAway', danger: x => `the water rises at ${x.place}` } };

/* a ruler whose seat is doubted, and a mage who has only ever worked for other people (wants_makers.js) */
NEEDS.seat = { q: 'claims', danger: x => `somebody else claims the seat` };
NEEDS.masterwork = { q: 'warns heals feeds reveals finds opens', danger: x => `harm comes to ${x.place}` };

/* ---- someone's essence inside it ---- */
/* what the strongest or weakest of a person's values (data.js) makes of the thing that holds them. hi: cares a lot, lo: cares little.
   way: how it behaves. no: what it won't do */
const MANNER = {
  honour: { hi: { way: 'proud, and slow to trust', no: 'it won\'t work for anyone who has broken their word' }, lo: { way: 'sly, and amused by other people\'s trouble',
    no: 'it works best for cheats' } },
  order: { hi: { way: 'strict, and fond of things done the same way each time', no: 'it won\'t work out of turn, or for anyone who doesn\'t ask properly' },
    lo: { way: 'restless, and easily bored', no: 'it won\'t do the same thing two days running' } },
  mercy: { hi: { way: 'gentle, and grieved by cruelty', no: 'it does nothing for anyone who means to hurt someone' }, lo: { way: 'cold, and a little cruel',
    no: 'it does more harm than it was asked to' } },
  fair: { hi: { way: 'even-handed, and impossible to bribe', no: 'it does for an enemy whatever it does for a friend' }, lo: { way: 'grasping', no: 'it wants something given to it first' } },
  piety: { hi: { way: 'solemn', no: 'it won\'t work on a holy day, or for anyone who mocks the gods' }, lo: { way: 'mocking, most of all about the gods', no: 'it falls silent near a shrine' } },
  kin: { hi: { way: 'fond of its own family, and jealous for them', no: 'it works gladly for its own blood, and hardly at all for strangers' },
    lo: { way: 'bitter about its own family', no: 'it will work for anyone but its own blood' } },
  outsiders: { hi: { way: 'curious, and pleased by strangers', no: 'it does its best work for people from far away' }, lo: { way: 'suspicious of strangers',
    no: 'it does nothing for anyone of another people' } } };
const TEMPER = { soft: 'It rarely shows when it is displeased.', wary: 'It takes a long time to get used to a new keeper.', sharp: 'It lets people know at once when they have annoyed it.',
  hard: 'Once it has taken against someone, it never changes its mind.' };
/* what would let them go, by people (docs: Gahturiyu culture sheets) */
const REST = { Roduro: n => `to be laid under the house of their own family, with the stone closed over them`, Qotiro: n => `to be burned on a temple summit, so that their flame goes back ` +
  `to the common fire`,
  Horaro: n => `to be given back to the sea`, Tadoro: n => `to have their life written down truthfully, and the page kept` };
const WISH = { kin: 'to see the family line go on', honour: 'to see an old promise kept', order: 'to see the town well run', mercy: 'that nobody else should suffer what they did',
  fair: 'to see one old wrong put right',
  piety: 'to hear the prayers said as they used to be', outsiders: 'to be taken somewhere they have never been' };

/* ---- what it is worth, and who comes for it ---- */
const TIERS = [[4, 'keepsake', 'hardly anyone outside the family would want it'], [7.5, 'prized', 'collectors, thieves and heirs would go to some trouble for it'],
  [13, 'coveted', 'houses and guilds would buy it, steal it, or marry for it'], [Infinity, 'fought over', 'rulers would send soldiers for it once they knew']];
/* how a place is got rid of */
const RUINS = { spring: ['stopped', 'up'], well: ['filled', 'in'], pool: ['drained'], grove: ['cut', 'down'], field: ['ploughed', 'under'], cave: ['walled', 'up'], stair: ['broke', 'up'] };
const ruin = (form, what) => { const [v, p] = RUINS[form] || ['pulled', 'down']; return `${v} ${what}${p ? ' ' + p : ''}`; };
module.exports = { ruin, THINGS, PLACES, QUALITIES, COSTS, WRONG, NEEDS, MANNER, TEMPER, REST, WISH, TIERS };
