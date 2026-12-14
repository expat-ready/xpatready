# Review round 1: QA1082-WON-PROSPECT (branch claude/determined-franklin-w2i4gh)

Head reviewed: cb13f92e1fc52efefe22ee731dd2e5a1be703a6d (base origin/main f573c2568c). Runtime-lane row, not a screen:
this file stands where a screen's `screens/NN/review.md` would. Rules: root `REVIEW.md` (LR-130, LR-135).
Not a risky PR (REVIEW.md §5: no money, permission, schema, migration or CI change).

**1 Important, 3 Nit, 1 Pre-existing**

## What I ran (on my own isolated copies, never :4400, 4431 or 4432)
* `check_ir2c_demo_front_office.ts 4433 xr_studio_rev_qa1082`: **26 passed, 0 failed** (2 m 32 s).
* `check_pl2_golden.ts 4434 xr_studio_rev_qa1082b` on a fresh copy: **23 passed, 0 failed**; golden line "values in 5
  stages … 3 of 4 filings submitted … residue names left: none · PASS". This is the only suite that runs the seed's
  own draft → send → sign path from an empty firm, and it holds.
* A probe (person's draft, below) and a headless walk at 1440, 1024 and 400 px (journey-test report beside this file).
* Both copies stopped after (database removed).

## Findings

### 1. Important: the reset sends a retainer a person drafted, and signs one a person sent (person's change overwritten)
`prototype/studio/api/src/demo-front-office.ts:143` and `:158` (send), `:207` (sign); bug class: acts on a record
it did not write. MODULE.demo.md's IR-2c invariant: "each step resumes on its own record and is never redone past a
person's change". `sendRetainer` takes the prospect's **newest** retainer, whoever wrote it: when it is a DRAFT it
sends it. Reproduced on my copy after the IR-2c run: the Owner withdrew Priya Raman's seeded retainer (200) and
drafted a new one by hand with their own fee "Deposit (person's draft)" (201), not sent; one reset later that draft
was **SENT** (retainers: WITHDRAWN, SENT; a new email to priya.raman@example.com in the outbox). On Tomas Novak's
lead the same draft would then be signed by the reset as the client. The step-2 test asserts the same cause as
wanted (`tests/check_ir2c_demo_front_office.ts:15` and `:112`: "once the person sends a new one, the next reset
signs it"): the reset plays the client and signs a retainer a person sent and is waiting on. A withdrawal is
respected (`ENDED_RETAINER`), but a person's next draft or send is not.
**Fix:** act only on the seed's own retainer: resume a DRAFT or sign a live one only when it is the prospect's
only retainer and was drafted from `file.retainerTemplate` (or mark the seed's own by a fixed id if `Retainers.draft`
can take one); anything else (a second retainer, a person's draft or send) is left as it is with a `why`. Tests:
replace the step-2 "person sends, reset signs" pass with a fail step "a person's draft (and a person's sent retainer)
is never sent or signed by the reset", with a failing run on this head first; the won path's pass stays proved by
PL-2 from an empty firm (above), or IR-2c lets the seed draft its own after the person's withdrawn one is gone.
If the tech lead wants a person-sent retainer signed by the reset, one `Lead:` line in the PR resolves that half;
sending a person's unsent draft stays a breach either way.

### 2. Nit: the PR body's GJ4 and scene-5 lines carry no result
`product/qa/reviews/claude-determined-franklin-w2i4gh.pr-body.md:33` says "result below" and nothing follows; the
row's Done when (BACKLOG.md:2032) also names `run-gj.mjs GJ4` exits 0 and `check_demo_rehearsal_20261212.ts` scene 5.
Class: evidence missing. A GJ4 run on this working tree (head cb13f92e1f, port 4904, not mine) shows j_53 21/21 and
j_54 22/22 passed, so the risk is low. Fix: paste the run's total line and the scene-5 line.

### 3. Nit: stale count in a comment
`prototype/studio/tests/check_pl2_golden.ts:92`: "(6 with the retainer-sent prospect)"; the file now gives 7 (and the
assertion passes on 7). Class: stale comment. Fix: "7: the five, the retainer-sent one and the won one".

### 4. Nit: the log says the front office was "not written" when only a retainer step stopped
`prototype/studio/api/src/demo-front-office.ts:253` prints "demo front office not written (IR-2c): the retainer was
not signed: …" although every lead was written; `why` also keeps only the last reason (a refused send on lead 7 is
overwritten by lead 8's). Class: misleading log. Fix: "demo front office written, with a step left: …", and append
reasons rather than overwrite.

### 5. Pre-existing: each reset remakes the won prospect's client, so its timeline grows by one system line per reset
`prototype/studio/api/src/demo.ts:680` (the reset deletes case clients, CS-K1) with
`api/src/case-clients/prospect-won.ts` (FO-8's catch-up makes the client again). Class: reset not idempotent.
Not caused here, but this PR adds the demo's first lasting won prospect, so the scene-5 page shows it: after 5 resets
Tomas Novak's timeline read five "Prospect updated · The system" lines (audit: five `client.created` by
`system:prospect.won`). The IR-2c idempotence snapshot leaves `client.created` out for that reason (said in the
PR, `check_ir2c_demo_front_office.ts:138`); acceptable as a stated exclusion, not a weakened check of this PR's code.
Row for later: the reset keeps a won prospect's client, or the catch-up writes no new line for a client it remakes.

## Questions the PR raised (my judgement)
* **Inbox over loopback (`loopbackInbox`, demo-front-office.ts:48):** acceptable, not a route-around. The route is the
  demo inbox's own open, demo-only read (404 elsewhere) that J-54 and a person use; its bypass use stays bound to it,
  each read writes its per-firm `platform.bypass` line (13 lines for one signature on my copy), the bypass list is
  unchanged, and the stand-in page already reaches the webhook door the same way (`fake-page.ts` `deliver`, plan
  challenge B1). The token is matched by its sha256 to this request's client signer, so another firm's or an older
  email is never used. A firm-scoped read of the firm's own outbox would be cleaner; not required.
* **Stand-in controller in-process:** it exists only on `local` on the fake (`assertStandInPageAllowed`), and its
  webhook calls go through the real door, so order, consent and evidence rules apply; the win is the webhook's own
  `onSigningCompleted` (audit: `prospect.won` by `system:signing-webhook`). Fine.
* **Writes through the services, firm scope:** every write is a product service as the Owner inside `withFirm`
  (ConflictChecks.record, Retainers.uploadTemplate/draft/send, SigningDoor, firmSigningLink); no bypass use. Fine.
* **Failure handling:** an HTTP refusal or a missing step is said in `why` and the reset goes on; other faults go up
  to `seedDemoFrontOfficeSafely`. The two 20 s inbox waits run only on a local fake copy. Fine.
* **Sample data:** made-up people at example.com and 555 numbers, made-up fees, "Legal: Unconfirmed: no counsel" in
  the file's `about`; no immigration value added. Fine.
* **Left out (P-582):** staging (L-PIPE11) keeps the live sign; the board needs a sideways scroll to reach the two
  new columns at 1440 px (existing layout). Both named in the PR.

## Journey score (reviewer, the one score for this check): 8.5 / 10, pass
Report: `claude-determined-franklin-w2i4gh.journey-test-reviewer-2026-12-13.md` beside this file.

**Verdict: Block** (REVIEW.md §4 word: Changes, an open Important with a clear fix) until finding 1 is fixed (or its sign half resolved by a Lead line and the draft half fixed).
To fix: 1 (Important). Optional: 2, 3, 4.

Reviewer: Changes cb13f92e1fc52efefe22ee731dd2e5a1be703a6d

---

# Review round 2: diff only (REVIEW.md §6, P-277)

Head reviewed: d36dbd5bf0230408a1dc72730a2c7cfa2b1fab7c. Read only `git diff cb13f92e1f..d36dbd5bf0` (demo-front-office.ts,
check_ir2c_demo_front_office.ts, check_pl2_golden.ts, the PR body and the round 1 records) and the PR body's "Review
findings, each answered once". Nothing outside that diff is raised.

**0 Important (new), 0 Nit, 0 Pre-existing; round 1 Important 1 still open (only part fixed)**

## What I ran (my own isolated copies, never :4400, 4431 or 4432; each stopped after)
* `check_ir2c_demo_front_office.ts 4435 xr_studio_rev2_qa1082`: **24 passed, 0 failed** (exit 0).
* `check_pl2_golden.ts 4436 xr_studio_rev2_qa1082b` on a fresh copy: **25 passed, 0 failed** (exit 0); the three new
  step-2 checks pass (one won prospect, E_SIGNED, its one retainer SIGNED; the request SIGNED on FAKE, client then
  representative, each after consent, sealed copy and audit file stored; the won prospect became a client). The Done
  when (Retainer sent >= 1, Won – client >= 1, one "Signed") stays proved, now from an empty firm.
* A repro on a fresh copy (4436, `xr_studio_rev2_qa1082r`, script outside the repository), steps a person takes:
  upload "Standard retainer" and switch it off; reset (Priya Raman and Tomas Novak stay on Engaged, no retainer, as the
  PR says); switch it on; record a NO_CONFLICT check on each; draft Priya's retainer by hand with the person's own fee
  "Person's own fee" 999.00 (not sent); draft and send Tomas's the same way; one reset.
  Before: Priya `DRAFT / ENGAGED`, Tomas `SENT / ENGAGED`. After: Priya **`SENT / RETAINER_SENT`**, Tomas
  **`SIGNED / RETAINER_SIGNED / E_SIGNED`**. The reset sent the person's draft and signed the person's sent retainer
  (with both consents in the client's and the representative's names), and won the prospect.

## Round 1 findings, checked against the code
1. **Important 1: still open; the fix treats the symptom, not the root cause.** `ownRetainer`
   (`prototype/studio/api/src/demo-front-office.ts:134-141`, the test at `:138`) takes "the prospect's only retainer,
   drafted from a template named as the file's" as the seed's own. That is not a mark of who wrote it: a person who
   drafts the prospect's first retainer from "Standard retainer" (the firm's only retainer template in the demo, and one
   a person may upload themselves, as the IR-2c setup does) passes both tests, so `sendRetainer` (`:155`) sends their
   draft and `signRetainer` (`:223`) signs their sent retainer. The seed acts as the Owner actor (`ownerContext`, `:73`),
   so `createdBy` does not tell them apart either. Reproduced above. Round 1's case (a second retainer after a
   withdrawal) is fixed and its fail test holds; the round 1 fix text suggested this same test, so the gap is partly
   that text's, but the invariant it serves ("never redone past a person's change", MODULE.demo.md IR-2c) is not yet met.
   Bug class: acts on a record it did not write. **Fix:** make "own" depend on something only the seed writes: e.g. the
   retainer's version-1 fee rows equal `r.fees` (label, amount, when) as well as the template, or a fixed seed mark
   the draft can carry; anything else is "theirs" with a `why`. **Test:** a fail step in IR-2c with the repro above (a
   person's only retainer, drafted from "Standard retainer" with the person's own fee, on the template-off path the
   suite already walks): after the reset it stays DRAFT / SENT, not signed, prospect not moved or won; failing on this head
   first. The existing "withdrawn" fail step (`check_ir2c_demo_front_office.ts:96-98`) keeps passing under that fix
   (the person's withdrawn retainer then reads "theirs", same outcome).
2. **Nit 2: fixed** (GJ4 total line in the PR body; scene 5's rehearsal said not run with a reason, recommended at gate A).
3. **Nit 3: fixed** (`check_pl2_golden.ts:92` reads 7).
4. **Nit 4: fixed** (`say` at `demo-front-office.ts:143` keeps every reason; `:270` says "written in part" when leads were written).
5. **Pre-existing 5:** not changed here, as expected; the PR carries it as a Question for the tech lead with a follow-up row. Fine.

## Nothing newly broken in the diff
* Resume across resets: the seed's own SENT/VIEWED/CLIENT_SIGNED retainer is found again and the signer resumes; SIGNED
  returns early (`:224`); the second-reset idempotence check covers retainers, requests, signatures and evidence (passes).
* Withdrawn path: the seed's own retainer withdrawn reads ENDED and stops; a second retainer reads "theirs" and stops
  (no move, since `sent` is false). Both IR-2c fail steps pass.
* `findMany(... take: 2)` with no order is safe: only the count and the single row are used.
* PL-2's new checks would fail on main (0 won) and test the seed's own path end to end.

## Journey score
No screen or flow change in this diff; round 1's reviewer journey score stands: **8.5 / 10, pass**
(`claude-determined-franklin-w2i4gh.journey-test-reviewer-2026-12-13.md`). Not rerun: REVIEW.md §6 limits round 2 to the diff.

**Verdict: Block** (REVIEW.md §6: an Important still open after round 2 is a Block; the tech lead decides: a fix
commit then needs `Lead allows round 3:` or a fresh reviewer).
To fix: 1 (Important, the person's sole retainer from the same template).

Reviewer: Block d36dbd5bf0230408a1dc72730a2c7cfa2b1fab7c

---

# Review round 3: diff only (REVIEW.md §6; the tech lead's "Lead allows round 3: diff-only review of d36dbd5bf0..9dfdb89678")

Head reviewed: 9dfdb896786124aac03141126c65398398da7e7c. Read only `git diff d36dbd5bf0..9dfdb89678` (demo-front-office.ts
`ownRetainer` and its two callers, check_ir2c_demo_front_office.ts, the PR body and the new pr-comments file). Nothing
outside that diff is raised.

**0 Important, 0 Nit, 0 Pre-existing; round 2's open Important 1 is closed**

## What I ran (my own isolated copy, port 4437, never :4400; stopped after, database removed)
* `check_ir2c_demo_front_office.ts 4437 xr_studio_rev3_qa1082`: **25 passed, 0 failed** (exit 0), including the new
  "QA1082 fail (step 2, review round 2): a person's only retainer, from the file's template with their own fees, is never
  signed by the reset …" (the Tomas half of my round 2 repro, now as a test).
* A probe on the same copy after the suite (script outside the repository): the Owner withdrew the seed's own sent
  retainer of Priya Raman (200), then one reset (201). After: one retainer, `WITHDRAWN`, no new retainer, stage unchanged.
  So the ENDED_RETAINER return is still reached for the seed's own retainer, and it holds.
* Not rerun: PL-2 golden (the builder's 25/0; the diff does not touch the seed's own draft, only how a retainer is
  recognised as the seed's, and IR-2c's step-1 pass shows the seed's own retainer still reads as its own and is sent).

## Round 2 Important 1, checked against the diff
**Closed (root cause, not symptom).** `ownRetainer` (`prototype/studio/api/src/demo-front-office.ts:136-149`) now counts a
retainer as the seed's only when it is the prospect's only one, from the file's template, still at version 1, and its
version-1 fee rows equal the file's `r.fees` one for one (`:145`). A person's retainer with their own fees, a new
version, another template or a second retainer reads "theirs": `sendRetainer` returns false before any send (`:164`), so
the stage move and `signRetainerOrSay` do not run (`:120-121`); `signRetainer` checks again (`:231`). Each "theirs" reason
goes in `why` (`:139`).
* **Argument indices:** `sendRetainer(db, ctx, svc, file, prospectId, r, out)`: `out` is `a[6]`, unchanged and right
  (`:191`). `signRetainer` gains `r` before `out`, so `out` is now `a[7]` (`:267-268`), right; the one caller passes
  `l.retainer` in that place (`:121`). A wrong index would not typecheck (`a[6]` is now `RetainerIn`).
* **Fee comparison:** count first (`v.fees.length === r.fees.length`), then by position in ascending order against the
  file's order; label and `when` compared as strings; `amountMinor` is a BigInt (or null) read back, compared by
  `Number(f.amountMinor) === r.fees[i].amountMinor` after a null guard: exact for these sizes (far below 2^53). A missing
  version row gives `same = false` ("theirs"), the safe side. `dueOn` is not compared; the file sets none.
* **The stated limit (a person's draft with exactly the file's fees counts as the seed's):** acceptable for a demo seed.
  The product's own draft (`front-office/retainers/service.ts:454`) starts a person's retainer with one row "Deposit on
  signing" and **no amount**, which fails the null guard; to match, a person must type both of the file's rows with the
  same labels, amounts and timing in order. Said in the PR body; no schema mark for a seed is the right trade.
* **The ENDED_RETAINER rule no longer reached by IR-2c:** true, and not a weakened check: round 2's "withdrawn" step was
  in fact a person's retainer (drafted by hand with the file's fees), so it now correctly reads "theirs" and its
  assertion (Engaged, not won, one Withdrawn) is unchanged. The rule itself still holds for the seed's own retainer
  (probe above). The PR body's wording ("withdrawn between Send and the move") is narrower than where it is reached (any
  reset after a person withdraws the seed's own retainer), but its effect is as described: past the first move,
  `moves === 1` and `signRetainer`'s live-status check already stop the rest. No finding.

## Nothing newly broken in the diff
* The test's fail step would fail on d36dbd5 (the builder's run on that seed code: 5 failed, first this step, the person's
  retainer SIGNED and the prospect won; it matches my round 2 repro). The mutation (fee check off) is caught, 20/5.
* The later round 1 fail step now drafts the second retainer with the file's fees (`check_ir2c_demo_front_office.ts:117`),
  which still reads "theirs" by count (two retainers): it keeps testing the second-retainer rule, not the fee rule.
* Idempotence: the second-reset snapshot passes; `why` grows by one "left as it is" reason per such prospect per reset,
  which is true and is not compared.

## Journey score
No screen or flow change in this diff; round 1's reviewer journey score stands: **8.5 / 10, pass**
(`claude-determined-franklin-w2i4gh.journey-test-reviewer-2026-12-13.md`).

**Verdict: Approve** (no open Important; not a risky PR, REVIEW.md §5) for 9dfdb896786124aac03141126c65398398da7e7c.

Reviewer: Approve 9dfdb896786124aac03141126c65398398da7e7c
