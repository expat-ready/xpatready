Title: records: shape S3 batch 3

**Records only (BACKLOG.md, focus-list.md, this body).** Shaping session S3, compressed plan v2 (P-991, P-992), batch 3 of 5: moscow.csv Should rows 11-17 of my scope (CR-498 to CR-519). CR-502 is split into two rows (send back + Still needed; Review & sign) so each is one small PR. CR-520 (AG11-ESC) moves to batch 4 to keep this batch at 8 rows. Batch 1 is #6268 (section intro); batches 2 and 3 append under it, so a later-merging batch may need `origin/main` merged in at the end of BACKLOG.md and focus-list.md (P-270). Live AI off; US$0. No gate file, app code, RULES.md or DECISIONS.md touched.

## What
| Row | Register | Area | Size | Focus (R1 item) | Waits on |
|---|---|---|---|---|---|
| AG7-CLIENTADD | CR-498 | runtime | L | R1.72 | nothing |
| AG7-QUESTBACK | CR-502 | runtime | M | R1.101 | nothing |
| AG7-QUESTBACK-SIGN | CR-502 | runtime | M | R1.101 | AG7-QUESTBACK; **Q1** |
| AG9-REQUEST | CR-505 | runtime | M | R1.63 | nothing |
| AG9-REUSE | CR-506 | runtime | M | R1.63 | nothing (RQ-01 for its several-applications case) |
| AG10-EVENTS | CR-512 | runtime | M | R1.48, R1.76 | nothing |
| AG10-OPTOUT | CR-516 | runtime | M | R1.49 | nothing |
| AG11-MINDER | CR-519 | runtime | M | R1.74 | nothing |

Each row: duplicate check with its grep, touch list, waits-on, R1 item (one focus-list line), size, a testable Done when ending "Stop after 3 tries" (LR-121), area, decision IDs quoted (P-954, P-956, P-960 (1) and (2), P-967, P-971, P-170).

## Done when; stop after 3 tries
* `bash tools/check-docs.sh` exits 0 ("docs OK") on this branch.
* `tools/focus-check.py` passes "/next runtime AG11-MINDER (R1.74)": exit 0.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, `qa/CAPABILITIES.md` (C6.16, C6.18), the completion register, the 8 Dec triage, open PRs ("shape": #6268 and my batch 2) and `main`'s code at origin/main 10 Dec. Partial overlaps resolved in the rows: client creation in `createCase`/on a win and RQ-05 (AG7-CLIENTADD calls, never rebuilds); C6.18 and B144 (AG7-QUESTBACK-SIGN is the client's own review); the per-line request (AG9-REQUEST adds due date, bulk, email, event); the consent gate and suppression (AG10-OPTOUT adds the staff parts); the stage and government-step reminders (AG11-MINDER adds the port, Owner fallback, release lead days). AG9-REUSE takes AG-17-84's document-reuse sentence from AG17-LINK (batch 1), as batch 1 says.

## Founder steps
None in batch 3.

## Questions for the tech lead
1. **Signing IRCC forms inside Review & sign (AG-7-121).** The card has each adult "sign the forms that need their signature in the same sitting". Whether an IRCC form may be e-signed in our app is a legal point: **Unconfirmed: no counsel**, and P-955's form edit leaves validation to Adobe. Recommendation: AG7-QUESTBACK-SIGN records the review and confirmation only; forms are signed as today; the signing part returns as its own row if counsel ever confirms it.
2. **AG10-EVENTS without the Sorter.** `message.received` carries the Sorter's classification in AG-10-47 rule 3; the Sorter is AI and P-960 (2) puts the AG-11 engine and AI Doers in Release 2. Recommendation: emit the event now without that field; the AI layer adds it.

## Notes
* Sizes re-set at shaping: AG7-CLIENTADD M → L (five cards), AG9-REQUEST S → M, AG10-OPTOUT S → M (reasons in the rows).
