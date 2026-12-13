# Review round 2: CS-98b part 1, open and set up an LMIA file (branch `claude/runtime-cs98b`)

1 Important, 2 Nit, 0 Pre-existing

* Reviewed head: `9f6043ca441f134ac53e611444286a4d9064e0d1`. Diff only, per REVIEW.md §6 and P-277: `git diff ed843c64e9..9f6043ca44` (7 files, +333/-27). That is the code in `61a302e5b4` plus the PR body and the round-1 reports.
* Inputs: root `REVIEW.md`, the round-1 reports `cs98b-review-r1.md` and `cs98b-break-r1.md`, and the PR body's "Review round 1" section and Questions. The diff was read against the two staff doors it copies: `case-clients/open-for-client.ts:47-123` (`openCaseForClient`) and `case-clients/prospect-won.ts:217-273` (`openCaseFromOffer`).
* This is a risky PR (schema, migration, permission-keyed routes, the opening gate). REVIEW.md §5 applies.
* Journey test: does not apply. The PR is API only, there is no screen, and :4400 does not change. There is no journey score.

## What I ran
| Check | Result |
|---|---|
| `run-suites.sh --only "check_cs98b_lmia_setup.ts check_cs98a_corporate_schema.ts"` (isolated copies, `SUITES_OUT` in scratch). I ran it from the checkout at `e7ca9e3ee8`, a descendant of the head that changes no `prototype/` file (`git diff --stat 9f6043ca44 e7ca9e3 -- …/prototype` is empty). | cs98a **33 passed, 0 failed**; cs98b **43/43 passed** (both match the builder's claim) |
| `CorpJobPatch.safeParse` at the head (zod 4.6.7) | `{}` → "Change at least one field."; `{duties}` → `{duties}` only (no `wageCurrency`); hours 40.13, 0.07, 0.29, 1.15, 37.5, 168 accepted; 0.004 and 40.126 refused |

## The round-1 findings
| # | Round-1 finding | Answer | Status |
|---|---|---|---|
| I1 | The LMIA door skipped the conflict check, the offer and `case.opened` | Fixed in 61a302e5b4: `gate()` at `setup.ts:160-169`, used before the opening (`:195-196`) and again inside it (`:199-200`) | **Code: fixed at the root cause. Tests: partly. The offer half is unproven; see R2-I1.** |
| I2 | PATCH reset `wage_currency` to CAD; `{}` wrote | Fixed: `contracts/case-corporate.ts:48-55` has no default; the default lives only in `OpenLmiaFileBody` (`:69`); the refine at `:82` checks values | **Fixed (root cause)**. Pass and fail tests are present and pass |
| I3 | CS-98a's DW6 re-stamp broke on this PR's ALTER | Fixed: `check_cs98a_corporate_schema.ts:149-150` leaves out later migrations that touch `corp_`; a failure prints the differing lines (`:158`) | **Fixed (root cause)**. 33/0. `DB` migrates only up to CS-98a (`:41-44`), so the comparison is still like for like. The touch-list widening is resolved by Question 5 (recommendation: keep) |
| I4 | DW8 and DW14's auto-clear were untested | DW14 tested (`CS-98b DW14 pass`); DW8 goes to part 2 (Question 4) | **Resolved**: the DW14 test runs the clearing branch through a real write. DW8 is named as left out, with a recommendation |
| N1 | The wage check was read outside the opening | `wage_check` now comes from `rulesOfCase(tx, o.id)` (`setup.ts:202`) | Partly fixed: `prevailing_wage_minor` and `threshold_read` still come from the read made before the transaction (`:179`, `:186`). It is a Nit, so it is not raised again |
| N2, N3 | Wall test; the `X` code in the cross-firm sweep | Left as they are, with reasons | Accepted (Nits) |
| P1 | createCase's "opened" line written after commit | Not touched | Stays logged |
| Breaker M1 | = I2 | | Fixed |
| Breaker M2 | A warning passed on a closed file | `setup.ts:310`, the same rule and words as `open()` (`:98`); test `review r1 M2 fail` | **Fixed.** A pass after submission stays allowed, which is Question 6 with a recommendation (BR-6: warnings never lock); I accept it |
| Breaker M3 | A free-text province switched off the checks | `setup.ts:111-117`: the province and each region code must be on a current REGION row of a released corporate combination; test `review r1 M3 fail` | **Fixed.** See Nit 2 for the scope of the list |
| Breaker minors | hours 500, positions over 500 | `contracts:55` (`multipleOf(0.01)`, `min(0.01)`); `setup.ts:278` `POSITIONS_LIMIT` | Fixed; the rest are named for part 2 in the PR body |

### Checked against the reference doors (I1)
* **Order of checks.** These match `openCaseForClient`: WITHDRAWN or CHANGED → 409 with `OFFER_REFUSED`'s words; with no offer or a USED one, the party's latest check must clear; POTENTIAL_CONFLICT → 409 `CONFLICT_CONSENT_NEEDED`; the replay skip before the opening (`:195`).
* **Inside the transaction.** As in that door, the client is read again (`company(tx, …)`), `offerOf(tx, now, o.id)` leaves out the new case, and `lockParty` comes before `clearanceOfParty`. createCase's firm opening lock keeps two openings from both using one OPEN offer: the second reads USED and then needs a clearing check.
* **An OPEN offer.** The file uses the offer rather than refusing with `OFFER_OPEN`. This differs from the round-1 fix text, and it is right. `openCaseFromOffer` (`prospect-won.ts:~246`) and `openCaseForClient` (`open-for-client.ts:81-82`) both refuse a Corporate program for a company and point here. A refusal here would leave a won company with an open offer unable to open any LMIA file. Like the offer door, this path checks no conflict (the win's retainer carries it).
* **`case.opened`.** It carries `prospect_id: g.prospectId` (`:216`). The front-office line goes on `fo_prospect` with `prospectId`, as the offer door writes it, or on `fo_company` with `conflictCheckId`, as the client door writes it (`:212-214`). Both are inside the opening's transaction.

## Findings

### R2-I1, Important: the offer half of the new gate is untested (bug class: claim the tests do not prove; the I1 follow-up)
* **Where:** `api/src/case-delivery/corporate/setup.ts:161-163` (the WITHDRAWN/CHANGED refusal and the OPEN-offer return) and `:212-216` (the `fo_prospect` line and `prospect_id` on `case.opened`).
* **What is missing:** `tests/check_cs98b_lmia_setup.ts` has no client made from a won prospect. Its only `case.opened` check (`:142-143`) expects `prospect_id` null. No check reaches these lines, so (inferred from the fixtures; I did not run the mutations):
  * deleting line 163 keeps all 43 checks green, and then a won company with an OPEN offer is wrongly sent to the conflict check;
  * deleting the refusal at line 162 also keeps all 43 green, and then a withdrawn Convert still opens a file;
  * writing `prospect_id: null` at `:216` keeps all 43 green too.
* **Why it matters:** this is a risky PR, and this branch skips the conflict check by design. The PR body says I1 is fixed "with a fail and a pass test and a mutation", but those tests prove only the no-offer half.
* **Fix:** add a company client with a `prospect_id` and a `prospect.won` module event (the fixtures `check_rq03*` or the prospect-won suites already build), and three tests:
  * **pass:** OPEN offer, with no conflict check recorded → 201; one `case.opened` whose `prospect_id` is the prospect and whose `client_type` is CORPORATE; one `case.opened` audit line on `fo_prospect`; the offer then reads USED.
  * **fail:** WITHDRAWN (a `prospect.won` undo event as the newest) → 409 `OFFER_WITHDRAWN`, and no case is opened.
  * **fail:** a second opening on the same client after the first, with no clearing check → 409 `CONFLICT_CHECK_REQUIRED`. This proves a used offer does not let a second file past the check.
* **Root cause or symptom:** the I1 code fixes the root cause; this is a test gap only.

### Nit 1: the offer path does not refuse a client renamed during the opening (bug class: stale read)
`openCaseFromOffer` refuses CHANGED when the client's display name changes between the read and the transaction (`prospect-won.ts:265`). The LMIA door sets the principal from `c.displayName` read before the transaction (`setup.ts:197`) and does not compare it with `now.displayName`. The effect is small, because the company is its own principal. Fix: compare `now.displayName` with `c.displayName` inside the transaction and send 409 `CLIENT_CHANGED`, as `open-for-client.ts:106-107` does.

### Nit 2: the REGION list is the union of every released corporate combination's list (bug class: check too wide)
`setup.ts:113-114` takes the codes from all corporate releases, whatever their `applies_to` says. A code that is on only another stream's list is accepted. Today the Sample data shares one list, so nothing breaks. Fix, when a stream gets its own list: check the codes of the combinations the location can be used with, or note it in part 2.

## Questions (for the tech lead)
1. Size (Question 1), business-number CRITICAL (2), cap formula (3), DW8 to part 2 (4), the CS-98a test outside the touch list (5), a pass after submission (6): each has a recommendation, and none hides a defect I could find in the diff. I would accept all six.
2. The I1 fix opens an LMIA file **from** an OPEN "Open a case?" offer, which uses the offer up. The offer's `interested_in` combination may have been a worker's program. Confirm that a won company's first LMIA file should use up its offer, and that the worker's case then opens through `openCaseForClient` (with a clearing check).

Verdict: Block 9f6043ca441f134ac53e611444286a4d9064e0d1
(Round 2 with one open Important, R2-I1: a test gap with a clear fix. Per REVIEW.md §6 the tech lead decides: a `Lead allows round 3:` line for a diff-only check of the three tests, or a fresh reviewer.)

Reviewer: Block 9f6043ca441f134ac53e611444286a4d9064e0d1

---

# Round 3 (diff only): `9f6043ca44..05fa9f891925ce6c7adf6001e609d38ec3d79487`

0 Important, 0 Nit, 0 Pre-existing

* The tech lead allowed this round on the PR: "Lead allows round 3: CS-98b, a diff-only read of 9f6043ca44..a4fe967a31 (tests only, answering R2-I1)". The code has one later commit, `05fa9f8919`, which answers the fresh reviewer's I1. The tech lead's brief for this round names it too, so it is in scope. `dc12407ec9` changes records only.
* What I read: only `git diff 9f6043ca441f134ac53e611444286a4d9064e0d1 05fa9f891925ce6c7adf6001e609d38ec3d79487 -- …/prototype`. It touches 2 files, +39/-4: `api/src/case-delivery/corporate/setup.ts` (the `addLocation` region set) and `tests/check_cs98b_lmia_setup.ts`. To check that the tests reach real code, I also read the code they call: `setup.ts` `gate()` (`:164-172`) and `offerOf` (`prospect-won.ts:172-189`).
* What I ran: `SUITES_OUT=<scratch>/r3_98b bash product/tools/run-suites.sh --only "check_cs98b_lmia_setup.ts"` on the checkout at `dc12407ec9`, which has the same code as `05fa9f8919`. Result: **47/47 PASS** (140 s). This matches the builder's report.
* I did not run the mutations because I may not edit code. Each mutation below is traced from the fixture through the code path.
* Journey test: does not apply. The PR is API only, and there is no screen, so there is no journey score.

## R2-I1: the offer half of the gate was untested. **Fixed: the tests are real.**
The fixture `wonClient` (`tests:151-162`) builds a company client with `prospect_id` set. It calls `company(…, true, null)`, so **no conflict check is recorded** for that client. It also writes a `prospect.won` event whose payload goes through `ProspectWonPayload.parse` (so it has the real shape). For the undone case, it then writes a later `prospect.unconverted` event. `offerOf` reads exactly these two event types (`WON_OR_UNDONE`, `prospect-won.ts:50`) and takes the newest by `seq`. As a result:

| Test | What it would catch |
|---|---|
| `tests:165` fail, WITHDRAWN → 409 `OFFER_WITHDRAWN`, no case | Delete the refusal at `setup.ts:166`. A WITHDRAWN offer then falls through to `clearanceOfParty`. With no check recorded, that returns `CONFLICT_CHECK_REQUIRED`, not `OFFER_WITHDRAWN`, so the test goes red. |
| `tests:168` pass, OPEN → 201; `case.opened` carries the prospect id and `CORPORATE`; one `case.opened` line on `fo_prospect` | Delete `setup.ts:167`: the client has no check, so the result is 409 and the test goes red. Set `prospect_id: null` at `:220`: the payload comparison fails. Write the line on `fo_company`: the `fo_prospect` count is 0. |
| `tests:172` fail, a second file on that client → 409 `CONFLICT_CHECK_REQUIRED`, still one case | If the offer were reused, or USED were treated as OPEN, the second file would get 201 and the test would go red. This also proves that the offer reads USED after the first file. |

All three tests can pass and can fail, and they cover the three mutations I named in round 2. CHANGED is still untested, but round 2 did not ask for it, and it shares the WITHDRAWN branch. **Root cause** (the gap was in the tests only; the gate code is unchanged).

## The region-list change (`setup.ts:113-121`, the fresh reviewer's I1)
* The set of accepted codes is now: the current REGION codes, plus the `region` of every current row in `wage_thresholds`, `prevailing_wages` and `restrictions`. Null regions are dropped. All three arrays are required on a rule file (`checks.ts:20,31` and `library-corporate-rules.ts:33` use them without a guard), so the spread cannot throw on a released file. The `current()` filter has the same form as the old one.
* This fixes the **root cause**. The codes that `checks.ts` matches (`restrictions[].region`) are now exactly the codes that can be stored.
* The fixture's REGION list now holds the provinces only (`tests:86-87`), as the shipped `samples/lmia-rules.json` does. `locA` no longer depends on `cma.sample`, and that code is used nowhere else. The new check at `tests:235` is a real fail-then-pass check: with the old code and this fixture, `locR` gets 400, so the check goes red. The round-1 M3 fail (`tests:176-177`, `cma.unknown` and the upper-cased province) still holds, so the widening did not open free text.
* The province field now accepts a city-area code. The fresh reviewer raised this as N4, and the codes are still taken from every combination's rules (round 2 Nit 2). Both are known, so neither is raised again.

## Verdict
R2-I1 is fixed with three real tests, and the fresh reviewer's I1 is fixed at the root cause with a test. No Important finding is open. This is a risky PR (§5): every Important from round 1, round 2 and the fresh review is now fixed.

Reviewer: Approve 05fa9f891925ce6c7adf6001e609d38ec3d79487
