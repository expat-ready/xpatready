# PL-5 Trust page extras: independent review (round 1)

This is round 1 of R1.80 (the compressed-plan item), row PL-5. Head `ee8e9acc399d5d0599c7c03203833fb7a9fb56cc` on `claude/fervent-maxwell-fjcxsh`. Base `067b82831f`, read as `git diff 067b82831f..ee8e9acc39`. I did not build it.

There is no `screens/PL-5/concept.md`, so the row's spec (`task-spec.py PL-5`) and the PR body serve as "what gets built". The PR adds a new route open to anyone, next to the shared read guard (`core.ts`). I treat it as risky (permissions, REVIEW.md §5).

My copy `rev_pl5` ran on :4597 (never :4400 or :4598), with AI_LIVE off. It cost US$0 and was stopped afterwards.

Note: the branch moved to `d33b4f564b` (3 commits) while I reviewed. My runtime runs therefore served the newer code. Every finding below is judged on `ee8e9acc39` from `git show`. The newer commits are round 2's diff. Where a finding looks touched by them, I say so; I did not judge them.

**Summary: 4 Important, 2 Nit, 2 Pre-existing.** Verdict: Ship after fixes.

## What I ran
* `check_pl5_trust_extras.ts 4597`: 24/0, on d33b4f, which adds 2 checks.
* `check_ir8_trust_browser.ts 4597 xr_studio_rev_pl5`: 40/0, also on d33b4f.
* `tsc -p web`: clean.
* My own Playwright walk, at 1440, 1024, 512@2x (200 %) and 400 px: visitor from /pricing → /trust → keyboard to "Read the security overview" → Enter → /trust/security → print to PDF. No sideways scroll and no console or page error. /trust loads in about 0.4 s. /trust and /trust/security send no `/api` request; /pricing's own `/api/public/plans` is the only one.
* `curl`:
  * `/.well-known/security.txt`: 200 `text/plain; charset=utf-8`; HEAD 200; POST 404.
  * `/.well-known/nothing`: 404 problem+json, never index.html.
* Code reads: the ConfigReadGuard (`api/src/core.ts:86-108`), QA-53's open-route scan (`tests/check_forms_qa53.ts`), the CDK container environment (`deploy/cdk/lib/service.ts`), the edge stack (`deploy/cdk/lib/edge.ts`: everything goes to the load balancer, so `/.well-known/` reaches the API) and the mailbox wiring (`api/src/features/platform-mailbox.ts`).

## Findings
### Important
**I1. The new open route is not on QA-53's reviewed list, and that check's scan cannot see the open mark. Bug class: open route unreviewed (deny-by-default check broken).**
* Where: `api/src/platform/trust/security-txt.ts:32` puts `@Get("security.txt")` before `@OpenRead(...)`.
* QA-53's route scan (`tests/check_forms_qa53.ts:47`, the house rule noted at `api/src/platform/branding/routes.ts:65`) reads only `@OpenRead(...) @Get(...)` in that order. I ran its regex on the file: it reports the route with no mark.
* So `/.well-known/security.txt` lands in `guarded` (`check_forms_qa53.ts:164`) and is asked by nobody, expecting 401. It answers 200, so the check goes red.
* Even with the order fixed, the route is missing from `REVIEWED` (`:55`), and "a new exception fails here until reviewed" (`:160`).
* Fix:
  * write `@OpenRead("…") @Get("security.txt")`;
  * add `"/.well-known/security.txt": "open"` to `REVIEWED`, with its reason (RFC 9116: a fixed text with no firm or person data);
  * run `check_forms_qa53` on a copy.
* Still open at d33b4f (`security-txt.ts` keeps the same order).

**I2. The vendor-key check misses keys the app and the deploy really set, so its Done-when line ("reads every vendor key the app's settings and env list name") is not proven. Bug class: test proves nothing (incomplete scan).**
* Where: `tests/check_pl5_trust_extras.ts:30` (`ENV_READ`) sees only `process.env.X`, `env.X` and `env["X"]`.
* The house's own pattern for reading environment keys is a named list plus `env[n]`. Two examples: `ARCHIVE_SETTINGS` in `audit/write-once/s3.ts:30,149`, and `FILES_SETTINGS` in `files/choose.ts:68-69`.
* `deploy/cdk/lib/service.ts:305,334` sets `PLATFORM_AUDIT_ARCHIVE_BUCKET`, `_REGION`, `_KEEP_DAYS` and `PLATFORM_FILES_KMS_KEY_ID` on the hosted container. None of them is in `SUBPROCESSORS`, `OWN_KEYS` or the scan. `vendorish()` (`:33`) would not flag the archive keys even if it saw them: there is no S3 or AWS word in their names.
* The mutations (`:47-51`) pass planted names straight into `unlisted()`, so they prove the comparison, not the scan.
* What this means: a new vendor read the house's usual way (say `const TWILIO_SETTINGS = ["PLATFORM_TWILIO_SID"]`) passes with no subprocessor entry.
* Fix:
  * also read every quoted `PLATFORM_*` / `STUDIO_*` literal in `api/src`, and the container environment keys in `deploy/cdk/lib/service.ts`;
  * require each to be listed or in `OWN_KEYS`, and put the four AWS keys on the `aws` entry;
  * add a mutation that plants a file reading a key through a named list, not through the function's arguments.

**I3. Wrong public claim: the Google entry omits the Gmail mailbox. Bug class: incomplete disclosure.**
* Where: `api/src/platform/trust/subprocessors.ts:32-33` says "Calendar connections / When a staff member connects a Google calendar".
* The same `PLATFORM_GOOGLE_CLIENT_ID` and `_SECRET` (set in the deploy, `service.ts`) bind `GmailMailbox` (`features/platform-mailbox.ts:2,40-43`), which syncs and stores a firm's client email.
* The PR body's question 3 ("no setting … turns [Gmail] on") is wrong.
* Fix: name Gmail in the purpose and the "when" line, and correct question 3.
* The breaker raised the same issue (`break-report.md` M1). d33b4f appears to change it: the served page now reads "Calendar and Gmail connections". I did not review that change.

**I4. Unlabelled Sample value in a public security file. Bug class: Sample not labelled (AGENTS.md rule 4).**
* Where: `security-txt.ts:20,33` publishes `Contact: mailto:` plus `SUPPORT_INBOX()`. That falls back to `support@expatready.example.com` (`support/support.ts:37`).
* `SUPPORT_INBOX` is set nowhere in `deploy/cdk`. So staging and production would publish an unreachable address under "Report a suspected vulnerability here", with nothing saying it is a Sample.
* Fix: when the inbox is unset, write a `# Sample contact …` comment line, and test it.
* The breaker raised the same issue (M2). d33b4f appears to add the comment line, which I saw served. I did not review it.

### Nit
* **N1. Expires never goes stale. Bug class: spec intent lost.** `subprocessors.ts:62`; `security-txt.ts:17`.
  * Expires is "now + 180 days" on every request, so the field can never mark the file as abandoned (RFC 9116 §2.5.5's purpose).
  * Fix: a dated constant, reviewed with `SUBPROCESSORS_AS_OF`, and a check that fails within 30 days of it.
* **N2. Comment says the scan covers all keys. Bug class: comment overstates check.** `subprocessors.ts:50-51` says "the check reads every environment key the API names". See I2: fix the comment along with the scan.

### Pre-existing
* **P1. A stray Bearer header gets 403 on an open read. Bug class: guard order.** `core.ts:101`.
  * Any `Authorization: Bearer` header on an open read outside `/api/link/` is refused 403 "link-only" before the open-read check runs (breaker m4).
  * Log it for a later row. The guard is not in this diff.
* **P2. Focus is left on `<body>` after a client-side navigation. Bug class: focus not managed.**
  * Seen on /trust → /trust/security in my keyboard walk, at every width. This is app-wide router behaviour.

## Done when, line by line
* Vendor-key check fails for an unlisted key: partly. It fails for a key passed in by hand, not for a key the scan misses (I2).
* security.txt 200 text/plain, with Contact and Expires under a year: met (curl; check 2).
* Card, SOC 2 line with its date, overview link, browser check and axe clean: met (40/0, and my walk).
* Claims scan passes: per the builder, `check_ir8_trust_claims` 10/10. I did not re-run it.
* Every legal line reads "Unconfirmed: no counsel": met. Each new card has `data-trust-counsel`, and security.txt carries the comment line.
* Honesty:
  * the SOC 2 line makes no claim;
  * the AWS regions match `deploy/cdk` (home ca-central-1, `checks.ts:18`; the backup copy in ca-west-1, `backup.ts:17`);
  * other vendors read "Not confirmed yet";
  * I found no team-document wording (P-1000, the decision on the public repository and the name-free requirements copy).
* BR-8 (no `/api` request from the public pages): met.
* Web catch-all: `(?!api\/|\.well-known\/)` opens nothing else. Other `/.well-known/` paths give a 404 problem; no static file or other route lives there; CloudFront sends all paths to the load balancer.

## D1–D20 (one line each)
* D1 fit: partly (I3).
* D2 data: N/A, nothing written.
* D3 reuse: met, one list read by the page, the overview and the check.
* D4 rules: N/A.
* D5 stability: met.
* D6 governance: partly (I1, I2).
* D7 AI: N/A.
* D8 orientation: met (breadcrumb Trust › Security overview).
* D9 flow: met.
* D10 language: met. "Subprocessors" is explained in its first line.
* D11 state: met.
* D12 visual: met (screenshot at 1024).
* D13 accessibility: met (axe 0 at 375/400/1024/1440/512@2x, keyboard path), apart from P2.
* D14 team look: met.
* D15 speed: met (about 0.4 s).
* D16 testability: partly (I2).
* D17, D20: simulated only.
* D18 provenance: met (dates, counsel lines).
* D19 closure: met (Pricing → Trust → overview → back).

## Scorecard (EXPERIENCE §6)
N/A as a whole: these are public, non-case pages. In spirit: BIC-18 is met (states), BIC-20 is met (keyboard, axe AA, widths).

## Could not check
* Printing on ee8e9acc39 itself. Breaker M3 reports the sticky header printing over content. My copy ran d33b4f, where the browser check says this is fixed.
* `graph.mjs` (it rewrites `GRAPH.md`, and I write only this file and the journey report).
* `tsc -p api` ran out of memory here; CI covers it.
* `check_forms_qa53` itself: it needs the Mac's psql path. I1 rests on its regex, which I ran on the file.

## Journey test
`journey-test-reviewer-2026-12-11.md`: **8.5/10, pass**.

**Verdict: Block** (REVIEW.md §4 word: Changes). Fix list: I1, I2, I3, I4. Each needs a failing test first. Round 2 is diff only, from `ee8e9acc39`.

Reviewer: Changes ee8e9acc399d5d0599c7c03203833fb7a9fb56cc
