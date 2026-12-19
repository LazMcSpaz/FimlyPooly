# 0002: Goal modules are loaded inside the engine
Status: inherited · Date: 2026-12-18

## Decision
sim.js reads every module `peoplesim/order.js` lists, in that order, and runs it inside its own scope with `eval`. A module can use the engine's names directly (W, fact, HOOKS, EXT, recipe and so on). Today the files run in alphabetical order, which is why some names look like `goals_watch.js`.

## Why (plain English)
It lets a new layer of the world (herds, laws, sieges) be added as one file without changing the engine. The browser bundle packs the same files, so both run the same code.

## What we gave up
Modules can reach anything, so nothing stops two of them doing the same job differently. Ordering by file name is invisible and fragile.

## Rule for agents
New behaviour goes in a goal module, not in sim.js. A module that must run before or after another says so in its header ("Runs after: ..."). Run order is the list in `peoplesim/order.js` (cleanup task 9, 2026-12-19); file names carry no order.
