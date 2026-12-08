# PL-19 NUMBERS-AGREE: review round 1 (head 67f96a4f69)

**3 Important, 3 Nit, 1 Pre-existing.** Journey score **7.5 / 10** (fails: the pass line is 8). **Verdict: Block** (REVIEW.md wording: Changes). The fixes are clear.

Reviewed: `git diff origin/main...67f96a4f69` (2 commits on 8dcbd81389), the code around it, and my own isolated copy `rev_pl19` on :4497 (Reset to the six, live AI off, US$0).
Ran: `tests/check_setup_checklist.ts 4497` 81/81; `tests/check_pl19_numbers_browser.cjs 4497` 10/10; my own walk at 1440, 1024 and 400 px, keyboard, slow summary and failed summary (`journey-test-reviewer-2026-12-08.md`).
Not a risky PR (REVIEW.md §5): no money, permissions, schema, CI or merge rules.

## What holds (verified, not taken from the builder)
* **One count in the four places the row names.** Visitor visa on Reset to the six shows 7 on the tab badge, in step 5, on the Overview tile and on Review's first step card. Before it showed 7 / 6 / 13 / 14. The other five show 1. To review's row says "7 problems to fix before release" too: `blockers.n` and `counts.blocking` add up the same lists (`api/src/programs.ts:276,292`).
* **The definition (builder's question 1): counting "Nothing to release yet" as 1 is right.** `studio.problems` puts it in Review's list as an error (`api/src/studio.ts:125,490`). Submit is refused on it. To review already counted it (UX-A part 2). Leaving out `no_field_map` keeps V3 B1 (one cause, one count: "Map N forms").
* **The tests are strong on what they cover.** On my copy, three of the six are empty drafts and two have no document line. So if `input.releaseHolds` were dropped, the API check would fail ("counts.blocking is the combination's own blocking list").
* **Skipping the official-pages items in `next` hides nothing a person must do.** Submit and release are not gated on step 1 (`engine/setup-checklist.ts:200`, "Official pages and people are not gated"). No screen offers the confirm control: `web/src/components/before-forms.tsx:33` is read-only and only `api/src/official-pages.ts:99` has it. `doneOf`, the bar, the chip and Needs you are unchanged (`REVIEWS` never held these kinds). `progressOf` already prefers `next.step`. QA-240's Live case is fixed: Live with only step 1 open has no next step.
* **Accessibility and screen sizes:** axe finds no A/AA violation on Review at 1024 px or on the Overview at 1440 px. No sideways scroll at 400, 1024 or 1440 px. The Review tab is reached by Tab and opened with Enter, and its name is "Review and release 7 to fix".

## Findings
1. **Important: Review and release still shows two problem counts on the same page.** Bug class: count left behind. Fixes the symptom on the card only. `web/src/pages/review.tsx:105`: on Visitor visa the first card reads "7 problems block release · 7 forms to map", and the list header a few lines below reads "13 other errors (block submission)", plus the no-document-line box. That is audit P8 / UX-6's "13 problems to fix" again on the same tab. The row says "every place", and the browser check reads only the card (`tests/check_pl19_numbers_browser.cjs:55-58`). **Fix:** give the header the same split, for example "6 other errors block release · 7 forms to map", or group the `no_field_map` rows under their own "Forms to map" line. Use `blockWords` for the error part and have the browser check read `[data-problem]`'s header too.
2. **Important: the setup strip contradicts the new next step.** Bug class: two sources of "current". Root cause is not fixed. The engine's `next` now skips step 1 (`engine/setup-checklist.ts:222`), but `current` is still the first open step (`:217,241`). The strip computes "After …" from `current` (`web/src/components/setup-strip.tsx:39,51`). Result on four of the six (screenshot `pl19-1-overview@1440.png`, Visitor visa): step 2 carries the Next/⧗ mark and is highlighted, and the header says "Next step · Who can be in this application", yet the strip says "After Official pages". Step 1 is the only full-colour action link, "Choose the checklist page", and it goes to a read-only line (QA-240's dead end, now one row lower). Before this PR, `next` and `current` were both step 1, so these pathways agreed; on combinations with no official-pages record it was already so (see Pre-existing P1). **Fix:** set `current` to the first open step that has a doable item, falling back to the first open step, or have the strip use `setup.next?.step ?? current`. Show a `NO_CONTROL_YET` item as plain text, not as an action link. Add a strip check: no "After <step>" on the Next step.
3. **Important: the one count is built from a different problem list than the one Review shows and Submit obeys.** Bug class: parallel computation drifts. `counts.blocking` comes from `programs.ts`'s `draftProblems` (`api/src/programs.ts:207-213`). That list lacks B83's withdrawn-field lines (`withdrawnFieldLines` / `withoutWithdrawnKeys`, `api/src/studio.ts:489-490`), which Review lists and Submit refuses on (`review.tsx:136`, `!!errors.length`). Before, the badge and tile read `d.draft.problems` (`studio.problems`). Now a draft whose only error reads a withdrawn field shows no badge and the tile says "no rule or check problems". The card says "no problem blocks release" while Submit is disabled with "Fix the problems first". The PR makes this worse: the badge was right before. The API check compares the six samples, and none has a withdrawn field. **Fix:** count from one list. Either add the withdrawn-field lines to the rows' draft list, or have the summary take its count from `studio.problems`. Add a check with a withdrawn new field that a draft reads.
4. **Nit: stale comment.** `web/src/pages/workspace/overview.tsx:17-19` still says the Rules and checks tile counts "rule and check problems only", and that "Nothing to release yet" is left to the strip. It now counts both, plus Tests and form/people errors. Reword it so the next builder does not "fix" it back.
5. **Nit: a failed summary leaves the tile on "…" and the card on "counting problems" forever**, with no Try again beside them (`overview.tsx:48`, `review.tsx:82`). Seen by failing `/summary` with a 500. Show "could not be counted" with Retry, as the changes list already does.
6. **Nit: the same number, two phrasings.** To review says "7 problems to fix before release" (`api/src/review-queue.ts` `setupRowWords`). Everywhere else now says `blockWords`. You could also set `blockers.n = checklist.counts.blocking` so the two sums cannot drift.

**Pre-existing P1:** with no official-pages record, step 1 is open with no item, and step 2 already read "After Official pages" on main (`setup-strip.tsx:51`). Finding 2's fix covers it; nothing more is needed here.

## Scorecard (screen-review)
D1 requirement fit: Partly (four places agree; Review's list header does not, finding 1) · D2 data integrity: Partly (finding 3) · D3, D4, D6, D7, D18: N/A (unchanged) · D5 stability: Partly (finding 5) · D8 orientation: Met · D9 flow: Partly (finding 2) · D10 words: Partly ("errors (block submission)" beside "problems block release") · D11 feedback: Partly (finding 5) · D12 visual: Met · D13 accessibility: Met (axe, widths, keyboard; not at 200 % zoom) · D14 team look: Met · D15 speed: Met (Overview 0.4–1.1 s on the six) · D16 testability: Partly (tests miss findings 1–3) · D17, D20: simulated only · D19 closure: Partly (the next step's link lands; the strip contradicts it).
BIC-01 to BIC-20 (EXPERIENCE §6): N/A. This is a Studio (content) screen, not case-side.
Graph (P-86): `graph.mjs` ran (G3 415, G6 23 workspace-wide). Nothing new is attributable to PL-19, and `MODULE.rows/PL-19.md` names its test.

## Questions (left-out work, P-582)
* Does the immigration expert's line "Waiting for the immigration expert: Confirm who can apply", now the next step on all six, need its own row? The author can also clear it by saving the list. Not raised as a finding; this is UX-3 territory.

## Could not check
A real screen reader, 200 % zoom, and an intended user's unaided walk (D17/D20 stay with the founder). Note: the builder's suites ran in this same checkout during the review and rewrote three evidence JSONs. I did not touch them.

**Verdict: Block** (fix 1–3).

Reviewer: Changes 67f96a4f696522d37f077cee836d1f6fae750982

---

# PL-19 NUMBERS-AGREE: review round 2 (head 054cfaabf2)

**1 Important, 1 Nit, 1 Pre-existing.** Journey score **9.5 / 10** (passes). **Verdict: Block** (REVIEW.md §6: an Important still open after round 2 is a Block, and the tech lead decides). The fix is small.

Read only `git diff 67f96a4f69 054cfaabf2` (P-277), 2 code commits: 7518d273ac (my round-1 findings) and 054cfaabf2 (breaker M1–M3, m1). I used my own worktree and an isolated copy `rev2_pl19` on :4497, never the shared checkout. Live AI off, US$0.
Ran on my copy: `tests/check_setup_checklist.ts 4497 xr_studio_rev2_pl19` 85/85; `tests/check_pl19_numbers_browser.cjs 4497` 13/13; `tests/check_b83_undo_withdraw.ts` 183/183. Mutation: I put the round-1 I3 code back the way it was (programs.ts draftProblems without `withdrawnFieldLines`/`withoutWithdrawnKeys`), restarted, and B83 dropped to 178/183 (5 PL-19 count checks fail). Then I restored it. My own walk: `journey-test-reviewer-2026-12-08.md`, round 2 section.
Not a risky PR (REVIEW.md §5).

## Round-1 Important findings
* **I1 (Review and release showed two counts): fixed, root cause.** On Visitor visa the card says "7 problems block release · 7 forms to map". The list header (`review.tsx:108`, `data-validation-count`) says "6 other problems block release · 7 forms to map · 1 warning". That plus the one "no document line" box is 7. The browser check now reads the header and fails on the old "error … block submission" words.
* **I2 (strip contradicted the next step): fixed, root cause.** `current` is now the first open step with a doable item (`engine/setup-checklist.ts:226`). Step 1's checklist-page item is plain words ("Choose the checklist page: no page offers this yet", `setup-strip.tsx:67`), with 0 links in step 1. No "After …" shows on the Next step for the author, approver or expert on the six. There are engine checks for the no-record case too.
* **I3 (count built from another list): fixed, root cause.** `programs.ts:217-218` builds the rows' draft list with the same withdrawn-field helpers as `studio.problems`. The B83 checks compare `counts.blocking` with the combination's own list across 7 kinds of reader, and they fail without the fix (my mutation above).
* Round-1 Nits 4 and 5: fixed. "count not loaded: Retry above" shows on the tile, and the card says "the problem count could not be loaded". Nit 6 is answered (kept, a later row).

## Breaker fixes (the three questions asked)
* **M1, `useAction` in shared `web/src/lib/api.ts:94`: safe for every lane.** It only adds an `invalidateQueries(["combination-summary", id])` when an action already invalidates `["combination", id]` or `["config", id]`. Every `useApi` with those prefixes holds a combination id (11 call sites checked), so no other lane's key is touched. The cost is one more summary GET after a draft write (server cache warm 24 ms). No mutation result, toast or error path changes.
* **M2, other draft-changing writes without an audit line:** none found among the removals I checked: the requirement removal (`studio.ts:838`), field retire (`:666`), form remove (`:1002`), bulk line add and remove (`lines-bulk.ts:243-244`), and the bulk undo (`:402`). The search was not exhaustive (other API files). `rows()` also keys on drafting jobs, proposals, intake and source entries (`programs.ts:119-126`).
* **M3: yes, one state says "Nothing to do" while a person can act.** Finding 1 below.

## Findings
1. **Important: a Live pathway whose "Who can be in this application" is unconfirmed now has no next step, and the header says "Nothing to do".** Bug class: hidden open step. This fixes the symptom of M3, not the cause.
   * **What changed:** `engine/setup-checklist.ts:222-223` now skips `confirm_people` (`contracts/setup-checklist.ts:35`) as a next step for every viewer. But the item is still open. The strip still links it for the author, and the contract comment says the author confirms it by Edit and Save on Forms.
   * **The result:** take a Live pathway (no draft changes) where only step 2 is open, because the people list was never saved or there is no applicant role. Then `next` is `null`, and `combination.tsx:195` reads "Nothing to do: firms can open cases on it". On the same page, the bar says "Next release: 1 of 5 step to do" and the strip shows step 2 open with the "Confirm who can apply" link. Before this commit the header named it (with the wrong "Waiting for the immigration expert" words, which is what M3 was about).
   * **Evidence:** an engine probe with `setupChecklistOf` (`live`, `people.saved: false`) gives `{"next":null,"current":"people","bar":{"next":"Next release: 1 of 5 step to do"},"steps":[…["people","todo",["Confirm who can apply"]]…]}`.
   * **Is it reachable:** yes. On the configured checkpoint, 4 of 5 Live pathways have `confirm_people` open (Visitor visa, LMIA inside Canada, Express Entry stream, Spouse). Release is not gated on people (`engine/setup-checklist.ts:201`). Their other open items are proposals and editions, and once those are rejected or dismissed, nothing is left but step 2. On the six, `participantsBy` is unset, so any of them reaches this state after its first release.
   * **Why the tests miss it:** `tests/check_setup_checklist.ts:41` tests only a draft, where Submit is next anyway.
   * **Fix:** fix the cause. `confirm_people` is open with `tier: "expert"` (`api/src/programs.ts:268`), but the person who can close it is the author. Give it the author's tier (the approver and the expert then read "Waiting for the configuration author: Confirm who can apply" with "See it on Forms") and take it back out of the header's skip list. Alternatively, while `next` is null and an open item remains, have the header name the open step in words instead of "Nothing to do". Add an engine check: a Live pathway with only `confirm_people` open never reads "Nothing to do".
2. **Nit: string surgery for the list words.** `review.tsx:108` builds "N other problems block release" with `blockWords(otherBlocks).replace(/^\d+ /, "")`. A change to `blockWords` would quietly break it. A `blockWords(n, { other: true })` or a small shared helper would hold.

**Pre-existing P2:** `nextReleaseWords(1)` says "Next release: 1 of 5 step to do" (singular "step" after "of 5"), in `contracts/status-words.ts`, not in this diff.

## Scorecard (screen-review, what changed since round 1)
D1 requirement fit: Met (every place agrees, the list too) · D2 data integrity: Met (I3 with a mutation-proved test) · D5 stability: Met (failed count says so, with Retry) · D9 flow: Partly (finding 1) · D10 words: Met · D11 feedback: Met · D13 accessibility: Met (axe clean on Overview and Review at 1024 px; no sideways scroll at 400, 1024 or 1440 px; step 1 has no dead link to tab to) · D16 testability: Partly (no Live case for finding 1) · D19 closure: Partly (finding 1). The rest are unchanged from round 1.

## Questions (left-out work, P-582)
* The round-1 question stands: "Confirm who can apply" has no expert control. Finding 1's fix gives it the author's tier, but the expert's own confirmation is still a later row.

## Could not check
A real screen reader, 200 % zoom, and an intended user's unaided walk (D17/D20, the founder's). Finding 1 is from the engine and the checkpoint's data. I did not walk a pathway to that state in the browser (I did not reject every proposal and dismiss every edition).

**Verdict: Block** (fix 1; the tech lead decides per REVIEW.md §6).

Reviewer: Block 054cfaabf2

---

# PL-19 NUMBERS-AGREE: Fresh reviewer (whole head 1fcde81ee2)

**0 Important, 1 Nit, 2 Pre-existing.** Journey score **9.5 / 10** (passes). **Verdict: Approve.**

I had no earlier round on this PR (REVIEW.md §6). I read the whole change, `git diff 8dcbd81389 1fcde81ee2` (studio code and tests), and formed my view before I read rounds 1 and 2 and the break report. I worked in my own worktree at 1fcde81ee2 with an isolated copy `rev3_pl19` on :4497, never the shared checkout. Live AI was off, US$0. The worktree and copy are removed.
Ran on my copy: `tests/check_pl19_numbers_browser.cjs 4497` **13/13**; `npx tsx tests/check_setup_checklist.ts 4497 xr_studio_rev3_pl19` **87/87**. My own walk covered Visitor visa on Demo › Reset to the six at 1440 px as user-A, user-B and user-C (`journey-test-reviewer-2026-12-08.md`, fresh-reviewer section).
Not a risky PR (§5). `actsOn` changes who a checklist item waits for, but the only server 403 that reads it is official-pages `mayAct` (`api/src/official-pages.ts:73`), and that is unchanged for `confirm_pages`/`choose_pages`.

## What holds (my own view)
* **One count (UX-6, Done-when 1).** `counts.blocking` (`engine/setup-checklist.ts:159-160`) and To review's `blockers.n` (`api/src/programs.ts:296`) add up the same lists: draft errors other than `no_field_map`, plus the empty draft and missing line problems. The badge (`combination.tsx:89,128`), step 5 (`summaryOf`), the tile (`overview.tsx:23`) and Review's card (`review.tsx:83`) all read that one number. Walk: Visitor visa reads 7 everywhere for all three people. Tab name "Review and release 7 to fix". The list header reads "6 other problems block release · 7 forms to map · 1 warning", plus 1 box, which makes 7. To review says 7 too. The other five read 1.
* **A next step a person can take (UX-3, QA-240, Done-when 2).** `NO_CONTROL_YET` items are never `next` or `current`. The strip shows them as words ("Choose the checklist page: no page offers this yet"). "No page matches" appears nowhere a person reads. The author's header, "Confirm who can apply", lands on Forms `people:card`, where "Show and edit" is offered. The approver and the expert read "Waiting for the configuration author: Confirm who can apply (Not confirmed yet) · See it on Forms". No "After …" shows on the Next step, and there are no page errors.
* **Tests prove the claims.** Engine fail cases cover a field map not counted, the checklist page never next, and no record or the Live state with only people open. The API parity check runs on 6 started samples × 3 people, plus the rule add/remove round trip. The browser check walks the 4 places, the list header, 18 next-step links and axe.

## Earlier Important findings
* Round 1 **I1** (two counts on Review): fixed, root cause. The list header uses `blockVerb`, `data-validation-count` (`review.tsx:108`), and adds up on my walk.
* Round 1 **I2** (strip contradicted next): fixed, root cause. `current` is the first doable open step (`engine/setup-checklist.ts:230`), and step 1 has no link.
* Round 1 **I3** (count from another list): fixed, root cause. `withdrawnFieldLines`/`withoutWithdrawnKeys` are in the rows' list (`programs.ts:217-218`), and round 2 proved it by mutation. I did not re-run B83.
* Round 2 **finding 1** (Live with only people open read "Nothing to do"): fixed, root cause. `confirm_people` is the author's whatever its tier (`engine/setup-checklist.ts:54`) and is a next step again. The engine check "Live with only who can apply open" passes, and the walk shows the waiting words for B and C.
* Breaker M1 (summary not refreshed: `web/src/lib/api.ts:94`), M2 (rule removal audited: `api/src/studio.ts:924-928`), M3 (covered by round 2 finding 1), m1 (retired shows no count: `overview.tsx:23`, `combination.tsx:139`) and m2 (failed count said): all fixed, and the browser check covers M1 and M2.

## Findings
1. **Nit: "no problem blocks release · 7 forms to map" says nothing blocks a release that is blocked.** Bug class: misleading empty state. `web/src/pages/review.tsx:83`: when only forms with no field map remain, the card says "no problem blocks release", yet a form with no field map holds the release (V3 B1, `engine/setup-checklist.ts:86-88`). **Fix:** when `blocking === 0 && toMap`, say "7 forms to map before release" alone.
* Round 1 Nit 6 (To review says "problems to fix before release", not `blockWords`) still stands. I am only referring to it here, not raising it again.

**Pre-existing P3:** on the Overview, the Rules and checks tile turns its value "0 rules · 0 checks" red whenever any problem blocks release. The problem can be a form or a document line (`overview.tsx:47`, `tone={errors ? "danger" : …}`). It was already red on main, where the tile counted Forms errors. Fix later: put the tone on the link only.
**Pre-existing P4:** the strip links every open item for every viewer. So the approver and the expert get an underlined "Confirm who can apply" link on step 2 that they cannot act on (`web/src/components/setup-strip.tsx:68`). The header beside it already says it waits for the author.

## Questions (left-out work, P-582)
* `confirm_people` now ignores its expert tier (`engine/setup-checklist.ts:54`). The expert's own confirmation of who can apply (P-176 Q1, `participantsConfirmedAs`) needs its own row. When it lands, this line and `NO_SCREEN_YET` must change back.

## Could not check
I used scripted headless Chromium, not a visible browser. I did not check a real screen reader, 200 % zoom, or an intended user's unaided walk (D17/D20, the founder's). I did not repeat the 400/1024 px widths or the failed-summary run (round 2 did, and the code there is unchanged since).

**Verdict: Approve** (no open Important).

Fresh reviewer: Approve 1fcde81ee2
