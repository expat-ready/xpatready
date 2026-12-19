# Review: R1.72 SELF-SERVE-CASE-DOOR (PR #7889), round 2

A fresh reviewer, who did not build this, reviewed the whole diff `origin/main...30617e41e500c39e4fe4f9804d83ec916e9183a4`, as the caller asked. The PR is risky because it changes permissions: who counts as the case person at four staff doors (REVIEW.md §5, LR-133). Brief: `night/briefs/2026-12-19-19.md` on `lead/2026-12-18-l21b`.

**0 Important, 2 Nit, 0 Pre-existing**, plus one warning about a commit pushed after the reviewed head (W1).

In the caller's ranking: Blocker none · Major none · Minor none · Nit 2 (N1, N2).

## W1: the PR head moved after 30617e41e5 and undoes both round-1 fixes (not part of this verdict)
The PR's head is now **75f1bd08f5** ("R1.72: PR body, what was built and results so far"), a direct child of 30617e41e5. It is not only a PR-body commit. It also:
* reverts `case-person.ts:61` to `if (s.actorId && !simulatedFirmKey({ id: s.actorId })) return null;`. That reopens round-1 P1 / breaker F2: a staff row linked to another firm's Sample person again writes that person's id into this firm's records.
* reverts `check_csd1u_staff_door.ts:143` to expect 404.
* reverts `check_r172_self_serve_case_door_browser.ts:182-186` to the `'lmia%'` + `config_release` lookup inside an `if`. That reopens round-1 I1: the CLIENT_KIND_MISMATCH line is skipped again and never fails.
* deletes `screens/SELF-SERVE-CASE-DOOR/review.md` and `break-report.md` from the branch.

This looks like a commit made from a stale working copy. The approval below is for **30617e41e5 only**. 75f1bd08f5 is not approved. If it were reviewed, I1 would be an open Important again, so it would be a Block. The builder should restore the two app/test files and the two records to their state at 30617e41e5, keep only the PR-body change, and then ask for a diff-only review of that push.

## Round-1 Importants (at 30617e41e5)
* **I1, fixed.** `tests/check_r172_self_serve_case_door_browser.ts:182-185` now finds "High-wage position" by label (not retired; no release needed) and fails when it is missing (`!!lmiaCombo && …`). On a fresh copy the line ran and passed. Removing the guard at `prospect-won.ts:271-272` now fails the line. On a fresh copy that program is not released, so createCase would answer "has no released version yet" without the CLIENT_KIND_MISMATCH code. On a copy where it is released, createCase's own RQ-04 check (`runtime.ts:434-435`) still holds the rule, which is the user-facing promise.
* **P1 / breaker F2, fixed.** `case-person.ts:61` refuses an `actor_id` whose Sample person belongs to another firm, as well as client logins and configuration people (`simulatedFirmKey` gives null for those). csd1u DW3's cross-firm bridge now expects 403 "not linked to a case user", and the check passed.

## Checks run (fresh isolated copies, AI_LIVE=off, PLATFORM_IDENTITY=local, never :4400; all stopped afterwards)
| Check | Copy | Result |
|---|---|---|
| check_r172_self_serve_case_door_browser | rv2_r172 :4651 | 27/27, exit 0 (the CLIENT_KIND_MISMATCH line printed PASS) |
| check_csd1u_staff_door | csd1u_x :4652 | 30/30 |
| check_ij2_firm_from_platform | ij2_x :4652 | 32/32 |
| check_fo98c_company_case_browser | fo98c_x :4653 (PROSPECT_WON_POLL_MS=500) | 38/38 |
| check_cs98b_lmia_setup (LMIA door regression) | cs98b_x :4654 | 49/49 |
| check_case_rq03_second_case | rq03_x :4652 | 38/38 |
| check_ij1_session_actor | ij1_x :4653 | 45/45 |

## Security: who can do what now
* **The helper** (`case-person.ts:53-64`) reads the staff member in the session's own firm (`firmScope`), with status ACTIVE, roles from grants with `endedAt: null`, and keys filtered by `FIRM_KEY`. That is the same reading as PF-4's `authenticate` (`service.ts:169,194`), so a role ended after sign-in counts at once (breaker: held). The staff id comes only from the session, never from the request.
* **Newly allowed:** active staff of the session's firm with no `actor_id` (signed up or invited) whose keys pass each door's unchanged route check. In the default grants that is Owner, Admin, Case manager and Case officer. Read only, Sales / Intake and Billing are refused (breaker table; the new check's S2).
* **Breaker F1 (Sample user-F, an Admin, can now open cases and upload):** I accept this as intended. Their duties now come from their live keys (`dutiesOf`, `keys.ts:52`), exactly as IJ-1's `casePersonOf` already makes every signed-in staff member on the other case routes (`features/case-firm-door.ts:205`). ADMIN holds `agent/case:create`, `agent/case:edit` and `agent/document:create` in PF-3's catalogue. The old refusal came from the simulated persona's duty list, not from a permission rule. The PR should still say so (N1).
* **Not loosened:** createCase's SIMULATED_PERSON_REFUSED (`runtime.ts:343`) is untouched, and every door passes `staff:<id>` as `by`. Firm walls hold: createCase's `asFirm !== platformFirm` check and the doors' firm-scoped client and line lookups (another firm: 404, breaker and S2). B6 holds: a client-login `actor_id` gives null, then 403 or 409 NO_CASE_USER. The upload door now checks `agent/document:create` before the case person (`staff-door.ts:50`). That only changes which 403 wording a refused person sees, and no unauthorised path opens.
* **Offer door:** a person's opening now needs a program (422 PROGRAM_REQUIRED) and refuses a Corporate one (409), checked before anything is written (`prospect-won.ts:264-272`). The company path is unchanged (fo98c 38/38).
* **Representative from a retainer** (`prospect-won.ts:204-206`, `clients.ts:160`): firm-scoped, and the id is lower-cased. It still has no test (round-1 N1, still open, not repeated).

## Findings
**N1 (Nit, documentation) · PR body `qa/reviews/claude-self-serve-case-door-1797656049.pr-body.md` at 30617e41e5: "Results (to come)".** The body says nothing about breaker F1. Scenario: the Lead reads the whole diff from the body and does not see that a Sample Admin (user-F) can now open cases and upload. Fix: add one line under "Changed for Sample people": Admin (user-F) now opens cases and uploads, because duties come from live grants (PF-3), as IJ-1 already does on case pages. 75f1bd08f5's body covers this only indirectly, and that commit has W1's problems.

**N2 (Nit, test evidence) · `tests/check_r172_self_serve_case_door_browser.ts:159`.** `upload-received@1440.png` is a viewport shot of the case's top. It shows the "Case opened" toast, not the Received checklist line, which is below the fold. Scenario: someone checking the evidence sees no proof of the upload in the picture. The assertion at line 157 does prove it. Fix: `line.scrollIntoViewIfNeeded()` before the shot, or take a screenshot of that line.

## Journey test (reviewer, the one score for this check)
I did not write a separate journey-test file, because the caller allowed only this file. Since round 1 (4b6b3e780b), no web file has changed: the commits touch only `case-person.ts` and two checks. So round 1's own walk still stands as UI evidence: widths 1440, 1024 and 400; axe 0 violations; the keyboard path; under 2 s.

Persona: an invited Case Manager in a self-serve firm. Path: a lead added by hand, Convert, the client's page, the offer card (choose a program), the case opens, an upload, a family member, the questionnaire link. The browser check walked this path again at 30617e41e5 (27/27). I read the screenshots `build/offer-card-program@1440.png` and `build/case-opened@1440.png`.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Case C-2026-00001 opened; upload stored as the CM's staff id |
| Next step obvious | ½ | Card is clear; the Clients door off a local copy is proved only by the pure function |
| Plain words | 1 | "The application this case is for. The prospect named none." |
| Feedback and state | 1 | Inline "Choose a program.", toast "Case … opened", case page |
| Correct data | 1 | Firm, program and `staff:<id>` audit line asserted in SQL |
| Error recovery | 1 | 422 and 409 write nothing; field error with focus |
| Accessibility and sizes | 1 | Round-1 walk (UI unchanged since) |
| Speed | 1 | Under 2 s on the isolated copy |
| Visual quality | 1 | Same layout as the company card |
| Trust and sources | 1 | Sample banner; "Simulated" client login |

**Journey score: 9.5/10** (pass).

Not tested: an LMIA file opened by an invited person (no Corporate program is released on a fresh copy; the PR says so); a non-local configuration in a browser.

Verdict: Approve 30617e41e500c39e4fe4f9804d83ec916e9183a4
