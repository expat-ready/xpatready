# PF-120 part 3 — Templates page: fresh challenge (stage B)

Challenger: a fresh agent that did not draft the concept, 6 Dec. Read: `concept.md`, `design/layout.html`, task-spec PF-120, EXPERIENCE §2–§4 and §7, STANDARDS §2–§6 (skim), QUALITY D1–D20 (skim), P-916, P-896, P-931, and the app code on this branch (paths below, all under `prototype/studio/`). `ai-workers/tools/freshness.sh` stops with an error: `code/README-copies.md` is missing, because `code/` (the team's code) is not in this cloud copy. Every point about the team's code is **Unverified**. The open PRs #5379 and #5419 were not checked (**Unverified**).

## Verdict
**Build after these changes.** The part 1 API on main already supports the screen. The list and workspace map to real fields. Two parts of the test-send contract (3a) contradict the send code. Two parts of the publish flow would publish wording the person did not see. All four can be fixed inside the concept.

## Objections
**Blocker:** none.

**M1 — The "Sample-firm layout" for a test cannot go through the platform-account send** (*Needed for the proof*; fact, high confidence). Concept §6 3a and question 2 say a firm-facing template's test uses the Sample-firm brand layout and is sent through the platform-account send (no firm). The code does not allow both:
- `sendPlatform` always wraps the message in the neutral ExpatReady layout (`api/src/platform/messages/send/messages.ts:172`, brand `PLATFORM_ACCOUNT_NAME` with no colour, footer or logo).
- `PlatformAccountSend` accepts only `EMAIL` and `TRANSACTIONAL` (`ports/messages.ts:50-58`).
- A firm-branded send needs a `firmId` (`ports/messages.ts:32-34`), which writes a firm outbox row. That breaks BR-8 and the 3a test "no firm outbox row".

Example: an automatic message's test arrives framed as "ExpatReady", while the dialog promised "the real layout".

Fix: 3a sends every test through the platform-account send and its ExpatReady frame, and the dialog says so: "Sent in ExpatReady's layout; firms send it in their own brand". Alternatively, pass a Sample-brand `emailLayout(...)` html. That changes PF-19p's send path, which needs the reviewer and the breaker, so it should not be part of 3a. Recommend the first option. Change question 2 to match.

**M2 — Publish sends the saved draft, not the text on screen** (*Needed for the proof*; fact plus judgment). `publish` reads the stored draft only (`service.ts:150-159`). The concept says "unsaved → Save the draft first" for the test (BR-8) but says nothing for Publish. The header shows Publish whenever a draft is saved (§4).

Example, from the concept's own journey (B1): the person sees the refusal, fixes `{{ case_ref }}` in the editor, and presses Publish. The old saved draft is checked again, and the same refusal comes back. If the old draft had been clean, its wording would go to every firm, at once for an ExpatReady email (SA-5-61).

Fix: with unsaved changes, Publish first saves the draft and then publishes with the new draft token from the save's answer (`service.ts:139`). Or Publish is disabled with "Save the draft first". Add a B1 fail case for this.

**M3 — "Save on version N" re-bases an outdated draft in one click, unseen** (*Needed for the proof*; judgment, medium-high confidence). `saveDraft` stamps `baseVersion` with the currently published version and keeps the typed body (`service.ts:136-138`). A rollback never touches a pending draft (`service.ts:167-186`), so a draft saved before a rollback becomes DRAFT_OUTDATED.

Example: a draft is written on version 2. Then version 3 (a rollback) is published. The one-click "Save on version 3" (layout Board 4), followed by Publish, quietly undoes version 3's wording. The token rule was added so that nothing is "never published unseen" (`service.ts:43-45`, reviewer I1 and breaker M1). This button gets around it.

Fix: DRAFT_OUTDATED shows the published version's wording beside the draft. The action becomes "Keep my draft on version 3", or "Discard draft" (saving the published text), before anything is saved. Copy: "Your draft will replace version 3's wording when published."

**Minor**
- m1 (*Needed for the proof*) — The 200 answer only means the message is queued. Platform sends are QUEUED and dispatched by a job after commit (`messages.ts:174-176`, `dispatch(null, …)`). The demo inbox lists only SENT and DELIVERED rows (`demo-inbox.ts:32`). Copy: "Test on its way to {address}". The answer should carry `state`, and B2 should wait for the row.
- m2 (*Needed for the proof*) — 3a has no bypass use and no step that runs after commit. `PLATFORM_TEMPLATES` covers only list, create, open, draft, publish and rollback (`platform-templates.bypass.ts:8`). Nesting `platform.account.mail` is refused (`firm-scope.ts:292-295`). `change()` has no `after` step (`service.ts:210-228`). Fix: follow PF-117's pattern (`system-identity/staff.ts:72-89`): its own bypass use, the outbox row and the ALLOWED line in one transaction, then dispatch after commit.
- m3 (*Needed for the proof*) — "Sample {field label}" has no labels to use. The catalogue's `fields` maps a field key to its channels only (`catalogue.ts:36`). Use "Sample client_name", or keep a local label map marked Sample.
- m4 (*Needed for the proof*) — 3a does not say what happens when the draft would be refused, for example an unknown field: sent with a raw `{{ x }}`, or refused? Recommend refusing with the publish's own 422 `fields` map (`refusals`, `catalogue.ts:59`), so there is one rule. Also cut `[Test] ` plus the subject to 200 characters (`ports/messages.ts:29`).
- m5 (*Needed for the proof*) — A double click on Send. The idempotency key (`ports/messages.ts:57`) must be per click, for example the request id. A fixed key answers `repeated: true` and sends nothing new. Platform sends have no daily cap (`messages.ts:12`). Recommend disabling Send while a request is in flight.
- m6 (*Needed for the proof*) — The list's "Published" column ("Email v3 · WhatsApp v1") drops the language. The list returns one entry per channel and language (`service.ts:83`), so a French version 1 and an English version 3 collide. Show English and add "+ French v1" when it exists.
- m7 (*Needed for the proof*) — Channel tabs plus a language tab row make two rows of tabs (EXPERIENCE §2.2 [M]). Make the language a two-option switch or select inside the tab panel.
- m8 (*Needed for the proof*) — Requirement ids appear on the main path: "(SA-05 Appendix A and B)", "(SA-5-61)", "(SA-5-24)" in the copy and layout (EXPERIENCE §5 [M], D10). Remove them from the screen's own words. The server's words include them too (`service.ts:235`, `:171`); show the code's mapped words, not `detail`, where they carry an id.
- m9 — The console has no "Not allowed" words. Existing pages show a "Not available" notice with the API's 403 words (`web/src/modules/system/firms-page.tsx:45`, `integrations-page.tsx:87`). Use that pattern.
- m10 — The 409 list leaves out NO_DRAFT (`service.ts:151`), VERSION_NOT_FOUND (404) and SAME_VERSION (`:180-181`). Give each one line of words.

## What is sound
- Every list and workspace element is on main. The list has kind, `owningModule`, channels, published per channel and language, and drafts (`service.ts:73-86`), which is enough for the three facets and the Draft tag.
- The workspace data is on main too. `open` gives every version newest first with state, subject, body, publisher, note and `rollbackOf`, plus each draft's `draft` token, `baseVersion`, author and `updatedAt` (`service.ts:90-104`). That covers the versions table, the draft line, "Firms get version N", the rollback dialog's wording, and `expectedVersion` (0 when nothing is published, `service.ts:36`).
- The key gating in BR-1 matches the routes. Publish needs edit and publish, rollback needs publish only (`routes.ts:33-37`).
- The ExpatReady-email owner rule is held on the server (`service.ts:148,175`) and by a database trigger (migration `20261205213010_shared__pf120_templates`, lines 157-174). The screen reads the `platform-owner` role code from `/api/system/me` (`system-identity/service.ts:149-150`).
- The Content publisher's role code is `platform-content-publisher`, with list, read, create, edit, publish and test-send (migration line 221). This matches P-896 (4).
- 3a's own-address rule works. `SystemStaffContext.email` exists (`system-identity/keys.ts:67`). A strict body refuses `to`. FO-5p's `sendTest` is a sound precedent (`front-office/retainers/preview/service.ts:137-158`).
- Scope matches P-916: there is no notice and no on-screen catalogue creation. Splitting 3a from 3b keeps the screens lane out of `api/` (P-931). The states and 375 px are covered.

## Back-end plan (element → record → API → rule → test)
- List and facets → `plat_template_catalogue`, `msg_template_version`, `plat_template_draft` → `GET /api/system/templates` (on main) → list key → B3.
- Workspace, versions and draft line → the same records plus `plat_template_version_note` → `GET …/:key` (on main) → read key; states computed → B1, B4.
- Save draft → `plat_template_draft` → `PUT …/:key/draft` (on main) → edit key; returns a token and `baseVersion` → B1, plus m2's unsaved case.
- Publish → `msg_template_version` plus a note → `POST …/:key/publish` with `{channel, language, note, expectedVersion, draft}` (on main) → SA-5-25 refusals, the owner rule, three 409s → B1, B5, B6, plus the M2 and M3 cases.
- Roll back → a new version plus a note with `rollbackOf` → `POST …/:key/rollback` with `{…, version, expectedVersion, reason}` (on main) → owner rule, VERSION_NOT_VALID and the others → B4, B5.
- Send me a test → `msg_outbox` (PLATFORM_ACCOUNT, no firm) plus a `plat_system_audit` line (no wording, no address) → **new** `POST …/:key/test-send {channel, language}` (3a) → the test-send key, the address from `plat_system_staff`, the draft or else the published version, the refusals as in m4, its own bypass use and dispatch after commit (m2) → 3a cases plus B2.

## Questions for the founder
None. The concept's three questions are the Lead's. Question 2 should be answered in line with M1.

## Lead response
—

## Agreement
—

## Build discoveries
* 3b (builder, 7 Dec): the list's Kind, Module and Channel facets are drop-down lists (the Staff page's pattern), each Kind option with its count, rather than chip rows: same filters, kept in the address, fewer controls at 375 px. Concept §4 named chips.
* 3b: Save draft (`PUT …/draft`) re-bases a draft on the current version without a check, so an out-of-date draft offers no Save draft and no Publish on screen, only Compare and move (BR-4: never moved without the comparison). The API itself still re-bases silently on a direct PUT: a runtime follow-up only if the Lead wants the server to refuse it.
* 3b: the workspace's crumb reads "A template" (the frame's crumbs are set before the template is read), as the Privacy pages do.
