# Round 2 tools (5 Dec 2026): how to repeat this round

Records, not product code. Round 1's tools (`../`) were reused; changes are only what today's app needs.

| File | What | Run |
|---|---|---|
| `crawl.mjs` | Round 1's crawl, plus `token` / `tokenKey` on a target: a staff session (firm `xr-staff-session` or our console `xr-system-session`) put in sessionStorage | `AXE_JS=<studio>/node_modules/axe-core/axe.min.js NODE_PATH=$(npm root -g) node crawl.mjs r2-new.json out/new` |
| `discover.mjs` | Round 1's discovery, plus `TOKEN` / `TOKEN_KEY` env for a staff session | `TOKEN=<file> NODE_PATH=$(npm root -g) node discover.mjs http://localhost:4482 user-R 150 /home …` |
| `gen-targets.py` | Re-points round 1's targets at today's record ids and adds the 62 new screens → `r2-old.json`, `r2-new.json` (`r2-extra.json` by hand) | `python3 gen-targets.py` (edit the id map first) |
| `parts.mjs` → `parts-r2.json` | Opens each client part read-only at 375 px; counts answer boxes and words | `NODE_PATH=$(npm root -g) node parts.mjs parts-r2.json` |
| `look.mjs` | One page as a person, one shot (the walk) | `node look.mjs <url> <shot> [width] [actor] [token] [tokenKey]` |
| `compare-counts.py` | Round-1 inventory counts against the round-2 crawl | `python3 compare-counts.py` |
| `scores-r2.mjs` → `scores-r2.json` | Round-2 scores; reads round 1's `../scores.json`; computes journey, off-journey, new screens, first look, product | `COMMIT=<sha> node scores-r2.mjs ../scores.json scores-r2.json` |
| `gen-history-r2.mjs` | Appends round 2 to `../../score-history.md` (round 1 untouched) | `node gen-history-r2.mjs scores-r2.json ../../score-history.md` |

Inventory: round 1's `../gen-inventory.mjs scores-r2.json ../../inventory/round-2-2026-12-05 <crawl json…>`, then the screenshot paths set to `shots/round-2-2026-12-05/`.

Set-up used: three isolated copies (`studio/tools/isolated.sh ux2six 4480`, `ux2story 4481`, `ux2cp 4482`) with `PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local`; data loaded by `POST /api/demo/load {"sample":"six"}`, `POST /api/demo/checkpoints/finished-story`, `POST /api/demo/load {"sample":"configured"}` as the author; staff tokens from `POST /api/platform/session/local` (Sample firm representative) and `POST /api/system/session/local` (Sample platform owner). Tokens live only in the scratch folder (`<scratch>` in the target files). Live AI off (`STUDIO_AI_LIVE` unset); the crawl clicks only tabs; US$0. Use Playwright from `npm root -g` (the cloud image's browser), not the studio's own copy.
