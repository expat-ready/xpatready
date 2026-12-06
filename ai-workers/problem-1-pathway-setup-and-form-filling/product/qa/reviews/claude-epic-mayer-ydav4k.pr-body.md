Title: runtime: R1.118 — QA-877: each plan-gated feature records its usage line (FeatureUsage.used wired)

**What and why.** QA-877 (Gap, Major): no feature called `FeatureUsage.used`, so the Usage tab (SA-9-8, PF-118 part 3) would always be empty. This PR adds one usage line at each plan-gated feature's entry point, as BACKLOG PF-118 part 2 and SA-9-9a say. Lead 32's brief, 6 Dec. No migration, no shared contract changed (`api/src/runtime.ts` gets one import and one line).

**Which features are plan-gated (listed here, as PF-118 part 2 asks).** On main a plan gates limits only (seats, active cases, storage); no feature flag exists yet. So the plan-gated entry points are the three that check the firm's plan through EntitlementPort:
* `staff_invite`: `PlatformIdentity.invite` and `inviteBatch` (`api/src/platform/identity/service.ts`; the seat limit), after the invitation is committed; a batch with no invited row writes none.
* `case_open`: `Runtime.createCase` (`api/src/runtime.ts`; active case limits), after the case is opened; a replayed opening (same idempotency key) writes none.
* `document_upload`: the upload rail's finish (`api/src/platform/files/uploads/rail.ts`; the storage limit through EntitledFiles), after the `plat_file` row commits; a repeated finish writes none. Not in `EntitledFiles.put`, because that also stores files the system makes itself (rendered messages, exports, sealed PDFs). The rail is also what the nightly "documents uploaded" number counts (`plat_file`), so the two agree.

**How.** `analytics/usage.ts` gets `PLAN_GATED` (the three codes), `bindFeatureUsage` (bound once at start-up in `features/platform-analytics.ts`) and `featureUsed(firm, feature)`, the one line each entry point adds. It never throws: a failure to record is logged and the feature goes on. **Demo firms:** a demo firm's use is kept like any other event, and the nightly job leaves it out of every Usage number by reading the marker at run time (already on main, `nightly.ts`). So a firm moved out of demo is counted on the next run (SA-9-23). An earlier head of this PR filtered demo firms at write time; that broke `check_pf118_snapshot.ts`'s SA-9-23 line and was reverted. The line stays firm, feature and day only, with no money figure (SA-9-9a, SA-9-25).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-118 part 2 names the port, no other row wires it), open PRs (`FeatureUsage`, `featureUsed`, `QA-877`: none), main's code (`git grep FeatureUsage api/src`: only the port and its provider) and qa/BUGS.md (QA-877 only); none.

Done when:
* A check proves that one use of each plan-gated feature adds its usage line and a demo firm's use adds none, twice on fresh copies: `tests/check_qa877_feature_usage.ts` (U1 one use of each → its line (staff_invite, case_open, document_upload) and the nightly Usage numbers count the firm once per feature; a second use the same day → no second line; no line for a refused invitation, an all-flagged batch, a replayed opening, an opening the plan refuses, a repeated finish, or a finish PF-F4 refuses; U2 marked Demo → every use succeeds and the nightly Usage numbers count none of them, the events kept; marker cleared → the next count includes them; U3 columns firm, feature, day only).
* QA-877 marked Fixed by this PR (`qa/BUGS.md`).
* pr-suites and ci green.

Stop after 3 tries.

Mutation (run on isolated copies at 3235872fe7, the code then put back): the single-invite line removed → U1 pass and U1 second-use fail; a `featureUsed` call added in `Runtime.createCase`'s early replay return → the replay line fails (and the lines after it). The demo exclusion is the nightly query's own (main); U2 pass fails if it counted the demo firm.

Explainer: a firm's use of each paid-for feature (inviting staff, opening a case, uploading a document) now leaves one de-identified line per day, so the console's Usage tab will show which features firms actually use. Our own demo firms are left out.

**Checks and results.** Filled in below after each run:
* `check_qa877_feature_usage.ts` on fresh isolated copies (started and stopped in one command): 15/15 at e70e6ad560 (copy qa877g); 15/15 at e70e6ad560 again (copy qa877h): twice on fresh copies, each started and stopped in one command. Earlier heads: 9/9 twice (81cb835a57), 13/13 twice (3235872fe7).
* Touched files' suites (`run-suites.sh --only`): at 3235872fe7: check_csd1u_staff_door 30/30, check_pf15_limits 69/0, check_pf15c_case_limits 11/11, check_pf4c_batch_invite 24/0, check_pff2_uploads 52/0, check_qa877_feature_usage 13/13; check_pf118_snapshot failed its SA-9-23 and SA-9-8 lines (the write-time demo skip, fixed in e70e6ad560: 45/0 there); check_pf4_identity failed in run-suites only because its .ts copy is named runtime_pf4 and it reads xr_studio_pf4 (`STUDIO_DB` is passed to .cjs suites only, run-suites.sh:400; not this PR); by its own usage line 120/120 at e70e6ad560.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0) · `count-any.mjs --against origin/main`: exit 0 (413 at base, 413 now)

**On the demo:** nothing to see yet. The Usage tab is PF-118 part 3. Underneath, after inviting someone, opening a case or uploading a document on :4400, `platform_feature_usage` holds one line for that firm and day.

**Cost:** US$0 (live AI off, no model call). Context share: one runtime session.

Docs read: none (no new library API)

Card unchanged: api-platform's frozen lines; this row's items are in `api/src/platform/MODULE.rows/QA-877.md`.

**Questions**
1. Question for the tech lead: "plan-gated" read as the three entry points that check the plan's limits (above). The qa report's recommendation was the five SA-9-9 modules; two of them (assessments run, automatic messages sent) are not plan-gated on main, and the requirements mark the plan-gated feature list FOUNDER-CONFIRM (SA-09 open item 5). Recommendation: keep these three now; add a feature's line when PF-17's or SA-12's feature list lands, one line each.

2. Question for the tech lead: resending an invitation and reactivating someone also check seats, but they are not a new use, so they record nothing (the code comment says so). Recommendation: keep that.
3. Question for the tech lead: Demo › Sample case opens a case through `createCase`, so it records `case_open` for that firm (the demo button is closed in production, QA-621). Recommendation: leave as is and note it.

**Review (REVIEW.md):**
* Round 1 on 81cb835a57: Changes. I1 (no fail side for case_open and document_upload placement) fixed in 3235872fe7: replay, plan refusal, repeated finish and refused finish lines, after clearing the day's rows; mutation run caught a usage call on the replay path. N2 (hard-coded zone) fixed in 3235872fe7. N3 (run lines) filled.
* Round 2 on 3235872fe7: Approve, N4 (limit put back outside restore) fixed in the head below.
* Then `check_pf118_snapshot.ts` failed on SA-9-23 (the write-time demo skip); fixed in e70e6ad560. A fresh reviewer read the whole head (REVIEW.md §6): Changes, I1 (records still said "a demo firm writes none") fixed in the PR body, the bug row, the module row and the check's header; N1 (limit and demo marker put back only in `restore()`, only the check's own marker) fixed; N2 (an unbound port records nothing) noted in the module row.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiT3F3YjG2jexbeT9XY
