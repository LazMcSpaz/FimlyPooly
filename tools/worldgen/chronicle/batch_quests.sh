#!/bin/bash
# Run the history sim, export, and build history jobs for one seed; write a readable playthrough.
s=$1; D="$(cd "$(dirname "$0")" && pwd)"; cd "$D/../peoplesim" && BROAD=1 node sim.js $s >/dev/null 2>&1 || { echo "seed $s sim failed"; exit 1; }
cd "$D" && node export_history.js $s /tmp/qs/hist$s.json >/dev/null && node export_game.js /tmp/qs/hist$s.json X 200 /tmp/qs/world$s.json >/dev/null && node history_quests.js $s /tmp/qs/world$s.json | sed "s/^/seed $s: /" && node quest_play.js /tmp/qs/world$s.json > /tmp/qs/play$s.txt
