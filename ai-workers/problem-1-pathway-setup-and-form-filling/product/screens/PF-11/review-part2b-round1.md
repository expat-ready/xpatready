# PF-11 part 2b (firm's full data download: client money's sections), review round 1

Reviewed: branch `claude/zealous-wright-7hb9do`, head `b53ec6cf9005a90c8ad75dd078824258b10a8b0f`. Reviewer: a fresh context; I did not build this.
Risky PR (money, personal data; REVIEW.md §5): each Important has to be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 1 Nit, 1 Pre-existing**

## What I checked and what held
* `check_pf11_firm_export.ts` at head: 81 passed, 0 failed (exit 0), run on 127.0.0.1:54329.
* **Every money_ table is placed.** 19 `money_` tables are created in the migrations, there are 19 `money_` models, and all 19 are in `MONEY_TABLES`. `MONEY_LEFT_OUT` is empty. The schema check compares the datamodel against the `client-money*.prisma` files, so a new table fails it.
* **Firm isolation.** `tableSection` filters by `{ firmId }`, `plat_file` is read with `firmId`, and everything runs in the export's `withFirm` READ ONLY transaction. The "run as firm B for firm A reads nothing" line proves that the database row-security rules (PF-12) block firm B's session from firm A's rows: without those rules, the `firmId = A` filter would return A's rows. This is the right test.
* **Held-back columns.** `pay_link_token_hash` (on invoice and trust request) is dropped by `SECRET_FIELD`. `idempotency_key` exists only on `money_payment` and `money_refund`, and both apply `held`. The header check covers the empty refunds section too, because headers come from the datamodel.
* **Stripe ids: firm data, not credentials.** I agree with keeping `stripe_account_id`, `stripe_payment_intent_id` and `stripe_refund_id` in the download. They are identifiers and are useless without the platform's secret key. The firm needs them to match its own records against its Stripe dashboard. The schema comment at client-money.prisma:278-279 says no secret is stored in this module. `operating_details` and `trust_details` are the firm's own payment instructions, which its clients see, so they are firm data. A trust refund's payee fields are the firm's client data and are never masked (AG-16-20, no masking in the export).
* **Amounts.** I scanned every `money_` model with a script: each `*_minor` column has `currency` in its own table, so each becomes a minor column with its currency. No money amount is held in a column without the `_minor` suffix. The numeric columns without it are ordinals, quantities, `tax_rate_ppm` and `due_in_days`.
* **Mutation 1 re-run** (trust entries dropped): exit 1, 3 red. Mutation 2 is plausible from the code (`held` on payments). The "survives, said" line is honest.

## Findings

**1. Important: a payment evidence file still being scanned or quarantined fails the whole download** (bug class: unhandled refusal; one bad file fails all).
`api/src/client-money/export/sections.ts:45-47`: the exporter lists every evidence file that has a `plat_file` row, whatever its `scan_state`. In production the service reads files through `gatedFiles(db, boundFiles())` (`features/platform-firm-export.ts:21`). The scan gate's `get` *throws* `FileStillChecking` (409) for SCANNING or SCAN_PENDING and `FileRemovedUnsafe` (410) for QUARANTINED (`platform/files/scan/gate.ts:69-72`). `service.ts:138-140` catches that and fails the whole build as NOT_MADE. Evidence files are uploads, so they all have a scan state; this is the first exporter whose files all go through the gate. Result: an evidence file uploaded a minute ago makes the firm's whole download fail until the scan finishes. A quarantined one makes it fail every time, so the Owner can never download the firm's data (R1.22, owner downloads full data).
Proof: I changed DW10's `mSvc` (`tests/check_pf11_firm_export.ts:315`) to `files: gatedFiles(nestDb(), files)`, then put the file back. The build logged `firm_export_build_failed FileStillChecking 409`, and the row read `FAILED|the download could not be made; ask for a new one`. The test's own `plat_file` row (`:310`) has no `scan_state`, so it is SCANNING by default. The Done-when "evidence file present with its bytes" passes only because the test uses a file store without the scan gate.
Fix (this PR, exporter only): select `scanState` with `sha256` and add only CLEAN files. Name SCANNING, SCAN_PENDING and QUARANTINED files in `words`, the same way unrecorded files are named ("still being checked; ask again later", "removed as unsafe"). In DW10, set the test row to `scan_state = 'CLEAN'`, add a QUARANTINED evidence row, and build `mSvc` on `gatedFiles(...)`. The pass line is then: download READY, the CLEAN file present, the quarantined file named in the README and not in the zip. Write it as a failing test first (REVIEW.md §7).

**2. Nit: Mutation line 1 names the wrong third failure** (bug class: inaccurate evidence).
PR body, Mutation 1: "3 red: … and the minor-column line". My re-run shows the third red is `no unexpected error — TypeError: Cannot read properties of undefined (reading 'columns')` from `mCol`'s non-null `find(...)!` (`tests/check_pf11_firm_export.ts:344`). It is not that line's assertion, and the audit line after it never runs. Fix: say so in the body, or make `mCol` return undefined (`?.columns`) so the line fails as an assertion and the following lines still run.

**3. Pre-existing: the build fails as a whole when the file store refuses one file** (bug class: unhandled refusal; not caused by this diff).
`platform/firm-export/service.ts:138` (`file: async (k) => (await this.d.files.get(firmId, k))?.bytes ?? null`) only handles a missing file. A refusal from the scan gate (or any other throw) goes to the catch-all and fails the build as NOT_MADE, which contradicts DW9's rule that one missing listed file does not fail the download. For a later platform row: catch `FileStillChecking` and `FileRemovedUnsafe` per file, and list the file in the README with its reason. Finding 1 is fixed in the exporter whatever happens to this row.

## Done-when lines against the tests
| Done when | Proved? |
|---|---|
| Held firm's Owner asks 201, downloads 200, zip holds invoices, lines, payments, trust entries | Yes (zip read from the store the download serves) |
| No other firm's rows; run as B for A reads nothing | Yes |
| Schema check | Yes |
| Pay-link hash and retry key absent | Yes |
| Evidence file present; unrecorded one named | Only with a file store that skips the scan gate. Not proved for production (finding 1) |
| Minor amounts with currency; CAD and USD apart; `=` neutralised | Yes |
| Ready audit line counts, no amount, reference or person | Yes |

## Journey test (reviewer role)
Not scored out of 10: this PR has no screen (the screen is a later item, PF-11s; the PR body's "On the demo: no screen yet"). A browser walk-through cannot be done, so I wrote no separate journey report. The Owner's journey (ask, wait, download) at the data layer is DW10. Finding 1 is where that journey breaks in production: with the real file store, the Owner's download fails while any evidence upload is being scanned or has been quarantined.

## Questions for the tech lead
* Left out (P-582: work this PR leaves out is named here): the README's per-file `sha256` is copied from the record, and the bytes are never checked against it (`package.ts:60-63`). This is the platform's choice for every module, not this PR's. Name it on the PF-11 row if a check is wanted.

Reviewer: Changes b53ec6cf9005a90c8ad75dd078824258b10a8b0f

**Verdict: Block** (REVIEW.md "Changes": one open Important with a clear fix). To fix: finding 1.
