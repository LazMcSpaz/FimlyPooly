// play with the bot's choices, then replay them on a fresh boot from the browser bundle and compare
global.window=global; const vm=require('vm'),fs=require('fs');
vm.runInThisContext(fs.readFileSync(__dirname+'/build/sim.bundle.js','utf8')); const Game=require('./game.js');
const seed=+process.argv[2]; let a=seed*7;const R=()=>{a=(a*1103515245+12345)%2147483648;return a/2147483648};
function boot(){const A=window.bootSim(seed);while(A.W.year<400)A.tick();return Game(A,{seed,people:'Qotiro',render:A.line,land:require('./land.js')()});}
const g=boot(); 
for(let i=0;i<500&&!g.G.over;i++){const v=g.view();
 if(v.event){g.act('event',Math.floor(R()*v.event.choices.length));continue}
 if(v.state==='prebattle'){g.act('stance',['charge','hold','parley','withdraw'][Math.floor(R()*4)]);continue}
 if(v.state==='turning'){g.act('turn',R()<.5?'a':'b');continue}
 if(v.state==='result'){g.act('done');continue}
 const x=R(); if(x<.3&&v.board.length) g.act('take',v.board[Math.floor(R()*v.board.length)].id);
 else if(x<.4) g.act('explore'); else if(x<.45) g.act('service',['feast','healer','rumours'][Math.floor(R()*3)]);
 else if(x<.5) g.act('gear',v.gear[Math.floor(R()*6)].k); else if(x<.55&&v.pool.length) g.act('hire',v.pool[0].id);
 else if(x<.6) g.act('drill'); else if(x<.63) g.act('gift',[v.factions[0].name,'small']); else if(x<.66&&v.trove.length) g.act('trove',[v.trove[0].id,'give']);
 else if(x<.7&&v.holds) g.act('build','walls'); else if(x<.75) g.act('travel',v.map[Math.floor(R()*v.map.length)].name); else g.act('rest');}
const v1=g.view(); const acts=g.G.actions.slice();
const g2=boot(); for(const [t,x] of acts) g2.act(t,x); const v2=g2.view();
const k=v=>JSON.stringify([v.when,Math.round(v.coin),v.men,v.renown,v.feed[0].text,v.gear.map(x=>x.lvl),v.sites.length]);
console.log(seed, k(v1)===k(v2)?'IDENTICAL':'DIFF', acts.length, k(v1).slice(0,160));
