# Journey test, reviewer: CL-AD2 sign-up "Confirm your email" (QA-1428 Send a new code, QA-1429 Copy firm key)

Reviewer role (screen-review + journey-test skills), 18 Dec 2026, round 1. Code at b90c0816a7 (head c7dd02b626 changes the PR body only).
Isolated copy `rev_ad2` :4611, `PLATFORM_IDENTITY=local`, demo platform inbox, live AI off, US$0, no real email. Never :4400.
Probes (not committed): `/tmp/claude-0/s/164742610185/scratchpad/probe/{probe_api.mjs,probe_b.mjs,walk.mjs}`; shots in `…/scratchpad/shots/`.

## Journeys (persona: the founder signing up a demo firm, an Owner-to-be; no concept.md: the brief and QA-1428/1429 are the concept)
1. **Main:** `/sign-up` form → Check your email → open the link → no email arrived → wait → "Not received? Send a new code" → type the newest code → Email confirmed → Copy the firm key → Sign in.
2. **Too soon:** press Send a new code within the first minute (keyboard only).
3. **Old code / old link:** after a new code, type the first email's code; open the first email's link.
4. **Too many:** a 4th email to one address in an hour.
5. **Closed:** Send a new code on a sign-up ended by 5 wrong codes, on an unknown token, with an email in the body.
6. **Wrong-code count:** 4 wrong codes, new code, 1 wrong code, then the right one.
7. **Two tabs:** Send a new code pressed in two tabs at the same moment (break).
8. **Screen sizes:** 1440, 1024, 720 px (1440 at 200 % zoom), 390 px.

## What held (walked with a real browser on the copy and checked against the database)
* J1: sign-up through the form, the link, a new code after the minute ("You can ask for another code in 1 minute."), the hint "Codes from earlier emails no longer work", focus moves to the emptied code field; the newest code confirms; focus moves to "Email confirmed"; Tab reaches **Copy** ("Copy firm key" by name), then Sign in. The new email says "Only this newest code works".
* J3: old code → "That code is not the one we sent."; old link → "This link has expired or was already used." (builder's check, 2 runs).
* J4: 429 "We have sent 3 emails to this address in the last hour…", no 4th email.
* J5: closed by 5 wrong codes → 404; unknown → the same 404 words as verify; `{token, email}` → 422 (strict body). No answer names an email or says whether an account exists.
* J6: count carried: after the new code one wrong code → 422, then the right code → 404 (5 reached). Expiry: `expires_at` identical on the old and new rows (database read).
* J8: no sideways scroll at 1024, 720 or 390 px; axe 0 violations at every state (builder's check, plus my "sent" state).
* Database: one live row per address, the old one `REPLACED`; one firm after confirming.

## Findings
* **Major (J7), `api/src/platform/firms/signup.ts:184-202` with `signup-identity.ts:124-133`:** two Send a new code at once → both pass the minute check and both email a code (`reissue` runs before the row is claimed). On the local identity the loser overwrites the winner's code: probe result `RACE statuses 404 200`, 2 emails; the losing email's link → 404, the winning email's link → 422 CODE_WRONG. **Neither email works.** The tab that got 404 shows "This link cannot be used". On Cognito the losing email is the dead one. Recoverable only by waiting a minute and asking again.
* **Major (J2), `web/src/modules/platform/signup/verify-page.tsx:552`:** pressed too soon by keyboard, the button becomes `disabled` while focused; focus drops to `<body>` (probe: "too soon: focus is on BODY"), and the next Tab starts again at the top of the page. EXPERIENCE §2 item 12 [M] (keyboard path), WCAG 2.4.3.
* **Minor (J2), `verify-page.tsx:554`:** when the countdown ends the button is enabled again, but the status line still says "A new code was sent less than a minute ago. Wait a minute, then ask again."
* Browser console shows the 429 as "Failed to load resource" (the browser's own network line; a JOURNEY_STRICT run would count it). Not scored.

## Score (each 0, ½, 1)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1 end to end by the form, the newest code and Copy; check 28/28 twice |
| Next step obvious | 1 | "Not received? Send a new code" under the code; hint names the newest email |
| Plain words | 1 | Wait in words ("1 minute", "46 seconds"); no codes or jargon |
| Feedback and state | ½ | Sent/refused in a status line; but stale "Wait a minute" after the wait ends |
| Correct data | ½ | One live row, REPLACED, expiry kept, count carried; the two-tab race leaves two dead emails |
| Error recovery | ½ | Old/closed links lead to Sign up again; the race needs a wait and a second ask |
| Accessibility and screen sizes | ½ | axe 0, 44 px targets at 390, 1024/200 % fine; focus lost on the too-soon refusal |
| Speed | 1 | Answers under 1 s on the copy (local mail) |
| Visual quality | 1 | Team link button, divider, muted helper text (shot `rev-too-soon-1440.png`) |
| Trust and sources | 1 | Says what counts ("Only the newest code works"); no account hint; Sample banner shown |
| **Total** | **8 / 10** | Pass line met (8, no 0), with the two Majors above to fix |

Most valuable fixes: claim the resend before emailing (race), keep focus on refusal (aria-disabled or focus the status), clear the stale words.

## Not tested
A real screen reader (status-line announcements read from the DOM only); Cognito (staging's identity) end to end, no pool here; an intended user's unaided walk (D17, D20 stay with the founder); JOURNEY_STRICT LCP/CLS budgets.

---

## Round 2 (head 9bed181aa8, diff only; copy rev2_ad2 :4613, local identity)
Walked again: a too-soon press by keyboard; two Send a new code presses at once (0, 4, 10, 20 and 35 ms apart); the countdown ending; the first email's link after a new code; Copy pressed twice. Check 35/35.
* The race is gone. Each time exactly 1 new email was sent and its code confirmed. The second press got "Wait a minute" (429), or the "newest email" words once the first was done.
* Focus stays on the button after a refusal. The stale words go when the countdown ends. An old link now points to the newest email, with no "Sign up again" that would end the live sign-up.
* **Minor (J2), `verify-page.tsx:126`:** during the wait the button looks the same as when it works (opacity 1, link blue, pointer cursor; `aria-disabled` has no style on the link variant). A mouse press does nothing new; the countdown line under it is the only sign. Review N2.

| Criterion | Round 1 | Round 2 | Evidence |
|---|---|---|---|
| Feedback and state | ½ | ½ | Stale words fixed; the wait state does not look unavailable (N2) |
| Correct data | ½ | 1 | One email per press, and the winner's code confirms |
| Error recovery | ½ | 1 | A replaced link points to the newest email; a second press waits |
| Accessibility and screen sizes | ½ | 1 | Focus kept on refusal (check line); axe 0 on every state |
| Other six | 6 | 6 | Unchanged |
| **Total** | **8** | **9.5 / 10** | Pass line met, no 0 |

Not tested: a real screen reader; Cognito end to end; an intended user's unaided walk.
