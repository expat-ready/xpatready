# Journey test: reviewer, PF-4bs part 3a (R1.5 staff sign-in card), review round 3 (diff only), 2 Dec

Head under test: 128af6b77896641c07ffa249159dc16c201f76a5. The working tree's `web/` files are the same as at this head.
Copy: isolated `runtime_pf4bs3f` on port 4577, `PLATFORM_IDENTITY=local`.
Scope: only what the diff changes. The rest of the card was journey-tested in earlier rounds.

## Journeys (persona: a staff member of a firm signing in)
1. **Wrong password, then retype.** Type the email and a wrong password, send with Enter, then again with Next.
   * Expected: the door's words, and focus back on the password field.
   * Result: "That email and password don't match.", focus on the password field both times. Held.
2. **First sign-in, Copy key (allowed).** Expected: the key is copied and the page says so.
   * Result: "Key copied." in a `role="status"` line, and the clipboard holds the exact key. Held.
3. **First sign-in, copying blocked.** `writeText` refused, or no `navigator.clipboard` at all.
   * Expected: the page says the copy failed and what to do.
   * Result: "Could not copy: type the key instead." in both cases. Held, at 375 px with no sideways scroll.
4. **Start again after copying.** Expected: no stale status line on the next set-up step. Result: empty. Held.
5. **The server answers set-up with an empty key** (faked with `page.route`).
   * Expected: refused in words, back on the password step.
   * Result: "The server answered in a way this page does not understand. Try again.", focus on the password field. Held.
6. **Break: a key of only spaces** (faked).
   * Result: the set-up step shows with a blank key, and Copy key says "Key copied.".
   * Not reachable from part 2a's door, which always sends a base32 key. Review Nit 2.

## Automated replay
* `check_pf4bs_signin_page_browser.ts`: 30/30, including the new m-a focus check. axe at 1440 and 375 px is in the suite.
* My probe script, deleted afterwards: axe WCAG 2.2 A/AA on the set-up step with the status line, 0 violations. No page errors.

## Data underneath
The diff changes no API, no storage and no token handling. The suite's checks still pass:
* no password or attempt in storage or the address;
* no bearer token on the doors;
* a refusal never ends a session.

## Score: 9.5 / 10 (pass: 8 or more, no 0)
Task 1 · next step 1 · words 1 · feedback 1 · data 1 · recovery 1 · accessibility and sizes 1 · speed ½ (not timed against STANDARDS.md §9, no `JOURNEY_STRICT` run) · visual 1 · trust 1.
To raise speed: time this journey under `JOURNEY_STRICT=1`.

## Not tested
* A real screen reader announcing the status line.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* The builder's mutations (I may change no code).
