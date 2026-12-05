# qa with-me — weekly human sample, 5 Dec 2026 (P-782 (1), scored walk P-878)

Screenshots named below were taken but are not committed (`.gitignore`: `qa/**/*.png`).

Run: cloud qa (started by the desk for the current Lead), main **e892863384** (merge of #5149). Isolated copy `qa_hs` on :4471, `AI_LIVE=off`, `PLATFORM_IDENTITY=local`, US$0, no model call. The cloud container has no shared demo (:4400), so the walk ran on the isolated copy only; the demo was not touched.

**Which rows.** The desk's prompt named R1.60 and R1.61. `human-sample.py check` picked **R1.50 and R1.55** as due, and its `answer` refuses a row not in the newest ask. Asked in this with-me session, the founder chose R1.50 and R1.55. To let the script write its ask, the 25 Nov ask that sat only on `origin/lead/2026-11-25-lead8-front-door` (R1.24, R1.109; never answered) was copied into this copy's file first (the script refuses to write while the copy lacks an ask GitHub has). Question for the tech lead below.

## Verdict
| Row | Aligned | Score | Majors | Minors |
|---|---|---|---|---|
| R1.50 In-app notifications; personal notification settings | **yes** | **9/10** | 0 | 2 |
| R1.55 Withdraw, re-issue, decline, signed offline | **yes** | **8.5/10** | 0 | 4 |

Both stay Works. The time-zone minors are new instances of QA-407 (evidence added); on Lead 28's answer the three wording/hint minors are QA-852 (Save disabled, no hint), QA-853 ("Edit and resend" vs "Edit") and QA-854 (withdrawn page, no Prepare link).

## Replays (headless, twice each, same copy)
* `tests/journeys/j_50.ts`: 21/21, 21/21 (axe, 400/1024/1440 px inside).
* `tests/journeys/j_55.ts`: 36/36, 36/36.

## R1.50 walk (Owner R, Case officer O, Second representative T; by screens)
1. R: Leads › Add a lead "Zoë Ñúñez Sample" › Save lead → on the lead's page. Assign › Case officer › **double click** Assign → owner shows O; underneath one `msg_notification` for O, none for R (the one who acted). Shot `50-05-assigned.png`.
2. O: bell reads 1, `aria-label` "Notifications, 1 unread"; reached by keyboard (focus, Enter) → panel names "Lead assigned to you · Zoë Ñúñez Sample (L‑00015)". Shot `50-06-panel.png`.
3. O opens the notice's link → lands on the lead's page with its actions (Engage, R1.31's first step); O's bell 0, `read_at` set. Note: a click on the row's empty space does nothing (only the link opens it).
4. R assigns another lead to T: T's bell 1, unchanged by O's read (read per person).
5. O: My account › Notifications, unticks In app for "Work handed to me", Save → toast "Notification settings saved"; after reload still unticked. R assigns one to O and one to T: O rows unchanged, O bell 0; T bell 2; R has no preference rows. O ticks it back on → the next assignment reaches O (bell 1). Shot `50-10-prefs-saved.png`.
6. All notifications page lists both; at 400 px the panel has no sideways scroll (`50-12-panel-400.png`). No page error.

Score: task 1 · next step 1 · plain words 1 · feedback 1 · data 1 · recovery 1 · accessibility and sizes 1 · speed 1 · visual 1 · trust ½ (two clocks for one event, QA-407) = **9/10**.
Minors: (m1) lead page Arrived in the browser's zone vs the notice in Toronto time (QA-407); (m2) the case officer's lead page logs a console 403 for `GET /api/front-office/people/<id>/exports/allowed` (a permission probe; nothing visible breaks).

## R1.55 walk (Owner R, a client; by screens from a lead)
1. Lead "Client R1" › Engage › Engage as Individual → prospect P-00005. Run a check (No conflict), Record a check (Video call), Prepare retainer (template, representative) → Draft v1; fee "Deposit on signing" CAD 500, Save as version 2, Check and send → **Sent**, "Waiting for Client R1 to sign version 2". Shot `55-07-sent.png`.
2. Client (400 px) opens the emailed link → Decline to sign; "Reason for declining (optional)", 500-character counter (`55-09-decline-open.png`). Declined with no reason → "You declined this agreement…"; staff page: "Client R1 declined version 2 … No reason given."
3. **Re-issue:** Edit → Save as version 3 is **disabled until something changes, with no hint** (`55-14-edit-unchanged.png`); fee 450 → v3 Draft → sent. The v2 link now reads "This agreement was declined. Reply to … if that was a mistake."
4. Client declines v3 with "Le tarif est plus élevé que prévu — 費用が高すぎます" → staff page "Their reason: …" word for word (`55-13-declined-reason.png`).
5. **Withdraw:** v4 (fee 400) sent; Withdraw panel says the link stops and the client is emailed; Withdraw retainer with no reason → "Give a reason for withdrawing." on the Reason field, status still SENT (`55-16-withdraw-empty.png`). With a reason, **double click** → Withdrawn, one `retainer.withdrawn` audit line, reason kept; the client's v4 link reads "This agreement was withdrawn by Sample immigration firm." O (case officer) sees no Withdraw; O's API withdraw is 403 "Your roles do not include the permission this needs (agent/retainer:void)".
6. **Signed offline:** from the prospect, Prepare retainer → new Draft, fee 400, saved. Signed offline › Record as signed on paper with no file → "Upload the signed PDF." on the field (`55-19-offline-empty.png`); PDF + reason, double click → "Signed on paper", final; prospect "Won – client", Won by "A signed retainer", `won_via SIGNED_OFFLINE`, exactly one `prospect.won` and one `client.created` line (`55-20`, `55-21`). A second record by API → 409 "This agreement is already signed."; no session → 401. A non-PDF file reaching the server was not tried by hand (the page asks the reason first); j_55 W4 covers it (green twice).

Score: task 1 · next step ½ (withdrawn page says "Prepare a new one from the prospect" with no link, only the breadcrumb) · plain words ½ ("Edit and resend makes version 3" beside a button that reads "Edit"; the prospect page's "Times in Toronto time" over UTC times) · feedback 1 · data 1 · recovery ½ (unchanged Save disabled, no hint) · accessibility and sizes 1 (j_55 axe/widths; client page at 400 px fine) · speed 1 · visual 1 · trust 1 = **8.5/10**.

## Not tested
A real screen reader; 200% zoom by hand (400 px stands in); the shared demo (none in the cloud); an intended user's unaided walk (D17/D20 stay with the founder).

## Questions for the tech lead (answered by Lead 28, 5 Dec)
1. The desk asked for R1.60 and R1.61; `human-sample.py` picked R1.50 and R1.55 and only accepts answers for the newest ask. The founder chose R1.50/R1.55 here. Should the desk's prompt read the script's pick, or should the script take the two newest Works rows?
2. The 25 Nov ask (R1.24, R1.109) existed only on `lead/2026-11-25-lead8-front-door`, never answered and never on main; this PR brings it to main so the script would write. Is it to be answered, or marked superseded?

Answers: (1) follow the script's pick; human-sample.py is the enforced tool and a picked sample is fairer; the desk's prompt follows it. (2) The 25 Nov ask is marked superseded in human-sample.md (over 10 days old, never reached main, a new weekly sample is answered); R1.24 and R1.109 stay as they are. R1.60 and R1.61 are not walked in this lane.

## Suggestions
* (Later · Capability) A "Prepare a new retainer" link on the withdrawn retainer page; the declined page's text and button share one name ("Edit and resend").
* (Later · Capability) Say why Save as version n is disabled ("Change something to make a new version"), or allow resending unchanged terms.
* (Later · Capability) One time zone for one firm's screens (QA-407).
* (Later · Scaffolding) Skip the `exports/allowed` probe for roles that cannot export, so the console stays clean.
