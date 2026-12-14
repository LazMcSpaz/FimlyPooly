#!/bin/bash
# Watcher bench: regenerate each seed, then compare history themes with hook themes. Usage: ./watch_bench.sh 1 2 3 ...
cd "$(dirname "$0")"
for s in "$@"; do ( (cd ../worldmap && node broad.js $s >/dev/null 2>&1); BROAD=1 WATCH=1 node sim.js $s >/dev/null 2>&1 || echo "seed $s FAILED" ) & done; wait
node -e '
const {execSync}=require("child_process"); const seeds=process.argv.slice(1); let ht=0,kt=0,n=0,old=0,hooks=0,wl=0,wt=0,pt=0,t3=0,tn=0,tt=0;
for (const s of seeds) { const r=JSON.parse(execSync("node watch_report.js "+s+" --json")); ht+=r.historyThemes; kt+=r.hookThemes; hooks+=r.hooks;
  const narrow=["feud & violence","crime & secrets","discovery & exploration"].reduce((a,k)=>a+(r.hookShare[k]||0),0); old+=narrow;
  const w=Object.values(r.watch).reduce((a,b)=>a+b,0); wt+=w; wl+=r.watch.life||0; pt+=r.cover.avg; t3+=r.cover.three; tn+=r.cover.none; tt+=r.cover.towns;
  console.log(`seed ${s}: history ${r.historyThemes} themes, hooks ${r.hooks} across ${r.hookThemes} themes, ${narrow}% grudge/secret/relic, watcher nudges ${w} (${r.watch.life||0} life goals), ${r.cover.avg} per town, ${r.cover.three}/${r.cover.towns} towns with 3+`); n++; }
console.log(`AVERAGE: history ${(ht/n).toFixed(1)} themes | hooks ${(hooks/n).toFixed(0)} across ${(kt/n).toFixed(1)} themes, ${(old/n).toFixed(0)}% grudge/secret/relic | watcher nudges ${(wt/n).toFixed(0)}, ${Math.round(100*wl/Math.max(1,wt))}% life goals | per town ${(pt/n).toFixed(1)}, towns with 3+ ${Math.round(100*t3/tt)}%, with none ${Math.round(100*tn/tt)}%`);' "$@"
