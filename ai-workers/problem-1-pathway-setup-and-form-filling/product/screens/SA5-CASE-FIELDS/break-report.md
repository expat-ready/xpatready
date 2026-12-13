# SA5-CASE-FIELDS: break report

Breaker, 13 Dec 2026. Target: commit 57e28ae8 (branch claude/adoring-darwin-61hd4k), diff `origin/main...57e28ae8`.
Copy: `zsh tools/isolated.sh br_sa5 4796 start --ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local`, stopped at the end (database dropped).
Signed in through `POST /api/platform/session/local`: user-R (Owner + Case Manager), user-O (Case Officer), user-T (switched to Read-only, then Billing / Finance), user-S (sample-solo).
Cases inserted as `tests/check_sa5_case_fields.ts` does (replica mode): C-2026-00012 (client name `<img src=x onerror=alert(1)>`), C-2026-00120 (file owner user-O), and sample-solo's C-2026-00007.
Scope (P-26): there is no `screens/SA5-CASE-FIELDS/concept.md`, so the scope is the backlog row (BACKLOG.md:1677) and the PR body's "Not built" line.
Two things the PR names as not built are **not findings**: (1) no case-side sender passes `caseNumber` and no sender fills a case message by kind at send (Question 2); (2) no money field is registered on a case (Question 3).

Unit test: `check_sa5_case_fields.ts` 15/15 and `check_pf120_templates.ts` 38/38 pass on this commit.

## Breaks

**B1 (Major): a list field is accepted in the subject, so a published version can never be sent.**
- **Repro:** `PUT /api/platform/templates/case.documents.needed` with `{"subject":"Still needed: {{ outstanding_documents }}","body":"Dear {{ client_first_name }}","baseVersion":0}`.
- **Result:** 200, version 1 published. The preview returns a subject part whose value is `"Passport (all pages)\nIELTS result"`, with nothing marked (`missing: []`, `unknown: []`).
- **Why it matters:** the send path refuses any subject that holds a line break (`api/src/platform/messages/send/messages.ts:129`). So every send of this version with two or more outstanding documents is refused, and the preview and the publish both suggest it is fine.
- **Expected:** a `list` field (a multi-line kind) is refused in the subject at publish, named on the subject field. At minimum, the preview marks it.
- **At fault:** `api/src/platform/messages/templates/templates.ts:145` (publish's field check is the same for subject and body) and `registry.ts:38` (`kind: "list"` is offered to both).

**B2 (Minor): the "already holds the number" test is a plain substring test.**
- **Repro (pure function):**
  - `withCaseNumber("Re: Docs – C-2026-100001", "C-2026-10000")` returns the subject unchanged, so case C-2026-10000's email goes without its own number.
  - `withCaseNumber("About C-2026-000120", "C-2026-00012")` is also unchanged.
  - `withCaseNumber("Re: Docs – c-2026-00012", "C-2026-00012")` gives "… c-2026-00012 – C-2026-00012" (the number twice, differing only in case).
- **Expected:** match the number as a whole token (no digit after it), and ignore case.
- **At fault:** `ports/messages.ts:52`.
- **Real-world reach:** a collision needs a 6-digit running number (100 000 or more cases in a year) or a subject that quotes another number. Hence Minor.

**B3 (Minor): shortening to 200 cuts inside a character the reader sees as one.**
- The lone-surrogate guard works: no broken UTF-16 at any cut point from k=180 to 189.
- **Repro:**
  - `withCaseNumber("a".repeat(183) + "👨‍👩‍👧".repeat(3), "C-2026-00012")` ends "…a👨 – C-2026-00012" (the family emoji is cut to one man).
  - `"a".repeat(184) + "é".repeat(10)` (e + U+0301) ends "…e – …", with the accent dropped.
- **Expected:** cut on a grapheme boundary (`Intl.Segmenter`).
- **At fault:** `ports/messages.ts:55`.

**B4 (Minor): the real-case preview is all-or-nothing on the checklist, and the picker can list a case the preview cannot reach.**
- **Repro:**
  - A case in `sample-firm` whose release pin does not hold: `POST …/case.documents.needed/preview {caseId}` gives **409**: "This case's pin to its release does not match the release; nothing was read or changed. Ask the Lead." The page shows "No preview" with that text: staff see "Ask the Lead", internal wording. The client's names are never shown, although they were read.
  - A case in a workspace other than the runtime's is listed by `GET …/records/cases`, then the preview gives **404** "No such case.".
- **Expected:** a checklist that cannot be worked out marks Outstanding documents as missing, and the other fields still fill. The list and the read use the same rule.
- **At fault:**
  - `api/src/case-template-records.ts:45` and `:67` (`runtime.reachByLink`, which reads only `ws.id()`, `runtime.ts:209`; `CaseChecklists.derive`, which throws).
  - `find` (`case-template-records.ts:31`) has no workspace filter.
- **Also:** a preview creates `checklist_line` rows (`case-checklist.ts:257`, through `peopleLines`). So a Case Officer's template preview writes to the case.
- **Limit of this test:** these came from inserted fixture cases (no released pathway in a fresh copy). A real released case was not available to test.

**B5 (Minor): `%` and `_` in `q` are wildcards.**
- **Repro:** `GET /api/platform/templates/records/cases?q=%25` (and `?q=_`) lists every case in scope, including "Zed Owned (C-2026-00120)", which contains neither character.
- **At fault:** `case-template-records.ts:30` (Prisma `contains` with the wildcards not escaped).
- **Impact:** stays inside the person's scope, so nothing leaks; the search is just wrong.

**B6 (Minor): the header promises "each item once", but nothing removes duplicates.**
- **Repro:** the case's open lines `[{A, "Passport"}, {A, "Passport"}]` preview as `"Passport\nPassport"`.
- **At fault:** `case-template-records.ts:6` (the claim) against `:53` (no dedupe). Either the code or the comment is wrong.

**B7 (Minor): the money kind prints `CAD -0.00` and accepts codes that are not currencies.**
- **Repro:** `formatValue("money", {amount:-0.001, currency:"CAD"})` gives "CAD -0.00", and `{amount:-0}` gives the same. `currency:"XYZ"` gives "XYZ 1,234.50".
- **At fault:** `api/src/platform/messages/templates/templates.ts:63-64`.
- **Impact:** latent until a money field exists.

**B8 (Minor, test only): `check_pf19s_templates_browser.ts` T1 now fails once the firm has published a case version.**
- **Repro:** run the suite on a copy where `case.documents.needed` has a firm version. Result: 29/30, T1 FAIL, with `whoseAll` = 3 × "ExpatReady's wording" + "Your wording, version 1".
- **At fault:** `tests/check_pf19s_templates_browser.ts:131`. `rows` counts only the lead group, but `whoseAll` still reads every group.

## What held (no break found)
- **Firm walls:**
  - sample-solo's Owner previewing sample-firm's case gives 404. Previewing sample-solo's case from sample-firm also gives 404.
  - Each firm's case list holds only its own cases.
  - An upper-case UUID, `"not-a-uuid"` and `"x"` give 404.
  - `caseId: 123` or `null` gives 422 on the field. An empty `caseId` gives the Sample case.
- **Roles:**
  - Read-only and Billing / Finance get 403 on both the list and the preview, naming `agent/template:preview`.
  - A Case Officer with only `view.own` lists only the case where they are file owner (C-2026-00120) and gets 404 on C-2026-00012.
  - With no case view key: an empty list and 404.
  - A token issued before the key change is refused (401, signed in elsewhere).
  - With no token: 401.
- **`q`:**
  - 101 characters gives 422, and 100 gives 200.
  - `q` given twice gives 422, and an unknown parameter gives 422.
  - Chinese text and `\` return nothing, with no error.
  - Spaces between words are ignored.
- **Wrong record id:**
  - A `leadId` on the case message gives 422 ("Pick a case."), and a `caseId` on a lead message gives 422 ("Pick a lead.").
  - A lead field in a case template, and a case field in a lead template, are marked unknown in the preview (and refused at publish, test D5).
- **Odd values:**
  - Markup in the client name and in list items is returned as data; the page draws it as text.
  - `{{ firm_name }}` inside a list item is not filled again.
  - An empty list, or one with only blank items, is shown as missing.
  - A line break or U+2028 inside an item is folded to a space.
  - Arabic, Chinese and emoji items come through intact.
  - Family lines are named per person; a line with no person is left unnamed.
  - 5 000 items: 1.1 MB response, no error. Unbounded, but no real checklist is that long.
- **Suffix:**
  - "Documents needed" becomes "… – C-2026-00012".
  - A reply that already holds the number keeps one.
  - A 200-character subject is cut so the result is exactly 200; 199 characters also gives 200.
  - A 9-digit number fits.
  - Trailing spaces are trimmed before the suffix.
  - A subject longer than 200 that already holds the number cannot be reached: `Words` caps the subject at 200 (`ports/messages.ts:30`).
  - The schema refuses lower-case, short, long and space- or line-break-padded case numbers, so a raw `\r\nBcc:` cannot reach `withCaseNumber` (both `Messages.send` and the fake parse first, `messages.ts:107`).
  - WhatsApp sends are untouched (`channel === "EMAIL"` only).
- **Lead templates:**
  - The Sample-lead preview is unchanged.
  - `check_pf19s_templates_browser.ts` T3 passes on this commit (a real lead's preview, a name holding markup, and 404 matching the lead read). Its other 28 checks pass too, apart from B8.
- **Page:**
  - At 1024 px, and at 512 px with device scale 2 (about 200 % zoom): headings "Lead messages" / "Case messages", no sideways scroll, axe (WCAG 2.2 A/AA) 0 violations on the list and the editor.
  - By keyboard only: Tab reaches "Preview with a real case" (50 presses from the top); typing "Amira", then Tab and Enter picks the case.
  - No page errors.
- **Today in the firm's zone:** test D1 passes. The Sample preview gave "13 December 2026" for Toronto at 16:3x UTC.
