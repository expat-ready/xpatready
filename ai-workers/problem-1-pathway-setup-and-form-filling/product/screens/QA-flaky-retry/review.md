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
