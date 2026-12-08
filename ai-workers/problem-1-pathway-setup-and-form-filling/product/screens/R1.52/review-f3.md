# Review: R1.52-F3 (QA-927): Move and Un-file on a filed email, round 1

0 Important, 2 Nit, 2 Pre-existing

* Reviewed: commit 5a9a1c7488, branch claude/laughing-goldberg-r0saf2, full diff `origin/main...5a9a1c7488` (refile.tsx new, thread-panel.tsx edited, check_r152f3_refile_browser.ts new). This is not a fix PR. It is not risky: no money, permissions, schema, migration or CI change. The server routes and their auth are unchanged.
* Reviewer role: fresh context. I did not build this. I followed root `REVIEW.md` and the screen-review and journey-test skills, within the row's scope (P-26, check only what the row lists).

## Done when, checked
| Line | Evidence | Held |
|---|---|---|
| Move and Un-file work from the screen and are audited | I ran the check on isolated copy r152rv :4442 (AI_LIVE=off, PLATFORM_IDENTITY=local, US$0). **Exit 0, 14/14.** M1 gives `fo-prospect:<id>:STAFF` and one `mail.refiled` line for the move, lead to prospect, with a staff actor. U2 gives the email back in Unmatched as OPEN and one `mail.refiled` line for the un-file. | Yes |
| A browser check passes | Same run: axe WCAG 2.2 A/AA shows 0 violations on the section, the panel and the confirmation. 400 px has no sideways scroll. A Read-only person sees no controls and gets 403. | Yes |
| The test fails without the change | The PR's mutation note says that without the re-read, the check fails 12/14 (move, move). The M1 and U2 controls do not exist on main, so the check cannot pass there. | Yes |

## My own walk (main path, keyboard, break-it; script in my scratchpad, not committed)
* **Keyboard only at 1024 px.** Enter on the thread toggle, then Enter on "Move…". The panel opens with focus in the search box. I typed "Zoë" (non-English, 80+ characters). Tab then Space picks the radio and Enter submits. Result: filed to that lead, the toast says "Moved to Zoë …", and focus lands on the Emails h2. Long labels wrap inside the panel, with no sideways scroll in the panel.
* **Stale Un-file.** A colleague moves the email while the confirmation is open, then I click Un-file. The dialog says "A colleague moved or un-filed this email meanwhile…". The audit stays at one `move` line and nothing is un-filed. On Escape, focus goes to the Emails heading. The builder's check does not cover this path (Nit 2).
* **Double-click Un-file confirm.** Result: one `unfile` line, one OPEN Unmatched entry, and no error shown.
* **200 % zoom (512 CSS px).** The email section, panel and dialog fit. The only overflow came from the Person section, caused by my 80-character name with no spaces. That is outside this diff and not a realistic name, so it is not logged.
* **Console:** no console or page errors in any of my walks.
* **Wrong role:** I checked the Read-only person (R1 in the check). In the code, `mayRefile` hides the controls on COLLEAGUE threads and the server refuses those requests (`filedEmail`).

## Findings
1. **Nit: misleading error copy.** `web/src/modules/platform/mailbox/refile.tsx:32`. The words "Something went wrong. Nothing was changed." are shown for any non-API error. That includes a network drop after the POST was sent, when the move may in fact have happened. Fix: "Something went wrong. Reload to see whether the email moved, then try again." Alternatively, keep "Nothing was changed" only for errors raised before the request was sent.
2. **Nit: one guarded path has no test.** `tests/check_r152f3_refile_browser.ts:135`. The re-read guard also protects Un-file (`refile.tsx:139`), but only the Move version is tested (line 124). Removing the guard from `unfile` would not fail any check. Fix: add a U3 step. A colleague moves the email while the confirmation is open, then confirm. Expect the "A colleague moved…" words and `refiled === "1|move"`. (I walked this path by hand and it works today.)
3. **Pre-existing: stale write, one-request window.** `api/src/platform/messages/mailbox/sync/unmatched.ts:45` (`MoveBody`) and the unfile route take no expected "from" record. The screen re-reads first, which narrows the gap, but two problems remain:
   * The gap between that re-read and the POST is still open.
   * `refile.tsx:49` returns true whenever the record shows only part of its emails (`shown < total`), so the guard is skipped on long records.

   The builder raised this under Questions. Log it for runtime: add an optional `from` to MoveBody and the unfile body (409 CHANGED), and have this screen send it.
4. **Pre-existing: silent cap on search.** `api/src/front-office/sales/leads.ts:61` returns at most 500 rows, and the Move search filters on the client (`refile.tsx:64`; Unmatched's Link uses the same pattern). A lead past the 500th can never be found, and the screen does not say so. Log it for a later row: add a server-side search (`q=`) for the record picker.

## Screen-review checks (short; a small control on an existing section)
* **Concept fit (R1.52, SA-11-39 rules 1 and 3):** met. Move offers only records the person may see and leaves out the current record. Un-file sends the email to Unmatched. Each action writes one audit line.
* **Words:** plain and consistent with Unmatched. Cancel takes focus in the confirmation, and the toasts say what happened.
* **Code:**
  * The server decides authorisation; the client only hides the controls.
  * No per-row requests: the two lists are fetched once, only while searching, with staleTime 60 s.
  * The prospect list's query key and parser match the one unmatched-page.tsx already shares.
  * The panel resets on each open (`key={opening}`).
  * Busy guards are in place.
  * Focus goes back to the opening button on Cancel, and to the h2 (`tabIndex=-1`) after the email leaves the record (WCAG 2.4.3).
* **Graph (P-86):** `graph.mjs --check` gives G1 0, G2 0, G4 0, G5 0. G3 418 and G6 25 are repository-wide counts that this diff does not add to. Both routes are now named by a test and reachable from a page.
* **Scaffolding (P-33):** the check sets up with the fake mailbox's deliver route, as allowed for local runs. Move and Un-file themselves go only through the product's screen.
* **BIC scorecard (EXPERIENCE.md §6):** N/A. This is a staff-side record section, not a case-side screen.

## Journey score (reviewer, the one score for this check)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Check M1 and U2, plus my keyboard Move |
| Next step obvious | 1 | The buttons sit on the message; the panel prompts "Type to find…" |
| Plain words | 1 | REFILE_WORDS; toasts name the target |
| Feedback and state | 1 | Searching…, busy buttons, toasts, the message leaves the list |
| Correct data | 1 | One audit line per action; filed_by STAFF; OPEN Unmatched entry |
| Error recovery | ½ | Stale and empty-choice cases are handled. The generic error over-claims "Nothing was changed" (Nit 1) |
| Accessibility and screen sizes | 1 | axe 0 on three states; keyboard path; 400, 1024 and 1440 px; 200 % zoom |
| Speed | 1 | No wait over 1 s seen on the local copy (not measured with JOURNEY_STRICT) |
| Visual quality | 1 | Team Panel and Dialog; screenshots f3-01 to f3-05 |
| Trust and sources | 1 | No AI involved; the email's origin is shown (from, via the masked mailbox) |
| **Total** | **9.5 / 10** | Pass (8 or more, no 0) |

## Questions (left-out work, P-582)
* qa: the walk step P13b (`tests/qa/check_qa_r152_walk.ts:149`) looks for the buttons without opening a thread, so it will still fail. It should open `[data-email-thread-toggle]` first. The builder raised the same point.
* Runtime: Pre-existing 3 and 4 above.

## Could not check
A real screen reader. An intended user's own walk without help (D17 and D20 stay with the founder). LCP and CLS under JOURNEY_STRICT (the check does not run in that mode).

**Verdict: Approve** (no open Important)

Reviewer: Approve 5a9a1c74885be5728a6a0d2a64245db8d914219f

## Round 2 (diff only, P-277)

0 Important, 1 Nit, 0 Pre-existing

* Reviewed: commit b7dda58893, only `git diff 5a9a1c7488..b7dda58893` (refile.tsx, thread-panel.tsx, check_r152f3_refile_browser.ts; records skipped, REVIEW.md §2). Not risky: no money, permissions, schema, migration or CI change; the server routes are unchanged.
* Round 1 had no Important. Both round-1 Nits are fixed:
  * Nit 1 (misleading error copy): `refile.tsx:33` no longer claims "Nothing was changed" for an error without the server's answer; it says the outcome is unknown and to reload. Root cause fixed (the words now match what the screen can know).
  * Nit 2 (one guarded path untested): U3 (`check_r152f3_refile_browser.ts:140-148`) moves the email by API while the Un-file confirmation is open, confirms, and expects the stale words, the email still on the other lead and `refiled === "1|move"`. Removing the guard from `unfile` would now fail U3.
* Breaker fixes checked in the diff:
  * M1 (company prospects): a third query asks `/front-office/prospects?type=CORPORATE`; the API defaults to INDIVIDUAL and takes CORPORATE (`api/src/front-office/sales/prospects.ts:212`), so the two lists are disjoint and no option repeats. M3 proves it end to end (label "Company prospect · Zoë Sample Works Ltd (P-00002)", filed `fo-prospect`, one move line); the toast strips the new prefix too (`refile.tsx:97`).
  * m3 (neutral "gone" words), m4 (Close disabled and outside-close ignored while busy, `refile.tsx:104-105`), m6 (`plain()`: NFD, marks dropped, spaces collapsed, applied to both needle and names; M3 searches "  zoe   sample "): read and sound.
  * The Cancel focus wait (`waitForFunction`, 5 s, a miss is a FAIL) is a real wait, not a weakened check.
* m2 and m8 (the 500 caps) left as follow-ups: same cause as round-1 Pre-existing 4; not raised again.

### Findings
5. **Nit: fixed branches with no test (test proves nothing).** `refile.tsx:49,99,167` (`stale(x)`: a server 404/409 refreshes the list, break m1), `refile.tsx:124` (`data-move-more`, m7) and `thread-panel.tsx:66` (key by first message, m5). Removing any of them fails no check: the 404/409 branch is reached only in the window after the pre-read (round-1 Pre-existing 3), and no step seeds more than 20 matches or watches an open thread when one above it leaves. Fix, when this file is next touched: one step that seeds 21 leads with a shared name and expects `[data-move-more]`; the 404/409 branch can be driven by routing the move POST to answer 409 (`page.route`) and expecting the list to refresh.

### Check run (reviewer, isolated copy r152rv :4442, AI_LIVE=off, PLATFORM_IDENTITY=local, US$0)
`npx tsx studio/tests/check_r152f3_refile_browser.ts 4442 xr_studio_r152rv`: **exit 0, 16/16 passed** (M1 ×5, M2 ×3, U3, M3, U1, U2 ×3, R1, 400 px). Axe 0 violations on the section, the panel and the confirmation. Copy stopped afterwards.

### Journey score, round 2
Error recovery goes from ½ to 1 (Nit 1 fixed; stale Move and Un-file both say so and refresh). Other criteria unchanged from round 1. **Total 10 / 10.** Pass.

### Questions (left-out work, P-582)
* m2 and m8 (the 500 caps): the follow-up row the builder names; same as round-1 Pre-existing 4.
* The qa walk step P13b from round 1 is still open (not in this diff).

**Verdict: Approve** (no open Important)

Reviewer: Approve b7dda58893d6c33ccf5d483b5178bb804600ff2d
