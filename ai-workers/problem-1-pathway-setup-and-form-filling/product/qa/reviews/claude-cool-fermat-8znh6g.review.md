# Review: PR #6543, RETRY-FIX (R1.3), test-reliability fixes

Head reviewed: f0816fa184b997e6c10965fba4ff02d3940e1139, against origin/main 559f79e86b. Round 1 (full review).
Branch: claude/cool-fermat-8znh6g. Not a risky PR under REVIEW.md §5 (suites plus one wrapping `div`: no money logic, permissions, schema, CI or merge rules).

**1 Important, 0 Nit, 1 Pre-existing**

## What I checked
* `git diff 559f79e86b..f0816fa184` (4 commits, 5 files). The app code each claimed cause rests on: `web/src/runtime/cases.tsx` (the 300 ms box write, the `matched` query, the skeleton), `web/src/components/ui/controls.tsx` `Table`, `web/src/modules/client-money/payments/record-payment.tsx`, `api/src/platform/firm-scope.ts` `touchFirm`/`touchPlatform`, every `defineBypassUse("job:…")` and `api/src/platform/audit/chain/checker.ts`.
* `web` type check (`npx tsc --noEmit -p web`): exit 0. `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0 (G3/G6 counts are not from this diff).
* Journey test (`.claude/skills/journey-test/SKILL.md`): **not applicable, no score.** This is not a screen build; the only page change is a wrapper with no visible or accessible effect (below). I ran no isolated copy and did not use :4400.

## Each root cause and fix, judged
1. **PF-121 W5 (At-risk marks: the list filtered to At risk), `cases.tsx:152,212-213,236-240`.** The cause is right. `typed` goes to `?q=` 300 ms after the last key (`cases.tsx:152`), so a slow keystroke applies part of the name. The old wait (any `?q=` and one row) could pass on the partial name's answer. After that the whole name's `matched` query (new key, `cases.tsx:180`) shows the `Skeleton` (`:212`), and `allInnerTexts` read `[]`. The new signal is the page's own ready state: `AtRiskCases` renders only when `matched` has settled for the current `q`. No query here keeps old data (`placeholderData` is not set), so `data-at-risk-for === q` means "this search answered". It is not a sleep and not a retry. Strength is kept: W5 pass still needs exactly one row with the risky case number, and W5 fail still needs 0 rows and the notice.
   *Layout and accessibility:* `Table` (`controls.tsx:194`) has a single root, and the page container is already `space-y-4` (`cases.tsx:197`). So the wrapper's `space-y-4` gives the same 1rem between the table and the count, and the wrapper takes the same top margin the table had. The notice's wrapper is a bare `div`. Neither wrapper has a role or label, so the region name, the `role="status"` count and the tab order do not change.
2. **FO-7s3a B-M3 (payments: the "Record anyway?" warning), `record-payment.tsx:101`.** The cause is right. `setAsk(...)` is followed by `requestAnimationFrame(() => …[data-pay-anyway]?.focus())`, so `[data-pay-ask]` can be in the DOM one frame before focus moves. `waitForFunction` on `document.activeElement.matches(sel)` waits on the focus itself, with a 5 s limit. A real focus bug is not hidden: if the frame runs before the commit, `querySelector` returns null, focus never lands and the check still fails. The check never proved that focus *stays* on the button, either before or after this change.
3. **CS-V1 DW4 ("nothing stored" on a refused request), `check_csv1_inputs.ts:156-159`.** The cause is right. `touchPlatform` writes `actor: system:${use}` (`firm-scope.ts:386`), and the use is `job:platform.audit.chain_check` on cron `*/30 * * * *` (`checker.ts:33`), so the line is `system:job:platform.audit.chain_check` at :00 and :30. **The fix does not weaken the check.** Every `job:` bypass use is declared `routes: [], outside: true` (14 in `*.bypass.ts`, plus the inline ones at `firm-scope.ts:147-151`), so no request can run inside a `job:` use. The only actors that start `system:job:` are bypass lines from scheduled jobs. In a request our own staff make, `touchFirm` and `touchPlatform` write `ourstaff:<id>` instead (`firm-scope.ts:347,382`). A refused request therefore cannot write a line that the new filter would drop.

## Findings

**I1. Important: the "Done when" (20 runs in a row) has no evidence in the PR body.** Bug class: claim not proved (REVIEW.md §1, §3). This is the evidence for a root-cause fix, not a symptom.
`product/qa/reviews/claude-cool-fermat-8znh6g.pr-body.md:38` is the literal placeholder `LOOP-LOGS`. Yet the "Done when" (`:19`) says "Each fixed suite passes 20 runs in a row on a fresh isolated copy … (loop exit 0, loop log below)", and Plan step 4 (`:16`) says "(logs below)". No repository tool fills `LOOP-LOGS` (grep of `product/tools` and `.github`: no hit), so the body as committed claims a result it does not show. The forced repros (`:30-33`) do support "fails on main, passes here". The 20-in-a-row bar is the brief's own stop condition, and it is not met on paper.
**Fix:** replace `LOOP-LOGS` with the three loop results (suite, port, 20/20, exit 0, and the log tail or a link to it). If the loops did not run or did not pass, say so, and say which part of "Done when" is still open.

**P1. Pre-existing: `record-payment.tsx:98,101` move focus in a `requestAnimationFrame` instead of after the commit.** Bug class: focus timing race. The same file's own note at `:62` says the earlier field-error focus was moved to an effect because "a frame … may run before it". If the frame runs before React commits the `ask` (or `done`) state, `querySelector` finds nothing and focus is lost for a keyboard user. This PR's wait would then fail loudly rather than hide it, so the issue is not caused or masked here. Log it for a later row: focus `[data-pay-anyway]` and `doneBox` from an effect keyed on `ask`/`done`, as `:63-64` does.

## Questions (left-out work, REVIEW.md §1)
* DW4 now leaves out only `system:job:%` lines. A scheduled job that writes a domain line under another actor during a refusal would still move the global count. Examples: card poll lines as `system:stripe-connect` (hourly), the duplicate merge as `system:fo-duplicates`. No first-try log shows that today, so it is not a finding. A count scoped to the test's own firm or workspace would close the class. The tech lead may want an X-row.
* The PR body's own Questions (the csd1 scan queue cause behind `check_csd1_part3`, `check_csd5_preview_browser`, `check_ag9_reject`; `check_pf22s_views_browser` with no first-try log) are left out with evidence. They need the tech lead's ruling on option (a).

## Verdict
Changes: fill in the 20-in-a-row loop evidence for I1, or state honestly that it is still open. The three code fixes are root-cause fixes on the page's own signals, and I would approve them as they stand.

Reviewer: Changes f0816fa184b997e6c10965fba4ff02d3940e1139

**Verdict: Block** (open Important: I1)

---

# Round 2 (diff only, REVIEW.md §6, P-277)

Diff read: `git diff f0816fa184b997e6c10965fba4ff02d3940e1139..c4cc91a8040f84f1d6d79beb55584553ccb08243`. Two commits: cd0dca5de2 (the page focus fix and the suite's comment) and c4cc91a804 (the PR body, the breaker report, and a committed copy of the round-1 review). I raised nothing outside this diff.
The PR now changes the money module's payment dialog (`client-money/payments/record-payment.tsx`). That is where focus goes in the dialog, not money logic. I still treated it as risky under §5, so every Important had to be fixed or resolved first, and none is open.

**0 Important, 0 Nit, 0 Pre-existing (new)**

## Round-1 findings
* **I1 (Done when had no evidence): fixed.** The `pr-body.md` "20 in a row" section now has the three loop logs:
  * pf121: 3a369a0bbb, 20/20, 35/35 each.
  * csv1: e8635dafa0, 20/20, exit 0 each. The body says why no pass count is printed.
  * fo7s3a: try 1 at 3a5f6c6b45 was 19/20 (run 14 failed with the B-M3 line), shown honestly. Try 2 at cd0dca5de2 was 20/20, 45/45 each.

  No commit after the pf121 and csv1 loop commits touches those suites or the code they read (cd0dca5de2 changes only `record-payment.tsx` and the fo7s3a suite's comment), so those logs still stand for this head.
* **P1 (focus moved in a `requestAnimationFrame`): fixed at `record-payment.tsx:101`, the Record anyway half. This is now a root-cause fix, not a symptom.** Try 1 showed that waiting in the test could not help, because focus that is never moved cannot be waited for.
  * The other half, the `doneBox` frame at the old `:98` (now about `:106`), is still open. It is the breaker's F2. It stays Pre-existing for the later row the body proposes. I do not repeat it here (§4).

## The new code, judged (`record-payment.tsx:65-69, 106, 171`)
* The 409 path sets `askFocus.current = true` and calls `setAsk(...)` in `catch`. `setBusy(false)` follows in `finally` within the same synchronous continuation, so React 18 batches both into one commit.
* The effect on `[ask, busy]` then runs after the commit. By that point `anywayBtn` is attached (refs attach before effects run), and the button is enabled: a busy `Button` is `disabled={disabled || busy}`, `controls.tsx:38`.
* `Button` is a `forwardRef<HTMLButtonElement>` (`controls.tsx:35`), so `ref={anywayBtn}` reaches the real `<button>`.
* The `askFocus` ref makes it "once per warning". A later re-render with the same `ask` (typing in Date, a react-query refetch) does not take focus back. The breaker tried this and focus did not move (break report, "What held").
* A second ASKS code after Record anyway sets the ref again and focuses again. The breaker's trail was `ANYWAY > dialog > ANYWAY > done`.
* This is the same pattern the file already uses for the first field in error (`:62-64`).
* The suite's comment (`check_fo7s3a_payments_trust_browser.ts:187-190`) now matches the page. The wait itself did not change, and it still fails if focus never lands.
* PR body: the claims match the diff and the logs. "What could break" names the focus change. The forced-order repro (rAF callbacks run at once) fails on main's page and passes on this one. The DW4 answer is checked against the code: the card poll's own bypass line is `system:job:client_money.card_poll` (`card/poll.bypass.ts`), and csv1 makes no Stripe card payment. My round-1 question is closed.

## Pre-existing, already logged (referred to, not raised again)
* Breaker F1 (Major in the breaker's scale): while a payment is sending, a person typing in a field loses focus to Record anyway when the warning arrives, and their next Enter accepts "Record anyway?". This sits on the lines this diff rewrote. The old `requestAnimationFrame` behaved the same way, so the diff does not cause it or make it worse.
* F2 to F4 are as in `claude-cool-fermat-8znh6g.break.md`.
* The body's Question to the tech lead asks for one later row covering F1 to F4 (lock the fields while busy, move the success focus in an effect). I agree. F1 is the one that can record money the person did not mean to confirm, so it should come first in that row.

## Verdict (round 2)
Approve: I1 is fixed and P1's Record anyway half is fixed at the root. No Important is open. Breaker F1 to F4 are Pre-existing and go to the later row.

Reviewer: Approve c4cc91a8040f84f1d6d79beb55584553ccb08243

**Verdict: Approve**
