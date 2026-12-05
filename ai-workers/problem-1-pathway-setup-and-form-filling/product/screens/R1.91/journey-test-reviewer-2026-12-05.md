# R1.91-3: journey test (reviewer role), 5 Dec 2026, commit ea5133afdc421913aeec62c82024df3cc80870b1

R1.91-3 (billing emails on every plan change and cancel, PF-16 part 2) adds no screen. The people involved are the firm's Owner, who changes or cancels the plan, and the Admins and the billing-email holder, who receive the email. Without a Stripe key, a plan change on a running copy only answers "Billing is not set up here" and sends nothing (PR body, "On the demo"). So I walked each journey through the PR's own end-to-end check, which uses real HTTP routes, the real database, recorded Stripe answers and a recording mailer. I added one mutation run and an `EXPLAIN` on its scratch database. I used no port; port 4400 was not touched. There was no live Stripe and live AI was off.

## Journeys
| # | Persona, journey | Expected | Result |
|---|---|---|---|
| 1 | Owner: raises the plan now (main path) | One plan change confirmation to the Owner, the Admin and the billing email, at once, naming the old and new plan, the amount and the billing page | Held |
| 2 | Owner: monthly to yearly now | One email each, billed yearly, with true words about the charge | **Partly held.** The email is sent, but its charge sentence says "for the rest of the current billing period", which is false when the period restarts (review Important 1) |
| 3 | Owner: plan switch in the trial | One email, no amount | Held |
| 4 | Owner: books a lower plan | One email with the new plan, the date (firm's zone) and what is lost; no refund | Held |
| 5 | Owner: yearly to monthly at the anniversary | One notice with the date; no refund | Held |
| 6 | Owner: cancels in Stripe's portal, undoes it, cancels again | One email per cancel, none for the undo, none for a repeated event | Held (sequentially; review Nit 1 covers the rare interleaved case) |
| 7 | Admin (wrong role): changes the plan or opens the portal | 403, no email, no line | Held |
| 8 | Error: one send fails, then the sweep retries | The change stands; the others are sent; the retry sends only the missing one and records once | Held |
| 9 | Error: a suppressed address | Final for that address; the others are sent; counted | Held |
| 10 | Late: a change not emailed for 7 days | Not sent late; sent within the window | Held |

## Data underneath
* Each source line gets exactly one `platform.billing.email_sent` line, with its version and template.
* Member, Reviewer and Viewer staff receive nothing.
* Another firm's send touches none of this firm's lines.
* The plan change's own rows and amounts are unchanged by the send (suite).

## Break it
| Attack | Result |
|---|---|
| The after-change send and the sweep at the same moment | No duplicate email, by MessagePort's per-key lock (code read). Not tested: with the `email_sent` re-check removed, all 31 checks stay green (review Nit 3) |
| A sweep with weeks of audit lines | The query has no index for its read; it scans all of `audit_event` every 5 minutes (EXPLAIN; review Important 2) |
| A `cancel_at` set on another date in the dashboard | Counted as a cancel, but the email gives the period end as the date (review Nit 2) |

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | All four B.3 emails are sent, once each, to SA-4-53's set (31/0) |
| Next step obvious | 1 | Each email names the billing page; the cancel email says how to undo it (Manage plan and billing) |
| Plain words | ½ | Plain and short, but one charge sentence is wrong on a period change (Important 1) |
| Feedback and state | 1 | `email_sent` lines record the template, the version, and how many were sent and refused |
| Correct data | ½ | Recipients and walls are right; the charge words (Important 1) and the cancel date when `cancel_at` is set (Nit 2) are not |
| Error recovery | 1 | Retry only to the missing recipients; a refused address is final; the change always stands |
| Accessibility and screen sizes | 1 (N/A) | No screen |
| Speed | ½ | The check takes 13 s, but the sweep's read is unindexed (Important 2) |
| Visual quality | 1 (N/A) | No screen; plain-text emails |
| Trust and sources | ½ | Our own facts and no refund promise (SA-4-49); the live test-mode portal is not proven here (SKIP) |

**8/10. Passes on score, with no 0.** To raise it: fix Important 1 (plain words, correct data), then Important 2 (speed), then the live portal run (trust).

Could not test: live Stripe test mode, a real mail provider's latency on the after-change send, and an intended user reading the emails unaided (D17/D20 stay with the founder).
