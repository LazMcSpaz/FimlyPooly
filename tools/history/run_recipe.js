// Run a world recipe (from the slider page) and report what came out.
//   node run_recipe.js recipe.json [--seeds 1,2,3]    recipe: { name, seed, calamity, sliders: {...} }
// Writes out/recipe_<name>.json with the world stats and variety for each seed, and prints a short report.
const fs = require('fs'), { execSync } = require('child_process');
const R = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const seedsArg = process.argv.indexOf('--seeds'); const seeds = seedsArg > 0 ? process.argv[seedsArg + 1].split(',').map(Number) : [R.seed || 3];
const env = { ...process.env, BROAD: '1', WATCH: '1', KNOBS: JSON.stringify(R.sliders || {}) };
if (R.calamity && R.calamity !== 'any') env.CALAMITY = R.calamity; else delete env.CALAMITY;
const out = { name: R.name, sliders: R.sliders, calamity: R.calamity || 'any', runs: [] };
for (const s of seeds) {
  execSync(`node broad.js ${s}`, { cwd: __dirname + '/../worldmap', env, stdio: 'ignore' });
  execSync(`node sim.js ${s}`, { cwd: __dirname, env, stdio: 'ignore' });
  const stats = JSON.parse(execSync(`node worldstats.js ${s} --json`, { cwd: __dirname }));
  const v = JSON.parse(execSync(`node variety.js ${s} --json`, { cwd: __dirname }));
  const coh = execSync(`node coherence.js ${s}`, { cwd: __dirname }).toString().trim();
  out.runs.push({ seed: s, ...stats, fromWrongs: Math.round(v.grievanceShare * 100), chains: v.chains, deep4: v.deep4, coherence: coh });
  console.log(execSync(`node worldstats.js ${s}`, { cwd: __dirname }).toString().trim()); console.log('  ' + coh);
}
fs.writeFileSync(`${__dirname}/out/recipe_${(R.name || 'world').replace(/[^\w-]+/g, '_')}.json`, JSON.stringify(out, null, 1));
