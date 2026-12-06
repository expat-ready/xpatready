# Journey test: R1.106 fix (FO-15s Assessment panel), reviewer, 6 Dec 2026

Commit `b36ee2e320222e5d15cd993fa137f0a76bcf1afd`, run on an isolated copy (rev106 on port 4491, PLATFORM_IDENTITY=local, live AI off, US$0).
The setup ran through the routes (qa's `tests/qa/r1106_screens_walk.ts`), so the AS-1c Express Entry (FSW) release is real and cited.
Screenshots are git-ignored and stay in the reviewer's scratchpad: `/tmp/claude-0/s/496127694391/scratchpad/rev/`.

## Journeys (persona: the Owner, as representative)
1. **Main path, lead.** Assess, choose the Federal Skilled Worker Program, Run with nothing answered. Result: CRS and FSW tables with factors in words,
   "—" for each point, "—" as each total, 30 missing answers in words, and rules showing their quotes. Held (walk S1-S3, 34/34).
2. **Prospect.** The lead is engaged and the prospect page shows the same card. Held.
3. **Partly answered (alternate).** Run again with age 30 and a reason. Result: FSW "12 so far", CRS "—" (it waits for marital status). Held, response in 163 ms.
4. **Error: a second run with no reason.** The API answered 400, "Say why this program is run again (the earlier run is kept)", shown at the reason field. Held.
5. **Keyboard.** Focus the "Sources of the points (25)" summary and press Enter: it opens, with a 2 px focus outline. Held.
6. **Recovery: a run stored before this change** (I inserted an old-shape row). Reload: it renders with keys, "—" / "12 so far", and no page error. Held.
   Its fallback is wrong for a fully answered single applicant (review #3).
7. **Screen sizes.** 400, 1024 and 1440 px, plus 512 px at 2x scaling as a stand-in for 200 % zoom: no sideways scroll, and axe finds no serious or critical issues on the panel.

## Data underneath
Each new run in `fo_assessment` stores `complete` and `words` per grid and `words` per line. A run stored before this change has neither. A re-run keeps the earlier
row (the table is write-once, and an UPDATE is refused).

## Findings
See `review.md` #1 (score lines show no quote; the S2 check matches its own summary text), #3 (the fallback for old runs), and #4 (25 repeated addresses).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-3 |
| Next step obvious | 1 | Each missing answer is an "Answer: …" link |
| Plain words | ½ | Words everywhere, but each ends "(Sample wording)"; spouse facts read "The person's …" |
| Feedback and state | 1 | "—" and "N so far" (QA-902) |
| Correct data | 1 | Database rows match the screen |
| Error recovery | ½ | The reason error is clear; old runs mislabelled as partial (#3) |
| Accessibility and screen sizes | 1 | axe clean; the fold-out works by keyboard |
| Speed | 1 | Run in 163 ms |
| Visual quality | ½ | The open fold-out is a long wall of addresses (#4) |
| Trust and sources | ½ | Rules show page, quote and date; score lines show page and date but no quote (#1) |
| **Total** | **8/10** | Pass (8 or more, no 0) |

To raise it: put the quote on score lines (trust); fix the old-run fallback (recovery); group repeated sources (visual).

## Not tested
A real screen reader, true 200 % browser zoom, an intended user's unaided walk (D17 and D20 stay with the founder), two tabs running at once.

## Round 2 (commit `1b48308d3c`, rev106b on port 4493, 6 Dec 2026)
qa's walk is 34/34. My own probe on the prospect page, with the fold-outs opened at 1440 and 400 px: 36 score sources, each with section, date read and a quote, under 2 page headings. No sideways scroll. Shots: `/tmp/claude-0/s/496127694391/scratchpad/rev2/r2-sources-{400,1440}.png`.
Changed scores: trust and sources 1 (quote shown), error recovery 1 (old-run fallback fixed, W4), visual quality 1 (one address per page). Plain words stays ½.
**Score: 9/10, pass.** review.md #6 (a bad grid address can stop assessments) was not on any journey: it needs a malformed citation, which no shipped grid has.
