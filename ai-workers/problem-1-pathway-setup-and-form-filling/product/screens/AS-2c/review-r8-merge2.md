# AS-2c review, round 8 (diff only): second merge of main and migration re-stamp

**PR:** #5102 (AS-2c, "Share with client" API) · branch `claude/funny-gauss-hsh1ns` · head `4f0bc5974afa39d4e767028033392100cce85da6`
**Scope:** only what changed in the PR's result between 0397ae9518 (approved code at eb30e0b0a9, `review-r7-c4.md`; 0397ae9518 added only records) and 4f0bc5974a: `git diff 0397ae9518 4f0bc5974a -- $(git diff --name-only origin/main 4f0bc5974a)`. Also checked: does anything main brought in (50787a2af..2bde24aac7) interact with AS-2c's code? Root `REVIEW.md` rules.
**Reviewer:** reviewer role (agent), 5 Dec 2026. I ran no DB suites and no servers (as the prompt says). No journey run: this round changes no screen, route or code path (one directory rename and three name strings), so the round-2 reviewer journey score stands: **9/10** (`journey-test-reviewer-2026-12-05-r2.md`).

**Summary: 0 Important, 1 Nit, 0 Pre-existing.**

## What changed in the PR's result
I compared the PR's whole diff before and after: `git diff 50787a2af 0397ae9518` (old base) against `git diff origin/main 4f0bc5974a` (new base 2bde24aac7, which is an ancestor of head). Apart from the migration name, the two diffs are identical, line for line. The name change is in:
* `prisma/migrations/20261205143000_… → 20261205174000_shared__as2c_assessment_share/migration.sql`: a pure rename, 100% similar, SQL unchanged.
* `…/rollback.sql:3,7`: the psql path and the `_prisma_migrations` row name use the new name. The rollback still deletes the right row.
* `tests/check_as2c_client_copy.ts:21`: `NEW` uses the new name, so the suite applies and checks the new directory.
* `product/screens/AS-2c/pr-body.md:1,102`: the new name (see Nit 1).

Nothing still uses the old name in the code: `grep 20261205143000` finds it only in `pr-body.md:3`.

## What main brought in, and whether it touches AS-2c
* **Migration order:** `migration-slots.py check origin/main..HEAD` gives **PASS**: one new migration, after main's newest, 20261205161700 (exit 0). pf117's migration (`20261205161700_shared__pf117_staff_invites`) creates and constrains only `plat_system_staff_*` tables and their RLS. It does not touch `fo_assessment*`, `xr_wall_reader`, PF-12's wall functions or any table AS-2c reads, so AS-2c's migration means the same after it.
* **Files AS-2c changes or depends on:** main made no change, between 50787a2af and 2bde24aac7, to `api/src/front-office/**` (including `erase/eraser.ts`, `export/sections.ts` and `assessment/service.ts`), `ports/**` (render, files, audit, eligibility, contracts), `platform/settings.ts`, `platform/audit`, `platform/http`, `platform/identity`, `platform/calendar`, `platform/firm-scope.ts`, `features.ts`, `core.ts`, `prisma/schema/front-office-assessment.prisma`, `tests/check_pf28_inputs.ts`, `tests/pf28-allow-list.json` or `tests/journeys/j_107.ts`. I checked each with `git diff --stat 50787a2af origin/main -- <paths>`.
* **Features registry:** main changed only `features/platform-system-identity.ts` (PF-117 adds `SystemInviteController` and `StaffInvites`). That is a different feature file. It uses no AS-2c token (`SHARE_PDF`, `SHARE_DOCUMENT_RENDER`) and no AS-2c route. The builder's features_registry run on head was 27/0.
* **Other main changes** (PF-114 banner, PF-20s automatic messages, PF-117 invites, qa probes) are in platform, system and web files that AS-2c neither changes nor imports.

The builder's runs on 4f0bc5974a match a change of this size: as2c 39/39, pffp_pdf 41/41, fo15b 40/0, pf11 71/0, pf21d 84/0, features_registry 27/0, j_107 23/23 on a fresh copy, additive 59/0.

## Findings
1. **Nit** (bug class: a record rewritten so it states something false; a symptom of a blanket rename). `screens/AS-2c/pr-body.md:102` now says the migration was "re-stamped to `20261205174000_…` at 61b5e087c8". At 61b5e087c8 the stamp was `20261205143000`. `pr-body.md:3` still says `20261205143000` (after 20261205130010), so it now contradicts line 1. Neither line records this second merge (f4870dcbbb) or the re-stamp after 20261205161700 (da51146586 / 4f0bc5974a). **Fix:** put `20261205143000` back on line 102. On line 3 (or in a new "After #4951 merged" paragraph), add: "merged origin/main (2bde24aac7) at f4870dcbbb, clean; re-stamped to `20261205174000` after main's newest 20261205161700 at da51146586; migration-slots PASS; suites as listed". Records only. This does not block.

Nit 1 from round 7 (the FO-5p owner comment) is unchanged by this diff and stays as recorded there.

Verdict: Approve 4f0bc5974afa39d4e767028033392100cce85da6
