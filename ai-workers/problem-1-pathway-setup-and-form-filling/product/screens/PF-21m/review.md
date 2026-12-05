# PF-21m review, round 1

Reviewed commit: 5c1831ff92b112e721bbfdf2d871e9634df2fef6 (branch claude/runtime-pf21m), against origin/main merge-base a914b787b.
Kind: runtime lane, API-side bug fix (R1.34 one person's export, R1.85 erasure). No screen, so no journey test: there is no
user path to walk (journey score: not applicable). Not a risky PR under REVIEW.md §5 (no money, permissions, schema,
migration, CI or merge rules).

**Summary: 1 Important, 2 Nit, 1 Pre-existing.**

## What I checked and ran
* `check_pf21d_fo_eraser.ts`: 70 passed, 0 failed, exit 0 (14 PF-21m lines). `check_pf26_person_export.ts`: 43 passed, 0
  failed, exit 0. `graph.mjs --check`: exit 0. Working tree left clean.
* **The rule is moved unchanged.** I compared the helper with main's `messages.ts:44-58`. It is line for line the same reads, all
  through `firmScope`. The one difference: `ownTo` is now de-duplicated (`person-mail.ts:25`). It is only used in `in:` lists, so
  the export holds the same items, and the export suite still passes with the same sections.
* **Eraser SQL against the export's rule** (`eraser.ts:106-109`). It counts emails and links filed to an own id. On a shared
  CORPORATE prospect it counts only from/to/cc of an own address, and the links of an own address, which is the same as the
  export's `fromAddress in / hasSome` and `sharedLinks`. Unmatched rows count when their suggestions name any own id. Every
  sub-select has `firm_id = $1`. The lineage is counted once (`eraser.ts:185-188`), and the lineage test catches a count of 2.
* **Parameter typing.** The JS string array for `$4::text[]` under PrismaPg is sent as a Postgres array and works: the shared
  test passes with addresses, and my reproduction below ran with an empty `emails` array without error. Mixed-case addresses
  cannot occur: `msg_email_from_check` refuses them on insert.
* **SA-11-40 (requests work per person record).** No other person's mail is swept in. The family-lead, other-prospect,
  other-contact (both primary-contact states) and firm-B fail lines all hold.
* **Second run after erasing first.** This changes the count in a way that matters: see I1.

## Findings

### I1 (Important): a second run drops shared-company-prospect mail, so a KEPT result turns into NOTHING
* **Where:** `api/src/platform/messages/person-mail.ts:27`, read by `api/src/front-office/erase/eraser.ts:181,186`.
* **Bug class:** state cleared before it is re-read (non-idempotent re-run); the tests do not prove the claim.
* **What happens:** on a shared CORPORATE prospect, mail is counted only when it carries one of `emails`. `emails` comes from
  `fo_person.email` plus links on *own* ids. The first run's `person` / `merged-away records` steps set `fo_person.email = NULL`
  (`eraser.ts` ERASE_SQL). On a re-run, an address the person never linked to their own record is gone. That mail, and any link
  of that address on the shared prospect, is no longer counted, although it is still held and still carries the address.
* **Reproduced** with a scratch copy of the check (not committed). Same seeds, plus a second run of the MC case. Also: a person
  whose own address is unlinked, one email from it filed to a shared prospect, two runs:
  ```
  FAIL  REPRO second run (shared company prospect, address only on fo_person): still KEPT filed mail 3 — {"outcome":"NOTHING","note":"nothing left to clear"}
  PASS  REPRO first run: KEPT filed mail 1
  FAIL  REPRO second run: KEPT filed mail 1, never ERASED — {"outcome":"NOTHING","note":"nothing left to clear"}
  ```
* **Why it matters:**
  * It breaks the erasure port's rule 4 (`ports/erasure.ts:12-14`: a re-run never turns a partial erasure into a false
    COMPLETED), and its contract line "a KEPT stays KEPT" (`ports/contracts/erasure-port.contract.ts:67`).
  * It breaks the row's Done-when line "a second run reads KEPT again (the mail is still held)". The only second-run test
    (`tests/check_pf21d_fo_eraser.ts:422`) uses lead-filed mail, which is keyed by id and survives, so the claim is unproved for
    the shared case.
  * The platform's earlier-marks backstop (`platform/erasure/service.ts:236-239`) works only when the earlier run's result was
    recorded. The port says the job re-runs exactly the orders whose result it could not record, and even then the note loses
    "filed mail".
  * This is new with this PR. On main, shared mail was never counted, so there was nothing to lose.
* **Fix (root cause):**
  1. First add the failing line: a second run on the MC case, and on a person whose own address is unlinked, must read KEPT
     "filed mail" with the same count.
  2. Then make the scope survive the person's own erasure. Options for the builder:
     * (a) Read the addresses the lineage held before erasure from a row the eraser keeps (for example, the request's earlier
       KEPT count or a kept fingerprint).
     * (b) On a re-run, when the lineage is already anonymised and shares a CORPORATE prospect with filed mail, keep the class
       conservatively: duplicate beats a miss.
  3. If either needs a product choice (a new kept value, or B1's "another contact's mail never holds this erasure" relaxed on
     re-runs), put it in `screens/PF-21m/challenge.md` for the Lead rather than choosing silently.

### N1 (Nit): the KEPT_SQL parameter comment is stale for MAIL_CLASS
`eraser.ts:70` still says every kept statement takes "$2 person, $3 the person's email, $4 phone". MAIL_CLASS takes $2 own
ids[], $3 shared ids[] and $4 addresses[] (said only at `:101-105`). Bug class: stale comment. Fix: add "except MAIL_CLASS, see
below" to the line at `:70`.

### N2 (Nit): the "one rule" source check is easy to pass with a copy
`tests/check_pf21d_fo_eraser.ts` (the last PF-21m line) refuses only `foCompanyContact|foLead\.findMany` in `messages.ts`. A copy
of the rule written with `$queryRaw` or `foProspect` reads would still pass. Bug class: weak guard. Fix: also refuse
`foProspect.findMany(` with `primaryContactPersonId`, or check that the scope's fields come only from the destructured call.

### P1 (Pre-existing): the export after a partial erasure also loses shared-prospect mail
Same cause as I1, from #4565's rule (`person-export/messages.ts`, `emailsOf` from `fo_person.email`). Once a person's record is
anonymised, an export run while the request is HELD / partial leaves out shared-prospect mail that still holds their address.
Bug class: scope keyed on a cleared column. Log it for a later row (it goes away if I1's fix makes the scope survive erasure, so
the two may share one fix). Not fixed here.

## Questions (left-out work, P-582)
* Unfiled mail matched by address (PF-26u) and mail filed to a case (CS-X2) are named as out of scope in the PR body.
  Nothing more to log.
* Phone addresses on shared-prospect links are matched by neither the export nor the eraser (`$4` holds emails only). This is
  consistent with the rule as moved; the Lead may want to confirm that it is intended.

Reviewer: Changes 5c1831ff92b112e721bbfdf2d871e9634df2fef6

# PF-21m review, round 2 (diff only)

Reviewed commit: d7a9852abb987617b59d91d8ced9ee9996cb18a8. Read only `git diff 5c1831ff92..d7a9852abb` (studio:
`eraser.ts`, `tests/check_pf21d_fo_eraser.ts`), the PR body's "Review round 1" answers and `challenge.md`. No screen, so
there is still no journey to walk (journey score: not applicable). Not risky under REVIEW.md §5.

**Summary: 1 Important, 0 Nit, 0 Pre-existing** (P1 from round 1 stays logged; not repeated).

## What I ran
* At head: `check_pf21d_fo_eraser.ts` 74 passed, 0 failed. `check_pf26_person_export.ts` 43 passed, 0 failed.
* **Fail-first check.** I used a scratch copy of the studio at d7a9852abb with round 1's `eraser.ts` (5c1831ff92) put back.
  The result was 70 passed, 4 failed. Each round-1 item is red there:
  * I1 / M1: mr2 is `NOTHING`.
  * M2 fail line: `KEPT filed mail 1` (the family member's mail).
  * M2 pass line: `filed mail 2` (counted twice).
  * m1: `ERASED`.
  So each new test fails on round 1's code and passes on round 2's.
* **Wrong-count probes** on head's eraser, in the scratch copy (not committed):
  * First run on a shared CORPORATE prospect that holds 3 emails: one from the person, one from the other contact, and
    one from the other contact to the person.
    * The first run counts the person's 2 only (another person's mail is not counted on the first run).
    * The re-run counts all 3 (the conservative rule), never more than 3.
  * The other contact's own first run counts their 2 only. The person's erased state does not widen anyone else's scope.
  * Double counting: none.
    * Each `msg_email` row is one row under OR'd conditions.
    * `msg_unmatched` is unique per `(firm_id, email_id)`.
    * Only unfiled emails are counted through it now. An unfiled email is never also counted by the `filed_id` clause.
  * Firm scope: the `before` read has `firm_id = $1`, and the new JOIN is on `e.firm_id = u.firm_id`. Both stay inside
    this firm.

## Round-1 findings
* **I1 (re-run loses shared-prospect mail): partly fixed, still open on one path; see I1 below.** The re-run and new-request
  path that I1 and break M1 describe is fixed and tested.
* **Break M2 (resolved unmatched rows counted; counted twice): fixed.**
  * `eraser.ts:114-115` counts an unmatched row only while `e.filed_id IS NULL`.
  * Both directions are tested.
* **Break m1 (upper-case suggestion id): fixed** with `lower(u.suggestions::text)` (`eraser.ts:115`), and tested.
* **N1 (stale parameter comment): fixed** at `eraser.ts:70-71`.
* **N2 (weak one-rule check): fixed.** `messages.ts` may now name no front-office table or model at all.

## Is the conservative re-run rule safe? (`challenge.md`, question 1)
Yes, in the direction it leans:
* It only widens the count. It applies only after a record of the lineage was anonymised, so the first run stays exact.
* The cost is over-retention. Another contact's mail on that company prospect holds this person's request, and the note
  shows a count only, never the mail's content.
* It never under-counts on the paths it covers. That matches SA-11-28 (never a false COMPLETED).
* Choosing the exact rule (keep the address while mail is held) is rightly left to the Lead.

The one weak point is the marker that turns the rule on (below).

### I1 (Important, still open on one path): the "erased before" marker is lost when staff give the erased record a new address, so a new request reads ERASED while the person's shared-prospect mail is held
* **Where:** `api/src/front-office/erase/eraser.ts:189`. The marker is
  `family_name ~ '^Erased person [0-9]+$' AND email IS NULL`.
* **Bug class:** state that marks a past erasure is keyed on a column other code can rewrite. This is the same root cause
  as I1: the scope depends on `fo_person.email`.
* **How it happens:**
  * `people/edit.ts:122` (QA-779) lets staff set an email on any person they can see. Nothing guards an erased record.
  * Once the email is set, `email IS NULL` is false, so `$5` is false.
  * The new scope holds only the new address. Mail from the old address on the shared prospect is not counted.
* **Reproduced** (scratch copy, head eraser):
  * The person's address mails a shared CORPORATE prospect.
  * First request: `KEPT filed mail 1`.
  * The SQL equivalent of the staff edit then sets `email = 'pe.new.r2@example.com'`.
  * The new request reads `{"outcome":"ERASED","note":"Cleared: person 1."}`.
  * With no earlier marks on that request, this is a false COMPLETED while the email is still stored. That is the harm I1
    and break M1 describe, and it contradicts the PR's claim "a re-run or new request never reads NOTHING while
    shared-prospect mail is held".
* **Fix (root cause):**
  1. Add a failing test first: erase, then set a new email on the record, then a new request must read KEPT `filed mail 1`.
  2. Then key the marker on the anonymised name alone: drop `AND email IS NULL`. I tried this in the scratch copy. The
     suite plus my probes passed, 77/77. The edit path changes only email and phone, so the name marker survives it.
  3. If the Lead wants a marker that no edit can clear, use an earlier erasure order or mark for the lineage. That is a
     wider change, so ask the Lead in `challenge.md` rather than building it here.

Reviewer: Block d7a9852abb987617b59d91d8ced9ee9996cb18a8 (round 2: an open Important is a Block; the tech lead decides.
The fix is one clause plus one test, and could go to a diff-only check under `Lead allows round 3:`.)
## Round 3 (head 2ad1362cfa)

Reviewed commit: 2ad1362cfacff6d9fc3797636a961f5eacb3096b, under the Lead's line "Lead allows round 3 for PF-21m (#4934) and
PF-26u (#4937)" (4 Dec). Read only `git diff d7a9852abb..2ad1362cfa`. The only code change is 275fce24e1 (`eraser.ts`,
`tests/check_pf21d_fo_eraser.ts`); the rest is records. I did not run the suites: per the task, the builder's run stands
(`check_pf21d_fo_eraser` 84/84). No screen, so there is no journey to walk (journey score: not applicable). The PR is not
risky under REVIEW.md §5.

**Summary: 0 Important, 1 Nit, 0 Pre-existing** (P1 from round 1 and the breaker's R2-m1 and R2-m2 stay logged; I do not
repeat them).

### Round 2 I1 (breaker R2-M1): fixed, at the root cause
* **The fix:** `eraser.ts:190`. The "erased before" marker is now `family_name ~ '^Erased person [0-9]+$'` alone; the
  `AND email IS NULL` clause is gone.
* **Why the edit route cannot clear the marker:** `people/edit.ts:94-95` refuses every key except `email`, `phone` and
  `version`, so no edit can change the anonymised name.
* **The new test:** `tests/check_pf21d_fo_eraser.ts:489-497`. The steps:
  1. The person's address mails a shared corporate prospect.
  2. The first request is erased.
  3. Staff set a new email on the record.
  4. A new request must read `KEPT filed mail 1`.
* **The test fails without the fix (reasoned from the diff).** On d7a9852abb, the new email makes `email IS NULL` false,
  so `before` (`$5`) is false. `personMailScope` then holds only `mn.new.pf21m@…`. The corporate mail from
  `mn.pf21m@…` matches no clause, so `mn2` reads ERASED. That matches my round 2 reproduction. With the fix, `$5` is true,
  every email on the prospect is counted, and `mn2` reads 1. The first run (`mn1`) is unchanged: `before` is false there,
  and the scope still holds the original address.

### Does dropping the clause open a new path?
* **A record named "Erased person N" without an erasure:** a booking or a record created by staff can carry that family
  name. Before the fix, such a record also needed a null email to turn the marker on. Now any such record turns it on.
  This widens the breaker's R2-m1 (I do not repeat it). It only widens the count toward HELD. It never gives a false
  COMPLETED (SA-11-28), and the note gives a count only, never the content. It is not Important.
* **Re-runs:** the marker was already true on a re-run. A re-run reads the same as in round 2.
* **Merged records:** `ids` already spans the lineage, so a merged-away record that was anonymised turns the rule on. That
  is the same as R2-m1.
* **Firm scope:** unchanged (`firm_id = $1`).
* **Regression:** none found. The `person` UPDATEs (`eraser.ts:30-40`) and the other classes are not in this diff.

### N1 (Nit): the comment still names the old condition
* **Where:** `eraser.ts:110`.
* **Bug class:** stale comment.
* **What is wrong:** the comment says "(fo_person.email is null)" as the reason the rule applies, but the condition is now
  the anonymised name alone.
* **Fix:** reword it to "the record carries the anonymised name (its addresses were cleared then; staff may add a new
  one)".

Reviewer: Approve 2ad1362cfacff6d9fc3797636a961f5eacb3096b (round 3, diff only; no open Important. The tech lead's
round-2 Block on I1 is closed by 275fce24e1.)
