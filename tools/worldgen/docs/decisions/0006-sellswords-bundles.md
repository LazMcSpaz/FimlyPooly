# 0006: Each generator change ships to Sellswords as a new bundle
Status: inherited · Date: 2026-12-18

## Decision
Sellswords packs the sim into numbered bundles (sim.bundle.js, sim2 ... sim6). A save records which rules version it began on and replays on that bundle forever. A generator change that alters worlds goes to the game as a new bundle and a new rules number; old bundles are never rebuilt.

## Why (plain English)
Old saves replay the world from the seed. If the generator under them changed, they would load a different world.

## What we gave up
Every shipped generator version stays in the game's files.

## Rule for agents
Never rebuild an existing bundle. Batch world-changing generator work and ship it as one new bundle (see tools/history/game).
