# Break report: PF-121 part 2 (R1.121, firm switches Escalation and At-risk marks: the screens)

* Head tried: `6cf528953b702c48beae2431b0e69777dbd9de74` (branch claude/screens-pf121-advanced), diff against origin/main.
* Copy: isolated `pf121x` on :4654 (`AI_LIVE=off PLATFORM_IDENTITY=local`), stopped and dropped at the end. Not :4400, not :4652.
* Data (Sample): 7 cases in sample-firm. RISKY, CANCEL, CLOSE and TWO each have a step due 3 days ago (TWO has a second step due 5 days ago). CALM has a step due in 30 days. HIDDEN is user-T's only. One `AtRiskMarks.sweep()` run.
* Sessions: user-R (Owner), user-O (Case Officer), user-T (sample-firm) and user-S (Owner of sample-solo, another firm).
* Caveat: while I worked, someone else edited `cases.tsx`, `advanced-page.tsx`, `routes.tsx` and the browser test in the shared working tree, without committing (review r1 I1 fix). My copy's web build already shows the new `advanced-page.tsx` wording ("In My account: Advanced"). Findings 1 and 2 are in `milestones.tsx` and `cases.tsx` lines those edits do not touch. Finding 3 is checked against the committed head.

## Findings

### 1. Major: after a step is cancelled, the case header still says "At risk" until the page is reloaded
* Steps:
  1. Open RISKY (one marked step) as user-R. The header shows "At risk".
  2. Under Government steps, cancel the step ("Wrong due date on the letter").
* Expected: the header mark goes away, because the server now answers `atRisk:false` (the only mark's step no longer stands).
* Actual: the step shows as cancelled, but the header "At risk" stays (`[data-case-at-risk]` count 1). It goes only after a reload (count 0).
* Cause: `web/src/runtime/milestones.tsx:166`. `refresh()` invalidates `["pf","case-milestones",caseId]` and `["runtime"]`. It does not invalidate the case's marks (`AT_RISK_KEY` = `["pf","case-at-risk",…]`, `milestones.tsx:26`), and `useCaseAtRisk` reads those marks.
* The same stale header follows closing or withdrawing a case from its page (the same key is never invalidated; seen through the API, not walked in the UI).
* Screenshot: `page-after-cancel.png` in my scratch folder (not kept).

### 2. Minor: with At-risk marks off, the case page says "At risk" but the case list shows no mark
* Steps:
  1. Turn At-risk marks off (Owner).
  2. Open the case list. No row is marked and no filter is offered (`cases.tsx:207-213`).
  3. Open RISKY, whose mark was made while the switch was on.
* Actual: the header shows "At risk" (`GET …/at-risk` gives `atRisk:true, marking:false`).
* So the same open case is "at risk" on one screen and not on the other.
* The row says that switching off "keeps the old ones in the case's history". It does not say the list should hide them while the page shows them. Pick one rule. The step's "Marked at risk on …" history line is right either way.

### 3. Minor at head (already being fixed in the working tree): searching under the At-risk filter matches case numbers only
* Steps:
  1. Open `/cases?filter=at-risk`.
  2. Type "Hidden client" (the client's name) in Search cases. The search hint under the box promises "a person's name".
* Actual: "No at-risk case matches "Hidden client"", though C-2026-00007 (Hidden client) is in the filter.
* Searching by own reference gives the same result.
* Cause: `cases.tsx:215` at head filters on `caseNumber` only.
* The uncommitted edit in the tree uses the server's search instead. Re-test once it is committed.

### 4. Minor: a closed case's step still shows the "At risk" mark
* Steps: withdraw CLOSE (closed WITHDRAWN), then open its page.
* Actual: the header has no mark (right: `atRisk:false`), but its step shows the red "At risk" mark (step marks 1).
* Cause: `milestones.tsx:137` hides the step mark only for a cancelled step, not for a case that is no longer open.
* The case is not at risk, but one of its steps says it is. The history line is right.

### 5. Minor: the filter address with the switch off shows every case without saying why
* Steps: switch off, then open `/cases?filter=at-risk`.
* Actual: all 7 cases, no filter buttons, and `?filter=at-risk` stays in the address. Nothing says the At-risk filter is off.
* Expected: one line ("At-risk marks is switched off for your firm"), or drop the parameter.
* A bookmarked "At risk" view silently becomes "All cases".

### 6. Minor (part 1's server, reachable from this screen by two people at once): concurrent switch changes write audit lines that change nothing
* Steps: six PUTs `/api/platform/firm-switches/at-risk-marks` at once from the Owner's session, `{on:false}` and `{on:true}` alternating, starting from on.
* Actual: three audit lines for sample-firm, two of them `from:false → to:false`. Two of the responses say `changed:true` for a change that did not happen.
* Cause: `features/case-at-risk.ts` `change()` reads before writing, with no lock.
* The final value and the sweep's replay of the history are still right. From one tab, a double click wrote one line only (held).

## What held
* **New route `GET /api/runtime/cases/:id/at-risk`:**
  * Another firm (user-S on sample-firm's case): 404.
  * Zero UUID, `not-a-uuid`, `' or 1=1`: 404, same words.
  * No token, or `x-actor` only: 401. Bad token: 401.
  * A cancelled step: `standing:false`, `atRisk:false`. A closed case: `atRisk:false`, with the mark kept.
  * Two marks come oldest first.
  * Case visibility uses the same `caseScope` as the list (part 1 S5 covers own-only). user-O sees all cases in this firm's set-up, the same as on the milestones route.
  * An upper-case UUID is accepted and echoed in the caller's case: harmless.
* **Switch PUT:**
  * Case Officer: 403. Other firm: changes only its own firm.
  * `AT-RISK-MARKS` or `__proto__` as the switch name: 404. `{on:"false"}`: 422.
* **Advanced page:**
  * Case Officer: both switches read-only with "Only an Owner or Admin can change this". `aria-disabled`; a forced click and Space send nothing.
  * Signed out: the sign-in card.
  * Owner by keyboard (Tab, Space, Enter): flips, with a toast.
  * Rapid double click: one change and one audit line.
  * A stale second tab: its click sends an explicit value, so nothing is undone.
  * `role="switch"` with label and description; axe clean (Officer and Owner).
  * 1024 px and 1280 px at 200 % (640 CSS px): no sideways scroll.
* **Case list:**
  * The mark is a word with an icon. Closed and cancelled-step cases are not marked.
  * The filter works by keyboard and from the address. "All cases" clears it.
  * No staff sign-in: no filter. axe clean. 1024 px: no sideways scroll.
* **Case page:**
  * The header link's name reads "At risk: a government due date passed. Go to Government steps". Enter moves focus to the "Government steps" heading.
  * "Marked at risk on 4 Dec 2026: the due date of 30 Nov 2026 passed." appears on each marked step, cancelled ones included (history kept).
  * axe clean. 1024 px at 200 %: no sideways scroll.

Verdict: Changes 6cf528953b702c48beae2431b0e69777dbd9de74
