# Review: PF120-K-FLAKE (the channel tab's arrow key moves focus at once, not on the next frame)

Commit 9b59b259988ab75e13531e7ff235f1c9324e0be4 (branch claude/funny-einstein-etuhvp) against origin/main. Round 1, small fix PR.
Scope, on the tech lead's order: is the root cause right and is the fix complete. This is not a full screen review.
Run on my own copy (kfrev, :4835, live AI off, US$0) from a detached worktree. The copy is stopped and the worktree removed.

**Summary: 0 Important, 1 Nit, 1 Pre-existing.** This is a fix PR, and it fixes the **root cause**, not only the symptom.

## Is that the real cause? Yes, reproduced
* **The old code.** I took the fix out of the scratch worktree and rebuilt the copy. The old handler was
  `go(); requestAnimationFrame(() => focus())`. The check failed in **2 of 2 runs (39/40)**. Every flag was true and the saved
  WhatsApp bodies were **"Hello "** and **"Hello {{ client_nam"**. That is the same symptom as CI batches 47711202618 and 47720057278.
* **How it happens.** In K, `onWa` waits on `aria-selected`, and that attribute changes before the frame runs. `focusOn` then
  Tabs from the Email tab, which still has focus. It reaches the WhatsApp tab (now tabindex 0) and then the message. The late
  frame then calls `.focus()` on the WhatsApp tab and takes focus out of the message part-way through `keyboard.type`. The rest
  of the text goes to the tab, so the save holds a cut body. The builder's account matches what I saw.
* **The fix** (template-page.tsx:182) on the same copy: **3 of 3 runs at 40/40**. That includes the K walk with every frame 30 ms late,
  "Escape gives focus back" and "no page error".

## Is the synchronous focus correct? Yes
* **Every tab is always in the page.** `tabs.map` (template-page.tsx:210) draws every tab with a stable `key`, so the target exists when
  the key is pressed. `e.currentTarget` is the tablist (the `onKeyDown` is on it), and the `querySelector` inside it is scoped correctly.
  `.focus()` on a button with tabindex -1 works.
* **Checked on the copy with a probe, then deleted.** After ArrowRight, focus is on `tpl-tab-WHATSAPP` with `aria-selected=true` and
  `tabindex=0`, the Email tab has `-1/false`, and the address has `?channel=WHATSAPP`. ArrowLeft and ArrowLeft again wrap
  Email → WhatsApp, and two ArrowRight presses come back to the same tab. The roving tabindex and `aria-selected` follow the focus.
* **When the WhatsApp tab takes focus, its `aria-selected` is still "false".** The focusin record showed `tpl-tab-WHATSAPP:false`,
  because React applies the `setParams` change at the end of the key event. It is "true" in the same task, before the next frame.
  Chrome builds its accessibility tree after layout, so a screen reader should get the final state. I did not test with a real
  screen reader. This is not a finding. If it ever matters, use `flushSync(() => go(...))` and then focus.

## Does the slowed-frame guard hide or break anything else in K? No
* **Nothing else in K broke.** With every frame 30 ms late, the Radix dialog opens, Escape closes it and focus returns to `[data-test-open]`
  (that check passed in every run). Both axe passes (the list and the workspace at 1024) are clean, and there was no page error.
* **The guard is limited.** It is installed only on the `pk` context (`fresh()` makes a new context), so the other cases still run at
  normal speed. It catches the old code here 2 of 2 times, as the builder said (39/40). It is still a timing test: the builder found
  that a delay of 80 ms or more lets the old code pass, so a much slower runner could miss a later regression of the same kind.
  The fix does not depend on timing, so this is acceptable.

## Findings
1. **Nit: the stand-in for requestAnimationFrame does not act like the real one** (bug class: test double unfaithful).
   check_pf120_templates_browser.ts:367: the stand-in returns `0` and leaves `cancelAnimationFrame` as it was. A frame that the
   app or a library cancels still runs, and the built bundle calls `cancelAnimationFrame` 5 times (Radix among them). K passes today,
   but the double changes behaviour beyond "late". Fix: keep a map of ids, return the timer id, and replace
   `cancelAnimationFrame` so it clears the timer.
2. **Pre-existing: `insert()` has the same kind of deferred-focus race** (bug class: deferred focus races input).
   template-page.tsx:175: `requestAnimationFrame(() => { el.focus(); el.setSelectionRange(...) })` runs after the "insert a field" button
   is pressed. A late frame leaves focus on the button. A keyboard person's next Enter or Space adds the field again, and characters
   typed before the frame are lost. The cursor is also placed at the old position `at` after text typed in the meantime. The risk is
   lower than the tab bug, because focus goes to where the person is heading. It still is not certain. Unlike the tab, it cannot simply
   be made synchronous, because the cursor has to be set after the controlled value renders. Fix for a later row: `flushSync(() =>
   setText(...))`, then focus and set the cursor in the same handler, or put the cursor change in a `useLayoutEffect`. Not for this PR.

## Questions (work this PR leaves out, P-582: name left-out work)
* **No test presses the insert-a-field buttons.** No check in `studio/tests/` presses `[data-insert-field]`, so the race in finding 2 would
  go unseen. Add a keyboard walk under the same slowed-frame guard when that row is taken.
* **The same pattern is common.** About 119 `requestAnimationFrame(() => … focus …)` calls in `studio/web/src` belong to the same bug
  class. Most of them follow a dialog or navigation, not typing that is in progress. A sweep row could rank them by whether input
  can follow the call straight away.

## Journey test (reviewer role, limited to this change)
I walked one journey: a content publisher, keyboard only at 1024 px, from the list to the template, to the WhatsApp tab, typing the
message, then Save draft. It ran as the automated K walk (3 of 3 passes) plus the probe above. Data: the WhatsApp/en draft row holds
exactly the typed body on the fixed copy and a cut body on the old one (plat_template_draft). I did not run a headed walk by hand or
the full journey set: the order was to look at the cause and the fix only.

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The draft is saved with the full body in 3 of 3 runs |
| Next step obvious | 1 | The arrow key moves to the tab and Tab moves on to the message (APG tabs with automatic activation) |
| Plain words | 1 | No wording changed |
| Feedback and state | 1 | "Saved" notice shown; aria-selected, tabindex and the address follow the focus |
| Correct data | 1 | Database row equals the typed text |
| Error recovery | ½ | Not exercised by this change |
| Accessibility and screen sizes | 1 | Keyboard-only walk at 1024; axe clean at two points; focus returns after Escape |
| Speed | ½ | The fix removes a wait of one frame; not measured against budgets |
| Visual quality | ½ | No visual change; screenshots not reviewed |
| Trust and sources | ½ | Not touched by this change |

**Journey score: 8/10 (pass, no 0).** The ½ scores are rows this change does not touch, not defects.

## What I could not check
A real screen reader (the `aria-selected` timing above), CI's chrome-headless-shell itself, and the full screen-review scorecard
(BIC-01 to BIC-20, D1 to D20) and graph pass, which were out of scope on the tech lead's order.

Verdict: Approve 9b59b259988ab75e13531e7ff235f1c9324e0be4
