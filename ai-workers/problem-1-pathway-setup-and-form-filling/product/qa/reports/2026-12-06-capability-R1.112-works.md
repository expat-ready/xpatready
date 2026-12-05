# qa capability R1.112 — Works on main's head (6 Dec 2026)

Lead 31's ask (6 Dec): re-score R1.112 Works on its narrowed clause, naming P-916 and the R1.112-later row, with the walks run id of j_112 on main. Follows `qa/reports/2026-12-05-capability-R1.107-R1.112.md` (#5252). Cloud qa lane, live AI off, US$0.

## Verdict
**R1.112 Works.** All parts of its narrowed Done when merged (FO-3v part 1 #3418, part 1b #5057); 3 of 3 clauses confirmed by screens.

* **Narrowed clause (P-916, founder 5 Dec, "Approve all"):** "a Video booking carries the host's own meeting link in the confirmation and .ics, a change keeps it, in-person none". Clause 1's text in `CAPABILITIES.md` and `clauses.tsv` is reworded from "provider link" to "own meeting link" to match P-916; re-confirmed on this run.
* **Not in this row's Works:** Zoom per-meeting links (FO-3v Connect Zoom, after Zoom approves our app) and Meet/Teams links with the calendar connection, held as BACKLOG row **R1.112-later** (P-916: Zoom's app approval and the calendar connection are outside clocks). They are follow-ups, not missing parts.

## Evidence
* **GitHub's runners, main's head 954cd93aa** (the merge of #5252, which put j_112 on main): walks run [47570737621](https://github.com/expat-ready/xpatready/actions/runs/47570737621), job 145832811677 `walk j_112` success, **27/27 passed**; artifact `walk-j_112-954cd93aa041082a6a46e85f172ea807ffdfe05d`. The same run's job 145832811664 walked j_107 23/23 (R1.107 stays Partial: FO-15s, AS-2cs missing).
* The earlier walk on #5252's branch: walks run 47565203458 job 145815348429 j_112 success (717edfdaf).
* Locally on 041d959a0 (previous report): 27/27 at 1440, 1024, 400 px and again at 1440 on a second fresh copy.
* What the walk covers, by screens: My account › Video (an `http://` link refused on the field in words, nothing stored; the https link saved); Video booking on the public page shows "Your join link", the email and both .ics carry `LOCATION:` the link, one `fo_booking_video` row and an audit line without the URL (c1); moved from the email's manage link, same link, same UID, SEQUENCE up, row not voided (c2); In-person: no link anywhere, no row (c3); then R1.42's first step, the manage page offering Reschedule and Cancel.
* Data the verdict counts on: j_112 makes its own Sample firm, host, hours and types on a fresh database (P-322: not a setup row on the six, not a checkpoint row).

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor.

## The comment-run (Lead 31's correction)
Lead 31 asked qa to comment `/run walks j_112` on #5057 so walks runs on main's head. The lane hook refused it (P-911: "the body holds gate line(s) the Lead posts, not a lane"); per P-892 nothing goes around it. The line is in `qa/reviews/claude-wizardly-dijkstra-6z4i8q.pr-comments.md` for the Lead. Main's head is still 954cd93aa, which walks run 47570737621 already walked (push-on-main run, j_112 27/27), so the Works verdict rests on that run id. If the Lead's comment-run gives another id, it can replace it in the row; a red one sends the row to REGRESSION-HELD.

## Questions for the Lead
1. Is walks run 47570737621 (push on main 954cd93aa, j_112 27/27) acceptable as R1.112's Works run, or should the row wait for your `/run walks j_112` comment-run id?
