# qa capability R1.22: read of walks run 47775662829 (7 Dec ~15:4x IST)

Cloud qa, Opus 5.5 medium, for Lead 50 (Founder desk 3's start, qa lane Q-22). Main read at 735c64b6d. Live AI off, US$0, nothing dispatched.

## Verdict
**Partial (unchanged); Works held for a fresh walk of j_22 on main's head.** The run is good evidence for its own head but main has since changed code R1.22's screens run through.

## The run
* walks run 47775662829, event push, head b86e983704ff5b3994ccaaf22b21f702a38bc0b5 = the merge of #5677 (main), conclusion success.
* Job `walk j_22` (146482347625): success. j_22 covers clause 1 (W1 hold banner on Home and Tasks, paused reads 402), clause 2 (W4 cancelling stays Active, "Cancels on"), clause 3 (W2-W4 the Owner downloads the full data on hold and when cancelling), clause 4 (W5 requested, ready, downloaded lines per download) and ends at R1.23's first step (W6, Branding).
* The four R1.22 clauses in `qa/clauses.tsv` are already `confirmed` (aa8cca580, `qa/reports/2026-12-07-capability-R1.22.md`); this read changes none of them.

## Why not Works now (the brief's own stop)
Main moved 96 commits after b86e983 (to 735c64b6d). No later walks run on main includes j_22 (47791392768 and 47780938260 walk j_60 only; the rest skip). Among the later changes, **PF-4br part 2 (#5530, merged as e6aa6de2a7)** rewrites `web/src/modules/platform/session.ts` (the staff token kept in memory and refreshed through an HttpOnly cookie, a "restoring" state for a new tab) and `PlatformFrame` in `web/src/modules/platform/frame.tsx` (which renders `HoldBanner`, clause 1, and wraps Plan and billing and the export page, clauses 2-3). j_22 hands its session to each tab through `sessionStorage["xr-staff-session"]`; the new code still reads that shape (session.ts, the stand-in's per-tab copy), so I expect j_22 to stay green, but that is a reading, not a walk. Also changed: IR-9's plain words in `api/src/platform/audit/firm-read/render.ts` (the activity log's words; j_22 W5 counts audit rows in SQL, so not on its path) and the TRIAL tip in `billing-contract.ts` (not a hold or cancel status).

P-339 asks for the walk on main's head; the brief says to ask the Lead, not dispatch. Asked: `gh workflow run walks.yml --ref main -f journeys="j_22"`.

## Questions for the Lead
1. Dispatch j_22 on main (735c64b6d or later). On green, a qa follow-up writes R1.22 Works with that run id.
2. The brief named "the A601 narrowing: clause 2 = stored and attached under Documents". R1.22's clause 2 on main is "cancel keeps use to the period end (P-916)"; no R1.22 clause mentions Documents. I read that line as belonging to another row and scored the clauses as recorded.

## Suggestions
* *Later*, *Scaffolding*: walk-plan.mjs's push plan could also walk the journeys of Works-pending rows whose screens import a changed shared file (session.ts, frame.tsx), so a run on main's head exists without a hand dispatch.
