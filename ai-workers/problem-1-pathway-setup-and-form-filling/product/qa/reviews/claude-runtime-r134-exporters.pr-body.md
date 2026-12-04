Title: runtime: R1.34 — one person's export: the front office's services, client money's and the case side's sections (PF-26 parts 3b-2 and 4, CS-X1)

**What and why.** R1.34, "One person's data as an export, logged" (map row 34; AG-2-93, SA-11-36, SA-11-40). On main every export route answers 503 "Not available yet", by design, until all six modules in `REQUIRED_MODULES` register their exporter. Three were missing (qa's QA-838; plan-even-108 lane 8): `front-office.services`, `client-money` and `case-side` (CS-X1). This PR adds all three in one PR, as the brief asked (disjoint files, plan move 2). With them registered, the API builds a real package. In an isolated copy of the app, a Case Manager asks, the job builds it, and the file holds all six modules (walk below).

**Duplicate check:** Lead 17 checked at 14:4x IST (no open PR or branch). I also searched `BACKLOG*.md` (PF-26, PF-26s, PF-26u, CS-X1, PF-21m), `main`'s code (`PersonExportRegistry`, `register(`, `case-export`, `person-export`) and `qa/BUGS.md` (QA-838). None found: main registers only `front-office.person`, `front-office.sales` and `platform.messages`.

**Done when** (CS-X1's tests and the shape's part 4 line; each names its test):
- The case side's section: a client with two cases gets both in the package; a spouse on the same case is not in it; a removed answer row is in it and marked; an infected file is listed and not attached; a party with no case-side client gets an empty case section, not an error; firm A's export never holds firm B's cases. Test: `tests/check_csx1_export.ts`, 9/9.
- Client money's section: invoices, payments and trust entries of this person only. The services section: the rest of the front office. Each module keeps the exporter rules (exporterCases: the person's and the merged record's rows are in; a family member's and another firm's never are). Test: `tests/check_pf26_services_money_export.ts`, 17/17.
- Every `REQUIRED_MODULES` exporter is registered by the feature files, so the 503 opens ("part 4 completes the list and the test turns from refused to built"). Test: the same file, plus the walk.
- AG-2-93 rule 9, the completeness check: every column in FO-9b's person-column inventory is placed. Each is either a declared section or excluded with a written reason, and a new column fails the test. Test: the same file.

Stop after 3 tries (none needed: every test above is green on its first full run after the seed fixes).

**As built**
- `api/src/front-office/person-export/services.ts`, module `front-office.services`, 10 sections: bookings (with the consultation type's name, the consult record and the video link), assessments (overrides, reviews) and the answers given for them, retainers (versions, fee rows), signatures (with their request and evidence keys), conflict checks, identity checks, client updates, portal activity and inquiry arrivals.
- `api/src/client-money/person-export.ts`, module `client-money`, 8 sections: invoices (lines, credit notes, write-off, plans), payments on those invoices or on the person's trust requests (refunds, receipt), trust requests, the person's trust ledger, trust money paid to the person from another ledger (`payee_person_id`, without that ledger's owner), credit entries, move lines and tax treatment. Read only; no `money_*` write.
- `api/src/case-export/exporter.ts` (CS-X1), module `case-side`, 8 sections: case clients (`case_client.fo_person_id` in the person's merge lineage); cases (combination, stages, decisions, milestones, closing and withdrawal fields); answers; documents; filings; tasks; notes; family links.
  - **Answers:** the person's own answers, where they are the case's `principal`. That is the client's subject: runtime.ts writes `case` and `principal` at opening, and a spouse is a subject of their own. Each answer comes with its history (`current: false` once superseded). Group rows and group answers are included too, and a tombstoned row is marked `removed: true`.
  - **Documents:** metadata with sha256. A file the scan passed (plat_file CLEAN) goes in as its file-store reference. A QUARANTINED, still-scanning or never-scanned file is listed with `attached: false` and no key.
  - **Filings:** the person's filings and their submission records, but without `filed_facts`, which holds every applicant's facts.
  - **Tasks and notes:** `case_task` and `plat_task` on their cases or client record, and every version of each case note.
  - **Family links:** type and role, and the other party's id only.
- `api/src/features/case-export.ts` and `api/src/features/client-money-person-export.ts` register the case side and client money. `front-office-person-export.ts` also registers `servicesExporter`.
- `api/src/platform/person-export/columns.ts`, `EXPORT_COLUMNS`: for each column in FO-9b's inventory (which `check_fo9b_merge` keeps complete against the live schema), its place in the export. That is SECTION (module and section), EXCLUDED (with a reason) or LATER (a named gap, see Questions).
- Module cards: `case-export` is added to `MODULE.cases.md`'s paths. Row files: `MODULE.cases.rows/CS-X1.md`, plus `R1.34.md` under client-money, front-office, platform and features.

**Left out on purpose** (rule 3: never another person's data; a credential is not data about the person):
- A conflict check's `matches`: the other people found, with their names. The package gets `matchCount` instead.
- On a signer: the link-token, code and session hashes. On an invoice or a trust request: the pay-link token hash. Booking link tokens are not read at all.
- On a filing record: `filed_facts`.
- Answers on a case's `case` subject (the application-level facts) are not in this PR (see Questions).
- The `money_to_move` and `money_trust_shortfall` views: they are worked out from rows that are already in the package.

**Builder's decisions, against the row's words (never silent):**
1. CS-X1 says "`CLEAN` files attached through `FilesPort.get`". AG-2-93 rule 4 says "documents and assessments (as references)", and the requirement ranks above the backlog row (AGENTS rule 2). The package is one JSON file, capped at the file store's 25 MB, and `platform.messages` already sends mail bodies as references. So a clean file goes in as `{ key, sha256 }` and its bytes are not embedded. An infected file has no reference at all. If the Lead wants the bytes, that belongs with part 5 (the PDF or a zip), not in the JSON.
2. CS-X1's Touch list names only the case side's files. Client money's exporter lives in `api/src/client-money/person-export.ts`, as the shape's part 4 names it.

**Checks and results** (head `2c34cca2b`, cloud copy, 4 Dec; each command and its exit code):
- `tsx tests/check_csx1_export.ts`: exit 0, 9 passed, 0 failed.
- `tsx tests/check_pf26_services_money_export.ts`: exit 0, 17 passed, 0 failed.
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

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSiSCUr43pPjNabXg5
