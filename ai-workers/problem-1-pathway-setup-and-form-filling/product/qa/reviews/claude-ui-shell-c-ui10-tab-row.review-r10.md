# Review round 10: PR #7779 (UI-10, the tab row opens records only), diff only

* **Reviewer:** a fresh reviewer, diff-only mode (REVIEW.md §6), screen-review rules D1–D20 where they apply.
* **Diff read:** `git diff dd4406e2..a97304c8bda45442e97bff79e3bb7f2dc5541820` (the last approved head was r9 Approve on dd4406e2).
* **Head reviewed:** `a97304c8bda45442e97bff79e3bb7f2dc5541820`
* **Verdict: Approve**

**0 Important, 2 Nit, 1 Pre-existing**

## What was checked
* **Never-touch files:** the diff does not change `components/frame.tsx`, `runtime/cases.tsx`, `runtime/case-index.tsx`, `modules/platform/*` or `components/ui/controls.tsx`. Files changed: `workspace.tsx`, `clients.tsx`, `check_tab_row.ts`, `check_pf31_multitab_browser.ts`, the PR body and the r9 record.
* **Static:** `npx tsc --noEmit -p web/tsconfig.json` passes at the head (run on a scratch copy of the tree at a97304c8, exit 0). I ran no browser suites (as the brief says). The run counts come from the builder: check_tab_row 68/68, pf31 78/78. They fit the step changes: R12 and the P2 split add 2 steps to 66, and the T10 split adds 1 to 77.
* **Claim 1, TabHost remount (`workspace.tsx:505-512`):** confirmed. `life` notes the actor whenever the tab is hidden. When the tab is shown again (`active && !life.shown`), the epoch goes up only if the actor changed and `dirtyAll` does not hold this tab (`unsaved`, `workspace.tsx:444`; this covers drafts and `setDirty`). Each check also clears `changed`. The key is on `TabBoundary`, inside the Router, so only the page remounts. A hidden tab never remounts, and neither does the first show of a tab mounted hidden. The state update during render is on the component's own state, which React allows.
* **Claim 2, the phone rule (`workspace.tsx:515-527`):** confirmed. `drawn = row.length > 1 || (row.length > 0 && (onView || !phone))`. `phone` comes from `useSyncExternalStore` on `(max-width: 47.99rem)`, so the row follows a turned phone. `onView` is guarded by `row.length > 0`, so `every` on an empty list is harmless. When the row is not drawn, the strip's layout effect removes `--ws-top`, panels fall back to `0px` and the case index falls back to `3.5rem` (= `top-14`, the 56 px header). P2 and T10 now test exactly this rule, and the lone tab is checked as still kept (`kept()`, sessionStorage). The PR body records the conflict with mockup `tabs-390` as a challenge for the tech lead, which is right.
* **Claim 3, the slot rule (`workspace.tsx:443`):** confirmed. TabHost puts its box inside the `contents` slot, so `[data-case-index]` is a descendant. The selector `.x [data-case-index]` (0,2,0) beats `.top-14` (0,1,0). `runtime/case-index.tsx` is unchanged (`top-14` still at :82).
* **Claim 4, `clients.tsx:224-229, 279`:** confirmed. `seenAsk` starts as the mount-time key, so a preset present at mount does not run twice. The effect clears the address, and the key returns to `""`. A later preset, even the same one again, differs from `""` and opens the panel with its link. The `NewCasePanel` key on the link gives a fresh idempotency key and a fresh `kind` preset for a new link. R12 checks: the client tab is shown, the panel says "Linked to <number>", there is one client tab, `newCaseFrom` is gone from the address, and no case was made. The helpers it uses (`sql`, `casesOf`, `before`, `made`, `CLIENT`) are in scope in the R11 block.
* **Claim 5, the PR body:** it matches the code. Its sweep line numbers are within a line or two of the head: `clients.tsx:396` → 397, `:521` → 521, `:228` → 227-229, `open-file.tsx:82` → 82, `case-links.tsx:114` → 114. The shard findings and the hand-over agree with the diff.

## Important
None.

## Nit
1. **N1, `runtime/clients.tsx:279`. Bug class: form state lost on remount.** The new `key` remounts `NewCasePanel` whenever the link changes. Suppose the client's tab already shows the New case panel half filled (program, contact, principal), and "New case from this case" is then pressed on a case. The panel remounts with the link and those fields are cleared without a word. Before this diff the preset was lost instead, so this is a trade, and the fields take seconds to fill again. Fix if wanted: key only on the link's presence (`link ? "linked" : "plain"`), and sync `kind` from `link.kind` in the panel when the link changes. Or keep the key and say so in the PR body.
2. **N2, `components/workspace.tsx:510`. Bug class: stale state after the guard.** If the tab holds unsaved work when it is shown again after the person changed, `changed` is cleared. The page then never remounts, not even once that work is saved or discarded, so it keeps the old person until the next hide and show. The PR states "that stays as it was", and requests still send the current actor (`lib/api.ts` reads `current()` per request), so the effect is small. Fix if wanted: keep `changed` set while `unsaved`, so the remount happens on the next show after the work is saved. Or add one line saying this is intended.

## Pre-existing
1. **P1, `runtime/clients.tsx:475-487`. Bug class: unsaved-work guard missing.** `NewCasePanel` keeps its fields in local state and reports nothing to `useTabDirty`. So the workspace's unsaved-work protections (the close prompt, and now the remount guard in TabHost) do not see a half-filled New case panel. This also makes N1 possible. It is not introduced here: for a later row.

## Journey test
Not run in this round. Under diff-only mode (REVIEW.md §6) the journey score stands from the full round 4 review.

## Open for the tech lead (from the PR body, not findings)
* The phone-rule challenge against mockup `tabs-390`.
* `runtime/cases.tsx:339` (never-touch list).
* Breaker S4.

`Reviewer: Approve a97304c8bda45442e97bff79e3bb7f2dc5541820`
