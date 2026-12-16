# Journey test: ALL-SCREENS-SWEEP (reviewer, 13 Dec)

Head 8e303edd4047aecd3cf6c51b31ba707cb0878a74. This is a test-only change, so the "user" is the person who runs the check and reads what it prints: qa, the tech lead, or the nightly reader. There is no screen to walk. Visible-browser steps, widths and keyboard checks (journey-test §2-3) are N/A. I walked the check itself on an isolated copy on :4432.

## Journeys
1. **Main path (qa runs it by hand).** Start the copy, run the usage line, read PASS/NOTE/SKIP and the counts. It held: 8/8 PASS in 538 s, and the summary line counts every class.
2. **Alternate (repeat, slower machine).** Same copy, browser on 2 cores. It held: 429 s, and all 740 classifications matched run 1.
3. **Wrong role by URL (the officer opens Owner pages).** 28 not-allowed visits, all for roles the rules refuse. But the officer on `/settings/billing` counts as refused from a section mark while the page is drawn (review Finding 1).
4. **Allowed role refused (break it, by reading).** A 403 on Connections' main call for the officer would pass: `refusal: "(?!)"` plus `silent-refusal` counts as a page (Finding 2).
5. **No Sample record (15 detail routes).** They are opened at a made-up id. A refusal of the allowed role there is accepted, against the PR's claim (Finding 3).
6. **New route (the next screen).** A row in a module's `routes.tsx` fails the check until its table row exists, which held by reading. A nested route in `runtime/cases.tsx` or `clients.tsx` does not fail it (Finding 4).
7. **Error (a sign-in refused at setup).** STOP with the reason and exit 2, which held by reading at `:69`.

## Data underneath
I checked the officer's keys on the copy through `/api/platform/me` (no `agent/subscription:pay`, no `subscription-invoice:view`, has `template:show`). The table's expectation for those rows matches. `GET /api/platform/billing/invoices` with the officer's token answers 403.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 8/8 PASS twice, exit 0 |
| Next step obvious | 1 | NEW / KNOWN / FIXED lines name the BUGS row to write or close |
| Plain words | 1 | Findings and notes in plain sentences |
| Feedback and state | 1 | Counts per class, every skip and fallback printed |
| Correct data | ½ | Classifier masks section-level refusals and accepts refusals of allowed roles (Findings 1-3) |
| Error recovery | ½ | Setup STOP is clear. A transient goto failure becomes a "blank" finding with no retry |
| Accessibility and screen sizes | ½ | axe serious/critical on 148 routes, but at 1440 px only and none of the 9 nested Case-workspace pages (Finding 4) |
| Speed | ½ | 429-538 s, under the 1200 s limit, but not measured on the CI machine |
| Visual quality | ½ | Console output only, readable. JSON on request |
| Trust and sources | ½ | Each row cites a file:line, and some are stale (Nit 1) |

**7 / 10: fail** (pass is 8+ with no 0). Fixes worth the most, in order: Findings 1 and 2 (correct data), Finding 4 (coverage), then a measured CI time.

Not tested: a real screen reader, an intended user's unaided walk (D17 = an intended user walks it unaided, D20 = founder's own walk: both stay with the founder), the PR's two mutations (they need a rebuilt bundle).
