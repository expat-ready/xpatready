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

---

# SA1B-VALIDITY: review, round 2 (diff only)

Commit reviewed: `5e3d92e3885042a62cba983359d3554648fb87d2`. I read only `git diff f35ca87ea2..5e3d92e388` (REVIEW.md round 2, P-277). This PR is still risky because of the migration (REVIEW.md §5, LR-133).

**1 Important, 1 Nit, 0 Pre-existing** (new in this round; numbering continues from round 1)

## What I ran
* The builder's log at `5e3d92e388`: `tests/check_sa1b_validity.ts` passed **50/50** on a fresh isolated copy. It now includes the end-to-end stay pass and fail on wp.family, two filings for one person, the `seen` 409 and N1.
* On the builder's isolated copy (:4436, db `xr_studio_runtime_valid`), I ran `/demo/reset` and then `/demo/load {"sample":"configured"}` (saved AI answers, US$0, 161 s). I then read which stay fact each combination's release carries:

  | Combination | `person.intended_employment_end_date` | `case.intended_employment_end_date` | `case.study_end_date` |
  |---|---|---|---|
  | sp.outside v1, v2 | no | yes | yes |
  | wp.lmia_inside v1 | **no** | **yes** | no |
  | vv.single, fs.spouse, pnp.express_entry | no | no | no |

  On the plain `/demo/load`, wp.family carries `person.intended_employment_end_date`. `tests/fixtures/bk16/other-combinations-main.json` (main's wp.lmia_inside release) agrees: its fact is `case.intended_employment_end_date`. The copy was left loaded with the configured checkpoint.

## Round-1 findings
| # | Round 1 | Now | Where |
|---|---|---|---|
| 1 | Important: the check ran per person, not per filing | **Fixed.** `filingsOfCase` is ordered and returns every filing with its people. Warnings are kept under `filingKey(filing, subject, type)`, and readiness reads each item's own `d.filing`. A two-filing pass and fail was added. | `api/src/document-validity.ts:69-74`, `api/src/case-document-flags.ts:106-113`, `api/src/case-prepare.ts:683-688`, `tests/check_sa1b_validity.ts` "review I1" |
| 2 | Important: the stay warning (SA-1B-156) could not fire on a real case | **Fixed for wp.family and sp.outside**, proven end to end on wp.family. An end of intended work at +500 days gives one "Sample:" warning, and +300 days gives none. **Not fixed for wp.lmia_inside**: see new finding 6. | `samples/stay-validity.json`, `api/src/document-validity.ts:78-83`, test "SA-1B-156 pass (on the case)" |
| 3 | Nit: the test's usage line could not be run | **Fixed.** It now uses port 4436 and the form `run-suites.sh` documents at line 39. The runner adds `--tsconfig` itself (line 159). | `tests/check_sa1b_validity.ts:8` |
| 4 | Nit: omitting `expiry_reference` cleared it (break I3) | **Fixed.** An omitted key keeps the type's own value, and `null` still clears it. Tested after the release. | `api/src/document-type-defaults.ts:107` |
| 5 | Nit: readiness and the record read different answer sets (break N3) | **Fixed.** Both use the answers that pass `checkValue` and the same `filingsOfCase`. | `api/src/submission.ts:170-175`, `api/src/case-prepare.ts:170` |
| Break I2 | A stale save overwrote the target date in silence | **Fixed.** `seen` is required (400 without it), and a stale `seen` returns 409 naming the current date. The conditional update is kept. | `api/src/document-validity.ts:105`, `:136` |
| Break I4 | The migration had no rollback | **Fixed.** It drops exactly the two checks and two columns `migration.sql` adds, plus the migration row, in one transaction. | `prisma/migrations/20261213160000_shared__sa1b_validity/rollback.sql` |
| Break N1 | A reference day was allowed with `has_expiry=false` | **Fixed.** Refused with 400 (tested). | `api/src/document-type-defaults.ts:109` |
| Break N2 | A target date could be written on an ended stage | **Fixed.** The filing is read-only when its stage is not CURRENT. | `api/src/document-validity.ts:123` |

**Break N4–N7 left with reasons: accepted.**
* N4: the document name shown twice is wording only, and there is no screen.
* N5: a moved date is a new fact, so a new pass is expected.
* N6: the row asks only that the result be "kept".
* N7: reading documents outside the lock matches the submission's existing reads, and the entry never blocks.
* All four are for the Lead to row if wanted.

**The builder's deviation (pack facts instead of new Sample questions): accepted.** The row's own touch line says "a filing fact the pack already asks where it exists; else a Sample question". The ruling's Sample questions were only the fallback. The table is labelled Sample and the reading is marked for the expert. This holds only where the named fact really is in the pack (finding 6).

**Removing the compliance-trace IRCC-P3-12 and ASSUMPTIONS C13 rows: accepted.**
* ASSUMPTIONS.md says "Owner: the Lead".
* P-314 applies only to STATE, RULES, DECISIONS and BACKLOG. Even so, routing rows through the Lead is the safer reading.
* The warning still begins "Sample:", and the table's `status` says it is not cited (tested).
* Condition: the PR body must carry both proposed rows under "Rows for the Lead". No PR is open for the branch yet, so I could not check this.

## New findings

**6. Important: the wp.lmia_inside stay check reads a fact its pack does not ask, so it never fires (bug class: wrong data key; a claim the tests do not prove).**
* `samples/stay-validity.json:9-11` maps wp.lmia_inside to `person.intended_employment_end_date`. That combination's release asks `case.intended_employment_end_date`, once per case (live table above, and `tests/fixtures/bk16/other-combinations-main.json`).
* `stayOf` (`api/src/document-validity.ts:78-83`) therefore reads the filing owner's `person.` answer. That answer cannot exist: `clean` drops an answer to a question that is not in the release.
* So a wp.lmia_inside passport is never checked against the end of stay. Yet `qa/built/SA1B-VALIDITY.md` and the table say work permit filings are.
* The test checks only wp.family end to end. Its data check asserts only the wp.family fact.
* Root cause: the fact for each combination was copied from wp.family instead of being read from that combination's release.
* **Fix:**
  * Set wp.lmia_inside's fact to `case.intended_employment_end_date`. `stayOf` already reads a `case.` fact from the application.
  * Add a check that every fact in the table is one its combination's release (or library pack) asks, on the configured checkpoint, so the next mismatch fails.
  * `sp.student`, which has no forms on the plain load, should pass the same check or come out of the table.

**7. Nit: the submission record now checks people who are only declared on a filing (bug class: widened filter).**
* `filingsOfCase` (`api/src/document-validity.ts:71`) dropped round 1's `mode === "applying"` filter, so `subjects` includes `declared_only` applicants (C11.12: named, not accompanying).
* Readiness never shows these warnings, because there is no document item for that person on that filing.
* `submittedValidity` (`api/src/submission.ts:175`) does write them into the filing's `{ validity }` entry. A non-accompanying spouse's passport can then be recorded as a warning on the principal's filing, and readiness and the record differ again.
* **Fix:** keep `owner` plus the `applying` applicants in `subjects`.

## Journey test (reviewer, round 2)
Still **8/10**. Journey 4 (passport against the end of stay) now works on a real wp.family case, which raises "Task completed" to 1. "Trust and sources" goes down to ½: the compliance-trace and ASSUMPTIONS rows are now only proposals, and the PR is not open. See the round-2 note in `journey-test-reviewer-2026-12-13.md`.

## Verdict
* Every round-1 Important (1, 2) and every break Important (I2, I3, I4) is fixed.
* Finding 6 is open, so on this risky PR the verdict is Block. The builder fixes 6 (a one-line data change plus the data check); 7 is a Nit. If a round 3 is needed it requires the tech lead's `Lead allows round 3:` line. Otherwise the tech lead decides on 6.

Verdict: Changes 5e3d92e3885042a62cba983359d3554648fb87d2

---

# SA1B-VALIDITY: review, round 3 (diff only)

Commit reviewed: `abc4015a39508105151ac2d129fbcf5c900fa333`. Round 3 was allowed by the founder ("yes, round 3. One test run on abc4015a39, then the reviewer re-checks finding 6"). I read only `git diff a2ffa8b46d..abc4015a39`: `samples/stay-validity.json`, `api/src/document-validity.ts` and `tests/check_sa1b_validity.ts`. This PR is still risky because of the migration (REVIEW.md §5, LR-133).

**0 Important, 1 Nit, 0 Pre-existing** (new in this round; numbering continues from round 2)

## What I ran
* **The builder's single allowed run at `abc4015a39`:** `tests/check_sa1b_validity.ts` on a fresh isolated copy passed **53/53** (log `/tmp/claude-0/s/561132135370/scratchpad/run6.log`). The three new checks passed:
  * the data check against the captures: wp.family `person.` true, wp.lmia_inside `case.` true;
  * the declared-only check: subjects `["S1","S2"]`;
  * the released-combination check, which covered only `wp.family` on the plain load.
  
  I did not run the test file again.
* **End to end on wp.lmia_inside, on the builder's copy (:4436, db `xr_studio_runtime_valid`).** Probe script: `/tmp/claude-0/s/561132135370/scratchpad/r3/probe_lmia.mts`, rules only, US$0.
  * Setup:
    * I ran `/demo/reset` and `/demo/load {"sample":"configured"}` (201).
    * I approved the passport's `END_OF_STAY` default through the second person, then submitted, signed off and approved a new wp.lmia_inside release (201).
    * I opened a case with one principal and uploaded a passport ending at +400 days.
  * Results:
    * With no end of intended work answered, there was no stay warning.
    * I answered `case.intended_employment_end_date` = +500 days on the case's own subject (200). Readiness then showed exactly one warning: "Sample: Passport or travel document information page photocopy ends on 2028-01-18, before the requested end of stay on 2028-04-27: a work permit is not normally given past the passport's expiry. ... Nothing is blocked."
    * At +300 days there was no stay warning.
* **Every fact in the table, checked against the configured checkpoint's releases** (`/tmp/claude-0/s/561132135370/scratchpad/r3/facts.mts`):
  * wp.lmia_inside: 2 releases, both carry the fact.
  * sp.outside: 2 releases, both carry `case.study_end_date`.
  * wp.family and sp.student: no release on that checkpoint.
* The copy is left loaded with the configured checkpoint, plus my wp.lmia_inside release and case.

## Round-2 findings
| # | Round 2 | Now | Where |
|---|---|---|---|
| 6 | Important: the wp.lmia_inside stay check read a fact its pack does not ask, so it never fired | **Fixed (root cause).** The table now names the fact the combination's release asks, and `stayOf` reads a `case.` fact from the application's subject. Proven end to end above (pass at +500, fail at +300). sp.student, which the plain sample setup does not configure to ask an end of study, came out of the table as finding 6 allowed. A frozen-capture check (Part 1) and a released-on-copy check (Part 2) now guard the work-permit facts. | `samples/stay-validity.json:9-12`, `api/src/document-validity.ts:78-83`, `tests/check_sa1b_validity.ts:79-83`, `:125-126` |
| 7 | Nit: declared-only people were checked on the submission record | **Fixed.** `subjects` is the owner plus applicants with `mode === "applying"`. That matches readiness and the other `applying` filters (`submission.ts:130`, `case-prepare.ts:190`). The owner is always kept. A pure pass/fail was added. | `api/src/document-validity.ts:71-72`, `tests/check_sa1b_validity.ts:84-86` |

The fix commit breaks nothing I can find:
* `filingsOfCase` only adds `mode` to its select.
* The `about` text in the table matches its entries.
* The bk16 capture names `case.intended_employment_end_date` only under its `wp.lmia_inside` key (3 times, 0 in the other combinations). So the Part-1 `includes` cannot pass on another combination's fact today.

## New findings

**8. Nit: no automated check covers sp.outside's stay fact (bug class: a check narrower than its claim).**
* Part 1 (`tests/check_sa1b_validity.ts:81`) has captures for the two work-permit rows only.
* Part 2 (`:125`) checks only the combinations released on the plain load, which is wp.family alone.
* So if someone edits `sp.outside`'s fact in `samples/stay-validity.json:13-15`, nothing fails. Today the fact is right: I confirmed it on both configured releases above.
* Part 1 also searches the whole bk16 file rather than the combination's own key.
* **Fix:**
  * Add an sp.outside capture (or read the bk16-style capture under each combination's key) and loop over every row of the table, not a hand-written list.
  * Or let the configured-checkpoint suite run the Part-2 check.

## Not checked (scope)
* The round-2 condition that the PR body carries the IRCC-P3-12 and C13 rows under "Rows for the Lead" still applies. I did not look for a PR in this round, because GitHub was outside this review's allowed actions.

## Journey test (reviewer, round 3)
**8/10, unchanged.** Journey 4 (passport against the end of stay) now works on wp.lmia_inside as well as wp.family, so "Task completed" stays at 1 with no exception left. "Trust and sources" stays ½ until the PR carries the two proposed rows. See the round-3 note in `journey-test-reviewer-2026-12-13.md`.

## Verdict
* Finding 6 (the last open Important) is fixed at its root cause and proven end to end.
* Nit 7 is fixed.
* Nit 8 is optional.
* Every Important from rounds 1–2 and the break report is now fixed, so the LR-133 condition for a risky PR is met. No Important is open.

Verdict: Approve abc4015a39508105151ac2d129fbcf5c900fa333

---

# SA1B-VALIDITY: review, round 4 (diff only)

Commit reviewed: `75bbf158f00f0704c20468c2071a4a825b98fa18`. This is a push after round 3's Approve (`abc4015a39`), so I read only the diff since then (REVIEW.md §6):
* `8c6a8d4ada`: review files only.
* `ec7445c889`: a merge of main, read as `git diff 8c6a8d4ada ec7445c889`.
* `75bbf158f0`: comment-only, read as `git show`.

The head is now `be91686f71`, which adds only `qa/reviews/claude-runtime-validity.pr-body.md` (a record). Its app code is the same as `75bbf158f0`. The PR is still risky because of the migration (§5, LR-133: a risky PR must have every Important fixed or resolved before Approve).

**0 Important, 2 Nit, 0 Pre-existing** (numbering continues from round 3)

## What I ran
* `check_sa1b_validity.ts` passed **53/53** once, on my own isolated copy `rv4` (:4441), with the working tree at `75bbf158f0`'s app code. The copy is now stopped. Log: `/tmp/claude-0/s/204713551732/scratchpad/rv4-test.log`.
* `utc-day-check.py`:
  * on `ec7445c889..75bbf158f0`: ok, exit 0;
  * on the merge alone: exit 0;
  * on the branch range `e57e8e959a..75bbf158f0`: ok, exit 0.

## (a) Are the two `utc-day:` reasons true?
* **`day()` (`api/src/document-validity.ts:31`): true. It is never called on the clock.** Every call site:
  * `:72`, `:124` and `:136` pass `Filing.targetFilingOn` (`@db.Date`, `prisma/schema/filings.prisma:64`);
  * `:94` passes `CaseDocument.expiresOn` (`@db.Date`, `prisma/schema/evidence.prisma:89`), selected at `submission.ts:169`;
  * `:32` (`realDay`) passes `new Date(\`${x}T00:00:00Z\`)`, a UTC midnight built from a checked `YYYY-MM-DD` string. That is also correct, but it is not a column (Nit 9).
  * `day` is not exported. No `day(new Date())`, `day(now)` or `day(clock.now())` exists in the file.
* **`checkedOn` (`api/src/submission.ts:170`): true as written.**
  * Its only use is `submittedValidity(..., { checkedOn })` (`:175`), which writes it to `validity.checked_on` (`document-validity.ts:97`) inside `filedFacts`.
  * Nothing in `api/`, `engine/`, `contracts/` or `web/src` reads `checked_on`.
  * Every comparison uses `at.submittedOn` (`document-validity.ts:94`).
  * It also matches the UTC "today" that readiness itself uses for this check (`case-document-flags.ts:99`). Switching only `checkedOn` to the firm's day would make the record and readiness disagree.
  * So it is not a "today" that decides anything, and the comment holds. The remaining risk is only in how a person reads it (Nit 10).

## (b) Does the merge change anything this branch relies on?
**No.**
* Main and this branch both touch only two files: `engine/snapshot.ts` and `engine/validate.ts`. In both, main's hunks are separate from this branch's code:
  * **`engine/snapshot.ts`:** main changes `formEditions` (online-only filing, around `:204-212`). It does not touch `SnapTypeDefaults` or `typeDefaults` (`:226`).
  * **`engine/validate.ts`:** main changes `diff()`: the placement labels (QA-410) and the online-only form line (CS-98r-2). It does not touch `defaultsLine`/`REF_W` (`:519-525`) or the document-type change line (`:438`).
* These imports have unchanged signatures:
  * `checkValue`, `caseView`, `knownOf`, `optionsOf` and `isClientField` (`engine/runtime/case.ts`: only the person ranking changes internally);
  * `acceptsOf` (main only adds `onlineSystemWords`);
  * `pdfMapInUse` and `formsWithoutFieldMap` (one extra filter, same shape);
  * `CaseActorGuard` and `checkedCaseFile` (`case-checklist.ts`: only `addOther` reorders).
* The merge does not touch these at all: `core.ts`, `runtime.ts`, `contracts/{forms,documents,runtime}.ts`, `engine/runtime/{forms,submission-record}.ts`, `api/src/submission-record.ts`, `library-items.ts`.
* **Migrations:** main adds `20261213140100_forms__cs98r2_online_account` and `20261213150100_cases__sa1b_keydates_decision`. The second adds `case_milestone.decision_id` and touches no table this branch uses. `20261213160000_shared__sa1b_validity` is still the newest.

## New findings
**9. Nit: the `day()` reason is narrower than its use (bug class: comment narrower than its use).**
* `document-validity.ts:31` says the helper is applied "only to @db.Date columns", but `:32` (`realDay`) also calls it on a UTC midnight it builds itself.
* **Fix:** add "and realDay's own `T00:00:00Z` parse" to the reason.

**10. Nit: `checked_on` is a bare UTC day beside the firm's `submitted_on` (bug class: date without its zone).**
* `submission.ts:170` and `document-validity.ts:97`: a filing recorded in the firm's evening (Toronto) is stored with `checked_on` one day after `submitted_on`. Anyone reading the record would take that as a later check.
* Nothing compares it, so this is not a bug today.
* **Fix:** store the instant (`checked_at: new Date().toISOString()`), or name the field `checked_on_utc`. Either way, the `utc-day` comment is no longer needed.

## Questions (named, not findings)
* **Rounds:** REVIEW.md §6 needs the tech lead's written line for a review after round 2, and this is round 4. I found no `Lead allows round 4:` line in the row's files. Round 3 rested on the founder's own words. The builder or the tech lead records the line on the PR, or the tech lead treats this check as needing none. The merge alone would keep the approval under §6, but `75bbf158f0` edits PR files.
* **Rows:** round 2's condition is now met in the PR body. `be91686f71` carries the C13 and IRCC-P3-12 rows under "Rows for the Lead".

## Journey test (reviewer, round 4)
**8/10, unchanged.** The only app-code change is two comments, and the row test still passes 53/53. "Trust and sources" stays at ½ until the PR is open with its rows. See the round-4 note in `journey-test-reviewer-2026-12-13.md`.

## Verdict
* Both `utc-day:` reasons are true. The merge changes nothing this branch relies on.
* No Important is open from any round, so the LR-133 condition still holds. Nits 9 and 10 are optional.
* This verdict covers `75bbf158f0` and the records-only `be91686f71` above it.

Verdict: Approve 75bbf158f00f0704c20468c2071a4a825b98fa18

---

# SA1B-VALIDITY: review, round 5 (diff only)

Commit reviewed: `4ea8e784d19bb7da7b2007c953460a193b583330`. I read only `75bbf158f0..4ea8e784d1` (REVIEW.md §6). The tech lead asked for this review in PR comment 7707004598, so that comment is the written line for this round. The PR is still risky because it has a migration (§5, LR-133).
* `29049dbbc9`: a merge of origin/main. Main's own side is `git diff 4874715276 29049dbbc9^2`.
* `4fcf6a0c60`: the rename to `20261214170000_shared__sa1b_validity`.
* `4ea8e784d1`: rollback.sql names the new folder. This was left out of `4fcf6a0c60`.
* `e7d4c26262`, `070c3a6b3e`, `a489ed078f`: records only.

**1 Important (fixed at head), 1 Nit, 0 Pre-existing** (numbering continues from round 4)

## What I ran
* `check_sa1b_validity.ts`: **53/53**, once, on my own copy rv5 (:4443), with the working tree's app code at `4ea8e784d1`. The copy is stopped. Log: `/tmp/claude-0/s/204713551732/scratchpad/rv5-test.log`.
* `migration-slots.py check origin/main..4ea8e784d1` after a fresh fetch: `PASS ... 1 new migration(s) against main's newest 20261214055200`.

## (a) Is the rename complete?
**Yes, at `4ea8e784d1`.**
* `migration.sql` is a 100 % rename (`git diff -M --summary 75bbf158f0 4ea8e784d1`), so its SQL is unchanged.
* `rollback.sql` changes only in its header and its `DELETE FROM "_prisma_migrations"` line. Both name `20261214170000_shared__sa1b_validity`.
* `git grep 20261213160000 4ea8e784d1` finds the old stamp only in records: `break-report.md:34`, review files and the PR records. No code, test, row card or schema file names it.

## (b) Is the stamp after every migration on main?
**Yes.**
* After `git fetch`, main's newest migration is `20261214055200_cases__ag18_case`. `20261214170000` is after it, and it is within two days of today (14 Dec), so migration-slots passes.
* No test asserts "this is the newest migration" in a way the new stamp could break:
  * every `before.at(-1)` / `d < NEW` check in `tests/` only looks at stamps before its own;
  * `check_pf117_invites.ts:356` has `at(-1) === NEW || <unique stamp>`, which still holds;
  * the old time bomb, `check_csnk1_name_key.ts` (RT-08), is not in this diff.
* `check_sa1b_validity.ts` does not name the migration folder, so the rename cannot break it.

## (c) Does the merge change anything this branch relies on?
**No.**
* Main's side of the merge edits two of the branch's 16 files. In both, the edits are separate from the row's code:
  * `api/src/case-prepare.ts:650`: `plainWhy(b.why, (f) => askedAs.get(f))`. The new argument is optional (`fill-case.ts:99`).
  * `engine/validate.ts:438`: the provider wording changes ("the principal applicant"). `defaultsLine(x, a.get(key))` stays at the end of the same line. No row test asserts the old wording.
* Of the modules the seven named files import, main changes `engine/programs.ts`, `engine/runtime/{case-checklist,case,filings}.ts` and `api/src/fill-case.ts`:
  * `providersFor` loses its `holder` parameter, and `ProvidersRule` renames `first_applicant` to `principal`. No branch file calls or names either one.
  * `case.ts` adds `emailProblems`, `filings.ts` changes wording only, and `plainWhy` is covered above.
  * `document-validity.ts`, `case-document-flags.ts`, `submission.ts`, `document-type-defaults.ts` and `engine/snapshot.ts` are not touched by main.
* **Conflicts in meaning: none found.**
  * Main adds no code that writes `document_type` rows or defaults: no `documentType.create/update/upsert` and no `insert into document_type` in `git diff 4874715276 29049dbbc9^2`.
  * Main adds no reader of `filed_facts`, `expiry_reference` or `target_filing_on`.
  * The one new writer, `tests/check_cs98b_lmia_setup.ts:222`, inserts a `filing` without `target_filing_on` (nullable) and a `filing_record` with `filed_facts = '[]'`. Both are valid with this branch's schema.
  * Main's two new migrations touch `corp_job`/`corp_warning_pass` and `runtime_case` only.

## New findings
**11. Important, fixed in `4ea8e784d1` (bug class: stale name after rename).**
* At `4fcf6a0c60`, `prisma/migrations/20261214170000_shared__sa1b_validity/rollback.sql:1` and `:11` still named `20261213160000_shared__sa1b_validity`. The commit message said they named the new folder.
* Running that rollback would have dropped the columns but left the `_prisma_migrations` row in place. `migrate deploy` would then treat the migration as applied while its columns were missing.
* `4ea8e784d1` fixes the root cause: both lines now name the new folder. It is resolved at the head reviewed here.

**12. Nit: no test ties rollback.sql to its own folder (bug class: test proves nothing).**
* Nothing failed when finding 11 was present, because `check_sa1b_validity.ts` never reads `rollback.sql`.
* **Fix:** add one line, as `check_ag7_importcase.ts:248` does: read the folder's `rollback.sql` and assert `BEGIN;`, `COMMIT;` and `DELETE ... WHERE "migration_name" = '<own folder name>'`, with the name taken from the folder's path.

## Questions (named, not findings)
* Any database copy that applied the migration under its old name (builder copies only; it was never on main) has a `_prisma_migrations` row for `20261213160000`. Re-applying under the new name fails on `ADD COLUMN`, so reset those copies rather than migrate them.
* While I was reviewing, the builder pushed `d2c96fa821`, which changes only the PR body (a record; no app code: `git diff --stat 4ea8e784d1 d2c96fa821 -- prototype` is empty). This verdict covers it as well.

## Journey test (reviewer, round 5)
**8/10, unchanged.** See the round-5 note in `journey-test-reviewer-2026-12-13.md`.

## Verdict
* (a) The rename is complete at the head. (b) The stamp is after main's newest, and no test breaks. (c) The merge changes nothing this branch relies on.
* Finding 11 is fixed. No Important is open from any round, so the LR-133 condition holds. Nit 12 is optional.

Verdict: Approve 4ea8e784d19bb7da7b2007c953460a193b583330

---

# Round 6 (fresh reviewer, diff only: `4ea8e784d1..d09c283949`)
**0 Important, 1 Nit, 0 Pre-existing.**

Scope (P-277, diff only): one merge of origin/main (`ed8c7e708f`, 18 commits from main up to `ea474b1c44`), plus the record commits `d2c96fa821`, `91d2ffedb7` and `d09c283949`. Nothing outside that diff is raised.

## Checked
* **This row's files are unchanged.** `git diff 4ea8e784d1..HEAD` restricted to the touch list is empty. The list is `api/src/{document-validity,features/document-validity,case-document-flags,case-prepare,document-type-defaults,submission}.ts`, `engine/{snapshot,validate}.ts`, `samples/stay-validity.json`, `prisma/migrations/20261214170000_shared__sa1b_validity/`, `prisma/schema/{filings,library}.prisma` and `tests/check_sa1b_validity.ts`.
* **The merge is clean, with no hidden edits.** `git diff ed8c7e708f^2 HEAD -- prototype` (main against the head) lists exactly this row's 16 files. So the merge changed nothing beyond main's own commits, and the row's code is the code approved in round 5.
* **No new migration.** The diff touches no file under `prisma/`. The newest folder is still `20261214170000_shared__sa1b_validity`, after main's newest, `20261214055200_cases__ag18_case`.
* **Main's new code cannot reach this row.**
  * Main adds no code that reads or writes `document_type.expiry_reference`, `filing.target_filing_on` or the row's validity warnings. The only `document_type` / `documentType` hits in main's added lines are the `fo_identity_check.document_type` column, a different table (`tests/check_qa612_expired_check.ts`, `identity-panel.tsx`).
  * QA612's `inDate`/`firmToday`/`countingChecks` (`front-office/compliance/identity/service.ts:66-78`) and the retainer Send warning work only on `fo_identity_check`. The client-money report changes stay inside `client-money/reports/*`.
  * Neither side imports the other. None of main's changed modules imports a row file, and no row file imports `identity`, `retainers` or `client-money`.
* **Re-run:** on isolated copy `rv6` :4438 at `d09c283949`, `check_sa1b_validity.ts` passed **53/53** (exit 0). That matches the builder's report.
* **PR body (`qa/reviews/claude-runtime-validity.pr-body.md`).** The new round-5 summary matches this file: finding 11 fixed in `4ea8e784d1`, Nit 12 left, 53/53. The rename bullet now names both commits correctly. The "Merged main again" section is accurate: 18 commits, no conflict, no migration after 20261214055200, none of this row's files touched.

## New finding
**13. Nit: the record for the Lead says the head's app code still equals `4ea8e784d1`, which is no longer true (bug class: stale record after merge).**
* `qa/reviews/claude-runtime-validity.pr-comments.md:12` says "Every commit after 4ea8e784d1 is a record only … The app code at the head equals 4ea8e784d1". That line was written in `91d2ffedb7`, before the merge `ed8c7e708f` brought in main's app code (QA612, client-money reports).
* `:15` asks only for `Lead allows round 5:`, while the PR body (`pr-body.md:148`) also asks for round 6.
* **Fix:** reword `:12` to say "this row's files at the head equal 4ea8e784d1; everything else equals main at `ea474b1c44`", and add a line for the round-6 verdict. Records only; it does not block.

## Journey test (reviewer, round 6)
**8/10, unchanged.** The diff changes none of this row's code or screens, so the round-5 journey result still holds. See `journey-test-reviewer-2026-12-13.md`.

## Verdict
* The merge of main is clean and has no overlap in meaning with this row. The row's code is byte-identical to the round-5 approval, and its check passes 53/53 at the head.
* No Important is open from any round, so the LR-133 condition (risky PR: schema or migration) holds. Nits 12 and 13 are optional.
* This is round 6: it still needs the tech lead's round line (REVIEW.md §6), as the PR body asks.

Verdict: Approve d09c283949df51c2681226f050d1ae9d82ed5aaf

---

# Round 7 (diff only: `bb8ede9767..4244e70df9`)
**0 Important, 1 Nit, 0 Pre-existing.**

Why: the tech lead's comment 7709526493. pr-suites part 19 failed because `check_csw4_walls.ts` reported `{"unlisted":["filing: document-validity"]}`. Scope (P-277, diff only): one commit, two test files. Nothing outside the diff is raised.

## (a) Is the proof true? Yes.
* **Door only.** `api/src/document-validity.ts:150-155`: both routes sit on `@CaseRead()` `@Controller("api/runtime")`.
  * The case firm door (`features/case-firm-door.ts`) tags a staff x-actor's request with that person's firm. PF-12's FirmWallsInterceptor (the firm walls) then runs the handler's queries as that firm.
  * Neither `document-validity.ts` nor `features/document-validity.ts` matches `NO_ENTRY` (grep finds nothing). The feature registers only a controller and a provider (`features/document-validity.ts:4`), so there is no start-up, timer or queue entry.
* **Reach before use.** `FilingTargets.reach` (`:114-121`) reads the filing by id (`:117`), then calls `Runtime.reach(actor, f.caseId, "officer")` (`:119`) before it returns. A 404 from that call becomes the same "No such filing" answer.
  * `Runtime.reach` (`runtime.ts:182-196`) gives 404 when `c.firmId !== firmIdOfActor`, checks the staff scope, and with `whole()` also gives 404 when the case's firm is not the request's firm (`:204`).
  * `read` (`:127`) and `set` (`:134`) use `f` only after `reach` returns. The write (`:141`) runs on that `f.id`.
* **Callers of `filingsOfCase`** (grep over `api/src`): `case-prepare.ts:683` and `submission.ts:168` only. Both files are on PROVEN (`check_csw3_firm_scope.ts:1265-1266`). `case-document-flags.ts:22` imports only pure functions and types.
* **The right list is PROVEN.** CS-W3's definitions are at `check_csw3_firm_scope.ts:1253-1257`.
  * PROVEN means case-table queries that run only inside a request behind the door. That is this file.
  * SETS_FIRM is for a run outside a request that calls `withFirm`. This file has neither, so putting it on SETS_FIRM would fail the `unset` check at `:1306`.

## (b) Is either check weakened? No.
* **CS-W3 census counts:** 79 → 80 files and PROVEN 66 → 67. SETS_FIRM stays at 13 and ALLOW stays at 0. Each count goes up by exactly the one file, and each history string gains one clause.
* **Logic unchanged:** the census logic (`extra`, `stale`, `NO_ENTRY`, the two-lists check), the planted-file fail (`:1312-1317`) and the `NO_ENTRY` mutation fails are not touched.
* **CS-W4:** `check_csw4_walls.ts` and `tests/fixtures/` are not in the diff (`git diff --stat` is empty for them), so its `unlisted` and planted logic is as before.
* **Re-run:** csw4 gives **65 passed, 0 failed**. I did not re-run csw3 (it needs its own copy). I accept the builder's 166/166, because the diff changes only list data and the counts that match it.

## (c) What the new test proves
* `check_sa1b_validity.ts:160-168` sends `user-S` (the Sample solo firm's representative) to read and to set firm A's real filing. `user-S` holds the duty "case", so the 403 for staff only cannot be what answers.
  * The test asserts 404 on both doors, no audit row, and the date still null when firm A's officer reads it back. It also asserts firm A's officer reads the filing with 200.
* **Re-run on isolated copy rv7 (:4447, `xr_studio_rv7`) at 4244e70df9:** **55/55**, exit 0. Both new lines pass: `[404,404,0,{…"target_filing_on":null…}]`.
* **What it proves:** end to end, another firm cannot read or write this filing, and nothing is written. That is the PROVEN claim: the reads run in the door's firm.
* **What it does not prove:** it does not isolate `FilingTargets.reach`'s own firm check (Nit 14).

## (d) Anything else in the diff wrong? No Important.
* The `f.soloRep ?? "user-S"` fallback names the same seeded person (`core.ts:60`, `firmKey: "sample-solo"`), as `setup_c83_walk.ts:43` and `check_qa1076_client_two_firms.ts:39` do.
* The other firm's POST sends a valid body, so the answer is the firm 404 and not the 400 for a bad body.

## New finding
**14. Nit: the firm-wall test does not catch a `reach()` that skips the case's firm check (bug class: test proves nothing for one layer).**
* With the walls on, the filing read at `document-validity.ts:117` probably already finds nothing for `user-S`. The test would then answer 404 at `:118`, before `Runtime.reach` runs.
* So deleting `:119`, or a `Runtime.reach` without its firm comparison, would still pass `check_sa1b_validity.ts:166`. I did not mutate source to confirm which line answers (this round writes only the review).
* This is defence in depth, not a hole: the walls are the PROVEN claim, and `Runtime.reach`'s firm check has its own tests (`acceptance/C6.11.test.ts`).
* **Fix (optional):** add one pure check that builds `FilingTargets` with a stub `db.filing.findUnique` returning another firm's filing and a `Runtime` whose `reach` throws 404. Assert the answer is 404 "No such filing", then assert a `reach` that resolves lets it through.

## Journey test (reviewer, round 7)
**8/10, unchanged.** The diff touches no app code or screen. See the round-7 note in `journey-test-reviewer-2026-12-13.md`.

## Verdict
* (a) The PROVEN proof is true and PROVEN is the right list. (b) Neither check is weakened. (c) The new test fails when another firm can read or write the filing, though not for a lost `reach()` alone (Nit 14). (d) Nothing else is wrong.
* No Important is open from any round, so the LR-133 condition (risky PR: schema or migration) holds. Nits 12, 13 and 14 are optional.
* This is round 7. It was asked for by the tech lead's comment 7709526493; the round line stays the tech lead's (REVIEW.md §6).

Verdict: Approve 4244e70df9919ee7b7ae9f1df05aeee7e66928f7

# Round 8 (diff only: `739b168b50..161c9f5fb8`)
**0 Important, 0 Nit, 0 Pre-existing.**

Why: the tech lead's comment 7712825316. #7107 (AG18-PEOPLE) merged and conflicted with this PR in CS-W3's PROVEN list. Scope (P-277, diff only): merge `011e523e92` of origin/main (`29d5da58ed`) and one PR-body record commit (`161c9f5fb8`). Nothing outside the diff is raised.

## (a) Does the resolution keep both entries intact? Yes.
* `git diff 29d5da58ed 161c9f5fb8 -- tests/check_csw3_firm_scope.ts` (against main) adds only this row's `"document-validity"` PROVEN entry (`:1275`), word for word as round 7 approved it. The two census lines change from 80 to 81 and from 67 to 68, and only this row's clause is added.
* `git diff 739b168b50 161c9f5fb8 -- tests/check_csw3_firm_scope.ts` (against this branch) adds only main's `"case-clients/import-client"` entry (`:1276`), word for word as #7107 wrote it. The census texts gain main's clause "80 with AG18-PEOPLE's case-clients/import-client" / "67 with …" before this row's clause.
* Nothing from either side is dropped. No other line in the file differs on either side.

## (b) Are the counts and texts right? Yes.
* PROVEN 66 + 2 = 68 and census 79 + 2 = 81. SETS_FIRM stays at 13 and ALLOW stays at 0. Each history string goes up by one step per row, in merge order (main first, then this row).
* The census logic (`extra`, `stale`, `NO_ENTRY`, the two-lists check) and the planted-file fails are not touched.

## (c) Did the merge bring anything else odd? No.
* `git diff 29d5da58ed 161c9f5fb8 --stat` lists 24 files. All of them are this row's own files (the SA1B-VALIDITY records, `document-validity.ts` and its feature, the touched readers, schema, migration, sample and checks). Nothing from main is reverted.
* The merge's parents are `739b168b50` and `29d5da58ed`. `011e523e92..161c9f5fb8` touches only `qa/reviews/claude-runtime-validity.pr-body.md` (+6), and that record matches the facts above.
* **Migration:** `20261214170000_shared__sa1b_validity` is still the newest in `prisma/migrations/`. Main's newest is `20261214101500_cases__ag18_people_client`. This diff adds no migration.

## Re-run
* `check_csw4_walls.ts` at `161c9f5fb8`: **65 passed, 0 failed**.
* I did not re-run csw3 or the database suites. I accept the builder's 166/166, 55/55, 41/41, 40/40 and 24/24, because the merge changes only list data and the counts that match it.

## Journey test (reviewer, round 8)
**8/10, unchanged.** The diff touches no app code or screen.

## Verdict
* The conflict resolution is exact, the counts are right and the migration is still the newest. No finding is raised, so no number from 15 on is used. Nits 12, 13 and 14 from earlier rounds stay optional.
* No Important is open from any round, so the LR-133 condition (risky PR: schema or migration) holds.
* This is round 8. The round line stays the tech lead's (`Lead allows round 8:`, REVIEW.md §6).

Reviewer: Approve 161c9f5fb84430cc792d270fd25a6bb2788ee6b3

# Round 9 (diff only: `a80637d553..3591c2d9ff`)
**0 Important, 0 Nit, 0 Pre-existing.**

Why: the tech lead's comment 7715651963. #6891 (CP1-ACTIVITY) merged migration `20261214190000`, which made this row's `20261214170000` older than main's newest, so pr-rules dequeued the PR. Scope (P-277, diff only): `13c2baa6cc` (first re-date to `20261214220800`), merge `4998b8937a` of origin/main (`6ee1fc84d2`, #6891), and `3591c2d9ff` (re-date to `20261214210000`). Nothing outside the diff is raised.

## (a) Is `migration.sql` unchanged? Yes.
* `git diff -M a80637d553 3591c2d9ff --stat -- '*sa1b_validity*'`: `migration.sql` is a pure rename (R100, 0 lines). The schema the tech lead read on `070c3a6b3e` is byte for byte the same.

## (b) Does `rollback.sql` follow? Yes.
* `rollback.sql` (R089) changes in two lines only: the header (`:1`) and the `DELETE FROM "_prisma_migrations"` line (`:11`). Both name `20261214210000_shared__sa1b_validity`. The DROP lines are untouched.

## (c) Is any live reference to an old stamp left? No.
* `git grep -e 20261214170000 -e 20261214220800 3591c2d9ff` finds only history: review rounds 5 to 8 in this file, the round-5 note in `journey-test-reviewer-2026-12-13.md:59`, the PR body's earlier round sections (`:118`, `:170`) and its re-date note (`:175`), and the round-5 line in `pr-comments.md:11`.
* The PR title, the PR body's migration paragraph (`:3`), the Lead's to-do list in `pr-comments.md` (item 2) and the folder itself all name `20261214210000`.

## (d) Did the merge bring anything of this row's into conflict? No.
* The merge's parents are `13c2baa6cc` and `6ee1fc84d2` (#6891). `git diff origin/main...3591c2d9ff --stat` lists the same 24 files as round 8, all this row's own.
* Against round 8's head (`git diff origin/main...a80637d553` against `git diff origin/main...3591c2d9ff`), the only hunks that differ are the folder name, the two `rollback.sql` lines and the PR-body and pr-comments records. No line of this row's code, schema, sample or checks changed.
* origin/main has moved on since (to `91b5e761fa`). It still merges cleanly (`git merge-tree`), and its newest migration is still `20261214190000`.

## (e) Is the stamp in the right slot? Yes.
* `migration-slots.py check origin/main..3591c2d9ff`: **PASS**, 1 new migration against main's newest `20261214190000`.
* `20261214210000` is after main's newest and between the stamps in flight (#6780's `20261214200000` and #7032's `20261214220000`), as the tech lead asked. If #7032 merges first, this row needs one more re-date. That is the queue's order to settle, not a finding.

## Re-run
* `check_csw4_walls.ts` at `3591c2d9ff`: **65 passed, 0 failed**.
* I did not re-run csw3 or the database suites. I accept the builder's 166/166, 55/55, 41/41, 40/40 and 24/24, because the diff changes no code and no migration body.

## Journey test (reviewer, round 9)
**8/10, unchanged.** The diff touches no app code or screen.

## Verdict
* `migration.sql` is byte-identical, `rollback.sql` follows, no live old stamp is left, the merge kept this row's files intact and migration-slots passes. No finding is raised, so no number from 15 on is used. Nits 12, 13 and 14 from earlier rounds stay optional.
* No Important is open from any round, so the LR-133 condition (risky PR: schema or migration) holds.
* This is round 9. The round line stays the tech lead's (`Lead allows round 9:`, REVIEW.md §6).

Reviewer: Approve 3591c2d9fffa37b03fe67d3d176a21b54f39294d
