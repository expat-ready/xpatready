# FO-12s journey test, reviewer role, 5 Dec 2026 (head 23491a95b9)

Isolated copies `rev12s` :4681 and `rev12p` :4682 (AI off, local identity, local email adapter; US$0). Scripted runs: j_36 27/27 twice, `check_fo12s_automation_browser.ts` 45/45 (JOURNEY_STRICT=1). Walks: my own headless Playwright probe, using only what a person sees (click, type, Tab, read), with the database read underneath.

## Journeys (persona · goal · result)
1. **Case Manager: put a lead into a follow-up and see what happens** (main). The lead page shows Follow-ups, then Add to follow-up, then Going-cold. Enrolled in shows Sent for the person with consent and "Skipped: no consent" for the one without. **Held** (j_36 C1, suite BR-3/4).
2. **Owner: switch the follow-up off with messages still queued.** The dialog names the people; the steps read "Cancelled: recipe switched off"; nothing stays queued underneath. **Held** (j_36 C3).
3. **Case Manager: message a filtered list.** Leads, then Message many, then words, then Preview: "Will send to 1, skipped 1: no consent 1." with names. Send opens the results page. **Held**.
4. **Alternate: edit after the preview.** Says "Preview again", and Send is off. **Held**.
5. **Recovery: Cancel, then reopen later.** The old preview is still shown as fresh. The label said "Send to 2"; a lead had arrived meanwhile, and 3 were sent underneath. **Failed**: review finding 2.
6. **Error: a saved view the page cannot apply.** The list reads "no leads are shown", yet Message many is on and its preview names 2 people. **Failed**: review finding 1.
7. **Wrong role by URL: Case Officer** on `/front-office/message-many` and `/settings/assignment`. No menu entries; the server answers 403. The Message many page shows the raw key `agent/communication:bulk-send` plus a useless Try again (N1); the assignment page says who sets it. **Held, with a wording nit.**
8. **Owner: lead assignment.** Round robin with nobody ticked is refused; with two people it saves (ROUND_ROBIN underneath) and switches off. The catch-all row is read-only. **Held** (suite BR-9).
9. **Across the boundary: prospect page.** The Follow-ups section shows; adding to No-show recovery (off) is refused with "This follow-up is switched off on the Automatic messages page." **Held** (no committed test: N2).
10. **Break it.** A hostile and RTL 200-character subject (`<img onerror>`, Arabic, é×150) renders as text, with no sideways scroll. A double click on Send and Add is guarded (busy plus `isPending`). Reloading mid-dialog drops the draft (a fresh mount).

## Accessibility and sizes
Keyboard only: Tab reaches the Message many button. Enter opens the dialog with focus on Subject; Tab moves to Message and then to Insert "First name"; Enter inserts `{{ first_name }}` at the cursor. Escape returns focus to the button. axe (WCAG 2.2 A/AA) is clean at 375/1024/1440 on every new screen (suite). At 200 % zoom (512 css px, scale 2), the page scrolls sideways by 0 px on the lead page, the Message many list, the Message many dialog and Lead assignment. No page error and no console error beyond the expected 409/403 answers.

## Data underneath
Run rows: one per enrolment. Outbox: only consenting people get a row, and the person without consent gets a SUPPRESSED row (j_36). The bulk send's `recipientCount` equals the preview within one opening. After a reopen it does not (journey 5). Assignment rule: values exactly as entered, `active` toggled.

## Score (0 / ½ / 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All three R1.36 clauses by screens, twice |
| Next step obvious | 1 | Add to follow-up sits beside what it changes; Send opens the results page |
| Plain words | ½ | Raw permission key on 403 (N1); otherwise plain, server refusals in words |
| Feedback and state | ½ | Stale notice works within one opening, but a reopened dialog shows an old preview as fresh |
| Correct data | ½ | "Send to 2" sent 3; audience wider than the list shown under a saved view |
| Error recovery | 1 | PREVIEW_AGAIN, refusals at the field, retry on load errors |
| Accessibility and screen sizes | 1 | Keyboard path, axe clean, 0 px at 200 % zoom |
| Speed | 1 | Leads list 438 ms, preview 153 ms |
| Visual quality | 1 | Team look, one primary per panel, status pills in words (`screenshots/fo12s-*-1440.png`) |
| Trust and sources | 1 | Sample labels; every skipped person named with a reason; no AI |

**Score: 8.5 / 10. Pass (8 or more, no 0)**, but the two Important findings in `review.md` still block Approve under REVIEW.md. Fixes that would raise the low criteria, most valuable first: reset the dialog on open (finding 2); disable Message many while the list shows nothing (finding 1); plain 403 words (N1).

Could not test: a real screen reader; an intended user's unaided walk (D17/D20, the founder's); Cancel during a long SENDING send.

## Round 2 (head 7ecab87c79c40216c4401babc329d8e64216ace3, 6 Dec)
On fresh isolated copies (:4706, :4707): j_36 passed 27/27 and `check_fo12s_automation_browser.ts` passed 50/50 (strict). Plain words moves to 1 (N1 fixed) and feedback and state moves to 1 (a reopened dialog is fresh; I2 fixed). Correct data stays ½: the audience under a saved view is fixed (I1), but the server's preview key still leaves out the people (P1, an FO-12c row for the tech lead). **Score: 9.5 / 10, Pass.** Details are in `review.md` Round 2.
