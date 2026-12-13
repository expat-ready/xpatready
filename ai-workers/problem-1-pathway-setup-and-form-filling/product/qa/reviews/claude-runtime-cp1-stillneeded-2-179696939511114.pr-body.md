Title: runtime: CP1-STILLNEEDED (R1.101) — Still needed: the family's list on the client's questionnaire page (part 2 of 2)

## Explainer
A client on the questionnaire's overview now sees, after its parts, the same "Still needed" list the portal shows: what the family still has to answer or send, whose it is, and the firm's reason for a sent-back document. An answer item opens its part of the questionnaire ("Answer these questions"); a document says to send it on the secure link. A long list starts folded, an opened part shows alone at the top of the screen, and a file sent on the secure link in another tab leaves the list when the client comes back.

## What and why (the plan, as built)
* Part 1 (expat-ready/xpatready#6419, merged) built the read and the portal view. The Lead's answers on #6419: the family's list goes on `cases.tsx` `ClientPage`, never `questionnaire.tsx` (PL-17, #6405); only Requested and Rejected lines count; forms to sign stay out (CP1-PORTAL-TODO).
* `web/src/runtime/cases.tsx` `FamilyStillNeeded`: `GET /api/runtime/cases/:id/still-needed` under the view key (every questionnaire save refreshes it) and on return to the page (`refetchOnWindowFocus`); `StillNeededList` with an `action` per item. More than 5 items: folded (`FoldOut`, "Still needed: n").
* An answer item's door: the client's questionnaire has parts (`?part=N`), not person tabs (those are the Agent view's), so the link opens the item's own part; N is read from the same `sqr` view the questionnaire shows (same query key, no second fetch), matching the item's section and person (a relative's part `<person>/parent_1` counts as the person's, as `engine/runtime/still-needed.ts` lists it). `?from=` (BK-4c hand-off) is kept.
* `contracts/still-needed.ts`: three new words (Sample, our own). No API change.
* The own link's section on `link-page.tsx` waits for CP1-UPLOAD-STATE (then turns with ADOPT-10): not in this PR.
* Review round 1 (#6434, head 0e18499): the list shows on the overview only, in the questionnaire's column, after it (the page's title first); an answer item finds its part by person **and part title** (the engine's item key `answer:<person>|<title>`), so a father's item no longer opens his mother's part; an item whose part the page has not read yet re-reads the view and meanwhile says "Answer this in the questionnaire above." (a fourth Sample word); each link's name carries the person and item for screen readers.
* Merge of origin/main: one import-only conflict in `cases.tsx` (QA-1075's `SessionRestored` beside this row's imports); both kept.

## Done when; results
* `tsx studio/tests/check_cp1_stillneeded_family_browser.ts 4473 xr_studio_cp1snf` (F1–F3 pass and fail, title first and list in the column, part on screen with the list gone, every answer item its own part and the father's case, axe WCAG 2.2 A/AA at 375/1024/1440, no sideways scroll, no page error), isolated copy built from the branch: **13/13, exit 0** (round 2; round 1 head: 10/10).
  * Try 1 (previous session): 7/10. Causes: the answer link pointed at Agent-view tabs the client never sees (fixed: opens `?part=N`); the test's F3 dispatched a non-bubbling `visibilitychange` on `document` (React Query 5 listens on `window`). Try 2: F2's item locator nested wrongly (test only). Try 3: F3 fired inside the read's 2 s stale time (`web/src/lib/api.ts`); the test now waits past it, as a person returning from another tab does. Stop after 3 tries on the same test was respected: each try failed on a different cause.
* Neighbours on the same copy: `check_cp1_stillneeded.ts` 39/39 exit 0; `check_cp1_stillneeded_browser.ts` 18/18 exit 0; `check_pf4ps_portal_browser.ts` 54/0 exit 0.
* **Re-run, 11 Dec (fresh cloud session after the account switch), head 268fcd21b7:** `cloud-setup.sh` exit 0 (PostgreSQL up), then each check on its own fresh isolated copy built from the branch, started and stopped in the same command, live AI off: `check_cp1_stillneeded_family_browser.ts` **13/13, exit 0**; part-1 pack `check_cp1_stillneeded.ts` **39/39, exit 0** and `check_cp1_stillneeded_browser.ts` **18/18, exit 0**; `check_pf4ps_portal_browser.ts` **54 passed, 0 failed, exit 0**; journey `journeys/j_62.ts` **21/21, exit 0** (unchanged). First try each; no fix needed.
* **Batch fix, 12 Dec** (cloud, `cloud-setup.sh` exit 0, each on its own fresh isolated copy built from the branch, live AI off): `check_cp1_stillneeded_family_browser.ts` **14/14, exit 0** (old `cases.tsx`: 13/14, F4 FAIL); `check_runtime_r1c.cjs` **143/143, exit 0**; `check_cp1_stillneeded.ts` **39/39, exit 0**; `check_cp1_stillneeded_browser.ts` **18/18, exit 0**.
* typecheck: web `tsc --noEmit` 0 errors (re-run 12 Dec: 0).
* `run-suites.sh --changed origin/main..HEAD` selects ALL (366 suites: `contracts/still-needed.ts` is a shared contract), so per `/next` §4 only the touched files' suites ran here (above); the PR's GitHub check runs the rest. `graph.mjs --check` exit 0 (G1 0, G2 0, G4 0, G5 0); `count-any.mjs --against origin/main` exit 0 (413 = base).

## Batch failures covered
Batch failures covered (merge-queue batch #6488, run 48814443159, main 6944721; fix lane, 12 Dec, P-502):
* `shard (17)`, `check_runtime_r1c.cjs` "review M2 pass: after \"None apply\" the focus is on \"Entries apply after all\"": **ours, fixed.** Cause: `FamilyStillNeeded` stayed mounted on a part, so its `still-needed` read sat under the view key there; `NoneApply` keeps `busy` until `invalidateQueries` has awaited every read under that key, and `Button` is `disabled={disabled || busy}` (`components/ui/controls.tsx:38`). When `still-needed` answered after the questionnaire, the "Entries apply after all" button mounted disabled and `focus()` did nothing (focus on `<body>`). Evidence: a probe on this branch with `still-needed` delayed 1.5 s kept the focus on `<body>` for 3 s (the CI failure); with the fix, same delay, the focus is on the button at 144 ms and no `still-needed` read is made on the part. Fix: `cases.tsx` mounts the list (`FamilyStillNeededList`) only when no `?part` is on the address. Fail test: F4 in `check_cp1_stillneeded_family_browser.ts`, **FAIL on the old code** (`{"questionnaire":1,"stillNeeded":1}`), pass with the fix.
* `shard (10)`, `check_sa1_country_browser.ts` "SA1 B3 pass (break F6): after activating, the focus is on the page's heading": **not ours.** The same line failed in batch #6485 (run 48800021703, #6442 on #6457 and #6470, same main 6944721), which does not hold #6434; this PR touches no console or country code.
* `ci`: red only because of the two shards above.
* Passed only on retry (not a failure): `check_fo3s2_google_adapter.ts` DW1 (calendar adapter state), not touched here.

## Mutation
Ran: drop the `action` (no door, no "secure link" line): 8/10, F2 pass and F2 fail both FAIL. Round 2: match the part on section only (round 1's code): 11/13, "no two answer items open the same part" FAIL (83 distinct of 85) and "a father's item opens the father's part" FAIL (opened the mother's). Restored, 13/13. Batch fix: the old `cases.tsx` (list mounted on a part) fails F4; restored, 14/14.

## Review rounds
Round 1 on 0e1849989337f96084727126cc5ac7a03b2b5051: reviewer Changes (7/10; `screens/cp1-stillneeded/review.md`), breaker Changes (`screens/cp1-stillneeded/break-report.md`). Answers:
* I1 / M1 father opens mother's part: fixed in round 2 (title match), fail tests F2 "no two items open the same part" and "a father's item opens the father's part".
* I2 / M2 part off-screen: fixed, list on the overview only; F2 checks the part's heading is on screen and the list gone.
* I3 / m2 heading order and column: fixed by placing the list after the questionnaire in its column (F1 checks the first heading is the h1 and width ≤ 640 px). The list sits after the parts, not above them: above would need a slot in `questionnaire.tsx`, which the Lead ruled out on #6419 (PL-17). Question below.
* m1 new person no link: fixed (view re-read, fallback words). m3 identical link names: fixed (sr-only person and item). Nit 4 (summary then same heading) and Nit 5 ("Still needed: 91" wording): left, the list's length and words wait on the founder's answer. Pre-existing 6 (`/api/demo/status` 403 on isolated copies): not this PR.

Round 2 on 630856524e223fa10442daca5f23cf231fd27085 (diff since 0e18499, P-277): reviewer **Approve** (0 Important, 1 Nit; journey 9.5/10), breaker **Approve** (0 Blocker/Major). Every round-1 finding fixed or resolved. Left as Minors (follow-ups, not this PR):
* Nit: the part title is read from the item id (`answer:<person>|<title>`); carrying the title in `opens` is the later fix (part 1's contract); F2's "no two items open the same part" catches a break.
* m4: browser Back returns to the overview at the top with the fold closed; with the list after the parts that is about 5,000 px from it.
* m5: on a fresh family case the sent-back document with the firm's reason is the last thing on the page (fold at y≈5,130 of 5,213 at 1440 px). Both m4 and m5 go away with the slot in the question below.

## Duplicate check
Duplicate check: searched BACKLOG.md, open PRs and main's code for a client-side Still needed list on the questionnaire page; none (part 1 is #6419, merged).

## Docs read
Docs read: none (no new library API; React Query's focus listener read from the pinned @tanstack/query-core 5.101.1 build, `focusManager.js`).

## On the demo
:4400 → act as the client of a family case → Client questionnaire: the Still needed list after the parts; "Answer these questions" opens that part. Cost US$0, live AI off.

## Not in this PR
The own-link section (`link-page.tsx`, after CP1-UPLOAD-STATE); N2 (the firm's time zone for `dayWords`); the founder's answer on the list's length (about 60 items on a fresh family case).

## Questions
Question for the tech lead: the list now follows the parts on the overview (page title first, BIC-20). Recommendation: allow a small slot in `Sqr`'s overview (`questionnaire.tsx`) to draw it right after the title and progress bar, where a sent-back document is seen first; a follow-up row, not this PR. Recommendation stands from part 1: keep the fold at more than 5 items until the founder answers on length.

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)

