# IR-7: fresh challenge of the concept draft (7 Dec IST)

Challenger: a fresh context that did not draft the concept (skill screen-concept part B). Read on branch `claude/screens-ir7-client-branding` at b10d6abf64: `concept-draft.md`, `design/draft-client-door.html`, PRODUCT, STANDARDS, EXPERIENCE, QUALITY, `fo-6cs-client-signing/concept.md`, `FO-6-4/note.md` rules 1-10, the row and audit screens 7 and 9, and the app code named below. Live AI off, US$0, :4400 not used, nothing run against an app.
**Freshness:** `ai-workers/tools/freshness.sh` stops with `FileNotFoundError: code/README-copies.md` (`code/` is not in this cloud copy). Every team-code claim is **Unverified**; the best-in-class lines (§4b) are the drafter's memory, not re-read: **Unverified**. #5534's state was not re-read here (`gh` refused in this session): **Unverified**.

## Verdict
**Build after these changes.** The split, the no-migration plan, the shared brand reader and the unknown-link rule survive. One Blocker: the draft puts the representative's licence number on an unauthenticated page before the code, against a team requirement and a rule already built, and settles that conflict at the tech lead's level. Three Majors: two on the summary's data, one on part B's frame.

## Objections

### Blocker
**B1. The licence number before the code breaks AG-1-31 and FO-6-4 rule 2, and the draft routes a requirements conflict to the tech lead, not the founder.** *Needed for the proof.*
* **What breaks:** anyone holding the link sees the licence number. That includes a forwarded link, a link someone else saw, or one from a shared inbox. The email code exists to stop exactly these cases (AG-5-21, "A forwarded link cannot be reused").
* **Facts (high confidence):**
  * AG-1-31 says licence PII is Confidential: "shown in full to users allowed on the credentials screen, never … put into the content of emails" (`domain/requirements-2026-11-02/02-functional-requirements/agent/AG-01-firm-setup-and-onboarding_v1.26_2026-10-25.md:619`; BR-10 at :751).
  * The app already removes the licence number from the staff read of a retainer version: `values: { ...values, "representative.licence_number": undefined }` (`api/src/front-office/retainers/service.ts:524`).
  * FO-6-4 rule 2 says the door's GET answers "no personal data (no name, no email) before a session exists" (`screens/FO-6-4/note.md:15`).
  * STANDARDS §5 [M]: "Personal data minimised" (`STANDARDS.md:35`).
  * The "Please sign" email carries the firm, the document, the version and the link only, with no representative, licence or fee (`api/src/front-office/signing/link-mail.ts:37-38`). So the summary shows the link holder more than the email does.
* **The draft's case for it:** "the document prints them" and "the College's register is public". The first is not true for every version (see M1). The second is Unconfirmed, and it covers RCICs only, not lawyers, notaries or paralegals (AG-1-30's types).
* **Example:** Client A forwards the email to a relative to "have a look". With the code on, the relative cannot open the document, but sees "Licence R000000" and the fee table.
* **Judgment (high):** this is a conflict between the team's requirement and the row's wording ("representative and licence" comes from the desk's audit, s7 f2, not from a requirement). AGENTS rule 2 sends that conflict to the founder. Draft §7 Q1 is addressed to the tech lead, who cannot settle it.
* **Fix:**
  * The door answers `licenceNumber` only to a browser that holds a live door session. Use the existing `liveSession(f, cookies, codeOn)` (`door.ts:113-118`): the controller passes `sessionCookies(r.headers.cookie)` to `state()`. The cookie's path is the GET's own path (`door.controller.ts:72`), so no new mechanism is needed. With the code off, the session starts at consent, so the licence number appears at the same moment the document does.
  * Put the question to the founder (question 1 below).
  * Tests: with the code on and no cookie, no licence; after verify, the licence; with the code off before consent, no licence.

### Major
**M1. BR-2's "as printed" premise is false: merge values hold the representative's facts whether or not the template prints them.** *Needed for the proof.*
* **Fact (high):** `mergeValues` always writes `representative.name`, `representative.licensing_body` and `representative.licence_number` (`retainers/service.ts:397-399`). Only `conflict.disclosure` depends on the template printing it ("only a version whose template prints it holds it", :401-402).
* **What breaks:** a firm whose template leaves out `{representative.licence_number}` would still have it shown on the door (made worse by B1). The words "what the document prints" in BR-2 and in Q1 mislead the Lead and the founder.
* **Fix:** reword BR-2 to "held with the sent version (frozen at send)" and drop "as printed" from Q1. Do not claim the summary matches the printed page; the client reads the page itself in step 3. Reading the template's `placeholders` would not prove it either, because `FoRetainerTemplate` is the current template, not a per-version copy (`prisma/schema/front-office-retainers.prisma`, model at :70; whether `template_version` keeps a history: Unverified).

**M2. Fees before the code go beyond what the email shows and beyond FO-6cs's recorded answer. The draft states this nowhere.** *Needed for the proof.*
* **Facts (high):**
  * FO-6cs Q2 recorded "the door gives no document before the frame (no personal data before a session)" (`fo-6cs-client-signing/concept.md:59`).
  * The email carries no fee (`link-mail.ts:38`).
  * There is a precedent the other way: after signing, the same link answers the invoice number and amount due by the link alone (`door.ts:184-185`, FO-6j TO_PAY).
* **Judgment (medium):** the fee terms of an immigration retainer are the client's commercial data. Showing them before the code is defensible with the FO-6j precedent, but only as a decision someone takes, not one the draft makes silently. BR-5 says "no client personal data" without weighing this.
* **Fix:** name the fees explicitly in founder question 1, with the FO-6j precedent. Whatever the answer, the same gate applies to the whole summary card, so BR-1 and the tests follow the decision.

**M3. Part B cannot draw the board's firm header without touching the shared Studio frame, and the touch list does not say how.** *Needed for the proof* (part B).
* **Fact (high):** `/link` renders inside `@/components/frame`'s `Frame area="outside"` (`web/src/runtime/link-page.tsx:16, 61-67`). That frame carries the app's name, the stand-in control and Sign out. The draft board's frame 5 shows the firm's header as the page header. The part B touch list names only `link-page.tsx`.
* **Two options, neither stated:**
  * Edit `components/frame.tsx`: shared by every page, outside the touch list, and in the area IR-1's demo-recording mode changes.
  * A second header inside the page body, which gives two headers.
* **Fact (medium):** the audit's screen 9 was filmed through the Studio's simulated client, not `/link` (audit s9 f1). The `/link` brand is seen in the demo only once IR-1 points the demo at the real link door.
* **Fix:** in part B's own concept update (it waits on #5534 anyway), pick one:
  * (a) the firm's header inside the page body, under the Frame, with no `frame.tsx` change. This is the smallest.
  * (b) wait for IR-1 and agree the header with its owner.

  Name `IR-1` as part B's second dependency.

### Minor
**m1. BR-8's wording against the facts.** *Needed for the proof.*
* **Facts (high):**
  * The draft says "the state gains no firm id or key field", yet every image link carries the key (`image-setting.ts:31-32`).
  * The token already carries the firm id in hex (`door.ts:44`, `:83`).
  * The key is also in every branded email (`branding.ts:88`, `images.ts:58`) and in the public branding read's address.
* **Judgment (high):** nothing new leaks. The unknown-link 404 gets no brand, so FO-6cs BR-7 (no firm) holds.
* **Fix:** reword BR-8 to "the key appears only inside image links, as in the firm's emails; the unknown link gets no brand". Test the 404 body for no `brand` and no `/api/public/firms/` path.

**m2. Firm status.** *Needed for the proof.*
* **Fact (high):** the door opens for a firm of any status (`door.ts:80-87`). The image route answers only ACTIVE or TRIAL firms (`images.ts:85`).
* **What breaks:** a suspended firm's door would link images that 404. `BrandImage` hides a failed image (`booking-public/brand.tsx:70-74`), so the page stays clean.
* **Fix:** `publicBrandOf` takes `{ id, key, operatingName }` and must not call `publicFirm` (it calls `enterFirm` and checks status). Add one test line: a non-active firm's door shows no broken image.

**m3. Two sources for the fees.** *Needed for the proof.*
* **Fact (high):** the draft takes the representative from `merge_values` and the fees from `fo_retainer_fee_row`, with totals worked out again. The document was rendered from `merge_values.fees` and `"fees.total"` (`service.ts:400-401, 417-420`).
* **Fix:** take both from `merge_values` (one write-once source, already in the version's words). Otherwise, have the test assert that the two agree.

**m4. Cost per poll.** *Needed for the proof.*
* **Fact (high):** the page re-reads the state every 5 s while signing (FO-6cs §4). Each answer would now also read six settings, the firm key, the version and the fee rows.
* **Judgment (low risk, D15):** fine on Sample data. A cheaper way needs no server change: the page keeps the brand and summary from its first answer.

**m5. The step indicator is outside the row.** *Not built.*
* The row's text and its Done when name the logo, colour and summary. The stepper is audit s7 f3 ("small").
* **Fix:** the Lead either names it in IR-7's row or drops it from this PR.

**m6. Brief lines missing.** *Needed for the proof.*
* The second-track brief asks for a `Mutation: <rule removed> -> <test> fails` line (LR-138). The Definition of ready has none.
* The door's public answer widens what an unauthenticated route returns, so name a breaker run ("Breaker only for … a permission change").
* **Fix:** add both lines.

**m7. The footer copy is a dead end.** *Needed for the proof.*
* "Questions? Contact <firm>." gives no way to contact the firm.
* **Fix:** use the door's existing words, "Reply to <firm>'s email." (`door.ts:136`).

## What is sound
* **No migration, verified:**
  * `fo_signature_request.document_version_id` exists (`prisma/schema/front-office-signing.prisma:65`).
  * Versions keep `merge_values` and their fee rows write-once (`front-office-retainers.prisma:145-186`).
  * The settings and image links exist.
  * The touch list avoids `prisma/**`, `deploy/**`, `platform/identity/**` (it imports `problem` from there and edits nothing), billing, Stripe, `person-link*.ts` and `case-firm-door.ts`.
* **Part A is independent of R1.3:** `door.ts` imports nothing from person-link (`door.ts:28-39`), and neither does `public-sign/*`. The row's hold reason ("the signing door touches the person-link paths") does not hold for part A. Going ahead of the hold is the Lead's call; record it as such.
* **Part B touches no person-link file:** it only imports `PersonLinks.signed` and `LinkOnlyGuard`, as `case-document-door.ts:10, 41-51` already does. It finds the firm with `case.firmKey` and `firmIdByKey` (:32-33). Waiting for #5534 is still right, because `signed()` sits in the file #5534 changes.
* **The brand comes from the token's firm, never from the address** (BR-6). One shared reader serves both `publicBranding` and the door. The brand arrives with the state, so the page loads without a flash. The neutral colour and a colour that no longer passes 4.5:1 reuse `readBranding`.
* **The unknown link shows no firm and no brand; ended states show the brand and no summary.** Both keep FO-6cs BR-6 and BR-7.
* **The page count is left out rather than guessed** (AGENTS rule 4). The summary is built from the sent version, not the live staff record; the "edit the staff licence after send" test proves it.
* **Reuse:** `BrandImage`, `brandStyle`, `samePath` and `useFavicon` are reused, and the page's no-referrer meta keeps the token out of the image requests (`frame.tsx:16`).
* **Q3, reuse the public image links:** agreed, no new route.

## Back-end plan (element → record → API → rule → test)
| Element | Record | API | Rule | Test |
|---|---|---|---|---|
| `brand` on every state | `platform_setting` (colour, accent, tagline, logo, favicon, banner); `platform_firm.key`, `operating_name` | `GET /api/public/sign/:token` (`door.ts state`) via `publicBrandOf(db, base, firm)` in `platform/branding/images.ts`; `publicBranding` calls the same reader | BR-6, BR-7, m2 | `check_ir7_door_brand`: set brand → answered; colour below 4.5:1 → `#1f4e79`; no image → null; non-active firm → no broken image; rerun `check_pf13b_images`, `check_pf13_branding` |
| Unknown link | none | same, 404 | FO-6cs BR-7, BR-8 | 404 body has no `brand` and no `/api/public/firms/` path |
| `summary.sentOn`, `openUntil`, version | `fo_signature_request.sent_at`, `expires_at`, `document_version` | same, WAITING only | BR-1, BR-9 | expired → brand, no summary; consultation → `summary: null` |
| Representative name, licensing body | `fo_retainer_version.merge_values` by `document_version_id` | same, gated as founder question 1 decides | BR-2 (reworded, M1), BR-5 | edit the staff credential after send → unchanged; client name and email absent |
| Licence number | same | same, **only with a live door session** (`liveSession`, cookies passed by the controller) | B1, AG-1-31 | code on, no cookie → absent; after verify → present; code off, before consent → absent |
| Fees and totals | `merge_values.fees`, `"fees.total"` (m3) | same | BR-3, M2 | a row with no amount → "Amount not stated", "Total of the stated amounts" |
| Part B brand | `person_link` session, `case.firm_key` | new `GET /api/link/brand` (`features/case-link-brand.ts`, `LinkOnlyGuard` + `PersonLinks.signed`) | BR-10 | no session → 401 in the session's words; session → the case's firm brand; rerun `check_csd1_part3`, `check_csw2_links` |
| Web | none | `public-sign/contract.ts` (zod) | all | `check_ir7_client_brand_browser` at 375, 1024 and 1440 with axe; keyboard walk; rerun j_55, j_61, `check_fo6cs_signing_page_browser` |

## Questions for the founder (recommendation first)
1. **What may the signing page show before the client enters the emailed code?** (Team requirement AG-1-31 and FO-6-4 rule 2 against the row's "representative and licence … before Send me a code".)
   * **Recommend:** before the code, show the firm, document, version, dates, the representative's name and licensing body, and the fees (the same link already shows the invoice amount after signing, FO-6j). Show the licence number only once the client has entered the code, or has consented when the firm has the code off, exactly when the document itself opens.
   * Alternative (a): everything before the code, as drafted. This overrides AG-1-31 for the door; a forwarded link shows the licence and fees.
   * Alternative (b): the whole summary after the code. This meets every rule, but the client sees nothing before asking for a code, which is the audit's complaint.

## Lead response
(empty)

## Agreement
(empty)

## Build discoveries
(empty)
