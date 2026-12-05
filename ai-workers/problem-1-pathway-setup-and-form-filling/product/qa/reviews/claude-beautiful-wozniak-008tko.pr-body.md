Title: screens: R1.116 — PF-116 part 2: our staff's auto-logout on screen (the idle warning, the sign-in card's reason, Security settings › Auto-logout)
Base: main · Head: claude/beautiful-wozniak-008tko · Draft

**What and why.** PF-116 part 2 (R1.116, staff session timeout; SA-12-27 to SA-12-29, SA-7-10; WCAG 2.2 SC 2.2.1 Timing Adjustable, A). Part 1 (#4960, merged) made the server sign our staff out after 60 minutes idle and 12 hours. This PR is the console's side. The R1.116 report (Partial, #5256) found this part missing. Lead 31's brief, 6 Dec: build part 2 exactly as in the PF-116 row; concept first, with an independent challenger.
* 2 minutes before the idle sign-out, every console page warns "You will be signed out soon", with a countdown and "Stay signed in".
* The sign-in card says why the session ended (idle, or 12 hours).
* The Platform Owner changes the policy on Security settings › Auto-logout; every other staff role reads it.

**Plan (done).**
1. Concept `product/screens/PF-116/concept-part2.md` §9, round 3 against today's main (after PF-115 part 2, #5031). A fresh Opus challenge is in `challenge.md` "Round 3": Build after these changes, 0 Blockers, 2 Majors, 5 Minors, all taken; the lane's answers are recorded there.
2. New `web/src/modules/system/session-watch.tsx`, the session clock in the console frame:
   * It reads part 1's `GET /api/system/session` as a background read: at sign-in, every 60 s, on focus and when a tab wakes.
   * It counts from the server's milliseconds left, never the browser's wall clock.
   * The idle warning is an alertdialog with Stay focused; Escape = Stay; outside clicks are ignored. The time left is spoken at open and at 30 s.
   * At the due end one more read decides. The server's 401 shows its own words; a failed read ends the session here (fail closed); time left closes the warning.
   * A failed read before the warning carries on from the last answer, aged by the larger of the two clocks (so a sleeping laptop counts), and kept across pages.
   * The 12-hour end: an alert 2 minutes before ("I understand", no extend) and a band at 10 and 2 minutes.
   * A key or a press in a visible, focused tab counts as activity, at most one stay every 5 minutes (a third of the idle minutes when lower; question 2).
3. New `auto-logout-form.tsx` in PF-115's Auto-logout section (`security-page.tsx`, at its marker):
   * Idle minutes; absolute minutes, with the hours beside them; the mode as two radios, shown only where part 1's `offAllowed` says so (never in production); reason; Save.
   * The client checks are part 1's schema, in its words. A 422 lands on each field, with a summary at the top.
   * Refusals: "Nothing changed"; a stale version (shown only once reloaded, beside the typed value); "Confirm it's you" (PF-115's `useStepUp`), which keeps the form. A Revert or a Save re-reads every session clock in the tab.
   * New `auto-logout-contract.ts` holds the pure parts.
4. **Shared file, named for the tech lead:** `web/src/modules/system/session.ts`.
   * `systemApi(…, { background: true })` sends `x-xr-background: 1` on GETs.
   * `systemSignIn` and `systemStepUp` keep part 1's long "stay" token, so the door's one-hour token never ends a working session. A failed stay refuses the sign-in in words.
   * `staySignedIn` added.
5. `frame.tsx`:
   * mounts `SessionWatch`;
   * **marks the maintenance band's 30-second poll as background** (PF-113 part 2). Before this, the poll reset the idle clock, so an open console tab could never idle.
6. `contract.ts`: `endedWords` names `SESSION_IDLE` and `SESSION_MAX_AGE`.
7. Tests `tests/check_pf116_staff_timeout_browser.ts` and `tests/check_pf116_auto_logout_contract.ts`; `qa/built/R1.116.md`; module row `web/src/MODULE.rows/PF-116.md`.
8. Not built: Sign out ending the server's session row (round 1 challenge m5; follow-up row, question 3).

**Checks and results** (each command and its exit code):
- `run-suites.sh --only check_pf116_staff_timeout_browser.ts` (a fresh isolated copy each time): 37/37 three times in a row at fe17b04b51 (exit 0 ×3).
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf116_auto_logout_contract.ts`: 27/27 (exit 0).
- The touched files' suites at fe17b04b51, `run-suites.sh --only …`, each on its own isolated copy (exit 0):
  - PF-116: part 1's check_pf116_staff_timeout 34/34; check_pf116_auto_logout_contract 27/27.
  - Security settings: check_pf115_registry_browser 32/32; check_pf115_security_contract 21/21.
  - The console frame and sign-in: check_pf113_maintenance_browser 31/31, check_pf114_banner_browser 24/24, check_console_routes_browser 11/11, check_pf17_console_browser 32/32, check_pf17_support_browser 24/24, check_pf119_integrations_browser 15/15, check_bk384_names_browser 33/33.
  - check_pf115_registry_browser failed once before this head (a strict-mode duplicate: two Save buttons on the page). Fixed by naming the form's markers `data-al-*` (fa3c8c5043).
- `run-suites.sh --changed` selected ALL (the new files have no route of their own), so only the touched files' suites ran; the PR's GitHub check runs the rest.
- `tsc --noEmit` (web): exit 0. eslint on every touched file: exit 0.
- `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs`: 413, the same as base.
- **Reviews.** Reviewer round 1 on be1df0e933: Changes, journey score 9/10.
  - I1, the stale box showed the old value as "theirs" before the reload: fixed at the root (it shows only once the reloaded version is newer; the check polls).
  - Nits fixed: mode as radios; "I understand" kept across pages; Save waits for `offAllowed`.
- **Breaker round 1** (be1df0e933): M1, a failed read before the warning never signed out: fixed (the last answer, aged), with a fail test.
  - Fixed: m2 (the 12-hour end's own words), m3 (the stored mode kept), m4 (Enter retries Stay), m6 (one unit), m7 (spoken at open).
  - m5 not changed: part 1's words, which the page must match (question 3).
- **Round 2.** Reviewer: Block on fa3c8c5043, with one Important, I5: the offline check was flaky. Fixed in fe17b04b51: every read blocked, no 401 allowed, the check waits for the warning. Nit 6 fixed (spoken once per opening).
- **Breaker round 2:** no Blocker or Major; M1, m2, m3, m4, m6 and m7 Resolved. Fixed in fe17b04b51: R2-1 (a sleeping laptop's time), R2-2 (spoken once) and R2-3 (the acknowledgement per session).
- **Fresh reviewer** (REVIEW.md §6; the founder chose it, 6 Dec, as Lead 31 could not be reached from this cloud session) on 2728915e10 (fe17b04b51 plus a clean merge of main touching none of these files): **Approve**, 0 Important, 2 Nits, 1 Pre-existing; 37/37 twice on fresh isolated copies, 27/27 contract, its own walk; journey score 9.5/10 (`product/screens/PF-116/review-fresh.md`).
  - Not changed after the approval (question 3's follow-up row): Nit 1, the keyboard step uses `focus()`, not Tab (its walk confirmed the Tab order); Nit 2, steps for the 12-hour band at 10 minutes and mode Off (its walk confirmed both); Pre-existing, `graph.mjs` misses the console's `/api/system` prefix.
  - The only commit after 2728915e10 is records only: this body, the PR comments and the review file.
- At the merged head 2728915e10: check_pf116_staff_timeout_browser 37/37 and the contract 27/27 again (exit 0).

**Before and after:**
- Before: an open console never idled (the maintenance poll counted as activity); nobody was warned; the card said only "Your session has ended"; the Auto-logout section was read-only for everyone.
- After: the warning, the card's reason, and the Owner's form.

**On the demo:** at :4400, sign in to the console as the Platform Owner and open Platform › Security settings › Auto-logout. Set idle 5 minutes with a reason, Save, and see the new version first. Wait 3 minutes without touching anything: "You will be signed out soon" appears. Press Stay signed in, or let it run out and read the card.

**Cost:** US$0 (live AI off).

**Risk:** medium-high (sign-in and sessions, a shared console session file); no server or schema change.

**How to revert:** revert this PR. The server still enforces both timers (part 1), without the warning or the form.

**Explainer**
What changed: ExpatReady's own staff are warned 2 minutes before the console signs them out for inactivity and can stay signed in; the sign-in card says why they were signed out; the Platform Owner sets the policy on Security settings.
Why: R1.116 (SA-12-27 to SA-12-29); WCAG 2.2 SC 2.2.1 asks for a warning and a simple way to extend.
What could break: an open console tab now signs out after 60 minutes without activity (before, the maintenance poll kept it open forever); a key or a click counts as activity.

**Questions** (each with my recommendation; also as PR comments):
1. (Answered: after round 2's Block the founder chose a fresh reviewer, who approved 2728915e10.)
2. Question for the tech lead: should keyboard or pointer input count as activity? It widens the row's "idle" sentence. I recommend yes.
3. Question for the tech lead: one follow-up row for part 1's idle ≥ absolute words, PF-115's check's fixed 800 ms stale wait, Sign out ending the server's row, and the fresh reviewer's two Nits and its Pre-existing. I recommend yes, after R1.116.

**Done when:** `tests/check_pf116_staff_timeout_browser.ts` exits 0 twice on fresh isolated copies. It shows:
- the warning before the 60-minute idle sign-out (fake clock), and Stay keeping the session;
- the sign-in card naming the reason after it (idle and 12 hours);
- the Platform Owner changing the policy on the Auto-logout form, and Support refused in words (403);
- keyboard only, and axe-core clean at 1024 and 1440.

Also: pr-suites and ci are green, and the Approve line is staged (`Fresh reviewer: Approve 2728915e105de489abb59e32e28a92cd5e41471a` in qa/reviews/claude-beautiful-wozniak-008tko.pr-comments.md). Stop after 3 tries on any step.
Mutation: the 12-hour end counted as first when it is within the warning's 2 minutes of the idle end (plan's `max <= idle + WARN_BEFORE_MS`) -> tests/check_pf116_auto_logout_contract.ts fails (exit 1, 26/27: the round 3 m1 check)
Completes: R1.116

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (none names PF-116 part 2; the desk checked at 03:0x IST), main's `web/src/modules/system/` (PF-115's marker "PF-116 part 2 adds its form here", no warning, no form) and qa/BUGS.md; none.

Docs read: none (no new library API; Radix Dialog's `onEscapeKeyDown`/`onPointerDownOutside` are used in terms-gate.tsx, Playwright's `page.clock` in check_fo3w_booking_browser.ts).

Card unchanged: web-shell card's frozen lines untouched; PF-116's items in `web/src/MODULE.rows/PF-116.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ1S4d2iMRwL1BczYs
