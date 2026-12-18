# Brief UI-8b: the other panels take the UI-8 panel pattern (cloud builder, the #7679 lane or a fresh one; Opus 5.5 medium; US$0; Lead 19, 18 Dec 15:3x IST)

Founder decisions: P-1107 (Film 1 keeps every UI-SHELL-POLISH part), P-1113 (start the shell parts as slots free, 16:1x IST). Source: `product/screens/UI-SHELL-POLISH/concept.md` (UI-8), speed plan §4 lane C3 (`design/briefs/switch-2026-12-18/lead17-speed-plan-2026-12-18.md`).

**Start condition:** https://github.com/expat-ready/xpatready/pull/7679 (UI-8, Open a case as the right panel) has merged; it is red on its own suites now (check_runtime_r1c, check_pl10_tokens) and its lane fixes those first. Check every 15 min, at most 3 h, then report.
**Files (this lane only):** `sales/add-lead-panel.tsx`, `saas/address-panel.tsx`, `saas/plan-change-panel.tsx`, `staff/invite-panel.tsx`, the upload panel. Never `components/frame.tsx`, `runtime/cases.tsx`, `App.tsx`.
**Do:** one PR, branch `claude/ui-shell-c3-ui8b-panels`: each panel opens as the right panel #7679 built (same component, focus, Escape, 390 px full width), shots at 1440 and 390 beside the concept's mockups.
**Rules (every PR):** one part = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md`; the qa PR opener App opens the draft. Fresh Opus reviewer "Reviewer: Approve <full head sha>"; breaker no. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557). Questions as "Question for the tech lead" PR comments. Start only while fewer than 8 PRs are approved and unmerged (P-1113).
**Done when:** CI is green on the head; a reviewer Approve on the head; each panel's browser check passes twice and fails on main; shots match. Standard time 6 h (P-1111). Stop after 3 tries on any step and report the refused text word for word on the PR.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.
