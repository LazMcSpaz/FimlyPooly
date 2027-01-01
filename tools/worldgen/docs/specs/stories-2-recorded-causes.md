# Spec: recorded causes (stage 2 of "Histories that read as stories")
## What it does (plain English, for the owner)
Many large events had their reason written in words, or plainly visible in the record, but were never linked to it. Once a history is over, those links are filled in, so a killing leads back to the heir who was named and a league leads back to the host it was raised against.
## Done when
`harness/same_events.js` gives the same fingerprint before and after on seeds 1-8. Fewer large events stand alone. Every new link can be pointed at in the record: same person, place or thing, in the right order.
## Same-world or world-changing?
Same world. `peoplesim/causes.js` runs after the last tick. It stores `cause` and `linked` ('because' or 'after') and never rolls dice. The engine modules that read causes while the history runs (sim.js, goals_reasons, goals_watch, routine, goals_hooks) never see the new links during the run; the exported hooks do.
## Modules touched
`causes.js` (new: finds the links), `sim.js` (one line), `chains.js` (says them), `words_more.js` (one phrase), `harness/same_events.js` (new).
## Standards and decisions that apply
No match, no link. A grudge is linked only to a harm that the person knew of, done to them or their close kin. Causes are never guessed to raise a figure.
## Out of scope
Events with no reason anywhere in the record (why someone wants to leave a marriage, why a bridge is begun): those need the new loop in stage 3. Playing worlds live in the game (stage 6).
