# MAIL-LOOK review: PR #7896, fresh whole-head reviewer (REVIEW.md §6)

Reviewed head: 0d109feabb93f0fe1e848ed7ae823da9e58a45c9. This merges main 46e4a78d17. I read only the PR's own changes: `git diff $(git merge-base HEAD origin/main) HEAD` (31 files, all inside MAIL-LOOK's list). I had no earlier round on this PR. I also read the PR body (GitHub and `qa/reviews/claude-mail-look-1797658329.pr-body.md`) and rounds 1 to 3 (`review.md`, `review-2.md`, `review-3.md`). Earlier findings are referred to by their number and not raised again.

**Summary: 0 Important, 3 Nit, 0 Pre-existing.**

## The one-word split asked for (commit 6a3b8475ba, P-1123)
* **No email text says "Expat Ready".** I ran `grep -rn "Expat Ready"` over `api/src`, `ports` and `web/src`. The only hits are:
  * DOORLESS (`identity/service.ts:46`), a sign-in refusal shown on screen (used at :164).
  * The fake mailbox and calendar consent pages (`fake-mailbox-page.ts:99`, `fake-calendar-page.ts:80,117`).
  * The calendar PRODID (`booking/ics.ts:52`).
  * The WhatsApp screen texts (`whatsapp/accounts.ts:92`, `contact.ts:53`, an actor label on the timeline).
  * Comments, plus one stale doc comment (Nit 1).
  None of these is an email subject or body. The calendar event text already reads "Open in ExpatReady" (`google.adapter.ts:152`).
* **Every email this PR touches says "ExpatReady".** The emails: sign-up verification (local and Cognito), the sign-up set-password email, the already-have-an-account subject (`signup.ts:245`, the same as main), Owner and team invitations, the firm set-password email, our staff's invite and the calendar-reconnect email (`health.job.ts:29`). The name constants: `PLATFORM_ACCOUNT_NAME` (the From name) and `PLATFORM_BRAND_NAME` (the header and the "Sent by" line), both `messages.ts:286,289`.
* **Screens are unchanged.** The PR's diff touches no file in `web/src`. `PASSWORD_KEPT` (a sign-up screen line) has the same words as on main. The split holds.
* **The tests guard it.** L5's fail step (`check_mail_look.ts:114-115`) and its pass step (:116) would fail on main's "on Expat Ready" in `first-owner.ts`, `service.ts` and `health.job.ts`. So each step proves what its words say, apart from Nit 3.

## Standards and the rest of the head
* **Contrast.** The button is the brand colour behind white words. Every brand colour is held to at least 4.5:1 on white (`branding.ts:44`). The neutral colour is `#1f4e79`, about 8.6:1. The muted fallback text is `#52606d` on white, about 6.4:1.
* **Alt text and the plain-text part.** The logo's alt text is the firm's name. `lang="en"` is set. The plain-text part is the caller's text unchanged (`render`), link included.
* **Link text.** The button labels describe where they go ("Confirm your email", "Open your invitation", "Set your password"). The fallback shows the full address.
* **Escaping.**
  * The label, the `href` and the fallback are React text and attributes. L3 covers HTML in a firm name, a label and a link.
  * `isButtonLink` (`link-text.ts:6`) allows only absolute http(s) links, and L7 covers `javascript:` and a bare word.
  * The test's `unescape` decodes `&amp;` last (`check_mail_look.ts:38`), so there is no double unescape.
* **No new technology.** `Button` and `Link` come from `react-email`, which was already a dependency. The three new sizes are tokens in the one token file, and `email-layout.ts` holds no raw number (PL-10, the one-token-file rule).
* **No personal names; Sample labels.** The test data uses Sample firms, roles and example.com addresses. The picture's logo is marked SAMPLE.
* **The action reaches the outbox** on both the firm path and the platform account path (`mail.ts:70,81`, `messages.ts:190`). This is unchanged since round 1's trace.
* **Pictures.** I looked at `design/after/set-password-390`, `signup-verification-600` and `team-invitation-logo-600`. Each shows one button, a muted fallback that wraps, "ExpatReady" in the words and header, and no sideways scroll. The firm-name mismatch in set-password is round 1's N3, left as it is.

## Findings
**Nit 1: a doc comment still quotes the two-word name.**
* Where: `api/src/platform/messages/layout/link-text.ts:14`, `("Set your password to sign in to <firm> on Expat Ready.")`.
* Bug class: a stale comment.
* Fix: change it to "on ExpatReady.". This is a symptom of 6a3b8475ba's sweep, which missed comments.

**Nit 2: the PR body still argues for "Expat Ready".**
* Where: the PR body on GitHub and `qa/reviews/claude-mail-look-1797658329.pr-body.md`:
  * Plan item 4 says "Expat Ready" in the subjects and words.
  * Under Checks it says `no "ExpatReady"`.
  * It says the tests now read "Your Expat Ready …".
  * Question 1 asks about the From name, which P-1123 has since settled.
* Bug class: a description that contradicts the code.
* Fix: rewrite item 4, the Checks line and the Results to describe one word, "ExpatReady", and close Question 1.

**Nit 3: one test step calls a screen line an email.**
* Where: `tests/check_mail_look.ts:116`. The label reads "…so do the sign-up's kept-password line and the calendar-reconnect email (… one word in every email)". `PASSWORD_KEPT` is a screen line (`signup.ts:402`, `next`), not an email.
* Bug class: a test label that claims more than it checks.
* Fix: say "the sign-up screen's kept-password line (unchanged)", or drop it from this email step.

## Questions for the tech lead (not findings)
* **P-1123 is not in `product/DECISIONS.md`**, on this branch or on origin/main. The founder's one-word choice for emails needs its row, written by the tech lead in a records PR.
* These are left out and already named in the PR body: the "new code" email of #7817 needs the button, and N2 (the button comes after the closing line) is not done.

## Journey test (reviewer role): 8.5 / 10, a desk score
I did not start a server or a browser walk. The brief allows none, and this item is email output with no screen. I scored the rendered emails (the six pictures and the HTML that `check_mail_look` builds). Not tested: a real email client (Outlook or Gmail rendering), a screen reader on the HTML, or an intended user's own walk (D17/D20 stay with the founder).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The button's address equals the link in the words (L1, L5) |
| Next step obvious | 1 | One button right under the words, labelled with the action |
| Plain words | 1 | Short sentences; the expiry is stated |
| Feedback and state | 1 | The expiry, and what to do when it has passed, are in the words |
| Correct data | 1 | The link, code, sender and keys are unchanged; the code stays in the HTML (L7) |
| Error recovery | 1 | The fallback link, plus "ask your firm's Owner or Admin for a new one" or "sign up again" |
| Accessibility and screen sizes | ½ | Contrast passes, alt text, `lang`, a plain-text part, no sideways scroll at 390 and 600 px. No axe or screen-reader pass on the email HTML |
| Speed | ½ | Not measured (rendered once, at send time) |
| Visual quality | 1 | Matches the pictures; consistent brand colour |
| Trust and sources | ½ | "Sent by", the firm's footer and Sample labels are present, but the set-password picture names two firms (round 1's N3) |

Pass: 8 or more and no 0.

**Verdict: Approve.** There is no open Important finding. The three Nits are optional.

Fresh reviewer: Approve 0d109feabb93f0fe1e848ed7ae823da9e58a45c9
