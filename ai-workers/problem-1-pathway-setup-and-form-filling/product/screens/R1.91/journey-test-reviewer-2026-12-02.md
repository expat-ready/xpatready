# R1.91 part 1: journey test (reviewer role), 2 Dec 2026, commit d096b0d9cc7b89ace07e57c8dfff8a1651737aa2

This part has no screen. The persona is the operator: the tech lead, or a CI job, getting a Stripe test account ready, plus the walk that relays Stripe's events to a copy. I tested through the command line, the suite's recorded Stripe answers, a scratch probe and the suite's scratch database. There was no network and no live Stripe. I used no port; port 4400 was not touched.

## Journeys
| # | Journey | Expected | Result |
|---|---|---|---|
| 1 | Main: first set-up on an empty test account | 3 products and 6 CAD prices, tax-exclusive. Ids written to `platform_plan`. Portal configuration made. Checklist lines printed. | Held (suite, 60/0) |
| 2 | Run it again | Nothing made, the same ids | Held (suite) |
| 3 | A plan added a day later | Only its 2 prices and 1 product are made | Held (suite) |
| 4 | Error: a plan's amount changed, or a price was archived, inclusive or made for another plan | CONFLICT named, nothing made, nothing written | Held (suite: 8 cases, plus the database side) |
| 5 | Wrong key: `rk_live_`, none | Refused with exit 2 before any call | Held (I walked it) |
| 6 | Error: the database cannot be reached | One plain line, exit 1, "platform_plan not written" | Held (I walked it) |
| 7 | Alternate: a period loses its Sample price | That period's id is cleared | Held (suite, database) |
| 8 | Portal drift: the configuration was edited in the dashboard | Any change from PORTAL_FEATURES is a conflict | **Partly held.** Plan switching and immediate cancel are caught. Customer update turned on gives `[]` (probe). The checks for card off, invoices off and deactivated each stay green when removed (mutation runs). See review I1. |
| 9 | Relay main: events since the start, oldest first, once each | Signed, accepted by our own webhook check | Held (suite) |
| 10 | Relay given a live key | Refused before any call, in plain words | Refused before any call, but with a raw stack and the words "the set-up script" (review Nit 1) |

## Data underneath
With no conflict, `platform_plan` gets exactly the ids that were found or made. With a conflict, a portal conflict or a dry run, it stays unchanged (suite, scratch database). Signup (`signup.ts:139`) and plan-change (`plan-change/service.ts:48`) read these columns. Main's newer code does not change how they are read.

## Break it
| Attack | Result |
|---|---|
| A mistyped flag (`--dryrun`, `--dry-run=1`) | Refused, never a full run (held) |
| `PLATFORM_ENVIRONMENT=production` | Refused (held) |
| A foreign signing secret on the relay | Refused by our check (held) |
| A tagged portal configuration with customer update on (address, tax id) | Not a conflict (I1) |

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | ½ | Works on recorded answers. The live proof line was skipped (no network). |
| Next step obvious | 1 | A CONFLICT line says "platform_plan not written" and names the fix. |
| Plain words | ½ | The set-up script answers in one line. The relay's command line prints a stack for a live key or a bad secret. |
| Feedback and state | 1 | One line per price (made or found), the portal id, a count. |
| Correct data | ½ | The price ids are right. The portal check misses one key and leaves three checks unproven (I1). |
| Error recovery | 1 | Re-runs are safe. A run that stops half way is found again on the next run. |
| Accessibility and screen sizes | 1 (N/A) | No screen. |
| Speed | 1 | 60 checks in seconds. |
| Visual quality | 1 (N/A) | No screen. |
| Trust and sources | 1 | Amounts come from the plan table (labelled Sample). The events are Stripe's own. Test keys only. |

**8.5/10. Passes on score, with no 0.** To raise it: fix I1 first (correct data), then make the relay's refusals plain (plain words).

Could not test: live Stripe test mode, real runners in parallel, and an intended user walking it unaided (D17/D20 stay with the founder).
