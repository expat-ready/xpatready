# PF-4bs part 3a review: firm staff sign-in card (R1.5, staff sign-in on Cognito)

Head reviewed: `ccf700562c3cab1f3ba973ef769690e060f4fe0b` (branch `claude/dazzling-davinci-m5j9me`), round 1, full review. Risky PR (sign-in, REVIEW.md §5).
Spec: concept r3 §2 and §6 PR 3 (origin/claude/laughing-mccarthy-xlmzht), Lead 23's rulings 1-2 on #3214. Server doors: `api/src/platform/identity/session/sign-in.ts` (part 2a, main).

**2 Important, 3 Nit, 1 Pre-existing**

Verdict (screen-review words): Ship after fixes.

## What I ran
* The PR's suite on the isolated copy :4571 (db `xr_studio_runtime_pf4bs3`, `PLATFORM_IDENTITY=local`) at this head: **19/19, exit 0** (reproduced).
* My own walk (scratch Playwright, not committed): a tab holding a token whose `/api/platform/me` answers 503; a wrong password from that tab; a double click on Next; reload on the code step; Tab order at 375 px; headings on each step. Screenshots in my scratchpad (`me-refused-1440.png`, `code-375.png`).
* `graph.mjs --check` exit 0. Diff stat: 4 files, all this row's (rule 12, stage paths by name: met).

## Findings

1. **Important, misplaced error state** (`web/src/modules/platform/frame.tsx:35`, `:56`). The card's `failed` reason (frame.tsx:116 `<SignInCard failed={refused} />`, runtime/clients.tsx:84) still goes to the stand-in's own `error` state, so it now shows inside "Local stand-in (Sample data only) … Servers with real sign-in refuse it", below the real form's Next button. Seen live: with `/me` answering 503 while the tab holds a token, "Not signed in / <reason>" shows inside the stand-in section, under its Firm key and Work email (screenshot `me-refused-1440.png`). On staging, the reason a person is not signed in sits in the section they are told doesn't apply to them. The change caused this: before it, the stand-in was the card's only form. **Fix:** show `failed` at card level, above both forms (or pass it to `PasswordSignIn` as its first `error`), keep the stand-in's `error` for its own submit only, and add a pass and a fail for it to the suite (a 503 on `/me` shows the reason outside `[data-stand-in-sign-in]`).
2. **Important, test proves nothing** (`tests/check_pf4bs_signin_page_browser.ts:103-104`). The Done when line "the doors get no bearer token" is checked only on a tab that has never held a token, and only for `sign-in`. `staffApi` would send no `authorization` header there either, so the check passes with the design rule removed. The rule matters only when the tab holds a token (the frame.tsx:116 case above). There, a 401 sent through `staffApi` with a token would end the session (session.ts:100), which is exactly the harm the file's own comment (password-sign-in.tsx:6-7) promises away. My walk shows the code does the right thing today (a wrong password from a token-holding tab: no header, session kept), but nothing guards it. **Fix:** in the suite, seed `xr-staff-session` with a live token, route `/api/platform/me` to a 503, then send a wrong password and a wrong code. Assert neither door request carries `authorization` and the stored session is unchanged. The mutation "door() calls `staffApi`" must then fail.
3. **Nit, primary-weight demo button** (`frame.tsx:56`). The stand-in's "Sign in" has the same filled primary style as the real "Next", so the card shows two equal primary actions (screenshot). The name can stay for the 49 clicks, but `variant="secondary"` would leave one clear next step. This answers the brief's question: keeping the stand-in visible and named "Sign in" is acceptable for 3a. It sits below a divider, has a Sample-labelled h2, and the builder names it as a known gap.
4. **Nit, naming on a role that prohibits it** (`password-sign-in.tsx:99`). `aria-label` on `<code>` (ARIA 1.2 role `code`: naming prohibited). axe does not flag it, but screen readers may ignore it, so the spelled-out key is not guaranteed. **Fix:** an `sr-only` span with the spaced characters and `aria-hidden` on the grouped text.
5. **Nit, unchecked link scheme** (`password-sign-in.tsx:105`). `href={stage.otpauth}` takes whatever the server sends. A one-line `startsWith("otpauth://")` guard keeps a bad answer from becoming a script link.
6. **Pre-existing, demo form on every server** (`frame.tsx:52-58`). The stand-in form shows on servers that refuse it. It did before this PR, and the builder lists it as a known gap (needs a public "which sign-in" signal, part 4).

## Checked and held (no finding)
* **Secrets:** the password is emptied after the first door answers, whatever the answer (`:57`; the mutation is proved). The sealed attempt lives in React state only. Storage and the address hold the session token only (suite :133-134). Doors use their own `fetch` with no bearer. A reload drops the attempt, and the email too, which is acceptable.
* **State across steps:** a wrong code stays on the code step and clears the field. The attempt ends and the page goes back to the password step with the door's words on `ATTEMPT_EXPIRED`, `SIGN_IN_REFUSED` and 429, which matches the door's codes (sign-in.ts:149-150, 210-227: the fifth wrong code answers `ATTEMPT_EXPIRED`). Double click on Next sends one request (busy disables the button). A malformed 200 is refused in words.
* **Accessibility:** heading order is h1 → h2 (sr-only "Email and password", then the visible step heading) → h2 stand-in; embedded cards use h3 → h4. Focus moves to the code field and back to the password on a restart. Errors use `role="alert"` (Notice). Labels are exact (Email, Password, 6-digit code); `autocomplete` is username, current-password and one-time-code. Tab order is Email, Password, Next, then the stand-in.
* **Concept §2 items 4 and 5:** "Install an authenticator app first" comes before the password, and a warning about an earlier app entry is shown. The key is text in groups of four with Copy key and an `otpauth://` link, and there is no QR (suite :112). §6 PR 3's set-password page and new-link button are split to 3b and named in the body (see Questions).
* The suite has a pass and a fail for each Done when line, except item 2 above. Mutations 1-4 in the body are plausible for the lines they name.

## Questions (left-out work, P-582)
* The restart on `ATTEMPT_EXPIRED` and on 429 has no page test: only `SIGN_IN_REFUSED` (tampered) is driven. Five wrong codes in a row reach `ATTEMPT_EXPIRED` on the stand-in. Recommend adding that one case with 3a, or listing it for 3b.
* 3b (set-password on `/sign-in/callback`, "Send a new set-password link") waits for part 4's API: needs an X-row. The refresh-cookie row from Lead 23's ruling 3 and a PF-4bs BACKLOG row are the builder's questions for the tech lead. I agree with both recommendations.

## Journey score (reviewer, the one score for this check)
**8.5/10, pass** (no criterion at 0). Report: `screens/PF-4bs/journey-test-reviewer-2026-12-02.md`.

## Could not check
A real screen reader (VoiceOver or NVDA) on the key's spoken form; Cognito (part 2b is not on main); an intended user's unaided walk (D17/D20, simulated only); LCP and CLS under `JOURNEY_STRICT=1`.

Reviewer: Changes ccf700562c3cab1f3ba973ef769690e060f4fe0b
