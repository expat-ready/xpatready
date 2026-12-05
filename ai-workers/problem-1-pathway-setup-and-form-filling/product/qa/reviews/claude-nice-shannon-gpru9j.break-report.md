# Break report: PF-120 part 1 (R1.120, ExpatReady's own message templates): runtime only

Commit `361fac6efdd4a3b9b8275d029157ee7c9ed141f9`, branch `claude/nice-shannon-gpru9j`. This is an API and database item with no screen, so the screen checks (keyboard, 1024 px, 200 % zoom, reload or back partway through an action) do not apply.
How I tested: I copied the setup from `tests/check_pf120_templates.ts` into a scratch script, outside the repository, and ran it against its own scratch databases on 127.0.0.1:54329. It used local sign-in for the Platform Owner, the Content publisher, Support and two firms. I changed no repository files. The repository's suite passes on this commit (25 passed, 0 failed).

Verdict: **Block**. One Blocker, one Major, six Minor.

## Findings

**B1 (Blocker): a Content publisher can rewrite a platform email that already exists outside the catalogue, such as the PF-21c security-incident notice. Its must-keep fields are dropped and no Platform Owner is involved.**
Reproduce, signed in as the Content publisher:
1. `POST /api/system/templates` with `{key:"platform.security_incident_notice", kind:"LIBRARY", channels:["EMAIL"], fields:{firm_name:["EMAIL"]}, …}` returns 201.
2. `PUT …/platform.security_incident_notice/draft` with `{channel:"EMAIL", language:"en", subject:"All fine", body:"Nothing happened to {{ firm_name }}. Ignore earlier notices."}` returns 200. The draft's `baseVersion` is 1, the seeded version.
3. `POST …/publish` with `{…, note:"n", expectedVersion:1}` returns 200 and writes version 2. The new version's `must_keep` is empty, where the seeded version 1 had `firm_name, discovered_on, description, data_categories, containment, breach_ref`.
4. PF-21c's breach send (`register/breaches/service.ts:258`, newest platform version by key) now uses version 2. Every firm reads it through `GET /api/platform/global-templates/platform.security_incident_notice`.

Expected: the console refuses to catalogue a key that already has platform wording it did not create, or treats that wording as an ExpatReady-owned email (Platform Owner only, must-keep kept). That is SA-5-25 and SA-5-50 in substance.
Actual: `service.ts:105` checks only `plat_template_catalogue` for a taken key. `writeVersion` (`service.ts:185-191`) appends to any existing platform `msg_template` of that key. The kind, and so the Platform Owner check, comes from whatever the creator types (`service.ts:136`), and the catalogue is write-once, so the wrong kind is permanent.

**M1 (Major): nothing checks the draft's own version, so the wording published is not the wording the publisher saw. This gets around "only a Platform Owner publishes an ExpatReady email".**
Reproduce:
1. The Platform Owner saves a draft of the ExpatReady email `platform.brk.notice` ("Reviewed wording {{ sign_in_link }}").
2. The Owner opens `GET …/platform.brk.notice` and sees that draft.
3. The Content publisher sends `PUT …/draft` with "Pay the fee now at http://evil.example {{ sign_in_link }}". This is allowed because the publisher holds `system/template:edit`.
4. The Owner sends `POST …/publish` with `{expectedVersion:0, note:"approved"}` and gets 200, version 1.

The live wording firms read and sends use is now the Content publisher's text, with the Owner recorded as publisher.
A related case: a draft based on version 2, published after someone rolled back to version 1 (now version 3), passes with `expectedVersion:3`. It silently undoes the rollback, although the draft's `baseVersion` is 2.
Expected: the publish names the draft it approves (for example its `updatedAt`, or a draft version), or is refused when the draft or its `baseVersion` changed. That is STANDARDS optimistic concurrency.
Actual: `saveDraft` upserts without any check (`service.ts:119-129`). `publish` reads whatever draft exists and only compares the published version (`service.ts:138-141`). `baseVersion` is stored but never read.

**m1 (Minor): concurrent creates of the same key can answer 500.**
Six simultaneous `POST /api/system/templates` with the same body answered 201, 500, then 409 ×4. One row was written and six audit lines.
Expected: 201 once and 409 `KEY_TAKEN` for the others.
Cause: a check then an insert with no lock (`service.ts:105-109`). The primary-key error (P2002) is not mapped to 409.

**m2 (Minor): `mustKeep:["constructor"]` gives a 500 instead of a 422.**
Reproduce: `POST` an EXPATREADY_EMAIL with `fields:{}` and `mustKeep:["constructor"]`. The answer is 500, and the audit line is REFUSED with code ERROR.
Cause: in `catalogue.ts:38`, `e.fields[f]?.includes(c)` on `"constructor"` resolves to `Object.prototype.constructor`, so the call throws a TypeError.
Related: `fields:{"__proto__":["EMAIL"]}` is accepted with 201 and silently dropped (stored as `{}`) instead of being named in a 422 (`catalogue.ts:30`).

**m3 (Minor): a NUL character gives a 500 instead of a 422.**
- Catalogue `name:"a\u0000b"`: 500.
- Draft `body:"a\u0000b"`: 500.
- Publish `note:"x\u0000y"`: 500.

Each writes a REFUSED/ERROR audit line. The zod schemas at `catalogue.ts:16` and `service.ts:37-38` accept U+0000, which PostgreSQL text rejects.

**m4 (Minor): the change note can be invisible.**
Publish with `note:"​"` returns 200, and the stored note is the single character U+200B.
`PublishBody.note` (`service.ts:38`) does not apply the guard's `reasonOf` and `lineText` cleaning that a rollback reason gets, so SA-5-24's change note can be blank in practice.

**m5 (Minor): an "ExpatReady-owned email" can be sent only by WhatsApp.**
`POST` with `kind:"EXPATREADY_EMAIL"`, `channels:["WHATSAPP"]` and `fields:{sign_in_link:["WHATSAPP"]}` returns 201.
`EntryBody` (`catalogue.ts:21-39`) does not require EMAIL for this kind.

**m6 (Minor): a race in the SA-5-50 trigger lets a firm own a copy of an ExpatReady email.**
Reproduce:
1. Session 1 (a firm's write, still open) inserts a `msg_template` and `msg_template_version` for the firm under key `sales.lead.follow_up` (a PF-19c key), then sleeps 2 s.
2. During that sleep the Owner sends `POST /api/system/templates` with that key as EXPATREADY_EMAIL and gets 201.
3. Both commit. The firm now has its own copy, and PF-19b's send uses the firm's wording ("FIRM WORDING", version 1) for the ExpatReady email.

Cause: in `migration.sql:122-138` each trigger checks the other table, but neither takes a lock, so neither sees the other's uncommitted row. A shared advisory lock on the key, or `LOCK … SHARE ROW EXCLUSIVE`, would close it. I rate it Minor because the window is narrow and only PF-19c's three keys are open to it.

## What held

- **SA-5-4 and SA-5-21 (a firm never sees a draft; no send uses one).**
  - A firm's read shows only published wording.
  - A firm's session (`app.firm_id` set, as xr_app) reads 0 draft rows and 0 note rows.
  - A firm's session cannot insert or update a draft, and cannot insert a platform `msg_template_version` (RLS).
  - The send path reads only published versions.
- **Newest published version.** The firm view and the sends take the newest version per channel and language, including after a rollback.
- **SA-5-25 refusals:**
  - unknown field, field not allowed in the channel, no English body, French with no English, must-keep missing;
  - a Content publisher publishing an ExpatReady email (403), and the note trigger refuses it in SQL as well;
  - a subject on WhatsApp (422 at publish);
  - fields are read consistently with `fillFields`: a non-breaking space inside `{{ }}` matches the same field, and zero-width, empty, `constructor` and `toString` fields are refused as unknown.
- **Rollback (SA-5-24):**
  - The reason is required. A blank or invisible reason gives 422 `REASON_REQUIRED`, over 500 characters gives `REASON_TOO_LONG`, and a number is refused.
  - A Content publisher cannot roll back an ExpatReady email.
  - A version from another channel or language gives 404, `SAME_VERSION` gives 409, and a version 1.5 or a stale `expectedVersion` is refused.
- **Concurrency of publish.** Five simultaneous publishes of one draft gave one 200 and four 409 `NO_DRAFT`, with no duplicate version.
- **SA-5-50 for firms.** A firm's PUT, reset and switch-off of an ExpatReady email return 403. A firm renaming its own `msg_template` to an ExpatReady key is refused by the UPDATE trigger. A key with an existing firm copy cannot become an ExpatReady email (409).
- **Who may.**
  - A firm token gets 403 on every console route, and a staff token gets 403 on the firm routes.
  - Support (no template key) gets 403.
  - A staff member whose role ended gets 403 on reads and changes at once.
  - A deactivated staff member gets 401 `STAFF_NOT_ACTIVE`.
- **Audit (plat_system_audit).** Every change call I made, refused or allowed (including the 500s and the concurrent ones), wrote exactly one line.
- **Write-once.** The catalogue and the version notes are write-once, as the suite also shows.
- **Odd input.** Wrong types, lower-case channels, `EN`, an array body, unknown properties, a 5,000-character key and a Unicode key each give a clean 422 or 404.
- **Budget.** With 400 catalogue entries × 10 versions, the console list answered in 73 ms (151 kB) and the firm list in 57 ms (80 kB).
- **Session with no firm.** An xr_app session with no firm set can write a draft. This matches the established `platform_session_firm() IS NULL` pattern of the `plat_system_*` tables, so it is not a finding.

Breaker: Block 361fac6efdd4a3b9b8275d029157ee7c9ed141f9
