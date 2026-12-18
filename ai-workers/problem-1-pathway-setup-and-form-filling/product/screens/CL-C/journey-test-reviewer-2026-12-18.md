# Journey test, reviewer, 18 Dec 2026: CL-C /help grouping (PR #7808, head 18525cbe546e)

Isolated copy http://localhost:4491 (never :4400). Headless Chromium with the studio's launch options; no API shortcuts.

## Journeys
1. Main: a firm person (case officer) wants help on recording a submission. Opens /help, scans the group names, finds "Cases", clicks "Recording a submission". Expected: lands on that entry, heading focused. Held: hash `#submission`, focus on `submission-h`, at 1440, 1024, 400 px and 720 px at 200 % zoom.
2. Alternate: a "?" panel's "All help topics" / typed address `/help#retainer-check`. Held: `h3#retainer-check-h` focused at 1440 and 390 (check lines).
3. Keyboard only: Tab from page load runs the topic links in list order (Choosing a plan → … → The case overview). Held.
4. Phone: 390/400 px, groups stack in one column, no sideways scroll, axe 0. Held.
5. Empty or unknown: a topic with no group goes to "More topics", a group over 7 splits and is numbered (mutation line). Held.
6. Wrong role: /help is public; nothing to enforce. N/A.
7. Recovery: reload on `/help#<id>` focuses again (same path as journey 2). Held.

## Data underneath
Static page from `help-entries.ts`: every entry once, order equals HELP (check line). No record written.

## Break it
Bogus hash, 200 % zoom, narrow widths: no error, no console message. Long or non-English text: entries are fixed source text, not input. Nothing broke.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journey 1 |
| Next step obvious | 1 | named lists, links to entries |
| Plain words | ½ | "Content" group holds an entry whose place reads "Set-up" (help-entries.ts:131, pre-existing) |
| Feedback and state | 1 | focus lands on the entry heading |
| Correct data | 1 | order = HELP, 14 of 14 |
| Error recovery | 1 | unknown id never dropped |
| Accessibility and screen sizes | 1 | axe 0 at 1440 and 390, H1/H2/H3, no sideways scroll |
| Speed | 1 | ready ~0.5 s |
| Visual quality | 1 | screenshots review-1440.png, review-400.png |
| Trust and sources | ½ | Sample banner shown; skip link not on screen until wiring (QA-1427 still open) |

**9/10, no 0: pass.** To raise: one area word in help entries; wire the skip link.

Could not test: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder).
