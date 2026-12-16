**What and why.** Lead 45's row: the nightly of 7 Dec (run 47732223162) is red on `check_fo4p2b_prospect_activity_browser.ts`, case "PA6 pass: after a save, focus is back in the note box and a polite line says so", on both tries. This PR fixes the cause in the product: the note box gets focus at once after a save.

Retry fix: check_fo4p2b_prospect_activity_browser.ts

**Root cause.** The note save's `onSuccess` (`web/src/modules/front-office/sales/prospect-activity.tsx`) did `await refresh(); requestAnimationFrame(() => noteBox.focus())`. The new note line appears as soon as the timeline refetch draws, before `refresh()` resolves and before that frame runs, and PA6 reads focus at that moment. If CI draws a frame late, focus is not back yet and PA6 fails.
* **Reproduced:** with every `requestAnimationFrame` 30 ms or 100 ms late, PA6 fails (29/30) on current main.
* **When it started:** the 6 Dec 01:47 nightly passed (47594909044, on 80e9147a9e); so did the 5 Dec nightlies. The 7 Dec one failed (e7b743b480).

**Which 6 Dec merge: not settled. Here is why.** The same late-frame run fails PA6 the same way on 80e9147a9e, the last green nightly's commit. So the race predates all four named merges (FO-3s6, PF-120 3b, FO-12s-f1, R1.54). With no delay, focus is already in the box when the line shows on both commits (12–18 ms; read true at once), so a local bisect cannot tell the merges apart. Checked and ruled out as a direct cause:
* PF-120 3b and FO-3s6 touch neither this page nor its refresh.
* R1.54 (4e5b410595) only adds `walks-boldsign.yml`.
* FO-12s (4021e1d77c) adds `FollowUpsSection` to the prospect page; its query uses its own key (`["fo","automation",…]`), not the keys `refresh()` waits for.
* The one dependency moved in the window, react-router-dom 7.18.2 → 7.18.7 (dc21f43169), changes render timing at most. I cannot prove it is the cause.

I stopped looking for the merge after three attempts: a bisect on the old commit, a timing comparison, and a read of the FO-12s code.

**The fix.** Focus moves at once in `onSuccess`, before the refresh. The box is always drawn and never disabled, so it waits for neither the refetch nor a frame. "Note added." and break m7 (only the words that were sent are cleared) are unchanged. The check's browser context now runs with every frame 30 ms late (`requestAnimationFrame` and `cancelAnimationFrame` replaced), so focus left to a frame fails PA6 on any machine.

Duplicate check: open PRs searched for "fo4p2b", "PA6", "prospect-activity", "retry fix": none; qa/BUGS.md: none.

Done when: `tests/check_fo4p2b_prospect_activity_browser.ts` passes 10 of 10 on a fresh isolated copy built from this branch, with every frame 30 ms late, and an Opus reviewer approves. Fail test: the same check on the old code fails PA6. Stop after 3 tries on any failing step and report the exact error on the PR.

**Checks (local, isolated copies, live AI off, `PLATFORM_SAMPLE_SEED=on`)**
* Old code (80e9147a9e worktree, copy `fo4old` :4841) with the new check: **exit 1, 29/30**, PA6 FAIL.
* Fix, fresh copy `fo4new` :4842: **10/10 runs exit 0, 30/30 each**.
* Before the fix, current main without the delay passed 3/3, which is why it never failed locally.
* `web`: `tsc --noEmit` exit 0; eslint on prospect-activity.tsx exit 0.
* `run-suites.sh`: not run. A change under `web/src/modules` picks every browser suite (as in #5512 and #5586), so I ran only the touched file's suite, 10 times; CI runs the rest.

Card unchanged: web/src/MODULE.md (no entry point, invariant, table or test added).
Mutation: the old code fails PA6 with the frames late (29/30). The fix passes 10/10.
Explainer: N/A (a focus timing fix in one section; no new behaviour).
Docs read: none (no new library API: DOM `focus()`, Playwright `addInitScript`).
On the demo: http://localhost:4400/front-office/prospects/<id>: add a note, and the cursor is back in the box at once.
Cost: US$0 (no model call, live AI off).

**Review (Opus reviewer, on 8491502b3a):** Approve: 0 Important, 1 Nit, 1 Pre-existing; journey 8.5/10. Report: `product/qa/reviews/claude-screens-fo4p2b-focus.review.md`.
* **The reviewer's own runs:**
  * the fix with the delay: 30/30 three times;
  * the old focus code put back, with the delay: 29/30 three times;
  * the old code **without** the delay: PA6 failed once in 3 on its machine. So the race was live on main, not only in CI.
* **Checked by the reviewer:** "Note added.", break m7 (typing during a slow save is kept), and focus staying inside an open Log a call dialog.
* **Nit, open:** the test's `cancelAnimationFrame` stand-in does not cancel exactly (fix in the report). It caused no failure in 9 runs.
* **Pre-existing, open:** no case clicks "Show all N lines" or checks focus after a call is logged.

Reviewer: Approve 8491502b3a468f4fdd4e96b827fa1071c4ccc72c

(The line names the reviewed code commit. Every commit after 8491502b3a is records only: this body file and the review report.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovaBokv6PjawbJesUu
