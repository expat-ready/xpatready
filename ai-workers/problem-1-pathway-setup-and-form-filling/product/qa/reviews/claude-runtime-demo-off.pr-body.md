Title: runtime: DEMO-OFF — every /api/demo/* route is a bare 404 off a local copy (Blocker, Lead 43 on #5518)

**What and why.** Lead 43's ruling on #5518 (Blocker): the demo routes are scaffolding, but nothing closed them on a server running as test or production. On a production-config copy of main, Demo › Reset with its confirm word answers 201 and empties `runtime_case` (12,276 rows removed in the run below), and the demo inbox lists mail (200). The cloud task leaves `STUDIO_WORKSPACE_KEY` unset, so its workspace is named "demo" and the workspace name does not stop this.

**What it does.**
* `api/src/demo-off.ts` (new): `demoOff(app)` mounts one Express handler on `/api/demo`. Off a local copy it ends every request under that prefix with 404 and no body, before any body parser, guard or controller runs. Express matches a mount path case-insensitively, so `/api/DEMO/reset` is covered too. `offLocal()` is the same check the case door uses on #5518 (`platformConfig().environment !== "local"`; a configuration the loader refuses reads as local, since such an app never starts a server).
* `api/src/main.ts`: one line mounts it right after PF-23's logger, so the 404s are still logged.
* Covered: reset, load, release-with-sources, status, checkpoints/*, reset-to-six, sample-case, inbox, platform-inbox, billing's stand-in invoice page, forms-story, and any demo route added later.
* `deploy/cdk/lib/service.ts`: a note beside the task's settings. `STUDIO_WORKSPACE_KEY` is unset, so the workspace is "demo"; that name opens no demo control, because the gate is `PLATFORM_ENVIRONMENT`.
* Test-only: `check_qa621_persona_door_production.ts`'s Demo › Sample case line now expects 404 with no body and nothing written. The persona route's 403 still proves the createCase gate.
* Module card: `api/src/MODULE.demo.rows/DEMO-OFF.md` (entry point and test).
* **Not here:** the web app still shows its Demo menu off local; there the menu's calls get 404s. Hiding it is a screens question (asked below).

**Plan (as built).** The guard file, one line in main.ts, the CDK note, the new test, a one-assertion test update, the module card row.

**Done when** (`tsx --tsconfig api/tsconfig.json tests/check_demo_off.ts [name] [port]`, from studio/):
* fail: on a production-config copy, Demo › Reset with `confirm: "RESET"` is 404 with no body, and `runtime_case` keeps its rows.
* fail: on the same copy, the demo inbox is 404 with no body; so are the other 12 demo calls (other letter cases and the bare prefix included).
* pass: on the same database as a local copy, load, Sample case, inbox, platform inbox and status answer 200 (the control); off local, a route outside `/api/demo` still answers.
* The test fails on main and passes on the branch (below). Stop after 3 tries on the same test.

Mutation: `demoOff(app)` not mounted in main.ts (main's code) -> tests/check_demo_off.ts fails (exit 1, 7/12; reset 201 and runtime_case 1 -> 0, inbox 200 with a body, load 201)

**Checks and results** (isolated copies, never :4400; live AI off, US$0):
* `check_demo_off.ts`, main's main.ts (mount removed): 7/12, exit 1, as above. On the branch: 12/12, exit 0.
* eslint on the touched files: clean. `tsc -p api/tsconfig.json` runs out of memory in this cloud container (even with 8 GB); CI's typecheck runs it. `tsx` loads demo-off.ts and main.ts in every run above.

* Neighbours on 5012b29 (`run-suites.sh --only`, each on a fresh copy): check_demo_off 12/12, check_qa621_persona_door_production 16/16, check_pf24w_environment 28/28, check_bk12_sample_case 34/34, check_forms_demo 23/23, check_b104_checkpoint all passed, check_d1_reset_to_six 25/25, check_pf19b2_ses 46/46, check_r121_invoice_tax 28/28, check_features_registry 27/27. check_pf4_identity: exit 1 at setup (`database "xr_studio_pf4" does not exist`, its default database name under run-suites in this container), before any demo route; its demo reset runs on a local copy, which this change leaves open. CI's run is the record for it.
* Note: check_pf24w_environment's "break M1" case (a demo reset on a test copy answers, not 500) still passes, now as a 404: the path it guarded is closed off local.

**Review round 1 (5012b29):** reviewer and breaker in one fresh context, **Approve 5012b290ac1d63359e2af7328d87f4afe9535e14**, 0 Important, `qa/reviews/claude-runtime-demo-off.review.md`. Breaker probes on its own production copy (curl --path-as-is): letter case, `/./`, a trailing dot or slash, `;x`, query strings, HEAD, OPTIONS, PROPFIND, method override and an absolute-form target are stopped by the gate. Encoded slashes, `//`, `..`, `%00`/`%20`/`%65` match no route; `//api/demo/status` gives the web app's index page, not demo data.
**Left open:** Nit: `demo-off.ts:5` names `features/case-firm-door.ts offLocal`, which is on #5518's branch only (left so the reviewed head does not move; the line names #5518 as well). The web app's demo inbox call (`web/src/runtime/link-page.tsx:241`) does not handle a 404, unlike the platform inbox (243): part of the question below.

Duplicate check: fresh `git fetch` at 07 Dec 04:02 IST, origin/main `6ec1ce8e05fe32eda0f62f551649db32834d4f08`. Searched every open PR's diff for `api/demo`: #5549, #5547, #5514 and #5479 (r1106_screens_walk.ts calls the demo routes locally), #5534 and #5518 (review records and comments), none gates them; BACKLOG.md and qa/BUGS.md: none. Files shared with open PRs: `service.ts` (#5530, #3421) and `main.ts` (#3421, a draft from 3 Dec), different hunks; `check_qa621_persona_door_production.ts` (#5518), different lines.
Docs read: none (no new library API; `app.use(path, fn)` on NestExpressApplication as main.ts already uses it).

**Question for the tech lead.** Off local the web app's Demo menu stays visible, and its buttons now get 404s. Recommendation: a screens row hides the menu when `/api/demo/status` is 404. That leaves this PR to the server.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_0193mKowRsmo78ZLx9xvHvWi
