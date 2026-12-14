# TEST-FLAKES-17: review round 1

PR branch `claude/amazing-keller-5kb2uv`. Reviewed head **97d5209d2df6dc36814aab15716719e0cb9df2b3** (the brief named 1e1d31a2e9, which is not an object in this clone; the branch head is the commit reviewed). The diff is `git diff origin/main...HEAD -- …/prototype/studio/tests` (9 files, test only), plus the PR body `product/qa/reviews/claude-amazing-keller-5kb2uv.pr-body.md` as it stands in the working tree. Rules: root `REVIEW.md`, `WAY-OF-WORKING.md` line 39 ("A wait a test relies on fails loudly when it times out"), `rules/review-judgement-rules.md`. This is round 1, a full review. It is not a risky PR (REVIEW.md §5): there are no money, permission, schema or CI paths.

**Summary: 0 Important, 2 Nit, 1 Pre-existing.**

Journey score: not applicable. This PR changes only test files, so there is no screen or journey to walk (the brief says it is not a screen). No app code changed, and I ran nothing: I made no build or code change. The 5-runs-in-a-row evidence is the builder's, and I read it from the PR body.

## What I checked: can each new wait make a step pass that should fail?

| File:line | Wait | Bounded | Outcome counted | Fail side still real |
|---|---|---|---|---|
| `check_w1_structure_browser.cjs:215-216` (QA-815) | `.first()` of `[data-note-undo], [data-undo]` detached, 5 s | yes | `undoGone && count() === 0` | yes. `.first()` re-resolves to any remaining match, so a second Undo that stays keeps it attached, and then `undoGone` is false. With no match, it resolves at once, which is correct. |
| `check_aud4s_activity_log_browser.ts:406-407` (QA-752) | the refusal detached, 10 s; `[data-audit-said]` text `=== ""`, 10 s | yes | `errGone && saidGone`, and `saidGone` also re-reads `said(p)` | yes. A refusal or words that stay make the wait time out, so the result is false. A missing `[data-audit-said]` never equals `""`, so it is stricter, not looser. |
| `check_bk3_links_browser.cjs:136-138` (QA-503) | dialog detached, 15 s; `waitForURL(u => u.search === "")`, 15 s | yes | `closedDlg && dropped && count()===0 && search===""` | yes. A `?open` that stays makes `waitForURL` time out, so `dropped` is false. If the address already matches, Playwright returns at once. |
| `check_c83_review_browser.cjs:154-155` (QA-624, 529) | tooltip filtered by the exact sentence, `T` = 20 s | yes | `tipSaid` is the step | yes. Wrong words or no tooltip mean a timeout, so false, and the detail prints `allInnerTexts()`. The second `innerText` call that could hang is gone. |
| `check_csd6_reads_browser.ts:154-155` (QA-789) | focus back on ⋯, 5 s | yes | `backOnMenu && evaluate(...)` | yes. It was a silent `.catch` before; now it counts. |
| `check_csd6_reads_browser.ts:164` | focus inside `[role="menu"]`, 5 s | yes | not counted itself. On a timeout it prints a `QUARANTINE note` line, and the next line, `byKeys` (`:169-171`), fails the keyboard step. | yes. `CSD6_FORCE_W3_FAIL=1` still prints FAIL (PR body mutation). The quarantine lines stay as the brief says: row CS-D6-W3K owns ending them. |
| `check_pf21rs_browser.ts:276` (QA-788) | `[data-done]` with `hasText: COPY.stale`, 10 s, then the unfiltered first `[data-done]` innerText | yes | `staleSaid === COPY.stale` | yes. On a timeout the fallback reads the real words (1 s) or `"(no [data-done] words)"`, and neither equals `COPY.stale`, so the step fails and its detail shows what was there. A different first `[data-done]` fails it too, which is stricter. |
| `check_pf21rs_browser.ts:282-284` | any dialog input or textarea value equal to the latest words, 10 s | yes | indirectly: `fresh = rootCause.inputValue()` is judged `=== "Sample: changed in another tab"` | yes. Stale Root cause words still fail. See Nit 1. |
| `check_s5_leadcheck_browser.cjs:24` (QA-787) | `connection: close` on every `p.request.fetch` | n/a | n/a | n/a. `api()` is the only APIRequestContext call in the file (grep), so no call can reuse a socket the server closed. **Root cause** for the stale keep-alive ECONNRESET class: Node's agent never returns a `Connection: close` socket to its free pool. playwright-core's `fetch.js` is not installed in this clone, so I could not confirm in source that Playwright passes the header through unchanged. The builder's 5 green runs are the evidence. |
| `check_tk7_record_tasks_browser.ts:120-121` (QA-865) | the task in the panel, 15 s | yes | `inPanel` is forced to 0 when the task is not shown, and the step needs `inPanel === 1` | yes |
| `check_ag9_reject.ts:149-151` (QA-1079) | `scan_state` CLEAN or QUARANTINED, 240 × 500 ms | yes | **throws** with its own words when the scan has not finished. `try/finally` has no `catch`, so the run exits non-zero. | yes, and the failure is loud |
| `check_ag9_reject.ts:164` | restores NULL as `null`, not `''` | n/a | n/a | Correct, but unreachable after `:151`. The table check `plat_file_scanned_check` (`migrations/20261125120000_platform-files__pff2_plat_file/migration.sql:33`) makes a finished scan always have a `scanned_at`, so the `null` branch can only be hit if the throw is removed. The guard is harmless. |

Fix type: each change fixes the **root cause** of its flake (a read before the judged state, or a reused socket), not the symptom. None of them is a longer fixed pause.

## Findings

1. **Nit**, `check_pf21rs_browser.ts:283`. Bug class: **wait not tied to its subject**. The wait matches *any* dialog `input` or `textarea`, not the Root cause field. Its `.then(() => true, () => false)` result is thrown away, so the line is in effect a silent catch. Nothing passes falsely, because `fresh` is judged straight after. But if the wait times out, the step's detail does not show that the wait timed out. Fix: scope the page-side check to the Root cause field (for example its `id` from `rootCause.getAttribute("id")`, passed as an argument, which keeps it free of a named function, the tsx `__name` issue). Then keep the result and count it: `const freshSeen = await …; … && freshSeen && fresh === …`.
2. **Nit**, `product/qa/reviews/claude-amazing-keller-5kb2uv.pr-body.md`. Bug class: **unfinished PR record**. The committed body (97d5209d2d) still says `RESULTS_HERE`. The working-tree copy fills that in but still says `` `run-suites.sh --changed origin/main..HEAD`: CHANGED_HERE ``. Fix: put the real `--changed` result in place of the placeholder and commit the body before the PR opens.
3. **Pre-existing**: the touched files still have silent catches after waits. Bug class: **swallowed wait**, against WAY-OF-WORKING line 39. Examples: `check_bk3_links_browser.cjs:120,122,129,130`; `check_w1_structure_browser.cjs:204`; `check_pf21rs_browser.ts:274,286`. Each step judges the state afterwards, so none of them hides a fault, but a timeout does not say so. Log for a later row, not this PR (new scope).

## Questions (left-out work, P-582)
* The PR body's Questions 1–3 are reasonable as written: the 17th flake is owned by QA929-VIEWS-FOCUS and QA314-JOIN-RACE, CS-D6-W3K ends the quarantine, and qa closes the rows that are fixed on main. The Lead adds or keeps those rows.
* Finding 3 needs a row if the Lead wants these files clean of `.catch` after waits.

Reviewer: Approve 97d5209d2df6dc36814aab15716719e0cb9df2b3
