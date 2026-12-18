Title: screens: STAGING-RECORDING-CONFIG — `?recording=on` per browser on staging, never on production (P-1047, IR-1c)

**Row:** BACKLOG › STAGING-RECORDING-CONFIG, the screens row (film path, stream 1 of P-1093; Lead 15's records, #7686). The older deploy row of the same name is its earlier record. Decisions: P-1047, IR-1, IR-1c. US$0, live AI off, no model call.

## What was true before
* Recording mode was `?recording=on` / `?recording=off` (or Demo › Recording mode) in `web/src/lib/demo-chrome.ts`, kept in this browser (localStorage `xr-demo-recording`). In recording mode the Sample band (`sample-ribbon.tsx`, IR-1c), "Acting as" and the demo chrome are hidden; the data stays flagged Sample.
* **Does staging's build hide the menu?** Yes: the Demo menu shows only where `GET /api/demo/status` answers (a local copy, DEMO-MENU), so staging has no menu. But `?recording=on` was read on **every** build, production included: nothing stopped it on production.

## The change (web config only)
* While the switch is on (the address, Demo › Recording mode, another tab, or the stored switch at load), the app asks the open `GET /api/health/ready` once per page load which server it is (`environment`, PF-8d; staging runs `PLATFORM_ENVIRONMENT=test`, `deploy/cdk/lib/service.ts:190`). With the switch off it asks nothing, so a public page sends no extra request (IR-8's BR-8; pr-suites part 2 on 9108c3a3, fixed in f211fc04).
* Only `local` (a local copy) and `test` (staging) keep the switch (`RECORDING_PLACES`). `production`, `not set`, no answer or an answer that is not our JSON turns recording off in that browser and clears the stored switch (fail closed). A 503 from `/ready` still names the environment, so its body is read whatever the status.
* Until the answer comes, a switch already set holds. So a film on staging does not flash the Sample band at its start, and `check_r15_staging_walk.ts:310`, which reads localStorage right after `/home?recording=on`, keeps working. On production the switch is cleared as soon as `/ready` answers.
* Never on by default: off until `?recording=on` (or Demo › Recording mode on a local copy).
* **The one documented way on staging:** open any page with `?recording=on`. `?recording=off` brings the band and chrome back. Both are documented in the header of `web/src/lib/demo-chrome.ts` and the module card row `web/src/MODULE.rows/STAGING-RECORDING-CONFIG.md`.
* No server, schema, money, permission or sign-in change, so no breaker.

## Tests: one per rule (`tests/check_staging_recording_config_browser.ts`, 1440 px, own isolated copy)
| Rule | Check |
|---|---|
| R1 off by default | A fresh browser on staging (`/ready` answers `test`) shows the Sample band once, stores nothing and sends no `/api/health/ready` request |
| R2 on by the switch | `?recording=on` on staging: the address loses the word, no band, the switch is kept after the answer and on a reload; a local copy's own `local` answer keeps it too |
| R3 off by `?recording=off` | The band is back once, the switch is cleared, the address is clean |
| R4 production refuses | `/ready` answering `production` refuses `?recording=on` and clears a switch already stored. With no answer it refuses too. **The same copy restarted as a real production configuration** (`PLATFORM_ENVIRONMENT=production`, every setting made by the run) refuses it end to end |

Run in this container: **12 passed, 0 failed** (head f211fc04).

## Mutation (Done when)
`web/src/lib/demo-chrome.ts`: `RECORDING_PLACES = ["local", "test"]` becomes `["local", "test", "production"]` (production accepts the switch). The new check then gives **9 passed, 3 failed** (on f211fc04): all three R4 production lines, each with `{"ribbons":0,"stored":"on"}`. Restored afterwards.

## Other checks run
* `eslint` on both changed files: clean. `tsc -p web/tsconfig.json --noEmit`: exit 0.
* `tests/check_ir1_recording_browser.ts` (IR-1's own walk, recording on/off, production copy): 34/34 on 7c6312d6; the run on the fixed head is in a PR comment.
* `tests/check_ir8_trust_browser.ts` (BR-8, the public page's requests): 40/40 on f211fc04 (it failed pr-suites part 2 on 9108c3a3).
* Tech lead's answers (Lead 17 on this PR): keep the `/ready` call; keep fail closed (Nit 2); no follow-up for Nit 3.

## Done when: still open after merge
After the staging deploy: a staging walk at 1440 px showing a Maple screen with recording on and no Sample band, then `?recording=off` bringing it back. The screenshots will be posted on this PR.

Card unchanged: the IR-1 lines stand; this row's items are in `MODULE.rows/STAGING-RECORDING-CONFIG.md` (P-712).
Duplicate check: open PRs and branches for `recording=` / `sample-ribbon` / recording. #7522 (STAGING-PRODUCTION-READY) explicitly leaves recording mode to this row ("Not here (Lead 8)"); `claude/forms-d3-replay-recordings` is unrelated. No other found.
Docs read: none (no new library API).

https://claude.ai/code/session_018BSQJoFmeSccXsBMynyrH1

---
🤖 Generated with [Claude Code](https://claude.com/claude-code)
