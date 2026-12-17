records: BACKLOG row PF5T-TERMS-RACE

Why: main's pr-suites run 49143296702 (9675287cec, a records-only merge after green 60b3cf69) failed parts (19) on both tries in `check_pf5t_terms_browser.ts:167`. The terms page can arrive by the acceptances list's background read before the Show more click, so the test's click finds the button hidden. Lead 7 (14 Dec 01:2x IST) asked for a test-only row: accept either path, with a fail step that forces the background read to win. It is queued for the test-flakes lane, after its opener line-70 fix.

* **PF5T-TERMS-RACE**, after QA1091-C69-RETRY.

Records only; no code. Docs check exit 0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
