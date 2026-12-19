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
| Set-password after sign-up (found in review round 1) | `firms/signup.ts` `mailSetPassword` (`platform.signup.set_password`) | platform account email | neutral, no logo |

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
4. **One name: "ExpatReady", one word, in every email** (the founder, 19 Dec, P-1123; this replaces the earlier "Expat Ready"):
   * The From name (`PLATFORM_ACCOUNT_NAME`), and a platform account email's layout header and "Sent by" line (`PLATFORM_BRAND_NAME`).
   * The subjects and words of the sign-up verification, the "already have an account" email, our staff's invite, the invitations and set-password emails, and the calendar's broken-connection email.
   * Not changed: screen text (DOORLESS, the WhatsApp screen lines), the fake mailbox and calendar pages, and the calendar PRODID.
   * Not renamed: screens, sign-in keys, the passkey name, the authenticator label.
5. **The logo:** firm emails already draw the firm's logo when set (`emailBrandOf`). Platform account emails have no firm, so no logo.

## Checks
* New `tests/check_mail_look.ts` (no server):
  * a button whose address equals the fallback link, against none without an action;
  * with a logo and without one;
  * a firm name, label and link with HTML shown as text; a `javascript:` link or a bare word draws no button (L7);
  * the HTML body's link line;
  * each email's subject, words and button;
  * no "Expat Ready" in any email (L5, which also checks the calendar's broken-connection email);
  * pictures at 390 and 600 px in `product/screens/MAIL-LOOK/design/after/`.
* The email suites: pf5v, pf5cog, pf19r, pf19r_every_sender, pf19p, pf13, pf117, pf4bs, pf4c and pl10. Tests that matched the subjects read "Your ExpatReady …".

## Questions for the tech lead
1. ~~The **sender name** of platform account emails: "ExpatReady" or "Expat Ready"?~~ **Answered:** the founder chose "ExpatReady", one word, for every email (P-1123). P-1123 has no row in `product/DECISIONS.md` yet; it needs a records PR.

## Results (head 0d109feabb, main 46e4a78d17 joined)
* gates, static sweeps, plain words: green; typecheck: no new errors.
* mail_look 24/24, pf19r_every_sender 23, pf19r_senders 27, pf19p 68, pf5v 28, pf5cog 25, pf5s1 54/54, pl10 81, ij2 32, fo3s4 70, pf117 (invites 38, staff 61/61, handover 34), qa1077 (22, 6).
* Round 4 (fresh Opus reviewer, whole head 0d109feabb): **Approve**, 0 Important, 3 nits (a stale comment in `link-text.ts`, this body's wording, now rewritten, and a step label in `check_mail_look.ts`). Record: `screens/MAIL-LOOK/review-4.md`.
* Still left out, as before: the "new code" email of #7817 needs the button; round 1's N2 (the button after the closing line).

## Results (head 1c48921f4f)
**What changed after the plan** (review and suites):
* Round 1 (fresh Opus reviewer, Changes, I1): the sign-up "already have an account" email still said "ExpatReady" in its subject, next to "Expat Ready" in its header. It now reads "You already have an Expat Ready account" (5 tests follow). The same sweep found the sign-up path's own set-password email (`firms/signup.ts`): it now has the button and says Expat Ready. So six emails pass their link as the action.
* CodeQL (high, in the test only): `check_mail_look`'s unescape now replaces `&amp;` last.
* The suites found three things:
  * **A link that is not absolute never stops an email.** `MailAction.url` is any one-line link (max 2000). The layout draws the button only for an absolute http(s) address (`isButtonLink`); otherwise the words stay as before. Round 1 had refused the whole email.
  * **No raw number in `email-layout.ts`** (pl10). The text rules moved to `layout/link-text.ts` with a named `LINK_LABEL_MAX = 40`. A lead-in holding a digit is never dropped, so a code stays in the HTML words (review N1).
  * **The stand-in layout** in `ports/messages.ts` says "Expat Ready" too.

**Checks** (all on fresh isolated copies through run-suites unless said):
* `check_mail_look` 24/24 (no server).
* Typecheck: no new type errors.
* Email suites, all PASS:
  * pf5v 28, pf5cog 25, pf19p 68, pf19r_every_sender 23, pf19r_senders 27, pf13 30, pf13b 33, pl10 81, pf117_invites 38, pf4c 24, pf4bs 107, ij2 32;
  * pf5s1 browser 54/54, pf5s_invited browser 40/40, qa1077 22;
  * r121 ×2, sa4 ×2, ir3 (on 942e6dcd, untouched since).
* Journeys j_19 24/24 and j_100 27/27 (isolated copies).
* Pictures at 390 and 600 px: `product/screens/MAIL-LOOK/design/after/`.

**Reviews:**
* Round 1: Changes (I1), `screens/MAIL-LOOK/review.md`.
* Round 2: Approve d7e5d763, Nits 1–2, both done, `review-2.md`.
* Round 3 (diff only, after I pushed the round-2 nits): Approve 1c48921f, `review-3.md`. Under REVIEW.md §6 a third round needs the tech lead's `Lead allows round 3:` line or a fresh whole-head reviewer, so **no approve is staged**; the question is below. Its Nit 3 (the 40 counts UTF-16 units; it only ever keeps more words) and Nit 4 (a comment in `ports/messages.ts` names the old file) are optional and wait, so no fourth round starts.
* N2 (the button comes after the closing line) and N3 (sample firm names differ between pictures) are left as they are.

**Question for the tech lead (round 3):** please write `Lead allows round 3:` for the round-3 approve of 1c48921f (the head after it changes only records), or choose a fresh whole-head reviewer. I recommend the fresh whole-head reviewer, which I can run as soon as you say.

**Also for the tech lead:** `firms/signup.ts` `PASSWORD_KEPT` (a sign-up screen line, not an email) still says "ExpatReady". Out of this job; a one-line follow-up if wanted.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiQ9yXK7YoSTr9itwJu
