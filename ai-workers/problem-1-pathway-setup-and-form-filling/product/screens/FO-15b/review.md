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
