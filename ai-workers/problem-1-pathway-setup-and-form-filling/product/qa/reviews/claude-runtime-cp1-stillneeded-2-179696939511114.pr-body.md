Title: runtime: CP1-STILLNEEDED (R1.101) — Still needed: the family's list on the client's questionnaire page (part 2 of 2)

## Explainer
A client filling in the questionnaire now sees, above it, the same "Still needed" list the portal shows: what the family still has to answer or send, whose it is, and the firm's reason for a sent-back document. An answer item opens its part of the questionnaire ("Answer these questions"); a document says to send it on the secure link. A long list starts folded so the questionnaire stays in reach, and a file sent on the secure link in another tab leaves the list when the client comes back.

## What and why (the plan, as built)
* Part 1 (expat-ready/xpatready#6419, merged) built the read and the portal view. The Lead's answers on #6419: the family's list goes on `cases.tsx` `ClientPage`, never `questionnaire.tsx` (PL-17, #6405); only Requested and Rejected lines count; forms to sign stay out (CP1-PORTAL-TODO).
* `web/src/runtime/cases.tsx` `FamilyStillNeeded`: `GET /api/runtime/cases/:id/still-needed` under the view key (every questionnaire save refreshes it) and on return to the page (`refetchOnWindowFocus`); `StillNeededList` with an `action` per item. More than 5 items: folded (`FoldOut`, "Still needed: n").
* An answer item's door: the client's questionnaire has parts (`?part=N`), not person tabs (those are the Agent view's), so the link opens the item's own part; N is read from the same `sqr` view the questionnaire shows (same query key, no second fetch), matching the item's section and person (a relative's part `<person>/parent_1` counts as the person's, as `engine/runtime/still-needed.ts` lists it). `?from=` (BK-4c hand-off) is kept.
* `contracts/still-needed.ts`: three new words (Sample, our own). No API change.
* The own link's section on `link-page.tsx` waits for CP1-UPLOAD-STATE (then turns with ADOPT-10): not in this PR.
* Merge of origin/main: one import-only conflict in `cases.tsx` (QA-1075's `SessionRestored` beside this row's imports); both kept.

## Done when; results
* `tsx studio/tests/check_cp1_stillneeded_family_browser.ts 4473 xr_studio_cp1snf` (F1–F3 pass and fail, axe WCAG 2.2 A/AA at 375/1024/1440, no sideways scroll, no page error), isolated copy built from the branch: **10/10, exit 0**.
  * Try 1 (previous session): 7/10. Causes: the answer link pointed at Agent-view tabs the client never sees (fixed: opens `?part=N`); the test's F3 dispatched a non-bubbling `visibilitychange` on `document` (React Query 5 listens on `window`). Try 2: F2's item locator nested wrongly (test only). Try 3: F3 fired inside the read's 2 s stale time (`web/src/lib/api.ts`); the test now waits past it, as a person returning from another tab does. Stop after 3 tries on the same test was respected: each try failed on a different cause.
* Neighbours on the same copy: `check_cp1_stillneeded.ts` 39/39 exit 0; `check_cp1_stillneeded_browser.ts` 18/18 exit 0; `check_pf4ps_portal_browser.ts` 54/0 exit 0.
* typecheck: web `tsc --noEmit` 0 errors.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (366 suites: `contracts/still-needed.ts` is a shared contract), so per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest. `graph.mjs --check` exit 0 (G1 0, G2 0, G4 0, G5 0); `count-any.mjs --against origin/main` exit 0 (413 = base).

## Mutation
Ran: drop the `action` (no door, no "secure link" line). `check_cp1_stillneeded_family_browser.ts` 8/10: F2 pass and F2 fail both FAIL. Restored, 10/10.

## Review rounds
See below.

## Duplicate check
Duplicate check: searched BACKLOG.md, open PRs and main's code for a client-side Still needed list on the questionnaire page; none (part 1 is #6419, merged).

## Docs read
Docs read: none (no new library API; React Query's focus listener read from the pinned @tanstack/query-core 5.101.1 build, `focusManager.js`).

## On the demo
:4400 → act as the client of a family case → Client questionnaire: the Still needed list above the parts; "Answer these questions" opens that part. Cost US$0, live AI off.

## Not in this PR
The own-link section (`link-page.tsx`, after CP1-UPLOAD-STATE); N2 (the firm's time zone for `dayWords`); the founder's answer on the list's length (about 60 items on a fresh family case).

## Questions
None new. Recommendation stands from part 1: keep the fold at more than 5 items until the founder answers on length.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
