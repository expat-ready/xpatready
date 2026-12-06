# Journey test (reviewer): PF-4ps part (c), the Portal access panel and the demo inbox, 6 Dec 2026

Commit e72e34a34fbb3e97a7ded3ff333678fcf1f7bf15. I did not build this. Isolated copy `review_pf4ps` on :4591 with `PLATFORM_IDENTITY=local`, started and stopped by a trap in the same command. Never :4400. US$0.
How I walked it: headless Playwright driven like a person (click, type, read), signed in with `POST /api/platform/session/local` plus sessionStorage `xr-staff-session`, as `tests/check_pf4ps_access_panel_browser.ts` does. The fixture clients are SQL rows, as in that check. Screenshots are in my scratchpad and are not committed.

## Journeys
1. **Owner gives access (main).** Open `/clients/:id` → Portal access shows "Not invited", "Last sign-in: never" and Invite → Invite → "Invited, waiting for the client", one Live invitation, "Invitation sent. It works once, for 7 days." **Held.**
2. **Across the boundary (W1 to W2).** `/inbox?address=<client>` → "Your client portal at Sample immigration firm", the body shows "(link below)" and no raw token, and "Open your link" goes to `/portal/sample-firm/activate/<token>`. **Held.** That page belongs to (b2) and is not built yet: by design.
3. **Owner on an active client (W5).** Suspend, End sessions and Revoke shown → Suspend opens "Why is access paused?" → a reason containing an email draws the server's words on the field, the panel stays open and the text is kept → Cancel returns focus to Suspend. **Held.**
4. **Owner cancels Revoke.** The dialog title, "Every session ends now…" and "No, keep access" are shown; Escape returns focus to Revoke and nothing changes. **Held.**
5. **Case Officer (invite key, no manage).** On an Invited client only Resend is shown. **Held.** A double click on Resend sent **2 POSTs and wrote 2 new invitations (1 → 3); the client got two emails**, and the panel reported one send. **Failed (I1 in the review).**
6. **Read only.** State, last sign-in and history are shown; there are no buttons; "changing it needs another role". **Held.**
7. **Error and recovery.** The state read was forced to 500 → "Portal access could not be loaded." with Try again (axe clean) → Try again → Active. **Held.**
8. **Owner double clicks Invite.** One invitation (the server refused the second POST with 409), but two POSTs were sent and the result line depends on which answer lands last. **Partly held (I1).**
9. **Screen sizes.** A client named with 120 characters, at 1024 px and at 200 % zoom (720 CSS px) with the Revoke dialog open: no sideways scroll. The builder's check covers 375 and 1440. **Held.**
10. **Case-side mail is unchanged.** A `demo_message` link still lists with "Open your link" to `/link#t=…`, with the token hidden. **Held.**

## Data underneath
The account status in `platform_client_account` matched the panel after each step. Invitation counts per account were checked with SQL (journeys 1, 5, 8). Wrong role by API: the builder's check shows Read only invite → 403, Case Officer restore → 403, Billing state read → 403, with nothing written.

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Every state's action worked: J1, J3, J4, and the builder's 36/36 |
| Next step obvious | 1 | One filled primary button per state (screenshot `owner-invited-1440.png`) |
| Plain words | ½ | Mostly plain. PF-4pw's "You cannot unsuspended now." shows in the panel (P1); copy differs from concept §5 (N1) |
| Feedback and state | ½ | Result line, busy button and field errors are there; a double Resend shows one success for two sends (I1) |
| Correct data | ½ | A double Resend writes two invitations and two emails (I1); everything else was exact |
| Error recovery | 1 | J7, field errors in J3, and the conflict re-read in the builder's check |
| Accessibility and screen sizes | 1 | axe clean on 8 states, keyboard Invite, 375/1024/1440 and 200 %, focus returns (J3, J4) |
| Speed | 1 | The panel drew in under 1 s each time; one read per panel |
| Visual quality | 1 | Matches the record's panels |
| Trust and sources | 1 | No AI; refusals are the server's own words |
| **Total** | **8.5 / 10** | **Pass** (8 or more, no 0) |

Fixes that raise the low scores, most valuable first: (1) an in-flight guard on every action (I1) lifts correct data and feedback; (2) align the copy with §5, including the address in "Invitation sent to <email>" (N1); (3) a PF-4pw row for the refusal grammar (P1).

## Could not test
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). `JOURNEY_STRICT` LCP and CLS. The client pages after "Open your link" ((b2) and (b3)).
