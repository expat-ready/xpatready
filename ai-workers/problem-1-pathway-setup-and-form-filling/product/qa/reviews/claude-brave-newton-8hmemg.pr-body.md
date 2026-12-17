Title: screens: SIGNUP-SOON, a calm "Sign-ups open soon" note in place of the sign-up error (R1.1)

Touches: `prototype/studio/web/src/modules/platform/signup/signup-page.tsx`, its words in a new import-free `signup/soon.ts` (two constants), new `prototype/studio/tests/check_signup_soon.ts`. No API change, no migration. Live AI off, US$0.

## Explainer
On staging, pressing "Start free trial" answered with an error: "Sign-up is not set up on this server yet." That is the server's 503 `SIGNUP_NOT_SET_UP` (`api/src/platform/firms/signup.ts:167`), because staging has no Cognito sign-up yet (`runtime-ports.ts`; PF-5cog builds it later). The founder asked (17 Dec, desk 3, 07:5x IST; Lead 7's answer to question C: yes) for a calm message instead, before an important viewer opens the staging link today.

Now, when the server gives that 503, the page shows a calm note, "Sign-ups open soon. To see ExpatReady now, ask us for a demo account.", in place of the red "Not sent" summary. Focus moves to the note, so a screen reader reads it. Everything the person typed (email, password, firm name, the terms tick) stays. Any other refusal, and sign-up where it is open, are unchanged.

**Plan, and why on the first 503:** the brief asked to check readiness before the person types "if such a read exists". It does not: `GET /api/public/plans` carries no readiness field, and `ready()` is called only by the POST doors. So, as the brief allows, the note shows on the first 503 and the typed values are kept. A pre-check would need an API change (a `signupOpen` field on GET plans); see Question 2.

**Deviation, not silent: "ExpatReady", one word.** The brief quoted "To see Expat Ready now". The app's on-screen name is "ExpatReady" (PRODUCT.md §4, P-926), and IR-9 and PL-15 (`check_ir9_plain_words.ts`) fail on "Expat Ready" anywhere in `web/src`. Review round 1 raised it as Important; the note says "ExpatReady". If the founder wants the two-word spelling, that is a ruling for the tech lead, and IR-9 changes with it.

**Deviation, not silent: no contact link.** The brief said to reuse a mailto or contact link that already exists on the public pages and to invent no address. None exists: the public footer has Pricing, the three legal pages, Status and Accessibility, and the Accessibility page says "A public contact address for accessibility is not published yet." (`accessibility/statement-page.tsx:47`). So the note has the words only, with no link (Question 1).

## Questions for the tech lead
1. **Contact link:** no public contact address exists, so the note says "ask us for a demo account" with no link. Recommendation: the founder names one address (or a page), and a one-line follow-up adds it to the note. Until then the viewer can only reply to whoever sent the link.
2. **Pre-check:** a read-only `signupOpen: boolean` on `GET /api/public/plans` would let the page show the note before anyone types. Recommendation: not now (an API change on the day of the viewing); the note on the first 503 keeps every typed value, and PF-5cog removes the 503 anyway.

## Duplicate check
Duplicate check: searched BACKLOG*.md and history/BACKLOG-done-*.md (no SIGNUP-SOON), open PRs and branches (none named SIGNUP-SOON; old draft #6103 on the same page is closed), main's code at 43eeac77e8 (`SIGNUP_NOT_SET_UP` is handled only in `check_pf5_signup_billing.ts`, the API test); none. PF-5cog builds the real sign-up later; this is the stopgap until it lands.

## Done when; stop after 3 tries
Done when: `tests/check_signup_soon.ts` (a stubbed 503 `SIGNUP_NOT_SET_UP` in the browser over an isolated copy whose own door is open) shows the note, no error text and no lost input, focus on the note, axe clean (no serious or critical) at 390 px and 1440 px, no sideways scroll at 390 px; its fail half: with no stub the note never shows and "Check your email" follows as before; and the existing sign-up check `tests/check_pf5s1_signup_browser.ts` still passes. Stop after 3 tries a step (1 used).

Proof on an isolated copy of this branch (`isolated.sh screens_soon 4594 start --ttl 30 PLATFORM_IDENTITY=local`, web built from the branch):
* `tsx tests/check_signup_soon.ts`: 17/17 passed, exit 0 (after round 1's fixes, own copy :4657).
* `tsx tests/check_pf5s1_signup_browser.ts`: 54/54 passed, exit 0 (own copy :4658).

Suites (`run-suites.sh --changed` chose 438 suites because they all mention a file named `api.ts`, which in practice is all of them. So, as the skill says, I ran the suites that really use the touched files, each on its own copy, and the PR's GitHub check runs the rest): `check_adopt04_chunks` exit 0; `check_ir9_plain_words` 21/21 exit 0 (it failed 19/21 on "Expat Ready" before the fix); `check_pf5s_invited_browser` 40/40; `check_pl9_help` 164/164; `check_pl11_a11y` 250/250; `check_ir12_front_door_browser` 55/55; all exit 0.

Review round 1 (screen-reviewer on 316e42fa31, `Reviewer: Changes`): Important 1, the brand spelling, was fixed in the next commit. Nit 1, the note was never cleared, was also fixed: a later send clears it, and SS1 has a new line that checks this. Journey score 8.5/10.

CI `types` on dbba4e9c29 failed with one new error: the test imported `signup/api.ts` into the API's type-check, and line 44 of that file is a relative import with no file extension (TS2835). The fix moves the two words into `signup/soon.ts`, which has no imports, so `api.ts` is back to main's text. Before the fix, `npm run typecheck` reproduced the failure; after it, it passes ("no new type errors"). check_signup_soon 17/17, check_pf5s1 54/54 and check_ir9 21/21 pass again on the rebuilt app.

## Mutation
Removing the `SIGNUP_NOT_SET_UP` branch in `send` brings back the red "Not sent" summary with the door's words and no note: SS1 stops at the note's wait and the check exits 1. Showing the note always: SS2's "no note shows on an open server" fails.

## Part of (no Completes: line, R1.1 is not finished by this PR)
Part of R1.1 (staging is shown to people): the sign-up page on a server without Cognito sign-up no longer shows an error. It does not open sign-up; PF-5cog does.

Size: about 110 lines (app about 20, test about 85).

Docs read: none (no new library API)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJnrTwdGSJMEU4QkPcg
