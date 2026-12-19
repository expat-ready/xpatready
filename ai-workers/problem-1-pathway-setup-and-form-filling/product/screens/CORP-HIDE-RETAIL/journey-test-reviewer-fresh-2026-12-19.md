# CORP-HIDE-RETAIL: journey test, fresh reviewer, 19 Dec

Head `f3fd8cd99eef759779d3fb956fa19e1063849507`. Isolated copy `fresh_corphide` on port 4465 (PLATFORM_IDENTITY=local),
seeded by the done-when test (39/39 passed first), then walked by a headless Playwright script (in the reviewer's
scratch folder, not committed); the copy was stopped and removed afterwards. Live AI off, US$0.

## Journeys
1. **Main path. Owner turns it off, keyboard only (1440 px).** Settings › Advanced loads in about 1 s. Tab reaches the
   "We also work for employers" switch (labelled by its heading); Space: Off in 86 ms; toast "We also work for
   employers: turned off". The Corporate › Employers menu entry is gone on the same page; after a reload it still says
   Off; Cases shows no case-type filter and no Employers entry.
2. **Screen sizes.** Advanced at 1024 and 390 px: no sideways scroll; at 390 the switch sits under its words.
3. **Error: refused.** Back on, then a corporate prospect made from a lead (201). Trying Off: the row stays On and says,
   in red with role=alert, "Your firm has 1 corporate prospect on file (Pipeline › Corporate). Corporate items stay
   shown while any is on file, so nothing that exists is hidden." The API agrees (on, offered).
4. **Wrong role.** A Case Officer sees the row with "Only an Owner or Admin can change this"; a click changes nothing
   (still On).
5. Covered by the done-when test, not walked again: all five places on and off at 1440 and 390 px, Sales / Intake,
   old addresses, failed read, another firm, records made after off.

## Data underneath
One audit line per change and none on a repeat (H2); the refusal writes nothing (H3); the other firm's audit count is
the same before and after (H5).

## Break-it notes
The only console line was the browser's own "Failed to load resource: 409" for the expected refusal (no page error).
Loading-state race in Reports (review-fresh.md Nit 1); header words untrue for the portal switch (Nit 2 there, its
finding 3).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journey 1, off in one key press |
| Next step obvious | 1 | the refusal says what is on file and where |
| Plain words | ½ | header says "each is on" above an Off switch (review-fresh.md finding 3) |
| Feedback and state | 1 | toast, state label, alert on refusal |
| Correct data | 1 | API and audit lines match (done-when H2, H3, H5) |
| Error recovery | 1 | the refusal leaves it On, nothing written; failed read said (H9) |
| Accessibility and screen sizes | 1 | keyboard path, role=switch with label, 1024 and 390 without sideways scroll |
| Speed | 1 | page about 1 s, change 86 ms |
| Visual quality | 1 | the row matches the firm switches above it |
| Trust and sources | 1 | Sample banner shown; no AI or immigration value involved |

**9/10, pass (8 or more, no 0).** Not tested: axe (not installed in this copy), a real screen reader, 200 % zoom, an
intended user's unaided walk (D17 and D20 stay with the founder).
