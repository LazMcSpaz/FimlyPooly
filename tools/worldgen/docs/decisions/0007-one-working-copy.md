# 0007: The repo is the only working copy
Status: accepted · Date: 2026-12-18

## Decision
The generator is edited in one place: `tools/worldgen/` in the FimlyPooly repo. Copies elsewhere (the flat copy in tools/history, and folders outside the repo) are retired by the cleanup plan.

## Why (plain English)
Five copies exist today and they already differ. A fix made in one copy silently misses the others, which is part of why fixes have felt like duct tape.

## What we gave up
Nothing; the copies were kept in step by hand.

## Rule for agents
Edit only tools/worldgen. Until the cleanup task that retires the copies is done, any change to tools/worldgen must also be copied to tools/history (and the outside working folders) in the same session.
