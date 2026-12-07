# qa capability R1.22: Works on main's head (7 Dec ~18:4x IST)

Cloud qa, Opus 5.5 medium, for Lead 50 (Desk 3 dispatched the walk asked in `2026-12-07-capability-R1.22-run-read.md`). Live AI off, US$0, nothing priced.

## Verdict
**Works.** walks run 47824650786 (workflow_dispatch on main, head 38064eb3a2b21c4a52d6e2a74f43b4003a75c15a = main's head when read), job `walk j_22` (146648377089): **12 PASS, 0 FAIL**, 4 videos, 4 traces, 13 step shots. Main's head was unchanged when this row was written. Read from the job log (the artifact host is not reachable from this cloud copy; the log carries every step line).

## Clauses (qa/clauses.tsv, all confirmed at 38064eb3a)
1. Hold with a banner: W0 (Active firm, no banner, no download) and W1 (on hold: banner on Home and Tasks, Home loads, a paused read answers 402 PAYMENT_HOLD in words).
2. Cancel keeps use to the period end: W4 (set to cancel, stays Active, no hold banner, "Cancels on 27 Dec 2026").
3. The Owner downloads the full data on hold or cancelling: W2 (on hold, deletion date 4 Mar 2027 shown; by keyboard; zip with platform, case-side, client-money, front-office and 176 CSVs; README names contents, nothing masked), W3 (the Admin sees owner-only words, request refused 403), W4 (cancelling: no deletion date, the same full zip).
4. Every change audited: W5 (two downloads, two each of platform.firm_export.requested, ready, downloaded for this firm).
Next step: W6, the Owner reaches Branding (R1.23's first step) and its form opens. No page error; no request left the app (no Stripe call).

## Why this run, not 47775662829
That run's head (b86e98370) predated PF-4br part 2 (#5530: staff session and PlatformFrame) and later changes to `firm-export/platform-sections.ts` and `saas/billing-page.tsx`. This run includes all of them.

## Bugs
None new. Coverage and the headed walk were not redone here (done at aa8cca58, `qa/reports/2026-12-07-qaR122/`); this round only reads the GitHub walk P-339 asks for.

## Questions for the Lead
None.
