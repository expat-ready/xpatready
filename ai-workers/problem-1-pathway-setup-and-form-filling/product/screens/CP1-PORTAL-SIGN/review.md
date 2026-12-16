# CP1-PORTAL-SIGN review: Fresh reviewer, whole head dc2c47f10a (dc2c47f10aa8e3b6589d86f8985b5b651030abd8)

Fresh reviewer under REVIEW.md §6 (no earlier round in this context). Read: the whole diff `beb6ba6537...dc2c47f10a` (22 files), the PR body. Earlier review.md and break-report.md conclusions were not relied on.
Row: CP1-PORTAL-SIGN, R1.62 (client portal) and R1.55 (signing: re-issue). `task-spec.py CP1-PORTAL-SIGN` answers "no Release 1 row" in BACKLOG.md, so the PR body's "Done when" and plan are the spec used here.
Risky PR (REVIEW.md §5): a migration, a permission door on a client signing link, a personal-data export, and a guard on a money step.

**1 Important, 1 Nit, 0 Pre-existing**

## Checks run (isolated copy `rev_sign` :4437, `AI_LIVE=off PLATFORM_IDENTITY=local`, stopped afterwards)
* `check_cp1_portal_sign.ts 4437 xr_studio_rev_sign`: 28/28, exit 0.
* `JOURNEY_STRICT=1 check_cp1_portal_sign_browser.ts 4437 xr_studio_rev_sign`: 20/20, exit 0 (axe WCAG 2.2 AA, 375 px, 1024 px at 200 % zoom).
* `graph.mjs --check`: G1 0, G2 0, G4 0, G5 0.
* Journey score (reviewer role): **8.5 / 10, pass**. Report: `journey-test-fresh-reviewer-2026-12-16.md`.

## What holds (code read)
* Permission: `portal.ts:65-78` requires the case to be the client's own, portal on and open, and the case's client row to be this `fo_person`; `open()` (`portal.ts:93-96`) filters signers by `personId: c.personId`, CLIENT role, not signed or declined, request SENT or VIEWED, not expired, kind RETAINER or OTHER; the document must belong to the case's won prospect (`:102`, `:106`). Every other case is the one 404 (S5 covers ten variants).
* Race: `issue()` locks the request row, then re-reads request and signer inside the transaction before writing (`portal.ts:127-134`), so a signature or decline landing in between is the 404, not the trigger's 500. A retainer Edit cancels the old request, so the status re-check covers a version change too.
* Token: 32 random bytes, only the sha256 stored (`:126`, `:135`); unique per firm (migration); the audit line names no token. The door looks up either hash (`door.ts:94`) with every other rule unchanged; the consultation door (`consultation-agreement/service.ts:411`) still looks up the emailed hash only, and consultation requests are excluded from the portal (`KINDS`, `:37`; S8 proves it on a real retainer record).
* Migration: additive (two nullable columns, one check, one unique index), rollback present; the existing `fo_signing_signer_write` trigger already refuses changes to a signed, declined or final signer and does not freeze the new columns.
* Export: `person-export/services.ts:58` drops `portalLinkSha256`.
* Return address: `portalBack` (`public-sign/contract.ts`) accepts only `/portal/<key>` (optionally one case); S0 and B4 prove outside addresses, `//`, `..` and staff pages are ignored. Home's `SignDoor` schema (`home-page.tsx`) only follows a `/sign/...?back=%2Fportal%2F...` path.

## Findings

### 1. Important: the "a portal link offers no pay step, it never binds an invoice" guard is unproved (test proves nothing; money path)
* `studio/api/src/front-office/signing/door.ts:180` adds `f.viaPortal` to `payStep`'s refusal. The PR body (plan step 2) and the check's own assertion (`studio/tests/check_cp1_portal_sign.ts:104`, header `:9-10`) claim it, but the only proof is `pay1.status === 409` on an agreement **with no invoice at all**. With no invoice, `/public/sign/:token/pay` answers 409 (NOTHING_TO_PAY) with or without the guard, so removing `f.viaPortal` keeps 28/28 and 20/20 green.
* Failure scenario if the guard is lost later: a client with a sign-then-pay invoice (FO-6j) signs from the portal; the signed page's GET calls `bindSigned` with the **portal** link's pay token (`door.ts:181-183`), so the invoice's `payLinkTokenHash` is bound to a token the next portal issue replaces. `CardPay.signedStep` (`client-money/card/pay.ts:290`) then answers REPLACED for the emailed link and for every later portal link: the client can no longer pay from the signing flow. This is a money-path rule on a risky PR (REVIEW.md §5) with a claim no test proves (§3).
* Fix (test only): in `check_cp1_portal_sign.ts`, issue a payable invoice to Client A before signing (as `check_fo6j_sign_then_pay.ts` does), sign through the portal link, then assert the portal link's GET shows SIGNED with no TO_PAY step and the invoice has no `signingSignerId` / pay-link binding; and that the emailed link then still offers TO_PAY. Show it fails with `f.viaPortal` removed from `door.ts:180`.

### 2. Nit: the Sign door's failure and "gone" messages carry `data-todo-pay-failed` (`web/src/modules/portal/home-page.tsx`, DoorButton and Home's gone line); naming (already answered in round 1 as kept for the pay checks; not blocking).

## Questions (work left out, for the Lead to row)
* A closed case is refused in code (`portal.ts:67`) with no check of its own (also named by the PR).
* Two tabs: a second Sign replaces the first tab's portal link (breaker N1, open as a nit).
* A portal link stays a valid bearer link for the request's life after the case's portal is switched off (the door still asks for the email code); intended per the plan, stated here so it is a decision, not an accident.

## Scorecard (BIC-01 to BIC-20)
Not scored: this is a client-portal row, outside the case-side scope of EXPERIENCE.md §6. Not checked: a real screen reader; an intended user's unaided walk (D17/D20 stay with the founder); a visible, unscripted browser walk.

**Verdict: Block** (REVIEW.md: Changes), until finding 1 is fixed. Fix list: finding 1 only.

Fresh reviewer: Changes dc2c47f10aa8e3b6589d86f8985b5b651030abd8
