/* made_acts.js: what the generator does with a magical thing or place once it exists. Data only; goals_made.js reads it.
   A quality may be made in a history only if it is listed here, so nothing is made that the world would take no notice of. */

/* the kinds of trouble, and which one each event is about */
const KIND = { drowned: 'flood', flood: 'flood', diedOfSickness: 'sickness', sicknessCame: 'sickness', banditRaid: 'raid', raid: 'raid', townSacked: 'siege', diedInSiege: 'siege',
  killHidden: 'kill', killOpen: 'kill', theft: 'theft', beastKill: 'beast', badHarvest: 'hunger', followedVentureLost: 'loss' };
/* trouble that is near enough the same for a ward or a warning to answer both */
const ALSO = { raid: ['siege'], siege: ['raid'] };
/* how likely it is to stop that trouble, at strengths 1 to 5 */
const STOPS = {
  turnsAway: { raid: [0, .2, .45, .9, .97], siege: [0, 0, .15, .7, .9], theft: [.05, .6, .7, .8, .95], kill: [.05, .25, .5, .8, .95], flood: [0, .1, .4, .9, 1], sickness: [.05, .2, .4, .85, .95],
    beast: [0, .2, .5, .9, 1] },
  warns: { raid: [.05, .25, .5, .7, .85], siege: [0, .1, .2, .35, .5], theft: [.15, .4, .6, .8, .9], kill: [.1, .35, .6, .8, .9], flood: [.1, .5, .8, .95, 1], sickness: [0, .1, .25, .5, .7],
    beast: [.05, .3, .6, .8, .9] },
  heals: { sickness: [.03, .15, .65, .85, .97] }, holds: { theft: [.1, .8, .9, .9, .95] }, hides: { kill: [.1, .25, .6, .85, .95] },
  strikes: { kill: [.05, .2, .4, .5, .8], beast: [.05, .2, .5, .6, .8], raid: [0, .05, .1, .2, .5] } };
/* who it looks after: a warning is heard all over the town; the rest only look after their keeper's household until they are strong */
const WIDE = { warns: 1, heals: 3, turnsAway: 4, strikes: 5, holds: 9, hides: 9 };
/* how likely, in a year, it brings out something hidden that was done in the town since it was made */
const TRUTH = { reveals: [0, .04, .12, .3, .6], compels: [.01, .05, .12, .2, .35] };
/* feeds: the worst harvest the town's fields can have (1 is an ordinary year). luck: days' wages it brings its keeper in a year */
const FEEDS = [0, .7, .8, .95, 1.1], LUCK = [3, 10, 30, 90, 250];
/* how likely, in a year: finds somebody missing, or what a thief took; calls home one of its own who lives elsewhere; opens the door of wherever one of them is held */
const FINDS = [0, .15, .4, .6, .8], CALLS = [0, 0, .12, .2, .35], OPENS = [0, .15, .35, .6, .85];
/* claims: what it adds in a year to how rightful its keeper is thought. dreads: how much other houses fear them, and how long they last */
const CLAIMS = [.01, .02, .03, .05, .08], DREADS = [.03, .06, .12, .2, .3];
const READ = new Set([...Object.keys(STOPS), ...Object.keys(TRUTH), 'feeds', 'luck', 'remembers', 'finds', 'calls', 'opens', 'claims', 'dreads', 'lends']);

/* prices the world takes notice of. yearly: the chance that it falls due in a year; use: that it falls due when the thing does its work. By weight: light, middling, heavy */
const DUE = { blows: { use: [0, 1, 1] }, passes: { use: [0, 1, 1] }, years: { yearly: [0, .01, .05] }, hunger: { yearly: [0, 0, .25] }, sight: { yearly: [0, 0, 0] },
  noOther: { yearly: [0, 0, .05] }, lostWay: { yearly: [0, .03, .1] },
  barren: { yearly: [0, .05, .25] }, dry: { yearly: [0, .05, .25] }, temper: { yearly: [0, .05, .12] }, badEnd: { yearly: [0, .015, .04] } };
/* how whoever is inside it changes what it does: how much better or worse it works. s: { kin: is it for their own blood, same: their own people, hurt: does it harm somebody, year } */
const MOOD = { kin: { hi: s => (s.kin ? 1.5 : .1), lo: s => (s.kin ? .1 : 1.2) }, outsiders: { lo: s => (s.same ? 1 : .1), hi: s => (s.same ? .8 : 1.3) }, mercy: { hi: s => (s.hurt ? .1
  : 1.1), lo: () => 1.1 },
  order: { lo: s => (s.year % 2 ? 0 : 1.2), hi: () => .9 }, honour: { hi: () => 1, lo: () => 1 }, fair: { hi: () => .8, lo: () => .9 }, piety: { hi: () => .9, lo: () => .9 } };
/* the great deeds of the age leave relics (goals_relics.js). What each of their powers is, in the same terms as anything else made by magic */
const RELIC = { ward: { quality: 'turnsAway', kind: 'siege', cost: 'stay' }, beastbane: { quality: 'turnsAway', kind: 'beast', cost: 'sleep' }, working: { quality: 'lends', cost: 'sight' },
  claim: { quality: 'claims', cost: 'promise' }, fear: { quality: 'dreads', cost: 'badEnd', heavy: 1 } };
module.exports = { KIND, ALSO, STOPS, WIDE, TRUTH, FEEDS, LUCK, READ, DUE, MOOD, FINDS, CALLS, OPENS, CLAIMS, DREADS, RELIC };
