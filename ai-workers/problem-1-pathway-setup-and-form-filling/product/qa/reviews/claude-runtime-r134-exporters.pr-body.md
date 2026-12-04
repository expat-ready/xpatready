Title: runtime: R1.34 — one person's export: the front office's services, client money's and the case side's sections (PF-26 parts 3b-2 and 4, CS-X1)

**What and why.** R1.34, "One person's data as an export, logged" (map row 34; AG-2-93, SA-11-36, SA-11-40). On main every export route answers 503 "Not available yet", by design, until all six modules in `REQUIRED_MODULES` register their exporter. Three were missing (qa's QA-838; plan-even-108 lane 8): `front-office.services`, `client-money` and `case-side` (CS-X1). This PR adds all three in one PR, as the brief asked (disjoint files, plan move 2). With them registered, the API builds a real package. In an isolated copy of the app, a Case Manager asks, the job builds it, and the file holds all six modules (walk below).

**Duplicate check:** Lead 17 checked at 14:4x IST (no open PR or branch). I also searched `BACKLOG*.md` (PF-26, PF-26s, PF-26u, CS-X1, PF-21m), `main`'s code (`PersonExportRegistry`, `register(`, `case-export`, `person-export`) and `qa/BUGS.md` (QA-838). None found: main registers only `front-office.person`, `front-office.sales` and `platform.messages`.

**Done when** (CS-X1's tests and the shape's part 4 line; each names its test):
- The case side's section: a client with two cases gets both in the package; a spouse on the same case is not in it; a removed answer row is in it and marked; an infected file is listed and not attached; a party with no case-side client gets an empty case section, not an error; firm A's export never holds firm B's cases. Test: `tests/check_csx1_export.ts`, 11/11 (with the review's and the breaker's cases: a spouse's filing decision and task, and the client after Make principal).
- Client money's section: invoices, payments and trust entries of this person only. The services section: the rest of the front office. Each module keeps the exporter rules (exporterCases: the person's and the merged record's rows are in; a family member's and another firm's never are). Test: `tests/check_pf26_services_money_export.ts`, 19/19.
- Every `REQUIRED_MODULES` exporter is registered by the feature files, so the 503 opens ("part 4 completes the list and the test turns from refused to built"). Test: the same file, plus the walk.
- AG-2-93 rule 9, the completeness check: every column in FO-9b's person-column inventory is placed. Each is either a declared section or excluded with a written reason, and a new column fails the test. Test: the same file.

Stop after 3 tries (review rounds used: 2 of 3; see Review rounds).

**As built**
- `api/src/front-office/person-export/services.ts`, module `front-office.services`, 10 sections: bookings (with the consultation type's name, the consult record and the video's provider, without its join link), assessments (overrides, reviews) and the person's own answers given for them (role `PRINCIPAL`; the spouse's, stored under the same person with role `SPOUSE`, stay out), retainers (versions, fee rows), signatures (with their request and evidence keys), conflict checks, identity checks, client updates, portal activity and inquiry arrivals.
- `api/src/client-money/person-export.ts`, module `client-money`, 8 sections: invoices (lines, credit notes, write-off, plans), payments on those invoices or on the person's trust requests (refunds, receipt), trust requests, the person's trust ledger, trust money paid to the person from another ledger (`payee_person_id`; only the payout's own fields, chosen: never that ledger's owner, running balance, place, case or linked rows), credit entries, move lines and tax treatment. Read only; no `money_*` write.
- `api/src/case-export/exporter.ts` (CS-X1), module `case-side`, 8 sections: case clients (`case_client.fo_person_id` in the person's merge lineage); cases (combination, stages, decisions, milestones, closing and withdrawal fields); answers; documents; filings; tasks; notes; family links.
  - **Answers:** the person's own answers, on the case's client subject: the principal, or, once Make principal (C6.13) swapped the roles in place, the former principal of the case's first swap. That is the app's own rule (`engine/runtime/filing-changes.ts` `clientPersonOf`, as `runtime.ts` `clientSubjectOf` reads it); a spouse is a subject of their own. Each answer comes with its history (`current: false` once superseded). Group rows and group answers are included too, and a tombstoned row is marked `removed: true`.
  - **Documents:** metadata with sha256. A file the scan passed (plat_file CLEAN) goes in as its file-store reference. A QUARANTINED, still-scanning or never-scanned file is listed with `attached: false` and no key.
  - **Filings:** the person's filings and their submission records, but without `filed_facts`, which holds every applicant's facts.
  - **Cases:** a decision on another person's filing (the spouse's refusal) is left out; the case's own decisions and those on the person's filings stay.
  - **Tasks and notes:** `case_task` with no filing or on the person's filings, `plat_task` on their cases or client record, and every version of each case note.
  - **Family links:** type and role, and the other party's id only.
- `api/src/features/case-export.ts` and `api/src/features/client-money-person-export.ts` register the case side and client money. `front-office-person-export.ts` also registers `servicesExporter`.
- `api/src/platform/person-export/columns.ts`, `EXPORT_COLUMNS`: for each column in FO-9b's inventory (which `check_fo9b_merge` keeps complete against the live schema), its place in the export. That is SECTION (module and section), EXCLUDED (with a reason) or LATER (a named gap, see Questions).
- Module cards: `case-export` is added to `MODULE.cases.md`'s paths. Row files: `MODULE.cases.rows/CS-X1.md`, plus `R1.34.md` under client-money, front-office, platform and features.

**Left out on purpose** (rule 3: never another person's data; a credential is not data about the person):
- A conflict check's `matches`: the other people found, with their names. The package gets `matchCount` instead.
- On a signer: the link-token, code and session hashes. On an invoice or a trust request: the pay-link token hash. On a booking's video: the meeting join link (a working credential for an upcoming meeting). Booking link tokens are not read at all.
- A spouse's assessment answers (role `SPOUSE`), a decision or task on the spouse's own filing, and another ledger's balance and place on a payout to the person.
- On a filing record: `filed_facts`.
- Answers on a case's `case` subject (the application-level facts) are not in this PR (see Questions).
- The `money_to_move` and `money_trust_shortfall` views: they are worked out from rows that are already in the package.

**Builder's decisions, against the row's words (never silent):**
1. CS-X1 says "`CLEAN` files attached through `FilesPort.get`". AG-2-93 rule 4 says "documents and assessments (as references)", and the requirement ranks above the backlog row (AGENTS rule 2). The package is one JSON file, capped at the file store's 25 MB, and `platform.messages` already sends mail bodies as references. So a clean file goes in as `{ key, sha256 }` and its bytes are not embedded. An infected file has no reference at all. If the Lead wants the bytes, that belongs with part 5 (the PDF or a zip), not in the JSON.
2. CS-X1's Touch list names only the case side's files. Client money's exporter lives in `api/src/client-money/person-export.ts`, as the shape's part 4 names it.

**Checks and results** (code head `870d462ed` plus a typing-only commit, cloud copy, 4 Dec; `node product/tools/typecheck.mjs`: exit 0, no new type errors; each command and its exit code):
- `tsx tests/check_csx1_export.ts`: exit 0, 11 passed, 0 failed.
- `tsx tests/check_pf26_services_money_export.ts`: exit 0, 19 passed, 0 failed.
- `tsx tests/check_pf26_person_export.ts`: exit 0, 43/43. `tsx tests/check_pf26_person_export_port.ts`: exit 0, 23/23. `tsx tests/check_fo9b_merge.ts`: exit 0, 88/88.
- `run-suites --changed origin/main..HEAD` selects every suite (a new feature file has no caller), so per `/next` §4 I ran only the suites of the touched files, listed above. The PR's own check runs the rest when it is ready.
- `graph.mjs --check`: exit 0 (G1 0, G2 0, G4 0, G5 0). `count-any --against origin/main`: 413 → 413, with the 8 new files clean. `eslint` on every new file: clean.
- `module-cards.py tree`: this PR's files pass. Three pre-existing FAIL lines come from `PF-121.md` row files (`case-at-risk.ts` paths), which this PR does not touch.
- **Walk (API; no screen yet, PF-26s), on an isolated copy** (`isolated.sh runtime_r134 4481 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SAMPLE_SEED=on`, stopped by trap in the same command): exit 0, 5/5 steps.
  1. The Case Manager who owns Client B's lead is offered the export (200, not 503).
  2. Asking with a reason gives 201 QUEUED.
  3. A Case Officer with no key gets 403.
  4. The job finishes READY.
  5. The download holds `case-side`, `client-money`, `front-office.person`, `front-office.sales`, `front-office.services` and `platform.messages`, every declared section present (empty where Client B has nothing).

**Review rounds** (`product/screens/R1.34-exporters/review.md`, `break-report.md`):
- Round 1 on `747ab7d91`: reviewer Changes (2 Important), breaker Block (1 Blocker, 3 Major, 3 Minor).
  - Spouse's filing decisions and tasks (review I1, break 3): fixed in `e8fd5b203`, fail case seeded.
  - Spouse's assessment answers, role `SPOUSE` (review I2, break 4): fixed in `e8fd5b203`, fail case seeded.
  - Make principal swap gave the client the new principal's answers, documents and filing (break 1, Blocker): fixed in `870d462ed`, fail case seeded (swap with a `filing_change` row).
  - Payout from another ledger carried its balance and place (break 2): fixed in `870d462ed` (fields chosen, not dropped), fail case seeded.
  - Meeting join link (break 6): fixed in `870d462ed`, fail case seeded.
  - Rule-9 "new column" check always true (review Nit 1): fixed in `e8fd5b203` (one guard for both checks).
  - The helpers copied into three files (review Nit 3): kept per file on purpose, so no module imports another's internals (graph G-rules).
  - Company retainer (break 5), size limit (break 7) and the reviewer's four questions: Questions 5 to 7 below.
- Round 2: reviewer Approve on `703f42f99` (0 Important; the new fail cases go red on `747ab7d91`); breaker Approve on `870d462ed` (types-only change since), with two new Minors, Question 8.

**Docs read:** none (no new library API; Prisma `findMany` with `include` and `where` as used across the module).

**Before and after:** nothing visible (no screen; PF-26s builds it).

**On the demo:** nothing to click yet. Through the API on :4400 after the merge, `POST /api/front-office/people/<id>/exports` with a reason now builds a package instead of answering 503.

**Cost:** US$0 (no model call).

**Not the item's last PR:** R1.34 still needs PF-26s (the record's "Export personal data" screen, j_34) and PF-26u (unfiled mail matched by address).

**Questions for the tech lead** (each with my recommendation):
1. **qa's probe `tests/qa/qa_r175_r134_probe.ts` expects 503** on every export route, and after this merge it gets 201/200. It is qa's file, so I have not edited it. Recommendation: qa turns those lines from "503" into "built" at its next after-merge pass.
2. **Two named gaps (rule 9):** `plat_complaint.subject_id` (complaints about the person) and `platform_client_account.person_id` (the portal account, once PF-4p part 2 writes accounts) hold data about the person, and no exporter reads them yet. They are marked LATER in `columns.ts`, and the test pins exactly these two. Recommendation: one small platform row, "PF-26 platform sections: complaints and portal account", next to PF-26u.
3. **Application-level answers** (the case's `case` subject, shared by the client's party) are left out, because they can describe other people on the application. Recommendation: keep them out until the immigration expert says which of those facts are the client's alone. Unconfirmed: no counsel.
4. **Documents as references, not bytes** (builder's decision 1 above). Recommendation: accept, since the requirement's words rank above the row's.
5. **A company's retainer** (with the company's fees) goes into the package of the contact who signed it (`fo_retainer.signer_person_id`). The signature is the person's; the fees are the company's, which client money keeps out. Recommendation: keep the retainer (it is what they signed) and decide with the founder whether the fee rows stay. Unconfirmed: no counsel.
6. **Size:** every answer goes with its full history, and the package is one JSON file under the file store's 25 MB, so roughly 27,000 answer rows across a person's cases would fail the build (the breaker's measure: about 960 bytes a row). Recommendation: part 5 (the PDF or zip) splits the package; no change here.
7. **The reviewer's open points:** case notes and platform tasks on a case are exported whole, though a note can be about the spouse; documents on the case's application subject are left out; a person who is the spouse on another client's case has no link from that case to their person record, so their answers there are never exported; fee receipt files, signed scans and sign steps of the person's filings are not in the package. Recommendation: one follow-up row "CS-X1b: the case side's shared and linked items", after the immigration expert's word on shared facts (with Question 3).
8. **The breaker's round-2 Minors** (neither can be written by the app today: its only writer takes `other` from the same case's principal, and a second swap waits on the case's row lock): a `make_principal` row on one case naming a subject of the person's other case would be matched across cases (match on case and subject instead), and two swaps with the same `changed_at` sort by millisecond text where the runtime sorts by time and id. Recommendation: a follow-up row with both, plus a database check that `filing_change`'s subjects are on its case.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSiSCUr43pPjNabXg5
