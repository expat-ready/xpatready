# Journey test, reviewer: PF-117 part 3 (R1.117, our staff administration screens), 2026-12-05

Commit `d340171b5553dec5531ee2cf5bad62894ab709d4` (branch `claude/nice-hamilton-7dlki6`). Isolated copy `rev117` on :4791
(never :4400), AI_LIVE=off, PLATFORM_SYSTEM_IDENTITY=local, US$0; stopped after (database removed). Review:
`product/qa/reviews/claude-nice-hamilton-7dlki6.review.md`.

## Journeys (persona · goal · expected)
1. **Main: Platform Owner invites a new hire.** Staff → Invite new staff member → a name, an expatready.com email,
   Content publisher (Country CA) → Send. Expected: an Invited row, one email with the link.
2. **Error: invite outside the company domains.** A gmail address. Expected: refused in words naming the email; no
   person and no mail.
3. **Across the screen boundary: the new hire accepts.** Open the link, then a password, then the second step. Expected:
   our console's page (QA-875), "You are all set", the row reads Active, and the reused link reads the server's words.
4. **Alternate: a deactivated account manager hands over.** On Firms → Change, set an Admin. Deactivate them with a
   reason. Expected: the handover prompt lists the firm. Later leaves "account manager inactive"; Change on Firms, or
   "Move all 1 firm" in the prompt, reassigns it.
5. **Recovery: step-up and reload.** A change refused for an old sign-in opens "Confirm it's you"; Cancel there sends
   nothing. Reloading accept-invite after step 1 resumes at step 2.
6. **Wrong role:** an Admin sees no Invite button and only End sessions and Deactivate; the Owner row refuses the Admin in
   words. Support has no Staff entry and reads the no-key words at `/system/staff`.
7. **Break it:** a double-click on Send, a long non-Latin name, a junk token, a bad country code in the filter, and the
   same email invited twice.

## How it was walked
* I ran the builder's `check_pf117_staff_browser.ts` on my copy: 52/52. It covers journeys 1 to 5 and checks the
  database underneath: the credential row is gone, the account-manager row moved, the audit lines exist and the mail
  reached the demo inbox.
* I walked journeys 6 and 7 with my own script, through the screens only (scripted Playwright, headless, in my
  scratchpad, not committed), at 1440, 1024, 400 and 720 css px (200 % zoom).
* This was not a visible-browser walk by a person.

## What held
* Every refusal shows the server's words, and nothing is sent before a missing reason or the identity tick is fixed.
* The double-click made 1 person and 1 invite.
* There is no page-level sideways scroll at any of the four widths.
* axe finds 0 violations on Staff, the invite dialog, the handover prompt, accept-invite and Firms, at 1024 and 1440.
* Keyboard only: the invite can be sent with the keyboard; Escape closes the dialogs.

## Findings (severity per this skill)
* **Major (test, not behaviour):** the SA7-D5 permission checks always pass, because the trivial branch runs
  (`check_pf117_staff_browser.ts:315-319`). Review Important 2.
* **Major (repository hygiene):** a stray "Clash" fixture, `web/src/modules/_pf1_app/routes.tsx`, breaks fixture builds.
  Review Important 1.
* **Minor:** at 1024 px the Account manager column, with its Change button, sits past the Firms table's visible edge
  (review Nit 5).
* **Minor:** the Invite form takes one country only (Nit 3).
* **Minor:** the Account manager dialog opens with the focus on Reason, not on the account-manager choice.

## Score (each 0, ½ or 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 to 4 complete through the screens (52/52) |
| Next step obvious | 1 | The handover prompt follows deactivation at once; "Go to the sign-in" after accepting |
| Plain words | 1 | "Invite sent to … The link works for 72 hours."; the server's refusals name the field or email |
| Feedback and state | 1 | A done line after each change; errors on the field; "Checking your invite link…" |
| Correct data | 1 | Database checked: one person per invite, credentials removed, firm reassigned, audit lines |
| Error recovery | 1 | Clear filters; step-up then resend; reload resumes accept at step 2 |
| Accessibility and screen sizes | ½ | axe 0 and keyboard invite, but at 1024 the new column needs a sideways scroll inside the table |
| Speed | ½ | No wait over 1 s seen; LCP and CLS not measured (`JOURNEY_STRICT=1` not run) |
| Visual quality | 1 | Screenshots at 1024 and 1440 are clean and use the console's own controls |
| Trust and sources | 1 | No AI; reasons are kept on the audit trail and Sample data is labelled |

**9/10, pass** (8 or more, and no 0). To raise the score:
1. Keep the Account manager column visible at 1024.
2. Measure LCP and CLS with `JOURNEY_STRICT=1`.

## Not tested
* A real screen reader.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* Two tabs saving the same staff row.
* The Cognito path (R1.5, held).
