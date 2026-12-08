# Engineering due-diligence audit: Pathway Configurator

Read-only audit of `origin/main` at commit `4c63099bf` (7 Dec 2026, 01:03 UTC). Every number below was measured with `git grep`, `git ls-tree` or `wc` on that commit unless it says "estimate". Nothing was run, started or changed.

Paths are shortened: `studio/` means `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/`, and `product/` means `ai-workers/problem-1-pathway-setup-and-form-filling/product/`.

## The short answer

It is not a toy. It is a large, heavily tested, well-walled first build with one serious hole and very poor packaging.

- **The newer two-thirds** (platform, front office, client money) is close to production grade: real sign-in port, firm walls in the database, typed config, vendor ports with contract tests.
- **The older third** (configuration and case work) still runs on a made-up sign-in: a request header naming one of nine hard-coded "simulated people". The team's own testers have this open as two Major findings.
- **The wrapper says "prototype" everywhere**: folder name, package name, the badge on screen, the security policy.

A sceptical agent will reach "impressive prototype, not yet a product" in five minutes, mostly because the repository tells it so.

---

## 1. First impressions in five minutes — verdict: **Toy (packaging only)**

| What the agent sees | Evidence |
|---|---|
| No root README | `git show origin/main:README.md` fails. Root holds `AGENTS.md`, `CLAUDE.md`, `CONTRIBUTING.md`, `REVIEW.md`, `SECURITY.md`, `LICENSE` |
| The app lives in a folder called "prototype" inside "ai-workers/problem-1-…" | `ai-workers/problem-1-pathway-setup-and-form-filling/prototype/studio/` |
| Package name and description say prototype | `studio/package.json`: name `solution-1-studio-node`, description "Product Studio prototype toolchain…" |
| The security policy says it is not real | `SECURITY.md`: "a reference application that runs on **sample and test data only**. It holds no real client data." |
| The screen says it is not real | `studio/web/src/App.tsx:93` badge "Prototype · demo workspace"; line 114 "Simulated people; local PostgreSQL demo database… Not production."; same badge on `web/src/pages/sign-in.tsx:31` |
| The nearest README is stale history | `ai-workers/problem-1-…/README.md` talks of October drafts, one-pagers and a "Codex chat" |
| Old experiments sit beside the app | `prototype/p1` (127 files), `p2` (617), `p3` (12), `p5` (39), `evidence-lane` (108) |
| Process records swamp the code | 14,209 tracked files: 6,359 `.md`, 1,478 `.txt`, against 3,374 `.ts`/`.tsx`. `product/` alone holds about 8,900 files |
| Agent tooling is in plain view | `.claude/` (41 files: skills named lead, desk, enforcer, qa), `.mergify.yml`, 5,149 merge commits and 19,819 commits since 9 Oct 2026 |

**Word counts in product source** (`api/src`, `web/src`, `engine`, `ports`, `contracts`; whole word, any case):

| Word | Hits | Files | Top locations |
|---|---|---|---|
| sample | 2,090 | 541 | spread everywhere (seed data, "Sample" labels) |
| demo | 807 | 183 | `api/src/demo.ts` (50), `web/src/pages/start.tsx` (44), `web/src/App.tsx` (28) |
| fake | 442 | 148 | `front-office/signing/fake-page.ts`, `calendar/fake-calendar-page.ts`, `client-money/card/fake-pay-page.ts` |
| stand-in | 290 | 131 | `platform/billing/stand-in.ts`, `platform/config/settings.ts`, `platform/identity/*` |
| prototype | 175 | 72 | `api/src/sources.ts`, `demo.ts`, `saved-readings.ts` |
| simulated | 138 | 61 | `api/src/runtime.ts`, `web/src/runtime/cases.tsx`, `web/src/components/frame.tsx` |
| stub | 126 | 25 | `api/src/sources.ts` (26), `api/src/ai.ts` (16) |
| placeholder | 121 | 74 | mostly form-field placeholders (harmless) |
| POC | 1 | 1 | — |
| mock | 0 | 0 | — |

Lines in `web/src` (not comments) carrying a tell word: "Sample" 199, "Demo" 37, "Simulated" 10, "Prototype" 2, "Stand-in" 2.

**Good first impressions that are also true:**
- TODO 1, FIXME 0, HACK 0, XXX 0 across source, deploy and tests.
- No backup or editor leftovers tracked (`.bak`, `.orig`, `.DS_Store`: none).
- Tracked tree 277 MB. Of that, 46 MB is official government PDFs and about 100 MB is records and screenshots. The app is 50 MB.

---

## 2. Architecture — verdict: **Acceptable for a first release, with one Toy-grade hole**

**Size.** `api/src` 98,340 lines in 901 files. `web/src` 53,960 lines in 420 files. `engine` 15,008. `ports` 10,445. `contracts` 3,737. 286 database models in 59 schema files. 965 route handlers.

**Strong:**
- **Module boundaries.** `api/src/platform/` (434 files, about 50 sub-modules), `front-office/` (237), `client-money/` (115), `features/` (289). Schema is one file per area with a named owner (`studio/DEVELOPING.md`). Events are one file per module (`ports/events/`).
- **Ports and adapters.** 46 port files in `studio/ports/` (mail, files, scan, billing, audit, calendar, jobs…). Each has a fake and a real adapter, and both must pass the same contract test (`ports/contracts/*.contract.ts`).
- **Firm walls in the database.** Migrations hold 98 `ENABLE ROW LEVEL SECURITY`, 187 `FORCE ROW LEVEL SECURITY` and 92 `CREATE POLICY` statements across 82 files. Code helper `api/src/platform/firm-scope.ts` (654 lines) answers 404, never 403, for another firm's row. Any crossing must be declared in a `*.bypass.ts` file, and a test refuses undeclared ones.
- **Sign-in on the newer side.** `api/src/platform/identity/port.ts`: Amazon Cognito adapter with two-step sign-in required, plus a local stand-in that the config loader refuses outside a local copy. 347 routes carry `@PermissionKeys(`, 67 `@AnyStaff(`.
- **Config.** `api/src/platform/config/settings.ts`: one typed loader; every secret has a shape check; a live Stripe key is refused outside production; start-up stops naming the missing setting, never its value.
- **Errors.** One filter in `api/src/main.ts` returns `application/problem+json`. Stack traces and database text never reach the browser.
- **Audit trail.** `api/src/platform/audit/` (22 files), a hash chain, and a write-once archive (`deploy/cdk/lib/audit-archive.ts`, S3 Object Lock).

**Weak:**
- **The case side has no real sign-in.** `api/src/core.ts` lines 42-66 hard-code nine "simulated people". 340 route handlers read the caller from an `x-actor` request header. The team's own open findings say so:
  - `product/qa/BUGS.md` QA-622 (Major, open): about 127 routes under `api/runtime` "run as the simulated person sent in `x-actor`".
  - QA-896 (Major, open): `GET /api/runtime/cases/<id>` with only `x-actor: user-O` "answers 200, with no session at all", and firm B reads firm A's case.
  - QA-897 (Major, open): "The case side is not walled at the database on main"; 52 of 184 `firm_id` tables not forced.
  - Only case opening is closed in production (`api/src/runtime.ts:306`). The guard has no environment check on reads.
- **Two architectures in one app.** The older core is 164 files flat in `api/src/` with one 264-line `main.ts` that lists every controller. The newer side self-registers through `features/`. A reviewer will see the seam.
- **Migrations.** 233 migrations in 47 days (about 5 a day). 57 have a `rollback.sql`. Destructive statements are common: `DROP COLUMN` 166, `DROP TABLE` 143, `DELETE FROM` 98 (some `DROP TABLE` are inside rollback files; many `TRUNCATE` hits are `REVOKE TRUNCATE` or guard triggers, which is good). Fine before real data; needs a squash and an expand-then-contract rule before the first real firm.
- **84 `$queryRawUnsafe`/`$executeRawUnsafe` calls in 32 files** (against 825 safe tagged calls). Each needs a read for injection.

---

## 3. Tests — verdict: **Production-grade in volume and discipline; unusual in form**

- **Volume.** `studio/tests/` 206,771 lines in 1,120 code files. `studio/acceptance/` 13,351 lines, 87 acceptance tests. Test code is about 1.2 times product code.
- **Kinds.** 956 `check_*.ts` and 189 `check_*.cjs` suites. 277 create a real PostgreSQL database. 475 mention Playwright (browser). 89 end-to-end journeys in `tests/journeys/j_*.ts`. 190 files of independent tester checks in `tests/qa/`. Accessibility through `@axe-core/playwright`.
- **CI.** 19 workflows in `.github/workflows/`. `ci.yml` (843 lines): guard, static sweeps, sharded suites, type check, regression of every "Works" capability. `nightly.yml`: full set plus a restore drill every night. `walks.yml`, `walks-stripe.yml`, `walks-boldsign.yml`: journeys, including against the vendors' test modes. Every action is pinned to a commit hash.
- **Flaky tests are managed.** `product/tools/flaky.mjs` and `flaky-ledger.tsv`: a suite that passes only on retry twice in 7 days is quarantined with a date; a pass on retry is never silent.
- **Mutation habit.** The PR template requires a line "Mutation: <rule removed> -> <test> fails". Tests carry explicit fail cases (`fails(`, `refused(` helpers).
- **Independent scoring.** `product/qa/CAPABILITIES.md`: 110 Release 1 rows, 98 Works, 11 Partial, 1 Not built, each with the commit tested.

**Weak:**
- **No standard test runner.** No Jest or Vitest in the app. Every suite is a hand-rolled script with its own `ok()` helper. An outsider cannot run "npm test" (there is no `scripts` block in `studio/package.json` at all).
- **No coverage number is recorded.** `c8` is installed and a coverage graph picks suites, but no percentage or threshold is published.
- **No small unit tests beside the code.** Zero `*.test.ts` files in `api/src`, `web/src`, `engine` or `ports`.
- **Open findings.** `product/qa/BUGS.md` holds 337 open rows: 22 Major, the rest Minor (171 are wording and usability). 169 closed.

---

## 4. Security and privacy — verdict: **Acceptable in design; Weak in proof; one open hole (section 2)**

**Present:**
- Dependabot weekly for four package folders and for GitHub Actions (`.github/dependabot.yml`).
- `npm audit --audit-level=high` blocks on the deploy package (`deploy-synth.yml`).
- Secrets in a managed store, proven on staging: `product/qa/CAPABILITIES.md` R1.15, 8 of 8 checks on 6 Dec. No AWS key in GitHub; deploys use one-hour credentials (`deploy/RUNBOOK-deploy.md`).
- Upload virus scan: `ports/scan.ts`, `deploy/cdk/lib/malware-scan.ts` (AWS GuardDuty). Files are not served until clean (R1.66 Works). File-type check (R1.67 Works).
- Log redaction: `api/src/platform/observability/redact.ts`; R1.13 tests that a seeded email, name or passport number never appears in logs.
- Privacy functions built: consent per purpose, one person's data export, erasure, keep periods, data-request and breach registers (R1.28, R1.34, R1.85, R1.86, R1.105).
- Rate-limit or lock-out logic in 27 files. Body-size limits per door (`main.ts`). Signed webhooks read as raw bytes (Stripe, BoldSign).
- Edge response headers policy with nosniff and referrer policy (`deploy/cdk/lib/edge.ts`).

**Missing or weak:**
- **No CodeQL or other code scanner in the workflows.** No secret-scanner workflow (GitHub's built-in settings cannot be seen from the repository).
- **`npm audit` on the app itself is "REPORT ONLY"** (`studio-audit.yml` header: "Main has findings, so nothing here fails a PR").
- **No Content-Security-Policy and no X-Frame-Options at the edge** (`edge.ts:85` says so, because a web form is framed on firms' sites). No web firewall (`service-checks.ts:609` refuses one as "a paid feature").
- **No outside penetration test, no ASVS self-check, no counsel read** (`product/MVP-CHECKLIST.md` C5, C6, C23: Not started).
- **The repository is not yet private-by-default for real data** (`MVP-CHECKLIST.md` C11).
- 85 `console.*` calls in 40 API files sit beside the structured logger.

---

## 5. Operations — verdict: **Acceptable for a first release on staging; production does not exist yet**

- **Infrastructure as code.** `studio/deploy/cdk/` (AWS CDK, ca-central-1): `estate.ts`, `service.ts`, `edge.ts`, `backup.ts`, `observability.ts`, `malware-scan.ts`, `audit-archive.ts`, with 13 test files and 784 lines of self-checks (`service-checks.ts`).
- **Pipeline.** `.github/workflows/deploy.yml`: build once, name the image by digest, migrate, deploy staging, smoke test, automatic roll-back on a failed smoke test. Production waits for a named approver.
- **What is live.** Staging only. `CAPABILITIES.md` R1.1 (Partial): "staging green, smoke 7 PASS 1 SKIP; production skipped". `RUNBOOK-deploy.md`: "Production is optional (3 Dec 2026…: staging alone first)".
- **Runbooks.** Three: `RUNBOOK-deploy.md`, `RUNBOOK-restore.md`, `RUNBOOK-secrets.md`.
- **Backups.** Point-in-time restore and a second-region copy (R1.14 Works). A restore drill runs nightly, but against a local database image, not the cloud one.
- **Monitoring.** One structured logger, health endpoints, metric filters and alarms for 5xx rate, job failures, mail bounces and audit-chain breaks (`deploy/cdk/lib/observability.ts`). No named on-call person (`MVP-CHECKLIST.md` C17).
- **Container.** `studio/Dockerfile`: pinned base image by digest, non-root user. But it runs TypeScript directly with `tsx`, installs dev dependencies, and copies the whole `prototype/` folder (tests and old experiments included) into the image.
- **No load test** (`MVP-CHECKLIST.md` C15).
- **The readiness checklist itself is stale.** `MVP-CHECKLIST.md` section C still says "Not started" for hosting, secrets, virus scan, alerts and backups that `CAPABILITIES.md` now scores as Works. A reviewer reading it will under-rate the product.

---

## 6. Code quality — verdict: **Acceptable for a first release; better than typical on discipline, worse on readability**

- **Typing.** `strict: true` in `studio/api/tsconfig.json`. Type check runs in CI with 16 known errors, all in old test files, and the list may only shrink (`product/tools/typecheck.mjs`).
- **`any` in product source:** 453 (api 176, web 155, engine 115, ports 7, contracts 0). Worst: `api/src/studio.ts` 39, `api/src/main.ts` 37 (request bodies typed `any` on the older routes).
- **`@ts-ignore` / `@ts-expect-error` / `@ts-nocheck`:** 0. `eslint-disable`: 79.
- **Lint.** ESLint recommended plus typescript-eslint plus react-hooks. But `eslint-suppressions.json` parks 3,926 existing violations (2,555 in tests; api 323, web 486, engine 146). 2,326 are `no-explicit-any`; 272 are React hook rules.
- **Input checking.** zod in 280 files; `contracts/` shared by API and web.
- **File size is well controlled.** Only 6 source files exceed 1,000 lines; none exceeds 1,300. 1,388 files are 500 lines or fewer.

Largest 15 source files:

| Lines | File |
|---|---|
| 1,296 | `api/src/studio.ts` |
| 1,177 | `api/src/runtime.ts` |
| 1,165 | `api/src/front-office/booking/service.ts` |
| 1,135 | `web/src/runtime/questionnaire.tsx` |
| 1,038 | `api/src/proposals.ts` |
| 1,026 | `api/src/case-prepare.ts` |
| 996 | `api/src/sources.ts` |
| 952 | `api/src/finder.ts` |
| 829 | `api/src/front-office/retainers/service.ts` |
| 784 | `deploy/cdk/lib/service-checks.ts` |
| 749 | `api/src/case-documents.ts` |
| 686 | `engine/runtime/case.ts` |
| 670 | `web/src/pages/programs.tsx` |
| 656 | `api/src/programs.ts` |
| 656 | `api/src/front-office/booking/consultation-agreement/service.ts` |

- **Readability smells.**
  - Very long lines: 5.7% of API lines and 7.8% of web lines exceed 200 characters; 584 lines exceed 400. Whole route handlers sit on one line in `main.ts`. No Prettier.
  - Comments are 21% of API lines and are written in internal ticket codes (PF-4, QA-621, "Lead 43's ruling on #5518"). They explain why, which is good, but an outsider cannot decode them without `product/GLOSSARY.md`.
  - Record files live inside source folders: `api/src/MODULE.cases.rows/` (43 files), `platform/MODULE.rows/` (141).
- **Dependencies.** Exact pinned versions, lockfile with hashes, current major versions (NestJS 11, Prisma 7, React 19, Vite 8, TypeScript 6, Node 24). Fresh.
- **Duplication.** Three near-identical fake vendor pages (`fake-page.ts`, `fake-calendar-page.ts`, `fake-pay-page.ts`) and two sign-in stacks (`identity/`, `system-identity/`). Not measured with a tool.

---

## 7. Demo and simulation scaffolding in the production path — verdict: **Weak**

| Area | Real | Simulated | Clean switch-off? |
|---|---|---|---|
| Staff sign-in (platform, front office) | Cognito with two-step (`platform/identity/cognito.ts`) | Local stand-in | Yes: refused by config outside local |
| **Staff and client identity on case work and configuration** | **None** | Nine hard-coded people, `x-actor` header (`core.ts`) | **No**: only case opening is closed in production |
| Our own staff console | Cognito option | "Local stand-in sign-in… until our staff's sign-in pages are built" (`web/src/modules/system/contract.ts:42`) | Partly |
| Payments | Stripe SDK, signed webhooks, journey against Stripe test mode (`walks-stripe.yml`) | `billing/stand-in.ts`, `card/fake-pay-page.ts` | Yes: 404 when a key is set or not local |
| E-signature | BoldSign adapter, journey against it (`walks-boldsign.yml`); R1.54 Partial | `signing/fake-page.ts` | Yes, by config |
| Email | Amazon SES adapter | Demo inbox (`platform/messages/demo-inbox.ts`) | Yes: `/api/demo/*` is 404 off local (`demo-off.ts`) |
| File storage and virus scan | S3 and GuardDuty | Local files, EICAR fake | Yes, by config |
| Calendar | Google two-way (R1.43 Works) | `calendar/fake-calendar-page.ts` | Yes |
| AI | One provider, cost-capped, off unless `STUDIO_AI_LIVE=approved` | Saved real runs replayed, labelled | Yes, but the default is off, so the AI is mostly a replay in any demo |
| Government submission | None. Filing is recorded by hand; portal capture is "Parked" (`CAPABILITIES.md` C2.5-C2.11) | — | — |
| Messaging (WhatsApp, connected mailbox) | Not built (R1.52) | — | — |
| Immigration content | Official PDFs with checksums (`official-sources/ircc/`, 87 files) | Most values labelled "Sample"; six sample combinations | Not applicable |

Demo code is separable (`demo*.ts`, `features/demo-*.ts`, `platform/demo-firm/`) and one middleware closes `/api/demo/*`. The simulated people are not separable: 363 references in 84 API files.

`product/STAND-INS.md` lists 19 stand-ins or deferrals honestly. That honesty is a strength, and also a map of what is not real.

---

## 8. Documentation an outsider needs — verdict: **Weak**

- **Root README:** none.
- **Architecture overview:** none for outsiders. The nearest is `studio/DEVELOPING.md` (where code goes) and `.claude/rules/modules/*.md` (written for coding agents).
- **How to run:** `zsh studio/start.sh`, mentioned in `CLAUDE.md` only. `product/ENVIRONMENT.md` exists.
- **API documentation:** no OpenAPI or Swagger for 965 routes. `contracts/` holds typed shapes but nothing is published.
- **Decisions:** plentiful but unusable by an outsider. `product/DECISIONS.md` and `product/decisions/` (30 files) use numbered rows (P-1 to P-900+), not standard decision records. One true ADR exists, in the requirements copy.
- **Operations:** three good runbooks under `studio/deploy/`.
- **Records volume:** `CAPABILITIES.md` is 862 KB in 252 lines. No person will read it; an agent will, and will find the 98 of 110 claim well evidenced.

---

## (a) Overall verdict

**Score: 6 out of 10 (estimate).** As engineering alone, about 7. As packaging, about 3.

This is a serious first build, not a toy. In two months it reached about 180,000 lines of typed product code, 220,000 lines of tests run against a real database and real browsers, database-enforced firm walls on the commercial side, a real cloud staging environment built from code, and an independent tester's score for every capability. That is more test and process discipline than a typical early team shows. It is not production grade today for three reasons: case work and configuration still accept a made-up identity from a request header (the team's own open Major findings QA-622, QA-896 and QA-897); no production environment, penetration test or load test exists; and the repository presents itself as a prototype at every level. A fair reviewer would call it "a strong pre-production release candidate with one blocking security gap and a prototype's wrapper".

**Three strongest proofs of quality an investor's agent will find:**
1. **Firm isolation is enforced by the database, not by hope.** 187 `FORCE ROW LEVEL SECURITY` statements, the declared-bypass rule in `api/src/platform/firm-scope.ts`, and a 1,265-line cross-firm test (`tests/check_csw3_firm_scope.ts`).
2. **Test depth and independent scoring.** 1,145 suites, 89 browser journeys, nightly full runs with a restore drill, flaky-test quarantine, and `product/qa/CAPABILITIES.md` scoring each capability on a named commit.
3. **Real operations as code.** `studio/deploy/cdk/` with self-checks, a digest-pinned deploy with automatic roll-back (`.github/workflows/deploy.yml`), keyless cloud access, and secrets proven in a managed store on staging.

## (b) Toy tells, ranked by damage to the first impression

1. **The app's path:** `ai-workers/problem-1-…/prototype/studio`. The word "prototype" is in every file path an agent prints.
2. **The on-screen badge** "Prototype · demo workspace" and the footer "Simulated people… Not production" (`web/src/App.tsx:93,114`; `pages/sign-in.tsx:31`).
3. **"Simulated people" as the sign-in for case work**: `core.ts`, 340 handlers, and the team's own open findings saying one header reads any firm's case. This is the only tell that is real, not cosmetic.
4. **`SECURITY.md`**: "reference application that runs on sample and test data only".
5. **No root README**; the nearest README is October history about one-pagers.
6. **`package.json`**: name `solution-1-studio-node`, "prototype toolchain", no scripts.
7. **Dead experiments beside the app**: `prototype/p1`, `p2`, `p3`, `p5`, `evidence-lane` (about 900 files).
8. **2,090 "sample", 807 "demo", 442 "fake", 290 "stand-in" hits** in product source, and file names such as `fake-pay-page.ts`.
9. **Process records outnumber code two to one**, with agent skills and "Lead 43's ruling" comments throughout. It reads as a lab notebook.
10. **Stale readiness checklist** (`MVP-CHECKLIST.md` section C) saying "Not started" for things that are built.
11. **No API documentation and no standard test command.**
12. **337 open findings**, 22 Major, in a public-to-the-reviewer file.

## (c) Ranked fix list

Sizes: S is half a day or less, M is two days or less, L is more. All sizes are estimates.

| # | What | Why a reviewer cares | Size | Kind | Parallel, no behaviour change? |
|---|---|---|---|---|---|
| 1 | Put real sign-in on case work and configuration: retire the `x-actor` door outside local copies; close QA-622 and QA-896 | The one finding that turns "not a toy" into "not safe". Any agent that reads `core.ts` will lead with it | L | Real engineering | No |
| 2 | Finish database walls on case-side tables (QA-897, the open CS-W4 work) | Completes the strongest claim (firm isolation) | L | Real engineering | No |
| 3 | Write a root `README.md`: what the product is, architecture in one page, how to run, how to test, where the evidence is | First file every agent opens | S | Packaging | Yes |
| 4 | Move the app out of `ai-workers/…/prototype/studio` to a product path (for example `app/`); rename the package; fix the Dockerfile and workflow paths | Removes "prototype" from every path | M | Packaging (touches CI paths, so needs care) | Yes, but it conflicts with every open PR: do it in a quiet window |
| 5 | Remove or gate the "Prototype · demo workspace" badge and the "Not production" footer by environment | The screen itself says prototype | S | Packaging plus a small code change | Yes |
| 6 | Rewrite `SECURITY.md` scope and `package.json` description | Two sentences that concede the point | S | Packaging | Yes |
| 7 | Move `prototype/p1`, `p2`, `p3`, `p5`, `evidence-lane` out of the tree (git history keeps them) after checking nothing imports them | Dead folders signal a lab | S to M | Packaging | Yes |
| 8 | Move process records (`product/screens`, `qa/reports`, `history`, `.claude/skills`) to a separate records repository or one clearly named folder | Lets the reviewer see code first, not 9,000 record files | M | Packaging | Yes |
| 9 | Rename user-visible "fake", "stand-in" and "simulated" wording to "sandbox" or "test mode"; move fake adapters and demo modules under one `dev-only/` folder excluded from the production image | Makes "can demo code be switched off?" a one-line answer | M | Mostly packaging | Yes for names; the image change needs a deploy test |
| 10 | Refresh `MVP-CHECKLIST.md` section C against `CAPABILITIES.md`, and publish one short production-readiness page with honest gaps | Today's stale page under-sells the build | S | Packaging | Yes |
| 11 | Turn on CodeQL and make `npm audit` blocking on the app; record the result | Named explicitly in most diligence checklists | S to M | Real engineering (light) | Yes |
| 12 | Publish an OpenAPI document from the zod contracts; add `npm test`, `npm run lint`, `npm run typecheck` scripts | Outsiders expect one command and one API reference | M | Real engineering (light) | Yes |
| 13 | Record a coverage percentage in CI and state it in the README | "What is your coverage?" has no answer today | S to M | Real engineering (light) | Yes |
| 14 | Build a compiled production image: no dev dependencies, no tests, no `tsx` at run time | Standard hardening; smaller attack surface | M | Real engineering | Yes until the deploy switch |
| 15 | Stand up the production environment; book the penetration test and one load test; squash migrations before real data | Turns "staging only" into "live"; outside proof beats self-report | L | Real engineering plus outside bookings | Partly |

Items 3, 5, 6, 7 and 10 together are about two days (estimate) and remove most of the cosmetic tells. Items 1 and 2 are the only ones that change the substance of the verdict.

## (d) How much of a full first release does the 110-capability list cover?

**Estimate: about 70 to 75% of the functional scope, and about 50 to 60% of what "live with a paying firm" needs.** Both figures are estimates from reading the row names, not a count against a market standard.

**Reasoning.** The 110 rows cover a wide product: hosting and walls, sign-in and permissions, firm sign-up and billing, leads and booking, retainers and e-signature, client invoices and trust accounting, cases, per-person checklists, form filling, readiness checks, audit, privacy registers, and an internal console. That is the breadth of a practice-management product plus the configurator. 98 are scored Works.

**Plainly missing or thin:**
- **Real identity on case work** (section 2). Until fixed, the case-side rows work only for trusted users.
- **A production environment.** Staging only.
- **Filing with the government.** The product prepares and records; a person files by hand. Online-portal filling is parked.
- **Verified immigration content at breadth.** Six sample combinations; most values are labelled Sample; no immigration expert or counsel has signed off (`AGENTS.md` rule 4).
- **Client messaging beyond email.** WhatsApp and connected mailbox are not built (R1.52); Outlook calendar is later.
- **Corporate and employer work** is Partial (R1.98).
- **Held or optional rows outside the 110:** custom roles, French and Quebec tax, full-text search, reading text from scans, outgoing webhooks and API keys, ordinary PDF form filling, pay when booking, card payment into trust (`product/design/release-2-scope-draft-2026-12-05.md` sections A and B).
- **Outside proof:** penetration test, load test, counsel and accountant reviews, named on-call and privacy officer.
- **No mobile app, no single sign-on for firms, no data import from competing products beyond contacts.** These may be fair to leave out of a first release, but a reviewer will ask.
