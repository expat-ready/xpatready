# Order of work after the film cut (Lead 21, 19 Dec 2026, 15:54 IST)

Asked by Founder desk 7. A recommendation: nothing here starts a lane. Sizes are the Lead's judgement in lane-days.

**Staging limits the order.** A merged test file redeploys staging, so journey PRs do not merge Sun 14:00-22:00 or before Monday's take. Until then: clean runs, reviews, retests and records.

## 1. Journeys
| Order | Journey | Walk so far | Still missing | Size |
|---|---|---|---|---|
| 1 | GJ13 staff leaves | 17/17 | two clean runs on the new layout; on staging, the person who left is refused at sign-in (separate qa firm, never Maple) | 0.5 |
| 2 | GJ12 document asked again | 15/15 | two clean runs; the reminder: the demo clock must reach the chase job (one small app row, no brief yet); real mail on staging | 1 |
| 3 | GJ9 change and recovery | 26/26 | two clean runs; on staging, pay twice is recorded once, and a removed person cannot open the case; j_64's set-up by screens | 1 |
| 4 | GJ10 client portal | 49/49 | invoice and pay steps (invoice builder #7886 is merged, so they can now be written); on staging, real invite and reset mail, signature, Connect and test card; needs a program staging can open a case on | 1.5 |

Also near: GJ11 (13/13; the IRCC PDF copy is simulated, one real Adobe run on 19 Nov) and GJ1 (three rulings owed by Lead 21; one staff sign-in on staging).

## 2. Serious bugs (25)
* Retest only, 6: QA-1389, 1380, 1549, 1394, 1396, 1385. Brief 2026-12-19-23, 0.5.
* Walk on staging, 6: QA-1369, 1371, 1372, 1373, 1374, 1395. One qa lane, 0.5, no brief yet.
* Film PRs then retest, 3: QA-1545, 1547, 1548.
* Open, 10: lane A QA-1382, 1384, 1387 (1.5); lane B QA-1494 (0.5); UI-3b lane QA-1541 (0.5, brief -16); lane C demo data QA-1386, 1393 (0.5); QA-1392 in #7732's push; QA-1059 ruling by Lead 21 first; QA-1072 is the corporate work.

## 3. Hold back
At most 4 app-code PRs in review, 2 of them journeys; no new polish, corporate stays drafts, until the serious list is under 5. The three standing Minor lanes (P-1016) would pause: the founder's word needed.

## 4. Counting
The five counted journeys (GJ4, 6, 8, 14, 15) were not in the 19 Dec strict re-score (GJ1, 2, 3, 5, 9-13). Their checks hold database or API writes (for example j_22 sets the payment hold by SQL; the GJ14 set-up opens and files by API). Judge them once by P-1100 before any freeze; the count may fall below 5. Size 0.5, reading and runs.

## 5. Added 20:00 IST: the missing money screens (FO-7s4, R1.96 and GJ6)
* **FO-7s4 was not in this order, nor in the last forecast** (F-20261218T1302Z: its plan has no FO-7s4 row and starts from "proven 110/110"). The requirements are all Must for Release 1 (AG-6-23, AG-6-75, AG-6-76; triage 8 Dec).
* **Place:** part 1 (refund a payment, reverse an entry, write off) goes directly after GJ13 and GJ12, in its own lane, before GJ9 and GJ10: it repairs R1.96 and is also the missing screen of golden journey 6. Part 2 (payment plan and the client's schedule) follows in series; the brief says both parts share the invoice page.
* **Size (Lead's judgement, not measured):** part 1 one lane-day, part 2 one lane-day, plus about half a day of qa. Money: the Lead reads every difference, a breaker runs, founder-visible screens follow the approved FO-7s0 concept. Autopay belongs to FO-7p and is not in this size.
* **Before a start:** the brief design/briefs/FO-7s4.md is from 16 Nov and must be refreshed (the credit note panel and the trust refund have since been built).
