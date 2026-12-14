# MINOR-BATCH-S2: break report (screens minor batch)

Commit under test: `04e043c549d79ecebd075da0e98c0efdc369511a` (base `e57e8e959`), branch `claude/elegant-fermat-izzody`.
Copy: `isolated.sh br_mb2 4444` with the `configured` checkpoint (140 s). Stopped and removed afterwards. US$0, live AI off.
Scope: only the three changes the batch lists: QA-186 (Review and release sentence), QA-177 (Source panel's starting
quote) and QA-179 ("Needs you" units). Driven with Playwright at 1440, 1024, 512 (about 200 % zoom) and 400 px, as
user-A (author), user-B (approver) and user-C (expert). `/api/draft` was mocked for the edge cases the checkpoint can't reach.

**Note on the working tree.** While I tested, another session had uncommitted edits in this same folder
(`source-panel.tsx:182` hint text, `check_minor_batch_s2.ts`, `qa/BUGS.md`). The 4444 bundle was rebuilt at 18:01 with that hint
edit. Only the hint wording differs from the commit; the quote logic is the same. Finding N1 is judged against the commit.

**Summary: 0 Important, 3 Nit, 3 Pre-existing**

## Findings

| # | Tag | Bug class | What I did, expected, actual | Where |
|---|---|---|---|---|
| N1 | Nit | stale hint | Opened the Source panel for a rule worth 21 whose own quote says "under 21 years". The quote is now filled in only when it states the number. At the commit, the hint under a filled-in quote still says "It must state 21; if it does not, copy the page's words that do", which can no longer happen. The uncommitted edit in the working tree ("…which states 21. Check it against the page.") fixes this; it is not in 04e043c5. | `web/src/components/source-panel.tsx:182` @04e043c5 |
| N2 | Nit | awkward zero count | Only library changes (mocked: 0 combination rows, 1 approved library change). Expected the sentence to name just the library change. Actual: "**0 draft changes** across **0 combinations** and 1 library change". It is correct now (before, it read "1 draft change across 0 combinations and 1 library change"), but "0 … across 0" reads as nothing to release. The same happens with only waiting library changes: "0 draft changes across 0 combinations; 2 more library changes still wait…". | `web/src/pages/release.tsx:70` |
| N3 | Nit | two totals on one screen | As user-B on /release (sentence "9 draft changes across 2 combinations and 73 library changes"), user-A added a rule and user-B pressed Release. The sentence updated to "10 draft changes…", and next to it the 409 alert said "The draft now has **83** changes, not 82". The draft bar's link also still reads "Review and release (83)". The sentence now leaves out the library changes, but the server's refusal and the link still count them, so the two numbers no longer match. | `release.tsx:37` sends the combined `changes`; message from the API release guard |
| P1 | Pre-existing | loading shows a count | Delayed `/api/catalogue` by 4 s. Programs' chip read "Needs you **0 combinations**" until the data came, while To review shows "…" in the same state (checked). The 0 came before the diff; the new unit makes it a sentence. | `web/src/pages/programs.tsx:245,314` |
| P2 | Pre-existing | loose number match | `statesValue` counts digits inside dates and codes. "Page dated 2025-12-17." states 17: PUT was accepted, 200, state `cited`. "(downloaded 2026-10-19)" states 19 and "page 2" states 2. The new prefill follows this rule, so a rule's quote of citations is filled in for an age that only appears as a date. Example: the demo's doc-rule quotes contain "2026-10-19", so an age of 19 would prefill. | `engine/states-value.ts` (statesInDigits) |
| P3 | Pre-existing | prefill over field limit | The demo doc-rule item quotes run to about 600 characters. When one "states" the number (P2), it is filled into a field labelled "up to 300 characters", and Save is refused. Before the diff every item quote was filled in, so this is no worse. | `source-quote.ts:6`, `source-panel.tsx:83` |

## What held

- **QA-186, checkpoint:** the server's `changes` 76 = 3 combination changes + 73 library changes. The sentence read "3/7/9/10 draft changes across 1/2 combinations and 73 library changes" for user-A, user-B and user-C at 1440, 1024 and 400 px. It matches the draft bar ("7 changes across 2 combinations · 73 in the shared library").
- **QA-186, after a real Release 8** (73 library changes out, rows held): "10 draft changes across 2 combinations." with no library clause, also after a reload. Held rows count: mocked 2 + 3 held gives "5 draft changes across 2 combinations." Singular: "1 draft change across 1 combination"; "and 1 library change; 1 more library change still waits". `expectedChanges` still sends the server total, so the release guard is unchanged.
- **QA-177, no prefill:** a rule worth 16 with the quote "aged 160 or within 1,016 days" starts empty with "Copy the words from the page that state 16." The checkpoint's 14 Sample numbers (quotes such as "IMM 5476…", "(09-2023)") all start empty.
- **QA-177, prefill:** a rule worth 21 with "under 21 years" fills the quote in.
- **QA-177, the changed number:** "Write a new source" on the changed number (IMM 5476, 18 → 19, Sample entry with no quote) starts empty.
- **QA-177, close confirm:** closing untouched asks nothing. Typing then clearing asks nothing. Typing asks "Discard the source you typed?" (Keep editing / Discard). Cancel then Close asks nothing. Escape after a save asks nothing.
- **QA-177, Save:** Save with an empty quote shows a field error on "The words that state the number" (not a toast). Save with "Applicants under 16 years must file it." stores it (version 1, state `cited`).
- **QA-177, user-B:** sees "No source yet. The configuration author adds it." with no text fields.
- **QA-177, client and server agree:** `itemQuoteFor` matches the server's Save test (same `statesValue`) on dates (ISO and "December 31, 2025"), "$1,085.00", "$100.50", "eighteen", "twenty-five" (not 5), "180 days" (not 18), a null or empty quote, and an empty value.
- **QA-179, wording:** Programs reads "Needs you 5 combinations". Screen-reader name: "Needs you 5 combinations" (a space is put in), no stray description. The chip's `aria-pressed` toggles with `?n=1`.
- **QA-179, To review:** "Needs you · 11 items", "Waiting for others · 0 items", "Running · 0 items", "All · 11 items" (user-A); 9 / 2 / 0 / 11 for user-B and user-C. The screen-reader names match. Shows "…" while loading. A search with no match reads "0 items" on every view.
- **QA-179, per person:** the catalogue API agrees with the chip: 5 combinations need each of user-A, user-B and user-C (all on Individual; Corporate 0).
- **QA-179, layout:** buttons stay 32 px high (no wrap) at 1440, 1024, 512 and 400 px, and the page never scrolls sideways (scrollWidth = viewport).
- **Build:** `tsc -p web/tsconfig.json --noEmit` is clean; the engine leaf import in `source-quote.ts` builds into the web bundle. No page errors in any walk.

## Questions (left out, for the Lead)
- P1–P3 have no QA row yet. P2 (dates and form codes count as "stating" a number) affects the server's Save test as well as the prefill.
