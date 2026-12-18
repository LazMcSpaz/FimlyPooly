# People sim: layer 2, reasons (2026-12-07)

Laz's direction: outcomes the sim settles with a dice roll should get a reason, invented where needed, while the sim itself stays coherent.

## What it does
- **Reasons for chance outcomes.** Each line where luck decided things gets a short clause after a colon:
  - fights: sieges, towns taken against the odds, raids, cattle raids, attacks on a person, seizures, rescues, thefts;
  - beasts: hunts, slaying attempts, champions who fail;
  - refusals: claims, peace offers, grain, apologies, protection, an arbiter's ruling.
- **Who spoke.** A council's "82% agreed" becomes "Rugeqa of the Deep-Wall House spoke for it and most of the council agreed; Dugeke wanted peace with the Seated Houses." The speakers are the most influential members of the winning bloc and of the strongest rival bloc. They're named once per decision.

## Rules that keep it coherent
1. **It never changes the history.** Layer 2 only adds two fields to the log (`r2`, `voice`) and draws from its own dice.
   - Check: the same seed with and without layer 2 gives an identical log.
   - The check was shown to fail when layer 2 was made to draw from the sim's dice.
2. **A true reason comes first.** It's read from the world at that moment:
   - walls;
   - numbers on each side, and allies;
   - winter;
   - stores and treasury;
   - a legend's companions at their side;
   - armed retainers;
   - an open wrong the other side still owes for;
   - a town lost to them;
   - the leader's values (honour, mercy, respect for law).
3. **An invented reason is used only when no true one fits.**
   - It's a small local detail: a forced gate, a lost trail, a guide who led them astray, a servant who cried out.
   - It never creates a person, place, death or debt.
   - Weather details only appear in a season that fits.
   - The same detail isn't reused for the same side within 40 years.
4. **Every reason is labelled in the log** as `real: true` or `real: false`, so the games can tell what the sim knows from what was made up.
5. **Lines that already explain themselves get no reason:**
   - "was warned", "already on guard", "saying it had…";
   - a siege or taking that a common soldier's deed already explains.

## Coverage (15 seeds)
- About 1,180 shown chance outcomes got a reason: 70% true, 30% invented.
- Champions who succeed or die, and towns taken by the stronger side, need none.

## Layer 1 fixes in the same pass (from the reviewer)
- Raids no longer "carry off 0 coin".
- An event that a later line answers or claims for is never thinned, so every "answering…" points at a line the reader has seen (0 misses in the check).
- A repeated incident between the same pair reads "Again at…".
- A champion hired again for the same lesser beast is thinned.
- An open killer of their own side is cast out by the leader.
- A death goes quiet if the reader never met the person.

## Possible next steps
- Reasons that grow into threads, such as a guide who led a raid astray being blamed later.
- The same reasons on the front page.
