# qa after-merge — nightly 47493440539 triage (5 Dec 2026)

Cloud qa, Opus 5.5 medium, started by the desk for the current Lead. Run: [nightly 47493440539](https://github.com/expat-ready/xpatready/actions/runs/47493440539) on main 1921de594 (first full nightly with journey walks). Local reruns on isolated copies (:4470-4474, live AI off, US$0, :4400 untouched) on main e89286338 (app code the same for every area below). The run's artifacts (videos, traces) could not be downloaded here (blob host blocked by this environment's network), so the triage reads the job logs, the code, and local reruns.

## Verdict
Main is **not red because of a broken capability in most cases**: of 7 red items, 2 are flaky suites (test timing), 2 are walk expectations or path values qa owns, and **3 are real product faults** (QA-860 Major, QA-861 and QA-862 Minor). One more (QA-866, Major) is probably real, but its cause still needs confirming. No Blocker, no Critical.

| Red item | Verdict | Row | Works still holds? |
|---|---|---|---|
| `check_pf22s_views_browser.ts` (red on main, 6/17 queue batches) | **Flaky** (test reads focus before `setTimeout(0)` returns it); 49/49 locally | QA-864 → flaky-fix lane | **R1.95: yes** |
| j_70 (CS-D7) 21 PASS / 8 FAIL | **Red twice, in two places** (nightly: menu click timeout; local: the second upload never stored). Every flags step passes locally; the 401 after a mid-upload sign-in looks like a product fault | QA-866 (runtime confirms) | **R1.70: yes** (the flags clause passes; the fault is in the setup upload, C6.4) |
| j_4 (R1.4) 20/1 | **The test's expectation is wrong**: a body field error is 422 by Lead B rev 17.21 (`FIELD_ERROR_STATUS`), the walk took only 400. Fixed in this PR (400 or 422, and no lead stored in firm B); 21/21 locally | (fixed here) | **R1.4: yes** |
| j_10 (R1.10) 14/5 | Mostly the walk's own path values (`:switchName` missing, `:kind`=logo used for money parties, no signing token): QA-863 (qa). **Two real faults:** client notes routes 400 not 404 (QA-861), access report 422 not 404 (QA-862). W3: 3 new run-time schemas, unread (QA-863 d) | QA-861, QA-862, QA-863 | **R1.10: yes on its clauses** (every route still refuses bad input, never 2xx or 500, nothing stored); the walk stays red until QA-861/862/863 |
| `check_tk7_record_tasks_browser.ts` | **Flaky** (`inPanel` counted before the panel redraws; focus was already on the new row); 11/11 locally | QA-865 → flaky-fix lane | **R1.75: yes** |
| j_102 (R1.102) 13/7, not in the brief | **Real, deterministic** (same 7 locally): after an in-app move, "/" no longer opens the find box | QA-860 | **R1.102: yes on its clause** (a search by mouse finds); the walk stays red until QA-860 |
| j_85 (R1.85) 19/2, not in the brief | **Not triaged** (time): `IN_PROGRESS` move answered 409 then `COMPLETED` 200, 4 events; the second FAIL is labelled "part missing: PF-21rs" | none yet | R1.85: not re-scored; next round |

Status changes: **none.** No row in `CAPABILITIES.md` moves. `REGRESSION-HELD.md` is unchanged because it holds packs for the protected set, and the packs of R1.4, R1.10, R1.70, R1.75, R1.95 and R1.102 are not red: only the walks are. A hold line would drop green packs from the set.

## UX audit #5142 items
* **R2-10** → QA-867, Bug · Major (sign-up's three legal links point to `/legal/*`, which the app does not serve).
* **R2-07** → QA-868, Bug · Minor ("Not ready · 55 %" on a submitted case; not re-walked by qa). The "Other change" rows are QA-800 (evidence added).
* **UXF-03** → already QA-443 (evidence added, stays Minor).

## Details
**QA-860 (j_102).** Cause seen in the browser on copy :4473: on /home, "/" reaches a keydown listener that calls `preventDefault` and focuses an input with `isConnected === false`, which belongs to an earlier FindBox. The live box's listener then sees `defaultPrevented` and returns (`slashOpens`, find-words.ts:73). After a reload, "/" works; clicking the box works. Check `tests/qa/check_qa860_find_slash_after_nav.ts`: S1 PASS, **S2 FAIL**, S3 PASS on e89286338.

**QA-866 (j_70).** Local API log (qa_jw, 09:51:45-46Z): upload 1 POST 201, PATCH 204; upload 2 POST 201; `POST /api/platform/session/local` 200; upload 2 PATCH **401** (no firm). The walk signs the officer in once at the start (`signInStaff`), so something else starts a second sign-in mid-upload.

**PF-22s and tk7.** Local runs on one copy: PF-22s 49/49 (fresh database; a second run on the same database fails its setup, because its custom field already exists, an artefact of the rerun), tk7 11/11.

**j_10 probe lists** (full lists from a local run with an uncommitted copy that prints details whole): W2 platform: firm-switches ×4 (404), public sign code / code verify ×6 (404), access report ×2 (422); money: statement/send ×7 (404); W3: statement ×6, sign ×5, firm-switches, recipe steps (404), message-many body (422). W5: the four client notes routes (400).

## Fix briefs for the Lead
1. **QA-860, screens:** in `find-box.tsx` the "/" listener must act only for a mounted, connected input. Either register it on the live instance only, or skip (and do not `preventDefault`) when `!input.current?.isConnected`. Then find which frame keeps an old FindBox's listener after the move from /account to /home (`platform/frame.tsx` and `sales-frame.tsx` both render one). Done when `check_qa860` S2 passes and j_102 is green.
2. **QA-861, runtime:** `idParam` on `id` and `noteKey` in `ClientNotesController` (as `CaseNotesController` does). Done when j_10 W5 passes.
3. **QA-862, screens (platform audit):** `idParam(id, "firm")` first in both access-report handlers.
4. **QA-866, runtime:** find the source of the mid-upload `session/local`; if it is the app, the upload's PATCH must keep the session it started with or resume after a fresh sign-in without losing the file.
5. **QA-867, screens:** serve the three Sample documents at their stored urls (labelled Sample, Unconfirmed: no counsel), or hide the links until they exist.
6. **QA-864, QA-865, flaky-fix ("Retry fix"):** the waits named in each row.
7. **QA-863, qa (next round):** `REAL[":switchName"]`, a per-route `:kind` for money parties, a Sample signing token, and a reading of the 3 new run-time schemas.

## Not tested
Headed walks (cloud, no display); the run's own traces and videos (artifact download blocked); j_85; R2-07 on the finished-story copy; coverage (c8) and the graph, out of this triage's scope.

## Questions for the Lead
1. QA-861/862 status codes: the ruling says a malformed id is 404 before the body. Do you confirm these are product faults (my reading), not new by-design lines for `pf28-allow-list.json`?
2. QA-866: the runtime lane should confirm the cause before a fix. Do you agree it stays Major until then?

## Suggestions
* *Needed for the proof, Scaffolding:* the walk recorder (`tests/runtime/api.ts`) cuts each detail at 260 characters, so a nightly log cannot name the failing routes. Write the whole detail to walk.json (or print it untruncated) so triage does not need a rerun.
