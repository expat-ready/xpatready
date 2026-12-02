# FO-6j review: sign and pay by single-use link (R1.61 "Sign and pay by single-use link"), PR #4556

Reviewer (independent, P-303 "a reviewer who did not build it"), round 1, head `c9cfad7870e36208e66767548b5ef016ba87769e`, base `origin/main 1bf66ab66`, 1 Dec 2026.
Paths are under `prototype/studio/`. Risky PR (money, REVIEW.md §5): each Important must be fixed or resolved with a one-line reason before Approve.

**3 Important, 3 Nit, 2 Pre-existing.** Journey score **8/10** (passes the bar; report `journey-test-reviewer-2026-12-01.md`). Verdict: **Changes**, see the end.

## What I ran
* `check_fo6j_sign_then_pay.ts`: **19/0** (as the builder said).
* A scratch probe built on that check, deleted after the run: (a) the client signed, then the firm's signer declined (request DECLINED, retainer WITHDRAWN); (b) the client signed, then the request was replaced (CANCELLED/UPDATED). Results under I1.
* j_61 on an isolated copy (`rev_fo6j`, :4471): **17/20**, as the builder said. W1-W4 and W8 pass. W5, the W6 page line and the W7 page line fail.
  * **The builder's claim is true.** No code on main writes `money_payment.method = 'CARD'` or `stripe_payment_intent_id` (grep of `api/src`). j_61 also aborts `fake-rail.example` (`j_61.ts:96`). So W5 cannot pass, and the W6/W7 page lines (which need W5's `paid`) cannot either.
* A browser walk of the Pay step, with the door's answers stubbed, on :4471: TO_PAY, offline details, used on click, lost connection, a pay-door 404, and USED. Each at 400/1024/1440 px, keyboard-only, with axe-core.
* `graph.mjs --check`: exit 0.

## What held
* **Firm isolation.** `open` runs under `withFirm` with the firm taken from the token. Another firm's secret under this firm's id, and a malformed token, give the one 404 (R5). `signedLink` also checks that the pay token is firm-first (`pay.ts`).
* **The door never touches `money_*`.** Only the `PayStep` type is in `door.ts`; CardPay is wired in the feature file. All reads and writes go through client money.
* **GET writes nothing.** The check's R1 line found no hash and no audit line after two reads.
* **Deposits, drafts and settled invoices are never offered or linked** (P-567 (3) "no card on a deposit"; AG-6-14 rule 2 "the full amount only"). `firstPayable` filters `deposit: false` and issued invoices; `notPayable` runs again under the row lock.
* **A second click writes nothing** (the `had === hash` check).
* **`payTokenOf` is one-way and domain-separated** (`"fo6j-pay\0"` prefix). Nothing in the answers reveals the signing token.
* **Refusals are in words:** NOT_SIGNED, NOTHING_TO_PAY, LINK_USED, LINK_EXPIRED.
* **The page is good:**
  * axe is clean on TO_PAY, offline and USED;
  * no sideways scroll at 400, 1024 or 1440 px;
  * focus lands on the heading;
  * Tab reaches "Pay CAD 250.00" and Enter goes to the hosted page;
  * the offline details and the reference show (AG-6-49 "offline details when no card");
  * a lost connection gives a `role="alert"` line and the button stays usable;
  * USED shows no buttons.

## Findings

**I1 Important: Pay is offered after the agreement was withdrawn or replaced** (bug class: state precedence, wrong state drives a money action).
* **Where:** `api/src/front-office/signing/door.ts:186` (state), `:174` (pay) and `:158` (`payStep`). All three rely on `ended()` (`:88`), which answers SIGNED whenever `signer.signedAt` is set, whatever the request's status.
* **Failure, reproduced:**
  * The client signed, then the firm's signer declined (request DECLINED, retainer WITHDRAWN; `decline.ts:71`). GET answers 200 `TO_PAY`: "This agreement has been signed. Sample immigration firm asks you to pay invoice INV-0007: CAD 330.00." POST `/pay` answers 200 with a working pay link.
  * The same happens when the request is CANCELLED/UPDATED (`service.ts:82`): TO_PAY INV-0008, and Pay 200.
  * The breaker reproduced it independently (break report M1).
* **Fix:** call `payStep` only while `f.request.status` is `CLIENT_SIGNED` or `SIGNED`. Otherwise answer the ended words; withdrawn and updated words need `ended()`'s order fixed, see P1. Say in the PR whether `SIGNED_OFFLINE` counts. Add a pass and a fail test for each case.

**I2 Important: "it works once" depends on a hash staff can overwrite, so the link re-binds and moves on to other invoices** (bug class: fragile binding, single-use broken). Same root as break report M2, M3 and m1, so it is raised once here.
* **Where:** `api/src/client-money/card/pay.ts:204` and `:222`. The link's only memory of "its" invoice is `money_invoice.pay_link_token_hash === sha(payToken)`.
* **Failure:**
  * The client presses Pay (INV-1 is bound), then staff make a new pay link for INV-1 (`makeLink`, for example to revoke a forwarded link). The signing link's GET finds no bound row, so `firstPayable` picks INV-1 again and shows TO_PAY. Its Pay then rewrites the hash (`:231`): staff's new link gives 404, and the revoked derived link works again.
  * After INV-1 is paid through staff's link, the signing link offers INV-2, a later invoice that may belong to another matter, instead of USED.
  * A client who never pressed Pay and paid by e-transfer is likewise moved on to the next invoice.
* **This breaks the row's** "once paid it answers 'used'". The PR's judgement call 4 understates it: the link does not just lose its binding, it takes the invoice back from staff.
* **Fix:** keep a lasting binding in front office, as an additive column in its own migration folder (the row allows that), for example `fo_signer.pay_invoice_id`. Set it on the first Pay. From then on:
  * USED when that invoice is settled;
  * when its hash is no longer this link's, answer ended ("use the firm's newest link") and never re-bind;
  * never offer a second invoice.
* **Tests:** staff re-link then signing GET and Pay (a fail); paid through staff's link gives USED (a pass).

**I3 Important: no test covers the page's Pay step** (bug class: test proves nothing).
* **Where:** `web/src/modules/front-office/public-sign/sign-page.tsx:275-330` (`PayView`). The diff changes no browser check: `check_fo6cs_signing_page_browser.ts` is untouched.
* The row's line "after payment … it shows 'used' and no buttons" is proved only on the API (R3). j_61's W6 and W7 page lines cannot run on main (see above).
* No test covers the offline branch (AG-6-49), the used-on-click and expired-on-click branches, the frame poll's move to Pay (`:253`), or the keyboard and axe checks on the Pay step. Deleting `PayView`'s offline branch would pass every suite.
* My stubbed walk shows that the page works today. Nothing stops it from regressing.
* **Fix:** add the Pay step's states to `check_fo6cs_signing_page_browser.ts`, each with a pass and a fail:
  * TO_PAY shows the invoice, the amount and one Pay button;
  * offline details with no Pay;
  * USED with no buttons;
  * Pay refused as used changes the page;
  * keyboard, and axe at 375/1024/1440.
* Stubbing the door's answers, as my walk did, is enough while card events are not built.

**N1 Nit (stranding on a pay-door 404):** at `sign-page.tsx:293`, a 404 from `/api/public/pay/…/session` goes through `endedBy` and shows "This link does not work." (seen in my walk), yet the signing link still works. Fix: on a pay-door failure, call the page's `load()` again. This is break report m7.

**N2 Nit (wording):** `SIGNED_LINK_USED` and `USED_WORDS` (`pay.ts:253`, `door.ts:55`) say "its invoice is paid" for an invoice that was credited, written off or refunded. Use neutral words. This is break report m3.

**N3 Nit (race wording):** at `pay.ts:224`, when nothing is bound and no invoice is found under the lock, the answer is LINK_USED "…paid" with no `state`. Answer "This changed; open the link again" instead. This is break report m2.

**P1 Pre-existing (state precedence):** `door.ts:88` answers "This agreement has been signed." for a signer who signed when the request was later declined or withdrawn by the firm. The text was harmless before this PR; I1 is where it starts to matter.

**P2 Pre-existing (the journey test proves nothing on W6/W7's API lines):** `tests/journeys/j_61.ts:65`. `REFUSED` matches "has been signed", so the W6 and W7 API lines pass on a TO_PAY answer. I saw it: both lines show `"state":"TO_PAY"` and pass. qa should tighten them to `state === "USED"`, as the builder suggests.

The breaker's other minors (m4 locked firm shows Pay, m5 "You pay by card" when no card, m6 EXPIRED words while the derived link still pays, m8 Back from the hosted page) are left to the Lead's call. I raise them only through I2 (m6 shares its cause) and do not repeat them here.

## The builder's judgement calls
1. **"The client's invoice" is the person's oldest open invoice.** This needs the Lead. With no retainer→invoice link, a signed retainer can ask for an older invoice from another matter. Fixing I2 at least keeps it to one invoice.
2. **Pay needs no email code.** Sound: the link is the key, as FO-7c part 2a's pay link already is.
3. **Pay is offered only until the signing request expires (Sample: 14 days).** This needs the Lead. A client who signs on day 13 has one day to pay, and m6's words then contradict the link that still pays.
4. **Known limit (binding lost on a new staff link).** Not acceptable as written: see I2.

## Questions (left-out work, P-582)
* **The card payment from the processor's event, and a fake pay page on a copy, are not built.** Without them, j_61 W5 and the W6/W7 page lines cannot pass. That needs a row for the Lead. The row's "j_61 20/20" Done when is unmet for that reason, which is the Lead's call to accept.

**Verdict: Changes.** In the screen skill's words: Block, so the PR is not labelled `review: approved`. To fix: I1, I2, I3.

Reviewer: Changes c9cfad7870e36208e66767548b5ef016ba87769e

## Round 2 (diff only, P-277), head `526c6a666e859f6bb08799cdd9f638bb29864058`

I read only `git diff c9cfad787..526c6a666`. Risky PR (money, schema): REVIEW.md §5 applies.

**0 Important, 2 Nit, 0 Pre-existing.** Journey score **9/10** (up from 8; the journey-test report has a round-2 block).

### What I ran (on 526c6a666)
* `check_fo6j_sign_then_pay.ts`: **38/0**.
* `check_fo6j_pay_step_browser.ts` on the isolated copy `rev2_fo6j`, :4473: **40/40**. P1 really calls nothing on Pay when the card is not offered (`[]` asked).
* j_61 on a fresh `rev2_fo6j` copy, :4473: **17/20**, the same three as round 1 (W5, and the W6 and W7 page lines). They cannot pass on main (round-1 Questions). W4's API and page lines pass on this head with the m5 change. I stopped the copy after each run.

### Round-1 findings
* **I1 (state precedence): fixed, root cause.** `door.ts:162` offers the pay step only while the request is `CLIENT_SIGNED` or `SIGNED`. R6 proves WITHDRAWN, UPDATED and DECLINED each give no TO_PAY, a 409 on Pay and nothing bound, and that CLIENT_SIGNED still offers the invoice. `SIGNED_OFFLINE` is not counted, which is the safe side.
* **I2 (fragile binding): fixed, root cause.** The binding is now `money_invoice.signing_signer_id`. It is written once under the row lock, and only where it is still null (`pay.ts` signedLink). The partial unique index `(firm_id, signing_signer_id)` allows one invoice per link, and a unique-violation race answers CHANGED.
  * The GET checks USED first, then REPLACED (`pay.ts:211`). It never rebinds and never moves to the next invoice once bound.
  * R6 covers a staff re-link (REPLACED, staff's hash kept), settled another way (USED, I6b untouched), credited (USED, neutral words), and two links of one person (break m1).
  * The migration is additive: one nullable column and an index on a column that is all null. `rollback.sql` is beside it. The Lead reads it, since `migration-additive.py` flags the index (P-228).
* **I3 (test proves nothing): fixed.** `tests/check_fo6j_pay_step_browser.ts` adds a real-copy P1 (no card), P2 (card offered, stubbed, Tab then Enter to the hosted page), P3 (used on click), and P4 (used and replaced). Each has a pass and a fail, with axe at 375, 1024 and 1440 px and no sideways scroll.
* **N1 / m7 (pay-door 404 stranding): fixed.** A pay-door refusal re-reads the link (`sign-page.tsx:307`).
* **N2 / m3 (wording): fixed.** The used words are neutral, and R6 has a fail line for them.
* **N3 / m2 (race said "paid"): fixed.** The answer is CHANGED and the page re-reads.
* **Breaker's other findings:**
  * **m4 (locked firm): fixed.** It answers SIGNED, with a pass and a fail.
  * **m6 (expired words): fixed.** The words are now "Ask <firm> how to pay."
  * **m8 (Back from the hosted page): fixed** by a `pageshow` reset. This is read from the code; no test covers it, which I accept for a Minor.
  * **n1 (50-invoice cap): fixed** by filtering in SQL.
* **P1 and P2:** these stay Pre-existing, as in round 1 (P2 is qa's tightening of j_61's REFUSED pattern).

### The m5 change: accepted, with one Nit
* **Change:** with no card offered, the Pay step still shows "Pay CAD 250.00". The click makes no call and binds nothing, and it shows the firm's offline words with the invoice as the reference (AG-6-49 "offline details when no card").
* **Why I accept it:**
  * It is honest: the line above the button says "Pay shows how <firm> takes payment", and "by card" is never said.
  * It is safe: no write, no pay link, no audit line.
  * It is no worse than round 0, which showed the same button and then the same offline words after two calls and a binding.
* **Is it shaped to pass j_61 W4?** The builder says openly that it keeps W4 green on a copy. I accept it because the client-facing result is true. See N4 for the label.
* **Consequence for the Lead (Questions, not a finding):** with no card, nothing is ever bound. So for every firm without a card account (and every lane copy), the link never reaches USED. After an offline payment, it offers the person's next open invoice, or plain SIGNED. This is the builder's judgement call 4 (break M3 (b)) widened from "a client who never pressed Pay" to every firm with no card. The row's "once paid it answers 'used'" therefore holds only where a card is offered. The Lead should confirm this or open a row (for example, bind on the first no-card Pay click too).

### New findings (in the diff)
**N4 Nit (misleading affordance), `web/src/modules/front-office/public-sign/sign-page.tsx:290` and `:332`.**
* **Problem:** with no card offered, the button reads "Pay CAD 250.00". Pressing it shows "Online payment is temporarily unavailable. Please contact …".
* **Fix:** label the button "How to pay CAD 250.00" when `!p.card.offered`, and have qa let j_61 W4 accept that label. Or the Lead keeps it as is.

**N5 Nit (silent failure), `sign-page.tsx:307`.**
* **Problem:** any refusal that does not end the link (a 500 from the door, a pay-door 5xx, CHANGED) re-reads the state. When the state comes back the same TO_PAY, the client sees the same Pay step with no word about why nothing happened.
* **Fix:** after `reload()`, keep the door's `detail` (or LOST) as the `role="alert"` line when the state is unchanged.

### Questions (left-out work, P-582)
* **The no-card binding gap** above is for the Lead.
* **The card-event row** for j_61 W5 (round 1) is still open.
* **Judgement calls 1 and 3** still need the Lead, as in round 1.

**Verdict: Approve.** I1, I2 and I3 are fixed with tests that fail without them (the builder's mutation lines). No new Important. The Nits do not block. The Lead still reads the migration and the diff before the label (P-423, P-228).

Reviewer: Approve 526c6a666e859f6bb08799cdd9f638bb29864058

## Round 3 (diff only, `Lead allows round 3:` Lead 16), head `2d73899f979223ae947d094f99d5ffb9f54458a6`

I read only `git diff c9cfad787..2d73899f9` (records under `screens/FO-6j/` skipped); the new code since my round 2 is `526c6a666..2d73899f9`: 073e3c8ed (break M4, m9, m10) and 2d73899f9 (two module row files). Risky PR (money): REVIEW.md §5 applies. The Lead's and the founder's rulings (A559, A560, "the client's invoice is the one the page showed", Pay ends with the signing link, label with j_61 at 17/20) are not raised again.

**0 Important, 1 Nit, 0 Pre-existing.** Journey score **9/10**, unchanged (round-3 block in the journey-test report).

### What I ran (on 2d73899f9)
* `check_fo6j_sign_then_pay.ts`: **41/0** (the three new M4 lines: shown invoice paid meanwhile → 409 CHANGED, the CAD 900.00 invoice neither bound nor linked; no `invoice` → 422, nothing bound; re-read, then Pay naming I11b binds it).
* `check_fo6j_pay_step_browser.ts` on the isolated copy `rev3_fo6j`, :4473: **40/40**.
* j_61 on a fresh isolated copy `rev3j_fo6j`, :4473, run twice: **17/20** both times, the same three as rounds 1 and 2 (W5, W6 and W7 page lines). W5's detail is `payUrlHost: "none"`: on a lane copy the card is not offered (A559), so the page's card path never reaches the real door in any run. One copy at a time; each stopped after its run.

### Breaker's round-2 findings
* **M4 (Pay pays an invoice the page did not show): fixed, root cause.**
  * `door.controller.ts:54` and `:117`: the body is `strict({ invoice: text(40) })`; a missing number is 422.
  * `door.ts:181-182` refuses a TO_PAY whose number differs with 409 CHANGED before anything is written.
  * `pay.ts:238` checks again inside `signedLink`, on its own fresh `signedStep`, before the card check and before the row lock. The locked row is `offer.invoiceId`, the invoice just compared, and the lock re-reads `invoiceFacts`. So a payment landing between the check and the bind still answers CHANGED (`pay.ts:247`), and a second link taking it answers CHANGED (`pay.ts:243` and `:251`, or the unique index at `:258`).
  * Invoice numbers are unique per firm (`@@unique([firmId, number])`), so comparing by number is sound.
  * The page sends `{ invoice: p.invoice.number }` (`sign-page.tsx:294`). CHANGED has no `state`, so `endedBy` passes it on and the 409 re-reads the link (`:308`).
  * Both of the breaker's scenarios, (a) two links and (b) paid on an open tab, now end in CHANGED and a re-read, never a bind.
* **m9 (a click racing the first bind says "nothing to pay"): fixed.** `pay.ts:216-217`: when nothing was bound and `firstPayable` is empty, the binding is read again and the step recurses once with it found. The recursion ends because the second call takes the `bound` branch. The other half of the race (`firstPayable` picks a different invoice because the winner bound the first) is now caught by M4's check (CHANGED, then a re-read). No test, which I accept for a Minor (a timing race).
* **m10 (429 or 5xx shows no words): fixed.** `sign-page.tsx:307-309`: only a 404 or 409 re-reads; anything else keeps the page and shows `q.detail ?? LOST` in the `role="alert"` line. No test, which I accept for a Minor.
* **2d73899f9 (module rows):** both entry points exist (`api/src/features/front-office-signing.ts:44` wires `CardPay` as an optional pay step; `sign-page.tsx` `PayView`). The rows match the file format of their neighbours.
* **Round-2 N5 (silent re-read):** partly fixed by m10. A CHANGED re-read still swaps "Pay CAD 50.00" for the new invoice with no word about why. It stays a Nit; I do not raise it again.

### New findings (in the diff)
**N6 Nit (test proves nothing), `tests/check_fo6j_pay_step_browser.ts:128-130`, for `sign-page.tsx:294`.**
* **Problem:** the page half of M4 is not asserted anywhere. The P2 and P3 stubs answer the `/pay` POST whatever its body is. On a copy the card is never offered (j_61 W5 `payUrlHost: "none"`), so no run sends the page's real body to the real door. Mutation: put `{}` back at `sign-page.tsx:294`. All 41 + 40 lines still pass, and in production every card Pay would get a 422 with no way to pay.
* **Why it is a Nit and not Important:** the line is correct as read. The money-safety half (never bind or pay an unseen invoice) is proven on the server, with fail lines. And this regression fails closed: nothing is bound or paid.
* **Fix:** in the `offered` stub, answer 422 unless `r.request().postDataJSON()?.invoice === I1.number`, and add a P2 fail line for it.

### Questions (left-out work, P-582)
* Unchanged from round 2: the card-event row for j_61 W5 (the Lead's FO-7c2b covers W5-W7).

**Verdict: Approve.** M4 is fixed at the root, with fail lines, on both the door and `signedLink`. m9 and m10 are fixed. No new Important; N6 does not block. The Lead still reads the migration and the diff before the label (P-423, P-228).

Reviewer: Approve 2d73899f979223ae947d094f99d5ffb9f54458a6

## Round 4 (CI fixes; diff only, P-277, P-293), head `1f087906081d7a6184b6775bff25581ea390f659`
Asked for by the tech lead (Lead 19). Read only `git diff 2d73899f979223ae947d094f99d5ffb9f54458a6..1f087906081d7a6184b6775bff25581ea390f659`: one commit, 2 files, +8/-5. (Round 3's Approve of `2d73899f9` is not written in this file; this section refers to it as the tech lead stated it.)

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

### What I ran (at `1f0879060`, port 4475 copy, never :4400)
* `python3 -I …/product/tools/utc-day-check.py origin/main`: ok (no added app-code line cuts a timestamp to a day).
* `check_fo6j_sign_then_pay.ts`: 41 passed, 0 failed.
* `check_forms_qa53.ts` on an isolated copy (`rev4_qa53`, 4475): 52 passed, 0 failed; the new line answers `[404,404,404,404]` for code, verify, consent and pay.

### Fix 1: the firm's day (LR-138, utc-day-check), `api/src/client-money/card/pay.ts:206`, `:231`, `:266`
* **Right:** `firmToday` is `localDate(readFirmCalendar(db, firmId).zone, clock.now())`, the same reading `deadlineDay` uses in `api/src/case-stages.ts:79-80`. It reads the clock port, not `new Date()`. `readSetting` falls back to the setting's default zone when the firm stored none, so a firm with no calendar still gets a day.
* **Safe:** `today` feeds only `invoiceFacts` → `invoiceStatus` (`ports/client-money.ts:80`), where it decides only "Overdue" versus "Open"/"Part paid". `notPayable` (`pay.ts:69-75`) reads DRAFT, Credited, Written off, Refunded, deposit and `dueMinor`, none of which depend on the day. So which invoice is offered, USED/REPLACED, the bind and the row-locked re-check are unchanged. The read runs as the firm (the caller is inside `enterFirm`), with `firmScope`, like the other reads in these methods.
* **Cost:** `readFirmCalendar` reads three settings when only the zone is needed, and `signedLink` reads them twice (its own `today` and `signedStep`'s). That is a few small indexed reads on a click. Not a finding.

### The mismatch with FO-7c's `dayOf` (asked by the tech lead)
* FO-7c's methods in the same file (`pay.ts:99`, `:120`, `:177`) still cut the UTC day with a `utc-day:` reason, as every client-money invoice read does (`facts.ts` `dayOf`). So between the firm's midnight and UTC midnight, on an invoice's due date, the FO-6j step and the staff view or pay page can disagree on "Overdue".
* **It does not matter here:** the FO-6j step never shows the status word (`due()` at `pay.ts:267` returns number, currency and amounts only; `SignedStep` carries no `statusWord`), and the word does not affect payability. The client cannot see the difference. The pay page they reach (FO-7c, `pay.ts:147`) shows the UTC-day word, which matches the staff view. The two will line up when client money moves `facts.ts` to the firm's zone, which those `utc-day:` lines already point to. That is outside this diff, so it is not raised.

### Fix 2: the public write in QA-65's list, `tests/check_forms_qa53.ts:80`, `:256-257`
* `/api/public/sign/:token/pay` joins `PUBLIC_WRITES` beside the door's code, verify, consent and decline, with the reason added to the comment (a client's link token is the key; no person is signed in).
* The probe sends a body that fits `PayBody` (`{ invoice: "INV-0001" }`, `door.controller.ts:117`), so the 404 comes from the door's own link lookup, not from a field error (422). That is the same shape as its siblings. "No change" is held as for them: an unknown token never reaches `CardPay.signedLink`.
* This is a root-cause fix: the route named nobody by design and was missing from the reviewed list. It is not a symptom patch.

**Verdict: Approve.** Both CI fixes are correct and change nothing a client can see. No new Important. Round 3's carried Nits and the earlier rulings (A559, A560, the shown invoice, the expiry, j_61 at 17/20) are not re-raised. The Lead still reads the diff before the label (P-423, P-228).

Reviewer: Approve 1f087906081d7a6184b6775bff25581ea390f659

## Round 5 (migration re-date), head `c35a55a42a1ecb1adb382b4f1cd557643656700f`

Diff only (P-277, P-293): `git diff 1f087906081d7a6184b6775bff25581ea390f659..HEAD`, one commit (`c35a55a42`). It fixes the CI 'fast' failure on `1f0879060` ("FAIL migration slots" against main's newest `20261201233500`). 2 Dec 2026.

**0 Important, 0 Nit, 0 Pre-existing.** No journey re-run: the diff changes no code a journey reaches. The journey score stays as last recorded.

### What I checked
* **SQL unchanged:** `git diff -M --stat` shows `migration.sql` renamed `20261201170000_…` → `20261202093000_client-money__fo6j_signing_link` at similarity 100%, with 0 lines changed.
* **rollback.sql:** only its two references to the folder name changed (the comment and the `_prisma_migrations` DELETE). Both now name `20261202093000_client-money__fo6j_signing_link`. The DROP INDEX and DROP COLUMN are untouched.
* **No stale name:** `git grep 20261201170000` returns nothing.
* **Order against main:** `migration-slots.py check origin/main..HEAD` gives `PASS … 1 new migration(s) against main's newest 20261201233500 (20261202093000_client-money__fo6j_signing_link)` (origin/main `d8427562a`).
* **Still applies after every main migration:** `studio/tests/check_fo6j_sign_then_pay.ts` builds its scratch database from every migration in date order, and gave **41 passed, 0 failed** (the same as the builder).
* **Risky PR (schema, LR-133):** the rename does not change the schema. It only moves the slot. No Important is open.

**Verdict: Approve.** The re-date is a root-cause fix for the slot failure, with the SQL byte-identical. Earlier Nits stand as recorded. The Lead still reads the migration before the label (P-423, P-228).

Reviewer: Approve c35a55a42a1ecb1adb382b4f1cd557643656700f
