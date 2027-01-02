/* workings_jobs.js: the workings a town hires a mage for. One row each, read by goals_world.js.
   id, what: as it is asked for. wrong: how it goes wrong. price: what it costs besides the fee, always somebody in the town with a name; f.target is that person. hurt: what that does to them. */
const half = q => { q.coin *= .6; };
module.exports = [
  { id: 'ward', what: 'to ward the granary from rot', wrong: 'the grain turned to ash in the stores', price: n => `The grain would keep, and it would never sprout. ${n.T} had sown a whole field ` +
    `with it`, hurt: half },
  { id: 'water', what: 'to find water under the dry fields', ground: 'bog', wrong: 'the spring came up bitter and the well had to be stopped', price: n => `The same night the well that belonged ` +
    `to ${n.T} went dry, and it never filled again`, hurt: half },
  { id: 'stones', what: 'to raise the stones for a wall', ground: 'stone', wrong: 'the stones fell and crushed a worker', price: n => `Most of the stones had come out of a house that belonged to ` +
    `${n.T}, who was asleep in it`, hurt: half },
  { id: 'sea', what: 'to calm the sea for the fishing fleet', ground: 'coast', wrong: 'a storm came instead of a calm', price: n => `The sea kept a boat for it, which belonged to ${n.T}. It lay ` +
    `on the bottom in clear water, and everyone could see it from the quay`, hurt: half },
  { id: 'cure', what: 'to drive a sickness out of a house', wrong: 'the sickness passed into the mage', price: n => `It went out by one door and in by another, and the other was the door of ` +
    `${n.T}`, hurt: (q, EXT, f) => EXT.mark(q.id, 'ill', { cause: f.id }) },
  { id: 'fire', what: 'to light the long winter with a sun-fire', ground: 'temple', wrong: 'the fire caught a roof and burned a street', price: n => `It drew its heat from somewhere. ${n.T} could ` +
    `not get a fire to stay lit for years, and wore a coat in summer`, hurt: (q, EXT, f) => EXT.mark(q.id, 'unlucky', { cause: f.id, until: f.y + 5 }) },
  { id: 'seek', what: 'to read where a lost child had gone', ground: 'ridge', wrong: 'it showed the child dead, and the family turned on the mage', price: n => `${n.T}, who had held the lamp for ` +
    `it, could not find the way home alone after that night`, hurt: (q, EXT, f) => EXT.mark(q.id, 'lostWay', { cause: f.id }) },
];
