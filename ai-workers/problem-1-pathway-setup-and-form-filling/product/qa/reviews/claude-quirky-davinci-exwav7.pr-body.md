Title: runtime: R1.21 SA4-TAXNUM — a firm's GST/HST and QST numbers, and both parties' details on our invoice

**Migration.** Schema: new table `platform_firm_tax` (`prisma/schema/platform-firm-tax.prisma`, migration `prisma/migrations/20261211120000_shared__sa4_taxnum/`, stamped after SA1-COUNTRY's `20261211053000`, merged 11 Dec 06:18 UTC) and one Prisma back-relation line in `prisma/schema/platform.prisma` (`tax`, no column). The migration folder was cut on the newest main once #6422 merged (the tech lead's migration order); the tech lead reads the migration diff before the merge (money and migration). No shared contract changed (`contracts/` untouched).

Fixes QA-1068 (GJ2). Item: R1.21 (our own invoices with sales tax). Row SA4-TAXNUM (CR-604; SA-4-60, -61).

## Explainer
What changed: a Canadian firm's Owner can now record the firm's GST/HST number (and, with a Quebec business address, its QST number), or declare the firm is not registered, on Plan and billing (`/settings/billing`, new "Sales tax numbers" section). The number is format-checked only (no registry look-up). An Admin sees the numbers but cannot change them; a firm outside Canada is not asked. Each change writes one audit line with before and after. Every invoice the billing stand-in issues now shows both parties' details: our legal name, address, GST/HST and QST numbers, its number and date, the firm's legal name, address and numbers (or "not registered"), plan and period, price, discount, each tax, the total and payment terms. The firm's numbers are copied when the invoice is issued, so a change applies from the next invoice.
Why: QA-1068 (GJ2): our invoice carried only our own tax number; the row asks for the firm's number in the right format on every invoice.
Official values (AGENTS rule 4, P-170): the GST/HST format comes from the CRA's own page, cited with page, quote and date in the proposed `compliance-trace.md` row SA4-TX1 (Official; text below). canada.ca gives no QST format, so the QST check is **Sample** (proposed SA4-TX2 and `ASSUMPTIONS.md` C13, below) and the screen says "Sample format". Our legal name, address, QST number and payment terms ("due on receipt") on the invoice are Sample, labelled so. What an invoice must carry: **Unconfirmed: no counsel.**
What could break: the billing read (`GET /api/platform/billing`) gains a `taxNumbers` field (older web code ignores it); the stand-in invoice page has more lines (its title, our GST/HST line and the tax rows are unchanged; the r121 checks pass unchanged).

## Plan
1. Table `platform_firm_tax` (one row per firm; formats checked by the database; PF-12 wall: forced policy, firm first). A first try added three columns to `platform_firm`; check_pf3_platform_schema and check_pf12_walls build databases that stop before later migrations, and the Prisma client then reads a column that is not there, so any new `platform_firm` column breaks them. A table of its own keeps them green (done).
2. `api/src/platform/billing/tax-numbers.ts`: formats, the rules, the view, the Owner-only save with its audit line; route `PUT /api/platform/billing/tax-numbers` (`@HoldOpen`, `agent/subscription:cancel`) on the existing billing controller; `GET billing` adds `taxNumbers` (done).
3. `stand-in.ts`: the invoice's SA-4-61 lines; the firm's numbers read with the firm (`include: { tax: true }`) and copied at issue (done).
4. Web: `saas/tax-numbers-section.tsx` under Business address; `billing-contract.ts` shapes and words (done).
5. Records: compliance-trace (3 rows) and ASSUMPTIONS C13 proposed below (the tech lead's files; P-314 refuses a lane's edit), concept addendum `screens/PF-5s/concept-sa4-taxnum.md`, module-card row file, `qa/built/R1.21.md` (done).
6. Cut the migration folder once SA1-COUNTRY merges (rename the stamp after SA1-COUNTRY's), re-run the pack, reviewer, label.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* `tests/check_sa4_taxnum.ts` exits 0 with a pass and a fail each: Ontario firm saves a well-formed number (stored, one audit line); malformed → 422 naming the format; Quebec without QST → 422 unless "not registered"; outside Canada not asked (409); a change applies from the next invoice only; the stand-in invoice holds every SA-4-61 item, each asserted by text, our numbers from settings and the firm's; Admin not Owner → 403. **28/28, exit 0** (fresh isolated copy; 26 at first, +2 from the review round below).
* `tests/check_sa4_taxnum_browser.ts`: the section by keyboard, axe-core, 1440 and 390 px. **14/14, exit 0** (green on the last 2 runs at this head; 3 more before the last web change).
* Walk j_21 and `tests/check_pf5_signup_billing.ts` pass unchanged: **j_21 17/17 exit 0; pf5_signup_billing 107/0 exit 0.** `tests/check_r121_*` unchanged: **invoice_tax 28/28, invoice_number 15/15, exit 0.**

Mutation: not run. The fail cases that should turn red if a rule is removed: the wrong-value list (8 and 10 digits, RP/RC, no reference, a QST in the GST/HST form); "a Quebec firm without a QST number is 422"; "a change applies from the next invoice only" (the copy at issue). The reviewer may run one.

## Checks and results (this copy, head before the migration cut)
* `tsx studio/tests/check_sa4_taxnum.ts 4731 xr_studio_sa4tax` (isolated, `PLATFORM_GST_HST_NUMBER=987654321RT0001`): 26/26, exit 0.
* `tsx studio/tests/check_sa4_taxnum_browser.ts 4732 xr_studio_sa4taxb`: 14/14, exit 0.
* `journeys/j_21.ts j21 4421`: 17/17, exit 0. `check_r121_invoice_tax.ts`: 28/28. `check_r121_invoice_number.ts`: 15/15. `check_pf5_signup_billing.ts`: 107/0. `check_pf5s2_billing_browser.ts`: 55/55. `check_pf12_walls.ts`: 111/0. `check_pf3_platform_schema.ts`: 75/0. All exit 0.
* `run-suites.sh --changed` selects ALL (schema change): the suites of the touched files were run by their usage lines (above); the PR's GitHub check runs the rest.
* `graph.mjs --check` exit 0; `count-any.mjs --against origin/main` 413 = 413, exit 0; eslint on the changed files exit 0; `tsc` (web and api) clean for the changed files (main's own two errors in `tests/check_p2_guard.ts` are unrelated).
* `prisma migrate diff` from the migrated database to the schema: empty.
* Duplicate check: read origin/main 894b777a6 (11 Dec); searched `BACKLOG*.md`, open PRs (#6416 records the focus line only; #6103 screens-pl3b-names edits the billing page's words, not this section), `main`'s code (`grep -rni "gst" api/src/platform/settings prisma/schema/platform*.prisma`: none for a firm's number), `qa/BUGS.md` (QA-1068 is this row); none.
* Docs read: none (no new library API: Prisma `upsert`/`include`, zod and React as already used here).
* Walk at 1440 px: the browser check walks the Owner's journey from Plan and billing (address first) to the saved numbers; screenshots in `product/screens/PF-5s/screenshots-sa4-taxnum/` (git-ignored, on this copy).

## On the demo
After the merge, at :4400 sign in as a Sample firm's Owner, open Plan and billing: "Sales tax numbers" under Business address. Add `123456789 RT 0001` (try `12345678 RT 0001` first to see the refusal). On a copy with no Stripe key, issue the stand-in invoice and open it: both parties' details are listed.

## Cost and context
US$0 (no Stripe call, live AI off). Context share: one lane session.

## Questions for the tech lead (answered by Lead 98 on this PR, 09:4x IST)
1. Migration (answered; done 12:0x IST, the folder is in this PR): held until SA1-COUNTRY's migration merged; then re-stamp after it, run the pack on a fresh copy, then the reviewer; the tech lead reads the migration diff before the merge (migration and money).
2. Super Admin change: follow-up row **SA4-TAXNUM-SA** (S, system console), added by the tech lead in the next records batch.
3. Card step: stays a prompt ("Needed before your first invoice" and the warning), never a block.
4. QST format: stays Sample.
5. Concept addendum `screens/PF-5s/concept-sa4-taxnum.md`: approved, provided the fresh reviewer challenges it against the built section.
6. Records: the compliance-trace and ASSUMPTIONS rows below are proposed for the tech lead to add.

## Hand-over (11:3x IST; steps 1-4 done at 12:0x IST, see Status)
(runtime lane, SA4-TAXNUM, R1.21; 92% weekly usage, 11 Dec 11:3x IST)
* Branch `claude/quirky-davinci-exwav7`, head `d406f82ca167847cd3056f9c3353e853093132ba`. Draft. Checks on that head are green; no merge conflict.
* **Done:**
  * The firm's numbers live in a new walled table, `platform_firm_tax` (`prisma/schema/platform-firm-tax.prisma`). `platform.prisma` gains only the back-relation line `tax`.
  * Owner-only `PUT /api/platform/billing/tax-numbers`. `GET billing` adds `taxNumbers`.
  * The stand-in invoice prints the SA-4-61 list, with the firm's numbers copied at issue.
  * The "Sales tax numbers" section on Plan and billing.
  * The concept addendum, the module-card row file and `qa/built/R1.21.md`.
  * Proposed compliance-trace and ASSUMPTIONS rows are in the PR body (the tech lead's files).
  * Pack on isolated copies, before the migration cut: check_sa4_taxnum 26/26, check_sa4_taxnum_browser 14/14, j_21 17/17, pf5_signup_billing 107/0, r121 tax 28/28 + number 15/15, pf5s2 55/55, pf12_walls 111/0, pf3 75/0.
* **Not done:**
  * The migration folder is not committed (the tech lead's order: SA1-COUNTRY first). #6422 is in the merge queue, not merged at 11:3x IST.
  * The SQL is in the PR body, word for word, under "Migration SQL". `rollback.sql` is `DROP TABLE IF EXISTS "platform_firm_tax";`.
  * No reviewer yet.
* **Next step, for whoever resumes:**
  1. When #6422 merges, merge the newest `origin/main` into the branch.
  2. Create `prisma/migrations/20261211120000_shared__sa4_taxnum/` from the PR body's SQL, with `rollback.sql`. The stamp already falls after SA1's `20261211053000`.
  3. Commit, push, and post here that the migration diff is ready for the Lead's read.
  4. Run the pack on a fresh isolated copy. Usage lines are in each test's header.
  5. Launch a fresh reviewer on the exact head, challenging the concept addendum against the built section. Post the `Reviewer:` line, then ready and label.
  6. Follow-up row SA4-TAXNUM-SA: the tech lead adds it.

## Follow-ups
* SA4-TAXNUM-SA: our Super Admin changes a firm's tax numbers from the system console (a named bypass use, audited), per the row's "the Owner and our Super Admin can change it later".

## Status
11 Dec 12:0x IST: #6422 (SA1-COUNTRY) merged; `origin/main` merged into this branch (no conflict); migration folder cut. The pack on fresh isolated copies built from the merged branch, all exit 0: check_sa4_taxnum 26/26, check_sa4_taxnum_browser 14/14, check_r121_invoice_tax 28/28, check_r121_invoice_number 15/15, check_pf12_walls 111/0, check_pf3_platform_schema 75/0 (the migration applies to an empty database, migrate diff empty), j_21 17/17, check_pf5_signup_billing 107/0, check_pf5s2_billing_browser 55/55. graph.mjs --check exit 0; count-any exit 0. Next: the tech lead's migration diff read; the fresh reviewer on the exact head, diff-only since the earlier head plus the concept addendum challenge.


11 Dec 12:2x IST, review round 1 on 230e19d0e8: Reviewer Changes (1 Important, 3 Nit, 2 pre-existing), Breaker Changes (1 Important, 1 Nit); reports `product/screens/PF-5s/review-sa4-taxnum.md`, `break-report-sa4-taxnum.md`, `journey-test-reviewer-sa4-taxnum-2026-12-11.md`. Fixed, each with a fail test first seen failing on the old code:
* Breaker I1 (+ reviewer Nit 3): saves at the same time wrote audit lines with a wrong "before". The save now reads the record inside its transaction with the firm's row locked (`SELECT … FOR UPDATE`, as `employer-link.ts`), so saves queue and each line's before is the last line's after. New check: 12 saves at once, the audit lines chain from the old number to the stored one (old code: 27/28, the chain broken).
* Reviewer I1: two invoice items passed without the change. The check now gives the firm a legal name unlike its operating name and asserts it in the "Billed to" part, and asserts our Sample address inside the "From" part (old code: the legal-name item fails).
* Breaker N1 / reviewer Nit 2: the period end clamps to the month's last day (`periodEnd`, 31 Jan → 28 Feb); a unit check.
* Not changed (follow-ups for the tech lead): reviewer Nit 1 ("Not recorded yet." up to three times for a Quebec firm), the pre-existing Quebec stand-in invoice charging GST only, the pre-existing 503 on change-plan without Stripe, `platform_firm_tax` not yet named by the firm-closure purger (PF-11c part 2b), and the Stripe tax-id sync.
Pack after the fixes, fresh isolated copies, all exit 0: check_sa4_taxnum 28/28, browser 14/14, r121 tax 28/28, r121 number 15/15, pf12_walls 111/0, pf3 75/0, j_21 17/17, pf5_signup_billing 107/0, pf5s2 55/55; eslint clean; typecheck.mjs PASS (no new errors). Next: a fresh reviewer on the new head, diff-only.

11 Dec ~18:xx IST (wave 1 after the account switch, runtime lane): newest `origin/main` (aaf689bc83) merged in af71f9603e (no conflict; the migration folder keeps its stamp `20261211120000`, after SA1-COUNTRY's `20261211053000`, the newest on main). Pack on fresh isolated copies built from the merged branch, all exit 0: check_sa4_taxnum 28/28, check_sa4_taxnum_browser 14/14, check_r121_invoice_tax 28/28, check_r121_invoice_number 15/15, check_pf5s2_billing_browser 55/55, j_21 17/17, check_pf12_walls 111/0, check_pf3_platform_schema 75/0, check_pf5_signup_billing 107/0; graph.mjs --check exit 0; count-any 413 = 413 exit 0. Next: the tech lead's migration and money read on this head; the fresh reviewer's delta review (diff-only since 655c5ede6f); then ready and label.

11 Dec ~19:0x IST: CI's `fast` job on 397a4e5962 failed two guards, both code causes, both fixed in d8060b8efc (comments only, no behaviour change). (1) Flaky guard (LR-151): the `wait` helper in check_sa4_taxnum.ts and check_sa4_taxnum_browser.ts now has its reason on the line (sign-up silently drops a form filled under minFillSeconds, and the verification mail is sent after the answer, so the inbox is polled; no retry). (2) UTC day (LR-138): the invoice period in stand-in.ts carries `// utc-day:`, because the period starts on the invoice's own date, which page() prints as its UTC day (unchanged on main). Follow-up for the tech lead: print the invoice date and period in the firm's zone, both together. Both guards pass locally on origin/main..HEAD. Fresh isolated copies after the change, all exit 0: check_sa4_taxnum 28/28, browser 14/14, r121 invoice_tax 28/28. Next: the reviewer and the Lead read on the new head.

11 Dec 19:0x IST, Copilot review on 397a4e5962 (3 comments) and the `fast` check (2 guards), all answered in this push:
* High, purge: `platform_firm_tax` is now in the platform purger (`PLATFORM_PURGE_TABLES`; no keep class: an issued invoice keeps its own copy of the numbers), and `check_pf11c_purge.ts` seeds firm A a tax row and sees it leave (73/0). Note: on main every closed firm is already blocked by other uncovered tables until PF-11c part 2b; this table no longer adds to them.
* Medium, stale save (STANDARDS §4): the billing read gives the numbers' `version`; the save sends it, and a save from an older version is 409 STALE in words with the numbers now stored (checked under the firm's row lock). The page shows the words and reads again. New checks: 12 saves at once from one version → 1 saved, 11 × 409, one audit line; a second tab's save → 409, nothing saved.
* Low: this body's migration section said "held"; the folder has been in the PR since 12:0x IST (reworded).
* `fast`: the flaky guard (LR-151) now finds its reason on the two test `wait` lines (sign-up's 3-second form check and the mail poll; not retries); the UTC-day guard finds its `// utc-day:` reason on the invoice period line (UTC like the invoice date beside it).
Pack after these, fresh isolated copies, all exit 0: check_sa4_taxnum 29/29, browser 14/14, pf11c_purge 73/0, r121 tax 28/28, r121 number 15/15, pf12_walls 111/0, pf3 75/0, j_21 17/17, pf5_signup_billing 107/0, pf5s2 55/55; eslint clean; typecheck.mjs PASS. Next: a fresh reviewer on this delta, then the tech lead's read of the delta (money: the purge list and the save contract).

## Proposed records (the tech lead's files; P-314 keeps them out of this lane's diff; added the same day as the code, P-170)
For `product/ASSUMPTIONS.md` (after C12) and the end of `product/compliance-trace.md`, word for word:

| C13 | A firm's QST number is format-checked as 10 digits, TQ and 4 digits (SA4-TAXNUM, R1.21; `api/src/platform/billing/tax-numbers.ts` `QST_FORMAT_SAMPLE`; labelled "Sample format" on Plan and billing). canada.ca gives no QST format ("To confirm a QST number, go to Revenu Québec.", confirming-a-gst-hst-account-number.html, read 11 Dec 2026); Revenu Québec's own page was not read. The GST/HST format beside it is cited (compliance-trace SA4-TX1). Also Sample on our invoice: our legal name, address, QST number and payment terms ("due on receipt") | Sample; compliance-trace SA4-TX2 | 60 | Low (a firm with a real QST number in another shape is refused until corrected) |

## SA4-TAXNUM — our invoices to firms: the firm's sales tax numbers (R1.21)

Read 2026-12-11 on canada.ca (Canada Revenue Agency pages; web only, not saved under `official-sources/`). These are CRA rules, not IRCC's; the trace keeps them here because the row asks for it. Which items an invoice must carry, and whether these rules bind our invoices to firms: **Unconfirmed: no counsel**.

| ID | Rule (plain words) | Source (canada.ca page, quote, date read) | Status | Test | Capability |
|---|---|---|---|---|---|
| SA4-TX1 | A firm's GST/HST number is accepted only as the CRA's program account number for GST/HST: 9 digits, RT, 4 digits (stored "123456789 RT 0001"); format only, never a registry check | "Find out if you need a program account", https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/business-registration/business-number-program-account/need-program-accounts.html (page date 2026-09-03): "A CRA program account number consists of: Your unique 9-digit BN; A 2-letter program identifier to indicate the program account type; A 4-digit reference number to identify program accounts of the same type", example "123456789 RT 0001", "GST/HST (RT)"; read 2026-12-11 | Official | `prototype/studio/tests/check_sa4_taxnum.ts` (format pass and fail; 422 naming the format), `check_sa4_taxnum_browser.ts` | R1.21 |
| SA4-TX2 | A firm's QST number is format-checked as 10 digits, TQ, 4 digits | Not on canada.ca: "To confirm a QST number, go to Revenu Québec." (https://www.canada.ca/en/revenue-agency/services/e-services/digital-services-businesses/confirming-a-gst-hst-account-number.html, page date 2016-10-19; read 2026-12-11). Revenu Québec's page not read | Sample (ASSUMPTIONS C13) | `check_sa4_taxnum.ts` (QST pass and fail) | R1.21 |
| SA4-TX3 | Our invoice to a firm shows: our name and GST/HST number, the date, the total, the GST/HST charged, the firm's name, a description (plan and period) and the payment terms; also the rest of SA-4-61's list (address, QST numbers, invoice number, discount, each tax) | "Input tax credit information requirements", https://www.canada.ca/en/revenue-agency/services/tax/businesses/topics/gst-hst-businesses/complete-file-input-tax-credit.html (page date 2026-10-14), for a total of $500 or more: "Supplier's business or trading name", "The invoice date", "The total amount paid or payable", "An indication of the total amount of GST/HST charged", "The supplier or intermediary's GST/HST registration number", "The buyer's name or trading name", "A brief description of the property or services", "The terms of payment"; read 2026-12-11 | Official (the list); our legal name, address, QST number and the terms' wording are Sample (ASSUMPTIONS C13); Unconfirmed: no counsel | `check_sa4_taxnum.ts` ("holds every SA-4-61 item") | R1.21 |

## Migration SQL (in this PR: `prisma/migrations/20261211120000_shared__sa4_taxnum/`, cut after SA1-COUNTRY merged)
```sql
-- SA4-TAXNUM (BACKLOG row SA4-TAXNUM, R1.21; SA-4-60, -61; schema file prisma/schema/platform-firm-tax.prisma, the platform
-- baton): a firm's sales tax numbers, one row per firm, for every invoice we issue it.
-- Additive: one new table, its checks and PF-12's wall. No existing table, column, row or function changes.
--   * gst_hst_number: the CRA's GST/HST account number, "123456789 RT 0001" (9 digits, RT, 4 digits; compliance-trace
--     SA4-TX1, Official). Checked here too.
--   * qst_number: Quebec's QST number, "1234567890 TQ 0001" (Sample format, compliance-trace SA4-TX2). Checked here too.
--   * not_registered: the firm declares it is not registered; then it holds no number.
--   * firm_id: the firm's own row (key into platform_firm, RESTRICT, as platform_firm_export), filled and held by the
--     session's firm. platform.prisma gains only the Prisma back-relation `tax` (no column).
-- New, empty table: no data statement runs. Rollback: rollback.sql in this folder.
CREATE TABLE "platform_firm_tax" (
    "firm_id" UUID NOT NULL,
    "gst_hst_number" TEXT,
    "qst_number" TEXT,
    "not_registered" BOOLEAN NOT NULL DEFAULT false,
    "updated_at" TIMESTAMPTZ NOT NULL,

    CONSTRAINT "platform_firm_tax_pkey" PRIMARY KEY ("firm_id")
);
ALTER TABLE "platform_firm_tax" ADD CONSTRAINT "platform_firm_tax_firm_id_fkey" FOREIGN KEY ("firm_id") REFERENCES "platform_firm"("id") ON DELETE RESTRICT ON UPDATE RESTRICT;
ALTER TABLE "platform_firm_tax" ADD CONSTRAINT "platform_firm_tax_formats" CHECK (
  ("gst_hst_number" IS NULL OR "gst_hst_number" ~ '^[0-9]{9} RT [0-9]{4}$') AND ("qst_number" IS NULL OR "qst_number" ~ '^[0-9]{10} TQ [0-9]{4}$')
  AND (NOT "not_registered" OR ("gst_hst_number" IS NULL AND "qst_number" IS NULL)));

ALTER TABLE "platform_firm_tax" ENABLE ROW LEVEL SECURITY, FORCE ROW LEVEL SECURITY;
CREATE POLICY "pf12_firm" ON "platform_firm_tax" USING ("firm_id" = platform_session_firm()) WITH CHECK ("firm_id" = platform_session_firm());
CREATE TRIGGER "0_pf12_firm_first" BEFORE INSERT OR UPDATE ON "platform_firm_tax" FOR EACH ROW EXECUTE FUNCTION platform_firm_first('firm_id');
```

Card unchanged: the module card's rows file `api/src/platform/MODULE.rows/SA4-TAXNUM.md` carries the new entry point, table and tests.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_018BSQJr2nskJMSAteL3Jw9R
