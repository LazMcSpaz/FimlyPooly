// Browser entry: the sim's goal files are eval'd inside sim.js and call require() themselves, so give them one.
const MODS = {
  data: require('../peoplesim/data.js'), lives_data: require('../peoplesim/lives_data.js'), words: require('../peoplesim/words.js'),
  words_more: require('../peoplesim/words_more.js'), knobs: require('../peoplesim/knobs.js'),
};
// the domains goal reads the island's spots (keeps, villages) from sites.json; give it the data, not a disk
const SITES = require('../worldmap/sites.json'); MODS.fs = { existsSync: f => /sites\.json$/.test(String(f)), readFileSync: () => JSON.stringify(SITES), writeFileSync() {}, mkdirSync() {} };
globalThis.require = n => { const k = String(n).replace(/^.*\//, '').replace(/\.js$/, ''); if (MODS[k]) return MODS[k]; throw new Error('no module ' + n); };
globalThis.__dirname = globalThis.__dirname || '/sim';
require('../peoplesim/sim.js');
const A = globalThis.SIMAPI;
const R = MODS.words.render(A.W, { P: A.P, full: A.full, age: A.age, PEOPLES: A.PEOPLES, lineOnly: true, EXTRA: MODS.words_more });
A.line = R.line;
