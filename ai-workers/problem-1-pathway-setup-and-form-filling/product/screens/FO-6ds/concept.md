# FO-6ds concept: "Send for signature" on the prospect page (addendum to FO-5s r2)

**Approved by Lead 18, 24 Nov 2026 (P-223 (4), under P-628 for the founder's review), PR #3220 at 2da98958b.** This is `concept-draft.md` r2 copied unchanged apart from Lead 18's two corrections, marked "Correction (a)" and "Correction (b)". Decisions: Q1 build and merge now with the "Recorded" wording; Q2 no button on a Lost prospect, the list stays; the prospect page only for this PR, "from a client" and "from a document" stay Not built (an X-row the Lead adds; the row does not close here); the kind stays `OTHER`.

Drafter: helper agent (steps 1-7 only), 23 Nov 2026. r2 answers `challenge.md` (M1-M4, m1-m4). Board: `design/draft-send-for-signature.html` (self-contained). Source: AG-5-61 @94f12d02 (§5, §8, §10, §12), P-564; API at f6d048440. Sample values only. Legal points (e-signature validity, identity): Unconfirmed: no counsel.

## 1. Job and journey
A firm person sends any PDF from a prospect's page to one or more people on that prospect (optionally plus one firm person) for signature, then sees where each request stands and downloads the signed copy. Persona: case manager or Owner with `agent/portal:request-work`. Requirement: AG-5-61; journey J-54 W7-W9 (W9: Corporate prospect B's page offers a button named "Send for signature").
**Scope: the prospect page only (also a won prospect).** "From a client" (case side) and "from a document" (Documents file, generated letter) are **Not built**: no case-side documents read port, so FO-6d takes uploads only. Said in a one-line hint, not dead buttons.
**Who can be picked (fact):** the API offers the prospect's subject person, its primary contact and its company's live contacts (`peopleOn`). AG-5-61 §5.2's "spouse, sponsor" cannot be picked yet: a prospect has no family links (not this row's scope; no new rule here). So an Individual prospect usually has one signer; a Corporate prospect has several.

## 2. Ten layers
Job: above. Masters: none new. Links: signer ↔ prospect checked by FO-6d. Configuration: none (AG05-D1). Rules: in FO-6d's service; the screen repeats only cheap early hints. Engine: N/A. Contract: FO-6d's routes (§6), zod in `sign/contract.ts`. Screen: new. AI assist: none (AG-5-61 §4). Governance: audit by FO-6d. **Team mapping:** AG-5-61 §3 names the team's mock `src/features/esign/envelope-builder-page.tsx`; its fields map to File, Title, Who signs, Firm signer (Unverified: no `code/` capture in the cloud copy; check on the Mac).

## 3. Business rules (screen's share; the API stays the guard)
| BR | Rule | Source |
|---|---|---|
| BR-1 | "Send for signature" shows only with `agent/portal:request-work` and not on a Lost prospect (Q2); the list with `agent/prospect:show`; downloads only with `agent/document:show`. | AG-5-61 §8; routes.ts keys |
| BR-2 | Only an open PDF of at most 25 MB: the picker accepts `.pdf`, size checked on pick; the API's first-bytes, protected-PDF (`/Encrypt`) checks are final, their words on the File field. | FO-6d `checkPdf`; AG-5-61 §12; 25 MB Sample |
| BR-3 | A government form is never sent this way (`GOVERNMENT_FORM` on File). | AG-5-61 §5.6 |
| BR-4 | Signers: 1-9 people from the API's list, picked at send. A person without an email shows disabled ("No email: add an email first"); the API refuses one anyway (`SIGNER_NO_EMAIL`). Exactly one person with an email → pre-ticked. | AG-5-61 §5.2, §12; P-564 |
| BR-5 | Firm signer optional and **none by default**; only the firm's active people; signs after the clients. | AG-5-61 §5.3 |
| BR-6 | Nothing is sent until Send; Send is busy while sending; a double click makes one request. | AG-5-61 §10 (AG16-31) |
| BR-7 | Title 1-200 characters, one line, pre-filled from the file name without ".pdf", editable, trimmed. | FO-6d SEND schema |
| BR-8 | The "Signature requests" list shows every request, newest first, never hiding open ones: status in words, "n of m signed", each signer's opened/signed/declined date, expiry; "Download original" always, "Download signed copy" once Signed. Past its expiry date a live row reads "Expired on <date>" next to the pill (status stays the API's). | AG-5-61 §10 (AG16-60); J-54 W6 |
| BR-9 | A sent or signed document never moves the prospect: stage unchanged. | AG-5-61 §5.5 |
| BR-10 | Honesty until FO-6 part 4 (the public door): no word says "sent" or "emailed"; the request is "recorded"; the panel, toast and each live row say no one is emailed yet. All of it goes when part 4 lands. | FO-6d service header (no link exists) |

## 4. Layout (pattern: Dialog/wizard in a right **Panel**, TEAM-PATTERNS)
* **Prospect page:** new section **"Signature requests"** (`data-signature-requests`) under the retainer card, same card style; header title + outline button **"Send for signature"** (Convert stays the one filled button, UXL-01).
* **Panel "Send for signature"** (480-560 px, Cancel left, **Send** right, one filled button), one step: (1) BR-10 info notice; (2) **File** ("PDF, at most 25 MB"; after pick: name, size, Change); (3) **Title**; (4) **Who signs** (checkbox per person, name + role on the prospect, e.g. "Primary contact", "Company contact"; no-email rows disabled); (5) **Firm signer (optional)**, default "No firm signer", with "Signs after the clients." once chosen; (6) hint "Sending from a client's documents comes later; for now, upload the PDF."
* **List rows** (table at ≥1024, stacked cards at 375): Title · status pill (keyboard-reachable tooltip) · "n of m signed" · signers with dates · recorded date · expiry · Download original / Download signed copy. Colour never alone (UXL-14).
* **Board sample:** Corporate prospect "Sample Bakery Ltd (Sample)": primary contact "Client B (Sample)" with email, company signatory "Client C (Sample)" without email; firm person "Representative (Sample)"; file "Employment offer - Sample Worker.pdf". Individual "Client A (Sample)" for the single pre-ticked case.

## 4b. Best in class (known; uncertain marked)
* **DocuSign:** upload, recipients, Send; per-recipient status with dates. Copy that. Beat: no field placing for a plain send (AG-5-61 §13).
* **Dropbox Sign:** who signs asked up front, very short form (Unverified that it pre-fills the title).
* **Adobe Acrobat Sign:** clear "Completed" with the signed PDF and audit report to download. Copy: download on the row.
* **Clio (Manage):** e-signature from a matter's document, status on the document (Unverified: labels, flow).
* **Docketwise (immigration):** e-signature through the client portal (Unverified).
* **Ours beats them on:** signers only from people on the prospect (nothing typed twice), no-email people and protected PDFs caught before or at Send, government forms refused, the list beside the prospect.

## 4c. Screen laws (front-office; BIC §6 is case-side scope)
UXL-01 one filled button per view · UXL-03 the section owns its button · UXL-05 Cancel left, Send right · UXL-07 no ids · UXL-09 Send ≥44 px at 375 · UXL-10/11 rows stack at 375 · UXL-12 loading/empty/error · UXL-13 title trimmed · UXL-14 status in words.

## 4d. States
* **Section:** loading ("Loading signature requests…"); empty ("No documents sent for signature yet. Upload a PDF such as an offer letter for this person to sign." + button when allowed); list; load error ("Could not load the signature requests." + Try again); read-only (list, no button); 404 ("You cannot see this prospect's signature requests.").
* **Panel:** signers loading; nobody has an email (warn "No one on this prospect has an email. Add one to the person's record first."; Send disabled); sending ("Recording…", busy); errors (below); success (panel closes, toast "Recorded for signature: <title>. No one is emailed yet.", focus to the new row).
* **Errors on their field, API words as given:** FILE_REQUIRED "Choose a PDF to send." · FILE_TOO_LARGE "This file is too large: at most 25 MB." · NOT_PDF "This file is not a PDF. Only a PDF can be sent for signature." · PDF_PROTECTED "This PDF is protected. Upload an open copy." · GOVERNMENT_FORM "Government forms are not sent for signature this way. The client signs the form itself on paper or in the government's portal." (Correction (b): the API's full words, `checkPdf` in `api/src/front-office/signing/any-document/service.ts`) · SIGNERS_REQUIRED "Pick at least one person to sign." · TOO_MANY_SIGNERS "At most 9 people sign one document." · SIGNER_NOT_ON_PROSPECT "Each signer must be a person on this prospect." (list reloads) · SIGNER_NO_EMAIL "<name> has no email address. Add an email first." (list reloads) · FIRM_SIGNER_NOT_IN_FIRM "The firm signer must be an active person of your firm." (select reloads) · 403 "You cannot send documents for signature. Ask your firm's Owner or Admin." · 5xx "Could not send. Nothing was sent; please try again." · **no answer (network)** "We could not confirm the send. Check the list below before sending again." (panel stays, list reloads) · download 410 "This download link has expired. Try again."

## 5. Copy
Button "Send for signature" · panel description "For <prospect>. Nothing is recorded until you click Send." · BR-10 notice "Signing emails are not switched on yet: the request is recorded, but no one is emailed until the client signing page is live." · pill words and tooltips: SENT "Recorded" / "Recorded. No one is emailed until the client signing page is live." (after part 4: "Sent" / "Waiting for the signers to open it.") · VIEWED "Viewed" / "Opened, not signed yet." · CLIENT_SIGNED with a firm signer "Client signed" / "The clients signed; the firm signer signs next."; without one "Signed, being filed" / "Everyone signed; the signed copy is being filed." · SIGNED "Signed" / "Everyone signed. The signed copy is filed on each signer." · DECLINED "Declined" / "A signer declined. Send a new request if needed." · EXPIRED "Expired" / "Not signed in time (14 days, Sample)." · CANCELLED "Cancelled" / "It can no longer be signed."

## 6. Contract and tests (`tests/check_fo6ds_send_browser.ts`, isolated copy, never :4400)
Routes: `GET /api/front-office/prospects/:id/signers` · `POST /api/front-office/signature-requests` (multipart) · `GET /api/front-office/signature-requests?prospectId=` · `POST /api/front-office/signature-requests/:id/download-link` {file} → {url, expiresAt}. Zod: `Signers`, `SignatureRequest`, `SignatureRequests` in `web/src/modules/front-office/sign/contract.ts`.
| BR | Pass | Fail |
|---|---|---|
| 1 | Owner sees the button; Read only sees list + downloads, no button; Billing sees list, no downloads | role without `request-work` → no button, POST 403; Lost prospect → no button, list kept |
| 2 | a 1-page PDF records a row | a .docx renamed .pdf → NOT_PDF words on File; an `/Encrypt` sample PDF → PDF_PROTECTED words on File; no row |
| 3 | an ordinary PDF records | "IMM5257 sample.pdf" → government-form words on File |
| 4 | Corporate prospect: Client B ticked → "0 of 1 signed"; Individual Client A pre-ticked | Client C (no email) disabled; a forced POST with C's id → SIGNER_NO_EMAIL; none ticked → "Pick at least one person to sign." |
| 5 | default sends 0 FIRM signers (db) | a firm person made inactive meanwhile → firm-signer error on the select |
| 6 | one click → one request | double click → still one `fo_signature_request` row |
| 7 | title pre-filled from file name | emptied title → "Enter a title." (client); 201 characters refused |
| 8 | signed request (fake adapter) shows "Signed" + signed copy whose sha256 = `sealedSha256` | an open request is never hidden after a newer one; a row past expiry reads "Expired on <date>" |
| 9 | stage unchanged in db after send and after signed | n/a (the stage-change assertion is the fail) |
| 10 | toast, pill and notice say "Recorded…"; no pill, toast or row reads "Sent" or claims an email went out; the notice and tooltips say no one is emailed (Correction (a)) | the notice and "Recorded" go once FO-6 part 4 flags the door live (later test) |
| M4 | abort the response after the server answers (Playwright route) → "We could not confirm the send…", list shows exactly one row | a 500 → "Nothing was sent", no row |

**Correction (b), what the API checks (read in `isGovernmentForm`, called by `checkPdf`, at origin/main f0bc60179):** any one of: an IMM or IRM form number in the file name or the title (`/(?:^|[^a-z])(?:IMM|IRM)[\s_-]?\d{4}/i`, so "IMM5257 sample.pdf" is refused by its name alone); `/NeedsRendering` or `/XFA` in the raw bytes; `/AcroForm` with `/UR3`; `/XFA` inside a deflated stream. The test's sample is named by a file name because that is the signal the API checks first; the government-form check runs before the protected-PDF check. A check of the file, not a guarantee (Unconfirmed: no immigration expert).

Plus: keyboard only (Tab, Enter, Space ticks, Send, focus to the new row; Esc closes); axe-core clean on page and open panel; 375/1024/1440 no sideways scroll, Send ≥44 px at 375; J-54 W9 passes.

## 6b. Capability vs scaffolding
Capability, Needed for the proof: button, panel, upload, signer pick, firm signer, Send, list, downloads. Scaffolding: BR-10 words (go with FO-6 part 4). **Not built:** Send from a client's case page, a Documents file, a generated letter; remind, void, signed offline for OTHER; an expiry sweep for OTHER (FO-6); spouse/sponsor signers (no family links); organisation signatory and stored signature (X-15); field placement; signer email shown in the picker (API gives `hasEmail` only).

## 7. Questions (recommendation first)
1. **Ship before the door?** Recommend: build and merge now with the BR-10 words (J-54 W9 needs the button; the request is real). Alternative: hold until FO-6 part 4.
2. **Lost prospects:** Recommend: hide the button on Lost, keep the list, as the page's other actions and the retainer card do. Alternative: show on every stage (AG-5-61 sets no limit; the API allows it).

## Definition of ready
Acceptance test: `tests/check_fo6ds_send_browser.ts` (§6) plus J-54 W9 on `pr3044`. Row text: BACKLOG FO-6ds, scoped to the prospect page (other entry points Not built). Decisions: questions 1-2 answered; challenge answered in its Lead response; tech lead approval (P-223 (4)).

## Addendum r154 (approved by Lead 39 on #3220, 6 Dec 10:41 UTC, under P-223 (4); confirmed by Lead 42; answers: Q1 (a), Q2 split, Q3 FO-5s closes with part 1)
Copied unchanged from `concept-addendum-r154-draft.md` r2 (Lead 39's answer 5), its own headings one level down.

## FO-6ds addendum r154 (draft): finishing R1.54 by screens — Sign for the firm, Signed copy, honest words

**Status: DRAFT for the tech lead (Lead 39), P-931 Track T, 6 Dec 2026. Design only: no app code.** Continues PR #3220 (concept r2, challenge, board; approved by Lead 18 on 24 Nov, built as #3367, `concept.md` on main) without redoing it. This addendum adds only what R1.54 still lacks by screens, measured on main 2a48711c3. Drafter: cloud lane (Opus 5.5 medium), steps 1-7 of skill screen-concept. Board: `design/addendum-r154-board.html` (self-contained). **r2 (same day) answers `challenge-addendum-r154.md`:** M1 (the gap between the firm's signature and Signed), M2 (S4 under its own guard; PR 1 hides the firm-signer option), m1-m3, m5-m7; m4 accepted as is. Sample values only. Legal points (consent to sign electronically, evidence): Unconfirmed: no counsel.

### 1. Job and journey
After the client signs, **the retainer's representative countersigns from the retainer page**, and anyone who may download the retainer **opens the signed copy and its evidence from the prospect's retainer card**; staff screens stop saying "no one is emailed" now that the door emails a link. Persona: the representative (Owner or RCIC on the retainer); case manager reading the prospect. Requirement: R1.54 "Signing in the vendor's sandbox (no priced call) returns the signed file and its evidence, stored on the person; any uploaded PDF can be sent for signature"; AG-5-20, AG-5-25 (consent once), AG-5-61 §5.3 (firm signer last), §10.
**Gaps this closes (facts, main 2a48711c3):**
* **G1 = QA-888 (Major, Open):** "The representative cannot countersign by screens." `POST /api/front-office/retainers/:id/firm-signing-link` exists (`api/src/front-office/signing/routes.ts:32`); no file under `web/src` calls it; qa signed W3 by API (`qa/reports/2026-12-06-capability-r154-boldsign.md` W3).
* **G2 = R1.54 W6 / row FO-5s:** the card has no "Signed copy". `POST retainers/:id/download-link` already answers `file: "signed" | "evidence"` (#3536, `retainers/e-signed-files.ts`); only the button is missing.
* **G3 = stale BR-10 (new finding):** `sign/contract.ts:24,29` and `signature-requests.tsx:6,55,172` still say "Recorded … no one is emailed until the client signing page is live". FO-6 part 4 and FO-6cs are on main and the door emails each client signer (`signing/link-mail.ts` `sendPleaseSign`; qa W7 "signed by their emailed link"). r2's BR-10 said "All of it goes when part 4 lands"; it did not go. The screen now says the opposite of what happens.
* **G4 = firm signer on an uploaded document cannot sign (new finding, Major):** FO-6ds's panel offers "Firm signer (optional)" and FO-6d writes a FIRM signer (`any-document/service.ts:138`), but the only firm link route is RETAINER-only (`firm-link.ts`, `documentKind: "RETAINER"`). An OTHER request with a firm signer stops at "Client signed" for ever: the firm signer's token is made and dropped (`any-document/service.ts:138`), the door opens client tokens only (`door.ts:86`), completion refuses a firm signature without consent (`completion.ts:89`), and no expiry sweep covers OTHER requests (challenge M2). The trap is live today. See Q1.
**Not here:** "from a client" / "from a document" entry points (Lead 18: an X-row, still Not built); FO-6v's adapter and the j_54 BoldSign mode (FO-6jb, runtime); no new vendor work.

### 2. Ten layers
Job above. Masters: none. Links: none new. Configuration: none. Rules: all in FO-6 part 4c (`firmSigningLink`) and #3536; the screen words their refusals. Engine: N/A. Contract: existing routes only for S1-S3 (§6); S4 needs one route (Q1). Screen: three changes to existing screens (retainer page, retainer card, signature-requests section). AI: none. Governance: audit by the API (`signing.consent_recorded`, signing events). **Team mapping:** the team's retainer card and envelope page are not in the cloud copy (Unverified; `code/` is Mac-only).

### 3. Business rules (screen's share; the API stays the guard)
| BR | Rule | Source |
|---|---|---|
| A-1 | "Sign for the firm" shows on the retainer page only when status is Client signed **and** the viewer is the retainer's representative (`representativeStaffId === me.staffId`) **and** the FIRM signer's `signedAt` in `GET retainers/:id/signing` is empty (M1); anyone else sees "Waiting for <representative> to sign for the firm."; once the firm signer's `signedAt` is set and status is still Client signed, everyone sees "<Representative> signed. Filing the signed copy…" (no button). | firm-link.ts 403 NOT_THE_REPRESENTATIVE; STATUS.CLIENT_SIGNED tip |
| A-2 | Consent before the frame: one unticked checkbox with the door's own words `I agree to sign this agreement electronically.` (`CONSENT_TEXT`, version `sign-electronically-v1`), pinned in `retainers/contract.ts` beside the version (no staff route returns the words, m1); the button stays disabled until ticked; consent is recorded once by the API (asked again after Cancel is harmless, m4). | door.ts:43; AG-5-20, AG-5-25 |
| A-3 | The frame is the provider's embedded link (stand-in page on a copy, BoldSign on the Mac), with the title "Signing page", its own loading line "Loading the signing page…" until the frame's load event (BoldSign ~15 s, QA-880, m5), a "Open the signing page in a new tab" fallback, and a fresh link asked 30 s before `expiresAt` only while the frame has not loaded (a swap mid-signing is Unverified on BoldSign, m5; the Mac check answers it). | sign-page.tsx:234-270 |
| A-4 | The page re-reads `GET retainers/:id/signing` every 10 s while the frame is open (backing off on failure, max 60 s) and closes the frame as soon as the FIRM signer's `signedAt` is set, with "You signed. Filing the signed copy…" (BoldSign's own "you will receive an email" line is false here, QA-880, so the frame is not left open, M1), then "Signed. The signed copy is filed on <client>." on SIGNED | FO-6cs POLL_MS; webhook applies SIGNED |
| A-5 | Every refusal in words on the page, never a dead button: 403 NOT_THE_REPRESENTATIVE, 409 CLIENTS_FIRST, SIGNED_ALREADY, NO_LIVE_REQUEST, CHANGED (re-read), CONSENT_CHANGED (409) and a stale `consentTextVersion` (422 field error from the body check, m1) both say "The consent wording changed. Open the agreement again to read it." and reload, LINK_ENDED, LINK_LOST (no "Send it again" on Client signed: it points to Withdraw or Signed offline, which the page already has, m2). | firm-link.ts; routes.ts:17 |
| B-1 | "Signed copy" and "Evidence" show on the card and the retainer page only when status is Signed **and** `GET retainers/:id/signing` returns `evidence` non-null **and** the viewer has `agent/retainer:download`. Signed on paper keeps its own existing download; no e-signed buttons there. | e-signed-files.ts (NO_E_SIGNED_COPY); R_KEY.download |
| B-2 | Each opens through a short-lived link (`POST retainers/:id/download-link {file}` → `GET files/:token`), fetched with the staff token and saved as a blob, as `retainer-page.tsx:83-89` does (m3); 409 and 410 with the API's own words ("This agreement has no electronically signed copy here." / the files route's expired words, read from `retainers/routes.ts` at build, m3). The sha256 stays off screen (it is in Evidence and the person's documents). | #3536; BR-15 pattern |
| C-1 | Staff words follow what the door does: SENT "Sent" / "Waiting for the signers to open the emailed link."; the BR-10 notice and "No one is emailed yet" go; the row reads "Sent <date>". If the copy runs without a MailPort, the API logs it; the screen does not guess. | r2 §5 "after part 4" words; link-mail.ts |
| D-0 | PR 1 hides "Firm signer (optional)" in the Send panel (the API still accepts it; no request with one can be finished today, M2). | G4 |
| D-1 | PR 2 (Q1 a): an uploaded document's FIRM signer signs from its row through a new route under the uploaded-document routes' own keys (`agent/prospect:show` + own-or-all), whose guard is: caller = that request's FIRM signer, every client signed, consent once with one audit line; the Send panel's firm-signer list offers only active staff who can see the prospect; then D-0 is undone. Not a reuse of the retainer guard (it is tied to the representative, M2). | AG-5-61 §5.3; G4; challenge M2 |

### 4. Layout (patterns already on main; no new pattern)
* **S1 Retainer page, Client signed (representative):** a card "Sign for the firm" under the header notices, above Agreement: line "<Client> signed on <date>. You sign last, as the representative."; checkbox (A-2); one filled button **Sign for the firm** (the page's only filled button in this state; UXL-01). On click the card becomes the frame (A-3), with "Cancel" (ghost) to close the frame without signing. Non-representative: the same card, text only (A-1).
* **S2 Retainer card on the prospect, Signed:** status pill "Signed", line "Signed by <client> and <representative> on <date>.", then two link buttons **Signed copy** · **Evidence**, beside "Open the retainer". Retainer page, Signed: the same two in the "has already signed" notice's action slot.
* **S3 Signature requests section:** words only (C-1), and D-0 (the firm-signer select hidden) in PR 1; layout otherwise unchanged.
* **S4 (Q1 yes):** on a row in Client signed whose firm signer is the viewer, link button **Sign for the firm** opens a right Panel with A-2 and the frame; others read "<name> (firm): signs next".
* Widths 375/1024/1440: the frame is full width of the card, `h-[70vh] min-h-96`; at 375 the two buttons stack.

### 4b. Best in class (known; uncertain marked)
* **DocuSign:** "Sign now" for the sender when they are the next signer, inside the same session; the completed envelope shows "Download" with "Combined" and "Certificate of completion". Copy both: S1 inline signing, S2 Signed copy + Evidence.
* **Adobe Acrobat Sign:** "Audit report" next to the signed PDF on the agreement. Copy: Evidence named plainly.
* **Clio Manage (Clio's e-signature):** status on the matter's document; the firm's own countersign happens in the vendor's emails (Unverified). Beat: the representative never leaves our page and never gets a vendor email (FO-6v condition: vendor emails off).
* **Ours beats them on:** only the right person sees the button; consent once, with the same words the client saw; clients-first enforced before the frame; the card shows the copy where the prospect is worked.

### 4c. Screen laws (front office; BIC §6 is case-side scope)
UXL-01 one filled button (Sign for the firm) · UXL-03 the card owns its button · UXL-05 Cancel left (labels to be re-checked against EXPERIENCE.md at build, m7) · UXL-07 no ids or hashes · UXL-09 ≥44 px at 375 · UXL-12 loading/empty/error per card · UXL-14 status in words · frame has a title (FO-6v row).

### 4d. States
S1: hidden (not Client signed) · waiting (non-representative) · firm signed, filing ("<Representative> signed. Filing the signed copy…", M1) · ready (unticked, disabled button) · opening ("Opening the signing page…", busy) · frame · renewing (silent) · signed (success notice, card gone, S2 appears) · refusal (A-5 words, danger notice; CHANGED/CONSENT_CHANGED re-read the retainer) · lost connection ("We could not open the signing page. Try again.").
S2: hidden · ready · downloading (busy on the pressed button) · 409 "This agreement has no electronically signed copy here." · 410 "This download link has expired. Try again." · network "Could not download the file. Please try again." (existing words).

### 5. Copy
Card title "Sign for the firm" · line "<Client> signed on <date>. You sign last, as the representative." · checkbox "I agree to sign this agreement electronically." · button "Sign for the firm" · waiting "Waiting for <representative> to sign for the firm." · signed notice "Signed. The signed copy is filed on <client>." · S2 "Signed copy" (aria "Download the signed copy of <client>'s retainer") · "Evidence" (aria "Download the signing evidence (audit trail) of <client>'s retainer"), tooltip "Who signed, when and how, from the signing provider." · S3 pill SENT "Sent" / "Waiting for the signers to open the emailed link."; row "Sent <date>"; toast "Sent for signature: <title>." Refusals: the API's words as given (§3 A-5).

### 6. Contract and tests
Routes (all on main): `GET /api/front-office/retainers/:id/signing` · `POST /api/front-office/retainers/:id/firm-signing-link` {consent:true, consentTextVersion} → {url, expiresAt} · `POST /api/front-office/retainers/:id/download-link` {file:"signed"|"evidence"} → {url} · `GET /api/front-office/files/:token`. S4 (Q1): new `POST /api/front-office/signature-requests/:id/firm-signing-link`, same body and answers, reusing `firmSigningLink`'s checks with `documentKind: "OTHER"`. Zod: `SigningState` in `retainers/contract.ts`.
Tests (`tests/check_fo6ds_r154_browser.ts`, isolated copy on the stand-in, never :4400; j_54 W3, W6):
| BR | Pass | Fail |
|---|---|---|
| A-1 | the representative sees the card on Client signed | another Owner sees the waiting line, no button; Sent shows no card |
| A-2 | ticking enables the button; the API records consent once (one audit line after two opens) | unticked → disabled; a stale version → CONSENT_CHANGED words, words re-read |
| A-3/A-4 | the stand-in page loads in the frame titled "Signing page"; signing there closes the frame with "You signed. Filing…", then Signed and S2; a reload between the two shows no button (M1) | the frame link ended → LINK_ENDED words, no frame |
| A-5 | — | CLIENTS_FIRST forced by API on Sent → words, no frame |
| B-1/B-2 | after signing, the card's Signed copy downloads a PDF whose sha256 equals `evidence.sealedSha256`; Evidence equals `auditSha256` | before signing no buttons; signed on paper no e-signed buttons; firm B's user → 404 |
| C-1 | after Send the row reads "Sent", the toast "Sent for signature"; `check_fo6ds_send_browser.ts`'s BR-10 assertions flip in the same PR (m6) | no text on the section matches /no one is emailed|Recorded/ |
| D-0 | the Send panel shows no firm-signer select | — |
| D-1 | (Q1) the firm signer signs an uploaded PDF; the row turns Signed | a non-firm-signer gets no button; POST 403 |
Keyboard only through S1 and S2; axe-core clean at 375, 1024, 1440.

### 6b. Capability or scaffolding
S1, S2, S3: capability, *Needed for the proof* (R1.54 W3 and W6 by screens; QA-888). S4: capability, *Needed for the proof* of "any uploaded PDF can be sent for signature" only when a firm signer is chosen; otherwise hide the option (Q1 alternative). The stand-in page is scaffolding standing for BoldSign on copies (FO-6v on the Mac), as on main.

### 7. Questions for the tech lead (≤3, recommendation first)
1. **G4, the firm signer on uploaded documents:** (a) **recommended (challenge agrees):** PR 1 hides the option now (D-0, closes the live trap), PR 2 adds S4 under D-1's own guard and brings it back; (b) hide it and add nothing (drops AG-5-61 §5.3, already shipped).
2. **Split:** **recommended:** PR 1 = S1 + S2 + S3 (web only, existing routes, closes QA-888 and FO-5s's W6); PR 2 = S4 (Q1). Alternative: one PR (larger, mixes API and web).
3. **Row ownership:** S2 is row FO-5s's job and S1 is QA-888 (named FO-6ds's by Lead 33). **Recommended:** build S1-S3 under FO-6ds as one PR that also closes FO-5s (named in the PR), so the retainer card is touched once. Alternative: FO-5s separately after.

### 8. Definition of ready
Acceptance: j_54 W3 and W6 pass by screens on the branch's isolated copy (stand-in), plus `tests/check_fo6ds_r154_browser.ts`. Row text: brief `design/briefs/FO-6ds-r154.md`. Decisions: Q1-Q3 answered by the Lead (P-223 (4)) after `challenge-addendum-r154.md`. Waits on #5288 (merged 6 Dec 09:49 UTC) and #5038 (open, draft).
