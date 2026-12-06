# PF-120 part 3 — our console's Templates page: concept (draft for the Lead's approval)

Row PF-120 part 3 (BACKLOG), item R1.120 (our global templates and system emails). Scope as P-916 narrowed it: "staff draft and publish a template with refusals and versions, 'Send me a test' to the sender only (clause 2, the 7-day notice, to later)". Track T (P-931): design only; no app code until #5379 (PF-117 part 3, the re-cut of #5281) merges. Start brief: `design/ready-ahead-briefs-2026-12-06.md` brief (c). No separate "PF-120 concept lane" file was found on GitHub (branches, PRs, commits searched 6 Dec 16:0x IST); this file is that concept. No board (P-223 (4)): layout in `design/layout.html`. Challenge: `challenge.md` (Build after these changes: 0 Blockers, 3 Majors, 10 Minors; all applied here, see §8).

## 1. Job and journey
* **Job:** ExpatReady's Content publisher or Platform Owner finds one of our templates, changes its wording as a draft, publishes it with a change note (or reads why it is refused), checks it in their own inbox, and rolls back when a version was wrong.
* **Personas (P-896 (4), SA-07 v2.17 Appendix A):** Platform Owner (every key; the only one who publishes or rolls back an ExpatReady email); Content publisher (`system/template:list|read|create|edit|publish|test-send`; ExpatReady emails read-only with the reason). Other console roles: no `list` key, so the nav entry is hidden (frame.tsx already gates it) and the route shows the console's "Not available" notice with the API's 403 words (as `firms-page.tsx`, `integrations-page.tsx`).
* **Journey (the proof):** Templates → filter Kind = Automatic message → open a template → Email · English → edit the body → Save draft → Publish → the refusal in words on the field ("{{ case_ref }} is not a field of this template.") → fix → Save draft → Publish with a change note → Version 3 Published, 2 Superseded → Send me a test → "Test on its way to {own address}" → it shows in the demo inbox → Roll back to version 2 with a reason → Version 4 Published (rollback of 2).
* SA ids: SA-5-48, -21, -22, -24, -25, -50, -61, -78. Activity ids: not known.

## 2. Ten layers
| Layer | On main (9d2600a28 and later) | New here |
|---|---|---|
| Records | `plat_template_catalogue`, `plat_template_draft`, `plat_template_version_note`, platform `msg_template(_version)` | none |
| Rules | `catalogue.ts` refusals (SA-5-25), `service.ts` owner-only, stale / draft-changed / outdated 409s, locks | none |
| Contract | `GET /api/system/templates`, `GET …/:key`, `PUT …/:key/draft`, `POST …/:key/publish`, `…/rollback`; `GET /api/system/me` (roles, keys) | **3a:** `POST …/:key/test-send` (§6) |
| Screen | `/system/templates` ComingSoon placeholder; nav entry under `system/template:list` | list page, `/system/templates/:key` workspace, three dialogs |
| Team's code | `code/` is not in the cloud copy: **Unverified**; the CAPABILITIES row says "preview and role switch mock: lift candidate" | none copied |

## 3. Business rules (the screen shows them; the server decides)
* BR-1 Who sees: `list` key → page; `read` → workspace; `edit` → editor; `edit`+`publish` → Publish; `publish` → Roll back; `test-send` → Send me a test (keys from `/api/system/me`; source: routes.ts keys).
* BR-2 ExpatReady email (kind EXPATREADY_EMAIL): Publish and Roll back shown only to a Platform Owner; others see the read-only line with the reason (SA-5-24, -25; service `ownerOnly`). Editing a draft stays open to `edit` (the service allows it; the Owner publishes).
* BR-3 Drafts are never sent (SA-5-21): the workspace says which wording firms get now ("Firms get version 3") apart from the draft.
* BR-4a Publish publishes the **saved** draft (service reads `plat_template_draft`, never the request): with unsaved changes the Publish dialog's button reads "Save and publish" and saves first (PUT draft, then POST publish with the new token); a save that fails stops before publish.
* BR-4 Publish needs a change note, 1–500 characters with a letter or digit (`PublishBody`), plus the version and draft token the person saw; 409 STALE_VERSION / DRAFT_CHANGED / DRAFT_OUTDATED shown in the service's words with one action. Load the latest re-reads the template. DRAFT_OUTDATED never moves a draft silently: "Compare and move" shows the published version N's wording beside the draft (a rollback since the draft was written is named: "Version N is a rollback of M"); only after that view does "Move my draft onto version N" re-save it. NO_DRAFT, VERSION_NOT_FOUND and SAME_VERSION each have words (§5).
* BR-5 Refusals (SA-5-25): a 422 `fields` map on subject and body, shown on each field and in a summary; the draft stays as typed. Codes UNKNOWN_FIELD, FIELD_NOT_IN_CHANNEL, NO_ENGLISH_BODY, MUST_KEEP_MISSING, INVALID; 403 PLATFORM_OWNER_ONLY.
* BR-6 Versions are read-only; states Published (newest) / Superseded / Draft, never stored (SA-5-22). Roll back to N (N ≠ published) needs a reason (SA-5-24); 409 VERSION_NOT_VALID in words.
* BR-7 Fields: the insert list shows only fields allowed in the open channel (`fields[f]` includes channel); must-keep fields carry a lock mark (ExpatReady email only).
* BR-8 Send me a test (SA-5-78): to the signed-in person's own address only, never one typed; Sample values and the real layout; "[Test]" in the subject; one audit line; never a firm's outbox send. Sends the saved draft if there is one, else the published version; unsaved changes → "Save the draft first". Every test uses ExpatReady's own layout (the platform-account send has no firm brand; a firm layout would need a firm's outbox), said in the dialog. A draft that Publish would refuse is refused for a test too, with the same words (one rule). Send is disabled while a request is in flight; each click carries its own key.
* BR-9 Channels and languages: only the template's channels; English first, French accepted as a draft (`LANGUAGES`); French publish without an English published body is refused (NO_ENGLISH_BODY).

## 4. Layout (`design/layout.html`)
* **List — Library list pattern** (EXPERIENCE §3): title "Templates", subtitle; search (name or key); facet chips Kind (Automatic message · Library starter · ExpatReady email), Module (from the catalogue's `owningModule` values), Channel (Email · WhatsApp); filters in the URL. Table: Name (link) + key in muted mono · Kind · Module · Channels · Published (English per channel: "Email v3 · WhatsApp v1", "+ French v1" when one exists; "Not published" in orange) · Draft (a "Draft" tag where one exists). Counted and filtered in the browser from the one `GET` (no paging on the API; the catalogue is about 100 entries: Sample estimate, SA-05 Appendices A and B).
* **Workspace** `/system/templates/:key` (Workspace pattern): where-line Templates › {name}; header: name, kind tag, "Firms get version N" (or "Not published yet"), and the one filled button by state (draft saved → Publish; no draft → Edit wording). Facts strip (collapsed by default): recipient, module, priority, release, purpose, firing class, feature-only. Channel tabs (Email · WhatsApp, only the template's); the language is a two-option switch (English · French) inside the tab panel, not a second tab row.
  Left: the editor (subject for email; body; Save draft; "Insert a field" list with must-keep locks). Right: Preview with fields shown as chips (no fake values: the real layout is what the test shows), then **Versions** for this channel and language, newest first: number, state, publisher, time, change note, "rollback of N"; Roll back on each Superseded row.
* **Dialogs** (Dialog pattern, one step each): Publish (the change note; "Firms get this wording from now on"; for an ExpatReady email "applies to every send at once, with no notice"); Roll back (the version's wording read-only + required reason); Send me a test (own address read-only, which version is sent, "in ExpatReady's layout with Sample details", Send); Compare and move (published wording beside the draft).
* States drawn: list empty (no catalogue entries yet), loading, filter with no match, not found key, Not allowed, read-only ExpatReady email, refusal on field, three 409s, test sent, test refused, long body (10,000 characters) and long name, 375 px (table scrolls in its box; editor above preview).

## 4b. Best in class (product knowledge, not re-read today: **Unverified**)
Postmark templates, Customer.io, Mailchimp transactional: a field list beside the editor, a "send test" to yourself, a version list with restore. Copied: insert list, test to self, restore. Beaten: refusals in words on the field before anything reaches a firm, the wording firms get now always named apart from the draft, no test to a typed address (cannot leak), rollback is a new version with a reason, never an overwrite.

## 4c. Scorecard
N/A as a whole: our console, not a case-side screen (§6 scope). Met in spirit: BIC-11 (one filled next step), BIC-13 (errors on the field + summary), BIC-18 (states), BIC-19 (orange only for "Not published"), BIC-20 (keyboard, 4.5:1, 375/1024/1440).

## 5. Copy
* Subtitle: "ExpatReady's own messages: automatic messages, library starters and ExpatReady emails. Firms only ever get the published version."
* Empty: "No templates in the catalogue yet." (No requirement ids in the screen's own words; where the server's `detail` carries one, the screen shows its own words for that `code`.)
* Read-only ExpatReady email: "Only a Platform Owner publishes or rolls back an ExpatReady email. You can edit the draft; a Platform Owner publishes it."
* Draft line: "Draft saved {time} by {name}, on version {n}. Firms still get version {n}."
* Test queued: "Test on its way to {address}. It is marked [Test], uses ExpatReady's layout with Sample details, and goes to nobody else." Unsaved: "Save the draft first: the test sends what is saved."
* Rollback reason hint: "Say why, for example 'Version 3 named the wrong deadline'."
* NO_DRAFT: "There is no saved draft to publish. Edit the wording and save it first." VERSION_NOT_FOUND: "That version no longer exists here. Load the latest." SAME_VERSION: "That version is already the one firms get."
* Labels: Automatic message · Library starter · ExpatReady email; Transactional · Service · Marketing; Must · Good to have.

## 6. Contract and tests
* **3a (runtime, before the screen; question 1):** `POST /api/system/templates/:key/test-send {channel, language}` → 200 `{sentTo, version|"draft", subject}`; `@SystemKeys(system/template:test-send)`, `@SystemChange`; address from the signed-in staff record only (a body `to` is refused 422 by `strictObject`); Sample values "Sample client_name" (the field key; the catalogue has no labels); the draft passes `refusals()` first, else the publish's 422 `fields` map; subject `[Test] ` + subject cut to 200; ExpatReady's layout for every test (PF-19p's platform-account send: email, transactional); its own bypass use (`platform.console.templates.test`), the outbox row (PLATFORM_ACCOUNT, no firm) and the ALLOWED line in one transaction, dispatched after commit (PF-117's invite pattern, `system-identity/staff.ts`); answer carries `state: "QUEUED"`; idempotency key per request; WhatsApp → an email carrying the WhatsApp text, labelled (question 2). Tests in `tests/check_pf120_templates.ts`: own inbox only + one line; a typed address refused; no key 403; no firm outbox row; no draft and nothing published → 409 NOTHING_TO_SEND.
* **3b (screens):** `tests/check_pf120_templates_browser.ts`: B1 publisher drafts → refusal on field → fixes → publishes (pass) / note empty refused (fail); B2 test reaches only own demo inbox (waits for the SENT row) + one audit line / unsaved change asks to save; B1b Publish with unsaved changes saves then publishes the text on screen; B6b an out-of-date draft shows the published wording before it moves; B3 filters kind, module, channel (pass/no match); B4 Roll back asks a reason, new version (pass) / empty reason refused; B5 ExpatReady email: Content publisher sees no Publish/Roll back and a forced POST is 403; Owner publishes; B6 STALE_VERSION from a second tab shows the words and Load the latest; keyboard only; axe-core clean at 1024 and 1440. `check_console_routes_browser.ts` counts Templates as built.
* Proof data: the browser test seeds catalogue entries through `POST /api/system/templates` (PF-120-f2's seed comes after part 3; question 3).

## 6b. Capability or scaffolding
Capability: list, workspace, draft, publish, refusals, versions, rollback, test send (all *Needed for the proof*). *Not built*: creating catalogue entries on screen (not in the row's part 3 text), the 7-day notice and its column (R1.120-later), firm side (part 4), AI edit and urgent correction (SA-5-75, -94), Retire (SA-5-95).

## 7. Questions for the tech lead (recommendation first)
1. Test-send route: a small runtime PR 3a first (above), then the screens PR 3b. Recommend yes: keeps the screens lane out of api/. 3a also waits for #5419 (open; it changes `platform-templates/service.ts`).
2. "Real layout" and WhatsApp: recommend every test uses ExpatReady's own email layout (the challenge's M1: a firm-branded test needs a firm's outbox, which SA-5-78's "never a real send" rules out), said in the dialog; a WhatsApp template's test goes by email with its text labelled. A firm-branded preview becomes a follow-up row only if the team asks.
3. Demo data: the demo has no catalogue entries until PF-120-f2. Recommend the tests seed through the API, and f2 is moved to straight after 3b so the demo walk shows real entries.

## 8. Changes after the challenge (drafter, 6 Dec)
M1 every test in ExpatReady's layout (BR-8, §6, Q2) · M2 "Save and publish" (BR-4a, B1b) · M3 "Compare and move" before a draft moves (BR-4, B6b) · m1 queued words + B2 waits · m2 bypass use + dispatch after commit · m3 field keys as Sample values · m4 refusals before a test · m5 per-click key, Send disabled in flight · m6 language in Published · m7 one tab row · m8 no requirement ids on screen · m9 "Not available" · m10 words for NO_DRAFT, VERSION_NOT_FOUND, SAME_VERSION. Lead response in `challenge.md` is the Lead's.

## Definition of ready
Acceptance test named (`tests/check_pf120_templates_browser.ts` B1–B6, 3a cases); row text quoted (BACKLOG PF-120 part 3); decisions P-916, P-896 (4), P-842, P-931; open: questions 1–3 (the Lead's); starts after #5379 merges.
