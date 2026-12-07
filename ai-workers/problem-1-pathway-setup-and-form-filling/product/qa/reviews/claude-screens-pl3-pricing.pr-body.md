Title: screens: PL-3 — Pricing proof: each plan's "What's included" from the plan table, a trust strip to /trust, five questions, plain plan names

**PL-3 (G12 PRICING-PROOF; Lead 56's third track, BACKLOG "Third track" PL-3, full text `design/production-look-research-2026-12-08.md` §3 on branch `lead/2026-12-08` until https://github.com/expat-ready/xpatready/pull/5849 merges).** Pricing page and its public API answer only. No migration; no new table or column; no new library.

## Explainer
What changed: the public Pricing page now shows proof, not just prices.
* **What's included, from the plan table:** each plan card lists its seats and the plan's three `platform_plan_limit` rows in words (active individual cases, active corporate cases, file storage), e.g. Team: "Up to 5 seats · Up to 150 active individual cases · Up to 30 active corporate cases · 25 GB of file storage". GET `/api/public/plans` now adds each plan's `limits` (metric, limit); the page turns them into words in `pricing-included.ts` (null = Unlimited, 0 = "No …", an unknown metric shows nothing). No number is typed into the page: change a limit in the table and the page shows it after a reload.
* **Trust strip:** Hosted in Canada · Walls between firms · Audit chain, each a link to the public Trust page `/trust`.
* **Five questions:** the two that were there (trial end, change plan) plus "Where is our data stored?", "Can another firm see our clients?" and "Can we take our data with us?"; the last three carry "Unconfirmed: no counsel."
* **One claims file** (`pricing-claims.ts`): every strip line and answer names the capability rows it rests on (R1.n in `qa/CAPABILITIES.md`). Where a row is not Works yet the words say so: R1.1 (production hosting in Canada, Partial) → "at launch"; R1.3 (walls around case files, Partial) → "being proven".
* **Plan names without "(Sample)"** ("Solo", "Team", "Firm"): the page's Sample data ribbon (IR-2a, on every page) and the lead line "Plan names and prices are Sample." label them. The row says "in demo mode"; main has no demo-recording switch yet (IR-1 not merged), so the plain name shows always on Pricing, as IR-2a did elsewhere. Sign up still shows the stored name.

Why: the production-look research's G12: an investor or a firm reading Pricing sees what each plan holds and why to trust it, and every claim is one qa has proven or is marked as not yet.
What could break: a check that reads a card's name or digits. qa's `tests/journeys/j_89.ts` (R1.89) read the stored name on the card and allowed only seats, trial and price digits; it now reads the plain name and allows the plan's stored limits (from `platform_plan_limit`) too. Passes 17/17.

**Dependency: /trust is IR-8 (https://github.com/expat-ready/xpatready/pull/5631, not merged).** The strip links to `/trust` as the brief says; on this head the address answers 200 and opens the app's "Page not found" until IR-8 merges. The browser check says which state it found, and once `/trust` is routed it fails if the link lands on "Page not found". IR-8 also adds one line to `pricing-page.tsx` (a "How we protect your data" link after "Already have an account?"); this PR leaves that line and its neighbours unchanged, so the two should merge cleanly. If both land, the Lead may keep or drop IR-8's extra link (it duplicates the strip).

## Plan
1. API: the plan's limits ride along on GET /api/public/plans (done). 2. Page: What's included, trust strip, five questions, plain names; one claims file (done). 3. `check_pl3_pricing_claims.ts` (claims scan) and `check_pl3_pricing_browser.ts` (browser check) (done). 4. j_89 updated (done). 5. Suites, records, then the fresh reviewer on the pushed head.

## Done when; stop after 3 tries on any failing step
* `tests/check_pl3_pricing_browser.ts` passes: P1 every plan card shows >= 3 What's included items (4 each: seats and three limits), exactly the plan table's values, and a limit changed in the table shows after a reload with no deploy (read before the change too, P-606); P2 the trust strip shows the three items, each linking to /trust, the address answers 200 and opens with no page error (the /trust page itself: IR-8); P3 five questions with the claims file's words, the counsel line on exactly the three legal answers; P4 no "(Sample)" in a plan name, the Sample data ribbon shown; P5 1440 and 375 px, no sideways scroll, axe no serious or critical, no page error.
* `tests/check_pl3_pricing_claims.ts` (the claims scan) passes: every row named exists in qa's pinned statuses; a claim on a row not yet Works says "being proven" or "at launch"; five questions and three strip items; with a planted fail for each rule.
* `tests/journeys/j_89.ts` (R1.89) still passes.

Mutation: in `pricing-claims.ts` the walls strip line said as done ("…inside its own firm, case files included.") → `tests/check_pl3_pricing_claims.ts` fails (run here: 7 passed, 1 failed, "walls: rests on R1.3 (Partial) but does not say \"being proven\"", exit 1); restored.

## Checks and results
* Isolated copy `screens_pl3` on :4597 (`zsh studio/tools/isolated.sh screens_pl3 4597 start --ttl 60 PLATFORM_IDENTITY=local`), live AI off, US$0:
  * `tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pl3_pricing_browser.ts screens_pl3 4597`: 13/13 passed (exit 0).
  * `tsx … studio/tests/journeys/j_89.ts screens_pl3 4597`: 17/17 passed (exit 0).
  * `tsx … studio/tests/journeys/j_90.ts screens_pl3 4597`: 30/32 (exit 1). Its pricing step (W1) passes; the two fails are W4, our staff's private sign-up link, 401 "Sign in first", because this copy was not started with `PLATFORM_SYSTEM_IDENTITY=local` as j_90's usage line asks. Not this change; CI runs j_90 with its own start line.
* `tsx … studio/tests/check_pl3_pricing_claims.ts`: 8/8 passed (exit 0).
* `run-suites.sh --changed origin/main..HEAD`: SUITES_RESULT
* `web` `tsc --noEmit`: exit 0. `api` `tsc --noEmit` ran out of node's default heap in this container (the known P-214 case); CI's `types` job runs it with the larger heap.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (exit 0) · `count-any.mjs --against origin/main`: 413, the same as the base (exit 0).
* Walk at 1440 px: Pricing → each card's What's included → a strip link → /trust ("Page not found" until IR-8) → back to Pricing, by the browser check above; screenshots in `product/screens/PL-3/screenshots/` (git-ignored, on this copy).

Duplicate check: searched `product/BACKLOG.md` (PL-3 is the only row; PF-5s/R1.89 built the page), `product/history/BACKLOG-done-*.md` (no PRICING-PROOF, PL-3 or G12), open PRs (only https://github.com/expat-ready/xpatready/pull/5631 IR-8 touches `pricing-page.tsx`, one link line, see Dependency), main's code (`git grep` of pricing, "What's included", platform_plan_limit in web: none on the page), `qa/BUGS.md` (no open pricing bug); none.
Docs read: none (no new library API; Prisma `include` with `orderBy` on a relation and zod `.default` are already used in this app).
Card: `web/src/MODULE.rows/PL-3.md` (Entry points `pricing-included.ts`, `pricing-claims.ts`; Tests the two PL-3 checks) and `api/src/platform/MODULE.rows/PL-3.md` (the `limits` on GET /api/public/plans; Tests the browser check and j_89).
Migration: none.
Cost: US$0 (no model call, no Stripe call, no priced button).

Touched files (under `prototype/studio/`): `api/src/platform/firms/signup.ts`, `web/src/modules/platform/signup/api.ts`, `pricing-page.tsx`, `pricing-included.ts` (new), `pricing-claims.ts` (new), `tests/check_pl3_pricing_browser.ts` (new), `tests/check_pl3_pricing_claims.ts` (new), `tests/journeys/j_89.ts`, the two `MODULE.rows/PL-3.md`; and this body file.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKosyuFA2z77NP6xXMQK
