Title: records: shape S1 batch 2 — PL-13, PL-12, PL-17, PL-16c, FOCUS-FRAME, CS-W3-r1-links, L-60-c, L-60-s into BACKLOG Ready

Records only: `product/BACKLOG.md` (8 rows appended to S1's Ready table, which #6260 added) and this body. No app code, no gate file, no tools, no RULES.md or DECISIONS.md edit. US$0. Shaping session S1 of the compressed plan v2 (P-991, P-992). The current Lead reads and labels this batch.

## What
The rest of the Production look Must rows still open (CR-357 PL-13, CR-356 PL-12, CR-360 PL-17, CR-363 PL-16c), then Release 1 capability Must rows in W1, in CSV order: CR-183 FOCUS-FRAME, CR-185 CS-W3-r1-links, CR-204 L-60-c, CR-205 L-60-s. Each row has a duplicate check, a touch list, what it waits on, the focus line it sits under, a size, a testable Done when ending "Stop after 3 tries", its area, and its decisions quoted.

Duplicate check: searched BACKLOG*.md, `qa/BUGS.md`, `qa/CAPABILITIES.md`, `git log origin/main --grep <id>`, the open PR list, and the app code on origin/main c9d33d85 (re-checked against 1fb7ca28 before this push). Found: PL-13's walk is on main (#6024), so the row is QA-924's fix; PL-16 merged (#6041), so PL-16c can start; CS-W3-r1 (#6062) and CS-W4-party (#6158) merged; none of the 8 has another row or PR.

## Rows in scope found already done (not shaped; the completion register's "Not shaped" is out of date)
* CR-364 **P-922**: the round-2 UX audit report is on main (`design/ux-2026-11-11/round-2-2026-12-05.md`, e5976cf0).
* CR-184 **CS-W4-party**: merged #6158; qa R1.3 Works, QA-933 closed (2251479a).
* CR-182 **PF-11x-p2**: merged #5600; R1.22 Works. Its one follow-up (firm-scoped read-only definers on `plat_data_request` and `plat_support_session`, so the firm's download includes them) is a permission change that #5600 says "needs the breaker and the founder's yes": **founder step, listed for the Lead**, not shaped.
* CR-201 **R1.57-j57a**: the keyed j_57 job is in `.github/workflows/walks-stripe.yml` (header lines 15-21). CR-202 **R1.57-j57b**: `tests/journeys/j_57.ts` W6 reads the door's `declined` and has the fake-rail mode. R1.57 Works since 7 Dec.

## Question for the tech lead
1. **task-spec.py cannot read most S1 rows.** `tools/trace-requirements.py:45` `R1_ROW` accepts only PF/FO/CS/AUD/BK/SEC/AS/J/PL/IR followed by a digit, or B<n>. So `task-spec.py` answers "no Release 1 row" for FOCUS-FRAME, CS-W3-r1-links, L-60-c and L-60-s here (checked), and for the next batch's L-60-t, L-60-n, CSW4-hash, PF11C-DEL and the R1.n-later rows. **Recommendation:** a one-line tools PR (founder merges pipeline paths) widening `R1_ROW` to also accept ids that start with one of those prefixes or L-, CSW, PF11C, FOCUS-, R1.n-, and adding a test case per form. The alternative is renaming the rows, but their names are already in the register, the plan CSV and PR comments. This PR does not touch tools.
2. **FOCUS-FRAME scope.** 131 focus calls in 86 files under `web/src` run inside `requestAnimationFrame`. The row fixes `insert()` (the one #5586 named), adds one shared helper and a count check that fails if the number rises. **Recommendation:** move the other sites area by area as each area is touched, not as one large sweep.
3. **Focus list:** none of these 8 is on `focus-list.md` (PL-16c could go beside PL-16b on the Demo cut line). Each row names the line it proposes.

## Checks (each exit 0 on this head)
* `bash product/tools/check-docs.sh` → "docs OK".
* `python3 -I product/tools/trace-requirements.py --check <origin/main's BACKLOG with its history/>` → PASS.
* `python3 -I product/tools/task-spec.py` → exit 0 for PL-13, PL-12, PL-17 and PL-16c; the other four are refused by the id pattern (question 1).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJphKKZCFAiMWUditzD
