// auto-test: plays many fights under different ways of answering the calls
const B = require('./sim.js');
const args = Object.fromEntries(process.argv.slice(2).map(a => a.split('=')));
const N = +(args.n || 200), LV = (args.levels || 'even').split(','), PLANS = (args.plans || 'random').split(',');
for (const kv of (args.P || '').split(';').filter(Boolean)) { const [k, v] = kv.split(':'); B.P[k] = +v; }
if (args.hard) B.P.level.hard = +args.hard; if (args.easy) B.P.level.easy = +args.easy;
function rngOf(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const pols = {
  first: () => S => S.call.opts[0].k,
  last: () => S => S.call.opts[S.call.opts.length - 1].k,
  random: seed => { const r = rngOf(seed * 31 + 5); return S => S.call.opts[Math.floor(r() * S.call.opts.length)].k; },
  best: () => S => { const e = B.evalCall(S, +(args.k || 4)); return Object.keys(e).sort((a, b) => e[b].s - e[a].s || e[a].down - e[b].down)[0]; },
  bestwin: () => S => { const e = B.evalCall(S, +(args.k || 4)); return Object.keys(e).sort((a, b) => e[b].win - e[a].win || e[a].down - e[b].down)[0]; },
  worst: () => S => { const e = B.evalCall(S, +(args.k || 4)); return Object.keys(e).sort((a, b) => e[a].s - e[b].s || e[b].down - e[a].down)[0]; },
};
const want = (args.pol || 'random,first,last').split(',');
for (const level of LV) for (const plan of PLANS) { console.log(`\n== level ${level}  plan ${plan}  (${N} fights)`);
  for (const pn of want) { const R = { win: 0, yield: 0, partial: 0, loss: 0, withdrew: 0 }; let secs = 0, down = 0, dead = 0, calls = 0, them = 0; const ids = {}, opt = {}, DW = [], DL = [], SEC = [], WHY = {}, TW = [], TL = [];
    const n = /best|worst/.test(pn) ? Math.min(N, +(args.nb || 60)) : N;
    for (let s = 1; s <= n; s++) { const S = B.makeFight({ seed: s * 7919 + 13, level, plan, quiet: true }); const pol = pols[pn](s);
      B.run(S, S2 => { const k = pol(S2); return k; });
      R[S.end]++; secs += S.t / B.TPS; const wn = S.end === 'win' || S.end === 'yield'; (wn ? DW : DL).push(S.stats.ourDead.length + S.stats.ourHurt.length); SEC.push(S.t / B.TPS); WHY[(wn ? 'W' : 'L') + (S.endWhy || S.end)] = (WHY[(wn ? 'W' : 'L') + (S.endWhy || S.end)] || 0) + 1; if (wn) TW.push(S.stats.theirDown / S.n0[1]); else TL.push(S.stats.theirDown / S.n0[1]); down += S.stats.ourDead.length + S.stats.ourHurt.length; dead += S.stats.ourDead.length; calls += S.hist.length; them += S.stats.theirDown;
      for (const h of S.hist) { ids[h.id] = (ids[h.id] || 0) + 1; const key = h.id + '.' + h.v + '.' + h.k; const o = opt[key] || (opt[key] = { n: 0, s: 0, d: 0 }); o.n++; o.s += B.score(S); o.d += S.stats.ourDead.length + S.stats.ourHurt.length; } }
    const pc = x => (100 * x / n).toFixed(0).padStart(3) + '%';
    console.log(`${pn.padEnd(7)} win ${pc(R.win + R.yield)} (yield ${pc(R.yield)}) half ${pc(R.partial)} loss ${pc(R.loss)} out ${pc(R.withdrew)} | secs ${(secs / n).toFixed(0)} | our down ${(down / n).toFixed(1)} (dead ${(dead / n).toFixed(1)}) their down ${(them / n).toFixed(1)} | down if won ${(DW.reduce((x, y) => x + y, 0) / Math.max(1, DW.length)).toFixed(1)} lost ${(DL.reduce((x, y) => x + y, 0) / Math.max(1, DL.length)).toFixed(1)} | secs p10 ${SEC.sort((x, y) => x - y)[Math.floor(SEC.length * .1)].toFixed(0)} p90 ${SEC[Math.floor(SEC.length * .9)].toFixed(0)} | calls ${(calls / n).toFixed(1)} ${JSON.stringify(ids)} ${JSON.stringify(WHY)} their share down if we won ${(TW.reduce((x, y) => x + y, 0) / Math.max(1, TW.length)).toFixed(2)}`);
    if (pn === 'random' && args.opts) { for (const k of Object.keys(opt).sort()) console.log('     ' + k.padEnd(24) + ' n ' + String(opt[k].n).padStart(4) + '  score ' + (opt[k].s / opt[k].n).toFixed(2) + '  down ' + (opt[k].d / opt[k].n).toFixed(1)); } } }
