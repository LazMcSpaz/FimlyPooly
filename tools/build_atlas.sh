#!/bin/sh
# Rebuild the game's sprite atlas: the original hand-made sprites, then roofs, ground textures and props, then top-down trees and tents.
# Usage: tools/build_atlas.sh  (from the repo root). The originals are kept in tools/atlas_base.png / atlas_base.json.
set -e
cd "$(dirname "$0")/.."
cp tools/atlas_base.png public/roads/art/atlas.png
cp tools/atlas_base.json public/roads/art/atlas.json
python3 tools/roofs.py public/roads
python3 tools/textures.py public/roads
python3 tools/topdown.py public/roads
