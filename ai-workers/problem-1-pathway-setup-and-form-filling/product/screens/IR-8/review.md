# IR-8 Trust page build: independent review (round 1)

Head `1893cca43a` on `claude/ir-8-trust-build-1796607396`, base `aa92108474` (whole change: `git diff aa92108474..HEAD`, 28 files). Reviewer did not build it. Risky PR (permissions: `firm-scope.ts`), so REVIEW.md §5 applies. Running copy :4498 only (never :4400); US$0, no model calls.

**Summary: 1 Important, 3 Nit, 0 Pre-existing.** The verdict is Ship after fixes. One Lead bound, the per-page statement time-out, is not proven by any test.

## What I ran
* `check_ir8_trust_claims` 10/0 and `check_ir8_trust` 28/0, both re-run by me on a scratch copy. I did not re-run the browser check. Instead I walked the journeys myself with Playwright on :4498: Owner, Case Officer and visitor, at 1440, 1024 and 400 px and at 200 % zoom (512 CSS px at scale 2), keyboard to Verify now, axe WCAG 2.2 A/AA. Result: 0 violations, no sideways scroll, no console or page errors.
* Data underneath: `GET /live` as Owner and as Case Officer matches the screen (152 walled + 14 platform-wide + 32 still to wall = 198 firm tables). The Owner gets 32 `stillToWallNames`. The Case Officer gets none and sees "Still to wall: 32 tables (case files)." A `?firmId=` on the query is ignored, because the firm comes from the session.

## Lead conditions (#5594)
| Condition | Result |
|---|---|
| (1) `probeWalls`: no firm id, its own random uuid, a fixed list checked against the catalogue, read-only, `xr_app` only, firm side only; `platform/MODULE.md:35` names it as the one exception | **Met.** `firm-scope.ts:94-121`: one parameter (the reader). It runs with no firm, then with `randomUUID()`. The catalogue count of the 15 tables must match. `current_user` must be `xr_app`, else not ok. `MODULE.md:35` is amended. Tests cover a planted leak policy, a check on the owner role and an unforced sample table. The public page sends no `/api` call (browser check, plus my walk). Claude Code Review and the breaker are not mine to judge. |
| (2) Table names only for Owner and Admin | **Met.** `service.ts:236`. The 10 s cache holds numbers only, and names are added per request (test n3, plus my API read as Case Officer). |
| (3) Verify bounds: statement time-out per page, 15 s deadline between pages, one at a time per task (429 busy), one per firm per 60 s, firm side only | **Partly proven.** The deadline, 429 TOO_SOON, 429 BUSY, 401 with no session and "writes nothing" each have a pass and a fail. The statement time-out has no test: see **I1**. |
| Walls card shows "In progress" until #5534 | **Met.** The R1.3 line is In progress, so the card is too (claims check plus my screenshot). |

## Findings
### Blocking
None.
### Important
**I1. A Lead bound with no test. Bug class: test proves nothing.** `api/src/platform/trust/chain-read.ts:147` (`set local statement_timeout`).
* **Failure scenario:** delete line 147 (or set the time-out to 0, which means none). All 28 checks in `check_ir8_trust` and all 26 in the browser check still pass. Then one slow page, such as a long chain or a locked or bloated `audit_event`, holds a pooled `xr_app` connection and the request for as long as Postgres allows.
* **Why it is Important:** Lead condition (3) grants the STANDARDS §4 exception (P-937) only with this bound, and says "If any bound fails in test, Verify becomes a job". The exception therefore rests on a bound nothing checks.
* **Fix:** make the time-out a seam like `deadlineMs` (for example a `statementTimeoutMs` argument to `readChain`, from the service). Add one pass and one fail to `check_ir8_trust.ts`:
  * the fail: a 1 ms time-out on a chain with a few thousand inserted lines ends with a time-out (`57014`), which the route turns into an error answer, not a hang;
  * the pass: the setting is visible inside the page read, as `current_setting('statement_timeout')` = the configured value.

### Minor (Nit, at most 3)
* **N1. Per-firm limit is per task. Bug class: in-memory rate limit.** `service.ts:218,256-262`. `verified` is a Map in one process. With 2 ECS tasks (staging runs 2, per R1.1), one firm can run Verify twice per 60 s by landing on each task. This stays inside "one at a time per task", so the load is still bounded. Fix: say "per task" in the MODULE row and P-937 note, or keep the 60 s mark in the database (advisory lock / setting row).
* **N2. Sample list is a copy of the migration's. Bug class: duplicated constant.** `service.ts:210`. `SAMPLE_CHAIN_FIRMS` repeats the keys hard-coded in `aud_event_chain_key` (`…aud1c_hash_chain/migration.sql:89`). Nothing ties the two together. If a later migration changes the chain-key rule, a Sample firm would answer "sample" while its lines sit on its own chain. Fix: one check line that reads the function body (`pg_get_functiondef`) and asserts each listed key appears in it.
* **N3. Comment moved to the wrong line. Bug class: misplaced comment.** `web/src/modules/platform/routes.tsx:51-53`. The `// PF-5s part 1 (public)` comment left `/pricing` and now trails the `/trust` line. Fix: move it back.

### Pre-existing
None found.

## Builder's deviations, judged
* **`stillToWall` = the gate's `unwalled()` plus the case-side `FIRM_ID_ELSEWHERE` tables not yet walled. Accepted.** `unwalled()` alone leaves those tables out of scope, so the card could never show the Lead's "N tables (case files)" (condition 2). That would hide 32 unwalled tables behind "Wall holds". The test (`check_ir8_trust.ts:72-77`) states the rule and computes it independently from the catalogue, and `PLATFORM_WIDE` is checked to equal `EXCEPTIONS` + `audit_event`/`module_event`. One gap: when an own register gains a policy, the suite flags it but the page cannot show it (`suiteStill` drops the "(own register…)" entries). The gate still catches it, so I raise no finding. The PR body should name this deviation from concept BR-3's wording.
* **A Sample firm's Verify returns `"sample"` (200) without reading. Accepted.** It matches the migration's chain-key rule and reads nothing. See N2.
* **`trust/parts.tsx` is outside the touch list. Accepted.** It is a presentational split inside the row's own folder and touches nothing shared.
* **`check_csw4_walls.ts` and `check_pf11s_export_browser.ts` changed. Accepted.** Both are forced: the first parses the moved list by text, the second asserts the hub's links. `check_pf12_walls.ts` changes by import only. The deleted block in the diff is identical to `tests/lib/walls-classes.ts`.
* **`readChain` copies `verifyChain`'s loop instead of calling it. Accepted.** `verify.ts` may not change and has no page bound. The hash comparison is the same SQL.
* **The probe is two single SELECTs, not "one read-only transaction" (BR-4). Accepted.** It runs read-only statements only, and the source test refuses `insert`/`update`/`delete` and any bypass in the probe.
* **Build rules.** No migration. Nothing changed in `person-link*`, `case-firm-door.ts`, `prisma/**`, `deploy/**`, `check_pf120_*`, `identity/**`, billing or Stripe, or `App.tsx`. Every card and the banner carry "Unconfirmed: no counsel" (claims check BR-2, plus my walk).

## D1–D20 (one line each)
D1 Requirement fit: met; BR-1 to BR-9 present, §5 copy as written. D2 Data integrity: met; nothing written, Verify writes 0 lines (test). D3 Reuse: met; one claims file, walls classes shared. D4 Rule integrity: N/A. D5 Stability: met; a double click or reload on Verify answers once, and the button waits with its reason. D6 Governance: met; `AS_OF` comes from claims, and the claims check reads CAPABILITIES.md. D7 AI trust: N/A, no AI. D8 Orientation: met; "My account › Trust", menu entry after Security & your data. D9 Flow: met. D10 Language: partly; "152 of 184 firm tables walled" is technical for a firm reader, though it is concept copy. D11 Feedback/state: met; loading, cached, failed, too soon, mismatch, stopped (browser C states). D12 Visual: met (screenshots). D13 Accessibility: met; axe 0 at 400/1024/1440/200 %, keyboard reaches Verify (43 tabs from the top, through the menu). After Verify the button disables and focus falls to `body`, but the next Tab continues to "Open the activity log". D14 Team look: met; PF-6 frame, Pill, Button. D15 Speed: met; live read 467 ms, public page 394 ms. D16 Testability: partly (I1). D17, D20: simulated only. D18 Provenance: met; every line names its R1.n and status. D19 Closure: met; Pricing → /trust, hub → Trust → Activity log / export.

## Scorecard (EXPERIENCE §6)
N/A as a whole: this is not case-side (concept §4c). In spirit: BIC-11 met (outline buttons only); BIC-14 met (chip titles); BIC-18 met (states above); BIC-19 met (red only on mismatch / Needs attention); BIC-20 met (keyboard, axe AA, 400/1024/1440).

## Journey test (reviewer role, the one score for this check)
I did not write a separate report file; the brief allowed only this one. Journeys:
* J1, visitor: Pricing → "How we protect your data" → /trust. Four cards, the banner, "As of", no `/api` request.
* J2, Owner: menu → Trust → Check again → See which → Verify now by keyboard. Sample answer, then the button waits a minute.
* J3, Case Officer at 1024 px and 200 %: no names, no links.
* J4, wrong role / no session: /platform/trust shows the sign-in card, and the API returns 401.
* J5, break it: a double click and a reload on Verify, and a `?firmId=` on the query (ignored).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J3 complete |
| Next step obvious | 1 | Verify / Check again / links where the person holds the key |
| Plain words | ½ | "firm tables walled", "platform-wide by design" (D10) |
| Feedback and state | 1 | cached time, too-soon reason, Sample answer |
| Correct data | 1 | UI numbers = API = the suite's classes |
| Error recovery | 1 | live failed has Check again; 429 shown with its wait |
| Accessibility and sizes | 1 | axe 0 at all sizes; keyboard path |
| Speed | 1 | < 0.5 s |
| Visual quality | 1 | screenshots at 1440 / 1024 / 200 % |
| Trust and sources | 1 | rows and status on every line, counsel line, Sample marked |
| **Total** | **9.5 / 10** | Pass (8 or more, no 0) |

## Could not check
* A real mismatch or stop on :4498. There is no signed-up firm there, and I did not tamper with the shared copy; the API check covers both on a scratch copy.
* `AWS_REGION` on Fargate (Unverified per BR-5).
* A screen reader.
* `graph.mjs` ran but `qa/GRAPH.md` has no IR-8 entries, so the graph mapping was not possible.
* I could not confirm whether #5534 is merged: my `git fetch` was refused and the local `origin/main` does not have it.

## Questions (left-out work, P-582)
* Concept "Definition of ready" says this PR merges only after #5534. The Lead's line says the card shows "In progress" until then. With auto-merge on green, who holds the merge if #5534 is still open?
* N1: should the Lead's "one per firm per 60 s" read "per task", or be held across tasks?

Reviewer: Changes 1893cca43ac1c549d3444498f768c132ea04634d

Verdict: Request changes

## Round 2 (diff 1893cca43a..b9755af281)
Diff only (REVIEW.md §6): `git diff 1893cca43a b9755af281`, which is 8 code and test files plus break-report.md and this file. I re-ran `check_ir8_trust` at b9755af281: 35 passed, 0 failed. I also re-walked J1–J5 on the restarted :4498: axe found nothing at 1440, 1024, 400 px and 200 %; no sideways scroll; no page errors; the Case Officer still sees no names or links. No tsc, no commit.

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### Round 1 findings
* **I1 (statement time-out untested): fixed; this fixes the root cause.** The time-out is now passed in like `deadlineMs` (`chain-read.ts:16,24`; `service.ts` `statementTimeoutMs`). A page that times out (SQLSTATE 57014) now answers `stopped` with the lines read so far, instead of a 500 (`chain-read.ts:29`). The test locks `audit_event` for 3 s with a 200 ms time-out and expects `stopped`, 0 lines, in under 2 s. It also runs a pass with the lock released.
  * Mutation, reasoned rather than run (I may not edit code): without the `set local` line, the read waits out the 3 s lock and returns `mismatch`. Both the `stopped` assertion and the `< 2000 ms` assertion would then fail.
* **N1 (per-firm limit is per task):** now stated in a comment at `service.ts:7-8` and left with the tech lead. Accepted.
* **N2 (Sample list copied from the migration):** fixed. The test ties `SAMPLE_CHAIN_FIRMS` to the keys in the chain-key migration. See R2-N1 for a remaining gap.
* **N3 (misplaced comment):** fixed (`routes.tsx:51-53`).

### Breaker answers in this diff
* **I-1 (stampede and probe time-out): fixed.**
  * The live read is single-flight per firm. One in-flight promise per firm is shared, and `.finally` clears it, so a failed read is not cached (`service.ts:47-66`).
  * The probe now runs in a `set transaction read only` transaction with its own 2 s time-out (`firm-scope.ts:676-686`). That also closes my round-1 note that BR-4 asked for "one read-only transaction".
  * Tests: 30 parallel reads by one firm make 1 read; two firms make 2 reads; a locked `plat_task` stops the probe in under 2 s, and with the lock released it passes.
  * `probeWalls` still takes no firm id and still checks `xr_app`. The tech lead's condition (1) still holds, and the risky-path review still applies to `firm-scope.ts`.
* **m-2 (too soon showed no result): fixed.** TOO_SOON carries `last`, the firm's own last answer (counts and a seq, no line content). The page shows it again (`trust-page.tsx:52-57`). Tested in `check_ir8_trust`; I could not see it on :4498, because Sample firms answer `sample` without a rate limit.
* **m-4 copy change: accepted.**
  * The approved board text (`design/layout.html:83`) was "…The walls are still on; this only means the check didn't answer…". The page cannot know that when the check has failed, so it claims more than it checked, against BR-1's "never more than qa says".
  * The new text is "We couldn't run the live check just now, so this box shows no result. Try again in a moment." It keeps the board's state rule (words, no numbers, Try again) and is plain.
  * Because it changes approved copy, the PR should name it for the tech lead. This is not a finding.

### New in this diff
* **R2-N1 (Nit). Bug class: test reads the wrong source.** `tests/check_ir8_trust.ts` (N2 check) reads the original migration file's text, not the function the database runs. A later migration that redefines `aud_event_chain_key` would not be caught. Fix: read `pg_get_functiondef('aud_event_chain_key(uuid,uuid,jsonb)'::regprocedure)` on the scratch copy instead.

### Journey score
Unchanged at **9.5 / 10**, a pass. Error recovery is still 1: the failed-check words are now accurate. Plain words is still ½.

### Questions
Carried from round 1: who holds the merge until #5534 lands, and whether the 60 s limit should be "per task" (N1). New: the tech lead to note the m-4 copy change against the approved board.

Reviewer: Approve b9755af281a5d36014ef2ded1394cff40223a3c3

Verdict: Approve

## Round 3 (diff b9755af281..3a5140e436)
**Round rule first (REVIEW.md §6, P-293).** Round 2 ended in Approve. A push after Approve gets a diff-only review, and this one counts as round 3. Round 3 needs the tech lead's `Lead allows round 3:` line. I found none: not in the brief, not in the two commits, not under `screens/IR-8/`.
* This section is therefore a diff-only reading for the tech lead, not a round that can carry an approval.
* The round-2 Approve does not cover 3a5140e436.
* Without the tech lead's line, the next verdict comes from a fresh reviewer (`Fresh reviewer: … <sha>`).

**What I checked.** I read only `git diff b9755af281 3a5140e436` (service.ts, contract.ts, trust-page.tsx, the two IR-8 checks). I re-ran `check_ir8_trust`: 40 passed, 0 failed. I walked one state on :4498 with a stubbed live answer. No tsc, no commit.

**Summary: 1 Important, 0 Nit, 0 Pre-existing.**

### Earlier findings
* **R2-N1 (test read the migration text): fixed.** The check now reads `pg_get_functiondef('aud_event_chain_key(uuid, uuid, jsonb)')` on the scratch copy.
* **Breaker R2-1 (the page never received `last`): fixed.** Verify's state now rides on the live read (`service.ts` `verifyState`). It holds the firm's own answer only; another firm gets `last: null` (tested). A 429 re-reads the live state.
* **Breaker R2-2 (own run in progress): fixed on the server.** The firm's own run answers 429 RUNNING, checked before TOO_SOON and BUSY; tested. See R3-I1 for the page.
* **Breaker R2-3 (one failure failed every box): fixed.** A failed walls read answers `walls: null` and is not cached; the next read tries again (tested, API and browser). Region, sign-in and Verify's state still answer.
* **Shared read:** now claimed before any await, with a no-op `catch`. The stampede test (1 read for 30 requests) and the two-firm test still pass.

### Important
**R3-I1. The "being checked now" state never resolves. Bug class: stale UI state (no re-read).**
* Where: `web/src/modules/platform/trust/trust-page.tsx:46-59`, and the live query at `TrustBody`, which has no refetch interval.
* The bug: while `live.verify.running` is true, the page says "Your firm's chain is being checked now. The answer shows here when it is done." and disables Verify now. The 1 s timer only advances `now`. Nothing reads `/live` again, so the answer never shows and the button stays disabled until a reload or "Check again" on the walls card.
* Reproduced on :4498: I stubbed the first live read as `running:true` and every later read as finished (`no-break`, 1,234 lines). After 25 s, longer than the 15 s deadline plus the 5 s page time-out, there was still only 1 live read. The page still said "being checked now" and the button was still disabled.
* Who hits it: a colleague who opens the page during a run, or the person who pressed Verify in a second tab (their 429 RUNNING re-reads, then gets stuck the same way).
* Why the tests miss it: the browser check (state R2-2) asserts the words only, never that the answer arrives.
* Fix:
  * While `live.verify.running` is true, re-read `/live` every few seconds (for example a `refetchInterval` of 3 s that applies only when the last answer says running). Stop once it is false.
  * Add a browser check: first live answer `running:true`, later answers finished. Expect the finished answer to show and the button to wait the server's seconds.

### Journey score
Feedback and state drops to ½ because of R3-I1, so the total is **9 / 10**: still a pass, but with an open Important.

Verdict: Request changes

## Fresh reviewer (whole diff aa92108474..fe56ee12dd)
A fresh context with no earlier round on this PR (REVIEW.md §6: the round limit is reached and there is no `Lead allows round 3:` line). I read the whole of `git diff aa92108474..fe56ee12dd18f24096d88f8f3acfc1cc80d59b61` (30 files), the approved concept, the Lead 44 conditions, the three earlier rounds and the break report. Risky PR (permissions: `firm-scope.ts`), so §5 applies. I used :4498 only (never :4400), made no model calls (US$0), made no commit and changed no app code.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

### What I ran
* `check_ir8_trust_claims`: 10 passed, 0 failed. `check_ir8_trust` (scratch database): 40 passed, 0 failed. `check_ir8_trust_browser` on :4498, run twice: 30/30 both times.
* My own Playwright walk on :4498 (script in the scratchpad, deleted from `studio/var/`):
  * J1, visitor at 400 px: Pricing → "How we protect your data" → /trust. 4 cards, 4 counsel lines, no `/api` request, axe 0, no sideways scroll, 383 ms.
  * J2, Owner at 1440 px: the live box drew in 371 ms. "152 of 184 firm tables walled · 14 platform-wide by design", Wall holds, and See which lists 32 names. Verify now by keyboard (Enter) gives the Sample answer and the button waits. Both links show; axe 0; no console or page errors.
  * J3, Case Officer at 1024 px, 200 % (512 px at scale 2) and 400 px: no See which, no links, "Still to wall: 32 tables (case files).", axe 0, no sideways scroll.
  * J4, no session: the page shows "Sign in to your firm"; `GET /live` and `POST /verify-chain` both answer 401.
  * J5, break it: `?firmId=` on the query is ignored (the session firm's numbers). Two Verify presses at once for a Sample firm both answer 200, which is harmless because nothing is read.

### Lead 44's conditions (#5594), on this head
| Condition | Result |
|---|---|
| `probeWalls`: no firm id, its own random uuid, a fixed list checked against the catalogue, read-only, `xr_app` only, firm side only; `MODULE.md:35` names it | **Met.** `firm-scope.ts:675-695`: one parameter plus the time-out. It reads with no firm, then with `randomUUID()`. Each read is a `set transaction read only` transaction with its own statement time-out. The catalogue count of `PROBE_TABLES` must match, `current_user` must be `xr_app`, and the scope is rebuilt, so no bypass is carried in. `platform/MODULE.md:35` is amended. Tests cover a planted leak policy, the owner role, an unforced table, and a lock that ends in the time-out. |
| Table names for Owner and Admin only | **Met.** `service.ts:24,73`: names are added per request; the cache holds numbers only. Test n3 and my J3. |
| Verify bounds (P-937) | **Met:** each has a pass and a fail. Statement time-out per page (`chain-read.ts:24,29`). 15 s deadline between pages (`:20`). One run at a time per task, others 429 BUSY (`service.ts:107`). One per firm per 60 s (`:103`). Firm side only (401 with no session). The "per task" scope of the 60 s mark is earlier N1, accepted and left with the tech lead. |
| Walls card "In progress" until #5534; "Unconfirmed: no counsel" on all security wording | **Met.** The R1.3 line is In progress, so the card is too (claims check, screenshot). The banner and every card carry the counsel line, firm and public pages alike. |
| Forbidden paths untouched; no migration | **Met.** The diff names none of `person-link*`, `case-firm-door.ts`, `prisma/**`, `deploy/**`, `check_pf120_*`, `identity/**`, billing, Stripe or `App.tsx`. |

### Earlier findings
I1, N1-N3, R2-N1 and R3-I1 are all closed. **R3-I1 is fixed at the root cause.** `trust-page.tsx:83-84`: `refetchInterval` re-reads every 3 s only while `verify.running` is true. Browser check `C (reviewer R3-I1)` (`check_ir8_trust_browser.ts:125-132`) has the first read say running and the second say finished; the answer appears and the button waits the server's seconds. Without the interval, the `no-break` locator would time out and the check would fail. The breaker's I-1, m-2, m-4, R2-1, R2-2, R2-3 and R3-1 are fixed (each has a test). m-1 (BUSY shows that another firm is running) is the approved design.

### Findings (Nit, at most 3)
* **F-N1. Bug class: check misses a field.** `tests/check_ir8_trust_claims.ts:122-141` never reads `publicSentence` (breaker m-3, still open). Today's public copy matches the approved board (`design/layout.html:73-76`), and each public line shares its status field with the firm side, so nothing claims too much now. A later edit to a public sentence would still go unchecked. Fix: require that a public sentence on a card that is not Proven ends with "being proven" or names only rows that are Works.
* **F-N2. Bug class: client and server disagree.** `trust-page.tsx:56` holds Verify for 60 s after a Sample answer (`own.at + 60_000`). The server sets no wait for Sample firms (`service.ts:99`), so after a reload the button is enabled again (J2). This is harmless, because Sample reads nothing. Fix: no client wait when the result is `sample`.
* **F-N3. Bug class: wording.** `trust-page.tsx:21`: the link runs straight into the counsel line ("…In progress). Open the activity log Unconfirmed: no counsel.", see screenshot J2). Fix: add a full stop after the link, or put the link on its own line.

### Builder's deviations
These were judged in round 1 and I agree with each: `stillToWall` includes the case-side tables, Sample answers `sample`, the extra file `parts.tsx`, the two forced test edits, and `readChain` copies `verifyChain`'s loop. The walls classes move is checked: the removed block equals `tests/lib/walls-classes.ts` except that `sql` became a parameter.

### Scores
D1-D20 are as in round 1, with one change: D16 (testability) is now met, because every Lead bound and R3-I1 has a test that would fail without the change. D10 (plain words) is still partly met. D17 and D20 are simulated only. The BIC scorecard is N/A, because this is not case-side (concept §4c). The in-spirit BIC-11, BIC-14, BIC-18, BIC-19 and BIC-20 are met (J1-J3).

### Journey test (reviewer role; the one score for this check)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1-J3 done end to end |
| Next step obvious | 1 | Check again, Verify now, and links only where the person holds the key |
| Plain words | ½ | "firm tables walled", "platform-wide by design" (D10) |
| Feedback and state | 1 | running → answer (R3-I1 check), too soon, cached time, failed box |
| Correct data | 1 | UI = API = the suite's classes (152 + 14 + 32 = 198) |
| Error recovery | 1 | a failed walls read is not cached; Check again recovers |
| Accessibility and sizes | 1 | axe 0 at 400, 1024, 1440 and 200 %; keyboard reaches Verify |
| Speed | 1 | < 0.4 s page and live box |
| Visual quality | 1 | 1440 px and 400 px screenshots: PF-6 frame, two-column then one-column grid |
| Trust and sources | 1 | every line names its R1.n and status; counsel line; Sample marked |
| **Total** | **9.5 / 10** | Pass (8 or more, no 0) |

### Could not check
* A real mismatch, stop or running state on :4498. It has only Sample firms, and I did not tamper with the shared copy. The scratch-database API check and the stubbed browser states cover these.
* `AWS_REGION` on Fargate (Unverified, BR-5).
* A screen reader.
* `qa/GRAPH.md`: it has no IR-8 entries.
* Whether #5534 is merged: the local `origin/main` does not show it.

### Questions (left-out work, P-582)
* The definition of ready says this PR merges only after #5534. Who holds the auto-merge until then?
* N1: is "one per firm per 60 s" meant per task (as built) or across tasks?
* F-N1 (breaker m-3): should a later row check the public sentences?

Fresh reviewer: Approve fe56ee12dd18f24096d88f8f3acfc1cc80d59b61

## Fresh reviewer 2 (whole diff aa92108474..e3299491ec, Lead 47)
A new reviewer context with no earlier round on #5631. I reviewed the whole diff against the approved concept, Lead 44's and Lead 46's conditions, REVIEW.md and the screen-review and journey-test skills. **App code last changed at fe56ee12dd** (`git diff --stat fe56ee12dd..e3299491ec`: only the PR body, the PR comments file, `break-report.md` and `review.md`). This is a risky PR (it touches `firm-scope.ts`, the walls and permissions), so REVIEW.md §5 applies.

**Summary: 1 Important, 1 Nit, 1 Pre-existing.** Verdict: **Ship after fixes**. The code does what the page says. One promise the page shows to every firm is not proved by any test.

### What I ran
* `check_ir8_trust.ts` 40/40 pass, `check_ir8_trust_claims.ts` 10/10, and `check_ir8_trust_browser.ts` on :4498 30/30 (axe WCAG 2.2 A/AA at 400, 1024 and 1440 px on both pages, no page error).
* **Mutation, in a throwaway worktree that is now removed:** I changed `firm-scope.ts:688` so the probe never sets a firm (`read(undefined)` twice). `check_ir8_trust.ts` still passed 40/40. See I-1.
* My own Playwright walk on :4498 (journeys below) and `graph.mjs`.

### Lead 44 / 46 conditions, on this head
| Condition | Finding |
|---|---|
| probeWalls: no firm id, its own random uuid, a fixed list checked against the catalogue, read-only, `xr_app` only, firm side only; MODULE.md:35 | **Met in the code** (`firm-scope.ts:675-695`; `platform/MODULE.md:35` amended). The random-uuid half has no test: **I-1**. |
| "See which" names for Owner and Admin only, and no cached leak | **Met.** The server gate is at `service.ts:89`. The cache holds the names apart from the numbers and adds them per request, by role. Test n3 (Owner, then a Case Officer in the same 10 s window) would fail without the gate. My walk: the Case Officer's API answer carries no `stillToWallNames`, and the page shows "Still to wall: 32 tables (case files)." with no See which. The client cache key includes the staff id, with `gcTime: 0`. |
| Verify bounds (P-937) | **Met:** each bound has a pass and a fail. Statement time-out per page (`chain-read.ts`). 15 s deadline between pages ("Stopped after {n} lines"). 429 BUSY for one run at a time per task. 429 TOO_SOON for one per firm per 60 s. 401 with no session. The 60 s limit is per task (earlier N1, with the tech lead). |
| Walls card "In progress" until #5534; counsel line on every security sentence | **Met.** The card is In progress through its R1.3 line (`claims.ts:21`). #5534 is not on origin/main. The banner and all five cards carry "Unconfirmed: no counsel." (claims check BR-2, pass and fail). |
| Untouched paths; no migration | **Met.** `git diff --name-only` names no `person-link*`, `case-firm-door`, `prisma/**`, `deploy/**`, `check_pf120_*`, `identity/**`, billing or Stripe file, and not App.tsx. |

### Findings
* **I-1 (Important). Bug class: test proves nothing (a named acceptance test is missing).** `firm-scope.ts:688`, `tests/check_ir8_trust.ts:125-137`.
  * The page tells every firm "Wall holds: with no firm set, and as an unknown firm, no walled record was visible" (`contract.ts`, `wallHolds`).
  * The concept, §6, names the test for the second half: "mutation: on the test copy the probe's uuid swapped for a real firm's id reports not ok". It was not built.
  * The planted `using (true)` policy fails both halves alike, so it cannot tell them apart. A probe that never sets a firm passes all 40 checks (my mutation above).
  * This is the only exception to MODULE.md's firm-setting rule, on a risky path, so its claim must be proved.
  * **Fix** (no test seam, no firm id parameter): after `drop policy ir8_leak`, plant `create policy ir8_anyfirm on platform_staff as permissive for select to xr_app using (coalesce(current_setting('app.firm_id', true), '') <> '')`. Assert `probeWalls(db)` is not ok and `seen` includes `platform_staff`, then drop the policy.
  * I ran exactly this assertion in the throwaway worktree. It **passes on e3299491ec** (41/41) and **fails on the mutation** (`{"ok":true,"seen":[]}`). The code is right; only the proof is missing.
* **N-1 (Nit). Bug class: class drift.** `walls.ts:28-29` counts our own registers (`OWN`) as "platform-wide by design" whatever their state. The gate also fails an own register that lost its forcing or gained a policy. `check_ir8_trust.ts:68` drops those entries before it compares (`!t.includes(" (")`), so the page would still say "platform-wide by design" while the gate is red. Today both agree. Fix: class an own register that is not forced, or that has a policy, as still to wall, and stop filtering those entries in the comparison.
* **P-1 (Pre-existing). Bug class: tool misses a call style.** `graph.mjs` lists `GET /platform/trust/live` and `POST /platform/trust/verify-chain` as "no page uses it". `trust-page.tsx:50,85` calls both through `staffApi(...)`. This is the graph's general blind spot (G3 401 across the app), not this PR's.
* Known and accepted, not raised again: breaker m-1 and R4-1, and F-N1 to F-N3. F-N3 (the link runs straight into the counsel line) is still visible on the Audit chain and Your data cards at 1440 px.

### Concept fit, standards, scores
* **Concept:** every element in the "What gets built" list and every state in §4 is present.
  * Five cards in order, banner, chips that use shape and text, live boxes, Check again, See which, Verify now, the Activity log and export links shown by key, the Trust entry right after Security & your data, the link card, the Pricing link, and public `/trust` with four cards, "As of" and no `/api` call.
* **Builder's deviations:** the test adds the FIRM_ID_ELSEWHERE case tables to the gate's `unwalled()` before comparing (`check_ir8_trust.ts:63-68`). This is justified: the page shows case tables as "still to wall", where the gate names them as accepted for now.
* **D1-D20:** I agree with the earlier fresh reviewer's lines, except D9 (tests: ½ until I-1 is fixed). D17 and D20 are simulated only.
* **BIC scorecard:** N/A as a whole (not case-side, concept §4c). BIC-11, 14, 18, 19 and 20 are met in spirit: red appears only for a mismatch, and every chip has a tooltip.

### Journey test (reviewer role; the one score for this check)
Walked headless on :4498, Sample firm. Screenshots are in the scratchpad (git-ignored), not committed.
* **J1, Owner, 1440 px:** Home › menu Trust → five cards. Live box at 1.4 s, cold: "152 of 184 firm tables walled · 14 platform-wide by design", "Wall holds", "Still to wall: 32 tables (case files)". No console error.
* **J2, keyboard only, at 1024 px and at 512 px (1024 px at 200 % zoom):** Tab reaches See which (Enter lists 32 names), then Verify now. No sideways scroll at either width.
* **J3, Case Officer:** the page loads; no names, no See which, no links; the API sends no names.
* **J4, visitor:** Pricing › "How we protect your data" → `/trust`: four cards, "As of 7 December 2026", no `/api` call from the page. `/platform/trust` with no session shows "Sign in to your firm".
* **J5, Verify on the Sample firm:** 200 `sample`, nothing read. Mismatch, stopped, too soon, running and the failed live read are covered by the browser check's stood-in states.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1, J4 |
| Next step obvious | 1 | Check again, Verify now, links shown by key |
| Plain words | ½ | F-N3 run-on (known) |
| Feedback and state | 1 | running, wait in seconds, a failed box stays local |
| Correct data | 1 | live numbers equal the API; 184-152=32 |
| Error recovery | 1 | failure not cached; Try again |
| Accessibility and sizes | 1 | axe clean at 3 widths; keyboard; 200 % |
| Speed | 1 | text at once; live box 1.4 s cold |
| Visual quality | 1 | team look, two-column grid, one column at 400 px |
| Trust and sources | 1 | each line names R1.n and its status; counsel line everywhere |

**9.5 / 10: pass** (no criterion at 0).

### Could not check
A real screen reader; an intended user's unaided walk (D17, D20 stay with the founder); `AWS_REGION` on staging (Unverified, BR-5); behaviour with two ECS tasks (N1).

### Questions (left-out work, P-582)
* I-1 is the only change needed. N-1 can wait for a follow-up row.
* Carried: who holds the merge until #5534, and N1 (per task or across tasks).

Fresh reviewer: Request changes e3299491ec084841270508a01e4bf4b9286121af

## Fresh reviewer 2, round 2 (diff e3299491ec..0c3c74bec6)
Diff only (REVIEW.md §6). The diff has three parts: my round-1 record (bd3b2c56e4, my section unchanged), the PR body file, and 6 test-only lines in `tests/check_ir8_trust.ts:133-138`. It changes no app code.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

### Round-1 findings
* **I-1 (unknown-firm half of the probe untested): fixed.** This is a root-cause fix for the missing proof. The test now plants the any-firm policy (`coalesce(current_setting('app.firm_id', true), '') <> ''`) on `platform_staff` for `xr_app`. It asserts that `probeWalls` reports not ok and names `platform_staff`. The policy is dropped before the assertion, so a failure leaves the copy clean.
  * On 0c3c74bec6, `check_ir8_trust.ts` passes 41/41.
  * Mutation: `firm-scope.ts:688` set to `await read(undefined)` for both reads. The new check fails (`{"ok":true,"asApp":true,"checked":15,"seen":[]}`, 40 passed, 1 failed).
  * I then restored the file with `git checkout`; the working tree is clean.
* N-1 and P-1 stay as written in round 1 (a Nit and a Pre-existing finding, neither blocking).

### New in this diff
Nothing. The PR body's records quote the superseded staged lines and match round 1.

Fresh reviewer: Approve 0c3c74bec640268da83a194cdb1a04d3d9d7958b

## Fresh reviewer 2, round 3 (diff-only to df49ff69f9, Lead 57)
**Round rule.** Lead 57 asked for this round (relayed by the coordinator through Founder desk 7). The records hold no literal `Lead allows round 3:` line, so the Lead posts one for review-rounds.py to count this round.

**Scope.** Only IR-8's own changes since my round-2 Approve on 0c3c74bec6:
* 162da58b4b, the CI fixes.
* The merges 0d17be6809 (clean) and df49ff69f9, read with `git show --remerge-diff`.
* Records-only commits, which I skip (REVIEW.md §2).

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

### Checks
* **FIRM_ID_ELSEWHERE moved unchanged: yes.**
  * The object in `tests/lib/walls-classes.ts` at df49ff69f9 is byte-for-byte equal to main's in `check_pf12_walls.ts` at df49ff69f9^2: same 1,929 characters and the same 8 keys (#5534's CS-W4 part 2 shortened it).
  * Main changed nothing else in the classes region (FAMILIES, CATALOGUES, OWN, EXCEPTIONS, unwalled, walledScope, firmIdTables).
  * Merged `check_pf12_walls.ts` differs from main's only by IR-8's import and wrappers.
* **check_csw4_walls.ts.** It differs from main's only in reading the allow list from `walls-classes.ts`. Main's migration-list reader is kept, and IR-8's older `FORCED` line is dropped.
* **routes.tsx loses nothing from main.** Against main it adds only IR-8's two imports and two routes. Against IR-8's parent it adds main's IR-13 legal pages, the redirects and PF-19ms's three mailbox routes.
* **Pinned statuses equal qa's list on main today.** I compared all 15 rows (R1.1, R1.3 and R1.5 Partial; the other 12 Works) with `origin/main` `qa/CAPABILITIES.md` (last change 7d90be4248, 16:46 UTC): every one matches.
  * The Walls card stays In progress after #5534, which is right: R1.3 is still Partial.
* **Small app changes are as described.**
  * `liveFailed` no longer says "box" (QA-182).
  * "See which" keeps its button and `aria-expanded`, and adds `<FoldArrow open={open} />` (BK-2).
  * Both `document.title` values read "Trust · ExpatReady" (IR-9).
  * check_ir4 takes main's bound, which counts the page's Tab stops.
* **Re-run on df49ff69f9:** `check_ir8_trust.ts` 41/0 and `check_ir8_trust_claims.ts` 10/0. I relied on the coordinator's full run for the rest: browser 30/30, ir9 19/0, pf12 111/0, csw4 53/0, queue rules 107/0.

### Findings
* **R3-N1 (Nit). Bug class: pinned copy can drift (weakened check).** `tests/check_ir8_trust_claims.ts`, `PINNED`.
  * BR-1 says the claims check reads qa's list. The check now reads a copy fixed on 7 Dec.
  * If qa later moves R1.4 or another cited row from Works to Partial, the page keeps "Proven" and no check fails.
  * The builder disclosed this departure. It is forced by the queue rule (a suite that reads `CAPABILITIES.md` turns every qa verdict into code, B119), and the copy is exact today, so it does not block.
  * **Fix, the Lead's call (pipeline):** a check that runs no suite and fails when `CAPABILITIES.md` and `PINNED` disagree, so a qa verdict that moves a cited row has to update the claims too. Or record the gap as an X-row.

Carried, unchanged: N-1 and P-1 from round 1.

Fresh reviewer: Approve df49ff69f9aa5e3495627337d11b94862feb7496

## Fresh reviewer 3 (diff-only: merge 40c1ab47fe, Lead 70)

**0 Important, 0 Nit, 0 Pre-existing.** Scope: only the conflict resolution in merge 40c1ab47fe (parents: IR-8 594b9cd752 and main 9f0d8ae9c6; merge base 471857333f). I read `git show --remerge-diff 40c1ab47fe` and nothing outside the merge (P-270: resolve the conflict only).

### Checks
1. **FIRM_ID_ELSEWHERE carried exactly.** The object in `tests/lib/walls-classes.ts` at 40c1ab47fe (lines 19-30) matches main's in `tests/check_pf12_walls.ts` at 9f0d8ae9c6 line for line (12 of 12 lines identical, ignoring only the `export` keyword). It has 5 keys: audit_event, module_event, case_client_counter, party, and the comment lines. runtime_case, case_client, case_party_index and pack_work_pin are gone, as CS-W4 part 3b removed them.
2. **Nothing main changed was dropped.** Main changed three parts of pf12 since the merge base, and the result keeps all three:
   * the FIRM_ID_ELSEWHERE change, now in the lib file;
   * the four CS-K1 entries added to `FIRM_FILL_INVOKER` (case_client_firm_from_key, case_client_pending_guard, case_client_for_case, case_client_follow_firm);
   * the PF-12b5 guard-fail probe, which now forces `party` instead of `pack_work_pin`.

   Main did not touch the other moved definitions (FAMILIES, CATALOGUES, OWN, LATER_CATALOGUES, EXCEPTIONS, firmIdTables, walledScope, unwalled), and it did not touch `tests/lib/` except to add its own `ir7-signing.ts`.
3. **pf12 differs from main only by IR-8's side.** `git diff 9f0d8ae9c6 40c1ab47fe -- tests/check_pf12_walls.ts` shows only:
   * the `./lib/walls-classes.ts` import line;
   * the removal of the moved definitions;
   * the three wrappers (`firmIdTables`, `walledScope`, `unwalled`).
4. **Every reader still finds the list.**
   * `tests/check_csw4_walls.ts:46-47` reads the lib file's text from `const FIRM_ID_ELSEWHERE` to `const elsewhere`. Both markers are still present (walls-classes.ts:19 and :31).
   * The key regex does not pick up the new comment line about part 3b, because that line has no `name: "` pair.
   * `tests/check_ir8_trust.ts:16` imports the object.
5. **No change beyond the parents'.** Only four files differ from both parents:
   * `check_pf12_walls.ts` and `walls-classes.ts`, which are the resolution covered above;
   * `api/src/platform/config/settings.ts` and `tests/check_csw4_walls.ts`, which both sides changed. Each is byte-identical to a clean `git merge-file` of base, IR-8 and main, and remerge-diff shows nothing for them.

### Re-run on 40c1ab47fe
`run-suites.sh --only` on `check_pf12_walls.ts` 111/0, `check_csw4_walls.ts` 64/0 and `check_ir8_trust.ts` 41/0, exit 0, using Postgres :54329 (never :4400). For the other suites I relied on the builder's run.

**Journey test:** not run. This is a diff-only review of a test-file merge with no screen change, so the journey score stands as given in the earlier rounds.

Earlier findings carry over unchanged: N-1, P-1 and R3-N1.

Fresh reviewer: Approve 40c1ab47fe611fdd1765511fa28ab502e3f1a200
