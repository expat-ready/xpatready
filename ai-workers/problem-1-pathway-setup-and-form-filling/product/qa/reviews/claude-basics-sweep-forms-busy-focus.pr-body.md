Title: screens (shared UI kit): BASICS-SWEEP-FORMS F1 — a busy button gives the keyboard focus back after a save

Changed shared contract: `web/src/components/ui/controls.tsx` (Button, used by every screen; behaviour of focus only).

**What and why.** Basics sweep, forms lane (Item: none, qa). Walking the daily forms and lists by keyboard on an isolated copy, **Add note** on a client page (and the case Notes, the same box) dropped the keyboard focus to the page body after every save, so the next Tab started at the top of the page (WCAG 2.2 SC 2.4.3). Cause: the shared `Button` is `disabled` while `busy`; the browser moves focus off a disabled element and nothing gave it back. Fix: the Button notes that it held the focus when it went busy and, when it is ready again, takes it back, only if the focus is still on the body (nothing else took it: a closed dialog's opener, a field a form focused), the button is still on the page and is enabled. `disabled` while busy is unchanged, so no double submit comes back. A Slot button (`asChild`) is untouched.

**The full findings list** (13 rows: 1 Major, 12 Minor, each with its page, role and PR or why not fixed): `product/qa/basics-sweep/forms.md`, in this PR.

**Plan.** (1) Reproduce by keyboard on a fresh copy; (2) a browser check that fails on main; (3) fix in the Button; (4) the check and the suites nearest to it pass.

**Checks and results** (isolated copies, local sign-in stand-in, live AI off):
* New `tests/check_basics_busy_focus_browser.ts`: on main (web built without the fix) **5 passed, 3 failed** — focus after Add note = `BODY`; with the fix **8 passed, 0 failed** (Tab to Add note, Enter → note stored once, focus back on Add note; an empty Enter then says "Write the note first." and adds nothing; no page error).
* `bash product/tools/run-suites.sh --only "check_basics_busy_focus_browser.ts check_focus_ring_browser.cjs check_csnt1n_person_note_browser.ts check_fo4_sales_browser.ts"` → exit 0 (8/8, 31/31, 43/43, 47/47).
* `npm run typecheck`: no new type errors (web 0; api 15 known, unchanged). eslint on both files: clean.
* Not run: the whole `--changed` set (a shared file selects every suite); the PR's own check runs it when marked ready.

**Before / after** (client page, after Tab → Add note → Enter, 1440 px):

Before (focus on the page body, no ring anywhere): ![before](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-forms-busy-focus/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-FORMS/design/f1-before-add-note-focus-1440.png)

After (the focus ring is back on Add note): ![after](https://raw.githubusercontent.com/expat-ready/xpatready/claude/basics-sweep-forms-busy-focus/ai-workers/problem-1-pathway-setup-and-form-filling/product/screens/BASICS-SWEEP-FORMS/design/f1-after-add-note-focus-1440.png)

**On the demo:** Clients › any client › Notes: type a note, Tab to Add note, press Enter, then Tab again: it goes on to the next control, not to the top of the page.

**Card:** `web/src/components/MODULE.rows/BASICS-SWEEP-FORMS.md` (the invariant and its test; the frozen card is unchanged).

Duplicate check: searched BACKLOG.md, qa/BUGS.md (QA-1141 and FO-7s3a-f are focus losses with other causes, not the busy button), open PRs ("focus", "busy", "basics"), main's controls.tsx; none.

Cost: US$0 (no model call, no paid service). Context share: about 45%.

**Questions.** Question for the tech lead: fresh reviewer please. The Button is shared by every lane; the change only adds a focus return, but a breaker run on a money screen (Record payment, Issue) would be a cheap extra check — recommended.

Hand-over: state — draft, fix and test pushed, findings list in `product/qa/basics-sweep/forms.md`; what ran — the new check (fails on main, passes here) and four suites through run-suites.sh, all green; next step — a fresh reviewer's Approve on this head, then the ready opener; the 12 Minors in the list are for the screens and money lanes to pick up (F2 Team table at 390 px first).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJpsevVZBqyjLJcB7yB
