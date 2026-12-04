# Review: #3636, R1.91 part 1, the keyed j_91 walk (walks-stripe.yml, j_91.ts)

Reviewer: independent (P-303), round 1, on the local commit e02df5147874c3766e2455d8bc7579b6b7fbf5ab (not pushed yet).
Diff: `git diff origin/main...e02df51478`, 3 files. Risky PR: a CI workflow plus a secret (REVIEW.md §5).

**2 Important, 3 Nit, 0 Pre-existing**

## What I ran (this copy, no Stripe network, no real key read or printed)
* `python3 product/tools/write-token.py`: "19 workflows, 0 findings". W6 passes, and the guard is untouched.
* actionlint (`-shellcheck=`) on `.github/workflows/walks-stripe.yml`: exit 0.
* j_91 with no key: one `HELD  R1.91 W1–W5 …` line, exit 0, nothing called.
* j_91 with `J91_KEYED=1` and no key: `FAIL R1.91 W1 … "no key: …"`, exit 1.
* j_91 with `J91_KEYED=1` and a made-up `rk_test_…` value: W1 FAIL "not a Stripe test-mode secret key (sk_test_…)", exit 1. This is the PR's second mutation line, and it holds.

## What holds (checked, no finding)
* **The key reaches the copy's server.** The key step writes to `GITHUB_ENV`, so the variable is in the walk step's environment. `walk.mjs:39`'s `spawnSync` passes on `process.env` (it sets no `env`). Then `isolated.sh:90` runs `env DATABASE_URL=… "$@" nohup tsx main.ts`, and that inherits the environment too. `settings.ts:49-50,215` then reads `PLATFORM_STRIPE_SECRET_KEY` and `PLATFORM_STRIPE_WEBHOOK_SECRET`.
* **A dispatch from any ref but main.** The job-level `if: github.ref == 'refs/heads/main'` skips the job. A branch that edits this file to drop the `if` still cannot read the key, because the environment allows deployments from main only. That depends on the founder's settings step (see the first Question).
* **Printing the key.** The secret is masked in the log, and the webhook secret gets `::add-mask::`. Masking does not cover the uploaded artifact, so I checked what goes into it:
  * walk.log (the setup script prints only "key from <name>", `stripe-setup.ts:178`, and its failures print only the class and code);
  * `requests.jsonl` (record.ts:75 logs the method, the address and the status, never headers);
  * the relay's lines (event ids only);
  * the copy's api.log.

  None of these holds the key. j_91's W1 detail comes only from the fixed strings of `keyProblem`.
* **Action SHAs match walks.yml.** checkout 11d5960 v4.4.0, setup-node 49933ea v4.4.0, upload-artifact ea165f8 v4.6.2. This file also adds `persist-credentials: false` and uses no cache.
* **The shared test account.** The `only` filter (`j_91.ts:89`) keeps the relay to this run's own customer. The prices are found again by lookup key and made with idempotency keys, so two set-ups at once make nothing twice. Clean-up runs in `finally`: the relay stops, the subscription is cancelled and the customer deleted. If the walk is killed at walk.mjs's 40-minute TERM, the leftover trial cancels itself (`trial_settings.end_behavior.missing_payment_method: cancel`, no card). The copy's `--ttl 30` is longer than W3–W5 need (2 × 180 s + 90 s).
* **HELD is honest.** Without a key, j_91 prints one HELD line and exits 0. walk.json and walk-report count it as `0 PASS, 0 FAIL, 1 HELD`, never as a PASS. Part 1 has no `Completes:` line.
* **Judgement rules (REVIEW.md §9).** 80 (no new key or account except the founder's own step) holds. 12 (every file belongs to the row) holds.

## Findings

1. **Important. W2 passes even when the key never reached the copy.** Bug class: test proves less than it claims.
   * Where: `j_91.ts:11-12` (header) and `j_91.ts:56-59`.
   * What happens: W2 says it shows that "PLATFORM_STRIPE_SECRET_KEY and the per-run PLATFORM_STRIPE_WEBHOOK_SECRET reached it". On a `local` copy with no key, `runtime-ports.ts:39-45` gives `notReady = null` and the fake stand-in. The fake's `readEvent` (`studio/ports/billing.ts`, fakeBilling) throws `BillingSignatureError` on an unsigned body. So the route answers 400 SIGNATURE, which is exactly W2's pass.
   * What W2 really tells apart: only "key set, webhook secret missing" (503). A missing key passes W2, and the walk fails later at W4 with a less clear cause. The PR's mutation list checks only the webhook-secret case.
   * Fix: in W2, also send a body signed with the per-run `hookSecret` (for example `generateTestHeaderString({ payload: "{}", secret: hookSecret })`). Expect anything but 400 SIGNATURE and 503: the real Stripe port accepts the signature and refuses the body (NOT_AN_EVENT), while the fake refuses the signature. Add the mutation line "PLATFORM_STRIPE_SECRET_KEY not written to GITHUB_ENV → W2 fails".
   * Or, as a resolution: reword W2 to claim only the webhook secret, and say that W4 is the step that proves the key reached the copy.

2. **Important. The secret is in the environment of every later step, including installs of third-party code.** Bug class: secret scope wider than needed.
   * Where: `walks-stripe.yml:45-57`.
   * What happens: the key step runs before `cloud-setup.sh` and the Playwright install. Because it writes to `GITHUB_ENV`, the Stripe key is in the environment of:
     * `npm ci` and every dependency's install scripts (`deps-fresh.sh`, cloud-setup.sh:32 and :38);
     * apt, Homebrew and pip;
     * the npm PostgreSQL fallback;
     * `playwright install`.

     None of these needs the key, and any of them could read and send it without printing anything.
   * Fix: move the key step to directly after the Playwright step, just before `walk j_91 …`. Its refusal still happens before any Stripe call, and the founder's constraints are unchanged (no secret is added to any other workflow, and W6 is untouched).

3. **Nit. W1's step text names the wrong workflow and the wrong kind of secret.** Bug class: stale wording.
   * Where: `j_91.ts:49`.
   * What it says: "walks.yml gives the repository secret PLATFORM_STRIPE_TEST_SECRET_KEY to j_91 only".
   * What is true: walks-stripe.yml gives the environment secret of `stripe-test`. This line is the FAIL text a reader sees first when the key is missing.
   * Fix: "walks-stripe.yml gives the stripe-test environment's PLATFORM_STRIPE_TEST_SECRET_KEY".

4. **Nit. The concurrency comment is not what GitHub does.** Bug class: comment contradicts behaviour.
   * Where: `walks-stripe.yml:28`, which says "a newer one waits, none is cancelled".
   * What GitHub does: with `cancel-in-progress: false`, a group keeps one running run and one pending run. A third run cancels the one still pending.
   * Fix: "a newer one waits; of several waiting, only the newest runs".

5. **Nit. The push `paths` list misses code the walk depends on.** Bug class: incomplete trigger.
   * Where: `walks-stripe.yml:21-25`.
   * What is missing: `stripe-setup.ts` imports `studio/ports/billing.ts` (PORTAL_FEATURES). The route also depends on `platform/config/settings.ts`, `platform/firms/runtime-ports.ts` and the Prisma schema (`platform_plan`, `webhook_receipt`). A merge that changes only these does not re-walk j_91.
   * Fix: add those paths. Anyone can still start a run by hand.

## Questions (left-out work, P-582)
* **Order of the founder's settings step.** The merge itself is the first keyed run: the paths list includes walks-stripe.yml and j_91.ts.
  * If `stripe-test` does not exist at merge time, GitHub creates it with no protection rules, and the key step fails.
  * The walk step has no `continue-on-error` on push, unlike walks.yml's walk step (ENF-733 review M1). So any failed run, this one or a later Stripe outage, makes main's head red in the cockpit ("main CI red", `cockpit-data.py:2989`).
  * The hand-over says "before the first keyed run". It should say "before merging". The Lead should also say whether a red main on a j_91 failure is wanted.
* **Push guard.** This commit cannot be pushed until Lead 12's allow-list entry for `j_91.ts`'s read of `PLATFORM_STRIPE_WEBHOOK_SECRET` merges. Once it is pushed, the head SHA must still be e02df51478 for this verdict to apply.

## Journey score
Not scored. There is no screen or visible journey in this PR: j_91's W1–W5 are an API wiring proof, and walking it keyed needs Stripe, which this copy cannot reach. The keyed proof is the first run on main, as the founder decided on 4 Dec.

Reviewer: Changes e02df5147874c3766e2455d8bc7579b6b7fbf5ab

---

# Round 2 (diff only, P-277): e02df5147874c3766e2455d8bc7579b6b7fbf5ab..aa3cdaf302e9d030d176353f78c174caaa94fe98

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff). Round-1 Nits 3–5 stay as written (not blocking).

Read: only `git diff e02df51478 aa3cdaf302` (walks-stripe.yml, j_91.ts, the records pr-comments-3636.md and this file).

* **I1 (W2 passes when the key never reached the copy): fixed, root cause.** j_91.ts:59–68 now sends a probe event
  signed with this run's webhook secret and expects `200 {received: true}`.
  * Only Stripe's own adapter gives that answer: `StripeBilling.readEvent` checks the signature with
    `constructEvent` against PLATFORM_STRIPE_WEBHOOK_SECRET.
  * The local fake (no key on the copy) refuses the probe: its `readEvent` wants its own `fake-whsec` hash, so the route
    answers 400 SIGNATURE.
  * A key on the copy with no webhook secret gets 503.

  The probe still gets through the route's checks:
  * Its id is `evt_j91_<base36>_probe`, which matches both the route's schema and BillingEvent's id regex
    (`^evt_[A-Za-z0-9_]…`).
  * `eventFacts` accepts the empty `data.object`, with all ids null.
* **The probe leaves nothing harmful (your extra check).** I read webhook.ts `door` and `handle` at aa3cdaf:
  * `xr.walk.probe` matches no `customer.subscription.`, `invoice.` or `checkout.session.` pattern, so `reads` is
    false.
  * No firm lookup runs, no `touchPlatform` or `touchFirms` line is written, and nothing is refreshed.
  * The only write is one `webhook_receipt` row, marked handled with the outcome
    `xr.walk.probe: no firm matched`. Being handled, the sweep never re-reads it from Stripe.
  * The row is in the copy's own database, which `isolated.sh stop` drops.
  * No Stripe call is made: signature checking is local, and the probe has a fresh id for each run.
* **I2 (secret in every later step's environment): fixed, root cause.** walks-stripe.yml:45–49 now runs cloud-setup.sh
  and `playwright install` before the key step, so npm's install scripts, apt, Homebrew, pip and the browser install
  never see the key. Only the walk, the log copy, the upload and the summary come after it. Nothing else in the step
  changed: the refusal in words, the masking and `GITHUB_ENV`.
* **Checks at aa3cdaf:**
  * `write-token.py`: 19 workflows, 0 findings. W6 is untouched.
  * actionlint (`-shellcheck=`) on walks-stripe.yml: exit 0.
  * j_91 with no key: HELD, exit 0.
  * j_91 with `J91_KEYED=1` and no key: W1 FAIL, exit 1.
  * Not run here: the keyed W2 (no Stripe network, no real key). The builder's run of both W2 lines and the fake-copy
    mutation is taken as reported. The probe reaches no Stripe API, so it needs no network.
* **Questions from round 1:**
  * Making the environment before the merge is now in the PR body.
  * Whether main goes red on a j_91 failure is with the tech lead. I agree a real j_91 failure should show red.
  * The push guard question still stands: this verdict applies only if the pushed head is aa3cdaf302e9d030d176353f78c174caaa94fe98.

Reviewer: Approve aa3cdaf302e9d030d176353f78c174caaa94fe98
