Title: records: shape S1 batch 4 — R1.54-later, R1.91-later into BACKLOG Ready; scope S1 closed

Records only: `product/BACKLOG.md` (2 rows appended to S1's Ready table from #6260, #6272 and #6292) and this body. No app code, no gate file, no tools, no RULES.md or DECISIONS.md edit. US$0. Shaping session S1 of the compressed plan v2 (P-991, P-992). The current Lead reads and labels this batch.

## What
The last two rows in scope S1 with build work left: CR-187 R1.54-later and CR-188 R1.91-later. Each row has a duplicate check, a touch list, what it waits on, the focus line it sits under, a size, a testable Done when ending "Stop after 3 tries", its area, and P-916's own words for its clause.
* **R1.54-later:** the "Signed copy" button is built (FO-6ds r154 part 1). The row turns j_54's held W6 card step into a walked step, so the button is proven.
* **R1.91-later:** part 1 is our own invoices list, card on file and cancel in the app. Card updates still go through Stripe's hosted page (no card form of ours, no new package).

Duplicate check: searched BACKLOG*.md (FO-5s line 360, R1.91-4), `qa/BUGS.md`, `qa/CAPABILITIES.md` (R1.54 Works 7 Dec, R1.91 Works 7 Dec), `git log origin/main --grep <id>`, the open PR list, and the app code on origin/main. No other row or PR builds either.

## Scope S1, closed: every row accounted for
| Outcome | Rows |
|---|---|
| Shaped Ready (#6260) | PL-1, PL-2, PL-4, PL-5, PL-8, PL-9, PL-10, PL-11 |
| Shaped Ready (#6272) | PL-13, PL-12, PL-17, PL-16c, FOCUS-FRAME, CS-W3-r1-links, L-60-c, L-60-s |
| Shaped Ready (#6292) | L-60-t, L-60-n, CSW4-hash, PF11C-DEL, R1.22-later, R1.57-later, R1.120-later, R1.112-later |
| Shaped Ready (this PR) | R1.54-later, R1.91-later |
| Already done on main (register out of date) | P-922, CS-W4-party, PF-11x-p2, R1.57-j57a, R1.57-j57b, R1-RESORT (`design/r1-resort-2026-12-09/` on main) |
| Already shaped elsewhere (P-526 found) | R1.98-later = CS-98r to CS-98s2 (BACKLOG line 1098 on; on the focus list); R1.62-later = PF-4pm (line 987; option M decided by P-896 (1)); the IMAP/SMTP half of R1.52-later = PF-19mx (line 980) |
| Founder steps | CR-001 R1.1; the Zoom app submission (R1.112-later); the PF-11x-p2 follow-up permission change (definers on `plat_data_request`, `plat_support_session`) |
| Questions for the tech lead | below |

## Question for the tech lead
1. **R1.52-later (CR-195): WhatsApp is not Must.** P-992 (3): "WhatsApp stays Later per P-960; the completion register's 'essential' tag on that row is a record error to correct". **Recommendation:** the register owner moves CR-195 to Later. Its IMAP/SMTP half is already shaped as PF-19mx.
2. **R1.43-later (CR-190): the Microsoft calendar adapter against P-621.** P-621: "Microsoft is not needed at this stage: Google (Gmail and Google Calendar) only for Release 1's first build", and the Microsoft outside accounts are not started. FO-3s3 (BACKLOG line 868) already holds the full row. **Recommendation:** keep it out of Must until the founder reopens Microsoft. A founder question only if the Lead wants it in Release 1.
3. **R1.107-later (CR-196): "Send by email" waits on a composer that does not exist.** The share dialog says it waits on "PF-19s's composer", but PF-19s (done 24 Nov) is the templates editor. No staff email composer is on main. **Recommendation:** one small row. "Send by email" on the share dialog sends the stored client copy as an attachment through the one send path, with a fixed message and the firm's signature. A general composer is left out. If the Lead agrees, I shape it at once.
4. **R1.91-later refunds:** left out of part 1, because SA-4-49 promises no refund on a downgrade or cancel. Should a Platform Owner be able to refund from our console (a reason, one audit line)? **Recommendation:** not in Release 1 unless the founder asks; Stripe's dashboard covers a rare case.
5. Still open from #6272: L-60-u (step-up on the trust answer; recommendation yes), and the `R1_ROW` pattern in `tools/trace-requirements.py:45`, which refuses most S1 ids, these two included.

## Checks (each exit 0 on this head)
* `bash product/tools/check-docs.sh` → "docs OK".
* `python3 -I product/tools/trace-requirements.py --check <origin/main's BACKLOG with its history/>` → PASS.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
