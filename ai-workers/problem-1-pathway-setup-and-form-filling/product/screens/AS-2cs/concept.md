# AS-2cs concept: the "Share with client" dialog (addendum to FO-15s, R1.107)

Row: BACKLOG AS-2cs (`task-spec.py AS-2cs`). Sources: AG-3-34, AG-3-38, AG-3-41, P-577; P-607 (6) (review before sharing, on by default).
Built on AS-2c's route (`POST …/assessment/:aid/share`, merged) and FO-15s's panel (#5263, in flight). No board: P-223 (4), an
independent challenger reads this before the build, the tech lead records the agreement.

## Job
A consultant gives a prospect or client a reviewed, plain-language copy of one assessment, sees exactly what the client will
read before it is stored, and finds the stored copy again on the person's record. Nothing is sent from this dialog.

## Where
* Each result card on the Assessment panel (lead page and prospect page) gains **Share with client** beside Override and Mark
  reviewed, for a reader with `agent/assessment:share` (Owner, Admin, Case Manager; never a Case Officer: PF-3's seed).
* **Neutral lead** (no live prospect, no case client): no button; the panel shows once, under its header, "Engage the lead to
  share an assessment" (to a reader with the share key only; a reader without it sees neither, BR-S5).
* An erased run has no button.

## The dialog (right-side Panel, as Override and Mark reviewed)
Title "Share with client"; description "<Program>. A copy for <name>. Nothing is sent: the copy is stored on <name>'s documents."
1. **Review state** (AG-3-34, P-607 (6)):
   * reviewed → "Reviewed by <name> on <day>" (the newest review);
   * not reviewed, firm setting on → a warning "Review first: a consultant marks this assessment reviewed before a copy is made."
     and, for a reader with `:review`, a **Mark reviewed** button inside the dialog (records the review; the state turns to
     "Reviewed by …" and Share is enabled); without `:review`: "Ask a consultant who may review assessments.";
   * not reviewed, setting off → "Not reviewed. Your firm allows sharing before review; the copy says so."
2. **Preview** (the PDF itself, not a mock-up): the exact copy the server would store, shown in a frame titled
   "Preview of the client copy" with a "Open the preview in a new tab" link; loading and error states (Try again). The
   preview is not stored and not audited (it is not a share, AG-3-41 audits the share).
3. **Footer:** Cancel · **Share** (disabled with the reason above while review is needed). Share stores and attaches the
   file (AS-2c's route), then: toast "Client copy stored on <name>'s documents. Nothing was sent.", the dialog closes, focus
   returns to the card's button, and the copy appears in the panel's documents list.
   **Send by email** (opens PF-19s's composer with the file attached) is not drawn until PF-19s lands (the row).
   A server refusal (409 ENGAGE_FIRST, REVIEW_FIRST, ERASED) is shown in the dialog in its own words.

## The person's documents
The panel gains a **Documents** list: "Client copies (n)", newest first: program · shared on <day> by <name> · PDF/Word ·
**Open** (the stored file, in a new tab). Read by a reader with `:view`. (The front office has no general documents tab for
a lead or prospect yet; this list is that place for assessment copies until one lands.)

## API (additive, outside the row's Touch list, named for the tech lead)
* `GET …/assessment/shares` (`:view`): `{ can_share, review_before_sharing, items[] }` — the server says whether the person is
  a prospect or client (the same test as the share), and the firm setting; the screen invents neither.
* `GET …/assessment/:aid/share/preview` (`:share`): the same render as the share, bytes back, nothing stored, no audit; the
  engage rule applies, the review rule does not (a consultant previews before reviewing).
* `GET …/assessment/shares/:sid/file` (`:view`): the stored copy, inline, no-store, nosniff, sandboxed.

## Rules (each a pass and a fail in `tests/check_as2cs_share_browser.ts`)
BR-S1 review, preview, Share: one stored copy, shown on the documents list, the PDF names the verdict and the disclaimer.
BR-S2 setting on and not reviewed: Share disabled, Mark reviewed in the dialog enables it.
BR-S3 neutral lead: no button, the line shown; after Engage the button shows on the prospect.
BR-S4 a role without the share key (Case Officer): no button, no line, no preview request.
BR-S5 keyboard only (open, review, share, focus back), axe-core clean, no sideways scroll at 375/1024/1440.
