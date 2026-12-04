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
