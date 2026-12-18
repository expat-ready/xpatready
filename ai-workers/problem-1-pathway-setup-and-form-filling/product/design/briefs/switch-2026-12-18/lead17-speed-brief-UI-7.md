# Brief UI-7: Plan and billing, then the Tasks pill (cloud builder lane G; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: screens (style only). Film path: P-1107, P-1078 (lane B's UI-7, split off so it runs beside UI-5; **this replaces step 2 of lead17-brief-ui-shell-b.md**: UI-SHELL-B now does UI-5 only), P-1059, P-1079 (G8 crumb "Settings", G14 group labels match the main menu, G15 "Payment card: On file"), P-1052. FILM-1-READY line 22 (no untrue billing advice on a filmed screen) and line 28 (FILM-BILLING-WALK).

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §8 rows UI-7 and §7 (Billing: only what today's billing read has: plan, status, trial end, seats, "Update card or pay"; no price or card digits), §13 item 7. Mockups: `design/mockups/billing-*` at 1440, 390, 375. Row UI-SHELL-A2 (lead/2026-12-17 BACKLOG line 2197) for PR 2.

**Start condition:** #7631 (UI-1a, the shell tokens) has merged; the shots match the mockups only on the new tokens. Check every 10 min, at most 60 min, then report.

**Files (this lane only):** PR 1: `web/src/modules/platform/saas/billing-page.tsx`. PR 2: `web/src/modules/platform/tasks/badge.tsx`. **Never** touch `plan-change-panel.tsx` or `address-panel.tsx` (UI-8b), `home-page.tsx` or `leads-page.tsx` (UI-5), the frame, `nav-config.ts` or `settings-menu.tsx` (UI-2 #7677, lane F).

**Duplicate check first:** search open PRs and branches for `billing-page.tsx`, `badge.tsx`, "UI-7" and "UI-SHELL-A2". Report an overlap as a "Question for the tech lead" PR comment.

**Do, one PR at a time:**
1. PR 1, UI-7 (branch `claude/ui-shell-g-ui7-billing`): Plan and billing to the mockups. One primary button. Payment card "On file" / "Not on file". An empty state for invoices. Crumb "Settings". FILM-BILLING-WALK's staging walk must still find what it clicks.
2. PR 2, UI-A2 (branch `claude/ui-shell-g-ui-a2-tasks-pill`, after PR 1 is labelled): the Tasks pill takes the UI-1a tokens and the P-1059 look, at 1440 and on a phone width.
Each PR: shots at 1440 and 390 in `design/before` and `design/after`, the axe journey (`check_pl11_a11y` family), the Film 1 walk unchanged, and a screenshot test that fails on main. No breaker (style only).

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** each PR has CI green on its head, a reviewer Approve on its head, and shots that match the mockups side by side in the PR body (UI-7: `billing-1440`, `billing-390`). Target: PR 1 Sat 19 12:00 IST, PR 2 Sat 19 18:00 IST. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.
