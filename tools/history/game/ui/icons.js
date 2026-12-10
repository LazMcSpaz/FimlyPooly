// Pixel UI assets for Sellswords: icons (16x16), frames, buttons, textures.
// Run: node icons.js  -> writes PNGs and assets.json (data URLs) next to it.
const P = require(require('path').join(process.env.CODIXEL, 'core/pixel.js'));
const fs = require('fs');
{ const oc = P.col; P.col = c => typeof c === 'string' ? oc([parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]) : oc(c); }
const C = {
  K: '#1a0f08', wd: '#4a2e18', w: '#7a4e2a', wl: '#a8743f', wh: '#c99a5e',
  gd: '#7d5a1c', g: '#d0a03a', gl: '#f2d675', st: '#46505c', s: '#8796a5', sl: '#d3dde6',
  rd: '#6e1c18', r: '#b8362a', rl: '#e46a52', pd: '#a88a5c', p: '#e2cd9c', pl: '#f4e8c6',
  gn: '#3f7a34', gnl: '#86bb5e', bl: '#356aa0', bll: '#82b4e0', o: '#ec8a2c', y: '#ffd650', wt: '#f5f0e2', dk: '#2a2420',
};
const ICONS = {};
const I = (name, fn) => { const b = new P.Buf(14, 14); fn(b); ICONS[name] = P.outline(b, C.K); };

I('map', b => { b.rect(1, 2, 13, 12, C.p); b.rect(1, 2, 13, 3, C.pl); b.rect(5, 2, 6, 12, C.pd); b.rect(9, 2, 10, 12, C.pd);
  for (const [x, y] of [[2, 10], [3, 9], [4, 9], [6, 8], [7, 7]]) b.pset(x, y, C.r);
  b.line(8, 4, 11, 7, C.r); b.line(11, 4, 8, 7, C.r); });
I('town', b => { b.poly([[0, 7], [7, 0], [14, 7]], C.r); b.line(1, 6, 7, 0, C.rl); b.rect(2, 7, 12, 14, C.p); b.rect(2, 7, 12, 8, C.pd);
  b.rect(6, 9, 9, 14, C.w); b.pset(8, 11, C.g); b.rect(3, 9, 5, 11, C.y); b.rect(10, 9, 12, 11, C.y); });
I('company', b => { b.line(1, 1, 10, 10, C.sl, 2); b.line(12, 1, 3, 10, C.s, 2); b.line(1, 1, 9, 9, C.wt);
  b.line(7, 11, 11, 7, C.g); b.line(2, 7, 6, 11, C.g); b.rect(10, 10, 13, 13, C.w); b.rect(1, 10, 4, 13, C.w); b.pset(12, 12, C.gd); b.pset(1, 12, C.gd); });
I('house', b => { b.rect(1, 0, 13, 1, C.g); b.rect(2, 1, 12, 10, C.r); b.poly([[2, 10], [7, 14], [12, 10]], C.r); b.rect(2, 1, 4, 11, C.rl);
  b.poly([[4, 8], [7, 4], [10, 8], [8.5, 8], [7, 6], [5.5, 8]], C.g); b.pset(7, 4, C.gl); });
I('news', b => { b.rect(2, 2, 12, 12, C.p); b.rect(1, 1, 13, 3, C.pd); b.rect(1, 11, 13, 13, C.pd); b.rect(1, 1, 13, 2, C.pl);
  for (const y of [5, 7, 9]) b.rect(3, y, y === 9 ? 8 : 11, y + 1, C.w); });
I('coin', b => { b.blob(7, 7, 6.2, C.gd); b.blob(6.6, 6.6, 5.4, C.g); b.blob(5.6, 5.4, 2.4, C.gl); b.rect(6, 4, 8, 10, C.gd); b.rect(6, 4, 7, 10, C.gl); });
I('sword', b => { b.line(2, 11, 11, 2, C.sl, 2); b.line(2, 10, 10, 2, C.wt); b.line(1, 8, 5, 12, C.g); b.line(0, 13, 2, 11, C.w, 2); b.pset(12, 1, C.sl); });
I('heart', b => { b.blob(4, 5, 3.6, C.r); b.blob(10, 5, 3.6, C.r); b.poly([[0.6, 6], [7, 13.4], [13.4, 6]], C.r); b.blob(3.6, 4, 1.5, C.rl); b.pset(3, 3, C.wt); });
I('star', b => { const pts = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 2.8 : 7; pts.push([7 + Math.cos(a) * r, 7.3 + Math.sin(a) * r]); }
  b.poly(pts, C.g); b.poly([[7, 0.3], [5.4, 5.2], [7, 7]], C.gl); b.poly([[7, 7], [11.5, 12.5], [7, 9.6]], C.gd); });
I('board', b => { b.rect(1, 2, 3, 14, C.w); b.rect(11, 2, 13, 14, C.w); b.rect(0, 1, 14, 10, C.wd); b.rect(1, 2, 13, 9, C.w); b.rect(1, 2, 13, 3, C.wl);
  b.rect(2, 3, 6, 8, C.p); b.rect(7, 3, 12, 7, C.pl); b.pset(4, 3, C.r); b.pset(9, 3, C.r); b.rect(3, 5, 5, 6, C.pd); b.rect(8, 5, 11, 6, C.pd); });
I('mug', b => { b.rect(2, 4, 10, 14, C.w); b.rect(2, 4, 4, 14, C.wl); b.rect(2, 6, 10, 7, C.st); b.rect(2, 11, 10, 12, C.st); b.ring(10.5, 9, 1.6, 1.4, C.w);
  b.blob(4, 3, 2.3, C.wt); b.blob(7.5, 3, 2.6, C.wt); b.blob(9.8, 3.6, 1.6, C.pl); });
I('healer', b => { b.rect(5, 0, 9, 3, C.w); b.rect(5, 3, 9, 5, C.sl); b.blob(7, 9.3, 4.8, C.sl); b.blob(7, 10, 4, C.r); b.rect(3, 9, 11, 10, C.rl); b.blob(5.3, 8.6, 1.2, C.wt); });
I('drill', b => { b.rect(6, 10, 8, 14, C.w); b.rect(3, 13, 11, 14, C.wd); b.blob(7, 6, 6, C.r); b.blob(7, 6, 4.4, C.wt); b.blob(7, 6, 2.8, C.r); b.blob(7, 6, 1.2, C.wt); b.line(9, 1, 12, -2, C.w); });
I('build', b => { b.line(2, 12, 8, 6, C.w, 2); b.line(3, 12, 8, 7, C.wl); b.poly([[5, 4], [9, 0], [13, 4], [11, 6], [9, 4], [7, 6]], C.s); b.line(9, 0, 13, 4, C.sl); });
I('recruit', b => { b.blob(7, 7, 6, C.s); b.rect(0, 7, 14, 9, C.s); b.rect(0, 9, 14, 10, C.st); b.blob(5, 4, 2, C.sl); b.rect(6, 1, 8, 9, C.sl); b.rect(0, 7, 14, 8, C.sl); b.rect(3, 10, 11, 13, C.dk); });
I('feast', b => { b.blob(8.5, 5.5, 5, C.w); b.blob(8, 5, 4, C.wl); b.blob(7, 3.6, 1.6, C.wh); b.line(1, 13, 5, 9, C.wt, 2); b.blob(1.5, 12.5, 1.6, C.wt); });
I('rumours', b => { b.blob(7, 6, 6.3, C.p, 1, 0, .78); b.poly([[3, 9], [1, 14], [7, 10]], C.p); for (const x of [4, 7, 10]) b.rect(x - 1, 5, x + 1, 7, C.w); });
I('chest', b => { b.rect(1, 5, 13, 13, C.w); b.blob(7, 5.5, 6, C.wl, 1, 0, .55); b.rect(1, 5, 13, 6, C.wd); b.rect(1, 8, 13, 9, C.wd);
  b.rect(3, 2, 4, 13, C.g); b.rect(10, 2, 11, 13, C.g); b.rect(6, 6, 8, 9, C.g); b.pset(7, 8, C.K); });
I('captain', b => { b.blob(7, 8, 5.5, C.s); b.rect(1, 8, 13, 13, C.s); b.rect(1, 8, 13, 9, C.sl); b.rect(3, 9, 11, 11, C.dk); b.rect(6, 9, 8, 13, C.s);
  b.blob(9, 2.5, 3, C.r); b.blob(11, 1.6, 2, C.rl); b.rect(6, 1, 8, 4, C.g); });
I('bands', b => { b.rect(2, 0, 3, 14, C.w); b.poly([[3, 1], [13, 3], [3, 8]], C.r); b.poly([[3, 1], [13, 3], [3, 3]], C.rl); b.pset(2, 0, C.g); b.rect(1, 13, 5, 14, C.wd); });
I('ledger', b => { b.rect(2, 1, 12, 13, C.r); b.rect(2, 1, 4, 13, C.rd); b.rect(11, 2, 13, 13, C.pl); b.rect(11, 6, 14, 8, C.g); b.rect(5, 4, 10, 5, C.g); b.rect(6, 8, 9, 9, C.gd); });
I('letter', b => { b.rect(0, 3, 14, 12, C.p); b.poly([[0, 3], [7, 8.5], [14, 3]], C.pl); b.line(0, 11, 5, 7, C.pd); b.line(13, 11, 9, 7, C.pd); b.blob(7, 8.5, 2.3, C.r); b.pset(6, 8, C.rl); });
I('family', b => { b.ring(5, 7.5, 2.4, 1.6, C.g); b.ring(9, 7.5, 2.4, 1.6, C.gd); b.ring(5, 7.5, 2.4, 1.6, C.g, 1); b.pset(4, 5, C.gl); b.pset(8, 5, C.gl); b.blob(5, 3, 1.5, C.bll); });
I('land', b => { b.rect(3, 4, 11, 14, C.s); b.rect(3, 4, 5, 14, C.sl); for (const x of [2, 6, 10]) b.rect(x, 1, x + 2, 5, C.s); b.rect(2, 1, 4, 2, C.sl);
  b.rect(6, 9, 9, 14, C.dk); b.rect(6, 6, 8, 7, C.dk); b.rect(0, 13, 14, 14, C.gn); });
I('realm', b => { b.poly([[1, 4], [4, 8], [7, 2], [10, 8], [13, 4], [12, 12], [2, 12]], C.g); b.rect(2, 10, 12, 12, C.gd); b.poly([[1, 4], [3, 7], [2, 10]], C.gl);
  b.pset(7, 7, C.r); b.pset(4, 11, C.bll); b.pset(10, 11, C.gn); b.blob(1, 3.5, 1, C.gl); b.blob(13, 3.5, 1, C.gl); b.blob(7, 1.5, 1, C.gl); });
I('houses', b => { b.poly([[1, 1], [13, 1], [13, 7], [7, 13.5], [1, 7]], C.bl); b.poly([[1, 1], [7, 1], [7, 13.5], [1, 7]], C.bll); b.rect(1, 1, 13, 2, C.g);
  b.poly([[3, 7], [7, 3.5], [11, 7], [11, 9], [7, 5.5], [3, 9]], C.g); });
I('guilds', b => { b.poly([[0, 3], [11, 3], [13, 5], [9, 7], [5, 7], [1, 5]], C.s); b.rect(5, 7, 9, 10, C.st); b.rect(3, 10, 11, 13, C.s); b.rect(0, 3, 11, 4, C.sl); b.rect(3, 10, 11, 11, C.sl); });
I('trove', b => { b.poly([[2, 5], [5, 1], [9, 1], [12, 5], [7, 13]], C.bl); b.poly([[2, 5], [12, 5], [7, 13]], C.bll); b.poly([[5, 1], [9, 1], [7, 5]], C.wt); b.poly([[2, 5], [5, 1], [7, 5]], C.bll); b.poly([[7, 5], [12, 5], [7, 13]], C.bl); });
I('chronicle', b => { b.poly([[0, 3], [7, 4], [7, 13], [0, 12]], C.pl); b.poly([[14, 3], [7, 4], [7, 13], [14, 12]], C.p); b.rect(6, 4, 8, 13, C.pd);
  for (const y of [6, 8, 10]) { b.line(1, y, 5, y + .5, C.pd); b.line(9, y + .5, 13, y, C.pd); } b.rect(6, 12, 8, 14, C.r); });
I('goals', b => { b.blob(7, 7, 6.4, C.w); b.blob(7, 7, 5.2, C.p); b.poly([[7, 1.6], [8.4, 7], [7, 12.4], [5.6, 7]], C.s); b.poly([[7, 1.6], [8.4, 7], [5.6, 7]], C.r); b.pset(7, 7, C.g); });
I('back', b => { b.poly([[1, 7], [7, 1], [7, 4], [13, 4], [13, 10], [7, 10], [7, 13]], C.g); b.poly([[1, 7], [7, 1], [7, 4], [13, 4], [13, 6], [5, 6]], C.gl); });
I('next', b => { b.poly([[13, 7], [7, 1], [7, 4], [1, 4], [1, 10], [7, 10], [7, 13]], C.g); b.poly([[13, 7], [7, 1], [7, 4], [1, 4], [1, 6], [9, 6]], C.gl); });
I('explore', b => { b.ring(5.5, 5.5, 3.4, 1.8, C.w); b.blob(5.5, 5.5, 3.4, C.bll); b.blob(4.5, 4.5, 1.2, C.wt); b.line(8.5, 8.5, 12.5, 12.5, C.w, 2); });
I('rest', b => { b.line(1, 13, 13, 9, C.w, 2); b.line(1, 9, 13, 13, C.wl, 2); b.blob(7, 7, 4, C.o); b.poly([[3, 9], [7, 0], [11, 9]], C.o); b.poly([[5, 9], [7, 4], [9, 9]], C.y); b.blob(7, 8, 1.6, C.wt); });
I('labour', b => { b.line(3, 12, 10, 3, C.w, 2); b.poly([[2, 2], [7, 0], [12, 1], [13, 4], [10, 2], [6, 2], [3, 4]], C.s); b.line(3, 2, 7, 0.5, C.sl); });
I('mend', b => { b.rect(1, 4, 13, 10, C.wt); b.rect(1, 4, 13, 5, C.pl); b.rect(1, 9, 13, 10, C.p); b.rect(6, 3, 8, 11, C.r); b.rect(3, 6, 11, 8, C.r); });
I('march', b => { b.poly([[3, 1], [8, 1], [8, 8], [12, 9], [13, 13], [2, 13]], C.w); b.rect(3, 1, 8, 3, C.wl); b.rect(2, 12, 13, 13, C.wd); b.rect(8, 9, 10, 10, C.wd); });
I('purse', b => { b.blob(7, 9, 5, C.w); b.blob(6, 8, 3, C.wl); b.poly([[4, 4], [10, 4], [8, 6], [6, 6]], C.w); b.rect(4, 5, 10, 6, C.g); b.blob(4, 2.5, 1.5, C.w); b.blob(10, 2.5, 1.5, C.w); });
I('skull', b => { b.blob(7, 6, 5.5, C.wt); b.rect(4, 9, 10, 13, C.wt); b.blob(5, 6.5, 1.6, C.K); b.blob(9, 6.5, 1.6, C.K); b.pset(7, 9, C.K); b.rect(5, 12, 6, 13, C.p); b.rect(8, 12, 9, 13, C.p); });
I('scroll', b => ICONS.news && 0);
delete ICONS.scroll;

// ---- frames and textures
function frame(size, fn) { const b = new P.Buf(size, size); fn(b); return b; }
// panel: dark wood border 6px with gold inner line and corner studs, transparent middle
const panel = frame(24, b => {
  b.rect(0, 0, 24, 24, C.K); b.rect(1, 1, 23, 23, C.w); b.rect(1, 1, 23, 2, C.wl); b.rect(1, 1, 2, 23, C.wl); b.rect(1, 22, 23, 23, C.wd); b.rect(22, 1, 23, 23, C.wd);
  b.rect(2, 3, 22, 4, C.wd); b.rect(2, 20, 22, 21, C.wl); b.rect(4, 4, 20, 20, C.gd); b.rect(5, 5, 19, 19, C.g); b.rect(6, 6, 18, 18, 0);
  for (const [x, y] of [[1, 1], [20, 1], [1, 20], [20, 20]]) { b.rect(x, y, x + 3, y + 3, C.gd); b.rect(x, y, x + 2, y + 2, C.g); b.pset(x, y, C.gl); }
  b.px.forEach((c, i) => { if (i % 24 >= 6 && i % 24 < 18 && Math.floor(i / 24) >= 6 && Math.floor(i / 24) < 18) b.px[i] = 0; });
});
// thin frame for list rows / chips: 8px, 3px border
const thin = frame(8, b => { b.rect(0, 0, 8, 8, C.K); b.rect(1, 1, 7, 7, C.pd); b.rect(1, 1, 7, 2, C.wh); b.rect(2, 2, 6, 6, 0); });
// button: wood plank, 12px, 4px border
const btn = frame(12, b => { b.rect(0, 0, 12, 12, C.K); b.rect(1, 1, 11, 11, C.w); b.rect(1, 1, 11, 2, C.wh); b.rect(1, 2, 2, 10, C.wl); b.rect(1, 10, 11, 11, C.wd); b.rect(10, 2, 11, 10, C.wd); b.rect(2, 9, 10, 10, C.wd); b.rect(2, 2, 10, 9, C.w); b.rect(4, 4, 8, 8, C.w); });
const btnGo = frame(12, b => { b.rect(0, 0, 12, 12, C.K); b.rect(1, 1, 11, 11, C.r); b.rect(1, 1, 11, 2, C.rl); b.rect(1, 2, 2, 10, C.rl); b.rect(1, 10, 11, 11, C.rd); b.rect(10, 2, 11, 10, C.rd); b.rect(2, 9, 10, 10, C.rd); b.pset(1, 1, C.gl); b.pset(10, 1, C.g); });
const btnOn = frame(12, b => { b.rect(0, 0, 12, 12, C.K); b.rect(1, 1, 11, 11, C.gd); b.rect(1, 1, 11, 2, C.gl); b.rect(1, 2, 2, 10, C.g); b.rect(1, 10, 11, 11, '#5a400f'); b.rect(10, 2, 11, 10, '#5a400f'); b.rect(2, 2, 10, 10, C.g); });
// parchment tile 64x64, soft blotches, no single-pixel grain
const parch = new P.Buf(64, 64); { const ramp = ['#d9c290', '#e2cd9c', '#e9d6a8', '#efdeb4'];
  P.tileFn = P.tile ? P.tile : null;
  const f = P.tile((x, y) => P.fbm(x / 22, y / 22, 3, 4), 64);
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) { const v = f(x, y); const i = P.band(P.clamp((v - .3) * 2.2), 4, x, y, .18); parch.pset(x, y, ramp[i]); } }
// night background tile 32x32
const night = new P.Buf(32, 32); { const ramp = ['#141a22', '#18202a', '#1c2531'];
  const f = P.tile((x, y) => P.fbm(x / 10, y / 10, 3, 9), 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) night.pset(x, y, ramp[P.band(P.clamp((f(x, y) - .3) * 2.4), 3, x, y, .15)]); }
// wood bar tile for top bar and tabs 32x16 (planks)
const wood = new P.Buf(32, 16); { const f = P.tile((x, y) => P.fbm(x / 14, y / 3, 3, 2), 32);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 32; x++) { const ramp = [C.wd, '#5a3820', '#664026']; wood.pset(x, y, ramp[P.band(P.clamp((f(x, y) - .3) * 2.2), 3, x, y, .12)]); }
  wood.rect(0, 7, 32, 8, '#3a2312'); wood.rect(0, 15, 32, 16, '#3a2312'); wood.rect(0, 0, 32, 1, '#7a4e2a'); wood.rect(0, 8, 32, 9, '#7a4e2a'); wood.pset(5, 3, '#3a2312'); wood.pset(21, 11, '#3a2312'); }

// ---- write
const out = __dirname;
const names = Object.keys(ICONS);
const sheet = P.pack(names.map(n => ICONS[n]), { cols: names.length, pad: 0 });
P.save(sheet, out + '/icons.png');
P.save(panel, out + '/panel.png'); P.save(thin, out + '/thin.png'); P.save(btn, out + '/btn.png'); P.save(btnGo, out + '/btngo.png'); P.save(btnOn, out + '/btnon.png');
P.save(parch, out + '/parch.png'); P.save(night, out + '/night.png'); P.save(wood, out + '/wood.png');
const d = f => 'data:image/png;base64,' + fs.readFileSync(out + '/' + f).toString('base64');
fs.writeFileSync(out + '/assets.json', JSON.stringify({ names, icons: d('icons.png'), panel: d('panel.png'), thin: d('thin.png'), btn: d('btn.png'), btngo: d('btngo.png'), btnon: d('btnon.png'), parch: d('parch.png'), night: d('night.png'), wood: d('wood.png') }));
// preview sheet
const pv = P.sheet([...names.map(n => ({ buf: ICONS[n], label: n.slice(0, 7), scale: 4 })), { buf: panel, label: 'panel', scale: 4 }, { buf: btn, label: 'btn', scale: 4 }, { buf: btnGo, label: 'go', scale: 4 }, { buf: btnOn, label: 'on', scale: 4 }, { buf: parch, label: 'parch', scale: 2 }, { buf: wood, label: 'wood', scale: 4 }], { cols: 10 });
P.save(pv, out + '/preview.png');
const one = new P.Buf(names.length * 18, 18); one.clear('#e2cd9c'); names.forEach((n, i) => one.sprite(ICONS[n], i * 18 + 1, 1)); P.save(one, out + '/preview1x.png');
console.log(names.length, 'icons');
