# Review: QA332-NO-MINOR-PROVIDER (Item R1.80; P-1025, QA-332), round 1

Reviewed commit: `298eb1751bb6e56bbc3941a5ac2117fbefe61972` (branch `claude/runtime-no-minor-provider`), diff `origin/main...298eb1751b`.
Reviewer role: independent (did not build it). Root `REVIEW.md` applies. This is a small runtime row, not a new screen: no D-dimension
scoring and no journey run (no server started, never :4400; the caller scoped this review to correctness). Live AI off, US$0.

**1 Important, 2 Nit, 0 Pre-existing**

## What I checked and ran
* `npx tsx tests/check_c614_providers.ts` on the reviewed SHA (separate worktree): **31/31, exit 0**.
* Mutation A (the row's mutation: fall back to the spouse / filing's first applicant, no age guard): **25/31, exit 1**; fails
  "QA-332 pass", "QA-332 fail", "QA-332 pass: no roles", "BR-3 fail → BR-5", "BR-4 fail: turns 18 tomorrow", "BR-5 pass".
  The builder's claim holds.
* Mutation B (keep the principal, drop the under-18 guard): **30/31, exit 1** ("QA-332 fail"). The age guard is proved.
* "Computed, never stored" for `first_applicant` → `principal`: confirmed. The value is produced only by `providersFor`
  (engine/runtime/case-checklist.ts:289-306) and passed through `providersNow` (api/src/case-checklist.ts:290-297); the
  stored row keeps only `providers` (subject ids), `providersReason/By/At`; no Prisma column, no stored JSON carries the rule.
  Its only reader outside the engine is `web/src/runtime/checklist.tsx:38,284` (updated). No journey, e2e or contract test
  reads `first_applicant`; the one remaining text mention is the B136 concept (Nit 2).
* One principal per case: the engine already takes `persons.find(role === "principal")` as *the* principal (case-checklist.ts:189),
  so `everyone.find(role === ROLE.principal)` is consistent.
* Providers are display and default-tick only (no upload permission reads them), so an empty list blocks nothing.
* Design choices judged: fallback moved into `providersFor` with the `holder` argument removed: right place (the rule is pure
  and in one spot; Touch deviation named in the PR body). Unknown-age principal named: accepted, matches P-1025's wording
  ("nobody under 18 is ever named"; unknown is not under 18) and the words say the age cannot be checked yet. Principal known
  under 18 → empty providers: accepted as the only reading of "never named", but see Important 1 for how it shows.

## Findings

### 1. Important: the line's provider row contradicts the API when the fallback names nobody
`web/src/runtime/checklist.tsx:283-284`. Bug class: **UI and API words disagree** (untested new branch). Root cause of the row's
symptom is fixed in the engine; this is a new state the PR creates.
This PR introduces a shared line with `providers: []` and `providers_rule: "principal"` (principal known under 18, or no
principal; engine/runtime/case-checklist.ts:301-305; the PR body's "What could break (3)"). The API's words then say "nobody on
the case can provide it yet (nobody under 18 provides a document); the case officer chooses who provides it", but the line on
the Documents tab renders `Shared · Provided by ` with nothing after it, and the rule line falls through to
"The principal applicant, as no one else can provide it": it tells the case officer the principal provides an item the API
says nobody provides. The row's Done when is "the dialog's words and the API agree"; the test checks the dialog's static
description and the API help (check_c614_providers.ts:83-86), not this rendered state.
**Fix:** in `LineRow`, when `l.shared` and `(l.providers ?? []).length === 0`, show e.g. "Provided by nobody yet: the case officer
chooses who provides it (nobody under 18 provides a document)" and do not print the principal rule line (or render
`l.providers_words` there). Add a failing-first assertion: either a source check in `tests/check_c614_providers.ts` beside the
existing dialog check, or a C6.14 pack line on a case with a principal of 17 whose Documents tab must not read "The principal
applicant, as no one else can provide it".

### 2. Nit: a test name now claims an invariant the code no longer keeps
`tests/check_c614_providers.ts:65` "BR-5 fail: a shared item is never left without a provider". Bug class: **test name overclaims**.
Since this PR a shared item can be left without a provider (principal under 18; "QA-332 fail" at line 76-77 asserts exactly
that). Rename to "BR-5 fail: an adult principal is named when no role matches" or similar.

### 3. Nit: the old contract value and words remain in two places
Bug class: **stale contract text**. `product/screens/B136/concept.md:34` still documents `providers_rule: "type_roles" |
"first_applicant" | "changed"` for `GET /api/runtime/cases/:id/checklist`, so the PR body's "Changes no shared contract" is not
quite right (the API value did change; its only reader, the web, is updated). `prisma/schema/library.prisma:242` keeps "the
person the item is for provides it" (left on purpose; a schema path is risky). Both are for a records/later row; not blocking.

## Questions (left-out work, P-582)
* The B136 concept's contract line and the Prisma schema comment (Nit 3) need a records or schema-comment row if the Lead wants them aligned.

**Verdict: Changes** (open Important 1).

Reviewer: Changes 298eb1751bb6e56bbc3941a5ac2117fbefe61972

## Round 2 (diff only, P-277): `298eb1751b..ce9382bf75525188eb314f664d697cccfbc79990`

**0 Important, 0 Nit, 0 Pre-existing** (new in this diff)

Read only `git diff 298eb1751bb6e56bbc3941a5ac2117fbefe61972..ce9382bf75525188eb314f664d697cccfbc79990`.

* **Important 1: fixed (root cause of the disagreement).** `web/src/runtime/providers-words.ts` (new, pure) gives the line's
  "Provided by" text and rule line from the API's own fields; `web/src/runtime/checklist.tsx:284-285` uses it. With an empty
  list the line reads "Provided by nobody yet" and "Nobody on the case can provide it yet (nobody under 18 provides a document):
  the case officer chooses who provides it", which agrees with the engine's words. The "changed" branch is untouched and cannot
  meet an empty list (api/src/case-checklist.ts:296 keeps the fallback's rule when the officer's choice empties).
  * `tests/check_c614_providers.ts` on ce9382bf (separate worktree): **33/33, exit 0**; the two new checks "QA-332 fail
    (review I-1)" and "QA-332 pass (review I-1)" pass.
  * My mutation (empty list reads "the principal applicant" and the rule line falls through to "The principal applicant, as no
    one else can provide it"): **32/33, exit 1** ("QA-332 fail (review I-1)" fails). The fix is proved.
* **Nit 2: fixed.** The test at `tests/check_c614_providers.ts:65` now names its precondition (an adult principal is there).
* **Nit 3: left**, moved to the PR body's Questions for the tech lead; accepted (a Nit does not block).

Verdict: Approve ce9382bf75525188eb314f664d697cccfbc79990

Reviewer: Approve ce9382bf75525188eb314f664d697cccfbc79990
