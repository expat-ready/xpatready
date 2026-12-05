Title: screens: FO-3v part 1b — My account › Video, set My meeting link on screen (R1.112, QA-850)

## What and why
R1.112 (video meeting links on bookings), its last gap under P-916's narrowed Done when: **QA-850, a host cannot set their own My meeting link on screen.** FO-3v part 1 (#3418) built the API (`GET/PUT /api/front-office/me/video`) and puts the saved link into the confirmation email and the `.ics` LOCATION; this is **FO-3v part 1b** (brief `design/lead-b-briefs/FO-3v.md`, DW7, the split its P-610 line names): the My account panel.

* **My account › Video** (`/account/video`, new `web/src/modules/front-office/video/video-page.tsx`): one field, **"My meeting link"**, read from and saved by the existing API. Save sends only `myMeetingLink`; an empty field (or **Clear the link**) saves none.
* **The error on the field:** "Enter a full link starting with https://" (AG-4-58 rule 2, the server's own words). A link without https or over 2,048 characters is stopped on the page with no request; anything the server still refuses (422, `fields.myMeetingLink`) shows the server's words on the field, focus on it. Typing clears the error.
* **"Use for my video bookings"** lists only the sources the person has (part 1: My meeting link once saved), else says Video bookings get "Your join link will follow." (AG-4-58 rule 3, AG-4-29 rule 7).
* **Menu:** one `ACCOUNT_SECTIONS` entry, "Video", key `null` (AG-4-58 rule 5, AG-4-59 rule 2: everyone's own, every plan).
* **Clear the link** asks "Remove your meeting link? …" and then saves none at once; an emptied field saved asks the same. Save re-reads the server's record first (another tab may have changed it); after every answer the keyboard is back on the field; leaving with an unsaved link asks.
* `contract.ts`: the answer's shape and the words. No API change, no migration, no new key, no new library.

## Plan (as built)
1. Contract and page. 2. Route and menu entry. 3. `tests/check_fo3v_video_browser.ts` on an isolated copy (signed in by the local stand-in, Sample firm).

## Done when
`tests/check_fo3v_video_browser.ts` (FO-3v DW7), a pass and a fail per rule; stop after 3 tries at one failing step.
* **Valid https link saved:** V2 pass (a Zoom-style https link → 200, one `fo_video_pref` row with exactly it, kept after reload, "Use for" says My meeting link) / V2 fail (Save with no change sends no PUT).
* **Invalid link refused with the field error:** V3 fail ×3 on the page (`zoom.us/j/1234`, `http://…`, 2,049 characters: the words on the field, `aria-invalid`, no request, nothing saved) and the same three to the API → 422 on `myMeetingLink`; V3 fail (server) `https://localhost/room` passes the page's check, the server's 422 words land on the field with focus, nothing saved.
* **Another person cannot set mine:** V4 pass (the Owner's page shows the Owner's own, empty record, never the Case Officer's link; the Owner's own save writes only the Owner's row) / V4 fail (a PUT naming the Case Officer's `staffId` in the body or the query with the Owner's token → 403, the Case Officer's link unchanged; no token → 401).
* **Entry and clearing:** V1 the Case Officer (no video or configure key) sees Video once, and with no link the page says "Your join link will follow."; V5 pass: Clear the link, Yes → saved as none at once, Clear gone, the API lists no source / V5 fail: answering No keeps the link, no PUT.
* **Round 1's lines:** V2 focus back on the field after a save (F3); leaving with an unsaved link asks, not once it matches the saved one (F6); a tab opened before another tab cleared the link re-reads on Save and saves what it shows (F2).
* **Accessibility:** V6 keyboard only (Tab to the field, type, Enter saves), axe-core WCAG 2.2 A/AA clean on the empty, error and saved states and at 375, 1024 and 1440 px, no sideways scroll, no page error.

## Checks and results
* `check_fo3v_video_browser.ts` **35/35**, exit 0, through `run-suites.sh --only` at b19d471a7 (29/29 at f49dab878, on isolated copy :4447 and through `run-suites.sh --only`).
* Fail first for round 1's answers: the new check with f49dab878's page code → 24/26 and it stops (F3 focus, F6 leave-asks, F2 stale tab's PUT never sent); restored.
* `run-suites.sh --changed origin/main..HEAD` selects ALL (a shared file: `front-office/routes.tsx`), so per the skill only the touched files' suites ran: `run-suites.sh --only "check_fo3v_video_browser.ts check_pf6a_frame_browser.ts check_fo3st2_availability_browser.ts check_fo3v_video.ts"` exit 0: 29/29, 52/52 (the frame renders one item per `ACCOUNT_SECTIONS` entry), 53/53 (Availability, the neighbour route), 33 passed (part 1's API). The PR's GitHub check runs the rest.
* Mutation: the page's handling of the server's field error disabled (`if (field)` → never) → V3 (server) fails, the check exits 1 (`run-suites.sh --only check_fo3v_video_browser.ts`). Restored.
* `tsc --noEmit` (web) clean; `graph.mjs --check` exit 0; `count-any.mjs --against origin/main`: 413 at base, 413 now.
* Live AI off; no network; **cost US$0**.

* Finish (Lead 30, 5 Dec): origin/main merged in 477693e4f8 (587 commits, no conflict; no migration in this PR). On a fresh isolated copy through `run-suites.sh --only "check_fo3v_video_browser.ts check_pf6a_frame_browser.ts check_fo3st2_availability_browser.ts check_fo3v_video.ts check_pf121_switches_browser.ts"` exit 0: 35/35, 52/52, 53/53, 33 passed, 35/35 (pf121 = main's new Advanced entry beside Video in `ACCOUNT_SECTIONS`). `graph.mjs --check` exit 0; any ratchet 413 = base.
* Finish (Lead 31, 5 Dec): origin/main merged again in b9436def80 (112 commits, no conflict, no migration). Fresh isolated copy, same five suites exit 0: 35/35, 52/52, 53/53, 33 passed, 35/35.
* Merge-queue fix (5 Dec): the queue failed at 0561324c4 on shard 24, `check_pf5s2_billing_browser.ts` "by keyboard alone an Admin reaches Add a card" (40 Tab presses). Cause: this PR's Video link plus main's Automatic messages entry in My account. Fail first: on main+branch the suite fails; without the Video entry 55/55. Fix (tests only): that walk and `check_pf6_staff_browser.ts`'s Invite walk (same shape, flagged by the reviewer) allow 80 presses, like the other full-page walks (`check_fo3v_video_browser.ts` uses 80). main merged again in efedea9e78 (no conflict). Suites exit 0: pf5s2 billing 55/55, pf6 staff 93/93, pf18s help 30/30, fo3v video browser 35/35, pf6a frame 52/52.
* Batch failures covered: 47546609955 and 47547228149 (merge queue, shard 24, `check_pf5s2_billing_browser.ts` DW5 "by keyboard alone an Admin reaches Add a card"). Reproduced at 47ecc8ea08 (main merged in, fresh isolated copy): with the walk's old 40 Tab presses exit 1; with 80, 55/55. Root cause: the walk's press budget assumed a menu length, and My account gained Video (this PR) and Automatic messages (main). The app's tab order is right. Fixed in 916d24c31 and 112152a03 (also `check_pf6_staff_browser.ts`'s Invite walk, same shape). At 47ecc8ea08: billing 55/55, staff 93/93, help 30/30, fo3v video browser 35/35, pf6a frame 52/52, all exit 0.

## Explainer
A host opens My account › Video, pastes their own meeting room link and saves it; from then on every Video booking they host carries that link in the client's confirmation and calendar invite (part 1, already on main). A link that is not a full https address is refused with the reason under the field.

## Review
* Round 1 at f49dab878: reviewer **Approve** (0 Important, 3 Nit, 1 Pre-existing; journey 9.5/10; `product/screens/fo-3-booking/review-fo3v-part1b-1.md`, `journey-test-reviewer-fo3v-part1b-2026-12-05.md`); breaker **Changes** (1 Major, 6 Minor; `product/screens/fo-3-booking/break-fo3v-part1b-1.md`). Posted as `Reviewer: Changes f49dab878…` (the worse verdict).
  * Breaker F1 Major (Clear only emptied the field, the link stayed saved; also reviewer Nit 1): fixed in b19d471a7, Clear asks and saves at once; V5 pass and fail.
  * F2 (stale tab said "the link is the same"): fixed in b19d471a7, Save re-reads the server first; test line. F3 (focus to body after Save): fixed in b19d471a7; test line. F5 (no confirmation on clearing): fixed in b19d471a7 (the question, both ways to clear). F6 (unsaved draft lost silently): fixed in b19d471a7, beforeunload; pass and fail. F7 (test header claimed "opens on the field"): fixed, header reworded (and reviewer Nit 2's "V1 fail" label).
  * F4 (lookalike, zero-width or `user@` links get "Enter a full link starting with https://"): left: these are AG-4-58 rule 2's words, the server's only refusal; the server refuses them correctly.
  * Reviewer Nit 2 (console errors not captured, no JOURNEY_STRICT): page errors are captured; console errors left (the frame logs unrelated network lines). Nit 3 (contract comment said "the same check as the server"): fixed, it says a looser first check. Pre-existing (no skip link in the frame): left for a later row.
* Round 2 at b1db963ee (diff since f49dab878; the reviewer also played the breaker on the new paths): **Approve** (0 Important, 3 Nit; journey 9/10; `product/screens/fo-3-booking/review-fo3v-part1b-2.md`). Every round 1 answer confirmed (F1, F2, F3, F5, F6, F7 fixed; F4 and the console Nit left with reasons accepted). Nits left, not fixed here because a code push needs a third round (P-916: at most 2): (1) answering No to Clear's question, or Clear on a stale tab, puts back the saved link over a link the person had typed; (2) on a stale tab with nothing typed, Save writes the shown (older) link over a newer one from another tab (allowed by the brief; the person's own record); (3) the "No keeps the link" test line waits 800 ms rather than for the dialog. Proposed as one small follow-up (below).

* Round 3 (merge only, diff b1db963ee..477693e4f8): Approve, 0 Important, 0 Nit (`product/screens/fo-3-booking/review-fo3v-part1b-3.md`): only `account-sections.ts` changed (main's Advanced row); frame regrouping (BK-384) keeps `nav[aria-label="My account"]` and Video once; the page's API unchanged.
* Round 4 (merge only, diff 3c2d9a619..b9436def8, Opus): Approve, 0 Important, 0 Nit, 1 Pre-existing (the Video check never runs with a live PF-114 banner; the banner's own suite covers it) (`product/screens/fo-3-booking/review-fo3v-part1b-4.md`).
* Round 5 (diff 0561324c4..112152a03, Opus): Approve, 0 Important; 2 Nits fixed in 112152a03; 1 Pre-existing (no skip link in the staff frame, WCAG 2.4.1: a frame row of its own) (`product/screens/fo-3-booking/review-fo3v-part1b-5.md`).
* Round 6 (merge only, diff cdc76b74c..47ecc8ea0, plus the root-cause call, Opus): Approve, 0 Important. Root cause: the Tab budget, not the missing skip link. A skip link would not have stopped this failure, and the frame's labelled landmarks already meet WCAG 2.4.1. The skip link goes to its own PF-6a frame row.

## Walk
At 1440 px on the isolated copy: Case Officer signs in → My account → Video → wrong link refused on the field → valid link saved → reload keeps it → (part 1, main) a Video booking's confirmation and `.ics` carry it (j_112 W1-W3, qa's walk on #5038).

## On the demo
Once merged: My account › Video (every staff member) has My meeting link; save your room link there and your Video bookings carry it.

Duplicate check: searched BACKLOG*.md (FO-3v the only row; FO-3vm pastes a link on one booking, not built, not this), open PRs ("video", "FO-3v", "meeting", "R1.112", "account": only #5038, qa's R1.112 records PR that names this gap as QA-850), `main` b325bc9a2 (`api/src/front-office/booking/video/*` is the API; no web page calls `/api/front-office/me/video`) and `qa/BUGS.md` on #5038 (QA-850 names this gap); none.

Docs read: none (no new library API; React Query, Playwright and axe-core as used across this app)

Card unchanged: `web/src/MODULE.md` already says firm-staff pages under `modules/front-office/` call `/api/front-office/*` through `staffApi`; this page does exactly that.

Completes: R1.112

## Questions for the tech lead
* Round 2's three Nits (above): a follow-up row "FO-3v part 1c: Clear keeps a typed draft; a stale tab with nothing typed shows the server's link instead of saving; the No line waits for the dialog" (about 20 lines). Recommendation: after this merges, not before 7 Dec's count.
* Platform-wide (reviewer): no screen asks before an in-app menu click while a form has unsaved changes (the router has no blocker); only reload and closing the tab ask. Recommendation: a PF row, not this PR.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPi9kLWPRAPBaJQiJ3
