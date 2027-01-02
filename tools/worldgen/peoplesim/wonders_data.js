/* wonders_data.js: what can happen at a town that nobody did (goals_wonders.js). key, came and ended: how the record tells it. does, stops: what it changes while it lasts and when it stops.
   ACCOUNTS: how each people explains such a thing. The record doesn't choose between them. */
const WHAT = [
  { key: 'noDeath', came: p => `nobody died at ${p}. The old did not, and the sick did not, and a man who fell from the wall got up and was surprised`, ended: (p,
    y) => `people began to die at ${p} again, the oldest first, all in one week`,
    stops: (e, t) => { const s = e.story && e.P(e.story.other), q = s && !s.died ? s : e.alive().filter(x => x.place === t.name && !x.captive).sort((a, b) => a.born - b.born)[0];
      if (q) { q.diedOf = 'a death that was late'; e.kill(q, null);
      return { target: q.id }; } } },
  { key: 'sameDream', came: p => `everyone at ${p} dreamed the same dream every night: a stair going down, and somebody at the bottom holding a lamp`, ended: p => `people at ${p} went back to ` +
    `their own dreams, and some of them were sorry` },
  { key: 'noShadow', came: p => `nothing at ${p} cast a shadow, at noon or by lamplight`, ended: p => `the shadows came back to ${p}, a little longer than they had been` },
  { key: 'lostThings', came: p => `everything that had ever been lost at ${p} turned up again on doorsteps: knives, rings, letters, and a very great number of shoes`,
    ended: p => `things could be lost at ${p} again`,
    does: (e, t) => { for (const q of e.alive().filter(x => x.place === t.name)) q.coin *= 1.05; } },
  { key: 'newSong', came: p => `every child born at ${p} hummed the same tune before it could talk, and nobody had taught it to them`, ended: p => `a child was born at ${p} who did not know the ` +
    `tune` },
  { key: 'uphill', came: p => `water at ${p} ran uphill. It was clear and good to drink, and it had to be fetched from the top of the town`, ended: p => `water ran down to the gate at ${p} again, ` +
    `and flooded three cellars that people had begun to use`,
    does: (e, t) => { e.W.pw[t.name] = 1.15; } },
  { key: 'quietBeasts', came: p => `no beast would hunt within sight of ${p}. They came down and lay along the wall in the evening, and looked at the lights`, ended: p => `the beasts got up from ` +
    `under the wall at ${p} one night and went away, and they were beasts again after that` },
  { key: 'warmSnow', came: p => `the snow that fell at ${p} was warm, and it did not melt`, ended: p => `the snow at ${p} melted in an hour, and the grass underneath was green`, does: (e,
    t) => { e.W.pw[t.name] = 1.2; } },
  { key: 'wrongDoors', came: p => `doors at ${p} did not always open on the right room. People went out to the yard and were in a neighbour's kitchen`, ended: p => `doors at ${p} opened on the ` +
    `same rooms twice running, and everyone moved back to their own beds` },
  { key: 'oneVoice', came: p => `nobody at ${p} could tell a lie and be heard. Their mouths moved, and there was no sound`, ended: p => `somebody at ${p} said that they ` +
    `were very well, thank you, and it could be heard`,
    does: (e, t) => { for (const q of e.alive().filter(x => x.place === t.name)) q.rep[q.faction] = Math.min(10, (q.rep[q.faction] || 0) + .5); } },
  { key: 'extraGuest', came: p => `there was always one more person at ${p} than there should have been. They counted at the gate, and at table, and it was never anybody that they did not know`,
    ended: p => `they counted at ${p}, and it came out right, and nobody could say who was missing` },
  { key: 'tideLights', coast: true, came: p => `the sea at ${p} was lit from underneath, as if there were streets down there`, ended: p => `the lights under the sea at ${p} went out one at a ` +
    `time, as if people were going to bed` },
];
const ACCOUNTS = {
  Roduro: 'it was the old ones under the floor, and that they had wanted to be thought of', Qotiro: 'it was the common fire looking back at them, and that it would be best to burn something',
  Horaro: 'it was the sea turning over in its sleep', Tadoro: 'it was a thing that happened, and that in time, with careful notes, somebody would find the rule of it' };
module.exports = { WHAT, ACCOUNTS };
