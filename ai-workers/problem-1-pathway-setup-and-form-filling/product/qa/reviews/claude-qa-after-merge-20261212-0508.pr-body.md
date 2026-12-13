**What and why.** Scheduled qa after-merge round (`ops/qa-after-merge-task.md`), started by `DUE 2e3f75685 #6515 … (after qa c1c5d42b0 #6537)`. Records only, no app code.

**Plan.** Test the three app-code merges since the last round's head 8045ec919 on isolated copies: #6517 (R1.84 SA1-COUNTRY focus), #6434 (R1.101 CP1-STILLNEEDED part 2), #6515 (PL-13, QA-924).

**Checks and results** (each command and its exit code):
- `check_sa1_country_browser.ts` 16/16 on two fresh copies, exit 0 each
- `check_cp1_stillneeded_family_browser.ts` 14/14 twice, exit 0
- `check_pl13_pay_sign_mobile_browser.ts` 50/50 twice, exit 0
- `tests/qa/check_qa924_consent_checkbox_size.ts` 50/50 twice, exit 0 (was 49/50 when logged) → QA-924 closed
- GitHub on main c1c5d42b0: walks 48934251813, main-smoke 48934251895, item-proof 48934251811 success

Verdict: **PASS**, no new bug (0 Blocker · 0 Critical · 0 Major · 0 Minor). Report: `product/qa/reports/after-merge-20261212-0508.md`.

**Before and after:** nothing visible (records only).

**On the demo:** nothing

**Cost:** US$0

**Risk:** low — qa records only.

**How to revert:** revert this PR.

**Questions** (each with your recommendation): none. Stale after-merge PR #6368: recommend the Lead closes it (covered by #6537 and this round).

**Done when:** report, BUGS.md and CAPABILITIES.md merged.

Duplicate check: one round per DUE line; #6368 stale.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTdkwWFk7jjZvsV5RM
