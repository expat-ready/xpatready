# FO-8-f3 break report: "Open a case?" asks for the principal applicant's name

Branch `claude/confident-cray-02bz4a` at `8e267e71ad`. The breaker did not build this screen.
Isolated copy `br_fo8f3` on :4662 (`PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500`, TTL 30), stopped afterwards; never :4400.
Live AI was off: no model call, US$0. Only Sample rows were used.
Setup was the same as `tests/check_fo8f3_offer_principal_browser.ts`: won clients named `Q` (given name 'Q', no family name), plus a READ_ONLY staff member.
The checks ran as a throw-away Playwright script with the API called directly; the script is deleted.
Screenshots are in the breaker's scratchpad and are not committed (this row writes only this file).
There is no `concept.md`, `challenge.md` or `build-notes.md` for FO-8-f3. Scope is the change named by the Lead: the field, its hint, "Why we ask", the card's own check, and sending `principal`. The open-case API is unchanged and out of scope.

## Findings

| # | Attempt | Expected | Actual | Severity | Where |
|---|---|---|---|---|---|
| m1 | Pasted `Ann​Lee` (zero-width space), `‮Ann Lee` (right-to-left override) and `Ann\u0085Lee` (C1 control) into the field, then pressed Open | The card refuses at the field, as the code comment promises ("a click never ends in the server's 400"), or at least the server's words are tied to the field | A request is sent and the server answers 400 "Remove the control or invisible characters from this text." The words show next to the button, not under the field. The field is not marked `aria-invalid` and its description stays only the hint. The focus moves to the refusal text, so a keyboard user has to Shift+Tab back. The person cannot see what to remove, because the characters are invisible. Typing in the field does not clear the old refusal; it stays until Open is pressed again. Correcting and retrying does work: one case opens and nothing is left half-done | Minor | `web/src/runtime/clients.tsx:238-239` (check covers length only), `:254` (refusal not tied to the field), `:271` (onChange clears only `nameError`), `:224` |
| m2 | Typed one astral character, `😀` (1 character, 2 UTF-16 units). The same applies to a single CJK Extension-B character | Refused on the card with "at least 2 characters" | The card counts `.length` (UTF-16 units), so it passes. The server's zod `.min(2)` counts characters, so it answers 400 "Give the principal applicant a display name." That text appears as a refusal by the button. The card and the contract measure "2 to 120" differently | Minor | `clients.tsx:238` vs `contracts/runtime.ts:26` |
| m3 | Got the server refusal from m2, then typed `李` (one character) and pressed Enter | Only the current error shows | Two messages show at once that seem to contradict each other: the field's "Type the principal applicant's name: at least 2 characters." and the earlier server refusal "Give the principal applicant a display name." The card's own check returns before `setRefusal(null)` | Minor | `clients.tsx:238-243` vs `:245` |
| m4 | Pasted or typed a name of 125 or 130 characters, and two spaces plus 130 characters | The person is told the name is too long ("Keep the principal applicant's name to 120 characters.", which the code has) | `maxLength={120}` cuts the input silently at 120 UTF-16 units, so the end of a pasted name is dropped without a word and the "Keep … to 120" branch can never be reached. Leading spaces, which the server trims, also use up the limit. A name of 61 or more astral characters cannot be typed even though the contract allows 120 characters | Minor | `clients.tsx:269` (`maxLength`), `:240` |
| n1 | Read the "Why we ask" text paths | The text matches a case that can happen | The "longer than 120 characters" branch cannot happen: `principalNameOf` cuts long names to 120 and still pre-fills them (`api/src/case-clients/prospect-won.ts:147`). The commit and card comments say "outside 2 to 120"; in practice it is "under 2" only. Dead wording, nothing wrong is shown | Note (not counted) | `clients.tsx:234` |

## What held

* **Empty, spaces only, one character (`Z`, `李`):** the card refuses with no request. The error is an alert, `aria-invalid` is set, the field is described by the error, and the focus returns to the field. Typing clears the error.
* **API limits:** spaces only, a 1-character name, 121 characters, a number, `{}`, a string or null principal each give 400 with plain words and open nothing. 120 characters, and 120 with padding around it, open a case with a principal of exactly 120. `李明`, Arabic `سارة أحمد`, `e`+combining accent and the 👨‍👩‍👧 family emoji all open with the name kept. NUL, tab, newline, ZWSP, RLO and a lone surrogate each give 400, never 500. A leading byte-order mark is trimmed and opens as "Ann", which is harmless. A pasted newline becomes a space in the input.
* **Double click and Enter pressed 10 times:** exactly one POST and one case each time.
* **Concurrent opens:** three parallel API opens with different principals gave one 201 and two 409 `OFFER_USED`, and one case.
* **Offer used in another session while typing:** Open gives 409 `OFFER_USED` with plain words. The button and field turn off, the focus goes to the refusal, and the case keeps the other session's principal.
* **Offer withdrawn (Convert undone) while typing:** the card stays until Open; then 409 `OFFER_WITHDRAWN` with plain words, the button and field turn off, and nothing opens.
* **Normal client name:** no field. A different body principal gives 422 `PRINCIPAL_NOT_OFFERED`; the same name gives 201 (FO-8-f1, the earlier fix that refuses a principal the offer did not name, still holds).
* **Reader without `agent/case:create`:** sees "Not set" and "Ask someone who can open cases.", with no field. The API answers 403 `MISSING_PERMISSION` and opens nothing.
* **Keyboard and screen reader:** Tab order inside the card is field, then "Why we ask" (opens with Enter), then "Open the case". The field's name is "Principal applicant", from a real `<label>`, and it is described by the hint. axe found nothing (WCAG 2.2 A/AA), both with the field and after a server refusal.
* **Layout:** 1024 px, 200 % zoom (640 CSS px at 2x) and 320 px with 120 characters and "Why we ask" open: no sideways scroll, the field stays inside the card, and the long text wraps.
* **Reload and Back:** reloading mid-typing empties the field and keeps the card, with nothing sent. Back after opening shows no card or field again, and there is one case.
* **Page errors:** none on any page walked.

## Verdict

**No Blocker, no Major; 4 Minor (m1–m4).** The row does what it says. The Minors are about the server's 400 words not being tied to the field, and the card measuring 2–120 in UTF-16 units while the contract counts characters.
