// The island's land as one letter per cell (capital where a river runs), for paths and the pixel map.
const fs = require('fs'), path = require('path');
module.exports = function land() {
  const M = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'worldmap', 'map.json'), 'utf8')), N = M.N;
  const L = { sea: 'w', shallows: 'v', plains: 'p', hills: 'h', forest: 'f', mountain: 'm', bog: 'b', rocky: 'r', lake: 'l', snow: 's', islet: 'i' };
  const rows = []; for (let y = 0; y < N; y++) { let r = ''; for (let x = 0; x < N; x++) { const c = y * N + x, ch = L[M.B[c]] || 'p'; r += M.river[c] && !'wvl'.includes(ch) ? ch.toUpperCase() : ch; } rows.push(r); }
  return { x0: 0, y0: 0, cell: 1, rows }; // the sim places towns in cell coordinates
};
