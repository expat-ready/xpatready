# qa capability R1.112: video meeting links on bookings (5 Dec 2026)

Run: `/qa capability R1.112` at Lead 23's request (5 Dec), cloud qa lane, Opus 5.5. main **7b671f0ae**, isolated copies on :4471/:4472 only (never :4400), live AI off, no model call, US$0.
Scored against the **Done when as narrowed by P-916** (founder, 5 Dec ~07:1x IST, "Approve all"; text in `history/lead23-2026-12-05-b5-minimal-done-when.md` on branch lead-backup/2026-12-05-lead23): "A Video booking carries the host's own meeting link in the confirmation and the .ics; a change keeps it; in-person types get none". Zoom, Meet and Teams moved to R1.112-later. Clause 1 is recorded as narrowed (P-916): "provider link" became "own meeting link".

## Verdict
**Partial, parts missing: FO-3v part 1b (My account → Video), 3/3 clauses confirmed** (Lead 23's ruling on #5038, below). The narrowed behaviour works end to end. Works waits on:
1. **QA-850 (Gap, Major), which blocks Works:** a host cannot set My meeting link on screen, because FO-3v part 1b (DW7) is not built. W0 sets it through the API.
2. P-339: a GitHub runners run id for j_112 on main, which the Lead dispatches once this PR merges.

## The walk: `tests/journeys/j_112.ts` (new; P-317 walk ends at the next capability's first step)
| Run | Width | Copy | Result |
|---|---|---|---|
| run1 | 1440 | fresh `j112run1` :4471 | 25/25 (`2026-12-05-capability-R1.112/j112-run1.txt`) |
| run2 | 1440 | fresh `j112run2` :4472 | 25/25 (`j112-run2.txt`) |
| w400 | 400 | fresh `j112w400` :4471 | 25/25 (`j112-w400.txt`) |
| w1024 | 1024 | fresh `j112w1024` :4472 | 25/25 (`j112-w1024.txt`) |

Screenshots (git-ignored, local only): `2026-12-05-capability-R1.112/shots-<width>/W1..W4`.

| Step | Clause | What a person sees, and what is underneath | Result |
|---|---|---|---|
| W0 | set-up | The host signs in by the local stand-in. A `PUT /api/front-office/me/video` with an http link → 422 "Enter a full link starting with https://" on `myMeetingLink`, nothing saved. An https link → 200, source MY_LINK. **By API: no screen (QA-850).** | pass |
| W1 | 1 | The booker books the Video type on the firm's public page. The confirmation shows "Your join link: https://meet.example/j112-…". The page's **Add to calendar** file and the email's invite.ics both carry `LOCATION:` that link. The email body names it (no other link but the manage link). The type's own `meetingLink` (type.example) is nowhere. The host's invite also carries it. Underneath: one fo_booking_video row with the link, not voided, and one audit line "Video link set (source: my link)." without the URL. Axe clean. | pass |
| W2 | 2 | The booker opens the manage link from the email, clicks Reschedule, picks 14:00 and clicks Move to this time; the page shows the new time. The "has moved" email names the same link. Its .ics has the same UID, SEQUENCE 0 → 1, the new DTSTART, and LOCATION still the link. The booking's own calendar file says the same. Underneath: the same fo_booking_video row, same link, not voided. Axe clean. | pass |
| W3 | 3 | A second booker books the In-person type on the same page. The page says "At the firm's office." with no join line. The email says "In person. At the firm's office." with no meeting link. Neither .ics (email or page) has a LOCATION with a link. No fo_booking_video row. Axe clean. | pass |
| W4 | next step (row 42) | The moved booking's link opens the booker's own page at the new time, offering Reschedule and Cancel. | pass |
| — | — | No page error in any browser. | pass |

Not walked here: a host change (FO-3v replaces the link from the new host's source; covered by `check_fo3v_video.ts`, not in the narrowed text). Cancel voids the link (not a clause).

## Against requirements and decisions
AG-4-29 rules 2, 6, 7, 9 and AG-4-58 (part 1) behave as built. The narrowed Done when (P-916) applies (P-70). Zoom (AG-4-58 Connect Zoom) and Meet/Teams (with calendar sync, R1.43) are R1.112-later and were not tested.

## Bugs
0 Blocker · 0 Critical · 1 Major (**QA-850**, new, Gap: no My account → Video screen; owning lane screens) · 0 Minor.

## Underneath
No suite rerun beyond the journey: this round is the two rows Lead 23 named. The FO-3v pack (`check_fo3v_video.ts`) runs in ci on main. Graph and coverage were not rerun (capability mode, two rows).

## Not tested
A headed walk (cloud copy, no display: the same journey runs headless at three widths). 200% zoom and keyboard-only (not in this journey). The shared demo :4400 read-only walk (not reachable from the cloud copy).

## Questions for the Lead
1. **Gate A on GitHub:** please run `gh workflow run walks.yml --ref claude/dreamy-turing-f3e8px -f journeys="j_112"` (or on main once this PR merges) and give me the run id, so the row can move to Works (P-339).
2. **QA-850:** does R1.112 need a screen to set the link before Works? The narrowed text is met without one, but no real host can set a link today. Recommendation: score Works on the narrowed text, and put FO-3v part 1b (DW7) in R1.112-later or as a must-have before 7 Dec.

## Suggestions
* FO-3v part 1b, My account → Video with My meeting link (*Needed for the proof* if real hosts use video on launch day; *Capability*).

## Lead's answers (#5038, 5 Dec)
1. QA-850 **blocks Works**: a real firm on launch day needs a host to set My meeting link on screen. R1.112 stays **Partial, parts missing: FO-3v part 1b (My account → Video)**. The Lead starts a screens lane.
2. j_112 on GitHub: it can run on main only after #5038 merges. The Lead then dispatches walks j_112 on main, and qa records the run id at the re-score once part 1b merges.

**Hand-over:** R1.112 is recorded as Partial, parts missing FO-3v part 1b. Next: when part 1b merges, change j_112 W0 to set the link on My account → Video, walk twice, and add the walks run id.

## Superseded, 6 Dec (main fb52067a4)
FO-3v part 1b merged (#5057) before this PR landed, and R1.112 is **Works** on main: walks run 47570737621, j_112 27/27 (`qa/reports/2026-12-06-capability-R1.112-works.md`). QA-850 was never filed on main; part 1b fixed it. j_112, the R1.112 row and its clauses are main's. This report stays as the 5 Dec evidence (25/25 ×4 before part 1b).
