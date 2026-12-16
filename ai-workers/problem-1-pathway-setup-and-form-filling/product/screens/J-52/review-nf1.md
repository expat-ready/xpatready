# Review NF-1: journeys j_52 (R1.52, connected mailbox; no SMS) and j_97 (R1.97, tamper-evident audit chain)

Fresh reviewer, 10 Dec 2026. Branch `claude/kind-hamilton-ogmowa` at `997eb4722f691ab0f0f5e79d68c4402911ecaa03`, against
origin/main 6076ff2fb: two new files, `prototype/studio/tests/journeys/j_52.ts` and `j_97.ts`. Not risky (REVIEW.md §5): no
money, permissions, schema, CI or merge rule touched.

**2 Important, 3 Nit, 2 Pre-existing**

## What I ran
From `prototype/`, `node studio/tests/journeys/walk.mjs <j> <out>` (the nightly's way: isolated copy from the header's isolated.sh line):
* j_52 run 1: 14/14 PASS; run 2 with `JOURNEY_STRICT=1` (as nightly.yml sets it): 14/14 PASS.
* j_97 run 1: **9/10, FAIL** at W4: `TimeoutError: locator.waitFor ... [data-trust-verify-result="mismatch"]`. Run 2: 12/12 PASS.
  So j_97 is flaky: 1 red in 2. Trace of run 1 (page G): `POST /api/platform/trust/verify-chain` 200
  `{"result":"mismatch","linesRead":2,"fromSeq":2}` at 15:32:03.8, while the page's first `GET /api/platform/trust/live`
  (sent 15:32:03.4, before the press) answered after it with `"verify":{"last":null,"retryAfter":0}`: the stale read replaced
  the press's answer (I1, P1).

## Important
1. **j_97 W4 presses Verify now before the page's first live read lands, so the walk is red about half the time**
   (`j_97.ts:108-111`; bug class: race, flaky judge). `trust-page.tsx:55` lets any live read whose `dataUpdatedAt` is later
   than the press win, even one sent before the press, and that read says `last: null`, so the answer never shows. W2 and W3
   avoid it only because the axe pass and the screenshots before them take time. The nightly fails on any FAIL step, so this
   swaps "no journey" for a red walk about half the nights. Fix (in the journey; this fixes the symptom, P1 is the root
   cause): before each press, wait for the page to settle the way a person would, e.g. `await g.locator("[data-trust-walled]").waitFor()`
   (the Live check line, drawn from the same live read) right after `g.goto(...)`. Or have `verifyNow` press once more when
   the result attribute stays empty. Then walk it at least twice.
2. **j_52 W5 "a send naming SMS is refused 422" proves nothing about SMS** (`j_52.ts:119-120`, header line 13; bug class: test
   proves nothing). `ReplyBody` is `z.strictObject({text, removeCc, idempotencyKey})` (`api/src/platform/messages/channels/mailbox/reply.ts:52`),
   so any extra key is 422, `channel: "EMAIL"` included. The step would still pass with an SMS sender built on a separate path.
   The clause says "no SMS anywhere", but no screen the walk opens is checked for SMS. Fix: drop the 422 half, or reword it to
   say what it shows ("the reply takes no channel"). Add the person-level judge: no `\bSMS\b` in the `main` text of the pages
   the walk opens (Connections, the lead's page with the reply form open). Keep the `MsgChannel` enum read as the proof underneath.

## Nit
1. `j_52.ts:121-122`: the WhatsApp judge visits a URL that is not a route. The screenshot `W5-no-whatsapp.png` shows the
   Content shell's catch-all "No such page", so any made-up path passes. `.innerText().catch(() => "")` also turns a missing
   `main` (a 30 s timeout) into a pass (bug class: swallowed timeout). Fix: judge what a person can reach (no menu link or
   button named WhatsApp on the pages walked), and drop the `catch`.
2. `j_52.ts:95-98`: the step and header say "one outbox row", but the judge reads only the latest EMAIL row. Add
   `count(*) = 1` (bug class: header overclaims).
3. `j_52.ts:107`: a fixed `waitForTimeout(600)` before the thread is read. If the thread is slow the walk goes red when
   nothing is wrong (never green when something is). Fix: `await p.locator("[data-email-section]").getByText(\`Thank you, received ${run}\`).waitFor()`.

## Pre-existing (not caused by this PR; for a later row)
1. **Verify now loses its answer when a live read is in flight** (`web/src/modules/platform/trust/trust-page.tsx:55`,
   `readAt={q.dataUpdatedAt}` at :112; bug class: stale response overwrites newer state). A person who presses within about a
   second of the page opening gets "Mismatch" from the server but sees "Re-check your firm's own chain from its first line."
   The button is enabled again (`retryAfter: 0` from the stale read). This weakens clause 2 ("a changed or removed line is
   detected") on the very screen that shows it. Fix: compare the time the read was *sent* against the press, or `refresh()`
   in the mutation's `onSuccess`.
2. `tests/qa/check_qa_r152_walk.ts:179-180` (qa's walk) carries the same 422 proxy as Important 2; it is fixed the same way.

## Judged sound (no finding)
* **Clauses walked:** j_52 W1-W4 walk clause 1 (connect, filed by rule, reply from the thread as the firm mailbox, stored
  outbound and shown). j_97 W2-W4 walk clauses 1-2 on the screen, and DW1 reads the hash links underneath.
* **NR stand-ins:**
  * j_52 DW1: only the From is swapped, and it fails. Meaningful.
  * j_97 DW1: the same chain with seq 2 left out fails. Meaningful.
  * W3 changes the `summary` and is caught, which also covers the gap DW1 leaves by using `aud_event_canonical` itself.
* **Waits:** each wait that can time out ends as a FAIL: j_52 W3 `.then(()=>true,()=>false)` feeds the judge; the W4
  60 s poll feeds the judge; j_97 `verifyNow` throws into the catch. The only swallowed wait is Nit 1.
* **Shared runner:**
  * Ports and the demo: own ports, and :4400 is refused (`j_52.ts:28`, `j_97.ts:31`). Walks run one after another on their
    own machine (nightly.yml `walks` job), apart from the suites, so sharing 4797 with `check_pf28_a3_fo_fields.ts` does not clash.
  * Leftover state: `isolated.sh stop` drops the database. `session_replication_role` is set per psql process
    (`tests/runtime/api.ts:23`), so it does not carry over. Screenshots are git-ignored (`.gitignore:71`).
* **Header:** j_97's clause 3 NOTE is honest. Its setup (SQL-made firms and lines, API sign-in) is set-up only; the clause steps are on the screen.

## Journey score (reviewer, the one score for this check): 7.5 / 10, below the pass line of 8
Walked as the firm Owner (both walks run twice, step screenshots read).
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | j_52 2/2; j_97 1/2, the W4 answer was lost (P1) |
| Next step obvious | 1 | Connect your email › Gmail › Allow; Reply; Verify now |
| Plain words | 1 | "Write something to send.", "No break found in 4 lines read" |
| Feedback and state | ½ | Reply sent and the wait are shown; Verify now's answer can vanish (P1) |
| Correct data | 1 | outbox row, `mail.sent`, filed OUTBOUND row, hash links read underneath |
| Error recovery | ½ | the empty reply is refused in words; Needs attention says contact support; reload and back not walked |
| Accessibility and screen sizes | ½ | axe clean at 1440 only; no 400 or 1024 px check, no keyboard-only path |
| Speed | ½ | not timed against STANDARDS §9; Verify's one-minute wait is by design |
| Visual quality | 1 | thread and Trust page clean (`W4-reply-on-record.png`, W3 shot) |
| Trust and sources | 1 | address masked, no line content shown, Sample marked |
To reach 8 or more: fix P1 (task and feedback), and add a 1024 px and keyboard pass to one walk (accessibility).
Not tested: a real screen reader, an intended user walking it alone (D17/D20 stay with the founder), the live S3 lock (clause 3).

## Questions (left-out work, P-582)
* R1.97 clause 3 (daily export in S3 Object Lock, ca-central-1) is a NOTE, not a judge; the nightly marks j_97 PASS without it.
* j_52 walks only the firm mailbox. The staff member's own (personal) mailbox send is proved only by `check_r152_send_from_staff.ts`.
* Pre-existing 1 needs its own row.

Reviewer: Changes 997eb4722f691ab0f0f5e79d68c4402911ecaa03

## Round 2 (diff only, P-277): `git diff 997eb4722f..ff5bcb0e7a -- studio/tests/journeys/`
Branch head 93707e4d69b8ac0fed0ed1e500f6d8b7b3ec9183; the commits after ff5bcb0e7 add records only (the PR body, this file).

**0 Important open, 0 new Nit, 0 new Pre-existing**

* **Important 1, fixed** (`j_97.ts:65-81`). This fixes the symptom; the root cause stays Pre-existing 1.
  * `verifyNow` waits for the live box (`[data-trust-walled]`, all three selectors exist in `trust-page.tsx`) and
    `networkidle` before pressing. Neither wait has a catch, so a timeout is a FAIL.
  * If the answer is still hidden after 15 s, it presses once more, prints a NOTE and then waits for the wanted answer, with no catch.
  * Can it pass with the clause broken? No. A wrong server answer (e.g. no-break on a broken chain) still never shows the
    wanted value, so the final `waitFor` throws.
  * Live polling runs only while a check is running (`refetchInterval`), so `networkidle` settles.
* **Important 2, fixed** (`j_52.ts:121-127`, header lines 13-14). The 422 line is gone.
  * The enum is now judged exactly (`EMAIL,WHATSAPP`).
  * The whole `body` text of the four walked screens (Connections, the lead's page, the reply form, the thread; captured
    at :72, :84, :91, :112) must not name SMS, "text message" or WhatsApp. The judge also requires all four pages to be
    present and non-empty.
  * Its NR line adds "Send as SMS" to the reply form's text and must fail. Meaningful.
* **Nit 1, fixed:** the URL-guess WhatsApp check and its swallowing `catch` are removed (now covered by the screen judge).
  **Nit 2, fixed:** the outbox rows to the lead are counted (`= 1`, :99-102). **Nit 3, fixed:** the fixed 600 ms wait is
  replaced by waiting for the reply text (:111).
* **My walks on this head** (from `prototype/`, `walk.mjs`):
  * j_97: 12/12, then 12/12 with `JOURNEY_STRICT=1`. Neither run needed the second press (no NOTE printed).
  * j_52 with `JOURNEY_STRICT=1`: 15/15.
* **Journey score:** unchanged at 7.5/10. The fixes are in the walks; the lower criteria sit on the product (Pre-existing 1)
  and on screen-size and keyboard coverage. A journey-score failure is not an open Important on this PR.

Reviewer: Approve 93707e4d69b8ac0fed0ed1e500f6d8b7b3ec9183
