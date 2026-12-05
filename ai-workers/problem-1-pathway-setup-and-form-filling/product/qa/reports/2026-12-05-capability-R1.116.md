# qa capability R1.116: staff session timeout (5 Dec, re-score after #4960)

**Run:** `/qa capability R1.116`, cloud qa lane (Opus 5.5 medium), started by the desk for Lead 31. Main head **490190005** (merge of #4960, PF-116 part 1, 20:42 UTC 5 Dec). Live AI off, US$0. No isolated copy and no browser walk: this cloud copy has no PostgreSQL 18 (the check looks for `/usr/lib/postgresql/18/bin`; this machine has 16), and there is no screen to walk yet.
**Duplicate check:** no open qa PR names R1.116 (open qa PRs: #5252, #5219, #5217, #5176, #5044, #5038, #4987; none covers it).

## Verdict
**No verdict (P-606): parts missing: PF-116 part 2 (screens).** The backlog row PF-116 is sized at 2 PRs; part 1 (server) merged as #4960; part 2 (`web/src/modules/system/session.ts`, `frame.tsx`, the Auto-logout form in `security-page.tsx`, `tests/check_pf116_staff_timeout_browser.ts`) has no PR open and is not on main. Row status: Not built → **Partial** (note: parts missing: PF-116 part 2). Clauses: 0 of 3 confirmed (all stay `not`, now with this report as evidence).

## What part 1 gives (read underneath; CI evidence, not my own run)
* `tests/check_pf116_staff_timeout.ts` **PASS, 34 passed, 0 failed** in pr-suites part 13 on #4960's head ef7fc56f7 (run 47556304699, job 145787404412). `ci` green (run 47556304658). The merge commit 490190005 ran no `ci` of its own (only post-merge workflows: walk j_10 green, run 47566984169; demo, deploy-synth green).
* Code read (`api/src/platform/system-identity/session-policy.ts`): go-live 60 idle / 720 absolute / ENFORCED; 401 `SESSION_IDLE` and `SESSION_MAX_AGE` in words ("You were signed out after 1 hour without activity. Sign in again."); background reads (`x-xr-background: 1`) never move the idle clock; `DISABLED` refused and a stored one ignored when `PLATFORM_ENVIRONMENT=production`; an unreadable policy falls back to the strict go-live value; firm and client guards never read it.
* The policy is PF-115's `staff.auto_logout` registry key, so revisions (who, when, old/new, reason) come from PF-115.

## Clauses (each stays `not`)
| # | Clause | Underneath (part 1) | For a person (needs part 2) |
|---|---|---|---|
| 1 | Our staff are signed out after 60 minutes idle and after 12 hours | Server refuses at 60:01 and 12:00:01 (CI check, 34/34) | No warning before sign-out, no "Stay signed in", and the sign-in card has no words for `SESSION_IDLE` / `SESSION_MAX_AGE` (no match in `web/src`). The console's own sign-in token is still a flat hour (`SYSTEM_LOCAL_TTL_SECONDS`); concept part 2 §2 makes `systemSignIn` call `/session/stay` so the 12-hour limit can apply. Not walkable by screens. |
| 2 | always on | Production enforces whatever is stored (code + CI check) | No Mode field yet (shown only off production); nothing to walk. |
| 3 | the policy is versioned with its revisions | Registry versions + audit line (PF-115, CI check) | `/system/security` shows the policy in words and its versions (PF-115 part 2) but has **no Auto-logout form**: the placeholder comment "PF-116 part 2 adds its form here" (`security-page.tsx:123`). The Owner cannot save a revision by screens. |

## Bugs
None new. 0 Blocker · 0 Critical · 0 Major · 0 Minor. (Nothing built for a person to fail; part 1's break report r3 and review r5 are on #4960.)

## Coverage
Not measured this run (no PostgreSQL 18 here, so no c8 run); part 1's own check is the evidence above.

## What I could not test
* Run `check_pf116_staff_timeout.ts` myself on main's head (no PostgreSQL 18 in this cloud copy): I read the PR head's CI result instead (P-85). The merge was a fast merge of a head that was up to date through the merge queue (Mergify success).
* Any walk: no screen. Walk j_10 failed once on #4960's head (run 47556304673) and was green on the merge commit (run 47566984169); I did not open its trace (j_10 is not R1.116's journey).

## Questions for the Lead
1. Part 2's concept (`screens/PF-116/concept-part2.md`) has a challenge verdict "Build after these changes" (2 Blockers, 7 Majors): is it approved, and which runtime session takes part 2? Until it merges R1.116 stays Partial at 0/3.
2. Until part 2 merges, a staff member whose session ends idle sees the generic expired card, not the idle words. Fine to leave, or do you want it tracked as a Gap row? I did not add one, because the row's part 2 covers it.

## Suggestions
* *Needed for the proof · Capability:* part 2 should add `tests/journeys/j_116.ts` (warning → Stay signed in; ignore → sign-in card with the idle words; Owner saves a revision → lists first; then the next capability's first step: sign in again and reach the console home), so the Works move can be scored on a walks run (P-339).
