# GJ14-FIX break report (branch claude/runtime-gj14-fix, head 502acdd)

Breaker round 1, 14 Dec 2026. Isolated copy `br_gj14` on :4479 (PLATFORM_IDENTITY=local, AI_LIVE=off, US$0), stopped after the run.
Probes were scratch scripts outside the repo (API through `fetch`, screens through Playwright Chromium, signed in as the
Sample firm's Owner, its Case officer and a READ_ONLY staff member inserted for the probe). Scope: the two things this row
builds. (1) `POST …/milestones/status-expiry` checks for a later decision in SQL (QA-1210). (2) The "Add status expiry…"
offer and its dialog in Government steps (QA-1211).

## Findings

**1. Major: after a "corrected since" or "refusal" answer, the stale offer stays and loops until the page is reloaded.**
Steps: case page open (Owner, 1440 px) with an approval `t1` offered. In another tab, the decision is corrected to
Refused (`t2`). On the first page: Add status expiry… → a date 400 days ahead → Add the status expiry.
Expected: the refusal in words, and once the dialog closes, Government steps shows the filing as it now is (no offer,
because the latest decision is a refusal). In the same way, when the correction is Approved again (`t3`), the offer is
for `t3`.
Actual: the words are right ("This decision was corrected since. Add the status expiry on the filing's latest decision.
Nothing was changed."). But after Back the offer for `t1` is still listed. Trying it again gives the same refusal.
Then another tab records Approved `t3`, and the page still offers `t1`, never `t3`. Only a reload shows the `t3` offer.
The "Decision and closing" panel on the same page also still shows the old "Approved". So the refusal tells staff to use
the latest decision while the page keeps offering the superseded one.
Cause: on a 409, `useSend` refreshes only milestones, at-risk and `["runtime"]` (`web/src/runtime/milestones.tsx:204`,
`:210`). `["pf","case-decisions",caseId]` is refreshed only after a success (`:208`), yet the offers are built from that
query (`:123`). DECISION_REFUSED takes the same path. CASE_CLOSED works by luck: the milestones read turns `caseOpen`
false.
Evidence: run log `1 offers after closing … {"offers":["ae6c7786…"(t1)], t2:"5315da8a…"}`,
`1 after other tab approves t3 (no reload): offers [t1]`, `1 after reload: offers [t3]`. Screenshots
`shots/1-superseded.png` and `shots/1-after.png` (scratchpad, not committed).

**2. Minor: the date field's limits do not match what the API accepts.**
Steps: open the dialog on an approval decided yesterday and look at the date input.
Expected: the picker blocks what the API refuses: no date before today (DATE_PAST) and none more than 10 years ahead
(DATE_TOO_FAR).
Actual: `min` is the decision's date (`min="2026-12-13"` when today is 14 Dec 2026) and there is no `max`
(`web/src/runtime/milestones.tsx:314`). The picker therefore offers yesterday and any year. Each one is refused
afterwards in plain words at the field, and nothing is written, so this is Minor.
Evidence: `2 min attr / max attr: ["2026-12-13",""]`.

## What held (attempted, no defect)
* **QA-1210, app-recorded decision.** An approval recorded through the API (recorded_at …153261 µs) → 201 (the Case
  officer, who holds agent/case:edit). The step's view carries `decisionId`.
* **Correction chain.** Approved → Refused → Approved, recorded back to back. Expiry on the first or the second decision
  → 409 DECISION_SUPERSEDED. On the third → 201. A second expiry on the same filing → 409 STATUS_EXPIRY_EXISTS.
* **Same-microsecond tie.** The refusal's recorded_at was forced equal to the approval's. The decisions view and the API
  agree on which is latest: the view shows REFUSED as latest; the API answers SUPERSEDED on the approval and REFUSED on
  the refusal.
* **Concurrent creates.** 6 parallel POSTs with different keys → one 201 and five STATUS_EXPIRY_EXISTS; 1 open step.
  4 parallel POSTs with the same key → one created and three `replayed`. The same key with another date →
  IDEMPOTENCY_KEY_REUSED. In the screen, a double click makes one step (also in the row's own check).
* **Wrong hierarchy or firm.**
  * Another case's decision id → 404.
  * The Sample solo firm's Owner on this firm's case → 404.
  * No token → 401.
  * READ_ONLY → 403 on POST, and the page shows no offer.
  * A withdrawal's id after a reopen → 404 (kind filter).
  * A closed case → CASE_CLOSED (API). In the dialog: "This case is closed. Reopen it to record a government step.
    Nothing was changed." After the dialog closes, the offers are gone.
* **Dates.**
  * Today → 201.
  * Exactly today + 10 years (2036-12-14) → 201; one day later → 422 DATE_TOO_FAR.
  * 2026-02-30, `2027-1-1`, `99999-01-01` and empty → 400 at the field.
  * In the dialog: empty, past and too-far dates each get plain words at the date, with the field marked.
* **Hostile and long text.**
  * Reference of 5000 chars → 400; 101 Arabic characters → words at the field.
  * Arabic/CJK reference → stored and shown.
  * `<img onerror>` and `<b>x</b>` are stored as text and rendered escaped.
  * An unknown field → 400. An array body → 400. An upper-case decision id → accepted (normalised).
* **Family case (two filings).** With an expiry on the principal's filing, only the spouse's approval is offered
  ("Approved for 李 小龍 Spouse, decided 12 Dec 2026"). The button's accessible name contains its visible words.
* **Sign-in lost mid-dialog.** The session was signed out through the API and the form sent. The notice says "Add status
  expiry was not sent: nothing was recorded…"; the dialog closes; 0 steps written. The reopen after a fresh sign-in was
  not walked.
* **Keyboard only.**
  * Tab reaches "Add status expiry…"; Enter opens the dialog with focus in the date field.
  * Enter submits; on a refusal, focus moves to the invalid date (aria-invalid=true).
  * Escape with typed text asks "Keep editing / Discard"; after Discard, focus returns to the offer button.
  * After a successful add, focus goes to the section heading.
* **Widths and zoom.**
  * 1024 px: no sideways scroll; the dialog is 512 px wide and centred.
  * 200 % of 1440 and of 1024 (viewport 512×384 at scale 2): no sideways scroll; the dialog body scrolls, so the send
    button can be reached.
  * At 320 px the page scrolls sideways by 15 px. The cause is the case index links (`data-case-index-link`), not this
    row's offer list, which fits.
* **Page errors.** None in any walk.

## Noted, outside this row's scope (not findings)
* In a family case, the status expiry's step row does not name the person ("Status expiry (from the decision letter) ·
  Letter of …"). This is the SA1B-KEYDATES row rendering.
* The 320 px overflow comes from the case index links (see above).
* READ_ONLY gets 403 on `GET …/decisions` (CS-C1s).
* A reference with control characters is refused with "Plain text, at most 100 characters." (contract `optText`).
