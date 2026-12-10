Title: runtime: IR-2b — realistic names in the demo seed, no "(Sample)" suffix; validated hashes recomputed only by familyFactsHash, filled values proven unchanged

## Explainer
What changed: the demo's people now have realistic, made-up names instead of "Client A (Sample)", "Representative (Sample)" and the like. The one "Sample data" ribbon (IR-2a) stays and says the people are made up.
* The family case SAMPLE-VV-FAMILY-1 (`samples/sample-cases.json`): Priya Raman (principal), Arjun Nair (partner), Meera Raman (child), Kiran Raman (child 18 or over). The study-permit family: Lucas Moreau, Camille Moreau, Leo Moreau. The thin case (`samples/finished-story.json`): Tomas Novak.
* The Sample firms' staff (`samples/firms.json`, display names only): Elena Marchetti (representative, Owner), Jordan Reyes (case officer), Daniel Osei (second representative), Hannah Lindqvist (solo representative). Their legal-name fields, emails, licences and the forms' facts are unchanged.
* The saved Adobe read-backs (`samples/validated-imm5257.json`, `samples/validated-imm5257-paper.json`): only each copy's `person` and `family_facts_hash` changed, written by the checked-in `tools/ir2b-recompute-validated-hashes.ts` through `familyFactsHash`. Before it writes, the script finds, for every saved read-back, the copy whose hash under the OLD names equals the saved hash (the same facts) and whose `valuesHash` equals the saved `values_sha256` (byte-identical filled form fields); it stops if any read-back has no such copy, or if a fact's own value is a person's name. All 5 matched; `values_sha256`, `copy_sha256` and `validated_sha256` are untouched.
* The demo reset (`platform/identity/demo-reset.ts`): the seed never changes an existing staff row, so on a database seeded before this PR (the Mac demo) the reset now gives a Sample staff member the seed's new name only while their name is still the one the seed gave before (`FORMER_SAMPLE_NAMES`); one audit line each (`platform.staff.renamed`, actor `system:demo-reset`, before and after); a name a person changed is kept.
Why: IR-2b (BACKLOG; second track `design/second-track-IR-rows-2026-12-07.md`, Lead 44 on #5580), after IR-2a merged.
What could break: tests that read the seeded names (13 updated here); tests that make their own people by SQL or API with "(Sample)" names keep them (pf4ps, as2*, c72, j_107, qa285, b99, c102, aud4s: their own fixtures). The forms are unchanged: the names on the filled PDFs still come from the existing sample record ("CLIENTA EXAMPLE" and so on), not from the display names; renaming those would change the filled values and void the Adobe validations (the row's stop).

Duplicate check: searched BACKLOG.md (IR-2, IR-2a-d rows), history/BACKLOG-done-*.md, qa/BUGS.md, open PRs (titles and branches: none for IR-2b, realistic names or the demo seed's names) and main's code (`samples/*.json`, `api/src/demo*.ts`, `sample-validated.ts`); none.
Docs read: none (no new library API).
Card unchanged: api/src/MODULE.demo.md and api/src/platform/MODULE.md (their row files `MODULE.demo.rows/IR-2b.md` and `platform/MODULE.rows/IR-2b.md` name the new test, the tool and the reset step).

## Plan
1. A browser check first (`tests/check_ir2b_realistic_names_browser.ts`): Demo › Reset, then the finished story; IR-2a's walk of screens 3-10 at 1440 px finding no "(Sample)" suffix after a name; the validated-copy words; the lock button.
2. The renames in the three sample files.
3. `tools/ir2b-recompute-validated-hashes.ts`, run on a copy that loaded the finished story with the new names (check mode, then `--write`, then check mode again: unchanged).
4. The reset's staff rename, audited.
5. The tests that read the seeded names.

## Done when; stop after 3 tries on any one failing check
Done when: `tests/check_ir2b_realistic_names_browser.ts` passes on an isolated copy:
* after a demo reset, screens 3-10 (Home, Plan and billing, Pipeline, Leads, a prospect, its sent retainer, the client's signing link, the family case and its People tab, the questionnaire) show no name with a "(Sample)" suffix;
* "Validated copy uploaded back" still shows on the family case, and the finished story still says "4 validated in Adobe on the Mac and read back equal" (release 1) and "Kiran Raman's Paper IMM 5257 was validated in Adobe on the Mac and read back equal" (the hash test: the saved hashes match the copies under the new names);
* the reset renames staff still holding the old seeded name, with an audit line, and keeps a name a person changed.

Mutation: saved read-backs not recomputed (old hashes kept with the new names) -> the two validated-copy steps fail (30/32, exit 1)
Mutation: demo-reset.ts without renameFormerSampleStaff -> "the reset renames Sample staff …" and 8 screen steps fail ("Representative (Sample)"; 20/31, exit 1)
Mutation: demo-reset.ts renames any Sample staff name (the FORMER_SAMPLE_NAMES guard removed) -> "a name a person changed is kept by the reset" fails (exit 1)

## Left on purpose (question for the tech lead)
Two "(Sample)" words stay on screens 3-10; the check names them and skips only these two:
* "Team (Sample)" on Plan and billing: the plan catalogue's name, written by the PF-3 migration (`20261114015002_pf3_platform_tables`) in every environment, not a sample file; prices are billing. Recommendation: a separate small row (a data migration renaming the three Sample plans, or a display rule on the billing page), the Lead's call because it changes what every environment shows.
* "Letter of invitation (Sample)" on the case: a document kind marked Sample until the immigration expert confirms it (`api/src/documents/case-kinds.ts`), a reasoned label like IR-2a's kept milestone pill, not a name. Recommendation: keep.
Also not changed: the firm names ("Sample immigration firm", "Sample solo practice") carry no suffix; the firm name and logo are IR-2's wider scope (IR-3 header), not this row.

## Checks
Suites by their usage lines on isolated copies, live AI off, US$0, no priced button pressed (`run-suites.sh --only`, SUITES_OUT in the lane's scratchpad):
* `check_ir2b_realistic_names_browser.ts` 32/32, exit 0 (on the merged branch, in the run-suites pass); earlier on the copy before the hashes were recomputed: 30/32 (the two validated-copy steps), then 32/32 after `ir2b-recompute-validated-hashes.ts --write`, whose second check run printed "already hold the new names", exit 0.
* PASS, exit 0: `check_aud3_access.ts` 68, `check_aud4_firm_log.ts` 33, `check_b104_checkpoint.ts` all, `check_c102_story_validated_match.ts` 15, `check_c69_runs.ts` 98, `check_c82_record_browser.ts` 40, `check_csd6_reads_browser.ts` 19, `check_csd6_reads_keep.ts` 51, `check_csw1_firm_id.ts` 47, `check_fo2_leads_prospects.ts` 119, `check_forms_b116_own_unmapped.ts` 18, `check_forms_b99_family_hash.ts` 8, `check_ir6_case_overview_browser.ts` 46, `check_qa285_validated_files.ts` 15, `check_csc1s_decision_browser.cjs` 52; after their fix: `check_bk12_sample_case.ts` 34/34 and `check_c69_page_browser.cjs` 55/55 (exit 0).
* `check_pf4_identity.ts` 120/120, exit 0, by its own usage line (copy `pf4`; inside run-suites the copy is renamed `runtime_*` and its hard-coded `xr_studio_pf4` is missing: a harness naming matter, not this PR).
* `tests/runtime/check_c611_team_browser.cjs` 22/22, exit 0; `tests/qa/check_qa447_self_review_record.cjs` all passed, exit 0.
* Pre-existing, same on main: `tests/runtime/check_c611_team.ts` 69/70 (exit 1; the IMM 5475 designated-individual keys step; main at 471857333f: the same 69/70); `tests/qa/check_qa231_walk.cjs` 11/13 (exit 1; the two "Components touched" steps; main at 471857333f: the same 11/13); its family-names step passes with the new names.
* `tests/journeys/j_77.ts`: W3 used to expect "Approved (Sample)" / "Refused (Sample)" in the decision history, the suffix IR-2a took out of `case-decision.tsx`; fixed in f601fe5b41 (now "Approved · decided" / "Refused · decided"); CI's walk j_77 passed on f601fe5b41.
* Not run: `tests/runtime/check_c611_ja2_browser.cjs` (its usage needs Demo › Reset and Load the configured checkpoint by hand first); its two regexes now read the new staff names. CI runs the rest.
* `graph.mjs --check` exit 0 (G1 0, G2 0, G4 0, G5 0); `count-any.mjs --against origin/main` 413 (base 413), exit 0.
* Mutations above: each run on a copy and caught (exit 1), then reverted.
* Walk at 1440 px: the browser check walks screens 3-10 as the Owner and the client (Playwright, 1440 x 900).

## Merge of main and the fixes it needed (8267210b30, f601fe5b41)
* 8267210b30 merges origin/main; it brings QA-IR6-TZ (760940b32e), main's own fix for `check_ir6_case_overview_browser.ts` "overdue / due today" (not this PR's code).
* f601fe5b41: `check_c10_1_configured.ts` row 11 and `acceptance/C10.1.test.ts` R11b part B check for realistic names with no "(Sample)" suffix (they required "Sample" in each name); `tests/journeys/j_77.ts` W3 reads the suffix-free decision history.
* At f601fe5b41 (`run-suites.sh --only`, exit 0): `check_c10_1_configured.ts` 48 passed, 0 failed; `check_bk12_sample_case.ts` 34/34; `check_ir2b_realistic_names_browser.ts` 32/32; `check_ir6_case_overview_browser.ts` 46/46. eslint through `eslint-report.py` PASS, 0 findings beyond the baseline, exit 0; `check-quality-gates.sh` 15 passed, 0 failed, exit 0.
* CI on f601fe5b41: ci, pr-rules, walks j_8 and j_77 green.

## Representative of record first by name (ec75624fab, 14b2a42d64)
* pr-suites part 3 on 36c44f2f07: `check_fo3c_consultation_agreement.ts` 48 passed, 2 failed (DW4, DW5). Cause: the consultation agreement's signatory rule (`front-office/booking/consultation-agreement/service.ts` signatory(): licensed representatives "named first by name") now picks "Daniel Osei" (user-T), who sorts before "Elena Marchetti" (user-R); the tests hard-coded user-R. The rule is unchanged; the tests now follow it, with a set-up step naming the order.
* Knock-on in the demo (question for the tech lead): a consultation hosted by someone with no licence record (Jordan Reyes) now goes to Daniel Osei for signing, where it went to the Owner while the names were "Representative (Sample)" / "Second representative (Sample)". Recommendation: keep (the rule is FO-5's / BR-3's, the order follows it).
* Local, `run-suites.sh --only`, exit 0: `check_fo3c_consultation_agreement.ts` 51/51; `check_fo3c2_consultation_agreement.ts` 66/66 (B1 failed the same way before its fix); `check_fo5_retainers.ts` 248, `check_fo5b_retainer_checklist.ts` 28, `check_fo5d_decline_withdraw.ts` 41, `check_fo5p_preview.ts` 25, `check_fo6_signing.ts` 47, `check_fo6_signing_api.ts` 71, `check_fo6d_any_document.ts` 42, `check_fo6_door.ts` 42, `check_fo6_4d_signed_downloads.ts` 25, `check_fo10p2_sharing.ts` 37, `check_fo2w_won_event.ts` 19, `check_pf117_deactivate_handover.ts` 34, `check_tk5_task_handover.ts` 12, all 0 failed.

## Merge of main (b00e03fbef) and the Sample consultation type's name
* pr-suites part 5 on bcddf8c741 (CI tests the merge with main): `check_ir2b_realistic_names_browser.ts` screen 3 Home found "Free consultation (Sample)". Cause: main's PL-18 (#5909) added a Today section to Home that shows today's bookings with their type name, and DEMO-LINK's seeded type (`front-office/booking-seed.ts` SAMPLE_TYPE) was named "Free consultation (Sample)".
* b00e03fbef merges origin/main (no conflict). The seeded type is now named "Introductory consultation" (first "Free consultation" in d206a4081e, which collided with the types several journeys create under that name, walk j_48: "resolved to 2 elements"); its description still says "Sample consultation type for the demo", so it stays marked Sample (AGENTS rule 4). The demo reset (`identity/demo-reset.ts` renameFormerSampleType) renames that type (slug `sample-free-consultation`) only while it still holds FORMER_SAMPLE_TYPE_NAME and is not deleted (soft), firm-scoped, in the reset's transaction, with one `booking_type.updated` audit line (actor `system:demo-reset`); a type name a person changed is kept. `check_demo_link_seed.ts` (0) now checks the name has no "(Sample)" suffix and the description is marked Sample.
* Local, `run-suites.sh --only`, exit 0: `check_ir2b_realistic_names_browser.ts` 34/34 (two new steps: the reset renames the type, with an audit line; a type name a person changed is kept); `check_demo_link_seed.ts` 10/10; `check_fo3c_consultation_agreement.ts` 51/51; `check_fo3c2_consultation_agreement.ts` 66/66. Type check (`tools/typecheck.mjs`, CI's command): PASS, no new type errors, exit 0.

Mutation: demo-reset.ts without renameFormerSampleType -> "the reset renames the Sample consultation type …" and screen 3 Home fail (32/34, exit 1)
* Review round on d206a4081e (Changes, 1 Important): `tests/journeys/j_43.ts` R1.43 C2 expected "Free consultation (Sample) — Sample Booker"; it now builds the title from `SAMPLE_TYPE.name`. Its Nit: the reset now skips a soft-deleted type and updates only while the old name holds.
* `tools/demo-smoke.mjs` (demo-update.yml, run on the live demo after a merge) finds the type card by either name: the deploy does not reset, so the live demo keeps "Free consultation (Sample)" until its next Demo › Reset.
* CodeQL on 6dadd9d3ca (incomplete string escaping in demo-smoke's built regex) and gates on 7f206e1e4a (eslint, an unused constant): demo-smoke now matches with a literal regex, `/Introductory consultation|Free consultation \(Sample\)/`.
* Local on the final code, exit 0: `run-suites.sh --only` `check_ir2b_realistic_names_browser.ts` 34/34, `check_demo_link_seed.ts` 10/10, `check_fo3c_consultation_agreement.ts` 51/51, `check_fo3c2_consultation_agreement.ts` 66/66; walks by `walk.mjs`: j_43 16 PASS 0 FAIL, j_48 41/0, j_49 30/0, j_42 33/0; `tools/typecheck.mjs` PASS (no new type errors); eslint through `eslint-report.py` PASS (no finding beyond the baseline); `check-quality-gates.sh` 15 passed, 0 failed.

## The case team first in the notes' people read (csnt1d)
* pr-suites part 7 on 8ae90c809f: `check_csnt1d_panel_browser.cjs` review M3 failed twice (status 200, 25 ms). Cause: `case-access.ts` staffWhoMaySee orders on-case people first, then by display name; the Owner (user-R) and the case officer (user-O) are both on that case, and "Elena Marchetti" now sorts before "Jordan Reyes", so `people[0]` is user-R. The read is unchanged; M3 now checks what it names: every on-case person comes before every other, the case officer is one of them, no Bulk person is, and all 1,000 are listed (the UI step DP7, whose list leaves out the writer, still checks the case officer first).
* Local, `run-suites.sh --only check_csnt1d_panel_browser.cjs`: 56 passed, 0 failed, exit 0. Searched tests, acceptance, web, api and tools for the old staff names (only fixed audit-text fixtures in `check_aud4s_activity_log_browser.ts` remain) and for first-element staff checks; none other found.

### The walls check's list of command-line tools (csw4, CI part 12)
CI part 12 failed `check_csw4_walls.ts` on 250170e7d7 (63 passed, 1 failed). Its list check pins the exact set of tools under `tools/` that query a firm-walled table, and IR-2b's `tools/ir2b-recompute-validated-hashes.ts` was not on it. That tool already sets its firm (`withFirm`), so `unsetTools` was empty; only the pinned list was out of date. The list now names it, and the comment says why. Local re-run: csw4 64/64. This merges with main without conflict, and main's copy of the line is the same as ours was.

### The review page's "who typed it" (c83, CI part 20)
After the billing lock was cleared, part 20 failed `check_c83_review_browser.cjs` walks 4 and 9 on f6a00aeca1 (22/24, the same two on its retry). Both checked for the literal "Case officer" as the name of who typed a change. The seeded user-O now has a realistic display name, so the page shows that name. The test now reads the officer's display name from `platform_staff` (by `actor_id`, in the case's firm), checks in a new set-up step that the name is not empty, and expects "changed by <that name>". Local run: c83 25/25. I also ran the CI suites that look for role words as people's names: c75 28/28, qa446 45/45, w1_qa51 21/21.

### The forms' person in the who-fills check (qa403, CI part 24)
On 2f7a288bb6 every check passed except part 24: `check_qa403_who_fills.ts` C7.1 "IMM 5476 and IMM 5475 generated for Client A with nothing by hand" failed, twice, with detail `{}`. The test looked for the forms of the person whose name matches `/^Client A/`, but the Sample family's principal applicant is now "Priya Raman", so it found no copy. The test now reads the principal's name from `samples/sample-cases.json` (`cases["vv.single"].principal`, the file the seed reads) and matches the start of the person's name against it. A failure now names the principal and the people the forms list. Local run: qa403 37/37. The other old-name hits in CI suites (as2a, as2d1, as2d2, c72, b99, qa285, c102 and the rest) build their own people or fixtures and passed on 2f7a288bb6.

### Hand-over (10 Dec, about 03:2x IST): the merge queue's regression packs C8.3 and C9.5
**State.** On 81f3657a78, 56 of 56 PR checks were green, and Mergify queued the PR at 21:00:58Z. It left the queue at 21:40Z (run 48404311840) because two protected regression packs (`acceptance/`, run by `tools/works-set.mjs --pool`, not part of `pr-suites`) failed twice each. Both failures come from the rename:
- **C9.5** (job 148665289016), `setup: the family's four people are on the case …`. `person(role, adult)` told the adult child apart by `/18 or over/` in its label, but the label is now "Kiran Raman".
- **C8.3** (job 148665288926), `C8.3-10 pass …`. The check `changed by Case officer` expected the old role-word name, but the officer is now shown by display name.

**Fix (test packs only; no app code changes).**
- **C9.5:** the adult child now comes from the data the seed opens the case from: `samples/sample-cases.json` `cases["vv.single"]`, the child whose made-up date of birth is 18 or more years ago. The test still looks people up by role, and its failure detail now also prints the adult names.
- **C8.3-10:** the test reads the officer's `display_name` from `platform_staff` (`actor_id`, in the case's firm) and expects `changed by <that name>`. It keeps the `^Approval withdrawn: .+ changed by ` shape.

**Next steps.**
1. Run `node tools/works-set.mjs --pool "C8.3,C9.5"` from the studio folder. It needs the demo database, so run `product/tools/cloud-setup.sh` first after a container restart. It must exit 0.
2. Get a fresh reviewer to approve only the diff 81f3657a78..<new head>.
3. Stage `Reviewer: Approve <that head>` in the `.approve` file, in a commit that changes only that file, and push. Mergify requeues on green.

The limit is 3 tries; after that, ask on the PR with the log line. Try 1 of the 3 is this fix.

**Result of try 1.** `works-set --pool "C8.3,C9.5"` exited 0 locally (C8.3 25/25, C9.5 49/49). The reviewer approved d0380e914f, and that approval was staged in 02673ac53b. All 56 PR checks then passed on 02673ac53b.

### Merge of main (0e53dacafa) and the j_77 conflict
After those checks passed, GitHub marked the PR as conflicting with main (`dirty`), so I merged origin/main (88 commits) into the branch without rewriting history. The only conflict was `tests/journeys/j_77.ts`, W3. Main had tightened the history pattern to `^Refused · decided ` / `\nApproved · decided `, and this branch had changed the recorder's name. The merged line keeps main's stricter pattern and expects `recorded by Elena Marchetti`. I searched main's new changes for the old role-word names and found none besides that line. Local walk: j_77 77/77, exit 0.
