# Break round 1: FO-3v part 1b (My account › Video, "My meeting link"); R1.112, QA-850

Head `f49dab87857246466617d545e9e7a73dca7372e5` (branch `claude/elegant-shannon-gczu2w`, diff `origin/main...HEAD`). Isolated copy `breakvid` on :4489 (AI_LIVE=off, PLATFORM_IDENTITY=local), Sample firm `sample-firm`, Case Officer `user-O` and Owner `user-R`. Driven with Playwright (Chromium) plus direct API calls. The copy was stopped afterwards. US$0.
Scope: the panel (`web/src/modules/front-office/video/*`, the route, the account entry, the browser test). The API on main was called only to check what the page relies on.
Paths below are under `prototype/studio/web/src/modules/front-office/video/`.

## Findings

### F1 Major: "Clear the link" does not clear anything, and the page does not say so
Steps: save `https://zoom.us/j/officer`, reload, press **Clear the link**, then go to another page.
Expected: the link is cleared, or the page clearly says the clear waits for Save (or warns before leaving).
Actual: the field empties, but the **Clear the link** button stays and "Use for my video bookings" still says "My meeting link". There is no toast, no hint and no warning when leaving. The server still holds the link (GET after the click returned `https://zoom.us/j/officer`). The person thinks the link is gone, but clients booking a Video meeting keep getting it. Code: `video-page.tsx:60`, where `onClick={() => { setDraft(""); setError(null); }}` sends no request. Fix one way or the other: make the button save the clear (with the confirmation in F5), or give it a different name and say "Not saved yet".

### F2 Minor: a stale second tab says "Nothing to save: the link is the same" when the server has no link
Steps: open /account/video as user-O in tab 1 and tab 2 (link saved). In tab 1, empty the field and press Save ("Your meeting link was cleared."). In tab 2, press Save without changing anything.
Expected: tab 2 checks the server, or sends the PUT (the server is idempotent and would answer the true state).
Actual: tab 2 shows the toast "Nothing to save: the link is the same." and still shows the old link and "My meeting link". GET returns `myMeetingLink: null`. The "unchanged" check compares against cached data that may be out of date (`video-page.tsx:33`; the query client has `refetchOnWindowFocus: false`, `lib/api.ts:52`). Nothing wrong gets saved, but the page states something false.

### F3 Minor: focus is lost to the page body after Save (success, 5xx and network failure)
Steps: type a link, Tab to **Save**, press Enter. Repeat with PUT forced to 500, and with PUT aborted (network).
Expected: focus stays on Save, or moves to the field or the "Not saved" notice. The 422 path already moves focus to the field.
Actual: `document.activeElement` is `<body>` while the button is busy and after it. The next Tab goes back to the top of the page (header, then the menu). The cause is that `Button busy` disables the focused button (`components/ui/controls.tsx:37`), and `save()` only re-focuses on a field error (`video-page.tsx:41`). The "Not saved" notice is still announced (role=alert), so this is a focus-order problem (EXPERIENCE 12, BIC-20, WCAG 2.4.3), not a silent failure.

### F4 Minor: links that do start with https:// get "Enter a full link starting with https://"
Steps: save each of `https://zооm.us/j/1` (Cyrillic о), `https://zoom.us/j/1<U+200B>2`, `https://zoom.us/<U+202E>gnp.exe`, `https://zoom.us@evil.com/j`, `https://zoom.us/j/<script>`.
Actual: the page lets each one through (`contract.ts:34`; the check is only `https://` plus no white space), and the server refuses each with 422. That part is correct: nothing is saved, the words appear on the field, `aria-invalid` is set, focus goes to the field, role=alert. But the words tell a person whose link already starts with https:// to make it start with https://. They do not say what is actually wrong (a lookalike or hidden character, a user@ part). These are the server's words (AG-4-58 rule 2), so this is noted for wording only; BIC-13 asks for "what and how to fix".

### F5 Minor: clearing the link has no confirmation or undo
Steps: empty the field (or type only spaces), press Save.
Actual: the link is cleared at once ("Your meeting link was cleared."). Video bookings the person hosts then say "Your join link will follow." There is no in-page confirmation and no undo (EXPERIENCE 8). Typing only spaces clears too, because of `trim()` (`video-page.tsx:30`).

### F6 Minor: an unsaved draft is lost on reload or navigation with no warning
Steps: type `https://zoom.us/j/unsaved`, then reload, or click Profile in My account.
Actual: the draft is gone and no dialog appears (`dialog` event not fired). This is small for a one-field form, but it adds to F1.

### F7 Minor: the browser test claims a check it does not make
`tests/check_fo3v_video_browser.ts:4` says "the page opens on the field". The page does not put focus on the field (activeElement after load is not the field), and the V1 assertions at `:97-100` count the field but never check focus. Either change the comment or add the check.

## What held
* **Scheme attacks blocked on the page:** `javascript:alert(1)` and `data:text/html,<script>…` are stopped before any request (0 PUTs), with the error words on the field, `aria-invalid=true`, `aria-describedby` pointing to the words, a role=alert, and focus on the field. `https://javascript:alert(1)` reaches the server, gets 422 and is shown on the field.
* **Saved link never rendered as a link:** it appears only as the input's value (no `href` and no HTML anywhere on the page), so a stored value cannot run.
* **White space:** leading, trailing and tab characters are trimmed before saving. A space inside the link is stopped on the page. A pasted CR/LF never reaches the value as a line break (the input is single-line, and the inner space is then refused). Full-width `ｈｔｔｐｓ://` and `HTTPS://` are refused, consistent with the server.
* **Length:** exactly 2,048 characters saves (2,048 stored). 2,049 is stopped on the page with 0 PUTs. A 2,048-character link with 2 spaces on each side saves as 2,048. The field caps typing at 4,096 characters, so a huge paste cannot freeze it.
* **Another person's record:** two browsers as two people each see only their own record (Officer `https://zoom.us/j/officer`, Owner empty). PUT with `staffId`, `StaffID` or `staff_id` in the body, or `?staffId=`/`?staffid=` in the query, gets 403 OWN_RECORD_ONLY. `?x=1` gets 422. The Officer's row was unchanged throughout. No token or a bogus token gets 401.
* **Switching person in one tab:** the query key includes the token (`video-page.tsx:15`). Signing out unmounts the panel (the sign-in card replaces it), so neither the draft nor the cached data carries over to the next person.
* **Double submit:** with a 1.5 s PUT, three Enters plus a click sent exactly 1 PUT.
* **Server errors keep the draft:** 500 (problem+json), 502 (HTML body), network abort and a 200 with a bad body shape each keep the typed value and show "Not saved" (role=alert) with words. A retry saves the link. GET 503 shows "Could not load your video settings" with "Try again".
* **Keyboard:** Tab reaches the field, then Save, then Clear. Enter in the field submits. Success and clear toasts are in an `aria-live="polite"` region.
* **Layout:** no sideways scroll at 375, 320 or 640 px (about 1280 at 200 % zoom), even with a 300-character link; at 375 the toast does not cover Save. Screenshot taken at 375 (scratch copy, not committed).

## Verdict
Important (Blocker or Major): one, F1. Minor: F2 to F7.
**Verdict: Changes — f49dab87857246466617d545e9e7a73dca7372e5**
