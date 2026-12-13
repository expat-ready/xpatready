# Break report: QA930-CARD-FOCUS (QA-930), Money › Settings › Getting paid › Card payments

Head `b2884a6e6564918c0e1ec51736e54b5c5b7d77ce`, branch `claude/screens-qa930-card-focus`. Change under test:
`prototype/studio/web/src/modules/client-money/settings/card-payments/section.tsx:31,69,73`. In `connect()`'s `finally`, the
`requestAnimationFrame` focus is replaced by a `refocus` counter state, and a `useLayoutEffect` moves focus to the refusal's words
(or back to the button).

Setup: isolated copy `qa930b` on :4932 (`AI_LIVE=off PLATFORM_IDENTITY=local`), Sample firm, Owner `user-R`. It was stopped afterwards.
My own Playwright script was run from scratch space and nothing in the repository was edited. It ran twice:
(1) CPU throttled 4x through CDP `Emulation.setCPUThrottlingRate` at 1024 px, and (2) unthrottled at 512 px wide, which is
200 % zoom of 1024. The builder's check `check_fo7s2_card_browser.ts` gave 56/56 plain and 56/56 with `CPU_THROTTLE=4`.

Result: **0 Blocker, 0 Major, 0 Minor.** The fix holds on every path in the brief. The two observations at the end behave
exactly as they did before this change, so they are not counted.

## Attempts (all held)

| # | What I did | Expected | Actual |
|---|---|---|---|
| 1 | 50 refused Connects by keyboard (Tab to the button, Enter). Real server without a Stripe key, so FO-7c answers `PAYMENT_ACCOUNT_NOT_SET_UP`. Focus read about 20 ms after the button re-enabled, with no long wait. Run at CPU 4x and at 1x. | Focus on the refusal box every time | 0/50 misses in both runs. Words: "Card payments are not set up on this server yet. Nothing was changed." |
| 2 | 20 refused Connects by mouse click (CPU 4x and 1x) | Focus on the refusal | 0/20 misses in both runs |
| 3 | The same refusal repeated: a MutationObserver counted how often the refusal box was newly inserted | The box is drawn afresh each time, so the identical words are announced again and focus moves again | 50 inserts for 50 presses. `setError(null)` renders before the answer arrives, and the `n` counter changes each time, so the effect fires even when `said` is identical |
| 4 | Double press: Enter Enter; three synchronous `button.click()` in one task; `dblclick` (break m7) | One onboarding request; focus on the refusal | 1 request in each case, and focus on the refusal each time |
| 5 | Not a refusal: onboarding answers 200 with `https://evil.example/x`, 10 times by keyboard | Not followed; words "could not be opened"; focus on them | Stayed on page; "Stripe's set-up page could not be opened. Nothing was changed. Please try again."; 0/10 misses |
| 6 | Network abort; a 200 the parser rejects (`{"nope":1}`); a 500 with an HTML body (10 times each) | "Could not reach Stripe now…" and focus on it | Words as expected; 0/10 misses on each |
| 7 | Refusal, then success: second press answers 200 with a fake-rail URL, the Stripe page delayed 1.5 s | The old refusal is cleared; no focus is moved to it while leaving; the browser leaves | Refusal box count 0 while leaving; focus not moved to a refusal; the browser reached the fake-rail URL |
| 8 | Refusal, then a 401 `STEP_UP_REQUIRED`, then **Cancel** (review m2, break m5) | Dialog takes focus despite the button refocus in the same commit; after Cancel focus returns to "Connect with Stripe" | Focus inside the dialog after opening. The old refusal was cleared while the dialog was open. After Cancel, focus was on `[data-card-step]`. 2 calls |
| 9 | Same as 8, then **Escape** | Focus back on the button | `[data-card-step]` focused |
| 10 | Same as 8, then **Sign in again**. The replayed Connect (sent from the mount effect after the remount) is refused by the server | Focus on the new refusal after the remount | Focus on the refusal box; 3 calls (refusal, 401, replay) |
| 11 | Cancel during a slow sign-in, then the remount (break round 2 m8), checked through the builder's check at CPU 4x | Focus back on the button | Pass (its line "after a Cancel while the sign-in was slow…") |
| 12 | Browser Back during a slow sign-in (break round 2 M1(a)) and the rest of S1 to S7 at CPU 4x | Unchanged | All 56 lines pass, so no other behaviour of the section changed |
| 13 | 512 px viewport (1024 at 200 %) for attempts 1 to 10 | Same focus results; no page errors | Same results; `pageerror` list empty in both runs |

Code reading (`section.tsx:69-73`):
- On the step-up path, `return` inside `catch` still runs `finally`. That sets `refocus` to "button" in the same commit that
  opens `ConfirmItsYou`. The section's layout effect runs before Radix's FocusScope mount effect. So Radix records the button as
  the element to return focus to, then moves focus into the dialog (attempts 8-9 confirm this). The old rAF version also
  focused the button there, and did it later.
- When the section remounts after the new sign-in, `refocus.n` is 0, so the layout effect does nothing on mount. The m8
  `refocusAt` effect (`:82`) and `closeAsk`'s rAF (`:84`) are unchanged and do not interfere.
- If the component unmounts mid-request, the `setRefocus` call is a no-op. Leaving for Stripe never calls it (`left` guard).

## Observations (not counted: they behave as they did before this change)

- O1, unchanged by this change: a slow refusal takes focus back from wherever the person moved. Steps: route onboarding with
  a 2 s delay, press Connect, then Shift+Tab to the Trust question's "No" button (`data-trust-answer="NO"`) while it is busy.
  When the refusal lands, focus jumps to the refusal box. The old rAF code did the same, and this is the designed m2 rule
  ("focus never drops to the page").
- O2, unchanged by this change: while Connect is busy, the button is `disabled` (`controls.tsx:38`), so focus drops to
  `<body>`. It stays there on a successful Connect until Stripe's page loads (attempt 7: `<body>` during a 1.5 s load).
  The diff does not touch this path, and it is not a focus steal.
- O3, outside this item: a 500 with a non-JSON body reads "Could not reach Stripe now" rather than a server-refusal wording.
  The error mapping is unchanged by this diff.

Script (scratch space, not committed): `/tmp/claude-0/s/815931689439/scratchpad/break-qa930.mts`.

Breaker: 0 Blocker 0 Major 0 Minor b2884a6e6564918c0e1ec51736e54b5c5b7d77ce
