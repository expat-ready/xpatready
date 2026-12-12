**What and why.** Scheduled qa after-merge round (`ops/qa-after-merge-task.md`), started by `DUE c85f4f5fd #6513 … PL-16c (CR-363) (after qa 1e37e2fb6 #6558)`. Records plus one passing qa check; no app code.

**Plan.** Test the one app-code merge since the last round: #6513 (PL-16c, client wording and IRCC country lists as release content, with a migration), on isolated copies; re-score `qa/built/PL-16c.md`.

**Checks and results** (each command and its exit code):
- `check_pl16c_release_words.ts` 40/40 on two fresh copies, exit 0 each
- `check_pl16_client_words.ts` 60/60, exit 0; `tests/runtime/check_case_engine.ts` 86/86, exit 0
- `check_s6_p149.ts` 95/95 twice, exit 0 (the PL-16c exception holds)
- `check_bk16_family_forms_api.ts` 30/30, `check_bk16_children_when.ts` 21/21, exit 0
- new `tests/qa/probe_pl16c_panel.ts` 15/15 twice, exit 0 (panel at 400/1024 px, axe, keyboard, double click, audit, approver read-only, officer turned away)
- GitHub on main 5f4f8d899: walks 48950543947, item-proof 48950544010 success; main-smoke 48950544030 red on one suite: `check_fo7s2_card_browser.ts` failed both tries (QA-930, known flaky, updated; 53/53 twice locally; not PL-16c)

Verdict: **PASS**, no new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor). `qa/built/PL-16c.md` deleted. Report: `product/qa/reports/after-merge-20261212-0808.md`.

**Before and after:** nothing visible (records only).

**On the demo:** nothing

**Cost:** US$0

**Risk:** low: qa records and a qa probe only.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRHwmewg6AbGpVPrgx
