#!/bin/sh
# sh hexbattle/update_art.sh [folder of finished art packs]
# Copies the battle art into hexbattle/art and rebuilds pieces.js from it. Then run ui/build_ui.py.
set -e; H=$(cd "$(dirname "$0")" && pwd); A=${1:-/home/claude/battlekit/out}; mkdir -p "$H/art"; rm -f "$H"/art/*
cp "$A/ground.js" "$A/units.js" "$A/icons.png" "$A/icons.json" "$H/art/"; L=""
for p in nature buildings_roduro buildings_horaro buildings_qotiro buildings_tadoro buildings_common buildings_generic camps props walls; do if [ -f "$A/$p.json" ] && [ -f "$A/$p.png" ]; then cp "$A/$p.json" "$A/$p.png" "$H/art/"; L="$L $H/art/$p.json"; fi; done
# the cart team of escort fights: townsfolk figures and the harnessed cart. Looks only, so they are left out of pieces.js on purpose (a new piece there would change the maps)
for f in villagers.js cartteam.json cartteam.png; do if [ -f "$A/$f" ]; then cp "$A/$f" "$H/art/"; fi; done
node "$H/make_pieces.js" $L; du -sh "$H/art"
