#!/usr/bin/env bash
# Same-world check for changes meant to keep worlds identical.
#   harness/same-worlds.sh --save   before the change: records a fingerprint of each seed's timeline and log
#   harness/same-worlds.sh          after the change: re-runs the seeds and compares
# Seeds default to 1-8; set SEEDS="3 4" to change. Runs two seeds at a time.
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SEEDS="${SEEDS:-1 2 3 4 5 6 7 8}"
OUT="$ROOT/harness/worlds.sha"
[ -f "$ROOT/worldmap/map.json" ] || (cd "$ROOT/worldmap" && node sites.js >/dev/null) || { echo "Could not make worldmap/map.json"; exit 1; }
mkdir -p "$ROOT/worldmap/out" "$ROOT/peoplesim/out"
run() { s=$1
  rm -f "$ROOT/peoplesim/out/timeline_$s.md" "$ROOT/peoplesim/out/log_$s.json"
  (cd "$ROOT/worldmap" && node broad.js "$s" >/dev/null 2>&1) || { echo "$s FAILED in broad.js"; return; }
  (cd "$ROOT/peoplesim" && BROAD=1 WATCH=1 node sim.js "$s" >/dev/null 2>&1) || { echo "$s FAILED in sim.js"; return; }
  echo "$s $(cat "$ROOT/peoplesim/out/timeline_$s.md" "$ROOT/peoplesim/out/log_$s.json" | sha256sum | cut -c1-16)"; }
export -f run; export ROOT
RES=$(printf '%s\n' $SEEDS | xargs -P 2 -I{} bash -c 'run {}' | sort -n)
if echo "$RES" | grep -q FAILED; then echo "$RES"; echo "A seed failed to run; nothing compared."; exit 1; fi
if [ "$1" = "--save" ]; then echo "$RES" > "$OUT"; echo "Saved fingerprints for seeds: $SEEDS"; exit 0; fi
[ -f "$OUT" ] || { echo "No saved fingerprints. Run with --save before the change."; exit 1; }
if diff <(echo "$RES") "$OUT" >/dev/null; then echo "Same worlds: all seeds identical."; else echo "DIFFERENT worlds:"; diff <(echo "$RES") "$OUT" || true; exit 1; fi
