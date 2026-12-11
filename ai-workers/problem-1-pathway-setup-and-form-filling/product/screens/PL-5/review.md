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

---

# Round 2 (diff only)

Head `65193f79458145c2057546325ec80969630f35c2`. Read only `git diff ee8e9acc39..65193f7945` (REVIEW.md §6, P-277): commits 750b996d43, 2f34d9ff71, d33b4f564b, 98d92780c0, bd64a1eb8a, 65193f7945. Nothing outside that diff is raised.

**Summary: 0 Important, 2 Nit, 0 Pre-existing.** Every round-1 Important is fixed.

## What I ran
* My copy `rev2_pl5` on :4595 (never :4400 or :4598). AI_LIVE off, PLATFORM_IDENTITY=local. US$0. Stopped afterwards; database and files removed.
* `check_pl5_trust_extras.ts` with no port: 21/0. With port 4595: 27/0.
* `check_ir8_trust_browser.ts 4595 xr_studio_rev2_pl5`: 40/40. No page error.
* QA-53's `routes()` logic (`check_forms_qa53.ts:36-53`), copied into a scratch script and run on `security-txt.ts`:
  * as committed: `/.well-known/security.txt open`;
  * with the `@OpenRead` removed: `… null`, so the check would see an unreviewed route and fail;
  * with `get()` moved to its own line: the route is not listed at all (line 43 treats it as a controller mark). This confirms the builder's reason for the one-line form.
* `curl /.well-known/security.txt`: 200 `text/plain; charset=utf-8`, with the `# Sample contact …` line above `Contact:`.
* My own Playwright walk at 1024, 375 and 1440 px:
  * /pricing → /trust in 385 ms;
  * keyboard Enter on "Read the security overview" lands at scrollY 0;
  * both dates are named;
  * printed to A4 after scrolling 700 px: two clean pages, the header only at the top of page 1, the security.txt address printed in full;
  * the "Data location" label is visible at 375 and 1440 px;
  * no sideways scroll, no console or page error.
* Not run: `check_forms_qa53` itself, which needs the Mac's psql path (`check_forms_qa53.ts:32`). The builder reports 53/53 on bd64a1eb8a. My scratch run of its scan logic is the evidence here.

## Round-1 findings
* **I1, fixed.**
  * The mark is now first, and the route is on one line (`api/src/platform/trust/security-txt.ts:15`).
  * The route is in `REVIEWED` with its reason (`tests/check_forms_qa53.ts:59`).
  * The scan reads it as `open`, and dropping the mark makes it `null` (see above).
* **I2, fixed.**
  * The scan now reads quoted `PLATFORM_`/`STUDIO_`/`APP_` names in `api/src` (`tests/check_pl5_trust_extras.ts:230`). It also reads `PLATFORM_`/`STUDIO_` words in `deploy/cdk/lib` (`:232,238`).
  * The archive and KMS keys are on the AWS entry (`api/src/platform/trust/subprocessors.ts:19-21`).
  * Two new mutation lines go through `keysIn()`, so they test the scan itself, not only the comparison:
    * a named list read with `env[n]` (`check_pl5_trust_extras.ts:246-248`);
    * a key only the deploy sets (`:249-250`).
  * A positive line proves the real keys are now seen (`:251`).
  * I checked the deploy's other container keys by hand (`AWS_REGION`, `DATABASE_URL`, `APP_DATABASE_URL`, `DATABASE_OWNER_URL`). The API reads each of them too, so none is missed today (see N4).
* **I3, fixed.** Google's purpose and its "when" line now name Gmail (`subprocessors.ts:33-34`). Question 3 in the PR body is corrected.
* **I4, fixed.**
  * When `SUPPORT_INBOX` is unset, the file says "Sample contact … not monitored" (`subprocessors.ts:80`).
  * Two lines test it:
    * a pure pass/fail line (`check_pl5_trust_extras.ts:259-261`);
    * a served-file line (`:269`).
* **N1:** left as PR question 4. Accepted, since it is a Nit.
* **N2:** the comment is fixed (`subprocessors.ts:120-123`). N4 covers its remaining overstatement.
* **P1, P2:** Pre-existing. P1 is PR question 5; P2 is app-wide. They are not raised again.
* **Breaker fixes in the diff, checked:**
  * M3 (print): passes in the browser check, and my own scrolled PDF is clean.
  * m1 (open at top), m2 (address printed), m3 (both dates), m5 (visible label): each seen in my walk.

## New findings (in the diff)
### Nit
* **N3. Two reads of one setting. Bug class: inconsistent setting read.** `api/src/platform/trust/security-txt.ts:15`.
  * The Sample flag tests `!process.env.SUPPORT_INBOX?.trim()`, while the contact comes from `SUPPORT_INBOX()` (`support/support.ts:37`, `??`).
  * So a blank or whitespace `SUPPORT_INBOX` publishes `Contact: mailto:` with no address, under the Sample line.
  * Fix: compute both from one trimmed read, and fall back to the Sample address when it is empty.
* **N4. The comment says more than the deploy scan reads. Bug class: comment overstates check.**
  * `subprocessors.ts:120-123` says the scan reads "every such name the deploy sets", where "such" includes `APP_`.
  * But `DEPLOY_WORD` (`tests/check_pl5_trust_extras.ts:232`) reads only `PLATFORM_`/`STUDIO_`. A key without those prefixes that only the deploy sets would not be seen.
  * Fix: make the comment match what the scan reads, or add `APP_` to `DEPLOY_WORD`.

## Questions (left out, for the tech lead; not findings)
* QA-53's controller-mark test (`check_forms_qa53.ts:43`, `/^@OpenRead\(.*\)$/`) quietly drops a route when that route's decorators sit on a line that starts with `@OpenRead(` and ends in `)`. Nothing fails; the route is simply missing from the scan.
  * This PR avoided the problem with the one-line form, which treats the symptom, not the scan.
  * The code is outside this diff, so this is not a finding. It is a candidate X-row: make the scan list such a route, or fail on it.

## Done when (changed lines only)
* The vendor-key check fails for an unlisted key read the house's way: **now met**. The mutations at `:246-250` go through the scan.
* The Sample contact is labelled (AGENTS.md rule 4): **met**.

## Journey test
`journey-test-reviewer-2026-12-11.md`, Round 2 section: **9.5/10, pass**.

**Verdict: Approve.** No open Important. N3 and N4 are Nits and do not block.

Reviewer: Approve 65193f79458145c2057546325ec80969630f35c2

---

# Fresh reviewer (round 3)

Head `15f46c1f4ee929f3bc38af1a49117699ec6b1d4b`. This is a whole-head review of `git diff 067b82831f..15f46c1f4e` (REVIEW.md §6: a fresh reviewer after the two-round limit). I had no part in rounds 1 or 2. I treat the PR as risky because it adds an open route (§5).

**Summary: 0 Important, 2 Nit, 1 Pre-existing.** Findings from earlier rounds are referred to by number, not repeated.

## What I ran
* My copy `fresh_pl5` on :4594 (never :4400 or :4598), with AI_LIVE off and PLATFORM_IDENTITY=local. US$0. Stopped afterwards.
* `check_pl5_trust_extras.ts 4594`: 29/29.
* `check_pffp_pdf.ts`: 41/41. The live converter line is NOT RUN, as designed.
* `check_ir8_trust_browser.ts 4594 xr_studio_fresh_pl5`: 40/40.
* A scratch copy of the vendor scan, run once with the old VENDOR_WORDS (plus GOTENBERG and PDF) and once with the new ones over `api/src` and `deploy/cdk/lib`.
* `curl` against the copy (results below).
* My own Playwright walk (journey report, round 3 section).
* Not run: `check_forms_qa53` (it needs the Mac's psql path). The route's REVIEWED line is unchanged since round 2, which verified the scan logic. The builder reports 53/53 on this head.

## Look-hard points
* **Removing the converter from the scan.** The vendor check does not get weaker for any outside company.
  * Dropping GOTENBERG and PDF changes exactly two keys: `DOCUMENT_PDF` and `GOTENBERG_URL`. Both belong to the converter.
  * No other key the API reads, or the deploy sets, moves from flagged to unflagged. The full list of keys that carry no vendor word is ours (settings, timers, folders, the local stand-ins).
  * The converter is open-source software run in our own container. Nothing wires it in an app file or the deploy today (`check_pffp_pdf` C4; `api/src/front-office/render/gotenberg.ts:94-101`). It is no subprocessor, so leaving it off the public list is honest.
  * Compared with main there is no regression: the whole check is new in this PR. The fix goes to the root cause (the converter's names do not belong in `subprocessors.ts`), not the symptom. See N5 for what was lost inside this PR.
* **Contact logic.** `securityContact` (`subprocessors.ts:75-78`) reads the inbox once and trims it.
  * A blank or whitespace inbox gives the Sample address and marks it as a Sample. Round 2's N3 is fixed.
  * A pass line and a fail line test it (`check_pl5_trust_extras.ts:104-107`).
  * The served file shows the Sample line above `Contact:`.
  * `SUPPORT_INBOX_SAMPLE` is additive, and `SUPPORT_INBOX()` behaves as before.
  * N4's comment is fixed (`subprocessors.ts:52-54`).
* **Honest public claims**, checked on the served page, at 375 px and in the A4 PDF:
  * SOC 2 reads "planned, not started… We make no certification claim".
  * Every location other than AWS reads "Not confirmed yet".
  * The AWS regions match `deploy/cdk/lib/checks.ts:18` and `backup.ts:17`.
  * Anthropic reads "Off today".
  * The Microsoft mailbox and calendar are not bound (`features/platform-mailbox.ts:40-44`; `front-office/calendar/adapter.ts:8`), so leaving them off the list is correct.
  * Every new card and security.txt carry "Unconfirmed: no counsel."
* **The open route and the catch-all.** `curl` results:

  | Request | Answer |
  |---|---|
  | `/.well-known/security.txt` | 200 text/plain |
  | `/.well-known/nothing` | 404 problem+json |
  | `/.well-known/../api/session` (`--path-as-is`) | 404 |
  | `/.well-known/%2e%2e/index.html` | the web root's own index.html, from the static server; no escape from the root |
  | `/.Well-Known/security.txt` | the web app's page (the catch-all regex is case-sensitive); harmless |

  * The file holds fixed text plus an operator-set address and origin. It has no firm, person or database read.
  * The catch-all change frees only `/.well-known/`. No static file or other route lives there.
  * A Bearer header still gets 403: that is P1, not repeated.

## Findings
### Nit
* **N5. The converter exemption moved from the list to the word list. Bug class: heuristic narrowed.** `api/src/platform/trust/subprocessors.ts:41-43,55-57`.
  * Dropping "PDF" from VENDOR_WORDS means that an outside PDF service read later as `PLATFORM_PDF_API_KEY` would not be flagged.
  * C4 walks only `api/src`, `web` and `start.sh` (`check_pffp_pdf.ts:156`).
  * Fix: keep GOTENBERG and PDF in the word list, and exempt the two converter keys in `tests/check_pl5_trust_extras.ts`, which C4 does not read.
* **N6. Comments sit on the wrong declarations. Bug class: misplaced doc comment.**
  * `subprocessors.ts:62`: "Unset SUPPORT_INBOX…" sits above `policyPath`.
  * `subprocessors.ts:72`: "The file's text for a given moment" sits above `securityContact`, not `securityTxt`.
  * Fix: move each comment to its own declaration.

### Pre-existing
* **P3. The support inbox is read untrimmed for support mail. Bug class: inconsistent setting read.** `api/src/platform/support/support.ts:39,181`.
  * `SUPPORT_INBOX()` (`??`, untrimmed) still sends support-ticket mail to a blank or padded value. security.txt now trims the same setting.
  * The behaviour is unchanged by this diff. Log it with question 1.

## Questions (left out, for the tech lead; not findings)
* PR questions 1-6 stand.
* `/.Well-Known/…` in other letter cases gets the web app's page, not the API's. RFC 9116 asks only for the lowercase path, so no row is needed unless the tech lead wants one.

## Journey test
`journey-test-reviewer-2026-12-11.md`, Round 3 section: **9.5/10, pass**.

**Verdict: Approve.** No open Important. N5 and N6 are Nits; P3 is for a later row.

Fresh reviewer: Approve 15f46c1f4ee929f3bc38af1a49117699ec6b1d4b
