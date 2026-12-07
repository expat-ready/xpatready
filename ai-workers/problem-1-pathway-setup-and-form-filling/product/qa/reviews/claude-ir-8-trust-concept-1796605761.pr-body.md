Title: records: IR-8 — Trust page concept (firm side and public /trust), challenged and reviewed

**What and why.** Row IR-8 (Lead 44 via the Founder desk, 7 Dec; second track; the investor-ready audit's fix 8, `product/design/investor-ready-audit-2026-12-07.md` §3, PR #5503). This adds the concept for a Trust page: `product/screens/IR-8/concept.md`, its board `design/layout.html`, and an independent challenger's `challenge.md`. The page lives at My account › Trust (every role reads it) and at a public `/trust` linked from Pricing. It has five cards: Walls between firms, Hosted in Canada, Audit chain, Sign-in, Your data. Every claim names its capability row. Nothing claims more than `qa/CAPABILITIES.md` says, and every row that is not Works shows "In progress" (today R1.1, R1.3, R1.5, R1.97). All security wording is marked "Unconfirmed: no counsel". It adds two read-only routes: `GET /api/platform/trust/live` (the wall counts and probe; region and the 7-day sign-in count ride on it) and `POST /api/platform/trust/verify-chain` (Verify now: the firm's own chain, writes nothing, bounded). Records only: no app code, no migration.

**Plan.** Skill screen-concept: (A) concept and board; (B) an independent Opus challenger in a fresh context; (C) the Lead approves after the challenge (P-223 (4)). Then an Opus reviewer on the exact head (P-303).

**Checks and results:**
* Challenger (Opus, fresh context, skill §B). Round 1: **Build after these changes**, with 2 Blockers and 6 Majors:
  * B1: the checker's state table is walled from the app role.
  * B2: only `firm-scope.ts` may set the firm.
  * M1: the counts must class tables as the walls suite does.
  * M2: the probe sample must leave out the shared tables.
  * M3: four sentences said more than their rows.
  * M4: the two-step setting is fixed, so not a live check.
  * M5: Verify now was unbounded in a request.
  * M6: the Sample firms' chain is keyed elsewhere.
  * All were accepted and answered in the concept (Lead response in `challenge.md`).
  * Round 2: **Build as is**. Its 4 minors (n1-n4) are folded in.
* Reviewer (Opus, fresh context), four rounds:
  * Round 1 on b63825d2: Request changes. Ticked lines rested on Partial rows, and the BR-3 test needed the walls suite's classes moved to a shared file. Six nits.
  * Round 2 on 6b85c7cb: Request changes. N1: the Walls sentence still claimed R1.3's cross-firm refusal. Plus 2 nits.
  * Round 3 on 2ee6318d: **Approve**, no findings.
* Files the concept says already exist were checked present: workspace.tsx PUBLIC, account-sections.ts, routes.tsx, export-page.tsx, pricing-page.tsx, firm-scope.ts, config/settings.ts, verify.ts, settings.ts:257-261. Records only. Nothing was run in the app. US$0.

**Build PR touch list** (named in concept.md; nothing outside it):
* **New:**
  * `api/src/platform/trust/{routes,service,walls,chain-read}.ts`
  * `api/src/features/trust.ts`
  * `web/src/modules/platform/trust/{trust-page.tsx,public-trust-page.tsx,claims.ts,contract.ts}`
  * `tests/check_ir8_trust.ts`, `tests/check_ir8_trust_claims.ts`, `tests/check_ir8_trust_browser.ts`
  * `tests/lib/walls-classes.ts`
  * three `MODULE.rows/IR-8.md` fragments
* **Changed (a few lines each):**
  * `api/src/platform/firm-scope.ts`: export `probeWalls`. Risky path: Claude Code Review must pass.
  * `api/src/platform/config/settings.ts`: optional `AWS_REGION`.
  * `web/src/modules/platform/routes.tsx`
  * `web/src/modules/platform/account-sections.ts`
  * `web/src/components/workspace.tsx`: PUBLIC.
  * `web/src/modules/platform/saas/export/export-page.tsx`
  * `web/src/modules/platform/signup/pricing-page.tsx`
  * `tests/check_pf12_walls.ts`: imports its classes from the shared file, no behaviour change.
* **Untouched:** `api/src/person-link*.ts`, `api/src/features/case-firm-door.ts`, `prisma/**`, `deploy/**`, `tests/check_pf120_*`, `api/src/platform/identity/**`, billing and Stripe files. No migration.
* **Waits:** the build starts once this concept merges. Its PR merges only after R1.3's #5534 (CS-W4 part 2) merges.

**Before and after:** the board `product/screens/IR-8/design/layout.html`, open it in a browser. Nothing in the app changes.

**On the demo:** nothing.

**Cost:** US$0. Live AI off; no priced button (P-175).

**Risk:** low. Records only.

**How to revert:** revert this PR.

**Questions** (also as 'Question for the tech lead' PR comments, each with my recommendation):
1. May `firm-scope.ts` gain one export, `probeWalls`? It takes no firm id and makes its own random uuid. This is a risky path: Claude Code Review must pass. Recommended: yes.
2. Should "See which" (the names of the tables still to wall) show for Owner and Admin only? Recommended: yes.
3. Verify now does bounded synchronous work inside a request: 15 s deadline, one run per task, one per firm per 60 s. That needs an exception to STANDARDS §4. Recommended: yes, recorded as a Lead exception.

**Done when:** `screens/IR-8/concept.md` and the challenger's verdict merge as records, with the build PR's touch list named. The Lead approves after the challenge (P-223 (4)) and answers questions 1-3.

Duplicate check: read origin/main 4c63099b (7 Dec); no `screens/IR-8` and no Trust page concept or route (`/trust`, `platform/trust`) on main; the IR rows are not yet in main's BACKLOG.md (given by Lead 44 through the desk); no open PR names IR-8.

Reviewer: Approve 2ee6318db743a3880d06b2bda89949d5a04bb2cb (Opus reviewer, round 3 of its review, P-303). This body file is the only file in the commit after 2ee6318d: the Lead posts the Reviewer line on the head the Lead reads (P-911).

Second track: the PR stays unlabelled until the Lead labels it.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKovTAtRhpmWoYxcL5oF
