# PF-120 part 3: our console's Templates page and "Send me a test" (concept; R1.120)

Row: PF-120 part 3 in `BACKLOG.md` (R1.120, ExpatReady's own templates). Decisions: P-842 (R1.120 in Release 1), P-916 (R1.120 narrowed: catalogue, drafts, publish with its refusals, versions, "Send me a test" to the sender only; the 7-day notice, part 2, is later), P-223 (4) (no board: the tech lead approves after an independent challenger). API: PF-120 part 1, #5276 (`api/src/platform/messages/platform-templates/`, in the merge queue; this concept reads its head `claude/nice-shannon-gpru9j`). Board: `design/board.html` (no journey canvas in a cloud lane; the HTML is the board).

## 1. Job and journey
**Job:** an ExpatReady content publisher changes the wording of one of our templates, sees in words why a publish is refused, fixes it, publishes it, checks the result with a test sent only to themself, and can roll back to an earlier version. Persona: Content publisher (role `platform-content-publisher`); the Platform Owner does the same and is the only one who publishes or rolls back an ExpatReady-owned email. Requirements: SA-5-48 (catalogue facts), SA-5-21, SA-5-22 (draft → published → superseded), SA-5-24 (author, publisher, time, note; rollback with a reason), SA-5-25 (refusals), SA-5-61 (an ExpatReady email is live at once), SA-5-78 ("Send me a test").
**Journey (the build's acceptance test walks it):** Console → Templates → filter Kind "Automatic" → open "Document requested" (Sample) → Email · English → edit the body, type `{{ client_nmae }}` → Save draft → change note → Publish → refused: "client_nmae is not a field of this template." on the body → insert `client_name` from the field list → Save draft → Publish → "Version 3 is published. Version 2 is superseded." → Send me a test → "Sent to you at publisher@… (demo inbox)." → open `/inbox` as that address: one email "[Test] …" with Sample values → Versions → Roll back version 2 with a reason → version 4 published.

## 2. Ten layers (STANDARDS §2)
| Layer | Exists (main + #5276) | New in the build |
|---|---|---|
| Data | `plat_template_catalogue`, `plat_template_draft`, `plat_template_version_note`, `msg_template(_version)` (#5276) | none (no migration) |
| Rules | `catalogue.ts` refusals, owner-only, stale and draft-token checks (#5276) | test-send: own address only, Sample fill, "[Test]" mark |
| Engine | PF-19b `fillFields`; PF-19r `MessagesMail.sendIn` with `platformAccount: true` (PF-117 part 2's staff invite) | none |
| Contract | `GET/POST /api/system/templates`, `GET :key`, `PUT :key/draft`, `POST :key/publish`, `POST :key/rollback` | `POST /api/system/templates/:key/test-send` (§6) |
| Keys | `system/template:list|read|create|edit|publish|test-send` seeded on Platform Owner and Content publisher (#5276 migration; the row's Question 2 is settled by it) | none |
| UI | placeholder `web/src/modules/system/templates-page.tsx`; menu entry in `placeholders/sections.tsx` (gated by `:list`) | the page, `templates-contract.ts`, a `:key` route |
| Audit | `@SystemChange` writes one line per change in its transaction | the test-send's one line (same mechanism) |
| AI | none | none (live AI off) |
| Governance | owner-only for ExpatReady emails (403 + DB trigger) | the page says it before the click |
| Team code | the team's admin template screen is not read here (no `code/` in a cloud copy): Unverified | names follow #5276 |

## 3. Business rules
* **BR-1** Firms never see a draft; the page labels a draft "Draft, not sent to anyone" (SA-5-21, SA-5-4).
* **BR-2** Publish needs a change note and the draft the publisher read; the server's refusals show on their field in its own words (SA-5-25, #5276 `refusals`). Codes: UNKNOWN_FIELD, FIELD_NOT_IN_CHANNEL, NO_ENGLISH_BODY, MUST_KEEP_MISSING, INVALID → on the field; NO_DRAFT, DRAFT_CHANGED, out-of-date draft, STALE → a conflict notice with "Read it again" (keeps the typed text visible until re-read).
* **BR-3** An ExpatReady-owned email is published and rolled back only by a Platform Owner (SA-5-24, SA-5-25): for anyone else the page shows Publish and Roll back disabled with "Only a Platform Owner publishes an ExpatReady email." (saving a draft stays allowed); the server's 403 is still handled in words.
* **BR-4** Versions show state (Published, Superseded), author, publisher, time, change note, and "Rollback of version N" where set (SA-5-22, SA-5-24). Roll back is offered on Superseded versions only (the server refuses SAME_VERSION); it needs a written reason; VERSION_NOT_VALID and VERSION_NOT_FOUND show the server's words.
* **BR-5** An ExpatReady email's new version applies to every send at once (SA-5-61): the Publish confirmation says "Every email sent from now uses this version." For Automatic and Library templates it says "Firms that use this template get the new version." (the 7-day notice is part 2, later: P-916; no notice wording is promised).
* **BR-6** "Send me a test" sends the chosen channel and language's draft (or, with no draft, the published version) filled with Sample values, to the signed-in person's own email only; the body takes no address; the subject starts "[Test]"; one audit line; no firm's data, no message record for a firm, never a real send (SA-5-78).

## 4. Layout (EXPERIENCE §3: Library list → Workspace)
* `/system/templates`: Library list. Search by name; filter chips Kind (Automatic, Library, ExpatReady email), Module, Channel (Email, WhatsApp). Table: name, kind, module, channels, published versions ("Email en v3 · fr v1"), "Draft" badge. Row opens the template.
* `/system/templates/:key`: Workspace. Header: name, kind, "Back to templates". Channel and language picker (only the entry's channels; en, fr). Left: subject (email only), body, field list (each allowed field of this channel as a button inserting `{{ field }}` at the caret), Save draft, change note, Publish, Send me a test. Right: Versions (newest first) with Roll back; catalogue facts in a "Details" disclosure (recipient, priority, release, purpose, firing class, must-keep fields).
* States: empty catalogue ("No ExpatReady templates yet. They are added through the catalogue API." — creating entries is not on this page, §6b); loading skeleton; no version yet ("Not published yet"); draft present; refused (field errors); conflict; read-only (no `:edit` key: fields read-only, no buttons); error with Retry; long names wrap. Team tokens from `frame.tsx`; same components as `banner-page.tsx`.

## 4b. Best in class
Postmark and Customer.io template editors: insert fields from a list (no typing of field keys), "send test to me" next to Publish, a version list with restore. We copy all three; we beat them by refusing an unknown field at publish with the field's name (they render it blank) and by naming the only recipient before the click.

## 4c. Scorecard
BIC-01–BIC-20 are for case screens (§6 scope): N/A, a console page.

## 5. Copy
Publish refused title: "Not published: fix the marked fields." · Test button tooltip: "Sends this wording, filled with Sample details, only to you (your-email)." · Test done: "Sent to you at {email}. Open the demo inbox to read it." · Rollback dialog: "Roll back to version N" / "Why? (kept with the version)" · Owner-only line as BR-3 · Conflict: "{name} changed this draft after you read it. Read it again." (server words).

## 6. Contract and tests
New route: `POST /api/system/templates/:key/test-send` `{ channel, language }` (strict; no `to`), keys `system/template:read` + `:test-send`, `@SystemChange` (its one line, action `platform.template.test_sent`, target key/channel/language/source draft|version N). Answer `{ sentTo, subject, source }`. Mail: `platformAccount: true`, to the caller's `plat_system_staff.email`, `templateKey: "platform.template.test"`, through `sendIn` in the change's transaction. 409 NOTHING_TO_SEND (no draft, no version); 422 for a WhatsApp-only entry per Question 1.
Tests, `tests/check_pf120_templates_browser.ts` (pass + fail each): BR-1 a draft saved on the page is absent from the firm's `GET /api/platform/global-templates/:key`; BR-2 unknown field → refusal shown on Body in the server's words, fix → published v+1; missing note → refused on the note; BR-3 a Content publisher on an ExpatReady email sees Publish disabled with the line, a Platform Owner publishes; BR-4 Roll back on a superseded version writes a new version showing "Rollback of version N"; no reason → refused; the Published row has no Roll back; BR-6 test reaches only the caller's demo inbox (another staff address's inbox stays empty), subject "[Test]", exactly one new audit line; a body with `to` → 422. Keyboard only through the whole journey (Tab, Enter, Esc closes dialogs, focus returns); axe-core clean at 1024 and 1440.

## 6b. Capability or scaffolding
Capability, Needed for the proof: list + filters, editor, field insert, Publish with refusals, versions + Roll back, Send me a test, the test-send route. Not built: creating a catalogue entry on screen (API exists), retiring a template, French-first editing helpers, the notice (part 2), side-by-side compare. Demo: a Sample seed of three entries (one per kind) with one published version each, labelled Sample.

## 7. Questions (for the tech lead)
1. **WhatsApp "Send me a test".** No staff phone exists. Recommend: the test of a WhatsApp version is an email to the caller marked "WhatsApp preview" with the plain text; alternative: email channel only.
2. **`frame.tsx`** is in the row's touch list "after PF-117 part 3" (#5281), but the menu entry already exists (`placeholders/sections.tsx`) and #5281 does not touch `frame.tsx`. Recommend: drop `frame.tsx` from the build; touch `routes.tsx` only (after #5281, which changes it).
3. **Demo seed.** Recommend the three Sample entries above in the demo seed; without them the walk starts empty.

## Definition of ready
Acceptance test: `tests/check_pf120_templates_browser.ts` (§6). Row text: BACKLOG PF-120 part 3 as narrowed by P-916. Waits on: #5276 merged; #5281 merged (routes.tsx). Decisions answered: the three questions above, the challenge's points (`challenge.md`), the tech lead's go.
