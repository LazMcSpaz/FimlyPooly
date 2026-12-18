#!/usr/bin/env bash
# Decision 0005: the reasons layer never changes history. Runs each seed with and without it (NOREASONS=1)
# and compares the logs with the layer's own fields (r2, voice) removed. Seeds default to 1-8; set SEEDS="3 4".
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SEEDS="${SEEDS:-1 2 3 4 5 6 7 8}"
TMP="$(mktemp -d)"; trap 'rm -rf "$TMP"' EXIT
[ -f "$ROOT/worldmap/map.json" ] || (cd "$ROOT/worldmap" && node sites.js >/dev/null)
cp -r "$ROOT/peoplesim" "$TMP/a"; cp -r "$ROOT/peoplesim" "$TMP/b"; ln -s "$ROOT/worldmap" "$TMP/worldmap"
bad=0
for s in $SEEDS; do
  (cd "$ROOT/worldmap" && node broad.js "$s" >/dev/null 2>&1)
  (cd "$TMP/a" && BROAD=1 WATCH=1 node sim.js "$s" >/dev/null 2>&1) &
  (cd "$TMP/b" && NOREASONS=1 BROAD=1 WATCH=1 node sim.js "$s" >/dev/null 2>&1) &
  wait
  r=$(node -e '
    const strip = f => { const o = { ...f }; delete o.r2; delete o.voice; return JSON.stringify(o); };
    const A = require(process.argv[1]).map(strip), B = require(process.argv[2]).map(strip);
    const i = A.findIndex((x, k) => x !== B[k]);
    console.log(A.length === B.length && i < 0 ? "same" : "DIFFERENT at fact " + (i < 0 ? Math.min(A.length, B.length) : i));
  ' "$TMP/a/out/log_$s.json" "$TMP/b/out/log_$s.json")
  echo "$s $r"; [ "$r" = same ] || bad=1
done
[ $bad = 0 ] && echo "Reasons layer changes no history." || { echo "The reasons layer changed history."; exit 1; }
