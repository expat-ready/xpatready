# QA-439 journey test (reviewer), 13 Dec 2026, at 49e3b537c68b35babb7105496b1f928a9edc5138

* **Setup:** isolated copy rev439 on :4560 (`zsh tools/isolated.sh rev439 4560 start --ttl 30`; never :4400). It
  loaded the configured checkpoint and was stopped afterwards. Live AI off, US$0.
* **Method:** Playwright, headless Chromium, as Client A (`user-P`) on the cases the officer opened (Visitor visa and
  Study permit families; Study permit Client A alone) and on the seeded case. Screenshots and scripts are in the
  reviewer's scratchpad and are not committed.
* **Score: 8/10 (pass, no criterion at 0).** Findings I1 and I2 in `review.md` still need fixing.

## Journeys (client persona: "I fill in my family's forms, my own first")
1. **J1, main path: the list starts with what the forms wait for.** **Held.** Overview, Visitor visa family:
   "Personal details (1 of 8)" … "(8 of 8)" come first for Client A, then "National identity document" and
   "Signature · US PR card". Each person's list starts with Personal details, in both families
   (`check_qa439_deciders_first.cjs` 1024: 18/18).
2. **J2, keyboard only: Tab to Start, then Enter.** **Held** at 400, 1024 and 1440 px. It opens "Part 1 of 76 ·
   Personal details (1 of 8)", with Date of birth on it (Study permit: 1 of 7). No sideways scroll at any width.
3. **J3, the child born 2024 and Single.** **Held.** Military service, Government positions, the common-law
   declaration and its evidence leave the child's list, on the screen and in the client's view underneath.
4. **J4, the gate before its details.** **Held.** "Is this a request to change the sex or gender identifier…" comes
   before "The type of IRCC document…". The data underneath also holds: after "No" (PUT, then GET) the document
   question is gone. Study permit: "Who will pay" is in part 1 of 4 and its details are in part 2.
5. **J5, Client A alone (Study permit).** **Held.** "Custodianship declaration" is not before Client A's Personal
   details, and it is gone after 1990 and "No" are typed.
6. **J6, the staff view keeps the application first.** **Held.** The Agent view's tabs read "The representative >
   The application > Priya Raman > …".
7. **J7, a principal with parents (the seeded case).** **Failed (I1).** The client's overview reads "About Priya
   Raman > About the application > About Priya Raman's first parent". The principal's parents now come after the
   application, not right after the principal (B128, "relatives after their person").
8. **Break it:** no new break found. I did not repeat the reload or two-tab cases, which the qa445 suites cover.
   One console error on every load: `/api/demo/status` 403 (pre-existing, P1).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J5 held; 18/18 on the check |
| Next step obvious | 1 | Start opens Personal details 1; the list leads with it |
| Plain words | ½ | Client words (PL-16) are shown. IRM 0002's five documents are one radio option (pre-existing, P3) |
| Feedback and state | 1 | "Answered once for the whole application"; Not started badges |
| Correct data | 1 | Gates read back from the API; date of birth stored as 2024-03-10 |
| Error recovery | ½ | Not walked beyond the suites (reload and two-tab cases are covered by qa445, not by me) |
| Accessibility and screen sizes | ½ | Keyboard main path and 400/1024/1440 px with no sideways scroll. No axe in `node_modules`, so not run |
| Speed | 1 | The overview is ready in 0.4–0.6 s at every width |
| Visual quality | ½ | "Part 1 of 76" against "0 of 82 parts" (QA-388, pre-existing); J7 ordering |
| Trust and sources | 1 | Sample banner; "Why we ask" on each question; gates cite the form |

Raise it, most valuable first:
* Fix I1, the principal's parents right after the principal (visual quality).
* Run axe in the replay (accessibility).
* Gate P2's per-person questions (plain words, a later row).

**Not tested:** a real screen reader, 200 % zoom, an intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2, at 35d9b8e3baaee8a1e2d0d17d732e4016ff3c6181 (rev439b on :4580, fresh, stopped; US$0)
* **J7, a principal with parents: now held.** The principal, then their parents, then the application, then the next
  person (`check_qa439_deciders_first.ts` 19/19; `check_pl17_grouping_browser.ts` 22/22). The check is 18/18 at 1024
  and 18/18 at 375.
* **J6, the staff view: now failed (review R2-I1).** The Agent view's tabs at 1440 on the family case read "The
  application [active] | Priya Raman | … | The representative". In round 1 they read "The representative > The
  application > …". The representative's tab moved from first to last, and the Agent view now opens on a different
  tab.
* **Score: 8/10 (pass, no 0).** I1 is fixed, which raises Visual quality. The J6 regression lowers it again, so that
  criterion stays at ½. The other criteria are as above.
* To raise it: fix R2-I1, then run axe.
