# AS-2cs break report: the "Share with client" dialog (R1.107, client copy of an assessment)

Breaker: independent context, 5 Dec. Commit `badaa7dd0f`, diff `f17faf2b1a..badaa7dd0f` (stacked on FO-15s). Copy: `isolated.sh brk_as2cs 4573`
(PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use; never :4400. Data as `tests/check_as2cs_share_browser.ts` (Ontario stream loader,
local sign-in for Owner `user-R`, second representative `user-T`, Case Officer `user-O`, solo firm `user-S`). That check: **37/37** on this copy.
Probes (API and Playwright) were scratch scripts outside the repository. Screenshots are in the session scratchpad only (paths below), not committed.
Note: `244b911c19` (review round 1) landed on the branch while this ran; the copy ran `badaa7dd0f`. Only finding 3 overlaps it.

**Summary: 0 Blocker, 3 Major, 7 Minor.**

## Major
1. **Share stores a copy nobody previewed (preview still loading or failed).** `web/.../share/share-dialog.tsx:75`: Share is disabled only by
   `held || review.isPending`, never by the preview's state.
   * Steps: reviewed, engaged run; slow `**/share/preview` by 8 s; open the dialog; click Share while the skeleton shows. Expected: Share waits for the
     preview (concept §Job: "sees exactly what the client will read before it is stored"). Actual: skeleton shown, Share enabled, **1 copy stored**.
   * Steps: make the preview answer 500; open the dialog (error notice "boom" with Try again); click Share. Actual: Share enabled, **1 copy stored**.
     Screenshot: `/tmp/claude-0/s/968491552314/scratchpad/shots/preview-failed-share-enabled.png`.
2. **The dialog disappears without a word when its run stops being current (a newer run, or erased).** `share-dialog.tsx:54` sees no fresh run and
   returns `moved`, invalidates history; the run leaves `current`, so `assessment-panel.tsx:84` renders nothing for the open sheet.
   * Steps: open the dialog on a reviewed run; as `user-T` POST `…/assessment/run` (same release, with a reason); click Share. Expected: "This
     assessment changed since the preview" (or a newer-run notice) and the dialog stays. Actual: dialog closes, 0 copies, no toast, no notice, focus
     on the header's **Assess** button. Closing is the dialog's success signal, so the consultant may think it was shared.
   * Same with the run erased mid-dialog (`result = {"erased":true}`): dialog closes, 0 copies, no words. Expected per concept §Footer: ERASED
     "shown in the dialog in its own words". The server's ERASED refusal is never reached.
3. **The preview is not the copy that gets stored when "Review before sharing" is off** (same as review round 1, I1; fixed in `244b911c19`, not re-run
   here). `api/.../assessment/share.ts:198` at `badaa7dd0f`: an unreviewed run's preview reads "Reviewed by not reviewed yet."; the stored copy reads
   "Reviewed by not reviewed (the firm's setting allows sharing before review)". Probe: preview text compared with the stored file's text → differ.

## Minor
4. **The setting switched on mid-dialog leaves the dialog contradicting itself.** Steps: setting off, open the dialog on an unreviewed run; switch the
   setting on; click Share. Actual: 0 copies (right), the REVIEW_FIRST words show, but the body still says "Not reviewed. Your firm allows sharing
   before review; the copy says so." and Share stays enabled (`standing` is the panel's cached read, `share-dialog.tsx:30`; not refetched on 409).
5. **A lost prospect is told to engage.** Steps: engage, then mark the prospect Lost (`…/prospects/:id/lost`, reason Not eligible); open the prospect
   page. Actual: line "Engage the lead to share an assessment" (`assessment-panel.tsx:67`); preview answer 409 ENGAGE_FIRST "Engage the lead first…"
   (`share.ts:155`). Challenge m3 asked for a "lost" reason; not done. Screenshot: `…/scratchpad/shots/lost-prospect-engage-line.png`.
6. **Focus after Mark reviewed in the dialog goes to the dialog container**, not the new "Reviewed by …" line, and nothing is announced
   (`share-dialog.tsx:46` focuses `said` before the new line is drawn). Challenge m1 asked for focus there plus a live region.
7. **A long unbroken name is clipped in the dialog description at 375 px.** Name `Maximiliano-…-Konstantinos-` + 120 × "Ñ": the description line
   runs off the right edge (`share-dialog.tsx:72`, no `overflow-wrap:anywhere`); the preview sentence wraps. Screenshot
   `…/scratchpad/shots/long-375-dialog.png`. (The lead page itself scrolls sideways by 988 px with that name before the dialog opens: FO-15s/lead
   page, not this row.)
8. **At 375 px the PDF frame is still drawn** (`share-dialog.tsx:96`), challenge M4's small-screen half; mobile browsers do not draw a PDF in a frame.
   Same as review round 1's question.
9. **Copies multiply under concurrency.** 3 parallel POST `…/:aid/share` → 201 ×3, 3 rows, 3 audit lines. Two sessions (R, T) each press Share on
   the same run → 2 copies, neither told a copy was just made. The basis re-read then POST leaves a gap where an override is stored unseen (no
   server-side expected-basis check). The UI guard holds for one tab (double click → 1).
10. **A merged-away record still answers.** Y merged into X (`merged_into_id`, `merged_at`): on Y's id `GET shares` lists 1 copy (X's id lists 2),
    preview 200 and POST share **201** (audit `personId` = the merged-away id). `Assessments.person` (`service.ts:151-163`) does not send a
    merged-away id to the survivor; the dialog can be reached only if a screen still opens the tombstone, so Minor.

## What held
* Another firm (`sample-solo`) on firm A's person: list, file, preview, share → 404 ×4. Person X's `sid`/`aid` under person Y's path → 404 (file,
  preview, share). Visibility: "everyone sees all" off, `user-T` on `user-R`'s lead → 404 on list, file, preview (challenge B1 closed).
* Bad ids: `abc`, nil UUID, `%00`, `..%2F..%2Fx`, `sid`+`x` → 404; upper-case `sid` → the same copy (200). Bad person id → 404. Share body
  `{foo:1}` → 422.
* Headers, file and preview: `application/pdf`, `inline; filename="client-copy[-preview].pdf"`, `no-store`, `nosniff`, `sandbox; default-src 'none'`
  (harmless: the screen reads bytes into an object URL).
* Case Officer: list 200, file 200, preview 403, share 403; no button, no line, no preview request (the check's S5).
* Audit: `assessment.previewed` (one per preview: 1 on open, 1 more after an in-dialog review) and `assessment.shared` carry ids, outcome, hash
  only; no fact value. Erased run: preview/share 409 ERASED, listed as program `null` ("Erased assessment (copy kept)"), file still 200.
* Double click on Share and on Mark reviewed → one copy, one review. Reload right after Share → 0 copies, no half state. Escape closes and
  returns focus to the card's button. Keyboard: Tab reaches the preview link, Cancel, Share inside the dialog. 1024 px and 200 % zoom
  (720 px at ×2): Share in view, no sideways scroll from the dialog with ordinary names.

## Not findings (scope, P-26)
"Send by email" (not drawn until PF-19s). Uploads, hostile PDFs, rules that hide fields, 100 programs / 400 combinations: this row has no upload,
no rule editing, one run per dialog. Non-Latin letters print as "?" in the copy ("Łucja" → "?ucja", "李小龍" → "???"): AS-2c's renderer (PF-Fp
`docxTextPdf`), not this dialog. M5 (AG-3-38 vs sharing after Engage) and M6 (Touch list) are the tech lead's questions.

## Merge break pass (b65e067b8f)
Breaker: independent context, 6 Dec, diff-only: `83509c996c..b65e067b8f` (origin/main `4021e1d77c`; AS-2cs code unchanged). Copy `isolated.sh brk 4493`
(PLATFORM_IDENTITY=local, live AI off, US$0), stopped after use. `check_as2cs_share_browser.ts` on it: **50/50**. Probes: scratch Playwright scripts
on reviewed, engaged prospects (FO-12s Follow-ups section above the Assessment panel) and engaged/closed leads. **0 Blocker, 0 Major, 0 new Minor.**
* Focus order: on the prospect page Tab reaches Add to follow-up (y 497) before Share with client (y 1941), DOM order = visual order. Escape on
  either dialog returns focus to its own opener; only one dialog at a time; Share opens right after the follow-up dialog closes. Held.
* 1024 px and 200 % zoom (720×450 CSS at ×2), with and without an enrolled follow-up run: no sideways scroll on page or dialog; dialog inside the
  viewport; Share in view and the top element at its centre (not obscured; Follow-ups section has no z-index). Held.
* Keyboard only on the prospect page: Enter opens, Tab to the preview link, Enter opens the blob preview, Tab to Share, Enter → 1 copy, focus back on
  Share with client, Tab to the document's Open, Enter → blob popup. Held.
* Reload with the dialog open → no dialog, 0 copies, both sections redrawn. Reload while the Share POST is held 1.5 s → 0 copies, no half state. Held.
* Going-cold follow-up switched on: Add to follow-up ("Added to…", 1 run) then Share → 1 copy, toast, focus to Share; reverse order → same, the
  follow-up focus returns to its own button. With the follow-up off, its refusal stays in its dialog and Share is unaffected. Held.
* Lost prospect / closed lead: Follow-ups says "not in an open stage" / "not open", no Add button; no Share button; preview on the closed lead → 409.
  Both still show "Engage the lead to share an assessment" (finding 5 above, unchanged by the merge, AS-2cs code; not a new finding). Engaged lead
  page: Share works, Escape returns focus, Follow-ups says "not open". No page error in any walk.
* Migrations: main's only new one, `20261206050000_shared__pf118_analytics_view`, inserts one row in `plat_system_role_permission` (its dynamic
  ALTERs run only over that table). No change to `fo_assessment`, `fo_assessment_fact`, `fo_assessment_share` or the Prisma schema. Held.

Verdict: Approve
