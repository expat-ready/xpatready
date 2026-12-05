# Review: QA-flaky retry fix (c76, c92, pf19b3), round 1

Branch `claude/laughing-cerf-bdfsw5`, head `55e031c981ad4a6b904cc1e382271376d3bc7626`, against `git merge-base origin/main HEAD`.
I reviewed by reading the code: `git diff origin/main...55e031c98` plus `@tanstack/query-core` 5.101.1 source. I started no isolated copies (the builder's 10-run proof holds all 4 slots). Live AI off, US$0.

**0 Important, 2 Nit, 1 Pre-existing**

Not a risky PR (REVIEW.md §5): no money, permissions, schema or migration, CI or merge-rule files. It is a fix PR, and each change fixes the root cause (see each section below).

## What I checked

### c92: `web/src/runtime/out-of-date.tsx` (fixes the root cause)
* **Cause confirmed.** `notifyManager`'s default scheduler is `systemSetTimeoutZero`, which calls `setTimeout(cb, 0)` (query-core `timeoutManager.ts:136-137`, `notifyManager.ts:15`). `invalidateQueries` resolves once the refetch is in the cache, which can be before React draws it. A `requestAnimationFrame` set up after that `await` can therefore run before the draw: it focuses `#ood-h`, which is then removed, and focus falls to BODY.
* **The fix covers both orders.** If the draw comes first, the effect has already set `drawn` to the new read, so `drawn >= read` holds and `undone()` focuses at once (`:38`). If the cache comes first, `want` is set to the read time and the effect focuses on the commit that shows it (`:33-34`). The case where the commit has happened but the passive effect has not yet run is covered too: `want` gets set, and the effect then fires.
* **Edge cases:**
  * **Refetch error:** `errorUpdatedAt` is part of the max on both sides, and `invalidateQueries` swallows the error (`queryClient.ts:288,327`). It works.
  * **No refetch** (query inactive, or no state): `read` is the old time or 0, so `drawn >= read` and focus moves at once.
  * **Refused Undo, same data** (step 3): `dataUpdatedAt` still changes on success. The effect reads `q.dataUpdatedAt` and `q.errorUpdatedAt` through the tracked result, so the observer marks them as tracked props (`queryObserver.ts:263-291`) and re-renders. `want` cannot get stuck.
  * **List empties:** the hooks run before the `return null`, so `OutOfDate` stays mounted and its effect still runs. `#forms-h` sits in `forms.tsx:41`, which stays on screen.
  * **Unmount** (caseId changes or the user navigates away): focus is not moved. That is better than before, when the old rAF could focus `#forms-h` on another page.
  * **`drawn >= read` ties:** `>=` is right, because equal means this exact read is on screen.
  * **Stale `undone` closure:** it reads only refs and a key that is the same in every render. Safe.
* **WCAG 2.4.3 (focus order):** no regression. Focus moves at the same point as before or later, never to a node that is about to vanish.

### pf19b3: `web/src/modules/platform/messages/messages-panel.tsx` (fixes the root cause)
* `focusFrom` is set synchronously before `fetchNextPage`. The effect on `messages.length` focuses once the longer list is committed. The ref on row `loadedBefore` is attached in the commit, before passive effects run. Both orders work: if the draw comes first, the effect sees `focusFrom` already set. An error clears `focusFrom`. See N1 for the cancelled or empty-page case.

### c76: `tests/check_c76_ready_browser.ts:203` (the analysis is sound)
* `useMutation`'s `isPending` reaches React through the same `setTimeout(0)` batch (`mutationObserver.ts:161-162`), so `aria-busy` shows one task after the click. `settle()` (`:66`) can poll before then, pass, and wait only 300 ms. The test then reads the dialog before `onError` has called `setErrors`, which matches CI's `{"number":{"invalid":null,"value":""},"invalid":[],"alerts":[]}`.
* That it fails on the first try every time (16/16) points to the first PATCH being slower than 300 ms (a cold route) as the reason this run always loses the race. The new wait fixes that cause as well.
* The dialog has no `role="alert"` or `aria-invalid` before submit: `Field` renders them only when there is an error (`controls.tsx:60-62`). So the wait cannot pass early.

### Race guard and new waits (tests)
* **The guard** (`check_c92…:79`, `check_pf19b3…:143`) is applied to one page each, from that step on. On c92 only an axe pass, a screenshot and the console check follow. On pf19b3 the later checks use new pages (`e`, `r`), so the guard does not reach them. It only delays 0–4 ms timers (Radix focus timers included), and every later step waits for state rather than pausing. It distorts nothing else, and it makes the race the tests target happen every time, which strengthens them.
* **The waits hide nothing.** Each one logs a `WAIT` line on timeout, and the existing `ok(...)` that follows still asserts the exact result: focus on `#forms-h`, `focused === 50`, and the field marked invalid. A real failure still fails, now with its evidence.
* **Bare `setTimeout`** looks up `window.setTimeout` when it is called, so the guard does reach query-core's scheduler.

### House rules (REVIEW.md §9)
* **Rule 12** (stage paths by name; every file belongs to the row): all 5 files belong to this item.
* **Rule 92** (no trial and error; evidence and root cause): the evidence is CI's exact messages, a guard that reproduces them on main, and the library mechanism named.

## Findings

1. **Nit: focus could move late, after a cancelled or empty older page** (bug class: stale pending flag). `messages-panel.tsx:47` clears `focusFrom` only when `r.isError`. If `fetchNextPage` is cancelled by a refetch, or returns no new rows, the flag stays set, and the next growth in `messages.length` would move the focus. This is harmless today: the length grows only through another "Show older messages" press, which resets the flag, and the server sends a `nextCursor` only when more rows exist (`api/src/platform/messages/staff-routes.ts:113`). Fix (optional): after the await, also clear the flag when the result's page count did not grow, for example `if (r.isError || (r.data?.pages.flatMap(p => p.messages).length ?? 0) <= focusFrom.current!) focusFrom.current = null;`.
2. **Nit: the race guard is copied in two tests** (bug class: duplicated test helper). The same one-line script is at `check_c92_out_of_date_browser.ts:79` and `check_pf19b3_panel_browser.ts:143`. Fix (optional): a shared `slowZeroTimers(page)` in the tests' helper module, so a third flaky check can reuse it.
3. **Pre-existing: a wait that fails silently** (bug class: silent wait). `check_pf19b3_panel_browser.ts:147` (and `:114`, `:159`, `:162`, `:166`) use `.catch(() => undefined)` without the `WAIT` line this PR adds elsewhere (LR-151). The `ok` lines after them still assert, so nothing is hidden, but the log does not say which wait ran out. For a later row; not to be fixed here.

## Questions (left-out work, P-582)
* None of the scope is left out. Other checks still use the same `settle()` (`aria-busy` poll plus 300 ms) after a mutation-driven click, for example `check_c82_record_browser.ts:46`, `check_c116…:47`, `check_c617…:43`, `check_c95…:47`. They can lose the same race as c76 on a slow runner. The Lead may want an X-row to replace that pattern with waits for the result.

## Journey test
The caller scoped this review to reading the code and forbade starting isolated copies. This PR changes no screen design, only focus timing and test waits. I did not run a journey test, so this review has no journey score. The focus behaviour for keyboard users (WCAG 2.4.3) was checked by reading the code, above.

## Proof not re-run by me
The builder says the guarded tests fail on main with CI's exact words and pass with the fix. I checked that mechanism against the query-core source but did not run it. The 10-run proof is the builder's to attach to the PR.

Reviewer: Approve 55e031c981ad4a6b904cc1e382271376d3bc7626

**Verdict: Approve**

---

# Round 2 (diff only)

Head `b3772c468da1dc58a149d397935afb431409c678`. I read only `git diff 55e031c98 b3772c468 -- …/prototype/studio` (2 files: `web/src/runtime/readiness.tsx`, `tests/check_c76_ready_browser.ts`), with the code around it as context. I started no isolated copies (the builder's 10-run batch holds all 4 slots). Live AI off, US$0.

**0 Important, 2 Nit, 0 Pre-existing**

Round 1 raised no Important, so none had to be fixed. This push answers the c76 failures in the builder's 10-run proof (8/10). Not a risky PR (REVIEW.md §5). It is a fix PR, and it fixes the root cause (see below).

## What I checked

### The diagnosis (plausible, and the evidence fits it)
* Before, `OpenLine.pass` awaited `invalidateQueries` and then called `onPassed`, which queued `focusLater(heading)`, a `requestAnimationFrame` (`readiness.tsx:60`). As round 1 showed, the query resolves before React draws (notifyManager uses `setTimeout(0)`), so that frame was queued before the draw. Under CPU load frames come late. The test can see the old line detached, press the next "Pass with a reason…" and have focus in the new textarea (OpenLine's `[passing]` effect, `:237`) before that frame runs. The frame then moves focus to the `h3`, and `keyboard.type` types into a heading that takes no text.
* The evidence fits: a POST `…/warnings/:code/pass` with status 400 means an empty reason (`api/src/readiness.ts:134`). OpenLine shows the field error and the line stays open, which is what the log shows. The other possible cause of the same symptom, typing before the focus reached the field, is covered by the new test wait. So both are handled.

### The fix: `readiness.tsx:135-140, 195` (correct)
* **Hook order:** the `useRef` and `useLayoutEffect` sit at `:135-139`, before the early `if (!r) return` at `:150`, so every render calls the same hooks. When `r` is undefined, `drawn` is `[]`, a pending key is cleared, and `heading.current` is null (the early branch's `h3` has no ref), so `?.focus()` does nothing. Before, the old rAF also focused nothing in that case, so nothing is lost.
* **Both orders work.** If the draw already removed the line, `drawn` no longer holds the key and `passed` focuses at once (`:140`). If the cache is ahead of the draw, `passedKey` is set and the layout effect of the commit that removes the line focuses the heading (`:138`). A layout effect runs inside that commit, before paint and before any later input task. So `drawn` always matches the DOM, and there is none of the "committed, passive effect not yet run" gap round 1 had to reason about for c92. Keeping `drawn` in an effect, not in the render, is right too: a render React throws away (concurrent mode) never updates it.
* **A line that never leaves after a 200:** in practice this cannot happen. A 200 means the keys are stored (`api/src/readiness.ts:146-151`), and the next read leaves them out of `warns`. If the refetch fails, `q.isError` swaps the whole list for the error notice (`:99`), so `FilingReadiness` unmounts and its refs go with it. On Retry it mounts fresh with `passedKey = null`, so no stale flag survives. (`refetchOnWindowFocus` is off, `lib/api.ts:52`.)
* **A passed key that comes back:** the flag is cleared on the first draw without the key, so a later return of the same key does nothing.
* **Refusal path:** a non-field error calls `onRefused` and never `passed`, so `passedKey` is not touched. A field error (400 on reason) does not call `passed` either.
* **The other `focusLater(heading)` calls** (refused `:129`, ready `:146`, review `:173`) all aim at the same heading. Where one meets a pending `passedKey`, the heading is focused twice, which does no harm. The new code does not change them (see Questions).
* **Stale closure:** `onPassed` is captured when the line was drawn, but `passed` reads only refs and `setRefusal`. Safe. If the filing itself leaves the list, `heading.current` is null and React 18 ignores a set-state on an unmounted component.
* **Cost of `useLayoutEffect` on every commit:** it runs only when `FilingReadiness` commits (data refresh, refusal, marking). Typing a reason re-renders only `OpenLine`, whose state is local. The work is a map over a handful of lines, with no DOM reads, so it forces no layout. The app is a Vite SPA, so there is no SSR warning. StrictMode's double mount is harmless because the flag is null at mount.
* **WCAG 2.4.3 (focus order):** better than before. Focus moves at the draw that removes the line, never a frame later.

### The test wait: `check_c76_ready_browser.ts:152-154` (hides nothing)
* It waits until the textarea is `document.activeElement` (rAF poll, 10 s) and logs a `WAIT` line on timeout (LR-151, a wait that runs out says so). The `ok(...)` lines after the loop (`:160-166`) still assert every pass, its stored reason and what the screen shows. A lost reason still fails the run.
* It does not mask the old bug: focus *did* reach the textarea before the old rAF took it away, so on the old code this wait would pass and the run would still fail.

## Findings

1. **Nit: a tiny window remains for a very fast click** (bug class: focus moved without checking it was lost). `readiness.tsx:138`. `passed()` runs in the microtask after the cache update, and the commit comes one `setTimeout(0)` task later. An input event handled in between (a click on another line's "Pass with a reason…" while line A's form still shows busy) could open B's textarea, and the commit removing A would then focus the heading. A person cannot hit this, and the test cannot either, because it waits for A to be detached, which happens only after the layout effect. Fix (optional, and it would also cover any future stale flag): move focus only if it was lost, for example `const a = document.activeElement; if (!a || a === document.body || !a.isConnected) heading.current?.focus();` in both places.
2. **Nit: no test makes the race happen every time** (bug class: proof by repeat runs only). Round 1's c92 and pf19b3 fixes came with a guard that forces the race on main. This fix rests on the 10-run batch, and on main it failed in 2 of 10 runs. Fix (optional): in c76, on that page only, delay `requestAnimationFrame` (for example wrap it in a 150 ms `setTimeout`). The old code would then lose the reason every time, and the new code would not be affected, because its layout effect uses no frame. Note that the test's own wait also polls by rAF, so it only gets slower.

## Questions (left-out work, P-582)
* The same pattern, a `focusLater(heading)` rAF queued after `await refresh()` and before the draw, is still used by `refused` (`:129`), `ready` (`:146`) and the review's `onDone` (`:173`). After a 409 the lines stay open, so a fast keyboard user who opens "Pass with a reason…" within that frame could lose focus the same way. It is untouched code (REVIEW.md §6: not raised as a finding). The Lead may want an X-row to move these to the same layout-effect hand-off, or to a shared `useFocusAfterDraw` helper used by c92's `out-of-date.tsx` as well.

## Journey test
As in round 1: this is a diff-only round on focus timing, the caller forbade starting copies, and the builder's ports are busy with the 10-run batch. I ran no journey test, so this round adds no journey score. Keyboard focus was checked by reading the code (above).

## Proof not re-run by me
The 10-run batch at `b3772c468` (c76, c92, pf19b3, each 10/10) is the builder's to attach to the PR. My Approve covers the code. It assumes that batch comes back green. If c76 fails again, its log decides whether to reopen this.

Reviewer: Approve b3772c468da1dc58a149d397935afb431409c678

**Verdict: Approve**
