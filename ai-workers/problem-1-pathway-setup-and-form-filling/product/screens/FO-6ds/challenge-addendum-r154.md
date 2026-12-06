# FO-6ds addendum r154: fresh challenge
Fresh challenger, 6 Dec 2026, cloud lane (did not draft the concept)

Read: skill screen-concept §B, `concept-addendum-r154-draft.md`, `design/addendum-r154-board.html`, `concept.md` (r2), CAPABILITIES R1.54, BUGS QA-888, BACKLOG FO-6ds/FO-5s/FO-6v/FO-6cs, EXPERIENCE UXL-*, the qa R1.54 report. I checked the app code in the cloud copy (`prototype/studio`). I did not run the app or `freshness.sh`. Team sources (`code/`) are Mac-only: Unverified.

## Verdict
**Build after these changes.** The four gaps are real, and the plan uses routes that already exist. Two Majors would make S1 misbehave on BoldSign and leave S4 half-specified. All the fixes are small, and none adds scope.

## Objections
**Fact checks first (all confirmed):**
- **G1:** `firmSigningLink` is at `signing/routes.ts:32`, and no file under `web/src` calls it. Confirmed.
- **G2:** `e-signed-files.ts:32-44` answers `signed`/`evidence` for a SIGNED RETAINER only. Confirmed.
- **G3:** `any-document/service.ts:150` calls `sendPleaseSign(... kind:"OTHER")` for each client after the commit (the retainer path is `signing/service.ts:75`). The staff words are still at `sign/contract.ts:3,24,29` and `signature-requests.tsx:6,55,121,172`. Confirmed. The words "no one is emailed" are false today, except on a copy with no MailPort (`link-mail.ts:116`, a log line only).
- **G4:** confirmed, and worse than stated:
  - The firm signer's token is made and thrown away (`any-document/service.ts:138` `sha(plain())`).
  - The door opens only CLIENT tokens (`door.ts:86` `role:"CLIENT"`).
  - `embeddedLink` is called only by `door.ts:280`, `firm-link.ts:45` (`documentKind:"RETAINER"`, line 28) and FO-3c.
  - The OTHER completion refuses a firm signature without consent (`any-document/completion.ts:89`).
  - Net: the firm signer can never sign. The concept says "until it expires", but no expiry sweep exists for OTHER (`concept.md` §6b, Not built). The row reads "Client signed" for ever.
- **For A-1:** the web has both ids it needs. `me.staffId` comes from `useMe`/`Me` (`sales/contract.ts:17`, already used at `retainer-card.tsx:24`). `representativeStaffId` comes from `retainers/contract.ts:14` (API `retainers/service.ts:523`).
- **For B-1:** `GET retainers/:id/signing` returns `evidence{storedAt, sealedSha256, auditSha256, consentTextVersion}` and each signer's `role`, `name`, `staffId` and `signedAt` (`signing/service.ts:186-203`).
- **Permission keys:**
  - firm-link and GET signing need `agent/retainer:show` + OwnOrAll (`routes.ts:74,82`). Download needs `agent/retainer:download` (`retainers/routes.ts:84,92`).
  - The read rule is "representative or sees-all" (`retainers/service.ts:249`). OWNER, ADMIN, CASE_MANAGER, CASE_OFFICER and BILLING_FINANCE hold both keys (pf3 migration:1045-1074).
  - Who the concept shows each button to matches the server.

**Blocker:** none.

**M1 (Major, Needed for the proof): S1 has no state between "the firm signed" and "Signed".**
- What breaks: the webhook first applies the firm's "Signed" event. The request stays CLIENT_SIGNED until "Completed" brings the files (`signing/service.ts:316-320`). A-4 closes the frame only on SIGNED, and A-1 shows the card again while the status is Client signed.
- Example, on the Mac's BoldSign with the relay: the representative signs. BoldSign's thank-you says "You will receive an email containing the signed document" (QA-880, false: vendor emails are off). The frame stays open. On reload, the card offers "Sign for the firm" again, and the click gets 409 SIGNED_ALREADY: a dead button, which A-5 forbids.
- Fix: A-1 also requires that the FIRM signer's `signedAt` is null in `GET …/signing`. A-4 closes the frame when the firm signer's `signedAt` is set, with "You signed. Filing the signed copy…" until SIGNED, and then the S2 words. Add a test for each.

**M2 (Major, Needed for the proof if Q1 (a)): S4/D-1 is not specified enough to build, and the trap is live now.**
- (i) `firmSigningLink` cannot be "reused" as it is. It needs a retainer row and checks `representativeStaffId` (`firm-link.ts:23,32`). S4 needs its own guard: the caller is the request's FIRM `staffId`, plus OTHER's own visibility rule. The key must be the OTHER routes' `agent/prospect:show` + OwnOrAll (`any-document/routes.ts:43,53`), not `retainer:show`.
- (ii) The firm signer can be any active staff member (`any-document/service.ts:103`, `signersFor`). An own-only case officer who does not own the prospect cannot see the row or call the route (OwnOrAll). Pick one: Send refuses such a signer (one more check and field error), or the list offers only staff who see the prospect.
- (iii) Until PR 2 merges, anyone can choose "Firm signer (optional)" today (`signature-requests.tsx:142`) and create a request no one can finish.
- Fix: write (i) and (ii) into the S4 rules. PR 1 hides the select, a one-line change, and PR 2 brings it back with S4.

**Minors (each one is a word or a line):**
- **m1, A-5 and test A-2: a stale consent version never reaches 409 CONSENT_CHANGED.**
  - The route's body is `z.literal(CONSENT_TEXT_VERSION)` (`routes.ts:67`), so `parseInput` answers 422 `INVALID` with `fields.consentTextVersion` (`input.ts:72`). Line 26 of `firm-link.ts` is unreachable through the route.
  - No staff route returns the words or the version, so "the door's own words" means a web copy of `door.ts:43`.
  - Fix: a web constant, a unit test that pins it to `CONSENT_TEXT`/`CONSENT_TEXT_VERSION`, and words for the 422.
- **m2, A-5 LINK_LOST "Send it again" is impossible on Client signed.** Send is DRAFT only (`retainers/service.ts:625`), and EDITABLE excludes CLIENT_SIGNED (`retainers/contract.ts:47`). Fix: point to Withdraw / Signed offline (`end-panels.tsx:22-23`). Do not offer "Send it again".
- **m3, S2 words.** The API's 410 says "This download link has expired. Open the agreement again." (`retainers/routes.ts:94`), not "Try again.". The 409 NOT_SIGNED "…not signed electronically by everyone yet." (`e-signed-files.ts:40`) is missing from §4d. The download needs the bearer: use fetch + blob as `retainer-page.tsx:85-88` does, not a plain `<a href>`.
- **m4, consent asked twice.** After Cancel, S1 shows the unticked box again, but consent is already recorded. `GET …/signing` has no `consentedAt`, and the API writes nothing on the second ask (`firm-link.ts:35`). Accept the second tick, and change the A-2 test wording to "one audit line after two opens", as it already says. Whether BoldSign's frame shows its own e-sign disclosure is Unverified (qa W2 noted none) and is owed to the Mac sandbox walk.
- **m5, frame renewal.**
  - BoldSign's link lives 10 min (`adapters/boldsign.ts:30,152`). A-3 swaps the frame's `src` at about 9.5 min, which may drop a half-placed signature (Unverified, the same as FO-6cs on main).
  - qa saw frames load in about 15 s (QA-880). §4d needs a "Loading the signing page…" state over the frame, not only the API call's busy state.
- **m6, C-1 breaks CI.** `tests/check_fo6ds_send_browser.ts` asserts the old words. Update it in the same PR.
- **m7, laws and board.**
  - The labels are wrong: UXL-05 is "primary right-most in a dialog footer", UXL-07 is "chunk ids", UXL-14 is "colour never the only signal".
  - The board's button is `min-height:36px`, but UXL-09 asks for ≥44 px at 375 (founder, P-795).
  - The waiting line's name comes from the FIRM signer's `name` in `GET …/signing`. The retainer read has no representative name, and `Representatives` needs `retainer:draft`.

## What is sound
- G1-G4 are correctly found, cited and sized.
- S1-S3 need no new route. A-1 mirrors the API's own two checks. Consent before the frame matches AG-5-25, and the words are shared with the door.
- Polling and renewal reuse FO-6cs.
- B-1 gating on `evidence` + `retainer:download` is right, and signed on paper is kept apart. The sha256 equality tests are good.
- C-1 removes words that are now false.
- The PR split (web-only PR 1) is the right size. Nothing is gold-plated: "from a client/document" and the j_54 BoldSign mode stay out.

## Back-end plan (element → record → API → rule → test)
- **S1 card:** `fo_signer` (FIRM, `staffId`, `signedAt`) + `fo_retainer` → `GET retainers/:id/signing` + `GET retainers/:id`.
  - Rule: A-1 = CLIENT_SIGNED ∧ firm `staffId` = representative = me ∧ firm `signedAt` null (M1).
  - Test: rep / other Owner / firm-signed-not-filed.
- **S1 frame:** `fo_signer.consentedAt` + audit `signing.consent_recorded` → `POST retainers/:id/firm-signing-link`.
  - Rule: `firm-link.ts` guards.
  - Test: one audit line after two opens; 409 CLIENTS_FIRST; 422 stale version (m1).
- **S2:** `fo_signing_evidence` → `POST retainers/:id/download-link {file}` → `GET files/:token`.
  - Rule: `e-signed-files.ts`.
  - Test: sha256 = `sealedSha256` / `auditSha256`; 409 on paper; 404 for firm B.
- **S3:** none → none.
  - Rule: C-1.
  - Test: no /no one is emailed|Recorded/; the updated send test.
- **S4 (PR 2):** `fo_signer` FIRM on OTHER → new `POST signature-requests/:id/firm-signing-link` (`prospect:show` + OwnOrAll).
  - Rule: own guard (M2 i), Send-time visibility check (M2 ii).
  - Test: the firm signer signs and the row turns Signed; another person gets 403; an own-only signer cannot be picked.

## Questions for the founder (≤3, recommendation first)
1. **The firm signer on uploaded documents (G4).**
   - **Recommended:** PR 1 hides "Firm signer (optional)" now, and PR 2 adds S4 with M2's rules, bringing it back.
   - Alternative: hide it until a later row. This drops AG-5-61 §5.3 for uploaded documents.
   - Either way, the trap shipped today closes in PR 1.

## Lead response

## Agreement

## Build discoveries
