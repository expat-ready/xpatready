# CS-106c journey test, reviewer role (5 Dec 2026)

Head `4a5747130bea01a3d9dd1d948b89bd87b04860e3`. Copies: :4478 (`xr_studio_cs106c`, the builder's copy after its suite ran). Fresh copies of the head on :4436 and :4437 (runtime ports, both stopped afterwards). Never :4400. Rules only, US$0.
Method: headless Chromium at 1440, 1024, 640 and 400 px, with axe (WCAG 2.2 A/AA), measured width and console errors. The C6.9 page suite and the CS-106c suite give the scripted journeys. I read the API and the database under each journey. There was no visible-browser walk by hand (this is a cloud session).

## Journeys (persona: case officer, staff of the case's firm)
1. **Main path.** Open the check on a case whose release carries a score grid, run it, read the points. Expected: each factor, its points and maximum, the total, and the gap to the pass mark. **Held:** "Points · CS-106c sample grid (test)" shows History 0/8, Document 5/12, Total 5/20, then "Pass mark 10: 5 points below it" (`direct-1024`). The stored `result_json` has the same total (suite S line).
2. **A fact still missing.** Expected: "—", nothing added, no gap worked out. **Held:** the suite's S fail line; the page says "Total so far".
3. **A case from a won lead.** Expected: "From the lead (release N, date)", read-only, the lead's override in words. **Held** for the lead's own case: "From the lead (release 3, 5 Dec 2026) … Qualifies · The lead's override: Does not qualify — … (the front office's, not copied onto this case)". There is no button in the block.
4. **A second case on the same client, another principal.** Expected: no lead block, because it is not that person's result. **Failed:** case C-2026-00013 ("Someone Else Entirely") shows Lena Sample's result and override reason (`lead-1024`). Review I-1.
5. **A case with no lead.** Expected: no block. **Held** (`direct-*`; API `from_lead: null`).
6. **Wrong role or method by URL.** **Held:** client 403 and other firm 404 (suite). PUT, PATCH, POST, DELETE and OPTIONS give 405 with a plain sentence; GET and HEAD give 200. Nit: no `Allow` header.
7. **Recovery: answers change after a run.** Expected: the run is marked out of date. **Failed** for the spouse's answers. A pure probe shows the principal's outcome moving from Qualifies to Does not qualify with `out_of_date` false. Review I-3.
8. **Across the boundary: the lead's grids once AS-1x sends them.** I read the code: every lead grid would say "Ranking total … no pass mark", including FSW (Federal Skilled Worker), which has a pass mark. Review I-2.

## Automated replay and data
| Check | Result |
|---|---|
| axe WCAG 2.2 A/AA, 1440 and 400 px, lead and direct pages | 0 violations |
| Sideways scroll at 1440, 1024 and 640 px | none |
| Sideways scroll at 400 px | 4 px on the direct case, from the title row's chips (not in this diff) |
| Console or page errors | 0 |
| Time to content visible | 250-385 ms (budget 1 s) |
| `check_c69_page_browser.cjs` on a fresh copy | 55/55 (keyboard and help lines included) |
| `check_c69_gates.ts` on a fresh copy | 87/87 |
| `check_c69_runs.ts` | 94/94 |
| `check_cs106c_case_scores.ts` | 31/31 on the builder's run, not rerun by me; its lines were read |
| Database | `case_client.lead_assessment` set once; trigger refuses change and null; no `assessment_override` row copied (suite) |

## Break-it (short; a breaker report already exists in this folder)
Confirmed break-report #1 (wrong person) and #2 (ranking label). I found I-3 (stale spouse facts) myself. A forged non-object value is refused by the check constraint. The app's runtime role cannot disable the trigger (PF-12 firm walls migration header).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Journeys 1, 2, 3 and 5 work; journey 4 shows the wrong person's result |
| Next step obvious | 1 | "Run the case check for that", the Run button in the header |
| Plain words | 1 | Outcomes and dates in words, "—", "Total so far"; no codes |
| Feedback and state | 1 | Missing lines, the gap sentence, and the "not copied" note are all visible |
| Correct data | ½ | Totals match the database; I-1 wrong attribution; I-3 stale run not flagged |
| Error recovery | ½ | 405 with a fix sentence; a spouse answer change gives no out-of-date mark |
| Accessibility and screen sizes | 1 | axe 0; no sideways scroll at 1440, 1024 and 640 px; table headers scoped |
| Speed | 1 | Under 0.4 s |
| Visual quality | 1 | Team tokens, one table per grid, numbers aligned right (`direct-1024`) |
| Trust and sources | ½ | "(Sample)" on lines, origin of the lead's result named; I-1 and I-2 undermine it |

**8 / 10, no 0: passes the journey bar.** The review's verdict is still Changes because of three open Important findings. The most valuable fixes are I-1 (correct data, task, trust), then I-3 (recovery), then I-2 (trust once AS-1x lands).

Not tested: a real screen reader, 200 % zoom on the new block (640 px used instead), a keyboard-only walk by hand, and an intended user's unaided walk (D17 and D20 stay with the founder).
Screenshots (not committed): `/tmp/claude-0/s/923307177814/scratchpad/shots/` (lead-*.png and direct-*.png at 1440, 1024, 640 and 400 px).
