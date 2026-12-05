# FO-6cs — fresh challenge of concept r1 (30 Nov IST)

Challenger: a fresh agent that did not write the concept (skill screen-concept, part B). Read: `concept.md`, `task-spec.py FO-6cs`, the door (`api/src/front-office/signing/door.controller.ts`, `door.ts`, `decline.ts`, `fake-page.ts`, `port.ts`, `link-mail.ts`), `features/front-office-signing.ts`, `api/src/main.ts`, `web/src/App.tsx`, `web/src/components/workspace.tsx`, `front-office/routes.tsx`, `booking-public/frame.tsx` + `contract.ts`, `tests/journeys/j_55.ts` W3, `j_61.ts` W1-W8, `screens/FO-6-4/note.md`, the public-page, accessibility and copy rules of `STANDARDS.md`/`EXPERIENCE.md`. Paths below are under `prototype/studio/` unless they start with `product/`.

## Verdict
**Build after these changes.** No blocker. The page fits the door as built, and its words and controls meet the journeys' selectors. Three gaps come from the app around the door (the HTML response's header, the workspace's list of public pages, and the rate limit against polling). They need small fixes that the concept does not name.

## Objections

### Major
**M1. Referrer: a meta tag added by script is weaker than the rule. Needed for the proof.** Rule 10 says the `/sign/:token` *page sends* `Referrer-Policy: no-referrer` (product/screens/FO-6-4/note.md:22, "4a review m6"). The HTML at `/sign/…` is the SPA fallback (`api/src/main.ts:261`), which sets that header only for `/link`. A `<meta>` inserted by React (BR-8) arrives after the document, its bundle and its favicon are already requested with the full token URL as Referer. Those requests are same-origin today, but the rule and the vendor frame later (FO-6v) need the header on the HTML itself. **Fix:** extend the existing `/link` line in `main.ts:261` to `/^\/sign\//`, name it in the PR (it is outside the row's Touch list), and keep the iframe's `referrerpolicy="no-referrer"` and the new-tab link's `rel="noreferrer noopener"`. Test: the `/sign/<token>` response carries the header (pass), and `/book/x` is unchanged (fail case).

**M2. The workspace treats `/sign/…` as a staff page. Needed for the proof.** Module routes render inside `WorkspaceRouter` (`web/src/App.tsx:47`). `personAreaOf` puts every path that is not in `PUBLIC` into the `"app"` area (`web/src/components/workspace.tsx:46,50`), and `PUBLIC` lists `book`, `link`, `invitation`, `front-office/web-form` but not `sign`. As a result, a browser tab that already holds Studio or staff tabs shows the client's page as another "Open items" tab, and the tab list kept in sessionStorage (`workspace.tsx:130-131`, which drops only `STAFF` paths) stores the address that holds the token. The booking pages avoid this by being in `PUBLIC`. **Fix:** add `sign` to `PUBLIC` (one line; name it in the PR). Test: open the link in a context that already has a staff tab → no tab strip, and no `/sign/` path in `xr.workspace.v1:*`.

**M3. The 5 s polling can trip the door's limit and lock the client out. Needed for the proof.** Every door call counts against 30 a minute per (address, token), including 401s, 409s and polls (`door.controller.ts:18,30-34,64-67`). In the first minute at step 3, one tab makes state + silent session + code + verify + consent + session (6) + 12 polls + one call per focus. A second tab on the same link (the email opened twice, or the phone's own reopen) doubles the polls and passes 30. The 429 then hits every call for up to a minute, including **Decline**, and BR-7 would replace the whole page with "Too many tries". **Fix:** poll only while `document.visibilityState === "visible"` and only at step 3; every 10 s (6 a minute); stop at any ended state. A failed poll (429 or network) keeps the current step and backs off (doubling, up to 60 s) instead of replacing the page; only the first load renders the 429 page. Test: count door requests over 60 s at step 3 with the tab visible and then hidden.

### Minor
**m1. Resuming after a reload covers only the consented case. Needed for the proof.** "A client is never asked twice" (§4) fails when the code is on, verified but not yet consented: after a reload the page knows nothing and would ask for a new code (60 s gap, another email). The door already tells the cases apart: `session()` checks the live session before consent (`door.ts` session: `SESSION_NEEDED` 401, then `CONSENT_NEEDED` 409). **Fix:** map the silent `GET session` this way: 200 → step 3; 409 `CONSENT_NEEDED` → step 2 (the session is live); 401 → step 1 (code on) or step 2 (code off); 409 `LINK_*` → the ended state. Call it only when the state reads `WAITING`. Its side effects are acceptable: it writes `viewed_at` once (rule 7) and makes one fake nonce per load, kept in memory for 10 minutes.

**m2. The frame needs the same origin, and its nonce expires. Needed for the proof.** The stand-in sends `frame-ancestors 'self'` (`fake-page.ts:53`). The frame's origin is `signingPublicBase()` (`link-mail.ts:16-19`: `STUDIO_PUBLIC_URL`, else `http://localhost:<STUDIO_PORT>`). On isolated copies this equals the page's origin (j_55/j_61 `BASE` is `localhost:<port>`, and `isolated.sh:89` sets no public URL). A page opened at `127.0.0.1`, or a demo with `STUDIO_PUBLIC_URL` set to another host, gets a blank frame. The nonce lasts 10 minutes (`port.ts` `LINK_MINUTES`; `fake-page.ts:47`). **Fix:** the check opens the page at the emailed link's host. Keep the new-tab fallback. Fetch a fresh `session` when its `expiresAt` passes, or when the frame is shown again after that time. State the origin limit in the PR.

**m3. j_55's timing and DOM order (build constraint).** j_55 waits 800 ms and then counts the matches without waiting (`j_55.ts:181-183`). **Fix:** draw the waiting state from `GET state` alone, without waiting for the silent session call. Put the decline panel after its opener, so that `getByRole("button",{name:/^decline/i}).last()` is **Decline agreement**. Make the textarea the only element whose label matches `/reason/i` (the 0/500 counter goes in `aria-describedby`, not in a label).

**m4. Accessibility: say how changes are announced. Needed for the proof.** The concept sets focus only for the decline panel. EXPERIENCE item 12 and BIC-20 need keyboard paths and visible focus for every task. **Fix:** on each step change and on the move to an ended state found by polling, move focus to the new heading (`tabIndex=-1`); "We sent a 6-digit code…" in `role="status"`; a field error with `aria-invalid` + `aria-describedby`; the frame titled "Signing page"; the counter announced at most when it passes the limit.

**m5. Count the reason the way the door counts it.** The door counts code points after `cleanReason` (`decline.ts:33-39`). **Fix:** show `[...value.trim()].length`, never block typing, and let the 422's words on the field decide. Do not copy the cleaning regex into the web code (it would drift).

**m6. Check the frame URL at the edge.** `src`/`href` come from the API's `session.url`. **Fix:** the zod parse accepts only `http:`/`https:` URLs; anything else gives the network-error sentence.

## What is sound
* The layers are read correctly: six door routes, decline with no code (`door.ts` decline: no session check), an optional reason ≤ 500, `linkBase` already set on local copies (`features/front-office-signing.ts:38`), and the email link `<base>/sign/<token>` (`link-mail.ts:21`). No API route change.
* **Same origin and cookie:** the API serves the built web on one port (`main.ts:258-261`). The `xr_sign` cookie (`Path=/api/public/sign/<token>`, `SameSite=Strict`, `door.controller.ts:75`) is sent on same-origin `fetch` to `…/<token>/session|consent`, because those paths fall under that path. `credentials: "same-origin"` is right; the booking pages' `"omit"` would not work here.
* **Journey selectors:** "Decline to sign" matches `/decline/i`, "Reason for declining (optional)" matches `/reason/i`, and "Decline agreement" matches `/^decline/i`. The door's words "…has sent you a retainer agreement to sign." meet j_61 W2 (`/retainer|agreement/i`, `/sign/i`). The ended state "This agreement has been signed.", with nothing to press, meets W6/W7's `REFUSED` and the zero `/^(sign|pay)/i` buttons. W3 itself runs on the API and the stand-in page (`j_61.ts:204-215`), so the page adds W2.
* **Security:** the firm's name is drawn as React text (no XSS). The door gives no personal data. One generic 404 for tampered tokens, with all words from the door. No vendor work.
* The reason is optional on the product owner's own decision AG05-D4(7) ("a client's decline reason is optional", 25 Oct). This settles the CP-6-12 difference in favour of the concept's recommendation.
* Best-in-class comparison: a visible Decline beats DocuSign's hidden menu. Ended links offer nothing to press, as Dropbox Sign's do.
* Not in this row, correctly: j_61 W4-W8 wait for FO-7c/G2. W8's stand-in token has no firm prefix and stays a 404 until qa fixes it (product/screens/FO-6-4/note.md Q4).

## Back-end plan
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| Waiting page, firm, version | `fo_signer`, `fo_signature_request`, `platform_firm` | `GET /api/public/sign/:token` | BR-1, BR-6 | check BR-1/6 pass + fail; j_61 W2 |
| Code, consent, frame | `fo_signer.session_*`, `consented_at`, `viewed_at` | `POST code`, `code/verify`, `consent`; `GET session` | BR-2-4, m1 | check BR-2-4; resume after reload (m1) |
| Sign | webhook → `signed_at`, retainer, prospect | stand-in page `api/public/sign-fake/…` | BR-4 | check: Sign → poll reads SIGNED; j_61 W3 |
| Decline + reason | `applyDecline` (reason kept) | `POST decline` | BR-5 | check BR-5; j_55 W3 |
| Header on the HTML | none | `main.ts:261` (one line) | BR-8, M1 | header present on `/sign/…` |
| Public area | none | `workspace.tsx:50` (one line) | M2 | no tab strip, no stored token path |
| Polling | none | state only, while visible | M3 | request count over 60 s |

## Questions for the founder (≤3)
None. Concept Q1 is answered by AG05-D4(7). Q2 (show the text inside the frame) is the tech lead's call.

## Lead response

## Agreement

## Build discoveries
