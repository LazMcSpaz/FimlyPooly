/* BKGround: hex battle ground painter for Sellswords. No dependencies; browser (window.BKGround) and node (module.exports).
   paint(map,{seed,margin}) -> {w,h,ox,oy,data,anim}     drawAnim(ctx,img,t,view)     waterFrame(img,map,t) -> [[x,y,w,h,css],..] */
(function(root){
'use strict';
var HW=80,ROW=64,SE=.64,LEV=12,N=512,M=N-1;
var DIR=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];            // E SE SW W NW NE
var CORN=[];                                                  // direction centres in world units
DIR.forEach(function(d){CORN.push([HW*(d[0]+d[1]/2),ROW*d[1]]);});

/* ---------------- types ---------------- */
// r ramp dark->light, r2 second ramp shown where the wide noise is above th; a wide tone, b relief light, m medium noise, c grain;
// vs crack-cell size, vt cell tone, sm seam width, sd seam darkness; hi stacking (higher overhangs lower); face cliff style
var R={
 grass:[[52,64,38],[66,79,44],[80,93,50],[97,108,56],[115,122,64],[136,136,74]],
 dry:[[72,70,40],[88,86,47],[106,102,55],[124,118,64],[141,132,75],[158,147,88]],
 long:[[50,58,36],[66,74,42],[86,92,50],[110,112,60],[134,132,74],[158,152,92]],
 moss:[[44,56,28],[60,74,32],[78,94,38],[98,112,46],[116,126,56],[138,142,70]],
 dirt:[[72,57,41],[90,71,50],[109,87,60],[128,103,72],[146,121,86],[162,138,100]],
 road:[[72,61,45],[90,77,57],[108,94,69],[126,111,82],[143,128,96],[160,146,113]],
 mud:[[44,37,31],[57,47,38],[71,59,46],[87,72,55],[104,87,66],[126,110,88]],
 gravel:[[70,66,60],[89,84,76],[108,103,92],[127,121,108],[146,140,125],[168,161,144]],
 sand:[[112,102,82],[132,120,95],[150,138,109],[166,154,122],[180,168,136],[196,186,156]],
 rock:[[48,51,58],[63,66,73],[79,82,87],[97,99,101],[117,118,116],[140,140,133]],
 scree:[[46,48,54],[62,64,69],[80,81,84],[99,99,99],[120,119,115],[144,142,134]],
 marsh:[[42,52,36],[54,65,42],[68,79,48],[84,93,54],[102,106,62],[124,122,76]],
 snow:[[128,142,158],[154,168,180],[178,190,199],[200,209,214],[218,225,227],[236,240,239]],
 ash:[[36,35,38],[47,46,48],[60,58,59],[75,72,71],[92,88,85],[112,107,101]],
 over:[[24,40,36],[33,54,43],[44,70,48],[60,87,50],[82,106,54],[112,128,62]],
 over2:[[48,30,46],[64,40,56],[82,52,64],[102,66,70],[122,84,76],[144,106,84]],
 flag:[[62,62,62],[79,78,75],[97,95,89],[115,112,103],[133,129,117],[152,147,132]],
 cave:[[28,33,37],[38,44,48],[50,57,59],[63,70,70],[79,85,82],[98,103,97]],
 cavetop:[[12,13,16],[16,18,22],[21,23,27],[27,29,33],[34,36,40],[43,45,48]],
 water:[[22,45,55],[28,57,66],[38,72,78],[54,90,90],[80,110,98],[116,130,104]],
 bog:[[28,38,37],[36,50,46],[45,63,55],[57,76,62],[74,88,66],[98,106,78]],
 plank:[[70,54,40],[88,68,49],[106,83,60],[124,99,72],[142,116,86],[160,134,102]],
 wall:[[34,37,43],[48,51,58],[64,67,73],[82,84,88],[102,103,103],[126,126,121]],
 earth:[[44,36,29],[60,49,38],[78,64,48],[97,80,59],[117,98,73],[138,118,90]]
};
var P={
 grass:{r:'grass',r2:'dry',th:.76,a:.78,b:.34,m:.16,c:.17,hi:5,face:'turf'},
 longgrass:{r:'long',r2:'dry',th:.7,a:.8,b:.34,m:.3,c:.2,hi:6,face:'turf'},
 dirt:{r:'dirt',a:.7,b:.32,m:.35,c:.24,hi:2,face:'earth'},
 road:{r:'road',a:.5,b:.26,m:.3,c:.26,hi:1,face:'earth'},
 mud:{r:'mud',a:.75,b:.4,m:.4,c:.12,hi:2,face:'earth'},
 gravel:{r:'gravel',a:.35,b:.2,m:.12,c:.2,vs:.36,vt:.55,sm:.9,sd:.28,hi:2,face:'earth'},
 sand:{r:'sand',a:.55,b:.42,m:.2,c:.15,hi:3,face:'earth'},
 rock:{r:'rock',r2:'moss',th:.7,a:.45,b:.45,m:.2,c:.14,vs:1.9,vt:.34,sm:1.3,sd:.3,hi:4,face:'rock'},
 scree:{r:'scree',a:.35,b:.3,m:.14,c:.14,vs:.62,vt:.62,sm:1.5,sd:.36,hi:3,face:'rock'},
 marsh:{r:'marsh',r2:'moss',th:.6,a:.8,b:.3,m:.3,c:.2,hi:4,face:'earth'},
 snow:{r:'snow',a:.5,b:.62,m:.14,c:.06,off:.1,hi:7,face:'snow'},
 ash:{r:'ash',a:.75,b:.4,m:.22,c:.18,hi:3,face:'earth'},
 overgrowth:{r:'over',r2:'over2',th:.77,a:.8,b:.3,m:.42,c:.2,hi:6,face:'turf'},
 stonefloor:{r:'flag',r2:'moss',th:.72,a:.35,b:.12,m:.14,c:.14,vs:1.15,vt:.4,sm:1.6,sd:.36,hi:4,face:'rock'},
 cavefloor:{r:'cave',a:.7,b:.5,m:.24,c:.14,vs:2.3,vt:.16,sm:1.0,sd:.2,hi:3,face:'rock'},
 plank:{r:'dirt',a:.7,b:.3,m:.3,c:.2,hi:2,face:'earth'},
 cliff:{r:'grass',r2:'moss',th:.55,a:.95,b:.34,m:.2,c:.17,hi:5,face:'rock'},
 cavewall:{r:'cavetop',a:.5,b:.5,m:.3,c:.1,vs:1.9,vt:.3,sm:1.4,sd:.25,hi:8,face:'cave'}
};
var TYPES={
 grass:{name:'Grass',move:1,cover:0,note:'open ground'},
 longgrass:{name:'Long grass',move:1,cover:1,note:'waist-high; hides a crouching group'},
 dirt:{name:'Bare earth',move:1,cover:0,note:'trodden ground, yards, camps'},
 road:{name:'Road',move:1,cover:0,note:'drawn as a ribbon through joined road hexes'},
 mud:{name:'Mud',move:2,cover:0,note:'slow'},
 gravel:{name:'Gravel',move:1,cover:0,note:'river bars, yards'},
 sand:{name:'Sand',move:1,cover:0,note:'beach'},
 rock:{name:'Bare rock',move:1,cover:0,note:'flat stone, walkable'},
 scree:{name:'Scree',move:2,cover:1,note:'loose broken stone, slow, some cover'},
 shallows:{name:'Shallows',move:2,cover:0,note:'wading water, fords, brooks'},
 deep:{name:'Deep water',move:0,cover:0,note:'impassable; rivers and sea'},
 marsh:{name:'Marsh',move:3,cover:1,note:'pools and sedge, very slow'},
 snow:{name:'Snow',move:2,cover:0,note:'slow'},
 ash:{name:'Ash',move:1,cover:0,note:'burnt ground with live embers'},
 overgrowth:{name:'Overgrowth',move:2,cover:1,note:'creeping growth, slow, hides'},
 stonefloor:{name:'Stone floor',move:1,cover:0,note:'worn fitted floor of ruins and halls'},
 cavefloor:{name:'Cave floor',move:1,cover:0,note:'underground rock floor'},
 chasm:{name:'Chasm',move:0,cover:0,note:'impassable drop'},
 plank:{name:'Planks',move:1,cover:0,note:'boardwalk or bridge deck; lies over water or a chasm next to it'},
 cliff:{name:'Crag',move:0,cover:0,rise:24,note:'impassable rock mass with a turf top, stands 24 px high; use for passes and ridges'},
 cavewall:{name:'Solid rock',move:0,cover:0,rise:24,note:'impassable; the unmined dark around underground rooms'}
};
var KEYS=Object.keys(TYPES),IDX={}; KEYS.forEach(function(k,i){IDX[k]=i;});
var FLUID={deep:1,shallows:1,chasm:1}, DEEP=IDX.deep,SHAL=IDX.shallows,CHAS=IDX.chasm,ROAD=IDX.road,PLANK=IDX.plank;
function pack(c){return (255<<24|c[2]<<16|c[1]<<8|c[0])>>>0;}
var RP={}; Object.keys(R).forEach(function(k){RP[k]=new Uint32Array(R[k].map(pack));});
function mul(c,k){var r=(c&255)*k,g=(c>>8&255)*k,b=(c>>16&255)*k; if(r>255)r=255;if(g>255)g=255;if(b>255)b=255; return (255<<24|b<<16|g<<8|r)>>>0;}
function mix(c,d,t){var u=1-t;return (255<<24|((c>>16&255)*u+(d>>16&255)*t)<<16|((c>>8&255)*u+(d>>8&255)*t)<<8|((c&255)*u+(d&255)*t))>>>0;}
function rgb(r,g,b){return (255<<24|b<<16|g<<8|r)>>>0;}
function rng(s){s=s>>>0||1;return function(){s=s+0x6D2B79F5|0;var t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

/* ---------------- noise textures, built once ---------------- */
var TX=null;
function vn(out,fx,fy,amp,seed){                               // periodic value noise, fx*fy cells over the tile
  var r=rng(seed),g=new Float32Array(fx*fy),i,x,y; for(i=0;i<g.length;i++)g[i]=r();
  var X0=new Int32Array(N),X1=new Int32Array(N),TXx=new Float32Array(N);
  for(x=0;x<N;x++){var f=x*fx/N,k=Math.floor(f),t=f-k;X0[x]=k;X1[x]=(k+1)%fx;TXx[x]=t*t*(3-2*t);}
  for(y=0;y<N;y++){var fy_=y*fy/N,j=Math.floor(fy_),u=fy_-j;u=u*u*(3-2*u);var a=j*fx,b=((j+1)%fy)*fx,o=y*N;
    for(x=0;x<N;x++){var p=X0[x],q=X1[x],w=TXx[x],A=g[a+p]+(g[a+q]-g[a+p])*w,B=g[b+p]+(g[b+q]-g[b+p])*w;out[o+x]+=(A+(B-A)*u)*amp;}}
}
function fbm(list,seed){var o=new Float32Array(N*N),s=0;list.forEach(function(l,i){vn(o,l[0],l[1],l[2],seed+i*17);s+=l[2];});for(var i=0;i<o.length;i++)o[i]/=s;return o;}
function norm(a){var m=0,s=0,i;for(i=0;i<a.length;i++)m+=a[i];m/=a.length;for(i=0;i<a.length;i++)s+=(a[i]-m)*(a[i]-m);s=Math.sqrt(s/a.length);for(i=0;i<a.length;i++)a[i]=(a[i]-m)/s;return a;}
function build(){
  var T={},i,x,y;
  T.tone=norm(fbm([[11,11,1],[23,23,.55],[45,45,.3]],21));
  T.dry=norm(fbm([[8,8,1],[17,17,.6],[60,60,.45],[128,128,.2]],40));
  T.med=norm(fbm([[40,40,1],[80,80,.7]],61));
  T.fine=norm(fbm([[256,256,1],[128,128,.5]],5));
  T.flow=norm(fbm([[9,90,1],[18,140,.5]],80));
  var h=fbm([[7,7,1],[15,15,.55],[31,31,.3],[64,64,.17]],3),L=new Float32Array(N*N);
  for(y=0;y<N;y++)for(x=0;x<N;x++){i=y*N+x;L[i]=(h[y*N+((x+1)&M)]-h[y*N+((x-1)&M)])+(h[((y-1)&M)*N+x]-h[((y+1)&M)*N+x])*.8;}
  T.relief=norm(L); for(i=0;i<L.length;i++)L[i]=Math.max(-2.2,Math.min(2.2,L[i]));
  var wx=fbm([[13,13,1],[40,40,.42],[120,120,.2]],71),wy=fbm([[13,13,1],[40,40,.42],[120,120,.2]],171); norm(wx);norm(wy);
  for(i=0;i<wx.length;i++){wx[i]*=5.2;wy[i]*=5.2;} T.wx=wx;T.wy=wy;
  // cracked cells: 32x32 cells of 16 px
  var C=32,S=16,r=rng(7),px=new Float32Array(C*C),py=new Float32Array(C*C),pt=new Float32Array(C*C); for(i=0;i<C*C;i++){px[i]=r();py[i]=r();pt[i]=r();}
  T.ct=new Float32Array(N*N);T.cs=new Float32Array(N*N);
  for(y=0;y<N;y++)for(x=0;x<N;x++){var cx=x>>4,cy=y>>4,d1=1e9,d2=1e9,k=0;
    for(var b=-1;b<2;b++)for(var a=-1;a<2;a++){var q=((cy+b)&31)*C+((cx+a)&31),dx=(cx+a+px[q])*S-x,dy=(cy+b+py[q])*S-y,d=dx*dx+dy*dy;if(d<d1){d2=d1;d1=d;k=q;}else if(d<d2)d2=d;}
    i=y*N+x;T.ct[i]=pt[k]-.5;T.cs[i]=Math.sqrt(d2)-Math.sqrt(d1);}
  TX=T;
}
var BAY=new Float32Array([0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(function(v){return (v/16-.47)*.62+.5;}));

/* ---------------- map -> padded cell grid ---------------- */
function grid(map){
  var ks=Object.keys(map.cells),r0=1e9,r1=-1e9,c0=1e9,c1=-1e9,L=[];
  ks.forEach(function(k){var a=k.split(','),q=+a[0],r=+a[1],c=q+(r>>1),e=map.cells[k];L.push([q,r,e]);r0=Math.min(r0,r);r1=Math.max(r1,r);c0=Math.min(c0,c);c1=Math.max(c1,c);});
  var PAD=4,NC=c1-c0+1+PAD*2,NR=r1-r0+1+PAD*2,n=NC*NR;
  var G={r0:r0-PAD,c0:c0-PAD,NC:NC,NR:NR,n:n,t:new Int8Array(n).fill(-1),h:new Uint8Array(n),fl:new Int8Array(n).fill(-1),und:new Int8Array(n*6),real:new Uint8Array(n),ramp:new Uint8Array(n),q:new Int16Array(n),r:new Int16Array(n)};
  G.at=function(q,r){var y=r-G.r0,x=q+(r>>1)-G.c0;return(y<0||x<0||y>=NR||x>=NC)?-1:y*NC+x;};
  var y,x,i,d;for(y=0;y<NR;y++)for(x=0;x<NC;x++){i=y*NC+x;G.r[i]=y+G.r0;G.q[i]=x+G.c0-((y+G.r0)>>1);}
  G.nb=new Int32Array(n*6);for(i=0;i<n;i++)for(d=0;d<6;d++)G.nb[i*6+d]=G.at(G.q[i]+DIR[d][0],G.r[i]+DIR[d][1]);
  L.forEach(function(l){var i=G.at(l[0],l[1]),t=IDX[l[2].t];if(t===undefined)t=0;G.t[i]=t;G.h[i]=l[2].h||0;G.ramp[i]=l[2].ramp?1:0;G.real[i]=1;});
  function kind(t){return t===DEEP||t===SHAL?1:t===CHAS?2:t===ROAD?3:t===PLANK?4:0;}
  G.kind=kind;
  // what a deck stands over
  for(i=0;i<n;i++)if(G.t[i]===PLANK){var cnt={};for(d=0;d<6;d++){var j=G.nb[i*6+d];if(j>=0&&kind(G.t[j])>0&&kind(G.t[j])<3)cnt[G.t[j]]=(cnt[G.t[j]]||0)+1;}
    var best=-1,bn=0;for(var k in cnt)if(cnt[k]>bn){bn=cnt[k];best=+k;}G.fl[i]=best;}else if(kind(G.t[i])===1||kind(G.t[i])===2)G.fl[i]=G.t[i];
  for(var it=0;it<3;it++)for(i=0;i<n;i++)if(G.t[i]===PLANK&&G.fl[i]<0)for(d=0;d<6;d++){j=G.nb[i*6+d];if(j>=0&&G.t[j]===PLANK&&G.fl[j]>=0&&it<2){G.fl[i]=G.fl[j];break;}}
  // carry the ground past the edge of the map: areas spread, ribbons run straight on, side edges do not smear
  function same(a,b){return kind(a)===kind(b);}
  for(var ring=0;ring<PAD+12;ring++){
    var set=[],left=0;
    for(i=0;i<n;i++){if(G.t[i]>=0){
        if(kind(G.t[i])&&kind(G.t[i])!==4){var ns=[];for(d=0;d<6;d++){j=G.nb[i*6+d];if(j>=0&&G.t[j]>=0&&(same(G.t[j],G.t[i])||(G.t[j]===PLANK&&G.fl[j]===G.t[i])))ns.push(d);}
          if(ns.length===1){for(var o=0;o<3;o++){d=(ns[0]+3+[0,1,5][o])%6;j=G.nb[i*6+d];if(j>=0&&G.t[j]<0){set.push([j,G.t[i],G.h[i]]);break;}}}
          G['_n'+i]=ns.length===2&&(ns[1]-ns[0]===1||ns[1]-ns[0]===5)?3:ns.length;}
      }else left++;}
    if(!left)break;
    for(i=0;i<n;i++)if(G.t[i]<0){var pick=-1,ph=0,pf=-1;for(d=0;d<6;d++){j=G.nb[i*6+d];if(j<0||G.t[j]<0)continue;var K=kind(G.t[j]);
        if(!K){if(pick<0){pick=G.t[j];ph=G.h[j];}}
        else if(K<3&&G['_n'+j]>=3){var op=G.nb[j*6+d];if(op>=0&&G.t[op]>=0&&same(G.t[op],G.t[j])){pf=G.t[j];ph=G.h[j];}}}
      if(pf>=0)set.push([i,pf,ph]);else if(pick>=0)set.push([i,pick,ph,1]);}
    if(!set.length)for(i=0;i<n;i++)if(G.t[i]<0){for(d=0;d<6;d++){j=G.nb[i*6+d];if(j>=0&&G.t[j]>=0){set.push([i,kind(G.t[j])===3||G.t[j]===PLANK?0:G.t[j],G.h[j]]);break;}}}
    set.forEach(function(s){if(G.t[s[0]]<0||!s[3]&&!G.real[s[0]]&&G._r===ring){G.t[s[0]]=s[1];G.h[s[0]]=s[2];}});
    for(i=0;i<n;i++)if(G.fl[i]<0&&(kind(G.t[i])===1||kind(G.t[i])===2))G.fl[i]=G.t[i];
  }
  // plain ground under ribbons, looked up by direction so each bank keeps its own type
  function plain(j){return j>=0&&G.t[j]>=0&&!kind(G.t[j]);}
  for(i=0;i<n;i++){if(!kind(G.t[i])){for(d=0;d<6;d++)G.und[i*6+d]=G.t[i];continue;}
    for(d=0;d<6;d++){var f=-1;[0,1,5,2,4,3].some(function(o){var j=G.nb[i*6+(d+o)%6];if(plain(j)){f=G.t[j];return true;}});
      if(f<0)for(var d2=0;d2<6&&f<0;d2++){var j2=G.nb[i*6+d2];if(j2>=0)for(var d3=0;d3<6;d3++)if(plain(G.nb[j2*6+d3])){f=G.t[G.nb[j2*6+d3]];break;}}
      if(f<0)f=kind(G.t[i])===2?IDX.rock:IDX.sand; if(f===IDX.cavewall)f=IDX.cavefloor; if(f===IDX.cliff)f=IDX.rock;
      G.und[i*6+d]=f;}}
  return G;
}
/* ---------------- ribbons and basins: half-size field, positive inside ---------------- */
function field(G,F,has,rad,join,ease){
  var W=F.W,H=F.H,a=new Float32Array(W*H).fill(-99),i,d;
  function mid(i){return [HW*(G.q[i]+G.r[i]/2),ROW*G.r[i]];}
  // ease zigzags: a hex with just two neighbours in the ribbon leans toward the line between them
  function ctr(i){var c=mid(i);if(!ease)return c;var L=[];for(var d=0;d<6;d++){var j=G.nb[i*6+d];if(j>=0&&(has(j)||join&&join(i,j)))L.push(d);}
    if(L.length!==2||L[1]-L[0]===1||L[1]-L[0]===5)return c;var a=mid(G.nb[i*6+L[0]]),b=mid(G.nb[i*6+L[1]]);return [c[0]+((a[0]+b[0])/2-c[0])*ease,c[1]+((a[1]+b[1])/2-c[1])*ease];}
  function caps(p,q,ra,rb){
    var R=Math.max(ra,rb)+12,x0=Math.max(0,Math.floor((Math.min(p[0],q[0])-R-F.ox)/2)),x1=Math.min(W-1,Math.ceil((Math.max(p[0],q[0])+R-F.ox)/2)),
      y0=Math.max(0,Math.floor(((Math.min(p[1],q[1])-R)*SE-F.oy)/2)),y1=Math.min(H-1,Math.ceil(((Math.max(p[1],q[1])+R)*SE-F.oy)/2));
    var ex=q[0]-p[0],ey=q[1]-p[1],LL=ex*ex+ey*ey||1;
    for(var y=y0;y<=y1;y++){var wy=(y*2+F.oy)/SE-p[1],o=y*W;for(var x=x0;x<=x1;x++){var wx=x*2+F.ox-p[0],t=(wx*ex+wy*ey)/LL;t=t<0?0:t>1?1:t;var dx=wx-ex*t,dy=wy-ey*t,v=ra+(rb-ra)*t-Math.sqrt(dx*dx+dy*dy);if(v>a[o+x])a[o+x]=v;}}}
  function tri(A,B,C){var y0=Math.max(0,Math.floor((Math.min(A[1],B[1],C[1])*SE-F.oy)/2)),y1=Math.min(H-1,Math.ceil((Math.max(A[1],B[1],C[1])*SE-F.oy)/2)),x0=Math.max(0,Math.floor((Math.min(A[0],B[0],C[0])-F.ox)/2)),x1=Math.min(W-1,Math.ceil((Math.max(A[0],B[0],C[0])-F.ox)/2));
    function e(p,q,x,y){return (q[0]-p[0])*(y-p[1])-(q[1]-p[1])*(x-p[0]);}
    for(var y=y0;y<=y1;y++)for(var x=x0;x<=x1;x++){var X=x*2+F.ox,Y=(y*2+F.oy)/SE,u=e(A,B,X,Y),v=e(B,C,X,Y),w=e(C,A,X,Y);if((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))a[y*W+x]=Math.max(a[y*W+x],40);}}
  var any=false;
  for(i=0;i<G.n;i++)if(has(i)){any=true;var c=ctr(i),r=rad(i),lone=true;
    for(d=0;d<6;d++){var j=G.nb[i*6+d];if(j<0)continue;
      if(has(j)){lone=false;if(d<3)caps(c,ctr(j),r,rad(j));var k=G.nb[i*6+(d+1)%6];if(d<2&&k>=0&&has(k))tri(c,ctr(j),ctr(k));}
      else if(join&&join(i,j)){var e=ctr(j);caps(c,[c[0]+(e[0]-c[0])*.62,c[1]+(e[1]-c[1])*.62],r,r*.85);lone=false;}}
    if(lone)caps(c,c,r,r);}
  return any?a:null;
}
/* smooth 0..1 field of a per-cell value, on an 8 px lattice */
function soft(G,F,val,sig){
  var W=Math.ceil(F.PW/8)+2,H=Math.ceil(F.PH/8)+2,a=new Float32Array(W*H),b=new Float32Array(W*H),R=sig*2.2;
  for(var i=0;i<G.n;i++){var v=val(i);if(v<0)continue;var cx=HW*(G.q[i]+G.r[i]/2),cy=ROW*G.r[i],x0=Math.max(0,Math.floor((cx-R-F.ox)/8)),x1=Math.min(W-1,Math.ceil((cx+R-F.ox)/8)),y0=Math.max(0,Math.floor(((cy-R)*SE-F.oy)/8)),y1=Math.min(H-1,Math.ceil(((cy+R)*SE-F.oy)/8));
    for(var y=y0;y<=y1;y++)for(var x=x0;x<=x1;x++){var dx=x*8+F.ox-cx,dy=(y*8+F.oy)/SE-cy,w=Math.exp(-(dx*dx+dy*dy)/(sig*sig));a[y*W+x]+=w*v;b[y*W+x]+=w;}}
  for(i=0;i<a.length;i++)a[i]=b[i]>1e-6?a[i]/b[i]:0;
  return function(x,y){var fx=x/8,fy=y/8,ix=fx|0,iy=fy|0,u=fx-ix,v=fy-iy,k=iy*W+ix;return (a[k]*(1-u)+a[k+1]*u)*(1-v)+(a[k+W]*(1-u)+a[k+W+1]*u)*v;};
}

/* ---------------- painter ---------------- */
function paint(map,opt){
  opt=opt||{};if(!TX)build();
  var T=TX,seed=(opt.seed|0)||1,rnd=rng(seed*7919+13),mg=opt.margin|0,G=grid(map),i,d,x,y,k;
  var x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,mh=0;
  for(i=0;i<G.n;i++){if(!G.real[i])continue;var cx=HW*(G.q[i]+G.r[i]/2),cy=ROW*G.r[i]*SE;x0=Math.min(x0,cx-40);x1=Math.max(x1,cx+40);y0=Math.min(y0,cy-28);y1=Math.max(y1,cy+28);}
  var lift=new Uint8Array(G.n);for(i=0;i<G.n;i++){lift[i]=G.h[i]*LEV+(TYPES[KEYS[G.t[i]]].rise||0);if(lift[i]>mh)mh=lift[i];}
  var ox=Math.floor(x0)-mg,oy=Math.floor(y0)-mg-mh,W=Math.ceil(x1)+mg-ox,OH=Math.ceil(y1)+mg-oy,H=OH+mh+2;   // flat sheet is taller, for the lift pass
  var F={ox:ox,oy:oy,W:(W>>1)+2,H:(H>>1)+2,PW:W,PH:H};
  var flat=new Uint32Array(W*H),cell=new Int16Array(W*H),typ=new Uint8Array(W*H),anim=[];
  var isW=function(i){return G.fl[i]===DEEP||G.fl[i]===SHAL;},isC=function(i){return G.fl[i]===CHAS;},isR=function(i){return G.t[i]===ROAD;};
  var JR={};[PLANK,IDX.stonefloor,IDX.dirt,IDX.gravel].forEach(function(t){JR[t]=1;});
  var fw=field(G,F,isW,function(i){return G.fl[i]===DEEP?36:29;},null,.3),fc=field(G,F,isC,function(){return 37;}),fr=field(G,F,isR,function(){return 17;},function(i,j){return JR[G.t[j]];},.5);
  var deep=fw?soft(G,F,function(i){return G.fl[i]===DEEP?1:G.fl[i]===SHAL?0:-1;},34):null;
  var anyFluid=fw||fc;
  var sx=(seed*131)&M,sy=(seed*197)&M,tp=KEYS.map(function(k){var p=P[k];return p?{r:RP[p.r],r2:p.r2?RP[p.r2]:null,th:p.r2?(p.th-.5)*5.2:0,a:p.a*.2,b:p.b*.42,m:p.m*.3,c:p.c*.55,vs:p.vs?1/p.vs:0,vt:p.vt||0,sm:p.sm||0,sd:p.sd||0,off:.5+(p.off||0),hi:p.hi}:null;});
  var tone=T.tone,relief=T.relief,fine=T.fine,med=T.med,dry=T.dry,wxT=T.wx,wyT=T.wy,ct=T.ct,cs=T.cs,flow=T.flow;
  var RW=RP.water,RB=RP.bog,FW=F.W,MAR=IDX.marsh,ASH=IDX.ash,SNOW=IDX.snow,OVER=IDX.overgrowth,SAND=IDX.sand,MUD=IDX.mud;
  var foamc=rgb(190,204,194),wet=rgb(58,50,40),glow=rgb(226,104,36),glow2=rgb(250,170,70);
  var r0=G.r0,c0=G.c0,NC=G.NC;
  var chN=fc?new Uint8Array(W).fill(200):null,waN=fw?new Uint8Array(W).fill(200):null;     // px since the far bank, per column
  for(y=0;y<H;y++){
    var by=y+oy,wy0=by/SE,ty=((Math.floor(wy0)+sy)&M)*N,fy=((by+sy)&M)*N,o=y*W,bay=(y&3)*4;
    for(x=0;x<W;x++){
      var bx=x+ox,tx=(bx+sx)&M,kk=ty+tx,fk=fy+tx;
      var px=bx+wxT[kk],py=wy0+wyT[kk];
      // which hex (warped so borders wander)
      var rr=py/ROW,qq=px/HW-rr/2,s_=-qq-rr,rq=Math.round(qq),rrr=Math.round(rr),rs=Math.round(s_),dq=Math.abs(rq-qq),dr=Math.abs(rrr-rr),ds=Math.abs(rs-s_);
      if(dq>dr&&dq>ds)rq=-rrr-rs;else if(dr>ds)rrr=-rq-rs;
      var ci=(rrr-r0)*NC+(rq+(rrr>>1)-c0); if(ci<0)ci=0;else if(ci>=G.n)ci=G.n-1;
      cell[o+x]=ci;
      var t=G.t[ci];
      if(tp[t]===null||t===ROAD||t===PLANK){                    // ribbon hex: ground of the nearest side
        var ax=px-HW*(rq+rrr/2),ay=py-ROW*rrr,sec=ay>0?(ax>ay*.6?0:ax>-ay*.6?(ax>0?1:2):3):(ax>-ay*.6?0:ax>ay*.6?(ax>0?5:4):3);
        if(sec===0&&Math.abs(ay)>Math.abs(ax)*.577)sec=ay>0?1:5;else if(sec===3&&Math.abs(ay)>Math.abs(ax)*.577)sec=ay>0?2:4;
        t=G.und[ci*6+sec];}
      var fv=-99,w2,h2;
      if(anyFluid||fr){w2=(px-ox)*.5;h2=(py*SE-oy)*.5;if(w2<0)w2=0;else if(w2>FW-1)w2=FW-1;if(h2<0)h2=0;else if(h2>F.H-1)h2=F.H-1;h2=(h2|0)*FW+(w2|0);}
      var c,v,b=BAY[bay+(x&3)];
      if(fc&&fc[h2]>0){                                         // chasm
        var n=chN[x]=chN[x]<250?chN[x]+1:250,cf=fc[h2];
        if(n<34){v=.62-n*.018+med[fk]*.1+fine[((y>>3)&M)*N+tx]*.09+((n+(med[(y>>4&M)*N+tx]*3|0))%7<2?-.16:0);v*=6;k=v+b-.5|0;c=RP.cavetop[k<0?0:k>5?5:k];if(n<16){k=(.78-n*.045+fine[((y>>3)&M)*N+tx]*.1+ct[((y*2)&M)*N+tx]*.3)*6+b-.5|0;c=RP.wall[k<0?0:k>5?5:k];}}
        else{k=(.16+med[kk]*.06)*6+b-.5|0;c=RP.cavetop[k<0?0:k>2?2:k];}
        if(cf<2.2)c=mul(c,1.5);
        flat[o+x]=c;typ[o+x]=CHAS;continue;}
      if(fc)chN[x]=0;
      if(fw&&fw[h2]>0){                                         // water
        fv=fw[h2];var wn=waN[x]=waN[x]<250?waN[x]+1:250,dp=deep(x,y),e=fv/30;if(e>1)e=1;
        var fl=flow[((by*2+sy)&M)*N+tx],dd=e*(.34+.62*dp);
        v=(1-dd)*.98+tone[kk]*.045+.02;k=v*5+b|0;c=RW[k<0?0:k>5?5:k];
        if(dd<.42&&med[(fk+77)&(N*N-1)]>.95&&fine[kk]>-.4)c=mix(c,rgb(136,132,108),.42);   // bed stones
        if(fl>1.25&&fv>4)c=mix(c,rgb(140,172,172),fl>1.8?.42:.24);else if(fl<-1.35)c=mix(c,rgb(16,34,42),.3);
        if(wn<6)c=mix(c,rgb(12,22,26),wn<3?.62:.36);
        else if(fv<2.6&&fine[fk]>-.5)c=mix(c,foamc,.62);else if(fv>5&&fv<6.6&&fl>.1)c=mix(c,foamc,.34);
        if(fl>1.6&&fv>8&&dp<2&&rnd()<.012)anim.push([x,y,3+(rnd()*6|0),rnd()*6.28,0]);
        flat[o+x]=c;typ[o+x]=SHAL;continue;}
      if(fw){waN[x]=0;fv=fw[h2];}
      var cfv=fc?fc[h2]:-99;
      if(fr&&fr[h2]+med[fk]*1.8>0&&t!==-1&&fv<-1){t=ROAD;}
      var p=tp[t],vv=p.off+tone[kk]*p.a+relief[kk]*p.b+med[fk]*p.m+fine[fk]*p.c,ra=p.r;
      if(p.vs){var ck=(((by/SE*p.vs+wxT[kk]*.5+sy)&M)*N)+((bx*p.vs+wyT[kk]*.5+sx)&M);vv+=ct[ck]*p.vt;if(cs[ck]<p.sm)vv-=p.sd;}
      if(p.r2&&dry[kk]+(b-.5)*.5>p.th)ra=p.r2;
      if(t===ROAD){var dc=17-fr[h2];if(dc>5&&dc<9.5&&med[kk]>-1)vv-=.24;else if(dc<3)vv+=.06;if(fr[h2]<4)vv-=.1;}
      else if(t===MAR){var pool=med[(ty+((tx*1)&M))]+tone[kk]*.8;if(pool>1.05){k=(.42+fine[fk]*.03-(pool>1.3?.12:0)+(flow[fk]>1.2?.25:0))*5+b|0;c=RB[k<0?0:k>5?5:k];if(pool<1.14)c=mul(c,.72);if(pool>1.5&&rnd()<.004)anim.push([x,y,3,rnd()*6.28,0]);flat[o+x]=c;typ[o+x]=t;continue;}}
      else if(t===ASH){if(cs[((by*2+sy)&M)*N+((bx*1.3+sx)&M)]<1.1&&dry[kk]>.55){c=fine[fk]>.3?glow2:fine[fk]>-.6?glow:rgb(130,48,26);if(rnd()<.05)anim.push([x,y,1+(rnd()*2|0),rnd()*6.28,1]);flat[o+x]=c;typ[o+x]=t;continue;}}
      else if(t===MUD&&med[kk]+relief[kk]*.4>1.35){vv=.92;ra=RP.bog;}
      else if(t===OVER){var vn_=Math.abs(med[(((by*1.3+sy)&M)*N)+((bx*.8+sx)&M)]);if(vn_<.09)vv+=.34;else if(vn_<.2)vv-=.26;}
      // banks
      if(fv>-13){var gt=t===SAND||t===IDX.gravel||t===SNOW;
        if(gt){if(fv>-8+med[fk])vv-=.24+(fv>-3?.12:0);}
        else if(t===IDX.rock||t===IDX.scree||t===IDX.cavefloor||t===IDX.stonefloor){if(fv>-5)vv-=.2;}
        else if(t!==MAR&&fv>-8.5+med[fk]*1.6){ra=RP.mud;vv=.62+fv*.035+med[fk]*.12+relief[kk]*.1+fine[fk]*.1;}}
      if(cfv>-9){if(cfv>-2.4)vv+=.2;else if(cfv>-7+med[fk]*1.5){ra=RP.rock;vv=.45+ct[fk]*.3+fine[fk]*.08;}}
      k=vv*5+b|0;flat[o+x]=ra[k<0?0:k>5?5:k];typ[o+x]=t;
    }
  }
  // contact line where a taller cover meets a lower one just below it
  for(y=H-1;y>1;y--)for(x=0,o=y*W;x<W;x++){var a_=typ[o+x],b_=typ[o-W+x];if(a_!==b_&&tp[b_]&&tp[a_]&&tp[b_].hi>tp[a_].hi+1)flat[o+x]=mul(flat[o+x],.72);}
  scatter();
  if(G.t.indexOf(PLANK)>=0)planks();
  // lift per pixel; roads and worn ground climb as ramps
  var out,LV=null;
  if(mh){
    LV=new Uint8Array(W*H);var ramp=fr?soft(G,F,function(i){return isR(i)?lift[i]:-1;},26):null;
    // slopes: for every hex, which of its six edges run smoothly into a neighbour of another level (road to road, or either is a ramp)
    var SL=new Int8Array(G.n*6),hasS=new Uint8Array(G.n),j;
    for(i=0;i<G.n;i++)for(d=0;d<6;d++){j=G.nb[i*6+d];if(j<0||G.h[i]===G.h[j]||!(G.ramp[i]||G.ramp[j]||isR(i)&&isR(j))||G.fl[i]>=0||G.fl[j]>=0||TYPES[KEYS[G.t[i]]].rise||TYPES[KEYS[G.t[j]]].rise)continue;SL[i*6+d]=lift[j]-lift[i];hasS[i]=1;}
    for(y=0;y<H;y++){var wyy=(y+oy)/SE,tyy=((Math.floor(wyy)+sy)&M)*N;for(x=0,o=y*W;x<W;x++){var ce=cell[o+x],lv=lift[ce],tt=typ[o+x];
      if(tt===ROAD){lv=ramp(x,y)+.5|0;if(hasS[ce])grade(o+x,ce,x,y,lv,0);}
      else if((tt===SHAL||tt===CHAS)){if(lv&&G.fl[ce]<0)lv=low(ce);}
      else if(hasS[ce]){var K1=tyy+((x+ox+sx)&M),lx_=x+ox+wxT[K1]-HW*(G.q[ce]+G.r[ce]/2),ly_=wyy+wyT[K1]-ROW*G.r[ce],sw=0,sd=0,mx=0,wd=0;
        for(d=0;d<6;d++){var dl=SL[ce*6+d];if(!dl)continue;var ux=CORN[d][0],uy=CORN[d][1],UL=ux*ux+uy*uy,p1=(lx_*ux+ly_*uy)/UL,q1=(ly_*ux-lx_*uy)/Math.sqrt(UL),w1=(p1-.1)*2.5;if(w1<=0)continue;if(w1>1)w1=1;w1=w1*w1*(3-2*w1);
          // the cut narrows to the shared edge, unless the next edge round is a slope as well
          var nb_=SL[ce*6+(q1>0?(d+1)%6:(d+5)%6)];if(!nb_){var f1=(25-Math.abs(q1))/7;if(f1<=0)continue;if(f1<1)w1*=f1;}
          sw+=w1;sd+=w1*dl;if(w1>mx)mx=w1;if(Math.abs(q1)<15)wd=Math.max(wd,Math.min(1,(p1-.04)*7)*(1-Math.abs(q1)/15));}
        if(sw>0){lv=lv+sd/sw*mx*.5+.5|0;grade(o+x,ce,x,y,lv,wd);}}
      LV[o+x]=lv;}}
    sides();
    out=raise();
  }else out=flat.subarray(0,W*OH);
  var img={w:W,h:OH,ox:ox,oy:oy,data:new Uint8ClampedArray(out.buffer,out.byteOffset,W*OH*4),anim:null};
  var an=[];for(i=0;i<anim.length;i++){var g=anim[i],gy=g[1];if(LV)gy-=LV[g[1]*W+g[0]];if(gy<0||gy>=OH)continue;an.push([g[0],gy,g[2],g[3],g[4]]);}
  while(an.length>420)an=an.filter(function(_,i){return i%3;});
  img.anim=an;return img;

  /* ---- raised ground ---- */
  // a slope is trodden down its middle and has faint steps across it, so it reads as the way up
  function grade(i,ce,x,y,lv,wd){var t=typ[i],c=flat[i],m=lv%12;
    if(wd>0&&t!==IDX.rock&&t!==IDX.scree&&t!==IDX.stonefloor&&t!==IDX.cavefloor&&t!==IDX.sand&&t!==IDX.gravel&&t!==IDX.dirt){var K=((Math.floor((y+oy)/SE)+sy)&M)*N+((x+ox+sx)&M),n=wd*1.9+med[K]*.12+fine[K]*.1;if(n>.5){var z=(.5+tone[K]*.1+fine[K]*.1)*5+BAY[(y&3)*4+(x&3)]|0;c=mix(c,(t===SNOW?RP.gravel:RP.dirt)[z<0?0:z>5?5:z],n>.8?.85:.62);}else if(n>.36)c=mul(c,.74);}
    if(m===3||m===7||m===10)c=mul(c,wd>.3?.74:.88);else if(m===4||m===8)c=mul(c,wd>.3?1.18:1.08);flat[i]=c;}
  function low(i){var m=lift[i],d,j;for(d=0;d<6;d++){j=G.nb[i*6+d];if(j>=0&&G.fl[j]>=0&&lift[j]<m)m=lift[j];}return m;}
  function style(o){var t=typ[o],c=G.t[cell[o]];return c===IDX.cliff?'rock':c===IDX.cavewall?'cave':t===SHAL&&G.fl[cell[o]]>=0?'fall':t===SHAL||t===CHAS?'rock':P[KEYS[t]].face;}
  // left and right flanks of a raised block slope in over a few pixels, so they show a face too
  function sides(){
    var x,y,o,k,row=new Uint8Array(W),hL=new Int16Array(W+5),hR=new Int16Array(W+5);
    for(y=0;y<H;y++){o=y*W;row.set(LV.subarray(o,o+W));
      for(x=1;x<W;x++){var a=row[x-1],b=row[x],df=b-a;if(df<=5&&df>=-5)continue;
        var L=df>0,hi=L?b:a,lo=L?a:b,S=Math.round((hi-lo)*.36+tone[((y+oy>>1)&M)*N+(sx&M)]*.8),p=L?x:x-1,q=L?1:-1;if(S<2)S=2;var p3=p+3*q,nh=0;if(p3<0||p3>=W)continue;for(k=2;k<9;k++)if(y+k>=H||LV[(y+k)*W+p3]>=hi)nh++;var hs=L?hL:hR,was=0;for(k=-2;k<3;k++)if(hs[p+k+2]===y)was=1;if(nh<(was?3:6))continue;hs[p+2]=y+1;
        for(k=0;k<S;k++){var X=p+k*q;if(X<0||X>=W||row[X]!==hi)break;var i=o+X;if(typ[i]===ROAD)break;
          var nv=lo+(hi-lo)*Math.pow((k+1)/(S+1),.7)|0;if(nv<LV[i])LV[i]=nv;
          var st=style(i);if(st==='fall'||(st==='turf'||G.t[cell[i]]===IDX.cliff)&&k>=S-1||st==='snow'&&k>=S-2)continue;
          var ck=(((y+oy)*1.8+wxT[((y+sy)&M)*N+((X+sx)&M)]*.5&M)*N)+((X+ox)*2.2+sx&M),v=.5+(L?.2:-.16)+ct[ck]*.5-(cs[ck]<1.7?.24:0)-(k?0:.12)+(k===S-1?.14:0);
          var z=v*5+BAY[(y&3)*4+(X&3)]|0;flat[i]=(st==='earth'||st==='turf'&&hi-lo<16?RP.earth:RP.wall)[z<0?0:z>5?5:z];}}}
  }
  function raise(){
    var O=new Uint32Array(W*OH),E=new Uint8Array(W*OH),x,y,o;
    // cast shade (light comes from the near left, so shade falls to the far right) and rims, on the flat sheet
    for(y=0;y<H;y++)for(x=0,o=y*W;x<W;x++){var l=LV[o+x],i=o+x;
      var a=x>6&&y<H-4?LV[i+3*W-6]:0,b=x>13&&y<H-7?LV[i+6*W-13]:0,c=x>21&&y<H-10?LV[i+9*W-21]:0;
      if(a-l>5||b-l>13||c-l>22)flat[i]=mul(flat[i],.62);
      else{var u=y>2?LV[i-3*W]:l;if(u-l>5)flat[i]=mul(flat[i],y>1&&LV[i-W]-l>5?.5:.7);}
      if(l){if(l<25&&typ[i]!==ROAD)flat[i]=mul(flat[i],l>20?1.13:l>6?1.07:1.03);var le=x?LV[i-1]:l,ri=x<W-1?LV[i+1]:l,up=y?LV[i-W]:l;
        if(l-le>5)flat[i]=mul(flat[i],1.3);else if(l-ri>5)flat[i]=mul(flat[i],.6);else if(l-up>5)flat[i]=mul(flat[i],.7);
        else if(x>1&&l-LV[i-2]>5)flat[i]=mul(flat[i],1.12);}
      var rt=x<W-1?LV[i+1]:l,r2=x<W-2?LV[i+2]:l,lf=x?LV[i-1]:l,l2=x>1?LV[i-2]:l;if(rt-l>5)flat[i]=RP.earth[0];else if(r2-l>5)flat[i]=mul(flat[i],.7);if(lf-l>5||l2-l>5)flat[i]=mul(flat[i],.6);}
    for(x=0;x<W;x++){for(y=0;y<H;y++){o=y*W+x;l=LV[o];var ty=y-l,nl=y<H-1?LV[o+W]:l,drop=l-nl;
        if(ty>=0&&ty<OH){O[ty*W+x]=flat[o];E[ty*W+x]=l;}
        if(drop>0){if(drop<4){for(var q=1;q<=drop;q++)if(ty+q>=0&&ty+q<OH){O[(ty+q)*W+x]=flat[o];E[(ty+q)*W+x]=l;}}
          else{face(O,x,y,ty,drop,o);for(q=1;q<=drop;q++)if(ty+q>=0&&ty+q<OH)E[(ty+q)*W+x]=l;}}}}
    // rims, judged on the finished picture: a bright lip on every raised edge, a dark line and shade on the low ground against it
    var k,j,e,f,I;
    for(x=0;x<W;x++)for(y=1;y<OH;y++){I=y*W+x;e=E[I];f=E[I-W];if(e-f>5){O[I]=mul(O[I],1.34);if(y+1<OH)O[I+W]=mul(O[I+W],1.18);for(k=1;k<8&&y-k>=0&&E[I-k*W]===f;k++)O[I-k*W]=mul(O[I-k*W],k<3?.36:.5+k*.05);}
      else if(f-e>5)for(k=0;k<5&&y+k<OH&&E[I+k*W]===e;k++)O[I+k*W]=mul(O[I+k*W],k<1?.45:.56+k*.09);}
    for(y=0;y<OH;y++)for(x=1;x<W;x++){I=y*W+x;e=E[I];f=E[I-1];if(e-f>5){O[I-1]=mul(O[I-1],.42);if(x>1)O[I-2]=mul(O[I-2],.62);if(x>2)O[I-3]=mul(O[I-3],.8);}
      else if(f-e>5){O[I]=mul(O[I],.36);for(k=1;k<6&&x+k<W&&E[I+k]===e;k++)O[I+k]=mul(O[I+k],k<2?.5:.55+k*.07);}}
    return O;
  }
  function face(O,x,y,ty,drop,o){
    var st=style(o),ct_=G.t[cell[o]];
    // which way this bit of face looks: compare how far the plateau reaches on either side
    var l=LV[o],s=0,q,lx=Math.max(0,x-4),rx=Math.min(W-1,x+4);
    for(q=1;q<5;q++){if(y+q<H){if(LV[(y+q)*W+lx]>=l)s--;if(LV[(y+q)*W+rx]>=l)s++;}if(y-q>=0){if(LV[(y-q)*W+lx]<l)s++;if(LV[(y-q)*W+rx]<l)s--;}}
    s=s>4?4:s<-4?-4:s;
    var ra=st==='earth'||st==='turf'&&drop<16?RP.earth:RP.wall,lip=st==='turf'||ct_===IDX.cliff?2+(fine[(sx+x)&M]>.2)+(fine[(sx+x)&M]>1.1):st==='snow'?4:0;
    var wx_=(x+ox+sx)&M,rag=med[((y+sy)&M)*N+wx_];
    for(q=1;q<=drop;q++){var Y=ty+q;if(Y<0||Y>=OH)continue;var c,by=Y+oy;
      if(st==='fall'){c=mix(RW[2],foamc,(fine[((by>>2)&M)*N+wx_]+1)*.22+(q<2||q>drop-2?.35:0));O[Y*W+x]=c;continue;}
      if(q<=lip){c=mul(flat[o],q===lip?.72:1.08);O[Y*W+x]=c;continue;}
      var ck=(((by*1.15+wxT[((by+sy)&M)*N+wx_]*.5)&M)*N)+((wx_*1.5+wyT[((by+sy)&M)*N+wx_])&M);
      var v=.5+s*.05-q/drop*.16+ct[ck]*.62+fine[((by>>2)&M)*N+wx_]*.07+rag*.04;
      if(cs[ck]<1.7)v-=.26;if(q===lip+1)v+=lip?-.18:.2;
      if(st==='cave')v-=.04;
      var k=v*5+BAY[(Y&3)*4+(x&3)]|0;c=ra[k<0?0:k>5?5:k];
      O[Y*W+x]=c;}
  }
  /* ---- tufts, stones, cracks ---- */
  function put(x,y,c){if(x>=0&&y>=0&&x<W&&y<H)flat[y*W+x]=c;}
  function get(x,y){return x>=0&&y>=0&&x<W&&y<H?flat[y*W+x]:0;}
  function tuft(x,y,h,ra,lean,n){for(var b=0;b<n;b++){var s=b-(n-1)/2,hh=h-Math.abs(s)*1.1-(rnd()<.4?1:0),bx=x+Math.round(s*1.6);
      for(var k=0;k<hh;k++){var q=Math.round((s*.35+lean)*k*k/(h*1.6));var i=k<hh*.35?1:k<hh*.75?3:4+(rnd()<.35);put(bx+q,y-k,ra[i>5?5:i]);}}
    for(var j=-1;j<n+1;j++){var g=get(x+j,y+1);if(g)put(x+j,y+1,mul(g,.76));}}
  function stone(x,y,rx,ry,ra){for(var j=-ry;j<=ry;j++)for(var i=-rx;i<=rx;i++){var e=(i*i)/(rx*rx+.3)+(j*j)/(ry*ry+.3);if(e>1)continue;var v=3-(i/rx+j/ry)*1.5+(rnd()-.5);if(e>.62&&i+j>0)v-=rx<2?.7:1.6;put(x+i,y+j,ra[v<0?0:v>5?5:v|0]);}
    for(i=-rx+1;i<=rx+2;i++){var g=get(x+i,y+ry+1);if(g)put(x+i,y+ry+1,mul(g,.62));}var g2=get(x+rx+1,y);if(g2){put(x+rx+1,y,mul(g2,.66));put(x+rx+1,y+1,mul(get(x+rx+1,y+1),.66));}}
  function scatter(){
    var S=7,rock=RP.gravel,ty,tx,D=IDX;
    for(ty=0;ty<H;ty+=5)for(tx=0;tx<W;tx+=S){
      var x=tx+(rnd()*S|0),y=ty+(rnd()*5|0);if(x>=W-1||y>=H-1)continue;
      var o=y*W+x,t=typ[o],u=rnd(),kk=((Math.floor((y+oy)/SE)+sy)&M)*N+((x+ox+sx)&M),dn=med[kk],w=rnd()*2-.6;
      if(t===SHAL||t===CHAS)continue;
      var nearW=0;if(fw){var f=fw[((y>>1)*FW)+(x>>1)];nearW=f>-14;}
      if(nearW&&t!==D.sand&&t!==D.snow&&u<.1&&dn>-.3){if(u<.045&&t!==D.rock&&t!==D.cavefloor&&t!==D.stonefloor)tuft(x,y,8+(rnd()*6|0),RP.long,w*.6,3+(rnd()*3|0));else stone(x,y,1+(rnd()*3|0),1+(rnd()*1.6|0),rock);continue;}
      switch(t){
       case D.grass:case D.cliff:if(u<.17)tuft(x,y,2+(rnd()*2.6|0),dry[kk]>.62?RP.dry:RP.grass,.25,2+(rnd()*2|0));else if(u<.175)put(x,y,[rgb(204,196,166),rgb(190,168,92),rgb(154,136,172)][rnd()*3|0]);else if(u<.181)stone(x,y,1+(rnd()*2|0),1,rock);break;
       case D.longgrass:if(u<.8)tuft(x,y,5+(rnd()*5+(dn>0?2:0)|0),dry[kk]>.5?RP.dry:RP.long,.7,2+(rnd()*2.5|0));break;
       case D.dirt:case D.plank:if(u<.03)stone(x,y,1+(rnd()*2|0),1,RP.dirt);else if(u<.045)tuft(x,y,3,RP.dry,.3,2);else if(u<.08){put(x,y,mul(flat[o],.74));put(x+1,y,mul(flat[o],.8));}break;
       case D.road:if(u<.07)stone(x,y,1+(rnd()*1.7|0),1,rock);else if(u<.1&&fr[((y>>1)*FW)+(x>>1)]>13)tuft(x,y,3,RP.grass,.2,2);break;
       case D.mud:if(u<.035)tuft(x,y,4,RP.marsh,.3,2);else if(u<.06)stone(x,y,1,1,RP.mud);break;
       case D.gravel:if(u<.11)stone(x,y,1+(rnd()*2|0),1,rock);break;
       case D.sand:if(u<.02)stone(x,y,1+(rnd()*2|0),1,rock);else if(u<.032)put(x,y,rgb(226,218,196));else if(u<.06&&relief[kk]>0){for(var q=0;q<5+rnd()*6;q++)if(get(x+q,y))put(x+q,y-(q>3?1:0),mul(get(x+q,y),.88));}break;
       case D.rock:if(u<.02)stone(x,y,1+(rnd()*2|0),1,RP.rock);else if(u<.05&&dn>.4)tuft(x,y,3,RP.moss,.2,3);break;
       case D.scree:if(u<.3)stone(x,y,1+(rnd()*3.4|0),1+(rnd()*2|0),RP.scree);break;
       case D.marsh:if(u<.3)tuft(x,y,4+(rnd()*6|0),rnd()<.35?RP.dry:RP.marsh,.35,2+(rnd()*3|0));break;
       case D.snow:if(u<.012)tuft(x,y,4,RP.dry,.5,3);else if(u<.02)stone(x,y,1+(rnd()*2|0),1,RP.rock);else if(u<.05){put(x,y,RP.snow[5]);put(x+1,y+1,RP.snow[1]);}break;
       case D.ash:if(u<.03)stone(x,y,1+(rnd()*2|0),1,RP.ash);else if(u<.045){for(q=0;q<4;q++)put(x+(q>>1),y-q,rgb(26,24,26));}else if(u<.06)put(x,y,rgb(150,146,140));break;
       case D.overgrowth:if(u<.2)frond(x,y);else if(u<.235)pod(x,y);else if(u<.34)tuft(x,y,5+(rnd()*4|0),RP.over,.5,3);break;
       case D.stonefloor:if(u<.02)tuft(x,y,3,RP.moss,.2,2);else if(u<.035)stone(x,y,1,1,RP.flag);break;
       case D.cavefloor:if(u<.045)stone(x,y,1+(rnd()*2.4|0),1,RP.cave);else if(u<.05)stone(x,y,3,2,RP.cave);break;
      }}
  }
  function frond(x,y){var s=rnd()<.5?-1:1,L=5+(rnd()*5|0),ra=RP.over;for(var k=0;k<L;k++){var X=x+s*k,Y=y-Math.round(Math.sin(k/L*2.6)*4);put(X,Y,ra[4]);if(k%2){put(X,Y+1,ra[2]);put(X,Y+2,ra[1]);put(X+s,Y-1,ra[5]);}}}
  function pod(x,y){var c=[rgb(92,44,66),rgb(134,66,78),rgb(188,112,92)];for(var j=-2;j<=1;j++)for(var i=-1-(j>-2);i<=1+(j>-2);i++)put(x+i,y+j,c[i<0?(j<0?2:1):i>0?0:1]);put(x-1,y-2,rgb(226,164,116));for(i=-1;i<4;i++)put(x+i,y+2,mul(get(x+i,y+2),.6));}
  /* ---- decks ---- */
  function planks(){
    var seen=new Uint8Array(G.n),i,d;
    for(i=0;i<G.n;i++)if(G.t[i]===PLANK&&!seen[i]){
      var cl=[],st=[i];seen[i]=1;while(st.length){var c=st.pop();cl.push(c);for(d=0;d<6;d++){var j=G.nb[c*6+d];if(j>=0&&G.t[j]===PLANK&&!seen[j]){seen[j]=1;st.push(j);}}}
      var pos=function(c){return [HW*(G.q[c]+G.r[c]/2),ROW*G.r[c]];},ends=[];
      cl.forEach(function(c){for(var d=0;d<6;d++){var j=G.nb[c*6+d];if(j>=0&&G.t[j]!==PLANK&&G.fl[j]<0){var a=pos(c),b=pos(j),pri=(G.t[j]===ROAD?2:0);ends.push([a[0]*.5+b[0]*.5,a[1]*.5+b[1]*.5,c,j,pri]);}}});
      // the two landings that lie furthest apart set the run of the deck
      var A=null,B=null,best=-1;for(var a=0;a<ends.length;a++)for(var b=a+1;b<ends.length;b++){var e=ends[a],f=ends[b],q=Math.hypot(e[0]-f[0],e[1]-f[1])+(e[4]+f[4])*25;if(q>best){best=q;A=e;B=f;}}
      var ang;if(A)ang=Math.atan2(B[1]-A[1],B[0]-A[0]);else if(cl.length>1){var p0=pos(cl[0]),p1=pos(cl[cl.length-1]);ang=Math.atan2(p1[1]-p0[1],p1[0]-p0[0]);}else ang=0;
      var wide=cl.length>4,inC={};cl.forEach(function(c){inC[c]=1;});
      var LX=A?Math.hypot(B[0]-A[0],B[1]-A[1]):0,line=A&&!wide&&LX>50;
      var fp=field(G,F,function(i){return inC[i]===1;},function(){return 27;},function(i,j){return A&&(i===A[2]&&j===A[3]||i===B[2]&&j===B[3]);});
      var over=G.fl[cl[0]]>=0,ca=Math.cos(ang),sa=Math.sin(ang),x,y,XX=new Uint8Array(W*H);
      function ins(x,y){if(x<0||y<0||x>=W||y>=H)return false;var v=fp[(y>>1)*FW+(x>>1)];if(!line&&v<-9)return false;var X=x+ox-(A?A[0]:pos(cl[0])[0]),Y=(y+oy)/SE-(A?A[1]:pos(cl[0])[1]),u=Math.floor((X*ca+Y*sa)/8);if(line){var al=X*ca+Y*sa;v=al<-7||al>LX+7?-99:25-Math.abs(-X*sa+Y*ca);}
        return v+((u*7919&7)-3.5)*.55>0?u+4096:0;}
      for(y=0;y<H;y++)for(x=0;x<W;x++){var u=ins(x,y);if(!u)continue;XX[y*W+x]=1;var X=x+ox-(A?A[0]:pos(cl[0])[0]),Y=(y+oy)/SE-(A?A[1]:pos(cl[0])[1]),al=X*ca+Y*sa,ac=-X*sa+Y*ca,fu=al/8-Math.floor(al/8);
          var v=.52+((u*2654435761>>>0)%97/97-.5)*.42+fine[(((ac>>2)&M)*N)+((al*3)&M)]*.08+(fu<.3?.12:0);if(fu>.84)v=-.1;
          if(((ac|0)===20||(ac|0)===-20)&&fu>.35&&fu<.6)v=0;
          var k=v*5+BAY[(y&3)*4+(x&3)]|0;flat[y*W+x]=RP.plank[k<0?0:k>5?5:k];typ[y*W+x]=PLANK;}
      // thickness and shade under the near edge
      for(y=H-2;y>0;y--)for(x=0;x<W;x++){var o=y*W+x;if(XX[o]&&!XX[o+W]){for(var q=1;q<=(over?5:2);q++)if(y+q<H&&!XX[o+q*W])flat[o+q*W]=q===1?RP.plank[1]:rgb(40,30,23);if(over)for(q=6;q<=11;q++)if(y+q<H&&!XX[o+q*W])flat[o+q*W]=mul(flat[o+q*W],.6);}}
    }
  }
}
/* ---------------- cheap movement ---------------- */
var GL=['rgba(150,184,180,','rgba(255,168,70,'];
/* list of small rectangles for this moment: [x,y,w,h,css] in board px relative to the image corner */
function waterFrame(img,map,t){
  var out=[],a=img.anim,i,g,s;for(i=0;i<a.length;i++){g=a[i];s=Math.sin(t*(g[4]?.0042:.0017)+g[3]);if(s<.15)continue;
    if(g[4])out.push([g[0],g[1],g[2],1,GL[1]+(s>.7?'.95)':'.55)')]);
    else{var L=Math.round(g[2]*s)+1;out.push([g[0]-(L>>1)+Math.round(Math.sin(t*.0006+g[3])*2),g[1],L,1,GL[0]+(s>.75?'.75)':'.4)')]);}}
  return out;
}
/* ctx already moved so that board (0,0) is at the origin and scaled; view={x,y,w,h} in board px skips what is off screen */
function drawAnim(ctx,img,t,view){
  var L=waterFrame(img,null,t),i,r,X,Y,last='';for(i=0;i<L.length;i++){r=L[i];X=r[0]+img.ox;Y=r[1]+img.oy;if(view&&(X<view.x-9||Y<view.y||X>view.x+view.w||Y>view.y+view.h))continue;if(r[4]!==last)ctx.fillStyle=last=r[4];ctx.fillRect(X,Y,r[2],r[3]);}
}
var API={TYPES:TYPES,paint:paint,waterFrame:waterFrame,drawAnim:drawAnim,LEVEL:LEV,
  center:function(q,r,h){return [HW*(q+r/2),ROW*r*SE-(h||0)*LEV];},
  lift:function(c){return (c.h||0)*LEV+(TYPES[c.t]&&TYPES[c.t].rise||0);},
  toCanvas:function(img){var c=document.createElement('canvas');c.width=img.w;c.height=img.h;c.getContext('2d').putImageData(new ImageData(img.data,img.w,img.h),0,0);return c;}};
if(typeof module!=='undefined'&&module.exports)module.exports=API;
if(typeof window!=='undefined')window.BKGround=API;else if(root)root.BKGround=API;
})(typeof globalThis!=='undefined'?globalThis:this);
