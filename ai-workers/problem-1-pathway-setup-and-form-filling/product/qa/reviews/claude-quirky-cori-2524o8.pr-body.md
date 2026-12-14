Title: evidence: STRIPE-PROOF-TEST-MODE — a keyed Stripe test-mode proof walk for the Connect card rail, the plan change and test clocks; "NOT PROVEN ON STRIPE YET" kept per call until a run record proves it

No migration; no shared contract changed. No pipeline file changed: the walks-stripe job is proposed below for the tech lead (a lane may not edit it, P-314).

## Explainer
What changed: `tests/journeys/stripe-proof.ts` calls our own Stripe adapters once each on Stripe TEST mode and records Stripe's ids per step: the Connect card rail (`client-money/card/stripe-rail.ts`: make a test firm account, its onboarding link and read; two hosted payments, one expired; a card payment read and listed; a refund, idempotent; Stripe's own `payment_intent.succeeded` and `charge.refunded` events found and checked by our `verifyEvent`), the plan-change adapter (upgrade now, downgrade at renewal, release, cancel at period end read), and two test clocks (a no-card trial that pauses and resumes with a card; a renewal on a failing card that goes past due, is retried by Smart Retries and ends in the account's failed-payment state). A `stripe_proof` job for walks-stripe, to run it on main with the existing `stripe-test` key, is proposed in this body (Proposed pipeline change) for the tech lead to add. The single "NOT PROVEN ON STRIPE YET" sentence is now one line per file listing each unproven call; `tests/check_stripe_proof_lines.ts` lets a call leave that line only when a committed run record (`studio/evidence/stripe-proof/*.json`) shows its step PASS in test mode with Stripe ids.
Why: vendor audit item 5; founder, 14 Dec: "fix those real gaps … switch on those features, and test it."
What could break: nothing in the app (comments, one `export`). The new job makes and deletes test-mode objects in the shared test account after j_57 (US$0).

## What and why
BACKLOG row STRIPE-PROOF-TEST-MODE (vendor-audit section, on `claude/answers-vendor-rows-1214`). Money: Lead read.

**The key question, checked first:** the `stripe-test` environment key that walks-stripe uses (`PLATFORM_STRIPE_TEST_SECRET_KEY`, the platform's `sk_test_`) is enough: j_91 (subscriptions, prices, customers) and j_57 (Connect, on `J57_STRIPE_ACCOUNT`) both pass with it on main (runs 49141112834, 49140492438, 13 Dec; job conclusions read through the API). Test clocks, Connect account creation and refunds are calls with that same platform key. **No new key is needed.** But the environment's deployment branches are main only, so **no branch and no cloud lane can run the proof**: it runs only on main (a merge or a dispatch), or on the Mac lane that has a test key (R1.91-4 precedent).

## Plan
1. The keyed walk, steps K, C1–C5, P1, T1, T2 (header of `stripe-proof.ts`); no key → every step HELD, nothing called.
2. Per-call "NOT PROVEN ON STRIPE YET" lines in `stripe-rail.ts`, `stripe-plan-change.ts` (replaces its "Unconfirmed on a live test-mode account" sentence) and `billing/stripe.ts` (`useCardAndResume`, `subscription`).
3. The guard `check_stripe_proof_lines.ts` (pass and fail for each rule).
4. The `stripe_proof` job for walks-stripe.yml, proposed below (after j_57; the run record uploaded and printed in the summary); a lane may not edit the workflow (P-314), so the tech lead adds it.
5. After a keyed run: commit its record under `studio/evidence/stripe-proof/` and remove the proven calls from the lines (the guard checks that) — see Questions for which PR does this.

## Done when; stop after 3 tries on any one failing check
Done when (the row): the PR carries one test-mode run log per path with Stripe's object ids and our audit lines; `stripe-rail.ts` loses "NOT PROVEN ON STRIPE YET" only for proven calls; a keyed qa walk re-runs it; the breaker's report attached.
* Only proven calls lose the line: **L1** (shipped files), **L2** pass/fail (a record proves a call only when it is test mode, a clean run, on a commit in HEAD's history, its step PASS with that step's own Stripe ids (acct_, cs_, pi_, re_, evt_, sub_, clock_), and the adapter file unchanged since but for the marker line; a C4 record proves only C4's calls), **L3** (unknown names, a lost method declaration, a second marker or one moved after the imports) in `tsx studio/tests/check_stripe_proof_lines.ts`.
* No key, a live key, or no account → nothing is called, every step HELD: **L4**.
* One run log per path with Stripe ids: `stripe-proof.ts --record` on Stripe test mode (steps C1–C5, P1, T1, T2). **Not met in this PR yet:** the key is reachable only on main or the Mac (Questions).
* A keyed walk re-runs it: the proposed `stripe_proof` job in walks-stripe (on main, on a merge touching its paths or a dispatch). **Not met in this PR:** the tech lead adds the job.

Mutation: studio/api/src/client-money/card/stripe-rail.ts NOT PROVEN line "listSucceededIntents, refund, verifyEvent" -> "listSucceededIntents, verifyEvent" -> "L1 pass" fails (24 passed, 1 failed, exit 1)

## Review findings, each answered once
* Breaker round 1 on 64fe892963, Changes. M3 (the body said no pipeline file changed while the commit changed walks-stripe.yml): fixed in 93b5fe5e61 (the workflow is back to main's; the job is a proposal below). M1 (a forged record passed: any id shape, no commit, a stale commit): fixed, see L2 (8 fail cases incl. the breaker's forged record). M2 (a signal did not stop the walk): fixed, the walk stops at the next step, marks it FAIL "stopped by a signal", cleans up and exits 130; a second signal exits at once; a SIGKILL can still leave test objects (header). m1 (clean-up gaps): fixed, each object queued as it is made (the second account, both sessions, the C3 payment refunded with C4's key, the subscription) and a failed clean-up logged. m2: fixed, a call is a method declaration (L3 with the breaker's comment case). m3: fixed, one `//` marker line before the first import (L3: a second line, one moved into a string). m4 (prices pile up): kept, Stripe deletes no used price; products are archived (said in the header).

* Reviewer round 1 on 64fe892963, Changes. I-1 (verifyEvent would lose its line on a self-signed event): fixed, verifyEvent is in `KEPT_UNPROVEN` and must stay on the line whatever a record says (fail test L3 "verifyEvent removed even with a PASS record for C5"). I-2 (records never go stale, any id passes): fixed with breaker M1 above (a clean run on an ancestor commit, the file unchanged since but for the marker, each step's own id prefix; the commit and git history stand in for the suggested file hash). Nit 1 (signals): fixed with breaker M2. Nit 2 (the call list could shrink unseen): fixed, guard L0 pins the 16 calls. Nit 3 (ports/plan-change.ts not in the paths): fixed in the proposed job. Pre-existing (`always()` runs keyed jobs after a cancel): the proposed job uses `!cancelled()`; j_57's own line is for the tech lead. Its body points: C5's wording corrected (Deviations); the breaker's report is the breaker entries in this section.

* Round 2 on f2e4e1e007 (diff since 64fe892963): reviewer Approve (Nit 1: the dirty check covered only the adapters; Nit 2: C2's clean-up logged a false failure), breaker Changes. Fixed in the next push: the dirty check covers the adapters, `card/rail.ts`, `ports/plan-change.ts`, `ports/billing.ts`, `billing/webhook.ts` and the walk; the commit is always git's own and a `GITHUB_SHA` naming another commit makes no record (breaker m1); a record proves nothing if the walk file changed since its commit (fail test L2 "the walk changed since the record's commit"); C2 expires its first session only if still open (Nit 2); a signal also ends a clock wait or a poll at its next poll, and a second signal no longer exits before clean-up (breaker m2). Resolved with a reason: breaker M1 (a hand-written record on HEAD with well-shaped made-up ids still passes): no offline check can tell a real Stripe id from a made-up one; a record is a new file under `studio/evidence/stripe-proof/` in its PR's diff, and its ids are checkable in the Stripe test dashboard. Question for the tech lead below (a CODEOWNERS line). Breaker m3 (one PR can shrink both lists): resolved, both lists and the marker line show in that PR's diff; the same CODEOWNERS line covers it. Round 3 is a fresh reviewer's whole-head review (REVIEW.md §6).

* Fresh reviewer round 3 on 4b83dc6fc4 (whole head, REVIEW.md §6): Approve, 0 Important. Nits left for the record follow-up (no code push after the Approve): `proves()` to also compare the DIRTY_PATHS files at the record's commit; `fileURLToPath` for the walk's STUDIO path (a folder with spaces gives `commit: null`, failing closed); the proposed job's comment says `always()` where its condition is `!cancelled()`. Its first Nit (14 for 24 in Checks) is fixed here. After the Approve, this body moved from the repo-root `qa/reviews/` to `product/qa/reviews/`, where the opener reads it (OPENER-ROOT-BODY); no code changed.

* After the Approve on 91125e5 (the fresh reviewer's, posted on the PR at 06:59 UTC): the PR's `types` check failed on 3c843ddf6 (`node product/tools/typecheck.mjs`: "2 new type error(s)": TS2561 `payment_method_types` does not exist in `PaymentIntentCreateParams` / `SetupIntentCreateParams`, stripe-proof.ts lines 186 and 272; stripe@23.1.0 names it `allowed_payment_method_types`, CHANGELOG and esm/resources/PaymentIntents.d.ts). Fixed: both calls use `allowed_payment_method_types: ["card"]`; `typecheck.mjs` now "PASS no new type errors (15 known, 0 fixed)" (exit 0); the guard 25 passed, 0 failed. `walk j_57` on this PR fails only its keyless "part missing: test-mode proof, part 5: no test connected account on this copy" steps (12 PASS, 14 FAIL), as on the other open client-money PR (claude/runtime-disputes); this PR changes only comments in client-money.

## Checks
* `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_stripe_proof_lines.ts`: 25 passed, 0 failed (exit 0).
* The mutation above: 24 passed, 1 failed (exit 1); file restored.
* The proposed job, applied on a scratch copy: `bash product/tools/check-walks-stripe.sh` exit 0, and the file parses (yaml.safe_load).
* The keyed walk itself: not run (no key in a cloud lane); its no-key path is L4.

## Proposed pipeline change (for the tech lead; not in this PR)
The `stripe_proof` job and its path line for `.github/workflows/walks-stripe.yml`, as a diff against main at b98370b0e5:

```diff
diff --git a/.github/workflows/walks-stripe.yml b/.github/workflows/walks-stripe.yml
index b2e4ca32cb..626bb4a06d 100644
--- a/.github/workflows/walks-stripe.yml
+++ b/.github/workflows/walks-stripe.yml
@@ -21,6 +21,12 @@
 # j_91's verdict), so one keyed walk at a time on the shared test account. The marked blocks (account-check,
 # key-check, j57-on-main) are run with pass and fail cases by product/tools/check-walks-stripe.sh, which the job also
 # runs first (its own self-check).
+# STRIPE-PROOF-TEST-MODE (vendor audit item 5, founder 14 Dec): job stripe_proof calls our own Stripe adapters once each
+# on test mode (tests/journeys/stripe-proof.ts: the Connect card rail, the plan change, test clocks for a paused trial and a
+# failed renewal), with the same key and account checks, after j_57 (one keyed run at a time). It needs no app copy. Its
+# run record (Stripe ids per step, no key) is uploaded as stripe-proof-<sha> and printed in the summary; a call leaves its
+# "NOT PROVEN ON STRIPE YET" line only when that record is committed under studio/evidence/stripe-proof/ with its step PASS
+# (tests/check_stripe_proof_lines.ts).
 # Safety: read-only token, no input reaches the shell; US$0 (Stripe test mode charges nothing; live AI off).
 name: walks-stripe
 on:
@@ -44,6 +50,7 @@ on:
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/web/src/modules/client-money/**   # the pay page j_57 walks (Copilot on #5086)
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/api/src/platform/audit/**   # the decline's audit record (Copilot on #5086)
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/j_91.ts
+      - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/stripe-proof.ts   # STRIPE-PROOF-TEST-MODE
+      - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/ports/plan-change.ts   # the plan-change adapter's port (review round 1, Nit 3)
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/stripe-relay.ts
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/walk.mjs
       - ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/tests/journeys/record.ts
@@ -207,3 +214,48 @@ jobs:
         run: |
           f="$RUNNER_TEMP/walk/walk.json"; [ -f "$f" ] || { echo "no walk.json" >> "$GITHUB_STEP_SUMMARY"; exit 0; }
           node -e 'const v=require(process.argv[1]); console.log(`### j_57 on Stripe test mode at ${v.sha.slice(0,9)}: exit ${v.exit}, ${v.pass} PASS, ${v.fail} FAIL, ${v.held} HELD\n${v.failed.map((l)=>"* "+l).join("\n")}`)' "$f" >> "$GITHUB_STEP_SUMMARY"
+  stripe_proof:
+    needs: j_57   # one keyed run at a time on the shared test account; always(): it runs whatever j_57's verdict
+    if: ${{ !cancelled() && github.ref == 'refs/heads/main' }}   # review round 1: a cancelled run does not start it
+    runs-on: ubuntu-latest
+    timeout-minutes: 30
+    environment: stripe-test   # as j_91: PLATFORM_STRIPE_TEST_SECRET_KEY, deployment branches main only
+    env:
+      P: ai-workers/problem-1-pathway-setup-and-form-filling/product
+      S: ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio
+    steps:
+      - uses: actions/checkout@11d5960a326750d5838078e36cf38b85af677262 # v4.4.0
+        with: { persist-credentials: false }
+      - uses: actions/setup-node@49933ea5288caeca8642d1e84afbd3f7d6820020 # v4.4.0
+        with:
+          node-version-file: .nvmrc
+      - name: set up like a cloud session (cloud-setup.sh, as walks.yml)
+        run: bash "$P/tools/cloud-setup.sh"
+      # The key and the account reach this step only (as j_91 and j_57); each is checked whole before any call.
+      - name: prove the adapters on Stripe test mode (sk_test_ only, never printed)
+        env:
+          PLATFORM_STRIPE_SECRET_KEY: ${{ secrets.PLATFORM_STRIPE_TEST_SECRET_KEY }}
+          J57_STRIPE_ACCOUNT: ${{ vars.J57_STRIPE_ACCOUNT }}
+        run: |
+          if ! [[ "$PLATFORM_STRIPE_SECRET_KEY" =~ ^sk_test_[A-Za-z0-9]{8,255}$ ]]; then
+            echo "::error title=stripe_proof::no Stripe test-mode secret key in the environment stripe-test (sk_test_ then 8 to 255 letters or digits), or this run is not on main; nothing was called"; exit 1
+          fi
+          if ! [[ "$J57_STRIPE_ACCOUNT" =~ ^acct_[A-Za-z0-9]{1,64}$ ]]; then
+            echo "::error title=stripe_proof::the repository variable J57_STRIPE_ACCOUNT is not a connected account id (acct_…); nothing was called"; exit 1
+          fi
+          mkdir -p "$RUNNER_TEMP/proof"
+          cd "$S/.." && STRIPE_PROOF_KEYED=1 GITHUB_SHA="$GITHUB_SHA" ./studio/node_modules/.bin/tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/stripe-proof.ts --record "$RUNNER_TEMP/proof/stripe-proof-$GITHUB_SHA.json"
+      - name: upload the run record, whatever the verdict
+        if: always()
+        uses: actions/upload-artifact@ea165f8d65b6e75b540449e92b4886f43607fa02 # v4.6.2
+        with:
+          name: stripe-proof-${{ github.sha }}
+          path: ${{ runner.temp }}/proof
+          if-no-files-found: ignore
+          overwrite: true
+          retention-days: 90
+      - name: summary (each step, its verdict and Stripe's ids)
+        if: always()
+        run: |
+          f="$RUNNER_TEMP/proof/stripe-proof-$GITHUB_SHA.json"; [ -f "$f" ] || { echo "no run record" >> "$GITHUB_STEP_SUMMARY"; exit 0; }
+          node -e 'const r=require(process.argv[1]); console.log(`### Stripe test-mode proof at ${String(r.commit).slice(0,9)}\n`+r.steps.map((s)=>`* ${s.step} ${s.verdict} ${JSON.stringify(s.ids)} ${s.lines.join(" / ")}`).join("\n"))' "$f" >> "$GITHUB_STEP_SUMMARY"
```

## Deviations and interpretations (said, not silent)
* "Pay an invoice by card" is proven at the rail: C3 confirms a PaymentIntent on the firm's account with Stripe's test card (a fixture), then our `readPaymentIntent` and `listSucceededIntents` read it; the hosted page paid by a person and the booking from the webhook are j_57 W4–W5 (keyed on main, passing). "See each webhook arrive and record": C5 proves Stripe made the events and that our envelope reading picks out the event, account and intent, but it signs them with its own secret, so it does not prove Stripe's Connect signing: `verifyEvent` keeps its NOT PROVEN line (`KEPT_UNPROVEN`, guard L3) until a delivery signed by Stripe with the endpoint's own secret is verified. The record is j_57 W5's. Recording a refund event waits on CONNECT-DISPUTES-REFUNDS (the hook ignores `refund.*` today).
* "Cancel" through the adapter: the adapter has no cancel call (the portal does it, j_91 W12); P1 checks only that `current` reads a cancel at the period's end.
* "Our audit lines": the walk calls adapters, not the app, so it writes no audit lines; the app-level lines are j_57's and j_91's.
* Stripe facts are read from the pinned package's own types (docs.stripe.com is not reachable from this lane). The two test payment methods (`pm_card_visa`, `pm_card_chargeCustomerFail`) and the Smart Retries behaviour: Unconfirmed from Stripe's page; a wrong id or retries switched off fails its step in words.
* Branch: this session's assigned branch `claude/quirky-cori-2524o8` (the harness allows pushing only there), not `claude/evidence-<word>`.

## Questions
* Question for the tech lead: the row's Done when needs the keyed run's ids in this PR, but the key reaches only main (environment `stripe-test`, deployment branches main only). Recommendation: **(a)** merge this PR as the proof tool, the tech lead adds the proposed `stripe_proof` job (the founder merges that pipeline change), it runs on that merge, and a follow-up PR from the Mac or the Lead commits its record under `studio/evidence/stripe-proof/` and removes the proven calls from the lines (the guard checks it); or **(b)** the Mac lane runs `stripe-proof.ts --record` with its test key on this branch and pushes the record here before merge. (a) needs no key handling outside GitHub; (b) closes the row in one PR.
* Question for the tech lead (breaker round 2 M1, m3): a forged record cannot be told apart offline. Recommendation: a CODEOWNERS line making `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/evidence/stripe-proof/**` and `studio/tests/journeys/stripe-proof.ts` the Lead's to review, and the follow-up record PR naming its walks-stripe run link (a lane may not edit CODEOWNERS).
* Question for the tech lead: should the job also run nightly? Recommendation: no; on merges touching its paths and by dispatch, as j_91.

Duplicate check: searched BACKLOG*.md (R1.91-4 and J91-PORTAL walk the portal; FO-7c built the rail), open PRs on 14 Dec (none on Stripe proof, test clocks or plan-change), main's code at b98370b0e5 (no test clock use anywhere; one "NOT PROVEN ON STRIPE YET" line) and qa/BUGS.md; none.
Docs read: stripe@23.1.0 testHelpers.testClocks create/advance/retrieve/del and TestClock.Status, Subscriptions trial_settings and Status, Accounts del, webhooks.generateTestHeaderString (the package's own types: esm/resources/TestHelpers/TestClocks.d.ts, Subscriptions.d.ts, Accounts.d.ts, Webhooks.d.ts; Context7 not available here, docs.stripe.com not reachable from this cloud lane).
Cost: US$0 (Stripe test mode; no model call; live AI off). Context share: about 40% of this session.
On the demo: nothing to see; the app is unchanged. Production hold stands: nothing deployed.
Card unchanged: the row's items are in `api/src/client-money/MODULE.rows/STRIPE-PROOF-TEST-MODE.md` and `api/src/platform/MODULE.rows/STRIPE-PROOF-TEST-MODE.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovcBcRFa48xev7W7C2
