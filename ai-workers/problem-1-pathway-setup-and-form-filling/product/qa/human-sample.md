# Human sample: the founder walks 2 newly Proven capabilities a week (P-782 (1))

Written by `tools/human-sample.py` (lead-watch.sh). The Lead records the founder's answer for each row under its ask with `python3 -I product/tools/human-sample.py answer R1.n yes|no "note"` and commits. A "no" reopens the row as Partial with a qa bug; an ask unanswered for 7 days is a red "Needs you" line.

## Ask 2026-11-25 16:31 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.24 24 Each firm's own web address | http://localhost:4400/ (no journey path on main: start here) | `<firm>.expatready.com` opens that firm's public pages only; a taken, reserved or malformed address refused in words; another firm's address never shows this firm's data | yes / no |
| R1.109 109 Complaints record | http://localhost:4400/ (no journey path on main: start here) | A complaint recorded with who, about what, dates and outcome; never deleted; the list filters by state | yes / no |
superseded: by the 2026-12-05 15:24 IST ask (R1.50, R1.55) — Lead 28, 5 Dec: over 10 days old, it was only on lead/2026-11-25-lead8-front-door and never reached main, and a new weekly sample is answered; R1.24 and R1.109 stay as they are on CAPABILITIES.

## Ask 2026-11-29 07:18 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.10 10 Checking every input | http://localhost:4400/account | Every PF/FO route checks body, query and params against one schema; wrong type, missing, unknown and over-long fields each answer 400 Problem Details naming the field in plain words; qa probes every route in the route table | yes / no |
| R1.48 48 Sending, delivery state, bounces, the firm's sender name | http://localhost:4400/book/sample-firm | Each message shows Sent, Delivered, Bounced or Failed from the provider's test events; a hard bounce stops sends to that address; the from-name is the firm's | yes / no |
answer: R1.10 yes (2026-11-30 14:47 IST) — 8.5/10 journey-test by Lead 4 (P-878); minors: Add a lead 'probe@' gives 'An email or a phone number is needed' with no field marked; slots query refusal titled 'Not booked' and says 'body' for a query field; booking form cuts a long given name to 100 without saying so; API answers 422 where the row says 400 (wording)
answer: R1.48 no (2026-11-30 14:47 IST) — 7.5/10 journey-test by Lead 4 (P-878). Major: after a hard bounce the next email is stopped (data) but staff see it nowhere: its record is filed under a stray new person with no lead, so the lead page shows only the old bounce. Minors: the visitor still reads 'We have sent the details to...' when nothing was sent; the same email made two open leads; Failed takes ~22 min with no staff alert

## Ask 2026-12-05 15:24 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.50 50 In-app notifications; personal notification settings | http://localhost:4400/account | An event notifies its people; read per person; a kind switched off stops for that person only | yes / no |
| R1.55 55 Withdraw, re-issue, decline, signed offline | http://localhost:4400/front-office/settings/retainer-templates | Withdraw stops the link; re-issue makes a new version; a decline kept with its reason; Signed offline needs the uploaded file and moves the prospect as a signature does | yes / no |
answer: R1.50 yes (2026-12-05 15:46 IST) — 9/10 journey-test by cloud qa (P-878; isolated copy :4471 on main e892863384, live AI off; j_50 21/21 twice). Assign on the lead page notifies only the assignee (double click: one notice), bell named for screen readers, opening it lands on the lead and reads it for O only (T stays 1), In app off for Work handed to me stops O only and back on resumes. Minors: the lead page shows Arrived in the browser's zone while the notice says Toronto time (QA-407 class); the case officer's lead page logs a 403 (exports/allowed) in the console
answer: R1.55 yes (2026-12-05 15:46 IST) — 8.5/10 journey-test by cloud qa (P-878; isolated copy :4471 on main e892863384, live AI off; j_55 36/36 twice). By screens from a lead: Engage, checks, Prepare, Send; client declines (blank reason: No reason given; French+Japanese reason kept word for word); Edit makes v3/v4, old link refused in words; Withdraw needs a reason (refused on the field), double click withdraws once, link says withdrawn; new retainer, Signed offline refuses no file on its field, PDF+reason makes Signed on paper and the prospect Won once (one prospect.won line), a second record 409. Minors: prospect page says Times in Toronto time but shows UTC clock times (QA-407 class); text says Edit and resend but the button reads Edit, and Save as version n stays disabled with no hint when nothing changed; the withdrawn page says Prepare a new one from the prospect with no link but the breadcrumb

## Ask 2026-12-07 11:12 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.60 60 Deposit request prepared on signature | http://localhost:4400/ (no journey path on main: start here) | A signed retainer with a deposit row and trust Yes prepares one trust deposit request (Ask me first, no invoice); the same signature event again makes none | yes / no |
| R1.107 107 Pathway assessment AS-2: five provincial streams, client copy | http://localhost:4400/ (no journey path on main: start here) | Each stream says eligible or not with its cited rule; the reviewed client copy is stored and attached under the person's Documents (Lead 43's narrowing for 7 Dec, #5494 comment 7462524100; Send by email R1.107-later, after PF-19s) | yes / no |
answer: R1.60 no (2026-12-07 11:49 IST): 4/10, journey-test by Founder desk 3 on the founder's order (demo :4400, main aa8cca580, live AI off, US$0). BLOCKER: a person cannot reach "trust Yes": Money › Invoices, trust question Yes answers "Set up payments first: this firm's payment settings are not saved yet"; no screen or API route creates money_payment_settings (main's api/src only updates it, client-money/trust/service.ts:116; j_60 inserts it by SQL), and Getting paid's Connect with Stripe refuses the same way (card/account.ts:86). So no deposit request can be prepared in a real firm; the same gap blocks invoices (drafts.ts:275) and card set-up. Good: conflict and identity checks gate the retainer (SOR/2022-128), the identity check never takes the full document number, the starter template uploads cleanly. Minors: "Times in Toronto time" with IST clock times (QA-407 class); header shows the key "sample-firm"; Money not in the staff menu; "Set up payments first" links nowhere. Lead 46 ruling: R1.60 goes back to Partial (P-488) until a payment-settings screen and route exist; qa records it.
answer: R1.107 no on the demo (2026-12-07 11:49 IST): journey-test by Founder desk 3. On :4400 Assess offers only "Visitor visa · release 2"; the five provincial streams load only through tests/runtime/setup_provincial_streams.ts on isolated copies, so a person cannot see the capability on the demo. Logic stays proven by qa (32/32 by screens); the 4 Ontario quotes checked live on ontario.ca (updated 18 Nov 2026), word for word. Lead 46 ruling: Works stands on qa's proof; a demo-data row loads the five streams.

## Ask 2026-12-15 07:39 IST

Rows newly Proven on main (since the last ask, at least 7 days back): 2 of 2 picked from them.
Walk each on the demo like a person; is everything aligned with what the row promises?

| Row | On the demo (:4400) | What to look for | Aligned? |
|---|---|---|---|
| R1.54 54 E-signature with evidence; send any document for signature | http://localhost:4400/front-office/settings/retainer-templates | Signing in the vendor's sandbox (no priced call) returns the signed file and its evidence, stored on the person; any uploaded PDF can be sent for signature | yes / no |
| R1.106 106 Pathway assessment AS-1: Express Entry and FSW scores | http://localhost:4400/ (no journey path on main: start here) | Answers give the scores from cited official rules (page, quote, date, P-170), each score with its parts; a missing answer says what is needed | yes / no |
