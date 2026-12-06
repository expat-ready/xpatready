# FO-6ds addendum r154 (draft): finishing R1.54 by screens — Sign for the firm, Signed copy, honest words

**Status: DRAFT for the tech lead (Lead 39), P-931 Track T, 6 Dec 2026. Design only: no app code.** Continues PR #3220 (concept r2, challenge, board; approved by Lead 18 on 24 Nov, built as #3367, `concept.md` on main) without redoing it. This addendum adds only what R1.54 still lacks by screens, measured on main 2a48711c3. Drafter: cloud lane (Opus 5.5 medium), steps 1-7 of skill screen-concept. Board: `design/addendum-r154-board.html` (self-contained). Sample values only. Legal points (consent to sign electronically, evidence): Unconfirmed: no counsel.

## 1. Job and journey
After the client signs, **the retainer's representative countersigns from the retainer page**, and anyone who may download the retainer **opens the signed copy and its evidence from the prospect's retainer card**; staff screens stop saying "no one is emailed" now that the door emails a link. Persona: the representative (Owner or RCIC on the retainer); case manager reading the prospect. Requirement: R1.54 "Signing in the vendor's sandbox (no priced call) returns the signed file and its evidence, stored on the person; any uploaded PDF can be sent for signature"; AG-5-20, AG-5-25 (consent once), AG-5-61 §5.3 (firm signer last), §10.
**Gaps this closes (facts, main 2a48711c3):**
* **G1 = QA-888 (Major, Open):** "The representative cannot countersign by screens." `POST /api/front-office/retainers/:id/firm-signing-link` exists (`api/src/front-office/signing/routes.ts:32`); no file under `web/src` calls it; qa signed W3 by API (`qa/reports/2026-12-06-capability-r154-boldsign.md` W3).
* **G2 = R1.54 W6 / row FO-5s:** the card has no "Signed copy". `POST retainers/:id/download-link` already answers `file: "signed" | "evidence"` (#3536, `retainers/e-signed-files.ts`); only the button is missing.
* **G3 = stale BR-10 (new finding):** `sign/contract.ts:24,29` and `signature-requests.tsx:6,55,172` still say "Recorded … no one is emailed until the client signing page is live". FO-6 part 4 and FO-6cs are on main and the door emails each client signer (`signing/link-mail.ts` `sendPleaseSign`; qa W7 "signed by their emailed link"). r2's BR-10 said "All of it goes when part 4 lands"; it did not go. The screen now says the opposite of what happens.
* **G4 = firm signer on an uploaded document cannot sign (new finding, Major):** FO-6ds's panel offers "Firm signer (optional)" and FO-6d writes a FIRM signer (`any-document/service.ts:138`), but the only firm link route is RETAINER-only (`firm-link.ts`, `documentKind: "RETAINER"`). An OTHER request with a firm signer stops at "Client signed" for ever, until it expires. See Q1.
**Not here:** "from a client" / "from a document" entry points (Lead 18: an X-row, still Not built); FO-6v's adapter and the j_54 BoldSign mode (FO-6jb, runtime); no new vendor work.

## 2. Ten layers
Job above. Masters: none. Links: none new. Configuration: none. Rules: all in FO-6 part 4c (`firmSigningLink`) and #3536; the screen words their refusals. Engine: N/A. Contract: existing routes only for S1-S3 (§6); S4 needs one route (Q1). Screen: three changes to existing screens (retainer page, retainer card, signature-requests section). AI: none. Governance: audit by the API (`signing.consent_recorded`, signing events). **Team mapping:** the team's retainer card and envelope page are not in the cloud copy (Unverified; `code/` is Mac-only).

## 3. Business rules (screen's share; the API stays the guard)
| BR | Rule | Source |
|---|---|---|
| A-1 | "Sign for the firm" shows on the retainer page only when status is Client signed **and** the viewer is the retainer's representative (`representativeStaffId === me.staffId`); anyone else sees "Waiting for <representative> to sign for the firm." | firm-link.ts 403 NOT_THE_REPRESENTATIVE; STATUS.CLIENT_SIGNED tip |
| A-2 | Consent before the frame: one unticked checkbox with the door's own words `I agree to sign this agreement electronically.` (`CONSENT_TEXT`, version `sign-electronically-v1`); the button stays disabled until ticked; consent is recorded once by the API. | door.ts:43; AG-5-20, AG-5-25 |
| A-3 | The frame is the provider's embedded link (stand-in page on a copy, BoldSign on the Mac), with the title "Signing page", a "Open the signing page in a new tab" fallback, and a fresh link asked 30 s before `expiresAt`, as FO-6cs's FrameStep does. | sign-page.tsx:234-270 |
| A-4 | The page re-reads `GET retainers/:id/signing` every 10 s while the frame is open (backing off on failure, max 60 s) and closes the frame on SIGNED with "Signed. The signed copy is filed on <client>." | FO-6cs POLL_MS; webhook applies SIGNED |
| A-5 | Every refusal in words on the page, never a dead button: 403 NOT_THE_REPRESENTATIVE, 409 CLIENTS_FIRST, SIGNED_ALREADY, NO_LIVE_REQUEST, CHANGED (re-read), CONSENT_CHANGED (re-read the words), LINK_ENDED, LINK_LOST (with "Send it again" only if the viewer may send). | firm-link.ts |
| B-1 | "Signed copy" and "Evidence" show on the card and the retainer page only when status is Signed **and** `GET retainers/:id/signing` returns `evidence` non-null **and** the viewer has `agent/retainer:download`. Signed on paper keeps its own existing download; no e-signed buttons there. | e-signed-files.ts (NO_E_SIGNED_COPY); R_KEY.download |
| B-2 | Each opens through a short-lived link (`POST retainers/:id/download-link {file}` → `GET files/:token`), downloaded as a file; 409 and 410 in words. The sha256 stays off screen (it is in Evidence and the person's documents). | #3536; BR-15 pattern |
| C-1 | Staff words follow what the door does: SENT "Sent" / "Waiting for the signers to open the emailed link."; the BR-10 notice and "No one is emailed yet" go; the row reads "Sent <date>". If the copy runs without a MailPort, the API logs it; the screen does not guess. | r2 §5 "after part 4" words; link-mail.ts |
| D-1 | An uploaded document with a firm signer is signable by that firm signer from its row (Q1, recommended), with A-2..A-5 unchanged. | AG-5-61 §5.3; G4 |

## 4. Layout (patterns already on main; no new pattern)
* **S1 Retainer page, Client signed (representative):** a card "Sign for the firm" under the header notices, above Agreement: line "<Client> signed on <date>. You sign last, as the representative."; checkbox (A-2); one filled button **Sign for the firm** (the page's only filled button in this state; UXL-01). On click the card becomes the frame (A-3), with "Cancel" (ghost) to close the frame without signing. Non-representative: the same card, text only (A-1).
* **S2 Retainer card on the prospect, Signed:** status pill "Signed", line "Signed by <client> and <representative> on <date>.", then two link buttons **Signed copy** · **Evidence**, beside "Open the retainer". Retainer page, Signed: the same two in the "has already signed" notice's action slot.
* **S3 Signature requests section:** words only (C-1); layout unchanged.
* **S4 (Q1 yes):** on a row in Client signed whose firm signer is the viewer, link button **Sign for the firm** opens a right Panel with A-2 and the frame; others read "<name> (firm): signs next".
* Widths 375/1024/1440: the frame is full width of the card, `h-[70vh] min-h-96`; at 375 the two buttons stack.

## 4b. Best in class (known; uncertain marked)
* **DocuSign:** "Sign now" for the sender when they are the next signer, inside the same session; the completed envelope shows "Download" with "Combined" and "Certificate of completion". Copy both: S1 inline signing, S2 Signed copy + Evidence.
* **Adobe Acrobat Sign:** "Audit report" next to the signed PDF on the agreement. Copy: Evidence named plainly.
* **Clio Manage (Clio's e-signature):** status on the matter's document; the firm's own countersign happens in the vendor's emails (Unverified). Beat: the representative never leaves our page and never gets a vendor email (FO-6v condition: vendor emails off).
* **Ours beats them on:** only the right person sees the button; consent once, with the same words the client saw; clients-first enforced before the frame; the card shows the copy where the prospect is worked.

## 4c. Screen laws (front office; BIC §6 is case-side scope)
UXL-01 one filled button (Sign for the firm) · UXL-03 the card owns its button · UXL-05 Cancel left · UXL-07 no ids or hashes · UXL-09 ≥44 px at 375 · UXL-12 loading/empty/error per card · UXL-14 status in words · frame has a title (FO-6v row).

## 4d. States
S1: hidden (not Client signed) · waiting (non-representative) · ready (unticked, disabled button) · opening ("Opening the signing page…", busy) · frame · renewing (silent) · signed (success notice, card gone, S2 appears) · refusal (A-5 words, danger notice; CHANGED/CONSENT_CHANGED re-read the retainer) · lost connection ("We could not open the signing page. Try again.").
S2: hidden · ready · downloading (busy on the pressed button) · 409 "This agreement has no electronically signed copy here." · 410 "This download link has expired. Try again." · network "Could not download the file. Please try again." (existing words).

## 5. Copy
Card title "Sign for the firm" · line "<Client> signed on <date>. You sign last, as the representative." · checkbox "I agree to sign this agreement electronically." · button "Sign for the firm" · waiting "Waiting for <representative> to sign for the firm." · signed notice "Signed. The signed copy is filed on <client>." · S2 "Signed copy" (aria "Download the signed copy of <client>'s retainer") · "Evidence" (aria "Download the signing evidence (audit trail) of <client>'s retainer"), tooltip "Who signed, when and how, from the signing provider." · S3 pill SENT "Sent" / "Waiting for the signers to open the emailed link."; row "Sent <date>"; toast "Sent for signature: <title>." Refusals: the API's words as given (§3 A-5).

## 6. Contract and tests
Routes (all on main): `GET /api/front-office/retainers/:id/signing` · `POST /api/front-office/retainers/:id/firm-signing-link` {consent:true, consentTextVersion} → {url, expiresAt} · `POST /api/front-office/retainers/:id/download-link` {file:"signed"|"evidence"} → {url} · `GET /api/front-office/files/:token`. S4 (Q1): new `POST /api/front-office/signature-requests/:id/firm-signing-link`, same body and answers, reusing `firmSigningLink`'s checks with `documentKind: "OTHER"`. Zod: `SigningState` in `retainers/contract.ts`.
Tests (`tests/check_fo6ds_r154_browser.ts`, isolated copy on the stand-in, never :4400; j_54 W3, W6):
| BR | Pass | Fail |
|---|---|---|
| A-1 | the representative sees the card on Client signed | another Owner sees the waiting line, no button; Sent shows no card |
| A-2 | ticking enables the button; the API records consent once (one audit line after two opens) | unticked → disabled; a stale version → CONSENT_CHANGED words, words re-read |
| A-3/A-4 | the stand-in page loads in the frame titled "Signing page"; signing there turns the page Signed and shows S2 | the frame link ended → LINK_ENDED words, no frame |
| A-5 | — | CLIENTS_FIRST forced by API on Sent → words, no frame |
| B-1/B-2 | after signing, the card's Signed copy downloads a PDF whose sha256 equals `evidence.sealedSha256`; Evidence equals `auditSha256` | before signing no buttons; signed on paper no e-signed buttons; firm B's user → 404 |
| C-1 | after Send the row reads "Sent", the toast "Sent for signature" | no text on the section matches /no one is emailed|Recorded/ |
| D-1 | (Q1) the firm signer signs an uploaded PDF; the row turns Signed | a non-firm-signer gets no button; POST 403 |
Keyboard only through S1 and S2; axe-core clean at 375, 1024, 1440.

## 6b. Capability or scaffolding
S1, S2, S3: capability, *Needed for the proof* (R1.54 W3 and W6 by screens; QA-888). S4: capability, *Needed for the proof* of "any uploaded PDF can be sent for signature" only when a firm signer is chosen; otherwise hide the option (Q1 alternative). The stand-in page is scaffolding standing for BoldSign on copies (FO-6v on the Mac), as on main.

## 7. Questions for the tech lead (≤3, recommendation first)
1. **G4, the firm signer on uploaded documents:** (a) **recommended:** add `signature-requests/:id/firm-signing-link` (API, reuses `firmSigningLink`'s guards) and S4 in a second PR of this addendum; (b) hide "Firm signer (optional)" until (a) exists. (a) keeps AG-5-61 §5.3; (b) is one line but drops a requirement already shipped.
2. **Split:** **recommended:** PR 1 = S1 + S2 + S3 (web only, existing routes, closes QA-888 and FO-5s's W6); PR 2 = S4 (Q1). Alternative: one PR (larger, mixes API and web).
3. **Row ownership:** S2 is row FO-5s's job and S1 is QA-888 (named FO-6ds's by Lead 33). **Recommended:** build S1-S3 under FO-6ds as one PR that also closes FO-5s (named in the PR), so the retainer card is touched once. Alternative: FO-5s separately after.

## 8. Definition of ready
Acceptance: j_54 W3 and W6 pass by screens on the branch's isolated copy (stand-in), plus `tests/check_fo6ds_r154_browser.ts`. Row text: brief `design/briefs/FO-6ds-r154.md`. Decisions: Q1-Q3 answered by the Lead (P-223 (4)) after `challenge-addendum-r154.md`. Waits on #5288 (merged 6 Dec 09:49 UTC) and #5038 (open, draft).
