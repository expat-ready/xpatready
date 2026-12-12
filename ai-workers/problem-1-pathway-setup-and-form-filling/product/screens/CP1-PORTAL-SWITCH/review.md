# CP1-PORTAL-SWITCH review, round 1

Reviewed: branch `claude/runtime-cp1-portal-switch`, head `7ab87d7ec5d229aa4eb3ebdfde005b3453d20b38`, against `origin/main` `529f51a041` (the branch contains it).
Reviewer: a fresh reviewer agent that did not build this row. Root `REVIEW.md` applies (severity, rounds, stopping). **Risky PR** (REVIEW.md §5: permissions and a migration), so every Important must be fixed, or resolved with a one-line reason, before Approve.

**1 Important, 2 Nit, 0 Pre-existing**

Scope: a runtime row with no screen (additive migration, staff API routes, a firm setting, a read port). The screen-review dimensions (1440 walk, layout, copy on screen) and the journey test do not apply. **Journey score: not applicable** (no screen and no client or staff journey to walk; on the caller's instruction no journey was run, so there is no score out of 10).

## What I checked
* The whole diff (9 files, +388 −2). Every file belongs to the row (judgement rule 12: files in the diff belong to the row).
* Reran the row's test myself on this commit: `npx --prefix studio tsx --tsconfig studio/api/tsconfig.json studio/tests/check_cp1_portal_switch.ts` → **28 passed, 0 failed**, the same as the builder's run.
* Migration: `ALTER TABLE "platform_client_case_visibility" ADD COLUMN "portal_on" BOOLEAN;`. It is additive, nullable, runs no data statement and does not rewrite the table. Its stamp `20261213010000` is later than the newest migration on today's `origin/main` (`22734b5a84`: `20261212150100_cases__rq04_client_kind_match`), so the P-600 rule (migration stamp later than every migration on main) holds. CP9-1 already covers the table with forced row-level security (the `pf12_firm` policy), the firm-first trigger, the case trigger and the unique key on `(firm_id, case_id)` (`20261208160000_…cp91_seats/migration.sql:65, :140, :151-155`). The rollback is correct.
* Permissions: `@PermissionKeys(VISIBILITY_KEY)` on GET and PUT for the case switch, and `POLICY_KEY` on GET and PUT for the default (`portal-switch.ts:113-123`). The keys and their role seeds match SA-06 v3.20:1400-1401 (Owner, Admin and Case Manager for configure-visibility; Owner and Admin for configure-policy). The test proves both 403s, the 401s and the client-token refusal.
* Firm isolation: `ownCase` filters on `firmId` and gives one 404 for another firm's case, an unknown id or a malformed id (`portal-switch.ts:100-104`). The raw `for update` select is firm-scoped. The read port uses `firmScope`. Every handler runs in `withFirm`. The test's SW2 and SW5 fail cases prove this.
* Audit: one `auditEvent.record` per real change, in the same transaction, with before and after (`portal-switch.ts:72-79`). Setting the value it already has writes nothing. The default writes its line through the settings home (`writeSetting`). Refused requests write nothing (SW4).
* Client read: `GET /api/portal/cases/:id` gains `portalOn` (`service.ts:149-150`). The field is additive and computed only after the client's own-case check.

## Findings

### 1. Important: the firm default changes existing cases, but the source makes it a default for new cases only
* **Where:** `api/src/platform/client-identity/portal-switch.ts:44-49` (`own ?? firmDefault`, read live on every call). Also `:90-96` (`setDefault` changes only the setting). The schema comment at `prisma/schema/platform-client-identity.prisma:168-170` and the migration comment at `migration.sql:4-5` describe the same design. The test asserts the behaviour at `tests/check_cp1_portal_switch.ts:149-150` (SW3: "the default now applies to case A2"; A2 is a case that existed before the default changed).
* **Bug class:** behaviour differs from the source (a retroactive default). The same class covers a state change with no audit line.
* **Evidence:** SA-06 v3.20:1400 defines `agent/portal:configure-policy` as "Set the firm's default for the portal switch **on new cases**". AG15-D9 point (3) (TEMPLATE-MAP 2026-10-10:1543) names the setting "**New cases**: client does their items in the portal — on / off" and stores it as "the firm-default row of `PortalVisibilityConfig`". The row's Done when says the same: "the firm default applies to a **new** case". In this build a null or missing row follows the setting live. When an Owner turns the default on, every existing case staff never set (open or closed, in every year) switches on for its client at once. Each case then shows the client its to-dos once CP1-PORTAL-TODO reads the port, and no audit line is written for any of those cases. Turning the default off hides them all again. The per-case switch is a decision about what a client sees, and a firm-wide setting must not change it silently. Judgement rule 103 (claims checked against the sources) applies.
* **Fix:** make the default apply when a case is created and leave existing cases alone. Either:
  * (a) when a case opens, write its visibility row with the current default, and keep the existing null or missing rows reading as off, as CP9-1 says ("no row reads as every switch off"); or
  * (b) in `setDefault`, in the same transaction and before the setting changes, write the old effective value into every one of the firm's cases whose `portal_on` is null (`insert … on conflict (firm_id, case_id) do update set portal_on = excluded.portal_on where platform_client_case_visibility.portal_on is null`), so that only cases opened later follow the new default.

  Then replace SW3's A2 assertion with its opposite: an existing case keeps its value after the default changes (fail), and a case opened after the change reads the new default (pass, as A3 does now). Change the comments at `portal-switch.ts:3-4`, the schema and the migration to match. If the builder believes the live behaviour is intended, take the question to the tech lead in the PR with the SA-06:1400 quote. Do not keep it silently.

### 2. Nit: the lock comment promises more than the code does
* **Where:** `portal-switch.ts:68-75`.
* **Bug class:** race (a read, then an insert, with no lock on a missing row).
* The comment says the row is "locked so two requests write one line each, in order". When no row exists yet, `select … for update` locks nothing. Two first-time PUTs on the same case both reach `create`. The unique key `(firm_id, case_id)` refuses the second, and `main.ts:221` answers it with a 409 "Already exists… Reload". The data and the audit trail stay correct, so this is only the comment's claim. **Fix:** insert first with `insert … on conflict (firm_id, case_id) do nothing`, then `select … for update`, as `platform/automation/engine.ts:99` does. Or correct the comment.

### 3. Nit: SW5's cross-firm fail case passes for the wrong reason
* **Where:** `tests/check_cp1_portal_switch.ts:162`.
* **Bug class:** a test that proves too little.
* `port.isOn(FA, C1) === true` passes because firm A's default is on and C1's row is also on, so leaking C1's row would give the same answer. **Fix:** set C1 to the opposite of firm A's default before this assertion, for example by switching C1 off, so that a leak changes the result.

## Done when, line by line
| Line in the row | Proved by | Status |
|---|---|---|
| A key holder turns it on; the client's portal read sees it (pass) | SW1, `:127-130` | Proved |
| Without the key → 403 (fail) | SW1, `:122-126` | Proved |
| Another firm's case → 404 | SW2, `:135-137` | Proved |
| The firm default applies to a new case | SW3, `:153-155` (A3) | Proved for a new case. SW3 `:149-150` also asserts that the default applies to an existing case, which contradicts the source (finding 1) |
| Each change writes one audit line | SW4, `:169-178` | Proved |
| Migration stamp later than every migration on main (P-600) | SW6, `:43`; checked against today's main | Proved |
| Breaker run (permissions) | No result in the PR body | Open (see Questions) |

## Questions (left-out work, REVIEW.md §1)
1. **Breaker run:** the row's Done when lists "breaker run (permissions)". The PR body's "Checks and results" records none. The `screen-breaker` run for permissions and schema (WAY-OF-WORKING.md:11, :24) still has to be posted before merge.
2. **Setting the default when a case is created:** fix (a) in finding 1 needs code in the case-open path, which this row does not touch. If the builder chooses (a), name that path in the PR.
3. **Still left out, and already named in the PR:** the staff screen for the toggle and the default, the messaging and firm-produced-documents switches, and hiding anything from the client (CP1-PORTAL-TODO). The default's starting value (Sample off) remains open in the sources (AG-15 D3 Q5). Off is a reasonable choice.

**Verdict: Block** (in the words of REVIEW.md §4, Changes: one open Important that has a clear fix). The open Important is finding 1. On this risky PR it must be fixed, or resolved with a one-line reason the reviewer accepts, before Approve.

Reviewer: Changes 7ab87d7ec5d229aa4eb3ebdfde005b3453d20b38
