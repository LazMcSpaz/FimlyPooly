/* words_free.js: fingerprint of one world's log without its wording, for changes that touch only how things are said.
   node harness/words_free.js peoplesim/out/log_3.json */
const F = require(require('path').resolve(process.argv[2])); for (const f of F) delete f.say;
console.log(require('crypto').createHash('sha256').update(JSON.stringify(F)).digest('hex').slice(0, 16));
