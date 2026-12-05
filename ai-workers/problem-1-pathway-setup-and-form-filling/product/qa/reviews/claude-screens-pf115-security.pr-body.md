Title: screens: R1.115 — PF-115 part 2: our console's Security settings (approved domains, versions, Revert, Confirm it's you)
Base: main · Head: claude/screens-pf115-security · Draft

**What and why.** PF-115 part 2 (R1.115, the platform settings registry's screen; SA-12-17, SA-12-27, SA-12-28, SA-7-10). Part 1 (#4744, merged) built the registry and its routes; this PR is the console page on top. On `/system/security` the Platform Owner adds and removes our staff's approved email domains and saves them with a reason as a new version. The page lists each setting's versions newest first and can revert either setting (the approved domains, the staff auto-logout) to an earlier version. Every other staff role reads the same page. A save refused for an old sign-in opens "Confirm it's you" and keeps the form. Founder desk, 5 Dec, on Lead 23's recommendation. Lead 23's answers on this PR: build now; PF-116 part 2 (#4960) later adds only its form into this page's Auto-logout section through the shared files. The concept is approved after a fresh challenge (P-223 (4)).

**Plan (done).**
1. Concept `product/screens/PF-115/concept-part2.md` → fresh challenge `challenge.md`. Round 1 found 3 Majors (step-up loses the form; revert refusals and a dead Revert; missing tests). §8 fixes them, the challenger confirmed all three Resolved in round 2, and §9 records Lead 23's approval.
2. `web/src/modules/system/security-page.tsx` replaces the placeholder: the page shell, the Approved email domains form, and the Auto-logout section with its value in words and its versions. New `security-versions.tsx` holds the shared Versions list with "Revert to this version" and its dialog. New `security-settings-contract.ts` holds the pure parts: the server's domain and reason checks in its words, values in words, refusals in words, and 422 fields mapped to the form. New `confirm-its-you.tsx` is a `useStepUp()` hook that PF-116 can reuse.
3. **Shared file, named for the tech lead:** in `web/src/modules/system/session.ts`, a 401 `STEP_UP_REQUIRED` no longer ends the console session. The new `systemStepUp(email, staffId)` signs the same person in again and swaps the token without dropping the page; a different staff account is refused and nothing is sent. #4960's concept plans the same change (its §2 (2)), so PF-116 reuses this one.
4. `tests/check_pf115_registry_browser.ts` (new), `tests/check_pf115_security_contract.ts` (new: the page's checks agree with part 1's schema, case by case) and `tests/check_console_routes_browser.ts` (`/system/security` is now BUILT; its axe placeholder check moves to `/system/integrations`).
5. `qa/built/R1.115.md`.

**Checks and results** (each command and its exit code):
- `tsx studio/tests/check_pf115_registry_browser.ts` on a fresh isolated copy, run twice: 32/32 (exit 0) both times (after round 1; 26/26 twice before).
- `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf115_security_contract.ts` → 21/21 (exit 0).
- `check_console_routes_browser.ts` 11/11, `check_pf17_console_browser.ts` 32/32, `check_pf17_support_browser.ts` 24/24, `check_pf113_maintenance_browser.ts` 31/31 (each on its own isolated copy, exit 0); `check_pf115_registry.ts` 26/26 (exit 0).
- `run-suites.sh --changed` selected ALL: the new files have no route yet, so only the touched files' suites ran (above); the PR's GitHub check runs the rest.
- `tsc --noEmit` (web): no error in the changed files; eslint on every touched file: exit 0.
- `node product/tools/graph.mjs --check`: exit 0. `count-any.mjs`: 413, the same as base. `module-cards.py pr`: PASS.
- Reviews, round 1 on fc7f67129f: reviewer Changes (2 Important, 2 Nit, 1 Pre-existing; journey score 8.5/10), breaker Changes (1 Major, 5 Minor, 6 Nit): `product/screens/PF-115/review.md`, `break-report.md`. Answers (fixed in the round-1 fix commit unless a reason is given):
  - Reviewer I-1 = breaker M1 (lost update after a stale save): fixed. The typed list keeps the version it was built on, so a second Save is refused again. "Their version N" lists their domains beside the form, each one my list would remove marked, with "Load their version". Fail test: S3 "a second Save is refused again"; pass test: "Load their version".
  - Reviewer I-2 (UTC only): fixed: "your time …" beside the UTC time when the reader is not on UTC (S4 pass in Asia/Kolkata, S4 fail on UTC).
  - Reviewer N-1 = breaker m3 (focus after revert): fixed, the focus goes to the new version's heading (S5 check). Reviewer N-2 = breaker nit ("1 h idle"): fixed, "60 min idle".
  - Breaker m1 (Revert drops unsaved domains silently): fixed, the revert dialog says so (S5 check). m2 (focus after cancelling "Confirm it's you"): fixed, the focus goes back where it was. m4 (a stored duplicate removes both): fixed, rows are removed by position. m5: the Node check is added (21 cases against part 1's schema). The "different staff account" refusal is not automated: it needs an email moved onto another account mid-session. The breaker walked it for real ("refused, nothing sent").
  - Breaker nits. Fixed: "Not saved yet" after add then remove (it now compares with the current list); the client's reason check with trailing spaces (it trims as the server does). Not changed: the 375 px word break beside Revert (long domains wrap anywhere by design, no sideways scroll); the stand-in's swapped token still working (the local stand-in's tokens are stateless, PF-4s; the real pool is R1.5).
  - Reviewer P-1 (`graph.mjs` cannot read template-string paths): pre-existing, not this row.
- Reviews, round 2 on fee64aa88 (diff since fc7f67129f, P-277): **reviewer Approve** (0 Important, 1 Nit; journey score 10/10); **breaker Approve** (0 Blocker, 0 Major; 1 Minor, 3 Nits). Not changed in this PR (the review limit is 2 rounds; none is Important or Major), each named here as a follow-up for the tech lead:
  - Breaker m2 (partly fixed): after a click on Save, cancelling "Confirm it's you" leaves the focus on the page body. The busy Save button is disabled, so the browser drops the focus before the 401 arrives. Fix: record the focused element before the request, or fall back to the Save button.
  - Reviewer R2-N1: the stale panel's "saving yours would remove it" should say Save is refused until you load their version.
  - Breaker R2 nits: the stale panel's version number is stale while the reload runs; the revert's heading focus retries for up to 5 s and can pull the focus from someone already typing; the client still refuses a reason ending in a zero-width space that the server strips.

**Before and after:** before, `/system/security` showed "Coming soon"; after, the Owner keeps the approved domains and reverts either security setting from the console, and other staff read the page.

**On the demo:** sign in to the console as the Platform Owner at /system/security. Add a domain, write a reason, Save, and see version 2 first. Then use "Revert to this version" on version 1.

**Cost:** US$0 (live AI off).

**Risk:** medium (permissions, a new screen, a shared console session file): no server or schema change.

**How to revert:** revert this PR; the page goes back to its placeholder.

**Explainer**
What changed: ExpatReady's Platform Owner manages which email domains our staff may be invited on, and can undo any change to a security setting, from the console's Security settings page.
Why: R1.115 (SA-12-17, SA-12-27, SA-12-28).
What could break: a console change refused for an old sign-in now keeps the session and asks "Confirm it's you" (before, it signed the person out).

**Questions** (each with my recommendation):
- Question for the tech lead: one small follow-up row for the round-2 Minor and Nits above (focus after cancelling "Confirm it's you", the stale panel's words and version, the 5 s focus retry, zero-width space in a reason). I recommend yes, after R1.116, in the same file set.
- Question for the tech lead: #4960 (PF-116 part 2) should take this PR's `session.ts` step-up and `useStepUp()` rather than its own. I recommend yes. Its concept §2 (2) describes the same change.

**Done when:** `tests/check_pf115_registry_browser.ts` exits 0 on a fresh isolated copy twice. It covers:
- **Add:** the Owner adds a domain; a bad or duplicate one is refused in words.
- **Save:** saves with a reason and sees the new version first. Refused in words, with nothing written: no reason, `SAME_VALUE`, a stale version. A 5xx offers Retry, which then saves.
- **Remove:** one domain removed and saved; the last one has no Remove.
- **Revert:** reverts to version 1 with "Reverted to version 1", older versions unchanged; no Revert where the value equals the current one. The auto-logout reverts too.
- **Step-up:** "Confirm it's you" keeps the form and saves after.
- **Stale save:** a second Save after "Changed by someone else" is refused again; "Load their version" shows their list.
- **Times:** a reader outside UTC sees their own time beside UTC.
- **Invalid value:** a stored value that fails its rules is flagged.
- **Read-only:** Support sees the page read-only, and its direct change is 403.
- **Accessibility:** keyboard only; axe-core clean at 1440 and 1024.

Also: the touched suites exit 0, and ci and pr-suites are green. Reviewer and breaker Approve the full head sha. Stop after 3 tries on any step.
Mutation: the save sends the newest version instead of the one the list was built on (review I-1) -> tests/check_pf115_registry_browser.ts fails (exit 1, the S3 "second Save is refused again" check)
Mutation: Revert shown on a version equal to the current value (canRevertTo ignores the value) -> tests/check_pf115_registry_browser.ts fails (exit 1, 31/32: the S5 §8 M2 check)
Mutation: a step-up refusal ends the session again (session.ts) -> tests/check_pf115_registry_browser.ts fails (exit 1, the SU check, then stops)
Completes: R1.115

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (#4960 PF-116 plans this page's Auto-logout form: Lead 23 answered on this PR), main's `web/src/modules/system/` (placeholder only) and qa/BUGS.md; none.

Docs read: none (no new library API; TanStack Query's `keepPreviousData` and Playwright's `route` are already used in this app).

Card unchanged: no module card's files are touched (module-cards.py: 0 modules touched).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTpPfHxZG7HnQy2y8x
