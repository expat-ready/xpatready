Title: qa: GJ re-score part 1, addendum — runs of today and questions (follows #7856)

## For the desk at 10:00 IST: what the Maple & Harbour set-up on staging can prove (GJ-RESCORE-SCREENS part 1)

The DEMO-FIRM-MAPLE steps 1-6 (BACKLOG.md:2189) as written already prove these journey steps through the screens on staging, **if each is noted with a shot**:

| Maple step | Proves (journey · step) | Note to add so it counts |
|---|---|---|
| 1 Sign-up page, 2 confirm email | GJ2·1 a firm signs up on a plan; GJ1 "sign-up works while Canada is Active" (not the refusal) | Start from Pricing › Start free trial on a named plan, so the plan is carried. A 503 or no email = PF-5cog / SIGNUP-NO-EMAIL still open: say so and stop that step |
| 3 First sign-in with authenticator | GJ2·2; GJ3·4 staff with MFA (Owner) | — |
| 4 Team › Invite people, 5 invitees set password and authenticator | GJ3·4 staff with MFA; GJ13·P0 joining (by screens) | For QA-623: also record that the pool asks for the authenticator every time (a sign-in with password only is refused). If the plan in 5b has few seats, one planned extra invite past the limit proves GJ2·5 (the refusal in words) |
| 5b Plan, Stripe test card, Active, first invoice Paid | GJ2·3 Checkout subscription; GJ2·4 tax invoice | **Before the card**, save Maple's business address (province) on Plan and billing, so the first invoice carries GST/HST; open the invoice and shoot the tax line |
| 5c Card payments in money settings | GJ3·3 payment account | Do it with Getting paid › Card payments › **Connect**, finish Stripe's test-mode onboarding, and shoot the status reading Active on return (Check again if needed) |

**Staging fact (Lead 21, 06:40 IST 19 Dec):** staging has no program a case can open on (5 released, all assessment only). So every case step (GJ3·5b open cases, GJ10's whole client part, GJ13's case slot) is judged on an isolated copy in this report, and cannot be proven on staging today.

**Extra steps, only if time allows after step 6** (each is short; none touches Maple's filmed people):

* **M-L (GJ3·1):** Owner › My account › Licence: type, body, number, Save; shoot it on Licences.
* **M-B (GJ3·2):** Settings › Branding: logo, colour, sender name, Save; shoot "Branding saved."
* **M-I (GJ3·5a, 5b):** Settings › Import › New import › People with a 2-row Sample CSV (Preview, Import); the Open cases import (GJ3·5b) **cannot run on staging today** (no program opens a case). Rows show in Maple's lists: label them Sample, or skip before the films.
* **GJ10 client steps C1-C9: not possible on staging today** (they need a case, and no staging program opens one). Once a case-opening program is released there, do them on the golden family case made by screens (STAGING-GOLDEN-CASE): C1 the client's email (a `+client` plus-alias) added on the prospect page; C2 the case's Client portal switch on; C3 Invite on the client page's Portal access panel; C4 the invite mail opened in the Maple mailbox, password set on Activate; C5 a wrong password refused, then the right one; Forgot password through the reset mail; C6 answer one question on Home (Still needed drops it); C7 upload one synthetic PDF through the client link; C8 staff send the agreement, the client signs on the provider's page; C9 staff issue an invoice, the client pays with Stripe's published test card (test mode only).

**Not on Maple today:**
* **GJ13 off-boarding (M-S):** needs a spare staff member who is then deactivated (invite, password and authenticator, one task by Add task, Deactivate with a reason and hand-over to the Owner, one click in the spare's open tab, then a sign-in refused). A deactivated person stays on Maple's Team › Inactive, which the films do not want (`evidence/scope-and-films-2026-12-18.md:280`): do it in a separate staging qa firm signed up by screens, or in Maple after the films.
* **GJ2·6-8 failed payment, hold, recovery:** needs a failing test card or a Stripe test clock; do it on a throwaway staging firm, never the filmed one.
* **GJ1 (our console: authoring, approval, release, activation) and GJ3·6 (support visit):** Maple is firm side only; GJ3·6 has no screen anywhere (PF-6sb not built).

## Result (part 1 of 2, R1.80, row GJ-RESCORE-SCREENS)

Records only. Report: `product/qa/reports/2026-12-19-qa-gj-rescore-a-1219.md` (file:line for every step). Main **24a94e2083**. Isolated copies only, live AI off, US$0, no app code.

| Journey | Answer | Steps still missing through the screens | Needs staging |
|---|---|---|---|
| GJ2 Sell and bill a firm | **not proven** | 3 Checkout subscription (API), 4 tax invoice (stand-in), 5 seat limit (SQL), 6-8 failed payment, hold, recovery (SQL) | 1-2 Cognito sign-up and first sign-in (PF-5cog); 6-8 on Stripe test mode |
| GJ3 Firm ready to work | **not proven** | 3 payment account (SQL + API check; Connect screen exists), 6 support visit (API; no screen, PF-6sb) | 4 staff with MFA on the real pool (QA-623) |
| GJ1 Launch Canada | **not proven** | content staff (SQL), authoring, submit/tick/approve, release (API), release behind activation (SQL), sign-up refusal (API) | our staff's real two-step sign-in |
| GJ13 Staff off-boarding | **not proven** | leaver, colleague and their work made by raw SQL (P-1100 (2)); dialog, hand-over and lock-out themselves are screens | S5 sign-in refused on the real pool |
| GJ10 Client portal | **not proven** | client email (triggers-off SQL), portal invite and activation (API), reset link never opened; sign and pay set-up by triggers-off SQL and a Stripe account by SQL | real mail, real e-sign, Stripe test card |

Follows https://github.com/expat-ready/xpatready/pull/7856 (same report; it went to the queue before the runs were added). Runs of today: j_20 66/0, j_21 18/0, j_22 12/0, gj13 10/10, gj10 51/51, gj3 22/23 (QA-1264), check-docs exit 0. None of the five is counted proven because its check is green. Three Questions for the tech lead are at the end of the report. j_19 today: 23 PASS 1 FAIL, the out-of-date line #7848 fixes (not logged again). No new bug rows (the shortcuts are test set-up, not product faults; QA-623 and QA-1264 already open).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiPr5FPpKmMKNmDGkwn
