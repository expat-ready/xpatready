# qa capability R1.107 R1.112 — 5 Dec 2026

Run: cloud qa lane, Lead 31's ask via the Founder desk ("re-score both on main's head after #5102 and #5057 merged; walk each by screens"). Main **041d959a0** (holds #5102 AS-2c, merge 457699432, and #5057 FO-3v part 1b, merge 8fc83e1b7). Isolated copies :4477-:4479 only (own databases, ttl, stopped by trap), live AI off, US$0. The shared demo (:4400) does not run in a cloud copy: its read-only walk (QA-13) was not done.

## Verdict
| Row | Status | Clauses | Missing |
|---|---|---|---|
| R1.107 Pathway assessment AS-2 | **Partial** (unchanged), no verdict (P-606) | c1 confirmed, c2 not (1 of 2) | **FO-15s** (the Assessment panel on a lead or prospect), **AS-2cs** (the Share with client dialog) |
| R1.112 Video meeting links (P-916 narrowed) | **Partial → Works on a GitHub walks run** (all parts merged) | c1, c2, c3 confirmed (3 of 3) | nothing built is missing; Works needs j_112 green on GitHub's runners on main's head (P-339) |

Duplicate check: two older qa PRs are open on these rows, **#4987** (R1.107, before AS-2c) and **#5038** (R1.112, before FO-3v part 1b; it adds j_112). Both were scored before the merges the Lead named; this round supersedes their R1.107 and R1.112 scoring. This branch carries j_112 (from #5038, W0 rewritten by screens), so #5038's R1.112 part can be closed when this merges (R1.54 there is separate).

## R1.107 — walked
* `tests/journeys/j_107.ts` on a fresh copy, **23/23 twice** (`j107_run1.txt`, `j107_run2.txt`). W1-W4: the five provincial streams (Ontario, BC, Saskatchewan, Alberta, Manitoba) are assessment only; the eligible profile is Likely eligible with every rule's page, quote and date; the "not" profile names its failed rule; Open a case is refused "Assessment only: no forms". **W5 now passes** (it failed on every run before #5102): a reviewed assessment on a prospect gives a client copy naming the verdict, each rule with its official page and date (or Sample), and the disclaimer; tables `fo_assessment`, `fo_assessment_fact`, `fo_assessment_share`; nothing is sent.
* **By screens: no.** `web/src/modules/front-office/` has no assessment module (no `assessment/` folder; the only "assessment" text is a placeholder in the consult record). A person cannot pick programs, run an assessment, review it or press Share with client; W5 reaches the copy only by API. So clause 2 ("a client copy can be sent") stays **not**; clause 1 stays confirmed on the API (each stream's eligible or not with its cited rule).
* Parts: AS-2d1, AS-2d2, FO-15a (#4874), FO-15b, AS-2c (#5102) merged; **FO-15s, AS-2cs not merged** (no PR found, 5 Dec search). AS-2cs waits on FO-15s and PF-19s (its "Send by email").

## R1.112 — walked by screens
`tests/journeys/j_112.ts` (written by qa for #5038; W0 now by screens since #5057): **27/27 at 1440, 1024 and 400 px, and 27/27 again at 1440 on a second fresh copy** (`j112_1440.txt`, `j112_1024.txt`, `j112_400.txt`, `j112_1440_run2.txt`; screenshots `j112-shots-<width>/`).
* **W0** My account › Video: the host signs in on the page; it says "You have no video link yet…"; `http://meet.example/plain` + Save shows "Enter a full link starting with https://" under the field, nothing stored (API null); the https link saves with "Your meeting link was saved.", "Use for my video bookings" reads "My meeting link"; axe clean both states. (`W0-video-refused.png`.)
* **W1 (c1)** the booker books the Video type on the public page: "Your join link: <link>" on the confirmation; the page's Add to calendar file and the email's invite.ics carry `LOCATION:<link>`; the email names it; the host's copy too; underneath one `fo_booking_video` row and one audit line "Video link set (source: my link).", never the URL.
* **W2 (c2)** moved from the email's manage link on screen: the "has moved" email and its .ics keep the link, same UID, SEQUENCE up; the row is the same, not voided.
* **W3 (c3)** In-person type: "At the firm's office.", no link in page, email or either .ics, no `fo_booking_video` row.
* **W4 (next capability's first step, R1.42)**: the moved booking's manage page opens with Reschedule and Cancel.
* No page error in any browser. Clause 1's text in `clauses.tsv` still says "provider link"; P-916 narrowed it to the host's own link, which is what was tested (see Question 1).

## Underneath
Suites not rerun here (records-only round; the merges' own CI was green on merge). Coverage (c8) and graph not run this round: a two-row re-score. No new bug. QA-850 (no screen to set My meeting link, raised on #5038, never on main's BUGS.md) is met by #5057: seen on screen in W0.

## Bugs
0 Blocker · 0 Critical · 0 Major · 0 Minor. None new.

## Could not test
* The shared demo :4400 read-only walk (not in a cloud copy).
* The GitHub walks run (P-339, P-700): a cloud lane asks the Lead. j_112 is not on main until this branch merges.
* Headed walk: the cloud copy has no display; the screens were walked headless with screenshots read by eye.

## Questions for the Lead
1. R1.112: please run Actions › walks with `journeys="j_112"` on this branch (or on main once it merges); green gives the run id that moves R1.112 to Works (P-339). Should `clauses.tsv` clause 1 be reworded to P-916's "the host's own meeting link in the confirmation and .ics" (a reword resets it to `not` until the next walk)?
2. R1.107: FO-15s and AS-2cs have no PR; are they in the 7 Dec scope or after? Without them the row stays Partial (clause 2 by screens).

## Suggestions
* Close #4987 and the R1.112 half of #5038 once this merges (*Needed for the proof*, *Scaffolding*).
* j_107 W5 should, once AS-2cs lands, walk the Share with client dialog instead of the API (*Needed for the proof*, *Capability*).
