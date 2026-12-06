# CS-106c journey test, fresh reviewer (6 Dec 2026)

Head `984cc4608ca3588ffeacc96d2d832da3c48d597f` (branch `claude/runtime-cs106c`). My own isolated copy `fr106` on :4487, seeded by the row's own suite (45/45), then stopped and removed. Never :4400. Rules only, US$0.
Method: headless Chromium (cloud session, so no visible browser) at 1440, 1024 and 400 px. Each state got axe (WCAG 2.2 A/AA), a sideways-scroll measure and a console/page-error capture. Under each journey I read the API by curl. Screenshots, not committed: `/tmp/claude-0/s/923307177814/scratchpad/fr106/shots/` (`lead-*`, `other-*`, `direct-*`).

## Journeys (persona: case officer, staff of the case's firm)
1. **Main path: read the case's points.** On a case pinned to a release with a grid: "Points · CS-106c sample grid (test)", History 7/8 and Document 5/12, each marked "(Sample)", Total 12/20, "Pass mark 10: at or above it." **Held.** The stored `result_json` total is the same (suite S line).
2. **A case opened from a won lead.** Below the case's own result: "From the lead (release 3, 6 Dec 2026)", the note "It cannot be changed here, and it is not this case's result", "Visitor visa (release 3, …): Qualifies", and "The lead's override: Does not qualify — … (the front office's, not copied onto this case)". The block has no button. The case's own result reads "Qualifies", which is the engine's own result. **Held.**
3. **Another case on the same client, another principal ("Someone Else Sample").** No "From the lead" block on any of the three widths. **Held** (round-1 I-1).
4. **A case opened directly, with no lead.** Points shown, no lead block. **Held.**
5. **The spouse's own page on the lead's case.** `?person=<spouse>` gives `from_lead: null` (suite N-2 line). **Held.**
6. **Wrong role or method by URL.** GET and HEAD give 200. PUT, PATCH, POST and DELETE give 405 `application/problem+json` with `Allow: GET, HEAD` and a sentence saying what to do. A client gets 403 and another firm 404. **Held.**
7. **Recovery: something changes after a run.** A spouse's answer changes, so the principal's run is out of date and the line names the spouse ("Sample Spouse D's …"). A spouse joins after a run that read none, so the run is out of date with "the spouse or partner on the case changed". **Held**, shown by suite lines P (I-3) and S (I-4). I did not click this one through: the copy's Sample grid has no spouse factor.
8. **Across the boundary: the lead's grids.** Today the door returns no lead scores (AS-1x, #4993, already raised), so the lead block shows no table. Pure lines show that a pass-mark lead grid would be described from its own release, and an unknown grid would claim no model.

## Automated replay and data
| Check | Result |
|---|---|
| axe WCAG 2.2 A/AA: lead, other and direct cases at 1440, 1024 and 400 px | 0 violations on all 9 |
| Sideways scroll, same 9 states | 0 px on all |
| Console or page errors | 0 |
| Time to content visible | about 0.3 s after navigation (budget 1 s) |
| `check_cs106c_case_scores.ts` | 45/45 (run-suites and my copy) |
| `check_c69_gates.ts` / `check_c69_runs.ts` / `check_c69_page_browser.cjs` | 87/87, 98/98, 55/55 (keyboard and help lines included) |
| Database | `lead_assessment` is kept once. The trigger refuses a change and a removal. The check constraint refuses a non-object. No override row is copied onto a case run (suite L lines). |

## Break-it (short; two breaker rounds already in `break-report.md`)
- Any method on a made-up case id gets a plain 405 and reveals nothing.
- The lead block is hidden when `case.opened` names another prospect or case.
- A stored value that is not the contract's shape is not shown.
I found nothing new at Important level.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-7 hold |
| Next step obvious | 1 | "Run the case check for that"; Run again in the header |
| Plain words | 1 | Outcomes in words, "—" and "Total so far", no codes (the override reads "Does not qualify", not `NOT_ELIGIBLE`) |
| Feedback and state | 1 | Gap sentence, "(Sample)" marks, the "not copied onto this case" note |
| Correct data | 1 | Totals match the database; the lead's result shows only on its own case and person |
| Error recovery | 1 | 405 says what to do; out-of-date lines cover spouse answers and spouse changes |
| Accessibility and screen sizes | 1 | axe 0; no sideways scroll at 400, 1024 and 1440 px; table headers have `scope` |
| Speed | 1 | About 0.3 s |
| Visual quality | 1 | One table per grid, numbers right-aligned, team tokens (`lead-1440`) |
| Trust and sources | ½ | Origin and Sample are named, but the cited Express Entry release is not on main (Sample-grid proof instead; already with the tech lead) |

**9.5 / 10, no criterion at 0: passes.**
Not tested: a real screen reader, 200 % zoom (400 px used instead), a keyboard walk by hand, a visible-browser walk, and an intended user's unaided walk (D17 and D20 stay with the founder).
