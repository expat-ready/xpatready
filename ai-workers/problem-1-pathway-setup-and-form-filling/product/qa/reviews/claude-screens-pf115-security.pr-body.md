Title: screens: R1.115 — PF-115 part 2: our console's Security settings (approved domains, versions, Revert) — concept and order question first
Base: main · Head: claude/screens-pf115-security · Draft

**What and why.** PF-115 part 2 (R1.115, the platform settings registry's screen): the Platform Owner adds and removes our staff's approved email domains with a reason, sees each security setting's versions newest first and reverts to an earlier one; every other staff role reads the page (SA-12-17, SA-12-27, SA-12-28). Part 1 (#4744, merged) built the registry and its routes. Founder desk, 5 Dec, on Lead 23's recommendation.

**Why this PR holds only a concept so far.** Two gates in `/next` stop the build: (1) the row says "part 2 after PF-116 part 2" and that PF-116 part 2 creates `security-page.tsx`; #4960 (PF-116, draft, stacked on #4933) has not built its part 2 and its concept (`screens/PF-116/concept-part2.md` §7 Q3) says PF-115 part 2 extends the page after it merges, so building first changes R1.116's order; (2) a new screen part needs an approved concept. The concept is `screens/PF-115/concept-part2.md`; its §7 holds the two questions below.

**Plan.**
1. Done: `product/screens/PF-115/concept-part2.md` (job, layers, SR-1 to SR-7, layout, copy, tests).
2. After the tech lead's yes and a fresh challenge: `web/src/modules/system/security-page.tsx` (replaces the placeholder), new `security-versions.tsx`, new `security-settings-contract.ts`, `tests/check_console_routes_browser.ts` (its BUILT line), new `tests/check_pf115_registry_browser.ts`, `qa/built/PF-115.md`. No server change.

**Checks and results:** none yet (concept only, no app code).

**Before and after:** before, `/system/security` shows "coming soon"; after (part 2 built), the Owner keeps the approved domains and reverts any security setting from the console.

**On the demo:** nothing yet.

**Cost:** US$0 (live AI off).

**Risk:** low (records only so far).

**How to revert:** revert this PR.

**Explainer**
What changed: a design for the Security settings page, and a question on its order with the auto-logout page.
Why: R1.115's only missing part (SA-12-17, SA-12-27, SA-12-28).
What could break: nothing yet; once built, PF-116 part 2 (#4960) adds its form into this page's Auto-logout section.

**Questions** (each with my recommendation):
- Question for the tech lead: build PF-115 part 2 now on main's placeholder, and PF-116 part 2 (#4960) adds only its form and warning into the Auto-logout section, reusing this part's `Versions` (its concept §7 Q3 flips)? Recommend yes: R1.115's only missing part; #4960's part 2 waits on its own concept; split files keep the overlap to one section. Otherwise this waits for #4960 to merge.
- Question for the tech lead: approve `screens/PF-115/concept-part2.md` (after a fresh challenge), including Revert on both keys here (the row: "each setting's versions newest first with Revert")? Recommend yes.

**Done when:** `tests/check_pf115_registry_browser.ts` exits 0: the Owner adds a domain, saves with a reason, sees the new version first and reverts it; a bad or duplicate domain, a missing reason, a stale version and an old sign-in are each refused in words with nothing written; a Support member sees the page read-only and a direct change with Support's token is 403; keyboard only, axe-core clean at 1024 and 1440; the touched suites exit 0; reviewer Approve on the full head sha; breaker nothing Major. Stop after 3 tries on any step.
Mutation: not yet (concept only; the browser check will name its mutations)

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (#4960 PF-116 plans the same page's Auto-logout section: Question 1), main's `web/src/modules/system/` (placeholder only) and qa/BUGS.md; none.

Docs read: none (no new library API).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiTpPfHxZG7HnQy2y8x
