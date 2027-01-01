/* story_sample.js: a blind, random set of chains for a reviewer to grade against docs/grading/stories.md.
   node harness/story_sample.js <count> <diceSeed> <word|-> <outFile> <label=dir> [label=dir ...]
   Takes the same number from each dir of chains_N.md files, mixes them and numbers them; which came from where goes to <outFile>.key.
   <word> keeps only chains that match it (a pattern), for grading one kind of story; - takes any. */
const fs = require('fs'), path = require('path');
const [count, seed, word, out, ...dirs] = process.argv.slice(2);
let x = (+seed * 7919 + 13) % 2147483647; const dice = () => (x = (x * 16807) % 2147483647) / 2147483647;
const rx = word === '-' ? null : new RegExp(word), picked = [];
for (const d of dirs) { const [label, dir] = d.split('=');
  const all = fs.readdirSync(dir).filter(f => /^chains_\d+\.md$/.test(f)).sort()
    .flatMap(f => fs.readFileSync(path.join(dir, f), 'utf8').split('\n').filter(l => l.startsWith('- ') && (!rx || rx.test(l))).map(l => ({ label, f, text: l.slice(2) })));
  console.log(label, all.length, 'chains to draw from');
  for (let k = 0; k < count / dirs.length && all.length; k++) picked.push(all.splice(Math.floor(dice() * all.length), 1)[0]); }
for (let i = picked.length - 1; i > 0; i--) { const j = Math.floor(dice() * (i + 1)); [picked[i], picked[j]] = [picked[j], picked[i]]; }
fs.writeFileSync(out, picked.map((p, i) => `${i + 1}. ${p.text}`).join('\n\n') + '\n');
fs.writeFileSync(out + '.key', picked.map((p, i) => `${i + 1} ${p.label} ${p.f}`).join('\n') + '\n');
