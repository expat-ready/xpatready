# Fresh review: #7016 `claude/runtime-minor-batch-r3` (MINOR-BATCH-R3)

Fresh reviewer (REVIEW.md §6 step 3): no earlier round on this PR; the whole head 9e0c5e5f82 against `git merge-base origin/main HEAD` (4874715276), 24 files. The earlier review files were not read. Not a risky PR in REVIEW.md §5's sense: the auto-logout change in `platform-settings/service.ts` changes only the refusal's words (`refine` to `superRefine`, same condition `idle >= absolute`); no money, permission, schema, migration or CI file.

**2 Important, 3 Nit, 0 Pre-existing** (the builder's own three Pre-existing in the PR body are not repeated).

## What I ran (no :4400, no demo database, no model call)
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r3.ts`: **20/20, exit 0**.
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo9a_phone_edit.ts` (its own scratch database, dropped at the end): **42 passed, 0 failed, exit 0**, all five QA-540 lines PASS.
* Read each fix against its source: `possibleMatch` (`sales/arrival.ts:50`), `keptBetween` (`duplicates/merge/review.ts:133`), the round lines `said` (`engine/runtime/form-review.ts:170-172`, severities upper case, `SEVERITIES` line 36), `placedWords` (`sales/arrival.ts:62-67`), `coldFrom` and `isOpenDay`.
* Compared `qa/BUGS.md` at origin/main, at the merge base and at HEAD (finding 2).
* Not run here: `check_c75_review_runs_api.ts` (needs a copy with `STUDIO_MADE_UP_REVIEW_RUNS=1`), `check_pf115`/`pf116`, the C6.12 pack, the 888 changed suites (`pr-suites` runs them).

## Each fix
| Bug | Correct? | Scope and permissions | Root cause or symptom | Test fails without the fix? |
|---|---|---|---|---|
| QA-894 | Yes: `openDaysSince` walks local dates at the same wall-clock minute, same open-day rule and "no weekday open" fallback as `coldFrom`; `Math.max(n, …)` keeps it at least the setting; capped at 731 calendar days; the 5-minute scan (`service.ts:175`) does not count | One-record read after `reads.lead/prospect` (unchanged) | Root cause | `markOf` yes; the route's `count = true` no (finding 1) |
| QA-891 | Yes, server and form give the same sentence with the absolute minutes | n/a | Root cause | Yes (`check_minor_batch_r3`, pf115, pf116) |
| QA-367 | Yes: `ROUND_REASON` matches `said`'s `"<round>: <SEVERITY> · <reason>"`; "raised nothing" and "failed the rules" lines carry no reason and are skipped; React escapes the model's text | Staff Ready to file only | Root cause | Yes (`whyOf` unit lines; c75 line by the body's mutation) |
| QA-540 | Yes for both staff routes: the flag goes only on the edited person's open, unflagged leads, inside the existing row-locked transaction, after `seen()`; `possibleMatch` is firm-scoped and skips merged-away records; Kept separate is honoured | `firmScope` on the `updateMany`; route visibility unchanged | Root cause (both phone-writing staff routes; import creates people and does not edit them) | Yes, I ran it: the FIX, fail-side, Kept-separate and email-and-phone lines |
| QA-620 | Yes: `placedOf`'s three patterns match `placedWords`' four outputs, including after ", flagged as a possible match"; the id is shown only as a name | Names through the screen's own `nameOf` | Root cause | `placedOf` yes; its use in `lead-owner.tsx` no (finding 1) |
| QA-414 | Yes: HELD while `fs.spouse` is absent from the fee table **or** not released; an ordinary PASS/FAIL once released | n/a | Root cause (the guard read only half of "its part is absent") | By the body's mutation |
| QA-384 | Concept example now the length limit, which `checkValue` still refuses | n/a | n/a | n/a (records) |

## Findings

**1. Important: the QA-894 and QA-620 fixes are proved only in their helpers, not where the screen uses them** (test proves helper only). The PR claims "a lead idle for weeks reads its real open-day count under Follow-ups" and "a lead's Owner history says which rule gave it to whom", and Done when says "each fix's line fails with the fix reverted". But revert only `api/src/front-office/automation/recipes/service.ts:210` (`markOf(…, this.#now(), true)` back to no `true`: since review r1, counting is opt-in and off by default) or only `web/src/modules/front-office/sales/lead-owner.tsx:79` (drop `${placedOf(x.summary, nameOf)}`), and every named check still passes: `check_minor_batch_r3.ts` imports only `markOf`/`placedOf`; `check_fo12b_recipes.ts:152-165` reads `svc.ofRecord(…).goingCold` but never `openDays`; qa's `check_qa_r1_36_walk.ts:102` takes any `\d+`; `check_fo4as_assign_browser.ts` never reads the "Arrived" line. The body's mutations change only the helpers. Each bug returns with one line removed and nothing fails. Fix: one line in `check_fo12b_recipes.ts` asserting `ofRecord(R, "lead", cold.id).goingCold.openDays` is the real count, above the setting, for a lead idle longer than the setting; and one line in `check_fo4as_assign_browser.ts` (or an API-side owner-history read) that a rule-placed lead's history reads "the round-robin rule gave it to <name>" / "the default owner rule gave it to <name>". Each one must fail with its wiring line reverted.

**2. Important: the merge of main (9e0c5e5f) puts four `qa/BUGS.md` rows back to their old state, wiping main's records** (bad merge resolution; AGENTS.md rule 8 "records keep their facts"). The commit message says "both sides' rows kept", but against main the PR turns QA-370 (`qa/BUGS.md:112`) and QA-372 (`:114`) from "Fixed (MINOR-BATCH-S3, branch claude/fervent-pasteur-nzd8db …; check `tests/check_minor_batch_s3.ts` …)" back to "Open". It turns QA-371 (`:113`) from "Fixed in part (MINOR-BATCH-S3 …) Left open: …" back to "Open". It also drops QA-413's (`:93`) "Open, in part: re-checked on main 9675287ce, the page no longer scrolls sideways at 400 px … left for after it (MINOR-BATCH-S3)". These rows are not part of this batch. Origin/main has those words (from #6921), and HEAD would overwrite them. Check: `for r in origin/main HEAD; do git show $r:…/qa/BUGS.md | grep -E '^\| QA-(370|371|372|413) '; done`. Fix: take origin/main's text for those four rows. After that, `git diff origin/main...HEAD -- qa/BUGS.md` should show only the eight rows this PR moves (seven to BUGS-CLOSED.md, QA-420's note).

**3. Nit: Kept separate hides every other match, not only the kept-apart person** (incomplete match search). `people/edit.ts:47-48`: `possibleMatch` returns only the newest live person with the number. If that person is Kept separate from the edited one, nothing is flagged, even when an older third person has the same number and no decision. Fix: pass the kept-apart id as a further exclusion and ask again (or filter in the query). This happens only with three people on one number and one decision, so it is safe to leave for a later row.

**4. Nit: a timing assertion in a unit check** (flaky under load). `tests/check_minor_batch_r3.ts:332-333` fails above 40 ms a call (about 12 ms here). On a loaded CI runner that can go red with no code cause, which is QA-420's own class. Fix: assert the cap by a count, not the clock. For example, idle five years and idle ten years give the same `openDays` with `openDaysMore`; the line at :330-331 already nearly does this.

**5. Nit: the PR body misstates the capped words.** The body (QA-894 row) says the screen shows "more than 731 open days". `follow-ups.tsx:69` actually shows "more than <open days counted in 731 calendar days>" (523 in the check). The screen is right and the body is wrong. Fix the body's words.

## Journey test (reviewer role)
Not scored on this check. This is a runtime minor-bug batch with no screen item (`Item: none`), and the tech lead allowed this reviewer one file and no copy of the app. So I did not walk it in a browser at the builder's ports. The journey score for these fixes stays with qa, which confirms the provisional rows. Finding 1 is the gap that a journey or a wired check would close.

## Questions (left-out work, P-582)
The PR body already names it: QA-302/QA-76 (#6898), QA-412, QA-213, QA-254, QA-541, QA-1086 (files of open PRs), QA-798 point (1), QA-1146 (Question 1), `setup_vv_m3.ts` S2w/S7a (Question 2), qa's `check_r133_phone_doors_http.ts` 403 (Question 3), QA-420 off QUARANTINE (Question 4). Nothing more to add.

Verdict: Changes 9e0c5e5f8276766022d12bf90920a0a76cafc2d7

## Round 2

Diff only (REVIEW.md §6): `git diff 9e0c5e5f82..a4053ae380`, 5 files: `qa/BUGS.md`, the PR body, this file (round 1 committed word for word), `tests/check_fo12b_recipes.ts`, `tests/check_fo4as_assign_browser.ts`. No app code changed.

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff; round 1's Nits 3-5 are left by the builder, as allowed).

* **Finding 1 (wiring untested): fixed.**
  * QA-894 is fixed and I checked it. `check_fo12b_recipes.ts:154-155` reads the route's own service (`svc.ofRecord`) and asserts `openDays` equals the open days really passed, and that this is more than the setting of 7. I ran it with no server: **57 passed, 0 failed, exit 0**. Then I took `true` out of `recipes/service.ts:210` `markOf(…)`: **56 passed, 1 failed, exit 1**, `FAIL QA-894 FIX (R1.36) … {"got":7,"want":8}`. I restored the file; `git status` is clean.
  * QA-620 is fixed, but I did not run the browser check. `check_fo4as_assign_browser.ts:137-146` writes a `lead.created` audit line in `placedWords`' own words for a web-form lead. It then reads the Owner history on the screen and requires "Arrived; the default owner rule gave it to <name>" with no staff id. The line goes through `lead-owner.tsx:79`, so taking out `placedOf` makes it fail. This browser check needs a server, which this round did not allow, so its numbers (28/0, and 27/28 with the mutation) are the builder's.
  * The audit line is written by hand, not by a real arrival. That is acceptable: the screen is what is under test, and `placedWords`' words are proved against `placedOf` in `check_minor_batch_r3.ts`.
* **Finding 2 (the merge undid other work's records): fixed.** At HEAD, the QA-370, QA-371, QA-372 and QA-413 rows of `qa/BUGS.md` are byte-identical to origin/main's (the same md5 on both). `git diff origin/main...HEAD -- qa/BUGS.md` now touches only this PR's rows: QA-420's note and the seven rows moved to BUGS-CLOSED.md.

Verdict: Approve a4053ae3806263a1be48e4a744aa18cd3eccad41
