# SIGNUP-SOON: journey test (reviewer, 17 Dec 2026)

Head 316e42fa315520d099b00763f1278afc6f78f3f5 (branch claude/brave-newton-8hmemg). Item R1.1 (staging is shown to people).
Two isolated copies, never :4400: `rev_soon` :4595 (PLATFORM_IDENTITY=local, door open; the builder's checks) and
`rev_soon2` :4596 (no PLATFORM_IDENTITY, so the server's own `ready()` answers the real 503 SIGNUP_NOT_SET_UP, as staging
does). Headless Chromium by script (no visible pane in this cloud session). Firm and people Sample/fictional. US$0.

## Journeys (persona: a firm owner opening the staging link)
| # | Journey | Expected | Held? |
|---|---|---|---|
| J1 | Main, keyboard only, 1440 px, real 503: type email, password, firm name, tick the terms, Enter | Calm note "Sign-ups open soon…", focus on it, no red summary, every value kept | Yes: note shown, focus on `[data-signup-soon]`, 0 `[data-signup-summary]`, email, firm and tick kept |
| J2 | Recovery: press Start free trial again | Same note, nothing new | Yes: 1 note, 0 summary |
| J3 | Error: clear the email and send | The form's own check, values kept | Yes: "Please check the form" plus the note (both stay; the note is still true) |
| J4 | Small screen: 512 css px at 2x (1024 px at 200 % zoom) | Note in view, no sideways scroll | Yes (screenshot j4-zoom: note under the heading, field values below) |
| J5 | Open door (no stub), 1440 px | "Check your email" as before, no note | Yes (check_signup_soon SS2) |
| J6 | Existing sign-up journey | Unchanged | Yes: check_pf5s1_signup_browser 54/54 |

## Replay (automated)
* `tsx tests/check_signup_soon.ts 4595`: 16/16 passed, exit 0; second run 16/16 (no flake). axe WCAG 2.2 A/AA: no serious
  or critical at 390 and 1440 px; no sideways scroll at 390 px.
* `tsx tests/check_pf5s1_signup_browser.ts 4595 xr_studio_rev_soon`: 54/54 passed.
* `curl -X POST :4596/api/public/signup`: `{"status":503,"code":"SIGNUP_NOT_SET_UP",...}`: the test's stub matches the real body.

## Data underneath
`ready()` throws before the rate limit, the parse and any write (`api/src/platform/firms/signup.ts:167`, first line of
`signUpDoor`), so a refused sign-up creates nothing; no API change in this PR.

## Break it
Double press (J2), cleared field after the note (J3), zoom (J4): no break. Two console errors per send, "Failed to load
resource: 503" (the browser's own network log of the 503): the check listens to page errors only, so a `JOURNEY_STRICT=1`
run of this state would fail on them; that is the browser, not the page, and not raised.

## Score (out of 10)
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | The person learns sign-up is not open yet, without an error (J1) |
| Next step obvious | ½ | "Ask us for a demo account" with no link or address (none exists; PR Question 1); the Start free trial button stays live |
| Plain words | ½ | Calm and short, but "Expat Ready" where the page says "ExpatReady" (review finding 1) |
| Feedback and state | 1 | Note replaces the red summary; focus moves to it; role=status |
| Correct data | 1 | Nothing written before `ready()` |
| Error recovery | 1 | Every typed value and the tick kept (J1, both widths) |
| Accessibility and screen sizes | 1 | axe clean 390/1440, keyboard-only J1, 200 % zoom J4 |
| Speed | 1 | Note appears with the form's existing minimum-fill wait only |
| Visual quality | 1 | Same card style as the page's own summary, primary border (j4-zoom) |
| Trust and sources | ½ | Sample label shown; no way to reach anyone from the page |
| **Total** | **8.5 / 10** | Pass (8+, no 0) |

Raise it: (1) the product name as the page writes it (finding 1); (2) a contact link once the founder names one (Question 1).

## Could not test
A real screen reader (focus and role=status checked in the DOM only); a visible-browser walk; staging itself (P-1045: the
walk was on isolated copies); an intended user's unaided walk (D17/D20 stay with the founder).
