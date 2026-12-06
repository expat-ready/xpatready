# FO-12s journey test, reviewer role, round 3 (fresh reviewer), 6 Dec 2026

Head: `b35250bd15f40d43bfe24002f678e7f350ff66a5`. My own isolated copy `fr3fo12` on :4741 (`AI_LIVE=off`, `PLATFORM_IDENTITY=local`), stopped after. Never :4400.

## Journeys (persona · goal · result)
1. **Case Manager · "put this lead into the going-cold follow-up"** (R1.36 clause 1). Done with the keyboard. Enrolled in reads Sent for the person with consent and "Skipped: no consent" for the one without (`j_36` C1, suite BR-3/BR-4). Held.
2. **Case Manager · "email my open leads once, see who is skipped first"** (clause 2). The preview names each skipped person and why. Changed words make Send ask for a new preview. Send opens the results page (`j_36` C2, suite BR-5 to BR-8). Held.
3. **Owner · "switch the follow-up off and stop what is queued"** (clause 3). The dialog says the count first, the messages read "Cancelled: recipe switched off", and nothing stays queued underneath (`j_36` C3). Held.
4. **Owner · "web-form leads go round robin"**: the rule is saved, a nobody-ticked rule is refused, Switch off works, and the catch-all row is read-only (suite BR-9). Held.
5. **Wrong role · Case Officer**: no Message many button, no Settings entries, and the server answers 403; the page says who sets it (suite). Held.
6. **Error · the send's answer is lost or a 5xx** (my probe): the words and Preview are locked, the screen says "could not confirm", Send again makes one send, and Escape, X and the overlay all lead to Sales › Message many. Held.
7. **Recovery · closed while the send is still pending** (my probe, with the breaker's round-3 R3-M1): the list opened by "Close and check" shows no row and no "on its way" note, and Message many on Leads is on again, so a second send is possible. **Failed** (review R3-1).

## Data underneath
* Held send: written once (`auto_bulk_send`, one row).
* Dropped or refused sends: none written.
* Suite underneath checks (outbox, runs, rules): all pass.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All three clauses by screens: `j_36` 27/27, suite 53/53 (strict) |
| Next step obvious | 1 | Add beside what it changes; Send opens the results; "Close and check" names where it goes |
| Plain words | 1 | Refusals in the server's words; role words on 403; the "To:" line says which list |
| Feedback and state | 1 | Busy, stale, locked and could-not-confirm states are all said |
| Correct data | ½ | P1 (the preview key leaves out the people, server) is still open, and so is R3-1 (a second send after a close while pending) |
| Error recovery | ½ | A lost answer or a 5xx recovers in place; a close while pending leads to a check page that cannot show the send (R3-1) |
| Accessibility and screen sizes | 1 | axe clean at 375/1024/1440 (suite); keyboard path; 0 px sideways at 200 % zoom (round 1) |
| Speed | 1 | Under budget in the suite runs |
| Visual quality | 1 | Team look, one primary per panel (`screenshots/fo12s-*-1440.png`) |
| Trust and sources | 1 | Sample labels; every skipped person named; no AI |

**Score: 9 / 10, Pass** (no 0). Most valuable fix first: R3-1 (keep the unconfirmed click above the dialog, so the list and the Leads button say a send is being answered); then the FO-12c key row (P1).

## Could not test
* A real screen reader.
* An intended user's unaided walk (D17/D20, founder).
* A real long SENDING send (the local adapter finishes at once).
