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

---

# SA5-CASE-FIELDS: review round 2 (diff only, P-277)

Reviewed: `git diff 57e28ae8833c921d8fe5c4897b836b2c88b74875 52f27b3a855b2ae881e929471d256ab67bf4e561` only (REVIEW.md §2: round 2 looks only at the diff). The later commit, 7306bf3e7a, changes only the PR body. Rounds: this is round 2 of 2.

**0 Important, 2 Nit, 0 Pre-existing.** Round 1 had no Important. I checked every breaker finding (B1 to B8) and every round-1 Nit against the diff, and each one has a test line. Two of the fixes bring in a small new issue, both inside the diff. Both are listed below.

## What I ran
* `npx tsx --tsconfig api/tsconfig.json tests/check_sa5_case_fields.ts`, run from `prototype/studio` with HEAD at 7306bf3e7a (the same code as 52f27b3a): **23 passed, 0 failed**.
* Node checks of the money rounding: `Intl.NumberFormat` against the new pre-rounding, for 0.025, -0.025, 1.005, -1.005 and -2.675. I also checked `signDisplay: "negative"` on Node v22.23.5.
* No browser walk. The web change is two lines: `number` goes through the `Records` schema into `setLead(r)` (`templates-page.tsx:96`), and the label is drawn `whitespace-nowrap`. I checked it by reading the code. The round-1 journey score of **9.5/10** stays, because nothing a user walks through changed apart from the Nit-2 wrap fix. Nothing was started on :4400 or :4795.

## Each answer checked
* **B1 (Major), a list field in the subject.** Fixed correctly. `templates.ts:149-152` refuses any `list`-kind field in the subject, named. It is looked up by `fieldOf` for the template's own record type, so it is generic and not tied to cases. It runs in `refusals()`, the publish path (`:159`). The Library starter's subject (`"Documents needed"`) has no list, so the shipped wording is still valid. Test line: R2 B1 (a 422 naming the field, and the body form is not refused).
* **B2, the number as a substring.** Fixed correctly. `ports/messages.ts:53`: the regex is built from `caseNumber`, which is always checked by `CaseNumber` (`^C-\d{4}-\d{5,9}$`, `:46`, `:85`) before it gets here. So no regex characters can come in; escaping only `-` is harmless and enough. Before the number, no letter or digit may stand; after it, no digit. Any letter case counts. Test line: R2 B2 (C-2026-10000 next to C-2026-100001, and lower case).
* **B3, a cut that split one character.** Fixed correctly. `ports/messages.ts:56-61`: the grapheme segmenter adds whole characters up to 200 minus the suffix and stops early, so a long subject costs nothing extra. The old surrogate check is now covered by this. Test line: R2 B3. I counted the emoji family (8 code units) and the e plus accent by hand: both are left out at the 185 boundary.
* **B4, a checklist that cannot be read.** Fixed. `case-template-records.ts:48`: the documents field is null and the other values fill. A missing value is marked, and a message holding it is not sent. This also covers the 404 for a listed case in another workspace (the "list and read differ" half). Test line: R2 B4. The builder left the checklist rows that are created on read as they are, because that is how the checklist read already works: reasonable. See Nit 2 for the catch.
* **B5, `%` and `_` as wildcards.** Fixed correctly. `case-template-records.ts:31` escapes `\`, `%` and `_`. Prisma's `contains` does not escape them itself: the breaker saw `q=%` list every case. So this does not escape twice, and the R2 B5 line (`%` finds none) would fail without the fix. The leads' search has the same pattern: Pre-existing, as the builder says, and outside this diff.
* **B6, duplicates.** Fixed. Each item is listed once, after the person's name is added (`:56`). Test line: R2 B6.
* **B7, `-0.00`.** Fixed for the case reported. The new rounding adds Nit 1. "XYZ" is still accepted as a three-letter code, and this is said openly (there is no currency list yet). That is fair.
* **B8, the browser test read every group.** Fixed. The selector now reads only the lead group (`check_pf19s_templates_browser.ts:131`).
* **Round-1 Nit 1** (the real provider was stubbed): answered with the walk and a test line saying the open states are checklist states. Accepted. **Nit 2** (the number was parsed from the label, and the label wrapped): fixed through `number` and `whitespace-nowrap`. **Nit 3** (no fail line for email-only): fixed. R2 tests WhatsApp; there is no SMS channel.

## Findings (new, inside the diff)
1. **Nit (money rounding, brought in by the B7 fix; symptom fix)** `api/src/platform/messages/templates/templates.ts:64`. `Math.round(amount * 100) / 100` rounds a half-cent towards +∞ before `Intl` formats it. So -0.025 now reads "CAD -0.02" but +0.025 reads "CAD 0.03" (the two signs no longer match). 1.005 reads "1.00", where it used to read "1.01". Amounts with two decimals are not affected, and no case money field exists yet (Question 3). Fix: drop the pre-rounding and add `signDisplay: "negative"` to `MONEY` (`:49`; on Node 22 it gives "0.00" for -0.001). This fixes the cause, not the symptom.
2. **Nit (a catch that takes every error)** `api/src/case-template-records.ts:48`. `.catch(() => null)` also hides a database outage or a coding bug: it shows as "Outstanding documents missing", with no log. Fix: catch only the expected refusals (`HttpException` 409/404 from the release pin or workspace) and rethrow anything else.

## What I could not check
I did no browser re-run on 52f27b3a. The builder says the walk on 52f27b3a is still to come. The web diff is small and I read it.

**Verdict: Approve.** No open Important. The 2 Nits are optional and can be done in a later row.

Reviewer: Approve 52f27b3a855b2ae881e929471d256ab67bf4e561

---

# SA5-CASE-FIELDS: review round 3 (diff only; the tech lead allowed round 3)

Reviewed: `git diff 52f27b3a855b2ae881e929471d256ab67bf4e561 cb2234654ed6487ee67be5d5623be24835ac084a` only. Code: commit 4e5d1130, which fixes types only. Records: c3438bbc, 7306bf3e and cb223465 change the PR body, PR comments and this file. The round-2 Nits were left for later rows, as round 2 allowed. Round 2 had no Important, so no earlier Important needs checking.

**0 Important, 1 Nit, 0 Pre-existing.**

## No behaviour change (checked by reading every changed line)
* `templates.ts:51` `fieldsOf` returns the same objects that `isObj` accepted (an object that is not null and not a list) and null for anything else.
* `date` (`:59-62`): `o?.at instanceof Date` is false when `o` is null, which is what `isObj(raw) && …` gave. The same holds for `typeof o?.date === "string"`. The string fallback is unchanged.
* `money` (`:65-68`): when `o` is null, `amount` is undefined, so `typeof amount !== "number"` returns null, which `!isObj(raw)` gave before. The currency check, the rounding and the output string are the same. The new `{ }` blocks only scope `o`.
* Test helper `valueOf` (`tests/check_sa5_case_fields.ts:92`): `"field" in p && p.field === f` finds the same part as `p.field === f`, because a part with no `field` never matched before either. Only the types changed.

## What I ran (HEAD cb2234654ed6487ee67be5d5623be24835ac084a)
* `npx tsx --tsconfig api/tsconfig.json tests/check_sa5_case_fields.ts` from `prototype/studio`: **23 passed, 0 failed, exit 0**. I started only the local 54329 database cluster for this and stopped it afterwards. Nothing ran on :4400.
* `npm run -s typecheck`: api 15 errors, all known; web 0. Result: **"PASS no new type errors (15 known, 0 fixed)"**, exit 0.

## Findings
1. **Nit (stale record; symptom)** `product/qa/reviews/claude-adoring-darwin-61hd4k.pr-body.md:58`. The round-2 line still ends "so this PR needs no round 3", but the type-only push needed one. Fix: add a "Round 3" line on cb223465 (diff-only, Approve, 23/23, typecheck no new errors), and either drop that clause or say why round 3 was needed.

Journey score: still **9.5/10** from round 1. Nothing a user sees changed in this diff.

**Verdict: Approve.** No open Important. The Nit is optional.

Reviewer: Approve cb2234654ed6487ee67be5d5623be24835ac084a

---

# SA5-CASE-FIELDS: review round 4 (diff only, P-277; after main moved and the required checks went red)

Reviewed: head **2567722670244e4bc8ee263ff595edfc2bc0a02e**. Round 3 reviewed the code at cb2234654ed6487ee67be5d5623be24835ac084a; its records were 0f342c4075701f2758b165a67c09e31d3b5a4fc8 and b4f16842c975ea4c3a455c7d55d0588c7d7bc53b (records only, checked with `git diff --stat`). This round covers only the three commits after b4f16842:
* **99d97af5, merge of origin/main.** Its parents are b4f16842 and beb6ba65. `git merge-tree --write-tree b4f16842 beb6ba65` gives tree 4c733476, the same as the merge commit's tree. So the merge is clean, with no hand edits. I did not review main's content.
* **37c9484b, the code fix** (3 files, +6 −5). Each change answers one red check.
* **25677226, the PR body** (records only).

Round 3 had no Important, so there was none to re-check.

**0 Important, 0 Nit, 0 Pre-existing.**

## 1. `tests/check_csw3_firm_scope.ts:1278`: `case-template-records` on CS-W3's PROVEN list
Is the proof sentence true? Yes:
* `CASE_TEMPLATE_RECORDS` has one consumer, `TemplatesController` (`api/src/platform/messages/templates/routes.ts:16`). It is bound only in `features/platform-templates.ts:14`. Nothing in `messages/send` uses it, and neither does any job or timer (grep for `CASE_TEMPLATE_RECORDS`, `CaseTemplateRecords` and `case-template-records` across `api/src`).
* Both routes that reach it carry permission keys:
  * `GET records/cases` needs `agent/template:preview` (`routes.ts:25`).
  * `POST :key/preview` needs `agent/template:preview` (`routes.ts:34`).
  * `features/case-firm-door.ts` (header comment) says routes that declare permission keys "get their firm from PF-4's guard", and PF-12's FirmWallsInterceptor then runs the handler as that firm. So "the request runs as the signed-in firm" is accurate.
* In `case-template-records.ts`, every query names `firmScope(ctx.firmId)` inside `caseScopeWhere(caseScope(...))`:
  * `find`, line 33
  * `values`, case read, line 43
  * `values`, person read, line 45
* The file has no start-up, timer or queue entry. It does not match `NO_ENTRY` (`check_csw3:1294`; the census part-2 assertion checks this).
* Test D6 (`tests/check_sa5_case_fields.ts:151-159`) checks that another firm's case is 404 and that another firm's staff see an empty list.

PROVEN is the right list. SETS_FIRM is for files that run outside a request, and ALLOW must stay empty. The census counts (85 files, 71 PROVEN, 14 SETS_FIRM) pass on a fresh isolated copy (run log below). Editing a file outside the brief's Touches list is disclosed in the PR body, and the census is the only place a new case reader can be listed.

## 2. `api/src/platform/messages/templates/templates.ts:44`: the `// utc-day:` marker is honest
`dateWords` takes a `YYYY-MM-DD` string that is already a calendar day. `Date.UTC` plus the `toISOString().slice(0,10)` round trip only checks that the day exists (2026-02-30 is rejected). It reads no clock and no zone. Moments get to the firm's zone before they reach this line: `formatValue` passes `dateWords(dayIn(zone, o.at))` (`:61`), and `dayIn` formats in the firm's zone (`:48`). Formatting then uses `timeZone: "UTC"` on a UTC-midnight date, so the day does not shift. The marker states a real reason; it is not hiding a firm-zone bug. The marker meets `WHY` in `utc-day-check.py` (at least two words of reason).

## 3. `ports/messages.ts:53`: the `withCaseNumber` escape
The class `[.*+?^${}()|[\]\\\-]` covers every regex-special character, plus `-`, using `\\$&`. The pattern is built with flag `i` only, not `u`, so identity escapes such as `\-`, `\{` and `\]` are legal and literal. A valid number `C-2026-00012` gives the same pattern as before (`C\-2026\-00012`). Probe results:
* `c-2026-00012` in a subject is found (case-insensitive), so nothing is added.
* `C-2026-000123` does not count as `C-2026-00012`, so the number is appended.
* Hostile strings such as `a.b(c)[d]\e` and `{1} $ ^ | + ? *` match only themselves and do not throw.

Behaviour is unchanged for valid case numbers.

## What I ran (HEAD 25677226; live AI off, US$0; nothing on :4400)
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa5_case_fields.ts`, run from `prototype/`: **23 passed, 0 failed, exit 0**.
* `check_csw3_firm_scope.ts` on my own isolated copy `rv_csw3` on port 4497:
  * start: exit 0
  * test: **166/166, exit 0**
  * stop: exit 0
* `python3 -I product/tools/utc-day-check.py origin/main..HEAD`: **exit 0**.
* A probe script for `withCaseNumber` (scratchpad): exit 0, results as listed in section 3.
* Not re-run: `check_csw4_walls.ts`. The builder reports 65/65; CI `pr-suites` runs it on the head SHA.

Journey score: still **9.5/10** from round 1. Nothing a user sees changed in this diff.

**Verdict: Approve.** No open Important.

Reviewer: Approve 2567722670244e4bc8ee263ff595edfc2bc0a02e

---

# SA5-CASE-FIELDS: review round 4, second pass (diff only; the push after Approve, P-293)

Reviewed: `git show 958ce6ad6f497bc119870f40e6cac0f6e179066c` only. Its one parent is 095df57aeee1f0f472ce0743db9431a88d7a92dd, which I approved; that commit added records only on top of 2567722670244e4bc8ee263ff595edfc2bc0a02e. The change is one line in `ports/messages.ts:53`. The `withCaseNumber` escape class changes from `[.*+?^${}()|[\]\\\-]` to `[.*+?^${}()|[\]\\-]`. This answers the red `gates` check on 25677226: eslint no-useless-escape on `\-`.

**0 Important, 0 Nit, 0 Pre-existing.**

* **The hyphen is still literal.** It is the last character before the closing `]`, and the character before it is an escaped backslash (`\\`), so it cannot start or end a range. A probe confirms this: `_` and `` ` `` (code points between `\` and `-` if a range were read) are not escaped.
* **Every pattern character is still escaped (the CodeQL point).** For each of `.*+?^${}()|[]\-/` and some letters, digits and punctuation, the old and the new escape give the same output.
* **The pattern for a valid number is unchanged.** `C-2026-00012` still becomes `C\-2026\-00012`, the same as before. Round 4's probe gives the same six results.

Ran from `prototype/`:
* The escape-comparison probe (scratchpad): exit 0.
* Round 4's `withCaseNumber` probe: exit 0, same results.
* `npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_sa5_case_fields.ts`: **23 passed, 0 failed, exit 0**.
* `npx eslint ports/messages.ts` from `studio/`: exit 0, no no-useless-escape finding.

Nothing ran on :4400.

**Verdict: Approve.** No open Important.

Reviewer: Approve 958ce6ad6f497bc119870f40e6cac0f6e179066c
