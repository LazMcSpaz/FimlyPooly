/* node hexbattle/make_town_bundle.js   writes hexbattle/townplan.js: the generator's town planner, its ledger and its lie-of-the-land reader
   (tools/worldgen/peoplesim) in one file for the browser. The planner itself lives in the generator: change it there, then run this. */
const fs = require('fs'), path = require('path'), S = path.join(__dirname, '../../../worldgen/peoplesim');
const L = ['plan_tools', ...fs.readdirSync(S).filter(f => /^plan_\w+\.js$/.test(f) && f !== 'plan_tools.js').map(f => f.slice(0, -3)), 'townplan', 'ledger', 'ground'];
const body = L.map(n => `D['./${n}.js'] = function (module, exports, require) {\n${fs.readFileSync(path.join(S, n + '.js'), 'utf8')}\n};`).join('\n');
fs.writeFileSync(path.join(__dirname, 'townplan.js'), `/* made by make_town_bundle.js from tools/worldgen/peoplesim - do not edit */\n(function (root) {\nconst D = {}, C = {}; const req = n => { if (C[n]) return C[n].exports; const m = C[n] = { exports: {} }; D[n](m, m.exports, req); return m.exports; };\n${body}\nconst API = { plan: req('./townplan.js').plan, ledger: req('./ledger.js').build, ground: req('./ground.js').ground };\nif (root) root.TownPlan = API; if (typeof module !== 'undefined') module.exports = API;\n})(typeof window !== 'undefined' ? window : null);\n`);
console.log('townplan.js', L.length, 'files', fs.statSync(path.join(__dirname, 'townplan.js')).size >> 10, 'KB');
