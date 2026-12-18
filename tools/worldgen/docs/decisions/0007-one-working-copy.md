# 0007: The repo is the only working copy
Status: accepted · Date: 2026-12-18

## Decision
The generator is edited in one place: `tools/worldgen/` in the FimlyPooly repo. Copies elsewhere (the flat copy in tools/history, and folders outside the repo) are retired by the cleanup plan.

## Why (plain English)
Five copies exist today and they already differ. A fix made in one copy silently misses the others, which is part of why fixes have felt like duct tape.

## What we gave up
Nothing; the copies were kept in step by hand.

## Rule for agents
Edit only tools/worldgen. Never make a copy of a generator file somewhere else; anything that needs the generator finds it here (Sellswords uses tools/history/game/genpath.js). Done 2026-12-18: the flat copy in tools/history was removed, and the old working folders outside the repo now point here.
