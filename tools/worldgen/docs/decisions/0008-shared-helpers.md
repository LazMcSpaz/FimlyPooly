# 0008: One shared answer for each shared question
Status: accepted · Date: 2026-12-18

## Decision
Questions many modules ask about the world are answered by one shared helper each, kept in `peoplesim/helpers.js` (created by the cleanup plan) and loaded before every goal module:
- is this person married (their spouse exists and is alive); is this person free to act (alive, not captive, not away)
- who leads this house (the leader, alive)
- is this house still standing; who holds this town; which towns are held
- what happened at this place lately (facts by verb, place and years)
- which region a place is in
- which facts are new since a module last looked (a cursor, not a scan of the whole history)
- a module's own seeded dice

## Why (plain English)
Today each module writes its own version of these, and they disagree. Marriage is the clearest case: most code checks only that a spouse is recorded, so the widowed still count as married and can't remarry. One answer per question means one fix reaches everywhere.

## What we gave up
Some modules will change behaviour slightly when they switch to the shared answer, so worlds shift once.

## Rule for agents
Never read raw state for these questions (for example `p.spouse` to mean "married", or `P(f.leader)` to mean "the leader"). Use the helper; if none fits, add one to helpers.js rather than writing a local version. The check script flags the raw patterns it can recognise.
