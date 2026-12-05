# AS-2c review, round 2: "Share with client", the client copy of one assessment (PR #5102)

Reviewed: head `f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5`, **diff only** against round 1's `169ec64e8d482000c6087a8395d65742c694268d` (REVIEW.md §6, P-277). The diff touches `share.ts`, `client-copy-template.ts`, `check_as2c_client_copy.ts`, `j_107.ts` and the round-1 review files. Nothing outside it is raised.
This is a **risky PR** (a schema change and a migration, REVIEW.md §5, LR-133): both round-1 Important findings must be fixed before Approve. Both are fixed, each with a test.
This is the last allowed round (P-916).
Journey score from the reviewer: **9/10**, a pass (`journey-test-reviewer-2026-12-05-r2.md`).

**0 Important, 2 Nit, 0 Pre-existing**

## What I ran
* `check_as2c_client_copy.ts`: **28 passed, 0 failed** (DW11 is new: I1, I2, N3, N4).
* j_107 on my own isolated copy (`rv2_as2c`, port :4437, never :4400), built from this head: **23/23**, W5 PASS. I ran it twice; both runs passed.
* **I1 in the running app**, not only in the check. On :4437, logged in as the firm's Owner through the real session route:
  * A lead with no prospect: 409 ENGAGE_FIRST.
  * I added a firm-A `case_client` linked to that person. The share then returned 201. The audit line has `prospectId: null, caseClient: true`.
  * The PDF reads "Prepared by Sample immigration firm for José Probe (Sample)." and its "…" prints as itself (checked with `pdftotext`).
  * Firm scoping: a `case_client` of the **other** firm (sample-solo) that names firm A's person does not count. The share still returned 409 ENGAGE_FIRST.
* **The walls (PF-12 firm walls; CS-W3, the case side's door).** `case_client` has no row-level security today (`relrowsecurity = f`), and `xr_data` (so `xr_app`) has SELECT on it. So the read works under the app's role. The SQL filters on `firm_id = ctx.firmId` itself, so it does not depend on a wall. This matches the eraser (`erase/eraser.ts:108`) and the merge review (`duplicates/merge/review.ts:140`). When CS-W4 (the case walls) forces a wall on the table, the request's session firm is already set for the front office's own forced tables, so the read keeps working.
* **N3 escapes, by script** (`textPdf`, then `textPdfLines`) over 114 lines. The inputs included `a\b`, `\123 after`, a line that ends in `\`, `(paren) )(`, `é1234567` (octal followed by digits), `ÿ\377`, all 27 WinAnsi extras (€ ‚ ƒ … ™ œ Ÿ, and so on), an emoji, a tab, C1 control codes and an empty line. The results:
  * The file is pure ASCII, so its byte length equals its string length.
  * Every xref offset lands on its `N 0 obj`, every `/Length` lands on `endstream`, and `startxref` points at `xref`.
  * Every line decodes back to `asPrinted(line)`, with 0 mismatches.
  * Poppler's `pdftotext` reads `José Zoë Ÿves`, `a\b (x) \123` and `· – — “q” ‘s’ … € ™ œ ž` correctly. The octal escapes are always 3 digits, so a digit after an escape is never read as part of it, and `\\` before digits decodes as a backslash.
* `graph.mjs --check`: G1, G2, G4 and G5 are 0. ESLint on the four changed code files: clean.

## Round-1 findings
| # | Round 1 | Status | Fix and test |
|---|---|---|---|
| 1 | Important: a client with no prospect is refused | **Fixed (root cause)** | `share.ts:80-83`: when there is no prospect, it counts the firm's `case_client` rows with `fo_person_id = ANY(chain)`. A lost prospect plus a case client is now allowed, which is correct. The test is DW11 pass: 409 before the link, 201 after. I also walked it live (above). |
| 2 | Important: a "Not eligible" copy can hide the rule it failed | **Fixed (root cause)** | `share.ts:97-100`: a stable rank (not_met, then not_answered, then met), keeping release order within each group, before the cut. `RuleLine.state` is a closed enum (`ports/eligibility.port.ts:69`), so no rank is undefined. The test is DW11 (12 rules, the last one failed): it comes first, rule 11 is cut, and the copy says "And 2 more rules". |
| 3 | Nit: "?" for every non-ASCII character | **Fixed** | `client-copy-template.ts:77-115`: `/Encoding /WinAnsiEncoding` and octal escapes. The table matches PDF 1.7 Annex D. The test is DW11 ("Zoë" prints as itself), plus my script above. Long URLs are still cut mid-line; that was only a remark in round 1. |
| 4 | Nit: a "still needed" line can print an engine key | **Fixed, with a narrower guard** (see Nit 1) | `share.ts:115-116`. The test is DW11 N4. |
| 5 | Pre-existing: `module-cards.py` on `MODULE.cases.md` | Unchanged (not in the diff) | None. |

## New findings (in the diff)

**1. Nit: the N4 guard misses an undotted key.** Bug class: incomplete guard (internal identifier leak). Symptom-level fix of round-1 finding 4.
* Where: `api/src/front-office/assessment/share.ts:116`.
* The problem: `FACT_KEY.test(x.words) && /[._]/.test(x.words)` still prints a fallback key that has no dot or underscore, such as a field id `age`. That is because the door's fallback is `words: … || m.key` with `ref: m.key` (`configurator/eligibility.door.ts:89`).
* Exposure today: low. The canonical field ids in use are dotted (`person.occupation`, …).
* Fix: test `x.words === x.ref`, which matches exactly when the door fell back. Optionally, print the generic line once rather than once per missing key.

**2. Nit: a decomposed accent prints "?".** Bug class: lossy encoding (Unicode normalisation).
* Where: `api/src/front-office/assessment/client-copy-template.ts:84-88` (`asPrinted`, `literal`).
* The problem: `"José"` (e plus a combining acute) prints `Jose?`. I checked this with the script.
* Exposure: front-office names are stored NFC (`sales/common.ts:34`), so the exposure is the release's words (rule labels pasted from official pages) and other text that is not normalised.
* Fix: `s.normalize("NFC")` before mapping, in both `literal` and `asPrinted`.

No regression found in the fixes. The audit detail's new `caseClient` key and its nullable `prospectId` are read nowhere else.

## What I could not check
* A full TypeScript type check: `tsc -p api/tsconfig.json` ran out of memory in this sandbox, even with an 8 GB heap. The commit's GitHub checks show `types` skipped and `lint` and `walk` cancelled. The merge gate (`ci` green) must cover this.
* A case-side client made by opening a case. Open-case refused here, because no non-provincial combination was released in the j_107 database. So I linked the `case_client` by SQL, as DW11 does. The share's read is the same either way.
* The Gotenberg path, a screen reader, and the founder's walk (D17 and D20).

Reviewer: Approve f9fe4d356edeb9454d1705a570cd2bd47aa8c9b5
