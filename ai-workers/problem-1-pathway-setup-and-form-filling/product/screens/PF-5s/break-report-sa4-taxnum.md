# Break report: SA4-TAXNUM (R1.21, PR #6423): sales tax numbers on Plan and billing, and both parties on the stand-in invoice

Breaker, 11 Dec 2026. Scope: `git diff origin/main...HEAD` only (concept-sa4-taxnum.md "Rules" and "States"). I tested on 4e148d16b3 in my own isolated copy `brsa4` on :4742 with PLATFORM_IDENTITY=local. The head then moved to 230e19d0e8, which only renames the migration folder `platform__sa4_taxnum` → `shared__sa4_taxnum` (I checked: the SQL is byte-identical) and changes the PR records. Two firms came through the sign-up door: A (Ontario) and B (Quebec). The scripts are kept out of the repository.

## Findings (1 Important, 1 Nit)

**I1 (Important): two saves at once write audit lines with the wrong "before" and lose updates silently. Bug class: read-then-write race / no optimistic concurrency.**
`TaxNumbers.set` (api/src/platform/billing/tax-numbers.ts:78-84) reads the row with `taxOf` *outside* the transaction. It then compares, upserts and writes the audit line inside a transaction that does not lock the row, and the row has no version column.
* Steps: firm A has no row yet. Send 12 PUT /api/platform/billing/tax-numbers at once as the Owner, each with a different well-formed number (`12345678i RT 000i`).
* Expected (concept "Rules": "Each change one audit line with before and after"; STANDARDS §4 [M] "Optimistic concurrency (version column; stale save → 409 with what changed)"): the before/after lines form a chain that matches what was stored, or the stale saves are refused with 409.
* Actual: all 12 got 200 and there are 12 audit lines. 8 of them say `gst_hst_number_before: null` although a row already existed (seq 12, 15-20). Seq 17 and 18 both record `null → 123456780 RT 0000`. The stored value (`123456784 RT 0004`) cannot be rebuilt from the trail. The same thing happens with two Owner tabs (or two Owners' sessions): tab 1 opens Edit, tab 2 saves Y, tab 1 saves Z. The answer is 200, with no 409 and no "this changed since you opened it", and Y is overwritten without a word.
* Evidence: `select seq, detail->>'gst_hst_number_before', detail->>'gst_hst_number_after' from audit_event where action='platform.firm.tax_numbers_changed' and firm_id=<A>` gives `9|null|…83 RT 0003`, `10|null|…88`, `11|…83|…81`, `12|null|…82`, `13|…83|…87`, `14|…83|…89`, `15|null|…81`, … `20|null|…84`.
* Why it matters: tax numbers print on invoices, so the audit trail is the record of which number applied from when. The fix is small: read the row `FOR UPDATE` inside the transaction (or an `updated_at`/version check that answers 409), so "before" is always the stored value.

**N1 (Nit): the invoice period overflows at month end. Bug class: date arithmetic.** At stand-in.ts:112, `to.setUTCMonth(+1)` on an invoice dated 31 Jan prints "Period: 2027-01-31 to 2027-03-03". From 31 Mar it prints "to 2027-05-01", and a yearly invoice from 29 Feb 2028 prints "to 2029-03-01" (checked in node). The invoice is a Sample stand-in, so this is safe to leave. Clamping to the last day of the month fixes it.

## Attacks that held
* **No session or a bad token:** 401 NOT_SIGNED_IN and 401 TOKEN_REFUSED. GET or POST on the PUT path: 404.
* **Wrong role** (the Owner's grant swapped for one call each):
  * ADMIN: PUT 403, read 200.
  * BILLING_FINANCE, CASE_MANAGER, CASE_OFFICER, READ_ONLY: PUT 403, read 403. The row did not change.
  * UI: Edit shows only with agent/subscription:cancel (billing-page.tsx:184, the same key as the route).
* **Walls (PF-12, the forced row wall)**, tested as `xr_app`:
  * With no session firm: 0 rows. Firm A's session sees 0 of B's rows and 1 of its own.
  * UPDATE of B's row from A's session: `UPDATE 0`.
  * INSERT with B's firm_id, or moving A's row to firm_id B: refused by `platform_firm_first` ("new row violates row-level security policy").
  * INSERT with no session firm: refused.
  * Extra key `firmId` in the body: 422 "This field is not allowed here."
* **Hostile and malformed input.** All answered 422 with plain field words, "Nothing was saved", and no row or audit line:
  * markup `<script>…`; 41 and 100 000 characters (at most 40);
  * Arabic-Indic, full-width and small-capital `ʀᴛ` digits and letters;
  * `__proto__`, `constructor`, `firmId` keys;
  * `notRegistered: "true"`, a missing `notRegistered`, a number or an array as the number;
  * an array body, a form-encoded body or a text/plain body.
  * `null`, a bare string or broken JSON got 400 BODY_NOT_JSON.
  * Newline, tab, NBSP and U+2028 around a good number are accepted and stored as `123456789 RT 0001`. The format check is the only check, as the concept says, so `000000000 RT 0000` is accepted.
* **The database's own checks:**
  * a number with "not registered": refused;
  * lower-case `tq`: refused;
  * Arabic-Indic digits written straight to the database (`[0-9]` is ASCII-only in PostgreSQL here): refused.
* **Quebec:**
  * GST/HST only: 422 naming the QST.
  * QST only: 422 naming the GST/HST.
  * Whitespace QST: 422.
  * Both numbers: 200, stored in their canonical form.
  * "Not registered" with blank numbers: 200. With a bad number: 422.
  * An Ontario firm may add a QST number. A bad QST with a good GST/HST: 422.
  * Address moved QC → ON: the numbers are kept, the firm counts as recorded, and the QST is still shown.
  * Moved back ON → QC without a QST: "recorded: false". The warning returns and nothing is lost silently.
* **Held firm** (status PAYMENT_HOLD set in the database): the save is 200 and stored, as `@HoldOpen` intends.
* **Invoice:**
  * Escaping: a legal name of `<img src=x onerror=alert(1)> "Q" & 'A'` prints fully escaped (`&#60;img …`). No raw `<img` reaches the page. The firm's numbers can only be digits and `RT`/`TQ`.
  * Copied at issue: after the invoice was issued with `111111111 RT 0001`, the firm declared "not registered". The hosted page still shows `111111111 RT 0001` and no "not registered" line, and a second issue returns the same invoice.
  * Links: firm B cannot see A's invoice in its list, and A's link with a wrong token is 404.
* **Simultaneous creates** on an empty row: no 500 and no duplicate row (the primary key is firm_id). Only the audit chain is wrong (I1).
* **Migration:** it ran on the fresh, empty database that `isolated.sh` made. In one transaction: rollback.sql, then migration.sql again (policy 1, `relforcerowsecurity` true), then rollback.sql twice (IF EXISTS), then ROLLBACK. Clean throughout.
* **UI at 1024 px and at 200 % zoom (512 px CSS):**
  * No sideways scroll, with the form closed or open.
  * By keyboard: Tab reaches "Add numbers"/"Edit", and Enter opens the form with focus on the checkbox. Space unticks it.
  * A 69-character entry plus Enter: focus lands on the GST/HST field (`aria-invalid=true`). The field's words say "at most 40 characters" and "Not saved — Please check: GST/HST number." shows.
  * Cancel by keyboard returns focus to Edit.
  * Reloading mid-edit drops the draft and shows the stored value; nothing was saved.
  * Two Enters in a row: one save (the `busy` guard). The saved note takes focus.

Breaker: Changes 230e19d0e8c623c0026897f6a562b3088619377c
