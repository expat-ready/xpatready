# PF-22s part 5 review: Views menu and More filters (R1.95, PR #4880), round 1

Reviewer: a fresh context, not the builder. Head reviewed: `4909b516307bbc4c835a346e51cc2b1efe6039a7` (branch claude/gracious-noether-78cotd).
Rules: root `REVIEW.md` and the `screen-review` and `journey-test` skills. Concept: `concept-draft.md`, `challenge.md`, `design/draft-views-menu.html` frames B-M, and Lead 14's approval of 4 Dec (M1, M3, question 3).
Copy: isolated `rev_pf22s` on :4447 (screens ports), `PLATFORM_IDENTITY=local`. `tests/check_pf22s_views_browser.ts 4447 xr_studio_rev_pf22s` passed **37/37**. I also ran two probe scripts of my own in the scratchpad (not committed).

**Summary: 2 Important, 3 Nit, 1 Pre-existing.** Journey score **7.5/10**, below the pass line of 8 (`journey-test-reviewer-views-2026-12-04.md`).

## Findings
**1. Important: the Board ignores `empty`, so a shared sources view shows a view.own viewer every prospect they have** (Lead M3, BR-13 "never more than the viewer sees", AG-2-23 r6). Bug class: guard missing on one path, plus a test that proves only the other path.
* Evidence: as the Case Officer (view.own), I opened the shared view "Walk-ins" on the Board. The API answers `applies: {}, empty: true`. `views-menu.tsx:74-76` therefore keeps it on the Board with no source, and `pipeline-page.tsx:53-57` (`BoardView`) has no `useSavedList`/`nothing` guard. The Board shows Ana and Ben, all of their prospects, while the notice above it says "…so the view shows nothing for you". This is the failure challenge M3 names ("the Agent sees **all** their leads"). The List path is guarded (`pipeline-page.tsx` ListView `saved.nothing`). The BR-13 fail line (`check_pf22s_views_browser.ts:172-174`) runs only on the List, so the Board gap passes 37/37.
* Fix: in `BoardView`, read `useSavedList("fo.pipeline.individual", "fo_prospect", ["source"], params)`. When `nothing` is set, do not fetch the board or its list, and show "None of the prospects you may see match this view." Alternatively, make `apply()` open the List for an `empty` view. Add a BR-13 fail line on the Board: the Case Officer opens "Walk-ins" from the Board and sees no Ana or Ben card and sees that line.

**2. Important: on Leads, "Clear owner and dates" shows for a custom-field filter alone and does nothing** (`leads-page.tsx:56`, `:104`). Bug class: a shared variable takes on a second meaning.
* `more` now ends with `saved.qs`, so the button's condition `more ?` is true when only a `cf.` word is set. Its `go(…, {owner:"",from:"",to:""})` keeps the cf words through `keepViewWords`, so the click changes nothing and the button stays. Probe: `/front-office/leads?view=all&cf.nationality=x` shows the button. After the click the address is `?cf.nationality=x&view=all` and the button is still there.
* Fix: base the button's condition on the owner and date words only (for example `const narrowQs = …; const more = narrowQs + saved.qs;` and `{narrowQs ? <Button …>}`).

**3. Nit: the Save panel names a custom-field part by its key, without the value** (`views-menu.tsx:66`). It shows "referral partner (custom field)" where frame D has "Referral partner is Maple Law". Use the field label and `cfWords` (the chip's words). Bug class: copy differs from the concept.
**4. Nit: at 375 px the menu stays a 340 px popover, not frame B's bottom sheet** (`views-menu.tsx:134`). There is no sideways scroll and axe is clean, so this is only a concept mismatch.
**5. Nit: an axe call has its error swallowed** (`check_pf22s_views_browser.ts:218`, `.catch(() => undefined)`). A thrown axe run on that state passes silently, although the next line checks the same page with the menu open. Drop the catch or the line. Bug class: test proves less than it says.
**6. Pre-existing (API on main, `api/src/front-office/sales/saved-view-lists.ts:69`): an `empty` view is headed "1 filter part no longer applies".** Challenge M3 says a source that still exists in the firm is not "no longer applies". The web shows the API's `droppedLine` as the notice title on top of "None of the … match this view". Log it for PF-22v: in the read mode, say the source as "none you can see" and keep it out of the dropped count.

## Builder's stated deviations
* **More than a one-line embed:** accepted. `useSavedList` (cf words and the empty guard), `keepViewWords` in Leads' `go()` and one empty-view branch are needed for BR-13 and BR-16, and each is small. Finding 1 asks for the same embed on the Board.
* **More filters on the Board opens the List:** accepted. It follows M1 ("custom-field filtering on the Board: Not built"), and the dialog says "The Board shows sources only: the filter opens the List." before the person applies it.
* **The test takes view.all off CASE_OFFICER in its own throwaway database:** accepted. It changes only the test copy (`:51`), and the setup line `:123` proves the result: a view.own viewer.

## Concept fit (frames B-M, BR-11..16)
Present and behaving on the List: B (sections, owners labelled, leaver, "No view", Find from 10), C (actions by `canChange`, Share only with `canShare`), D (name check, radio off with the reason), E (Changed, Replace view, Save as a new view, Discard), F (delete confirm, shared wording), G (dropped part named, Replace to drop it), H (view.own line), I, J (Try again, "The filters still work"), K, L (refused cf part named, Remove it, the rest applied), M (Board opens the List, "Back to the Board"). BR-11..16 each have a pass line and a fail line. The gap is BR-13 on the Board (finding 1). Stale PATCH and DELETE send `version`, a save sends `requestId`, and the server decides who may change what (`canChange`, 403, 404). There are no per-row requests.

## D1-D20 (out of 5)
D1 4 (all frames, apart from finding 1) · D2 4 (version on PATCH and DELETE, request id on POST) · D3 5 (one module, two lists) · D4 4 (dropped parts are named; the Board does not honour empty) · D5 4 (reload, Discard and stale Reload all hold) · D6 4 (shared changes audited by the API) · D7 N/A (no AI) · D8 5 (the "Views: name" chip, "Opened in the List") · D9 4 · D10 4 (Nit 3) · D11 4 (Saved, Changed, failure notices; finding 2) · D12 4 (team Panel, Dialog, Notice) · D13 4 (keyboard save, 720 px = 200 % of 1440 and 1024 px clean, axe clean; finding 4) · D14 5 · D15 4 (Leads first view 1.6 s on the copy, no extra request per row) · D16 3 (BR-13 tested on the List only) · D17 and D20 simulated only · D18 4 (shared by whom, former staff) · D19 4 (Board to List to view and back).

## BIC-01..20
N/A: not a case-side screen (concept §4c, EXPERIENCE §6 scope).

## Graph (P-86)
`graph.mjs` reports GET and POST `/platform/saved-views` as reached. It lists PATCH and DELETE `/:id` under G3 ("no page uses it"), but this test does exercise both, through the screen and the API (`:190-204`, `:229-234`). The graph does not follow the template path `` `/platform/saved-views/${v.id}` ``. That is a tool gap, not a finding.

## Questions (left-out work, P-582)
* Corporate pipeline (`fo.pipeline.corporate`) has no Views menu yet, as challenge m5 expected. Is there a row for it?

## Could not check
* Mutation runs: I did not rerun the builder's five, because I was not to edit code. Reading the BR-13 line shows it needs text that only the guarded branch writes, and probe 1 shows what the screen does without that guard.
* A real screen reader, and an intended user's unaided walk (D17, D20).

Reviewer: Changes 4909b516307bbc4c835a346e51cc2b1efe6039a7

## Round 2 (diff only: `git diff 4909b516..f476bff79`, head `f476bff7909039a3cd2689ebba2f8f8ae11ae102`)
**1 Important, 0 Nit, 0 Pre-existing (new).** Fresh copy `rev2_pf22s` on :4448: the check passes **41/41**. I also ran two probe scripts of my own in the scratchpad (not committed).

### Round 1 findings
* **Finding 1 (the Board ignores `empty`): fixed for the loaded case.** `BoardView` now reads `useSavedList` and shows "None of the prospects you may see match this view." (`pipeline-page.tsx:54-55`, `:71`). There is a new BR-13 fail line on the Board. Probe: with the views loaded or failed, the Case Officer sees 0 cards and the line. The loading case is still open: R2-1 below.
* **Finding 2 (Leads "Clear owner and dates" shown for a custom-field filter alone and doing nothing): fixed, root cause.** The button reads `narrowQs` only (`leads-page.tsx:56`, `:104`), and a new fail line covers it.
* **Nit 3 (the Save panel names a custom-field part by its key): fixed.** The panel says "Referral partner is Maple Law", and the BR-11 line checks it.
* **Nit 5 (an axe call has its error swallowed): fixed.** The line is removed.
* **Nit 4 (at 375 px the menu is a popover, not a bottom sheet): left.** It is a Nit, so it does not block.

### The breaker's Majors (`break-report-views.md`)
* **M1 (while the saved views load or fail, an empty view shows the whole list): closed on the List and on Leads. On the Board it is closed only when the views fail.** When they load slowly, it is still open: R2-1.
* **M2 (a cf word the screen accepts makes the list answer 422): closed.** `cfProblem` now follows `filter.ts`. Probe on the List: two Number ranges, true plus false on a Yes/no field, 250 characters of text, blank text, a 23-digit number and `..1e3`. Each shows "This filter could not be used", the other rows stay, and the list sends no 4xx.
* **M3 (Leads silently leaves out a view part the viewer cannot use): closed.** A shared `{view: unassigned}` view and a shared `{view: all, owner: <Case Manager>}` view each show no lead to the Case Officer, and the screen names the part ("which leads", "the owner").
* **m1, m2, m3 (Replace view with no filter, a refused cf part saved, the find box and accents): the diff answers each.** I did not probe them further.

### New in this diff
**R2-1. Important: the Board does not wait for the saved views, so a link or reload of an empty view draws every card first** (`pipeline-page.tsx:55` `useBoard(src.sources, src.ready && !saved.nothing)`, and `:59` the list query). This is the breaker's M1 on the Board path this diff adds. Bug class: a loading gate missing on one path. It is the same class as round 1 finding 1, but it is a new gap.
* Evidence: the Case Officer opens `/front-office/pipeline?saved=<Walk-ins>` with GET `/platform/saved-views` delayed 4 s. At 2 s the Board shows **2 cards** (Ana and Ben) under the view's name. At 5.5 s they are gone and "None of…" shows. Even with no delay, the unfiltered `pipelines/INDIVIDUAL/board` and `prospects?type=INDIVIDUAL` are requested before the views arrive. The List, with the same delay, draws 0 rows and does not request the list: it gates on `saved.ready`.
* Fix: gate both Board queries on `saved.ready`, as the List does (`src.ready && saved.ready && !saved.nothing`). Show the Loading state while `!saved.ready`. Add a Board line to the M1 fail check with the views delayed, not only failed. This is the root-cause fix: the Board then uses the same `ready` gate as the List.

### Verdict
Round 2 leaves one Important open (R2-1). Under REVIEW §6 that is a Block, and the tech lead decides. The fix is about one line plus a test line. A third round needs the tech lead's `Lead allows round 3:` line, or a fresh reviewer.

Reviewer: Block f476bff7909039a3cd2689ebba2f8f8ae11ae102
