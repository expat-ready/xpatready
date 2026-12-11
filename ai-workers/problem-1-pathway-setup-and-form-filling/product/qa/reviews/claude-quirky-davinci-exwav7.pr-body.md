Title: runtime: R1.21 SA4-TAXNUM — a firm's GST/HST and QST numbers, and both parties' details on our invoice

**Migration (held).** Schema: new table `platform_firm_tax` (`prisma/schema/platform-firm-tax.prisma`) and one Prisma back-relation line in `prisma/schema/platform.prisma` (`tax`, no column). The migration folder `prisma/migrations/20261211120000_platform__sa4_taxnum/` is **not committed yet**: the tech lead's migration order (11 Dec 09:1x IST) puts SA1-COUNTRY first and says to cut this folder only after it merges. Its SQL is below, word for word, so nothing lives only on this copy (P-557). Until then CI's schema checks are expected red and the PR stays a draft. No shared contract changed (`contracts/` untouched).

Fixes QA-1068 (GJ2). Item: R1.21 (our own invoices with sales tax). Row SA4-TAXNUM (CR-604; SA-4-60, -61).

## Explainer
What changed: a Canadian firm's Owner can now record the firm's GST/HST number (and, with a Quebec business address, its QST number), or declare the firm is not registered, on Plan and billing (`/settings/billing`, new "Sales tax numbers" section). The number is format-checked only (no registry look-up). An Admin sees the numbers but cannot change them; a firm outside Canada is not asked. Each change writes one audit line with before and after. Every invoice the billing stand-in issues now shows both parties' details: our legal name, address, GST/HST and QST numbers, its number and date, the firm's legal name, address and numbers (or "not registered"), plan and period, price, discount, each tax, the total and payment terms. The firm's numbers are copied when the invoice is issued, so a change applies from the next invoice.
Why: QA-1068 (GJ2): our invoice carried only our own tax number; the row asks for the firm's number in the right format on every invoice.
Official values (AGENTS rule 4, P-170): the GST/HST format comes from the CRA's own page, cited with page, quote and date in `product/compliance-trace.md` SA4-TX1 (Official). canada.ca gives no QST format, so the QST check is **Sample** (SA4-TX2; `ASSUMPTIONS.md` C13, added today) and the screen says "Sample format". Our legal name, address, QST number and payment terms ("due on receipt") on the invoice are Sample, labelled so. What an invoice must carry: **Unconfirmed: no counsel.**
What could break: the billing read (`GET /api/platform/billing`) gains a `taxNumbers` field (older web code ignores it); the stand-in invoice page has more lines (its title, our GST/HST line and the tax rows are unchanged; the r121 checks pass unchanged).

## Plan
1. Table `platform_firm_tax` (one row per firm; formats checked by the database; PF-12 wall: forced policy, firm first). A first try added three columns to `platform_firm`; check_pf3_platform_schema and check_pf12_walls build databases that stop before later migrations, and the Prisma client then reads a column that is not there, so any new `platform_firm` column breaks them. A table of its own keeps them green (done).
2. `api/src/platform/billing/tax-numbers.ts`: formats, the rules, the view, the Owner-only save with its audit line; route `PUT /api/platform/billing/tax-numbers` (`@HoldOpen`, `agent/subscription:cancel`) on the existing billing controller; `GET billing` adds `taxNumbers` (done).
3. `stand-in.ts`: the invoice's SA-4-61 lines; the firm's numbers read with the firm (`include: { tax: true }`) and copied at issue (done).
4. Web: `saas/tax-numbers-section.tsx` under Business address; `billing-contract.ts` shapes and words (done).
5. Records: compliance-trace (3 rows), ASSUMPTIONS C13, concept addendum `screens/PF-5s/concept-sa4-taxnum.md`, module-card row file, `qa/built/R1.21.md` (done).
6. Cut the migration folder once SA1-COUNTRY merges (rename the stamp after SA1-COUNTRY's), re-run the pack, reviewer, label.

## Done when; stop after 3 tries on any failing step, then "Question for the tech lead"
* `tests/check_sa4_taxnum.ts` exits 0 with a pass and a fail each: Ontario firm saves a well-formed number (stored, one audit line); malformed → 422 naming the format; Quebec without QST → 422 unless "not registered"; outside Canada not asked (409); a change applies from the next invoice only; the stand-in invoice holds every SA-4-61 item, each asserted by text, our numbers from settings and the firm's; Admin not Owner → 403. **26/26, exit 0** (fresh isolated copy).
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

## Questions for the tech lead
1. **Migration slot:** the folder is held until SA1-COUNTRY merges (your order). Recommendation: when it merges, I re-stamp after its migration, commit, run the pack on a fresh copy and ask the reviewer then.
2. **Super Admin change (row: "the Owner and our Super Admin can change it later"):** not built here; it needs a system-console route on a named bypass use (`asBypass`) and its walls entry. Recommendation: a small follow-up row (S) on the system console, so this PR stays M.
3. **"Asked … before the card step":** the section shows "Needed before your first invoice" and a warning until recorded, but the card step is not blocked: an Admin may add the card but cannot record the numbers, so blocking would stop them. Recommendation: keep it a prompt; ask the founder only if a hard stop is wanted.
4. **QST format:** Sample until someone reads Revenu Québec's page (not on the cloud network). Recommendation: the Mac reads it and the row in compliance-trace moves to Official.
5. **New screen part:** concept addendum `screens/PF-5s/concept-sa4-taxnum.md` for your approval.
6. Focus list: proposed line "R1.21 SA4-TAXNUM: a firm's tax numbers on every invoice (QA-1068)" (the records PR #6416 carries it).

## Migration SQL (held; cut after SA1-COUNTRY merges)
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
