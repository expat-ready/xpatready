# B170d-1 "View form": fresh reviewer (whole head)

Fresh Opus context, with no earlier round on this PR (REVIEW.md §6). Head `d6a1af38828db6cb315642e92e08bc9092dda8f2`, branch `claude/screens-view-form-pages`, draft PR #6000. I reviewed the whole change: `git diff origin/main...d6a1af3882` (17 files).

Evidence:
* the code;
* the browser check on the isolated copy :4471 (switch on): `B170D1_KEEP_DATA=1 npx tsx tests/check_b170d1_view_form_browser.ts 4471 xr_studio_screens_view` gave **55 passed, 0 failed, exit 0**;
* my own Playwright walk as the case officer (`user-O`), keyboard first, at 1440, 1024 and 512 px with scale 2 (about 1024 px at 200 % zoom), on a case of my own (`38575bd0…`, IMM 5257 and IMM 5476 copies);
* wrong-role calls by URL;
* a direct call to the adapter with no engine built;
* the page's fonts loaded in a bare page.

Screenshots are in my scratchpad: `/tmp/claude-0/s/504950123331/scratchpad/walk/`. Journey score: **8.5/10**, in `journey-test-fresh-reviewer-2026-12-08.md`.

**1 Important, 1 Nit, 1 Pre-existing**

**Verdict: Changes** (Ship after fixes; the screen skill's "Block" list is under "Fix list"). Nothing else needs to change. The engine boundary, access, the no-script frame, the slots, the abort path, the paging, the keyboard path and the fail-closed answers are sound and tested.

## Findings
1. **Important: the switch turns on, but neither the demo nor the image builds the engine.** On those copies "View form" refuses every form, and the reason it shows a case officer is a server path and npm commands. Bug class: feature switched on without its dependency.
   * `packages/xfa-engine/dist/` is git-ignored (`.gitignore:59`) and nothing builds it at start. `studio/start.sh` (used by `demo-update.yml` for :4400) has no build step. The image copies only `prototype/` and `official-sources/` (`Dockerfile:40-41`), so `packages/` is not in it. Only the browser check builds the engine (`check_b170d1…`, "building packages/xfa-engine").
   * So on any copy started without that check, `GET /api/runtime/form-view` still answers `{on:true}` (`api/src/form-view.ts:41-44` reads only the switch), and every copy line offers "View form". Each click then says "Our form engine cannot open this form yet … Why, in the engine's own words: the form engine is not built on this server (packages/xfa-engine: npm ci --legacy-peer-deps, npm run build): <server path>/dist/index.js is missing" (`engine/xfa/index.ts:148,235`).
   * I reproduced the answer with `viewXfaPage(…, { engineDir: "/srv/app/packages/xfa-engine" })`. The PR body's "On the demo: … › View form" therefore holds only where someone has built the engine by hand. The fail-closed rule (P-464..P-476, engine switches) is kept, but the rows' intent (the switch reaches a person as a working feature) is not.
   * Fix (root cause, inside this row's files): make `on()` answer like the switch is off (404 "View form is off: the form engine is not built on this server") when `dist/index.js` is missing, through an exported adapter call such as `xfaEngineReady()` in `engine/xfa/index.ts`. That gives today's page where the feature cannot work. Add a pure check: with a missing `engineDir`, the adapter says not ready and the route answers 404. Building the engine in `start.sh` and the Dockerfile is a Question below; the Dockerfile is a pipeline file, so the founder merges it.
2. **Nit: a passing failure on page 1 reads as permanent and offers no retry.** Bug class: transient error shown as permanent. `web/src/runtime/form-view.tsx:53` caches every answer with `staleTime: Infinity`, and `:93-96` shows any `not_available` answer as "Our form engine cannot open this form yet … Download the copy". That includes TIME_LIMIT, NO_PROCESS and NO_ANSWER, which can be brief (machine under load, a killed child). Unlike the busy (503) and the paging failure paths, this notice has no "Try again", and reopening within 5 minutes shows the cached answer. Fix: for those three codes, use the error wording with "Try again", or do not cache them (`staleTime: 0` when `status === "not_available"` and the code is transient).
3. **Pre-existing: Chrome rejects the form's own fonts, so the drawn page uses fallback fonts.** Bug class: invalid font tables. In the frame, `document.fonts` lists `xfa-font-0..5: error`. The same HTML in a bare page with no policy logs "OTS parsing error: CFF : misaligned table" for each OTF font, so the cause is the vendored engine's font output (`packages/xfa-engine`, written through `scripts/lib/render-html.mjs:79-86`), not this PR or its sandbox. The text is still right and readable (`frame-3000.png`). Log it for B170d's Acrobat side-by-side; do not fix it here (PATCHES.md).

## Earlier rounds: nothing left open
* Round 1: Important 1 (focus on Next/Previous) and Important 2 (page not reachable by keyboard), and Nits 3 to 5, are fixed. Live: focus stays on Next across pages, and Tab reaches the scroll box. Tested at `check_b170d1…` (focus asserted without re-focusing; Page Down and End).
* Round 2: Important 6 (slot lost on a folder error) is fixed. The folder is made inside `withViewSlot`, whose `finally` frees the slot (`api/src/form-view-slots.ts:62-65`), and a pure test throws three times. Important 7 (abort untested) is fixed by a pure test of a waiter that leaves, plus a server test: 6 requests abort, and the next page draws in under 4 s. Important 8 (busy while paging) is fixed: the page and bar stay, "Try again" works by keyboard, and both are tested. Nit 9 and Nit 10 are fixed.
* Breaker Blocker 1 (a form with parts missing) is fixed: any placeholder but `barcode` refuses the whole form (`engine/xfa/index.ts` `pageOf`; IMM 5645 is tested). The other breaker items are fixed as the PR body says. Breaker minor 6 (no cache) is a Lead question.
* I checked the slot logic by hand. A freed slot passes to the next request in line, so the count never goes over 2. A waiter that aborts leaves the line, and an abort after `go()` still frees the slot through `finally`. `free` is idempotent.

## What was checked and held
* **Brief:** only `engine/xfa/index.ts` reaches the engine, and `api/src/form-view.ts` is its one app user (`check_b170c` asserts it). `case-prepare.ts` is not touched, and nothing in the engine is patched. There is no new library (STANDARDS §1 gate: the engine's own `render-html.mjs`). Forms stay data: no form number in the code.
* **Access:** view as the client `user-P` gives 403, another firm `user-S` gives 404, the representative gives 200, the same as Download (`CaseForms.file` under `@CaseRead()`). Nothing is written: the check asserts the file's SHA is the same before and after.
* **Safety:** the frame has `sandbox=""` (opaque origin, no script). The page carries its own CSP `default-src 'none'`. All text and attributes are escaped by the engine's writer (`esc`). The HTML is sent as JSON text. The app has no CSP of its own that the srcdoc page would inherit.
* **Data:** my case's family name had "needs a fix" (NÚÑEZ-ØBERG), and the drawn page leaves the box blank. The copy's own XFA data has `<FamilyName />` (read with pypdf), so the view matches the copy. The check's case draws VIEWCHECKFAMILY, the date of birth and the passport number.
* **Screen:** first page drawn in 1.85 to 2.44 s, with a skeleton while it loads. There is no sideways scroll at 1440, 1024 or 512 px with scale 2. Close gives the focus back to "View form". No page error or console error from our UI.
* `graph.mjs --check`: G1 0 · G2 0 · G4 0 · G5 0 (G3 and G6 not gated). There are no GRAPH.md lines for this screen part.
* **Switch off:** the mutation was run on f26d762f1d (11/0 with `B170D1_SWITCH=off`). Since then, the off path (`xfaOn` first in both routes, `useViewFormOn`, the `viewOn &&` guards in `forms.tsx:254,288`) has not changed; `git diff f26d762f1d..HEAD` touches neither. I accept it without rerunning, because I may not restart :4471.

## D1–D20 (this part of the screen)
| D | Score | Evidence |
|---|---|---|
| D1 requirement fit | Partly | Finding 1, on the demo and image |
| D2 data | Met | Read-only, SHA unchanged |
| D3, D4, D6, D7, D19 | N/A | |
| D5 recovery | Met | Busy or failed page keeps the page and offers "Try again"; Nit 2 |
| D8 orientation | Met | "Copy of …, Page N of 5" |
| D9 flow | Met | |
| D10 language | Met | Plain sentence first, the engine's words smaller (finding 1's text aside) |
| D11 feedback | Met | |
| D12 visual | Met | Team components; the form itself in fallback fonts (finding 3) |
| D13 accessibility | Met | axe clean at 1024 and 1440; keyboard-complete |
| D14 team look | Met | |
| D15 speed | Met | About 2 s with a skeleton, within B170d's 3-s aim |
| D16 testability | Met | Each Done-when line has a named check; mutation run for the off path |
| D17, D20 | Simulated only | |
| D18 provenance | Met | "as our form engine draws it from this copy" |

## BIC scorecard (case-side; evidence `panel-1440.png`, `refused-1024.png`, the walk at 1024 and 512 px with scale 2)
* N/A (no facts asked or edited): BIC-01 to BIC-10, BIC-12, BIC-13 and BIC-15 to BIC-17.
* BIC-11 one primary action: Met.
* BIC-14 help: Met (every button has a name).
* BIC-18 states: Met (loading, page, refused with why, busy with retry).
* BIC-19 layout: Met.
* BIC-20 keyboard-complete: Met.

## Fix list
1. Make "View form" off where the engine is not built (`api/src/form-view.ts:41-44` plus an adapter check), with a test (finding 1).

## Questions (left-out work, P-582)
* Should `start.sh` (and the Dockerfile, which the founder merges) build `packages/xfa-engine` when its `dist/` is missing, so the demo and staging actually show pages? I recommend a small row.
* The engine's fonts are rejected by Chrome (finding 3): a row with B170d.
* A page cache (breaker minor 6) and the Acrobat side-by-side stay with the tech lead and B170d, as the PR says.

## Could not check
* A real screen reader.
* Firefox and Safari.
* The Mac demo's own `packages/xfa-engine/dist`: whether someone built it there by hand.
* A real Adobe-validated copy, for the barcode placeholder.
* An intended user's unaided walk (D17 and D20 stay with the founder).
* I did not run the switch-off mutation myself (I may not restart :4471).

Fresh reviewer: Changes d6a1af38828db6cb315642e92e08bc9092dda8f2
