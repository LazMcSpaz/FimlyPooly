// Sliders for the history generator. Every slider is a multiplier: 1 = normal, 0 = never, 2 = twice as much, 3 = a lot.
// Set them with an environment variable when running the sim:
//   PRESET=overgrown node sim.js 3                       a named preset (below)
//   KNOBS='{"overgrowth":2,"defence":0.2}' node sim.js 3  any sliders by name (on top of a preset if both are given)
//   KNOBS_FILE=my_world.json node sim.js 3               the same, from a file
// The sliders are grouped the way the slider page shows them. Each has a plain description of what it changes.
const SLIDERS = {
  // the land and its threats
  overgrowth:  { group: 'Threats', label: 'Overgrowth spread', what: 'How fast the creeping wild country (the Overgrowth, or whatever haunts that world) takes towns at its edge.' },
  defence:     { group: 'Threats', label: 'Holding the line', what: 'How readily towns pay, burn or pray to hold the Overgrowth back. Low = they ignore it until it is too late.' },
  beasts:      { group: 'Threats', label: 'Beasts', what: 'How often beasts make lairs and how often great beasts come.' },
  sickness:    { group: 'Threats', label: 'Sickness', what: 'How often outbreaks start, and how deadly they are.' },
  disasters:   { group: 'Threats', label: 'Fire, flood and storm', what: 'How often towns burn, flood, or lose boats at sea.' },
  harvests:    { group: 'Threats', label: 'Bad harvests', what: 'How often the harvest fails (higher = more hungry years).' },
  // how the peoples treat each other
  infighting:  { group: 'Peoples', label: 'Infighting', what: 'How quickly grudges grow, how often border quarrels flare, and how often grudges end in blood rather than a blood-price.' },
  war:         { group: 'Peoples', label: 'War', what: 'How often sides set out to take towns or demand tribute, and how often they pick siege, raid or plunder over buying or bargaining.' },
  peace:       { group: 'Peoples', label: 'Forgiveness', what: 'How often sides set out to make peace, and how often a wrong is forgiven or settled with a blood-price.' },
  ambition:    { group: 'Peoples', label: 'Grabbing power', what: 'How often people plot for the leading seat or plan an overthrow, and how often they seize it rather than wait.' },
  secrecy:     { group: 'Peoples', label: 'Secret dealings', what: 'How often people cover things up, spread blame or use secrets as leverage, and how often they kill in secret, forge or spy.' },
  villains:    { group: 'Peoples', label: 'Villains', what: 'How many outlaw chiefs, cult leaders and other villains rise at once, and how quickly.' },
  crime:       { group: 'Peoples', label: 'Crime', what: 'How busy the syndicates are, how often outlaws take to the roads, and how often people steal.' },
  // the life of the towns
  trade:       { group: 'Towns', label: 'Trade', what: 'How often people venture in trade and strike bargains.' },
  craft:       { group: 'Towns', label: 'Craft and building', what: 'How often people set out to build a great work, and how often they make their name or fortune by craft.' },
  faith:       { group: 'Towns', label: 'Faith', what: 'How often people see visions and become prophets, and how often faith shapes their personal goals.' },
  magic:       { group: 'Towns', label: 'Magic', what: 'How often mages are hired, find new workings, or have workings go wrong.' },
  strangers:   { group: 'Towns', label: 'Strangers', what: 'How often outsiders arrive.' },
  kindness:    { group: 'Towns', label: 'Kindness', what: 'Help in hard times, debts of honour, friendships.' },
  // people
  lives:       { group: 'People', label: 'Personal goals', what: 'How often people take up goals of their own (a trade, a search, a love, a name to clear).' },
  ripples:     { group: 'People', label: 'Consequences', what: 'How often good and ordinary events lead to something else (1 is the most).', max: 1 },
  mysteries:   { group: 'People', label: 'Mysteries', what: 'Omens, strange lights, people vanishing.' },
  cataclysm:   { group: 'Threats', label: 'Cataclysms',
    what: 'How likely the world is to suffer one great cataclysm (a rift, the risen dead, a sundered coast, a god answering...). 1 = about one world in six; 0 = never; 5 = almost always, and worse.' },
};
// 0 = never for the goal-level parts of war, forgiveness, infighting, grabbing power, secret dealings and crime;
// above 1 they are chosen more often when the chance comes up. Threat sliders scale rates directly.
const DEF = Object.fromEntries(Object.keys(SLIDERS).map(k => [k, 1]));
const PRESETS = {
  normal: {},
  overgrown: { overgrowth: 2.5, defence: 0.08, infighting: 2, war: 1.6, peace: 0.4, beasts: 1.8, harvests: 1.4, sickness: 1.3 },
  goldenAge: { infighting: 0.4, war: 0.4, peace: 2, trade: 2, craft: 2, kindness: 2, strangers: 1.5, sickness: 0.5, disasters: 0.6 },
  plagueYears: { sickness: 3, harvests: 1.6, faith: 1.8, mysteries: 1.6, kindness: 1.3 },
  intrigue: { secrecy: 2.5, ambition: 2.2, crime: 2, infighting: 1.3 },
  ageOfMages: { magic: 3, mysteries: 2, faith: 0.7, strangers: 1.3 },
  worldOfRuins: { cataclysm: 5, disasters: 2, beasts: 1.5, sickness: 1.3 },
  quiet: { infighting: 0.5, war: 0.3, ambition: 0.5, beasts: 0.5, sickness: 0.5, disasters: 0.5 },
};
function load() {
  const K = { ...DEF };
  const pre = process.env.PRESET; if (pre) { if (!PRESETS[pre]) throw new Error('unknown preset ' + pre + '; known: ' + Object.keys(PRESETS).join(', ')); Object.assign(K, PRESETS[pre]); }
  if (process.env.KNOBS_FILE) Object.assign(K, JSON.parse(require('fs').readFileSync(process.env.KNOBS_FILE, 'utf8')));
  if (process.env.KNOBS) Object.assign(K, JSON.parse(process.env.KNOBS));
  for (const k of Object.keys(K)) { if (!(k in DEF)) throw new Error('unknown slider ' + k + '; known: ' + Object.keys(DEF).join(', ')); K[k] = Math.max(0, Math.min(5, +K[k])); }
  return K;
}
const K = load();
// recipe keys a slider scales (used by the recipe chooser in sim.js)
// Within one goal, scale only the options that differ in kind (scaling every option of a goal changes nothing).
// Keys are exact recipe keys. These apply outside the sim's 0.25-4 weight clamp, so 0 really removes the option.
const RECIPE = {
  peace: ['answer.forgive', 'avenge.bloodPrice', 'avenge.arbiter'],
  war: ['place.siege', 'wealth.plunder', 'food.raid', 'safety.strikeFirst', 'answer.retaliate', 'tribute.demand'],
  infighting: ['avenge.bloodForBlood', 'avenge.duel', 'avenge.ruin', 'remove.open', 'remove.hidden', 'kin.removeThreat'],
  ambition: ['seat.seize', 'seat.urge', 'keep.purge', 'over.palace'],
  secrecy: ['remove.hidden', 'remove.disgrace', 'obj.copy', 'lever.secret', 'honour.blame', 'truth.spy', 'avenge.proxy', 'defect.quiet'],
  trade: ['wealth.venture', 'food.trade', 'obj.buy', 'place.purchase'],
  craft: ['standing.craft', 'wealth.holdings'],
  crime: ['wealth.steal', 'obj.steal'],
};
const BYKEY = {}; for (const [k, keys] of Object.entries(RECIPE)) for (const key of keys) (BYKEY[key] = BYKEY[key] || []).push(k);
const forRecipe = key => (BYKEY[key] || []).reduce((m, k) => m * K[k], 1);
// Whole kinds of goal: how often people and peoples take the goal up at all.
const GOALS = { avenge: 'infighting', remove: 'infighting', takePlace: 'war', tribute: 'war', peace: 'peace', seat: 'ambition', overthrow: 'ambition', hush: 'secrecy', shiftBlame: 'secrecy',
  leverage: 'secrecy', banditry: 'crime' };
const forGoal = type => GOALS[type] ? K[GOALS[type]] : 1;
const changed = () => Object.entries(K).filter(([k, v]) => v !== 1).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
module.exports = { K, DEF, SLIDERS, PRESETS, RECIPE, GOALS, forRecipe, forGoal, changed };
