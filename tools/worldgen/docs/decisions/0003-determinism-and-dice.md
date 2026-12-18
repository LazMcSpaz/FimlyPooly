# 0003: Same seed, same world; every module rolls its own dice
Status: accepted · Date: 2026-12-18

## Decision
A seed must always give exactly the same world, on a computer and in the browser. Randomness comes only from seeded dice. Each module keeps its own dice, seeded from the world seed and a number unique to that module. `Math.random` is never used. The engine's shared `rnd` stays for the engine and for older modules until the cleanup plan moves them.

## Why (plain English)
Sellswords saves only the player's choices and replays the world from the seed, so a world that changed between runs would break saves. Own dice also keep a change in one module from reshuffling every other part of the world.

## What we gave up
Nothing important.

## Rule for agents
New modules use their own dice (see peoplesim/CLAUDE.md for the pattern). Never use Math.random. After any change, run the same seed twice and confirm the timelines are identical.
