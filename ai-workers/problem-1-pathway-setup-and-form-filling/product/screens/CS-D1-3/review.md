# Review: CS-D1 part 3 (R1.64 "Upload that resumes after a dropped connection"; R1.66 re-upload ask, DW9), round 1

Reviewer (did not build it), 3 Dec 2026. Branch `claude/stoic-hawking-vatrp4`. The prompt named head 4e5f3f160; the builder
pushed c2e607632 (AA5: an address MessagePort would refuse is skipped) before this review ran, so the **whole of
`origin/main...c2e607632` is reviewed** (REVIEW.md §6: never a verdict without the current head).
Risky PR (REVIEW.md §5): a new public route under a link session (GET /api/link/documents, permissions).

**2 Important, 3 Nit, 1 Pre-existing**

**Verdict: Ship after fixes (Changes).** Scope set by the tech lead: checklist line and link page on `resumable-upload.ts`, the
DW9 re-upload ask. Left out on purpose (said in the PR): the two multipart routes answering 410 and their removal.

## What held (evidence)
* `tests/check_csd1_part3.ts` on my own copy (:4473, `isolated.sh csd1p3rv`, stopped after): **17/17**, each claim with a pass and a fail.
* **GET /api/link/documents privacy:** `LinkOnlyGuard` + `PersonLinks.signed`, then consent (403 in words) before any read
  (`case-document-door.ts` LinkDocumentsController); `forLink` returns only the session's own person's `lines` (not
  `waiting`/`not_needed`, nothing about others); fields: id, label, state_words, version, takes_file, members, files
  (file name and client words only: no scan state name, signature, key or reason). L1/L2 prove 401, 403 and own-lines-only.
  The request runs as the session's firm (`case-firm-door.ts`, CS-W3).
* **Firm walls on the plat_file read** (`case-checklist.ts` stored()): one query, `firmId: c.firmId` plus the walled pool;
  no per-row requests. A pre-rail file says nothing.
* **Email idempotency:** key `case.document.reupload:<file id>`, firm-scoped by MessagePort's advisory lock and unique key; the scan
  job's conditional update makes the event once (DW9 checks one `file.quarantined` and one outbox row).
* **No loop:** a throw in `onQuarantined` rolls back, then `#pending` retries 3 times (1, 4, 16 min) and stops at SCAN_PENDING:
  bounded, but see I-1.
* **Words:** staff "Checking for viruses…", "Removed — infected file"; client "Uploaded ✓", "Removed: this file could not be kept.
  Please upload it again." No codes or keys on screen; the email names the type in words, never the file name or signature (AG-9-55).
* **Link page on a Pixel 7:** axe WCAG 2.2 A/AA clean on "Your documents", buttons 109×44 px, no sideways scroll, focus back on the
  button after upload, a persistent `role=status` plus `role=alert` on refusal. Checklist line at 1440: axe clean with the sign-in shown.

## Findings
**I-1 Important: a failed email write blocks the quarantine for good** (bug class: side effect blocks commit). Not a fix PR.
`api/src/documents/reupload-ask.ts:36` calls `MessagePort.send` inside the scan job's quarantine transaction. Besides the
address that AA5 now catches, `send` writes the rendered message to the file store (`messages.ts` `files.put`) and can throw
`MessageRefused` (firm). It also reads consent and branding, and `typeName` (`case-checklist.ts` typeName, through `reachByLink`) can 404.
Any of these throwing rolls the quarantine back. After three retries the infected file stays **SCAN_PENDING for good**
(`scan-job.ts:13`; the hourly stale sweep takes only SCANNING). It is never QUARANTINED, the Owners' notice (SA-8-36) is never
written, and staff read "Checking for viruses…" forever. So a non-essential email now decides whether the security state is recorded,
and the header's "this only reads and queues" (`reupload-ask.ts:5`) is not true.
Fix: queue a job keyed by the file id in the transaction (JobPort, `case.document.reupload:<file id>`) and send from it.
Another way: run the send in a savepoint and catch, log and return `"not-sent"`.
Test: a `msg.send` that throws still leaves the file QUARANTINED with one Owner notice (pass), and no email row (fail side).

**I-2 Important: the line's inline sign-in can't be reached by keyboard and isn't announced** (bug class: focus not moved;
WCAG 2.4.3, 4.1.3; brief W1 "keyboard only"; BIC-20). `web/src/runtime/checklist.tsx:210` shows the sign-in card when
"Upload a file…" is chosen while signed out. Focus goes back to the ⋯ button (`checklist.tsx:215`), which comes after the card in
the page order. My walk: focus on "Actions for Fee payment receipt…", **40 Tab presses never reached the card**, one Shift+Tab did.
Nothing announces the card. `SignInCard` already has a `focus` prop that moves focus to its heading (`frame.tsx:36`),
but it is not passed. Fix: `<SignInCard embedded focus />` (or focus "Firm key"). Test: in j_64 W7, after Enter on Upload,
the focus is inside `[data-line-sign-in]` (fails today).

**N-1 Nit: the email's words don't match the screen** (bug class: copy mismatch; rule 99). `reupload-ask.ts:20-21`:
"using "Upload a file" next to …" but the link page shows **"Upload a new file…"** on that line, because the removed file is still listed
(`link-page.tsx` choices). "A file you sent" is also wrong when staff uploaded it (STAFF door). Fix: "use the upload button next
to …", and "A file for your application".

**N-2 Nit: the staff line says "Checking for viruses…" until the page is reloaded** (bug class: stale state). `checklist.tsx:176`
reloads once when the upload ends. My walk: the same words 25 s later and after a reload made before the scan finished (the scan
sweep runs once a minute). The client's link page shows "Uploaded ✓" twice after an upload (file row plus status, `link-page.tsx:224`).
`j_64.ts:299` waits for Received with `.catch(() => undefined)`, so that wait proves nothing. Fix: refetch while any current
file is SCANNING (a light interval), and clear the status once the list shows the file.

**N-3 Nit: AA4 proves the key, not "a repeated event sends none"** (bug class: test proves less than its name).
`check_csd1_part3.ts:59` uses a fake sender that records both calls (`sent.length === 2`). Brief DW9 says a repeated event sends none.
Fix: call `askAgain` twice against the copy's real MessagePort and count one outbox row.

**P-1 Pre-existing (CS-D1 part 2): the line moves to Received when the upload finishes, not when the scan comes back clean.**
`documents/staff-door.ts:20` (onComplete stores through `storeOnLine`, "the line moves by the set rule"). Brief part 2 says
"onComplete … the line's state is **not** changed; onClean moves it". Seen in my walk: Received at once, with "Checking for viruses…". For a later row.

## D1–D20 (one line each)
D1 fit: Partly (part 3's two screens and DW9 built; 410 routes left out with the tech lead's agreement) · D2 data: Met (one row, sha256 kept, one event, one outbox row) ·
D3 reuse: Met (rail, MessagePort, SignInCard) · D4 rules: Met (consent first, own lines, never served 410) · D5 recovery: Not met (I-1) ·
D6 governance: Met (Sample in subject) · D7 AI: N/A · D8 orientation: Met ("Your documents" section) · D9 flow: Met ·
D10 language: Partly (N-1) · D11 feedback: Partly (N-2) · D12 visual: Met (Pixel 7 screenshot) · D13 a11y: Partly (I-2) ·
D14 team look: Met · D15 speed: Met (340 ms small upload) · D16 testability: Partly (N-3, j_64:299) · D17: simulated only ·
D18 provenance: N/A · D19 closure: Met (quarantine → email → re-upload button on the link page) · D20: simulated only.

## BIC scorecard (EXPERIENCE.md §6; checks this row touches)
BIC-13 errors in words where they happen: Met (role=alert on the line, server words) · BIC-14 help in place: N/A ·
BIC-18 states: Met (skeleton, "Uploaded ✓", removed words) · BIC-19 load: Met · BIC-20 keyboard-complete: Partly (I-2; the menu
upload by keyboard works once signed in, checked) · BIC-11 one primary: Met (secondary buttons only) · BIC-01 to 10, 12, 15 to 17: N/A (not this row's scope).

## Journey score (reviewer, the one score for this check): **8/10**, pass, no 0
Report: `journey-test-reviewer-2026-12-03.md` next to this file.

## Questions (left-out work, REVIEW.md §1)
* The multipart routes (410, then removed): the follow-up row the builder proposes needs adding by the Lead.
* The brief's Done when names `check_csd1_files_port.ts` (DW9) and `check_csd1_upload_browser.ts` (W1). This PR proves them in
  `check_csd1_part3.ts` and `j_64.ts` W7/W8. The Lead should confirm that naming. W7/W8 click with the mouse; keyboard-only W1 is unproven (see I-2).
* Graph (P-86) not run: `graph.mjs` rewrites `qa/GRAPH.md`, outside the two files this review may write.

## Could not check
A real screen reader; an intended user's unaided walk (D17, D20); the actual email delivery (outbox QUEUED only; the demo inbox shows link emails only); 200 % zoom.

Reviewer: Changes c2e607632511ec226071baaf0f88c59fb8c14bd3

---

# Round 2 (diff only: `git diff c2e607632..00a0ebdd1`, REVIEW.md §6.2, P-277)

Reviewer (did not build it), 3 Dec 2026. Head **00a0ebdd1bd0f4b620bd2a89b0696814c8a3d012**. Only the four changed code files
were read (`reupload-ask.ts`, `checklist.tsx`, `check_csd1_part3.ts`, `j_64.ts`); nothing outside that diff is raised.

**1 Important, 0 Nit, 0 Pre-existing** (new in this round; P-1 from round 1 stays with the tech lead)

## Round-1 findings
* **I-1 fixed, root cause.** `api/src/documents/reupload-ask.ts:40-49`: the send and the type's name run inside `SAVEPOINT
  case_reupload_ask`; any throw is `ROLLBACK TO SAVEPOINT`, logged and answered "not-sent", so the scan job's transaction goes on to
  write QUARANTINED and the Owners' notice. Checked:
  * `tests/check_csd1_part3.ts` on my own fresh copy (:4474, `isolated.sh csd1r2`, stopped after): **19/19**. The new DW9 real-transaction
    check fails without the savepoint (a `select 1/0` leaves the PostgreSQL transaction aborted, so askAgain throws).
  * My own probe in a real Prisma interactive transaction on PostgreSQL (adapter-pg, copy :4475): a write before askAgain, a write
    and `pg_advisory_xact_lock` inside the send, then (a) a plain throw, (b) a SQL error, (c) no error, then a write after. Result:
    (a) and (b) answer `not-sent` and commit `before` and `after` with the send's write undone; (c) answers `asked` and commits all three.
    The savepoint really isolates the failure, Prisma's error included, and the advisory lock taken after it is released by the rollback.
  * Same pattern already used in `front-office/booking-seed.ts:105-112`. The SAVEPOINT text is constant (no input in raw SQL).
  * **No personal data in the log:** `logPort.error` reduces the error to its class, code and stack frames, never its message
    (`observability/log.ts` LogPort.error, `redact.ts` safeError), and the only field is `firmId` (an id). Seen in my run:
    `{"event":"case_reupload_ask_failed","firmId":"…","error":{"errorName":"PrismaClientKnownRequestError","code":"P2010","frames":[…]}}`.
    No address, document name or file name.
* **I-2 fixed on the main path; the fix adds a focus loss (I-3 below).** `web/src/runtime/checklist.tsx:179-181, 213, 222`. My keyboard walk
  at 1440 (Enter on ⋯, Upload a file…, Enter): focus lands on the card's first field, inside `[data-line-sign-in]`. j_64 on my fresh copy
  (:4475): **25/25**; its new W7 focus check fails without the change (focus would be on ⋯). **W6 is untouched:** it walks the
  "Other documents" Add button and its own `[data-other-sign-in]` card, not this menu; it passed. **Other menu actions:** Escape on the
  open menu still returns focus to ⋯ (walked); Request does not set `signingIn`, so its focus return is unchanged.
* **N-1 fixed** (`reupload-ask.ts:24`: "A file for your application", "with the upload button next to"). **N-2 partly fixed**:
  `j_64.ts:302-303` now asserts Received on screen; the rest left by the builder, accepted (a Nit). **N-3 left** with a reason, accepted:
  idempotency on the key is MessagePort's own tested contract (PF-19b, "Message port").

## New finding
**I-3 Important: choosing Upload again while the sign-in is already open loses focus to the page body** (bug class: focus lost;
WCAG 2.4.3; BIC-20). Not a fix of a root cause elsewhere: this diff adds it. `checklist.tsx:181` sets `signingIn` and `setAsked(true)`, and
`:222` then prevents the menu's focus return. But the focus move at `:180` runs only when `asked` or `token` *changes*. When the card is
already showing, `asked` is already true, so nothing takes focus. My walk: card open, Tab to ⋯, Enter, "Upload a file…", Enter: focus is on
**BODY**; the next Tab goes to "Cases home" at the top of the page. Before this diff focus returned to ⋯. The card's own words invite this
step ("Once signed in, choose Upload again"). Fix: in `choose`, when `asked` is already true, focus the card directly (or move focus from
the menu's `onCloseAutoFocus` when `signingIn` is set, instead of only preventing it). Test: in j_64 W7, open the menu a second time with the
card shown, choose Upload, and assert focus is inside `[data-line-sign-in]` (fails today).

## Journey score (reviewer, the one score for this check): **9/10**, pass, no 0
Round 2 section in `journey-test-reviewer-2026-12-03.md` next to this file.

## Questions
* None new. The round-1 questions (multipart routes row, Done-when file names) stay with the Lead.

## Verdict
**Block** (REVIEW.md §6.3: an Important open after round 2 is a Block; the tech lead decides). The only item to fix: **I-3** (the one-line
focus fix and its j_64 check). I-1, I-2 (main path), N-1 are fixed; N-2, N-3 left with reasons accepted.

Reviewer: Block 00a0ebdd1bd0f4b620bd2a89b0696814c8a3d012
