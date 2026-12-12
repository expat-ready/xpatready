# Review: CP1-UPLOAD-STATE (branch claude/serene-gates-p08d8t), round 1

Head reviewed: `4ce22cb911f0f735e27bc78242c547e0149b32b7` against origin/main `7af19e53f`. Reviewer context: fresh, did not build it.
Not a risky PR (REVIEW.md §5): no money, permissions, schema, migration, CI or merge rules. The contract change is additive (`checking`).

**0 Important, 3 Nit, 0 Pre-existing**

## What I ran
* `check_cp1_upload_state_browser.ts` on my own isolated copy `cp1rv` :4471 (`PLATFORM_IDENTITY=local`, never :4400). Result: **14/14 passed, exit 0**.
  U1 checking line at once (`"atOnce":"Uploaded ✓ — we're checking it"`, file line too, 409 underneath, focus back).
  U2 "Sent ✓" with no reload. U3 "Needed again", the plain removal words, the upload button offered again, 409 then 410. U4 SCAN_PENDING
  keeps the checking words and does not reopen. U5 375/1024/1440 with no sideways scroll, axe shows 0 violations, no page error.
* `node product/tools/graph.mjs --check`: exit 0 (G1, G2, G4 and G5 are 0).
* Code read: `contracts/person-link.ts`, `api/src/case-checklist.ts:42-46,183-185,211-225`, `web/src/runtime/link-page.tsx:175-238`, the test.

## The "Done when" lines against the evidence
| Done when (row) | Proved by | Would it fail without the change? |
|---|---|---|
| Checking line at once and until the scan answers | U1, U3/U4 at-once, U4 | Yes. The mutation in the PR body exits 1. The `?? LINK_FILE_WORDS.checking` fallback (`link-page.tsx:234`) covers the gap before the list refetch holds the file |
| Clean shows as sent | U2 (no reload) | Yes. Without `refetchInterval` (`:185`) nothing refetches after the scan, and headless sends no focus events |
| Infected reopens with a plain message, never served | U3 (UI) + 409/410 underneath | Yes for "Needed again" (new in this diff). 410 comes from the existing gate (`scan/gate.ts`) |
| Scanner ERROR stays checking, never reopens | U4 (real `not_found` ERROR → SCAN_PENDING) | Yes. `checking` covers SCAN_PENDING (`case-checklist.ts:185`) |
| Keyboard, axe, 375/1024/1440 | U1 Tab/Enter, U5 | Yes |

Correctness notes, checked and fine: `reopened` (`link-page.tsx:220`) needs `takes_file`. `UPLOAD_FROM` (`contracts/documents.ts:14`) includes `received`, `being_checked` and `approved`, so the reopened line still offers the upload. The staff state is untouched (AG-9-21). A file with no `plat_file` row (pre-rail) reads "Sent ✓". Every rail upload has a scan row, so a fresh link upload never skips the checking line. The poll only runs while the tab is visible (react-query default), and a 401 still ends the session (`:187`). Rows are keyed by `l.id`, so the 4 s refetch keeps each line's upload state.

## Findings
1. **Nit: duplicated message.** `web/src/runtime/link-page.tsx:234`. After a quarantine the status line repeats the file line's full removal sentence. The same line then shows it twice: "infected-….pdf · Removed: this file could not be kept. Please upload it again. Upload a new file… Removed: this file could not be kept. Please upload it again." (my run, U3 output). Fix: when `mine?.removed`, have the status line say a short word ("Removed") or nothing. The file line already carries the ask.
2. **Nit: poll with no limit.** `web/src/runtime/link-page.tsx:185`. A file held SCAN_PENDING for good (GuardDuty's final ERROR has no retries, `api/src/platform/files/scan/guardduty-scan.ts:18`) makes an open page call `/api/link/documents` every 4 s until the session ends. Fix: back off, or stop polling after a few minutes and let a reload refresh it. The row's behaviour stays the same.
3. **Nit: name shadowing.** `web/src/runtime/link-page.tsx:209`. The local `const mine` shadows the module-level `mine()` at `:143`. Fix: rename it (e.g. `newFile`).

## Questions (left-out work, for the Lead's X-row or register row; P-582)
* **Platform client words disagree (the PR's Question 1).** `api/src/platform/files/scan/words.ts:10-17` still says "the client is never told a file is being checked" (AG-9-55, PF-F3 part 6, platform file scan). The link now tells the client (CP-1-39, CR-654). This is a requirement conflict (team AG-9-55 versus CP-1-39). Per AGENTS.md rule 2 it goes to the founder, and it is correctly kept out of this PR. I agree with a follow-up row.
* **Set lines (C6.15).** `reopened` needs *every* current file on the line removed. On a line with set members, one infected member leaves the pill on the staff state words, not "Needed again". The member's own file line still shows the removal words and its "Upload <member>…" button. The row does not name sets, and U1–U5 do not cover them. Say in a row whether the pill should reopen per member.
* Wording is Sample ("Uploaded ✓ — we're checking it", "Sent ✓", "Needed again"). It waits for the founder's copy pass (the PR's Question 2).

## Screen-review summary (skill `screen-review`; client-link section, no `screens/NN/concept.md` for this row)
Concept fit: all four states in the row are present and behave as written. Words are plain and match the row. Keyboard path works and focus comes back to the button (WCAG 2.4.3, focus order). axe shows 0 at 1024/1440. No sideways scroll at 375/1024/1440. Server side: the file is not served while it is checked (409) or once removed (410), with no new route and no change to authorisation. No per-row requests: one list query, polled only while a file is checking. Graph check is clean. BIC-01–20 scorecard: N/A (client-side link, not a case-side screen). I did not check 200 % zoom by hand.

## Journey test (skill `journey-test`, reviewer role; the one journey score for this check)
Persona: the partner on their own link (client). Journeys: J1 upload a clean PDF by keyboard at 375 px and see it checking, then sent. J2 upload an infected test file, see it removed and the line reopened, then upload again. J3 the scanner cannot read the file, so it stays checking and the line does not reopen. J4 reload mid-check (U4 reloads, and the states survive). J5 1024/1440 px. All replayed by the builder's script on my copy, headless. Data underneath: one `case_document` per upload, `plat_file` states CLEAN / QUARANTINED / SCAN_PENDING exactly, bytes 409/410.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | U1–U4 pass |
| Next step obvious | 1 | The reopened line offers "Upload a new file…" (U3) |
| Plain words | 1 | No "virus", "EICAR" or "infected" in the client's words (U3 regex) |
| Feedback and state | 1 | Checking at once, then sent or removed, with no reload; `role=status` |
| Correct data | 1 | Scan states and the 409/410 underneath match |
| Error recovery | 1 | Infected → re-upload offered. Scanner ERROR → stays checking, not reopened |
| Accessibility and screen sizes | ½ | axe 0, keyboard and widths pass. No real screen reader, no 200 % zoom check |
| Speed | ½ | About 1 min to "Sent ✓" (one scan sweep, by design). LCP/CLS were not measured (`JOURNEY_STRICT` is not in this script) |
| Visual quality | ½ | Removal sentence shown twice (Nit 1) |
| Trust and sources | 1 | Sample wording marked in code and the PR, no AI involved |
**Score 8.5 / 10. Pass (8+, no 0).** To raise it: fix Nit 1, and add `JOURNEY_STRICT=1` timings to the script.
Not tested: a visible-browser walk by a person (I used the headless replay), a real screen reader, an intended user's unaided walk (D17/D20, which stay with the founder), two tabs uploading on the same line.

**Verdict: Approve** (no open Important; the three Nits are optional).

Reviewer: Approve 4ce22cb911f0f735e27bc78242c547e0149b32b7

## Round 2 (diff only, P-277): 4ce22cb911..5c92b8030eb084883e67d09a9e5451a362032fe3

**1 Important, 2 Nit, 0 Pre-existing**

Read: `git diff 4ce22cb911..5c92b8030e -- ai-workers` only (`web/src/runtime/link-page.tsx`, `contracts/person-link.ts`, `tests/check_cp1_upload_state_browser.ts`, and the records). Ran on my own copy `cp1rv2` :4473, PLATFORM_IDENTITY=local (never :4400), built from 5c92b8030e: `check_cp1_upload_state_browser.ts` **16/16, exit 0**. The copy was stopped afterwards. I did not run j_64, so no tracked PNGs changed.

### Earlier findings
* Breaker M1 (Major: a failed repeat ask threw away an upload running on another line): **fixed, root cause.** `link-page.tsx:196` `q.isError && !q.data` keeps the lines mounted, so no upload is aborted. A 401 still ends the session through the effect (`:194`), which is unchanged. U6 passed in my run (`refused6: 2, listKept: true, done6: true`, a new stored doc). The builder's mutation shows U6 fails without the guard.
* Breaker m1 / round 1 Nit 2 (repeat asks never end): **fixed** (`:186-191`). The page asks every 30 s after 2 minutes. See Nit 2 below for a side effect.
* Round 1 Nit 1 / breaker m3 (removal sentence said twice; nothing announced after a reload): **fixed as written.** U3 now checks the sentence is said once. The file lines are an `aria-live="polite"` wrapper (`data-link-files`), so a change to sent or removed is announced after a reload too. But the new status word adds Important 1.
* Round 1 Nit 3 (`mine` shadowing): **fixed** (`newFile`).
* Breaker m2 ("Received" while checking): answered as Question 3 (copy pass). Accepted: it is Sample wording, not logic.
* The `[data-upload-words='done']` waits (j_64 :115/:221/:269/:323, j_66 :88): still met, because the phase attribute is unchanged and the span always has text when done. j_64 asserts no done words.

### Findings (in the round 2 diff)
1. **Important: contradictory state words** (the fix adds them). `web/src/runtime/link-page.tsx:243`. The status line now says "Upload complete" whenever the list holds the new file, also after the file was **removed**. My U3 output and screenshot (`product/screens/CP1-UPLOAD-STATE/u3-375-removed.png`, git-ignored) show: "Needed again · infected-….pdf · Removed: this file could not be kept. Please upload it again. [Upload a new file…] Upload complete". The client is told in one line that the file was not kept and that the upload is complete. This is the one outcome where the client must act. Before this diff, the line said the same sentence twice, which was clumsy but consistent. Fix: when `newFile?.removed`, the status line says a short word that agrees with the file, such as "Not kept" (Sample), per round 1's Nit 1. Keep it **non-empty**, because an empty span is not visible and the `[data-upload-words='done']` waits (j_66 :88, U6) would time out. Add a check to U3 that the bad line's status line is not `LINK_FILE_WORDS.uploaded`. This is a symptom-level fix of a wording choice, so no root cause is in question.
2. **Nit: slow asking carries over to new uploads.** `link-page.tsx:189`. `checkingSince` resets only when nothing on the page is checking. Once one file is held SCAN_PENDING for good (the U4 case), every later upload on that page view is asked about only every 30 s. "Sent ✓" then comes up to 30 s later than it would at 4 s. Fix: reset `checkingSince` when a new file id starts checking, for example by keying it on the set of checking ids.
3. **Nit: test proves less than it says.** `tests/check_cp1_upload_state_browser.ts:190`. `refused6 >= 2` also counts the repeat ask that the upload's own end triggers (`invalidateQueries`, `link-page.tsx:226`). With about 2.4 MB in 1 MB chunks at 2.5 s each, the upload takes about 8 s, and the second 503 can come after it ends. `listKept` proves the fix, but "during a slow upload" is not pinned down. Fix: count only the 503s answered before the last PATCH completes, or assert `data-upload-words` is still `uploading` when the second 503 is sent.

### Journey test (reviewer, round 2, headless replay of the check at 375 / 1024 / 1440 px)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | U1–U6 pass |
| Next step obvious | 1 | "Upload a new file…" is offered on the reopened line |
| Plain words | 1 | No virus or scanner words |
| Feedback and state | ½ | "Upload complete" beside the removal words (Important 1) |
| Correct data | 1 | 409/410 underneath; the replacement is stored in U6 |
| Error recovery | 1 | A failed repeat ask keeps the list and the running upload (M1 fixed) |
| Accessibility and screen sizes | ½ | axe 0 and no sideways scroll; polite live region added. No real screen reader, no 200 % zoom |
| Speed | ½ | About 1 min to "Sent ✓"; up to 30 s later after a stuck file (Nit 2); no LCP/CLS timings |
| Visual quality | ½ | Contradictory words on the removed line (Important 1) |
| Trust and sources | 1 | Sample wording marked |
**Score 8 / 10. Pass (8+, no 0).** To raise it: fix Important 1.

**Verdict: Block** (round 2 with Important 1 open; per REVIEW.md §6, the tech lead decides). To fix: Important 1. Nits 2 and 3 are optional.

Reviewer: Block 5c92b8030eb084883e67d09a9e5451a362032fe3

## Fresh reviewer (REVIEW.md §6, after two rounds): whole head 2aa82778e6db6841696ccd8523b4f355037d2892 against origin/main 7af19e53f

**0 Important, 2 Nit, 0 Pre-existing**

Reviewer context: fresh. I had no earlier round on this PR. I read the whole diff (`git diff 7af19e53f..2aa82778e6 -- ai-workers`) and formed my view before I read the rounds above and the break report. This is not a risky PR (REVIEW.md §5): it adds the `checking` field and touches no money, permissions, schema, migration, CI or merge rules.

### What I ran (own isolated copies, PLATFORM_IDENTITY=local, never :4400; each copy stopped, the working tree clean afterwards)
* `check_cp1_upload_state_browser.ts` on `cp1fr` :4474: **16/16, exit 0**. Results: checking words at once (U1, U3/U4), a 409 while checking, "Sent ✓" with no reload, "Needed again" with "Not kept" on the status line, then a 410. SCAN_PENDING kept the checking words and did not reopen the line. axe found 0 issues at 1024 and 1440 px, with no sideways scroll at 375, 1024 or 1440 px. U6 (`refused6: 2`) passed, and there were no page errors.
* Mutation (the Done-when line "a mutation dropping the checking line fails it"): I set `CLIENT_SCAN_WORDS` SCANNING/SCAN_PENDING to `LINK_FILE_WORDS.sent` (`api/src/case-checklist.ts:46`) and ran it on `cp1mu` :4476. Result: **12/16, exit 1** (U1 ×2, U3/U4, U4 fail). I reverted it with `git checkout`.
* `check_pff3_scan.ts`: **51 passed, 0 failed, exit 0**. Walk `j_66.ts` on `j66fr` :4475: **16/16, exit 0**. Neither file is in the diff ("pass unchanged" holds).

### Earlier findings
* Round 2 Important 1 (contradictory "Upload complete" beside the removal words): **fixed** (symptom-level wording fix, which is all it needed). `link-page.tsx:245` now says `LINK_FILE_WORDS.notKept` when `newFile.removed`. U3 asserts it ("… Upload a new file… Not kept" in my run).
* Round 2 Nit 2 (slow asking carried over): **fixed**, `link-page.tsx:190-191`. A new checking id resets the 2-minute fast window.
* Round 2 Nit 3 (U6 counted the ask that ends the upload): **fixed**, `tests/check_cp1_upload_state_browser.ts:186`. Only asks made while the status is not `done` are counted.
* Break M1, m1 and m3: fixed, as round 2 recorded. Break m2 ("Received" pill while checking) and round 1's Questions (platform client words in `scan/words.ts:8-17`, set lines) are still open. They are not raised again here; see Questions.

### Findings (whole head)
1. **Nit: state goes stale after a failed refresh.** `web/src/runtime/link-page.tsx:184-192` with `:228`. When the upload ends, the page asks for the list again (`invalidateQueries`). If that one ask fails (a 503, or a dropped phone connection), `q.data` still holds the old list, which has no checking file in it. `refetchInterval` then returns `false`, so the page stops asking. The status line stays on "Uploaded ✓ — we're checking it" (`!newFile`), and the client is not told about an infected file until the window regains focus or the page reloads. Fix: keep asking (`CHECKING_POLL_MS`) while any line's upload is `done` and its new file is not in the list yet, for example by holding a page-level "awaiting" flag that `start()` sets. Since U6 makes asks fail on purpose, it could cover this case too.
2. **Nit: test proves less than its name says.** `tests/check_cp1_upload_state_browser.ts:98-99,118`. U1 says "the status line reads the checking words at once", but `atOnce` counts the checking words anywhere in the row. In practice the list's re-ask lands before the check runs, so the count comes from the file's own line. My mutation run shows the status line already at "Upload complete" when the check ran. The row's promise ("the client sees it at once") is still proven. The status-line branch (`link-page.tsx:245`, `!newFile`) is not. Fix: rename the assertion to "the row reads the checking words at once", or hold the documents GET in a route and assert the status span's text.

### Questions (left-out work, P-582; already raised above, referred to by number, not repeated)
* Round 1 Question 1 (the client words in `scan/words.ts` disagree with CP-1-39), round 1 Question 2 (set lines and the "Needed again" pill per member), and break m2 / round 2 Question 3 ("Received" pill beside the checking words; Sample copy). All three are still open and belong to the Lead or the founder's copy pass.

### Screen review (skill `screen-review`; client link documents section, no `screens/NN/concept.md` for this row)
The concept fits the row's four states, and the words are plain, with no virus, scanner or EICAR words for the client. Keyboard: Tab reaches the upload button, Enter opens the chooser, and focus comes back to the button (WCAG 2.4.3, focus order). Changes to a file line are announced through a polite live region. The API is unchanged apart from the additive `checking` field, and each file carries only id, file_name, words, removed and checking. The 409/410 gate is untouched. There is one list query, asked again only while a file is checking. BIC-01–20 scorecard: N/A (client link, not a case-side screen). I did not check 200 % zoom by hand.

### Journey test (skill `journey-test`, reviewer role; the one journey score for this check)
Persona: the partner on their own link. J1: upload a clean PDF by keyboard at 375 px, see it checking, then "Sent ✓". J2: upload the EICAR test file, see it removed with "Needed again", then upload a new file. J3: the scanner cannot read the file, so it stays checking and is not reopened, also after a reload. J4: 1024 and 1440 px. J5: list asks fail during an upload on another line. All were replayed headless by the check on my copy. Underneath: `plat_file` CLEAN, QUARANTINED and SCAN_PENDING as expected, bytes 409 then 410, and a new `case_document` stored in U6.
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | 16/16 |
| Next step obvious | 1 | "Upload a new file…" on the reopened line |
| Plain words | 1 | U3 regex: no virus, EICAR or infected words |
| Feedback and state | ½ | "Received" pill beside "we're checking it" (break m2), and Nit 1 |
| Correct data | 1 | Scan states and 409/410 match |
| Error recovery | 1 | Re-upload offered; failed asks keep the list and the running upload |
| Accessibility and screen sizes | ½ | axe 0, keyboard and widths pass. No real screen reader, no 200 % zoom |
| Speed | ½ | About 1 min to "Sent ✓" (one sweep); no LCP/CLS timings |
| Visual quality | 1 | The status word now agrees with the removal ("Not kept") |
| Trust and sources | 1 | Sample wording marked; no AI |
**Score 8.5 / 10. Pass (8+, no 0).** Not tested: a visible-browser walk by a person, a real screen reader, an intended user's unaided walk (D17/D20 stay with the founder), and two tabs uploading on one line.

**Verdict: Approve** (no open Important; Nits 1-2 are optional).

Fresh reviewer: Approve 2aa82778e6db6841696ccd8523b4f355037d2892
