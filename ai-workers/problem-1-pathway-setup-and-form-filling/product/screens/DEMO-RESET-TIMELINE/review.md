# Review round 1: DEMO-RESET-TIMELINE (runtime row; R1.80)

Branch `claude/runtime-demo-reset-timeline`, head `336904ab2c3a4cd00fc62d022874e42add1bea6a`, against `origin/main`. Rules: root `REVIEW.md` (round 1, full review); judgement rules read (rule 12: every file in the diff belongs to the row).
This is a fix PR. **Root cause or symptom:** it fixes the symptom (the timeline grows). The root cause is that a reset renumbers remade clients (Pre-existing 3). Because the fix ignores that renumbering, the one line it keeps names the wrong client (Important 1).

**1 Important, 1 Nit, 1 Pre-existing**

## How I checked
* Read `api/src/case-clients/prospect-won.ts` at head in full, the audit adapter (`api/src/platform/audit/audit-event.ts:52-67`: `detail.firmId` is the lower-case firm; `flattenValues` in `ports/audit.ts:49` writes `<field>_after`, with null kept as JSON null), the timeline reader (`api/src/front-office/sales/timeline.ts:40-48`), the demo reset (`api/src/demo.ts:674`) and the `AuditEvent` model's indexes (`prisma/schema/audit.prisma`).
* Isolated copy `rev_drt` on :4437 (`AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`), built from this head; stopped and dropped afterwards. I never used :4400. US$0.
  * `tests/check_demo_reset_timeline.ts 4437 xr_studio_rev_drt`: **5/5 passed.**
  * My own probe on the same copy (Sample rows, through the copy's routes): I won four more prospects (Pia, Quin, Rex, Sol), ran one `POST /api/demo/reset`, then let the poll remake the clients. Result in Important 1.
* I did not re-run the test on main. By reading the code: main writes a line for every remade client, so T2's `lines(ana) === 1` fails (2, then 3). T3 needs exactly 2 lines and fails on main (4), and it also fails a "skip whenever any line exists" mutation. The builder reports 2/5 on main, which matches.
* Concurrency: the new read runs inside the transaction, after `pg_advisory_xact_lock(prospect-won:<id>)` (`prospect-won.ts:75`). Two deliveries for one prospect queue up there, and the second finds the client (`held`) before it reaches the read. No new race.
* Walls/RLS: `audit_event` has no row policy (insert-only triggers only), and the catch-up runs `withFirm`. The read is limited to the firm through `detail->>'firmId'`, the same way the timeline reads it. Lines written before R1.8 have no `_after` fields, so they read as "not the same" and write a line, which is the old behaviour (safe).
* Readers that expect one `client.created` audit line per client: searched `api/src`, `web/src` and `tests`. None reads the line's `clientId`/`clientNumber`. `check_fo8_prospect_won.ts` counts lines per prospect on a fresh copy (no reset), so it is not affected. The `client.created` outbox event is still written for each client (T2 `events` 1, 2, 3).
* Journey test (`.claude/skills/journey-test`): not applicable. This runtime row changes no screen. The one effect a user sees, the text on the prospect timeline, was checked through the timeline route and the probe above. No journey score is given for this row.

## Findings

**1. Important: after a reset, the timeline names another client's code** (bug class: stale data shown)
`api/src/case-clients/prospect-won.ts:116-118`. The sameness rule leaves out `clientNumber`, so a remade client keeps the line from before the reset. That line says "The won prospect became client CL-0000N". A reset sets the counter back to zero (`demo.ts:674`), and the catch-up then remakes clients in prospect-id order (`prospect-won.ts:163`), not in the order they were won. So the code kept in the line now often belongs to **another** prospect's client. Probe on the copy, one reset:
```
before: Ana=1, Pia=2, Quin=3, Rex=4, Sol=5
after : Quin=1, Pia=2, Sol=3, Ana=4, Rex=5
lines : Ana "CL-00001" (newest), Quin "CL-00003", Rex "CL-00004", Sol "CL-00005"
```
After the reset, Quin's timeline says CL-00003, which is now Sol's client, and Rex's says CL-00004, which is now Ana's. On main the newest line always named the current code. This PR removes the one correct line, so it adds this wrong data. The PR body states the choice openly ("the client page shows the current one"), but the timeline text is wrong, not just old.
Fix: pick one and record the tech lead's choice on the PR.
(a) Add `clientNumber` back to the comparison (the one-word change the body offers) and loosen T2 to "a reset that renumbers adds one line; the next reset adds none". In the probe, codes were stable from the second reset on, because the order is by prospect id each time.
(b) Keep the code stable: remake clients in their old numbering order (e.g. order the catch-up by the prospect's newest `client.created` line's `clientNumber`, then by the win's `seq`). Then the code still matches and no line is needed.
(c) The tech lead accepts the wrong code in writing. Either way, the T2 assertion must match the rule chosen.

**2. Nit: the new read scans the whole audit table** (bug class: unindexed query)
`prospect-won.ts:113-115` filters on `detail->>'firmId'`, `entity`, `entity_key` and `action`. None of these is indexed, so `EXPLAIN` on the copy shows `Seq Scan on audit_event`, run once per client made. A reset's catch-up does this for every won prospect, over a trail that only grows. Fix: filter on the column `firm_id = ${firmId}::uuid` (index `[firmId, at]`, which also serves `order by at desc`), and add `workspace_id` = the platform audit workspace, as `timeline.ts:41` does. The answer stays the same.

**3. Pre-existing: a demo reset renumbers the remade clients** (bug class: order not deterministic)
`prospect-won.ts:163`, `order by e.firm_id, e.subject_id, e.seq desc`, hands out codes in prospect-id order, while the first numbering followed win order. Every reset that remakes clients can therefore give each person a different CL code than before (seen in the probe). For a later row, unless the fix for Important 1 takes route (b).

## Questions (left-out work, P-582)
* The card line in `MODULE.cases.md` ("writes the client, one audit line and `client.created` last") stays out of date until #6958 merges. The body names this follow-up. The tech lead should keep it on the list.
* Done when cites main `9675287ce` in BACKLOG, while the body and the test cite `6e736dcb7`. Not a finding: say which one the failing run used.

Verdict: Changes 336904ab2c3a4cd00fc62d022874e42add1bea6a

---

# Review round 2: DEMO-RESET-TIMELINE (diff only)

Diff read: `git diff 336904ab2c3a4cd00fc62d022874e42add1bea6a 8c876a4e30f909b0e093a47ccf949d90bd306998 -- ai-workers` (`prospect-won.ts`, the test, the PR body, this file). Nothing outside that diff is raised.

**0 Important, 0 Nit, 0 Pre-existing (new)**

## Round 1 findings
* **Important 1 (stale data shown): fixed, root cause.**
  * `prospect-won.ts:119` compares `detail->>'clientNumber'` with the new code again, so a line is never kept for a code that now belongs to another client.
  * `catchUpProspectsWon` (`prospect-won.ts:159-170`) remakes clients in win order (`order by w.seq` over the `distinct on` subquery; the inner `order by` still leads with the `distinct on` keys, as it must). Codes therefore keep their order across resets.
  * A copy's first reset can still move codes down once, where a code was held by a client the reset does not remake. Each prospect then gets one correct line, and later resets add none. This is route (a) plus (b) from round 1, and the PR body and test header say so.
* **Nit 2 (unindexed query): fixed.** The read filters on the `firm_id` column (`${firmId}::uuid`; the index on firm and time serves `order by at desc`). A line with no `firm_id` (written before AUD-1b) reads as "not the same", so a line is written. That is safe.
* **Pre-existing 3 (renumbering order): fixed by the same order change.** Not a new finding.

## Test (`tests/check_demo_reset_timeline.ts`)
* Isolated copy `rev_drt2` on :4436, built from 8c876a4 (`AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`); stopped and dropped afterwards. Never :4400; US$0.
  * **9/9 passed.**
  * Codes were CL-00002..5 before the first reset and CL-00001..4 after it, in win order (`[1,2,3,4]`). After the second and third resets: same codes, no line added on any of the four prospects. T3 still writes its one line.
* T4 checks the I1 fix directly (every newest line names the current code), and that check does not depend on the order.
* The win-order step has a 1-in-24 chance of passing with prospect-id ordering, because ids are random. As a guard for P1 that is acceptable, and the I1 check does not rely on it.
* Changing the event count to "at least one more" is justified by the poll racing the reset. The remade client's event is still required, so the step does not become vacuous.
* I did not re-run the mutants. The builder's results (id-order mutant 8/9, main 5/8) match what the code shows.

## Questions (for the tech lead, not findings)
* Done when says "two resets in a row leave the timeline length unchanged". With the code compared again, a copy's first reset can add one correct line per prospect whose code moved, and only the resets after it are quiet (T2 now measures those). This was round 1's fix option (a), and the PR body states it. The tech lead may want the row's wording to match.

Verdict: Approve 8c876a4e30f909b0e093a47ccf949d90bd306998

---

## Fresh reviewer (whole head eba9cae04e)

Scope: the whole head `eba9cae04e68d67ec77812c6c2c5a26c582f7223` against its merge base with origin/main (`6e736dcb7`), `git diff 6e736dcb7..eba9cae04e`. Root `REVIEW.md` §6: this reviewer has had no earlier round on this PR. I read the judgement rules. Rule 12 holds: every file in the diff belongs to the row (the code, its test, the row fragment and the records).
This is a fix PR and it fixes the **root cause**. The skipped line now depends on whether the client is really the same (code, person or company, name, kind), and the catch-up's order keeps codes stable from one reset to the next.

**0 Important, 1 Nit, 0 Pre-existing**

### How I checked
* Read `prospect-won.ts` at head in full, plus the audit port's write (`platform/audit/audit-event.ts:64-67`: the `firm_id` column, the platform audit workspace, `flattenValues` → `<field>_after`), the timeline read (`front-office/sales/timeline.ts:40-54`), the reset (`demo.ts:593`, `:627`, `:665-676`) and the `audit_event` indexes (`prisma/schema/audit.prisma:55-58`).
* Checked against Done when:
  * **A first win still writes its one line.** When no line exists, `was` is undefined, so `remade` is false and the line is written.
  * **A line only when the code really changed.** `clientNumber` is part of the sameness test (`prospect-won.ts:119`), so a moved code always writes a line that names the new code.
  * **Resets in a row add none once the code is settled.** The order is the standing win's `seq` (`:170`), which is the same on every reset, so the codes repeat.
* Who reads the line: no API or web code reads the prospect's `client.created` audit line's `clientId` (grep on `api/src` and `web/src`). The `client.created` outbox event goes on the client (`subjectId: client.id`), not the prospect, so the timeline does not show it and it is still sent on every remake.
* Concurrency: the read runs after `pg_advisory_xact_lock(prospect-won:<id>)` (`:75`) and after the `held` check, so no new race.
* Missing `firm_id` or `_after` fields (lines written before AUD-1b or R1.8) count as "not the same", so the line is written, which is the old behaviour.
* Isolated copy `rt_fresh` on :4437, built from this head (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped and dropped after each run. I never used :4400. US$0.
  * `tests/check_demo_reset_timeline.ts 4437 xr_studio_rt_fresh` (`PROSPECT_WON_POLL_MS=500`): **9/9 passed, exit 0.**
    * Codes were CL-00002..5 before the first reset and CL-00001..4 after it, in win order `[1,2,3,4]`. Each of the four got one line naming its new code.
    * The second and third resets left the same codes, line counts `[2,2,2,2]` and Ana's timeline length 4 → 4.
    * T3 wrote its line (4 → 5).
  * `tests/check_fo8_prospect_won.ts` (poll 3600000): **50/50.**
  * `tests/check_ir2c_demo_front_office.ts`: **16 passed, 0 failed.**
* I did not re-run the mutants. From the code, main writes a line on every remake, so T2's `lines(ana) === lines1[0]` must fail. The round-1 reviewer's reading and the builder's 5/8 agree.
* Journey test (`.claude/skills/journey-test`): **not applicable, no score.** This runtime row changes no screen. The one thing a user sees, the prospect timeline's length and text, is checked through the copy's own timeline route (T1–T3).

### Findings
**1. Nit: the comment says a reset "gives each the code it had". That is only true for prospects won once** (bug class: claim wider than code)
`api/src/case-clients/prospect-won.ts:111` and `:158`. The catch-up orders by the **standing** (newest) win's `seq` (`:170`). A prospect won again later (Undo convert then Convert, or Change type) keeps its first code while its client lives (`held`). After a reset it is remade in the order of its newer win, so its code can move. The rule still holds: the code really changed, its line names the new code, and later resets are quiet. So Done when is met and nothing is wrong on the timeline.
Fix (optional): order by each prospect's first `prospect.won` `seq` (a `min(seq)` per prospect), or reword the two comments to "the order they were last won".

### Questions (left-out work, P-582)
* None new. The `MODULE.cases.md` card line waits on #6958, as the PR body and round 1 already say.

Fresh reviewer: Approve eba9cae04e68d67ec77812c6c2c5a26c582f7223

---

## Diff-only after the fresh Approve (eba9cae04e..af1f9c78e9)

Scope: only `git diff eba9cae04e68d67ec77812c6c2c5a26c582f7223..af1f9c78e9f8b678167231dac2e2356a42824c3d` (root `REVIEW.md` §6: a push after Approve gets a diff-only review of that push). It touches three files:
* `product/qa/reviews/claude-runtime-demo-reset-timeline.pr-comments.md` and this file's fresh-reviewer section: records only (the staged `Fresh reviewer: Approve eba9cae04e…` line and the review notes). No code.
* `studio/tests/check_demo_reset_timeline.ts:17`: the one code-side change, to the usage comment only. `tsx --tsconfig studio/api/tsconfig.json studio/tests/…` became `tsx studio/tests/…`. No executable line changed.

This is a fix PR for CI part 23 (`its usage line names isolated.sh but not as "isolated.sh <name> <port> start [KEY=V ...] && tsx (or node) studio/tests/check_demo_reset_timeline.ts"`). It fixes the **root cause**: the `--tsconfig …` between `tsx` and the path stopped the LR-110 (usage line must name its isolated copy in the parsed form) regex at `product/tools/run-suites.sh:419` from matching, so the suite fell to the `elif` at `:430` and failed without running.

**0 Important, 0 Nit, 0 Pre-existing**

### How I checked
* Replayed the parser's own regex (`run-suites.sh:419`) in bash on the new first `studio/tests/check_demo_reset_timeline.ts` line (`grep -m1`, as `:403` does). It matches: name `rt_drt`, port `4438`, env ` AI_LIVE=off PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`, tool `tsx`, args ` 4438 xr_studio_rt_drt`. So `PROSPECT_WON_POLL_MS=500` still goes to `isolated.sh … start` (`:424`) and to the retry's `recopy` (`:425`).
* Dropping `--tsconfig` loses nothing in CI: the runner's `$TSX` (`run-suites.sh:159`) is `tsx --tsconfig $S/api/tsconfig.json`, and that is what runs the suite (`:426`).
* Ran `bash product/tools/run-suites.sh --only "check_demo_reset_timeline.ts"` from the repository root at af1f9c78e9. It used an isolated copy (prefix `runtime_`, port +14000, never :4400) with Postgres on 127.0.0.1:54329. Result: **`| check_demo_reset_timeline.ts | PASS | 140 s | 9/9 passed |`**. The log (`studio/var/suites/check_demo_reset_timeline.log`) shows T1, T4 setup and the T4 code-order checks passing on that copy.
* Journey test: not applicable, no score (records and a test comment only; no screen changed).

### Findings
None. The earlier fresh-review Nit 1 (the "the code it had" comments at `prospect-won.ts:111`/`:158`) is outside this diff and is unchanged. It stays as recorded above.

Fresh reviewer: Approve af1f9c78e9f8b678167231dac2e2356a42824c3d
