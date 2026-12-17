# SIGNUP-SOON: break report

Head f1e776632743bda11c1f333149ff344c002aaa52 (branch claude/brave-newton-8hmemg, PR #7523). The web/dist served was built from this head (the bundle carries "To see ExpatReady now, …").
Copy: `tools/isolated.sh brk_soon 4671` with no `PLATFORM_IDENTITY=local`, so the real door answers 503. Started and stopped in the same command, three runs. Driven by headless Chromium (Playwright). Where a run needed a different server answer, `page.route` stubbed POST /api/public/signup and the rest of the copy stayed real.
Scope: the public sign-up page (`web/src/modules/platform/signup/signup-page.tsx`, words in `signup/api.ts`). The invited-link sign-up page and anything on the concept's "Not built" line are not checked here.

**Verdict: no Blocker, no Major. One Minor (m1), which can be left for later. Fit to merge as the stopgap.**

## Findings

**m1 (Minor): "Send it again" does not show the note.** On "Check your email", the second-send path (`again()`, signup-page.tsx:93-100) does not handle `SIGNUP_NOT_SET_UP`. If the door is shut between a sign-up and the second send, the person sees the server's own words in a red "Not sent" notice: "Sign-up is not set up on this server yet." To get there, the server has to restart without its sign-up settings after a sign-up already went through. I read this in the code and did not reproduce it: an open door cannot be shut without restarting the copy.
Repro (in principle): sign up on an open copy, restart the copy without the sign-up ports, wait 60 s, then press "Send it again".

## Attempts that held

| # | What I did | Expected | Actual |
|---|---|---|---|
| 1 | Real door (no `PLATFORM_IDENTITY=local`): filled the form and pressed Start free trial | Note shows, no error, values kept, focus on the note | Held. The door answered 503 `SIGNUP_NOT_SET_UP`. The note showed with no summary and no `role=alert`. Email, password (20 characters), firm name and the tick were all kept. Focus was on the note. Still on /sign-up. 1 POST |
| 2 | Focus check: sent 20 times in a row by keyboard (Enter in Firm name) at 1024 px | Focus on the note every time | Held: 20 out of 20 on the note. The door checks readiness before its rate limit, so 20 sends never turned into a 429 |
| 3 | Sent again while the note showed | Note cleared, then shown again, values kept | Held. 2 POSTs in total, no leftover error |
| 4 | Double submit: double-click, then Enter twice | One request | Held: 1 POST (the `inFlight` guard). Note showed and the button was no longer busy afterwards |
| 5 | Unticked the terms after the note, then sent | Form's own check shows alone, note cleared | Held: "Please check the form / Please accept the terms to continue.", focus on the summary, no note |
| 6 | Stubbed 503 with another code (`MAINTENANCE`) | Red "Not sent" with the server's words | Held: "Not sent / Down for maintenance.", no note |
| 7 | Stubbed 503 with an empty body, with an HTML body, and with code `signup_not_set_up` (lower case) | Red generic error | Held: "Something went wrong on our side. Please try again." in all three, no note |
| 8 | Stubbed 500, 429 and a network abort | Their usual errors | Held: "Something went wrong…", "Too many tries.", "Could not reach the server…". No note |
| 9 | Stubbed 400 `RELOAD` | Tick cleared, "The form was refreshed…" | Held: tick cleared, message shown, no note |
| 10 | Stubbed 422 `acceptedTerms`, and 422 `email` | Terms-changed message or the field error | Held: both as before, no note |
| 11 | Each of #6-#10 sent *after* a real note had shown (first POST 503 `SIGNUP_NOT_SET_UP`, second POST the stub) | Note gone, the right error alone | Held in all 11 cases: `soon=0` and the right summary each time. The page logged no errors |
| 12 | Reload after the note; Back after the note (/pricing, then Back) | Fresh form, no note left behind | Held: no note, fields empty. The password is never stored, as before |
| 13 | Keyboard only: Tab through the fields, Space on the tick, Enter | Note, focus on it, Tab goes on into the form | Held. Tab from the note goes to Work email, and Shift+Tab goes back up the page |
| 14 | Widths 320 px and 1024 px, and 512 px (1024 px at 200 % zoom) | Note readable and in view, no sideways scroll | Held. The note was in view at every width and the page had no sideways scroll. At 320 px the note is 238 × 88 and the text wraps cleanly (screenshot below) |
| 15 | Stubbed 502 with code `SIGNUP_NOT_SET_UP` | (probe) | Shows the note: the page checks the code and ignores the status. The code is unique to this refusal (api `signup.ts:167`), so this is harmless |

Screenshot at 320 px (in the session scratchpad, not committed): heading, "No card needed. 14 days free (Sample).", then the note "Sign-ups open soon / To see ExpatReady now, ask us for a demo account." with a primary-coloured left border, then the kept fields.

## Notes (not findings)

- The note has no visible focus ring (`outline-none`, signup-page.tsx:130). This follows the existing error summary (line 137). The note is a `tabIndex=-1` focus target, not a control, and screen readers hear it through the focus and `role=status`.
- A `RELOAD` refusal sometimes leaves focus on the input instead of the summary (2 of 4 runs, with or without a note shown first). Cause: the focus request (`focusSummary`'s requestAnimationFrame, line 87) runs after `await q.refetch()` and can fire before the summary appears. This is older code that this PR does not touch, so it is outside this item.
- The page still says "Start your free trial" and "14 days free" while sign-ups are shut. GET /api/public/plans says nothing about whether sign-up is open, and `api.ts:56` records that choice. Outside this item.
