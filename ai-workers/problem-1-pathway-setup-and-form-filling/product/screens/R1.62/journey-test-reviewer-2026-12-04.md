# Journey test (reviewer): R1.62 PF-4pw, PR #4572, head 1daf090c0e527410c7fad7f5d334ec7f8f03b9d7

Reviewer, 4 Dec 2026. PF-4pw is API only (the staff panel is part 5), so the "walk" is a series of staff and client requests.
* **Set-up.** I ran a temporary copy of `check_pf4pw_portal_access.ts`'s app on a scratch database: every migration, PF-3's Sample seed, the real MessagePort (local email) and the real guards. Main's PF-4pa activation and password sign-in controllers were added.
* **Clean-up.** The file and the database were removed afterwards. Never :4400.
* **Simulated.** No intended user walked this (D17/D20 stay with the founder).

## Journeys (personas: Owner, the firm's staff; Client G, the principal applicant)
| # | Journey (goal in their words) | Expected | Happened |
|---|---|---|---|
| 1 | Owner: "Invite my client to the portal" (main path) | email with a /portal/<firm>/activate/<token> link; the link check gives 200 | as expected |
| 2 | Owner: "They lost the email, send it again" | the first link is dead at activate; the new one works | first link 404 at activate; second link 200 with a session; state ACTIVE, history USED and VOIDED |
| 3 | Client G: "Let me back in with my password" | 200 | 200 |
| 4 | Owner: "Pause their access" (suspend with a reason) | sign-in refused; the open session ends | 401 CLIENT_PAUSED; the old token gives 401 on `/me` |
| 5 | Owner: "Restore it", then "sign them out everywhere" | sign-in works, then that session ends | 200, then 401 on `/me` |
| 6 | Owner: "Revoke", then "re-invite" (recovery) | revoked is refused; the old password does not open a re-invited account | 401 CLIENT_REVOKED; 401 CLIENT_NOT_ACTIVE |
| 7 | Owner: revokes while the client is still pending, then re-invites | the pending link is dead; the new one sets a new password | 404 at activate; new link 200; old password 401, new password 200 |
| 8 | Error: resend for an active client | 409, naming what to do | 409 PORTAL_STATE |
| 9 | Break: the client types their address with a trailing dot | the same account (the invite accepts such a record) | 401 SIGN_IN_REFUSED (review N1, Nit) |

Wrong role, another firm, the suppressed address, a merged record and DW1-DW13 are in the PR suite (73/73 at this head, the builder's run).

## Data underneath
The invitation states shown in the access state match the table: one USED and one VOIDED after journey 2. Status moves as the table says. The per-action audit lines (no email on any line) are asserted by the PR suite (DW12).

## Score (each 0 / ½ / 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1-7 end where the staff member meant |
| Next step obvious | 1 | Each 409 names the next action (Resend, Re-invite, restore) |
| Plain words | 1 | "Invitation not sent: unsubscribed", "This client's access is paused" |
| Feedback and state | 1 | Access state: status, sessionMayBeOpen and per-link LIVE / USED / VOIDED / EXPIRED |
| Correct data | ½ | Right everywhere except the trailing-dot address (N1) |
| Error recovery | 1 | A refused send changes nothing; revoke, re-invite and new password all work |
| Accessibility and screen sizes | 1 | No screen: scored as a consumable contract (RFC 9457 problem details, field-level 422), as in the part-1 report |
| Speed | 1 | No noticeable wait on the Sample data |
| Visual quality | 1 | No screen: one answer shape (the access state) after every action |
| Trust and sources | 1 | No AI. Every action is recorded as the staff member's |

**Score: 9.5 / 10. Pass** (8 or more, no 0). To raise it: one email form for writing and reading (N1).

## Not tested
Any browser, axe or width run (no screen until part 5), Cognito, a real screen reader, and an intended user's walk.
