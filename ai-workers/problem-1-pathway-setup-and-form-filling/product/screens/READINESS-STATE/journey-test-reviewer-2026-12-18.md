# Journey test: R1.82 READINESS-STATE (reviewer, 18 Dec 2026)

PR #7787, head `7b8ca53f0525334ba93369dba36686ecd6c83182`.
Copies: isolated :4499 (planted Visitor visa cases) and :4498 (golden copy, `PLATFORM_IDENTITY=local`). Never :4400. Live AI off, US$0.
The browser was headless Playwright, driven by what a person sees (text, Tab, Enter). There was no headed pane in this cloud session.

## Journeys (persona · goal · expected result)
1. **Main path.** Case officer: "Is the family case ready, and what holds it?"
   * Steps: open the case, read the Overview's Readiness card, then Ready to file.
   * Expected: "Not ready" with what blocks it, no "%", the filing named.
   * Seen: "Readiness: Not ready (Visitor visa: Kiran Raman) · Blocking: IMM 5257 for Kiran Raman; The representative's review" and "7 of 9 done". Held.
2. **Alternate.** Case officer: "What is left once it is only warnings?"
   * Expected: Attention with "Needs attention: …".
   * Seen: held (planted case; r182 S2 at 1440 and 390 px).
3. **Ready.** Case officer: "Can I press Ready to file?"
   * Expected: Ready with "Nothing stands before Ready to file".
   * Seen: held, the row and the chip at both widths.
4. **Waiting for the representative.** Case officer: "What is holding this filing?"
   * The case: forms validated and signed, and only the representative's review (CRITICAL) open.
   * Expected: "Blocking: The representative's review".
   * Seen: **failed.** The chip and the row read "Blocking: IMM 5476 …; IMM 5257 … and 4 more", naming forms that carry only plain warnings (Finding 1 of `review.md`).
5. **Empty and error.**
   * Readiness card states before filings exist, all filings submitted, and a read error with Retry: kept unchanged (`case-overview.tsx:34-36`).
   * Not walked: no failing /prepare was planted.
6. **Recovery.**
   * After a warning was passed with a reason (scene 10 S5), the reload showed "Blocking: IMM 5257 for Kiran Raman · 8 of 9 done · 1 passed with a reason". Held.
7. **Keyboard only.**
   * Tab from the top reaches "How this is worked out" in Ready to file; Enter opens the counted items and the rule. Held.
   * It needs many Tabs, because the Forms list comes first (an existing layout; not this row's scope).
8. **Across the screen boundary.**
   * Film scene 10 runs from the case page to the Submission section; `check_film_scene10` passes S1 to S5. Held.

## Automated replays
* `check_r182_readiness_state_browser.ts`: 19/19.
* `check_c76_ready_browser.ts`: 53/53.
* `C7.10-screen`: 8/8.
* `check_film_scene10`: PASS.
* axe WCAG 2.2 A/AA on the Overview and the readiness row at 1440 and 390 px: 0 violations. No sideways scroll.
* Not run: 1024 px and `JOURNEY_STRICT=1`. The suites above report no page error.

## Data underneath
* `/prepare` still carries `score`, `done` and `countable` on each figure and `score` on `case_figure` (S3 of the new test).
* No writes by this change. The state matches the server at every planted step.

## Break it
* Injected Attention: the scene 10 step fails with a worded line.
* Injected "77%": the scene 10 step fails with a worded line.
* Long labels: the chip wraps at 390 px (`overflow-wrap:anywhere`).
* Wrong role: unchanged, and C7.6 shows the client no readiness panel (c76).

## Score (0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The state is read at every width; Ready to file works (C7.10-s7). |
| Next step obvious | ½ | Journey 4 names the wrong items as blocking. |
| Plain words | 1 | Not ready, Attention or Ready; "n of m done"; the rule explains the states. |
| Feedback and state | 1 | The tone and words follow the server after each change (S5). |
| Correct data | ½ | The state is right; the "Blocking" list is wrong in journey 4. |
| Error recovery | 1 | The card's error state and Retry are kept; reload is fine. |
| Accessibility and screen sizes | 1 | axe 0; no "%" in aria-label or title; keyboard opens the fold; 390 px is clean. |
| Speed | 1 | No new request (one /prepare query). |
| Visual quality | ½ | Clean, but the 1440 px pictures on the PR do not show the row (Finding 2). |
| Trust and sources | 1 | Everything comes from the server's lines; nothing is worked out on the page. |
| **Total** | **8.5** | |

**Verdict: 8.5 / 10, no 0: passes the journey bar.** The review is still Changes, because journey 4 is an Important finding under `REVIEW.md`.
The fixes that would raise it, most valuable first:
1. Name the items that really block (Finding 1). This raises "next step obvious" and "correct data".
2. Retake the 1440 px pictures (Finding 2).

## Could not test
A real screen reader. 200 % zoom at 1024 px. An intended user's unaided walk (D17 and D20 stay with the founder).

## Round 2 (head `57f75e4c1652275a2cb2e4c97fe64e160dd5f3e2`, diff since `7b8ca53f`)
Copy: isolated :4496 (`rev182b`, planted Visitor visa case; restarted with `PLATFORM_IDENTITY=local` for IR-6). Never :4400. Live AI off, US$0.
* **Journey 4 re-walked (waiting for the representative): held.** Forms validated and signed, the other CRITICAL lines passed, only the review open. The row read "Not ready Blocking: The representative's review 2 of 8 done"; the chip read "Not ready (Visitor visa: Sample Client R) Blocking: The representative's review", at 1440 and 390 px. The forms with plain warnings are no longer named.
* Journey 1 (main path) on the new chip: "Not ready (Visitor visa: Kiran Raman)" then "Blocking: IMM 5257 for Kiran Raman; The representative's review" on its own line, inside the card headed "Readiness" (pictures `scene10-after-overview-1440.png`, `-390.png`). IMM 5257 carries a real block and a CRITICAL "signed in pen" line, so both named items block.
* Replays: r182 24/24, c710 42/42, IR-6 46/46, PL-22-K5 26/26 (first screen at 1440 px within 120 words), C7.10-screen 8/8.
* Not rerun: `check_film_scene10` (my run was cut off when the session restarted). Its `READINESS` pattern is unchanged in this diff; only one sample string in S1 moved to the new chip words.

| Criterion | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| Next step obvious | ½ | 1 | Journey 4 names the review, the one blocker. |
| Correct data | ½ | 1 | The server marks `blocking` with the state's own test; the screen names only those. |
| Visual quality | ½ | 1 | The 1440 px pictures now show the readiness row before and after. |
| Every other criterion | as round 1 | as round 1 | Unchanged by the diff. |
| **Total** | **8.5** | **10** | |

**Verdict: 10 / 10, passes the journey bar.** Could not test: unchanged (a real screen reader, 200 % zoom at 1024 px, an intended user's unaided walk).
