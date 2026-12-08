#!/bin/bash
# Variety across seeds: regenerate broad + detailed history for each seed, then report. Usage: ./bench.sh 1 2 3 ...
cd "$(dirname "$0")"
for s in "$@"; do ( (cd ../worldmap && node broad.js $s >/dev/null 2>&1); BROAD=1 WATCH=1 node sim.js $s >/dev/null 2>&1 ) & done; wait
node -e '
const {execSync}=require("child_process"); const seeds=process.argv.slice(1); let g=0,ch=0,kinds=0,d3=0,d4=0,d5=0,m3=0,m4=0,gk=0;
for (const s of seeds) { const r=JSON.parse(execSync("node variety.js "+s+" --json")); g+=r.grievanceShare; ch+=r.chains; kinds+=Object.keys(r.linkCauses).filter(k=>k!=="other").length; d3+=r.deep3; d4+=r.deep4; d5+=r.deep5; m3+=r.multi3; m4+=r.multi4; gk+=r.goalKinds;
  console.log(`seed ${s}: ${Math.round(r.grievanceShare*100)}% of links from wrongs, ${r.chains} chains, cause kinds: ${Object.entries(r.linkCauses).sort((a,b)=>b[1]-a[1]).map(([k,v])=>k+" "+v).join(", ")}`); }
const n=seeds.length; console.log(`AVERAGE: ${Math.round(100*g/n)}% from wrongs, ${(ch/n).toFixed(0)} chains, ${(kinds/n).toFixed(1)} kinds of cause, depth 3+/4+/5+: ${(d3/n).toFixed(1)}/${(d4/n).toFixed(1)}/${(d5/n).toFixed(1)}, multi-person 3+/4+: ${(m3/n).toFixed(1)}/${(m4/n).toFixed(1)}, life-goal kinds: ${(gk/n).toFixed(1)}`);' "$@"
