# FO-6cs — the client's signing page (concept r1, 30 Nov IST)

Row **FO-6cs** (screens; R1.55 W3 "a decline kept with its reason", R1.61 W2-W3 "opens the document to sign", "the client signs"). Written by the screens lane from `task-spec.py FO-6cs` on origin/main beba25aa4. No board (P-223 (4)): the tech lead approves after the fresh challenge (`challenge.md`). No vendor work (FO-6v held, P-561, P-251).

## 1. Job and journey
**Job:** a client who got the firm's "Please sign" email opens the link, sees who sent what, proves the link is theirs, agrees to sign electronically, signs on the signing frame — or declines with a reason — with no account and no staff session.
**Persona:** Client A (individual applicant), on a phone first; also on a laptop. **Steps:** j_55 W3 (decline), j_61 W2 (opens), W3 (signs). The next capability's first step is the firm signer signing last (FO-6 part 4c, on main) and, later, the pay step on the same link (FO-6j, not this row).

## 2. Layers (what exists, what is new)
| Layer | On main (read, not assumed) | New here |
|---|---|---|
| API door | `api/src/front-office/signing/door.controller.ts` under `/api/public/sign/:token`: `GET` state, `POST code`, `POST code/verify` (sets the `xr_sign` cookie on the link's own path), `POST consent`, `GET session` (the frame's URL), `POST decline` (FO-5d (1), reason optional, ≤500) | none (no API change) |
| Signing frame | the fake's stand-in page `/api/public/sign-fake/…` on the copy's own origin (part 4c; `CSP frame-ancestors 'self'`); the fake's `linkBase` is set on a local copy already | none: the fake's link target needs no change |
| Email link | `link-mail.ts`: `<public base>/sign/<token>` | the web page at that address |
| Web | no route at `/sign/:token` (`web/src/modules/*/routes.tsx`) | `web/src/modules/front-office/public-sign/*`, one line in `front-office/routes.tsx` |

## 3. Business rules (each tested pass + fail in `tests/check_fo6cs_signing_page_browser.ts`)
* **BR-1** A waiting link shows the firm's name and the document (`"<Firm> has sent you a retainer agreement to sign."`, version n) and asks to sign; no personal data (the door gives none). Source: door `state`, note FO-6-4 rule 2.
* **BR-2** With the firm's email code on, the client asks for a code, types it, and only then sees the consent; a wrong, expired or locked code is refused in the door's own words, on the field. Source: P-564, rules 5-6.
* **BR-3** The consent tick (the door's text and version) is required before the frame opens; a changed wording reloads the page's state. Source: AG-5-20, rule 7.
* **BR-4** Sign: the frame (the door's `session` URL) opens inside the page; when the door reads SIGNED the page says so and shows no button. The retainer and prospect move by the signature event as on main (webhook door). Source: rules 9, 11.
* **BR-5** Decline is offered while waiting, without the code (the door's rule: the link alone, FO-5d (1)). It asks to confirm, takes an optional reason (≤500 characters, counted as the door counts), and answers the door's words ("You declined this agreement. <Firm> has been told."). The API does not require a reason, so the page does not either; a reason over 500 is refused on the field in words. Source: FO-5d (1), AG05-D4(7).
* **BR-6** A used, signed, declined, withdrawn, updated or expired link shows the door's sentence and the firm's name, and **no** Sign, Decline or code control. Source: rule 4.
* **BR-7** A malformed, unknown or tampered token shows one generic "This link does not work." page naming no firm; a rate limit shows the door's "Too many tries" sentence. Source: rule 3, rule 10.
* **BR-8** The token never leaves the page: `<meta name="referrer" content="no-referrer">` while the page is open, the frame and the new-tab link carry `no-referrer`; `<meta name="robots" content="noindex">`. Source: rule 10 (4a review m6).

## 4. Layout (pattern: a single-task public page, as FO-3w's booking pages; phone first)
Own small frame (the booking `PublicFrame` needs a firm key the door does not give): a header with the firm's name only, then one column, max 40rem.
* **Waiting:** H1 the door's message; a line "Version 3 · Sent for your signature". A three-step list "1 Confirm it is you · 2 Agree to sign electronically · 3 Sign" (step 1 left out when the code is off), the current step expanded:
  * Step 1: "Send me a code" → "We sent a 6-digit code to the email address this link was sent to." input (`inputmode=numeric`, `autocomplete=one-time-code`), **Confirm code**, "Send a new code".
  * Step 2: the consent tick with the door's words, **Continue to sign**.
  * Step 3: the frame (title "Signing page", 70vh, full width) plus "Open the signing page in a new tab" for a frame that does not load; the page re-reads the state every 5 s (12 calls a minute, under the door's 30) and on focus, and moves to the signed state.
* **Decline** (below the steps, a secondary button "Decline to sign"): opens an inline panel — "If you decline, <Firm> is told and this link stops working. They can send you a new version." — a textarea "Reason for declining (optional)" with a 0/500 counter, **Decline agreement** (danger) and **Keep the agreement**. Focus moves into the panel; Escape or Keep returns focus to the opener.
* **Ended / declined / not found / error:** H1 the sentence, the firm's name in the header (not on not-found), nothing to press. After a reload with a live session, the page opens step 3 directly (a silent `GET session`), so a client is never asked twice.
* Sample data only: Client A, "Sample firm".

## 4b. Best in class (public signer pages; read 30 Nov IST through web search, vendor help pages could not be fetched from this cloud copy: DNS refused)
| Product | What it does best | Source | Ours |
|---|---|---|---|
| DocuSign | Decline in "Other Actions"; confirms that declining voids the envelope for everyone; the sender can require a reason (off by default); only the sender sees it | docusign.com/blog/developers/common-api-tasks-require-your-signers-to-provide-reason-when-they-decline-to-sign; it.ucsf.edu/how-to/decline-signing-docusign-document | copy the confirm-and-explain; **beat** the hidden menu: Decline is a visible secondary button (a client should not hunt for it) |
| BoldSign | Embedded signing in an iframe; decline from "More Actions" with a Reason pop-up; the decline stops the others; the frame posts events to the host page | support.boldsign.com/kb/article/217/decline-document; developers.boldsign.com/embedded-signing/embed-in-an-iFrame | the frame inside our page (the FO-6v vendor will be embedded the same way); state re-read instead of postMessage on the fake |
| Dropbox Sign | A reason is required; the request closes for everyone; the signer cannot reopen it; a closed request says "This signature request has been closed" | help.dropbox.com/share/how-to-decline-a-signature-request; help.dropbox.com/share/signature-request-closed-error | ended links say why in words and offer nothing to press; reason stays optional (our decided rule, BR-5) |
| Adobe Acrobat Sign | Sender-configured decline: predefined or custom reasons | helpx.adobe.com/sign/web/settings-configuration/signature-preferences/decline-agreement.html | Not built (no firm setting for reasons) |
Effort saved: one link, no account; a reload never asks the code twice; Decline needs no code (the door's rule); errors on the field in the door's words.

## 4c. Scorecard: case-side BIC checks are N/A (a public client page, not an RCIC screen); D-dimensions are scored by the reviewer.

## 5. Copy
All refusal sentences come from the door (no copy of its words in the web code, so they cannot drift). Page-only words: the step names, "Send me a code", "Confirm code", "Send a new code", "Continue to sign", "Open the signing page in a new tab", "Decline to sign", the panel text, "Reason for declining (optional)", "Decline agreement", "Keep the agreement", "This page could not be loaded. Please try again." (network). Every value is Sample; legal points (consent, decline wording): Unconfirmed: no counsel.

## 6. Contract and tests
Calls: the six door routes above, `credentials: "same-origin"` (the cookie), JSON bodies, answers parsed with zod at the edge. **Test** `tests/check_fo6cs_signing_page_browser.ts` (own isolated copy; Playwright): BR-1…BR-8 pass + fail each; keyboard-only run of code → consent → sign and of decline; axe-core at 375, 1024, 1440 on waiting, decline panel, ended and not-found. **Packs:** j_55 W3, j_61 W2-W3 on the isolated copy.

## 6b. Capability or scaffolding
Everything above is capability (*Needed for the proof*), except the frame's content, which is the fake's stand-in page (scaffolding for FO-6v, P-33; the vendor's frame replaces it, held). Not built: the document preview outside the frame, a firm's own consent wording (AG-5-20's later row), brand logo/colours (the door gives no firm key), the pay step (FO-6j).

## 7. Questions for the tech lead (recommendation first)
1. **Reason optional or required?** A team requirement read while searching (CP-6 "decline with a required reason") differs from the decided API (FO-5d (1), optional). Recommend: follow the API (optional), as built and tested; a change is a founder decision and an API row, not this screen.
2. **The agreement on the page:** the door gives no document before the frame (no personal data before a session). Recommend: name the agreement and version on the page; the text is read in the signing frame (as BoldSign and DocuSign do). A preview is a new API row if wanted.

## Definition of ready
Acceptance test named (`tests/check_fo6cs_signing_page_browser.ts`, j_55 W3, j_61 W2-W3); row text from `task-spec.py`; decisions P-561, P-563, P-564, P-223 (4), P-352 named; open: the two questions above (neither blocks the build on the recommended answers).
