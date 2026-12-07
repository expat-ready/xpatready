# IR-8 Trust page build: independent review (round 1)

Head `1893cca43a` on `claude/ir-8-trust-build-1796607396`, base `aa92108474` (whole change: `git diff aa92108474..HEAD`, 28 files). Reviewer did not build it. Risky PR (permissions: `firm-scope.ts`), so REVIEW.md §5 applies. Running copy :4498 only (never :4400); US$0, no model calls.

**Summary: 1 Important, 3 Nit, 0 Pre-existing.** The verdict is Ship after fixes. One Lead bound, the per-page statement time-out, is not proven by any test.

## What I ran
* `check_ir8_trust_claims` 10/0 and `check_ir8_trust` 28/0, both re-run by me on a scratch copy. I did not re-run the browser check. Instead I walked the journeys myself with Playwright on :4498: Owner, Case Officer and visitor, at 1440, 1024 and 400 px and at 200 % zoom (512 CSS px at scale 2), keyboard to Verify now, axe WCAG 2.2 A/AA. Result: 0 violations, no sideways scroll, no console or page errors.
* Data underneath: `GET /live` as Owner and as Case Officer matches the screen (152 walled + 14 platform-wide + 32 still to wall = 198 firm tables). The Owner gets 32 `stillToWallNames`. The Case Officer gets none and sees "Still to wall: 32 tables (case files)." A `?firmId=` on the query is ignored, because the firm comes from the session.

## Lead conditions (#5594)
| Condition | Result |
|---|---|
| (1) `probeWalls`: no firm id, its own random uuid, a fixed list checked against the catalogue, read-only, `xr_app` only, firm side only; `platform/MODULE.md:35` names it as the one exception | **Met.** `firm-scope.ts:94-121`: one parameter (the reader). It runs with no firm, then with `randomUUID()`. The catalogue count of the 15 tables must match. `current_user` must be `xr_app`, else not ok. `MODULE.md:35` is amended. Tests cover a planted leak policy, a check on the owner role and an unforced sample table. The public page sends no `/api` call (browser check, plus my walk). Claude Code Review and the breaker are not mine to judge. |
| (2) Table names only for Owner and Admin | **Met.** `service.ts:236`. The 10 s cache holds numbers only, and names are added per request (test n3, plus my API read as Case Officer). |
| (3) Verify bounds: statement time-out per page, 15 s deadline between pages, one at a time per task (429 busy), one per firm per 60 s, firm side only | **Partly proven.** The deadline, 429 TOO_SOON, 429 BUSY, 401 with no session and "writes nothing" each have a pass and a fail. The statement time-out has no test: see **I1**. |
| Walls card shows "In progress" until #5534 | **Met.** The R1.3 line is In progress, so the card is too (claims check plus my screenshot). |

## Findings
### Blocking
None.
### Important
**I1. A Lead bound with no test. Bug class: test proves nothing.** `api/src/platform/trust/chain-read.ts:147` (`set local statement_timeout`).
* **Failure scenario:** delete line 147 (or set the time-out to 0, which means none). All 28 checks in `check_ir8_trust` and all 26 in the browser check still pass. Then one slow page, such as a long chain or a locked or bloated `audit_event`, holds a pooled `xr_app` connection and the request for as long as Postgres allows.
* **Why it is Important:** Lead condition (3) grants the STANDARDS §4 exception (P-937) only with this bound, and says "If any bound fails in test, Verify becomes a job". The exception therefore rests on a bound nothing checks.
* **Fix:** make the time-out a seam like `deadlineMs` (for example a `statementTimeoutMs` argument to `readChain`, from the service). Add one pass and one fail to `check_ir8_trust.ts`:
  * the fail: a 1 ms time-out on a chain with a few thousand inserted lines ends with a time-out (`57014`), which the route turns into an error answer, not a hang;
  * the pass: the setting is visible inside the page read, as `current_setting('statement_timeout')` = the configured value.

### Minor (Nit, at most 3)
* **N1. Per-firm limit is per task. Bug class: in-memory rate limit.** `service.ts:218,256-262`. `verified` is a Map in one process. With 2 ECS tasks (staging runs 2, per R1.1), one firm can run Verify twice per 60 s by landing on each task. This stays inside "one at a time per task", so the load is still bounded. Fix: say "per task" in the MODULE row and P-937 note, or keep the 60 s mark in the database (advisory lock / setting row).
* **N2. Sample list is a copy of the migration's. Bug class: duplicated constant.** `service.ts:210`. `SAMPLE_CHAIN_FIRMS` repeats the keys hard-coded in `aud_event_chain_key` (`…aud1c_hash_chain/migration.sql:89`). Nothing ties the two together. If a later migration changes the chain-key rule, a Sample firm would answer "sample" while its lines sit on its own chain. Fix: one check line that reads the function body (`pg_get_functiondef`) and asserts each listed key appears in it.
* **N3. Comment moved to the wrong line. Bug class: misplaced comment.** `web/src/modules/platform/routes.tsx:51-53`. The `// PF-5s part 1 (public)` comment left `/pricing` and now trails the `/trust` line. Fix: move it back.

### Pre-existing
None found.

## Builder's deviations, judged
* **`stillToWall` = the gate's `unwalled()` plus the case-side `FIRM_ID_ELSEWHERE` tables not yet walled. Accepted.** `unwalled()` alone leaves those tables out of scope, so the card could never show the Lead's "N tables (case files)" (condition 2). That would hide 32 unwalled tables behind "Wall holds". The test (`check_ir8_trust.ts:72-77`) states the rule and computes it independently from the catalogue, and `PLATFORM_WIDE` is checked to equal `EXCEPTIONS` + `audit_event`/`module_event`. One gap: when an own register gains a policy, the suite flags it but the page cannot show it (`suiteStill` drops the "(own register…)" entries). The gate still catches it, so I raise no finding. The PR body should name this deviation from concept BR-3's wording.
* **A Sample firm's Verify returns `"sample"` (200) without reading. Accepted.** It matches the migration's chain-key rule and reads nothing. See N2.
* **`trust/parts.tsx` is outside the touch list. Accepted.** It is a presentational split inside the row's own folder and touches nothing shared.
* **`check_csw4_walls.ts` and `check_pf11s_export_browser.ts` changed. Accepted.** Both are forced: the first parses the moved list by text, the second asserts the hub's links. `check_pf12_walls.ts` changes by import only. The deleted block in the diff is identical to `tests/lib/walls-classes.ts`.
* **`readChain` copies `verifyChain`'s loop instead of calling it. Accepted.** `verify.ts` may not change and has no page bound. The hash comparison is the same SQL.
* **The probe is two single SELECTs, not "one read-only transaction" (BR-4). Accepted.** It runs read-only statements only, and the source test refuses `insert`/`update`/`delete` and any bypass in the probe.
* **Build rules.** No migration. Nothing changed in `person-link*`, `case-firm-door.ts`, `prisma/**`, `deploy/**`, `check_pf120_*`, `identity/**`, billing or Stripe, or `App.tsx`. Every card and the banner carry "Unconfirmed: no counsel" (claims check BR-2, plus my walk).

## D1–D20 (one line each)
D1 Requirement fit: met; BR-1 to BR-9 present, §5 copy as written. D2 Data integrity: met; nothing written, Verify writes 0 lines (test). D3 Reuse: met; one claims file, walls classes shared. D4 Rule integrity: N/A. D5 Stability: met; a double click or reload on Verify answers once, and the button waits with its reason. D6 Governance: met; `AS_OF` comes from claims, and the claims check reads CAPABILITIES.md. D7 AI trust: N/A, no AI. D8 Orientation: met; "My account › Trust", menu entry after Security & your data. D9 Flow: met. D10 Language: partly; "152 of 184 firm tables walled" is technical for a firm reader, though it is concept copy. D11 Feedback/state: met; loading, cached, failed, too soon, mismatch, stopped (browser C states). D12 Visual: met (screenshots). D13 Accessibility: met; axe 0 at 400/1024/1440/200 %, keyboard reaches Verify (43 tabs from the top, through the menu). After Verify the button disables and focus falls to `body`, but the next Tab continues to "Open the activity log". D14 Team look: met; PF-6 frame, Pill, Button. D15 Speed: met; live read 467 ms, public page 394 ms. D16 Testability: partly (I1). D17, D20: simulated only. D18 Provenance: met; every line names its R1.n and status. D19 Closure: met; Pricing → /trust, hub → Trust → Activity log / export.

## Scorecard (EXPERIENCE §6)
N/A as a whole: this is not case-side (concept §4c). In spirit: BIC-11 met (outline buttons only); BIC-14 met (chip titles); BIC-18 met (states above); BIC-19 met (red only on mismatch / Needs attention); BIC-20 met (keyboard, axe AA, 400/1024/1440).

## Journey test (reviewer role, the one score for this check)
I did not write a separate report file; the brief allowed only this one. Journeys:
* J1, visitor: Pricing → "How we protect your data" → /trust. Four cards, the banner, "As of", no `/api` request.
* J2, Owner: menu → Trust → Check again → See which → Verify now by keyboard. Sample answer, then the button waits a minute.
* J3, Case Officer at 1024 px and 200 %: no names, no links.
* J4, wrong role / no session: /platform/trust shows the sign-in card, and the API returns 401.
* J5, break it: a double click and a reload on Verify, and a `?firmId=` on the query (ignored).

| Criterion | Score | Evidence |
|---|---|---|
| Task completed | 1 | J1–J3 complete |
| Next step obvious | 1 | Verify / Check again / links where the person holds the key |
| Plain words | ½ | "firm tables walled", "platform-wide by design" (D10) |
| Feedback and state | 1 | cached time, too-soon reason, Sample answer |
| Correct data | 1 | UI numbers = API = the suite's classes |
| Error recovery | 1 | live failed has Check again; 429 shown with its wait |
| Accessibility and sizes | 1 | axe 0 at all sizes; keyboard path |
| Speed | 1 | < 0.5 s |
| Visual quality | 1 | screenshots at 1440 / 1024 / 200 % |
| Trust and sources | 1 | rows and status on every line, counsel line, Sample marked |
| **Total** | **9.5 / 10** | Pass (8 or more, no 0) |

## Could not check
* A real mismatch or stop on :4498. There is no signed-up firm there, and I did not tamper with the shared copy; the API check covers both on a scratch copy.
* `AWS_REGION` on Fargate (Unverified per BR-5).
* A screen reader.
* `graph.mjs` ran but `qa/GRAPH.md` has no IR-8 entries, so the graph mapping was not possible.
* I could not confirm whether #5534 is merged: my `git fetch` was refused and the local `origin/main` does not have it.

## Questions (left-out work, P-582)
* Concept "Definition of ready" says this PR merges only after #5534. The Lead's line says the card shows "In progress" until then. With auto-merge on green, who holds the merge if #5534 is still open?
* N1: should the Lead's "one per firm per 60 s" read "per task", or be held across tasks?

Reviewer: Changes 1893cca43ac1c549d3444498f768c132ea04634d

Verdict: Request changes
