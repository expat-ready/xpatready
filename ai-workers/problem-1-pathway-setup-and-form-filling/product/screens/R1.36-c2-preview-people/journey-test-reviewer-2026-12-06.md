# Journey test, reviewer role: FO-12s-f1 (R1.36 "Simple automation, message many with consent", clause 2), PR #5517

Commit 5dc4eebdca2a3b5bec0af771283d86fa25b4fd46. Isolated copies rev_f1 :4691 and rev_j36 :4692 (never :4400), live AI off, US$0, Sample data only, both stopped afterwards. Screenshots are on the reviewer's copy (scratch, git-ignored).

## Journeys (persona: Case Manager, key agent/communication:bulk-send)
1. **Main path:** "Email my open leads from one source; only those who agreed get it." Leads (filtered) → Message many → subject and message → Preview → Send → results page.
2. **List changed (QA-895):** after the preview a consenting lead joins → Send is refused in the list's words → Preview again → the new person is named → Send goes to the people named.
3. **Alternate (BR-2):** someone skipped at the preview consents before Send → not sent. Someone withdraws after the preview → skipped and counted.
4. **Error, lost answer:** the first Send's answer is lost, the list changes, Send again → the doubt words stay, focus on Close and check, nothing sent.
5. **Wrong role:** the Case Officer posts a send → 403.
6. **Recovery:** the same click retried after the list changed → its own first send (`repeated`). A new click → 409.
7. **Boundary:** the results page, then Sales › Message many lists the send.

## What I did and what held
* J1, J2 by keyboard at 1440 px and at 1024 px with 200 % zoom (512 css px, scale 2). Preview answered in about 90 ms. The 409 came back in about 0.4 s and showed "The list changed since your preview. Preview again to see who gets it now.". The heading read "Preview, out of date", Send was off and focus was on Preview. Enter there gave "Will send to 2…", and Send opened the results page.
* Axe WCAG 2.2 A/AA on the list-changed state: no violation at 1440 or 200 %. No sideways scroll at 1440, 1024 or 200 %. Page errors: none. The only console errors were the browser's own "409 Conflict" resource lines, which the product expects.
* J3, J4, J6, J7 replayed by the builder's checks and rerun by me on the exact commit: `check_fo12c_bulk.ts` 47/0, `check_fo12s_automation_browser.ts` 67/67, `j_36.ts` 31/31 (J-36 C2 reads the outbox underneath: only Cleo and Dee got one message each, 4 recipient rows, 2 skipped).
* Data underneath: a refused send writes no `auto_bulk_send` row (checked in all three suites). A send has one recipient row per person, with the preview's skip reason kept.

## Break pass
* A half echo (`willSendIds` without `skippedAs`) → 422 "Send willSendIds and skippedAs together. Nothing was saved."
* 5,001 ids → 422. Case Officer → 403.
* A client-computed key over a forged echo (everyone as "will get it") → 202 with 0 recipients. The key is not a secret (review Nit 2), but only people eligible now are sent, so consent held.
* Two tabs sending the same words: not tested (concept: not an R1.36 clause, break R4-m1).

## Findings
* Review Nit 1: in the doubt-then-409 state the notice says "press Send again" while Send is off (`message-many-dialog.tsx:107`).
* Review Nit 2: the key is an unkeyed hash (`service.ts:103-107`).
* Pre-existing 3: `previewCount` is the count at the click, not the preview's (`service.ts:170`).
* No Blocker, no Major.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J2 end on the results page; J-36 C2 31/31 |
| Next step obvious | 1 | focus moves to Preview after the refusal; one action left |
| Plain words | 1 | the list-changed line and promise line in business words |
| Feedback and state | ½ | the stale state is said in words, but the doubt-then-409 state tells the person to press a Send that is off (Nit 1) |
| Correct data | 1 | no row on refusal; only the people named are sent; reasons kept |
| Error recovery | 1 | Preview again recovers; a retried click returns its own send |
| Accessibility and screen sizes | 1 | keyboard only, axe clean, 200 %, no sideways scroll |
| Speed | 1 | preview about 90 ms, refusal about 0.4 s |
| Visual quality | 1 | team tokens, warning border and label, no fading |
| Trust and sources | 1 | each person shown with a reason; the promise matches the server rule; no AI |

**9.5 / 10, pass** (8 or more, no criterion at 0). To reach 10: fix Nit 1.

## Could not test
A real screen reader. An intended user's unaided walk (D17, D20: the founder's). State B at plain 1024 px in my own walk (the frequency limit from my earlier send left nobody eligible); the browser check covers it at 375, 1024 and 1440 px.

## Round 2 (028848c, diff only)
Reran on isolated copy rev2_f1 :4698: J-36 31/31; the browser check 68/68, including the new line for the list-changed reason in view at 375 px when focus moves to Preview (break minor 2 fixed, `message-many-dialog.tsx:61`). Nit 1 (the doubt words) was not taken, with a reason (concept r2 BR-3, challenge m1), so "Feedback and state" stays at ½. **Score 9.5 / 10, pass, unchanged.** Not walked by hand at 375 px.
