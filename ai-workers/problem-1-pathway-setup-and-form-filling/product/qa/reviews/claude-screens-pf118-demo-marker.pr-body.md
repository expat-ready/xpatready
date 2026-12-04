Title: screens: R1.118 — PF-118 part 1: the Demo firm marker (system/firm:edit, Internal $0 plans only, no paid plan while marked) (migration)

migration: 20261204124500_shared__pf118_demo_firm (one new table, two functions, two triggers, one key seeded; additive)

**What and why.** Item R1.118 (platform analytics), backlog row PF-118, part 1 (schema + runtime: the Demo firm marker). SA-2-40 has our Platform Owner or Admin mark a firm as a demo firm so it is left out of every Business number (SA-9-23); part 2 reads the marker. Main has no marker and no `system/firm:edit` key.

**What changes**
* **The key:** `system/firm:edit` (SA-07 Appendix A, the Firms row that edits a firm record: Own, Adm), seeded on `platform-owner` and `platform-admin` only.
* **The routes:** `POST /api/system/firms/:id/demo` and `/demo/clear`, each with a written reason (PF-28's `ReasonBody`, strict), `@SystemChange` and `@ChangesFirm`, as PF-27's lock. Set: 409 `ALREADY_DEMO`, or 409 `DEMO_NEEDS_INTERNAL_PLAN` (in words naming the firm's plan) unless the live subscription is on an Internal ($0) plan. Clear: 409 `NOT_DEMO`. Each change writes one line on the firm's trail (no reason there, as PF-27 keeps it neutral), our console's ALLOWED line with the reason, and the firm's `platform.bypass` line (use `platform.console.demo-firm`, declared in `demo-firm.bypass.ts`).
* **No paid plan while marked:** PF-16's plan change refuses it in words (409 `DEMO_FIRM`) before billing is asked; every other path that writes `plan_id` (a booking's renewal apply, sign-up, a direct write) is refused by the trigger `platform_subscription_demo_paid`. Moving between $0 plans stays allowed.
* **Schema (`platform-demo-firm.prisma`, its own file):** `platform_firm_demo` (firm, reason up to 500, set by `ourstaff:<id>`, set at). PF-12's wall (forced policy, firm first); a firm's role cannot write it; only `xr_staff_bypass` inserts or deletes. A trigger also refuses a marker unless the live plan is $0. `rollback.sql` beside it.
* **Console:** the firm list's `FirmHealth` gains `demo: true|false`.

**Sample reading:** Internal ($0) = both prices 0 or empty (main has no plan coded Internal).

**Plan** (as built): schema + migration → `demo-firm/` (bypass use, service, routes, `plan.ts`) → feature wiring → plan-change 409 → `firms.ts` flag → `tests/check_pf118_demo_marker.ts` → `MODULE.rows/PF-118.md`.

**Done when** (BACKLOG PF-118 part 1; each line has a pass and a fail case in `tests/check_pf118_demo_marker.ts`):
* only the Owner and Admin hold `system/firm:edit` after the migration;
* the Owner and Admin set the marker on a $0-plan firm with a reason and an audit line (pass); Support, Billing and a firm's Owner are refused (fail);
* a paid-plan firm cannot be marked (fail, in code and in the database);
* a marked firm moving to a paid plan is refused (fail), and goes through once the marker is cleared (pass);
* the migration applies, rolls back in one transaction and applies again, and `prisma migrate diff` names nothing.

Stop after 3 tries on any one failing check, then ask the tech lead.

Mutation: the plan change's demo check switched off (`if (false && await …)`) -> check_pf118_demo_marker fails "PF-118 fail (SA-2-40): PF-16's plan change refuses a marked firm moving to a paid plan → 409 DEMO_FIRM …" (18/1, exit 1)

**Checks:** `check_pf118_demo_marker.ts` 19/0 · SUITES_LINE · TYPECHECK_LINE.

**On the demo:** no screen yet (part 3 is the Business page). At :4400 as the Sample Platform Owner: `POST /api/system/firms/<id>/demo` with `{"reason":"Sample"}` on a firm on a $0 plan.

**Cost:** US$0 (no model call).

Duplicate check: searched BACKLOG*.md, history/BACKLOG-done-*.md, open PR branches on origin (none on demo or pf118), main's `api/src/platform/` and `prisma/schema/`, and qa/BUGS.md. None found.

Docs read: none (no new library API)

Card: `platform/MODULE.rows/PF-118.md` adds the table, entry points and test. No frozen line is touched.

No `Completes:` line: R1.118 still needs part 2 (the numbers that leave demo firms out) and the screens.

**Questions** (for the tech lead):
1. Internal ($0) is read as both prices 0 or empty. Recommendation: keep it until a plan coded Internal exists.

**Explainer**
What changed: our Platform Owner or Admin can mark a firm on a free internal plan as a demo firm, with a reason, and clear it again. A marked firm cannot move to a paid plan.
Why: SA-2-40: demo firms must stay out of the platform's business numbers; part 2 uses this marker.
What could break: a firm marked Demo cannot change to a paid plan until the marker is cleared. Nothing changes for unmarked firms.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01Ln6TiSVqfacs5xFseUDyFi
