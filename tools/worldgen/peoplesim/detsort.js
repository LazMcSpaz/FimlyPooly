// One sort for every engine. The sim's comparators sometimes draw random numbers, and each JS engine
// calls a comparator in its own order, so the same seed gave different histories in Node and in browsers.
// A plain stable merge sort calls the comparator in a fixed order everywhere.
(function () {
  if (Array.prototype.sort.__det) return;
  const dflt = (a, b) => { const x = String(a), y = String(b); return x < y ? -1 : x > y ? 1 : 0; };
  function msort(cmp) {
    const c = typeof cmp === 'function' ? cmp : dflt; const n = this.length; const vals = []; let und = 0, holes = 0;
    for (let i = 0; i < n; i++) { if (!(i in this)) { holes++; continue; } const v = this[i]; if (v === undefined) und++; else vals.push(v); }
    let a = vals, b = new Array(vals.length);
    for (let w = 1; w < a.length; w *= 2) { for (let lo = 0; lo < a.length; lo += 2 * w) { const mid = Math.min(lo + w, a.length), hi = Math.min(lo + 2 * w, a.length); let i = lo, j = mid, k = lo;
        while (i < mid && j < hi) { const r = +c(a[j], a[i]); if (r < 0) b[k++] = a[j++]; else b[k++] = a[i++]; } while (i < mid) b[k++] = a[i++]; while (j < hi) b[k++] = a[j++];
          } const t = a; a = b; b = t; }
    let k = 0; for (const v of a) this[k++] = v; for (let i = 0; i < und; i++) this[k++] = undefined; for (let i = 0; i < holes; i++) delete this[k++];
    return this; }
  msort.__det = true; Object.defineProperty(Array.prototype, 'sort', { value: msort, writable: true, configurable: true });
})();
