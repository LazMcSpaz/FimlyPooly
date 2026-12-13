// Builds ui/port/portraits.png: one row of 56 px pixel portraits per group (people + sex + kind).
// Groups: RM RF QM QF QP (priestesses) HM HF, and armoured QMa HMa. Ṭaḍoro have none yet (the UI draws a silhouette).
const P = require('/root/.claude/skills/synced/9f6b0cf9-ba83-47f9-93ac-a0cb63e27cb6_c8f52afe-14b0-4451-8572-74a15055a11a/codixel/core/pixel.js');
const { execSync } = require('child_process'); const fs = require('fs');
const D = '/home/claude/game/portraits/', S = 56;
// the background is cut away first (ui/port/cutbg.py), so the game can paint a colour behind each face
const pngG = (f, cols, rows) => { const o = '/tmp/atlasg_' + f.replace(/\W/g, '_') + '.png'; execSync(`python3 /home/claude/game/ui/port/cutbg_gray.py '${f}' '${o}' ${cols} ${rows}`); return P.load(o); };
const png = (f, cols, rows) => { const o = '/tmp/atlas_' + f.replace(/\W/g, '_') + '.png'; execSync(`python3 /home/claude/game/ui/port/cutbg.py '${f}' '${o}' ${cols} ${rows}`); return P.load(o); };
// after shrinking, clear pale warm pixels left on the outline (leftover cream)
function defringe(b) { const o = b.scaled ? b : b; const kill = [];
  for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) { const c = b.get(x, y); if (!c || (c >>> 24) === 0 && c === 0) continue;
    const r = c & 255, g = (c >> 8) & 255, bl = (c >> 16) & 255, a = c >>> 24; if (!a) continue;
    const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const n = b.get(x + dx, y + dy); return !n || (n >>> 24) === 0; });
    if (edge && Math.min(r, g, bl) > 175 && r - bl >= 8 && Math.max(r, g, bl) - Math.min(r, g, bl) < 60) kill.push([x, y]); }
  for (const [x, y] of kill) b.pset(x, y, 0); return b; }
function cut(file, cols, rows, grey) { const src = grey ? pngG(file, cols, rows) : png(file, cols, rows); const cw = src.w / cols, ch = src.h / rows, side = Math.round(Math.min(cw, ch) * 0.94); const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const x = Math.round(c * cw + (cw - side) / 2), y = Math.round(r * ch + (ch - side) / 2);
    const q = P.quantize(P.crop(src, x, y, side, side), 24, { dither: true }).buf; out.push(defringe(P.cleanup(P.resize(q, S, { mode: true }), { tol: 20 }))); } return out; }
const G = {
  RM: [...cut('/mnt/user-data/outputs/roduro_men_sheet_01.jpg', 4, 4), ...cut('/mnt/user-data/outputs/roduro_men_husky_01.jpg', 4, 4)],
  RF: cut(D + 'roduro_women_8_04.jpg', 4, 2),
  QM: cut(D + 'qotiro_men_8_03_cool.jpg', 4, 2), QF: cut(D + 'qotiro_women_8_02.jpg', 4, 2), QP: cut(D + 'qotiro_priestesses_4_02.jpg', 2, 2),
  HM: cut(D + 'horaro_men_8_03.jpg', 4, 2), HF: cut(D + 'horaro_women_8.jpg', 4, 2),
  TM: cut(D + 'tadoro_men_8.jpg', 4, 2), TF: cut(D + 'tadoro_women_8.jpg', 4, 2),
  QMa: cut(D + 'qotiro_men_8_armor_cool.jpg', 4, 2), HMa: cut(D + 'horaro_men_8_armor_final.jpg', 4, 2), TMa: cut(D + 'tadoro_men_8_armor.jpg', 4, 2),
  RN: cut('/home/claude/noble/roduro_nobles_01.jpg', 4, 2), QN: cut('/home/claude/noble/qotiro_nobles_01.jpg', 4, 2), HN: cut('/home/claude/noble/horaro_nobles_01.jpg', 4, 2), TN: cut('/home/claude/noble/tadoro_nobles_01.jpg', 4, 2),
  U: (() => { const Q = '/home/claude/uniq/'; const r1 = cut(Q + 'unique_recruits_01.jpg', 4, 2, 1), fx = cut(Q + 'fix_automaton_knight_02.jpg', 2, 1, 1); return [...cut(Q + 'roduro_uniques_01.jpg', 2, 2, 1), ...cut(Q + 'qotiro_uniques_01.jpg', 2, 2, 1), ...cut(Q + 'horaro_uniques_01.jpg', 2, 2, 1), ...cut(Q + 'tadoro_uniques_02.jpg', 2, 2, 1), fx[0], r1[1], r1[2], r1[3], r1[4], fx[1], r1[6], r1[7]]; })() };
const keys = Object.keys(G), COLS = 8; let row = 0; const idx = {};
for (const k of keys) { idx[k] = [row, G[k].length]; row += Math.ceil(G[k].length / COLS); }
const A = new P.Buf(COLS * S, row * S);
keys.forEach(k => G[k].forEach((b, i) => { const ox = (i % COLS) * S, oy = (idx[k][0] + Math.floor(i / COLS)) * S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) A.pset(ox + x, oy + y, b.get(x, y)); }));
P.save(A, '/home/claude/game/ui/port/portraits.png'); execSync(`python3 /home/claude/game/ui/port/clean_uq.py /home/claude/game/ui/port/portraits.png ${idx.U[0]} 12`); execSync(`python3 /home/claude/game/ui/port/clean_uq.py /home/claude/game/ui/port/portraits.png ${idx.TN[0]} 1`);   /* hand-clean: loose strands on the Tadoro wizard */ fs.writeFileSync('/home/claude/game/ui/port/portraits.json', JSON.stringify({ size: S, cols: COLS, rows: row, groups: idx }));
console.log(JSON.stringify(idx), A.w, A.h);
