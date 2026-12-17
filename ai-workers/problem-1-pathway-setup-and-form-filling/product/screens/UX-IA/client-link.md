# The client link (`/link`) · UX-IA-PER-SCREEN

Shared rules G1-G15 and the demo firm: `README.md`. This is a **client page**: no staff frame; the firm's branding header (IR-7 part B: logo, name, colour after the code), one reading column of **640 px** (G2), 44 px targets at 390 px (UXL-09), copy at about grade 6-8 (BIC-20). Film 1 scene 7 ("the family answers once, on their phone"). Designed phone-first; the mockups are drawn at 1440 (the brief's width) with the 640 px column, and the build checks 390.

**States on every client screen (challenge 16; phones lose signal):** loading: the card's skeleton, never a blank page, and the button reads "Loading…" if slower than 1 s; error: "We could not load this. Check your connection and try again." with **Try again**, answers already typed kept in the browser until saved; saving: "Saving…" then "Saved" next to the part's title; offline: a thin bar "You're offline. We'll save when you're back."; a lot: questions 5 to a page, documents grouped by person.

**Before** (`design/before/` has none: `/link` without a link session answers "This link does not work. Ask whoever sent it for a new one."; a link session needs the case officer's Send… and the emailed link, which this lane did not walk). Read from code (`runtime/link-page.tsx`, `runtime/questionnaire.tsx` on `5aebbcb22b`): "Check it's you" with "Send me a code"; "Before you start", "About the application", "Your documents"; the questionnaire's buttons "Save and continue", "Save and come back later", "Previous section" / "Next section"; staff-only lines sit in the same file ("Only questions the client fills. Typing here tries the fields; nothing is saved.") and must never reach a client.

## Screen 1 · Check it's you
1. **Persona/jobs:** an adult of the family, on a phone, from an email. Jobs: prove it is them (code by email), get in. **Primary:** **Send me a code** → then **Continue**.
2. **Organisation:** one card: the firm's branding is **not** shown before the code: on `/link` the brand arrives after the code through `GET /api/link/brand` (IR-7 Part B, P-939 (1)); the licence number is shown only after the code everywhere (P-940 (1)). (The signing page, IR-7 Part A, does show the firm before the code: `sales.md` Screen 10.) heading, one sentence, the masked email, the button; after sending: 6 boxes for the code, "Send a new code" link (after 30 s). No tabs, nothing collapsible.
3. **View:** single card, centred, 640 px column.
4. **States:** wrong code "That code is not right. Check the latest email, or send a new code." on the field (BIC-13); expired link "This link no longer works · Ask your case officer for a new one." with no blame.
5. **Words:** Check it's you · We will send a 6-digit code to p•••@example.com. · Send me a code · Enter the code · Continue · Send a new code.
6. **Demo:** the Film 1 family's spouse. **Path:** L1. Case page › People › the spouse › Send link (the case officer). L2. Open the email (staging inbox), open the link on a phone-size window. L3. Send me a code, type it.
7. **Benchmark:** **Stripe Link / bank one-time-code sign-in**: one field, auto-advance boxes, resend timer.
8. **Mockup:** `design/mockups/link-check-1440.png`.

## Screen 2 · Your questions (the list of parts)
1. Jobs: see what to answer, how far along, pick up where I left off. **Primary:** **Continue** (the first unfinished part).
2. Branded header (firm logo, name) › greeting "Hello, [first name]" › progress card ("3 of 7 parts done", a bar) › **list of parts** as rows (verb-led titles, BIC-10: "Tell us about your travel history"), each with status (Not started · In progress · Done · Waits for the firm) and its time ("about 5 minutes") › "Your documents" card (count to upload, Open) › "Questions about the questions?" card with the case officer's name and email.
3. A task list (not a stepper: parts can be done in any order the rules allow, BIC-10).
4. All done: Screen 5. Nothing for this person: "Nothing to answer for you. Your case officer will be in touch."
5. **Words:** Your questions · Answer each part when you can. Your answers save as you go. · Continue · statuses above · Your documents · "Your case officer: [name], [email]".
6. **Demo:** spouse with 7 parts, 3 done (asked-once: personal details already confirmed from the passport show "Please confirm", BIC-01). Path L4: answer 3 parts across two visits.
7. **Benchmark:** **GOV.UK task list pattern** and TurboTax's section list. Copied: task list with statuses (GOV.UK), time per section (TurboTax).
8. **Mockup:** `design/mockups/link-questions-1440.png`.

## Screen 3 · One part (questions)
1. Jobs: answer up to 5 questions a page, understand why each is asked, save. **Primary:** **Save and continue**.
2. Part title and "Part 3 of 7" › at most 5 questions (BIC-19 client pages) › each with its label, hint and a "Why we ask" link that opens a short note under the question (not a tooltip: needed to act, BIC-14) › Save and continue (primary, full width on phones) › "Save and come back later" (link).
3. A form, one column. Repeating answers (travel, addresses) as a list with "Add another".
4. Not answered yet is normal (BIC-04: "(optional)" marked; required ones say "required"); an impossible date refused on the field with the fix; a dependent answer that changes flags its follow-ups (BIC-03).
5. **Words:** Save and continue · Save and come back later · Why we ask · Add another · "Please confirm: we read this from your passport" (BIC-05 for the client).
6. **Demo:** "Travel history" with 2 trips. Path L4.
7. **Benchmark:** **GOV.UK question pages** ("one thing per page" relaxed to ≤ 5) and TurboTax "why we ask".
8. **Mockup:** `design/mockups/link-part-1440.png`.

## Screen 4 · Your documents
1. Jobs: see which documents to send, upload from the phone camera or files. **Primary:** **Upload** (per row; the first missing row's button is the primary).
2. List of the person's documents: name, why (one line), status (Needed · Sent · Checked · Please send again with the reason), Upload. Sent ones collapse into "Sent (5)" (G13).
3. List with per-row action; camera upload on phones.
4. Upload failed: on the row, "That file did not upload. Try again." (keeps the list). Wrong type: "Send a PDF, JPG or PNG under 10 MB."
5. **Words:** Your documents · Send these when you can. · Upload · Needed · Sent · Checked · Please send again.
6. **Demo:** 6 needed, 4 sent, 1 "Please send again: the photo is blurred". Path L5: upload 4 files (sample scans made for the demo), the officer returns one (C12).
7. **Benchmark:** Clio Grow / Docketwise client document requests.
8. **Mockup:** `design/mockups/link-documents-1440.png`.

## Screen 5 · All done
1. Jobs: know it is done and what happens next. **Primary:** none (a link "Check your answers").
2. One card: tick icon, "You have answered everything", what happens next (3 short lines: the firm checks; they may ask; you will hear by email), case officer contact. 3. Card. 4. A part returned by the firm reopens Screen 2 with "1 part needs a change". 5. **Words:** You have answered everything · What happens next · Check your answers. 6. **Demo:** the principal applicant (all done). Path L6. 7. **Benchmark:** GOV.UK confirmation page. 8. **Mockup:** `design/mockups/link-done-1440.png`.
