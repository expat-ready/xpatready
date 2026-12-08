Title: records: AG7109-0 in-browser editing spike

## Explainer
What changed: a spike report on editing a filled IRCC form in the browser (AG-7-109, founder ruling P-955), plus the harness that re-runs it. No app code, no switch, no migration.
Why: P-955 puts AG-7-109 in Release 1 and asks for a feasibility spike that sizes the build rows first (BACKLOG AG7109-0).
What could break: nothing that runs. The harness lives under `product/design/ag7109-spike-2026-12-08/`. It runs only when someone calls `run.sh`, in its own work folder, and it changes no app file. Every XFA switch stays off on main.

## What and why
`product/design/ag7109-spike-2026-12-08.md`:
1. **IMM 5257 round trip, browser half proven.** The engine's own browser worker, in headless Chromium, opened a copy of IMM 5257 that our writer filled (67 Sample values). Three boxes were edited, each autosaved as an engine op. Check form (the form's own Validate) came back complete, flag Yes. Save copy downloaded the PDF, and a fresh re-open shows the 3 edits. Our reader on the saved copy: 67 of 67 values equal, the 5 barcodes agree with the data (186 of 186), DocMDP and UR3 verified, earlier bytes kept. The app adapter `askXfaEngine` passes it. Exit codes 0 on all 7 steps.
2. **Adobe half: blocker named.** No Mac is attached to this session. The proxy refuses Adobe's download host (403), and that Linux Reader 9.5 is below IRCC's version 10 anyway. The Mac step is one command plus a look (report §3.3).
3. **18 Paper editions:** 2 open for editing (IMM 5257, 1295). 2 open but show nothing to edit (IMM 5645, IRM 0002: their flowed `lr-tb` body is not laid out). 14 are refused, each with the engine's own reason, in six gap classes.
4. **Sized:** view 3, edit 5, check 1.5, approve & download 2, edit record 1.5 = **13 lane-days**, each row with a Done when and a touch list. B170h Validate-in-app is not sized: it needs the founder's ruling with counsel (Unconfirmed: no counsel).
5. **28 Feb:** holds for IMM 5257 and 1295 if four conditions hold (the Mac line passes; the founder accepts the reach; B170h out unless ruled; O-1 host identity ruled). It does not hold for all 18 Paper editions.

## Deviations
* The Adobe re-open is not done: blocked, as named above. The row's Done when allows "proven or its blocker named with evidence".
* Run on Node 22.23.5 (the cloud's), not the pinned 24.21.0; the engine ran unchanged.
* For the run only, `/opt/homebrew/bin/openssl` was linked to the container's `openssl`, because our Python writer and reader call the Mac's path. No repository file changed for that.

## Questions for the tech lead
* Edit and Approve & download are new rows under P-955: should they take B170 letters (B170k, B170l) or AG7109-n ids?
* The Mac line (§3.3): to the founder's desk, or to the next Mac lane?

## Checks
* `bash ai-workers/problem-1-pathway-setup-and-form-filling/product/design/ag7109-spike-2026-12-08/run.sh <dir>`: step 0-6 exit 0 (8 Dec, 2 runs).
* Reviewer: a fresh Opus reviewer re-ran step 1 on its own copy (line below).

Live AI off, US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKoxK2ntX8B94anwCbE8
