Title: screens: R1.52 PF-19ms concept — Connect your email, the Unmatched inbox and the email thread on a record (design only, DRAFT for the Lead)

**PF-19ms concept (R1.52 connected mailbox, map row 52), screens lane, Track T (P-931): design only.** No app code, no PR into the queue: this file is the draft body for whenever the Lead wants a PR. From brief (a) of `product/design/ready-ahead-briefs-2026-12-06.md`, PR #5432 (PF-19mi part 1, Lead 41's read on f425bf95cd) and merged #5300 (PF-19mc). Live AI off, US$0.

## Explainer
What changed: four records files. `screens/R1.52/concept.md` designs the three screens the row names: My account → Connections (firm mailboxes, Owner and Admin) and My account → Email (own mailbox), each with one "Connect your email" button; the Unmatched inbox with Link in one action and "Add this address to [record]'s record?"; and the email thread panel on a record with Reply. `screens/R1.52/design/board.html` draws them on Sample data. `screens/R1.52/challenge.md` is a fresh challenger's attack on it. `product/design/briefs/PF-19ms.md` is the ready build brief.
Why: R1.52's launch-day line (P-916) needs a person to connect a mailbox, file what did not match and reply from the staff address; the row says concept first.
What could break: nothing: no code, no route, no schema.

## Duplicate check
Duplicate check: searched BACKLOG*.md, open PRs (gh api, 6 Dec 21:57 IST), origin/main b8eb29a4120bc0b51158e4cbf965be10000cc3ac's `web/src/modules/`, `screens/`; none. No `screens/R1.52/`, no `web/src/modules/platform/mailbox/`; the only open mailbox PR, #5432, touches no file here.

## Done when
* concept and challenge files pushed on this branch: `git ls-remote` shows the head.
* the ready brief passes `bash product/tools/brief-check.sh --brief` (exit 0) and `python3 -I product/tools/focus-check.py` (exit 1 on main's list: refused, quoted below; exit 0 with the Lead's R1.52 line added).
* at most three founder questions, recommendation first (concept §7).
Stop after 3 tries on the same step and ask the tech lead.

## Fresh challenge
Verdict "Build after these changes" (`screens/R1.52/challenge.md`): Blocker B1 (the walk cannot run on the fake provider in a running copy: the app binds Gmail only) and Majors M1-M7, each taken into the concept (marked "challenge B1/Mn") and the ready brief's touch list. The Lead response section is left for the Lead.

## Checks
* `brief-check.sh --brief < design/briefs/PF-19ms.md`: exit 0.
* `focus-check.py < design/briefs/PF-19ms.md`: exit 1, "OFF THE FOCUS LIST: this brief is for PF-19ms, not on the focus list (P-733 (1) …). Brief a listed item, or the Lead adds the item and its rows to …/product/focus-list.md first." One try; not reworded (that would defeat the lock). With `| R1.52 | PF-19mi, PF-19ms | Lead 41 | … |` added to a copy (`FOCUS_LIST=`): exit 0.
Docs read: none (no new library API)

## Lead 42's answer (#5482, 6 Dec 23:3x IST)
All four yes; the two-PR split and the one-person-firm deviation approved. `challenge.md` → Lead response filled (B1 and M1-M7, each naming the concept section that takes it), so the concept counts as approved. focus-check on #5485's list (the Lead's R1.52 line): exit 0. PR 1 starts when #5432 and #5485 merge.

## Questions (answered above)
1. **Question for the tech lead: focus list.** Add `| R1.52 | PF-19mi, PF-19ms | Lead 41 | PF-19mi parts 1-2, then PF-19ms (concept approved) |` to `product/focus-list.md` (the Lead's file; not edited here).
2. Concept §7, for the Lead (recommendation first): (1) Gmail button only; (2) grey Reply on a thread from a colleague's own mailbox; (3) thread read + reply only for R1.52 (forward and attachments a follow-up row).
3. Brief (a)'s open items answered in the concept: #5300 q3 → landing by kind (BR-5); Lead 34's (b) sentence → on PF-19ms's disconnect confirmation until PF-19gg (BR-4); the case side's matcher stays out (not needed for "replies filed").
