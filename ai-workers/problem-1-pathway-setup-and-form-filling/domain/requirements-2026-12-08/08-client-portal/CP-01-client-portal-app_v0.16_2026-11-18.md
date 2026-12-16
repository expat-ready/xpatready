> **Document control** · Version **0.16** · **2026-11-18** · Status: **Draft — AG-09 decisions applied as knock-ons (AG09-D3, AG09-D6(7), AG09-D10, AG09-D13(5), AG09-D13(6); AG-9-26, AG-9-58, AG-9-71; SA1B-D92(15); the product owner, 17–18 Nov): a client's upload is never refused by the storage limit; "Can't send this?" on each requested document; the client reads document words from AG-9-26 and never sees "Sent back"; after an upload the client sees "Uploaded ✓ — we're checking it"; a deleted or moved document leaves the portal on the next read; the Documents tab groups by the 11 categories, names in English in Release 1; old AG-09 line numbers replaced by card IDs**; earlier: **Draft — AG-10 v2.1 knock-ons applied (the product owner, 17 Nov): every no-login link keeps working when the portal is Suspended or Revoked (AG10-D4, AG10-D17(5)); pay-page texts; portal chat follows the WhatsApp alert and "Waiting on us" rules (AG10-D5); CP-1-93(d) points to AG-10-59 (AG10-D1)**; earlier: **Draft — CP1-D12 applied (the product owner, 16 Nov): client questionnaire links last 30 days, refreshed by every send; CP1-D11 applied (the product owner, 14 Nov): the firm's web address shows its branding and scopes sign-in**; earlier: **Draft — questionnaire decisions QD-1, QD-2, QD-3, QD-5 applied (the product owner, 7 Nov): AG-08 is retired and the client's questionnaire screens now live here; new "Still needed" list and "Review & sign"**; earlier: **Draft — final PDF Studio re-check fixes applied (the product owner, 26 Oct: approved): only an infected file asks the client to upload again; history text moved out of §3.5, CP-1-40 and CP-1-41 into §14**; earlier: **Draft — AG19-D70 applied (the product owner, 25 Oct: approved): when the client's password opens a locked government form, the upload marks it as a government form, so staff see no Open in PDF Studio**; earlier: **Draft — AG19-D68 applied (the product owner, 25 Oct: approved): a locked PDF the client unlocks that turns out to be signed is unlocked, a government form uploads as is with the label**; earlier: **Draft — AG19-D64 and the 25 Oct PDF Studio review fixes applied (the product owner, 25 Oct: "yes": a government form or a signed PDF is never unlocked automatically on upload; only an infected file asks the client to upload again; phone scan on message attachments)**; earlier: **AG19-D61 applied (the product owner, 25 Oct: "yes": a file the client attaches to a portal message also reaches the record's To file list for staff)**; earlier: **AG19-D58 applied (the product owner, 25 Oct, later: "yes": the password prompt also shows on portal message attachments and for documents requested separately from the questionnaire; it is one rule of the shared client upload component)**; earlier: **AG19-D50 and AG19-D51 applied (the product owner, 25 Oct: "yes": the password prompt is on the portal Documents tab, one of the three places the client uploads inside ExpatReady; if the browser cannot unlock, ExpatReady's own server unlocks the file and discards the password; the client sees the same screens)**; earlier: **AG19-D49 applied (the product owner, 23 Oct: the portal upload asks for the password of a password-protected PDF and unlocks it on the client's device); earlier: AG19-D18 / D19 applied (the product owner, 23 Oct: a client upload always adds a file and never replaces; an upload to an Accepted document leaves it Accepted); earlier: AG-19 phone-scan pointer added (the product owner, 22 Oct); full refresh still pending; open items await founder and Immigration-SME**\
> Part of: *Client Portal Console — Functional Requirements* (new console, the third plane beside `FINAL-SuperAdmin-FR/` and `FINAL-Agent-FR/`) · Previous version: `_archive/CP-01-client-portal-app_v0.15_2026-11-17.md` (v0.14 is `_archive/CP-01-client-portal-app_v0.14_2026-11-16.md`; v0.13 is `_archive/CP-01-client-portal-app_v0.13_2026-11-07.md`; v0.12 is `_archive/CP-01-client-portal-app_v0.12_2026-10-26.md`; v0.11 is `_archive/CP-01-client-portal-app_v0.11_2026-10-25.md`; v0.10 is `_archive/CP-01-client-portal-app_v0.10_2026-10-25.md`; v0.9 is `_archive/CP-01-client-portal-app_v0.9_2026-10-25.md`; v0.8 is `_archive/CP-01-client-portal-app_v0.8_2026-10-25.md`).
>
> **Note (18 Oct — AG16-92):** this document (v0.2, 8 Oct) predates the AG16 decisions; a full refresh is pending (v0.3 of 22 Oct adds only the AG-19 phone-scan pointer). Under the email-first rule (AG16-92) the portal is optional: anything the client must do or know reaches them by email or their preferred channel, and every action link is a no-login token link (AG-10-85). Where this text still says "behind login", the rule overrides it.
>
> **Note (18 Oct — decisions the full refresh must apply; no version change, no other text edited):**
> - **X-2 (people model):** a family member is their own person record, not a login; the principal sees family members' answers on shared cases (minors always; adults unless staff tick "Keep private from the principal"). Home: AG-02; client side: AG-15.
> - **AG07-D1 (document statuses):** the client sees the 5 document statuses in plain words (Needed, Received, Accepted, Needs replacing, Not needed); AG-09 owns the list, AG-15 owns the client labels.
> - **AG07-D8(a) (several filings in one case):** the client's case view shows each filing (application) with its own documents, forms and steps; family members can be on different programs.
> - **AG7-D24 (client email changed by staff):** the portal login moves to the new address only after the client confirms a code sent there; AG-15 holds the wording.
>
> | Version | Date | Change | Decisions |
> |---|---|---|---|
> | 0.16 | 2026-11-18 | **AG-09 knock-ons applied (the product owner, 17–18 Nov; knock-on rows K9, K35, K49, N21, N22, N23, N24, N39).** (1) **Storage (AG09-D3):** CP-1-37 and §3.5 say a client's upload is never refused by the firm's storage limit and the client never sees the firm's plan state. (2) **"Can't send this?" (AG09-D10, AG09-D13(5)):** CP-1-38 and CP-1-114 point to AG-9-73; the answer shows on the Still needed item. (3) **Status words (AG-9-26; AG09-D6(7)):** §6.B and CP-1-38, CP-1-40 read AG-9-26's list: Needed, Received, Accepted, Needs replacing, Not needed; the "Withdrawn" row is gone (a document request ends only by Accept or Not needed); the client never sees "Sent back". (4) **After an upload (AG09-D13(6)):** CP-1-39, §3.5, §6.B and US-3 read "Uploaded ✓ — we're checking it". (5) **Deleted or moved document (AG-9-58, AG-9-71):** CP-1-44 and §3.5. (6) **Categories and names (SA-1B-150; AG16-88):** CP-1-44 and §3.5. (7) **Citations:** six old AG-09 line numbers and the v1.26 file path replaced by v2.1 card IDs; the §3.5 data flow now uses AG-9-26's statuses. Rows added to the decisions table. No requirement ID changed or added. | AG09-D3 · AG09-D6 · AG09-D10 · AG09-D13 · SA1B-D92 |
> | 0.15 | 2026-11-17 | **AG-10 v2.1 knock-ons applied (the product owner, 17 Nov; knock-on table of AG-10 v2.0 and AG10-D1, AG10-D4, AG10-D5, AG10-D13, AG10-D15, AG10-D17).** (1) **AG10-D4, AG10-D17(5):** every no-login link (questionnaire, signing, booking, upload, pay) keeps working when the portal is Suspended or Revoked; the access table and the doors paragraph say so. (2) **Pay page (AG10-D4; home AG-6-15):** CP-1-60 states the paid and cancelled texts; the upload page's "Thank you" text points to AG-9-7. (3) **Portal chat (AG10-D5(3)(4), AG10-D13(3)):** CP-1-67 points to the WhatsApp alert and "Waiting on us" rules and the "Delivered by email" line; the permission stays open (AG-10 Part D7 item 71). (4) **CP-1-93(d) (AG10-D1, AG10-D15(6)):** now a pointer to AG-10-59; (c) no longer names a reply token (AG10-D15(3)). Row added to the decisions table. No requirement ID changed or added. | AG10-D1 · AG10-D4 · AG10-D5 · AG10-D13 · AG10-D15 · AG10-D17 |
> | 0.14 | 2026-11-16 | **CP1-D12 (the product owner, 16 Nov; decision log, "AG-03 review — decisions").** CP-1-110 gains the period: a client questionnaire link (the family link and each adult's own link) works for 30 days from when it is sent, with no firm setting; every send (reminder, Resend, "Changes requested", "Send for review & sign") gives a fresh 30 days to the same answers; a link stops when the case closes. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. In place, later 16 Nov: pending rulings applied — CP1-D11 (the product owner, 14 Nov): CP-1-4 now says the firm's web address (`https://<firm>.expatready.com`) shows that firm's branding before login and scopes the sign-in to that firm's accounts; the firm is found from ExpatReady's own list of firm addresses, never from a header the browser sends; the built login stays, and the shared login page keeps the firm picker for a person who is a client of two firms. In place, later 16 Nov: decision citations audit — 2 rows added (1 A, 1 D); 0 changes applied: MS-D1 (already in the text, CP-1-98 and CP-1-101), MS-D15 (nothing in this epic changes; the portal has no booking or consult screen). In place, later 16 Nov: AG15-D3 pointer added to CP-1-30 (the questionnaire shows once its link is sent; with the portal switch off no link is sent) and a row added to "Decisions that change this epic"; no requirement ID added or withdrawn. In place, later 16 Nov: AG-15 review knock-ons (AG15-D1 – D8; decision log, "AG-15 review — decisions") — AG15-D5 pointer in CP-1-116; CP-1-114 and six other "AG-15 §" citations repointed to v2.0 card IDs (one historical §13 mention kept); decisions-table row. In place, later 16 Nov: AG16-23 applied to CP-1-15 (login asks for the second factor when the client turned two-step on; the firm never requires it); open question Q41 closed (the product owner, 16 Nov: "A"); row added to "Decisions that change this epic". In place, later 16 Nov: AG15-D9 (R17) — CP-1-27 drops the agreement opt-in flag, CP-1-30 drops the per-type gate, the diagram drops `PortalAccessPolicy`; row added. | CP1-D12 · CP1-D11 · MS-D1 · MS-D15 · AG15-D3 · AG16-23 · AG15-D9 |
> | 0.13 | 2026-11-07 | **Questionnaire and case data decisions (the product owner, 7 Nov; decision log `TEMPLATE-MAP-working_2026-10-10.md`, "Questionnaire and case data — decisions").** **QD-2:** AG-08 is retired; the client's questionnaire screens now live in this document (§3.6), the case officer's side in AG-07 Chapter 13, what is asked in SA-01B. Where the old AG-08 rules went: `FINAL-Agent-FR/AG-08-RETIRED_where-did-it-go_2026-11-07.md`. **QD-1:** one family link per case with a tab per person, an adult's own link ("Send to"), household questions asked once, "Still true?" for reused facts, upload first and date confirmation at upload (new CP-1-103 – CP-1-113). **QD-5 (1):** one "Still needed" list on the case link, showing only what is still open, each item with the firm's note; reminders come only from the firm's own reminder rows (new §3.6a, CP-1-114 – CP-1-116). **QD-5 (2):** "Review & sign" for each adult (a parent for a minor) with the record kept, "please review again" after a change, and the "does not replace the government's declaration" wording (new §3.6b, CP-1-117 – CP-1-122). **QD-3:** the client's "Something's wrong" notes feed the officer's To-review list (pointer only). Changed for the new home, IDs kept: §3.0, §3.6, CP-1-3, CP-1-45, CP-1-49, CP-1-50, CP-BR-4, CP1-D9 "Where applied", §2 spouse row, §6.B, §7, §9 (one edge case re-pointed, five added), §10 spouse line, §11 PII line, §13 Q22 pointer; US-13 and US-14 added. Open question 8 closed (X-2 (4), AG07-D20(m), AG07-D23, SA1B-D65, SA1B-D83); new open questions 26 – 30. Rows QD-1, QD-2, QD-3, QD-5 added to "Decisions that change this epic". No requirement ID removed or renumbered. *Same day (the product owner's answers to Q26 – Q30):* **QD-6** government forms in Review & sign are printed, signed and uploaded (or ticked "Signed by client" by staff) unless the pack marks the edition as accepting e-signature, and "All correct" carries AG-05 consent evidence (§3.6b, CP-1-118 – CP-1-120); **QD-7** wording with no regulator name (CP-1-122); **QD-8** household facts in each adult's summary (CP-1-117); **QD-9** submit with gaps, gaps go onto Still needed, count-only for a private adult (§3.6, §3.6a, CP-1-47, CP-1-114, CP-1-115); US-14 aligned; Q26 – Q30 answered; rows QD-6 – QD-9 added. *Same day (QD-10, QD-11, QD-20, QD-21 A6 – A8):* a correction is fixed once, with no "this application only" wording (CP-1-121); a typed value differing from a checked one is flagged, not used (CP-1-108); staff or the main client after a code check send an adult their part, staff take it back (CP-1-104); "Signed copy received" until the firm checks an uploaded scan (CP-1-119, §6.B); count-only keyed to the private mark (CP-1-104, CP-1-115); one channel list matching AG-07 C3.21 (CP-1-120); one Review & sign per adult per case, summary frozen when opened (CP-1-117); rows added. | QD-1 · QD-2 · QD-3 · QD-5 · QD-6 · QD-7 · QD-8 · QD-9 · QD-10 · QD-11 · QD-20 · QD-21 |
> | 0.12 | 2026-10-26 | **Final PDF Studio re-check fixes (the product owner, 26 Oct: approved; AG19-D73).** CP-1-39: only an infected (quarantined) file re-opens the to-do and asks the client to upload again; a file the scanner could not check stays "checking your file" until the scan completes, and the client is not asked again (AG-9-55). CP-1-41: "where the item allows" deleted. Struck text and version tags moved out of §3.5, CP-1-40 and CP-1-41 into §14 (X-1). The §3.5 pointer names AG-09 v1.26. No requirement ID added or withdrawn. | AG19-D73 |
> | 0.11 | 2026-10-25 | **AG19-D70 (the product owner, 25 Oct: approved; home AG-19 v1.9, AG-19-5 rule 7; client-upload rule in AG-09 v1.25, AG-9-69 rule 5a).** CP-1-97 gains one pointer sentence: when the client's password opens a locked government form, the upload carries `isXfaForm` = yes, so staff see no **Open in PDF Studio**; the file itself still uploads as is. The §3.5 pointer names AG-09 v1.25 (was v1.24). Row added to "Decisions that change this epic". No requirement ID added or withdrawn; no CP-01 text removed. | AG19-D70 |
> | 25 Oct (final check) | 2026-10-25 | **25 Oct (final check): verification fixes.** CP-1-99: how credit notes and refunds show to the client (MS-D11(6)); "Cleared" points to AG-06 (MS-D23(3)). CP-1-101 and §13 item 15: the trust balance line follows the "Money & documents to sign" visibility, no new setting (MS-D24(5)). Decision-table rows MS-D11 and MS-D23 added. | MS-D11(6), MS-D23, MS-D24(5) |
> | 0.10 | 2026-10-25 | **AG19-D68 (the product owner, 25 Oct: approved; home AG-09 v1.24, AG-9-69 rule 5a).** CP-1-97 gains one pointer sentence: a password-to-open PDF that, once opened, is digitally signed is unlocked anyway (its signature is lost); an interactive government form is not unlocked and uploads as is with "Password protected" (consistent with AG19-D66). The §3.5 pointer names AG-09 v1.24. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. CP-01 had no writer-default marks (AG19-D69: nothing to remove). | AG19-D68 |
> | 0.9 | 2026-10-25 | **AG19-D64 and PDF Studio review fixes S17, S21, M1 (the product owner, 25 Oct: "yes"; home AG-09 v1.23, AG-9-69, AG-9-55; AG-19 v1.7, AG-19-19).** CP-1-97: a file that only forbids changes is still unlocked without asking, except an interactive government form or a digitally signed PDF, which uploads untouched (AG19-D64). §3.5 and §6.B: only an infected file asks the client to upload again; a file the scanner could not check stays "Checking your file" (AG-9-55; before: "an infected or unscannable file … the client is asked again" and a `SCAN_PENDING` failure showed "please upload again"). CP-1-41: phone scan is part of the shared client upload component, so it also shows on message attachments (AG-19-19). The §3.5 pointer names AG-09 v1.23. Row added to "Decisions that change this epic". No requirement ID added or withdrawn. | AG19-D64 |
> | 25 Oct (later): MS-D24 and writer follow-ups | 2026-10-25 | **MS-D24(5) and triage item 14 applied (the product owner, 25 Oct); targeted edits only.** The client sees the trust balance per case in the portal (new CP-1-101, §3.8); online card payment is the full amount only (new CP-1-102, §3.8). Open question 15 closed. Two stale AG-07 version mentions in §1 replaced. Row added to "Decisions that change this epic". | MS-D24 |
| 25 Oct (money slice + AG-05 review) | 2026-10-25 | **Money-slice and AG-05 decisions that touch CP-01 applied (the product owner, 25 Oct); targeted edits only.** (1) **AG05-D1, AG05-D2, CP1-D4:** the signing to-do is not retainer-only; the emailed no-login link and the portal to-do open the same public signing page; several client signers sign in any order, each with their own link, and each sees "1 of 2 signed"; "signed on paper" for any signature item (§3.7, CP-1-53 – CP-1-58, §6.B, US-6). (2) **MS-D6, MS-D10, MS-D22(1):** the client pays a deposit request, a trust request or an invoice by the no-login pay link in the email (portal item opens the same link); a deposit request offers card only when the firm has a trust payment account; no saved-card charging (§3.8, CP-1-60, new CP-1-98). (3) **MS-D6(5), MS-D21(16):** receipts are of two kinds (trust receipt, payment receipt) and the portal lists statements the firm sent (CP-1-62, new CP-1-99). (4) **MS-D16(6):** a firm-service case shows "In progress" or "Done" (§3.3, new CP-1-100). (5) **MS-D20(14):** an extra amount is accepted, not rejected (§9). (6) Open question 15 rewritten: statements decided, payment plan withdrawn (MS-D21(19)), partial online card payment not offered and **Open — ask the product owner**, trust balance in the portal **Open — ask the product owner**. Rows added to "Decisions that change this epic". | AG05-D1 · AG05-D2 · MS-D6 · MS-D10 · MS-D16(6) · MS-D21(16) · MS-D22(1) |
> | 0.8 | 2026-10-25 | **AG-19 decision D61 (the product owner, 25 Oct: "yes"; home AG-09 v1.22, AG-9-68, AG-9-69).** A file the client attaches to a portal message shows in the conversation and is also placed on the record's To file list for staff; locked and uploaded as is, it carries "Password protected" there, and staff unlock it in PDF Studio and file it. Pointer only: one sentence in §3.9 and one in CP-1-67. Nothing changes for the client. Row added to "Decisions that change this epic". | AG19-D61 |
> | 0.7 | 2026-10-25 | **AG-19 decision D58 (the product owner, 25 Oct, later: "yes"; widens AG19-D50; home AG-09 v1.21, AG-9-69).** The password prompt is one rule of the shared client upload component, used in every place a client uploads inside ExpatReady. In the portal that is the Documents tab, including documents requested separately from the questionnaire (§3.5), the questionnaire's document-request card (§3.6) and attachments to portal messages (§3.9, new). CP-1-97 now names these places; CP-1-67 and §3.9 point to it. The §3.5 pointer to AG-09 names v1.21. Row added to "Decisions that change this epic"; the AG19-D50 row is marked widened. No requirement ID added or withdrawn. | AG19-D58 |
> | 0.6 | 2026-10-25 | **AG-19 decisions D50 and D51 (the product owner, 25 Oct: "yes"; home AG-09 v1.20, AG-9-69).** CP-1-97 and the §3.5 line: the prompt shows on the portal Documents tab (§3.5), one of the three places where the client uploads inside ExpatReady (AG19-D50). Unlock runs on the client's device; if the build trial shows the browser cannot unlock, ExpatReady's own server unlocks the file: the password is sent once over the secure connection, used in memory, then discarded, never stored or logged; the client sees the same screens (AG19-D51). The words "the password SHALL never be sent" in CP-1-97 now hold for the device path only. Two rows added to "Decisions that change this epic"; the AG19-D49 row is marked narrowed. No requirement ID added or withdrawn. | AG19-D50 · AG19-D51 |
> | 0.5 | 2026-10-23 | **AG-19 decision D49 (the product owner, 23 Oct: "yes"; home AG-09 v1.18, AG-9-69).** New CP-1-97 and a §3.5 line: before a portal upload, a password-protected PDF triggers the prompt "This file is password protected. Enter the password so your advisor can open it." with Unlock and Upload as is; the file is unlocked on the client's device, only the unlocked copy is uploaded, and the password is never sent, stored or logged; a file that only forbids changes is unlocked without asking. No other text changed. | AG19-D49 |
> | 0.4 | 2026-10-23 | **AG-19 decisions D18 and D19 (the product owner, 23 Oct; home AG-09 v1.16).** §3.5, CP-1-34, CP-1-40 and US-3: a client upload is always added as a part of the document and never replaces a file; the earlier file stays until staff remove it (AG-9-67); an upload to an Accepted document leaves it Accepted, and nothing is re-checked (AG19-D19). Before: "replacement = new version". No other text changed. | AG19-D18 · AG19-D19 |
> | 0.3 | 2026-10-22 | **AG-19 PDF Studio decisions, pointers only (the product owner, 22 Oct).** CP-1-41: multi-page camera capture is **phone scan** (several pages → one PDF, automatic crop and straighten), specified in AG-19 and offered in the portal and on the no-login upload link (AG19-D10). §3.5: an added file is a part of the document, not a new version, while the document is Needed or Received (AG19-D6; home AG-9-65). The "pending v0.3 refresh" notes now read "pending full refresh"; no other text changed. | AG19-D10 · AG19-D6 |
> | 0.2 | 2026-10-08 | Sessions (AG1-D20, owned by AG-01 v1.16): a firm has no session setting, so the firm session policy (AG-16-23) no longer exists; clients still never expire. A password change or a second-step reset ends all of the client's other sessions at once (AG-1-67) — CP-1-96 added. Session tokens not readable by page script is now decided for Release 1 (CP-1-91). CP-1-76's "other sessions signed out" sentence merged into CP-1-96. Changed: §0, §3.1, CP-1-8, CP-1-76, CP-1-91, CP-1-96, CP-BR-11, §11. *Same-day fixes (18 Oct): AG16-92 — CP-1-69 now says a no-login token link for any action (no "behind login"); the same phrase in the notifications overview paragraph struck the same way; Q12 closed and Q24 closed in part (the "paper only" invite question stays open); refresh note added at the top. No other change.* *18 Oct: new section 'Decisions that change this epic' (index of AG16 decisions; no requirement changed).* *18 Oct (later): consistency fixes after expert review — X-2, AG07-D1, AG07-D8(a): three rows added to the decisions table, pointing to the top note and the pending v0.3 refresh. No other change.* *18 Oct (last): AG01-29(1) — client sessions end after 28 days unused (built); the AG1-D18 and AG1-D20 rows and §11 aligned.* | AG1-D20, AG16-92, AG01-29 |
> | 0.1 | 2026-10-05 | First draft. Specifies the app the firm's **client** logs into — individual clients and the employer's primary contact — as the client-side counterpart of every AG-15 requirement and of the client-facing surfaces of AG-05, AG-06, AG-08, AG-09, AG-10, AG-13, AG-17 and AG-18. Requirements CP-1-1 – CP-1-95. Not verified against ERv2 `origin/dev`. **Same day (the product owner's answers):** CP1-D3 one portal shell **confirmed**; signing hands off to the AG-05 signing page (CP1-D4 — §13 Q13 closed); the client edits only phone, mailing address and language, email stays fixed and a change goes to the firm as a request (CP1-D5 — §13 Q17 narrowed); **one message thread per case** (CP1-D6 — §13 Q10 narrowed; conflicts with AG-10 BR-14, knock-on listed). **Same day (second round):** the employer sees **nothing** about recruitment candidates in Release 1 (CP1-D7 — §13 Q6 closed; AG-17-30 knock-on); staff may send a **manual** portal invite to a Not started client without switching their automations on (CP1-D8 — §13 Q11 narrowed; AG-18 knock-on). **Same day (third round):** CP1-D6 revised — one conversation per client, each message tagged to a case or General, tagging rules added as CP-1-93; AG-10 knock-on reduced to adding the case tag (BR-14 unchanged). All knock-ons applied the same day (table in §0). Family access: only the principal logs in during Release 1, adult family logins Release 2 (CP1-D9 — CP-1-94 added, §13 Q9 closed). Employer sees position counts only after the decision (CP1-D10 — CP-1-95 added, §13 Q7 closed). AG-07 citations re-pointed to AG-07 v2.3 after its §3 renumbering (Clients is now AG-07 §3.1). Changed: §0, §3.9, §3.10, CP-1-53, CP-1-67, CP-1-73, §9, §13. Same day (AG7-D10): masking wording removed from the PII paragraph — the portal shows the client their own data in full. | CP1-D1 – CP1-D10, AG7-D10 |

## Decisions that change this epic (14–18 Oct; AG-19 rows added 22, 23 and 25 Oct; QD rows added 7 Nov; AG-10 knock-on rows added 17 Nov; AG-09 knock-on rows added 18 Nov) *(new 18 Oct; AG19-D58 row added 25 Oct, later; AG19-D61 row added 25 Oct, latest)*

Product-wide rules (apply here as everywhere; home: Agent `00-Overview` → "Product rules every epic follows"): AG16-92.

The "AG16" prefix is historical: these decisions began in the AG-16 review and apply across the product. Full text: `TEMPLATE-MAP-working_2026-10-10.md`.

| Decision | What was decided (one line) | What it changes in this epic | Where (requirement / card / section) |
|---|---|---|---|
| AG16-92 | Email-first: the portal is optional | Action links in client email and WhatsApp are no-login token links ("behind login" struck); open question 12 closed and 24 closed in part (the "paper only" invite question stays open); refresh note added at the top | Top note · §3.9 notifications paragraph · CP-1-69 · §13 Q12, Q24 |
| CP1-D11 *(14 Nov; home CP-01)* | The firm's web address shows its branding and scopes the sign-in; the built login stays; the shared login page keeps the picker (the product owner, 14 Nov). | `https://<firm>.expatready.com` shows that firm's branding before login; the firm comes from ExpatReady's own list of firm addresses, never from a browser-sent header; on a firm's address only that firm's accounts sign in, with no picker; the shared page keeps the picker for a client of two firms | CP-1-4 · §9 edge case "Same email as client of two firms" |
| X-2 | One person record per real person; a family member is not a login | Recorded in the top note (18 Oct): the principal sees family members' answers on shared cases; applied by the pending full refresh, no body text edited here | Top note (X-2) · pending full refresh |
| AG07-D1 | One document-status list (Needed, Received, Accepted, Needs replacing, Not needed) | Recorded in the top note (18 Oct): the client sees the five statuses in plain words; applied by the pending full refresh | Top note (AG07-D1) · pending full refresh |
| AG07-D8(a) | Several filings in one case: Release 1 | Recorded in the top note (18 Oct): the client's case view shows each filing with its own documents, forms and steps; applied by the pending full refresh | Top note (AG07-D8(a)) · pending full refresh |
| AG19-D10 *(22 Oct)* | Phone scan (several pages → one PDF, automatic crop and straighten) for clients on the no-login upload link and in the portal, and for staff; home AG-19 | CP-1-41 points to AG-19's phone scan | CP-1-41 · §3.5 |
| AG19-D6 *(22 Oct)* | A document can hold several files ("parts") while it is worked; none is superseded; data-model home AG-09 (AG-9-65) | §3.5 notes that an added file is a part, not a new version | §3.5 |
| AG19-D18 *(23 Oct)* | Staff Replace one file or Remove one or many; client uploads always add, never replace; home AG-09 (AG-9-67) | Every client upload is a new part; "replacement = new version" withdrawn; the client has no Replace or Remove | §3.5 · CP-1-34 · CP-1-40 · US-3 |
| AG19-D19 *(23 Oct)* | A file uploaded to an Accepted document attaches as a part; the status does not change and nothing is re-checked; home AG-09 (AG-9-65 rule 2) | An upload after acceptance leaves the document Accepted | CP-1-34 · §3.5 |
| AG19-D49 *(23 Oct)* | Password-protected uploads: the portal and the no-login upload link ask for the password and unlock on the client's device; only the unlocked copy is uploaded; "Upload as is" keeps it locked with a staff label; home AG-09 (AG-9-69), unlock engine AG-19 | The portal upload shows the password prompt. *(25 Oct: narrowed by AG19-D50; part (2), the email and its unlock link, withdrawn; it never applied to the portal)* | CP-1-97 · §3.5 |
| AG19-D50 *(25 Oct; narrows AG19-D49; 25 Oct, later: widened by AG19-D58)* | The password prompt shows only where the client uploads inside ExpatReady: the client portal Documents tab, the questionnaire's upload (AG-08) and the no-login upload page (AG-9-7); a locked email attachment only gets the "Password protected" label; the automatic unlock email is withdrawn; home AG-09 (AG-9-69) | The portal Documents tab keeps the prompt; nothing else changes here | CP-1-97 · §3.5 |
| AG19-D51 *(25 Oct)* | If the build trial shows the client's browser cannot unlock, the file is unlocked on ExpatReady's own server: the password is sent once over the secure connection, used in memory, then discarded, never stored or logged; the client experience is identical; home AG-19 (AG-19-1, AG-19-13) with AG-09 (AG-9-69) | The portal unlock has a server fallback with the same screens | CP-1-97 · §3.5 |
| AG19-D58 *(25 Oct, later; widens AG19-D50)* | The client password prompt shows in every place a client uploads inside ExpatReady: the questionnaire's document-request card, the portal Documents tab (including documents requested separately from the questionnaire), the no-login upload page and portal message attachments; it is one rule on the shared client upload component, so a later client upload place inherits it; only email attachments get the "Password protected" label instead; home AG-09 (AG-9-69) | The portal uses the client upload component everywhere a client uploads; the prompt also shows on message attachments | CP-1-97 · CP-1-67 · §3.5 · §3.9 |
| AG19-D61 *(25 Oct, latest)* | A file a client attaches to a portal message shows in the conversation and is also placed on the record's To file list. Locked and uploaded as is, it carries the "Password protected" label there; staff unlock it in PDF Studio and file it, as for an email attachment. Home: AG-09 (AG-9-68, AG-9-69) | Pointer: a message attachment also reaches the record's To file list for staff; nothing changes on the client's screens | CP-1-67 · §3.9 |
| AG19-D64 *(25 Oct, final)* | On a client upload, an interactive government form or a digitally signed PDF that forbids changes is never unlocked automatically: it uploads as the original, untouched; the password prompt still works for ordinary locked files. Home: AG-09 (AG-9-69 rule 5) | The automatic unlock in the portal skips these two kinds | CP-1-97 |
| AG19-D68 *(25 Oct, final)* | A password-to-open PDF that the client unlocks: if, once opened, it is digitally signed, it is unlocked anyway (the signature is lost; the upload is the unlocked copy); if it is an interactive government form, it is not unlocked and uploads as is with the "Password protected" label. Home: AG-09 (AG-9-69 rule 5a) | One pointer sentence in the portal upload line | CP-1-97 |
| AG19-D70 *(25 Oct, final)* | A government form that needs a password to open: when the client's password opens it in the client upload component, the upload carries `isXfaForm` = yes and staff see no "Open in PDF Studio"; a locked form sent by email is recognised later by PDF Studio, after staff type the password. Home: AG-19 (AG-19-5 rule 7) | One pointer sentence in the portal upload line | CP-1-97 |
| AG05-D1 *(25 Oct; home AG-05)* · CP1-D4 | One signing tool for every document; no-login signing link by email; the same signing page from the portal to-do | The signing to-do covers any document sent for signature; "signed on paper" applies to any signature item | §3.7 · CP-1-53 · CP-1-57 · §6.B |
| AG05-D2 *(25 Oct; home AG-05)* | Several client signers sign a retainer in any order, each with their own link; the firm signs after all; status "1 of 2 signed" | Replaces "sequential: client first, then firm" with any order among clients; each signer sees the count | §3.7 · CP-1-54 · CP-1-55 · §6.B · US-6 |
| AG05-D3 *(25 Oct; home AG-05)* | A stored representative signature is applied at send; nobody countersigns when one is stored | "Waiting for your firm" shows only when the firm still has to sign | CP-1-55 · §6.B |
| MS-D6(3), MS-D22(1), AG16-92 | A deposit request has a no-login pay link and the firm's offline details; no saved-card automatic charging; links in email are no-login | The client pays by the no-login pay link in the email, or from the portal item that opens the same link; no saved card | §3.8 · CP-1-60 · CP-1-98 |
| MS-D1 *(22 Oct; home AG-06)* | A simple trust ledger is Release 1: per-client trust balance, trust request, trust receipt, Pay from trust | Already in the text; citation added 16 Nov. A trust request reaches the client with a no-login pay link and the portal shows the trust balance per case; the ledger rules are AG-06's | CP-1-98 · CP-1-101 · §3.8 |
| MS-D10 *(25 Oct; home AG-06, SA-08)* | Card payment of a deposit request only when the firm connected a second (trust) payment account; otherwise offline methods only | A deposit request shows "Pay by card" or only the firm's trust payment details | §3.8 · CP-1-98 |
| MS-D6(5), MS-D21(12), MS-D21(16) | A numbered trust receipt for an advance payment and a payment receipt for an invoice payment, one number series; "Send statement" at any time | The client has two kinds of receipt and can open the statements the firm sent | §3.8 · CP-1-62 · CP-1-99 |
| MS-D15 *(25 Oct; home AG-04, AG-06)* | Paid consults: money at booking is trust money; the "Attended" click bills it | Listed under Epics affected; nothing in this epic changes (checked 16 Nov). The booking and the attendance click are not portal screens; the client pays the resulting trust request or invoice by the same no-login link | — |
| MS-D16(6) *(25 Oct; home AG-07)* | A firm-service case: the portal shows In progress / Done | No step rail for such a case | §3.3 · CP-1-100 · §6.B |
| MS-D20(14) *(25 Oct; home AG-06)* | A payment for more than the balance is accepted: the extra goes to trust or credit, a receipt is sent; replaces AG-6-21's refusal | Edge case no longer says AG-06 rejects overpayment | §9 |
| MS-D24(5) *(25 Oct; home AG-06, AG-15)* | The client sees their trust balance per case in the portal and on statements, e.g. "Held in trust for your work permit: CAD 1,500"; online card payment is the full amount only (follow-up, triage item 14) | Open question 15 closed; a trust balance line per case; no part card payment | §3.8 · CP-1-101 · CP-1-102 · §13 Q15 |
| MS-D11(6) *(25 Oct; home AG-06)* | A refund is told to the client by the "Refund issued" email; a credit note is a PDF the firm sends | The money list and statements show the credit note PDF; the refund shows by its email; AG-06 owns the wording | CP-1-99 |
| MS-D23 *(25 Oct; home AG-06)* | Scenario rules: receipts have "Cleared"; "In transit" on the monthly check; a payment in another currency is noted; "Paid by" may be a typed name | Pointer only: whether "Cleared" shows to the client is AG-06's; the portal adds no rule | CP-1-62 · CP-1-99 |
| QD-1 *(7 Nov; home SA-01B SA-1B-130, SA1B-D92, SA1B-D78, SA1B-D93)* | The case drives collection; each fact is kept once, in its right place (Person, Household, Filing or Organisation); one family link per case with a tab per person; a person's facts are reused with "Still true?" | The client fills one family link per case, a tab per person; household questions are asked once; reused changeable facts show "Still true?"; a filing fact is asked again on a new filing; dates read from a document are confirmed by the client at upload | §3.6 · CP-1-45 · CP-1-50 · CP-1-103 – CP-1-113 |
| QD-2 *(7 Nov; home AG-07, new Chapter 13)* | AG-08 is retired as a separate epic; officer's side to AG-07, client fill screens to CP-01, what is asked stays SA-01B, pre-case questionnaire AG-02 (SA1B-D87), employer questionnaire AG-17 (AG17-D67) | CP-01 is now the home of the client's questionnaire screens; "AG-08" citations replaced by this document, AG-07 Chapter 13 or SA-01B. Map of every old AG-08 item: `FINAL-Agent-FR/AG-08-RETIRED_where-did-it-go_2026-11-07.md` | §3.0 · §3.6 · CP-1-3 · CP-1-45 – CP-1-52 · CP-BR-4 · §6.B · §7 |
| QD-3 *(7 Nov; home AG-07 Chapter 13)* | The officer reviews from a "To review" list built from existing statuses; must-verify values are confirmed from the document | Pointer only: the client's "Something's wrong" notes and unanswered "Still true?" items reach that list; the client never confirms a value read from a document except its dates at upload (SA-1B-153) | CP-1-107 · CP-1-108 · CP-1-118 |
| QD-5 *(7 Nov; home AG-07 with CP-01 for client screens)* | (1) Every open ask is a to-do on the one case link, which shows only what is still open; reminders follow the firm's own reminder rows and list only what is missing. (2) "Review & sign" by each adult: summary, "All correct" / "Something's wrong", signing in the same sitting, record kept, "confirmed an older version", wording that it does not replace the government's declaration; a warning, never a block | New "Still needed" list and "Review & sign" screens. **Action from QD-5:** a lawyer or CICC adviser checks the confirmation wording before launch (wording set by QD-7) | §3.6a · §3.6b · CP-1-114 – CP-1-122 · §6.B · US-13 · US-14 |
| QD-6 *(7 Nov; home CP-01 Review & sign, AG-07 AG-7-21; closes Q26)* | Government forms in Review & sign are printed, signed and uploaded (or staff tick "Signed by client"), unless the pack marks the form edition as accepting e-signature (`signatureMethod`); "All correct" is recorded with AG-05's consent evidence; AG-5-61 rule 6 stands | No government form goes through AG-05's signing button; the confirmation record carries AG-05 consent evidence | §3.6b · CP-1-118 – CP-1-120 · US-14 · §13 Q26 |
| QD-7 *(7 Nov; home CP-01; closes Q27)* | Review & sign names no regulator: "This does not replace the government's own declaration; you will still sign that when your representative asks." | Exact wording set; Rule 7 and SA-01B BR-21 stand | §3.6b · CP-1-122 · §13 Q27 |
| QD-8 *(7 Nov; home CP-01; closes Q28)* | Each adult's Review & sign summary includes shared household facts | Summary shows the person's own facts and the household facts | §3.6b · CP-1-117 · US-14 · §13 Q28 |
| QD-9 *(7 Nov; home CP-01; closes Q29, Q30)* | The questionnaire can be submitted with gaps, no firm setting; missing items go straight onto "Still needed"; a private adult's open items show to the main client as a count only, never content | Submit with gaps; the gaps become Still needed items; count-only rule confirmed | §3.6 · §3.6a · CP-1-47 · CP-1-114 · CP-1-115 · §13 Q29, Q30 |
| QD-10 *(7 Nov; home SA-01B SA-1B-176, SA1B-D125)* | A correction is fixed once and reaches every form; "this form only" is for formatting; values that differ per application are filing-scope fields | No client screen asks "this application only" or "also update your record" | §3.6b · CP-1-121 |
| QD-11 *(7 Nov; home AG-07 AG-7-60, AG-7-117)* | A verified value stays in use; a later different typed value is flagged as a conflict for the officer | A typed value that differs from a checked one is flagged for the firm, never used silently | §3.6 · CP-1-108 |
| QD-20 *(7 Nov; home CP-01 CP-1-104, AG-07 AG-7-114)* | Staff, or the main client after a code check, can send another adult their own part; staff can take it back | "Send to" by staff or by the main client after a code check; staff take back | §3.6 · CP-1-104 |
| QD-21 A6, A7, A8 *(7 Nov; independent audit of AG-07 v3.13)* | A6: paper-signed forms create no e-sign request; an uploaded signed scan is "signed copy received" until staff check it. A7: count-only applies to a private adult; one set of Review & sign channel values; Review & sign per adult per case. A8: the summary is frozen when the adult opens it | "Signed copy received" label; count-only keyed to the private mark; channel list family link / own link / portal / in office, matching AG-07 C3.21; one Review & sign per adult per case; frozen summary | §3.6 · §3.6a · §3.6b · CP-1-50 · CP-1-104 · CP-1-115 · CP-1-117 · CP-1-119 · CP-1-120 · §6.B |
| CP1-D12 *(16 Nov)* | Client questionnaire links last 30 days, refreshed by every send; stop when the case closes | The link period in CP-1-110 | CP-1-110 |
| AG15-D3 *(16 Nov; home AG-15)* | One exposure rule: the "show questionnaire" toggle is dropped; the questionnaire shows in the client's portal once its link is sent; with the portal switch off, staff fill on behalf and no link is sent | Pointer only: CP-1-30 gains one line; no client screen changes | CP-1-30 |
| AG15-D5 *(16 Nov; home AG-15)* | The manual Nudge also lists open payments with their pay links, to the person billed | One pointer sentence; Still needed is unchanged | CP-1-116 |
| AG16-23 *(the product owner, 14 Oct; confirmed 16 Nov: "A"; Home: AG-16, AG-15)* | Client two-step sign-in is the client's own choice; the firm has no "require" setting; the built portal policy stays dormant and hidden. | CP-1-15 reworded: login asks for the second factor when the client turned two-step on; open question Q41 closed. | CP-1-15 |
| AG15-D9 *(the product owner, 16 Nov: "A"; Home: AG-15)* | R17 applied: what staff send is visible; three switches per case; no portal policy screen. | CP-1-27 (no agreement opt-in flag), CP-1-30 (no per-type gate), diagram (no `PortalAccessPolicy`). | CP-1-27, CP-1-30, C diagram |
| AG10-D4 *(17 Nov; home AG-10-85; pages AG-9-7 and AG-6-15)* · AG10-D17(5) | An upload link or pay link works while the firm still wants the thing; every no-login link keeps working when the portal is Suspended or Revoked, each ending by its own rule | Access table and doors paragraph say suspend and revoke stop sign-in only; CP-1-60 states the pay page texts (paid; cancelled) | §3.0 doors paragraph · access table (A) · CP-1-60 |
| AG10-D5(3)(4) *(17 Nov; home AG-10)* · AG10-D13(3) | Portal chat follows the WhatsApp alert and "Waiting on us" rules; a portal chat message that goes by email because the WhatsApp window is closed shows "Delivered by email" | One pointer sentence; the permission for a portal message stays open (AG-10 Part D7 item 71) | CP-1-67 |
| AG10-D1 *(17 Nov; home AG-10-59)* · AG10-D15(3)(6) | A General email is shown on each open case; the reply token is removed; the sender's linked cases decide the tag | CP-1-93(d) becomes a pointer to AG-10-59; (c) no longer names a reply token | CP-1-93 (c)(d) |
| AG09-D3 *(17 Nov; home SA-3-40, AG-9-2)* | The storage limit never refuses what comes from the client; the client never sees the firm's plan state | One sentence on the upload requirement and in §3.5 | CP-1-37 · §3.5 |
| AG09-D10 *(17 Nov; home AG-9-73)* · AG09-D13(5) *(18 Nov)* | "Can't send this?" on each requested document, with its answer shown on the Still needed list; on an any-one line with pack alternatives (SA-1B-152) the same button also offers "Send <alternative> instead" | Pointers only; the page for the no-login link is AG-9-7, so nothing needs a login | CP-1-38 · CP-1-114 · §3.5 |
| AG-9-26 *(home AG-09; AG09-D6(7))* | One document status list; the staff label "Sent back" is not shown to the client; a document request ends only by Accept or Not needed | The portal's document labels read AG-9-26's list; "Withdrawn" row removed | §6.B · CP-1-38 · CP-1-40 |
| AG09-D13(6) *(18 Nov; home AG-9-55)* | After an upload the client sees "Uploaded ✓ — we're checking it" | One line for the client, at once and while the scan runs or is unavailable | CP-1-39 · §3.5 · §6.B · US-3 |
| AG-9-58, AG-9-71 *(AG16-21; AG09-D2)* | A deleted or moved document leaves the portal on the next read | One sentence | CP-1-44 · §3.5 |
| SA1B-D92(15) *(home SA-1B-150)* · AG16-88 | The checklist is grouped by 11 fixed categories; the client's document names are English in Release 1 | The Documents tab groups by category | CP-1-44 · §3.5 |
| Citation repoint *(AG-09 v2.1 card IDs)* | Old AG-09 line numbers and the v1.26 path are replaced by v2.1 card IDs | Six citations repointed; the §3.5 data flow uses AG-9-26's statuses | §3.0 · §3.5 · §3.11 · CP-1-44 · §9 |


**Citation keys.** `AG-xx:n` = line *n* of the module version listed here, as read when this draft was written; several were superseded the same day by knock-on versions (AG-01 v1.9, AG-02 v1.7, AG-04 v1.4, AG-05 v1.7, AG-08 v1.5, AG-09 v1.5, AG-10 v1.6, AG-13 v1.8, AG-14 v1.7, AG-15 v1.5, AG-16 v1.6, AG-17 v0.3, AG-18 v1.1, 00-Overview v1.10) and the listed versions are now in `FINAL-Agent-FR/_archive/` — requirement IDs are unchanged, so cite by ID when in doubt. Versions read: AG-01 v1.8, AG-05 v1.6, AG-06 v1.4, AG-07 v2.3, AG-08 v1.4, AG-09 v1.4, AG-10 v1.5, AG-11 v1.8, AG-13 v1.7, AG-15 v1.4, AG-16 v1.5, AG-17 v0.2, AG-18 v1.0, `00-Overview` v1.9, `99-Phasing` v1.4. `V1.5-UI:` = `Expat V1.5/DevUI-main/src/`; `V1.5-API:` = `Expat V1.5/DevAPI-main/src/`. `XLSX` = `Corporate LMIA/Screen Expat ready - Agent v2.3 (1).xlsx`.

## Module CP-1: Client Portal App (individual and corporate)

### Module Index

0. **Decision log** (own + inherited)
1. **Purpose & Goal**
2. **Users & Jobs-to-be-Done**
3. **Functional Design** — 3.0 The boundary · 3.1 Access · 3.2 Home · 3.3 Case view and plain-language status · 3.4 My to-dos · 3.5 Documents · 3.6 Questionnaire (family link) · 3.6a Still needed · 3.6b Review & sign · 3.7 Sign · 3.8 Pay and receipts · 3.9 Messages and notifications · 3.10 Profile, family, locale · 3.11 Corporate specifics · 3.12 Branding as the client sees it · 3.13 Accessibility and mobile
4. **Detailed Functional Requirements** (CP-1-n)
5. **Business Rules**
6. **States** (access; work items as the client sees them)
7. **Key Entities**
8. **User Stories**
9. **Edge Cases**
10. **Access model**
11. **Scalability · Security · Performance**
12. **Reference Note** (V1.5 vs NEW vs CHANGED)
13. **Open Questions**

### Visual Overview

**A. Two planes, one data spine.** This document is the right-hand box. The left box is AG-15 (and AG-07 §3.1 for the staff client screen).

```mermaid
flowchart LR
    subgraph FIRM["Firm plane — AG-15 / AG-07 §3.1 · staff JWT · agent/* keys"]
        INV[Invite · suspend · revoke]
        VIS[PortalVisibilityConfig<br/>labels · toggles · portal switch]
        REQ[ClientWorkItems<br/>docs · questionnaire · invoice · agreement · message ask]
        BR[PortalBranding]
        MON[Engagement · access log]
    end
    subgraph CLIENT["Client plane — CP-1 · client JWT pool · client guards + record scope"]
        ACC[Activate · log in · devices]
        HOME[Home · to-dos]
        CASE[Case view · mapped status]
        DO[Upload · questionnaire · pay · sign]
        MSG[Messages]
    end
    INV -->|invite email| ACC
    VIS -->|decides what renders| CASE
    REQ -->|to-do list| HOME
    HOME --> DO
    BR -->|skins| HOME
    DO -.events: upload · submit · paid · signed.-> REQ
    ACC -.PortalActivityEvent.-> MON
    MSG <-->|AG-10 conversation| MON
    DATA[(Same Case · Documents · Responses · Invoices · Envelopes)]
    REQ --- DATA
    DO --- DATA
```

**B. Screen map — one shell, panels by Party kind (CP1-D3, decided).**

```mermaid
flowchart TD
    L[Firm-branded login<br/>host = firm subdomain] --> A{Identity}
    ACT[Activation link → set password] --> L
    RST[Forgot / reset] --> L
    A -->|PERSON| HI[Home — my cases · my to-dos · messages · payments]
    A -->|ORGANISATION contact| HC[Home — LMIA file roster · employer to-dos]
    HI --> CV[Case view<br/>mapped status rail · to-dos · documents · invoices · agreements · notes · messages]
    HC --> FV[LMIA file view<br/>mapped step + status · employer items by step]
    CV --> UP[Upload / camera]
    CV --> QW[Questionnaire wizard]
    CV --> PAY[Pay invoice → firm processor]
    CV --> SGN[Sign → AG-05 signing page]
    FV --> UP
    FV --> QW
    HI --> PR[Profile · family read-only · language · devices]
    HC --> PR
```

**C. Individual vs corporate journey (Release 1).**

```mermaid
sequenceDiagram
    participant F as Firm (AG-15)
    participant P as Client A (individual)
    participant E as Employer primary contact
    participant W as Worker (individual case)
    F->>P: Invite (branded, her locale)
    P->>P: Set password, log in
    P->>P: Upload · questionnaire · pay · sign (her to-dos)
    P-->>F: Two-sides-one-wire status flips
    F->>E: Invite (organisation, primary contact only)
    E->>E: Log in, sees in-scope LMIA files (step + status)
    alt portal switch ON for a file
        E->>E: Employer items grouped by step (docs, questionnaires)
    else switch OFF
        F->>F: Staff do every item; portal shows "received by your case officer"
    end
    Note over E: Never sees workers, milestones, candidates (Release 1)
    F->>W: "Create work permit case" → invite as individual client
    W->>W: Own case only — never the employer's portal
```

---

### 0. Decision log

**Decisions owned here**

| ID | Decision | Status | Where applied |
|---|---|---|---|
| **CP1-D1** | The client-facing portal app is specified in its own console document, separate from the Agent FR (the product owner, 5 Oct). | Decided | whole document |
| **CP1-D2** | It covers both client types: individual clients (applicant and family) and corporate clients (the employer) (the product owner, 5 Oct). | Decided | §2 · §3.2 · §3.11 |
| **CP1-D3** | One portal shell, with panels by client type (Party kind `PERSON` / `ORGANISATION`), not two separate apps — following AG17-D4 "nothing is built twice" (`AG-17:118`) and the staff-side equivalent AG-07 BR-27 (`AG-07:696`). | **Decided** (the product owner, 5 Oct, same day) | §3.1 · §3.2 · CP-1-4 · CP-1-19 – CP-1-21 |
| **CP1-D4** | Signing **hands off to the AG-05 signing page** (consent, fields, certificate) and returns the client to the portal; the portal never renders its own signing step. One signing engine for portal and emailed links (the product owner, 5 Oct). | Decided | §3.7 · CP-1-53 |
| **CP1-D5** | The client may edit only **phone, mailing address and preferred language**. **Email stays fixed** (it is the login); a change is sent to the firm as a request. Family and immigration facts change only through the questionnaire (the product owner, 5 Oct). | Decided | §3.10 · CP-1-73 |
| **CP1-D6** | *(revised same day)* **One conversation per client, each message tagged to one of the client's cases or to "General".** The portal shows one inbox with a case filter; the firm's case screen shows only messages tagged to that case. This is AG-10 BR-14's "one conversation per client" (`AG-10:454`) with a case tag — it replaces the earlier "one thread per case" (the product owner, 5 Oct). Tagging rules: CP-1-93. | Decided | §3.9 · CP-1-67 · CP-1-93 · §9 |
| **CP1-D7** | In Release 1 the employer portal shows **nothing about recruitment candidates** — no list, no counts, no notes; staff keep the candidate log. Follows AG-17-22 and US-4; AG-17-30's "visible in the employer's own file when the switch is on" does not apply in Release 1 (the product owner, 5 Oct). | Decided | §3.11 · CP-1-83 |
| **CP1-D8** | Staff **may send a manual portal invitation** to a client who is Not started (e.g. an imported client who asks for access). It is a deliberate staff action, like a manual message under AG18-D9, and **does not switch the client's automations on**; automated invitations stay blocked until the firm starts them (the product owner, 5 Oct). | Decided | §3.1 · CP-1-17 |
| **CP1-D9** | **Release 1: only the principal applicant has a portal login** and handles the whole family's to-dos, documents and questionnaire sections in the portal. Separate logins for adult family members are Release 2, if firms ask. AG-08's per-applicant questionnaire link (no account) stays available where the firm sends it (the product owner, 5 Oct). | Decided | §2 · §10 · CP-1-50 · CP-1-94 · *(7 Nov — QD-2: that per-applicant link is now the adult's own link of CP-1-104)* |
| **CP1-D10** | **Employer sees position counts only.** After the decision, each LMIA file in the employer's roster shows "Positions: N requested · N approved · N not approved" — no position rows, worker names, milestones or permit status; AG17-D49 is unchanged (the product owner, 5 Oct). | Decided | §3.11 · CP-1-95 |

**Knock-ons (all applied 2026-10-05)**

| Module | Change needed | Status |
|---|---|---|
| **AG-10** | Add a **case tag** (`caseId?`, null = General) to each `Communication` in the client conversation, with the tagging rules of CP-1-93 (reply keeps the tag; one open case → that case; case code → that case; else General; Sorter may only suggest; staff re-tag, audited) — CP1-D6. BR-14 itself is unchanged. | **Applied** (AG-10 v1.6 (AG-10-59), 2026-10-05) |
| **AG-15** | AG-15-34/-35 and BR-14 (`AG-15:404`) "client/case thread" → one conversation per client, tagged by case (CP1-D6). AG-15 §13 Q2–Q4, Q8 still say "demo"/"Phase-2". | **Applied** (AG-15 v1.5, 2026-10-05) |
| **AG-07** | §13 item 19 (email change of a client with portal access) — the client cannot change it (CP1-D5); AG-07 decides the firm-side handling of the request. | **Applied** (AG-07 v2.3 (AG-7-87, §13 item 19), 2026-10-05) |
| **AG-05** | Return-to-portal after signing from a portal to-do (CP1-D4). | **Applied** (AG-05 v1.7 (AG-5-53), 2026-10-05) |
| **AG-17** | AG-17-30 (`AG-17:727`) — candidate entries are not visible to the employer in Release 1 (CP1-D7); align with AG-17-22 / US-4. Employer roster shows position counts only after the decision (CP1-D10); AG-15-10 "step and status" gains the counts. | **Applied** (AG-17 v0.3 (AG-17-30, AG-17-90), 2026-10-05) |
| **AG-18** | AG18-D9 wording "no portal invitation … until switched on" (`AG-18:111`) to read "no **automated** portal invitation"; a manual invite is allowed and does not switch the client on (CP1-D8), consistent with `AG-18:140`. | **Applied** (AG-18 v1.1, 2026-10-05) |

**Inherited decisions (cited, not re-decided)**

| ID | Decision (short) | Source | Applied here |
|---|---|---|---|
| AG17-D38 | Release 1: only the employer's primary contact gets portal access; more seats later (the rider at the end of the Minder decision) | `AG-17:153`; applied `AG-15:29` | §3.11 · CP-1-16 |
| AG17-D51 | Release 2 includes "employer portal entry and seats" | `AG-17:166`, `AG-17:207` | §3.11 · CP-1-84, CP-1-85 |
| AG17-D12 | The worker's portal access is to their own individual case | `AG-17:127`; `AG-15:28` | §2 · CP-1-82 |
| AG17-D18 | One portal switch per file; staff can always step in | `AG-17:133`; `AG-15:26` | §3.4 · CP-1-30, CP-1-35 |
| AG17-D66 | Done on behalf: uploads and questionnaires yes; payments via offline payment; signatures never | `AG-17:181`; `AG-15:25` | §3.4 · §3.7 · CP-1-33, CP-1-57 |
| AG17-D49 | Employer portal: LMIA files only — no worker milestones, consent tick or status feature (withdraws D21) | `AG-17:164`; `AG-15:27` | §3.11 · CP-1-81 |
| AG1-D18 | Clients: several devices at once, no short idle timeout; a session ends after 28 days unused (built platform setting; AG01-29(1)) and there is no firm session setting (AG1-D20) | `AG-01:49`; `AG-15:17` | §3.1 · CP-1-7, CP-1-8 |
| AG1-D20 | A firm has no session setting; the firm session policy (AG-16-23) is withdrawn, and a client session ends after 28 days unused (built platform setting; AG01-29(1), 18 Oct). A password change or a second-step reset ends all of the client's other sessions at once (AG-1-67). Portal session tokens SHALL NOT be readable by page script — Release 1, decided (the product owner, 8 Oct) | `AG-01` v1.16 | §3.1 · §11 · CP-1-8, CP-1-91, CP-1-96 · CP-BR-11 |
| AG18-D9 | Imported clients are quiet ("Not started") — no portal invitation, chase or link until switched on | `AG-18:111` | §3.1 · CP-1-17 |
| AG18-D10 | Quiet carries over; skip if any record or the recipient is QUIET; a portal account created counts as "worked on" | `AG-18:112` | §3.1 · §9 |
| AG11-D6 | WhatsApp inbound and in-window replies in Release 1 (revised by D18) | `AG-11:32` | §3.9 |
| AG11-D18 | Proactive outbound WhatsApp in Release 1 with provider-approved templates and email fallback; preferred channel per client; SMS Release 2 | `AG-11:44` | §3.9 · CP-1-69 |
| FD-68 | One agent, one account, one country | `00-Overview:155` | §3.3 (pack-driven steps) |
| AG7-D2 | The client's own portal screens are specified in `FINAL-ClientPortal-FR/CP-01` | `AG-07:199` | whole document *(added beyond the brief — it names this file)* |

---

### 1. Purpose & Goal

**What it is.** CP-1 is the web app a firm's client signs into: an individual applicant (and, where the firm allows, their family) or an employer's primary contact. It renders what the firm exposed through AG-15 and lets the client do their part — upload, answer, pay, sign, reply — so the file is never waiting on an email thread.

**Why it exists now.** The Agent FR explicitly does not specify "the client portal's own UI" (`00-Overview:140`); AG-15 says the app "is specified in its own console document" (`AG-15:125`, `AG-15:159-166`); AG-07 points here (AG7-D2). Without this document, every AG requirement tagged "(exists, client app)" (AG-15-3, -20, -22) and every "the client sees…" clause in AG-05/06/08/09/10/13/17 has no owner.

**Outcome.** "The client is never the silent bottleneck" (`AG-15:127`) holds only if the client side is fast, clear and trustworthy: every ask is a visible to-do in the client's language, finishing it updates the firm instantly (two-sides-one-wire, `99-Phasing:84`), and the client never sees anything internal.

**What it is not.** It is not the firm's control plane (AG-15), not the staff client screen (AG-07, AG-7-69 onward), not the signing engine (AG-05), not the payment rail (AG-06), not the message store (AG-10). CP-1 renders and fulfils; it owns no business rule that a firm-side module already owns.

---

### 2. Users & Jobs-to-be-Done

| User | Who | Jobs-to-be-done | Release |
|---|---|---|---|
| **Individual principal applicant** ("Client A") | The firm's individual client (`ClientCustomer`; Party `PERSON`) | "Tell me exactly what you need from me, in my language; let me upload from my phone, answer once, pay and sign without calling; show me my file is moving." (`AG-15:149`) | 1 |
| **Accompanying spouse / adult dependant** *(no portal login in Release 1 — CP1-D9; the main client fills their tab, or sends it to them — CP-1-104)* | A person on the case with their own person record (X-2; AG-07 AG-7-107) | "Fill in my own details privately; my partner should not see my passport or finances unless I agree." Reached through their own tab on the family link, or their own link once the main client presses "Send to" (CP-1-103, CP-1-104). Separate portal logins are Release 2 (CP1-D9). | 1 (link) · 2 (login) |
| **Employer primary contact** | The organisation party's primary contact; the only employer seat in Release 1 (AG17-D38) | "Show me our LMIA files and which documents and confirmations are mine; let me do them online." (`AG-17:285`) | 1 |
| **Foreign worker** | A person on an LMIA position, invited only once their own individual case exists (AG17-D12) | "Upload my passport and credentials once and see my permit's progress." (`AG-17:286`) — served as an individual client, never through the employer's portal (AG-15-46). | 1 |
| *(later)* Additional employer seats | Further employer contacts (`CORPORATE_SEAT`) | Per-seat scope (AG-15-12) | 2 |

**Design implication.** The protagonist is a non-expert on a phone, often in a second language, anxious about an outcome. Every screen answers three questions: *what do I need to do*, *by when*, *is my file moving*.

---

### 3. Functional Design

> Each sub-section: how it works · key screens · data flow · AG requirements fulfilled · individual vs corporate. Line citations sit here; §4 repeats only the requirement IDs.

#### 3.0 The boundary

**How it works.** AG-15's test is binding: a logged-in firm employee doing it → AG-15 or AG-07; the logged-in client doing it → CP-1 (`AG-15:125`, `:166`). The planes share Case, Documents, responses, Invoices and envelopes but never an identity, session, permission model or screen (`AG-15:163-165`). Client endpoints use client guards plus record scope and never carry or check an `agent/*` key (`AG-15:163-164`; BR-1 `:391`).

**Doors outside the portal.** Four client doors exist without a portal login: the family link and an adult's own link (CP-1-103, CP-1-104, CP-1-110; home: this document since QD-2), the document by-code endpoint (AG-9-7), the signing link (AG-5-19 `AG-05:377`) and the hosted pay link (AG-6-15 `AG-06:355`). CP-1 does not replace the last three; a portal to-do for the same item writes the same record (judgment — §13 Q12). *(changed 17 Nov — AG10-D4, AG10-D17(5))* Every no-login link keeps working when the client's portal is Suspended or Revoked: suspend and revoke stop sign-in only. Each link ends by its own rule (AG-10-85).

**Data flow.** Request → client JWT `{id, clientType, clientId}` (`AG-15:161`) → client guard → scope from identity, never from a client-supplied id (BR-2 `AG-15:392`) → `PortalVisibilityConfig` filter (AG-15-17 `:337`) → response.

**Fulfils:** AG-15 BR-1 – BR-3, AG-15-17. **Individual vs corporate:** same doctrine; corporate scope key = organisation party (Release 2: `CORPORATE_SEAT`, BR-2).

#### 3.1 Access — invite, activate, log in, reset, sessions; paused, removed, quiet

**How it works.**
- **Entry.** Each firm's portal lives on its portal host (AG-1-6/-7 `AG-01:348-349`; routing `:205`). The host resolves the firm, loads its branding before login and scopes the credential lookup to that firm, so one email can be a client of two firms.
- **Invite → activate.** The firm invites (AG-15-1); the client gets a branded email in their locale (AG-15-28, -37) and sets a password through a single-use, short-lived link → `ACTIVE` (AG-15-3; BR-4 `AG-15:394`). An expired or used link shows "link expired" with a way to get a new one (`AG-15:529`).
- **Log in.** Email + password on the firm's page; no Individual/Corporate picker — the identity decides the panels (CP1-D3). Only `ACTIVE` signs in (BR-5 `:395`). MFA where firm policy requires (AG-15-41 `:375`; default §13 Q2).
- **Forgot/reset.** Enumeration-safe, single-use 10-minute token (`AG-15:394`, `:603`).
- **Sessions.** Several devices at once; no idle or maximum-time logout, and no firm session setting (AG1-D20; AG-15-42/-43 `:378-379`). A password change or a second-step reset ends all other sessions at once (CP-1-96). Sign out here or everywhere.
- **Paused / removed.** Suspension → next request shows "access paused"; revocation → every session ends at once, "access removed" (AG-15-4/-6; `:531-532`). Data kept (BR-6 `:396`). Re-invite re-prompts required consent (AG-15-8).
- **Not started (quiet).** No automated portal invitation to a quiet client (AG18-D9 `AG-18:111`; AG-18-60 `:391`). For an `ACTIVE` client, quiet stops automated messages only, not login (judgment — §13 Q11).

**Key screens.** Branded login · set password · link expired · forgot/reset · MFA challenge · access paused · access removed · My devices (proposed).

**Data flow.** Activation: token → password hash → `ACTIVE` → `PortalActivityEvent(LOGIN)` → `client-activated-portal` to the officer (`AG-15:184`). Login: firm-scoped credential → status check → `ClientPortalSession` (hashed refresh, IP, UA) → `lastPortalLogin` → audit (AG-15-38).

**Fulfils:** AG-15-1 (receiving), -3 – -9 (client side), -36, -41 – -43; BR-4 – BR-6. **Individual vs corporate:** same flow; the employer identity is the organisation's primary contact (AG-15-10 `:328`); seats Release 2 (AG-15-12).

#### 3.2 Home per type

**How it works.** One shell; panels follow Party kind. **Individual:** open to-dos across in-scope cases (earliest due first, undated last); each case card with mapped status, amount due, latest unread message. **Corporate:** the firm-set roster of LMIA files with step and status (AG-15-11 `AG-15:329`, `:191`) and, where a file's switch is on, the employer's open items grouped by file then step (AG-17-21 `AG-17:716`). **Nothing shared:** "your firm hasn't shared anything yet", never an error (`AG-15:534`).

**Key screens.** Home (individual) · Home (corporate) · case/file switcher · empty state. **Data flow.** Identity → in-scope cases → per case: config → visible open work items → mapped status → render.

**Fulfils:** AG-15-11, -14, -18, -47. **Individual vs corporate:** own cases vs firm-set roster.

#### 3.3 Case view and plain-language status

**How it works.** The client sees only the label the firm mapped for the current step; internal step names, assignments and workflow never reach the client (AG-15-15 `AG-15:335`; `:207`, `:216`). The rail is built from the case's own steps — platform delivery steps, the filing's pack government steps, then Decision, After decision, Closed (AG-7-9/-10 `AG-07:563-564`) — with labels from `stageLabelMapJson` (`AG-15:455`), never a hardcoded list (V1.5's nine-step list, §12).
- **Unmapped step** → show the last mapped step reached (judgment — §13 Q5).
- **Decisions** reach the portal (`AG-07:481`) only as mapped labels; wording is SME content with no implied promise (`AG-15:671`).
- **Firm-service case** *(new 25 Oct — MS-D16(6))*: no step rail and no mapped labels; the case card and header read **In progress** while the case is open and **Done** once the firm marks it done. To-dos, documents and payments work as on any case.
- **Never shown:** readiness, deficiencies, CRITICAL warnings, waivers, internal notes, team workflow, other clients (BR-3 `AG-15:393`; AG-13 BR-4 `AG-13:401`).
- **Shown when enabled:** client-visible notes and timeline subset (AG-13-21 `AG-13:355`, AG-13-33 `:365`); firm-produced documents (`AG-15:208`); executed agreement where opted in (AG-5-44 `AG-05:416`).
- **Contact:** firm display name and support contact (AG-15-26); officer name open (AG-15 Q7 `AG-15:666`); staff personal details hidden unless opted in (BR-16 `:406`).

**Key screens.** Case header (code, program as the firm labels it, mapped status) · rail · this case's to-dos · Documents · Questionnaire · Payments · Agreements · Updates · Messages. **Data flow.** Scoped case → config → step + history → label map → allowed sections → server-filtered notes/timeline.

**Fulfils:** AG-15-14 – -17; AG-7-9, -10; AG-13-21, -33; AG-5-44; "plain-language status" (`99-Phasing:19`). **Individual vs corporate:** an LMIA file shows the corporate journey steps (`AG-07:347`) through the same mapping — "the same steps, but only their items" (`AG-17:497`).

#### 3.4 My to-dos

**How it works.** Every firm ask is a `ClientWorkItem` — document request, questionnaire, invoice, payment request (deposit or trust request), document to sign, message ask (AG-15-18 `AG-15:340`; changed 25 Oct — MS-D6, AG05-D1). It appears only if its type is enabled, the file's switch is on, and it is in scope (`AG-15:242`; AG-15-47 `:385`). Each shows a plain title in the client's locale, due date, status label (§6.B) and any Needs replacing reason. Finishing it flips the firm side and notifies the officer (AG-15-25 `:347`). Staff completion on the client's behalf shows "received by your case officer on <date> ✓" (AG-15-44 `:382`); a later client upload of the same item is kept for review (`:543`). Switch off → no to-dos, status still shown (`:545`). A withdrawn item leaves the list; earlier uploads stay in documents (judgment).

**Key screens.** To-do list (home, per case) · each to-do opens its flow. **Data flow.** Item created → filtered (config, switch, scope) → client fulfils → completion event → status → officer Notification → audit.

**Fulfils:** AG-15-18, -19, -21, -23 – -25, -44, -47; BR-7 `AG-15:397`. **Individual vs corporate:** the employer's to-dos are its items per in-scope file, grouped by step (AG-17-21).

#### 3.5 Documents

**How it works.** Upload against a requested item: the server validates type and size before issuing a short-lived, content-type-locked presigned PUT; the file goes straight to storage (AG-9-1, AG-9-2). Every client upload is added as a part of the document's current version, whatever its status; it never replaces a file (AG19-D6, AG19-D18, AG19-D19). On an Accepted document the status stays Accepted. Home: AG-9-65 rule 2 in `FINAL-Agent-FR/AG-09-document-management_v2.1_2026-11-18.md`. After an upload the client sees "Uploaded ✓ — we're checking it", and the same line until the scan is clean (AG-9-55 rule 1; AG09-D13(6)); an infected or unscannable file is never served. Only an infected file asks the client to upload again; a file the scanner could not check stays on that line until the scan completes (AG-9-20, AG-9-21, AG-9-55). A Needs replacing document shows the reason in the client's language and re-opens the to-do (AG-15-21 `AG-15:343`; BR-8 `:398`; AG-9-10). Camera capture with multi-page assembly on phones (AG-9-4); multi-page capture is AG-19's phone scan (CP-1-41; AG19-D10). A password-protected PDF is unlocked before upload, for a questionnaire request or a document requested separately, after the prompt of CP-1-97 (rule home: AG-9-69): on the client's device, or on ExpatReady's own server if the build trial shows the browser cannot unlock (AG19-D49, AG19-D51, AG19-D58). Names are English in Release 1, translation-ready (AG16-88; AG-9-12 rule 8).
- Upload is allowed against requested **or** Needs replacing items (AG-7-18 `AG-07:574`) — V1.5 omits `REQUESTED` (§12).
- Viewing uses short-lived GETs issued only for in-scope documents (AG-5-42 `AG-05:414`; `AG-15:599`) — V1.5 signs any key (§12).
- No client delete and no client replace: a client upload always adds a part (AG19-D18; AG-9-67 is staff-only). The spreadsheet's "edit, delete & view" conflicts (§13 Q16).
- A client's upload is never refused because of the firm's storage limit, and the client never sees the firm's plan state (AG-9-2 rules 7–8; AG09-D3).
- Each requested document offers **Can't send this?**. The three answers, the chase pause and, on an any-one line with pack alternatives, **Send <alternative> instead** are AG-9-73's (AG09-D10; AG09-D13(5)). The same button is on the no-login upload page (AG-9-7), so nothing here needs a login (AG16-92).
- The Documents tab groups the checklist by the 11 fixed categories, in the order of SA-1B-150. A document deleted or moved to another record leaves the portal on the next read (AG-9-58; AG-9-71).

**Key screens.** Documents (to provide / checking / accepted / upload again / received by your case officer / not needed) · upload sheet (picker, camera, pages, progress) · Needs replacing card · viewer. **Data flow.** Slot request (scoped, validated) → PUT → file Checking → clean → document Received → staff Accept, or Needs replacing with a reason → client notified (AG-9-26; AG-9-10).

**Fulfils:** AG-15-19 – -21; AG-7-18; AG-9-1, -2, -4 – -6, -10, -12, -14, -20, -21, -58, -71, -73; BR-8. **Individual vs corporate:** employer documents on in-scope files when the switch is on; workers upload in their own case.

#### 3.6 Questionnaire (family link)

**Home.** Since QD-2 (the product owner, 7 Nov) this section is the home of the client's questionnaire screens. AG-08 is retired. What is asked, each field's scope and its "Still true?" rule are SA-01B's (SA-1B-1, SA-1B-130, SA-1B-132). The case officer's side (the Questionnaire tab, statuses, "To review", sending and sending back) is AG-07 Chapter 13. The pre-case questionnaire (PQR) stays in AG-02 (SA1B-D87); the employer's questionnaire stays in AG-17 (AG17-D67). Where each old AG-08 rule went: `FINAL-Agent-FR/AG-08-RETIRED_where-did-it-go_2026-11-07.md`. Requirement tags in this document that still cite an AG-8-x ID or an `AG-08:n` line point to the archived `FINAL-Agent-FR/_archive/AG-08-smart-questionnaire_v1.15_2026-10-27.md`; they record where a rule came from, and the map gives its new home.

**Key terms.**
- **Family link**: one no-login link per case, sent to the main client (the case's client). It opens one tab per person on the case (QD-1; SA1B-D65).
- **Tab**: one person's questions, worked out from the pack for each of that person's filings (QD-1).
- **Own link**: a link to one adult's tab only, sent by the main client with "Send to <name>" (SA1B-D65 Decision 12; SA1B-D83).
- **Household question**: a field with scope Household (marriage date, children's list). It is asked once on the family link (SA-1B-130, SA-1B-75).
- **"Still true?"**: a changeable fact the firm already holds for this person, shown pre-filled with "Yes, still true" and "Change it" (SA-1B-132, SA-1B-266).

**How it works.** When a case opens, or a filing is added, ExpatReady works out each person's questions per filing from the pinned pack and the main client gets **one family link** (QD-1; AG-07 Chapter 13 sends it). The link opens on the **Still needed** list (§3.6a), then a **tab per person**. Each tab is a step-by-step wizard: sections, progress, autosave per answer, resume at the same question, conditional questions, inline validation, inline document upload, review-before-submit and submit (CP-1-45). Answers are checked on the server (CP-1-46). Conditions are evaluated live as the client answers and again on the server; a hidden answer is kept but not used (CP-1-109). The client may submit with gaps; the answered questions lock to a read-only view and each missing answer goes straight onto Still needed (CP-1-47; QD-9). A sent-back question re-opens only that question, with the firm's note (CP-1-48).
- **Household questions** are asked once and shown read-only on the other adult's tab. The current home address offers a live "Same as <main client>"; a past address offers a one-time copy (CP-1-106).
- **Returning client.** Identity facts the firm already holds (date of birth) are not asked again. Changeable facts (address, job, marital status, travel) show "Still true?". A filing fact is asked again on a new filing (CP-1-107).
- **A checked value stays.** If the client types a value that differs from one the firm already checked against a document, the checked value stays in use and the new one is flagged for the firm on its To-review list; it is never used silently (QD-11; CP-1-108).
- **Upload first.** A tab opens with upload prompts for documents that supply answers ("Upload your passport — we'll fill these in for you"). With AI on, those questions are hidden while a readable document exists. The client confirms or types the issue and expiry dates at upload; every other value read from a document is confirmed by staff, not by the client (CP-1-108).
- **Another adult.** The main client may fill another adult's tab. Staff, or the main client after a code check, may send that adult their own part (**"Send to <name>"**); staff can take it back (QD-20). While the adult is marked private (sending switches it on, SA1B-D83; staff may also tick it), the main client sees only that adult's progress, not their answers, documents or forms (CP-1-104; QD-9, QD-21 A7).
- **Minors.** Nothing is sent to a person under 18. A parent answers on the child's tab; the second parent sees the child's tab read-only through their own link (CP-1-105).
- **Language.** The client switches language at any time; a pack string with no translation shows in English (CP-1-49).

**Worked example.** Client B opens the family link for case C-2026-00012. It shows "Still needed: 9 items", then three tabs: Client B, Client A, Client D (10). On Client B's tab, "Upload your passport — we'll fill these in for you": he photographs it, confirms the expiry date 14 Mar 2031, and is not asked his name, date of birth or passport number (AI on). Client B answers the marriage date once; Client A's tab shows it read-only. Client B presses "Send to Client A"; Client A gets her own link, enters the code sent to client-a@example.com, and fills her tab. Client B now sees "Client A: 4 of 6 sections done", not her answers. Client B fills Client D's tab himself.

**Key screens.** Family link home (Still needed + tabs) · tab wizard · upload-first prompt with date confirmation · "Still true?" card · "Send to" dialog · own-link code check · review · submitted · locked view · sent-back view. **Data flow.** Family link token → case → tabs per person per filing (pinned pack version) → autosave (server-validated) → facts recorded once per scope (SA-1B-130; AG-07 Chapter 13) → submit → completeness → lock → status on the officer's Questionnaire tab (AG-07 Chapter 13).

**Fulfils:** QD-1, QD-2; AG-15-22, -43; SA-1B-10, SA-1B-75, SA-1B-130, SA-1B-132, SA-1B-153, SA-1B-262, SA-1B-266, SA-1B-269. **Individual vs corporate:** the employer fills the employer questionnaire in the portal — onboarding once per employer, offered to confirm or update on the next file; pre-filing per file (CP-1-52; rules AG-17, AG17-D67).

#### 3.6a Still needed

**How it works.** The case link (the family link, an own link, and the portal case view) opens on **one "Still needed" list** (QD-5 (1)). It shows only what is still open: missing answers (including those left when the client submitted with gaps, QD-9), missing documents, sent-back questions and forms still to sign. Each item shows the firm's note where staff wrote one (a send-back note, a rejection reason, a request note). Tapping an item opens the place to do it. A done item leaves the list at once; nothing done is listed. The list is calculated from existing statuses (AG-15-18 work items; AG-07 Chapter 13), not kept separately.
- **Privacy.** The list follows the tabs' visibility: for an adult marked private (QD-21 A7), the main client sees only a count ("Client A: 3 still needed"), never the items' content; an own link shows only that adult's items (QD-9; Decision 12 rule 1; SA1B-D83).
- **Reminders.** CP-01 sends nothing. Reminders come only from the firm's own reminder rows on the Automatic messages page (AG-12; timing AG-12-114; upload reminders by the Missing-document chase, SA5-X27). Each reminder lists only what is still missing when it is sent and carries the no-login link (AG-10-85). A "Not started" client gets none (AG18-D9).

**Worked example.** Client A's own link shows "Still needed: 3" — "Language test result (upload)", "Work history: dates for 2019 job — your adviser asks: please add the month you started", "Sign IMM 5476". She uploads the result; the list shows 2. Client B's family link shows "Client A: 2 still needed".

**Fulfils:** QD-5 (1); AG-15-18, -25; AG-12-114 and SA5-X27 (pointers). **Individual vs corporate:** the employer's open items per in-scope file (CP-1-78) use the same list.

#### 3.6b Review & sign

**How it works.** When staff press **"Send for review & sign"** (AG-07 Chapter 13 owns the button), each adult it covers gets one Review & sign per case, covering all their filings on the case (QD-21 A7, A8); a parent does it for a minor (QD-5 (2)). It opens from the no-login link (AG-10-85) or the portal, and is built for a phone.
1. **Summary.** A plain-language summary of the person's own facts and the shared household facts (marriage date, children's list), grouped by topic ("About you", "Your family", "Your travel", "Your work") (QD-8). The summary is frozen when the adult opens it: later changes do not alter what is on screen (QD-21 A8).
2. **Answer.** "All correct", or "Something's wrong" with a note. "All correct" is recorded with AG-05's consent step and evidence (AG-5-18, AG-5-20, AG-5-54; QD-6). A flag goes to the officer's To-review list (QD-3; AG-07 Chapter 13).
3. **Sign in the same sitting.** The forms that need this person's signature are listed. A government form is printed, signed and uploaded: the person downloads it, prints, signs and uploads it (shared client upload component, CP-1-97; phone scan, CP-1-41), or staff tick "Signed by client" (AG-07 AG-7-21). Only where the pack marks that form edition as accepting an electronic signature (`signatureMethod`, SA-1B-102) does the person sign it electronically. Government forms are never sent through AG-05's signing button (AG-5-61 rule 6 stands; QD-6), and a paper-signed form creates no e-sign request. An uploaded signed scan shows "Signed copy received" until the firm checks it (QD-21 A6). Nobody signs or ticks a declaration for the person (CP-1-57; SA-1B-30).
4. **Record.** ExpatReady keeps the time, the exact (frozen) version of the facts shown, the channel (family link, own link, portal or in office (one list, the same values as AG-07 C3.21)) and AG-05's consent evidence with the consent-text version (QD-6).
5. **Changes later.** If a fact in the summary changes afterwards, the confirmation becomes "confirmed an older version". The person sees "Your details changed since you confirmed — please review again" when they next open it; staff decide whether to send it again (AG-07 readiness). Nothing re-sends by itself (AG16-76). A correction is fixed once and reaches every form; the client is never asked whether a change is for "this application only" or should "also update your record" (QD-10; SA-1B-176).
6. **Wording.** The screen says: "This does not replace the government's own declaration; you will still sign that when your representative asks." It names no regulator (QD-7; Rule 7, SA-01B BR-21). A lawyer or CICC adviser checks the wording before launch (QD-5 Action).
It is a readiness warning for staff when missing, never a block (QD-5; Rule 7).

**Worked example.** Client C presses "Send for review & sign" for Client B and Client A. Client B opens the link on his phone, reads "About you: Client B, born 2 May 1988 in Pune, India …", taps "Something's wrong" and writes "My middle name is Client N". Client A, on her own link, sees her facts and the marriage date, taps "All correct" (consent ticked), then downloads IMM 5476, signs it on paper and uploads a phone scan. The record shows: 9 Nov 2026 18:42, facts version 14, own link by email, consent text v3. On 12 Nov Client C corrects Client A's address; her confirmation shows "confirmed an older version", and her link reads "Your details changed since you confirmed — please review again".

**Fulfils:** QD-5 (2), QD-3 (pointer); AG-5-18, -20, -54, AG-5-61 (pointers); SA-1B-27, SA-1B-30. **Individual vs corporate:** individual filings in Release 1; employer signatures follow AG-17 and AG-05 (AG-5-50).

#### 3.7 Sign (never on behalf) *(changed 25 Oct — AG05-D1, AG05-D2, AG05-D3)*

**How it works.** Any document sent for signature (a retainer, a letter, any PDF in the client's Documents; AG05-D1) is a to-do for each client signer (AG-15-24 `AG-15:346`). The emailed no-login link and the portal to-do open the same public signing page. Opening it hands the client to the AG-05 signing page for their own recipient token — document, consent recital in their language with an affirmative tick, their fields (`AG-05:231`; AG-5-19/-20 `:377-378`). CP-1 builds no second signing flow (judgment — §13 Q13). Several client signers sign in any order, each with their own link, and each to-do reads "You signed — 1 of 2 signed" until the last has signed (AG05-D2); the firm signs after all clients, and when the representative's stored signature was applied at send there is no firm step (AG05-D3). The to-do reads "signed by you — waiting for your firm" only while the firm still has to sign, then "signed", with the signed copy and certificate (AG-5-31 `:397`; AG-5-44). Expired, voided or declined closes the to-do; a re-issue is a new to-do (AG-5-32 – -35 `:400-403`). A signature is never shown as received by staff; a paper signature on any document shows "signed on paper" (AG-15-45 `AG-15:383`; AG-5-39 `AG-05:409`; AG05-D1(4)).

**Key screens.** Agreement to-do · signing hand-off · return/status · executed-copy download. **Data flow.** Envelope sent → one work item per client signer `sent` → VIEWED → consent → sign → `CLIENT_SIGNED` (per signer) → all clients signed → countersign only when no stored signature → `EXECUTED` → `envelope.signed` → work item `signed` → copy + certificate emailed.

**Fulfils:** AG-15-24, -25, -45; AG-5-19 – -21, -24 – -26, -31 – -35, -39, -44. **Individual vs corporate:** a corporate retainer is signed by the "signs for the organisation" recipient (AG-5-50 `AG-05:428`), who may not be the primary contact; the primary contact then sees status only (judgment — §13 Q14).

#### 3.8 Pay and receipts

**How it works.** The client pays a deposit request, a trust request or an invoice by the **no-login pay link in the email** (email-first, AG16-92; MS-D6(3)); a portal item for the same request opens the same link. No saved card is ever charged (MS-D22(1)). A deposit request shows "Pay by card" only when the firm connected a trust payment account; otherwise it shows only the firm's trust payment details (MS-D10, MS-D20(2)). Exposed invoices show lines, tax, currency, due date, balance (AG-15-23 `AG-15:345`). Pay creates a payment on the **firm's own** processor account in the invoice currency, with strong customer authentication by the processor (AG-6-14/-15 `AG-06:354-355`). Paid only from the verified webhook; the return page says "confirming" (AG-6-17 `:357`). Every payment, online or recorded offline by staff, gives a numbered receipt and shows as received: a **trust receipt** for an advance payment and a **payment receipt** naming the invoice for an invoice payment, from one number series (MS-D6(5); AG-6-22 `:364`; AG-6-43 `:399`); a trust receipt names who paid (MS-D19(4)). The portal lists the **statements** the firm sent (MS-D21(16)). The firm's offline payment instructions sit beside each payable invoice (`AG-06:141`; NEW). Invoices go only to their Bill to party (AG-6-41 `:397`). No connected processor → no Pay action. A payment plan schedule does not exist (withdrawn, MS-D21(19)). The client sees the **trust balance per case**, for example "Held in trust for your work permit: CAD 1,500" (MS-D24(5); CP-1-101). Online card payment is for the full amount only; a part payment is made offline and recorded by staff (§13 Q15).

**Key screens.** Payments (to pay / partly paid / paid / overdue) · invoice · pay hand-off · confirming · receipts. **Data flow.** Pay → PaymentIntent (firm account, amount + currency, idempotency key) → processor → verified webhook → Payment + recompute → receipt → `invoice.paid` → work item `paid` → officer notified.

**Fulfils:** AG-15-23, -25; AG-6-14, -15, -17, -21, -22, -41, -43. **Individual vs corporate:** the employer sees invoices billed to the organisation on in-scope files; a worker-case invoice billed to the employer has no surface (§13 Q19).

#### 3.9 Messages and notifications, channel and consent

**How it works.** Where enabled (`AG-15:211`; BR-14 `:404`), the client reads and writes a secure thread with the firm; attachments pass the AG-09 scan (`AG-15:277`). *(25 Oct, later — AG19-D58)* A password-protected PDF attachment gets the password prompt before upload (CP-1-97; rule home AG-9-69). The attached file also reaches the record's To file list for staff (AG19-D61; rule home AG-9-68). Firm messages carry the firm's brand (`:273`). Disabled → thread hidden, history kept (`:553`). There is **one conversation per client** with the firm, and **each message is tagged** to one of the client's cases or to "General" (CP1-D6); the client filters the inbox by case, and writing from inside a case tags it to that case (CP-1-93). Client notifications are branded, in the client's locale, on the preferred channel — email, or WhatsApp via a provider-approved template with email fallback — and ~~deep-link into the portal behind login~~ carry a no-login token link for any action, a signed-in client landing in the portal (AG-10-85, AG16-92) *(changed 18 Oct — AG16-92)* (AG-15-28/-37 `AG-15:352`, `:367`; AG-10-56/-57 `AG-10:433-434`; AG11-D18). They are transactional; opt-outs are honoured; nudges stop once the client acts (BR-11 `AG-15:401`; AG-10-22 `AG-10:376`; AG-15-32). Quiet clients get no automated message (AG-18-60). A "What's new" list in the portal is proposed.

**Key screens.** Messages · composer with attachment · What's new (proposed). **Data flow.** Client send → guard → AG-10 `Communication`/`ChatMessage` → staff Notification → audit; staff send → consent gate + quiet check → thread + client notification.

**Fulfils:** AG-15-28, -32, -34, -35, -37; AG-10-16, -18, -22, -24, -33, -56, -57; BR-11, -14. **Individual vs corporate:** the employer's thread belongs to the organisation (V1.5's `sentByCorporateCustomerId`, `AG-10:535`, moves to the organisation party).

#### 3.10 Profile, family, locale

**How it works.** **Profile:** the client sees contact details and may edit only phone, mailing address and language (CP1-D5) — recorded as self-declared with provenance (AG-8-25) and notified to the officer; immigration facts change only through the questionnaire (BR-8 `AG-07:677`); email is not self-service: "Change my email" sends a request to the firm (CP1-D5), which AG-07 handles (`AG-07:1106`). **Family:** read-only list from the single-source family unit; changes go through the questionnaire (AG-7-79 `AG-07:654`; AG-8-28) — V1.5 allows direct add/edit (§12). **Language:** chosen from the firm's offered locales (AG-15-41), stored as `preferredLocale`, driving portal and messages, firm-default fallback (AG-15-36/-37; BR-10 `AG-15:400`). **Security:** change password, sign out everywhere, My devices (proposed mirror of AG-15-39).

**Key screens.** Profile · family · language · security. **Data flow.** Edit → schema validation → profile write with provenance → audit → officer notified; locale → identity → next render/send.

**Fulfils:** AG-15-36, -37, -39 (mirror), -41; AG-7-79; AG-8-25, -28. **Individual vs corporate:** the organisation's profile is maintained by staff and the onboarding questionnaire; the primary contact edits only their own phone and language (proposed).

#### 3.11 Corporate specifics

**How it works.**
- **Roster:** only the LMIA files the firm put in scope, with step and status (AG-15-11; BR-13 `AG-15:403`).
- **Items:** with a file's switch on, the employer's items grouped by step — employer documents, onboarding and pre-filing questionnaires, message asks (AG-17-21 `AG-17:716`; `:438`; `:497`); staff may step in (AG17-D18); "Request outstanding items" links here (AG-17-82 `:786`).
- **Employer documents:** held on the employer client and requested on in-scope files, validity shown where set (AG-7-83 `AG-07:658`; AG-9-41), within the visibility config.
- **Hidden in Release 1:** worker names, milestones, consent, status updates (AG17-D49); workers' cases (AG-15-46 `AG-15:384`; `AG-17:616`); recruitment channels and candidates — no list, counts or notes (CP1-D7; AG-17-22 `AG-17:719`; US-4 `:938`; AG-17-30 `:727` to be aligned); inspection pack, waived warnings and sign-off (US-10 `AG-17:959-960`). Positions: **counts only** after the decision — requested, approved, not approved (CP1-D10, CP-1-95).
- **Release 2:** additional seats with scope and cascade revoke (AG-15-12/-13); employer entry of channels and candidates (AG17-D51 item 3, `AG-17:207`).
- **Plan:** AG-17 US-12 assumes "a firm whose plan has no employer portal" (`AG-17:967`) while corporate is in every plan (AG17-D35 `:150`) and AG-15 BR-17 gates only extra seats (`AG-15:407`) — §13 Q20.

**Key screens.** Corporate home · LMIA file view (mapped step rail, employer items by step) · employer documents · organisation questionnaires · employer invoices. **Data flow.** Organisation contact → firm-set roster → per file: config + switch → employer items → fulfil → two-sides-one-wire.

**Fulfils:** AG-15-10, -11, -12/-13 (R2), -46, -47; AG-17-21, -22, -69, -82; BR-13.

#### 3.12 Branding as the client sees it

**How it works.** Every screen and every invite, nudge and notification shows the firm's logo, colours, display name, support contact and sender; never "Expat Ready" (AG-15-26/-28; BR-9 `AG-15:399`; AG-1-9 `AG-01:351`). Branding loads from the host before login (`PortalBranding` `AG-15:458` / `FirmBranding` `AG-01:514`). Custom domain is Release 2 or later (AG-15-27; `AG-01:200`; `AG-16:838`). The default host contains "expatready" (`AG-01:200`, `AG-16:182`) — §13 Q4.

**Fulfils:** AG-15-26 – -28; BR-9; AG-1-6, -9. **Individual vs corporate:** identical.

#### 3.13 Accessibility and mobile

**How it works.** WCAG 2.1 AA — keyboard, screen-reader labels, contrast, large tap targets, no time-out data loss (AG-8-16 `AG-08:361`; `:227`). Mobile-first; camera capture (AG-9-4). Plain language and help text, no outcome promises (`AG-08:229`; `AG-15:671`). Long lists paginated or virtualised (`AG-08:590`).

**Fulfils:** AG-8-16, AG-9-4, AG-15-43. **Individual vs corporate:** identical.

---

### 4. Detailed Functional Requirements

> Tags: **V1.5** = behaviour exists in V1.5 (behavioural reference only); **NEW** = not in V1.5; **CHANGED** = V1.5 does it differently and this document corrects it. **R1 / R2** = Release. "Proposed" = no source decides it; see §13.

**Boundary and enforcement (3.0)**
- **CP-1-1** *(V1.5 · R1 · AG-15 BR-1, BR-2)* Every client endpoint SHALL authenticate with the client JWT and client guards, SHALL derive record scope from the authenticated identity, and SHALL NOT accept or check any `agent/*` key.
- **CP-1-2** *(NEW · R1 · AG-15-17, BR-3)* Every client read SHALL return only what the case's `PortalVisibilityConfig` and the client's scope allow; hiding is never done by the client UI alone.
- **CP-1-3** *(NEW · R1 · judgment, §13 Q12; changed v0.13 — QD-2)* A to-do reached through the portal and the same item reached through its link door (the family link or an adult's own link, CP-1-103, CP-1-104; AG-9-7, AG-5-19, AG-6-15) SHALL read and write the same record.

**Access (3.1)**
- **CP-1-4** *(CHANGED · R1 · CP1-D3, AG-01:205; changed 16 Nov — CP1-D11)* The portal SHALL show that firm's branding before login when the client opens the firm's web address (`https://<firm>.expatready.com`). The server SHALL find the firm from ExpatReady's own list of firm addresses, never from a header the browser sends. The credential is still matched to the client's account, as built (`apps/api/src/auth/portal/portal-auth.controller.ts`). On a firm's address only that firm's accounts sign in, so there is no firm picker there. The shared login page keeps the firm picker for a person who is a client of two firms. Login SHALL NOT ask the user to choose Individual or Corporate (V1.5 does — §12).
- **CP-1-5** *(V1.5 · R1 · AG-15-3, BR-4)* The client SHALL activate by setting a password through the single-use invite link; activation SHALL set `portalStatus=ACTIVE`, record the activation and notify the officer.
- **CP-1-6** *(NEW · R1 · BR-4, AG-15:529)* An expired or used link SHALL show a non-leaking "link expired" screen with a "request a new link" action that is enumeration-safe and rate-limited; whether it reissues automatically or alerts the officer is §13 Q3.
- **CP-1-7** *(NEW · R1 · AG-15-42)* A client SHALL be able to stay signed in on several devices; a new sign-in SHALL NOT end another session.
- **CP-1-8** *(changed v0.2 — AG1-D20)* The portal SHALL NOT sign a client out for idleness or after a maximum time.
- **CP-1-9** *(V1.5 · R1 · AG-15:621)* The client SHALL be able to sign out of the current device and of all devices.
- **CP-1-10** *(NEW · R1 · proposed, mirrors AG-15-39)* The client SHALL see a "My devices" list (device, approximate location, last used) and sign any one out.
- **CP-1-11** *(V1.5 · R1 · AG-15:531, BR-5)* A login attempt by a client who is not activated, paused or removed SHALL show the matching message — not activated / access paused / access removed — and never a generic failure; messages SHALL NOT reveal whether an unknown email exists.
- **CP-1-12** *(NEW · R1 · AG-15-4, -6)* On suspension the next client request SHALL return the access-paused screen; on revocation every session SHALL be invalid at once and cached tokens SHALL fail.
- **CP-1-13** *(NEW · R1 · AG-15-8)* After re-invite, activation SHALL re-prompt any consent the firm requires before the client reaches home.
- **CP-1-14** *(V1.5 · R1 · AG-15:394, :603)* Forgot-password SHALL return the same response whether or not the account exists; reset tokens SHALL be single-use with a 10-minute window.
- **CP-1-15** *(NEW · R1 · AG-15-41; default §13 Q2; changed 16 Nov — AG16-23, Q41)* Login SHALL ask for the second factor when the client has turned two-step on for themselves in their own portal account. The firm never requires client two-step (AG16-23): the firm's built portal policy is not shown to firms and stays dormant.
- **CP-1-16** *(CHANGED · R1 · AG-15-10, AG17-D38)* An employer SHALL sign in as the organisation party's primary contact; V1.5's separate `ClientCorporateCustomer` login (`AG-15:622`) SHALL NOT be the target identity.
- **CP-1-17** *(NEW · R1 · AG18-D9, AG-18-60)* No automated portal invitation or automated portal email SHALL be sent for a client or case in the "Not started" state; an active client's ability to log in SHALL NOT depend on that state (judgment, §13 Q11). Staff SHALL be able to send a manual invitation to a Not started client; it SHALL NOT switch the client's automations on (CP1-D8).
- **CP-1-18** *(NEW · R1 · AG-15:600)* Failed logins SHALL be throttled per account and per IP, and SHALL emit the events AG-15-40 uses for anomaly alerts.

**Home (3.2)**
- **CP-1-19** *(CHANGED · R1 · CP1-D3)* The portal SHALL be one app whose home panels follow the identity's Party kind; V1.5's two route trees (§12) SHALL become one shell.
- **CP-1-20** *(V1.5 partial · R1 · AG-15-18)* Individual home SHALL list open to-dos across the client's in-scope cases (earliest due first, undated last), each case with its mapped status, amount due and latest unread message.
- **CP-1-21** *(NEW · R1 · AG-15-11, AG-17-21)* Corporate home SHALL list only the firm-set roster of LMIA files with step and status and, where the file's switch is on, the employer's open items grouped by file then step.
- **CP-1-22** *(NEW · R1 · AG-15:534)* When nothing is shared, the portal SHALL show "your firm hasn't shared anything yet" (copy: SME / FR-CA), never an error.

**Case view (3.3)**
- **CP-1-23** *(CHANGED · R1 · AG-15-15, AG-7-9, AG-7-10)* The progress rail SHALL be built from the case's own steps and SHALL show only labels from `stageLabelMapJson`; it SHALL NOT use a hardcoded step list or any internal step name.
- **CP-1-100** *(NEW 25 Oct · R1 · MS-D16(6))* For a case of kind Firm service the portal SHALL show no step rail and no mapped labels, only **In progress** while the case is open and **Done** once the firm marks it done.
- **CP-1-24** *(NEW · R1 · judgment, §13 Q5)* If the current step has no client label, the rail SHALL show the last mapped step reached.
- **CP-1-25** *(NEW · R1 · BR-3, AG-13 BR-4)* The case view SHALL NOT expose readiness, deficiencies, warnings, waivers, internal notes, case team workflow or another client's data.
- **CP-1-26** *(NEW · R1 · AG-13-21, AG-13-33)* The case view SHALL show client-visible notes and the client-visible timeline subset, filtered on the server.
- **CP-1-27** *(NEW · R1 · AG-15-14, AG-5-44; changed 16 Nov — AG15-D9, R17)* Firm-produced documents SHALL appear only when `showFirmProducedDocs` is on. An agreement staff send shows like anything else staff send; there is no opt-in flag (AG-5-44).
- **CP-1-28** *(NEW · R1 · AG-15-26, BR-16; officer name §13 Q1)* The case view SHALL show the firm's display name and support contact and SHALL NOT show staff personal contact details unless the firm opted in.
- **CP-1-29** *(NEW · R1 · AG-07:481)* A recorded decision, withdrawal or closure SHALL reach the client only as its mapped label (wording: Immigration-SME).

**My to-dos (3.4)**
- **CP-1-30** *(NEW · R1 · AG-15-18, -47)* A `ClientWorkItem` SHALL appear to the client only if the file's portal switch is on and it is in the client's scope *(changed 16 Nov — AG15-D9: no per-type setting; R17)*. The questionnaire shows once its link is sent; with the portal switch off no link is sent (AG-15, AG15-D3).
- **CP-1-31** *(NEW · R1 · AG-15-19, -21)* Each to-do SHALL show a title in the client's locale, due date, client status label (§6.B) and, when rejected, the firm's reason.
- **CP-1-32** *(NEW · R1 · AG-15-25)* Completing a to-do through any client flow SHALL update the firm-side work item and notify the officer without staff action; the update SHALL be idempotent.
- **CP-1-33** *(NEW · R1 · AG-15-44)* An item completed by staff on the client's behalf SHALL show "received by your case officer on <date> ✓".
- **CP-1-34** *(NEW · R1 · AG-15:543; changed 23 Oct — AG19-D18, AG19-D19)* A client upload against an item already done on their behalf SHALL be added as a part of the same document, with both files kept and marked (who, when, on behalf or not). It SHALL NOT change the document's status; an Accepted document stays Accepted. ~~accepted as a new version held for review~~
- **CP-1-35** *(NEW · R1 · AG-15:545)* With the switch off the case SHALL show no to-dos; switching it on SHALL show the open items without the client reloading anything beyond a normal refresh.
- **CP-1-36** *(NEW · R1 · judgment)* A withdrawn work item SHALL leave the to-do list; the client's earlier uploads for it SHALL remain visible in their documents.

**Documents (3.5)**
- **CP-1-37** *(V1.5 · CHANGED · R1 · AG-9-1, AG-9-2, AG-15-20)* Upload SHALL use a presigned PUT issued only after server-side type and size validation for an item in the client's scope, with content type locked; the client SHALL NOT be able to request a public object. A client upload SHALL never be refused because of the firm's storage limit, and the client SHALL never see the firm's plan state (AG-9-2 rules 7–8; AG09-D3).
- **CP-1-38** *(CHANGED · R1 · AG-7-18)* The client SHALL be able to upload against any requested or Needs replacing item (V1.5 omits `REQUESTED` — §12). Each requested document SHALL offer **Can't send this?** on its portal line; the answers, the chase pause and, on an any-one line with pack alternatives, the choice **Send <alternative> instead** are AG-9-73's (AG09-D10; AG09-D13(5)). The same button is on the no-login upload page (AG-9-7), so no step needs a login (AG16-92).
- **CP-1-39** *(NEW · R1 · AG-9-20, AG-9-21, AG-9-55)* After an upload the client SHALL see "Uploaded ✓ — we're checking it" at once, and the same line until the file is scanned (the line of AG-9-55 rule 1; AG09-D13(6)). A file that is not clean SHALL never be served. Only an infected (quarantined) file SHALL re-open the to-do with a plain message asking the client to upload again (AG-9-55). A file the scanner could not check SHALL stay on that line until the scan completes, and the client SHALL NOT be asked again.
- **CP-1-40** *(V1.5 · R1 · AG-15-21, BR-8, AG-9-10, AG19-D18)* A Needs replacing document SHALL show the reason in the client's locale and allow the client to upload a new file, added as a part; the earlier file SHALL be kept until staff remove it (AG-9-67).
- **CP-1-41** *(NEW · R1 · AG-9-4, AG19-D10)* On mobile the client SHALL be able to capture pages with the camera, retake, and assemble several pages into one document. Capturing several pages is **phone scan** (several pages → one PDF, automatic crop and straighten), specified in AG-19 PDF Studio; it SHALL be offered in the portal and on the no-login upload link. It is part of the shared client upload component (AG-9-69 field 3), so it also shows on message attachments (CP-1-67; AG-19-19 field 3).
- **CP-1-42** *(CHANGED · R1 · AG-5-42, BR-16)* Reading a file SHALL use a short-lived presigned GET issued only for a document in the client's scope.
- **CP-1-43** *(NEW · R1 · AG-9-5; §13 Q16)* The client SHALL NOT hard-delete an upload.
- **CP-1-44** *(NEW · R1 · AG-9-14, AG-9-12; changed v0.16 — AG-9-58, AG-9-71, SA-1B-150)* Documents SHALL resolve to their current version. The Documents tab SHALL group the checklist by the 11 fixed categories, in the order of SA-1B-150, and SHALL show each document's name in English in Release 1, translation-ready (AG16-88; AG-9-12 rule 8). A document deleted or moved to another record SHALL leave the portal on the next read (AG-9-58; AG-9-71).
- **CP-1-97** *(NEW · R1 · AG-9-69; 23 Oct — AG19-D49; changed 25 Oct — AG19-D50, AG19-D51; 25 Oct, later — AG19-D58)* Every portal place where the client uploads SHALL use the shared client upload component (AG-9-69 field 3): the Documents tab, including documents requested separately from the questionnaire (§3.5), the questionnaire's document-request card (§3.6) and attachments to messages (§3.9, CP-1-67). Before upload in any of them, the portal SHALL detect a password-protected PDF and show "This file is password protected. Enter the password so your advisor can open it." with **Unlock** and **Upload as is**. Unlock SHALL run on the client's device. If the build trial (AG-19-1) shows the browser cannot unlock, it SHALL run on ExpatReady's own server: the password is sent once over the secure connection, used in memory to unlock, then discarded; the client sees the same screens (AG19-D51). Only the unlocked copy SHALL be uploaded; the password SHALL never be stored or logged. A wrong password SHALL show "That password didn't work. Try again.". **Upload as is** SHALL upload the file locked, labelled "Password protected" for staff. A file that only forbids changes SHALL be unlocked without asking, except an interactive government form or a digitally signed PDF, which SHALL upload as the original, untouched (AG19-D64). A file that needs a password to open and, once opened, is digitally signed SHALL be unlocked anyway (its signature is lost); one that is an interactive government form SHALL NOT be unlocked and SHALL upload as is, labelled "Password protected" (AG19-D68). For such a government form, the upload SHALL carry `isXfaForm` = yes, which the server stores, so staff see no **Open in PDF Studio** (AG19-D70; home AG-19-5 rule 7). The rules and tests are AG-09's (AG-9-69); this line adds no control.

**Questionnaire (3.6)**
- **CP-1-45** *(V1.5 partial · R1 · AG-15-22; changed v0.13 — QD-2: this document is now the home of the wizard)* The family link, an own link and the portal SHALL provide the questionnaire wizard per tab: sections, progress, autosave per answer, resume at the same question, conditional questions, inline validation, inline uploads, review-before-submit, submit.
- **CP-1-46** *(NEW · R1 · AG-8-17)* Every answer SHALL be schema-validated on the server; invalid answers SHALL NOT be saved.
- **CP-1-47** *(CHANGED · R1 · AG-8-32, BR-14; changed v0.13 — QD-9)* Submit SHALL run the completeness check over the live conditional graph and list the gaps to the client, and SHALL allow submit with gaps; there is no firm setting. On submit the answered questions SHALL lock read-only and each missing answer SHALL go straight onto Still needed (CP-1-114), answerable there without re-opening the rest. V1.5's UI never calls its submit endpoint (§12).
- **CP-1-48** *(NEW · R1 · AG-8-32)* A changes-requested response SHALL re-open only the targeted questions, highlighted with the firm's note; re-submit SHALL re-lock.
- **CP-1-49** *(NEW · R1; changed v0.13 — QD-2: takes the locale rule of retired AG-08 BR-12)* The wizard SHALL allow switching language at any point; labels, help text, validation messages and document names SHALL follow the chosen language. A pack string with no text in that language SHALL show in English, never blank (SA-1-44, SA1-D2; AG16-88).
- **CP-1-50** *(NEW · R1; changed v0.13 — QD-1, X-2 (4), AG07-D20(m), AG07-D23, SA1B-D83; §13 Q8 closed)* The main client SHALL see each person's progress on the family link. The main client SHALL see another adult's answers, documents and forms unless that adult is marked private ("Keep private from the principal"), which "Send to" switches on (SA1B-D83, CP-1-104) and staff may tick on the case's applicant list (AG-07 AG-7-107); while marked private, the main client SHALL see only that adult's progress (QD-21 A7). A minor's answers SHALL show to both parents on the case; a minor has no privacy tick.
- **CP-1-51** *(NEW · R1 · AG-8-25)* Answers entered by staff on the client's behalf SHALL be shown as such.
- **CP-1-52** *(NEW · R1 · AG-17-69, AG17-D67; changed v0.13 — QD-2: AG-08 citations replaced, rules stay AG-17's)* An employer SHALL be able to fill organisation questionnaires; stored onboarding answers SHALL be presented to confirm or update on a later file.
- **CP-1-103** *(NEW v0.13 · R1 · QD-1, SA1B-D65, AG16-92)* Each case SHALL have one **family link**, sent to the main client, that works without a login (AG-10-85). It SHALL open the Still needed list (CP-1-114) and one tab per person on the case, each tab holding that person's questions for each of their filings, worked out from the filing's pinned pack version. A filing added later SHALL add its questions to the same link. The portal case view SHALL open the same tabs (CP-1-3). The family link SHALL say: "Anyone with this link sees the whole family's answers." (Decision 12 rule 5). e.g. case C-2026-00012 → one link, tabs Client B, Client A, Client D.
- **CP-1-104** *(NEW v0.13 · R1 · SA1B-D65 Decision 12 rules 1, 3, 4, 6; SA1B-D83; CP1-D9; changed v0.13 — QD-20, QD-21 A7)* On another adult's tab the main client MAY fill it. Staff (AG-07 AG-7-114), or the main client after a code check, MAY send that adult their own part (**"Send to <name>"**) with that adult's email (QD-20). The sent link SHALL open only that adult's tab, read-only household questions and that adult's own Still needed items, and SHALL work only after a code sent to that email; the email SHALL be saved on the person, and staff SHALL see that it was sent. Once sent, the tab SHALL be locked for the main client and the privacy setting SHALL be switched on (SA1B-D83). While the adult is marked private (by sending or by the staff tick), the main client SHALL see only that adult's progress; the private mark, not the sending, decides this (QD-21 A7). Staff MAY take the tab back or resend (QD-20); the main client MAY resend a reminder by hand. "Send to" SHALL NOT be offered for a person under 18. A sent link is not a portal login (CP1-D9).
- **CP-1-105** *(NEW v0.13 · R1 · SA-1B-75 rules 5, 6; SA1B-D99(f); AG07-D23)* Nothing SHALL be sent to a person under 18. A parent on the case SHALL answer on the child's tab; the second parent SHALL see the child's tab read-only through their own sent link. When an age check finds that a child turned 18, staff decide whether to offer "Send to" (SA-1B-75 rule 6); the portal offers nothing by itself.
- **CP-1-106** *(NEW v0.13 · R1 · QD-1; SA-1B-130 rule 3, SA-1B-75 rules 1, 2, SA-1B-10, SA-1B-269)* A question whose field has scope Household SHALL be asked once on the family link and SHALL show read-only on the other adult's tab. The current home address SHALL offer a live "Same as <main client>" until the person edits it; a past address SHALL offer a one-time "Copy from <name>"; no other answer syncs. e.g. Client B answers the marriage date; Client A's tab shows it read-only; Client A's current address shows "Same as Client B".
- **CP-1-107** *(NEW v0.13 · R1 · QD-1; SA-1B-132, SA-1B-266, SA-1B-130 rule 3)* For a person the firm already holds facts about, a field marked Identity SHALL be pre-filled and not asked; a field marked Changeable SHALL show pre-filled with "Still true? Add anything new" and two actions, "Yes, still true" (records the confirmation date) and "Change it" (records a new value; the old one stays in history). A Filing-scope field SHALL be asked again on a new filing. Facts never cross firms. An unanswered "Still true?" SHALL NOT block submit; it is a warning for staff (SA-1B-266 rule 5; AG-07 Chapter 13). e.g. Client B's second case: date of birth not asked; "Address: 14 Elm St, Toronto — Still true?".
- **CP-1-108** *(NEW v0.13 · R1 · QD-1; SA-1B-262, SA-1B-153 rule 2, SA-1B-34 rule 5)* A tab SHALL start with an upload prompt for each requested document type that supplies questionnaire fields ("Upload your passport — we'll fill these in for you"). With AI on and a readable document, the fields it supplies SHALL be hidden; when the document is missing, unreadable, still being read, or AI is off, they SHALL be asked as normal. At upload the client SHALL confirm or type the document's issue and expiry dates (pre-filled by the Reader when AI is on). The client SHALL NOT be asked to confirm other values read from a document; staff confirm them (SA-1B-263; QD-3). A field the officer already filled SHALL show pre-filled, not asked. A value the client types that differs from one already checked against a document SHALL NOT replace it: the checked value stays in use and the typed value is flagged for the firm on the To-review list (QD-11; AG-07 AG-7-60, AG-7-117).
- **CP-1-109** *(NEW v0.13 · R1 · QD-2; takes retired AG-08 §3.2 run-time rules; SA-1B-111, SA-1B-194)* Conditions from the pack SHALL be evaluated live in the wizard and again on the server at save and submit, in one pass in question order; the server result wins. A question hidden by a condition SHALL NOT be required and SHALL NOT be recorded as a fact; its earlier answer SHALL be kept and shown again if the question re-appears. e.g. Client B picks "married", then "single", then "married": the spouse answers come back; while "single" they are not used.
- **CP-1-110** *(NEW v0.13 · R1 · QD-2; takes retired AG-08 link and public-endpoint rules; AG16-92, AG-10-85)* Every questionnaire link SHALL be unguessable and expiring. A link (the family link and each adult's own link) SHALL work for **30 days** from when it is sent, with no firm setting, and SHALL stop when the case closes *(changed v0.14 — CP1-D12)*. An expired or stopped link SHALL show "This link has expired — contact <firm>" and expose no case data. A reminder, a resend, "Changes requested" or "Send for review & sign" SHALL carry a refreshed link to the same tab, valid for a fresh 30 days, with every answer kept *(changed v0.14 — CP1-D12)*. The public link endpoints SHALL enforce per-IP and per-link rate limits, payload-size caps, bot mitigation and server-side schema validation, and SHALL resolve link → case → `firm_id` only; nothing is saved on a failed check.
- **CP-1-111** *(NEW v0.13 · R1 · QD-2; AG-15-43)* Two devices or two people on the same case SHALL NOT overwrite each other silently: a save that read an older revision of an answer SHALL be refused with "This answer changed — reload to see the latest", and the conflict follows SA-1B-264. A sent tab is locked for the main client (CP-1-104), so two people never edit the same tab.
- **CP-1-112** *(NEW v0.13 · R1 · QD-2; SA-1B-107, SA-1B-108, CC-7, CC-8)* The main client's tab SHALL show the optional question "Anyone you'd like us to copy on emails about your case?" (name, email, relationship), never on another person's tab and never to a minor. Skipping SHALL mean nobody and SHALL NOT count toward completeness. A returning client SHALL see the entries from their last submitted answer. Nothing SHALL be copied before submit; what a submitted answer writes is AG-07's (AG-7-97). The client SHALL never see whether a typed email matched someone on file.
- **CP-1-113** *(NEW v0.13 · R1 · QD-2; X-2, AG07-D20(h), DUP-9)* When the client adds a family member, the wizard SHALL list the family members already linked to the main client by **name only**, plus "Add a new person". Picking a name links that person; "Add a new person" creates a new person. The client SHALL never see a duplicate match or another person's details; the "Possible duplicate?" check and the staff decision are AG-07's (AG-7-107; AG-07 Chapter 13).

**Still needed (3.6a)**
- **CP-1-114** *(NEW v0.13 · R1 · QD-5 (1))* The family link, an own link and the portal case view SHALL open on one **Still needed** list showing only open items: missing answers, missing documents, sent-back questions and forms still to sign. Each item SHALL show the firm's note where staff wrote one and SHALL open the place to complete it. A completed item SHALL leave the list at once. The list SHALL be calculated from existing statuses (AG-15-18 work items; AG-07 Chapter 13), with no separate store. When nothing is open the list SHALL read "Nothing needed from you right now." A requested document the client answered with **Can't send this?** SHALL show that answer on its item as small muted text, and the item SHALL stay on the list (AG-9-73; AG09-D10).
- **CP-1-115** *(NEW v0.13 · R1 · QD-5 (1); Decision 12 rule 1; SA1B-D83; AG07-D23)* For an adult marked private (sending switches it on, SA1B-D83, or staff tick it; QD-21 A7), the main client's list SHALL show only a count for that adult ("Client A: 3 still needed") and SHALL never show the items' content (QD-9; AG07-D20(m), SA1B-D83). An own link SHALL show only that adult's items. A minor's items SHALL show to the parents on the case.
- **CP-1-116** *(NEW v0.13 · R1 · QD-5 (1); AG-12-114, SA5-X27, AG16-76)* CP-01 SHALL send no reminder of its own. Reminders SHALL come only from the firm's own reminder rows (AG-12 Automatic messages; upload reminders from the Missing-document chase, SA5-X27(c)); each SHALL list only the items still missing when it is sent and SHALL carry the no-login link (AG-10-85). A "Not started" client SHALL get none (AG18-D9). The manual Nudge is AG-15's (AG-15-32): it also lists, to the person billed, open payments with their pay links; payments are not Still needed items (AG15-D5). e.g. on day 7 Client A's reminder lists "Language test result" only, because she already signed IMM 5476.

**Review & sign (3.6b)**
- **CP-1-117** *(NEW v0.13 · R1 · QD-5 (2); AG-10-85)* When staff send it (AG-07 Chapter 13), each adult SHALL get one **Review & sign** per case, covering their facts on all their filings on the case (QD-21 A7, A8), opened from a no-login link or the portal; for a minor, a parent on the case gets it. It SHALL be mobile-first (CP-1-88) and SHALL show a plain-language summary of the person's own facts and the shared household facts, grouped by topic, with values in full (AG7-D10; QD-8). The summary SHALL be frozen when the adult opens it; the record keeps that version (QD-21 A8).
- **CP-1-118** *(NEW v0.13 · R1 · QD-5 (2), QD-3)* The person SHALL answer **"All correct"** or **"Something's wrong"**. "Something's wrong" SHALL ask for a note ("Tell your adviser what is wrong") and SHALL send the flag and the note to the officer's To-review list (AG-07 Chapter 13). "All correct" SHALL be recorded with AG-05's consent step and evidence (AG-5-18, AG-5-20, AG-5-54; QD-6). Neither answer changes a fact by itself.
- **CP-1-119** *(NEW v0.13 · R1 · QD-5 (2); changed v0.13 — QD-6; CP-1-57; AG-5-61 rule 6; SA-1B-27, SA-1B-30, SA-1B-102)* In the same sitting the person SHALL see the forms that need their own signature. A government form SHALL be printed, signed and uploaded: the person downloads it, prints, signs and uploads it through the shared client upload component (CP-1-97, CP-1-41), or staff tick "Signed by client" (AG-07 AG-7-21). Only where the pack marks that form edition as accepting an electronic signature (`signatureMethod`) SHALL the person sign it electronically. Government forms SHALL NOT be sent through AG-05's signing button (AG-5-61 rule 6); a paper-signed form SHALL create no e-sign request. An uploaded signed scan SHALL show "Signed copy received" until the firm checks it, then "Signed on paper" (QD-21 A6). No declaration box SHALL be ticked and no signature applied for the person by ExpatReady or by staff; a paper signature shows "signed on paper" (CP-1-57).
- **CP-1-120** *(NEW v0.13 · R1 · QD-5 (2))* Each confirmation SHALL be recorded with: who, the time, the exact version of the facts shown (frozen when opened), the channel — family link, own link, portal or in office (one list, the same values as AG-07 C3.21) — and AG-05's consent evidence with the consent-text version (QD-6). The record SHALL be kept with the case, never edited, and audited; its data home is AG-07 Chapter 13.
- **CP-1-121** *(NEW v0.13 · R1 · QD-5 (2); AG16-76)* When a fact shown in a confirmed summary changes, that confirmation SHALL become "confirmed an older version" (shown to staff, AG-07) and the person SHALL see "Your details changed since you confirmed — please review again" when they next open the link, with the changed facts marked. CP-01 SHALL NOT re-send it by itself; staff decide (AG-07 readiness). A correction SHALL be fixed once and reach every form; no client screen SHALL ask whether a change is for "this application only" or should "also update your record" (QD-10; SA-1B-176).
- **CP-1-122** *(NEW v0.13 · R1 · QD-5 (2) and its Action; QD-7; Rule 7)* The Review & sign screen SHALL say: "This does not replace the government's own declaration; you will still sign that when your representative asks." It SHALL name no regulator (SA-01B BR-21). The final wording SHALL be checked by a lawyer or CICC adviser before launch (QD-5 Action). A missing confirmation is a warning for staff, never a block (AG-07 readiness).

**Sign (3.7)**
- **CP-1-53** *(CHANGED · R1 · AG-15-24, AG-5-19 · CP1-D4)* An agreement to-do SHALL open the AG-05 signing page for the client's own recipient token; CP-1 SHALL NOT implement a separate signing flow, and after signing the client SHALL return to the portal to-do, now shown done. (V1.5 links to the legacy retainer page — §12.)
- **CP-1-54** *(NEW · R1 · AG-5-26; changed 25 Oct — AG05-D2)* Client signers SHALL sign in any order, each from their own link, and each to-do SHALL show "N of M signed". Where only the firm still has to sign, the to-do SHALL say so and offer no sign action to the client.
- **CP-1-55** *(NEW · R1 · AG-5-27, -31; changed 25 Oct — AG05-D3)* After the client signs, the to-do SHALL read "signed by you — waiting for your firm" only while the firm still has to sign (never when a stored signature was applied at send), then "signed"; the executed copy and certificate SHALL be downloadable where exposed.
- **CP-1-56** *(NEW · R1 · AG-5-32 – AG-5-35)* An expired, voided or declined envelope SHALL close its to-do with that status; a re-issue SHALL appear as a new to-do.
- **CP-1-57** *(NEW · R1 · AG-15-45, AG-5-39; changed 25 Oct — AG05-D1(4))* No signature item, on any document, SHALL ever show as completed by staff on the client's behalf; a paper signature SHALL show "signed on paper".
- **CP-1-58** *(NEW · R1 · AG-5-50; §13 Q14)* For a corporate agreement only the recipient named on the envelope SHALL get a sign action; the primary contact, if not that recipient, SHALL see status only.

**Pay (3.8)**
- **CP-1-59** *(V1.5 partial · R1 · AG-15-23)* Exposed invoices SHALL show line items, tax, currency, due date and balance.
- **CP-1-60** *(CHANGED · R1 · AG-6-14, AG-6-15; changed 25 Oct — MS-D6(3), MS-D22(1))* "Pay" SHALL be reachable by the no-login pay link in the client's email and from the portal item, which opens the same link; it SHALL create a payment on the firm's connected account in the invoice currency and hand off to the processor (V1.5 "Pay Now" is dead — §12). No saved card SHALL be charged. *(changed 17 Nov — AG10-D4)* The pay link works while the invoice is unpaid and when the client's portal is Suspended or Revoked. A paid invoice shows "This invoice is paid."; a cancelled invoice shows "This invoice is no longer due — contact <firm>." (home AG-6-15). The upload-by-code page's "Thank you — we have what we asked for." is AG-9-7's.
- **CP-1-61** *(NEW · R1 · AG-6-17)* The invoice SHALL show as paid only after the verified webhook; the return page SHALL say the payment is being confirmed.
- **CP-1-62** *(NEW · R1 · AG-6-22, AG-6-43; changed 25 Oct — MS-D6(5))* Every payment, online or recorded offline by staff, SHALL produce a downloadable numbered receipt and show as received: a trust receipt for an advance payment, a payment receipt for an invoice payment, one number series.
- **CP-1-63** *(NEW · R1 · AG-06:141)* Each payable invoice SHALL show the firm's offline payment instructions.
- **CP-1-64** *(NEW · R1 · AG-6-41)* An invoice SHALL appear only to its Bill to party.
- **CP-1-65** *(NEW · R1 · proposed, §13 Q15)* The client SHALL see their own billed / paid / outstanding summary across their cases.
- **CP-1-101** *(NEW 25 Oct · R1 · MS-D24(5); rule home AG-06)* For each case where the firm holds money in trust for the client, the portal SHALL show the trust balance of that case as one line per case, in the case's currency, for example "Held in trust for your work permit: CAD 1,500". The same balance appears on the statements the firm sends (rule home AG-06). The line follows the portal's existing "Money & documents to sign" visibility for that client; there is no new setting (MS-D24(5); AG-15-23).
- **CP-1-102** *(NEW 25 Oct · R1 · MS-D24 follow-ups, triage item 14; product audit O6)* The portal SHALL offer online card payment for the full amount due only. It SHALL NOT offer a part payment by card. A client who wants to pay less pays offline, and staff record it (AG-06).
- **CP-1-66** *(NEW · R1)* If the firm has no connected processor, the Pay action SHALL NOT be shown; offline instructions SHALL remain.
- **CP-1-98** *(NEW 25 Oct · R1 · MS-D6, MS-D10, MS-D20(2))* A deposit request or trust request SHALL reach the client by email with a no-login pay link and SHALL appear in the portal to-dos. It SHALL offer "Pay by card" only when the firm has connected a trust payment account; otherwise it SHALL show only the firm's trust payment details, and when those are empty the request SHALL wait with the firm (AG-06). A deposit request is not an invoice. e.g. Client B gets "Deposit request DR-0012: CAD 1,130 incl. estimated HST" from Maple Immigration and pays by the link without signing in.
- **CP-1-99** *(NEW 25 Oct · R1 · MS-D21(16))* The portal SHALL list the client's receipts and the statements the firm sent, each downloadable. A statement is sent by a person (AG-06); the portal never creates one. A credit note the firm sends is also listed there as a PDF and appears on statements; a refund reaches the client as the "Refund issued" email (MS-D11(6); AG-06 owns what each says). Whether a receipt shows "Cleared" to the client is AG-06's (MS-D23(3)); the portal adds nothing.

**Messages and notifications (3.9)**
- **CP-1-67** *(V1.5 · R1 · AG-15-34, -35, BR-14 · CP1-D6)* Where messaging is enabled, the client SHALL read and send messages with attachments in **one conversation with the firm, filterable by case**, each message tagged to a case or General (CP-1-93); attachments SHALL pass the AG-09 scan before the firm can open them. *(25 Oct, later — AG19-D58)* A password-protected PDF attachment SHALL get the prompt of CP-1-97 before upload (rule home AG-9-69). The attached file SHALL also reach the record's To file list for staff (AG19-D61; rule home AG-9-68). *(changed 17 Nov — AG10-D5(3)(4), AG10-D13(3))* Portal chat follows the WhatsApp alert and "Waiting on us" rules (home AG-10, AG-10-16). A firm message that went in full by email because the client's WhatsApp window is closed shows "Delivered by email" (AG-10-56). Which key sends a portal message is not decided: AG-10 Part D7 item 71.
- **CP-1-68** *(NEW · R1 · AG-15:553)* When messaging is disabled the thread SHALL be hidden and its history retained.
- **CP-1-69** *(NEW · R1 · AG-15-28, -37, AG-10-56, -57)* Client notifications SHALL be branded, in the client's locale, sent on the preferred channel (email or WhatsApp template, with email fallback), and SHALL ~~deep-link to the portal behind login~~ carry a no-login token link for any action; a signed-in client lands in the portal (AG-10-85, AG16-92). *(changed 18 Oct — AG16-92)*
- **CP-1-70** *(NEW · R1 · BR-11, AG-10-22, -24)* Client notifications SHALL be transactional only; any marketing message SHALL carry an unsubscribe that AG-10 honours at once.
- **CP-1-71** *(NEW · R1 · AG-15-32)* A nudge SHALL NOT be sent after the client completed the awaited action.
- **CP-1-72** *(NEW · R1 · proposed)* The portal SHALL show a "What's new" list of recent changes to the client's items.

**Profile, family, locale (3.10)**
- **CP-1-73** *(V1.5 · CHANGED · R1 · CP1-D5)* The client SHALL be able to edit phone, mailing address and preferred language; each change SHALL be recorded as self-declared with provenance and notify the officer. Email SHALL NOT be self-service; "Change my email" SHALL send a request to the firm (AG-07 §13 item 19).
- **CP-1-74** *(CHANGED · R1 · AG-7-79, AG-8-28)* Family SHALL be shown read-only from the single-source family unit; changes SHALL go through the questionnaire (V1.5 allows direct add/edit).
- **CP-1-75** *(NEW · R1 · AG-15-36, -37, BR-10)* The client SHALL choose a language from the firm's offered locales; it SHALL persist as `preferredLocale` and drive the portal and all client messages, with fallback to the firm default on a missing string.
- **CP-1-76** *(NEW · R1 · proposed)* A signed-in client SHALL be able to change their password (current password required); *(changed v0.2 — AG1-D20: ending the other sessions moved to CP-1-96.)*

**Corporate (3.11)**
- **CP-1-77** *(NEW · R1 · AG-15-11, BR-13)* The employer SHALL see only the LMIA files the firm placed in scope.
- **CP-1-78** *(NEW · R1 · AG-17-21)* With a file's switch on, the employer's items SHALL appear grouped by step; staff completions SHALL show as received.
- **CP-1-79** *(NEW · R1 · AG-7-83, AG-9-41)* The employer SHALL see employer documents within the visibility config, with validity dates where set.
- **CP-1-80** *(NEW · R1 · AG-17-82)* The "Request outstanding items" message SHALL deep-link to the employer's open items.
- **CP-1-81** *(CHANGED · R1 · AG17-D49, AG-15-46)* The employer portal SHALL NOT show worker names, milestones, consent, status updates or any worker case (V1.5 lists employees — §12).
- **CP-1-82** *(NEW · R1 · AG-15-46)* A worker SHALL use the portal as an individual client for their own case only.
- **CP-1-83** *(NEW · R1 · AG-17-22, US-4 · CP1-D7)* The employer portal SHALL NOT show or offer entry of recruitment channels or candidates — no list, counts or notes.
- **CP-1-84** *(NEW · R2 · AG-15-12, -13, AG17-D51)* Additional employer seats SHALL sign in with their own identity and firm-set scope; revoking the company SHALL end every seat.
- **CP-1-85** *(NEW · R2 · AG17-D51)* The employer SHALL be able to enter recruitment channels and candidates where the firm enables it.

**Branding (3.12)**
- **CP-1-86** *(CHANGED · R1 · AG-15-26, -28, BR-9)* Every portal screen and client message SHALL show the firm's logo, colours, display name and support contact and no Expat Ready mark.
- **CP-1-87** *(NEW · R2 · AG-15-27)* The portal SHALL serve on a verified custom domain where the firm's plan allows.

**Accessibility, mobile, platform (3.13, §11)**
- **CP-1-88** *(NEW · R1 · AG-8-16)* The portal SHALL meet WCAG 2.1 AA and be mobile-first.
- **CP-1-89** *(NEW · R1 · AG-15-29, -38, BR-15)* The portal SHALL emit `PortalActivityEvent`s (login, view case, view document, questionnaire progress and submit, upload, payment, message) and audit every client data event.
- **CP-1-90** *(NEW · R1 · AG-15:556)* Every client input SHALL be schema-validated (Zod / class-validator) and rejected early with a localised message; nothing persists on failure.
- **CP-1-91** *(CHANGED · R1 · decided v0.2 — AG1-D20)* Session tokens SHALL NOT be readable by page script (V1.5 uses `localStorage` — §12).
- **CP-1-92** *(NEW · R1 · AG-15:612)* Client reads SHALL meet p95 ≤ 300 ms and writes p95 ≤ 600 ms; questionnaire answer-save p95 ≤ 400 ms (`AG-08:642`).
- **CP-1-93** *(NEW · R1 · CP1-D6; AG-10 BR-14, AG11-D4)* Every message in the client's conversation SHALL carry a **case tag** (one of the client's cases, or General): (a) a message the client writes from inside a case SHALL be tagged to that case; (b) from the inbox the client SHALL pick "About:" (a case or General), pre-selected to the case when the client has exactly one open case; (c) a reply by email or WhatsApp SHALL keep the tag of the message it answers (matched by AG-10-10: the email's reply headers and the case number in the subject); (d) the tag of a new inbound email or WhatsApp is set by AG-10-59 (pointer; AG10-D1, AG10-D15(6)); (e) where AI is on, the Sorter MAY suggest a case, which staff confirm — never filed on the AI's match alone (AG11-D13); (f) staff sending from a case screen SHALL tag it to that case; (g) staff MAY re-tag a message, audited; the client SHALL NOT re-tag firm messages.
- **CP-1-94** *(NEW · R1 / R2 · CP1-D9)* In Release 1 the portal SHALL give a login only to the principal applicant of an individual client (and to the employer's primary contact, CP-1-16); the principal SHALL see and complete the family members' to-dos and document uploads on the case. In Release 2 the firm MAY invite an adult family member to their own login showing only their own items (scope to be specified then).
- **CP-1-95** *(NEW · R1 · CP1-D10; AG17-D49)* For each LMIA file in the employer's roster, once a decision is recorded, the portal SHALL show position counts — requested, approved and not approved — and SHALL NOT show individual positions, worker names, milestones or permit status.
- **CP-1-96** *(NEW · R1 · AG1-D20, AG-1-67)* A password change or a second-step reset SHALL end all of the client's other sessions at once, and the event SHALL be recorded in the audit log.

---

### 5. Business Rules

- **CP-BR-1 (Separate identity).** A client identity never reaches a firm endpoint and a firm identity never acts as a client (AG-15 BR-1). One person who is both a client and a firm user has two identities.
- **CP-BR-2 (Scope from identity).** Every client read or write is scoped from the authenticated identity: individual → own cases; organisation contact → firm-set roster (Release 2: seat scope). Client-supplied ids are checked against scope, never trusted (AG-15 BR-2).
- **CP-BR-3 (Allow-list rendering).** The portal renders only what `PortalVisibilityConfig`, the note visibility flag (AG-13 BR-4) and the portal switch allow; both flags must permit an item (an AG-13 client-visible note on a case whose config hides updates is not shown — judgment).
- **CP-BR-4 (Owner modules decide).** Signing rules are AG-05's, money AG-06's, documents AG-09's, messaging and consent AG-10's. What a questionnaire asks, each field's scope and its "Still true?" rule are SA-01B's; the case officer's questionnaire work and the case data are AG-07's (Chapter 13). The client's questionnaire screens, "Still needed" and "Review & sign" are this document's own (QD-2, QD-5). CP-1 calls the others; it re-implements none. *(changed v0.13 — QD-2)*
- **CP-BR-5 (Two sides, one wire).** A client completion changes the firm-side status through the owning event, idempotently; the portal never shows a state the server has not recorded (e.g. paid before the webhook).
- **CP-BR-6 (Never on behalf for signatures).** No portal state implies a staff signature for the client (AG-15-45).
- **CP-BR-7 (Retain, don't destroy).** No client action deletes a document, answer revision or message; suspension and revocation remove access, not data (AG-15 BR-6, BR-8).
- **CP-BR-8 (Client language, firm brand).** Every client string renders in `preferredLocale` with firm-default fallback and the firm's brand (BR-9, BR-10).
- **CP-BR-9 (No promise of outcome).** Status and decision wording is mapped content approved by the firm; CP-1 adds no outcome language of its own (`AG-15:671`; AG-07 BR-26 `AG-07:695` — we work for the firm, not the regulator: no regulator wording claims in client copy).
- **CP-BR-10 (Quiet means no automated outbound).** "Not started" suppresses automated client messages and invitations (AG18-D9); it does not lock a client out (judgment).
- **CP-BR-11 (Sessions).** Multiple devices, no auto-logout; no firm session setting exists (AG1-D20). A password change or a second-step reset ends all other sessions (CP-1-96).

---

### 6. States

**A. Portal access, as the client experiences it** (`portalStatus` and AG-15 C2, `AG-15:413-439`)

| Server state | What the client can do | What the client sees |
|---|---|---|
| No access | Nothing; no account | Login fails generically (no enumeration) |
| `PENDING_ACTIVATION` (Invited) | Set password via link | Set-password screen; login says "not yet activated — use the link in your invitation" |
| Expired link | Request a new link (CP-1-6) | "This link has expired" |
| `ACTIVE` | Everything in scope | Home |
| `SUSPENDED` (NEW enum) | Nothing in the portal. Every no-login link the firm sent still works (AG10-D4, AG10-D17(5)) | "Your access is paused — contact <firm>" |
| `REVOKED` (NEW enum) | Nothing in the portal; sessions dead. Every no-login link the firm sent still works (AG10-D4, AG10-D17(5)) | "Your access has been removed — contact <firm>" |
| Re-invited after revoke | Set password + consent | Set-password then consent screen |
| Firm force-logout / device revoked | Sign in again | Login screen; questionnaire work kept (AG-15-43) |
| Client or case "Not started" | Log in if `ACTIVE` | Normal portal; no automated emails |

**B. Work items, as the client sees them** (labels are structural placeholders; copy and FR-CA: Immigration-SME). The document words come from AG-9-26's one list (AG-15-57); the staff label "Sent back" is never shown to the client (AG09-D6(7))

| Type | Firm / module states (source) | Client label |
|---|---|---|
| Document | Needed: the checklist line has no document (AG-9-26; AG-7-15) | To provide |
| | A file is Checking or Scan unavailable (file states, AG-9-26 rule 4; AG-9-55) | Uploaded ✓ — we're checking it |
| | Received (the first part is clean; "Under review" is Received, AG-9-26 rule 9) | Received |
| | Infected file (Quarantined; AG-9-55) | Couldn't accept this file — please upload again |
| | Accepted | Accepted |
| | Needs replacing + reason | Please upload again — <reason> |
| | Done on behalf | Received by your case officer on <date> ✓ |
| | Not needed | Not needed |
| Questionnaire (one tab) | `ASSIGNED` / `OPENED` (AG-07 Chapter 13; was AG-08 §6) | To complete |
| | `IN_PROGRESS` | In progress — n% |
| | `SUBMITTED/LOCKED` | Submitted |
| | `CHANGES_REQUESTED` | Changes requested — <note> |
| | `EXPIRED` (link) | Ask your firm for a new link (portal access unaffected) |
| | Done on behalf | Received by your case officer on <date> ✓ |
| | Tab sent to another adult *(v0.13 — CP-1-104)* | Sent to <name> — <n> of <m> sections done (main client's view) |
| "Still true?" fact *(v0.13 — CP-1-107)* | Carried / Confirmed / Changed / Unanswered (SA-1B-266) | Still true? / Confirmed / Changed / Still true? |
| Review & sign *(v0.13 — QD-5; states owned by AG-07 Chapter 13)* | Sent | Review your details |
| | Confirmed — all correct | You confirmed on <date> ✓ |
| | Flagged — something's wrong | Sent to your adviser on <date> |
| | Confirmed an older version | Your details changed since you confirmed — please review again |
| Form to sign in Review & sign *(v0.13 — CP-1-119)* | Waiting | To sign |
| | Signed electronically (AG-05) | Signed |
| | Signed copy uploaded, not yet checked by the firm *(QD-21 A6)* | Signed copy received |
| | Signed copy checked / signed offline | Signed on paper |
| Invoice | `ISSUED` (AG-6-7) | To pay |
| | `PARTIALLY_PAID` | Partly paid — <balance> due |
| | `OVERDUE` | Overdue |
| | `PAID` | Paid — receipt |
| | `CANCELLED` / `VOID` | Cancelled |
| Agreement | `SENT` / `VIEWED` (AG-05 §6) | To sign / Waiting for <recipient> |
| | `CLIENT_SIGNED` with other client signers outstanding | You signed — 1 of 2 signed *(25 Oct — AG05-D2)* |
| | `CLIENT_SIGNED` / `COUNTERSIGN_PENDING` (firm still to sign) | Signed by you — waiting for your firm |
| Firm-service case *(25 Oct — MS-D16(6))* | Open / Done | In progress / Done |
| | `EXECUTED` | Signed |
| | Signed offline | Signed on paper |
| | `EXPIRED` / `VOIDED` / `DECLINED` | Expired / Withdrawn by your firm / Declined |
| Message ask | open / replied | Reply needed / Replied |

---

### 7. Key Entities

**Reused by reference — CP-1 defines none of these:** `ClientCustomer` with `portalStatus`, `preferredLocale`, suspend fields (`AG-15:451`); organisation party `PartyKind ORGANISATION` and `CORPORATE_SEAT` (`AG-15:188`, `AG-15:453`); `ClientPortalSession` (`AG-15:454`); `PortalVisibilityConfig` incl. `stageLabelMapJson`, `clientItemsInPortal` (`AG-15:455`); `ClientWorkItem` incl. `completedOnBehalf` (`AG-15:456`); `PortalActivityEvent` (`AG-15:457`); `PortalBranding` / `FirmBranding` (`AG-15:458`, `AG-01:514`); `PortalAccessPolicy` (`AG-15:459`); questionnaire assignment per person per filing, the review-and-sign record (AG-07 Chapter 13; was AG-08 §7), facts per subject with source and history (SA-01B SA-1B-260), person records and `PartyRelationship` (AG-02, X-2; `ContactFamilyMember` retired) *(changed v0.13 — QD-2)*; `Document` / `DocumentVersion` (AG-09 §7); `Invoice`, `Payment`, `Receipt` (`AG-06:472`, `:479`); `ESignEnvelope`, `OfflineSignRecord` (`AG-05:513`, `:518`); `Conversation`, `Communication`, `ChatMessage`, `ConsentRecord` (`AG-10:535`, `:538`); `Note.visibility` (`AG-13:464`); `automationState` (AG18-D10(a)).

**Client-side only (proposed):**
- **`ClientPortalPreference`** *(NEW, proposed)* — `identityRef` (client customer or organisation contact), `firm_id`, `lastViewedCaseId?`, `dismissedNoticeIds[]`, `updatedAt`. Holds UI conveniences only; language stays on the identity (`preferredLocale`), channel preference stays on the client record (AG-10 §3.4). No business state.

---

### 8. User Stories

- **US-1 Activate.** **Given** an fr-CA invite, **When** Client A sets a password within the link's life, **Then** she lands on a French, firm-branded home, is `ACTIVE`, and her officer is notified. **Given** an expired link, **Then** she sees "link expired" with "request a new link", and nothing reveals whether her email exists. *(CP-1-5, -6)*
- **US-2 Status, not workings.** **Given** "file preparation" mapped to "Preparing your application", **When** she opens her case, **Then** she sees only that label — no internal name, readiness, deficiencies or internal notes, in the UI or the API response. *(CP-1-23, -25)*
- **US-3 Upload, reject, re-upload.** **Given** a requested bank statement, **When** she photographs two pages, **Then** one new file shows "Uploaded ✓ — we're checking it" and, once clean, the officer is notified. **When** the officer marks it Needs replacing as blurry, **Then** she sees the reason in French and uploads again; the new file is added beside the first, which stays until the officer removes it *(changed 23 Oct — AG19-D18)*. *(CP-1-38 – -41)*
- **US-4 Questionnaire on two devices.** **Given** she answers on a laptop while uploading her passport from her phone, **Then** neither signs out and the laptop resumes at the same question. **Given** two required fields are empty, **Then** submit is refused with deep links; once complete, submit locks. **Given** one field is targeted for change, **Then** only it is editable, with the note. *(CP-1-7, -45, -47, -48)*
- **US-5 Pay.** **Given** a CAD invoice and a connected processor, **When** she pays, **Then** the payment is made on the firm's account in CAD and shows Paid with a receipt only after the webhook. **Given** staff recorded her e-transfer, **Then** it shows Paid with a receipt. *(CP-1-60 – -62)*
- **US-6 Sign.** **Given** an agreement for her and her spouse, **When** she opens the to-do, **Then** she reaches the AG-05 signing page in French, consents, signs, and sees "You signed — 1 of 2 signed"; when her spouse has signed and the firm has no stored signature applied, she sees "signed by you — waiting for your firm" until countersigned. **Given** a paper signature recorded by the firm, **Then** it reads "signed on paper". *(CP-1-53, -55, -57)*
- **US-7 Done on behalf.** **Given** the officer marked her emailed birth certificate "Done on behalf of client", **Then** she sees "received by your case officer on 3 Oct ✓"; a later upload of it is kept for review. *(CP-1-33, -34)*
- **US-8 Employer.** **Given** four LMIA files, three in scope, **When** the primary contact logs in, **Then** three files show with step and status and no workers, milestones or candidates; on a switch-on file, employer items appear by step; on a switch-off file, none. *(CP-1-21, -77, -78, -81, -83)*
- **US-9 Worker.** **Given** a worker with a linked individual case, **When** invited, **Then** they see only their own case. *(CP-1-82)*
- **US-10 Paused, removed.** **Given** two signed-in devices, **When** the firm suspends, **Then** the next action on either shows "access paused"; **When** it revokes, **Then** both sessions end at once and data stays. *(CP-1-12)*
- **US-11 Isolation.** **Given** Client A is signed in, **When** she requests another client's case or document id, **Then** nothing is returned and the attempt is audited. *(CP-1-1, -2)*
- **US-12 Not started.** **Given** an imported client, **Then** no automated invitation is sent; after the firm switches them on and invites them, activation and automated emails work. *(CP-1-17)*
- **US-13 Family link and Still needed** *(v0.13 — QD-1, QD-5 (1))*. **Given** case C-2026-00012 with Client B, Client A and Client D (10), **When** Client B opens the family link, **Then** he sees "Still needed" and three tabs; the marriage date is asked once and shows read-only on Client A's tab. **When** he presses "Send to Client A", **Then** Client A's link works only after the code sent to her email, and Client B sees "Client A: 3 still needed", not her answers. **Given** Client B returns for a second case, **Then** his date of birth is not asked and his address shows "Still true?". **Given** Client A uploads her language test, **Then** it leaves her list at once, and the next reminder from the firm's row lists only what is still missing. Failure: **Given** an expired link, **Then** "This link has expired — contact <firm>" shows and no case data. *(CP-1-103 – CP-1-107, CP-1-110, CP-1-114 – CP-1-116)*
- **US-14 Review & sign** *(v0.13 — QD-5 (2))*. **Given** staff sent Review & sign, **When** Client A opens it on her phone, **Then** she sees a plain summary of her own facts and the household facts, taps "All correct" with the consent step, prints, signs and uploads IMM 5476, and the record keeps the time, facts version, channel and consent evidence with its version. **When** Client B taps "Something's wrong" and writes "My middle name is Client N", **Then** the note reaches the officer's To-review list and no fact changes. **Given** staff later correct Client A's address, **Then** her link reads "Your details changed since you confirmed — please review again" and nothing is re-sent by itself. Failure: **Given** a government form whose edition the pack does not mark as accepting an electronic signature, **Then** only "Download, print, sign and upload" is offered, and no signature is ever applied for her (QD-6). *(CP-1-117 – CP-1-122)*

---

### 9. Edge Cases

- **Client with no email** → cannot be invited (`AG-15:528`); link doors that need email are unavailable; staff work on behalf.
- **Same email as client of two firms** → separate identities, resolved by the firm's web address; on the shared login page the person picks the firm (CP-1-4; CP1-D11).
- **Same person is an employer primary contact and an individual client of the same firm** (e.g. owner-operator) → two identities today; no account switcher specified (§13 Q18).
- **Primary contact changes at the employer** → old contact's access must end and the new contact be invited; not specified in AG-15 (§13 Q21).
- **Two firm users invite at once** → one token wins (`AG-15:530`); the client sees one working link.
- **Cached token after revoke** → refresh fails (`AG-15:532`).
- **Oversize / wrong-type file** → refused at slot issue with a clear message; nothing stored (`AG-15:537`).
- **Hash-identical re-upload** → the upload is kept and AG-09 labels it for staff, "Same file as …" (AG-9-31; AG-9-5).
- **Questionnaire link expired while the client has portal access** → the portal opens the assignment through the client's session; link expiry governs the link door only (judgment, §13 Q12).
- **Firm requests changes while the client is mid-edit on another device** → CP-1-111 (a save on an older revision is refused, never silently applied) *(changed v0.13 — QD-2; was "AG-08 concurrency rules", `AG-15:551`)*.
- **Client pays while staff are recording an offline payment for the same invoice** → AG-06 accepts the extra: it goes to the case's trust balance when trust is on, otherwise to credit, and a receipt is sent either way (MS-D20(14), MS-D11(5)); the client sees the outcome after the webhook.
- **Client writes on WhatsApp and in the portal** → one conversation; each message tagged by CP-1-93 — a WhatsApp reply keeps its tag, a new one with no case clue lands as General for the file owner to tag.
- **Firm paused corporate (Super Admin emergency switch)** → staff side read-only (US-12 `AG-17:970`); portal behaviour not specified (§13 Q20).
- **Client paused, then automations paused ("Pause client automations")** → login unaffected by the latter; no automated emails (CP-1-17).
- **Bill to employer for a worker's case** → no surface in the employer portal (§13 Q19).
- **Main client forwards the family link** *(v0.13)* → allowed; the link warns that anyone with it sees the whole family's answers; a sent adult's tab stays locked to its own link (CP-1-103, CP-1-104).
- **A sent adult never enters the code** *(v0.13)* → the tab stays locked for the main client; staff may take it back or resend (CP-1-104).
- **A fact changes while the person is reviewing** *(v0.13)* → on "All correct" the record keeps the version shown; the confirmation at once reads "confirmed an older version" (CP-1-120, CP-1-121).
- **Reading a passport is still running when the client reaches its section** *(v0.13)* → the questions show; a later proposal that differs is a conflict for staff, never for the client (CP-1-108; SA-1B-264).
- **Child turns 18 during the case** *(v0.13)* → own lines appear at the next age check; staff decide on "Send to" (CP-1-105).

---

### 10. Access model

- **Authentication.** Client JWT pool separate from staff (`AG-15:161-163`); refresh-token sessions per device (`ClientPortalSession`).
- **Authorisation.** Client guards (individual / organisation contact; V1.5 has `IndividualClientGuard`, `CorporateClientGuard`, `ClientTypeGuard`, `AG-15:621`) plus record scope derived from identity. No `agent/*` key is ever evaluated on a client route (AG-15 C4 enforcement, `AG-15:583`).
- **Individual scope.** Own cases (`clientCustomerId`), their documents, assignments, invoices billed to them, envelopes where they are a recipient, their conversation, client-visible notes.
- **Spouse / dependant.** *(CP1-D9)* In Release 1 only the principal logs in and sees and does the family's items on the case; an adult applicant may answer their own tab through their own link after the main client presses "Send to" (CP-1-104), without a portal account; staff may resend or take it back *(changed v0.13 — QD-2)*. Minor dependants are handled by a parent on the case (CP-1-105). Separate adult logins are Release 2 (CP-1-94).
- **Employer primary contact (Release 1).** The organisation party's firm-set roster of LMIA files; per file, only items whose provider is the employer (`AG-17:329`) and only when the switch is on; invoices billed to the organisation on in-scope files; the organisation's conversation. Never workers' cases, milestones or candidate data (subject to §13 Q6).
- **Seats (Release 2).** Scope from the `CORPORATE_SEAT` relationship and `scopeJson` (`AG-15:453`).
- **Firm controls.** Visibility config and switch (AG-15-14, AG-15-47) decide what renders; the server enforces it (AG-15-17).

---

### 11. Scalability · Security · Performance

**Public surface hardening.** Login, set-password, forgot/reset, "request a new link", and any link door are rate-limited per IP and per account/link, token-gated, payload-limited and enumeration-safe (`AG-15:603`; AG-8-36; AG-5-47). Failed-login throttling and anomaly events feed AG-15-40. Bot mitigation on public forms (AG-8-36).

**Tokens and sessions.** Single-use, short-life activation and reset tokens (BR-4); refresh tokens stored hashed (`AG-15:621`). Session tokens not readable by page script (CP-1-91, Release 1 — V1.5 uses `localStorage` today). Because clients are signed out only after 28 days unused (AG1-D18, AG01-29(1)), per-device sign-out, the firm's per-session revoke, and the end of all other sessions on a password change or second-step reset (CP-1-96) are the controls for a lost or shared device.

**Presigned URLs.** Upload slots issued only after type/size validation, content type locked, tenant-prefixed keys, short TTL (AG-9-1, AG-9-2); reads only for documents in scope (AG-5-42). V1.5's any-key read URL and client-chosen `isPublic` flag are defects not to carry forward (§12).

**PII.** No client PII in logs, traces or template-selection logs (BR-16; `AG-15:599`); staff personal contact details hidden unless opted in; the portal shows the client their own data in full but never another person's restricted fields *(changed v0.1 — AG7-D10)*; what the main client sees of another adult follows CP-1-50 and CP-1-104 *(changed v0.13 — §13 Q8 closed)*. Review & sign summaries show values in full to the person themselves; passport and financial numbers never go into the content of an email, WhatsApp message or notification (rule carried from retired AG-08 §11).

**Tenant isolation.** Target `firm_id` with RLS (`AG-15:596`); until then app-side scoping plus client guards, explicitly flagged as the gap.

**Scalability · performance · accessibility.** The client plane scales independently of the firm console (`AG-15:593`); labels, toggles, locales and branding are data, not deploys; lists are keyset-paginated; file bytes never pass through the API. Budgets per CP-1-92. WCAG 2.1 AA (CP-1-88).

---

### 12. Reference Note — V1.5 vs NEW vs CHANGED

> **Not verified against ERv2 `origin/dev` (DOCS-6); V1.5 is a behavioural reference, not a code donor.** AG-17 records that ERv2-frontend has the client portal only as mock screens on fixtures with no backend (`AG-17:1172`). The statements below were read from the local V1.5 copy on 2026-10-05.

**Exists in V1.5 (behaviour to learn from)**
- Routes: `/client-login`, `/client-portal/set-password`, `/client-portal/reset-password`, `/client/individual/dashboard`, `/client/individual/case/:caseId`, `/client/corporate/dashboard`, `/client/corporate/case/:caseId` (`V1.5-UI:App.tsx:486-501`).
- Auth API `client-portal/auth`: login, refresh, logout, logout-all, who-am-i, forgot, reset, set-password (`V1.5-API:client-portal-auth/client-portal-auth.controller.ts:52-192`); controllers `@Public()` with client guards (`individual-client-portal.controller.ts:37-40`).
- Individual API: profile get/patch, cases, case detail, dependants get/post/patch (no delete), case documents, invoices, retainer agreements, SQR get/put, submit-SQR, standard and custom document upload (`individual-client-portal.controller.ts:166-398`). Corporate API: the same minus dependants and submit-SQR, plus `employees` (`corporate-client-portal.controller.ts:173-328`).
- Document upload works via presigned S3: the UI gets an upload URL then PUTs the `mediaId` to the document (`V1.5-UI:features/individual-client-dashboard/utils/index.tsx:20-31`; `hooks/use-individual-portal.ts:519-522`); rejection reason shown and re-upload allowed (`document-table.tsx:148-150`, `:204-205`).
- Case detail tabs: documents, invoices, retainers, SQR, communication (`individual-case-detail.tsx:427-460`); chat per case via `individual-client-portal/communication/chat/:entityType/:entityId`.

**Recorded defects (verified)**
- **"Pay Now" has no click handler** (`individual-client-dashboard/components/invoices-table.tsx:144`; corporate `invoices-table.tsx:137`).
- **"Sign Agreement" is not a dead button**: the brief said it has no handler, but it is wrapped in a `<Link>` to the legacy public retainer page `/retainer-agreement?code=<retainerLinkCode>` (`retainers-table.tsx:135-137`; corporate `:125-127`; route `App.tsx:476`) — the older link-code retainer system, not the e-sign engine at `/sign/:token` (`App.tsx:484`). AG-05 already notes the two unintegrated systems (`AG-05:164`). Target: CP-1-53.
- **Case timeline is a hardcoded nine-step list** — the legacy `caseProgress` enum (Retainer/Agreement → … → Final Case Status), not IRCC literals (`individual-case-detail.tsx:30-40`); AG-07 retires that enum and makes government steps pack data (`AG-07:362`). Target: CP-1-23.
- Upload gated on `PENDING`/`REJECTED`, so `REQUESTED` items cannot be uploaded (`document-table.tsx:178`); no camera capture attribute (`:184`).
- Submit-SQR endpoint exists but no UI calls it (`api-resources.ts` `SUBMIT_SQR`; no use under `features/`).
- Presigned read URL signs any key the client passes; upload lets the client choose `isPublic` and any file type (`individual-client-portal.controller.ts:66-88`).
- Tokens in `localStorage` (`context/client-portal-auth.tsx:119`, `:161-162`).
- Expat Ready logo and copyright hardcoded in the portal layout (`client-portal-layout.tsx:93`, `:140`).
- Login asks the user to choose Individual or Corporate (`client-login-page.tsx:21-22`).
- Corporate portal lists employees with email, phone, date of birth and individual case id (`employees-table.tsx:37-89`) — contrary to AG17-D49.

**NEW:** everything in §4 tagged NEW — notably host-resolved branding, mapped status, the work-item model, scan states, camera capture, targeted re-open, `preferredLocale`, online payment, signing hand-off, paused/removed screens, roster scoping and the portal switch.

**CHANGED:** two apps → one shell (CP1-D3); `ClientCorporateCustomer` → organisation party; dependants editable → read-only family via questionnaire; hardcoded timeline → pack-driven mapped steps; employee list removed.

**Spreadsheet (mentions only — not a portal spec).** "Send Login Credentials" on the client and case screens (`XLSX` "Client Main Screen" C9, C44; "Case Screen-Case Details TAB" G4); "Client will have edit, delete & view access" and "This should be visible to Agent and Clients" on "Client Main Screen Draft" A3/A5 — the latter superseded by AG-15's allow-list (AG-15-14; BR-3); forms assigned for e-signature "will reflect on client portal and will go on email also" ("Case Screen-Document Tab" B42). "Send Portal Invite" on the "Settings" sheet (D56) sits among staff-user fields and probably concerns staff, not clients (not relied on).

---

### 13. Open Questions

Listed, not decided. Owner in brackets.

1. **Officer name in the portal.** Firm brand only, or also the assigned officer's name? (AG-15 Q7 `AG-15:666`; founder)
2. **Client MFA default** — required, optional or off? (AG-15 Q3 `AG-15:662`; founder)
3. **Expired activation link — who reissues?** Self-service reissue, or alert the officer? And the default TTL: BR-4's existing 5-minute activation window (`AG-15:394`, diagram `:89`) is impractical for an emailed invite, while AG-15-41 makes TTL a firm policy. (AG-15; founder)
4. **Portal domain vs "no Expat Ready".** AG-15 BR-9 says no surface leaks "Expat Ready" (`AG-15:399`); the default host is `*.portal.expatready.app` (`AG-01:200`) or `*.expatready.app` (`AG-16:182`) — two formats, both branded. (AG-01/AG-16/AG-15; founder)
5. **Default visibility config** for a new case (AG-15 Q5 `AG-15:664`), and the unmapped-step rule (CP-1-24). Release placement: `99-Phasing:19` puts "plain-language status" in Release 1 and `99-Phasing:20` puts "granular per-stage visibility" in Release 2 — which parts of AG-15-15 are Release 1? (founder)
6. ~~**What the employer sees of candidates.**~~ **Decided (CP1-D7):** nothing in Release 1; AG-17-30 to be aligned (knock-on).
7. ~~**Positions on the employer view.**~~ **Decided (CP1-D10):** counts only, after the decision.
8. ~~**Spouse privacy model.**~~ **Closed 7 Nov (v0.13) — answered by X-2 (4), AG07-D20(m), AG07-D23, SA1B-D65 and SA1B-D83:** the main client sees another adult's answers unless that adult's tab was sent ("Send to") or staff ticked "Keep private from the principal"; then only progress. A minor's answers show to both parents; a minor has no tick (CP-1-50, CP-1-104). Original question: can the principal see an adult spouse's restricted answers?
9. ~~**Adult spouse / dependant portal login.**~~ **Decided (CP1-D9):** principal only in Release 1; adult family logins Release 2.
10. ~~**Thread scope.**~~ **Decided (CP1-D6, revised): one conversation per client, tagged by case; tagging rules CP-1-93.** **Still open:** does the conversation show the client's WhatsApp and email messages alongside portal chat (proposed: yes, channel-badged, as AG-10's one conversation)?
11. **Quiet and an active portal user.** Does "Not started" (or "Pause client automations") affect an already active client's portal beyond automated messages? *(Manual invite decided — CP1-D8: allowed, does not switch the client on.)* Background: AG-18 says the firm "invites imported clients when it chooses (AG18-D7)" (`AG-18:140`) but also "no portal invitation … until switched on" (AG18-D9 `AG-18:111`). (AG-18; founder)
12. ~~**Link doors after portal activation.**~~ **Closed 18 Oct — AG16-92:** every action link in a client email or WhatsApp is a no-login token link and keeps working whatever the client's portal status, writing the same record as the portal; a signed-in client lands in the portal (AG-10-85). ~~Should questionnaire, document-request and pay links keep working once a client has a portal login, or redirect to login?~~ (AG-08/AG-09/AG-06/AG-15)
13. ~~**Signing inside the portal.**~~ **Decided (CP1-D4):** hand-off to the AG-05 signing page, returning to the portal.
14. **Corporate signatory vs primary contact.** When the "signs for the organisation" recipient (AG-5-50) is not the primary contact, is any portal surface expected for them in Release 1? (AG-05/AG-15)
15. **Client money view.** *(Closed 25 Oct — MS-D24.)* The client sees the statements the firm sent (MS-D21(16)); no payment plan schedule exists (withdrawn, MS-D21(19)); the client sees the trust balance per case in the portal and on statements, following the "Money & documents to sign" visibility for that client with no new setting (MS-D24(5); CP-1-101); online card payment is the full amount only, part payments are offline (CP-1-102; product audit O6). Nothing is open here.
16. **Delete.** The spreadsheet gives the client "edit, delete & view" (`XLSX` "Client Main Screen Draft" A5); AG-09/AG-15 retain every version (AG-9-5, BR-8). Confirm no client delete. (founder)
17. **Profile editing scope.** *(Narrowed — CP1-D5: phone, mailing address and language only; email fixed, change by request.)* **Still open:** do those edits need officer approval before they take effect, or apply at once with a notice to the officer (this draft)? Email change is open in AG-07 §13 item 19 (`AG-07:1106`). (AG-07/AG-08; founder)
18. **One person, two identities.** Owner-operator who is both an employer contact and an individual client: separate logins or an account switcher? (CP1-D3 follow-up; founder)
19. **Invoices billed to the employer on a worker's case** (AG-6-41 Bill to) — no surface in the employer portal, whose scope is LMIA files. Paying needs no portal: the employer's pay link arrives by email (AG16-92; MS-D6(3)). Whether the portal also lists them stays open. (AG-06/AG-15)
20. **Is the employer portal plan-gated?** AG-17 US-12 (`AG-17:967`) vs AG17-D35 (`AG-17:150`) and AG-15 BR-17 (`AG-15:407`). And portal behaviour when Super Admin's corporate emergency switch is off. (SA-03/SA-12; founder)
21. **Primary contact change.** Revoke-and-invite, or transfer the portal identity? (AG-15)
22. **Locale switching scope.** Does a language switch inside the wizard (CP-1-49; was AG-08 BR-12) change the stored `preferredLocale` (AG-15-36), or only that session?
23. **Client consent panel.** Should the portal show the client's channel consent and let them withdraw marketing consent there, beyond AG-10's unsubscribe link? (AG-10; founder)
24. ~~**Offline / paper paths.** For a client who never activates: is everything done on behalf plus link doors,~~ **Closed 18 Oct — AG16-92 (first part):** email-first — every item reaches the client by email and every ask has a no-login route (reply with attachments, or a no-login link; AG-10-85); done-on-behalf stays for paper and phone. **Still open:** should the portal invite be suppressed for clients the firm marks "paper only"? (AG-15; founder) — AG16-92 does not answer this part.
25. **Client notification preferences.** May the client set their own preferred channel (email / WhatsApp) in the portal, or is it staff-set only (AG-10 §3.4 `AG-10:252` "staff can set on the record")? (AG-10)
26. ~~**Government forms through the AG-05 signing page**~~ **Answered 7 Nov — QD-6:** a government form in Review & sign is printed, signed and uploaded (or staff tick "Signed by client"), unless the pack marks that form edition as accepting e-signature (`signatureMethod`); "All correct" is recorded with AG-05's consent evidence; AG-5-61 rule 6 stands (CP-1-118 – CP-1-120). Original text: *(new v0.13 — QD-5 (2))*. QD-5 says the forms that need the person's signature are signed in Review & sign "e-sign where accepted (AG-05 signing and consent evidence)". AG-05 AG-5-61 rule 6 says government forms are **not** sent through AG-05's signing button; they keep AG-07's "Signed by client" tick or an upload. CP-1-119 is written to QD-5. Decide: does QD-5 change AG-5-61 rule 6 for government forms that accept an electronic signature, and how is "accepted" read (the form line's signature method, SA-1B-102 / SA-1B-30 rule 5)? **Owner: the product owner; AG-05 and AG-07 to apply.**
27. ~~**"IRCC" in the Review & sign wording**~~ **Answered 7 Nov — QD-7:** no regulator name; wording "This does not replace the government's own declaration; you will still sign that when your representative asks."; Rule 7 and SA-01B BR-21 stand (CP-1-122). The counsel / CICC adviser check before launch remains (QD-5 Action). Original text: *(new v0.13 — QD-5 Action)*. QD-5 says the wording states it "does not replace IRCC's own declaration". Rule 7 and SA-01B BR-21 say client-facing text names no regulator ("the government"). CP-1-122 is written as "the government's own declaration" until decided. Decide whether this wording is an exception to Rule 7; the lawyer or CICC adviser check before launch (QD-5 Action) also confirms the consent text. **Owner: the product owner; counsel or CICC adviser for wording.**
28. ~~**What the Review & sign summary covers**~~ **Answered 7 Nov — QD-8:** each adult's summary includes the shared household facts (CP-1-117). Original text: *(new v0.13 — QD-5 (2))*. QD-5 says "a plain-language summary of their own facts". Household facts (marriage date, children's list) go into each adult's forms but are answered once. Decide whether each adult's summary also shows the household facts (read-only) and the filing facts of their own filings. **Owner: the product owner.**
29. ~~**Partial submit**~~ **Answered 7 Nov — QD-9:** the questionnaire can be submitted with gaps; no firm setting; missing items go straight onto Still needed (CP-1-47, CP-1-114). Original text: *(moved v0.13 from retired AG-08 §13 Q9; QD-2)*. AG-08 proposed "block submit until complete; the firm can enable partial submit", never confirmed. Gaps are now a warning (SA-1B-15; QD-3) and "Still needed" lists what is open (QD-5). A firm setting conflicts with zero setup (Rule 9). Decide: block, always allow submit with the gaps listed in Still needed, or a firm setting. **Owner: the product owner.**
30. ~~**Still needed for a private adult on the family link**~~ **Answered 7 Nov — QD-9:** the main client sees a count only, never content (CP-1-115). Original text: *(new v0.13 — QD-5 (1))*. CP-1-115 shows the main client only a count for a sent or private adult, reading "progress" in SA1B-D65 rule 1 as including the count of open items. Confirm that a count (with no item names) is acceptable. **Owner: the product owner.**

**Immigration-SME items (the immigration expert; founder final authority)**
- The client-facing labels for every delivery step and each pack's government steps, decision outcomes and closure reasons, so they reassure without promising an outcome (`AG-15:671`).
- The FR-CA wording of invite, activation, link-expired, access-paused/removed, rejection, changes-requested, payment, signing-status and nudge copy, and the §6.B labels.
- The plain-language help text for document types and questionnaire jargon shown to clients.

### 14. History moved out of the build path (v0.12)

Nothing here is a build instruction. Each row gives the place and the exact v0.11 text that v0.12 replaced (X-1: no struck or historical text in the build path; AG19-D73 for CP-1-39 and CP-1-41).

| # | Where (v0.11) | v0.11 text, word for word | v0.12 text |
|---|---|---|---|
| 1 | §3.5 How it works (M8) | ~~Every upload is a new version (AG-9-5 `:459`).~~ *(22 Oct — AG19-D6; 23 Oct — AG19-D18, AG19-D19)* Every client upload is added as a part of the document's current version, whatever its status; it never replaces a file. | Every client upload is added as a part of the document's current version, whatever its status; it never replaces a file (AG19-D6, AG19-D18, AG19-D19). |
| 2 | §3.5 pointer | Home: AG-9-65 rule 2 in `FINAL-Agent-FR/AG-09-document-management_v1.25_2026-10-25.md`. | Home: AG-9-65 rule 2 in `FINAL-Agent-FR/AG-09-document-management_v1.26_2026-10-26.md`. |
| 3 | §3.5 phone scan (M8) | Camera capture with multi-page assembly on phones (AG-9-4 `:458`); *(22 Oct — AG19-D10)* multi-page capture is AG-19's phone scan (CP-1-41). *(23 Oct — AG19-D49; 25 Oct, later — AG19-D58)* A password-protected PDF | Camera capture with multi-page assembly on phones (AG-9-4 `:458`); multi-page capture is AG-19's phone scan (CP-1-41; AG19-D10). A password-protected PDF |
| 4 | §3.5 password (M8) | if the build trial shows the browser cannot unlock (AG19-D51). | if the build trial shows the browser cannot unlock (AG19-D49, AG19-D51, AG19-D58). |
| 5 | §3.5 bullet (M8) | (AG19-D18; AG-9-67 is staff-only). ~~Replacement = new version (AG-9-5, BR-8).~~ The spreadsheet's | (AG19-D18; AG-9-67 is staff-only). The spreadsheet's |
| 6 | CP-1-39 (S21) | - **CP-1-39** *(NEW · R1 · AG-9-20, AG-9-21)* An uploaded file SHALL show "checking your file" until scanned; a quarantined or unscannable file SHALL never be served and SHALL re-open the to-do with a plain message. | - **CP-1-39** *(NEW · R1 · AG-9-20, AG-9-21, AG-9-55)* An uploaded file SHALL show "checking your file" until scanned. A file that is not clean SHALL never be served. Only an infected (quarantined) file SHALL re-open the to-do with a plain message asking the client to upload again (AG-9-55). A file the scanner could not check SHALL stay "checking your file" until the scan completes, and the client SHALL NOT be asked again. |
| 7 | CP-1-40 (M8) | *(V1.5 · R1 · AG-15-21, BR-8, AG-9-10; changed 23 Oct — AG19-D18)* | *(V1.5 · R1 · AG-15-21, BR-8, AG-9-10, AG19-D18)* |
| 8 | CP-1-40 (M8) | the earlier file SHALL be kept until staff remove it (AG-9-67). ~~re-upload as a new version; the prior version SHALL be retained~~ | the earlier file SHALL be kept until staff remove it (AG-9-67). |
| 9 | CP-1-41 (M10, M8) | - **CP-1-41** *(NEW · R1 · AG-9-4)* On mobile the client SHALL be able to capture pages with the camera, retake, and assemble several pages into one document where the item allows. *(changed 22 Oct — AG19-D10, pointer)* Capturing | - **CP-1-41** *(NEW · R1 · AG-9-4, AG19-D10)* On mobile the client SHALL be able to capture pages with the camera, retake, and assemble several pages into one document. Capturing |
