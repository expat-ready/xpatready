Changed shared file: none (no migration, no schema, no contract). Web only: one new screen folder plus small edits named below.

## Explainer
What changed: a firm's Owner can now get a copy of all the firm's data by screens. My account has a new entry, **Security & your data**, with two cards: **Export** and **Activity log** (moved here from its own menu line). On Export the Owner presses "Request a download", sees it Queued, then Ready by itself, presses Download and gets the zip; the history row then reads Downloaded. Admins see the history and are told in words that only the Owner can request. When the firm is on payment hold or set to cancel, Plan and billing (and the Export page) show **Download your data**: "Your data will be permanently deleted on 3 Feb 2027. Download it now and keep your own copy for as long as your professional rules require."
Why: R1.105 W4 (a leaving firm is exported) and R1.22 (the Owner downloads the full data from the hold page or Settings) had the API (PF-11 part 1) but no screen. AG-16-20 §3.5, SA-2-33, SA-2-38.
What could break: (1) The Activity log's menu line is gone; people reach it through Security & your data (address unchanged). j_87, j_88 and check_aud4s now walk the new way. (2) `AccountSection.key` now also takes a list (any one of them); every other entry still uses one key or null. (3) Plan and billing draws one more section while on hold or set to cancel.

Rules settled: the export's keys, states and owner-only request: AG-16-20@87555207; the Owner downloads in Trial, Active and Payment hold, each download recorded: SA-2-33@606e02e0; the hold and cancellation wording, facts only (date and how to download, no regulator, years or duty): SA-2-38@041dd054; the Activity log moves under Security & your data: AUD-4s concept C5 and the PF-11s (note) row. Mine (Sample, said in the concept): the 3-second refresh while Queued, the one-word state names, "Someone in your firm" for a requester with no display name.

## What and why
PF-11s, exactly as its BACKLOG row and its note row (Lead 31, 5 Dec). Concept addendum to PF-5s r2: `product/screens/PF-11s/concept.md` (C1–C6), challenged by a fresh reader (`challenge.md`: Changes, 3 Major, 8 Minor, 3 Nit; every one answered there, fixed or named below).
* **C1 Where:** My account › Security & your data (`/platform/your-data`), an index with Export (`/platform/your-data/export`) and Activity log (`/platform/activity-log`, unchanged). The entry shows with any of `agent/firm-data-export:list`, `:request` or `agent/audit:read`.
* **C2 Who:** the server's keys only. Owner: request and download their own. Admin: history, and "Only the firm's Owner can request a download; only the person who requested it can download it." Others: no entry; by address, a no-access notice.
* **C3 Status:** Queued, Ready, Downloaded, Expired, Failed; the list is read again every 3 s while one is Queued; one `role=status` region says Queued after the press (focus there) and Ready or the failure when the person's own request moves.
* **C4 Hold page:** on Plan and billing while `hold` or `cancelAtPeriodEnd`: Download your data with `hold.deletionDate` from `GET /api/platform/billing`; the Owner's link opens Export; others get the words. The Export page shows the same line at its top.
* **C5/C6:** one operationId per press, kept across a lost answer; the zip saved under the server's file name; nothing saved if the session changed meanwhile.

Files beyond the row's Touch line, each with its reason: `account-sections.ts` (the note row: move the Activity log entry; the any-of key), `audit/activity-log-page.tsx` (its crumbs: Security & your data › Activity log), `routes.tsx` (two route lines), `saas/billing-page.tsx` (one line: the panel, C4), `tests/check_aud4s_activity_log_browser.ts`, `tests/journeys/j_87.ts`, `tests/journeys/j_88.ts` (they walked the old menu line; challenge M1).

## Plan
1. Concept addendum (done) and a fresh challenge (done, answered). 2. Contract, Export page, hub, panel (done). 3. `tests/check_pf11s_export_browser.ts` (done, 24/24). 4. The moved entry in the other walks (done). 5. Reviewer and breaker on the exact head.

## Done when; stop after 3 tries on any step
A journey check walks j_105 W4's screen half as a leaving firm's Owner (request, Ready, download) and a non-Owner refused in words; keyboard only, axe-core clean at 1024 and 1440; it passes twice on fresh isolated copies; pr-suites and ci green; the Approve line staged; the branch pushed with this file. The checks, in `tests/check_pf11s_export_browser.ts`:
* **EX1:** the sample firm's Owner, by keyboard from the menu: Security & your data → Export → Request → Queued → Ready (said in the status region) → Download (a zip, "PK", `firm-data-YYYY-MM-DD.zip`) → the row reads Downloaded; one requested and one downloaded audit line.
* **EX2 (fail):** an Admin sees the Downloaded row but no request or Download button, and the owner-only words; underneath, the Admin's POST is 403. A Case Officer has no entry and sees the no-access words.
* **EX3 (R1.105 W4's screen half):** the leaving firm on payment hold: Plan and billing shows the panel with the deletion date from the billing record; the Owner follows the link by keyboard, the Export page repeats the line, requests (Queued, then Ready) and downloads the zip. The firm's Admin sees the line and the owner-only words, no link. A firm not on hold or set to cancel has no panel.
* **EX4:** axe (WCAG 2.2 A/AA) clean and no sideways scroll at 1024 and 1440 on the index, Export (Owner and Admin) and Plan and billing on hold.
* Also: no page error, no request leaves the app (no Stripe call); the panel's words name no regulator, years or duty (checked on the real text and on a stand-in that must fail).

Mutation: export-page.tsx request button shown without agent/firm-data-export:request -> EX2 "an Admin sees the history ... but no request button" fails (exit 1)
Mutation: download-panel.tsx panel line without the deletion date -> EX3 "shows Download your data with the deletion date" fails (exit 1)
Mutation: export-page.tsx status region not told when the row turns Ready -> EX1 "the same region then says it is ready" fails (exit 1)
Mutation: account-sections.ts Security & your data keyed on agent/firm-data-export:list only -> C1 "shown with any of the export keys or agent/audit:read" fails (exit 1)

## Checks and results
* `tests/check_pf11s_export_browser.ts` on a fresh isolated copy (`isolated.sh pf11s 4471 start AI_LIVE=off PLATFORM_IDENTITY=local`): run 1 22/22 (before the challenge's fixes), run 2 24/24 exit 0.
* `tsc --noEmit` (web) exit 0.
* Further runs, the suites and the reviewer's verdict: below as they land.

## On the demo
Once merged, at http://localhost:4400 sign in as the sample firm's Owner: My account › Security & your data › Export › Request a download; wait for Ready; Download. As an Admin the same page shows the history only.

## Notes for the tech lead
* **Source gap (challenge m9):** SA-2-38 wants the deletion date on the cancellation confirmation too, but while a firm is only set to cancel the billing record has no deletion date; the panel then says only how to download (not invented). Recommendation: PF-5 adds the planned deletion date to `GET /api/platform/billing` once cancel-at-period-end is set.
* **Known, shared with PF-5s (challenge m10):** the deletion day is drawn in the browser's time zone, as PF-5s's own "kept until" line on the same page; one fix for both belongs to PF-5s.
* Pre-existing, not this PR: `module-cards.py` reports `api/src/MODULE.cases.md` at 41 lines (over 40) on main.

Card unchanged: web-only screen files under modules/platform; module-cards.py finds no module touched.
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (PF-11s, "Download your data", firm-export screen), open PRs and remote branches (pf11: runtime API branches only), main's web code (`saas/`, no export screen; `firm-export` only in the API) and qa/BUGS.md; none.
Docs read: none (no new library API; react-query `refetchInterval`, Playwright downloads and axe as already used in this repository).
Cost: US$0 (live AI off, no Stripe call, no paid run). Context share: under a quarter of this session.

## Questions
None open. Reviewer and breaker run next.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPUkMcvYLYSk81Tnpu
