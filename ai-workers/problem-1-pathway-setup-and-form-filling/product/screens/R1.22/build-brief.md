# Build brief — R1.22 clause 3: the firm's full download holds every firm table and the case side's files

/next runtime PF-11x part 2 (proposed; the Lead names the row)
Item: R1.22
Model: Opus 5.5, effort: medium (P-930). Live AI off, US$0. Own isolated copies and databases, never :4400.

**Held for founder question 1** in `screens/R1.22/concept.md` (what "full data" means). Start only on a yes; on "R1.22-later" this brief goes to the follow-up rows unchanged. Not app code tonight (P-931).

**Why:** the 6 Dec challenge (`screens/R1.22/challenge.md` B1, B2) found the zip's own README saying signed scans, fee receipts and filled forms are listed by sha256 only, and review rounds, portal links and import history are "not in this download yet" (`api/src/case-export/firm-sections.ts:92`, `api/src/platform/firm-export/platform-sections.ts:59`); the platform exporter has 15 tables and no all-tables check.

**Duplicate check:** read origin/main b8eb29a412 at 22:00 IST after a fresh fetch; 26 open PRs read through `product/tools/gh.sh`: none touches `api/src/platform/firm-export/`, `api/src/case-export/` or `check_pf11*`; BACKLOG PF-11x-f2 (redaction of content hashes) is a different change in `ports/audit.ts`: if it is open when you start, ask for the baton on `platform-sections.ts`. none found otherwise.

**Two parts, one small PR each, in this order:**
1. **Every firm table placed.** Each Prisma model with `firm_id` is either a section (a `TableSpec` in its module's sections) or on that module's left-out list with a one-line reason (secrets, plumbing, derived). One schema check across all modules in `tests/check_pf11_firm_export.ts`, like the front office's and client money's own. Firm data first: custom fields and values, staff tasks, mailbox emails, review rounds and findings, portal accounts, import history, audit log. The platform README line about client files is corrected (challenge m1).
2. **The case side's files in the zip.** Filled forms, signed scans and fee receipts read from their disk store into `case-side/files/`, sha256 checked, the same virus-scan rule as documents, no server path.

**Touches:** `api/src/platform/firm-export/platform-sections.ts`, `api/src/case-export/firm-sections.ts`, the other modules' `*-firm-export.ts` in `api/src/features/` only where a table is added, `tests/check_pf11_firm_export.ts`, `tests/check_pf11x_case_firm_export.ts`, the module cards' `.rows/` files. No migration, no route, no screen.

**Done when:** (1) `tests/check_pf11_firm_export.ts` passes twice with a new step that fails when a firm-scoped model is neither exported nor left out with a reason (proved red first by removing one entry), and firm A's zip holds nothing of firm B on every added table; (2) `tests/check_pf11x_case_firm_export.ts` passes twice with a step that opens a signed scan's, a fee receipt's and a filled form's bytes from the zip and matches their sha256, and fails for a quarantined file; `run-suites.sh --changed` exit 0. Stop after 3 tries on the same failing test and ask as "Question for the tech lead".

**Do it yourself:** git, `product/tools/gh.sh` (GitHub API), `prototype/studio/tools/isolated.sh`, bash; the reviewer and breaker agents (personal data, cross-firm). Never label, mark ready or merge outside `/next`'s own steps.
