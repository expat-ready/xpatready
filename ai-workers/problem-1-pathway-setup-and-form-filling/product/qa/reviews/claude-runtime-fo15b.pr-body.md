Migration: one new, additive migration (`20261204120000_shared__fo15b_assessment_erasure`): it replaces FO-15a's `fo_assessment_kept()` trigger function with one narrow erasure exception and grants `xr_data` UPDATE on the exception's columns only. The tech lead reads the migration before the label (P-600, P-601).

**On `main`, no longer stacked:** #4874 (FO-15a) merged at 05:31 UTC; `origin/main` was merged in again (a merge, never a rebase or force push; P-905, P-906), cleanly, at 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6. Main's new commits touch only web pages, none of this PR's files; FO-15b's migration 20261204120000 is still the newest. This PR's diff against `main` is FO-15b's own 18 files.

**What and why.** FO-15b, the lead's assessment API: part of R1.106 (pathway assessment AS-1, Express Entry and FSW scores) and needed before AS-2c for R1.107 (AS-2, the client copy). It is the first writer of FO-15a's tables. A person's answers are stored, programs are run through `EligibilityPort` (the configurator's door; the front office never imports the engine, P-584 (7)), and each result is kept frozen with its rules version. The row's text is followed (`task-spec.py FO-15b`), plus the tech lead's three answers on FO-15a (4 Dec), which are part of this row:
1. Erasure deletes the answers and replaces each result under the job's narrow exception, as FO-14 did.
2. Reads follow the merge chain, for facts and for assessments.
3. A prospect named on a run must be the person's and the firm's (404 otherwise).

**What changes**
* **Routes** under `/api/front-office/people/:personId/assessment` (`api/src/front-office/assessment/routes.ts`):
  * `GET assessable` (`listAssessable`), `GET facts?release=` (`requiredFacts` beside the stored answers; a missing one is named, never a zero), `GET history?limit&before` (newest first, at most 100 a page, AG-3-40), `GET badge`. Key `agent/assessment:view`.
  * `PUT facts`: upsert, written to the person's own answers (AG-3-2); a null or empty value removes an answer. Key `agent/assessment:run`.
  * `POST run` (`{release_ids[], reason?, prospect_id?}`): one `assess` call per release, all stored frozen in one transaction (AG-3-1, AG-3-25). A program this person was already run for is a `RERUN` and needs a reason: 400 otherwise (AG-3-28). Key `agent/assessment:run`.
  * `POST :aid/override` (`{consultant_label, reason, note?}`): kept beside the engine's result; the reason is required, 400 otherwise (AG-3-33, BR-12). Key `agent/assessment:override`.
  * `POST :aid/review` (`{note?}`) (AG-3-34). Key `agent/assessment:review`.
* **Keys:** `agent/assessment:view`, `:run`, `:override` and `:review` are already catalogue rows with their role grants, from PF-3's seed migration (`20261114015002_pf3_platform_tables`): Case Officer has view and run, not override or review. So no keys migration is added. The test checks the grants (DW0).
* **Who sees a person:** the leads' own-versus-all rule (`sales/common.ts` `visibilityOf`, `sees`), over the person and the records merged into them. Another firm's person, an unseen one or a malformed id → the one 404.
* **Merge chain** (answer 2): history and the badge read every run of the person and of each record merged into them. A fact from a merged-away record is used only for a role and key the asked person lacks, and is marked `from_merged_record`. Writes go to the asked person.
* **"Out of date"** is worked out on read: a run is out of date when the door lists a newer release of its program (AG-3-29's flag, no queue).
* **The verdict badge** (`badge.ts`, AG-3-36): per program, the newest run is current, and its shown outcome is the newest override, else the engine's. The badge is the best of those: LIKELY over POSSIBLY over NOT. POSSIBLY names the missing facts. No run at all is NOT_ASSESSED (AG-02's four badges, AG02-P79). See Question 1.
* **`prospect.won`** (contract §2.6): `ProspectWonPayload` gains an optional `assessment` (`ports/events/sales.ts`, `WonAssessment`), filled by one line in `sales/prospects.ts` (`wonAssessmentOf`). It is the current run of each program, with its rules version, scores, missing fact keys and overrides, in the shape CS-106c's brief reads (`lead_assessment`). It is null when the person was never assessed and holds no fact values.
* **Erasure** (answer 1):
  * The migration's trigger exception lets the claimed erasure of that person (`fo_compliance_erasure_names`, PF-21d 2b-2) set `fo_assessment.result` to `{"erased": true}`, a re-run's reason to `Erased.`, an override's note to null and reason to `Erased.`, and a review's note to null. Every other column must be unchanged; delete and truncate stay refused.
  * `erase/eraser.ts`: four statements join `INSERT_ONLY_SQL`. The answers are deleted (they were never insert-only). The kept class `assessment_not_yet_erasable` that FO-15a added is removed, and the rows are counted in `insert_only_records` outside a claimed erasure, as the other insert-only tables are.
  * `erase/columns.ts`: both person columns go from KEEP to ERASE.
* **Never public, never a gate:** no `/api/public` controller reaches this code. Engage, booking, retainer and signing do not read it.
* **Audit:** one line per change, in its transaction, with ids, fact keys and outcomes only. A fact's value is never written (DW13).
* **Module card:** `api/src/front-office/MODULE.rows/FO-15b.md` (P-712).

**Plan:** the service and routes → the migration and eraser → `prospect.won` → the test → journeys → reviewer and breaker. Said plainly: the test was written after the code, not before it; its first run failed (below), and the mutation line shows it catches the rules it names.

**Checks on the head 6ac20ef7e3 (4 Dec, new account, main merged in)**, each exit 0: `check_fo15b_assessment_api` 40/40, `check_fo15a_assessment_schema` 45/45, `check_prisma_schema` 8/8, `check_pf12_walls` 110/110, `check_pf21d_fo_eraser` 57/57, `check_fo2w_won_event` 19/19, `check_fo9b_merge` 88/88, `check_ports_events` 31/31; `check_pf28_inputs` 51/51 on an isolated copy (`isolated.sh runtime_pf28 4487`, started and stopped in the same command); `graph.mjs --check` exit 0; `count-any.mjs` 413 → 413.

**Earlier checks** (this lane's scratch databases and isolated copies, never :4400; live AI off; US$0):
* `tests/check_fo15b_assessment_api.ts`: **40/40, exit 0** (round 2). Round 1's code under round 2's test: 33 passed, 7 failed, exit 1 (each round-1 finding's case). Round 1's first run on this code: 2 passed, 4 failed, exit 1 (the routes answered 500 until the Prisma client knew FO-15a's tables); then 30/3 (the public scan matched an inventory string; "everyone sees all" was left on for the colleague case; the audit query named a missing column), each fixed in the test.
* Related suites (exit 0 each): `check_pf21d_fo_eraser` 57/0, `check_fo2w_won_event` 19/0, `check_fo9a_won_duplicates` 25/0, `check_fo2p3_prospects` 44/0, `check_ports_events` 31/0, `check_pf6b_permission_rules` 42/0, `check_fo9b_merge` 88/0, `check_fo13c_conflict` 46/0, `check_fo15a_assessment_schema` 44/0, `check_as1m_eligibility_move` 52/0; on isolated copies: `check_fo8_prospect_won` (:4642) 44/44 and `check_pf28_inputs` (:4487) 50/51 before its allow-list line, see deviation 5.
* `run-suites.sh --changed` selects ALL (a migration is shared), so per `/next` §4 I ran the suites of the files I touched (above); the PR's own check runs the rest.
* `graph.mjs --check`: exit 0. `count-any.mjs`: 413 → 413. eslint on the changed files: clean. `typecheck.mjs` (api and web): PASS, no new type errors (15 known, 0 fixed).
* **Journey j_106 (isolated copy j106 :4476): 4/10, exit 1.** W4's route half now holds: `GET …/assessment/assessable` answers **200** with both tables present (it answered 404 before). W4 still fails on its other half, "Express Entry among them": on the demo data the door lists no assessable release (`assessable: []`; the only Express Entry combination, `pnp.express_entry`, has no released eligibility rules). That is AS-1c's part (Express Entry's FSW gates and grids, released). See Question 2. W1-W3 and W5 wait on AS-1c, AS-1s and CS-106c, as before.

**Done when** (the row's lines; each with a pass and a fail in `check_fo15b_assessment_api.ts`, on the port's fake):
* DW1: a run stores one frozen row per release with the fake's `rules_version` (release id and hash). Fail: an unknown release in the list → 404, nothing stored; a stored run cannot be changed.
* DW2: a missing fact gives POSSIBLY with it named. Fail: every fact answered → LIKELY, nothing missing.
* DW3: an override without a reason → 400, and a blank one too. Pass: with a reason → 201, beside the engine's result.
* DW4: a Case Officer (junior role) overriding → 403, and reviewing → 403; running → 201.
* DW5: an override is not carried to a re-run (BR-12). Fail: the overridden run keeps it and is no longer current.
* DW6: a re-run without a reason → 400. Pass: with one → 201, `RERUN`, the earlier run kept.
* DW7: the badge follows the roll-up rule on three fixtures (LIKELY, POSSIBLY naming a fact, NOT_ASSESSED); fail: an older LIKELY does not lift a newer NOT, an override counts.
* DW8: a public route never contains an assessment field: the 13 `/api/public` controllers and the 131 files they import never reach the assessment code or tables. Fail: the scan does find the staff code that imports it. This is a static reach scan, not a scan of live public responses: see the deviations.
* DW9: Engage with no assessment → allowed. Also with a NOT_ELIGIBLE one (never a gate).
* DW10: `prospect.won` carries the result with its `rules_version`. Fail: a person never assessed → `null`.
* DW11: firm A reading firm B's person's assessment → 404, on every route, reads and writes. Pass: firm B's own → 200. Also: a colleague's unseen lead → 404; another person's prospect on a run → 404, the person's own → stored.
* DW12 (answer 2, AG-3-40, AG-3-29): the merge chain; pages of 2 then 1 with no repeat, a limit over 100 → 422; out of date only once the port lists a newer release.
* DW13: every change writes an audit line; no line holds a fact's value (a canary).
* DW14 (answer 1): through the daily erasure job, as the app: answers deleted, result replaced, the words cleared, the request COMPLETED. Fail: outside a claimed erasure the app cannot replace a result.

Mutation: the re-run reason rule removed from service.ts (`if (false && …)`) -> check_fo15b_assessment_api fails DW6 fail and DW6 fail (breaker N2) (38 passed, 2 failed, exit 1); restored -> 40/40. Also: round 1's service.ts, eraser.ts and prospects.ts under round 2's test -> 33 passed, 7 failed

No "Completes:" line: R1.106 still needs AS-1c, AS-1s, FO-15s and CS-106c (and FO-15a's merge).

Stop after 3 tries on the same test, then ask the tech lead.

Docs read: none (no new library API; Nest controllers, zod and Prisma upsert, composite unique keys and `$queryRaw` as already used in this app).

Card: `api/src/front-office/MODULE.rows/FO-15b.md` (its entry points and test, P-712).

Checks changed: one new check (`check_fo15b_assessment_api.ts`). No suite left the run.

**Explainer**
What changed: staff can now record a lead's assessment answers, run the programs a person can be assessed against, override a result with a reason, mark it reviewed, and read the history and the one verdict badge. A won prospect's event now carries the current results to the case side.
Why: R1.106 (the lead's assessment, AS-1) and, next, AS-2c's client copy for R1.107. AG-3-1: an immutable, version-stamped snapshot; a re-run is a new one.
What could break: the `prospect.won` payload has one more optional field (older events stay valid). An erasure request for a person with assessment rows now clears them and can end COMPLETED, where FO-15a counted them as kept.

**Deviations, said plainly (never silently):**
1. **Files outside the row's Touch list:** `ports/events/sales.ts` (the payload is a strict schema, so a new field needs its type), `erase/eraser.ts` and `erase/columns.ts` (answer 1), and the migration (answer 1 needs the trigger's exception).
2. **No keys migration:** the four keys and their role grants are already in PF-3's catalogue, so a second migration would only duplicate them.
3. **"A scan of every public response in the suite"** is done as a static reach scan of every public controller and what it imports. This suite builds only the assessment controller, so it has no public responses to scan. A scan of live public responses belongs to a journey on a full copy.
5. **PF-28's sweep:** `POST …/assessment/:aid/review` with `{}` is a valid Mark reviewed (the note is optional), so the sweep's "missing" probe with random ids honestly answers 404. It joins the allow-list's exceptions with that reason, and the ceiling goes 25 → 26 (`tests/pf28-allow-list.json`, `tests/check_pf28_inputs.ts`), as Convert's and the consult record's did. Awaiting the tech lead.
4. **The badge's rule** is a proposal (Question 1): "Question 4's rule", which the row names, is not in the records I could find (BACKLOG, DECISIONS, the AG-03 snapshot, design briefs).

**Review rounds**
* **Round 1 on 562eacfb2b:** Reviewer: Changes (2 Important, 3 Nits, 1 Pre-existing; `product/screens/FO-15b/review.md`). Breaker: Changes (4 Important, 5 Nits; `break-report.md`). The worse is **Changes**. Each answered once:
  * Review I1 / breaker I4 (typed words left in audit lines after erasure, not counted): fixed. Audit lines now say only `reasonGiven` / `noteGiven`, and the eraser's activity-log count also takes lines keyed on the person's runs, overrides and reviews. DW14 now goes through the API and erases through the job.
  * Review I2 (a cleared answer came back from a merged-away record): fixed. A clear deletes that role and key over the chain (DW12 fail).
  * Breaker I1, I2 (7+ answers or 6+ releases → 500: a joined audit detail over its 200-character cap): fixed, the detail holds counts (DW13).
  * Breaker I3 (101 programs made Convert and the e-sign win fail): fixed. The payload carries the newest 100 (`WON_RESULTS_MAX`, the schema's limit), and the read sits under a savepoint like FO-9a's duplicates, so it can never roll a win back (DW10 fail).
  * Review N3 / breaker N2 (two first runs at once both MANUAL): fixed, a per-person transaction lock and the re-read inside it (DW6 fail).
  * Review N4 (the scan missed `api/link` and `api/portal`): fixed, both are scan roots now. Review N5 (500 vs 100): fixed with I3.
  * Breaker N1 (NUL or invisible-only words → 500): fixed, 400 naming the field (DW13 fail).
  * Breaker N3: a review on an erased run → 409 now, as an override. New answers or runs after an erasure stay allowed: they are new data a person types after the request, like a new note.
  * Breaker N4 (an override on an older run changes no badge): kept by design. The override is recorded on the run it names, and history shows it; the badge follows the current run (BR-12).
  * Breaker N5 (any fact key, no per-person cap): kept. The keys are the person's canonical answers and the screen asks only what `requiredFacts` lists; a call takes at most 200. A per-person cap can be a follow-up row if the tech lead wants one.
  * Review Pre-existing: FO-14's client-update audit lines are also outside the eraser's `mine` set. Not touched here; I recommend a row. Also not cleared by the front office's eraser: `prospect.won`'s stored payload. Its names and email are pre-existing; its assessment part (override reasons, missing-fact keys) is **added by this row** (`wonAssessmentOf`, as the round-2 reviewer points out). See Question 4.

* **Round 2 on ecab753db0308ceeeb995b62d81b2a1c7a05a33b** (diff 562eacfb2b..ecab753db0 only): Reviewer: **Approve** (0 Important, 0 Nit). Breaker: **Approve** (0 Important, 3 Nits). The worse is **Approve**. The breaker's Nits, answered once, none changed in code (a code change would need a third round):
  * R2-N1 (a reason of only a combining mark, U+FFFC or U+2065 is accepted): kept. The database accepts it too, so no 500; the field is still a given reason. A tighter "visible character" rule can follow with the text-rule row.
  * R2-N2 (a fact value holding the literal text `\u0000` is refused as a NUL): kept as a known false refusal; no real answer to an eligibility fact carries that text. Fixing it means checking the parsed values, not the JSON text: a one-line follow-up.
  * R2-N3 (a run on a merged-away record skips the survivor's "already run" check): the chain is read downward from the asked record, as the Lead's "reads follow the merge chain" says. Question 5.

* **Fresh reviewer on 6ac20ef7e3d5f39f30fe4fe7cda7c33e86e66bd6** (REVIEW.md §6: commits after round 2's Approve were records and main merges, so a fresh reviewer read the whole head instead of a round 3): **Approve** (0 Important, 3 Nits, 1 Pre-existing; `product/screens/FO-15b/review.md`). Firm isolation, the permission keys, the migration's narrow erasure exception, audit lines without fact values, `prospect.won` under its savepoint and the merge-chain reads were each checked. Nits, answered once, none changed in code (a code change would need another round):
  * N1 `badge.ts:67`'s comment says ties go to the later item, then the first; the code keeps the first. Kept; a comment fix with the next change to the file.
  * N2 `service.ts:318` `current_id` can name an erased run, where `items[].current` skips them. Kept; FO-15s's panel reads `items[].current`. I recommend a one-line follow-up (newest non-erased run, or drop the field).
  * N3 `service.ts:314` swallows a configurator error on the history read with no log line. Kept; follow-up: `logPort.error` as the won path does.
  * Pre-existing: AG-3-25's input-snapshot reference has no column in FO-15a's table, so a frozen run cannot show the answers it was scored on after a later edit. Question 6.

* **Round 2 after the fresh reviewer on 2ec928702e73559c199182dbfcdaa8b5a03075b1** (diff 6ac20ef7e3..2ec928702e): CI was red on C3.10 (QA-182: no message says box or canonical) at `service.ts:181`'s fact-key message; it now says "an answer key". C3.10's message scan 1 hit before, 0 after; FO-15b 40/40. Reviewer: **Approve** (0 Important, 0 Nit).

**Lead 14's answers (4 Dec)** to the questions below: 1 the badge roll-up is accepted as built ("Interested in" filters nothing); 2 accepted: this row's Done when is W4's route half (200 with the assessable list), W4 turns green with AS-1c; 3 open as a draft into `main`, "Stacked on #4874"; 4 and 5 accepted as follow-up rows the Lead adds to BACKLOG (4 Major, privacy).

**Questions for the tech lead**
1. **The badge's roll-up.** "Question 4's rule" isn't in BACKLOG, DECISIONS, the AG-03 snapshot (AG02-P79 asks for the rule and gives none) or the design files. I built: newest run per program; the override counts; best of LIKELY > POSSIBLY > NOT; POSSIBLY names its missing facts; no run is NOT_ASSESSED. This matches AG-02's four badges (likely eligible, close - missing X, not eligible, not assessed). The reviewer notes AG02-P79 also asks "which programs count given 'Interested in'": this rule counts every program run, and none is filtered by Interested in (a firm service is not a pack program, AG-3-10). I recommend we keep it, unless the Question 4 answer says otherwise; if it does, please link it. OK?
2. **j_106 W4 cannot pass from this row alone.** Its route half passes now (200, both tables), but "Express Entry among them" needs AS-1c's released Express Entry combination: on the demo data the door lists none. I recommend the "Done when" for this row reads "W4's route half (200 with the assessable list)", and that W4 turns green with AS-1c. I didn't change j_106 (it is qa's). OK?
3. **Opening the PR.** Answered (Lead 14); #4874 has merged, so this PR goes straight into `main`. The cloud lane cannot open it (GraphQL 403): Lead 17 opens it with this file as the body and posts the lines in `product/qa/reviews/claude-runtime-fo15b.pr-comments.md`.
4. **`prospect.won`'s stored assessment after erasure.** The payload's assessment part (override reasons, missing-fact keys) comes from this row and is not cleared by the eraser, like the payload's pre-existing names and email. I recommend one follow-up row that clears or redacts stored `prospect.won` payloads in the erasure job (both parts), rather than widening this PR. OK?
5. **Runs on a merged-away record.** After a merge, a run asked on the merged-away id is allowed and checks "already run" only from that record down the chain, so the survivor's chain can hold two runs of one program with no reason (breaker R2-N3). I recommend that writes (facts, runs) on a merged-away id answer 409 `MERGED` naming the survivor, as a follow-up row. OK?
6. **Input snapshot per run (fresh reviewer's Pre-existing; AG-3-25).** Also not built here: a re-run pinned to an older release (AG-3-28; only the newest release per program can be run, though `agent/assessment:pin-version` exists), and AG-3-28's kinds of re-run reason (free text now). I recommend one follow-up row for FO-15a's schema (a snapshot reference and how its answers are erased) and one for pinned re-runs. OK?

**Before and after:** no screen. Before: `GET …/assessment/assessable` → 404. After: 200, with the port's list. **On the demo:** nothing visible until FO-15s's panel; the routes answer on the next deploy. **Cost:** US$0; live AI off.

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (FO-15b, `assessment/` routes), open PRs (`FO-15b`: only #4747, AS-1s's engine part, not this; `FO-15a`: none open), `main`'s code (no `front-office/assessment` folder, no `/assessment/` front-office route; only j_106 names the routes) and qa/BUGS.md: none. The Lead confirmed no PR and no lane on FO-15b (Lead 12, 4 Dec).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPskT8XMYAgQEYideC
