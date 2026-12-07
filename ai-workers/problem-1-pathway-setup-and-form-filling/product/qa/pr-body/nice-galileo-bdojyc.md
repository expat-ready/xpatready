**What and why.** `/qa capability R1.120` (works): read main's proof after #5555 merged, for Lead 43, who accepted the route and P-916's two-clause text. Records only, no app code, live AI off, US$0, no dispatch.
Completes: R1.120

**Verdict.** R1.120 Partial → **Works**, both clauses. P-339: walks run [47721848650](https://github.com/expat-ready/xpatready/actions/runs/47721848650) on main d980a5a2a, j_120 19 PASS, 0 FAIL.

**Item-proof proved nothing on #5555's merge** (run 47721848851: `items []`). The qa PR opener reads a qa PR's body from `product/qa/pr-body/<slug>.md`; `qa/reviews/<branch>.pr-body.md` is for builder drafts only. So #5555's body was the commit messages, and `Completes: R1.120` never reached GitHub. This body is in the right place, so this merge's item-proof proves R1.120 too.

**Checks and results** (each command and its exit code):
- `run-suites.sh --only check_pf120_templates_browser.ts` ×3 on d980a5a2a: 40/40 each (exit 0). Its keyboard step failed twice only in merge batch 47711202618: every flag true, so the saved WhatsApp text differed. Not reproduced here; no bug row, as briefed.
- `run-suites.sh --only check_fo3s5_calendar_browser.ts` ×2 on d980a5a2a: 24/24 (exit 0), then 23/24 (exit 1), which is **QA-907** (new, Bug · Minor, R1.43): after Dismiss, focus falls to the page body. It also failed twice in merge batch 47717256755.
- `python3 product/tools/clauses.py check`: 0 problems (exit 0).

**Questions for the tech lead.** (1) Correct the briefs' body-file path for qa lanes. (2) A row to print the saved draft text in the pf120 keyboard step? (3) QA-907: leave R1.43 Works (recommended) or hold it?

Report: `product/qa/reports/2026-12-07-capability-R1.120-works.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKotctUmjecS8opgARRe
