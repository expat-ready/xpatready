Title: screens: R1.102 (find box) — QA-876 Fixed: a slow frame no longer pulls focus into the find box

**What and why.** QA-876 (Bug · Minor, rated a fault, not a flake by Lead 31): on a slow frame, the find box took focus back from the field the person had moved to. `focusBox` (`web/src/modules/platform/find/find-box.tsx`) focuses the box at once, then tries again on the next frame (below 768 px the box only shows after the render). When that frame ran late, as on a loaded CI runner or a busy laptop, the second try found focus in another field and pulled it back into the box. That is why `check_qa860_find_slash_tabs` T4 failed twice in #5200's merge-queue batch shard (13).

**Fix (Lead 33's brief).** The next-frame try now takes focus only while focus has not moved on: `document.activeElement` is nothing, the page body, the box itself, or the Find button (the phone opener). A field the person chose keeps focus. The first, immediate try is unchanged, so "/" and the Find button still focus the box at once. T4 is not retried or quarantined.

**Plan.** 1. Fix the late try in find-box.tsx (4 lines). 2. Prove it with qa's check (frames made 400 ms late on purpose) and T4, each twice on fresh isolated copies. 3. Mark QA-876 Fixed in `qa/BUGS.md`.

Done when: `tests/qa/check_qa876_find_late_frame_focus.ts` L1 and L2 PASS and `tests/check_qa860_find_slash_tabs.ts` T4 PASS, each twice on fresh isolated copies; QA-876 marked Fixed in qa/BUGS.md; pr-suites and ci green. Stop after 3 tries on any one step.

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PRs (QA-876, find-box; #5263 and #5221 touch no find file), main's code (find-box.tsx) and qa/BUGS.md; none (QA-876 itself is the only row).

Mutation: with the fix taken out (find-box.tsx stashed, web bundle rebuilt with `web-fresh.sh build`), check_qa876 L2 FAIL `{"inFieldAfter":false,"inBoxAfter":true}`, exit 1; with the fix, PASS.

**Checks and results** (isolated copies `screens_qa876` on :4476, PLATFORM_IDENTITY=local, each started fresh and stopped in the same command; never :4400):
* `check_qa876_find_late_frame_focus.ts`: run 1 L1 PASS, L2 PASS, exit 0; run 2 L1 PASS, L2 PASS, exit 0.
* `check_qa860_find_slash_tabs.ts`: run 1 T1, T2, T3, T3s, T4 PASS, no page error, exit 0; run 2 the same, exit 0.
* `run-suites.sh --changed origin/main..HEAD` selects every browser suite (find-box.tsx is in the shell around every page), so by the skill's rule I ran the find box's own suites and leave the rest to the PR's check: `check_pf30s_find_box_browser.ts` 95/98, exit 1, the 3 FAILs all F12 "placeholder is not cut off" at 768/850/1024 px, and the same 3 FAIL on origin/main's find-box.tsx (95/98, exit 1), so they are this container's fonts, not this change (every focus line, phone Find button included, PASS); `qa/check_qa860_find_slash_after_nav.ts` 3/3, exit 0; journey `j_102.ts` 20/20, exit 0.
* `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0); `count-any.mjs --against origin/main`: 413 at base, 413 now, exit 0.

**Found on the way (pre-existing, not fixed here):** `studio/tools/web-fresh.sh build` takes the source fingerprint before vite reads the files, so an edit made during a build (here: during `lane.sh setup`) gives a bundle with the new code under the old stamp; `ensure` then serves the new code for the old sources. It made my first "fix taken out" run pass falsely; a forced `web-fresh.sh build` showed the real FAIL. Recommendation: stamp again after the build and keep the stamp only when both match (a row for the tooling owner).

**On the demo:** any staff page at :4400 (Home): press "/" (the find box takes focus), Escape, click another text field and type "/": the "/" stays there and focus stays in that field. Nothing else looks different.

Screenshots: none (no visible change; focus only).
Card unchanged: no entry point, invariant, table or test of web-shell's card changes.
Docs read: none (no new library API; `document.activeElement` and `requestAnimationFrame` are the DOM's own).
Explainer: the find box's second focus try waits for the next frame; if the person moved to another field meanwhile, it now leaves them there.
Cost: US$0, live AI off. Context share: small.

**Questions:** none.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiRqFwK9E7JtRmxanSU
