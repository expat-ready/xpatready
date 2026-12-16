Title: runtime: GOLDEN-PRIYA-WON (R1.80, QA-1362) — the filmed family is a won, signed client on every screen

Hand-over: the merge queue's shard 1 found the first Reset to the six over c16's 30 s (this PR's: Priya's signing adds about 4 s). Lead 4's option (b) fixes it: the jobs worker polls every 0.5 s on local copies only. Round 3 reviews that diff; then the PR is queued again. Open items: the questions below.

No migration. No changed shared contract. No screen. Live AI off (US$0). Sample data only (AGENTS rule 4).

## Explainer
What broke (QA-1362, Major on Film 1's path): the investor film opens on the Priya Raman family. Their case C-2026-00001 is filed, but on the Prospects board Priya was still an unsigned prospect ("Retainer sent"). Clients and the case page also did not link her case to a won prospect.

Why: in the golden copy's Sample front office (`samples/demo-front-office.json`, lead 0007), her retainer was sent but never signed. Separately, the configured checkpoint opened the family case with a plain new client.

The fix (Lead 3's re-cut, then options taken on 16 Dec):
* Her retainer is signed at the reset, on the local stand-in signing rail, the same way as Tomas Novak's. That wins her prospect ("Won – client", E_SIGNED), and the won-prospect poll makes her client.
* The family case now opens from that client's "Open a case?" offer (`features/checkpoint/120-family-case.ts`, through a new optional opener in `sample-case.ts`), the same way the thin case does (QA-1307). Clients therefore lists her once, with her case. The offer's representative is the retainer's (user-R), the same as the firm's default, so the case's facts and form copies are unchanged.
* A principal the front office does not win, or no client after the 60 s wait, opens as before (said in the load's log).
* The golden check (`demo-golden-check.ts`) now also requires the family case's client to be won and signed (`familyClient`).
* Option A (Lead 3, 18:2x IST): a new made-up Sample lead, Grace Mensah (lead 0009), keeps one prospect on "Retainer sent", her retainer sent and not signed. So the film's board still shows a "Retainer sent" card.
* Option (b) (Lead 4, 23:2x IST, after the merge queue's shard 1 failed on `check_c16_portal_browser.cjs`): the jobs worker polls for new jobs every 0.5 s (pg-boss's minimum) only where `PLATFORM_ENVIRONMENT` is explicitly `local` (`start.sh` and `tools/isolated.sh` set it: the demo, lane and suite copies). `test` (staging), `production` and anything else keep 2 s (`platform/jobs/platform-jobs.ts`, `jobsPollSeconds`; `check_golden_priya_won.ts` U6 pins it). Why: each seeded signature waits on two emails (the signing link, then the one-time code), and each waited up to 2 s per poll, so signing Priya pushed the first reset from 28.8 s to 33–35 s, over the 30 s Playwright default that c16 and other reset callers use. Option 1 (signing side by side) was built, measured (33.3–36.0 s) and dropped.
* `check_pl2_golden.ts` and `check_ir2c_demo_front_office.ts` now read the signed and sent leads from the file. Before, they assumed exactly one signed lead and that the first lead with a retainer is the one left on "Retainer sent".

Legal: Unconfirmed: no counsel. Every value is Sample.

## Plan
1. Reproduce: Priya signed alone fails `demo-golden.sh` with "listed twice: Priya Raman (CL-00001, CL-00003)" (done, asked the Lead).
2. Open the family case from her won client's offer; sign her retainer; QA-1307's U8 expects her won (done).
3. The golden check's `familyClient` and the new three-screen check `tests/check_golden_priya_won.ts` (done).
4. Option A: Grace Mensah on "Retainer sent"; `check_pl2_golden.ts` and `check_ir2c_demo_front_office.ts` read the file (done).
5. Proofs: both validated-folder states, the new check, the two older checks, QA-1307's copy part, the mutation, then the reviewer.

## Done when; stop after 3 tries
* `demo-golden.sh` passes in both validated-folder states: `tests/check_golden_validated_paper.ts` (step 1: no file, the CI state; step 3: the test-only validated copy kept, the Mac state), each exit 0.
* `tests/check_golden_priya_won.ts` exits 0: the case page, Clients and the Prospects board read the same won, signed client, and the server's golden check (`familyClient`) agrees.
* `tests/check_pl2_golden.ts`, `tests/check_ir2c_demo_front_office.ts` and `tests/check_qa1307_golden_clients.ts` (copy part) pass.
* Lead 4's option (b): the first `reset-to-six` of a fresh firm is under 30 s on this branch merged with origin/main, three fresh runs in a row, and `check_c16_portal_browser.cjs` passes.
* `Reviewer: Approve <full head sha>`; CI green.

Mutation: M1, Priya's retainer not signed (`"signed": true` removed from lead 0007, so her prospect stays on RETAINER_SENT), on a fresh copy at 1c3e61cbce. `check_golden_priya_won.ts`: 5 passed, 5 failed, exit 1 (U5; C1, where demo-golden.sh printed "FAIL  golden demo copy"; S2: her client has no won prospect; S3: her prospect is not on Won – client; S4: `familyClient.won` false). The file was restored after the run.

## Checks
* **Option (b), on this branch merged with origin/main (78e31a79dd and later, merge 541f546679), each a fresh isolated copy, first `POST /api/demo/reset-to-six` of the firm:**

  | Code | First reset |
  |---|---|
  | main's versions of the runtime files (2 s poll) | 28.8 s |
  | this PR before the fix (2 s poll) | 33.1 s, 34.6 s |
  | option 1, signing side by side (dropped) | 34.5 s, 34.1 s, 36.0 s, 33.3 s |
  | **this PR with option (b), three runs in a row** | **28.3 s, 27.7 s, 26.5 s** |

  * `check_c16_portal_browser.cjs`: 31/31, exit 0.
  * Re-run on the same merge: `check_golden_priya_won.ts` 11/11 (with U6), `check_ir2c_demo_front_office.ts` 25/25, `check_golden_validated_paper.ts` 8/8 (both validated-folder states), `check_pl2_golden.ts` 45/45, `check_pf14_jobs.ts` 95/95 (the jobs runner itself), `check_qa1307_golden_clients.ts` (copy part) 18/18, every one exit 0.
  * PR CI part 9 (head 9ad5e3f055) found a second read of `PLATFORM_ENVIRONMENT`: `check_pf24w_environment` J-15 W1 counts each setting read once, through the settings loader. Fixed in 88ccd24b7b: the poll asks `platformConfig().environment`, and an unset environment (a runner built alone in tests) keeps 2 s, as `files/choose.ts` does. Then `check_pf24w_environment` 28/28 and `check_pf14_jobs` 95/95. A temporary log line (not committed) showed a local copy gets 0.5 s. First reset 29.9 s, 29.5 s and 28.5 s, against main's own 30.5 s and 31.3 s measured in the same hour on the same machine (slower than in round 3).
  * PR CI part 2 (heads 9ad5e3f055 and 8c35ccf3d9) found a race in `check_r190_invited_signup.ts` IS7, outside this PR until Lead 4 allowed it (00:5x IST 17 Dec). The test set the sign-up link to expire 1 second after it was made, then confirmed with the code from the emailed message. It passed only because that email took more than 1 s to arrive (2 s poll). At 0.5 s the email and Confirm both land inside the second, so the link was still valid (200, not 404). Fixed in its own commit, 5286d5e38a: the link expires 1 millisecond after it is made, so it is certainly expired before Confirm whatever the poll. The assertion is unchanged and stricter. Then 18/18 on a fresh copy (17/18 before). The other tests' short expiries are set in the past already (`now() - interval '1 second'`), so they have no such race.
  * **Queue run #7467 (head a62b209d66) failed `check_aud1a_insert_only.ts` DW3 twice, at 76 s against 41–42 s in this PR's two earlier queue runs.** The won-prospect poll's `client.created` lines (Priya's and Tomas's clients, made again after the reset) landed in the window the test counts. With every pg-boss queue at 0.5 s (about 57 handlers on a pool of 3), the CI runner was loaded enough that the reset ran past a 10 s poll tick. Lead 4's option 1 (02:2x IST 17 Dec), in 5506d45c97: only the email send queue (`messages.send`) polls at 0.5 s, and only on local copies. Every other queue, and staging and production everywhere, keep 2 s. `PgBossJobs` gained a per-queue poll (`queuePollingIntervalSeconds`, `pollOf`); `PlatformJobs` passes `jobsQueuePolls(env)`. U6 pins it, including `FAST_SEND_QUEUE === SEND_QUEUE`. The DW3 window race (main has it too, with Tomas alone) gets its own row from Lead 4; this PR does not change what the audit test counts.
  * After 5506d45c97, merged with origin/main (32877813df), each on a fresh copy:
    * First reset: **28.4 s, 26.2 s, 25.9 s**.
    * `check_aud1a_insert_only.ts` 42/42 (51 s).
    * `check_c16_portal_browser.cjs` 31/31.
    * `check_golden_priya_won.ts` 11/11.
    * `check_r190_invited_signup.ts` 18/18.
    * `check_pf14_jobs.ts` 95/95.
    * `check_pf24w_environment.ts` 28/28.
  * Where the seconds were (temporary timing lines, not committed): about 5.7 s of each signature was the wait for the one-time code email, which the messages worker sends on its next pg-boss poll.
All on fresh isolated copies in this cloud copy, started and stopped in the same command (main merged at 5a6105b717).
* Reproduce (before the family-case change): Priya signed alone, `demo-golden.sh` exit 1, "clients: listed twice: Priya Raman (CL-00001, CL-00003)".
* Head 10b877c7f1 (after review round 1):
  * `tests/check_golden_priya_won.ts`: 10/10, exit 0.
  * `tests/check_golden_validated_paper.ts`, both validated-folder states (no file, the CI state; the test-only validated copy kept, the Mac state): 8/8, exit 0. Each state's `demo-golden.sh` exits 0 with "3 of 4".
  * `tests/check_bk12_sample_case.ts`: 34/34, exit 0. This includes "the Visitor visa's Sample case, asked the same way, is the story's family case" (review r1 I1).
* Head 1c3e61cbce (before round 1's fixes; those change only the opening path, re-proven above):
  * `tests/check_pl2_golden.ts`: 45/45, exit 0. Won – client for exactly the 2 signed leads (Priya Raman, Tomas Novak), each E_SIGNED, Signed, made a client; Retainer sent >= 1 (Grace Mensah).
  * `tests/check_ir2c_demo_front_office.ts`: 25/25, exit 0 (8 prospects over 6 stages; 9 leads).
  * `tests/check_qa1307_golden_clients.ts` with a copy: 18/18, exit 0 ("clients: each person once").
* `tests/check_demo_off.ts`: exit 1, a timeout of its own configured load (POST /api/demo/load aborted at the test's 180 s limit), not a refusal.
  * Timed alone, one copy at a time on this machine: main's versions of the four runtime files load in 166 s, this branch in 178 s.
  * The family-case step takes 58 s against 57 s, so the 60 s wait costs nothing (the won client is already made).
  * The extra ~11 s is the front office's seed, which no step timer covers (Priya's signing on the stand-in rail, Grace's lead and retainer), plus noise.
  * Main is already within 14 s of that limit here. CI's run decides; see the question below.
* `npm run typecheck`: no new type errors (15 known). eslint clean on the 7 changed .ts files. `graph.mjs --check` exit 0. `count-any.mjs` 413 = 413.
* `module-cards.py pr`: the "Card unchanged" line PASS; its other FAIL (`MODULE.cases.md`, 41 lines) is on main already.
* `run-suites.sh --changed` was not run whole: the shared sample file selects ALL. The touched files' suites ran above; the PR's GitHub check runs the rest.
* No screen changes, so no walk at 1440 px. The three screens' reads are the check's S1 to S3 (the routes the Prospects board, Clients and the case page read).

Duplicate check: searched BACKLOG*.md (row GOLDEN-PRIYA-WON only), qa/BUGS.md (QA-1362 only), open PRs and `main`'s code for Priya Raman / lead 0007 / demo-front-office.json; none. Lead 3 read origin/main 9ffecf842b at 16:47 IST: no open PR or row changes Prospect 0007's stage. Draft https://github.com/expat-ready/xpatready/pull/7371 changes `finished-story.ts` and `samples/finished-story.json`, which this PR does not touch.
Touches: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/jobs/platform-jobs.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/jobs/pgboss-jobs.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_r190_invited_signup.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/samples/demo-front-office.json, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/demo-golden-check.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_golden_priya_won.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/features/checkpoint/120-family-case.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/sample-case.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_qa1307_golden_clients.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_pl2_golden.ts, ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/check_ir2c_demo_front_office.ts
Touch overlap: `platform-jobs.ts` and `start.sh` in no open PR (REST, the open PRs' files, 16 Dec 23:5x IST). Before: `touch-overlap.py` with the line above, the 60 open PRs' files read through REST (TOUCH_PRS; GraphQL is refused in cloud sessions): exit 0, no overlap (16 Dec, about 18:3x IST).
Docs read: none (no new library API).
Card unchanged: `api/src/MODULE.demo.md` and `api/src/features/MODULE.md` keep every entry point, invariant and table. The Sample case still opens as the Sample firm, through the case officer's own steps (now from the won client's offer, the product's own route). No card fragment: the new check is named here (a fragment file is outside the Touches line).

## Review
* Round 1 (1c3e61cbce): Changes, 2 Important, 3 Nit.
  * I1 (Demo › Sample case for the Visitor visa answered 409 once the family case opened from the offer, which takes no idempotency key): fixed in 10b877c7f1. A second opening answers with the case opened from the won client's offer; `check_bk12_sample_case.ts` 34/34.
  * I2 (`tests/qa/check_qa_demo_seed_1080_1082.ts:43` expects exactly one Won – client): not edited. It is qa's file, outside the Touches line, and in no CI suite list. Note to qa below.
  * N1 (`tools/demo-golden.sh` does not print `familyClient`): outside the Touches line; noted below.
  * N2 (U8's fail-side names): fixed. N3 (no plain opening once her client exists): fixed.
* Round 2 (10b877c7f1c891915ff0fa2438f17769c8f1a5b6, the diff since 1c3e61cbce): **Approve**, 0 Important, 1 Nit. I1 is fixed at its cause; I2 is resolved with a reason (the note to qa below); N2 and N3 are fixed. N4 (new): the opener's comment in `120-family-case.ts:32-33` still says a refusal is "never thrown". It is left for a later push so as not to reopen review on a comment. No journey score: no screen changes.
* After round 2 only this body file changed (records only).
* Round 3 (option (b): `git diff 10b877c7f1 1f9933f143`, reviewed at head cbc1e7b8eeaccbf1bd4d8d70ada6eb0e1aaf9ed5, where the merge of main and the body leave both files unchanged): **Approve**, 0 Important, 1 Nit.
  * Staging and production cannot get 0.5 s: the stack sets `PLATFORM_ENVIRONMENT` to exactly `test` or `production` (`deploy/cdk/lib/service.ts:312`, `service-checks.ts:75`), and unset or `LOCAL` get 2 s. 0.5 s is pg-boss's own minimum. No test relies on a 2 s poll from PlatformJobs. U6 6/6.
  * N5 (left): at 0.5 s an idle local copy polls about 4 times as often (pg-boss runs one loop per queue, about 57 handlers registered, on its pool of 3). The queries are short and this is local only, so it is acceptable. If several lane copies on one Mac ever show it, poll fast only on the messages queue.

## Notes and questions for the tech lead
* **Question: `check_demo_off.ts` load time.** Its configured load is at 166 s on main against its 180 s limit on this machine; this branch adds about 11 s of front-office seeding. If CI's run of it times out, the fix is outside this PR's Touches (the test's `AbortSignal.timeout(180_000)`). My recommendation: raise it to 300 s in a small pipeline/test PR, rather than drop the new lead or Priya's signing.
* **Note to qa:** `tests/qa/check_qa_demo_seed_1080_1082.ts:43` (RETEST-MAJORS-F, S1) counts exactly one Won – client; the golden copy now has two (Tomas Novak, Priya Raman). It should read the file's signed leads, as `check_pl2_golden.ts` now does.
* **Nit for later (N4):** correct the opener's comment in `120-family-case.ts` (refusals are thrown once her client exists).
* **Nit for later (N5):** poll fast only on the messages queue if idle polling on shared Mac Postgres ever shows.
* **Nit for later (N1):** `tools/demo-golden.sh` could print a `family client:` line from `check.familyClient`, so a FAIL from it names its cause.
* The offer's representative equals the firm's default (user-R) by the Sample seed. Nothing asserts it; the validated-copy state (`check_golden_validated_paper.ts` step 3) would fail if they parted, as the copies' facts would change.
