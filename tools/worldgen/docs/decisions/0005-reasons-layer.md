# 0005: Reasons are added on top and never change the history
Status: inherited · Date: 2026-12-18 (from the layer 2 design of 2026-12-07)

## Decision
goals_9zz_reasons.js gives luck-decided outcomes a short reason, and names who spoke in a council. It wraps `fact()`, adds only the fields `r2` and `voice`, and uses its own dice. A true reason from the world (walls, numbers, winter) always comes first; an invented one is a small local detail that creates no person, place or event.

## Why (plain English)
The owner wants every outcome to read as caused, while the history itself stays the same with or without the reasons.

## What we gave up
Nothing; it is a separate layer.

## Rule for agents
The same seed with and without the reasons layer must give the same history (a `NOREASONS=1` switch to test this comes with cleanup task 10; until then the siege module breaks this rule). Code that needs a reason reads it from the fact's fields, never by pattern-matching the reason's wording (the siege module does this today; see the cleanup plan).
