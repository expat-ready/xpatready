# QA-814 review (round 1): a manual lead on a firm with no front office

0 Important, 3 Nit, 1 Pre-existing

Reviewed: branch `claude/runtime-qa814-seed`, head `6c02c9e591082622c18023f45039191a22b1e1d3` (the brief first named
`3ed7e2c…`. That commit is on neither the local nor the remote branch, and the coordinator corrected it to `6c02c9e`).
Diff: `git diff origin/main...6c02c9e` (base `ea7fa8297`). It has 4 files: `sales/arrival.ts` (+13),
`tools/isolated.sh` (+8/-2), `tests/check_qa814_manual_lead_seed.ts` (new) and `MODULE.rows/QA-814.md` (new).
Not a screen and no UI change: the screen-review dimensions that need a visible change do not apply, so the work was
reviewed as code plus behaviour, as the brief asks.

## What the change does, and root cause or symptom
* `arrive()` (`api/src/front-office/sales/arrival.ts:74-83`) now calls `setupFirst` before the receipt insert. When the
  firm has no `fo_sales_setup` row, `setupFirst` runs FO-1a's (the firm's first-time front-office setup)
  `seedFirmFrontOffice` inside the arrival's own transaction. The code is the same, line for line, as the booking port's
  `setup` (`arrival-port.ts:135-140`). It follows the documented pattern that a front office is set up lazily on first
  use (`assignment/rules.ts:60`, `people/fo-person-port.ts:60`, `import-targets/person.ts:145`).
* `isolated.sh:104-111` waits for the server, then runs the FO-1a seed command (`firm-seed.ts`, its CLI block) unless
  `PLATFORM_SAMPLE_SEED=off`. If the seed fails, the copy stops itself and the start exits 1.
* Root cause or symptom: this fixes the **root cause within this design**. No in-app subscriber consumes `firm.created`
  for the front office: `signup.ts:352` writes the event, and only the seed command catches up on it. Every first-use
  door therefore has to seed, and the manual door was the only one that did not. The fix goes in the one shared path:
  the web form (`public.ts:139`), manual (`leads.ts:166`) and booking (`arrival-port.ts:69`) doors all reach `arrive()`.

## Checks made
* **Correctness and doors.** Manual door: fixed. Booking door: `bookingArrived` already seeds, and the extra `has()` in
  `arrive` returns at once. Web form door: a public form exists only on a seeded firm, so its setup row is always there.
  The cost on a seeded firm is one indexed `findFirst` per arrival.
* **Transaction, locks and two first adds at once.** The seed runs in the arrival's transaction, so a failed arrival
  rolls back the seed too, and nothing is left half done. With two first adds at once, both see no row. The second
  `createMany(skipDuplicates)` waits on the unique key until the first commits, then its `FOR UPDATE` read sees
  `seeded_at`, and it seeds nothing. Lock order is setup row, then receipt, then the advisory match locks. That is the
  booking port's order, so I found no new deadlock pair. Once the firm is seeded, no lock is taken.
* **PF-12 firm walls (the database's per-firm row rules).** The API connects walled (`core.ts:39`, `walledPool`) on
  the isolated copy too. The seed's reads of `platform_firm` (own row) and the configurator tables ran inside the
  request's firm and passed (S2 below). This matches what the booking port already does in a request transaction.
* **DELETED and ABANDONED firms.** `seedFirmFrontOffice` seeds nothing for these, and `setupFirst` throws, so the
  arrival is refused and no row is written. A DELETED firm cannot sign in (`identity/service.ts:142`, 401). A public
  form exists only for a seeded firm. So this case is practically unreachable through the doors. See Nit 1 for the
  answer it gives.
* **isolated.sh.** By line 108, `$*` holds only the KEY=VALUE arguments, because `--ttl` was stripped and the rest were
  reset at line 21, so the argument match is right. The setting is an on/off enum (`settings.ts:68`), so the exact-match
  test is enough. The Sample firms are written before the server listens (`main.ts:243` runs before `listen` at `:265`),
  so the seed never races them. `${seeded[1,600]}` is valid zsh. The failure path stops the copy, and the caller's
  `trap` is never set because `start` returned 1, so nothing is leaked. `restart` re-runs the seed, which does no harm
  (it is idempotent).
* **Tests (own copies, never :4400).**
  * `zsh studio/tools/isolated.sh qa814r 4478 start PLATFORM_IDENTITY=local && … check_qa814_manual_lead_seed.ts 4478 xr_studio_qa814r`
    gave **7 passed, 0 failed**.
  * Mutation 1, with the `await setupFirst(tx, firmId)` call commented out, on copy `qa814m` :4479: S2 failed with
    `{"status":500,…"Server error"}`, S3 failed with 500, and the result was **3 passed, 4 failed**. The test proves the
    arrival fix.
  * Mutation 2, with `isolated.sh` put back to `origin/main`, on copy `qa814n` :4477: **S1 FAIL**, 6 passed. The test
    proves the isolated.sh fix.
  * Both files were restored with `git checkout --`, and `git status` was clean afterwards.

## Findings
1. **Nit**, `api/src/front-office/sales/arrival.ts:78`. Bug class: unmapped error. A firm that FO-1a will not seed gets
   a plain `Error`, which becomes a raw 500. That is the same kind of answer this item removes, and it copies
   `arrival-port.ts:139`. Fix: answer with the module's `conflict(…, "NO_FRONT_OFFICE")`, as `assignment/rules.ts:63`
   does. It is practically unreachable today (see DELETED and ABANDONED firms above), so it does not block.
2. **Nit**, `tests/check_qa814_manual_lead_seed.ts:75-78`. Bug class: test proves nothing (for the fix). S4 still
   passes with the fix removed (mutation 1), because the source check (`leads.ts:140`) runs before `arrive()`. Keep it
   as a regression guard, but label it so it does not read as proof of the fix.
3. **Nit**, `tools/isolated.sh:108`. Bug class: settings disagree. If `PLATFORM_SAMPLE_SEED=off` is exported and
   `PLATFORM_SAMPLE_SEED=on` is passed as an argument, the server seeds the Sample firms, because the argument wins at
   `:89`, but the FO-1a seed is skipped. Fix: decide from the last value given, the same way `env` does.
4. **Pre-existing**, `api/src/platform/firms/signup.ts:352` and `api/src/front-office/firm-seed.ts:162`. Bug class:
   event never delivered in-app. `firm.created` has no in-app front-office subscriber, so a firm made in the app has no
   stages, reasons or web form until a first-use door or the seed command runs. Any front-office read that assumes
   them, such as the pipeline or settings screens on a brand-new firm, may hit the same kind of gap. This was not
   caused by this diff.

## Journey test (reviewer role)
Not scored: **n/a out of 10**. journey-test is a browser walk of a screen, and this change has no UI. Under the
coordinator's brief, the screen dimensions do not apply. The user journey was walked at the API level instead:
1. The Owner of a new firm adds Client A by hand and gets 201.
2. A retry gives the same lead.
3. A bad Add gives 422 on the field.

The data was checked underneath: one setup row seeded with stages and reasons, one lead owned by the Owner, and the
receipt CREATED. No browser walk was done, so no journey-test report file was written. The founder or the Lead may ask
for a browser walk of "Add lead" on a new firm if they want a score.

## Questions (left-out work, REVIEW.md §1)
* No test runs two first adds at once on a bare firm. The reasoning above relies on `seedFirmFrontOffice`'s existing
  lock, and on the FO-1a (setup) tests of that lock.
* Pre-existing 4 needs a row if the Lead wants an in-app `firm.created` subscriber for the front office.

Verdict: Approve 6c02c9e591082622c18023f45039191a22b1e1d3
