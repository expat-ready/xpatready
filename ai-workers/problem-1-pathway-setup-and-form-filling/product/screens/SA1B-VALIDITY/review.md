# SA1B-VALIDITY: review, round 1

Reviewer (fresh context, no earlier round). Commit reviewed: `f35ca87ea213e6ddd7abfdbe9884adf8fb01622f`, branch `claude/runtime-validity`, diff `origin/main...f35ca87ea2` (18 files).
Checked against: the backlog row SA1B-VALIDITY (document validity against the filing date and the stay) as changed by the tech lead's ruling (Lead 7, 13 Dec), root `REVIEW.md` and its judgement rules.
**This PR is risky** (REVIEW.md §5): it adds a schema migration (`20261213160000_shared__sa1b_validity`). Each Important finding below must be fixed, or resolved with a one-line reason that is accepted, before Approve.

**2 Important, 3 Nit, 0 Pre-existing**

## What I ran (isolated copy `revvalid` on :4434, `--ttl 60`, stopped afterwards)
* `tests/check_sa1b_validity.ts`: **42/42**. `check_csd5_flags.ts`: 41/41. `check_csd5_flags_browser.ts`: 40/40. `check_csd5c_type_defaults.ts`: 24/24. These are CS-D7, the document expiry flags, and CS-D7c, the type defaults. They match the builder's numbers.
* Break-it pass, my own script. Three POSTs of the target date at the same moment returned 200, 409 and 409, with one audit line. Another firm's representative got 404 on GET. A client got 403. An extra key, a date before 2000 and an empty body each got 400.
* Journey test (API level, no screen changed): **8/10**, passes with no criterion at 0. Report: `screens/SA1B-VALIDITY/journey-test-reviewer-2026-12-13.md`.

## What holds
* The ruling's data model is followed. `document_type.expiry_reference` (SUBMISSION or END_OF_STAY, checked in SQL) is set through the existing type-defaults second-person approval and must be cited. A published row without its words is refused by the API and by the database (`document_type_expiry_reference_cited_check`).
* `filing.target_filing_on` is set by staff, audited, refused under a race (conditional `updateMany`) and read-only once the filing is submitted.
* At submission the result goes into `filing_record.filed_facts` as one `{ validity }` entry, and the forms' entries are unchanged.
* The migration only adds nullable columns, which is safe. The release snapshot stays byte-identical when no type sets a reference day (`engine/snapshot.ts` `typeDefaults`).
* The warnings never block. A document that has already expired is not warned about twice: the new check defers to CS-D7's "Expired on".
* The uncited stay rule says "Sample:", and the compliance-trace row IRCC-P3-12 and the ASSUMPTIONS row C13 record why.

## Findings

**1. Important: the check runs per person, but the row requires it per filing (bug class: wrong key, nondeterministic read).**
* `api/src/document-validity.ts:66-69` (`filingsBySubject`) keeps the first filing found for each person (`if (!out.has(s))`). The query has no `orderBy`, so which filing is first is up to Postgres.
* `api/src/case-document-flags.ts:107-108` reads that single filing per subject.
* `api/src/case-prepare.ts:688` then puts the warning on every document item keyed `${subject}|${type}`, whatever each item's `d.filing` is.
* Result: a person on more than one filing of the current stage gets one filing's target date checked and shown on all of their filings. Examples are a person whose line adds a filing (M3-S2, "an accompanying child who will study: their own study permit application") and the owner of a co-filed application.
* This breaks the row's "(2) the check runs per filing against the ... target filing date".
* The test only covers one filing per person (stand-in `filingOf: () => …`).
* **Fix:** compute the validity warnings per (filing, subject) using the item's own `d.filing`, for example by passing the filing id into `filingOf` and keying by `${filing}|${subject}|${type}`. Add a pass and a fail for one person on two filings with different target dates.

**2. Important: the passport-against-end-of-stay warning (SA-1B-156) cannot fire on a real case, and the ruling's Sample questions are not delivered (bug class: claim the tests do not prove).**
* The ruling says: "Sample questions cover the requested end of stay for work permit, study permit and visitor record filings, labelled Sample".
* No release asks `case.requested_stay_end`.
* Readiness reads the end of stay from `clean` (`case-prepare.ts:170`, `684`), which keeps only answers that `checkValue` accepts. An answer to a question that is not in the release gets "This question is not in the release the case works from" (`engine/runtime/case.ts:225`) and is dropped. So `requestedEnd` is always null on a real case.
* The only proof of (3) is the pure function and a stand-in database (`tests/check_sa1b_validity.ts:428`). The case run checks only the "none" path (`:512`).
* `qa/built/SA1B-VALIDITY.md` nevertheless states the warning as built.
* The builder disclosed that the sample loader's rule-fact door takes only yes/no facts. That explains the gap but does not close it.
* **Fix (either):**
  * (a) Add the Sample question to the work-permit and study-permit packs through the library's own question path. Prove it end to end on wp.family: answer 1 Sep with a passport ending 1 Jun gives one "Sample:" warning, and 1 May gives none.
  * (b) Get a written Lead line accepting the split to a follow-up row. Name it here, and reword the qa/built line to say the stay warning waits for that question.
* On this risky PR, (b) counts only with the Lead's line.

**3. Nit: the test's usage line cannot be followed as written (bug class: stale instructions).**
* `tests/check_sa1b_validity.ts:8` names port 4431, which is reserved.
* Plain `tsx` from the prototype folder fails with "Parameter decorators only work when experimental decorators are enabled". It ran with `npx tsx --tsconfig api/tsconfig.json` from `studio/`.
* **Fix:** use a free port and give a command that runs.

**4. Nit: leaving `expiry_reference` out of a defaults proposal clears it (bug class: optional field means clear).**
* At `api/src/document-type-defaults.ts:44` and `:103`, `expiry_reference` is `.optional()` and an omitted value becomes `null`.
* So an existing caller that re-proposes a type's other defaults without the new key (CS-D7c's tests, `tests/journeys/j_70.ts`) proposes removing an approved, cited reference day.
* The second person sees the change in words, so this is not silent, but it is easy to approve by mistake.
* **Fix:** treat an omitted key as "keep the current value", or make the key required like the four other defaults.

**5. Nit: readiness and the submission record read the end of stay from different answer sets (bug class: inconsistent read).**
* `api/src/submission.ts:168` uses the raw `answers`, while readiness uses `clean` (finding 2).
* As a result, an answer that fails the release's checks is ignored on screen but used in the record.
* **Fix:** use the same filtered answers in both places.

## Questions (work left out, for the Lead to row)
* The visitor record: no combination exists in the sample library, so `samples/stay-validity.json` lists none. Who adds it once one is configured?
* An added filing (M3-S2) has its own kind, for example a study permit on a work-permit case. The stay wording takes the word from the case's combination ("work permit"), because the filing stores only the case's combination key. Does it need a per-filing kind?
* The IRCC citation for the stay rule (IRCC-P3-12) is still missing. It is a Mac task, because canada.ca cannot be reached from the cloud.
* There is no screen for staff to set the target filing date (API only, as the row allows). Which screen row will add it?
* The row line still reads "no migration expected ... S (0.5)", while the ruling accepted M and one migration. The backlog row should be brought in line with the ruling.

Reviewer: Changes f35ca87ea213e6ddd7abfdbe9884adf8fb01622f
