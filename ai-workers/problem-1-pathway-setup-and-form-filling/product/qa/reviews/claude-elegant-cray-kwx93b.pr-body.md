Title: records: shape S1 batch 3 — L-60-t, L-60-n, CSW4-hash, PF11C-DEL, R1.22-later, R1.57-later, R1.120-later, R1.112-later into BACKLOG Ready

Records only: `product/BACKLOG.md` (8 rows appended to S1's Ready table from #6260 and #6272) and this body. No app code, no gate file, no tools, no RULES.md or DECISIONS.md edit. US$0. Shaping session S1 of the compressed plan v2 (P-991, P-992). The current Lead reads and labels this batch.

## What
The last Release 1 capability Must rows in W1 (CR-206 L-60-t, CR-211 L-60-n, CR-208 CSW4-hash, CR-210 PF11C-DEL), then the W3 follow-ups of P-916 that still have work left (CR-191 R1.22-later, CR-189 R1.57-later, CR-193 R1.120-later, CR-186 R1.112-later). Each row has a duplicate check, a touch list, what it waits on, the focus line it sits under, a size, a testable Done when ending "Stop after 3 tries", its area, and its decisions quoted (P-916's own words for each R1.n clause).

Duplicate check: searched BACKLOG*.md (including the shaped PF-27, PF-120, FO-3v and FO-7s2 rows it builds on), `qa/BUGS.md`, `qa/CAPABILITIES.md`, `git log origin/main --grep <id>`, the open PR list, and the app code on origin/main. What each row narrows to:
* **R1.22-later:** day 90 is built (PF-11c parts 1 and 2, #5609); only PF-27's close route is left.
* **R1.57-later:** the break alert is built (`api/src/client-money/card/account.ts`); only "Send pay link" is left.
* **R1.112-later:** Meet links are built (`google.adapter.ts:152`); only Zoom is left, behind a switch. Teams waits on Microsoft (P-621).

## Founder step (not shaped, for the Lead)
* Submit the Zoom app for approval (plan §4: Fri 11 Dec). R1.112-later is built behind a switch that stays off until Zoom approves.

## Question for the tech lead
1. **L-60-u (CR-207, not shaped): should `PUT …/trust/answer` ask for step-up, like the payment set-up and Connect do?** Today it does not (#5693 Q2). **Recommendation: yes.** It is an Owner-only money setting. A Yes prepares deposit requests for signed retainers (`R1-60-b`), and the set-up next to it already asks for step-up. Once answered, it is one small runtime row (the route takes the same step-up guard; the screen's existing "Confirm it's you" flow; a check with an expired sign-in → 401 `STEP_UP_REQUIRED`).
2. Repeated from #6272: `task-spec.py` refuses these 8 ids (the `R1_ROW` pattern, `tools/trace-requirements.py:45`), so builders cannot start them through `/next` until the tools fix lands or the Lead says otherwise.
3. **Focus list:** of these 8, only the R1.120 line names PF-120; the others need the Lead's line (each row names the one it proposes).

## Checks (each exit 0 on this head)
* `bash product/tools/check-docs.sh` → "docs OK".
* `python3 -I product/tools/trace-requirements.py --check <origin/main's BACKLOG with its history/>` → PASS.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
