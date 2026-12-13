# Review: QA930-FOCUS-REST, card payments: Check again and Cancel move focus after the render, and the check waits on focus

**1 Important, 2 Nit, 0 Pre-existing**

Reviewer round 1, 13 Dec 2026, on the exact commit `150cc924e2a0f7070a39123b8e12badc7e5e7e7a`. Scope is `git diff 3338810a48..150cc924e2` only: two files, `web/src/modules/client-money/settings/card-payments/section.tsx` (+5 −4) and `tests/check_fo7s2_card_browser.ts` (+25 −16). The later commit 9fa99046ad adds only the PR body (records). I did not build this. This is not a risky PR (REVIEW.md §5).

Root cause or symptom:
* Check again: **root cause.** Focus now lands in the same commit as the checked line.
* Cancel/Escape: **a regression** (finding 1).

## Done when, word for word (from the start message)
| Clause | Met? | Evidence |
|---|---|---|
| "3 runs in a row pass on an isolated copy" | Met | My copy rev930 on :4771 (live AI off, `PLATFORM_IDENTITY=local`, started and stopped for each run): run 1, 2 and 3 each 57/57, exit 0. The proxy refused `connect.fake-rail.example` once. That is the check's own fake Stripe host, so the refusal is expected |
| "no fixed sleep or silent .catch left in that section (grep in the PR)" | Met | At 150cc924e2 the grep finds only `:84` (300 ms before axe), `:160` (a Tab-loop probe), `:186/:203` (300 ms of scenario timing), `:188/:204` (9 s windows that check nothing is sent) and `:301` (failure screenshots). No focus read follows a sleep, and no `.catch` follows a wait. `section.tsx` has 0 `requestAnimationFrame` |
| Row intent: "Move them to #6762's pattern" | Met for Check again; **not met for Cancel** | Finding 1 |

## My walk (`/tmp/claude-0/s/613448518487/scratchpad/walk/walk-final.mts`, 1024 px, keyboard)
Each row is 20 tries, run first with motion and then with `reducedMotion: reduce` (same result both ways). For the base run I swapped `section.tsx` temporarily and restored it with `git checkout`. The working tree is clean.

| | Check again: focus on the words when the checked line shows | Cancel/Escape on "Confirm it's you": focus back on Connect within 3 s |
|---|---|---|
| base 3338810a48, CPU 1x / 4x | 0/20 / 2-8/20 (a frame late) | 20/20 / 20/20 |
| **head 150cc924e2**, CPU 1x / 4x | **20/20 / 20/20** | **0/20 / 0/20** (focus on `<body>`) |

## Findings
1. **Important: Cancel and Escape on "Confirm it's you" now drop focus to the page (a focus regression, and a claim the tests do not prove).**
   * Where: `section.tsx:85`. `closeAsk` now sets `refocus` in the same batch as `setAsk(null)`, so the layout effect at `:74` focuses the Connect button while the dialog's focus trap is still mounted.
   * What happens: Radix pulls focus back inside the dialog. The dialog then unmounts, and focus falls to `<body>`. Radix does not return it, because our `Dialog` (`components/ui/controls.tsx:96`) passes no `returnFocus`, and Radix's own close focus goes to a trigger this dialog does not have.
   * Why it slipped through: the PR body's "Radix returns focus to the opener" does not hold. Its mutation passed only because the check's single Cancel line (`check_fo7s2_card_browser.ts:194-196`, the break round 2 m8 path) is rescued by the remount refocus (`refocusAt`, `section.tsx:83`) after the slow sign-in lands. A plain Cancel or Escape has no test.
   * Before and after: 20/20 on base and 0/20 on head, as in the walk table. It breaks review m2 and break m5's rule, "focus never drops to the page" (WCAG 2.4.3 Focus Order).
   * Fix:
     * First add the failing test: open "Confirm it's you" with no slow sign-in, press Cancel and assert `focusedOn(ps, "[data-card-step]", { ms: 3_000 })`; then do the same with Escape. Both fail on 150cc924e2.
     * Then move focus after the dialog is gone. Either pass `returnFocus={() => button.current}` through `ConfirmItsYou` to `Dialog`, which is the house's own close-focus hook (a shared file: say so in the PR, or ask the Lead to widen "Touch"), or keep `closeAsk`'s `requestAnimationFrame`. Cancel and Escape are discrete events, so that render is flushed before the frame, and it measured 20/20.
     * Then fix the comment at `section.tsx:73`.
2. **Nit: the same timeout handler is copied inline (duplication).** `check_fo7s2_card_browser.ts:208` repeats `.then(() => true, (e) => { if (e.name === "TimeoutError") return false; throw e; })` a fourth time (see also `:65`, `:68`, `:70`). Fix: one `untilTimeout(promise)` helper used by `focusedOnRefusal`, `focusedOn`, `shows` and `:208`.
3. **Nit: the m8 line's wait mixes two conditions in one result (diagnosis).** At `:194`, `focusedOn(…, { tokenNot })` returns false whether the sign-in never landed or focus is wrong. The detail (`focusNow`) shows only the focus. Fix: put the token in the detail too, or wait for the token first (as `:208` does) and then for focus.

## Checked and fine
* `checkAgain` (`:53`): `setChecking(false)` and `setRefocus("words")` commit together. `statusWords` is the same `<p>` before and after `setQueryData`, so focus lands at once (20/20 at 4x CPU). With `q.isError`, `statusWords` is null and `?.focus()` does nothing, as before.
* `shows` and `focusedOn` return false only on `TimeoutError` and rethrow anything else. Each result goes into its `ok` line, so a timeout gives FAIL and exit 1.
* The strict-mode claim holds. Once checked, `[data-card-checked]` reads "Checked with Stripe just now. Clients can pay …". The old non-exact `getByText` matched both elements and always threw, and the silent catch hid it. `{ exact: true }` fixes this.
* The new line at `:208` ("the slow sign-in again still lands after Back") is a real assertion, which is why the count went from 56 to 57. Dropping `waitForLoadState("networkidle").catch` at `:199` is safe because `click()` waits for the menu itself.

## Questions (left-out work, P-582)
* A Cancel/Escape focus line with no slow sign-in belongs in this row (finding 1), not a later one.
* The builder's Q2: the eslint errors at `section.tsx:77` and `:82` are on main too and are not in this diff. They need a Lead row if wanted.

## Journey score
**8.5 / 10, fail (a criterion at 0).** Accessibility is 0 for finding 1 (a keyboard user loses their place on every Cancel). The other nine criteria score 8.5 between them (visual quality ½, carried over). Report: `journey-test-reviewer-qa930-focus-rest-2026-12-13.md`. D1-D20 and BIC are not re-scored, because this PR is focus-only. The last full scores are in `review-fo7s2-p2-fresh.md`.

## Could not check
A real screen reader. CI's shard speed. The builder's CPU 4x full run (I ran my walk at 4x instead).

**Verdict: Changes.** Fix finding 1 with a failing test first. Nits 2-3 are optional.

Reviewer: Changes 150cc924e2a0f7070a39123b8e12badc7e5e7e7a

# Round 2

**0 Important, 0 Nit, 0 Pre-existing**

Reviewer round 2, 13 Dec 2026. Diff only: `git diff 150cc924e2a0f7070a39123b8e12badc7e5e7e7a..6059e05968f4c80d836917f68f8aa0aafbbed293` (REVIEW.md §6). The code files in it are `section.tsx` (+4 −2) and `tests/check_fo7s2_card_browser.ts` (+20 −8). The rest is records, which are skipped (§2). It is still not a risky PR (§5).

## Round-1 findings
| # | Was | Now | Evidence |
|---|---|---|---|
| 1 | Important: Cancel/Escape drops focus to the page | **Fixed (root cause)** | See below |
| 2 | Nit: the timeout handler is copied 4 times | **Fixed** | One `inTime` helper (`check_fo7s2_card_browser.ts:64`), used by `focusedOnRefusal` (`:66-67`), `focusedOn` (`:69`), `newSignIn` (`:71`), `shows` (`:73`) and the M1 line (`:220`). No inline copy is left |
| 3 | Nit: the m8 wait mixes two conditions | **Fixed** | `:206` waits for `newSignIn` first, then for focus. The line's detail at `:208` shows `{ landed, focus }` |

Evidence for finding 1:
* **The fix.** `closeAsk` at `section.tsx:87` moves focus again in a `requestAnimationFrame`, after the dialog's focus trap has let go. That frame is the cause, so this is a root-cause fix.
* **Comments.** The comment at `:73` now names only Check again. The new comment at `:84-85` says why Cancel stays a frame later.
* **Failing test first.** The new loop at `check_fo7s2_card_browser.ts:185-191` presses Enter on Connect from the keyboard, then Cancel or Escape. It asserts focus on `[data-card-step]` within 5 s and `calls === 1`, so the only Connect sent is the refused one.
* **My mutation.** With `closeAsk`'s frame removed, on isolated copy rev930c on :4773, both new lines FAIL with `focus: <body style="">` (57/59). I restored the file.
* **My walk.** Cancel/Escape gives focus on Connect 20/20 at CPU 1x and 20/20 at 4x, with and without reduced motion; it was 0/20 at round 1. Check again still gives 20/20 at both speeds, so the round-1 fix holds.

## Run
My isolated copy rev930b on :4772 (live AI off, `PLATFORM_IDENTITY=local`): **59/59, exit 0**. The proxy refused `connect.fake-rail.example` once; that is the check's own fake host, as in round 1. The screenshots under `build/` that the check rewrote were restored with `git checkout`.

## Checked and fine (in the diff)
* `focusedOn`'s new signature `(p, sel, ms)` matches every call site (`:189`, `:206`).
* `settled = landed && await focusedOn(…)`: if the sign-in never lands, the line fails with `landed: false`, so no wait is skipped silently.
* No new fixed sleep or `.catch` appears in the diff.

## Questions (left-out work, P-582)
* The builder's own question still stands for the tech lead: should close-focus go through `Dialog`'s `returnFocus` (in the shared `step-up.tsx` and `controls.tsx`)? That would retire the frame. It is not needed for this row.

## Journey score
**9.5 / 10, pass.** Accessibility is back to 1. Report: `journey-test-reviewer-qa930-focus-rest-2026-12-13.md`, section "Round 2".

**Verdict: Approve.** No open Important.

Reviewer: Approve 6059e05968f4c80d836917f68f8aa0aafbbed293
