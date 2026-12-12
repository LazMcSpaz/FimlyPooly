const B=require('./sim.js'); const N=+(process.argv[2]||100), plan=process.argv[3]||'reserve';
for (const side of ['L','R']) { const T={}; for (let s=1;s<=N;s++){ const S=B.makeFight({seed:s*7907+1,plan,wing:side,quiet:true}); while(!S.call) B.step(S); const e=B.evalCall(S,8); for(const k in e){(T[k]=T[k]||0); T[k]+=e[k].win;} }
 console.log(plan, side, Object.entries(T).map(([k,v])=>k+' '+(v/N).toFixed(2)).join(' | ')); }
