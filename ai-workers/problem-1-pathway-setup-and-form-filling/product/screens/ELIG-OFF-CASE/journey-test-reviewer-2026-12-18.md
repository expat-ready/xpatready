# Journey test: ELIG-OFF-CASE (R1.80), reviewer, 18 Dec 2026

Commit: 34961099212823a777270e13d95886717a8a851c (PR #7788). Copy: isolated `rvelig` on :4592, `PLATFORM_IDENTITY=local`, live AI off, US$0; stopped by the reviewer. The six-test runs used a second copy, `rvb106` on :4593, and the sign-in test's own copy, `rvsig` on :4594. All are stopped and their databases dropped. Never :4400.
Rule: founder decision P-1095 (3) (CR-283, the eligibility check is switched off on the case) and the team's rule AG07-D49 ("No eligibility or score on a case").

## Journeys (persona · goal · expected)
1. **Main.** Case officer: "open my client's case, which has a stored eligibility result". Expected: no eligibility card, link, tab, word or score anywhere on the case.
2. **Alternate (bookmark).** Case officer: "open my old bookmark `/cases/<id>/eligibility?from=bookmark#documents`". Expected: lands on the case and keeps the query and section.
3. **Error.** Case officer: "open `/cases/<unknown uuid>/eligibility`, then `/cases/not-a-case/eligibility`". Expected: Page not found, never the case and never a crash.
4. **Recovery.** Back after the redirect. A trailing slash (`/eligibility/`). Expected: no loop, no history entry for the dead address.
5. **Wrong role.** The client (user-P) opens the old address. Expected: their own page, with no eligibility words.
6. **Across the boundary.** The firm's representative: "the lead's assessment still gives its result" (AG-03 qualifier, FO-15b).
7. **Data underneath.** The stored case check run is kept (API and database). The case timeline (Notes) names no case check line.
8. **Case list.** Expected: no eligibility word.

## What held (walked in Chromium at 1440, 1024 and 400 px)
* J1: the case shows no hit for `eligib|case check|qualif|can't tell yet|score|pass mark` after every lazy section was drawn. There are 0 links to `/eligibility`, and the sub-navigation has no such tab. Keyboard: 60 Tab stops, none naming it.
* J2: `/cases/<id>/eligibility?from=bookmark#documents` lands on `/cases/<id>?from=bookmark#documents` in 0.9 to 1.5 s at every width. axe WCAG 2.2 A/AA: 0 violations at 1440, 1024 and 400 px. No sideways scroll.
* J3: the unknown uuid shows Page not found (`[data-not-found]` = 1). The address first moves to `/cases/<uuid>`, then shows not found. The malformed id stays at its address and shows Page not found.
* J4: `/eligibility/` lands on the case. Back after the redirect does not return to the dead address (`replace`).
* J5: the client lands on the case address and sees their own frame, with no eligibility word.
* J6: with a clean person id, `GET …/people/:id/assessment/assessable` returned 1 release, and `POST …/run` returned 201 with its result and the "not a guarantee of approval" disclaimer. The lead's assessment works.
* J7: `assessment` rows stay in `audit_event` ("ran the case check … Can't tell yet"). The case timeline API returns the case's other lines (opened, answered, client added) and none of the case check lines.
* J8: the case list has no hit.

## Findings
* **Important.** `tests/check_elig_off_case_browser.ts:99` stores `sql("insert … returning id")` as the person id. psql `-Atc` prints `<uuid>\nINSERT 0 1`, so the `fo_lead` insert at line 100 fails silently (`sql` returns null), and the person URL carries the tag. Lines 112 to 118 fail: "No such person in your firm.", 404. This reproduced twice, giving **15/18** and **13/16**. The Done-when leg "the lead's assessment still gives its result" is not proved.
* **Important.** `tests/check_b106_gates_browser.cjs:238-239` still opens `/cases/:id/eligibility` and clicks "Run case check". It times out on a fresh copy (50/51, exit 1). `tests/check_stray_signin_gate_browser.ts:189` and `:233` expect the path to stay `/cases/:id/eligibility` after sign-in, and fail at G2 and G8 (97/99). These two suites are not in the PR's list from brief step 4.
* Pre-existing: every case page on an isolated copy logs a console 403 for `/api/demo/status`. Under `JOURNEY_STRICT=1` this alone fails a strict run. It is not from this diff.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 and J2: no eligibility on the case; the old address opens the case |
| Next step obvious | 1 | The redirect keeps `#documents`; the case's own sections stay as they were |
| Plain words | 1 | No leftover check words. The release notice's "Eligibility" group stays by the Lead's answer |
| Feedback and state | 1 | No blank or loading state left behind; the Documents section is drawn without the card |
| Correct data | ½ | The stored run is kept and the timeline is filtered (J7), but the proof for the lead leg fails (finding 1) |
| Error recovery | 1 | J3 and J4: Page not found kept, no loop, Back is clean |
| Accessibility and screen sizes | 1 | axe 0 at 3 widths, no sideways scroll, keyboard pass |
| Speed | 1 | Landing in 0.9 to 1.5 s, including the redirect |
| Visual quality | 1 | Screenshots at 1440, 1024 and 400 px: the case is unchanged apart from the card |
| Trust and sources | ½ | The lead's disclaimer stays (J6). Two suites still assert the old page (finding 2), so the proof set is inconsistent |

**Score: 9/10. Pass (8 or more, no 0).** To raise it, fix findings 1 and 2. That makes the proof match the product.

Could not test: a real screen reader, and an intended user's unaided walk (D17 and D20 stay with the founder). Film 1 itself was not tested. The suites were run on the reviewer's copies, not in CI. The reviewer could not read the PR's checks: `gh` was refused.
