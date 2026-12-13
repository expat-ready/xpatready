# Journey test: QA-1112, a signing link that no longer works (reviewer, 13 Dec)

Commit `03509b8dc15bfd83a8657a2ec915ddbd567124c6`, isolated copy `rev_qa1112` on :4581, Chromium (Playwright, headless), at 375 × 812 and 1440 × 900.

## Journeys (persona: the client, on a phone, from an email)
1. **Mistyped or cut-short link (main path).** The client opens a tampered token, a random token for the firm, and `not-a-token`. Expected: what happened, why, and what to do. Result: "This link does not work.", then the why line, then "What to do next" (open the most recent email; if that link fails too, reply and ask for a new link). No firm is named (BR-7) and there is nothing to press. **Held.**
2. **Expired link.** Result: the firm's frame, the door's sentence, then "To ask for a new link, reply to <firm>'s email.", with no duplicate footer. **Held.**
3. **Used link (signed and paid).** Result: the door's "has been used" sentence, then "nothing more to do; reply if something looks wrong". **Held.**
4. **Signed link with nothing to pay** (route stand-in). It reads sensibly. After a Pay that finds nothing, the page says "nothing … on this link" twice (review Nit 2).
5. **Pay link expired** (route stand-in). The sentence says "Ask <firm> how to pay" but the next step says "To ask for a new link…" (review Nit 1).
6. **Updated, withdrawn, declined, replaced, declined-now** (stand-ins and code). These pages are the same as on main, and the footer still gives the reply line. Declined repeats it, as it does on main (review Pre-existing 1).
7. **Live link (the fail side).** The signing steps, "Send me a code" and the footer show, with none of the dead-link words. The page is right, but the check's step reading it is racy (review Important 1).
8. **Recovery: reload.** Each dead-link page reloads to the same words, and focus lands on the h1 again.

## Data underneath
The pages only read; nothing is written by opening a dead link. Not-found never names the firm in the page or the title (the check asserts `!w.includes(firmName)`). Ended pages show no personal data (the client's given name is absent).

## Break it
* Malformed token: the same not-found page, no error.
* Tampered real token: not-found, with no hint of whose link it was (BR-7).
* A long firm name at 375: the lines wrap with `[overflow-wrap:anywhere]` and nothing scrolls sideways.
* No Blocker found. One Major-class problem in the test, not the product: the live-link step fails 1 run in 4 (Important 1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every dead or ended state gives a way forward (journeys 1-6) |
| Next step obvious | 1 | A "What to do next" h2 on not-found, expired, used and signed |
| Plain words | ½ | Clear overall; pay-expired mismatch and the nothing-to-pay repeat (Nits 1, 2) |
| Feedback and state | 1 | Loading skeleton, then the state; focus on the h1 |
| Correct data | 1 | Read only; no firm on not-found; no personal data |
| Error recovery | 1 | Reload gives the same page; the way forward is outside the page (the email) |
| Accessibility and screen sizes | ½ | axe 0 serious or critical at 375 and 1440 and no sideways scroll; 400 and 1024 px, 200 % zoom and a real screen reader not checked |
| Speed | ½ | Pages appear in under 1 s by eye; LCP and CLS not measured (no `JOURNEY_STRICT` run) |
| Visual quality | 1 | Calm hierarchy: h1, muted why, h2 next step (screenshots unknown-1440, used-375) |
| Trust and sources | 1 | Sample banner shown; the firm's frame on ended links; no AI on this page |

**8.5 / 10, pass** (no 0). To raise it: measure with `JOURNEY_STRICT=1` at 400, 1024 and 1440; fix Nits 1 and 2.

Not tested: a real screen reader, an intended client's unaided walk (D17 and D20 stay with the founder), and the pay-expired and nothing-to-pay states through the real door (route stand-ins only).
