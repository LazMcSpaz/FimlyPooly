# Grading histories as stories
Laz isn't the test for every batch. A fresh reviewer, who has seen neither the code nor earlier grades, scores a random sample against this page. Written 2027-01-01, before stage 3, so the bar can't drift to fit the results. Change the bar only with a decision record.

## Gate: does it make sense?
Fail the account outright (score 0) if any of these holds. Quote the sentence.
- It contradicts itself, or someone acts after dying or before they could know.
- A reader can't tell who someone is or why they are in it.
- An event happens that the others don't explain, and the text doesn't own up to it.

## Score each account 0, 1 or 2
| | 0 | 1 | 2 |
|---|---|---|---|
| **Want** | nobody wants anything | a want can be guessed | it is plain who wants what |
| **Reason** | none given | a stock reason that would fit anyone | comes from this person's own life, and it matters what they stand to lose |
| **Struggle** | things just happen | someone or something is in the way | they choose how to go about it, and a setback changes what they try |
| **Cost** | nothing changes | something is lost or gained | it changes lives or ties, and someone pays |
| **Ending** | it just stops | it ends | it is settled, or left open in a way that makes you want to know |
| **Interest** | I'd skip it | I'd read it | I'd retell it to a friend |

9-12 is a **story**, 6-8 is **nearly**, 0-5 is a **list of events**.

## Score the batch for variety, 0 to 3
0: the same story with new names. 1: two or three shapes. 2: mostly different. 3: different wants, people, ways and endings. Name every pair that is the same story twice.

## The bar for keeping a change
- Accounts are drawn by `harness/story_sample.js`, never picked by hand, with old and new versions mixed and unlabelled.
- New accounts average at least 2 points above the old ones, at least half are stories, and no more than one in ten fails the gate.
- Variety is at least 2.

## Before any reviewer
`harness/want_check.js` runs on every world: it looks for contradictions reviewers have already caught once. Each new kind a reviewer finds is added there.

## Small batches
One goal at a time, three worlds, one grading round of about 12 accounts. Under the bar: fix what the reviewer named and grade once more with a fresh reviewer. Still under: stop, write down why, and try a different approach. Only what passes goes to eight worlds and then to main.
