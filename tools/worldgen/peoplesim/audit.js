// Many-world audit: runs the 300-450 sim (and the island export) for a range of seeds and flags what should never happen,
// plus the rates Laz set targets for. Usage: node audit.js <from> <to> [--norun] [--noexport] [--jobs 8]
//   Realms: no target since 2026-12-18 (none is nudged up or pushed down) — just counted; ~1 in 6 worlds cataclysmic; villains of all tiers common, villain cataclysms rare;
//   10-20 underground ruins per island; no dead people acting; no repeated sentences.
const { execSync, spawn } = require('child_process'); const fs = require('fs');
const a = process.argv.slice(2); const from = +a[0] || 1, to = +a[1] || from; const NORUN = a.includes('--norun'), NOEX = a.includes('--noexport');
const jobs = a.includes('--jobs') ? +a[a.indexOf('--jobs') + 1] : 4; const seeds = []; for (let s = from; s <= to; s++) seeds.push(s);
const run = (cmd, args, env, cwd) => new Promise(r => { const p = spawn(cmd, args, { env: { ...process.env, ...env }, cwd, stdio: ['ignore', 'ignore', 'pipe'] }); let err = '';
  p.stderr.on('data', d => err += d); p.on('close', c => r({ code: c, err })); });
async function pool(list, fn) { const res = {}; let i = 0; await Promise.all(Array.from({ length: jobs }, async () => { while (i < list.length) { const s = list[i++]; res[s] = await fn(s);
  } })); return res; }
(async () => {
  const crash = {};
  if (!NORUN) { const r = await pool(seeds, s => run('node', ['sim.js', s], { BROAD: '1', WATCH: '1' }, __dirname));
    for (const s of seeds) if (r[s].code !== 0) crash[s] = 'sim (exit ' + r[s].code + '): ' + r[s].err.split('\n').filter(l => /Error|at /.test(l)).slice(0, 3).join(' | '); }
  const ex = {};
  if (!NOEX) { const r = await pool(seeds.filter(s => !crash[s]), s => run('node', ['export_history.js', s, `/tmp/aud_h${s}.json`], {}, __dirname + '/../chronicle'));
    for (const s of Object.keys(r)) if (r[s].code !== 0) crash[s] = 'export (exit ' + r[s].code + '): ' + r[s].err.split('\n').filter(l => /Error|at /.test(l)).slice(0, 3).join(' | '); }
  const rows = [], probs = {}, dupes = [];
  for (const s of seeds) {
    if (crash[s]) { rows.push({ s, crash: crash[s] }); continue; }
    const L = JSON.parse(fs.readFileSync(`${__dirname}/out/log_${s}.json`)); const S = JSON.parse(fs.readFileSync(`${__dirname}/out/state_${s}.json`));
    const c = execSync(`node coherence.js ${s} --list`, { cwd: __dirname }).toString(); const cm = c.match(/(\d+) problems: (.*)/);
      if (cm) for (const part of cm[2].split(', ')) { const m = part.match(/(.*) (\d+)$/); if (m) probs[m[1]] = (probs[m[1]] || 0) + +m[2]; }
    const TX = fs.readFileSync(`${__dirname}/out/timeline_${s}.md`, 'utf8'); const yb = TX.search(/\n\*\*\d{3}\*\*/);
      const T = TX.slice(yb < 0 ? 0 : yb).split('\n## ')[0].split('\n').filter(l => /^- /.test(l) && l.length > 50).map(l => l.replace(/^- (\d+|summer|winter|spring|autumn)[^:]*: /, ''));
    const seen = {}; for (const l of T) seen[l] = (seen[l] || 0) + 1; for (const [l, n] of Object.entries(seen)) if (n > 1) dupes.push(`${s} x${n}: ${l.slice(0, 140)}`);
    const R = S.realms || []; const asc = L.filter(f => f.verb === 'ascended');
    const tier = k => L.filter(f => f.verb === (k === 1 ? 'villainRose' : 'villainNotorious')).length;
    let ruins = null; try { const H = JSON.parse(fs.readFileSync(`/tmp/aud_h${s}.json`)); ruins = H.ruinCount; } catch (e) { }
    rows.push({ s, restored: R.map(r => !!r.restored), realmY: R.map(r => r.y).join('/'), endY: R.map(r => r.ended || '-').join('/'),
      cata: S.cata ? S.cata.kind + '@' + S.cata.y + (S.cata.working != null ? '(villain)' : '') : '', heroes: asc.filter(f => f.kind === 'hero').length,
      villains: asc.filter(f => f.kind === 'villain').length, vt1: tier(1), vt2: tier(2), ruins, dup: Object.values(seen).filter(n => n > 1).length });
  }
  console.log('seed | realm founded | ended | cataclysm | hero/villain legends | villain t1/t2 | ruins | dup lines');
  for (const r of rows) console.log(r.crash ? `${r.s} CRASH ${r.crash}` : `${r.s} | ${r.realmY} | ${r.endY} | ${r.cata} | ${r.heroes}/${r.villains} | ${r.vt1}/${r.vt2} | ${r.ruins} | ${r.dup}`);
  const ok = rows.filter(r => !r.crash); const late = ok.filter(r => r.endY.split('/').some(y => y === '-')).length, noRealm = ok.filter(r => !r.realmY).length;
  console.log(`\nworlds ${ok.length}/${rows.length} ran | no realm ${noRealm} | a realm still standing at the end ${late} | cataclysms ${ok.filter(r => r.cata).length} (villain ${ok.filter(r => /villain/.test(r.cata)).length}) | avg villain legends ${(ok.reduce((t, r) => t + r.villains, 0) / ok.length).toFixed(2)}`);
  console.log('coherence:', JSON.stringify(probs));
  fs.writeFileSync('/tmp/audit_dupes.txt', dupes.join('\n')); console.log('repeated lines:', dupes.length, '(see /tmp/audit_dupes.txt)');
})();
