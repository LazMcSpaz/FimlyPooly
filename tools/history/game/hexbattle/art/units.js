/* BKUnits: soldiers, beasts and effects for hex battles. Source: anim/units.src.js (built to out/units.js).
   Every frame is a posed skeleton (f forward, s to the figure's right, z up) rasterised ONCE into a tinted,
   cached canvas; playing an animation is one drawImage per figure. No files needed at run time. */
(function (root) {
'use strict';
/* ---------- colours: every material has 4 tones: 0 line, 1 dark, 2 mid, 3 light ---------- */
const MATS = ['skin', 'hair', 'cloth', 'drab', 'leather', 'armor', 'metal', 'gold', 'wood', 'pale', 'eye', 'bone', 'glow', 'smear', 'plume', 'under', 'hide', 'plate', 'belly', 'spike', 'moss', 'blood', 'mouth', 'claw', 'face', 'trim'];
const MI = {}; MATS.forEach((m, i) => MI[m] = i);
const CH = { s: 'skin', h: 'hair', c: 'cloth', d: 'drab', l: 'leather', a: 'armor', m: 'metal', g: 'gold', w: 'wood', p: 'pale', e: 'eye', b: 'bone', o: 'glow', r: 'plume', u: 'under', k: 'plate', f: 'face', t: 'trim' };
const LINE = 250;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
function ramp(c) { return [mix(c, [22, 14, 24], .78), mix(c, [30, 22, 44], .42), c, mix(c, [255, 244, 214], .34)].map(a => a.map(v => Math.round(clamp(v, 0, 255)))); }
const RACES = {
  Roduro: { skin: [[134, 94, 70], [112, 78, 60], [150, 108, 80]], hair: [[56, 40, 34], [84, 56, 40], [42, 32, 32]], leg: -1, wide: 1 },
  Horaro: { skin: [[146, 184, 188], [128, 168, 164], [158, 190, 204]], hair: [[82, 132, 146], [92, 128, 118], [104, 144, 172]], leg: 0, wide: 0, bald: 1 },
  Qotiro: { skin: [[144, 146, 150], [124, 126, 132], [160, 162, 164]], hair: [[40, 40, 46], [74, 74, 80], [34, 32, 38]], leg: 0, wide: 1 },
  Tadoro: { skin: [[180, 156, 208], [164, 142, 196], [194, 172, 214]], hair: [[228, 226, 236], [196, 196, 210], [240, 236, 232]], leg: 1, wide: 0 }
};
const TEAMS = { player: [66, 118, 196], enemy: [172, 64, 46], ally: [88, 146, 74], neutral: [140, 128, 108] };
/* gear levels 0-3. Armour: own clothes, padded leather, metal, bright metal. Weapon: dull, steel, bronze, pale edge. */
const ARMC = [[118, 84, 58], [100, 70, 50], [132, 142, 156], [208, 216, 226]], TRIM = [[146, 112, 66], [160, 124, 70], [192, 150, 80], [242, 196, 88]], WPNC = [[146, 142, 136], [180, 186, 196], [216, 168, 88], [234, 243, 250]];
const T2G = { w: [0, 1, 3], a: [0, 2, 3] };          /* what the older single `tier` 0-2 stands for */
const BASE = { drab: [122, 104, 78], leather: [124, 84, 56], wood: [150, 106, 64], pale: [222, 212, 184], eye: [16, 12, 18], bone: [214, 206, 180], glow: [255, 196, 92], smear: [240, 238, 226], plume: [206, 58, 50], under: [106, 92, 86], blood: [140, 34, 34], mouth: [120, 44, 48], claw: [52, 46, 48], hide: [120, 110, 100], plate: [130, 130, 128], belly: [160, 150, 136], spike: [60, 50, 46], moss: [110, 128, 62] };
/* ---------- raster helpers ---------- */
function Buf(w, h, ox, oy) { return { w, h, ox, oy, d: new Uint8Array(w * h), g: new Uint8Array(w * h) }; }
/* shadow: every lump of the body dropped straight onto the ground, a little to the lower right */
function shade(B, x, y, r) { const ry = Math.max(.8, r * .55); x += 1; y += .6; for (let j = Math.floor(y - ry); j <= Math.ceil(y + ry); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) { const a = (i - x) / r, b = (j - y) / ry, X = i + B.ox, Y = j + B.oy; if (a * a + b * b <= 1 && X >= 0 && Y >= 0 && X < B.w && Y < B.h) B.g[Y * B.w + X] = 1; } }
function Part(B) { return { px: [], m: new Map(), B }; }
function put(P, x, y, mat, tone) { x = Math.round(x); y = Math.round(y); P.m.set((y + 256) * 1024 + x + 512, [x, y, MI[mat], tone === undefined ? -1 : tone]); }
function commit(B, P, o) {                       // o: {sep, dim, flip}
  const M = P.m, has = (x, y) => M.has((y + 256) * 1024 + x + 512), at = (x, y) => { const X = (o.flip ? -x : x) + B.ox, Y = y + B.oy; return X < 0 || Y < 0 || X >= B.w || Y >= B.h ? -1 : Y * B.w + X; };
  if (o.sep) for (const [x, y] of M.values()) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (!has(x + a, y + b)) { const i = at(x + a, y + b); if (i >= 0 && B.d[i] && B.d[i] !== LINE) { const m = (B.d[i] - 1) >> 2; B.d[i] = m * 4 + 1; } }
  const L = o.flip ? 1 : -1;
  for (const [x, y, m, t0] of M.values()) {
    const i = at(x, y); if (i < 0) continue; let t = t0;
    if (t < 0) { const lf = !has(x + L, y), rt = !has(x - L, y), up = !has(x, y - 1), dn = !has(x, y + 1);
      t = 2; if (rt && !lf || dn && !up) t = 1; else if ((lf || up) && !dn && !rt) t = 3; }
    if (o.dim) t = Math.max(1, t - 1);
    B.d[i] = m * 4 + t + 1;
  }
}
function stamp(P, rows, x, y, shear, map) {      // x,y = left/top; char upper case = dark tone
  rows.forEach((r, j) => { const dx = shear ? Math.round(shear * (rows.length - 1 - j) / (rows.length - 1)) : 0;
    for (let i = 0; i < r.length; i++) { let c = r[i]; if (c === '.' || c === ' ') continue; const hi = c === '6'; if (map && map[c]) c = map[c]; const lo = c.toLowerCase(); put(P, x + i + dx, y + j, CH[lo], hi ? 3 : c !== lo ? 1 : c === 'e' ? 2 : c === 'o' ? 3 : undefined); } });
}
function line(P, x0, y0, x1, y1, mat, th, tone) {
  x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)), steep = Math.abs(y1 - y0) >= Math.abs(x1 - x0);
  for (let i = 0; i <= n; i++) { const x = n ? x0 + (x1 - x0) * i / n : x0, y = n ? y0 + (y1 - y0) * i / n : y0; for (let k = 0; k < (th || 1); k++) put(P, x + (steep ? k : 0), y + (steep ? 0 : k), mat, tone); }
}
function outline(B) { const o = B.d.slice(), w = B.w, h = B.h; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; if (B.d[i]) continue; if (x && B.d[i - 1] || x < w - 1 && B.d[i + 1] || y && B.d[i - w] || y < h - 1 && B.d[i + w]) o[i] = LINE; } B.d = o; }
/* ---------- people: stamps. 1 main cloth, 2 chest, 3 belt, 4 hem, 5 trim ---------- */
const TORSO = {
  S: ['.111.', '11221', '11221', '11221', '33333', '44444', '4444.'], F: ['.1111.', '112211', '122221', '122221', '333533', '444444', '444444'], B: ['.1111.', '111111', '111111', '111111', '333333', '444444', '444444']
};
const TORSO1 = { S: ['.111.', '12221', '12221', '12221', '33333', '44444', '4444.'], F: ['.1111.', '122221', '122221', '122221', '333533', '444444', '444444'], B: ['.1111.', '122221', '122221', '122221', '333333', '444444', '444444'] };
const TORSO2 = { S: ['.111.', '16661', '12221', '12221', '33333', '44444', '4444.'], F: ['.1111.', '166661', '122221', '122221', '333533', '444444', '444444'], B: ['.1111.', '166661', '122221', '122221', '333333', '444444', '444444'] };
const TORSO3 = { S: ['.222.', '66666', '22277', '22277', '33377', '44444', '4444.'], F: ['.2222.', '666666', '227722', '227722', '337733', '444444', '444444'], B: ['.2222.', '666666', '222222', '222222', '333333', '444444', '444444'] };
const ROBE = { S: ['.....', '44444.', '444444', '4444444', '4444444'], F: ['444444', '4444444', '4444444', '44444444', '44444444'], B: ['444444', '4444444', '4444444', '44444444', '44444444'] };
const HEAD = {
  S: ['.hhhh.', 'hhhhhh', 'hhhsss', 'hhsses', 'hhssss', '..sss.'], F: ['.hhhh.', 'hhhhhh', 'hhssss', 'hssese', 'hsssss', '.ssss.'], B: ['.hhhh.', 'hhhhhh', 'hhhhhh', 'hhhhhs', 'hhhhhs', '.hhs..']
};
const HEAD_H = { S: ['.ssss.', 'ssssss', 'ssssss', 'sssees', 'ssssss', '..sss.'], F: ['.ssss.', 'ssssss', 'ssssss', 'seesee', 'ssssss', '.ssss.'], B: ['.ssss.', 'ssssss', 'ssssss', 'ssssss', 'ssssss', '.sss..'] };
const HAT = {
  cap: { S: ['.aaaa.', 'aaaaaa', 'AAAAAA'], F: ['.aaaa.', 'aaaaaa', 'AAAAAA'], B: ['.aaaa.', 'aaaaaa', 'AAAAAA'] },
  helm: { S: ['.aaaa.', 'aaaaaa', 'aaaggg', 'aaA...', 'aaA...', 'aa....'], F: ['.aaaa.', 'aaaaaa', 'aagggg', 'a.....', 'aA...A', 'a.....'], B: ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaa..'] },
  mask: { S: ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aaAeoa', 'aaaaaa', '.aaaa.'], F: ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aeoAeo', 'aaaaaa', '.aaaa.'], B: ['.aaaa.', 'aaaaaa', 'aaaaaa', 'aaaaaa', 'aaaaaa', '.aaa..'] },
  hood: { S: ['.cccc.', 'cccccc', 'cccCCs', 'ccCses', 'ccCsss', 'ccccc.'], F: ['.cccc.', 'cccccc', 'ccCCCC', 'cCsese', 'cCssss', 'cccccc'], B: ['.cccc.', 'cccccc', 'cccccc', 'cccccc', 'cccccc', 'ccccc.'] },
  cultmask: { S: ['.cccc.', 'cccccc', 'cccCpp', 'ccCpep', 'ccCppp', 'cccccp'], F: ['.cccc.', 'cccccc', 'cCpppp', 'cCpepe', 'cCpppp', 'ccCpp.'], B: ['.cccc.', 'cccccc', 'cccccc', 'cccccc', 'cccccc', 'ccccc.'] },
  scarf: { S: ['......', '......', '......', '......', 'ccCccc', 'ccccc.'], F: ['......', '......', '......', '......', 'cccccc', '.cccc.'], B: ['......', '......', '......', '......', 'cccccc', 'ccccc.'] },
  band: { S: ['......', 'cccccc'], F: ['......', 'cccccc'], B: ['......', 'cccccc'] },
  caphood: { S: ['.aaaa.', 'aaaaaa', 'AAAAAA', 'ccCses', 'ccCsss', 'ccccc.'], F: ['.aaaa.', 'aaaaaa', 'AAAAAA', 'cCsese', 'cCssss', 'cccccc'], B: ['.aaaa.', 'aaaaaa', 'AAAAAA', 'cccccc', 'cccccc', 'ccccc.'] },
  mark: { S: ['......', 'tttttt'], F: ['......', 'tttttt'], B: ['......', 'tttttt'] },
  brow: { S: ['......', '......', 'aaaaag'], F: ['......', '......', 'aaaaga'], B: ['......', '......', 'aaaaaa'] },
  bandage: { S: ['......', '......', 'pppppp'], F: ['......', '......', 'pppppp'], B: ['......', '......', 'pppppp'] },
  skull: { S: ['.bbbb.', 'bbbbbb', 'bbbbbb', 'bbbeeb', 'bbbbbb', '..bBbB'], F: ['.bbbb.', 'bbbbbb', 'bbbbbb', 'beebee', 'bbbbbb', '.bBbB.'], B: ['.bbbb.', 'bbbbbb', 'bbbbbb', 'bbbbbb', 'bbbbbb', '.bbb..'] }
};
/* shields: planks with a painted band; painted, leather rim; metal rim and boss; bright rim, gold boss */
const SHB = ['.wwwww', 'wwwwww', 'wwWwww', 'wwWwww', 'wwWwww', 'wwWwww', 'wwWwww', 'wwwwww', 'wwwwww', '.wwwww'];
const SHIELD = [
  { S: ['.www', 'wwww', 'ffff', 'ffff', 'ffff', 'ffff', 'ffff', 'wwww', 'wwww', '.www'], F: ['.wwWww.', 'wwwWwww', 'fffffff', 'fffffff', 'fffffff', 'fffffff', 'fffffff', 'wwwWwww', 'wwwWwww', '.wwWww.'] },
  { S: ['.lll', 'lffl', 'lffl', 'lffl', 'lffl', 'lffl', 'lffl', 'lffl', 'lffl', '.lll'], F: ['.lllll.', 'lfffffl', 'lfffffl', 'lfffffl', 'lfffffl', 'lfffffl', 'lfffffl', 'lfffffl', 'lfffffl', '.lllll.'] },
  { S: ['.aaa', 'affa', 'affa', 'affa', 'aaaa', 'aaaa', 'affa', 'affa', 'affa', '.aaa'], F: ['.aaaaa.', 'afffffa', 'afffffa', 'afffffa', 'affaafa', 'affaafa', 'afffffa', 'afffffa', 'afffffa', '.aaaaa.'] },
  { S: ['..aa', '.aaa', 'affa', 'affa', 'agga', 'agga', 'agga', 'affa', 'affa', 'affa', '.aaa'], F: ['..aaa..', '.aaaaa.', 'afffffa', 'afffffa', 'afgggfa', 'afgggfa', 'afgggfa', 'afffffa', 'afffffa', 'afffffa', '.aaaaa.'] }];
const BKB = ['.ww.', 'wwww', 'wwww', 'wwww', '.ww.'];
const BUCK = [
  { S: ['.ww.', 'wffw', 'wffw', 'wffw', '.ww.'], F: ['.www.', 'wfffw', 'wfffw', 'wfffw', '.www.'] }, { S: ['.ff.', 'ffff', 'fllf', 'ffff', '.ff.'], F: ['.fff.', 'fffff', 'fflff', 'fffff', '.fff.'] },
  { S: ['.aa.', 'affa', 'aaaf', 'affa', '.aa.'], F: ['.aaa.', 'afffa', 'afafa', 'afffa', '.aaa.'] }, { S: ['.aaa', 'afffa', 'aggfa', 'aggfa', 'afffa', '.aaa'], F: ['.aaaa.', 'affffa', 'afggfa', 'afggfa', 'affffa', '.aaaa.'] }];
/* kinds: style = how the arms move. t = torso letters. */
const KINDS = {
  swordsman: { name: 'Swordsman', style: 'sword', t: 'cclcg', hat: ['band', 'cap', 'helm', 'helm'], kit: 1, buck: 1, rank: 2 },
  brute: { name: 'Brute', style: 'great', t: 'cclcg', hat: ['', 'band', 'cap', 'helm'], kit: 1, big: 1, bareArms: 1, wpn: ['maul', 'axe', 'axe', 'axe'], rank: 1 },
  guard: { name: 'Guard', style: 'shield', t: 'cclcg', hat: ['cap', 'cap', 'helm', 'helm'], kit: 1, shield: 1, rank: 0 },
  archer: { name: 'Archer', style: 'bow', t: 'cclcg', hat: ['band', 'hood', 'caphood', 'caphood'], kit: 1, quiver: 1, thin: 1, rank: 4 },
  scout: { name: 'Scout', style: 'knife', t: 'cclul', hat: ['hood', 'hood', 'hood', 'caphood'], kit: 1, thin: 1, tail: 1, low: 1, rank: 1.5 },
  healer: { name: 'Healer', style: 'staff', t: 'ccgpg', hat: ['', 'band', 'band', 'brow'], kit: 1, robe: 1, satchel: 1, staff: 'ring', rank: 5 },
  mage: { name: 'Mage', style: 'staff', t: 'ccgcg', hat: ['', '', 'brow', 'brow'], kit: 1, robe: 1, collar: 1, staff: 'orb', rank: 5.5 },
  captain: { name: 'Captain', style: 'sword', t: 'cclcg', hat: ['cap', 'cap', 'helm', 'helm'], cloak: 'c', kit: 1, plume: 1, minTier: 1, long: 1, rank: 3 },
  outlaw: { name: 'Outlaw', style: 'hack', t: 'dclud', hat: ['scarf', 'scarf', 'scarf'], variants: 3, armorTone: 0, rank: 2 },
  outlaw_archer: { name: 'Outlaw archer', style: 'bow', t: 'dduuc', hat: ['hood', 'hood', 'hood', 'hood'], quiver: 1, thin: 1, rank: 4 },
  outlaw_chief: { name: 'Outlaw chief', style: 'great', t: 'dalcg', hat: ['', '', '', ''], big: 1, mantle: 1, crest: 1, wpn: ['cleaver', 'cleaver', 'cleaver', 'cleaver'], bareArms: 1, rank: 3 },
  house_soldier: { name: 'House soldier', style: 'spear', t: 'cclcg', hat: ['cap', 'cap', 'helm', 'helm'], kit: 1, buck: 1, minTier: 1, rank: 1 },
  house_archer: { name: 'House archer', style: 'bow', t: 'cclca', hat: ['cap', 'cap', 'cap', 'helm'], kit: 1, quiver: 1, minTier: 1, rank: 4 },
  villain: { name: "Villain's man", style: 'glaive', t: 'uacug', hat: ['mask', 'mask', 'mask', 'mask'], cloak: 'c', horns: 1, dark: 1, rank: 1 },
  risen: { name: 'Risen dead', style: 'claw', t: 'bbBdd', hat: ['skull', 'skull', 'skull', 'skull'], undead: 1, thin: 1, rank: 1 },
  machine: { name: 'Wardbound', style: 'fist', machine: 1, t: 'kkgkg', hat: [''], rank: 0 },
  cultist: { name: 'Cultist', style: 'knife', t: 'cucug', hat: ['cultmask', 'cultmask', 'cultmask', 'cultmask'], robe: 1, peak: 1, wpnKnife: 'curve', rank: 2 }
};
/* ---------- poses ---------- */
const ST = { root: 0, rz: 0, hip: 0, lean: 0, hd: [0, 0], fR: [1.4, 0], fL: [-1.4, 0], hR: [2, 3.2, 6], hL: [2, -3.2, 6], wa: 70, wy: 0, haft: 0, draw: -1, sh: [4, -1.5, 6.5] };
const HOLD = {
  sword: { hR: [3, 3.4, 6.5], wa: 62, hL: [2, -3, 6.5] }, hack: { hR: [2.5, 3.6, 6], wa: 55, hL: [1.5, -3.4, 6] }, great: { hR: [3.4, 3.4, 7.6], wa: 138, haft: -2.4, hL: [2, -1, 6] },
  shield: { hR: [0, 3.6, 6], wa: 40, sh: [5.4, -1, 6.5], hL: [3.5, -2, 7] }, bow: { hL: [5.4, -3.4, 7], hR: [0, 3, 6], wa: 0, draw: 0 }, knife: { hR: [3, 3.2, 6], wa: 8, hL: [1, -3.4, 6.5], hip: -1, lean: 1 },
  staff: { hR: [2.6, 5, 8], wa: 90, hL: [1, -3, 6] }, spear: { hR: [4.6, 3.2, 7], wa: 82, hL: [2, -3, 7], sh: [3, -2.5, 7] }, glaive: { hR: [4.4, 2.8, 7.5], wa: 78, haft: 3, hL: [1, -2, 6] },
  claw: { hR: [4, 2.6, 6.5], wa: -30, hL: [4.5, -2.4, 8], lean: 1.6, hd: [1, -1] }, fist: { hR: [2, 6, 5], hL: [2, -6, 5], wa: 0 }
};
const P = (st, o) => Object.assign({}, ST, HOLD[st], o || {});
const F = (d, st, o) => { const p = P(st, o); p.d = d; return p; };
function gait(st, n, stride, lift, dur, o) {
  const out = []; for (let i = 0; i < n; i++) { const u = i / n * 2 * Math.PI, c = Math.cos(u), s = Math.sin(u), h = HOLD[st], up = Math.abs(s) > .7 ? 1 : 0;
    const sw = o && o.arms !== undefined ? o.arms : 1.6, fr = st !== 'bow' && st !== 'staff' && st !== 'shield' ? .5 : .2;
    out.push(F(dur, st, Object.assign({ hip: (h.hip || 0) + (o && o.run ? up - 1 : 0), rz: o && o.run ? up * 1.2 : up * .8, fR: [stride * c, Math.max(0, -s) * lift], fL: [-stride * c, Math.max(0, s) * lift], hR: [h.hR[0] - c * sw * fr * 2, h.hR[1], h.hR[2] + (up ? 0 : -.4)], hL: [h.hL[0] + c * sw, h.hL[1], h.hL[2]] }, o && o.pose || {}))); }
  return out;
}
const RUNP = { sword: { wa: 35 }, great: { wa: 118 }, spear: { wa: 14, hR: [0, 3.2, 7] }, glaive: { wa: 20 }, shield: { wa: 20 }, staff: { wa: 70 }, knife: { wa: -8, hR: [-2, 3.4, 6] }, hack: { wa: 100, hR: [1, 3.6, 10] } };
function peopleAnims(kind) {
  const K = KINDS[kind], st = K.style, f = (d, o) => F(d, st, o), A = {}; const h = HOLD[st], hh = o => { const r = {}; for (const k in o) r[k] = o[k]; return r; };
  const dn = v => [v[0], v[1], v[2] - .8];
  A.idle = { loop: 1, fr: [f(620), f(420, { hd: [(h.hd || [0, 0])[0], (h.hd || [0, 0])[1] - .6], hR: dn(h.hR), hL: dn(h.hL), breathe: 1 }), f(560, { breathe: 1, hd: [(h.hd || [0, 0])[0], (h.hd || [0, 0])[1] - 1], hR: dn(h.hR), hL: dn(h.hL) }), f(420, { hR: dn(h.hR) })] };
  A.walk = { loop: 1, fr: gait(st, 6, 3, 2, 105, {}) };
  A.run = { loop: 1, fr: gait(st, 6, 4.6, 3.4, 72, { run: 1, arms: 2.4, pose: Object.assign({ lean: (h.lean || 0) + 2 }, RUNP[st] || {}) }) };
  A.flee = { loop: 1, fr: gait(st, 6, 4.6, 3.4, 68, { run: 1, arms: 3, pose: { lean: 2.6, nowpn: 1, hd: [1, 0] } }).map((p, i) => { const c = Math.cos(i / 6 * 2 * Math.PI); p.hR = [2 - c * 3, 4, 9 + c * 2]; p.hL = [2 + c * 3, -4, 9 - c * 2]; return p; }) };
  if (K.robe) { A.walk.fr.forEach(p => { p.hR = h.hR; p.wa = st === 'staff' ? 86 : p.wa; }); }
  /* attacks */
  const step = { fR: [4, 0], fL: [-3, 0] };
  const AT = {
    sword: [f(110, { lean: -1, hR: [-1, 4, 12], wa: 112 }), f(130, { lean: -2, root: -1, hR: [-3, 3.6, 14], wa: 150, fR: [2, 1.5], fL: [-2, 0], hL: [3, -3, 8] }), f(80, { ...step, root: 3, lean: 2, hip: -1, hR: [6.5, 2, 9], wa: 2, sm: [120, 2] }), f(110, { ...step, root: 3, lean: 2.6, hip: -1, hR: [5, 0, 4.5], wa: -42 }), f(130, { root: 1, lean: 1, hR: [4, 3, 5], wa: 10 })],
    hack: [f(120, { lean: -1, hR: [-1, 4, 12], wa: 110 }), f(140, { lean: -2, hR: [-2, 3.6, 14.5], wa: 160, fR: [2, 1.5], fL: [-2, 0] }), f(80, { ...step, root: 3, lean: 3, hip: -1, hR: [6, 2, 7], wa: -12, sm: [130, -12] }), f(130, { ...step, root: 3, lean: 3, hip: -1, hR: [4.5, 1, 3.6], wa: -50 }), f(130, { root: 1, lean: 1 })],
    great: [f(150, { lean: -1, hR: [0, 2.4, 12], wa: 120, haft: 3 }), f(190, { lean: -3, root: -1, hR: [-2, 1.4, 16], wa: 150, haft: 3, fR: [2.4, 1.5], fL: [-2.4, 0], hip: 0 }), f(80, { ...step, root: 3, lean: 3, hip: -1, hR: [5, 1, 9], wa: 8, haft: 3, sm: [150, 8], big: 1 }), f(150, { ...step, root: 3, lean: 4, hip: -2, hR: [5, 1, 5], wa: -34, haft: 3, dust: 1 }), f(170, { root: 2, lean: 2, hip: -1, hR: [3, 2, 6], wa: 30, haft: 3 }), f(120, { wa: 100 })],
    shield: [f(110, { root: -1, lean: -1, hR: [-3, 3.8, 8], wa: 6, sh: [4, -1, 7] }), f(120, { root: -1, lean: -1, hR: [-4, 3.8, 9], wa: 4, sh: [4.6, -1.6, 7.5], fR: [1, 1.4] }), f(90, { ...step, root: 3, lean: 2, hip: -1, hR: [7, 3, 8.5], wa: 0, sh: [3, -3, 7], sm: 'stab' }), f(110, { ...step, root: 3, lean: 2, hip: -1, hR: [6, 3, 8], wa: -4, sh: [3, -3, 7] }), f(130, { root: 1 })],
    spear: [f(120, { root: -1, lean: -1, hR: [-3, 3, 9], wa: 6, haft: 4 }), f(130, { root: -1, lean: -2, hR: [-5, 3, 9.5], wa: 4, haft: 4, fR: [1, 1.4] }), f(90, { ...step, root: 3, lean: 2, hip: -1, hR: [6, 2.4, 8.5], wa: 0, sm: 'stab' }), f(110, { ...step, root: 3, lean: 2, hip: -1, hR: [5, 2.4, 8], wa: -3 }), f(130, { root: 1, wa: 30, hR: [1, 3, 8] })],
    glaive: [f(120, { lean: -1, hR: [-1, 3, 11], wa: 118, haft: 4 }), f(150, { lean: -2, root: -1, hR: [-3, 3, 13], wa: 152, haft: 4, fR: [2, 1.5] }), f(80, { ...step, root: 3, lean: 2, hip: -1, hR: [4, 2, 8], wa: 0, haft: 4, sm: [140, 0], big: 1 }), f(120, { ...step, root: 3, lean: 3, hip: -1, hR: [4, 1, 5], wa: -34, haft: 4 }), f(140, { root: 1, wa: 40 })],
    knife: [f(90, { hip: -2, lean: 0, hR: [-3, 3.6, 7], wa: 10 }), f(70, { ...step, root: 4, lean: 3, hip: -2, hR: [7, 2, 7.5], wa: 0, sm: 'stab' }), f(80, { root: 3, lean: 1, hip: -1, hR: [0, 4, 10], wa: 60 }), f(80, { ...step, root: 5, lean: 3, hip: -2, hR: [6, 0, 7], wa: -12, sm: [70, -12] }), f(130, { root: 2, hip: -1 })],
    bow: [f(130, { hL: [5, -1.6, 9], hR: [4, 1, 9], draw: .1, fR: [-1.6, 0], fL: [2, 0], wa: 0 }), f(170, { hL: [6.4, -1, 10.2], hR: [2, 1, 10], draw: .6, fR: [-2, 0], fL: [2.4, 0], lean: -.6 }), f(260, { hL: [6.6, -1, 10.6], hR: [-.4, 1.4, 10.4], draw: 1, fR: [-2, 0], fL: [2.4, 0], lean: -1 }), f(90, { hL: [6.8, -1, 10.6], hR: [-2.4, 2.4, 10.6], draw: 0, loose: 1, fR: [-2, 0], fL: [2.4, 0], lean: -1 }), f(200, { hL: [5.6, -1.6, 8.6], hR: [-1, 3, 8], draw: 0, fR: [-1.6, 0], fL: [2, 0] })],
    staff: [f(130, { lean: -1, hR: [0, 3, 10], wa: 104 }), f(130, { lean: -2, hR: [-1, 3, 12], wa: 128, haft: 3 }), f(80, { ...step, root: 2, lean: 2, hR: [5, 2, 9], wa: 14, haft: 3, sm: [120, 14] }), f(120, { ...step, root: 2, lean: 2, hR: [5, 1, 7], wa: -8, haft: 3 }), f(140, {})],
    claw: [f(140, { lean: 0, hR: [-1, 3.4, 12], wa: 110, hL: [2, -3, 12] }), f(170, { lean: -1, hR: [-2, 3, 14], wa: 140, hL: [1, -3, 14], fR: [2, 1.2] }), f(90, { ...step, root: 3, lean: 4, hip: -1, hR: [6, 2, 8], wa: -8, hL: [6, -2, 7], sm: [120, -8] }), f(140, { ...step, root: 3, lean: 4, hip: -1, hR: [5, 1, 4], wa: -46, hL: [4, -2, 4] }), f(170, {})],
    fist: [f(170, { lean: -1, hR: [-3, 6, 9], hL: [4, -6, 8] }), f(200, { lean: -2, root: -1, hR: [-5, 6, 12], hL: [5, -5, 8], fR: [2, 1.5] }), f(90, { ...step, root: 3, lean: 3, hR: [10, 2, 9], hL: [-1, -6, 6], sm: 'stab' }), f(160, { ...step, root: 3, lean: 3, hR: [9, 2, 7], hL: [-1, -6, 6] }), f(180, {})]
  };
  A.attack = { fr: AT[st], hit: st === 'bow' ? 3 : st === 'knife' ? 1 : 2 };
  /* hurt, block, death, kneel, cheer */
  const back = [(h.hR[0]) - 2, h.hR[1] + .6, h.hR[2] + 1.5];
  A.hurt = { fr: [f(70, { root: -2, lean: -3, hd: [-1, 0], hR: back, hL: [-1, -4, 9], fR: [2, 1], wa: h.wa + 14, ouch: 1 }), f(120, { root: -3, lean: -3.6, hip: -1, hd: [-1.4, -.6], hR: back, hL: [-1, -4, 10], fR: [2, 0], fL: [-3, 0], wa: h.wa + 22, ouch: 1 }), f(130, { root: -1, lean: -1, hip: -1, fL: [-2.4, 0] })] };
  const BK = { shield: { hip: -1, lean: 1.6, sh: [5.6, 0, 11], hL: [4, -1, 10], hR: [-1, 3.8, 6], wa: 30 }, bow: { hL: [4, 1, 10], hR: [1, 3, 8], lean: -1 }, fist: { hR: [5, 2.6, 11], hL: [5, -2.6, 11] }, spear: { sh: [5, 0, 10.4], hL: [4, -1, 8], hR: [-1, 3, 8], wa: 60, lean: .6 }, sword: { hR: [4, 1, 9.5], wa: 118, sh: [5, -1, 10], hL: [4.4, -1.6, 9], lean: -.6 } }[st] || { hR: [4.4, 2.4, 9], wa: 128, haft: 4, lean: -.6 };
  A.block = { fr: [f(70, { ...BK, root: 0 }), f(90, { ...BK, root: -1, hip: (BK.hip || 0) - 1, ouch: 0, fL: [-3, 0] }), f(140, { ...BK, root: -1 })], hit: 1 };
  const poly = st === 'staff' || st === 'spear' || st === 'glaive' || st === 'great', kn = poly ? { hR: [4.4, 2, 6], wa: 88, haft: st === 'great' || st === 'glaive' ? 3 : 0 } : st === 'bow' ? { hR: [2.6, 1, 6], hL: [4, -3, 5] } : st === 'claw' || st === 'fist' ? { hR: [3, 3, 3], hL: [3, -3, 3] } : { hR: [4.6, 1.6, 9.4], wa: -86, over: 1 }, low = v => [v[0], v[1], v[2] - 1];
  A.kneel = { loop: 1, fr: [f(700, { hip: -2, lean: 1.6, kn: 1, hd: [1, -1], fR: [2.6, 0], fL: [-3, 0], hL: [2, -1, 6.5], sh: [2, -5, 5], ...kn }), f(600, { hip: -2, lean: 2, kn: 1, hd: [1, -2], fR: [2.6, 0], fL: [-3, 0], hL: [2, -1, 6], sh: [2, -5, 5], ...kn, ...(poly ? {} : { hR: low(kn.hR) }) })] };
  const DW = st === 'great' || st === 'hack' || st === 'glaive' ? 24 : 4;
  A.die = { hold: 1, fr: [f(90, { root: -1, lean: -2.4, hd: [-1, 0], hR: back, hL: [-1, -4, 10], ouch: 1, fR: [2, 1] }), f(140, { hip: -2, lean: -1.4, hd: [-1, -1], kn: 1, fR: [2, 0], fL: [-3, 0], hR: [0, 4.4, 6], hL: [0, -4.4, 5], wa: DW + 10, ouch: 1 }), f(130, { hip: -3, lean: 2, hd: [1.6, -1.6], kn: 1, fR: [1, 0], fL: [-3, 0], hR: [3, 4, 5.4], hL: [3, -4, 4], wa: DW, ouch: 1 }), f(90, { hip: -3, lean: 4.4, hd: [2, -3], kn: 1, fR: [-1, 0], fL: [-3, 0], hR: [5, 4, 4.6], hL: [5, -4, 3], wa: DW - 4, ouch: 1 }), f(110, { lie: 2 }), f(400, { lie: 1 })] };
  A.dead = { loop: 1, fr: [f(1000, { lie: 1 })] };
  const up = st === 'bow' ? { hL: [1, -3.4, 15] } : {};
  A.cheer = { loop: 1, fr: [f(150, { hR: [1, 3.4, 13], wa: 80, ...up }), f(130, { hip: -1, hR: [1, 3.4, 11], wa: 70 }), f(150, { rz: 2, hR: [1, 3, 15.5], wa: 92, ...up, hL: up.hL || [1, -4, 11] }), f(170, { rz: 1, hR: [1, 3, 15.5], wa: 98, ...up, hL: up.hL || [1, -4, 12] })] };
  /* specials */
  const cast = [f(160, { hR: [2, 3, 9], wa: 92, lean: -1, hL: [2, -3.6, 9] }), f(260, { hR: [1, 3, 13], wa: 92, lean: -1.4, hL: [2, -4, 13], ch: 1 }), f(260, { hR: [1, 3, 14], wa: 94, lean: -2, hL: [2, -4, 14.5], ch: 2, rz: 1 }), f(110, { ...step, root: 2, lean: 2, hR: [5, 3, 10], wa: 40, hL: [6, -2, 10.5], ch: 3 }), f(220, { ...step, root: 2, lean: 1.6, hR: [5, 3, 9], wa: 50, hL: [6, -2, 9.5] }), f(150, {})];
  const SP = {
    brute: { fr: [f(130, { root: -2, lean: -2, hip: -1, hR: [-1, 3, 8], hL: [0, -3, 8], wa: 150, haft: 0, fR: [2, 1.5] }), f(90, { root: 1, lean: 4, hip: -1, fR: [4.6, 0], fL: [-4, 0], hR: [4, 3, 9.5], hL: [5, -2, 10], wa: 160, haft: 0 }), f(110, { root: 6, lean: 5, hip: -1, fR: [4, 0], fL: [-5, 0], hR: [8, 2.4, 10], hL: [8, -2, 10], wa: 150, haft: 0, dust: 1 }), f(160, { root: 6, lean: 4, hip: -2, fR: [4, 0], fL: [-4, 0], hR: [8.6, 2.4, 9], hL: [8.6, -2, 9], wa: 150, haft: 0 }), f(150, { root: 3, lean: 1 })], hit: 2 },
    guard: { hold: 1, fr: [f(80, { sh: [4.6, 0, 8.4], hR: [-1, 3.6, 7] }), f(90, { hip: -2, lean: 1, sh: [5.2, 0, 7.6], fR: [3, 0], fL: [-3.4, 0], hR: [-2, 3.6, 6], wa: 20 }), f(120, { hip: -2, lean: 1.6, sh: [5.4, 0, 6.4], fR: [3.4, 0], fL: [-3.8, 0], hd: [0, -1], hR: [-2, 3.6, 6], wa: 24, dust: 1 }), f(600, { hip: -2, lean: 1.4, sh: [5.4, 0, 6.8], fR: [3.4, 0], fL: [-3.8, 0], hd: [0, -1], hR: [-2, 3.6, 6], wa: 24 })], hit: 2 },
    archer: { fr: [f(120, { hip: -1, hL: [5, -1.6, 8], hR: [4, 1, 8], draw: .1 }), f(200, { hip: -2, kn: 1, fR: [-3, 0], fL: [3, 0], hL: [6.4, -1, 9], hR: [2, 1, 8.6], draw: .6, lean: -.6 }), f(420, { hip: -2, kn: 1, fR: [-3, 0], fL: [3, 0], hL: [6.8, -1, 9.6], hR: [-1, 1.4, 9.4], draw: 1, lean: -1, ch: 1 }), f(300, { hip: -2, kn: 1, fR: [-3, 0], fL: [3, 0], hL: [6.8, -1, 9.6], hR: [-1.4, 1.4, 9.4], draw: 1, lean: -1.4, ch: 2 }), f(90, { hip: -2, kn: 1, fR: [-3, 0], fL: [3, 0], hL: [7, -1, 9.6], hR: [-3, 2.6, 9.6], draw: 0, loose: 1, lean: -1 }), f(220, { hip: -1, fR: [-2, 0], fL: [2, 0], hL: [5, -1.6, 8], hR: [0, 3, 7], draw: 0 })], hit: 4 },
    scout: { fr: [f(120, { hip: -3, lean: 2, hR: [-3, 3.4, 5], fR: [2.6, 0], fL: [-3.4, 0] }), f(70, { root: 3, rz: 2, lean: 4, hip: -1, fR: [5, 2.6], fL: [-5, 1.4], hR: [-3, 3.6, 7], wa: 180, tr: 1 }), f(80, { root: 8, rz: 3, lean: 4, hip: -1, fR: [5, 2], fL: [-5.4, 3], hR: [-3, 3.6, 8], wa: 170, tr: 2 }), f(80, { root: 12, lean: 3, hip: -2, fR: [4.6, 0], fL: [-3, 1], hR: [6, 1, 8], wa: -4, sm: [150, -4], tr: 1 }), f(140, { root: 12, lean: 3, hip: -3, fR: [4, 0], fL: [-3.6, 0], hR: [5, -1, 5], wa: -30 }), f(120, { root: 9, hip: -1 })], hit: 3 },
    healer: { fr: [f(160, { hip: -1, lean: 1, hR: [4, 2.6, 8] }), f(240, { hip: -2, lean: 2, kn: 1, fR: [2.4, 0], fL: [-3, 0], hL: [5, -1, 5], hR: [-2.4, 4.6, 7], hd: [1, -1] }), f(300, { hip: -2, lean: 2.6, kn: 1, fR: [2.4, 0], fL: [-3, 0], hL: [6.4, -1, 4], hR: [-2.4, 4.6, 7], hd: [1, -1], ch: 1 }), f(300, { hip: -2, lean: 2.6, kn: 1, fR: [2.4, 0], fL: [-3, 0], hL: [6.4, 0, 4.6], hR: [-2.4, 4.6, 7], hd: [1, -1], ch: 2 }), f(300, { hip: -2, lean: 2.6, kn: 1, fR: [2.4, 0], fL: [-3, 0], hL: [6.4, -1, 4], hR: [-2.4, 4.6, 7], hd: [1, -1], ch: 1 }), f(180, { hip: -1, lean: 1 })], hit: 3 },
    mage: { fr: cast, hit: 3 },
    captain: { fr: [f(130, { hR: [2, 3.4, 9], wa: 70, hip: -1 }), f(130, { hR: [1, 3.2, 14], wa: 84, lean: -.6 }), f(180, { hR: [2, 3, 16], wa: 88, lean: -1, rz: 1, hL: [-1, -4, 8], shout: 1 }), f(220, { hR: [2, 3, 16], wa: 96, lean: -1, hL: [-1, -4, 8], shout: 1 }), f(180, { hR: [2, 3, 16.4], wa: 80, lean: -1, rz: 1, hL: [-1, -4, 8], shout: 1 }), f(260, { hR: [2, 3, 16], wa: 90, lean: -1, hL: [-1, -4, 8], shout: 1 }), f(150, { hR: [2, 3.4, 10], wa: 66 })], hit: 2 },
    swordsman: { fr: [f(120, { hR: [4, 1, 9.5], wa: 118, lean: -1, root: -1 }), f(110, { hR: [-2, 4, 8], wa: 20, lean: -1, root: -1, fR: [2, 1.4] }), f(90, { ...step, root: 4, lean: 3, hip: -1, hR: [7, 2, 9], wa: 0, sm: 'stab' }), f(110, { ...step, root: 4, lean: 2, hR: [0, 4, 13], wa: 130 }), f(80, { ...step, root: 5, lean: 3, hip: -1, hR: [6, 1, 7], wa: -14, sm: [130, -14] }), f(160, { root: 2, lean: 1 })], hit: 4 },
    /* dirty fighter: scoops up dirt, flings it in the face, then chops */
    outlaw: { fr: [f(130, { hip: -2, lean: 3, root: 1, hL: [5, -3, 1.6], hR: [-2, 4, 7], wa: 100, fR: [2.6, 0], fL: [-3, 0] }), f(90, { hip: -1, lean: -1, hL: [-1, -4.4, 7], hR: [-1, 4, 9], wa: 110 }), f(80, { root: 1, lean: 1, hL: [7, -1.6, 10], hR: [-2, 4, 11], wa: 130, fL: [3, 0], fR: [-2, 0], fling: 1 }), f(90, { root: 1, lean: 1, hL: [7, -1.4, 9.4], hR: [-3, 4, 14], wa: 156, fL: [3, 0], fR: [-2, 0], fling: 2 }), f(80, { ...step, root: 4, lean: 3, hip: -1, hR: [6, 2, 7], wa: -12, hL: [0, -4, 7], sm: [140, -12] }), f(130, { ...step, root: 4, lean: 3, hip: -1, hR: [4.5, 1, 3.6], wa: -50, hL: [0, -4, 6] }), f(130, { root: 2, lean: 1 })], hit: 4 },
    /* leaps and brings the cleaver down with his whole weight */
    outlaw_chief: { fr: [f(170, { hip: -3, lean: 2, root: -2, hR: [-2, 3, 7], wa: 165, haft: 3, fR: [2.4, 0], fL: [-3, 0], shout: 1 }), f(90, { rz: 4, root: 1, lean: -1, hR: [-2, 2, 15.5], wa: 140, haft: 3, fR: [2, 2.4], fL: [-3, 1], shout: 1 }), f(110, { rz: 8, root: 5, lean: -2.4, hR: [-2, 1.4, 17], wa: 156, haft: 3, fR: [3, 3], fL: [-2, 3.4], shout: 1 }), f(80, { rz: 0, root: 8, lean: 4, hip: -2, ...step, hR: [5.4, 1, 6], wa: -14, haft: 3, sm: [156, -14], big: 1, dust: 1 }), f(230, { root: 8, lean: 4.6, hip: -3, ...step, hR: [5, 1, 4.6], wa: -20, haft: 3, dust: 1 }), f(150, { root: 5, lean: 2, hip: -1, hR: [3, 2, 6], wa: 40, haft: 3 }), f(120, { root: 2, wa: 100 })], hit: 3 },
    /* a wide reaping sweep with the glaive, out to one side and back across */
    villain: { fr: [f(150, { hip: -1, lean: -1, hR: [-2, 4.4, 8], wa: 8, wy: 125, haft: 3.4, fR: [-2, 0], fL: [2, 0] }), f(140, { hip: -2, lean: -1.4, root: -1, hR: [-3, 4.6, 8.4], wa: 6, wy: 150, haft: 3.4, fR: [-3, 0], fL: [2.4, 0] }), f(80, { hip: -2, lean: 1, root: 1, hR: [4, 2, 7.4], wa: 0, wy: 10, haft: 3.4, sm: [6, 0], smy: [150, 10], big: 1, ...step }), f(90, { hip: -2, lean: 1, root: 2, hR: [2, -2, 7.4], wa: 2, wy: -75, haft: 3, sm: [0, 2], smy: [10, -75], big: 1, ...step }), f(120, { hip: -2, lean: 0, root: 2, hR: [0, -2.6, 8.4], wa: 12, wy: -110, haft: 3, ...step }), f(150, { root: 1, hR: [3, 2, 7.5], wa: 60, haft: 3 })], hit: 2 },
    /* shudders, throws itself forward, clutches and drags down */
    risen: { fr: [f(130, { nowpn: 1, hip: -2, lean: 3, hd: [2, -2], hR: [2, 4, 2.6], hL: [2, -4, 2.6] }), f(110, { nowpn: 1, hip: -1, lean: -2, hd: [-1, 1], hR: [-1, 5, 11], hL: [-1, -5, 11], root: -1 }), f(80, { nowpn: 1, rz: 1, root: 5, lean: 5, hip: -1, hd: [2, 0], hR: [8, 3, 10], hL: [8, -3, 10.6], fR: [2, 1], fL: [-5, 1.4], tr: 1 }), f(140, { nowpn: 1, root: 8, lean: 5, hip: -2, hd: [3, -1], hR: [7.6, 1, 8.6], hL: [7.6, -1, 9.4], fR: [3, 0], fL: [-5, 0] }), f(140, { nowpn: 1, root: 7, lean: 4, hip: -3, hd: [3, -2], hR: [5.4, 1, 4.6], hL: [5.4, -1, 5.4], fR: [3, 0], fL: [-4.4, 0] }), f(130, { nowpn: 1, root: 8, lean: 5, hip: -3, hd: [3.6, -2.6], hR: [6, 1, 3], hL: [6, -1, 3.4], fR: [3, 0], fL: [-4.4, 0] }), f(170, { nowpn: 1, root: 3, lean: 2, hip: -1 })], hit: 3 },
    machine: { fr: [f(200, { lean: -1, hR: [1, 5, 14], hL: [1, -5, 14] }), f(260, { lean: -2, rz: 1, hR: [0, 3, 21], hL: [0, -3, 21], ch: 1 }), f(80, { ...step, root: 2, lean: 3, hip: -1, hR: [8, 3, 6], hL: [8, -3, 6] }), f(260, { ...step, root: 2, lean: 4, hip: -2, hR: [8, 3, 2.5], hL: [8, -3, 2.5], dust: 1 }), f(200, { lean: 1 })], hit: 2 },
    cultist: { fr: cast.map(p => Object.assign({}, p, { wa: 80 })), hit: 3 }
  };
  A.special = SP[kind] || (st === 'spear' ? { hold: 1, fr: [f(90, { hR: [0, 3, 8], wa: 30 }), f(120, { hip: -2, lean: 1, hR: [1, 3, 7], wa: 22, sh: [5, 0, 7.4], hL: [4, -1, 7], fR: [3, 0], fL: [-3.4, 0] }), f(600, { hip: -2, lean: 1.4, hR: [1, 3, 7], wa: 20, sh: [5, 0, 7], hL: [4, -1, 7], fR: [3.4, 0], fL: [-3.6, 0] })], hit: 1 } : A.attack);
  if (st === 'bow' && kind !== 'archer') A.special = null;
  if (!A.special) A.special = peopleAnims('archer').special;
  A.rise = K.undead ? { fr: [A.die.fr[4], A.die.fr[3], A.die.fr[2], A.die.fr[1]].map(p => Object.assign({}, p, { d: 200, ouch: 0 })) } : undefined;
  if (!A.rise) delete A.rise;
  return A;
}
/* ---------- drawing one person ---------- */
const VIEW = { S: 0, F: 48, B: -48 };
function wide(rows, n) { for (; n > 0; n--) rows = rows.map(r => { const m = r.length >> 1; return r.slice(0, m) + r[m] + r.slice(m); }); return rows; }
function person(kind, race, gear, v, view, pose, flip, wound) {
  const al = gear.a, wl = gear.w;
  const K = KINDS[kind], R = RACES[race] || RACES.Roduro, B = Buf(72, 62, 36, 46), H = VIEW[view] * Math.PI / 180, ca = Math.cos(H), sa = Math.sin(H); let p = pose;
  if (p.lie) return lying(kind, race, gear, v, view, p, flip);
  if (kind === 'mage' && p.wa >= 86 && p.wa <= 92 && !p.kn && !p.ch) p = { ...p, wa: 64, hR: [p.hR[0] + 1, p.hR[1] - 1.4, p.hR[2] - 1.6] };   /* a mage carries his staff aslant */
  if (!K.machine && !p.sm && !p.over && !p.kn && !p.nowpn) {   /* keep weapons clear of the face */
    const pole = K.style === 'staff' || K.style === 'spear' || K.style === 'glaive';
    if (view === 'F' && p.wa > 30 && p.wa < 125 && K.style !== 'great' && K.style !== 'bow') p = { ...p, hR: [Math.min(p.hR[0], 2), p.hR[1] + (pole ? 2.6 : 2), p.hR[2]], wy: p.wa < 80 ? 112 : 0 };
    if (view === 'B' && K.style === 'bow' && !p.draw && !p.loose) p = { ...p, hL: [1, -7, p.hL[2]] };
  }
  const pr = (f, s, z) => [(f + p.root) * ca - s * sa, ((f + p.root) * sa + s * ca) * .45 - z - p.rz, (f * sa + s * ca)];
  const parts = [], add = (d, fn, o) => { const Q = Part(B); fn(Q); parts.push([d, Q, o || {}]); };
  const mc = K.machine, big = (K.big ? 1 : 0), hipZ = (mc ? 6 : 5) + (mc ? 0 : R.leg) + p.hip, wd = mc ? 0 : R.wide * (K.thin ? 0 : 1) + big + (K.robe ? 0 : 0);
  const map = {}; [...K.t].forEach((c, i) => map[i + 1] = c); if (K.kit && al) { map[2] = 'a'; if (al === 3 && !K.robe) map[1] = 'a'; } map[6] = 'a'; map[7] = 'c';
  let hat = K.hat[al] || ''; if (kind === 'outlaw') hat = ['scarf', 'hood', 'cap'][v % 3];
  const legM = K.undead ? 'bone' : mc ? 'plate' : K.dark ? 'armor' : al === 3 && !K.robe && !K.thin ? 'armor' : 'under', bootM = K.undead ? 'bone' : mc ? 'plate' : 'leather';
  /* legs */
  const leg = (sd, ft) => { const a = pr(0, sd * (1.3 + (wd > 1 ? .5 : 0) + (mc ? 1.6 : 0)), hipZ), b = pr(ft[0], sd * (1.4 + (wd > 1 ? .6 : 0) + (mc ? 1.8 : 0)), ft[1]);
    const L = (mc ? 7 : 6.2) + R.leg * .8, dz = hipZ - ft[1], dist = Math.hypot(ft[0], dz), bend = Math.sqrt(Math.max(0, L * L - dist * dist)) / 2;
    let k = pr(ft[0] / 2 + bend * .9, sd * 1.4, (hipZ + ft[1]) / 2 + (ft[0] > 0 ? .3 : 0)); if (p.kn && ft[0] < 0) k = pr(-.6, sd * 1.4, .4);
    add(K.robe || K.cloak && view === 'B' ? -1 : (a[2] + b[2]) / 2 - 1, Q => { if (!K.robe) { line(Q, a[0] - .5, a[1], k[0] - .5, k[1], legM, mc ? 3 : 2); line(Q, k[0] - .5, k[1], b[0] - .5, b[1] - 1, legM, mc ? 3 : 2); }
      const bx = Math.round(b[0]), by = Math.round(b[1]), n = view === 'B' ? 2 : 3; for (let i = 0; i < n + (mc ? 1 : 0); i++) { put(Q, bx - 1 + i, by - 1, bootM, K.undead ? 2 : 1); if (i < 2 + (mc ? 1 : 0)) put(Q, bx - 1 + i, by - 2, bootM); } }, { dim: view === 'S' && sd < 0, sep: 1 }); };
  leg(1, p.fR); leg(-1, p.fL);
  /* torso */
  const hp = pr(0, 0, hipZ), hx = Math.round(hp[0]), hy = Math.round(hp[1]), shear = Math.round(p.lean * (view === 'S' ? 1 : .7)); let rows = mc ? MACH[view] : wide((K.kit && al ? [0, TORSO1, TORSO2, K.robe ? TORSO2 : TORSO3][al] : TORSO)[view], wd); if (K.undead) rows = BONES[view];
  if (gear.m && !mc) rows = rows.map((r, j) => j === rows.length - 1 || view === 'S' && j === rows.length - 2 ? r.replace(/[4d]/g, 't') : r);
  const th = rows.length, tw = rows[1].length, bd = p.breathe ? 1 : 0;
  add(0, Q => { stamp(Q, rows, hx - (tw >> 1), hy - th + 2, shear, map); if (K.robe) { const rb = wide(ROBE[view], wd); const sw = Math.round((p.fR[0] - p.fL[0]) / 4); rb.slice(Math.max(0, 0 - p.hip - R.leg - 0)).forEach((r, j, arr) => { if (gear.m && j === arr.length - 1) r = r.replace(/4/g, 't'); const wv = Math.round(-sw * .5 * j / arr.length); stamp(Q, [r], hx - (r.length >> 1) + (view === 'S' ? 0 : 0) + wv, hy + 1 + j - 0, 0, map); }); }
    if (K.undead || mc) return; if (view !== 'B' && kind === 'captain') { put(Q, hx + (view === 'S' ? 1 : 0) + Math.round(shear * .6), hy - 3, 'gold', 3); } }, { sep: 1 });
  const lx = z => shear * clamp((z - hipZ) / 6, 0, 1.2), sh = (sd, f) => { const q = pr(f || 0, sd * (2.6 + wd * .5 + big * .7 + (mc ? 2.4 : 0)), hipZ + (mc ? 6.4 : 4.6) - bd * .6); q[0] += lx(hipZ + 5); return q; };
  /* hands: given for a hip at 5; follow lean and hip */
  const hz = hipZ - 5, hand = h => { const q = pr(h[0], h[1] + Math.sign(h[1]) * wd * .3, h[2] + hz); q[0] += shear * .5; return q; };
  let hR = hand(p.hR), wdir = (a, y) => { const r = a * Math.PI / 180, f = Math.cos(r), z = Math.sin(r); const yw = (y === undefined ? p.wy : y) * Math.PI / 180, ff = f * Math.cos(yw), ss = f * Math.sin(yw); return [ff * ca - ss * sa, (ff * sa + ss * ca) * .45 - z, ff * sa + ss * ca]; };
  let d = wdir(p.wa), hL = p.haft ? [hR[0] + d[0] * p.haft, hR[1] + d[1] * p.haft, hR[2] + d[2] * p.haft - .5] : hand(p.hL);
  if (K.shield && p.sh && !p.nowpn) hL = hand([p.sh[0] - 1, p.sh[1], p.sh[2]]);
  const armM = K.undead ? 'bone' : mc ? 'plate' : K.bareArms && !K.kit ? 'skin' : { c: 'cloth', d: 'drab', p: 'pale', l: 'leather', u: 'under', a: 'armor' }[K.t[0]] || 'cloth';
  const arm = (sd, hd) => { const a = sh(sd), L = mc ? 9 : 7, dx = hd[0] - a[0], dy = hd[1] - a[1], D = Math.hypot(dx, dy), bend = Math.sqrt(Math.max(0, L * L - D * D)) / 2, nx = D ? -dy / D : 0, ny = D ? dx / D : 1, sg = ny >= 0 ? 1 : -1; const e = [a[0] + dx / 2 + nx * sg * bend * .8, a[1] + dy / 2 + ny * sg * bend * .8];
    if (D > L + 1) { hd[0] = a[0] + dx * (L + 1) / D; hd[1] = a[1] + dy * (L + 1) / D; }
    add(Math.max(a[2], hd[2]) * .8 + (sd > 0 ? .3 : -.3) * (view === 'S' ? 2 : 1) + (view === 'B' && hd[2] < 1 ? -2 : 0), Q => { const th = mc ? 3 : 2; line(Q, a[0] - .5, a[1], e[0] - .5, e[1], al === 3 && !K.robe && !K.thin ? 'armor' : armM, th); line(Q, e[0] - .5, e[1], hd[0] - .5, hd[1], mc || K.kit && K.thin && al ? 'armor' : armM, th);
      const X = Math.round(hd[0] - .5), Y = Math.round(hd[1]); if (mc) { for (let i = -2; i < 3; i++) for (let j = -2; j < 3; j++) if (Math.abs(i) + Math.abs(j) < 4) put(Q, X + 1 + i, Y + j, 'plate'); put(Q, X + 1, Y, 'glow', 3); }
      else { put(Q, X, Y, K.undead ? 'bone' : 'skin', 2); put(Q, X + 1, Y, K.undead ? 'bone' : 'skin', 2); put(Q, X, Y - 1, K.undead ? 'bone' : 'skin', 3); }
      const pl = K.kit ? al : K.mantle || kind === 'villain' ? 2 : 0; if (pl) { const X2 = Math.round(a[0] - .5), Y2 = Math.round(a[1]), out = view === 'S' ? 0 : view === 'F' ? -sd : sd, M = K.mantle ? 'drab' : 'armor';   /* shoulders grow with the armour */
        const P0 = K.thin ? [[[0, 0], [1, 0], [0, -1], [1, -1]], [[0, 0], [1, 0], [0, -1], [1, -1]], [[0, 0], [1, 0], [0, -1], [1, -1], [out < 0 ? -1 : 2, 0], [out < 0 ? -1 : 2, -1]]] : K.robe ? [[[0, 0], [1, 0]], [[0, 0], [1, 0], [0, -1], [1, -1]], [[0, 0], [1, 0], [0, -1], [1, -1], [out < 0 ? -1 : 2, 0]]] : [[[0, 0], [1, 0], [0, -1], [1, -1]], [[-1, 0], [0, 0], [1, 0], [2, 0], [0, -1], [1, -1]], [[-1, 0], [0, 0], [1, 0], [2, 0], [-1, -1], [0, -1], [1, -1], [2, -1], [0, -2], [1, -2]]];
        for (const [i, j] of P0[pl - 1]) put(Q, X2 + i + (pl === 3 && !K.thin && !K.robe ? out : 0), Y2 + j, M, pl === 3 && j < 0 ? 3 : undefined); } }, { sep: 1, dim: view === 'S' && sd < 0 }); };
  arm(1, hR); arm(-1, hL);
  /* weapon */
  if (!p.nowpn && !mc) weapon(K, kind, wl, v, view, p, { add, hR, hL, d, wdir, pr, hand, B, flip });
  /* shield */
  const oneHand = K.style === 'sword' || K.style === 'hack' || K.style === 'spear' || K.style === 'knife', slung = gear.k === 'shield' && !K.shield && !K.buck && !oneHand && !mc;
  if ((K.shield || K.buck || gear.k === 'shield' && oneHand) && !p.nowpn) { const sl = K.kit ? al : 0, q = hand(p.sh), S = view === 'B' ? (K.shield ? SHB : BKB) : (K.shield ? SHIELD : BUCK)[sl][view], m5 = null;
    add(view === 'B' ? -3 : 6, Q => stamp(Q, S, Math.round(q[0]) - (S[1].length >> 1), Math.round(q[1]) - (S.length >> 1), 0, m5), { sep: 1 }); }
  /* head */
  const hpz = hipZ + th - 2 - (mc ? 0 : 0), hq = pr(p.hd[0], 0, hpz + p.hd[1] - (p.breathe ? .4 : 0)), kx = Math.round(hq[0] + lx(hpz + 1)) - 3 + (view === 'S' ? 1 : 0), ky = Math.round(hq[1]) - 5;
  add(1.2 + (mc ? 0 : 0), Q => { if (mc) { stamp(Q, MHEAD[view], kx, ky + 1); return; }
    const bald = R.bald && !K.undead; let hd = (bald ? HEAD_H : HEAD)[view];
    if (!K.undead && kind !== 'cultist' && kind !== 'villain') { if (race === 'Roduro' && v % 2 === 1 && view !== 'B') hd = hd.slice(0, 4).concat(view === 'S' ? ['hhshhh', '..hhh.'] : ['hhhshh', '.hhhh.']); if (race === 'Qotiro' && v % 3 === 1 && view !== 'B') hd = hd.slice(0, 5).concat(view === 'S' ? ['..hhh.'] : ['.hhhh.']); }
    stamp(Q, hd, kx, ky);
    if (bald) (view === 'S' ? [[-1, 1], [-1, 2], [-2, 2], [-1, 3], [-2, 1], [0, 2]] : [[-1, 1], [-1, 2], [-2, 1], [6, 1], [6, 2], [7, 1], [-1, 3]]).forEach(([x, y]) => put(Q, kx + x, ky + y, 'hair'));
    if (race === 'Tadoro' && !K.undead && hat !== 'hood' && hat !== 'caphood' && kind !== 'cultist' && kind !== 'villain') (view === 'S' ? [[0, 5], [1, 5], [0, 6], [1, 6], [0, 7]] : view === 'F' ? [[0, 5], [0, 6], [5, 5]] : [[1, 5], [2, 5], [3, 5], [1, 6], [2, 6], [3, 6], [2, 7], [1, 7]]).forEach(([x, y]) => put(Q, kx + x, ky + y, 'hair'));
    if (race === 'Qotiro' && !hat && v % 2 === 0) [[2, -1], [1, -1]].forEach(([x, y]) => put(Q, kx + x, ky + y, 'hair'));
    if (hat) stamp(Q, HAT[hat][view], kx, ky);
    if (K.kit && (al === 3 && (hat === 'hood' || hat === 'caphood') || al === 2 && hat === 'hood')) stamp(Q, HAT.brow[view], kx, ky);
    if (K.kit && al === 3 && hat === 'helm' && !K.plume) (view === 'S' ? [[0, 0], [1, -1], [2, -1], [3, -1], [1, -2], [2, -2], [-1, 1], [0, -1]] : [[2, -1], [3, -1], [2, -2], [3, -2]]).forEach(([x, y]) => put(Q, kx + x, ky + y, 'cloth'));   /* crest */
    if (gear.m && !K.undead) stamp(Q, HAT.mark[view], kx, ky);
    if (wound && !K.undead) stamp(Q, HAT.bandage[view], kx, ky - (hat ? 0 : 1));
    if (p.shout && view !== 'B') put(Q, kx + 4, ky + 5, 'mouth', 1);
    if ((hat === 'hood' || hat === 'caphood') && !K.quiver && !p.tr) { put(Q, kx - 1, ky + 1, 'cloth'); put(Q, kx - 1, ky + 2, 'cloth', 1); }
    if (K.peak) { put(Q, kx + 1, ky - 1, 'cloth'); put(Q, kx + 2, ky - 1, 'cloth'); put(Q, kx + 1, ky - 2, 'cloth'); }
    if (K.horns) { [[0, -1], [0, -2], [5, -1], [5, -2]].forEach(([x, y]) => put(Q, kx + x, ky + y, 'gold')); }
    if (K.crest) [[0, -1], [2, -1], [4, -1], [2, -2], [0, -2], [4, -2]].forEach(([x, y]) => put(Q, kx + x, ky + y, 'bone'));
    if (K.plume) { const sw = p.breathe ? 1 : 0, back2 = Math.round(p.root > 2 || p.lean > 1.5 ? 1 : 0); (view === 'F' ? [[2, -1], [3, -1], [1, -2], [2, -2], [3, -2], [1, -3], [2, -3], [3, -3], [0, -3], [0, -4], [1, -4], [2, -4], [-1, -3], [-1, -2 + sw], [-2, -2 + sw], [-1, -1], [-2, -1]] : [[2, -1], [3, -1], [1, -2], [2, -2], [3, -2], [0, -3], [1, -3], [2, -3], [3, -3], [0, -4], [1, -4], [2, -4], [-1, -3 + sw], [-1, -4 + sw], [-1, -2], [-2, -3 + sw], [-2, -2 + sw], [-3, -2 + sw], [-2, -1], [-3, -1], [-3, 0]]).forEach(([x, y]) => put(Q, kx + x - (y < -1 ? back2 : 0), ky + y, 'plume')); }
    if (K.collar) (view === 'B' ? [[-1, 5], [0, 5], [1, 5], [2, 5], [3, 5], [4, 5], [5, 5], [6, 5], [-1, 4], [6, 4], [-1, 3], [6, 3], [0, 4], [5, 4], [1, 4], [4, 4]] : view === 'S' ? [[-1, 5], [0, 5], [1, 5], [-1, 4], [0, 4], [-2, 4], [-2, 3], [-1, 3]] : [[-1, 5], [0, 5], [5, 5], [6, 5], [-1, 4], [6, 4], [-2, 3], [7, 3], [-1, 3], [6, 3]]).forEach(([x, y]) => put(Q, kx + x, ky + y, 'cloth')); }, { sep: 1 });
  if (p.ouch && !mc && view !== 'B') { /* eyes shut */ }
  /* extras worn on the back */
  if (K.cloak) add(view === 'B' ? .9 : -2, Q => { const n = Math.max(4, hipZ + th - 3), sw = clamp(p.root * .3 + Math.abs(p.fR[0] - p.fL[0]) * .18, 0, 3), M = K.cloak === 'r' ? 'plume' : 'cloth', top = pr(0, 0, hipZ + th - 3); for (let j = 0; j < n; j++) { const k = j / n, w = view === 'S' ? 2 + k * 2.6 : tw + 1 + k * 2, x0 = view === 'S' ? top[0] + lx(hipZ + 5) * (1 - k) - (tw >> 1) - 1 - k * (1.6 + sw) : top[0] + lx(hipZ + 5) * (1 - k) - w / 2 - (view === 'F' ? .4 + k * sw * .4 : -.2); for (let i = 0; i < w; i++) put(Q, Math.round(x0) + i, top[1] + j, gear.m && j >= n - 1 ? 'trim' : kind === 'captain' && j >= n - 1 && al >= 2 ? 'gold' : M, i === Math.round(w * .55) && k > .35 ? 1 : undefined); } }, { sep: 1 });
  if (K.mantle) add(.8, Q => { const q = pr(0, 0, hipZ + th - 3); for (let i = -4; i <= 4; i++) for (let j = 0; j < 3; j++) if (Math.abs(i) < 5 - (j === 0 ? 1 : 0) && !(j === 2 && (i + 9) % 2)) put(Q, q[0] + lx(hipZ + 5) + i, q[1] + j, 'drab', j === 0 ? 3 : (i + j) % 3 === 0 ? 1 : 2); }, { sep: 1 });
  if (K.quiver) { const q = pr(-2.6, 1.6, hipZ + 4); add(view === 'B' ? 2 : -1.5, Q => { q[0] += lx(hipZ + 4); line(Q, q[0], q[1] - 1, q[0] + 1, q[1] + 3, 'leather', 2); put(Q, q[0] - 1, q[1] - 3, 'pale', 3); put(Q, q[0] + 1, q[1] - 3, 'pale', 2); put(Q, q[0], q[1] - 2, 'wood', 2); }, { sep: 1 }); }
  if (slung) { const q = pr(-2.4, 0, hipZ + 3); add(view === 'B' ? 2.4 : -2.2, Q => stamp(Q, BUCK[al][view === 'S' ? 'S' : 'F'], Math.round(q[0] + lx(hipZ + 3)) - 2 - (view === 'F' ? 2 : 0), Math.round(q[1]) - 3), { sep: 1 }); }
  if (gear.k === 'horn' || gear.k === 'lantern') { const q = pr(0, view === 'B' ? 2.8 : 2.4, hipZ); add(view === 'S' ? 1 : .7, Q => { const X = Math.round(q[0]) - 2, Y = Math.round(q[1]); if (gear.k === 'horn') { put(Q, X, Y, 'bone', 3); put(Q, X + 1, Y + 1, 'bone', 2); put(Q, X + 2, Y + 1, 'bone', 2); put(Q, X + 3, Y, 'gold', 3); } else { put(Q, X, Y - 1, 'gold', 2); put(Q, X + 1, Y - 1, 'gold', 2); put(Q, X, Y, 'glow', 3); put(Q, X + 1, Y, 'glow', 3); put(Q, X, Y + 1, 'glow', 2); put(Q, X + 1, Y + 1, 'gold', 1); } }, { sep: 1 }); }
  if (K.satchel || gear.k === 'medkit') { const q = pr(.4, view === 'B' ? 2.4 : 2, hipZ); add(view === 'S' ? 1 : view === 'F' ? .6 : .5, Q => { stamp(Q, ['lll', 'lgl', 'lll'], Math.round(q[0]) - 2, Math.round(q[1]) - 1); }, { sep: 1 }); }
  if (K.tail) { const q = pr(-2, 0, hipZ + 4.6); const L = p.lean > 2 || p.root > 1 ? 4 : 3; add(view === 'F' ? -2 : 1, Q => { const m = p.lean > 2 ? .3 : 1; for (let i = 0; i < L; i++) { put(Q, q[0] + lx(hipZ + 4) - i * (view === 'S' ? 1 : .6), q[1] + i * m, 'cloth'); put(Q, q[0] + lx(hipZ + 4) - i * (view === 'S' ? 1 : .6), q[1] + 1 + i * m, 'cloth', 1); } }, { sep: 1 }); }
  if (p.tr) add(-5, Q => { const q = pr(-4, 0, 7); for (let k = 0; k < 3; k++) for (let i = 0; i < 4 + p.tr * 2; i++) put(Q, q[0] - i - k, q[1] + k * 3 - 2 - (view === 'F' ? i * .5 : view === 'B' ? -i * .5 : 0), 'smear', i > 3 ? 1 : 2); }, { fx: 1 });
  if (p.fling) add(-5, Q => { const n = p.fling === 1 ? 5 : 9; for (let i = 0; i < n; i++) { const r = p.fling === 1 ? 2 + i % 3 : 5 + (i * 5) % 7, a = (i * 7 % 9 - 4) * .13; const q = [hL[0] + r * ca * Math.cos(a) , hL[1] + r * sa * .45 + r * Math.sin(a) + (p.fling - 1) * 1.5]; put(Q, q[0], q[1], 'pale', i % 2 ? 1 : 2); if (i % 2 === 0) put(Q, q[0] + 1, q[1], 'leather', 3); } }, { fx: 1 });
  if (p.ch && (kind === 'mage' || kind === 'cultist')) add(9, Q => { const q = p.ch === 3 ? hL : [(hL[0] + hR[0]) / 2, Math.min(hL[1], hR[1]) - 3], r = p.ch === 3 ? 2 : p.ch; for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (r === 1 ? i < 1 && j < 1 : Math.abs(i) + Math.abs(j) <= r) put(Q, q[0] + i, q[1] + j, 'glow', Math.abs(i) + Math.abs(j) < r ? 3 : 2); }, {});
  { const fl = v => flip ? -v - 2 : v, wS = mc ? 5 : big ? 4 : 3, pt = (f, sd, r) => { const q = pr(f, sd, 0); shade(B, fl(q[0]), q[1] + p.rz, r); }; const over = (p.lean * .5 + p.hd[0] * .5) * (hipZ < 5 ? 1.4 : .6); for (let k = 0; k <= 4; k++) { pt(p.fR[0] * k / 4, 1.4 * k / 4, wS + 1 - k * .3); pt(p.fL[0] * k / 4, -1.4 * k / 4, wS + 1 - k * .3); pt(over * k / 4, 0, wS + 1.6); } }
  parts.sort((a, b) => a[0] - b[0]);
  const fxp = parts.filter(q => q[2].fx); for (const [, Q, o] of parts) if (!o.fx) { o.flip = flip; commit(B, Q, o); }
  outline(B);
  for (const [, Q] of fxp) for (const [x, y, m, t] of Q.m.values()) { const X = (flip ? -x : x) + B.ox, Y = y + B.oy; if (X < 0 || Y < 0 || X >= B.w || Y >= B.h) continue; const i = Y * B.w + X; if (!B.d[i] || B.d[i] === LINE) B.d[i] = m * 4 + t + 1; }
  return B;
}
const BONES = { S: ['.bbb.', 'bBbBb', 'bbbb.', 'bBbBb', '.bb..', 'ddddd', 'd.dd.'], F: ['.bbbb.', 'bBbbBb', 'bbbbbb', 'bBbbBb', '..bb..', 'dddddd', 'dd.d.d'], B: ['.bbbb.', 'bBbbBb', 'bbbbbb', 'bBbbBb', '..bb..', 'dddddd', 'd.dd.d'] };
const MACH = { S: ['..kkkkk..', '.kkkkkkk.', 'kkkkkkkkk', 'kkKoooKkk', 'kkKoKoKkk', 'kkKoooKkk', '.kkkkkkk.', '..aaaaa..', '..kkkkk..'], F: ['..kkkkkkk..', '.kkkkkkkkk.', 'kkkkkkkkkkk', 'kkkKoooKkkk', 'kkkKoKoKkkk', 'kkkKoooKkkk', '.kkkkkkkkk.', '..aaaaaaa..', '..kkkkkkk..'], B: ['..kkkkkkk..', '.kkkkkkkkk.', 'kkkkkkkkkkk', 'kkkKkkkKkkk', 'kkkKkkkKkkk', 'kkkkKkKkkkk', '.kkkkkkkkk.', '..aaaaaaa..', '..kkkkkkk..'] };
const MHEAD = { S: ['.aaaa.', 'kkkkkk', 'kkkKoo', 'kkkkkk'], F: ['.aaaa.', 'kkkkkk', 'kkoKok', 'kkkkkk'], B: ['.aaaa.', 'kkkkkk', 'kkkkkk', 'kkkkkk'] };
function weapon(K, kind, wl, v, view, p, C) {
  const { add, hR, hL, d, wdir, B, flip } = C, st = K.style, at = (o, k, D) => [o[0] + (D || d)[0] * k, o[1] + (D || d)[1] * k], dep = hR[2] + d[2] * 5;
  const near = view === 'B' ? (dep > .5 ? 2.2 : -2) : p.sm || p.over || p.hR[0] > 4.6 ? 8 : Math.max(2.2, dep * .5), n = [-d[1], d[0]], nl = Math.hypot(n[0], n[1]) || 1; n[0] /= nl; n[1] /= nl;
  const smear = (L) => { if (!p.sm) return; add(20, Q => { if (p.sm === 'stab') { const e = at(hR, L); for (let i = 1; i < 7; i++) { put(Q, e[0] - d[0] * i, e[1] - d[1] * i - 2, 'smear', i > 4 ? 1 : 2); if (i > 2) put(Q, e[0] - d[0] * i, e[1] - d[1] * i + 2, 'smear', 1); } return; }
      const [a0, a1] = p.sm, N = 26; for (let i = 0; i <= N; i++) { const k = i / N, D = wdir(a0 + (a1 - a0) * k, p.smy ? p.smy[0] + (p.smy[1] - p.smy[0]) * k : undefined), wdt = Math.round(k * (p.big ? 4 : 3)); for (let j = 0; j < wdt; j++) { const e = at(hR, L - j, D); put(Q, e[0], e[1], 'smear', k > .75 ? 3 : k > .45 ? 2 : 1); } } }, { fx: 1 }); };
  if (st === 'bow') {
    if (p.wa === undefined) return; const g = hL, up = view === 'S' ? 0 : .0, dr = clamp(p.draw, 0, 1), fw = view === 'S' ? 1 : .7;
    const raised = p.draw > 0 || p.loose || p.hL[2] > 8, tilt = raised ? 0 : .5;
    const R = [5, 6, 7, 8][wl], cv = wl >= 2;
    add(view === 'B' ? -2.4 : 5, Q => { let pv = null; for (let i = -R; i <= R; i++) { const k = i / R, ak = Math.abs(k), bx = g[0] + fw * (1.6 - k * k * (3 + dr * 1.6) + (cv && ak > .8 ? 1.8 : 0)) + tilt * i * .5, by = g[1] + i + (view === 'F' ? -k * k * .6 : 0); if (pv) line(Q, pv[0], pv[1], bx, by, wl === 3 && ak > .3 ? 'bone' : 'wood', 1, Math.abs(i) < 2 ? 1 : wl ? 3 : 2); if (cv && Math.abs(i) >= R - 1) put(Q, bx, by, 'metal', 3); pv = [bx, by]; }
      if (wl === 3) { put(Q, g[0] + fw * 1.6, g[1] - 2, 'gold', 3); put(Q, g[0] + fw * 1.6, g[1] + 2, 'gold', 3); }
      const tip = s => [g[0] + fw * (1.6 - 3 - dr * 1.6) + tilt * s * 3, g[1] + s * R]; const a = tip(-1), b = tip(1); if (dr > .05) { line(Q, a[0], a[1] + 1, hR[0], hR[1], 'pale', 1, 1); line(Q, b[0], b[1] - 1, hR[0], hR[1], 'pale', 1, 1); line(Q, hR[0], hR[1], g[0] + fw * 4, g[1], 'pale', 1, 3); put(Q, g[0] + fw * 5, g[1], 'metal', 3); } else line(Q, a[0], a[1] + 1, b[0], b[1] - 1, 'pale', 1, 1); }, { sep: 0 });
    return;
  }
  let L = 8;
  const tipAt = k => { const e = at(hR, k); B.tip = [Math.round(flip ? -e[0] : e[0]), Math.round(e[1])]; };
  if (st === 'sword' || st === 'shield' || st === 'claw' || (st === 'hack' && v % 3 === 1)) { L = st === 'claw' ? 7 : 7 + wl + (K.long ? 1 : 0); tipAt(L); add(near, Q => { const a = at(hR, 2), e = at(hR, L), e2 = at(hR, L - (wl === 3 ? 1 : 2)), sp = Math.abs(Math.round(e2[1]) - Math.round(a[1])) >= Math.abs(Math.round(e2[0]) - Math.round(a[0])), dx = sp ? 1 : 0, dy = sp ? 0 : 1;
      if (wl >= 1) line(Q, a[0] + dx, a[1] + dy, e2[0] + dx, e2[1] + dy, 'metal', 1, wl === 3 ? 2 : 1); line(Q, a[0], a[1], e[0], e[1], 'metal', 1, st === 'claw' || wl === 0 ? 2 : 3); const g = at(hR, 1.4), gw = wl >= 2 ? 2 : 1; for (let k = -gw; k <= gw; k++) put(Q, g[0] + n[0] * k * 1.1, g[1] + n[1] * k * 1.1, wl === 0 ? 'wood' : 'gold', wl === 3 ? 3 : 2); }, {}); }
  else if (st === 'hack') { const club = v % 3 === 2; L = 8; add(near, Q => { const a = at(hR, -2), e = at(hR, L); line(Q, a[0], a[1], e[0], e[1], 'wood', 1, 2); if (club) { const c = at(hR, L - 3); line(Q, c[0] + n[0], c[1] + n[1], e[0] + n[0], e[1] + n[1], 'wood', 1, 1); line(Q, c[0] - n[0], c[1] - n[1], e[0] - n[0], e[1] - n[1], 'wood', 1, 3); put(Q, e[0], e[1], 'metal', 3); } else for (let i = 0; i < 4; i++) for (let j = 1; j < 4; j++) { if (j === 1 && (i === 0 || i === 3)) continue; const c = at(hR, L - 3.4 + i); put(Q, c[0] - n[0] * j, c[1] - n[1] * j, 'metal', j === 3 ? 3 : 2); } }, {}); }
  else if (st === 'great') { const wp = K.wpn[wl], bs = [2, 2.4, 3, 3.8][wl]; L = [10, 10, 11, 12][wl]; tipAt(L); const o = p.haft < 0 ? 0 : 0; add(near + 1, Q => { const a = at(hR, -3 + o), e = at(hR, L); line(Q, a[0], a[1], e[0], e[1], 'wood', 1, 2); const sg = d[0] >= -.2 ? 1 : 1;
      if (wp === 'maul') { for (let i = -2; i < 3; i++) for (let j = -2.5; j < 3; j++) { const c = at(hR, L - 1 + i); put(Q, c[0] + n[0] * j, c[1] + n[1] * j, Math.abs(j) > 1.6 ? 'metal' : 'wood'); } }
      else if (wp === 'axe') { const side = (d2, w2, l2) => { for (let i = -w2; i <= w2; i += .5) for (let j = 1; j <= l2; j += .5) { if (Math.abs(i) > .8 + j * (w2 - .8) / (l2 - .6)) continue; const c = at(hR, L - 2 + i); put(Q, c[0] - n[0] * j * d2, c[1] - n[1] * j * d2, 'metal', j > l2 - 1.1 ? 3 : wl === 3 ? 2 : j < 2 ? 1 : 2); } }; side(1, bs, 3 + wl * .5); if (wl === 3) side(-1, 2.6, 3.4); else if (wl === 2) side(-1, 1.2, 2); const g = at(hR, L - 5); put(Q, g[0], g[1], 'gold', 3); }
      else for (let i = 0; i < 8; i += .5) for (let j = 0; j < 4 - (i > 6.5 ? 2 : 0); j += .5) { const c = at(hR, 4 + i); put(Q, c[0] - n[0] * j, c[1] - n[1] * j, 'metal', j > 2.6 ? 3 : i < 1 ? 1 : 2); } }, { sep: 1 }); L += 2; }
  else if (st === 'spear' || st === 'glaive') { L = st === 'spear' ? 9 + wl : 11; tipAt(L + 2); add(near, Q => { const a = at(hR, -6), e = at(hR, L); if (a[1] > 0 && p.wa > 50) { const k = a[1] - 0; a[1] -= k; } line(Q, a[0], a[1], e[0], e[1], 'wood', 1, 2); if (st === 'spear') { const b = at(hR, L - 1 - (wl > 1 ? 1 : 0)), c = at(hR, L + 2); line(Q, b[0], b[1], c[0], c[1], 'metal', 1, 3); put(Q, b[0] + n[0], b[1] + n[1], 'metal', 2); put(Q, b[0] - n[0], b[1] - n[1], 'metal', 2); const f = at(hR, L - 3); put(Q, f[0] + n[0], f[1] + n[1], 'cloth', 2); put(Q, f[0] + n[0] * 2, f[1] + n[1] * 2 + 1, 'cloth', 1); } else for (let i = 0; i < 6; i += .5) for (let j = 0; j < 2.6 - (i > 4 ? 1.4 : 0); j += .5) { const c = at(hR, L - 3 + i); put(Q, c[0] - n[0] * j, c[1] - n[1] * j, 'metal', j > 1.4 ? 3 : 2); } }, {}); L += 3; }
  else if (st === 'knife') { const cv = K.wpnKnife; L = cv ? 6 : 5 + wl; tipAt(L); add(near, Q => { const a = at(hR, 1.4), e = at(hR, L); line(Q, a[0], a[1], e[0], e[1], 'metal', 1, 3); if (cv) { const f = at(hR, L); put(Q, f[0] - n[0], f[1] - n[1], 'metal', 3); put(Q, f[0] - n[0] * 2, f[1] - n[1] * 2, 'metal', 3); } else if (wl) { const b = at(hR, 2), f = at(hR, L - 2); put(Q, b[0], b[1] + 1, 'metal', 1); put(Q, (b[0] + f[0]) / 2, (b[1] + f[1]) / 2 + 1, 'metal', 1); } }, {}); }
  else if (st === 'staff') { L = 8 + wl * .7; tipAt(L + 1.4); add(near, Q => { const a = at(hR, -7), e = at(hR, L); if (a[1] > 1) { const k = (a[1] - 0) / (a[1] - hR[1]); a[0] += (hR[0] - a[0]) * k; a[1] = 0; } line(Q, a[0], a[1], e[0], e[1], 'wood', 1, 2); const c = at(hR, L + 1.4).map(Math.round);
      if (wl >= 1) { const h = at(hR, L - 2); put(Q, h[0] + 1, h[1], 'cloth', 3); put(Q, h[0] + 1, h[1] + 1, 'cloth', 2); if (wl >= 2) { put(Q, h[0] + 2, h[1] + 1, 'gold', 3); put(Q, h[0] - 1, h[1], 'gold', 2); put(Q, h[0] - 1, h[1] + 1, 'gold', 3); } if (wl === 3) { put(Q, h[0] - 1, h[1] + 2, 'glow', 3); put(Q, h[0] + 2, h[1] + 2, 'glow', 3); } }
      if (K.staff === 'ring') [[-1, -2], [0, -2], [1, -2], [-2, -1], [2, -1], [-2, 0], [2, 0], [-1, 1], [1, 1], [0, 1]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, 'gold', y < 0 ? 3 : 2)), put(Q, c[0], c[1], wl === 3 ? 'glow' : 'cloth', 3), wl >= 2 && [[-1, 0], [1, 0], [-1, -1], [0, -1], [1, -1]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, wl === 3 ? 'glow' : 'cloth', y ? 3 : 2)), wl === 3 && [[-3, -1], [3, -1], [-3, 0], [3, 0]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, 'gold', 3)); else [[0, -2], [-1, -1], [0, -1], [1, -1], [-1, 0], [0, 0], [1, 0], [0, 1]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, 'glow', y < 0 || x < 0 ? 3 : 2)), put(Q, c[0] - 2, c[1] + 1, 'wood', 2), put(Q, c[0] + 2, c[1] + 1, 'wood', 1), wl >= 2 && [[-2, 0], [2, 0], [-2, -1], [2, -1]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, 'gold', 3)), wl === 3 && [[0, -3], [-1, -2], [1, -2]].forEach(([x, y]) => put(Q, c[0] + x, c[1] + y, 'glow', 3)); }, {}); L += 2; }
  smear(L);
}
function lying(kind, race, gear, v, view, p, flip) {            // the standing figure laid on the ground, head forward
  const K = KINDS[kind], pose = P(K.style, { nowpn: 1, hR: [1, 4, 5], hL: [2, -4.6, 9], fR: [1.6, 0], fL: [-1.8, 0], lie: 0, hd: [0, 0] });
  const A = person(kind, race, gear, v, view === 'B' ? 'B' : 'F', pose, false, 0), B = Buf(72, 62, 36, 46), slope = view === 'S' ? 0 : view === 'F' ? .3 : -.3, lift = p.lie === 2 ? 2 : 0;
  /* strip old outline, rotate a quarter turn, squash a little */
  for (let y = 0; y < A.h; y++) for (let x = 0; x < A.w; x++) { let c = A.d[y * A.w + x]; if (!c || c === LINE) continue; const u = x - A.ox, w = A.oy - y; /* up the body */ const X = w - 9 + 3, Yy = Math.round(u * .72) - 3 - lift + Math.round((X) * slope); const xx = (flip ? -X : X) + B.ox, yy = Yy + B.oy; if (xx < 0 || yy < 0 || xx >= B.w || yy >= B.h) continue; const m = (c - 1) >> 2; let t = (c - 1) & 3; if (p.lie === 1 && t === 3) t = 2; if (m === MI.eye) { B.d[yy * B.w + xx] = MI.skin * 4 + 2; continue; } B.d[yy * B.w + xx] = m * 4 + t + 1; }
  for (let y = 0; y < B.h - 2; y++) for (let x = 0; x < B.w - 2; x++) if (B.d[y * B.w + x]) for (const [a, b] of [[1, 1 + lift], [1, 2 + lift], [2, 1 + lift]]) if (y + b < B.h) B.g[(y + b) * B.w + x + a] = 1;
  /* what he carried lies beside him */
  if (p.lie === 1) { const Q = Part(B), y = 3; if (K.machine) { for (const [x, yy] of [[-10, 2], [-8, 3], [9, 3], [11, 1]]) { put(Q, x, yy, 'plate'); put(Q, x + 1, yy, 'plate'); put(Q, x, yy - 1, 'plate'); } } else if (K.style === 'bow') { for (let i = -5; i <= 5; i++) put(Q, i, y + 1 - Math.round((25 - i * i) / 12), 'wood', 2); } else if (K.shield) { stamp(Q, [['.wwwwww.', 'wffffffw', 'wffffffw', '.wwwwww.'], ['.llllll.', 'lffffffl', 'lffffffl', '.llllll.'], ['.aaaaaa.', 'affaaffa', 'affaaffa', '.aaaaaa.'], ['.aaaaaa.', 'affggffa', 'affggffa', '.aaaaaa.']][gear.a], -8, 0); } else { const m = K.style === 'staff' || K.style === 'spear' || K.style === 'glaive' || K.style === 'great' || K.style === 'hack'; line(Q, -6, y + 1, 4, y, m ? 'wood' : 'metal', 1, 2); if (m && K.style !== 'staff') { line(Q, 4, y, 7, y, 'metal', 2, 3); } } commit(B, Q, { sep: 1, flip }); }
  outline(B); return B;
}
/* ---------- beasts: lumps in 3D, lit from the upper left ---------- */
const BEASTS = {
  ridgehound: { name: 'Ridgehound', size: 'pack', rank: 1, pal: { hide: [120, 98, 82], spike: [58, 44, 42], belly: [146, 150, 156], claw: [56, 46, 46] }, foot: 12, buf: [56, 44] },
  nibbler: { name: 'Nibblers', size: 'swarm', rank: 1, pal: { hide: [156, 128, 88], plate: [112, 116, 104], belly: [206, 172, 140], mouth: [150, 62, 56], claw: [84, 62, 50] }, foot: 13, buf: [56, 40] },
  palecrawler: { name: 'Pale crawler', size: 'mid', rank: 1, pal: { hide: [212, 208, 196], belly: [176, 160, 156], claw: [120, 100, 98] }, foot: 13, buf: [64, 48] },
  briarback: { name: 'Briarback', size: 'mid', rank: 1, pal: { hide: [112, 82, 58], plate: [168, 120, 72], moss: [104, 128, 60], spike: [84, 80, 50], belly: [236, 232, 196] }, foot: 15, buf: [84, 64] },
  cragmaw: { name: 'Cragmaw', size: 'great', rank: 0, pal: { hide: [112, 98, 88], plate: [138, 138, 134], belly: [92, 74, 68], spike: [226, 214, 182], mouth: [126, 48, 50] }, foot: 25, buf: [124, 104] },
  silkmother: { name: 'Silk Mother', size: 'great', rank: 0, pal: { hide: [104, 88, 126], plate: [66, 56, 86], belly: [172, 128, 150], mouth: [90, 30, 50], spike: [214, 206, 196], claw: [48, 40, 58] }, foot: 21, buf: [144, 112] }
};
function beast(kind, an, q, hdg) {                 // q: pose numbers; returns Buf
  const Z = BEASTS[kind], B = Buf(Z.buf[0], Z.buf[1], Z.buf[0] >> 1, Z.buf[1] - (kind === 'nibbler' ? 14 : Z.size === 'great' ? 26 : 15)), dep = new Float32Array(B.w * B.h).fill(-1e9), id = new Int16Array(B.w * B.h);
  const ca = Math.cos(hdg), sa = Math.sin(hdg), roll = (q.roll || 0) * (ca < 0 ? -1 : 1); let drop = 0; const cr = Math.cos(roll), sr = Math.sin(roll), sq = q.squash || 1; let n = 0;
  const T = a => { let [f, s, z] = a; z *= sq; const s2 = s * cr + z * sr, z2 = Math.max(0, -s * sr + z * cr + (q.rollUp || 0) - drop); f += q.root || 0; return [f * ca - s2 * sa, (f * sa + s2 * ca) * .6 - z2 * .8 - (q.up || 0), (f * sa + s2 * ca) * .8 + z2 * .6, (f * sa + s2 * ca) * .6 - (roll ? q.up || 0 : 0), z2]; };
  const ball = (c, r, m, k, t) => { const x0 = Math.floor(c[0] - r), x1 = Math.ceil(c[0] + r), y0 = Math.floor(c[1] - r), y1 = Math.ceil(c[1] + r); for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const dx = x - c[0], dy = y - c[1], h = r * r - dx * dx - dy * dy; if (h < 0) continue; const X = x + B.ox, Y = y + B.oy; if (X < 0 || Y < 0 || X >= B.w || Y >= B.h) continue; const i = Y * B.w + X, nz = Math.sqrt(h), D = c[2] + nz; if (D <= dep[i]) continue; dep[i] = D; id[i] = k; const l = (-dx * .5 - dy * .66 + nz * .56) / Math.max(r, .8); B.d[i] = MI[m] * 4 + 1 + (t !== undefined ? t : r < 1.3 ? (l > .55 ? 2 : 1) : l > .8 ? 3 : l > .28 ? 2 : l > -.35 ? 1 : 0); } };
  const cap = (a, b, ra, rb, m, o) => { o = o || {}; const A = T(a), E = T(b), k = o.id || ++n, len = Math.hypot(A[0] - E[0], A[1] - E[1], A[2] - E[2]), N = Math.max(1, Math.ceil(len / Math.max(.6, Math.min(ra, rb) * .4))); for (let i = 0; i <= N; i++) { const u = i / N; let mm = m, t = o.t; if (A[4] + (E[4] - A[4]) * u - (ra + (rb - ra) * u) < 17) shade(B, A[0] + (E[0] - A[0]) * u, A[3] + (E[3] - A[3]) * u, ra + (rb - ra) * u); if (o.band && Math.floor(u * o.band) % 2) { if (o.m2) mm = o.m2; else t = 1; } ball([A[0] + (E[0] - A[0]) * u, A[1] + (E[1] - A[1]) * u, A[2] + (E[2] - A[2]) * u], ra + (rb - ra) * u, mm, k, t); } };
  const dot = (a, m, t, bias, r) => { late.push([a, m, t, bias, r]); }, late = [];
  const doDot = (a, m, t, bias, r) => { const c = T(a); const x = Math.round(c[0]) + B.ox, y = Math.round(c[1]) + B.oy; for (let i = 0; i < (r || 1); i++) for (let j = 0; j < (r || 1); j++) { const I = (y + j) * B.w + x + i; if (I >= 0 && I < dep.length && dep[I] <= c[2] + (bias === undefined ? 1.5 : bias)) { B.d[I] = MI[m] * 4 + 1 + t; } } };
  const limb = (a, k, b, r0, r1, r2, m, o) => { const I = ++n; cap(a, k, r0, r1, m, { ...(o || {}), id: I }); cap(k, b, r1, r2, m, { ...(o || {}), id: I }); };
  if (roll) { let lo = 1e9; const m = (a, b, ra, rb) => { lo = Math.min(lo, T(a)[4] - ra, T(b)[4] - rb); }; MODEL[kind](q, { cap: m, dot() {}, limb: (a, k, b, r0, r1, r2) => { m(a, k, r0, r1); m(k, b, r1, r2); }, dir: hdg }); drop = Math.max(0, lo); }   /* a fallen body rests on the ground */
  MODEL[kind](q, { cap, dot, limb, dir: hdg });
  { const c0 = B.d.slice(), W = B.w; for (let y = 1; y < B.h - 1; y++) for (let x = 1; x < W - 1; x++) { const i = y * W + x, c = c0[i]; if (!c || ((c - 1) >> 2) === MI.eye || ((c - 1) >> 2) === MI.glow) continue; let same = 0, best = 0, bc = c; const cnt = {}; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const j = i + a * W + b; if (!c0[j] || id[j] !== id[i]) continue; const n2 = cnt[c0[j]] = (cnt[c0[j]] || 0) + 1; if (n2 > best) { best = n2; bc = c0[j]; } } if (best >= 5 || (cnt[c] || 0) <= 2) B.d[i] = bc; } }
  /* lines where a nearer lump crosses a farther one */
  const src = B.d.slice(), w = B.w; const gap = Z.size === 'great' ? 3.2 : 2;
  for (let y = 1; y < B.h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!src[i]) continue; for (const j of [i + 1, i - 1, i + w, i - w]) if (src[j] && id[j] !== id[i] && dep[j] > dep[i] + gap) { const m = (src[i] - 1) >> 2; if (m !== MI.eye && m !== MI.glow) B.d[i] = m * 4 + 1; break; } }
  for (const a of late) doDot(...a);
  outline(B); return B;
}
const TAU = Math.PI * 2, wv = (u, k) => Math.sin((u + (k || 0)) * TAU);
const MODEL = {
  ridgehound(q, { cap, dot, limb, dir }) { const bk = Math.max(0, -Math.sin(dir));
    const c = q.crouch || 0, z = 8.4 - c, nk = q.neck || 0, r = q.reach || 0, g = q.gait; const bow = q.bow || 0;
    cap([-5.4, 0, z - .4 - bow * .3], [4.6 + r * .3, 0, z + bow], 1.9, 2.8, 'hide');
    for (let i = 0; i < 6; i++) { const f = -5 + i * 2.2, h = 1.6 + (i > 2 ? .9 : 0) + (q.bristle || 0); cap([f, 0, z + 2 + bow * (f + 5) / 10], [f - 1.8, 0, z + 2.6 + h], .7, .5, 'spike', { id: 90 }); }
    const hx = 9.4 + r - bk * 4.4, hz = z + 3.6 + nk - bk * 3.4; cap([5 + r * .3, 0, z + 1 + bow], [hx - 1.6, 0, hz - .4], 1.9, 1.5, 'hide'); cap([hx - 1.4, 0, hz], [hx, 0, hz], 1.7, 1.6, 'hide', { id: 80 }); cap([hx + .6, 0, hz - .3], [hx + 5.4, 0, hz - 1.6 + (q.jaw ? .8 : 0)], 1.2, .7, 'belly', { id: 81 }); if (q.jaw) { cap([hx + .4, 0, hz - 1.6], [hx + 4.2, 0, hz - 2.8 - q.jaw], .8, .5, 'belly', { id: 82 }); dot([hx + 2.4, 0, hz - 1.9], 'mouth', 2, 9); }
    dot([hx + .5, 1.5, hz + .6], 'eye', 2, 2); dot([hx + .5, -1.5, hz + .6], 'eye', 2, 1);
    const T = q.tail || 0; cap([-6, 0, z], [-9.6, T * 2, z - 1.4 + T], .9, .8, 'hide', { id: 70 }); cap([-9.6, T * 2, z - 1.4 + T], [-12.6, T * 3, z - 3.6 + T * 2], .8, 1, 'spike', { id: 70 });
    const L = (f, s, ph, hind) => { let ft = [f, 0]; if (g !== undefined) { const u = wv(g, ph), v = wv(g, ph + .25); ft = [f + u * (q.stride || 3), Math.max(0, v) * 2.4]; } if (q.legs) ft = q.legs[hind ? 1 : 0].map((x, i) => x + (i ? 0 : f)); const kn = hind ? [(f - 1.6 + ft[0]) / 2 - .4, s, z * .45 + ft[1] * .5] : [(f + ft[0]) / 2 + .5, s, z * .48 + ft[1] * .5]; limb([f, s * .8, z - .6], kn, [ft[0], s, ft[1] + .6], hind ? 1.5 : 1.3, .9, .8, 'hide'); cap([ft[0], s, ft[1] + 1.8], [ft[0] + .8, s, ft[1] + .4], .8, .8, 'claw'); };
    const run = q.run; L(4.4, 1.7, 0); L(4.4, -1.7, run ? .12 : .5); L(-4.8, 1.7, run ? .5 : .5, 1); L(-4.8, -1.7, run ? .62 : 0, 1);
  },
  nibbler(q, { cap, dot, dir }) {
    [[-9, -6], [2, -9], [10, -2], [-3, 1], [-9, 8], [5, 6]].forEach(([wx, wy], i) => { const f = wx * Math.cos(dir) + wy * Math.sin(dir), s = -wx * Math.sin(dir) + wy * Math.cos(dir), ph = (q.gait || 0) + i * .37, st = q.gait !== undefined ? 1 : 0, dead = q.dead && (i * 7 % 5) < q.dead * 5, hop = dead ? 0 : q.hop ? Math.max(0, wv(q.hop, i * .13)) * 5 : 0, k0 = 1 + (q.scatter || 0) * .22, F2 = f * k0 + (dead ? 0 : st * wv(ph, .2) * .8 + (q.lunge || 0)), S2 = s * k0, z = 2.4 + hop; const id = 100 + i * 4;
      cap([F2 - 1.8, S2, z], [F2 + .8, S2, z + .3], 1.9, 2.3, dead ? 'belly' : i % 3 ? 'hide' : 'plate', { id }); if (!dead) { dot([F2 - .4, S2, z + 2], i % 3 ? 'plate' : 'hide', 1, 1); dot([F2 - 2.2, S2, z + 1.6], i % 3 ? 'plate' : 'hide', 1, 1); }
      cap([F2 + 3.4, S2 - 1.5, z - .9], [F2 + 3.4, S2 + 1.5, z - .9], 1, 1, dead ? 'hide' : 'mouth', { id: id + 1 }); cap([F2 + 2.9, S2 - 1.3, z + .4], [F2 + 2.9, S2 + 1.3, z + .4], 1, 1, dead ? 'belly' : 'belly', { id: id + 1 });
      if (!dead) for (const e of [-1, 1]) dot([F2 + 2.6, S2 + e * 1.2, z + 1.5], 'eye', 2, 1.2);
      for (const e of [-1, 1]) for (const k of [-1.6, 1]) { const u = st && !dead ? wv(ph, k * .2 + (e > 0 ? .5 : 0)) : 0; cap([F2 + k, S2 + e * 1.6, z - .6], [F2 + k + u * 1.4, S2 + e * 3, dead ? z + 1.6 : hop + .2], .6, .5, 'claw', { id: id + 2 }); }
      cap([F2 - 3.4, S2, z - .4], [F2 - 6, S2 + (st ? wv(ph) * 1.2 : .6), z - 1.2], .6, .5, 'claw', { id: id + 3 }); });
  },
  palecrawler(q, { cap, dot, limb }) {
    const g = q.gait, r = q.rear || 0, c = q.crouch || 0, D = q.curl || 0; let pv = null;
    for (let i = 0; i < 6; i++) { const f = -9 + i * 3.6, z = 4.6 - c + (i > 3 ? r * (i - 3) * 2 : 0) + (g !== undefined ? wv(g, i * .2) * .5 : 0), s = wv(q.sway || 0, i * .18) * 1.1; cap([f - 1, s, z], [f + 1, s, z], 2 + (i > 1 && i < 5 ? .7 : 0), 2.2 + (i > 1 && i < 5 ? .6 : 0), 'hide'); if (i > 0 && i < 5) for (const k of [-1, 1]) { const u = g !== undefined ? wv(g, i * .33 + (k > 0 ? .5 : 0)) : 0, v = g !== undefined ? Math.max(0, wv(g, i * .33 + (k > 0 ? .5 : 0) + .25)) : 0, lift = i > 4 ? r * 4 : 0; limb([f, k * 2 + s, z], [f + (i - 3) * .8, k * (6.4 - D * 3), z + 2.6 - D * 2 + lift], [f + (i - 2.5) * 2.6 + u * 2.4, k * (11 - D * 7), v * 2 + lift * 1.3 + D * 3], .8, .7, .5, i % 2 ? 'hide' : 'belly'); } }
    const hz = 5 - c + r * 5.4, hf = 11.6 + (q.reach || 0); cap([9.4, 0, hz], [hf, 0, hz], 3, 2.6, 'belly', { id: 60 }); for (const k of [-1, 1]) limb([hf + 1, k * 1.2, hz - .6], [hf + 3.4, k * (2.4 + (q.jaw || 0)), hz - .6], [hf + 5, k * (.6 + (q.jaw || 0) * .7), hz - 1.4], .8, .7, .4, 'claw'); for (const k of [-1, 1]) cap([hf, k, hz + 1.4], [hf + 4, k * 4, hz + 4 + wv(q.sway || 0, k * .2)], .4, .3, 'belly');
  },
  briarback(q, { cap, dot, dir }) {
    const g = q.gait, c = q.crouch || 0, z = 11 - c, sp = 1 + (q.spread || 0), sw = q.sway || 0, D = q.dead || 0, topZ = 20 - c * 1.4;
    [8, 48, 132, 172, 215, 270, 325].forEach((w, i) => { const a = w * TAU / 360 - dir, u = g !== undefined ? wv(g, i * .375) : 0, v = g !== undefined ? Math.max(0, wv(g, i * .375 + .25)) : 0, front = Math.cos(a) > .3 ? 1 : 0, strike = front && q.strike || 0, fx = Math.cos(a), sy = Math.sin(a), R = (13 + fx * 2.6) * sp, hi = fx * 2.4 * (1 - D); const p0 = [sw - 1, 0, topZ - 1], p1 = [fx * R * .6 + sw + strike * 3, sy * R * .6, topZ + 3 + hi - D * 9 + (front ? (q.raise || 0) * 4 : 0)], p2 = [fx * R + u + strike * 7, sy * R, topZ * .55 + hi - D * 5 + (front ? (q.raise || 0) * 9 : 0) - strike * 1], p3 = [fx * R * 1.08 + u * 2.4 + strike * 10, sy * R * 1.08, v * 3 + (front ? (q.raise || 0) * 15 : 0) + strike * 4]; const id = 20 + i; cap(p0, p1, 1.4, 1.2, 'moss', { id }); cap(p1, p2, 1.2, 1, 'moss', { id }); cap(p2, p3, 1, .6, 'spike', { id });
      for (const [m, k] of [[p1, .5], [p2, .3], [p2, .8]]) { const o = m === p1 ? p0 : p1, b = [o[0] + (m[0] - o[0]) * k, o[1] + (m[1] - o[1]) * k, o[2] + (m[2] - o[2]) * k]; cap(b, [b[0] + fx * 2.4, b[1] + sy * 2.4, b[2] + 1.6], .5, .4, 'belly', { id: 40 + i }); } });
    /* pod: hangs tilted, blunt eyed end forward, tapering behind into a tail of runners */
    const pz = z - D * 2, A0 = [sw - 5, 0, pz + 3.4], A1 = [sw + 3, 0, pz + .6]; cap(A0, A1, 3.6, 5.8, 'plate', { id: 50 }); cap(A1, [sw + 4.4, 0, pz - 1.4], 5.6, 4.4, 'plate', { id: 50 }); cap([sw - 1, 0, pz + 5], [sw - 1, 0, topZ - 1], 1.6, 1.2, 'spike', { id: 51 });
    for (const k of [-1, 0, 1]) { const w2 = wv(q.gait || 0, k * .3) * 1.4; cap([sw - 7, k * 1.4, pz + 3], [sw - 12, k * 4 + w2, Math.max(1.6, pz - 4)], 1.3, 1, 'moss', { id: 54 + k }); cap([sw - 12, k * 4 + w2, Math.max(1.6, pz - 4)], [sw - 17 - (k ? 0 : 2), k * 6 + w2 * 1.6, .8], 1, .5, 'spike', { id: 54 + k }); }
    /* a comb of moss and pale thorns down its back */
    for (let k = 0; k < 5; k++) { const f = sw - 7 + k * 2.3, h = pz + 7 - Math.abs(k - 2) * .5 - (k < 1 ? 1.4 : 0); cap([f, 0, h - 1], [f - 1.6, 0, h + 1.8], 1.6, .7, 'moss', { id: 58 }); dot([f - 1.8, 0, h + 2.4], 'belly', 3, 4); }
    /* eyes ring the front end only */
    if (!q.shut && D < .8) for (const w of [-74, -37, 0, 37, 74]) { const a = w * TAU / 360, e = [sw + 3.6 + Math.cos(a) * 5.6, Math.sin(a) * 5.6]; dot([e[0], e[1], pz - .6], 'eye', 2, 2.4, 2); dot([e[0], e[1], pz + .8], 'belly', 3, 3, q.wideEyes ? 2 : 1); dot([e[0], e[1], pz - .6], 'belly', 2, 3, 1); }
  },
  cragmaw(q, { cap, dot, limb }) {
    const br = q.breath || 0, c = q.crouch || 0, r = q.rear || 0, g = q.gait, hz = 23 - c + br + (q.head || 0) + r * 13, hf = 21 + (q.reach || 0) - r * 5, sz = 26 - c + br * .7 + r * 10, sf = 7 - r * 3;
    /* hind legs, body */
    const FT = (f, s, ph, st) => { if (g === undefined) return [f, s, 0]; return [f + wv(g, ph) * st, s, Math.max(0, wv(g, ph + .25)) * 5]; };
    for (const k of [-1, 1]) { const b = FT(-15, k * 9, k > 0 ? .5 : 0, 4); limb([-13, k * 7, 15 - c * .7], [b[0] + 3, k * 10, 8 + b[2] * .6], [b[0], b[1], b[2] + 3], 6.4, 4.6, 3.8, 'hide'); cap([b[0] + 1, b[1], b[2] + 2], [b[0] + 5, b[1], b[2] + 1.8], 3, 2.2, 'belly'); }
    cap([-13, 0, 18 - c * .8], [sf, 0, sz], 8.6, 12, 'hide'); cap([-6, 0, 12 - c * .6], [8, 0, 17 - c + r * 7], 6, 7, 'belly');
    /* stone plates down the spine */
    [[-17, 0, 24, 4.6], [-10.5, 0, 28, 5.6], [-3, 0, 32.4, 6.6], [5, 0, 36, 7.2], [12.4, 0, 34.6, 5.4]].forEach(([f, s, z, w], i) => { const u = i / 4, zz = z - c * (.8 + u * .2) + br * u + r * 11 * u, ff = f - r * 5 * u; cap([ff, -w * .62, zz - 2], [ff, w * .62, zz - 2], w * .62, w * .62, 'plate'); cap([ff - 1, 0, zz + 1], [ff - 3.4, 0, zz + 4], w * .5, w * .2, 'plate'); });
    /* arms: walks on its knuckles */
    for (const k of [-1, 1]) { let b = FT(16, k * 14, k > 0 ? 0 : .5, 5.4), el = [12 + (b[0] - 16) * .4 - 2, k * 17, 14 + b[2] * .4 - c * .6]; const A = k > 0 ? q.armR : q.armL; if (A) { b = [A[0], k * A[1], A[2]]; el = [(sf + 4 + b[0]) / 2 - 1, k * (A[1] + 5), (sz + b[2]) / 2 - 2]; } limb([sf + 4, k * 10.5, sz - 1], el, [b[0], b[1], b[2] + 5], 6.4, 5, 5.2, 'hide'); cap([b[0] + 1, b[1] - 2.4, b[2] + 4.4], [b[0] + 1, b[1] + 2.4, b[2] + 4.4], 4.4, 4.4, 'belly'); cap([sf + 3, k * 12, sz + 5], [sf + 5, k * 14.5, sz + 1], 5.4, 4.6, 'plate'); cap([el[0] - 1, el[1] + k * 1.5, el[2] + 1], [el[0], el[1] + k * 2, el[2] - 4], 3.8, 3, 'plate'); for (const j of [-3, 0, 3]) dot([b[0] + 5.2, b[1] + j, b[2] + 2.4], 'belly', 0, 2, 1); }
    /* boulder head, crusher jaw, blunt tusks */
    const J = q.jaw || 0; cap([sf + 9, 0, sz - 2], [hf - 5, 0, hz], 7, 6.6, 'hide'); cap([hf - 1, 0, hz - 7 - J], [hf + 6.6, 0, hz - 7.6 - J * 1.2], 5.2, 4.4, 'belly', { id: 40 }); dot([hf + 10.4, -2, hz - 5.6 - J], 'spike', 2, 3, 1); dot([hf + 10.4, 1, hz - 5.6 - J], 'spike', 2, 3, 1); if (J) cap([hf + 2, 0, hz - 3.6 - J * .4], [hf + 6, 0, hz - 3.6 - J * .5], 3.6, 3, 'mouth', { id: 41, t: 1 });
    cap([hf - 2, 0, hz + 2.4], [hf + 4.6, 0, hz + 1], 7, 5.4, 'plate', { id: 42 }); cap([hf + 1, -4, hz + 4], [hf + 1, 4, hz + 4], 3, 3, 'plate', { id: 43 });
    for (const k of [-1, 1]) { cap([hf + 6.6, k * 4.6, hz - 7 - J], [hf + 11, k * 5.8, hz - .8 - J * .8], 1.9, 1.2, 'spike', { id: 44 }); if (!q.shut) { dot([hf + 7.4, k * 3.8, hz + 1.2], 'eye', 2, 5, 2); dot([hf + 8, k * 3.8, hz + 1.2], 'glow', 2, 6, 1); } }
  },
  silkmother(q, { cap, dot, limb, dir }) {
    const sw = q.sway || 0, up = q.rise || 0, D = q.dead || 0, fl = (q.flare === undefined ? 1 : q.flare), lf = q.lunge || 0, Zt = 34 + up - D * 22, hx = 3 + lf + D * 13, wave = q.wave || 0;
    /* tail: one wide loop flat on the ground, thinning to a point */
    const N = 26, tp = i => { const k = i / N, a = Math.PI * (.82 + wave * .06) + k * TAU * .93, R = 15 + k * 8; return [-2 + Math.cos(a) * R * 1.05, Math.sin(a) * R * 1.05, 5.4 - k * 4.2]; };
    for (let i = 0; i < N; i++) { const k = i / N, r = 5.6 - k * 4.4; cap(tp(i), tp(i + 1), r, r - .17, i % 4 === 3 ? 'plate' : 'hide', { id: i < 5 ? 11 : 10 }); }
    /* rising body with a pale ribbed front */
    const b0 = tp(0), b1 = [-9 + lf * .2 + D * 8, sw * 2 + b0[1] * .3, 17 - D * 11 + up * .5], b2 = [hx - 3, sw * 4, Zt - 2]; cap(b0, b1, 5.8, 5, 'hide', { id: 11 }); cap(b1, b2, 5, 3.6, 'hide', { id: 11 });
    const h = [hx, sw * 4, Zt], want = [.75, 1.15, 2, 2.4, 4.05, 5.37][Math.round(dir * 3 / Math.PI) % 6 === 0 ? 0 : dir < 1.2 ? 1 : dir < 2.6 ? 2 : dir < 3.5 ? 3 : dir < 4.5 ? 4 : 5], dl = dir < .1 ? .75 : want - dir, cd = Math.cos(dl), sd = Math.sin(dl), hr = (f, s2, z) => [h[0] + f * cd - s2 * sd, h[1] + f * sd + s2 * cd, h[2] + z];
    cap([b1[0] + 3 * cd, b1[1] + 3 * sd, b1[2] + 1], hr(1.4, 0, -4), 3.2, 2.6, 'belly', { id: 13, band: 9 });
    /* hood: ribs fanned round the head, pale skin stretched between them, a barb on every rib */
    const HR = 17 * (.5 + fl * .5) * (1 - D * .2); for (let i = -5; i <= 5; i++) { const a = i / 5 * 2.2, L = HR * (1 - Math.abs(i) * .035), y = Math.sin(a) * (.35 + fl * .6), zz = Math.cos(a) * .8 + .06, e = hr(-3 + Math.abs(i) * .2, y * L, zz * L); cap(hr(-3, 0, 0), e, 3.4, 2.8, 'plate', { id: 30 }); cap(hr(-1, y * 3, zz * 3), hr(-.4, y * L * .82, zz * L * .82), 2.4, 2.6, 'belly', { id: 31 }); for (let k = .35; k < .98; k += .05) dot(hr(1.9, y * L * k, zz * L * k), 'hide', 1, 1.6); const o = hr(-1, y * (L + 4.6), zz * (L + 4.6)); cap(e, o, 1.3, .5, 'spike', { id: 60 + i }); }
    cap(hr(-1, 0, 1.4), hr(3.4, 0, -1), 4.8, 3.6, 'hide', { id: 32, t: 2 }); cap(hr(4, -1.4, -3.4), hr(4, 1.4, -3.4), 1.2, 1.2, 'mouth', { id: 33 });
    if (!q.shut) for (const [s2, z, r] of [[-2.8, 1.6, 2], [1, 1.6, 2], [-3.6, -.8, 1], [3, -.8, 1], [-.4, 3.6, 1], [-1, -.6, 1], [1, -.6, 1]]) { dot(hr(5.6, s2, z), 'eye', 2, 5, r); if (r > 1) dot(hr(5.8, s2, z), 'belly', 3, 6, 1); }
    /* clawed tendrils, held out clear of the body */
    for (let i = 0; i < 6; i++) { const k = i % 2 ? 1 : -1, j = i >> 1, w2 = wv(q.t || 0, i * .21) * 1.8, S = q.strike || 0, ra = q.raise || 0; const a = hr(1, k * 2.6, -5 - j), m = hr(6 + S * 6, k * (13 - j * 2) + w2 * .5, -8 - j * 3 + S * 6 + ra * 9), e = hr(10 - j * 2 + S * 15, k * (15 - j * 3 - S * 7) + w2 * 1.4, Math.max(2 - h[2], -19 - j * 3.4 + S * 12 + ra * 20)); const id = 45 + i; cap(a, m, 1.4, 1.1, 'hide', { id }); cap(m, e, 1.1, .8, 'hide', { id }); cap(e, [e[0] + 2.6 * cd, e[1] + 2.6 * sd, Math.max(.5, e[2] - 2.6)], .9, .5, 'spike', { id: 52 + i }); }
  }
};
const BF = (d, o) => Object.assign({ d }, o);
function cyc(n, d, fn) { const o = []; for (let i = 0; i < n; i++) o.push(BF(d, fn(i / n, i))); return o; }
const BANIM = {
  ridgehound: { idle: { loop: 1, fr: [BF(520, {}), BF(380, { neck: -.6, tail: .4 }), BF(480, { neck: -.8, tail: .7 }), BF(380, { tail: .3 })] }, walk: { loop: 1, fr: cyc(6, 95, u => ({ gait: u, stride: 2.6, neck: Math.abs(wv(u)) > .7 ? -.8 : 0, tail: wv(u) * .5 })) }, run: { loop: 1, fr: cyc(6, 65, u => ({ gait: u, run: 1, stride: 5, neck: -2 - wv(u) * .8, up: Math.max(0, wv(u, .1)) * 2.4, bow: wv(u, .2) * 1, tail: .8, reach: wv(u) * 1 })) },
    attack: { hit: 2, fr: [BF(130, { crouch: 2.4, neck: -2, bristle: 1, reach: -2, root: -2 }), BF(110, { crouch: 3, neck: -2.4, bristle: 1.4, reach: -3, root: -3, jaw: 1 }), BF(100, { root: 6, up: 3, reach: 2, bow: 2, jaw: 2.4, legs: [[4, 3], [-4, 0]] }), BF(110, { root: 7, up: 0, reach: 1, neck: -3, jaw: .4, legs: [[2, 0], [-2, 0]] }), BF(110, { root: 5, neck: -3.4, reach: 1, bow: -1, tail: 1 }), BF(130, { root: 2 })] },
    hurt: { fr: [BF(80, { root: -2, neck: 1.6, reach: -2, jaw: 1.6, crouch: 1 }), BF(140, { root: -3, neck: -1, reach: -2, crouch: 2.4, tail: -.8 }), BF(120, { root: -1, crouch: 1 })] },
    die: { hold: 1, fr: [BF(90, { root: -1, neck: 2, jaw: 2, crouch: 1 }), BF(120, { crouch: 4, neck: -3, legs: [[2, 0], [-2, 0]] }), BF(110, { roll: .8, crouch: 3, neck: -3, rollUp: 1.4, legs: [[2, 1], [-1, 1]], up: 2 }), BF(400, { roll: 1.6, crouch: 0, neck: -5, rollUp: 3, up: 4, legs: [[4, -1], [3, -1]] })] },
    roar: { hit: 1, fr: [BF(150, { crouch: 1, neck: -1, bristle: 1 }), BF(220, { neck: 3, jaw: 2, bristle: 1.6, reach: -1 }), BF(220, { neck: 3.6, jaw: 2.6, bristle: 1.6, reach: -1 }), BF(220, { neck: 3, jaw: 2, bristle: 1.6, reach: -1 }), BF(140, {})] } },
  nibbler: { idle: { loop: 1, fr: cyc(4, 240, u => ({ gait: Math.round(u * 2) / 2 * .3 })) }, walk: { loop: 1, fr: cyc(6, 60, u => ({ gait: u })) }, attack: { hit: 2, fr: [BF(100, { gait: .2 }), BF(80, { gait: .5, hop: .1, lunge: 1 }), BF(90, { gait: .7, hop: .3, lunge: 5 }), BF(90, { gait: .9, hop: .5, lunge: 5 }), BF(90, { gait: .2, hop: .8, lunge: 2 }), BF(100, { gait: .4 })] }, hurt: { fr: [BF(80, { gait: .3, scatter: .8 }), BF(110, { gait: .6, scatter: 1.6 }), BF(110, { gait: .9, scatter: .8 })] }, die: { hold: 1, fr: [BF(100, { gait: .2, scatter: 1, dead: .3 }), BF(110, { gait: .5, scatter: 1.6, dead: .6 }), BF(400, { scatter: 1.8, dead: 1.1 })] }, roar: { hit: 1, fr: cyc(5, 110, u => ({ gait: u, hop: u })) } },
  palecrawler: { idle: { loop: 1, fr: cyc(4, 330, u => ({ sway: u, jaw: u > .4 ? .5 : 0 })) }, walk: { loop: 1, fr: cyc(6, 75, u => ({ gait: u, sway: u })) }, attack: { hit: 2, fr: [BF(140, { rear: 1, jaw: 1.4 }), BF(150, { rear: 1.5, jaw: 2.2, root: -2 }), BF(90, { root: 6, rear: 0, reach: 1, jaw: .2 }), BF(120, { root: 6, crouch: 1, jaw: 0 }), BF(140, { root: 2, jaw: .6 })] }, hurt: { fr: [BF(90, { rear: 1, root: -2, curl: .4, jaw: 2 }), BF(130, { root: -3, crouch: 1, curl: .6 }), BF(120, { root: -1 })] }, die: { hold: 1, fr: [BF(110, { rear: 1.2, curl: .4, jaw: 2 }), BF(120, { roll: 1.2, curl: .5, rollUp: 5 }), BF(130, { roll: 2.4, curl: .7, rollUp: 7 }), BF(400, { roll: 2.7, curl: .5, rollUp: 7.6 })] }, roar: { hit: 1, fr: [BF(140, { rear: .6 }), BF(200, { rear: 1.4, jaw: 2.4 }), BF(200, { rear: 1.6, jaw: 1.4, sway: .3 }), BF(200, { rear: 1.4, jaw: 2.4, sway: .6 }), BF(140, { rear: .4 })] } },
  briarback: { idle: { loop: 1, fr: cyc(4, 420, u => ({ sway: wv(u) * .8, crouch: u > .4 ? .6 : 0 })) }, walk: { loop: 1, fr: cyc(8, 90, u => ({ gait: u, sway: wv(u * 2) * 1, crouch: wv(u * 2) * .6 })) }, attack: { hit: 3, fr: [BF(150, { raise: .3, sway: -1 }), BF(170, { raise: 1, sway: -3, wideEyes: 1 }), BF(80, { raise: .5, strike: .6, sway: 1, wideEyes: 1 }), BF(130, { strike: 1.1, sway: 3, crouch: 1, wideEyes: 1 }), BF(150, { strike: .4, sway: 1 })] }, hurt: { fr: [BF(90, { sway: -3, shut: 1, crouch: 1 }), BF(140, { sway: -4, crouch: 2, shut: 1 }), BF(120, { sway: -1 })] }, die: { hold: 1, fr: [BF(120, { sway: -2, crouch: 1, shut: 1 }), BF(140, { crouch: 4, spread: .1, dead: .3 }), BF(140, { crouch: 7, spread: .25, dead: .7, shut: 1 }), BF(400, { crouch: 8, spread: .35, dead: 1, shut: 1 })] }, roar: { hit: 1, fr: [BF(150, { crouch: 2 }), BF(220, { crouch: -2, raise: .7, wideEyes: 1 }), BF(200, { crouch: -2, raise: .9, sway: 1, wideEyes: 1 }), BF(200, { crouch: -2, raise: .7, sway: -1, wideEyes: 1 }), BF(150, {})] } },
  cragmaw: { idle: { loop: 1, fr: [BF(620, {}), BF(480, { breath: .8 }), BF(620, { breath: 1.4, head: -.6 }), BF(480, { breath: .7 })] }, walk: { loop: 1, fr: cyc(8, 125, u => ({ gait: u, crouch: Math.abs(wv(u)) > .6 ? 0 : 1.4, head: wv(u * 2) * 1.2 })) }, run: { loop: 1, fr: cyc(8, 80, u => ({ gait: u, crouch: Math.abs(wv(u)) > .6 ? 0 : 2.4, head: -3 + wv(u * 2) * 1.4, reach: 2 })) },
    attack: { hit: 3, fr: [BF(180, { rear: .3, armR: [14, 14, 14], head: -1 }), BF(260, { rear: 1, armR: [9, 17, 56], jaw: 3, root: -3 }), BF(80, { rear: .4, armR: [32, 12, 34], jaw: 4, reach: 2 }), BF(170, { crouch: 4, armR: [31, 9, 0], jaw: 2, reach: 3, root: 2, head: -3 }), BF(200, { crouch: 3, armR: [28, 10, 0], root: 1, head: -2 }), BF(180, { crouch: 1 })] },
    hurt: { fr: [BF(100, { root: -2, head: 4, reach: -4, jaw: 4 }), BF(170, { root: -3, head: 2, reach: -5, crouch: 3, jaw: 2, shut: 1 }), BF(150, { root: -1, crouch: 1 })] },
    die: { hold: 1, fr: [BF(180, { rear: .5, jaw: 5, head: 3 }), BF(180, { rear: .2, jaw: 4, crouch: 3 }), BF(150, { crouch: 7, head: -6, jaw: 3, shut: 1 }), BF(130, { crouch: 11, head: -8, reach: 3, jaw: 2, shut: 1, squash: .95, roll: .4, rollUp: 3, armR: [24, 17, 0], armL: [22, 17, 2] }), BF(600, { crouch: 9, head: -9, reach: 3, jaw: 2, shut: 1, roll: 1, rollUp: 7, up: 8, armR: [26, 13, 2], armL: [24, 16, 8] })] },
    roar: { hit: 2, fr: [BF(180, { crouch: 3, head: -3 }), BF(160, { rear: .5, jaw: 4, head: 3 }), BF(240, { rear: .8, jaw: 7, head: 5, armR: [15, 25, 46], armL: [15, 25, 46] }), BF(240, { rear: .85, jaw: 6, head: 6, armR: [13, 26, 50], armL: [13, 26, 50] }), BF(240, { rear: .8, jaw: 7, head: 5, armR: [15, 25, 46], armL: [15, 25, 46] }), BF(180, { crouch: 2, jaw: 1 })] } },
  silkmother: { idle: { loop: 1, fr: cyc(6, 270, u => ({ sway: wv(u) * .7, t: u, rise: wv(u, .25) * .8, flare: .85 })) }, walk: { loop: 1, fr: cyc(8, 105, u => ({ sway: wv(u) * 1.2, wave: wv(u), t: u, lunge: 2 + wv(u, .25) * 2, rise: -2 + wv(u, .25), flare: .7 })) },
    attack: { hit: 3, fr: [BF(170, { flare: 1.1, rise: 3, lunge: -3, raise: .6 }), BF(230, { flare: 1.25, rise: 5, lunge: -5, raise: 1.1 }), BF(80, { flare: 1, rise: -2, lunge: 6, strike: .6, raise: .3 }), BF(150, { flare: .8, rise: -8, lunge: 12, strike: 1 }), BF(170, { flare: .8, rise: -4, lunge: 6, strike: .4 }), BF(160, { flare: .9 })] },
    hurt: { fr: [BF(100, { sway: 1.4, lunge: -5, flare: .5, shut: 1, raise: .4 }), BF(170, { sway: 2, lunge: -6, rise: -4, flare: .4, shut: 1 }), BF(150, { sway: .8, flare: .7 })] },
    die: { hold: 1, fr: [BF(180, { rise: 4, flare: 1.3, raise: 1, lunge: -4 }), BF(170, { sway: 1.4, rise: -4, flare: .8, dead: .2, shut: 1 }), BF(150, { sway: 1.4, flare: .5, dead: .6, shut: 1 }), BF(600, { sway: 1.2, flare: .3, dead: 1, shut: 1 })] },
    roar: { hit: 1, fr: [BF(170, { flare: .5, rise: -4 }), BF(220, { flare: 1.3, rise: 5, raise: 1 }), BF(200, { flare: 1.35, rise: 6, raise: 1.2, sway: .4, t: .3 }), BF(200, { flare: 1.3, rise: 5, raise: 1, sway: -.4, t: .6 }), BF(200, { flare: 1.35, rise: 6, raise: 1.2, t: .9 }), BF(170, {})] } }
};
for (const k in BANIM) { const A = BANIM[k]; A.run = A.run || { loop: 1, fr: A.walk.fr.map(p => ({ ...p, d: Math.round(p.d * .65) })) }; A.flee = A.run; A.special = A.roar; A.block = A.hurt; A.kneel = A.idle; A.cheer = { ...A.roar, loop: 1 }; A.dead = { loop: 1, fr: [A.die.fr[A.die.fr.length - 1]] }; }
/* ---------- tables ---------- */
const ALIAS = { shove: 'special', brace: 'special', aim: 'special', dash: 'special', tend: 'special', cast: 'special', rally: 'special', charge: 'run', hit: 'hurt', flinch: 'hurt', wounded: 'kneel', fall: 'die', attack2: 'attack' };
const KALIAS = { sword: 'swordsman', soldier: 'swordsman', cap: 'captain', bandit: 'outlaw', chief: 'outlaw_chief', undead: 'risen', wardbound: 'machine', pack: 'ridgehound', great: 'cragmaw', swarm: 'nibbler', horror: 'silkmother' };
const AN = {}; for (const k in KINDS) { const A = peopleAnims(k); A.roar = A.cheer; AN[k] = A; } Object.assign(AN, BANIM);
for (const k in AN) for (const a in AN[k]) { const A = AN[k][a]; A.len = A.fr.reduce((s, f) => s + f.d, 0); A.hitAt = A.fr.slice(0, A.hit || 0).reduce((s, f) => s + f.d, 0); }
const kindOf = k => AN[k] ? k : KALIAS[k] || 'swordsman', animOf = (k, a) => AN[k][a] ? a : AN[k][ALIAS[a]] ? ALIAS[a] : 'idle';
const len = (k, a) => { k = kindOf(k); return AN[k][animOf(k, a)].len; }, hitAt = (k, a) => { k = kindOf(k); return AN[k][animOf(k, a)].hitAt; };
function frameAt(A, t) { t = Math.max(0, t); if (A.loop) t %= A.len; else if (t >= A.len) return A.hold ? A.fr.length - 1 : -1; for (let i = 0; i < A.fr.length; i++) { if (t < A.fr[i].d) return i; t -= A.fr[i].d; } return A.fr.length - 1; }
/* ---------- tinting + cache ---------- */
const hex = c => typeof c === 'string' ? (TEAMS[c] || (() => { let h = c.replace('#', ''); if (h.length === 3) h = [...h].map(x => x + x).join(''); const n = parseInt(h, 16); return isNaN(n) ? TEAMS.neutral : [n >> 16 & 255, n >> 8 & 255, n & 255]; })()) : c || TEAMS.player;
const PALC = {};
function palette(kind, race, gear, v, team) {
  const key = [kind, race, gear.w, gear.a, v, team].join('|'); if (PALC[key]) return PALC[key]; const M = Object.assign({ skin: [128, 100, 80], hair: [60, 50, 46], cloth: [120, 110, 100], armor: ARMC[2], metal: WPNC[1], gold: TRIM[2] }, BASE);
  if (BEASTS[kind]) { Object.assign(M, BEASTS[kind].pal); }
  else { const R = RACES[race] || RACES.Roduro, K = KINDS[kind]; M.armor = ARMC[gear.a]; M.metal = WPNC[gear.w]; M.gold = TRIM[Math.max(gear.a, gear.w)]; M.skin = R.skin[v % 3]; M.hair = R.hair[(v + 1) % 3]; M.cloth = hex(team); M.face = gear.m ? [84, 84, 90] : M.cloth; M.trim = [232, 220, 186]; if (K.dark) { M.armor = [74, 70, 86]; M.under = [50, 46, 58]; M.glow = [255, 96, 60]; } if (K.undead) { M.metal = [132, 104, 84]; M.drab = mix(M.cloth, [92, 84, 74], .6); M.eye = [60, 22, 26]; } if (K.machine) { M.plate = [124, 124, 122]; M.armor = [176, 132, 66]; M.gold = [200, 152, 72]; M.glow = [120, 220, 220]; } if (kind === 'cultist') { M.under = mix(M.cloth, [40, 30, 44], .6); M.glow = [170, 110, 220]; } if (kind === 'mage') M.glow = [150, 216, 255]; if (kind === 'healer') M.glow = [150, 226, 150]; if (kind.startsWith('outlaw')) M.drab = [[122, 104, 78], [104, 98, 84], [132, 100, 72]][v % 3]; if (kind === 'captain') M.plume = mix(M.cloth, [255, 246, 220], .3); }
  const T = new Uint8Array(1024); MATS.forEach((m, i) => { const r = ramp(M[m] || M.cloth); for (let t = 0; t < 4; t++) { const o = (i * 4 + t + 1) * 4; T[o] = r[t][0]; T[o + 1] = r[t][1]; T[o + 2] = r[t][2]; T[o + 3] = m === 'smear' ? [0, 110, 190, 240][t] : 255; } });
  T.set([20, 14, 18, 255], LINE * 4); return PALC[key] = T;
}
const HDB = [0, 38, 142, 180, 218, 322].map(a => a * Math.PI / 180);
const HDG = [0, 52, 128, 180, 232, 308].map(a => a * Math.PI / 180), DV = [['S', 0], ['F', 0], ['F', 1], ['S', 1], ['B', 1], ['B', 0]];
/* a man's gear: weapon and armor 0-3 and one worn item; the older `tier` 0-2 fills in whatever is missing */
function gearOf(kind, s) { const K = KINDS[kind]; if (!K) return { w: 0, a: 0, k: '', m: 0 }; const t = clamp(Math.max(s.tier | 0, K.minTier || 0), 0, 2); return { w: s.weapon == null ? T2G.w[t] : clamp(s.weapon | 0, 0, 3), a: s.armor == null ? T2G.a[t] : clamp(s.armor | 0, 0, 3), k: WORN[s.item] ? s.item : '', m: MARKED.has(s.team) ? 1 : 0 }; }
const MARKED = new Set();       /* foes whose colour was too like a dark company colour: greyed cloth, pale band and hem, dark grey shields */
const WORN = { shield: 1, medkit: 1, horn: 1, lantern: 1 };
/* rgba pixels of one frame: {w,h,ox,oy,data} */
function raster(s) {
  const kind = kindOf(s.kind), an = animOf(kind, s.anim || 'idle'), fr = AN[kind][an].fr[s.frame || 0], dir = ((s.dir | 0) % 6 + 6) % 6, gear = gearOf(kind, s), v = (s.v | 0) % 6; let B;
  if (BEASTS[kind]) B = beast(kind, an, fr, (BEASTS[kind].size === 'great' ? HDG : HDB)[dir]); else B = person(kind, s.race || 'Roduro', gear, v, DV[dir][0], fr, !!DV[dir][1], s.wound);
  if (s.outline) { const o = B.d.slice(), w = B.w; for (let i = w; i < B.d.length - w; i++) if (!B.d[i] && (B.d[i - 1] || B.d[i + 1] || B.d[i - w] || B.d[i + w])) o[i] = 251; B.d = o; }
  let x0 = B.w, y0 = B.h, x1 = -1, y1 = -1; for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) if (B.d[y * B.w + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) { x0 = y0 = 0; x1 = y1 = 0; } const w = x1 - x0 + 1, h = y1 - y0 + 1, out = new Uint8ClampedArray(w * h * 4), T = palette(kind, s.race || 'Roduro', gear, v, s.team || 'player'), oc = s.outline ? hex(s.outline === true ? '#ffe680' : s.outline) : null, sil = s.silhouette;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = B.d[(y + y0) * B.w + x + x0], o = (y * w + x) * 4; if (!c) continue; if (c === 251) { out[o] = oc[0]; out[o + 1] = oc[1]; out[o + 2] = oc[2]; out[o + 3] = 255; continue; } out[o] = sil ? 0 : T[c * 4]; out[o + 1] = sil ? 0 : T[c * 4 + 1]; out[o + 2] = sil ? 0 : T[c * 4 + 2]; out[o + 3] = T[c * 4 + 3]; }
  return { w, h, ox: B.ox - x0, oy: B.oy - y0, data: out, shadow: maskOut(B), tip: B.tip };
}
function maskOut(B) {
  const W = B.w, g = B.g.slice(); for (let y = 0; y < B.h; y++) for (let x = 0; x < W; x++) if (B.g[y * W + x]) { if (x) g[y * W + x - 1] = 1; if (x < W - 1) g[y * W + x + 1] = 1; if (y < B.h - 1) g[(y + 1) * W + x] = 1; }
  let x0 = W, y0 = B.h, x1 = -1, y1 = -1; for (let y = 0; y < B.h; y++) for (let x = 0; x < W; x++) if (g[y * W + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 < 0) x0 = y0 = x1 = y1 = 0;
  const w = x1 - x0 + 1, h = y1 - y0 + 1, d = new Uint8ClampedArray(w * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (g[(y + y0) * W + x + x0]) { const o = (y * w + x) * 4; d[o] = 16; d[o + 1] = 14; d[o + 2] = 22; d[o + 3] = 97; } return { w, h, ox: B.ox - x0, oy: B.oy - y0, data: d };
}
const mkCanvas = (w, h) => { if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; } return new OffscreenCanvas(w, h); };
const PAGE = 512; let pages = [], cache = new Map(), stats = { made: 0, ms: 0 };
function place(im) {
  if (im.w > PAGE || im.h > PAGE) return null; let p = pages[pages.length - 1];
  if (p && p.x + im.w + 1 > PAGE) { p.x = 0; p.y += p.rh + 1; p.rh = 0; } if (!p || p.y + im.h > PAGE) { const c = mkCanvas(PAGE, PAGE); p = { c, g: c.getContext('2d'), x: 0, y: 0, rh: 0 }; pages.push(p); }
  const id = p.g.createImageData(im.w, im.h); id.data.set(im.data); p.g.putImageData(id, p.x, p.y); const r = { c: p.c, x: p.x, y: p.y, w: im.w, h: im.h, ox: im.ox, oy: im.oy }; p.x += im.w + 1; p.rh = Math.max(p.rh, im.h); return r;
}
const now = () => typeof performance !== 'undefined' ? performance.now() : Date.now();
function cached(key, make) { let r = cache.get(key); if (r) return r; const t = now(); const im = make(); r = place(im); if (im.shadow) r.sh = place(im.shadow); r.tip = im.tip; stats.made++; stats.ms += now() - t; cache.set(key, r); return r; }
function sprite(s) { const o = s.outline ? (s.outline === true ? '#ffe680' : s.outline) : ''; return cached(s.kind + '|' + (s.race || '') + '|' + s.weapon + s.armor + (s.item || '') + '|' + s.v + '|' + (s.team || 'player') + '|' + s.anim + '|' + s.frame + '|' + s.dir + '|' + (s.wound ? 1 : 0) + '|' + o, () => raster(s)); }
const blit = (ctx, r, x, y, sc) => { ctx.drawImage(r.c, r.x, r.y, r.w, r.h, Math.round(x) - r.ox * sc, Math.round(y) - r.oy * sc, r.w * sc, r.h * sc); };
/* ---------- public: one figure ---------- */
const h32 = n => { n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); n = Math.imul(n ^ (n >>> 12), 0x297a2d39); return (n ^ (n >>> 15)) >>> 0; };
const seedOf = s => typeof s === 'string' ? [...s].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261) : (s || 0) >>> 0;
function resolve(o) {
  const kind = kindOf(o.kind); let an = animOf(kind, o.anim || 'idle'), sd = h32(seedOf(o.seed) + 11), t = o.t || 0; if (o.dead) an = 'dead';
  if (an === 'idle' && o.wound > 1 && !BEASTS[kind]) an = 'kneel'; let A = AN[kind][an]; if (A.loop && !o.sync) t += sd % A.len; if (BEASTS[kind] && BEASTS[kind].size === 'great') { t = o.t || 0; }
  let f = frameAt(A, t); if (f < 0) { an = o.wound > 1 && !BEASTS[kind] ? 'kneel' : 'idle'; A = AN[kind][an]; f = frameAt(A, (t - 0) + sd % A.len); }
  return { kind, race: BEASTS[kind] ? '' : RACES[o.race] ? o.race : { Tadoro: 1, 'Ṭaḍoro': 1 }[o.race] ? 'Tadoro' : 'Roduro', team: BEASTS[kind] ? '' : o.team || (KINDS[kind].rank !== undefined && /^(outlaw|villain|risen|cultist|house)/.test(kind) ? 'enemy' : 'player'), ...(g => ({ weapon: g.w, armor: g.a, item: g.k }))(gearOf(kind, o)), anim: an, frame: f, dir: ((o.dir | 0) % 6 + 6) % 6, v: BEASTS[kind] ? 0 : o.variant !== undefined ? o.variant | 0 : sd % 6, wound: BEASTS[kind] ? 0 : o.wound ? 1 : 0, outline: o.outline };
}
function shadow(ctx, o, x, y) { ctx.imageSmoothingEnabled = false; blit(ctx, sprite(resolve(o)).sh, x, y, o.scale || 1); }
/* the best blades catch the light now and then: three small steps about every five seconds, each man at his own time */
function glint(ctx, s, r, o, x, y) { if (!r.tip || s.anim !== 'idle' && s.anim !== 'walk') return; const T = ((o.t || 0) + h32(seedOf(o.seed) + 5) % 5200) % 5200; if (T > 270) return; const sc = o.scale || 1, X = Math.round(x) + r.tip[0] * sc, Y = Math.round(y) + r.tip[1] * sc; ctx.fillStyle = '#ffffff'; ctx.fillRect(X, Y, sc, sc); if (T > 90 && T < 180) { ctx.fillRect(X - sc, Y - sc, sc, sc); ctx.fillRect(X + sc, Y - sc, sc, sc); ctx.fillStyle = '#fff2c0'; ctx.fillRect(X + sc, Y + sc, sc, sc); ctx.fillRect(X - sc, Y + sc, sc, sc); } }
function draw(ctx, o, x, y) { ctx.imageSmoothingEnabled = false; if (!o.noShadow) shadow(ctx, o, x, y); const s = resolve(o), r = sprite(s); blit(ctx, r, x, y, o.scale || 1); if (s.weapon === 3) glint(ctx, s, r, o, x, y); return s; }
/* the same man enlarged, for the company and kit screens; feet at x,y */
function portrait(ctx, o, x, y, scale) { return draw(ctx, { dir: 1, anim: 'idle', t: 0, ...o, scale: Math.max(1, Math.round(scale || 4)) }, x, y); }
/* ---------- company colours ---------- */
const COLORS = [['tide', 'Tide blue', '#4276c4'], ['madder', 'Madder red', '#b83a34'], ['saffron', 'Saffron', '#dca632'], ['ember', 'Ember orange', '#d2692a'], ['kelp', 'Kelp green', '#2a9c8c'], ['pine', 'Pine green', '#1e5c3a'], ['plum', 'Plum', '#87489c'], ['heather', 'Heather pink', '#c9709a'], ['wine', 'Wine', '#84304e'], ['sky', 'Sky blue', '#8abade'], ['bone', 'Bone white', '#e2d0a2'], ['slate', 'Slate', '#494d70']].map(([id, name, hx]) => ({ id, name, hex: hx }));
for (const c of COLORS) TEAMS[c.id] = [1, 3, 5].map(i => parseInt(c.hex.slice(i, i + 2), 16));
/* OKLab: a colour space where distance matches what the eye sees */
const lin = v => (v /= 255) <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), unl = v => Math.round(clamp(v <= .0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - .055, 0, 1) * 255);
function lab(c) { const [r, g, b] = c.map(lin), l = Math.cbrt(.4122214708 * r + .5363325363 * g + .0514459929 * b), m = Math.cbrt(.2119034982 * r + .6806995451 * g + .1073969566 * b), s = Math.cbrt(.0883024619 * r + .2817188376 * g + .6299787005 * b); return [.2104542553 * l + .793617785 * m - .0040720468 * s, 1.9779984951 * l - 2.428592205 * m + .4505937099 * s, .0259040371 * l + .7827717662 * m - .808675766 * s]; }
function unlab([L, a, b]) { const l = (L + .3963377774 * a + .2158037573 * b) ** 3, m = (L - .1055613458 * a - .0638541728 * b) ** 3, s = (L - .0894841775 * a - 1.291485548 * b) ** 3; return [4.0767416621 * l - 3.3077115913 * m + .2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - .3413193965 * s, -.0041960863 * l - .7034186147 * m + 1.707614701 * s].map(unl); }
const colorDist = (a, b) => { a = lab(hex(a)); b = lab(hex(b)); return Math.hypot(a[0] - b[0], 1.6 * (a[1] - b[1]), 1.6 * (a[2] - b[2])); }, toHex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
const NEAR = .17;
/* the player keeps his colour; anyone too like him is darkened until the eye can tell them apart */
function teamColors(o) {
  o = o || {}; const P = hex(o.player || 'player'), fix = (c, others) => { const q = hex(c), ok = t => others.every(p => colorDist(t, p) >= NEAR); if (ok(q)) return q; const b = lab(q), pl = lab(others[0]);
    if (colorDist(q, others[0]) < NEAR && pl[0] < .6) { for (let L = Math.max(.31, Math.min(b[0], pl[0]) - .14); L < .7; L += .03) for (const k of [.3, .1]) { const t = unlab([L, b[1] * k, b[2] * k]); if (colorDist(t, others[0]) >= .115 && others.slice(1).every(p => colorDist(t, p) >= NEAR)) { MARKED.add(toHex(t)); return t; } } }
    const near = Math.min(b[0], ...others.filter(p => colorDist(q, p) < NEAR).map(p => lab(p)[0]));
    for (let L = near - (near > .6 ? .21 : .14); L > .2; L -= .02) { const k = .45 + .55 * clamp(L / b[0], 0, 1), t = unlab([L, b[1] * k, b[2] * k]); if (ok(t)) return t; } for (let L = b[0] + .1; L < .95; L += .02) { const t = unlab([L, b[1] * .7, b[2] * .7]); if (ok(t)) return t; } return q; };
  const E2 = fix(o.enemy || 'enemy', [P]), A2 = fix(o.ally || 'ally', [P, E2]); return { player: toHex(P), enemy: toHex(E2), ally: toHex(A2) };
}
/* ---------- groups ---------- */
const FORM = { 1: [[0, 0]], 2: [[-9, -2], [9, 3]], 3: [[-10, -6], [10, -4], [0, 8]], 4: [[-10, -8], [9, -7], [-9, 7], [10, 8]], 5: [[-14, -8], [4, -9], [16, 2], [-9, 7], [6, 11]], 6: [[-17, -7], [0, -10], [17, -6], [-15, 7], [1, 6], [18, 9]], 7: [[-12, -12], [6, -12], [-21, 1], [-2, 1], [18, 1], [-10, 13], [9, 13]], 8: [[-18, -9], [0, -13], [18, -10], [-10, 1], [10, 2], [-19, 11], [0, 14], [18, 12]], 9: [[-18, -11], [0, -14], [18, -11], [-22, 1], [-1, 0], [21, 2], [-17, 13], [2, 14], [18, 13]], 10: [[-18, -13], [0, -15], [18, -13], [-26, -1], [-9, -1], [9, 0], [27, 0], [-18, 12], [0, 14], [18, 12]] };
const memSeed = (g, m, i) => seedOf(m.seed !== undefined ? m.seed : m.id !== undefined ? m.id : i * 7 + 3) + seedOf(g.seed);
function layout(members, dir, seed) {          // front rank toward the facing: guards, brutes, blades, captain, bows, healers
  const n = clamp(members.length, 1, 10), S = FORM[n].map((p, i) => { const h = h32(i * 31 + seedOf(seed)); return [p[0] + (n > 1 ? h % 4 - 2 : 0), p[1] + (n > 1 ? (h >> 4) % 3 - 1 : 0)]; }), a = HDG[((dir | 0) % 6 + 6) % 6], c = Math.cos(a), s = Math.sin(a) * 1.5;
  const so = S.map((p, i) => [p[0] * c + p[1] * s, i]).sort((x, y) => y[0] - x[0]), rk = m => (KINDS[kindOf(m.kind)] || BEASTS[kindOf(m.kind)]).rank, mo = members.map((m, i) => [rk(m), i]).sort((x, y) => x[0] - y[0] || x[1] - y[1]), out = []; mo.forEach(([, i], j) => { out[i] = S[so[Math.min(j, n - 1)][1]]; }); return out;
}
const PACE = {};                                 // remembers where the men of a group stand, so a turn is walked and not jumped
function groupPos(g) {
  const spots = g.spots ? g.members.map((m, i) => g.spots[i % g.spots.length]) : layout(g.members, g.dir, g.seed); if (g.id === undefined) return spots.map(p => [p[0], p[1], 0]);
  const T = g.now !== undefined ? g.now : now(), S = PACE[g.id] || (PACE[g.id] = { t: T, p: {} }), dt = clamp((T - S.t) / 1000, 0, .1); S.t = T;
  return spots.map((p, i) => { const k = g.members[i].id !== undefined ? g.members[i].id : i; let c = S.p[k]; if (!c) c = S.p[k] = [p[0], p[1]]; const dx = p[0] - c[0], dy = p[1] - c[1], D = Math.hypot(dx, dy); if (D < .6 || g.members[i].dead) { if (!g.members[i].dead) { c[0] = p[0]; c[1] = p[1]; } return [c[0], c[1], 0]; } const st = Math.min(D, 44 * dt); c[0] += dx / D * st; c[1] += dy / D * st; return [c[0], c[1], D > 2 ? 1 : 0]; });
}
const STAG = 170;
function groupItems(g, x, y) {
  const pos = groupPos(g), sc = g.scale || 1; return g.members.map((m, i) => { const sd = memSeed(g, m, i), kind = kindOf(m.kind), an = m.anim || g.anim || 'idle', loop = AN[kind][animOf(kind, an)].loop, t = m.t !== undefined ? m.t : (g.t || 0) - (loop ? 0 : m.delay !== undefined ? m.delay : g.members.length > 1 ? h32(sd) % STAG : 0);
    const o = { ...m, kind, seed: sd, team: m.team || g.team, dir: m.dir !== undefined ? m.dir : g.dir, anim: t < 0 ? 'idle' : an, t: t < 0 ? 0 : t, outline: m.outline || g.outline, scale: sc, noShadow: 1 }; if (pos[i][2] && (an === 'idle')) o.anim = 'walk'; const X = x + pos[i][0] * sc, Y = y + pos[i][1] * sc; return { y: Y - (o.dead || o.anim === 'dead' ? 30 : 0), x: X, o, shadow: c => shadow(c, o, X, Y), draw: c => draw(c, o, X, Y) }; });
}
function drawGroup(ctx, g, x, y) { const it = groupItems(g, x, y).sort((a, b) => a.y - b.y); for (const i of it) i.shadow(ctx); for (const i of it) i.draw(ctx); return it; }
const groupHitAt = (g, a) => { a = a || g.anim; const m = g.members.filter(m => !m.dead); return m.length ? Math.max(...m.map(q => hitAt(q.kind, a))) + (m.length > 1 ? STAG / 2 : 0) : 0; }, groupLen = (g, a) => { const m = g.members.filter(m => !m.dead); return m.length ? Math.max(...m.map(q => len(q.kind, a || g.anim))) + (m.length > 1 ? STAG : 0) : 0; };
/* ---------- effects ---------- */
const Cx = (r, g, b, a) => 'rgba(' + r + ',' + g + ',' + b + ',' + (a === undefined ? 1 : a) + ')';
const rnd = (i, k) => (h32(i * 7919 + (k || 0) * 104729 + 17) % 1000) / 1000;
/* baked loops: fn(x,y,u) -> [r,g,b,a] or null, over a w*h box whose foot is the middle of the bottom edge */
function bake(key, w, h, n, i, fn) { return cached('fx|' + key + '|' + i, () => { const d = new Uint8ClampedArray(w * h * 4), u = i / n; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const c = fn(x - (w >> 1), h - 1 - y, u); if (c) { const o = (y * w + x) * 4; d[o] = c[0]; d[o + 1] = c[1]; d[o + 2] = c[2]; d[o + 3] = c[3] === undefined ? 255 : c[3]; } } return { w, h, ox: w >> 1, oy: h - 1, data: d }; }); }
const FIRE = [[150, 40, 26], [214, 78, 28], [244, 146, 40], [255, 220, 110]];
function flame(sz) { const W = [11, 19, 31][sz], H = [14, 25, 42][sz], N = 8; return { W: W + 4, H, N, fn: (x, y, u) => { const tongues = [1, 3, 5][sz]; let v = -1; for (let k = 0; k < tongues; k++) { const c = tongues === 1 ? 0 : (k / (tongues - 1) - .5) * W * .62, ph = k * .37, hh = H * (.62 + .3 * Math.sin((u + ph) * TAU) * (k % 2 ? 1 : -1) * .5 + (1 - Math.abs(c) / W) * .34), r = W * (tongues === 1 ? .4 : .26), q = y / hh; if (q >= 1) continue; const sway = Math.sin((u * 1 + ph) * TAU - q * 3.4) * q * (1.5 + sz), wd = r * Math.pow(1 - q, .7) * (1 + .35 * Math.sin(q * 7 - u * TAU * 1 + k)); const d = 1 - Math.abs(x - c - sway) / Math.max(.6, wd); v = Math.max(v, d * (1 - q * .55)); } if (v < 0) return null; return FIRE[v > .62 ? 3 : v > .38 ? 2 : v > .14 ? 1 : 0]; } }; }
const FL = [0, 1, 2].map(flame);
const px = (c, x, y, col, w, h) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), w || 1, h || 1); };
function pline(c, x0, y0, x1, y1, col, w) { const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)))); c.fillStyle = col; for (let i = 0; i <= n; i++) c.fillRect(Math.round(x0 + (x1 - x0) * i / n), Math.round(y0 + (y1 - y0) * i / n), w || 1, w || 1); }
function puff(c, x, y, r, col, a) { const k = Math.max(1, Math.round(r)); const s = cached('puff|' + k + '|' + col, () => { const W = k * 2 + 1, d = new Uint8ClampedArray(W * W * 4), q = hex(col), lo = mix(q, [30, 26, 34], .3); for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { const dx = x - k, dy = y - k; if (dx * dx + dy * dy <= k * k + k * .6) { const o = (y * W + x) * 4, t = dx + dy > k * .6 ? lo : q; d[o] = t[0]; d[o + 1] = t[1]; d[o + 2] = t[2]; d[o + 3] = 255; } } return { w: W, h: W, ox: k, oy: k, data: d }; }); c.globalAlpha = a; blit(c, s, x, y, 1); c.globalAlpha = 1; }
const DUST = '#a8977a';
const FXD = {
  arrow: { len: 420, d(c, o, x, y, u) { const x1 = x + (o.dx || 0), y1 = y + (o.dy || 0), D = Math.hypot(x1 - x, y1 - y), H = o.arc !== undefined ? o.arc : Math.min(46, D * .24), at = k => [x + (x1 - x) * k, y + (y1 - y) * k - 4 * H * k * (1 - k)], a = at(u), b = at(Math.min(1, u + .02)), an = Math.atan2(b[1] - a[1], b[0] - a[0]), cx = Math.cos(an), sy = Math.sin(an); c.globalAlpha = .25; const g = [x + (x1 - x) * u, y + (y1 - y) * u + (o.ground || 9)]; px(c, g[0] - 3, g[1], '#14101a', 6, 1); c.globalAlpha = 1; pline(c, a[0] - cx * 8, a[1] - sy * 8 + 1, a[0], a[1] + 1, '#1a1216'); pline(c, a[0] - cx * 8, a[1] - sy * 8, a[0] - cx, a[1] - sy, '#c8a878'); px(c, a[0], a[1], '#f2f4f8', 1, 1); px(c, a[0] - cx * 8 - sy, a[1] - sy * 8 + cx, '#f4ecd8'); px(c, a[0] - cx * 8 + sy, a[1] - sy * 8 - cx, '#f4ecd8'); } },
  stuck: { len: 4000, hold: 1, d(c, o, x, y) { const s = o.flip ? -1 : 1; pline(c, x, y, x - 4 * s, y - 6, '#1a1216', 2); pline(c, x, y, x - 4 * s, y - 6, '#c8a878'); px(c, x - 5 * s, y - 7, '#f4ecd8', 2, 1); px(c, x - 4 * s, y - 8, '#f4ecd8'); px(c, x - 1, y + 1, '#1a121680', 3, 1); } },
  slash: { len: 240, d(c, o, x, y, u) { const a = [0, 50, 130, 180, 230, 310][(o.dir | 0) % 6] * Math.PI / 180, R = o.r || 13, sp = 1.9, k = Math.min(1, u * 1.8), e0 = -sp / 2 + sp * Math.max(0, u * 1.6 - .5), e1 = -sp / 2 + sp * k; for (let q = e0; q <= e1; q += .05) { const w = 1 + 2 * Math.sin((q + sp / 2) / sp * Math.PI), th = a + (o.flip ? -q : q); for (let j = 0; j < w; j++) px(c, x + Math.cos(th) * (R - j), y + Math.sin(th) * (R - j) * .75, j === 0 ? '#ffffff' : u > .6 ? '#b8b4a8' : '#f0e8c8'); } } },
  spark: { len: 300, d(c, o, x, y, u) { if (u < .3) { px(c, x - 3, y, '#fff6c8', 7, 1); px(c, x, y - 3, '#fff6c8', 1, 7); px(c, x - 1, y - 1, '#ffffff', 3, 3); } for (let i = 0; i < 9; i++) { const a = rnd(i, o.seed) * TAU, v = 7 + rnd(i, 3) * 9, r = v * u; if (u > .5 + rnd(i, 5) * .5) continue; const X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r * .8 + u * u * 8; px(c, X, Y, u < .4 ? '#fff2a8' : '#f09a3c', u < .35 ? 2 : 1, 1); } } },
  dust: { len: 520, d(c, o, x, y, u) { for (let i = 0; i < 8; i++) { const a = (i / 8 + rnd(i, 1) * .1) * TAU, r = (o.r || 12) * (.3 + u * .9), s = (1.3 - u) * 3.4 * (.6 + rnd(i, 2) * .6); if (s > 1.4) puff(c, x + Math.cos(a) * r, y + Math.sin(a) * r * .4 - u * 4 * rnd(i, 4), s, o.color || DUST, .8 * (1 - u * .6)); } } },
  charge: { len: 600, loop: 1, d(c, o, x, y, u) { const a = HDG[(o.dir | 0) % 6]; for (let i = 0; i < 6; i++) { const k = (u + i / 6) % 1, r = 4 + k * 16, s = (1 - k) * 3; if (s > 1.4) puff(c, x - Math.cos(a) * r + (rnd(i, 1) - .5) * 16, y - Math.sin(a) * r * .5 + (rnd(i, 2) - .5) * 8 - k * 3, s, o.color || DUST, .7 * (1 - k)); } } },
  blood: { len: 9000, hold: 1, d(c, o, x, y, u, t) { const g = Math.min(1, t / 260); c.globalAlpha = .62; for (let i = 0; i < 6; i++) { const a = rnd(i, o.seed) * TAU, r = (1 + rnd(i, (o.seed | 0) + 2) * 5) * g; px(c, x + Math.cos(a) * r, y + Math.sin(a) * r * .5, i % 3 ? '#6a1e20' : '#84282a', i < 3 ? 3 : 1, i < 2 ? 2 : 1); } c.globalAlpha = 1; } },
  hitmark: { len: 260, d(c, o, x, y, u) { for (let i = 0; i < 5; i++) { const a = -2.4 + i * .42, r = 2 + u * 9; px(c, x + Math.cos(a) * r, y + Math.sin(a) * r + u * u * 10, '#8c2c2c', u < .5 ? 2 : 1, 1); } } },
  splash: { len: 480, d(c, o, x, y, u) { const R = 3 + u * 9; for (let a = 0; a < TAU; a += .22) if (rnd(Math.round(a * 10), 1) > u * .7) px(c, x + Math.cos(a) * R, y + Math.sin(a) * R * .45, '#a8d0dc', 1, 1); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, h = (6 + rnd(i, 2) * 7) * 4 * u * (1 - u); if (u < .92) px(c, x + Math.cos(a) * u * 8, y + Math.sin(a) * u * 4 - h, i % 2 ? '#e8f6fa' : '#8cc0d0', 1, u < .5 ? 2 : 1); } } },
  wade: { len: 900, loop: 1, d(c, o, x, y, u) { for (const k of [u, (u + .5) % 1]) { const R = 4 + k * 5; c.globalAlpha = .8 * (1 - k); for (let a = 0; a < TAU; a += .3) px(c, x + Math.cos(a) * R, y + Math.sin(a) * R * .4, '#b4dce4', 2, 1); } c.globalAlpha = 1; } },
  fire: { len: 800, loop: 1, d(c, o, x, y, u) { const s = clamp(o.size === undefined ? 1 : o.size, 0, 2) | 0, f = FL[s], i = Math.floor(u * f.N) % f.N; blit(c, bake('fire' + s, f.W, f.H, f.N, i, f.fn), x, y, 1); if (s) FXD.embers.d(c, { size: s, seed: o.seed }, x, y - f.H * .5, u); } },
  smoke: { len: 3200, loop: 1, d(c, o, x, y, u) { const N = 9, H = o.h || 60, w = o.wind === undefined ? 14 : o.wind; for (let i = 0; i < N; i++) { const k = (u + i / N) % 1, s = 2 + k * (o.size === undefined ? 5 : 3 + o.size * 3); puff(c, x + w * k * k + Math.sin(k * 6 + i) * 2, y - k * H, s, i % 3 ? '#8a868c' : '#66626c', .72 * Math.min(1, k * 6) * (1 - k)); } } },
  embers: { len: 1600, loop: 1, d(c, o, x, y, u) { const n = 4 + (o.size || 1) * 3; for (let i = 0; i < n; i++) { const k = (u + rnd(i, 1)) % 1, X = x + (rnd(i, 2) - .5) * 10 * (o.size || 1) + Math.sin(k * 7 + i) * 3; px(c, X, y - k * (18 + 10 * (o.size || 1)), k < .5 ? '#ffd070' : k < .8 ? '#f07a2c' : '#8c3420'); } } },
  spell: { len: 620, d(c, o, x, y, u) { const q = hex(o.color || '#96d8ff'), hi = Cx(...mix(q, [255, 255, 255], .7).map(Math.round)), md = Cx(...q), lo = Cx(...mix(q, [40, 20, 90], .5).map(Math.round)), R = o.r || 24; if (u < .3) { const r = Math.round(u / .3 * 7); puff(c, x, y - 6, r + 2, o.color || '#96d8ff', .9); puff(c, x, y - 6, Math.max(1, r - 1), '#ffffff', 1); } const e = 1 - Math.pow(1 - u, 2); for (let k = 0; k < 28; k++) { const a = k / 28 * TAU, r = R * e, col = u < .35 ? hi : u < .7 ? md : lo; if (rnd(k, 1) < (u - .5) * 2) continue; px(c, x + Math.cos(a) * r, y - 3 + Math.sin(a) * r * .5, col, 2, u < .5 ? 2 : 1); } for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + .3, r0 = R * e * .45, r1 = R * e * .8; if (u < .6) pline(c, x + Math.cos(a) * r0, y - 5 + Math.sin(a) * r0 * .5 - u * 8, x + Math.cos(a) * r1, y - 5 + Math.sin(a) * r1 * .5 - u * 12, k % 2 ? hi : md); } } },
  bolt: { len: 360, d(c, o, x, y, u) { const col = o.color || '#96d8ff'; for (let i = 5; i >= 0; i--) { const k = Math.max(0, u - i * .045), X = x + (o.dx || 0) * k, Y = y + (o.dy || 0) * k - Math.sin(k * Math.PI) * 6; puff(c, X, Y, 4 - i * .6, i ? col : '#ffffff', 1 - i * .15); } } },
  ward: { len: 1600, loop: 1, d(c, o, x, y, u) { const W = o.w || 32, H = 20, q = hex(o.color || '#f0cc78'); for (let i = 0; i < 60; i++) { const a = i / 60 * TAU, X = x + Math.cos(a) * W, Y = y + Math.sin(a) * H * .95, g = .5 + .5 * Math.sin(a * 3 - u * TAU * 2), hgt = Math.round(3 + g * 9); c.globalAlpha = .16 + g * .3; px(c, X, Y - hgt, Cx(...q), 2, hgt); c.globalAlpha = .5 + g * .5; px(c, X, Y - hgt, g > .8 ? '#fffbe0' : Cx(...q), 2, 1); px(c, X, Y, Cx(...q), 2, 1); } c.globalAlpha = 1; } },
  heal: { len: 1100, d(c, o, x, y, u) { c.globalAlpha = .5 * Math.sin(u * Math.PI); for (let a = 0; a < TAU; a += .16) px(c, x + Math.cos(a) * 9, y + Math.sin(a) * 4, '#a8f0a0', 2, 1); c.globalAlpha = 1; for (let i = 0; i < 9; i++) { const k = u * 1.5 - i * .06; if (k < 0 || k > 1) continue; const X = x + (rnd(i, 1) - .5) * 16, Y = y - k * 22, b = k < .7 ? '#c8ffb8' : '#6cc070'; const w = Math.round(Math.sin(k * 9 + i)); px(c, X + w, Y - 2, b, 1, 2); px(c, X + w, Y, b, 2, 2); if (k < .5) px(c, X + w, Y, '#ffffff'); } } },
  rocks: { len: 1000, d(c, o, x, y, u) { for (let i = 0; i < 7; i++) { const st = rnd(i, 1) * .35, k = (u - st) / .4, X = x + (rnd(i, 2) - .5) * 46, Y = y + (rnd(i, 3) - .5) * 26, s = 3 + Math.floor(rnd(i, 4) * 4); if (k < 0) continue; if (k < 1) { c.globalAlpha = .3; px(c, X - s, Y, '#14101a', s * 2, 2); c.globalAlpha = 1; const yy = Y - (1 - k * k) * 90; rock(c, X, yy, s); } else { rock(c, X, Y - Math.max(0, Math.sin(Math.min(1, (k - 1) * 2.4) * Math.PI)) * 5, s); const d = (k - 1) * .8; if (d < 1) for (let j = 0; j < 4; j++) puff(c, X + (j - 1.5) * (3 + d * 8), Y - d * 4, (1 - d) * 3.4, '#8f8a84', .75 * (1 - d)); } } } },
  shaken: { len: 1200, loop: 1, d(c, o, x, y, u) { const b = Math.round(Math.sin(u * TAU) * 1), j = Math.sin(u * TAU * 6) > 0 ? 1 : 0; const X = Math.round(x) + j, Y = Math.round(y) + b; px(c, X - 4, Y - 11, '#1a1216', 9, 11); px(c, X - 3, Y - 12, '#1a1216', 7, 13); px(c, X - 3, Y - 10, '#e8c25a', 7, 9); px(c, X - 2, Y - 11, '#e8c25a', 5, 11); px(c, X - 1, Y - 9, '#3a2030', 3, 5); px(c, X - 1, Y - 3, '#3a2030', 3, 2); px(c, X - 8, Y - 8 + j * 2, '#e8c25a', 2, 1); px(c, X + 7, Y - 6 - j * 2, '#e8c25a', 2, 1); } },
  banner: { len: 900, loop: 1, d(c, o, x, y, u) { const q = hex(o.color || o.team || 'player'), i = Math.floor(u * 8), key = 'ban' + q.join(), W = 22, H = 34; blit(c, bake(key, W * 2, H, 8, i, (X, Y, uu) => { if (X === 0) return Y > 32 ? [240, 200, 100] : Y % 7 === 0 ? [92, 64, 42] : [138, 100, 64]; if (X === -1 || X === 1 && Y < 17) return [20, 14, 18]; const k = X / 19; if (X < 1 || k > 1) return null; const w = Math.sin(k * 5 - uu * TAU) * k * 2.4, top = 32 - w - k * 1.5, bot = 18 - w + k * 2 + (k > .75 ? Math.abs(Y - 25 + w) < (k - .75) * 14 ? 99 : 0 : 0); if (Y > top + 1 || Y < bot - 1) return null; if (Y > top || Y < bot || X === 19) return [20, 14, 18]; const sh = Math.cos(k * 5 - uu * TAU), v = sh > .5 ? 1.22 : sh < -.5 ? .7 : 1; const mid = Math.abs(Y - (top + bot) / 2) < 1.6 && k > .2 && k < .62; const cc = mid ? [238, 214, 150] : q; return cc.map(z => Math.min(255, z * v)); }), x, y, 1); } },
  rally: { len: 700, d(c, o, x, y, u) { const R = 8 + u * 34, q = hex(o.color || '#ffd870'); c.globalAlpha = 1 - u; for (let a = 0; a < TAU; a += .07) px(c, x + Math.cos(a) * R, y + Math.sin(a) * R * .56, Cx(...q), 2, u < .4 ? 2 : 1); c.globalAlpha = 1; } },
  silk: { len: 5000, hold: 1, d(c, o, x, y, u, t) { const g = Math.min(1, t / 240); for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, r = (14 + rnd(i, 1) * 8) * g; pline(c, x, y - 4, x + Math.cos(a) * r, y + Math.sin(a) * r * .5, i % 2 ? '#d8d4e4' : '#a8a4bc'); } for (const k of [.4, .75]) for (let a = 0; a < TAU; a += .16) px(c, x + Math.cos(a) * 17 * k * g, y - 2 + Math.sin(a) * 8.5 * k * g, '#c8c4d8'); } }
};
function rock(c, x, y, s) { const v = Math.round(x) & 3, k = Math.round(s); const r = cached('rock|' + k + '|' + v, () => { const W = k * 2 + 5, M = k + 2, d = new Uint8ClampedArray(W * W * 4), rad = a => k * (.82 + .2 * Math.sin(a * 3 + v * 2) + .12 * Math.sin(a * 5 + v)), ins = (X, Y) => { const a = Math.atan2(Y, X); return Math.hypot(X, Y * 1.15) <= rad(a); }; for (let Y = -M; Y <= M; Y++) for (let X = -M; X <= M; X++) { const o = ((Y + M) * W + X + M) * 4; let q = null; if (ins(X, Y)) { const l = -X * .6 - Y + (X > Y * .4 + 1 ? -k * .5 : 0); q = l > k * .35 ? [184, 180, 170] : l > -k * .5 ? [138, 134, 130] : [94, 90, 94]; } else if (ins(X - 1, Y) || ins(X + 1, Y) || ins(X, Y - 1) || ins(X, Y + 1)) q = [26, 20, 24]; if (q) { d[o] = q[0]; d[o + 1] = q[1]; d[o + 2] = q[2]; d[o + 3] = 255; } } return { w: W, h: W, ox: M, oy: M + k - 1, data: d }; }); blit(c, r, x, y, 1); }
FXD.shimmer = FXD.ward; FXD.burst = FXD.spell;
const fxLen = k => FXD[k] ? FXD[k].len : 0;
/* o: {kind, t, ...}. One-shot effects draw nothing after their length and return false. */
function fx(ctx, o, x, y) { const F = FXD[o.kind]; if (!F) return false; let t = (o.t || 0) , L = o.dur || F.len; if (t < 0) return true; if (F.loop) t = (t + (o.seed ? h32(seedOf(o.seed)) % L : 0)) % L; else if (t >= L && !F.hold) return false; ctx.imageSmoothingEnabled = false; F.d(ctx, o, x, y, Math.min(1, t / L), t); return true; }
/* ---------- loading ---------- */
function load() { return Promise.resolve(root.BKUnits); }
/* list: [{kind,race,tier,team,seed,anims?,dirs?}]; draws the frames ahead in small slices so nothing hitches */
function prewarm(list, budget) {
  const Q = []; for (const o of list) { const k = kindOf(o.kind); for (const a of o.anims || ['idle', 'walk', 'attack', 'special', 'hurt', 'block', 'die', 'dead']) { const an = animOf(k, a); for (const d of o.dirs || [0, 1, 2, 3, 4, 5]) for (let f = 0; f < AN[k][an].fr.length; f++) Q.push([o, an, d, f]); } }
  return new Promise(res => { const go = () => { const t = now(); while (Q.length && now() - t < (budget || 6)) { const [o, a, d, f] = Q.shift(); const s = resolve({ ...o, anim: a, dir: d, t: 0 }); s.anim = a; s.frame = f; sprite(s); } if (Q.length) setTimeout(go, 0); else res(cache.size); }; go(); });
}

root.BKUnits = { draw, portrait, COLORS, teamColors, colorDist, fx, drawGroup, groupItems, layout, shadow, len, hitAt, groupHitAt, groupLen, load, prewarm, raster, fxLen, FX: Object.keys(FXD), KINDS: Object.fromEntries([...Object.entries(KINDS), ...Object.entries(BEASTS)].map(([k, v]) => [k, { name: v.name, beast: !!BEASTS[k], size: v.size || 'man', rank: v.rank, variants: v.variants || 1 }])), RACES: Object.keys(RACES), TEAMS, ANIMS: AN, stats, _cache: () => ({ frames: cache.size, pages: pages.length, ...stats }), clear() { cache.clear(); pages = []; for (const k in PACE) delete PACE[k]; } };
if (typeof module !== 'undefined' && module.exports) module.exports = root.BKUnits;
})(typeof window !== 'undefined' ? window : globalThis);
