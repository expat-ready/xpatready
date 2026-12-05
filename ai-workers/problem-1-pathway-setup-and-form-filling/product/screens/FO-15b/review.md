# FO-15b review, round 1: the lead's assessment API through EligibilityPort (the eligibility port)

2 Important, 3 Nit, 1 Pre-existing

* **Row:** FO-15b (runtime, front office: assessment API; part of R1.106, pathway assessment AS-1). Branch `claude/runtime-fo15b`, head `562eacfb2b39a229fe5002560e023c8ead5580d5`. Stacked on FO-15a (`b3a16c1e2a`, not on main), so the diff read is `git diff b3a16c1e2a..562eacfb2b` only.
* **Risky PR** (REVIEW.md §5): a migration that changes a trigger function and grants (permissions, personal data). Each Important below is fixed, or resolved with a one-line reason, before Approve.
* **Reviewer:** a fresh context that did not build it. Scratch databases on 127.0.0.1:54329 only; nothing on :4400. No model call (US$0).
* **No screen.** screen-review's D1-D20 and BIC table do not apply (API and one migration). The journey score is below, on the API journeys.

## What I ran (on the head commit)
| Check | Result |
|---|---|
| `tests/check_fo15b_assessment_api.ts` | 33 passed, 0 failed |
| `tests/check_pf21d_fo_eraser.ts` | 57 passed, 0 failed |
| `migration-slots.py check b3a16c1e2a..562eacfb2b` | PASS: 1 new migration, after 20261204060000 |
| Trigger column lists vs FO-15a's table definitions (`20261204060000…/migration.sql`) | Match: `fo_assessment` pins all 11 columns except `result`, `reason`; override pins all 8 except `note`, `reason`; review pins all 5 except `note`. Column grants match the exception. The stamp triggers are INSERT-only on these three tables, so an erasure UPDATE does not change `created_at` / `at`. |
| My own import-reach scan from `/api/link`, `/api/portal`, `/api/hooks` controllers | link and portal: no reach. hooks: reach `sales/prospects.ts` → `wonAssessmentOf` (the signing webhook writes `prospect.won` to the outbox; the hook's response does not carry it). Not a leak. |

## Asked-for checks
* **Firm isolation and visibility, `service.ts:111-123` `person()`:** firm-scoped lookup, then the leads code's rule (`visibilityOf`/`sees`, an inactive owner read as unassigned, as `calls.ts:59-64` does), then a prospect the reader owns. Malformed, other-firm and unseen ids give the same 404. `chainOf` (`:58-64`), `one()` (`:239-243`), the prospect check (`:195`) and the `before` cursor (`:284`) are all firm- and chain-scoped. Held (DW11).
* **Audit never holding fact values:** facts lines hold keys only (`:177-179`). Held for facts (DW13). But see Important 1 for the free-text words.
* **RERUN rule (`:205-216`):** over the chain, by program (combination id), an erased run falling back to its release. Correct; see Nit 1 for the race.
* **Pagination (`:279-301`):** keyset on (`created_at` desc, `id` desc), the cursor must be in the chain, limit 1-100 (422 over 100), `next_before` only when a further row exists. Runs made in one transaction share `created_at`; the id tie-break keeps pages stable. Held (DW12). The badge read is capped at 2,000 rows and not returned.

## Findings
1. **Important - erased words survive in the activity log, uncounted (bug class: erasure gap / kept-count under-report).** The eraser now clears a re-run's reason, an override's reason and note, and a review's note (`erase/eraser.ts:65-71`), but the same words are written verbatim into the audit line's `after`: `service.ts:230` (`reason`), `:260` (`reason, note`), `:273` (`note`). Those lines are keyed on the assessment, override or review id (`entityKey` at `:227`, `:258`, `:272`), and the eraser's `activity_log` count (`eraser.ts:116-126`, the `mine` set) lists none of these ids, so the erasure report says nothing of them. DW14 (`tests/check_fo15b_assessment_api.ts:~285`) inserts its rows directly "with no audit line", so it cannot see this. A consultant's override reason is where a fact is most likely typed ("IELTS 6.0, so CLB 7 not met"). **Fix:** keep the words out of the audit line (for example `after: { outcome, reasonGiven: true, noteGiven: !!note }`; AG-3-35's before/after is the outcome), and add `fo_assessment` ids and their overrides' and reviews' ids to `mine` (or key the lines on the person id) so the kept count is true. Extend DW14 to make the run, override and review through the API and assert the words appear nowhere in `audit_event` after erasure (fail without the fix).
2. **Important - clearing an answer brings back a merged-away record's answer (bug class: merge-chain logic error).** `putFacts` deletes only the asked person's row (`service.ts:176`), while every read and every run take a merged-away record's answer for a key the survivor lacks (`storedFacts`, `:141-146`; used by `run` at `:200-203`). Merge leaves answers on the merged-away record (`duplicates/merge/columns.ts:38`, "STAYS"). So after a consultant clears a wrong answer, the response still shows it (`from_merged_record: true`) and the next run is scored on it. The method's own comment, "a null or empty value removes it" (`:160`), does not hold. **Fix:** when a key is cleared, also delete that role and key on the chain's merged-away records (answers are not insert-only), or refuse with a 409 naming the record; add a pass/fail test beside DW12.
3. **Nit - RERUN decided outside the transaction (race).** `before` is read at `:205`, the rows are written at `:219-232`; two first runs at once both store MANUAL with no reason. **Fix:** take a per-person advisory lock (or re-read inside the transaction).
4. **Nit - the "never public" scan starts only at `api/public`.** `tests/check_fo15b_assessment_api.ts:201` misses the client's own routes `api/link` (`person-link.ts:515`, the person's form link) and `api/portal`. They do not reach the assessment today (my scan above). **Fix:** add them to the start set.
5. **Nit - `prospect.won` can fail on a large history.** `wonAssessmentOf` reads up to 500 runs (`service.ts:93`), but `WonAssessment.results` allows at most 100 (`ports/events/sales.ts:123`). A person with more than 100 current programs would make the win's payload fail to parse. **Fix:** make the two limits the same.
6. **Pre-existing - FO-14's client-update audit lines are also outside `mine`.** `activity/service.ts:72` keys on the update id, and `eraser.ts:116-126` does not list `fo_client_update`. This is Important 1's bug class, from before this PR. Log a row for it.

## Questions for the tech lead (left-out or off-row work, P-582)
* **Badge rule (`badge.ts`):** "Question 4's rule" is not in the records. The open point is AG02-P79 (`AG-03-pathway-assessment_v1.5_2026-10-21.md:681`) ("state the roll-up rule … and which programs count given 'Interested in'"). The proposed rule is sound and tested on three fixtures. It does not filter by "Interested in", and it maps "close - missing X" onto POSSIBLY. It needs a decision row. I do not count this as a finding.
* **Keys:** PF-3's catalogue already has `agent/assessment:*` with the junior role's set (DW0), so no keys migration was needed. Accepted.
* **Outside Touch:** `ports/events/sales.ts` (the payload must change for "prospect.won carries the result") and the eraser (the tech lead's answer 1). Both are needed. The tech lead should note them on the row.
* **Done-when "a scan of every public response":** it is proved by a static import-reach scan, not a scan of responses. The static scan is stronger for code paths but not the method the row named. The tech lead decides whether it stands.
* **j_106 W4** still fails, for lack of an Express Entry release in the demo data (AS-1c's part). It should not block this row.
* A merged-away person's own id is still served (`person()` does not send it to the survivor). Left for the people routes' rule.

## Journey test (reviewer role; API journeys, no screen)
Journeys walked through the suite's HTTP calls and the database: a consultant runs two releases; a missing fact gives POSSIBLY; overrides and re-runs; a junior role is refused an override; another firm is refused; history pages; Engage with no result; Convert carries the result; erasure through the daily job.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | DW1-DW12 pass |
| Next step obvious | n/a | no screen |
| Plain words | 1 | problem details name the field ("Say why this program is run again") |
| Feedback and state | 1 | `outcome` vs `outcome_shown`, `current`, `out_of_date` |
| Correct data | ½ | Importants 1 and 2 |
| Error recovery | 1 | nothing stored on 400/403/404 (DW1, DW3, DW4, DW6) |
| Accessibility, screen sizes, speed, visual | n/a | API only, not measured |
| Trust and sources | 1 | rules_version, content hash and disclaimer stamped on each run |

**Score: 5.5 of 6 applicable (about 9 of 10 scaled); no criterion at 0.**

**Could not check:** a live server with the configurator's door (I checked the port's fake only), and the real screens (FO-15c).

**Verdict: Changes** on Important 1 and Important 2 (clear fixes, each with a failing test first).

Reviewer: Changes 562eacfb2b39a229fe5002560e023c8ead5580d5
Verdict: Changes on 562eacfb2b39a229fe5002560e023c8ead5580d5

---

# Round 2: diff only (`git diff 562eacfb2b..ecab753db0`, P-277)

0 Important, 0 Nit, 0 Pre-existing (new)

**Reviewer:** the same context as round 1. Head `ecab753db0308ceeeb995b62d81b2a1c7a05a33b`. I read only this diff. Scratch databases on 127.0.0.1:54329; the isolated copy ran on :4487 (never :4400).

## What I ran (on the head commit)
| Check | Result |
|---|---|
| `tests/check_fo15b_assessment_api.ts` | 40 passed, 0 failed |
| `tests/check_pf21d_fo_eraser.ts` | 57 passed, 0 failed |
| `tests/check_pf28_inputs.ts` | Offline part: 18 of 19 pass, including DW7 (the allow-list ceiling of 26 and each exception's reason). Sweep part, on an isolated copy at :4487: it failed across unrelated routes (401 everywhere; the sign-in and sign-up probes answered 500), so the copy's sign-in did not work here. That is my environment, not this diff, and I could not judge the sweep's new line. The builder's CI run decides it. |

## Round-1 findings, each checked
| # | Round 1 | Round 2 |
|---|---|---|
| 1 | Important: typed words in audit lines, not counted by erasure | **Fixed (root cause).** `service.ts`: `run` writes `reasonGiven`, `override` writes `reasonGiven`/`noteGiven`, `review` writes `noteGiven`, so no typed words reach any audit line. `eraser.ts:127-130` adds the person's runs, overrides and reviews to `mine`, so their lines are counted as kept. DW14 now goes through the API: no word in `audit_event` before or after erasure, and the request's steps name "activity log lines". |
| 2 | Important: clearing an answer brings back a merged-away record's answer | **Fixed (root cause).** The clear deletes over `p.chain` (`service.ts`, putFacts). Answers are not insert-only, so the delete is allowed. The new DW12 fail case checks that the merged-away row is gone and that the read shows null. |
| 3 | Nit: RERUN decided outside the transaction | **Fixed.** `pg_advisory_xact_lock` per firm and person, then "already run" is read again inside the transaction (read committed, so the first run's commit is seen). DW6 fail: two runs at once give one 201 and one 400. |
| 4 | Nit: the scan started only at `api/public` | **Fixed.** `api/link` and `api/portal` are now starting points too (DW8). |
| 5 | Nit: 500 vs 100 | **Fixed.** `WON_RESULTS_MAX` = 100, the newest first. The read also runs under a savepoint (`prospects.ts`), like FO-9a's duplicates, so a failure leaves `assessment` absent and is logged; it never stops a win (AG-03 S4, never a gate). DW10 fail: 101 programs give 100 results, and they parse. |
| 6 | Pre-existing: FO-14's client-update lines outside `mine` | Kept, as REVIEW.md §3 says. A row is recommended (pr-body). |

**The rest of the diff (the breaker's points), checked.** `words()` refuses NUL and other control characters, and a reason made only of invisible marks, with a 400 naming the field before the database's check would give a 500. Audit detail now holds counts, not joined lists. A review on an erased run gives 409, as an override does. Each has a test, and nothing new is wrong in them.

**PF-28 allow-list (26th exception, `POST …/:aid/review missing`):** the reason is sound. AG-3-34 makes the note optional, so `{}` is a valid "mark reviewed", and an unknown field or a wrong type is still refused. The raised ceiling is a by-design exception "awaiting the tech lead", as the earlier entries were. I do not count it as a weakened check; the tech lead accepts it or not.

## For the tech lead (not findings: outside this diff's new code)
* The pr-body lists "`prospect.won`'s stored payload … now override reasons … not cleared by the front office's eraser" as pre-existing. The names and email part is pre-existing. The override reasons (and missing-fact keys) in that payload come from this row (`wonAssessmentOf`, round 1's code). They are not in this diff, so I raise no finding (REVIEW.md §6), but the row the tech lead logs should say FO-15b added them.
* Round 1's questions still stand: the badge rule (AG02-P79), the scan method, the files outside Touch, and j_106 W4.

Every round-1 Important is fixed, and nothing new is Important. Risky PR (§5): both Importants are fixed with failing-first tests (the pr-body reports 33 passed and 7 failed under round 1's code).

**Verdict: Approve**

Reviewer: Approve ecab753db0308ceeeb995b62d81b2a1c7a05a33b
Verdict: Approve on ecab753db0308ceeeb995b62d81b2a1c7a05a33b

---

# Fresh reviewer on 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6

0 Important, 3 Nit, 1 Pre-existing

* **Scope:** the whole PR as it stands, `git diff origin/main...6ac20ef7e3` (18 files), read on the exact head (HEAD did not move during the review). A fresh context with no earlier round on this PR (REVIEW.md §6). I formed my view from the code before reading rounds 1-2 and the break report; nothing below repeats them.
* **Risky PR** (REVIEW.md §5: a migration that changes a trigger function and grants; permissions; personal data). No Important is open.
* **No screen:** screen-review's checks do not apply (API and one migration). Nothing run on :4400 or the demo database. US$0.

## What I ran
| Check | Result |
|---|---|
| `tsx … studio/tests/check_fo15b_assessment_api.ts` (its own scratch database) | **40 passed, 0 failed** |

## The asked-for checks, each held
* **Firm isolation (404 for another firm):** `service.ts:127-139` `person()` looks the person up firm-scoped, then applies the leads' own-versus-all rule over the chain, then a prospect the reader owns. Malformed, other-firm and unseen ids all give the same 404. Every later read is firm- and chain-scoped: `chainOf` (`:72-78`, both legs of the recursive CTE carry `firm_id`), `one()` (`:261-265`), the prospect on a run (`:213`), the cursor (`:303`), and the deletes on clear (`:194`). Overrides and reviews join on `(firm_id, assessment_id)` composite keys (FO-15a's schema). DW11 proves it on every route.
* **Permission keys:** the routes use `@PermissionKeys` per method (`routes.ts:24-49`). The feature is found by `features.ts`'s folder read. In PF-3's seed (`20261114015002…/migration.sql:468-487`), CASE_OFFICER has only `:view` and `:run`, not `:override` or `:review`. DW0 and DW4 cover this (override → 403, review → 403, run → 201).
* **The erasure exception is narrow** (`migration.sql:10-37`): each table's branch pins every other column with a row `IS NOT DISTINCT FROM`. `result` may only become exactly `{"erased": true}`. A first run's null reason must stay null. The override and review words may only become `'Erased.'`/null. Each branch also needs `fo_compliance_erasure_names` for that row's own person (an override or review finds its person through the assessment). DELETE and TRUNCATE still fall through to the `RAISE`. The column grants (`:40-42`) match the exception exactly. Re-applying SECURITY DEFINER, the search_path and the owner after `CREATE OR REPLACE` is correct. DW14 fail shows the app refused outside a claimed erasure.
* **Audit never holds fact values:** facts lines hold counts and `role:key` only (`service.ts:195-197`). Run, override and review lines hold ids, outcomes, program names and `reasonGiven`/`noteGiven` (`:248-252`, `:277-279`, `:291-292`). DW13's canary and DW14 prove it.
* **`prospect.won` under a savepoint:** `prospects.ts:206-209` mirrors FO-9a's duplicates. I checked that the `ProspectWonPayload.parse` outside the savepoint cannot be broken by the new field: `WonAssessment`'s inner shapes (`ports/events/sales.ts:232-241`) match `EligibilityResult`'s `GridScore`/`ScoreLine`/`MissingFact` exactly, and `WON_RESULTS_MAX` (100) equals the schema's `.max(100)`.
* **Merge-chain reads:** facts (`:157-162`, the asked person's own answer first), runs, history, the badge and the won payload all read `chainOf`. The "already run" check covers the chain under a per-person lock (`:236-240`). The writes on a merged-away id are Question 5 (a follow-up row, accepted).

## Findings
1. **Nit: the comment contradicts itself (bug class: misleading comment).** `badge.ts:67` reads "ties broken by the later in the list … the first wins". The code (`:70`, strict `>`) keeps the first. **Fix:** "ties: the first in the list (callers give newest first) wins".
2. **Nit: two different meanings of "current" in one response (bug class: inconsistent derived field).** `service.ts:318`: `current_id` is `all[0]`, the newest row even when it is erased. But `items[].current` (`:316`) skips erased runs and is per program. A screen that reads `current_id` can point at an erased run, or at only one of several programs' current runs. **Fix:** drop `current_id`, or make it the newest non-erased run and name it as such.
3. **Nit: a door failure on history is swallowed silently (bug class: silent catch).** `service.ts:314` turns any non-HTTP error from `listAssessable` into `out_of_date: null` with no log line, unlike the won path's `logPort.error`. **Fix:** `logPort.error("fo15b_history_door_failed", e)` before `newest = null`.
4. **Pre-existing: no input-snapshot reference is stored (bug class: provenance gap; AG-3-25).** AG-3-25 asks for "an **input-snapshot reference**" on each run. FO-15a's `fo_assessment` has no such column (`prisma/schema/front-office-assessment.prisma`, header comment lists AG-3-25 without it). This row is the first writer: answers are upserted in place (`service.ts:189-192`), so a frozen run cannot show which answers it was scored on after any later edit. The diff did not cause it, and storing values would need their own erasure path. Log a row (FO-15a's schema, plus the erasure treatment).

## Left out, not named in the PR (P-582; for the tech lead, not findings)
* **AG-3-28's "pinned version" re-run** (and the catalogue's `agent/assessment:pin-version` key) is not possible. `run` accepts only the release `listAssessable` lists (`service.ts:226-227`), which is the newest per program, so an older version cannot be run. This looks like a later row's part. It should be named on the row or in BACKLOG.
* **AG-3-28's reason kinds** (profile changed / newer pack / manual / pinned) are stored as free text only. Same note.

## Journey test (reviewer role; API journeys, no screen)
Journeys traced through the suite's HTTP calls and the database underneath, plus my own reading of each path:
1. A consultant answers the facts and runs two programs.
2. A missing fact gives POSSIBLY, with the fact named.
3. An override is refused without a reason, then accepted with one.
4. A Case Officer is refused an override and a review by URL.
5. A re-run without a reason is refused, then accepted with one.
6. Another firm and a colleague's unseen lead are refused.
7. History is read in pages.
8. Engage and Convert work, with the result carried.
9. Erasure runs through the daily job.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | DW1-DW14 pass, 40/40 |
| Next step obvious | n/a | no screen (FO-15s) |
| Plain words | 1 | problem details name the field and the fix ("Say why this program is run again (the earlier run is kept).") |
| Feedback and state | ½ | `outcome` vs `outcome_shown`, `out_of_date`, `current`; but Nit 2's `current_id` |
| Correct data | 1 | frozen rows, the trigger refuses changes, nothing stored on 400/403/404, audit without values |
| Error recovery | 1 | each refusal stores nothing (DW1, DW3, DW4, DW6, DW11) |
| Accessibility and screen sizes, Speed, Visual quality | n/a | API only, not measured |
| Trust and sources | 1 | rules_version, content hash, disclaimer and locale on each run, and carried on `prospect.won` |

**Score: 5.5 of 6 applicable, about 9 of 10 scaled. No criterion at 0. Pass.**
**Could not test:** a browser walk (there is no screen until FO-15s), the configurator's real door with released Express Entry rules (AS-1c; j_106 W4's second half), and the PF-28 sweep on a full copy (the builder's run and CI decide it).

**Verdict: Approve**, with no open Important. The three Nits are optional.

Fresh reviewer: Approve 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6

## Round 2 (diff 6ac20ef7e3..2ec928702e)
Diff-only (root REVIEW.md §6.2, P-277, P-293). HEAD is 2ec928702e73559c199182dbfcdaa8b5a03075b1, unmoved. Two commits: 6c48143534 (records only: `product/qa/reviews/claude-runtime-fo15b.pr-body.md`, `.pr-comments.md`, the fresh reviewer's section above) and 2ec928702e (one line of code).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What I checked:
* **The code change** (`api/src/front-office/assessment/service.ts:181`): the 400 problem detail for a bad fact key now reads "A fact key is an answer key (lower case, dotted), at most 120 characters." It is correct (the check is `FACT_KEY` = `^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)*$` plus length 120, which "lower case, dotted" and "at most 120 characters" describe), plain, and still names the field (`facts.N.key`). It is the only line of code in the diff; `git diff --stat` on `prototype/studio` shows 1 file, 1+/1-.
* **C3.10 (QA-182, no screen or message says box or canonical) part 2:** the builder's scan (`/tmp/claude-0/s/148009487737/scratchpad/c310scan.mjs`, the test's part-2 logic over `api/src`, `engine`, `contracts`, `web/src`) gives **0 hits** at HEAD. The only remaining "canonical answer key(s)" in the studio are in comments in `ports/` (outside the scanned folders and comments anyway); none is a message a person sees.
* **No test asserts the old text:** a search of the studio (outside `node_modules`, `dist`) for "canonical answer key" and "fact key is" finds only the new line in `service.ts`.
* **check_fo15b_assessment_api:** run by me at HEAD (own scratch database, not :4400): **40 passed, 0 failed**.
* **Records commit:** no code, no claims that change the review's findings; the fresh reviewer's section matches its verdict line.

Journey score unchanged from the section above (about 9 of 10; the message wording is plainer, no criterion moves).

**Verdict: Approve** (no open Important) for 2ec928702e73559c199182dbfcdaa8b5a03075b1.

## Merge resolution (5920736c63, Lead 23's round)
Diff-only review of the merge-conflict resolution, a round Lead 23 allowed for the resolution only. Lead 23's ruling: "union, ceiling 32". Merge 5920736c631c3e3d654ab55b6da8e67550546c7d; its parents are 411c7b0e7e (the branch) and 7b671f0aec (origin/main).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What I checked:
* **`studio/tests/pf28-allow-list.json`** is valid JSON (it parses; its top-level keys match main's). The by-design exceptions (`exceptions.probes`) hold **32 lines**: 26 from the branch, 31 from main, 25 shared. Each side's lines are compared key by key with their text. **No line is lost** from either side, and none was changed or added beyond the union. `unparsed`, `probes` and `exceptions.unparsed` are still empty. The one hand-made change is a comma at the end of main's `sessions/end` line, followed by FO-15b's `.../assessment/:aid/review missing` line, which matches the branch word for word.
* **`studio/tests/check_pf28_inputs.ts:118`:** `EXCEPTIONS_CEILING = 32`, with `PROBES_CEILING` and `UNPARSED_CEILING` still 0. The comment starts with the FO-15b line by name ("31 → 32, union ruled by Lead 23 on comment 10"), then PF-4pw's line from main ("25 → 31"), then main's history unchanged. The branch's old "25 → 26" FO-15b sentence is gone because the new first sentence replaces it, so nothing is said twice. The ceiling equals the count, so the list still cannot grow.
* **No other change:** `git merge-tree --write-tree 411c7b0e7e 7b671f0aec` differs from the merge's tree in these two files only. `git diff --name-only 7b671f0aec 5920736c63` lists the PR's 14 code files plus 6 records under `product/`. Of those 20, 17 equal the branch exactly. The other 3 are:
  * the two resolved files above;
  * `api/src/front-office/sales/prospects.ts`, a clean automatic merge. The branch added 8 lines and main added 2. `git show --cc` shows no hand-made change, and the file matches merge-tree.
* **PF-28 re-run by me** on an isolated copy (`isolated.sh rv_pf28 4488`, never :4400) at 5920736c63: **51/51 passed**, so the size check passes with 32 exceptions against a ceiling of 32. This matches the builder's 51/51 on :4487.

Journey score unchanged (about 9 of 10). The resolution changes no behaviour.

**Verdict: Approve** (no open Important) for 5920736c631c3e3d654ab55b6da8e67550546c7d.

## Migration re-stamp (bd4552b06c..0f94703684, Lead 23's round)

Diff-only review of `git diff -M bd4552b06c2cc1efa4fedc61f6d807d9dbff8a35..0f94703684e79b080c00748a254d8d95a4745248`, a round Lead 23 allowed for the rename only. HEAD of `claude/runtime-fo15b` is 0f94703684 (not moved); one commit in the range.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What I checked:
* **migration.sql unchanged:** git reports `similarity index 100%` for the move from `20261204120000_shared__fo15b_assessment_erasure/` to `20261205021806_shared__fo15b_assessment_erasure/`, so it is a pure rename with no SQL change. Area `shared` and the slug are unchanged.
* **Stamp valid:** 20261205021806 is a real UTC time (5 Dec, 02:18:06), after main's newest `20261204190000_audit__aud1c_chain_check` (checked with `git ls-tree origin/main` after a fresh fetch). It is 27 s before the commit time (02:18:33Z), so it is well within two days.
* **References follow:** `rollback.sql:2` (psql path) and `:16` (`_prisma_migrations` DELETE), `tests/check_fo15b_assessment_api.ts:19` (`NEW`, the migration the suite applies), `api/src/front-office/erase/eraser.ts:63` (comment only) and the PR body record (2 lines) now name the new stamp. `git grep 20261204120000 0f94703684 -- …/prototype` finds nothing. Across the whole tree, the only hits left are older records under `product/screens/`, which is allowed as history.
* **Nothing else changed:** 5 files, 6 lines in and 6 out. Each changed line swaps only the stamp.
* **Re-run by me:** `migration-slots.py check origin/main..0f94703684` returns **PASS** (1 new migration against 20261204190000). `check_fo15b_assessment_api.ts` from `prototype/` returns **40 passed, 0 failed** on its own scratch database on :54329 (never :4400). Both match the builder's evidence.

Journey score unchanged (about 9 of 10). The re-stamp changes no behaviour.

**Verdict: Approve** (no open Important) for 0f94703684e79b080c00748a254d8d95a4745248.

## Merge with PF-21m + re-stamp (3298bd3a22..1d9676c7b3)

Diff-only review of `git diff 3298bd3a22..1d9676c7b335349fee372dc3a3c96e3159df3f63`: the merge be8b6bc39a (parents 3298bd3a22, the branch, and 8c255f616c, origin/main) and the re-stamp 1d9676c7b3. HEAD of `claude/runtime-fo15b` is 1d9676c7b3, so it has not moved. Between the last approved head 0f94703684 and 3298bd3a22 only records changed (`pr-comments.md`, `review.md`).

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What I checked:
* **Merge, the one conflict (`api/src/front-office/erase/eraser.ts` KEPT_SQL):** `git show --cc be8b6bc39a` shows the hand-made resolution only in that block. Main's PF-21m `[MAIL_CLASS, …]` query is taken whole, with its `$2` own ids, `$3` shared prospects, `$4` own addresses and `$5` erased-before parameters. FO-15a's `assessment_not_yet_erasable` class is dropped.
  * `MAIL_CLASS = "mail_not_yet_erasable"` (`eraser.ts:78`), its parameter branch (`eraser.ts:206`) and `KEPT_WORDS.mail_not_yet_erasable` are all kept.
  * Dropping `assessment_not_yet_erasable` is right. FO-15b erases the assessment tables in INSERT_ONLY_SQL and counts them in `insert_only_records`, and FO-15b had already removed the class from KEPT_WORDS. No code or test under `prototype/studio` still names the class.
* **Nothing from PF-21m lost:** `git diff be8b6bc39a^2 be8b6bc39a -- eraser.ts` gives the same +/- lines as FO-15b's own eraser delta before the merge (`git diff 7b671f0aec 3298bd3a22 -- eraser.ts`). I compared the two line by line with `diff`: they are identical. So the merged file is main's file plus exactly FO-15b's changes: the four assessment INSERT_ONLY rows, the two `insert_only_records` terms, the three activity-log UNION lines, the two comment edits and the two removals.
* **Every other file:** `git merge-tree --write-tree be8b6bc39a^1 be8b6bc39a^2` reports a conflict only in `eraser.ts`, and `columns.ts` merges automatically. `git diff <merge-tree tree> be8b6bc39a` differs only in `eraser.ts`, by the 10 conflict-marker lines. Every other file is the clean automatic merge. Against main, the merge adds only FO-15b's own files and records (20 files).
* **Re-stamp 1d9676c7b3:** git reports `similarity index 100%` for `migration.sql`, so it is a pure rename. The stamp is replaced in four places:
  * `rollback.sql`: the psql path and the `_prisma_migrations` DELETE;
  * the `NEW` constant in `tests/check_fo15b_assessment_api.ts:19`;
  * one comment in `eraser.ts:64`;
  * two lines of the PR body.

  The commit has 5 files, 6 lines in and 6 out, and nothing else. 20261205060043 is a valid UTC time and equals the commit time (06:00:43Z). After `git fetch`, main's newest migration is `20261205060000_cases__csw3_reset_other_firms`. No file under `prototype/` names `20261205021806` any more. It is left only in older records under `product/` (allowed as history).
* **Re-run by me** from `prototype/`, on the suites' own scratch databases on :54329 (never :4400):
  * `migration-slots.py check origin/main..HEAD`: **PASS** (1 new migration against 20261205060000);
  * `check_pf21d_fo_eraser.ts`: **75 passed, 0 failed**, including the PF-21m mail passes;
  * `check_fo15b_assessment_api.ts`: **40 passed, 0 failed**, including DW14 (the daily job completes with no assessment class kept).

  All three match the builder's evidence.

Journey score unchanged (about 9 of 10). The merge and the re-stamp change no behaviour.

**Verdict: Approve** (no open Important) for 1d9676c7b335349fee372dc3a3c96e3159df3f63.

## Merge with FO-12b/c (00b3dd9952, merge only)

0 Important, 0 Nit, 0 Pre-existing.

Diff-only review of the merge commit 00b3dd9952264f7233871de301078747f7e3db32 (parents bcde56cc08 = branch, 1921de5949 = origin/main; HEAD, origin/claude/runtime-fo15b and origin/main unchanged at review time).

Checks (all pass):
1. `git show --cc 00b3dd9952`: hand edits only in `prototype/studio/tests/pf28-allow-list.json` and `prototype/studio/tests/check_pf28_inputs.ts`; every other file in the merge comes cleanly from main.
2. `git diff --stat $(git merge-tree --write-tree ^1 ^2) 00b3dd9952`: the only differences from the automatic merge are those two files (the conflict hunks resolved).
3. `git diff 00b3dd9952^2 00b3dd9952` on the two files: the allow-list gains exactly FO-15b's line `"POST /api/front-office/people/:personId/assessment/:aid/review missing"` (with a comma added after main's last FO-12c cancel entry, needed for valid JSON); `check_pf28_inputs.ts:118` changes only `EXCEPTIONS_CEILING` 35 → 36, adding FO-15b's prefix to the comment (word diff removes only `35;`). Nothing of main is lost: all four FO-12b/c lines (recipes on, off, step edit, Message many cancel) and main's comment history are kept word for word.
4. Diff against the branch parent: the allow-list gains only main's four FO-12b/c lines; FO-15b's own line is the same text as on the branch.
5. The merged allow-list is valid JSON: unparsed 0, probes 0, exceptions.unparsed 0, exceptions.probes 36, so the ceiling (36) equals the exception count, as the tech lead ruled (main's 35 + FO-15b's 1).

The builder's evidence (check_pf28_inputs 51/51 on an isolated copy at :4487 with exceptions 36; migration-slots PASS with main's newest 20261205060000 below FO-15b's 20261205060043; check_fo15b_assessment_api 40/40) matches what the tree shows; I did not re-run it, since nothing in the diff gives me reason to doubt it.

Journey score unchanged (about 9 of 10): a test-only merge resolution changes no behaviour.

Reviewer: Approve 00b3dd9952264f7233871de301078747f7e3db32
