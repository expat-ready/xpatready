Title: runtime: STAGING-NO-SEED-DEMO — staging's seeded firms are check-only and never shown in a demo (P-1100 (3), P-1096 (4))

App code changed (the staging reset, our console's two firm lists, one firm setting); no migration, no schema, no API shape, no money or permission change. Live AI off, US$0.

## For the founder (three lines)
1. On staging, the seeded test firms (the "Sample immigration firm", the "Sample solo practice" and the "Demo firm (Sample)") no longer appear in our console's Firms list, its privacy firm pickers or the support queue; they stay on staging for the automated checks only.
2. The automated checks still sign in to those firms exactly as before; nothing about signing in changed.
3. The Local copy and production are unchanged (the Local copy never runs the staging reset; production has no seeded firms).

## Explainer
What changed:
* `api/src/platform/settings.ts`: a new firm setting `platform.check_only` (boolean, default false), changed only with `system/settings:manage`, which no firm role holds. A setting, not a column: no migration.
* `api/src/platform/check-only.ts` (new): `markCheckOnly` sets it to true on the seeded firms (`sample-firm`, `sample-solo`, `sample-demo`) through the settings write path. Each mark gets its own audit line (actor `system:staging-reset`). A firm already marked is left as it is, and a firm that is not there is skipped. `checkOnlyFirmSql` is the clause a firm list adds.
* `tools/staging-reset.ts` step a (`seedSampleFirms`, lines 210-217 in the brief): loads the seeded firms as before, then marks them. Its line says which firms it marked.
* `api/src/platform/identity/demo-reset.ts`: the settings step (`resetSampleFirmSettings`, the reset's step c) keeps the mark. The mark is not a seed value, so the step does not set it back to false.
* `api/src/platform/system-console/firms.ts`: the console's firm list (`GET /api/system/firms`) leaves a check-only firm out. That list feeds the Firms page and the two privacy firm pickers (`?q=`). One firm asked for by its id still opens.
* `api/src/platform/system-console/support.ts`: the support queue (`GET /api/system/support/tickets`) leaves a check-only firm's tickets out, and so does its count ("Page x of y · N tickets"; review r1 I1). Its firm filter is built from those rows. One ticket asked for by its id still opens.

The paths in the brief, as they stand on main (an Explore pass over web/src and api/src):
* **Firm pickers**: our console's Firms list, the two privacy pickers and the support queue's firm filter. Filtered here (P1, P2).
* **Try page**: none on main. There is no `/try` route and no Try ExpatReady page. TRY-PAGE-WHOS-WHO (P-1096 (5)) builds it, and it should read `checkOnlyFirmKeys` / `checkOnlyFirmSql`. See Questions.
* **Front door's demo links**: none name a seeded firm. The front door is static and links only to /pricing, /home and /sign-up, and the footer has no firm link. The one seeded-firm demo link, DEMO_MENU's `/book/sample-firm`, is already drawn only on a Local copy (`useDemoOn()`, not while recording). The check pins all three (P3).
* **Firm lists a signed-in firm member sees**: none exist. One email belongs to one firm, every firm page is walled to its own firm, and the console's firm list refuses a firm session with 403 (P4).
* Not changed: public pages a viewer reaches only by typing the address (`/book/sample-firm`, `/portal/sample-firm/...`, branding) still answer on staging. No screen links to them. See Questions.

Why: P-1100 (3) and P-1096 (4) (founder, 18 Dec: "Yes, three fixes", "Yes, industry way"): script and test accounts stay for automated checks only and are never shown in demos. Maple and its golden case are made through the screens (STAGING-GOLDEN-CASE, amended). Brief: Lead 17, STAGING-NO-SEED-DEMO (P-1102 NOW list).

What could break:
* An automated check that finds a seeded firm *through* the console's firm list or the support queue on staging. I searched for this and found none: the staging walk, the deactivation walk, deploy-smoke and staging-member sign in by email or firm key. The local suites that read these lists (check_pf17_console, check_pf17_support and others) run on databases the staging reset never touches, so nothing there is marked.
* The mark appears only once the staging reset runs on staging after this merges (`staging-reset.yml`, `dry_run: false`, from main, by hand). Until then the seeded firms still show. AWS staging never runs the start-up seed (`service-checks.ts`: "PLATFORM_SAMPLE_SEED is set: no Sample firms on AWS"), so the reset is the only place they are made.

## What and why
* Files: `api/src/platform/check-only.ts` (new), `api/src/platform/settings.ts`, `api/src/platform/identity/demo-reset.ts`, `api/src/platform/system-console/firms.ts`, `api/src/platform/system-console/support.ts`, `tools/staging-reset.ts`, `tests/check_staging_no_seed_demo.ts` (new), `api/src/platform/MODULE.rows/STAGING-NO-SEED-DEMO.md` (row file, P-712).

## Done when
* One test per path: `tests/check_staging_no_seed_demo.ts` **20/20, exit 0** (scratch database, small Nest app). R1-R2, P1, P2 fail when a check-only firm shows. P3 and P4 are guards: those paths hold no seeded firm on main, so they pass without this change and fail if one is ever added:
  * R1: the reset's firms step marks the three seeded firms, with one audit line each, and does not mark the qa test firm.
  * R2: the settings step keeps the marks.
  * R3: a second run marks nothing again.
  * P1: the console's firm list and the privacy picker search have no check-only firm. The list is checked through the service and through the route as our Platform Owner, and one firm by id still opens.
  * P2: the support queue has no check-only firm's ticket, its count counts only the tickets it lists, and one ticket by id still opens.
  * P3 (guard): the front door, the footer and the Try route name no seeded firm, and the one seeded demo link is Local-only.
  * P4 (guard): a qa test firm member meets no firm list.
  * S1: the automated sign-in to a check-only firm still works (sample-firm's Owner and sample-solo's representative get a session, and `/api/platform/me` answers 200).
  * L1: on a Local copy, the start-up seed and the demo reset's settings step mark nothing, and the console still lists every seeded firm.
* After the staging deploy (not this PR; the Lead or desk dispatches `staging-reset.yml` with dry_run false from main): a staging walk signed in as a qa test firm (not Maple) sees no seeded firm anywhere, and the automated checks still sign in to the seeded firms. Run ids to be quoted on this PR.
* Stop after 3 tries on any step: at most 2 tries were used on any step (the check's first run stopped at its own `dropdb`, which other connections were still holding; `--force` fixed it).

## Mutation
Each mutation was run against the same check, and each turned it red:
* Drop `AND NOT ${checkOnlyFirmSql("f")}` from `system-console/firms.ts`: **P1 FAILS** (the list and the route), 17/19.
* Drop the clause from `system-console/support.ts`'s list: **P2 FAILS**, 18/19 (at the first head).
* Drop it from the queue's count: **P2's count line FAILS**, 19/20.
* Drop the `CHECK_ONLY` skip from `identity/demo-reset.ts`: **R2 FAILS** (and R3), 17/19.
* Drop `markCheckOnly` from the reset's firms step: **R1, R2, R3, P1, P2 FAIL**, 12/19.
* With the change: 20/20.

## Checks
* `run-suites.sh --changed origin/main..HEAD` chose 1,092 suites (settings.ts is shared), which is the ALL case. As /next §4 says, I ran the touched files' own suites and the PR's GitHub check runs the rest:
  * check_staging_no_seed_demo 20/20
  * check_pf17_console 50/50
  * check_pf17_support 34/34
  * check_staging_reset_refusals 31/31
  * check_staging_reset_actor 32/32
  * check_aud5_keep_periods 57/57
  * check_pf4_identity 121/121 (with its isolated copy on :4541)
  * check_pf12b_bypass_audit 70/70
  * check_pf117_deactivate_handover 34/34
  * check_pf118_demo_marker 26/26
* `typecheck.mjs` (api project): no new type errors (15 known, 0 fixed).
* `eslint` on every changed file: exit 0.
* `graph.mjs --check`: exit 0.
* `count-any.mjs --against origin/main`: 413, the same as the base.
* `module-cards.py tree` is red on main already (`MODULE.cases.md` has 41 lines, and IR-6 and CP1-PORTAL-SWITCH-UI rows name missing files). This PR adds only its own row file.
* Staging's database role (the reset runs as the database owner without superuser or BYPASSRLS on RDS): the check connects as a superuser, so it does not cover this. The reviewer verified it by hand in round 1: on a scratch database whose owner has no superuser and no BYPASSRLS, the firms step marked the three firms with one audit line each, the settings step kept the marks, and a second run marked nothing.
* Breaker: not run. There is no schema, migration, money or permission change; the flag is a firm setting whose definition row is synced from code. Paths on the Lead-read list are touched (`prototype/studio/tools/`, `api/src/platform/identity/`), so the ready opener waits for "Lead read the diff: <head>".

Duplicate check: searched BACKLOG.md (main and Lead 15's records branch, #7686), open PRs for `seedSampleFirms`, `staging-reset.ts` and "check-only" (#7522 and #7703 touch other files), main's code, and the STAGING-NO-PICKER (#7638, merged; `web/src/pages/sign-in.tsx`, not touched here) and STRAY-SIGNIN-GATE lanes (sign-in files, not touched here); none.

On the demo: nothing changes on the Local copy (:4400). On staging, after the reset runs: Console › Firms, Console › Privacy (one firm, record a breach: the firm picker) and Console › Support show no "Sample immigration firm", "Sample solo practice" or "Demo firm (Sample)".

Cost: US$0 (no model call, no paid run). Context share: one cloud builder session.

## Questions
* Question for the tech lead: the Try page does not exist on main. When TRY-PAGE-WHOS-WHO builds it, it should leave check-only firms out with `checkOnlyFirmKeys()` / `checkOnlyFirmSql()` (api/src/platform/check-only.ts). Recommendation: add that line to that row's Done when.
* Question for the tech lead: should the public by-address pages of a check-only firm (`/book/sample-firm`, `/portal/sample-firm/sign-in`, its branding) answer "Page not found" on staging? No screen links to them, so a viewer never meets them. Recommendation: no; the automated checks use them, so leave them as they are.
* Question for the tech lead: who dispatches `staging-reset.yml` (dry_run false, from main) after this merges? The mark lands only then. Recommendation: the desk, right after the next staging deploy, then the qa test firm walk.
