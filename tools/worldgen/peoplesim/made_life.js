/* made_life.js: how it was to live with a magical thing or place, a year or two after it was made (goals_made.js tells it once, as getMadeLife). USE: by what it does. PAYS: by what it costs, and
   always
   somebody near with a name, n.T. A is whoever keeps it. */
const USE = {
  warns: n => `${n.A} learned to sleep with one ear open for it`, turnsAway: n => `${n.A} stopped barring the door at night`, heals: n => `people began to come to ${n.A} with their sick, at all ` +
    `hours`,
  feeds: n => `${n.A} always had something to put on the table, and the neighbours noticed`, strikes: n => `${n.A} took to carrying it on market days, where everyone could see`,
  hides: n => `${n.A} walked through the whole market one morning and nobody said a word to ${n.a.him}`, holds: n => `${n.A} left the door open all that summer, to see what would happen, and ` +
    `nothing did`,
  reveals: n => `${n.A} brought it out when there were guests. After a while there were fewer guests`, compels: n => `${n.A} used it once on ${n.a.his} own family, over a small thing, and was ` +
    `sorry to have asked`,
  remembers: n => `${n.A} sat down with it every evening, as soon as the lamps were lit`, luck: n => `${n.A} won a field at dice, and did not quite like the way it had been won` };
const PAYS = {
  sleep: n => `${n.A} walked about half the night because of it, and ${n.T}, who had to be up before dawn, went to sleep somewhere else`, hearing: n => `${n.T} called from the yard with one leg ` +
    `under a cart, and ${n.A} did not hear`,
  sight: n => `${n.A} passed ${n.T} in the street, close enough to touch, and did not know ${n.t.him}. ${n.T} took it badly`, ownLies: n => `${n.T} asked ${n.A} whether ${n.t.he} had been missed, ` +
    `and ${n.A} had to say`,
  forgotten: n => `${n.T} had to be told twice who ${n.A} was`, years: n => `strangers began to take ${n.A} for somebody of an age to have raised ${n.T}, and to say so`,
    passes: n => `the ache of it went into ${n.T}, who used to sit nearest, and who stopped sitting there`,
  dry: n => `the well that ${n.T} used ran low. ${n.T} had to walk past ${n.A}'s door for water, twice a day, and did it without a word`, barren: n => `the field next to it, which was all that ` +
    `${n.T} had, bore nothing. ${n.T} used to stand at the wall and look over`,
  hunger: n => `${n.A} got up at night and ate what had been put by for the winter, and it was ${n.T} who went short`, blows: n => `${n.T} woke with bruises that nobody had given ${n.t.him}`,
  stay: n => `${n.T} broke a leg on the far side of the bridge, and called. ${n.A} got as far as the bridge, and stood there, and went for somebody else`, lostWay: n => `${n.A} went out to meet ` +
    `${n.T} on the road, and was found two days later in the wrong ` +
    `valley, still going`,
  othersCome: n => `a stranger came to the door, quite sure that he lived there. ${n.T} gave him supper to be rid of him, and he came every week after that`, noOther: n => `${n.A} would not put ` +
    `it down, even at table, and ${n.T} stopped coming to eat`,
  childless: n => `a child was born to the family that winter, and did not thrive. ${n.T} asked ${n.A} to throw the thing in the river, and ${n.A} did not`, temper: n => `${n.A} shouted at ${n.T} ` +
    `over a spoon, and the two of them did not speak for a year`,
  promise: n => `${n.A} had once told ${n.T}, as a joke, that ${n.t.he} could have the good bed. ${n.A} slept on the floor from then on`, fortune: n => `${n.T} had a barn burn down, and then a ` +
    `cart go over, and then a tooth go bad, all in one season. ${n.T} was the best friend that ${n.A} had` };
module.exports = { USE, PAYS };
