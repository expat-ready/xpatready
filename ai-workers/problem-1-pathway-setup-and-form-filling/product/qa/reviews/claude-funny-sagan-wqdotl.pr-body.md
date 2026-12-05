Title: runtime: R1.10 — QA-861, QA-862: a malformed client, note or firm id is the one 404 before the body or query

Started by Lead 31 (5 Dec, ~21:2x IST) for the runtime lane. Server-only: no change to who may do what, only the error code for a malformed path id. QA-862's owner line said screens; the fix is server-only, so this runtime lane takes both (Lead 31's brief).

**What and why.** R1.10 (checking every input), the tech lead's ruling on #2619: a malformed id is the one 404, answered before the body or the query is read. qa's nightly (after-merge 47493440539, 5 Dec) found two controllers that never pass their path ids through `idParam`:
- **QA-861** `ClientNotesController` (`api/src/case-notes/routes.ts`): `POST /api/runtime/clients/not-a-uuid/notes` and the three `PUT …/notes/:noteKey/{text,pin,visibility}` answered 400 on the body. Now all six handlers wrap `idParam(id, "client")`, and the four with a note `idParam(k, "note")`, as the case notes controller beside it does.
- **QA-862** `AccessReportController` (`api/src/platform/audit/access/report.ts`): `GET /api/system/firms/not-a-uuid/access-report[/export]` answered 422 on the query. Now `idParam(id, "firm")` is the first thing in both handlers (in the export, before the HEAD refusal and the query).

**Plan.** (1) wrap the ids in the two controllers; (2) add the probes to the two route suites that already mount these controllers; (3) mutation: revert the fix, see the new lines fail; (4) j_10 W2 platform and W5 twice on fresh isolated copies; (5) mark both rows Fixed in `qa/BUGS.md`.

Done when:
- not-a-uuid → 404 NOT_FOUND on all eight routes, with a body or query that would otherwise be refused, and a valid id unchanged — `tests/check_csnt1_notes.ts` lines "QA-861 fail" (six client routes, four note routes) and "QA-861 pass" (valid client: add 201, list, versions and edit 200, a bad body still its field error); `tests/check_aud3_access.ts` line "QA-862 fail/pass" (report and export, no audit line; a valid firm with no dates still 422 DATES_REQUIRED).
- j_10 W2 platform and j_10 W5 pass twice on fresh isolated copies built from this branch.
- pr-suites and ci green; QA-861 and QA-862 marked Fixed in `qa/BUGS.md` (qa's retest closes them).
- Stop after 3 tries on any one step.

**Checks and results** (cloud copy, 5 Dec, head of this branch):
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_csnt1_notes.ts`: exit 0, 59 passed, 0 failed.
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_aud3_access.ts`: exit 0, 68 passed, 0 failed (round 2 adds a HEAD probe: not-a-uuid on the export's HEAD is 404, before its 405).
- Mutation: with `api/src` reverted to origin/main (tests kept), check_csnt1_notes 57 passed, 2 failed (`[400,"INVALID"]` on the POST and the three PUTs); check_aud3_access 67 passed, 1 failed (`[422,"DATES_REQUIRED"]`, `[422,"INVALID"]` on both routes). Fix restored: both green.
- j_10 (isolated copy `rt_qa861` on :4461, started and stopped in the same command, `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`): two fresh copies, run 1 and run 2 (each exit 1: 14/19 and 15/19, the reds outside this PR).
  - **J-10 W5 case side: PASS on both runs** (115 routes, 113 probes, none off; the nightly's four client notes routes at 400 are gone).
  - **J-10 W2 platform: the access report's probes are gone from the failures on both runs** (0 of the listed probes name `access-report` or `clients/:id/notes`; the nightly listed "access report ×2 (422)"). **The line itself still FAILS on both runs**, identically: 67 probes on 17 routes, every one a body probe answered 404 because the path key has no Sample value (QA-863's class, test-only, qa's lane): `firm-switches/:switchName` ×4, `public/sign/:token/*` ×19, and routes QA-863 does not name: `system/banners/:id` ×11 and `/end` ×5, `system/platform-settings/:key` ×6 and `/revert` ×6, `system/switches/:key` ×5, `platform/tasks/bulk` ×6, `platform/saved-views[/:id]` ×2, `system/erasure/requests/:id/cancel`, `system/maintenance`, `platform/custom-fields/values/:kind/:id` (1 each). See the question below.
- `node P/tools/graph.mjs --check`: exit 0. `count-any --against origin/main`: 413 → 413.

Mutation: reverted the two controllers' `idParam` wraps to origin/main; the three new QA-861/QA-862 lines fail (400 INVALID / 422 on the body or query), every other line still passes; restored, all pass.

Duplicate check: searched open PRs (QA-861, QA-862, case-notes/routes.ts, access/report.ts; Lead 31 at 21:2x IST, and again before push), `qa/BUGS.md`, `BACKLOG*.md`; none.

Docs read: none (no new library API; `idParam` is the app's own helper).

Explainer: a person never sees this; an API caller who sends a broken id now gets "Not found" every time, instead of a body or date error that suggests the record exists.

**Before and after:** nothing visible (server answers only).

**On the demo:** nothing to try on a screen; `curl -X POST :4400/api/runtime/clients/not-a-uuid/notes -d '{}'` now answers 404.

**Cost:** US$0 (live AI off).

**Reviewer:** screen-reviewer on the head (REVIEW.md); no breaker (no change to who may do what). The Approve line is staged below for the lane's comment.

**Review:** round 1 on 5912faa2e: Approve, 0 Important, 1 Nit (no HEAD probe for the claim "before the HEAD refusal": added), 1 Pre-existing (under a support session, a malformed firm id on any `@ReadsFirm` route gets 403 SUPPORT_SESSION_REFUSED before the handler's 404; the ruling does not order them; for a later row).

**Questions:**
1. **Question for the tech lead: "j_10 W2 platform passes twice" cannot be met by this PR.** Its line fails on both runs on 67 body probes answered 404 for want of a Sample path value (QA-863's class, qa's lane), none on this PR's routes; the access report's own probes now answer as ruled. Recommendation: accept this PR on "the access report is gone from W2 platform's list, twice" and widen QA-863 to the routes listed above (banners, platform settings, system switches, tasks bulk, saved views, erasure cancel, maintenance, custom-field values), for qa.
