# MAIL-LOOK review: PR #7896, round 1, fresh reviewer

Reviewed: `git diff origin/main...HEAD` at 52f857e02bca91dc0b5f90d849ffedee165974c9. Round 1 started at 9643c0c1fc. The coordinator then said the head had moved, and the only change was the `unescape()` line in `check_mail_look.ts`. I confirmed that with `git diff 9643c0c1fc..52f857e02b`.

**Summary: 0 P1, 1 Important, 3 Nit, 0 Pre-existing.**

## What I checked

* **`bodyWithoutLink`** (`studio/api/src/platform/messages/layout/email-layout.ts:24`). I traced it against all five callers' real text:
  * Sign-up verification: only the line "Or open this link to confirm: <link>" goes, because its lead-in is 28 characters with nothing after the link. "Your verification code is NNNNNN." stays as text, and the picture shows it.
  * Owner and team invitations: "Open your invitation: <link>" goes. The greeting, the invitation sentence and the 72-hour line stay.
  * Set-password: the lead-in is always more than 40 characters (32 + firm name + 15), so the sentence stays and ends in "Expat Ready.".
  * Staff invite: the link sits alone on its own line, so only that paragraph goes.
  * Nothing a reader needs is lost. The plain-text part comes from `render(..., words)` with the text unchanged, so it still has every line and the link.
* **`action.url` equals the link in the text** in every caller. Each one uses the same variable: `link` (cognito-signup.ts:46, signup-identity.ts:48), `invite` (service.ts:476, first-owner.ts:99), `url` (setPasswordMail) and `link` (invites.ts:133). The MailAction rule does not change the value: zod 4.6.7 `z.url` without `normalize` only trims it and strips tabs and newlines.
* **URL rule against real lengths.** Sign-up and invitation links are origin + path + a 43-character token, about 120 characters. The set-password link is `/sign-in/callback#code=<sealed {firm key, email ≤254, expiry, nonce}>`, well under 1,000. All are under the 2,000 limit. Every link builder makes http(s) links: `publicOrigin`, `appUrl` defaulting to `http://localhost:…`, and STUDIO_PUBLIC_URL. One thing changes: a malformed STUDIO_PUBLIC_URL with no scheme (sign-up's `ports.appUrl`, staff invites' `config.appUrl`) used to send an email with a dead link. Now MailAction refuses it and the send throws. I count that as louder, not worse, so it is not a finding.
* **The action reaches the outbox.** `ports/mail.ts` adds `action` to `MailFields`, so both FirmMail and PlatformAccountMail accept it (they are strict objects). `send/mail.ts:70,81` copies it into `content`. `Words` (`ports/messages.ts`) accepts it. On the firm side, `words = m.content` (messages.ts:131) keeps it through the case-number spread into `emailLayout(brand, words)` (:144). On the platform side, `emailLayout(..., m.content, false)` (:190) gets it. The outbox stores the rendered HTML and text, and dispatch sends those stored values without rendering again. `emailLayout` has no other callers.
* **Escaping.** The label is a React text child and the URL is a React `href` attribute plus a text child. Check L3 covers a firm name, a label and a link that contain HTML, and a `javascript:` link that MailAction refuses.
* **Without an action, nothing changes.** The `lines(words.text, p)` branch is untouched, and a caller's own `html` still wins over an action.
* **Test edits.** The 21 edited suites and journeys change only "ExpatReady" to "Expat Ready" in subject strings. I checked this mechanically: undoing the rename on the removed lines matches the added lines. The one other edit, in check_ir3, is the source pattern `PLATFORM_ACCOUNT_NAME` → `PLATFORM_BRAND_NAME`. No assertion was weakened.
* **New line 34 of check_mail_look** (the CodeQL fix). Decoding `&amp;` last is the correct order for a single decode: `&amp;lt;` now stays `&lt;`. With it, the URL's `&code=` and the firm name's `&` still decode correctly.
* **Not changed:** deploy/cdk, Cognito, sender, reply address, template keys, idempotency keys, token, expiry. Subjects read fully without images.
* **Runs:** `check_mail_look.ts` passed 22 of 22, run with the line 34 change. My run rewrote the two sign-up pictures because each run uses a new random code, so I restored them with `git checkout`. I did not run the email suites (they are run separately, per the brief).
* **Pictures** (design/after, 390 and 600 px): one button in the brand colour with white words, a small muted fallback link that wraps inside the width, the logo variant and the no-logo variant, and the HTML firm name shown as text.
* **Journey test (`.claude/skills/journey-test/SKILL.md`): not run, so there is no score.** The brief allows no server, isolated copy or port. This item is only email output, with no screen. The pictures and check L1 to L6 stand in for it.

## Findings

**I1 (Important): the sign-up flow's other email now shows two product names.**
`studio/api/src/platform/firms/signup.ts:245`. Bug class: an inconsistency the PR introduced in visible text.
* This PR changes the header and the "Sent by" line of every platform account email to "Expat Ready" (`PLATFORM_BRAND_NAME`; plan item 4: "for every platform account email: one product name").
* The sign-up door sends "You already have an ExpatReady account" instead of the verification email when the address is already known. Same form, same person.
* So that email's subject now says "ExpatReady" while its header and footer say "Expat Ready". That breaks the founder's "one product name", and the two possible results of one sign-up use different names.
* Fix: set the subject to "You already have an Expat Ready account". Update the matching `ALREADY` constants in `tests/check_pf5s1_signup_browser.ts`, `check_pf5cog_signup.ts`, `check_pf19r_senders.ts`, `journeys/j_19.ts` and `journeys/j_100.ts`.
* The text, link, template key and button are not part of this fix; no button is asked for.

**N1 (Nit): the 40-character lead-in rule can quietly drop words in a future caller.**
`email-layout.ts:24-31`. Bug class: a fragile heuristic.
* Any lead-in of 40 characters or less before a link at the end of a line is removed from the HTML body.
* All five callers today are safe. But a future caller writing "Your code is 123456: <link>" would lose the code in the HTML.
* Fix: add one line to the doc comment, "keep anything a reader needs out of the link's line", or limit removal to lead-ins that are only an instruction.

**N2 (Nit): the button comes after the closing line.**
`email-layout.ts:47-49`. Bug class: reading order.
* The button always follows the whole body. So it comes after "If you did not expect this, ignore this email." (invitations, set-password) and after "…nothing is set up without the code." (verification).
* Fix: optional. Put the button right after the paragraph that held the link's line.

**N3 (Nit): the set-password picture names two different firms.**
`studio/tests/check_mail_look.ts`, the `sp` / `shots` "set-password" entry. Bug class: inconsistent evidence data.
* The header reads "Sample Northwind Immigration", but the body says "sign in to Sample Firm".
* Fix: pass `firm.name` to `setPasswordMail`.

## Question carried forward (not a finding)
`PLATFORM_ACCOUNT_NAME` stays "ExpatReady" as the From display name of platform account emails, as the brief says. The PR raises this with the tech lead. I agree it is their call.

Verdict: Changes
