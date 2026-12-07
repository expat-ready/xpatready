runtime: J10-PROBES — j_10 21/21: three by-design missing lines join the PF-28 exceptions (Lead 47), the email reply's text probed at 100,001

**J10-PROBES (Lead 46's row; ruled by Lead 47, 7 Dec 12:2x IST), runtime lane.** Test-only. It touches three files: `tests/pf28-allow-list.json`, `tests/check_pf28_inputs.ts` (the ceiling) and `tests/journeys/j_10.ts`. No product code, no schema, no migration, no shared contract. Live AI off, US$0, no priced button pressed.

## Explainer
What changed: j_10 (R1.10, checking every input) now passes on main, 21/21.
* **The routes the row names need no change here.** #5653 (QA-863) gave j_10 a real path key for each, before this row: `PUT /api/platform/firm-switches/:switchName` uses the switch `escalation`, the money statement routes use the party kind `person`, and calendar connect uses `google`. The product is right on all three: an unknown key is the one 404 before the body is read. So nothing was changed to read the body first. Nightly 47732223162 ran before #5653 merged (05:47 UTC). On main at aa8cca580d, W2 money and sales show 0 failing probes, and firm-switches is not listed.
* **Three by-design lines join the PF-28 allow-list's exceptions (Lead 47: the platform rule, PF-28).** They are `POST /api/system/staff/:id/resend-invite missing`, `…/cancel-invite missing` and `POST /api/system/erasure/requests/:id/cancel missing`. An empty body is valid on these doors (the reason or note is optional: `ReasonBody` in `system-identity/staff.ts`, `NoteBody` in `erasure/service.ts`), so the sweep's random id honestly answers the missing record's 404. That is the same case as end-sessions and reactivate (Lead 28, #3487). An unknown field, a wrong type and a malformed id are still probed on all three. `EXCEPTIONS_CEILING` goes from 37 to 40, with the ruling named beside it. Each line keeps the "By design (awaiting the tech lead): " start that `check_pf28_inputs.ts`'s REASON pattern requires, and names Lead 47's ruling in its text, as the Lead 28 lines do.
* **W3: the email reply's `text` is probed at 100,001** (Lead 47: 100,000 is intended for email, quoted threads, reviewed in #5612; `platform/messages/channels/mailbox/reply.ts` `Text`). Only that one field on `POST /api/platform/emails/:id/reply` changes. Every other body field stays at 20,001.

Why: Lead 46's row (nightly 47732223162, walks batch 1). The listed routes were already fixed by #5653. The two lines left on main needed the tech lead's ruling, and Lead 47 gave it.
What could break: nothing in the app. The allow-list is three lines longer, so those three `missing` probes are no longer counted as failures. Their unknown, wrong-type and malformed-id probes still are.

## Plan
1. Duplicate check (below). 2. Run j_10 on main as it is now and name each failing line. 3. Questions to the tech lead (answered by Lead 47). 4. The three allow-list lines and the ceiling, as ruled. 5. j_10's email-reply length. 6. j_10 twice and `check_pf28_inputs.ts` on fresh copies. 7. Opus reviewer on the exact head.

## Done when; stop after 3 tries on any step
* **j_10 21/21 on an isolated copy, twice.** Done: two fresh copies, both 21/21, exit 0 (below).
* `check_pf28_inputs.ts` passes with the new ceiling (DW7: every exception has its written reason; the list never grows past its ceiling). Done: 51/51, exit 0.

Mutation: the walk's before and after on fresh copies of the same main. Without these changes (aa8cca580d, run 6), j_10 gave 19 PASS, 2 FAIL, exit 1. The FAILs were W2 platform on the three `missing → 404` lines, and W3 on `POST /api/platform/emails/:id/reply text → 422` (20,001 is allowed there, so the 422 named only the missing idempotencyKey). With them, 21/21. The ceiling's guard is unchanged: `check_pf28_inputs.ts`'s DW7 line ("the allow-list never grows past its committed size") still compares the count with the ceiling, now 40. I did not run a separate 41-line mutation.

## Checks and results (on 5ba05cc96f)
* j_10, `isolated.sh j10_<port> <port> start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`, each copy started and stopped around its run: :4411 **21/21, exit 0**; :4412 **21/21, exit 0**.
* `check_pf28_inputs.ts 4487 xr_studio_runtime_pf28` on a fresh copy: **51/51, exit 0**.
* `npx eslint tests/journeys/j_10.ts tests/check_pf28_inputs.ts`: exit 0. `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs --against origin/main`: 413 at base 413 (no rise).
* `run-suites.sh --changed`: j_10.ts reaches about 35 suites only through walk-plan.mjs, and on #5653 that run hit the 15-minute cap. Run here instead: the two suites these files feed directly (j_10, `check_pf28_inputs.ts`). The PR's GitHub check runs the rest.
* Walk by screens: none. Test-only; W1, j_10's one screen step, passes.

Duplicate check: searched BACKLOG*.md (J10-PROBES, j_10, QA-863), qa/BUGS.md (QA-863, QA-882..884), the open PRs (j_10, J10, QA-863, PF-19mi: none open) and main's j_10 history; found QA-863 (#5653, merged) for the three routes the row lists. Reported to the tech lead, and Lead 47 then ruled the two remaining lines into this row.
Docs read: none (no new library API)
Card unchanged: yes (test-only).

On the demo: nothing changes. The nightly's walks batch 1 runs j_10.
Cost: US$0.

## Questions
None open. Lead 47 ruled both (7 Dec 12:2x IST).

## Review
Round 1 (Opus reviewer, on a58bc596ff; the code is 5ba05cc96f): **Approve**, 0 Important, 1 Nit, 0 Pre-existing (`qa/reviews/claude-runtime-j10-dec7.review.md`). The reviewer read the code and did not re-run.
* Nit (the 404 is "claimed, not observed": j_10 skips `{}` on an excepted route): answered, no change. It was observed: run 6 on main at aa8cca580d, before these lines existed, sent `{}` to all three routes and each answered `missing → 404` (the W2 platform FAIL quoted under Mutation).
Reviewer: Approve a58bc596ff1683c5e21e122814b07ac064cc11a4
(staged for the Lead to post, P-911; every commit after a58bc596ff is records only: the review file and this body)
