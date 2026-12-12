Title: screens: PL-3b — one plain name per plan on every screen, and one door from Pricing to /trust

**PL-3b (Lead 58's follow-up to PL-3, https://github.com/expat-ready/xpatready/pull/5856, and IR-8, https://github.com/expat-ready/xpatready/pull/5631; both merged).** Web pages and their checks only. No API change; no migration; no new table, column or library.

## Explainer
What changed:
* **(1) One name per plan, everywhere (Lead 58 (1)).** Pricing already shows "Solo", "Team", "Firm" (PL-3). Sign up (plan line and its Change list), the invited sign-up (choice list and plan line), the firm's Billing page heading, the plan-change panel, and our console's Firms and Support pages now show the same plain name. One helper does it: `plainPlanName` in `pricing-included.ts`; the plan-change contract's `plainName` is now that same function (it was a copy). The Sample data ribbon (IR-2a), on every page, still says the values are Sample.
* **(2) One door to /trust (Lead 58 (2)).** IR-8's extra "How we protect your data" link under the Pricing questions is removed: it repeated the trust strip, whose three links already go to /trust. IR-8's browser check now asserts that every /trust link on Pricing sits in the strip and the repeat link is gone.

Why: the founder's Sign up and Pricing should name a plan the same way (Lead 58: "one name per plan, everywhere"), and the page should not offer two doors to the same place.
What could break: a check that reads a displayed plan name. Updated: `journeys/j_89.ts` W4 (Sign up's plan line), `check_pf17_console_browser.ts` (the console's Firms row), `check_ir8_trust_browser.ts` (B, the Pricing link), `check_pf5s_invited_browser.ts` (S8 IV1, the invited plan line). The stored names in the database are unchanged.

**Question for the tech lead:** emails, the stand-in invoice and the Stripe product names (server side: `billing-emails.ts`, `stand-in.ts`, `limit-changes.ts`, `storage.ts`, `stripe-setup.ts`, `batch-invite.ts`) still use the stored name with "(Sample)". They carry no Sample ribbon, so I left them; say if "everywhere" should reach them too (a separate row: it touches the API and its email checks).

## Plan
1. One helper, every screen that shows a plan name (done). 2. Drop IR-8's repeat link (done). 3. Checks: PL-3's browser check gains a Sign up step; j_89, pf17 console and IR-8 updated (done). 4. Suites on fresh copies, records, then a fresh reviewer on the pushed head.

## Done when; stop after 3 tries on any failing step
* `tests/check_pl3_pricing_browser.ts` passes, with the new PL-3b step: Sign up's plan line starts with the Pricing name and its Change list holds every Pricing name, none with "(Sample)".
* `tests/check_ir8_trust_browser.ts` passes: B, Pricing's /trust links are all in the strip, no `[data-pricing-trust]` link.
* `tests/journeys/j_89.ts`, `check_pf17_console_browser.ts`, `check_pf16_plan_change_browser.ts`, `check_pf5s_invited_browser.ts` (S8 IV1 reads the plain name), `check_pf5s1_signup_browser.ts` pass.

Mutation: in `pricing-claims.ts` the walls strip line said as done ("…Walls around case files are in place.", in place of "…are being proven.") → `tests/check_pl3_pricing_claims.ts` fails (run here on this branch: 8 passed, 1 failed, "walls: rests on R1.3 (Partial) but does not say \"being proven\" or \"at launch\"", exit 1); restored, 9/9. This corrects PL-3's round-1 line, which quoted the wording before review round 1 and the scan's 8 checks.

## Checks and results
* Each suite on its own fresh isolated copy, started by its usage line and stopped after (`zsh studio/tools/isolated.sh <name> <port> start …`), live AI off, US$0:
  * `check_pl3_pricing_browser.ts`: 14/14 (exit 0; 13 before plus the PL-3b Sign up step).
  * `check_ir8_trust_browser.ts`: 30/30 (exit 0). `journeys/j_89.ts`: 17/17 (exit 0). `check_pf17_console_browser.ts`: 32/32 (exit 0).
  * `check_pf16_plan_change_browser.ts`: 31/31 (exit 0). `check_pf5s1_signup_browser.ts`: 54/54 (exit 0).
  * `check_pf5s_invited_browser.ts`: 38/40 on the first run (exit 1): S8 IV1's two checks compared the invited plan line with the stored name ("Firm (Sample), yearly"), the page now shows "Firm, yearly". The check now reads the plain name: 40/40 (exit 0).
  * Also walking these pages: `journeys/j_19.ts` 24/24, `journeys/j_20.ts` 66/66, `journeys/j_90.ts` 34/34, `check_ir2a_sample_ribbon_browser.ts` 39/39, `check_r190_invited_signup.ts` 18/18 (each exit 0).
* `check_pl3_pricing_claims.ts`: 9/9 (exit 0).
* `web` `tsc --noEmit`: exit 0. No API file changed.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (exit 0) · `count-any.mjs --against origin/main`: 413, the same as the base (exit 0).
Batch failures covered: none (every suite above passed on its own copy).

Duplicate check: searched `product/BACKLOG.md` (PL-3b is Lead 58's follow-up, no other row), open PRs (none touches these pages' plan names or `pricing-page.tsx`), main's code (`grep -rnE "plan(\\?)?\.name|planName" web/src`: the sites listed above, all changed; the plan-change contract already had a copy of the helper, now one).
Docs read: none (no new library API).
Card unchanged: no entry point, invariant, table or test list changes (one existing helper now imported by more pages; `web/src/MODULE.rows/PL-3.md` already names `pricing-included.ts`).
Migration: none.
Cost: US$0 (no model call, no Stripe call, no priced button).

Touched files (under `prototype/studio/`): `web/src/modules/platform/signup/signup-page.tsx`, `invited-page.tsx`, `pricing-page.tsx`, `web/src/modules/platform/saas/plan-change-contract.ts`, `plan-change-panel.tsx`, `billing-page.tsx`, `web/src/modules/system/firms-page.tsx`, `support-page.tsx`, `tests/check_pl3_pricing_browser.ts`, `tests/check_ir8_trust_browser.ts`, `tests/check_pf17_console_browser.ts`, `tests/check_pf5s_invited_browser.ts`, `tests/journeys/j_89.ts`; and this body file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKosyuFA2z77NP6xXMQK
