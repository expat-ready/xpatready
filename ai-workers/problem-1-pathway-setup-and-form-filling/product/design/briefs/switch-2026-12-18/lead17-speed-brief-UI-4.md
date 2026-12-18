# Brief UI-4: the header (API colour now, header look after UI-1b and UI-2) (cloud builder lane E; Opus 5.5 medium; US$0; Lead 17 speed plan, 18 Dec 12:1x IST)

Area: runtime (one read), then screens (style plus colour logic). Film path: P-1107, P-1078 (lane A's UI-4, moved to its own lane so part a starts now), P-1059 (colour), P-1079 (G7 unread dot in brand blue; G10 Close menu), P-1052.

**Source:** `product/screens/UI-SHELL-POLISH/concept.md` §8 row UI-4: the full firm name at 1440, and on 2 lines at 390 with no "…"; the logo, or a monogram in the firm's colour; the unread dot in brand blue with its count in the label; the menu button becomes "Close menu" while the drawer is open. Also §7 ("Monogram in the firm's colour | logic | GET /platform/branding/header adds colour"), §13 items 8-9. Mockups: `design/mockups/home-*`, `menu-open-390.png`, `colours-1440.png`.

**PR 1, UI-4a (start now from origin/main; branch `claude/ui-shell-e-ui4a-header-colour`).** `GET /platform/branding/header` adds the firm's colour: `api/src/platform/branding/images.ts` and the web read type in `web/src/modules/platform/header-firm.ts`. No UI change. Add a contract test: the colour is present and is a valid hex value; a firm with no colour falls back to the brand primary. Breaker: no (a read-only field), unless the reviewer finds a permission change.

**PR 2, UI-4b (branch `claude/ui-shell-e-ui4b-header`).** Start only after UI-1b (lane D) **and** UI-2 (#7677) have merged: UI-1b edits `components/frame.tsx`, and UI-2 edits `modules/platform/frame.tsx`. Check every 10 min, at most 3 h, then report. Then build the header classes in `components/frame.tsx` (header part only), and the monogram, unread dot and Close-menu button in `modules/platform/frame.tsx`.

**Files (this lane only):** PR 1: `api/src/platform/branding/images.ts`, `web/src/modules/platform/header-firm.ts`, and a new test. PR 2: `components/frame.tsx` (header), `modules/platform/frame.tsx` (header), `header-identity.ts` if needed. **Never** touch `nav-config.ts`, `account-sections.ts` or the user menu (lane F), `workspace.tsx` (UI-10), or the page files (UI-5, UI-7).

**Duplicate check first:** search open PRs and branches for `branding/header`, `header-firm.ts`, "UI-4" and "monogram". Report an overlap as a "Question for the tech lead" PR comment.

**Rules (every PR):** one row = one PR. Never `gh pr create`: push the branch with `qa/reviews/<branch>.pr-body.md` and the qa PR opener App opens the draft. A fresh reviewer gives `Reviewer: Approve <full head sha>`, then ready-opener. Merge main only on conflict (P-270). Live AI off. US$0. Push after every step (P-557), so the lane can resume on another account after the ~17:30 IST switch. GitHub API budget is shared and was rate-limited at 12:0x IST: read PR state at most every 10 min, prefer `git fetch`, never poll in a loop. Questions go as "Question for the tech lead" PR comments. Paths are under `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` unless named. No personal names in files.

**Done when:** PR 1: CI green on its head, its contract test passing, and a reviewer Approve on the head. PR 2: CI green; a reviewer Approve on the head; a screenshot test that fails on main; shots at 1440 and 390 beside `home-1440` and `menu-open-390` in the PR body (full firm name, with no "…" at 390); axe at 0 serious; and the Film 1 walk passing. Target: PR 1 Sat 19 06:00 IST, PR 2 Sat 19 18:00 IST. Stop after 3 tries on any step and report to the Lead (current_lead in CURRENT-LEAD.md) with the refused text word for word.

## Added by Lead 20, 18 Dec 16:5x IST (new account)
Item: R1.80

Model: Opus 5.5, effort: medium (P-608, P-788).

**Do it yourself:** use your own tools: git (fetch, commit, push to this lane's branch only), the studio's test scripts on an isolated copy, `product/tools/` scripts, and the visible browser for shots. Start with `bash product/tools/cloud-setup.sh`. Before any write, `git fetch` and check that no commit on the branch is under 30 minutes old; if one is, another session may own it: stop and report. If a permission is refused, report the text word for word and stop that step.

Duplicate check: the lane runs the search in "Duplicate check first" above before building, and writes its result here in the PR body.
