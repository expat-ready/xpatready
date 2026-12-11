1 Important, 3 Nit, 2 Pre-existing

# Review: SA4-TAXNUM, a firm's sales tax numbers and both parties' details on our invoice (PR #6423)

Fresh reviewer, round 1, risky PR (money, schema and migration: REVIEW.md §5). Row SA4-TAXNUM, item R1.21 (our own invoices
with sales tax), fixes QA-1068. Reviewed head 4e148d16b3949c19fc474d40908cc0210f69f53f; the head then moved to
230e19d0e8c623c0026897f6a562b3088619377c. That push only renames the migration folder `20261211120000_platform__sa4_taxnum`
to `20261211120000_shared__sa4_taxnum` (git says R100 for both files, so the SQL is byte-identical) and edits the PR body
and comments records. I read the migration under its old path. Scope: `git diff origin/main...HEAD` only.

**Verdict: Block** until Important 1 is fixed. The fix is a small change to one test (REVIEW.md §4: Changes). Screen
skill: Ship after fixes.

## How I checked
* Ran both checks on my own copy (`isolated.sh rvsa4 4741`, `PLATFORM_IDENTITY=local PLATFORM_GST_HST_NUMBER=987654321RT0001`).
  check_sa4_taxnum: 26/26, exit 0. check_sa4_taxnum_browser: 14/14, exit 0. The copy is stopped.
* My own Playwright walk. Quebec Owner at 1024 px using only the keyboard. 512 px (1024 at 200 % zoom) and 400 px. Ontario
  Owner and Admin with nothing recorded. "Not registered" by keyboard. Long and non-Latin input, a double click, reload,
  two tabs, and the Quebec stand-in invoice. Report: `journey-test-reviewer-sa4-taxnum-2026-12-11.md`.
* Read the migration, the schema, the RLS policy (PF-12, the firm wall) and the code paths. Checked the database after
  each save: one row, the audit line holds before and after, and a malformed number is refused by the database check too.

## Done-when lines, each against its test
| Done when | Test (check_sa4_taxnum.ts) | Would it fail without the change? |
|---|---|---|
| Ontario saves a well-formed number, stored, one audit line | :76-78 | Yes |
| Malformed number is 422 naming the format | :72-73 (and the database check :79-80) | Yes |
| Quebec without QST is 422 unless "not registered" | :115-122 | Yes (removing tax-numbers.ts:78 turns :116 red) |
| Outside Canada is not asked (409) | :128-132 | Yes |
| Change applies from the next invoice only | :106-108 (copy at issue) | Yes (reading tax at render time turns :108 red) |
| Invoice holds every SA-4-61 item, each by text | :96-105 | **Partly: see Important 1** |
| Admin who is not Owner gets 403 | :83-87 | Yes (the role is swapped live; the key is checked on the server) |
| Browser: keyboard, axe-core, 1440 and 390 px | browser :68-117 | Yes |

## Findings

**Important 1: two SA-4-61 invoice items are asserted by text that is there without the change** (test proves nothing).
* `tests/check_sa4_taxnum.ts:97`, "our address": the test checks `html.includes("Toronto, ON")`. The test firm's own
  address (`:69`) is also in Toronto, ON, so its "Billed to" line already contains that text. If `OUR_ADDRESS` were
  removed from the invoice, the assertion would still pass.
* `tests/check_sa4_taxnum.ts:95,100`, "the firm's legal name": the expected name is `coalesce(legal_name, operating_name)`.
  Sign-up never sets `legal_name` (my copy: 8 firms, 0 legal names). The value is therefore the operating name, which the
  invoice printed before this PR. Reverting `stand-in.ts:113` to `firm.operatingName` would still pass.
* Fix: assert `OUR_ADDRESS[0]` inside the `data-invoice-from` section. Set a `legal_name` on the test firm that differs from
  its operating name, and assert that this name appears after "Billed to". Root cause, not symptom: these are the only two
  items whose expected text does not depend on the change.

**Nit 1: "Not recorded yet." is said up to three times** (repeated wording).
`web/.../saas/tax-numbers-section.tsx:48-49,59`. With nothing recorded, the warning says it once, and each empty `dd` says
it again (three times for a Quebec firm; screenshot `qc-empty-1024.png`). The concept addendum asks only for the warning.
Fix: hide the `dl` when `!t.recorded && !t.notRegistered && !t.gstHstNumber && !t.qstNumber`.

**Nit 2: invoice period end can overflow** (date arithmetic). `api/.../billing/stand-in.ts:112`. `setUTCMonth(+1)` turns
31 Jan into 3 Mar. Fix: clamp to the last day of the next month, or use the subscription's `currentPeriodEnd` when it is set.

**Nit 3: the audit "before" is read outside the transaction** (race on the audit line). `api/.../billing/tax-numbers.ts:81-85`.
If two saves run at the same moment, both can record the same "before", and the "nothing changed" shortcut can be wrong.
Fix: read `had` inside the `$transaction` (`select … for update` or a serializable transaction).

**Pre-existing 1: a Quebec invoice charges GST only.** It now prints the firm's QST number beside "no provincial sales tax
is charged" (`stand-in.ts` header, P-701). The row's "each tax separately" covers QST only once provincial tax is computed.

**Pre-existing 2: Plan and billing logs console errors without Stripe.** `GET /api/platform/billing/change-plan` answers 503
on every load without Stripe. A strict journey run (`JOURNEY_STRICT=1`, LR-125) of this page fails on these errors, which
come from code outside this diff.

## The concept addendum against the built section (the tech lead's condition)
| Addendum says | Built | Same? |
|---|---|---|
| Section under Business address; hidden outside Canada | `billing-page.tsx:184`; `return null` when `!asked` | Yes (the outside-Canada case is tested at the API, not in the browser) |
| No address: "Add your business address first…", no edit button | Same words; no button for anyone | Yes |
| Nothing recorded: warning "Not recorded yet." under the "Needed before your first invoice." line; the Owner sees "Add numbers"; others also read "Only your firm's Owner…" | As written, plus a `dl` repeating "Not recorded yet." (Nit 1). The Admin read "Not recorded yet. Only your firm's Owner can change these." and saw no button | Differs (extra repetition) |
| Recorded: numbers (QST when Quebec or given) or "Your firm declared it is not registered…"; the Owner sees "Edit" | As written; the Admin also reads the Owner-only line | Yes |
| Editing inline; checkbox first; GST/HST hint gives the CRA format; QST field required for Quebec, else "(optional)", its hint says Sample | As written; focus opens on the checkbox | Yes |
| Refused: server words on each field; "Not saved — Please check: …"; focus on the first refused field | As written (missing QST and malformed QST both put focus on the QST field) | Yes |
| Saved note takes focus | Yes; reload keeps the numbers | Yes |
| Not in the addendum | Cancel returns focus to Edit; Escape does not close the inline form; "Needed before your first invoice." stays after the numbers are recorded | Not covered by the addendum (no finding) |
| Owner only (subscription:cancel); Admin reads | Server: `routes.ts:79`; client `canEdit = KEY.portal`, the same key | Yes |
| "Not registered": checkbox hides both fields; saves with no number | Yes; the database check refuses a number with "not registered" | Yes |

## Standards and scorecard (scope: this section only)
Keyboard: whole path by Tab, Enter and Space. Focus moves to the form, to the refused field, to the saved note and back to
Edit. axe WCAG 2.2 A/AA: no violations in any state I checked. No sideways scroll at 400, 512, 1024, 1440 px; loads take
0.47-0.65 s. Words follow the page's style; Sample and "the CRA's format" are labelled (AGENTS rule 4). Team look: the
section reuses the page's controls. D17 and D20 (an intended user walking it unaided) were simulated only. BIC-01 to
BIC-20 (case-side screens): N/A, because this is a firm-settings screen.

## Migration (risky: §5)
Additive: one new table with a primary key, a RESTRICT foreign key to `platform_firm`, database checks on both formats and
on "not registered", a forced RLS policy and the firm-first trigger (the PF-12 firm wall). The rollback drops only the
new table. No existing data is touched. No open Important here.

## Questions (left-out work, for the tech lead's X-row or register row)
* Firm closure purge (PF-11c): `platform_firm_tax` is a new firm table that no purger names (`firm-closure/platform-purger.ts`),
  so it joins the "tables_uncovered" blockers that stop the purge until part 2b. It needs its purge row and a keep-period
  class (a copy of the number is on invoices).
* Stripe: the row's touch list names the Stripe customer's tax-id sync in `stripe-setup.ts` "only if Stripe holds them
  (named in the PR)". The PR does not say whether Stripe's own invoices carry the firm's numbers.
* SA4-D40, asking at the end of the trial: kept as a prompt by the tech lead's answer 3. The Super Admin change is
  SA4-TAXNUM-SA (answer 2).

## Journey score (reviewer role): 9.5/10, pass
Plain words ½ (Nit 1). Every other criterion 1. Details are in the journey report.

Reviewer: Changes 230e19d0e8c623c0026897f6a562b3088619377c
