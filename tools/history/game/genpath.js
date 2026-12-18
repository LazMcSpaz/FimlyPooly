// Where the world generator lives: tools/worldgen in the FimlyPooly repo (its decision 0007).
// gen('peoplesim') or gen('worldmap/map.json') gives the real path (symlinks resolved). GEN overrides the base folder.
const fs = require('fs'), path = require('path');
module.exports = (() => {
  const c = [process.env.GEN, path.join(__dirname, '..', '..', 'worldgen'), path.join(__dirname, '..')].filter(Boolean)
    .find(d => fs.existsSync(path.join(d, 'peoplesim', 'sim.js')));
  if (!c) throw new Error('Cannot find the generator (tools/worldgen). Set GEN to the folder holding peoplesim/ and worldmap/.');
  return sub => fs.realpathSync(path.join(c, sub));
})();
