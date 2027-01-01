# Spec: readable links (stage 1 of "Histories that read as stories")
## What it does (plain English, for the owner)
Every chain of linked events can be told as a short story that makes sense by itself: one name per person, who they are to each other, the reason where the record has one, and how it stands at the end.
## Done when
`peoplesim/out/chains_N.md` holds one paragraph per chain. A reader who has not seen the code can say who wanted what and who the people are to each other. Lines in the timeline use the name a person had at the time.
## Same-world or world-changing?
Same world. Only wording changes: `harness/words_free.js` gives the same fingerprint before and after on seeds 1-8.
## Modules touched
`names.js` (new: names at the time), `chains.js` (new: tells a chain), `words.js` (short names read names.js), `sim.js` (writes the file).
## Standards and decisions that apply
Nothing invented: kinship, houses, grudges and reasons all come from the record. Hidden causes are never named. No dice.
## Out of scope
New causes (stage 2), new wants and choices (stage 3), magic (stage 4), showing chains in Sellswords (stage 6).
