# Journey test (fresh reviewer, whole head): FO-7c part 5 (card payments through the firm's own account), Getting paid › Card payments

PR #5299, branch `claude/busy-fermi-9l97oq`, head `de46dead3f733d40598586677bfdbcbd93645a5c` (the runs below were made on `f6d1e92cb0`; de46dead3f changes one type annotation only, no runtime code). Isolated copies on runtime-lane ports (`WAY-OF-WORKING.md`: 4430-4439), never :4400: `fr57` :4436, `fr57b` :4437, `fr57c` :4438, each with its own database, stopped after use. Tracked screenshots that the runs overwrote were restored with `git checkout`. The review is `review-part5.md`, section "Fresh reviewer (whole head)".

## Journeys (persona · goal · expected)
These are the round 1 journeys (`journey-test-reviewer-2026-12-06.md` 1-9). I did not write new ones; I re-ran them against the whole head:
1. **Main path.** The Owner comes back from Stripe (`?account=return`) with a Pending account. Expected: one read from Stripe, Active in words, no stale "checking" line.
2. **Alternate.** Pending: press Check again. Expected: Active, focus on the status words, a "Checked with Stripe just now" line.
3. **Still Pending.** Check again. Expected: says it checked, button still offered.
4. **Error.** The account cannot be read. Expected: the page's own read-failed words, Pending kept, Check again kept. Server not set up: says so.
5. **Wrong role.** A case officer. Expected: "Only the Owner manages card payments" and 403 on GET and on the check.
6. **Reload** after the return. Expected: no second check.
7. **Other firm.** Firm B's Owner checks. Expected: NOT_CONNECTED, firm A untouched.
8. **Sizes and accessibility.** 375/1024/1440 px, axe.
9. **Boundary.** j_57 (R1.57) W1 through the check, then pay link → pay page → payments.

## What happened
| # | Result | Evidence |
|---|---|---|
| 1, 2, 3, 4, 6, 8 | Held | `check_fo7s2_card_browser.ts 4436 xr_studio_fr57`: **53/53** (S5, S7, the part 5 lines, K: axe 0 serious, no sideways scroll at 375/1024/1440, no page error). Screenshot `fo7s2-card-pending-1440.png` (viewed): "Stripe is checking your details." with Continue set-up and Check again side by side, clear |
| 5 | Held | j_57 unkeyed and fake: `[403,403]`; scratch check line 214: 403 and 401 |
| 7 | Held on a fresh copy | j_57 unkeyed on fresh `fr57b`: the firm-B line passes (**12/26**, the same as the builder; the other failures are "needs part 5 (test-mode proof)" steps). On `fr57`, reused after the fo7s2 run, the same line **failed**. Firm B's check was right (NOT_CONNECTED). The line failed because `seeded` read DISCONNECTED, which the fo7s2 run had left behind (review FN1) |
| 9 | Held | j_57 `J57_RAIL=fake` on fresh `fr57c`: **27/29**. The 2 failures are the Stripe-only W1 and W4 lines, as the builder and round 1 reported |
| data | Held | scratch check (`check_fo7c_card_payments.ts`): one audit line by the Owner, no second line on the same state, break mail keyed per check, DISCONNECTED never read. But the "five at once: one rail read" line is **flaky**: 3 of 7 runs failed one line; both failures I captured were this line, with `readsUp = 2` (review FI1) |

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Return → Active; Check again → Active (S7) |
| Next step obvious | 1 | Pending offers Continue set-up and Check again; Active offers none |
| Plain words | ½ | Round 1's "in a few minutes" next to "in a minute" on one screen still stands (unchanged code) |
| Feedback and state | 1 | "Checked with Stripe just now. …" line; the error kept apart from the Stripe notice |
| Correct data | 1 | One line per real change, firm-scoped, the same rule as events (scratch check). The flaky line is a test fault, not a data fault |
| Error recovery | 1 | 502 → read-failed words, status kept, Check again kept; 503 → not set up in words |
| Accessibility and screen sizes | 1 | Focus to the status words; axe 0 serious; 3 widths |
| Speed | 1 | No step over budget in the browser check |
| Visual quality | 1 | Pending screenshot clean; buttons grouped, outline for the secondary one |
| Trust and sources | ½ | Says "Stripe" as the source of the status; "just now" stays on screen however long ago the check was |

**9 / 10. Pass** (8 or more, no criterion at 0).

## Not tested
A real screen reader. A keyed Stripe test-mode run (walks-stripe.yml, after merge). An unaided walk by an intended user (D17/D20, the founder's). I did not do a visible-browser walk by hand; this score rests on the browser check, the screenshot and the j_57 runs above, plus round 1's hand walk on code that is unchanged since then except for the j_57 line and the type annotation.
