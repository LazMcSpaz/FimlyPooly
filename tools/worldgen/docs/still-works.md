# Still works?

Run this after any change that touches what the generator does. Part 1 is run by an agent; part 2 is for Laz.

## Part 1: the agent runs these (from tools/worldgen)
1. `cd worldmap && node broad.js 3`: it finishes and writes `out/world300_3.json`.
2. `cd ../peoplesim && BROAD=1 WATCH=1 node sim.js 3`: it prints a line like "seed 3: … facts, … alive".
3. `node coherence.js 3`: it says "0 problems".
4. Repeat steps 1–3 for seeds 4 and 8. Then run the same seed twice and confirm the two timelines are identical (same seed, same world).
5. Read the front page and fifty random lines of `out/timeline_3.md`. Nothing should contradict itself, repeat word for word, or mention a real-world animal or crop.

## Part 2: Laz checks
6. Open Sellswords, start a new game on The Oath-Lands, and read the world's description. It should make sense.
7. Load an older save. It should open where you left it.

Known issues on 2026-12-18: none found yet.
