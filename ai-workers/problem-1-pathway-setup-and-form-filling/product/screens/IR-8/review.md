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
