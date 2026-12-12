# CP1-PASSWORD journey test, reviewer role, 12 Dec 2026 (head c99d7decc0)

Isolated copy http://localhost:4463 (database xr_studio_cp1pw), never :4400. Headless Chrome (system channel), local identity,
live AI off. Persona: Client A or B (Sample), a client of sample-firm. Screenshots in the session scratchpad (git-ignored):
forgot-sent-1024, reset-1024, reset-200pct, account-1024, account-changed-1024.

## Journeys
1. **Main: forgot, then reset, then sign in.** "I forgot my password." Sign in → Forgot your password? (reached by keyboard
   only) → type the email → Enter. Expected one neutral sentence: got "If an account uses that email, we've sent it a link…",
   and one email in the demo inbox. Opened the link: "Choose a new password", one field, `meta referrer=no-referrer`. Saved →
   Sign in with "Your password was changed and you were signed out on every device…", no token left in the address. Signed in
   with the new password. Held.
2. **Alternate: change the password while signed in.** Home → "Password and sign-in" → current and new → Change password →
   "Your password was changed. You've been signed out on your other devices." Fields emptied, button active again, this tab
   still signed in, the other device 401 (builder's check). Held. After a reload the notice shows again (review finding 5).
3. **Error: unknown email.** Same sentence and same time (401 ms against 401 ms, 5 pairs). Held.
4. **Error: dead link** (used, another firm's key, expired). "This link no longer works" with "Ask for a new link", no form
   (builder's check). Held.
5. **Error: wrong current password.** "That isn't your current password." on its field. The 6th wrong try → "Too many tries".
   Held.
6. **Recovery: sign out of all devices.** → Sign in with "You've signed out on all your devices.", every session 401. Held.
7. **Break-it: old password raced against a reset.** An old-password sign-in sent 0 to 360 ms after the reset POST kept a live
   session in 10 of 11 tries. **Major** (review finding 1).
8. **Break-it: mail bombing.** 12 forgot requests from 12 addresses → 12 links, each voiding the one before. **Major** (finding 3).
9. **Break-it: re-invite at a new address.** By code reading, the old address's link outlives a revoke, re-invite and
   activation. **Major** (finding 2; not walked, because it needs staff steps).

## Data underneath
One reset row per request: hash only, `expires_at = created_at + 30 min`, one live. One audit line each, no secret (the API
check's leak scan). Actor wrong on the forgot lines (finding 4).

## Screens and accessibility
axe WCAG 2.2 A/AA clean at 375 and 1440 px on forgot, reset and account (builder's check, 26/26). No sideways scroll at
1024 px or at 200 % zoom (512 CSS px). No page or console error in my walk. Touch targets at least 44 px (`min-h-11`).

## Score
| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | journeys 1, 2, 6 |
| Next step obvious | 1 | "Ask for a new link"; Sign in names why you are there |
| Plain words | 1 | every message above |
| Feedback and state | ½ | the changed notice comes back on reload |
| Correct data | ½ | race and link-lifetime gaps (journeys 7, 9); wrong actor |
| Error recovery | 1 | dead link, wrong password, 429, all in words |
| Accessibility and screen sizes | 1 | axe clean; 1024 px and 200 % fine; keyboard path |
| Speed | 1 | forgot 0.40 s, other answers under 1 s, except the reset and change (one scrypt, about 0.4 s) |
| Visual quality | 1 | portal frame, consistent buttons (account-changed-1024) |
| Trust and sources | 1 | 30 minutes and the limits labelled Sample; Sample banner |

**9 / 10, no 0: pass.** To raise it: fix findings 1 and 2 (correct data), then 5 (feedback and state).

Could not test: a real screen reader; an intended user's unaided walk (D17 and D20 stay with the founder); walk j_62 (the
Mac psql path); the browser check failed once in 5 runs at line 118, root cause not found.
