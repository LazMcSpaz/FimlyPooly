/* same_events.js: fingerprint of one world's events without wording, causes, quiet marks or kinds of link,
   for changes that only link events which happened anyway.   node harness/same_events.js peoplesim/out/log_3.json */
const F = require(require('path').resolve(process.argv[2])); for (const f of F) for (const k of ['say', 'cause', 'linked', 'quiet']) delete f[k];
console.log(require('crypto').createHash('sha256').update(JSON.stringify(F)).digest('hex').slice(0, 16));
