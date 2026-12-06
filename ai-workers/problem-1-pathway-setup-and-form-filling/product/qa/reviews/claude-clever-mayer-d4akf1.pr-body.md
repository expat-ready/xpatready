Title: runtime: R1.54 FO-6jb — j_54 walks BoldSign's sandbox with the key, the stand-in without; walks-boldsign.yml (dispatch, main only)

**Pipeline file: `.github/workflows/walks-boldsign.yml` is new. The founder merges this PR** (a workflow that names a secret). The runtime lane's stop check (P-314) flags lanes editing `.github/` and `product/tools/`; Lead 33's brief asked for these two files, so they stay, named here as that exception. No migration, no route, no shared contract change; no app code changes.

**What and why.** FO-6jb (Lead 33, 6 Dec, from QA-879 and Lead 33's ruling 2 in qa's R1.54 report): j_54 could sign only on the copy's stand-in page, so with BoldSign bound W2-W7 failed by construction, and W1 failed on every copy without the key. Now j_54 picks its rail from its environment and names it on every line:
* **stand-in** (no `PLATFORM_BOLDSIGN_API_KEY`: every lane, walks.yml): W1 checks the request is carried by the stand-in (provider FAKE); no vendor call.
* **BoldSign sandbox** (the key and `PLATFORM_BOLDSIGN_WEBHOOK_SECRET`, as the new workflow sets them): the copy binds BoldSign (choose.ts); W1 checks provider BOLDSIGN with a real BoldSign document id; each signer signs on BoldSign's own sandbox page; `tests/journeys/boldsign-relay.ts` carries BoldSign's own events to the copy's webhook on Lead 32's three conditions (the files come from BoldSign's real API through the app's adapter; only the events BoldSign reports are carried, read from `/v1/document/properties`; the live webhook is a staging item); the clean-up withdraws any envelope of the walk still in progress. A key without the webhook secret stops the walk in words (exit 2).

**Plan (as built).**
* `tests/journeys/j_54.ts`: the rail (key → BoldSign, else stand-in), every step label prefixed `[rail: …]`, a start line and an end line naming the rail; W1 per rail; `finish()` per rail (BoldSign: the link must be `https://*.boldsign.com`, `signBoldSignPage` clicks the vendor's disclosure, signature box, typed signature, Finish and confirm, then the relay until the copy records it); the browser blocks BoldSign's hosts only on the stand-in rail; W7's PDF now has a real Letter page (BoldSign places the box on page 1; QA-879: "its sample PDF has no page"); W6 split: the card says Signed (now waited for: it read "Loading the retainer…" when read at once) is a step; the card's signed-copy button (FO-5s) is HELD with P-916's reason when missing (qa report: R1.54-later, "not scored"); the clean-up revokes open envelopes at the end and on SIGTERM/SIGINT (j_91's handler; 60 s bound, then exit 143/130). BoldSign is read only after a Finish or Yes click, then at most once every 10 s. `--ttl 45` (the BoldSign rail is slower).
* `tests/journeys/boldsign-relay.ts` (new) and `tests/check_boldsign_relay.ts` (new, 24 checks, recorded vendor). Every relay call has a 30 s time limit (the adapter's CALL_MS) and fails in words. The relay counts its envelope reads and stops in words past a budget of 20 (the sandbox allows about 50 calls an hour; the app makes about 22 a walk); the clean-up is exempt.
* `.github/workflows/walks-boldsign.yml` (new): `workflow_dispatch` only, job `j_54`, `if: github.ref == 'refs/heads/main'`, `environment: boldsign-test`, `permissions: contents: read`, no cache, checkout without credentials; the self-check first; the key in the walk step's own `env:` only, its shape checked before any call (PF-24's loader regex), never `GITHUB_ENV`; a per-run `whsec_` webhook secret made, masked and exported in that step; `walk.mjs j_54`; log, upload (`walk-j_54-boldsign-<sha>`, 30 days) and summary `if: always()`.
* `product/tools/check-walks-boldsign.sh` (new): the secret-workflow checklist as tests (28): key-check block run with 2 passes and 6 fails; dispatch only; main only; environment; read-only token; no cache; no persisted credentials; self-check first; the key named once, in the walk step only; no `GITHUB_ENV` outside comments; no later step names the key; webhook secret made/masked/exported; paths exist; clean-up steps `always()`; j_54 revokes in its `finally` and on SIGTERM/SIGINT.

**Done when** (Lead 33's brief; the test for each):
* j_54 passes on the stand-in twice on fresh copies → `isolated.sh runtime_j54b 4461 start --ttl 45 PLATFORM_IDENTITY=local && … j_54.ts`: **21/21, exit 0, twice at 27909beb, twice at 60763f29, twice at 01b0d036, twice at 294b80ac (the reviewer once more)** (1 HELD: W6's card button, P-916). On main it was 19/21 (W1 and W6 red).
* the workflow's shape passes the secret-workflow checklist (no GITHUB_ENV, paths, clean-up) → `bash product/tools/check-walks-boldsign.sh`: **28 passed, 0 failed, exit 0**; `check-workflow-security.sh`: 24/24; `write-token.py`: 21 workflows, 0 findings.
* the relay carries only what BoldSign reports, once, in the format the adapter accepts → `tests/check_boldsign_relay.ts`: **24/24, exit 0**, within its vendor-call budget.
* gate staged; pushed. After the merge: the founder adds the `boldsign-test` environment (deployment branches: main only) with the secret `PLATFORM_BOLDSIGN_API_KEY` (the sandbox key), and the desk dispatches `walks-boldsign.yml` on main.
* Stop after 3 tries on any one step.

Mutation: the workflow writes the key to GITHUB_ENV -> check-walks-boldsign.sh fails ("GITHUB_ENV is never written or named")
Mutation: a push trigger added -> check-walks-boldsign.sh fails ("the trigger is workflow_dispatch only")
Mutation: the job's main-only if removed -> check-walks-boldsign.sh fails ("the job runs on main only")
Mutation: environment stripe-test instead of boldsign-test -> check-walks-boldsign.sh fails
Mutation: the server-log step without if: always() -> check-walks-boldsign.sh fails (clean-up line)
Mutation: the key check loosened to 1 character -> check-walks-boldsign.sh fails ("fails: 15 characters")
Mutation: the key also in the job's env -> check-walks-boldsign.sh fails (named once; walk step only)
Mutation: walk.mjs j_91 instead of j_54 -> check-walks-boldsign.sh fails
Mutation: the relay's once-only check dropped -> tests/check_boldsign_relay.ts fails (9/11)
Mutation: Signed sent for every signer, not only those BoldSign reports Completed -> tests/check_boldsign_relay.ts fails (9/11)
Mutation: the clean-up revokes an ended envelope -> tests/check_boldsign_relay.ts fails (10/11)
Mutation: the signature without the "<t>." prefix -> tests/check_boldsign_relay.ts fails (9/11: the adapter refuses it)
Mutation: the relay's budget check removed -> tests/check_boldsign_relay.ts fails (11/14: the 4th read is made)
Mutation: j_54's SIGTERM/SIGINT handler removed -> check-walks-boldsign.sh fails ("and on SIGTERM and SIGINT")
Mutation: the relay's time limit removed -> tests/check_boldsign_relay.ts never ends on the vendor that never answers (the check holds the process open)
Mutation: j_54's ok wrapper without hideLinks -> tests/check_boldsign_relay.ts fails (the source check for the single wrapper)
Mutation: hideLinks returns its input -> tests/check_boldsign_relay.ts fails (raw link kept; the Playwright timeout message not hidden)
Mutation: the unescape step removed -> tests/check_boldsign_relay.ts fails (the escaped link is not hidden)
Mutation: j_54's main catch removed -> tests/check_boldsign_relay.ts fails (the source check for the catch)
Mutation: j_54 W1 asks for BOLDSIGN on the stand-in (main's line) -> j_54 fails (19/21 on main, W1 red)

**Checks and results** (this copy, scratch databases, live AI off, US$0, no vendor call): see the lines above; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413; `run-suites.sh --changed origin/main..HEAD`: 36 chosen, 33 PASS, 1 quarantined, 3 FAIL none from this change (a qa script on main; a database race, alone 120/120; the case page's 1 s speed budget at 1032 ms, no app code here): details in the comments file. Typecheck: no new errors.

**Review round 1 (27909beb).** Reviewer (Opus): Changes, 2 Important, 2 Nits, 1 Pre-existing (`screens/FO-6jb/review.md`); journey score 8/10. Answered in 60763f29:
* I1 (vendor polling had no cap: the sandbox allows about 50 calls an hour): fixed. BoldSign is read only after a Finish or Yes click, then at most once every 10 s, and the relay stops in words past 20 reads. 3 new tests.
* I2 (no clean-up on a signal): fixed with j_91's handler. The self-check requires it.
* N1 (one line had no rail tag): fixed. N2 (comment on the blocked hosts): fixed.
* P1 (W2 and W7 open the door by API, not by its page): Pre-existing, not changed.

**Review round 2 (60763f29).** Reviewer (Opus): **Approve**, 0 Important, 2 Nits (N3 the read timer reset by each Finish click, still bounded; N4 wording), answered without a code change in the comments file; journey score 9/10.

**Copilot's review (ede9557c), answered in 01b0d036:** (1) the relay's calls had no time limit: each now has 30 s and fails in words (2 new checks); (2) a failed click on BoldSign's page advanced the walk: `tryClick` returns the click's own result. Stand-in 21/21 twice again.

**Fresh reviewer, whole head (01b0d036, REVIEW.md §6):** **Approve**, 0 Important, 3 Nits (wording on a cancelled run; the signal clean-up's 60 s plus the recording's save can pass walk.mjs's 120 s; "one run waits" should say dispatch at most once an hour), answered without a code change in the comments file; journey score 8/10 (`screens/FO-6jb/review-fresh.md`).

**Lead 36's link fix, done here (150526ae, 294b80ac).** A signing link is a bearer link, and the log is public. Every step's detail now goes through `hideLinks`, which keeps the origin and drops the path and query. W3 and BoldSign's page load print only the host. **Fresh reviewer, re-review 1 (150526ae): Block.** I1: a thrown error could print the raw link through record.ts's crash line. N1: escaped links were not found. Both are fixed in 294b80ac: j_54's main try catches into a hidden FAIL line, and escaped links are read first. A probe threw a goto error that held a signing link: it printed only the host, exit 1, 0 lines holding a signing link. **Re-review 2 (150526ae..294b80ac): Approve**, 0 Important, 1 Nit (N2: text with an escaped backslash; it cannot happen with the copy's own JSON; it goes in the follow-up). This is the fresh reviewer's third round, asked for by Lead 36 (`screens/FO-6jb/review-fresh.md`).

**Not proven here (said plainly).** The BoldSign rail was not run: a cloud lane holds no sandbox key. `signBoldSignPage`'s clicks were written with no live BoldSign page to read (by role and words, with fallbacks); the first dispatch proves them, or its failing line names the last click seen and the recording shows the page. Vendor calls on that rail: about 22 through the app (qa's count) plus at most 20 relay reads, so dispatch only, never on merge. The signal clean-up was not exercised (it acts only on the BoldSign rail).

**On the demo:** nothing changes on :4400 (tests and a workflow only).

**Cost:** US$0 (BoldSign's sandbox prices nothing; GitHub's runners are free for this public repository; live AI off).

**Questions for the tech lead.**
1. The FO-6jb row is not in main's BACKLOG.md (searched BACKLOG*.md and history); built from your brief and QA-879. Recommendation: add the row with this PR's Done when when you next update the records.
2. W6's card button (FO-5s) is now HELD with P-916's reason instead of FAIL, so j_54 can pass. Recommendation: keep it HELD until FO-5s is built; it turns PASS by itself then.
3. If the first dispatch stops inside BoldSign's page, may the runtime lane fix the clicks from the recording in one small follow-up PR (no app code)? Recommendation: yes.

Duplicate check: searched BACKLOG.md, BACKLOG-requirements*.md, history/BACKLOG-done-*.md, qa/BUGS.md (QA-879 is the source), open PRs ("FO-6jb", "boldsign", "j_54": #5288 and #5038 are qa records, no build), origin/main's code (no BoldSign rail in any journey, no walks-boldsign workflow); none.

Docs read: none (no new library API: Playwright locators and routes as already used in j_54; BoldSign's properties, revoke and webhook signature format as adapters/boldsign.ts already uses them).

Source: QA-879, qa report 2026-12-06-capability-r154-boldsign.md (Lead 32's relay conditions; Lead 33's rulings), P-916, P-561, P-920 (walks-stripe's pattern). Decisions: none new.

Not completing R1.54: this PR is the journey and its workflow; R1.54's status is qa's after the first dispatch.

Context share: about 35% of this session.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPvMDbd55ynPpPHNYs
