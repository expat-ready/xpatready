Fixes main red: `check_csv1_inputs.ts` (the input check, CS-V1) has failed since RQ-07 part 1 (#6636, 885d972ecc). No migration, no shared contract changed (it reads `contracts/runtime.ts` `CaseLinkBody`, unchanged).

## Explainer
What changed: the "link two cases" route now checks its body against the contract's schema before it does anything. A missing, malformed or extra field gets 422 with the field named, and nothing is written.
Why: main has been red since RQ-07 part 1. The new route `POST /api/runtime/cases/:id/links` handed its body to the service, which parsed it through a one-argument helper. The input check does not count that helper as a zod parse, so every PR's `parts (9)` failed (shown on #6571). Fixing main comes first (main always works).
What could break: a client that sent a bad link body used to get 400 from the service and now gets 422 from the route. Only the API and this row's check call the route (part 2's screen is not built yet). A self-link, another firm's case and a duplicate link still get the service's own answers (400 SELF_LINK, 404, 409).

## What and why
Row CSV1-RQ07-ZOD, item R1.3 (case links, RQ-07). The route `features/case-links.ts` `link` now runs `CaseLinkBody.safeParse(b ?? {})` and passes only the parsed data to `CaseLinks.link`. A failure answers `FIELD_ERROR_STATUS` (422) `INVALID_BODY` with `fieldsOf(error)`, the same pattern as `features/case-at-risk.ts`. The routes read no query. The route was **not** added to the reviewed list: `ALLOW` stays empty.

## Plan
1. Parse in the route (done). 2. Add RQ-07 check lines for a missing and a malformed field (done). 3. Run both checks on a fresh isolated copy, plus the typecheck (done). 4. Reviewer on the exact head.

## Done when; stop after 2 tries
* `check_csv1_inputs.ts` passes on a fresh isolated copy: lines 3, 5, CS-V1 DW2 pass and CS-V1 DW5 (pass and fail) are green and the rest are unchanged. **Result: 100 PASS, 0 FAIL, exit 0** (`isolated.sh runtime_rq07zod 4791 start --ttl 60`, stopped in the same command).
* RQ-07's check passes with one new line each for a missing field and a malformed field (422). **Result: 26/26, exit 0.** New lines: "CS-V1 RQ-07 route fail: a body with a missing field (no toCaseId) is 422 naming toCaseId and never reaches the service (so nothing can be written)", "CS-V1 RQ-07 route fail: a body with a malformed field (toCaseId not an id) is 422 naming toCaseId and never reaches the service …", plus "CS-V1 RQ-07 route pass: a correct body reaches the service".
* Typecheck: no new errors. **Result: `PASS no new type errors (15 known, 0 fixed)`, exit 0.**

Mutation: features/case-links.ts back to origin/main's controller (body handed on unparsed) -> check_csv1_inputs "3: every case-side body and query reaches a zod parse", "CS-V1 DW2 pass", "CS-V1 DW5 pass", "CS-V1 DW5 fail" fail (exit 1)
Mutation: route.link without the safeParse -> RQ-07 "CS-V1 RQ-07 route fail" (missing and malformed) fail: the body reaches the stubbed service, which answers 200 (reasoned by the builder and by round 1's reviewer, not run on a copy)

Duplicate check: searched open PRs, remote branches (CSV1-RQ07-ZOD, case-links zod, check_csv1_inputs, csv1, case-link) and main's code; none. The only similar branches (runtime-csv1-check, runtime-csv1-schemas, fix-flaky-csv1-qa206, runtime-pf19r-case-links) date from November and are older CS-V1/PF-19r work, not this.
Docs read: none (no new library API; zod `safeParse` and the app's `fieldsOf` are used as in case-at-risk.ts)
Card unchanged: no entry point, invariant, table or test line of the api-features card changes.

On the demo: nothing visible (API only; the demo copy is untouched). Cost: US$0, live AI off.

## Review
Round 1 (screen-reviewer, `product/qa/reviews/claude-runtime-csv1-rq07-zod.review.md`): Approve 6ce97edafb, 0 Important, 1 Nit, 1 Pre-existing. Nit (the test line names said "nothing written", but the stub cannot write): fixed in this commit, and the lines now say "never reaches the service". Pre-existing (the service's own `parsed()` still answers 400): outside the Touch list, see Questions. This commit also moves the body file to `product/qa/reviews/`, where the opener reads it (it was at the repo root).

## Questions
None. A note for the tech lead: the service's own `parsed()` in `api/src/case-links.ts` still answers 400 for a bad body when it is called directly (RQ-07's existing DW1 lines). That file was outside this row's Touch list, so I left it. Recommendation: a later RQ-07 row should drop it, or make it 422, so the route and the service answer the same.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPZ5YMaJHXSYXfiPZG
