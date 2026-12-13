Title: runtime: C7.1, C7.7, C8.2, C6.11, C10.1, C11.6 — MINOR-BATCH-R2: QA-139, QA-171 plain hand-fill reasons; QA-286, QA-297 refusals where the person acted; QA-294, QA-328; 6 closed without code

Changes a shared web helper, additively: `web/src/lib/api.ts` `useAction` takes an optional `errorsInPlace` (no error toast). No migration, no contract change.

**MINOR-BATCH-R2** (the Lead's brief, runtime lane): the 12 runtime Minors QA-132, QA-133, QA-139, QA-151, QA-166, QA-167, QA-168, QA-171, QA-286, QA-294, QA-297, QA-328 from `qa/BUGS.md`, each re-checked on main e57e8e959 first.

Item: none (a minor-batch row; `task-spec.py` has no Release 1 row for it)

## What and why
Re-checked on isolated copies (:4431-:4437), main e57e8e959:

| Bug | On main | This PR |
|---|---|---|
| QA-132 | No longer happens: Preview's Online group has the later-wave note | Closed, no code (`check_c46_preview_channels` 31 PASS, exit 0) |
| QA-133 | No longer happens: removed sections are named by title | Closed, no code (`check_c42_section_titles` 12/12, exit 0) |
| QA-139 | **Still happens on IMM 5257**: its 3 North American phone boxes read "North American number parts are not in the executable set yet" (`plainWhy` matched only "is not") | Fixed: `api/src/fill-case.ts` `plainWhy` |
| QA-151 | No longer happens (PF-0bp): 400 `BODY_NOT_JSON` in our words | Proof step in the new check. Row left to qa's #6898, which closes it too |
| QA-166 | Not reproduced: the child of 10 is not asked `person.has_children` on either questionnaire | Closed, no code (proof steps in the new check) |
| QA-167 | No longer happens (QA-417, QA-446): Confirm section turns off with "Nothing to confirm"; titles, not keys | Closed, no code (proof steps) |
| QA-168 | An immigration-expert question; no code can settle it | Left open: Question for the tech lead (below) |
| QA-171 | **Raw key still happens**: the filler's "person.us_green_card_number is recorded; whether it is still valid…" reaches the screen | Key part fixed (`plainWhy` names the key by its question, else "the answer it names"). Count part: Question for the tech lead (below); row stays open |
| QA-286 | Changed: a 403 toast now shows behind the open dialog; the dialog itself says nothing | Fixed: the three Demo load dialogs say the refusal inside (Notice "Not loaded"), no toast repeats it, reopening starts clean (`web/src/App.tsx`) |
| QA-294 | Still happens: two filings' buttons are all "Correct a number…" | Fixed: "Correct a number… on <filing>", "Correct/Add <person>'s UCI on <filing>" (`web/src/runtime/submission.tsx`; each name starts with the visible words, WCAG 2.5.3) |
| QA-297 | Still happens: the refusal toast repeats its sentence twice and stays beside the success toast | Fixed: Case team refusals show only under their field (`web/src/runtime/team.tsx`, `errorsInPlace`) |
| QA-328 | Partly: the option's name selected it; its note and card did not | Fixed: the option's words are one label; the radio's name stays the way's words (`aria-labelledby`) (`web/src/runtime/item-channels.tsx`) |

Records: `qa/BUGS.md` rows QA-132, QA-133, QA-166, QA-167, QA-286, QA-294, QA-297, QA-328 moved to `qa/BUGS-CLOSED.md` with the proof (the no-code closures are provisional until qa confirms); QA-168 and QA-171 stay open with their question. QA-139 and QA-151 are left alone in the records: qa's #6898 (opened during this build) closes them, so both PRs do not move the same rows.

**Plan.** 1. Re-check each on main with its own check or a probe. 2. Close those that no longer happen, with proof. 3. Fix the rest, each with a step that fails without it. 4. Records.

Duplicate check: searched `BACKLOG*.md` and `history/BACKLOG-done-*.md` (MINOR-BATCH-R2 and the 12 ids: none), open PRs' titles, bodies and files (found #6898, qa's close-by-evidence sweep A, which closes QA-139 and QA-151 as Superseded; I disagree on QA-139, see Questions), `qa/BUGS.md` and main's code; none other.

Kept clear of open PRs' files: `item-channels.tsx` and `App.tsx` are also changed by #6883 (type scale) and `App.tsx` by #6866 (code split): different lines (the option card's outer `div` line, which #6883 edits, is left untouched). `api/src/demo.ts` (#6799) is not touched. `qa/BUGS.md` is edited by several qa PRs: only these rows change.

## Done when
Done when: `check_minor_batch_r2_browser.ts` and `check_c82_record_browser.ts` pass on the branch, each fix's step fails on main's app code, and the reviewer approves. Stop after 3 tries (1 used).

* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_minor_batch_r2_browser.ts 4436 xr_studio_rt_mbr2` (by hand; through `run-suites.sh` too) (new; isolated copy): **25/25, exit 0**
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_c82_record_browser.ts 4437 xr_studio_rt_c82b` (new QA-294 step): **41/41, exit 0**

Mutation: the 7 app files put back to origin/main (tests kept), web rebuilt → `check_minor_batch_r2_browser` 12/19 exit 1 (FAIL QA-139 ×2, QA-171 ×2, QA-286 "inDialog empty", QA-328 "note selects it", then it stops); `check_c82_record_browser` 28/30 exit 1 (FAIL QA-294: `["Correct a number…", …]` twice). QA-297's steps come after the stop; it was reproduced by the walk on main before the fix (toast "Say why the representative changes (at least 5 characters). Say why …" left beside "Representative of record changed").

Explainer: not applicable (small wording and behaviour fixes on existing screens).

## Checks (on the head)
* `run-suites.sh --changed origin/main..HEAD` selects ALL (1080: `web/src/lib/api.ts` is shared), so per `/next` §4 the suites of the touched code ran by their usage lines: see the comment below (`run-suites.sh --only` with c116 channels, c10.1 Demo menu, bk19 validate, b107 representative copies, c76 readiness, bk13 zero-code run, and the two above). The PR's GitHub check runs the rest.
* `run-suites.sh --only "check_c116_channels_browser.ts check_c10_1_browser.cjs check_bk19_validate_browser.ts check_b107_representative_copies.ts check_c76_readiness.ts check_bk13_zero_code_run.ts check_c82_record_browser.ts"` on cf68334acb: all 7 PASS (55/55, 12/12, 15/15, 28/28, 91/91, 45/45, 41/41); `check_minor_batch_r2_browser.ts` through `run-suites.sh --only` after the usage-line fix: 25/25, exit 0.
* `node product/tools/graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 → 413; eslint on every changed file: clean.
* Walk at 1440 px (the new check is the walk, with axe WCAG 2.2 AA on each dialog): Demo › Load the configured checkpoint as the Case officer; case page › Change channel: IMM 5257; Case team › Change representative.

On the demo: as Case officer, Demo › Load the configured checkpoint… › Load: the dialog says "Not loaded: Case officer (simulated) does not hold the author duty". On a case: Change channel › click an option's description; Case team › Change representative with no reason (one message, under Reason).

Docs read: none (no new library API; `useMutation`'s `reset()` is already used in this app)

## Review
* Round 2 at cf68334acb (diff since bffd867979): **Approve**, 0 Important, 0 new Nit; N1, N2 fixed, N3 accepted as a follow-up. Then the usage-line correction above (a comment-only change to the check), so a fresh reviewer reads the whole head.
* Round 1 at bffd867979 (whole head, fresh `screen-reviewer`): **Approve**, 0 Important, 3 Nit, 1 Pre-existing (`qa/reviews/claude-youthful-shannon-7wocfs.review.md`). It ran both checks on its own copies (25/25, 41/41).
  * N1 (the new check's usage line lacked `--tsconfig studio/api/tsconfig.json`): first fixed in cf68334acb by adding the flag to the usage line, but `run-suites.sh` then refused the line (it adds the flag itself and wants `tsx studio/tests/<file>`). Put back as `tsx studio/tests/…`, with a comment line saying to add the flag by hand; `run-suites.sh --only check_minor_batch_r2_browser.ts` 25/25, exit 0.
  * N2 (the key pattern missed `document.` keys and could rewrite part of a typed e-mail such as `info@employer.ca`): fixed in the next commit (`document.` added; never inside an address or a domain), with two new steps in the words part of the check.
  * N3 (Ready to file has no caption fallback for a key no one is asked, where Prepare application has): not fixed; the reason still never shows the key ("the answer it names"). Left for a follow-up.
  * Pre-existing P1: the author's Preview (`web/src/pages/preview.tsx:167`) prints the filler's raw reason; a screens-lane row.
* C6.11's own browser check (`tests/runtime/check_c611_team_browser.cjs`, after `setup_visitor_visa.ts`): 22/22, exit 0.

## Questions
* **QA-139 vs #6898:** #6898 closes QA-139 as Superseded, but on main e57e8e959 the principal's IMM 5257 copy still lists 3 phone lines with "North American number parts are not in the executable set yet" (the C7.7-17 check reads only IMM 5707's copy). Question for the tech lead: keep QA-139 open until this PR merges (my recommendation), or let #6898 close it and this PR stand as the fix.
* **QA-171, count part:** the IMM 5257 card reads "5 facts to answer or confirm before filing" beside a draft copy; a copy made before every fact is confirmed is allowed today. Question for the tech lead: close the count part as worded (my recommendation), or should the copy wait?
* **QA-168:** needs the immigration expert (none booked, P-541). Question for the tech lead: keep it open, labelled Sample, until IRCC's words or the expert settle it (my recommendation).
* `tests/qa/check_qa_vv_1102_probe.ts` (qa's) still FAILs its QA-151 line on main: its regex also refuses our own sentence "not valid JSON" (11/12). Left to qa.

Cost: US$0 (no live AI call). Context share: about 45%.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowSr5R7FgHWJhdFcD1
