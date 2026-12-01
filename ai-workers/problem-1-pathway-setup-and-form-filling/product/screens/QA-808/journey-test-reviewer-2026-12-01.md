# QA-808 journey test: reviewer, 1 Dec 2026

Commit: `0a455a10d7bd53a5212d312658959a6827d73341`. Tested on an isolated copy, `q808rv` on :4479 (never :4400), signed in with local sign-in as the Sample firm's user-R. Every row was Sample data and nothing was spent.

## Journeys
1. **Main path (visitor, then staff).** A visitor books twice on `/book/sample-firm` by screens, both times with the Sample hard-bounce address. The first confirmation bounces and the address is suppressed. The second booking is merged at arrival and its confirmation is stopped. Staff open the surviving person's lead page and see both emails. **Held:** the box shows "Not sent: an earlier email to this address bounced" above "Bounced: The address does not exist or refuses email" (`check_qa808_merged_messages.ts` S1, 13/13).
2. **Alternate (API).** The same reads by LEAD and by FO_PERSON. **Held:** both messages, each listed once (S2).
3. **Empty.** A person who was never merged reads none of these messages. **Held** (S3).
4. **Wrong record.** The merged-away person read directly does not show the survivor's messages. **Held:** it answers 404 or shows only its own message (S2 fail case).
5. **Recovery.** Reload, and look at 400, 1024 and 1440 px (my own walk script, `/tmp/claude-0/-home-user-xpatready/c00cda1a-243e-545e-8802-7c0d0625272e/scratchpad/q808r/walk.mts`). **Held:** the same content at every width, no page or console errors.

## Data underneath
There are two `msg_outbox` rows. The stopped row keeps the merged-away person's `subject_id`, and no row was copied or rewritten (S2 fail case). One `msg_suppression` row was written, reason HARD_BOUNCE.

## Break it
* An undo of a merge clears `merged_into_id`, and the read follows that live (code read; not exercised by screens).
* A merge chain three deep, c into b into a, is read in full (S3).
* A merge across firms is impossible by schema (the foreign key includes `firm_id`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | S1: the stopped email is shown on the lead staff work from |
| Next step obvious | ½ | It says "Not sent" and why, but suggests no action (none is in the concept; not a finding) |
| Plain words | 1 | "Not sent: an earlier email to this address bounced" |
| Feedback and state | 1 | Not sent and Bounced badges, each with a time |
| Correct data | 1 | Exactly 2 rows, each once; nothing moved |
| Error recovery | ½ | Reload holds; undo checked by code only |
| Accessibility and screen sizes | ½ | axe WCAG 2.2 A/AA on the box found 0 violations at 400, 1024 and 1440 px, with no sideways scroll; keyboard-only not walked |
| Speed | 1 | About 380 ms from page load to the box filled, at each width |
| Visual quality | 1 | `box-400.png`: clean, the same as the panel on main |
| Trust and sources | 1 | The address is masked (b…@example.com); Sample data only |

**8.5 / 10. Pass** (8 or more, no criterion at 0).

## Not tested
A real screen reader. A keyboard-only walk. An own-only viewer by screen. An intended user's unaided walk (D17 and D20 stay with the founder).
