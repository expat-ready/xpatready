# Journey test, reviewer: CONNECT-PARTIAL-GRANT (head 339eae6414), 17 Dec

Scope: the notice shown after a Google sign-in on My account › Calendar, My account › Email and Settings › Connections (P-1061 row CONNECT-PARTIAL-GRANT).
Copy: isolated `rvwcpg` on :4436 (runtime ports, never :4400), local stand-in provider pages, AI off. Headless Chromium, axe WCAG 2.2 A/AA on `main`. The copy was stopped and removed afterwards.

## Journeys (Owner of the Sample firm)
1. **Main path, Email:** Connect your email › Gmail › Cancel on the provider page. Lands on /account/email with "Not connected: no permission was ticked on Google's screen. Tick every box on Google's screen (or Select all), then Continue." Tab reaches Try again, Enter reopens the stand-in (62 ms), Allow gives "Connected.", and one msg_mailbox row exists. **Held.**
2. **Main path, Calendar:** Connect Google › Cancel lands on `no-permission`. Try again reopens the page, Allow gives `connected`, and Try again is gone. **Held.**
3. **Partial grant, Email:** `?mailbox=not-connected&reason=permissions-missing&missing=send,bogus,<b>x,__proto__` shows "Not ticked: Send email for you." with Try again. Unknown words are dropped and the address is cleaned. **Held.**
4. **Partial grant, Calendar:** `?calendar=partial&missing=busy,calendars,events,<img>,constructor` names all three permissions in plain words. Junk is dropped. **Held.**
5. **Firm mailbox, empty grant:** /platform/connections with `no-permission` shows the words and Try again. **Held.**
6. **No Try again where it cannot help:** Email `link-not-valid` shows no button. Calendar already connected plus a stale `?calendar=no-permission` shows no button. **Held.**
7. **Sizes:** 400, 1024 and 1440 px, every state above: axe 0 violations, no sideways scroll, no console or page error.

## Break it
Hostile `missing` and `reason` values (HTML, `__proto__`, `constructor`): none was shown. Another browser, or a made-up state, with `access_denied`: covered by pf19mc. It lands on My account › Email as `link-not-valid` or `other-browser`, never on the firm page. No defect found.

## Findings
* Nothing new that blocks. The test gap on the Email page is review finding 8 (`review.md`). This walk shows the page works today, but no suite would catch it if it broke.
* Visual (minor): on the calendar, Try again and Connect Google are both primary buttons, and they do the same thing (see the screenshot of the calendar notice at 1024 px). The Email notice has no warning tone and no Dismiss, unlike the calendar's.
* Words (minor): the new `no-permission` and `partial` lines no longer say "Nothing was stored." (the old line did).

## Score (QUALITY.md "Journey score")
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | Journeys 1 and 2 end connected after Try again |
| Next step obvious | 1 | Try again sits beside the words; hidden where it cannot help (journey 6) |
| Plain words | 1 | "Tick every box on Google's screen"; permissions named in plain words |
| Feedback and state | 1 | role=status line; the address is cleaned after reading |
| Correct data | 1 | Nothing stored on a refusal; one row after Allow |
| Error recovery | 1 | Try again goes back to the provider in one step, by keyboard |
| Accessibility and sizes | 1 | axe 0 at 400, 1024 and 1440 px; Tab reaches Try again |
| Speed | 1 | Stand-in reopened in 62 ms |
| Visual quality | ½ | Two primary buttons on the calendar; Email notice tone differs from the calendar's |
| Trust and sources | ½ | "Nothing was stored." dropped from the new lines |

**9/10, pass (8 or more, no 0).** To raise it: make Connect Google secondary while the notice offers Try again, give the Email notice the warning tone and a Dismiss, and add "Nothing was stored." back.

Not tested: a real screen reader; Google's real consent screen (staging, Desk 4); an intended user's unaided walk (D17/D20 stay with the founder).
