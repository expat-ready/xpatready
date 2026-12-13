# SA1B-VALIDITY: break report (adversarial pass)

This pass covers branch `claude/runtime-validity` at commit `f35ca87ea2`. It ran on 13 Dec 2026 against an isolated copy `brkval` on port 4436 (`isolated.sh … start --ttl 60`). The copy was stopped afterwards and its database dropped. Scope is the backlog row (BACKLOG.md:1641): (1) a type's reference day, (2) the check against the filing's target filing date and again at submission, (3) the passport checked against the requested end of stay, never a block. Codes used: CS-D7 (document flag warnings: expired, too old, translation), R1.70 (expiry flags), SA-1B-22/-155/-156 (the team's validity requirements), P-170 (official values cited or marked Sample), C6.17 (a write on an ended stage is refused).

First, `tests/check_sa1b_validity.ts` passed 42/42 on the copy, and `tests/check_csd5_flags.ts` (CS-D7) passed 41/41 unchanged.

## Findings

**I1 (Important): the stay check (3) can never fire on any case in this build.**
- What the code does: `samples/stay-validity.json:4` names the fact `case.requested_stay_end`, and `requestedEndOf` (`api/src/document-validity.ts:75`) reads only that fact.
- No such fact exists. `select canonical_field_key from canonical_field where canonical_field_key like '%stay%'` returns nothing after `/demo/load`. No pack asks it, and the sample loader cannot add it (the JSON's own "about" says so).
- The only proof of SA-1B-156 is therefore the pure function (Part 1 of the test). The live check (Part 2) proves only the "no warning" side.
- The pack already asks a date that could serve. IMM 1295 (the work-permit form in wp.family) maps "Details of intended work … To" to `person.intended_employment_end_date` (`form_field_map`, data path `…DetailsOfWorkCont…ToDate`). The JSON says "no form line … asks the end of the stay as one date", which this contradicts.
- The row allows "a Sample question named in the PR", but none was added, so (3) is unreachable code. The founder or Lead should decide whether that is acceptable.
- Reproduce: load the fixture, then run the query above. Readiness on any wp.family case never carries "requested end of stay".

**I2 (Important): two sessions setting the target filing date: the later save silently overwrites the earlier one.**
- The STANDARDS.md:27 [M] rule asks for a version column, and a stale save answered 409.
- `POST …/target-filing-date` takes no version from the caller. Its guarded update (`document-validity.ts:126`) compares against the value read in the same request, so it only catches races within the same millisecond.
- Reproduce:
  1. Sessions A and B both GET the date (null).
  2. A posts 2027-01-20, which returns 200.
  3. B posts 2027-02-10, which returns 200 and replaces A's date with no 409.
- What did hold: 10 parallel POSTs gave 1×200 and 9×409, with one audit line each for the writes that succeeded.
- Compare the CS-D7 flags route on the same kind of record, which requires `version` (`case-document-flags.ts:125`).

**I3 (Important): a defaults proposal that omits `expiry_reference` silently clears an approved, cited reference day.**
- `expiry_reference` is `.optional()` (`document-type-defaults.ts:44`). Omitting it becomes `null` (`:103`). The four older fields are required-nullable, so they cannot be dropped by omission.
- Reproduce: with Proof of fee payment at SUBMISSION, POST its defaults with only `max_age_days: 180` changed and the body as documented before this branch. The result is 201 WAITING, label "…; no older than 180 days". The stored `after` has `"expiry_reference": null`.
- The rule disappears with nothing in the label saying it was removed. Only the before/after words differ, by a missing clause.
- Either omission should keep the current value, or the field should be required like the others.

**I4 (Important): the migration has no recorded rollback.**
- STANDARDS.md:34 [M] asks for "recorded rollback". `prisma/migrations/20261213160000_shared__sa1b_validity/` holds only `migration.sql`.
- Every migration since 12 Dec has a `rollback.sql`, 82 in all.
- The row also said "no migration expected". The Lead was told a migration exists; this finding is only about the missing rollback.

**N1 (Nit): a reference day can be approved on a type marked "no expiry date".**
- POSTing `has_expiry:false, expiry_reference:"END_OF_STAY"` returns 201 with the label "no expiry date; expiry checked against the requested end of stay". The rules contradict each other, and nothing refuses them.

**N2 (Nit): the target date can be written on a filing whose stage has ended.**
- `FilingTargets.set` checks `active` and `SUBMITTED` only, not `stage.state = CURRENT` (`document-validity.ts:115-126`).
- Readiness ignores such a filing (`filingsBySubject` reads CURRENT only), so the write is audited but has no effect. C6.17 refuses writes on an ended stage elsewhere.
- A target date of 2000-01-01, decades in the past, is accepted (200). It is harmless, but the "real date" check allows it.

**N3 (Nit): readiness and the submission record check different sets of people.**
- `filingsBySubject` maps a filing's owner (`f.subjectId`) as well as its applying applicants. `submittedValidity` takes the applying applicants only (`submission.ts:169`).
- The record also reads the requested end from raw `answers` (`submission.ts:168`), while readiness reads the checked `clean` answers (`case-prepare.ts:684`).
- In practice this does nothing today (see I1), but the two checks can disagree.

**N4 (Nit): the readiness line names the document twice.**
- The validity words start with the type name, and readiness prefixes `${person}: ${label}:`. Seen live:
  - "Sample Spouse W: Passport or travel document information page photocopy: Passport or travel document information page photocopy ends on 2027-01-02, before the target filing date 2027-01-12 …"
- CS-D7's own lines start "Expired on …" with no name.

**N5 (Nit): moving the target date re-opens a warning staff already passed.**
- The key carries the date (`validity|filing|<doc>|<exp>|<on>`, `document-validity.ts:62`). Each date move therefore needs a fresh pass-with-reason before Ready to file.
- This may be intended, since a new date is a new fact, but it is not stated.

**N6 (Nit): the record's `{ validity }` entry is written but never read or shown.**
- There is no API read or screen for it, and the person export drops `filed_facts`.
- The row asks only that it be "kept", which holds. Being visible to staff is for the Lead to decide.

**N7 (Nit): the submission reads documents outside the lock.**
- Documents are read before the transaction (`submission.ts:167`), and their flags are not part of the version or answers check.
- An expiry changed in the same moment as "Record the submission" can be recorded stale.

## What held
- **Roles:**
  - Client A, Client B, configuration author, approver and content reviewer: GET and POST both 403 `staff_only`.
  - Another firm's representative (user-S): 404 "No such filing" on both, so the filing's existence is not revealed.
  - No actor, or an unknown one: 401.
  - The firm's own admin and representative: 200.
- **Malformed ids:** `abc`, a trailing `%20`, `../../cases`, the all-zero UUID and `' or 1=1--` all return 404. An upper-case UUID is accepted (200).
- **Malformed bodies:** these all return 400 with plain words: `{}`, `""`, a number, `2027-1-5`, 1999, 2201, `2027-02-30`, an ISO date-time, an extra key, an array, non-JSON, full-width digits. `null` clears the date (200).
- **Read-only:**
  - A submitted filing returns 409.
  - An inactive filing returns 409.
  - Setting the same value again returns 200 with no audit line.
- **Date set vs submission race:** both writes are conditional row updates on the filing. Submission needs READY_TO_FILE and the date set needs not SUBMITTED, so whichever lands second loses. The record uses `submitted_on`, never the target date.
- **Readiness per filing:** live, a spouse's passport ending 2027-01-02 was flagged against the spouse's filing date of 2027-01-12. The principal, whose filing had no date, got nothing. The validity line is a warning (`document_flag`), passed with a reason like CS-D7's, never in `blocks`.
- **`filed_facts` readers** (`submission-record.ts:73`, `case-prepare.ts:270`, the exporter's drop, the tests' SQL) all skip an entry with no `item`. No reader chokes on `{ validity }`.
- **Release fingerprints:** `buildSnapshot` was run for all 6 combinations, published and draft, with main's `engine/snapshot.ts` and with this branch's, on the same database. With no reference set, all 12 hashes are byte-identical. With references set, only wp.family (whose types carry them) differs.
- **The citation rule in SQL:**
  - A PUBLISHED row with a reference and a blank or whitespace-only quote: refused.
  - Lower-case `submission`: refused.
  - A SUPERSEDED row given a reference with no citation: refused.
  - DRAFT: allowed.
  - Same shape as `document_type_defaults_cited_check`.
- **P-170:** the stay warning reads "Sample: …" while `citation` is null. compliance-trace row IRCC-P3-12 and ASSUMPTIONS C13 are present.

Verdict: Changes
