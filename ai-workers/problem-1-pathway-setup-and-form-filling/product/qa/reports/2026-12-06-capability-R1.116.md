# qa capability R1.116: staff session timeout (6 Dec, after PF-116 part 2 #5271)

**Run:** `/qa capability R1.116`, cloud qa lane (Opus 5.5 medium), for Lead 38 (local_1109056b). Main head **4021e1d77** when the run started (it holds #5271's merge dc3d97307); re-run on main **ba0cc0e36** before the hand-over (36 files changed between the two, none under `system-identity/`, `platform-settings/`, `web/src/modules/system/` or the PF-116 tests). Isolated copies only (own database and port, never :4400), live AI off, US$0. The test clock, never real waiting: the server's clock by moving the session row's `last_active_at` / `started_at` back in the copy's database, the browser's with Playwright's `page.clock`.
**Duplicate check:** no open PR names R1.116 (40 open PRs read on 6 Dec ~09:30Z); #5271's own item-proof is the only other R1.116 run (below).

## Verdict
**Works.** All parts merged (part 1 #4960, part 2 #5271). All 3 clauses confirmed by a walk by screens and underneath. 0 Blocker, 0 Critical, 0 Major, 1 Minor (QA-891, UX, words; it fails no clause).

| # | Clause | Walk (j_116) and underneath | Status |
|---|---|---|---|
| 1 | Our staff are signed out after 60 minutes idle and after 12 hours | Warning 2 min before the idle end: an alertdialog, the reason in words, a countdown, Stay focused. Stay moves the row's `last_active_at` to now. Ignored, it ends on the sign-in card: "You were signed out after 1 hour without activity. Sign in again." The row is ended `SESSION_IDLE` and the token is gone from the tab. 12 h: a notice 2 min before ("cannot be extended", no Stay), then the card: "You were signed out because you signed in more than 12 hours ago. Sign in again." The row is ended `SESSION_MAX_AGE`. API: 60:02 is 401 `SESSION_IDLE` in words; Stay after the end is 401 (no revival); a background read (`x-xr-background: 1`) does not move the clock; `POST /session/stay` does | confirmed |
| 2 | always on | Go-live 60 / 720 / Enforced. With production's answer (`offAllowed: false`) the form has no mode choice. Off production, DISABLED is accepted and a 61-minute idle request passes (a test copy only). The production refusal and "a stored DISABLED is ignored in production" are part 1's suite (34/34, below), run on main | confirmed |
| 3 | the policy is versioned with its revisions | The Owner saves on Security settings › Auto-logout. Version n+1 is listed first, marked Current, with who, when and the reason. Underneath, the registry row is exactly as typed (a Hindi/Japanese reason kept byte for byte), and there is one ALLOWED audit line with before (60), after (30) and the reason. Over the whole walk, versions − 1 = ALLOWED lines (6 = 7 − 1). The API lists 7 versions newest first, each with its reason. Admin and Support see the versions as text and no form; their PUT is 403 "Your roles do not include the permission this needs (system/platform-config:manage).", audited REFUSED, nothing written | confirmed |

## Suites (run-suites.sh --only, each on its own fresh isolated copy)
| Suite | Run 1 (4021e1d77) | Run 2 (4021e1d77) | Run 3 (ba0cc0e36) |
|---|---|---|---|
| check_pf116_staff_timeout.ts (part 1) | 34/34 | 34/34 | 34/34 |
| check_pf116_staff_timeout_browser.ts (#5271) | 37/37 | 37/37 | 37/37 |
| check_pf116_auto_logout_contract.ts (#5271) | 27/27 | 27/27 | 27/27 |

On GitHub: ci on #5271's head 8593f62cd green (run [47619333015](https://github.com/expat-ready/xpatready/actions/runs/47619333015)). item-proof on the merge dc3d97307 is **FAIL** (run [47630660026](https://github.com/expat-ready/xpatready/actions/runs/47630660026)) for one reason: "no J-test file on main" (`tests/journeys/j_116.ts`; #5271 left it to qa). This PR adds it.

## The walk: new `tests/journeys/j_116.ts` (qa's gate A walk by screens)
* **Headed:** under xvfb at 1440 (slowMo 60), 56/56 on a fresh copy (4021e1d77). Headless: 56/56 twice on fresh copies. Through `walk.mjs` (as walks.yml runs it), after adding step N: **57/57 twice** (9 traces, 72 step screenshots each; 4021e1d77). Run 3 through `walk.mjs` on ba0cc0e36: **57/57**.
* **Steps:** S (sign in on the card; Security settings from the menu; the form at 1440, 1024, 400 and 720 CSS px = 200 % zoom with no sideways scroll; Tab order idle → absolute → mode → reason → Save; axe-core WCAG 2.2 A/AA 0 at 1440 and 1024).
  * V: every refusal in its field's own words, and nothing written. Idle 4: "At least 5 minutes." Absolute 1,441: "At most 1,440 minutes (24 hours)." Letters: "Minutes, a whole number." Empty reason: "This needs a written reason (up to 500 characters)." 2,000 characters: "At most 500 characters." Idle 120 with absolute 60: QA-891.
  * F: a double-click Save writes one version. "Nothing changed: that is already the value." A stale tab shows the newer 45 beside the typed 20 and writes nothing. A reload mid-edit shows the stored value. Confirm it's you (the server's own 401 STEP_UP_REQUIRED words, stubbed once, as the builder's check does: a test cannot wait 5 minutes; part 1 proves 5:00 / 5:01) keeps what was typed.
  * W, M (above). R: roles; no token is 401 in words; a firm person (`x-actor`) gets 401.
  * A: the stale `expectedVersion` is 409 `STALE_VERSION`. Two saves at once on one version: one 200, one 409, one version written.
  * N (next capability's first step): the Owner opens Staff (R1.117) from the menu, still signed in. It reads "Coming soon. This page is not built yet.": PF-117 part 3, not on main; j_115 W9 reads the same.
* **Reload during the warning** (my first expectation was wrong, not a defect): a reload calls `GET /api/system/me` without the background marker, so the server counts it as the person's activity, the idle clock restarts and no warning is needed. That fits the row ("idle means no request the person caused"). j_116 checks it that way.
* Screenshots (git-ignored since the 27 Nov lab clean-up): 01-owner-form-1440, 02-reason-needed, 03-saved-revision-first, 04-stale, 05-step-up, 06-warning, 07-card-idle, 08-twelve-hour-notice, 09-card-twelve-hours, 10-owner-form-1024/400, 11-zoom200, 12-admin/support-read-only, 13-next-staff. They are in this report's folder on the cloud copy; the walks run's step shots carry the same.
* **Shared demo (:4400) read-only walk:** not done. No demo runs in this cloud copy; :4400 belongs to the Mac.

## Bugs
* **QA-891 · UX · Minor (new):** idle not below absolute is refused with "The idle minutes are fewer than the absolute minutes." under the idle field. It reads as a fact, not what to do. Same words from the server (`platform-settings/service.ts:34`) and the form (`auto-logout-contract.ts:99`). This is #5271's Question 3 ("part 1's idle ≥ absolute words"), now given a row. Check: `tests/qa/check_qa890_idle_words.ts` (fails today 1/3; passes when both say e.g. "must be fewer than the absolute minutes"). Lane: runtime (server words) + screens (the mirror).

## Coverage
Not measured (c8) this run; time went to the walk and three suite runs. Business rules with a failing test: every PF-116 row bullet has a pass and a fail in the builders' suites, and j_116 adds role, race, stale, reload and wording checks.

## What I could not test
* The real 5-minute step-up in a browser: no waiting, by the brief. The server's 5:00 / 5:01 is part 1's suite.
* A production copy (`PLATFORM_ENVIRONMENT=production` needs every live setting): the form's production view is checked by `offAllowed: false`; the server side is part 1's suite.
* The built-in browser pane: this cloud session has no machine attached. The headed walk ran in Playwright's Chromium under xvfb, with role and label locators only.
* Coverage (c8), `graph.mjs --write`.

## Questions for the Lead
1. **Question for the tech lead:** P-339 asks for a GitHub run id on main's head. Cloud lanes do not dispatch (P-439). Please run Actions › walks with `journeys="j_116"` on this branch (or main after merge), or `/run walks j_116`. The merge of this qa PR also walks j_116 by itself (it adds the file), and walk-report comments the run. I set Works on the local evidence above plus #5271's green ci; hold me to that run.
2. **Question for the tech lead:** #5271's Question 2 (keyboard or pointer counts as activity) is still open. As built, a key or press counts at most every 5 minutes and a mouse move never does; a reload or any page navigation counts too (the walk's finding above). I agree with yes; nothing in R1.116 fails either way.

## Suggestions
* *Later · Capability:* Sign out ending the server's session row (#5271 "Not built", round 1 challenge m5).
* *Later · Scaffolding:* name the R1.116 suites in item-proof's plan, so its proof runs them as well as j_116.
