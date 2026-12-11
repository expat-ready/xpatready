1 Important, 3 Nit, 2 Pre-existing

# Review: SA4-TAXNUM, a firm's sales tax numbers and both parties' details on our invoice (PR #6423)

Fresh reviewer, round 1, risky PR (money, schema and migration: REVIEW.md §5). Row SA4-TAXNUM, item R1.21 (our own invoices
with sales tax), fixes QA-1068. Reviewed head 4e148d16b3949c19fc474d40908cc0210f69f53f; the head then moved to
230e19d0e8c623c0026897f6a562b3088619377c. That push only renames the migration folder `20261211120000_platform__sa4_taxnum`
to `20261211120000_shared__sa4_taxnum` (git says R100 for both files, so the SQL is byte-identical) and edits the PR body
and comments records. I read the migration under its old path. Scope: `git diff origin/main...HEAD` only.

**Verdict: Block** until Important 1 is fixed. The fix is a small change to one test (REVIEW.md §4: Changes). Screen
skill: Ship after fixes.

## How I checked
* Ran both checks on my own copy (`isolated.sh rvsa4 4741`, `PLATFORM_IDENTITY=local PLATFORM_GST_HST_NUMBER=987654321RT0001`).
  check_sa4_taxnum: 26/26, exit 0. check_sa4_taxnum_browser: 14/14, exit 0. The copy is stopped.
* My own Playwright walk. Quebec Owner at 1024 px using only the keyboard. 512 px (1024 at 200 % zoom) and 400 px. Ontario
  Owner and Admin with nothing recorded. "Not registered" by keyboard. Long and non-Latin input, a double click, reload,
  two tabs, and the Quebec stand-in invoice. Report: `journey-test-reviewer-sa4-taxnum-2026-12-11.md`.
* Read the migration, the schema, the RLS policy (PF-12, the firm wall) and the code paths. Checked the database after
  each save: one row, the audit line holds before and after, and a malformed number is refused by the database check too.

## Done-when lines, each against its test
| Done when | Test (check_sa4_taxnum.ts) | Would it fail without the change? |
|---|---|---|
| Ontario saves a well-formed number, stored, one audit line | :76-78 | Yes |
| Malformed number is 422 naming the format | :72-73 (and the database check :79-80) | Yes |
| Quebec without QST is 422 unless "not registered" | :115-122 | Yes (removing tax-numbers.ts:78 turns :116 red) |
| Outside Canada is not asked (409) | :128-132 | Yes |
| Change applies from the next invoice only | :106-108 (copy at issue) | Yes (reading tax at render time turns :108 red) |
| Invoice holds every SA-4-61 item, each by text | :96-105 | **Partly: see Important 1** |
| Admin who is not Owner gets 403 | :83-87 | Yes (the role is swapped live; the key is checked on the server) |
| Browser: keyboard, axe-core, 1440 and 390 px | browser :68-117 | Yes |

## Findings

**Important 1: two SA-4-61 invoice items are asserted by text that is there without the change** (test proves nothing).
* `tests/check_sa4_taxnum.ts:97`, "our address": the test checks `html.includes("Toronto, ON")`. The test firm's own
  address (`:69`) is also in Toronto, ON, so its "Billed to" line already contains that text. If `OUR_ADDRESS` were
  removed from the invoice, the assertion would still pass.
* `tests/check_sa4_taxnum.ts:95,100`, "the firm's legal name": the expected name is `coalesce(legal_name, operating_name)`.
  Sign-up never sets `legal_name` (my copy: 8 firms, 0 legal names). The value is therefore the operating name, which the
  invoice printed before this PR. Reverting `stand-in.ts:113` to `firm.operatingName` would still pass.
* Fix: assert `OUR_ADDRESS[0]` inside the `data-invoice-from` section. Set a `legal_name` on the test firm that differs from
  its operating name, and assert that this name appears after "Billed to". Root cause, not symptom: these are the only two
  items whose expected text does not depend on the change.

**Nit 1: "Not recorded yet." is said up to three times** (repeated wording).
`web/.../saas/tax-numbers-section.tsx:48-49,59`. With nothing recorded, the warning says it once, and each empty `dd` says
it again (three times for a Quebec firm; screenshot `qc-empty-1024.png`). The concept addendum asks only for the warning.
Fix: hide the `dl` when `!t.recorded && !t.notRegistered && !t.gstHstNumber && !t.qstNumber`.

**Nit 2: invoice period end can overflow** (date arithmetic). `api/.../billing/stand-in.ts:112`. `setUTCMonth(+1)` turns
31 Jan into 3 Mar. Fix: clamp to the last day of the next month, or use the subscription's `currentPeriodEnd` when it is set.

**Nit 3: the audit "before" is read outside the transaction** (race on the audit line). `api/.../billing/tax-numbers.ts:81-85`.
If two saves run at the same moment, both can record the same "before", and the "nothing changed" shortcut can be wrong.
Fix: read `had` inside the `$transaction` (`select … for update` or a serializable transaction).

**Pre-existing 1: a Quebec invoice charges GST only.** It now prints the firm's QST number beside "no provincial sales tax
is charged" (`stand-in.ts` header, P-701). The row's "each tax separately" covers QST only once provincial tax is computed.

**Pre-existing 2: Plan and billing logs console errors without Stripe.** `GET /api/platform/billing/change-plan` answers 503
on every load without Stripe. A strict journey run (`JOURNEY_STRICT=1`, LR-125) of this page fails on these errors, which
come from code outside this diff.

## The concept addendum against the built section (the tech lead's condition)
| Addendum says | Built | Same? |
|---|---|---|
| Section under Business address; hidden outside Canada | `billing-page.tsx:184`; `return null` when `!asked` | Yes (the outside-Canada case is tested at the API, not in the browser) |
| No address: "Add your business address first…", no edit button | Same words; no button for anyone | Yes |
| Nothing recorded: warning "Not recorded yet." under the "Needed before your first invoice." line; the Owner sees "Add numbers"; others also read "Only your firm's Owner…" | As written, plus a `dl` repeating "Not recorded yet." (Nit 1). The Admin read "Not recorded yet. Only your firm's Owner can change these." and saw no button | Differs (extra repetition) |
| Recorded: numbers (QST when Quebec or given) or "Your firm declared it is not registered…"; the Owner sees "Edit" | As written; the Admin also reads the Owner-only line | Yes |
| Editing inline; checkbox first; GST/HST hint gives the CRA format; QST field required for Quebec, else "(optional)", its hint says Sample | As written; focus opens on the checkbox | Yes |
| Refused: server words on each field; "Not saved — Please check: …"; focus on the first refused field | As written (missing QST and malformed QST both put focus on the QST field) | Yes |
| Saved note takes focus | Yes; reload keeps the numbers | Yes |
| Not in the addendum | Cancel returns focus to Edit; Escape does not close the inline form; "Needed before your first invoice." stays after the numbers are recorded | Not covered by the addendum (no finding) |
| Owner only (subscription:cancel); Admin reads | Server: `routes.ts:79`; client `canEdit = KEY.portal`, the same key | Yes |
| "Not registered": checkbox hides both fields; saves with no number | Yes; the database check refuses a number with "not registered" | Yes |

## Standards and scorecard (scope: this section only)
Keyboard: whole path by Tab, Enter and Space. Focus moves to the form, to the refused field, to the saved note and back to
Edit. axe WCAG 2.2 A/AA: no violations in any state I checked. No sideways scroll at 400, 512, 1024, 1440 px; loads take
0.47-0.65 s. Words follow the page's style; Sample and "the CRA's format" are labelled (AGENTS rule 4). Team look: the
section reuses the page's controls. D17 and D20 (an intended user walking it unaided) were simulated only. BIC-01 to
BIC-20 (case-side screens): N/A, because this is a firm-settings screen.

## Migration (risky: §5)
Additive: one new table with a primary key, a RESTRICT foreign key to `platform_firm`, database checks on both formats and
on "not registered", a forced RLS policy and the firm-first trigger (the PF-12 firm wall). The rollback drops only the
new table. No existing data is touched. No open Important here.

## Questions (left-out work, for the tech lead's X-row or register row)
* Firm closure purge (PF-11c): `platform_firm_tax` is a new firm table that no purger names (`firm-closure/platform-purger.ts`),
  so it joins the "tables_uncovered" blockers that stop the purge until part 2b. It needs its purge row and a keep-period
  class (a copy of the number is on invoices).
* Stripe: the row's touch list names the Stripe customer's tax-id sync in `stripe-setup.ts` "only if Stripe holds them
  (named in the PR)". The PR does not say whether Stripe's own invoices carry the firm's numbers.
* SA4-D40, asking at the end of the trial: kept as a prompt by the tech lead's answer 3. The Super Admin change is
  SA4-TAXNUM-SA (answer 2).

## Journey score (reviewer role): 9.5/10, pass
Plain words ½ (Nit 1). Every other criterion 1. Details are in the journey report.

Reviewer: Changes 230e19d0e8c623c0026897f6a562b3088619377c

## Round 2 (delta 230e19d0e8..67277cc507), 11 Dec 2026

0 Important, 2 Nit, 0 Pre-existing

This round reads only `git diff 230e19d0e8..67277cc507` (P-277, the diff-only rule), which changes
`api/src/platform/billing/tax-numbers.ts`, `stand-in.ts`, `tests/check_sa4_taxnum.ts` and the PR records. The head then
moved to 655c5ede6f317763c229b8e45048f39f50dc6373. I checked that move: it only adds 6 lines to
`product/qa/reviews/claude-quirky-davinci-exwav7.pr-comments.md` and changes no code, so this verdict covers 655c5ede6f too.

**Verdict: Approve.** Round 1's Important 1 is fixed, and so is the breaker's I1 (the race between saves at the same
time). This is a risky PR (money and migration, LR-133), and no Important is left open.

### How I checked
* Ran `check_sa4_taxnum` on my own isolated copy `sa4rv2` on :4745, with `PLATFORM_IDENTITY=local` and
  `PLATFORM_GST_HST_NUMBER=987654321RT0001`: **28/28, exit 0**. The burst check made 8 real changes and wrote 8 audit
  lines. Each line's "before" is the "after" of the line before it. I stopped the copy afterwards and the database is gone.
* Tested the lock under the firm wall in the same database, as `xr_app` with `app.firm_id` set to firm A:
  * Session 1 held `SELECT … FROM platform_firm WHERE id = A FOR UPDATE`.
  * Session 2, also as firm A, ran the same statement and stopped with "canceling statement due to lock timeout … while
    locking tuple in platform_firm". The lock is real under forced row-level security (RLS).
  * As firm A, the same statement on firm B's id returned **0 rows**: no lock was taken and nothing was seen. The lock
    cannot get around the wall.
* `platform_firm` has `relforcerowsecurity = t`. Its policy `pf12_firm` (cmd `*`, `id = platform_session_firm()`) covers
  the UPDATE check that `FOR UPDATE` applies, and `xr_app` has the UPDATE grant.
* I did not run the old code (this lane writes only this file). Old-code result comes from reasoning plus the breaker's
  evidence (see (2)).

### Earlier findings
| Round 1 | Now | How it was fixed (root cause or symptom) |
|---|---|---|
| Important 1 (two invoice items asserted by text that passes without the change) | **Fixed** | Root cause. `check_sa4_taxnum.ts:93` gives the firm a `legal_name` different from its operating name, and `:104` looks for it after `data-invoice-to`, so reverting to `operatingName` fails. `:101` looks for `OUR_ADDRESS[0]` ("Sample address: not our registered office", found nowhere else) and `OUR_ADDRESS[1]` between `data-invoice-from` and `data-invoice-to` (`stand-in.ts:140,143`), so the firm's own Toronto address can no longer satisfy it. |
| Nit 2 (invoice period end overflows) | **Fixed** | `stand-in.ts:48-51` `periodEnd`: `Date.UTC(y, m + 1, 0)` gives the last day of the target month, the day is clamped to it, and a month of 12 or more rolls into the next year. Checked 31 Jan to 28 Feb (29 in 2028), 29 Feb 2028 + 12 months to 28 Feb 2029, and 15 Mar to 15 Apr. The unit check is `check_sa4_taxnum.ts:40`. |
| Nit 3 (audit "before" read outside the transaction) / breaker I1 | **Fixed** | Root cause, see (1). |
| Nit 1 ("Not recorded yet." said three times), Pre-existing 1 and 2, and the Questions | Left as follow-ups for the tech lead, as the PR body's Status says | Not in this diff. |

### The five questions
1. **Breaker I1 is closed under RLS and the firm walls** (`tax-numbers.ts:82-92`).
   * The read, compare, upsert and audit now run in one transaction, after a row lock on the session firm's own
     `platform_firm` row. Saves for the same firm queue at that lock.
   * Each save reads the "before" after the previous save has committed (READ COMMITTED), so the "nothing changed"
     shortcut is also correct.
   * Wall: `s.firmId` is the session's firm, and the transaction keeps the request's firm and role (`firm-scope.ts:53-54`).
     Another firm's id would match 0 rows (tested). Nothing bypasses the wall.
   * Deadlock: none found.
     * After the lock, the transaction only writes `platform_firm_tax`, whose only other writer is this same path behind
       the same lock, and `audit_event`.
     * The foreign keys of those two writes need KEY SHARE on the firm row, and this transaction already holds that row.
     * The audit chain's advisory locks are taken only at commit, in a fixed order, and wait on nothing but each other
       (`20261202103000_audit__aud1c_hash_chain` :121-135).
   * See Nit 1 for the lock strength.
2. **The burst check fails on the old code and passes on the new.** It passes on the new code (28/28, above).
   * On the old code, all 12 saves read the stored `111222333 RT 0002` outside the transaction, so each line is
     `…0002>X`. The sum for `…0002` at `check_sa4_taxnum.ts:123-125` is then not 0, and the check fails.
   * That matches the breaker's old-code trail (repeated "before" values) and the builder's 27/28.
   * Under the lock the result is fixed: every line's "before" is the stored value, so the sum is always 0. The check
     should not flake.
3. **The sharpened invoice checks now prove the two items.** See the table above.
4. **`periodEnd` is correct** for the month-end and leap-year cases. It keeps the time of day and works in UTC, as the old
   code did.
5. **Nothing else broke.**
   * The no-change path now opens a short transaction, and its answer is the same as before (`changed: false` with the
     stored numbers).
   * The `had` result is never wrongly empty, because `taxOf` returns `NONE`, an object, when there is no row.
   * The PR body's counts (28/28) match my run.

### Findings
**Nit 1: `FOR UPDATE` is stronger than this needs (lock contention).** `tax-numbers.ts:83`.
* The problem: `FOR UPDATE` conflicts with the `FOR KEY SHARE` that every foreign-key insert takes. While a tax save is
  open, any insert for that firm into a table that points at `platform_firm` waits, for example another request's audit
  line or a new case. The wait is milliseconds, and there is no deadlock.
* Fix: use `FOR NO KEY UPDATE`. It still makes tax saves queue behind each other and does not block child inserts. The
  repository's other locks use `FOR UPDATE` on their own rows, not the firm row, so this is the first lock on the hot
  firm row.

**Nit 2: the section slice can silently widen (weak test guard).** `check_sa4_taxnum.ts:98`.
* The problem: if `data-invoice-to` were ever missing, `indexOf` returns -1. `fromPart` would then run from "From" to the
  end of the page, and the "our address" check could pass on the firm's Toronto address again.
* Fix: assert that both indexes are 0 or more and that from < to before slicing.

### Journey score (reviewer role): 9.5/10, carried from round 1
This delta changes no web code and no screen behaviour. Under the round 2 rule (only what is in the diff) I did not walk
the screen again. Round 1's journey (`journey-test-reviewer-sa4-taxnum-2026-12-11.md`) still holds, with ½ off for
plain words (round 1 Nit 1, still open as a follow-up).

**Verdict: Approve** (0 open Important). The two Nits are optional.

Reviewer: Approve 655c5ede6f317763c229b8e45048f39f50dc6373

## Round 3 (delta, 655c5ede6f..91d52dfc76)
Fresh reviewer, diff only (P-303 / REVIEW.md §6). Head 91d52dfc76efefe95af925175e58df8b359e3ab4.

**Summary: 0 Important, 0 Nit, 0 Pre-existing.**

What changed: `af71f9603e` merges origin/main `aaf689bc83` (merge base `098df97e6a`). `810acd9130` and `91d52dfc76`
change records only (the round 2 notes, the PR body and comment files).
1. **Nothing SA4 depends on is touched.** `git diff 655c5ede6f 91d52dfc76 --` on `api/src/platform/billing`, `prisma/`
   and `web/src/modules/platform/saas` is empty. Main changes no schema, migration, `platform_firm`, PF-12 (data walls
   between firms) wall function (`platform_session_firm`, `platform_firm_first`) or billing page. The only touch near
   them is a read-only `platform_firm`/`platform_subscription` select in a new test. In the platform `routes.tsx`, main
   adds a `/trust/security` line next to the routes, apart from billing.
2. **The merge is clean.** `git diff-tree --cc af71f9603e` is empty, so no hand-resolved conflict exists.
3. **Migration order holds.** `20261211120000_shared__sa4_taxnum` sorts last, after main's newest
   `20261211053000_shared__sa1_country`. Its SQL is unchanged since 655c5ede6f (the diff is empty).
4. **The PR diff against main is the PR's own 21 files.** `git diff origin/main...91d52dfc76 --stat` shows 21 files,
   1076+/6-: the SA4 code, migration, schema, tests and records only.
5. **Re-run:** `check_sa4_taxnum` on an isolated copy (rv3, :4741) of this head passed 28/28, exit 0.

Journey score (reviewer role): 9.5/10, carried from round 1. The delta changes no SA4 screen.

**Verdict: Approve** (0 open Important).

Fresh reviewer: Approve 91d52dfc76efefe95af925175e58df8b359e3ab4

## Round 4 (delta 397a4e5962..8affee9a65), 11 Dec 2026
Fresh reviewer, diff only (P-277, P-293): `git diff 397a4e5962..8affee9a65`. Head 8affee9a656161502581353dd2100bfa3965d026
(unmoved after `git fetch`). Risky PR (money + migration, LR-133).

**Summary: 0 Important, 2 Nit, 0 Pre-existing.**

### How I checked
* `check_sa4_taxnum` on my own isolated copy `sa4rv4` (:4746, `PLATFORM_IDENTITY=local`,
  `PLATFORM_GST_HST_NUMBER=987654321RT0001`): **29/29, exit 0**. Burst: `won 1, lost 11`, one audit line
  `111222333 RT 0002>123456789 RT 0001`; second tab 409 STALE with the words.
* `check_pf11c_purge` on `xr_studio_demo`: **73 passed, 0 failed** (the error log lines are its planned fail cases).
* A scripted two-tab walk of the stale path in Chromium on the same copy (scratch script, not committed): **8/8**. Tab A
  saves first; tab B (opened on version null) saves and sees the warn notice, focus on it, tab A's number shown, nothing
  saved, no audit line; B's Edit then opens on A's number and saves; axe clean (WCAG 2.2 A/AA, serious/critical) on the
  stale state at 1440 and 390 px; no sideways scroll at 390; no page error; no request to stripe.com. Copy stopped and
  its database removed.

### 1. `platform_firm_tax` in the purger (`platform-purger.ts:23`): right
* Order: nothing points at `platform_firm_tax` (no FK into it in any migration); its only FK is to `platform_firm`
  (RESTRICT), which is kept, so any slot in the list is safe; next to `platform_firm_setting` is fine.
* No keep class: right. The issued invoice keeps its own copy (`stand-in.ts:101,119`, copied at issue; Stripe's own
  invoice in the real path), and check_sa4_taxnum's "the issued invoice keeps the number it was issued with" proves it.
  Also good: a keep class would have run `order by x.id` (`platform-purger.ts` kept()), and this table has no `id`.
* Other firms: the delete is `where firm_id = $1` inside the firm's session with the PF-12 (data walls between firms)
  forced policy; the check's own "another firm's rows stay" and `:242` (every listed table 0 for A) now cover it, and
  `:175` asserts A had exactly 1 tax row first, so the seed is not vacuous. `:230` shows a failed purge keeps it.

### 2. Optimistic concurrency, STANDARDS §4 (`tax-numbers.ts:36-37,88`; web section): right
* Precision: `updated_at` is `timestamptz` (µs), but every app write is Prisma `@updatedAt` (ms) and both sides of the
  compare come from the same `toISOString()` read, so a raw `now()` write would still compare equal to itself. A lost
  update needs two writes in the same millisecond with a read between them; not reachable over HTTP. Same pattern as
  saved views (`saved-views/service.ts:163`), so it is the house version column.
* Null / first save: no row → `NONE.version = null` equals the page's null; two first saves at once queue on the firm
  row lock and the second sees the new row's version → 409 (my J2 shows it in the browser).
* The check sits after `SELECT … FOR UPDATE` and before the no-change shortcut, inside the transaction; the `problem()`
  throw rolls back, so a 409 writes nothing. Successful saves return the new version, so the page's next save from the
  same tab is not falsely stale (J3).
* Web: 409 closes the form, shows `detail` (`StaffApiError.message`) in a warn Notice, moves focus to it and reads
  again; a later good save clears the warn tone. Words are plain and say what to do.
* Tests fail without the change: on the old code all 12 burst saves were 200 (`won === 1 && lost === 11` fails) and the
  second tab's save was 200 (`status === 409` fails). The `put` helper now reads the version first, so the older checks
  still exercise the same paths. `TaxNumbersBody` needs `version`; the only caller is the web section (grep), so no
  other client breaks.

### 3. Guard reasons: true
* `Flaky-reason:` on both `wait` helpers: sign-up's `minFillSeconds: 3` (`signup.ts:49,189`) and the 200 ms inbox poll
  (`check_sa4_taxnum.ts:48,51`). Not retries. See Nit 2 for one word.
* `// utc-day:` on `stand-in.ts:119`: the invoice date printed beside it is `day = …toISOString().slice(0, 10)`
  (`:136`), so the period in UTC matches it. The firm-zone follow-up is already noted for the tech lead.

### Merge 8affee9a65
`git diff 81ae64de2e 8affee9a65` is one line in the PR body; `git diff 4929941af5 8affee9a65` is the Copilot delta. The
three comment lines exist once, in 81ae64de2e's wording (d8060b8efc's wording replaced, same reasons); both PR-body
paragraphs kept. Nothing lost, nothing twice in code.

### Findings
**Nit 1: a stale page that sends what is already stored is told "Nothing was saved … changed" (wording, edge).**
`tax-numbers.ts:88`. Bug class: order of checks. Walk J4: tab A, stale, saves `111222333 RT 0002`, which tab B had just
stored; A gets the warn notice although the record already holds A's wish. Harmless (nothing wrong is stored, the page
reads again and shows the number). Fix: compare the requested values with `was` before the version check and answer
`changed: false` when they match.

**Nit 2: records name the other session's wording (records accuracy).** `claude-quirky-davinci-exwav7.pr-body.md:92`
says the reasons are "fixed in d8060b8efc" and quotes "silently drops a form"; the merged lines carry 81ae64de2e's text
("refuses a form sent under 3 s"). Sign-up in fact answers as accepted and sends no mail (`signup.ts:189`), so
"silently drops" is the truer word. Fix: say "refuses" → "silently drops" on the two `wait` lines, or point the PR body
at 81ae64de2e's wording.

Earlier Nits (round 1 Nit 1, round 2 Nits 1-2) are outside this diff and stay with the tech lead's follow-ups.

### Journey score (reviewer role): 9.5/10, pass
The delta adds one screen state (stale save). Its walk above: task completed 1, next step obvious 1, feedback and state 1,
correct data 1, error recovery 1, accessibility and screen sizes 1, speed 1, visual quality 1, trust 1; plain words ½
(round 1 Nit 1 still open; the new stale words are plain). Not tested: a real screen reader's reading of the focused
notice.

**Verdict: Approve** (0 open Important; risky PR, nothing to resolve). The two Nits are optional.

Reviewer: Approve 8affee9a656161502581353dd2100bfa3965d026
