# Brief UI-SHELL-B — the pages lane: UI-5 (Home + Leads), then UI-7 (Plan and billing) (cloud builder lane; Opus 5.5 medium; US$0; Lead 17, 18 Dec 11:3x IST)

Area: screens (style only). Film path (P-1102: the UI shell is on the NOW list; Lead 15's slot order AG1-RECOVER, STAGING-RECORDING-CONFIG, SHOW-PASSWORD, UI-SHELL-B). Decisions: P-1059 (colour and elevation), P-1078 (build order, three lanes), P-1079 (gap round), P-1052 (look-OK), founder's look-OK 17 Dec "Done, all OK".

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §8 rows UI-5 and UI-7, §12 (Q1: no new counts, row UI-COUNTS is separate), §13 (gap round: Home has no counts and no "Work" crumb; Leads has no count pill, its empty state is its own shot with one secondary action; Billing: group labels match the main menu, "Payment card: On file", crumb "Settings"). Mockups: `design/mockups/home-*`, `leads-*`, `leads-empty-*`, `billing-*` at 1440, 390 and 375.

**Start condition:** UI-1a https://github.com/expat-ready/xpatready/pull/7631 (shell tokens) is approved and queued. Branch from origin/main **after it merges** (the shots match the mockups only on the new tokens). If it has not merged when you start, wait (check every 10 min, at most 60 min), then report to the Lead.

**Files (this lane only, P-1078):** `web/src/modules/platform/home/home-page.tsx`, `web/src/modules/front-office/sales/leads-page.tsx`, `web/src/modules/platform/saas/billing-page.tsx`. Never the frame, nav-config, `runtime/cases.tsx` or the tab row (lanes A and C; open PRs #7677, #7634, #7679).

**Duplicate check first:** search open PRs and branches for `home-page.tsx`, `leads-page.tsx`, `billing-page.tsx` and "UI-5"/"UI-7"; report an overlap as a "Question for the tech lead" PR comment instead of building.

**Do, one PR at a time:**
1. PR 1, UI-5 (branch `claude/ui-shell-b-ui5-home-leads`): Home and Leads to the mockups, filled and empty; cards and actions only, no counts logic.
2. PR 2, UI-7 (branch `claude/ui-shell-b-ui7-billing`, after PR 1 is labelled): Plan and billing to the mockups; one primary; payment card On file / Not on file; invoices empty state.
Each PR: shots at 1440 and 390 in `design/before` and `design/after`, the axe journey (`check_pl11_a11y` family), the Film 1 walk unchanged, a screenshot test that fails on main.

**Rules:** one row = one PR; never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft; a fresh reviewer's `Reviewer: Approve <full head sha>`, then ready-opener. No breaker (style only). Merge main only on conflict (P-270). Live AI off. Questions as "Question for the tech lead" PR comments.

**Done when:** each PR has CI green on its head, a reviewer Approve on its head, and shots that match the mockups at 1440 and 390 side by side in the PR body. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
