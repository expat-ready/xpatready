# RQ-03 journey test (reviewer), 12 Dec 2026

What was tested: the New case button and panel on the client page, at commit 77d454ca554657ad4007990b241643898d894a12. Setup: isolated copy rv_rq03 on :4697 (never :4400), `PLATFORM_IDENTITY=local`, Sample data only, live AI off, US$0. Persona: a case officer of the Sample firm (Elena Marchetti, Sample staff `user-R`). Walked headless with Playwright, plus API and SQL reads underneath. The builder's scripted journeys (`check_case_rq03_second_case.ts`) were re-run first: 32/32 passed.

## Journeys
| # | Persona and goal | Steps | Expected | What happened |
|---|---|---|---|---|
| J1 main | Case officer: "open a renewal for a client we already have" | Client page → New case → choose Visitor visa → Open the case | One new case for the same client; the page moves to it | Held: 201, the case page opens, toast "Case C-… opened for Rhea Sample"; the database holds one row with the panel's key (test B1) |
| J2 error | Same; the client's email changed after the check | Client page → New case → program → Open | Refused, with words and a way forward | Refused in 100 ms, `CONFLICT_CHECK_STALE`: "The client's name, email or phone changed after the conflict check: a new check is needed." The alert takes focus. **No link** to where a check is recorded (0 links in the panel) |
| J3 recovery | Same; changes their mind | New case → Cancel (keyboard) | Panel closes; focus back on New case | Panel closes; **focus falls to `<body>`** |
| J4 empty | A program list with none startable | Read by code | A teaching notice | "No program can open a case yet. Ask whoever sets up programs to release one." No Open button |
| J5 sizes | Same at 1024, 1024 at 200 % (512 px) and 400 px | Open the panel | No sideways scroll | Held at every width; axe WCAG 2.2 A/AA clean (the builder's test at 375, 1024 and 1440; my J2 state at 1440) |
| J6 wrong state | A client whose Convert was undone | Undo convert on the prospect → client page → New case | Refused, as the offer card says ("Convert the prospect again first") | **Button shown, and the opening succeeds**: API 201, one case row for an un-converted prospect (review I1) |
| J7 double click | Same | Two Opens with one key, also at once | One case | Held (test A5) |
| J8 wrong firm | Staff of another firm, by URL | GET new-case, POST cases | 404, nothing told | Held (test A3) |
| J9 handoff | After opening | The page moves to `/cases/:id` | The opened case, as the simulated viewer | Held (test B1) |

## Data underneath
J1: `runtime_case` has 1 new row for the client, its `idempotency_key` is the one sent, `case.opened` has `prospect_id` null, and one audit line names `conflictCheckId` (test A1). J2: no row written. J6: `runtime_case` count for the probe client went 0 → 1, while the prospect was back in an ACTIVE stage with `won_via` null.

## Break-it pass
* Undo convert, then New case: opens a case. **Major** (review I1).
* Two clicks at once with one key: one case. Held.
* Key reused for another request: 409. Held.
* Another firm by URL: 404. Held.
* Unknown body field: 400, refused by name. Held.
* A typed principal who is not the client: 422. Held.
* Plan limit at 0: 409 with nothing written. Held.
* Timeline wording: the new audit line reads "Other change". **Minor** (review N3).
* `GET /api/demo/status` gives 403 on the page. **Minor**, pre-existing demo chrome (review P2).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1: 201 and the page moves to the case |
| Next step obvious | ½ | J2: the refusal names no place to record the new check |
| Plain words | ½ | Panel copy is plain; the Timeline line reads "Other change" (N3) |
| Feedback and state | 1 | Field error as an alert with focus, refusal as an alert with focus, busy button, toast |
| Correct data | ½ | J6: a case opened for an un-converted prospect's client |
| Error recovery | ½ | J2 dead end; J3 focus lost |
| Accessibility and screen sizes | ½ | axe clean and reflow fine at all widths, but focus is lost on Cancel (J3) |
| Speed | 1 | Refusal in 100 ms; the panel opens without delay |
| Visual quality | 1 | Team components; one primary button; layout aligned (screenshot j2-stale-1440) |
| Trust and sources | 1 | Simulated questionnaire login marked "Simulated"; the audit line names the check relied on |
| **Total** | **7.5 / 10** | No criterion at 0 |

**Verdict: below the pass mark (8).** Fixes, most valuable first:
1. Refuse `WITHDRAWN` and `CHANGED`, and hide the button in those states (I1). This raises correct data.
2. Add a link to the prospect page on a `CONFLICT_CHECK_*` refusal (N2). This raises next step and recovery.
3. Return focus to New case on Cancel (N1). This raises accessibility and recovery.
4. Give the audit action "Case opened" its words on the Timeline (N3). This raises plain words.

## Could not test
* A Cognito sign-in in production.
* A real screen reader.
* LCP and CLS under `JOURNEY_STRICT=1`: P2's console error would fail it, whatever this diff does.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* A company client in the browser: read in the code only (review Q1).
