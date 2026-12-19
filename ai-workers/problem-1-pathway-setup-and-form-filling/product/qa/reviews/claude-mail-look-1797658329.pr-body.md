Title: platform: MAIL-LOOK — our invitation, set-password and sign-up verification emails look finished

**Plan first** (Lead 21's message 19 Dec, the founder's ask through his desk). Results are added as each step lands. US$0, no new package, no migration, nothing on staging.

Duplicate check (origin/main c01ce8b87e, 11:20 IST 19 Dec): no open PR or branch for MAIL-LOOK; open email PRs are #7817, #7700 and #7635. Of the files of #7786, #7789, #7732, #7779, #7886, #7889 and #7890, this PR touches none.
**Overlap:** #7817 (CL-AD2, a draft, last touched 18 Dec) also edits `firms/signup-identity.ts` and `firms/cognito-signup.ts`, in other hunks. It adds a "new code" email that still says "ExpatReady". Whichever merges second merges the other (P-270). The new-code email should get the same button; a one-line follow-up.

## Where each email is built (traced on origin/main)
| Email | Code | Sends as | Layout today |
|---|---|---|---|
| Sign-up verification | staging: `firms/cognito-signup.ts` `CognitoSignUp.register`; local: `firms/signup-identity.ts` `LocalSignUp.register` (chosen in `firms/runtime-ports.ts`) | platform account email (no firm yet) | `emailLayout`, neutral, no logo possible |
| Owner invitation | `identity/session/first-owner.ts` (tool `tools/first-owner.ts`) | firm email | `emailLayout` with the firm's brand and logo |
| Set-password | `identity/session/first-owner.ts` `setPasswordMail` (the tool's `--resend` and the staff door) | firm email | same |
| Team invitation | `identity/service.ts` `emailInvitation` (`POST /api/platform/staff/invitations`, batch, resend) | firm email | same |
| Our own staff's invite | `system-identity/invites.ts` `StaffInvites.issue` | platform account email | neutral, no logo |

All five send plain text only through MailPort → MessagesMail → MessagePort. None of their wording comes from deploy/cdk or a Cognito setting. The user pool sets no message template and creates users with SUPPRESS; `identity/session/email-sender.ts` is wired nowhere.

## The plan
1. **One button in the one layout.** `MailAction { label, url }` (`ports/messages.ts`; on MailPort's fields too) travels with the words to `messages/layout/email-layout.ts`. With an action, the HTML draws:
   * a react-email `Button` (already in `react-email` 6.11.6) in the brand colour, with white words (brand colours are held to 4.5:1 on white);
   * under it, the same link as small muted text: "If the button does not work, copy this link into your browser: …".
   The HTML body leaves out the line that only leads in to the link ("Open your invitation: <link>"). A longer sentence keeps its words. Sizes come from three new email tokens (`button-radius`, `button-y`, `button-x`) in the one token file.
2. **Unchanged:**
   * The plain-text part (every line, with the link).
   * The link, token, expiry, sender, reply address, template key and idempotency key.
   * The verification code, which stays in the words.
   * Firm emails without an action (byte for byte the same branch of the layout).
   * Escaping: every value is a React text node or attribute.
3. **The five emails pass their own link as the action:** "Confirm your email", "Open your invitation" (Owner and team), "Set your password", and for our staff's invite "Set your password" / "Set a new password".
4. **One name:**
   * "Expat Ready" in the subjects and words of the sign-up verification and our staff's invite (they said "ExpatReady"). The firm emails already say "Expat Ready".
   * A platform account email's layout header and "Sent by" line read "Expat Ready" (`PLATFORM_BRAND_NAME`). This is for every platform account email: one product name.
   * Not renamed: screens, sign-in keys, the passkey name, the authenticator label.
5. **The logo:** firm emails already draw the firm's logo when set (`emailBrandOf`). Platform account emails have no firm, so no logo.

## Checks
* New `tests/check_mail_look.ts` (no server):
  * a button whose address equals the fallback link, against none without an action;
  * with a logo and without one;
  * a firm name, label and link with HTML shown as text; a `javascript:` link refused;
  * the HTML body's link line;
  * each email's subject, words and button;
  * no "ExpatReady";
  * pictures at 390 and 600 px in `product/screens/MAIL-LOOK/design/after/`.
* The email suites: pf5v, pf5cog, pf19r, pf19r_every_sender, pf19p, pf13, pf117, pf4bs, pf4c and pl10. Tests that matched the old subjects now read "Your Expat Ready …".

## Questions for the tech lead
1. The **sender name** of platform account emails stays "ExpatReady" (`PLATFORM_ACCOUNT_NAME`, the From display name), because the brief says the sender does not change. Should it read "Expat Ready" too? It is one constant.

## Results
(to come)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
