# Fresh review: PR #5641 (QA-866), head bbd4fc09b4e357f91bcb255b8c0eb58cc0e797f9

Base cea92632c. I read the whole diff. I did not run the app, as the brief asked.

0 Important, 0 Nit, 0 Pre-existing

## (1) Last commit 096d787b56..bbd4fc09b4: test-only, behaviour-neutral
* `tests/check_qa866_upload_menu_focus.ts:63-64`: the old `for … of [..] as const` loop registered one closure per event. The new code registers one shared closure, `done`, on `requestfinished` and on `requestfailed`. The decrement, the `Math.max(0, …)` floor and the `settled()` call are the same as before. At run time each event still has exactly one listener and does exactly the same work. Only the types change: one literal per `Page.on` call removes TS2769. No other line changed.

## (2) The whole PR still holds
* `web/src/runtime/checklist.tsx:167-170`, `backIfHere`: focus goes back to ⋯ only when `activeElement` is null or `body` (this also covers a removed node), or when it is inside this line's `<li data-line>`.
  - The menus and dialogs render in portals, outside the row. So focus in another line's open menu, in any dialog, or in a field elsewhere stays where it is. That is the QA-866 cause.
  - This line's own menu open when its upload ends: the menu now stays open. Before the fix it closed, so this is an improvement.
* Callers.
  - `run` (:177) is used only by Request. After the item is chosen, Radix puts focus back on the trigger, which sits inside the row, so the hand-back still runs.
  - `follow` (:190): when the session ends, `handle.current` is kept, so no hand-back runs and the sign-in card keeps focus. Unchanged.
  - Dialog closes and the sign-in completion still use the plain `back()`, which is correct: the person is acting on this line there.
* This fixes the root cause (an unconditional focus move from a task that finishes on its own time), not the symptom.
* The check:
  - It holds the first tus PATCH at the network until line 2's menu is open. There are no clock sleeps, and every wait has a named limit. It refuses :4400.
  - `run-suites.sh:239` finds it on its own (`check_*.ts`).
  - The builder reports F1 FAIL when the guard is taken out (4/6). F2 covers the "focus on the page" path (WCAG 2.4.3).
* Records: the BUGS.md QA-866 row keeps qa's text, and the runtime addition matches the code. The 401 part is "closed as not reproduced (Lead 46)", with a condition for reopening it. No personal names. The judgement rules (§9) that apply hold: 12 (every file belongs to the row) and 92 (the cause is proven by a deterministic check).
* Earlier rounds: their Nits are records only, and this commit leaves them as they were. The j_70 walk on GitHub (run 47764148116) was green on 096d787b56. The app code has not changed since (`git diff 096d787b56..bbd4fc09b4` touches only the test).

Reviewer: Approve bbd4fc09b4e357f91bcb255b8c0eb58cc0e797f9
