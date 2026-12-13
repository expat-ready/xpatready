Title: records: seven follow-up rows (CONFIRM-RETURNFOCUS, SECTION-ESLINT, PRR-REFRESH, SEC-2d, RUNTIME-EMAIL-REGEX, DEMO-RESET-TIMELINE, ADOPT-04b); RQ-07 items to R1.72; SA5-CASE-FIELDS 06:30 UTC

Records only, `BACKLOG.md`, on Lead 7's go (13 Dec 23:2x IST), shaped by the Answers Lead on origin/main 9675287ce.

**New section, 7 rows,** placed before the SEC-2c section. Each row comes from a finding a review or lane left out of scope, so nothing is lost:
* **CONFIRM-RETURNFOCUS:** a `returnFocus` prop on `ConfirmItsYou` (`step-up.tsx`). The card-payments section drops focus to the frame today. Source: the review of https://github.com/expat-ready/xpatready/pull/6801.
* **SECTION-ESLINT:** the two pre-existing eslint errors in `card-payments/section.tsx` (~:77, ~:82), fixed at their cause.
* **PRR-REFRESH:** `prr.md` items 2 and 6 (R1.1 and R1.3 now Works). Waits on https://github.com/expat-ready/xpatready/pull/6529.
* **SEC-2d:** the hosted web-form page is framed only by the form's allowed sites, never `*`. Its test, `check_sec2b_framed_form.ts`, is added back from c768583687.
* **RUNTIME-EMAIL-REGEX:** `engine/runtime/case.ts:315`'s email regex is replaced by one that cannot backtrack, after a length check (CodeQL on https://github.com/expat-ready/xpatready/pull/6805).
* **DEMO-RESET-TIMELINE:** a demo reset no longer adds a timeline line to the won prospect each time (from the review of https://github.com/expat-ready/xpatready/pull/6799, Pre-existing 5).
* **ADOPT-04b:** area frames prefetch their chunks when idle, so a first click never shows the Work menu (R2-1 on https://github.com/expat-ready/xpatready/pull/6866, accepted by the tech lead as a follow-up).

**Amended in place:**
* **RQ-07 and RQ-07-P2:** "Item: R1.3" becomes "Item: R1.72" (linked cases belong to the case item, not security).
* **SA5-CASE-FIELDS:** "today at 07:30 UTC" becomes 06:30 UTC. The runtime's tz data has British Columbia on daylight time all year from November 2026 (the Challenge on https://github.com/expat-ready/xpatready/pull/6879).

Each new row has a duplicate check, a touch list, a Done when with a fail step on main 9675287ce, and "stop after 3 tries". Rows with no release item say "no item", for the Lead to name one if it applies. There is no code and no migration, and it costs US$0.

🤖 Generated with [Claude Code](https://claude.com/claude-code)
