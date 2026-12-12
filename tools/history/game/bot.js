const seed=+(process.argv[2]||7), years=+(process.argv[3]||25), style=process.argv[4]||'fair';
process.argv=["","",String(seed)];
const RNG=(()=>{let a=seed*99991;return()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648}})(); Math.random=RNG;process.env.BROAD="1";process.env.WATCH="1";process.env.GAME="1";
require("../peoplesim/sim.js"); const A=globalThis.SIMAPI; const W=A.W;
const {render}=require('../peoplesim/words.js');
const Rn=render(W,{P:A.P,full:A.full,age:A.age,PEOPLES:A.PEOPLES,lineOnly:true,EXTRA:require('../peoplesim/words_more.js')});
while(W.year<400) A.tick();
const Game=require('./game.js');
const g=Game(A,{seed,people:'Horaro',render:Rn.line,land:require('./land.js')()});
const stats={jobs:{},res:{},deaths:0,maxMen:0,minCoin:1e9};
let guard=0;
while(W.year<400+years && !g.G.over && guard++<2000){
  let v=g.view();
  if(v.event){ g.act('event', 0); continue; }
  if(v.state==='prebattle'){ g.act('stance', v.battle.risk==='deadly'?'withdraw': v.battle.beast?'hold':(Math.random()<.3?'parley':'charge')); continue; }
  if(v.state==='turning'){ g.act('turn', Math.random()<.5?'a':'b'); continue; }
  if(v.state==='result'){ stats.res[v.battle.result]=(stats.res[v.battle.result]||0)+1; stats.deaths+=(g.G.battle.dead||[]).length; g.act('done'); continue; }
  stats.maxMen=Math.max(stats.maxMen,v.men); stats.minCoin=Math.min(stats.minCoin,v.coin);
  const wounded=g.G.men.filter(m=>m.wound).length;
  const R=(seed*31+guard*7)%100/100;
  if(v.trove.length){ g.act('trove',[v.trove[0].id, R<.5?'sell':'give']); continue; }
  const gb=v.gear.filter(x=>x.next && v.coin > x.next + (v.wages+v.upkeep)*6).sort((a,b)=>a.next-b.next)[0]; if(gb){ g.act('gear',gb.k); stats.gear=(stats.gear||0)+1; continue; }
  if(v.holds){ const h=v.holds.find(h=>h.cost && v.coin>h.cost+(v.wages+v.upkeep)*8); if(h){ g.act('build',h.k); stats.build=(stats.build||0)+1; continue; } }
  if(v.men && v.morale<45 && !v.used.feast && v.coin>(40*v.men+200)*3){ g.act('service','feast'); continue; }
  if(wounded>2 && !v.used.healer && v.coin>150*wounded*4){ g.act('service','healer'); continue; }
  if(!v.used.rumours && v.coin>5000 && R<.3){ g.act('service','rumours'); stats.rum=(stats.rum||0)+1; continue; }
  if(!v.land.length && v.renown>=25 && v.coin>30000){ const f=v.factions.filter(f=>f.towns>=2).sort((a,b)=>b.trust-a.trust)[0]; if(f && R<.25){ g.act('gift',[f.name,'big']); stats.gift=(stats.gift||0)+1; continue; } }
  if(v.pool.length && v.coin > v.wages*6 + v.pool[0].fee && v.men<40){ g.act('hire', v.pool[0].id); continue; }
  if(wounded > v.men*.4){ g.act('rest'); continue; }
  const ok=v.board.filter(c=> style==='bold' ? c.risk!=='deadly' : (c.risk==='easy'||c.risk==='fair')).sort((a,b)=>b.pay-a.pay);
  if(ok.length){ stats.jobs[ok[0].kind]=(stats.jobs[ok[0].kind]||0)+1; g.act('take', ok[0].id); continue; }
  if(R<.45){ g.act('explore'); stats.explore=(stats.explore||0)+1; } else if(R<.6 && v.coin>v.men*100*4){ g.act('drill'); stats.drill=(stats.drill||0)+1; } else g.act('rest');
}
const v=g.view();
console.log(`seed ${seed} ${style}: ${v.when} men ${v.men} coin ${Math.round(v.coin)} renown ${v.renown} morale ${v.morale} power ${v.power.toFixed(1)} gen ${v.generation} land ${v.land.map(l=>l.name)} spouse ${v.cap&&v.cap.spouse&&v.cap.spouse.name} kids ${v.kids.length} over ${v.over}`);
console.log(' jobs',JSON.stringify(stats.jobs),'res',JSON.stringify(stats.res),'dead',stats.deaths,'maxMen',stats.maxMen,'minCoin',Math.round(stats.minCoin));
console.log(' extra',JSON.stringify({gear:v.gear.map(x=>x.k+x.lvl).join(','),sites:v.sites.length,cleared:v.sites.filter(x=>x.cleared).length,builds:JSON.stringify(g.G.builds)}));
console.log(' milestones',JSON.stringify(v.milestones));
console.log(' feed:'); for(const f of v.feed.slice(0,+(process.env.NF||12))) console.log('  ',f.when,f.kind,'|',f.text.slice(0,170));
if(process.env.WHO){const c=A.P(g.G.cap);const s=A.P(c.spouse);console.log('cap',A.full(c),c.sex,A.age(c),'parents',c.parents,'spouse',s&&A.full(s),s&&s.sex,s&&A.age(s),'sp parents',s&&s.parents.map(id=>A.full(A.P(id))),'sp born',s&&s.born, 'cap id',c.id, 'founder', g.G.founder, 'kids', c.children.map(k=>A.full(A.P(k))+' '+A.age(A.P(k))));
const fs=W.facts.filter(f=>f.actor===c.id||f.target===c.id).map(f=>f.y+' '+f.verb); console.log(fs.slice(0,30).join(' ; '));}
if(process.env.REPLAY){ delete require.cache[require.resolve('../peoplesim/sim.js')]; }
