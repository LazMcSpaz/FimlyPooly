# 0001: Plain JavaScript on Node.js, no packages
Status: inherited · Date: 2026-12-18

## Decision
The generator is plain JavaScript run with Node.js. It uses no outside packages. The map pictures use two small Python scripts.

## Why (plain English)
The same code has to run on a computer and inside the Sellswords game in a phone browser. Plain JavaScript does both. With no packages, nothing can break or go stale under it.

## What we gave up
Ready-made libraries for things like random numbers or data tables. They aren't needed at this size.

## Rule for agents
Don't add a package or a build step to the generator. The sim itself must not read or write files or start programs, so it can run in a browser. Only the run scripts around it may (sim.js's file output is the one existing exception; see the cleanup plan).
