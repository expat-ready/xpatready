Title: screens: R1.102 (find box) — QA-876 Fixed: a slow frame no longer pulls focus into the find box

**What and why.** QA-876 (Bug · Minor, rated a fault, not a flake by Lead 31): on a slow frame, the find box took focus back from the field the person had moved to. `focusBox` (`web/src/modules/platform/find/find-box.tsx`) focuses the box at once, then tries again on the next frame (below 768 px the box only shows after the render). When that frame ran late, as on a loaded CI runner or a busy laptop, the second try found focus in another field and pulled it back into the box. That is why `check_qa860_find_slash_tabs` T4 failed twice in #5200's merge-queue batch shard (13).

**Fix (Lead 33's brief).** The next-frame try now takes focus only while focus has not moved on: `document.activeElement` is still the element that had focus when the box opened, or nothing, the page body, the box itself, or the Find button (the phone opener). A field the person chose keeps focus. The first, immediate try is unchanged. Below 768 px the box is hidden until the render, so the first try cannot focus it and the late try is the only one; "where focus was at the open" keeps "/" from a link or button working there (review round 1, Important 1). T4 is not retried or quarantined.

**Plan.** 1. Fix the late try in find-box.tsx (4 lines). 2. Add `tests/check_qa876_narrow_slash.ts` for 390 px (N1, N1s: "/" from a link focuses the box, normal and late frames; N2: with late frames a field the person moved to keeps focus). 3. Prove it with qa's check (frames made 400 ms late on purpose) and T4, each twice on fresh isolated copies. 4. Mark QA-876 Fixed in `qa/BUGS.md`.

Done when: `tests/qa/check_qa876_find_late_frame_focus.ts` L1 and L2 PASS, `tests/check_qa876_narrow_slash.ts` N1, N1s and N2 PASS, and `tests/check_qa860_find_slash_tabs.ts` T4 PASS, each twice on fresh isolated copies; QA-876 marked Fixed in qa/BUGS.md; pr-suites and ci green. Stop after 3 tries on any one step.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (QA-876, find-box; #5263 and #5221 touch no find file), main's code (find-box.tsx) and qa/BUGS.md; none (QA-876 itself is the only row).

Mutation: with the fix taken out (find-box.tsx stashed, web bundle rebuilt with `web-fresh.sh build`), check_qa876 L2 FAIL `{"inFieldAfter":false,"inBoxAfter":true}`, exit 1; with the fix, PASS. Round 1's guard (d660d31807, without "where focus was at the open"): `check_qa876_narrow_slash.ts` N1 and N1s FAIL `{"tag":"A","find":false}`, exit 1; with the final guard, PASS.

**Checks and results** (isolated copies `screens_qa876` on :4476, PLATFORM_IDENTITY=local, each started fresh and stopped in the same command; never :4400):
On the final code, twice, each on a fresh copy (no FAIL line in either run):
* `check_qa876_find_late_frame_focus.ts`: L1 PASS, L2 PASS, both runs.
* `check_qa876_narrow_slash.ts` (new): N1, N1s, N2 PASS, both runs; also `run-suites.sh --only "check_qa876_narrow_slash.ts check_qa860_find_slash_tabs.ts"` 3/3 and 6/6, exit 0 (its usage line is read by run-suites).
* `check_qa860_find_slash_tabs.ts`: T4 PASS, no page error, both runs (T1-T3s PASS too).
* `check_pf30s_find_box_browser.ts`: 95/98 both runs, only the 3 F12 placeholder lines (below).
* `run-suites.sh --changed origin/main..HEAD` selects every browser suite (find-box.tsx is in the shell around every page), so by the skill's rule I ran the find box's own suites and leave the rest to the PR's check: `check_pf30s_find_box_browser.ts` 95/98, exit 1, the 3 FAILs all F12 "placeholder is not cut off" at 768/850/1024 px, and the same 3 FAIL on origin/main's find-box.tsx (95/98, exit 1), so they are this container's fonts, not this change (every focus line, phone Find button included, PASS); `qa/check_qa860_find_slash_after_nav.ts` 3/3, exit 0; journey `j_102.ts` 20/20, exit 0.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0); `count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0.

**Found on the way (pre-existing, not fixed here):** `studio/tools/web-fresh.sh build` takes the source fingerprint before vite reads the files, so an edit made during a build (here: during `lane.sh setup`) gives a bundle with the new code under the old stamp; `ensure` then serves the new code for the old sources. It made my first "fix taken out" run pass falsely; a forced `web-fresh.sh build` showed the real FAIL. Recommendation: stamp again after the build and keep the stamp only when both match (a row for the tooling owner).

**On the demo:** any staff page at :4400 (Home): press "/" (the find box takes focus), Escape, click another text field and type "/": the "/" stays there and focus stays in that field. Below 768 px: Tab to a link, press "/": the bar opens with the cursor in it. Nothing else looks different.

Screenshots: none (no visible change; focus only).
Card: web-shell's row file `web/src/MODULE.rows/QA-876.md` names the new test (P-712).
Docs read: none (no new library API; `document.activeElement` and `requestAnimationFrame` are the DOM's own).
Explainer: the find box's second focus try waits for the next frame; if the person moved to another field meanwhile, it now leaves them there.
Cost: US$0, live AI off. Context share: small.

**Review:** round 1 on d660d31807 (Opus screen-reviewer, breaker pass folded in): Changes, 1 Important (below 768 px "/" from a link or button opened the bar unfocused), fixed in this head with the new check failing first; 1 Pre-existing (with 400 ms late frames, a Find button click at 390 px loses focus to the page as the button hides, and the wrapper's onBlur closes the bar again; same on origin/main, normal frames pass; for a later row). Round 2 on 71237d67f9 (diff since d660d31807): **Approve**, 0 Important; the reviewer's own 390 px script (link, button, field moved to, Safari-like Find tap; normal and late frames) passes. Gate line: `Reviewer: Approve 71237d67f9bb91e77ccf4f8ca0e0ec2774834409`; commits after it add only `qa/reviews/` records.

**Questions for the tech lead:**
1. Two minor focus leftovers at phone width with late frames, both outside QA-876's rule: (a) round 1's Pre-existing above (Find click, bar closes again); (b) "/" and then a move to another field before the frame: that field keeps focus as intended, but the bar across the header stays shown, since the box never took focus and its close-on-leave never runs. Recommendation: one Minor bug row for the screens lane (close the bar when the late try declines; keep the bar open when focus leaves to the page as the Find button hides), not in this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRqFwK9E7JtRmxanSU
