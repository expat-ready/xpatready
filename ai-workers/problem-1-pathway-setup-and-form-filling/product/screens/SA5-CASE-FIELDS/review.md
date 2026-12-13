# SA5-CASE-FIELDS: review round 1

Commit reviewed: `57e28ae8833c921d8fe5c4897b836b2c88b74875` (branch `claude/adoring-darwin-61hd4k`), diff `origin/main...57e28ae8`.
Reviewer: a fresh context that did not build it. Rules followed: root `REVIEW.md` (it decides severity and rounds), the screen-review skill and the journey-test skill.

**0 Important, 3 Nit, 1 Pre-existing.** Verdict: **Ship** (Approve). Journey score **9.5 / 10** (`journey-test-reviewer-2026-12-13.md`).

## What I ran (my own runs; I did not rely on the PR body)
* `tests/check_sa5_case_fields.ts`: **15/15** pass. `check_pf120_templates.ts`: **38/38**. `check_pf19b_sending.ts`: **42/42**.
* `check_pf19s_templates_browser.ts` on my isolated copy (:4795): **30/30**. T1 counts the lead group, and the lead page has no regression.
* `graph.mjs --check`: exit 0. The new route `GET /api/platform/templates/records/cases` has no graph gap.
* The builder's challenge on the test time is confirmed. On Node 22.23.5 with tz 2026e, 07:30 UTC on 13 Dec is `12:30:00 AM PDT`, the same day in Vancouver. The test uses 06:30 UTC instead, which still proves the rule. I agree the row should say 06:30.
* I walked the screen on :4795 with the configured checkpoint loaded, using the real case C-2026-00001. The real case-side provider is the part the test stubs. I set 2 checklist lines to requested and 1 to sent back, and the preview listed exactly those 3, one per line, each with the person's name. A firm-B user got an empty list, and preview returned 404. A bad id got 404, a `caseId` on a lead message got 422 on its field, and no token got 401.

## The attention points
* **Access (case scope, firm walls):** `case-template-records.ts:34,47-48` reads cases through `caseScope` plus `firmScope`, the shared rule from `case-access.ts`. Without a case key, from another firm, or with a bad id, the answer is 404 and nothing is listed (test D6 has a pass and a fail; I confirmed by hand). The route at `routes.ts:24-26` needs `agent/template:preview`, and case scope does the rest. **Met.**
* **Subject suffix:** `ports/messages.ts:51-57`. The number is added once. A reply or forward that already holds the number is left alone. A long subject is cut to fit 200 characters, without splitting a character, and the number stays at the end. Only emails get it, and a lead email (no `caseNumber`) gets none. A value that is not a case number is refused by the schema. The real send path and the test fake run the same function. **Met.** Nit 3 is the missing SMS fail line.
* **Existing lead templates:** a lead's values go through `fillValues` as text, and the strings come out unchanged (pf120 and pf19s are green). The extra time-zone read per preview is one cheap query. **No change.**
* **Web page:** the page now groups "Lead messages" and "Case messages". The picker and its words change with the record type. axe is clean at 400, 1024 and 1440 px, there is no sideways scroll, and the keyboard path works. Nit 2 below.
* **Pass and fail per rule:** D1 to D6 each have both. The builder's three deliberate code breaks are each caught, and they match my reading of the tests.

## Findings
1. **Nit (test bypasses wiring)** `tests/check_sa5_case_fields.ts:85`. D3 swaps the line source for a stub (`new CaseTemplateRecords(db, async (id) => …)`). So no test runs `CaseTemplateRecordsProvider` (`case-template-records.ts:67`: `reachByLink`, `peopleLines`) or its binding (`features/platform-templates.ts:14`). A renamed line state or a broken binding would still pass. I checked it by hand (above). Fix: add one D3 line that goes through the Nest provider on a released case, or assert that `peopleLines`' state strings are members of `OPEN_LINE_STATES`.
2. **Nit (data parsed from a display label)** `web/…/templates/templates-page.tsx:104`. The case number in the "subject ends with" line is pulled out of the picked label with a regex, and at 1024 px it wraps in the middle ("C-2026-" / "00001"). Fix: return `caseNumber` on each `records/cases` row and show that, wrapped in `whitespace-nowrap`.
3. **Nit (rule without a fail case)** `api/…/send/messages.ts:133`, `ports/messages.ts:239`. "Email only" has no test line: an SMS that names a case should keep its words unchanged. Fix: add a D4 fail that sends on SMS with `caseNumber` and expects no suffix.
4. **Pre-existing (sample data shape)**. The configured checkpoint's client stores `fo_person.given_names = 'Priya Raman'` with an empty `family_name`. So `{{ client_first_name }}` gives "Dear Priya Raman". The code reads the field correctly; the data comes from the sample loader, which this diff does not touch. This needs a later row.

## Questions (left-out work, for the Lead's X-rows; P-582: anything a PR leaves out is named)
* **No case sender passes `caseNumber` yet** (the builder's Question 2). Until one does, SA-5-112 ("every email sent from a case …") is not live for any real email. The same row should also make case senders use `fillValues`. Today the send path's `fillFields` takes the caller's plain strings, so `{{ today }}` and the list format only exist in the preview.
* **"Outstanding" means only requested or sent-back lines.** This is the client's Still needed rule. On a new case where nothing has been requested (C-2026-00001 as loaded: 13 lines, all `not_requested`), the field shows as missing, and a message using it is not sent. The founder should confirm this is the meaning intended for SA-5-67.
* The builder's Question 1 (adding R1.45 to the focus list) and Question 3 (no money field on a case yet; this belongs to AG12-MONEYMSG) are both fair.

## D1–D20 (one line each)
D1 requirement fit: Met. Each Done-when line is proved, and the 06:30 change is challenged in the open. · D2 data integrity: Met. Wrong shapes come out as missing, never a guess. · D3 reuse: Met. It reuses `caseScope`, `OPEN_LINE_STATES` and one `withCaseNumber` for the real path and the fake. · D4 rule integrity: Met. Unknown fields are refused at publish in both directions (D5). · D5 stability: Met. Reload and keyboard both work; preview is read-only. · D6 governance: N/A (publishing is unchanged). · D7 AI trust: N/A, no AI. · D8 orientation: Met (breadcrumb, group headings). · D9 flow: Met. · D10 language: Met (Nit 2 aside). · D11 feedback: Met. Missing values are marked and the publish refusal names the field. · D12 visual: Partly (the number wraps). · D13 accessibility: Met (axe clean, 3 widths, keyboard). · D14 team look: Met (existing parts only). · D15 speed: Met (list in 610 ms, preview about 82 ms). · D16 testability: Met, with Nits 1 and 3. · D17 first use: simulated only. · D18 provenance: Met (Sample marked, "made-up details"). · D19 closure: Partly. Preview is closed; sending is not wired (see Questions). · D20: simulated only.

## BIC-01–BIC-20 (EXPERIENCE.md §6)
N/A. Templates is a firm-settings page, not a case-side screen (§6 scope). No case workspace screen changed.

## What I could not check
A real screen reader. An intended user's unaided walk (D17 and D20 stay with the founder). A real outbound email (the send path was checked through the stored words). My browser runs were headless Playwright, not a visible pane.

**Verdict: Approve.** No open Important. The 3 Nits are optional.

Reviewer: Approve 57e28ae8833c921d8fe5c4897b836b2c88b74875
