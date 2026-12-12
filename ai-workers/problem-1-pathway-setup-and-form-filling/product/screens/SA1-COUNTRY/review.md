# Review round 1: SA1-COUNTRY focus race (R1.84 pathway set-up: the country record; break F6, focus lost after activating)

Head reviewed: `93cc9bf0842962708bb65ea71a63324a7d4b61ea` (branch `claude/screens-sa1-race`). Diff: `origin/main...93cc9bf0`
(3 files: `countries-page.tsx`, `check_sa1_country_browser.ts`, the PR body). This is a fix PR and not a risky one: no money,
permissions, schema, migration or CI.
The earlier screen review of SA1-COUNTRY (rounds 1 to 3, PR heads 660c2a19, 8c7db36f and 6307a841) is in git history at
commit 9451d52d9d and earlier.

**0 Important, 0 Nit, 0 Pre-existing**

Verdict: **Ship** (Approve). The PR fixes the **root cause**, not just the symptom. Two pieces of code used to move the
focus after activating:
* `onDone` focused the heading in a `requestAnimationFrame`.
* Radix's own focus return, a `setTimeout 0` after the dialog unmounts, sent the focus to `last.current`, which was the
  Activate button.

When the timer ran after the frame, the focus went to the button. The refetch then removed the button, which left the focus
on the body. The fix leaves one owner of the focus: `onDone` points `last.current` at the heading, and the extra focus call
is gone.

## Checked in the code (not taken from the PR body)
* **Radix's focus return goes through our handler.**
  * `@radix-ui/react-focus-scope` 1.1.12, `dist/index.mjs:88-98`: on unmount, a `setTimeout(…, 0)` dispatches
    `focusScope.autoFocusOnUnmount` to `onUnmountAutoFocus`. It falls back to the previously focused element or the body
    only if that handler did not call `preventDefault`.
  * `@radix-ui/react-dialog` 1.1.19, `dist/index.mjs:148-151,218`: `onUnmountAutoFocus` is
    `composeEventHandlers(props.onCloseAutoFocus, …)`, so our handler runs first, and the trigger focus is skipped when we
    prevent the default.
  * `react-use-callback-ref`: the callback is the last one rendered.
  * `web/src/components/ui/controls.tsx:96`: `onCloseAutoFocus` calls `returnFocus?.()`, then `preventDefault()` and
    `el.focus()`.
  * `countries-page.tsx:92`: `returnFocus={() => last.current}` reads the ref when it is called, after `onDone` has set it.

  So pointing `last.current` at the heading is enough. The heading `#countries-title` (`countries-page.tsx:62`) keeps the
  same element while the query refetches: `q.data` is kept, so the page branch does not change.
* **Cancel, Esc and a refused activation still return the focus to Activate.** `onClose` (`:92`) does not touch
  `last.current`, and each opening sets it to the button that opened it (`activate`, `:77`). A refusal leaves the dialog
  open (`send`'s catch). I walked all three with late timers on, using my own scratch script on a fresh copy:
  `cancel -> ACTIVATE`, `escape -> ACTIVATE`, `refused then cancel -> ACTIVATE` (Canada still DRAFT).
* **The new step is a real fail test.**
  * Main's page: the frame focuses the heading at about 16 ms. The delayed Radix timer at about 40 ms focuses the Activate
    button, which is still there because the read is held for 300 ms. When the read returns, the button is removed and the
    focus falls to `BODY`.
  * The step waits for `shownLate`, then 500 ms, so it reads the focus after all of that. The PR's Mutation line agrees
    (3 of 3 `BODY` on main's page).
  * The timer patch is an init script, so it replaces `window.setTimeout` before Radix's bare `setTimeout` is called. The
    300 ms delay is a Node-side `route` that matches only `pathname === "/api/system/countries"`. It is set after the first
    load, so it holds only the read after activating, not the POST to `/countries/CA/activate`.
* **The new step is not flaky by design.** With the fix, the heading is the only target for the focus and it never
  unmounts. `focusOn` waits up to 5 s.
* **Test state.** B4 sets Canada back to Draft before the race step (`:139`). The race step activates it, and the last line
  (`:150`) puts it back to ACTIVE with `seed:sa1_country`, as the migration left it.
* House rules: no names, Sample staff only, port guard kept (`:27`), no new technology.

## What I ran (isolated copy `sa1r` on :4440, never :4400; live AI off; US$0)
* `check_sa1_country_browser.ts 4440 xr_studio_sa1r` on a fresh copy of this head: **16/16, exit 0**. That includes
  `SA1 B3 fail (R1.84 race)` with `focusLate: "countries-title"`, and axe 0 everywhere.
* My Cancel, Esc and refusal script on a second fresh copy (results above). Both copies were stopped and their databases
  dropped.
* I did not repeat the mutation run myself. I traced the losing order from the Radix source above, and it matches the PR's
  3 of 3.

## Journey score (reviewer, the one score for this check)
**8/10, no 0: pass.** See `journey-test-reviewer-2026-12-12.md`. This PR keeps the accessibility row at 1, and it no longer
depends on timing. The other rows are carried over from 11 Dec.

## Questions (left-out work, P-582)
1. Done-when line 3 ("#6469's parts (10) green on a re-run after the merge") can only be proved after the merge. The tech
   lead should check that it is said on #6469.
2. The row asked for a test-only fix. The PR says openly why it deviates, and the evidence supports it: the page itself lost
   the focus. Nothing more is needed, but the row's wording can be updated.

## Could not check
A real screen reader; a visible-browser walk (headless only); the 20-run loops (taken from the PR body, which was run on
e2d19dd40, and that commit's code is identical to this head).

Reviewer: Approve 93cc9bf0842962708bb65ea71a63324a7d4b61ea
