Title: runtime: R1.118 — QA-877: each plan-gated feature records its usage line (FeatureUsage.used wired)

**What and why.** QA-877 (Gap, Major): no feature called `FeatureUsage.used`, so the Usage tab (SA-9-8, PF-118 part 3) would always be empty. This PR adds one usage line at each plan-gated feature's entry point, as BACKLOG PF-118 part 2 and SA-9-9a say. Lead 32's brief, 6 Dec. No migration, no shared contract changed (`api/src/runtime.ts` gets one import and one line).

**Which features are plan-gated (listed here, as PF-118 part 2 asks).** On main a plan gates limits only (seats, active cases, storage); no feature flag exists yet. So the plan-gated entry points are the three that check the firm's plan through EntitlementPort:
* `staff_invite`: `PlatformIdentity.invite` and `inviteBatch` (`api/src/platform/identity/service.ts`; the seat limit), after the invitation is committed; a batch with no invited row writes none.
* `case_open`: `Runtime.createCase` (`api/src/runtime.ts`; active case limits), after the case is opened; a replayed opening (same idempotency key) writes none.
* `document_upload`: the upload rail's finish (`api/src/platform/files/uploads/rail.ts`; the storage limit through EntitledFiles), after the `plat_file` row commits; a repeated finish writes none. Not in `EntitledFiles.put`, because that also stores files the system makes itself (rendered messages, exports, sealed PDFs). The rail is also what the nightly "documents uploaded" number counts (`plat_file`), so the two agree.

**How.** `analytics/usage.ts` gets `PLAN_GATED` (the three codes), `bindFeatureUsage` (bound once at start-up in `features/platform-analytics.ts`) and `featureUsed(firm, feature)`, the one line each entry point adds. It never throws: a failure to record is logged and the feature goes on. `FeatureUsage.used` now writes nothing for a demo firm (`INSERT … SELECT … WHERE NOT EXISTS platform_firm_demo`). The firm reads its own marker row under PF-12's wall, so the marker is read at each use: a firm whose marker is cleared counts again from its next use. The line stays firm, feature and day only, with no money figure (SA-9-9a, SA-9-25).

Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-118 part 2 names the port, no other row wires it), open PRs (`FeatureUsage`, `featureUsed`, `QA-877`: none), main's code (`git grep FeatureUsage api/src`: only the port and its provider) and qa/BUGS.md (QA-877 only); none.

Done when:
* A check proves that one use of each plan-gated feature adds its usage line and a demo firm's use adds none, twice on fresh copies: `tests/check_qa877_feature_usage.ts` (U1 one use of each → staff_invite, case_open, document_upload; a second use the same day → no second line; a refused invitation and an all-flagged batch → none; U2 marked Demo → none, cleared → lines again; U3 columns firm, feature, day only).
* QA-877 marked Fixed by this PR (`qa/BUGS.md`).
* pr-suites and ci green.

Stop after 3 tries.

Mutation: with the three `featureUsed` lines removed (main as QA-877 found it), U1 pass, U1 batch and U2 fail fail (no lines). With the demo `NOT EXISTS` removed, U2 pass fails (three lines for the demo firm).

Explainer: a firm's use of each paid-for feature (inviting staff, opening a case, uploading a document) now leaves one de-identified line per day, so the console's Usage tab will show which features firms actually use. Our own demo firms are left out.

**Checks and results.** Filled in below after each run:
* `check_qa877_feature_usage.ts` on fresh isolated copies (started and stopped in one command): RUNS_LINE
* Touched files' suites (`run-suites.sh --only`): SUITES_LINE
* `graph.mjs --check`: GRAPH_LINE · `count-any.mjs --against origin/main`: ANY_LINE

**On the demo:** nothing to see yet. The Usage tab is PF-118 part 3. Underneath, after inviting someone, opening a case or uploading a document on :4400, `platform_feature_usage` holds one line for that firm and day.

**Cost:** US$0 (live AI off, no model call). Context share: one runtime session.

Docs read: none (no new library API)

Card unchanged: api-platform's frozen lines; this row's items are in `api/src/platform/MODULE.rows/QA-877.md`.

**Questions**
1. Question for the tech lead: "plan-gated" read as the three entry points that check the plan's limits (above). The qa report's recommendation was the five SA-9-9 modules; two of them (assessments run, automatic messages sent) are not plan-gated on main, and the requirements mark the plan-gated feature list FOUNDER-CONFIRM (SA-09 open item 5). Recommendation: keep these three now; add a feature's line when PF-17's or SA-12's feature list lands, one line each.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiT3F3YjG2jexbeT9XY
